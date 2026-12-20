// Run and jump over the blocks. Do not jump under the red ones.
import { COLORS } from '../palette.js';
import { FACING, finale, group } from './parts.js';

const X = -2.2, LIFT = 8.5, PULL = 22, NEAR = 0.7, LOW = 0.7, SPEED = [5, 5.8, 5.4], COUNT = [5, 6, 6];

export default {
  id: 'jump',
  command: 'Прыгай!',
  hint: ['Тап: прыжок через блок', 'Теперь быстрее', 'Под красными не прыгай'],
  zcash: 'За перевод в Zcash берут небольшую комиссию. Её получает майнер.',
  controls: 'tap',
  seconds: 10,
  twists: ['fast'],

  rules({ random, level }) {
    const speed = SPEED[level - 1], blocks = [];
    let x = 5.5;
    for (let i = 0; i < COUNT[level - 1]; i++) {
      blocks.push({ x, high: level === 3 && i > 0 && random() < 0.45 });
      x += 5.4 + random() * 1.6;
    }
    return {
      blocks, speed, y: 0, v: 0, hit: null, run: 0, end: null,
      step(action) {
        if (action === 'tap' && !this.y) this.v = LIFT;
        if (this.v || this.y) {
          this.y += this.v / 60;
          this.v -= PULL / 60;
          if (this.y <= 0) this.y = this.v = 0;
        }
        this.run += speed / 60;
        for (const block of blocks) {
          block.x -= speed / 60;
          if (Math.abs(block.x - X) < NEAR && (block.high ? this.y > 0.35 : this.y < LOW)) { this.hit = block; return this.end = 'lose'; }
        }
        if (blocks[blocks.length - 1].x < X - NEAR) return this.end = 'win';
      },
    };
  },

  bot(game) {
    const next = game.blocks.find(b => b.x > X && !b.high);
    return next && !game.y && next.x - X < game.speed * 0.39 ? 'tap' : null;
  },

  view(kit, game) {
    const TILE = 2.2, TILES = 8;
    kit.iso(kit.at(0, 1.6, 0), 17);
    kit.sky();
    const tiles = Array.from({ length: TILES }, (_, i) => {
      const tile = group(kit, [0, 0, 0], kit.box(TILE - 0.06, 1.4, 2.4, i % 2 ? COLORS.sand : COLORS.stone, 0, -0.7, 0));
      tile.rotation.y = FACING;
      return tile;
    });
    const blocks = game.blocks.map(({ high }) => {
      const block = high
        ? group(kit, [0, 0, 0], kit.box(0.8, 0.7, 2.4, COLORS.coral, 0, 3.1, 0), kit.box(0.14, 2.8, 0.14, COLORS.deep, 0, 1.4, -1.1))
        : group(kit, [0, 0, 0], kit.box(0.8, LOW, 2, COLORS.blue, 0, LOW / 2, 0), kit.box(0.84, 0.16, 2.04, COLORS.cream, 0, LOW / 2, 0));
      block.rotation.y = FACING;
      return block;
    });
    const hero = kit.hero('hoodie'), end = finale(kit);
    return {
      draw(ahead) {
        const go = game.end ? 0 : ahead, shift = (game.run + game.speed * go) % (TILE * 2);
        tiles.forEach((tile, i) => tile.position.set(...kit.at((i - TILES / 2 + 1) * TILE - shift)));
        game.blocks.forEach((block, i) => {
          const x = block.x - game.speed * go;
          blocks[i].visible = Math.abs(x) < 8;
          blocks[i].position.set(...kit.at(x));
        });
        hero.figure.position.set(...kit.at(X, Math.max(0, game.y + game.v * go), 0));
        hero.figure.rotation.y = game.end === 'win' ? FACING : Math.PI * 0.75;
        hero.play(game.end === 'win' ? 'wave' : game.hit ? 'fall' : 'run');
        end(game, X, 1.5, 0);
      },
    };
  },
};
