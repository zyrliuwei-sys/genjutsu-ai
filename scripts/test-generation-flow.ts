import assert from 'node:assert/strict';

import { envConfigs } from '../src/config/index';

// No .env loading, no remote database, no provider calls.
envConfigs.database_provider = 'sqlite';
envConfigs.database_url = 'file::memory:';
envConfigs.database_auth_token = '';
const { db } = await import('../src/core/db/index');
const database = db();
const client = database.$client;
await client.executeMultiple(`
CREATE TABLE ai_task (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, media_type TEXT NOT NULL, provider TEXT NOT NULL, model TEXT NOT NULL, prompt TEXT NOT NULL, options TEXT, status TEXT NOT NULL, created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER, task_id TEXT, task_info TEXT, task_result TEXT, cost_credits INTEGER NOT NULL DEFAULT 0, scene TEXT NOT NULL DEFAULT '', credit_id TEXT);
CREATE TABLE credit (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, user_email TEXT, order_no TEXT, subscription_no TEXT, transaction_no TEXT NOT NULL UNIQUE, transaction_type TEXT NOT NULL, transaction_scene TEXT, credits INTEGER NOT NULL, remaining_credits INTEGER NOT NULL DEFAULT 0, description TEXT, expires_at INTEGER, status TEXT NOT NULL, created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER, consumed_detail TEXT, metadata TEXT);
`);
let failNextBatch = false;
let changeGrantBeforeBatch = false;
(globalThis as any).__CF_ENV__ = {
  DB: {
    prepare(sql: string) {
      return {
        bind(...args: unknown[]) {
          return { sql, args };
        },
      };
    },
    async batch(statements: any[]) {
      if (failNextBatch) {
        failNextBatch = false;
        throw new Error('simulated database outage');
      }
      if (changeGrantBeforeBatch) {
        changeGrantBeforeBatch = false;
        await client.execute(
          "UPDATE credit SET remaining_credits = 900 WHERE id = 'grant-race'"
        );
      }
      return client.batch(statements, 'write');
    },
  },
};
envConfigs.database_provider = 'd1';
const {
  createTaskOnce,
  updateTask,
  retryFailedRefund,
  findTask,
  AITaskStatus,
} = await import('../src/modules/ai-tasks/service');
const { getBalance } = await import('../src/modules/credits/service');
const { generationTaskId, validGenerationRequestId } =
  await import('../src/lib/generation-request');
const { getDownload } = await import('../src/modules/media-download/service');

async function grant(userId: string, id: string) {
  await client.execute({
    sql: "INSERT INTO credit (id,user_id,transaction_no,transaction_type,credits,remaining_credits,status) VALUES (?, ?, ?, 'grant', 2000, 2000, 'active')",
    args: [id, userId, id],
  });
}
const requestId = crypto.randomUUID();
assert(validGenerationRequestId(requestId));
assert(!validGenerationRequestId('../bad'));
assert.notEqual(
  await generationTaskId('a', requestId),
  await generationTaskId('b', requestId)
);
await grant('user', 'grant');
const params = {
  id: await generationTaskId('user', requestId),
  userId: 'user',
  mediaType: 'video',
  provider: 'evolink',
  model: 'genjutsu',
  prompt: 'test',
  costCredits: 620,
};
const first = await createTaskOnce(params);
const retry = await createTaskOnce(params);
assert.equal(first.created, true);
assert.equal(retry.created, false);
assert.equal(first.task.id, retry.task.id);
assert.equal(await getBalance('user'), 1380);
const consumed = await client.execute(
  "SELECT COUNT(*) AS n FROM credit WHERE transaction_type = 'consume'"
);
assert.equal(consumed.rows[0].n, 1);
const concurrentId = await generationTaskId('concurrent', crypto.randomUUID());
await grant('concurrent', 'grant-concurrent');
const concurrent = await Promise.all([
  createTaskOnce({ ...params, userId: 'concurrent', id: concurrentId }),
  createTaskOnce({ ...params, userId: 'concurrent', id: concurrentId }),
]);
assert.equal(concurrent.filter((c) => c.created).length, 1);
assert.equal(await getBalance('concurrent'), 1380);

failNextBatch = true;
await assert.rejects(
  updateTask({ taskId: params.id, status: AITaskStatus.FAILED }),
  /simulated database outage/
);
assert.equal((await findTask(params.id)).status, AITaskStatus.FAILED);
assert.equal(await getBalance('user'), 1380);
await retryFailedRefund(params.id);
await retryFailedRefund(params.id);
assert.equal(await getBalance('user'), 2000);
await updateTask({ taskId: params.id, status: AITaskStatus.PROCESSING });
assert.equal((await findTask(params.id)).status, AITaskStatus.FAILED);

await grant('race', 'grant-race');
changeGrantBeforeBatch = true;
const raceId = await generationTaskId('race', crypto.randomUUID());
await assert.rejects(createTaskOnce({ ...params, id: raceId, userId: 'race' }));
assert.equal(await findTask(raceId), undefined);
assert.equal(await getBalance('race'), 900);
const raceConsume = await client.execute(
  "SELECT COUNT(*) AS n FROM credit WHERE user_id = 'race' AND transaction_type = 'consume'"
);
assert.equal(raceConsume.rows[0].n, 0);

const free = await createTaskOnce({ ...params, id: 'success', costCredits: 0 });
await updateTask({
  taskId: free.task.id,
  status: AITaskStatus.SUCCESS,
  taskResult: { video: { url: 'https://media.example.com/studio/test.mp4' } },
});
await updateTask({ taskId: free.task.id, status: AITaskStatus.FAILED });
assert.equal((await findTask(free.task.id)).status, AITaskStatus.SUCCESS);
await assert.rejects(
  getDownload('other-user', 'success', 'https://media.example.com'),
  /Download unavailable/
);
await assert.rejects(
  getDownload('user', 'success', 'https://wrong.example.com'),
  /Download unavailable/
);
const originalFetch = globalThis.fetch;
globalThis.fetch = async (_input, init) => {
  assert.equal(init?.redirect, 'manual');
  return new Response(new Uint8Array([1, 2, 3]));
};
const file = await getDownload('user', 'success', 'https://media.example.com');
assert.equal(file.filename, 'genjutsu-success.mp4');
assert.equal(file.type, 'video/mp4');
assert.equal((await new Response(file.body).arrayBuffer()).byteLength, 3);
globalThis.fetch = async () =>
  new Response(null, {
    status: 302,
    headers: { location: 'https://other.example.com' },
  });
await assert.rejects(
  getDownload('user', 'success', 'https://media.example.com'),
  /retrieve/
);
globalThis.fetch = originalFetch;

const { GENJUTSU_MODEL_ID } = await import('../src/config/genjutsu');
const { refreshTask } = await import('../src/routes/api/studio/-shared');
function videoReview() {
  return Response.json({
    id: 'review-1',
    provider: 'seeapi',
    model: 'video-nsfw-filter',
    endpoint: 'video-moderation',
    status: 'succeeded',
    result: {
      type: 'json',
      data: {
        flagged: false,
        output: {
          scope: 'sampled_frames',
          sampling_complete: true,
          checked_frames: 32,
          flagged_frame_count: 0,
          nsfw_detected: false,
          frames: Array.from({ length: 32 }, () => ({
            nsfw_detected: false,
            nsfw: [],
          })),
        },
      },
    },
  });
}
const stuck = await createTaskOnce({
  ...params,
  id: 'stuck',
  costCredits: 0,
  model: GENJUTSU_MODEL_ID,
});
await client.execute(
  "UPDATE ai_task SET task_id = 'provider-stuck', created_at = 1 WHERE id = 'stuck'"
);
let archiveAttempts = 0;
Object.assign(envConfigs, {
  r2_access_key: 'fake',
  r2_secret_key: 'fake',
  r2_bucket_name: 'fake',
  r2_account_id: 'fake',
  r2_domain: 'https://media.example.com',
});
globalThis.fetch = async (input) => {
  const url =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.href
        : input.url;
  if (url.includes('/v1/tasks/'))
    return Response.json({
      id: 'fake',
      status: url.endsWith('provider-stuck') ? 'processing' : 'completed',
      results: ['https://provider.example.com/result.mp4'],
    });
  if (url.startsWith('https://provider.example.com/'))
    return new Response(new Uint8Array([1, 2, 3]));
  if (url === 'https://api.seeapi.com/v1/inferences') return videoReview();
  if (url.includes('r2.cloudflarestorage.com')) {
    archiveAttempts++;
    return new Response(null, { status: archiveAttempts === 1 ? 400 : 200 });
  }
  throw new Error('Unexpected test network request');
};
assert.equal(
  (
    await refreshTask(await findTask(stuck.task.id), {
      evolink_api_key: 'fake',
    })
  ).status,
  'failed'
);
const archiveTask = await createTaskOnce({
  ...params,
  id: 'archive',
  costCredits: 0,
  model: GENJUTSU_MODEL_ID,
});
await client.execute({
  sql: "UPDATE ai_task SET task_id = 'provider-archive', created_at = ? WHERE id = 'archive'",
  args: [Date.now()],
});
const pendingArchive = await refreshTask(await findTask(archiveTask.task.id), {
  evolink_api_key: 'fake',
  seeapi_api_key: 'offline',
});
assert.equal(pendingArchive.status, 'success');
assert.equal(pendingArchive.archivePending, true);
await assert.rejects(
  getDownload('user', 'archive', envConfigs.r2_domain),
  /still being saved/
);
const saved = await refreshTask(await findTask('archive'), {
  evolink_api_key: 'fake',
});
assert.equal(saved.archivePending, false);
assert(saved.url?.startsWith('https://media.example.com/'));
// New normalized generations must not publish or charge for a wrong-ratio result.
const wrongRatio = await createTaskOnce({
  ...params,
  id: 'wrong-ratio',
  model: GENJUTSU_MODEL_ID,
  options: {
    aspect: '9:16',
    normalizedFrame: true,
    referenceName: 'Your video',
  },
});
await client.execute({
  sql: "UPDATE ai_task SET task_id = 'provider-wrong', created_at = ? WHERE id = 'wrong-ratio'",
  args: [Date.now()],
});
const { readFileSync } = await import('node:fs');
const landscapeBytes = readFileSync(
  'public/videos/effect-clips/runway-10s.mp4'
);
globalThis.fetch = async (input) => {
  const url = String(input);
  if (url.includes('/v1/tasks/'))
    return Response.json({
      id: 'provider-wrong',
      status: 'completed',
      results: ['https://provider.example.com/wrong.mp4'],
    });
  if (url.includes('provider.example.com')) return new Response(landscapeBytes);
  if (url === 'https://api.seeapi.com/v1/inferences') return videoReview();
  throw new Error('Wrong-ratio output must not be stored');
};
const balanceBeforeRefund = await getBalance('user');
const rejectedResult = await refreshTask(await findTask(wrongRatio.task.id), {
  evolink_api_key: 'fake',
  seeapi_api_key: 'offline',
});
assert.equal(rejectedResult.status, 'failed');
// Customers see a stable message; the raw cause stays on the task.
assert.equal(rejectedResult.error, 'Generation failed');
assert.match(
  (await findTask(wrongRatio.task.id)).taskResult!,
  /different video ratio/
);
assert.equal(await getBalance('user'), balanceBeforeRefund + 620);
await refreshTask(await findTask(wrongRatio.task.id), {
  evolink_api_key: 'fake',
});
assert.equal(await getBalance('user'), balanceBeforeRefund + 620);
// Retryable provider failures resubmit the same request; moderation fails.
const busyRun = await createTaskOnce({
  ...params,
  id: 'busy-run',
  model: GENJUTSU_MODEL_ID,
  options: {
    aspect: '16:9',
    normalizedFrame: true,
    referenceVideo: 'https://media.example.com/ref.mp4',
    leadImage: 'https://media.example.com/lead.jpg',
  },
});
await client.execute({
  sql: "UPDATE ai_task SET task_id = 'provider-busy-1', created_at = ? WHERE id = 'busy-run'",
  args: [Date.now()],
});
let busySubmits = 0;
let busyError = 'Service busy. Allocating resources, please retry later.';
globalThis.fetch = async (input, init) => {
  const url = String(input);
  if (url.includes('/v1/tasks/'))
    return Response.json({
      id: 'provider-busy',
      status: 'failed',
      error: { message: busyError },
    });
  if (url.includes('/v1/videos/generations') && init?.method === 'POST') {
    busySubmits++;
    return Response.json({ id: `provider-busy-${busySubmits + 1}` });
  }
  throw new Error(`Unexpected fetch ${url}`);
};
const balanceBeforeBusy = await getBalance('user');
for (let i = 1; i <= 3; i++) {
  const view = await refreshTask(await findTask(busyRun.task.id), {
    evolink_api_key: 'fake',
  });
  assert.notEqual(view.status, 'failed');
  assert.equal(busySubmits, i);
  assert.equal(
    (await findTask(busyRun.task.id)).taskId,
    `provider-busy-${i + 1}`
  );
}
// Retries are capped: the 4th failure fails the run and refunds it.
const busyFinal = await refreshTask(await findTask(busyRun.task.id), {
  evolink_api_key: 'fake',
});
assert.equal(busyFinal.status, 'failed');
assert.equal(busySubmits, 3);
assert.equal(await getBalance('user'), balanceBeforeBusy + 620);
const moderated = await createTaskOnce({
  ...params,
  id: 'moderated-run',
  model: GENJUTSU_MODEL_ID,
  options: {
    referenceVideo: 'https://media.example.com/ref.mp4',
    leadImage: 'https://media.example.com/lead.jpg',
  },
});
await client.execute({
  sql: "UPDATE ai_task SET task_id = 'provider-mod', created_at = ? WHERE id = 'moderated-run'",
  args: [Date.now()],
});
busyError = 'Content policy violation. Blocked by safety filters.';
busySubmits = 0;
const moderatedView = await refreshTask(await findTask(moderated.task.id), {
  evolink_api_key: 'fake',
});
assert.equal(moderatedView.status, 'failed');
assert.equal(busySubmits, 0);
// Provider success is provisional. Flagged output must never reach storage,
// history or downloads, or trigger a resubmit, even for paid video edits.
for (const kind of ['video', 'image'] as const) {
  for (const verdict of ['blocked', 'unavailable'] as const) {
    const id = 'review-' + kind + '-' + verdict;
    const before = await getBalance('user');
    await createTaskOnce({
      ...params,
      id,
      mediaType: kind,
      model: kind === 'video' ? GENJUTSU_MODEL_ID : 'gpt-image-2',
      options: {
        referenceVideo: 'https://media.example.com/ref.mp4',
        leadImage: 'https://media.example.com/lead.jpg',
      },
    });
    await client.execute({
      sql: "UPDATE ai_task SET task_id = 'provider-output', created_at = ? WHERE id = ?",
      args: [Date.now(), id],
    });
    let unexpected = 0;
    globalThis.fetch = async (input, init) => {
      const url = String(input);
      if (url.includes('/v1/tasks/'))
        return Response.json({
          status: 'completed',
          results: ['https://provider.example.com/unchecked'],
        });
      if (url === 'https://api.seeapi.com/v1/inferences') {
        const { model, endpoint } = JSON.parse(String(init?.body));
        if (verdict === 'unavailable')
          return new Response('private diagnostics', { status: 401 });
        return Response.json({
          id: 'scan',
          status: 'succeeded',
          provider: 'seeapi',
          model,
          endpoint,
          result: { type: 'json', data: { flagged: true, output: null } },
        });
      }
      unexpected++;
      throw new Error('No archiving or regeneration allowed');
    };
    const settings = { evolink_api_key: 'offline', seeapi_api_key: 'offline' };
    const held = await refreshTask(await findTask(id), settings);
    assert.equal(held.status, 'failed');
    assert.equal(held.url, null);
    assert.equal(
      held.error,
      verdict === 'blocked'
        ? 'Content policy violation'
        : 'Content safety check unavailable'
    );
    assert.doesNotMatch(
      (await findTask(id)).taskResult!,
      /unchecked|private diagnostics/
    );
    await assert.rejects(
      getDownload('user', id, envConfigs.r2_domain),
      /Download unavailable/
    );
    await refreshTask(await findTask(id), settings);
    assert.equal(unexpected, 0);
    assert.equal(await getBalance('user'), before);
  }
}
globalThis.fetch = originalFetch;
const { runD1HttpAtomicBatch } = await import('../src/core/db/d1-http');
process.env.CLOUDFLARE_ACCOUNT_ID = 'fake-account';
process.env.D1_DATABASE_ID = 'fake-database';
process.env.CLOUDFLARE_API_TOKEN = 'fake-test-token';
let httpRequests = 0;
globalThis.fetch = async (input, init) => {
  assert.equal(
    input,
    'https://api.cloudflare.com/client/v4/accounts/fake-account/d1/database/fake-database/query'
  );
  httpRequests++;
  assert.equal(JSON.parse(init?.body as string).batch.length, 2);
  return Response.json({
    success: true,
    result: [{ success: true }, { success: true }],
  });
};
await runD1HttpAtomicBatch([
  { sql: 'SELECT ?', params: [1] },
  { sql: 'SELECT ?', params: [2] },
]);
assert.equal(httpRequests, 1);
globalThis.fetch = originalFetch;
client.close();
console.log(
  'PASS: concurrent/durable dedupe, capped provider-failure resubmits, atomic D1 batch rollback, retryable/idempotent refunds, terminal-state guards, processing timeout, archive retry, owner-only download'
);
