import { describe, expect, it } from 'vitest';
import {
  digitsOnly,
  formatCep,
  isCompleteCep,
  normalizeAddress,
  normalizeUf,
  validateAddress,
} from '../../src/lib/cep/validation';

describe('máscara do CEP', () => {
  it.each([
    ['', ''],
    ['0', '0'],
    ['01001', '01001'],
    ['010010', '01001-0'],
    ['01001000', '01001-000'],
    ['01.001-000', '01001-000'],
    ['01001-0009999', '01001-000'],
    ['abc01001def000', '01001-000'],
  ])('"%s" vira "%s"', (input, expected) => {
    expect(formatCep(input)).toBe(expected);
  });

  it('só aceita dígitos', () => {
    expect(digitsOnly('a1 b2-3.')).toBe('123');
  });

  it('o CEP está completo só com 8 dígitos', () => {
    expect(isCompleteCep('01001-000')).toBe(true);
    expect(isCompleteCep('01001-00')).toBe(false);
  });
});

describe('UF', () => {
  it.each([
    ['sp', 'SP'],
    ['S1p', 'SP'],
    ['mgx', 'MG'],
    ['ç', ''],
  ])('"%s" vira "%s"', (input, expected) => {
    expect(normalizeUf(input)).toBe(expected);
  });
});

describe('validação do endereço', () => {
  it('aceita UF, cidade e logradouro válidos', () => {
    expect(validateAddress({ uf: 'mg', city: 'Belo Horizonte', street: 'Avenida Afonso Pena' })).toEqual({});
  });

  it('aponta cada campo inválido', () => {
    expect(validateAddress({ uf: 'S', city: 'BH', street: 'Av' })).toEqual({ uf: 'uf', city: 'city', street: 'street' });
  });

  it('remove os espaços das pontas antes de contar (melhoria sobre o app)', () => {
    expect(validateAddress({ uf: 'SP', city: '   ', street: ' ab ' })).toEqual({ city: 'city', street: 'street' });
    expect(normalizeAddress({ uf: ' sp ', city: ' São Paulo ', street: ' Rua X ' })).toEqual({
      uf: 'SP',
      city: 'São Paulo',
      street: 'Rua X',
    });
  });
});
