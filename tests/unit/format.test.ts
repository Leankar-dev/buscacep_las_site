import { describe, expect, it } from 'vitest';
import { cityWithUf, fullAddress, neighborhoodCity, parseAddress, stateWithUf } from '../../src/lib/cep/format';

const se = parseAddress({
  cep: '01001-000',
  logradouro: 'Praça da Sé',
  complemento: 'lado ímpar',
  bairro: 'Sé',
  localidade: 'São Paulo',
  uf: 'SP',
  estado: 'São Paulo',
  ddd: '11',
  ibge: '3550308',
});

describe('formato do endereço (igual a address_text.dart)', () => {
  it('monta o endereço completo em uma linha', () => {
    expect(fullAddress(se)).toBe('Praça da Sé, Sé, São Paulo - SP, 01001-000');
  });

  it('omite os campos vazios', () => {
    expect(fullAddress(parseAddress({ cep: '35590-000', localidade: 'Lagoa da Prata', uf: 'MG' }))).toBe(
      'Lagoa da Prata - MG, 35590-000',
    );
  });

  it('monta bairro, cidade e UF da lista', () => {
    expect(neighborhoodCity(se)).toBe('Sé - São Paulo/SP');
    expect(neighborhoodCity(parseAddress({ localidade: 'Belo Horizonte', uf: 'MG' }))).toBe('Belo Horizonte/MG');
  });

  it('monta cidade/UF e estado (UF)', () => {
    expect(cityWithUf(se)).toBe('São Paulo/SP');
    expect(stateWithUf(se)).toBe('São Paulo (SP)');
    expect(stateWithUf(parseAddress({ uf: 'SP' }))).toBe('');
  });
});

describe('leitura da resposta', () => {
  it('troca campos ausentes ou de tipo inesperado por texto vazio e ignora o resto', () => {
    const parsed = parseAddress({ cep: 123, logradouro: null, bairro: ['x'], extra: 'ignorado', ddd: '31' });
    expect(parsed.cep).toBe('');
    expect(parsed.logradouro).toBe('');
    expect(parsed.bairro).toBe('');
    expect(parsed.ddd).toBe('31');
    expect(parsed).not.toHaveProperty('extra');
  });

  it('aceita algo que nem é objeto', () => {
    expect(fullAddress(parseAddress('texto'))).toBe('');
    expect(fullAddress(parseAddress(null))).toBe('');
  });
});
