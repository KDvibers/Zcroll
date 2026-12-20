// Build a chain of blocks: every block must land on the one before it, and what hangs over breaks off.
import { COLORS } from '../palette.js';

const SIZE = 3.4, HIGH = 1, RANGE = 5, SNAP = 0.16, REAL = [5, 5, 4], FAKES = 2;
const PAINT = [COLORS.sage, COLORS.mustard, COLORS.blue, COLORS.stone];

export default {
  id: 'stack',
  command: 'Build the chain!',
  hint: ['Tap to drop a block on the stack', 'Blocks come from two sides', 'Let the red block pass'],
  zcash: 'Every Zcash block rests on the one before it. The network rejects fakes.',
  controls: 'tap',
  seconds: 11,
  twists: ['fast', 'flip'],

  rules({ random, level }) {
    // Level 2: blocks come from two sides. Level 3: some blocks are fake and must be let through.
    const queue = Array(REAL[level - 1]).fill(false);
    if (level === 3) for (let i = 0; i < FAKES; i++) queue.splice(1 + Math.floor(random() * queue.length), 0, true);
    const tower = [{ x: 0, z: 0, w: SIZE, d: SIZE }];
    const bring = index => ({
      index, fake: queue[index], axis: level > 1 && index % 2 ? 'z' : 'x',
      at: -RANGE, way: 1, speed: 4.6 + level * 0.5 + index * 0.35 + random() * 0.6,
    });
    return {
      tower, cuts: [], block: bring(0), wrong: null,
      step(action) {
        const { block } = this, top = tower[tower.length - 1], { axis } = block, side = axis === 'x' ? 'w' : 'd';
        if (action === 'tap') {
          let off = block.at - top[axis];
          if (Math.abs(off) < SNAP) off = 0;
          const size = top[side] - Math.abs(off);
          if (block.fake || size <= 0.1) { this.wrong = block; return 'lose'; }
          tower.push({ ...top, [axis]: top[axis] + off / 2, [side]: size });
          if (off) this.cuts.push({ ...top, [axis]: top[axis] + off / 2 + Math.sign(off) * top[side] / 2, [side]: Math.abs(off), level: tower.length - 1, way: Math.sign(off), axis });
          if (block.index === queue.length - 1) { this.block = null; return 'win'; }
          this.block = bring(block.index + 1);
          return;
        }
        block.at += block.way * block.speed / 60;
        if (Math.abs(block.at) < RANGE || block.at * block.way < 0) return;
        if (!block.fake) block.way *= -1;
        else if (block.index === queue.length - 1) { this.block = null; return 'win'; }
        else this.block = bring(block.index + 1);
      },
    };
  },

  bot({ block, tower }) {
    return block && !block.fake && Math.abs(block.at - tower[tower.length - 1][block.axis]) < 0.12 ? 'tap' : null;
  },

  view(kit, game) {
    const { THREE } = kit;
    kit.iso([0, 1.6, 0], 18);
    kit.sky();
    kit.box(SIZE, 14, SIZE, COLORS.sand, 0, -7.6, 0);
    kit.box(SIZE + 0.5, 0.35, SIZE + 0.5, COLORS.stone, 0, -0.75, 0);
    const paint = level => PAINT[(level - 1) % PAINT.length];
    /** A block with a band around it, as if tied with a ribbon. */
    function makeBlock(w, d, color, band = COLORS.cream) {
      const group = kit.add(new THREE.Group());
      group.add(kit.box(w, HIGH, d, color));
      if (band) group.add(kit.box(w + 0.06, 0.16, d + 0.06, band));
      return group;
    }
    makeBlock(SIZE, SIZE, COLORS.ink);
    const pieces = [];
    let moving = null, shown = -1, built = 1, cut = 0, after = 0, done = false;

    return {
      draw(ahead, dt) {
        for (; built < game.tower.length; built++) {
          const { x, z, w, d } = game.tower[built];
          makeBlock(w, d, paint(built)).position.set(x, built * HIGH, z);
          if (w === game.tower[built - 1].w && d === game.tower[built - 1].d) kit.burst(x, built * HIGH + 0.6, z, COLORS.cream, 10); // a perfect hit
        }
        for (; cut < game.cuts.length; cut++) {
          const c = game.cuts[cut], mesh = makeBlock(c.w, c.d, paint(c.level), null);
          mesh.position.set(c.x, c.level * HIGH, c.z);
          pieces.push({ mesh, way: c.way, axis: c.axis, fall: 0 });
        }
        for (const p of pieces) {
          p.fall += dt * 22;
          p.mesh.position.y -= p.fall * dt;
          p.mesh.position[p.axis] += p.way * dt * 2;
          p.mesh.rotation[p.axis === 'x' ? 'z' : 'x'] += (p.axis === 'x' ? -p.way : p.way) * dt * 3;
        }
        const { block, tower } = game, top = tower[tower.length - 1];
        if (block && block.index !== shown) {
          shown = block.index;
          if (moving) moving.removeFromParent();
          moving = block.fake ? makeBlock(top.w, top.d, COLORS.coral, COLORS.deep) : makeBlock(top.w, top.d, paint(tower.length));
        }
        if (moving) {
          moving.visible = Boolean(block);
          if (block && !game.wrong) {
            const at = block.at + block.way * block.speed * ahead;
            moving.position.set(top.x, tower.length * HIGH, top.z);
            moving.position[block.axis] = at;
            if (block.fake) moving.rotation.y = Math.sin(at * 3) * 0.06;
          }
        }
        if (!game.wrong && block) return;
        after += dt;
        if (game.wrong) { // the wrong block slides off and drops into the void
          moving.position.y -= after * 14 * dt;
          moving.rotation.z += dt * 2;
        }
        if (done) return;
        done = true;
        if (game.wrong) kit.burst(moving.position.x, moving.position.y, moving.position.z, COLORS.coral);
        else kit.burst(top.x, tower.length * HIGH, top.z, COLORS.mustard, 26);
      },
    };
  },
};
