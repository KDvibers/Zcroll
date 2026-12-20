import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/server.ts';

test('serves the game and nothing outside public/', async t => {
  const app = createApp().listen(0);
  t.after(() => app.close());
  const { port } = app.address() as AddressInfo;
  const status = (path: string) => new Promise(done => request({ port, path }, res => { res.resume(); done(res.statusCode); }).end());
  assert.equal(await status('/'), 200);
  assert.equal(await status('/cards/freeze.js'), 200);
  const post = (path: string, type = 'application/json', player: unknown = crypto.randomUUID()) =>
    fetch(`http://localhost:${port}${path}`, { method: 'POST', headers: { 'content-type': type }, body: JSON.stringify({ player }) }).then(r => r.status);
  assert.equal(await post('/api/look'), 200);
  assert.equal(await post('/api/start'), 400, 'no name');
  assert.equal(await post('/api/look', 'text/plain'), 400, 'a request another site could send');
  assert.equal(await post('/api/look', 'application/json', 1), 400, 'no player');
  assert.equal(await post('/api/toString'), 404);
  for (const path of ['/../package.json', '/%2e%2e/package.json', '/..%2fpackage.json', '/.secrets/testnet-wallets.json', '/nothing.js']) assert.equal(await status(path), 404, path);
});
