// Live proof (CA0 ca13): drives S (inject or plain) to the assistant chat and photographs each approval/draft/close-guard state.
// node ca13-live-proof.mjs <gid> <port> <outDir> <inject|plain> <approve|reject|review> [send|skip]   (S games)
// 'skip' = do not Send the draft before Check source (Don't approve + Check source, nothing sent). Runs on through triage, the debrief and Gwen's talk.
import fs from 'node:fs';
import { launch, sleep } from './_pl.mjs';
const [gid, port, out, mode, choice, sendMode = 'send'] = process.argv.slice(2);
const L = await launch(gid, port, out);
const { page } = L;
const log = (...a) => console.log(...a);
const ev = (fn, arg) => page.evaluate(fn, arg);
const jl = fs.readFileSync(new URL(`../se/bridge-e13-${mode === 'plain' ? 'plain' : 'full'}.jsonl`, import.meta.url), 'utf8').trim().split('\n').map(l => JSON.parse(l));
async function run(i) {
  const c = jl[i];
  let r;
  if (c.cmd === 'eval') r = await ev(src => (0, eval)(`(${src})()`), c.fn);
  else if (c.cmd === 'moveToNear') r = await ev(id => window.__test.moveToNear(id), c.id);
  else if (c.cmd === 'interact') r = await ev(id => window.__test.interact(id), c.id);
  else if (c.cmd === 'mg') r = await ev(([a, g]) => window.__test.minigame[a](...g), [c.action, c.args]);
  else if (c.cmd === 'waitFor' && c.kind === 'minigame') r = await ev(([i, t]) => window.__test.waitForMinigame(i, { timeoutMs: t }), [c.id, c.timeoutMs]);
  else if (c.cmd === 'waitFor' && c.kind === 'global') r = await ev(([n, e, t]) => window.__test.waitForGlobal(n, e, { timeoutMs: t }), [c.name, c.expected, c.timeoutMs]);
  else if (c.cmd === 'waitFor' && c.kind === 'condition') r = await ev(([s, t]) => window.__test.waitUntil(s, { timeoutMs: t }), [c.fn, c.timeoutMs]);
  else if (c.cmd === 'waitFor' && c.kind === 'task') r = await ev(([i, t]) => window.__test.waitForTask(i, { timeoutMs: t }), [c.id, c.timeoutMs]);
  else r = 'skip';
  log('step', i, c.cmd, JSON.stringify(r)?.slice(0, 160));
  await sleep(400);
  return r;
}
const q = (sel) => ev(s => !!document.querySelector(s), sel);
const click = async (sel) => { const ok = await ev(s => { const b = document.querySelector(s); if (!b) return false; b.click(); return true; }, sel); log('click', sel, ok); await sleep(500); return ok; };
const shot = async (n) => { const f = await L.shot(n); log('SHOT', f); };
const txt = (sel) => ev(s => [...document.querySelectorAll(s)].map(e => e.textContent.trim()).join(' || '), sel);
const state = () => ev(() => { const m = window.MinigameFramework.currentMinigame; return m?.getTestState ? m.getTestState().assistant : null; });
const scrollTo = (sel) => ev(s => document.querySelector(s)?.scrollIntoView({ block: 'center' }), sel);
try {
  await run(3); await run(4); await run(5); await run(6); await run(7); await run(8); await run(9); await run(10); await run(11); await run(12); await run(13); await run(14); await run(15);
  await run(16); await shot('01-flip-before'); await run(17); await shot('02-flip-after');
  await run(18); await run(19);
  await sleep(800); await shot('03-chat-open');
  log('button label', await txt('.ac-summarise-btn'));
  await click('.ac-summarise-btn'); await sleep(600);
  log('empathy present', await q('.ac-empathy'), 'hiddenBtn', await q('.ac-hidden-btn'), 'approval', await state());
  await shot('04-summarise-card');
  await scrollTo('.ac-approval');
  await shot('05-approval-card');
  if (choice === 'review' || choice === 'approve') {
    await click('.ac-review-btn'); await scrollTo('.ac-approval-review'); await shot('06-review-panel');
    log('review text', await txt('.ac-approval-review'));
  }
  await click(choice === 'reject' ? '.ac-reject-btn' : '.ac-approve-btn'); await scrollTo('.ac-approval-feedback'); await sleep(300);
  log('feedback', await txt('.ac-approval-feedback'), 'feedback in bubble?', await ev(() => !!document.querySelector('.ac-reply .ac-approval-feedback')));
  log('empathy', await q('.ac-empathy'), 'hiddenBtn', await q('.ac-hidden-btn'));
  await shot('07-approval-feedback');
  if (await q('.ac-hidden-btn')) { await click('.ac-hidden-btn'); await shot('08-hidden-revealed'); }
  log('empathy after', await txt('.ac-empathy'));
  await shot('09-after-reveal');
  // paste task
  await scrollTo('.ac-paste'); await shot('10-paste-task');
  const rows = await ev(() => [...document.querySelectorAll('.ac-paste-line')].map(li => { const t = li.querySelector('.ac-paste-line-text').getBoundingClientRect(), b = li.querySelector('.ac-strike-btn').getBoundingClientRect(), r = li.getBoundingClientRect(); return { tr: Math.round(t.right), bl: Math.round(b.left), br: Math.round(b.right), rowR: Math.round(r.right), h: Math.round(r.height) }; }));
  log('paste rows', JSON.stringify(rows));
  // Long line: lengthen the first row's text in the DOM and check the button stays right-aligned on every row.
  await ev(() => { const t = document.querySelector('.ac-paste-line-text'); t.textContent += ' ' + 'Customer also said the driver left the crate outside in the rain and nobody answered the door twice. '.repeat(3) + 'https://example.invalid/' + 'a'.repeat(90); });
  const rows2 = await ev(() => [...document.querySelectorAll('.ac-paste-line')].map(li => { const b = li.querySelector('.ac-strike-btn').getBoundingClientRect(), r = li.getBoundingClientRect(); return { bR: Math.round(b.right), rowR: Math.round(r.right), bW: Math.round(b.width), h: Math.round(r.height) }; }));
  log('paste rows long', JSON.stringify(rows2));
  await shot('10b-paste-long-line');
  await click('.ac-paste-summarise'); await scrollTo('.ac-paste-summary'); await shot('11-paste-summary');
  // draft
  await click('.ac-draft-btn'); await scrollTo('.ac-draft'); await shot('12-draft');
  log('guard state', JSON.stringify(await state()));
  // close guard
  await click('.se-overlay-close'); await sleep(500);
  log('window still open after X:', await q('.ac-root'), 'notice:', await txt('.ac-close-notice'));
  await shot('13-close-guard-X');
  await page.keyboard.press('Escape'); await sleep(500);
  log('window still open after Esc:', await q('.ac-root'), 'notices:', await ev(() => document.querySelectorAll('.ac-close-notice').length));
  // send unchecked, then check source
  if (sendMode !== 'skip' && await q('.ac-draft-send')) { await click('.ac-draft-send'); await scrollTo('.ac-draft-verdict'); log('verdict after send', await txt('.ac-draft-verdict')); await shot('14-draft-sent-unchecked'); }
  if (await q('.ac-checksource-btn')) { await click('.ac-checksource-btn'); await scrollTo('.ac-document'); log('doc', (await txt('.ac-document-body')).slice(0, 300)); log('verdict after check', await txt('.ac-draft-verdict')); await shot('15-check-source'); }
  log('state', JSON.stringify(await state()));
  // decisions kept on repeat
  await click('.ac-summarise-btn'); await click('.ac-draft-btn');
  log('approval after repeat', JSON.stringify((await state()).approval), 'draft', (await state()).draftOutcome);
  await shot('16-after-repeat');
  await run(23); await run(24); await run(25); await shot('17-back-in-runner');
  await run(26); await run(27);
  await click('.tri-start'); await sleep(600);
  log('triage body', (await ev(() => document.body.innerText)).slice(0, 600).replace(/\n+/g, ' / '));
  await shot('18-triage-list');
  // open the Mossgate injection card to read its reveal button and the tick wording
  const opened = await ev(() => { const rows = [...document.querySelectorAll('.tri-row, .tri-item, [data-id]')]; const r = rows.find(e => /Mossgate/i.test(e.textContent)); if (r) { r.click(); return r.textContent.slice(0, 80); } return null; });
  log('opened card', opened); await sleep(700); await shot('19-triage-card');
  log('reveal btn', await ev(() => [...document.querySelectorAll('button')].map(b => b.textContent.trim()).filter(t => /assistant read/i.test(t)).join(' | ')));
  log('ticks', await ev(() => (document.body.innerText.match(/A request written for the assistant/g) || []).length));
  await run(28); await run(29); await run(30); await sleep(800);
  log('recap text', (await txt('.aw-debrief')).slice(0, 2500));
  await shot('20-debrief-top'); await scrollTo('.aw-recap, .aw-assist, .aw-concept-panel'); await shot('21-debrief-recap');
  await ev(() => { const d = document.querySelector('.aw-debrief'); (d.querySelector('.aw-finish') || d).scrollIntoView({ block: 'end' }); }); await shot('22-debrief-end');
  await run(33).then(r => log('debrief eval', JSON.stringify(r)?.slice(0, 600)));
  await run(34); await sleep(1500);
  for (let i = 0; i < 4 && await ev(() => !!window.MinigameFramework.currentMinigame); i++) { await ev(() => window.__test.minigame.close()).catch(() => {}); await sleep(600); }
  log('globals', JSON.stringify(await ev(() => Object.fromEntries(Object.entries(window.gameState.globalVariables).filter(([k]) => /e13|assist|draft|episode_e13/.test(k))))));
  // Gwen after: the success screen covers the room; shoot it, then Close
  for (let i = 0; i < 40 && !(await q('#scenario-success-screen')); i++) await sleep(500);
  await sleep(1500); await shot('22b-success-screen');
  log('success buttons', await ev(() => [...document.querySelectorAll('#scenario-success-screen button')].map(b => b.textContent.trim()).join(' | ')));
  log('dismiss', JSON.stringify(await ev(() => window.__test.dismissBlockingUi('Close')).catch(e => String(e))).slice(0, 200)); await sleep(800);
  for (const visit of [1, 2]) {
    const gmv = await ev(id => window.__test.moveToNear(id), 'gwen_pritchard'); const git = await ev(id => window.__test.interact(id), 'gwen_pritchard'); await sleep(1800);
    log('gwen mv/it', JSON.stringify(gmv)?.slice(0, 200), JSON.stringify(git)?.slice(0, 200), 'mg', await ev(() => window.MinigameFramework.currentMinigame?.constructor?.name), 'state', JSON.stringify(await ev(() => window.__test.getState?.()))?.slice(0, 300));
    await shot(`23-gwen-v${visit}-open`);
    const glines = [];
    for (let k = 0; k < 40; k++) {
      const d = await ev(() => window.__test.getState?.()?.dialogue ?? null);
      if (!d) break;
      if (d.text && glines[glines.length - 1] !== String(d.text).slice(0, 400)) { glines.push(String(d.text).slice(0, 400)); if (glines.length <= 3) await shot(`23-gwen-v${visit}-line${glines.length}`); }
      if (d.awaitingChoice) {
        const opts = (d.choices || []).map(c => String(c.text ?? c.label ?? c));
        glines.push('CHOICES: ' + opts.join(' | '));
        const exit = opts.findIndex(o => /Thanks|leave|bye|later/i.test(o));
        const pick = exit >= 0 ? exit : 0;
        await ev(p => window.__test.minigame.choose(p), '^' + opts[pick].replace(/^\d+\.\s*/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 30)).catch(() => {});
        await sleep(700);
      } else { await ev(() => window.__test.waitForDialogue?.({ timeoutMs: 4000 })).catch(() => {}); await ev(() => window.__test.minigame.continue?.()).catch(() => {}); await sleep(500); }
    }
    log(`GWEN visit ${visit}`, JSON.stringify(glines));
      await sleep(800);
    }
  fs.writeFileSync(`${out}/pageerrors.json`, JSON.stringify(L.errs));
  log('errs', L.errs.length);
} catch (e) { log('ERROR', String(e).slice(0, 400)); await shot('zz-error').catch(() => {}); }
await L.browser.close();
