// zcash.js 2.0.1 refuses light servers that speak protocol v0.7.0, although it already knows
// its preview v0.7.0-pq.1. Testnet servers have moved on, so the version is added to its list.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../node_modules/@zcashlabs/zcash.js/dist/src/clients/light-server-observation.js', import.meta.url);
if (existsSync(file)) {
  const code = readFileSync(file, 'utf8');
  if (!code.includes("'v0.7.0'")) writeFileSync(file, code.replace("'v0.7.0-pq.1'", "'v0.7.0-pq.1', 'v0.7.0'"));
}
