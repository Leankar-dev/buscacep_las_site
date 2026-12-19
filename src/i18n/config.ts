export const locales = ['pt-br', 'en', 'es'] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = 'pt-br';

interface LocaleMeta {
  lang: string;
  ogLocale: string;
  label: string;
  shortLabel: string;
  mainSitePath: string;
  policyAnchor: string;
  playLanguage: string;
  badge: 'ptbr' | 'enus' | 'eses';
}

export const localeMeta: Record<Locale, LocaleMeta> = {
  'pt-br': {
    lang: 'pt-BR',
    ogLocale: 'pt_BR',
    label: 'Português',
    shortLabel: 'PT',
    mainSitePath: '/',
    policyAnchor: 'portugues',
    playLanguage: 'pt_BR',
    badge: 'ptbr',
  },
  en: {
    lang: 'en',
    ogLocale: 'en_US',
    label: 'English',
    shortLabel: 'EN',
    mainSitePath: '/en/',
    policyAnchor: 'english',
    playLanguage: 'en',
    badge: 'enus',
  },
  es: {
    lang: 'es',
    ogLocale: 'es_ES',
    label: 'Español',
    shortLabel: 'ES',
    mainSitePath: '/es/',
    policyAnchor: 'espanol',
    playLanguage: 'es',
    badge: 'eses',
  },
};

export const astroLocales = locales.map((locale) => ({
  path: locale,
  codes: [localeMeta[locale].lang] as [string],
}));

export const sitemapLocales = Object.fromEntries(
  locales.map((locale) => [locale, localeMeta[locale].lang]),
);
