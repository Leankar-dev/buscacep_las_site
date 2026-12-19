import { themes } from '@/styles/tokens';

export const themeStorageKey = 'buscacep-theme';

export type ThemeChoice = 'auto' | 'light' | 'dark';

export const themeChoices: readonly ThemeChoice[] = ['auto', 'light', 'dark'];

export const themeInitScript = `(function(){try{var d=document.documentElement;d.classList.add('js');var c=localStorage.getItem('${themeStorageKey}');if(c==='light'||c==='dark'){d.setAttribute('data-theme',c);var b={light:'${themes.light.bg}',dark:'${themes.dark.bg}'}[c];document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.setAttribute('content',b)})}}catch(e){}})();`;

export function nextThemeChoice(choice: ThemeChoice): ThemeChoice {
  return themeChoices[(themeChoices.indexOf(choice) + 1) % themeChoices.length];
}

export function readThemeChoice(): ThemeChoice {
  try {
    const stored = localStorage.getItem(themeStorageKey);
    return stored === 'light' || stored === 'dark' ? stored : 'auto';
  } catch {
    return 'auto';
  }
}

export function applyThemeChoice(choice: ThemeChoice): void {
  const root = document.documentElement;
  const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
  if (choice === 'auto') {
    root.removeAttribute('data-theme');
    metas.forEach((meta) => meta.setAttribute('content', meta.dataset.autoContent ?? ''));
  } else {
    root.setAttribute('data-theme', choice);
    metas.forEach((meta) => meta.setAttribute('content', themes[choice].bg));
  }
  try {
    if (choice === 'auto') localStorage.removeItem(themeStorageKey);
    else localStorage.setItem(themeStorageKey, choice);
  } catch {
    return;
  }
}
