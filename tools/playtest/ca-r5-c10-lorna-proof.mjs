// Live proof for CA R5 C10 (ca18): Lorna's three reset options and each outcome bark in the room. Fresh game only.
// Usage: BE_SPRITE=female_office_worker_v2 node tools/playtest/ca-r5-c10-lorna-proof.mjs <gameId> <port> <outDir> <words|save|silent>
import { start, wg, shot, ev } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out, path] = process.argv.slice(2);
const h = await start(gid, port, { width: 1400, height: 1000 });
const log = [];
const sample = () => ev(h, () => {
  const lg = (window.npcWorldBubbles?.log || []).slice(-3).map(e => e.npcId + ':' + e.event);
  const b = window.npcWorldBubbles, g = (n) => window.gameState?.globalVariables?.[n];
  const says = {};
  for (const id of ['kit_lorna_easton', 'ama_owusu']) { const st = b?.says?.get(id); if (st) says[id] = st.pages[st.page]; }
  return { lg, says, choice: g('kit_ca18_reset_choice'), moved: g('kit_ca18_moved'), done: g('kit_ca18_done'), there: g('kit_ca18_there') };
});
await wg(h, 'kit_quiet', true);
await wg(h, 'kit_ca18_out', true);
let t0 = Date.now(), n = 0;
for (let i = 0; i < 40; i++) {
  const s = await sample(); log.push({ t: ((Date.now() - t0) / 1000).toFixed(1), ...s });
  if (s.says.kit_lorna_easton && n < 2) { await shot(h, out, `ca18_lorna_${path}_ask_bark_${n++}`); }
  await h.t(400);
}
// talk
const r = await ev(h, () => window.__test.interact('kit_lorna_easton'));
log.push({ interact: JSON.stringify(r).slice(0, 200) });
await h.t(2500);
const dl = await ev(h, () => { const s = window.__test.minigame.getState(); return { active: window.__test.minigame.isActive(), text: s?.text, controls: (s?.controls || []).map(c => c.label || c.text || String(c)) }; });
log.push({ dialogue: dl });
for (let i = 0; i < 6; i++) { await h.page.keyboard.press('Space'); await h.t(700); const c = await ev(h, () => window.__test.minigame.getState()?.controls?.length || 0); if (c > 2) break; }
await shot(h, out, `ca18_lorna_${path}_options`);
log.push({ options: await ev(h, () => (window.__test.minigame.getState()?.controls || []).map(c => c.label || c.text || String(c))) });
// PRE_HOLD_MS sits on the open choice (choice 'asked') before picking, so the done backstop can flip it to 'silent' under the chat (R2 M1 path)
for (let i = 0; i < Math.ceil(Number(process.env.PRE_HOLD_MS || 0) / 5000); i++) { await h.t(5000); const s = await sample(); log.push({ preHold: i * 5 + 5, choice: s.choice, done: s.done, moved: s.moved, says: s.says }); }
if (process.env.PRE_HOLD_MS) await shot(h, out, `ca18_lorna_${path}_prehold_options`);
const pat = { words: '^Make it three words', save: '^Add this year', silent: 'Say nothing' }[path];
const ch = await ev(h, (p) => window.__test.minigame.choose(p), pat);
log.push({ chose: JSON.stringify(ch).slice(0, 200) });
await h.t(1500 + Number(process.env.HOLD_MS || 0)); // HOLD_MS keeps Lorna's chat open after the choice (R2 proof: 10000)
await shot(h, out, `ca18_lorna_${path}_reply`);
const rep = await ev(h, () => { const s = window.__test.minigame.getState(); return { active: window.__test.minigame.isActive(), text: s?.text, controls: (s?.controls || []).map(c => c.label || c.text || String(c)) }; });
log.push({ reply: rep });
for (let i = 0; i < 3; i++) { if (!(await ev(h, () => window.__test.minigame.isActive()))) break; await h.page.keyboard.press('Space'); await h.t(700); }
await ev(h, () => window.__test.dismissBlockingUi?.());
await h.t(300);
t0 = Date.now();
n = 0;
for (let i = 0; i < 80; i++) {
  const s = await sample(); log.push({ t: ((Date.now() - t0) / 1000).toFixed(1), ...s });
  if ((s.says.ama_owusu || s.says.kit_lorna_easton) && n < 3) { await shot(h, out, `ca18_lorna_${path}_outcome_bark_${n++}`); }
  await h.t(250);
}
let last = '';
const lines = [];
for (const r of log) { const k = JSON.stringify({ ...r, t: undefined }); if (k !== last) lines.push(JSON.stringify(r)); last = k; }
writeFileSync(`${out}/ca18_lorna_${path}.txt`, lines.join('\n'));
console.log(lines.join('\n'));
console.log('errs', h.errs.slice(0, 3));
await h.browser.close();
