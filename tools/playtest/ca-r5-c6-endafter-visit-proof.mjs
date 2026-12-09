// CA R5 C6 live proof: the REAL desk-visit path for ca16 (endAfter kit_ca16_desk_visited).
// Copied from ca-r5-c6-endafter-skip-proof.mjs. The skip click is replaced by a real visit:
// press the kiosk step-away button, walk to Niamh Doherty's desk, talk, walk back, finish.
// Seeds kept from the skip driver (preconditions, not the visit): kit_defend_done and the kiosk stage.
// Globals kit_ca16_out, kit_ca16_done and kit_ca16_desk_visited are only READ, never written.
// Usage: node ca-r5-c6-endafter-visit-proof.mjs <gameId> <port> <outDir>
import { start, seedStage, openKiosk, shot, ev, clickText, wg } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-r5-c6/tools/playtest/ca-r5-l1c-lib.mjs';

const [gid, port, out] = process.argv.slice(2);
const steps = [];
const note = (k, v) => { steps.push({ k, v }); console.log(k, JSON.stringify(v)); };
const globals = () => ev(h, () => {
  const v = window.gameState.globalVariables;
  return { out: v.kit_ca16_out, done: v.kit_ca16_done, visited: v.kit_ca16_desk_visited };
});

const h = await start(gid, port);
// Precondition seeds (same as the skip driver): defend stage finished, kiosk at its debrief stage.
await wg(h, 'kit_defend_done', true);
await seedStage(h, 'debrief');
await openKiosk(h);
await h.t(1500);
await shot(h, out, '01_kiosk_step_away_prompt');
const kioskRoom = await ev(h, () => window.__test.getState().player.room);
const rooms = await ev(h, () => {
  // Room key that holds an object or NPC with this id (scans every array on the room record).
  const find = (id) => Object.entries(window.gameScenario.rooms || {})
    .find(([, r]) => Object.values(r).some((v) => Array.isArray(v) && v.some((x) => x && x.id === id)))?.[0] ?? null;
  return { niamh: find('kit_niamh_doherty'), kiosk: find('training_kiosk') };
});
note('rooms', { kioskRoom, ...rooms });
note('globals_before_go', await globals());

// 1. The real step-away button in the kiosk.
note('step_away_go_click', await clickText(h, /Go to Niamh's desk/));
await h.t(1500);
await shot(h, out, '02_step_away_go_pressed');
note('globals_after_go', await globals());

// Walk helper: enter the room if needed, then walk to a standing point the engine accepts.
async function walkTo(id, roomKey, label) {
  const here = await ev(h, () => window.__test.getState().player.room);
  if (roomKey && here !== roomKey) {
    const e = await ev(h, (r) => window.__test.enterRoom(r, { timeoutMs: 30000 }), roomKey);
    note(`${label}_enter_room`, { from: here, to: roomKey, ok: e.ok, reason: e.reason ?? null });
  }
  const m = await ev(h, (i) => window.__test.moveToNear(i, { timeoutMs: 40000 }), id);
  note(`${label}_move`, { id, ok: m.ok, reason: m.reason ?? null, reachedTarget: m.reachedTarget ?? null });
  return m;
}

// 2. Walk to Niamh's desk and talk to her.
await walkTo('kit_niamh_doherty', rooms.niamh, 'to_niamh');
await shot(h, out, '03_at_niamh_desk');
const talk = await ev(h, (i) => window.__test.interact(i), 'kit_niamh_doherty');
note('talk_interact', { ok: talk.ok, reason: talk.reason ?? null, mode: talk.mode ?? null });
await ev(h, () => window.__test.waitForDialogue({ timeoutMs: 10000 })).catch(() => {});
await h.t(800);
await shot(h, out, '04_niamh_conversation_open');
// Person-chat is a dialogue, not a minigame: drive it with waitForDialogue / choose / continue.
// Which bridge object holds choose/continue is not confirmed yet: resolve it in the page and log it.
note('dialogue_api', await ev(h, () => ({
  dialogue: window.__test.dialogue ? Object.keys(window.__test.dialogue) : null,
  minigame: window.__test.minigame ? Object.keys(window.__test.minigame) : null
})));
let turns = 0;
const picks = [];
for (; turns < 60; turns++) {
  const d = await ev(h, async () => {
    await window.__test.waitForDialogue({ timeoutMs: 8000 }).catch(() => {});
    return window.__test.getState().dialogue;
  });
  if (!d) break;
  if (d.choices && d.choices.length) {
    const opts = d.choices.map((c, i) => ({ i, text: String(c.text ?? c.label ?? '') }));
    const pick = opts.find((c) => c.text && !/leave|bye|goodbye|not now|later/i.test(c.text)) ?? opts[0];
    // chooseIndex is 1-based on-screen numbering (the index form of choose did not take in run 3).
    const r = await ev(h, (i) => window.__test.minigame.chooseIndex(i), pick.i + 1);
    picks.push({ turn: turns, options: opts.map((o) => o.text), picked: pick.text, chooseOk: r?.ok ?? r });
  } else {
    await ev(h, () => window.__test.minigame.continue());
  }
  await h.t(600);
}
note('talk_turns', turns);
note('talk_choices', picks);
await shot(h, out, '05_niamh_conversation_done');
// done is set by a delayed mapping after the sign-in choice, so wait for it before going back.
for (let i = 0; i < 12 && !(await globals()).done; i++) await h.t(1500);
note('globals_after_talk', await globals());

// 3. Walk back to the kiosk and reopen it.
await walkTo('training_kiosk', kioskRoom, 'back_to_kiosk');
const reopen = await ev(h, (i) => window.__test.interact(i), 'training_kiosk');
note('kiosk_reopen', { ok: reopen.ok, reason: reopen.reason ?? null });
await h.t(1500);
await shot(h, out, '06_kiosk_return');

// 4. Finish, then try to end the episode.
note('finish_click', await clickText(h, /^\s*Finish\s*$/));
await h.t(2500);
const g = await globals();
note('globals_final', g);
const ending = await ev(h, () => {
  const o = document.querySelector('.ending-check-overlay');
  return o ? { text: o.innerText, buttons: [...o.querySelectorAll('button')].map((b) => b.textContent.trim()) } : null;
});
note('ending_overlay', ending);
await shot(h, out, '07_ending_attempt');

// Try to end the episode from the ending check.
note('end_episode_click', await clickText(h, /End the episode/));
await h.t(2500);
const afterEnd = await ev(h, () => document.querySelector('.ending-check-overlay')?.innerText ?? null);
note('after_end_episode', afterEnd === null ? 'no overlay' : { lineShown: afterEnd.includes('still wants a quick word') });
await shot(h, out, '08_after_end_episode_click');

const lineShown = !!ending && ending.text.includes('Niamh Doherty still wants a quick word at her desk before you go.');
const pass = g.out === true && g.done === true && g.visited === true && !lineShown;
console.log(JSON.stringify({ gid, pass, globals: g, endingLineShown: lineShown, endingOverlay: !!ending, talkTurns: turns }));
await h.browser.close();
