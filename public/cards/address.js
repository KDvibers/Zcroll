// Sort the letters. Addresses slide down a chute; swipe t1 to the glass box with the watcher, zs1 and u1 to the vault.
import { COLORS } from '../palette.js';

const Z0 = -11, END = 2.6, BIN_X = 2.6, BIN_Z = 1.2, LEVELS = [
  { n: 5, gap: 70, speed: 0.08, kinds: ['t', 's'], swap: null },
  { n: 6, gap: 55, speed: 0.1, kinds: ['t', 's', 'u'], swap: null },
  { n: 7, gap: 55, speed: 0.1, kinds: ['t', 's', 'u'], swap: 215 },
];
const PREFIX = { t: 't1', s: 'zs1', u: 'u1' }, CHARS = 'KxQ7mP2aRz9WbN';

export default {
  id: 'address',
  command: 'Sort addresses!',
  hint: 'Swipe: t1 left, zs1 right',
  zcash: 'A t1 address is transparent: anyone sees its payments. A zs1 address is shielded.',
  controls: 'swipe',
  seconds: 8,
  twists: ['fast'],

  rules({ random, level }) {
    const cfg = LEVELS[Math.min(level, 3) - 1];
    const letters = [];
    for (let i = 0; i < cfg.n; i++) {
      const kind = i === 0 ? 't' : cfg.kinds[Math.floor(random() * cfg.kinds.length)];
      let text = PREFIX[kind];
      for (let c = 0; c < 3; c++) text += CHARS[Math.floor(random() * CHARS.length)];
      letters.push({ kind, text: text + '…', spawn: 20 + i * cfg.gap, done: null, dir: 0, zDone: 0, bad: false });
    }
    return {
      letters, cfg, t: 0, sorted: 0, flipped: false, swapAt: cfg.swap, lost: false, won: false,
      zOf(l, t = this.t) { return Z0 + (t - l.spawn) * cfg.speed; },
      // The side where this kind belongs right now: -1 is the left bin, 1 the right one.
      sideOf(kind) { return (kind === 't') !== this.flipped ? -1 : 1; },
      step(action) {
        this.t++;
        if (this.swapAt !== null && this.t >= this.swapAt + 15) this.flipped = true; // the bins pass each other in the middle of their slide
        if (action === 'left' || action === 'right') {
          const l = letters.find(x => x.done === null && x.spawn <= this.t);
          if (l) {
            l.done = this.t; l.dir = action === 'left' ? -1 : 1; l.zDone = this.zOf(l);
            if (l.dir !== this.sideOf(l.kind)) { l.bad = true; this.lost = true; return 'lose'; }
            if (++this.sorted === letters.length) { this.won = true; return 'win'; }
          }
        }
        for (const l of letters) if (l.done === null && l.spawn <= this.t && this.zOf(l) >= END) { this.lost = true; return 'lose'; }
      },
    };
  },

  bot(game) {
    const l = game.letters.find(x => x.done === null && x.spawn <= game.t);
    if (!l || game.zOf(l) < -6.5) return null;
    return game.sideOf(l.kind) < 0 ? 'left' : 'right';
  },

  view(kit, game) {
    const { THREE } = kit, clamp = k => Math.min(1, Math.max(0, k)), ease = k => k * k * (3 - 2 * k);
    kit.iso([0, 0.6, -3.2], 17, 0.18);
    kit.sky();
    // The floating island: a stone floor with a chute down the middle.
    kit.box(8.4, 0.5, 18, COLORS.stone, 0, -0.25, -4.4);
    kit.box(7.2, 0.8, 17, COLORS.clay, 0, -0.9, -4.4);
    kit.box(5.4, 0.6, 15.5, COLORS.coral, 0, -1.6, -4.4);
    kit.box(3.6, 0.06, 16.2, COLORS.sand, 0, 0.03, -3.6);
    for (const x of [-1.85, 1.85]) kit.box(0.1, 0.25, 16.2, COLORS.clay, x, 0.12, -3.6);
    kit.box(3.6, 0.06, 0.25, COLORS.coral, 0, 0.07, END + 0.2); // the line where unsorted letters fall off

    const plate = (text, w, h, ink, bg) => kit.texture(w, h, g => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = COLORS.clay; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = ink; g.font = `700 ${Math.round(h * 0.52)}px Golos, system-ui, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4);
    });
    const label = (parent, map, w, d, y, z) => {
      const m = kit.mesh(new THREE.PlaneGeometry(w, d), COLORS.stone, { glow: true, map });
      m.rotation.x = -Math.PI / 2; m.position.set(0, y, z);
      parent.add(m);
    };

    // The transparent bin: an open glass box with a watcher looking in.
    const glass = kit.group();
    glass.add(kit.box(1.9, 0.2, 1.9, COLORS.sand, 0, 0.1, 0));
    for (const [w, d, x, z] of [[1.9, 0.08, 0, 0.9], [1.9, 0.08, 0, -0.9], [0.08, 1.9, 0.9, 0], [0.08, 1.9, -0.9, 0]])
      glass.add(kit.box(w, 1.2, d, COLORS.blue, x, 0.8, z, { opacity: 0.35 }));
    glass.add(kit.box(0.5, 0.1, 0.5, COLORS.mustard, 0.2, 0.25, 0.1));
    label(glass, plate('t', 160, 120, COLORS.ink, COLORS.stone), 1.5, 1.1, 0.05, 1.7);
    const cop = kit.hero('cop');
    cop.figure.scale.setScalar(0.85);
    cop.figure.position.set(0, 0, -1.6);
    glass.add(cop.figure);
    cop.play('idle');

    // The shielded bin: a closed mustard vault.
    const vault = kit.group();
    vault.add(kit.box(1.9, 1.5, 1.9, COLORS.mustard, 0, 0.75, 0));
    vault.add(kit.box(2.05, 0.2, 2.05, COLORS.clay, 0, 1.55, 0));
    vault.add(kit.box(1.2, 1.0, 0.1, COLORS.deep, 0, 0.75, 0.97));
    vault.add(kit.mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 14), COLORS.mustard), kit.box(0.1, 0.5, 0.1, COLORS.coral, 0, 0.75, 1.1));
    const dial = vault.children[vault.children.length - 2];
    dial.rotation.x = Math.PI / 2; dial.position.set(0, 0.75, 1.07);
    label(vault, plate('zs', 160, 120, COLORS.ink, COLORS.stone), 1.5, 1.1, 0.05, 1.7);
    glass.position.set(-BIN_X, 0, BIN_Z); vault.position.set(BIN_X, 0, BIN_Z);

    // The envelopes: a stone sheet, a clay flap, and the address on a label.
    const envelopes = game.letters.map(l => {
      const body = kit.box(3, 0.3, 1.9, COLORS.stone, 0, 0.15, 0);
      const flap = kit.box(3, 0.08, 0.5, COLORS.clay, 0, 0.32, -0.7);
      const g = kit.group(body, flap);
      label(g, plate(l.text, 400, 190, COLORS.ink, COLORS.cream), 2.7, 1.2, 0.34, 0.1);
      g.visible = false;
      return g;
    });

    let shown = false;
    return {
      draw(ahead, dt) {
        const over = game.lost || game.won;
        const now = game.t + (over ? 0 : ahead * 60);
        // The bins slide past each other on level 3; the one that blinks beforehand is about to move.
        const k = game.swapAt === null ? 0 : ease(clamp((now - game.swapAt) / 30));
        glass.position.x = -BIN_X + 2 * BIN_X * k;
        vault.position.x = BIN_X - 2 * BIN_X * k;
        glass.position.y = vault.position.y = game.swapAt !== null && now > game.swapAt - 40 && now < game.swapAt ? Math.abs(Math.sin(now * 0.4)) * 0.15 : Math.sin(Math.PI * k) * 0.8;
        game.letters.forEach((l, i) => {
          const e = envelopes[i];
          e.visible = l.spawn <= now;
          if (!e.visible) return;
          if (l.done === null) { e.position.set(0, 0, game.zOf(l, now)); e.scale.setScalar(1); return; }
          const p = clamp((now - l.done) / 14);
          e.position.set(l.dir * BIN_X * ease(p), Math.sin(Math.PI * p) * 1.6 + (1 - p) * 0.2 + p * 0.9, l.zDone + (BIN_Z - l.zDone) * ease(p));
          e.scale.setScalar(1 - 0.6 * p);
          e.visible = p < 1;
          e.rotation.z = -l.dir * 0.4 * p;
        });
        if (!over || shown) return;
        shown = true;
        if (game.won) { kit.burst(0, 1.2, 0, COLORS.mustard, 28); cop.play('idle'); }
        else {
          const l = game.letters.find(x => x.bad);
          kit.burst(l ? l.dir * BIN_X : 0, 1.2, l ? BIN_Z : END, COLORS.coral, 24);
        }
      },
    };
  },
};
