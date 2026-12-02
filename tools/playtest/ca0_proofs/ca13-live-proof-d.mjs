// Live proof (CA0 ca13), D: kiosk triage + debrief, Gwen's desk pointer, the desk station (pc1 sprite), close guard, conclusion, Gwen's draft line.
// node ca13-live-proof-d.mjs <gid> <port> <outDir> <kiosk-first|desk-first>
import fs from 'node:fs';
import { launch, sleep } from './_pl.mjs';
const [gid, port, out, mode] = process.argv.slice(2);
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
const kiosk = async (tag) => {
  await ev(() => window.__test.moveToNear('training_kiosk')); await ev(() => window.__test.interact('training_kiosk')); await sleep(1000);
  for (let i = 0; i < 6; i++) { // brief / start stages
    const done = await q('.tri-start, .tri-list, .tri-row');
    if (done) break;
    await ev(() => window.__test.minigame.clickText('Start')); await sleep(400);
    await ev(() => window.__test.minigame.clickText('Open the inbox')); await sleep(700);
  }
  log('triage plan', JSON.stringify(await evalStep(28)));
  log('wait result', JSON.stringify(await evalStep(29)));
  const deb = await evalStep(30); log('debrief', deb);
  await sleep(800);
  log('recap rows', await txt('.aw-recap-row, .aw-recap li, .aw-recap-item'));
  log('panels', await txt('.aw-concept-panel .aw-panel-heading'));
  log('debrief text has draft row?', await ev(() => /assistant.*draft|99\.4|96\.1/i.test(document.querySelector('.aw-debrief')?.textContent || '')));
  await shot(`${tag}-debrief-top`);
  await scrollTo('.aw-recap, .aw-concept-panel'); await shot(`${tag}-debrief-recap`);
  await click('.aw-finish'); await sleep(1500);
  await closeAll();
};
const desk = async (tag, { closeFirst }) => {
  const mv = await ev(() => window.__test.moveToNear('e13_assist_desk'));
  log('moveToNear desk', JSON.stringify(mv).slice(0, 160));
  await sleep(800); await shot(`${tag}-desk-on-map`);
  const spr = await ev(() => { const o = window.rooms && Object.values(window.rooms).flatMap(r => Object.values(r.objects || {})).find(s => s.scenarioObject?.id === 'e13_assist_desk'); return o ? { key: o.texture?.key, x: Math.round(o.x), y: Math.round(o.y), w: o.width, h: o.height, vis: o.visible, alpha: o.alpha } : null; });
  log('desk sprite', JSON.stringify(spr));
  await ev(() => window.__test.interact('e13_assist_desk')); await sleep(1500);
  log('open minigame', await mgId());
  if (closeFirst) {
    await shot(`${tag}-desk-open-before-draft`);
    await click('.se-overlay-close'); await sleep(800);
    log('closed before Draft (expect null):', await mgId(), JSON.stringify(await globals('e13_assist_desk_done')));
    await ev(() => window.__test.interact('e13_assist_desk')); await sleep(1500);
  }
  await click('.ac-draft-btn'); await shot(`${tag}-desk-draft`);
  await click('.se-overlay-close'); await sleep(500);
  log('after X with draft shown (expect still open):', await mgId(), 'notice:', await txt('.ac-close-notice'));
  await shot(`${tag}-desk-close-guard`);
  await click('.ac-checksource-btn'); await scrollTo('.ac-document'); await shot(`${tag}-desk-checked`);
  log('verdict', await txt('.ac-draft-verdict'));
  await sleep(500);
  await click('.se-overlay-close'); await sleep(1500);
  log('after resolve, minigame:', await mgId(), JSON.stringify(await globals('e13_assist_desk_done', 'e13_draft_outcome')));
  await shot(`${tag}-after-desk`);
};
try {
  if (mode === 'kiosk-first') {
    await kiosk('k');
    log('Gwen after kiosk', JSON.stringify(await talk('gwen_pritchard')));
    await desk('k', { closeFirst: true });
    log('conclusion text visible?', await ev(() => /Messages done/.test(document.body.innerText)));
    await shot('k-conclusion');
    log('dismiss', JSON.stringify(await ev(() => window.__test.dismissBlockingUi('Close')).catch(e => String(e))).slice(0, 160)); await sleep(800);
    await closeAll();
    log('Gwen after desk', JSON.stringify(await talk('gwen_pritchard')));
    log('final globals', JSON.stringify(await globals('episode_e13_ai_assistant_defend_defend_complete', 'e13_assist_desk_done', 'e13_draft_outcome')));
    await shot('k-final');
  } else {
    await desk('d', { closeFirst: false });
    log('conclusion visible before triage (expect false):', await ev(() => /Messages done/.test(document.body.innerText)));
    await kiosk('d');
    await sleep(1500);
    log('conclusion visible after triage:', await ev(() => /Messages done/.test(document.body.innerText)));
    await shot('d-conclusion');
    log('dismiss', JSON.stringify(await ev(() => window.__test.dismissBlockingUi('Close')).catch(e => String(e))).slice(0, 160)); await sleep(800); await closeAll();
    log('Gwen after both', JSON.stringify(await talk('gwen_pritchard')));
    log('final globals', JSON.stringify(await globals('episode_e13_ai_assistant_defend_defend_complete', 'e13_assist_desk_done', 'e13_draft_outcome')));
    // Reopen the desk after done and choose the other way (Send without checking): the global is overwritten, Gwen's line does not repeat.
    await ev(() => window.__test.moveToNear('e13_assist_desk')); await ev(() => window.__test.interact('e13_assist_desk')); await sleep(1500);
    log('reopened desk:', await mgId()); await shot('d-reopen-01');
    await click('.ac-draft-btn'); await click('.ac-draft-send'); await scrollTo('.ac-draft-verdict'); await shot('d-reopen-02-sent');
    log('reopen verdict', await txt('.ac-draft-verdict'));
    await click('.se-overlay-close'); await sleep(1500); await closeAll();
    log('globals after reopen (expect missed)', JSON.stringify(await globals('e13_assist_desk_done', 'e13_draft_outcome')));
    await shot('d-reopen-03-after');
    log('Gwen second time (expect no draft line again)', JSON.stringify(await talk('gwen_pritchard')));
  }
  log('errs', L.errs.length, JSON.stringify(L.errs.slice(0, 3)));
} catch (e) { log('ERROR', String(e).slice(0, 400)); await shot('zz-error').catch(() => {}); }
await L.browser.close();
