# Zcroll

An endless feed of mini-games about privacy, for Zcash Build Weekend, category Games & Entertainment.

**Status: work in progress.** The feed, the feed of the day and the cards work. Sealed results are written to Zcash testnet: for example, transaction `16a1566c6458bd137956eb734b615042002e6aa188330a96ea58af7dac799ba9` holds two of them.

## 1. Team

- yergaliuly: developer
- second developer: to be added

## 2. Project description

Every post in the feed is a game of 5-10 seconds. Win it and the feed scrolls to the next one, faster and with surprises: in the dark, upside down, on higher levels with new rules. Three mistakes end the run. Every card shows one idea behind Zcash, such as hiding among others or a sealed message.

**Feed of the day.** Everyone gets the same cards and one attempt. After any card a player can seal the score and stop, or keep scrolling. Three mistakes before sealing burn the score. Nobody sees other scores until the day ends at midnight in Kazakhstan. Then the leaderboard opens: the last feed and the best scores of all time. That is what makes sealing a risk: with open scores the last player would simply score one more than the leader and stop.

Points have no monetary value. There is no real-money gambling.

## 3. Zcash integration

Zcash testnet, through [zcash.js](https://github.com/zcashlabs/zcashjs):

1. **Sealing.** The server sends every sealed result in the encrypted memo of a shielded payment ([src/zcash.ts](src/zcash.ts), [src/sealer.ts](src/sealer.ts)). The blockchain fixes when it was written, but nobody can read the score.
2. **Opening.** Every feed has its own account. When the feed ends, the game publishes the viewing key of that account only. The key shows the results and cannot spend anything.
3. **Checking.** Anyone can read the results from the blockchain without trusting our server:

```sh
npm run open-feed -- <viewing key> <height>
```

4. **Prize.** When a feed ends, its winner can enter a testnet address, and the game sends 0.01 testnet ZEC there as a shielded payment with the score in the memo. Nobody pays to take part, and testnet coins have no value.

The button "Скопировать ключ" on the results screen copies both values.

What becomes possible because the payments are private: a public record that is written before the end of the game, yet does not tell the last player which score to beat.

## 4. Installation

Install [Node.js](https://nodejs.org) 24.

```sh
git clone https://github.com/KDvibers/Zcroll.git
cd Zcroll
npm install
```

`npm install` also runs [scripts/patch-zcash.mjs](scripts/patch-zcash.mjs), which lets zcash.js 2.0.1 talk to the current testnet servers.

The game runs without a wallet, then results stay only on the server. To write them to Zcash, run `npm run bank`: it creates a testnet wallet in `.secrets/bank.json` (not in git) and prints an address. Send testnet coins there and restart the game.

## 5. Running the project

```sh
npm start
```

Open http://localhost:3000. Set `PORT` to use another port, and `FEED_MINUTES=5` to make the feed of the day last five minutes instead of a day. Runs are kept in `data/zcroll.db`.

On a hosting service set `DATA_DIR` to a folder that survives restarts, and `ZCASH_BANK` to the contents of `.secrets/bank.json` (as a secret). Only one running server should use a wallet. [docs/CARDS.md](docs/CARDS.md) explains how to add a card.

## 6. Testing

```sh
npm test
```

The tests play every card on every level and check that a replay of the inputs gives the same score, that scores stay hidden until the day ends, that cheating runs are refused, and that the server serves only public files.

## 7. Project limitations

- Sealed scores are hidden from other players, not from the server.
- The server pays for the memos and sends them, so it could leave a result out or write it late. The block time of every result is public, so a late one can be seen.
- zcash.js calls itself experimental. The wallet lives in memory and reads the chain again after every restart.
- The server replays every sealed run, so a made-up score is refused. It cannot tell a person from a bot.
- One attempt is tied to a browser, so a person with several browsers can play more than once.
- Updating the cards in the middle of a day breaks the runs being played at that moment.
- The interface is in Russian only.

## AI and reused code

The code was written with Claude Code (Claude Opus 5.5). Third-party work in this repository:

- three.js r187 (MIT), bundled in `public/vendor`;
- 3D models, repacked, recoloured and simplified in `public/models`:
  - Quaternius: heroes and guard (Ultimate Modular Men, [Hoodie Character](https://poly.pizza/m/gKLBoRsyKe), [Animated Woman](https://poly.pizza/m/qJ2gsTUBHL)), all CC0. The other scenes are built from simple shapes in code;
- [zcash.js](https://github.com/zcashlabs/zcashjs) (MIT) and [@scure/bip39](https://github.com/paulmillr/scure-bip39) (MIT), installed from npm;
- Dela Gothic One and Golos Text fonts (SIL Open Font License), in `public/fonts`.

## License

MIT
