import assert from 'node:assert/strict';

export async function checkColors(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 850 }, reducedMotion: 'reduce' });
  await page.context().addCookies([{ name: 'research-locale', value: 'zh-CN', url: new URL(url).origin }]);
  await page.goto(url);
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
    assert.ok(palettes.length > 0, 'The selected appearance mode offers palette choices');
    for (const choice of palettes) {
      const id = await choice.inputValue();
      await choice.check();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const results = await page.evaluate(id => {
        const element = selector => document.querySelector(selector);
        const style = (selector, pseudo) => getComputedStyle(element(selector), pseudo);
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
          ['.composer .attachment-picker', '.composer'],
          ['.composer .context-usage', '.composer'],
          ['.text-editor textarea', '.text-editor'],
          ['.text-editor-tools .primary', '.text-editor-tools .primary'],
          ['.text-editor-tools .secondary', '.text-editor-tools .secondary'],
          [`.palette-option input[value="${id}"] + span .palette-name`, `.palette-option input[value="${id}"] + span`],
        ].map(([text, surface, pseudo]) => {
          const a = luminance(style(text, pseudo).color);
          const b = luminance(style(surface).backgroundColor);
          return { text, ratio: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) };
        });
        const usage = element('.composer .context-usage');
        const original = usage.dataset.high;
        usage.dataset.high = 'true';
        const warning = luminance(getComputedStyle(usage).color);
        const composer = luminance(style('.composer').backgroundColor);
        contrasts.push({ text: 'context usage warning', ratio: (Math.max(warning, composer) + .05) / (Math.min(warning, composer) + .05) });
        usage.dataset.high = original;
        const theme = getComputedStyle(document.documentElement);
        const danger = luminance(theme.getPropertyValue('--danger'));
        for (const token of ['--danger-soft', '--paper']) {
          const surface = luminance(theme.getPropertyValue(token));
          contrasts.push({ text: `--danger on ${token}`, ratio: (Math.max(danger, surface) + .05) / (Math.min(danger, surface) + .05) });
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
  await page.context().close();
}
