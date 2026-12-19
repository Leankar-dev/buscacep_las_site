import { expect, test, type Page } from '@playwright/test';
import { localeMeta, locales } from '../../src/i18n/config';
import {
  appPrivacyUrl,
  getDictionary,
  localizedPath,
  mainSiteUrl,
  playStoreUrl,
  sitePrivacyUrl,
  type Page as SitePage,
} from '../../src/i18n/utils';

const widths = [320, 768, 1024, 1440];
const pages: SitePage[] = ['home', 'faq', 'support'];

const hasHorizontalScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

for (const locale of locales) {
  test.describe(`versão ${locale}`, () => {
    const t = getDictionary(locale);

    for (const sitePage of pages) {
      test(`${sitePage}: a logo da Leankar.dev é o primeiro item do cabeçalho e abre o site principal na mesma aba`, async ({
        page,
      }) => {
        await page.goto(localizedPath(locale, sitePage));
        const firstLink = page.locator('header a').first();
        await expect(firstLink).toHaveAttribute('data-leankar-link', '');
        await expect(firstLink).toHaveAttribute('href', mainSiteUrl(locale));
        await expect(firstLink).not.toHaveAttribute('target', /.+/);
        await expect(firstLink.getByRole('img', { name: 'Leankar.dev' })).toBeVisible();
        await expect(page.locator('header a').nth(1)).toHaveAttribute('href', localizedPath(locale, 'home'));
      });
    }

    test('o rodapé traz o aviso de independência, a atribuição de marca, o selo do idioma e os links de privacidade', async ({
      page,
    }) => {
      await page.goto(localizedPath(locale, 'home'));
      const footer = page.locator('footer');
      await expect(footer.locator('[data-independence]')).toHaveText(t.footer.independence);
      await expect(footer.locator('[data-trademark]')).toHaveText(t.footer.trademark);
      const badge = footer.getByRole('img', { name: t.store.badgeAlt });
      await expect(badge).toHaveAttribute('src', new RegExp(`GetItOnGP_${localeMeta[locale].badge}_`));
      await expect(footer.locator('a[data-play-badge]')).toHaveAttribute('href', playStoreUrl(locale));
      await expect(footer.locator('[data-footer-link="app-privacy"]')).toHaveAttribute('href', appPrivacyUrl(locale));
      await expect(footer.locator('[data-footer-link="site-privacy"]')).toHaveAttribute('href', sitePrivacyUrl(locale));
    });

    test('o seletor de idioma do rodapé leva à mesma página nas outras versões', async ({ page }) => {
      await page.goto(localizedPath(locale, 'faq'));
      const links = page.locator('footer [data-language-link]');
      await expect(links).toHaveCount(locales.length);
      for (const target of locales) {
        const link = page.locator(`footer [data-language-link][href="${localizedPath(target, 'faq')}"]`);
        await expect(link).toHaveAttribute('hreflang', localeMeta[target].lang);
        if (target === locale) await expect(link).toHaveAttribute('aria-current', 'page');
        else await expect(link).not.toHaveAttribute('aria-current', /.*/);
      }
    });
  });
}

test('nenhum link abre em nova aba', async ({ page }) => {
  for (const sitePage of pages) {
    await page.goto(localizedPath('pt-br', sitePage));
    await expect(page.locator('a[target]')).toHaveCount(0);
  }
});

test('o primeiro foco é o link para pular ao conteúdo', async ({ page, browserName }) => {
  await page.goto('/');
  const skip = page.getByRole('link', { name: getDictionary('pt-br').a11y.skipToContent });
  if (browserName === 'webkit') await skip.focus();
  else await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  await skip.press('Enter');
  await expect(page.locator('#content')).toBeFocused();
});

test('trocar de idioma pelo menu leva à mesma página e muda o lang', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/support/');
  await page.locator('[data-language-menu] summary').click();
  await page.locator('[data-language-menu] [data-language-link][href="/es/support/"]').click();
  await expect(page).toHaveURL(/\/es\/support\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
});

for (const width of widths) {
  test(`sem rolagem horizontal e com a logo da Leankar em 44 px, em ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const sitePage of pages) {
      await page.goto(localizedPath('pt-br', sitePage));
      expect(await hasHorizontalScroll(page), sitePage).toBe(false);
      const box = await page.locator('[data-leankar-link]').boundingBox();
      expect(box?.width).toBe(44);
      expect(box?.height).toBe(44);
    }
  });
}

for (const locale of locales) {
  test(`fonte a 200% e mais larga em 360 px, sem rolagem horizontal (${locale})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    for (const sitePage of pages) {
      await page.goto(localizedPath(locale, sitePage));
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%';
        document.body.style.fontFamily = 'Verdana, "DejaVu Sans", sans-serif';
      });
      expect(await hasHorizontalScroll(page), sitePage).toBe(false);
      const box = await page.locator('[data-leankar-link]').boundingBox();
      expect(box?.width).toBe(44);
      expect(box?.height).toBe(44);
    }
  });
}

test('na inicial, a captura vai para a direita a partir de 1024 px e para depois da busca entre 768 e 1023 px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const shot = page.locator('[data-hero-shot]');
  const search = page.locator('[data-search]');
  let shotBox = await shot.boundingBox();
  let searchBox = await search.boundingBox();
  expect(shotBox!.x).toBeGreaterThan(searchBox!.x + searchBox!.width);

  await page.setViewportSize({ width: 800, height: 900 });
  shotBox = await shot.boundingBox();
  searchBox = await search.boundingBox();
  expect(shotBox!.y).toBeGreaterThan(searchBox!.y + searchBox!.height);

  await page.setViewportSize({ width: 360, height: 800 });
  await expect(shot).toBeHidden();
});

test('os controles da busca têm alvo de toque de 48 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  const targets = page.locator('[role="tab"], #panel-cep input, #panel-cep button');
  for (const box of await targets.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()))) {
    expect(box.height).toBeGreaterThanOrEqual(48);
    expect(box.width).toBeGreaterThanOrEqual(48);
  }
});

test.describe('menu em telas estreitas', () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test('abre, fecha com Esc e devolve o foco ao botão', async ({ page }) => {
    await page.goto('/');
    const t = getDictionary('pt-br');
    const menu = page.locator('#site-menu');
    await expect(menu).toBeHidden();
    await page.getByRole('button', { name: t.a11y.openMenu }).click();
    await expect(page.getByRole('button', { name: t.a11y.closeMenu })).toHaveAttribute('aria-expanded', 'true');
    await expect(menu.getByRole('link', { name: t.nav.faq })).toBeVisible();
    await expect(menu.locator('[data-theme-toggle]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(page.getByRole('button', { name: t.a11y.openMenu })).toBeFocused();
  });

  test('um link do menu fecha o menu', async ({ page }) => {
    await page.goto('/');
    const t = getDictionary('pt-br');
    await page.getByRole('button', { name: t.a11y.openMenu }).click();
    await page.locator('#site-menu').getByRole('link', { name: t.nav.video }).click();
    await expect(page.locator('#site-menu')).toBeHidden();
    await expect(page).toHaveURL(/#video$/);
  });
});

test('em telas largas não há botão de menu', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('[data-menu-toggle]')).toBeHidden();
  await expect(page.locator('#site-menu')).toBeVisible();
});

test.describe('sem JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });

  test('os links ficam visíveis e não há controle de tema nem botão de menu', async ({ page }) => {
    await page.goto('/');
    const t = getDictionary('pt-br');
    await expect(page.locator('#site-menu').getByRole('link', { name: t.nav.faq })).toBeVisible();
    await expect(page.locator('[data-menu-toggle]')).toBeHidden();
    await expect(page.locator('[data-theme-toggle]')).toBeHidden();
    expect(await hasHorizontalScroll(page)).toBe(false);
  });
});
