// Everybody does the same, one person does not.
import { COLORS } from '../palette.js';

const MOVES = ['idle', 'wave', 'run', 'walk'], PEOPLE = ['hoodie', 'girl', 'tee', 'punk', 'suit'];

export default {
  id: 'crowd',
  command: 'Find the odd one!',
  hint: 'Tap the one who is different',
  zcash: 'The more shielded payments there are, the harder it is to single out yours.',
  controls: 'pick',
  seconds: 7,
  twists: ['fast', 'flip', 'dark'],

  rules({ random, level }) {
    const any = (list, not) => { const left = list.filter(x => x !== not); return left[Math.floor(random() * left.length)]; };
    const rows = level + 2, size = rows * 3, odd = Math.floor(random() * size), move = any(MOVES), hero = any(PEOPLE);
    // Level 1: another person. Level 2: another movement. Level 3: movement in a mixed crowd.
    const people = Array.from({ length: size }, (_, i) => ({
      hero: level === 1 ? hero : level === 2 ? hero : any(PEOPLE), move, at: random(),
    }));
    if (level === 1) people[odd].hero = any(PEOPLE, hero);
    else people[odd].move = any(MOVES, move);
    return {
      people, rows, odd, picked: null,
      step(action) {
        if (!action?.startsWith('pick:')) return;
        this.picked = Number(action.slice(5));
        return this.picked === odd ? 'win' : 'lose';
      },
    };
  },

  bot: game => `pick:${game.odd}`,

  view(kit, game) {
    const ACROSS = 1.9, BACK = 2.6, middle = (game.rows - 1) * BACK / 2; // rows go back up the screen, so nobody hides anybody
    kit.iso(kit.at(0, 1.1, -middle), 7.5 + game.rows * 2.2);
    kit.sky();
    const heroes = game.people.map((p, i) => {
      const spot = kit.at((i % 3 - 1) * ACROSS, 0, -Math.floor(i / 3) * BACK);
      kit.box(1.5, 0.5, 1.5, (i + Math.floor(i / 3)) % 2 ? COLORS.sand : COLORS.stone, spot[0], -0.25, spot[2]); // each person on a tile
      const hero = kit.hero(p.hero);
      hero.figure.position.set(...spot);
      hero.figure.rotation.y = Math.PI / 4;
      hero.figure.userData.id = i;
      hero.play(p.move);
      hero.mixer.update(p.move === 'idle' ? p.at : 0.01); // the same movement in step makes the odd one stand out
      return hero;
    });
    return {
      draw() {
        if (game.picked === null) return;
        heroes[game.odd].play('wave');
        if (game.picked !== game.odd) heroes[game.picked].play('fall');
      },
      pick: (x, y) => kit.pick(x, y, heroes.map(h => h.figure)),
    };
  },
};
