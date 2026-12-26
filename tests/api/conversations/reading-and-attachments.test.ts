import { unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from 'vitest';
import type { TextQuote } from '@/app/files/schema';
import { subscribe } from '../../support/server-events';
import { createConversation } from './fixture';

test('file attachments are validated, deduplicated and persisted with multi-format images', async () => {
  const { server, workspace, model, message, waitForRun } = await createConversation();
  await writeFile(path.join(workspace.directory, 'notes.txt'), 'experiment');
  const missing = await message('Check files', { attachments: ['missing.txt'] });
  expect(missing.status).toBe(404);
  expect(await missing.json()).toMatchObject({ error: { code: 'attachment_missing' } });
  const data = 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  expect((await message('No image source', { clips: [{ data }] })).status).toBe(400);
  expect((await message('Too many paths', { attachments: Array(9).fill('notes.txt') })).status).toBe(400);
  expect((await message('Check files', { attachments: ['notes.txt', 'notes.txt'], clips: [
    { name: 'pasted.gif', mimeType: 'image/gif', data },
    { name: 'selection.webp', mimeType: 'image/webp', data: 'UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA' },
  ] })).status).toBe(202);
  const saved = (await waitForRun()).messages.find(item => item.role === 'user')!;
  expect(saved.attachments).toEqual(['notes.txt']);
  expect(model.userTurns.at(-1)).toContain('["notes.txt"]');
  expect(model.userTurns.at(-1)).toContain('"kind":"attached-image"');
  expect(model.imageUrls.slice(-2)).toEqual([expect.stringMatching(/^data:image\/gif;/), expect.stringMatching(/^data:image\/webp;/)]);
  expect(saved.images).toHaveLength(2);
  for (const [index, mime] of ['image/gif', 'image/webp'].entries()) {
    const image = await fetch(server.origin + saved.images![index].url);
    expect(image.status).toBe(200);
    expect(image.headers.get('content-type')).toBe(mime);
  }
});

test('images remain downloadable from conversation history after the runtime is reloaded', async () => {
  const { server, api, message, waitForRun } = await createConversation();
  const data = 'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAO0lEQVRIiWMwTptJU8QwakHaaBDNHE1FxqMZbeZoUWE8WpqmjVY4xqNVZtpoq2LmaMMrbbTpOHNQt64BpuTIPb7rfhkAAAAASUVORK5CYII=';
  await message('请看截图', { clips: [{ path: 'figure.png', data }] });
  const saved = await waitForRun();
  const url = saved.messages.find(item => item.role === 'user')!.images![0].url;
  await server.restart();
  const response = await fetch(server.origin + url);
  expect(response.status).toBe(200);
  expect(response.headers.get('Content-Type')).toBe('image/png');
  expect(response.headers.get('Cache-Control')).toContain('private');
  expect(Buffer.from(await response.arrayBuffer())).toEqual(Buffer.from(data, 'base64'));
  expect((await fetch(server.origin + url.replace('index=0', 'index=1'))).status).toBe(404);
  expect((await api('/images?message=invalid&index=0')).status).toBe(400);
});

test('current reading and quotes reach the model without altering user text, live or restored', async () => {
  const { server, workspace, model, snapshot, message, waitForRun } = await createConversation();
  await writeFile(path.join(workspace.directory, 'note.md'), '# 阅读笔记');
  const quote: TextQuote = { path: 'note.md', mode: 'preview', text: '阅读笔记' };
  await writeFile(path.join(workspace.directory, 'article.pdf'), '%PDF-1.7');
  const text = '解释这一段。\n\n<research-workbench-materials>这是用户自己输入的文字</research-workbench-materials>';
  await message(text, { reading: { path: 'article.pdf', page: 37 }, quotes: [quote] });
  const live = await waitForRun();
  expect(live.messages.filter(item => item.role === 'user')).toEqual([expect.objectContaining({ text, quotes: [quote] })]);
  const received = model.userTurns.at(-1);
  for (const detail of ['article.pdf', '37', 'note.md', '阅读笔记', text]) expect(received).toContain(detail);
  await server.restart();
  expect((await snapshot()).messages).toEqual(live.messages);
});

test('comparison readings reach the model and a missing comparison does not block the primary reading', async () => {
  const { workspace, model, snapshot, message, waitForRun } = await createConversation();
  await writeFile(path.join(workspace.directory, 'paper.pdf'), '%PDF-1.7');
  const reading = { path: 'paper.pdf', page: 3 };
  const secondaryReading = { path: 'paper.pdf', page: 9 };
  expect((await message('Compare the two pages', { reading, secondaryReading })).status).toBe(202);
  await waitForRun();
  expect(model.userTurns.at(-1)).toContain(JSON.stringify(reading));
  expect(model.userTurns.at(-1)).toContain('对照阅读文档：\n' + JSON.stringify(secondaryReading));

  const missing = { path: 'externally-deleted.md', mode: 'preview' } as const;
  await writeFile(path.join(workspace.directory, missing.path), '# Comparison');
  await unlink(path.join(workspace.directory, missing.path));
  const response = await message('Explain the primary page alone', { reading, secondaryReading: missing });
  expect(response.status).toBe(202);
  const { id } = await response.json();
  await expect.poll(async () => (await snapshot()).run).toMatchObject({ id, status: 'completed' });
  const turn = model.userTurns.at(-1);
  expect(turn).toContain(JSON.stringify(reading));
  expect(turn).not.toContain(missing.path);
  expect(turn).not.toContain('对照阅读文档');
});

test('assistant excerpts reach the model and retain their source after a restart', async () => {
  const { server, model, snapshot, message, waitForRun } = await createConversation();
  await message('先解释一下');
  const first = await waitForRun();
  const reply = first.messages.find(item => item.role === 'assistant')!;
  const quote = { messageId: reply.id, text: '测试' };
  expect((await message('引用不存在的消息', { quotes: [{ ...quote, messageId: 'missing' }] })).status).toBe(404);

  const text = '这句话是什么意思？';
  expect((await message(text, { quotes: [quote] })).status).toBe(202);
  const second = await waitForRun();
  expect(second.messages.filter(item => item.role === 'user').at(-1)).toMatchObject({ text, quotes: [quote] });
  expect(model.userTurns.at(-1)).toContain(reply.id);
  expect(model.userTurns.at(-1)).toContain(quote.text);
  await server.restart();
  expect((await snapshot()).messages).toEqual(second.messages);
});

test('opening a document from a conversation tells the workspace reader which file and page to display', async () => {
  const { server, workspace, conversationId, message, waitForRun } = await createConversation();
  await writeFile(path.join(workspace.directory, 'paper.pdf'), '%PDF-1.7');
  const events = await subscribe(server.origin + '/api' + workspace.resource + '/events', 'reader');
  try {
    expect((await message('[OPEN]')).status).toBe(202);
    await waitForRun();
    expect(await events.read()).toMatchObject({ conversationId, path: 'paper.pdf', page: 3 });
    expect((await message('[OPEN-BESIDE]')).status).toBe(202);
    expect(await events.read()).toMatchObject({ conversationId, path: 'paper.pdf', page: 3, pane: 'beside' });
    await waitForRun();
  } finally { events.close(); }
});

test('unsupported image input fails without saving the question', async () => {
  const { message, waitForRun } = await createConversation();
  await message('解释截图', { model: 'test/text-only', clips: [{ path: 'article.pdf', page: 2, data: Buffer.from('screenshot').toString('base64') }] });
  const failed = await waitForRun('failed');
  expect(failed.error).toContain('不支持图片');
  expect(failed.messages).toEqual([]);
});
