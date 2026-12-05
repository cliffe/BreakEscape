// CA eng lane A s7 copy of s3-p1 (skip path reads the aim-closed toast and the PC hint). Original: review R1 fixes: attacker half of ca14 (brief line, pins, calm send, flip) on a fresh game. UI path only.
// Usage: BE_SPRITE=female_office_worker_v2 node ca-eng-a-s3-p1.mjs <gameId> <port> <outDir> [calm|rushed] [pins=3|1] [look|post|skip]
import { open, dismiss, ev, shot, clickText } from './ca-r5-l1c-lib.mjs';
import { start, openKiosk } from './ca-r5-l1c-lib.mjs';
const [gid, port, out, mode = 'calm', pins = '3', path = 'look'] = process.argv.slice(2);
const log = (...a) => console.log(...a);
const h = await open(gid, port);
await h.page.setViewportSize({ width: 1400, height: 1000 });
await ev(h, () => window.__test.throttleFps?.(20));
// A5: the brief popup text before dismissing anything
log('BRIEF', JSON.stringify(await ev(h, () => ({ gs: window.gameScenario.scenario_brief, popup: [...document.querySelectorAll('.mission-brief, .brief-popup, [class*="brief"]')].filter(e=>e.offsetParent).map(e=>e.innerText.slice(0,300)) }))));
await shot(h, out, 's3_ca14_00_load');
await dismiss(h);
await openKiosk(h);
await clickText(h, /^Start$/);
log('stage', await ev(h, () => document.body.innerText.slice(0, 0)));
await clickText(h, /Open the browser/);
await h.t(800);
const ids = pins === '1' ? ['post_leave'] : ['post_leave', 'post_system'];
for (const id of ids) {
  await ev(h, () => { const a = document.querySelector('a[data-focus="profile:dani"]'); if (a) a.click(); });
  await h.t(500);
  await ev(h, (id) => { const e = document.querySelector('.ob-block[data-id="' + id + '"]'); if (e) e.click(); }, id);
  await h.t(500);
}
if (pins === '3') { await ev(h, () => { const e = document.querySelector('.ob-block[data-id="blk_profile"]'); if (e) e.click(); }); await h.t(500); }
await shot(h, out, 's3_ca14_01_pinned');
await ev(h, () => window.MinigameFramework.currentMinigame?.complete?.(true));
await h.t(800);
await clickText(h, /Open the mail client/);
await h.t(800);
await h.page.click('button.mail-compose-btn');
await h.t(800);
const pre = mode === 'rushed' ? 'df_pretext_access_now' : mode === 'catchup' ? 'df_pretext_catchup' : 'df_pretext_access_calm';
const FLIPONLY = process.env.FLIPONLY === '1';
await h.page.selectOption('select.mail-compose-template[data-part="pretext"]', pre);
await h.t(500);
for (const s of ['when', 'system']) {
  const b = await h.page.$(`button.mail-blank[data-slot="${s}"]`);
  if (b && await b.isEnabled()) { await b.click(); await h.t(400); await h.page.click('.mail-picker-option'); await h.t(400); }
}
log('ASK OPTIONS', JSON.stringify(await ev(h, () => [...document.querySelectorAll('select.mail-compose-template[data-part="ask"] option')].map(o => o.value))));
await h.page.selectOption('select.mail-compose-template[data-part="ask"]', mode === 'rushed' ? 'df_ask_confirm' : 'df_ask_calm');
await h.t(600);
const st = await ev(h, () => { const c = window.MinigameFramework.currentMinigame.composer; const s = document.querySelector('.mail-compose-send'); return { sendDisabled: s.disabled, reason: c.gate.reason, line: c.gate.line, flags: document.querySelector('.mail-meter, [class*="meter"]')?.innerText?.slice(0,300) }; });
log('COMPOSED', JSON.stringify(st));
await shot(h, out, 's3_ca14_02_composed_' + mode + pins);
if (pins === "1") { log("ONEPIN done"); await h.browser.close(); process.exit(0); }
let tSend = Date.now();
if (!st.sendDisabled) { await h.page.click('.mail-compose-send'); tSend = Date.now(); await h.t(1500); }
await shot(h, out, 's3_ca14_03_after_send');
log('after send', JSON.stringify(await ev(h, () => ({ btns: [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.textContent.trim()).slice(0, 12), txt: document.body.innerText.slice(0, 400) }))));
const vis = () => ev(h, () => ({ btns: [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.textContent.trim()).filter(Boolean).slice(0, 14), txt: document.body.innerText.replace(/\s+/g,' ').slice(0, 900) }));
log('done click', await clickText(h, /^Done$/)); await h.t(process.env.FAST ? 300 : 2500);
await h.t(process.env.FAST ? 300 : 6000);
await shot(h, out, 's3_ca14_04_reply_in_inbox');
{ const xs = h.page.locator('button:visible', { hasText: /^×$/ }); const n = await xs.count(); if (n) await xs.nth(n - 1).click({ timeout: 4000 }); log('real X click', n); }
await h.t(process.env.FAST ? 300 : 3000);
const tClosed = Date.now();
await openKiosk(h);
log('FLIP TIMING ms: send->close', tClosed - tSend);
const panel = () => ev(h, () => ({ btns: [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.textContent.trim()).filter(Boolean).slice(0, 14), flip: document.querySelector('.aw-flip')?.innerText?.slice(0,2200) ?? null, txt: document.body.innerText.replace(/\s+/g,' ').slice(0, 700) }));
let v = await panel(); log('PANEL', JSON.stringify(v.btns), v.flip ? '\nFLIP:\n' + v.flip : v.txt);
await shot(h, out, 's3_ca14_05_flip_' + mode + pins);
log('FLIP OPEN ms after send', Date.now() - tSend, 'haul rows', JSON.stringify(await ev(h, () => [...document.querySelectorAll('.aw-flip [class*="haul"] *')].map(e => e.innerText).filter(Boolean).slice(0, 20))));
if (FLIPONLY) { log('errs', h.errs.slice(0,3)); await h.browser.close(); process.exit(0); }
await clickText(h, /^Continue$/); await h.t(1500);
const dump = async (n) => { const d = await ev(h, () => ({ btns: [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.className.split(' ')[0] + ':' + b.textContent.trim().slice(0,30)).slice(0, 24), roots: [...document.querySelectorAll('[class*="epr-"],[class*="sd-"],[class*="sort"]')].filter(e=>e.offsetParent).map(e=>e.className).slice(0,12), txt: document.body.innerText.replace(/\s+/g,' ').slice(0, 500) })); log('DUMP', n, JSON.stringify(d)); await shot(h, out, 's3_ca14_06_defend_' + n); };
await dump(1);
await clickText(h, /Open the cards/); await h.t(1500);
await dump(2);
const seen = new Set();
const VERD = { Jordan: 'Report', Catherine: 'Report', Roseanne: 'Trust', Elif: 'Report', Thandiwe: 'Trust', Harriet: 'Trust' }; const done = new Set();
for (let i = 0; i < 500; i++) {
  const d = await ev(h, () => { const bs=[...document.querySelectorAll('button')].filter(b=>b.offsetParent && !b.disabled); const sig = bs.map(b=>b.className.split(' ')[0]+':'+b.textContent.trim().slice(0,22)).join('|'); return { sig, txt: document.body.innerText.replace(/\s+/g,' ').slice(150,420) }; });
  if (!seen.has(d.sig)) { seen.add(d.sig); log('STEP', i, d.sig, '||', d.txt); await shot(h, out, 's3_ca14_07_step' + String(i).padStart(2,'0')); }
  if (await ev(h, () => [...document.querySelectorAll('button')].some(b => b.offsetParent && /^Go to Lorna/.test(b.textContent.trim())))) { log('STEPAWAY at', i); break; }
  const inbox = await ev(h, ([VERD, done]) => {
    const cf = [...document.querySelectorAll('button.tri-confirm')].find(b => b.offsetParent && !b.disabled);
    if (cf) {
      const TELLS = { Jordan: [/thin profile/i, /Fishing/i], Catherine: [/thin profile/i], Elif: [/Fishing/i] };
      const boxes = [...document.querySelectorAll('input[type=checkbox]')].filter(b => b.offsetParent || b.closest('label')?.offsetParent);
      const labels = boxes.map(b => (b.closest('label')?.textContent || b.parentElement?.textContent || '').trim().slice(0, 80));
      const sel0 = document.querySelector('.mail-row.selected, .mail-row.active, .mail-row[aria-selected="true"]');
      const who0 = Object.keys(TELLS).find(n => sel0 && sel0.textContent.includes(n));
      if (window.__ticked === undefined) window.__ticked = {};
      if (who0 && !window.__ticked[who0] && boxes.length) { window.__ticked[who0] = true; boxes.forEach((b, i) => { if (TELLS[who0].some(re => re.test(labels[i])) && !b.checked) b.click(); }); return 'ticked ' + who0 + ' ' + JSON.stringify(labels); }
      cf.click(); return 'confirm ' + (who0 || '') + ' boxes=' + boxes.length;
    }
    const verd = [...document.querySelectorAll('button.tri-verdict')].filter(b => b.offsetParent && !b.disabled);
    const rows = [...document.querySelectorAll('.mail-row')].filter(b => b.offsetParent);
    if (verd.length) {
      const sel = document.querySelector('.mail-row.selected, .mail-row.active, .mail-row[aria-selected="true"]');
      const who = Object.keys(VERD).find(n => sel && sel.textContent.includes(n)) || Object.keys(VERD).find(n => !done.includes(n));
      const want = VERD[who];
      const b = verd.find(v => v.textContent.trim().startsWith(want));
      if (b) { b.click(); return 'verdict ' + who + ' ' + want; }
    }
    if (rows.length) {
      const name = Object.keys(VERD).find(n => !done.includes(n) && rows.find(r => r.textContent.includes(n)));
      const r = name && rows.find(r => r.textContent.includes(name));
      if (r) { r.click(); return 'row ' + name; }
    }
    return null; }, [VERD, [...done]]);
  if (inbox) { const m = inbox.match(/^verdict (\w+)/); if (m) done.add(m[1]); log('INBOX', inbox); await h.t(600); continue; }
  const clicked = await ev(h, () => {
    const bs=[...document.querySelectorAll('button')].filter(b=>b.offsetParent && !b.disabled);
    const pick = (re) => bs.find(b => re.test(b.textContent.trim()));
    const b = pick(/^Start$/) || bs.find(b=>/sd-(bin|choice|opt)/.test(b.className) ) || pick(/^Tweak$/) || pick(/^See result|^Next|^Continue|^See where|^Got it|^Finish|^Done|^Try it|^Go and see|^Open the|^Start/) || bs.find(b=>b.textContent.trim() && !/^×$/.test(b.textContent.trim()) && !/objectives-toggle|close/.test(b.className));
    if (b) { b.click(); return b.className.split(' ')[0]+':'+b.textContent.trim().slice(0,22); } return null; });
  if (!clicked) { log('NOCLICK', i); break; }
  await h.t(700);
}

// ---- step-away, Lorna beat, PC, debrief ----
const P = 's4_ca14_' + path + '_';
const txt = (n = 700) => ev(h, (n) => document.body.innerText.replace(/\s+/g, ' ').slice(0, n), n);
const hud = () => ev(h, () => (document.querySelector('.objectives-panel, #objectives-panel, [class*="objectives"]')?.innerText || '').replace(/\s+/g, ' ').slice(0, 600));
const mg = () => ev(h, () => window.__test.minigame.getState()?.dialogue ?? null);
await shot(h, out, P + '10_stepaway');
log('STEPAWAY TEXT', await txt(900));
const talkLorna = async () => {
  await ev(h, () => window.__test.moveToNear('kit_lorna_easton')); await h.t(600);
  const r = await ev(h, () => { const sp = window.npcBehaviorManager.getBehavior('kit_lorna_easton').sprite; return window.__test.clickAt(Math.round(sp.x) + 12, Math.round(sp.y)); });
  await h.t(1500); return r;
};
const showDlg = async (tag) => { const d = await mg(); log('DLG', tag, JSON.stringify(d && { speaker: d.speaker, text: d.text, choices: (d.choices || []).map(c => c.text), ended: d.ended })); await shot(h, out, P + tag); return d; };
const drain = async (re) => { for (let k = 0; k < 14; k++) { const d = await mg(); if (!d) return null; if (d.choices?.length) { if (re) { const r = await ev(h, (s) => window.__test.minigame.choose(new RegExp(s, 'i')), re.source); log('CHOOSE', re.source, JSON.stringify(r)); await h.t(700); re = null; continue; } return d; } if (d.ended) return d; await ev(h, () => window.__test.minigame.continue_()); await h.t(500); } return await mg(); };
{
  await clickText(h, /^Go to Lorna/); await h.t(1500);
  await ev(h, () => window.MinigameFramework.currentMinigame && window.MinigameFramework.currentMinigame.complete?.(true)); await h.t(800);
  await shot(h, out, P + '11_hud'); log('HUD', await hud());
  log('talk1', JSON.stringify(await talkLorna()));
  await showDlg('20_lorna1');
  await drain(null); await showDlg('21_lorna1_choices');
  if (path === 'post') { await drain(/post it/); await drain(null); await showDlg('22_post_after'); }
  else {
    await drain(/look first/); await drain(null); await showDlg('22_look_after');
    await ev(h, () => window.MinigameFramework.currentMinigame?.complete?.(true)); await h.t(800);
    log('HUD after look', await hud());
    if (path === 'skip') {
      // s7: sample the page for the aim-closed toast while the 85 s done timer runs out, then read the PC hint
      let seenToast = null; const t0 = Date.now();
      while (Date.now() - t0 < 110000 && !seenToast) { await h.t(1000); const st = await ev(h, () => ({ task: window.objectivesManager?.taskIndex?.look_at_team_photo?.status, txt: document.body.innerText.replace(/\s+/g, ' ') })); const m = st.txt.match(/Objective (Closed|Complete!)[^×]{0,120}/); if (m && /Lorna/.test(m[0])) { seenToast = m[0]; log('TOAST', seenToast, 'task', st.task, 'after ms', Date.now() - t0); await h.t(300); await shot(h, out, 's7_toast_skip_path'); } }
      log('TOAST SEEN', JSON.stringify(seenToast)); await h.t(2500);
      log('GLOBALS', JSON.stringify(await ev(h, () => ({ done: window.gameState?.globalVariables?.kit_ca14_done, choice: window.gameState?.globalVariables?.kit_ca14_photo_choice, out: window.gameState?.globalVariables?.kit_ca14_out }))));
      const pcs = await ev(h, () => window.__test.interact('kit_ca14_pc')); log('PC', JSON.stringify(pcs)); await h.t(1500);
      log('PC TEXT after skip', await txt(900)); await shot(h, out, 's7_pc_hint_after_skip');
      log('PC HINT HAS WAITING', await ev(h, () => /waiting to hear/.test(document.body.innerText)));
      await ev(h, () => { const b = [...document.querySelectorAll('button')].filter(b => b.offsetParent && /^(×|Close|Done|OK)/.test(b.textContent.trim())); if (b[0]) b[0].click(); }); await h.t(800);
      await h.t(2000); await ev(h, () => { const t = document.querySelector('.objectives-toggle, [class*="objectives-toggle"]'); const p = document.querySelector('.objectives-panel, #objectives-panel'); if (t && p && !p.offsetHeight) t.click(); }); await h.t(500); log('HUD skip', await hud(), 'TASK', await ev(h, () => JSON.stringify(window.objectivesManager?.taskIndex?.look_at_team_photo && { status: window.objectivesManager.taskIndex.look_at_team_photo.status }))); await shot(h, out, P + '26_hud_skip'); }
    else {
    if (path === 'slow') { await h.t(30000); log('PHOTO CHOICE after 30 s', await ev(h, () => window.gameState?.globalVariables?.kit_ca14_photo_choice)); }
    const pc = await ev(h, () => window.__test.interact('kit_ca14_pc')); log('PC', JSON.stringify(pc)); await h.t(1500);
    await shot(h, out, P + '23_pc'); log('PC TEXT', await txt(900)); log('PC HINT DOM', JSON.stringify(await ev(h, () => [...document.querySelectorAll('[class*="hint"],[class*="toast"],[class*="notif"],[class*="tooltip"],[class*="dialog"]')].filter(e => e.offsetParent && e.innerText.trim()).map(e => e.className + ': ' + e.innerText.slice(0, 300)))));
    await ev(h, () => { const b = [...document.querySelectorAll('button')].filter(b => b.offsetParent && /^(×|Close|Done|OK)/.test(b.textContent.trim())); if (b[0]) b[0].click(); }); await h.t(800);
    log('HUD after pc', await hud());
    await ev(h, () => window.MinigameFramework.currentMinigame?.complete?.(true)); await h.t(500);
    log('talk2', JSON.stringify(await talkLorna()));
    await showDlg('24_lorna2'); await drain(/crop/); await drain(null); await showDlg('25_crop_after');
    }
  }
  await ev(h, () => window.MinigameFramework.currentMinigame?.complete?.(true)); await h.t(1500);
  log('HUD end', await hud(), 'TASK', await ev(h, () => JSON.stringify(window.objectivesManager?.taskIndex?.look_at_team_photo && { status: window.objectivesManager.taskIndex.look_at_team_photo.status }))); await shot(h, out, P + '26_hud_end');
}
// debrief
await openKiosk(h); await h.t(1000);
for (let i = 0; i < 12; i++) {
  const d = await ev(h, () => ({ btns: [...document.querySelectorAll('button')].filter(b => b.offsetParent && !b.disabled).map(b => b.textContent.trim()).filter(Boolean), txt: document.body.innerText.replace(/\s+/g, ' ').slice(120, 1700) }));
  log('DEBRIEF', i, JSON.stringify(d.btns.slice(0, 8)), '||', d.txt); await shot(h, out, P + '30_debrief' + String(i).padStart(2, '0'));
  const ok = await ev(h, () => { const b = [...document.querySelectorAll('button')].filter(b => b.offsetParent && !b.disabled).find(b => /^(Straight to the debrief|Continue|Next|See|Finish|Done|Finish the debrief)/.test(b.textContent.trim())); if (b) { b.click(); return b.textContent.trim(); } return null; });
  if (!ok) break; await h.t(900);
}
log('end click', await clickText(h, /^End the episode/)); await h.t(2500);
log('END PANEL', await ev(h, () => document.body.innerText.replace(/\s+/g, ' ').slice(0, 900)));
await shot(h, out, P + '40_end_panel');
log("errs", h.errs.slice(0,3)); await h.browser.close();
