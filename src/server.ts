// HTTP server without a framework: files with a known type from public/, and the feed of the day.
import { createServer, type IncomingMessage } from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Daily, Refusal } from './daily.ts';

const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8',
  svg: 'image/svg+xml', webp: 'image/webp', woff2: 'font/woff2', glb: 'model/gltf-binary',
};
const SAFE_PATH = /^(?:\/[\w-]+)+\.(\w+)$/; // one dot only, so a path can never climb out of public/
const HEADERS = {
  // three.js reads the textures packed inside .glb files through blob: URLs.
  'content-security-policy': "default-src 'self'; img-src 'self' blob:; connect-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'",
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': 'no-cache',
};

const PLAYER = /^[\da-f-]{36}$/; // a random id the browser makes for itself
const MAX_BODY = 512 * 1024;

async function readBody(req: IncomingMessage) {
  // Other sites cannot send this type without permission, so they cannot play for a visitor.
  if (req.headers['content-type'] !== 'application/json') throw new Refusal('Неверный запрос');
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > MAX_BODY) throw new Refusal('Слишком большой запрос');
    parts.push(part);
  }
  try {
    const body = JSON.parse(Buffer.concat(parts).toString());
    if (PLAYER.test(body.player)) return body;
  } catch {}
  throw new Refusal('Неверный запрос');
}

export function createApp(daily = new Daily()) {
  const api: Record<string, (body: any) => object> = {
    '/api/look': body => daily.look(body.player),
    '/api/start': body => daily.start(body.player, body.name),
    '/api/seal': body => daily.seal(body.player, body.logs),
    '/api/claim': body => daily.claim(body.player, body.address),
  };
  return createServer(async (req, res) => {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost');
    if (req.method === 'POST' && Object.hasOwn(api, pathname)) {
      const reply = (status: number, data: object) =>
        res.writeHead(status, { ...HEADERS, 'content-type': 'application/json' }).end(JSON.stringify(data));
      try {
        return reply(200, api[pathname](await readBody(req)));
      } catch (error) {
        if (error instanceof Refusal) return reply(400, { error: error.message });
        console.error(error);
        return reply(500, { error: 'Ошибка на сервере' });
      }
    }
    const path = pathname === '/' ? '/index.html' : pathname, type = TYPES[SAFE_PATH.exec(path)?.[1] ?? ''];
    if (req.method !== 'GET' || !type) return res.writeHead(404, HEADERS).end();
    try {
      const data = await readFile(new URL(`../public${path}`, import.meta.url));
      res.writeHead(200, { ...HEADERS, 'content-type': type }).end(data);
    } catch (error) {
      const missing = (error as NodeJS.ErrnoException).code === 'ENOENT';
      if (!missing) console.error(error);
      res.writeHead(missing ? 404 : 500, HEADERS).end();
    }
  });
}

if (import.meta.main) {
  const port = Number(process.env.PORT ?? 3000), folder = process.env.DATA_DIR ?? fileURLToPath(new URL('../data', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const daily = new Daily({ file: `${folder}/zcroll.db`, minutes: Number(process.env.FEED_MINUTES ?? 24 * 60) });
  createApp(daily).listen(port, () => console.log(`Zcroll: http://localhost:${port}`));

  // Without a wallet the game works too, its results just stay on this server.
  const file = new URL('../.secrets/bank.json', import.meta.url);
  const wallet = process.env.ZCASH_BANK ?? (existsSync(file) ? readFileSync(file, 'utf8') : '');
  if (wallet) {
    const [{ openBank }, { keepSealing }] = await Promise.all([import('./zcash.ts'), import('./sealer.ts')]);
    await keepSealing(daily, () => openBank(JSON.parse(wallet)));
  }
}
