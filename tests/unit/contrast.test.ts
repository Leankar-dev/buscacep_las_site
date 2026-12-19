import { describe, expect, it } from 'vitest';
import { glassOverGlow, glow, themes, type ThemeName } from '../../src/styles/tokens';

const channel = (value: number) => {
  const unit = value / 255;
  return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
};

const rgb = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map(channel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const ratio = (first: string, second: string) => {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
};

const mix = (base: string, over: string, amount: number) =>
  `#${rgb(base)
    .map((from, index) => Math.round(from * (1 - amount) + rgb(over)[index] * amount))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`;

const themeNames = Object.keys(themes) as ThemeName[];
const textTokens = ['text', 'textSoft', 'link', 'accent', 'warning', 'error'] as const;
const componentTokens = ['border', 'focus', 'primaryEdge'] as const;

const backgroundsOf = (name: ThemeName) => {
  const tokens = themes[name];
  const list: [string, string][] = [
    ['bg', tokens.bg],
    ['surface', tokens.surface],
    ['sunken', tokens.sunken],
  ];
  if (name === 'dark') list.push(['bg com brilho', mix(tokens.bg, glow.color, glow.alpha)]);
  return list;
};

describe.each(themeNames)('contraste no tema %s', (name) => {
  const tokens = themes[name];
  const backgrounds = backgroundsOf(name);

  it.each(backgrounds.flatMap(([bg, color]) => textTokens.map((token) => [token, bg, color] as const)))(
    'texto %s sobre %s tem pelo menos 4,5:1',
    (token, _, color) => {
      expect(ratio(tokens[token], color)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(backgrounds.flatMap(([bg, color]) => componentTokens.map((token) => [token, bg, color] as const)))(
    'componente %s sobre %s tem pelo menos 3:1',
    (token, _, color) => {
      expect(ratio(tokens[token], color)).toBeGreaterThanOrEqual(3);
    },
  );

  it('o texto do botão primário passa em repouso e com ponteiro, foco ou toque', () => {
    expect(ratio(tokens.onPrimary, tokens.primary)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(tokens.onPrimary, tokens.primaryHover)).toBeGreaterThanOrEqual(4.5);
  });

  it('o CEP da lista passa sobre o selo', () => {
    expect(ratio(tokens.accent, tokens.accentSurface)).toBeGreaterThanOrEqual(4.5);
  });

  it('o texto secundário das abas inativas passa sobre o trilho', () => {
    expect(ratio(tokens.textSoft, tokens.sunken)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('armadilha do vidro sobre o brilho', () => {
  it('reprova link, erro e contorno, por isso os cartões usam a superfície opaca', () => {
    const dark = themes.dark;
    expect(ratio(dark.link, glassOverGlow)).toBeLessThan(4.5);
    expect(ratio(dark.error, glassOverGlow)).toBeLessThan(4.5);
    expect(ratio(dark.border, glassOverGlow)).toBeLessThan(3);
    expect(dark.surface).not.toBe(glassOverGlow);
  });

  it('o azul de ação não serve de texto no escuro nem a menta no claro', () => {
    expect(ratio(themes.dark.primary, themes.dark.surface)).toBeLessThan(3);
    expect(ratio('#7BEFC9', themes.light.surface)).toBeLessThan(3);
    expect(themes.light.accent).not.toBe('#7BEFC9');
  });
});
