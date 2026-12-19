import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Daily } from '../src/daily.ts';
import { sealBatch } from '../src/sealer.ts';
import { readMemo, writeMemo } from '../src/zcash.ts';
import { Feed } from '../public/feed.js';

const FEED = { address: 'utest1x', key: 'uviewtest1x', height: 100 };

/** A game where `names` have sealed a score of 1. */
function setup(...names: string[]) {
  const clock = { time: Date.UTC(2026, 11, 19, 7) }, daily = new Daily({ now: () => clock.time });
  for (const name of names) {
    const { seed } = daily.start(name, name), feed: any = new Feed(seed), round: any = feed.next();
    while (!round.result) round.step(round.card.bot(round.game));
    clock.time += 60_000;
    daily.seal(name, [round.log]);
  }
  return { clock, daily };
}
const bank = (send: (...args: any[]) => Promise<string>, coins = 10n ** 8n) => ({ balance: async () => coins, feed: async () => FEED, send });

test('sealed results are written once, and the key appears only after the feed', async () => {
  const { clock, daily } = setup('a', 'b');
  daily.start('c', 'c'); // plays, has not sealed
  const sent: any[] = [], good = bank(async (_, address, runs) => { sent.push([address, runs.map((r: any) => [r.name, r.score])]); return 'tx1'; });
  assert.equal(daily.look('a').txid, null);
  assert.equal(await sealBatch(daily, good), 2);
  assert.equal(await sealBatch(daily, good), 0);
  assert.deepEqual(sent, [['utest1x', [['a', 1], ['b', 1]]]]);
  assert.equal(daily.look('a').txid, 'tx1');
  assert.equal(daily.look('a').proof, null);
  assert.ok(!JSON.stringify(daily.look('c')).includes(FEED.key));
  clock.time += 24 * 60 * 60_000;
  assert.deepEqual(daily.look('c').proof, { key: FEED.key, height: FEED.height });
});

test('a failed payment is tried again', async () => {
  const { daily } = setup('a');
  await assert.rejects(sealBatch(daily, bank(async () => { throw new Error('offline'); })));
  await assert.rejects(sealBatch(daily, bank(async () => 'tx', 0n)), /no testnet coins/);
  assert.equal(await sealBatch(daily, bank(async () => 'tx2')), 1);
});

test('memos', () => {
  const run = { id: 'abc', name: 'Я'.repeat(16), score: 400 };
  const memo = writeMemo(1797000000000, run);
  assert.ok(Buffer.byteLength(memo) <= 512, 'a Zcash memo holds 512 bytes');
  assert.deepEqual(readMemo(memo), { feed: 1797000000000, ...run });
  for (const junk of ['', 'hello', '{}', 'null', '{"game":"zcroll","score":"9"}']) assert.equal(readMemo(junk), null);
});
