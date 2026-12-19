import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { site } from '../../src/config/site';
import { locales } from '../../src/i18n/config';
import { sitePrivacyUrl } from '../../src/i18n/utils';
import { analyticsScript } from '../../src/lib/analytics';

function runOn(hostname: string, readyState: 'loading' | 'complete' = 'complete') {
  const appended: { src: string }[] = [];
  const window: { dataLayer?: IArguments[]; addEventListener: ReturnType<typeof vi.fn> } = {
    addEventListener: vi.fn(),
  };
  const document = {
    readyState,
    createElement: () => ({ src: '', async: false }),
    head: { appendChild: (node: { src: string }) => appended.push(node) },
  };
  const run = new Function('location', 'window', 'document', 'setTimeout', analyticsScript(site.analytics));
  run({ hostname }, window, document, (callback: () => void) => callback());
  return { appended, window };
}

describe('Google Analytics', () => {
  it('usa o ID e o domínio aprovados (decisão 7)', () => {
    expect(site.analytics).toEqual({ measurementId: 'G-8V438JPJTN', hostname: 'buscacep.leankar.dev' });
  });

  it.each(['localhost', '127.0.0.1', 'leankar.dev', 'leankar-dev.github.io', 'buscacep.leankar.dev.exemplo.com'])(
    'não faz nada em %s',
    (hostname) => {
      const { appended, window } = runOn(hostname);
      expect(appended).toEqual([]);
      expect(window.dataLayer).toBeUndefined();
    },
  );

  it('no domínio publicado enfileira só a configuração e carrega o gtag', () => {
    const { appended, window } = runOn(site.analytics.hostname);
    expect(window.dataLayer?.map((command) => command[0])).toEqual(['js', 'config']);
    expect(window.dataLayer?.[1]).toHaveLength(2);
    expect(appended.map((node) => node.src)).toEqual([
      `https://www.googletagmanager.com/gtag/js?id=${site.analytics.measurementId}`,
    ]);
  });

  it('espera o carregamento da página para baixar o gtag', () => {
    const { appended, window } = runOn(site.analytics.hostname, 'loading');
    expect(appended).toEqual([]);
    expect(window.addEventListener).toHaveBeenCalledWith('load', expect.any(Function), { once: true });
  });

  it('não envia eventos nem parâmetros: nada de CEP, UF, cidade ou rua', () => {
    const script = analyticsScript(site.analytics);
    expect(script).not.toMatch(/gtag\('(event|set)'|page_location|page_path|page_title/);
    const searchUi = readFileSync(new URL('../../src/scripts/search-ui.ts', import.meta.url), 'utf8');
    expect(searchUi).not.toMatch(/gtag|dataLayer/);
  });

  it('cada idioma aponta para a política do site principal', () => {
    expect(locales.map(sitePrivacyUrl)).toEqual([
      'https://leankar.dev/privacy.html',
      'https://leankar.dev/en/privacy.html',
      'https://leankar.dev/es/privacy.html',
    ]);
  });
});
