// Simon says with arrows: watch the arrows light up one by one, then swipe the same cipher to open the lock.
import { COLORS } from '../palette.js';

const DIRS = ['up', 'right', 'down', 'left'], OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
const START = 24, GAP = 14; // the show begins after START ticks; GAP ticks of rest after each arrow

export default {
  id: 'code',
  command: 'Repeat the code!',
  hint: 'Watch the arrows, then swipe the same',
  zcash: 'A shielded Zcash payment is encrypted: nobody can read it without a key.',
  controls: 'swipe',
  seconds: 11,
  twists: ['fast'],

  rules({ random, level }) {
    const count = level === 1 ? 3 : 4, lit = level === 1 ? 27 : 17, step = lit + GAP;
    const shown = Array.from({ length: count }, () => DIRS[Math.floor(random() * 4)]);
    const mirror = level === 3 ? Math.floor(random() * count) : -1; // level 3: this arrow (coral) means the opposite swipe
    const expect = shown.map((d, i) => i === mirror ? OPPOSITE[d] : d);
    return {
      shown, expect, mirror, lit, stepLen: step, showEnd: START + count * step,
      t: 0, pos: 0, flash: null, flashAt: -99, lost: false, won: false, wrong: null,
      step(action) {
        this.t++;
        if (!DIRS.includes(action) || this.t < this.showEnd) return;
        this.flash = action; this.flashAt = this.t;
        if (action !== this.expect[this.pos]) { this.lost = true; this.wrong = action; return 'lose'; }
        if (++this.pos >= count) { this.won = true; return 'win'; }
      },
    };
  },

  bot: game => (game.t >= game.showEnd + 12 && game.t % 12 === 0 ? game.expect[game.pos] : null),

  view(kit, game) {
    const { THREE } = kit, clamp = k => Math.min(1, Math.max(0, k));
    kit.iso([0, 0.6, 0], 12);
    kit.sky();
    const here = (a, u, n) => kit.at(a, u, n);
    // A stone pad floating in the void.
    const pad = (w, h, y, color) => kit.box(w, h, w, color, 0, y, 0);
    pad(6.6, 0.5, -0.25, COLORS.stone); pad(5.6, 0.8, -0.9, COLORS.clay); pad(4, 0.6, -1.6, COLORS.coral);
    const arrow = kit.texture(128, 128, g => {
      g.fillStyle = COLORS.ink;
      g.beginPath(); g.moveTo(64, 14); g.lineTo(108, 66); g.lineTo(80, 66); g.lineTo(80, 114); g.lineTo(48, 114); g.lineTo(48, 66); g.lineTo(20, 66); g.closePath(); g.fill();
    });
    const tiles = DIRS.map((dir, k) => {
      const [x, , z] = here([0, 2.3, 0, -2.3][k], 0, [-2.3, 0, 2.3, 0][k]);
      const base = kit.box(1.9, 0.5, 1.9, COLORS.sand, 0, 0, 0);
      const face = kit.mesh(new THREE.PlaneGeometry(1.4, 1.4), COLORS.cream, { glow: true, map: arrow });
      face.rotation.x = -Math.PI / 2;
      face.rotation.z = Math.PI / 4 - k * Math.PI / 2;
      face.rotation.order = 'YXZ';
      face.rotation.y = 0;
      face.position.y = 0.27;
      const group = kit.group(base, face);
      group.position.set(x, 0.1, z);
      return { group, base, home: [x, z], y: 0.1 };
    });
    // The lock in the middle.
    const lockBase = kit.mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.5, 6), COLORS.mustard);
    const lockTop = kit.mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 12), COLORS.deep);
    lockBase.position.y = 0.25; lockTop.position.y = 0.6;
    // A watcher that peeks on a mistake.
    const eyeBody = kit.box(1.1, 1.4, 0.5, COLORS.ink, ...here(0, 0, -4.5));
    const eye = kit.box(0.6, 0.35, 0.1, COLORS.cream, ...here(0, 0.2, -4.2), { glow: true });
    const pupil = kit.box(0.2, 0.2, 0.12, COLORS.coral, ...here(0, 0.2, -4.12), { glow: true });
    const watcher = [eyeBody, eye, pupil], peekY = [eyeBody.position.y, eye.position.y, pupil.position.y];
    for (const m of watcher) m.visible = false;
    let after = 0, burst = false;

    return {
      draw(ahead, dt) {
        const over = game.lost || game.won;
        if (over) after += dt;
        const now = game.t + (over ? 0 : ahead * 60);
        const showing = now < game.showEnd, idx = Math.floor((now - START) / game.stepLen);
        const inShow = showing && idx >= 0 && (now - START) % game.stepLen < game.lit;
        const mirrored = inShow && idx === game.mirror;
        for (const [k, tile] of tiles.entries()) {
          let color = COLORS.sand, rise = 0;
          if (inShow && game.shown[idx] === DIRS[k]) { color = mirrored ? COLORS.coral : COLORS.mustard; rise = 0.35; }
          if (game.flash === DIRS[k] && now - game.flashAt < 14) { color = game.lost ? COLORS.coral : COLORS.mustard; rise = 0.35; }
          tile.base.material.color.set(color);
          tile.y += (0.1 + rise - tile.y) * 0.4;
          tile.group.position.y = tile.y;
        }
        const ready = !showing && !over;
        lockBase.material.color.set(game.won ? COLORS.mustard : game.lost ? COLORS.coral : ready ? COLORS.mustard : COLORS.clay);
        lockBase.scale.setScalar(ready ? 1 + 0.06 * Math.sin(now / 5) : 1);
        lockTop.position.y = game.won ? 0.6 + Math.min(1.2, after * 4) : 0.6;
        if (game.lost) {
          watcher.forEach((m, i) => { m.visible = true; m.position.y = peekY[i] + 1.2 * clamp(after * 4) - 1.2; });
        }
        if (!over || burst) return;
        burst = true;
        kit.burst(0, 1, 0, game.lost ? COLORS.coral : COLORS.mustard, 26);
      },
    };
  },
};
