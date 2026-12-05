// ca00: Anjali's second reply shows and answers. Usage: node drv_ca00.mjs <gid> <port> <out>
import { launch, sleep } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-r5-c5/tools/playtest/ca0_proofs/_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out);
const log = []; const note = (k, v) => { log.push({ k, v }); console.log(k, JSON.stringify(v).slice(0, 500)); };
for (let i = 0; i < 4; i++) { const ok = await L.page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && /^(continue|open the first hour)$/i.test((b.innerText || '').trim())); if (!b) return false; b.click(); return true; }); if (!ok) break; await sleep(900); }
const r = await L.page.evaluate(() => window.__test.interact('anjali_rao')); note('interact', r);
await L.page.evaluate(() => window.__test.waitForDialogue({ timeoutMs: 8000 })).catch(() => {});
await sleep(1200);
const dlg = () => L.page.evaluate(() => { const d = window.__test.getState?.()?.dialogue ?? null; return d ? { text: String(d.text ?? d.currentText ?? '').slice(0, 300), choices: (d.choices ?? []).map(c => c.text ?? c.label ?? String(c)) } : null; });
let d1 = await dlg();
for (let i = 0; i < 12 && !(d1?.choices?.length); i++) { await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {}); await sleep(1500); d1 = await dlg(); }
note('greeting', d1); await L.shot('01_greeting_choices');
const pick = (d1?.choices ?? []).find(c => /worried/i.test(c));
note('has-worried-choice', !!pick);
if (pick) {
  await L.page.evaluate(t => window.__test.minigame.clickText(t), pick); await sleep(1500);
  await L.page.evaluate(() => window.__test.waitForDialogue({ timeoutMs: 5000 })).catch(() => {});
  const d2 = await dlg(); note('reply', d2); await L.shot('02_anjali_reply');
  note('reply-matches', /Nothing here is real and none of it counts against you/.test(d2?.text ?? ''));
}
L.save('driver_log.json', { log, errs: L.errs });
note('errs', L.errs);
await L.browser.close();
