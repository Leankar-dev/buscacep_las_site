import { expect, test } from '@playwright/test';
import { site } from '../../src/config/site';
import { localeMeta, locales } from '../../src/i18n/config';
import { getDictionary, localizedPath, type Page as SitePage } from '../../src/i18n/utils';
import { ogImagePath, ogImageSize } from '../../src/lib/seo';

const origin = 'http://localhost:4321';
const pages: SitePage[] = ['home', 'faq', 'support'];
const metaKey = { home: 'home', faq: 'faq', support: 'support' } as const;

function jpegSize(bytes: Buffer) {
  let offset = 2;
  while (offset < bytes.length) {
    const marker = bytes[offset + 1];
    const length = bytes.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
    offset += 2 + length;
  }
  return undefined;
}

const jsonLd = (page: import('@playwright/test').Page) =>
  page
    .locator('script[type="application/ld+json"]')
    .evaluateAll((nodes) => nodes.map((node) => JSON.parse(node.textContent ?? '')));

test('robots.txt libera o site e aponta para o sitemap', async ({ request }) => {
  const response = await request.get('/robots.txt');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('text/plain');
  const text = await response.text();
  expect(text).toContain('User-agent: *');
  expect(text).toContain('Allow: /');
  expect(text).not.toMatch(/disallow:\s*\//i);
  expect(text).toContain(`Sitemap: ${origin}/sitemap-index.xml`);
});

test('o sitemap tem as três páginas nos três idiomas, com alternativas, e não tem o 404', async ({ request }) => {
  const index = await (await request.get('/sitemap-index.xml')).text();
  expect(index).toContain(`${origin}/sitemap-0.xml`);
  const sitemap = await (await request.get('/sitemap-0.xml')).text();
  for (const locale of locales) {
    for (const page of pages) {
      expect(sitemap).toContain(`<loc>${origin}${localizedPath(locale, page)}</loc>`);
      expect(sitemap).toContain(`hreflang="${localeMeta[locale].lang}" href="${origin}${localizedPath(locale, page)}"`);
    }
  }
  expect(sitemap).not.toMatch(/404/);
  expect((sitemap.match(/<url>/g) ?? []).length).toBe(locales.length * pages.length);
});

test('o 404 não é indexado e não tem canonical nem dados estruturados', async ({ page }) => {
  await page.goto('/nao-existe/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(page.locator('link[rel="canonical"], script[type="application/ld+json"]')).toHaveCount(0);
});

for (const locale of locales) {
  const t = getDictionary(locale);

  test(`${locale}: a imagem de compartilhamento é um JPG de ${ogImageSize.width}×${ogImageSize.height} leve`, async ({ request }) => {
    const response = await request.get(ogImagePath(locale));
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('image/jpeg');
    const bytes = await response.body();
    expect(bytes.length).toBeLessThan(300_000);
    expect(jpegSize(bytes)).toEqual(ogImageSize);
  });

  for (const sitePage of pages) {
    test(`${locale} ${sitePage}: título, descrição, canonical, hreflang e Open Graph do idioma`, async ({ page }) => {
      await page.goto(localizedPath(locale, sitePage));
      const meta = t.meta as Record<string, string>;
      const title = meta[`${metaKey[sitePage]}Title`];
      const description = meta[`${metaKey[sitePage]}Description`];
      const content = (selector: string) => page.locator(selector).getAttribute('content');
      const href = (selector: string) => page.locator(selector).getAttribute('href');

      await expect(page).toHaveTitle(title);
      expect(await content('meta[name="description"]')).toBe(description);
      expect(await href('link[rel="canonical"]')).toBe(`${origin}${localizedPath(locale, sitePage)}`);
      for (const target of locales) {
        expect(await href(`link[rel="alternate"][hreflang="${localeMeta[target].lang}"]`)).toBe(
          `${origin}${localizedPath(target, sitePage)}`,
        );
      }
      expect(await href('link[rel="alternate"][hreflang="x-default"]')).toBe(`${origin}${localizedPath('pt-br', sitePage)}`);
      await expect(page.locator('meta[name="robots"]')).toHaveCount(0);

      const image = `${origin}${ogImagePath(locale)}`;
      expect(await content('meta[property="og:title"]')).toBe(title);
      expect(await content('meta[property="og:description"]')).toBe(description);
      expect(await content('meta[property="og:url"]')).toBe(`${origin}${localizedPath(locale, sitePage)}`);
      expect(await content('meta[property="og:locale"]')).toBe(localeMeta[locale].ogLocale);
      expect(await content('meta[property="og:image"]')).toBe(image);
      expect(await content('meta[property="og:image:alt"]')).toContain(t.hero.title);
      expect(await content('meta[name="twitter:card"]')).toBe('summary_large_image');
      expect(await content('meta[name="twitter:image"]')).toBe(image);
    });
  }

  test(`${locale}: os dados estruturados batem com o que está visível`, async ({ page }) => {
    await page.goto(localizedPath(locale, 'home'));
    const [home] = await jsonLd(page);
    expect(home['@graph'].map((node: { '@type': string }) => node['@type'])).toEqual(['MobileApplication', 'VideoObject']);
    const [app, video] = home['@graph'];
    expect(app.url).toBe(`${origin}${localizedPath(locale, 'home')}`);
    expect(app.image).toBe(`${origin}/icons/icon-512.png`);
    const { byCep, byAddress, result } = t.features;
    expect(app.featureList).toHaveLength(3);
    for (const [index, item] of [byCep, byAddress, result].entries()) {
      expect(app.featureList[index]).toBe(`${item.title}. ${item.text}`);
      const section = page.locator(index < 2 ? '#recursos' : '#resultado');
      await expect(section.getByRole('heading', { name: item.title, exact: true })).toBeVisible();
      await expect(section.getByText(item.text, { exact: true })).toBeVisible();
    }
    expect(app.screenshot.map((shot: { caption: string }) => shot.caption)).toEqual(t.gallery.items.map((item) => item.alt));
    expect(video.thumbnailUrl).toBe(`${origin}${site.video.poster}`);
    expect(video.contentUrl).toBe(`${origin}${site.video.src}`);
    await expect(page.locator('#video video')).toHaveAttribute('poster', site.video.poster);

    await page.goto(localizedPath(locale, 'faq'));
    const [faq] = await jsonLd(page);
    expect(faq['@type']).toBe('FAQPage');
    const visibleQuestions = await page.locator('main details[data-faq] summary').allInnerTexts();
    expect(faq.mainEntity.map((entity: { name: string }) => entity.name)).toEqual(visibleQuestions.map((text) => text.trim()));

    await page.goto(localizedPath(locale, 'support'));
    expect(await jsonLd(page)).toEqual([]);
  });
}

test('as capturas dos dados estruturados existem e são WebP', async ({ page, request }) => {
  await page.goto('/');
  const [home] = await jsonLd(page);
  const shots: { contentUrl: string }[] = home['@graph'][0].screenshot;
  expect(shots).toHaveLength(8);
  for (const shot of shots) {
    const response = await request.get(shot.contentUrl.replace(origin, ''));
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('image/webp');
  }
});

for (const path of [site.video.src, site.video.poster, '/icons/icon-512.png']) {
  test(`${path} existe`, async ({ request }) => {
    expect((await request.get(path)).status()).toBe(200);
  });
}
