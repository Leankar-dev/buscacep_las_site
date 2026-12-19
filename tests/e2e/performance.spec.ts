import { expect, test, type Page } from '@playwright/test';
import { getDictionary } from '../../src/i18n/utils';
import { fixture, fulfill, json } from './viacep';

const t = getDictionary('pt-br').search;

test.skip(({ browserName }) => browserName !== 'chromium', 'layout-shift só existe no Chromium');

const observeShifts = (page: Page) =>
  page.addInitScript(() => {
    const target = window as unknown as { __shift: number };
    target.__shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!entry.hadRecentInput) target.__shift += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });

const shift = (page: Page) => page.evaluate(() => (window as unknown as { __shift: number }).__shift);

for (const width of [360, 1440]) {
  for (const [name, body, ready] of [
    ['CEP', fixture('cep-01001000'), '[data-card]'],
    ['erro', { erro: 'true' }, '[data-state]'],
  ] as const) {
    test(`a busca (${name}) com resposta lenta não desloca o layout em ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await observeShifts(page);
      await page.route('https://viacep.com.br/**', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1_500));
        await fulfill(route, json(body));
      });
      await page.goto('/');
      await page.waitForLoadState('load');
      const before = await shift(page);
      await page.getByLabel(t.labelCep).fill(name === 'CEP' ? '01001000' : '99999999');
      await expect(page.locator('[data-skeleton]')).toBeVisible();
      await expect(page.locator(ready).first()).toBeVisible();
      await page.waitForTimeout(300);
      expect(await shift(page)).toBeLessThan(0.02);
      expect(before).toBeLessThan(0.02);
    });
  }
}
