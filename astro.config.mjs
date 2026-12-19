import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { astroLocales, defaultLocale, sitemapLocales } from './src/i18n/config.ts';

if (process.env.GITHUB_ACTIONS && !process.env.SITE_URL) {
  throw new Error('Defina a variável SITE_URL antes de publicar.');
}

const analyticsHosts = [
  'https://*.google-analytics.com',
  'https://*.analytics.google.com',
  'https://*.googletagmanager.com',
];

export default defineConfig({
  site: process.env.SITE_URL || 'http://localhost:4321',
  trailingSlash: 'always',
  i18n: {
    defaultLocale,
    locales: astroLocales,
    routing: { prefixDefaultLocale: false },
  },
  integrations: [
    sitemap({
      i18n: { defaultLocale, locales: sitemapLocales },
      filter: (page) => !page.includes('/404'),
    }),
  ],
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        `connect-src 'self' https://viacep.com.br ${analyticsHosts.join(' ')}`,
        `img-src 'self' data: ${analyticsHosts.join(' ')}`,
        "media-src 'self'",
        "font-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'none'",
      ],
      scriptDirective: {
        resources: ["'self'", 'https://www.googletagmanager.com'],
      },
    },
  },
  markdown: { syntaxHighlight: false },
  vite: { plugins: [tailwindcss()] },
});
