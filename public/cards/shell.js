// Find the coin. Stone cups swap places in plain sight; tap the one that hides the coin.
import { COLORS } from '../palette.js';

const SHOW = 80, GAP = 3; // ticks: the coin is shown until SHOW, then the cups start to move
const LIFT = 1.7;
const spread = n => (n === 3 ? 2.5 : 1.85);
const slotX = (slot, n) => (slot - (n - 1) / 2) * spread(n);

export default {
  id: 'shell',
  command: 'Follow the coin!',
  hint: 'Watch the cup with the coin',
  zcash: 'From the outside you cannot tell whose shielded Zcash payment is whose.',
  controls: 'pick',
  seconds: 9,
  twists: ['fast'],

  rules({ random, level, seconds }) {
    const any = n => Math.floor(random() * n);
    const n = level === 1 ? 3 : 4;
    const count = level === 1 ? 5 : 7, dur = level === 1 ? 30 : 24;
    const occ = Array.from({ length: n }, (_, i) => i); // occ[slot] = cup standing there
    const cups = occ.map(id => ({ id, slot: id, anims: [] }));
    let t = SHOW, last = '';
    for (let m = 0; m < count; m++) {
      const slots = occ.map((_, i) => i);
      for (let i = n - 1; i > 0; i--) { const j = any(i + 1); [slots[i], slots[j]] = [slots[j], slots[i]]; }
      // Level 3: some swaps are fake (the cups cross and come back) and some come two at a time.
      const fake = level === 3 && random() < 0.3;
      const double = level === 3 && random() < 0.4;
      let pairs = double ? [[slots[0], slots[1]], [slots[2], slots[3]]] : [[slots[0], slots[1]]];
      const key = pairs.map(p => [...p].sort()).join('|');
      if (!fake && key === last && !double) { pairs = [[slots[1], slots[2]]]; }
      last = key;
      for (const [a, b] of pairs) {
        const ca = occ[a], cb = occ[b];
        cups[ca].anims.push({ t0: t, dur, from: a, to: b, fake });
        cups[cb].anims.push({ t0: t, dur, from: b, to: a, fake });
        if (!fake) { occ[a] = cb; occ[b] = ca; }
      }
      t += dur + GAP;
    }
    occ.forEach((cup, slot) => { cups[cup].slot = slot; });
    return {
      n, cups, coin: any(n), readyAt: t, t: 0, picked: null, timedOut: false,
      step(action) {
        this.t++;
        if (this.t < this.readyAt) return;
        if (action?.startsWith('pick:')) {
          const id = Number(action.slice(5));
          if (id >= 0 && id < n) { this.picked = id; return id === this.coin ? 'win' : 'lose'; }
        }
        if (this.t >= seconds * 60) { this.timedOut = true; return 'lose'; }
      },
    };
  },

  bot: game => game.t >= game.readyAt ? `pick:${game.coin}` : null,

  view(kit, game) {
    const { THREE } = kit, n = game.n;
    const ease = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
    kit.iso(kit.at(0, 0.7, 0), 14);
    kit.sky();
    const disc = (r, h, color, y) => { const m = kit.mesh(new THREE.CylinderGeometry(r, r * 0.9, h, 40), color); m.position.y = y; return m; };
    disc(4.4, 0.5, COLORS.stone, -0.25);
    disc(4, 0.9, COLORS.clay, -0.95);
    disc(2.6, 1, COLORS.coral, -1.9);

    const cups = game.cups.map(cup => {
      const body = kit.mesh(new THREE.CylinderGeometry(0.8, 0.85, 1.5, 24, 1, true), COLORS.sand);
      body.material.side = THREE.DoubleSide;
      body.position.y = 0.75;
      const top = kit.mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.12, 24), COLORS.stone);
      top.position.y = 1.5;
      const rim = kit.mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.22, 24), COLORS.clay);
      rim.position.y = 0.11;
      const pad = kit.box(2.1, 2.4, 2.1, '#000', 0, 1.2, 0);
      pad.visible = false;
      const group = kit.group(body, top, rim, pad);
      group.userData.id = cup.id;
      return group;
    });
    const coin = kit.mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.14, 24), COLORS.mustard, { glow: true });
    coin.rotation.x = Math.PI / 2;
    const eye = (() => {
      const ball = kit.mesh(new THREE.SphereGeometry(0.62, 18, 14), COLORS.stone);
      const iris = kit.mesh(new THREE.TorusGeometry(0.3, 0.09, 6, 16), COLORS.coral);
      iris.position.z = 0.55;
      const pupil = kit.mesh(new THREE.SphereGeometry(0.26, 12, 8), COLORS.ink);
      pupil.position.z = 0.46;
      const g = kit.group(ball, iris, pupil);
      g.rotation.y = Math.PI / 4;
      g.visible = false;
      return g;
    })();

    /** Where a cup is (across, near, hop) at a given tick, following its pre-planned swaps. */
    function place(cup, now) {
      let slot = cup.id;
      for (const a of cup.anims) {
        if (now >= a.t0 + a.dur) { if (!a.fake) slot = a.to; continue; }
        if (now < a.t0) break;
        const k = (now - a.t0) / a.dur, e = ease(k), s = a.fake ? Math.sin(k * Math.PI) : e;
        const x0 = slotX(a.from, n), x1 = slotX(a.to, n), dir = x1 > x0 ? 1 : -1;
        return [x0 + (x1 - x0) * s, dir * Math.sin(k * Math.PI) * 1.15, Math.sin(k * Math.PI) * 0.3];
      }
      return [slotX(slot, n), 0, 0];
    }

    let after = 0, shown = false;
    return {
      draw(ahead, dt) {
        const over = game.picked !== null || game.timedOut;
        if (over) after += dt;
        const now = game.t + (over ? 0 : ahead * 60);
        const reveal = ease((now - 12) / 16) * (1 - ease((now - 56) / 16));
        const wrong = game.picked !== null && game.picked !== game.coin;
        let coinSpot = [0, 0];
        for (const [i, cup] of game.cups.entries()) {
          const [x, z, hop] = place(cup, now);
          let lift = cup.id === game.coin ? reveal : 0;
          if (cup.id === game.picked) lift = Math.max(lift, ease(after / 0.25));
          else if (over && cup.id === game.coin) lift = Math.max(lift, ease((after - (wrong ? 0.6 : 0)) / 0.25));
          cups[i].position.set(...kit.at(x, hop + lift * LIFT, z));
          cups[i].rotation.y = Math.PI / 4;
          if (cup.id === game.coin) coinSpot = [x, z];
        }
        const win = game.picked === game.coin;
        const hopY = win ? Math.abs(Math.sin(after * 7)) * 0.7 * Math.max(0, 1 - after / 1.5) : 0;
        coin.position.set(...kit.at(coinSpot[0], 0.35 + hopY, coinSpot[1]));
        coin.rotation.z = win ? after * 8 : 0;
        coin.scale.setScalar(win ? 1 + Math.sin(after * 12) * 0.12 : 1);
        if (wrong) {
          const c = cups[game.picked].position;
          eye.position.set(c.x, 0.7, c.z);
          eye.visible = after > 0.12;
        }
        if (!over || shown || after < 0.12) return;
        shown = true;
        const spot = (wrong ? cups[game.picked] : coin).position;
        if (win) kit.burst(spot.x, 1.2, spot.z, COLORS.mustard, 26);
        else kit.burst(spot.x, 1.2, spot.z, COLORS.coral, 22);
      },
      pick: (x, y) => kit.pick(x, y, cups),
    };
  },
};
