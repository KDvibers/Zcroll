// The boss: collect three coins while guards follow you. A cloak hides you, and they lose your track.
import { COLORS } from '../palette.js';

const COLS = 5, ROWS = 6, CELLS = COLS * ROWS, START = CELLS - 3, HOP = 8, STRIDE = 14, HIDDEN = 170, HOLES = 4;
const WAYS = { left: -1, right: 1, up: -COLS, down: COLS };
const GUARDS = [[['trail', 25]], [['hunt', 29]], [['trail', 30], ['hunt', 36]]]; // how they chase, ticks per step

const col = cell => cell % COLS, row = cell => Math.floor(cell / COLS);
/** The cell next to this one, or null over an edge or a hole. */
function next(open, cell, way) {
  const to = cell + WAYS[way];
  const wraps = (way === 'left' || way === 'right') && (to < 0 || row(to) !== row(cell));
  return to < 0 || wraps || !open[to] ? null : to;
}
/** Steps from a cell to every other one. */
function distances(open, from) {
  const far = Array(CELLS).fill(Infinity), queue = [from];
  far[from] = 0;
  for (const cell of queue) for (const way in WAYS) {
    const to = next(open, cell, way);
    if (to !== null && far[to] === Infinity) { far[to] = far[cell] + 1; queue.push(to); }
  }
  return far;
}

export default {
  id: 'chase',
  command: 'Run away!',
  hint: ['Swipe: collect 3 coins', 'The green shield hides you', 'Now there are two of them'],
  zcash: 'Transparent payments leave a trail anyone can follow. Shielded ones do not.',
  controls: 'swipe',
  seconds: 12,
  twists: ['fast'],
  from: 4,

  rules({ random, level }) {
    const any = n => Math.floor(random() * n);
    // A floor with a few holes, but no dead ends.
    let open;
    for (let tries = 0; ; tries++) {
      open = Array(CELLS).fill(true);
      if (tries < 40) for (let i = 0; i < HOLES; i++) open[any(CELLS)] = false;
      const cells = open.keys().filter(c => open[c]).toArray();
      if (open[START] && distances(open, START).filter(d => d < Infinity).length === cells.length
        && cells.every(c => Object.keys(WAYS).filter(w => next(open, c, w) !== null).length > 1)) break;
    }
    const far = distances(open, START), taken = [START];
    const place = min => {
      const apart = c => taken.every(t => Math.abs(col(c) - col(t)) + Math.abs(row(c) - row(t)) > 1);
      const free = [...open.keys()].filter(c => open[c] && far[c] >= min && apart(c));
      const cell = free[any(free.length)];
      taken.push(cell);
      return cell;
    };
    const coins = [0, 1, 2].map(() => ({ cell: place(2), got: false }));
    const cloak = level > 1 ? { cell: place(2), got: false } : null;
    const guards = GUARDS[level - 1].map(([kind, pace], i) => {
      const cell = i ? (open[0] ? 0 : COLS - 1) : START + COLS; // the first one comes from behind, the second from the far corner
      return { kind, pace, cell, from: cell, hop: STRIDE, wait: i ? 80 : 50, trail: [START] };
    });
    if (guards[1] && !open[guards[1].cell]) guards[1].cell = guards[1].from = [...open.keys()].find(c => open[c]);
    return {
      open, coins, cloak, guards, cell: START, from: START, hop: HOP, hidden: 0, caught: null, way: 'up',
      /** Column and row of a walker, between two cells while it moves. */
      at(who, length) {
        const k = who.hop / length;
        return [col(who.from) + (col(who.cell) - col(who.from)) * k, row(who.from) + (row(who.cell) - row(who.from)) * k];
      },
      step(action) {
        if (this.hop < HOP) this.hop++;
        if (WAYS[action]) {
          this.way = action;
          const to = next(open, this.cell, action);
          if (to !== null) {
            Object.assign(this, { from: this.cell, cell: to, hop: 0 });
            for (const g of guards) g.trail.push(to);
          }
        }
        for (const coin of coins) if (coin.cell === this.cell && this.hop >= HOP / 2) coin.got = true;
        if (coins.every(c => c.got)) return 'win';
        if (cloak && !cloak.got && cloak.cell === this.cell) {
          cloak.got = true;
          this.hidden = HIDDEN;
        }
        if (this.hidden) {
          this.hidden--;
          for (const g of guards) { // the track is gone: when the cloak fades, they must find you again
            if (g.hop < STRIDE) g.hop++;
            g.trail = [];
          }
          return;
        }
        const here = this.at(this, HOP);
        for (const g of guards) {
          if (g.hop < STRIDE) g.hop++;
          if (--g.wait <= 0) {
            const to = g.kind === 'trail' && g.trail.length ? g.trail.shift() : this.toward(g.cell);
            Object.assign(g, { from: g.cell, cell: to, hop: 0, wait: g.pace });
          }
          const there = this.at(g, STRIDE);
          if (Math.abs(here[0] - there[0]) + Math.abs(here[1] - there[1]) < 0.5) { this.caught = g; return 'lose'; }
        }
      },
      /** The next cell of the shortest way to the player. */
      toward(cell) {
        if (cell >= CELLS) return START;
        const far = distances(open, this.cell);
        let best = cell;
        for (const way in WAYS) { const to = next(open, cell, way); if (to !== null && far[to] < far[best]) best = to; }
        return best;
      },
    };
  },

  /** Goes to the nearest coin by cells that no guard can reach first. */
  bot(game) {
    if (game.hop < HOP) return null;
    const { open, guards } = game, threat = Array(CELLS).fill(Infinity);
    if (!game.hidden) for (const g of guards) {
      distances(open, g.cell >= CELLS ? START : g.cell).forEach((d, c) => { threat[c] = Math.min(threat[c], Math.max(0, g.wait) + (d - 1) * g.pace); });
    }
    const queue = [{ cell: game.cell, time: 0, first: null }], seen = new Set([game.cell]);
    const goals = game.coins.filter(c => !c.got).map(c => c.cell);
    for (const { cell, time, first } of queue) {
      if (goals.includes(cell)) return first;
      for (const way in WAYS) {
        const to = next(open, cell, way);
        if (to === null || seen.has(to) || time + HOP * 2 >= threat[to]) continue;
        seen.add(to);
        queue.push({ cell: to, time: time + HOP + 1, first: first ?? way });
      }
    }
    const score = way => { const to = next(open, game.cell, way); return to === null ? -1 : threat[to]; };
    return Object.keys(WAYS).reduce((a, b) => score(b) > score(a) ? b : a);
  },

  view(kit, game) {
    const { THREE } = kit, WIDE = 2.25, DEEP = 2.9;
    const spot = (c, r, up = 0) => kit.at((c - (COLS - 1) / 2) * WIDE, up, (r - (ROWS - 1) / 2) * DEEP);
    const place = (object, cell, up = 0) => object.position.set(...spot(col(cell), row(cell), up));
    kit.iso(kit.at(0, 0.4, 0), 21.5);
    kit.sky();
    const tiles = game.open.map((open, cell) => {
      if (!open) return null;
      const tile = kit.box(1.55, 1.3, 1.55, (col(cell) + row(cell)) % 2 ? COLORS.sand : COLORS.stone);
      place(tile, cell, -0.65);
      tile.userData.paint = tile.material.color.clone();
      return tile;
    });
    const porch = kit.box(1.55, 1.3, 1.55, COLORS.clay); // where the first guard comes from
    place(porch, START + COLS, -0.65);

    const coins = game.coins.map(({ cell }) => {
      const group = kit.add(new THREE.Group()), coin = kit.mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 8), COLORS.mustard);
      coin.rotation.x = Math.PI / 2;
      group.add(coin, kit.box(0.3, 0.3, 0.3, COLORS.stone));
      place(group, cell, 1);
      return group;
    });
    const cloak = game.cloak && kit.add(new THREE.Group());
    if (cloak) {
      cloak.add(kit.box(0.95, 0.75, 0.22, COLORS.sage, 0, 0.2, 0), kit.box(0.65, 0.3, 0.22, COLORS.sage, 0, -0.3, 0), kit.box(0.3, 0.25, 0.22, COLORS.sage, 0, -0.55, 0), kit.box(0.2, 0.6, 0.28, COLORS.stone, 0, 0.1, 0));
      place(cloak, game.cloak.cell, 1.15);
    }
    const dome = kit.mesh(new THREE.IcosahedronGeometry(1.35, 1), COLORS.sage, { opacity: 0.4 });
    const hero = kit.hero('hoodie'), guards = game.guards.map(() => kit.hero('cop'));
    const FACE = { up: Math.PI * 1.25, down: Math.PI / 4, left: -Math.PI / 4, right: Math.PI * 0.75 };
    const facing = who => { const d = who.cell - who.from; return Object.keys(WAYS).find(w => WAYS[w] === d); };
    const hops = (k, high) => Math.sin(Math.min(1, k) * Math.PI) * high;
    let clock = 0, done = false;

    return {
      draw(ahead, dt) {
        clock += dt;
        const won = game.coins.every(c => c.got), k = game.hop / HOP;
        hero.figure.position.set(...spot(...game.at(game, HOP), hops(k, 0.35)));
        hero.figure.rotation.y = won ? Math.PI / 4 : FACE[game.way];
        dome.visible = game.hidden > 0 && (game.hidden > 45 || Math.floor(clock * 10) % 2 === 0); // it blinks before it fades
        dome.position.copy(hero.figure.position).setY(0.95);
        guards.forEach((guard, i) => {
          const g = game.guards[i], way = facing(g);
          guard.figure.position.set(...spot(...game.at(g, STRIDE)));
          if (game.hidden) guard.figure.rotation.y = Math.PI / 4 + Math.sin(clock * 5 + i) * 1.1; // looks around, sees nobody
          else if (way) guard.figure.rotation.y = FACE[way];
          guard.play(game.caught ? 'idle' : g.hop < STRIDE ? 'run' : 'idle');
        });
        // Level 1 and 3: the cells a guard will step on next show your track.
        const track = new Set(game.guards.filter(g => g.kind === 'trail').flatMap(g => g.trail));
        tiles.forEach((tile, cell) => tile?.material.color.copy(tile.userData.paint).lerp(new THREE.Color(COLORS.clay), track.has(cell) ? 0.65 : 0));
        coins.forEach((coin, i) => {
          const { got, cell } = game.coins[i];
          if (got && coin.visible) { coin.visible = false; kit.burst(...spot(col(cell), row(cell), 1), COLORS.mustard, 10); }
          coin.rotation.y = clock * 2.5 + i;
        });
        if (cloak) {
          if (game.cloak.got && cloak.visible) { cloak.visible = false; kit.burst(...spot(col(game.cloak.cell), row(game.cloak.cell), 1), COLORS.sage, 14); }
          cloak.rotation.y = Math.PI / 4 + Math.sin(clock * 2) * 0.4;
        }
        hero.play(game.caught ? 'fall' : won ? 'wave' : game.hop < HOP ? 'run' : 'idle');
        if (done || !won && !game.caught) return;
        done = true;
        kit.burst(hero.figure.position.x, 1.5, hero.figure.position.z, won ? COLORS.mustard : COLORS.coral, 26);
      },
    };
  },
};
