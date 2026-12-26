// Only synthetic responses. Never use a real key or pass user files to a provider.
import assert from 'node:assert/strict';

import {
  checkContent,
  checkInputs,
  SafetyCheckError,
} from '../src/core/content-safety/seeapi';

const cfg = {
  seeapi_api_key: crypto.randomUUID(),
  seeapi_base_url: 'https://api.seeapi.com/v1/',
};
const base = 'https://api.seeapi.com/v1/inferences';
const image = 'https://media.example.test/image.png';
const video = 'https://media.example.test/clip.mp4';
const prompt = 'Show the sea at sunset.';
const realFetch = globalThis.fetch;
const log: { url: string; key: string | null; body: any; method: string }[] =
  [];
let mode = 'allow';
let queued: any;
const reject = (reason: string) => (e: unknown) =>
  e instanceof SafetyCheckError && e.reason === reason;
globalThis.fetch = async (url, init) => {
  const headers = new Headers(init?.headers);
  const body = init?.body ? JSON.parse(String(init.body)) : undefined;
  const key = headers.get('idempotency-key');
  log.push({ url: String(url), key, body, method: init?.method ?? '' });
  assert.equal(headers.get('Authorization'), 'Bearer ' + cfg.seeapi_api_key);
  assert.equal(init?.redirect, 'manual');
  assert.ok(init?.signal);
  if (!body) {
    assert.equal(String(url), base + '/task_demo');
    assert.equal(key, null);
    return Response.json(queued);
  }
  assert.equal(String(url), base);
  assert.equal(body.provider, 'seeapi');
  assert.match(key!, /^safety-[a-f0-9]{64}$/);
  const data: any = { flagged: mode === 'block' };
  if (body.endpoint === 'text-moderation') {
    assert.equal(body.model, 'text-nsfw-filter');
    assert.deepEqual(body.input.categories, [
      'sexual_explicit',
      'sexual_suggestive',
      'sexual_minors',
    ]);
    data.categories = Object.fromEntries(
      body.input.categories.map((name: string) => [
        name,
        { flagged: false, score: 0 },
      ])
    );
    if (mode === 'partial') delete data.categories.sexual_minors;
  } else if (body.endpoint === 'video-moderation') {
    assert.equal(body.model, 'video-nsfw-filter');
    assert.equal(body.input.num_frames, 32);
    assert.equal(body.input.return_frames, 'none');
    assert.equal(body.input.strict_special_care, true);
    data.output =
      mode === 'block'
        ? null
        : {
            scope: 'sampled_frames',
            nsfw_detected: false,
            sampling_complete: mode !== 'partial',
            checked_frames: 32,
            flagged_frame_count: 0,
            frames: Array.from({ length: 32 }, (_, i) => ({
              nsfw_detected: false,
              nsfw: [],
              special: mode === 'special' && i === 9 ? ['review'] : [],
            })),
          };
  } else {
    assert.equal(body.endpoint, 'image-moderation');
    assert.equal(body.input.strict_special_care, true);
    data.categories = {
      nsfw: [],
      special_care: mode === 'special' ? ['review'] : [],
    };
  }
  const info = {
    id: 'task_demo',
    model: body.model,
    provider: 'seeapi',
    endpoint: body.endpoint,
  };
  const done = { ...info, status: 'succeeded', result: { type: 'json', data } };
  if (mode === 'queued') {
    queued = done;
    return Response.json(
      { ...info, status: 'processing', result: null },
      { status: 202 }
    );
  }
  if (mode === 'redirect')
    return new Response(null, {
      status: 302,
      headers: { location: 'https://example.invalid' },
    });
  if (mode === 'outage') throw new Error('private diagnostics');
  if (mode === 'timeout') throw new DOMException('timed out', 'TimeoutError');
  if (mode === 'bad') return Response.json({ ...done, result: null });
  return Response.json(done);
};

try {
  await assert.rejects(checkInputs({}, 'new', prompt), reject('unavailable'));
  await assert.rejects(
    checkInputs(
      { ...cfg, seeapi_base_url: 'https://example.invalid' },
      'new',
      prompt
    ),
    reject('unavailable')
  );
  assert.equal(log.length, 0);
  mode = 'block';
  await assert.rejects(
    checkInputs(cfg, 'new', prompt, [image], video),
    reject('blocked')
  );
  assert.equal(log.length, 1);
  assert.equal(log[0].body.input.text, prompt);
  mode = 'allow';
  await checkInputs(
    cfg,
    'request2',
    prompt,
    [image, image, 'https://media.example.test/second.webp'],
    video
  );
  assert.deepEqual(
    log
      .slice(1)
      .map((x) => x.body.model)
      .sort(),
    ['nsfw-filter', 'nsfw-filter-2', 'text-nsfw-filter', 'video-nsfw-filter']
  );
  await checkInputs(cfg, 'request2', prompt);
  assert.equal(log[1].key, log.at(-1)!.key);
  await checkInputs(cfg, 'request2', prompt + ' Now at dawn.');
  assert.notEqual(log[1].key, log.at(-1)!.key);
  mode = 'queued';
  await checkContent(cfg, 'output', 'video', video);
  assert.equal(log.at(-1)?.method, 'GET');
  for (mode of ['outage', 'timeout', 'partial', 'redirect', 'bad']) {
    await assert.rejects(
      checkContent(cfg, 'check', 'video', video),
      reject('unavailable')
    );
    await assert.rejects(
      checkContent(cfg, 'check', 'text', prompt),
      reject('unavailable')
    );
  }
  for (mode of ['block', 'special']) {
    await assert.rejects(
      checkContent(cfg, 'check', 'image', image),
      reject('blocked')
    );
    await assert.rejects(
      checkContent(cfg, 'check', 'video', video),
      reject('blocked')
    );
  }
  console.log(
    'PASS: SeeAPI moderation, deduplication, asynchronous results, incomplete reports and safe failure handling.'
  );
} finally {
  globalThis.fetch = realFetch;
}
