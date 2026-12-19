import { describe, expect, it } from 'vitest';
import { locales } from '../../src/i18n/config';
import { getDictionary } from '../../src/i18n/utils';
import { entries } from '../entries';

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
const reference = entries(getDictionary('pt-br'));
const pending = /\[PENDENTE|\bTODO\b|\bTBD\b|\bXXX\b|[Ll]orem ipsum/;

describe.each(locales)('dicionário %s', (locale) => {
  const texts = new Map(entries(getDictionary(locale)));

  it('tem as mesmas chaves do pt-BR', () => {
    expect([...texts.keys()].sort()).toEqual(reference.map(([key]) => key).sort());
  });

  it('não tem texto vazio nem marca de pendência', () => {
    for (const [key, text] of texts) {
      expect(text.trim(), key).not.toBe('');
      expect(text, key).not.toMatch(pending);
    }
  });

  it('usa os mesmos {valores} do pt-BR', () => {
    for (const [key, text] of reference) {
      expect(placeholders(texts.get(key) ?? ''), key).toEqual(placeholders(text));
    }
  });

  it('usa BuscaCep_Las no título da página inicial', () => {
    expect(getDictionary(locale).meta.homeTitle).toContain('BuscaCep_Las');
  });
});

describe('explicação de CEP', () => {
  it('aparece na descrição da inicial em inglês e espanhol', () => {
    expect(getDictionary('en').meta.homeDescription).toMatch(/CEPs? \(Brazil's postal codes?\)/);
    expect(getDictionary('es').meta.homeDescription).toMatch(/CEP \(códigos? postal(es)? de Brasil\)/);
  });
});
