import { expect, test, type Page } from '@playwright/test';
import { getDictionary } from '../../src/i18n/utils';
import { themeStorageKey } from '../../src/lib/theme';
import { themes } from '../../src/styles/tokens';

const t = getDictionary('pt-br');
const rgb = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
};

const background = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const toggle = (page: Page) => page.locator('[data-theme-toggle]');
const label = (choice: 'auto' | 'light' | 'dark') => `${t.theme.label}: ${t.theme[choice]}`;

test.use({ viewport: { width: 1440, height: 900 } });

for (const scheme of ['light', 'dark'] as const) {
  test(`sem escolha salva, o tema segue o sistema (${scheme})`, async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: scheme });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/);
    expect(await background(page)).toBe(rgb(themes[scheme].bg));
    await expect(toggle(page)).toHaveAttribute('aria-label', label('auto'));
    await context.close();
  });
}

test('o botão cicla automático, claro e escuro, guarda só o tema e sobrevive ao recarregamento', async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: 'light' });
  const page = await context.newPage();
  await page.goto('/');
  await toggle(page).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(toggle(page)).toHaveAttribute('aria-label', label('light'));
  await toggle(page).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(toggle(page)).toHaveAttribute('aria-label', label('dark'));
  expect(await background(page)).toBe(rgb(themes.dark.bg));
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([themeStorageKey]);
  expect(await page.evaluate((key) => localStorage.getItem(key), themeStorageKey)).toBe('dark');

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(toggle(page)).toHaveAttribute('aria-label', label('dark'));

  await toggle(page).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/);
  expect(await page.evaluate((key) => localStorage.getItem(key), themeStorageKey)).toBeNull();
  await context.close();
});

test('a cor da barra do navegador acompanha a escolha e volta no automático', async ({ page }) => {
  await page.goto('/');
  const colors = () =>
    page.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].map((meta) => meta.getAttribute('content')));
  expect(await colors()).toEqual([themes.light.bg, themes.dark.bg]);
  await toggle(page).click();
  await toggle(page).click();
  expect(await colors()).toEqual([themes.dark.bg, themes.dark.bg]);
  await toggle(page).click();
  expect(await colors()).toEqual([themes.light.bg, themes.dark.bg]);
});

test('o botão funciona pelo teclado', async ({ page }) => {
  await page.goto('/');
  await toggle(page).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.keyboard.press('Space');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('o tema escolhido vale antes do conteúdo aparecer, sem piscar', async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: 'light' });
  const page = await context.newPage();
  await page.addInitScript(([key]) => localStorage.setItem(key, 'dark'), [themeStorageKey]);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('dark');
  expect(await background(page)).toBe(rgb(themes.dark.bg));
  await context.close();
});

test('com o armazenamento bloqueado, o tema ainda troca na página', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('bloqueado');
      },
    });
  });
  await page.goto('/');
  await toggle(page).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

for (const scheme of ['light', 'dark'] as const) {
  test(`os botões já abrem com a cor final, sem transição presa ao estilo nativo (${scheme})`, async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: scheme });
    const page = await context.newPage();
    await page.goto('/');
    const colors = await page.evaluate(() => ({
      submit: getComputedStyle(document.querySelector('form[data-form="cep"] [data-submit]')!).backgroundColor,
      example: getComputedStyle(document.querySelector('[data-example="cep"]')!).backgroundColor,
    }));
    expect(colors.submit).toBe(rgb(themes[scheme].primary));
    expect(colors.example).toBe('rgba(0, 0, 0, 0)');
    await context.close();
  });
}
