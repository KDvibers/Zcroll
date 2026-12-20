// Coins fall onto three columns: move the tray under every coin, and away from the stones.
import { COLORS } from '../palette.js';
import { coin, column, finale, group } from './parts.js';

const COUNT = [8, 9, 8], EVERY = [46, 44, 52], FALL = 95; // things that fall, ticks between them, ticks in the air
const across = lane => (lane - 1) * 2.8;

export default {
  id: 'catch',
  command: 'Catch the coins!',
  hint: ['Swipe left and right', 'Avoid the red stones', 'Coins and stones together'],
  zcash: 'Miners create new ZEC: the network pays a reward for every new block.',
  controls: 'swipe',
  seconds: 10,
  twists: ['fast'],

  rules({ random, level }) {
    const any = n => Math.floor(random() * n), things = [];
    for (let i = 0; i < COUNT[level - 1]; i++) {
      const stone = level === 2 && i > 0 && random() < 0.4, lane = i ? any(3) : any(2) * 2; // the first coin is never above the tray
      things.push({ lane, stone, t: -i * EVERY[level - 1], state: 'air' });
      if (level === 3) things.push({ lane: (lane + 1 + any(2)) % 3, stone: true, t: -i * EVERY[level - 1], state: 'air' });
    }
    return {
      things, lane: 1, end: null,
      step(action) {
        if (action === 'left') this.lane = Math.max(0, this.lane - 1);
        if (action === 'right') this.lane = Math.min(2, this.lane + 1);
        for (const thing of things) {
          if (++thing.t !== FALL) continue;
          const caught = thing.lane === this.lane;
          thing.state = caught ? 'caught' : 'missed';
          if (caught === thing.stone) return this.end = 'lose';
        }
        if (things.every(t => t.state !== 'air')) return this.end = 'win';
      },
    };
  },

  bot({ things, lane }) {
    const next = things.find(t => t.state === 'air'), coin = things.find(t => t.t === next?.t && !t.stone);
    const to = coin ? coin.lane : next?.lane === lane ? (lane === 1 ? 0 : 1) : lane;
    return to < lane ? 'left' : to > lane ? 'right' : null;
  },

  view(kit, game) {
    kit.iso(kit.at(0, 2.6, 0), 19);
    kit.sky();
    for (const lane of [0, 1, 2]) column(kit, across(lane), 2, 1.9);
    const tray = group(kit, [0, 0.3, 2], kit.box(1.7, 0.25, 1.7, COLORS.blue), ...[[0.8, 0, 0.12, 1.7], [-0.8, 0, 0.12, 1.7], [0, 0.8, 1.7, 0.12], [0, -0.8, 1.7, 0.12]].map(([x, z, w, d]) => kit.box(w, 0.6, d, COLORS.blue, x, 0.25, z)));
    const shapes = game.things.map(({ stone }) => stone
      ? group(kit, [0, 0, 2], kit.box(0.9, 0.9, 0.9, COLORS.coral), kit.box(0.95, 0.2, 0.95, COLORS.deep))
      : group(kit, [0, 0, 2], coin(kit, 0.65), kit.box(0.4, 0.4, 0.4, COLORS.cream)));
    const end = finale(kit), caught = new Set();
    let x = 0, clock = 0;
    return {
      draw(ahead, dt) {
        clock += dt;
        x += (across(game.lane) - x) * Math.min(1, dt * 20);
        tray.position.set(...kit.at(x, 0.3, 2));
        game.things.forEach((thing, i) => {
          const left = FALL - thing.t - (thing.state === 'air' ? ahead * 60 : 0);
          shapes[i].visible = thing.state !== 'caught' && left < FALL && left > -60;
          shapes[i].position.set(...kit.at(across(thing.lane), 0.7 + left * 0.11, 2));
          shapes[i].rotation.y = clock * 2 + i;
          if (thing.state === 'caught' && !caught.has(i)) { caught.add(i); if (!thing.stone) kit.burst(...kit.at(across(thing.lane), 1, 2), COLORS.mustard, 8); }
        });
        end(game, x, 1.5, 2);
      },
    };
  },
};
