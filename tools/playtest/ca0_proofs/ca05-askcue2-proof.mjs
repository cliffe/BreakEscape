// Live proof (askcue2): the second ask cue at 30 s into the 45 s reply window, and the mail composer's "Note, not counted above:" label.
//   mode "ask":      ca05 after Look up: Darren asks, left unanswered. The ask cue fires at the ask, again at ~30 s, and the choice lapses to silent at ~45 s.
//   mode "askpopup": the same, with a popup (the kiosk) opened from ~12 s to ~38 s, as for a reader who missed the bubble: the reminder still shows over it.
//   mode "mail":     ca05 write stage: open the composer with a forged From and screenshot the label under the Red flags meter.
// "ask" and "askpopup" seed as ca05-held-ask-aware-proof.mjs does (tools/playtest/new-game.sh ca05_signin_pages --set ...).
// "mail" needs a fresh game (no seed). Set BE_SPRITE=female_office_worker_v2 when creating the game.
//   node ca05-askcue2-proof.mjs <gameId> <port> <outDir> <ask|askpopup|mail>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out, mode] = process.argv.slice(2);
const L = await launch(gid, port, out);
const T0 = Date.now(); const el = () => ((Date.now() - T0) / 1000).toFixed(1);
let fails = 0; const step = (n, ok, o = {}) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', `[t+${el()}s]`, n, JSON.stringify(o).slice(0, 500)); };
const G = () => L.page.evaluate(() => { const g = window.gameState?.globalVariables || {}; return { out: g.kit_ca05_out, there: g.kit_ca05_there, asked: g.kit_ca05_asked, done: g.kit_ca05_done, choice: g.kit_ca05_prompt_choice }; });
const mini = () => L.page.evaluate(() => window.__test.getState?.()?.activeMinigame ?? null).catch(() => null);
try {
  if (mode === 'mail') {
    await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(1500);
    const s = await L.page.waitForSelector('.epr-start', { timeout: 15000 }); await s.click(); await sleep(900);
    await L.page.evaluate(() => {
      const g = window.gameState.globalVariables;
      for (const id of Object.keys(window.gameScenario.social.intelFacts || {})) g['se_intel_' + id] = true;
      const m = window.MinigameFramework.currentMinigame; m._complete('osint');
      if ((m.episode.stages || []).includes('build')) m._complete('build');
    });
    await sleep(800);
    const l = await L.page.waitForSelector('.epr-launch', { timeout: 15000 }); await l.click();
    await L.page.waitForSelector('.mail-compose-btn', { timeout: 15000 }); await L.page.click('.mail-compose-btn'); await sleep(1500);
    await L.page.evaluate(() => document.querySelector('.mail-redflag-toggle')?.click()); await sleep(600);
    const dump = async () => L.page.evaluate(() => ({ head: document.querySelector('.mail-redflag-advice-head')?.textContent ?? null,
      advice: [...document.querySelectorAll('.mail-redflag-advice .mail-redflag-text')].map(e => e.textContent),
      badge: document.querySelector('.mail-redflag-toggle')?.textContent ?? null }));
    let d = await dump(); console.log('composer opened', JSON.stringify(d)); await L.shot('mail_01_opened');
    // the forged From is what raises the advice: choose every unchosen select, then every blank, until the label shows
    for (let i = 0; i < 14 && !d.head; i++) {
      const did = await L.page.evaluate(() => {
        const c = document.querySelector('.mail-composer');
        for (const s of c.querySelectorAll('select')) if (s.value === '' && !s.classList.contains('mail-compose-to')) {
          const o = [...s.options].find(x => !x.disabled && x.value); if (o) { s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); return 'select'; } }
        const b = [...c.querySelectorAll('.mail-blank')].find(x => !x.disabled && x.getAttribute('aria-disabled') !== 'true' && !x.dataset.chosen);
        if (b) { b.click(); return 'blank'; }
        return null; });
      if (!did) break;
      if (did === 'blank') { await sleep(400); await L.page.evaluate(() => document.querySelector('.mail-picker-option')?.click()); }
      await sleep(500); d = await dump();
    }
    if (!d.head) { await L.page.evaluate(() => { const t = document.querySelector('.mail-redflag-meter[data-open="false"] .mail-redflag-toggle'); t?.click(); }); await sleep(500); d = await dump(); }
    console.log('after fill', JSON.stringify(d)); await L.shot('mail_02_label');
    step('label "Note, not counted above:" shown under the red-flag meter', d.head === 'Note, not counted above:' && d.advice.length >= 1, d);
  } else {
    // wrap the cue so every firing is logged with the time
    await L.page.evaluate(() => {
      window.__cues = []; const f = window.askCue.fire.bind(window.askCue);
      window.askCue.fire = (id, o) => { window.__cues.push({ t: Date.now(), id, o }); return f(id, o); };
      const n = window.showNotification; window.__toasts = [];
      window.showNotification = (...a) => { window.__toasts.push({ t: Date.now(), a: a.slice(0, 2) }); return n(...a); };
    });
    step('start: out not yet set', (await G()).out !== true, await G());
    await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(2500);
    const btn = await L.page.waitForSelector('.epr-look-up', { timeout: 15000 }); await btn.click(); await sleep(800);
    await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {});
    let asked = false; for (let i = 0; i < 120 && !asked; i++) { await sleep(250); if ((await G()).asked === true) asked = true; }
    const tAsk = Date.now();
    step('Darren asked', asked, await G());
    await sleep(1500); await L.shot('ask_01_first_cue');
    const nCues = () => L.page.evaluate(() => ({ cues: window.__cues.length, toasts: window.__toasts.map(x => x.a[0]) }));
    step('one cue so far, a toast naming Darren', (await nCues()).cues === 1 && /Darren Price is asking you something/.test((await nCues()).toasts[0] || ''), await nCues());
    const at = (s) => sleep(Math.max(0, s * 1000 - (Date.now() - tAsk)));
    if (mode === 'askpopup') {
      await at(12);
      await L.page.evaluate(() => window.__test.interact('training_kiosk')).catch(() => {}); await sleep(1500);
      step('a popup is open over the ask', !!(await mini()), { mini: await mini() });
    }
    await at(29); step('still one cue at 29 s', (await nCues()).cues === 1, await nCues());
    await at(31.5);
    const c2 = await nCues();
    step('second cue at ~30 s', c2.cues === 2, { ...c2, atS: ((Date.now() - tAsk) / 1000).toFixed(1) });
    const gaps = await L.page.evaluate((t) => window.__cues.map(c => ((c.t - t) / 1000).toFixed(1)), tAsk);
    console.log('cue times since ask (s):', JSON.stringify(gaps));
    step('choice still unanswered at the reminder', (await G()).choice === '', await G());
    await L.shot('ask_02_second_cue');
    if (mode === 'askpopup') { await at(38); await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(800); await L.shot('ask_03_popup_closed_marker_back'); }
    await at(44); step('not lapsed at 44 s', (await G()).choice === '', await G());
    await at(46.5);
    const g = await G();
    step('lapsed to silent at ~45 s', g.choice === 'silent', { ...g, atS: ((Date.now() - tAsk) / 1000).toFixed(1) });
    await sleep(500); await L.shot('ask_04_silent');
    await sleep(35000);
    step('no further cue after the lapse', (await nCues()).cues === 2, await nCues());
  }
  L.save('result.json', { fails, mode, errs: L.errs });
} catch (e) { fails++; console.log('ERROR', String(e).slice(0, 500)); await L.shot('99_error').catch(() => {}); }
console.log('FAILS', fails, 'pageerrors', L.errs.length, L.errs.slice(0, 3));
await L.browser.close();
process.exit(fails ? 1 : 0);
