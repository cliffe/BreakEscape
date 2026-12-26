// r2 proof: copy of ca16-live-proof.mjs plus warning toasts, the copier bin drop, result-card text. Original header follows.
// Live proof (CA0 ca16 build): real-path run of the ca16 room beats. node ca16-live-proof.mjs <gid> <port> <outDir>
// Part 1: Ross intro bark, kiosk to the gate, Look up, W1 in the open plan (Craig, Samira, put-in, Ross's goodbye). Helper prefix copied from ca16-full-x-proof.mjs.
import fs from 'node:fs';
import { sleep } from './_pl.mjs';
import { chromium } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules/playwright/index.mjs';

const [ROUTE, gid, port, out] = process.argv.slice(2);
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
const pfx = 'r' + ROUTE + '_';
let triN = 0;
const shot = n => L.shot(pfx + n).catch(() => null);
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
  triN++;
  const briefTag = triN === 1 ? 'a_sort_brief' : 'a2_sort_brief';
  await shot(briefTag); rec(briefTag, briefText);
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
  for (let i = 0; i < 8; i++) {
    const hit = await L.page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.offsetParent !== null && /^close$/i.test(x.innerText.trim())); if (b) { b.click(); return true; } return false; }).catch(() => false);
    if (hit) { await sleep(900); return true; }
    await sleep(500);
  }
  return false;
};
const triNext = async () => { await clickSel('.tri-next', 1500); await sleep(600); };

// Relaunch and keep the same game; the world comes back without any minigame open.
const reload = async tag => {
  await sleep(2500); // let stateSync flush
  await L.browser.close();
  await boot(curGid);
  const whichBefore = await wid();
  const closed = await closeBrief();
  step(`reload-${tag}`, null, { whichBeforeClose: whichBefore, briefClosed: closed, whichAfterClose: await wid() });
};

// Click the runner's own buttons (sandbox choices, start, launch, continue, land) until `until()` holds.
// Shoot each new panel the runner shows before its button is clicked (launch card, defend intro, brief panels).
let advN = 0, advLast = '';
const advShot = async sel => {
  const t = await bodyText();
  if (t === advLast) return;
  advLast = t; advN++;
  const n = `adv_${String(advN).padStart(2, '0')}`;
  await shot(n); rec(`${n} (${sel})`, t);
};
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
      if (await L.page.$(s)) { await advShot(s); await L.page.click(s).catch(() => {}); await sleep(900); clicked = true; break; }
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
    if (!globalThis.__sawLast && await bodyHas('What you got')) { globalThis.__sawLast = true; await shot(`board_what_you_got${process.env.TAG || ''}`); fs.writeFileSync(`${out}/board_what_you_got${process.env.TAG || ''}.txt`, await bodyText()); acts.push('SAW_LAST_CARD'); }
    if (await enabled('.rb-finish')) { await shot('board_before_finish'); fs.appendFileSync(`${out}/board_last_card.txt`, (await bodyText()) + '\n---\n'); await L.page.click('.rb-finish'); acts.push('finish'); await sleep(1500); continue; }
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
const talk = async (npc, tag, prefer = null) => {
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
      const pref = prefer ? opts.findIndex(o => prefer.test(o)) : -1;
      const other = pref >= 0 ? pref : opts.findIndex((o, idx) => idx !== exit);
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


const hook = () => L.page.evaluate(() => { if (window.__barks) return; window.__barks = []; const bs = window.barkSystem, orig = bs.showBark.bind(bs); bs.showBark = (p) => { window.__barks.push({ t: Math.round(performance.now()), npc: p?.npcId, text: (p?.message || p?.text || '').slice(0, 170), cont: !!p?.continuation }); return orig(p); }; });
const barks = () => L.page.evaluate(() => (window.__barks || []).filter(b => !b.cont)).catch(() => []);
const clickBtnRe = re => L.page.evaluate(r => { const b = [...document.querySelectorAll('button')].find(x => x.offsetParent !== null && new RegExp(r, 'i').test(x.innerText.trim())); if (b) { b.click(); return b.innerText.trim(); } return null; }, re).catch(() => null);
const waitG = async (k, v, secs) => { for (let i = 0; i < secs * 2; i++) { const g = await globalsSnap(); if (g[k] === v) return true; await sleep(500); } return false; };


// r2 helpers: backdate a scenario timer so its delay is reached in about a second; watch for a toast text.
const backdate = (id, ms) => L.page.evaluate(([i, m]) => { const d = window.scenarioTimerDispatcher; if (!d?._timerStartTimes?.has(i)) return { ok: false, has: [...(d?._timerStartTimes?.keys?.() || [])] }; if (d._timerStartTimes.get(i) === null) return { ok: false, dormant: true }; d._timerStartTimes.set(i, Date.now() - m); return { ok: true }; }, [id, ms]).catch(e => ({ ok: false, err: String(e).slice(0, 100) }));
const toastWatch = async (re, secs) => { for (let i = 0; i < secs * 4; i++) { const t = await bodyText(); const m = t.match(re); if (m) return m[0]; await sleep(250); } return null; };
const toastStep = async (tag, timerId, delayMs, re) => {
  if (process.env.NOBD) { step(`toast-${tag}-skipped-nobackdate`, null, {}); return; }
  const bd = await backdate(timerId, delayMs - 1500);
  const hit = await toastWatch(re, 12);
  await shot(`toast_${tag}`);
  step(`toast-${tag}`, !!hit, { timer: timerId, backdate: bd, text: hit });
};
// ── ca16 live proof body ──
const npcAt = id => L.page.evaluate(i => { const c = window.__test.roomContents(window.player.roomId || window.currentPlayerRoom || 'training_room'); const n = (c.npcs || []).find(x => x.id === i); return n ? { x: Math.round(n.x), y: Math.round(n.y), visible: n.visible } : null; }, id).catch(() => null);
const npcAnywhere = async id => { for (const r of ['training_room', 'open_plan']) { const p = await L.page.evaluate(([i, room]) => { try { const n = (window.__test.roomContents(room).npcs || []).find(x => x.id === i); return n ? { x: Math.round(n.x), y: Math.round(n.y), visible: n.visible, room } : null; } catch (e) { return null; } }, [id, r]).catch(() => null); if (p) return p; } return null; };
const waitBark = async (npc, re, secs) => { for (let i = 0; i < secs * 2; i++) { const b = (await barks()).find(x => x.npc === npc && re.test(x.text)); if (b) return b; await sleep(500); } return null; };
const t00 = Date.now();
const VAR_B = process.env.VARIANT === 'B';
const VAR_C = process.env.VARIANT === 'C'; // r2: printout dropped in the copier bin
// ── r2p2 helpers: route-aware shots, feedback capture, watcher, sort, finale ──
const rec = (name, text) => fs.appendFileSync(`${out}/proof_text.log`, `## ${pfx}${name}\n${String(text).slice(0, 6000)}\n\n`);
const visBtns = () => L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.innerText.trim())).catch(() => []);
const WATCH = [
  ['b_launch', /Here is the week as it stands|at the cooler/],
  ['b_defend', /That's where (your|this week's) choices/],
  ['d_reuben', /Reuben's request|Niamh/],
  ['d_three', /Three things to keep/],
  ['e_replay', /Want to see another path/],
];
const watched = new Set();
const watch = async () => {
  const t = await bodyText();
  for (const [k, re] of WATCH) {
    if (watched.has(k) || !re.test(t)) continue;
    watched.add(k);
    const line = t.split(' | ').find(x => re.test(x)) ?? '';
    await shot(k);
    rec(k, `MATCH: ${line}\nFULL: ${t}`);
  }
};
const verdictShot = async (m, verdict, label) => {
  const r = await triVerdict(m, verdict);
  await sleep(900);
  await shot(label);
  rec(label, `verdict=${verdict} result=${JSON.stringify(r)}\nFULL: ${await bodyText()}`);
  return r;
};
const sortAll = async tag => {
  const ts = await triStart();
  rec(`${tag}_msgs`, JSON.stringify(ts.msgs));
  for (const m of ts.msgs) {
    if (m.id === 'e16_leaver_favour') await verdictShot(m, 'report', `c_${tag}_ross_export_feedback`);
    else if (m.id === 'e16_it_approve') await verdictShot(m, 'report', `c_${tag}_it_signin_feedback`);
    else await triVerdict(m, m.id === 'e16_offer' ? 'delete' : 'report');
    await triNext();
  }
  return ts;
};
// Drive whatever follows the gate (launch, defend, debrief) by clicking the runner's buttons; shoot each new page.
// Route 3: the kiosk sign-in beat. Look up, wait for Niamh to arrive and ask, send her to the service desk.
let signinDone = false;
const signinBeat = async () => {
  const lu = await clickBtnRe('^look up');
  const out = await waitG('kit_ca16_out', true, 20);
  step('s1-look-up-signin', !!lu && out, { clicked: lu, g: await stateKeys() });
  await closeAll(); await sleep(1500);
  const there = await waitG('kit_ca16_there', true, 90);
  await shot('s2_niamh_there');
  step('s2-niamh-came-over', there, { barks: await barks(), g: Object.fromEntries(Object.entries(await globalsSnap()).filter(([k]) => /kit_ca16|kit_key/.test(k))) });
  const mv = await L.page.evaluate(() => window.__test.moveToNear('kit_niamh_doherty')).catch(e => String(e));
  const it = await L.page.evaluate(() => window.__test.interact('kit_niamh_doherty')).catch(e => String(e));
  await sleep(1500);
  const lines = [];
  for (let k = 0; k < 20; k++) {
    const d = await dialogue();
    if (!d) break;
    if (d.text && lines[lines.length - 1]?.text !== String(d.text).slice(0, 300)) lines.push({ text: String(d.text).slice(0, 300) });
    if (d.awaitingChoice) {
      lines.push({ options: (d.choices || []).map(c => String(c.text ?? c.label ?? c)) });
      await shot('s3_niamh_choices');
      await L.page.evaluate(() => window.__test.minigame.choose('^I can.t lend mine')).catch(() => {});
      await sleep(900);
    } else {
      await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {});
      await sleep(500);
    }
  }
  await closeAll();
  const g = await globalsSnap();
  step('s3-desk-chosen', g.kit_ca16_signin_choice === 'desk', { mv: mv?.ok ?? mv, it: it?.ok ?? it, lines, choice: g.kit_ca16_signin_choice, key_caught: g.kit_key_caught });
  const done = await waitG('kit_ca16_done', true, 45);
  step('s4-signin-done', done, { g: await stateKeys() });
  await sleep(2000);
  if (!(await wid())) await openKiosk();
  await shot('s5_back_at_kiosk');
};
const finale = async () => {
  const pages = [];
  let shots = 0;
  for (let i = 0; i < 150; i++) {
    await watch();
    const t = await bodyText();
    if (ROUTE === '3' && !signinDone && /Before the debrief/.test(t) && /Look up/.test(t)) { signinDone = true; await shot('s0_before_debrief_gate'); await signinBeat(); continue; }
    if (pages[pages.length - 1] !== t) {
      pages.push(t);
      if (shots < 40) { shots++; await shot(`f_page_${String(shots).padStart(2, '0')}`); }
      rec(`f_page_${String(shots).padStart(2, '0')}`, t);
      for (const h of ['Keeping your login', 'A borrowed login', 'Out in the office', 'Three things to keep', 'Want to see another path']) {
        if (!t.includes(h)) continue;
        const ok = await L.page.evaluate(hh => { const el = [...document.querySelectorAll('*')].find(e => e.children.length === 0 && e.offsetParent !== null && e.textContent.trim().startsWith(hh)); if (!el) return false; el.scrollIntoView({ block: 'center' }); return true; }, h).catch(() => false);
        if (ok) { await sleep(400); await shot(`f_page_${String(shots).padStart(2, '0')}_${h.split(' ').slice(0, 2).join('_').toLowerCase()}`); }
      }
    }
    if (await L.page.$('.epr-sbx-confirm')) {
      await L.page.click('.epr-sbx-option-label').catch(() => {}); await sleep(300);
      await L.page.click('.epr-sbx-confirm').catch(() => {}); await sleep(900);
      continue;
    }
    let clicked = false;
    for (const s of ['.epr-launch', '.epr-start', '.aw-continue', '.epr-pst-land']) {
      if (await L.page.$(s)) { await L.page.click(s).catch(() => {}); clicked = true; await sleep(900); break; }
    }
    if (!clicked) {
      if (await clickBtnRe('^(carry on|continue|next|finish|done|got it|see|show|start debrief|go on|launch|start)$')) { await sleep(900); continue; }
      if (await clickBtnRe('^close$')) { await sleep(900); break; }
      await sleep(700);
    }
  }
  fs.writeFileSync(`${out}/${pfx}finale_pages.json`, JSON.stringify(pages, null, 1));
  await watch();
};

// ── r2p2 body, part A: boot, Ross bark, kiosk, sort 1, first gate ──
await boot(gid); await closeBrief(); await hook();
const rbA = await waitBark('ross_garside_intro', /Last week/i, 45);
await shot('ross_bark');
step('a-ross-intro-bark', !!rbA, { bark: rbA });
await sleep(9000);
await openKiosk();
const onBoard = await advance(async () => (await wid()) === 'reply-board', 90);
if (onBoard) { await driveBoard(90); await sleep(1500); }
await openKiosk();
await advance(async () => (await wid()) === 'concern-form' || (await cfVisible()) || (await wid()) === 'inbox-triage', 60);
if ((await wid()) === 'concern-form' || (await cfVisible())) await runConcern('sort1', ['fc_offer_what', 'fc_offer_when', 'fc_offer_where'], ['cc_ross']);
const tw = await advance(async () => (await wid()) === 'inbox-triage', 60);
const ts1 = tw ? await sortAll('sort1') : { msgs: [] };
step('sort1-messages', ts1.msgs.length > 0, { ids: ts1.msgs.map(m => m.id) });
let btns = [];
for (let i = 0; i < 60; i++) { btns = await visBtns(); if (btns.some(b => /^(look up|carry on)$/i.test(b))) break; await sleep(700); }
await shot('gate_first');
rec('gate_first', await bodyText());
step('b-gate', btns.some(b => /^(look up|carry on)$/i.test(b)), { btns });
if (ROUTE === '2') {
  const okC = await carryOn();
  step('route2-carry-on', okC, { btns });
  const ob = await advance(async () => (await wid()) === 'reply-board', 90);
  step('route2-reached-their-seat', ob, { which: await wid() });
  if (ob) { await driveBoard(90); await sleep(1500); }
  let bC = [];
  for (let i = 0; i < 60; i++) {
    bC = await visBtns();
    if (bC.some(b => /^(look up|carry on)$/i.test(b))) break;
    if ((await wid()) === 'reply-board') { await driveBoard(90); await sleep(1500); continue; }
    await advance(async () => false, 1); await sleep(700);
  }
  await shot('gate_corner'); rec('gate_corner', await bodyText());
  step('route2-corner-gate', bC.some(b => /^(look up|carry on)$/i.test(b)), { bC });
  step('route2-corner-carry-on', await carryOn(), {});
  await advance(async () => (await wid()) === 'concern-form' || (await cfVisible()) || (await wid()) === 'inbox-triage', 60);
  if ((await wid()) === 'concern-form' || (await cfVisible())) await runConcern('sort2', ['fc_offer_what', 'fc_offer_when', 'fc_offer_where'], ['cc_ross']);
  const tw2 = await advance(async () => (await wid()) === 'inbox-triage', 60);
  if (tw2) await sortAll('sort2');
  let btnsF = [];
  for (let i = 0; i < 60; i++) { btnsF = await visBtns(); if (btnsF.some(b => /^(carry on|finish)$/i.test(b))) break; await sleep(700); }
  await shot('gate_final'); rec('gate_final', await bodyText());
  step('h0-final-gate', btnsF.some(b => /^(carry on|finish)$/i.test(b)), { btnsF });
  if (btnsF.some(b => /^carry on$/i.test(b))) await carryOn();
  await finale();
  await L.browser.close();
  fs.writeFileSync(`${out}/${pfx}proof_steps.json`, JSON.stringify(res, null, 1));
  console.log(`ROUTE ${ROUTE} DONE errs`, JSON.stringify(res.errs).slice(0, 300));
  process.exit(0);
} else {

const lu = await clickBtnRe('^look up');
const live = await waitG('ca16_w1_live', true, 25);
await sleep(1500);
await shot('p2_after_lookup');
step('c-lookup-w1-live', live && !!lu, { clicked: lu, g: await stateKeys(), which: await wid() });
await toastStep('w1-warn1', 'ca16_w1_t_warn1', 120000, /Ross will be heading off soon[^|]*/);
await sleep(3000);
await toastStep('w1-warn2', 'ca16_w1_t_warn2', 140000, /Ross is picking up his bag[^|]*/);
await closeAll();
// enter the open plan: Craig bark, Samira bark and walk
const s0 = await npcAnywhere('samira_nawaz');
await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
await sleep(1000);
const cb = await waitBark('craig_pickering', /Leaving do/i, 12);
const sb = await waitBark('samira_nawaz', /take this/i, 12);
await shot('p3_op_entered');
{ const info = await L.page.evaluate(() => { const o = window.__test.roomContents('open_plan').objects || []; const pick = x => ({ id: x.id, name: x.name, x: Math.round(x.x), y: Math.round(x.y) }); const bin = Object.values(window.rooms.open_plan.objects).find(x => (x.scenarioData?.id || x.objectId) === 'ca16_copier_bin'); const b = bin?.getBounds?.(); return { bin: b ? { x: Math.round(bin.x), y: Math.round(bin.y), left: Math.round(b.left), right: Math.round(b.right), top: Math.round(b.top), bottom: Math.round(b.bottom), visible: bin.visible, depth: bin.depth } : null, near: o.filter(x => /copier|printer|bin|waste|client_list/i.test(`${x.id} ${x.name}`)).map(pick) }; }).catch(e => ({ err: String(e) })); step('c-bin-position', !!info.bin, info); }
await sleep(3000);
const s1 = await npcAnywhere('samira_nawaz');
await shot('p3_samira_walk');
step('c-craig-w1-bark', !!cb, { bark: cb });
step('c-samira-bark-and-walk', !!sb, { bark: sb, before: s0, later: s1, saw: (await globalsSnap()).ca16_saw_samira_call });
// pick up and put in
const items = [['ca16_ross_mug', 'ca16_ross_box', /box/i], ['ca16_ross_photo', 'ca16_ross_box', /box/i], ['ca16_ross_usb', 'ca16_it_returns', /returns/i], ['ca16_ross_pass', 'ca16_it_returns', /returns/i], ['ca16_ross_notes', 'ca16_handover_folder', /folder/i]];
const placeItems = VAR_B ? [['ca16_ross_mug', 'ca16_ross_box', /box/i], ['ca16_ross_photo', 'ca16_conf_waste', /waste/i], ['ca16_ross_usb', 'ca16_handover_folder', /folder/i]] : items;
const putLog = [];
const menuLabels = async id => { const o = await L.page.evaluate(i => window.__test.openInventoryItem(i), id).catch(e => ({ err: String(e).slice(0, 100) })); const l = (o?.menu?.items || o?.menu || []).map?.(x => x.label ?? x) ?? []; await L.page.evaluate(() => window.closeInteractionMenu?.()).catch(() => {}); return l; };
for (const [id] of items) {
  const mv = await L.page.evaluate(i => window.__test.moveToNear(i), id).catch(e => String(e).slice(0, 100));
  const it = await L.page.evaluate(i => window.__test.interact(i), id).catch(e => String(e).slice(0, 100));
  await sleep(700);
  putLog.push({ id, pickup: it?.ok ?? it, mvOk: mv?.ok ?? mv, labelsAtDesk: await menuLabels(id) });
}
// Receptacles are not interactable sprites, so the bridge's moveToNear cannot see them (unknown-entity): walk to points around the sprite's bounds instead.
const recvInfo = rid => L.page.evaluate(i => { const s = Object.values(window.rooms.open_plan.objects).find(o => (o.scenarioData?.id || o.objectId) === i); if (!s) return null; const b = s.getBounds(); return { x: Math.round(s.x), y: Math.round(s.y), left: Math.round(b.left), right: Math.round(b.right), top: Math.round(b.top), bottom: Math.round(b.bottom), active: s.active, visible: s.visible, interactable: !!s.interactable }; }, rid).catch(() => null);
const recvSprites = {};
for (const rid of ['ca16_ross_box', 'ca16_it_returns', 'ca16_handover_folder', 'ca16_conf_waste']) recvSprites[rid] = await recvInfo(rid);
step('c-receptacle-sprites', null, { recvSprites });
for (const [id, recv, re] of placeItems) {
  const mvLog = [];
  let labels = [], pick = null;
  const rb0 = await recvInfo(recv);
  const cands = rb0 ? [[(rb0.left + rb0.right) / 2, rb0.bottom + 14], [(rb0.left + rb0.right) / 2, rb0.top - 14], [rb0.left - 14, (rb0.top + rb0.bottom) / 2], [rb0.right + 14, (rb0.top + rb0.bottom) / 2]] : [];
  for (const [cx, cy] of cands) {
    const mv = await L.page.evaluate(([x, y]) => window.__test.moveTo(x, y), [cx, cy]).catch(e => String(e).slice(0, 100));
    mvLog.push([Math.round(cx), Math.round(cy), mv?.ok ?? mv]);
    await sleep(400);
    labels = await menuLabels(id);
    pick = labels.find(l => /put in/i.test(l) && re.test(l));
    if (pick) break;
  }
  let act = null;
  if (pick) act = await L.page.evaluate(([i, p]) => window.__test.inventoryAct(i, p), [id, pick]).catch(e => String(e).slice(0, 100));
  await sleep(900);
  putLog.push({ id, near: recv, mvLog, labels, pick, ok: act?.ok ?? act });
}
if (VAR_B) {
  await L.page.evaluate(() => window.__test.enterRoom('training_room')).catch(() => {});
  await sleep(2500);
  const dropAct = await L.page.evaluate(() => window.__test.inventoryAct('ca16_ross_pass', 'Drop here')).catch(e => String(e).slice(0, 100));
  await sleep(1200);
  const gd = await globalsSnap();
  step('f-variantB-pass-dropped-in-training-room', dropAct?.ok === true || dropAct === true, { dropAct: dropAct?.ok ?? dropAct, pass_to: gd.ca16_ross_pass_to, notes_to: gd.ca16_ross_notes_to });
  await shot('p4b_pass_dropped_training');
  await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
  await sleep(2000);
}
step('c-put-in', putLog.filter(p => p.near).every(p => p.pick && p.ok === true), { putLog });
await shot('p4_items_placed');
const tPlaced = Date.now();
const gP = await globalsSnap();
step('c-placed-globals', null, { to: Object.fromEntries(Object.entries(gP).filter(([k]) => /^ca16_.*_to$|placed|ross_/.test(k))) });
const wlk = await waitG('ca16_ross_walking', true, VAR_B ? 200 : 20);
const tWalk = Date.now();
const rb2 = await waitBark('ross_garside', /Mind how you go/i, 40);
await shot('p5_ross_goodbye');
const tBark = Date.now();
const rOut = await waitG('ca16_ross_out', true, 15);
const done = await waitG('ca16_w1_done', true, VAR_B ? 60 : 40);
await shot('p6_after_ross_gone');
const rossGone = await npcAnywhere('ross_garside');
step('e-ross-walk-goodbye-out', wlk && !!rb2 && done, { walking: wlk, goodbye: rb2, out: rOut, done, rossAfter: rossGone, secs: { placedToWalking: Math.round((tWalk - tPlaced) / 1000), walkToBark: Math.round((tBark - tWalk) / 1000), total: Math.round((Date.now() - tPlaced) / 1000) } });
const gE = await globalsSnap();
step('e-final-globals', null, { g: Object.fromEntries(Object.entries(gE).filter(([k]) => /^ca16_|kit_ca16/.test(k))) });

// ── part 2: after W1, the kiosk returns; find the corner Look up (W2) ──
const visBtns = () => L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.innerText.trim())).catch(() => []);
await sleep(3000);
await L.page.evaluate(() => window.__test.enterRoom('training_room')).catch(() => {});
await sleep(2500);
let k2 = await openKiosk();
await shot('q1_kiosk_after_w1');
step('f0-kiosk-after-w1', null, { open: k2?.ok ?? k2, which: await wid(), btns: await visBtns(), text: (await bodyText()).slice(0, 600), g: await stateKeys() });
const pages2 = [];
let btn2 = [];
for (let i = 0; i < 60; i++) {
  btn2 = await visBtns();
  { const tt = await bodyText(); if (pages2[pages2.length - 1] !== tt) pages2.push(tt); }
  if (btn2.some(b => /^look up/i.test(b))) break;
  if ((await wid()) === 'reply-board') { await driveBoard(90); await sleep(1500); continue; }
  await advance(async () => false, 1); await sleep(700);
}
await shot('q2_corner_gate');
fs.writeFileSync(`${out}/kiosk_pages_after_w1.json`, JSON.stringify(pages2, null, 1));
step('g0-corner-gate', btn2.some(b => /^look up/i.test(b)), { btns: btn2, which: await wid(), text: (await bodyText()).slice(0, 500) });

// ── part 3: W2 (corner Look up, cooler exchange, Craig's ask, printout, debrief) ──
const luC = await clickBtnRe('^look up');
const live2 = await waitG('ca16_w2_live', true, 25);
await sleep(1500);
await shot('q3_after_corner_lookup');
step('g1-corner-lookup-w2-live', live2 && !!luC, { clicked: luC, g: Object.fromEntries(Object.entries(await globalsSnap()).filter(([k]) => /w2|room_live|list_|craig|heard/.test(k))) });
await closeAll();
const printoutNow = await L.page.evaluate(() => { try { return (window.__test.roomContents('open_plan').objects || []).filter(o => /client_list/.test(o.id || '')).map(o => ({ id: o.id, x: Math.round(o.x), y: Math.round(o.y), visible: o.visible })); } catch (e) { return String(e).slice(0, 100); } }).catch(() => null);
const cPre = await npcAnywhere('craig_pickering'), sPre = await npcAnywhere('sofia_marchetti');
step('g2-printout-on-copier', null, { printoutNow, craigBeforeEnter: cPre, sofiaBeforeEnter: sPre });
const nB0 = (await barks()).length;
await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
await sleep(1500);
const coolerObj = await L.page.evaluate(() => { try { const o = window.__test.roomContents('open_plan').objects.find(x => x.id === 'ca16_op_cooler'); return o ? { x: Math.round(o.x), y: Math.round(o.y) } : null; } catch (e) { return null; } }).catch(() => null);
const mvC = await L.page.evaluate(() => window.__test.moveToNear('ca16_op_cooler')).catch(e => ({ ok: false, reason: String(e).slice(0, 100) }));
step('g3-0-player-to-cooler', mvC?.ok ?? null, { cooler: coolerObj, mv: mvC?.ok ?? mvC?.reason });
await toastStep('w2-warn1', 'ca16_w2_t_warn1', 60000, /Someone will be along to the copier[^|]*/);
await sleep(2500);
await toastStep('w2-warn2', 'ca16_w2_t_warn2', 80000, /Someone is heading for the copier[^|]*/);
const tEnter2 = Date.now();
const pos2 = [];
let exchangeSeen = null, askSeen = null;
for (let i = 0; i < 60; i++) {
  await sleep(2000);
  const c = await npcAnywhere('craig_pickering'), so = await npcAnywhere('sofia_marchetti'), g = await globalsSnap();
  pos2.push({ t: Math.round((Date.now() - tEnter2) / 1000), craig: c && [c.x, c.y], sofia: so && [so.x, so.y], heard: g.heard_ca16_cooler_talk, asked: g.ca16_craig_asked });
  if (i % 6 === 5) await shot(`q4_w2_t${pos2[pos2.length - 1].t}`);
  if (g.heard_ca16_cooler_talk && !exchangeSeen) { exchangeSeen = pos2[pos2.length - 1].t; await shot('q4_exchange_heard'); }
  if (g.ca16_craig_asked && !askSeen) { askSeen = pos2[pos2.length - 1].t; await shot('q5_craig_ask'); break; }
}
const b2 = (await barks()).slice(nB0);
console.log('POS2', JSON.stringify(pos2));
step('g3-w2-barks-positions', null, { barks: b2, exchangeSeen, askSeen, craigStart: pos2[0]?.craig, craigEnd: pos2[pos2.length - 1]?.craig });
step('g3b-craig-ask-bark-shown', b2.some(b => b.npc === 'craig_pickering' && /reckon/i.test(b.text)), { askBarks: b2.filter(b => b.npc === 'craig_pickering') });
step('g3c-exchange-heard', !!exchangeSeen, { heard: exchangeSeen });
const exLines = await L.page.evaluate(() => (window.__exchangeLog || null)).catch(() => null);
await sleep(2500);
await shot('q5b_after_ask');
// d: reload mid-W2 with Craig's question open, walk back in: he asks again after ~4 s, once
await toastStep('w2-warn3', 'ca16_w2_t_warn3', 85000, /Craig won.t wait much longer[^|]*/);
await sleep(2500);
await toastStep('w2-warn4', 'ca16_w2_t_warn4', 100000, /Craig is about to give up[^|]*/);
await reload('midw2');
await hook();
const gR = await globalsSnap();
step('d1-after-reload-globals', gR.ca16_w2_live === true && !gR.ca16_craig_choice, { w2_live: gR.ca16_w2_live, choice: gR.ca16_craig_choice, asked: gR.ca16_craig_asked, heard: gR.heard_ca16_cooler_talk, room: await L.page.evaluate(() => window.currentPlayerRoom || window.player?.roomId).catch(() => null) });
await closeAll();
await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
const tRe = Date.now();
// After a reload with the cooler exchange heard, the re-ask mapping waits 45 s (delayMs 45000), so wait up to 75 s (the 4 s re-ask is only for the not-yet-heard case).
const reAsk = await waitBark('craig_pickering', /reckon/i, process.env.SKIPD ? 2 : 75);
await sleep(process.env.SKIPD ? 500 : 8000);
const reBarks = (await barks()).filter(b => b.npc === 'craig_pickering' && /reckon/i.test(b.text));
await shot('q6_after_reload_ask');
step('d2-craig-asks-again-once', !!reAsk && reBarks.length === 1, { secs: reAsk ? Math.round((reAsk.t - 0) / 1000) : null, barks: reBarks, sinceEnterSecs: Math.round((Date.now() - tRe) / 1000) });
// answer Craig by clicking him
const tk = await talk('craig_pickering', 'w2_craig', VAR_B ? /Yeah, I.d heard/i : null);
const gT = await globalsSnap();
step('g4-craig-chat', !!gT.ca16_craig_choice, { choice: gT.ca16_craig_choice, interact: tk.interact, moveTo: tk.moveTo, lines: tk.lines.map(l => (l.text || l.choice || '').slice(0, 140)) });
await shot('q7_after_craig_chat');
// the printout: variant A leaves it on the copier (Sofia finds it); variant B puts it in the handover folder
let g5ok;
if (VAR_C) {
await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
await sleep(1500);
const pk = await L.page.evaluate(() => window.__test.moveToNear('ca16_client_list')).catch(e => String(e).slice(0, 100));
const pu = await L.page.evaluate(() => window.__test.interact('ca16_client_list')).catch(e => String(e).slice(0, 100));
await sleep(900);
const fi = await recvInfo('ca16_copier_bin');
let lab = [], pk2 = null, act2 = null;
if (fi) for (const [cx, cy] of [[(fi.left + fi.right) / 2, fi.bottom + 14], [(fi.left + fi.right) / 2, fi.top - 14], [fi.left - 14, (fi.top + fi.bottom) / 2], [fi.right + 14, (fi.top + fi.bottom) / 2]]) {
  await L.page.evaluate(([x, y]) => window.__test.moveTo(x, y), [cx, cy]).catch(() => {});
  await sleep(400);
  lab = await menuLabels('ca16_client_list');
  pk2 = lab.find(l => /put in/i.test(l) && /bin/i.test(l));
  if (pk2) break;
}
await shot('q8a_at_bin');
await L.page.evaluate(() => window.__test.openInventoryItem('ca16_client_list')).catch(() => {}); await sleep(600); await shot('q8b_menu_open_at_bin'); await L.page.evaluate(() => window.closeInteractionMenu?.()).catch(() => {});
if (pk2) act2 = await L.page.evaluate(([i, p]) => window.__test.inventoryAct(i, p), ['ca16_client_list', pk2]).catch(e => String(e).slice(0, 100));
await sleep(1500);
const w2done = await waitG('ca16_w2_done', true, 40);
const gS = await globalsSnap();
step('g5-printout-into-copier-bin', gS.ca16_list_to === 'waste', { bin: fi, pickup: pu?.ok ?? pu, labels: lab, pick: pk2, act: act2?.ok ?? act2, listTo: gS.ca16_list_to, done: w2done, choice: gS.ca16_craig_choice });
await shot('q8_printout_in_bin');
} else if (!VAR_B) {
const sofiaFound = await waitG('ca16_list_sofia', true, 60);
const sofB = await waitBark('sofia_marchetti', /client list/i, 60);
const w2done = await waitG('ca16_w2_done', true, 90);
await shot('q8_after_sofia');
const gS = await globalsSnap();
step('g5-printout-left-sofia-finds', !!sofB && w2done, { sofiaFlag: sofiaFound, bark: sofB, done: w2done, listTo: gS.ca16_list_to, choice: gS.ca16_craig_choice, listMoved: gS.ca16_list_moved });
} else {
const pk = await L.page.evaluate(() => window.__test.moveToNear('ca16_client_list')).catch(e => String(e).slice(0, 100));
const pu = await L.page.evaluate(() => window.__test.interact('ca16_client_list')).catch(e => String(e).slice(0, 100));
await sleep(900);
const fi = await recvInfo('ca16_handover_folder');
let lab = [], pk2 = null, act2 = null;
for (const [cx, cy] of [[(fi.left + fi.right) / 2, fi.bottom + 14], [(fi.left + fi.right) / 2, fi.top - 14], [fi.left - 14, (fi.top + fi.bottom) / 2], [fi.right + 14, (fi.top + fi.bottom) / 2]]) {
  await L.page.evaluate(([x, y]) => window.__test.moveTo(x, y), [cx, cy]).catch(() => {});
  await sleep(400);
  lab = await menuLabels('ca16_client_list');
  pk2 = lab.find(l => /put in/i.test(l) && /folder/i.test(l));
  if (pk2) break;
}
if (pk2) act2 = await L.page.evaluate(([i, p]) => window.__test.inventoryAct(i, p), ['ca16_client_list', pk2]).catch(e => String(e).slice(0, 100));
await sleep(1500);
const w2done = await waitG('ca16_w2_done', true, 30);
const gS = await globalsSnap();
step('g5-printout-into-folder', gS.ca16_list_to === 'folder', { pickup: pu?.ok ?? pu, labels: lab, pick: pk2, act: act2?.ok ?? act2, listTo: gS.ca16_list_to, done: w2done, choice: gS.ca16_craig_choice });
await shot('q8_printout_in_folder');
}
  // route 1 after W2: the second sort at the kiosk, then the final gate
  await closeAll();
  await L.page.evaluate(() => window.__test.enterRoom('training_room')).catch(() => {});
  await sleep(3000);
  await openKiosk();
  await advance(async () => (await wid()) === 'concern-form' || (await cfVisible()) || (await wid()) === 'inbox-triage', 60);
  if ((await wid()) === 'concern-form' || (await cfVisible())) await runConcern('sort2', ['fc_offer_what', 'fc_offer_when', 'fc_offer_where'], ['cc_ross']);
  const tw2 = await advance(async () => (await wid()) === 'inbox-triage', 60);
  if (tw2) await sortAll('sort2');
  let btns3 = [];
  for (let i = 0; i < 60; i++) { btns3 = await visBtns(); if (btns3.some(b => /^(carry on|finish)$/i.test(b))) break; await sleep(700); }
  await shot('gate_final');
  rec('gate_final', await bodyText());
  step('h0-final-gate', btns3.some(b => /^(carry on|finish)$/i.test(b)), { btns3 });
  if (btns3.some(b => /^carry on$/i.test(b))) await carryOn();
  await finale();
}
await L.browser.close();
fs.writeFileSync(`${out}/${pfx}proof_steps.json`, JSON.stringify(res, null, 1));
console.log(`ROUTE ${ROUTE} DONE errs`, JSON.stringify(res.errs).slice(0, 300));
process.exit(0);
