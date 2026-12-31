export const TREND_HUB_PATH = '/genjutsu-trends';
export const SHERU_GUIDE_PATH = '/guides/who-started-sheru-bhai-trend';
export const SHERU_PAGE_PATH = '/sheru-bhai-ai';
export const TREND_HUB_URL = 'https://genjutsu-ai.org/genjutsu-trends';
export const TREND_HUB_LABEL = 'All trending AI video memes';
export const TREND_HUB_PARENT = {
  label: TREND_HUB_LABEL,
  href: TREND_HUB_PATH,
};

export function trendBreadcrumbSchema(
  name: string,
  url: string,
  homeUrl: string
) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: homeUrl },
      {
        '@type': 'ListItem',
        position: 2,
        name: TREND_HUB_LABEL,
        item: TREND_HUB_URL,
      },
      { '@type': 'ListItem', position: 3, name, item: url },
    ],
  };
}

/** Public trend destinations shared by the homepage and discovery links. */
export const TREND_PAGES = [
  {
    slug: 'hit-the-road-dude-ai',
    key: 'road',
    image: '/videos/hit-the-road-dude/dog.jpg',
  },
  {
    slug: 'dime-dime-baby-ai',
    key: 'dime',
    image: '/videos/dime-dime-baby/black-shirt.jpg',
  },
  { slug: 'flying-car-ai', key: 'flycar', image: '/videos/flying-car/car.jpg' },
  {
    slug: 'crazy-frog-ai',
    key: 'frog',
    image: '/videos/crazy-frog/neon-city.jpg',
  },
  {
    slug: 'pollo-ai-kissing',
    key: 'kiss',
    image: '/videos/pollo-kissing/spring-park.jpg',
  },
  {
    slug: 'dame-hombro-ai',
    key: 'hombro',
    image: '/videos/dame-hombro/crowd.jpg',
  },
  {
    slug: 'sheru-bhai-ai',
    key: 'sheru',
    image: '/videos/sheru/palace.jpg',
  },
] as const;

export type TrendSlug = (typeof TREND_PAGES)[number]['slug'];

/** Hand-picked adjacent music, reaction and photo-to-scene workflows. */
export const RELATED_TRENDS: Record<TrendSlug, readonly TrendSlug[]> = {
  'sheru-bhai-ai': ['hit-the-road-dude-ai', 'crazy-frog-ai', 'flying-car-ai'],
  'hit-the-road-dude-ai': [
    'sheru-bhai-ai',
    'dime-dime-baby-ai',
    'crazy-frog-ai',
    'dame-hombro-ai',
  ],
  'dime-dime-baby-ai': [
    'hit-the-road-dude-ai',
    'dame-hombro-ai',
    'pollo-ai-kissing',
    'crazy-frog-ai',
    'flying-car-ai',
  ],
  'flying-car-ai': ['sheru-bhai-ai', 'crazy-frog-ai', 'pollo-ai-kissing'],
  'crazy-frog-ai': [
    'sheru-bhai-ai',
    'hit-the-road-dude-ai',
    'flying-car-ai',
    'dime-dime-baby-ai',
  ],
  'pollo-ai-kissing': ['flying-car-ai', 'dame-hombro-ai', 'dime-dime-baby-ai'],
  'dame-hombro-ai': [
    'hit-the-road-dude-ai',
    'dime-dime-baby-ai',
    'pollo-ai-kissing',
  ],
};
