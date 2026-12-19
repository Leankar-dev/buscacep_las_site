import { afterEach, describe, expect, it, vi } from 'vitest';
import { addressUrl, cepUrl, createViaCepClient } from '../../src/lib/cep/client';
import afonsoPena from '../e2e/fixtures/viacep/address-afonso-pena.json';
import limit from '../e2e/fixtures/viacep/address-limit.json';
import se from '../e2e/fixtures/viacep/cep-01001000.json';

type Call = { url: string; init?: RequestInit };

const respond = (body: unknown, status = 200) => {
  const calls: Call[] = [];
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const text = typeof body === 'string' ? body : JSON.stringify(body);
    return new Response(text, { status, headers: { 'content-type': 'application/json' } });
  });
  return { fetch, calls };
};

const hanging = () =>
  vi.fn(
    (_: string, init?: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      }),
  );

const failing = (error: unknown) =>
  vi.fn(async () => {
    throw error;
  });

const address = { uf: 'MG', city: 'Belo Horizonte', street: 'Avenida Afonso Pena' };

afterEach(() => {
  vi.useRealTimers();
});

describe('endereços da API', () => {
  it('monta a URL do CEP só com dígitos', () => {
    expect(cepUrl('01.001-000')).toBe('https://viacep.com.br/ws/01001000/json/');
  });

  it('codifica cada trecho da busca por endereço', () => {
    expect(addressUrl({ uf: ' mg ', city: ' Belo Horizonte ', street: 'Av. 1/2 & Cia' })).toBe(
      'https://viacep.com.br/ws/MG/Belo%20Horizonte/Av.%201%2F2%20%26%20Cia/json/',
    );
  });
});

describe('busca por CEP', () => {
  it('devolve o endereço encontrado', async () => {
    const { fetch, calls } = respond(se);
    const result = await createViaCepClient({ fetch }).byCep('01001-000');
    expect(result).toMatchObject({ kind: 'found', address: { cep: '01001-000', logradouro: 'Praça da Sé', ddd: '11' } });
    expect(calls[0].url).toBe('https://viacep.com.br/ws/01001000/json/');
  });

  it('faz um GET simples, sem cabeçalhos (sem preflight de CORS)', async () => {
    const { fetch, calls } = respond(se);
    await createViaCepClient({ fetch }).byCep('01001000');
    expect(calls[0].init?.method).toBeUndefined();
    expect(calls[0].init?.headers).toBeUndefined();
    expect(Object.keys(calls[0].init ?? {})).toEqual(['signal']);
  });

  it.each([{ erro: 'true' }, { erro: true }])('trata %o como CEP não encontrado', async (body) => {
    const { fetch } = respond(body);
    expect(await createViaCepClient({ fetch }).byCep('99999999')).toEqual({ kind: 'empty', reason: 'cep' });
  });

  it('não chama a API com menos de 8 dígitos', async () => {
    const { fetch } = respond(se);
    expect(await createViaCepClient({ fetch }).byCep('0100100')).toEqual({ kind: 'error', error: 'unexpected' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('aceita campos ausentes', async () => {
    const { fetch } = respond({ cep: '01001-000' });
    const result = await createViaCepClient({ fetch }).byCep('01001000');
    expect(result).toMatchObject({ kind: 'found', address: { cep: '01001-000', logradouro: '', bairro: '' } });
  });

  it('trata lista no lugar de objeto como erro inesperado', async () => {
    const { fetch } = respond([se]);
    expect(await createViaCepClient({ fetch }).byCep('01001000')).toEqual({ kind: 'error', error: 'unexpected' });
  });
});

describe('busca por endereço', () => {
  it('devolve a lista com o total', async () => {
    const { fetch } = respond(afonsoPena);
    const result = await createViaCepClient({ fetch }).byAddress(address);
    expect(result.kind).toBe('list');
    if (result.kind === 'list') {
      expect(result.addresses).toHaveLength(32);
      expect(result.limitReached).toBe(false);
    }
  });

  it('avisa quando chega ao limite de 50 do ViaCEP', async () => {
    const { fetch } = respond(limit);
    const result = await createViaCepClient({ fetch }).byAddress({ uf: 'SP', city: 'São Paulo', street: 'Rua' });
    expect(result).toMatchObject({ kind: 'list', limitReached: true });
  });

  it('com 1 item, mostra o cartão', async () => {
    const { fetch } = respond([se]);
    expect(await createViaCepClient({ fetch }).byAddress(address)).toMatchObject({ kind: 'found' });
  });

  it.each([[[]], [{ erro: true }]])('trata %o como nenhum endereço encontrado', async (body) => {
    const { fetch } = respond(body);
    expect(await createViaCepClient({ fetch }).byAddress(address)).toEqual({ kind: 'empty', reason: 'address' });
  });
});

describe('erros, na mesma classificação do app', () => {
  it.each([
    [400, 'unexpected'],
    [404, 'unexpected'],
    [500, 'unavailable'],
    [503, 'unavailable'],
  ])('status %i vira %s', async (status, error) => {
    const { fetch } = respond('<html>erro</html>', status);
    expect(await createViaCepClient({ fetch }).byCep('01001000')).toEqual({ kind: 'error', error });
  });

  it('falha de rede (TypeError) vira sem conexão', async () => {
    const fetch = failing(new TypeError('Failed to fetch'));
    expect(await createViaCepClient({ fetch }).byCep('01001000')).toEqual({ kind: 'error', error: 'offline' });
  });

  it('JSON inválido vira erro inesperado', async () => {
    const { fetch } = respond('{quebrado');
    expect(await createViaCepClient({ fetch }).byAddress(address)).toEqual({ kind: 'error', error: 'unexpected' });
  });

  it('desiste depois do limite de tempo', async () => {
    vi.useFakeTimers();
    const pending = createViaCepClient({ fetch: hanging() }).byCep('01001000');
    await vi.advanceTimersByTimeAsync(9_999);
    let settled = false;
    pending.then(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toEqual({ kind: 'error', error: 'timeout' });
  });

  it('cancelamento pela pessoa não vira erro', async () => {
    const controller = new AbortController();
    const pending = createViaCepClient({ fetch: hanging() }).byCep('01001000', controller.signal);
    controller.abort();
    expect(await pending).toEqual({ kind: 'aborted' });
  });

  it('não chama a API se já foi cancelada', async () => {
    const { fetch } = respond(se);
    const controller = new AbortController();
    controller.abort();
    expect(await createViaCepClient({ fetch }).byCep('01001000', controller.signal)).toEqual({ kind: 'aborted' });
    expect(fetch).not.toHaveBeenCalled();
  });
});
