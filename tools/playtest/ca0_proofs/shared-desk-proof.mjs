// Live proof of the shared-desk scene on the REAL path (bootstrap, server sync, reload at each step).
//   game: tools/playtest/new-game.sh test_play_stage (a fresh game per path; no DB rows are added)
//   The fixture's play block names 'play-stage-test'; this script swaps it for 'shared-desk' + params in
//   the page's scenario copy only (client side, re-applied after each reload). No game record is edited.
//   node shared-desk-proof.mjs <landed|leave|x> <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [path, gid, port, out] = process.argv.slice(2);
const DESK = {
  heading: 'Dispatch PC', intro: 'Your converter is running. You have one file to get out. Click round and choose.',
  layers: [{ id: 'converter', label: 'The converter' }, { id: 'protection', label: 'No protection' }, { id: 'desktopfile', label: 'A file on show' }, { id: 'signin', label: 'A signed-in session' }, { id: 'drive', label: 'The shared drive' }],
  items: [
    { id: 'conv', kind: 'app', label: 'Free converter', zone: 'taskbar', finds: ['converter'], look: 'Your converter. It is running with the dispatcher\'s rights, so it sees what they see.' },
    { id: 'shield', kind: 'app', label: 'Antivirus', zone: 'taskbar', finds: ['protection'], look: 'Paused. Someone paused it to install the converter, and nobody turned it back on.' },
    { id: 'pin', kind: 'txt', label: 'fuel_card_PIN.txt', finds: ['desktopfile'], send: true, look: 'A fuel card PIN, in a file on the desktop. Small, but real.' },
    { id: 'mail', kind: 'mail', label: 'Dispatch mail', finds: ['signin'], look: 'Already signed in as the dispatcher. Nobody had to guess a password.' },
    { id: 'drive', kind: 'dir', label: 'Shared drive', finds: ['drive'], send: true, look: 'The whole depot rota, customer list and contracts. One folder, everyone can read it.' },
    { id: 'note', kind: 'note', label: 'Post-it', zone: 'note', look: 'A sign-in written on a note stuck to the monitor.' }
  ],
  prizes: [{ item: 'pin', lands: false, summary: 'You sent a PIN. It helps a little, and it will be changed this week.' }, { item: 'drive', lands: true, summary: 'You sent the shared drive. It relied on a paused shield, a shared session and a converter nobody approved.' }],
  leave: { label: 'Log off with nothing', summary: 'You left empty-handed. The converter stays installed until someone removes it.' },
  summaryLast: 'None of this needed a break-in.', summaryFooter: 'Every way in here was a small shortcut.', trackerLabel: 'Ways in found'
};
let L = await launch(gid, port, out);
const res = { path, gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 400)); };
const state = () => L.page.evaluate(() => { const m = window.MinigameFramework?.currentMinigame; const s = m?.getTestState?.(); return { scene: m?._sceneType ?? null, stage: s?.episode?.stage ?? null, sd: s?.sharedDesk ?? null, landed: window.gameState?.globalVariables?.tps_landed, tracker: document.querySelector('.shd-tracker-count')?.textContent ?? null, flip: document.querySelector('.aw-flip .aw-play')?.textContent ?? null, monitor: !!document.querySelector('.pc-monitor .shd-root'), cancel: [...document.querySelectorAll('button')].some((b) => /cancel/i.test(b.textContent)) }; });
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(700); };
const swap = (desk) => L.page.evaluate((d) => { const f = (o) => { if (!o || typeof o !== 'object') return null; if (o.awarenessEpisode) return o.awarenessEpisode; for (const k of Object.keys(o)) { const r = f(o[k]); if (r) return r; } return null; }; const ep = f(window.gameScenario); ep.play = { scene: 'shared-desk', landedGlobal: 'tps_landed', params: d }; return !!ep; }, desk);
const open = async () => { const r = await L.page.evaluate(() => window.__test.interact('ep_kiosk')); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const reload = async (tag) => { await sleep(2500); await L.browser.close(); L = await launch(gid, port, out); await open(); step('reload-' + tag, await state()); };
const shot = (n) => L.shot(`sd_${path}_${n}`);
await open();
await click('.epr-start');
step('play-stage', await state());
step('swapped', { ok: await swap(DESK) });
await click('.epr-launch');
step('scene-open', await state()); await shot('01_open');
for (const id of ['conv', 'shield', 'mail']) await click(`[data-item-id="${id}"]`);
step('looked-3', await state()); await shot('02_looked_three');
if (path === 'x') {
  await click('[data-item-id="drive"]'); await click('.shd-send'); step('summary-shown', await state()); await shot('03_summary_before_x');
  await L.page.evaluate(() => window.MinigameFramework.currentMinigame.requestClose()); await sleep(900);
  step('after-x', await state()); await shot('04_after_x');
  await reload('after-x'); await swap(DESK);
  await click('.epr-launch');
  step('scene-reopened', await state()); await shot('05_reopened_fresh');
} else if (path === 'leave') {
  await click('.shd-leave'); step('summary-leave', await state()); await shot('03_summary_leave');
  await click('.shd-finish'); await sleep(1500);
  step('after-finish', await state()); await shot('04_after_finish');
  await reload('after-finish'); await shot('05_after_reload');
} else {
  await click('[data-item-id="drive"]');
  step('drive-looked-send-offered', { send: await L.page.evaluate(() => !!document.querySelector('.shd-send')), ...(await state()) }); await shot('03_send_offered');
  await click('.shd-send'); step('summary-landed', await state()); await shot('04_summary_landed');
  await click('.shd-finish'); await sleep(1500);
  step('after-finish', await state()); await shot('05_after_finish');
  await reload('after-finish'); await shot('06_after_reload');
}
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
L.save(`sd_${path}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
