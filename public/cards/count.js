// Coins drop into a vault. How many are inside?
import { COLORS } from '../palette.js';
import { coin, column, finale, group } from './parts.js';

const BEAT = [24, 24, 28], START = 14, AWAY = 10; // ticks per coin, ticks before the first one

export default {
  id: 'count',
  command: 'How many coins?',
  hint: ['Count, then tap the same pile', 'Do not count the red ones', 'Some coins fly out'],
  zcash: 'There will never be more than 21 million ZEC. The network rejects any extra coins.',
  controls: 'pick',
  seconds: 11,
  twists: ['flip'],

  rules({ random, level }) {
    const any = n => Math.floor(random() * n), total = 3 + any(4), moves = Array(total).fill('in');
    if (level === 2) for (let i = 0; i < 2; i++) moves.splice(1 + any(moves.length), 0, 'fake');
    if (level === 3) { moves.splice(2 + any(moves.length - 1), 0, 'out'); moves.push('in'); }
    const near = [[-2, -1, 0], [-1, 0, 1], [0, 1, 2]][any(3)].map(d => total + d); // three answers in a row, shuffled
    const answers = [];
    while (near.length) answers.push(near.splice(any(near.length), 1)[0]);
    return {
      moves, total, answers, beat: BEAT[level - 1], t: 0, picked: null, end: null,
      get ready() { return this.t >= START + moves.length * this.beat + AWAY; },
      step(action) {
        this.t++;
        if (!this.ready || !action?.startsWith('pick:')) return;
        this.picked = Number(action.slice(5));
        return this.end = answers[this.picked] === total ? 'win' : 'lose';
      },
    };
  },

  bot: game => game.ready ? `pick:${game.answers.indexOf(game.total)}` : null,

  view(kit, game) {
    const HIGH = 0.36, TOP = 2.6;
    kit.iso(kit.at(0, 2.4, 0), 19.5);
    kit.sky();
    const vault = group(kit, [0, 0, -2.5], kit.box(3, 12, 3, COLORS.sand, 0, -6, 0), kit.box(2.9, 2.4, 2.9, COLORS.blue, 0, 1.2, 0), kit.box(3.1, 0.25, 3.1, COLORS.ink, 0, 2.4, 0), kit.box(1.5, 0.3, 1.5, COLORS.deep, 0, 2.42, 0));
    const flying = game.moves.map(move => {
      const made = group(kit, [0, 0, -2.5], coin(kit, 0.6, move === 'fake' ? COLORS.coral : COLORS.mustard, 0.4), kit.box(0.35, 0.45, 0.35, COLORS.cream));
      return made;
    });
    const piles = game.answers.map((size, id) => {
      const across = (id - 1) * 3, place = column(kit, across, 4.5, 1.95, id);
      const coins = Array.from({ length: size }, (_, i) => { const c = coin(kit, 0.66, i % 2 ? COLORS.cream : COLORS.mustard, HIGH - 0.05); c.position.y = HIGH * (i + 0.5); return c; });
      place.pad.add(...coins);
      return { ...place, coins, across, size };
    });
    const end = finale(kit);
    let shake = 0, landed = 0, clock = 0;
    return {
      draw(ahead, dt) {
        clock += dt;
        flying.forEach((mesh, i) => {
          const k = (game.t + ahead * 60 - START - i * game.beat) / game.beat, out = game.moves[i] === 'out';
          mesh.visible = k >= 0 && k < 1;
          if (!mesh.visible) return;
          mesh.position.set(...kit.at(out ? k * 3 : 0, out ? TOP + 4 * k - 2 * k * k : TOP + 5 * (1 - k * k), -2.5));
          mesh.rotation.y = clock * 5;
          if (i >= landed && k > 0.9) { landed = i + 1; shake = 1; }
        });
        shake = Math.max(0, shake - dt * 6);
        vault.scale.y = 1 - shake * 0.04;
        piles.forEach((pile, id) => {
          for (const c of pile.coins) c.visible = game.ready; // the answers come when the last coin is in
          pile.paint(game.picked === id ? (game.end === 'win' ? COLORS.sage : COLORS.coral) : game.end && pile.size === game.total ? COLORS.sage : COLORS.stone);
        });
        end(game, piles[game.picked ?? 0].across, 2, 4.5);
      },
      pick: (x, y) => game.ready ? kit.pick(x, y, piles.map(p => p.pad)) : null,
    };
  },
};
