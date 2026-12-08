// CA eng lane A fix round (s5): ca09 live proof of the guess intro, the two-fact slot label (team pinned, year not),
// the "close this window (X)" copy, and a reload with the guess window open. Fresh game only; seeds go through stateSync.
// Usage: BE_SPRITE=female_office_worker_v2 node ca-eng-a-s5-ca09.mjs <gameId> <port> <outDir> [width=1400] [height=1000]
import { dismiss } from './m01-ol-lib.mjs';
import { start, openKiosk, shot, seedStage, wg } from './ca-r5-l1c-lib.mjs';
import { ev } from './m01-ol-lib.mjs';
const [gid, port, out, W = '1400', H = '1000'] = process.argv.slice(2);
const log = (...a) => console.log(...a);
const txt = (h) => ev(h, () => document.body.innerText.replace(/\s+/g, ' '));
const h = await start(gid, port, { width: +W, height: +H });
await seedStage(h, 'guess', { practice: { done: true } });
await wg(h, 'se_intel_tarrowby_mather_team', true);
await wg(h, 'se_intel_tarrowby_mather_role', true);
await openKiosk(h);
await h.t(800);
await h.page.locator('button:visible', { hasText: /Open the guesser/ }).first().click({ timeout: 4000 }); await h.t(1500);
let t = await txt(h);
log('GUESS TEXT', t.slice(0, 1800));
log('INTRO NEW', /Each guess is built from facts you collected about this person/.test(t), 'OLD', /uses one fact/.test(t));
log('TEAM LABEL', /Needs his football team and the year the firm was founded, and you are missing at least one of them/.test(t), 'X COPY', /Close this window \(X\) before you switch the rig off/.test(t));
await shot(h, out, `s5_ca09_01_guess_team_pinned_${W}x${H}`);
// reload mid-run, with the guess window open
await h.page.reload(); await h.t(4000);
log('AFTER RELOAD', (await txt(h)).slice(0, 500));
await shot(h, out, `s5_ca09_02_after_reload_${W}x${H}`);
await h.page.keyboard.press('Space'); await h.t(2500);
log('after Space', (await txt(h)).slice(0, 300));
await h.page.locator('button:visible', { hasText: /^Resume$/ }).first().click({ timeout: 4000 }).catch(() => {});
await h.t(2500);
await h.page.keyboard.press('Space'); await h.t(2500);
await shot(h, out, `s5_ca09_03_after_resume_${W}x${H}`);
log('POST-RESUME', (await txt(h)).slice(0, 400));
await dismiss(h, 'mission brief').catch(() => {}); await h.t(1500);
await openKiosk(h); await h.t(1000);
await h.page.locator('button:visible', { hasText: /Open the guesser/ }).first().click({ timeout: 4000 }).catch((e) => log('no guesser button', String(e).slice(0, 80)));
await h.t(1500);
t = await txt(h);
log('REOPENED GUESSER', /Each guess is built/.test(t), /you are missing at least one/.test(t), t.slice(0, 600));
await shot(h, out, `s5_ca09_04_reopened_${W}x${H}`);
log('GLOBAL team', await ev(h, () => window.gameState?.globalVariables?.se_intel_tarrowby_mather_team), 'errs', JSON.stringify(h.errs.slice(0, 3)));
await h.browser.close();
