import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { chromium, type Browser } from 'playwright';
import { chatGPTPageStatus, sendChatGPTMessageOnPage } from './embedded-browser';

describe('ChatGPT browser handoff', () => {
  let server: Server;
  let browser: Browser;
  let baseUrl = '';

  beforeAll(async () => {
    server = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/html' });
      response.end('<html><head><title>ChatGPT composer fixture</title></head><body><div id="messages"></div><div contenteditable="true" role="textbox" data-testid="prompt-textarea"></div><button type="button" data-testid="send-button" aria-label="Send prompt">Send</button></body></html>');
    });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('ChatGPT fixture did not start.');
    baseUrl = 'http://127.0.0.1:' + address.port;
    browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  }, 30000);

  afterAll(async () => {
    await browser?.close();
    await new Promise<void>(resolve => server?.close(() => resolve()));
  });

  it('detects a non-ChatGPT page and refuses to send there', async () => {
    const page = await browser.newPage();
    await page.goto(baseUrl);
    expect(await chatGPTPageStatus(page)).toMatchObject({ supported: false, canSend: false });
    await page.locator('[data-testid=prompt-textarea]').evaluate(element => element.remove());
    await expect(sendChatGPTMessageOnPage(page, 'hello')).rejects.toThrow('composer is unavailable');
    await page.close();
  });

  it('fills the composer, clicks send once, and confirms the user message appeared', async () => {
    const page = await browser.newPage();
    await page.goto(baseUrl);
    await page.evaluate(() => {
      document.querySelector('[data-testid="send-button"]')?.addEventListener('click', () => {
        const editor = document.querySelector('[data-testid="prompt-textarea"]')!;
        const item = document.createElement('div');
        item.setAttribute('data-message-author-role', 'user');
        item.textContent = editor.textContent || '';
        document.querySelector('#messages')?.append(item);
        editor.textContent = '';
      });
    });
    const result = await sendChatGPTMessageOnPage(page, 'Please summarize this project.');
    expect(result).toMatchObject({ sent: true, confirmed: true, characters: 30 });
    expect(await page.locator('[data-message-author-role="user"]').innerText()).toBe('Please summarize this project.');
    expect(await page.locator('[data-testid="prompt-textarea"]').innerText()).toBe('');
    await page.close();
  });

  it('rejects empty and oversized messages before interacting with the page', async () => {
    const page = await browser.newPage();
    await page.goto(baseUrl);
    await expect(sendChatGPTMessageOnPage(page, '   ')).rejects.toThrow('between 1 and 20,000');
    await expect(sendChatGPTMessageOnPage(page, 'x'.repeat(20001))).rejects.toThrow('between 1 and 20,000');
    expect(await page.locator('[data-message-author-role="user"]').count()).toBe(0);
    await page.close();
  });
});
