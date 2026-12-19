# Zcroll

An endless feed of mini-games about privacy, for Zcash Build Weekend, category Games & Entertainment.

**Status: work in progress.** The feed and the first cards work. Zcash is not connected yet.

## 1. Team

- yergaliuly: developer
- second developer: to be added

## 2. Project description

Every post in the feed is a game of 5-10 seconds. Win it and the feed scrolls to the next one, faster and with surprises: in the dark, upside down, on higher levels with new rules. Three mistakes end the run. Every card shows one idea behind Zcash, such as hiding among others or a sealed message.

Points have no monetary value. There is no real-money gambling.

## 3. Zcash integration

Planned on Zcash testnet, not implemented yet: one shared feed a day, whose results are sent in shielded memos and stay sealed until the day ends. Then the viewing key of that day is published and anyone can check the results.

## 4. Installation

Install [Node.js](https://nodejs.org) 24 or newer. There are no other dependencies.

```sh
git clone https://github.com/KDvibers/Zcroll.git
cd Zcroll
```

## 5. Running the project

```sh
npm start
```

Open http://localhost:3000. Set `PORT` to use another port. [docs/CARDS.md](docs/CARDS.md) explains how to add a card.

## 6. Testing

```sh
npm test
```

The tests play every card on every level, check that a replay of the inputs gives the same score, and that the server serves only public files.

## 7. Project limitations

- Scores are not checked by the server yet, and the best score is stored only in the browser.
- The interface is in Russian only.

## AI and reused code

The code was written with Claude Code (Claude Opus 5.5). Third-party work in this repository:

- three.js r187 (MIT), bundled in `public/vendor`;
- 3D models, repacked, recoloured and simplified in `public/models`:
  - Quaternius: heroes and guard (Ultimate Modular Men, [Hoodie Character](https://poly.pizza/m/gKLBoRsyKe), [Animated Woman](https://poly.pizza/m/qJ2gsTUBHL)), buildings and street (Downtown City MegaKit), [tree](https://poly.pizza/m/qZtx0AHhcy), cars ([1](https://poly.pizza/m/unqqkULtRU), [2](https://poly.pizza/m/xsMtZhBkxL), [3](https://poly.pizza/m/OyqKvX9xNh)), all CC0;
  - [Tram](https://poly.pizza/m/98JH5DuO2z0) and [Taxi](https://poly.pizza/m/fet47VieV0L) by Poly by Google, [CC-BY 3.0](https://creativecommons.org/licenses/by/3.0/), via Poly Pizza;
  - sky photo [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) by Greg Zaal and Jarod Guest, Poly Haven (CC0);
- Dela Gothic One and Golos Text fonts (SIL Open Font License), in `public/fonts`.

## License

MIT
