// Tarrowby batch live proof, ca02 A1 (defend): on e2_enable_content the chip list offers the second-step tell, the
// attachment-type chip scores "Not a flag here" with the reworded, non-contradicting note.
// Usage: BE_SPRITE=female_office_worker_v2 node tarrowby-ca02-a1-proof.mjs <gameId> <port> <outDir>
// Seed: the saved kiosk stage (defend, practice and drill done) only. The triage is driven through real clicks.
import { start, seedStage, openKiosk, shot, ev } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const R = { gid, proof: 'A1', steps: [] };
const txt = () => ev(h, () => document.body.innerText);
const clickAny = (re) => ev(h, (src) => {
  const rx = new RegExp(src, 'i');
  const els = [...document.querySelectorAll('button, label, [role=button], [role=checkbox], [role=option], li, div, span, p')]
    .filter((e) => e.offsetParent !== null && rx.test(e.textContent || '') && (e.textContent || '').length < 160 && !e.disabled);
  els.sort((a, b) => a.textContent.length - b.textContent.length);
  if (!els[0]) return false;
  els[0].click(); return true;
}, re.source);
try {
  await seedStage(h, 'defend', { practice: { done: true }, drill: { done: true, scored: true, total: 6, placed: 6 } });
  await openKiosk(h);
  for (let i = 0; i < 4 && !/sorted|Select a message/.test(await txt()); i++) { await clickAny(/^Open the inbox$|^Start$|Open triage/); await h.t(900); }
  R.steps.push({ opened: await clickAny(/10:10/) }); await h.t(900);
  await shot(h, out, 'ca02_a1_01_message_open');
  R.steps.push({ report: await clickAny(/^\s*Report\s*$/) }); await h.t(900);
  R.chips = await ev(h, () => [...document.querySelectorAll('[class*=chip], [role=checkbox], label')].filter((e) => e.offsetParent).map((e) => e.textContent.trim()).filter((t) => t && t.length < 120));
  await shot(h, out, 'ca02_a1_02_chip_sheet');
  for (const re of [/^It wants a second step before I can see it$/, /^It's not addressed to anyone by name$/, /^The attachment doesn't fit$/]) R.steps.push({ chip: re.source, clicked: await clickAny(re) });
  await h.t(600);
  await shot(h, out, 'ca02_a1_03_chips_ticked');
  R.steps.push({ confirm: await clickAny(/^\s*Confirm\s*$/) }); await h.t(1500);
  R.feedback = (await txt()).slice(-1800);
  await shot(h, out, 'ca02_a1_04_feedback');
} finally {
  writeFileSync(`${out}/ca02_a1_trace.json`, JSON.stringify(R, null, 1));
  console.log(JSON.stringify(R, null, 1));
  await h.browser.close();
}
