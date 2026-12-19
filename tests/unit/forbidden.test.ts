import { describe, expect, it } from 'vitest';
import { locales } from '../../src/i18n/config';
import { getDictionary } from '../../src/i18n/utils';
import { forbidden } from '../forbidden';
import { entries } from '../entries';

const caught = [
  'O app desiste depois de 10 s',
  'API mantida pela comunidade',
  'Consulte qualquer CEP do Brasil',
  'Look up any postal code in Brazil',
  'Funciona sem internet',
  'Aplicativo oficial',
  'Salve seus favoritos',
  'Não coletamos dados',
  'Criptografia de ponta a ponta',
  'Dados em tempo real',
  '10+ downloads',
  'Consultas ilimitadas',
  'Base com 1.625.581 CEPs',
];

const allowed = [
  'Sem conexão com a internet. Verifique sua rede e tente novamente.',
  'O BuscaCep é independente: não tem vínculo com os Correios, o IBGE ou o governo.',
  'Consulte CEPs do Brasil por código ou por endereço.',
  'Gratuito, sem anúncios e sem compras no app.',
  'CEPs de todo o Brasil, pela API ViaCEP',
];

describe('lista de frases proibidas', () => {
  it.each(caught)('pega "%s"', (text) => {
    expect(forbidden.some((pattern) => pattern.test(text))).toBe(true);
  });

  it.each(allowed)('deixa passar "%s"', (text) => {
    expect(forbidden.filter((pattern) => pattern.test(text))).toEqual([]);
  });
});

describe.each(locales)('textos do dicionário %s', (locale) => {
  it('não usam frases proibidas', () => {
    for (const [key, text] of entries(getDictionary(locale))) {
      for (const pattern of forbidden) expect(text, `${key}: ${pattern}`).not.toMatch(pattern);
    }
  });
});
