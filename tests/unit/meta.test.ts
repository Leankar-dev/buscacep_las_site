import { describe, expect, it } from 'vitest';
import { locales } from '../../src/i18n/config';
import { getDictionary } from '../../src/i18n/utils';

const pages = ['home', 'faq', 'support'] as const;

describe('títulos e descrições por página e idioma', () => {
  for (const locale of locales) {
    const meta = getDictionary(locale).meta as Record<string, string>;
    for (const page of pages) {
      it(`${locale}/${page}: título até 60 e descrição entre 50 e 160 caracteres, com BuscaCep_Las no título`, () => {
        const title = meta[`${page}Title`];
        const description = meta[`${page}Description`];
        expect(title.length).toBeLessThanOrEqual(60);
        expect(title).toMatch(/\| BuscaCep_Las$/);
        expect(description.length).toBeGreaterThanOrEqual(50);
        expect(description.length).toBeLessThanOrEqual(160);
      });
    }

    it(`${locale}: nenhum título nem descrição se repete`, () => {
      const values = Object.values(meta);
      expect(new Set(values).size).toBe(values.length);
    });
  }

  it('a inicial em português mira "consultar CEP" e "buscar CEP por endereço"', () => {
    const meta = getDictionary('pt-br').meta;
    expect(meta.homeTitle).toMatch(/^Consultar CEP/);
    expect(meta.homeTitle).toContain('buscar CEP por endereço');
    expect(meta.homeDescription).toContain('CEP pelo endereço');
  });

  it('em inglês e espanhol, a descrição explica o que é CEP', () => {
    expect(getDictionary('en').meta.homeDescription).toMatch(/CEP \(Brazil's postal code\)/);
    expect(getDictionary('es').meta.homeDescription).toMatch(/CEP \(código postal de Brasil\)/);
  });
});
