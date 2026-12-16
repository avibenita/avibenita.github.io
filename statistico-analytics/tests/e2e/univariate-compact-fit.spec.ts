import { test, expect, type Page } from '@playwright/test';

const COMPACT = { width: 1266, height: 715 };
const HIST = '/dialogs/views/univariate/histogram-standalone-v2.html?demo=1';
const TEST = '/dialogs/views/univariate/hypothesis-standalone.html?demo=1';
const CI = '/dialogs/views/univariate/confidence-standalone.html?demo=1';
const GROUP = '/dialogs/views/univariate/by-group.html';

async function density(page: Page) {
  return page.evaluate(() => document.documentElement.getAttribute('data-density'));
}

async function waitCompact(page: Page) {
  await page.waitForFunction(() => document.documentElement.getAttribute('data-density') === 'compact', null, { timeout: 25000 });
}

async function reachable(page: Page, selector: string) {
  await page.locator(selector).scrollIntoViewIfNeeded();
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    if (r.bottom > window.innerHeight + 2 || r.top < -2) return false;
    let node: Element | null = el.parentElement;
    while (node && node !== document.body) {
      const s = getComputedStyle(node);
      const clips = s.overflowY === 'hidden' || s.overflowY === 'clip' || s.overflow === 'hidden';
      if (clips && node.scrollHeight > node.clientHeight + 4) {
        const b = node.getBoundingClientRect();
        if (r.bottom > b.bottom + 2 || r.top < b.top - 2) return false;
      }
      node = node.parentElement;
    }
    return true;
  }, selector);
}

test.describe('univariate compact fit', () => {
  test.use({ viewport: COMPACT, deviceScaleFactor: 1 });

  test('histogram controls stay in the compact viewport', async ({ page }) => {
    await page.goto(HIST);
    await page.waitForFunction(() => {
      const n = document.getElementById('stat-n');
      return !!n && n.textContent !== '--' && n.textContent !== '';
    }, null, { timeout: 60000 });
    await page.waitForFunction(() => {
      const chart = document.getElementById('histogram-chart');
      const bin = document.getElementById('binningMethod');
      if (!chart || !bin) return false;
      return chart.getBoundingClientRect().height >= 160 && bin.getBoundingClientRect().height > 8;
    }, null, { timeout: 60000 });
    await waitCompact(page);
    await expect(page.locator('#stLayoutDiag')).toHaveCount(0);
    expect(await reachable(page, '#binningMethod')).toBe(true);
    const plot = await page.evaluate(() => {
      const chart = (window.Highcharts && Highcharts.charts || []).filter(Boolean)[0];
      return chart && chart.plotBox ? chart.plotBox.height : null;
    });
    if (plot != null) expect(plot).toBeGreaterThanOrEqual(160);
    const before = await page.locator('#stat-mean').innerText();
    await page.locator('#uniWorkspaceControlsButton').click();
    await expect(page.locator('#binningMethod')).toBeHidden();
    await page.locator('#uniWorkspaceControlsButton').click();
    expect(await reachable(page, '#binningMethod')).toBe(true);
    expect(await page.locator('#stat-mean').innerText()).toBe(before);
  });

  test('one-sample decision is reachable after a compact run', async ({ page }) => {
    await page.goto(TEST);
    await page.waitForFunction(() => {
      const n = document.getElementById('moment-n');
      return !!n && n.textContent !== '--' && n.textContent !== '';
    }, null, { timeout: 30000 });
    await waitCompact(page);
    await page.locator('#h0-value').fill('27');
    await page.locator('.run-button').click();
    await expect(page.locator('#result-stat-value')).not.toHaveText('--', { timeout: 20000 });
    expect(await reachable(page, '#result-stat-value')).toBe(true);
    expect(await reachable(page, '#result-pvalue')).toBe(true);
    expect(await reachable(page, '#decision-result')).toBe(true);
    await page.locator('.moments-more').locator('summary').click();
    expect(await reachable(page, '#moment-max')).toBe(true);
  });

  test('confidence interval starts collapsed and the last control scrolls into view', async ({ page }) => {
    await page.goto(CI);
    await page.waitForFunction(() => {
      const label = document.getElementById('label-lcl');
      return !!label && /LCL:\s*\d/.test(label.textContent || '');
    }, null, { timeout: 30000 });
    await waitCompact(page);
    await expect(page.locator('#whatif-body')).toBeHidden();
    await expect(page.locator('#whatif-toggle')).toBeVisible();
    await page.locator('#whatif-toggle').click();
    await expect(page.locator('#whatif-body')).toBeVisible();
    expect(await reachable(page, '#whatif-population')).toBe(true);
    await page.locator('#whatif-toggle').click();
    await expect(page.locator('#whatif-body')).toBeHidden();
  });

  test('by-group chart and pairwise section fit the compact column', async ({ page }) => {
    const rows = [];
    for (let i = 0; i < 48; i++) rows.push([20 + (i % 7), 'Morning']);
    for (let i = 0; i < 48; i++) rows.push([30 + (i % 5), 'Afternoon']);
    for (let i = 0; i < 48; i++) rows.push([34 + (i % 6), 'Evening']);
    await page.addInitScript((payload) => {
      sessionStorage.setItem('univariateResults', JSON.stringify(payload));
    }, {
      column: 'wait_minutes',
      columnIndex: 0,
      sourceHeaders: ['wait_minutes', 'shift'],
      sourceRows: rows
    });
    await page.goto(GROUP);
    await page.waitForSelector('#groupDialog.is-visible', { timeout: 30000 });
    const shift = page.locator('#groupDialogList .group-option', { hasText: 'shift' });
    await shift.waitFor({ state: 'visible', timeout: 20000 });
    await shift.click();
    await expect(page.locator('#groupDialogConfirmBtn')).toBeEnabled();
    await page.locator('#groupDialogConfirmBtn').click();
    await page.waitForSelector('#statsBody tr', { timeout: 30000 });
    await page.waitForFunction(() => {
      const chart = document.getElementById('kernelChart');
      return !!chart && chart.getBoundingClientRect().height >= 150;
    }, null, { timeout: 60000 });
    await waitCompact(page);
    expect(await reachable(page, '#kernelChart')).toBe(true);
    await page.evaluate(() => (window as unknown as { switchByGroupTab: (tab: string) => void }).switchByGroupTab('similarity'));
    await page.waitForSelector('#dspKernelChart .highcharts-container, #dspPairSection', { timeout: 20000 });
    expect(await reachable(page, '#dspPairSection')).toBe(true);
  });

  test('resizing wide then compact keeps the result', async ({ page }) => {
    await page.setViewportSize({ width: 1800, height: 1000 });
    await page.goto(HIST);
    await page.waitForFunction(() => {
      const mean = document.getElementById('stat-mean');
      return !!mean && mean.textContent !== '--' && mean.textContent !== '';
    }, null, { timeout: 60000 });
    await page.waitForFunction(() => document.documentElement.getAttribute('data-density') === 'spacious', null, { timeout: 20000 });
    const mean = await page.locator('#stat-mean').innerText();
    await page.setViewportSize(COMPACT);
    await waitCompact(page);
    expect(await page.locator('#stat-mean').innerText()).toBe(mean);
    await page.setViewportSize({ width: 1800, height: 1000 });
    await page.waitForFunction(() => document.documentElement.getAttribute('data-density') === 'spacious', null, { timeout: 20000 });
    expect(await page.locator('#stat-mean').innerText()).toBe(mean);
    expect(await density(page)).toBe('spacious');
  });
});
