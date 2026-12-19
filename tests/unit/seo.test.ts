import { describe, expect, it } from 'vitest';
import { site } from '../../src/config/site';
import { videoScenes } from '../../src/config/video';
import { locales } from '../../src/i18n/config';
import { faqCategories } from '../../src/i18n/faq';
import { getDictionary } from '../../src/i18n/utils';
import { featureList, ogImagePath, ogImageSize, serializeJsonLd, structuredData, type JsonLd } from '../../src/lib/seo';
import { forbidden } from '../forbidden';

const origin = 'https://exemplo.test';
const unverifiable =
  /"(aggregateRating|ratingValue|ratingCount|review|interactionStatistic|userInteractionCount|numDownloads|award)"\s*:/i;

const graph = (locale: (typeof locales)[number], screenshots: string[] = []) =>
  (structuredData(locale, 'home', origin, screenshots) as { '@graph': JsonLd[] })['@graph'];

describe('dados estruturados da inicial', () => {
  for (const locale of locales) {
    const t = getDictionary(locale);

    it(`${locale}: app Android gratuito, utilitário, com o nome da loja e só dados verdadeiros`, () => {
      const app = graph(locale).find((node) => node['@type'] === 'MobileApplication')!;
      expect(app.name).toBe('BuscaCep_Las');
      expect(app.alternateName).toBe('BuscaCep');
      expect(app.operatingSystem).toBe('Android');
      expect(app.applicationCategory).toBe('UtilitiesApplication');
      expect(app.inLanguage).toBe('pt-BR');
      expect(app.softwareVersion).toBe(site.appVersion);
      expect(app.softwareRequirements).toBe(t.requirements.rows[0].value);
      expect(app.softwareRequirements).toContain('7.0');
      expect(app.description).toBe(t.meta.homeDescription);
      expect(app.installUrl).toBe(site.playStoreUrl);
      expect(app.offers).toEqual({ '@type': 'Offer', price: '0', priceCurrency: 'BRL' });
      expect(app.url).toBe(`${origin}${locale === 'pt-br' ? '/' : `/${locale}/`}`);
      expect(JSON.stringify(graph(locale))).not.toMatch(unverifiable);
    });

    it(`${locale}: os recursos são os três blocos visíveis da página`, () => {
      const app = graph(locale).find((node) => node['@type'] === 'MobileApplication')!;
      const { byCep, byAddress, result } = t.features;
      expect(app.featureList).toEqual(featureList(locale));
      expect(app.featureList).toEqual([byCep, byAddress, result].map((item) => `${item.title}. ${item.text}`));
    });

    it(`${locale}: uma captura por item da galeria, com legenda e texto alternativo`, () => {
      const urls = t.gallery.items.map((_, index) => `${origin}/_astro/tela-${index}.webp`);
      const app = graph(locale, urls).find((node) => node['@type'] === 'MobileApplication')!;
      expect(app.screenshot).toEqual(
        t.gallery.items.map((item, index) => ({
          '@type': 'ImageObject',
          contentUrl: urls[index],
          name: item.title,
          caption: item.alt,
        })),
      );
    });

    it(`${locale}: vídeo com capa, arquivo, data, duração e a transcrição da página`, () => {
      const video = graph(locale).find((node) => node['@type'] === 'VideoObject')!;
      expect(video.name).toBe(t.video.title);
      expect(video.description).toBe(t.video.intro);
      expect(video.thumbnailUrl).toBe(`${origin}${site.video.poster}`);
      expect(video.contentUrl).toBe(`${origin}${site.video.src}`);
      expect(video.uploadDate).toBe(site.video.uploadDate);
      expect(video.duration).toBe(site.video.duration);
      for (const [index, scene] of videoScenes.entries()) {
        expect(video.transcript).toContain(t.video.scenes[index]);
        for (const text of scene.onScreen) expect(video.transcript).toContain(text);
      }
    });

    it(`${locale}: nenhuma frase proibida nos dados estruturados`, () => {
      const texts = [JSON.stringify(graph(locale)), JSON.stringify(structuredData(locale, 'faq', origin))];
      for (const text of texts) for (const pattern of forbidden) expect(text).not.toMatch(pattern);
    });
  }
});

describe('dados estruturados da FAQ', () => {
  for (const locale of locales) {
    it(`${locale}: uma pergunta por item, com a resposta da página`, () => {
      const data = structuredData(locale, 'faq', origin) as { '@type': string; inLanguage: string; mainEntity: JsonLd[] };
      const t = getDictionary(locale);
      const ids = faqCategories.flatMap((category) => [...category.questions]);
      expect(data['@type']).toBe('FAQPage');
      expect(data.mainEntity).toHaveLength(ids.length);
      ids.forEach((id, index) => {
        expect(data.mainEntity[index].name).toBe(t.faq.questions[id].q);
        expect(data.mainEntity[index].acceptedAnswer).toEqual({ '@type': 'Answer', text: t.faq.questions[id].a });
      });
    });
  }

  it('o suporte não tem dados estruturados', () => {
    expect(structuredData('pt-br', 'support', origin)).toBeUndefined();
  });
});

describe('serialização', () => {
  it('não deixa um texto fechar o bloco <script>', () => {
    const text = serializeJsonLd({ name: '</script><script>alert(1)</script>' });
    expect(text).not.toContain('<');
    expect(JSON.parse(text)).toEqual({ name: '</script><script>alert(1)</script>' });
  });
});

describe('imagem de compartilhamento', () => {
  it('tem um caminho por idioma e o tamanho recomendado', () => {
    expect(locales.map(ogImagePath)).toEqual(['/og/pt-br.jpg', '/og/en.jpg', '/og/es.jpg']);
    expect(ogImageSize).toEqual({ width: 1200, height: 630 });
  });
});
