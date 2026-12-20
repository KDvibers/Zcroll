// Roll the coin through the shadow. Spotlights light up some lanes; a swipe moves the coin to a dark one.
import { COLORS } from '../palette.js';

const LANES = [-1.5, 0, 1.5], ROWS = [2, -1.5, -5, -8.5], START = 5, GOAL = -11.2, WAIT = 20, SPEED = 0.055;
const NEAR = 1.2, REVEAL = 4.2; // a light catches the coin NEAR metres around its row; level 3 shows a row REVEAL metres ahead

export default {
  id: 'shadow',
  command: 'Into the shadow!',
  hint: 'Swipe away from the light',
  zcash: 'A shielded Zcash payment stays in the shadow: its amount and addresses are hidden.',
  controls: 'swipe',
  seconds: 7,
  twists: ['fast', 'flip'],

  rules({ random, level }) {
    const any = n => Math.floor(random() * n);
    // Level 1: one lane of each row is lit. Level 2 and 3: two are lit, only one stays dark.
    const pattern = (dark, lit) => LANES.map((_, lane) => level === 1 ? lane === lit : lane !== dark);
    const rows = ROWS.map((z, i) => {
      const dark = i === 0 ? [0, 2][any(2)] : any(3), lit = i === 0 ? 1 : any(3); // the first row always lights the start lane
      const row = { z, lit: pattern(dark, lit), swap: null, next: null, shown: level === 3 ? null : -8 }; // shown: the tick a row's lights came on
      if (level === 2 && i > 0) { // level 2: the light moves once, a moment before the coin gets there
        const reach = WAIT + (START - z - NEAR) / SPEED;
        row.swap = Math.floor(reach) - 40 - any(25);
        row.next = pattern((dark + 1 + any(2)) % 3);
      }
      return row;
    });
    return {
      rows, lane: 1, from: 1, moved: -99, t: 0, z: START, seen: null,
      step(action) {
        this.t++;
        if (action === 'left' || action === 'right') {
          const lane = Math.min(2, Math.max(0, this.lane + (action === 'right' ? 1 : -1)));
          if (lane !== this.lane) { this.from = this.lane; this.lane = lane; this.moved = this.t; }
        }
        if (this.t > WAIT) this.z = START - (this.t - WAIT) * SPEED;
        for (const [i, row] of rows.entries()) {
          if (this.t === row.swap) row.lit = row.next;
          if (row.shown === null && this.z - row.z < REVEAL) row.shown = this.t; // level 3: rows appear late, out of the dark
          if (row.lit[this.lane] && Math.abs(this.z - row.z) < NEAR) { this.seen = i; return 'lose'; }
        }
        if (this.z <= GOAL) return 'win';
      },
    };
  },

  bot: game => {
    const row = game.rows.find(r => game.z > r.z - NEAR && game.z - r.z < 3.2);
    if (!row?.lit[game.lane]) return null;
    const dark = [0, 1, 2].filter(lane => !row.lit[lane]).sort((a, b) => Math.abs(a - game.lane) - Math.abs(b - game.lane))[0];
    return dark > game.lane ? 'right' : 'left';
  },

  view(kit, game) {
    const { THREE } = kit, ease = k => k * k * (3 - 2 * k), clamp = k => Math.min(1, Math.max(0, k));
    kit.iso([0, 0.6, -3.2], 19, 0.18);
    kit.sky();
    // A dark road of three lanes floating in the void.
    kit.box(5.4, 0.5, 21, COLORS.stone, 0, -0.25, -3);
    kit.box(4.6, 0.8, 20, COLORS.clay, 0, -0.9, -3);
    kit.box(3.4, 0.6, 18, COLORS.coral, 0, -1.6, -3);
    kit.box(4.6, 0.04, 20.4, COLORS.ink, 0, 0.02, -3);
    for (const x of [-0.75, 0.75]) kit.box(0.06, 0.05, 20.4, COLORS.deep, x, 0.04, -3);
    // The goal: a dark gate at the far end.
    kit.box(0.6, 3, 0.8, COLORS.deep, -2.4, 1.5, GOAL - 0.8);
    kit.box(0.6, 3, 0.8, COLORS.deep, 2.4, 1.5, GOAL - 0.8);
    kit.box(5.4, 0.7, 0.8, COLORS.deep, 0, 3.3, GOAL - 0.8);
    // Each light: a pale beam from above and a bright patch on the lane.
    const lights = game.rows.map(row => LANES.map(x => {
      const patch = kit.box(1.4, 0.03, NEAR * 2 - 0.2, COLORS.sun, x, 0.05, row.z, { glow: true });
      const beam = kit.box(1.3, 6, 1.6, COLORS.sun, x, 3, row.z, { glow: true, opacity: 0.35 });
      beam.material.depthWrite = false;
      return { patch, beam };
    }));
    const coin = kit.mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 16), COLORS.mustard);
    coin.rotation.z = Math.PI / 2;
    coin.rotation.order = 'ZXY';
    let after = 0, shown = false;

    return {
      draw(ahead, dt) {
        const over = game.seen !== null || game.z <= GOAL;
        if (over) after += dt;
        const now = game.t + (over ? after * 60 : ahead * 60), rolling = !over && game.t > WAIT;
        const z = game.z - (rolling ? SPEED * ahead * 60 : 0) - (game.z <= GOAL ? after * 3 : 0);
        const k = ease(clamp((now - game.moved) / 6));
        coin.position.set(LANES[game.from] + (LANES[game.lane] - LANES[game.from]) * k, 0.5, z);
        coin.rotation.x = -(START - z) / 0.45; // it rolls
        for (const [i, row] of game.rows.entries()) {
          const show = row.shown === null ? 0 : clamp((now - row.shown) / 8);
          for (const [lane, { patch, beam }] of lights[i].entries()) {
            const on = row.lit[lane] && show > 0, swapping = row.swap !== null && now > row.swap - 18 && now < row.swap && row.next[lane] !== row.lit[lane];
            const blink = swapping ? (Math.floor(now / 4) % 2 ? 0.4 : 1) : 1; // a light about to move blinks
            patch.visible = beam.visible = on || swapping;
            beam.scale.set(1, Math.max(0.001, on ? show * blink : 0.4), 1);
            beam.position.y = 6.2 - 3 * beam.scale.y;
            if (game.seen === i && lane === game.lane) beam.material.color.set(COLORS.coral);
          }
        }
        if (!over || shown) return;
        shown = true;
        kit.burst(coin.position.x, 0.8, coin.position.z, game.seen !== null ? COLORS.coral : COLORS.mustard, 24);
      },
    };
  },
};
