// Person-channel pretext call: does a reload before the call closes replay the greeting with no choices?
// (phone channel fixed in 2334c57e9; this checks person-chat on ca12's merrin_front_desk call, Delphine at reception.)
//   game: tools/playtest/new-game.sh ca12_visitor_tailgater
//   node person-pretext-reload-proof.mjs <mode> <gameId> <port> <outDir>
//   mode: grant  = ask for the door with influence raised, reload on the grant line
//         leave  = pick the "leave it at the desk" END line, reload on it
//         mid    = reload at the hub with choices up (control)
import { launch, sleep } from './_pl.mjs';
const [mode, gid, port, out] = process.argv.slice(2);
const CALL = 'merrin_front_desk', NPC = 'delphine_reception', CHAR = 'delphine';
const L = await launch(gid, port, out); const P = L.page;
const res = { mode, gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log('STEP', n, JSON.stringify(o, (k, v) => (v && typeof v === 'object' && v.sys) ? '[scene]' : v).slice(0, 600)); };
const ev = (f, ...a) => P.evaluate(f, ...a).catch(e => ({ __err: String(e).slice(0, 120) }));
const mg = () => ev(() => window.__test.minigame.getState());
const which = () => ev(() => window.__test.minigame.which?.() ?? null);
const globals = () => ev((c) => { const g = window.gameState.globalVariables; const o = {}; for (const k of Object.keys(g)) if (k.startsWith('pretext_' + c) || /^ca12_/.test(k) || /^episode_e12/.test(k)) o[k] = g[k]; return o; }, CALL);
const view = async () => { const s = await mg(); return { which: await which(), text: (s?.dialogue?.text || '').slice(0, 120), choices: (s?.dialogue?.choices || []).map(c => c.text.slice(0, 60)), ended: s?.dialogue?.ended ?? s?.ended, keys: s ? Object.keys(s).slice(0, 12) : null }; };
const waitFor = async (fn, ms = 30000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await sleep(400); } return false; };
const BLANKS = mode === 'grant' ? { recipient: { value: 'merrin_partner', label: 'Catherine Merrin' } } : {};
const openCall = () => ev(([n, c, B]) => { window.MinigameFramework.startMinigame('person-chat', null, { npcId: n, startKnot: 'start', pretextCallId: c, blanks: B, requiresKeyboardInput: true, title: 'Delphine Arvanitis' }); return 'started'; }, [NPC, CALL, BLANKS]);
const reload = async () => {
  await sleep(1500);
  await P.reload({ waitUntil: 'domcontentloaded', timeout: 180000 });
  for (let t = 0; t < 40; t++) { const b = P.getByRole('button', { name: /^Resume$/ }); if (await b.count().catch(() => 0)) { await b.first().click().catch(() => {}); await sleep(1500); break; } await sleep(500); }
  for (let t = 0; t < 360; t++) { const shown = await ev(() => { const p = document.querySelector('.title-screen-prompt'); return !!p && getComputedStyle(p).visibility !== 'hidden'; }); if (shown === true) { await P.keyboard.press('Space'); await sleep(1500); break; } await sleep(500); }
  await P.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body, null, { timeout: 300000 });
  await sleep(2500);
  for (let i = 0; i < 6; i++) { const s = await ev(() => window.__test.getState?.() ?? null); await ev(() => { try { window.phoneRinger?.close?.(); } catch (_) {} }); if (s?.blockingUi) { await ev(b => window.__test.dismissBlockingUi(/tutorial/i.test((b.classes || '') + b.text) ? 'figure it out' : null), s.blockingUi); await sleep(700); continue; } if (s?.activeMinigame) { await ev(() => window.__test.minigame.close()); await sleep(700); continue; } break; }
  await ev(() => window.__test.throttleFps(20));
};
const click = async (t) => { await waitFor(async () => (await view()).choices.some(c => c.includes(t.slice(0, 20))), 30000); const r = await ev(x => window.__test.minigame.clickText(x), t); await sleep(1500); return r; };

await ev(() => { window.__caps = []; });
if (mode === 'grant') await ev(() => { window.gameState.globalVariables.se_intel_merrin_partner_travel = true; window.gameState.globalVariables.se_intel_merrin_courier_routine = true; });
step('open', { r: await openCall() });
await waitFor(async () => (await view()).choices.length > 0, 40000);
step('hub', await view()); await L.shot(`${mode}_1_hub`);
if (mode === 'grant') {
  await ev(([c]) => window.socialInfluence.setInfluence(c, 100, 'proof', {}), [CHAR]);
  step('influence', { inf: await ev(c => window.socialInfluence.getInfluence?.(c), CHAR) });
  step('say', { r: await click('sample box') });
  step('ask', { r: await click('Any chance you can buzz me through') });
} else if (mode === 'leave') {
  step('leave', { r: await click('Not to worry') });
}
await waitFor(async () => true, 1500);
const before = await view(); step('before-reload', { ...before, globals: await globals() }); await L.shot(`${mode}_2_before_reload`);
await reload();
step('after-reload', { which: await which(), globals: await globals() });
step('reopen', { r: await openCall() });
await sleep(4000);
const after = await view(); step('after-reopen', { ...after, globals: await globals() }); await L.shot(`${mode}_3_after_reopen`);
// can the call still finish? click the first choice if any, else close, then read outcome
let fin = {};
if (after.choices.length) { fin.click = await click(after.choices[0]); await sleep(2000); }
fin.view = await view(); fin.globals = await globals();
if (fin.view.which?.id === 'person-chat') { await ev(() => window.__test.minigame.close()); await sleep(3000); fin.afterClose = { which: await which(), globals: await globals() }; }
step('finish', fin); await L.shot(`${mode}_4_finish`);
res.errs = L.errs; L.save(`person-reload-${mode}.json`, res); L.save(`console-${mode}.log`, L.log.join('\n'));
console.log('ERRS', JSON.stringify(L.errs).slice(0, 500));
await L.browser.close();
