// Tarrowby batch live proof, ca06 m1: the defend triage report feedback for the taped-on parking QR (unexpected_qr note, reportReply).
// Usage: BE_SPRITE=female_office_worker_v2 node tarrowby-ca06-m1-proof.mjs <gameId> <port> <outDir>
import { start, seedStage, openKiosk, shot, clickText, ev } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const R = { gid, proof: 'ca06 m1' };
const text = () => ev(h, () => document.body.innerText);
const btns = () => ev(h, () => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && !b.disabled).map((b) => b.textContent.trim()).filter(Boolean).slice(0, 40));
try {
  await seedStage(h, 'defend');
  await openKiosk(h); await h.t(1000);
  for (let i = 0; i < 6; i++) { if (await h.page.$('[class*=tri-]')) break; if (!(await clickText(h, /^\s*(Continue|Next|Start|Begin|Open the inbox|Open|Go on|Carry on|Ready)\b/i))) break; }
  await clickText(h, /^\s*Start\s*$/); await h.t(1500);
  await shot(h, out, 'ca06_m1_01_inbox');
  await ev(h, () => { const e = [...document.querySelectorAll('*')].filter((x) => x.children.length < 6 && /contactless payment/.test(x.textContent || '') && x.offsetParent).pop(); (e?.closest('button, li, [role=button], [class*=row]') || e)?.click(); });
  await h.t(1200);
  R.open = (await text()).slice(-700); R.openBtns = await btns();
  await shot(h, out, 'ca06_m1_02_message');
  // tick flags the caught verdict needs: chips, then Report
  R.chips = await ev(h, () => [...document.querySelectorAll('[class*=tri-flag], [class*=tri-chip], .tri-chips *')].filter((e) => e.offsetParent && e.children.length === 0).map((e) => e.textContent.trim()).slice(0, 30));
  await clickText(h, /^\s*Report/i); await h.t(1500);
  for (const t of ['A QR code where', 'look-alike of the real one', "pushing me to hurry"]) { await h.page.getByText(t).first().click({ timeout: 4000 }).catch((e) => (R.chipErr = String(e).slice(0, 120))); await h.t(300); }
  await shot(h, out, 'ca06_m1_02b_chips');
  await clickText(h, /^\s*Confirm\s*$/); await h.t(1800);
  R.afterReport = (await text()).slice(-1800); R.afterBtns = await btns();
  await shot(h, out, 'ca06_m1_03_after_report');
  R.hasNewReply = /genuine code is on the staff notice board/.test(R.afterReport);
  R.hasNewReplyAnyWhere = /the difference/.test(R.afterReport);
} finally {
  writeFileSync(`${out}/ca06_m1_trace.json`, JSON.stringify(R, null, 1));
  console.log(JSON.stringify(R, null, 1));
  await h.browser.close();
}
