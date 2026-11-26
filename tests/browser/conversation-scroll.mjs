import assert from 'node:assert/strict';

export async function checkConversationScroll(browser, url, streamReply) {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1280, height: 800 } });
  try {
    await page.goto(url);
    const composer = page.locator('.composer textarea');
    await composer.fill('[STREAM]');
    await Promise.all([
      page.waitForRequest(request => request.method() === 'POST' && request.url().endsWith('/messages')),
      page.locator('.composer .send-button').click(),
    ]);
    const list = page.locator('.conversation-messages');
    const atBottom = () => page.waitForFunction(() => {
      const el = document.querySelector('.conversation-messages');
      return el && el.scrollHeight - el.clientHeight - el.scrollTop <= 1;
    });
    async function append(paragraph) {
      streamReply.write('\n\n' + paragraph);
      await list.getByText(paragraph, { exact: true }).waitFor();
    }

    streamReply.write('An earlier paragraph.\n\n'.repeat(48));
    await append('First checkpoint.');
    await atBottom();
    await page.setViewportSize({ width: 1280, height: 620 });
    await atBottom();
    await list.hover();
    await page.mouse.wheel(0, -180);
    await page.waitForFunction(() => {
      const el = document.querySelector('.conversation-messages');
      return el.scrollHeight - el.clientHeight - el.scrollTop > 100;
    });
    const top = await list.evaluate(el => el.scrollTop);
    await append('New output while reading history.');
    assert.ok(Math.abs(await list.evaluate(el => el.scrollTop) - top) <= 1, 'New output moved the reading position');
    await page.mouse.wheel(0, 8000);
    await atBottom();
    await append('Final paragraph.');
    await atBottom();
    streamReply.end();

    const paragraph = list.locator('[data-reply-id]').getByText('First checkpoint.', { exact: true });
    await paragraph.evaluate(element => {
      const range = document.createRange();
      range.selectNodeContents(element);
      document.getSelection().removeAllRanges();
      document.getSelection().addRange(range);
    });
    await page.getByRole('button', { name: '引用选段', exact: true }).click();
    await composer.fill('Explain the checkpoint.');
    await page.getByRole('button', { name: '发送消息', exact: true }).click();
    const quote = list.locator('.quote-card').filter({ hasText: 'First checkpoint.' });
    await quote.waitFor();
    await atBottom();
    const beforeJump = await list.evaluate(element => element.scrollTop);
    await quote.click();
    await list.locator('[data-reply-id]:focus').filter({ hasText: 'First checkpoint.' }).waitFor();
    assert.ok(await list.evaluate(element => element.scrollTop) < beforeJump, 'Clicking a quote should jump back to its reply');
  } finally {
    streamReply.end();
    await page.context().close();
  }
}
