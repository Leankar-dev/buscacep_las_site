import { expect, test } from '@playwright/test';
import { site } from '../../src/config/site';
import { videoScenes } from '../../src/config/video';
import { locales } from '../../src/i18n/config';
import { homeFaq } from '../../src/i18n/faq';
import { getDictionary, localizedPath, type Page as SitePage } from '../../src/i18n/utils';

const sectionOrder = [
  'busca',
  'recursos',
  'resultado',
  'capturas',
  'video',
  'privacidade',
  'requisitos',
  'sobre',
  'perguntas',
  'baixar',
];

test('as seções da inicial seguem a ordem do mapa do site', async ({ page }) => {
  await page.goto('/');
  const ids = await page.locator('main > section').evaluateAll((nodes) => nodes.map((node) => node.id));
  expect(ids).toEqual(sectionOrder);
});

for (const locale of locales) {
  test.describe(`inicial ${locale}`, () => {
    const t = getDictionary(locale);

    test('a galeria tem as 8 capturas com legenda em HTML e texto alternativo', async ({ page }) => {
      await page.goto(localizedPath(locale, 'home'));
      const figures = page.locator('#capturas figure');
      await expect(figures).toHaveCount(8);
      for (const [index, item] of t.gallery.items.entries()) {
        const figure = figures.nth(index);
        await expect(figure.locator('figcaption')).toHaveText(item.title);
        await expect(figure.locator('img')).toHaveAttribute('alt', item.alt);
        await expect(figure.locator('img')).toHaveAttribute('width', /\d+/);
        await expect(figure.locator('img')).toHaveAttribute('loading', 'lazy');
      }
    });

    test('o vídeo é hospedado no site, sem carregar antes do clique, e tem transcrição', async ({ page }) => {
      await page.goto(localizedPath(locale, 'home'));
      const video = page.locator('#video video');
      await expect(video).toHaveAttribute('controls', '');
      await expect(video).toHaveAttribute('playsinline', '');
      await expect(video).toHaveAttribute('preload', 'none');
      await expect(video).toHaveAttribute('poster', site.video.poster);
      await expect(video).not.toHaveAttribute('autoplay', /.*/);
      await expect(video.locator('source')).toHaveAttribute('src', site.video.src);
      const transcript = page.locator('[data-transcript]');
      await transcript.locator('summary').click();
      await expect(transcript.locator('ol > li')).toHaveCount(videoScenes.length);
      await expect(transcript).toContainText('CEPs de todo o Brasil');
      await expect(transcript).toContainText(t.video.scenes[7]);
    });

    test('mostra as 3 perguntas da inicial e o link para todas', async ({ page }) => {
      await page.goto(localizedPath(locale, 'home'));
      const questions = page.locator('#perguntas [data-faq]');
      await expect(questions).toHaveCount(homeFaq.length);
      await expect(page.locator('#perguntas').getByRole('link', { name: t.faqPreview.all })).toHaveAttribute(
        'href',
        localizedPath(locale, 'faq'),
      );
    });

    test('o selo da loja aparece no hero e no fim, com BuscaCep_Las ao lado', async ({ page }) => {
      await page.goto(localizedPath(locale, 'home'));
      for (const section of ['#busca', '#baixar']) {
        const block = page.locator(`${section} [data-store-block]`);
        await expect(block.locator('[data-play-badge] img')).toHaveAttribute('alt', t.store.badgeAlt);
        await expect(block).toContainText('BuscaCep_Las');
      }
    });

    if (locale !== 'pt-br') {
      test('avisa que o app, as telas e o vídeo estão em português', async ({ page }) => {
        await page.goto(localizedPath(locale, 'home'));
        await expect(page.locator('#capturas [data-language-note]')).toHaveText(t.gallery.languageNote);
        await expect(page.locator('#video [data-language-note]')).toHaveText(t.gallery.languageNote);
        for (const section of ['#busca', '#baixar']) {
          await expect(page.locator(`${section} [data-app-language]`)).toHaveText(t.store.appLanguage);
        }
      });

      for (const sitePage of ['home', 'faq', 'support'] as SitePage[]) {
        test(`${sitePage}: explica o que é CEP na primeira vez que a palavra aparece`, async ({ page }) => {
          await page.goto(localizedPath(locale, sitePage));
          const text = await page.locator('main').innerText();
          const first = text.indexOf('CEP');
          expect(first).toBeGreaterThanOrEqual(0);
          expect(text.slice(first, first + 45)).toMatch(/postal/i);
        });
      }
    } else {
      test('em português não mostra os avisos de idioma', async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('[data-language-note], [data-app-language]')).toHaveCount(0);
      });
    }
  });
}

test('o menu leva às âncoras da inicial a partir das outras páginas', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/en/faq/');
  await page.locator('header nav').getByRole('link', { name: getDictionary('en').nav.video }).click();
  await expect(page).toHaveURL(/\/en\/#video$/);
  await expect(page.locator('#video')).toBeInViewport();
});
