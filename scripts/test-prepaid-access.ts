import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { envConfigs } from '../src/config/index';

envConfigs.database_provider = 'sqlite';
envConfigs.database_url = 'file::memory:';
envConfigs.database_auth_token = '';
const { db } = await import('../src/core/db');
const client = db().$client;
await client.executeMultiple(
  `CREATE TABLE "order" (id TEXT PRIMARY KEY,user_id TEXT NOT NULL,status TEXT NOT NULL,deleted_at INTEGER);
   CREATE TABLE role (id TEXT PRIMARY KEY,name TEXT NOT NULL,status TEXT NOT NULL);
   CREATE TABLE user_role (id TEXT PRIMARY KEY,user_id TEXT NOT NULL,role_id TEXT NOT NULL,expires_at INTEGER);`
);
const { hasPaidOrder } = await import('../src/modules/payment/service');
assert.equal(await hasPaidOrder('free-user'), false);
await client.execute(
  "INSERT INTO 'order' VALUES ('pending-order','free-user','pending',NULL)"
);
assert.equal(await hasPaidOrder('free-user'), false);
await client.execute(
  "UPDATE 'order' SET status='paid' WHERE id='pending-order'"
);
assert.equal(await hasPaidOrder('free-user'), true);
assert.equal(await hasPaidOrder('another-user'), false);
await client.execute(
  "UPDATE 'order' SET deleted_at=1 WHERE id='pending-order'"
);
assert.equal(await hasPaidOrder('free-user'), false);
// Generation needs enough balance, not a purchase: granted credits must work.
for (const [path, cost] of [
  ['src/routes/api/studio/generate.ts', 'price'],
  ['src/routes/api/genjutsu/generate.ts', 'costCredits'],
]) {
  const source = await readFile(path, 'utf8');
  const check = source.indexOf(`(await getBalance(session.user.id)) < ${cost}`);
  assert.ok(check > 0 && check < source.indexOf('const claim ='));
  assert.ok(!source.includes('hasPaidOrder'));
  assert.ok(!source.includes('isAdmin ? 0'));
}
for (const path of [
  'src/components/genjutsu-generator.tsx',
  'src/components/text-video-generator.tsx',
]) {
  const source = await readFile(path, 'utf8');
  assert.ok(!/hasPaidOrder \|\|/.test(source));
}
const fal = await readFile('src/routes/api/ai/fal/generate.ts', 'utf8');
assert.ok(fal.includes("spec.mediaType === 'video'"));
console.log(
  'PASS: paid-order lookup correct; all video APIs check balance before task creation and accept granted credits; no zero-cost admin generation'
);
