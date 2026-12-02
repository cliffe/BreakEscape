// ca16 step e live driver (runs 2-7 + follow-up). env: HOLD=none|placed|leaving HOLDSECS=<n>, PATHBLOCK=1, NEXTDOOR=1, RUNTAG=<name>, VARIANT unused. node ca16-step-e.mjs <gid> <port> <outDir>
// Real-path run of the ca16 W1 beat: Look up, five put-ins, Ross walks in, goodbye, walk-out, W1 done, kiosk return.
import fs from 'node:fs';
import { sleep } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca16-r2/tools/playtest/ca0_proofs/_pl.mjs';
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
for (let i = 0; i < 60; i++) { btns = await L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.innerText.trim())); if (btns.some(b => /^look up/i.test(b))) break; await sleep(700); }
await shot('p2_gate');
step('b-gate', btns.some(b => /^look up/i.test(b)), { btns });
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
  const lu = await clickBtnRe('^look up');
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
    if (btn2.some(b => /^look up/i.test(b))) break;
    if ((await wid()) === 'reply-board') { await driveBoard(90); await sleep(1500); continue; }
    await advance(async () => false, 1); await sleep(700);
  }
  step('corner-gate', btn2.some(b => /^look up/i.test(b)), { btns: btn2 });
};
const timerInfo = () => L.page.evaluate(() => { try { return JSON.stringify(window.scenarioTimerDispatcher?.exportState?.() ?? null).slice(0, 600); } catch (e) { return String(e).slice(0, 100); } }).catch(() => null);


// ── step e runs 2-7: env HOLD=none|placed|leaving, PATHBLOCK=1, NEXTDOOR=1, RUNTAG=<name> ──
const HOLD = process.env.HOLD || 'none';
const PATHBLOCK = process.env.PATHBLOCK === '1';
const NEXTDOOR = process.env.NEXTDOOR === '1';
const tag = process.env.RUNTAG || 'run';
const samp = [];
const ev = {};
const gWanted = /^ca16_(w1_live|w1_placed|w1_done|ross_walking|ross_out|ross_leaving|in_op|box_sealed_show|desk_show)$/;
let t0 = 0;
const T = () => Math.round(Date.now() - t0) / 1000;
const boxInfo = () => recvInfo('ca16_ross_box_sealed');

// Hold a chat with Craig open for `secs`. Sets H.open once a dialogue is up.
const chatHold = async (label, secs, H) => {
  const r = { label, dialogueUp: false, which: null, openedAt: null, closedAt: null, mv: null, it: null };
  r.mv = await L.page.evaluate(() => window.__test.moveToNear('craig_pickering')).then(x => x?.ok ?? x, e => String(e).slice(0, 120));
  r.it = await L.page.evaluate(() => window.__test.interact('craig_pickering')).then(x => x?.ok ?? x, e => String(e).slice(0, 120));
  for (let k = 0; k < 12 && !r.dialogueUp; k++) {
    await sleep(400);
    const d = await dialogue();
    if (d) { r.dialogueUp = true; for (let c = 0; c < 6; c++) { const dd = await dialogue(); if (!dd || dd.awaitingChoice) break; await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {}); await sleep(500); } }
  }
  r.which = await wid();
  r.openedAt = T();
  if (H) H.open = r.dialogueUp;
  await shot(`${tag}_${label}_chat_open`);
  await sleep(secs * 1000);
  await closeAll();
  r.closedAt = T();
  ev[label] = r;
  return r;
};

// Stand the learner on Ross's route about 3 tiles ahead of him, once his walk-in has started.
const blockPath = async () => {
  const r = {};
  const a = await npcAnywhere('ross_garside');
  await sleep(900);
  const b = await npcAnywhere('ross_garside');
  r.p0 = a; r.p1 = b;
  if (a && b) {
    const dx = b.x - a.x, dy = b.y - a.y, ln = Math.hypot(dx, dy) || 1;
    const tx = Math.round(b.x + (dx / ln) * 90), ty = Math.round(b.y + (dy / ln) * 90);
    r.target = [tx, ty];
    r.mv = await L.page.evaluate(([x, y]) => window.__test.moveTo(x, y), [tx, ty]).then(x => x?.ok ?? x, e => String(e).slice(0, 120));
  }
  r.tAt = T();
  ev.pathblock = r;
  return r;
};

await boot(twinGid);
await hook(); await hook2();
await L.page.evaluate(() => {
  window.__rooms = []; const ed = window.eventDispatcher, t = () => Math.round(performance.now());
  const feet = () => { const b = window.player?.body; return b ? [Math.round(b.x + b.width / 2), Math.round(b.y + b.height)] : null; };
  ed.on('room_entered', d => window.__rooms.push({ t: t(), ev: 'room_entered', room: d?.roomId, prev: d?.previousRoom, feet: feet() }));
  ed.on('global_variable_changed:ca16_in_op', d => window.__rooms.push({ t: t(), ev: 'in_op', value: d?.value, feet: feet() }));
  let last = ''; setInterval(() => { const k = `${window.currentPlayerRoom}|${window.globalVars?.ca16_in_op}`; if (k !== last) { last = k; window.__rooms.push({ t: t(), ev: 'poll', room: window.currentPlayerRoom, in_op: window.globalVars?.ca16_in_op, feet: feet() }); } }, 200);
}).catch(() => {});
await kioskToGate();
const l1 = await lookUp('ca16_w1_live');
step('e-w1-lookup', l1.live, l1);
await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
await sleep(2000);
for (const [id] of items) await pickUp(id);
const put = [];
for (const it of items.slice(0, 4)) put.push(await place(...it));
step('e-put-in-first-four', put.every(p => p.pick && p.ok === true), { put });

let holdP = null, leavingHoldP = null, pathP = null;
t0 = Date.now();
let put5 = null;
const HOLDSECS = Number(process.env.HOLDSECS || 10);
// The fifth put-in, fired as the engine fires it (item-drop.js:609) so it can happen with a chat open: a real
// drop cannot, because the inventory menu is not reachable while a minigame is up. The scenario's own mappings
// do the rest (the fifth *_to global, then ca16_w1_placed).
const dropFifth = () => L.page.evaluate(() => { window.eventDispatcher.emit('item_dropped:ca16_ross_notes', { itemId: 'ca16_ross_notes', roomId: 'open_plan', into: 'ca16_handover_folder' }); return true; });
const chatState = () => L.page.evaluate(() => ({ minigame: !!window.MinigameFramework?.currentMinigame, which: window.__test.minigame.which?.() ?? null })).catch(() => null);
if (HOLD === 'placed') {
  // Open a chat with Craig, then place the fifth item while it is open.
  const H = { open: false };
  holdP = chatHold('hold_placed', HOLDSECS, H);
  for (let k = 0; k < 60 && !H.open; k++) await sleep(250);
  ev.chat_before_place = await chatState();
  put5 = { ok: await dropFifth(), via: 'item_dropped event with chat open' };
  ev.placed_wall_ms = Date.now() - t0;
} else if (NEXTDOOR) {
  // Stand at the west door first, drop the fifth item, step through at once (within 1.5 s of placed).
  const dws = await L.page.evaluate(() => window.__test.doorways('open_plan')).catch(() => null);
  ev.doorways = dws;
  const west = (dws || []).find(d => /training/.test(d.to || d.connectedRoom || '')) || null;
  ev.west = west;
  if (west && west.x != null) await L.page.evaluate(([x, y]) => window.__test.moveTo(x + 40, y), [west.x, west.y]).catch(() => {});
  await sleep(600);
  put5 = { ok: await dropFifth(), via: 'item_dropped event at the west door' };
  ev.nextdoor_enter = await L.page.evaluate(() => window.__test.enterRoom('training_room')).then(x => x?.ok ?? x, e => String(e).slice(0, 120));
  ev.nextdoor_ms = Date.now() - t0;
} else if (PATHBLOCK) {
  // Stand on Ross's recorded route first (he passes (448,102) about 4 s into the walk-in), then place.
  ev.pathblock_cands = [];
  for (const [bx, by] of [[448, 104], [458, 107], [440, 100], [461, 120]]) {
    const ok = await L.page.evaluate(([x, y]) => window.__test.moveTo(x, y), [bx, by]).then(x => x?.ok ?? x, e => String(e).slice(0, 120));
    const at = await L.page.evaluate(() => { const b = window.player.body; return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)]; });
    ev.pathblock_cands.push({ target: [bx, by], ok, at });
    if (ok === true) { ev.pathblock_stand = [bx, by]; break; }
  }
  put5 = { ok: await dropFifth(), via: 'item_dropped event while standing on the route' };
} else {
  put5 = await place(...items[4]);
}
ev.put5 = put5;
step('e-put-in-fifth', (put5.pick || put5.via) && put5.ok === true, { put5 });
await shot(`${tag}_e1_placed`);

let tPlaced = null, tWalk = null, tBye = null, tOut = null, tDone = null, tGone = null, tLeave = null, tNext = null;
const shotsTaken = new Set();
for (let i = 0; i < 440; i++) {
  const s = T();
  const g = await gsel(gWanted);
  const ros = await npcAnywhere('ross_garside');
  const ana = await npcAnywhere('anjali_rao');
  const bye = (await barks()).find(x => x.npc === 'ross_garside' && /Mind how you go/i.test(x.text));
  const box = await boxInfo();
  const pp = await L.page.evaluate(() => { const b = window.player?.body; return b ? { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2), room: window.currentPlayerRoom } : null; }).catch(() => null);
  samp.push({ s, g, pl: pp, ross: ros, anjali: ana ? { room: ana.room, visible: ana.visible, x: ana.x, y: ana.y } : null, bye: !!bye, box: box ? box : null });
  if (g.ca16_w1_placed === true && tPlaced === null) {
    tPlaced = s;
    tNext = ev.nextdoor_ms !== undefined ? ev.nextdoor_ms / 1000 : null;
  }
  if (g.ca16_ross_leaving === true && tLeave === null) { tLeave = s; if (HOLD === 'leaving') leavingHoldP = chatHold('hold_leaving', 10, null); }
  if (g.ca16_ross_walking === true && tWalk === null) tWalk = s;
  if (box && box.visible && !ev.box_probe) {
    ev.box_probe = await L.page.evaluate(() => {
      const r = window.rooms.open_plan, o = Object.values(r.objects || {}), b = o.find(x => (x.scenarioData?.id || x.objectId) === 'ca16_ross_box_sealed');
      const pos = r.position, map = r.map;
      const near = o.filter(x => x !== b && x.visible && x.getBounds).map(x => { const q = x.getBounds(); return { id: x.scenarioData?.id || x.objectId || x.name, tex: x.texture?.key, left: Math.round(q.left), right: Math.round(q.right), top: Math.round(q.top), bottom: Math.round(q.bottom) }; });
      const bb = b ? b.getBounds() : null;
      return { roomPos: pos, mapPx: map ? [map.widthInPixels, map.heightInPixels] : null, box: bb && { left: Math.round(bb.left), right: Math.round(bb.right), top: Math.round(bb.top), bottom: Math.round(bb.bottom), x: Math.round(b.x), y: Math.round(b.y), origin: [b.originX, b.originY], depth: b.depth, tex: b.texture?.key },
        overlaps: bb ? near.filter(n => n.left < bb.right && n.right > bb.left && n.top < bb.bottom && n.bottom > bb.top) : null };
    }).catch(e => String(e).slice(0, 200));
  }
  if (bye && tBye === null) tBye = s;
  if (g.ca16_ross_out === true && tOut === null) tOut = s;
  if (g.ca16_w1_done === true && tDone === null) { tDone = s; await shot(`${tag}_e2_done_state`); }
  if (tDone !== null && ros && !ros.visible && tGone === null) tGone = s;
  if (tPlaced !== null) for (const k of [1, 3, 6, 9]) if (s >= tPlaced + k && !shotsTaken.has('p' + k)) { shotsTaken.add('p' + k); await shot(`${tag}_box_placed_plus${k}s`); }
  if (tWalk !== null && s >= tWalk + 2 && !shotsTaken.has('w')) { shotsTaken.add('w'); await shot(`${tag}_e3_ross_walking`); }
  if (tDone !== null && tGone !== null) break;
  if (tDone !== null && tGone === null && s - tDone > 12) break;
  await sleep(250);
}
if (holdP) await holdP.catch(() => {});
if (leavingHoldP) await leavingHoldP.catch(() => {});
if (pathP) await pathP.catch(() => {});

const gEnd = await gsel(gWanted);
const texEnd = await tex();
step('e-ross-walks-in', tWalk !== null && samp.some(x => x.ross && x.ross.visible && tWalk !== null && x.s >= tWalk), { tWalk });
step('e-goodbye-bark', tBye !== null, { tBye, tPlaced });
step('e-walks-out-and-w1-done', gEnd.ca16_w1_done === true && tGone !== null, { tOut, tDone, tGone, g: gEnd });
step('e-sealed-box-state', null, { box_sealed_show_ever_true: samp.some(x => x.g.ca16_box_sealed_show === true), box_drawn_ever: samp.some(x => x.box && x.box.visible), sealed_box_from: samp.find(x => x.box)?.s ?? null, desk_show_end: gEnd.ca16_desk_show, info: 'INFO only' });
await shot(`${tag}_e4_after_done`);

// Timings from the samples (250 ms steps). Walk-in end = first time after the walk starts that Ross holds the same
// position for 1 s while visible. Walk-out end = first sample where he is hidden after ca16_ross_out.
const pk = r => (r ? `${r.x},${r.y}` : null);
let walkInEnd = null;
if (tWalk !== null) {
  const iW = samp.findIndex(x => x.s >= tWalk);
  for (let j = iW + 1; j < samp.length - 4; j++) {
    if (samp[j].ross && samp[j].ross.visible && [1, 2, 3, 4].every(k => pk(samp[j + k].ross) === pk(samp[j].ross))) { walkInEnd = samp[j].s; break; }
  }
}
const timings = {
  placed: tPlaced,
  walkInStart: tWalk,
  placedToWalkIn: tWalk !== null && tPlaced !== null ? Math.round((tWalk - tPlaced) * 100) / 100 : null,
  walkInEnd,
  walkInDuration: walkInEnd !== null && tWalk !== null ? Math.round((walkInEnd - tWalk) * 100) / 100 : null,
  bark: tBye,
  walkOutStart: tOut,
  barkToWalkOut: tBye !== null && tOut !== null ? Math.round((tOut - tBye) * 100) / 100 : null,
  walkOutHidden: tGone,
  walkOutDuration: tGone !== null && tOut !== null ? Math.round((tGone - tOut) * 100) / 100 : null,
  done: tDone,
  nextDoorAt: tNext,
  leavingFlagAt: tLeave,
};
ev.timings = timings;
step('e-timings', null, timings);

await sleep(1500);
await closeAll();
const corner = await afterW1ToCorner().catch(e => String(e));
await shot(`${tag}_e5_kiosk_after_return`);
const gFinal = await gsel(gWanted);
step('e-kiosk-returns-after-w1', gFinal.ca16_w1_done === true, { g: gFinal, corner: corner || null });
ev.rooms_trace = await L.page.evaluate(() => window.__rooms || []).catch(() => []);
ev.outcome = await L.page.evaluate(() => ({ task: window.objectivesManager?.getTask?.('clear_ross_desk')?.status ?? null, cleared: window.gameState?.globalVariables?.ca16_w1_cleared ?? null, leaving: window.gameState?.globalVariables?.ca16_ross_leaving ?? null, done: window.gameState?.globalVariables?.ca16_w1_done ?? null })).catch(() => null);
const minDist = samp.filter(x => x.pl && x.ross && x.ross.visible).map(x => Math.round(Math.hypot(x.pl.x - x.ross.x, x.pl.y - x.ross.y)));
ev.min_dist_learner_ross = minDist.length ? Math.min(...minDist) : null;
res.samples = samp;
res.events = ev;
res.errs = res.errs.slice(0, 20);
fs.writeFileSync(`${out}/result.json`, JSON.stringify(res, null, 1));
console.log('TIMINGS', JSON.stringify(timings));
console.log('DONE', JSON.stringify(res.steps.map(s => [s.name, s.pass])));
await L.browser.close();
process.exit(0);
