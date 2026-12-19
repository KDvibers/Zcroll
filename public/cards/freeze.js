// Run while the guard looks away, stand still while he looks at you.
const GOAL = 17, SPEED = 5.2, TURN = 16, GRACE = 9;

export default {
  id: 'freeze',
  command: 'Замри!',
  hint: 'Держи: бежать. Отпусти: стоять',
  zcash: 'Открытый перевод видят все. Скрытый не видит никто посторонний.',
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
    kit.street({});
    kit.camera([2.6, 4.2, 9], [0.2, 1.5, -6], 50);
    const hero = kit.hero('girl'), guard = kit.hero('cop'), eye = kit.box(0.5, 0.5, 0.5, '#36d06b', 0, 3.1, -GOAL - 1.5, { glow: true });
    hero.figure.rotation.y = Math.PI;
    guard.figure.position.z = -GOAL - 1.5;
    guard.figure.scale.setScalar(1.35);
    for (const x of [-2.6, 2.6]) kit.box(0.3, 0.9, 0.3, '#ffc21f', x, 0.45, -GOAL);
    kit.box(5.2, 0.02, 0.35, '#ffffff', 0, 0.02, -GOAL);
    return {
      draw(ahead) {
        hero.figure.position.z = -game.at - (game.running ? SPEED * ahead : 0);
        hero.play(game.seen ? 'fall' : game.at >= GOAL ? 'wave' : game.running ? 'run' : 'idle', 0.06);
        guard.play(game.seen ? 'run' : 'idle');
        guard.figure.rotation.y = Math.PI * (1 - game.turn);
        eye.material.color.set(game.turn === 1 ? '#ff2b3a' : game.turn > 0 ? '#ffc21f' : '#36d06b');
        eye.rotation.y += 0.05;
      },
    };
  },
};
