// Tarrowby batch live proof, ca02 F2: with no vacancy or hiring manager noted, the pretext_application and
// pretext_second_step blanks show "no evidence yet" plus a "Stuck? Show me where to look" pointer; noting the
// evidence (real research browser clicks) fills the blanks.
// Usage: BE_SPRITE=female_office_worker_v2 node tarrowby-ca02-f2-proof.mjs <gameId> <port> <outDir>
// Seed: the saved kiosk stage (write) only, as the reload path does. Evidence is noted through real clicks.
import { start, seedStage, openKiosk, shot, clickText, ev } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const R = { gid, proof: 'F2' };
const btns = () => ev(h, () => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && !b.disabled).map((b) => b.textContent.trim()).filter(Boolean).slice(0, 30));
await seedStage(h, 'osint');
await openKiosk(h);
R.kioskBtns = await btns();
await clickText(h, /^Start$/); await h.t(800);
await clickText(h, /Open the browser/); await h.t(1200);
// Note ONLY the recruiter contact (real click); the vacancy and hiring manager stay un-noted.
R.noted = await ev(h, () => { const b = document.querySelector('.ob-block[data-id="blk_recruiter"]'); if (b) { b.click(); return true; } return false; });
await h.t(600);
await ev(h, () => window.MinigameFramework.currentMinigame?.complete?.(true));   // leave the browser via the minigame's own completion (as the O2 proof does)
await h.t(1200);
if (!(await btns()).some((b) => /Open the mail client/.test(b))) await openKiosk(h);
await clickText(h, /Open the mail client/); await h.t(1200);
await h.page.click('button.mail-compose-btn'); await h.t(900);
await ev(h, () => window.MinigameFramework.currentMinigame.composer.selectContact?.('fatima')); await h.t(400);
R.contactState = await ev(h, () => ({ intel: Object.keys(window.gameState.globalVariables).filter((k) => /^se_intel/.test(k)) }));
const blanks = () => ev(h, () => [...document.querySelectorAll('.mail-blank')].map((b) => ({ slot: b.dataset.slot, text: b.textContent.trim().slice(0, 80) })));
const stuck = () => ev(h, () => [...document.querySelectorAll('.mail-blank-stuck, [class*=blank-stuck]')].map((e) => ({ cls: e.className, text: (e.innerText || e.textContent).trim().slice(0, 240), open: e.open ?? null })));
R.byTemplate = {};
for (const t of ['pretext_application', 'pretext_second_step']) {
  await h.page.selectOption('select.mail-compose-template[data-part="pretext"]', t); await h.t(800);
  const sums = h.page.locator('.mail-blank-stuck summary, summary').filter({ hasText: /Stuck/ });
  const n = await sums.count();
  for (let i = 0; i < n; i++) await sums.nth(i).click({ timeout: 3000 }).catch(() => {});
  await h.t(500);
  R.byTemplate[t] = { blanks: await blanks(), stuck: await stuck(), gate: await ev(h, () => document.querySelector('.mail-gate-line, [class*=gate]')?.textContent?.trim().slice(0, 120) ?? null), sendDisabled: await ev(h, () => document.querySelector('.mail-compose-send')?.disabled) };
  await shot(h, out, `ca02_f2_${t}_no_evidence`);
}
writeFileSync(`${out}/ca02_f2_trace.json`, JSON.stringify(R, null, 1));
console.log(JSON.stringify(R, null, 1));
await h.browser.close(); process.exit(0);
