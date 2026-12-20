// Secret words light up one after another. Repeat them in the same order, as when a wallet is restored.
import { COLORS } from '../palette.js';

const PLACES = [-2.5, 2.5].flatMap(across => [-5, 0, 5].map(near => [across, near]));
const LENGTH = [3, 4, 3], LIT = 30, START = 14; // ticks a word is lit, ticks before the first one

export default {
  id: 'words',
  command: 'Повтори слова!',
  hint: ['Запомни порядок и повтори', 'Теперь четыре слова', 'Повтори с конца'],
  zcash: 'Секретные слова вернут кошелёк на новом телефоне. Храни их и никому не говори.',
  controls: 'pick',
  seconds: 9,
  twists: ['flip'],

  rules({ random, level }) {
    const ids = PLACES.map((_, id) => id), shown = [];
    for (let i = 0; i < LENGTH[level - 1]; i++) shown.push(ids.splice(Math.floor(random() * ids.length), 1)[0]);
    return {
      shown, answer: level === 3 ? [...shown].reverse() : shown, t: 0, done: 0, wrong: null,
      /** The word that is lit now, or null. */
      get lit() {
        const t = this.t - START, i = Math.floor(t / LIT);
        return t >= 0 && i < shown.length && t % LIT < LIT - 6 ? shown[i] : null;
      },
      get ready() { return this.t >= START + shown.length * LIT; },
      step(action) {
        this.t++;
        if (!this.ready || !action?.startsWith('pick:')) return;
        const id = Number(action.slice(5));
        if (this.answer.indexOf(id) >= 0 && this.answer.indexOf(id) < this.done) return; // a second tap on the same word
        if (id !== this.answer[this.done]) { this.wrong = id; return 'lose'; }
        if (++this.done === this.answer.length) return 'win';
      },
    };
  },

  bot: game => game.ready ? `pick:${game.answer[game.done]}` : null,

  view(kit, game) {
    const { THREE } = kit;
    kit.iso(kit.at(0, 1, 0), 19.5);
    kit.sky();
    const cone = (r, h, sides, color, y) => { const mesh = kit.mesh(new THREE.ConeGeometry(r, h, sides), color); mesh.position.y = y; return mesh; };
    const coin = kit.mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.28, 10), COLORS.mustard);
    coin.rotation.x = Math.PI / 2;
    coin.position.y = 0.8;
    // Six words as things: tree, house, coin, letter, boat, tower.
    const things = [
      [kit.box(0.3, 0.5, 0.3, COLORS.clay, 0, 0.25, 0), cone(0.85, 1.1, 6, COLORS.sage, 0.95), cone(0.6, 0.9, 6, COLORS.sage, 1.6)],
      [kit.box(1.2, 0.9, 1.2, COLORS.cream, 0, 0.45, 0), kit.box(0.32, 0.55, 0.1, COLORS.ink, 0, 0.28, 0.6), cone(1.05, 0.8, 4, COLORS.coral, 1.3)],
      [coin, kit.box(0.4, 0.4, 0.36, COLORS.stone, 0, 0.8, 0)],
      [kit.box(1.5, 1, 0.2, COLORS.cream, 0, 0.65, 0), kit.box(1.1, 0.12, 0.26, COLORS.clay, 0, 0.95, 0), kit.box(0.34, 0.34, 0.3, COLORS.coral, 0, 0.6, 0)],
      [kit.box(1.6, 0.4, 0.8, COLORS.clay, 0, 0.3, 0), kit.box(0.1, 1.5, 0.1, COLORS.ink, 0, 1.1, 0), kit.box(0.75, 0.95, 0.08, COLORS.blue, 0.42, 1.2, 0)],
      [kit.box(0.9, 1.5, 0.9, COLORS.blue, 0, 0.75, 0), ...[-0.35, 0.35].flatMap(x => [-0.35, 0.35].map(z => kit.box(0.28, 0.3, 0.28, COLORS.blue, x, 1.65, z))), kit.box(0.3, 0.45, 0.1, COLORS.ink, 0, 0.3, 0.45)],
    ];
    things[1][2].rotation.y = Math.PI / 4;
    const pads = PLACES.map(([across, near], id) => {
      const group = kit.add(new THREE.Group()), thing = new THREE.Group(), top = kit.box(2.4, 0.4, 2.4, COLORS.stone, 0, -0.2, 0);
      thing.add(...things[id]);
      thing.rotation.y = [0, 0, Math.PI / 4, Math.PI / 4, 0, 0][id];
      group.add(kit.box(2, 12, 2, COLORS.sand, 0, -6.4, 0), top, thing);
      const pad = new THREE.Group(); // what a finger hits: the top with the thing, not the long column
      kit.add(pad).add(top, thing);
      pad.userData.id = id;
      const [x, , z] = kit.at(across, 0, near);
      group.position.set(x, 0, z);
      pad.position.set(x, 0, z);
      return { group, pad, top, rise: 0 };
    });
    let clock = 0, finished = false;

    return {
      draw(ahead, dt) {
        clock += dt;
        const won = game.done === game.answer.length, right = game.answer.slice(0, game.done);
        pads.forEach((p, id) => {
          const lit = game.lit === id, up = lit ? 1.1 : right.includes(id) ? 0.5 : game.wrong === id ? -0.6 : 0;
          p.rise += (up - p.rise) * Math.min(1, dt * 16);
          p.group.position.y = p.pad.position.y = p.rise + (won ? Math.max(0, Math.sin(clock * 9 + id)) * 0.4 : 0);
          p.top.material.color.set(game.wrong === id ? COLORS.coral : right.includes(id) ? COLORS.sage : lit ? COLORS.mustard : COLORS.stone);
        });
        if (finished || !won && game.wrong === null) return;
        finished = true;
        const { x, y, z } = pads[game.wrong ?? game.answer[game.done - 1]].pad.position;
        kit.burst(x, y + 1.5, z, won ? COLORS.mustard : COLORS.coral);
      },
      pick: (x, y) => game.ready ? kit.pick(x, y, pads.map(p => p.pad)) : null,
    };
  },
};
