// ca19 train B live proof. node ca19-proofb.mjs <gid> <port> <outDir> <route: monday|now|ignore>
// Runs the whole kiosk (five-beat reveal, flip, defend, inbox), steps away, times Niamh's walk and Darren's restart
// ask, takes the route, then reads the debrief montage and Anjali's follow-up. Records /tts responses.
import fs from 'node:fs';
import { chromium } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules/playwright/index.mjs';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const [gid, port, out, route] = process.argv.slice(2);
const tag = route;
const choices = { restart_prompt: { monday: 'postpone_again', now: 'restart_now', ignore: 'restart_tonight' }[route], fake_update: 'close_check', enable_content: 'reply_ask', security_alert: 'allow_it', save_location: 'move_to_drive' };
const res = { gid, route, steps: [], errs: [], tts: [], timeline: [], barks: [], beats: [] };
const step = (name, pass, ev = {}) => { res.steps.push({ name, pass, ...ev }); console.log(name, pass === null ? 'INFO' : pass ? 'PASS' : 'FAIL', JSON.stringify(ev).slice(0, 700)); };
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
fs.mkdirSync(out, { recursive: true });
let browser, page;
const save = () => fs.writeFileSync(`${out}/${tag}_result.json`, JSON.stringify(res, null, 1));
const boot = async () => {
  browser = await chromium.launch({ headless: true, executablePath: EXEC });
  page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  page.on('pageerror', e => res.errs.push(String(e).slice(0, 300)));
  page.on('response', async r => {
    if (!/\/tts/.test(r.url()) || r.request().method() !== 'POST') return;
    let body = ''; try { body = (r.request().postData() || '').slice(0, 200); } catch (_) {}
    res.tts.push({ t: Date.now(), status: r.status(), ct: r.headers()['content-type'] || null, len: r.headers()['content-length'] || null, body });
  });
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
  await page.evaluate(() => { if (window.__barks) return; window.__barks = []; const bs = window.barkSystem, orig = bs.showBark.bind(bs); bs.showBark = (p) => { window.__barks.push({ t: Date.now(), npc: p?.npcId, text: (p?.message || p?.text || '').slice(0, 120), cont: !!p?.continuation }); return orig(p); }; }).catch(() => {});
};
const shot = async n => { try { await page.screenshot({ path: `${out}/${tag}_${n}.png` }); } catch (e) {} };
const which = () => page.evaluate(() => { const w = window.__test.minigame.which?.() ?? null; return w && typeof w === 'object' ? w.id : w; }).catch(() => null);
const tstate = () => page.evaluate(() => window.MinigameFramework?.currentMinigame?.getTestState?.() ?? null).catch(() => null);
const sbx = async () => (await tstate())?.sandbox ?? null;
const bodyText = () => page.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ')).catch(() => '');
const txt = sel => page.evaluate(s => [...document.querySelectorAll(s)].map(e => e.innerText.replace(/\n+/g, ' | ')).join(' || '), sel).catch(() => '');
const click = (s, t = 4000) => page.click(s, { timeout: t }).then(() => true, e => String(e).slice(0, 120));
const globals = () => page.evaluate(() => { const g = window.gameState?.globalVariables ?? {}; const o = {}; for (const [k, v] of Object.entries(g)) if (/^kit_ca19|^kit_(quiet|defend_done|caught|attack_done)/.test(k)) o[k] = v; return o; }).catch(() => ({}));
const npcPos = id => page.evaluate(i => { const s = Object.entries(window.rooms || {}).flatMap(([rid, r]) => (r.npcSprites || []).map(sp => [rid, sp])).find(([, sp]) => sp?.npcId === i); return s ? { x: Math.round(s[1].x), y: Math.round(s[1].y), room: s[0] } : null; }, id).catch(() => null);
const playerPos = () => page.evaluate(() => ({ x: Math.round(window.player?.x ?? 0), y: Math.round(window.player?.y ?? 0), room: window.currentPlayerRoom })).catch(() => null);
const barksNow = () => page.evaluate(() => (window.__barks || []).filter(b => !b.cont)).catch(() => []);
const dialogue = () => page.evaluate(() => window.__test.getState?.()?.dialogue ?? null).catch(() => null);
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
const closeAll = async () => { for (let i = 0; i < 6 && (await which()); i++) { await page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(900); } };
const openKiosk = async () => { await page.evaluate(() => window.__test.interact('training_kiosk')).catch(() => {}); await sleep(1500); };
const clickBtnRe = re => page.evaluate(r => { const b = [...document.querySelectorAll('button')].find(x => x.offsetParent !== null && !x.disabled && new RegExp(r, 'i').test(x.innerText.trim())); if (b) { b.click(); return b.innerText.trim(); } return null; }, re).catch(() => null);
const btns = () => page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.innerText.trim()).filter(Boolean)).catch(() => []);

const runBeats = async () => {
  for (let b = 0; b < 5; b++) {
    const s0 = await sbx();
    if (!s0) { step(`beat${b + 1}-open`, false, { which: await which() }); return; }
    const beatId = s0.beat; const pick = choices[beatId];
    await click(`.epr-sbx-radio[value="${pick}"]`); await sleep(400);
    await click('.epr-sbx-check'); await sleep(900);
    const s1 = await sbx();
    const rec = { beat: beatId, pick, phase: s1?.phase, mark: s1?.mark, better: s1?.better, chip: await txt('.epr-sbx-chip'), why: await txt('.epr-sbx-why'), betterLine: await txt('.epr-sbx-better'), tally: await txt('.epr-sbx-tally') };
    if (b === 0 || b === 4) await shot(`beat${b + 1}_checked`);
    const betterOk = s1?.mark === 'shut' ? (!s1?.better && !rec.betterLine) : (!!s1?.better && rec.betterLine.includes('Better:') && rec.betterLine.includes(s1.better));
    step(`reveal-beat${b + 1}-${beatId}`, s1?.phase === 'reveal' && !!rec.chip && !!rec.why && betterOk && (b < 4 ? !rec.tally : !!rec.tally), rec);
    res.beats.push(rec);
    await click('.epr-sbx-next'); await sleep(900);
  }
};
const toSandbox = async () => {
  for (let i = 0; i < 40; i++) {
    if (await page.$('.epr-sbx-radio')) return true;
    for (const s of ['.epr-start', '.epr-launch', '.aw-continue']) { if (await page.$(s)) { await page.click(s).catch(() => {}); await sleep(900); break; } }
    await sleep(600);
  }
  return !!(await page.$('.epr-sbx-radio'));
};

await boot();
await openKiosk();
if (!(await toSandbox())) { step('sandbox-reached', false, { btns: await btns() }); save(); await browser.close(); process.exit(0); }
await runBeats();
// Walk the remaining stages until the step-away panel.
const seenTri = new Set(); let last = ''; let atStep = false;
for (let i = 0; i < 160; i++) {
  const t = await bodyText(); const w = await which();
  if (/Check the two workstations/.test(t)) { atStep = true; break; }
  if (t.slice(0, 300) !== last) { last = t.slice(0, 300); if (/where they led/i.test(t)) { await shot('flip'); res.montageText = await page.evaluate(() => (document.querySelector('.epr-root, .epr-panel, [class*=epr]')?.innerText ?? document.body.innerText).replace(/\n+/g, ' | ')).catch(() => ''); await page.evaluate(() => { document.querySelectorAll('*').forEach(e => { if (e.scrollHeight > e.clientHeight + 40 && getComputedStyle(e).overflowY !== 'visible') e.scrollTop = e.scrollHeight; }); }).catch(() => {}); await sleep(400); await shot('flip_bottom'); } }
  if (w === 'inbox-triage') {
    if (await page.evaluate(() => { const b = document.querySelector('.tri-start'); return !!b && b.offsetParent !== null; })) { await click('.tri-start'); await sleep(1200); continue; }
    const ids = await page.evaluate(() => [...document.querySelectorAll('.mail-row')].map(r => r.dataset.id));
    const todo = ids.filter(id => !seenTri.has(id));
    if (todo.length) {
      const id = todo[0]; seenTri.add(id);
      await click(`.mail-row[data-id="${id}"]`); await sleep(700);
      if (await page.$('.tri-choice-option')) { await click('.tri-choice-option'); await sleep(800); }
      else {
        const FL = { e19_consent_unknown: ['app_consent_grab'], e19_ransom_note: ['ransomware_note'], e19_enable_content: ['macro_enable_content', 'senderTrust'], e19_disable_protection: ['disable_security_software', 'senderTrust'] };
        const genuine = id === 'e19_consent_quayholt_files' || id === 'e19_device_update';
await click(`.tri-verdict[data-verdict="${genuine ? 'trust' : 'report'}"]`); await sleep(700);
        if (genuine) await page.evaluate(() => document.querySelector('.tri-chip-none input')?.click()).catch(() => {});
        else for (const f of FL[id] || []) await page.evaluate(c => document.querySelector(`input[data-chip="${c}"]`)?.click(), f).catch(() => {});
        await sleep(300);
        
for (let k = 0; k < 3; k++) { if (!(await page.$('.tri-confirm'))) break; await click('.tri-confirm'); await sleep(800); } }
      await click('.tri-next', 1500); await sleep(600); continue;
    }
    await click('.tri-next', 1500); await sleep(800);
  }
  let did = null;
  for (const re of ['^carry on', '^see where they led', '^continue', '^start', '^launch', '^land', '^finish', '^done']) { did = await clickBtnRe(re); if (did) break; }
  for (const s of ['.epr-start', '.epr-launch', '.aw-continue', '.epr-pst-land']) { if (!did && await page.$(s)) { await page.click(s).catch(() => {}); did = s; } }
  await sleep(900);
}
step('step-away-panel-reached', atStep, { text: (await bodyText()).slice(-400) });
await shot('step_away_panel');
if (!atStep) { save(); await browser.close(); process.exit(0); }

// Step away. Timeline polls every 500 ms.
const g0 = await globals();
const tOut = Date.now();
const clickedAway = await clickBtnRe('^check the two workstations');
step('step-away-click', !!clickedAway, { clickedAway, g0 });
await sleep(1500);
await closeAll();
const mark = {};
const note = (k, v) => { if (!(k in mark)) { mark[k] = v ?? Date.now() - tOut; } };
let asked = false, handled = false, darrenTalk = null, shotWalk = 0;
const posN0 = await npcPos('kit_niamh_doherty'); const posD0 = await npcPos('kit_darren_price');
res.start = { niamh: posN0, darren: posD0, player: await playerPos() };
const talkDarren = async pick => {
  const mv = await page.evaluate(() => window.__test.moveToNear('kit_darren_price')).catch(e => String(e).slice(0, 100));
  const it = await page.evaluate(() => window.__test.interact('kit_darren_price')).catch(e => String(e).slice(0, 100));
  await sleep(1200);
  const lines = [];
  for (let k = 0; k < 30; k++) {
    const d = await dialogue();
    if (!d) break;
    if (d.text && lines[lines.length - 1]?.text !== String(d.text).slice(0, 300)) { lines.push({ speaker: d.speaker ?? null, text: String(d.text).slice(0, 300) }); }
    if (d.awaitingChoice) {
      const opts = (d.choices || []).map(c => String(c.text ?? c.label ?? c));
      lines.push({ options: opts });
      await shot('darren_choices');
      const re = pick;
      const idx = opts.findIndex(o => new RegExp(re, 'i').test(o));
      if (idx < 0) { lines.push({ err: 'no option matched ' + re }); break; }
      const label = opts[idx].replace(/^\d+\.\s*/, '');
      await page.evaluate(p => window.__test.minigame.choose(p), '^' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 30)).catch(() => {});
      lines.push({ choice: label });
      await sleep(900);
    } else {
      await page.evaluate(() => window.__test.waitForDialogue?.({ timeoutMs: 4000 })).catch(() => {});
      await page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {});
      await sleep(600);
    }
    if (k === 2) await shot('darren_reply');
  }
  await sleep(1500);
  await closeAll();
  return { mv: typeof mv === 'object' ? mv?.ok : mv, it: typeof it === 'object' ? it?.ok : it, lines };
};
const routePick = { monday: "Monday's fine", now: 'restart it now' }[route] ?? null;
let prevNiamh = posN0;
for (let i = 0; i < 480; i++) {   // up to ~240 s
  const g = await globals();
  const pn = await npcPos('kit_niamh_doherty');
  res.timeline.push({ ms: Date.now() - tOut, g: { out: g.kit_ca19_out, there: g.kit_ca19_there, asked: g.kit_ca19_asked, choice: g.kit_ca19_restart_choice, done: g.kit_ca19_done }, niamh: pn });
  if (g.kit_ca19_out) note('out');
  if (g.kit_ca19_there) note('there');
  if (g.kit_ca19_asked) note('asked');
  if (g.kit_ca19_restart_choice) note('choice:' + g.kit_ca19_restart_choice);
  if (g.kit_ca19_done) note('done');
  const bk = await barksNow();
  for (const b of bk) { if (!res.barks.find(x => x.t === b.t && x.npc === b.npc)) { res.barks.push({ ...b, ms: b.t - tOut }); if (b.npc === 'kit_niamh_doherty') note('niamh_bark', b.t - tOut); if (b.npc === 'kit_darren_price') note('darren_bark', b.t - tOut); } }
  if (pn && shotWalk < 3 && (i === 2 || i === 10 || i === 24)) { shotWalk++; await shot(`walk_${i}`); }
  if (g.kit_ca19_asked && !asked) { asked = true; await sleep(1500); await shot('ask_cue'); }
  if (asked && routePick && !handled) {
    handled = true;
    darrenTalk = await talkDarren(routePick);
    res.darrenTalk = darrenTalk;
    note('player_talked');
  }
  if (g.kit_ca19_done) break;
  await sleep(500);
}
res.mark = mark;
step('timing-marks', null, mark);
step('niamh-bark-before-darren-bark', mark.niamh_bark != null && (mark.darren_bark == null || mark.niamh_bark < mark.darren_bark), { niamh: mark.niamh_bark, darren: mark.darren_bark });
const gEnd = await globals();
step('restart-choice-resolved', route === 'ignore' ? gEnd.kit_ca19_restart_choice === 'silent' : gEnd.kit_ca19_restart_choice === route, { gEnd });
await sleep(5000); res.barksAfter = await barksNow(); await shot('after_done_bark'); await shot('after_done');
step('anjali-restart-bark', res.barksAfter.some(b => b.npc === 'anjali_rao' && /still waiting on his restart/.test(b.text)), { barks: res.barksAfter.map(b => [b.npc, b.text.slice(0, 80)]) });
// Debrief auto-open (resumeOnDone).
let auto = false;
for (let i = 0; i < 40 && !auto; i++) { if ((await which()) === 'episode-runner') auto = true; else await sleep(1000); }
step('debrief-auto-open-n/a-no-resumeOnDone', null, { auto, which: await which() });
if (!auto) { await page.evaluate(() => window.__test.moveToNear('training_kiosk')).catch(() => {}); await sleep(800); await openKiosk(); await sleep(1500); }
const panels = [];
for (let i = 0; i < 60; i++) {
  const t = await bodyText();
  if (/Your afternoon:|Where they led|montage|restart/i.test(t) && !panels.includes(t.slice(0, 3000))) { panels.push(t.slice(0, 3000)); await shot(`debrief_${panels.length}`); }
  if (/Darren's restart/.test(t) && !res.restartShot) { res.restartShot = true; await page.evaluate(() => { const el = [...document.querySelectorAll('*')].filter(e => e.children.length < 4 && /Darren's restart/.test(e.innerText || '')).pop(); el?.scrollIntoView({ block: 'center' }); }); await sleep(400); await shot('debrief_restart_panel'); }
  if (/The inbox is sorted/.test(t) && !res.headlineShot) { res.headlineShot = true; await shot('headline'); }
  if (/Episode finished/.test(t)) { await shot('debrief_end'); break; }
  const hit = await clickBtnRe('^(continue|carry on|next|finish|done|got it|go on|straight to the debrief)');
  if (!hit) await clickBtnRe('^close$');
  await sleep(900);
}
res.debriefPanels = panels;
const montage = panels.join(' ## ').match(/[^|]*(restart|restarted|hole|Monday|tonight)[^|]*/gi) || [];
step('debrief-montage', panels.length > 0, { montageLines: montage.slice(0, 8) });
await closeAll();
// Close the "episode done" popup if it blocks.
for (let i = 0; i < 6; i++) { const hit = await page.locator('#success-screen-close:visible').first().click({ timeout: 800 }).then(() => true, () => false); if (hit) { await sleep(1200); break; } await sleep(300); }
// Anjali follow-up.
const talkAnjali = async () => {
  const mv = await page.evaluate(() => window.__test.moveToNear('anjali_rao')).catch(e => String(e).slice(0, 100));
  const it = await page.evaluate(() => window.__test.interact('anjali_rao')).catch(e => String(e).slice(0, 100));
  await sleep(1200);
  const lines = [];
  for (let k = 0; k < 30; k++) {
    const d = await dialogue();
    if (!d) break;
    if (d.text && lines[lines.length - 1]?.text !== String(d.text).slice(0, 400)) { lines.push({ speaker: d.speaker ?? null, text: String(d.text).slice(0, 400) }); await shot(`anjali_line${lines.length}`); }
    if (d.awaitingChoice) {
      const opts = (d.choices || []).map(c => String(c.text ?? c.label ?? c));
      const idx = opts.findIndex(o => /Thanks/i.test(o));
      const label = (opts[idx >= 0 ? idx : 0]).replace(/^\d+\.\s*/, '');
      lines.push({ choice: label });
      await page.evaluate(p => window.__test.minigame.choose(p), '^' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 30)).catch(() => {});
      await sleep(900);
    } else {
      await page.evaluate(() => window.__test.waitForDialogue?.({ timeoutMs: 4000 })).catch(() => {});
      await page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {});
      await sleep(600);
    }
  }
  await closeAll();
  return { mv: typeof mv === 'object' ? mv?.ok : mv, it: typeof it === 'object' ? it?.ok : it, lines };
};
res.anjali = await talkAnjali();
const anjalText = res.anjali.lines.map(l => l.text || '').join(' ');
const wantA = route === 'ignore' || route === 'monday' ? /still waiting on his restart/ : /restart sorted today/;
step('anjali-followup', wantA.test(anjalText), { lines: res.anjali.lines });
// Niamh's line
const niamhLines = [];
await page.evaluate(() => window.__test.moveToNear('kit_niamh_doherty')).catch(() => {});
await page.evaluate(() => window.__test.interact('kit_niamh_doherty')).catch(() => {});
await sleep(1200);
for (let k = 0; k < 20; k++) { const d = await dialogue(); if (!d) break; if (d.text) { niamhLines.push(String(d.text).slice(0, 300)); if (/Good catch/.test(d.text)) await shot('niamh_line'); } if (d.awaitingChoice) { const o = (d.choices || []).map(c => String(c.text ?? c.label ?? c)); niamhLines.push({ options: o }); const lab = o[0].replace(/^\d+\.\s*/, ''); await page.evaluate(p => window.__test.minigame.choose(p), '^' + lab.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 30)).catch(() => {}); await sleep(900); } else { await page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {}); await sleep(600); } }
await closeAll();
res.niamhLines = niamhLines;
step('niamh-line', niamhLines.some(l => /Good catch/.test(String(l))), { niamhLines });
// Darren's later line.
res.darrenAfter = await talkDarren('^$no-choices');
step('darren-after', null, { lines: res.darrenAfter.lines.filter(l => l.text).map(l => l.text) });
res.ttsSummary = { n: res.tts.length, statuses: [...new Set(res.tts.map(t => t.status))] };
step('tts-no-403', res.tts.every(t => t.status === 200), res.ttsSummary);
step('page-errors', res.errs.length === 0, { errs: res.errs.slice(0, 5) });
save();
await browser.close();
