// The feed of the day: the same cards for everyone, one attempt each.
// A player seals the score before losing all lives, and nobody sees any score until the day ends.
import { DatabaseSync } from 'node:sqlite';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { replay } from '../public/feed.js';

const MINUTE = 60_000, TIMEZONE = 5 * 60 * MINUTE; // a day ends at midnight in Kazakhstan
const MAX_CARDS = 400, MAX_INPUTS = 800;
const ACTION = /^(tap|press|release|left|right|up|down|pick:[\w-]{1,20})$/;

const ADDRESS = /^utest1[02-9ac-hj-np-z]{80,300}$/; // a testnet address with a shielded part

/** An error the player may see. */
export class Refusal extends Error {}

type Log = [number, string][];
type Run = { player: string; name: string; started: number; score: number | null; txid: string | null };
type Feed = { address: string; key: string; height: number };
export type Waiting = { id: string; name: string; score: number; player: string };

function isLog(log: unknown): log is Log {
  return Array.isArray(log) && log.length <= MAX_INPUTS && log.every(input =>
    Array.isArray(input) && Number.isInteger(input[0]) && typeof input[1] === 'string' && ACTION.test(input[1]));
}

export class Daily {
  #db: DatabaseSync;
  #secret: string;
  #length: number;
  #now: () => number;

  /** `minutes` is how long one feed lasts; a short one is handy for a demo. */
  constructor({ file = ':memory:', minutes = 24 * 60, now = Date.now } = {}) {
    if (!(minutes > 0)) throw new Error('A feed must last longer than zero minutes');
    this.#length = minutes * MINUTE;
    this.#now = now;
    this.#db = new DatabaseSync(file);
    this.#db.exec(`
      CREATE TABLE IF NOT EXISTS secret (value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS runs (
        ends INTEGER NOT NULL, player TEXT NOT NULL, name TEXT NOT NULL, started INTEGER NOT NULL, score INTEGER,
        txid TEXT, PRIMARY KEY (ends, player)
      );
      CREATE TABLE IF NOT EXISTS feeds (ends INTEGER PRIMARY KEY, address TEXT NOT NULL, key TEXT NOT NULL, height INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS prizes (ends INTEGER PRIMARY KEY, address TEXT NOT NULL, score INTEGER NOT NULL, txid TEXT);`);
    if (!this.#db.prepare("SELECT 1 FROM pragma_table_info('runs') WHERE name = 'txid'").get()) this.#db.exec('ALTER TABLE runs ADD COLUMN txid TEXT');
    const saved = this.#db.prepare('SELECT value FROM secret').get();
    this.#secret = String(saved?.value ?? randomBytes(32).toString('hex'));
    if (!saved) this.#db.prepare('INSERT INTO secret VALUES (?)').run(this.#secret);
  }

  /** A feed is identified by the moment it ends. */
  get #ends() {
    return (Math.floor((this.#now() + TIMEZONE) / this.#length) + 1) * this.#length - TIMEZONE;
  }
  #seed(ends: number) {
    return createHmac('sha256', this.#secret).update(String(ends)).digest().readUInt32BE();
  }
  #run(ends: number, player: string) {
    return this.#db.prepare('SELECT * FROM runs WHERE ends = ? AND player = ?').get(ends, player) as Run | undefined;
  }

  #proof(ends: number) {
    const { key, height } = this.feed(ends)!;
    return { key, height };
  }

  /** The last feed that has ended with sealed scores, and its winner. Of equal scores the earlier start wins. */
  #winner() {
    return this.#db.prepare(`
      SELECT ends, player, score FROM runs
      WHERE score IS NOT NULL AND ends = (SELECT max(ends) FROM runs WHERE ends < ? AND score IS NOT NULL)
      ORDER BY score DESC, started, player LIMIT 1`).get(this.#ends) as { ends: number; player: string; score: number } | undefined;
  }

  /** What a player may know now: counts of today, and the opened scores of the last finished feed. */
  look(player: string) {
    const ends = this.#ends, me = this.#run(ends, player);
    const counts = this.#db.prepare('SELECT count(*) AS playing, count(score) AS sealed FROM runs WHERE ends = ?').get(ends);
    const opened = this.#db.prepare(`
      SELECT ends, player, name, score, txid, rank() OVER (ORDER BY score DESC) AS place FROM runs
      WHERE score IS NOT NULL AND ends = (SELECT max(ends) FROM runs WHERE ends < ? AND score IS NOT NULL)
      ORDER BY place, name`).all(ends);
    // The best opened score of every player, over all feeds that have ended.
    const leaders = this.#db.prepare(`
      SELECT player, name, max(score) AS score, rank() OVER (ORDER BY max(score) DESC) AS place FROM runs
      WHERE score IS NOT NULL AND ends < ? GROUP BY player ORDER BY place, name`).all(ends);
    const rows = (runs: typeof opened) => runs.map(run => ({ place: run.place, name: run.name, score: run.score, me: run.player === player }))
      .filter((run, i) => i < 50 || run.me);
    const written = opened.some(run => run.txid), winner = this.#winner();
    const prize = winner && this.#db.prepare('SELECT txid FROM prizes WHERE ends = ?').get(winner.ends);
    return {
      left: ends - this.#now(),
      ...counts,
      state: !me ? 'new' : me.score === null ? 'started' : 'sealed',
      score: me?.score ?? null,
      txid: me?.txid ?? null,
      // The key is given only for a feed that has ended. It shows the results, it cannot spend.
      proof: written ? this.#proof(Number(opened[0].ends)) : null,
      opened: rows(opened),
      leaders: rows(leaders),
      // Only the winner sees the prize. Without a wallet there is none.
      prize: !written || winner?.player !== player ? null : !prize ? 'free' : prize.txid ? 'sent' : 'waiting',
    };
  }

  /** Uses up the only attempt of the day. The cards stay secret until this moment. */
  start(player: string, name: unknown) {
    const clean = typeof name === 'string' ? name.replace(/\p{C}/gu, '').trim().slice(0, 16) : '';
    if (!clean) throw new Refusal('Enter your name');
    const ends = this.#ends;
    const { changes } = this.#db.prepare('INSERT OR IGNORE INTO runs (ends, player, name, started) VALUES (?, ?, ?, ?)').run(ends, player, clean, this.#now());
    if (!changes) throw new Refusal('You have already played this feed');
    return { seed: this.#seed(ends) };
  }

  /** Plays the inputs again and keeps the score they really give. */
  seal(player: string, logs: unknown) {
    const ends = this.#ends, run = this.#run(ends, player);
    if (!run) throw new Refusal('This feed has already ended');
    if (run.score !== null) return { score: run.score }; // the first answer got lost on the way
    if (!Array.isArray(logs) || logs.length > MAX_CARDS || !logs.every(isLog)) throw new Refusal('This run did not pass the check');
    const feed = replay(this.#seed(ends), logs);
    const tooFast = this.#now() - run.started < feed.seconds * 900; // 10% of slack
    if (feed.over || !feed.score || tooFast) throw new Refusal('This run did not pass the check');
    this.#db.prepare('UPDATE runs SET score = ? WHERE ends = ? AND player = ?').run(feed.score, ends, player);
    return { score: feed.score };
  }

  /** The winner of the last feed says where to send the prize. Until it is sent, the address may be corrected. */
  claim(player: string, address: unknown) {
    const winner = this.#winner();
    if (winner?.player !== player) throw new Refusal('The prize is for the winner of the last feed');
    const clean = typeof address === 'string' ? address.trim() : '';
    if (!ADDRESS.test(clean)) throw new Refusal('Enter a Zcash testnet address, it starts with utest1');
    this.#db.prepare(`
      INSERT INTO prizes (ends, address, score) VALUES (?, ?, ?)
      ON CONFLICT (ends) DO UPDATE SET address = excluded.address WHERE txid IS NULL`).run(winner.ends, clean, winner.score);
    return {};
  }

  // ---- For the sealer, which writes results to Zcash

  /** The oldest feed with results that are not in Zcash yet. */
  waiting(limit: number) {
    const runs = this.#db.prepare(`
      SELECT ends, player, name, score FROM runs
      WHERE score IS NOT NULL AND txid IS NULL AND ends = (SELECT min(ends) FROM runs WHERE score IS NOT NULL AND txid IS NULL)
      LIMIT ?`).all(limit) as (Waiting & { ends: number })[];
    // The id in a memo does not give away the player's own id, which works like a password.
    const id = (player: string) => createHash('sha256').update(`zcroll ${runs[0].ends} ${player}`).digest('hex').slice(0, 12);
    return { ends: runs[0]?.ends ?? 0, runs: runs.map(({ player, name, score }) => ({ id: id(player), player, name, score })) };
  }
  /** Prizes that were claimed and not sent yet. */
  unpaid() {
    return this.#db.prepare('SELECT ends, address, score FROM prizes WHERE txid IS NULL ORDER BY ends').all() as { ends: number; address: string; score: number }[];
  }
  paid(ends: number, txid: string) {
    this.#db.prepare('UPDATE prizes SET txid = ? WHERE ends = ?').run(txid, ends);
  }
  feed(ends: number) {
    return this.#db.prepare('SELECT address, key, height FROM feeds WHERE ends = ?').get(ends) as Feed | undefined;
  }
  saveFeed(ends: number, feed: Feed) {
    this.#db.prepare('INSERT INTO feeds VALUES (?, ?, ?, ?)').run(ends, feed.address, feed.key, feed.height);
    return feed;
  }
  written(ends: number, runs: Waiting[], txid: string) {
    for (const { player } of runs) this.#db.prepare('UPDATE runs SET txid = ? WHERE ends = ? AND player = ?').run(txid, ends, player);
  }
}
