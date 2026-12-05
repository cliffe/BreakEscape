// Tarrowby batch live proof, ca06: the attack write stage through the flip, to show Kaylee's second replies.landed
// sentence on screen. Real clicks for OSINT notes, composing and Send; the only seed is the saved kiosk stage (osint).
// Usage: BE_SPRITE=female_office_worker_v2 node tarrowby-ca06-attack-proof.mjs <gameId> <port> <outDir>
import { start, seedStage, openKiosk, shot, clickText, ev } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const R = { gid, proof: 'ca06 Kaylee line' };
const btns = () => ev(h, () => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && !b.disabled).map((b) => b.textContent.trim()).filter(Boolean).slice(0, 30));
const clickBlock = (id) => ev(h, (id) => { const b = document.querySelector(`.ob-block[data-id="${id}"]`); if (b) { b.click(); return true; } return false; }, id);
const sels = () => ev(h, () => [...document.querySelectorAll('select')].map((s) => ({ part: s.dataset.part, cls: s.className, opts: [...s.options].map((o) => o.value + '|' + o.textContent.trim().slice(0, 50)) })));
try {
  await seedStage(h, 'osint');
  await openKiosk(h);
  await clickText(h, /^Start$/); await h.t(800);
  await clickText(h, /Open the browser/); await h.t(1200);
  R.blocks = { staff: await clickBlock('blk_staff') }; await h.t(400);
  R.blocks.facilities = await clickBlock('blk_facilities'); await h.t(400);
  await ev(h, () => document.querySelector('[data-focus*="notices"], a[data-page="notices"]')?.click()); await h.t(900);
  R.blocks.parking = await clickBlock('blk_parking'); await h.t(500);
  R.pages = await ev(h, () => [...document.querySelectorAll('[data-focus]')].map((e) => e.dataset.focus));
  await shot(h, out, 'ca06_attack_01_notes');
  await ev(h, () => window.MinigameFramework.currentMinigame?.complete?.(true)); await h.t(1200);
  if (!(await btns()).some((b) => /Open the mail client/.test(b))) await openKiosk(h);
  await clickText(h, /Open the mail client/); await h.t(1200);
  await h.page.click('button.mail-compose-btn'); await h.t(900);
  await ev(h, () => window.MinigameFramework.currentMinigame.composer.selectContact?.('kaylee')); await h.t(500);
  R.selects = await sels();
  await shot(h, out, 'ca06_attack_02_composer');
  await h.page.selectOption('select.mail-compose-template[data-part="pretext"]', 'pretext_qr_permit'); await h.t(600);
  const b = await h.page.$('button.mail-blank[data-slot="scheme"]');
  if (b) { await b.click(); await h.t(400); R.schemeOpts = await ev(h, () => [...document.querySelectorAll('.mail-picker-option')].map((o) => o.textContent.trim())); await h.page.click('.mail-picker-option'); await h.t(400); }
  await h.page.selectOption('select.mail-compose-template[data-part="ask"]', 'ask_scan_calm'); await h.t(600);
  R.composeState = await ev(h, () => { const c = window.MinigameFramework.currentMinigame.composer; return { choice: { ...c.choice }, gate: c.gate?.reason ?? null, sendDisabled: document.querySelector('.mail-compose-send')?.disabled }; });
  await shot(h, out, 'ca06_attack_03_composed');
  R.btnsAfterCompose = await btns();
  // Real click on Send, wait for the scheduled reply, then read it from the open mail client.
  await h.page.click('.mail-compose-send', { timeout: 4000 }); await h.t(2500);
  R.afterSend = await ev(h, () => document.body.innerText.slice(-600));
  await shot(h, out, 'ca06_attack_04_after_send');
  for (let i = 0; i < 6; i++) { await h.t(2500); R.mailText = await ev(h, () => document.body.innerText); if (/Cheers Dev|card|owt/.test(R.mailText)) break; }
  R.mailHasKaylee = /Cheers Dev/.test(R.mailText || '');
  R.mailText = (R.mailText || '').slice(-900);
  await shot(h, out, 'ca06_attack_05_mail_reply');
  // Leave mail, reopen the kiosk, advance to the flip stage and read Kaylee's reply there.
  await ev(h, () => window.MinigameFramework.currentMinigame?.complete?.(true)); await h.t(1500);
  await openKiosk(h); await h.t(1200);
  R.kioskBtns = await btns();
  for (let i = 0; i < 4 && !/flip/i.test(await ev(h, () => document.body.innerText)); i++) {
    await clickText(h, /Continue|Next|Flip|Go to/); await h.t(1200);
  }
  R.flipText = (await ev(h, () => document.body.innerText)).slice(-1200);
  R.flipHasKaylee = /Cheers Dev/.test(R.flipText) && /owt about paying/.test(R.flipText);
  await shot(h, out, 'ca06_attack_06_flip');
} finally {
  writeFileSync(`${out}/ca06_attack_trace.json`, JSON.stringify(R, null, 1));
  console.log(JSON.stringify(R, null, 1));
  await h.browser.close();
}
