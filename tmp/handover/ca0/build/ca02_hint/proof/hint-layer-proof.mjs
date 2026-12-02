// Live proof steps 1-3: node hint-layer-proof.mjs <gid> <port> <outDir>   (Node 24)
import { launch, sleep } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca02-hint/tools/playtest/ca0_proofs/_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out);
const P = L.page;
const step = (n, pass, ev = {}) => console.log('STEP', n, pass === null ? 'INFO' : pass ? 'PASS' : 'FAIL', JSON.stringify(ev).slice(0, 700));
const tri = async () => (await P.evaluate(() => window.__test.minigame.getState()).catch(() => null))?.triage ?? null;
const visLines = () => P.evaluate(() => [...document.querySelectorAll('.tri-actions .tri-verdict-hint')].filter(n => !n.hidden).length);
const allLines = () => P.evaluate(() => document.querySelectorAll('.tri-actions .tri-verdict-hint').length);
const btnName = () => P.evaluate(() => { const b = document.querySelector('.tri-actions .tri-verdict[data-verdict="trust"]'); return b ? { aria: b.getAttribute('aria-label'), text: b.textContent.trim().slice(0, 60), described: !!b.getAttribute('aria-describedby') } : null; });
const heights = () => P.evaluate(() => { const p = document.querySelector('.mail-read-pane'), a = document.querySelector('.tri-actions'); if (!p) return null; const ph = p.clientHeight, ah = a ? Math.round(a.getBoundingClientRect().height) : 0; return { pane: ph, bar: ah, reading: ph - ah, scrollTop: p.scrollTop, scrollH: p.scrollHeight }; });
const row = async (id) => { const bk = await P.$('.mail-back'); if (bk && await bk.isVisible()) { await bk.click(); await sleep(300); } const i = ((await tri())?.messages ?? []).findIndex(m => m.id === id); await P.locator('.mail-row').nth(i).click({ timeout: 10000 }); await sleep(600); };
const verdict = async (v) => { await P.locator(`.tri-actions .tri-verdict[data-verdict="${v}"]`).first().click({ timeout: 8000 }); await sleep(500); for (let k = 0; k < 3; k++) { const c = await P.$('.tri-sheet-backdrop .tri-confirm, .tri-confirm'); if (!c || !(await c.isVisible())) break; await c.click(); await sleep(700); } };
const next = async () => { const n = await P.$('.tri-next'); if (n) { await n.click(); await sleep(700); } return !!n; };
const openWs = async (id) => { for (let i = 0; i < 40; i++) { if ((await P.evaluate(() => window.__test.minigame.which?.()?.id)) === 'inbox-triage') break; if (i % 4 === 0) await P.evaluate((x) => window.__test.interact(x), id).catch(() => {}); await sleep(900); } await sleep(800); const s = await P.$('.tri-start'); if (s && await s.isVisible()) { await s.click(); await sleep(1000); } };
const closeMg = async () => { await P.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(900); };
const mode = async () => (await tri())?.verdictHints;

let vh;
await P.setViewportSize({ width: 390, height: 844 });
if (!process.env.ONLY2) {
// ---- step 3 first (control): tmg_triage, no skin
await P.setViewportSize({ width: 390, height: 844 });
await openWs('tmg_triage');
vh = await mode();
await row('tmg_fraud');
step('3 control mode', vh?.mode === 'always', { vh });
step('3 control lines visible from the start', (await visLines()) > 0 && (await allLines()) === (await visLines()), { vis: await visLines() });
const ctlName = await btnName();
step('3 control accessible name has the line', ctlName?.aria == null, ctlName);
const ctlH = await heights();
step('3 control heights @390x844', null, ctlH);
await L.shot('s3_control_390');
await closeMg();

// ---- step 1: thl_layer_ws
await openWs('thl_layer_ws');
vh = await mode();
step('1 mode is layer on the awareness skin', vh?.mode === 'layer', { vh });
await row('thl_phish1');
step('1 no lines on open', (await visLines()) === 0 && (await allLines()) > 0, { vis: await visLines(), all: await allLines() });
const nm = await P.getByRole('button', { name: 'Trust', exact: true }).count();
step('1 button named Trust resolves', nm === 1, { count: nm });
await sleep(5600);
step('1 lines appear after 5 s', (await visLines()) > 0, { vis: await visLines(), name: await btnName() });
// long genuine at 390x844
await row('thl_long');
const before = await heights();
const sBefore = before?.scrollTop;
await L.shot('s1_long_before_390');
// scroll the pane a little, then wait for the fire and check scroll preserved
await P.evaluate(() => { document.querySelector('.mail-read-pane').scrollTop = 120; });
const scrolled = (await heights())?.scrollTop;
await sleep(5600);
const after = await heights();
await L.shot('s1_long_after_390');
step('1 lines appear on the long email', (await visLines()) > 0, { vis: await visLines() });
step('1 scrollTop unchanged by the fire', after?.scrollTop === scrolled, { scrolled, after: after?.scrollTop });
step('1 reading height 390x844', null, { layerBefore: before, layerAfter: after, control: ctlH });
step('1 intra-set: reading height shrinks by the lines when they appear', before.reading > after.reading, { b: before.reading, a: after.reading, delta: before.reading - after.reading, noteControl: 'tmg_triage is an unskinned set with different chrome (pane 626, bar 258)' });
// back to list before 5 s on the next message, wait 6 s, reopen -> no lines
await row('thl_phish2');
const back = await P.$('.mail-back');
if (back) await back.click();
await sleep(6200);
await row('thl_phish2');
step('1 left before the pause: reopening shows no lines', (await visLines()) === 0, { vis: await visLines(), hadBack: !!back });
// delete the obvious phish thl_phish1 -> card wrong; Next -> lines on open
await row('thl_phish1');
await verdict('delete');
const afterDel = await tri();
step('1 phish1 deleted', null, { verdict: afterDel?.messages?.find(m => m.id === 'thl_phish1')?.verdict, answered: afterDel?.answered });
await next();
const sel = (await tri())?.selectedId;
step('1 after a wrong answer the next message shows lines on open', (await visLines()) > 0, { sel, vis: await visLines(), vh: await mode() });
// report a genuine item -> Next -> hidden
await row('thl_long');
await verdict('report');
await next();
const sel2 = (await tri())?.selectedId;
step('1 after a right-ish answer (report a genuine) lines hidden on the next', (await visLines()) === 0, { sel2, vis: await visLines(), allLines: await allLines() });
// the call and the choice card
await row('thl_call');
step('1 call row follows the rule (no lines on open)', (await visLines()) === 0, { vis: await visLines(), all: await allLines() });
await row('thl_choice');
const ch = await mode();
step('1 choice card: no lines, no timer', (await visLines()) === 0 && ch?.pending === false, { ch, vis: await visLines() });
await L.shot('s1_choice');
await closeMg();

}
if (!process.env.SKIP2) {
// ---- step 2: thl_end_ws
for (let i = 0; i < 20 && (await P.evaluate(() => window.__test.minigame.which?.()?.id)); i++) { await closeMg(); }
await openWs('thl_end_ws');
vh = await mode();
step('2 end set mode layer', vh?.mode === 'layer', { vh });
await L.shot('s2_open'); console.log('S2 state', JSON.stringify({ step: (await tri())?.step, rows: await P.locator('.mail-row').count(), msgs: (await tri())?.messages?.length }));
await row('the_phish1');
await verdict('trust');
await next();
await row('the_real1');
step('2 after Trust a phish: next message has no lines', (await visLines()) === 0, { sel: (await tri())?.selectedId, vis: await visLines(), all: await allLines() });
await sleep(5600);
step('2 5 s later lines appear', (await visLines()) > 0, { vis: await visLines() });
await L.shot('s2_end');
await closeMg();
}
console.log('PAGE ERRORS', JSON.stringify(L.errs));
await L.browser.close();
