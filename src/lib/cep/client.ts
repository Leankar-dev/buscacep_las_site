import { parseAddress, type Address } from './format';
import { cepLength, digitsOnly, normalizeAddress, type AddressQuery } from './validation';

export const viaCepBaseUrl = 'https://viacep.com.br';
export const defaultTimeoutMs = 10_000;
export const viaCepListLimit = 50;

export type SearchErrorKind = 'offline' | 'timeout' | 'unavailable' | 'unexpected';

export type SearchResult =
  | { kind: 'found'; address: Address }
  | { kind: 'list'; addresses: Address[]; limitReached: boolean }
  | { kind: 'empty'; reason: 'cep' | 'address' }
  | { kind: 'error'; error: SearchErrorKind }
  | { kind: 'aborted' };

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

interface ClientOptions {
  fetch: Fetch;
  baseUrl?: string;
  timeoutMs?: number;
}

type Outcome = { ok: true; data: unknown } | { ok: false; result: SearchResult };

const isNotFoundFlag = (data: unknown) =>
  typeof data === 'object' &&
  data !== null &&
  !Array.isArray(data) &&
  String((data as Record<string, unknown>).erro) === 'true';

export function cepUrl(cep: string, baseUrl = viaCepBaseUrl): string {
  return `${baseUrl}/ws/${encodeURIComponent(digitsOnly(cep))}/json/`;
}

export function addressUrl(query: AddressQuery, baseUrl = viaCepBaseUrl): string {
  const { uf, city, street } = normalizeAddress(query);
  return `${baseUrl}/ws/${[uf, city, street].map(encodeURIComponent).join('/')}/json/`;
}

export function createViaCepClient({ fetch, baseUrl = viaCepBaseUrl, timeoutMs = defaultTimeoutMs }: ClientOptions) {
  async function request(url: string, signal?: AbortSignal): Promise<Outcome> {
    if (signal?.aborted) return { ok: false, result: { kind: 'aborted' } };

    const controller = new AbortController();
    let timedOut = false;
    const cancel = () => controller.abort();
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    signal?.addEventListener('abort', cancel, { once: true });

    try {
      const response = await fetch(url, { signal: controller.signal });
      if (response.status >= 500) return { ok: false, result: { kind: 'error', error: 'unavailable' } };
      if (!response.ok) return { ok: false, result: { kind: 'error', error: 'unexpected' } };
      return { ok: true, data: await response.json() };
    } catch (error) {
      if (timedOut) return { ok: false, result: { kind: 'error', error: 'timeout' } };
      if (controller.signal.aborted) return { ok: false, result: { kind: 'aborted' } };
      if (error instanceof TypeError) return { ok: false, result: { kind: 'error', error: 'offline' } };
      return { ok: false, result: { kind: 'error', error: 'unexpected' } };
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
  }

  async function byCep(cep: string, signal?: AbortSignal): Promise<SearchResult> {
    if (digitsOnly(cep).length !== cepLength) return { kind: 'error', error: 'unexpected' };
    const outcome = await request(cepUrl(cep, baseUrl), signal);
    if (!outcome.ok) return outcome.result;
    if (isNotFoundFlag(outcome.data)) return { kind: 'empty', reason: 'cep' };
    if (typeof outcome.data !== 'object' || outcome.data === null || Array.isArray(outcome.data)) {
      return { kind: 'error', error: 'unexpected' };
    }
    return { kind: 'found', address: parseAddress(outcome.data) };
  }

  async function byAddress(query: AddressQuery, signal?: AbortSignal): Promise<SearchResult> {
    const outcome = await request(addressUrl(query, baseUrl), signal);
    if (!outcome.ok) return outcome.result;
    if (isNotFoundFlag(outcome.data)) return { kind: 'empty', reason: 'address' };
    if (!Array.isArray(outcome.data)) return { kind: 'error', error: 'unexpected' };
    const addresses = outcome.data.map(parseAddress);
    if (addresses.length === 0) return { kind: 'empty', reason: 'address' };
    if (addresses.length === 1) return { kind: 'found', address: addresses[0] };
    return { kind: 'list', addresses, limitReached: addresses.length >= viaCepListLimit };
  }

  return { byCep, byAddress };
}

export type ViaCepClient = ReturnType<typeof createViaCepClient>;
