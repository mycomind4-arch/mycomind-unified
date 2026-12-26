import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { existsSync } from 'node:fs';
import { link, realpath, stat, unlink } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { listApprovedFilesystemRoots } from './local-filesystem';

const chromeCandidates = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
];

let browser: Browser | null = null;
let context: BrowserContext | null = null;
let page: Page | null = null;
let launchPromise: Promise<Page> | null = null;
let allowedLocalOrigin: string | null = null;

function normalizeUrl(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 4096) throw new Error('Enter a valid HTTP or HTTPS address.');
  const raw = value.trim();
  if (/\s/.test(raw)) {
    const search = new URL('https://www.google.com/search');
    search.searchParams.set('q', raw);
    return search.href;
  }
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : 'https://' + raw;
  let url: URL;
  try { url = new URL(candidate); } catch { throw new Error('That address is not valid.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Only HTTP and HTTPS addresses are supported.');
  return url.href;
}

function privateIpv4(address: string) {
  const [a,b,c] = address.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127)
    || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && (b === 168 || (b === 0 && c === 0)))
    || (a === 198 && (b === 18 || b === 19)) || a >= 224;
}
function publicIpv6(address: string) { const value = address.toLowerCase(); return value.startsWith('2') || value.startsWith('3'); }
async function assertSafeRequest(raw: string) {
  if (raw.startsWith('data:') || raw.startsWith('blob:') || raw === 'about:blank') return;
  const url = new URL(raw);
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password) throw new Error('Unsupported browser request protocol.');
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const local = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (local) {
    if (!allowedLocalOrigin || url.origin !== allowedLocalOrigin) throw new Error('Local browser access is limited to the exact local origin opened for this session.');
    return;
  }
  if (host.endsWith('.local') || host.endsWith('.localhost') || host.endsWith('.internal')) throw new Error('Private network hostnames are blocked.');
  if (isIP(host)) {
    const version = isIP(host);
    if ((version === 4 && privateIpv4(host)) || (version === 6 && !publicIpv6(host))) throw new Error('Private or reserved IP addresses are blocked.');
    return;
  }
  const addresses = await lookup(host, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(item => item.family === 4 ? privateIpv4(item.address) : !publicIpv6(item.address))) throw new Error('This hostname resolves to a private or reserved network address and is blocked.');
}

async function ensurePage(): Promise<Page> {
  if (page && !page.isClosed()) return page;
  if (context && !context.pages().length) {
    page = await context.newPage();
    page.setDefaultTimeout(12000);
    const createdPage = page;
    page.on('close', () => { if (page === createdPage) page = context?.pages().at(-1) || null; });
    return page;
  }
  if (context && context.pages().length) { page = context.pages().at(-1)!; return page; }
  if (launchPromise) return launchPromise;
  launchPromise = (async () => {
    const executablePath = chromeCandidates.find(existsSync);
    if (!executablePath) throw new Error('Install Google Chrome or Chromium to use the embedded browser.');
    browser = await chromium.launch({ headless: true, executablePath, args: ['--disable-dev-shm-usage', '--no-first-run', '--no-default-browser-check'] });
    context = await browser.newContext({ viewport: { width: 1360, height: 820 }, deviceScaleFactor: 1, acceptDownloads: true, ignoreHTTPSErrors: false });
    await context.route('**/*', async route => { try { await assertSafeRequest(route.request().url()); await route.continue(); } catch { await route.abort('blockedbyclient'); } });
    page = await context.newPage();
    page.setDefaultTimeout(12000);
    const createdPage = page;
    page.on('close', () => { if (page === createdPage) page = context?.pages().at(-1) || null; });
    return page;
  })();
  try { return await launchPromise; } finally { launchPromise = null; }
}

export async function browserTabs() {
  const pages = context?.pages() || [];
  return Promise.all(pages.map(async (item, index) => ({
    index, url: item.url(), title: await item.title().catch(() => ''), active: item === page
  })));
}

export async function browserNewTab(value?: unknown) {
  await ensurePage();
  if (!context) throw new Error('Browser context is unavailable.');
  const existingPages = context.pages();
  if (existingPages.length === 1 && existingPages[0].url() === 'about:blank') {
    page = existingPages[0];
  } else {
    page = await context.newPage();
    page.setDefaultTimeout(12000);
    const createdPage = page;
    page.on('close', () => { if (page === createdPage) page = context?.pages().at(-1) || null; });
  }
  if (value !== undefined && value !== '') await browserNavigate(value);
  return browserStatus();
}

export async function browserSwitchTab(index: number) {
  const pages = context?.pages() || [];
  if (!Number.isInteger(index) || index < 0 || index >= pages.length) throw new Error('That browser tab does not exist.');
  page = pages[index];
  const activeUrl = page.url();
  if (activeUrl && activeUrl !== 'about:blank') { const parsed = new URL(activeUrl); const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, ''); allowedLocalOrigin = ['localhost','127.0.0.1','::1'].includes(host) ? parsed.origin : null; }
  return browserStatus();
}

export async function browserCloseTab(index?: number) {
  const pages = context?.pages() || [];
  if (!pages.length) return { open: false };
  const targetIndex = index === undefined ? pages.indexOf(page!) : index;
  if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= pages.length) throw new Error('That browser tab does not exist.');
  const target = pages[targetIndex];
  const wasActive = target === page;
  await target.close();
  const remaining = context?.pages() || [];
  if (!remaining.length) return browserClose();
  if (wasActive) page = remaining[Math.min(targetIndex, remaining.length - 1)];
  return browserStatus();
}

export async function browserStatus() {
  if (!page || page.isClosed()) return { open: false, url: '', title: '', loading: false };
  return { open: true, url: page.url(), title: await page.title().catch(() => ''), loading: false };
}

export async function browserOpen(value?: unknown) {
  const target = value === undefined || value === '' ? 'https://www.google.com' : normalizeUrl(value);
  return browserNavigate(target);
}

export async function browserNavigate(value: unknown) {
  const target = normalizeUrl(value);
  const parsed = new URL(target);
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const local = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  allowedLocalOrigin = local ? parsed.origin : null;
  await assertSafeRequest(target);
  const current = await ensurePage();
  await current.goto(target, { waitUntil: 'domcontentloaded', timeout: 45000 });
  return browserStatus();
}

export async function browserAction(action: string, args: Record<string, unknown> = {}) {
  const current = await ensurePage();
  switch (action) {
    case 'back': await current.goBack({ waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => null); break;
    case 'forward': await current.goForward({ waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => null); break;
    case 'reload': await current.reload({ waitUntil: 'domcontentloaded', timeout: 30000 }); break;
    case 'click': {
      const selector = String(args.selector || '');
      if (selector) await current.locator(selector).first().click();
      else if (Number.isFinite(args.x) && Number.isFinite(args.y)) await current.mouse.click(Number(args.x), Number(args.y));
      else throw new Error('Provide a CSS selector or screenshot coordinates.');
      break;
    }
    case 'fill': {
      const selector = String(args.selector || '');
      if (!selector) throw new Error('Provide a CSS selector for the field.');
      await current.locator(selector).first().fill(String(args.text ?? ''));
      break;
    }
    case 'type': await current.keyboard.type(String(args.text ?? ''), { delay: 10 }); break;
    case 'press': {
      const selector = String(args.selector || '');
      if (selector) await current.locator(selector).first().press(String(args.key || 'Enter'));
      else await current.keyboard.press(String(args.key || 'Enter'));
      break;
    }
    case 'scroll': await current.mouse.wheel(Number(args.deltaX || 0), Number(args.deltaY || 650)); break;
    case 'hover': {
      const selector = String(args.selector || '');
      if (!selector) throw new Error('Provide a CSS selector to hover.');
      await current.locator(selector).first().hover();
      break;
    }
    default: throw new Error('Unsupported browser action.');
  }
  await current.waitForTimeout(250);
  return browserStatus();
}

export async function browserInspect() {
  const current = await ensurePage();
  return current.evaluate(() => ({
    url: location.href,
    title: document.title,
    text: (document.body?.innerText || '').slice(0, 30000),
    links: Array.from(document.querySelectorAll('a[href]')).slice(0, 100).map(a => {
      const href = (a as HTMLAnchorElement).href;
      const url = new URL(href, location.href);
      const downloadable = ['http:', 'https:'].includes(url.protocol)
        && (a.hasAttribute('download') || /\.(pdf|zip|7z|rar|tar|gz|docx?|xlsx?|pptx?|csv|txt|json|xml|mp4|m4v|mov|mkv|webm|mp3|m4a|wav|flac|png|jpe?g|gif|webp|dmg|pkg|exe)$/i.test(url.pathname));
      return { text: (a.textContent || '').trim().slice(0, 180), href, downloadable };
    }),
    inputs: Array.from(document.querySelectorAll('input,textarea,select,button')).slice(0, 100).map(el => ({
      tag: el.tagName.toLowerCase(),
      type: (el as HTMLInputElement).type || '',
      name: (el as HTMLInputElement).name || '',
      placeholder: (el as HTMLInputElement).placeholder || '',
      text: (el.textContent || '').trim().slice(0, 120),
      selector: el.id ? '#' + el.id : el.getAttribute('name') ? el.tagName.toLowerCase() + '[name="' + el.getAttribute('name') + '"]' : ''
    }))
  }));
}

export async function browserGetFieldInfo(selector: string) {
  const current = await ensurePage();
  return current.locator(selector).first().evaluate((element: any) => ({
    type: String(element.getAttribute('type') || '').toLowerCase(),
    name: String(element.getAttribute('name') || ''),
    autocomplete: String(element.getAttribute('autocomplete') || ''),
    label: String(element.getAttribute('aria-label') || element.getAttribute('placeholder') || '')
  }));
}

export async function browserGetLinkTarget(selector: string) {
  const current = await ensurePage();
  return current.locator(selector).first().evaluate((element: any) => {
    const tag = String(element.tagName || '').toLowerCase();
    const href = tag === 'a' ? String(element.getAttribute('href') || '') : '';
    if (!href) throw new Error('Only ordinary anchor links may be followed by the agent.');
    return new URL(href, location.href).href;
  });
}

export async function browserScreenshot() {
  const current = await ensurePage();
  return Buffer.from(await current.screenshot({ type: 'jpeg', quality: 78, animations: 'disabled' }));
}

function safeDownloadName(value: string) {
  const name = basename(value).replace(/[\u0000-\u001f\u007f]/g, '').replace(/[\\/:*?"<>|]/g, '_').trim().slice(0, 180);
  if (!name || name === '.' || name === '..' || /^\.env($|\.)/i.test(name) || /^(credentials|secret)/i.test(name)) {
    throw new Error('The downloaded filename is not safe to save.');
  }
  return name;
}

export async function browserDownload(value: unknown, rootId: string) {
  const root = listApprovedFilesystemRoots().find(item => item.id === rootId);
  if (!root || root.access !== 'read-write') throw new Error('Choose an owner-approved read-write folder before downloading.');
  const rootPath = await realpath(root.path);
  const rootInfo = await stat(rootPath);
  if (!rootInfo.isDirectory()) throw new Error('The approved download destination is no longer a directory.');

  const target = normalizeUrl(value);
  await assertSafeRequest(target);
  const current = await ensurePage();
  const downloadEvent = current.waitForEvent('download', { timeout: 30_000 });
  try {
    await current.goto(target, { waitUntil: 'commit', timeout: 30_000 });
  } catch (error) {
    // Chromium reports a navigation abort when a response becomes a download.
    if (!String(error).includes('net::ERR_ABORTED') && !String(error).includes('Download is starting')) {
      await downloadEvent.catch(() => undefined);
      throw error;
    }
  }
  const download = await downloadEvent;
  const failure = await download.failure();
  if (failure) throw new Error('The browser download failed: ' + failure);
  const filename = safeDownloadName(download.suggestedFilename());
  const stagingPath = join(rootPath, '.mycomind-download-' + randomUUID() + '.part');
  let saved = false;
  let destination = join(rootPath, filename);
  try {
    await download.saveAs(stagingPath);
    const info = await stat(stagingPath);
    if (!info.isFile() || info.size > 2 * 1024 * 1024 * 1024) {
      throw new Error('The download is not a regular file or exceeds the 2 GB browser-download limit.');
    }
    const extension = filename.includes('.') ? filename.slice(filename.lastIndexOf('.')) : '';
    const stem = extension ? filename.slice(0, -extension.length) : filename;
    for (let suffix = 1; suffix <= 100; suffix += 1) {
      try {
        await link(stagingPath, destination);
        saved = true;
        break;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
        destination = join(rootPath, stem + ' (' + suffix + ')' + extension);
      }
    }
    if (!saved) throw new Error('Could not find an unused filename for this download.');
    await unlink(stagingPath);
    return { downloaded: true, filename: basename(destination), relativePath: basename(destination), bytes: info.size, source: target, rootId };
  } catch (error) {
    await unlink(stagingPath).catch(() => undefined);
    if (saved) await unlink(destination).catch(() => undefined);
    throw error;
  }
}

export async function browserClose() {
  const old = browser;
  page = null; context = null; browser = null; launchPromise = null;
  if (old) await old.close().catch(() => undefined);
  return { open: false };
}
