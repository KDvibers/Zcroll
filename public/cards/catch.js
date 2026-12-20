// Catch the gold in the vault. Coins fall into three lanes; watcher eyes fall too: dodge those.
import { COLORS } from '../palette.js';

const LANES = [-1.5, 0, 1.5], FALL = 90, GAP = 50, NEED = 5, TOP = 9, FLOOR = 0.9;

export default {
  id: 'catch',
  command: 'Лови монеты!',
  hint: 'Свайпай: лови золото, не глаза',
  zcash: 'В скрытом пуле Zcash посторонние не видят ни сумм, ни владельцев.',
  controls: 'swipe',
  seconds: 9,
  twists: ['fast'],

  rules({ random, level }) {
    const any = n => Math.floor(random() * n);
    const items = [];
    const add = (t0, lane, coin) => { // coin: what it is when it lands; a flipper shows the other thing first
      const flip = level === 3 && random() < 0.6;
      items.push({ t0, lane, coin, flip, shown: flip ? !coin : coin, res: null });
    };
    if (level === 1) { // one thing at a time: five coins and two eyes in a random order
      const kinds = [true, true, true, true, true, false, false];
      for (let i = kinds.length - 1; i > 0; i--) { const j = any(i + 1); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
      if (!kinds[0]) kinds[kinds.indexOf(true)] = false, kinds[0] = true;
      kinds.forEach((coin, i) => add(10 + i * GAP, i === 0 ? [0, 2][any(2)] : any(3), coin));
    } else { // a coin and an eye at once, in different lanes
      for (let i = 0; i < NEED; i++) {
        const coinLane = i === 0 ? [0, 2][any(2)] : any(3), eyeLane = (coinLane + 1 + any(2)) % 3;
        add(10 + i * 60, coinLane, true);
        add(10 + i * 60, eyeLane, false);
      }
    }
    return {
      items, lane: 1, from: 1, moved: -99, t: 0, caught: 0, lost: false,
      step(action) {
        this.t++;
        if (action === 'left' || action === 'right') {
          const lane = Math.min(2, Math.max(0, this.lane + (action === 'right' ? 1 : -1)));
          if (lane !== this.lane) { this.from = this.lane; this.lane = lane; this.moved = this.t; }
        }
        for (const item of items) {
          if (item.t0 + FALL !== this.t) continue;
          const inside = item.lane === this.lane;
          if (item.coin && inside) { item.res = 'caught'; this.caught++; }
          else if (item.coin || inside) { item.res = item.coin ? 'missed' : 'hit'; this.lost = true; }
          else item.res = 'passed';
        }
        if (this.lost) return 'lose';
        if (this.caught >= NEED) return 'win';
      },
    };
  },

  bot: game => {
    const next = game.items.filter(i => i.res === null && i.t0 + FALL > game.t).sort((a, b) => a.t0 - b.t0)[0];
    if (!next) return null;
    const mates = game.items.filter(i => i.t0 === next.t0);
    const coin = mates.find(i => i.coin) || null;
    let target = game.lane;
    if (coin) target = coin.lane;
    else if (mates.some(i => i.lane === game.lane)) target = game.lane === 1 ? (mates[0].lane === 0 ? 2 : 0) : 1;
    return target > game.lane ? 'right' : target < game.lane ? 'left' : null;
  },

  view(kit, game) {
    const { THREE } = kit, ease = k => k * k * (3 - 2 * k), clamp = k => Math.min(1, Math.max(0, k));
    kit.iso([0, 3, 0], 14, 0.18);
    kit.sky();
    kit.box(5.4, 0.5, 3.2, COLORS.stone, 0, -0.25, 0.3);
    kit.box(4.6, 0.8, 2.8, COLORS.clay, 0, -0.9, 0.3);
    kit.box(3.4, 0.6, 2.2, COLORS.coral, 0, -1.6, 0.3);
    for (const x of LANES) { // faint columns show where each lane falls
      kit.box(1.2, 0.04, 2.2, COLORS.sand, x, 0.02, 0.3);
      const col = kit.box(1.2, TOP + 1, 0.06, COLORS.sun, x, (TOP + 1) / 2, -0.8, { opacity: 0.25 });
      col.material.depthWrite = false;
    }
    // The vault: a mustard box on the lanes.
    const vault = new THREE.Group();
    vault.add(kit.box(1.2, 0.8, 1.2, COLORS.mustard, 0, 0.4, 0), kit.box(1.0, 0.12, 1.0, COLORS.deep, 0, 0.86, 0), kit.box(0.4, 0.4, 0.06, COLORS.cream, 0, 0.4, 0.62));
    kit.add(vault);
    const pool = game.items.map(item => {
      const g = new THREE.Group();
      const coin = kit.mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 18), COLORS.mustard);
      coin.rotation.x = Math.PI / 2;
      const eye = new THREE.Group();
      eye.add(kit.mesh(new THREE.SphereGeometry(0.46, 18, 14), COLORS.cream));
      const iris = kit.mesh(new THREE.SphereGeometry(0.24, 14, 10), COLORS.coral); iris.position.z = 0.34;
      const pupil = kit.mesh(new THREE.SphereGeometry(0.12, 10, 8), COLORS.ink); pupil.position.z = 0.5;
      eye.add(iris, pupil);
      g.add(coin, eye);
      kit.add(g);
      return { g, coin, eye, done: false };
    });
    let after = 0, shown = false;

    return {
      draw(ahead, dt) {
        const over = game.lost || game.caught >= NEED;
        if (over) after += dt;
        const now = game.t + (over ? 0 : ahead * 60);
        const k = ease(clamp((now - game.moved) / 6));
        vault.position.set(LANES[game.from] + (LANES[game.lane] - LANES[game.from]) * k, 0, 0);
        for (const [i, item] of game.items.entries()) {
          const p = pool[i], f = (now - item.t0) / FALL;
          const gone = item.res !== null && item.res !== 'passed' ? f >= 1 : f >= 1.15;
          p.g.visible = f >= 0 && !gone;
          if (!p.g.visible) {
            if (f >= 1 && !p.done && item.res) {
              p.done = true;
              const x = LANES[item.lane];
              kit.burst(x, 1, 0, item.res === 'caught' ? COLORS.mustard : item.res === 'passed' ? COLORS.sage : COLORS.coral, item.res === 'caught' ? 14 : 20);
            }
            continue;
          }
          const flipK = item.flip ? clamp((f - 0.42) / 0.16) : 0; // flips about halfway down
          const isCoin = item.flip ? (flipK < 0.5 ? item.shown : !item.shown) : item.shown;
          const y = TOP + (FLOOR - TOP) * clamp(f);
          p.g.position.set(LANES[item.lane], y, 0);
          p.coin.visible = isCoin; p.eye.visible = !isCoin;
          const squash = item.flip && flipK > 0 && flipK < 1 ? Math.abs(Math.cos(flipK * Math.PI)) : 1; // a turn that hides the swap
          p.g.scale.set(squash, 1 + (1 - squash) * 0.3, squash);
          p.g.rotation.y = isCoin ? now * 0.08 : 0;
          p.coin.rotation.z = 0;
          p.eye.rotation.y = 0;
          if (item.flip && flipK > 0 && flipK < 1) p.g.rotation.z = Math.sin(flipK * Math.PI) * 0.5; else p.g.rotation.z = 0;
        }
        if (!over || shown || after < 0.05) return;
        shown = true;
        kit.burst(vault.position.x, 1.2, 0, game.lost ? COLORS.coral : COLORS.mustard, 26);
      },
    };
  },
};
