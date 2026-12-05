// ca16 R5 C16 live proof: VARIANT=F (full, normal route) or D (defend twin). Env HOLD (s in training room, default 200), CRAIG=route|join|change, BIN=1|0, UNSAFE=1. Usage: node ca16-r5-c16-proof.mjs <gid> <port> <outDir>. Helper prefix copied from ca16-r2-variants.mjs.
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
      { const opts = await L.page.evaluate(() => [...document.querySelectorAll('.epr-sbx-option-label')].map(e => e.innerText.trim().slice(0, 80))).catch(() => []); (globalThis.__sbxLog ||= []).push(opts); const ix = Math.min(Number(process.env.SBX_IDX || 0), Math.max(0, opts.length - 1)); await L.page.locator('.epr-sbx-option-label').nth(ix).click().catch(() => {}); }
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


// ── R2 variants body ──
const V = process.env.VARIANT;
const items = [['ca16_ross_mug', 'ca16_ross_box', /box/i], ['ca16_ross_photo', 'ca16_ross_box', /box/i], ['ca16_ross_usb', 'ca16_it_returns', /returns/i], ['ca16_ross_pass', 'ca16_it_returns', /returns/i], ['ca16_ross_notes', 'ca16_handover_folder', /folder/i]];
const menuLabels = async id => { const o = await L.page.evaluate(i => window.__test.openInventoryItem(i), id).catch(e => ({ err: String(e).slice(0, 100) })); const l = (o?.menu?.items || o?.menu || []).map?.(x => x.label ?? x) ?? []; await L.page.evaluate(() => window.closeInteractionMenu?.()).catch(() => {}); return l; };
const recvInfo = rid => L.page.evaluate(i => { const s = Object.values(window.rooms.open_plan.objects).find(o => (o.scenarioData?.id || o.objectId) === i); if (!s) return null; const b = s.getBounds(); return { x: Math.round(s.x), y: Math.round(s.y), left: Math.round(b.left), right: Math.round(b.right), top: Math.round(b.top), bottom: Math.round(b.bottom), active: s.active, visible: s.visible, interactable: !!s.interactable }; }, rid).catch(() => null);
const visBtns = () => L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.innerText.trim())).catch(() => []);
const npcAt = id => L.page.evaluate(i => { const c = window.__test.roomContents(window.player.roomId || window.currentPlayerRoom || 'training_room'); const n = (c.npcs || []).find(x => x.id === i); return n ? { x: Math.round(n.x), y: Math.round(n.y), visible: n.visible } : null; }, id).catch(() => null);
const npcAnywhere = async id => { for (const r of ['training_room', 'open_plan']) { const p = await L.page.evaluate(([i, room]) => { try { const n = (window.__test.roomContents(room).npcs || []).find(x => x.id === i); return n ? { x: Math.round(n.x), y: Math.round(n.y), visible: n.visible, room } : null; } catch (e) { return null; } }, [id, r]).catch(() => null); if (p) return p; } return null; };
const waitBark = async (npc, re, secs) => { for (let i = 0; i < secs * 2; i++) { const b = (await barks()).find(x => x.npc === npc && re.test(x.text)); if (b) return b; await sleep(500); } return null; };
const hook2 = () => L.page.evaluate(() => {
  if (window.__speaks) return; window.__speaks = [];
  const ns = window.npcNeedsSystem, o = ns._speak.bind(ns);
  ns._speak = (npcId, line, until, info) => { try { window.__speaks.push({ t: Math.round(performance.now()), npc: npcId, text: String(line).slice(0, 80), durMs: Math.round(until - ns.clockMs), knot: info?.knot || null, overheard: !!info?.overheard }); } catch (e) {} return o(npcId, line, until, info); };
  const bs = window.barkSystem; if (bs._renderBark && !bs.__rwrap) { bs.__rwrap = true; window.__renders = []; const ro = bs._renderBark.bind(bs); bs._renderBark = p => { window.__renders.push({ t: Math.round(performance.now()), npc: p?.npcId, text: String(p?.message || p?.text || '').slice(0, 80), convOpen: !!window.__test.getState?.()?.dialogue }); return ro(p); }; }
  const ed = window.eventDispatcher; if (ed?.on) { window.__ev = []; for (const p of ['npc_chatted:ca16_op_cooler', 'room_entered:open_plan']) ed.on(p, d => window.__ev.push({ t: Math.round(performance.now()), p, lineId: d?.lineId || null })); }
}).catch(e => String(e));
const speaks = () => L.page.evaluate(() => window.__speaks || []).catch(() => []);
const renders = () => L.page.evaluate(() => window.__renders || []).catch(() => []);
const nowT = () => L.page.evaluate(() => Math.round(performance.now())).catch(() => null);
const tex = () => L.page.evaluate(() => ({ tex: window.player?.texture?.key ?? null, room: window.currentPlayerRoom || window.player?.roomId || null })).catch(() => ({}));
const gsel = async re => Object.fromEntries(Object.entries(await globalsSnap()).filter(([k]) => re.test(k)));
const kioskToGate = async () => {
// kiosk to the gate (same path as ca16-full-x-proof)
await openKiosk();
const onBoard = await advance(async () => (await wid()) === 'reply-board', 90);
if (onBoard) { await driveBoard(90); await sleep(1500); }
await openKiosk();
await advance(async () => (await wid()) === 'concern-form' || (await cfVisible()) || (await wid()) === 'inbox-triage', 60);
if ((await wid()) === 'concern-form' || (await cfVisible())) await runConcern('full', ['fc_offer_what', 'fc_offer_when', 'fc_offer_where'], ['cc_ross']);
const tw = await advance(async () => (await wid()) === 'inbox-triage', 60);
const ts = tw ? await triStart() : { msgs: [] };
for (const m of ts.msgs) { await triVerdict(m, m.id === 'e16_offer' ? 'delete' : 'report'); await triNext(); }
let btns = [];
for (let i = 0; i < 60; i++) { btns = await L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.innerText.trim())); if (btns.some(b => /^(be ross for a minute|go out to the office)/i.test(b))) break; await sleep(700); }
await shot('p2_gate');
step('b-gate', btns.some(b => /^(be ross for a minute|go out to the office)/i.test(b)), { btns });
};
const place = async (id, recv, re) => {
  const rb0 = await recvInfo(recv);
  const cands = rb0 ? [[(rb0.left + rb0.right) / 2, rb0.bottom + 14], [(rb0.left + rb0.right) / 2, rb0.top - 14], [rb0.left - 14, (rb0.top + rb0.bottom) / 2], [rb0.right + 14, (rb0.top + rb0.bottom) / 2]] : [];
  let pick = null, act = null;
  for (const [cx, cy] of cands) {
    await L.page.evaluate(([x, y]) => window.__test.moveTo(x, y), [cx, cy]).catch(() => {});
    await sleep(400);
    const labels = await menuLabels(id);
    pick = labels.find(l => /put in/i.test(l) && re.test(l));
    if (pick) break;
  }
  if (pick) act = await L.page.evaluate(([i, p]) => window.__test.inventoryAct(i, p), [id, pick]).catch(e => String(e).slice(0, 100));
  await sleep(900);
  return { id, recv, pick, ok: act?.ok ?? act };
};
const pickUp = async id => { await L.page.evaluate(i => window.__test.moveToNear(i), id).catch(() => {}); const it = await L.page.evaluate(i => window.__test.interact(i), id).catch(e => String(e).slice(0, 100)); await sleep(700); return it?.ok ?? it; };
const lookUp = async tag => {
  const lu = await clickBtnRe('^(be ross for a minute|go out to the office)');
  const on = await waitG(tag, true, 25);
  await sleep(1500); await closeAll();
  return { clicked: lu, live: on };
};
const afterW1ToCorner = async () => {
  await sleep(3000);
  await L.page.evaluate(() => window.__test.enterRoom('training_room')).catch(() => {});
  await sleep(2500);
  await openKiosk();
  let btn2 = [];
  for (let i = 0; i < 60; i++) {
    btn2 = await visBtns();
    if (btn2.some(b => /^(be ross for a minute|go out to the office)/i.test(b))) break;
    if ((await wid()) === 'reply-board') { await driveBoard(90); await sleep(1500); continue; }
    await advance(async () => false, 1); await sleep(700);
  }
  step('corner-gate', btn2.some(b => /^(be ross for a minute|go out to the office)/i.test(b)), { btns: btn2 });
};
const timerInfo = () => L.page.evaluate(() => { try { return JSON.stringify(window.scenarioTimerDispatcher?.exportState?.() ?? null).slice(0, 600); } catch (e) { return String(e).slice(0, 100); } }).catch(() => null);

const watch = () => L.page.evaluate(() => {
  if (window.__txt) return; window.__txt = []; window.__rb = [];
  const seen = new Set();
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) { const t = String(n.innerText || n.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 300); if (t && !seen.has(t)) { seen.add(t); window.__txt.push({ t: Math.round(performance.now()), s: t }); } } }).observe(document.body, { childList: true, subtree: true });
  let last = '';
  setInterval(() => { const e = document.querySelector('.rb-body'); if (e) { const s = e.innerText.replace(/\n+/g, ' | '); if (s !== last) { last = s; window.__rb.push({ t: Math.round(performance.now()), s: s.slice(0, 900) }); } } }, 300);
}).catch(() => {});
const txts = re => L.page.evaluate(r => (window.__txt || []).filter(x => new RegExp(r, 'i').test(x.s)).map(x => x.s), re.source).catch(() => []);
const rb = () => L.page.evaluate(() => window.__rb || []).catch(() => []);
const W1 = () => gsel(/ca16_w1|desk_show/);
const mode = process.env.VARIANT || 'F';
const hold = Number(process.env.HOLD ?? 200);
const craigPick = process.env.CRAIG || 'route';
const evid = {};
await boot(twinGid);
await hook(); await hook2(); await watch();
await closeBrief();
const kioskPath = async () => {
  await openKiosk();
  const onBoard = await advance(async () => (await wid()) === 'reply-board', 90);
  if (onBoard) { await driveBoard(90); await sleep(1500); }
  const rbs = await rb();
  evid.replyBoard = rbs.map(x => x.s);
  await shot('g_reply_board_end');
  await openKiosk();
  await advance(async () => (await wid()) === 'concern-form' || (await cfVisible()) || (await wid()) === 'inbox-triage', 60);
  if ((await wid()) === 'concern-form' || (await cfVisible())) { evid.concern = await runConcern('full', ['fc_offer_what', 'fc_offer_when', 'fc_offer_where', 'fc_care_what'], ['cc_ross']); }
  const tw = await advance(async () => (await wid()) === 'inbox-triage', 60);
  const ts = tw ? await triStart() : { msgs: [] };
  for (const m of ts.msgs) { await triVerdict(m, process.env.UNSAFE === '1' ? 'trust' : (m.id === 'e16_offer' ? 'delete' : 'report')); await triNext(); }
};
if (mode === 'F' || mode === 'FG') {
  await kioskPath();
  let btns = [];
  for (let i = 0; i < 60; i++) { btns = await visBtns(); if (btns.some(b => /^be ross for a minute/i.test(b))) break; await sleep(700); }
  const gateText = await bodyText();
  await shot('c_kiosk_gate');
  evid.gateText = gateText.slice(0, 900);
  step('c-kiosk-names-open-plan-office', /open-plan office/i.test(gateText), { btns, snippet: (gateText.match(/.{0,120}open-plan.{0,120}/i) || [''])[0] });
  const nb = (await barks()).length;
  const l1 = await lookUp('ca16_w1_live');
  step('w1-be-ross', l1.live, { ...l1, g: await W1() });
  await L.page.evaluate(() => window.__test.enterRoom('training_room')).catch(() => {});
  // a: hold in the training room
  const tHold = Date.now();
  const snaps = [];
  while (Date.now() - tHold < hold * 1000) { await sleep(20000); snaps.push({ s: Math.round((Date.now() - tHold) / 1000), g: await W1(), room: (await tex()).room }); }
  const gHold = await W1();
  const tInfo = await timerInfo();
  const warnHold = await txts(/Ross will be heading|Ross is picking up|Last chance/);
  const barkHold = (await barks()).slice(nb).filter(b => /ross/i.test(b.npc || ''));
  await shot('a_after_hold_training_room');
  step('a-hold-no-timer-fires', hold < 150 ? null : (!gHold.ca16_w1_done && !gHold.ca16_w1_placed && !gHold.ca16_w1_seen && warnHold.length === 0), { holdSecs: hold, gHold, snaps, timers: tInfo, hints: warnHold, rossBarks: barkHold });
  const objsHold = await L.page.evaluate(() => { try { return (window.__test.roomContents('open_plan').objects || []).filter(o => /ca16_ross/.test(o.id || '')).map(o => ({ id: o.id, visible: o.visible })); } catch (e) { return String(e).slice(0, 80); } });
  // normal route: walk in, place all five
  await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
  await sleep(2500);
  const tIn = Date.now();
  const gSeen = await W1();
  const tInfo2 = await timerInfo();
  step('a2-seen-arms-timers', gSeen.ca16_w1_seen === true && !gSeen.ca16_w1_done, { gSeen, timers: tInfo2, deskObjsBefore: objsHold });
  const openWait = Number(process.env.OPENWAIT ?? 0);
  if (openWait > 0) {
    // s4: stay in open_plan without placing; warn1 (120 s) and warn2 (140 s) must both fire, the cap (150 s) must not yet
    await sleep(openWait * 1000);
    const w1 = await txts(/Ross will be heading/), w2 = await txts(/Ross is picking up|Last chance/);
    await shot('s4_warn2_fired');
    step('s4-warn2-fires-without-placing', w1.length > 0 && w2.length > 0 && !(await W1()).ca16_w1_placed, { secsInOpenPlan: Math.round((Date.now() - tIn) / 1000), warn1: w1, warn2: w2, g: await W1(), timers: await timerInfo() });
  }
  for (const [id] of items) await pickUp(id);
  const put = [];
  for (const it of items) put.push(await place(...it));
  await shot('b_all_placed');
  const gPl = await W1();
  step('w1-normal-route-placed', openWait > 0 ? null : put.every(p => p.pick && p.ok === true), { put, g: gPl, secsInOpenPlan: Math.round((Date.now() - tIn) / 1000) });
  const done = await waitG('ca16_w1_done', true, 60);
  await sleep(2000);
  await shot('f_task_complete');
  step('w1-done', done, { g: await W1() });
  const tc = await txts(/Task Complete|desk is cleared|cleared/);
  step('f-task-complete-completionText', tc.some(s => /Ross's desk is cleared/.test(s)) && !tc.some(s => /When the kiosk sends you/.test(s)), { texts: tc.slice(0, 6) });
  await sleep(25000); // past warn2's would-be 140 s is not reached; confirm no last-chance toast
  const lastChance = await txts(/Last chance|picking up his bag/);
  step('b-last-chance-not-fired', openWait > 0 ? null : lastChance.length === 0, { secsInOpenPlan: Math.round((Date.now() - tIn) / 1000), texts: lastChance });
  // W2 corner
  await closeAll();
  await afterW1ToCorner();
  const l2 = await lookUp('ca16_w2_live');
  step('w2-go-out', l2.live, l2);
  await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
  await sleep(2000);
  // i: copier printout
  const nb2 = (await barks()).length;
  const listVis = await L.page.evaluate(() => { try { return (window.__test.roomContents('open_plan').objects || []).filter(o => /ca16_client_list/.test(o.id || '')).map(o => ({ id: o.id, visible: o.visible })); } catch (e) { return 'err'; } });
  let obs = null;
  const got = process.env.BIN !== '0' ? await pickUp('ca16_client_list') : 'left on the copier (not picked up)';
  obs = await txts(/printout|client list/);
  await shot('i1_picked_printout');
  if (process.env.BIN !== '0') {
    const binId = process.env.BINID || 'ca16_copier_bin';
    const t0txt = await L.page.evaluate(() => (window.__txt || []).length);
    const pl = await place('ca16_client_list', binId, /bin|waste/i);
    await sleep(3000);
    const after = await L.page.evaluate(n => (window.__txt || []).slice(n).map(x => x.s), t0txt);
    const nobody = after.filter(x => /^(Task Complete|Objective Complete!) .*Nobody walking past can read it now.* ×$/.test(x));   // one toast is recorded twice (container with its close mark, inner text): count the container only
    const hintOnly = after.filter(x => /The printout goes into the confidential bin/.test(x));
    await shot('i2_after_bin_' + binId);
    step('i-bin-single-message-' + binId, pl.pick && nobody.length === 1 && hintOnly.length === 0 && after.some(x => /Task Complete|printout is dealt with/i.test(x)), { listVis, got, pl, newToastsAfterDrop: after.slice(0, 8), observations: obs, g: await gsel(/ca16_list|ca16_w2/) });
  } else {
    const nb3 = (await barks()).length;
    const found0 = false;
    step('i-leave-deferred', null, { listVis, observations: obs });
  }
  // h: Craig
  const nB0 = (await barks()).length;
  await L.page.evaluate(() => window.__test.moveToNear('ca16_op_cooler')).catch(() => {});
  let ask = null;
  for (let i = 0; i < 100 && !ask; i++) { await sleep(1000); ask = (await barks()).slice(nB0).find(b => b.npc === 'craig_pickering' && /what do you reckon/i.test(b.text)); }
  const lines = [];
  await L.page.evaluate(() => window.__test.moveToNear('craig_pickering')).catch(() => {});
  await L.page.evaluate(() => window.__test.interact('craig_pickering')).catch(() => {});
  await sleep(1500);
  const rx = { route: /manager|take it|report/i, join: /heard that|too/i, change: /week|how's/i }[craigPick];
  for (let k = 0; k < 40; k++) {
    const d = await dialogue();
    if (!d) break;
    if (d.text && lines[lines.length - 1]?.text !== String(d.text).slice(0, 300)) lines.push({ speaker: d.speaker ?? null, text: String(d.text).slice(0, 300) });
    if (d.awaitingChoice) {
      const opts = (d.choices || []).map(c => String(c.text ?? c.label ?? c));
      lines.push({ options: opts });
      let idx = opts.findIndex(o => rx.test(o));
      if (idx < 0) { lines.push({ note: 'no match; first option' }); idx = 0; }
      const label = opts[idx].replace(/^\d+\.\s*/, '').slice(0, 40);
      lines.push({ choice: label });
      await L.page.evaluate(p => window.__test.minigame.choose(p), '^' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 30)).catch(() => {});
      await sleep(700);
    } else { await L.page.evaluate(() => window.__test.waitForDialogue?.({ timeoutMs: 4000 })).catch(() => {}); await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {}); await sleep(500); }
  }
  await shot('h_craig_done');
  await closeAll();
  step('h-craig-' + craigPick, null, { lines, g: await gsel(/ca16_craig|ca16_w2/) });
  evid.craigLines = lines;
  if (process.env.BIN === '0') {
    const found = await waitG('ca16_list_to', 'found', 150);
    const sb = (await barks()).slice(nB0).filter(b => b.npc === 'sofia_marchetti');
    await shot('i3_left_sofia_finds');
    step('i-leave-sofia-finds', found, { sofia: sb, g: await gsel(/ca16_list|ca16_w2/) });
  }
  await waitG('ca16_w2_done', true, 60);
  await sleep(3000);
  const tc2 = await txts(/Task Complete|You answered Craig|printout is dealt/);
  step('f2-task-complete-w2', tc2.length > 0, { tc2 });
}
if (mode === 'G' || mode === 'FG') {
  await L.page.evaluate(() => { if (window.__keepWrap) return; window.__keepWrap = true; window.__keepToasts = 0; const o = window.gameAlert; window.gameAlert = (...a) => { if (/go back to the kiosk/i.test(String(a[0]))) window.__keepToasts++; return o?.apply(window, a); }; });
  const seenKeys = new Set();
  let concernDone = false, keepClicked = false;
  for (let it = 0; it < 80 && !keepClicked; it++) {
    const w = await wid();
    const btns = await visBtns();
    const bt = await bodyText();
    const key = btns.join('|') + '#' + (w || '');
    if (!seenKeys.has(key)) { seenKeys.add(key); step('G-state-' + it, null, { w, btns, body: bt.slice(0, 300) }); }
    if (!concernDone && btns.some(b => /^open the form$/i.test(b))) { await clickBtnRe('^open the form$'); await sleep(1500); continue; }
    if (!concernDone && ((await cfVisible()) || w === 'concern-form')) { evid.concern = await runConcern('full', ['fc_offer_what', 'fc_offer_when', 'fc_offer_where', 'fc_care_what'], ['cc_ross']); concernDone = true; continue; }
    if (btns.some(b => /^(finish|continue|next|open the inbox)$/i.test(b)) && w !== 'inbox-triage') { await clickBtnRe('^(finish|continue|next|open the inbox)$'); await sleep(1200); continue; }
    if (w === 'inbox-triage' && btns.some(b => /^finish$/i.test(b))) { await clickBtnRe('^finish$'); await sleep(1500); continue; }
    if (w === 'inbox-triage') { const ts = await triStart(); for (const m of ts.msgs) { await triVerdict(m, m.id === 'e16_offer' ? 'delete' : 'report'); await triNext(); } continue; }
    if (btns.some(b => /go to niamh/i.test(b))) {
      await shot('d_stepaway_card');
      step('d-niamh-pointer-training-room', /Niamh Doherty at her desk in the training room/i.test(bt) && !/Niamh[^|]{0,120}open-plan/i.test(bt), { snippet: (bt.match(/.{0,60}Niamh Doherty at her.{0,160}/i) || [''])[0] });
      await clickBtnRe("go to niamh"); await sleep(2000); await closeAll();
      await talk('kit_niamh_doherty', 'niamh'); await sleep(1500);
      await openKiosk(); continue;
    }
    if (btns.some(b => /keep looking around/i.test(b))) {
      await shot('k_debrief_choice');
      await clickBtnRe('^keep looking around'); await sleep(2500);
      const hint = await txts(/go back to the kiosk/);
      await shot('k_after_keep');
      const cnt1 = await L.page.evaluate(() => window.__keepToasts || 0);
      step('k-keep-looking-pointer-toast', hint.length > 0 && cnt1 === 1, { hint, count: cnt1 });
      // second time: open the kiosk and close it again; the question returns and Keep must not toast again
      await closeAll(); await sleep(1000);
      await openKiosk(); await sleep(2000); await closeAll();
      let again = false;
      for (let q = 0; q < 20 && !again; q++) { again = (await visBtns()).some(b => /keep looking around/i.test(b)); if (!again) await sleep(700); }
      if (again) { await shot('k2_question_again'); await clickBtnRe('^keep looking around'); await sleep(3000); }
      const cnt2 = await L.page.evaluate(() => window.__keepToasts || 0);
      step('k2-keep-again-no-second-toast', again && cnt2 === 1, { askedAgain: again, countAfterSecond: cnt2 });
      keepClicked = true; break;
    }
    if (!w) await openKiosk(); else await advance(async () => false, 1);
    await sleep(800);
  }
  if (evid.concern) {
    const fb = [...(evid.concern.feedbackWithVerdict || []), ...(evid.concern.feedbackFactsOnly || [])];
    step('j-concern-care-no-good', fb.length > 0 && !fb.some(x => /^good\./i.test(x.trim())), { feedbackWithVerdict: evid.concern.feedbackWithVerdict, feedbackFactsOnly: evid.concern.feedbackFactsOnly });
  }
}
evid.sbx = globalThis.__sbxLog || null;
fs.writeFileSync(`${out}/variant_${mode}_${process.env.TAG || ''}.json`, JSON.stringify({ res, evid, txt: await L.page.evaluate(() => window.__txt || []).catch(() => []), rb: await rb(), barks: await barks() }, null, 1));
await L.browser.close();
console.log('DONE errs', JSON.stringify(res.errs).slice(0, 300));
process.exit(0);
