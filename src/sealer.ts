// Carries sealed results from the database to Zcash, a batch at a time, in the background.
import type { Daily } from './daily.ts';
import type { openBank } from './zcash.ts';

type Bank = Pick<Awaited<ReturnType<typeof openBank>>, 'balance' | 'feed' | 'send'>;
const BATCH = 10, COST = 50_000n; // zatoshi a batch may need at most, with the network fee

/** Sends one batch. Returns how many results were written. */
export async function sealBatch(daily: Daily, bank: Bank) {
  const { ends, runs } = daily.waiting(BATCH);
  if (!runs.length) return 0;
  if (await bank.balance() < COST) throw new Error('The game wallet has no testnet coins to spend right now');
  const feed = daily.feed(ends) ?? daily.saveFeed(ends, await bank.feed(ends));
  const txid = await bank.send(ends, feed.address, runs);
  daily.written(ends, runs, txid);
  return runs.length;
}

/** Keeps sending until the program ends. Nothing is lost on an error: the results wait in the database. */
export async function keepSealing(daily: Daily, open: () => Promise<Bank>, pause = 15_000) {
  let bank: Bank | undefined;
  for (let last = ''; ; await new Promise(next => setTimeout(next, pause).unref())) {
    try {
      bank ??= await open(); // Zcash may be out of reach when the game starts
      const count = await sealBatch(daily, bank);
      if (count) console.log(`Zcash: ${count} sealed results written`);
      last = '';
    } catch (error) {
      const text = (error as Error).message;
      if (text !== last) console.error(`Zcash: ${text}`); // the same trouble is told once
      last = text;
    }
  }
}
