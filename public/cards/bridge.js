// Hold to grow a bridge, let go to drop it: it must end on the next platform.
import { COLORS } from '../palette.js';
import { FACING, finale, group } from './parts.js';

const EDGE = -2.4, GROW = 0.055, LONGEST = 6.5, STAGES = 3, WALK = 46, WIDE = [1.7, 1.2, 1.6]; // WIDE: the next platform

export default {
  id: 'bridge',
  command: 'Build a bridge!',
  hint: ['Hold to grow it, let go to drop it', 'The platform is narrower', 'The platform moves'],
  zcash: 'You can move coins from a transparent address to a shielded one. It is called shielding.',
  controls: 'hold',
  seconds: 12,
  twists: ['fast'],

  rules({ random, level }) {
    const wide = WIDE[level - 1], next = () => 1.4 + random() * 2.2;
    return {
      wide, gap: next(), way: 1, stage: 0, length: 0, growing: false, holding: false, wait: 0, end: null,
      step(action) {
        if (action === 'press') this.holding = true;
        if (action === 'release') this.holding = false;
        if (this.wait) { // the hero walks over, then the next gap comes
          if (--this.wait) return;
          if (++this.stage === STAGES) return this.end = 'win';
          Object.assign(this, { gap: next(), length: 0 });
          return;
        }
        if (level === 3) {
          this.gap += this.way * 0.012;
          if (this.gap > 3.6 || this.gap < 1.4) this.way = this.gap > 3 ? -1 : 1;
        }
        if (this.holding) {
          this.growing = true;
          this.length += GROW;
          if (this.length > LONGEST) return this.end = 'lose';
        } else if (this.growing) {
          this.growing = false;
          if (this.length < this.gap || this.length > this.gap + wide) return this.end = 'lose';
          this.wait = WALK;
        }
      },
    };
  },

  bot(game) {
    if (game.wait) return game.holding ? 'release' : null;
    if (!game.holding) return game.growing ? null : 'press';
    return game.length >= game.gap + game.wide / 2 ? 'release' : null;
  },

  view(kit, game) {
    kit.iso(kit.at(0, 1, 0), 18);
    kit.sky();
    // Platforms face the player, so their edges are exactly where the rules say.
    const platform = (wide, color) => {
      const made = group(kit, [0, 0, 0], kit.box(wide, 12, 2, color, 0, -6, 0), kit.box(wide, 0.35, 2.2, COLORS.stone, 0, -0.15, 0));
      made.rotation.y = FACING;
      return made;
    };
    const start = platform(2.2, COLORS.sand), goal = platform(game.wide, COLORS.clay);
    start.position.set(...kit.at(EDGE - 1.1));
    const flag = kit.box(0.2, 0.06, 2.2, COLORS.coral, 0, 0.06, 0);
    goal.add(flag);
    const bar = kit.box(1, 0.2, 0.9, COLORS.blue, 0.5, 0, 0), bridge = group(kit, [EDGE, 0.1, 0], bar);
    const hero = kit.hero('girl'), end = finale(kit);
    let turn = Math.PI / 2, fall = 0;
    bridge.rotation.order = 'YXZ';
    return {
      draw(ahead, dt) {
        const { gap, length, wide, growing, wait } = game, down = wait || game.end || !length ? 1 : 0;
        goal.position.set(...kit.at(EDGE + gap + wide / 2));
        bridge.visible = length > 0.01;
        bar.scale.x = length;
        bar.position.x = length / 2;
        turn = growing || !length ? Math.PI / 2 : Math.max(0, turn - dt * 9 * down);
        const lost = game.end === 'lose';
        if (lost && turn === 0) fall += dt;
        bridge.rotation.set(0, FACING, turn - (lost ? Math.min(1.4, fall * 4) : 0));
        const k = wait ? Math.min(1, Math.max(0, (WALK - wait - 10) / (WALK - 14))) : game.end === 'win' ? 1 : 0;
        hero.figure.position.set(...kit.at(EDGE - 0.6 + k * (gap + wide / 2 + 0.6), 0.05, 0));
        hero.figure.rotation.y = wait ? Math.PI * 0.75 : FACING;
        hero.play(game.end === 'win' ? 'wave' : lost ? 'fall' : k > 0 && k < 1 ? 'run' : 'idle');
        end(game, lost ? EDGE + length : EDGE + gap + wide / 2, 1.5, 0);
      },
    };
  },
};
