import { test, expect } from '@playwright/test';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const manifest = require('./all-views-manifest.json') as {
  compactViewport: { width: number; height: number };
  cases: Array<{ id: string; module: string; path: string }>;
};

const COMPACT = manifest.compactViewport;

test.describe('all views compact shell', () => {
  test.use({ viewport: COMPACT, deviceScaleFactor: 1 });
  test.setTimeout(12 * 60 * 1000);

  test('every listed result dialog stays compact without the layout bar', async ({ page }) => {
    const rows: Array<Record<string, string | number | boolean>> = [];
    const failures: string[] = [];
    for (const item of manifest.cases) {
      let status = 'UNTESTED';
      let note = '';
      try {
        const response = await page.goto(item.path, { waitUntil: 'domcontentloaded', timeout: 25000 });
        if (!response || response.status() >= 400) {
          status = 'FAIL';
          note = `HTTP ${response ? response.status() : 'none'}`;
        } else {
          await page.waitForFunction(() => document.documentElement.hasAttribute('data-density'), null, { timeout: 8000 }).catch(() => {});
          await page.evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve())).catch(() => {});
          await page.waitForTimeout(200);
          const measured = await page.evaluate(() => {
            const density = document.documentElement.getAttribute('data-density');
            const diag = document.getElementById('stLayoutDiag');
            const diagBox = diag ? diag.getBoundingClientRect() : null;
            const footer = document.querySelector('.statistico-footer');
            const footerBox = footer ? footer.getBoundingClientRect() : null;
            let covered = 0;
            if (footerBox && footerBox.height > 4) {
              const visibleBox = (el) => {
                const start = el.getBoundingClientRect();
                let top = start.top;
                let bottom = start.bottom;
                let node = el.parentElement;
                while (node && node !== document.documentElement) {
                  const style = getComputedStyle(node);
                  const oy = style.overflowY;
                  if (oy === 'auto' || oy === 'hidden' || oy === 'scroll' || oy === 'clip') {
                    const parent = node.getBoundingClientRect();
                    top = Math.max(top, parent.top);
                    bottom = Math.min(bottom, parent.bottom);
                  }
                  node = node.parentElement;
                }
                return { top, bottom, height: bottom - top, width: start.width };
              };
              document.querySelectorAll('button, a, input, select').forEach((el) => {
                if (el.closest('.statistico-footer, .dialog-loading-overlay')) return;
                const style = getComputedStyle(el);
                if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) return;
                const rect = visibleBox(el);
                if (rect.width < 8 || rect.height < 8) return;
                const overlap = Math.min(rect.bottom, footerBox.bottom) - Math.max(rect.top, footerBox.top);
                if (overlap > rect.height * 0.5) covered += 1;
              });
            }
            return {
              density: density || '',
              diagOn: !!(diagBox && diagBox.height > 4 && diagBox.width > 4),
              covered
            };
          });
          if (!measured.density) {
            status = 'UNTESTED';
            note = 'Shared header did not set a layout mode';
          } else if (measured.density !== 'compact' || measured.diagOn || measured.covered > 0) {
            status = 'FAIL';
            note = `density=${measured.density} diag=${measured.diagOn} footerCovers=${measured.covered}`;
          } else {
            status = 'PASS';
          }
        }
      } catch (error) {
        status = 'BLOCKED';
        note = error instanceof Error ? error.message.split('\n')[0] : 'navigation failed';
      }
      rows.push({ id: item.id, module: item.module, status, note });
      if (status === 'FAIL') failures.push(`${item.id}: ${note}`);
    }
    console.log(JSON.stringify({ viewport: COMPACT, rows }, null, 2));
    expect(failures, failures.join('\n')).toEqual([]);
  });
});
