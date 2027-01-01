/**
 * Mythos at a person: the planner (systems/mythos-mail-plan.js) against an exhaustive search over small
 * made-up people, both judged by the real phish-rules evaluateMessage.
 * Run: node test/js/mythos-mail-plan.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateMessage } from '../../public/break_escape/js/systems/phish-rules.js';
import { STEPS, comboKey, verdictOf, createMailPlan, planRun } from '../../public/break_escape/js/systems/mythos-mail-plan.js';

// ── a made-up world ──────────────────────────────────────────────────────────

const PEOPLE = [
    { id: 'ash', address: 'ash@corp.test' },
    { id: 'bo', address: 'bo@corp.test' },
    { id: 'cy', address: 'cy@other.test' }
];
const ACCOUNTS = [
    { id: 'free', address: 'anon@freemail.test', person: null, spoofsFrom: false },
    { id: 'insider', address: 'bo@corp.test', person: 'bo', spoofsFrom: false },
    { id: 'relay', address: 'x@relay.test', person: null, spoofsFrom: true },
    { id: 'near', address: 'y@corp.test', person: null, spoofsFrom: true }
];
const TEMPLATES = {
    from: { slots: [{ id: 'name' }, { id: 'address' }] },
    hello: { slots: [{ id: 'who' }] },
    dear: { slots: [{ id: 'who' }] },
    invoice: { slots: [{ id: 'topic' }], urgency: 'low' },
    audit: { slots: [{ id: 'topic' }], urgency: 'high', flags: ['borrowed_authority'] },
    party: { slots: [{ id: 'extra' }], urgency: 'medium' },
    // the ask shares `topic` with the pretexts, and `who` with the greetings
    reply: { slots: [], urgency: 'low' },
    confirm: { slots: [{ id: 'topic' }], urgency: 'low' },
    sign: { slots: [{ id: 'who' }], urgency: 'medium' },
    run: { slots: [], urgency: 'high', needsAttachment: 'executable' },
    open: { slots: [], urgency: 'low', needsAttachment: 'document' }
};
const KIT = [
    { id: 'doc', kind: 'document' },
    { id: 'exe', kind: 'executable' },
    { id: 'pic', kind: 'image' }
];
const CTX = { accounts: ACCOUNTS, people: PEOPLE, templates: TEMPLATES, payloadKit: KIT };

const sender = (account, name = null, address = null) => (name === null
    ? { key: account, account }
    : { key: `${account}:${name}:${address}`, account, slots: { name: `${name}_short`, address: `${address}_address` }, from: true });
const greeting = (template, who) => ({ key: `${template}:${who}`, template, slots: { who } });
const pretext = (template, slot, value, subject) =>
    ({ key: `${template}:${value}:${subject}`, template, slots: { [slot]: value }, subject });
const ask = (template, { slots = {}, attachment = null } = {}) =>
    ({ key: `${template}:${attachment}:${slots.topic || slots.who || ''}`, template, slots, attachment });

function messageOf(parts) {
    const { sender: s, greeting: g, pretext: p, ask: a } = parts;
    const templates = {};
    if (s.from) templates.from = 'from';
    if (g.template) templates.greeting = g.template;
    if (p.template) templates.pretext = p.template;
    if (a.template) templates.ask = a.template;
    return {
        targetId: 't',
        fromAccount: s.account,
        headerFrom: s.from ? { name: s.slots.name, address: s.slots.address } : { account: true },
        templates,
        slots: { ...s.slots, ...g.slots, ...p.slots, ...a.slots },
        subject: p.subject || null,
        attachment: a.attachment || null
    };
}
const judgeFor = (target) => (parts) => evaluateMessage(target, messageOf(parts), CTX);

/** A target with every gate the planner has to respect. */
function person(over = {}) {
    return {
        id: 't',
        address: 'ruth@corp.test',
        primedFor: { trusts: ['ash'], distinctiveValues: ['tenk'] },
        interests: { topics: ['money'] },
        addressedAs: ['ruthie'],
        subjects: [{ id: 'money', topic: 'money' }, { id: 'misc', topic: 'misc' }],
        senderAuth: { domainPublishesAuth: true, spoofAligns: false },
        factors: ['senderTrust', 'senderAuth', 'addressedTo', 'pretextRelevant', 'attachmentPlausible']
            .map((id) => ({ id, mode: 'required' })),
        ...over
    };
}

// ── exhaustive search ────────────────────────────────────────────────────────

function slotsAgree(list) {
    const seen = new Map();
    for (const o of list) {
        for (const [id, v] of Object.entries(o.slots || {})) {
            if (seen.has(id) && seen.get(id) !== v) return false;
            seen.set(id, v);
        }
    }
    return true;
}
function everyCombo(options) {
    const out = [];
    for (const s of options.sender) for (const g of options.greeting) {
        for (const p of options.pretext) for (const a of options.ask) {
            if (slotsAgree([s, g, p, a])) out.push({ sender: s, greeting: g, pretext: p, ask: a });
        }
    }
    return out;
}
const landing = (options, target) => everyCombo(options).filter((c) => judgeFor(target)(c).landed);

const keysOf = (parts) => Object.fromEntries(STEPS.map((s) => [s, parts[s].key]));

/** Cast after cast with the marks carried over, as the runner keeps them. */
function casts(options, target, { maxTries = 10, known = [] } = {}) {
    const marks = [...known];
    const judged = [];
    for (let cast = 1; cast <= 500; cast += 1) {
        const plan = createMailPlan(options, { known: marks, maxTries });
        let step = plan.next();
        while (step.kind === 'try') {
            assert.ok(slotsAgree(STEPS.map((s) => step.parts[s])), `slots disagree: ${step.key}`);
            const verdict = verdictOf(judgeFor(target)(step.parts));
            judged.push(step.key);
            marks.push({ keys: keysOf(step.parts), verdict });
            plan.record(step.parts, verdict);
            step = plan.next();
        }
        assert.ok(plan.tries <= maxTries, `${plan.tries} tries in one cast`);
        if (step.kind === 'stop' && step.why === 'cap') {
            assert.equal(plan.tries, maxTries);
            continue;
        }
        return { ...step, cast, judged };
    }
    throw new Error('the casts never ended');
}

function checkAgainstSearch(options, target, opts) {
    const lands = landing(options, target);
    const out = casts(options, target, opts);
    assert.equal(new Set(out.judged).size, out.judged.length, 'a combination was judged twice');
    if (lands.length) {
        assert.equal(out.kind, 'send', `search finds ${lands.length} landing drafts, e.g. ${comboKey(lands[0])}`);
        assert.equal(judgeFor(target)(out.parts).landed, true);
    } else {
        assert.equal(out.kind, 'stop');
        assert.ok(out.why === 'unopened' || out.why === 'unconvincing', out.why);
    }
    return { lands, out };
}

// ── written cases ────────────────────────────────────────────────────────────

const base = () => ({
    sender: [sender('free'), sender('relay', 'ash', 'bo'), sender('relay', 'ash', 'ash'),
        sender('near', 'ash', 'ash'), sender('insider')],
    greeting: [greeting('hello', 'sir'), greeting('dear', 'ruthie')],
    pretext: [pretext('party', 'extra', 'cake', 'misc'), pretext('invoice', 'topic', 'tenk', 'money')],
    ask: [ask('reply')]
});

test('account and sender pairs: only the pair that passes both checks is sent', () => {
    // relay spoofing ash@corp.test fails authentication; y@corp.test is on the same domain and aligns
    const { lands, out } = checkAgainstSearch(base(), person());
    assert.deepEqual([...new Set(lands.map((c) => c.sender.key))], ['near:ash:ash']);
    assert.equal(out.parts.sender.key, 'near:ash:ash');
});

test('a sender that does not get it opened needs a subject that does, and the subject changes with the reason', () => {
    const target = person({ factors: [{ id: 'addressedTo', mode: 'required' }, { id: 'pretextRelevant', mode: 'required' }] });
    const options = base();
    options.sender = [sender('free')];
    options.pretext = [pretext('audit', 'topic', 'tenk', 'misc'), pretext('invoice', 'topic', 'tenk', 'money')];
    const { out } = checkAgainstSearch(options, target);
    assert.equal(out.parts.pretext.subject, 'money');
});

test('a request that needs an attachment is sent with it', () => {
    const options = base();
    options.ask = [ask('open', { attachment: 'pic' }), ask('open'), ask('open', { attachment: 'doc' })];
    const { out } = checkAgainstSearch(options, person());
    assert.equal(out.parts.ask.attachment, 'doc');
});

test('an executable attachment needs the right reason, enough urgency and the tell', () => {
    const target = person({
        runsExecutable: { pretexts: ['audit'], minUrgency: 'high', requiresTell: 'borrowed_authority' },
        primedFor: { trusts: ['ash'], distinctiveValues: ['tenk'], expectedAttachment: 'document' }
    });
    const options = base();
    options.pretext = [pretext('invoice', 'topic', 'tenk', 'money'), pretext('audit', 'topic', 'tenk', 'money')];
    options.ask = [ask('run'), ask('run', { attachment: 'exe' })];
    const { out } = checkAgainstSearch(options, target);
    assert.equal(out.parts.pretext.template, 'audit');
    assert.equal(out.parts.ask.attachment, 'exe');
});

test('shared slot ids: parts that set one slot to two values are never tried together', () => {
    const options = base();
    options.pretext = [pretext('invoice', 'topic', 'other', 'money'), pretext('invoice', 'topic', 'tenk', 'money')];
    options.ask = [ask('confirm', { slots: { topic: 'other' } }), ask('sign', { slots: { who: 'sir' } }),
        ask('confirm', { slots: { topic: 'tenk' } })];
    const { out } = checkAgainstSearch(options, person());
    assert.equal(out.parts.ask.slots.topic, 'tenk');
});

test('nobody convincing: it stops without sending and says whether anything was opened', () => {
    const trustsNobody = person({ primedFor: { trusts: [], distinctiveValues: ['tenk'] }, interests: { topics: [] } });
    const shut = checkAgainstSearch(base(), trustsNobody);
    assert.equal(shut.out.kind, 'stop');
    assert.equal(shut.out.why, 'unopened');

    const nothingKnown = person({ primedFor: { trusts: ['ash'], distinctiveValues: ['nothing'] } });
    const dull = checkAgainstSearch(base(), nothingKnown);
    assert.equal(dull.out.why, 'unconvincing');
    assert.deepEqual(createMailPlan(base(), { known: [] }).settled(), []);
});

/** Only the last of many requests lands, so a cast runs out first. */
function longSearch() {
    const options = base();
    options.sender = [sender('near', 'ash', 'ash')];
    options.greeting = [greeting('dear', 'ruthie')];
    options.pretext = [pretext('invoice', 'topic', 'tenk', 'money')];
    options.ask = Array.from({ length: 27 }, (_, i) => ({ ...ask('open', { attachment: 'pic' }), key: `no${i}` }));
    options.ask.push(ask('open', { attachment: 'doc' }));
    return options;
}

test('at most 10 tries a cast, and the next cast carries on from the marks', () => {
    const options = longSearch();
    const first = planRun(options, judgeFor(person()));
    assert.equal(first.kind, 'stop');
    assert.equal(first.why, 'cap');
    assert.equal(first.tries, 10);
    assert.deepEqual(first.settled, ['sender', 'greeting', 'pretext']);
    const { out } = checkAgainstSearch(options, person());
    assert.equal(out.cast, 3);
    assert.equal(out.judged.length, 28);
});

test('a recast with a landing mark sends it without paying again', () => {
    const options = base();
    const [win] = landing(options, person());
    const marks = [{ keys: keysOf(win), verdict: verdictOf(judgeFor(person())(win)) }];
    const again = planRun(options, () => assert.fail('nothing should be judged'), { known: marks });
    assert.equal(again.kind, 'send');
    assert.equal(again.tries, 0);
    assert.equal(again.key, comboKey(win));
});

test('a recast with everything marked and nothing landing tries nothing', () => {
    const options = base();
    const target = person({ primedFor: { trusts: [], distinctiveValues: ['tenk'] } });
    const marks = everyCombo(options).map((c) => ({ keys: keysOf(c), verdict: verdictOf(judgeFor(target)(c)) }));
    const again = planRun(options, () => assert.fail('nothing should be judged'), { known: marks });
    assert.equal(again.kind, 'stop');
    assert.equal(again.tries, 0);
});

test('the free first judge: whole drafts are not repeated, partial ones only steer, and it costs no try', () => {
    const options = longSearch();
    const first = planRun(options, judgeFor(person()));
    const parts = { sender: options.sender[0], greeting: options.greeting[0], pretext: options.pretext[0], ask: options.ask[0] };
    const verdict = verdictOf(judgeFor(person())(parts));
    const free = planRun(options, judgeFor(person()), { known: [{ keys: keysOf(parts), verdict }] });
    assert.equal(free.tries, 10);
    assert.ok(!free.keys.includes(comboKey(parts)));
    assert.equal(free.keys[0], first.keys[1]);

    // sender and greeting only (no reason chosen yet): the good pair is tried first, and the draft is not marked
    const open = base();
    const good = { sender: open.sender[3], greeting: open.greeting[1] };
    const partial = verdictOf(evaluateMessage(person(), messageOf({ ...good, pretext: {}, ask: {} }), CTX));
    const run = planRun(open, judgeFor(person()), {
        known: [{ keys: { sender: good.sender.key, greeting: good.greeting.key }, verdict: partial, tried: false }]
    });
    assert.equal(run.kind, 'send');
    assert.equal(JSON.parse(run.keys[0])[0], good.sender.key);
    assert.equal(JSON.parse(run.keys[0])[1], good.greeting.key);
});

// ── many made-up people ──────────────────────────────────────────────────────

test('on random people the planner reaches a landing draft whenever the exhaustive search has one', () => {
    let seed = 20270101;
    const rand = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
    const pick = (list) => list[Math.floor(rand() * list.length)];
    const some = (list, n) => {
        const out = new Map();
        for (let i = 0; i < n; i += 1) { const o = pick(list); out.set(o.key, o); }
        return [...out.values()];
    };

    const senders = [sender('free'), sender('insider')];
    for (const acct of ['relay', 'near']) for (const n of ['ash', 'bo', 'cy']) for (const a of ['ash', 'bo', 'cy']) senders.push(sender(acct, n, a));
    const greetings = [];
    for (const t of ['hello', 'dear']) for (const w of ['ruthie', 'sir']) greetings.push(greeting(t, w));
    const pretexts = [];
    for (const v of ['tenk', 'other']) {
        for (const s of ['money', 'misc']) {
            pretexts.push(pretext('invoice', 'topic', v, s), pretext('audit', 'topic', v, s), pretext('party', 'extra', v, s));
        }
    }
    const asks = [ask('reply'), ask('confirm', { slots: { topic: 'tenk' } }), ask('confirm', { slots: { topic: 'other' } }),
        ask('sign', { slots: { who: 'sir' } }), ask('sign', { slots: { who: 'ruthie' } })];
    for (const t of ['reply', 'run', 'open']) for (const at of [null, 'doc', 'exe', 'pic']) asks.push(ask(t, { attachment: at }));

    let landed = 0;
    let dry = 0;
    for (let i = 0; i < 600; i += 1) {
        const factors = ['senderTrust', 'senderAuth', 'addressedTo', 'pretextRelevant', 'attachmentPlausible']
            .map((id) => ({ id, mode: rand() < 0.75 ? 'required' : 'advisory' }));
        const target = person({
            factors,
            address: pick(['ruth@corp.test', 'ruth@elsewhere.test']),
            primedFor: {
                trusts: pick([['ash'], ['bo'], ['cy'], ['ash', 'bo'], [], ['*']]),
                distinctiveValues: pick([['tenk'], ['tenk', 'other'], ['none']]),
                expectedAttachment: pick([undefined, undefined, 'document', 'image'])
            },
            runsExecutable: pick([undefined, { minUrgency: 'low' }, { pretexts: ['audit'], requiresTell: 'borrowed_authority' }]),
            senderAuth: pick([null, { domainPublishesAuth: true, spoofAligns: false }])
        });
        const options = {
            sender: some(senders, 5), greeting: some(greetings, 3), pretext: some(pretexts, 5), ask: some(asks, 5)
        };
        try {
            const { lands } = checkAgainstSearch(options, target);
            if (lands.length) landed += 1; else dry += 1;
        } catch (err) {
            err.message = `person ${i}: ${err.message}\n${JSON.stringify({ target, options })}`;
            throw err;
        }
    }
    // both outcomes are well covered, or the comparison says little
    assert.ok(landed > 100 && dry > 100, `${landed} landed, ${dry} did not`);
});

// ── 18b: a sign-in page Mythos can't fix (a faked judge carrying linkCause) ──

const PG_OPTS = {
    sender: [{ key: 's1' }, { key: 's2' }],
    greeting: [{ key: 'g1' }],
    pretext: [{ key: 'p1' }],
    // a1 and a2 go out with the page attached to the draft; a3 carries its own link
    ask: [{ key: 'a1' }, { key: 'a2', attachment: 'doc' }, { key: 'a3', link: 'other' }]
};
// The sender opens it; the link fails for the page `bad` with `cause`, and every other check passes
const pageJudge = (cause, bad = 'pg', page = 'pg') => (parts) => {
    const link = typeof parts.ask.link === 'string' ? parts.ask.link : page;
    const fails = link === bad;
    return {
        landed: !fails,
        open: { opened: true, via: 'sender' },
        factors: [{ id: 'senderTrust', mode: 'required', pass: true }, { id: 'linkCredible', mode: 'required', pass: !fails }],
        ...(cause === undefined ? {} : { linkCause: fails ? cause : '' })
    };
};

test('18b: verdictOf carries a page cause only when the link failed for one', () => {
    const j = pageJudge('wrongAddress');
    assert.equal(verdictOf(j({ ask: PG_OPTS.ask[0] })).linkCause, 'wrongAddress');
    assert.equal(verdictOf(j({ ask: PG_OPTS.ask[2] })).linkCause, null, 'the link passed');
    for (const c of ['wrongService', 'wrongPerson', 'weakPage']) assert.equal(verdictOf(pageJudge(c)({ ask: PG_OPTS.ask[0] })).linkCause, c);
    for (const c of [undefined, 'noPage', 'somethingNew']) assert.equal(verdictOf(pageJudge(c)({ ask: PG_OPTS.ask[0] })).linkCause, null, String(c));
});

test('18b: a page that needs work is not paid for again; a request with another link stays open', () => {
    for (const cause of ['wrongAddress', 'wrongService', 'wrongPerson', 'weakPage']) {
        const out = planRun(PG_OPTS, pageJudge(cause), { page: 'pg' });
        assert.equal(out.kind, 'send', cause);
        assert.deepEqual(out.keys.map((k) => JSON.parse(k)[3]), ['a1', 'a3'], `${cause}: a2 uses the same page`);
    }
    // Every request uses that page: stop after the one try, whoever the sender is
    const noOwn = { ...PG_OPTS, ask: PG_OPTS.ask.slice(0, 2) };
    const out = planRun(noOwn, pageJudge('weakPage'), { page: 'pg' });
    assert.equal(out.kind, 'stop');
    assert.equal(out.why, 'page');
    assert.equal(out.tries, 1);
});

test('18b: with no cause, or one the plan does not know, the run is as before', () => {
    const noOwn = { ...PG_OPTS, ask: PG_OPTS.ask.slice(0, 2) };
    const before = planRun(noOwn, pageJudge(undefined), { page: 'pg' });
    for (const c of ['noPage', 'somethingNew', '']) {
        const out = planRun(noOwn, pageJudge(c), { page: 'pg' });
        assert.deepEqual({ ...out, keys: out.keys }, before, String(c));
    }
    assert.notEqual(before.why, 'page');
    assert.ok(before.tries > 1, 'it carries on trying as it did');
});

test('18b: a saved mark rules the page out only while the page is unchanged', () => {
    const noOwn = { ...PG_OPTS, ask: PG_OPTS.ask.slice(0, 2) };
    const first = createMailPlan(noOwn, { page: 'pg|v1' });
    const step = first.next();
    const v = { ...verdictOf(pageJudge('wrongAddress', 'pg|v1', 'pg|v1')(step.parts)), page: 'pg|v1' };
    const known = [{ keys: Object.fromEntries(STEPS.map((s) => [s, step.parts[s].key])), verdict: v, tried: true }];
    // Same page: nothing to pay for
    const same = createMailPlan(noOwn, { known, page: 'pg|v1' });
    assert.equal(same.next().why, 'page');
    // The player rebuilt the page: the same words are judged afresh
    const changed = createMailPlan(noOwn, { known, page: 'pg|v2' });
    const again = changed.next();
    assert.equal(again.kind, 'try');
    assert.equal(again.key, step.key);
    // An old mark with no page cause rules nothing out
    const old = createMailPlan(noOwn, { known: [{ ...known[0], verdict: { ...v, linkCause: undefined, page: undefined } }], page: 'pg|v1' });
    assert.notEqual(old.next().key, step.key, 'the tried draft is not judged again');
});

test('weak senders then subjects: each sender once, then at most one more try per subject not yet tried', () => {
    const subjects = ['A', 'B', 'C', 'D', 'E'];
    const opts = {
        sender: [{ key: 's1' }, { key: 's2' }, { key: 's3' }],
        greeting: [{ key: 'g1' }],
        pretext: subjects.map((x) => ({ key: `p|${x}`, subject: x })),
        ask: [{ key: 'a1' }]
    };
    // Nobody's name opens it (checks pass); only subject D does, and then it lands
    const judge = (parts) => {
        const opens = parts.pretext.subject === 'D';
        return { landed: opens, open: { opened: opens, via: opens ? 'subject' : 'none' }, factors: [] };
    };
    const out = planRun(opts, judge);
    assert.equal(out.kind, 'send');
    const sent = out.keys.map((k) => JSON.parse(k));
    assert.deepEqual(sent.slice(0, 3).map((k) => k[0]), ['s1', 's2', 's3'], 'each sender its one try first');
    const subj = sent.map((k) => k[2]);
    assert.ok(out.tries <= 3 + subjects.length - 1, `${out.tries} tries: ${subj.join(' ')}`);
    // After the senders' tries, no subject seen not to open is tried again
    const closed = new Set(subj.slice(0, 3));
    assert.ok(subj.slice(3).every((x) => !closed.has(x)), subj.join(' '));
    assert.equal(new Set(subj.slice(3)).size, subj.length - 3);
    // With no subject that opens it: stop once senders and subjects are used up, on the subject, not the sender
    const none = planRun(opts, (p) => ({ landed: false, open: { opened: false, via: 'none' }, factors: [] }));
    assert.equal(none.kind, 'stop');
    assert.equal(none.why, 'unopened');
    assert.equal(none.subjectFault, true, 'the ending names the subject');
    assert.ok(none.tries <= 3 + subjects.length - 1, `${none.tries}`);
});

test('a name that only fails the sender check at one address is still tried at another', () => {
    const opts = { sender: [{ key: 'PP', who: 'P' }, { key: 'PQ', who: 'P' }], greeting: [{ key: 'g' }], pretext: [{ key: 'p|s', subject: 's' }], ask: [{ key: 'k' }] };
    const judge = (trustMode) => (parts) => {
        const auth = parts.sender.key === 'PQ';
        return { landed: auth && trustMode === 'advisory', open: { opened: true, via: 'subject' },
            factors: [{ id: 'senderTrust', mode: trustMode, pass: false, state: 'mismatch', detail: 'both' }, { id: 'senderAuth', mode: 'required', pass: auth }] };
    };
    const out = planRun(opts, judge('advisory'));
    assert.equal(out.kind, 'send');
    assert.equal(JSON.parse(out.key)[0], 'PQ');
    // A name they don't trust, where trust is needed, is out at every address after one try
    assert.equal(planRun(opts, judge('required')).tries, 1);
});

test('no greeting they accept, with a sender never tried: the ending names the greeting', () => {
    const opts = { sender: [{ key: 'S1', who: 'S1' }, { key: 'S2', who: 'S2' }], greeting: [{ key: 'g' }], pretext: [{ key: 'p|s', subject: 's' }], ask: [{ key: 'k' }] };
    const out = planRun(opts, () => ({ landed: false, open: { opened: false, via: 'none' }, factors: [{ id: 'addressedTo', mode: 'required', pass: false }] }));
    assert.equal(out.kind, 'stop');
    assert.equal(out.at, 'greeting');
    assert.equal(out.subjectFault, false);
});

test('a dry run with no page stops on a page that needs work', () => {
    const opts = { sender: [{ key: 's' }], greeting: [{ key: 'g' }], pretext: [{ key: 'p|s', subject: 's' }], ask: [{ key: 'k' }] };
    const out = planRun(opts, () => ({ landed: false, linkCause: 'weakPage', open: { opened: true, via: 'sender' }, factors: [{ id: 'linkCredible', mode: 'required', pass: false }] }));
    assert.equal(out.why, 'page');
    assert.equal(out.tries, 1);
});
