// C2 proof: ca04 episode-complete modal names Thandiwe until kit_ca04_host_said.
// X1 live proof: a CA episode holds its success screen until the player ends it after the debrief.
//   node x1-ca-end-proof.mjs <mode> <gameId> <port> <outDir>   mode: keep (ca04) | finish (ca17, Finish then End)
// The game is seeded to the point after the defend round (new-game.sh --set ...), then the proof completes the
// mission's conclusion task so the success screen is pending, as it is at the real defend completion.
import { launch, sleep } from './_pl.mjs';
const [mode, gid, port, out, concludeTask] = process.argv.slice(2);
const L = await launch(gid, port, out);
const P = L.page;
const ev = (f, ...a) => P.evaluate(f, ...a).catch((e) => ({ err: String(e).slice(0, 200) }));
const step = (n, pass, x = {}) => console.log('STEP', n, pass ? 'PASS' : 'FAIL', JSON.stringify(x).slice(0, 400));
const txt = () => ev(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 1500));
const clickBtn = (re) => ev((src) => { const r = new RegExp(src); const b = [...document.querySelectorAll('button')].find((x) => r.test(x.textContent.trim()) && x.offsetParent); if (b) { b.click(); return b.textContent.trim(); } return null; }, re.source);
const has = (id) => ev((i) => !!document.getElementById(i), id);
const waitFor = async (fn, ms = 20000) => { const e = Date.now() + ms; while (Date.now() < e) { if (await fn()) return true; await sleep(300); } return false; };
const worldPos = (npc) => ev((id) => { const n = window.npcManager?.npcs?.get?.(id); return n ? { x: n.sprite?.x, y: n.sprite?.y } : null; }, npc);

const g = () => ev(() => window.gameState?.globalVariables?.kit_ca04_host_said);
const openKiosk = async () => {
  await ev(() => window.__test.moveToNear('training_kiosk', { timeoutMs: 20000 }));
  for (let i = 0; i < 4; i++) {
    const r = await ev(() => window.__test.interact('training_kiosk', { timeoutMs: 15000 }));
    await sleep(2500);
    if (await ev(() => !!document.querySelector('.minigame-container, .minigame-overlay, [class*=kiosk]'))) return r;
  }
};
const closeKiosk = async () => { await ev(() => window.__test.minigame.close()); await sleep(1500); };
const epi = await ev(() => { const e = window.gameScenario.social.awarenessEpisode; return { id: e.id, stages: e.stages }; });
const at = epi.stages.indexOf('debrief');
await ev(([id, st, at]) => window.stateSync.writeGlobal(`episode_${id}_state`, { v: 1, done: st.slice(0, at), stage: 'debrief' }), [epi.id, epi.stages, at]);
await sleep(800);
step('global false at start', (await g()) !== true, { g: await g() });
await openKiosk();
await sleep(1500);
await L.shot('c2_00_debrief_open');
await closeKiosk();
await L.shot('c2_01_warning_before');
const w1 = await txt();
step('modal up and names Thandiwe while global false', /Episode complete/i.test(w1) && /Thandiwe/i.test(w1), { t: w1.slice(0, 400) });
await ev(() => document.getElementById('ending-check-keep').click());
await sleep(2000);
await ev(() => window.__test.moveToNear('thandiwe_moyo', { timeoutMs: 20000 }));
await ev(() => window.__test.interact('thandiwe_moyo', { timeoutMs: 15000 }));
await sleep(3500);
await L.shot('c2_02_thandiwe');
for (let i = 0; i < 12 && (await g()) !== true; i++) {
  // only the conversation's own buttons: never an objectives-panel "End the episode" button, which would release the held ending
  await ev(() => { const b = document.querySelector('.person-chat-choice-button') || document.querySelector('.person-chat-continue-button'); if (b) b.click(); }); await sleep(1200);
}
step('global true after the chat', (await g()) === true, { g: await g() });
await L.shot('c2_03_after_chat');
await ev(() => window.__test.minigame.close?.());
await sleep(1500);
// the debrief reopened from the held state: ask the same question again, as the kiosk's cleanup does
ev(() => window.endingCheck.confirmCaEnd({ config: window.breakEscapeConfig, lines: [], reask: true }));
await waitFor(() => has('ending-check-overlay'), 15000);
console.log('DBG', JSON.stringify(await ev(() => ({ held: window.endingCheck.hasHeld?.(), asking: window.endingCheck.isAsking?.(), conv: !!document.querySelector('.npc-conversation, #person-chat, [class*=person-chat]') }))));
await L.shot('c2_04_warning_after');
const w2 = await txt();
step('modal no longer names Thandiwe', /Episode complete/i.test(w2) && !/word with Thandiwe|Thandiwe is here in the training room/i.test(w2), { t: w2.slice(0, 400) });
console.log('ERRS', JSON.stringify(L.errs.slice(0, 5)));
await L.browser.close();
