// Live proof of ca17's wiring on the REAL path (bootstrap, server sync, reload at each step).
//   game: tools/playtest/new-game.sh ca17_acceptable_use_defend (a fresh game per path; no DB rows are added)
//   node ca17-wiring-proof.mjs <landed|leave|x> <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [path, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { path, gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 700)); };
const txt = () => L.page.evaluate(() => (document.querySelector('.minigame-container, .minigame-overlay, #minigame-container')?.innerText || document.body.innerText).replace(/\n+/g, ' | ').slice(0, 900));
const btns = () => L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim()).filter(Boolean).slice(0, 30));
const state = async () => ({ landed: await L.page.evaluate(() => window.gameState?.globalVariables?.e17_landed), epState: await L.page.evaluate(() => { const s = window.MinigameFramework?.currentMinigame?.getTestState?.(); return s?.episode?.stage ?? null; }), btns: await btns() });
const press = async (re) => { const ok = await L.page.evaluate((s) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && new RegExp(s, 'i').test(b.innerText)); if (!b) return false; b.click(); return true; }, re); await sleep(900); return ok; };
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(700); };
const open = async () => { const r = await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const reload = async (tag) => { await sleep(2500); await L.browser.close(); L = await launch(gid, port, out); await open(); step('reload-' + tag, await state()); };
const shot = (n) => L.shot(`ca17_${path}_${n}`);
await open();
step('opened', await state()); await shot('00_brief');
await click('.epr-start');
step('play-panel', { text: await txt(), ...(await state()) }); await shot('01_play_panel');
await click('.epr-launch');
step('scene-open', await state()); await shot('02_desk');
if (path === 'x') {
  await L.page.evaluate(() => window.MinigameFramework.currentMinigame.requestClose()); await sleep(900);
  step('after-x', await state()); await reload('after-x');
} else if (path === 'leave') {
  await click('.shd-leave'); step('summary-leave', { text: await txt() }); await shot('03_summary_leave');
  await click('.shd-finish'); await sleep(1500);
} else {
  for (const id of ['conv', 'shield', 'customers']) await click(`[data-item-id="${id}"]`);
  await shot('03_looked');
  await click('.shd-send'); step('summary-landed', { text: await txt() }); await shot('03_summary_landed');
  await click('.shd-finish'); await sleep(1500);
}
if (path !== 'x') {
  step('flip', { text: await txt(), ...(await state()) }); await shot('04_flip');
  await reload('flip');
  step('flip-after-reload', { text: await txt() }); await shot('05_flip_after_reload');
}

if (path !== 'x') {
  await press('^Continue'); step('defend-launch', { text: await txt(), ...(await state()) }); await shot('06_defend_launch');
  // The shared-desk week (defend.practice), driven as in ca17-week-proof.mjs
  await click('.epr-launch');
  const wk = () => L.page.evaluate(() => { const m = window.MinigameFramework?.currentMinigame; const s = m?.getTestState?.(); return { open: !!m, scene: m?._sceneType ?? null, week: s?.sharedDeskWeek ?? null, carry: !!document.querySelector('.shd-carry') }; });
  step('week-open', await wk()); await shot('06b_week_open');
  const setAll = async (pick) => {
    const ids = await L.page.evaluate(() => [...document.querySelectorAll('.shd-tile')].map(t => t.dataset.callId));
    for (let i = 0; i < ids.length; i++) { await click(`.shd-tile[data-call-id="${ids[i]}"]`); await L.page.evaluate((k) => document.querySelectorAll('.shd-opt')[k]?.click(), pick(i)); await sleep(400); }
  };
  for (let run = 1; run <= 4; run++) {
    await setAll((i) => (run === 1 ? 0 : 1));
    await click('.shd-run'); step('week-run' + run, await wk()); await shot('06c_week_run' + run);
    if ((await wk()).carry) break;
  }
  await click('.shd-carry'); await sleep(1500);
  step('after-carry', { text: await txt(), ...(await state()) }); await shot('06d_after_carry');
  await press('Open the cards'); step('drill-intro', { text: await txt() }); await shot('07_drill_intro');
  await press('Start sorting');
  const bank = JSON.parse(process.env.BANK || '{}'); const seen = [];
  for (let i = 0; i < 9; i++) {
    const sit = await L.page.evaluate(() => document.querySelector('.sd-situation')?.textContent || null);
    if (!sit) break;
    const ans = bank[sit] || 'ask'; seen.push([sit, ans]);
    // S07 is the grey card: choose Ask first once to show the safe-choice feedback; otherwise answer wrongly once to show the wrong string
    const pick = (i === 0 && ans !== 'ask') ? (ans === 'allowed' ? 'Not allowed' : 'Allowed') : ({ allowed: 'Allowed', not_allowed: 'Not allowed', ask: 'Ask first' })[ans];
    await L.page.evaluate((w) => { const b = [...document.querySelectorAll('.sd-bins button')].find(b => b.innerText.includes(w)); b?.click(); }, pick); await sleep(600);
    if (i < 2) { step('card' + i, { sit, pick, fb: await L.page.evaluate(() => document.querySelector('.sd-feedback')?.innerText || null) }); await shot('08_card' + i); }
    await press('Next card|See where they went');
  }
  step('drill-summary', { seen, text: await txt() }); await shot('09_drill_summary');
  await press('See where they went|Continue|Done|Close');
  step('after-drill', { text: await txt(), ...(await state()) }); await shot('10_after_drill');
}

if (path !== 'x') {
  await press('^Open the inbox'); step('inbox-launch', { btns: await btns() }); await press('^Start$'); await sleep(2500); step('inbox-after-open', { btns: await btns(), text: await txt() }); await shot('10b_inbox_open');
  const rows = await L.page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => (e.innerText || '').replace(/\s+/g, ' ').slice(0, 70)));
  step('inbox-rows', { rows }); await shot('11_inbox_list');
  const bad = /Roomcall|install R|Quick favour|Watch my inbox|Convert any file/i;
  // answer every row: report the rule-breakers, trust the genuine notices; confirm, then a chip step if offered
  for (let i = 0; i < rows.length; i++) {
    const subj = rows[i].replace(/^(Unread)?\s*/i, '');
    const isBad = bad.test(rows[i]);
    const opened = await L.page.evaluate((idx) => { const r = [...document.querySelectorAll('.mail-row')].filter(e => e.offsetParent)[idx]; r?.click(); return !!r; }, i); await sleep(700);
    if (i === 0) { step('mail-open', { btns: await btns() }); await shot('12_mail_open'); }
    await press(isBad ? '^Report|^Raise|Tell the service' : '^Trust|^Fine|^Keep|^Reply|^Leave');
    if (i === 0) await shot('13_verdict_pending');
    await press('^Confirm');
    if (i === 0) { step('after-confirm', { btns: await btns(), text: await txt() }); await shot('14_after_confirm'); }
    await press('^Confirm');
    await shot('15_card_' + i);
    const fb = await L.page.evaluate(() => document.body.innerText.match(/(Points on this message[^\n]*|No points on this one[^\n]*)/)?.[0] || null);
    step('mail' + i, { subj: rows[i], isBad, fb });
  }
  step('inbox-done', { btns: await btns(), text: await txt() }); await shot('16_inbox_done');
}

if (path !== 'x') {
  await press('See result'); await sleep(2500); step('result', { btns: await btns(), text: await txt() }); await shot('17_result');
  const cs = await L.page.evaluate(() => [...document.querySelectorAll('*')].filter(e => e.offsetParent && e.children.length === 0 && /Points on this|No points on this|of 100/.test(e.textContent)).map(e => e.textContent.trim()).slice(0, 8));
  step('result-card-scores', { cs });
  for (let i = 0; i < 4; i++) {
    const b = await btns();
    const next = b.find(x => /^(Continue|Next|Finish|Debrief|Done|Close the|See the debrief|Back to)/i.test(x));
    if (!next) break;
    await press('^' + next.split('\n')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    step('after-' + next.split('\n')[0], { btns: await btns(), text: await txt() }); await shot('18_after_' + i);
  }
  // Nilesh after Finish. His offer lines read episode_..._defend_complete, which only the whole kiosk sets (the play-stage Finish is not enough).
  const nd = () => L.page.evaluate(() => { const d = window.__test.getState?.()?.dialogue ?? null; return d ? { speaker: d.speaker ?? null, text: String(d.text ?? d.currentText ?? '').slice(0, 260), choices: (d.choices ?? []).map(c => c.text ?? c.label ?? String(c)) } : null; }).catch(() => null);
  const nGlobals = () => L.page.evaluate(() => { const g = window.gameState?.globalVariables ?? {}; return { landed: g.e17_landed ?? 'absent', complete: g.episode_e17_acceptable_use_defend_defend_complete ?? 'absent', asked: g.asked_one ?? 'absent' }; }).catch(() => null);
  async function talkNilesh(tag, pick) {
    const r = await L.page.evaluate(() => window.__test.interact('nilesh_solanki')); await sleep(1500);
    step(tag + '-open', { ok: r?.ok ?? null, reason: r?.reason ?? null, globals: await nGlobals() });
    const lines = [];
    for (let i = 0; i < 14; i++) {
      await L.page.evaluate(() => window.__test.waitForDialogue({ timeoutMs: 5000 })).catch(() => {});
      const d = await nd(); if (!d) break;
      lines.push({ speaker: d.speaker, text: d.text, choices: d.choices });
      if (d.choices?.length) {
        const t = pick(d.choices); if (!t) break;
        const cr = await L.page.evaluate((x) => window.__test.minigame.clickText(x), t).catch(() => null);
        step(tag + '-picked', { t, r: JSON.stringify(cr).slice(0, 80) });
      } else await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {});
      await sleep(700);
    }
    step(tag + '-lines', { lines, globals: await nGlobals() }); await shot('20_' + tag);
  }
  await L.page.evaluate(() => window.MinigameFramework?.currentMinigame?.requestClose?.()); await sleep(900);
  step('nilesh-pre', { text: await txt(), globals: await nGlobals() });
  await talkNilesh('talk1', (ch) => ch.find(c => /football/i.test(c)) ?? ch.find(c => /^thanks/i.test(c)) ?? null); // offer line, then one question
  await talkNilesh('talk2', (ch) => ch.find(c => /^thanks/i.test(c)) ?? null); // re-talk: expect only the close line, no question choice

  // Diagnostic reload: no launch() wait (it timed out before). Reload the current page, poll for the game's ready globals, record what shows.
  const errsBefore = L.errs.length, logBefore = L.log.length;
  const pre = { url: L.page.url(), text: (await txt()).slice(0, 400) };
  step('pre-reload-debrief', pre); await shot('19_before_reload');
  await L.page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch((e) => step('reload-error', { e: String(e).slice(0, 200) }));
  const t0 = Date.now(); let ready = null;
  while (Date.now() - t0 < 120000) {
    ready = await L.page.evaluate(() => ({ gameScenario: !!window.gameScenario, rooms: !!window.rooms, test: !!window.__test, player: !!window.player?.body })).catch(() => null);
    if (ready?.gameScenario && ready?.rooms && ready?.test && ready?.player) break;
    await sleep(1000);
  }
  const snap = await L.page.evaluate(() => {
    const vis = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && e.children.length === 0 && (e.innerText || '').trim()).map(e => (e.innerText || '').trim()).slice(0, 25);
    const overlays = [...document.querySelectorAll('[class*="credit"],[class*="ending"],[class*="overlay"],[id*="credit"],[id*="ending"],[id*="overlay"]')].filter(e => e.offsetParent).map(e => `${e.tagName}#${e.id}.${String(e.className).slice(0, 80)}`).slice(0, 12);
    return { href: location.href, title: document.title, bodyText: document.body.innerText.replace(/\n+/g, ' | ').slice(0, 600), visibleLeaves: vis, overlays, gs: window.gameState?.globalVariables?.episode_e17_acceptable_use_defend_defend_complete ?? null };
  }).catch((e) => ({ evalError: String(e).slice(0, 200) }));
  step('reload-debrief-diag', { waitedMs: Date.now() - t0, ready, ...snap, newErrs: L.errs.slice(errsBefore), newLog: L.log.slice(logBefore).filter(x => /error|warn|fail|fetch|500|404/i.test(x)).slice(0, 20) });
  await shot('19_reload_debrief');
  // The plain reload shows the Resume dialog (the game rewrote the URL and dropped skip_resume). Reopen with skip_resume=1 as launch() does, then talk.
  const base = L.page.url().split('?')[0];
  await L.page.goto(base + '?skip_resume=1', { waitUntil: 'domcontentloaded', timeout: 120000 }).catch((e) => step('goto-error', { e: String(e).slice(0, 150) }));
  for (let t = 0; t < 120; t++) {
    const shown = await L.page.evaluate(() => { const p = document.querySelector('.title-screen-prompt'); return !!p && getComputedStyle(p).visibility !== 'hidden'; }).catch(() => false);
    if (shown) { await L.page.keyboard.press('Space'); await sleep(1500); break; }
    await sleep(500);
  }
  const ready2 = await L.page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body, null, { timeout: 120000 }).then(() => true).catch(() => false);
  step('ready-after-skip-resume', { ready2, href: L.page.url() });
  for (let i = 0; i < 6; i++) { const s = await L.page.evaluate(() => window.__test.getState?.() ?? null).catch(() => null); if (s?.blockingUi) await L.page.evaluate(b => window.__test.dismissBlocking?.(b), s.blockingUi).catch(() => {}); await sleep(500); }
  await shot('21_after_skip_resume');
  if (ready2) { await sleep(1500); await talkNilesh('talk3-reload', (ch) => ch.find(c => /^thanks/i.test(c)) ?? null); } // asked_one should hold: no question choice
  else step('talk3-skipped', { reason: 'page not ready after reload' });
}
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
L.save(`ca17_${path}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
