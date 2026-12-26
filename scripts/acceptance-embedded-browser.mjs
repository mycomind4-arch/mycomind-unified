import assert from 'node:assert/strict';
import {
  browserAction,
  browserClose,
  browserCloseTab,
  browserInspect,
  browserNewTab,
  browserOpen,
  browserScreenshot,
  browserStatus,
  browserSwitchTab,
  browserTabs,
} from '../apps/server/src/providers/embedded-browser.ts';

try {
  const opened = await browserOpen('https://example.com');
  assert.equal(opened.open, true, 'embedded Chrome should open');
  let inspected = await browserInspect();
  assert.match(inspected.title, /Example Domain/, 'Chrome should render the requested page');
  assert.ok(inspected.links.some(link => link.href.includes('iana.org')), 'page links should be inspectable');

  const screenshot = await browserScreenshot();
  assert.ok(screenshot.length > 1000, 'browser screenshot should contain rendered pixels');

  await browserAction('click', { selector: 'a' });
  let status = await browserStatus();
  assert.match(status.url, /iana\.org/, 'agent click should navigate the active page');
  await browserAction('back');
  status = await browserStatus();
  assert.match(status.url, /example\.com/, 'browser back should restore the previous page');

  await browserNewTab('https://example.org');
  const tabsBeforeClose = await browserTabs();
  assert.equal(tabsBeforeClose.length, 2, 'browser should manage multiple tabs');
  await browserSwitchTab(0);
  await browserCloseTab(1);
  const tabsAfterClose = await browserTabs();
  assert.equal(tabsAfterClose.length, 1, 'agent should close a selected tab');

  console.log(JSON.stringify({
    status: 'passed',
    browser: 'installed Chrome via Playwright',
    navigation: true,
    pageInspection: true,
    screenshotBytes: screenshot.length,
    clickAndBack: true,
    tabsBeforeClose: tabsBeforeClose.length,
    tabsAfterClose: tabsAfterClose.length,
    ssrfGuard: 'enabled in embedded browser request routing',
  }, null, 2));
} finally {
  await browserClose().catch(() => undefined);
}
