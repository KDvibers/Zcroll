// Carry a sealed message across a street of trams: one step per tap.
import { COLORS } from '../palette.js';

const LANES = [-2.6, 0, 2.6], STOPS = [-5.2, ...LANES, 5.2], HALF = 3.3, HOP = 14; // ticks per step

export default {
  id: 'tram',
  command: 'Донеси письмо!',
  hint: 'Тап: шаг вперёд',
  zcash: 'К переводу Zcash можно приложить сообщение. Чужие его не прочитают.',
  controls: 'tap',
  seconds: 9,
  twists: ['fast', 'flip'],

  rules({ random, level }) {
    // Every lane is a row of trams with gaps that are always wide enough to pass.
    const trams = LANES.flatMap((x, lane) => {
      const speed = (9 + random() * 4 + level * 2) * (level > 1 && lane === 1 ? -1 : 1), list = [];
      let z = -20 - random() * 12;
      for (let i = 0; i < 14; i++) {
        list.push({ lane, x, z: speed > 0 ? z : -z, speed });
        z -= HALF * 2 + Math.abs(speed) * (0.95 + random() * 1.1 - level * 0.08);
      }
      return list;
    });
    return {
      trams, stop: 0, from: 0, hop: HOP, hit: false,
      get x() { const k = this.hop / HOP; return STOPS[this.from] + (STOPS[this.stop] - STOPS[this.from]) * k; },
      step(action) {
        if (this.hop < HOP) this.hop++;
        else if (action === 'tap') { this.from = this.stop++; this.hop = 1; }
        for (const t of trams) {
          t.z += t.speed / 60;
          if (Math.abs(t.z) < HALF + 0.3 && Math.abs(t.x - this.x) < 1.35) { this.hit = true; return 'lose'; }
        }
        if (this.stop === STOPS.length - 1 && this.hop === HOP) return 'win';
      },
    };
  },

  /** Steps when the next lane stays free until the following step, and the one after it opens in time. */
  bot(game) {
    const free = (lane, from, to) => lane >= LANES.length || game.trams.every(t => t.lane !== lane || [...Array(to - from + 1).keys()].every(i => Math.abs(t.z + t.speed * (from + i) / 60) > HALF + 0.6));
    const safe = (lane, at) => { // can stand in this lane from tick `at` and still get across
      if (lane >= LANES.length) return true;
      for (let wait = 0; wait <= 40; wait += 4) {
        if (!free(lane, at, at + HOP + wait)) return false;
        if (safe(lane + 1, at + HOP + wait)) return true;
      }
      return false;
    };
    return game.hop >= HOP && safe(game.stop, 0) ? 'tap' : null;
  },

  view(kit, game) {
    const PAINT = [COLORS.coral, COLORS.blue, COLORS.sage];
    kit.iso([0, 1.4, 0], 23, 0.32); // turned so that the tracks run up the screen and trams are seen early
    kit.sky();
    for (const x of LANES) { // floating track slabs with two rails each
      kit.box(2.3, 0.5, 70, COLORS.sand, x, -0.25, 0);
      for (const rail of [-0.72, 0.72]) kit.box(0.12, 0.08, 70, COLORS.clay, x + rail, 0.04, 0);
    }
    kit.box(2.4, 0.5, 3.2, COLORS.stone, STOPS[0], -0.25, 0);
    kit.box(2.4, 0.5, 3.2, COLORS.stone, STOPS.at(-1), -0.25, 0);
    const box = kit.group( // the mailbox where the letter goes
      kit.box(0.7, 1.1, 0.7, COLORS.ink, 0, 0.55, 0), kit.box(0.8, 0.2, 0.8, COLORS.coral, 0, 1.2, 0), kit.box(0.42, 0.08, 0.06, COLORS.stone, 0, 0.9, 0.36));
    box.position.set(STOPS.at(-1) + 0.4, 0, -1);
    /** A tram made of blocks, 6.4 long, facing +z. */
    const tram = color => kit.group(
      kit.box(1.8, 0.35, 6, COLORS.ink, 0, 0.3, 0),
      kit.box(2, 1.9, 6.4, color, 0, 1.4, 0),
      kit.box(2.06, 0.6, 5.4, COLORS.stone, 0, 1.75, 0),
      kit.box(1.6, 0.6, 6.5, COLORS.ink, 0, 1.75, 0),
      kit.box(1.7, 0.22, 5.8, COLORS.stone, 0, 2.46, 0),
      kit.box(0.1, 0.5, 0.1, COLORS.ink, 0, 2.8, 0.6),
      kit.box(1.1, 0.08, 0.12, COLORS.ink, 0, 3.05, 0.6));
    const models = PAINT.map(tram), trams = game.trams.map(t => kit.copy(models[t.lane]));
    for (const model of models) model.visible = false;
    const hero = kit.hero('hoodie');
    hero.figure.rotation.y = Math.PI / 2;
    const letter = kit.box(0.85, 0.6, 0.1, COLORS.stone), seal = kit.box(0.22, 0.22, 0.14, COLORS.coral);
    return {
      draw(ahead) {
        game.trams.forEach((t, i) => {
          const z = t.z + t.speed * ahead;
          trams[i].position.set(t.x, 0, z);
          trams[i].visible = Math.abs(z) < 34;
        });
        hero.figure.position.x = game.x;
        letter.position.set(game.x, 2.45, 0);
        seal.position.copy(letter.position);
        letter.rotation.x = seal.rotation.x = -0.6;
        hero.play(game.hit ? 'fall' : game.hop < HOP ? 'run' : game.stop === STOPS.length - 1 ? 'wave' : 'idle');
      },
    };
  },
};
