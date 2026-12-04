// Live proof for CA R5 C4 (ca14): ask gate plus the changed pin copy. Based on the E3 proof.
// Original header: CA R5 E3 R1 B1: a non-spoofing account (ca14 dani_exercise) keeps Send off until the ask is picked.
// Usage: BE_SPRITE=female_office_worker_v2 node tools/playtest/ca-r5-e3-ask-gate-proof.mjs <gameId> <port> <outDir> [viewportWidth]
// Plays the osint stage through real clicks in a fresh game; writes no globals.
import { start, openKiosk, shot, clickText } from './ca-r5-l1c-lib.mjs';
import { ev } from './m01-ol-lib.mjs';
const [gid, port, out, vw] = process.argv.slice(2);
const h = await start(gid, port, { width: Number(vw) || 1400, height: 1000 });
const log = (...a) => console.log(...a);
await openKiosk(h);
await clickText(h, /^Start$/);
await clickText(h, /Open the browser/);
await h.t(800);
for (const id of ['post_leave', 'post_system']) {
  await ev(h, (id) => { const e = document.querySelector('.ob-root .ob-block[data-id="' + id + '"]') || document.querySelector('.ob-block[data-id="' + id + '"]'); const a = document.querySelector('a[data-focus="profile:dani"]'); if (a) a.click(); return !!e; }, id);
  await h.t(500);
  await ev(h, (id) => { const e = document.querySelector('.ob-block[data-id="' + id + '"]'); if (e) e.click(); }, id);
  await h.t(500);
}
await ev(h, () => window.MinigameFramework.currentMinigame?.complete?.(true));
await h.t(800);
log('stage buttons', await ev(h, () => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.textContent.trim()).slice(0, 12)));
await clickText(h, /Open the mail client/);
await h.t(800);
await h.page.click('button.mail-compose-btn');
await h.t(800);
const state = () => ev(h, () => { const c = window.MinigameFramework.currentMinigame.composer; const s = document.querySelector('.mail-compose-send'); return { sendDisabled: s.disabled, gate: c.gate.reason, line: c.gate.line, acct: c.opts.account?.spoofsFrom, choice: { ...c.choice }, ask: document.querySelector('select[data-part="ask"]')?.value }; });
log('pin text', JSON.stringify(await ev(h, () => { const t = JSON.stringify(window.gameScenario); return { newText: /moving onto a new finance system/.test(t), oldText: /new finance system by name/.test(t), body: (document.body.innerText.match(/.{0,80}finance system.{0,80}/s) || [''])[0] }; })));
log('opened', JSON.stringify(await state()));
await shot(h, out, '01_composer_opened');
await h.page.selectOption('select.mail-compose-template[data-part="pretext"]', 'df_pretext_access_calm');
await h.t(600);
for (const s of ['when', 'system']) {
  const b = await h.page.$(`button.mail-blank[data-slot="${s}"]`);
  if (b) { await b.click(); await h.t(400); await h.page.click('.mail-picker-option'); await h.t(400); }
}
const after = await state();
log('after pretext (and slots)', JSON.stringify(after));
await shot(h, out, '02_pretext_only_send_disabled');
await h.page.selectOption('select.mail-compose-template[data-part="ask"]', 'df_ask_calm');
await h.t(600);
const fin = await state();
log('after ask', JSON.stringify(fin));
await shot(h, out, '03_ask_picked_send_enabled');
log('pin text in composer', JSON.stringify(await ev(h, () => ({ body: (document.body.innerText.match(/.{0,100}finance system.{0,100}/s) || [''])[0] }))));
log('errs', h.errs.slice(0, 3));
await h.browser.close();
