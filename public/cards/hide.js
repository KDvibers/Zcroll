// Drive a car past watchtowers. Only a solid roof hides it: a swipe changes the lane.
import { COLORS } from '../palette.js';

const LANES = [-2.5, 0, 2.5], GATES = 6, GAP = 9.5, FIRST = 12, MOVE = 8; // MOVE: ticks to change the lane
const SLIDE_FROM = -12.5, SLIDE_TO = -7; // level 2: where on the road a roof moves to another lane

export default {
  id: 'hide',
  command: 'Hide the car!',
  hint: ['Swipe to get under a roof', 'The roofs move', 'Glass does not hide you'],
  zcash: 'Zcash has transparent and shielded addresses. Only shielded ones hide a payment.',
  controls: 'swipe',
  seconds: 10,
  twists: ['fast', 'dark'],

  rules({ random, level }) {
    const any = n => Math.floor(random() * n), speed = 8 + level * 0.5, gates = [];
    let last = 1; // the car starts in the middle, so the first roof is never there
    for (let i = 0; i < GATES; i++) {
      const lane = (last + 1 + any(2)) % 3;
      const from = level === 2 ? (lane === 1 ? any(2) * 2 : 1) : lane; // the lane before it slides
      const glass = level === 3 ? [0, 1, 2].filter(l => l !== lane && (l === last || random() < 0.5)) : [];
      gates.push({ z: -FIRST - i * GAP, lane, from, glass });
      last = lane;
    }
    return {
      gates, speed, lane: 1, from: 1, move: MOVE, seen: null, passed: 0,
      get x() { return LANES[this.from] + (LANES[this.lane] - LANES[this.from]) * this.move / MOVE; },
      /** Where the solid roof of a gate stands now. */
      roof(gate) {
        const k = Math.min(1, Math.max(0, (gate.z - SLIDE_FROM) / (SLIDE_TO - SLIDE_FROM)));
        return LANES[gate.from] + (LANES[gate.lane] - LANES[gate.from]) * k;
      },
      step(action) {
        if (this.move < MOVE) this.move++;
        const way = { left: -1, up: -1, right: 1, down: 1 }[action], next = this.lane + way;
        if (way && next >= 0 && next < LANES.length) Object.assign(this, { from: this.lane, lane: next, move: this.move < MOVE ? MOVE - this.move : 0 });
        for (const gate of gates) {
          const before = gate.z;
          gate.z += speed / 60;
          if (before >= 0 || gate.z < 0) continue;
          if (Math.abs(this.x - this.roof(gate)) > 1) { this.seen = gate; return 'lose'; }
          this.passed++;
        }
        if (gates[GATES - 1].z > 3) return 'win';
      },
    };
  },

  bot(game) {
    const gate = game.gates.find(g => g.z < 0);
    if (!gate || game.move < MOVE || gate.lane === game.lane || game.gates.some(g => g.z >= 0 && g.z < 1)) return null;
    return gate.lane < game.lane ? 'left' : 'right';
  },

  view(kit, game) {
    const { THREE } = kit, CAR_Z = 4; // the road runs up and to the right, the car stays at CAR_Z
    kit.iso(kit.at(-0.5, 2.4, 0), 24);
    kit.sky();
    const road = kit.add(new THREE.Group()), TILE = 2.5;
    for (let i = 0; i < 18; i++) for (const [l, x] of LANES.entries()) {
      road.add(kit.box(2.4, 1.2, 2.4, (i + l) % 2 ? COLORS.sand : COLORS.stone, x, -0.6, 17 - i * TILE));
    }

    const car = kit.add(new THREE.Group());
    car.add(
      kit.box(1.25, 0.5, 2.1, COLORS.coral, 0, 0.55, 0), kit.box(1.05, 0.5, 1.1, COLORS.cream, 0, 1.02, 0.15),
      kit.box(0.8, 0.26, 1.14, COLORS.ink, 0, 1, 0.15), kit.box(1.09, 0.26, 0.7, COLORS.ink, 0, 1, 0.15),
      kit.box(0.3, 0.16, 0.08, COLORS.cream, -0.38, 0.6, 1.06), kit.box(0.3, 0.16, 0.08, COLORS.cream, 0.38, 0.6, 1.06),
      kit.box(0.3, 0.16, 0.08, COLORS.mustard, -0.38, 0.6, -1.06), kit.box(0.3, 0.16, 0.08, COLORS.mustard, 0.38, 0.6, -1.06),
    );
    for (const x of [-0.55, 0.55]) for (const z of [-0.65, 0.7]) car.add(kit.box(0.26, 0.5, 0.5, COLORS.deep, x, 0.28, z));
    car.position.z = CAR_Z;

    function makeRoof(solid) {
      const group = new THREE.Group(), paint = solid ? COLORS.sage : COLORS.blue;
      for (const x of [-1, 1]) for (const z of [-1, 1]) group.add(kit.box(0.2, 1.9, 0.2, solid ? COLORS.stone : COLORS.blue, x, 0.95, z));
      if (solid) group.add(kit.box(2.4, 0.3, 2.6, paint, 0, 2.05, 0), kit.box(1.7, 0.3, 1.9, paint, 0, 2.35, 0), kit.box(0.9, 0.3, 1.1, paint, 0, 2.65, 0));
      else group.add(kit.box(2.4, 0.16, 2.6, paint, 0, 1.98, 0, { opacity: 0.35 }));
      return group;
    }
    const gates = game.gates.map(gate => {
      const group = kit.add(new THREE.Group()), roof = makeRoof(true);
      group.add(roof);
      for (const lane of gate.glass) { const glass = makeRoof(false); glass.position.x = LANES[lane]; group.add(glass); }
      // The watcher: a tower with one eye that looks along its row of tiles.
      group.add(kit.box(1.3, 5, 1.3, COLORS.clay, -5.2, 1.3, 0), kit.box(1.7, 0.3, 1.7, COLORS.stone, -5.2, 3.9, 0));
      const eye = kit.add(new THREE.Group());
      eye.add(kit.box(1.1, 1.1, 1.1, COLORS.cream, 0, 0, 0), kit.box(0.1, 0.7, 0.7, COLORS.ink, 0.56, 0, 0), kit.box(0.1, 0.3, 0.3, COLORS.coral, 0.6, 0, 0));
      eye.position.set(-5.2, 4.6, 0);
      const ray = kit.box(7.4, 0.04, 1.3, COLORS.mustard, 0, 0.04, 0, { opacity: 0.5 });
      group.add(eye, ray);
      return { group, roof, eye, ray };
    });

    let clock = 0, done = false, after = 0;
    return {
      draw(ahead, dt) {
        clock += dt;
        const over = game.seen || game.passed === GATES, way = game.passed === GATES && !game.seen ? after * 12 : 0;
        road.position.z = (FIRST + game.gates[0].z + (game.seen ? 0 : game.speed * ahead)) % (TILE * 2);
        game.gates.forEach((gate, i) => {
          const { group, roof, eye, ray } = gates[i];
          group.position.z = CAR_Z + gate.z + (game.seen ? 0 : game.speed * ahead);
          group.visible = group.position.z > -26 && group.position.z < 17;
          roof.position.x = game.roof(gate);
          eye.rotation.z = -0.5 + Math.sin(clock * 2 + i) * 0.1;
          if (game.seen === gate) ray.material.color.set(COLORS.coral);
        });
        car.position.x = game.x;
        car.position.y = Math.abs(Math.sin(clock * 14)) * 0.05;
        car.rotation.y = (game.from - game.lane) * Math.sin(game.move / MOVE * Math.PI) * 0.3;
        if (!over) return;
        after += dt;
        if (game.seen) car.position.y = Math.max(0, Math.sin(Math.min(1, after * 3) * Math.PI)) * 0.8; // it jumps, caught
        else if (after > 0.1) car.position.z = CAR_Z - way;
        if (done) return;
        done = true;
        kit.burst(car.position.x, 1.6, CAR_Z, game.seen ? COLORS.coral : COLORS.mustard);
      },
    };
  },
};
