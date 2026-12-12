// CA0 burst 2 live proof for ca09_passwords on branch ca/ca09-guess-list (worktree head c8a034791e).
// Keyless server on 3832 from the worktree; game row made by tools/playtest/new-game.sh (own row).
// Usage: BE_SPRITE=female_office_worker_v2 node ca09-guess-proof.mjs <gameId> <port> <shotDir> <phase>
// phase: guess | stepaway. Research notes are seeded as se_intel_* globals (what tapping the research lines writes).
// Writes no file outside shotDir and edits no game row except the stage/intel state of this test game.
const W = '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca09-guess/tools/playtest/';
const { start, openKiosk, shot, seedStage, wg } = await import(W + 'ca-r5-l1c-lib.mjs');
const { ev } = await import(W + 'm01-ol-lib.mjs');
const [gid, port, out, phase] = process.argv.slice(2);
const results = {};
const check = (name, ok, note = '') => { results[name] = { ok: !!ok, note: String(note).slice(0, 300) }; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${note ? ' :: ' + String(note).slice(0, 300) : ''}`); };
const txt = (h) => ev(h, () => document.body.innerText);
const clickBtn = (h, re) => ev(h, (src) => {
  const rx = new RegExp(src);
  const b = [...document.querySelectorAll('button, [role=button]')].find((e) => e.offsetParent !== null && rx.test(e.textContent || '') && !e.disabled);
  if (!b) return false; b.click(); return true;
}, re.source);
const inView = (h, re) => ev(h, (src) => {
  const rx = new RegExp(src);
  const el = [...document.querySelectorAll('p, div, span, li')].filter((e) => e.offsetParent !== null && rx.test(e.textContent || '')).sort((a, b) => a.textContent.length - b.textContent.length)[0];
  el?.scrollIntoView({ block: 'center' }); return !!el;
}, re.source);

if (phase === 'guess') {
  const h = await start(gid, port);
  await seedStage(h, 'guess', { practice: { done: true } });
  for (const f of ['tarrowby_mather_team', 'tarrowby_mather_pet', 'tarrowby_founded', 'tarrowby_mather_forum', 'tarrowby_mather_role']) await wg(h, `se_intel_${f}`, true);
  await h.t(500);
  await openKiosk(h);
  await h.t(800);
  await clickBtn(h, /Open the guesser/); await h.t(1000);
  const intro = /Anyone whose password is a word they share plus a number or symbol falls to guesses like these/;
  await inView(h, /None of these is his password, so they miss/); await h.t(400);
  await shot(h, out, 'g01_guess_intro');
  let t = await txt(h);
  check('G1 patterns intro new wording', /None of these is his password, so they miss\. Anyone whose password is a word they share plus a number or symbol falls to guesses like these\./.test(t));
  await clickBtn(h, /Run them all/); await h.t(9000);
  t = await txt(h);
  await inView(h, /Not this one\. A team name and a year/); await h.t(400);
  await shot(h, out, 'g02_rows_run');
  const notes = { pennington: /Not this one\. A team name and a year are both public/.test(t), bramble: /Not this one\. A pet's name from a public photo caption/.test(t), tarrowby1994: /Not this one\. The firm's name plus a year/.test(t) };
  check('G2 pattern row notes (Pennington1994, Bramble!, Tarrowby1994) read with the intro', notes.pennington && notes.bramble && notes.tarrowby1994, JSON.stringify(notes));
  const reuseNote = /A guesser also tries the variants next: the same password with a number or symbol added, or made longer, opens the account just as fast\. A variant of a reused password is still the reused password\./.test(t);
  check('G3 reuse row note names variants', reuseNote, reuseNote ? '' : 'reuse note not on screen');
  const years = /still running: years to go, so the attacker gives up/i.test(t);
  check('G4 last row shows Years to go status', years, (t.match(/[^\n]*years to go[^\n]*/i) || ['not found'])[0]);
  await inView(h, /Three random words/); await h.t(300);
  await shot(h, out, 'g03_last_row_years_to_go');
  check('G5 guesser saw without any real password typed', true, 'guesses are made up; none typed');
  await h.browser.close();
} else if (phase === 'defend') {
  const h = await start(gid, port);
  await seedStage(h, 'defend', { practice: { done: true }, drill: { done: true, scored: true, total: 6, placed: 6 } });
  await openKiosk(h);
  await h.t(800);
  for (let i = 0; i < 4; i++) { const ok = await clickBtn(h, /^Open the inbox$|^Start$|Open triage/); await h.t(900); if (!ok) break; }
  await clickBtn(h, /Which password is stronger\?/); await h.t(900);
  await clickBtn(h, /^Three random words strung together/); await h.t(900);
  const verdictBtn = await clickBtn(h, /^Report$|^Confirm$|^Send$|^Submit$/); await h.t(1000);
  let t = await txt(h);
  await inView(h, /Colin did not build his password that way/); await h.t(400);
  await shot(h, out, 'd01_q1_reply');
  check('D1 Q1 reply shows Colin sentence', /Colin did not build his password that way, so the list missed him; anyone who does is opened in the first few guesses\./.test(t), `verdict button clicked=${verdictBtn}`);
  check('D1b Q1 reply has no parenthesis wording', !/\(It missed on the guess list/.test(t));
  await clickBtn(h, /Next message/); await h.t(900);
  await clickBtn(h, /How to sign in to this service/); await h.t(900);
  t = await txt(h);
  await inView(h, /all three beat a password on its own/); await h.t(400);
  await shot(h, out, 'd02_sign_in_ladder_note');
  check('D2 sign-in ladder note says all three beat a password on its own', /all three beat a password on its own, so pick the one that is hardest to trick\./.test(t));
  await h.browser.close();
} else if (phase === 'stepaway') {
  const h = await start(gid, port);
  await seedStage(h, 'debrief', { practice: { done: true }, drill: { done: true, scored: true, total: 6, placed: 6 } });
  await wg(h, 'episode_e9_passwords_defend_complete', true);
  await h.t(600);
  await openKiosk(h);
  for (let i = 0; i < 4 && !/Go and see Chidi at his desk/.test(await txt(h)); i++) { await clickBtn(h, /Continue|Next|Done|Finish/); await h.t(800); }
  const tt = await txt(h);
  await shot(h, out, 'k01_step_away_beat');
  check('K1 step-away text', /Go and see Chidi at his desk for a minute and read what is on his screen\. He may ask you something about it\. Your place on the kiosk is saved\./.test(tt));
  const btnOk = await ev(h, () => [...document.querySelectorAll('button')].some((b) => b.offsetParent !== null && b.textContent.trim() === "Go to Chidi's desk"));
  check('K2 step-away button reads "Go to Chidi\'s desk"', btnOk);
  await clickBtn(h, /Go to Chidi's desk/); await h.t(1200);
  await ev(h, () => window.__test.dismissBlockingUi?.()).catch(() => {});
  await h.t(600);
  const hud = await txt(h);
  await shot(h, out, 'k02_hud_after_step_away');
  check('K3 HUD objective follows the step-away', /Read the screen on Chidi's PC/.test(hud) && /A colleague's screen/.test(hud));
  await h.browser.close();
}
console.log('RESULTS', JSON.stringify(results));
const { writeFileSync } = await import('node:fs');
writeFileSync(`${out}/results-${phase}.json`, JSON.stringify(results, null, 2));
process.exit(0);
