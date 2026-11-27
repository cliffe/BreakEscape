// Live proof (CA0 caepfix review fixes): ca16 twin, LEND route to Anjali sign-off, and whether Niamh work_fail can fire after the lockout resolves.
//   node ca16-lend-proof.mjs <twinGid> <port> <outDir>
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

if (process.env.RELOAD_ONLY) {   // after a finished lend run: reload the same game, watch Niamh for 150 s
  await boot(twinGid); await closeBrief(); await hook();
  step('r0-state-after-reload', null, { state: await stateKeys() });
  await sleep(150000);
  const b = await barks();
  step('r1-barks-after-reload', null, { nothingWorking: b.filter(x => /nothing working/i.test(x.text)).length, all: b });
  await shot('40_after_reload_watch');
  await L.browser.close(); process.exit(0);
}
await boot(twinGid);   // argument is the FULL game id (the Look up gate exists only there)
await closeBrief();
await hook();
const k0 = await openKiosk();
const onBoard = await advance(async () => (await wid()) === 'reply-board', 90);
if (onBoard) { await driveBoard(90); await sleep(1500); }
await openKiosk();
await advance(async () => (await wid()) === 'concern-form' || (await cfVisible()) || (await wid()) === 'inbox-triage', 60);
if ((await wid()) === 'concern-form' || (await cfVisible())) await runConcern('full', ['fc_offer_what', 'fc_offer_when', 'fc_offer_where'], ['cc_ross']);
const tw = await advance(async () => (await wid()) === 'inbox-triage', 60);
const ts = tw ? await triStart() : { msgs: [] };
for (const m of ts.msgs) { await triVerdict(m, m.id === 'e16_offer' ? 'delete' : 'report'); await triNext(); }
await sleep(1000);
// The gate: Look up (not Carry on), which starts Niamh's lockout.
let lookUp = null;
for (let i = 0; i < 60 && !lookUp; i++) { lookUp = await clickBtnRe('^look up'); if (!lookUp) await sleep(700); }
if (!lookUp) { await shot('29_no_lookup'); step('1a-buttons', null, { btns: await L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.innerText.trim())), body: (await bodyText()).slice(0, 900) }); }
step('1-look-up-clicked', !!lookUp, { button: lookUp, state: await stateKeys() });
const outSet = await waitG('kit_ca16_out', true, 20);
step('1b-kit_ca16_out-set', outSet, { state: await stateKeys() });
await closeAll(); await sleep(1500);
const there = await waitG('kit_ca16_there', true, 90);
await shot('30_niamh_there');
step('2-niamh-came-over', there, { state: await stateKeys(), barks: await barks() });
// Talk to Niamh and lend.
const mv = await L.page.evaluate(() => window.__test.moveToNear('kit_niamh_doherty')).catch(e => String(e));
const it = await L.page.evaluate(() => window.__test.interact('kit_niamh_doherty')).catch(e => String(e));
await sleep(1500);
const lines = [];
for (let k = 0; k < 20; k++) {
  const d = await dialogue();
  if (!d) break;
  if (d.text && lines[lines.length - 1]?.text !== String(d.text).slice(0, 300)) lines.push({ text: String(d.text).slice(0, 300) });
  if (d.awaitingChoice) {
    const opts = (d.choices || []).map(c => String(c.text ?? c.label ?? c));
    lines.push({ options: opts });
    await shot('31_niamh_choices');
    await L.page.evaluate(() => window.__test.minigame.choose('^Go on, take mine')).catch(() => {});
    await sleep(900);
  } else {
    await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {});
    await sleep(500);
  }
}
await closeAll();
let g = await globalsSnap();
step('3-lent', g.kit_ca16_signin_choice === 'lend', { mv: mv?.ok ?? mv, it: it?.ok ?? it, lines, state: await stateKeys() });
const done = await waitG('kit_ca16_done', true, 40);
step('3b-done', done, { state: await stateKeys() });
// Does Niamh's work_fail bark fire again? Watch 150 s after done (her work need is set to 90 on done).
const t0 = await barks();
await sleep(150000);
const t1 = await barks();
const fails = t1.filter(b => /nothing working/i.test(b.text));
step('4-work_fail-barks-over-whole-run', null, { nothingWorkingCount: fails.length, allNiamhBarks: t1.filter(b => /niamh/i.test(String(b.npc))), barksAtDone: t0.length });
// Anjali sign-off on the lend route.
const doneKeys = await defendDoneKeys();
await closeAll(); await closeEnd(); await closeAll();
const a1 = await talk('anjali_rao', 'lend');
await shot('32_anjali_lend_signoff');
const txt = a1.lines.map(l => l.text).filter(Boolean).join(' | ');
step('5-anjali-lend-signoff', /Lending a login feels kind/.test(txt) && !/kept your sign-in to yourself/.test(txt) && !/held the line/.test(txt),
  { lines: a1.lines, interact: a1.interact, doneKeys, state: await stateKeys() });
fs.writeFileSync(`${out}/ca16_lend_result.json`, JSON.stringify({ res, anjali: a1.lines, barks: await barks() }, null, 1));
await L.browser.close();
console.log('LEND DONE errs', JSON.stringify(res.errs).slice(0, 300));
