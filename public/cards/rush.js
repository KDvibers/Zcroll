// Tap fast: the hero runs up the stairs to the vault, the cop is right behind. Level 2 adds closing gates, level 3 slippery steps.
import { COLORS } from '../palette.js';

const LENGTH = 20, STEP = 0.5, SLIDE = 0.1, GAP = 4, CATCH = 0.7, RISE = 0.18;
const PERIOD = 110, SHUT = 45; // a gate is closed for SHUT of every PERIOD ticks

export default {
  id: 'rush',
  command: 'Беги к сейфу!',
  hint: 'Тапай быстро — герой бежит',
  zcash: 'С Zcash ты сам решаешь, кому показать свой перевод.',
  controls: 'tap',
  seconds: 10,
  twists: ['fast'],

  rules({ random, level }) {
    const gates = [], slick = [];
    if (level === 2) for (let i = 0; i < 3; i++) gates.push({ at: 5.25 + i * 5.5, phase: Math.floor(random() * PERIOD) });
    if (level === 3) { const a = 4 + random() * 2, b = 11 + random() * 2; slick.push([a, a + 2.5], [b, b + 2.5]); }
    const speed = level === 3 ? 0.035 : 0.032;
    return {
      gates, slick, t: 0, last: -99, pos: 0, target: 0, cop: -GAP, speed, bounced: 0, caught: false,
      shut(gate, t = this.t) { return (t + gate.phase) % PERIOD < SHUT; },
      step(action) {
        this.t++;
        if (action === 'tap') {
          this.last = this.t;
          const slow = slick.some(([a, b]) => this.target >= a && this.target < b);
          const next = this.target + (slow ? STEP / 2 : STEP);
          const gate = gates.find(g => this.target < g.at && next >= g.at);
          if (gate && this.shut(gate)) { this.target = Math.max(0, this.target - STEP); this.bounced = this.t; }
          else this.target = next;
        }
        this.pos += Math.max(-SLIDE, Math.min(SLIDE, this.target - this.pos));
        this.cop += this.speed;
        if (this.cop >= this.pos - CATCH) { this.caught = true; return 'lose'; }
        if (this.pos >= LENGTH) return 'win';
      },
    };
  },

  bot(game) {
    if (game.t - game.last < 7) return null;
    const next = game.target + STEP;
    const gate = game.gates.find(g => game.target < g.at && next >= g.at);
    if (gate && game.shut(gate)) return null;
    return 'tap';
  },

  view(kit, game) {
    const { THREE } = kit, Z = 3, h = p => Math.max(0, p) * RISE;
    kit.sky();
    const count = LENGTH + 4;
    for (let i = -4; i <= count; i++) {
      const slippery = game.slick.some(([a, b]) => i >= a && i < b);
      kit.box(2.4, 0.5, 1, slippery ? COLORS.coral : COLORS.stone, 0, h(i) - 0.25, Z - i);
      kit.box(1.9, 0.8, 1, COLORS.clay, 0, h(i) - 0.9, Z - i);
    }
    kit.box(1.6, 1, count + 4, COLORS.sand, 0, h(count / 2) - 1.8, Z - count / 2);
    // The vault on top: a mustard box with a dark mouth and a door that closes.
    const vz = Z - LENGTH - 1.2, vy = h(LENGTH) + 0.2;
    kit.box(2.4, 2, 1.8, COLORS.mustard, 0, vy + 1, vz - 0.3);
    kit.box(1.5, 1.4, 0.1, COLORS.deep, 0, vy + 1, vz + 0.62);
    const door = kit.box(1.5, 1.4, 0.16, COLORS.sand, 0, vy + 1, vz + 0.7);
    door.scale.x = 0.001;
    kit.box(0.3, 0.3, 0.12, COLORS.ink, 0.45, vy + 1, vz + 0.8);
    const gates = game.gates.map(g => {
      const y = h(g.at);
      kit.box(0.35, 1.7, 0.5, COLORS.ink, -1.25, y + 0.85, Z - g.at);
      kit.box(0.35, 1.7, 0.5, COLORS.ink, 1.25, y + 0.85, Z - g.at);
      const slab = kit.box(2.2, 1.4, 0.3, COLORS.coral, 0, y + 0.7, Z - g.at);
      return { gate: g, slab, y, open: 1 };
    });
    const hero = kit.hero('hoodie'), cop = kit.hero('cop');
    hero.figure.rotation.y = cop.figure.rotation.y = Math.PI;
    hero.figure.scale.setScalar(0.8);
    cop.figure.scale.setScalar(0.8);
    let after = 0, shown = false, bounce = 0;

    return {
      draw(ahead, dt) {
        const over = game.caught || game.pos >= LENGTH;
        if (over) after += dt;
        const move = over ? 0 : Math.max(-SLIDE, Math.min(SLIDE, game.target - game.pos));
        const p = game.pos + move * ahead * 60;
        const c = game.cop + (over ? 0 : game.speed * ahead * 60);
        hero.figure.position.set(0, h(p), Z - p);
        cop.figure.position.set(0, h(c), Z - c);
        if (!game.caught) hero.play(game.pos >= LENGTH ? 'wave' : Math.abs(game.target - game.pos) > 0.02 ? 'run' : 'idle');
        else hero.play('fall');
        cop.play(game.caught ? 'idle' : 'run');
        if (game.pos >= LENGTH) door.scale.x = Math.min(1, after * 2.5);
        for (const g of gates) {
          g.open += ((game.shut(g.gate) ? 0 : 1) - g.open) * Math.min(1, dt * 10);
          g.slab.position.y = g.y + 0.7 + g.open * 1.9;
        }
        if (game.bounced && game.bounced !== bounce) { bounce = game.bounced; kit.burst(0, h(p) + 0.5, Z - p - 0.4, COLORS.sand, 6); }
        kit.iso([0, h(p) + 1.5, Z - p - 0.6], 13);
        if (!over || shown) return;
        shown = true;
        kit.burst(0, h(p) + 1, Z - p, game.caught ? COLORS.coral : COLORS.mustard, 24);
      },
    };
  },
};
