import assert from 'node:assert/strict';
import { chromium } from 'playwright';

function readArg(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const caseName = readArg('--case');
const url = readArg('--url');
const allowedCases = ['landing-page', 'task-tracker', 'calculator', 'catalog', 'expense-log'];
assert(allowedCases.includes(caseName), 'Use --case with one of: ' + allowedCases.join(', '));
assert(url && /^https?:\/\//.test(url), 'Provide --url with a local preview URL.');

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on('pageerror', error => pageErrors.push(error.message));

async function visible(testId) {
  const locator = page.getByTestId(testId);
  await locator.waitFor({ state: 'visible', timeout: 5000 });
  return locator;
}

async function assertNoOverflow(width, height) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(150);
  const dimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth
  }));
  assert(
    dimensions.document <= dimensions.viewport + 1,
    'Horizontal overflow at ' + width + 'px: document=' + dimensions.document
  );
}

async function checkLandingPage() {
  const navigation = page.locator('nav').first();
  assert(await navigation.count() > 0, 'A navigation landmark is required.');
  await navigation.waitFor({ state: 'visible' });
  const contact = await visible('contact-section');
  const cta = await visible('primary-cta');
  await cta.click();
  await page.waitForTimeout(250);
  const hash = new URL(page.url()).hash;
  const box = await contact.boundingBox();
  const inViewport = !!box && box.y < 900 && box.y + box.height > 0;
  assert(hash.includes('contact') || inViewport, 'Primary CTA did not take the visitor to contact.');
}

async function checkTaskTracker() {
  const input = await visible('task-input');
  const add = await visible('task-add');
  const initialCount = await page.getByTestId('task-row').count();
  await input.fill('   ');
  await add.click();
  await page.waitForTimeout(150);
  assert.equal(await page.getByTestId('task-row').count(), initialCount, 'Blank input must not create a task.');
  const taskName = 'M7 persistence ' + Date.now();
  await input.fill(taskName);
  await add.click();
  let row = page.getByTestId('task-row').filter({ hasText: taskName }).first();
  await row.waitFor({ state: 'visible' });
  const complete = row.getByTestId('task-complete');
  await complete.click();
  const isChecked = await complete.evaluate(el =>
    el instanceof HTMLInputElement ? el.checked :
    el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-pressed') === 'true'
  );
  assert(isChecked, 'Completing a task did not update its checked/pressed state.');
  await page.reload({ waitUntil: 'networkidle' });
  row = page.getByTestId('task-row').filter({ hasText: taskName }).first();
  await row.waitFor({ state: 'visible' });
  await row.getByTestId('task-delete').click();
  await row.waitFor({ state: 'detached' });
  await input.waitFor({ state: 'visible' });
}

async function checkCalculator() {
  const display = await visible('calculator-display');
  await (await visible('digit-7')).click();
  await (await visible('operator-add')).click();
  await (await visible('digit-3')).click();
  await (await visible('equals')).click();
  assert.match(await display.innerText(), /10/, '7 + 3 should equal 10.');
  await (await visible('clear')).click();
  await (await visible('digit-1')).click();
  await (await visible('decimal-point')).click();
  await (await visible('digit-2')).click();
  await (await visible('operator-add')).click();
  await (await visible('digit-3')).click();
  await (await visible('decimal-point')).click();
  await (await visible('digit-5')).click();
  await (await visible('equals')).click();
  assert.match(await display.innerText(), /1\.5/, '1.2 + 0.3 should equal 1.5.');
  await (await visible('clear')).click();
  await (await visible('digit-7')).click();
  await (await visible('operator-divide')).click();
  await (await visible('digit-0')).click();
  await (await visible('equals')).click();
  const error = await visible('calculator-error');
  assert((await error.innerText()).trim().length > 0, 'Divide-by-zero must show a visible error.');
}

async function checkCatalog() {
  const cards = page.getByTestId('product-card');
  assert(await cards.count() >= 12, 'Catalog must initially show at least 12 sample products.');
  const firstName = (await page.getByTestId('product-name').first().innerText()).trim();
  assert(firstName.length > 0, 'Each product card must display a product name.');
  const search = await visible('catalog-search');
  await search.fill(firstName);
  await page.waitForTimeout(150);
  assert.equal(await cards.count(), 1, 'Searching for the first product should leave one matching card.');
  await search.fill('M7-no-such-product-' + Date.now());
  await visible('empty-state');
  await search.fill('');
  const category = await visible('category-filter');
  const categoryOption = await category.locator('option').evaluateAll(options =>
    options.map(option => ({ value: option.value, text: option.textContent || '' }))
      .find(option => option.value && !/all/i.test(option.value + ' ' + option.text))
  );
  assert(categoryOption, 'Category filter must offer at least one non-All category.');
  await category.selectOption(categoryOption.value);
  await page.waitForTimeout(150);
  const visibleCards = await cards.all();
  assert(visibleCards.length > 0, 'A real category filter should return matching products.');
  for (const card of visibleCards) {
    const categoryLabel = (await card.getByTestId('product-category').innerText()).trim();
    assert.equal(categoryLabel, categoryOption.text.trim(), 'Category filtering returned a mismatched product.');
  }
  await (await visible('sort-control')).selectOption('name-asc');
  const names = await page.getByTestId('product-name').allInnerTexts();
  const sorted = [...names].sort((a, b) => a.localeCompare(b));
  assert.deepEqual(names, sorted, 'Name ascending sort is not in alphabetical order.');
}

async function checkExpenseLog() {
  const addExpense = async (name, amount, categoryValue) => {
    await (await visible('expense-name')).fill(name);
    await (await visible('expense-amount')).fill(amount);
    await (await visible('expense-category')).selectOption(categoryValue);
    await (await visible('expense-add')).click();
    await page.getByTestId('expense-row').filter({ hasText: name }).first().waitFor({ state: 'visible' });
  };
  const category = await visible('expense-category');
  const values = await category.locator('option').evaluateAll(options =>
    options.map(option => option.value).filter(Boolean)
  );
  assert(values.length > 0, 'Expense category select must offer at least one category.');
  const selectedCategory = values[0];
  const firstName = 'M7 Coffee ' + Date.now();
  const secondName = 'M7 Transit ' + Date.now();
  await addExpense(firstName, '4.25', selectedCategory);
  await addExpense(secondName, '3.50', selectedCategory);
  const total = await visible('expense-total');
  assert.match(await total.innerText(), /7\.75/, 'Two expenses should total 7.75.');
  const firstRow = page.getByTestId('expense-row').filter({ hasText: firstName }).first();
  await firstRow.getByTestId('expense-delete').click();
  await firstRow.waitFor({ state: 'detached' });
  assert.match(await total.innerText(), /3\.50/, 'Deleting the first expense should leave a total of 3.50.');
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByTestId('expense-row').filter({ hasText: secondName }).first().waitFor({ state: 'visible' });
  assert.match(await page.getByTestId('expense-total').innerText(), /3\.50/, 'Remaining expense did not persist after reload.');
}

try {
  await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
  assert((await page.locator('body').innerText()).trim().length > 0, 'The page rendered no visible body text.');

  if (caseName === 'landing-page') await checkLandingPage();
  if (caseName === 'task-tracker') await checkTaskTracker();
  if (caseName === 'calculator') await checkCalculator();
  if (caseName === 'catalog') await checkCatalog();
  if (caseName === 'expense-log') await checkExpenseLog();

  await assertNoOverflow(1440, 900);
  await assertNoOverflow(390, 844);
  assert.deepEqual(pageErrors, [], 'Browser page errors were reported.');
  console.log(JSON.stringify({ case: caseName, result: 'passed', url, pageErrors }, null, 2));
} catch (error) {
  console.error(JSON.stringify({
    case: caseName,
    result: 'failed',
    error: error instanceof Error ? error.message : String(error),
    pageErrors
  }, null, 2));
  process.exitCode = 1;
} finally {
  await browser.close();
}
