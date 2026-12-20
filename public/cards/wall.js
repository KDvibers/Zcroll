// Build a wall between you and the watcher. A block slides over the wall; a tap drops it, and what hangs over falls off.
import { COLORS } from '../palette.js';

const BH = 0.55, WIDTH = 2.6, R = 3.2, GOAL = 5, THIN = 0.25; // block height, first width, slide range, blocks to build
const SPEED = [0.07, 0.08, 0.075];

export default {
  id: 'wall',
  command: 'Build a wall!',
  hint: 'Tap when the block is above the wall',
  zcash: 'A shielded Zcash payment is closed to outsiders, like you behind this wall.',
  controls: 'tap',
  seconds: 9,
  twists: ['fast'],

  rules({ random, level }) {
    const speed = SPEED[level - 1];
    const stack = [{ x: 0, w: WIDTH }];
    const game = {
      stack, speed, t: 0, wait: 15, block: null, missed: false,
      step(action) {
        this.t++;
        const top = stack.at(-1);
        if (!this.block) {
          if (--this.wait > 0) return;
          // Level 2: blocks come from both sides in turn. Level 3: each block turns back at a random point.
          const side = level > 1 && stack.length % 2 === 0 ? 1 : -1;
          const reach = level === 3 ? () => 1.4 + random() * 1.6 : () => R;
          const lo = level === 3 ? top.x - reach() : -R, hi = level === 3 ? top.x + reach() : R;
          this.block = { x: side < 0 ? lo : hi, w: top.w, dir: -side, lo, hi };
          return;
        }
        const block = this.block;
        if (action === 'tap') {
          const left = Math.max(block.x - block.w / 2, top.x - top.w / 2), right = Math.min(block.x + block.w / 2, top.x + top.w / 2);
          this.block = null;
          if (right - left < THIN) { this.missed = block; return 'lose'; }
          const cut = block.w - (right - left), cutX = block.x > top.x ? right + cut / 2 : left - cut / 2;
          stack.push({ x: (left + right) / 2, w: right - left, cut, cutX, at: this.t });
          if (stack.length > GOAL) return 'win';
          this.wait = 6;
          return;
        }
        block.x += block.dir * speed;
        if (block.x > block.hi) { block.x = block.hi; block.dir = -1; }
        if (block.x < block.lo) { block.x = block.lo; block.dir = 1; }
      },
    };
    return game;
  },

  bot: game => game.block && Math.abs(game.block.x - game.stack.at(-1).x) <= game.speed / 2 + 1e-9 ? 'tap' : null,

  view(kit, game) {
    const { THREE } = kit, clamp = k => Math.min(1, Math.max(0, k));
    kit.iso([0.4, 1.6, 0.4], 14);
    kit.sky();
    kit.box(8, 0.6, 5.4, COLORS.stone, 0, -0.3, 0.2);
    kit.box(7.2, 0.9, 4.6, COLORS.clay, 0, -1.05, 0.2);
    kit.box(5, 0.8, 3, COLORS.coral, 0, -1.9, 0.2);
    // The line the wall has to reach, on two posts.
    const top = GOAL * BH + 0.02;
    for (const x of [-3.7, 3.7]) kit.box(0.16, top + 0.2, 0.16, COLORS.mustard, x, (top + 0.2) / 2, 0.7);
    kit.box(7.4, 0.06, 0.06, COLORS.mustard, 0, top, 0.7);
    // You hide behind the wall with your coin; the watcher stands in front and looks.
    const hero = kit.hero('hoodie');
    hero.figure.position.set(-0.3, 0, -1.5);
    hero.play('idle');
    const coin = kit.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 14), COLORS.mustard);
    coin.rotation.x = Math.PI / 2;
    coin.position.set(0.2, 1.25, -1.1);
    const watcher = kit.hero('cop');
    watcher.figure.position.set(3.3, 0, 2.1);
    watcher.figure.rotation.y = -Math.PI * 0.8;
    watcher.play('idle');
    const sign = (paint) => kit.texture(256, 184, g => { // a stone tile with a clay edge
      g.fillStyle = COLORS.clay;
      g.fillRect(0, 0, 256, 184);
      g.fillStyle = COLORS.stone;
      g.fillRect(0, 0, 256, 170);
      g.fillStyle = g.strokeStyle = COLORS.ink;
      paint(g);
    });
    const eye = sign(g => {
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(40, 85);
      g.quadraticCurveTo(128, 10, 216, 85);
      g.quadraticCurveTo(128, 160, 40, 85);
      g.stroke();
      g.beginPath();
      g.arc(128, 85, 26, 0, Math.PI * 2);
      g.fill();
    });
    const lost = sign(g => {
      g.font = '700 110px Golos, system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('?', 128, 90);
    });
    const bubble = kit.mesh(new THREE.PlaneGeometry(1.05, 0.75), '#ffffff', { glow: true, map: eye });
    bubble.rotation.set(-Math.atan(Math.SQRT1_2), Math.PI / 4, 0, 'YXZ'); // faces the camera
    bubble.position.set(4.1, 2.3, 2.1);

    const paint = i => i % 2 ? COLORS.sand : COLORS.stone;
    const brick = (w, i) => { const mesh = kit.box(1, BH, 1.1, i === 0 ? COLORS.clay : paint(i)); mesh.scale.x = w; return mesh; };
    const placed = [], falling = [];
    const moving = brick(1, 1);
    let after = 0, shown = false;

    return {
      draw(ahead, dt) {
        const over = !!game.missed || game.stack.length > GOAL;
        if (over) after += dt;
        // New blocks of the wall, and the pieces that hung over and fall off.
        while (placed.length < game.stack.length) {
          const i = placed.length, { x, w, cut, cutX } = game.stack[i], mesh = brick(w, i);
          mesh.position.set(x, BH * (i + 0.5), 0);
          placed.push(mesh);
          if (cut > 0.01) {
            const piece = brick(cut, i);
            piece.position.set(cutX, BH * (i + 0.5), 0);
            falling.push({ piece, v: 0, spin: cutX > x ? -1 : 1 });
          }
        }
        for (const f of falling) {
          f.v += 20 * dt;
          f.piece.position.y -= f.v * dt;
          f.piece.rotation.z += f.spin * 3 * dt;
          f.piece.visible = f.piece.position.y > -8;
        }
        const block = game.block, level = game.stack.length;
        moving.visible = !!block || !!game.missed;
        if (block) {
          moving.material.color.set(paint(level));
          moving.scale.x = block.w;
          moving.position.set(block.x + block.dir * game.speed * ahead * 60, BH * (level + 0.5) + 0.12, 0);
        } else if (game.missed) { // a block dropped beside the wall falls into the void
          moving.position.x = game.missed.x;
          moving.position.y = BH * (level + 0.5) - after * after * 12;
          moving.rotation.z = after * 2;
        }
        if (!over || shown) return;
        shown = true;
        if (game.missed) {
          watcher.play('wave');
        } else {
          bubble.material.map = lost;
          watcher.play('idle');
          kit.burst(game.stack.at(-1).x, BH * GOAL + 0.4, 0, COLORS.mustard, 24);
        }
      },
    };
  },
};
