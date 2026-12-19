import { site } from '@/config/site';
import { defaultLocale, localeMeta, locales, type Locale } from './config';
import en from './en';
import es from './es';
import ptBr, { type Dictionary } from './pt-br';

const dictionaries: Record<Locale, Dictionary> = { 'pt-br': ptBr, en, es };

export type Page = 'home' | 'faq' | 'support';

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export function localizedPath(locale: Locale, page: Page, hash = ''): string {
  const prefix = locale === defaultLocale ? '' : `/${locale}`;
  const path = page === 'home' ? '/' : `/${page}/`;
  return `${prefix}${path}${hash ? `#${hash}` : ''}`;
}

export function getLocalePaths() {
  return locales.map((locale) => ({
    params: { lang: locale === defaultLocale ? undefined : locale },
    props: { locale },
  }));
}

export function mainSiteUrl(locale: Locale): string {
  return new URL(localeMeta[locale].mainSitePath, site.developerUrl).href;
}

export function sitePrivacyUrl(locale: Locale): string {
  return new URL('privacy.html', mainSiteUrl(locale)).href;
}

export function appPrivacyUrl(locale: Locale): string {
  return `${site.currentPrivacyUrl}#${localeMeta[locale].policyAnchor}`;
}

export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

export function playStoreUrl(locale: Locale): string {
  const url = new URL(site.playStoreUrl);
  url.searchParams.set('hl', localeMeta[locale].playLanguage);
  return url.href;
}
