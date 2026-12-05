// Live proof of the reply-board play scene on the REAL path (bootstrap, server sync, reload).
//   RB_DIRECT=1 RB_SIZE=1280x720 RB_TAG=r2_ca16: boot a game whose scenario holds a reply-board play scene (ca16_insider_risk),
//   open the scene directly with the scenario's own params, take board/picked/reply shots and run the geometry checks
//   (PASS/FAIL per check). No episode flow, no reload.
//   game: scenarios/test_reply_board's content as a fresh game (see its README)
//   node reply-board-proof.mjs <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const [RW, RH] = (process.env.RB_SIZE || '1280x800').split('x').map(Number);
let L = await launch(gid, port, out, { width: RW, height: RH });
const res = { gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 400)); };
const state = () => L.page.evaluate(() => { const m = window.MinigameFramework?.currentMinigame; const s = m?.getTestState?.(); return { scene: m?._sceneType ?? null, epStage: s?.episode?.stage ?? null, playHeld: s?.episode?.playHeld ?? null, rb: s?.replyBoard ?? null, counter: document.querySelector('.rb-counter')?.textContent ?? null, pipsUsed: document.querySelectorAll('.rb-pip-used').length, submit: document.querySelector('.rb-submit')?.textContent ?? null, log: document.querySelector('.rb-log')?.textContent ?? null, heading: document.querySelector('.rb-heading, .epr-heading')?.textContent ?? null }; });
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(700); };
const open = async () => { const r = await L.page.evaluate(() => window.__test.interact('ep_kiosk')); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const reload = async (tag) => { await sleep(2500); await L.browser.close(); L = await launch(gid, port, out); await open(); step('reload-' + tag, await state()); };
const shot = (n) => L.shot(`rb_${n}`);
const pickRow = async (slot) => { await L.page.click(`.rb-option[data-slot="${slot}"]`); await sleep(300); };
const pickAsk = async (id) => { await L.page.click(`.rb-ask[data-ask="${id}"]`); await sleep(300); };

if (process.env.RB_DIRECT) {
  const tag = process.env.RB_TAG || 'rb';
  const checks = [];
  const check = (n, pass, ev) => { checks.push({ n, pass, ev }); console.log(pass ? 'PASS' : 'FAIL', n, JSON.stringify(ev)); };
  const started = await L.page.evaluate(() => {
    const find = (o, d = 0) => { if (!o || typeof o !== 'object' || d > 12) return null; if (o.scene === 'reply-board' && o.params) return o.params; for (const k of Object.keys(o)) { const r = find(o[k], d + 1); if (r) return r; } return null; };
    const params = find(window.gameScenario);
    if (!params) return { ok: false, why: 'no reply-board params' };
    window.MinigameFramework.startMinigame('reply-board', null, JSON.parse(JSON.stringify(params)));
    return { ok: true };
  });
  step('direct-start', started); await sleep(1200);
  await shot(`${tag}_${RW}x${RH}_send`);
  await click('.rb-send');
  await shot(`${tag}_${RW}x${RH}_board`);
  const geo = () => L.page.evaluate(() => {
    const r = (e) => { const b = e?.getBoundingClientRect(); return b ? { top: b.top, bottom: b.bottom, left: b.left, right: b.right, h: b.height } : null; };
    const root = document.querySelector('.rb-root');
    const asks = [...document.querySelectorAll('.rb-ask')];
    const line = document.querySelector('.rb-line');
    const log = document.querySelector('.rb-log');
    return { rootScroll: root?.scrollTop, root: r(root), submit: r(document.querySelector('.rb-submit')), actions: r(document.querySelector('.rb-actions')), lastAsk: r(asks.at(-1)), log: r(log), logLines: log ? log.querySelectorAll('.rb-line').length : 0, lineHeight: line ? getComputedStyle(line).lineHeight : null, rowLH: getComputedStyle(document.querySelector('.rb-option')).lineHeight };
  });
  // pick the first row and first ask, submit, read the reply card
  await L.page.click('.rb-option:not(.rb-ask)'); await sleep(300);
  await L.page.click('.rb-ask'); await sleep(300);
  await shot(`${tag}_${RW}x${RH}_picked`);
  await L.page.evaluate(() => { document.querySelector('.rb-root').scrollTop = 0; }); await sleep(300);
  let g = await geo();
  check('rb-submit inside rb-root at scrollTop 0', g.rootScroll === 0 && g.submit.top >= g.root.top && g.submit.bottom <= g.root.bottom && g.submit.left >= g.root.left && g.submit.right <= g.root.right, { scroll: g.rootScroll, submit: g.submit, root: g.root });
  await L.page.evaluate(() => { const a = [...document.querySelectorAll('.rb-ask input')].at(-1); a.focus(); }); await sleep(500);
  g = await geo();
  check('focused last ask bottom at or above rb-actions top', g.lastAsk.bottom <= g.actions.top, { lastAskBottom: g.lastAsk.bottom, actionsTop: g.actions.top });
  await shot(`${tag}_${RW}x${RH}_lastfocus`);
  await L.page.click('.rb-ask'); await sleep(300);
  await click('.rb-submit');
  g = await geo();
  await shot(`${tag}_${RW}x${RH}_reply`);
  check('rb-line computed line-height is not 0', !!g.lineHeight && parseFloat(g.lineHeight) > 0, { lineHeight: g.lineHeight, optionLineHeight: g.rowLH });
  check('rb-log tall enough for its lines', g.log && g.log.h >= 24 * g.logLines, { height: g.log?.h, lines: g.logLines });
  L.save(`${tag}_${RW}x${RH}_checks.json`, checks);
  console.log('SUMMARY', checks.filter((c) => c.pass).length + '/' + checks.length, 'ERRS', JSON.stringify(L.errs));
  await L.browser.close();
  process.exit(0);
}
await open(); await click('.epr-start');
step('mistake', await state());
await click('.epr-launch');
for (let i = 0; i < 2; i++) { await L.page.evaluate(() => { const r = document.querySelector('.epr-sbx-radio'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }); await click('.epr-sbx-confirm'); }
step('flip', await state());
await reload('flip');
await click('.aw-continue');
step('play-panel', await state()); await shot('00_play_panel');
await click('.epr-launch');
step('scene-send', await state()); await shot('01_send');
await click('.rb-send');
step('board', await state()); await shot('02_board');
// X part-way writes nothing
await L.page.click('.rb-bar .se-overlay-close'); await sleep(900);
step('after-x', await state()); await shot('03_after_x');
await reload('after-x');
await click('.epr-launch');
step('scene-reopened', await state());
await click('.rb-send');
await pickRow(3); await pickAsk('name'); await shot('04_picked');
await click('.rb-submit');
step('follow-up-1-refused', await state()); await shot('05_followup_refused');
await pickRow(4); await pickAsk('team');
await click('.rb-submit');
step('follow-up-2-curious', await state()); await shot('06_quiet');
await click('.rb-see');
step('reveal', await state()); await shot('07_reveal');
await click('.rb-next');
step('last', await state()); await shot('08_last');
await click('.rb-finish'); await sleep(1500);
step('after-finish', await state()); await shot('09_after_finish');
await reload('after-finish'); await shot('10_after_reload');
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
L.save('rb_result.json', res);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
