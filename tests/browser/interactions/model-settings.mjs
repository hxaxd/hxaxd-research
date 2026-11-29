import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

import { startWorkbenchServer } from '../../support/workbench-server.mjs';

export async function checkModelRefreshRaces(browser) {
  const server = await startWorkbenchServer();
  const release = Promise.withResolvers();
  let page;
  try {
    await writeFile(path.join(server.dataDir, 'pi', 'auth.json'), JSON.stringify({ deepseek: { type: 'api_key', key: 'test-only-key' } }));
    const [speechBefore, modelsBefore] = await Promise.all(['/speech', '/models'].map(async resource => {
      const response = await server.api(resource);
      assert.equal(response.status, 200);
      return response.json();
    }));
    assert.ok(speechBefore.registeredInputs.some(input => input.id === 'deepseek'));
    assert.ok(modelsBefore.models.some(model => model.provider === 'deepseek'));
    const workspace = await server.createWorkspace();
    const id = crypto.randomUUID();
    const created = await server.api(workspace.resource + '/conversations', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, name: '模型刷新' }),
    });
    assert.equal(created.status, 201, await created.text());
    page = await browser.newPage({ viewport: { width: 1366, height: 850 } });
    page.setDefaultTimeout(10_000);
    await page.context().addCookies([{ name: 'research-locale', value: 'zh-CN', url: server.origin }]);
    const speechUrl = server.origin + '/api/speech';
    const modelsUrl = server.origin + '/api/models';
    const failed = new Set();
    page.on('requestfailed', request => failed.add(request));
    async function delayResponse(route, json) {
      await release.promise;
      await route.fulfill({ json });
    }
    let speechCalls = 0;
    await page.route(speechUrl, route => {
      if (++speechCalls === 1) return route.fulfill({ status: 503, json: { error: { message: 'Temporary speech error' } } });
      return speechCalls === 2 ? delayResponse(route, speechBefore) : route.continue();
    });
    let modelCalls = 0;
    await page.route(modelsUrl, route => ++modelCalls === 1 ? delayResponse(route, modelsBefore) : route.continue());

    const [initialSpeech, staleModels] = await Promise.all([
      page.waitForResponse(speechUrl), page.waitForRequest(modelsUrl),
      page.goto(server.origin + workspace.resource + '?conversation=' + id),
    ]);
    assert.equal(initialSpeech.status(), 503);
    await page.getByRole('button', { name: '语音输入未配置', exact: true }).waitFor();
    await page.getByRole('button', { name: '选择模型', exact: true }).click();
    const settings = page.getByRole('dialog', { name: '设置', exact: true });
    const retried = page.waitForRequest(speechUrl);
    await page.getByRole('button', { name: '模型设置', exact: true }).click();
    const staleSpeech = await retried;
    // Deliver the real pre-mutation snapshots only after the disconnect refresh has finished.
    const freshSpeech = page.waitForResponse(speechUrl);
    const freshModels = page.waitForResponse(modelsUrl);
    await settings.getByRole('region', { name: '文字', exact: true }).getByRole('button', { name: '断开', exact: true }).click();
    const [speech, models] = await Promise.all([freshSpeech, freshModels]);
    assert.equal(speech.status(), 200);
    assert.equal(models.status(), 200);
    await settings.getByRole('region', { name: '语音', exact: true }).getByText('暂无连接', { exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await settings.waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: '选择模型', exact: true }).click();
    const options = page.getByRole('group', { name: '可用模型' });
    await options.getByText('暂无可用模型', { exact: true }).waitFor();
    release.resolve();
    await page.unrouteAll({ behavior: 'wait' });
    for (const request of [staleSpeech, staleModels]) {
      assert.ok(failed.has(request), `Pre-disconnect request was not cancelled: ${request.url()}`);
    }
    assert.equal(await options.getByRole('button').count(), 0);
  } finally {
    release.resolve();
    await page?.close();
    await server.close();
  }
}
