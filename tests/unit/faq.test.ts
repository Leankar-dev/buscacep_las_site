import { describe, expect, it } from 'vitest';
import { locales } from '../../src/i18n/config';
import { faqCategories, homeFaq, supportFaq } from '../../src/i18n/faq';
import { getDictionary } from '../../src/i18n/utils';

const questionIds = faqCategories.flatMap((category) => [...category.questions]);

describe('perguntas frequentes', () => {
  it('não repete pergunta entre categorias', () => {
    expect(new Set(questionIds).size).toBe(questionIds.length);
  });

  it('as perguntas da inicial e do suporte existem na FAQ', () => {
    for (const id of [...homeFaq, ...supportFaq]) expect(questionIds).toContain(id);
  });

  it.each(locales)('%s tem texto para cada categoria e pergunta, sem sobras', (locale) => {
    const t = getDictionary(locale).faq;
    expect(Object.keys(t.categories).sort()).toEqual(faqCategories.map((category) => category.id).sort());
    expect(Object.keys(t.questions).sort()).toEqual([...questionIds].sort());
  });
});
