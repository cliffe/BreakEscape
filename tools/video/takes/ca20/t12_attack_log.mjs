// t12_attack_log: the console's Log tab, from Start to the captured row and Jun's chat. Fresh game, no --set flags:
//   tools/video/takes/run-take.sh ca20 t12_attack_log "" "--hide-hud --zoom-step 1"
// One game, replayed: t12 does NOT continue t11's recording. Its setup() (before recording) replays t11's actions in a fresh game, with short holds, up to and including the
// "Sign-in page" pick, and stops short of Start. The recording opens on the Clone tab (Sign-in page chosen, Start not yet pressed) and the body presses Start, then the Log tab.
// Why not "Start in setup": Jun walks in on Start and the row lands at his arrival + 6 s, so pressing Start inside the recording keeps `log-row` measurable and the whole wait on tape.
// Marks: clone-start (Start pressed), log-tab (Log tab clicked), log-row (the captured row exists in the Log: Jun's laptop joined...), log-box (box of that row, with Jun's headshot),
//   frame:log (1.2 s after log-row: the clean row; also `freeze`), chat-open (only if Jun's trap_reasoning chat opens: it does not while the console is open), chat-proof, end (4.7 s after log-row).
// Keep out: score, tally, debrief, HUD (--hide-hud), the objective toast, the Start button's status (we leave the Clone tab at once).
import { sleep, prepare } from './_ca20.mjs';
import { frameCafe, toCafe, hides, hideBox, openConsole, cloneSteps, tabBtn, clickSel, boxSel, consoleBox, waitGlobal } from './_attack.mjs';

export async function setup(page, bridge) {
  await prepare(page, bridge); await toCafe(page, bridge, () => {}); await frameCafe(page); await hides(page);
  await hideBox(page, bridge, () => {}); await openConsole(page, bridge, () => {});
  await cloneSteps(page, () => {}, { start: false, quick: true });
}

export async function run(page, bridge, mark, { narrowed = false } = {}) {
  if (narrowed) { const { narrow } = await import('./_ca20.mjs'); await narrow(page, '.device-frame.rogue-ap', 520); }
  mark('console-box', await consoleBox(page)); await sleep(500);
  if (!(await clickSel(page, '.rogue-ap-start'))) throw new Error('no Start button');
  mark('clone-start'); await sleep(350);
  if (!(await tabBtn(page, 'Log'))) throw new Error('no Log tab');
  mark('log-tab'); await page.mouse.move(40, 40);
  // wait for the captured row (Jun's arrival + 6 s)
  const t0 = Date.now(); let row = null;
  while (Date.now() - t0 < 120000 && !row) {
    row = await page.evaluate(() => { const li = [...document.querySelectorAll('.rogue-ap-log-line')].find(e => /took his work email and password/i.test(e.innerText)); if (!li) return null; const r = li.getBoundingClientRect(); return { box: [r.x, r.y, r.width, r.height].map(Math.round), text: li.innerText.replace(/\s+/g, ' ').trim(), head: !!li.querySelector('.rogue-ap-headshot') }; });
    if (!row) await sleep(50);
  }
  if (!row) throw new Error('the captured row never appeared');
  mark('log-row', { waitedS: +((Date.now() - t0) / 1000).toFixed(1), jun: await waitGlobal(page, 'ca20_jun_seated', 1) });
  mark('log-box', row.box); mark('log-lines', await page.$$eval('.rogue-ap-log-line', els => els.map(e => e.innerText.replace(/\s+/g, ' ').trim())));
  await sleep(1200); mark('frame:log'); mark('freeze');
  mark('log-state', await page.evaluate(() => ({ chat: !!document.querySelector('.person-chat, .person-chat-minigame, [class*=person-chat]'), forbidden: /exercise|break escape/i.test(document.body.innerText) })));
  // Jun's chat is queued for row + 2 s but does NOT open while the console is open (checked: still closed 12 s after the row; it opens when the console is closed).
  // So chat-open is marked only if it appears, and the take simply holds the Log. The script's "may show" never happens with the console open.
  const tRow = Date.now() - 1200; let chat = false;
  while (Date.now() - tRow < 4700) { chat = await page.evaluate(() => { try { const m = window.__test.getState().activeMinigame; return !!(m && /person-chat/i.test(JSON.stringify(m))); } catch (_) { return false; } }).catch(() => false); if (chat) { mark('chat-open'); break; } await sleep(50); }
  mark('chat-proof', { chatOpen: chat });
  mark('end');
}
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: false });
