/**
 * Mythos's mail planner with a careful person (urgency.gates): a pushy ask over their limit fails, and the
 * planner goes on to a calm one without repeating a try. Made-up people, judged by the real evaluateMessage.
 * Run: node test/js/gated-planner.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateMessage } from '../../public/break_escape/js/systems/phish-rules.js';
import { planRun } from '../../public/break_escape/js/systems/mythos-mail-plan.js';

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

const T = { ...TEMPLATES, pushy1: { slots: [], urgency: 'high' }, pushy2: { slots: [], urgency: 'high' }, mid: { slots: [], urgency: 'medium' }, calm: { slots: [], urgency: 'low' } };
const jf = (t) => (p) => evaluateMessage(t, messageOf(p), { ...CTX, templates: T });
const opts = (asks) => ({ sender: [sender('insider', 'ash', 'ash'), sender('relay', 'ash', 'ash')], greeting: [greeting('hello', 'ruth')], pretext: [pretext('invoice', 'topic', 'tenk', 'money')], ask: asks.map((a) => ask(a)) });
const base = { primedFor: { trusts: ['ash', 'bo'], distinctiveValues: ['tenk'] }, addressedAs: ['ruthie', 'ruth'] };
const gated = person({ ...base, urgency: { advisoryMax: 'low', gates: true } });
const plain = person({ ...base, urgency: { advisoryMax: 'low' } });
const show = (t, a) => { const r = planRun(opts(a), jf(t)); return r; };
test('control: without gates the pushy ask lands first', () => { const r = show(plain, ['pushy1', 'calm']); assert.equal(r.kind, 'send'); assert.match(r.parts.ask.key, /^pushy1/); });
test('gated: pushy first, calm is reached', () => { const r = show(gated, ['pushy1', 'pushy2', 'calm']); assert.equal(r.kind, 'send'); assert.match(r.parts.ask.key, /^calm/); assert.equal(new Set(r.keys).size, r.keys.length); });
test('gated: only pushy ends without a repeat', () => { const r = show(gated, ['pushy1', 'pushy2', 'mid']); assert.equal(r.kind, 'stop'); assert.equal(new Set(r.keys).size, r.keys.length); });
