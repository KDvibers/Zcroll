# Zcroll

**An endless feed where every post is a game, and every game teaches one idea behind Zcash.**

Built for [Zcash Build Weekend](https://buildz.cash), category **Games & Entertainment**.

### ▶ Play now: [Telegram @ZcrollGameBot](https://t.me/ZcrollGameBot) · [zcroll.onrender.com](https://zcroll.onrender.com)

The first start can take about a minute if the free server is asleep.

<p align="center">
  <img src="docs/images/home.jpg" width="24%" alt="Main screen: the feed of the day with a Play button">
  <img src="docs/images/chase.jpg" width="24%" alt="Run away! Collect coins while guards follow your tracks">
  <img src="docs/images/fake.jpg" width="24%" alt="Spot the fake! Find the coin with a backwards Z">
  <img src="docs/images/leaders.jpg" width="24%" alt="Leaders: opened scores and a prize for the winner">
</p>
<p align="center"><sub>Main screen and leaders are shown with sample players.</sub></p>

## Why it is different

- 🎮 **33 mini-games, a few seconds each.** Win one and the next scrolls in, faster and with new rules.
- 🔒 **A score that is public and secret at once.** It is written to Zcash *before* the feed ends, and nobody can read it *until* the feed ends.
- 🎲 **Privacy is the game itself.** You must decide when to stop without knowing which score to beat. On a transparent blockchain this game would not work: the last player would look up the leader and stop one point higher.
- 📱 **It lives in Telegram.** The game opens as a full-screen Mini App: nothing to install, no wallet.
- 🔍 **You do not have to trust us.** After the feed ends, anyone can read every sealed score from the blockchain with one command.

## 1. Team

| Who | Role |
|---|---|
| [yergaliuly](https://github.com/yergaliuly) | Developer: game engine, server, Zcash integration, cards |
| [kasym0055](https://github.com/kasym0055) | Developer: design, 3D scenes, sound, cards |

## 2. Project description

**The problem.** People hear that privacy matters, but shielded payments, viewing keys and memos sound like homework.

**For whom.** Anyone with a phone and one free minute. No wallet, no sign-up, no crypto knowledge.

**How to play**

1. Open the **Feed of the day**. Everyone gets the same games and one attempt.
2. Win games to score points. After each one you learn one short fact about Zcash.
3. After any game, choose: **seal** your score and stop, or keep scrolling for more.
4. Three mistakes before you seal, and the score burns.
5. At midnight (UTC+5) the seals open and the leaderboard appears. The winner can claim a prize in testnet ZEC.

**Practice** mode has no limits: same games, as many tries as you like.

Points have no money value, and nobody pays to play.

## 3. Zcash integration

Everything runs on **Zcash testnet** through [zcash.js](https://github.com/zcashlabs/zcashjs).

```mermaid
flowchart LR
  A[You seal your score] --> B[Server replays your run<br>and checks the score]
  B --> C[Score goes to Zcash<br>in an encrypted memo]
  C --> D{Feed ended?}
  D -- no --> E[Nobody sees your score,<br>only that you sealed it]
  D -- yes --> F[Viewing key is published:<br>anyone can check all scores]
  F --> G[Winner gets a<br>shielded prize]
```

| Zcash feature | What it does in the game | Code |
|---|---|---|
| Shielded payment with a **memo** | Carries each sealed score. The block shows *when* it was written, not *what* it says | [zcash.ts](src/zcash.ts), [sealer.ts](src/sealer.ts) |
| **Viewing key** | Opens all scores of one feed when it ends. It can read, but never spend | [zcash.ts](src/zcash.ts) |
| **Separate account** for every feed | Opening one feed reveals nothing about the others | [zcash.ts](src/zcash.ts) |
| Shielded **prize** | Sends 0.01 testnet ZEC to the winner, with the score in the memo | [sealer.ts](src/sealer.ts) |

### Who can see what

| | Before the feed ends | After the feed ends |
|---|---|---|
| Other players | How many people play and how many sealed | Names and scores |
| Anyone looking at the blockchain | That a shielded transaction exists | Names and scores, with the published key |
| The game server | Your score, because it checks the run and writes it | The same |

The server writes the scores, so the blockchain is there to keep it honest: the block time shows when each score was written, and a score cannot be changed later. The player's private ID is never published, only a one-way code made from it.

### Check it yourself

On the Leaders screen press **Copy the key** and run:

```sh
npm run open-feed -- <viewing key> <height>
```

It reads the scores straight from the blockchain and never asks our server. Real transactions from our testing:

- sealed scores: `4134ad3868ae9b7f990d32c74c2b92d8821e9bf0ede7ebb732f9221fbe4b6100`
- prize: `1dbab0f0bde85b8735c672d17f526542de2827c2445f8426d13d8f2ef833bde5`

## 4. Installation

You need [Node.js](https://nodejs.org) 24.

```sh
git clone https://github.com/KDvibers/Zcroll.git
cd Zcroll
npm install
```

That is all you need to play. `npm install` also runs a [small patch](scripts/patch-zcash.mjs) that lets zcash.js 2.0.1 talk to the current testnet servers.

**Optional: write scores to Zcash**

1. Run `npm run bank`. It creates a testnet wallet in `.secrets/bank.json` (never committed) and prints its address.
2. Send some testnet ZEC to that address.
3. Restart the game. Sealed scores now go to the blockchain.

Without a wallet the game still works, and scores stay on the server.

## 5. Running the project

```sh
npm start
```

Open http://localhost:3000.

**See the whole cycle in five minutes** instead of a day: set `FEED_MINUTES=5` before `npm start`.

| Setting | Meaning | Default |
|---|---|---|
| `PORT` | Port of the server | `3000` |
| `FEED_MINUTES` | Length of one feed | `1440` (a day) |
| `DATA_DIR` | Where the results are kept | `data` |
| `ZCASH_BANK` | Contents of `.secrets/bank.json`, for hosting | the file |

Give each running server its own wallet.

## 6. Testing

```sh
npm test
```

Expected result: all 109 tests pass. They check that:

- every game can be won on every level, and doing nothing loses;
- the server gets the same score when it replays a run, and refuses made-up or impossibly fast ones;
- scores stay hidden until the feed ends;
- each result is written once, and only the winner can claim the prize, once.

**Try it by hand**

1. Start with `FEED_MINUTES=5`, press **Play**, win a game, press **Seal**.
2. The main screen says *Your score is on Zcash* when the transaction is in a block (needs the wallet from step 4).
3. When the timer ends, open **Leaders**: the score is there. Copy the key and check it with `npm run open-feed`.

To try a single game, open for example http://localhost:3000/#card=chase.

## 7. Project limitations

**Incomplete features**

- The game runs on Zcash testnet only, and the wallet that writes the scores belongs to our server.

**Known issues**

- Our server sees scores before the feed ends, because it checks every run. Other players do not.
- The server could leave a score out or write it late. A late one is visible by its block time.
- One attempt is tied to a browser, so a person can play again from another one. The server cannot tell a person from a bot.

## How it is built

- **Browser:** plain JavaScript and three.js, no build step. Games are drawn in code.
- **Telegram:** a Mini App without an SDK. The game does not read your Telegram profile. See [telegram.js](public/telegram.js).
- **Server:** Node.js with its built-in SQLite, no web framework.
- **Fair play:** the rules of every game are deterministic, so the server replays your exact moves instead of trusting the score from your browser.
- **Add your own game:** one file, checked by the tests automatically. See [docs/CARDS.md](docs/CARDS.md).

## AI and reused work

The code was written with Claude Code (Claude Opus 5.5). We also use:

- [three.js](https://threejs.org) r187 (MIT), in `public/vendor`
- Characters by Quaternius (CC0): Ultimate Modular Men, [Hoodie Character](https://poly.pizza/m/gKLBoRsyKe), [Animated Woman](https://poly.pizza/m/qJ2gsTUBHL), recoloured and simplified in `public/models`
- [zcash.js](https://github.com/zcashlabs/zcashjs) (MIT) and [@scure/bip39](https://github.com/paulmillr/scure-bip39) (MIT), from npm
- Dela Gothic One and Golos Text fonts (SIL Open Font License), in `public/fonts`

## License

[MIT](LICENSE)
