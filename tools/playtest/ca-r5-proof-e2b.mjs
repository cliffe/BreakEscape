// CA R5 E2b live proof on a fresh ca01 defend game.
// finish: Finish on the debrief goes straight to "Episode complete", the endAfter line shows (false global only).
// wait:   confirmCaEnd called while an NPC chat is open does not open the modal; it opens once the chat closes.
// waitreal: R2 m-B1/m-B3. A REAL Finish click on the debrief; the real runner's confirmCaEnd call is wrapped in memory so that a closing-beat
//         chat opens at that moment. Shows the closed global set before the wait, nothing open over the chat, the modal once it closes,
//         and (reload) the held End the episode button back after a reload taken during the wait.
// Patches are IN MEMORY (window.gameScenario). Usage: node ca-r5-proof-e2b.mjs <finish|wait> <gameId> <port> <outDir> [npcId]
import { start, seedStage, openKiosk, shot, clickText, ev, wg, dismiss } from './ca-r5-l1c-lib.mjs';
import { converse } from './m01-ol-lib.mjs';
import { writeFileSync } from 'node:fs';

const [mode, gid, port, out, npcArg] = process.argv.slice(2);
const h = await start(gid, port);
const result = { gid, proof: `E2b-${mode}` };

const modal = () => ev(h, () => {
  const o = document.querySelector('.ending-check-overlay');
  return o ? { text: o.innerText.slice(0, 900), buttons: [...o.querySelectorAll('button')].map((b) => b.textContent.trim()) } : null;
});

result.episode = await ev(h, () => ({
  id: window.gameScenario.social.awarenessEpisode.id,
  stages: window.gameScenario.social.awarenessEpisode.stages,
  style: window.breakEscapeConfig?.missionTitleStyle
}));

if (mode === 'finish') {
  // Stable globals declared in ca01 defend: one false, one set true for this run (fresh game, live state write, as seedStage does).
  const falseKey = 'se_intel_harlow_supplier_contact';
  const trueKey = 'se_intel_brightwell_quarter_end';
  result.endAfterGlobals = { falseKey, trueKey, falseBefore: await ev(h, (k) => window.gameState.globalVariables[k], falseKey) };
  await wg(h, trueKey, true);
  await h.t(300);
  result.endAfterGlobals.trueBefore = await ev(h, (k) => window.gameState.globalVariables[k], trueKey);
  await ev(h, ([f, t]) => {
    const ep = window.gameScenario.social.awarenessEpisode;
    ep.endAfter = [
      { global: f, line: 'PROOF END LINE: the false global shows this closing word.' },
      { global: t, line: 'PROOF SUPPRESSED LINE: a true global hides this one.' }
    ];
  }, [falseKey, trueKey]);
  await seedStage(h, 'debrief');
  await openKiosk(h);
  await h.t(900);
  result.debriefBeforeFinish = await ev(h, () => ({ heading: document.querySelector('.aw-heading')?.textContent ?? null, finishVisible: !!document.querySelector('.aw-finish') }));
  const clicked = await clickText(h, /^\s*Finish\s*$/);
  result.clickedFinish = clicked;
  const seen = [];
  for (let i = 0; i < 6; i++) {
    await h.t(300);
    seen.push(await ev(h, () => ({ episodeFinishedPanel: document.body.innerText.includes('Episode finished'), modal: !!document.querySelector('.ending-check-overlay'), kioskOpen: !!window.__test.getState().activeMinigame })));
  }
  result.samples = seen;
  result.modal = await modal();
  result.endAfterGlobals.trueAtModal = await ev(h, (k) => window.gameState.globalVariables[k], trueKey);
  result.endAfterGlobals.falseAtModal = await ev(h, (k) => window.gameState.globalVariables[k], falseKey);
  await shot(h, out, 'e2b_finish_episode_complete');
  const m = result.modal;
  // The modal heading is uppercase through CSS (innerText returns "EPISODE COMPLETE"), so compare case-insensitively.
  result.pass = clicked === true && m !== null && m.text.toLowerCase().includes('episode complete') && m.text.toLowerCase().includes('proof end line')
    && !m.text.toLowerCase().includes('proof suppressed line') && !seen.some((s) => s.episodeFinishedPanel);
} else if (mode === 'waitreal') {
  const npc = npcArg || 'kit_gwen_pritchard';
  result.npc = npc;
  await ev(h, (n) => {
    const orig = window.endingCheck.confirmCaEnd;
    window.__caWrapped = 0;
    window.endingCheck.confirmCaEnd = (o) => { window.__caWrapped++; return new Promise((res) => setTimeout(() => { try { window.__test.interact(n); } catch (e) { window.__caErr = String(e); } setTimeout(() => res(orig(o)), 1500); }, 0)); };
  }, npc);
  await seedStage(h, 'debrief');
  await openKiosk(h);
  await h.t(900);
  result.clickedFinish = await clickText(h, /^\s*Finish\s*$/);
  await h.t(2000);
  result.whileChatOpen = {
    wrapped: await ev(h, () => window.__caWrapped), err: await ev(h, () => window.__caErr || null),
    modal: await modal(), chatOpen: await ev(h, () => !!window.MinigameFramework?.currentMinigame),
    closedGlobal: await ev(h, () => window.gameState.globalVariables.__ca_debrief_closed ?? null)
  };
  await shot(h, out, 'e2b_waitreal_chat_open');
  // reload during the wait: the held button must come back
  await h.page.reload();
  await h.page.waitForFunction(() => window.gameState?.globalVariables && window.endingCheck, null, { timeout: 30000 });
  await h.t(3000);
  await dismiss(h);
  result.afterReload = await ev(h, () => ({ heldBtn: [...document.querySelectorAll('button, .objectives-end-button, [class*=end]')].some((b) => /^\s*End the episode\s*$/i.test(b.textContent || '')), held: window.endingCheck?.hasHeld?.() ?? null, heldLabel: window.endingCheck?.heldLabel?.() ?? null, closedGlobal: window.gameState?.globalVariables?.__ca_debrief_closed ?? null }));
  await shot(h, out, 'e2b_waitreal_after_reload');
  result.pass = result.clickedFinish === true && result.whileChatOpen.wrapped === 1 && result.whileChatOpen.chatOpen === true
    && result.whileChatOpen.modal === null && result.whileChatOpen.closedGlobal === true && result.afterReload.held === true;
} else {
  const npc = npcArg || 'kit_gwen_pritchard';
  result.npc = npc;
  await ev(h, (n) => window.__test.interact(n), npc);
  await h.t(1500);
  result.chatOpenBefore = await ev(h, () => !!window.MinigameFramework?.currentMinigame);
  await ev(h, () => {
    window.__caWaitResult = 'pending';
    window.endingCheck.confirmCaEnd({ config: window.breakEscapeConfig, lines: [] }).then((v) => { window.__caWaitResult = v; });
  });
  await h.t(2500);
  result.whileChatOpen = { modal: await modal(), chatOpen: await ev(h, () => !!window.MinigameFramework?.currentMinigame), waitResult: await ev(h, () => window.__caWaitResult) };
  await shot(h, out, 'e2b_wait_chat_open');
  result.chat = await converse(h, /./, 40);
  await h.t(2500);
  result.afterChat = { modal: await modal(), chatOpen: await ev(h, () => !!window.MinigameFramework?.currentMinigame), waitResult: await ev(h, () => window.__caWaitResult) };
  await shot(h, out, 'e2b_wait_after_chat');
  result.pass = result.chatOpenBefore === true && result.whileChatOpen.modal === null && result.whileChatOpen.waitResult === 'pending'
    && result.afterChat.modal !== null && result.afterChat.modal.text.toLowerCase().includes('episode complete');
}

result.errs = h.errs.slice(0, 5);
writeFileSync(`${out}/e2b_${mode}_result.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1));
await h.browser.close();
