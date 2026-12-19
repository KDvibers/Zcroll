// Every card in the feed is checked here automatically: a new card needs no new test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS } from '../public/cards/index.js';
import { Feed, MAX_LEVEL, Round, TWISTS, replay } from '../public/feed.js';

const play = (round: any, driver = (r: any) => r.card.bot(r.game)) => {
  while (!round.result) round.step(driver(round));
  return round.result;
};

test('ids are unique', () => assert.equal(new Set(CARDS.map(c => c.id)).size, CARDS.length));

for (const card of CARDS) {
  test(`${card.id}: is described completely`, () => {
    for (const field of ['id', 'command', 'hint', 'zcash'] as const) assert.ok(card[field]?.length > 1, field);
    assert.ok(card.command.length <= 18, 'the command must be readable at a glance');
    assert.ok(card.zcash.length <= 90, 'the Zcash line must be short');
    assert.ok(['tap', 'swipe', 'hold', 'pick'].includes(card.controls));
    assert.ok(card.seconds >= 4 && card.seconds <= 12);
    assert.ok((card.twists ?? []).every((t: string) => TWISTS.includes(t)));
  });

  test(`${card.id}: its bot wins at least 98 of 100 rounds on every level`, () => {
    for (let level = 1; level <= MAX_LEVEL; level++) {
      let wins = 0;
      for (let seed = 0; seed < 100; seed++) if (play(new Round({ card, seed, level })) === 'win') wins++;
      assert.ok(wins >= 98, `level ${level}: ${wins} wins`);
    }
  });

  test(`${card.id}: doing nothing loses`, () => {
    for (let seed = 0; seed < 20; seed++) assert.equal(play(new Round({ card, seed, level: 1 }), () => null), 'lose');
  });
}

test('the same seed gives the same feed, and a replay gives the same score', () => {
  const run = (seed: number) => {
    const feed = new Feed(seed), logs: any[] = [], cards: string[] = [];
    while (!feed.over && feed.index < 40) {
      const round: any = feed.next();
      play(round, feed.index % 7 ? undefined : () => null); // fail some cards on purpose
      feed.finish(round);
      logs.push(round.log);
      cards.push(round.card.id);
    }
    return { score: feed.score, logs, cards };
  };
  for (let seed = 0; seed < 10; seed++) {
    const a = run(seed);
    assert.deepEqual(run(seed), a);
    assert.equal(replay(seed, a.logs).score, a.score);
    assert.ok(a.cards.every((id, i) => id !== a.cards[i - 1]), 'no card twice in a row');
  }
});
