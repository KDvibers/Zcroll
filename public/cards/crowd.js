// Everybody does the same, one person does not.
const MOVES = ['idle', 'wave', 'run', 'walk'], PEOPLE = ['hoodie', 'girl', 'tee', 'punk', 'suit'];

export default {
  id: 'crowd',
  command: 'Найди лишнего!',
  hint: 'Тапни того, кто не как все',
  zcash: 'Чем больше скрытых переводов в сети, тем труднее выделить твой.',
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
    kit.plaza('#ffd45e', '#f2a93b');
    const deep = (game.rows - 1) * 2.1;
    kit.camera([0, 8.5 + game.rows * 0.7, 6.5 + game.rows * 0.5], [0, 0.6, -deep / 2 + 0.2], 42);
    const heroes = game.people.map((p, i) => {
      const hero = kit.hero(p.hero);
      hero.figure.position.set((i % 3 - 1) * 1.75, 0, -Math.floor(i / 3) * 2.1);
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
