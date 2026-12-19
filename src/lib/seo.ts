import { site } from '@/config/site';
import { videoScenes } from '@/config/video';
import { localeMeta, type Locale } from '@/i18n/config';
import { faqCategories } from '@/i18n/faq';
import { getDictionary, localizedPath, type Page } from '@/i18n/utils';

export type JsonLd = Record<string, unknown>;

export const ogImageSize = { width: 1200, height: 630 } as const;

export const ogImagePath = (locale: Locale) => `/og/${locale}.jpg`;

const absolute = (origin: string | URL, path: string) => new URL(path, origin).href;

const organization = {
  '@type': 'Organization',
  name: site.developer,
  url: site.developerUrl,
};

export function featureList(locale: Locale): string[] {
  const { byCep, byAddress, result } = getDictionary(locale).features;
  return [byCep, byAddress, result].map((item) => `${item.title}. ${item.text}`);
}

export function videoTranscript(locale: Locale): string {
  const t = getDictionary(locale);
  return videoScenes
    .map((scene, index) => [`${scene.time} ${t.video.scenes[index]}`, ...scene.onScreen].join(' | '))
    .join('\n');
}

function mobileApplication(locale: Locale, origin: string | URL, screenshots: string[]): JsonLd {
  const t = getDictionary(locale);
  return {
    '@type': 'MobileApplication',
    name: site.storeName,
    alternateName: site.name,
    description: t.meta.homeDescription,
    url: absolute(origin, localizedPath(locale, 'home')),
    inLanguage: localeMeta['pt-br'].lang,
    operatingSystem: 'Android',
    applicationCategory: 'UtilitiesApplication',
    softwareVersion: site.appVersion,
    softwareRequirements: t.requirements.rows[0].value,
    image: absolute(origin, '/icons/icon-512.png'),
    downloadUrl: site.playStoreUrl,
    installUrl: site.playStoreUrl,
    featureList: featureList(locale),
    screenshot: screenshots.map((url, index) => ({
      '@type': 'ImageObject',
      contentUrl: url,
      name: t.gallery.items[index].title,
      caption: t.gallery.items[index].alt,
    })),
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
    author: organization,
    publisher: organization,
  };
}

function videoObject(locale: Locale, origin: string | URL): JsonLd {
  const t = getDictionary(locale);
  return {
    '@type': 'VideoObject',
    name: t.video.title,
    description: t.video.intro,
    thumbnailUrl: absolute(origin, site.video.poster),
    contentUrl: absolute(origin, site.video.src),
    uploadDate: site.video.uploadDate,
    duration: site.video.duration,
    width: site.video.width,
    height: site.video.height,
    inLanguage: localeMeta['pt-br'].lang,
    transcript: videoTranscript(locale),
  };
}

function faqPage(locale: Locale): JsonLd {
  const t = getDictionary(locale);
  return {
    '@type': 'FAQPage',
    inLanguage: localeMeta[locale].lang,
    mainEntity: faqCategories
      .flatMap((category) => [...category.questions])
      .map((id) => ({
        '@type': 'Question',
        name: t.faq.questions[id].q,
        acceptedAnswer: { '@type': 'Answer', text: t.faq.questions[id].a },
      })),
  };
}

export function structuredData(
  locale: Locale,
  page: Page,
  origin: string | URL,
  screenshots: string[] = [],
): JsonLd | undefined {
  if (page === 'home') {
    return {
      '@context': 'https://schema.org',
      '@graph': [mobileApplication(locale, origin, screenshots), videoObject(locale, origin)],
    };
  }
  if (page === 'faq') return { '@context': 'https://schema.org', ...faqPage(locale) };
  return undefined;
}

export function serializeJsonLd(data: JsonLd): string {
  return JSON.stringify(data).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
}
