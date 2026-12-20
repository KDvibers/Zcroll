// Find the equal things two by two. On higher levels boxes cover them.
import { COLORS } from '../palette.js';
import { coin, column, finale } from './parts.js';

const PAIRS = [3, 3, 4], SEEN = 120; // ticks before the boxes come down

export default {
  id: 'pairs',
  command: 'Find the pairs!',
  hint: ['Tap two things that match', 'Remember: they will be covered', 'More things now'],
  zcash: 'One wallet can have many shielded addresses. Outsiders cannot tell they are all yours.',
  controls: 'pick',
  seconds: 12,
  twists: ['flip'],

  rules({ random, level }) {
    const count = PAIRS[level - 1], kinds = [0, 1, 2, 3].slice(0, count).flatMap(k => [k, k]), things = [];
    while (kinds.length) things.push({ kind: kinds.splice(Math.floor(random() * kinds.length), 1)[0], found: false });
    return {
      things, t: 0, first: null, wrong: null, end: null,
      /** Is the thing under a box now? */
      covered(id) { return level > 1 && this.t > SEEN && !things[id].found && this.first !== id && !this.end; },
      step(action) {
        this.t++;
        const id = action?.startsWith('pick:') ? Number(action.slice(5)) : -1, thing = things[id];
        if (!thing || thing.found || id === this.first) return;
        if (this.first === null) { this.first = id; return; }
        if (things[this.first].kind !== thing.kind) { this.wrong = id; return this.end = 'lose'; }
        thing.found = things[this.first].found = true;
        this.first = null;
        if (things.every(t => t.found)) return this.end = 'win';
      },
    };
  },

  bot({ things, first }) {
    const open = things.findIndex((t, i) => !t.found && i !== first && (first === null || t.kind === things[first].kind));
    return open < 0 ? null : `pick:${open}`;
  },

  view(kit, game) {
    const { THREE } = kit, rows = game.things.length / 2, BACK = rows === 4 ? 3.9 : 4.8;
    kit.iso(kit.at(0, 1.5, 0), 19.5);
    kit.sky();
    const shape = (geometry, color, y) => { const mesh = kit.mesh(geometry, color); mesh.position.y = y; return mesh; };
    const MAKE = [
      () => { const c = coin(kit, 0.7, COLORS.mustard, 0.3, true); c.position.y = 0.8; return [c, kit.box(0.4, 0.4, 0.4, COLORS.cream, 0, 0.8, 0)]; },
      () => [shape(new THREE.ConeGeometry(0.85, 1.7, 6), COLORS.sage, 1.05), kit.box(0.3, 0.3, 0.3, COLORS.clay, 0, 0.1, 0)],
      () => [shape(new THREE.OctahedronGeometry(0.85), COLORS.coral, 0.9)],
      () => [kit.box(0.9, 1.3, 0.9, COLORS.blue, 0, 0.65, 0), kit.box(1.15, 0.25, 1.15, COLORS.ink, 0, 1.4, 0)],
    ];
    const places = game.things.map(({ kind }, id) => {
      const across = id % 2 ? 2.5 : -2.5, near = (Math.floor(id / 2) - (rows - 1) / 2) * BACK;
      const place = column(kit, across, near, 2.3, id), thing = new THREE.Group(), cover = new THREE.Group();
      thing.add(...MAKE[kind]());
      thing.rotation.y = Math.PI / 4;
      cover.add(kit.box(1.75, 1.8, 1.75, COLORS.sand, 0, 0.9, 0), kit.box(1.8, 0.2, 1.8, COLORS.clay, 0, 1.2, 0));
      place.pad.add(thing, cover);
      return { ...place, thing, cover, across, near, down: 0 };
    });
    const end = finale(kit);
    let clock = 0;
    return {
      draw(ahead, dt) {
        clock += dt;
        places.forEach((p, id) => {
          const { found } = game.things[id], picked = game.first === id;
          p.down += ((game.covered(id) ? 1 : 0) - p.down) * Math.min(1, dt * 12);
          p.cover.visible = p.down > 0.03;
          p.cover.scale.setScalar(Math.max(0.01, p.down));
          p.thing.visible = p.down < 0.9;
          p.thing.position.y = picked ? 0.3 + Math.sin(clock * 8) * 0.12 : 0;
          p.paint(game.wrong === id ? COLORS.coral : found ? COLORS.sage : picked ? COLORS.mustard : COLORS.stone);
        });
        const at = places[game.wrong ?? 0];
        end(game, game.end === 'win' ? 0 : at.across, 2, game.end === 'win' ? 0 : at.near);
      },
      pick: (x, y) => kit.pick(x, y, places.map(p => p.pad)),
    };
  },
};
