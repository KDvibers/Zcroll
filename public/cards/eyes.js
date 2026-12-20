// Eyes open on the towers. Close every stranger's eye in time, but leave the friends you gave a viewing key.
import { COLORS } from '../palette.js';

const SPOTS = [[-2.6, -4.6], [2.6, -4.6], [0, 0], [-2.6, 4.6], [2.6, 4.6]]; // across, near
const COUNT = [8, 10, 10], EVERY = [42, 60, 40], OPEN = [80, 88, 80], FRIEND = 62; // ticks

export default {
  id: 'eyes',
  command: 'Close the eyes!',
  hint: ['Tap the open eyes', 'They open in pairs', 'Leave the green eyes open'],
  zcash: 'A viewing key is yours to give. Only those who have it can see your payments.',
  controls: 'pick',
  seconds: 10,
  twists: ['fast', 'flip'],

  rules({ random, level }) {
    const any = n => Math.floor(random() * n), limit = OPEN[level - 1];
    const eyes = SPOTS.map((_, id) => ({ id, open: 0, friend: false, rest: 0 })); // open: ticks since it opened, 0 is closed
    // Level 2: eyes open in pairs. Level 3: three of them are friends, never the first one.
    const queue = Array(COUNT[level - 1]).fill(false);
    if (level === 3) for (let left = 3; left;) { const i = 1 + any(queue.length - 1); if (!queue[i]) { queue[i] = true; left--; } }
    return {
      eyes, limit, left: queue.length, wait: 12, seen: null, hurt: null,
      step(action) {
        const eye = action?.startsWith('pick:') ? eyes[Number(action.slice(5))] : null;
        if (eye?.open) {
          if (eye.friend) { this.hurt = eye; return 'lose'; }
          Object.assign(eye, { open: 0, rest: 20 });
        }
        for (const e of eyes) {
          if (e.rest) e.rest--;
          if (!e.open) continue;
          e.open++;
          if (e.friend && e.open > FRIEND) Object.assign(e, { open: 0, rest: 20 });
          else if (e.open > limit) { this.seen = e; return 'lose'; }
        }
        if (--this.wait <= 0 && queue.length) {
          this.wait = EVERY[level - 1];
          for (let i = 0; i < (level === 2 ? 2 : 1); i++) {
            const free = eyes.filter(e => !e.open && !e.rest);
            if (!free.length) { this.wait = 6; break; }
            Object.assign(free[any(free.length)], { open: 1, friend: queue.shift() });
          }
          this.left = queue.length;
        }
        if (!queue.length && eyes.every(e => !e.open)) return 'win';
      },
    };
  },

  bot(game) {
    const eye = game.eyes.find(e => e.open > 8 && !e.friend);
    return eye ? `pick:${eye.id}` : null;
  },

  view(kit, game) {
    const { THREE } = kit;
    kit.iso(kit.at(0, 1.4, 0), 19);
    kit.sky();
    const towers = SPOTS.map(([across, near], id) => {
      const [x, , z] = kit.at(across, 0, near);
      kit.box(1.7, 12, 1.7, COLORS.sand, x, -6, z);
      kit.box(2.1, 0.35, 2.1, COLORS.stone, x, 0.1, z);
      // The eye looks at the player: a frame, the white, an iris, and two lids that slide apart.
      const eye = kit.add(new THREE.Group());
      const frame = kit.box(3, 2.1, 0.5, COLORS.clay), iris = kit.box(0.95, 0.95, 0.16, COLORS.ink, 0, 0, 0.36);
      const lids = [1, -1].map(side => kit.box(2.7, 0.92, 0.3, COLORS.stone, 0, side * 0.45, 0.45));
      eye.add(frame, kit.box(2.6, 1.7, 0.2, COLORS.cream, 0, 0, 0.2), iris, kit.box(0.35, 0.35, 0.2, COLORS.cream, 0.18, 0.18, 0.4), ...lids);
      eye.position.set(x, 1.6, z);
      eye.rotation.y = Math.PI / 4;
      eye.userData.id = id;
      return { eye, frame, iris, lids, gap: 0 };
    });
    const paint = (mesh, color) => mesh.material.color.set(color);
    let clock = 0, done = false;

    return {
      draw(ahead, dt) {
        clock += dt;
        game.eyes.forEach((e, i) => {
          const { eye, frame, iris, lids } = towers[i], tower = towers[i], angry = e.open > game.limit * 0.6 && !e.friend;
          tower.gap += ((e.open ? 1 : 0) - tower.gap) * Math.min(1, dt * 14);
          lids.forEach((lid, n) => {
            lid.scale.y = 1 - tower.gap * 0.86;
            lid.position.y = (n ? -1 : 1) * (0.45 + tower.gap * 0.4);
          });
          paint(frame, e.open ? (e.friend ? COLORS.sage : angry ? COLORS.coral : COLORS.mustard) : COLORS.clay);
          paint(iris, e.open && e.friend ? COLORS.sage : COLORS.ink);
          iris.position.x = Math.sin(clock * 3 + i) * 0.2;
          eye.position.y = 1.6 + (angry ? Math.sin(clock * 40) * 0.06 : 0);
          eye.scale.setScalar(1 + (game.seen === e || game.hurt === e ? 0.25 : 0));
        });
        const end = game.seen ?? game.hurt, won = !game.left && game.eyes.every(e => !e.open);
        if (done || !end && !won) return;
        done = true;
        const at = towers[end?.id ?? 2].eye.position;
        kit.burst(at.x, at.y + 1, at.z, end ? COLORS.coral : COLORS.mustard, 24);
      },
      pick: (x, y) => kit.pick(x, y, towers.map(t => t.eye)),
    };
  },
};
