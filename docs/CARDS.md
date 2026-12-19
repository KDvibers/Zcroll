# How to make a card

A card is one mini-game of 5-10 seconds in one file: `public/cards/<id>.js`. The feed calls it, shows the command, counts time, lives and score, and adds twists. The card only says what happens.

## The file

```js
export default {
  id: 'tram',                    // same as the file name
  command: 'Донеси письмо!',     // up to 18 characters, an order to the player
  hint: 'Тап: шаг вперёд',       // how to control it, shown only the first time
  zcash: 'К переводу Zcash можно приложить сообщение. Чужие его не прочитают.', // up to 90 characters, true, shown after the card
  controls: 'tap',               // 'tap' | 'swipe' | 'hold' | 'pick'
  seconds: 9,                    // 4..12
  timeout: 'lose',               // optional: 'win' when surviving is the goal
  twists: ['fast', 'flip', 'dark'], // optional: which twists suit the card, all by default
  from: 0,                       // optional: first position in the feed where it may appear

  rules({ random, level, seconds }) { return { /* state */ step(action) { /* return 'win', 'lose' or nothing */ } }; },
  bot(game) { return null; },    // the action a perfect player makes now
  view(kit, game) { return { draw(ahead, dt) {}, pick(x, y) {} }; },
};
```

## rules: the game without pictures

- `step(action)` runs 60 times a second. `action` is null most of the time.
- Actions: `'tap'`; `'left' 'right' 'up' 'down'` for swipe (a short tap gives `'tap'`); `'press' 'release'` for hold; `'pick:<id>'` for pick.
- `random()` is the only source of chance. No `Math.random`, `Date`, `Math.sin`, `Math.cos`, `Math.pow`, DOM or THREE here: a server replays the rules and must get the same result.
- `level` is 1, 2 or 3. A higher level must change the rules, not only the speed: a second target, a fake, the opposite goal.
- Doing nothing must lose, and every round must be possible to win.

## view: the picture

`view` runs once and builds the scene. `draw(ahead, dt)` runs every frame: it moves objects to match `game` and changes nothing in it. `ahead` is the time in seconds since the last tick, for smooth movement (`z + speed * ahead`).

With `controls: 'pick'` the view also needs `pick(x, y)`, usually `(x, y) => kit.pick(x, y, objects)`, where every object has `userData.id`.

Ready parts in `kit` (see `public/stage.js`):

| Call | What it gives |
|---|---|
| `kit.camera([x,y,z], [x,y,z], angle)` | position, target, vertical angle. The frame is 9:16 |
| `kit.street({ rails, empty })` | city street along z, road 7.9 wide |
| `kit.plaza(floor, background)` | plain coloured studio |
| `kit.hero(id)` | `hoodie girl tee punk suit cop`; `.figure`, `.play('idle' 'walk' 'run' 'roll' 'fall' 'wave')` |
| `kit.model(name)` | `tram taxi red green white blue orange tree lamp bollard planter manhole house_small house_medium house_large` |
| `kit.box(w, h, d, color, x, y, z, { glow, opacity, metal, map })`, `kit.mesh(geometry, color, options)` | own shapes; `kit.THREE` has the geometries |
| `kit.texture(w, h, paint)` | a picture from the 2D canvas, pass it as `map` |
| `kit.burst(x, y, z, color)`, `kit.light(0.2)` | sparks, night |

Keep the bottom 15% of the screen free of things to tap: the seal button is there in the feed of the day.

One unit is a metre, people are 1.8 tall, y is up, models face +z. Show the result in the scene: the hero falls on a loss and waves on a win.

## Check

1. Add the card to `public/cards/mine.js` or `public/cards/friend.js` (each developer has one file).
2. `npm test` checks every card: the bot wins at least 98 of 100 rounds on every level, doing nothing loses, replays match.
3. `npm start`, then http://localhost:3000/#card=tram plays only this card. Reload the page after changing the address.
