// Hold to charge a jump, let go to leap: the longer you hold, the farther the coin flies. Land on the next island.
import { COLORS } from '../palette.js';

const MIN = 1.3, RANGE = 6.5, CHARGE = 80, FLIGHT = 36, R = 0.9, HEIGHT = 1.8; // jump length = MIN + RANGE * charge; R is the landing radius
const triangle = p => Math.abs((p - Math.floor(p)) * 2 - 1) * 2 - 1; // a wave from -1 to 1 without sin

export default {
  id: 'leap',
  command: 'Leap across!',
  hint: 'Hold for power, let go to jump',
  zcash: 'A shielded Zcash payment slips past prying eyes: addresses and amount are encrypted.',
  controls: 'hold',
  seconds: 9,
  twists: ['fast'],

  rules({ random, level }) {
    // Four islands in a row. Level 2: two of them slide back and forth. Level 3: one of them carries a watcher you must jump over.
    const watch = level === 3 ? (random() < 0.5 ? 1 : 2) : -1;
    const islands = [];
    let z = 0;
    for (let i = 0; i < 4; i++) {
      const moves = level === 2 && (i === 1 || i === 2);
      islands.push({ base: z, amp: moves ? 0.7 : 0, sp: 1 / (170 + Math.round(random() * 50)), ph: random(), watcher: i === watch });
      const near = i === watch || i + 1 === watch; // a watcher island sits close to its neighbours so one jump can clear it
      z -= near ? 3 + random() * 0.3 : 3.5 + random() * 1.2;
    }
    const at = (i, t) => islands[i].base + islands[i].amp * triangle(t * islands[i].sp + islands[i].ph);
    return {
      islands, at, t: 0, cur: 0, off: 0, held: false, c: 0, flying: false, air: 0, takeoff: 0, dist: 0, lost: null, won: false,
      get z() { return this.flying ? this.takeoff - this.dist * this.air / FLIGHT : at(this.cur, this.t) + this.off; },
      step(action) {
        this.t++;
        if (!this.flying) {
          if (action === 'press') this.held = true;
          if (action === 'release' && this.held) {
            this.takeoff = at(this.cur, this.t) + this.off;
            this.dist = MIN + RANGE * this.c;
            this.flying = true;
            this.air = 0;
            this.held = false;
            this.c = 0;
          } else if (this.held) this.c = Math.min(1, this.c + 1 / CHARGE);
          return;
        }
        if (++this.air < FLIGHT) return;
        const z = this.takeoff - this.dist;
        this.flying = false;
        const i = islands.findIndex((isl, k) => Math.abs(z - at(k, this.t)) <= R);
        if (i < 0 || islands[i].watcher) { this.lost = { z, island: i }; return 'lose'; }
        this.cur = i;
        this.off = z - at(i, this.t);
        if (i === islands.length - 1) { this.won = true; return 'win'; }
      },
    };
  },

  bot(game) {
    if (game.flying) return null;
    if (!game.held) return 'press';
    let target = game.cur + 1;
    while (game.islands[target].watcher) target++;
    const need = game.at(game.cur, game.t + 1) + game.off - game.at(target, game.t + 1 + FLIGHT);
    return MIN + RANGE * game.c >= need - 0.04 || game.c >= 1 ? 'release' : null;
  },

  view(kit, game) {
    const { THREE } = kit;
    kit.sky();
    const cyl = (r, h, color, y) => { const m = kit.mesh(new THREE.CylinderGeometry(r, r * 0.92, h, 28), color); m.position.y = y; return m; };
    const shapes = game.islands.map((isl, i) => {
      const parts = [cyl(1.15, 0.5, COLORS.stone, -0.25), cyl(0.95, 0.7, COLORS.clay, -0.85), cyl(0.6, 0.6, COLORS.coral, -1.5)];
      if (i === game.islands.length - 1) { // the vault
        parts.push(kit.box(1.1, 0.9, 0.9, COLORS.mustard, 0, 0.45, 0), kit.box(0.5, 0.6, 0.06, COLORS.ink, 0, 0.45, 0.47), kit.box(0.14, 0.14, 0.06, COLORS.mustard, 0.12, 0.45, 0.51));
      }
      if (isl.watcher) { // a watcher on a pillar
        const eye = kit.mesh(new THREE.SphereGeometry(0.5, 18, 14), COLORS.stone);
        eye.position.y = 1.35;
        const iris = kit.mesh(new THREE.TorusGeometry(0.26, 0.07, 6, 16), COLORS.coral);
        iris.position.set(0, 1.35, 0.46);
        const pupil = kit.mesh(new THREE.SphereGeometry(0.2, 12, 8), COLORS.ink);
        pupil.position.set(0, 1.35, 0.4);
        parts.push(kit.box(0.3, 0.9, 0.3, COLORS.ink, 0, 0.45, 0), eye, iris, pupil);
      }
      return kit.group(...parts);
    });
    // Where the coin would land right now.
    const mark = kit.mesh(new THREE.TorusGeometry(R, 0.07, 6, 32), COLORS.mustard);
    mark.rotation.x = Math.PI / 2;
    const coin = kit.mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 18), COLORS.mustard);
    coin.rotation.order = 'ZXY';
    coin.rotation.z = Math.PI / 2;
    coin.position.y = 0.45;
    const body = kit.group(coin);
    let after = 0, shown = false, spin = 0, camZ = 0;

    return {
      draw(ahead, dt) {
        const over = !!game.lost || game.won;
        if (over) after += dt;
        const f = over ? 0 : ahead * 60, t = game.t + f;
        game.islands.forEach((isl, i) => { shapes[i].position.z = game.at(i, t); });
        let z, y = 0;
        if (game.flying) {
          const p = Math.min(1, (game.air + f) / FLIGHT);
          z = game.takeoff - game.dist * p;
          y = HEIGHT * 4 * p * (1 - p);
          spin += dt * 14;
        } else {
          z = game.at(game.cur, t) + game.off;
          spin = 0;
        }
        if (game.lost) { z = game.lost.z; y = -after * after * 9; }
        body.position.set(0, y, z);
        coin.rotation.x = -spin;
        const squash = game.held && !game.flying ? 1 - 0.4 * game.c : 1;
        body.scale.set(1, squash, 1);
        mark.visible = game.held && !game.flying;
        if (mark.visible) {
          mark.position.set(0, 0.04, z - (MIN + RANGE * game.c));
          mark.scale.setScalar(1 + 0.06 * Math.sin(t / 4));
        }
        camZ += (z - camZ) * Math.min(1, dt * 4);
        kit.iso([0, 0.8, camZ - 2.2], 10.5);
        if (!over || shown) return;
        shown = true;
        kit.burst(0, 0.8, z, game.lost ? COLORS.coral : COLORS.mustard, game.lost ? 22 : 26);
      },
    };
  },
};
