import assert from 'node:assert/strict';

import { apiDownload } from '../src/lib/api-client';

const originalFetch = globalThis.fetch;
const originalDocument = globalThis.document;
let clicks = 0;
let clickedUrl = '';
Object.assign(globalThis, {
  document: {
    createElement() {
      return {
        href: '',
        download: '',
        click() {
          clickedUrl = this.href;
          clicks++;
        },
        remove() {},
      };
    },
    body: { appendChild() {} },
  },
});
globalThis.fetch = async () =>
  Response.json({ message: 'Unauthorized' }, { status: 401 });
await assert.rejects(
  apiDownload('/api/studio/download?id=test'),
  /Unauthorized/
);
globalThis.fetch = async () =>
  Response.json({ message: 'Saving failed' }, { status: 503 });
await assert.rejects(
  apiDownload('/api/studio/download?id=test'),
  /Saving failed/
);
// The download preflight returns JSON. A blocked or pending task never
// gets handed to the browser, even if the HTTP transport itself succeeded.
globalThis.fetch = async () =>
  Response.json({ code: -1, message: 'Download unavailable' });
await assert.rejects(
  apiDownload('/api/studio/download?id=blocked'),
  /Download unavailable/
);
assert.equal(clicks, 0);
globalThis.fetch = async (url) => {
  assert.equal(url, '/api/studio/download?id=test&check=1');
  return Response.json({ code: 0, data: { ok: true } });
};
await apiDownload('/api/studio/download?id=test');
assert.equal(clicks, 1);
assert.equal(clickedUrl, '/api/studio/download?id=test');
globalThis.fetch = originalFetch;
globalThis.document = originalDocument;
console.log(
  'PASS: unavailable tasks never download. A successful preflight opens the original download URL.'
);
