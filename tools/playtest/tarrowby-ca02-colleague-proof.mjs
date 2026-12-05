// Tarrowby batch live proof, ca02 colleague beat: P1 (Chidi option wording, colleague_cv_aim pill, debrief aim)
// and the Fatima lost-bark (wrong choice, stay in the chat past the 8 s done backstop; bark must still play).
// Usage: BE_SPRITE=female_office_worker_v2 node tarrowby-ca02-colleague-proof.mjs <gameId> <port> <outDir> <wrong|report|skip>
// Fresh game only. Seeds: the saved kiosk stage (debrief) and the real defend-complete globals, as the reload path does.
import { start, seedStage, openKiosk, shot, clickText, ev, wg } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out, modeArg] = process.argv.slice(2);
const seedDone = /-done$/.test(modeArg);   // SEED: write kit_ca02_done=true while the kiosk holds the bark, standing in for a long linger (the old !done guard would drop the bark on release)
const linger = /-hold(-done)?$/.test(modeArg);   // after the pick, open the kiosk (a full-screen minigame holds barks) for 16 s, past the 13 s done backstop, then close it with a real X click
const mode = modeArg.replace(/-hold(-done)?$/, '');
const h = await start(gid, port);
const R = { gid, mode: modeArg, consoleBark: [] };
h.page.on('console', (m) => { const t = m.text(); if (/bark|Bark|stillValid|dropp/.test(t)) R.consoleBark.push(t.slice(0, 200)); });
const aims = () => ev(h, () => window.objectivesManager.getAllAims().map((a) => ({ id: a.aimId, status: a.status, tasks: (a.tasks || []).map((t) => `${t.taskId}:${t.status}${t.optional ? '(opt)' : ''}`) })));
const pill = () => ev(h, () => ({ count: document.querySelector('.objectives-pill-count')?.textContent ?? null, text: document.querySelector('.objectives-pill-text')?.textContent ?? null }));
const gv = () => ev(h, () => { const v = window.gameState.globalVariables; return { out: v.kit_ca02_out, there: v.kit_ca02_there, asked: v.kit_ca02_asked, choice: v.kit_ca02_cv_choice, moved: v.kit_ca02_moved, done: v.kit_ca02_done, quiet: v.kit_quiet }; });
const bubbles = () => ev(h, () => (window.npcWorldBubbles?.log || []).slice(-8).map((e) => `${e.npcId}:${e.event}:${(e.text || '').slice(0, 70)}`));
const btns = () => ev(h, () => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && !b.disabled).map((b) => b.textContent.trim()).filter(Boolean).slice(0, 25));
await seedStage(h, 'debrief');
await wg(h, 'episode_e2_cv_lures_defend_percent', 70);
await wg(h, 'episode_e2_cv_lures_defend_complete', true);
await ev(h, async () => { await window.objectivesManager.completeTask('land_recruiter_contact'); }); // the attack-stage task a real run completes by sending the mail
await h.t(1500);
R.afterDefend = { aims: await aims(), pill: await pill(), gv: await gv() };
await openKiosk(h);
await h.t(1000);
R.panel = { btns: await btns() };
await shot(h, out, `ca02_${mode}_01_kiosk_panel`);
if (mode === 'skip') {
  R.skipClicked = await clickText(h, /Straight to the debrief/);
  await h.t(2500);
  R.debrief = { aims: await aims(), pill: await pill(), gv: await gv(), bub: await bubbles() };
  await shot(h, out, `ca02_${mode}_02_debrief`);
  R.debriefText = await ev(h, () => (document.querySelector('.epr-root, .minigame-container, #minigame-container') || document.body).innerText.slice(0, 2500));
  writeFileSync(`${out}/ca02_${mode}_trace.json`, JSON.stringify(R, null, 1)); console.log(JSON.stringify(R)); await h.browser.close(); process.exit(0);
}
R.goClicked = await clickText(h, /Check the CV on screen/);
await h.t(3000);
R.afterGo = { aims: await aims(), pill: await pill(), gv: await gv(), bub: await bubbles() };
await shot(h, out, `ca02_${mode}_03_after_go`);
// Real chat with Chidi.
await ev(h, () => window.__test.interact('kit_chidi_okeke')).catch((e) => { R.interactErr = String(e); });
await h.t(2000);
const choiceTexts = () => ev(h, () => [...document.querySelectorAll('.choice-button, .ink-choice, [class*=choice] button, button[class*=choice]')].filter((b) => b.offsetParent).map((b) => b.textContent.trim()));
for (let i = 0; i < 12; i++) {
  const c = await choiceTexts();
  if (c.length) { R.choices = c; break; }
  await ev(h, () => window.__test.pressKey?.(' '));
  await h.page.keyboard.press('Space');
  await h.t(900);
}
R.chat = { btns: await btns(), text: await ev(h, () => document.body.innerText.slice(-900)) };
await shot(h, out, `ca02_${mode}_04_chat_choices`);
if (mode !== 'noop') {
  const want = mode === 'wrong' ? /Follow his steps/ : /Report it/;
  R.picked = await ev(h, (src) => { const rx = new RegExp(src); const b = [...document.querySelectorAll('button')].find((x) => x.offsetParent && rx.test(x.textContent)); if (b) { b.click(); return b.textContent.trim(); } return null; }, want.source);
  await h.t(1500);
  R.afterPick = { gv: await gv(), aims: await aims(), pill: await pill() };
  // stay in the chat: advance lines but do not close; sample globals and bubbles for ~22 s
  R.samples = [];
  if (linger) {
    for (let i = 0; i < 20 && (await btns()).some((b) => /^Skip/.test(b)); i++) await h.t(300);   // chat closes itself after the reply
    R.chatClosedAt = await gv(); await openKiosk(h); R.kioskOpen = await btns();
    if (seedDone) { await h.t(2000); await wg(h, 'kit_ca02_done', true); R.seededDone = await gv(); } await shot(h, out, `ca02_${modeArg}_05a_kiosk_held`); }
  for (let i = 0; i < 11; i++) {
    if (!linger) await h.page.keyboard.press('Space');
    await h.t(2000);
    R.samples.push({ t: (i + 1) * 2, gv: await gv(), held: await ev(h, () => !!window.MinigameFramework?.currentMinigame), bub: (await bubbles()).filter((x) => /fatima/.test(x)) });
  }
  await shot(h, out, `ca02_${mode}_05_still_in_chat`);
}
R.btnsBeforeClose = await btns();
R.closeCandidates = await ev(h, () => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && /^×$/.test(b.textContent.trim())).map((b) => b.className + '|' + (b.closest('[class]')?.className || '').slice(0, 60)));
if (linger) {
  await shot(h, out, `ca02_${modeArg}_06_before_close`);
  const x = h.page.locator('button:visible', { hasText: /^×$/ }).last();
  R.xClick = await x.click({ timeout: 5000 }).then(() => 'ok').catch((e) => String(e).slice(0, 200));
  await h.t(1500);
  const keep = h.page.locator('button:visible', { hasText: /Keep looking around/ });
  R.keepLooking = (await keep.count()) ? await keep.first().click({ timeout: 4000 }).then(() => 'clicked').catch((e) => String(e).slice(0, 100)) : 'no episode-complete prompt';
  R.afterClose = [];
  for (let i = 0; i < 16; i++) { await h.t(1500); R.afterClose.push({ t: (i + 1) * 1.5, q: await ev(h, () => window.barkSystem?.deferredBarkQueue?.length), gv: await gv(), bub: (await bubbles()).filter((x) => /fatima/.test(x)) }); }
  await shot(h, out, `ca02_${modeArg}_07_after_close`);
}
writeFileSync(`${out}/ca02_${mode}_trace.json`, JSON.stringify(R, null, 1)); console.log(JSON.stringify(R, null, 1));
await h.browser.close(); process.exit(0);
