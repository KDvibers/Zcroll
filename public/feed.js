// The feed: which card comes next, and how one card is played. No DOM and no clock,
// so a server can replay a run from its seed and inputs and get the same score.
import { CARDS } from './cards/index.js';

export const TICKS = 60, LIVES = 3, MAX_LEVEL = 3;
export const TWISTS = ['fast', 'flip', 'dark'];

/** mulberry32: a small seeded random generator made of integer operations, equal in every browser. */
export function random(seed) {
  return () => {
    seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** One card being played. `result` is null, 'win' or 'lose'. */
export class Round {
  constructor({ card, seed, level, twist, seconds }) {
    Object.assign(this, { card, level, twist });
    this.limit = Math.round((seconds ?? card.seconds) * TICKS);
    this.tick = 0;
    this.result = null;
    this.log = [];
    this.game = card.rules({ random: random(seed), level, seconds: this.limit / TICKS });
  }
  get timeLeft() { return 1 - this.tick / this.limit; }

  /** Advance 1/60 s with an optional action such as 'left', 'tap' or 'pick:3'. */
  step(action = null) {
    if (this.result) return;
    if (action) this.log.push([this.tick, action]);
    this.tick++;
    this.result = this.game.step(action) ?? null;
    if (!this.result && this.tick >= this.limit) this.result = this.card.timeout ?? 'lose';
  }
}

export class Feed {
  constructor(seed, cards = CARDS) {
    this.rnd = random(seed);
    this.cards = cards;
    this.seen = new Map();
    this.recent = [];
    this.index = 0; this.score = 0; this.lives = LIVES;
    this.seconds = 0; // real time spent inside the cards
  }
  get over() { return this.lives === 0; }

  /** The same seed always gives the same cards. A card returns harder each time and never twice in a row. */
  next() {
    const ready = this.cards.filter(c => (c.from ?? 0) <= this.index), open = ready.length ? ready : this.cards;
    const gap = Math.min(4, open.length - 1), fresh = open.filter(c => !this.recent.slice(-gap || Infinity).includes(c));
    const card = (fresh.length ? fresh : open)[Math.floor(this.rnd() * (fresh.length || open.length))];
    const times = this.seen.get(card) ?? 0, level = Math.min(MAX_LEVEL, 1 + times);
    const allowed = card.twists ?? TWISTS, dice = this.rnd(), which = this.rnd();
    const twist = this.index >= 5 && dice < 0.4 && allowed.length ? allowed[Math.floor(which * allowed.length)] : null;
    this.seen.set(card, times + 1);
    this.recent.push(card);
    const pace = 1 + Math.min(0.5, this.index * 0.012) + (twist === 'fast' ? 0.35 : 0);
    const round = new Round({ card, seed: Math.floor(this.rnd() * 4294967296), level, twist });
    round.pace = pace; // how much faster than real time the card is played
    this.index++;
    return round;
  }
  finish(round) {
    this.seconds += round.tick / TICKS / round.pace;
    if (round.result === 'win') this.score++;
    else this.lives--;
  }
}

/** Replays a whole run. `logs` holds the inputs of every card; returns the feed as it really ends. */
export function replay(seed, logs, cards = CARDS) {
  const feed = new Feed(seed, cards);
  for (const log of logs) {
    if (feed.over) break;
    const round = feed.next(), inputs = [...log];
    while (!round.result) round.step(inputs.length && inputs[0][0] === round.tick ? inputs.shift()[1] : null);
    feed.finish(round);
  }
  return feed;
}
