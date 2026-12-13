// Live proof: mail composer red-flag meter clears the sticky Send bar at full scroll (CA CSS R2 m1/m2).
//   node ca-css-compose-meter-proof.mjs <gameId> <port> <outDir> <tag> <WxH> [kiosk-id=ep_kiosk]
// Opens the write-stage composer of a CA mission (ca06), picks the Urgent ask where there is one, scrolls to the end,
// prints PASS/FAIL for: flags meter bottom at or above the Send bar top.
import { launch, sleep } from './_pl.mjs';
const [gid, port, out, tag, size, kiosk = 'ep_kiosk'] = process.argv.slice(2);
const [W, H] = size.split('x').map(Number);
const L = await launch(gid, port, out, { width: W, height: H });
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 10000 }); await L.page.click(sel); await sleep(900); };
console.log('interact', JSON.stringify(await L.page.evaluate((k) => window.__test.interact(k), kiosk))); await sleep(1500);
await click('.epr-start');
await L.page.evaluate(() => {
  const g = window.gameState.globalVariables;
  for (const id of Object.keys(window.gameScenario.social.intelFacts || {})) g['se_intel_' + id] = true;
  const m = window.MinigameFramework.currentMinigame; m._complete('osint');
  if ((m.episode.stages || []).includes('build')) m._complete('build');
});
await sleep(800);
await click('.epr-launch');
await L.page.waitForSelector('.mail-compose-btn', { timeout: 15000 });
await L.page.click('.mail-compose-btn'); await sleep(1200);
// choose every unchosen select, preferring an option whose text says urgent, then every blank
const info = await L.page.evaluate(() => {
  const c = document.querySelector('.mail-composer'); const picked = [];
  for (const s of c.querySelectorAll('select')) {
    if (s.classList.contains('mail-compose-to')) continue;
    const opts = [...s.options].filter((x) => !x.disabled && x.value);
    const o = opts.find((x) => /urgent/i.test(x.textContent)) || opts[0];
    if (o) { s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); picked.push((s.dataset.part || s.className) + ':' + o.textContent.slice(0, 40)); }
  }
  return picked;
});
console.log('selects', JSON.stringify(info)); await sleep(600);
for (let i = 0; i < 8; i++) {
  const did = await L.page.evaluate(() => { const b = [...document.querySelectorAll('.mail-composer .mail-blank')].find((x) => !x.disabled && x.getAttribute('aria-disabled') !== 'true' && !x.dataset.chosen); if (b) { b.click(); return true; } return false; });
  if (!did) break; await sleep(400); await L.page.evaluate(() => document.querySelector('.mail-picker-option')?.click()); await sleep(400);
}
await L.shot(`${tag}_${W}x${H}_composer_top`);
const geo = await L.page.evaluate(() => {
  const c = document.querySelector('.mail-composer');
  // scroll every scrollable ancestor (and the composer) to the end
  for (let e = c; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 2) e.scrollTop = e.scrollHeight;
  const m = document.querySelector('.mail-redflag-meter'), bar = document.querySelector('.mail-compose-send-bar, .mail-compose-send')?.closest('.mail-compose-send-bar') || document.querySelector('.mail-compose-send-bar');
  const r = (e) => { const b = e?.getBoundingClientRect(); return b ? { top: b.top, bottom: b.bottom } : null; };
  return { meter: r(m), bar: r(bar), count: m?.dataset.count ?? null };
});
await sleep(500);
await L.shot(`${tag}_${W}x${H}_composer_scrolled_end`);
const pass = !!(geo.meter && geo.bar && geo.meter.bottom <= geo.bar.top + 0.5);
console.log(pass ? 'PASS' : 'FAIL', 'flags meter bottom at or above Send bar top at full scroll', JSON.stringify(geo));
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
