# Zcroll

An endless feed of mini-games about privacy, for Zcash Build Weekend, category Games & Entertainment.

**Status: work in progress.** The feed, the feed of the day and the first cards work. Zcash is not connected yet.

## 1. Team

- yergaliuly: developer
- second developer: to be added

## 2. Project description

Every post in the feed is a game of 5-10 seconds. Win it and the feed scrolls to the next one, faster and with surprises: in the dark, upside down, on higher levels with new rules. Three mistakes end the run. Every card shows one idea behind Zcash, such as hiding among others or a sealed message.

**Feed of the day.** Everyone gets the same cards and one attempt. After any card a player can seal the score and stop, or keep scrolling. Three mistakes before sealing burn the score. Nobody sees other scores until the day ends at midnight in Kazakhstan. That is what makes sealing a risk: with open scores the last player would simply score one more than the leader and stop.

Points have no monetary value. There is no real-money gambling.

## 3. Zcash integration

Planned on Zcash testnet, not implemented yet: every sealed result of the day goes into a shielded memo, so its existence and time are fixed on the blockchain while the score stays unreadable. Then the viewing key of that day is published and anyone can check the results.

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

Open http://localhost:3000. Set `PORT` to use another port, and `FEED_MINUTES=5` to make the feed of the day last five minutes instead of a day. Runs are kept in `data/zcroll.db`. [docs/CARDS.md](docs/CARDS.md) explains how to add a card.

## 6. Testing

```sh
npm test
```

The tests play every card on every level and check that a replay of the inputs gives the same score, that scores stay hidden until the day ends, that cheating runs are refused, and that the server serves only public files.

## 7. Project limitations

- Sealed scores are hidden from other players, not from the server.
- The server replays every sealed run, so a made-up score is refused. It cannot tell a person from a bot.
- One attempt is tied to a browser, so a person with several browsers can play more than once.
- Updating the cards in the middle of a day breaks the runs being played at that moment.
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
