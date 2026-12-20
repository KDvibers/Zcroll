// Every coin has the letter Z, the false one has it the wrong way round.
import { COLORS } from '../palette.js';
import { coin, column, FACING, finale } from './parts.js';

const ROWS = [3, 4, 4];

export default {
  id: 'fake',
  command: 'Spot the fake!',
  hint: ['Tap the coin with a backwards Z', 'More coins now', 'Find two fakes'],
  zcash: 'The network checks every shielded payment without seeing the amount.',
  controls: 'pick',
  seconds: 9,
  twists: ['fast', 'flip', 'dark'],

  rules({ random, level }) {
    const size = ROWS[level - 1] * 3, ids = Array.from({ length: size }, (_, i) => i);
    const fakes = Array.from({ length: level === 3 ? 2 : 1 }, () => ids.splice(Math.floor(random() * ids.length), 1)[0]);
    return {
      size, fakes, found: [], wrong: null, end: null,
      step(action) {
        if (!action?.startsWith('pick:')) return;
        const id = Number(action.slice(5));
        if (this.found.includes(id)) return;
        if (!fakes.includes(id)) { this.wrong = id; return this.end = 'lose'; }
        this.found.push(id);
        if (this.found.length === fakes.length) return this.end = 'win';
      },
    };
  },

  bot: game => `pick:${game.fakes[game.found.length]}`,

  view(kit, game) {
    const rows = game.size / 3, BACK = 3.5;
    kit.iso(kit.at(0, 1.7, 0), 11 + rows * 2.3);
    kit.sky();
    const coins = Array.from({ length: game.size }, (_, id) => {
      const across = (id % 3 - 1) * 2.6, near = (Math.floor(id / 3) - (rows - 1) / 2) * BACK, side = game.fakes.includes(id) ? -1 : 1;
      const place = column(kit, across, near, 1.6, id), stand = new kit.THREE.Group(), slash = kit.box(1, 0.2, 0.2, COLORS.ink, 0, 0, 0.2);
      slash.rotation.z = side * 0.9;
      const round = coin(kit, 0.92, COLORS.mustard, 0.3, true);
      stand.add(round, kit.box(0.85, 0.2, 0.2, COLORS.ink, 0, 0.4, 0.2), kit.box(0.85, 0.2, 0.2, COLORS.ink, 0, -0.4, 0.2), slash);
      stand.rotation.y = FACING;
      stand.position.y = 1;
      place.pad.add(stand);
      return { ...place, stand, round, across, near };
    });
    const end = finale(kit);
    let clock = 0;
    return {
      draw(ahead, dt) {
        clock += dt;
        coins.forEach((c, id) => {
          const shown = game.found.includes(id) || game.end && game.fakes.includes(id);
          c.round.material.color.set(shown ? COLORS.coral : COLORS.mustard);
          c.paint(game.wrong === id ? COLORS.coral : game.found.includes(id) ? COLORS.sage : COLORS.stone);
          c.stand.rotation.y = FACING + (game.wrong === id ? Math.sin(clock * 30) * 0.3 : 0);
        });
        const at = coins[game.wrong ?? game.fakes[0]];
        end(game, at.across, 1.5, at.near);
      },
      pick: (x, y) => kit.pick(x, y, coins.map(c => c.pad)),
    };
  },
};
