import { createFileRoute } from '@tanstack/react-router';

import { envConfigs } from '@/config';
import { trendBreadcrumbSchema } from '@/config/trends';
import { SnowLeopardMeiMei } from '@/blocks/snow-leopard-mei-mei';
import {
  MEI_MEI_PATH,
  meiMeiFaq,
  meiMeiMeta,
} from '@/content/snow-leopard-mei-mei';

const url = `${envConfigs.app_url}${MEI_MEI_PATH}`;

export const Route = createFileRoute('/snow-leopard-mei-mei')({
  head: () => ({
    meta: [
      { title: meiMeiMeta.title },
      { name: 'description', content: meiMeiMeta.description },
      { property: 'og:title', content: meiMeiMeta.title },
      { property: 'og:description', content: meiMeiMeta.description },
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: url },
      {
        property: 'og:image',
        content: `${envConfigs.app_url}/videos/snow-leopard-mei-mei/meadow.jpg`,
      },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [{ rel: 'canonical', href: url }],
    scripts: [
      {
        type: 'application/ld+json',
        children: JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebPage',
              name: meiMeiMeta.title,
              description: meiMeiMeta.description,
              url,
              inLanguage: 'en',
            },
            trendBreadcrumbSchema(
              'Snow Leopard Mei Mei',
              url,
              `${envConfigs.app_url}/`
            ),
            {
              '@type': 'FAQPage',
              mainEntity: meiMeiFaq.map(({ q, a }) => ({
                '@type': 'Question',
                name: q,
                acceptedAnswer: { '@type': 'Answer', text: a },
              })),
            },
          ],
        }).replace(/</g, '\\u003c'),
      },
    ],
  }),
  component: SnowLeopardMeiMei,
});
