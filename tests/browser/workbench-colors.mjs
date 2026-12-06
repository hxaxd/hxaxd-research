import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

import { json } from './interactions/helpers.mjs';

export async function checkColors(browser, server) {
  const workspace = await server.createWorkspace();
  await writeFile(path.join(workspace.directory, 'notes.txt'), 'Check editor contrast');
  const id = crypto.randomUUID();
  const conversations = workspace.resource + '/conversations';
  const created = await server.api(conversations, json('POST', { id, name: '主题验收' }));
  assert.equal(created.status, 201, await created.text());
  const execution = await server.api(`${conversations}/${id}/messages`, json('POST', {
    id: crypto.randomUUID(), text: '[HIGH-CONTEXT] Check color contrast', model: 'test/test-model',
  }));
  assert.equal(execution.status, 202, await execution.text());
  const page = await browser.newPage({ viewport: { width: 1366, height: 850 }, reducedMotion: 'reduce' });
  try {
    await page.context().addCookies([{ name: 'research-locale', value: 'zh-CN', url: server.origin }]);
    await page.goto(`${server.origin}${workspace.resource}?conversation=${id}`);
    await checkWorkbenchColors(page);
  } finally {
    await page.context().close();
  }
}

async function checkWorkbenchColors(page) {
  await page.locator('.composer .context-usage').waitFor();
  await page.getByRole('button', { name: 'notes.txt', exact: true }).click();
  await page.getByRole('button', { name: '编辑', exact: true }).click();
  await page.getByRole('textbox', { name: '文本内容' }).fill('Check editor contrast');
  await page.getByRole('button', { name: '设置', exact: true }).click();
  await page.getByRole('button', { name: '外观', exact: true }).click();
  const settings = page.locator('.settings-dialog');

  for (const mode of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: mode === 'light' ? 'dark' : 'light' });
    await settings.locator(`input[name="appearance-mode"][value="${mode}"]`).check();
    await page.waitForFunction(mode => getComputedStyle(document.querySelector('.materials-header .brand-mark'))
      .backgroundImage.includes(`/icons/brand-${mode}.svg`), mode);
    const choices = settings.locator(`input[name="${mode}-palette"]`);
    const palettes = await choices.all();
    assert.equal(palettes.length, 20, `${mode} mode must offer twenty palettes`);
    assert.equal(await palettes[0].inputValue(), mode === 'light' ? 'github-light' : 'one-dark-pro');
    const fieldset = settings.getByRole('group', { name: mode === 'light' ? '浅色模式' : '暗色模式', exact: true });
    for (const name of ['经典编辑器', '设计风尚']) {
      assert.equal(await fieldset.getByRole('group', { name }).getByRole('radio').count(), 10, `${mode} / ${name}`);
    }
    for (const choice of palettes) {
      const id = await choice.inputValue();
      await choice.check();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const results = await page.evaluate(id => {
        const element = selector => document.querySelector(selector);
        const style = (selector, pseudo) => {
          const target = element(selector);
          if (!target) throw new Error(`Missing contrast sample: ${selector}`);
          return getComputedStyle(target, pseudo);
        };
        const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        function luminance(color) {
          canvas.clearRect(0, 0, 1, 1);
          canvas.fillStyle = color;
          canvas.fillRect(0, 0, 1, 1);
          const [r, g, b, alpha] = canvas.getImageData(0, 0, 1, 1).data;
          if (alpha !== 255) throw new Error('Expected an opaque test surface, got ' + color);
          const linear = channel => channel <= 10 ? channel / 3294.6 : ((channel / 255 + .055) / 1.055) ** 2.4;
          return .2126 * linear(r) + .7152 * linear(g) + .0722 * linear(b);
        }
        const contrasts = [
          ['.workspace-name button', '.materials-header'],
          ['.materials-heading', '.materials-panel'],
          ['.file-search input', '.file-search', '::placeholder'],
          ['.settings-nav button.is-active', '.settings-nav button.is-active'],
          ['.settings-nav button:not(.is-active)', '.settings-nav'],
          ['.conversation-name button', '.conversation-header'],
          ['.model-selector-trigger', '.composer'],
          ['.composer .composer-actions-trigger', '.composer'],
          ['.composer .voice-button', '.composer .voice-button', null, '::before'],
          ['.composer .context-usage', '.composer'],
          ['.text-editor textarea', '.text-editor'],
          ['.text-editor-tools .primary', '.text-editor-tools .primary'],
          ['.text-editor-tools .secondary', '.text-editor-tools .secondary'],
          [`.palette-option input[value="${id}"] + span .palette-name`, `.palette-option input[value="${id}"] + span`],
        ].map(([text, surface, pseudo, surfacePseudo]) => {
          const a = luminance(style(text, pseudo).color);
          const b = luminance(style(surface, surfacePseudo).backgroundColor);
          return { text, ratio: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) };
        });
        const usage = element('.composer .context-usage');
        const original = usage.dataset.level;
        const composer = luminance(style('.composer').backgroundColor);
        for (const level of ['waiting', 'danger']) {
          usage.dataset.level = level;
          const ring = luminance(style('.context-ring-fill').stroke);
          contrasts.push({ text: `context ring ${level}`, ratio: (Math.max(ring, composer) + .05) / (Math.min(ring, composer) + .05) });
        }
        usage.dataset.level = original;
        const theme = getComputedStyle(document.documentElement);
        const token = name => theme.getPropertyValue(name).trim();
        const tokenChecks = [
          ['--status-waiting', ['--paper', '--conversation-surface']],
          ['--danger', ['--danger-soft', '--paper']],
          ['--muted', ['--paper', '.composer', '.file-search']],
          ['--accent', ['--paper', '--soft']],
          ['--on-accent', ['--accent']],
          ['--paper', ['--ink']],
          ['--ink', ['--floating-surface', '--soft', '.composer']],
        ];
        for (const [foreground, surfaces] of tokenChecks) {
          const a = luminance(token(foreground));
          for (const surface of surfaces) {
            const b = luminance(surface.startsWith('--') ? token(surface) : style(surface).backgroundColor);
            contrasts.push({ text: `${foreground} on ${surface}`, ratio: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) });
          }
        }
        const swatch = `.palette-option input[value="${id}"] + span .palette-swatch`;
        const previewMatches = ['.materials-panel', '.reader-panel', '.conversation-panel'].every((surface, i) =>
          style(surface).backgroundColor === style(`${swatch} i:nth-child(${i + 1})`).backgroundColor);
        return { contrasts, previewMatches };
      }, id);
      assert.ok(results.previewMatches, id + ' theme preview differs from the workbench');
      for (const { text, ratio } of results.contrasts) {
        assert.ok(ratio >= 4.5, `${id} ${text} contrast ${ratio.toFixed(2)}`);
      }
      console.log(id, 'minimum measured contrast', Math.min(...results.contrasts.map(value => value.ratio)).toFixed(2));
    }
  }
}
