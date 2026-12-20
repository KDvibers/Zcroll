// Zcash testnet: sealed results travel in the encrypted memos of shielded payments.
// Every feed has its own account, so its viewing key opens that feed and nothing else.
import { setDefaultResultOrder } from 'node:dns';
import { setTimeout as sleep } from 'node:timers/promises';
import { accountIndex, createLightClient, createWalletClient, resolveBirthday, viewing } from '@zcashlabs/zcash.js';

setDefaultResultOrder('ipv4first');

const SERVER = 'https://testnet.zec.rocks:443', NETWORK = { network: 'testnet' } as const;
const SHIELDED = { format: 'unified', transparent: 'omit', sapling: 'omit', ironwood: 'require' } as const;
const AMOUNT = 1000n; // zatoshi per result: the memo matters, not the money
const MINUTE = 60_000;

export type Sealed = { id: string; name: string; score: number };
type Bank = { mnemonic: string; height: number };

const words = (bank: Bank) => new TextEncoder().encode(bank.mnemonic);
const openWallet = () => createWalletClient(SERVER, {
  ...NETWORK, storage: { kind: 'memory' }, confirmations: { trusted: 1, untrusted: 1, allowZeroConfirmationShielding: false },
});
const openLight = () => createLightClient(SERVER, NETWORK);

/** One sync may leave details of transactions to look up. Until then memos are missing and the wallet refuses to pay. */
async function syncFully(wallet: Awaited<ReturnType<typeof openWallet>>) {
  for (let round = 0; round < 10 && (await wallet.sync()).enhancement.actionable; round++);
}

export function writeMemo(feed: number, { id, name, score }: Sealed) {
  return JSON.stringify({ game: 'zcroll', feed, id, name, score });
}
/** A memo of this game, or null: anyone may send anything to an address. */
export function readMemo(text: string): (Sealed & { feed: number }) | null {
  try {
    const { game, feed, id, name, score } = JSON.parse(text);
    return game === 'zcroll' && typeof id === 'string' && typeof name === 'string' && Number.isInteger(score) && Number.isInteger(feed)
      ? { feed, id, name, score } : null;
  } catch {
    return null;
  }
}

export async function tipHeight() {
  return (await (await openLight()).getTip()).height;
}

/** The game's wallet. It pays for the memos, so it needs some testnet coins. */
export async function openBank(bank: Bank) {
  const light = await openLight(), wallet = await openWallet();
  const { account, signer } = await wallet.accounts.import({
    mnemonic: words(bank), accountIndex: accountIndex(0), birthday: await resolveBirthday({ light, firstScanHeight: bank.height }),
  });
  await wallet.accounts.attachSigner({ accountId: account.id, signer });

  /** Makes one transaction. Returns its id when it is in a block. */
  async function pay(payments: { to: string; amount: bigint; memo: { text: string } }[]) {
    const payment = await wallet.send({ accountId: account.id, idempotencyKey: crypto.randomUUID(), payments: payments as any });
    const txid = (await payment.snapshot()).steps.at(-1)?.txid;
    if (!txid) throw new Error('The payment was not made');
    // payment.wait() of zcash.js 2.0.1 does not notice the block, so the network is asked directly.
    for (const start = Date.now(); Date.now() - start < 15 * MINUTE; await sleep(5000)) {
      if ((await light.getTransaction({ txid }))?.observation.state === 'mined') return String(txid);
    }
    throw new Error(`Transaction ${txid} did not get into a block`);
  }

  return {
    async address() {
      return (await wallet.addresses.next({ accountId: account.id, request: SHIELDED })).address;
    },
    async balance() {
      await syncFully(wallet);
      return (await wallet.getBalance({ accountId: account.id })).amounts?.ironwood.spendable ?? 0n;
    },
    /** Address and viewing key of one feed. `height` is where reading should start. */
    async feed(ends: number) {
      const height = (await light.getTip()).height - 2, index = accountIndex(ends / MINUTE), own = await openWallet();
      try {
        const made = await own.accounts.import({ mnemonic: words(bank), accountIndex: index, birthday: await resolveBirthday({ light, firstScanHeight: height }) });
        const { address } = await own.addresses.next({ accountId: made.account.id, request: SHIELDED });
        const described = await made.signer.getAccount({ network: light.network, selector: { kind: 'derived', accountIndex: index } });
        const key = await viewing.export({ account: described, format: 'ufvk', acknowledge: 'discloses-viewing-authority' });
        return { address, key, height };
      } finally {
        await own.close();
      }
    },
    /** One transaction with a memo for every result. */
    send: (ends: number, address: string, runs: Sealed[]) => pay(runs.map(run => ({ to: address, amount: AMOUNT, memo: { text: writeMemo(ends, run) } }))),
    prize: (to: string, amount: bigint, text: string) => pay([{ to, amount, memo: { text } }]),
  };
}

/** Reads a feed from the blockchain with its viewing key only. Anybody can do this after the feed ends. */
export async function readFeed(key: string, height: number) {
  const light = await openLight(), wallet = await openWallet();
  try {
    const { id } = await wallet.accounts.import({ viewingKey: key, viewOnly: true, birthday: await resolveBirthday({ light, firstScanHeight: height }) });
    await syncFully(wallet);
    const found = new Map<string, Sealed & { feed: number; txid: string; height: number | null; time: number | null }>();
    for (let cursor: string | undefined; ;) {
      const page: any = await wallet.getHistory({ accountId: id, ...(cursor ? { cursor } : {}) });
      for (const entry of page.items) {
        const transaction = await wallet.getTransaction({ txid: entry.txid });
        for (const { memo } of transaction?.outputs ?? []) {
          const run = memo.kind === 'text' ? readMemo(memo.text) : null;
          if (run && !found.has(run.id)) found.set(run.id, { ...run, txid: String(entry.txid), height: entry.minedHeight, time: entry.blockTime });
        }
      }
      cursor = page.nextCursor ?? undefined;
      if (!cursor) break;
    }
    return [...found.values()].sort((a, b) => b.score - a.score);
  } finally {
    await wallet.close();
  }
}
