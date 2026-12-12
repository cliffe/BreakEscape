// Live proof (CA0 ca13): test_exercise_station station_assistant_guard (approval card, draft, close guard, outcomeGlobals).
// node ca13-live-proof-station.mjs <gid> <port> <outDir> <approve|reject> <send|check>
import fs from 'node:fs';
import { launch, sleep } from './_pl.mjs';
const [gid, port, out, choice, how] = process.argv.slice(2);
const L = await launch(gid, port, out);
const { page } = L;
const log = (...a) => console.log(...a);
const ev = (fn, arg) => page.evaluate(fn, arg);
const jl = fs.readFileSync(new URL('../se/bridge-e13-full.jsonl', import.meta.url), 'utf8').trim().split('\n').map(l => JSON.parse(l));
const shot = async (n) => log('SHOT', await L.shot(n));
const q = (sel) => ev(s => !!document.querySelector(s), sel);
const txt = (sel) => ev(s => [...document.querySelectorAll(s)].map(e => e.textContent.trim()).join(' || '), sel);
const click = async (sel) => { const ok = await ev(s => { const b = document.querySelector(s); if (!b) return false; b.click(); return true; }, sel); await sleep(500); return ok; };
const scrollTo = (sel) => ev(s => document.querySelector(s)?.scrollIntoView({ block: 'center' }), sel);
const mgId = () => ev(() => { const m = window.MinigameFramework.currentMinigame; return m ? m.constructor.name : null; });
const globals = (...n) => ev(ns => Object.fromEntries(ns.map(k => [k, window.gameState.globalVariables[k]])), n);
const evalStep = (i) => ev(src => (0, eval)(`(${src})()`), jl[i].fn);
const closeAll = async () => { for (let i = 0; i < 4; i++) { if (!(await mgId())) break; await ev(() => window.__test.minigame.close()).catch(() => {}); await sleep(500); } };
const dialogue = () => ev(() => window.__test.getState?.()?.dialogue ?? null);
const talk = async (npc) => {
  const mv = await ev(id => window.__test.moveToNear(id), npc);
  const it = await ev(id => window.__test.interact(id), npc);
  await sleep(1200);
  const lines = [];
  for (let k = 0; k < 50; k++) {
    const d = await dialogue();
    if (!d) break;
    if (d.text && lines[lines.length - 1] !== String(d.text).slice(0, 500)) lines.push(String(d.text).slice(0, 500));
    if (d.awaitingChoice) {
      const opts = (d.choices || []).map(c => String(c.text ?? c.label ?? c));
      lines.push('CHOICES: ' + opts.join(' | '));
      const exit = opts.findIndex(o => /Thanks|leave|bye|later/i.test(o));
      const pick = exit >= 0 ? exit : 0;
      await ev(p => window.__test.minigame.choose(p), '^' + opts[pick].replace(/^\d+\.\s*/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 30)).catch(() => {});
      await sleep(700);
    } else {
      await ev(() => window.__test.waitForDialogue?.({ timeoutMs: 4000 })).catch(() => {});
      await ev(() => window.__test.minigame.continue?.()).catch(() => {});
      await sleep(500);
    }
  }
  await closeAll();
  return { mv: mv?.ok, it: it?.ok, lines };
};
const exGlobals = () => ev(() => Object.fromEntries(Object.entries(window.gameState.globalVariables).filter(([k]) => /^ex_/.test(k))));
try {
  const mv = await ev(() => window.__test.moveToNear('station_assistant_guard')); log('moveToNear', JSON.stringify(mv).slice(0, 120));
  await sleep(600); await shot('st-01-station-on-map');
  await ev(() => window.__test.interact('station_assistant_guard')); await sleep(1500);
  log('open minigame', await mgId()); await shot('st-02-open');
  await click('.ac-summarise-btn'); await sleep(500); await shot('st-03-card');
  log('done before decision (expect false):', await q('.ac-summarise.ac-done'));
  await click(choice === 'approve' ? '.ac-approve-btn' : '.ac-reject-btn'); await sleep(500); await shot('st-04-decided');
  log('feedback', await txt('.ac-approval-feedback'), '| done:', await q('.ac-summarise.ac-done'));
  await click('.ac-draft-btn'); await scrollTo('.ac-draft'); await shot('st-05-draft');
  log('draft done before decision (expect false):', await q('.ac-draft.ac-done'));
  await click('.se-overlay-close'); await sleep(600);
  log('after X with draft shown (expect still open):', await mgId(), 'notice:', await txt('.ac-close-notice'));
  await shot('st-06-close-guard');
  if (how === 'send') { await click('.ac-draft-send'); } else { await click('.ac-checksource-btn'); }
  await scrollTo('.ac-draft-verdict'); await shot('st-07-resolved');
  log('verdict', await txt('.ac-draft-verdict'), '| draft done:', await q('.ac-draft.ac-done'));
  await click('.se-overlay-close'); await sleep(1500);
  log('after resolve, minigame (expect null):', await mgId());
  log('ex_ globals', JSON.stringify(await exGlobals()));
  const t = await ev(() => { const ts = window.gameState?.tasks || window.taskManager?.tasks; return JSON.stringify(ts && (ts.guard_done || Object.values(ts).find?.(x => x?.taskId === 'guard_done') || null)).slice(0, 200); }).catch(e => String(e));
  log('task guard_done', t);
  await shot('st-08-after');
  log('errs', L.errs.length, JSON.stringify(L.errs.slice(0, 3)));
} catch (e) { log('ERROR', String(e).slice(0, 400)); await shot('zz-error').catch(() => {}); }
await L.browser.close();
