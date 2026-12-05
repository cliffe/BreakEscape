// m04 office life: live read of Joanne's evacuation bark (BUILD_REVIEW_R4 m4). Usage: M10_PORT=3623 node m04-ol-bark-proof.mjs <gameId> <outDir>
import { start } from './m10-ol-lib.mjs';
const [gid, out] = process.argv.slice(2);
const g = await start(gid);
const shot = (n) => g.shot(`${out}/${n}.png`);
await g.t(1500);
const before = await g.ev(() => { const j = window.npcManager?.getNPC?.('joanne_pell'); return { hidden: j?._hidden ?? null, warned: window.gameState.globalVariables.crew_warned }; });
await g.ev(() => { const n = 'crew_warned'; window.gameState.globalVariables[n] = true; window.eventDispatcher.emit(`global_variable_changed:${n}`, { name: n, value: true, oldValue: false }); });
await g.t(3000);
await shot('m04-bark-toast');
const hist = await g.ev(() => { const h = window.npcManager?.conversationHistory?.get?.('joanne_pell') || window.npcManager?.getConversationHistory?.('joanne_pell') || []; return JSON.stringify(h).slice(0, 600); });
const dom = await g.ev(() => document.body.innerText.includes("That's the alarm. Coats on, out we go."));
console.log(JSON.stringify({ before, dom, hist, errs: g.errs }));
await g.close();
