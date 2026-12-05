// R2 variants (a,b,f,d / c,g): real-path run of the ca16 room beats. VARIANT=A|B node ca16-r2-variants.mjs <gid> <port> <outDir>
// Part 1: Ross intro bark, kiosk to the gate, Look up, W1 in the open plan (Craig, Samira, put-in, Ross's goodbye). Helper prefix copied from ca16-full-x-proof.mjs.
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

await boot(twinGid);
const tReady = Date.now();
await hook(); await hook2();
if (V === 'A') {
  // a: open the kiosk within 20 s of load (before Ross's 20 s intro bark)
  const k = await openKiosk();
  const secs = Math.round((Date.now() - tReady) / 1000);
  step('a-kiosk-opened-early', (k?.ok ?? true) && secs < 20, { secsSinceReady: secs, ok: k?.ok ?? k, which: await wid() });
  await shot('a1_kiosk_early');
  // now carry the real path on to the gate: the kiosk flow takes well over 20 s
  const onBoard = await advance(async () => (await wid()) === 'reply-board', 90);
  if (onBoard) { await driveBoard(90); await sleep(1500); }
  await openKiosk();
  await advance(async () => (await wid()) === 'concern-form' || (await cfVisible()) || (await wid()) === 'inbox-triage', 60);
  if ((await wid()) === 'concern-form' || (await cfVisible())) await runConcern('full', ['fc_offer_what', 'fc_offer_when', 'fc_offer_where'], ['cc_ross']);
  const tw = await advance(async () => (await wid()) === 'inbox-triage', 60);
  const ts = tw ? await triStart() : { msgs: [] };
  for (const m of ts.msgs) { await triVerdict(m, m.id === 'e16_offer' ? 'delete' : 'report'); await triNext(); }
  let btns = [];
  for (let i = 0; i < 60; i++) { btns = await visBtns(); if (btns.some(b => /^(be ross for a minute|go out to the office)/i.test(b))) break; await sleep(700); }
  const ba = await barks();
  const rossBark = ba.find(b => b.npc === 'ross_garside_intro');
  const rossPos = await npcAnywhere('ross_garside_intro');
  await shot('a2_gate_after_early_kiosk');
  step('a-no-intro-bark-and-ross-gone', !rossBark && !(rossPos && rossPos.visible), { secsSinceReady: Math.round((Date.now() - tReady) / 1000), rossBark: rossBark || null, rossPos, gate: btns.some(b => /^(be ross for a minute|go out to the office)/i.test(b)) });
  // W1
  const l1 = await lookUp('ca16_w1_live');
  step('w1-lookup', l1.live, l1);
  await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
  await sleep(2000);
  const tex0 = await tex();
  step('w1-costume-on', null, { tex: tex0, g: await gsel(/ca16_w1|costume|disguise/) });
  for (const [id] of items) await pickUp(id);
  const put = [];
  put.push(await place(...items[0]));
  put.push(await place(...items[2]));
  const before = await gsel(/^ca16_.*_to$|placed/);
  const t0 = await timerInfo();
  await shot('b1_before_reload_midW1');
  // b: reload mid-W1
  await reload('midW1');
  await hook(); await hook2();
  const after = await gsel(/^ca16_.*_to$|placed|w1_/);
  const t1 = await timerInfo();
  const tex1 = await tex();
  await shot('b2_after_reload_midW1');
  const same = ['ca16_ross_mug_to', 'ca16_ross_usb_to'].every(k => before[k] && before[k] === after[k]);
  step('b-reload-midW1', same && !after.ca16_w1_done, { before, after, timerBefore: t0, timerAfter: t1, texBefore: tex0, texAfter: tex1 });
  // finish placing: back to the open plan, the remaining items
  await closeAll();
  await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
  await sleep(2500);
  for (const it of [items[1], items[3], items[4]]) put.push(await place(...it));
  step('w1-put-in', put.every(p => p.pick && p.ok === true), { put });
  const wlk = await waitG('ca16_ross_walking', true, 40);
  const gb = await waitBark('ross_garside', /Mind how you go/i, 40);
  const done = await waitG('ca16_w1_done', true, 60);
  await shot('b3_goodbye_done');
  step('w1-goodbye-done', wlk && !!gb && done, { wlk, gb, done });
  const texBeforeRl = await tex();
  await shot('b4_before_reload_after_goodbye');
  await reload('afterGoodbye');
  await hook(); await hook2();
  const texAfterRl = await tex();
  await shot('b5_after_reload_after_goodbye');
  step('b-reload-after-goodbye', !!texAfterRl.tex && texAfterRl.tex !== tex0.tex, { texW1: tex0.tex, texBefore: texBeforeRl.tex, texAfter: texAfterRl.tex, g: await gsel(/ca16_w1|ross_out/) });
  // W2
  await closeAll();
  await afterW1ToCorner();
  const l2 = await lookUp('ca16_w2_live');
  step('w2-lookup', l2.live, l2);
  await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
  await sleep(1500);
  await L.page.evaluate(() => window.__test.moveToNear('ca16_op_cooler')).catch(() => {});
  // f: Craig's ask must not appear before Sofia's last cooler line has finished
  const nB0 = (await barks()).length;
  let ask = null;
  for (let i = 0; i < 100 && !ask; i++) { await sleep(1000); ask = (await barks()).slice(nB0).find(b => b.npc === 'craig_pickering' && /what do you reckon/i.test(b.text)); }
  const sp = (await speaks()).filter(s => s.knot === 'ca16_cooler_talk');
  const last = sp[sp.length - 1];
  const lastEnd = last ? last.t + last.durMs : null;
  await shot('f1_craig_ask');
  step('f-ask-after-sofia-last-line', !!ask && !!last && ask.t >= lastEnd, { askT: ask?.t ?? null, sofiaLastStartT: last?.t ?? null, sofiaLastDurMs: last?.durMs ?? null, sofiaLastEndT: lastEnd, gapMs: ask && lastEnd ? ask.t - lastEnd : null, lines: sp.map(s => [s.t, s.npc, s.text, s.durMs]) });
  // d: hold Craig's chat open across Sofia's arrival
  const mv = await L.page.evaluate(() => window.__test.moveToNear('craig_pickering')).catch(() => ({}));
  await L.page.evaluate(() => window.__test.interact('craig_pickering')).catch(() => {});
  await sleep(1500);
  let held = false;
  for (let k = 0; k < 20; k++) { const d = await dialogue(); if (d?.awaitingChoice) { held = true; break; } await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {}); await sleep(600); }
  const nS0 = (await barks()).length;
  const tHold = Date.now();
  await shot('d1_chat_held');
  let foundWhileHeld = null, sofiaBarkWhileHeld = null;
  for (let i = 0; i < 260; i++) {
    const g = await globalsSnap();
    const sb = (await barks()).slice(nS0).filter(b => b.npc === 'sofia_marchetti' && /client list/i.test(b.text));
    if (sb.length) sofiaBarkWhileHeld = sb[0];
    if (g.ca16_list_to === 'found' || g.ca16_w2_done) { foundWhileHeld = { secs: Math.round((Date.now() - tHold) / 1000), listTo: g.ca16_list_to, w2done: g.ca16_w2_done }; break; }
    await sleep(1000);
  }
  await sleep(3000);
  const stillOpen = !!(await dialogue());
  const sbHeld = (await barks()).slice(nS0).filter(b => b.npc === 'sofia_marchetti' && /client list/i.test(b.text));
  await shot('d2_after_arrival_chat_still_open');
  await closeAll();
  await sleep(1500);
  let afterClose = [];
  for (let i = 0; i < 30; i++) { afterClose = (await barks()).slice(nS0).filter(b => b.npc === 'sofia_marchetti' && /client list/i.test(b.text)); if (afterClose.length) break; await sleep(1000); }
  await sleep(10000);
  const finalCount = (await barks()).slice(nS0).filter(b => b.npc === 'sofia_marchetti' && /client list/i.test(b.text));
  await shot('d3_after_close');
  step('d-held-chat-sofia-find-once-after', held && finalCount.length === 1 && sbHeld.length === 0, { held, foundWhileHeld, stillOpenAtArrival: stillOpen, barksWhileHeld: sbHeld, barksAfterClose: afterClose, finalCount: finalCount.length, g: await gsel(/ca16_list|w2_done|craig_choice/) });
}
if (V === 'B') {
  await kioskToGate();
  const lu = await lookUp('ca16_w1_live');
  const tLook = Date.now();
  await shot('c1_after_lookup');
  step('c-lookup', lu.live, lu);
  // c: carry on 10 s after Look up
  await sleep(10000);
  await L.page.evaluate(() => window.__test.enterRoom('training_room')).catch(() => {});
  await openKiosk();
  let co = false;
  for (let i = 0; i < 60 && !co; i++) { const b = await visBtns(); if (b.some(x => /^carry on/i.test(x))) { co = !!(await carryOn()); break; } if ((await wid()) === 'reply-board') { await driveBoard(90); continue; } await advance(async () => false, 1); await sleep(700); }
  await sleep(2000);
  const gC = await gsel(/ca16_w1|ca16_ross|ca16_w2/);
  step('c-carry-on-10s', co && gC.ca16_w1_done === true, { carryOn: co, secsSinceLookUp: Math.round((Date.now() - tLook) / 1000), g: gC });
  await closeAll(); await closeEnd();
  // wait until 160 s after Look up, i.e. past the 150 s cap
  while (Date.now() - tLook < 165000) await sleep(2000);
  const gCap = await gsel(/ca16_w1|ca16_ross|ca16_w2|ca16_.*_to$/);
  await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
  await sleep(2500);
  const texOp = await tex();
  const rossOp = await npcAnywhere('ross_garside');
  const objs = await L.page.evaluate(() => { try { return (window.__test.roomContents('open_plan').objects || []).filter(o => /ca16_ross|sealed|box/.test(o.id || '')).map(o => ({ id: o.id, visible: o.visible })); } catch (e) { return String(e).slice(0, 80); } }).catch(() => null);
  await shot('c2_open_plan_after_cap');
  step('c-after-cap', gCap.ca16_w1_placed !== true && !(rossOp && rossOp.visible), { g: gCap, tex: texOp, rossOp, objs });
  // g: W2, walk away mid-exchange and come back
  await closeAll(); await closeEnd();
  await afterW1ToCorner();
  const l2 = await lookUp('ca16_w2_live');
  step('w2-lookup', l2.live, l2);
  await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
  await sleep(1500);
  await L.page.evaluate(() => window.__test.moveToNear('ca16_op_cooler')).catch(() => {});
  const nB0 = (await barks()).length;
  let started = false;
  for (let i = 0; i < 120 && !started; i++) { await sleep(1000); started = (await speaks()).some(s => s.knot === 'ca16_cooler_talk'); }
  const askRe = /what do you reckon/i; // not the exchange line "Same new job, d'you reckon?"
  if (process.env.G_MID === '1') {
    // R5 M1: reload after the exchange has started and before line 5 + 5.5 s. Craig must ask exactly once,
    // with no walk out and back, and never over an exchange line.
    await sleep(8000);
    const spPre = (await speaks()).filter(s => s.knot === 'ca16_cooler_talk');
    const gPre = await gsel(/ca16_craig|ca16_cooler|heard_ca16|w2_live/);
    const pre = started && spPre.length >= 1 && gPre.heard_ca16_cooler_talk === true && gPre.ca16_cooler_done === false && gPre.ca16_craig_asked === false && gPre.ca16_craig_choice === '';
    step('g-mid-precondition', pre, { started, exchangeWindowsBeforeReload: spPre.length, gPre });
    await reload('midExchange');
    await hook(); await hook2();
    await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
    const tIn = await nowT();
    const nR = (await barks()).length;
    const nSp = (await speaks()).length;
    const craigAsks = () => barks().then(bs => bs.slice(nR).filter(x => x.npc === 'craig_pickering' && askRe.test(x.text)));
    for (let i = 0; i < 200 && (await craigAsks()).length === 0; i++) await sleep(500);
    await sleep(25000); // a second ask, a re-entry ask or the reminder (45 s) would show here
    const asks = await craigAsks();
    const spAfter = (await speaks()).slice(nSp).filter(s => s.knot === 'ca16_cooler_talk');
    const overlaps = asks.length ? spAfter.filter(s => asks[0].t >= s.t && asks[0].t < s.t + (s.durMs || 0)) : null;
    const gPost = await gsel(/ca16_craig|ca16_cooler|heard_ca16|w2_live/);
    await shot('g7_mid_exchange_reload');
    step('g-reload-mid-exchange-one-ask', pre && asks.length === 1 && asks[0].t - tIn >= 38000 && overlaps.length === 0 && gPost.ca16_craig_asked === true && gPost.ca16_craig_choice === '', { reentryT: tIn, asks, askDelayMs: asks[0] ? asks[0].t - tIn : null, exchangeLinesAfterReload: spAfter.map(s => [s.t, s.durMs, s.text.slice(0, 30)]), overlaps, gPost });
  } else {
  await sleep(4000);
  const tLeave = await nowT();
  await L.page.evaluate(() => window.__test.enterRoom('training_room')).catch(() => {});
  await shot('g1_walked_away');
  await sleep(6000);
  await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
  const tBack = await nowT();
  await sleep(1000);
  await shot('g2_back');
  const craigAsks = () => barks().then(bs => bs.slice(nB0).filter(x => x.npc === 'craig_pickering' && askRe.test(x.text)));
  for (let i = 0; i < 120 && (await craigAsks()).length === 0; i++) await sleep(500);
  await sleep(1500);
  const asksFirst = await craigAsks();
  // m1 (R5): step out and straight back in right after the ask, so the 45 s reminder lands near ask + 47 s and is
  // not racing the 110 s ca16_w2_t_craig timer (about ask + 70 s).
  const nB1 = (await barks()).length;
  await L.page.evaluate(() => window.__test.enterRoom('training_room')).catch(() => {});
  await sleep(1500);
  await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
  const tIn = await nowT();
  await shot('g4_quick_reentry');
  await sleep(18000); // long enough for a late second ask, or the line-5 ask, to show (under the 45 s reminder)
  const asks = await craigAsks();
  const sp = (await speaks()).filter(s => s.knot === 'ca16_cooler_talk');
  await shot('g3_after_wait');
  // The ask must not land inside any exchange line's speak window (R4 M1).
  const overlaps = asks.length ? sp.filter(s => asks[0].t >= s.t && asks[0].t < s.t + (s.durMs || 0)).map(s => [s.t, s.durMs, s.text.slice(0, 30)]) : null;
  const lastEnd = sp.length ? Math.max(...sp.map(s => s.t + (s.durMs || 0))) : null;
  step('g-walk-away-no-double-ask', started && asks.length === 1, { started, leaveT: tLeave, backT: tBack, asks, exchangeLines: sp.map(s => [s.t, s.durMs, s.text.slice(0, 30), s.overheard]), g: await gsel(/ca16_craig|ca16_cooler|heard_ca16|w2/) });
  step('g-ask-after-exchange-no-overlap', sp.length >= 1 && asks.length >= 1 && overlaps.length === 0 && asks[0].t >= lastEnd - 200, { askT: asks[0]?.t ?? null, lastExchangeEnd: lastEnd, overlaps, exchangeWindows: sp.map(s => [s.t, s.t + (s.durMs || 0)]) });
  // Reminder after the ask: none before 45 s after it. Poll for it, so the step ends near ask + 50 s.
  const askT = asks[0]?.t ?? 0;
  await sleep(17000);
  const early = (await barks()).slice(nB1).filter(x => x.npc === 'craig_pickering' && askRe.test(x.text));
  let rem = early;
  for (let i = 0; i < 40 && rem.length === 0; i++) { await sleep(1000); rem = (await barks()).slice(nB1).filter(x => x.npc === 'craig_pickering' && askRe.test(x.text)); }
  await sleep(3000);
  rem = (await barks()).slice(nB1).filter(x => x.npc === 'craig_pickering' && askRe.test(x.text));
  await shot('g5_reminder');
  step('g-reminder-gap-after-ask', asks.length === 1 && early.length === 0 && rem.length === 1 && rem[0].t - askT >= 44000, { askT, reentryT: tIn, earlyWithin35s: early, asksFirst, reminders: rem, gapMs: rem[0] ? rem[0].t - askT : null, g: await gsel(/ca16_craig|ca16_cooler/) });
  // m4: reload after an ask. The flags persist, no second ask, and at most one reminder, no sooner than 45 s after the reload.
  const gBefore = await gsel(/ca16_craig_asked|ca16_cooler_done|ca16_craig_choice/);
  // m2 (R5): the check means nothing once the 110 s timer has set the choice to "gone", so fail if it has.
  step('g-reload-precondition-choice-open', gBefore.ca16_craig_choice === '' && gBefore.ca16_craig_asked === true, { gBefore });
  await reload('afterAsk');
  await hook(); await hook2();
  const tRl = await nowT();
  await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
  await sleep(40000);
  const earlyRl = (await barks()).filter(x => x.npc === 'craig_pickering' && askRe.test(x.text));
  await sleep(40000);
  const afterRl = (await barks()).filter(x => x.npc === 'craig_pickering' && askRe.test(x.text));
  const gAfter = await gsel(/ca16_craig_asked|ca16_cooler_done|ca16_craig_choice/);
  await shot('g6_after_reload');
  // The 110 s Craig timer is in game time, which resumes after the reload, so the choice may turn "gone" during the 80 s window; every other flag must be unchanged.
  const noChoice = g => JSON.stringify({ ...g, ca16_craig_choice: null });
  const sameFlags = noChoice(gBefore) === noChoice(gAfter) && ['', 'gone'].includes(gAfter.ca16_craig_choice);
  step('g-reload-after-ask-one-reminder-no-new-ask', gBefore.ca16_craig_choice === '' && sameFlags && earlyRl.length === 0 && afterRl.length <= 1 && afterRl.every(x => x.t - tRl >= 44000), { gBefore, gAfter, reloadT: tRl, within40s: earlyRl, within80s: afterRl });
  }
}

if (V === 'C') {
  await kioskToGate();
  const lu = await lookUp('ca16_w1_live');
  step('c2-lookup', lu.live, lu);
  await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
  await sleep(2000);
  await pickUp(items[0][0]);
  const p1 = await place(...items[0]);
  const t0 = await timerInfo();
  await sleep(5000);
  await reload('capcheck');
  await hook(); await hook2();
  const t1 = await timerInfo();
  step('b-cap-not-restarted', null, { before: t0, after: t1, put: p1 });
  await closeAll();
  await L.page.evaluate(() => window.__test.enterRoom('training_room')).catch(() => {});
  await openKiosk();
  let co = false;
  for (let i = 0; i < 60 && !co; i++) { const b = await visBtns(); if (b.some(x => /^carry on/i.test(x))) { co = !!(await carryOn()); break; } if ((await wid()) === 'reply-board') { await driveBoard(90); continue; } await advance(async () => false, 1); await sleep(700); }
  await sleep(2000); await closeAll(); await closeEnd();
  await afterW1ToCorner();
  const l2 = await lookUp('ca16_w2_live');
  step('w2-lookup', l2.live, l2);
  await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
  await sleep(1500);
  await L.page.evaluate(() => window.__test.moveToNear('ca16_op_cooler')).catch(() => {});
  const nB0 = (await barks()).length;
  let ask = null;
  for (let i = 0; i < 100 && !ask; i++) { await sleep(1000); ask = (await barks()).slice(nB0).find(b => b.npc === 'craig_pickering' && /what do you reckon/i.test(b.text)); }
  await L.page.evaluate(() => window.__test.moveToNear('craig_pickering')).catch(() => ({}));
  await L.page.evaluate(() => window.__test.interact('craig_pickering')).catch(() => {});
  await sleep(1500);
  let held = false;
  for (let k = 0; k < 20; k++) { const d = await dialogue(); if (d?.awaitingChoice) { held = true; break; } await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {}); await sleep(600); }
  const r0 = (await renders()).length;
  await shot('d1_chat_held');
  const isSofiaFind = b => b.npc === 'sofia_marchetti' && /client list/i.test(b.text);
  let foundAt = null;
  for (let i = 0; i < 260; i++) { const g = await globalsSnap(); if (g.ca16_list_to === 'found' || g.ca16_w2_done) { foundAt = Date.now(); break; } await sleep(1000); }
  await sleep(4000);
  const heldRenders = (await renders()).slice(r0).filter(isSofiaFind);
  const openAtCheck = !!(await dialogue());
  const barksHeld = (await barks()).filter(isSofiaFind);
  await shot('d2_arrival_chat_open');
  const tClose = await nowT();
  await closeAll();
  let after = [];
  for (let i = 0; i < 30; i++) { after = (await renders()).slice(r0).filter(isSofiaFind); if (after.length) break; await sleep(1000); }
  await sleep(12000);
  await shot('d3_after_close');
  const fin = (await renders()).slice(r0).filter(isSofiaFind);
  step('d-held-chat-sofia-find-once-after', held && openAtCheck && heldRenders.length === 0 && fin.length === 1 && fin[0].t >= tClose, { held, chatOpenAtCheck: openAtCheck, renderedWhileHeld: heldRenders, showBarkCallsWhileHeld: barksHeld.length, closeT: tClose, finalRenders: fin, g: await gsel(/ca16_list|w2_done|craig_choice/) });
}
fs.writeFileSync(`${out}/variant_${V}.json`, JSON.stringify({ res, barks: await barks(), speaks: await speaks() }, null, 1));
await L.browser.close();
console.log('DONE errs', JSON.stringify(res.errs).slice(0, 300));
process.exit(0);
