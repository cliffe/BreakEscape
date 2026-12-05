// DB-D2 render harness: serves the real public/ tree to a headless Chromium by request routing (no port).
// Run: PATH=<node 22>/bin:$PATH node tools/playtest/doom-hud/rows.mjs [themes] and extra.mjs (needs playwright from node_modules).
// Serves the real public/ tree through request routing (no server port) and the scaffold page.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUB = path.resolve(HERE, '../../../public');
const MIME = { '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.html': 'text/html', '.json': 'application/json' };
export async function launch() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  await ctx.route('http://doom.test/**', (route) => {
    const u = new URL(route.request().url());
    const file = u.pathname === '/page.html' ? path.join(HERE, 'page.html') : path.join(PUB, u.pathname);
    if (!file.startsWith(PUB) && !file === path.join(HERE, 'page.html')) return route.abort();
    try { route.fulfill({ status: 200, contentType: MIME[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) }); }
    catch (e) { route.fulfill({ status: 404, body: 'no' }); }
  });
  return { browser, ctx };
}
export const PAGE = 'http://doom.test/page.html';
