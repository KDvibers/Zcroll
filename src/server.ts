// HTTP server without a framework. It serves only files with a known type from public/.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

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

export function createApp() {
  return createServer(async (req, res) => {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost');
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
  const port = Number(process.env.PORT ?? 3000);
  createApp().listen(port, () => console.log(`Zcroll: http://localhost:${port}`));
}
