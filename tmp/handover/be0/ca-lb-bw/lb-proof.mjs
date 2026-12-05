// Lost-bark live proof for ca07 / ca13 (Brightwell). Usage: node lb-proof.mjs <ca07|ca13> <badlinger|flipbad|flipgood|good> <gameId> <port> <outDir>
// Real path: defend done -> kiosk stage 'debrief' -> step-away button -> walk to Graham -> open chat.
//  badlinger: pick the bad answer, hold the reply line open 15 s (past the 8 s bark delay), then close.
//  flipbad:   hold the chat with the choices on screen until the done backstop flips the choice to silent, then pick the BAD answer, close.
//  flipgood:  as flipbad, then pick the CORRECT answer, close. No bad bark may play.
//  good:      pick the correct answer at once, close normally.
import { start, seedStage, openKiosk, shot, ev, clickText, wg, episode } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-lb-bw/tools/playtest/ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [ep, mode, gid, port, out] = process.argv.slice(2);
const C = {
  ca07: { btn: /Listen in on the call/, choice: 'kit_ca07_call_choice', right: 'ringback', rightRe: /Hang up/, badRe: /Go ahead/, barkRe: /rung\s+me\s+too/i, pref: 'kit_ca07' },
  ca13: { btn: /Read the summary/, choice: 'kit_ca13_send_choice', right: 'ring', rightRe: /Ring Pennine/, badRe: /Send it now/, barkRe: /supplier.s\s+replied/i, pref: 'kit_ca13' },
}[ep];
const steps = []; const t0 = Date.now(); const at = () => Math.round((Date.now() - t0) / 100) / 10;
const note = (k, v) => { steps.push({ t: at(), k, v }); console.log(k, JSON.stringify(v)); };
const h = await start(gid, port);
const tag = `${ep}-${mode}`;
const globals = () => ev(h, ([p, c]) => { const v = window.gameState.globalVariables; return { out: v[p + '_out'], there: v[p + '_there'], asked: v[p + '_asked'], choice: v[c], moved: v[p + '_moved'], done: v[p + '_done'] }; }, [C.pref, C.choice]);
const barks = () => ev(h, (src) => {
  const rx = new RegExp(src, 'i'); const w = window.npcWorldBubbles;
  const logged = (w?.log ?? []).filter((e) => rx.test(String(e.text ?? ''))).length;
  const dom = [...document.querySelectorAll('.npc-bark-text')].some((e) => rx.test(e.textContent));
  return { dom, logged };
}, C.barkRe.source);
const seen = (b) => b.dom || b.logged > 0;
const open = () => ev(h, () => !!window.__test.getState().dialogue);
note('episode', await episode(h));
await wg(h, 'kit_defend_done', true);
await seedStage(h, 'debrief');
await openKiosk(h); await h.t(1200);
note('step_away_click', await clickText(h, C.btn)); await h.t(2000);
await shot(h, out, `${tag}-01_step_away`);
note('globals_after_step_away', await globals());
const here = await ev(h, () => window.__test.getState().player.room);
const room = await ev(h, () => Object.entries(window.gameScenario.rooms || {}).find(([, r]) => Object.values(r).some((v) => Array.isArray(v) && v.some((x) => x && x.id === 'kit_graham_whitfield')))?.[0] ?? null);
if (room && room !== here) note('enter_room', await ev(h, (r) => window.__test.enterRoom(r, { timeoutMs: 30000 }), room));
note('move_to_graham', await ev(h, () => window.__test.moveToNear('kit_graham_whitfield', { timeoutMs: 40000 })));
note('interact', await ev(h, () => window.__test.interact('kit_graham_whitfield')));
await ev(h, () => window.__test.waitForDialogue({ timeoutMs: 10000 })).catch(() => {}); await h.t(800);
let opts = null;
for (let turn = 0; turn < 40 && !opts; turn++) {
  const d = await ev(h, async () => { await window.__test.waitForDialogue({ timeoutMs: 8000 }).catch(() => {}); return window.__test.getState().dialogue; });
  if (!d) { note('FAIL', 'chat closed before choices'); break; }
  if (d.choices && d.choices.length) { opts = d.choices.map((c, i) => ({ i, text: String(c.text ?? c.label ?? '') })); break; }
  await ev(h, () => window.__test.minigame.continue()); await h.t(600);
}
note('choices', opts); note('globals_choices_shown', await globals());
await shot(h, out, `${tag}-02_choices_shown`);
const pick = (re) => opts.find((o) => re.test(o.text));
let flipped = null;
if (mode === 'flipbad' || mode === 'flipgood') {
  for (let s = 0; s < 90; s++) { await h.t(2000); const g = await globals(); if (g.done === true || g.choice === 'silent') { flipped = { t: at(), g }; break; } }
  note('backstop_flip', flipped); note('chat_still_open', await open());
  await shot(h, out, `${tag}-03_after_flip_chat_open`);
}
const want = (mode === 'flipgood' || mode === 'good') ? pick(C.rightRe) : pick(C.badRe);
const r = await ev(h, (i) => window.__test.minigame.chooseIndex(i), want.i + 1);
const choiceAt = at(); note('click', { picked: want.text, ok: r?.ok ?? r, t: choiceAt });
await h.t(1000); note('globals_after_click', await globals());
let holdBark = false;
if (mode === 'badlinger') { // hold the reply line open past the 8 s delay without advancing
  for (let s = 0; s < 8; s++) { await h.t(2000); if (seen(await barks())) holdBark = true; }
  note('held_reply_16s', { chatOpen: await open(), globals: await globals(), barkDuringHold: holdBark });
  await shot(h, out, `${tag}-03_held_reply`);
}
for (let i = 0; i < 12 && (await open()); i++) { await ev(h, () => window.__test.minigame.continue()).catch(() => {}); await h.t(900); }
if (await open()) { await ev(h, () => window.__test.minigame.close()).catch(() => {}); await h.t(800); }
const closeAt = at(); note('chat_closed', { t: closeAt, open: await open(), globals: await globals() });
let hit = null;
for (let s = 0; s < 30; s++) { const b = await barks(); if (seen(b)) { hit = { t: at(), after: Math.round((at() - closeAt) * 10) / 10 }; await shot(h, out, `${tag}-04_bark_visible`); break; } await h.t(1000); }
note('bark_watch_30s', hit);
const g = await globals(); await shot(h, out, `${tag}-05_end`);
const badMode = mode === 'badlinger' || mode === 'flipbad';
const verdict = badMode ? ((hit || holdBark) && g.moved === true ? 'PASS' : 'FAIL') : (!hit && !holdBark && g.moved !== true ? 'PASS' : 'FAIL');
const result = { ep, mode, gid, flip: !!flipped, finalChoice: g.choice, moved: g.moved, done: g.done, barkSeen: !!(hit || holdBark), verdict };
note('RESULT', result);
writeFileSync(`${out}/${tag}-log.json`, JSON.stringify({ result, steps }, null, 2));
await h.browser.close();
