// Catch the key you were shown. Keys fall onto three pillars; only one of them is yours.
import { COLORS } from '../palette.js';

const LANES = [-2.9, 0, 2.9], SHOW = 55, TOP = 6.2, REST = 0.3, SWAP = 24, POP = 8;
const PAINT = [COLORS.mustard, COLORS.coral, COLORS.sage, COLORS.blue];
const HEADS = 3, TEETH = 3; // head: 0 hexagon ring, 1 square ring, 2 diamond ring; teeth: three bits, long or short

export default {
  id: 'key',
  command: 'Поймай ключ!',
  hint: 'Тапни такой же ключ',
  zcash: 'Ключ просмотра показывает твои переводы, но потратить деньги с ним нельзя.',
  controls: 'pick',
  seconds: 7,

  rules({ random, level }) {
    const any = n => Math.floor(random() * n);
    const mine = { color: any(PAINT.length), head: any(HEADS), teeth: 1 + any(7) };
    // Level 1: fakes of other colours. Level 2 and 3: the same colour, one detail differs: the head or one tooth.
    const others = PAINT.map((_, i) => i).filter(i => i !== mine.color);
    const fakes = level === 1
      ? [0, 1].map(() => ({ color: others.splice(any(others.length), 1)[0], head: any(HEADS), teeth: 1 + any(7) }))
      : [{ ...mine, head: (mine.head + 1 + any(HEADS - 1)) % HEADS }, { ...mine, teeth: mine.teeth ^ (1 << any(TEETH)) || 7 }];
    const lanes = [0, 1, 2];
    for (let i = 2; i > 0; i--) { const j = any(i + 1); [lanes[i], lanes[j]] = [lanes[j], lanes[i]]; }
    const real = any(3), looks = [...fakes];
    looks.splice(real, 0, mine);
    const keys = looks.map((look, id) => ({
      id, look, lane: lanes[id], from: lanes[id], k: 1, y: TOP, on: false, landed: false, age: 0,
      delay: any(22), speed: (1.5 + level * 0.1) * (0.92 + random() * 0.16),
    }));
    return {
      keys, real, mine, t: 0, picked: null, dropped: false, wait: 20,
      step(action) {
        if (++this.t <= SHOW) return;
        if (action?.startsWith('pick:')) {
          const key = keys[Number(action.slice(5))];
          if (key?.on) { this.picked = key.id; return key.id === real ? 'win' : 'lose'; }
        }
        // Level 3: two falling keys swap their pillars.
        if (level === 3) {
          for (const key of keys) key.k = Math.min(1, key.k + 1 / SWAP);
          const free = keys.filter(key => key.on && !key.landed && key.k === 1);
          if (--this.wait <= 0 && free.length >= 2) {
            const a = free.splice(any(free.length), 1)[0], b = free[any(free.length)];
            [a.from, b.from] = [a.lane, b.lane];
            [a.lane, b.lane] = [b.lane, a.lane];
            a.k = b.k = 0;
            this.wait = SWAP + 14 + any(16);
          }
        }
        for (const key of keys) {
          if (this.t <= SHOW + key.delay || key.landed) continue;
          key.on = true;
          key.age++;
          key.y -= key.speed / 60;
          if (key.y > REST) continue;
          key.y = REST;
          key.landed = true;
          if (key.id === real) { this.dropped = true; return 'lose'; }
        }
      },
    };
  },

  bot: game => game.t > SHOW && game.keys[game.real].on ? `pick:${game.real}` : null,

  view(kit, game) {
    const { THREE } = kit, ease = k => k * k * (3 - 2 * k);
    kit.iso(kit.at(0, 4.4, 0), 18);
    kit.sky();
    for (const across of LANES) { // three pillars rising from the void
      const [x, , z] = kit.at(across);
      kit.box(1.5, 14, 1.5, COLORS.sand, x, -7, z);
      kit.box(1.9, 0.3, 1.9, COLORS.stone, x, 0.15, z);
    }
    const [bx, , bz] = kit.at(0, 0, -1);
    kit.box(3, 0.45, 3, COLORS.stone, bx, 9.6, bz);
    kit.box(2.4, 0.5, 2.4, COLORS.clay, bx, 9.15, bz);
    const hero = kit.hero('suit');
    hero.figure.position.set(...kit.at(-0.8, 9.83, -1.2));
    hero.figure.rotation.y = Math.PI / 4;
    hero.figure.scale.setScalar(0.85);
    hero.play('idle');

    /** A key standing on its tip: shaft, three teeth, collar and a ring head, bottom at y = 0. */
    function makeKey({ color, head, teeth }) {
      const group = kit.add(new THREE.Group()), paint = PAINT[color];
      const part = mesh => { group.add(mesh); return mesh; };
      part(kit.box(0.32, 2, 0.3, paint, 0, 1, 0));
      for (let i = 0; i < TEETH; i++) {
        const w = teeth >> i & 1 ? 0.78 : 0.36;
        part(kit.box(w, 0.28, 0.3, paint, 0.16 + w / 2, 0.3 + i * 0.42, 0));
      }
      part(kit.box(0.74, 0.22, 0.34, paint, 0, 2.06, 0));
      if (head === 0) part(kit.mesh(new THREE.TorusGeometry(0.56, 0.19, 4, 6), paint)).position.y = 2.78;
      else {
        const ring = new THREE.Group();
        for (const [w, h, x, y] of [[1.2, 0.3, 0, 0.45], [1.2, 0.3, 0, -0.45], [0.3, 1.2, 0.45, 0], [0.3, 1.2, -0.45, 0]]) ring.add(kit.box(w, h, 0.3, paint, x, y, 0));
        ring.position.y = head === 2 ? 2.95 : 2.8;
        ring.rotation.z = head === 2 ? Math.PI / 4 : 0;
        ring.scale.setScalar(head === 2 ? 0.88 : 1);
        group.add(ring);
      }
      const pad = part(kit.box(1.7, 3.6, 0.9, '#000', 0.1, 1.75, 0)); // a bigger target for a finger
      pad.visible = false;
      return group;
    }
    const keys = game.keys.map(key => Object.assign(makeKey(key.look), { userData: { id: key.id } }));
    const sample = makeKey(game.mine);
    const tint = (group, color) => group.traverse(o => o.material?.color.set(color));
    let clock = 0, after = 0, shown = false;

    return {
      draw(ahead, dt) {
        clock += dt;
        // The sample is shown big in the middle, then flies up onto the floating block.
        const k = ease(Math.min(1, Math.max(0, (game.t - SHOW + 12) / 16)));
        sample.position.set(...kit.at(0.6 * k, 2.2 + (10.05 - 2.2) * k, -1 * k));
        sample.scale.setScalar(1.55 - 0.75 * k);
        sample.rotation.y = Math.PI / 4 - 0.3 + (k < 1 ? Math.sin(clock * 2) * 0.25 : 0);
        for (const [i, key] of game.keys.entries()) {
          const group = keys[i], s = ease(Math.min(1, key.age / POP)), m = ease(key.k);
          const across = LANES[key.from] + (LANES[key.lane] - LANES[key.from]) * m;
          const swing = Math.sin(m * Math.PI) * (key.lane > key.from ? 1.3 : -1.3); // swapping keys pass in front and behind
          const moving = key.on && !key.landed && game.picked === null && !game.dropped;
          group.visible = key.on;
          group.scale.setScalar(Math.max(0.001, s));
          group.position.set(...kit.at(across, key.y - (moving ? key.speed * ahead : 0), swing));
          group.rotation.y = Math.PI / 4 - 0.3;
          group.rotation.z = game.dropped && key.id === game.real ? Math.min(1.2, after * 5) : Math.sin(clock * 3 + i) * 0.05; // a dropped key tips over
        }
        if (game.picked === null && !game.dropped) return;
        after += dt;
        if (!shown) {
          shown = true;
          const real = keys[game.real], [x, y, z] = real.position.toArray();
          if (game.picked === game.real) {
            kit.burst(x, y + 1.7, z, COLORS.mustard);
            hero.play('wave');
          } else {
            if (game.picked !== null) {
              const wrong = keys[game.picked];
              tint(wrong, COLORS.clay);
              kit.burst(wrong.position.x, wrong.position.y + 1.7, wrong.position.z, COLORS.coral);
            } else tint(real, COLORS.clay);
            hero.play('fall');
          }
        }
        if (game.picked === game.real) { // your key rises and spins, like a key handed over
          const real = keys[game.real];
          real.position.y += after * 7;
          real.rotation.y += after * 9;
        } else if (game.picked !== null) keys[game.real].scale.setScalar(1 + Math.sin(after * 14) * 0.08); // this one was yours
      },
      pick: (x, y) => kit.pick(x, y, keys.filter(k => k.visible)),
    };
  },
};
