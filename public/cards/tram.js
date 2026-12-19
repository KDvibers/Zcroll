// Carry a sealed message across a street of trams: one step per tap.
const LANES = [-2.6, 0, 2.6], STOPS = [-5.2, ...LANES, 5.2], HALF = 3.3, HOP = 14; // ticks per step

export default {
  id: 'tram',
  command: 'Донеси письмо!',
  hint: 'Тап: шаг вперёд',
  zcash: 'К переводу Zcash можно приложить сообщение. Чужие его не прочитают.',
  controls: 'tap',
  seconds: 9,
  twists: ['fast', 'flip'],

  rules({ random, level }) {
    // Every lane is a row of trams with gaps that are always wide enough to pass.
    const trams = LANES.flatMap((x, lane) => {
      const speed = (9 + random() * 4 + level * 2) * (level > 1 && lane === 1 ? -1 : 1), list = [];
      let z = -20 - random() * 12;
      for (let i = 0; i < 14; i++) {
        list.push({ lane, x, z: speed > 0 ? z : -z, speed });
        z -= HALF * 2 + Math.abs(speed) * (0.95 + random() * 1.1 - level * 0.08);
      }
      return list;
    });
    return {
      trams, stop: 0, from: 0, hop: HOP, hit: false,
      get x() { const k = this.hop / HOP; return STOPS[this.from] + (STOPS[this.stop] - STOPS[this.from]) * k; },
      step(action) {
        if (this.hop < HOP) this.hop++;
        else if (action === 'tap') { this.from = this.stop++; this.hop = 1; }
        for (const t of trams) {
          t.z += t.speed / 60;
          if (Math.abs(t.z) < HALF + 0.3 && Math.abs(t.x - this.x) < 1.35) { this.hit = true; return 'lose'; }
        }
        if (this.stop === STOPS.length - 1 && this.hop === HOP) return 'win';
      },
    };
  },

  /** Steps when the next lane stays free until the following step, and the one after it opens in time. */
  bot(game) {
    const free = (lane, from, to) => lane >= LANES.length || game.trams.every(t => t.lane !== lane || [...Array(to - from + 1).keys()].every(i => Math.abs(t.z + t.speed * (from + i) / 60) > HALF + 0.6));
    const safe = (lane, at) => { // can stand in this lane from tick `at` and still get across
      if (lane >= LANES.length) return true;
      for (let wait = 0; wait <= 40; wait += 4) {
        if (!free(lane, at, at + HOP + wait)) return false;
        if (safe(lane + 1, at + HOP + wait)) return true;
      }
      return false;
    };
    return game.hop >= HOP && safe(game.stop, 0) ? 'tap' : null;
  },

  view(kit, game) {
    kit.street({ rails: LANES, empty: [-1] });
    kit.camera([-11, 10.5, 8.5], [1.3, 0, -2.4], 50);
    const hero = kit.hero('hoodie'), trams = game.trams.map(() => kit.model('tram'));
    hero.figure.rotation.y = Math.PI / 2;
    const letter = kit.box(0.85, 0.6, 0.1, '#fff8e6'), seal = kit.box(0.2, 0.2, 0.14, '#f5b92e');
    return {
      draw(ahead) {
        game.trams.forEach((t, i) => {
          trams[i].position.set(t.x, 0, t.z + t.speed * ahead);
          trams[i].rotation.y = t.speed > 0 ? 0 : Math.PI;
          trams[i].visible = Math.abs(t.z) < 75;
        });
        hero.figure.position.x = game.x;
        letter.position.set(game.x, 2.75, 0);
        seal.position.copy(letter.position);
        letter.rotation.x = seal.rotation.x = -0.6;
        hero.play(game.hit ? 'fall' : game.hop < HOP ? 'run' : game.stop === STOPS.length - 1 ? 'wave' : 'idle');
      },
    };
  },
};
