// Mythos at a person, the mail half (systems/mythos-people.js workOnMail): it opens the real mail program on
// the person, fills in one combination at a time through the composer, judges each with client.judgeDraft,
// charges 100 a try just after marking it, and sends the one that fits once, as if the player pressed Send.
// The real mail client, composer, scheduler, judge and wallet, in jsdom. Made-up people.
// Run with: node test/js/mythos-people-mail.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'mythos-people-mail-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
const copyFolder = (rel) => {
    for (const name of readdirSync(join(js, rel))) {
        const sub = `${rel}/${name}`;
        if (statSync(join(js, sub)).isDirectory()) copyFolder(sub);
        else if (name.endsWith('.js')) copy(sub);
    }
};
// The copy list: the feed test's, plus the mail program and the two Mythos mail modules
copyFolder('minigames/network-view');
copyFolder('minigames/osint-browser');
copyFolder('minigames/mail-client');
for (const f of ['systems/mythos-people.js', 'systems/mythos-mailbox.js', 'systems/mythos-mail-plan.js', 'systems/mythos-mail-options.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/global-writer.js',
    'systems/social-intel.js', 'utils/more-below.js', 'utils/scroll-cue.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/remote-host-text.js', 'utils/sync-before-fetch.js', 'systems/network-links.js', 'utils/compromise-bolt.js',
    'systems/mythos-run.js', 'utils/desktop-answer.js', 'utils/container-read.js', 'utils/read-action.js', 'minigames/container/container-item-image.js',
    'systems/phish-rules.js', 'systems/social-influence.js', 'ui/influence-bar.js', 'systems/mail-scheduler.js',
    'systems/mail-ink.js', 'systems/se-lure-send-client.js', 'systems/captures.js',
    'minigames/landing-page-builder/landing-page-model.js']) copy(f);
// The ink runner stands in for systems/mail-runner.js (its ink engine is out of scope here). As the real one:
// no job unless the character has an email channel (social.characters[c].channels.email); the job reports
// "running" on its first due tick and finishes on a later one. The landed global is written only by the
// "authored ink": globalThis.__standInInkSets (default true) says whether this fixture's ink sets it on a landing.
put('systems/mail-runner.js', `
const installed = new WeakSet();
const states = new Map();
export function installMailRunner({ scheduler }) {
    if (scheduler && !installed.has(scheduler)) {
        installed.add(scheduler);
        scheduler.registerKind('ink', (job) => {
            const st = states.get(job.jobId);
            if (st === 'done') { states.delete(job.jobId); return true; }
            if (st === 'running') return false;
            states.set(job.jobId, 'running');
            Promise.resolve().then(() => {
                for (const [k, v] of Object.entries(job.sets || {})) scheduler.writeGlobal(k, v);
                states.set(job.jobId, 'done');
            });
            return false;
        });
    }
    return {};
}
export function getMailRunner() { return null; }
export function scheduleChoiceReply() { return null; }
export function scheduleInkReply(scheduler, { target, message, result } = {}) {
    if (!scheduler || !target || typeof target.character !== 'string') return null;
    const npcId = window.gameScenario?.social?.characters?.[target.character]?.channels?.email;
    if (typeof npcId !== 'string') return null;
    installMailRunner({ scheduler });
    const inkSets = globalThis.__standInInkSets !== false;
    const sets = inkSets && result && result.landed && target.outcome && typeof target.outcome.setGlobal === 'object' ? target.outcome.setGlobal : {};
    return scheduler.addJob({ kind: 'ink', targetId: target.id, msgId: message && message.id, npcId, sets }, 1000);
}
`);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
window.stateSync = { sync: () => {} };
window.addNote = () => {};
window.eventDispatcher = { emit() {}, on() {}, off() {} };
const alerts = [];
window.gameAlert = (text) => { alerts.push(text); };

const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const { MailClientMinigame } = await imp('minigames/mail-client/mail-client-minigame.js');
const { MailScheduler } = await imp('systems/mail-scheduler.js');
const { runOnPerson, workOnMail, PEOPLE_PACE, forgetPeopleMemory, readMs, buildStrip } = await imp('systems/mythos-people.js');
// The pace the game runs at (setup() sets every wait to 0): the time tests work a run out from these
const REAL_PACE = { ...PEOPLE_PACE };
const { PEOPLE_COSTS, assistantSettings } = await imp('minigames/network-view/mythos.js');
const { forgetAssistantMemory } = await imp('minigames/network-view/hail-runner.js');
const { buildMailOptions, subjectsFor, noReasonFits } = await imp('systems/mythos-mail-options.js');
const { mythosPersonReach } = await imp('systems/mythos-run.js');
const { renderChecklist } = await imp('minigames/mail-client/mail-bridge.js');
const { OsintBrowserMinigame } = await imp('minigames/osint-browser/osint-browser-minigame.js');
window.HTMLCanvasElement.prototype.getContext = () => ({ fillStyle: '', fillRect() {} });

const HOSTILE = '<img src=x onerror="window.__pwned=1">';
const TOKENS = 'mythos_tokens';
let scheduler = null;
let opts = {};
const opened = [];

window.MinigameFramework = {
    currentMinigame: null,
    startMinigame(type, c, params) {
        const container = document.createElement('div');
        document.body.appendChild(container);
        const Scene = type === 'osint-browser' ? OsintBrowserMinigame : MailClientMinigame;
        const scene = new Scene(container, params);
        this.currentMinigame = scene;
        scene.init();
        scene.start();
        if (type !== 'osint-browser' && scene.account?.id !== 'guest') scene.switchAccount('guest');
        opened.push(scene);
        opts.afterOpen?.(scene);
        return scene;
    },
    endMinigame() { const s = this.currentMinigame; this.currentMinigame = null; s?.cleanup?.(); }
};
window.startMailClientMinigame = () => {
    const sc = window.gameScenario.social;
    return window.MinigameFramework.startMinigame('mail-client', null, {
        social: sc, mailClient: sc.mailClient, accountIds: ['guest', 'freemail'], scheduler,
        mailState: scheduler.state, globals: window.gameState.globalVariables, maxSends: opts.maxSends || 3
    });
};

/**
 * Ruth works in Finance at Ledger. The player can send as `guest` (may write any From) or `freemail`
 * (sends as itself, Sam's old mailbox in one test). Names held: Sam, a decoy and the help desk.
 */
function social({ trusts = ['sam'], distinct = ['charity_10k'], target = {}, freemailPerson = null, names = ['sam', 'decoy', 'helpdesk'], ruthName = 'Ruth', events = 0, posts = null, otherContact = false } = {}) {
    const person = (id, full) => ({ id, address: `${id}@ledger.example`, forms: { full } });
    const nameFact = (id, label) => ({ text: `${label} works here.`, subject: id, provides: [{ type: 'name', about: 'sender', value: `${id}_full`, label }] });
    const labels = { sam: 'Sam Okoro', decoy: 'Dee Coy', helpdesk: 'IT Help Desk' };
    return {
        people: [{ ...person('ruth', 'Ruth Dale'), pronouns: 'she/her' }, person('sam', 'Sam Okoro'), person('decoy', 'Dee Coy'), person('helpdesk', 'IT Help Desk')],
        intelFacts: {
            ...Object.fromEntries(names.map((n) => [`${n}_name`, nameFact(n, labels[n])])),
            email_rule: { text: 'Addresses are name@ledger.example.', subject: null, provides: [{ type: 'address', rule: 'first' }] },
            ruth_name: { text: 'Ruth goes by Ruth.', subject: 'ruth', provides: [{ type: 'name', about: 'recipient', value: 'ruth_first', label: ruthName }] },
            ruth_10k: { text: 'Ruth runs the charity 10k.', subject: 'ruth', provides: [{ type: 'event', value: 'charity_10k', label: 'the 10k' }] },
            party: { text: 'There was an office party.', subject: null, provides: [{ type: 'event', value: 'office_party', label: 'the office party' }] },
            // Decoy events, for a reason that takes many tries to find
            ...Object.fromEntries(Array.from({ length: events }, (_, i) => [`ev${i + 1}`, { text: `Event ${i + 1} happened.`, subject: null, provides: [{ type: 'event', value: `ev${i + 1}`, label: `event ${i + 1}` }] }]))
        },
        templates: {
            from_own: { part: 'from', text: '{account_name}', slots: [] },
            from_spoof: { part: 'from', text: '{sender_name} <{sender_address}>', slots: [{ id: 'sender_name', type: 'name', about: 'sender' }, { id: 'sender_address', type: 'address' }] },
            greet_generic: { part: 'greeting', text: 'Hello,', slots: [] },
            greet_named: { part: 'greeting', text: 'Hi {recipient},', slots: [{ id: 'recipient', type: 'name', about: 'recipient' }] },
            pretext_event: { part: 'pretext', text: 'About {event}.', slots: [{ id: 'event', type: 'event' }], urgency: 'low' },
            ask_reply: { part: 'ask', text: 'Could you reply?', slots: [], urgency: 'low' },
            ask_sheet: { part: 'ask', text: 'Could you fill in the attached sheet?', slots: [], needsAttachment: 'spreadsheet', urgency: 'low' }
        },
        mailClient: {
            accounts: [
                { id: 'guest', address: 'guest@mailer.example', displayName: 'Operator', kind: 'given', person: null, mailbox: 'guest', spoofsFrom: true },
                { id: 'freemail', address: freemailPerson ? `${freemailPerson}@ledger.example` : 'x@freemail.example', displayName: 'Old mailbox', kind: 'given', person: freemailPerson, mailbox: 'freemail', spoofsFrom: false }
            ],
            mailboxes: [{ id: 'guest' }, { id: 'freemail' }],
            contacts: [...(otherContact ? [{ id: 'zed', person: 'zed', name: 'Zed Other', addresses: ['zed@ledger.example'], role: 'Sales', targetId: null, accountIds: ['guest', 'freemail'] }] : []),
                { id: 'ruth', person: 'ruth', name: 'Ruth Dale', addresses: ['ruth@ledger.example'], role: 'Finance', targetId: 'ruth', accountIds: ['guest', 'freemail'] }],
            payloadKit: [{ id: 'kit_sheet', label: 'Sponsors.xlsx', kind: 'spreadsheet' }, { id: 'kit_link', label: 'Page', kind: 'link' }],
            checklistTiming: 'onSend'
        },
        characters: { ruth_npc: { channels: { email: 'ruth_npc' } } },
        // Ruth's feed: where the player's clues came from, for the strip's "from Ruth Dale's post of 3 May"
        ...(posts ? { osint: { sites: [{ id: 'ff', type: 'social', url: 'ff.example', name: 'friendface', profiles: [{ person: 'ruth', handle: '@ruth', posts }] }] } } : {}),
        phishTargets: [{
            id: 'ruth', address: 'ruth@ledger.example', character: null,
            subjects: [{ id: 's_event', text: 'Sponsorship', topic: 'charity' }],
            templateSets: { from: ['from_own', 'from_spoof'], greeting: ['greet_named', 'greet_generic'], pretext: ['pretext_event'], ask: ['ask_reply', 'ask_sheet'] },
            primedFor: { trusts, distinctiveValues: distinct },
            addressedAs: ['ruth_first'],
            requiredFactors: ['senderTrust', 'addressedTo', 'pretextRelevant'],
            factorStrings: { senderTrust: { fail: "Sorry, who's this?" } },
            outcome: { setGlobal: { phish_ruth_landed: true } },
            ...target
        }]
    };
}

function setup({ tokens = 6400, s = {}, o = {}, globals = {} } = {}) {
    forgetAssistantMemory();
    forgetPeopleMemory();
    window.localStorage.clear();
    opts = o;
    const sc = social(s);
    window.gameScenario = { social: sc };
    const held = Object.keys(sc.intelFacts).map((f) => [`se_intel_${f}`, true]);
    window.gameState = { globalVariables: { [TOKENS]: tokens, ...Object.fromEntries(held), ...globals } };
    window.breakEscapeConfig = { gameId: 'g1' };
    window.MinigameFramework.currentMinigame = null;
    delete window.socialInfluence;
    scheduler = new MailScheduler({ now: () => 0 });
    scheduler.init({ scenario: window.gameScenario, saved: null });
    Object.assign(PEOPLE_PACE, { postMs: 0, dwellMs: 0, loadMs: 50, sliceMs: 1, notedMs: 0, partMs: 0, resultMs: 0, charMs: 0, quickTryMs: 0, tryMs: 0, replyWaitMs: 45000 });
    globalThis.__standInInkSets = true;
    alerts.length = 0;
}

const settings = assistantSettings({ tokens: 6400, tokensGlobal: TOKENS });
const mailSprite = { objectId: 'laptop_app_mail', scenarioData: { id: 'laptop_app_mail' } };
const runFor = (extra = {}) => ({ settings, npcId: 'ruth', person: 'ruth', name: 'Ruth', targetId: 'ruth', feed: null, mail: mailSprite, ...extra });
const cast = async (extra) => { const state = { posts: 0, drafts: 0, spent: 0, ended: '', line: '', sent: false }; await workOnMail(runFor(extra), state); return state; };
const g = () => window.gameState.globalVariables;
const mg = () => window.MinigameFramework.currentMinigame;
const strip = () => mg()?.root?.querySelector('[data-mythos-strip]');
const stripText = () => strip()?.querySelector('.ob-mythos-line')?.textContent || '';
const sentCount = () => scheduler.state.metrics?.ruth?.sent || 0;
// Generous limits, here and on the "at once" checks: a busy machine is slow, and the waits these rule out are 45 s or more
const until = async (fn, ms = 30000) => { const end = Date.now() + ms; while (!fn() && Date.now() < end) await new Promise((r) => setTimeout(r, 2)); };
const close = () => window.MinigameFramework.endMinigame();
const reload = () => { close(); forgetAssistantMemory(); forgetPeopleMemory(); };
// Every draft the judge saw, as a string, so repeats show
const judged = [];
const realJudge = MailClientMinigame.prototype.judgeDraft;
MailClientMinigame.prototype.judgeDraft = function (m) {
    judged.push(JSON.stringify([m.fromAccount, m.templates, m.slots, m.subject, m.attachment]));
    return realJudge.call(this, m);
};
// Run the scheduler until the ink job has started and then finished (it reports running first)
const deliver = async () => { for (let i = 0; i < 4; i += 1) { scheduler.tick(10 ** 9); await new Promise((r) => setTimeout(r, 0)); } };
const PLAYER_DRAFT = { contactId: 'ruth', to: 'ruth@ledger.example', subject: 's_event', templates: { greeting: 'greet_generic' }, slots: {}, attachment: null, link: null, freeText: '' };

// ── Mythos's draft stays Mythos's until the player edits it ──
const forgetMailMarks = () => Object.keys(window.localStorage).filter((k) => k.endsWith(':mail')).forEach((k) => window.localStorage.removeItem(k));
const LOOKS = {
    closes: () => {},
    'picks someone else': () => { pickTo('zed'); },
    'picks someone else and back': () => { pickTo('zed'); pickTo('ruth'); },
    'switches Send as': () => { mg().switchAccount('freemail'); },
    'switches Send as and back': () => { mg().switchAccount('freemail'); mg().switchAccount('guest'); },
    reloads: () => { reload(); }
};
for (const [what, look] of Object.entries(LOOKS)) {
    test(`a draft Mythos left is still Mythos's after the player ${what}`, async () => {
        setup({ s: { target: RESISTER, otherContact: true, events: 2 } });
        assert.equal((await cast()).ended, 'given-up');
        close();
        open();
        look();
        close();
        forgetMailMarks();
        g()[TOKENS] = 50;
        const next = await cast();
        assert.doesNotMatch(next.line, /your own/i);
        close();
    });
}

// The cause of the fault seen in play: a person picked in "To" under another account saved an empty form there
test('a draft Mythos left is still Mythos\'s with an empty form saved under another account', async () => {
    setup({ s: { target: RESISTER, otherContact: true, events: 2 } });
    assert.equal((await cast()).ended, 'given-up');
    mg().switchAccount('freemail');
    pickTo('zed');
    mg().switchAccount('guest');
    assert.equal(Object.keys(mg().mailState.drafts).length, 2);
    close();
    g()[TOKENS] = 50;
    assert.doesNotMatch((await cast()).line, /your own/i);
    close();
});

const note = () => mg().root.querySelector('.mythos-draft-note')?.textContent || '';
const NOTE = "Mythos wrote this draft. It didn't convince Ruth.";

test('the form says Mythos wrote the draft, across reopening and reload, until the player edits it', async () => {
    setup({ s: { target: RESISTER, otherContact: true, events: 2 } });
    window.gameScenario.networkView = { assistant: { tokensGlobal: TOKENS } };
    await cast();
    assert.equal(note(), NOTE);
    close(); open();
    assert.equal(note(), NOTE);
    reload(); open();
    assert.equal(note(), NOTE);
    pickTo('zed');
    await until(() => !note());
    assert.equal(note(), '');
    pickTo('ruth');
    await until(() => note());
    assert.equal(note(), NOTE);
    mg().composer.chooseTemplate('greeting', 'greet_generic');
    await until(() => !note());
    assert.equal(note(), '');
    close();
});

test('no note on the player\'s own form', () => {
    setup();
    window.gameScenario.networkView = { assistant: { tokensGlobal: TOKENS } };
    open();
    assert.equal(note(), '');
    close();
});

// A cast needs: Sam trusted, Ruth named, the 10k. Sender order: guest own, Sam/Sam (lands on try 2).
test('lands and sends once: two tries charged, one send, learning line', async () => {
    setup();
    judged.length = 0;
    const out = await cast();
    assert.equal(out.ended, 'sent');
    assert.equal(out.drafts, 2);
    assert.equal(g()[TOKENS], 6400 - 2 * PEOPLE_COSTS.draft, 'the send is free');
    assert.equal(sentCount(), 1);
    assert.equal(scheduler.state.drafts?.guest ?? null, null, 'no draft of the player\'s own: nothing left behind');
    // As with a player send, the landed global is written when Ruth's reply job runs, not at Send.
    const reply = scheduler.state.jobs.find((j) => j.kind === 'text' && j.targetId === 'ruth');
    assert.equal(reply?.outcomeGlobal, 'phish_ruth_landed', 'the same catch as a player send');
    assert.equal(g().phish_ruth_landed, undefined, 'not before the reply');
    scheduler.tick(24 * 3600 * 1000);
    assert.equal(g().phish_ruth_landed, true, 'written once the reply arrives');
    assert.equal(stripText(), "Sent. It worked because it came from someone Ruth knows, used Ruth's name and named the 10k. The details came from what was found out about her.");
    assert.equal(new Set(judged.slice(0, 2)).size, 2, 'never the same draft twice');
    assert.equal(strip().querySelector('.ob-mythos-skip').hidden, true, 'no Skip on the mail');
    assert.equal(mg().root.classList.contains('mail-client--mythos'), true);
    const again = await cast();
    assert.equal(again.ended, 'already-sent');
    assert.equal(again.spent, 0);
    reload();
    const afterReload = await cast();
    assert.equal(afterReload.ended, 'already-sent', 'also after a reload');
    assert.equal(sentCount(), 1, 'never twice');
    close();
});

test('per-try lines: the judge reason with the person\'s authored line', async () => {
    setup();
    const lines = [];
    const origAlert = window.gameAlert;
    const obs = new window.MutationObserver(() => { const t = stripText(); if (t && lines.at(-1) !== t) lines.push(t); });
    // Watch the client's root from the moment it opens: the first try is shown before the run's first wait
    opts.afterOpen = (scene) => obs.observe(scene.root, { subtree: true, childList: true, characterData: true });
    PEOPLE_PACE.tryMs = 20;
    await cast();
    obs.disconnect();
    window.gameAlert = origAlert;
    assert.ok(lines.includes("From Operator: not someone Ruth knows. \"Sorry, who's this?\""), lines.join(' | '));
    assert.ok(lines.some((l) => /^Try 2, from Sam Okoro: (someone Ruth knows\. She'd open this|a name Ruth trusts\. She'd open it)\. That would convince Ruth\.$/.test(l)), lines.join(' | '));
    close();
});

test('nobody convincing: every sender tried, said once, nothing sent', async () => {
    setup({ s: { trusts: [] } });
    judged.length = 0;
    const out = await cast();
    // Eleven From options but five senders (guest own, Sam, Dee, the help desk, freemail): each tried once,
    // each name with its own address, then the sender ending at once
    assert.equal(out.ended, 'unopened');
    assert.equal(out.drafts, 5);
    assert.match(out.line, /^None of the senders you hold is someone Ruth trusts\./);
    assert.equal(sentCount(), 0);
    close();
    setup({ s: { trusts: [], names: ['sam'] } });
    const out2 = await cast();
    assert.equal(out2.ended, 'unopened');
    assert.equal(out2.drafts, 3, 'guest own, Sam/Sam, freemail');
    // The part that failed and where to look, with Ruth's authored answer to it (her factorStrings line)
    assert.equal(stripText(), 'None of the senders you hold is someone Ruth trusts. Someone they deal with might do better, but some people check every mail. Ruth: "Sorry, who\'s this?" Nothing sent.');
    assert.equal(sentCount(), 0);
    const again = await cast();
    assert.equal(again.spent, 0, 'nothing new: free');
    assert.match(stripText(), /^Nothing new to try on Ruth\./);
    close();
});

test('a person who could be won, only reasons that don\'t fit: the second cast is free, a new reason is tried alone', async () => {
    setup({ s: { distinct: ['ev1'], names: ['sam'], events: 1 } });
    // The one reason that fits is not held yet
    g().se_intel_ev1 = false;
    judged.length = 0;
    const first = await cast();
    assert.equal(first.ended, 'unconvincing');
    assert.match(stripText(), /^None of the reasons you hold/);
    assert.ok(first.spent > 0, `first cast spends: ${first.spent}`);
    const wallet = g()[TOKENS];
    const tried = judged.length;
    const again = await cast();
    assert.deepEqual([again.spent, again.drafts, g()[TOKENS]], [0, 0, wallet], 'second cast, nothing learnt');
    assert.match(stripText(), /^Nothing new to try on Ruth\./);
    reload();
    const afterReload = await cast();
    assert.deepEqual([afterReload.spent, afterReload.drafts, g()[TOKENS]], [0, 0, wallet], 'after a reload too');
    assert.match(stripText(), /^Nothing new to try on Ruth\./);
    assert.equal(judged.length, tried, 'nothing judged again');
    close();
    g().se_intel_ev1 = true;
    const third = await cast();
    assert.equal(g()[TOKENS], wallet - third.spent);
    assert.ok(judged.length > tried, 'the new reason is tried');
    // A landed try is judged again as it is sent, so compare with what the earlier casts tried
    const before = new Set(judged.slice(0, tried));
    assert.equal(third.drafts, 1, 'one new combination');
    assert.ok(judged.slice(tried).every((j) => !before.has(j)), 'nothing tried before is tried again');
    close();
});

test('nothing convincing once opened: the unconvincing line', async () => {
    setup({ s: { distinct: ['nothing_held'], names: ['sam'] } });
    const out = await cast();
    assert.equal(out.ended, 'unconvincing');
    assert.equal(stripText(), 'None of the reasons you hold is something Ruth is expecting. Find out what is going on in their work. Nothing sent.');
    assert.doesNotMatch(stripText(), /never|can't be|cannot be|would work|10k/, 'never whether it would work, never the missing clue');
    close();
});

// Two details needed and one blank to put them in: no email can win Ruth
const RESISTER = {
    primedFor: { trusts: ['sam'], distinctiveValues: ['charity_10k', 'office_party'], minDistinct: 2 },
    factorStrings: { pretextRelevant: { fail: 'she rings Sam before she opens anything', reply: 'I rang Sam. Nice try.' } }
};
const GAVE_UP = 'Nothing I could write would get past Ruth. She rings Sam before she opens anything. Nothing sent.';

test('somebody no email can win: three paid tries, the plain line, then free and the same', async () => {
    setup({ s: { target: RESISTER, events: 2 } });
    const out = await cast({});
    assert.equal(out.ended, 'given-up');
    assert.equal(out.drafts, 3);
    assert.equal(out.spent, 3 * PEOPLE_COSTS.draft);
    assert.equal(stripText(), GAVE_UP);
    const list = strip().querySelector('.ob-mythos-parts').textContent;
    assert.match(list, /Reason: nothing that would get past Ruth/);
    assert.match(list, /From: .*Sam Okoro/, 'a sender Ruth does trust is never listed as one she does not');
    assert.doesNotMatch(list + stripText(), /yet|again|Find out|before this counted/);
    // Reason stands between them in the list; the two that say the same still share one row
    assert.ok(partRows().includes('Greeting, Request: made no difference'), partRows().join(' | '));
    assert.equal(partRows().filter((r) => /made no difference/.test(r)).length, 1);
    assert.equal(sentCount(), 0);
    close();
    // workOnMail alone knows nothing of the feed: the run is allowed again, and costs nothing
    const again = await cast();
    assert.equal(again.ended, 'given-up');
    assert.equal(again.spent, 0);
    assert.equal(stripText(), GAVE_UP);
    reload();
    assert.equal((await cast()).spent, 0, 'also after a reload');
    close();
});

test('once the feed is read too, a second cast is answered before the question, until they post again', async () => {
    const posts = [{ id: 'p1', text: 'Ten K!' }];
    setup({ s: { target: RESISTER, posts } });
    window.inventory = { items: [{ scenarioData: { laptopDesktop: true, contents: [
        { id: 'b', type: 'osint-browser', laptopApp: { kind: 'osint-browser' } },
        { id: 'm', type: 'mail', laptopApp: { kind: 'mail' }, minigameData: { accountIds: ['guest'] } }] } }] };
    window.gameScenario.networkView = { assistant: { name: 'Mythos', tokens: 6400, tokensGlobal: TOKENS, people: true } };
    window.gameScenario.social.osint.sites[0].profiles[0].npc = 'ruth';
    assert.equal((await mythosPersonReach('ruth')).ok, true);
    const state = { posts: 0, drafts: 0, spent: 0, ended: '', line: '', sent: false, feedRead: true };
    await workOnMail(runFor(), state);
    assert.equal(state.line, GAVE_UP);
    close();
    g()[TOKENS] = 0; // asked before the tokens are looked at
    const r = await mythosPersonReach('ruth');
    assert.deepEqual([r.ok, r.reason, r.text], [false, 'given_up', GAVE_UP]);
    g()[TOKENS] = 6400;
    posts.push({ id: 'p2', text: 'New job!' });
    assert.equal((await mythosPersonReach('ruth')).ok, true, 'a new post is worth a look');
    delete window.inventory;
});

test('nothing paid, nothing said: with no tokens the resister reads like anybody else', async () => {
    setup({ tokens: 50, s: { target: RESISTER } });
    const out = await cast();
    assert.equal(out.ended, 'tokens');
    assert.doesNotMatch(stripText(), /get past/);
    close();
});

test('noReasonFits: only when every pretext carries too few of the details, and never on a guess', () => {
    const tpl = (slots, implies) => ({ part: 'pretext', slots, ...(implies ? { implies } : {}) });
    const t = (o = {}, sets = ['one']) => ({ requiredFactors: ['pretextRelevant'], primedFor: { distinctiveValues: ['x', 'y'], minDistinct: 2 }, templateSets: { pretext: sets }, ...o });
    const T = { one: tpl([{ id: 'e', type: 'event' }]), two: tpl([{ id: 'e', type: 'event' }, { id: 'd', type: 'document' }]),
        twins: tpl([{ id: 'e', type: 'event' }, { id: 'f', type: 'event' }]), said: tpl([{ id: 'e', type: 'event' }], [{ value: 'y' }]),
        addr: tpl([{ id: 'e', type: 'event' }, { id: 'a', type: 'address' }]) };
    assert.equal(noReasonFits(t(), T), true);
    assert.equal(noReasonFits(t({}, ['one', 'two']), T), false, 'one pretext carries both');
    assert.equal(noReasonFits(t({}, ['twins']), T), false, 'two blanks are enough: the page may not hold the fact that fits yet');
    assert.equal(noReasonFits(t({ boostIfGlobal: { tipped_off: 'pretextRelevant' } }), T), false, 'the check can be relaxed later');
    assert.equal(noReasonFits(t({ factors: [{ id: 'pretextRelevant', mode: 'advisory' }] }), T), false, 'a factors list wins over requiredFactors');
    assert.equal(noReasonFits(t({}, ['said']), T), false, 'a detail in the wording counts');
    assert.equal(noReasonFits(t({}, ['addr']), T), false, 'an address may be built');
    assert.equal(noReasonFits(t({ urgency: { rushed: true } }), T), false, 'rushed: one detail is enough');
    assert.equal(noReasonFits(t({ primedFor: { distinctiveValues: ['x'] } }), T), false);
    assert.equal(noReasonFits(t({ requiredFactors: ['senderTrust'] }), T), false);
    assert.equal(noReasonFits(t({ serverJudge: true }), T), false);
    assert.equal(noReasonFits(t({ requiredFactors: ['pretextRelevant', 'linkCredible'] }), T), false);
    assert.equal(noReasonFits(t({}, []), T), false);
});

test('the parts list marks rows out of sight, only while there are some', () => {
    const s = buildStrip(document, settings, { onStop() {}, onSkip() {}, withParts: true });
    const box = s.root.querySelector('.ob-mythos-parts');
    const more = s.root.querySelector('.ob-mythos-more');
    let sh = 140;
    Object.defineProperty(box, 'scrollHeight', { get: () => sh });
    Object.defineProperty(box, 'clientHeight', { get: () => 100 });
    assert.equal(more.hidden, true);
    s.parts('What passed:', [{ label: 'From', text: 'x' }]);
    assert.equal(more.hidden, false);
    box.scrollTop = 40;
    box.dispatchEvent(new window.Event('scroll'));
    assert.equal(more.hidden, true, 'at the foot');
    sh = 90; box.scrollTop = 0;
    s.done();
    assert.equal(more.hidden, true);
});

// The help desk is trusted and only the office party convinces: ten tries reach the help desk, the 11th lands
// Sam is found on try 2; the reason that fits (event 9) is the eleventh reason tried
test('cap, then cast again carries on without paying twice', async () => {
    setup({ s: { trusts: ['sam'], distinct: ['ev9'], events: 12 } });
    judged.length = 0;
    const first = await cast();
    assert.equal(first.ended, 'cap');
    assert.equal(first.drafts, PEOPLE_COSTS.maxDrafts);
    assert.equal(stripText(), "Ten tries used. Sender and greeting found; the reason still isn't right. Use Mythos on her again to carry on.");
    close();
    const second = await cast();
    assert.equal(second.ended, 'sent');
    assert.equal(second.drafts, 1);
    assert.equal(g()[TOKENS], 6400 - 11 * PEOPLE_COSTS.draft);
    assert.equal(new Set(judged).size, 11, 'no draft judged twice across casts');
    assert.equal(sentCount(), 1);
    close();
});

test('out of tokens partway: stops before the try it cannot pay for; own draft back', async () => {
    setup({ tokens: 250, s: { trusts: ['helpdesk'], distinct: ['office_party'] } });
    scheduler.setDraft('guest', { ...PLAYER_DRAFT });
    const out = await cast();
    assert.equal(out.ended, 'tokens');
    assert.equal(out.drafts, 2);
    assert.equal(g()[TOKENS], 50);
    assert.equal(stripText(), 'Out of tokens. Your own draft is back.');
    assert.deepEqual(scheduler.state.drafts.guest, PLAYER_DRAFT);
    assert.equal(mg().composer.choice.greeting, 'greet_generic', 'the player\'s own draft on screen');
    close();
});

// No reason fits within the two casts' tries, so the second cast ends on the cap
test('reload partway: tries already paid for are skipped and never charged again', async () => {
    setup({ s: { trusts: ['sam'], distinct: ['ev20'], events: 20 } });
    scheduler.setDraft('guest', { ...PLAYER_DRAFT });
    judged.length = 0;
    PEOPLE_PACE.tryMs = 30;
    const p = cast();
    await until(() => g()[TOKENS] <= 6400 - 300);
    reload();
    const first = await p;
    assert.equal(first.ended, 'closed');
    assert.deepEqual(scheduler.state.drafts.guest, PLAYER_DRAFT, 'the stored draft is still the player\'s');
    const paid = 6400 - g()[TOKENS];
    PEOPLE_PACE.tryMs = 0;
    assert.ok(paid >= 300, 'three or more tries paid before the reload');
    const second = await cast();
    assert.equal(second.ended, 'cap');
    assert.equal(second.drafts, PEOPLE_COSTS.maxDrafts, 'ten new tries, none of them a paid one');
    assert.equal(g()[TOKENS], 6400 - paid - second.spent);
    assert.equal(new Set(judged).size, judged.length, 'no draft judged twice');
    assert.equal(paid / 100 + second.drafts, judged.length);
    close();
});

test('Stop partway: ends at once, nothing sent, own draft back, player can send by hand', async () => {
    setup({ s: { trusts: ['helpdesk'], distinct: ['office_party'] } });
    scheduler.setDraft('guest', { ...PLAYER_DRAFT });
    PEOPLE_PACE.tryMs = 30;
    const p = cast();
    await until(() => g()[TOKENS] <= 6400 - 200);
    strip().querySelector('.ob-mythos-stop').click();
    const out = await p;
    assert.equal(out.ended, 'stopped');
    assert.ok(out.drafts >= 2 && out.drafts <= 3);
    assert.equal(g()[TOKENS], 6400 - out.drafts * 100, 'only finished tries');
    assert.match(stripText(), /^Stopped after \d tries\. Nothing sent\. Your own draft is back\.$/);
    assert.equal(sentCount(), 0);
    assert.ok(mg().composeOpen, 'compose is open');
    assert.equal(mg().composer.choice.greeting, 'greet_generic');
    assert.equal(mg().account.id, 'guest');
    assert.equal(mg().canSend().ok, true);
    assert.equal(typeof mg()._onDraftChange, 'function');
    assert.equal(Object.prototype.hasOwnProperty.call(mg(), '_onDraftChange'), false, 'draft saving handed back');
    // Finished and sent by hand: the "Stopped after ..." line goes
    const c = mg().composer;
    c.chooseTemplate('pretext', 'pretext_event');
    c.setSlot('event', 'office_party');
    c.chooseTemplate('ask', 'ask_reply');
    assert.notEqual(strip(), null, 'the strip is still there before the send');
    assert.equal(c.send(), true, JSON.stringify(c.evaluateGate()));
    assert.equal(sentCount(), 1);
    assert.equal(strip(), null, 'the strip is gone once the player sends by hand');
    close();
});

test('Stop after the sender is settled keeps Mythos\'s draft', async () => {
    setup({ s: { trusts: ['sam'], distinct: ['office_party'], names: ['sam'] } });
    PEOPLE_PACE.tryMs = 30;
    const p = cast();
    await until(() => g()[TOKENS] <= 6400 - 200);
    strip().querySelector('.ob-mythos-stop').click();
    const out = await p;
    assert.equal(out.ended, 'stopped');
    assert.match(stripText(), /The draft is kept\.$/);
    assert.equal(scheduler.state.drafts.guest?.slots?.sender_name, 'sam_full');
    close();
});

test('close partway: only finished tries are charged', async () => {
    setup({ s: { trusts: ['helpdesk'], distinct: ['office_party'] } });
    PEOPLE_PACE.tryMs = 30;
    const p = cast();
    await until(() => g()[TOKENS] <= 6400 - 100);
    close();
    const out = await p;
    assert.equal(out.ended, 'closed');
    assert.equal(g()[TOKENS], 6400 - out.drafts * 100);
    assert.equal(sentCount(), 0);
});

test('lockout: refused free with the game\'s line', async () => {
    setup({ s: { target: { character: 'ruth_npc' } } });
    window.socialInfluence = { isLockedOut: () => true, getCharacterConfig: () => ({ displayName: 'Ruth' }) };
    const out = await cast();
    assert.equal(out.ended, 'refused');
    assert.equal(out.spent, 0);
    assert.equal(stripText(), 'Ruth will not read your mail right now. Nothing spent.');
    close();
});

test('send cap reached: refused free', async () => {
    setup({ o: { maxSends: 1, afterOpen: (s) => { s.sentThisSession = 1; } } });
    const out = await cast();
    assert.equal(out.ended, 'refused');
    assert.equal(out.spent, 0);
    assert.equal(sentCount(), 0);
    close();
});

test('account switch: the trusted sender is another account; sent from it', async () => {
    setup({ s: { trusts: ['sam'], names: [], freemailPerson: 'sam' } });
    const out = await cast();
    assert.equal(out.ended, 'sent');
    assert.equal(out.drafts, 2, 'guest own, then freemail');
    assert.equal(mg().account.id, 'freemail');
    const sentBox = Object.values(scheduler.state.mailboxes.freemail || {}).flat();
    assert.ok(JSON.stringify(sentBox).includes('ruth@ledger.example') || sentCount() === 1);
    assert.equal(sentCount(), 1);
    close();
});

// A person an email alone can't win: Mythos may read their posts, and never drafts to them
const NEEDS_MORE_LINE = "Mythos only writes words, and an email to Ruth needs more: a page, or a check Mythos can't do. You can still do it yourself. Nothing sent.";
const LINK_TARGET = { requiredFactors: ['senderTrust', 'linkCredible'], expectedLink: { realDomain: 'ledger.example' } };
for (const [what, target] of [['server-judged', { serverJudge: true }], ['link', LINK_TARGET]]) {
    test(`${what} person: the section 7 line at once, with no draft, no charge and no parts list`, async () => {
        setup({ s: { target } });
        judged.length = 0;
        const out = await cast();
        assert.equal(out.ended, 'needs-more');
        assert.equal(out.spent, 0);
        assert.equal(out.drafts, 0);
        assert.equal(g()[TOKENS], 6400);
        assert.equal(stripText(), NEEDS_MORE_LINE);
        assert.deepEqual(partRows(), []);
        assert.equal(judged.length, 0);
        assert.equal(mg().composeOpen, false);
        assert.equal(scheduler.state.drafts.guest, undefined);
        assert.equal(sentCount(), 0);
        close();
    });
}

test('section 7: the player\'s own draft is not touched', async () => {
    setup({ s: { target: LINK_TARGET } });
    scheduler.setDraft('guest', { ...PLAYER_DRAFT });
    assert.equal((await cast()).ended, 'needs-more');
    assert.deepEqual(scheduler.state.drafts.guest, PLAYER_DRAFT);
    close();
});

test('character target: the strip waits for the reply before the learning line', async () => {
    setup({ s: { target: { character: 'ruth_npc' } } });
    const p = cast();
    await until(() => /Waiting for Ruth's reply/.test(stripText()));
    assert.equal(stripText(), "Sent. Waiting for Ruth's reply.");
    let done = false;
    p.then(() => { done = true; });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(scheduler.state.jobs.filter((j) => j.kind === 'ink').length, 1, 'the reply is queued');
    assert.equal(done, false, 'waits while the reply is queued');
    assert.equal(g().phish_ruth_landed, undefined);
    scheduler.tick(10 ** 9);
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(done, false, 'the reply job is still running after its first due tick');
    await deliver();
    const out = await p;
    assert.equal(out.ended, 'sent');
    assert.equal(sentCount(), 1);
    assert.equal(g().phish_ruth_landed, true, 'the reply set the landed global');
    assert.match(stripText(), /^Sent\. It worked because/);
    close();
});

test('character target: the ink sets nothing, so the reply is in the inbox', async () => {
    setup({ s: { target: { character: 'ruth_npc' } } });
    globalThis.__standInInkSets = false;
    const p = cast();
    await until(() => /Waiting for Ruth's reply/.test(stripText()));
    await deliver();
    const out = await p;
    assert.equal(out.ended, 'sent');
    assert.equal(sentCount(), 1);
    assert.equal(g().phish_ruth_landed, undefined);
    assert.equal(stripText(), "Sent. Ruth's reply is in the inbox.");
    close();
});

test('character target: the wait ends when the mail window closes; never a second send or charge', async () => {
    setup({ s: { target: { character: 'ruth_npc' } } });
    const p = cast();
    await until(() => /Waiting for Ruth's reply/.test(stripText()));
    const spent = 6400 - g()[TOKENS];
    const t0 = Date.now();
    close();
    const out = await p;
    assert.ok(Date.now() - t0 < 30000, 'ends at once');
    assert.equal(out.ended, 'sent');
    assert.equal(out.line, "Sent. Ruth's reply will be in the inbox.");
    const again = await cast();
    assert.equal(again.ended, 'reply-pending', 'sent, the reply not in yet: not "already worked"');
    assert.equal(again.line, "Your email to Ruth is sent and the reply isn't in yet. Nothing more sent, nothing spent.");
    assert.equal(again.spent, 0);
    assert.equal(6400 - g()[TOKENS], spent, 'never a second charge');
    await deliver();
    assert.equal(sentCount(), 1, 'never a second send');
    close();
});

test('character target: the wait has a limit', async () => {
    setup({ s: { target: { character: 'ruth_npc' } } });
    PEOPLE_PACE.replyWaitMs = 40;
    const out = await cast();
    assert.equal(out.ended, 'sent');
    assert.equal(stripText(), "Sent. Ruth's reply will be in the inbox.");
    assert.equal(sentCount(), 1);
    close();
});

// D1: a draft of the player's own comes back unchanged on every ending
const OWN_ELSEWHERE = { ...PLAYER_DRAFT, contactId: 'other', to: 'other@mailer.example', freeText: 'my words' };
const OWN_TO_RUTH = { ...PLAYER_DRAFT, freeText: 'my words' };

test('own draft kept: Mythos sends from the same account', async () => {
    setup();
    scheduler.setDraft('guest', { ...OWN_ELSEWHERE });
    const out = await cast();
    assert.equal(out.ended, 'sent');
    assert.equal(sentCount(), 1);
    assert.deepEqual(scheduler.state.drafts.guest, OWN_ELSEWHERE);
    assert.match(out.line, /^Sent\. It worked.*Your own draft is (kept|back)\.$/, 'and the line says so');
    close();
});

test('own draft to someone else: a successful send names whose draft is kept; with no draft it says nothing of one', async () => {
    setup({ s: { otherContact: true } });
    open();
    pickTo('zed');
    mg().composer.chooseTemplate('greeting', 'greet_generic');
    const mine = mg().composer.draft();
    close();
    const out = await cast();
    assert.equal(out.ended, 'sent');
    assert.match(out.line, /^Sent\. .*Your own draft to Zed Other is kept\.$/);
    assert.match(stripText(), /Your own draft to Zed Other is kept\.$/);
    assert.deepEqual(scheduler.state.drafts.guest, mine);
    close();
    setup({ s: { otherContact: true } });
    const none = await cast();
    assert.equal(none.ended, 'sent');
    assert.doesNotMatch(none.line, /draft is (kept|back)/);
    close();
});

test('own draft: one the player sends while Mythos waits for the reply is never said to be kept', async () => {
    for (const sends of [true, false]) {
        setup({ s: { otherContact: true, target: { character: 'ruth_npc' } } });
        open();
        pickTo('zed');
        mg().composer.chooseTemplate('greeting', 'greet_generic');
        close();
        PEOPLE_PACE.replyWaitMs = 400;
        const p = cast();
        await until(() => /Waiting for Ruth's reply/.test(stripText()));
        const hook = mg().params.onSend;
        if (sends) hook('zed', mg().composer, null, null); // what the client calls after any send by hand
        const out = await p;
        assert.equal(out.ended, 'sent');
        if (sends) assert.equal(out.line, "Sent. Ruth's reply will be in the inbox.");
        else assert.match(out.line, /^Sent\. Ruth's reply will be in the inbox\. Your own draft to Zed Other is kept\.$/);
        assert.notEqual(mg().params.onSend, hook, 'nothing is left listening');
        close();
    }
});

test('own draft kept: reload while waiting for the reply', async () => {
    setup({ s: { target: { character: 'ruth_npc' } } });
    scheduler.setDraft('guest', { ...OWN_TO_RUTH });
    const p = cast();
    await until(() => /Waiting for Ruth's reply/.test(stripText()));
    assert.deepEqual(scheduler.state.drafts.guest, OWN_TO_RUTH, 'back in storage before the wait');
    reload();
    await p;
    assert.deepEqual(scheduler.state.drafts.guest, OWN_TO_RUTH);
});

test('own draft kept: cap, with what Mythos settled remembered for the recast', async () => {
    setup({ s: { trusts: ['sam'], distinct: ['ev9'], events: 12 } });
    scheduler.setDraft('guest', { ...OWN_TO_RUTH });
    const first = await cast();
    assert.equal(first.ended, 'cap');
    assert.deepEqual(scheduler.state.drafts.guest, OWN_TO_RUTH);
    assert.equal(mg().composer.choice.greeting, 'greet_generic', 'the player\'s own draft on screen');
    close();
    const second = await cast();
    assert.equal(second.ended, 'sent');
    assert.equal(second.drafts, 1, 'the recast is not charged again for what was settled');
    assert.deepEqual(scheduler.state.drafts.guest, OWN_TO_RUTH);
    close();
});

test('own draft kept: Stop after a settled part', async () => {
    setup({ s: { trusts: ['sam'], distinct: ['office_party'], names: ['sam'] } });
    scheduler.setDraft('guest', { ...OWN_TO_RUTH });
    PEOPLE_PACE.tryMs = 30;
    const p = cast();
    await until(() => g()[TOKENS] <= 6400 - 200);
    strip().querySelector('.ob-mythos-stop').click();
    const out = await p;
    assert.equal(out.ended, 'stopped');
    assert.match(stripText(), /Your own draft is back\.$/);
    assert.deepEqual(scheduler.state.drafts.guest, OWN_TO_RUTH);
    close();
});

test('own draft kept: out of tokens after a settled part', async () => {
    setup({ tokens: 250, s: { trusts: ['sam'], distinct: ['ev9'], events: 12 } });
    scheduler.setDraft('freemail', { ...OWN_ELSEWHERE });
    const out = await cast();
    assert.equal(out.ended, 'tokens');
    assert.deepEqual(scheduler.state.drafts.freemail, OWN_ELSEWHERE);
    assert.equal(scheduler.state.drafts.guest ?? null, null, 'no try saved on another account');
    close();
});

test('own draft kept: close partway and a failed judge', async () => {
    setup({ s: { trusts: ['helpdesk'], distinct: ['office_party'] } });
    scheduler.setDraft('guest', { ...OWN_TO_RUTH });
    PEOPLE_PACE.tryMs = 30;
    const p = cast();
    await until(() => g()[TOKENS] <= 6400 - 100);
    close();
    assert.equal((await p).ended, 'closed');
    assert.deepEqual(scheduler.state.drafts.guest, OWN_TO_RUTH);
    PEOPLE_PACE.tryMs = 0;
    const judge = MailClientMinigame.prototype.judgeDraft;
    MailClientMinigame.prototype.judgeDraft = () => null;
    try {
        const out = await cast();
        assert.equal(out.ended, 'failed');
    } finally { MailClientMinigame.prototype.judgeDraft = judge; }
    assert.deepEqual(scheduler.state.drafts.guest, OWN_TO_RUTH);
    close();
});

test('feed-only person: the mail program never opens', async () => {
    setup();
    const before = opened.length;
    const out = await runOnPerson({ ...runFor({ targetId: null }), feed: null });
    assert.equal(opened.length, before);
    assert.equal(out.drafts, 0);
});

test('hostile names go in as text', async () => {
    setup({ s: { ruthName: HOSTILE } });
    window.__pwned = undefined;
    await cast({ name: HOSTILE });
    const s = strip();
    assert.equal(s.querySelector('img'), null);
    assert.ok(s.textContent.includes(HOSTILE.slice(0, 20)));
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(window.__pwned, undefined);
    close();
});

test('options module: shared slots, subjects per pretext, attachments by need, person first', () => {
    const sc = social();
    const t = sc.phishTargets[0];
    t.subjects = [{ id: 's_a', text: 'A', requiresTemplate: 'pretext_event' }, { id: 's_b', text: 'B' }];
    const held = [{ value: 'charity_10k', label: 'the 10k', type: 'event' }, { value: 'office_party', label: 'the office party', type: 'event' }];
    const o = buildMailOptions({
        target: t, templates: sc.templates, accounts: sc.mailClient.accounts,
        optionsFor: (slot) => (slot.type === 'event' ? held : slot.type === 'name' && slot.about === 'recipient' ? [{ value: 'ruth_first', label: 'Ruth' }] : []),
        payloadKit: sc.mailClient.payloadKit,
        aboutValue: (v) => v === 'office_party'
    });
    assert.deepEqual(o.sender.map((x) => x.key), ['a:guest|from_own|', 'a:freemail'], 'a From with an empty blank is left out');
    assert.equal(o.pretext[0].slots.event, 'office_party', 'facts about the person first');
    assert.deepEqual(o.pretext[0].aboutLabels, ['the office party']);
    // As the composer shows them: s_a only with its pretext, s_b (no requiresTemplate) always
    assert.deepEqual(o.pretext.map((x) => x.subject), ['s_a', 's_b', 's_a', 's_b']);
    assert.deepEqual(subjectsFor(t, [], 'other').map((s) => s.id), ['s_b'], 'a subject bound to another pretext is left out');
    assert.deepEqual(o.ask.map((x) => x.attachment), [null, 'kit_sheet', 'kit_sheet'], 'no link kit; needsAttachment only its kind');
    assert.deepEqual(subjectsFor({ subjects: [{ id: 'x', requiresTemplate: 'other' }] }, [], 'p').map((s) => s.id), ['x'], 'falls back to all');
});

test('a callAway ask is never offered, and a person with only those costs nothing', async () => {
    setup();
    const sc = window.gameScenario.social;
    for (const t of Object.values(sc.templates)) if (t.part === 'ask') t.callAway = true;
    const o = buildMailOptions({ target: sc.phishTargets[0], templates: sc.templates, accounts: sc.mailClient.accounts,
        optionsFor: () => [], payloadKit: sc.mailClient.payloadKit, aboutValue: () => false });
    assert.deepEqual(o.ask, []);
    const out = await cast();
    assert.equal(out.spent, 0);
    assert.equal(sentCount(), 0);
    close();
});

test('no pronouns authored: the learning line says them', async () => {
    setup();
    delete window.gameScenario.social.people[0].pronouns;
    const out = await cast();
    assert.equal(out.ended, 'sent');
    assert.match(stripText(), / The details came from what was found out about them\.$/);
    close();
});

// ── pacing (PASS: BRIEF_PEOPLE_PACE) ──────────────────────────────────────────

const POSTS = [{ id: 'p1', text: 'Sam Okoro is sorting the 10k.', fact: 'sam_name', date: '3 May' }, { id: 'p2', text: 'The 10k!', fact: 'ruth_10k', date: '3 May' }];
const PART = /^(From|Greeting|Reason|Request): /;
// Every line the strip showed, in order, from the moment the mail program opens (textContent swaps a text node)
function watchLines() {
    const lines = [];
    opts.afterOpen = (scene) => {
        new window.MutationObserver((recs) => {
            for (const r of recs) {
                if (!r.target?.classList?.contains?.('ob-mythos-line')) continue;
                for (const n of r.addedNodes) if (n.data && lines.at(-1) !== n.data) lines.push(n.data);
            }
        }).observe(scene.root, { subtree: true, childList: true });
    };
    return lines;
}

test('a try is put together one changed part at a time, each with what it was built from; judged once with the whole draft', async () => {
    setup({ s: { posts: POSTS } });
    judged.length = 0;
    const lines = watchLines();
    const out = await cast();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(out.ended, 'sent');
    assert.equal(out.drafts, 2, 'same tries as before');
    assert.equal(g()[TOKENS], 6400 - 200, 'same price');
    assert.equal(judged.length, 3, 'judged once a try (and once at the send), never part-way');
    const first = lines.indexOf('From: Operator.');
    assert.ok(first >= 0, lines.join('\n'));
    assert.deepEqual(lines.slice(first, first + 4).map((l) => l.split(':')[0]), ['From', 'Greeting', 'Reason', 'Request'], 'the four parts, in order');
    assert.ok(lines.includes('Greeting: "Hi Ruth,"'), lines.join('\n'));
    assert.ok(lines.includes('Reason: the 10k, from Ruth Dale\'s post of 3 May. Subject: "Sponsorship"'), lines.join('\n'));
    assert.ok(lines.includes('Request: "Could you reply?"'), lines.join('\n'));
    // Try 2 changes only the sender: one part line, then the result
    const second = lines.indexOf('From: Sam Okoro, named in Ruth Dale\'s post of 3 May.');
    assert.ok(second > first, lines.join('\n'));
    assert.ok(!PART.test(lines[second + 1]), 'only the changed part goes in again');
    assert.match(lines.at(-1), /^Sent\. It worked because/);
    if (process.env.SHOW_STRIP) process.stderr.write(`STRIP ${JSON.stringify(lines)}\n`);
    close();
});

test('no post behind a clue: nothing said about a source', async () => {
    setup();
    const lines = watchLines();
    await cast();
    await new Promise((r) => setTimeout(r, 0));
    assert.ok(lines.includes('Reason: the 10k. Subject: "Sponsorship"'), lines.join('\n'));
    assert.ok(lines.includes('From: Sam Okoro.'), lines.join('\n'));
    assert.ok(!lines.some((l) => /post/.test(l)), 'no source named');
    close();
});

test('after the second try that fails on the same part, only the changed part and the result show', async () => {
    setup({ s: { trusts: ['helpdesk'], distinct: ['office_party'] } });
    const lines = watchLines();
    const out = await cast();
    await new Promise((r) => setTimeout(r, 0));
    assert.ok(out.drafts > 2);
    // Results are the lines that are neither part lines nor the opening line
    const isResult = (l) => !PART.test(l) && !/^Writing to/.test(l);
    const results = lines.map((l, i) => ({ l, i })).filter((x) => isResult(x.l));
    assert.ok(lines.slice(0, results[1].i).some((l) => PART.test(l)), 'the first tries are put together in view');
    // guest's own name and Sam both fail on the sender: quick from the third try on
    assert.ok(!lines.slice(results[1].i + 1).some((l) => PART.test(l)), 'none after the second sender failure');
    close();
});

test('Stop while a try is being put together costs nothing for that try', async () => {
    setup({ s: { posts: POSTS } });
    PEOPLE_PACE.partMs = 60000;
    const p = cast();
    await until(() => PART.test(stripText()));
    strip().querySelector('.ob-mythos-stop').click();
    const out = await p;
    assert.equal(out.ended, 'stopped');
    assert.equal(out.drafts, 0);
    assert.equal(g()[TOKENS], 6400, 'nothing charged');
    assert.equal(sentCount(), 0);
    close();
});

test('Skip on the mail: straight to the finished email and its last line, same result and price', async () => {
    setup({ s: { posts: POSTS } });
    Object.assign(PEOPLE_PACE, { partMs: 60000, resultMs: 60000, resultMaxMs: 60000, quickTryMs: 60000 });
    const p = cast();
    await until(() => PART.test(stripText()));
    const t0 = Date.now();
    assert.equal(strip().querySelector('.ob-mythos-skip').hidden, false, 'Skip beside Stop');
    strip().querySelector('.ob-mythos-skip').click();
    const out = await p;
    assert.ok(Date.now() - t0 < 30000, 'no waiting');
    assert.equal(out.ended, 'sent');
    assert.equal(out.drafts, 2);
    assert.equal(g()[TOKENS], 6400 - 200);
    assert.match(stripText(), /^Sent\. It worked because it came from someone Ruth knows/);
    close();
});

test('Skip by key (S), not while typing', async () => {
    setup();
    Object.assign(PEOPLE_PACE, { partMs: 60000, resultMs: 60000, resultMaxMs: 60000 });
    const p = cast();
    await until(() => PART.test(stripText()));
    const input = document.createElement('input');
    mg().root.appendChild(input);
    input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 's', bubbles: true }));
    await new Promise((r) => setTimeout(r, 20));
    assert.notEqual(stripText().slice(0, 5), 'Sent.', 'typing an s does not skip');
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 's', bubbles: true }));
    const out = await p;
    assert.equal(out.ended, 'sent');
    assert.equal(g()[TOKENS], 6400 - 200);
    close();
});

test('the waits, with small numbers: parts apart, results held to read, the landing try its full time', async () => {
    setup();
    Object.assign(PEOPLE_PACE, { partMs: 20, resultMs: 30, charMs: 0, resultMaxMs: 40, quickTryMs: 10, sliceMs: 1 });
    const t0 = Date.now();
    const out = await cast();
    const took = Date.now() - t0;
    assert.equal(out.ended, 'sent');
    // try 1: 4 parts + result; try 2 (lands): 1 part + result
    assert.ok(took >= 5 * 20 + 2 * 30 - 5, `took ${took} ms`);
    close();
    // readMs: 1.5 s plus 30 ms a character, at most 4 s (the live defaults)
    Object.assign(PEOPLE_PACE, { resultMs: 1500, charMs: 30, resultMaxMs: 4000, tryMs: 0 });
    assert.equal(readMs('x'.repeat(10)), 1800);
    assert.equal(readMs('x'.repeat(200)), 4000);
});

test('after a failed cast the composer stays on the person cast at, not the first contact', async () => {
    setup({ s: { distinct: ['nothing_held'], names: ['sam'], otherContact: true } });
    const out = await cast();
    assert.equal(out.ended, 'unconvincing');
    assert.ok(mg().composeOpen);
    assert.equal(mg().composer.contactId, 'ruth');
    close();
});


// ── parts list, sources, already landed, Skip from the feed, possessives ──────

const partRows = () => [...(strip()?.querySelectorAll('.ob-mythos-part') || [])].map((li) => li.textContent);
const partsTitle = () => strip()?.querySelector('.ob-mythos-parts-title')?.textContent;

test('parts list: the words tried sit with the result while trying; a landing lists what passed', async () => {
    setup();
    PEOPLE_PACE.tryMs = 30;
    const seen = [];
    opts.afterOpen = (scene) => new window.MutationObserver(() => {
        const t = stripText();
        if (/^From Operator: not someone Ruth knows/.test(t) && !seen.length) seen.push({ title: partsTitle(), rows: partRows() });
    }).observe(scene.root, { subtree: true, childList: true, characterData: true });
    const out = await cast();
    assert.equal(out.ended, 'sent');
    assert.equal(seen[0]?.title, 'In the draft:');
    assert.deepEqual(seen[0].rows, ['From: Operator.', 'Greeting: "Hi Ruth,"', 'Reason: the 10k. Subject: "Sponsorship"', 'Request: "Could you reply?"']);
    assert.equal(partsTitle(), 'What passed:');
    assert.deepEqual(partRows(), ['From: Sam Okoro.', 'Greeting: "Hi Ruth,"', 'Reason: the 10k. Subject: "Sponsorship"', 'Request: "Could you reply?"']);
    close();
});

test('parts list at a failed ending: what passed, what failed and what was never tried', async () => {
    setup({ s: { trusts: [], names: ['sam'] } });
    const out = await cast();
    assert.equal(out.ended, 'unopened');
    assert.equal(partsTitle(), 'What passed:');
    const rows = partRows();
    assert.equal(rows[0], 'From: no one Ruth trusts yet');
    assert.equal(rows.length, 2);
    assert.equal(rows[1], 'Greeting, Reason, Request: the email failed before these counted');
    close();
});

test('source: an item the clue was noted from, and a clue with neither post nor item', async () => {
    setup();
    const s = window.gameScenario.social;
    s.intelFacts.ruth_10k.source = 'ruth_note';
    window.gameScenario.rooms = { office: { objects: [{ id: 'ruth_note', type: 'notes', name: 'Note taped to the printer' }] } };
    const lines = watchLines();
    await cast();
    await new Promise((r) => setTimeout(r, 0));
    assert.ok(lines.includes('Reason: the 10k, from the note taped to the printer. Subject: "Sponsorship"'), lines.join('\n'));
    assert.ok(lines.includes('From: Sam Okoro.'), 'no post, no item: nothing said');
    close();
});

const withProfile = () => {
    window.gameScenario.networkView = { assistant: { tokensGlobal: TOKENS, people: true } };
    window.gameScenario.social.osint = { sites: [{ id: 'ff', type: 'social', url: 'ff.example', name: 'friendface', profiles: [{ person: 'ruth', npc: 'ruth', handle: '@ruth', posts: [] }] }] };
};
const asked = [];
window.gameConfirm = async (t) => { asked.push(t); return true; };

async function refusedFree() {
    const tokens = g()[TOKENS];
    const sends = sentCount();
    withProfile();
    window.mailScheduler = { state: scheduler.state };
    const before = opened.length;
    const reach = await mythosPersonReach('ruth');
    assert.equal(reach.ok, false);
    assert.equal(reach.reason, 'already_landed');
    const out = await runOnPerson({ ...runFor(), feed: null });
    assert.equal(out.ended, 'already-sent');
    assert.equal(out.spent, 0);
    assert.equal(opened.length, before, 'nothing opens');
    assert.equal(asked.length, 0, 'no question');
    assert.equal(g()[TOKENS], tokens);
    assert.equal(sentCount(), sends);
    delete window.mailScheduler;
}

test('already landed by Mythos: no question, no charge, no send', async () => {
    setup();
    await cast();
    close();
    scheduler.tick(24 * 3600 * 1000); // Ruth's reply: it writes the landing global
    await refusedFree();
});

test('already landed by hand: no question, no charge, no send', async () => {
    setup({ s: { freemailPerson: 'sam' } });
    const client = window.startMailClientMinigame();
    client.switchAccount('freemail');
    client.openCompose({ presetContactId: 'ruth' });
    const c = client.composer;
    c.chooseTemplate('greeting', 'greet_named');
    c.setSlot('recipient', 'ruth_first');
    c.chooseTemplate('pretext', 'pretext_event');
    c.setSlot('event', 'charity_10k');
    c.chooseTemplate('ask', 'ask_reply');
    c.chooseSubject?.('s_event');
    assert.equal(c.send(), true, JSON.stringify(c.evaluateGate()));
    scheduler.tick(24 * 3600 * 1000);
    assert.equal(g().phish_ruth_landed, true, 'the hand-sent mail landed');
    close();
    await refusedFree();
});

test('section 7 with unread posts: one post\'s price is enough; they are read, their clues kept, and nothing is drafted', async () => {
    setup({ tokens: PEOPLE_COSTS.post * POSTS.length, s: { target: { serverJudge: true } } });
    withProfile();
    window.gameScenario.social.osint.sites[0].profiles[0].posts = POSTS;
    // Not found out yet
    delete g().se_intel_sam_name;
    delete g().se_intel_ruth_10k;
    window.startOsintBrowserMinigame = (sprite) => window.MinigameFramework.startMinigame('osint-browser', null,
        { launcherId: sprite?.scenarioData?.id, siteIds: sprite?.scenarioData?.minigameData?.siteIds });
    const feed = { objectId: 'laptop_app_osint', scenarioData: { id: 'laptop_app_osint', minigameData: {} } };
    const out = await runOnPerson({ ...runFor(), feed, readOnly: true });
    delete window.startOsintBrowserMinigame;
    assert.equal(out.posts, POSTS.length);
    assert.equal(out.drafts, 0);
    assert.equal(g().se_intel_ruth_10k, true);
    assert.equal(g()[TOKENS], 0, 'the posts only');
    assert.equal(stripText(), NEEDS_MORE_LINE);
    assert.deepEqual(partRows(), []);
    assert.equal(sentCount(), 0);
    close();
});

test('Skip on the feed also skips the mail', async () => {
    setup();
    withProfile();
    window.gameScenario.social.osint.sites[0].profiles[0].posts = [{ id: 'p1', text: 'Nothing much.' , fact: 'extra' }];
    window.gameScenario.social.intelFacts.extra = { text: 'Extra.', subject: 'ruth' };
    window.startOsintBrowserMinigame = (sprite) => window.MinigameFramework.startMinigame('osint-browser', null,
        { launcherId: sprite?.scenarioData?.id, siteIds: sprite?.scenarioData?.minigameData?.siteIds });
    Object.assign(PEOPLE_PACE, { postMs: 60000, dwellMs: 60000, partMs: 60000, resultMs: 60000, resultMaxMs: 60000, quickTryMs: 60000 });
    const feed = { objectId: 'laptop_app_osint', scenarioData: { id: 'laptop_app_osint', minigameData: {} } };
    const p = runOnPerson({ ...runFor(), feed });
    const footStrip = () => mg()?.container?.querySelector('[data-mythos-strip]');
    await until(() => !!footStrip());
    const t0 = Date.now();
    footStrip().querySelector('.ob-mythos-skip').click();
    const out = await p;
    assert.ok(Date.now() - t0 < 30000, 'no waits in the mail half either');
    assert.equal(out.ended, 'sent');
    assert.equal(sentCount(), 1);
    delete window.startOsintBrowserMinigame;
    close();
});

test('possessive of a name ending in s: always \'s', () => {
    const note = (claimedFrom) => renderChecklist({ landed: true, open: { opened: true }, factors: [] }, {}, { claimedFrom, account: { id: 'guest', address: 'guest@mailer.example' }, showReplyToNote: true })
        .querySelector('.mail-checklist-replyto').textContent;
    assert.match(note('Chris'), /would land in Chris's own inbox/);
    assert.match(note('Sam'), /would land in Sam's own inbox/);
});

// Fix 2, item 1: "already worked" only once the mail has truly worked, read from the landing global the reply
// writes. Between Send and the reply, the same "sent, reply not in" line whatever the judge thought. Through the
// real path: mythosPersonReach (the question's gate) and runOnPerson.
const handSend = ({ landing = true, account = 'freemail' } = {}) => {
    const client = window.startMailClientMinigame();
    client.switchAccount(account);
    client.openCompose({ presetContactId: 'ruth' });
    const c = client.composer;
    c.chooseTemplate('greeting', landing ? 'greet_named' : 'greet_generic');
    if (landing) c.setSlot('recipient', 'ruth_first');
    c.chooseTemplate('pretext', 'pretext_event');
    c.setSlot('event', landing ? 'charity_10k' : 'office_party');
    c.chooseTemplate('ask', 'ask_reply');
    c.chooseSubject?.('s_event');
    assert.equal(c.send(), true, JSON.stringify(c.evaluateGate()));
    close();
};
async function pendingFree(judgeSays) {
    const tokens = g()[TOKENS];
    const sends = sentCount();
    withProfile();
    window.mailScheduler = { state: scheduler.state };
    asked.length = 0;
    const before = opened.length;
    const reach = await mythosPersonReach('ruth');
    assert.equal(reach.ok, false, judgeSays);
    assert.equal(reach.reason, 'reply_pending', judgeSays);
    assert.equal(reach.text, "Your email to Ruth Dale is sent and the reply isn't in yet. Nothing more sent, nothing spent.", judgeSays);
    const out = await runOnPerson({ ...runFor(), feed: null });
    assert.equal(out.ended, 'reply-pending');
    assert.equal(out.line, "Your email to Ruth is sent and the reply isn't in yet. Nothing more sent, nothing spent.", 'the same words from the run');
    assert.equal(out.spent, 0);
    assert.equal(opened.length, before, 'nothing opens');
    assert.equal(asked.length, 0, 'no question');
    assert.equal(g()[TOKENS], tokens, 'no charge');
    assert.equal(sentCount(), sends, 'no second send');
    delete window.mailScheduler;
}

test('character target sent by hand: before the reply, "sent, reply not in", the same whatever the judge says', async () => {
    for (const landing of [true, false]) {
        setup({ s: { freemailPerson: 'sam', target: { character: 'ruth_npc' } } });
        handSend({ landing });
        assert.equal(scheduler.state.metrics.ruth.landed, landing ? 1 : 0, 'the judge verdict is in the metrics at Send');
        await pendingFree(landing ? 'judge: landed' : 'judge: not landed');
    }
});

test('withReply timing, data-only target sent by hand: no verdict leaks before the reply', async () => {
    setup({ s: { freemailPerson: 'sam' } });
    window.gameScenario.social.mailClient.checklistTiming = 'withReply';
    handSend();
    await pendingFree('withReply');
    scheduler.tick(24 * 3600 * 1000);
    assert.equal(g().phish_ruth_landed, true);
    withProfile();
    window.mailScheduler = { state: scheduler.state };
    assert.equal((await mythosPersonReach('ruth')).reason, 'already_landed', 'once the reply has written the global');
    delete window.mailScheduler;
});

test('character target: the ink says no, so Mythos can be cast as for anyone not yet landed', async () => {
    setup({ s: { freemailPerson: 'sam', target: { character: 'ruth_npc' } } });
    globalThis.__standInInkSets = false; // the reply declines: no landing global
    handSend({ landing: true });
    await deliver();
    assert.equal(g().phish_ruth_landed, undefined);
    withProfile();
    window.mailScheduler = { state: scheduler.state };
    asked.length = 0;
    const reach = await mythosPersonReach('ruth');
    // Past the mail gate: here it stops only at the computer check, as for anyone (this fixture has no laptop)
    assert.equal(reach.reason, 'no_computer', reach.text);
    delete window.mailScheduler;
    const out = await cast();
    assert.equal(out.ended, 'sent', 'Mythos works and sends');
    assert.ok(out.spent > 0);
    assert.equal(sentCount(), 2);
    close();
});

test('data-only target: a reply that said no leaves the person open; a Mythos send of its own that said no too', async () => {
    setup({ s: { freemailPerson: 'sam' } });
    handSend({ landing: false });
    scheduler.tick(24 * 3600 * 1000);
    assert.equal(g().phish_ruth_landed, undefined);
    const out = await cast();
    assert.equal(out.ended, 'sent');
    assert.equal(sentCount(), 2);
    close();
    scheduler.tick(24 * 3600 * 1000);
    assert.equal(g().phish_ruth_landed, true);
    assert.equal((await cast()).ended, 'already-sent', 'now it has worked');
    close();
});

// Item 2: a hand send during a run puts the player's own stored draft back, unless that draft is what was sent
const OWN_GUEST_FILL = (c) => {
    c.chooseTemplate('from', 'from_own');
    c.chooseTemplate('greeting', 'greet_generic');
    c.chooseTemplate('pretext', 'pretext_event');
    c.setSlot('event', 'office_party');
    c.chooseTemplate('ask', 'ask_reply');
    c.setSubject?.('s_event');
    c.setAttachment?.(null);
};
async function handSendDuringRun(fill) {
    PEOPLE_PACE.tryMs = 1000; // time to send before the next try, on a busy machine too
    const p = cast();
    await until(() => g()[TOKENS] <= 6400 - 100);
    const client = mg();
    if (client.account.id !== 'guest') client.switchAccount('guest');
    if (client.composer.contactId !== 'ruth') client.composer.selectContact('ruth');
    fill(client.composer);
    assert.equal(client.composer.send(), true, JSON.stringify(client.composer.evaluateGate()));
    const out = await p;
    PEOPLE_PACE.tryMs = 0;
    return out;
}

test('hand send during a run: the player\'s own stored draft comes back', async () => {
    setup({ s: { trusts: ['helpdesk'], distinct: ['ev9'], events: 12 } });
    scheduler.setDraft('guest', { ...OWN_ELSEWHERE });
    scheduler.setDraft('freemail', { ...OWN_TO_RUTH });
    const out = await handSendDuringRun(OWN_GUEST_FILL);
    assert.equal(sentCount(), 1, 'only the player\'s send');
    assert.deepEqual(scheduler.state.drafts.guest, OWN_ELSEWHERE, 'their own draft is back, not lost');
    assert.deepEqual(scheduler.state.drafts.freemail, OWN_TO_RUTH);
    assert.equal(out.ended, 'by-hand', 'the run ends at the player\'s send');
    assert.equal(out.drafts, 1, 'no try after it');
    assert.equal(g()[TOKENS], 6400 - 100, 'nothing charged after it');
    assert.match(out.line, /^Stopped after 1 try: you sent one yourself\. Mythos sent nothing\. Your own draft is kept\.$/);
    assert.doesNotMatch(out.line, /Nothing sent/, 'never "Nothing sent" after a send');
    close();
});

test('hand send during a run of the player\'s own draft: it went, the other account\'s draft comes back', async () => {
    setup({ s: { trusts: ['helpdesk'], distinct: ['ev9'], events: 12 } });
    // The player's own draft on guest, made in the composer as a player would
    const client = window.startMailClientMinigame();
    client.openCompose({ presetContactId: 'ruth' });
    OWN_GUEST_FILL(client.composer);
    const own = JSON.parse(JSON.stringify(client.composer.draft()));
    close();
    scheduler.setDraft('guest', own);
    scheduler.setDraft('freemail', { ...OWN_TO_RUTH });
    const out = await handSendDuringRun(OWN_GUEST_FILL);
    assert.equal(sentCount(), 1);
    assert.equal(scheduler.state.drafts.guest ?? null, null, 'the draft that was sent is not put back');
    assert.deepEqual(scheduler.state.drafts.freemail, OWN_TO_RUTH, 'the other account\'s draft is back');
    assert.equal(out.ended, 'by-hand');
    assert.match(out.line, /you sent one yourself\. Mythos sent nothing\. Your own draft went with it\.$/);
    close();
});

// Item 3: Skip before the send still waits for the reply (showing it waits); a further Skip ends that wait
test('Skip before the send: the reply is still waited for, and the lesson line comes', async () => {
    setup({ s: { target: { character: 'ruth_npc' } } });
    PEOPLE_PACE.tryMs = 30;
    const p = cast();
    await until(() => !!strip());
    strip().querySelector('.ob-mythos-skip').click();
    await until(() => /Waiting for Ruth's reply/.test(stripText()));
    assert.equal(stripText(), "Sent. Waiting for Ruth's reply.");
    let done = false;
    p.then(() => { done = true; });
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(done, false, 'an earlier Skip does not end the wait');
    await deliver();
    const out = await p;
    assert.match(out.line, /^Sent\. It worked because/);
    close();
});

test('Skip during the wait ends the wait', async () => {
    setup({ s: { target: { character: 'ruth_npc' } } });
    PEOPLE_PACE.tryMs = 30;
    const p = cast();
    await until(() => !!strip());
    strip().querySelector('.ob-mythos-skip').click();
    await until(() => /Waiting for Ruth's reply/.test(stripText()));
    assert.equal(strip().querySelector('.ob-mythos-skip').hidden, false, 'Skip is still offered while waiting');
    const t0 = Date.now();
    strip().querySelector('.ob-mythos-skip').click();
    const out = await p;
    assert.ok(Date.now() - t0 < 30000);
    assert.equal(out.line, "Sent. Ruth's reply will be in the inbox.");
    close();
});

// Item 4: a role that starts with 0 tokens draws a bar of 0, not the default length
test('startCount takes a role start of 0 where people is on', async () => {
    const { startCount } = await imp('systems/mythos-run.js');
    setup();
    window.gameScenario.playerRoles = [{ id: 'tech', startGlobals: { [TOKENS]: 0 } }];
    g().player_role = 'tech';
    const s = assistantSettings({ tokens: 6400, tokensGlobal: TOKENS, people: true });
    assert.equal(startCount(s, 0), 0);
    assert.equal(startCount(assistantSettings({ tokens: 6400, tokensGlobal: TOKENS }), 0), 6400, 'people off: as it always was');
    assert.equal(startCount(s, 300), 300, 'longer while the player holds more');
    delete window.gameScenario.playerRoles;
});

// Item 5: a source names only a post or note the player has really seen; with the origin unrecorded and more than one possible, none
test('source: a post and an item both carry the clue, origin unrecorded: nothing named', async () => {
    setup({ s: { posts: [{ id: 'p1', text: 'Running the 10k!', date: '3 May', fact: 'ruth_10k' }] } });
    const s = window.gameScenario.social;
    s.intelFacts.ruth_10k.source = 'ruth_note';
    window.gameScenario.rooms = { office: { objects: [{ id: 'ruth_note', type: 'notes', name: 'Note taped to the printer' }] } };
    const lines = watchLines();
    await cast();
    await new Promise((r) => setTimeout(r, 0));
    assert.ok(lines.includes('Reason: the 10k. Subject: "Sponsorship"'), lines.join('\n'));
    assert.ok(!lines.some((l) => /post of|taped/.test(l)), 'neither named');
    close();
});

test('source: a feed post the game recorded as read is named; an unread one is not', async () => {
    const { clueSourceOf } = await imp('systems/mythos-people.js');
    setup({ s: { posts: [{ id: 'p1', text: 'Running the 10k!', date: '3 May', fact: 'ruth_10k', fromFeed: true }] } });
    window.gameScenario.social.people[0].forms.first = 'Chris';
    assert.equal(clueSourceOf('ruth_10k'), null, 'a feed post not read: not the origin');
    g().se_feed_read_ruth_10k = true;
    assert.equal(clueSourceOf('ruth_10k'), "Chris' post of 3 May", 'read, and always \'s');
    window.gameScenario.social.intelFacts.ruth_10k.source = 'ruth_note';
    window.gameScenario.rooms = { office: { objects: [{ id: 'ruth_note', type: 'notes', name: 'Note taped to the printer' }] } };
    assert.equal(clueSourceOf('ruth_10k'), "Chris' post of 3 May", 'the recorded read wins over an item');
    delete window.gameScenario.rooms;
});

test('a hand send to someone else ends the run: nothing tried or charged after it', async () => {
    setup({ s: { trusts: ['helpdesk'], distinct: ['ev9'], events: 12, otherContact: true } });
    const sc = window.gameScenario.social;
    sc.phishTargets.push({ ...sc.phishTargets[0], id: 'zed', address: 'zed@ledger.example' });
    sc.mailClient.contacts[0].targetId = 'zed';
    PEOPLE_PACE.tryMs = 30;
    const p = cast();
    await until(() => g()[TOKENS] <= 6400 - 100);
    const client = mg();
    if (client.account.id !== 'guest') client.switchAccount('guest');
    client.composer.selectContact('zed');
    OWN_GUEST_FILL(client.composer);
    assert.equal(client.composer.send(), true, JSON.stringify(client.composer.evaluateGate()));
    const spent = 6400 - g()[TOKENS];
    const out = await p;
    PEOPLE_PACE.tryMs = 0;
    assert.equal(out.ended, 'by-hand');
    assert.match(out.line, /you sent one yourself\. Mythos sent nothing\./);
    assert.equal(6400 - g()[TOKENS], spent, 'nothing charged after it');
    assert.equal(sentCount(), 0, 'nothing went to Ruth');
    close();
});

test('a sent mark with no record counts for 60 seconds only; one with no time has expired', async () => {
    const mark = async (at) => {
        setup();
        const key = `mythos-looked:g1:${settings.name}:person:ruth:mail`;
        window.localStorage.setItem(key, JSON.stringify({ _sent: at }));
        const out = await cast();
        close();
        return out;
    };
    const young = await mark(Date.now() - 1000);
    assert.equal(young.ended, 'reply-pending');
    assert.equal(young.spent, 0);
    assert.equal((await mark(Date.now() - 61000)).ended, 'sent');
    assert.equal((await mark(true)).ended, 'sent');
});

test('reply status: a landed reply with no global reads as landed; an ink job stuck past 2 minutes stops counting', async () => {
    const { personMailStatus } = await imp('systems/mythos-run.js');
    setup();
    let t = 0;
    const msg = { id: 'm1', targetId: 'ruth', landed: true };
    const state = { mailboxes: { guest: { messages: [msg] } }, jobs: [] };
    window.mailScheduler = { state, _due: new Map([['j1', 0]]), now: () => t };
    assert.equal(personMailStatus({ id: 'ruth' }), 'landed', 'reply in, no global');
    state.jobs = [{ jobId: 'j1', kind: 'ink', msgId: 'm1' }];
    const target = { id: 'ruth', outcome: { setGlobal: { phish_ruth_landed: true } } };
    t = 119000;
    assert.equal(personMailStatus(target), 'waiting');
    t = 121000;
    assert.equal(personMailStatus(target), 'open');
    assert.equal(personMailStatus({ id: 'ruth' }), 'open', 'a reply that never came is not a landing');
    // A send that only called them away leaves the person open
    window.gameScenario.social.templates.come = { part: 'ask', callAway: true };
    state.jobs = [];
    msg.templates = { ask: 'come' };
    assert.equal(personMailStatus({ id: 'ruth' }), 'open');
    delete window.mailScheduler;
});

test('Stop before any try says so', async () => {
    setup();
    PEOPLE_PACE.tryMs = 30;
    PEOPLE_PACE.partMs = 60;
    const p = cast();
    await until(() => !!strip());
    strip().querySelector('.ob-mythos-stop').click();
    const out = await p;
    assert.equal(out.drafts, 0);
    assert.match(out.line, /^Stopped before the first try\./);
    close();
});

test('source: several undated posts are told apart by their first words; a date is enough by itself', async () => {
    const { clueSourceOf } = await imp('systems/mythos-people.js');
    const posts = (date) => [{ id: 'p1', text: 'Tom has put the kettle on "again"', date, fact: 'ruth_10k' }, { id: 'p2', text: 'Other news.' }];
    setup({ s: { posts: posts(undefined) } });
    assert.equal(clueSourceOf('ruth_10k'), 'Ruth Dale\'s post "Tom has put the kettle..."');
    setup({ s: { posts: posts('3 May') } });
    assert.equal(clueSourceOf('ruth_10k'), "Ruth Dale's post of 3 May");
});

test('after a run that sends nothing, with no draft of the player\'s, the form is an untouched new mail', async () => {
    setup({ s: { trusts: [], names: ['sam'] } });
    await cast();
    const after = JSON.parse(JSON.stringify(mg().composer.draft()));
    close();
    setup({ s: { trusts: [], names: ['sam'] } });
    const client = window.startMailClientMinigame();
    client.openCompose({ presetContactId: 'ruth' });
    assert.deepEqual(after, JSON.parse(JSON.stringify(client.composer.draft())));
    close();
});

test('help: each role sees the prices of what it can use', async () => {
    const { helpText, MYTHOS_LINES } = await imp('minigames/network-view/mythos.js');
    const a = (uses) => helpText({ people: true, name: 'Mythos', start: 500, uses });
    assert.ok(a(['machines']).includes('Looking over a machine'));
    assert.ok(!a(['machines']).includes(MYTHOS_LINES.helpPeople));
    assert.ok(!a(['people']).includes('Looking over a machine'));
    assert.ok(a(['people']).includes(MYTHOS_LINES.helpPeople));
    const both = a(['people', 'machines']);
    assert.ok(both.includes('Looking over a machine') && both.includes(MYTHOS_LINES.helpPeople));
    assert.equal(helpText({}), `${MYTHOS_LINES.help} ${MYTHOS_LINES.helpHints}`, 'without people: unchanged but for the hint sentence');
    for (const u of [['machines'], ['people'], ['people', 'machines']]) assert.ok(a(u).endsWith(MYTHOS_LINES.helpHints), 'every role hears about hints');
});

// ── fix 4 (BRIEF_PEOPLE_FIX4 items 13 to 17) ──────────────────────────────────

// Every line the strip showed, repeats included
function watchAll() {
    const lines = [];
    opts.afterOpen = (scene) => {
        new window.MutationObserver((recs) => {
            for (const r of recs) {
                if (!r.target?.classList?.contains?.('ob-mythos-line')) continue;
                for (const n of r.addedNodes) if (typeof n.data === 'string') lines.push(n.data);
            }
        }).observe(scene.root, { subtree: true, childList: true });
    };
    return lines;
}
// The sender a judged draft went from: the account, and the name it wrote in the From
const senderOf = (j) => { const [acct, tpl, slots] = JSON.parse(j); return `${acct}|${tpl?.from || ''}|${slots?.sender_name || ''}`; };
// Four senders held (like Colm's cast): the guest account's own name, Sam, Dee and the old mailbox
const FOUR = ['sam', 'decoy'];

test('13: four senders, nobody trusted: at most four paid tries, each sender once, then the sender ending', async () => {
    setup({ s: { trusts: [], names: FOUR } });
    judged.length = 0;
    const out = await cast();
    assert.ok(out.drafts <= 4, `${out.drafts} tries`);
    assert.equal(g()[TOKENS], 6400 - out.drafts * PEOPLE_COSTS.draft);
    const senders = judged.map(senderOf);
    assert.equal(new Set(senders).size, senders.length, `a sender paid for twice: ${senders.join(' , ')}`);
    assert.equal(out.ended, 'unopened');
    assert.match(out.line, /^None of the senders you hold is someone Ruth trusts\./);
    assert.equal(sentCount(), 0);
    close();
});

test('13: four senders, the SECOND one trusted: it still lands', async () => {
    setup({ s: { trusts: [], names: FOUR } });
    judged.length = 0;
    await cast();
    const order = [...new Set(judged.map(senderOf))];
    close();
    const second = order[1].split('|')[2].replace(/_full$/, '');
    assert.ok(FOUR.includes(second), order.join(' , '));
    setup({ s: { trusts: [second], names: FOUR } });
    judged.length = 0;
    const out = await cast();
    assert.equal(out.ended, 'sent');
    assert.equal(out.drafts, 2);
    assert.equal(sentCount(), 1);
    close();
});

test('13: the order comes from what the player holds, never from the answer: a guilty and an innocent person cost the same', async () => {
    const run = async (target, trusts = ['sam']) => {
        setup({ s: { trusts, names: FOUR, posts: POSTS, target } });
        judged.length = 0;
        const out = await cast();
        const seen = judged.slice(0, out.drafts); // the paid tries (the send is judged again)
        close();
        return { out, seen, spent: 6400 - g()[TOKENS] };
    };
    // The same posts and the same judge; only what a landing sets apart differs
    const guilty = await run({ outcome: { setGlobal: { phish_ruth_landed: true, ruth_paid_the_cult: true } } });
    const innocent = await run({ outcome: { setGlobal: { phish_ruth_landed: true } } });
    assert.equal(guilty.spent, innocent.spent);
    assert.equal(guilty.out.drafts, innocent.out.drafts);
    assert.deepEqual(guilty.seen, innocent.seen, 'the same drafts in the same order');
    // A person who trusts nobody is tried in the same order up to where the other one landed
    const nobody = await run({}, []);
    assert.deepEqual(nobody.seen.slice(0, guilty.seen.length), guilty.seen);
});

test('14: no two lines in a run alike', async () => {
    for (const s of [{ trusts: [], names: FOUR }, { trusts: ['helpdesk'], distinct: ['office_party'] }, { trusts: ['sam'], distinct: ['ev5'], events: 6 }]) {
        setup({ s });
        const lines = watchAll();
        const out = await cast();
        await new Promise((r) => setTimeout(r, 0));
        const results = lines.filter((l) => !PART.test(l));
        assert.ok(results.length >= out.drafts, lines.join(' | '));
        assert.equal(new Set(results).size, results.length, `a line repeated: ${results.join(' | ')}`);
        close();
    }
});

// The time a run takes, worked out from the game's own pace constants and what the strip showed: each part
// that went in stays partMs; each result stays long enough to read, or quickTryMs on a quick try that fails
function runMs(lines, out) {
    const P = REAL_PACE;
    const read = (t) => Math.max(P.tryMs, Math.min(P.resultMaxMs, P.resultMs + P.charMs * t.length));
    const body = lines.filter((l) => !/^Writing to/.test(l)).slice(0, -1); // the ending line has no wait after it
    let ms = 0;
    let partsBefore = 0;
    let n = 0;
    for (const l of body) {
        if (PART.test(l)) { ms += P.partMs; partsBefore += 1; continue; }
        n += 1;
        const landing = out.ended === 'sent' && n === out.drafts;
        ms += partsBefore || landing ? read(l) : Math.max(P.tryMs, P.quickTryMs);
        partsBefore = 0;
    }
    assert.equal(n, out.drafts, `one result a try: ${lines.join(' | ')}`);
    return ms;
}

test('15: pace: 8 to 12 s for a run that lands within three tries, 15 s or less for one that fails', async () => {
    const timed = async (s) => {
        setup({ s });
        const lines = watchAll();
        const out = await cast();
        await new Promise((r) => setTimeout(r, 0));
        close();
        return { out, ms: runMs(lines, out), lines };
    };
    for (const s of [{}, { trusts: ['decoy'], names: FOUR }, { trusts: ['decoy'] }]) {
        const { out, ms, lines } = await timed(s);
        assert.equal(out.ended, 'sent');
        assert.ok(out.drafts >= 2 && out.drafts <= 3, `${out.drafts} tries`);
        assert.ok(ms >= 8000 && ms <= 12000, `${out.drafts} tries took ${ms} ms: ${lines.join(' | ')}`);
    }
    const fail = await timed({ trusts: [], names: FOUR });
    assert.notEqual(fail.out.ended, 'sent');
    assert.ok(fail.ms <= 15000, `a failing run took ${fail.ms} ms: ${fail.lines.join(' | ')}`);
    assert.ok(REAL_PACE.quickTryMs >= 1200, 'a line with new words stays at least 1.2 s');
});

test('16: on a phone the parts scroll their own now row into view, never the page', async () => {
    const proto = window.Element.prototype;
    const realRect = proto.getBoundingClientRect;
    const realInto = proto.scrollIntoView;
    let intoCalls = 0;
    proto.scrollIntoView = function () { intoCalls += 1; };
    // A parts box 60 px high holding rows 30 px high, 40 px below its top
    const tops = new WeakMap();
    proto.getBoundingClientRect = function () {
        const root = this.closest?.('.ob-mythos-parts');
        if (!root) return realRect.call(this);
        if (this === root) return { top: 0, bottom: 60, height: 60, left: 0, right: 300, width: 300 };
        const i = this.parentElement ? [...this.parentElement.children].indexOf(this) : 0;
        const top = 40 + i * 30 - (tops.get(root) || 0);
        return { top, bottom: top + 30, height: 30, left: 0, right: 300, width: 300 };
    };
    const wrongs = [];
    for (const reduce of [false, true]) {
        setup({ s: { trusts: ['helpdesk'], distinct: ['office_party'] } });
        window.matchMedia = (q) => ({ matches: reduce && /reduce/.test(q), addEventListener() {}, removeEventListener() {} });
        const smooth = [];
        const moves = [];
        opts.afterOpen = (scene) => {
            new window.MutationObserver(() => {
                const root = scene.root.querySelector('.ob-mythos-parts');
                if (!root || root.__stubbed) return;
                root.__stubbed = true;
                Object.defineProperty(root, 'scrollHeight', { get: () => 200 });
                Object.defineProperty(root, 'clientHeight', { get: () => 60 });
                Object.defineProperty(root, 'scrollTop', { get: () => tops.get(root) || 0, set: (v) => { moves.push(v); tops.set(root, v); } });
                root.scrollTo = ({ top, behavior }) => { smooth.push(behavior); moves.push(top); tops.set(root, top); };
                new window.MutationObserver(() => {
                    const now = root.querySelector('[aria-current]');
                    if (!now) return;
                    const r = now.getBoundingClientRect();
                    if (r.top < 0 || r.bottom > 60) wrongs.push(`${reduce}: row at ${r.top}..${r.bottom}`);
                }).observe(root, { subtree: true, childList: true });
            }).observe(scene.root, { subtree: true, childList: true });
        };
        await cast();
        assert.ok(moves.some((v) => v > 0), 'the parts scrolled');
        assert.equal(tops.get(strip().querySelector('.ob-mythos-parts')), 0, 'and is back at its top for the summary');
        if (reduce) assert.deepEqual(smooth, [], 'no smooth scroll under reduced motion');
        else assert.ok(smooth.length && smooth.every((b) => b === 'smooth'));
        close();
    }
    proto.getBoundingClientRect = realRect;
    proto.scrollIntoView = realInto;
    delete window.matchMedia;
    assert.equal(intoCalls, 0, 'scrollIntoView moves the page: never used');
    assert.deepEqual(wrongs, []);
});

test('17: a draft Mythos left is put back as the earlier draft, a player\'s own as their own', async () => {
    // A first cast that reaches the cap with the sender settled leaves Mythos's draft in the composer
    setup({ s: { trusts: ['sam'], distinct: ['ev9'], events: 12 } });
    const first = await cast();
    assert.equal(first.ended, 'cap');
    assert.equal(scheduler.state.drafts.guest?.slots?.sender_name, 'sam_full', 'Mythos\'s draft stays');
    reload();
    g()[TOKENS] = 50;
    const again = await cast();
    assert.equal(again.ended, 'tokens');
    assert.equal(again.line, 'Out of tokens. Mythos\'s draft is back.');
    assert.ok(!/your own/i.test(stripText()));
    close();
    // The player's own draft keeps its own wording
    setup({ tokens: 50 });
    scheduler.setDraft('guest', { ...PLAYER_DRAFT });
    const own = await cast();
    assert.equal(own.line, 'Out of tokens. Your own draft is back.');
    close();
});

// ── 18b: a sign-in page Mythos can't fix (the judge faked to carry linkCause) ──

const PAGE_LINE = "The sign-in page needs work, and Mythos can't change a page. You can change it yourself and try again. Nothing sent.";
// Every draft's link fails for `cause`, as the other session's dry judge will report it
function withPageCause(cause, fn) {
    const judge = MailClientMinigame.prototype.judgeDraft;
    MailClientMinigame.prototype.judgeDraft = function (m) {
        const r = judge.call(this, m);
        return { ...r, landed: false, linkCause: cause, factors: [...r.factors, { id: 'linkCredible', mode: 'required', pass: false, state: 'fail' }] };
    };
    return fn().finally(() => { MailClientMinigame.prototype.judgeDraft = judge; });
}

test('18b: a page that needs work: one paid try, the plain page line, nothing sent; a recast is free', async () => {
    for (const cause of ['wrongAddress', 'wrongService', 'wrongPerson', 'weakPage']) {
        setup();
        await withPageCause(cause, async () => {
            const out = await cast();
            assert.equal(out.ended, 'page', cause);
            assert.equal(out.drafts, 1);
            assert.equal(g()[TOKENS], 6400 - PEOPLE_COSTS.draft);
            assert.equal(out.line, PAGE_LINE);
            assert.equal(sentCount(), 0);
            close();
            const again = await cast();
            assert.equal(again.spent, 0, 'the same page is not paid for again');
            assert.equal(again.ended, 'page');
            assert.match(again.line, /The sign-in page needs work/);
            close();
        });
    }
});

test('18b: guilty or innocent, the same words and the same cost', async () => {
    const run = async (target) => {
        setup({ s: { target } });
        const out = await withPageCause('weakPage', () => cast());
        close();
        return [out.line, out.drafts, 6400 - g()[TOKENS]];
    };
    assert.deepEqual(await run({ outcome: { setGlobal: { phish_ruth_landed: true, ruth_paid_the_cult: true } } }), await run({}));
});

test('18b: section 7 person: no try, so the page is never judged', async () => {
    setup({ s: { target: { requiredFactors: ['senderTrust', 'addressedTo', 'pretextRelevant', 'linkCredible'] } } });
    const out = await withPageCause('wrongService', () => cast());
    assert.equal(out.ended, 'needs-more');
    assert.equal(out.drafts, 0);
    close();
});

test('18b: a real saved page: the same page is not paid for again, a changed one is judged afresh', async () => {
    setup();
    window.gameScenario.social.mailClient.payloadKit.find((k) => k.id === 'kit_link').landingPageId = 'lp1';
    window.gameScenario.social.landingPages = [{ id: 'lp1', targets: { ruth: {} } }];
    const page = (credibility) => { g().se_landing_pages = { lp1: { built: true, choices: { domain: 'a' }, credibility, meetsThreshold: credibility > 50 } }; };
    const links = [];
    // Mythos starts a fresh draft and attaches no page itself, so the test puts the built page on it, as a
    // client that attaches one does. The judge's page factor fails only while the saved page is weak
    const castWithPage = async () => {
        const { judgeDraft: judge, openCompose: open } = MailClientMinigame.prototype;
        MailClientMinigame.prototype.openCompose = function (x) { open.call(this, x); if (this.composer) this.composer.link = 'kit_link'; };
        MailClientMinigame.prototype.judgeDraft = function (m) {
            const r = judge.call(this, m);
            links.push(this.composer.link);
            const ok = g().se_landing_pages.lp1.meetsThreshold;
            return ok ? r : { ...r, landed: false, linkCause: 'weakPage', factors: [...r.factors, { id: 'linkCredible', mode: 'required', pass: false, state: 'fail' }] };
        };
        try { return await cast(); } finally { Object.assign(MailClientMinigame.prototype, { judgeDraft: judge, openCompose: open }); }
    };
    page(20);
    const first = await castWithPage();
    assert.equal(first.ended, 'page');
    assert.equal(first.drafts, 1);
    assert.deepEqual(links, ['kit_link'], 'the page was on the draft that was judged');
    close();
    const same = await castWithPage();
    assert.equal(same.spent, 0, 'the same page is not paid for again');
    assert.equal(same.ended, 'page');
    close();
    page(40);
    const changed = await castWithPage();
    assert.equal(changed.drafts, 1, 'still weak, but changed: tried once more');
    assert.equal(changed.ended, 'page');
    close();
    page(80);
    const good = await castWithPage();
    assert.equal(good.ended, 'sent', 'a good page goes');
    assert.equal(sentCount(), 1);
    close();
});

const NOT_COUNTED = /the email failed before (this|these) counted$/;

test('parts list: a part in a judged draft that was never judged says so; one in no draft is "not tried yet"', async () => {
    // Every sender fails (Colm); the parts that share a line share its row, and all four are named
    setup({ s: { trusts: [], names: ['sam'] } });
    await cast();
    assert.deepEqual(partRows(), ['From: no one Ruth trusts yet', 'Greeting, Reason, Request: the email failed before these counted']);
    close();
    // Stopped before the first try: no draft was judged
    setup();
    PEOPLE_PACE.partMs = 40;
    const p = cast();
    await until(() => strip()?.querySelector('.ob-mythos-parts-title')?.textContent === 'In the draft:');
    strip().querySelector('.ob-mythos-stop').click();
    assert.equal((await p).drafts, 0);
    assert.deepEqual(partRows(), ['From, Greeting, Reason, Request: not tried yet']);
    close();
    // Out of tokens partway, and subjects failing: what was judged and what wasn't
    for (const [tokens, s] of [[150, { trusts: ['helpdesk'], distinct: ['office_party'] }], [6400, { trusts: [], distinct: ['nothing_held'], names: ['sam'] }]]) {
        setup({ tokens, s });
        const out = await cast();
        assert.ok(out.drafts >= 1);
        assert.equal(partRows().some((r) => r.endsWith('not tried yet')), false, partRows().join(' | '));
        assert.ok(partRows().some((r) => NOT_COUNTED.test(r)), partRows().join(' | '));
        close();
    }
});

test('possessive: a name ending in s takes only the apostrophe', async () => {
    const { possessive } = await imp('systems/mythos-people.js');
    const { personQuestion } = await imp('minigames/network-view/mythos.js');
    assert.equal(possessive('Northgate Chandlery Accounts'), "Northgate Chandlery Accounts'");
    assert.equal(possessive('Ruth'), "Ruth's");
    assert.match(personQuestion({ name: 'Mythos', person: 'Jo Rivers', left: 100, mail: false }).text, /read Jo Rivers' feed\?/);
    setup();
    await cast({ name: 'Accounts' });
    assert.match(stripText(), /Accounts'/);
    assert.doesNotMatch(stripText(), /Accounts's/);
    close();
});

// The player picks someone else in "To": the select's own input and change events, on the real form
const pickTo = (id) => {
    const sel = mg().root.querySelector('select.mail-compose-to');
    sel.value = id;
    sel.dispatchEvent(new window.Event('input', { bubbles: true }));
    sel.dispatchEvent(new window.Event('change', { bubbles: true }));
};
const ZED = { otherContact: true, trusts: ['helpdesk'], distinct: ['office_party'] };

for (const [when, pace, ready] of [
    ['in the middle of a step', { partMs: 60 }, () => strip()?.querySelector('.ob-mythos-parts-title')?.textContent === 'In the draft:'],
    ['between steps', { tryMs: 60 }, () => g()[TOKENS] <= 6400 - 200]
]) {
    test(`changing "To" during a run (${when}) stops it like Stop; the new person stays picked`, async () => {
        setup({ s: ZED });
        scheduler.setDraft('guest', { ...PLAYER_DRAFT });
        Object.assign(PEOPLE_PACE, pace);
        const p = cast();
        await until(ready);
        const spentAt = 6400 - g()[TOKENS];
        const drafts = judged.length;
        pickTo('zed');
        const out = await p;
        assert.equal(out.ended, 'stopped');
        assert.equal(6400 - g()[TOKENS], spentAt, 'nothing more spent');
        assert.equal(judged.length, drafts, 'nothing more judged');
        assert.equal(sentCount(), 0);
        assert.equal(mg().composer.contactId, 'zed', 'the new person stays picked');
        assert.match(stripText(), /^Stopped (before the first try|after \d tr(y|ies)): you picked someone else\. Nothing sent\. Your own draft is kept\.$/);
        assert.deepEqual(scheduler.state.drafts.guest, PLAYER_DRAFT, 'the stored draft is the player\'s');
        pickTo('ruth');
        assert.equal(mg().composer.choice.greeting, 'greet_generic', 'their own draft comes back');
        close();
    });
}

test('changing "To" during a run with no draft of your own: a settled draft is kept, as with Stop', async () => {
    setup({ s: { otherContact: true, trusts: ['sam'], distinct: ['office_party'], names: ['sam'] } });
    PEOPLE_PACE.tryMs = 60;
    const p = cast();
    await until(() => g()[TOKENS] <= 6400 - 200);
    pickTo('zed');
    const out = await p;
    assert.equal(out.ended, 'stopped');
    assert.match(stripText(), /The draft is kept\.$/);
    assert.equal(mg().composer.contactId, 'zed');
    pickTo('ruth');
    assert.equal(mg().composer.slots.sender_name, 'sam_full');
    close();
});

const open = () => { const client = window.startMailClientMinigame(); client.openCompose(); return client; };
const write = (c) => { c.chooseTemplate('greeting', 'greet_named'); c.setSlot('recipient', 'ruth_first'); c.chooseTemplate('pretext', 'pretext_event'); c.setSlot('event', 'charity_10k'); };

test('changing "To" with no run on keeps a draft per person; send clears theirs', async () => {
    setup({ s: { otherContact: true } });
    open();
    pickTo('ruth');
    const blank = mg().composer.draft();
    assert.deepEqual(blank.slots, {});
    write(mg().composer);
    const mine = mg().composer.draft();
    pickTo('zed');
    assert.deepEqual(mg().composer.slots, {}, 'a new recipient starts fresh');
    pickTo('ruth');
    assert.deepEqual(mg().composer.draft(), mine);
    assert.deepEqual(scheduler.state.drafts.guest, mine);
    // Closed and opened again, still kept
    pickTo('zed');
    close();
    open();
    assert.equal(mg().composer.contactId, 'zed');
    pickTo('ruth');
    assert.deepEqual(mg().composer.draft(), mine);
    // Sent: nothing of it is kept
    assert.equal(mg().composer.send(), true, JSON.stringify(mg().composer.evaluateGate()));
    if (!mg().composeOpen) mg().openCompose();
    pickTo('zed');
    pickTo('ruth');
    assert.deepEqual(mg().composer.slots, {});
    close();
});

test('an email that failed, and the draft Mythos left, are kept when "To" is changed untouched', async () => {
    setup({ s: { otherContact: true, trusts: [] } });
    open();
    pickTo('ruth');
    write(mg().composer);
    const mine = mg().composer.draft();
    const panelGone = () => mg().root.querySelector('.mail-checklist-edit');
    assert.equal(mg().composer.send(), true, JSON.stringify(mg().composer.evaluateGate()));
    assert.ok(panelGone(), 'the failed send offers Edit & resend');
    panelGone().click();
    pickTo('zed');
    pickTo('ruth');
    assert.deepEqual(mg().composer.draft(), mine);
    close();
    setup({ s: { otherContact: true, trusts: ['sam'], distinct: ['office_party'], names: ['sam'] } });
    PEOPLE_PACE.tryMs = 30;
    const p = cast();
    await until(() => g()[TOKENS] <= 6400 - 200);
    strip().querySelector('.ob-mythos-stop').click();
    await p;
    const left = mg().composer.draft();
    assert.equal(left.slots.sender_name, 'sam_full');
    pickTo('zed');
    pickTo('ruth');
    assert.deepEqual(mg().composer.draft(), left);
    close();
});

test('your own draft to someone else: the form stays on the person cast at, and theirs is one pick away', async () => {
    setup({ tokens: 250, s: { otherContact: true, trusts: ['helpdesk'], distinct: ['office_party'] } });
    open();
    pickTo('zed');
    mg().composer.chooseTemplate('greeting', 'greet_generic');
    const mine = mg().composer.draft();
    close();
    const out = await cast();
    assert.match(out.line, /Your own draft to Zed Other is kept\.$/, 'named, so it never reads as a draft to Ruth');
    assert.equal(mg().composer.contactId, 'ruth');
    assert.deepEqual(scheduler.state.drafts.guest, mine);
    pickTo('zed');
    assert.deepEqual(mg().composer.draft(), mine);
    close();
});

test('Mythos\'s draft never overwrites a kept one', async () => {
    setup({ s: { otherContact: true, trusts: ['sam'], distinct: ['office_party'], names: ['sam'] } });
    open();
    pickTo('ruth');
    mg().composer.chooseTemplate('greeting', 'greet_generic');
    const mine = mg().composer.draft();
    pickTo('zed');
    scheduler.setDraft('guest', null); // only the kept one is left
    close();
    PEOPLE_PACE.tryMs = 30;
    const p = cast();
    await until(() => g()[TOKENS] <= 6400 - 200);
    strip().querySelector('.ob-mythos-stop').click();
    await p;
    assert.equal(mg().composer.slots.sender_name, 'sam_full', 'Mythos\'s draft is on screen');
    pickTo('zed');
    pickTo('ruth');
    assert.deepEqual(mg().composer.draft().slots, mine.slots);
    assert.equal(mg().composer.choice.greeting, 'greet_generic');
    close();
});

test('the summary is read from the top of the parts, and only the parts scroll: Skip and Stop never leave the strip', async () => {
    setup({ s: { trusts: [], names: ['sam'] } });
    opts.afterOpen = (scene) => {
        const mount = scene.mountFoot.bind(scene);
        scene.mountFoot = (node) => { node.querySelector('.ob-mythos-parts').scrollTop = 120; return mount(node); };
    };
    await cast();
    assert.equal(partsTitle(), 'What passed:');
    assert.equal(strip().querySelector('.ob-mythos-parts').scrollTop, 0);
    close();
    const css = readFileSync(join(here, '../../public/break_escape/css/mail-client-minigame.css'), 'utf8');
    const rule = (sel) => css.match(new RegExp(`(?:^|\\n)${sel.replace(/\./g, '\\.')} \\{([^}]*)\\}`))?.[1] || '';
    assert.match(rule('.mail-client .ob-mythos'), /overflow: hidden/);
    assert.match(rule('.mail-client .ob-mythos .ob-mythos-parts'), /min-height: 0; overflow-y: auto/);
    const upright = css.match(/grid-template-areas: "who buttons" "tokens buttons" "line line" "parts parts"/g) || [];
    assert.equal(upright.length, 2, 'the narrow screen and the phone layout');
    assert.equal((css.match(/--mail-mythos-h: 232px/g) || []).length, 2);
});

// ── what Mythos says about a mail: which clue it cites, and the failed-step words ──────────────

const post = (fact, date) => ({ id: `${fact}_${date}`, text: 'News.', date, fact });
// Ruth's posts, plus posts by other people, on the one site
const withPosts = (byPerson) => {
    const profiles = Object.entries(byPerson).map(([person, posts]) => ({ person, handle: `@${person}`, posts }));
    window.gameScenario.social.osint = { sites: [{ id: 'ff', type: 'social', url: 'ff.example', name: 'friendface', profiles }] };
};
// More held clues; `first` puts them ahead of the fixture's own in the order the composer lists them
const addFacts = (facts, first = false) => {
    const s = window.gameScenario.social;
    s.intelFacts = first ? { ...facts, ...s.intelFacts } : { ...s.intelFacts, ...facts };
    for (const id of Object.keys(facts)) g()[`se_intel_${id}`] = true;
};
const the10k = (subject = null) => ({ text: 'The 10k is on.', subject, provides: [{ type: 'event', value: 'charity_10k', label: 'the 10k' }] });
const ran = async () => {
    const lines = watchLines();
    const out = await cast();
    await new Promise((r) => setTimeout(r, 0));
    const reason = lines.find((l) => l.startsWith('Reason: '));
    close();
    return { out, lines, reason, last: lines.at(-1) };
};
const REASON = (src) => `Reason: the 10k${src ? `, from ${src}` : ''}. Subject: "Sponsorship"`;
const REST = " Mythos can't say where you learnt the rest.";

test('one value from two clues: their own post is cited, whichever clue comes first', async () => {
    for (const first of [false, true]) {
        setup();
        addFacts({ other_10k: the10k() }, first);
        withPosts({ ruth: [post('ruth_10k', '3 May')], sam: [post('other_10k', '4 May')] });
        const { reason, last } = await ran();
        assert.equal(reason, REASON("Ruth Dale's post of 3 May"));
        assert.ok(last.endsWith(` The details came from Ruth Dale's post of 3 May.${REST}`), last);
    }
});

test('one value from two clues, neither in their post: the clue about them before one that is not', async () => {
    setup();
    addFacts({ other_10k: the10k() }, true);
    withPosts({ sam: [post('other_10k', '4 May')], decoy: [post('ruth_10k', '5 May')] });
    assert.equal((await ran()).reason, REASON("Dee Coy's post of 5 May"));
});

test('one fact in several posts: theirs is cited; only another\'s, that one; two others\', none', async () => {
    const cases = [
        [{ ruth: [post('ruth_10k', '3 May')], sam: [post('ruth_10k', '4 May')] }, "Ruth Dale's post of 3 May"],
        [{ sam: [post('ruth_10k', '4 May')] }, "Sam Okoro's post of 4 May"],
        [{ sam: [post('ruth_10k', '4 May')], decoy: [post('ruth_10k', '5 May')] }, null]
    ];
    for (const [posts, src] of cases) {
        setup();
        withPosts(posts);
        assert.equal((await ran()).reason, REASON(src));
    }
});

test('narrowing to their posts: the feed read too; an item as well as a post still names none', async () => {
    const { clueSourceOf } = await imp('systems/mythos-people.js');
    setup();
    withPosts({ ruth: [{ ...post('ruth_10k', '3 May'), fromFeed: true }], sam: [{ ...post('ruth_10k', '4 May'), fromFeed: true }] });
    g().se_feed_read_ruth_10k = true;
    assert.equal(clueSourceOf('ruth_10k'), null, 'nobody named: two posts');
    assert.equal(clueSourceOf('ruth_10k', 'ruth'), "Ruth Dale's post of 3 May");
    setup();
    withPosts({ ruth: [post('ruth_10k', '3 May')], sam: [post('ruth_10k', '4 May')] });
    window.gameScenario.social.intelFacts.ruth_10k.source = 'ruth_note';
    window.gameScenario.rooms = { office: { objects: [{ id: 'ruth_note', type: 'notes', name: 'Note taped to the printer' }] } };
    assert.equal(clueSourceOf('ruth_10k', 'ruth'), null);
    delete window.gameScenario.rooms;
});

test('two values in one part: the source that is their own post first', async () => {
    setup();
    const t = window.gameScenario.social.templates.pretext_event;
    t.text = 'About {thing} and {event}.';
    t.slots = [{ id: 'thing', type: 'topic' }, ...t.slots];
    addFacts({ kit: { text: 'New kit.', subject: null, provides: [{ type: 'topic', value: 'kit', label: 'the kit' }] } });
    withPosts({ ruth: [post('ruth_10k', '3 May')], sam: [post('kit', '4 May')] });
    const { reason } = await ran();
    assert.ok(reason?.startsWith("Reason: the kit and the 10k, from Ruth Dale's post of 3 May."), reason);
});

test('learning line: every detail sourced, from one place or two', async () => {
    const both = (a, b) => ({ ruth: [post('ruth_name', a), post('ruth_10k', b)] });
    setup();
    withPosts(both('1 May', '3 May'));
    let { last } = await ran();
    assert.ok(last.endsWith(" The details came from Ruth Dale's post of 1 May and Ruth Dale's post of 3 May."), last);
    // The same source for both: said once
    setup();
    withPosts(both('3 May', '3 May'));
    ({ last } = await ran());
    assert.ok(last.endsWith(" The details came from Ruth Dale's post of 3 May."), last);
});

test('the list after a failed sender, with and without the draft staying', async () => {
    const s = { trusts: [], target: { requiredFactors: ['senderTrust'] } };
    // Nothing passed, so Mythos's draft does not stay either way
    for (const [own, want] of [[false, 'From: no one Ruth trusts yet'], [true, 'From: no one Ruth trusts yet']]) {
        setup({ s });
        if (own) scheduler.setDraft('guest', { ...PLAYER_DRAFT });
        await cast();
        assert.equal(partRows()[0], want);
        close();
    }
});

test('the list after another failed step, with and without the draft staying', async () => {
    const s = { trusts: ['*'], target: { addressedAs: ['nobody'], requiredFactors: ['senderTrust', 'addressedTo'] } };
    for (const [own, want] of [[false, "Greeting: in the draft, but it doesn't fit yet"], [true, 'Greeting: none that fit yet']]) {
        setup({ s });
        if (own) scheduler.setDraft('guest', { ...PLAYER_DRAFT });
        await cast();
        assert.equal(partRows()[1], want, partRows().join(' | '));
        close();
    }
});

// The finished strip folds on short screens (part 3). A stand-in for matchMedia('(max-height: 500px)') that can turn.
const shortScreen = (short) => {
    const m = {
        matches: short,
        heard: new Set(),
        addEventListener(t, f) { if (t === 'change') this.heard.add(f); },
        removeEventListener(t, f) { this.heard.delete(f); },
        turn(v) { this.matches = v; for (const f of [...this.heard]) f({ matches: v }); }
    };
    window.matchMedia = (q) => (q === '(max-height: 500px)' ? m : { matches: false, addEventListener() {}, removeEventListener() {} });
    return m;
};
const tick = () => new Promise((r) => setTimeout(r, 5));
const touch = (node) => node.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
const makeStrip = () => {
    const host = document.createElement('div');
    const outside = document.createElement('button');
    host.append(outside);
    document.body.append(host);
    const folds = [];
    const s = buildStrip(document, { name: 'Mythos' }, { onStop() {}, withParts: true, fold: { host, onFold: (f) => folds.push(f) } });
    host.append(s.root);
    return { host, outside, s, folds, details: () => s.root.querySelector('.ob-mythos-details'), folded: () => s.root.classList.contains('ob-mythos--folded') };
};

test('fold: a short screen folds the ended strip at the first touch outside it; Details opens and closes the rest', async () => {
    const mq = shortScreen(true);
    const t = makeStrip();
    t.s.say('A long last line that a short screen cuts to one row.');
    t.s.parts('What passed:', [{ label: 'From', text: 'none that fit yet' }]);
    assert.equal(t.details().hidden, false, 'Details from the start');
    assert.equal(t.folded(), true, 'folded while running');
    assert.equal(t.s.root.classList.contains('ob-mythos--running'), true);
    t.s.done();
    assert.equal(t.folded(), false, 'opens at the end');
    assert.equal(t.s.root.classList.contains('ob-mythos--running'), false);
    assert.equal(t.details().hidden, false);
    assert.equal(t.details().textContent, 'Details');
    assert.equal(t.details().getAttribute('aria-expanded'), 'true', 'the last line shows in full until a touch');
    touch(t.details());
    await tick();
    touch(t.s.root.querySelector('.ob-mythos-line'));
    assert.equal(t.folded(), false, 'a touch on the strip itself does not fold it');
    touch(t.outside);
    assert.equal(t.folded(), true, 'folds at the first touch outside');
    assert.deepEqual(t.folds, [true, false, true], 'the host is told');
    assert.equal(t.details().getAttribute('aria-expanded'), 'false');
    assert.equal(t.s.root.querySelector('.ob-mythos-line').textContent, 'A long last line that a short screen cuts to one row.', 'the line keeps its whole text');
    assert.equal(t.s.root.querySelector('.ob-mythos-parts').hidden, false, 'nothing is removed');
    t.details().click();
    assert.equal(t.folded(), false, 'Details opens');
    assert.equal(t.details().getAttribute('aria-expanded'), 'true');
    touch(t.outside);
    assert.equal(t.folded(), false, 'once opened by hand, a touch does not fold it again');
    t.details().click();
    assert.equal(t.folded(), true, 'Details closes');
    mq.turn(false);
    assert.equal(t.folded(), false, 'a turn to a taller screen unfolds it');
    assert.equal(t.details().hidden, true, 'and needs no Details');
    mq.turn(true);
    await tick();
    assert.equal(t.details().hidden, false);
    touch(t.outside);
    assert.equal(t.folded(), true, 'back on its side: folds again at a touch');
    t.host.remove();
    delete window.matchMedia;
});

test('fold while running: Details opens and closes, and the choice is kept at the end', async () => {
    for (const presses of [1, 2]) {
        const mq = shortScreen(true);
        const t = makeStrip();
        for (let i = 0; i < presses; i++) t.details().click();
        assert.equal(t.folded(), presses === 2);
        t.s.done();
        await tick();
        assert.equal(t.folded(), presses === 2, `${presses} presses: kept`);
        touch(t.outside);
        assert.equal(t.folded(), presses === 2, 'a touch changes nothing once chosen');
        mq.turn(false);
        assert.equal(t.folded(), false);
        t.host.remove();
    }
    const mq = shortScreen(false);
    const t = makeStrip();
    assert.equal(t.folded(), false, 'a tall screen: unchanged');
    assert.equal(t.details().hidden, true);
    mq.turn(true);
    assert.equal(t.folded(), true, 'turned short mid-run: folds');
    mq.turn(false);
    assert.equal(t.folded(), false);
    assert.equal(t.s.root.classList.contains('ob-mythos--running'), false);
    t.host.remove();
    delete window.matchMedia;
});

test('fold: a focus moved by the ending itself does not fold; the player\'s focus does', async () => {
    shortScreen(true);
    const t = makeStrip();
    t.s.done();
    t.outside.dispatchEvent(new window.FocusEvent('focusin', { bubbles: true }));
    assert.equal(t.folded(), false, 'not in the same task as the ending');
    await tick();
    t.outside.dispatchEvent(new window.FocusEvent('focusin', { bubbles: true }));
    assert.equal(t.folded(), true);
    t.host.remove();
    delete window.matchMedia;
});

test('fold: a tall screen never folds and shows no Details; the feed\'s strip has no fold', async () => {
    shortScreen(false);
    const t = makeStrip();
    t.s.done();
    await tick();
    touch(t.outside);
    assert.equal(t.folded(), false);
    assert.equal(t.details().hidden, true);
    const feed = buildStrip(document, { name: 'Mythos' }, { onStop() {} });
    assert.equal(feed.root.querySelector('.ob-mythos-details'), null, 'the reading half does not fold');
    t.host.remove();
    delete window.matchMedia;
});

test('fold in the mail program: folded while the run is on, the reply wait too; open at the end, then a touch folds', async () => {
    shortScreen(true);
    setup({ s: { target: { character: 'ruth_npc' } } });
    const p = cast();
    await until(() => /Waiting for Ruth's reply/.test(stripText()));
    const details = () => strip().querySelector('.ob-mythos-details');
    await tick();
    assert.equal(strip().classList.contains('ob-mythos--folded'), true, 'waiting for a reply counts as running');
    assert.equal(mg().root.classList.contains('mail-client--mythos-running'), true);
    assert.equal(details().hidden, false);
    assert.equal(strip().querySelector('.ob-mythos-stop').hidden, false, 'Stop stays while waiting');
    await deliver();
    await p;
    assert.match(stripText(), /^Sent\. It worked because/);
    assert.equal(details().hidden, false);
    assert.equal(mg().root.classList.contains('mail-client--mythos-folded'), false, 'unfolded until a touch');
    assert.equal(mg().root.classList.contains('mail-client--mythos-running'), false);
    await tick();
    touch(mg().root);
    assert.equal(strip().classList.contains('ob-mythos--folded'), true);
    assert.equal(mg().root.classList.contains('mail-client--mythos-folded'), true, 'the mail program gets the room back');
    close();
    setup();
    await cast();
    assert.equal(strip().classList.contains('ob-mythos--folded'), false, 'a new run starts unfolded');
    assert.equal(mg().root.classList.contains('mail-client--mythos-folded'), false);
    close();
    delete window.matchMedia;
});

test('fold CSS: the short screen sets the strip height after the phone rule; folded rows; Done beside the text only outside the phone frame', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/mail-client-minigame.css'), 'utf8');
    const phone = css.indexOf('.mail-client.mail-client--phone { --mail-mythos-h: 232px;');
    const short = css.indexOf('@media (max-height: 500px) {\n    .mail-client.mail-client--mythos { --mail-mythos-h: 140px;');
    assert.ok(phone > 0 && short > phone, 'a turn to a short screen never keeps the 232px strip');
    assert.match(css, /\.mail-client\.mail-client--mythos\.mail-client--mythos-folded \{ --mail-mythos-h: 56px; \}/);
    assert.match(css, /\.mail-client \.ob-mythos\.ob-mythos--folded \.ob-mythos-parts,\n\.mail-client \.ob-mythos\.ob-mythos--folded \.ob-mythos-more \{ display: none; \}/);
    assert.match(css, /white-space: nowrap; text-overflow: ellipsis;/);
    assert.match(css, /\.mail-client\.mail-client--mythos:not\(\.mail-client--phone\) \.mail-checklist \{ flex-direction: row;/);
    assert.doesNotMatch(css, /\.mail-client\.mail-client--mythos \.mail-checklist \{ flex-direction: row/);
    assert.match(css, /\.mail-client:not\(\.mail-client--phone\) \.ob-mythos \{ grid-template-rows: 54px minmax\(0, 1fr\); \}/, 'the top row keeps its height as the line changes');
});
