import { z } from 'zod';

import { normalizeSeeApiConfigs } from '@/config/seeapi';

type Configs = Record<string, string>;
type AssetKind = 'image' | 'video';
type Kind = 'text' | AssetKind;
const categories = ['sexual_explicit', 'sexual_suggestive', 'sexual_minors'];
const frameCount = 32;
const unavailable = 'Content safety check unavailable';
const blocked = 'Content policy violation';

export class SafetyCheckError extends Error {
  constructor(readonly reason: 'blocked' | 'unavailable' = 'unavailable') {
    super(reason === 'blocked' ? blocked : unavailable);
  }
}

// Validate the actual report, not just transport success or a missing flag.
const labels = z.array(z.string());
const textReport = z.object({
  categories: z.record(z.string(), z.object({ flagged: z.boolean() })),
});
const imageReport = z.object({
  categories: z.object({ nsfw: labels, special_care: labels }),
});
const videoReport = z.object({
  output: z.object({
    nsfw_detected: z.boolean(),
    scope: z.literal('sampled_frames'),
    sampling_complete: z.literal(true),
    checked_frames: z.number().int().positive(),
    flagged_frame_count: z.number().int().nonnegative(),
    frames: z.array(
      z.object({
        nsfw_detected: z.boolean(),
        nsfw: labels,
        special: labels.optional(),
      })
    ),
  }),
});
const inference = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,255}$/),
  model: z.string(),
  endpoint: z.string(),
  provider: z.literal('seeapi'),
  status: z.string(),
  result: z
    .object({
      type: z.literal('json'),
      data: z.object({ flagged: z.boolean() }).passthrough(),
    })
    .nullish(),
  error: z.unknown().optional(),
});

function checkReport(kind: Kind, data: { flagged: boolean }) {
  if (data.flagged) throw new SafetyCheckError('blocked');
  if (kind === 'text') {
    const report = textReport.parse(data);
    for (const name of categories) {
      if (!report.categories[name]) throw new SafetyCheckError();
      if (report.categories[name].flagged)
        throw new SafetyCheckError('blocked');
    }
  } else if (kind === 'image') {
    const { categories } = imageReport.parse(data);
    if (categories.nsfw.length || categories.special_care.length)
      throw new SafetyCheckError('blocked');
  } else {
    const { output } = videoReport.parse(data);
    if (output.checked_frames !== output.frames.length)
      throw new SafetyCheckError();
    if (
      output.nsfw_detected ||
      output.flagged_frame_count ||
      output.frames.some(
        (frame) =>
          frame.nsfw_detected || frame.nsfw.length || frame.special?.length
      )
    )
      throw new SafetyCheckError('blocked');
  }
}

function payload(kind: Kind, value: string) {
  if (!value || typeof value !== 'string') throw new SafetyCheckError();
  if (kind === 'text') {
    return {
      model: 'text-nsfw-filter',
      endpoint: 'text-moderation',
      input: { text: value, threshold: 0.3, categories },
    };
  }
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new SafetyCheckError();
  if (kind === 'video') {
    return {
      model: 'video-nsfw-filter',
      endpoint: 'video-moderation',
      input: {
        video_url: value,
        num_frames: frameCount,
        threshold_offset: 0.02,
        strict_special_care: true,
        return_frames: 'none',
      },
    };
  }
  // v2 only accepts JPEG/PNG. The original URL model handles WebP uploads.
  const webp = /\.webp$/i.test(url.pathname);
  return {
    model: webp ? 'nsfw-filter' : 'nsfw-filter-2',
    endpoint: 'image-moderation',
    input: {
      image_url: value,
      strict_special_care: true,
      ...(webp ? {} : { threshold: 0.5 }),
    },
  };
}

async function requestKey(scope: string, body: string) {
  // Repeat polls, retried submissions and concurrent tabs must never reuse
  // an approval for different content or pay twice for an identical check.
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify([scope, body]))
  );
  return (
    'safety-' +
    Array.from(new Uint8Array(bytes), (n) =>
      n.toString(16).padStart(2, '0')
    ).join('')
  );
}

export async function checkContent(
  configs: Configs,
  scope: string,
  kind: Kind,
  value: string
): Promise<void> {
  try {
    const { seeapi_base_url, seeapi_api_key } = normalizeSeeApiConfigs({
      seeapi_base_url: configs.seeapi_base_url ?? '',
      seeapi_api_key: configs.seeapi_api_key ?? '',
    });
    if (!seeapi_api_key || seeapi_api_key.startsWith('••••••••'))
      throw new SafetyCheckError();
    const params = payload(kind, value);
    const body = JSON.stringify({ ...params, provider: 'seeapi' });
    const key = await requestKey(scope, body);
    const base = seeapi_base_url + '/v1/inferences';
    const signal = AbortSignal.timeout(45000);
    let id: string | undefined;
    for (let attempt = 0; attempt < 18; attempt++) {
      const response = await fetch(id ? base + '/' + id : base, {
        method: id ? 'GET' : 'POST',
        headers: {
          Authorization: 'Bearer ' + seeapi_api_key,
          Accept: 'application/json',
          ...(id
            ? {}
            : { 'Content-Type': 'application/json', 'Idempotency-Key': key }),
        },
        redirect: 'manual',
        body: id ? undefined : body,
        signal,
      });
      if (!response.ok) {
        await response.body?.cancel();
        if (
          attempt < 2 &&
          (response.status === 429 || response.status >= 500)
        ) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
          continue;
        }
        throw new SafetyCheckError();
      }
      const result = inference.parse(await response.json());
      if (
        result.model !== params.model ||
        result.endpoint !== params.endpoint ||
        (id && result.id !== id) ||
        result.error
      )
        throw new SafetyCheckError();
      if (result.status === 'succeeded' && result.result) {
        return checkReport(kind, result.result.data);
      }
      if (!['processing', 'queued'].includes(result.status))
        throw new SafetyCheckError();
      id = result.id;
      const delay = Math.max(
        2,
        Number(response.headers.get('retry-after')) || 2
      );
      if (delay > 10) throw new SafetyCheckError();
      await new Promise((resolve) => setTimeout(resolve, delay * 1000));
    }
    throw new SafetyCheckError();
  } catch (error) {
    // Never include a prompt, signed media URL, credentials or provider body in an error.
    if (error instanceof SafetyCheckError) throw error;
    throw new SafetyCheckError();
  }
}

export async function checkInputs(
  configs: Configs,
  scope: string,
  prompt: string,
  images: string[] = [],
  video?: string
) {
  await checkContent(configs, scope + ':input', 'text', prompt);
  const unique = [...new Set(images)];
  // Bound concurrent requests even for a multi-reference admin edit.
  const checks = unique.map(
    (url) => () => checkContent(configs, scope + ':input', 'image', url)
  );
  if (video)
    checks.unshift(() =>
      checkContent(configs, scope + ':input', 'video', video)
    );
  for (let start = 0; start < checks.length; start += 3)
    await Promise.all(checks.slice(start, start + 3).map((check) => check()));
}

export async function checkOutput(
  configs: Configs,
  taskId: string,
  kind: AssetKind,
  url: string
) {
  return checkContent(configs, taskId + ':output', kind, url);
}
