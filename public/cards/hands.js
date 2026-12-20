// The coin rolls on; the watchers' hands reach up from the road. A tap jumps, a tap in the air jumps again.
import { COLORS } from '../palette.js';

const START = 3, WAIT = 20, SPEED = 0.07, JUMP = 0.16, FALL = 0.008, NEAR = 0.6;
const LOW = 0.7, TALL = 1.9, GROW = 4.4; // hand heights; on level 3 a low hand may stretch when the coin is GROW metres away

export default {
  id: 'hands',
  command: 'Перепрыгни руки!',
  hint: 'Тап: прыжок. Ещё тап: выше',
  zcash: 'Скрытый перевод Zcash не схватить чужими руками: сумму и адреса видят только участники.',
  controls: 'tap',
  seconds: 8,
  twists: ['fast'],

  rules({ random, level }) {
    const hands = [];
    let z = -3;
    for (let i = 0; i < 4; i++) {
      const tall = level === 2 && i > 0 && random() < 0.5;
      const grows = level === 3 && i > 0 && random() < 0.6;
      hands.push({ z, tall: tall || grows, grows, h: tall ? TALL : LOW });
      z -= 5.2 + random() * 1;
    }
    const goal = z + 2;
    return {
      hands, goal, t: 0, z: START, y: 0, vy: 0, spare: 1, caught: null,
      step(action) {
        this.t++;
        if (action === 'tap') {
          if (this.y === 0) this.vy = JUMP;
          else if (this.spare > 0) { this.vy = JUMP; this.spare--; } // one more jump in the air
        }
        if (this.t > WAIT) this.z -= SPEED;
        if (this.y > 0 || this.vy > 0) {
          this.y += this.vy;
          this.vy -= FALL;
          if (this.y <= 0) { this.y = 0; this.vy = 0; this.spare = 1; }
        }
        for (const hand of hands) {
          if (hand.grows && this.z - hand.z < GROW) hand.h = Math.min(TALL, hand.h + 0.12);
          if (Math.abs(this.z - hand.z) < NEAR && this.y < hand.h) { this.caught = hand; return 'lose'; }
        }
        if (this.z <= goal) return 'win';
      },
    };
  },

  bot(game) {
    const hand = game.hands.find(h => h.z < game.z + NEAR);
    if (!hand) return null;
    const dz = game.z - hand.z;
    if (game.y === 0) return dz > 0 && dz <= (hand.tall ? 2.8 : 1.4) ? 'tap' : null;
    return hand.tall && dz <= 2.8 && game.spare > 0 && game.vy <= 0 ? 'tap' : null;
  },

  view(kit, game) {
    const { THREE } = kit, length = START - game.goal + 4, middle = (START + 2 + game.goal - 2) / 2;
    kit.sky();
    // A pale road in the void, with dark holes the hands come out of.
    kit.box(3, 0.5, length, COLORS.stone, 0, -0.25, middle);
    kit.box(2.4, 0.8, length - 0.8, COLORS.clay, 0, -0.9, middle);
    kit.box(1.4, 0.06, length, COLORS.sand, 0, 0.01, middle);
    for (const x of [-1.25, 1.25]) for (let z = START + 1; z > game.goal - 1; z -= 1.6) kit.box(0.3, 0.2, 0.3, COLORS.sand, x, 0.1, z);
    kit.box(2.4, 0.06, 0.5, COLORS.mustard, 0, 0.03, game.goal); // the finish line
    const hands = game.hands.map(hand => {
      kit.box(1.2, 0.04, 0.9, COLORS.deep, 0, 0.03, hand.z);
      const arm = kit.box(0.42, 1, 0.42, COLORS.ink, 0, 0.5, hand.z);
      const palm = kit.box(0.8, 0.42, 0.34, COLORS.coral, 0, 0, hand.z);
      const fingers = [-0.42, -0.24, -0.04, 0.16, 0.34].map((x, i) => kit.box(0.14, i === 0 ? 0.3 : 0.46, 0.16, COLORS.coral, x, 0, hand.z));
      return { arm, palm, fingers };
    });
    const coin = kit.mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 18), COLORS.mustard);
    coin.rotation.order = 'ZXY';
    coin.rotation.z = Math.PI / 2;
    let after = 0, shown = false, h = game.hands.map(hand => hand.h);

    return {
      draw(ahead, dt) {
        const over = !!game.caught || game.z <= game.goal;
        if (over) after += dt;
        const rolling = !over && game.t > WAIT;
        const z = game.z - (rolling ? SPEED * ahead * 60 : 0) - (game.z <= game.goal ? after * 2 : 0);
        const y = game.caught ? Math.max(0, game.y - after * after * 4) : game.y + (game.y > 0 && !over ? game.vy * ahead * 60 : 0);
        coin.position.set(0, 0.45 + Math.max(0, y), z);
        coin.rotation.x = -(START - z) / 0.45;
        kit.iso([0, 1.2, z - 2], 10);
        for (const [i, hand] of game.hands.entries()) {
          h[i] += (hand.h - h[i]) * Math.min(1, dt * 14);
          const { arm, palm, fingers } = hands[i], grab = game.caught === hand ? Math.min(1, after * 4) : 0;
          const wave = Math.sin((game.t + i * 17) / 9) * 0.08; // hands sway while they wait
          arm.scale.y = h[i];
          arm.position.y = h[i] / 2;
          palm.position.y = h[i] + 0.12 + wave;
          fingers.forEach((f, k) => {
            f.position.y = h[i] + 0.5 + wave + (k === 0 ? -0.12 : 0);
            f.rotation.x = -grab * 1.2; // the hand closes on the coin
          });
        }
        if (!over || shown) return;
        shown = true;
        kit.burst(coin.position.x, coin.position.y + 0.3, z, game.caught ? COLORS.coral : COLORS.mustard, 24);
      },
    };
  },
};
