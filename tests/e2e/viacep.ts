import { readFileSync } from 'node:fs';
import type { Page, Route } from '@playwright/test';

export type Reply = { status?: number; body: unknown } | 'offline' | 'hang';

export const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`./fixtures/viacep/${name}.json`, import.meta.url), 'utf8'));

export const json = (body: unknown, status = 200): { status: number; body: unknown } => ({ status, body });

export async function fulfill(route: Route, reply: Exclude<Reply, 'offline' | 'hang'>) {
  await route.fulfill({
    status: reply.status ?? 200,
    contentType: 'application/json; charset=utf-8',
    headers: { 'access-control-allow-origin': '*' },
    body: typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body),
  });
}

export async function mockViaCep(page: Page, reply: (url: string) => Reply) {
  const calls: string[] = [];
  const pending: Route[] = [];
  await page.route(/^https?:\/\/(?!localhost)[^/]+\//, async (route) => {
    const url = route.request().url();
    if (!url.startsWith('https://viacep.com.br/')) return route.abort('blockedbyclient');
    calls.push(url);
    const answer = reply(url);
    if (answer === 'offline') return route.abort('internetdisconnected');
    if (answer === 'hang') {
      pending.push(route);
      return;
    }
    await fulfill(route, answer);
  });
  return { calls, pending };
}

export const byUrl = (map: Record<string, Reply>, fallback: Reply = json({ erro: 'true' })) => (url: string) => {
  const key = Object.keys(map).find((part) => url.includes(part));
  return key ? map[key] : fallback;
};

export async function mockClipboard(page: Page, mode: 'ok' | 'denied' = 'ok') {
  await page.addInitScript((denied) => {
    const target = window as unknown as { __copied: string[] };
    target.__copied = [];
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (text: string) => {
          if (denied) return Promise.reject(new DOMException('Negado', 'NotAllowedError'));
          target.__copied.push(text);
          return Promise.resolve();
        },
      },
    });
  }, mode === 'denied');
}

export const copied = (page: Page) => page.evaluate(() => (window as unknown as { __copied: string[] }).__copied);
