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
  assert.equal(await status('/cards/tram.js'), 200);
  for (const path of ['/../package.json', '/%2e%2e/package.json', '/..%2fpackage.json', '/.secrets/testnet-wallets.json', '/nothing.js']) assert.equal(await status(path), 404, path);
});
