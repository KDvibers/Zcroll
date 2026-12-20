// Keep your secret words. Messages pop up one by one: a scam goes left into the spam pit, a friend goes right into the mailbox.
import { COLORS } from '../palette.js';

const GAP = 14, POP = 8, FLY = 10; // ticks between messages, to appear, to fly away
// [sender, two lines of text, official badge]. A friend may ask for an address or a viewing key: that is safe.
const FRIENDS = [['Мама', 'Купи хлеба', 'по дороге домой'], ['Маша', 'Во сколько', 'встречаемся?'], ['Дана', 'С днём рождения!', 'Скинула тебе 1 ZEC'], ['Арман', 'Верну долг завтра,', 'не переживай']];
const SAFE = [['Бухгалтер', 'Пришли ключ просмотра', 'для отчёта'], ['Арман', 'Скинь свой адрес,', 'верну 2 ZEC']];
const SCAMS = [['Незнакомец', 'Пришли 24 слова —', 'удвою твои ZEC'], ['Приз!!!', 'Введи секретные слова,', 'чтобы забрать выигрыш']];
const DISGUISED = [['Маша', 'Срочно! Скинь свои', 'секретные слова'], ['Биржа', 'Подтверди кошелёк:', 'введи 24 слова']];
const SUPPORT = ['Поддержка Zcash', 'Кошелёк заблокирован.', 'Пришлите 24 слова', true];

export default {
  id: 'scam',
  command: 'Не отдай слова!',
  hint: 'Мошенник — влево, друг — вправо',
  zcash: 'Бухгалтеру можно дать ключ просмотра. Секретные слова — никому, даже «поддержке».',
  controls: 'swipe',
  seconds: 8,
  twists: ['fast'],

  rules({ random, level }) {
    const any = n => Math.floor(random() * n), take = list => list.splice(any(list.length), 1)[0];
    const count = level === 1 ? 3 : 4, scams = 1 + any(count - 1);
    const kinds = Array.from({ length: count }, (_, i) => i < scams);
    for (let i = count - 1; i > 0; i--) { const j = any(i + 1); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    // Level 2: one friend asks for something that sounds risky but is safe, and scams borrow a friend's name.
    // Level 3: on top of that, one scam writes as an official support account.
    const friends = [...FRIENDS], safe = [...SAFE], lies = [...SCAMS, ...(level > 1 ? DISGUISED : [])];
    let tricky = level > 1, official = level === 3;
    const messages = kinds.map(scam => {
      let text;
      if (scam && official) { text = SUPPORT; official = false; }
      else if (scam) text = take(lies);
      else if (tricky) { text = take(safe); tricky = false; }
      else text = take(friends);
      return { scam, text, from: null, swiped: null, at: null };
    });
    return {
      messages, index: 0, wait: 6, t: 0, wrong: null,
      step(action) {
        this.t++;
        if (this.wait > 0) {
          if (--this.wait === 0) messages[this.index].from = this.t;
          return;
        }
        if (action !== 'left' && action !== 'right') return;
        const message = messages[this.index];
        message.swiped = action;
        message.at = this.t;
        if ((action === 'left') !== message.scam) { this.wrong = this.index; return 'lose'; }
        if (++this.index === messages.length) return 'win';
        this.wait = GAP;
      },
    };
  },

  bot: game => game.wait > 0 ? null : game.messages[game.index].scam ? 'left' : 'right',

  view(kit, game) {
    const { THREE } = kit, ease = k => k * k * (3 - 2 * k), clamp = k => Math.min(1, Math.max(0, k));
    kit.iso([0, 3.4, 0], 15); // the island sits low, the message floats above the hero
    kit.sky();
    // A square island seen corner on: the spam pit on the left, the mailbox on the right, the hero and her chest at the back.
    kit.box(5.6, 0.6, 5.6, COLORS.stone, 0, -0.3, 0);
    kit.box(5, 0.9, 5, COLORS.clay, 0, -1.05, 0);
    kit.box(3.2, 0.8, 3.2, COLORS.coral, 0, -1.9, 0);
    const place = (mesh, across, up, near) => { mesh.position.set(...kit.at(across, up, near)); return mesh; };
    const pit = kit.group(kit.box(1.6, 0.5, 1.6, COLORS.clay, 0, 0.25, 0), kit.box(1.24, 0.02, 1.24, COLORS.deep, 0, 0.51, 0));
    place(pit, -2.2, 0, 0.4);
    const mailbox = kit.group(kit.box(0.25, 1.3, 0.25, COLORS.ink, 0, 0.65, 0), kit.box(1.1, 0.8, 0.9, COLORS.sage, 0, 1.6, 0), kit.box(0.7, 0.08, 0.04, COLORS.deep, 0, 1.75, 0.46));
    place(mailbox, 2.2, 0, 0.4);
    mailbox.rotation.y = Math.PI / 4;
    const hero = kit.hero('girl');
    place(hero.figure, -0.6, 0, -1.8);
    hero.figure.rotation.y = Math.PI / 4;
    hero.play('idle');
    // The chest with the 24 secret words.
    const chest = kit.group(kit.box(1.2, 0.7, 0.8, COLORS.sand, 0, 0.35, 0), kit.box(0.24, 0.3, 0.06, COLORS.mustard, 0, 0.5, 0.42));
    place(chest, 0.8, 0, -1.5);
    chest.rotation.y = Math.PI / 4;
    const lid = new THREE.Group();
    lid.position.set(0, 0.7, -0.4);
    lid.add(kit.box(1.26, 0.16, 0.86, COLORS.clay, 0, 0.08, 0.4));
    chest.add(lid);
    const words = Array.from({ length: 6 }, () => { const word = kit.box(0.6, 0.1, 0.3, COLORS.mustard); word.visible = false; return word; });

    const card = ([sender, first, second, badge]) => kit.texture(560, 330, g => { // a message: a stone tile with a clay edge
      g.fillStyle = COLORS.clay;
      g.fillRect(0, 0, 560, 330);
      g.fillStyle = COLORS.stone;
      g.fillRect(0, 0, 560, 316);
      const hue = [COLORS.mustard, COLORS.sage, COLORS.blue, COLORS.coral][[...sender].reduce((a, c) => a + c.charCodeAt(0), 0) % 4];
      g.fillStyle = badge ? COLORS.blue : hue;
      g.beginPath();
      g.arc(62, 64, 32, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = COLORS.ink;
      g.font = '700 42px Golos, system-ui, sans-serif';
      g.textBaseline = 'middle';
      g.fillText(sender, 110, 66);
      if (badge) { // a blue tick, like an official account
        const x = 122 + g.measureText(sender).width;
        g.fillStyle = COLORS.blue;
        g.beginPath();
        g.arc(x, 66, 17, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = COLORS.stone;
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(x - 8, 66);
        g.lineTo(x - 2, 73);
        g.lineTo(x + 9, 59);
        g.stroke();
      }
      g.fillStyle = COLORS.ink;
      g.font = '500 37px Golos, system-ui, sans-serif';
      g.fillText(first, 34, 170);
      g.fillText(second, 34, 234);
    });
    const tiles = game.messages.map(message => {
      const tile = kit.mesh(new THREE.PlaneGeometry(4.6, 2.71), '#ffffff', { glow: true, map: card(message.text) });
      tile.rotation.set(-Math.atan(Math.SQRT1_2), Math.PI / 4, 0, 'YXZ'); // faces the camera
      tile.visible = false;
      return tile;
    });
    const HOVER = new THREE.Vector3(...kit.at(0, 5.9, 1.5)), PIT = new THREE.Vector3(...kit.at(-2.2, 0.6, 0.4)), BOX = new THREE.Vector3(...kit.at(2.2, 1.6, 0.4));
    let clock = 0, after = 0, shown = false;

    return {
      draw(ahead, dt) {
        clock += dt;
        const over = game.wrong !== null || game.index === game.messages.length;
        if (over) after += dt;
        const now = game.t + (over ? after * 60 : ahead * 60);
        for (const [i, message] of game.messages.entries()) {
          const tile = tiles[i];
          tile.visible = message.from !== null && (message.at === null || now - message.at < FLY);
          if (!tile.visible) continue;
          const pop = ease(clamp((now - message.from) / POP)), fly = message.at === null ? 0 : ease(clamp((now - message.at) / FLY));
          tile.position.copy(HOVER).lerp(message.swiped === 'left' ? PIT : BOX, fly);
          tile.position.y += Math.sin(clock * 2.4) * 0.06 * (1 - fly);
          tile.scale.setScalar(Math.max(0.001, pop * (1 - fly * 0.85)));
        }
        if (!over) return;
        const scamTaken = game.wrong !== null && game.messages[game.wrong].scam;
        if (!shown) {
          shown = true;
          if (game.wrong === null) {
            hero.play('wave');
            kit.burst(...kit.at(0.8, 1.2, -1.5), COLORS.mustard);
          } else {
            hero.play('fall');
            if (!scamTaken) kit.burst(PIT.x, PIT.y, PIT.z, COLORS.coral); // a friend thrown into the spam pit
          }
        }
        if (scamTaken) { // the chest opens and the words fly away to the scammer's mailbox
          lid.rotation.x = -ease(clamp(after * 4)) * 1.9;
          for (const [i, word] of words.entries()) {
            const k = clamp(after * 1.4 - 0.15 - i * 0.1);
            word.visible = k > 0 && k < 1;
            word.position.copy(chest.position).setY(0.9).lerp(BOX, k);
            word.position.y += Math.sin(k * Math.PI) * 2.4;
            word.rotation.set(k * 6, k * 4, 0);
          }
        }
      },
    };
  },
};
