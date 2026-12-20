// Open a safe: tap when the hand is over the green part of the dial.
import { COLORS } from '../palette.js';
import { FACING, finale, group } from './parts.js';

const LOCKS = 4, WIDE = 0.15, MARKS = 30, SPEED = [0.0088, 0.0096, 0.009]; // turns per tick
const wrap = x => x - Math.floor(x);
/** How far two places on the dial are, 0 to 0.5 of a turn. */
const apart = (a, b) => { const d = wrap(a - b); return Math.min(d, 1 - d); };

export default {
  id: 'safe',
  command: 'Crack the safe!',
  hint: ['Tap when the hand is on green', 'The hand changes direction', 'The green part moves too'],
  zcash: 'Only you hold the key to your wallet. If you lose it, nobody can restore it.',
  controls: 'tap',
  seconds: 11,
  twists: ['fast', 'flip'],

  rules({ random, level }) {
    return {
      hand: 0, way: 1, goal: 0.35 + random() * 0.4, opened: 0, end: null,
      step(action) {
        this.hand = wrap(this.hand + this.way * SPEED[level - 1]);
        if (level === 3) this.goal = wrap(this.goal + this.way * 0.0022);
        if (action !== 'tap') return;
        if (apart(this.hand, this.goal) > WIDE / 2) return this.end = 'lose';
        if (++this.opened === LOCKS) return this.end = 'win';
        if (level === 2) this.way *= -1;
        this.goal = wrap(this.hand + this.way * (0.35 + random() * 0.35));
      },
    };
  },

  bot: game => apart(game.hand, game.goal) < 0.02 ? 'tap' : null,

  view(kit, game) {
    kit.iso(kit.at(0, 1.2, 0), 17);
    kit.sky();
    const dial = group(kit, [0, 1.6, 0], kit.box(7, 7, 1.2, COLORS.sand, 0, 0, -0.8), kit.box(6.6, 6.6, 0.3, COLORS.stone, 0, 0, -0.2));
    dial.rotation.y = FACING;
    const spot = (turn, r) => [Math.sin(turn * Math.PI * 2) * r, Math.cos(turn * Math.PI * 2) * r];
    const marks = Array.from({ length: MARKS }, (_, i) => {
      const [x, y] = spot(i / MARKS, 2.6), mark = kit.box(0.4, 0.75, 0.3, COLORS.clay, x, y, 0.15);
      mark.rotation.z = -i / MARKS * Math.PI * 2;
      dial.add(mark);
      return mark;
    });
    const hand = new kit.THREE.Group();
    hand.add(kit.box(0.28, 2.5, 0.25, COLORS.ink, 0, 1.15, 0.5), kit.box(0.9, 0.9, 0.4, COLORS.ink, 0, 0, 0.5), kit.box(0.4, 0.4, 0.5, COLORS.mustard, 0, 0, 0.55));
    const lamps = Array.from({ length: LOCKS }, (_, i) => kit.box(0.55, 0.55, 0.4, COLORS.clay, (i - (LOCKS - 1) / 2) * 0.95, -4.2, 0));
    dial.add(hand, ...lamps);
    const end = finale(kit);
    let opened = 0, after = 0;
    return {
      draw(ahead, dt) {
        hand.rotation.z = -game.hand * Math.PI * 2;
        marks.forEach((mark, i) => mark.material.color.set(apart(i / MARKS, game.goal) <= WIDE / 2 ? COLORS.sage : COLORS.clay));
        lamps.forEach((lamp, i) => lamp.material.color.set(i < game.opened ? COLORS.mustard : COLORS.clay));
        if (game.opened > opened) kit.burst(...kit.at(0, 1.6, 1.5), COLORS.sage, 8);
        opened = game.opened;
        if (game.end === 'win') dial.rotation.y = FACING - Math.min(1, after += dt * 1.5) * 0.9; // the door opens
        end(game, 0, 1.6, 2);
      },
    };
  },
};
