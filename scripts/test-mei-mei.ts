import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import {
  buildGenjutsuPrompt,
  GENJUTSU_REFERENCES,
  genjutsuCredits,
} from '../src/config/genjutsu';
import { RELATED_TRENDS, TREND_PAGES } from '../src/config/trends';
import {
  meiMeiFaq,
  meiMeiMedia,
  meiMeiMeta,
} from '../src/content/snow-leopard-mei-mei';
import { referenceVideoPlan } from '../src/lib/reference-video-plan';
import { mp4Dimensions } from '../src/lib/video-dimensions';
import { mp4Duration } from '../src/lib/video-duration';
import { MAX_REFERENCE_VIDEO_BYTES } from '../src/lib/video-trim-plan';

const file = new URL(`../public${meiMeiMedia.clip}`, import.meta.url);
const media = new Uint8Array(await readFile(file));
const { width, height } = mp4Dimensions(media);
assert.deepEqual([width, height], [1280, 720]);
assert.ok(Math.abs(mp4Duration(media) - 10) < 0.05);
assert.ok(media.length < MAX_REFERENCE_VIDEO_BYTES);
assert.equal(referenceVideoPlan(width, height, '16:9').needsResize, false);
assert.equal(genjutsuCredits(mp4Duration(media)), 990);
const streams = JSON.parse(
  execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_streams', '-of', 'json', fileURLToPath(file)],
    { encoding: 'utf8' }
  )
).streams;
assert.equal(streams.length, 1, 'Prepared template is advertised as silent');
assert.equal(streams[0].codec_name, 'h264');
assert.equal(streams[0].pix_fmt, 'yuv420p');

for (const id of ['meimei-meadow', 'snow-leopard-mei-mei']) {
  const context = GENJUTSU_REFERENCES[id];
  assert.equal(context.subject, 'pet');
  assert.ok(context.direction.length <= 500, 'No truncated scene direction');
  for (const provider of ['fal', 'evolink'] as const) {
    const prompt = buildGenjutsuPrompt(
      context.direction,
      false,
      provider,
      context.subject
    );
    assert.match(prompt, /two front paws/);
    assert.match(prompt, /fur markings/);
    assert.ok(
      prompt.includes(provider === 'fal' ? '@Element1' : 'reference image 1')
    );
    assert.doesNotMatch(
      prompt,
      /skin tone|clothed human body|lion head|performer on the left/
    );
    assert.ok(prompt.length < 2000);
    if (id === 'meimei-meadow') assert.match(prompt, /falling pink petals/);
    else
      assert.doesNotMatch(
        prompt,
        /meadow|petals/,
        'Custom clips retain their own setting'
      );
  }
}
assert.ok(
  Object.values(RELATED_TRENDS).filter((links) =>
    links.includes('snow-leopard-mei-mei')
  ).length >= 3
);
assert.ok(RELATED_TRENDS['snow-leopard-mei-mei'].length >= 3);

if (process.env.SEO_TEST_ORIGIN) {
  const origin = process.env.SEO_TEST_ORIGIN;
  const get = async (path: string) => {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200, path);
    return response.text();
  };
  const html = await get('/snow-leopard-mei-mei');
  const body = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
  assert.ok(body.includes(`<title>${meiMeiMeta.title}</title>`));
  assert.equal((body.match(/<h1\b/g) || []).length, 1);
  assert.match(
    body,
    /rel="canonical" href="https:\/\/genjutsu-ai.org\/snow-leopard-mei-mei"/
  );
  assert.doesNotMatch(body, /hreflang=/i);
  for (const value of [
    'mei-studio',
    'upload-lead',
    'upload-video',
    'generate-button',
    'first-price',
    meiMeiMedia.clip,
    'data-testid="page-breadcrumbs"',
  ])
    assert.ok(body.includes(value), value);
  const schema = [
    ...html.matchAll(
      /<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g
    ),
  ].flatMap((m) => JSON.parse(m[1])['@graph'] || []);
  assert.equal(
    schema.find((s) => s['@type'] === 'FAQPage').mainEntity.length,
    meiMeiFaq.length
  );
  assert.equal(
    schema.find((s) => s['@type'] === 'BreadcrumbList').itemListElement.length,
    3
  );
  for (const slug of RELATED_TRENDS['snow-leopard-mei-mei'])
    assert.ok(body.includes(`href="/${slug}"`));
  for (const path of [
    '/',
    '/de',
    '/guides',
    '/genjutsu-trends',
    '/hit-the-road-dude-ai',
    '/sheru-bhai-ai',
    '/dame-hombro-ai',
  ])
    assert.ok((await get(path)).includes('href="/snow-leopard-mei-mei"'), path);
  const home = await get('/');
  const grid =
    home.match(
      /<section id="trending-ai-video-effects"[\s\S]*?<\/section>/
    )?.[0] || '';
  assert.equal(
    [...grid.matchAll(/<a href="([^"]+)"/g)].length,
    TREND_PAGES.length
  );
  assert.ok(grid.includes('href="/snow-leopard-mei-mei"'));
  assert.match(home, /<title>Genjutsu AI - AI Video Generator<\/title>/);
  const sitemap = await get('/sitemap.xml');
  const entries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].filter((m) =>
    m[1].includes('/snow-leopard-mei-mei')
  );
  assert.equal(entries.length, 1);
  assert.match(
    entries[0][1],
    /<loc>https:\/\/genjutsu-ai.org\/snow-leopard-mei-mei<\/loc>/
  );
  assert.doesNotMatch(entries[0][1], /hreflang/i);
  for (const path of [
    '/snow-leopard-mei-mei/',
    '/de/snow-leopard-mei-mei',
    '/fr/snow-leopard-mei-mei',
    '/es/snow-leopard-mei-mei',
    '/pt-br/snow-leopard-mei-mei/',
  ]) {
    const response = await fetch(origin + path, { redirect: 'manual' });
    assert.equal(response.status, 301, path);
    assert.equal(
      new URL(response.headers.get('location')!, origin).pathname,
      '/snow-leopard-mei-mei'
    );
  }
  assert.ok((await get('/robots.txt')).includes('Disallow: /*?*'));
}
console.log(
  'PASS Mei Mei: compatible silent media, pet prompts for both providers, paid pricing, related links' +
    (process.env.SEO_TEST_ORIGIN
      ? ', SSR generator, homepage card, breadcrumb, canonical and sitemap'
      : '')
);
