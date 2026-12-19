// npm run bank: makes the testnet wallet of the game, or shows its address and balance.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { generateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { openBank, tipHeight } from './zcash.ts';

const BANK_FILE = new URL('../.secrets/bank.json', import.meta.url);

if (!existsSync(BANK_FILE)) {
  mkdirSync(new URL('.', BANK_FILE), { recursive: true });
  writeFileSync(BANK_FILE, JSON.stringify({ mnemonic: generateMnemonic(wordlist, 256), height: await tipHeight() - 5 }), { mode: 0o600 });
}
const bank = JSON.parse(readFileSync(BANK_FILE, 'utf8')), wallet = await openBank(bank);
console.log(`Address for testnet coins: ${await wallet.address()}`);
console.log(`Balance: ${Number(await wallet.balance()) / 1e8} TAZ`);
process.exit();
