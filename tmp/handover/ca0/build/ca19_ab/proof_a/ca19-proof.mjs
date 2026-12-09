// ca19 train A live proof. node ca19-proof.mjs <gid> <port> <outDir> <tag> '<choices json>' [midclose] [esclast] [reloadflip]
import fs from 'node:fs';
import { chromium } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules/playwright/index.mjs';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const [gid, port, out, tag, choicesJson, ...flags] = process.argv.slice(2);
const choices = JSON.parse(choicesJson || '{}');
const res = { gid, tag, choices, steps: [], errs: [], texts: [], banned: [] };
const step = (name, pass, ev = {}) => { res.steps.push({ name, pass, ...ev }); console.log(name, pass === null ? 'INFO' : pass ? 'PASS' : 'FAIL', JSON.stringify(ev).slice(0, 600)); };
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
fs.mkdirSync(out, { recursive: true });
let browser, page;
const boot = async () => {
  browser = await chromium.launch({ headless: true, executablePath: EXEC });
  page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  page.on('pageerror', e => res.errs.push(String(e).slice(0, 300)));
  await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    await sleep(3000);
    if (i % 4 === 3) await page.keyboard.press('Space').catch(() => {});
    ready = await page.evaluate(() => !!(window.gameScenario && window.rooms && window.__test && window.player?.body)).catch(() => false);
  }
  if (!ready) throw new Error('not ready');
  await sleep(2500);
  for (let i = 0; i < 6; i++) {
    const st = await page.evaluate(() => window.__test.getState?.() ?? null).catch(() => null);
    await page.evaluate(() => { try { window.phoneRinger?.close?.(); } catch (_) {} });
    if (st?.blockingUi) { await page.evaluate(b => window.__test.dismissBlockingUi(/tutorial/i.test((b.classes || '') + b.text) ? 'figure it out' : null), st.blockingUi).catch(() => {}); await sleep(700); continue; }
    if (st?.activeMinigame) { await page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(700); continue; }
    break;
  }
  await page.evaluate(() => { const o = document.getElementById('game-menu-overlay'); if (o?.classList.contains('visible')) o.querySelector('button')?.click(); });
  await sleep(500);
  await page.evaluate(f => window.__test.throttleFps(f), 20);
  await closeBrief();
};
const shot = async n => { try { await page.screenshot({ path: `${out}/${tag}_${n}.png` }); } catch (e) {} };
const which = () => page.evaluate(() => { const w = window.__test.minigame.which?.() ?? null; return w && typeof w === 'object' ? w.id : w; }).catch(() => null);
const tstate = () => page.evaluate(() => window.MinigameFramework?.currentMinigame?.getTestState?.() ?? null).catch(() => null);
const sbx = async () => (await tstate())?.sandbox ?? null;
const bodyText = () => page.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ')).catch(() => '');
const txt = sel => page.evaluate(s => [...document.querySelectorAll(s)].map(e => e.innerText.replace(/\n+/g, ' | ')).join(' || '), sel).catch(() => '');
const click = (s, t = 4000) => page.click(s, { timeout: t }).then(() => true, e => String(e).slice(0, 120));
const closeBrief = async () => {
  for (let i = 0; i < 6; i++) {
    const w = await which();
    const st = await page.evaluate(() => window.__test.getState?.() ?? null).catch(() => null);
    if (!w && !st?.blockingUi) return true;
    if (w && /note/i.test(String(w))) {
      const c = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.offsetParent !== null && /^continue$/i.test(x.innerText.trim())); if (b) { b.click(); return true; } return false; }).catch(() => false);
      if (!c) await page.evaluate(() => window.__test.minigame.close()).catch(() => {});
    } else if (st?.blockingUi) await page.evaluate(() => window.__test.dismissBlockingUi(null)).catch(() => {});
    else await page.evaluate(() => window.__test.minigame.close()).catch(() => {});
    await sleep(900);
  }
  return !(await which());
};
const openKiosk = async () => { await page.evaluate(() => window.__test.interact('training_kiosk')).catch(() => {}); await sleep(1500); };
const clickBtnRe = re => page.evaluate(r => { const b = [...document.querySelectorAll('button')].find(x => x.offsetParent !== null && !x.disabled && new RegExp(r, 'i').test(x.innerText.trim())); if (b) { b.click(); return b.innerText.trim(); } return null; }, re).catch(() => null);
const btns = () => page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.innerText.trim()).filter(Boolean)).catch(() => []);
const log = async label => { const t = await bodyText(); res.texts.push({ label, text: t.slice(0, 2500) }); return t; };
const BANNED = /break escape|red team|authorised exercise|authorized exercise|\bexercise\b|fictional firm/i;
const scanBanned = (label, t) => { const m = t.match(BANNED); if (m) { res.banned.push({ label, hit: m[0], ctx: t.slice(Math.max(0, t.indexOf(m[0]) - 60), t.indexOf(m[0]) + 80) }); } };

// Run the five beats. returns per-beat records.
const runBeats = async (stopAfterCheck = 0) => {
  const recs = [];
  for (let b = 0; b < 5; b++) {
    const s0 = await sbx();
    if (!s0) { step(`beat${b + 1}-sandbox-open`, false, { which: await which() }); return recs; }
    const beatId = s0.beat;
    const pick = choices[beatId];
    const sel = `.epr-sbx-radio[value="${pick}"]`;
    await click(sel); await sleep(400);
    const pickedState = await sbx();
    if (b === 0 || b === 4) await shot(`beat${b + 1}_picked`);
    const ck = await click('.epr-sbx-check'); await sleep(900);
    const s1 = await sbx();
    const fb = await txt('.epr-sbx-feedback');
    const chip = await txt('.epr-sbx-chip');
    const better = await txt('.epr-sbx-better');
    const tally = await txt('.epr-sbx-tally');
    const whyp = await txt('.epr-sbx-why');
    const radiosAfter = await page.evaluate(() => document.querySelectorAll('.epr-sbx-radio').length);
    await shot(`beat${b + 1}_checked`);
    const rec = { beat: beatId, pick, index: s0.index, pendingBefore: pickedState?.pending, check: ck, phase: s1?.phase, mark: s1?.mark, better: s1?.better, chip, why: whyp, betterLine: better, tally, radiosAfter };
    recs.push(rec);
    scanBanned(`beat${b + 1}`, fb + ' ' + (await bodyText()));
    step(`beat${b + 1}-${beatId}`, s1?.phase === 'reveal' && !!chip && !!whyp && (b < 4 ? !tally : !!tally), rec);
    if (stopAfterCheck && b + 1 === stopAfterCheck) return recs;
    if (b === 4 && flags.includes('esclast')) return recs;
    const nx = await click('.epr-sbx-next'); await sleep(900);
    rec.next = nx;
  }
  return recs;
};

await boot();
await log('boot');
await openKiosk();
// kiosk start button etc until sandbox shows
const toSandbox = async () => {
  for (let i = 0; i < 40; i++) {
    if (await page.$('.epr-sbx-radio')) return true;
    for (const s of ['.epr-start', '.epr-launch', '.aw-continue']) { if (await page.$(s)) { await page.click(s).catch(() => {}); await sleep(900); break; } }
    await sleep(600);
  }
  return !!(await page.$('.epr-sbx-radio'));
};
const twin = flags.includes('twin');
if (!twin && !(await toSandbox())) { step('sandbox-reached', false, { btns: await btns(), text: (await bodyText()).slice(0, 600) }); await browser.close(); fs.writeFileSync(`${out}/${tag}_result.json`, JSON.stringify(res, null, 1)); process.exit(0); }
if (!twin) step('sandbox-reached', true, { intro: await txt('.epr-sbx-intro'), heading: await txt('.epr-sbx-heading') });
await shot('sandbox_start');
if (twin) step('twin-no-sandbox', !(await page.$('.epr-sbx-radio')), { text: (await bodyText()).slice(0, 500) });
scanBanned('sandbox-start', await bodyText());

if (flags.includes('midclose')) {
  await runBeats(2);
  await page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(1500);
  step('midclose-closed', null, { which: await which() });
  await openKiosk();
  await toSandbox();
  const s = await sbx();
  step('midclose-reopen-back-at-beat1', s?.index === 0 && s?.phase === 'pick', { sandbox: s, heading: await txt('.epr-sbx-heading') });
}
const recs = twin ? [] : await runBeats();
res.recs = recs;
if (flags.includes('esclast')) {
  const before = await sbx();
  await page.keyboard.press('Escape'); await sleep(1500);
  const w = await which();
  const bt = await bodyText();
  step('esc-after-last-check', null, { before, whichAfter: w, bodyAfter: bt.slice(0, 500), btns: await btns() });
  await shot('esc_after');
  if (w === 'consequence-sandbox' || (await page.$('.epr-sbx-next'))) { await click('.epr-sbx-next'); await sleep(1500); }
  else { await openKiosk(); await sleep(1000); step('esc-reopen', null, { which: await which(), btns: await btns(), body: (await bodyText()).slice(0, 500) }); }
} else {
  await sleep(1200);
}
// Walk the remaining stages generically.
let last = ''; let stuck = 0;
let reloaded = false;
let flipSeen = false;
const seenTri = new Set();
for (let i = 0; i < 160; i++) {
  const t = await bodyText();
  scanBanned('stage', t);
  const w = await which();
  const key = t.slice(0, 400);
  { const tl = await txt('.aw-sandbox-tally'); if (tl) { res.debriefTally = tl; res.debriefFull = t; await shot('debrief_tally'); } }
  if (key === last && ++stuck > 40) break;
  if (key !== last) { stuck = 0; res.texts.push({ label: `stage-${i}-${w}`, text: t.slice(0, 3500) }); last = key; await shot(`stage_${String(i).padStart(3, '0')}`); }
  if (/where they led/i.test(t)) flipSeen = true;
  if (flipSeen && flags.includes('reloadflip') && !reloaded) {
    reloaded = true;
    const before = t.slice(0, 600);
    await sleep(3000); await browser.close(); await boot();
    step('reload-after-flip', null, { which: await which(), body: (await bodyText()).slice(0, 400), before });
    await openKiosk(); await sleep(1500);
    const t2 = await bodyText(); res.texts.push({ label: 'after-reload-reopen', text: t2.slice(0, 3500) });
    step('reload-reopen', null, { which: await which(), sandbox: await sbx(), body: t2.slice(0, 600), hasFlip: /where they led/i.test(t2) });
    await shot('after_reload_reopen');
    continue;
  }
  if (w === 'inbox-triage') {
    if (await page.evaluate(() => { const b = document.querySelector('.tri-start'); return !!b && b.offsetParent !== null; })) { await click('.tri-start'); await sleep(1200); continue; }
    const ids = await page.evaluate(() => [...document.querySelectorAll('.mail-row')].map(r => r.dataset.id));
    const todo = ids.filter(id => !seenTri.has(id));
    if (i % 10 === 0) (res.dbg = res.dbg || []).push({ i, ids, todo, w, btns: await btns() });
    if (todo.length) {
      const id = todo[0];
      seenTri.add(id);
      const rec = { id };
      rec.click = await click(`.mail-row[data-id="${id}"]`); await sleep(700);
      if (await page.$('.tri-choice-option')) { rec.how = 'choice'; await click('.tri-choice-option'); await sleep(800); }
      else { rec.how = 'verdict'; rec.v = await click('.tri-verdict[data-verdict="report"]'); await sleep(700); for (let k = 0; k < 3; k++) { if (!(await page.$('.tri-confirm'))) break; rec.c = await click('.tri-confirm'); await sleep(800); } }
      rec.next = await click('.tri-next', 1500); await sleep(600);
      rec.answered = (await tstate())?.triage?.answered;
      (res.tri = res.tri || []).push(rec);
      continue;
    }
    await click('.tri-next', 1500); await sleep(800);
  }
  // generic advance buttons
  let did = null;
  for (const re of ['^straight to the debrief', '^carry on', '^see where they led', '^continue', '^start', '^launch', '^land', '^close$', '^finish', '^done']) {
    if (re === '^close$' && !/debrief|monday|afternoon/i.test(t)) continue;
    did = await clickBtnRe(re);
    if (did) break;
  }
  for (const s of ['.epr-start', '.epr-launch', '.aw-continue', '.epr-pst-land']) { if (!did && await page.$(s)) { await page.click(s).catch(() => {}); did = s; } }
  if (/Your afternoon:/.test(t) && /monday|debrief/i.test(t) && !did) { if (i > 20) break; }
  await sleep(900);
  if (/episode (is )?(done|complete)|return to missions/i.test(t)) { await shot('end'); break; }
}
const finalT = await bodyText();
res.final = finalT.slice(0, 3000);
res.debriefTally = res.debriefTally || await txt('.aw-sandbox-tally');
step('debrief-tally', null, { tallyEl: res.debriefTally, hasAfternoon: /Your afternoon:/.test(finalT) });
fs.writeFileSync(`${out}/${tag}_result.json`, JSON.stringify(res, null, 1));
await browser.close();
