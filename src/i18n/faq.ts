export const faqCategories = [
  { id: 'install', questions: ['where', 'devices', 'free', 'account', 'language'] },
  { id: 'cep', questions: ['cepHow', 'cepNothing'] },
  { id: 'address', questions: ['addressHow', 'addressLimit', 'addressMany'] },
  { id: 'result', questions: ['resultWhat', 'resultCopy'] },
  { id: 'errors', questions: ['errorNotFound', 'errorConnection', 'errorInternet'] },
  { id: 'privacy', questions: ['privacyStores', 'privacyWhere', 'privacySite'] },
  { id: 'independence', questions: ['independenceTies', 'independenceData'] },
  { id: 'support', questions: ['supportReport', 'supportVersion'] },
] as const;

export type FaqCategoryId = (typeof faqCategories)[number]['id'];
export type FaqQuestionId = (typeof faqCategories)[number]['questions'][number];

export type FaqLink = 'policy' | 'sitePrivacy' | 'support';

export const faqLinks: Partial<Record<FaqQuestionId, FaqLink>> = {
  privacyWhere: 'policy',
  privacySite: 'sitePrivacy',
  supportReport: 'support',
};

export const homeFaq: readonly FaqQuestionId[] = ['free', 'independenceTies', 'privacyStores'];

export const supportFaq: readonly FaqQuestionId[] = ['errorNotFound', 'errorConnection', 'cepNothing'];

export const faqAnchor = (id: FaqQuestionId): string => `faq-${id}`;
