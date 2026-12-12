// CA R5 C7b O2 live proof (ca02_cv_lures, full): drive OSINT for real, compose and send pretext_second_step, assert the global, show the flip haul.
// Usage: BE_SPRITE=female_office_worker_v2 node tools/playtest/ca-r5-c7b-o2-proof.mjs <gameId> <port> <outDir>
import { start, openKiosk, shot, clickText, ev, dismiss } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const R = { gid, proof: 'O2' };
const btns = () => ev(h, () => [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.textContent.trim()));
const gv = (k) => ev(h, (k) => window.gameState.globalVariables[k], k);
await openKiosk(h);
await clickText(h, /^Start$/); await h.t(800);
await clickText(h, /Open the browser/); await h.t(1200);
const clickBlock = async (id) => ev(h, (id) => { const b = document.querySelector(`.ob-block[data-id="${id}"]`); if (b) { b.click(); return true; } return false; }, id);
R.blocks = {};
R.blocks.blk_recruiter = await clickBlock('blk_recruiter'); await h.t(500);
R.blocks.blk_hiring_mgr = await clickBlock('blk_hiring_mgr'); await h.t(500);
await ev(h, () => document.querySelector('a[data-focus="link:tarrowby_site.careers"], [data-focus="link:tarrowby_site.careers"]')?.click()); await h.t(900);
R.careersBlocks = await ev(h, () => [...document.querySelectorAll('.ob-block')].map((b) => b.dataset.id));
R.blocks.blk_vacancy = await clickBlock('blk_vacancy'); await h.t(500);
R.afterBlocks = { btns: await btns(), intel: await ev(h, () => Object.fromEntries(Object.entries(window.gameState.globalVariables).filter(([k, v]) => /^se_intel_tarrowby/.test(k)))) };
await shot(h, out, 'o2_osint_collected');

// Leave the browser: try a normal close first, else the minigame's own completion (noted in the result).
await ev(h, () => window.MinigameFramework.currentMinigame?.complete?.(true));
await h.t(1200);
R.afterOsint = { btns: await btns(), stage: await ev(h, () => window.gameState.globalVariables.episode_e2_cv_lures_state?.stage) };
if (!R.afterOsint.btns.some((b) => /Open the mail client/.test(b))) { await openKiosk(h); R.afterOsint.reopened = await btns(); }
R.completeUsed = true;
await clickText(h, /Open the mail client/); await h.t(1200);
await h.page.click('button.mail-compose-btn'); await h.t(900);
R.composer = await ev(h, () => {
  const sel = document.querySelector('select.mail-compose-template[data-part="pretext"]');
  return { pretextOptions: sel ? [...sel.options].map((o) => o.value + '|' + o.textContent.trim().slice(0, 60)) : null };
});
await ev(h, () => window.MinigameFramework.currentMinigame.composer.selectContact?.('fatima'));
await h.t(400);
await h.page.selectOption('select.mail-compose-template[data-part="pretext"]', 'pretext_second_step'); await h.t(600);
R.slotOptions = {};
for (const s of ['vacancy', 'hiring_manager']) {
  const b = await h.page.$(`button.mail-blank[data-slot="${s}"]`);
  if (!b) { R.slotOptions[s] = 'no blank'; continue; }
  await b.click(); await h.t(400);
  R.slotOptions[s] = await ev(h, () => [...document.querySelectorAll('.mail-picker-option')].map((o) => o.dataset.value ?? o.textContent.trim()));
  await h.page.click('.mail-picker-option'); await h.t(400);
}
await shot(h, out, 'o2_composer_second_step');
R.composeState = await ev(h, () => { const c = window.MinigameFramework.currentMinigame.composer; return { choice: { ...c.choice }, gate: c.gate?.reason ?? null, sendDisabled: document.querySelector('.mail-compose-send')?.disabled }; });

R.askOptions = await ev(h, () => [...document.querySelector('select.mail-compose-template[data-part="ask"]').options].map((o) => o.value + '|' + o.textContent.trim().slice(0, 50)));
R.attachOptions = await ev(h, () => [...document.querySelectorAll('select')].filter((x) => /attach/i.test(x.className + x.dataset.part + x.getAttribute('aria-label')) || [...x.options].some((o) => /No attachment/.test(o.textContent))).flatMap((x) => [...x.options].map((o) => o.value + '|' + o.textContent.trim().slice(0, 50))));
const askVal = R.askOptions.map((o) => o.split('|')[0]).find((v) => v);
await h.page.selectOption('select.mail-compose-template[data-part="ask"]', askVal); await h.t(500);
R.askChosen = askVal;
const attSel = await h.page.evaluateHandle(() => [...document.querySelectorAll('select')].find((x) => [...x.options].some((o) => /No attachment/.test(o.textContent))));
const attVal = R.attachOptions.map((o) => o.split('|')[0]).find((v) => /kit_cv/.test(v)) || R.attachOptions.map((o) => o.split('|')[0]).find((v) => v);
await attSel.asElement().selectOption(attVal); await h.t(600);
R.attachChosen = attVal;
R.readyState = await ev(h, () => { const c = window.MinigameFramework.currentMinigame.composer; return { choice: { ...c.choice }, gate: c.gate?.reason ?? null, sendDisabled: document.querySelector('.mail-compose-send')?.disabled }; });
await shot(h, out, 'o2_composer_ready');
R.before = await gv('phish_recruiter_second_step');
await h.page.click('.mail-compose-send'); await h.t(500);
for (let k = 0; k < 20; k++) { await h.t(1000); if (await gv('phish_recruiter_second_step') === true) break; }
R.after = await gv('phish_recruiter_second_step');
R.contactLanded = await gv('phish_recruiter_contact_landed');
R.stageAfterSend = await ev(h, () => window.gameState.globalVariables.episode_e2_cv_lures_state?.stage);
await shot(h, out, 'o2_global_set');
R.sendPass = R.before === false && R.after === true;

// The send closes the mail client and the flip opens by itself (real route). Read it; do not dismiss.
await h.t(2500);
R.closeBtns = await ev(h, () => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && /×/.test(b.textContent)).map((b) => b.className)); R.doneClicked = await ev(h, () => { const b = [...document.querySelectorAll('button')].find((x) => x.offsetParent && /×/.test(x.textContent) && /mail|minigame-close/.test(x.className + x.parentElement?.className)); if (b) { b.click(); return b.className; } return null; }); await h.t(3500);
const flipRead = () => ev(h, () => ({
  heading: document.querySelector('.aw-flip .aw-heading')?.textContent ?? null,
  hasHaul: !!document.querySelector('.aw-flip-haul'),
  haulText: document.querySelector('.aw-flip-haul')?.innerText ?? null,
  defender: document.querySelector('.aw-defender-line')?.textContent ?? null,
  btns: [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.textContent.trim()),
  head: (document.querySelector('.minigame-container') || document.body).innerText.slice(0, 300)
}));
R.flip = await flipRead();
if (!R.flip.hasHaul) { await h.t(4000); R.flip2 = await flipRead(); }
await ev(h, () => document.querySelector('.aw-flip-haul')?.scrollIntoView({ block: 'center' })); await h.t(400);
await shot(h, out, 'o2_flip_haul');
const hh = R.flip.hasHaul ? R.flip : R.flip2;
R.flipPass = !!hh && hh.hasHaul && /The step the file needed/.test(hh.haulText) && /A foothold that spreads/.test(hh.haulText) && /What one more step would have handed you/.test(hh.haulText);
writeFileSync(`${out}/o2_partial.json`, JSON.stringify(R, null, 1));
console.log(JSON.stringify(R, null, 1));
await h.browser.close();
