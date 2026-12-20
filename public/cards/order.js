// Tap the towers from the lowest to the highest.
import { COLORS } from '../palette.js';
import { column, finale } from './parts.js';

const PLACES = [1, 6].flatMap(near => [-3, 0, 3].map(across => [across, near - 3])), COUNT = [5, 6, 5], SEEN = 110; // ticks before towers hide

export default {
  id: 'order',
  command: 'Get in order!',
  hint: ['Tap from lowest to highest', 'Now from highest to lowest', 'Remember: the towers will hide'],
  zcash: 'Blocks follow a strict order, and each one points to the one before it.',
  controls: 'pick',
  seconds: 10,
  twists: ['flip'],

  rules({ random, level }) {
    const any = list => list.splice(Math.floor(random() * list.length), 1)[0], sizes = [1, 2, 3, 4, 5, 6], ids = [0, 1, 2, 3, 4, 5];
    const towers = Array.from({ length: COUNT[level - 1] }, () => ({ id: any(ids), size: any(sizes) }));
    const order = [...towers].sort((a, b) => level === 2 ? b.size - a.size : a.size - b.size).map(t => t.id);
    return {
      towers, order, done: 0, t: 0, wrong: null, end: null,
      get hidden() { return level === 3 && this.t > SEEN; },
      step(action) {
        this.t++;
        const id = action?.startsWith('pick:') ? Number(action.slice(5)) : -1, at = order.indexOf(id);
        if (at < this.done) return; // an empty place, or a tower that is already counted
        if (at > this.done) { this.wrong = id; return this.end = 'lose'; }
        if (++this.done === order.length) return this.end = 'win';
      },
    };
  },

  bot: game => `pick:${game.order[game.done]}`,

  view(kit, game) {
    const FLOOR = 0.38, PAINT = [COLORS.blue, COLORS.cream];
    kit.iso(kit.at(0, 1.6, 0), 19.5);
    kit.sky();
    const towers = game.towers.map(({ id, size }) => {
      const [across, near] = PLACES[id], place = column(kit, across, near, 1.95, id);
      const floors = Array.from({ length: size }, (_, i) => kit.box(1.15, FLOOR, 1.15, PAINT[i % 2], 0, FLOOR * (i + 0.5), 0));
      place.pad.add(...floors);
      return { ...place, floors, id, across, near, size, up: 1 };
    });
    const end = finale(kit);
    return {
      draw(ahead, dt) {
        for (const tower of towers) {
          const counted = game.order.indexOf(tower.id) < game.done, hidden = game.hidden && !counted && !game.end;
          tower.up += ((hidden ? 0.02 : 1) - tower.up) * Math.min(1, dt * 12);
          tower.floors.forEach((floor, i) => { floor.scale.y = tower.up; floor.position.y = FLOOR * (i + 0.5) * tower.up; floor.visible = tower.up > 0.05; });
          tower.paint(game.wrong === tower.id ? COLORS.coral : counted ? COLORS.sage : COLORS.stone);
        }
        const last = towers.find(t => t.id === (game.wrong ?? game.order[Math.max(0, game.done - 1)]));
        end(game, last.across, last.size * FLOOR + 0.5, last.near);
      },
      pick: (x, y) => kit.pick(x, y, towers.map(t => t.pad)),
    };
  },
};
