// Sort the mail: open letters go to one box, sealed ones to the other.
import { COLORS } from '../palette.js';

const COUNT = [7, 8, 9], LIMIT = [80, 80, 66], GAP = 8; // letters, ticks for each of them, ticks before the next one

export default {
  id: 'sort',
  command: 'Sort the mail!',
  hint: ['Open ones left, sealed ones right', 'Swipe the red ones down', 'The boxes swapped places'],
  zcash: 'With Zcash you choose: send money in the open or shielded.',
  controls: 'swipe',
  seconds: 11,
  twists: ['fast'],

  rules({ random, level }) {
    const kinds = level === 2 ? ['open', 'sealed', 'fake'] : ['open', 'sealed'];
    const mail = Array.from({ length: COUNT[level - 1] }, () => kinds[Math.floor(random() * kinds.length)]);
    mail.splice(0, 2, ...(random() < 0.5 ? ['open', 'sealed'] : ['sealed', 'open'])); // both boxes are shown at once
    const way = level === 3 ? { open: 'right', sealed: 'left' } : { open: 'left', sealed: 'right', fake: 'down' };
    return {
      mail, way, limit: LIMIT[level - 1], index: 0, t: 0, wait: GAP, wrong: null, // wrong: where the last letter went by mistake
      step(action) {
        if (this.wait) { this.wait--; return; }
        if (action === 'left' || action === 'right' || action === 'down' && level === 2) {
          if (action !== way[mail[this.index]]) { this.wrong = action; return 'lose'; }
          this.t = 0;
          this.wait = GAP;
          if (++this.index === mail.length) return 'win';
        } else if (++this.t > this.limit) { this.wrong = 'late'; return 'lose'; }
      },
    };
  },

  bot: game => game.wait || game.t < 5 ? null : game.way[game.mail[game.index]],

  view(kit, game) {
    const { THREE } = kit, OUT = { left: [-3.1, -0.4, 2.5], right: [3.1, -0.4, 2.5], down: [0, -5, 5], late: [0, -5, 0] };
    kit.iso(kit.at(0, 2.8, 0), 19);
    kit.sky();
    const add = (across, up, near, ...meshes) => {
      const group = kit.add(new THREE.Group());
      group.add(...meshes);
      group.position.set(...kit.at(across, up, near));
      return group;
    };
    /** A letter that looks at the player. */
    function letter(kind) {
      const paper = kind === 'fake' ? COLORS.coral : COLORS.cream, parts = [kit.box(2.3, 1.5, 0.2, paper)];
      if (kind === 'open') parts.push(kit.box(1.9, 1.3, 0.12, COLORS.stone, 0, 0.75, -0.05), ...[0.95, 1.15].map(y => kit.box(1.3, 0.08, 0.16, COLORS.blue, 0, y, -0.04)), kit.box(2.3, 0.12, 0.26, COLORS.clay, 0, 0.7, 0));
      else if (kind === 'sealed') parts.push(kit.box(1.8, 0.12, 0.26, COLORS.clay, 0, 0.45, 0), kit.box(1.1, 0.12, 0.26, COLORS.clay, 0, 0.22, 0), kit.box(0.55, 0.55, 0.34, COLORS.coral, 0, -0.1, 0));
      else parts.push(...[1, -1].map(side => { const bar = kit.box(1.3, 0.2, 0.3, COLORS.ink); bar.rotation.z = side * Math.PI / 4; return bar; }));
      const group = add(0, 1.6, -2.5, ...parts);
      group.rotation.y = Math.PI / 4;
      return group;
    }
    const letters = game.mail.map(letter);
    add(0, 0, -2.5, kit.box(2, 12, 2, COLORS.sand, 0, -6.4, 0), kit.box(2.4, 0.4, 2.4, COLORS.stone, 0, -0.2, 0));
    // The boxes: a glassy one for open letters, a closed vault with a seal for the others.
    for (const kind of ['open', 'sealed']) {
      const open = kind === 'open', color = open ? COLORS.blue : COLORS.sage, side = game.way[kind] === 'left' ? -1 : 1;
      const front = new THREE.Group(); // the sign on the box looks at the player
      front.add(...(open ? [kit.box(1.1, 0.75, 0.12, COLORS.cream), kit.box(0.7, 0.1, 0.18, COLORS.blue, 0, 0.1, 0), kit.box(0.7, 0.1, 0.18, COLORS.blue, 0, -0.12, 0)] : [kit.box(1.1, 0.75, 0.12, COLORS.cream), kit.box(0.4, 0.4, 0.2, COLORS.coral)]));
      front.rotation.y = Math.PI / 4;
      front.position.set(1.05, 1, 1.05);
      add(side * 3.1, -3.2, 2.5, kit.box(1.9, 10, 1.9, COLORS.sand, 0, -5.2, 0), kit.box(1.9, 1.9, 1.9, color, 0, 0.75, 0), kit.box(1.4, 0.1, 1.4, COLORS.ink, 0, 1.72, 0), front);
    }
    const flown = letters.map(() => 0);
    let clock = 0, bursts = 0, done = false;

    return {
      draw(ahead, dt) {
        clock += dt;
        letters.forEach((mesh, i) => {
          const gone = i < game.index, lost = i === game.index && game.wrong;
          mesh.visible = gone ? flown[i] < 1 : i === game.index;
          if (gone || lost) {
            flown[i] = Math.min(1, flown[i] + dt * 4.5);
            const [x, y, z] = OUT[lost || game.way[game.mail[i]]], k = flown[i];
            mesh.position.set(...kit.at(x * k, 1.6 + (y - 1.6) * k + Math.sin(k * Math.PI) * 1.2, -2.5 + (z + 2.5) * k));
            mesh.scale.setScalar(1 - k * 0.55);
          } else if (i === game.index) {
            const late = game.t / game.limit; // it drops in, then shakes when the time is nearly over
            mesh.position.set(...kit.at(late > 0.55 ? Math.sin(clock * 45) * 0.09 : 0, 1.6 + game.wait / GAP * 2.5, -2.5));
          }
        });
        for (; bursts < game.index; bursts++) {
          const [x, , z] = OUT[game.way[game.mail[bursts]]];
          kit.burst(...kit.at(x, -1, z), COLORS.cream, 6);
        }
        const won = game.index === game.mail.length;
        if (done || !won && !game.wrong) return;
        done = true;
        kit.burst(...kit.at(0, 2, -2.5), won ? COLORS.mustard : COLORS.coral, 26);
      },
    };
  },
};
