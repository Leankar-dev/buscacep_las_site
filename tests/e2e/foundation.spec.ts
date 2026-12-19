import { expect, test } from '@playwright/test';

const pages = [
  { path: '/', lang: 'pt-BR' },
  { path: '/faq/', lang: 'pt-BR' },
  { path: '/support/', lang: 'pt-BR' },
  { path: '/en/', lang: 'en' },
  { path: '/en/faq/', lang: 'en' },
  { path: '/en/support/', lang: 'en' },
  { path: '/es/', lang: 'es' },
  { path: '/es/faq/', lang: 'es' },
  { path: '/es/support/', lang: 'es' },
];

for (const { path, lang } of pages) {
  test(`${path} abre no idioma ${lang}, com CSP e sem bloqueios`, async ({ page }) => {
    const violations: string[] = [];
    page.on('console', (message) => {
      if (/content security policy|content-security-policy/i.test(message.text())) violations.push(message.text());
    });
    page.on('pageerror', (error) => violations.push(error.message));

    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('meta[http-equiv="content-security-policy"]')).toHaveCount(1);
    await page.waitForLoadState('load');
    expect(violations).toEqual([]);
  });
}

const notFound = [
  { path: '/nao-existe/', lang: 'pt-BR', title: 'Página não encontrada' },
  { path: '/en/missing/', lang: 'en', title: 'Page not found' },
  { path: '/es/no-existe/', lang: 'es', title: 'Página no encontrada' },
];

for (const { path, lang, title } of notFound) {
  test(`404 em ${path} mostra só o idioma do prefixo`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  });
}

test('robots.txt aponta para o sitemap', async ({ request }) => {
  const text = await (await request.get('/robots.txt')).text();
  expect(text).toContain('Sitemap: ');
  expect(text).toContain('/sitemap-index.xml');
});

test('sitemap não lista o 404', async ({ request }) => {
  const text = await (await request.get('/sitemap-0.xml')).text();
  expect(text).toContain('hreflang="en"');
  expect(text).not.toContain('404');
});
