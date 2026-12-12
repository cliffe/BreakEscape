// Takeover clock model (ca08): the rules of the hour, the anchor and the three replays, checked over every run.
// Run with: node test/js/takeover-clock-model.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const M = await import(pathToFileURL(join(here, '../../public/break_escape/js/minigames/takeover-clock/takeover-clock-model.js')).href);

const run = (ids) => ids.reduce((s, id) => M.pick(s, id), M.createHour());
const hm = (h, m) => h * 60 + m;
const runs = M.enumerate();
const complete = runs.filter((r) => !r.taken.some((e) => e.status === 'cutoff'));

// ── the figures ────────────────────────────────────────────────────────────────────────────

test('enumeration: 545 pick sequences, 442 with no cut-off pick, 230 ran the length and 212 were cut short', () => {
    assert.equal(runs.length, 545);
    assert.equal(complete.length, 442);
    assert.equal(runs.filter(M.ranLength).length, 230);
    assert.equal(complete.filter(M.ranLength).length, 230);
    assert.equal(complete.filter((r) => !M.ranLength(r)).length, 212);
});

test('enumeration: in 132 runs she never rings; in 98 the contact send is last, lands at 15:52 and she rings as the hour ends', () => {
    const never = complete.filter((r) => r.ring === null);
    assert.equal(never.length, 132);
    const late = complete.filter((r) => M.ranLength(r) && r.ring === M.END);
    assert.equal(late.length, 98);
    for (const r of late) assert.equal(r.taken[r.taken.length - 1].id, 'send');
});

test('enumeration: 52 runs anchor at 15:52, 70 never fill a pip, 191 show the same actions in all three replays', () => {
    assert.equal(runs.filter((r) => M.anchorOf(r) === M.END).length, 52);
    assert.equal(complete.filter((r) => M.anchorOf(r) === M.END).length, 52);
    assert.equal(complete.filter((r) => r.anchor === null).length, 70);
    const same = complete.filter((r) => {
        const a = M.MODES.map((m) => M.replay(r, m).tally.actions.join());
        return a[0] === a[1] && a[1] === a[2];
    });
    assert.equal(same.length, 191);
});

test('enumeration: the stranger gets back in through the phone in 189 of the 442 runs under Password only', () => {
    assert.equal(complete.filter((r) => M.replay(r, 'password').events.some((e) => e.type === 'back')).length, 189);
});

test('guarantees: only telling IT brings in the desk; password only and let it go never ring it', () => {
    for (const r of runs) {
        for (const mode of ['password', 'let']) {
            const x = M.replay(r, mode);
            assert.equal(x.desk, false, `${mode} should never involve the desk`);
            assert.equal(x.tally.searching, false, `${mode} should never be searching`);
            assert.equal(x.tally.deskKnew, null, `${mode} should never let the desk know`);
            assert.ok(!x.events.some((e) => e.type === 'ring'), `${mode} should never ring`);
            assert.ok(!x.events.some((e) => e.type === 'signout' && e.by === 'desk'), `${mode} should have no desk sign-out`);
        }
    }
});

test('enumeration: no full run holds seven actions, and the contact send is never anywhere but last', () => {
    for (const r of runs) {
        const done = r.taken.filter((e) => e.status === 'done');
        assert.ok(done.length <= 6);
        const i = done.findIndex((e) => e.id === 'send');
        if (i >= 0 && done.length === 6) assert.equal(i, 5);
    }
});

test('guarantees: telling IT is never worse than the other two on any item, and no two replays tie', () => {
    let worse = 0;
    let ties = 0;
    for (const r of runs) {
        const t = M.replay(r, 'tell').tally;
        const p = M.replay(r, 'password').tally;
        const l = M.replay(r, 'let').tally;
        if (!M.noWorse(t, p) || !M.noWorse(t, l)) worse++;
        if (M.sameTally(t, p) || M.sameTally(t, l) || M.sameTally(p, l)) ties++;
    }
    assert.equal(worse, 0);
    assert.equal(ties, 0);
});

test('guarantees: the replay Hana did is the kept run (rang at the anchor: tell; otherwise let it go)', () => {
    for (const r of runs) {
        const kept = r.taken.map((e) => ({ id: e.id, start: e.start, status: e.status }));
        const mode = r.ring !== null && r.ring === M.anchorOf(r) ? 'tell' : 'let';
        const got = M.replay(r, mode).entries.filter((e) => !e.again).map((e) => ({ id: e.id, start: e.start, status: e.status }));
        assert.deepEqual(got, kept);
    }
});

test('guarantees: changing the password and telling nobody leaves a named thing behind whenever the stranger did more than read', () => {
    for (const r of complete) {
        const p = M.replay(r, 'password');
        if (p.desk) continue;
        assert.equal(p.tally.searching, false);
        const beyond = p.tally.actions.filter((a) => a !== 'read');
        if (beyond.length > 0) assert.ok(p.tally.left.length > 0, p.tally.actions.join());
    }
});

// ── the rules of the hour ──────────────────────────────────────────────────────────────────

test('rule 1: the hour is 14:52 to 15:52; an action needs its unlock, is taken once and must finish by 15:52', () => {
    const s = M.createHour();
    assert.equal(s.t, hm(14, 52));
    assert.deepEqual(M.offered(s), ['read', 'rule', 'reset', 'phone', 'send']);
    assert.deepEqual(M.offered(M.pick(s, 'read')).sort(), ['copy', 'phone', 'reply', 'reset', 'rule', 'send']);
    assert.equal(M.pick(s, 'reply'), s, 'a locked action returns the state unchanged');
    const once = M.pick(s, 'read');
    assert.equal(M.pick(once, 'read'), once);
    const late = run(['read', 'copy', 'rule']);
    assert.equal(late.t, hm(15, 22));
    assert.ok(!M.offered(run(['read', 'copy', 'reset', 'phone'])).includes('send') || M.offered(run(['read', 'copy', 'reset', 'phone'])).length === 0);
});

test('rule 2: a sign lands the minute its action finishes', () => {
    const s = run(['read', 'rule', 'reply', 'reset', 'phone']);
    assert.deepEqual(s.signs.map((x) => [x.id, x.landed]), [['reply', hm(15, 12)], ['reset', hm(15, 22)], ['phone', hm(15, 32)]]);
});

test('rule 3: the rule hides email signs that land after it, never the colleague, and never earlier mail', () => {
    const s = run(['read', 'rule', 'reply', 'reset', 'phone', 'send']);
    assert.ok(s.signs.filter((x) => x.kind === 'email').every((x) => x.hidden));
    assert.equal(s.signs.find((x) => x.kind === 'person').hidden, false);
    const before = run(['read', 'reply', 'rule']);
    assert.equal(before.signs[0].hidden, false, 'the reply landed before the rule');
});

test('rule 4: she sees nothing until 15:20, then everything unhidden that has landed', () => {
    const quiet = run(['read', 'reply', 'reset']);
    assert.equal(quiet.pips, 0);
    assert.equal(quiet.anchor, null);
    const back = M.pick(quiet, 'phone');
    assert.equal(back.pips, 2);
    assert.equal(back.anchor, hm(15, 20));
    assert.equal(M.anchorOf(quiet), hm(15, 20), 'no pip: the anchor is 15:20');
});

test('rule 4: a colleague who comes over while she is in the meeting catches her at 15:20', () => {
    const s = run(['send', 'read', 'rule', 'reply']);
    assert.equal(s.signs.find((x) => x.kind === 'person').seenAt, hm(15, 20));
    assert.equal(s.pips, 2);
    assert.equal(s.ring, hm(15, 20));
});

test('rule 5: one email sign fills one pip and she lets it go; a colleague fills both', () => {
    const one = run(['read', 'reply', 'rule', 'reset', 'phone']);
    // reply (15:02, hidden: no, the rule came later), reset 15:22 hidden by the rule
    assert.ok(one.pips <= 1);
    const colleague = run(['read', 'rule', 'reply', 'reset', 'phone', 'send']);
    assert.equal(colleague.pips, 2);
});

test('rule 6: the second pip rings the desk that minute; sign-out is five minutes later; a running action is cut off', () => {
    const s = run(['read', 'reply', 'reset', 'phone']);
    assert.equal(s.ring, hm(15, 20));
    assert.equal(s.signOut, hm(15, 25));
    const cut = s.taken.find((e) => e.id === 'phone');
    assert.equal(cut.status, 'cutoff');
    assert.equal(cut.cutAt, hm(15, 25));
    assert.ok(s.ended);
    assert.deepEqual(M.offered(s), []);
    assert.equal(M.summarise(s).minutes, 33);
    assert.equal(M.summarise(s).ranLength, false);
    assert.equal(M.summarise(s).rangAt, hm(15, 20));
});

test('rule 6: after she rings, every action that stands finished by the sign-out minute', () => {
    for (const r of runs.filter((q) => q.ring !== null)) {
        for (const e of r.taken.filter((t) => t.status === 'done')) {
            assert.ok(e.end <= r.signOut || e.end <= r.ring, `${e.id} ends ${e.end}, sign-out ${r.signOut}`);
        }
    }
});

test('rule 7: the hour ran its length when there was no sign-out before 15:52', () => {
    assert.equal(M.ranLength(run(['read', 'rule', 'reply', 'reset', 'phone'])), true);
    assert.equal(M.ranLength(run(['read', 'rule', 'reply', 'reset', 'phone', 'send'])), false);
    assert.equal(M.summarise(run(['read', 'rule', 'reply', 'reset', 'phone'])).minutes, 60);
});

test('every action ends on a five-minute mark from 14:52, so nothing lands at 15:20', () => {
    for (const r of runs) for (const e of r.taken) {
        assert.equal((e.start - M.START) % 5, 0);
        assert.equal((e.end - M.START) % 5, 0);
    }
    for (const r of runs) for (const x of r.signs) assert.notEqual(x.landed, M.BACK);
});

test('every run reaches an end, and the model never changes the state it was given', () => {
    const s = M.createHour();
    const frozen = JSON.stringify(s);
    M.pick(s, 'read');
    assert.equal(JSON.stringify(s), frozen);
    for (const r of runs) assert.ok(r.ended || M.offered(r).length === 0);
});

// ── the replay ─────────────────────────────────────────────────────────────────────────────

test('replay: tell rings at the anchor; sign-out five minutes later; later picks are struck', () => {
    const r = M.replay(run(['read', 'rule', 'reply', 'reset', 'phone', 'send']), 'tell');
    assert.equal(r.anchor, hm(15, 42));
    assert.ok(r.events.some((e) => e.type === 'ring' && e.at === r.anchor));
    assert.ok(r.events.some((e) => e.type === 'signout' && e.at === r.anchor + 5));
    assert.equal(r.desk, true);
    assert.equal(r.tally.left.length, 0, 'the desk clears what was left');
});

test('replay: let it go runs the whole hour, the desk never knows, and it ends on still signed in', () => {
    const kept = run(['read', 'reply', 'reset', 'phone']);
    const r = M.replay(kept, 'let');
    const phone = r.entries.find((e) => e.id === 'phone');
    assert.equal(phone.status, 'done', 'a pick cut off by the call now finishes');
    assert.ok(r.events.some((e) => e.type === 'still' && e.at === M.END));
    assert.ok(!r.events.some((e) => e.type === 'ring'));
    assert.equal(r.desk, false);
    assert.equal(r.tally.deskKnew, null);
});

test('replay: password only drops the session at anchor plus five; with the phone added she is back ten minutes later', () => {
    const kept = run(['read', 'rule', 'phone', 'reply', 'reset', 'copy']);
    const r = M.replay(kept, 'password');
    const drop = r.events.find((e) => e.type === 'drop');
    assert.equal(drop.at, r.anchor + 5);
    const hasPhone = r.entries.some((e) => e.id === 'phone' && e.status === 'done');
    if (hasPhone) assert.equal(r.events.find((e) => e.type === 'back').at, drop.at + M.COME_BACK_DELAY);
});

test('replay: an anchor at 15:52 runs past the hour; let it go ends on still signed in', () => {
    const r = [...runs].find((x) => M.anchorOf(x) === M.END);
    const tell = M.replay(r, 'tell');
    assert.equal(tell.events.find((e) => e.type === 'signout').at, M.END + 5);
    const letGo = M.replay(r, 'let');
    assert.ok(letGo.events.some((e) => e.type === 'still'));
    assert.equal(M.replay(r, 'password').events.find((e) => e.type === 'drop').at, M.END + 5);
});

test('replay: no pip anchors at 15:20 and the tally is scored over the seven actions and six things left', () => {
    const r = M.replay(run(['read', 'reply', 'reset']), 'let');
    assert.equal(r.anchor, hm(15, 20));
    assert.equal(r.tally.left.length, 2);
    assert.equal(M.LEFT_BEHIND.length, 6);
    assert.equal(M.ACTIONS.length, 7);
});

test('clockText pads minutes', () => {
    assert.equal(M.clockText(hm(14, 52)), '14:52');
    assert.equal(M.clockText(hm(15, 5)), '15:05');
});
