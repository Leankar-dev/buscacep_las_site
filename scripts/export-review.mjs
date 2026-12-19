import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const today = new Date().toISOString().slice(0, 10);

const server = await createServer({
  root,
  configFile: false,
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true },
  resolve: { alias: { '@': `${root}src` } },
});

const escapeCell = (text) => String(text).replaceAll('|', '\\|').replaceAll('\n', ' ');

const flatten = (value, path = '') => {
  if (typeof value === 'string') return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((item, index) => flatten(item, `${path}[${index}]`));
  return Object.entries(value).flatMap(([key, child]) => flatten(child, path ? `${path}.${key}` : key));
};

const section = (title, rows) =>
  [`## ${title}`, '', '| Chave | Texto | Revisão (ok ou correção) |', '|---|---|---|', ...rows.map(([key, text]) => `| \`${key}\` | ${escapeCell(text)} | |`), ''].join('\n');

try {
  const { locales, localeMeta } = await server.ssrLoadModule('/src/i18n/config.ts');
  const { getDictionary } = await server.ssrLoadModule('/src/i18n/utils.ts');

  for (const locale of locales) {
    const dictionary = getDictionary(locale);
    const namespaces = Object.keys(dictionary).map((name) => section(name, flatten(dictionary[name], name)));
    const text = [
      `# Revisão de textos: ${localeMeta[locale].label}`,
      '',
      `> Gerado por \`npm run review\` em ${today}. Idioma \`${localeMeta[locale].lang}\`. Não edite este arquivo para mudar o site: devolva as correções e elas são aplicadas em \`src/i18n/${locale}.ts\`.`,
      '',
      'Marque **ok** ou escreva a correção na última coluna. Glossário e regras: `docs/I18N.md`.',
      '',
      ...namespaces,
    ].join('\n');

    await writeFile(`${root}docs/REVISAO_${locale}.md`, text);
    console.log(`docs/REVISAO_${locale}.md`);
  }
} finally {
  await server.close();
}
