// CA R5 C11 live proof for ca05_signin_pages (Anjali follow-through bark).
// Real path after the defend stage: step-away "See Darren at his desk", walk to Darren, open his chat,
// pick Approve (or Deny), LINGER in the chat for 10 s (past the 8 s bark delay), then close it.
// Watches the DOM bark list (.npc-bark-text) throughout and for 25 s after the chat closes.
// Preconditions only (not the beat): kit_defend_done=true and the kiosk stage seeded to 'debrief'.
// Usage: node ca05-proof.mjs <approve|deny> <gameId> <port> <outDir>
import { start, seedStage, openKiosk, shot, ev, clickText, wg, episode } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-r5-c11/tools/playtest/ca-r5-l1c-lib.mjs';

const [mode, gid, port, out] = process.argv.slice(2);
const want = mode === 'latedeny' ? /Deny it/ : /Approve it/;
const steps = [];
const t0 = Date.now();
const at = () => Math.round((Date.now() - t0) / 100) / 10;
const note = (k, v) => { steps.push({ t: at(), k, v }); console.log(k, JSON.stringify(v)); };

const h = await start(gid, port);
const consoleLog = [];
h.page.on('console', (m) => { const s = m.text(); if (/Not scheduling|Skipping|fires in|ca05|prompt_choice|anjali|bark|Anjali/i.test(s)) consoleLog.push({ t: at(), s: s.slice(0, 240) }); });
const globals = () => ev(h, () => {
  const v = window.gameState.globalVariables;
  return { out: v.kit_ca05_out, there: v.kit_ca05_there, asked: v.kit_ca05_asked, choice: v.kit_ca05_prompt_choice, moved: v.kit_ca05_moved, done: v.kit_ca05_done, defendDone: v.kit_defend_done };
});
// Barks: DOM toasts (.npc-bark-text) plus the world speech bubbles, which are drawn on the canvas.
// npcWorldBubbles.bubbles holds the bubbles on screen; its log records each line shown for an NPC.
const barks = () => ev(h, () => {
  const w = window.npcWorldBubbles;
  const logLines = (w?.log ?? []).filter((e) => e.npcId === 'kit_anjali_rao' && /gone out/i.test(String(e.text ?? '')));
  return {
    dom: [...document.querySelectorAll('.npc-bark-text')].map((e) => e.textContent.trim()),
    anjaliBubble: w ? w.bubbles.has('kit_anjali_rao') : null,
    anjaliLogged: logLines.length,
    anjaliLogEvents: logLines.slice(-2).map((e) => e.event),
  };
});
const isAnjaliBark = (snap) => snap.dom.some((t) => /gone out from your account/i.test(t)) || snap.anjaliBubble === true;
const dialogueOpen = () => ev(h, () => !!window.__test.getState().dialogue);

note('episode', await episode(h));
note('globals_start', await globals());

// Preconditions: defend set done, kiosk at its debrief stage.
await wg(h, 'kit_defend_done', true);
await seedStage(h, 'debrief');
await openKiosk(h);
await h.t(1200);
await shot(h, out, `${mode}-01_kiosk_debrief`);

// 1. The real step-away button.
note('step_away_click', await clickText(h, /See Darren at his desk/));
await h.t(2000);
await shot(h, out, `${mode}-02_step_away_pressed`);
note('globals_after_step_away', await globals());

// 2. Walk to Darren.
const here = await ev(h, () => window.__test.getState().player.room);
const darrenRoom = await ev(h, () => {
  const find = (id) => Object.entries(window.gameScenario.rooms || {})
    .find(([, r]) => Object.values(r).some((v) => Array.isArray(v) && v.some((x) => x && x.id === id)))?.[0] ?? null;
  return find('kit_darren_price');
});
if (darrenRoom && here !== darrenRoom) {
  const e = await ev(h, (r) => window.__test.enterRoom(r, { timeoutMs: 30000 }), darrenRoom);
  note('enter_room', { from: here, to: darrenRoom, ok: e.ok, reason: e.reason ?? null });
}
const mv = await ev(h, (i) => window.__test.moveToNear(i, { timeoutMs: 40000 }), 'kit_darren_price');
note('move_to_darren', { ok: mv.ok, reason: mv.reason ?? null });
await shot(h, out, `${mode}-03_at_darren`);

// 3. Talk to Darren. Darren may open on his request bark; the dialogue loop handles either.
const talk = await ev(h, (i) => window.__test.interact(i), 'kit_darren_price');
note('talk_interact', { ok: talk.ok, reason: talk.reason ?? null });
await ev(h, () => window.__test.waitForDialogue({ timeoutMs: 10000 })).catch(() => {});
await h.t(800);
await shot(h, out, `${mode}-04_darren_chat_open`);


// 4. Walk the dialogue until the choices are on screen (do not pick yet).
let opts = null; const lines = [];
for (let turn = 0; turn < 40 && !opts; turn++) {
  const d = await ev(h, async () => { await window.__test.waitForDialogue({ timeoutMs: 8000 }).catch(() => {}); return window.__test.getState().dialogue; });
  if (!d) { note('FAIL', 'chat closed before choices'); break; }
  if (d.choices && d.choices.length) { opts = d.choices.map((c, i) => ({ i, text: String(c.text ?? c.label ?? '') })); lines.push({ turn, options: opts.map((o) => o.text) }); break; }
  lines.push({ turn, line: (d.text ?? d.line ?? '').toString().slice(0, 100) });
  await ev(h, () => window.__test.minigame.continue());
  await h.t(600);
}
note('dialogue_before_choice', lines);
note('globals_choices_shown', await globals());
await shot(h, out, `${mode}-04b_choices_shown`);
const pickIdx = () => opts.find((o) => want.test(o.text));
let result = {};

if (mode === 'latedeny') {
  // Hold the chat open (wall-clock timers run) until done flips the live choice to silent.
  let flipped = null;
  for (let s = 0; s < 120; s++) {
    await h.t(2000);
    const g = await globals();
    if (g.done === true || g.choice === 'silent') { flipped = { t: at(), g }; break; }
  }
  note('backstop_flip', flipped);
  note('chat_still_open_after_flip', await dialogueOpen());
  const stillShowing = await ev(h, () => { const d = window.__test.getState().dialogue; return d && d.choices ? d.choices.map((c) => String(c.text ?? c.label ?? '')) : null; });
  note('onscreen_choices_after_flip', stillShowing);
  await shot(h, out, `${mode}-05_after_flip_choices_on_screen`);
  const p = pickIdx();
  const r = await ev(h, (i) => window.__test.minigame.chooseIndex(i), p.i + 1);
  const choiceAt = at();
  note('deny_click', { picked: p.text, chooseResult: r?.ok ?? r, t: choiceAt });
  await h.t(1500);
  const after = await globals();
  note('globals_after_deny_click', after);
  // Let the chat close itself / click through, then watch.
  for (let i = 0; i < 12 && (await dialogueOpen()); i++) { await ev(h, () => window.__test.minigame.continue()).catch(() => {}); await h.t(900); }
  const closeAt = at(); note('chat_closed', { t: closeAt, open: await dialogueOpen() });
  let seen = null;
  for (let s = 0; s < 30; s++) { const b = await barks(); if (isAnjaliBark(b)) { seen = { t: at(), after: at() - closeAt }; break; } await h.t(1000); }
  note('bark_watch_30s', seen);
  const g = await globals();
  result = { mode, gid, flip: !!flipped, choiceAfterClick: g.choice, moved: g.moved, done: g.done, barkSeen: !!seen, clickTookEffect: g.choice === 'stop', verdict: (!seen && g.moved !== true) ? 'PASS' : 'FAIL' };
} else {
  // approve then reopen at once and hold it 20 s.
  const p = pickIdx();
  const r = await ev(h, (i) => window.__test.minigame.chooseIndex(i), p.i + 1);
  const choiceAt = at(); note('approve_click', { picked: p.text, chooseResult: r?.ok ?? r, t: choiceAt });
  let closeAt = null;
  for (let s = 0; s < 60; s++) {
    await h.t(500);
    if (!(await dialogueOpen())) { closeAt = at(); break; }
    if (s % 4 === 3) await ev(h, () => window.__test.minigame.continue()).catch(() => {});
  }
  note('first_chat_closed', { t: closeAt, choiceToClose: closeAt && closeAt - choiceAt });
  const t1 = await ev(h, (i) => window.__test.interact(i), 'kit_darren_price');
  note('reopen_interact', { ok: t1.ok, reason: t1.reason ?? null, t: at() });
  await h.t(800);
  const holdStart = at(); const hold = [];
  note('reopened_open', await dialogueOpen());
  for (let s = 0; s < 10; s++) { await h.t(2000); hold.push({ t: at(), open: await dialogueOpen(), done: (await globals()).done, anjaliBubble: isAnjaliBark(await barks()) }); }
  note('hold_20s', hold);
  await shot(h, out, `${mode}-05_held_reopened_chat`);
  const doneWhileHeld = (await globals()).done;
  const dl = []; 
  for (let i = 0; i < 8 && (await dialogueOpen()); i++) { dl.push(await ev(h, () => { const d = window.__test.getState().dialogue; return d ? { text: String(d.text ?? d.line ?? '').slice(0, 80), choices: (d.choices || []).map((c) => String(c.text ?? c.label ?? '')) } : null; })); await ev(h, () => window.__test.minigame.continue()).catch(() => {}); await h.t(900); }
  note('reopened_dialogue_states', dl);
  if (await dialogueOpen()) { note('close_fallback', await ev(h, () => window.__test.minigame.close()).catch((e) => String(e))); await h.t(800); }
  note('second_chat_open_after_close', await dialogueOpen());
  const closeAt2 = at(); note('second_chat_closed', { t: closeAt2, held_s: closeAt2 - holdStart });
  let seen = null;
  for (let s = 0; s < 30; s++) { const b = await barks(); if (isAnjaliBark(b)) { seen = { t: at(), after: Math.round((at() - closeAt2) * 10) / 10 }; await shot(h, out, `${mode}-06_anjali_bark_visible`); break; } await h.t(1000); }
  note('bark_watch', seen);
  const g = await globals();
  result = { mode, gid, doneTrueWhileHeld: doneWhileHeld === true, barkSeen: !!seen, barkSeenDuringHold: hold.some((x) => x.anjaliBubble), moved: g.moved, verdict: seen || hold.some((x) => x.anjaliBubble) ? 'PASS' : 'FAIL' };
}
note('console_engine', consoleLog);
note('RESULT', result);
import { writeFileSync } from 'node:fs';
writeFileSync(`${out}/${mode}-log.json`, JSON.stringify({ result, steps, _note: 'timestamps are seconds from driver start; chat_closed / first_chat_closed are taken from dialogue polling at the moment of close' }, null, 2));
await h.browser.close();
