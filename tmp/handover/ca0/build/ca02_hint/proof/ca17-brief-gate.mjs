// Live proof of ca17's wiring on the REAL path (bootstrap, server sync, reload at each step).
//   game: tools/playtest/new-game.sh ca17_acceptable_use_defend (a fresh game per path; no DB rows are added)
//   node ca17-wiring-proof.mjs <landed|leave|x> <gameId> <port> <outDir>
import { launch, sleep } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca02-hint/tools/playtest/ca0_proofs/_pl.mjs';
const [path, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { path, gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 700)); };
const txt = () => L.page.evaluate(() => (document.querySelector('.minigame-container, .minigame-overlay, #minigame-container')?.innerText || document.body.innerText).replace(/\n+/g, ' | ').slice(0, 900));
const btns = () => L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim()).filter(Boolean).slice(0, 30));
const state = async () => ({ landed: await L.page.evaluate(() => window.gameState?.globalVariables?.e17_landed), epState: await L.page.evaluate(() => { const s = window.MinigameFramework?.currentMinigame?.getTestState?.(); return s?.episode?.stage ?? null; }), btns: await btns() });
const press = async (re) => { const ok = await L.page.evaluate((s) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && new RegExp(s, 'i').test(b.innerText)); if (!b) return false; b.click(); return true; }, re); await sleep(900); return ok; };
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(700); };
const open = async () => { const r = await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const reload = async (tag) => { await sleep(2500); await L.browser.close(); L = await launch(gid, port, out); await open(); step('reload-' + tag, await state()); };
const shot = (n) => L.shot(`ca17_${path}_${n}`);
await open();
step('opened', await state()); await shot('00_brief');
await click('.epr-start');
step('play-panel', { text: await txt(), ...(await state()) }); await shot('01_play_panel');
await click('.epr-launch');
step('scene-open', await state()); await shot('02_desk');
if (path === 'x') {
  await L.page.evaluate(() => window.MinigameFramework.currentMinigame.requestClose()); await sleep(900);
  step('after-x', await state()); await reload('after-x');
} else if (path === 'leave') {
  await click('.shd-leave'); step('summary-leave', { text: await txt() }); await shot('03_summary_leave');
  await click('.shd-finish'); await sleep(1500);
} else {
  for (const id of ['conv', 'shield', 'customers']) await click(`[data-item-id="${id}"]`);
  await shot('03_looked');
  await click('.shd-send'); step('summary-landed', { text: await txt() }); await shot('03_summary_landed');
  await click('.shd-finish'); await sleep(1500);
}
if (path !== 'x') {
  step('flip', { text: await txt(), ...(await state()) }); await shot('04_flip');
}

if (path !== 'x') {
  await press('^Continue'); step('defend-launch', { text: await txt(), ...(await state()) }); await shot('06_defend_launch');
  // The shared-desk week (defend.practice), driven as in ca17-week-proof.mjs
  await click('.epr-launch');
  const wk = () => L.page.evaluate(() => { const m = window.MinigameFramework?.currentMinigame; const s = m?.getTestState?.(); return { open: !!m, scene: m?._sceneType ?? null, week: s?.sharedDeskWeek ?? null, carry: !!document.querySelector('.shd-carry') }; });
  step('week-open', await wk()); await shot('06b_week_open');
  const setAll = async (pick) => {
    const ids = await L.page.evaluate(() => [...document.querySelectorAll('.shd-tile')].map(t => t.dataset.callId));
    for (let i = 0; i < ids.length; i++) { await click(`.shd-tile[data-call-id="${ids[i]}"]`); await L.page.evaluate((k) => document.querySelectorAll('.shd-opt')[k]?.click(), pick(i)); await sleep(400); }
  };
  for (let run = 1; run <= 4; run++) {
    await setAll((i) => (run === 1 ? 0 : 1));
    await click('.shd-run'); step('week-run' + run, await wk()); await shot('06c_week_run' + run);
    if ((await wk()).carry) break;
  }
  await click('.shd-carry'); await sleep(1500);
  step('after-carry', { text: await txt(), ...(await state()) }); await shot('06d_after_carry');
  await press('Open the cards'); step('drill-intro', { text: await txt() }); await shot('07_drill_intro');
  await press('Start sorting');
  const bank = JSON.parse(process.env.BANK || '{}'); const seen = [];
  for (let i = 0; i < 9; i++) {
    const sit = await L.page.evaluate(() => document.querySelector('.sd-situation')?.textContent || null);
    if (!sit) break;
    const ans = bank[sit] || 'ask'; seen.push([sit, ans]);
    // S07 is the grey card: choose Ask first once to show the safe-choice feedback; otherwise answer wrongly once to show the wrong string
    const pick = (i === 0 && ans !== 'ask') ? (ans === 'allowed' ? 'Not allowed' : 'Allowed') : ({ allowed: 'Allowed', not_allowed: 'Not allowed', ask: 'Ask first' })[ans];
    await L.page.evaluate((w) => { const b = [...document.querySelectorAll('.sd-bins button')].find(b => b.innerText.includes(w)); b?.click(); }, pick); await sleep(600);
    if (i < 2) { step('card' + i, { sit, pick, fb: await L.page.evaluate(() => document.querySelector('.sd-feedback')?.innerText || null) }); await shot('08_card' + i); }
    await press('Next card|See where they went');
  }
  step('drill-summary', { seen, text: await txt() }); await shot('09_drill_summary');
  await press('See where they went|Continue|Done|Close');
  step('after-drill', { text: await txt(), ...(await state()) }); await shot('10_after_drill');
}

if (path !== 'x') {
}
// Gate: after the shared-desk week and the cards drill, shoot the defend sort brief before Start.
await press('^Open the inbox'); await sleep(1500);
step('brief', { btns: await btns(), text: await L.page.evaluate(() => (document.querySelector('.tri-brief, .tri-start')?.closest('.minigame-container, .minigame-overlay, #minigame-container')?.innerText || document.body.innerText).replace(/\n+/g, ' | ')) });
await shot('99_defend_brief');
await L.browser.close();
