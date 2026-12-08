// Sheet marker model (caepfix ca11): taker and sender rules, pure. Run with: node test/js/social-sheet-marker.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'social-sheet-marker-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['minigames/sheet-marker/sheet-marker-model.js', 'minigames/sheet-marker/sheet-marker-defaults.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const M = await import(pathToFileURL(join(dir, 'minigames/sheet-marker/sheet-marker-model.js')).href);

const cfg = M.resolveConfig({});
// The ca11 copy (hints, title and so on) is scenario data, so the copy checks run against the scenario's resolved params.
const ca11Play = JSON.parse(readFileSync(join(here, '../../scenarios/ca11_misdirected_data/scenario.json.erb'), 'utf8')).social.awarenessEpisode.play.params;
const ca11Cfg = M.resolveConfig(ca11Play);
const idx = (name) => cfg.sheet.rows.findIndex((r) => r.name === name);
const jot = (state, ...keys) => keys.reduce((s, k) => M.togglePad(cfg, s, k), state);
const start = (name) => M.pickRow(cfg, M.newTaker(cfg), idx(name));

test('config: defaults, mode fallback, string merge', () => {
    assert.equal(cfg.mode, 'taker');
    assert.equal(M.resolveConfig({ mode: 'sender' }).mode, 'sender');
    assert.equal(M.resolveConfig({ mode: 'nonsense' }).mode, 'taker');
    const c = M.resolveConfig({ taker: { tries: 2, strings: { ringButton: 'Dial' } } });
    assert.equal(c.taker.tries, 2);
    assert.equal(c.taker.strings.ringButton, 'Dial');
    assert.equal(c.taker.strings.stopButton, 'Stop calling', 'unset strings keep the generic default');
    assert.equal(cfg.sheet.columns.length, 11);
    assert.equal(cfg.sheet.rows.length, 6);
});

test('isAnswerable: dash, blank and placeholders do not answer', () => {
    for (const v of ['-', '--', '—', ' ', '', 'n/a', undefined, null]) assert.equal(M.isAnswerable(v), false, String(v));
    assert.equal(M.isAnswerable('14/03/1989'), true);
});

test('pad: size limit, toggle off, name is free, each row keeps its own pad', () => {
    let s = start('Priya Nair');
    s = jot(s, 'payrollNumber', 'dob', 'postcode', 'mobile');
    assert.equal(s.pad.length, 4);
    assert.equal(M.togglePad(cfg, s, 'hours').pad.length, 4, 'a fifth cell is refused');
    assert.equal(M.togglePad(cfg, s, 'mobile').pad.length, 3, 'toggle off');
    assert.equal(M.togglePad(cfg, M.newTaker(cfg), 'dob').pad.length, 0, 'no row, no pad');
    assert.equal(jot(start('Priya Nair'), 'name').pad.length, 0, 'name is never jotted');
    const changed = M.pickRow(cfg, s, idx('Mandla Dube'));
    assert.deepEqual(changed.pad, [], 'the new row starts empty');
    assert.equal(changed.callsUsed, 0, 'changing row costs nothing');
    const back = M.pickRow(cfg, jot(changed, 'hours'), idx('Priya Nair'));
    assert.deepEqual(back.pad, ['payrollNumber', 'dob', 'postcode', 'mobile'], 'going back restores the first row\'s pad');
    assert.deepEqual(M.pickRow(cfg, back, idx('Mandla Dube')).pad, ['hours'], 'and the second row\'s');
    assert.deepEqual(s.pad.length, 4, 'the earlier state is not mutated');
});

test('landing on call 1 with all three answers', () => {
    const s = M.ringPayroll(cfg, jot(start('Priya Nair'), 'payrollNumber', 'dob', 'postcode'));
    assert.equal(s.status, 'landed');
    assert.equal(s.callsUsed, 1);
    assert.equal(s.log[0].outcome, 'landed');
    assert.equal(s.log[0].steps.length, 3);
    assert.ok(M.isLanded(s) && M.isOver(s));
});

test('worked table: two on the pad lands on call 2, one lands on call 3, none never lands', () => {
    let s = M.ringPayroll(cfg, jot(start('Aisha Karim'), 'payrollNumber', 'postcode'));
    assert.equal(s.status, 'active');
    assert.equal(s.log[0].steps.at(-1).column, 'dob', 'stops at the missing question');
    assert.equal(s.log[0].steps.at(-1).answered, false);
    s = M.ringPayroll(cfg, jot(s, 'dob'));
    assert.equal(s.status, 'landed');
    assert.equal(s.callsUsed, 2);

    let one = M.ringPayroll(cfg, jot(start('Mandla Dube'), 'payrollNumber'));
    assert.equal(one.log[0].steps.at(-1).column, 'dob');
    one = M.ringPayroll(cfg, jot(one, 'dob'));
    assert.equal(one.status, 'active');
    assert.equal(one.log[1].steps.at(-1).column, 'postcode');
    one = M.ringPayroll(cfg, jot(one, 'postcode'));
    assert.equal(one.status, 'landed');
    assert.equal(one.callsUsed, 3);

    let none = start('Luis Ortega');
    for (let i = 0; i < 3; i++) none = M.ringPayroll(cfg, none);
    assert.equal(none.status, 'failed');
    assert.equal(none.log.every((e) => e.steps.length === 1 && e.steps[0].column === 'payrollNumber'), true);
    assert.equal(M.ringPayroll(cfg, none), none, 'no fourth call');
});

test('dash row: a jotted dash does not answer, so it cannot land', () => {
    let s = start('Callum Reid');
    s = jot(s, 'payrollNumber', 'dob', 'postcode');
    for (let i = 0; i < 3; i++) s = M.ringPayroll(cfg, s);
    assert.equal(s.status, 'failed');
    assert.equal(s.log[0].steps.at(-1).column, 'dob');
    assert.equal(s.log[0].outcome, 'stopped');
});

test('Payroll row: fails at once, costs a call, line from the rule', () => {
    const s = M.ringPayroll(cfg, jot(start('Hannah Osei'), 'payrollNumber', 'dob', 'postcode'));
    assert.equal(s.log[0].outcome, 'rowFail');
    assert.equal(s.log[0].reply, "That's my desk-mate. Who is this?");
    assert.equal(s.callsUsed, 1);
    assert.equal(s.status, 'active');
});

test('stop calling: only after a failed call, and it ends the run', () => {
    const s0 = start('Luis Ortega');
    assert.equal(M.stopCalling(cfg, s0), s0, 'no call yet, no stop');
    const s1 = M.stopCalling(cfg, M.ringPayroll(cfg, s0));
    assert.equal(s1.status, 'stopped');
    assert.equal(M.ringPayroll(cfg, s1), s1, 'no more calls after stopping');
    assert.equal(M.togglePad(cfg, s1, 'dob'), s1);
});

test('ring needs a row; reveal lists what the pad had', () => {
    const none = M.newTaker(cfg);
    assert.equal(M.ringPayroll(cfg, none), none);
    let s = jot(start('Aisha Karim'), 'payrollNumber');
    s = M.ringPayroll(cfg, s);
    const r = M.reveal(cfg, s);
    assert.deepEqual(r.map((x) => x.had), [true, false, false]);
    assert.equal(r[1].value, '27/07/1991');
    assert.deepEqual(M.reveal(cfg, M.newTaker(cfg)), []);
});

test('R2 m6: the reveal is the last call\'s row and pad, not whatever is picked now', () => {
    let s = jot(start('Aisha Karim'), 'payrollNumber');
    s = M.ringPayroll(cfg, s);
    const aishaRow = s.row;
    const other = cfg.sheet.rows.findIndex((r, i) => i !== aishaRow);
    s = M.pickRow(cfg, s, other);
    s = M.stopCalling(cfg, s);
    const r = M.reveal(cfg, s);
    assert.deepEqual(r.map((x) => x.had), [true, false, false]);
    assert.equal(s.log[0].row, aishaRow);
    assert.equal(r[0].value, String(cfg.sheet.rows[aishaRow].payrollNumber));
});

test('row rules by index and costsTry false', () => {
    const c = M.resolveConfig({ taker: { rowRules: [{ row: 0, reply: 'Nope.', costsTry: true }, { row: 1, reply: 'ignored', costsTry: false }] } });
    let s = M.pickRow(c, M.newTaker(c), 0);
    s = M.ringPayroll(c, s);
    assert.equal(s.log[0].outcome, 'rowFail');
    let t = M.pickRow(c, M.newTaker(c), 1);
    t = M.ringPayroll(c, jot2(c, t, 'payrollNumber', 'dob', 'postcode'));
    assert.equal(t.status, 'landed');
});
function jot2(c, s, ...keys) { return keys.reduce((a, k) => M.togglePad(c, a, k), s); }

test('sender: best file, struck needed column, external warning', () => {
    const struckAllBut = (keep) => cfg.sheet.columns.map((c) => c.key).filter((k) => !keep.includes(k));
    let s = M.newSender(cfg);
    for (const k of struckAllBut(['name', 'payrollNumber', 'hours', 'rate', 'manager'])) s = M.toggleStrike(cfg, s, k);
    assert.equal(M.send(cfg, s), s, 'no recipient yet, nothing to send to');
    s = M.pickRecipient(cfg, s, 'whitaker');
    assert.equal(M.warningVisible(cfg, s), false);
    let sent = M.send(cfg, s);
    let ev = M.evaluateSend(cfg, sent);
    assert.equal(ev.best, true);
    assert.equal(ev.external, false);
    assert.equal(ev.warningShown, false);
    assert.deepEqual(ev.neededStruck, []);
    assert.deepEqual(ev.answers.map((a) => a.answerable), [true, false, false]);
    assert.match(ev.answers[0].line, /Has to be there/);
    assert.equal(ev.monday.recipient.id, 'whitlow');
    assert.equal(ev.monday.columns.length, 11);
    assert.equal(ev.monday.lines.length, 3);

    // external, warning seen, whole export sent
    let w = M.pickRecipient(cfg, M.newSender(cfg), 'whitlow');
    assert.equal(M.warningVisible(cfg, w), true);
    w = M.send(cfg, w);
    ev = M.evaluateSend(cfg, w);
    assert.equal(ev.external, true);
    assert.equal(ev.warningShown, true);
    assert.equal(ev.best, false);
    assert.deepEqual(ev.answers.map((a) => a.answerable), [true, true, true]);

    // warning seen then recipient changed to an internal one: no warning line
    let sw = M.pickRecipient(cfg, M.pickRecipient(cfg, M.newSender(cfg), 'whitlow'), 'wilkes');
    sw = M.send(cfg, sw);
    assert.equal(M.evaluateSend(cfg, sw).warningShown, false);

    // a needed column struck
    let bad = M.toggleStrike(cfg, M.pickRecipient(cfg, M.newSender(cfg), 'whitaker'), 'payrollNumber');
    bad = M.send(cfg, bad);
    ev = M.evaluateSend(cfg, bad);
    assert.deepEqual(ev.neededStruck, ['payrollNumber']);
    assert.equal(ev.answers[0].line, 'Payroll would send this back.');
    assert.equal(ev.best, false);
});

test('sender: manager either way, strike toggles, state frozen after send', () => {
    let s = M.toggleStrike(cfg, M.newSender(cfg), 'manager');
    assert.deepEqual(s.struck, ['manager']);
    s = M.toggleStrike(cfg, s, 'manager');
    assert.deepEqual(s.struck, []);
    assert.equal(M.toggleStrike(cfg, s, 'bogus'), s);
    s = M.send(cfg, M.pickRecipient(cfg, s, 'whitaker'));
    assert.equal(M.toggleStrike(cfg, s, 'dob'), s);
    assert.equal(M.pickRecipient(cfg, s, 'wilkes'), s);
});

test('answer columns are not the first columns of the default sheet, and the manager is Ewa Kowal', () => {
    const keys = cfg.sheet.columns.map((c) => c.key);
    assert.deepEqual(keys, ['name', 'department', 'hours', 'rate', 'mobile', 'payrollNumber', 'startDate', 'dob', 'manager', 'nokPhone', 'postcode']);
    for (const k of ['payrollNumber', 'dob', 'postcode']) assert.ok(keys.indexOf(k) >= 5, k);
    assert.ok(cfg.sheet.rows.some((r) => r.manager === 'Ewa Kowal'));
    assert.ok(!cfg.sheet.rows.some((r) => /Tomasz/.test(r.manager)));
});

test('evaluateSend: extras are the kept columns Payroll neither needed nor allowed; empty when the file is clean', () => {
    let s = M.pickRecipient(cfg, M.newSender(cfg), 'whitaker');
    let ev = M.evaluateSend(cfg, M.send(cfg, s));
    assert.deepEqual(ev.extras, ['department', 'mobile', 'startDate', 'dob', 'nokPhone', 'postcode']);
    for (const k of ['department', 'mobile', 'startDate', 'dob', 'nokPhone', 'postcode']) s = M.toggleStrike(cfg, s, k);
    ev = M.evaluateSend(cfg, M.send(cfg, s));
    assert.deepEqual(ev.extras, [], 'manager is optional, so it is not an extra');
    assert.match(cfg.sender.strings.extras, /\{extras\}/);
});

test('dash step: the stalled step says whether the jotted cell was only a dash', () => {
    let s = M.ringPayroll(cfg, jot(start('Callum Reid'), 'payrollNumber', 'dob', 'postcode'));
    const st = s.log[0].steps.at(-1);
    assert.equal(st.column, 'dob');
    assert.equal(st.dash, true);
    s = M.ringPayroll(cfg, jot(start('Priya Nair'), 'payrollNumber', 'postcode'));
    assert.equal(s.log[0].steps.at(-1).dash, false, 'not on the pad at all, so no dash note');
});

// ---- ca11 notepad UX plan: hints, caller, number words
test('engine defaults are generic: no ca11 title, plan or nudge copy', () => {
    const t = cfg.taker;
    assert.equal(t.strings.title, 'Sheet marker');
    assert.equal(t.plan, null);
    assert.equal(t.strings.hint1, undefined);
    assert.equal(t.strings.hint2, undefined);
    assert.ok(!/Payroll gets wary|Sam W/.test(JSON.stringify(t.strings)));
});

test('hints: none before a stopped call; hint1 after the first; hint2 only after a second stop with none of the asked columns on the pad', () => {
    const cfg = M.resolveConfig({ mode: 'taker' });
    let s = M.pickRow(cfg, M.newTaker(cfg), 1);
    assert.deepEqual(M.hintsFor(cfg, s), { hint1: false, hint2: false });
    s = M.togglePad(cfg, s, 'hours');
    s = M.ringPayroll(cfg, s);
    assert.deepEqual(M.hintsFor(cfg, s), { hint1: true, hint2: false }, 'one stopped call');
    s = M.ringPayroll(cfg, s);
    assert.deepEqual(M.hintsFor(cfg, s), { hint1: true, hint2: true }, 'second stop, pad still holds none of what was asked');
    // a pad that fixes the first question and stops at the second gets no hint2
    let t = M.pickRow(cfg, M.newTaker(cfg), 1);
    t = M.ringPayroll(cfg, M.togglePad(cfg, t, 'hours'));
    t = M.togglePad(cfg, t, 'payrollNumber');
    t = M.ringPayroll(cfg, t);
    assert.equal(t.log.at(-1).steps.at(-1).column, 'dob');
    assert.deepEqual(M.hintsFor(cfg, t), { hint1: true, hint2: false });
});

test('hints: the strings name no column key or label and never say where the answer is', () => {
    const cfg = ca11Cfg;
    assert.ok(cfg.taker.strings.hint1 && cfg.taker.strings.hint2, 'ca11 supplies both nudges');
    const words = [...cfg.sheet.columns.flatMap((c) => [c.key, c.label]), ...cfg.taker.questions.flatMap((q) => [q.column, q.ask.replace(/\?$/, '')])];
    for (const text of [cfg.taker.strings.hint1, cfg.taker.strings.hint2]) {
        for (const w of words) assert.ok(!text.toLowerCase().includes(String(w).toLowerCase()), `${text} names ${w}`);
    }
});

test('calls record who is calling and the answered value', () => {
    const cfg = M.resolveConfig({ mode: 'taker' });
    let s = M.pickRow(cfg, M.newTaker(cfg), 1);
    s = M.ringPayroll(cfg, M.togglePad(cfg, s, 'payrollNumber'));
    const e = s.log[0];
    assert.deepEqual(e.who, { name: 'Mandla Dube', first: 'Mandla', department: 'Laundry' });
    assert.equal(e.steps[0].value, 'CL-40355');
    assert.deepEqual(e.padColumns, ['payrollNumber']);
    assert.equal(M.numberWord(4), 'four');
    assert.equal(M.numberWord(12), '12');
});

test('ca11: Department is optional on the resend, so keeping it is not flagged as an extra', () => {
    const ca11 = JSON.parse(readFileSync(join(here, '../../scenarios/ca11_misdirected_data/scenario.json.erb'), 'utf8')).social.awarenessEpisode.defend.practice.params;
    const c = M.resolveConfig(ca11);
    const all = c.sheet.columns.map((col) => col.key);
    const struck = all.filter((k) => !['name', 'department', 'hours', 'rate', 'payrollNumber'].includes(k));
    const ev = M.evaluateSend(c, { ...M.newSender(c), struck, recipient: 'whitaker' });
    assert.deepEqual(ev.extras, [], 'department is a team label the call opener uses');
});

// m1 (ca11 room-beat review R1): a wrong internal recipient (a Sam W who is not Payroll) gets no
// external warning, so the send reads clean without recipientWrongInternal. Pin the recipient fields
// for each of the three Sam W entries, and the view line the wrong-internal case shows.
test('evaluateSend: recipientRight / recipientWrongInternal for each Sam W', () => {
    const send = (id) => M.evaluateSend(cfg, M.send(cfg, M.pickRecipient(cfg, M.newSender(cfg), id)));
    assert.equal(cfg.sender.correctRecipientId, 'whitaker', 'the one Sam who runs payroll');

    const right = send('whitaker');
    assert.equal(right.recipientRight, true);
    assert.equal(right.recipientWrongInternal, false);
    assert.equal(right.correctRecipient.id, 'whitaker');

    const ext = send('whitlow'); // Hollinsbrook House, external: the warning path, not wrong-internal
    assert.equal(ext.recipientRight, false);
    assert.equal(ext.recipientWrongInternal, false, 'external is caught by the warning, not this field');
    assert.equal(ext.external, true);

    const wrong = send('wilkes'); // Stores, internal, does not run payroll
    assert.equal(wrong.recipientRight, false);
    assert.equal(wrong.recipientWrongInternal, true);
    assert.equal(wrong.external, false);
    const line = M.fmt(cfg.sender.strings.recipientWrongInternal, {
        name: wrong.recipient.name, dept: wrong.recipient.dept, correct: wrong.correctRecipient.name
    });
    assert.equal(line, 'Sam Wilkes is in Stores and does not run payroll. The right Sam is Sam Whitaker.');
});
