import assert from 'node:assert/strict';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { emptyWorkspace, json } from './helpers.mjs';
import { drag } from './spatial-interactions.mjs';
import { mockMicrophone, voiceFixture } from './voice.mjs';

const actionsLabel = '添加与操作';
const attachLabel = '引用工作区材料';
const uploadLabel = '上传文件或图片';
const sendLabel = '发送消息';
const stopLabel = '停止回答';
const queueLabel = '加入待发送';
const finishLabel = '完成录音';
const button = (scope, name) => scope.getByRole('button', { name, exact: typeof name === 'string' });

async function conversation(browser, server, { width = 1366, prepare, ...options } = {}) {
  return emptyWorkspace(browser, server, width, async (page, workspace) => {
    const response = await server.api(workspace.resource + '/conversations', json('POST', { id: crypto.randomUUID(), name: '输入框验收' }));
    assert.equal(response.status, 201, await response.text());
    await prepare?.(page, workspace);
  }, options);
}

function composer(page) {
  const root = page.locator('.composer');
  return { root, draft: root.locator('textarea'), actions: button(root, actionsLabel), menu: page.getByRole('dialog', { name: actionsLabel }) };
}

async function post(page, suffix, action, status = 202, method = 'POST') {
  const pending = page.waitForResponse(response => response.request().method() === method && new URL(response.url()).pathname.endsWith(suffix));
  const [response] = await Promise.all([pending, action()]);
  assert.equal(response.status(), status, await response.text());
  return response.request().postDataJSON();
}

async function focused(locator) {
  await locator.and(locator.page().locator(':focus')).waitFor();
}

async function reply(page, count) {
  await page.locator('.chat-message.assistant').getByText('测试回答', { exact: true }).nth(count - 1).waitFor();
  await button(composer(page).root, stopLabel).waitFor({ state: 'hidden' });
}

async function paste(draft, text) {
  return draft.evaluate((el, text) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', text);
    return el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }));
  }, text);
}

async function checkOverlay(page, label) {
  const overlay = page.locator('.composer-drop-overlay').getByText(label, { exact: true });
  await overlay.waitFor();
  const [inside, outside] = await Promise.all([overlay.boundingBox(), page.locator('.composer-area').boundingBox()]);
  assert.ok(inside.x >= outside.x && inside.y >= outside.y && inside.x + inside.width <= outside.x + outside.width &&
    inside.y + inside.height <= outside.y + outside.height, JSON.stringify({ inside, outside }));
}

export async function checkComposerVoice(browser, server) {
  const transcript = '实验结果已经记录';
  const speech = await voiceFixture(server, transcript);
  let page;
  try {
    ({ page } = await conversation(browser, server, { prepare: mockMicrophone }));
    const { root, draft, actions, menu } = composer(page);
    const stage = page.locator('.conversation-stage');
    await stage.and(page.locator('[data-empty=true]')).waitFor();
    const area = page.locator('.composer-area');
    const initial = await area.boundingBox();
    const emptyHistory = await page.locator('.conversation-messages').boundingBox();
    assert.ok(initial.width <= 720 && emptyHistory.height >= 350, JSON.stringify({ initial, emptyHistory }));
    await page.locator('.conversation-messages').click({ button: 'right', position: { x: 22, y: 285 } });
    await page.getByRole('menuitem', { name: '新建对话' }).waitFor();
    await page.keyboard.press('Escape');

    const mic = root.locator('.voice-button[data-ready=true]');
    const finish = button(root, finishLabel);
    const record = async (capture = true) => {
      await mic.click();
      await focused(finish);
      if (capture) await root.locator('.dictation time').getByText('0:01', { exact: true }).waitFor();
    };
    assert.equal(await mic.getAttribute('data-primary'), 'true');
    const idle = await root.evaluate(el => ({ height: el.offsetHeight, border: getComputedStyle(el).borderColor, shadow: getComputedStyle(el).boxShadow }));
    await record(false);
    assert.equal(await draft.isVisible(), false);
    const dictation = root.locator('.dictation');
    const bars = dictation.locator('.voice-waveform i');
    assert.equal(await bars.count(), 18);
    assert.deepEqual(await root.evaluate(el => ({ height: el.offsetHeight, border: getComputedStyle(el).borderColor, shadow: getComputedStyle(el).boxShadow })), idle);
    assert.equal(await finish.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
    await page.evaluate(() => window.setMockMicrophoneLevel(0));
    const waitForWave = (threshold, expected) => page.waitForFunction(({ threshold, expected }) => {
      const active = [...document.querySelectorAll('.voice-waveform i')]
        .filter(el => new DOMMatrix(getComputedStyle(el).transform).d > threshold).length;
      return expected ? active >= expected : active === 0;
    }, { threshold, expected });
    await waitForWave(.17, 0);
    await page.evaluate(() => window.setMockMicrophoneLevel(0.16));
    await waitForWave(.35, 12);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => [...document.querySelectorAll('.voice-waveform i')].every(el => !el.style.transform));
    assert.deepEqual(await bars.first().evaluate(el => [getComputedStyle(el).animationName, new DOMMatrix(getComputedStyle(el).transform).d]), ['none', .4]);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.keyboard.press('Escape');
    await focused(draft);
    assert.equal(speech.uploads, 0);

    await mic.press('Space');
    await focused(finish);
    assert.equal(await finish.evaluate(el => getComputedStyle(el).outlineWidth), '1px');
    assert.equal(await dictation.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
    assert.equal(await root.evaluate(el => getComputedStyle(el).boxShadow), idle.shadow);
    await root.locator('.dictation time').getByText('0:01', { exact: true }).waitFor();
    await page.keyboard.press('Enter');
    await focused(draft);
    assert.equal(await draft.inputValue(), transcript);
    assert.equal(await mic.getAttribute('data-primary'), 'false');
    await button(root, sendLabel).waitFor();

    await draft.fill('草稿：');
    await draft.press('End');
    await record();
    assert.equal(await draft.isVisible(), true);
    await finish.click();
    await focused(draft);
    assert.equal(await draft.inputValue(), '草稿： ' + transcript);

    await actions.click();
    await button(menu, attachLabel).click();
    await button(menu, 'first.txt').click();
    await focused(draft);
    await draft.fill('键盘直发：');
    await draft.press('End');
    const folded = '声音和粘贴。'.repeat(160);
    assert.equal(await paste(draft, folded), false);
    await record();
    const sent = await post(page, '/messages', () => page.keyboard.press('Control+Enter'));
    assert.equal(sent.text, '键盘直发： ' + transcript + '\n\n' + folded);
    assert.deepEqual(sent.attachments, ['first.txt']);
    await focused(draft);
    assert.equal(await draft.inputValue(), '');
    await stage.and(page.locator('[data-empty=true]')).waitFor({ state: 'detached' });
    await reply(page, 1);
    const docked = await area.boundingBox();
    assert.ok(docked.y > initial.y + 100, JSON.stringify({ initial, docked }));

    await draft.fill('点击直发：');
    await draft.press('End');
    await record();
    const clicked = await post(page, '/messages', () => button(root, '完成并发送').click());
    assert.equal(clicked.text, '点击直发： ' + transcript);
    await reply(page, 2);
    assert.equal(speech.uploads, 4);
  } finally { await page?.close(); await speech.close(); }
}

export async function checkComposerActions(browser, server) {
  const { page } = await conversation(browser, server, { prepare: async (_page, workspace) => {
    const papers = path.join(workspace.directory, 'papers');
    await Promise.all(['notes', 'study'].map(name => mkdir(path.join(papers, name), { recursive: true })));
    await Promise.all([
      ...['first.txt', 'second.txt'].map(name => rename(path.join(workspace.directory, name), path.join(papers, name))),
      writeFile(path.join(papers, 'notes/reference.txt'), 'Nested reference.'),
      writeFile(path.join(papers, 'study/research.json'), JSON.stringify({ type: 'paper', title: '实验论文', main: 'main.txt' })),
      writeFile(path.join(papers, 'study/main.txt'), 'Paper main file.'),
    ]);
  } });
  const inFlight = new Map();
  const importNames = [];
  const cancelled = [];
  try {
    await page.route('**/imports', async route => {
      const name = /filename="([^"]+)"/.exec(route.request().postData())?.[1];
      importNames.push(name);
      if (name === 'error.txt') return route.fulfill({ status: 400, json: { message: '试验上传失败' } });
      const gate = Promise.withResolvers();
      inFlight.set(name, gate);
      await gate.promise;
      if (name === 'cancel.txt') await route.abort();
      else await route.continue();
    });
    page.on('requestfailed', request => { if (request.url().endsWith('/imports')) cancelled.push(request.failure()?.errorText); });
    const { root, draft, actions, menu } = composer(page);
    await draft.waitFor();
    const closedHeight = (await root.boundingBox()).height;
    await draft.fill('/');
    const slash = page.getByRole('listbox', { name: '斜杠命令' });
    const installer = slash.getByRole('option', { name: '/skill:skill-installer', exact: true });
    await installer.waitFor();
    assert.equal(await installer.locator('.slash-command-name').textContent(), 'skill-installer');
    assert.equal(await installer.evaluate(el => el.offsetHeight), 34);
    const [box, pop] = await Promise.all([root.boundingBox(), slash.boundingBox()]);
    assert.ok(Math.abs(box.height - closedHeight) <= 1 && pop.y + pop.height <= box.y + 1,
      JSON.stringify({ closedHeight, box, pop }));
    await draft.press('ArrowUp');
    await slash.getByRole('option', { selected: true }).waitFor();
    await draft.press('Escape');
    await slash.waitFor({ state: 'detached' });
    assert.ok(Math.abs((await root.boundingBox()).height - closedHeight) <= 1);
    await draft.fill('');
    const materials = page.locator('.file-browser-tree');
    const search = menu.getByRole('searchbox');
    const parent = button(menu, '返回上一级目录');
    const openFiles = async () => {
      await actions.click();
      await button(menu, attachLabel).click();
      await focused(search);
    };
    assert.equal(await actions.evaluate(el => el.offsetHeight), 30);
    assert.equal(await draft.evaluate(el => getComputedStyle(el).fontSize), await page.locator('html').evaluate(el => getComputedStyle(el).fontSize));
    await openFiles();
    assert.deepEqual(await menu.evaluate(el => {
      const { animationName, backdropFilter } = getComputedStyle(el);
      return [animationName, el.dataset.side === 'bottom' ? 'surface-in-down' : 'surface-in', backdropFilter];
    }).then(([animation, expected, filter]) => [animation === expected, filter]), [true, 'blur(14px) saturate(1.55)']);
    assert.deepEqual(await search.evaluate(el => {
      const { outlineStyle, borderBottomWidth } = getComputedStyle(el);
      return [outlineStyle, borderBottomWidth, el.offsetHeight];
    }), ['none', '0px', 26]);
    assert.equal(await menu.locator('.composer-actions-view').evaluate(el => getComputedStyle(el).animationName), 'menu-view-in');
    await button(menu, 'papers').click();
    await button(menu, 'notes').click();
    await menu.getByPlaceholder('papers/notes', { exact: true }).waitFor();
    await button(menu, 'reference.txt').waitFor();
    await parent.click();
    await menu.getByPlaceholder('papers', { exact: true }).waitFor();
    assert.equal(await button(menu, 'reference.txt').count(), 0);
    await parent.click();
    await button(menu, 'papers').waitFor();
    await button(menu, '返回操作菜单').click();
    await button(menu, attachLabel).click();
    await button(menu, 'papers').click();
    await button(menu, 'notes').click();
    await button(menu, 'reference.txt').click();
    await menu.waitFor({ state: 'hidden' });
    await focused(draft);

    await openFiles();
    await button(menu, 'papers').click();
    await button(menu, 'notes').click();
    await search.fill('实验论文');
    await button(menu, 'papers/study').click();
    await focused(draft);
    await openFiles();
    await search.fill('first');
    await button(menu, 'papers/first.txt').click();
    await focused(draft);
    assert.deepEqual(importNames, []);

    const external = await page.evaluateHandle(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File(['drop'], 'drop.txt'));
      return transfer;
    });
    await draft.dispatchEvent('dragenter', { dataTransfer: external });
    await checkOverlay(page, '松手添加附件');
    await draft.dispatchEvent('dragleave', { dataTransfer: external });
    await external.dispose();
    await button(materials, 'papers').click();
    await drag(page, button(materials, 'second.txt'), draft, { during: () => checkOverlay(page, '松手引用工作区材料') });
    await root.locator('.composer-file').getByText('second.txt', { exact: true }).waitFor();
    assert.deepEqual(importNames, []);

    async function chooseFile(name) {
      await actions.click();
      const chooser = page.waitForEvent('filechooser');
      await button(menu, uploadLabel).click();
      await (await chooser).setFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(name) });
      await menu.waitFor({ state: 'hidden' });
    }
    await chooseFile('cancel.txt');
    await chooseFile('keep.txt');
    const pending = name => root.locator('.composer-file[data-uploading=true]').filter({ hasText: name });
    await pending('cancel.txt').waitFor();
    await pending('keep.txt').waitFor();
    assert.equal(await button(root, sendLabel).isDisabled(), true);
    const aborted = page.waitForEvent('requestfailed', request => request.url().endsWith('/imports') && request.postData()?.includes('cancel.txt'));
    await button(pending('cancel.txt'), '取消上传 cancel.txt').click();
    assert.match((await aborted).failure().errorText, /ERR_ABORTED/);
    await pending('cancel.txt').waitFor({ state: 'detached' });
    await pending('keep.txt').waitFor();
    const kept = page.waitForResponse(response => response.url().endsWith('/imports') && response.ok());
    inFlight.get('keep.txt').resolve();
    await kept;
    await root.locator('.composer-file:not([data-uploading])').getByText('keep.txt', { exact: true }).waitFor();
    assert.deepEqual(cancelled, ['net::ERR_ABORTED']);

    await actions.click();
    const skillMenu = button(menu, '插入技能');
    if (await skillMenu.count()) {
      await skillMenu.click();
      await menu.getByRole('searchbox').fill('skill-installer');
    }
    await button(menu, 'skill-installer').click();
    await focused(draft);
    assert.equal(await draft.inputValue(), '/skill:skill-installer ');

    await chooseFile('error.txt');
    const notice = page.locator('.composer-notice');
    await notice.getByRole('alert').waitFor();
    await button(notice, '关闭').click();
    await notice.waitFor({ state: 'detached' });
    await draft.fill('短粘贴');
    assert.equal(await paste(draft, '短'), true);
    const long = Array.from({ length: 12 }, (_, index) => `观察 ${index}`).join('\n');
    assert.equal(await paste(draft, long), false);
    const chip = button(root, '粘贴文本 · 12 行');
    await chip.click();
    const preview = page.getByRole('dialog', { name: '粘贴文本 · 12 行' });
    assert.equal(await preview.locator('pre').textContent(), long);
    await button(preview, '展开到输入框').click();
    await focused(draft);
    assert.equal(await draft.inputValue(), '短粘贴\n\n' + long);
    await chip.waitFor({ state: 'detached' });
    await button(root, '展开输入框').click();
    await root.locator('[data-expanded=true]').waitFor();
    await button(root, '收起输入框').click();
    await root.locator('[data-expanded=false]').waitFor();
    await draft.fill('');
    assert.equal(await paste(draft, long), false);
    const sent = await post(page, '/messages', () => button(root, sendLabel).click());
    assert.equal(sent.text, long);
    assert.deepEqual(sent.attachments, ['papers/notes/reference.txt', 'papers/study/main.txt', 'papers/first.txt', 'papers/second.txt', 'inbox/keep.txt']);
    await reply(page, 1);
    assert.equal(await root.locator('.context-usage').count(), 0);
    await actions.click();
    await checkContextCard(menu, '1,260 / 32,000', '4%');
    await page.keyboard.press('Escape');
    await draft.fill('[HIGH-CONTEXT]');
    await post(page, '/messages', () => button(root, sendLabel).click());
    const indicator = button(root, '上下文用量');
    await indicator.getByText('63%').waitFor();
    await indicator.click();
    await checkContextCard(page.getByRole('dialog', { name: '上下文用量' }), '20,026 / 32,000', '63%');
  } finally {
    for (const gate of inFlight.values()) gate.resolve();
    await page.close();
  }
}

async function checkContextCard(scope, tokens, percent) {
  const card = scope.getByRole('group', { name: '上下文用量' });
  await card.getByText(tokens, { exact: true }).waitFor();
  await card.getByText(percent, { exact: true }).waitFor();
  assert.equal(await card.locator('.context-ring').getAttribute('width'), '14');
  assert.equal(await card.locator('.context-ring-fill').evaluate(el => getComputedStyle(el).transitionProperty), 'stroke-dasharray');
  assert.equal(await card.locator('.context-progress').evaluate(el => el.offsetHeight), 3);
  const fill = await card.locator('.context-progress-fill').evaluate(el => Number(el.style.getPropertyValue('--context-fill')));
  assert.ok(Math.abs(fill - parseInt(percent, 10) / 100) <= .01, `Unexpected fill ${fill} for ${percent}`);
  assert.equal(await button(card, '压缩上下文').evaluate(el => el.offsetHeight), 30);
}

export async function checkCompactionPill(page) {
  const separator = page.locator('details.conversation-compaction');
  const pill = separator.locator('summary .conversation-compaction-pill');
  const checkpoint = separator.getByText('Earlier findings', { exact: true });
  await pill.getByText('已压缩较早上下文').waitFor();
  assert.equal(await separator.evaluate(el => el.open), false);
  await pill.click();
  await checkpoint.waitFor();
  await pill.click();
  await checkpoint.waitFor({ state: 'hidden' });
  assert.equal(await separator.evaluate(el => el.open), false);
}

async function tabTo(page, target) {
  await target.waitFor();
  for (let step = 0; step < 100; step++) {
    if (await target.and(page.locator(':focus')).count()) return;
    await page.keyboard.press('Tab');
  }
  assert.fail(`Could not reach ${target} by Tab: ${await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 500))}`);
}

async function touchSize(locator) {
  await locator.tap({ trial: true });
  const size = await locator.boundingBox();
  assert.ok(size.width >= 44 && size.height >= 44, `${locator} ${JSON.stringify(size)}`);
}

async function touchTextField(locator) {
  await touchSize(locator);
  assert.ok(await locator.evaluate(el => parseFloat(getComputedStyle(el).fontSize) * el.currentCSSZoom >= 16),
    `${locator} is small enough to trigger touch zoom`);
}

export async function checkComposerInputModes(browser, server, touch) {
  const { page } = await conversation(browser, server, { width: touch ? 393 : 1366, hasTouch: touch, reducedMotion: 'reduce' });
  try {
    const { root, draft, actions, menu } = composer(page);
    await draft.waitFor();
    const activate = async locator => {
      if (touch) { await touchSize(locator); await locator.tap(); }
      else { await tabTo(page, locator); await page.keyboard.press('Enter'); }
    };
    const input = async text => {
      if (touch) { await draft.tap(); await draft.fill(text); }
      else { await tabTo(page, draft); await page.keyboard.type(text); }
    };
    if (touch) {
      await touchTextField(draft);
      await input('/');
      const command = page.getByRole('option', { name: '/skill:skill-installer', exact: true });
      await activate(command);
      await focused(draft);
      assert.equal(await draft.inputValue(), '/skill:skill-installer ');
    }
    await input('[SLOW] ' + (touch ? 'Touch' : 'Keyboard'));
    await activate(actions);
    assert.deepEqual(await menu.evaluate(el => {
      const { animationName, animationDuration, transform } = getComputedStyle(el);
      return [animationName, animationDuration, transform];
    }), ['fade-in', '0.08s', 'none']);
    if (!touch) {
      await focused(button(menu, uploadLabel));
      await page.keyboard.press('Escape');
      await focused(actions);
      await page.keyboard.press('Enter');
      await page.keyboard.press('ArrowDown');
      await focused(button(menu, attachLabel));
    }
    await activate(button(menu, attachLabel));
    if (touch) {
      await touchTextField(menu.getByRole('searchbox'));
      await touchSize(button(menu, '返回操作菜单'));
    }
    await activate(button(menu, 'first.txt'));
    await focused(draft);
    if (touch) await touchSize(button(root, '移除 first.txt'));
    const initial = await post(page, '/messages', () => activate(button(root, sendLabel)));
    assert.deepEqual(initial.attachments, ['first.txt']);
    const stop = button(root, stopLabel);
    await stop.waitFor();
    assert.equal(await draft.getAttribute('placeholder'), '输入下一条消息（将排队发送）…');
    assert.equal(await root.locator('.voice-button').getAttribute('data-primary'), 'false');

    const model = root.locator('.model-selector-trigger');
    await activate(model);
    const models = page.locator('.model-selector-panel');
    if (touch) {
      await touchTextField(models.getByRole('textbox'));
      await touchSize(models.locator('.model-thinking label > span').first());
      await touchSize(models.locator('.model-settings-link'));
    }
    await activate(button(page, /纯文本模型/));
    if (touch) await model.tap();
    else await page.keyboard.press('Escape');
    await page.locator('.model-selector-panel').waitFor({ state: 'hidden' });
    await input('Follow-up');
    const queued = await post(page, '/messages', () => activate(button(root, queueLabel)));
    assert.equal(queued.model, 'test/text-only');
    const edit = button(page.locator('.composer-queue'), '编辑排队消息 1');
    await edit.waitFor();
    if (touch) await touchSize(page.locator('.composer-queue li .icon-button').last());
    await input('Draft');
    await post(page, '/queue', () => activate(edit), 200, 'DELETE');
    await focused(draft);
    assert.equal(await draft.inputValue(), 'Draft\n\nFollow-up');
    await post(page, '/stop', () => activate(stop), 200);
    await stop.waitFor({ state: 'hidden' });
  } finally { await page.close(); }
}
