// Break a block open with quick taps. A red lamp means: stop.
import { COLORS } from '../palette.js';
import { column, coin, finale, group } from './parts.js';

const NEED = [16, 14, 18], RED = 46, GREEN = 85, GRACE = 14; // taps, ticks of the red and of the green lamp, ticks to notice the red one

export default {
  id: 'mine-block',
  command: 'Добудь блок!',
  hint: ['Тапай быстро-быстро', 'На красный не тапай', 'Блок зарастает: не отдыхай'],
  zcash: 'Новый блок в сети Zcash появляется примерно каждые 75 секунд.',
  controls: 'tap',
  seconds: 8,
  twists: ['fast', 'flip'],

  rules({ random, level }) {
    const shift = Math.floor(random() * 30);
    return {
      need: NEED[level - 1], hits: 0, t: 0, red: false, end: null,
      step(action) {
        this.t++;
        const beat = (this.t + shift) % (GREEN + RED);
        this.red = level === 2 && beat >= GREEN;
        if (level === 3 && this.t % 36 === 0 && this.hits) this.hits--;
        if (action !== 'tap') return;
        if (this.red && beat >= GREEN + GRACE) return this.end = 'lose';
        if (!this.red && ++this.hits === this.need) return this.end = 'win';
      },
    };
  },

  bot: game => game.red || game.t % 8 ? null : 'tap',

  view(kit, game) {
    kit.iso(kit.at(0, 1.6, 0), 16);
    kit.sky();
    const base = column(kit, 0, 0, 4.2);
    const prize = group(kit, [0, 1.6, 0], coin(kit, 0.9, COLORS.mustard, 0.4, true));
    prize.rotation.y = Math.PI / 4;
    const cubes = [];
    for (const y of [2, 1, 0]) for (const [x, z] of [[1, 1], [0, 1], [1, 0], [-1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [0, 0]]) {
      if (x || z || y !== 1) cubes.push(kit.box(0.97, 0.97, 0.97, (x + y + z) % 2 ? COLORS.clay : COLORS.stone, x, y + 0.5, z));
    }
    const block = group(kit, [0, 0, 0], ...cubes), end = finale(kit);
    let hits = 0, shake = 0, clock = 0;
    return {
      draw(ahead, dt) {
        clock += dt;
        shake = Math.max(0, shake - dt * 6);
        if (game.hits > hits) { shake = 1; kit.burst(...kit.at(0, 2.2, 1.5), COLORS.sand, 4); }
        hits = game.hits;
        const gone = Math.floor(hits / game.need * cubes.length);
        cubes.forEach((cube, i) => { cube.visible = i >= gone; });
        block.position.set(...kit.at(Math.sin(clock * 60) * shake * 0.12, 0, 0));
        block.scale.setScalar(1 + shake * 0.05);
        prize.position.y = 1.6 + (game.end === 'win' ? Math.abs(Math.sin(clock * 5)) : 0);
        base.paint(game.red ? COLORS.coral : COLORS.sage);
        end(game, 0, 2, 0);
      },
    };
  },
};
