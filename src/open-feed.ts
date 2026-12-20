// npm run open-feed -- <viewing key> <height>: reads the sealed results of a feed from Zcash itself,
// without trusting the server of the game.
import { readFeed } from './zcash.ts';

const [key, height] = process.argv.slice(2);
if (!key || !/^\d+$/.test(height ?? '')) {
  console.error('Usage: npm run open-feed -- <viewing key> <height>');
  process.exit(1);
}
const runs = await readFeed(key, Number(height));
console.table(runs.map(({ name, score, feed, height, time, txid }) => ({
  name, score, block: height, written: time && new Date(time * 1000).toISOString(), 'feed ended': new Date(feed).toISOString(), transaction: txid,
})));
process.exit();
