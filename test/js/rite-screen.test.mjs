// The rite screen (ui/rite-screen.js, personal quests S6c): the causes from the doom `applied` list, the fixed sentence,
// X per trigger, Go below and Restart, and that nothing counts or names what the player has not unmasked.
// Real source against jsdom. Run with: bin/test-js test/js/rite-screen.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';

const dom = new JSDOM('<!doctype html><body></body>');
globalThis.document = dom.window.document;
globalThis.window = dom.window;
const { riteView, openRiteScreen, triggerHasX, RITE_STRINGS } = await import('../../public/break_escape/js/ui/rite-screen.js');

const { readout } = await import('../../public/break_escape/js/systems/doom-model.js');
const doc = dom.window.document;
const tiers = [{ at: 0, label: 'Quiet' }, { at: 50, label: 'Roused' }, { at: 80, label: 'Furious' }];
const data = { ok: true, level: 62, max: 100, drift: 4, causes: [{ amount: 8, reason: 'A friend was wronged', count: 1 }, { amount: 10, reason: 'You rang the bell', count: 2 }] };
const make = (trigger, extra = {}) => riteView({ trigger, data, tiers, atRite: ['Ngozi Okoro'], wronged: 1, helped: 0, ...extra });
const open = (trigger, hooks = {}) => openRiteScreen({ doc, view: make(trigger), armMs: 0, ...hooks });
const text = () => doc.querySelector('.rite-overlay')?.textContent || '';
const tick = () => new Promise((r) => setTimeout(r, 0));

test('the causes come from the applied list as signed lines, with the drift apart and the tier named', () => {
  const v = make('seal');
  assert.deepEqual(v.causes.map((c) => c.line), ['+8 A friend was wronged', '+10 (2 times) You rang the bell']);
  assert.equal(v.driftLine, `+4 ${RITE_STRINGS.drift}`);
  assert.equal(v.tierLabel, 'ROUSED');
  assert.equal(v.belowLine, 'Below: ROUSED.');
  assert.ok(v.because.includes('1 innocent knocked out'));
  assert.deepEqual(v.atRite, ['Ngozi Okoro is at the rite.']);
});

test('a fall is shown with a minus sign, and no drift line appears at zero drift', () => {
  const v = riteView({ trigger: 'seal', data: { level: 10, max: 100, drift: 0, causes: [{ amount: -5, reason: 'You calmed the room', count: 1 }] }, tiers });
  assert.equal(v.causes[0].line, '-5 You calmed the room');
  assert.equal(v.driftLine, '');
});

test('the fixed sentence is the same in every deal and every trigger (all_revealed has its own count-neutral line), and no count of the hidden appears', () => {
  const sentences = new Set();
  for (const trigger of ['all_revealed', 'tide', 'seal', 'last_bell', 'wrong_ko']) {
    const perTrigger = new Set();
    for (const atRite of [[], ['A'], ['A', 'B', 'C']]) {
      const v = riteView({ trigger, data, tiers, atRite });
      if (!atRite.length) perTrigger.add(v.sentence);
      else if (trigger !== 'all_revealed') assert.equal(v.sentence, RITE_STRINGS.others);
      if (trigger !== 'all_revealed' && !atRite.length) sentences.add(v.sentence);
      assert.ok(!/\b(of|out of|remaining|left|still)\b.*\b(cultists?|hidden|unrevealed|unmasked)\b/i.test(JSON.stringify(v).replace(RITE_STRINGS.unmasked, '')), JSON.stringify(v));
    }
    assert.equal(perTrigger.size, 1, `${trigger}: one sentence in every deal`);
    if (trigger === 'all_revealed') assert.deepEqual([...perTrigger], [RITE_STRINGS.allUnmasked]);
  }
  assert.deepEqual([...sentences], ['Any cultist you haven\'t caught will be down there.']);
  const handle = open('seal');
  const shown = text();
  handle.close();
  assert.ok(shown.includes(make('seal').atRite.length ? RITE_STRINGS.others : RITE_STRINGS.unmasked));
  assert.ok(!/\d+\s*(more|cultists?|hidden|unrevealed|left|remain)/i.test(shown.replace(/Tide \d+ of \d+/, '')), shown);
});

test('with names shown the sentence says anyone else is there too, unless everyone is unmasked; the go note is off unless set', () => {
  assert.equal(riteView({ trigger: 'seal', data, tiers, atRite: ['A'] }).sentence, 'Anyone else you\'ve missed will be there too.');
  assert.equal(riteView({ trigger: 'seal', data, tiers, atRite: ['A'], everyone: true }).sentence, RITE_STRINGS.unmasked);
  assert.equal(riteView({ trigger: 'all_revealed', data, tiers, atRite: ['A'], everyone: true }).sentence, RITE_STRINGS.allUnmasked);
  const plain = openRiteScreen({ doc, view: make('seal') });
  assert.equal(doc.querySelector('.rite-go-note'), null);
  plain.close();
  const noted = openRiteScreen({ doc, view: make('seal', { goNote: 'This ends the case.' }) });
  assert.equal(doc.querySelector('.rite-go .rite-go-note').textContent, 'This ends the case.');
  noted.close();
});

test('only members the caller passes are named, and the names come in as text, not markup', () => {
  const handle = openRiteScreen({ doc, view: make('seal', { atRite: ['<img src=x onerror=alert(1)>'] }) });
  assert.equal(doc.querySelectorAll('.rite-overlay img').length, 0);
  assert.ok(text().includes('<img src=x onerror=alert(1)> is at the rite.'));
  handle.close();
  const none = openRiteScreen({ doc, view: make('seal', { atRite: [] }) });
  assert.equal(doc.querySelectorAll('.rite-member').length, 0);
  none.close();
});

test('the X comes before the title in the card, so the sibling rule that clears it applies', () => {
  const handle = open('seal');
  const card = doc.querySelector('.rite-card');
  assert.ok(card.querySelector('.rite-close ~ .rite-title'));
  handle.close();
  const noX = open('tide');
  assert.equal(doc.querySelector('.rite-card .rite-close ~ .rite-title'), null);
  noX.close();
});

test('X appears for seal, last bell and a wrong KO, and not when the tide stands or all are unmasked', () => {
  for (const [trigger, hasX] of [['all_revealed', false], ['tide', false], ['seal', true], ['last_bell', true], ['wrong_ko', true]]) {
    assert.equal(triggerHasX(trigger), hasX, trigger);
    const handle = open(trigger);
    assert.equal(!!doc.querySelector('.rite-close'), hasX, trigger);
    if (hasX) { doc.querySelector('.rite-close').click(); assert.equal(handle.isOpen(), false); assert.equal(doc.querySelector('.rite-overlay'), null); }
    else handle.close();
  }
});

test('Esc closes a screen with an X and is swallowed by one without', () => {
  const esc = () => doc.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  const withX = open('last_bell');
  esc();
  assert.equal(withX.isOpen(), false);
  const noX = open('tide');
  esc();
  assert.equal(noX.isOpen(), true);
  noX.close();
});

test('dropX takes the X and the Esc close from an open screen, which then closes only on its own paths', async () => {
  const esc = () => doc.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  const handle = open('wrong_ko', { onGoBelow: async () => ({ ok: true }) });
  assert.ok(doc.querySelector('.rite-close'));
  assert.equal(handle.hasX(), true);
  assert.equal(doc.querySelector('.rite-note').textContent, RITE_STRINGS.later, 'an X says how to come back');
  assert.equal(handle.dropX(), true);
  assert.equal(doc.querySelector('.rite-note').textContent, '', 'no X, nothing to come back to');
  assert.equal(doc.querySelector('.rite-close'), null, 'the X is gone');
  assert.equal(handle.hasX(), false);
  assert.equal(handle.dropX(), false, 'a second drop does nothing');
  esc();
  assert.ok(doc.querySelector('.rite-overlay'), 'Esc is swallowed');
  doc.querySelector('.rite-go').click();
  await tick(); await tick();
  assert.equal(doc.querySelector('.rite-overlay'), null, 'Go below still closes it');
  assert.equal(handle.dropX(), false, 'nothing to drop once closed');
});

test('only a screen with an X says how to reopen it, and a refusal says it again after the reason', async () => {
  for (const trigger of ['seal', 'last_bell', 'wrong_ko']) {
    const h = open(trigger, { onGoBelow: async () => ({ ok: false }) });
    const note = doc.querySelector('.rite-note');
    assert.equal(note.textContent, RITE_STRINGS.later, trigger);
    assert.match(note.textContent, /carry on later from your handler's messages/);
    assert.ok(note.classList.contains('rite-later'));
    doc.querySelector('.rite-go').click();
    await tick();
    assert.equal(note.textContent, `${RITE_STRINGS.notYet} ${RITE_STRINGS.later}`);
    assert.ok(!note.classList.contains('rite-later'));
    h.close();
  }
  const noX = open('tide');
  assert.equal(doc.querySelector('.rite-note').textContent, '');
  noX.close();
});

test('Go below posts once, closes on ok, and shows "Not yet." and re-enables on a refusal', async () => {
  let calls = 0;
  let answer = { ok: false };
  const handle = open('seal', { onGoBelow: async () => { calls++; return answer; } });
  doc.querySelector('.rite-go').click();
  await tick();
  assert.equal(calls, 1);
  assert.ok(doc.querySelector('.rite-note').textContent.startsWith(RITE_STRINGS.notYet));
  assert.equal(doc.querySelector('.rite-go').disabled, false);
  answer = { ok: true, trigger: 'seal' };
  doc.querySelector('.rite-go').click();
  await tick();
  assert.equal(calls, 2);
  assert.equal(handle.isOpen(), false);
});

test('Restart asks first with an X-only confirm, and runs only on a yes', async () => {
  const asked = [];
  let restarts = 0;
  let yes = false;
  const handle = open('tide', { confirm: async (msg, label, cancel, opts) => { asked.push([msg, label, cancel, opts]); return yes; }, onRestart: async () => { restarts++; } });
  doc.querySelector('.rite-restart').click();
  await tick();
  assert.equal(asked.length, 1);
  assert.equal(asked[0][0], 'Start the evening again? Everything you found tonight is lost, and the suspects change.');
  assert.equal(asked[0][3].closeX, true);
  assert.equal(restarts, 0);
  yes = true;
  doc.querySelector('.rite-restart').click();
  await tick();
  assert.equal(restarts, 1);
  handle.close();
});

test('Restart with no confirm wired never restarts (the confirm is the guard, not optional)', async () => {
  let restarts = 0;
  const handle = open('tide', { confirm: undefined, onRestart: async () => { restarts++; } });
  doc.querySelector('.rite-restart').click();
  await tick();
  assert.equal(restarts, 0);
  handle.close();
});

test('GO BELOW and RESTART are not side by side: Restart sits alone in its own row after the Go below row', () => {
  const handle = open('seal');
  const go = doc.querySelector('.rite-go');
  const restart = doc.querySelector('.rite-restart');
  assert.ok(go.parentElement.classList.contains('rite-buttons'));
  assert.ok(!go.parentElement.contains(restart), 'Restart must not share the Go below row');
  const row = restart.parentElement;
  assert.ok(row.classList.contains('rite-restart-row'));
  assert.equal(row.children.length, 1);
  assert.equal(row.previousElementSibling, go.parentElement, 'the restart row comes straight after the Go below row');
  handle.close();
});

test('the rite CSS keeps the pixel rules: 44px targets, a 2px rule between the rows, no radius', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../../public/break_escape/css/hud.css', import.meta.url), 'utf8');
  const rule = (sel) => {
    const m = css.match(new RegExp(`(^|\\n)${sel.replace('.', '\\.')}\\s*\\{([^}]*)\\}`));
    return m ? m[2] : '';
  };
  assert.match(rule('.rite-btn'), /min-height:\s*44px/);
  assert.match(rule('.rite-close'), /width:\s*44px/);
  assert.match(rule('.rite-close'), /height:\s*44px/);
  assert.match(rule('.rite-restart-row'), /border-top:\s*2px solid/);
  // The 44px X must not cover the right end of the tide bar: when an X is shown the title line clears it
  assert.match(css, /\.rite-card \.rite-close ~ \.rite-title\s*\{[^}]*padding-right:\s*48px/);
  const riteBlock = css.slice(css.indexOf('.rite-overlay'), css.indexOf('.rite-restart {'));
  assert.ok(!/border-radius/.test(riteBlock), 'no rounded corners on the rite screen');
});

test('a mission with no doom meter draws no tide bar, no tier and no "why" block, and the screen still opens', () => {
  const v = riteView({ trigger: 'tide', data: { ok: true, level: null, causes: [], drift: 0 }, tiers });
  assert.equal(v.level, null);
  const handle = openRiteScreen({ doc, view: v });
  assert.equal(doc.querySelector('.rite-bar'), null);
  assert.equal(doc.querySelector('.rite-why'), null);
  assert.ok(!text().includes(RITE_STRINGS.noCauses));
  assert.ok(doc.querySelector('.rite-sentence'));
  handle.close();
});

test('a meter that nothing has pushed still says so', () => {
  const handle = openRiteScreen({ doc, view: riteView({ trigger: 'tide', data: { ok: true, level: 0, max: 100, causes: [], drift: 0 }, tiers }) });
  assert.ok(text().includes(RITE_STRINGS.noCauses));
  handle.close();
});

test('an unreadable tide shows a neutral line, not "Nothing you did pushed it."', () => {
  const v = riteView({ trigger: 'tide', data: {}, tiers, unavailable: true });
  const handle = openRiteScreen({ doc, view: v });
  assert.ok(text().includes(RITE_STRINGS.unreadable));
  assert.ok(!text().includes(RITE_STRINGS.noCauses));
  handle.close();
});

test('Go below shows busy text while it waits, "No signal" on a network error and "Not yet." on a refusal', async () => {
  let release;
  const handle = open('seal', { onGoBelow: () => new Promise((r) => { release = r; }) });
  const goBtn = doc.querySelector('.rite-go');
  goBtn.click();
  await tick();
  assert.equal(doc.querySelector('.rite-note').textContent, RITE_STRINGS.going);
  assert.ok(goBtn.disabled);
  release({ ok: false, error: 'request' });
  await tick(); await tick();
  assert.ok(doc.querySelector('.rite-note').textContent.startsWith(RITE_STRINGS.offline));
  handle.close();
});

test('a failed restart shows its own line, not "No signal" or "Not yet."', async () => {
  const handle = open('seal', { confirm: async () => true, onRestart: async () => { throw new Error('new_session failed'); } });
  doc.querySelector('.rite-restart').click();
  await tick(); await tick(); await tick();
  assert.equal(doc.querySelector('.rite-note').textContent, RITE_STRINGS.restartFailed);
  handle.close();
});

test('the tier is named once, on the Below line, not in the tide row', () => {
  const handle = open('seal');
  assert.equal(doc.querySelectorAll('.rite-tier').length, 0);
  assert.equal((text().match(/ROUSED/g) || []).length, 1);
  handle.close();
});

// ---- the game pauses under the screen (plan 1.6), the way the game menu pauses it ----
const fakeScene = (paused = false) => {
  const calls = [];
  return { calls, scene: { isPaused: () => paused, pause: () => { paused = true; calls.push('pause'); }, resume: () => { paused = false; calls.push('resume'); } } };
};

test('the game pauses while the rite is up and resumes on close, once', () => {
  const hud = fakeScene();
  const keys = [];
  const shifts = [];
  const win = { playerHUD: { scene: hud }, pauseKeyboardInput: () => keys.push('pause'), resumeKeyboardInput: () => keys.push('resume'),
    scenarioTimerDispatcher: { shiftTimers: (ms) => shifts.push(ms) } };
  const handle = openRiteScreen({ doc, view: make('seal'), win });
  assert.deepEqual(hud.calls, ['pause']);
  assert.deepEqual(keys, ['pause']);
  handle.close();
  handle.close();
  assert.deepEqual(hud.calls, ['pause', 'resume']);
  assert.deepEqual(keys, ['pause', 'resume']);
  assert.equal(shifts.length, 1, 'the time spent paused is handed back to the timers once');
  assert.ok(shifts[0] >= 0);
});

test('Go below closing the screen resumes the game too', async () => {
  const hud = fakeScene();
  const win = { playerHUD: { scene: hud } };
  const handle = openRiteScreen({ doc, view: make('tide'), win, armMs: 0, onGoBelow: async () => ({ ok: true }) });
  doc.querySelector('.rite-go').click();
  await tick(); await tick();
  assert.equal(handle.isOpen(), false);
  assert.deepEqual(hud.calls, ['pause', 'resume']);
});

test('a game something else already paused is left paused', () => {
  const hud = fakeScene(true);
  const shifts = [];
  const win = { playerHUD: { scene: hud }, scenarioTimerDispatcher: { shiftTimers: (ms) => shifts.push(ms) } };
  const handle = openRiteScreen({ doc, view: make('seal'), win, armMs: 0 });
  handle.close();
  assert.deepEqual(hud.calls, []);
  assert.deepEqual(shifts, []);
});

test('window.riteScreenOpen is true while the screen is up and false after any close', async () => {
  const win = {};
  const a = openRiteScreen({ doc, view: make('seal'), win, armMs: 0 });
  assert.equal(win.riteScreenOpen, true);
  a.close();
  assert.equal(win.riteScreenOpen, false);
  const b = openRiteScreen({ doc, view: make('tide'), win, armMs: 0, onGoBelow: async () => ({ ok: true }) });
  assert.equal(win.riteScreenOpen, true);
  doc.querySelector('.rite-go').click();
  await tick(); await tick();
  assert.equal(b.isOpen(), false);
  assert.equal(win.riteScreenOpen, false, 'Go below closing clears it too');
});

test('an open game menu owns the keys: the rite neither pauses nor resumes them', () => {
  const keys = [];
  const win = { gameMenuOpen: true, pauseKeyboardInput: () => keys.push('pause'), resumeKeyboardInput: () => keys.push('resume') };
  const handle = openRiteScreen({ doc, view: make('seal'), win, armMs: 0 });
  handle.close();
  assert.deepEqual(keys, []);
});

test('a press in the first moment after the rite opens does nothing, and GO BELOW does not take the focus', async () => {
  let calls = 0;
  const handle = openRiteScreen({ doc, view: make('all_revealed'), onGoBelow: async () => { calls += 1; return { ok: true }; } });
  assert.notEqual(doc.activeElement, doc.querySelector('.rite-go'));
  doc.querySelector('.rite-go').click();
  await tick();
  assert.equal(calls, 0);
  assert.ok(doc.querySelector('.rite-overlay'));
  doc.querySelector('.rite-go').focus();
  doc.querySelector('.rite-go').click();
  assert.notEqual(doc.activeElement, doc.querySelector('.rite-go'), 'an early press hands the focus back to the card');
  handle.close();
});

test('a feet gauge shows the tide in feet, as the gauge reads it; any other display is unchanged', () => {
  const feet = { format: 'unit', unit: 'ft', scale: 0.05, decimals: 1 };
  const at = (display, level = 23) => riteView({ trigger: 'seal', data: { level, max: 100 }, tiers, display }).tideLine;
  assert.equal(at(feet), `Tide ${readout(feet, 23, 100)}`);
  assert.match(at(feet), /^Tide 1\.\d ft$/);
  assert.equal(at(feet, 99), 'Tide 4.9 ft', 'one short of the top never reads as the top');
  for (const d of [undefined, { format: 'value' }, { format: 'percent' }, { format: 'unit', unit: 'm', scale: 1 }]) assert.equal(at(d), 'Tide 23 of 100');
});

test("the Below line is the tier's own sentence from the case, and a neutral one without it", () => {
  const own = [{ at: 0, label: 'Low water', below: 'Below: the thing, asleep.' }, { at: 50, label: 'Waking' }];
  const line = (level) => riteView({ trigger: 'seal', data: { level, max: 100 }, tiers: own }).belowLine;
  assert.deepEqual([10, 50].map(line), ['Below: the thing, asleep.', 'Below: WAKING.']);
  assert.ok(!JSON.stringify(RITE_STRINGS).includes('Dagon'), 'no name in the shared strings');
});

test('a night the server says is lost reads as lost, and an ordinary one is unchanged', () => {
  const lostNight = riteView({ trigger: 'tide', data: { ...data, fed: true }, tiers: [{ at: 0, label: 'Stands', below: 'Below: it stands.' }], wronged: 3, helped: 1 });
  assert.equal(lostNight.belowLine, 'You are too late to stop the rite.');
  assert.equal(lostNight.because, 'Too late because: 3 innocents knocked out, 1 cultist helped');
  assert.equal(lostNight.sentence, 'Go below to see how it ends, or start the evening again.');
  // Lost fights raise the tide but never count towards the lost night, so they are not a reason for it
  const fedBecause = (o) => riteView({ trigger: 'all_revealed', data: { ...data, fed: true }, tiers, ...o }).because;
  assert.equal(fedBecause({ wronged: 3, lost: 2, helped: 1 }), 'Too late because: 3 innocents knocked out, 1 cultist helped');
  assert.equal(fedBecause({ lost: 1, helped: 4 }), 'Too late because: 4 cultists helped');
  assert.equal(fedBecause({ lost: 2 }), '', 'stale counts give no reason, never a wrong one');
  for (const fed of [undefined, false, 'true']) {
    const v = riteView({ trigger: 'tide', data: { ...data, fed }, tiers, wronged: 3 });
    assert.equal(v.belowLine, 'Below: ROUSED.');
    assert.equal(v.because, 'Harder because: 3 innocents knocked out');
    assert.equal(v.sentence, RITE_STRINGS.unmasked);
  }
});

test('a feet gauge puts the cause and drift lines in feet; a change that rounds to nothing is "a little"', () => {
  const feet = { format: 'unit', unit: 'ft', scale: 0.05, decimals: 1 };
  const causes = [{ amount: -16, reason: 'You helped', count: 2 }, { amount: 25, reason: 'Wrong one', count: 1 }, { amount: 0.5, reason: 'A nudge', count: 1 }];
  const at = (display) => riteView({ trigger: 'seal', data: { level: 23, max: 100, drift: 4, causes }, tiers, display });
  const ft = (n) => readout(feet, n, 100);
  assert.deepEqual(at(feet).causes.map((c) => c.line), [`-${ft(16)} (2 times) You helped`, `+${ft(25)} Wrong one`, 'a little higher: A nudge']);
  assert.equal(at(feet).driftLine, `+${ft(4)} ${RITE_STRINGS.drift}`);
  const plain = at(undefined);
  assert.deepEqual(plain.causes.map((c) => c.line), ['-16 (2 times) You helped', '+25 Wrong one', '+0.5 A nudge']);
  assert.equal(plain.driftLine, `+4 ${RITE_STRINGS.drift}`);
});

test('the starting amount is its own line, first in the why block, and only when the server sends one above 0', () => {
  const at = (d, extra = {}) => riteView({ trigger: 'seal', data: { level: 30, max: 100, drift: 0, causes: [], ...d }, tiers, ...extra });
  assert.equal(at({ start: 20 }).startLine, `+20 ${RITE_STRINGS.start}`);
  assert.equal(RITE_STRINGS.start, 'It started here.');
  for (const d of [{}, { start: 0 }, { start: null }, { start: -3 }]) assert.equal(at(d).startLine, '', JSON.stringify(d));
  const feet = { format: 'unit', unit: 'ft', scale: 0.05, decimals: 1 };
  assert.equal(at({ start: 20 }, { display: feet }).startLine, `+${readout(feet, 20, 100)} ${RITE_STRINGS.start}`);
  const lines = () => [...doc.querySelectorAll('.rite-why .rite-line, .rite-why .rite-cause')].map((e) => e.textContent);
  // nothing the player did: the start line stands above "Nothing you did pushed it."
  let handle = openRiteScreen({ doc, view: at({ start: 20 }) });
  assert.deepEqual(lines(), [`+20 ${RITE_STRINGS.start}`, RITE_STRINGS.noCauses]);
  handle.close();
  handle = openRiteScreen({ doc, view: at({ start: 20, causes: [{ amount: 10, reason: 'You rang the bell', count: 1 }] }) });
  assert.deepEqual(lines(), [`+20 ${RITE_STRINGS.start}`, '+10 You rang the bell']);
  handle.close();
});

test('a mission\'s early line shows under the title only when the `rite` mark forced the ending', () => {
  const strings = { early: 'The night ran out before you were ready.' };
  for (const trigger of ['seal', 'last_bell', 'wrong_ko', 'all_revealed']) assert.equal(make(trigger, { strings }).earlyLine, '', trigger);
  assert.equal(make('tide', { strings }).earlyLine, strings.early);
  assert.equal(make('tide').earlyLine, ''); // no wording, nothing changes
  let handle = openRiteScreen({ doc, view: make('tide', { strings }) }); // a reload on this screen comes back as 'tide'
  assert.equal(doc.querySelector('.rite-title').nextElementSibling.textContent, strings.early);
  assert.equal(doc.querySelector('.rite-title').nextElementSibling.className, 'rite-line rite-early');
  handle.close();
  handle = openRiteScreen({ doc, view: make('tide') });
  assert.equal(doc.querySelector('.rite-early'), null);
  handle.close();
});

test('the tide arriving on an open screen adds the early line once', () => {
  const strings = { early: 'The night ran out.' };
  const handle = openRiteScreen({ doc, view: make('seal', { strings }) });
  assert.equal(doc.querySelector('.rite-early'), null);
  handle.dropX();
  handle.dropX();
  assert.equal(doc.querySelectorAll('.rite-early').length, 1);
  assert.equal(doc.querySelector('.rite-title').nextElementSibling.textContent, strings.early);
  handle.close();
  const plain = openRiteScreen({ doc, view: make('seal') });
  plain.dropX();
  assert.equal(doc.querySelector('.rite-early'), null);
  plain.close();
});

test('GO BELOW and its note stay pinned at the foot of the card', () => {
  const handle = open('tide');
  const pinned = doc.querySelector('.rite-card > .rite-buttons');
  assert.ok(pinned.querySelector('.rite-go') && pinned.querySelector('.rite-note'));
  assert.equal(pinned.querySelector('.rite-restart'), null, 'Restart is not pinned beside it');
  handle.close();
  const css = readFileSync(new URL('../../public/break_escape/css/hud.css', import.meta.url), 'utf8');
  assert.match(css, /\.rite-buttons \{[^}]*position: sticky; bottom: -14px;[^}]*background: #14141f;/);
});

test('the "more below" cue shows only while lines are still under the pinned GO BELOW', () => {
  const handle = open('seal');
  const card = handle.el.querySelector('.rite-card');
  const cue = handle.el.querySelector('.rite-more');
  assert.equal(cue.hidden, true);
  let bottom = 340;
  handle.el.querySelector('.rite-here').getBoundingClientRect = () => ({ bottom });
  handle.el.querySelector('.rite-buttons').getBoundingClientRect = () => ({ top: 320 });
  card.dispatchEvent(new dom.window.Event('scroll'));
  assert.equal(cue.hidden, false);
  assert.match(cue.textContent, /more below/);
  bottom = 310;
  card.dispatchEvent(new dom.window.Event('scroll'));
  assert.equal(cue.hidden, true);
  handle.close();
});

test('the cue also shows while RESTART is still under the foot of the card (844x390 showed half of it)', () => {
  const handle = open('seal');
  const card = handle.el.querySelector('.rite-card');
  const cue = handle.el.querySelector('.rite-more');
  handle.el.querySelector('.rite-here').getBoundingClientRect = () => ({ bottom: 200 });
  handle.el.querySelector('.rite-buttons').getBoundingClientRect = () => ({ top: 300 });
  card.getBoundingClientRect = () => ({ bottom: 386 });
  Object.defineProperty(card, 'offsetHeight', { value: 382, configurable: true });
  Object.defineProperty(card, 'clientHeight', { value: 366, configurable: true });
  Object.defineProperty(card, 'clientTop', { value: 8, configurable: true });
  let restartBottom = 394;   // the card's foot border starts at 378
  handle.el.querySelector('.rite-restart-row').getBoundingClientRect = () => ({ bottom: restartBottom });
  card.dispatchEvent(new dom.window.Event('scroll'));
  assert.equal(cue.hidden, false);
  restartBottom = 377;
  card.dispatchEvent(new dom.window.Event('scroll'));
  assert.equal(cue.hidden, true);
  handle.close();
  const css = readFileSync(new URL('../../public/break_escape/css/hud.css', import.meta.url), 'utf8');
  assert.match(css, /max-height: 520px\) \{[^@]*\.rite-restart-row \{ margin-top: 6px; padding-top: 4px; \}/);
});

test('a lost night takes its reason from the server\'s lostBy counts, with or without tiers', () => {
  const because = (lostBy, extra = {}) => riteView({ trigger: 'seal', data: { level: 100, max: 100, fed: true, lostBy }, ...extra }).because;
  for (const extra of [{}, { tiers }, { tiers, wronged: 3, helped: 2 }]) {
    assert.equal(because({ wrong: 1, helped: 0 }, extra), 'Too late because: you knocked out 1 innocent person');
    assert.equal(because({ wrong: 3, helped: 0 }, extra), 'Too late because: you knocked out 3 innocent people');
    assert.equal(because({ wrong: 0, helped: 1 }, extra), 'Too late because: you helped 1 cultist');
    assert.equal(because({ wrong: 0, helped: 2 }, extra), 'Too late because: you helped 2 cultists');
    assert.equal(because({ wrong: 2, helped: 1 }, extra), 'Too late because: you knocked out 2 innocent people, you helped 1 cultist');
    assert.equal(because({ wrong: 0, helped: 0 }, extra), '');
  }
});

test('a lost night that says what the player did never also says "Nothing you did"', () => {
  const why = (data) => {
    const handle = openRiteScreen({ doc, view: riteView({ trigger: 'seal', data: { level: 20, max: 100, causes: [], ...data }, tiers }) });
    const lines = [...doc.querySelectorAll('.rite-why .rite-line, .rite-why .rite-cause')].map((e) => e.textContent);
    const shown = !!doc.querySelector('.rite-why');
    handle.close();
    return { lines, shown };
  };
  const start = `+20 ${RITE_STRINGS.start}`;
  const lost = { fed: true, lostBy: { wrong: 1, helped: 0 } };
  assert.deepEqual(why({ ...lost, start: 20 }).lines, [start]);
  assert.equal(why(lost).shown, false); // nothing left under the heading
  assert.deepEqual(why({ start: 20 }).lines, [start, RITE_STRINGS.noCauses]); // not lost: as before
  assert.deepEqual(why({ start: 20, fed: true, lostBy: { wrong: 0, helped: 0 } }).lines, [start, RITE_STRINGS.noCauses]);
  assert.deepEqual(why({ ...lost, causes: [{ amount: 10, reason: 'You rang the bell', count: 1 }] }).lines, ['+10 You rang the bell']);
});

test('a lost night with no lostBy reads as before', () => {
  const because = (extra) => riteView({ trigger: 'seal', data: { level: 100, max: 100, fed: true }, wronged: 1, ...extra }).because;
  assert.equal(because({ tiers }), 'Too late because: 1 innocent knocked out');
  assert.equal(because({}), '');
});
