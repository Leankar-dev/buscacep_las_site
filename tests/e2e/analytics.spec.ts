import { expect, test, type Page } from '@playwright/test';
import { site } from '../../src/config/site';
import { getDictionary } from '../../src/i18n/utils';
import { fixture, json, mockViaCep } from './viacep';

const googleHosts = /googletagmanager\.com|google-analytics\.com|analytics\.google\.com/;
const t = getDictionary('pt-br').search;

const watchGoogle = (page: Page) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (googleHosts.test(request.url())) requests.push(request.url());
  });
  return requests;
};

test('fora do domínio publicado, nada vai para o Google', async ({ page }) => {
  const requests = watchGoogle(page);
  await mockViaCep(page, () => json(fixture('cep-01001000')));
  await page.goto('/');
  await page.waitForLoadState('load');
  await page.getByLabel(t.labelCep).fill('01001000');
  await expect(page.locator('[data-card]')).toBeVisible();
  await page.waitForTimeout(2_000);
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => 'dataLayer' in window)).toBe(false);
});

test.describe('no domínio publicado (simulado, sem enviar nada ao Google)', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'basta um navegador para o roteamento simulado');

  test('carrega o gtag depois do load e nenhuma busca vira evento', async ({ page }) => {
    const publicOrigin = `https://${site.analytics.hostname}`;
    const gtag: string[] = [];
    await page.route(`${publicOrigin}/**`, async (route) => {
      const url = route.request().url().replace(publicOrigin, 'http://localhost:4321');
      const response = await route.fetch({ url });
      await route.fulfill({ response });
    });
    await page.route(googleHosts, async (route) => {
      gtag.push(route.request().url());
      await route.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
    });
    await page.route('https://viacep.com.br/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify(fixture('cep-01001000')),
      }),
    );

    await page.goto(`${publicOrigin}/`);
    await page.waitForLoadState('load');
    await expect.poll(() => gtag.length, { timeout: 10_000 }).toBe(1);
    expect(gtag[0]).toBe(`https://www.googletagmanager.com/gtag/js?id=${site.analytics.measurementId}`);

    await page.getByLabel(t.labelCep).fill('01001000');
    await expect(page.locator('[data-card]')).toBeVisible();
    const commands = await page.evaluate(() =>
      (window as unknown as { dataLayer: IArguments[] }).dataLayer.map((entry) => Array.from(entry)),
    );
    expect(commands.map((command) => command[0])).toEqual(['js', 'config']);
    expect(commands[1]).toEqual(['config', site.analytics.measurementId]);
    expect(JSON.stringify(commands)).not.toContain('01001');
    expect(gtag.join(' ')).not.toContain('01001');
    expect(page.url()).toBe(`${publicOrigin}/`);
  });
});
