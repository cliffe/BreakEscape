// Live proof: the HUD proximity caption stays off after a kiosk closes while the player
// stays beside it, returns after walking away and back, and still shows normally near objects.
// Usage: BE_SPRITE=... node ca-infolabel-proof.mjs <gameId> <port> <outDir> <kioskId|none>
import { start, shot, ev, openKiosk } from './ca-r5-l1c-lib.mjs';
const [gid, port, out, kiosk] = process.argv.slice(2);
const h = await start(gid, port);
const cap = () => ev(h, () => { const e = document.getElementById('hud-info-label'); return { visible: !!e && e.classList.contains('visible'), text: e ? e.textContent : null }; });
const R = {};
if (kiosk !== 'none') {
  const m = await ev(h, (i) => window.__test.moveToNear(i, { timeoutMs: 40000 }), kiosk);
  R.move = { ok: m.ok };
  await h.t(600);
  R.before = await cap(); await shot(h, out, '01_near_kiosk_caption');
  await openKiosk(h);
  R.open = await ev(h, () => !!window.MinigameFramework?.currentMinigame);
  await shot(h, out, '02_kiosk_open');
  // the real X
  const x = h.page.locator('button:visible', { hasText: '×' }).first();
  R.xCount = await h.page.locator('button:visible', { hasText: '×' }).count();
  await x.click({ timeout: 5000 });
  await h.t(1500);
  R.closed = await ev(h, () => !window.MinigameFramework?.currentMinigame);
  for (const t of [0, 1, 2]) { R['after_close_' + t] = await cap(); await h.t(1000); }
  await shot(h, out, '03_after_close_latched');
  // walk away, then back
  const pos = await ev(h, () => ({ x: window.player.x, y: window.player.y }));
  await ev(h, ([x, y]) => window.__test.moveTo ? window.__test.moveTo(x, y + 200, { timeoutMs: 15000 }) : null, [pos.x, pos.y]);
  await h.t(500); R.away = await cap(); await shot(h, out, '04_walked_away');
  await ev(h, (i) => window.__test.moveToNear(i, { timeoutMs: 40000 }), kiosk);
  await h.t(800); R.back = await cap(); await shot(h, out, '05_back_at_kiosk');
}
console.log(JSON.stringify(R, null, 1));
console.log('errs', JSON.stringify(h.errs.slice(0, 5)));
await h.browser.close();
