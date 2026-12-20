// CA S4 E live proof: the pretext finish card waits for the last spoken line.
//   node pretext-voice-wait-proof.mjs <ca12|m01> <gameId> <port> <outDir>
// ca12: opens Delphine's merrin_front_desk call, ends it with a real click ("Not to worry"), once with
// the chat's own ttsManager.isPlaying forced true for 4 s (a keyless server plays no audio, so this
// stands in for a clip) and once untouched. m01: an ordinary person chat, which must not use the wait.
import { launch, sleep } from './_pl.mjs';
const [mode, gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out); const P = L.page;
const ev = (f, ...a) => P.evaluate(f, ...a).catch(e => ({ __err: String(e).slice(0, 160) }));
const view = async () => { const s = await ev(() => window.__test.minigame.getState()); return { text: (s?.dialogue?.text || '').slice(0, 100), choices: (s?.dialogue?.choices || []).map(c => c.text.slice(0, 50)) }; };
const waitFor = async (fn, ms = 30000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await sleep(300); } return false; };
const card = () => ev(() => !!document.querySelector('.pretext-debrief-outcome'));
const open = (npc, extra) => ev(([n, x]) => { window.MinigameFramework.startMinigame('person-chat', null, { npcId: n, startKnot: 'start', requiresKeyboardInput: true, ...x }); return 'started'; }, [npc, extra]);
const res = { mode, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log('STEP', n, JSON.stringify(o).slice(0, 500)); };
const waitLogs = () => L.log.filter(l => /\[pretext\] finish card|\[pretext\]/.test(l));
if (mode === 'ca12') {
  for (const run of ['held', 'untouched']) {
    await ev(() => window.__test.minigame.close?.()); await sleep(1500);
    await ev(c => { window.gameState.globalVariables['pretext_' + c + '_state'] = null; }, 'merrin_front_desk');
    step(run + ':open', { r: await open('delphine_reception', { pretextCallId: 'merrin_front_desk', blanks: {}, title: 'Delphine Arvanitis' }) });
    await waitFor(async () => (await view()).choices.length > 0, 40000);
    step(run + ':hub', await view());
    if (run === 'held') {
      await ev(() => { const mg = window.MinigameFramework.currentMinigame; window.__held = true; mg.ttsManager.isPlaying = () => window.__held; return typeof mg.ttsManager.isPlaying; });
    }
    const t0 = Date.now();
    step(run + ':click', { r: await ev(t => window.__test.minigame.clickText(t), 'Not to worry') });
    // the story ends, 1 s later the finish runs
    const seen = [];
    for (let i = 0; i < 16; i++) { await sleep(500); seen.push({ ms: Date.now() - t0, card: await card(), open: !!(await ev(() => window.MinigameFramework.currentMinigame?._pretext)), over: await ev(() => /ESC to (close|exit)/.test(document.body.innerText)) }); }
    step(run + ':during', { seen: seen.filter((_, i) => i % 2 === 0) });
    await L.shot(run + '_1_while_held');
    if (run === 'held') { await ev(() => { window.__held = false; }); const t1 = Date.now(); await waitFor(card, 5000); step('held:released', { cardAfterMs: Date.now() - t1, card: await card() }); }
    await L.shot(run + '_2_card');
    step(run + ':logs', { logs: waitLogs() });
    await ev(() => window.__test.minigame.close?.()); await sleep(1500);
  }
} else {
  step('open', { r: await open('sarah_obrien', {}) });
  await waitFor(async () => { const v = await view(); return v.text || v.choices.length; }, 30000);
  step('view', { ...(await view()), pretext: await ev(() => !!window.MinigameFramework.currentMinigame?._pretext) });
  await waitFor(async () => (await view()).choices.length > 0, 40000);
  await L.shot('m01_1_chat');
  const v = await view();
  step('choices', v);
  if (v.choices[0]) step('click', { r: await ev(t => window.__test.minigame.clickText(t), v.choices[0]) });
  await sleep(6000);
  step('after', { ...(await view()), card: await card(), pretext: await ev(() => !!window.MinigameFramework.currentMinigame?._pretext) });
  await L.shot('m01_2_after');
  await ev(() => window.__test.minigame.close?.()); await sleep(1500);
  step('closed', { open: await ev(() => !!window.MinigameFramework.currentMinigame), logs: waitLogs() });
}
res.errs = L.errs; L.save('result-' + mode + '.json', res); L.save('console-' + mode + '.log', L.log.join('\n'));
console.log('ERRS', JSON.stringify(L.errs).slice(0, 400));
await L.browser.close();
