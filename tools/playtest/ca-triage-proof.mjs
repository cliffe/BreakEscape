// Live proof for the inbox-triage fixes: caughtHow bracket (ca15 defend) and the step strip (ca16 defend, foldResult).
// Usage: node ca-triage-proof.mjs <gameId> <port> <outDir> <label>
import { start, openKiosk, shot, ev } from './ca-r5-l1c-lib.mjs';
const [gid, port, out, label] = process.argv.slice(2);
const h = await start(gid, port);
const vis = () => ev(h, () => ({ mg: window.__test.getState().activeMinigame?.id || null,
  steps: [...document.querySelectorAll('.tri-step')].map(n => n.dataset.step),
  stepStates: [...document.querySelectorAll('.tri-step')].map(n => `${n.firstChild.textContent}${n.classList.contains('done') ? ' [done]' : ''}${n.classList.contains('current') ? ' [current]' : ''}`),
  rows: [...document.querySelectorAll('.mail-row')].map(n => n.dataset.id),
  btns: [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.textContent.trim().slice(0, 40)) }));
const press = (re) => ev(h, (src) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && !b.disabled && new RegExp(src, 'i').test(b.textContent.trim())); if (b) { b.click(); return b.textContent.trim().slice(0, 40); } return null; }, re.source);
await openKiosk(h);
// walk brief, drills and kiosk cards until the inbox rows exist
for (let i = 0; i < 25; i++) {
  const v = await vis();
  if (v.rows.length) break;
  let r = null;
  if (v.mg === 'sort-drill' && v.btns.some(b => /^1/.test(b)) && !v.btns.some(b => /^(next card|see where|done)/i.test(b))) r = await press(/^1/);
  else if (v.mg === 'concern-form' && !v.btns.includes('Start')) {
    // pick the first option of each fact group, leave the theories alone, then take any enabled forward button
    r = await ev(h, () => { const g = (document.querySelector('.minigame-container, body')); const bs = [...document.querySelectorAll('button')].filter(b => b.offsetParent && !b.disabled);
      const fwd = bs.find(b => /^done/i.test(b.textContent.trim())) || bs.find(b => /^(check|send|submit|raise|report|done|continue|next|finish|open)/i.test(b.textContent.trim()));
      if (!window.__picked) { window.__picked = true; for (const t of ['An unknown contact', 'The message came', 'Through a messaging', 'It came to me']) bs.find(b => b.textContent.trim().startsWith(t))?.click(); return 'picked'; }
      if (fwd) { fwd.click(); return 'fwd:' + fwd.textContent.trim(); }
      return 'none'; });
    console.log("form", r, v.btns.filter(b => /^(check|send|submit|raise|report|done|continue|next|finish|open)/i.test(b)).join("|"));
  }
  else r = await press(/^(start|next card|see where|done|continue|open|begin|finish)/);
  if (!r) { console.log('stuck', JSON.stringify(v)); break; }
  await h.t(600);
}
let v = await vis();
console.log('inbox', JSON.stringify(v));
await shot(h, out, `${label}_01_inbox`);
console.log('steps at open', JSON.stringify(v.steps));
// decide verdicts from the scenario: phish rows get report, verify, then delete; genuine rows trust
const plan = await ev(h, () => { const sets = window.gameScenario.social.triageSets; const set = sets[0];
  return set.messages.map(m => ({ id: m.id, phish: m.truth?.isPhish === true })); });
console.log('plan', JSON.stringify(plan));
await press(/^start/); await h.t(800); await shot(h, out, `${label}_01b_started`);
let k = 0; const mix = ['report', 'verify', 'delete', 'delete'];
const verdictOf = (m) => (m.phish ? mix[k++ % 4] : 'trust');
for (const m of plan) {
  const vd = verdictOf(m);
  await ev(h, ([id, vd]) => { document.querySelector(`.mail-row[data-id="${id}"]`).click(); setTimeout(() => document.querySelector(`.tri-verdict[data-verdict="${vd}"]`)?.click(), 150); }, [m.id, vd]);
  await h.t(600);
  // chips (tick all offered if confirm needs them) then confirm, repeating for the confirm prompt
  for (let j = 0; j < 4; j++) {
    const done = await ev(h, () => { const c = document.querySelector('.tri-confirm'); if (c && c.offsetParent && !c.disabled) { c.click(); return 'confirm'; } return null; });
    await h.t(500);
    const yes = await press(/^(confirm|yes|continue anyway|lock|ok)/); if (!done && !yes) break;
  }
  console.log(m.id, vd, JSON.stringify((await vis()).btns.slice(0, 8)));
}
console.log('strip at end of sorting', JSON.stringify((await vis()).stepStates));
await shot(h, out, `${label}_02_sorted`);
// advance to review then result / debrief
for (let i = 0; i < 20; i++) {
  const r = await press(/^(see result|see review|review|finish|continue|next|done)/);
  await h.t(800);
  const v2 = await vis();
  const tx = await ev(h, () => document.body.innerText.replace(/\s+/g, ' '));
  const mm = tx.match(/[^.]{0,100}\((\d+ [a-z][^)]*)\)[^.]{0,40}/g);
  console.log('text', i, JSON.stringify(mm), JSON.stringify((tx.match(/\d+ of \d+[^.]{0,60}/g) || []).slice(0, 4)));
  await shot(h, out, `${label}_05_adv${i}`);
  console.log('adv', r, JSON.stringify(v2.steps), v2.mg);
  if (v2.steps.length) await shot(h, out, `${label}_03_adv${i}`);
  if (!r) break;
}
await ev(h, () => 0);
const text = await ev(h, () => document.body.innerText.replace(/\s+/g, ' '));
const m = text.match(/[^.]{0,80}\((\d+ (reported|checked)[^)]*)\)/g);
console.log('bracket', JSON.stringify(m), 'steps', JSON.stringify((await vis()).steps));
await shot(h, out, `${label}_04_end`);
console.log(JSON.stringify(h.errs.slice(0, 5)));
await h.browser.close();
