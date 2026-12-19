import { expect, test, type Page } from '@playwright/test';
import { site } from '../../src/config/site';
import { locales } from '../../src/i18n/config';
import { localizedPath, type Page as SitePage } from '../../src/i18n/utils';

const origin = 'http://localhost:4321';
const pages: SitePage[] = ['home', 'faq', 'support'];
const allowedExternalHosts = new Set([
  new URL(site.developerUrl).host,
  new URL(site.playStoreUrl).host,
  new URL(site.currentPrivacyUrl).host,
  new URL(site.viaCepUrl).host,
]);

const attributeValues = (page: Page, selector: string, attribute: string) =>
  page.locator(selector).evaluateAll(
    (nodes, name) => nodes.map((node) => node.getAttribute(name)).filter((value): value is string => Boolean(value)),
    attribute,
  );

for (const locale of locales) {
  for (const sitePage of pages) {
    test(`${locale} ${sitePage}: links internos existem, âncoras têm destino e externos são só os permitidos`, async ({ page, request }) => {
      const path = localizedPath(locale, sitePage);
      await page.goto(path);
      const here = new URL(path, origin);
      const hrefs = await attributeValues(page, 'a[href]', 'href');
      expect(hrefs.length).toBeGreaterThan(0);

      const internal = new Set<string>();
      for (const href of hrefs) {
        if (href.startsWith('mailto:')) {
          expect(href).toMatch(new RegExp(`^mailto:${site.supportEmail}(\\?|$)`));
          continue;
        }
        const url = new URL(href, here);
        if (url.origin === origin) {
          if (url.pathname === here.pathname && url.hash) {
            expect(await page.locator(`[id="${url.hash.slice(1)}"]`).count(), `âncora ${href}`).toBe(1);
          } else {
            internal.add(url.hash ? `${url.pathname}${url.hash}` : url.pathname);
          }
        } else {
          expect(url.protocol, href).toBe('https:');
          expect(allowedExternalHosts.has(url.host), `destino externo inesperado: ${href}`).toBe(true);
        }
      }

      for (const target of internal) {
        const [targetPath, hash] = target.split('#');
        const response = await request.get(targetPath);
        expect(response.status(), targetPath).toBe(200);
        if (hash) expect(await response.text(), `${targetPath}#${hash}`).toContain(`id="${hash}"`);
      }
    });

    test(`${locale} ${sitePage}: imagens, vídeo, ícones e manifesto são do próprio site e carregam`, async ({ page, request }) => {
      await page.goto(localizedPath(locale, sitePage));
      const sources = [
        ...(await attributeValues(page, 'img[src]', 'src')),
        ...(await attributeValues(page, 'source[src]', 'src')),
        ...(await attributeValues(page, 'video[poster]', 'poster')),
        ...(await attributeValues(page, 'link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]', 'href')),
        ...(await attributeValues(page, 'meta[property="og:image"]', 'content')),
      ];
      expect(sources.length).toBeGreaterThan(0);
      for (const source of new Set(sources)) {
        const url = new URL(source, origin);
        expect(url.origin, `recurso de terceiros: ${source}`).toBe(origin);
        expect((await request.get(url.pathname)).status(), source).toBe(200);
      }
    });
  }
}

test('nenhum link de download aponta para outra loja e o selo leva ao app certo', async ({ page }) => {
  for (const locale of locales) {
    await page.goto(localizedPath(locale, 'home'));
    const hrefs = await attributeValues(page, 'a[href^="http"]', 'href');
    for (const href of hrefs) expect(href).not.toMatch(/apps\.apple\.com|itunes\.apple\.com/);
    expect(hrefs.some((href) => href.startsWith(`${site.playStoreUrl}&hl=`))).toBe(true);
  }
});

test('o manifesto aponta para ícones que existem', async ({ request }) => {
  const manifest = await (await request.get('/site.webmanifest')).json();
  expect(manifest.icons.length).toBeGreaterThan(0);
  for (const icon of manifest.icons) expect((await request.get(icon.src)).status(), icon.src).toBe(200);
});
