// CA R5 C9 live proof, ca15 defend kiosk: mode "good" ticks the right reason chips; mode "verdict" ticks none (Nothing looks wrong for phish never; blank confirm).
//   node ca15-c9-proof.mjs <good|verdict> <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [mode, gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out);
const step = (n, o = {}) => console.log(n, JSON.stringify(o).slice(0, 900));
const txt = () => L.page.evaluate(() => (document.querySelector('.minigame-container, .minigame-overlay, #minigame-container')?.innerText || document.body.innerText).replace(/\n+/g, ' | ').slice(0, 1400));
const btns = () => L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim().split('\n')[0]).filter(Boolean).slice(0, 30));
const press = async (re) => { const ok = await L.page.evaluate((s) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && new RegExp(s, 'i').test(b.innerText)); if (!b) return false; b.click(); return true; }, re); await sleep(900); return ok; };
const REAL = new Set(['e15_fileshare_notice', 'e15_it_tool_reply']);
const FLAG = { e15_posted_stick: 'found_media', e15_free_transfer: 'unapproved_tool', e15_giveaway_stick: 'found_media', e15_free_pdf_tool: 'unapproved_tool' };
const r = await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(1500);
step('open', { r, btns: await btns() }); await L.shot(`ca15_${mode}_00_open`);
for (const s of ['.epr-start', '.epr-launch']) { await L.page.click(s).catch(e => step('noclick ' + s, { e: String(e).slice(0, 80) })); await sleep(1200); }
step('after-launch', { btns: await btns(), text: (await txt()).slice(0, 500) });
let safety = 0; const ans = [1, 2, 3, 4]; let card = 0;
while (!(await L.page.$('.tri-start')) && safety++ < 40) {
  const b = await btns(); step('wait', { b });
  if (b.some(x => /^(Next card|See)/.test(x)) && await press('^Next card|^See')) continue;
  if (b.includes('1') && b.includes('4') && card < 4) { await press('^' + ans[card]); card++; await sleep(500); await L.shot(`ca15_${mode}_drill${card}`); continue; }
  if (!(await press('^Done|^Next|^Continue|^Open the inbox|^Start$|Open the cards|^See'))) { await sleep(1500); }
}
if (await L.page.$('.tri-start')) { await L.page.click('.tri-start'); await sleep(1200); }
const rows = await L.page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => (e.innerText || '').replace(/\s+/g, ' ').slice(0, 80)));
step('rows', { rows }); await L.shot(`ca15_${mode}_01_inbox`);
const ids = ['e15_posted_stick', 'e15_free_transfer', 'e15_giveaway_stick', 'e15_free_pdf_tool', 'e15_fileshare_notice', 'e15_it_tool_reply'];
const order = await L.page.evaluate(() => { const t = window.MinigameFramework?.currentMinigame?.getTestState?.(); return (t?.messages || []).map(m => m.id); }).catch(() => null);
step('order', { order });
for (let i = 0; i < rows.length; i++) {
  const id = (order && order[i]) || ids[i];
  await L.page.locator('.mail-row').nth(i).click(); await sleep(700);
  const verdict = REAL.has(id) ? 'trust' : 'report';
  await L.page.click(`.tri-verdict[data-verdict="${verdict}"]`); await sleep(600);
  if (i === 0) { step('chips-panel', { chips: await L.page.$$eval('.tri-chip', els => els.map(e => (e.innerText || '').trim())) }); await L.shot(`ca15_${mode}_02_chips`); }
  if (await L.page.$('.tri-confirm')) {
    if (mode === 'good') {
      if (REAL.has(id)) await L.page.click('.tri-chip-none').catch(() => {});
      else { const lab = { found_media: /found|posted/i, unapproved_tool: /unapproved/i }[FLAG[id]]; const tk = await L.page.evaluate((s) => { const re = new RegExp(s, 'i'); const el = [...document.querySelectorAll('.tri-chips *')].find(e => e.children.length <= 1 && re.test(e.textContent) && !/Nothing looks/i.test(e.textContent)); if (!el) return 'none'; const inp = el.matches('input') ? el : (el.closest('label')?.querySelector('input[type=checkbox]') || el.querySelector('input')); if (inp) inp.click(); else el.click(); return [...document.querySelectorAll('.tri-chips input:checked')].length; }, lab.source); if (i < 2) step('ticked', { id, tk }); }
    }
    await L.page.click('.tri-confirm').catch(() => {}); await sleep(800);
    if (await L.page.$('.tri-confirm')) { await L.page.click('.tri-confirm').catch(() => {}); await sleep(800); }
  }
  const fb = await L.page.evaluate(() => document.body.innerText.match(/(Points on this message[^\n]*|No points on this one[^\n]*)/)?.[0] || null);
  step('msg' + i, { id, verdict, fb });
}
await L.shot(`ca15_${mode}_03_done`);
step('done', { btns: await btns() });
for (let k = 0; k < 6; k++) {
  const b = await btns(); const tx = await L.page.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ').slice(0, 2500));
  step('end' + k, { b, tx: tx.slice(0, 1400) }); await L.shot(`ca15_${mode}_05_end${k}`); L.save(`ca15_${mode}_end${k}.txt`, tx);
  const nb = b.find(x => /^(See result|Continue|Next|Finish|Debrief|Done|See the)/i.test(x)); if (!nb) break;
  await press('^' + nb.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
}
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
