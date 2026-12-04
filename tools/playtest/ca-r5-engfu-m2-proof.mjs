// CA R5 engine R3 m2 live proof on a fresh ca01 defend game: a person-chat mapped to the debrief's state global
// (registered in memory, through the real emit path) must wait behind the end-episode question and open after Keep.
// Usage: node ca-r5-engfu-m2-proof.mjs <gameId> <port> <outDir>
import { start, seedStage, openKiosk, shot, clickText, ev } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';

const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const result = { gid, proof: 'm2-mapped-chat-waits-for-end-modal', steps: {} };
const modal = () => ev(h, () => { const o = document.getElementById('ending-check-overlay'); return o ? o.innerText.slice(0, 200) : null; });
const chat = () => ev(h, () => { const m = window.MinigameFramework?.currentMinigame; return m ? { scene: m._sceneType || m.constructor?.name, npc: m.params?.npcId ?? null } : null; });

const ep = await seedStage(h, 'debrief');
const npcId = await ev(h, () => { const nm = window.npcManager; for (const [id, n] of nm.npcs) if (n.npcType === 'person' && n.storyPath) return id; return null; });
result.npcId = npcId;
// Register the mapping the way a scenario eventMapping would fire: a real global_variable_changed listener.
await ev(h, ([npcId, key]) => {
  const nm = window.npcManager;
  const n = nm.npcs.get(npcId);
  window.__m2fired = 0;
  window.eventDispatcher.on(`global_variable_changed:${key}`, () => {
    if (window.__m2fired++) return;
    nm._handleEventMapping(npcId, `global_variable_changed:${key}`, { conversationMode: 'person-chat', targetKnot: n.currentKnot || 'start', once: false, cooldown: 0, handlerIndex: 'm2proof' }, {});
  });
}, [npcId, `episode_${ep.id}_state`]);
await openKiosk(h);
await h.t(900);
result.steps.finishClicked = await clickText(h, /^\s*Finish\s*$/);
await h.t(2500);   // past the 500 ms scripted start delay and several retry ticks
result.steps.mappingFired = await ev(h, () => window.__m2fired);
result.steps.waiting = { modal: await modal(), chat: await chat() };
await shot(h, out, 'm2_1_modal_up_no_chat');
result.steps.keepClicked = await clickText(h, /Keep looking around/, '.ending-check-overlay button');
await h.t(2500);
result.steps.afterKeep = { modal: await modal(), chat: await chat() };
await shot(h, out, 'm2_2_chat_after_keep');
const s = result.steps;
result.pass = !!(s.finishClicked && s.mappingFired >= 1 && s.waiting.modal && s.waiting.chat === null && s.afterKeep.modal === null && s.afterKeep.chat && s.afterKeep.chat.npc === npcId);
result.errs = h.errs.slice(0, 5);
writeFileSync(`${out}/m2_result.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1));
await h.browser.close();
