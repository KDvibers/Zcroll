// Seal the letters before the watcher reads them. Open envelopes ride a belt under a press; a tap brings the press down.
import { COLORS } from '../palette.js';

const START = -7, GAP = 3.4, WINDOW = 0.7, END = 4.5, COOL = 12, BASE = 0.07; // the press stands at x = 0
const NOTES = [['Перевод 5 ZEC', 'для Маши'], ['Аренда', '30 ZEC'], ['Долг Арману', '3 ZEC'], ['Подарок маме', '1 ZEC']];

export default {
  id: 'seal',
  command: 'Запечатай письма!',
  hint: 'Тапни, когда письмо под прессом',
  zcash: 'Записка в скрытом переводе Zcash зашифрована: посторонние её не прочитают.',
  controls: 'tap',
  seconds: 8,
  twists: ['fast'],

  rules({ random, level }) {
    const any = n => Math.floor(random() * n), count = level === 1 ? 4 : 5;
    // Level 3: two letters arrive already sealed. Pressing them again is a mistake.
    const sealed = new Set();
    while (level === 3 && sealed.size < 2) sealed.add(1 + any(count - 1));
    const letters = Array.from({ length: count }, (_, id) => ({ id, x: START - id * GAP, sealed: sealed.has(id), stamped: null }));
    return {
      letters, t: 0, press: COOL, speed: BASE, target: BASE, change: 0, run: 0, read: null, slam: false, note: any(NOTES.length),
      step(action) {
        this.t++;
        this.press++;
        if (action === 'tap' && this.press > COOL) {
          this.press = 0;
          const under = letters.find(letter => Math.abs(letter.x) <= WINDOW);
          if (!under || under.sealed) { this.slam = true; return 'lose'; }
          under.sealed = true;
          under.stamped = this.t;
          if (letters.every(letter => letter.sealed)) return 'win';
        }
        // Level 2 and 3: the belt speeds up and slows down, so the rhythm keeps breaking.
        if (level > 1 && --this.change <= 0) {
          this.target = BASE * (0.7 + random() * 0.8);
          this.change = 40 + any(40);
        }
        this.speed += (this.target - this.speed) * 0.08;
        this.run += this.speed;
        for (const letter of letters) {
          letter.x += this.speed;
          if (!letter.sealed && letter.x >= END) { this.read = letter.id; return 'lose'; } // the watcher reads an open letter
        }
      },
    };
  },

  bot: game => game.press > COOL && game.letters.some(l => !l.sealed && Math.abs(l.x) < 0.12) ? 'tap' : null,

  view(kit, game) {
    const { THREE } = kit, ease = k => k * k * (3 - 2 * k), clamp = k => Math.min(1, Math.max(0, k));
    kit.iso([1.2, 3.6, 0], 16); // the scene sits low: the command and the result take the top of the screen
    kit.sky();
    // A long platform floating in the void, with the belt on it.
    kit.box(22, 0.5, 3.2, COLORS.stone, -4, -0.25, 0);
    kit.box(21, 0.8, 2.6, COLORS.clay, -4, -0.9, 0);
    kit.box(20, 0.6, 1.8, COLORS.coral, -4, -1.6, 0);
    kit.box(17, 0.2, 1.7, COLORS.ink, -3.6, 0.1, 0);
    kit.box(0.4, 0.5, 2, COLORS.sand, 5.1, 0.25, 0);
    const bars = Array.from({ length: 13 }, () => kit.box(0.14, 0.03, 1.7, COLORS.deep, 0, 0.215, 0));
    for (const x of [-WINDOW - 0.05, WINDOW + 0.05]) kit.box(0.12, 0.04, 1.75, COLORS.mustard, x, 0.22, 0); // where the press hits
    // The press: a pillar behind the belt, an arm over it, and a head with a coral stamp.
    kit.box(0.8, 4.4, 0.8, COLORS.sand, 0, 2.2, -1.75);
    kit.box(0.9, 0.5, 2.55, COLORS.stone, 0, 4.15, -0.875);
    const rod = kit.box(0.24, 1, 0.24, COLORS.ink), head = kit.group(kit.box(1, 0.5, 1, COLORS.ink), kit.box(0.8, 0.12, 0.8, COLORS.coral, 0, -0.31, 0));
    // The watcher at the end of the belt, and what he thinks above his head.
    const watcher = kit.hero('cop');
    watcher.figure.position.set(5.9, 0, 0);
    watcher.figure.rotation.y = -Math.PI / 2;
    watcher.play('idle');

    const tile = (w, h, paint) => kit.texture(w, h, g => { // a stone tile with a clay edge, like the buttons
      g.fillStyle = COLORS.clay;
      g.fillRect(0, 0, w, h);
      g.fillStyle = COLORS.stone;
      g.fillRect(0, 0, w, h - 14);
      g.fillStyle = g.strokeStyle = COLORS.ink;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      paint(g);
    });
    const words = ([big, small]) => tile(512, 256, g => {
      g.font = '700 64px Golos, system-ui, sans-serif';
      g.fillText(big, 256, 84);
      g.font = '500 54px Golos, system-ui, sans-serif';
      g.fillText(small, 256, 168);
    });
    const eye = tile(256, 184, g => {
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(40, 85);
      g.quadraticCurveTo(128, 10, 216, 85);
      g.quadraticCurveTo(128, 160, 40, 85);
      g.stroke();
      g.beginPath();
      g.arc(128, 85, 26, 0, Math.PI * 2);
      g.fill();
    });
    const bubble = kit.mesh(new THREE.PlaneGeometry(1, 1), '#ffffff', { glow: true, map: eye });
    bubble.rotation.set(-Math.atan(Math.SQRT1_2), Math.PI / 4, 0, 'YXZ'); // faces the camera
    bubble.material.depthTest = false; // and is drawn over everything
    bubble.renderOrder = 10;
    bubble.position.set(5.9, 2.85, 0);
    bubble.scale.set(1.4, 1);

    /** An envelope: a kraft body, a sheet of paper standing in it, a flap that closes over it and a wax seal. */
    function envelope() {
      const group = kit.add(new THREE.Group()), part = mesh => { group.add(mesh); return mesh; };
      part(kit.box(1.3, 0.14, 0.9, COLORS.sand, 0, 0.07, 0));
      const paper = part(kit.group(kit.box(1, 0.75, 0.04, COLORS.stone), kit.box(0.7, 0.06, 0.01, COLORS.ink, 0, 0.12, 0.025), kit.box(0.5, 0.06, 0.01, COLORS.ink, -0.1, -0.06, 0.025)));
      const hinge = part(new THREE.Group());
      hinge.position.set(0, 0.15, -0.45);
      hinge.add(kit.box(1.3, 0.03, 0.46, COLORS.clay, 0, 0, -0.23));
      const wax = part(kit.mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 8), COLORS.coral));
      wax.position.set(0, 0.2, 0.12);
      return { group, paper, hinge, wax };
    }
    const letters = game.letters.map(envelope);
    let after = 0, shown = false;

    return {
      draw(ahead, dt) {
        const over = game.read !== null || game.slam || game.letters.every(l => l.sealed);
        if (over) after += dt;
        const ticks = over ? after * 60 : ahead * 60, glide = over ? 0 : game.speed * ticks;
        for (const [i, bar] of bars.entries()) bar.position.x = -12 + (i * 1.3 + game.run + glide) % 16.9;
        for (const [i, letter] of game.letters.entries()) {
          const { group, paper, hinge, wax } = letters[i];
          const k = letter.stamped === null ? (letter.sealed ? 1 : 0) : clamp((game.t - letter.stamped + ticks) / 8);
          const read = game.read === letter.id ? ease(clamp(after * 3)) : 0;
          group.position.set(letter.x + glide, 0.2, 0);
          paper.visible = k < 1;
          paper.position.set(0, 0.45 - 0.5 * k + read * 2.2, -0.15);
          paper.scale.setScalar(1 + read * 0.6);
          hinge.rotation.x = 1.2 + (Math.PI - 1.2) * ease(k);
          wax.scale.setScalar(Math.max(0.001, clamp((k - 0.5) * 2) * (1 + Math.sin(clamp((k - 0.5) * 2) * Math.PI) * 0.4)));
        }
        // The press drops in four ticks and rises in eight.
        const p = game.press + ticks, down = p < 4 ? ease(p / 4) : p < COOL ? 1 - ease((p - 4) / (COOL - 4)) : 0;
        const y = 2.9 - 2.15 * down;
        head.position.set(0, y, 0);
        rod.scale.y = 3.9 - (y + 0.25);
        rod.position.set(0, (3.9 + y + 0.25) / 2, 0);
        if (!over) return;
        if (!shown) {
          shown = true;
          if (game.slam) kit.burst(0, 0.5, 0, COLORS.coral);
          else if (game.read !== null) {
            bubble.material.map = words(NOTES[game.note]);
            watcher.play('wave');
          } else {
            kit.burst(0, 0.6, 0, COLORS.mustard, 24);
            bubble.material.map = words(['???', 'не прочитать']);
          }
          if (!game.slam) bubble.position.set(...kit.at(2.45, 3, 2.4));
        }
        if (!game.slam) bubble.scale.set(4.6, 2.3).multiplyScalar(Math.max(0.001, ease(clamp(after * 5))));
      },
    };
  },
};
