import assert from 'node:assert/strict';
import { createServer } from 'node:http';

import { emptyWorkspace, json, listenOnLoopback } from './helpers.mjs';

export function mockMicrophone(page) {
  return page.addInitScript(() => {
    // Exercise MediaRecorder without a physical microphone.
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext();
      const source = context.createOscillator();
      const gain = source.connect(context.createGain());
      const destination = gain.connect(context.createMediaStreamDestination());
      source.frequency.value = 440;
      gain.gain.value = 0.16;
      window.setMockMicrophoneLevel = value => { gain.gain.value = value; };
      source.start();
      const [track] = destination.stream.getAudioTracks();
      const stop = track.stop.bind(track);
      track.stop = () => { stop(); void context.close(); };
      return destination.stream;
    };
  });
}

export async function voiceFixture(server, transcript) {
  let uploads = 0;
  const speech = createServer(async (request, response) => {
    let bytes = 0;
    for await (const chunk of request) bytes += chunk.length;
    if (request.url !== '/v1/audio/transcriptions' || !bytes) { response.writeHead(400).end(); return; }
    uploads++;
    response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ text: transcript }));
  });
  const origin = await listenOnLoopback(speech);
  let connectionId;
  async function close() {
    try { if (connectionId) await server.api('/speech/connections/' + connectionId, { method: 'DELETE' }); }
    finally {
      speech.closeAllConnections();
      await new Promise(resolve => speech.close(resolve));
    }
  }
  try {
    const connection = await server.api('/speech/connections', json('POST', {
      name: 'Test voice', protocol: 'file', baseUrl: origin + '/v1', model: 'test-speech', key: 'test-only-key',
    }));
    assert.equal(connection.status, 200);
    connectionId = (await connection.json()).activeId;
    return { get uploads() { return uploads; }, close };
  } catch (error) {
    await close();
    throw error;
  }
}

export async function checkFloatingVoice(browser, server, model) {
  const transcript = '请解释当前阅读材料';
  const speech = await voiceFixture(server, transcript);
  let page;
  try {
    ({ page } = await emptyWorkspace(browser, server, 1366, mockMicrophone));
    await page.getByRole('button', { name: 'first.txt', exact: true }).click();
    const comparison = page.locator('.file-leaf').filter({ has: page.getByRole('button', { name: 'second.txt', exact: true }) });
    await comparison.hover();
    await comparison.getByRole('button', { name: '在右侧并排打开' }).click();
    await page.getByRole('tab', { name: 'first.txt' }).click();
    await page.getByRole('button', { name: '收起对话栏' }).click();
    const mic = page.getByRole('button', { name: '快捷语音提问' });
    const confirm = page.getByRole('button', { name: '完成录音并发送' });
    await mic.click();
    await page.locator('.quick-voice').getByRole('button', { name: '取消录音' }).click();
    await mic.click();
    await page.locator('.quick-voice time').getByText('0:01', { exact: true }).waitFor();
    const sent = page.waitForRequest(request => request.method() === 'POST' && request.url().endsWith('/messages'));
    await confirm.click();
    const { id, ...input } = (await sent).postDataJSON();
    assert.match(id, /^[0-9a-f-]{36}$/i);
    assert.deepEqual(input, {
      text: transcript, reading: { path: 'first.txt' }, secondaryReading: { path: 'second.txt' },
      model: 'test/test-model', thinkingLevel: 'off', queueIfBusy: true,
    });
    const status = page.getByRole('button', { name: '已回答 · 查看对话' });
    await status.waitFor().catch(async error => {
      const url = (await sent).url().replace(/\/messages$/, '');
      const snapshot = await fetch(url, { signal: AbortSignal.timeout(3000) }).then(response => response.text()).catch(String);
      throw new Error(`Quick voice failed to report completion: ${await page.locator('.quick-voice').allTextContents()}; ${snapshot}`, { cause: error });
    });
    assert.equal(speech.uploads, 1);
    assert.match(model.userTurns.at(-1), /first\.txt[\s\S]+对照阅读文档：[\s\S]+second\.txt/);
    await status.click();
    await page.locator('.conversation-panel').getByText('测试回答', { exact: true }).waitFor();
    await page.locator('.conversation-panel').getByText(transcript, { exact: true }).waitFor();
    await page.locator('.quick-voice').waitFor({ state: 'detached' });
  } finally {
    await page?.close();
    await speech.close();
  }
}
