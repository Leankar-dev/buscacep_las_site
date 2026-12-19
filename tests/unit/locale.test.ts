import { describe, expect, it } from 'vitest';
import { site } from '../../src/config/site';
import { locales } from '../../src/i18n/config';
import {
  appPrivacyUrl,
  getLocalePaths,
  localizedPath,
  mainSiteUrl,
  playStoreUrl,
  sitePrivacyUrl,
} from '../../src/i18n/utils';

describe('rotas por idioma', () => {
  it('deixa o português na raiz e prefixa os outros', () => {
    expect(localizedPath('pt-br', 'home')).toBe('/');
    expect(localizedPath('pt-br', 'faq')).toBe('/faq/');
    expect(localizedPath('en', 'home')).toBe('/en/');
    expect(localizedPath('es', 'support', 'contato')).toBe('/es/support/#contato');
  });

  it('gera uma página por idioma', () => {
    expect(getLocalePaths().map(({ params }) => params.lang)).toEqual([undefined, 'en', 'es']);
  });
});

describe('links externos por idioma', () => {
  it('leva a logo da Leankar.dev à versão certa do site principal', () => {
    expect(locales.map(mainSiteUrl)).toEqual([
      'https://leankar.dev/',
      'https://leankar.dev/en/',
      'https://leankar.dev/es/',
    ]);
  });

  it('aponta a privacidade deste site para a política do leankar.dev', () => {
    expect(locales.map(sitePrivacyUrl)).toEqual([
      'https://leankar.dev/privacy.html',
      'https://leankar.dev/en/privacy.html',
      'https://leankar.dev/es/privacy.html',
    ]);
  });

  it('aponta a política do app para a âncora do idioma enquanto não houver texto local aprovado', () => {
    expect(site.privacyApproved).toBe(false);
    expect(locales.map(appPrivacyUrl)).toEqual([
      `${site.currentPrivacyUrl}#portugues`,
      `${site.currentPrivacyUrl}#english`,
      `${site.currentPrivacyUrl}#espanol`,
    ]);
  });

  it('abre a Google Play no idioma da página', () => {
    expect(locales.map((locale) => new URL(playStoreUrl(locale)).searchParams.get('hl'))).toEqual([
      'pt_BR',
      'en',
      'es',
    ]);
    for (const locale of locales) expect(playStoreUrl(locale)).toContain('id=dev.leankar.buscaceplas');
  });
});
