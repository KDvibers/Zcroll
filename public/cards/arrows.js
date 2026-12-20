// Swipe where the arrow points. Red arrows mean the opposite.
import { COLORS } from '../palette.js';
import { column, FACING, finale, group } from './parts.js';

const WAYS = ['left', 'right', 'up', 'down'], OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };
const COUNT = [8, 8, 9], LIMIT = [75, 85, 75], GAP = 7; // arrows, ticks for each of them, ticks before the next one
const TURN = { right: 0, up: Math.PI / 2, left: Math.PI, down: -Math.PI / 2 }, MOVE = { left: [-5, 0], right: [5, 0], up: [0, 5], down: [0, -5] };

export default {
  id: 'arrows',
  command: 'Follow the arrow!',
  hint: ['Swipe where the arrow points', 'Red arrow: the opposite way', 'Now all are opposite'],
  zcash: 'Copy a Zcash address in full: a wallet rejects it if one letter is wrong.',
  controls: 'swipe',
  seconds: 11,
  twists: ['fast'],

  rules({ random, level }) {
    const arrows = Array.from({ length: COUNT[level - 1] }, (_, i) => ({
      way: WAYS[Math.floor(random() * 4)], red: level === 3 || level === 2 && (i === 1 || random() < 0.4),
    }));
    return {
      arrows, limit: LIMIT[level - 1], index: 0, t: 0, wait: GAP, end: null,
      /** Where to swipe now. */
      get right() { const { way, red } = arrows[this.index]; return red ? OPPOSITE[way] : way; },
      step(action) {
        if (this.wait) { this.wait--; return; }
        if (WAYS.includes(action)) {
          if (action !== this.right) return this.end = 'lose';
          this.t = 0;
          this.wait = GAP;
          if (++this.index === arrows.length) return this.end = 'win';
        } else if (++this.t > this.limit) return this.end = 'lose';
      },
    };
  },

  bot: game => game.wait || game.t < 5 ? null : game.right,

  view(kit, game) {
    kit.iso(kit.at(0, 1.8, 0), 18);
    kit.sky();
    column(kit, 0, 0, 3);
    const arrows = game.arrows.map(({ way, red }) => {
      const color = red ? COLORS.coral : COLORS.sage, arrow = new kit.THREE.Group();
      const head = kit.mesh(new kit.THREE.CylinderGeometry(1.5, 1.5, 0.5, 3).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), color); // a triangle
      head.position.x = 0.8;
      arrow.add(kit.box(2, 0.8, 0.5, color, -0.9, 0, 0), head, kit.box(1.4, 0.24, 0.56, COLORS.cream, -0.9, 0, 0));
      arrow.rotation.z = TURN[way];
      const holder = group(kit, [0, 2.2, 0], arrow);
      holder.rotation.y = FACING;
      return holder;
    });
    const end = finale(kit), flown = arrows.map(() => 0);
    let clock = 0;
    return {
      draw(ahead, dt) {
        clock += dt;
        arrows.forEach((arrow, i) => {
          const gone = i < game.index;
          if (gone) flown[i] = Math.min(1, flown[i] + dt * 5);
          arrow.visible = gone ? flown[i] < 1 : i === game.index;
          const [x, y] = gone ? MOVE[game.arrows[i].red ? OPPOSITE[game.arrows[i].way] : game.arrows[i].way] : [0, 0];
          const shake = !gone && game.t > game.limit * 0.6 ? Math.sin(clock * 45) * 0.08 : 0;
          arrow.position.set(...kit.at(x * flown[i] + shake, 2.2 + y * flown[i], 0));
          arrow.scale.setScalar(gone ? 1 - flown[i] * 0.6 : i === game.index ? 1 - game.wait / GAP * 0.5 : 1);
        });
        end(game, 0, 2.2, 0);
      },
    };
  },
};
