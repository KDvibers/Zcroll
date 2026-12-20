// Pay the exact sum: choose piles of coins that fill the empty places, not one coin more.
import { COLORS } from '../palette.js';

const PLACES = [1, 6].flatMap(near => [-3, 0, 3].map(across => [across, near]));
const ROUNDS = [1, 2, 1], PARTS = [3, 2, 3], PAUSE = 24; // sums to pay, piles in each, ticks between sums

/** Piles that make exactly this sum, or null. */
function exact(piles, sum, from = 0) {
  if (!sum) return [];
  for (let i = from; i < piles.length; i++) {
    const { size, taken, fake } = piles[i];
    const rest = !taken && !fake && size <= sum && exact(piles, sum - size, i + 1);
    if (rest) return [i, ...rest];
  }
  return null;
}

export default {
  id: 'sum',
  command: 'Pay exactly!',
  hint: ['Tap piles to fill the tower', 'Now two sums in a row', 'Leave the red coins'],
  zcash: 'Your ZEC is stored in pieces called notes. The wallet picks which ones to spend.',
  controls: 'pick',
  seconds: 11,
  twists: ['flip'],

  rules({ random, level }) {
    const any = n => Math.floor(random() * n);
    const rounds = Array.from({ length: ROUNDS[level - 1] }, () => {
      const piles = PLACES.map(() => ({ size: 1 + any(3), taken: false, fake: false })), ids = PLACES.map((_, i) => i);
      let sum = 0;
      for (let i = 0; i < PARTS[level - 1]; i++) sum += piles[ids.splice(any(ids.length), 1)[0]].size;
      if (level === 3) for (let i = 0; i < 2; i++) piles[ids.splice(any(ids.length), 1)[0]].fake = true;
      return { piles, sum };
    });
    return {
      rounds, round: 0, paid: 0, wait: 0, wrong: null,
      get now() { return rounds[this.round]; },
      step(action) {
        if (this.wait) {
          if (!--this.wait) { this.round++; this.paid = 0; }
          return;
        }
        const id = action?.startsWith('pick:') ? Number(action.slice(5)) : -1, pile = this.now.piles[id];
        if (!pile || pile.taken) return;
        if (pile.fake || this.paid + pile.size > this.now.sum) { this.wrong = id; return 'lose'; }
        pile.taken = true;
        this.paid += pile.size;
        if (this.paid < this.now.sum) return;
        if (this.round === rounds.length - 1) return 'win';
        this.wait = PAUSE;
      },
    };
  },

  bot(game) {
    const way = game.wait ? null : exact(game.now.piles, game.now.sum - game.paid);
    return way?.length ? `pick:${way[0]}` : null;
  },

  view(kit, game) {
    const { THREE } = kit, HIGH = 0.4, MOST = 9;
    kit.iso(kit.at(0, 1.8, 0), 19.5);
    kit.sky();
    const coin = (color, y, r) => {
      const mesh = kit.mesh(new THREE.CylinderGeometry(r, r, HIGH - 0.06, 10), color);
      mesh.position.y = y * HIGH + HIGH / 2;
      return mesh;
    };
    const base = (across, near, wide) => {
      const group = kit.add(new THREE.Group()), top = kit.box(wide, 0.4, wide, COLORS.stone, 0, -0.2, 0);
      group.add(kit.box(wide - 0.4, 12, wide - 0.4, COLORS.sand, 0, -6.4, 0));
      group.position.set(...kit.at(across, 0, near));
      const pad = kit.add(new THREE.Group()); // what a finger hits: the top with the coins, not the long column
      pad.add(top);
      pad.position.copy(group.position);
      return { pad, top };
    };
    const tower = base(0, -4.5, 2.4);
    const places = Array.from({ length: MOST }, (_, i) => { // empty places, and the coins that fill them
      const empty = coin(i % 2 ? COLORS.stone : COLORS.blue, i, 0.95), full = coin(i % 2 ? COLORS.mustard : COLORS.cream, i, 0.95);
      tower.pad.add(empty, full);
      return { empty, full };
    });
    const piles = PLACES.map(([across, near], id) => {
      const { pad, top } = base(across, near, 1.95), coins = [0, 1, 2].map(i => coin(COLORS.mustard, i, 0.68));
      pad.add(...coins);
      pad.userData.id = id;
      return { pad, top, coins };
    });
    let clock = 0, paid = 0, done = false;

    return {
      draw(ahead, dt) {
        clock += dt;
        const { now } = game, won = game.paid === now.sum && !game.wait;
        places.forEach(({ empty, full }, i) => {
          empty.visible = i < now.sum && i >= game.paid;
          full.visible = i < game.paid;
        });
        piles.forEach(({ pad, top, coins }, id) => {
          const pile = now.piles[id], wrong = game.wrong === id;
          coins.forEach((mesh, i) => {
            mesh.visible = i < pile.size && !pile.taken;
            mesh.material.color.set(pile.fake ? (i % 2 ? COLORS.clay : COLORS.coral) : i % 2 ? COLORS.cream : COLORS.mustard);
          });
          top.material.color.set(wrong ? COLORS.coral : pile.taken ? COLORS.sage : COLORS.stone);
          coins.forEach(mesh => { mesh.position.x = wrong ? Math.sin(clock * 40) * 0.1 : 0; });
        });
        const at = tower.pad.position;
        if (game.paid > paid) kit.burst(at.x, game.paid * HIGH + 0.3, at.z, COLORS.mustard, game.paid === now.sum ? 26 : 8);
        paid = game.paid;
        if (done || game.wrong === null || won) return;
        done = true;
        const bad = piles[game.wrong].pad.position;
        kit.burst(bad.x, 1.5, bad.z, COLORS.coral);
      },
      pick: (x, y) => kit.pick(x, y, piles.map(p => p.pad)),
    };
  },
};
