// Offline only. Use a disposable SQLite database and a fake credits endpoint.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { envConfigs } from '../src/config';
import { SEEAPI_DEFAULT_BASE_URL } from '../src/config/seeapi';

const dir = mkdtempSync(join(tmpdir(), 'test-seeapi-'));
const realFetch = globalThis.fetch;
envConfigs.database_provider = 'sqlite';
envConfigs.database_url = pathToFileURL(join(dir, 'config.db')).href;
envConfigs.database_auth_token = '';
process.env.CONFIG_ENCRYPTION_KEY = randomUUID();
const { db } = await import('../src/core/db');
const client = db().$client;
const {
  filterPublicConfigs,
  getAdminConfigs,
  getDbConfigs,
  prepareSeeApiChanges,
  saveConfigs,
} = await import('../src/modules/config/service');
const { runTest } = await import('../src/modules/config/settings-test');

try {
  await client.executeMultiple(`
    CREATE TABLE config (name TEXT UNIQUE NOT NULL, value TEXT);
    CREATE TRIGGER fail_save BEFORE INSERT ON config WHEN new.name = 'fail'
    BEGIN SELECT RAISE(ABORT, 'Simulated write failure'); END;
  `);
  const key = randomUUID();
  const changes = {
    seeapi_base_url: SEEAPI_DEFAULT_BASE_URL + '/v1/',
    seeapi_api_key: ' ' + key + ' ',
  };
  await assert.rejects(saveConfigs({ ...changes, fail: '1' }));
  assert.equal((await client.execute('SELECT * FROM config')).rows.length, 0);
  await saveConfigs(changes);
  const stored = await client.execute(
    "SELECT value FROM config WHERE name = 'seeapi_api_key'"
  );
  assert.match(stored.rows[0].value, /^enc:v1:/);
  const admin = await getAdminConfigs();
  assert.equal(admin.seeapi_base_url, SEEAPI_DEFAULT_BASE_URL);
  assert.equal(admin.seeapi_api_key, '••••••••' + key.slice(-4));
  const masked = { ...changes, seeapi_api_key: admin.seeapi_api_key };
  await saveConfigs(masked);
  const saved = await getDbConfigs();
  assert.equal(saved.seeapi_api_key, key);
  assert.deepEqual(filterPublicConfigs(saved, ['seeapi_api_key']), {});
  const other = 'https://example.invalid';
  await assert.rejects(saveConfigs({ seeapi_base_url: other }), /Base URL/);
  const legacy = { ...saved, seeapi_base_url: other };
  await assert.rejects(prepareSeeApiChanges(masked, legacy), /Re-enter/);
  assert.equal(
    (await prepareSeeApiChanges(changes, legacy)).seeapi_api_key,
    key
  );

  let calls = 0;
  globalThis.fetch = async (url, init) => {
    calls++;
    assert.equal(String(url), 'https://api.seeapi.com/v1/credits');
    assert.equal(init?.method, 'GET');
    assert.equal(init?.redirect, 'error');
    assert.equal(
      new Headers(init?.headers).get('authorization'),
      'Bearer ' + key
    );
    return calls === 1
      ? Response.json({ credits: 1 })
      : Response.json({ error: key }, { status: 401 });
  };
  assert.equal((await runTest('seeapi', {}, masked)).success, false);
  assert.equal(calls, 0);
  assert.equal((await runTest('seeapi', {}, saved)).success, true);
  const rejected = await runTest('seeapi', {}, saved);
  assert.equal(rejected.success, false);
  assert.match(rejected.message, /rejected/);
  assert.ok(!JSON.stringify(rejected).includes(key));
  assert.equal(calls, 2);
  console.log(
    'PASS: SeeAPI settings, rollback, masking and offline credits check.'
  );
} finally {
  globalThis.fetch = realFetch;
  client.close();
  rmSync(dir, { recursive: true, force: true });
}
