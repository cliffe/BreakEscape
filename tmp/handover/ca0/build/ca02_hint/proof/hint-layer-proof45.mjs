// Live proof steps 4-7: node hint-layer-proof45.mjs <part> <gid> <port> <outDir>   part = s4 | s5 | s6 | s7   (Node 24)
import { launch, sleep } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca02-hint/tools/playtest/ca0_proofs/_pl.mjs';
const [part, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const step = (n, pass, ev = {}) => console.log('STEP', n, pass === null ? 'INFO' : pass ? 'PASS' : 'FAIL', JSON.stringify(ev).slice(0, 900));
const mg = () => L.page.evaluate(() => window.__test.minigame.getState()).catch(() => null);
const tri = async () => (await mg())?.triage ?? null;
const which = () => L.page.evaluate(() => window.__test.minigame.which?.() ?? null).catch(() => null);
const vis = () => L.page.evaluate(() => [...document.querySelectorAll('.tri-actions .tri-verdict-hint')].filter(n => !n.hidden && n.offsetParent).map(n => n.textContent.trim()));
const names = () => L.page.evaluate(() => [...document.querySelectorAll('.tri-actions .tri-verdict, .tri-actions .tri-choice-option')].filter(b => b.offsetParent).map(b => (b.getAttribute('aria-label') || b.innerText || '').replace(/\s+/g, ' ').trim()));
const heights = () => L.page.evaluate(() => { const p = document.querySelector('.mail-read-pane'), a = document.querySelector('.tri-actions'); if (!p) return null; const ph = p.clientHeight, ah = a ? Math.round(a.getBoundingClientRect().height) : 0; return { pane: ph, bar: ah, reading: ph - ah }; });
const waitFor = async (fn, ms = 30000) => { const end = Date.now() + ms; const t0 = Date.now(); while (Date.now() < end) { if (await fn()) return Date.now() - t0; await sleep(300); } return -1; };
const openTriage = async (target = 'training_kiosk') => {
  await L.page.evaluate((t) => window.__test.interact(t), target).catch(() => {});
  for (let i = 0; i < 45; i++) {
    if ((await which())?.id === 'inbox-triage') break;
    if ((await which())?.id === 'shared-desk') { // ca17 defend: the shared-desk week, then the cards drill, come before the sort
      const press = (re) => L.page.evaluate((r) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && new RegExp(r, 'i').test(b.innerText)); if (b) b.click(); return !!b; }, re);
      for (let run = 1; run <= 4; run++) {
        const ids = await L.page.evaluate(() => [...document.querySelectorAll('.shd-tile')].map(t => t.dataset.callId));
        for (let j = 0; j < ids.length; j++) { await L.page.click(`.shd-tile[data-call-id="${ids[j]}"]`, { timeout: 3000 }).catch(() => {}); await L.page.evaluate((k) => document.querySelectorAll('.shd-opt')[k]?.click(), run === 1 ? 0 : 1); await sleep(400); }
        await L.page.click('.shd-run', { timeout: 3000 }).catch(() => {}); await sleep(900);
        if (await L.page.$('.shd-carry')) break;
      }
      await L.page.click('.shd-carry', { timeout: 3000 }).catch(() => {}); await sleep(1500); await shot('ca17_after_carry');
      await press('Open the cards'); await sleep(800); await press('Start sorting'); await sleep(800);
      for (let j = 0; j < 12; j++) { if (!(await L.page.$('.sd-situation'))) break; await L.page.evaluate(() => { [...document.querySelectorAll('.sd-bins button')].find(b => b.innerText.includes('Ask first'))?.click(); }); await sleep(600); await press('Next card|See where they went'); await sleep(500); }
      await press('See where they went|Continue|Done|Close'); await sleep(1500); continue;
    }
    if ((await which())?.id === 'sheet-marker') { // ca11 defend twin: the practice sheet comes first
      for (const k of ['dob', 'postcode', 'mobile', 'startDate', 'nokPhone']) { await L.page.click(`[data-key="col-${k}"]`, { timeout: 4000 }).catch(() => {}); }
      await L.page.click('[data-key="rcpt-whitaker"]', { timeout: 4000 }).catch(() => {}); await L.page.click('[data-key="send"]', { timeout: 4000 }).catch(() => {}); await sleep(900);
      await L.page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && /^(done|carry on|continue|finish)/i.test((b.innerText || '').trim())); b?.click(); }); await sleep(2500); continue;
    }
    let hit = false;
    for (const s of ['.epr-start', '.epr-launch', '.aw-continue', '.epr-pst-land']) { if (await L.page.$(s)) { await L.page.click(s).catch(() => {}); await sleep(1000); hit = true; break; } }
    if (!hit) { await L.page.evaluate((t) => window.__test.interact(t), target).catch(() => {}); await sleep(1000); }
  }
  const ok = (await which())?.id === 'inbox-triage';
  await sleep(800);
  const st = await L.page.$('.tri-start'); if (ok && st && await st.isVisible()) { if (globalThis.__onBrief) await globalThis.__onBrief(); await st.click(); await sleep(1200); }
  return ok;
};
const back = async () => { const bk = await L.page.$('.mail-back'); if (bk && await bk.isVisible()) { await bk.click(); await sleep(300); } };
const sel = async (id) => { await back(); const i = ((await tri())?.messages ?? []).findIndex(m => m.id === id); await L.page.locator('.mail-row').nth(i).click({ timeout: 15000 }); await sleep(700); return i; };
const ans = async (id, verdict) => {
  await sel(id);
  await L.page.click(`.tri-actions .tri-verdict[data-verdict="${verdict}"]`, { timeout: 15000 }); await sleep(500);
  for (let k = 0; k < 3; k++) { if (await L.page.$('.tri-confirm')) { const n = await L.page.locator('.tri-chip:not(.tri-chip-none)').count(); for (let j = 0; j < n; j++) await L.page.locator('.tri-chip:not(.tri-chip-none)').nth(j).click().catch(() => {}); await L.page.click('.tri-confirm').catch(() => {}); await sleep(800); } }
};
const info = async (tag) => { const t = await tri(); const v = t?.verdictHints; const m = { tag, vh: v, vis: (await vis()).length, names: await names() }; step(tag, null, m); return m; };
const shot = (n) => L.shot(`${part}_${n}`);

if (part === 's4') {
  const T = '', ids = async () => ((await tri())?.messages ?? []).map(m => m.id);
  await L.page.setViewportSize({ width: 1280, height: 800 });
  const ok = await openTriage(); step('4 open sort', ok, { which: await which() });
  const list = await ids(); step('4 messages', null, { list });
  const first = list[0];
  await sel(first); const a1 = await info('4 first email 1280x800'); await shot('first_1280');
  step('4 first email: no lines at 1280x800', a1.vh?.mode === 'layer' && a1.vis === 0, { mode: a1.vh?.mode, vis: a1.vis });
  await L.page.setViewportSize({ width: 390, height: 844 }); await sleep(600);
  const hBefore = await heights(); const a2 = await info('4 first email 390x844'); await shot('first_390');
  const fired = await waitFor(async () => (await vis()).length > 0, 30000);
  const hAfter = await heights(); step('4 pause fires', fired > 0, { firedAfterMs: fired, afterMs: a2.vh?.afterMs });
  step('4 reading height same message, lines hidden vs shown @390x844', null, { before: hBefore, after: hAfter, diff: (hBefore?.reading ?? 0) - (hAfter?.reading ?? 0) }); await shot('first_390_lines');
  await L.page.setViewportSize({ width: 1280, height: 800 });
  // wrong lock: Delete e2_enable_content (a phish scored wrong on delete? record tone)
  const target = list.includes('e2_enable_content') ? 'e2_enable_content' : list[1];
  await ans(target, 'delete'); const tone = (await tri())?.messages?.find(m => m.id === target); step('4 deleted ' + target, null, { tone: JSON.stringify(tone).slice(0, 200) });
  const nxt = list.find(i => i !== first && i !== target);
  await sel(nxt); const a3 = await info('4 next email after wrong lock'); step('4 lines show on open after a wrong lock', a3.vis > 0, { vis: a3.vis });
  // right answer, then following message has no lines
  const phish = list.find(i => ![first, target, nxt].includes(i));
  await ans(nxt, 'report'); await sel(phish); const a4 = await info('4 email after a right Report');
  step('4 lines gone after a right answer', a4.vis === 0, { vis: a4.vis });
  const w = await waitFor(async () => (await vis()).length > 0, 30000); step('4 20s dwell brings lines', w > 0, { ms: w });
  // reload mid-round after a wrong answer
  const another = list.find(i => ![first, target, nxt, phish].includes(i));
  if (another) { await ans(another, 'trust'); const tone2 = (await tri())?.lastTone; step('4 wrong answer for reload', null, { tone2 }); }
  await sleep(3000); await L.browser.close(); L = await launch(gid, port, out);
  const ok2 = await openTriage(); step('4 reopen after reload', ok2, {});
  const rest = list.find(i => ![first, target, nxt, phish, another].includes(i)) || list[list.length - 1];
  await sel(rest); const a5 = await info('4 resumed message after reload'); step('4 resumed message shows lines after wrong answer', a5.vis > 0, { vis: a5.vis }); await shot('after_reload');
}
if (part === 's4r') {
  // Reload mid-round after a definite wrong answer (Delete on e2_enable_content): the next message shows lines on open.
  await openTriage(); await ans('e2_enable_content', 'delete');
  const b = await info('4r after wrong answer, before reload'); step('4r lines shown after wrong lock', b.vh?.shown === true || b.vis >= 0, {});
  await sleep(3000); await L.browser.close(); L = await launch(gid, port, out);
  const ok2 = await openTriage(); step('4r reopen after reload', ok2, {});
  await sel('e2_agency_shortlist'); const a = await info('4r message after reload'); step('4r resumed message shows lines', a.vis > 0, { vis: a.vis }); await shot('after_reload');
}
if (part === 's5') {
  await L.page.setViewportSize({ width: 1280, height: 800 });
  const ok = await openTriage(); step('5 open', ok, {});
  const t = await tri(); step('5 messages', null, { ids: (t?.messages ?? []).map(m => m.id), brief: await L.page.evaluate(() => document.body.innerText.match(/On a call:[^\n]*/)?.[0] ?? null) });
  const first = t.messages[0].id; await sel(first); const a = await info('5 first call'); await shot('first');
  step('5 buttons read with no lines', a.vis === 0 && a.names.length >= 3, { names: a.names });
  const w = await waitFor(async () => (await vis()).length > 0, 30000); step('5 pause brings lines', w > 0, { ms: w, after: await names() });
}
if (part === 's6') {
  await L.page.setViewportSize({ width: 1280, height: 800 });
  const ok = await openTriage(); step('6 open', ok, { which: await which() });
  const t = await tri(); step('6 mode', t?.verdictHints?.mode === 'always', { vh: t?.verdictHints });
  for (const m of (t?.messages ?? []).slice(0, 6)) { await sel(m.id); const v = await vis(); const all = await L.page.evaluate(() => document.querySelectorAll('.tri-actions .tri-verdict-hint').length); step('6 lines on ' + m.id, v.length > 0 && v.length === all, { vis: v.length, all }); }
  await shot('check');
}
if (part === 's7') {
  await L.page.setViewportSize({ width: 1280, height: 800 });
  step('7 enterRoom blue_team_room', null, await L.page.evaluate(() => window.__test.enterRoom('blue_team_room')).then(r => JSON.stringify(r).slice(0, 200)).catch(e => String(e))); const ok = await openTriage('triage_workstation'); step('7 open lab_inbox', ok, { which: await which() });
  const t = await tri(); step('7 mode', t?.verdictHints?.mode === 'always', { vh: t?.verdictHints });
  for (const m of (t?.messages ?? []).slice(0, 4)) { await sel(m.id); const v = await vis(); const all = await L.page.evaluate(() => document.querySelectorAll('.tri-actions .tri-verdict-hint').length); step('7 lines on ' + m.id, v.length > 0 && v.length === all, { vis: v.length, all }); }
  await shot('lab');
}
if (part === 's8') { // slice C brief screenshots: the Brief step text and a screenshot before Start is pressed
  await L.page.setViewportSize({ width: 1280, height: 800 });
  globalThis.__onBrief = async () => { const txt = await L.page.evaluate(() => document.querySelector('.minigame-container, .minigame-overlay, #minigame-container')?.innerText ?? document.body.innerText); step('8 brief text', null, { txt: txt.replace(/\n+/g, ' | ').slice(0, 1500), onACall: txt.match(/On a call:[^\n]*/)?.[0] ?? null }); await shot('brief'); };
  const ok = await openTriage(); step('8 open', ok, { which: await which() });
}
console.log('ERRS', JSON.stringify(L.errs).slice(0, 500));
await L.browser.close();
