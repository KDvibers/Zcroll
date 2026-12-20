// A thief walks to the vault and leaves footprints; a cop sniffs along behind. Tap each print to wipe it out before the cop steps on it.
import { COLORS } from '../palette.js';

const LENGTH = 9.4, SPEED = 1.1 / 60, WAIT = 30, GAP = 1.8, STEP = 0.8, FIRST = 0.6, HIT = 0.3, CATCH = 0.45;
const COP = 0.9, RUSH = 1.15, CLOSE = 1.9, FLOOR = 1.3; // level 3: the cop speeds up when he is closer than CLOSE, but never closer than FLOOR

export default {
  id: 'traces',
  command: 'Erase the tracks!',
  hint: 'Tap the tracks before the spy gets there',
  zcash: 'A shielded Zcash payment does not show who paid whom, or how much.',
  controls: 'pick',
  seconds: 10,
  twists: ['fast'],

  rules({ random, level }) {
    const prints = [], coins = [];
    for (let s = FIRST, i = 0; s < LENGTH - 0.5; s += STEP, i++) {
      const deep = level >= 2 && random() < (level === 2 ? 0.45 : 0.3);
      prints.push({ id: i, s, side: i % 2 ? 1 : -1, deep, hp: deep ? 2 : 1, on: false, erased: false, age: 0, hits: 0 });
      if (level === 3 && i > 0 && random() < 0.55) coins.push({ id: 50 + i, s: s - 0.4, on: false, age: 0 });
    }
    return {
      prints, coins, t: 0, s: 0, cop: -GAP, speed: 0, caught: null, tapped: null, length: LENGTH,
      step(action) {
        this.t++;
        if (action?.startsWith('pick:')) {
          const id = Number(action.slice(5));
          const print = prints.find(p => p.id === id && p.on && !p.erased);
          const coin = coins.find(c => c.id === id && c.on);
          if (coin) { this.tapped = coin; return 'lose'; }
          if (print) { print.hits++; if (--print.hp <= 0) print.erased = true; }
        }
        for (const p of prints) if (p.on) p.age++;
        for (const c of coins) if (c.on) c.age++;
        if (this.t <= WAIT) { this.speed = 0; return; }
        this.s += SPEED;
        const gap = this.s - this.cop;
        this.speed = SPEED * (level === 3 && gap < CLOSE && gap > FLOOR ? RUSH : COP);
        this.cop += this.speed;
        for (const p of prints) if (!p.on && this.s >= p.s) p.on = true;
        for (const c of coins) if (!c.on && this.s >= c.s) c.on = true;
        if (this.s >= LENGTH) return 'win';
        for (const p of prints) if (p.on && !p.erased && Math.abs(this.cop - p.s) < HIT) { this.caught = p; return 'lose'; }
        if (this.s - this.cop < CATCH) return 'lose';
      },
    };
  },

  bot(game) {
    const p = game.prints.find(q => q.on && !q.erased);
    return p ? `pick:${p.id}` : null;
  },

  view(kit, game) {
    const { THREE } = kit;
    kit.iso(kit.at(0, 0.5, 0), 11);
    kit.sky();
    // The path runs diagonally across the island: pos(s) is the point s metres from the start, in world coordinates.
    const [x0, , z0] = kit.at(-2.4, 0, 4), [x1, , z1] = kit.at(2.4, 0, -4);
    const dx = (x1 - x0), dz = (z1 - z0), len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, heading = Math.atan2(ux, uz);
    const pos = (s, side = 0, y = 0) => [x0 + ux * s + uz * side, y, z0 + uz * s - ux * side];

    // Island: a strip of stone with clay and coral layers, laid along the path, with a vault at the far end.
    const strip = kit.group();
    const part = (w, h, d, color, x, y, z) => { const b = kit.box(w, h, d, color, x, y, z); strip.add(b); return b; };
    const a = -2.8, b = LENGTH + 2.2, mid = (a + b) / 2, span = b - a;
    part(3.6, 0.5, span, COLORS.stone, 0, -0.25, mid);
    part(3.0, 0.9, span - 0.8, COLORS.clay, 0, -0.95, mid);
    part(2.1, 0.9, span - 2, COLORS.coral, 0, -1.8, mid);
    part(1.3, 0.04, span - 0.6, COLORS.sand, 0, 0.02, mid);
    for (const [side, s] of [[-1.55, 1.2], [1.5, 3.4], [-1.5, 5.6], [1.55, 7.6]]) part(0.5, 0.35, 0.5, COLORS.sage, side, 0.17, s);
    const vz = LENGTH + 0.8;
    part(1.9, 1.7, 1.3, COLORS.mustard, 0, 0.85, vz);
    part(1.9, 0.18, 1.5, COLORS.clay, 0, 1.78, vz);
    const door = part(1.1, 1.2, 0.1, COLORS.deep, 0, 0.7, vz - 0.67);
    part(0.3, 0.3, 0.14, COLORS.mustard, 0, 0.7, vz - 0.74);
    strip.position.set(x0, 0, z0);
    strip.rotation.y = heading;

    const hero = kit.hero('hoodie'), cop = kit.hero('cop');
    for (const h of [hero, cop]) { h.figure.scale.setScalar(0.8); h.figure.rotation.y = heading; h.play('idle'); }

    // A footprint is a toe and a heel, dark; a deep one has a coral rim under it and needs two taps.
    const marks = game.prints.map(p => {
      const g = kit.group(kit.box(0.4, 0.06, 0.44, COLORS.ink, 0, 0.04, 0.2), kit.box(0.3, 0.06, 0.26, COLORS.ink, 0, 0.04, -0.2));
      const rim = kit.group(kit.box(0.56, 0.04, 0.62, COLORS.coral, 0, 0.025, 0.2), kit.box(0.46, 0.04, 0.44, COLORS.coral, 0, 0.025, -0.2));
      rim.visible = p.deep;
      g.add(rim);
      g.rotation.y = heading;
      g.scale.setScalar(1.3);
      g.visible = false;
      const pad = kit.box(1.0, 0.5, 1.0, '#000', ...pos(p.s, p.side * 0.2, 0.2));
      pad.visible = false;
      pad.userData.id = p.id;
      g.position.set(...pos(p.s, p.side * 0.2));
      return { p, g, rim, pad, fade: 0 };
    });
    const pieces = game.coins.map(c => {
      const g = kit.group(), disc = kit.mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 16), COLORS.mustard);
      disc.rotation.x = Math.PI / 2;
      g.add(disc);
      g.visible = false;
      g.position.set(...pos(c.s, -0.6, 0.5));
      const pad = kit.box(0.6, 0.7, 0.6, '#000', ...pos(c.s, -0.6, 0.5));
      pad.visible = false;
      pad.userData.id = c.id;
      return { c, g, pad };
    });

    let clock = 0, after = 0, shown = false, state = 'idle';

    return {
      draw(ahead, dt) {
        clock += dt;
        const over = !!(game.caught || game.tapped) || game.s >= LENGTH;
        const moving = game.t > WAIT && !over;
        const hs = game.s + (moving ? SPEED * ahead * 60 : 0), cs = game.cop + (moving ? game.speed * ahead * 60 : 0);
        hero.figure.position.set(...pos(Math.min(hs, LENGTH)));
        cop.figure.position.set(...pos(cs));
        cop.figure.rotation.x = moving ? 0.12 + Math.sin(clock * 6) * 0.05 : 0; // sniffing
        if (moving && state !== 'walk') { state = 'walk'; hero.play('walk'); cop.play('walk'); }

        for (const m of marks) {
          const { p } = m;
          m.g.visible = p.on && m.fade < 1;
          if (p.erased) m.fade = Math.min(1, m.fade + dt * 6);
          m.g.scale.setScalar(Math.max(0.001, 1.3 * Math.min(1, p.age / 5) * (1 - m.fade)));
          m.rim.visible = p.hp > 1;
          m.rim.scale.setScalar(1 + (p.hp > 1 && p.deep ? Math.sin(clock * 8 + p.id) * 0.05 : 0));
          if (p.erased && !m.burst) {
            m.burst = true;
            const [x, y, z] = pos(p.s, p.side * 0.2, 0.3);
            kit.burst(x, y, z, COLORS.sand, 6);
          }
        }
        for (const k of pieces) {
          k.g.visible = k.c.on && game.tapped !== k.c;
          k.g.rotation.y = clock * 3;
          k.g.position.y = 0.5 + Math.sin(clock * 3 + k.c.id) * 0.06;
          k.g.scale.setScalar(Math.max(0.001, Math.min(1, k.c.age / 5)));
        }

        if (!over) return;
        after += dt;
        if (game.s >= LENGTH) door.position.y = 0.7 + Math.min(1, after * 2) * 1.0;
        if (shown) return;
        shown = true;
        if (game.s >= LENGTH) {
          kit.burst(...pos(LENGTH + 0.4, 0, 1), COLORS.mustard, 24);
          hero.play('wave');
          cop.play('idle');
        } else if (game.tapped) {
          kit.burst(...pos(game.tapped.s, -0.6, 0.6), COLORS.coral, 20);
          hero.play('fall');
        } else {
          kit.burst(...pos(Math.max(0, cs), 0, 1), COLORS.coral, 24);
          cop.play('wave');
        }
      },
      pick(x, y) {
        const live = [...marks.filter(m => m.p.on && !m.p.erased).map(m => m.pad), ...pieces.filter(k => k.c.on).map(k => k.pad)];
        return kit.pick(x, y, live);
      },
    };
  },
};
