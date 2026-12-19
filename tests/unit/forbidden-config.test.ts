import { describe, expect, it } from 'vitest';
import { site } from '../../src/config/site';
import { videoScenes } from '../../src/config/video';
import { entries } from '../entries';
import { forbidden } from '../forbidden';

describe('textos fora dos dicionários', () => {
  it('o texto na tela do vídeo não usa frases proibidas', () => {
    for (const [key, text] of entries(videoScenes)) {
      for (const pattern of forbidden) expect(text, `${key}: ${pattern}`).not.toMatch(pattern);
    }
  });

  it('os dados do site não usam frases proibidas', () => {
    for (const [key, text] of entries(site)) {
      for (const pattern of forbidden) expect(text, `${key}: ${pattern}`).not.toMatch(pattern);
    }
  });
});
