// Run while the guard looks away, stand still while he looks at you.
import { COLORS } from '../palette.js';

const GOAL = 17, SPEED = 5.2, TURN = 16, GRACE = 9;

export default {
  id: 'freeze',
  command: 'Freeze!',
  hint: 'Hold to run, let go to stop',
  zcash: 'Everyone can see a transparent payment. Outsiders cannot see inside a shielded one.',
  controls: 'hold',
  seconds: 11,
  twists: ['fast', 'flip'],

  rules({ random, level }) {
    return {
      at: 0, running: false, seen: false,
      turn: 0, // 0: back to the player, 1: looks at the player
      watching: false, left: 70 + random() * 40, fake: false, spotted: 0,
      step(action) {
        if (action === 'press') this.running = true;
        if (action === 'release') this.running = false;
        if (--this.left <= 0) {
          // From level 2 the guard sometimes only pretends to turn.
          if (!this.watching && !this.fake && level > 1 && random() < 0.35) { this.fake = true; this.left = 12; }
          else if (this.fake) { this.fake = false; this.left = 25 + random() * 45; }
          else { this.watching = !this.watching; this.left = this.watching ? 40 + random() * 35 : 48 + random() * 60 - level * 8; }
        }
        const goal = this.watching ? 1 : this.fake ? 0.45 : 0, move = 1 / TURN;
        this.turn = this.turn < goal ? Math.min(goal, this.turn + move) : Math.max(goal, this.turn - move);
        if (this.running) this.at += SPEED / 60;
        this.spotted = this.running && this.turn === 1 ? this.spotted + 1 : 0;
        if (this.spotted > GRACE) { this.seen = true; return 'lose'; }
        if (this.at >= GOAL) return 'win';
      },
    };
  },

  bot(game) {
    const go = game.turn === 0 || (!game.watching && game.turn < 0.3);
    return go === game.running ? null : go ? 'press' : 'release';
  },

  view(kit, game) {
    const END = -GOAL - 1.5, SIGNAL = [COLORS.sage, COLORS.mustard, COLORS.coral];
    kit.iso([0, 1.6, -9.5], 25, 0.32);
    kit.sky();
    for (let i = 0; i < 12; i++) kit.box(2.4, 0.5, 2, i % 2 ? COLORS.sand : COLORS.stone, 0, -0.25, 1.5 - i * 2 - 1); // a path of tiles
    for (const [x, z, h] of [[-3.4, -2, 2.4], [-3.6, -8, 4], [-3.3, -13, 1.6], [3.4, -5, 3.2], [3.6, -11, 1.8], [3.3, -16, 4.6]]) {
      kit.box(1.4, h, 1.4, COLORS.sand, x, h / 2 - 1.2, z); // quiet columns on both sides
      kit.box(1.6, 0.25, 1.6, COLORS.stone, x, h - 1.08, z);
    }
    kit.box(3, 0.9, 3, COLORS.clay, 0, 0.45 - 0.5, END); // the guard's plinth
    kit.box(3.2, 0.2, 3.2, COLORS.stone, 0, 0.5, END);
    for (const x of [-1.4, 1.4]) kit.box(0.3, 0.9, 0.3, COLORS.mustard, x, 0.45, -GOAL);
    kit.box(2.4, 0.03, 0.3, COLORS.mustard, 0, 0.02, -GOAL);
    kit.box(0.2, 2.8, 0.2, COLORS.ink, 1.9, 1.4, END);
    const eye = kit.box(0.7, 0.7, 0.7, SIGNAL[0], 1.9, 3.1, END, { glow: true });
    const hero = kit.hero('girl'), guard = kit.hero('cop');
    hero.figure.rotation.y = Math.PI;
    guard.figure.position.set(0, 0.6, END);
    guard.figure.scale.setScalar(1.3);
    return {
      draw(ahead) {
        hero.figure.position.z = -game.at - (game.running ? SPEED * ahead : 0);
        hero.play(game.seen ? 'fall' : game.at >= GOAL ? 'wave' : game.running ? 'run' : 'idle', 0.06);
        guard.play(game.seen ? 'run' : 'idle');
        guard.figure.rotation.y = Math.PI * (1 - game.turn);
        eye.material.color.set(SIGNAL[game.turn === 1 ? 2 : game.turn > 0 ? 1 : 0]);
      },
    };
  },
};
