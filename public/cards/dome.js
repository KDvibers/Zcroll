// Hold a dome over the coin while the watchers' glances fly in. The dome tires while you hold it.
import { COLORS } from '../palette.js';

const R = 4.6, HIT = 1.05, Y = 0.9; // glances start R metres out and touch the dome HIT metres from the coin
const DRAIN = 1 / 70, REST = 1 / 80; // the dome's strength while held and while resting

export default {
  id: 'dome',
  command: 'Hold the dome!',
  hint: 'Hold when an eye flies at you',
  zcash: 'Private Zcash payments are called shielded. A viewing key lets in people you trust.',
  controls: 'hold',
  seconds: 8,
  twists: ['fast'],

  rules({ random, level }) {
    // Glances arrive one by one; level 2 sends pairs from opposite sides; level 3 adds friends with a view key, who must get in.
    const glances = [];
    let at = 75;
    const add = (kind, angle) => glances.push({ kind, at: Math.round(at), angle, speed: 0.06 + random() * 0.03, done: null });
    for (let i = 0; i < 5; i++) {
      const angle = random() * Math.PI * 2;
      add('spy', angle);
      if (level === 2 && i % 2 === 1) { at += 14 + random() * 6; add('spy', angle + Math.PI); }
      if (level === 3 && (i === 1 || i === 3)) { at += 34 + random() * 10; add('friend', random() * Math.PI * 2); }
      at += 50 + random() * 22;
    }
    return {
      glances, t: 0, held: false, empty: false, power: 1, lost: null,
      get up() { return this.held && !this.empty; },
      step(action) {
        this.t++;
        if (action === 'press') this.held = true;
        if (action === 'release') { this.held = false; this.empty = false; }
        if (this.up) { this.power -= DRAIN; if (this.power <= 0) { this.power = 0; this.empty = true; } } // a tired dome falls
        else this.power = Math.min(1, this.power + REST);
        for (const g of glances) {
          if (g.at !== this.t) continue;
          const blocked = this.up;
          g.done = this.t;
          g.bounced = blocked;
          if (g.kind === 'spy' && !blocked) { this.lost = g; return 'lose'; }
          if (g.kind === 'friend' && blocked) { this.lost = g; return 'lose'; }
        }
        if (this.t > glances.at(-1).at + 20) return 'win';
      },
    };
  },

  bot(game) {
    const soon = kind => game.glances.some(g => g.kind === kind && g.at - (game.t + 1) >= 0 && g.at - (game.t + 1) <= 5);
    const want = soon('spy') && !soon('friend');
    return want === game.held ? null : want ? 'press' : 'release';
  },

  view(kit, game) {
    const { THREE } = kit;
    kit.iso([0, 1, 0], 10.5);
    kit.sky();
    // A round island with the coin on a pedestal in the middle.
    const disc = (r, h, color, y) => { const m = kit.mesh(new THREE.CylinderGeometry(r, r * 0.92, h, 40), color); m.position.y = y; return m; };
    disc(2.6, 0.5, COLORS.stone, -0.25);
    disc(2.3, 0.8, COLORS.clay, -0.9);
    disc(1.5, 0.8, COLORS.coral, -1.7);
    disc(0.55, 0.4, COLORS.sand, 0.2);
    const coin = kit.mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 20), COLORS.mustard);
    coin.rotation.x = Math.PI / 2;
    coin.position.y = Y;
    // The strength of the dome: twelve tiles around the pedestal.
    const tiles = Array.from({ length: 12 }, (_, i) => {
      const a = -Math.PI / 2 + (i / 12) * Math.PI * 2, tile = kit.box(0.42, 0.06, 0.22, COLORS.mustard, Math.cos(a) * 1.85, 0.03, Math.sin(a) * 1.85);
      tile.rotation.y = -a + Math.PI / 2;
      return tile;
    });
    const dome = kit.mesh(new THREE.SphereGeometry(HIT, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), COLORS.blue, { opacity: 0.45 });
    dome.material.depthWrite = false;
    const rim = kit.mesh(new THREE.TorusGeometry(HIT, 0.05, 6, 40), COLORS.ink);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.05;
    // Glances: an eye of the watchers, or a friend with a gold key.
    const eye = () => {
      const ball = kit.mesh(new THREE.SphereGeometry(0.42, 18, 14), COLORS.stone);
      const pupil = kit.mesh(new THREE.SphereGeometry(0.2, 12, 8), COLORS.ink);
      pupil.position.z = 0.29;
      const iris = kit.mesh(new THREE.TorusGeometry(0.22, 0.06, 6, 16), COLORS.coral);
      iris.position.z = 0.31;
      return kit.group(ball, pupil, iris);
    };
    const friend = () => {
      const ball = kit.mesh(new THREE.SphereGeometry(0.38, 16, 12), COLORS.sage);
      const key = kit.box(0.08, 0.32, 0.08, COLORS.mustard, 0, 0.52, 0);
      const bow = kit.mesh(new THREE.TorusGeometry(0.1, 0.035, 6, 12), COLORS.mustard);
      bow.position.y = 0.76;
      return kit.group(ball, key, bow);
    };
    const shapes = game.glances.map(g => (g.kind === 'spy' ? eye : friend)());
    let lift = 0, after = 0, shown = false;

    return {
      draw(ahead, dt) {
        const over = !!game.lost || game.t > game.glances.at(-1).at + 20;
        if (over) after += dt;
        const now = game.t + (over ? 0 : ahead * 60);
        lift += ((game.up ? 1 : 0) - lift) * Math.min(1, dt * 22);
        dome.scale.set(0.6 + 0.4 * lift, Math.max(0.001, lift), 0.6 + 0.4 * lift);
        dome.visible = lift > 0.02;
        dome.material.color.set(game.power < 0.25 ? COLORS.coral : COLORS.blue);
        tiles.forEach((tile, i) => tile.material.color.set(i < Math.ceil(game.power * 12) ? COLORS.mustard : COLORS.sand));
        for (const [i, g] of game.glances.entries()) {
          const shape = shapes[i];
          let d = HIT + (g.at - now) * g.speed;
          if (g.done !== null) d = g.bounced ? HIT + (now + after * 60 - g.done) * 0.12 : g.kind === 'friend' ? HIT * Math.max(0, 1 - (now + after * 60 - g.done) / 8) : HIT;
          shape.visible = d < R + 0.5 && !(g.done !== null && g.bounced && d > R);
          shape.position.set(Math.cos(g.angle) * d, Y, Math.sin(g.angle) * d);
          shape.lookAt(0, Y, 0);
          if (g.kind === 'friend') shape.rotation.set(0, now / 10, 0);
        }
        coin.rotation.z = now / 30;
        if (!over || shown) return;
        shown = true;
        if (game.lost) kit.burst(0, Y + 0.4, 0, COLORS.coral, 26);
        else kit.burst(0, Y + 0.6, 0, COLORS.mustard, 24);
      },
    };
  },
};
