// Fly a sealed letter through gaps between columns: hold to climb, let go to sink.
import { COLORS } from '../palette.js';

const X = -2.2, FIRST = 7, GAP = 6.4, GATES = 4, SPEED = 4.3, PULL = 17, FASTEST = 5.2, EDGE = 6.4, CALM = 40;
const WIDE = 1.1, TALL = 0.4, OPENING = [4.6, 4.8, 4.8]; // WIDE: a column and the letter touch closer than this

export default {
  id: 'fly',
  command: 'Fly through!',
  hint: ['Hold to rise, let go to sink', 'The gaps move', 'Reversed: hold to sink'],
  zcash: 'A shielded payment travels over a public network, but outsiders cannot see inside.',
  controls: 'hold',
  seconds: 10,
  twists: ['fast'],

  rules({ random, level }) {
    const opening = OPENING[level - 1];
    let y = 0;
    const gates = Array.from({ length: GATES }, (_, i) => {
      // The next gap is always at another height, but never too far to reach.
      y += (1.2 + random() * 1.6) * (y > 1 || y > -1 && random() < 0.5 ? -1 : 1);
      return { x: FIRST + i * GAP, y, way: random() < 0.5 ? -1 : 1, drift: level === 2 ? 0.8 + random() * 0.4 : 0 };
    });
    return {
      gates, opening, y: 0, v: 0, holding: false, calm: CALM, hit: false, passed: 0, sign: level === 3 ? -1 : 1,
      step(action) {
        if (action === 'press') this.holding = true;
        if (action === 'release') this.holding = false;
        if (this.holding) this.calm = 0; // the letter hangs in the air for a moment, until the first touch
        if (this.calm) this.calm--;
        else {
          this.v += (this.holding ? PULL : -PULL) * this.sign / 60;
          this.v = Math.max(-FASTEST, Math.min(FASTEST, this.v));
          this.y += this.v / 60;
        }
        if (Math.abs(this.y) > EDGE) { this.hit = true; return 'lose'; }
        for (const gate of gates) {
          const before = gate.x;
          gate.x -= SPEED / 60;
          gate.y += gate.way * gate.drift / 60;
          if (Math.abs(gate.y) > 2.6) gate.way = gate.y > 0 ? -1 : 1;
          if (Math.abs(gate.x - X) < WIDE && Math.abs(this.y - gate.y) > opening / 2 - TALL) { this.hit = true; return 'lose'; }
          if (before >= X - WIDE && gate.x < X - WIDE) this.passed++;
        }
        if (this.passed === GATES) return 'win';
      },
    };
  },

  bot(game) {
    const gate = game.gates.find(g => g.x > X - WIDE);
    const up = gate && game.y + game.v * 0.22 < gate.y + gate.way * gate.drift * 0.15, hold = up === (game.sign > 0);
    return hold === game.holding ? null : hold ? 'press' : 'release';
  },

  view(kit, game) {
    const { THREE } = kit, LONG = 16;
    kit.iso(kit.at(0, 0.6, 0), 19);
    kit.sky();
    const gates = game.gates.map((_, i) => {
      const column = side => { // a tall column with a wide stone at the edge of the gap
        const group = kit.add(new THREE.Group());
        group.add(kit.box(1.3, LONG, 1.3, i % 2 ? COLORS.clay : COLORS.sand, 0, side * (LONG / 2 + 0.4), 0), kit.box(1.7, 0.45, 1.7, COLORS.stone, 0, side * 0.225, 0));
        return group;
      };
      return { low: column(-1), high: column(1) };
    });
    const letter = kit.add(new THREE.Group());
    const wings = [1, -1].map(side => {
      const wing = new THREE.Group();
      wing.add(kit.box(0.6, 0.5, 0.1, COLORS.blue, side * 0.3, 0.05, 0), kit.box(0.4, 0.3, 0.1, COLORS.blue, side * 0.75, 0.1, 0));
      wing.position.set(side * 0.65, 0.15, -0.05);
      return wing;
    });
    letter.add(
      kit.box(1.3, 0.85, 0.16, COLORS.cream), kit.box(0.95, 0.1, 0.2, COLORS.clay, 0, 0.26, 0), kit.box(0.6, 0.1, 0.2, COLORS.clay, 0, 0.12, 0),
      kit.box(0.3, 0.3, 0.24, COLORS.coral, 0, -0.08, 0), ...wings,
    );
    letter.rotation.y = Math.PI / 4;
    let clock = 0, after = 0, done = false;

    return {
      draw(ahead, dt) {
        clock += dt;
        const won = game.passed === GATES, going = game.hit || won ? 0 : ahead;
        if (game.hit || won) after += dt;
        game.gates.forEach((gate, i) => {
          const { low, high } = gates[i], x = gate.x - SPEED * going;
          low.visible = high.visible = Math.abs(x) < 9;
          low.position.set(...kit.at(x, gate.y - game.opening / 2));
          high.position.set(...kit.at(x, gate.y + game.opening / 2));
        });
        const fall = game.hit ? after * after * 12 : 0;
        letter.position.set(...kit.at(X + (won ? after * 9 : 0), game.y + game.v * going - fall, 0));
        letter.rotation.z = game.hit ? -after * 5 : game.v * 0.06;
        wings.forEach((wing, i) => { wing.rotation.z = (i ? -1 : 1) * (0.25 + Math.sin(clock * (game.holding ? 26 : 10)) * 0.5); });
        if (done || !game.hit && !won) return;
        done = true;
        kit.burst(letter.position.x, letter.position.y, letter.position.z, game.hit ? COLORS.coral : COLORS.mustard);
      },
    };
  },
};
