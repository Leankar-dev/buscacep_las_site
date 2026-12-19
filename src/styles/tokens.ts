export const themes = {
  light: {
    bg: '#F3F6FC',
    surface: '#FFFFFF',
    sunken: '#E8EEF9',
    text: '#0F1B33',
    textSoft: '#43506B',
    link: '#2A56C6',
    primary: '#2A56C6',
    onPrimary: '#FFFFFF',
    primaryHover: '#1F4FB8',
    primaryEdge: '#2A56C6',
    accent: '#0B6B52',
    accentSurface: '#DDF5EC',
    warning: '#8A4B00',
    error: '#B3261E',
    border: '#6B7894',
    borderDecor: '#D5DDEC',
    focus: '#2A56C6',
    frame: '#0F1B33',
    shadow: '0 1px 2px rgb(15 27 51 / 0.08), 0 8px 24px rgb(15 27 51 / 0.08)',
    glow: 'transparent',
  },
  dark: {
    bg: '#0F1B33',
    surface: '#1C3563',
    sunken: '#15264A',
    text: '#FFFFFF',
    textSoft: '#C9D4EA',
    link: '#9DBEFF',
    primary: '#2A56C6',
    onPrimary: '#FFFFFF',
    primaryHover: '#1F4FB8',
    primaryEdge: '#9DBEFF',
    accent: '#7BEFC9',
    accentSurface: '#23476B',
    warning: '#FFB74D',
    error: '#FF9E94',
    border: '#7F93C0',
    borderDecor: '#2E4A80',
    focus: '#9DBEFF',
    frame: '#0A1326',
    shadow: 'none',
    glow: 'rgb(74 123 224 / 0.18)',
  },
} as const;

export const glow = { color: '#4A7BE0', alpha: 0.18 } as const;

export const glassOverGlow = '#365185';

export type ThemeName = keyof typeof themes;
export type TokenName = keyof (typeof themes)['light'];

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

export const tokenVariable = (name: string): string => `--tok-${kebab(name)}`;

const declarations = (theme: ThemeName) =>
  Object.entries(themes[theme])
    .map(([name, value]) => `${tokenVariable(name)}:${value};`)
    .join('');

export function buildThemeCss(): string {
  return [
    `:root{color-scheme:light dark;${declarations('light')}}`,
    `@media (prefers-color-scheme:dark){:root:not([data-theme='light']){${declarations('dark')}}}`,
    `:root[data-theme='light']{color-scheme:light}`,
    `:root[data-theme='dark']{color-scheme:dark;${declarations('dark')}}`,
  ].join('');
}
