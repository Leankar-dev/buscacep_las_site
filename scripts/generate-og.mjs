import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const outputDir = `${root}public/og`;
const size = { width: 1200, height: 630 };
const colors = {
  bg: '#0F1B33',
  glow: 'rgb(74 123 224 / 0.35)',
  text: '#FFFFFF',
  textSoft: '#C9D4EA',
  accent: '#7BEFC9',
  chipText: '#0F1B33',
};

const server = await createServer({
  root,
  configFile: false,
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true },
  resolve: { alias: { '@': `${root}src` } },
});

const escapeHtml = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const page = ({ logo, lang, name, headline, chips, developer }) => `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<style>
* { box-sizing: border-box; margin: 0; }
body {
  position: relative;
  width: ${size.width}px;
  height: ${size.height}px;
  display: flex;
  align-items: center;
  gap: 72px;
  padding: 0 88px;
  background: radial-gradient(circle at 92% 8%, ${colors.glow}, transparent 45%), linear-gradient(160deg, #0F1B33 0%, #15264A 55%, #1C3563 100%);
  color: ${colors.text};
  font-family: system-ui, 'Segoe UI', Roboto, sans-serif;
  overflow: hidden;
}
.logo { flex: none; width: 320px; height: 320px; border-radius: 72px; box-shadow: 0 24px 64px rgb(0 0 0 / 0.45); }
.copy { display: flex; flex-direction: column; gap: 22px; min-width: 0; }
.name { font-size: 84px; font-weight: 700; line-height: 1.05; letter-spacing: -0.02em; }
.name span { color: ${colors.accent}; }
.rule { width: 120px; height: 8px; border-radius: 4px; background: ${colors.accent}; }
.headline { font-size: 40px; font-weight: 600; line-height: 1.25; color: ${colors.textSoft}; }
.chips { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 8px; padding: 0; list-style: none; }
.chip { padding: 8px 20px; border-radius: 999px; background: ${colors.accent}; color: ${colors.chipText}; font-size: 24px; font-weight: 700; }
.developer { position: absolute; right: 56px; bottom: 36px; font-size: 26px; font-weight: 700; color: ${colors.text}; }
</style>
</head>
<body>
<img class="logo" src="${logo}" alt="">
<div class="copy">
  <p class="name">${escapeHtml(name.slice(0, 5))}<span>${escapeHtml(name.slice(5))}</span></p>
  <div class="rule"></div>
  <p class="headline">${escapeHtml(headline)}</p>
  <ul class="chips">${chips.map((chip) => `<li class="chip">${escapeHtml(chip)}</li>`).join('')}</ul>
</div>
<p class="developer">${escapeHtml(developer)}</p>
</body>
</html>`;

let browser;

try {
  const { locales, localeMeta } = await server.ssrLoadModule('/src/i18n/config.ts');
  const { getDictionary } = await server.ssrLoadModule('/src/i18n/utils.ts');
  const { site } = await server.ssrLoadModule('/src/config/site.ts');
  const logo = `data:image/png;base64,${(await readFile(`${root}src/assets/brand/app-icon.png`)).toString('base64')}`;

  await mkdir(outputDir, { recursive: true });
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1 });
  const tab = await context.newPage();

  for (const locale of locales) {
    const t = getDictionary(locale);
    await tab.setContent(
      page({
        logo,
        lang: localeMeta[locale].lang,
        name: site.name,
        headline: t.hero.title,
        chips: t.og.chips,
        developer: new URL(site.developerUrl).hostname,
      }),
    );
    await tab.evaluate(() => document.fonts.ready);
    await tab.screenshot({ path: `${outputDir}/${locale}.jpg`, type: 'jpeg', quality: 86, clip: { x: 0, y: 0, ...size } });
    console.log(`public/og/${locale}.jpg`);
  }
} finally {
  await browser?.close();
  await server.close();
}
