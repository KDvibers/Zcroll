// The paper plane flies on by itself. Hold to rise, let go to sink, and slip through the gaps between the watchers' towers.
import { COLORS } from '../palette.js';

const WAIT = 20, SPEED = 0.055, ACC = 0.0045, TOP = 0.075; // the plane's forward speed, and how fast it climbs or sinks
const H = 7, HALF = 1.5, R = 0.25, THICK = 0.5, BEAM = 0.35; // ceiling, half a gap, plane size, half a tower, half a searchlight beam
const FLOOR = 0.3, START_Y = 3.5;

export default {
  id: 'fly',
  command: 'Пролети!',
  hint: 'Держи: вверх. Отпусти: вниз',
  zcash: 'Скрытый перевод Zcash проходит через сеть, не показывая сумму и адреса.',
  controls: 'hold',
  seconds: 10,
  twists: ['fast'],

  rules({ random, level }) {
    // Four towers. Level 2: the gaps drift up and down. Level 3: close pairs (gap high, then low) and a searchlight sweeping some gaps.
    const towers = [];
    const zs = level === 3 ? [-6, -11, -18, -23] : [-6, -12, -18, -24];
    for (const [i, z] of zs.entries()) {
      let gy = i === 0 ? START_Y : 2.6 + random() * 1.8;
      if (level === 3) gy = i % 2 === 0 ? 4.3 + random() * 0.4 : 2.7 + random() * 0.4;
      const moves = level === 2, beam = level === 3 && i % 2 === 1;
      towers.push({
        z, gy, v: moves ? (random() < 0.5 ? 1 : -1) * 0.012 : 0,
        beam, b: beam ? gy - 0.7 + random() * 1.4 : 0, bv: random() < 0.5 ? 0.02 : -0.02,
      });
    }
    const goal = zs.at(-1) - 3;
    const bounce = (value, speed, low, high) => {
      value += speed;
      if (value > high) { value = high; speed = -Math.abs(speed); }
      if (value < low) { value = low; speed = Math.abs(speed); }
      return [value, speed];
    };
    return {
      towers, goal, t: 0, z: 0, y: START_Y, vy: 0, held: false, crashed: null,
      /** Where the searchlight of a tower will be in `k` ticks. */
      beamAfter(tower, k) {
        let b = tower.b, bv = tower.bv;
        for (let i = 0; i < k; i++) [b, bv] = bounce(b, bv, tower.gy - 0.7, tower.gy + 0.7);
        return b;
      },
      step(action) {
        this.t++;
        if (action === 'press') this.held = true;
        if (action === 'release') this.held = false;
        this.vy = Math.max(-TOP, Math.min(TOP, this.vy + (this.held ? ACC : -ACC)));
        this.y += this.vy;
        if (this.t > WAIT) this.z -= SPEED;
        for (const tw of towers) {
          if (tw.v) [tw.gy, tw.v] = bounce(tw.gy, tw.v, 2.4, 4.6);
          if (tw.beam) [tw.b, tw.bv] = bounce(tw.b, tw.bv, tw.gy - 0.7, tw.gy + 0.7);
        }
        if (this.y < FLOOR || this.y > H - FLOOR) { this.crashed = 'edge'; return 'lose'; }
        for (const tw of towers) {
          if (Math.abs(this.z - tw.z) >= THICK + R) continue;
          if (Math.abs(this.y - tw.gy) > HALF - R || (tw.beam && Math.abs(this.y - tw.b) < BEAM + R)) { this.crashed = tw; return 'lose'; }
        }
        if (this.z <= this.goal) return 'win';
      },
    };
  },

  bot(game) {
    const aim = tw => {
      let target = tw.gy;
      if (tw.beam) {
        const k = Math.ceil((game.z - tw.z) / SPEED) + Math.max(0, WAIT - game.t);
        const gap = side => Math.min(...[k - 14, k, k + 14].map(n => Math.abs(tw.gy + side * 1 - game.beamAfter(tw, Math.max(0, n)))));
        const down = gap(-1) > 0.65 && gap(1) > 0.65 ? game.y < tw.gy : gap(-1) > gap(1); // both sides safe: the nearer one
        target += down ? -1 : 1;
      }
      return target;
    };
    const i = game.towers.findIndex(t => game.z > t.z - THICK - R - 0.1), tw = game.towers[i], next = game.towers[i + 1];
    let target = START_Y;
    if (tw) {
      target = aim(tw);
      // Between close towers, already lean towards the next gap while staying inside this one.
      if (next && game.z - next.z < 6) target = Math.max(tw.gy - 0.9, Math.min(tw.gy + 0.9, aim(next)));
      if (tw.beam) target = aim(tw);
    }
    const drift = game.vy * Math.abs(game.vy) / (2 * ACC);
    const want = game.y + drift < target;
    return want === game.held ? null : want ? 'press' : 'release';
  },

  view(kit, game) {
    const { THREE } = kit;
    kit.sky();
    const length = -game.goal + 14, middle = game.goal / 2 - 1 + 3;
    // Deadly edges at the bottom and top, over a pale island hanging far below.
    for (const y of [0, H]) kit.box(1.6, 0.14, length, COLORS.coral, 0, y, middle);
    kit.box(2.4, 0.5, length, COLORS.stone, 0, -1.1, middle);
    kit.box(1.8, 0.8, length - 1, COLORS.clay, 0, -1.75, middle);

    const towers = game.towers.map(tw => {
      const low = kit.box(1, 1, 1, COLORS.ink), high = kit.box(1, 1, 1, COLORS.ink);
      const lowCap = kit.box(1.25, 0.25, 1.25, COLORS.deep), highCap = kit.box(1.25, 0.25, 1.25, COLORS.deep);
      const eye = (y, z) => {
        const plate = kit.box(0.06, 0.6, 0.6, COLORS.coral, 0.53, y, z), pupil = kit.box(0.07, 0.26, 0.26, COLORS.ink, 0.55, y, z);
        return { plate, pupil };
      };
      const eyes = [eye(0, tw.z), eye(0, tw.z)];
      const beam = tw.beam ? kit.box(1.5, BEAM * 2, 1.2, COLORS.coral, 0, tw.b, tw.z, { glow: true, opacity: 0.6 }) : null;
      return { low, high, lowCap, highCap, eyes, beam };
    });

    // The plane: a gold coin with paper wings, nose towards -z.
    const coin = kit.mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 18), COLORS.mustard);
    coin.rotation.z = Math.PI / 2;
    const wings = [-1, 1].map(s => kit.box(0.7, 0.05, 0.5, COLORS.sand, s * 0.45, 0, 0.05));
    const tail = kit.box(0.05, 0.3, 0.3, COLORS.sand, 0, 0.18, 0.4);
    const plane = kit.group(coin, ...wings, tail);
    let after = 0, shown = false;

    const place = (tw, parts) => {
      const lowTop = tw.gy - HALF, highBottom = tw.gy + HALF;
      parts.low.scale.set(1, lowTop + 4, 1);
      parts.low.position.set(0, (lowTop - 4) / 2, tw.z);
      parts.lowCap.position.set(0, lowTop - 0.12, tw.z);
      parts.high.scale.set(1, 12 - highBottom, 1);
      parts.high.position.set(0, (12 + highBottom) / 2, tw.z);
      parts.highCap.position.set(0, highBottom + 0.12, tw.z);
      for (const [k, y] of [lowTop - 0.8, highBottom + 0.8].entries()) {
        parts.eyes[k].plate.position.y = y;
        parts.eyes[k].pupil.position.y = y;
      }
      if (parts.beam) parts.beam.position.y = tw.b;
    };

    return {
      draw(ahead, dt) {
        const crashed = !!game.crashed, won = game.z <= game.goal, over = crashed || won;
        if (over) after += dt;
        const moving = !over && game.t > WAIT, k = ahead * 60;
        const z = game.z - (moving ? SPEED * k : 0) - (won ? after * 3 : 0);
        let y = game.y + (over ? 0 : game.vy * k);
        if (crashed) y = Math.max(-1.5, game.y - after * after * 5);
        plane.position.set(0, y, z);
        plane.rotation.x = crashed ? after * 6 : Math.max(-0.6, Math.min(0.6, game.vy * 8));
        kit.iso([0, 5, (crashed ? game.z : z) - 1.6], 14, Math.PI / 2);
        game.towers.forEach((tw, i) => place(tw, towers[i]));
        if (!over || shown) return;
        shown = true;
        kit.burst(0, y + 0.2, z, crashed ? COLORS.coral : COLORS.mustard, crashed ? 26 : 24);
      },
    };
  },
};
