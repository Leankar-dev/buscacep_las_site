import { expect, test, type Locator, type Page } from '@playwright/test';
import { getDictionary, localizedPath } from '../../src/i18n/utils';
import { byUrl, copied, fixture, json, mockClipboard, mockViaCep } from './viacep';

const t = getDictionary('pt-br');
const es = getDictionary('es');

async function openMenuIfCollapsed(page: Page, press: (target: Locator) => Promise<void>) {
  const toggle = page.locator('[data-menu-toggle]');
  if (await toggle.isVisible()) {
    await press(toggle);
    await expect(page.locator('#site-menu')).toBeVisible();
  }
}

const noHorizontalScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test('jornada completa: busca por CEP e por endereço, cópia, FAQ, suporte e troca de idioma', async ({ page, hasTouch }) => {
  const press = (target: Locator) => (hasTouch ? target.tap() : target.click());
  await mockClipboard(page);
  const { calls } = await mockViaCep(
    page,
    byUrl({ '01001000': json(fixture('cep-01001000')), 'Afonso%20Pena': json(fixture('address-afonso-pena')) }),
  );

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(t.hero.title);
  await expect(page.locator('[data-leankar-link]')).toBeVisible();
  await noHorizontalScroll(page);

  const cep = page.getByLabel(t.search.labelCep);
  await press(cep);
  await cep.pressSequentially('01001000');
  await expect(cep).toHaveValue('01001-000');
  const card = page.locator('[data-card]');
  await expect(card.locator('[data-field="logradouro"]')).toHaveText('Praça da Sé');
  await press(page.getByRole('button', { name: t.search.copyCep }));
  await expect(page.locator('[data-toast]')).toHaveText(t.search.cepCopied);

  await press(page.getByRole('tab', { name: t.search.tabAddress }));
  await press(page.getByLabel(t.search.hintUf));
  await page.getByLabel(t.search.hintUf).pressSequentially('mg');
  await page.getByLabel(t.search.hintCity).fill('Belo Horizonte');
  await page.getByLabel(t.search.hintStreet).fill('Avenida Afonso Pena');
  await press(page.locator('#panel-address').getByRole('button', { name: t.search.buttonSearch }));
  const items = page.locator('[data-item]');
  await expect(items).toHaveCount(32);
  await press(items.nth(1));
  expect(await copied(page)).toEqual(['01001-000', '30130-000']);
  expect(calls).toHaveLength(2);
  await noHorizontalScroll(page);

  await press(page.locator('#panel-address').getByRole('button', { name: t.search.buttonClear }));
  await expect(page.locator('[data-result]')).toContainText(t.search.initial);

  await openMenuIfCollapsed(page, press);
  await press(page.locator('#site-menu').getByRole('link', { name: t.nav.faq }));
  await expect(page).toHaveURL(/\/faq\/$/);
  const firstQuestion = page.locator('main details[data-faq]').first();
  await press(firstQuestion.locator('summary'));
  await expect(firstQuestion).toHaveAttribute('open', '');

  await openMenuIfCollapsed(page, press);
  await press(page.locator('#site-menu').getByRole('link', { name: t.nav.support }));
  await expect(page).toHaveURL(/\/support\/$/);
  await expect(page.locator('[data-support-mail]')).toBeVisible();

  await openMenuIfCollapsed(page, press);
  await press(page.locator('[data-language-menu] summary'));
  await press(page.locator('[data-language-menu] [data-language-link][href="/es/support/"]'));
  await expect(page).toHaveURL(/\/es\/support\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(es.supportPage.title);
  await noHorizontalScroll(page);
});

test('o vídeo não carrega antes do toque e a transcrição abre por toque ou clique', async ({ page, hasTouch }) => {
  await page.goto('/#video');
  await expect(page.locator('#video video')).toHaveAttribute('preload', 'none');
  const transcript = page.locator('[data-transcript]');
  await (hasTouch ? transcript.locator('summary').tap() : transcript.locator('summary').click());
  await expect(transcript).toHaveAttribute('open', '');
  await expect(transcript.locator('ol > li')).toHaveCount(t.video.scenes.length);
});

test('o selo da Google Play abre a loja no idioma, na mesma aba', async ({ page }) => {
  await page.goto(localizedPath('en', 'home'));
  const badges = page.locator('a[data-play-badge]');
  expect(await badges.count()).toBeGreaterThan(0);
  for (const badge of await badges.all()) {
    await expect(badge).toHaveAttribute('href', /[?&]hl=en(&|$)/);
    await expect(badge).not.toHaveAttribute('target', /.+/);
  }
});

test('o tema troca por toque e a busca continua legível', async ({ page, hasTouch }) => {
  const press = (target: Locator) => (hasTouch ? target.tap() : target.click());
  await page.goto('/');
  await openMenuIfCollapsed(page, press);
  const toggle = page.locator('[data-theme-toggle]').first();
  await press(toggle);
  await press(toggle);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByLabel(t.search.labelCep)).toBeVisible();
});
