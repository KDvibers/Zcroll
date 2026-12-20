// The vault door slams on a tap and opens again by itself. Cops must meet a shut door; the tap must come only when one is close.
import { COLORS } from '../palette.js';

const SPEED = 0.04, DASH = 0.085, AWAY = 0.06, SHUT = 48, REACH = 0.5, FAR = 7.5, PAUSE_AT = 3.5, PAUSE = 40;
const SHUT_HEIGHT = 2.2;

export default {
  id: 'door',
  command: 'Shut the door!',
  hint: 'Tap when the spy is at the door',
  zcash: 'A Zcash viewing key lets in only the people you gave it to.',
  controls: 'tap',
  seconds: 10,
  twists: ['fast'],

  rules({ random, level }) {
    const kinds = level === 3 ? ['cop', 'cop', 'cop', 'friend', 'friend'] : ['cop', 'cop', 'cop', 'cop'];
    for (let i = kinds.length - 1; i > 0; i--) { // shuffle
      const j = Math.floor(random() * (i + 1));
      [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
    }
    if (kinds[0] === 'friend') { kinds[0] = 'cop'; kinds[kinds.indexOf('cop', 1)] = 'friend'; }
    const gap = level === 1 ? 105 : level === 2 ? 100 : 90;
    const people = kinds.map((kind, i) => ({
      kind, t0: 20 + i * gap + Math.floor(random() * 16),
      fake: kind === 'cop' && level >= 2 && random() < 0.6,
      state: 'wait', d: FAR, timer: 0,
    }));
    const need = kinds.filter(k => k === 'cop').length;
    return {
      people, need, t: 0, shut: 0, away: 0, lost: null,
      step(action) {
        this.t++;
        if (action === 'tap' && this.shut === 0) this.shut = SHUT;
        for (const p of people) {
          if (p.state === 'wait') { if (this.t >= p.t0) p.state = 'walk'; continue; }
          if (p.state === 'away') { p.d += AWAY; if (p.d > FAR + 1) p.state = 'gone'; continue; }
          if (p.state === 'pause') { if (--p.timer <= 0) p.state = 'dash'; continue; }
          if (p.state !== 'walk' && p.state !== 'dash') continue;
          p.d -= p.state === 'dash' ? DASH : SPEED;
          if (p.fake && p.state === 'walk' && p.d <= PAUSE_AT) { p.state = 'pause'; p.timer = PAUSE; continue; }
          if (p.d > REACH) continue;
          p.d = REACH;
          if (p.kind === 'cop') {
            if (this.shut > 0) { p.state = 'away'; this.away++; } else { p.state = 'peek'; this.lost = p; return 'lose'; }
          } else if (this.shut > 0) { p.state = 'bumped'; this.lost = p; return 'lose'; }
          else p.state = 'in';
        }
        if (this.shut > 0) this.shut--;
        if (this.away >= need) return 'win';
      },
    };
  },

  bot(game) {
    if (game.shut > 0) return null;
    for (const p of game.people) {
      if (p.kind !== 'cop' || (p.state !== 'walk' && p.state !== 'dash')) continue;
      if ((p.d - REACH) / (p.state === 'dash' ? DASH : SPEED) <= 18) return 'tap';
    }
    return null;
  },

  view(kit, game) {
    const { THREE } = kit;
    kit.sky();
    kit.iso([0, 0, 0], 11);
    const [ax, , az] = kit.at(0, 0, 1), turn = Math.atan2(ax, az);
    const parts = [];
    const add = (...a) => { const m = kit.box(...a); parts.push(m); return m; };
    // The island, the path and the vault house.
    add(5, 0.5, 12, COLORS.stone, 0, -0.25, 2.5);
    add(4.2, 0.9, 11, COLORS.clay, 0, -0.95, 2.5);
    add(1.5, 0.06, 9, COLORS.sand, 0, 0.02, 3.5);
    for (const x of [-1.7, 1.7]) for (let d = 7; d > 0.5; d -= 2) add(0.3, 0.2, 0.3, COLORS.sand, x, 0.1, d);
    for (const x of [-1.5, 1.5]) add(1.4, 3.2, 2, COLORS.sand, x, 1.6, -1);
    add(1.6, 1, 2, COLORS.sand, 0, 2.7, -1);
    add(1.6, 0.06, 2, COLORS.clay, 0, 0.03, -1);
    add(1.6, 2.2, 0.1, COLORS.deep, 0, 1.1, -2.05);
    add(4.5, 0.3, 2.4, COLORS.coral, 0, 3.35, -1);
    // The mustard frame and the door itself.
    for (const x of [-0.9, 0.9]) add(0.2, 2.4, 0.3, COLORS.mustard, x, 1.2, 0.1);
    add(2, 0.2, 0.3, COLORS.mustard, 0, 2.3, 0.1);
    const door = add(1.6, SHUT_HEIGHT, 0.2, COLORS.clay, 0, SHUT_HEIGHT / 2, 0.1);
    const knob = add(0.22, 0.22, 0.12, COLORS.mustard, 0.5, 1, 0.25);
    // The gold coin on a pedestal inside.
    add(0.7, 0.5, 0.7, COLORS.stone, 0, 0.25, -1.1);
    const coin = kit.mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.14, 18), COLORS.mustard);
    coin.rotation.x = Math.PI / 2;
    coin.position.set(0, 1.0, -1.1);
    parts.push(coin);
    // One pip on the roof for every cop sent away.
    const pips = [];
    for (let i = 0; i < game.need; i++) pips.push(add(0.36, 0.18, 0.36, COLORS.sand, (i - (game.need - 1) / 2) * 0.6, 3.6, -1));
    const world = kit.group(...parts);
    world.rotation.y = turn;
    const to = (x, y, z) => world.localToWorld(new THREE.Vector3(x, y, z));

    const people = game.people.map(p => {
      const hero = kit.hero(p.kind === 'cop' ? 'cop' : 'girl');
      hero.figure.scale.setScalar(0.85);
      if (p.kind === 'friend') {
        const key = [kit.box(0.3, 0.3, 0.1, COLORS.mustard, 0, 2.5, 0), kit.box(0.1, 0.4, 0.1, COLORS.mustard, 0, 2.15, 0), kit.box(0.24, 0.1, 0.1, COLORS.mustard, 0.1, 2.05, 0)];
        key.forEach(k => hero.figure.add(k));
      }
      world.add(hero.figure);
      hero.figure.visible = false;
      return { hero, anim: '' };
    });

    let h = 0.04, time = 0, shown = false, away = 0;
    return {
      draw(ahead, dt) {
        time += dt;
        const over = !!game.lost || game.away >= game.need;
        const goal = game.shut > 0 ? SHUT_HEIGHT : 0.04;
        h += (goal - h) * Math.min(1, dt * 16);
        door.scale.y = Math.max(0.02, h / SHUT_HEIGHT);
        door.position.y = SHUT_HEIGHT - h / 2;
        knob.visible = h > 1.2;
        coin.position.y = 1.0 + Math.sin(time * 3) * 0.06;
        coin.rotation.z += dt * 2;
        while (away < game.away) pips[away++].material.color.set(COLORS.mustard);
        game.people.forEach((p, i) => {
          const { hero } = people[i], live = ['walk', 'pause', 'dash', 'away', 'peek', 'bumped'].includes(p.state);
          hero.figure.visible = live;
          if (!live) return;
          let d = p.d;
          if (!over) {
            if (p.state === 'walk') d = Math.max(REACH, d - SPEED * ahead * 60);
            else if (p.state === 'dash') d = Math.max(REACH, d - DASH * ahead * 60);
            else if (p.state === 'away') d += AWAY * ahead * 60;
          }
          hero.figure.position.set(0, 0, d);
          hero.figure.rotation.y = p.state === 'pause' || p.state === 'away' ? 0 : Math.PI;
          const anim = p === game.lost ? (p.kind === 'cop' ? 'idle' : 'fall') : over ? 'idle' : { walk: 'walk', dash: 'run', pause: 'idle', away: 'walk' }[p.state];
          if (anim !== people[i].anim) { people[i].anim = anim; hero.play(anim); }
        });
        if (!over || shown) return;
        shown = true;
        if (game.lost) {
          const at = to(0, 1.2, 0.6);
          kit.burst(at.x, at.y, at.z, COLORS.coral, 24);
        } else {
          const at = to(0, 1.4, -1.1);
          kit.burst(at.x, at.y, at.z, COLORS.mustard, 24);
        }
      },
    };
  },
};
