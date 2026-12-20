import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Daily, Refusal } from '../src/daily.ts';
import { Feed } from '../public/feed.js';

const DAY = 24 * 60 * 60_000, NOON = Date.UTC(2026, 11, 19, 7); // 12:00 in Kazakhstan

/** Plays `cards` cards with the bot and returns what the browser would send. */
function play(seed: number, cards: number, fail = 0) {
  const feed: any = new Feed(seed), logs: any[] = [];
  for (let i = 0; i < cards; i++) {
    const round: any = feed.next();
    while (!round.result) round.step(i < fail ? null : round.card.bot(round.game));
    feed.finish(round);
    logs.push(round.log);
  }
  return { logs, score: feed.score };
}
function setup() {
  const clock = { time: NOON }, daily = new Daily({ now: () => clock.time });
  return { clock, daily };
}

test('scores stay hidden until the day ends, then open in order', () => {
  const { clock, daily } = setup();
  const { seed } = daily.start('a', ' Аня ');
  assert.equal(daily.start('b', 'Бек').seed, seed, 'everyone gets the same cards');
  daily.start('c', 'Вера');
  const a = play(seed, 6), b = play(seed, 8, 1);
  clock.time += 10 * 60_000;
  assert.deepEqual(daily.seal('a', a.logs), { score: a.score });
  assert.deepEqual(daily.seal('b', b.logs), { score: b.score });
  assert.ok(b.score > a.score);

  const seen = daily.look('c') as any;
  assert.deepEqual([seen.playing, seen.sealed, seen.state, seen.score, seen.opened], [3, 2, 'started', null, []]);
  assert.deepEqual(seen.leaders, []);

  clock.time = NOON + 12 * 60 * 60_000 - 1;
  assert.deepEqual(daily.look('c').opened, []);
  clock.time++;
  assert.deepEqual(daily.look('a').opened, [
    { place: 1, name: 'Бек', score: b.score, me: false },
    { place: 2, name: 'Аня', score: a.score, me: true },
  ]);
  assert.deepEqual(daily.look('a').leaders, daily.look('a').opened, 'one feed so far');
  assert.equal(daily.look('a').state, 'new');
  assert.notEqual(daily.start('a', 'Аня').seed, seed, 'the next day has other cards');
});

test('one attempt a day, and only an honest run can be sealed', () => {
  const { clock, daily } = setup();
  assert.throws(() => daily.seal('a', []), Refusal, 'not started');
  assert.throws(() => daily.start('a', '  '), Refusal, 'no name');
  const { seed } = daily.start('a', 'Аня'), run = play(seed, 5);
  assert.throws(() => daily.start('a', 'Аня'), Refusal, 'second attempt');
  assert.throws(() => daily.seal('a', run.logs), Refusal, 'faster than the cards can be played');
  clock.time += 10 * 60_000;
  assert.throws(() => daily.seal('a', play(seed, 3, 3).logs), Refusal, 'three mistakes');
  for (const junk of [null, 'x', [], [1], [[[0, 'win']]], [[['0', 'tap']]], Array(1000).fill([])]) assert.throws(() => daily.seal('a', junk), Refusal);
  assert.deepEqual(daily.seal('a', run.logs), { score: 5 });
  assert.deepEqual(daily.seal('a', play(seed, 9).logs), { score: 5 }, 'a sealed score never changes');
});

test('a run cannot be sealed after its day', () => {
  const { clock, daily } = setup();
  const { seed } = daily.start('a', 'Аня');
  clock.time += DAY;
  assert.throws(() => daily.seal('a', play(seed, 5).logs), Refusal);
});
