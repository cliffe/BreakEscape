// CA R5 C7c live proof for ca09_passwords (fresh game, keyless server).
// 1. defend triage: e9_push_unstarted (02:40 sign-in prompt) offers the odd-sign-in chip; flagging it shows the per-flag note.
// 2. guess stage: the passphrase intro line "Three unrelated words are not on any list..." appears.
// 3. kiosk step-away: after the step-away beat, the HUD objectives list shows read_chidis_screen.
// Usage: BE_SPRITE=female_office_worker_v2 node tools/playtest/ca-r5-c7c-ca09-proof.mjs <gameId> <port> <outDir>
// Each phase opens its own headless browser on the same fresh game; seeds go through stateSync (the reload path).
// Edits no file or game row.
import { start, openKiosk, shot, seedStage, wg } from './ca-r5-l1c-lib.mjs';
import { ev } from './m01-ol-lib.mjs';
const [gid, port, out] = process.argv.slice(2);
const log = (...a) => console.log(...a);
const results = {};
const check = (name, ok, note = '') => { results[name] = !!ok; log(`${ok ? 'PASS' : 'FAIL'} ${name}${note ? ' :: ' + note : ''}`); };
const txt = (h) => ev(h, () => document.body.innerText);

// Click the innermost visible element whose text matches. Returns true when something was clicked.
const clickAny = (h, re) => ev(h, (src) => {
  const rx = new RegExp(src, 'i');
  const els = [...document.querySelectorAll('button, label, [role=button], [role=checkbox], [role=option], li, div, span, p')]
    .filter((e) => e.offsetParent !== null && rx.test(e.textContent || '') && (e.textContent || '').length < 160 && !e.disabled);
  els.sort((a, b) => a.textContent.length - b.textContent.length);
  if (!els[0]) return false;
  els[0].click();
  return true;
}, re.source);

async function close(h) { await h.browser.close().catch(() => {}); }

// ---- 1. defend triage ----
{
  const h = await start(gid, port);
  await seedStage(h, 'defend', { practice: { done: true }, drill: { done: true, scored: true, total: 6, placed: 6 } });
  await openKiosk(h);
  // The triage opens on Brief; move to Sort.
  for (let i = 0; i < 4 && !/0 of 8 sorted|Select a message/.test(await txt(h)); i++) { await clickAny(h, /^Open the inbox$|^Start$|Open triage/); await h.t(900); }
  const opened = await clickAny(h, /02:40/);
  await h.t(900);
  await shot(h, out, 'ca09_01_push_opened');
  // The chips live in the "What made you say that?" sheet, which opens after a verdict button.
  const denied = await clickAny(h, /^\s*Deny\s*$/); await h.t(900);
  const chipsShown = /What made you say that/.test(await txt(h));
  await shot(h, out, 'ca09_02_chip_sheet');
  const chipClicked = await clickAny(h, /A sign-in from an unfamiliar place or at an odd hour/);
  await h.t(700);
  await shot(h, out, 'ca09_03_chip_ticked');
  await clickAny(h, /^\s*Confirm\s*$|Confirm/); await h.t(1200);
  const afterFlag = await txt(h);
  await shot(h, out, 'ca09_04_flag_confirmed');
  check('1a chip offered on e9_push_unstarted', opened && denied && chipsShown && chipClicked, `item opened=${opened} denied=${denied} sheet=${chipsShown} chip clicked=${chipClicked}`);
  check('1b per-flag note shows after flagging', /Your own phone is in Leeds and it is the middle of the night/.test(afterFlag));
  if (!/Your own phone is in Leeds/.test(afterFlag)) {
    await clickAny(h, /^\s*Review\s*$|3 Review|^Next$/); await h.t(1200);
    const afterReview = await txt(h);
    await shot(h, out, 'ca09_05_review');
    check('1b (review step) per-flag note shows', /Your own phone is in Leeds and it is the middle of the night/.test(afterReview));
  }
  log('triage head', afterFlag.slice(0, 200).replace(/\n/g, ' | '));
  await close(h);
}

// ---- 2. guess stage: passphrase intro ----
{
  const h = await start(gid, port);
  await seedStage(h, 'guess', { practice: { done: true } });
  await openKiosk(h);
  await shot(h, out, 'ca09_04_guess_open');
  log('guess head', (await txt(h)).slice(0, 200).replace(/\n/g, ' | '));
  for (let i = 0; i < 6 && !/Three unrelated words are not on any list/.test(await txt(h)); i++) {
    await clickAny(h, /passphrase|Passphrase|Three words|Next|Continue|Start|Open/); await h.t(900);
  }
  await shot(h, out, 'ca09_05_guess_passphrase');
  check('2 passphrase intro line appears', /Three unrelated words are not on any list/.test(await txt(h)));
  // The line sits below the fold of the guess list: scroll it into view for the screenshot.
  await ev(h, () => {
    const el = [...document.querySelectorAll('p, div, span, li')].filter((e) => e.offsetParent !== null && /Three unrelated words are not on any list/.test(e.textContent || '')).sort((a, b) => a.textContent.length - b.textContent.length)[0];
    el?.scrollIntoView({ block: 'center' });
  });
  await h.t(500);
  await shot(h, out, 'ca09_05b_passphrase_in_view');
  await close(h);
}

// ---- 3. step-away and HUD task ----
{
  const h = await start(gid, port);
  await seedStage(h, 'debrief', { practice: { done: true }, drill: { done: true, scored: true, total: 6, placed: 6 } });
  await wg(h, 'episode_e9_passwords_defend_complete', true);
  await h.t(600);
  await openKiosk(h);
  await shot(h, out, 'ca09_06_kiosk_after_defend');
  for (let i = 0; i < 4 && !/Go and see Chidi at his desk/.test(await txt(h)); i++) { await clickAny(h, /Continue|Next|Done|Finish/); await h.t(800); }
  const stepTxt = await txt(h);
  await shot(h, out, 'ca09_07_step_away_beat');
  check('3a stepAway text shown', /Go and see Chidi at his desk for a minute/.test(stepTxt));
  await clickAny(h, /Go to Chidi's desk|Read the screen|Step away/); await h.t(1200);
  await ev(h, () => window.__test.dismissBlockingUi?.()).catch(() => {});
  await h.t(600);
  const hudTxt = await txt(h);
  await shot(h, out, 'ca09_08_hud_after_step_away');
  const objs = await ev(h, () => JSON.stringify(window.__test.getState?.()?.aims ?? null));
  check('3b HUD objectives list read_chidis_screen task', /Read the screen on Chidi's PC/.test(hudTxt) && /A colleague's screen/.test(hudTxt), `aims=${(objs || '').slice(0, 200)}`);
  await close(h);
}

log('RESULTS', JSON.stringify(results));
