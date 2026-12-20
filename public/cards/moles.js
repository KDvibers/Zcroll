// Whack-a-mole of watchers' eyes: tap each eye to shut a lid over its hole before it sees the coin.
import { COLORS } from '../palette.js';

const HOLES = [[-1.9, -3.6], [1.9, -3.6], [-1.9, 0], [1.9, 0], [-1.9, 3.6], [1.9, 3.6]]; // [across, near]
const NEED = 6, LIFE = 70, POP = 6, WARN = 22, LID = 34;

export default {
  id: 'moles',
  command: 'Закрой глаза!',
  hint: 'Тапай глаза, пока не подсмотрели',
  zcash: 'Ключ просмотра Zcash показывает твои переводы только тем, кому ты его дал.',
  controls: 'pick',
  seconds: 8,
  twists: ['fast'],

  rules({ random, level }) {
    // Level 1: one eye at a time. Level 2: pairs, and some eyes duck and pop up in another hole.
    // Level 3: single eyes again, plus friends with a view key who must be left alone.
    const eyes = [], segs = [];
    const free = (from, to) => HOLES.map((_, i) => i).filter(h => segs.every(s => s.hole !== h || s.to + 12 < from || s.from - 12 > to));
    const place = (from, life, eye, kind) => {
      const holes = free(from, from + life);
      const hole = holes[Math.floor(random() * holes.length)] ?? Math.floor(random() * HOLES.length);
      const seg = { hole, from, to: from + life, eye, kind, last: true };
      segs.push(seg);
      return seg;
    };
    const addEye = at => {
      const eye = { closed: null }, index = eyes.push(eye) - 1;
      if (level === 2 && random() < 0.6) { // ducks after a short look and comes up elsewhere
        const first = place(at, 32, index, 'eye');
        first.last = false;
        const second = place(at + 44, LIFE - 4, index, 'eye');
        if (second.hole === first.hole) second.hole = free(at + 44, at + 44 + LIFE).find(h => h !== first.hole) ?? (first.hole + 1) % HOLES.length;
      } else place(at, LIFE, index, 'eye');
    };
    for (let i = 0; i < NEED; i++) {
      if (level === 2) addEye(30 + Math.floor(i / 2) * 100 + (i % 2) * 16);
      else addEye(30 + i * 64 + Math.floor(random() * 8));
    }
    if (level === 3) for (let i = 0; i < 3; i++) place(52 + i * 120 + Math.floor(random() * 20), 62, -1, 'friend');
    return {
      eyes, segs, t: 0, closedCount: 0, shut: [], lost: null, won: false,
      step(action) {
        this.t++;
        if (action?.startsWith('pick:')) {
          const hole = Number(action.slice(5));
          const seg = segs.find(s => s.hole === hole && s.from + 4 <= this.t && this.t < s.to && (s.kind === 'friend' ? s.hit === undefined : eyes[s.eye].closed === null));
          if (seg?.kind === 'friend') { seg.hit = this.t; this.lost = seg; return 'lose'; }
          if (seg) {
            eyes[seg.eye].closed = this.t;
            this.shut.push({ hole, t: this.t });
            if (++this.closedCount >= NEED) { this.won = true; return 'win'; }
          }
        }
        for (const s of segs) if (s.kind === 'eye' && s.last && s.to === this.t && eyes[s.eye].closed === null) { this.lost = s; return 'lose'; }
      },
    };
  },

  bot(game) {
    const t = game.t + 1;
    const open = game.segs.filter(s => s.kind === 'eye' && s.from + 5 <= t && t < s.to && game.eyes[s.eye].closed === null).sort((a, b) => a.to - b.to);
    return open.length ? `pick:${open[0].hole}` : null;
  },

  view(kit, game) {
    const { THREE } = kit, ease = k => k * k * (3 - 2 * k), clamp = k => Math.min(1, Math.max(0, k));
    const probe = kit.at(1, 0, 0), turn = Math.atan2(-probe[2], probe[0]);
    kit.iso(kit.at(0, 1, -0.8), 11.5);
    kit.sky();
    const world = kit.group(); // local x runs across the screen, local z towards the viewer
    const put = (mesh, x, y, z) => { mesh.position.set(x, y, z); world.add(mesh); return mesh; };
    world.rotation.y = turn;
    put(kit.box(6.6, 0.6, 10.6, COLORS.stone), 0, -0.3, 0);
    put(kit.box(6, 0.9, 10, COLORS.clay), 0, -1.05, 0);
    put(kit.box(4.6, 1, 7.6, COLORS.coral), 0, -2, 0);
    put(kit.box(2.8, 0.8, 4.8, COLORS.sand), 0, -2.9, 0);
    // The coin on a pedestal in the middle.
    put(kit.mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.3, 24), COLORS.sand), 0, 0.15, 0);
    const coin = put(kit.mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 22), COLORS.mustard), 0, 0.95, 0);
    coin.rotation.x = Math.PI / 2;
    const rings = [], hits = [], lids = [];
    for (const [i, [x, z]] of HOLES.entries()) {
      put(kit.mesh(new THREE.CylinderGeometry(1, 1, 0.06, 28), COLORS.sand), x, 0.03, z);
      put(kit.mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.08, 28), COLORS.ink), x, 0.05, z);
      const lid = put(kit.mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.22, 28), COLORS.mustard), x, 0.14, z);
      lid.visible = false;
      lids.push(lid);
      const hit = put(kit.box(2.4, 2.6, 2.4, '#000'), x, 1.1, z); // a big target for a finger
      hit.visible = false;
      hit.userData.id = i;
      hits.push(hit);
    }
    const eye = () => {
      const ball = kit.mesh(new THREE.SphereGeometry(0.55, 18, 14), COLORS.stone);
      const pupil = kit.mesh(new THREE.SphereGeometry(0.27, 12, 8), COLORS.ink);
      pupil.position.z = 0.38;
      const iris = kit.mesh(new THREE.TorusGeometry(0.29, 0.08, 6, 16), COLORS.coral);
      iris.position.z = 0.41;
      const g = kit.group(ball, pupil, iris);
      g.userData.ball = ball;
      return g;
    };
    const friend = () => {
      const ball = kit.mesh(new THREE.SphereGeometry(0.5, 16, 12), COLORS.sage);
      const key = kit.box(0.1, 0.4, 0.1, COLORS.mustard, 0, 0.7, 0);
      const bow = kit.mesh(new THREE.TorusGeometry(0.13, 0.045, 6, 12), COLORS.mustard);
      bow.position.y = 1;
      return kit.group(ball, key, bow);
    };
    const shapes = game.segs.map(s => {
      const shape = s.kind === 'eye' ? eye() : friend();
      shape.rotation.order = 'YXZ';
      shape.visible = false;
      world.add(shape);
      return shape;
    });
    let clock = 0, after = 0, shown = false;

    return {
      draw(ahead, dt) {
        clock += dt;
        const over = !!game.lost || game.won;
        if (over) after += dt;
        const now = game.t + (over ? 0 : ahead * 60);
        for (const [i, s] of game.segs.entries()) {
          const shape = shapes[i], [x, z] = HOLES[s.hole];
          let k = ease(clamp((now - s.from) / POP)) * ease(clamp((s.to - now) / POP));
          const closed = s.kind === 'eye' ? game.eyes[s.eye].closed : null;
          if (closed !== null) k = now < s.from ? 0 : Math.min(k, 1 - clamp((game.t - closed + (over ? 0 : ahead * 60)) / 4));
          shape.visible = k > 0.01 && now >= s.from;
          shape.position.set(x, -0.75 + k * 1.15, z);
          shape.scale.setScalar(Math.max(0.01, k));
          if (s.kind === 'eye') {
            const left = s.to - now, warn = s.last && left < WARN && closed === null;
            shape.userData.ball.material.color.set(warn && Math.floor(clock * 14) % 2 ? COLORS.coral : COLORS.stone);
            shape.rotation.set(-0.35, 0, 0);
            shape.position.x += Math.sin(clock * 2.5 + i) * 0.06;
          } else shape.rotation.set(0, now / 12, 0);
        }
        for (const [i, lid] of lids.entries()) {
          const age = game.shut.filter(c => c.hole === i).map(c => game.t + (over ? 0 : ahead * 60) - c.t).filter(a => a >= 0 && a < LID)[0];
          lid.visible = age !== undefined;
          if (age !== undefined) lid.scale.set(1, 1, 1).multiplyScalar(ease(clamp(Math.min(age / 4, (LID - age) / 6))) || 0.01);
        }
        coin.rotation.z = now / 30;
        if (!over || shown) return;
        shown = true;
        const [lx, lz] = game.lost?.kind === 'friend' ? HOLES[game.lost.hole] : [0, 0];
        const p = new THREE.Vector3(lx, 1.2, lz).applyMatrix4(world.matrixWorld);
        if (game.lost) {
          kit.burst(p.x, p.y, p.z, COLORS.coral, 26);
          if (game.lost.kind === 'eye') coin.material.color.set(COLORS.coral);
        } else kit.burst(p.x, p.y + 0.4, p.z, COLORS.mustard, 26);
      },
      pick: (x, y) => kit.pick(x, y, hits),
    };
  },
};
