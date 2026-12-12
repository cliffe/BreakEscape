// Live proof: ticks the login flag on Hana (genuine), trusts Reuben, shows the Result tab.
// Usage: node drive.mjs <gameId> <port> <outDir>   (fresh game; stage seeded to defend, in-memory only)
import { start, seedStage, openKiosk, shot, ev } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-resulttick/tools/playtest/ca-r5-l1c-lib.mjs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
await seedStage(h, 'defend');
await openKiosk(h);
const press = (re) => ev(h, (src) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && !b.disabled && new RegExp(src, 'i').test(b.textContent.trim())); if (b) { b.click(); return b.textContent.trim().slice(0, 40); } return null; }, re.source);
const btns = () => ev(h, () => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.textContent.trim().slice(0, 40)));
const mg = () => ev(h, () => window.__test.getState().activeMinigame?.id || null);
for (let i = 0; i < 25; i++) {
  const rows = await ev(h, () => document.querySelectorAll('.mail-row').length);
  if (rows) break;
  const m = await mg(); const b = await btns();
  console.log('walk', m, JSON.stringify(b.slice(0, 8)));
  if (m === 'concern-form' && !b.includes('Start')) {
    await ev(h, () => { const bs = [...document.querySelectorAll('button')].filter(b => b.offsetParent && !b.disabled);
      if (!window.__picked) { window.__picked = true; for (const t of ['An unknown contact', 'The message came', 'Through a messaging', 'It came to me']) bs.find(b => b.textContent.trim().startsWith(t))?.click(); return; }
      (bs.find(b => /^done/i.test(b.textContent.trim())) || bs.find(b => /^(check|send|submit|raise|report|done|continue|next|finish|open)/i.test(b.textContent.trim())))?.click(); });
  } else if (m === 'sort-drill' && b.some(x => /^1/.test(x)) && !b.some(x => /^(next card|see where|done)/i.test(x))) await press(/^1/);
  else if (await press(/^skip this part/)) {} else await press(/^(start|next card|see where|done|continue|open|begin|finish)/);
  await h.t(700);
}
await shot(h, out, 'a_inbox');
const plan = await ev(h, () => window.gameScenario.social.triageSets.find(s => s.id === 'e16_leaver_week_inbox').messages.map(m => ({ id: m.id, title: m.subject || m.title || m.from?.name || m.id, phish: m.truth?.isPhish === true, flags: m.truth?.flags })));
console.log('plan', JSON.stringify(plan));
await press(/^start/); await h.t(800);
for (const m of plan) {
  const hana = /genuine_lockout/.test(m.id), reuben = /shared_login/.test(m.id);
  const vd = hana ? 'verify' : reuben ? 'trust' : (m.phish ? 'report' : 'trust');
  await ev(h, ([id, vd]) => { document.querySelector(`.mail-row[data-id="${id}"]`).click(); setTimeout(() => document.querySelector(`.tri-verdict[data-verdict="${vd}"]`)?.click(), 150); }, [m.id, vd]);
  await h.t(700);
  if (hana) { await ev(h, () => { [...document.querySelectorAll('label, button, .tri-chip')].find(e => e.offsetParent && /request to use someone else/i.test(e.textContent))?.click(); }); await h.t(300); }
  for (let j = 0; j < 4; j++) {
    const done = await ev(h, () => { const c = document.querySelector('.tri-confirm'); if (c && c.offsetParent && !c.disabled) { c.click(); return 'c'; } return null; });
    await h.t(500);
    const yes = await press(/^(confirm|yes|continue anyway|lock|ok)/); if (!done && !yes) break;
  }
  console.log(m.id, vd, hana ? 'ticked login' : '');
}
await shot(h, out, 'b_sorted');
let found = false;
for (let i = 0; i < 12 && !found; i++) {
  await press(/^(see result|result)/); await h.t(800);
  found = await ev(h, () => !!document.querySelector('.tri-skills'));
  if (!found) await press(/^(next|continue|review)/);
}
const txt = await ev(h, () => ({ skills: [...document.querySelectorAll('.tri-skill')].map(e => e.textContent), wrong: [...document.querySelectorAll('.tri-wrong-tick')].map(e => e.textContent) }));
console.log('RESULT', JSON.stringify(txt));
await ev(h, () => [...document.querySelectorAll('button')].find(b => b.offsetParent && /^keep going/i.test(b.textContent.trim()))?.click()); await h.t(500);
await ev(h, () => document.querySelector('.tri-skills')?.scrollIntoView({ block: 'center' })); await h.t(300);
await shot(h, out, 'c_result_tab');
console.log('errs', JSON.stringify(h.errs.slice(0, 6)));
await h.browser.close();
