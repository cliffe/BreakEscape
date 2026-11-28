// Live proof (CA0 ca16 twin lever): Look up -> Niamh asks -> lend/desk/silent -> debrief -> Anjali; reload while held; X; Carry on. Also runs on the FULL game (FULL=1: X on the step-away panel).
//   ROUTE=lend|desk|silent|reload|x|carry node ca16-twin-lever-proof.mjs <gid> <port> <outDir>
// Twin: concern form if it opens -> triage (Reuben = Trust) -> defend -> Anjali (e).
// Every step records what happened and the run carries on. Errors and state go in the result JSON.
import fs from 'node:fs';
import { sleep } from './_pl.mjs';
import { chromium } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules/playwright/index.mjs';

const [twinGid, port, out] = process.argv.slice(2);
const res = { steps: [], errs: [], dumps: {} };
const step = (name, pass, ev = {}) => {
  res.steps.push({ name, pass, ...ev });
  console.log(name, pass === null ? 'INFO' : pass ? 'PASS' : 'FAIL', JSON.stringify(ev).slice(0, 700));
};
const scrub = s => (typeof s === 'string' ? s : JSON.stringify(s) ?? String(s)).slice(0, 500);

let L = null;
let curGid = null;
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
// Own boot (the shared launcher gives up after 90 s and never presses a key). The title screen waits for
// Space and the game takes about 100 s to reach ready on this server, so wait up to ~6 min and press Space
// every 12 s until the scene is ready. Then the same dismissals as the shared launcher, 20 fps throttle.
const boot = async gid => {
  curGid = gid;
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: EXEC });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', e => res.errs.push(String(e).slice(0, 300)));
  await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  const t0 = Date.now();
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    await sleep(3000);
    if (i % 4 === 3) await page.keyboard.press('Space').catch(() => {});
    ready = await page.evaluate(() => !!(window.gameScenario && window.rooms && window.__test && window.player?.body)).catch(() => false);
  }
  if (!ready) throw new Error(`game ${gid} not ready after ${Math.round((Date.now() - t0) / 1000)} s`);
  res.steps.push({ name: `boot-ready-${gid}`, pass: true, secs: Math.round((Date.now() - t0) / 1000) });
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
  L = { browser, page, out, shot: async n => { const f = `${out}/${n}.png`; await page.screenshot({ path: f }); return f; } };
};
const shot = n => L.shot(n).catch(() => null);
const bodyHas = s => L.page.evaluate(t => document.body.innerText.includes(t), s).catch(() => false);
const bodyText = () => L.page.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ')).catch(() => '');
const which = () => L.page.evaluate(() => window.__test.minigame.which?.() ?? null).catch(() => null);
const wid = async () => { const w = await which(); return w && typeof w === 'object' ? w.id : (w ?? null); };
const tstate = () => L.page.evaluate(() => window.MinigameFramework?.currentMinigame?.getTestState?.() ?? null).catch(() => null);
const globalsSnap = () => L.page.evaluate(() => JSON.parse(JSON.stringify(window.gameState?.globalVariables ?? {}))).catch(() => ({}));
const dialogue = () => L.page.evaluate(() => window.__test.getState?.()?.dialogue ?? null).catch(() => null);
const clickText = t => L.page.evaluate(x => window.__test.minigame.clickText(x), t).catch(e => ({ ok: false, error: String(e).slice(0, 200) }));
const sleepMs = ms => sleep(ms);

const openKiosk = async () => {
  const r = await L.page.evaluate(() => window.__test.interact('training_kiosk')).catch(e => ({ ok: false, error: String(e) }));
  await sleep(1500);
  return r;
};

// Clear whatever minigame is open (used before walking about, and before a reload check).
const closeAll = async () => {
  for (let i = 0; i < 6 && (await which()); i++) {
    await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {});
    await sleep(900);
  }
};

// Close the Mission Brief notebook that reappears after every reload (intended engine behaviour).
const closeBrief = async () => {
  for (let i = 0; i < 6; i++) {
    const w = await wid();
    const st = await L.page.evaluate(() => window.__test.getState?.() ?? null).catch(() => null);
    if (!w && !st?.blockingUi) return true;
    if (w === 'notes' || (w && /note/i.test(String(w)))) {
      const cont = await L.page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.offsetParent !== null && /^continue$/i.test(x.innerText.trim())); if (b) { b.click(); return true; } return false; }).catch(() => false);
      if (!cont) await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {});
    } else if (st?.blockingUi) {
      await L.page.evaluate(b => window.__test.dismissBlockingUi(null), st.blockingUi).catch(() => {});
    } else {
      await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {});
    }
    await sleep(900);
  }
  return !(await wid());
};
const stripCard = () => L.page.evaluate(() => document.body.innerText).catch(() => '');
// Inbox triage: press Start on the brief tab (messages exist only after that), return the brief text and the messages.
const triStart = async () => {
  const briefText = await L.page.evaluate(() => document.querySelector('.tri-brief')?.innerText.replace(/\n+/g, ' | ') ?? '').catch(() => '');
  const started = await clickSel('.tri-start');
  await sleep(1200);
  const msgs = (((await tstate())?.triage?.messages) ?? []).map(m => ({ id: m.id, kind: m.kind ?? null, subject: m.subject ?? null, who: m.who ?? null }));
  return { briefText, started, msgs };
};
const triSelect = async m => {
  await clickText(m.subject || m.who || m.id); await sleep(700);
  return (await tstate())?.triage?.selectedId === m.id;
};
const triConfirm = async () => {
  for (let i = 0; i < 3; i++) {
    const open = (await tstate())?.triage?.sheet?.open;
    if (!open) return true;
    await clickSel('.tri-confirm'); await sleep(800);
  }
  return !(await tstate())?.triage?.sheet?.open;
};
// Give one message a verdict ('trust' | 'report' | 'delete'); choice cards take their first option.
const triVerdict = async (m, verdict) => {
  const sel = await triSelect(m);
  if (await L.page.$('.tri-choice-option')) { await clickSel('.tri-choice-option'); await sleep(800); return { sel, how: 'choice' }; }
  const r = await clickSel(`.tri-verdict[data-verdict="${verdict}"]`);
  await sleep(700);
  const conf = await triConfirm();
  return { sel, click: r, confirmed: conf, answered: ((await tstate())?.triage?.messages ?? []).find(x => x.id === m.id)?.verdict ?? null };
};
// The "Before the debrief" gate (Look up / Carry on): Carry on continues straight into the debrief.
const carryOn = async () => {
  for (let i = 0; i < 20; i++) {
    const hit = await L.page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.offsetParent !== null && /^carry on$/i.test(x.innerText.trim())); if (b) { b.click(); return true; } return false; }).catch(() => false);
    if (hit) { await sleep(1200); return true; }
    await sleep(700);
  }
  return false;
};
// The "episode done" popup (Return to missions / Close) shows once the debrief is finished; Close it so the room is playable.
const closeEnd = async () => {
  const blocked = () => L.page.evaluate(() => window.__test.getState?.()?.blockingUi ?? null).catch(() => null);
  for (let i = 0; i < 12; i++) {
    const hit = await L.page.locator('#success-screen-close:visible').first().click({ timeout: 800 }).then(() => true, () => false);
    if (hit) { await sleep(1200); const b = await blocked(); res.steps.push({ name: 'close-end', pass: !b, blockingUi: b ? { id: b.id, text: String(b.text).slice(0, 80) } : null }); return !b; }
    await sleep(400);
  }
  return false;
};
const triNext = async () => { await clickSel('.tri-next', 1500); await sleep(600); };

// Relaunch and keep the same game; the world comes back without any minigame open.
const reload = async tag => {
  await sleep(2500);
  const t0 = Date.now();
  await L.page.reload({ waitUntil: 'domcontentloaded', timeout: 180000 });
  for (let i = 0; i < 120; i++) { await sleep(3000); if (i % 4 === 3) await L.page.keyboard.press('Space').catch(() => {}); if (await L.page.evaluate(() => !!(window.gameScenario && window.rooms && window.__test && window.player?.body)).catch(() => false)) break; }
  await sleep(2500);
  await L.page.evaluate(f => window.__test.throttleFps(f), 20).catch(() => {});
  // The "Resume session?" prompt sits over the world after a reload: take Resume (never Start over).
  let resumed = false;
  for (let i = 0; i < 12; i++) {
    if ((await wid()) !== 'title-screen') { resumed = i > 0 || null; break; }
    await L.page.mouse.click(433, 322).catch(() => {});   // Resume button (never Start over)
    resumed = true; await sleep(2500);
  }
  await sleep(2500);
  await hook();
  const closed = await closeBrief();
  step(`reload-${tag}`, null, { resumed, secs: Math.round((Date.now() - t0) / 1000), briefClosed: closed, which: await wid() });
};

// Click the runner's own buttons (sandbox choices, start, launch, continue, land) until `until()` holds.
const advance = async (until, max = 80) => {
  for (let i = 0; i < max; i++) {
    if (await until()) return true;
    const sbx = await L.page.$('.epr-sbx-confirm');
    if (sbx) {
      await L.page.click('.epr-sbx-option-label').catch(() => {});
      await sleep(300);
      await L.page.click('.epr-sbx-confirm').catch(() => {});
      await sleep(900);
      continue;
    }
    let clicked = false;
    for (const s of ['.epr-start', '.epr-launch', '.aw-continue', '.epr-pst-land']) {
      if (await L.page.$(s)) { await L.page.click(s).catch(() => {}); await sleep(900); clicked = true; break; }
    }
    if (!clicked) await sleep(700);
  }
  return await until();
};

// Board driver: the reply-board play scene. Picks a row, then an ask, submits, and follows each
// prompt through (send, see, next, finish). Returns the actions taken, so the report shows what was driven.
const driveBoard = async (max = 80) => {
  const acts = [];
  const pickedRows = new Set();
  const pickedAsks = new Set();
  const enabled = s => L.page.evaluate(sel => { const e = document.querySelector(sel); return !!e && e.offsetParent !== null && !e.disabled; }, s).catch(() => false);
  for (let i = 0; i < max; i++) {
    if ((await wid()) !== 'reply-board') return { ended: true, acts };
    if (await enabled('.rb-finish')) { await L.page.click('.rb-finish'); acts.push('finish'); await sleep(1500); continue; }
    if (await enabled('.rb-see')) { await L.page.click('.rb-see'); acts.push('see'); await sleep(700); continue; }
    if (await enabled('.rb-next')) { await L.page.click('.rb-next'); acts.push('next'); await sleep(700); continue; }
    if (await enabled('.rb-submit')) { await L.page.click('.rb-submit'); acts.push('submit'); await sleep(900); continue; }
    if (await enabled('.rb-send')) { await L.page.click('.rb-send'); acts.push('send'); await sleep(700); continue; }
    const row = await L.page.evaluate(skip => {
      const vis = e => e.offsetParent !== null;
      const r = [...document.querySelectorAll('.rb-option')].find(e => vis(e) && !skip.includes(e.dataset.slot));
      if (r) { r.click(); return r.dataset.slot; }
      return null;
    }, [...pickedRows]);
    if (row) { pickedRows.add(row); acts.push(`row:${row}`); await sleep(400); }
    const ask = await L.page.evaluate(skip => {
      const vis = e => e.offsetParent !== null;
      const a = [...document.querySelectorAll('.rb-ask')].find(e => vis(e) && !skip.includes(e.dataset.ask));
      if (a) { a.click(); return a.dataset.ask; }
      return null;
    }, [...pickedAsks]);
    if (ask) { pickedAsks.add(ask); acts.push(`ask:${ask}`); await sleep(400); }
    if (!row && !ask) { await sleep(800); acts.push('wait'); }
  }
  return { ended: false, acts };
};

// Talk to an NPC: walk over, open the conversation, take the first non-exit choice up to 8 times, then the exit.
const talk = async (npc, tag) => {
  const mv = await L.page.evaluate(id => window.__test.moveToNear(id), npc).catch(e => ({ ok: false, error: String(e).slice(0, 200) }));
  const it = await L.page.evaluate(id => window.__test.interact(id), npc).catch(e => ({ ok: false, error: String(e).slice(0, 200) }));
  await sleep(1200);
  const lines = [];
  let picks = 0;
  for (let k = 0; k < 60; k++) {
    const d = await dialogue();
    if (!d) break;
    if (d.text && lines[lines.length - 1]?.text !== String(d.text).slice(0, 400)) { lines.push({ speaker: d.speaker ?? null, text: String(d.text).slice(0, 400) }); if (npc === 'anjali_rao') await shot(`${tag}_line${lines.length}`); }
    if (d.awaitingChoice) {
      const opts = (d.choices || []).map(c => String(c.text ?? c.label ?? c));
      const exit = opts.findIndex(o => /^\d*\.?\s*Thanks/i.test(o));
      const other = opts.findIndex((o, idx) => idx !== exit);
      const pickIdx = (picks >= 8 || other < 0) ? exit : other;
      if (pickIdx < 0) break;
      const label = opts[pickIdx].replace(/^\d+\.\s*/, '').slice(0, 40);
      lines.push({ choice: label });
      await L.page.evaluate(p => window.__test.minigame.choose(p), '^' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 30)).catch(() => {});
      picks++;
      await sleep(700);
    } else {
      await L.page.evaluate(() => window.__test.waitForDialogue?.({ timeoutMs: 4000 })).catch(() => {});
      await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {});
      await sleep(500);
    }
  }
  await closeAll();
  return { moveTo: mv?.ok ?? null, moveReason: mv?.reason ?? mv?.error ?? null, interact: it?.ok ?? null, interactReason: it?.reason ?? null, lines };
};


// ── r2 additions: concern form, triage, debrief, post-defend Anjali, twin ──
const quoteCheck = s => ({ straight: (s.match(/['"]/g) || []).length, curly: (s.match(/[‘’“”]/g) || []).length, straightSamples: (s.match(/.{0,25}['"].{0,25}/g) || []).slice(0, 4) });
const cfText = () => L.page.evaluate(() => ({
  feedback: [...document.querySelectorAll('.cf-feedback-line')].map(e => e.innerText.trim()),
  stage: (document.querySelector('.cf-root')?.innerText ?? '').replace(/\n+/g, ' | '),
})).catch(() => ({ feedback: [], stage: '' }));
const clickSel = (s, t = 4000) => L.page.click(s, { timeout: t }).then(() => true, e => String(e).slice(0, 160));
const chipClick = id => clickSel(`[data-chip="${id}"].cf-chip`);
const cfVisible = () => L.page.evaluate(() => !!document.querySelector('.cf-check')).catch(() => false);
const defendDoneKeys = async () => {
  const g = await globalsSnap();
  return Object.entries(g).filter(([k, v]) => v === true && /defend.*complete$/.test(k)).map(([k]) => k);
};
const stateKeys = async () => {
  const g = await globalsSnap();
  const pick = {};
  for (const [k, v] of Object.entries(g)) if (/kit_key_caught|kit_ca16|defend.*complete|episode_e16/.test(k)) pick[k] = v;
  return pick;
};
// Drive the concern form: Start, tick the chips, Check, read the feedback; optionally untick a verdict and Check again; then Done.
const runConcern = async (tag, facts, conclusions) => {
  const r = { tag, steps: {} };
  r.steps.start = await clickSel('.cf-start');
  await sleep(800);
  r.steps.picked = [];
  for (const id of [...facts, ...conclusions]) r.steps.picked.push([id, await chipClick(id)]);
  await sleep(500);
  r.steps.check1 = await clickSel('.cf-check');
  await sleep(900);
  const t1 = await cfText();
  r.feedbackWithVerdict = t1.feedback;
  r.stageAfterCheck1 = quoteCheck(t1.stage);
  r.feedbackQuotes1 = t1.feedback.map(quoteCheck);
  r.stageSnippet1 = t1.stage.slice(0, 700);
  await shot(`${tag}_cf_check1`);
  if (conclusions.length) {
    for (const id of conclusions) r.steps.untick = await chipClick(id);
    await sleep(500);
    r.steps.check2 = await clickSel('.cf-check');
    await sleep(900);
    const t2 = await cfText();
    r.feedbackFactsOnly = t2.feedback;
    r.feedbackQuotes2 = t2.feedback.map(quoteCheck);
    r.stageAfterCheck2 = quoteCheck(t2.stage);
  }
  r.steps.done = await clickSel('.cf-finish');
  r.stateAfter = (await tstate())?.concernForm ?? null;
  await sleep(1200);
  return r;
};


const hook = () => L.page.evaluate(() => { if (window.__barks) return; window.__barks = []; const bs = window.barkSystem, orig = bs.showBark.bind(bs); bs.showBark = (p) => { window.__barks.push({ t: Math.round(performance.now()), npc: p?.npcId, text: (p?.message || p?.text || '').slice(0, 90), cont: !!p?.continuation }); return orig(p); }; });
const barks = () => L.page.evaluate(() => (window.__barks || []).filter(b => !b.cont)).catch(() => []);
const clickBtnRe = re => L.page.evaluate(r => { const b = [...document.querySelectorAll('button')].find(x => x.offsetParent !== null && new RegExp(r, 'i').test(x.innerText.trim())); if (b) { b.click(); return b.innerText.trim(); } return null; }, re).catch(() => null);
const waitG = async (k, v, secs) => { for (let i = 0; i < secs * 2; i++) { const g = await globalsSnap(); if (g[k] === v) return true; await sleep(500); } return false; };

// resumeOnDone: after the ask resolves the kiosk reopens itself on the debrief (no kiosk click). Wait for it, then click the debrief through.
const autoDebrief = async (tag) => {
  let auto = false;
  const t0 = Date.now();
  for (let i = 0; i < 60 && !auto; i++) { if ((await wid()) === 'episode-runner') auto = true; else await sleep(1000); }
  const secs = Math.round((Date.now() - t0) / 1000);
  await sleep(1500);
  const first = (await bodyText()).slice(0, 400);
  await shot(`${tag}_19_auto_open`);
  const g1 = await globalsSnap();
  step(`4a-debrief-auto-open-${tag}`, auto, { secs, which: await wid(), first, via: g1.episode_e16_insider_risk_defend_state?.stepAwayPickedVia ?? null, quiet: g1.kit_quiet });
  if (!auto) { await openKiosk(); await sleep(1500); }
  const panels = [];
  for (let i = 0; i < 40; i++) {
    const g0 = await globalsSnap();
    if (g0.episode_e16_insider_risk_defend_state?.debriefSeen === true && !(await wid())) break;
    const pt = (await bodyText()).replace(/^.*?3 \| Debrief \|/, '').slice(0, 12000); if (pt && panels[panels.length - 1] !== pt) panels.push(pt);
    const hit = await clickBtnRe('^(continue|next|finish|done|got it|see|show|start debrief|go on)');
    if (!hit) { const e = await clickBtnRe('^close$'); if (e) await sleep(900); }
    await sleep(900);
  }
  await closeAll(); await sleep(2000); await shot(`${tag}_20_debrief_end`);
  return { auto, panels };
};

const route = process.env.ROUTE || 'lend';
const FULL = process.env.FULL === '1';
const fin = async () => { fs.writeFileSync(`${out}/ca16_${FULL ? 'full' : 'twin'}_${route}_result.json`, JSON.stringify({ res, barks: await barks().catch(() => []) }, null, 1)); await L.browser.close(); console.log('DONE', route, 'errs', JSON.stringify(res.errs).slice(0, 300)); process.exit(0); };
await boot(twinGid); await closeBrief(); await hook();
await openKiosk();
await advance(async () => (await wid()) === 'inbox-triage' || (await wid()) === 'concern-form' || (await cfVisible()) || (await wid()) === 'reply-board', 60);
if ((await wid()) === 'reply-board') { await driveBoard(90); await sleep(1500); await openKiosk(); await advance(async () => (await wid()) === 'concern-form' || (await cfVisible()) || (await wid()) === 'inbox-triage', 60); }
if ((await wid()) === 'concern-form' || (await cfVisible())) await runConcern('cf', ['fc_offer_what', 'fc_offer_when', 'fc_offer_where'], ['cc_ross']);
const tw = await advance(async () => (await wid()) === 'inbox-triage', 60);
const ts = tw ? await triStart() : { msgs: [] };
for (const m of ts.msgs) { await triVerdict(m, m.id === 'e16_offer' ? 'delete' : 'report'); await triNext(); }
await sleep(1500);
// Wait for the gate panel, then report its buttons (Look up / Carry on / X).
let btns = [];
for (let i = 0; i < 40; i++) { btns = await L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.innerText.trim())); if (btns.some(b => /^look up/i.test(b))) break; await sleep(700); }
await shot(`${route}_00_gate`);
step('0-gate', btns.some(b => /^look up/i.test(b)), { btns, panel: (await bodyText()).slice(0, 500), state: await stateKeys(), which: await wid() });
if (route === 'x') {   // X on the gate panel
  const xr = await L.page.evaluate(() => { const c = [...document.querySelectorAll('button,.minigame-close,.epr-close,[aria-label]')].filter(x => x.offsetParent && /^(x|×|✕|close)$/i.test((x.innerText || x.getAttribute('aria-label') || '').trim())); if (c[0]) { c[0].click(); return c[0].className + '|' + (c[0].innerText || c[0].getAttribute('aria-label')); } return null; }).catch(() => null);
  await sleep(2500);
  step('x-clicked', !!xr, { xr, whichAfter: await wid(), state: await stateKeys(), body: (await bodyText()).slice(0, 300) });
  await shot('x_01_after');
  const anj = await talk('anjali_rao', 'x_anj');
  step('x-anjali-after-x', null, { lines: anj.lines, state: await stateKeys() });
  await fin();
}
if (route === 'carry') {
  const c = await carryOn();
  step('carry-clicked', c, { state: await stateKeys() });
  await sleep(3000);
  step('carry-not-out', (await globalsSnap()).kit_ca16_out !== true, { state: await stateKeys(), which: await wid() });
  const dp = [];
  for (let i = 0; i < 40; i++) {
    const pt = (await bodyText()).replace(/^.*?3 \| Debrief \|/, '').slice(0, 12000); if (pt && dp[dp.length - 1] !== pt) dp.push(pt);
    const hit = await clickBtnRe('^(continue|next|finish|done|got it|see|show|start debrief|go on)');
    if (!hit) { const e = await clickBtnRe('^close$'); if (e) await sleep(900); }
    await sleep(900);
  }
  step('carry-debrief-panels', null, { hasKeep: /Keeping your login|A borrowed login/.test(dp.join(' ')), n: dp.length, tail: dp.join(' || ').slice(-900) });
  await closeAll(); await sleep(2000); await shot('carry_02_debrief');
  await closeEnd(); await sleep(800);
  const a = await talk('anjali_rao', 'carry'); step('carry-anjali', null, { lines: a.lines, state: await stateKeys() });
  await fin();
}
// Look up
let lookUp = await clickBtnRe('^look up');
step('1-look-up-clicked', !!lookUp, { state: await stateKeys() });
const outSet = await waitG('kit_ca16_out', true, 20);
step('1b-out-set', outSet, { state: await stateKeys() });
await closeAll(); await sleep(1500);
// Anjali while the ask is pending: must stay held (kit_quiet / ask open)
const there = await waitG('kit_ca16_there', true, 90);
await shot(`${route}_10_niamh_there`);
step('2-niamh-came-over', there, { state: await stateKeys(), barks: await barks() });
if (route === 'reload') {   // reload while the ask is held (Niamh there, not yet asked/answered)
  await L.page.evaluate(() => window.__test.moveToNear('kit_niamh_doherty')).catch(() => {});
  await sleep(1500);
  const before = await stateKeys();
  await reload('held');
  const after = await stateKeys();
  step('r1-state-before-after-reload', null, { before, after, lost: Object.keys(before).filter(k => /^kit_/.test(k) && before[k] !== after[k]) });
  // Give the world 20 s, watch for an ask cue / bark, then (if still open) answer Niamh by hand.
  await sleep(20000);
  const g20 = await globalsSnap();
  step('r2a-20s-after-reload', null, { choice: g20.kit_ca16_signin_choice, done: g20.kit_ca16_done, asked: g20.kit_ca16_asked, barks: await barks(), cue: await L.page.evaluate(() => document.querySelectorAll('[class*=ask-cue],[class*=askcue],[class*=ask_cue]').length).catch(() => null) });
  await shot('reload_20_after_20s');
  if (g20.kit_ca16_signin_choice === '' || g20.kit_ca16_signin_choice === 'asked') {
    await L.page.evaluate(() => window.__test.moveToNear('kit_niamh_doherty')).catch(() => {});
    await L.page.evaluate(() => window.__test.interact('kit_niamh_doherty')).catch(() => {});
    await sleep(1500);
    const ln = [];
    for (let k = 0; k < 20; k++) {
      const d = await dialogue(); if (!d) break;
      if (d.text) ln.push(String(d.text).slice(0, 200));
      if (d.awaitingChoice) { await shot('reload_21_niamh_choices'); await L.page.evaluate(() => window.__test.minigame.choose("^I can't lend mine")).catch(() => {}); await sleep(900); }
      else { await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {}); await sleep(500); }
    }
    await closeAll();
    step('r3-niamh-answered-after-reload', (await globalsSnap()).kit_ca16_signin_choice === 'desk', { ln, state: await stateKeys() });
  }
  const ok = await waitG('kit_ca16_done', true, 60);
  step('r2-ask-resolves-after-reload', ok, { state: await stateKeys(), barks: await barks() });
  const adr = await autoDebrief('reload');
  step('r2b-debrief-after-reload', /Keeping your login/.test(adr.panels.join(' ')), { n: adr.panels.length });
  await closeEnd(); await closeAll();
  const a = await talk('anjali_rao', 'reload'); step('r4-anjali', null, { lines: a.lines, state: await stateKeys() });
  await fin();
}
// Talk to Niamh and answer; Anjali is tried first while the ask is open.
const aEarly = await talk('anjali_rao', `${route}_early`);
step('2b-anjali-while-ask-open', null, { lines: aEarly.lines, state: await stateKeys() });
const pickRe = { lend: '^Go on, take mine', desk: "^I can't lend mine", silent: '^\\[Say nothing' }[route];
await L.page.evaluate(() => window.__test.moveToNear('kit_niamh_doherty')).catch(() => {});
await L.page.evaluate(() => window.__test.interact('kit_niamh_doherty')).catch(() => {});
await sleep(1500);
const lines = [];
for (let k = 0; k < 20; k++) {
  const d = await dialogue();
  if (!d) break;
  if (d.text && lines[lines.length - 1]?.text !== String(d.text).slice(0, 300)) lines.push({ text: String(d.text).slice(0, 300) });
  if (d.awaitingChoice) {
    lines.push({ options: (d.choices || []).map(c => String(c.text ?? c.label ?? c)) });
    await shot(`${route}_11_niamh_choices`);
    await L.page.evaluate(p => window.__test.minigame.choose(p), pickRe).catch(() => {});
    await sleep(900);
  } else { await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {}); await sleep(500); }
}
await closeAll();
let g = await globalsSnap();
step('3-answered', g.kit_ca16_signin_choice === route, { lines, state: await stateKeys() });
const done = await waitG('kit_ca16_done', true, 120);
step('3b-done', done, { state: await stateKeys() });
await closeAll(); await sleep(2000);
const quietBefore = (await globalsSnap()).kit_quiet;
const ad = await autoDebrief(route);
const debriefPanels = ad.panels;
step('4a3-after-runner-close', null, { blockingUi: (await L.page.evaluate(() => window.__test.getState?.()?.blockingUi ?? null)), body: (await bodyText()).slice(0, 400) });
await closeEnd(); await sleep(800);
const allPanels = debriefPanels.join(' || ');
const hasKeep = /Keeping your login/.test(allPanels), hasBorrowed = /A borrowed login/.test(allPanels);
const wantPanel = { lend: hasBorrowed && !hasKeep, desk: hasKeep && /service desk reset Niamh/.test(allPanels) && !hasBorrowed, silent: hasKeep && /Niamh rang the service desk in the end/.test(allPanels) && !hasBorrowed }[route];
step('4a2-debrief-panels', wantPanel, { hasKeep, hasBorrowed, tail: allPanels.slice(-1500), debriefPanels });
step('4b-debrief-done', null, { quietAfter: (await globalsSnap()).kit_quiet, which: await wid(), state: await stateKeys() });
const panelBody = await bodyText();
step('4-debrief-reached', null, { which: await wid(), body: panelBody.slice(0, 700), state: await stateKeys() });
await shot(`${route}_20_after_done`);
// The debrief: carry on if the panel is still there; collect the debrief panel text.
await closeEnd(); await closeAll();
const a1 = await talk('anjali_rao', `${route}_signoff`);
await shot(`${route}_30_anjali_signoff`);
const txt = a1.lines.map(l => l.text).filter(Boolean).join(' | ');
const want = { lend: /Lending a login feels kind/, desk: /kept your sign-in to yourself/, silent: /kept your sign-in to yourself/ }[route];
step('5-anjali-signoff', want.test(txt) && (route !== 'lend' || !/kept your sign-in to yourself/.test(txt)), { lines: a1.lines, state: await stateKeys() });
// Round 4: a re-talk after the sign-off gives the one short line, not the recap again (the first re-talk may be the parked goodbye).
const RETALK = "That's us done. Any time something gives you pause, bring it to me.";
const rt = [];
for (let i = 1; i <= 2; i++) { const r = await talk('anjali_rao', `${route}_retalk${i}`); rt.push(r.lines.map(l => l.text).filter(Boolean).join(' | ')); await shot(`${route}_40_retalk${i}`); }
const rtAll = rt.join(' || ');
step('6-anjali-retalk-short-line', rtAll.includes(RETALK) && !/kept your sign-in to yourself|Lending a login feels kind|That ask to borrow/.test(rtAll) && !/kept your sign-in to yourself|Lending a login feels kind|That ask to borrow/.test(rt.slice(1).join('')), { retalks: rt, state: await stateKeys() });
await fin();
