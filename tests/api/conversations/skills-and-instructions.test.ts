import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, symlink, utimes, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from 'vitest';
import type { SkillsSettingsData } from '@/app/skills/schema';
import { json } from '../../support/workbench-server.mjs';
import { createConversation } from './fixture';

test('a skill command sends the installed skill and keeps the command readable in conversation history', async () => {
  const { server, model, snapshot, message, waitForRun } = await createConversation();
  const { skills }: SkillsSettingsData = await (await server.api('/settings/skills')).json();
  const research = skills.find(entry => entry.id === 'builtin:research')!;
  expect(research).toMatchObject({ enabled: true, removable: false });
  const directory = path.dirname(research.path) + path.sep;
  expect(skills.filter(entry => entry.path.startsWith(directory))).toEqual([research]);
  const instructions = (await readFile(research.path, 'utf8')).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim();
  const command = '/skill:research 这个选题怎么查新？';
  expect((await message(command)).status).toBe(202);
  const finished = await waitForRun();
  const prompt = model.systemPrompts.at(-1)!;
  expect(prompt).toContain('<name>research</name>');
  const locations = Array.from(prompt.matchAll(/<location>(.*?)<\/location>/g), match => match[1]);
  expect(locations.filter(file => file.startsWith(directory))).toEqual([research.path]);
  const turn = model.userTurns.at(-1);
  expect(turn).toContain(research.path);
  expect(turn).toContain(instructions);
  expect(turn).toContain('这个选题怎么查新？');
  expect(finished.messages.find(item => item.role === 'user')?.text).toBe(command);
  await server.restart();
  expect((await snapshot()).messages.find(item => item.role === 'user')?.text).toBe(command);
});

test('custom skills are scoped, update an open session on the next turn, and can only be deleted from their own direct directory', { timeout: 35_000 }, async () => {
  const { server, workspace, model, snapshot, message, conversationEvents } = await createConversation();
  const name = 'lab-measurement';
  const url = '/settings/skills';
  const scoped = `${url}?workspaceId=${workspace.id}`;
  const userRoot = path.join(server.dataDir, 'skills');
  const workspaceRoot = path.join(workspace.directory, '.pi', 'skills');
  const userFile = path.join(userRoot, name, 'SKILL.md');
  const localFile = path.join(workspaceRoot, name, 'SKILL.md');
  const userId = `user:${name}`;
  const localId = `workspace:${workspace.id}:${name}`;
  const toggle = async (id: string, enabled: boolean) => {
    const response = await server.api(url, json('PATCH', { id, enabled, workspaceId: workspace.id }));
    expect(response.status).toBe(200);
    const data: SkillsSettingsData = await response.json();
    expect(data.skills).toContainEqual(expect.objectContaining({ id, enabled }));
  };
  const deleteEntry = (id: string) => server.api(`${scoped}&id=${encodeURIComponent(id)}`, { method: 'DELETE' });
  async function skill(file: string, instructions: string, skillName = name) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, `---\nname: ${skillName}\ndescription: Measurement units\n---\n${instructions}\n`);
  }
  const events = await conversationEvents();
  try {
    await events.read();
    await skill(userFile, 'Global instructions');
    expect((await server.api(`${url}?workspaceId=../invalid`)).status).toBe(400);
    expect((await server.api(`${url}?workspaceId=${randomUUID()}`)).status).toBe(404);
    const global: SkillsSettingsData = await (await server.api(url)).json();
    expect(global.userSkillsDir).toBe(userRoot);
    expect(global.skills).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'builtin:skill-installer', scope: 'builtin', enabled: true, removable: false }),
      expect.objectContaining({ id: userId, scope: 'user', path: userFile, removable: true }),
    ]));

    const command = `/skill:${name} Choose a unit`;
    async function turn(instructions?: string) {
      const response = await message(command);
      expect(response.status).toBe(202);
      const { id } = await response.json();
      await expect.poll(async () => (await snapshot()).run).toMatchObject({ id, status: 'completed' });
      if (instructions) expect(model.userPrompts.at(-1)).toContain(instructions);
      else expect(model.userPrompts.at(-1)).toBe(command);
      expect(model.systemPrompts.at(-1)?.includes(`<name>${name}</name>`)).toBe(Boolean(instructions));
    }
    await turn('Global instructions');
    await skill(localFile, 'Workspace instructions');
    const local: SkillsSettingsData = await (await server.api(scoped)).json();
    expect(local.skills).toContainEqual(expect.objectContaining({ id: localId, scope: 'workspace', path: localFile, enabled: true }));
    expect((await (await server.api(url)).json()).skills).not.toContainEqual(expect.objectContaining({ id: localId }));
    await turn('Workspace instructions');
    await skill(localFile, 'Updated workspace instructions');
    const now = new Date();
    await utimes(localFile, now, new Date(now.getTime() + 1_000));
    await turn('Updated workspace instructions');
    await toggle(localId, false);
    await turn('Global instructions');
    await toggle(userId, false);
    await turn();

    expect((await deleteEntry('builtin:skill-installer')).status).toBe(403);
    expect((await deleteEntry('workspace:../../outside')).status).toBe(400);
    const outside = path.join(workspace.directory, 'outside', 'SKILL.md');
    await skill(outside, 'Do not remove', 'outside');
    await symlink(path.dirname(outside), path.join(workspaceRoot, 'outside'), 'junction');
    expect((await deleteEntry(`workspace:${workspace.id}:outside`)).status).toBe(404);
    expect(await readFile(outside, 'utf8')).toContain('Do not remove');
    const removed = await deleteEntry(localId);
    expect(removed.status).toBe(200);
    expect((await removed.json()).skills).not.toContainEqual(expect.objectContaining({ id: localId }));
    await expect(readFile(localFile)).rejects.toMatchObject({ code: 'ENOENT' });
    expect((await deleteEntry(userId)).status).toBe(200);
    await expect(readFile(userFile)).rejects.toMatchObject({ code: 'ENOENT' });
    await skill(userFile, 'Reinstalled instructions');
    await turn('Reinstalled instructions');
  } finally {
    events.close();
    await rm(path.dirname(userFile), { recursive: true, force: true });
  }
});

test('workspace root AGENTS.md is visible, updates an open session, and ignores parent or nested AGENTS.md', async () => {
  const { server, workspace, model, snapshot, message, conversationEvents } = await createConversation();
  const pi = path.join(workspace.directory, '.pi');
  const agentsFile = path.join(workspace.directory, 'AGENTS.md');
  const nestedRepo = path.join(workspace.directory, 'papers', 'repo');
  const events = await conversationEvents();
  try {
    await events.read();
    await writeFile(path.join(workspace.directory, 'public.md'), 'Visible material');
    await mkdir(nestedRepo, { recursive: true });
    await writeFile(path.join(nestedRepo, 'AGENTS.md'), 'Nested paper repo rule');
    await writeFile(path.join(pi, 'memory.md'), 'Legacy memory entry');
    const skillDir = path.join(pi, 'skills', 'notes');
    await mkdir(skillDir, { recursive: true });
    await writeFile(path.join(skillDir, 'SKILL.md'), '---\nname: notes\ndescription: Record notes\n---\n');
    const firstLine = '研究目标：核实化合物的测量单位。';
    await writeFile(agentsFile, firstLine);

    const files = await server.api(`${workspace.resource}/files`);
    expect(files.status).toBe(200);
    expect((await files.json()).map((entry: { path: string }) => entry.path).sort()).toEqual(['AGENTS.md', 'papers', 'public.md']);
    expect(await (await server.api(`${workspace.resource}/files?q=SKILL`)).json()).toEqual([]);

    async function turn(text: string) {
      const response = await message(text);
      expect(response.status).toBe(202);
      const { id } = await response.json();
      await expect.poll(async () => (await snapshot()).run).toMatchObject({ id, status: 'completed' });
      return model.systemPrompts.at(-1);
    }
    const firstPrompt = await turn('What is the goal?');
    expect(firstPrompt).toContain(`<project_instructions path="${agentsFile}">\n${firstLine}\n</project_instructions>`);
    expect(firstPrompt).not.toMatch(/Nested paper repo rule|Legacy memory entry|仓库开发约定/);

    const secondLine = '所有实验结果优先保留三位有效数字。';
    await writeFile(agentsFile, secondLine);
    const updatedPrompt = await turn('What changed?');
    expect(updatedPrompt).toContain(`<project_instructions path="${agentsFile}">\n${secondLine}\n</project_instructions>`);
    expect(updatedPrompt).not.toContain(firstLine);

    await rm(agentsFile);
    expect(await turn('What applies now?')).not.toContain('<project_instructions');
  } finally { events.close(); }
});

test('the global assistant prompt uses the bundled default, updates live in an open conversation, and stays cleared', async () => {
  const { server, workspace, model, message, waitForRun, conversationEvents } = await createConversation();
  const url = '/settings/assistant-prompt';
  const defaultPrompt = await readFile(path.resolve('src/app/conversations/prompts/assistant-prompt.default.md'), 'utf8');
  const workspacePi = path.join(workspace.directory, '.pi');
  await writeFile(path.join(workspacePi, 'APPEND_SYSTEM.md'), 'Workspace prompt marker');
  await writeFile(path.join(server.dataDir, 'pi/APPEND_SYSTEM.md'), 'Runtime prompt marker');
  expect(await (await server.api(url)).json()).toEqual({ prompt: defaultPrompt });
  expect((await server.api(url, json('PUT', { prompt: 1 }))).status).toBe(400);
  expect((await server.api(url, { ...json('PUT', { prompt: 'Foreign prompt' }), headers: { Origin: 'http://foreign.example' } })).status).toBe(403);

  try {
    await message('Default question');
    await waitForRun();
    expect(model.systemPrompts.at(-1)).toContain(defaultPrompt);
    expect(model.systemPrompts.at(-1)).not.toMatch(/Workspace prompt marker|Runtime prompt marker/);

    const prompt = 'Use SI units.\nCite the original sources.';
    expect((await server.api(url, json('PUT', { prompt }))).status).toBe(200);
    await server.restart();
    expect(await (await server.api(url)).json()).toEqual({ prompt });

    const events = await conversationEvents();
    try {
      await events.read();
      await message('First question');
      await waitForRun();
      expect(model.systemPrompts.at(-1)).toContain(prompt);
      expect(model.systemPrompts.at(-1)).not.toContain(defaultPrompt);
      expect(model.systemPrompts.at(-1)).not.toMatch(/Workspace prompt marker|Runtime prompt marker/);

      expect((await server.api(url, json('PUT', { prompt: '' }))).status).toBe(200);
      await message('Second question');
      const current = await waitForRun();
      expect(model.systemPrompts.at(-1)).not.toContain(defaultPrompt);
      expect(model.systemPrompts.at(-1)).not.toMatch(/Use SI units|Workspace prompt marker|Runtime prompt marker/);
      expect(current.messages.filter(message => message.role === 'user').map(message => message.text))
        .toEqual(['Default question', 'First question', 'Second question']);
    } finally {
      events.close();
    }

    await server.restart();
    expect(await (await server.api(url)).json()).toEqual({ prompt: '' });
  } finally {
    await rm(path.join(server.dataDir, 'assistant-prompt.md'), { force: true });
  }
});
