// E3 live proof: open the write stage compose of a CA mission and report single-option controls; optionally send.
//   node e3-compose-proof.mjs <gameId> <port> <outDir> <tag> <WxH> <send:0|1> [kiosk-id]
import { launch, sleep } from './_pl.mjs';
const [gid, port, out, tag, size, doSend, kiosk = 'ep_kiosk'] = process.argv.slice(2);
const [W, H] = size.split('x').map(Number);
const L = await launch(gid, port, out, { width: W, height: H });
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 10000 }); await L.page.click(sel); await sleep(900); };
const r = kiosk.startsWith('mail:')
  ? await L.page.evaluate(() => { window.startMailClientMinigame({ scenarioData: { name: 'Mail', minigameData: { accountIds: ['guest'] } } }); return { ok: true, direct: true }; })
  : await L.page.evaluate((k) => window.__test.interact(k), kiosk); await sleep(1500);
console.log('interact', JSON.stringify(r));
const direct = kiosk.startsWith('mail:'); // a SAFETYNET mail console: no episode runner
if (direct) {
  await L.page.evaluate(() => { const g = window.gameState.globalVariables; for (const id of Object.keys(window.gameScenario.social.intelFacts || {})) g['se_intel_' + id] = true; });
} else {
await click('.epr-start');
await L.page.evaluate(() => {
  const g = window.gameState.globalVariables;
  for (const id of Object.keys(window.gameScenario.social.intelFacts || {})) g['se_intel_' + id] = true;
  const m = window.MinigameFramework.currentMinigame; m._complete('osint');
  if ((m.episode.stages || []).includes('build')) m._complete('build');
});
await sleep(800);
await click('.epr-launch');
}
await L.page.waitForSelector('.mail-compose-btn', { timeout: 15000 });
await L.page.click('.mail-compose-btn'); await sleep(1200);
const report = async (n) => {
  const d = await L.page.evaluate(() => {
    const c = document.querySelector('.mail-composer'); if (!c) return null;
    return {
      toSelect: !!c.querySelector('select.mail-compose-to'), toFixed: c.querySelector('.mail-compose-to-fixed')?.textContent ?? null,
      selects: [...c.querySelectorAll('select')].map((s) => ({ part: s.dataset.part || s.className, value: s.value, n: s.options.length })),
      blankButtons: [...c.querySelectorAll('.mail-blank')].map((b) => b.textContent),
      fixedBlanks: [...c.querySelectorAll('.mail-blank-fixed')].map((b) => b.textContent),
      found: [...c.querySelectorAll('.mail-blank-found')].map((b) => b.textContent),
      meter: (() => { const m = c.querySelector('.mail-redflag-meter'); return m ? { open: m.dataset.open, toggle: getComputedStyle(m.querySelector('.mail-redflag-toggle')).display, toggleText: m.querySelector('.mail-redflag-toggle').textContent, listVisible: !!m.querySelector('.mail-redflag-list') && getComputedStyle(m.querySelector('.mail-redflag-list')).display !== 'none' } : null; })(),
      sendDisabled: c.querySelector('.mail-compose-send')?.disabled
    };
  });
  console.log(n, JSON.stringify(d)); await L.shot(`${tag}_${n}`); return d;
};
await report('01_opened');
if (doSend === '1') {
  // choose every unchosen select (placeholder), then every unchosen blank
  for (let i = 0; i < 12; i++) {
    const did = await L.page.evaluate(() => {
      const c = document.querySelector('.mail-composer');
      for (const s of c.querySelectorAll('select')) {
        if (s.value === '' && !s.classList.contains('mail-compose-to')) {
          const o = [...s.options].find((x) => !x.disabled && x.value); if (o) { s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); return 'select ' + (s.dataset.part || ''); }
        }
      }
      const b = [...c.querySelectorAll('.mail-blank')].find((x) => !x.disabled && x.getAttribute('aria-disabled') !== 'true' && !x.dataset.chosen);
      if (b) { b.click(); return 'blank'; }
      return null;
    });
    if (!did) break;
    if (did === 'blank') { await sleep(400); await L.page.evaluate(() => document.querySelector('.mail-picker-option')?.click()); }
    await sleep(500);
  }
  await report('02_filled');
  await L.page.click('.mail-compose-send').catch((e) => console.log('send click failed', String(e).slice(0, 100)));
  await sleep(2500);
  await L.shot(`${tag}_03_after_send`);
  console.log('after-send', JSON.stringify(await L.page.evaluate(() => ({ sent: document.querySelectorAll('.mail-sent, .mail-checklist, .epr-heading, .aw-flip').length, body: document.body.innerText.slice(0, 200) }))));
} else if (size.startsWith('390')) {
  const bottom = () => L.page.evaluate(() => { const c = document.querySelector('.mail-composer'); c.scrollTop = c.scrollHeight; });
  await bottom(); await sleep(400); await L.shot(`${tag}_01b_scrolled_collapsed`);
  await L.page.evaluate(() => document.querySelector('.mail-redflag-toggle')?.click()); await sleep(500); await bottom(); await sleep(400);
  await report('02_meter_opened');
}
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
