// The feed of the day: the same cards for everyone, one attempt each.
// A player seals the score before losing all lives, and nobody sees any score until the day ends.
import { DatabaseSync } from 'node:sqlite';
import { createHmac, randomBytes } from 'node:crypto';
import { replay } from '../public/feed.js';

const MINUTE = 60_000, TIMEZONE = 5 * 60 * MINUTE; // a day ends at midnight in Kazakhstan
const MAX_CARDS = 400, MAX_INPUTS = 800;
const ACTION = /^(tap|press|release|left|right|up|down|pick:[\w-]{1,20})$/;

/** An error the player may see. */
export class Refusal extends Error {}

type Log = [number, string][];
type Run = { player: string; name: string; started: number; score: number | null };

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
        PRIMARY KEY (ends, player)
      );`);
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

  /** What a player may know now: counts of today, and the opened scores of the last finished feed. */
  look(player: string) {
    const ends = this.#ends, me = this.#run(ends, player);
    const counts = this.#db.prepare('SELECT count(*) AS playing, count(score) AS sealed FROM runs WHERE ends = ?').get(ends);
    const opened = this.#db.prepare(`
      SELECT player, name, score, rank() OVER (ORDER BY score DESC) AS place FROM runs
      WHERE score IS NOT NULL AND ends = (SELECT max(ends) FROM runs WHERE ends < ? AND score IS NOT NULL)
      ORDER BY place, name`).all(ends);
    return {
      left: ends - this.#now(),
      ...counts,
      state: !me ? 'new' : me.score === null ? 'started' : 'sealed',
      score: me?.score ?? null,
      opened: opened.map(run => ({ place: run.place, name: run.name, score: run.score, me: run.player === player }))
        .filter((run, i) => i < 50 || run.me),
    };
  }

  /** Uses up the only attempt of the day. The cards stay secret until this moment. */
  start(player: string, name: unknown) {
    const clean = typeof name === 'string' ? name.replace(/\p{C}/gu, '').trim().slice(0, 16) : '';
    if (!clean) throw new Refusal('Напиши имя');
    const ends = this.#ends;
    const { changes } = this.#db.prepare('INSERT OR IGNORE INTO runs VALUES (?, ?, ?, ?, NULL)').run(ends, player, clean, this.#now());
    if (!changes) throw new Refusal('Сегодня ты уже играл');
    return { seed: this.#seed(ends) };
  }

  /** Plays the inputs again and keeps the score they really give. */
  seal(player: string, logs: unknown) {
    const ends = this.#ends, run = this.#run(ends, player);
    if (!run) throw new Refusal('Эта лента уже закончилась');
    if (run.score !== null) return { score: run.score }; // the first answer got lost on the way
    if (!Array.isArray(logs) || logs.length > MAX_CARDS || !logs.every(isLog)) throw new Refusal('Забег не прошёл проверку');
    const feed = replay(this.#seed(ends), logs);
    const tooFast = this.#now() - run.started < feed.seconds * 900; // 10% of slack
    if (feed.over || !feed.score || tooFast) throw new Refusal('Забег не прошёл проверку');
    this.#db.prepare('UPDATE runs SET score = ? WHERE ends = ? AND player = ?').run(feed.score, ends, player);
    return { score: feed.score };
  }
}
