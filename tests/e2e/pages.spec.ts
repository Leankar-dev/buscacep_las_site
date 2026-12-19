import { expect, test } from '@playwright/test';
import { site } from '../../src/config/site';
import { locales } from '../../src/i18n/config';
import { faqAnchor, faqCategories, supportFaq } from '../../src/i18n/faq';
import { appPrivacyUrl, getDictionary, localizedPath, mainSiteUrl, sitePrivacyUrl } from '../../src/i18n/utils';

const questionCount = faqCategories.reduce((total, category) => total + category.questions.length, 0);

for (const locale of locales) {
  const t = getDictionary(locale);

  test.describe(`FAQ ${locale}`, () => {
    test('tem as 8 categorias, todas as perguntas e o índice', async ({ page }) => {
      await page.goto(localizedPath(locale, 'faq'));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(t.faq.title);
      for (const category of faqCategories) {
        await expect(page.locator(`#categoria-${category.id} h2`)).toHaveText(t.faq.categories[category.id]);
      }
      await expect(page.locator('[data-faq]')).toHaveCount(questionCount);
      await expect(page.locator('nav[aria-labelledby="faq-index-title"] a')).toHaveCount(faqCategories.length);
    });

    test('abre a pergunta indicada na âncora e aponta as políticas certas', async ({ page }) => {
      await page.goto(`${localizedPath(locale, 'faq')}#${faqAnchor('privacyWhere')}`);
      const question = page.locator(`#${faqAnchor('privacyWhere')}`);
      await expect(question).toHaveAttribute('open', '');
      await expect(question.getByRole('link')).toHaveAttribute('href', appPrivacyUrl(locale));
      await expect(page.locator(`#${faqAnchor('privacySite')} a`)).toHaveAttribute('href', sitePrivacyUrl(locale));
    });
  });

  test.describe(`suporte ${locale}`, () => {
    test('mostra o que informar e o contato por e-mail, sem formulário', async ({ page }) => {
      await page.goto(localizedPath(locale, 'support'));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(t.supportPage.title);
      const mail = page.locator('[data-support-mail]');
      const href = await mail.getAttribute('href');
      expect(href).toMatch(new RegExp(`^mailto:${site.supportEmail}\\?subject=`));
      expect(decodeURIComponent(href!.split('subject=')[1])).toBe(t.supportPage.mailSubject);
      await expect(page.locator('[data-support-email]')).toHaveText(site.supportEmail);
      await expect(page.locator('main form, main input, main textarea')).toHaveCount(0);
      for (const item of t.supportPage.infoItems) await expect(page.locator('main')).toContainText(item);
    });

    test('os atalhos para a FAQ abrem a pergunta certa', async ({ page }) => {
      await page.goto(localizedPath(locale, 'support'));
      for (const id of supportFaq) {
        await expect(page.getByRole('link', { name: t.faq.questions[id].q })).toHaveAttribute(
          'href',
          localizedPath(locale, 'faq', faqAnchor(id)),
        );
      }
      await page.getByRole('link', { name: t.faq.questions[supportFaq[0]].q }).click();
      await expect(page.locator(`#${faqAnchor(supportFaq[0])}`)).toHaveAttribute('open', '');
    });
  });
}

const notFound = [
  { path: '/nao-existe/', locale: 'pt-br' },
  { path: '/en/missing/', locale: 'en' },
  { path: '/es/no-existe/', locale: 'es' },
] as const;

for (const { path, locale } of notFound) {
  test(`404 em ${path}: logo, início e textos no idioma do prefixo`, async ({ page }) => {
    const t = getDictionary(locale);
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.locator('[data-leankar-link]')).toHaveAttribute('href', mainSiteUrl(locale));
    await expect(page.locator('[data-app-link]')).toHaveAttribute('href', localizedPath(locale, 'home'));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(t.notFound.title);
    await expect(page.getByRole('link', { name: t.notFound.home })).toHaveAttribute('href', localizedPath(locale, 'home'));
    await expect(page).toHaveTitle(new RegExp(t.notFound.title));
  });
}
