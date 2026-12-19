import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { expect, test } from '@playwright/test';
import { forbidden } from '../forbidden';

const dist = new URL('../../dist/', import.meta.url);

const htmlFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(path);
    return entry.name.endsWith('.html') ? [path] : [];
  });

const decode = (text: string) =>
  text
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');

export function readableText(html: string): string {
  const data = [...html.matchAll(/<script[^>]*type="application\/(?:ld\+)?json"[^>]*>([\s\S]*?)<\/script>/g)].map((match) =>
    match[1].replace(/\\u003c/g, '<'),
  );
  const attributes = [
    ...html.matchAll(/\s(?:alt|title|aria-label|placeholder|content|data-[\w-]*label[\w-]*)="([^"]*)"/g),
  ]
    .filter((match) => !/http-equiv/.test(html.slice(Math.max(0, match.index! - 120), match.index)))
    .map((match) => match[1]);
  const body = html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/g, ' ')
    .replace(/<[^>]+>/g, ' ');
  return decode([body, ...attributes, ...data].join('\n'));
}

test.skip(({ browserName }) => browserName !== 'chromium', 'leitura de arquivos, basta uma vez');

test('o build tem as 10 páginas esperadas', () => {
  const files = htmlFiles(dist.pathname.replace(/^\/([A-Za-z]:)/, '$1')).map((file) =>
    relative(dist.pathname.replace(/^\/([A-Za-z]:)/, '$1'), file).replaceAll('\\', '/'),
  );
  expect(files.sort()).toEqual(
    ['404.html', 'en/faq/index.html', 'en/index.html', 'en/support/index.html', 'es/faq/index.html', 'es/index.html', 'es/support/index.html', 'faq/index.html', 'index.html', 'support/index.html'].sort(),
  );
});

test('nenhuma frase proibida aparece no HTML publicado (texto, atributos, JSON-LD e textos da busca)', () => {
  const root = dist.pathname.replace(/^\/([A-Za-z]:)/, '$1');
  for (const file of htmlFiles(root)) {
    const text = readableText(readFileSync(file, 'utf8'));
    expect(text.length, file).toBeGreaterThan(200);
    for (const pattern of forbidden) {
      const match = text.match(pattern);
      expect(match?.[0], `${relative(root, file)}: ${pattern} em "${match ? text.slice(Math.max(0, match.index! - 40), match.index! + 40) : ''}"`).toBeUndefined();
    }
  }
});

test('o leitor de texto enxerga o que precisa', () => {
  const sample = readableText(
    '<p>a &amp; b</p><img alt="selo"><script>offline()</script><script type="application/ld+json">{"x":"\\u003cy"}</script><meta http-equiv="content-security-policy" content="gps">',
  );
  expect(sample).toContain('a & b');
  expect(sample).toContain('selo');
  expect(sample).toContain('<y');
  expect(sample).not.toContain('offline');
  expect(sample).not.toContain('gps');
});
