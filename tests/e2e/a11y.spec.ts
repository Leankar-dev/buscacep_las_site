import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { locales } from '../../src/i18n/config';
import { getDictionary, localizedPath, type Page as SitePage } from '../../src/i18n/utils';
import { byUrl, fixture, json, mockViaCep } from './viacep';

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const schemes = ['light', 'dark'] as const;
const pages: SitePage[] = ['home', 'faq', 'support'];
const t = getDictionary('pt-br').search;

const violations = async (page: Page) => (await new AxeBuilder({ page: page as never }).withTags(tags).analyze()).violations;

for (const scheme of schemes) {
  test.describe(`tema ${scheme}`, () => {
    test.use({ colorScheme: scheme, viewport: { width: 1440, height: 900 } });

    for (const locale of locales) {
      for (const sitePage of pages) {
        test(`axe sem violações em ${locale} ${sitePage}`, async ({ page }) => {
          await page.goto(localizedPath(locale, sitePage));
          expect(await violations(page)).toEqual([]);
        });
      }
    }

    test('axe sem violações no 404', async ({ page }) => {
      await page.goto('/nao-existe/');
      expect(await violations(page)).toEqual([]);
    });

    test('axe sem violações nos estados da busca', async ({ page }) => {
      await mockViaCep(
        page,
        byUrl({
          '01001000': json(fixture('cep-01001000')),
          '/SP/': json(fixture('address-limit')),
          '99999999': json({ erro: 'true' }),
          '11111111': json('erro', 500),
        }),
      );
      await page.goto('/');
      await page.getByLabel(t.labelCep).fill('0100');
      await page.getByLabel(t.labelCep).press('Enter');
      expect(await violations(page)).toEqual([]);

      await page.getByLabel(t.labelCep).fill('01001000');
      await expect(page.locator('[data-card]')).toBeVisible();
      expect(await violations(page)).toEqual([]);

      await page.getByLabel(t.labelCep).fill('99999999');
      await expect(page.locator('[data-state]')).toContainText(t.cepNotFound);
      expect(await violations(page)).toEqual([]);

      await page.getByLabel(t.labelCep).fill('11111111');
      await expect(page.locator('[data-state]')).toContainText(t.errorServerUnavailable);
      expect(await violations(page)).toEqual([]);

      await page.getByRole('tab', { name: t.tabAddress }).click();
      await page.locator('#panel-address').getByRole('button', { name: t.buttonSearch }).click();
      expect(await violations(page)).toEqual([]);

      await page.getByLabel(t.hintUf).fill('SP');
      await page.getByLabel(t.hintCity).fill('São Paulo');
      await page.getByLabel(t.hintStreet).fill('Rua');
      await page.getByLabel(t.hintStreet).press('Enter');
      await expect(page.locator('[data-item]')).toHaveCount(50);
      expect(await violations(page)).toEqual([]);

      await page.locator('[data-transcript] summary').click();
      await page.locator('#perguntas [data-faq] summary').first().click();
      expect(await violations(page)).toEqual([]);
    });

    test('axe sem violações com o menu e o seletor de idioma abertos', async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto('/');
      await page.locator('[data-menu-toggle]').click();
      await page.locator('[data-language-menu] summary').click();
      expect(await violations(page)).toEqual([]);
    });
  });
}
