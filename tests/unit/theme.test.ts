import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { nextThemeChoice, themeInitScript, themeStorageKey } from '../../src/lib/theme';
import { buildThemeCss, themes, tokenVariable } from '../../src/styles/tokens';

const runInitScript = (stored: string | null) => {
  const attributes: Record<string, string> = {};
  const classes: string[] = [];
  const metaContents: string[] = [];
  const meta = { setAttribute: (_: string, value: string) => metaContents.push(value) };
  const document = {
    documentElement: {
      classList: { add: (name: string) => classes.push(name) },
      setAttribute: (name: string, value: string) => (attributes[name] = value),
    },
    querySelectorAll: () => ({ forEach: (callback: (item: typeof meta) => void) => callback(meta) }),
  };
  const localStorage = { getItem: (key: string) => (key === themeStorageKey ? stored : null) };
  runInNewContext(themeInitScript, { document, localStorage });
  return { attributes, classes, metaContents };
};

describe('script de inicialização do tema', () => {
  it('marca a página como com JavaScript', () => {
    expect(runInitScript(null).classes).toEqual(['js']);
  });

  it('sem escolha salva, segue o sistema', () => {
    expect(runInitScript(null).attributes).toEqual({});
  });

  it('ignora valores inesperados', () => {
    expect(runInitScript('sepia').attributes).toEqual({});
  });

  it.each(['light', 'dark'] as const)('aplica a escolha %s e a cor da barra do navegador', (choice) => {
    const result = runInitScript(choice);
    expect(result.attributes['data-theme']).toBe(choice);
    expect(result.metaContents).toEqual([themes[choice].bg]);
  });

  it('não quebra quando o armazenamento é bloqueado', () => {
    expect(() =>
      runInNewContext(themeInitScript, {
        document: { documentElement: { classList: { add: () => undefined } } },
        localStorage: {
          getItem: () => {
            throw new Error('bloqueado');
          },
        },
      }),
    ).not.toThrow();
  });
});

describe('ciclo do botão de tema', () => {
  it('vai de automático a claro, escuro e volta', () => {
    expect(nextThemeChoice('auto')).toBe('light');
    expect(nextThemeChoice('light')).toBe('dark');
    expect(nextThemeChoice('dark')).toBe('auto');
  });
});

describe('CSS dos tokens', () => {
  const css = buildThemeCss();
  const automaticDark = css.match(/@media[^{]*\{[^{]*\{([^}]*)\}\}/)?.[1] ?? '';
  const manualDark = css.match(/data-theme='dark'\]\{([^}]*)\}/)?.[1] ?? '';

  it('declara o automático, o claro e o escuro', () => {
    expect(css).toContain(':root{color-scheme:light dark;');
    expect(css).toContain("@media (prefers-color-scheme:dark){:root:not([data-theme='light'])");
    expect(css).toContain(":root[data-theme='light']{color-scheme:light}");
    expect(css).toContain(":root[data-theme='dark']{color-scheme:dark;");
  });

  it.each(Object.entries(themes.dark))('o escuro declara %s no automático e no manual', (name, value) => {
    const declaration = `${tokenVariable(name)}:${value};`;
    expect(automaticDark).toContain(declaration);
    expect(manualDark).toContain(declaration);
  });

  it('os dois temas têm os mesmos tokens', () => {
    expect(Object.keys(themes.dark)).toEqual(Object.keys(themes.light));
  });
});
