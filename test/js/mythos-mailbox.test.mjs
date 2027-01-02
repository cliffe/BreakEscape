// Mythos reads unread mail on a held machine or an opened account (systems/mythos-mailbox.js): the quote and
// its question, the run in a fixed strip (one line a second, Stop and Skip), the money rules, the fold marks
// the mail program reads, and that nothing changes where people is off or on the role's wrong side.
// Run with: node test/js/mythos-mailbox.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'mythos-mailbox-'));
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
// The copy list: as mythos-people-feed's, plus the mailbox run
copyFolder('minigames/network-view');
copyFolder('minigames/osint-browser');
for (const f of ['systems/mythos-mailbox.js', 'systems/mythos-people.js', 'systems/mythos-mail-plan.js', 'systems/mythos-mail-options.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/global-writer.js',
    'systems/social-intel.js', 'utils/more-below.js', 'utils/scroll-cue.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/remote-host-text.js', 'utils/sync-before-fetch.js', 'systems/network-links.js', 'utils/compromise-bolt.js',
    'systems/mythos-run.js', 'systems/apply-actions.js', 'utils/desktop-answer.js', 'utils/container-read.js', 'utils/read-action.js', 'minigames/container/container-item-image.js',
    'minigames/mail-client/mail-data.js']) copy(f);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
window.eventDispatcher = { emit() {}, on() {}, off() {} };
window.MinigameFramework = { currentMinigame: null };

const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const mb = await imp('systems/mythos-mailbox.js');
const { quoteMail, mailQuestion, runMail, mailWaiting, mailLookedByMythos, mythosBusy, forgetMailboxMemory, MAILBOX_PACE, offerMail, closeFinishedMail } = mb;
const { PEOPLE_PACE, HEARSAY_TEACH, forgetPeopleMemory } = await imp('systems/mythos-people.js');
const { forgetAssistantMemory } = await imp('minigames/network-view/hail-runner.js');

const TOKENS = 'mythos_tokens';
const HOSTILE = '<img src=x onerror="window.__pwned=1">';
const NOTE = { label: 'Motive', text: "Mythos read Agnes's mail: money trouble", subject: 'ded_b', source: 'mythos',
    hearsay: { suspect: 'ded_b', clue: 'clue_motive', slot: 'motive', source: 'mythos' } };

let calls; // every mythosRead body, in order
let order; // 'flush' and 'read' in the order they happened
let lines; // the strip's line at each read request
let answer; // (body, n) => a response, a throw, or a promise
let granted;
let events;
window.addEventListener('mythos-mail-read', (e) => events.push(e.detail.message));

function setup({ people = true, tokens = 1000, role = null, seeds = null, mailState = null } = {}) {
    forgetAssistantMemory();
    forgetPeopleMemory();
    forgetMailboxMemory();
    window.localStorage.clear();
    document.body.replaceChildren();
    calls = []; order = []; lines = []; granted = []; events = [];
    window.breakEscapeConfig = { gameId: 'g1' };
    window.gameScenario = {
        networkView: { assistant: { tokens: 6400, tokensGlobal: TOKENS, ...(people ? { people: true } : {}) } },
        ...(role ? { playerRoles: [{ id: 'r1', assistantUses: role }] } : {}),
        social: { mailClient: {
            accounts: [{ id: 'acct_pc', address: 'agnes@example.test', displayName: 'Agnes', mailbox: 'box_pc' },
                { id: 'acct_found', kind: 'found', address: 'ravi@example.test', unlockedBy: 'acct_mm_ravi', mailbox: 'box_ravi' }],
            seededMessages: seeds || [
                { id: 'm1', mailbox: 'box_pc', subject: 'Lunch', unread: true },
                { id: 'm2', mailbox: 'box_pc', subject: `Budget ${HOSTILE}`, unread: true },
                { id: 'm3', mailbox: 'box_pc', subject: 'Rota', unread: true },
                { id: 'm_old', mailbox: 'box_pc', subject: 'Old' },
                { id: 'm_sent', mailbox: 'box_pc', subject: 'Sent', folder: 'sent', unread: true },
                { id: 'm_late', mailbox: 'box_pc', subject: 'Later', unread: true, deliverAt: 600 }
            ]
        } }
    };
    window.playerRole = role ? 'r1' : undefined;
    window.breakEscapeConfig.playerRole = role ? 'r1' : undefined;
    window.gameState = { globalVariables: { [TOKENS]: tokens, acct_mm_ravi: true, ...(role ? { player_role: 'r1' } : {}) }, playerRole: role ? 'r1' : undefined };
    window.mailState = mailState || { mailboxes: {} };
    window.rooms = { office: { objects: { pc: { scenarioData: { id: 'pc_agnes', type: 'pc', networkHost: 'host_agnes',
        contents: [{ id: 'mt', type: 'mail_terminal', minigameData: { accountIds: ['acct_pc'] } }] } } } } };
    window.stateSync = { syncConfirmed: async () => { order.push('flush'); } };
    window.applyActions = async (actions) => { granted.push(...actions); };
    window.MinigameFramework.currentMinigame = null;
    window.ApiClient = {
        async mythosRead(body, opts) {
            calls.push(body);
            order.push(body.message ? `read:${body.message}` : 'quote');
            lines.push(document.querySelector('.ob-mythos-line')?.textContent ?? null);
            return answer(body, calls.length, opts);
        }
    };
    answer = (body) => (body.message
        ? { read: true, message: body.message, charged: true, facts: body.message === 'm2' ? { mythos_c_motive: NOTE } : {} }
        : { count: 3, cost: 300, messages: ['m1', 'm2', 'm3'] });
    Object.assign(PEOPLE_PACE, { sliceMs: 1, teachMs: 0, answerMs: 40 });
    Object.assign(MAILBOX_PACE, { lineMs: 0 });
}
const tokensNow = () => window.gameState.globalVariables[TOKENS];
const stripLine = () => [...document.querySelectorAll('.ob-mythos-line')].pop()?.textContent;
const box = () => document.querySelector('[data-mythos-mailbox]');
const looked = () => JSON.parse(window.localStorage.getItem('mythos-looked:g1:mail') || '[]');
const until = async (fn, ms = 2000) => { const end = Date.now() + ms; while (!fn() && Date.now() < end) await new Promise((r) => setTimeout(r, 2)); };

test('the quote flushes the sync first and words the question', async () => {
    setup();
    const q = await quoteMail({ host: 'host_agnes' });
    assert.deepEqual(order, ['flush', 'quote']);
    assert.deepEqual(calls, [{ host: 'host_agnes' }]);
    assert.deepEqual({ count: q.count, cost: q.cost, messages: q.messages, afford: q.afford }, { count: 3, cost: 300, messages: ['m1', 'm2', 'm3'], afford: 3 });
    assert.equal(mailQuestion(q, 'PC-1'), 'Read the unread mail on PC-1? 3 messages, 300 tokens.');
});

test('the question says what the tokens cover when short, and count 0 is the free line', async () => {
    setup({ tokens: 250 });
    const q = await quoteMail({ host: 'host_agnes' });
    assert.equal(q.afford, 2);
    assert.equal(mailQuestion(q, 'PC-1'), 'Read the unread mail on PC-1? 3 messages, 300 tokens. You can afford 2.');
    answer = () => ({ count: 0, cost: 0, messages: [] });
    const none = await quoteMail({ host: 'host_agnes' });
    assert.equal(mailQuestion(none, 'PC-1'), 'Nothing unread on PC-1. Nothing spent.');
    assert.equal(tokensNow(), 250);
});

test('an account asks about the person\'s mail', async () => {
    setup();
    const q = await quoteMail({ account: 'acct_found' });
    assert.deepEqual(calls, [{ account: 'acct_found' }]);
    assert.equal(mailQuestion(q, 'Ravi'), "Read Ravi's unread mail? 3 messages, 300 tokens.");
});

test('a refused quote is null', async () => {
    setup();
    answer = () => ({ read: false, facts: {} });
    assert.equal(await quoteMail({ host: 'host_agnes' }), null);
    answer = () => { throw Object.assign(new Error('x'), { status: 404 }); };
    assert.equal(await quoteMail({ host: 'host_agnes' }), null);
});

test('people off: no request, no count, no run, no strip', async () => {
    setup({ people: false });
    assert.equal(await quoteMail({ host: 'host_agnes' }), null);
    assert.equal(await quoteMail({ account: 'acct_found' }), null);
    assert.equal(mailWaiting('host_agnes'), 0);
    assert.equal(await runMail({ host: 'host_agnes' }, { count: 3, cost: 300, messages: ['m1'] }, 'PC-1'), null);
    assert.equal(calls.length, 0);
    assert.equal(order.length, 0);
    assert.equal(box(), null);
});

test('the role\'s wrong side sends nothing', async () => {
    setup({ role: ['people'] });
    assert.equal(await quoteMail({ host: 'host_agnes' }), null);
    assert.equal(mailWaiting('host_agnes'), 0);
    assert.equal(await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1'), null);
    assert.equal(calls.length, 0);
    setup({ role: ['machines'] });
    assert.equal(await quoteMail({ account: 'acct_found' }), null);
    assert.equal(calls.length, 0);
    assert.ok(await quoteMail({ host: 'host_agnes' }));
});

test('a run reads each message, charges on charged, files hearsay, marks every message and ends in the brief\'s words', async () => {
    setup();
    let answered = 0;
    const marks = [];
    answer = (body) => {
        answered += 1;
        marks.push(window.localStorage.getItem('mythos-looked:g1:Mythos:mail-running'));
        return { read: true, message: body.message, charged: body.message !== 'm3', facts: body.message === 'm2' ? { mythos_c_motive: NOTE } : {} };
    };
    let done = null;
    const st = await runMail({ host: 'host_agnes' }, { count: 3, cost: 300, messages: ['m1', 'm2', 'm3'] }, 'PC-1', { onDone: (s) => { done = s; } });
    assert.equal(answered, 3);
    // A mark for a reload to find, only while the run is on
    assert.deepEqual(JSON.parse(marks[0]), { kind: 'mailbox', name: 'PC-1' });
    assert.equal(window.localStorage.getItem('mythos-looked:g1:Mythos:mail-running'), null);
    assert.equal(st.read, 3);
    assert.equal(st.spent, 200);
    assert.equal(tokensNow(), 800);
    assert.equal(st.ended, 'done');
    assert.equal(done, st);
    // A flush before each read
    assert.deepEqual(order, ['flush', 'read:m1', 'flush', 'read:m2', 'flush', 'read:m3']);
    assert.deepEqual(granted, [{ type: 'grant_fact', fact: 'mythos_c_motive', entry: NOTE, heard: true }]);
    assert.deepEqual(looked(), ['m1', 'm2', 'm3']);
    assert.deepEqual(events, ['m1', 'm2', 'm3']);
    assert.equal(stripLine(), 'Read 3 messages on PC-1. 1 note for the casebook.');
    assert.ok(Object.keys(window.localStorage).some((k) => k.endsWith(':hearsay-taught')));
    assert.match(document.querySelector('.ob-mythos-tokens').textContent, /Spent 200\. 800 left\./);
    // The box is fixed on the page and offers an X once done
    assert.equal(box().style.position, 'fixed');
    const x = box().querySelector('.mythos-mailbox-close');
    assert.ok(x.classList.contains('minigame-close-button'), 'the same small X as other windows');
    assert.ok(!x.classList.contains('minigame-button'));
    assert.equal(x.getAttribute('aria-label'), 'Close');
    assert.equal(mythosBusy(), false);
});

test('the teaching line is said once a game, shared with feeds', async () => {
    setup();
    PEOPLE_PACE.teachMs = 80;
    const first = runMail({ host: 'host_agnes' }, { count: 3, cost: 300, messages: ['m1', 'm2', 'm3'] }, 'PC-1');
    let seen = false;
    await until(() => (seen = (stripLine() || '').startsWith(`${NOTE.text} ${HEARSAY_TEACH}`)));
    assert.ok(seen);
    await first;
    forgetPeopleMemory(); // a reload: the mark is kept in the game's storage
    answer = (body) => ({ read: true, message: body.message, charged: true, facts: { mythos_c_x: NOTE } });
    await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1');
    assert.equal(stripLine(), 'Read 1 message on PC-1. 1 note for the casebook.');
});

test('no clue: nothing for the case, same pace and price', async () => {
    setup();
    answer = (body) => ({ read: true, message: body.message, charged: true, facts: {} });
    const st = await runMail({ host: 'host_agnes' }, { count: 2, cost: 200, messages: ['m1', 'm2'] }, 'PC-1');
    assert.equal(st.spent, 200);
    assert.equal(stripLine(), 'Read 2 messages on PC-1. Nothing for the case.');
    assert.equal(granted.length, 0);
});

test('the subject line comes from the page, as text; a message the page lacks is just a message', async () => {
    setup();
    await runMail({ host: 'host_agnes' }, { count: 3, cost: 300, messages: ['m1', 'm2', 'm_unknown'] }, 'PC-1');
    assert.deepEqual(lines, ['Reading: Lunch', `Reading: Budget ${HOSTILE}`, 'Reading a message.']);
    assert.equal(window.__pwned, undefined);
    assert.equal(document.querySelector('.ob-mythos img'), null);
});

test('a refusal is passed over free and not marked', async () => {
    setup();
    answer = (body) => (body.message === 'm2' ? { read: false, facts: {} } : { read: true, message: body.message, charged: true, facts: {} });
    const st = await runMail({ host: 'host_agnes' }, { count: 3, cost: 300, messages: ['m1', 'm2', 'm3'] }, 'PC-1');
    assert.equal(st.spent, 200);
    assert.deepEqual(looked(), ['m1', 'm3']);
    assert.equal(stripLine(), 'Read 2 messages on PC-1. Nothing for the case. Mythos could not read 1 message: nothing spent on it. 1 message left unread.');
});

test('a lost answer is asked for once more and charged once', async () => {
    setup();
    let n = 0;
    answer = (body) => {
        n += 1;
        if (n === 1) return new Promise(() => {}); // never answers
        return { read: true, message: body.message, charged: n === 2, facts: {} };
    };
    const st = await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1');
    assert.deepEqual(calls, [{ host: 'host_agnes', message: 'm1' }, { host: 'host_agnes', message: 'm1' }]);
    assert.equal(st.spent, 100);
    assert.equal(st.read, 1);
    // Lost twice: passed over, nothing spent
    setup();
    answer = () => new Promise(() => {});
    const st2 = await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1');
    assert.equal(calls.length, 2);
    assert.equal(st2.spent, 0);
    assert.equal(tokensNow(), 1000);
});

test('a 410 stops quietly', async () => {
    setup();
    answer = (body) => { if (body.message === 'm2') throw Object.assign(new Error('gone'), { status: 410 }); return { read: true, message: body.message, charged: true, facts: {} }; };
    const st = await runMail({ host: 'host_agnes' }, { count: 3, cost: 300, messages: ['m1', 'm2', 'm3'] }, 'PC-1');
    assert.equal(st.ended, 'gone');
    assert.equal(calls.length, 2);
    assert.equal(box(), null);
    assert.equal(mythosBusy(), false);
});

test('Stop before the first read asks for nothing and says what is left', async () => {
    setup();
    MAILBOX_PACE.lineMs = 200;
    const run = runMail({ host: 'host_agnes' }, { count: 3, cost: 300, messages: ['m1', 'm2', 'm3'] }, 'PC-1');
    await until(() => box());
    box().querySelector('.ob-mythos-stop').click();
    const st = await run;
    assert.equal(st.ended, 'stopped');
    assert.equal(calls.length, 0);
    assert.equal(tokensNow(), 1000);
    assert.equal(stripLine(), 'Stopped. Read 0 messages on PC-1. 3 messages left unread.');
});

test('Stop after a read keeps that read only', async () => {
    setup();
    MAILBOX_PACE.lineMs = 60;
    const run = runMail({ host: 'host_agnes' }, { count: 3, cost: 300, messages: ['m1', 'm2', 'm3'] }, 'PC-1');
    await until(() => calls.length === 1);
    box().querySelector('.ob-mythos-stop').click();
    const st = await run;
    assert.equal(calls.length, 1);
    assert.equal(st.spent, 100);
    assert.equal(stripLine(), 'Stopped. Read 1 message on PC-1. 2 messages left unread.');
});

test('Skip reads the rest at once, same price', async () => {
    setup();
    MAILBOX_PACE.lineMs = 5000;
    const run = runMail({ host: 'host_agnes' }, { count: 3, cost: 300, messages: ['m1', 'm2', 'm3'] }, 'PC-1');
    await until(() => box());
    box().querySelector('.ob-mythos-skip').click();
    const st = await run;
    assert.equal(st.read, 3);
    assert.equal(st.spent, 300);
});

test('tokens running out stop the run before the read', async () => {
    setup({ tokens: 150 });
    const st = await runMail({ host: 'host_agnes' }, { count: 3, cost: 300, messages: ['m1', 'm2', 'm3'] }, 'PC-1');
    assert.equal(st.ended, 'tokens');
    assert.equal(calls.length, 1);
    assert.equal(tokensNow(), 50);
    assert.equal(stripLine(), 'Not enough tokens for the next message (100 tokens). Read 1 message on PC-1. 2 messages left unread.');
});

test('only one Mythos run at a time', async () => {
    setup();
    MAILBOX_PACE.lineMs = 100;
    const run = runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1');
    await until(() => box());
    assert.equal(mythosBusy(), true);
    assert.equal(await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1'), null);
    await run;
    // A machine run in the network view counts too
    window.MinigameFramework.currentMinigame = { hail: { running: true } };
    assert.equal(mythosBusy(), true);
    assert.equal(await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1'), null);
    window.MinigameFramework.currentMinigame = null;
});

test('mailWaiting counts by the mail program\'s rule, less Mythos reads, and the marks survive a reload', async () => {
    setup({ mailState: { mailboxes: { box_pc: { messages: [{ id: 'm3', read: true }, { id: 'm_late', read: false }] } } } });
    // m1, m2 unread; m3 read by the player; m_old authored read; m_sent sent; m_late delivered
    assert.equal(mailWaiting('host_agnes'), 3);
    assert.equal(calls.length, 0);
    await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1');
    assert.equal(mailWaiting('host_agnes'), 2);
    forgetMailboxMemory(); // a reload
    assert.deepEqual([...mailLookedByMythos()], ['m1']);
    assert.equal(mailWaiting('host_agnes'), 2);
    assert.equal(mailWaiting('host_nowhere'), 0);
});

// ── part C: the finished strip stays, and the one offer every hook uses ──

let alerts;
let asked;
function offerSetup(opts = {}) {
    setup(opts);
    alerts = []; asked = [];
    window.gameAlert = (text) => { alerts.push(text); };
    window.healthUI = { blinks: 0, blinkTokens() { this.blinks += 1; } };
    window.gameConfirm = async (text, yes, no) => { asked.push({ text, yes, no }); return window.__say ?? true; };
    window.__say = true;
}

test('the finished strip stays until X, or until another Mythos run starts', async () => {
    setup();
    assert.equal('closeMs' in MAILBOX_PACE, false);
    await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1');
    await new Promise((r) => setTimeout(r, 30));
    assert.ok(box(), 'still there after the run');
    // Another run takes the finished one away and shows its own
    await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m2'] }, 'PC-1');
    assert.equal(document.querySelectorAll('[data-mythos-mailbox]').length, 1);
    box().querySelector('.mythos-mailbox-close').click();
    assert.equal(box(), null);
    // closeFinishedMail leaves a run still going
    MAILBOX_PACE.lineMs = 100;
    const run = runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m3'] }, 'PC-1');
    await until(() => box());
    closeFinishedMail();
    assert.ok(box());
    await run;
});

test('offerMail: yes starts the run, in the cast price question\'s yes/no', async () => {
    offerSetup();
    assert.equal(await offerMail({ host: 'host_agnes' }, 'PC-1'), 'started');
    assert.deepEqual(asked, [{ text: 'Read the unread mail on PC-1? 3 messages, 300 tokens. You have 1,000.', yes: 'Use Mythos', no: 'Not now' }]);
    await until(() => !mythosBusy());
    assert.equal(stripLine(), 'Read 3 messages on PC-1. 1 note for the casebook.');
});

test('offerMail: No sends nothing more and spends nothing', async () => {
    offerSetup();
    window.__say = false;
    assert.equal(await offerMail({ host: 'host_agnes' }, 'PC-1'), 'no');
    assert.deepEqual(calls, [{ host: 'host_agnes' }]);
    assert.equal(box(), null);
    assert.equal(tokensNow(), 1000);
});

test('offerMail: count 0 says its line and asks nothing; refused and no answer are none, in silence', async () => {
    offerSetup();
    answer = () => ({ count: 0, cost: 0, messages: [] });
    assert.equal(await offerMail({ host: 'host_agnes' }, 'PC-1'), 'empty');
    assert.deepEqual(alerts, ['Nothing unread on PC-1. Nothing spent.']);
    assert.equal(asked.length, 0);
    alerts = [];
    answer = () => { throw Object.assign(new Error('no'), { status: 403 }); };
    assert.equal(await offerMail({ host: 'host_agnes' }, 'PC-1'), 'none');
    answer = () => new Promise(() => {});
    assert.equal(await offerMail({ host: 'host_agnes' }, 'PC-1'), 'none');
    assert.deepEqual(alerts, []);
    assert.equal(asked.length, 0);
});

test('offerMail: affording none says so as a line, not a question, and blinks the tokens', async () => {
    offerSetup({ tokens: 50 });
    assert.equal(await offerMail({ host: 'host_agnes' }, 'PC-1'), 'no');
    assert.equal(asked.length, 0);
    assert.deepEqual(alerts, ['Not enough tokens to read the unread mail on PC-1. Each message costs 100. Nothing spent.']);
    assert.equal(window.healthUI.blinks, 1);
});

test('offerMail: another run on says the busy line and sends nothing', async () => {
    offerSetup();
    window.MinigameFramework.currentMinigame = { hail: { running: true } };
    assert.equal(await offerMail({ host: 'host_agnes' }, 'PC-1'), 'busy');
    window.MinigameFramework.currentMinigame = null;
    assert.deepEqual(alerts, ['Mythos is still working. Stop it first, or wait.']);
    assert.equal(calls.length, 0);
});

test('offerMail: people off or the wrong side is none, with nothing sent or said', async () => {
    offerSetup({ people: false });
    assert.equal(await offerMail({ host: 'host_agnes' }, 'PC-1'), 'none');
    offerSetup({ role: ['people'] });
    assert.equal(await offerMail({ host: 'host_agnes' }, 'PC-1'), 'none');
    assert.deepEqual([calls.length, alerts.length, asked.length], [0, 0, 0]);
});

test('a mail device that lists no account counts nothing: no button, no glow', () => {
    for (const ids of [undefined, [], 'acct_pc']) {
        setup();
        window.rooms.office.objects.pc.scenarioData.contents[0].minigameData = { accountIds: ids };
        assert.equal(mb.mailDevice('host_agnes'), false, String(ids));
        assert.equal(mailWaiting('host_agnes'), 0, String(ids));
    }
});

/** The PC also holds a found account whose mail the page has not fetched. */
function unloadedSetup() {
    setup({ seeds: [{ id: 'm_old', mailbox: 'box_pc', subject: 'Old' }] });
    window.rooms.office.objects.pc.scenarioData.contents[0].minigameData.accountIds = ['acct_pc', 'acct_found'];
}

test('a found account with no mail on the page counts until a quote says otherwise, and "none" wears off', async () => {
    unloadedSetup();
    assert.equal(mailWaiting('host_agnes'), 1);
    assert.equal(mb.mailUnloaded('host_agnes'), true);
    assert.equal(calls.length, 0); // no request to count
    answer = () => ({ count: 2, cost: 200, messages: ['r1', 'r2'] });
    await quoteMail({ host: 'host_agnes' });
    assert.equal(mailWaiting('host_agnes'), 2);
    answer = (body) => (body.message ? { read: true, message: body.message, charged: true, facts: {} } : { count: 0, cost: 0, messages: [] });
    await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['r1'] }, 'PC-1');
    assert.deepEqual(lines.slice(-1), ['Reading a message.']);
    assert.equal(mailWaiting('host_agnes'), 1); // r2
    await quoteMail({ host: 'host_agnes' });
    assert.equal(mailWaiting('host_agnes'), 0);
    const ms = MAILBOX_PACE.noneMs;
    MAILBOX_PACE.noneMs = 0;
    assert.equal(mailWaiting('host_agnes'), 1);
    MAILBOX_PACE.noneMs = ms;
});

test('a found account whose mail is on the page is counted from the page', () => {
    unloadedSetup();
    window.gameScenario.social.mailClient.seededMessages.push({ id: 'r_old', mailbox: 'box_ravi', subject: 'x' });
    assert.equal(mailWaiting('host_agnes'), 0);
    assert.equal(mb.mailUnloaded('host_agnes'), false);
});

test('an answer lost twice forgets the machine\'s quote', async () => {
    unloadedSetup();
    answer = () => ({ count: 2, cost: 200, messages: ['r1', 'r2'] });
    await quoteMail({ host: 'host_agnes' });
    assert.equal(mailWaiting('host_agnes'), 2);
    answer = () => { throw new Error('no answer'); };
    await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['r1'] }, 'PC-1');
    assert.equal(mailWaiting('host_agnes'), 1);
    assert.equal(tokensNow(), 1000);
});

test('a message on the page whose answer was lost twice stops counting once the server says it was read', async () => {
    setup();
    answer = (body) => { if (body.message) throw new Error('no answer'); return { count: 2, cost: 200, messages: ['m2', 'm3'] }; };
    assert.equal(mailWaiting('host_agnes'), 3);
    await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1');
    assert.equal(mailWaiting('host_agnes'), 3);
    await quoteMail({ host: 'host_agnes' });
    assert.equal(mailWaiting('host_agnes'), 2);
    assert.deepEqual(looked(), []); // its note never came, so the message isn't marked as read by Mythos
    // Still on the server's list: it was never read, so it still counts
    setup();
    answer = (body) => { if (body.message) throw new Error('no answer'); return { count: 3, cost: 300, messages: ['m1', 'm2', 'm3'] }; };
    await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1');
    await quoteMail({ host: 'host_agnes' });
    assert.equal(mailWaiting('host_agnes'), 3);
});

test('Stop pressed while an answer is lost: the message is not asked for again', async () => {
    setup();
    answer = () => { document.querySelector('.ob-mythos-stop').click(); throw new Error('no answer'); };
    const st = await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1');
    assert.equal(calls.length, 1);
    assert.equal(st.ended, 'stopped');
    assert.equal(tokensNow(), 1000);
});

test('the box sits under the top controls it would cover, measures again on resize, and stops listening when gone', async () => {
    setup();
    const H = window.innerHeight;
    const control = (id, rect) => {
        const el = document.createElement('button');
        el.id = id;
        el.getBoundingClientRect = () => ({ width: rect.right - rect.left, height: rect.bottom - rect.top, ...rect });
        document.body.appendChild(el);
        return el;
    };
    const x = control('minigame-close', { left: 790, right: 830, top: 15, bottom: 55 });
    control('hud-menu-button', { left: 0, right: 40, top: 8, bottom: 90 }); // off to the side: not overlapped
    await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1');
    assert.equal(box().style.top, '63px');
    assert.equal(box().style.zIndex, '2000');
    x.getBoundingClientRect = () => ({ left: 790, right: 830, top: 15, bottom: H, width: 40, height: H - 15 });
    window.dispatchEvent(new window.Event('resize'));
    assert.equal(box().style.top, `${Math.round(H * 0.3)}px`);
    const gone = box();
    gone.querySelector('.mythos-mailbox-close').click();
    gone.style.top = '1px';
    window.dispatchEvent(new window.Event('resize'));
    window.dispatchEvent(new window.Event('orientationchange'));
    assert.equal(gone.style.top, '1px');
});

test('the message lane is asked to place itself again when the box opens, when it finishes and when it goes', async () => {
    setup();
    const seen = [];
    window.hudLanesRelayout = () => seen.push(!box() ? 'gone' : box().querySelector('.mythos-mailbox-close') ? 'finished' : 'up');
    try {
        await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1');
        assert.equal(seen[0], 'up');
        assert.equal(seen.at(-1), 'finished', 'after Skip and Stop have gone and the X has come');
        box().querySelector('.mythos-mailbox-close').click();
        assert.equal(seen.at(-1), 'gone');
    } finally { delete window.hudLanesRelayout; }
});

test('the box never clips its buttons: only the line scrolls', async () => {
    setup();
    await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1');
    assert.equal(box().style.maxHeight, '');
    assert.equal(box().style.overflowY, '');
    const css = readFileSync(new URL('../../public/break_escape/css/osint-browser-minigame.css', import.meta.url), 'utf8');
    assert.match(css, /\.mythos-mailbox-box \.ob-mythos-line \{[^}]*max-height:[^}]*overflow-y: auto/);
    assert.doesNotMatch(css, /\.mythos-mailbox-box( \.ob-mythos)? \{[^}]*overflow/);
    assert.match(css, /\.ob-mythos-buttons button \{[^}]*min-height: 44px/);
});

test('filing that throws after the first of two notes shows and counts the one held', async () => {
    setup();
    const second = { ...NOTE, text: 'A second note that was not filed' };
    answer = (body) => ({ read: true, message: body.message, charged: true, facts: { mythos_c_motive: NOTE, mythos_c_means: second } });
    window.applyActions = async (actions) => {
        window.gameState.globalVariables[`se_intel_${actions[0].fact}`] = true;
        throw new Error('part-way');
    };
    const st = await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1');
    assert.equal(st.notes, 1);
    assert.match(stripLine(), /^Read 1 message on PC-1\. 1 note for the casebook\./);
    assert.equal(st.line.includes(second.text), false);
});

test('the could-not-read line uses the assistant\'s own name', async () => {
    setup();
    window.gameScenario.networkView.assistant.name = 'Helper';
    answer = () => ({ read: false, facts: {} });
    await runMail({ host: 'host_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1');
    assert.match(stripLine(), /Helper could not read 1 message: nothing spent on it\./);
});

// ── a sign-in PC as the server sends it: no contents, no mythosReads (Game#filter_requires_and_contents_recursive) ──
const settle = () => new Promise((r) => setTimeout(r, 5));
function strippedSetup(opts) {
    setup(opts);
    window.rooms = { office: { objects: { pc: { scenarioData: { id: 'pc_agnes', type: 'pc', name: 'PC-1', lockType: 'login', locked: true, hasContents: true } } } } };
}
const shapes = [['the stripped PC', () => {}], ['a room not loaded', () => { window.rooms = {}; }]];

for (const [what, shape] of shapes) {
    test(`${what}: the free quote says what is unread, once, and the page is told`, async () => {
        strippedSetup(); shape();
        let told = 0;
        const on = (e) => { assert.equal(e.detail.host, 'pc_agnes'); told += 1; };
        window.addEventListener('mythos-mail-known', on);
        try {
            assert.equal(mailWaiting('pc_agnes'), 0);
            assert.equal(mb.mailUnloaded('pc_agnes'), true); // a cast asks the server
            assert.equal(mb.mailDevice('pc_agnes'), false);
            for (let i = 0; i < 20; i += 1) mailWaiting('pc_agnes'); // the glow's ticks
            await settle();
            assert.deepEqual(calls, [{ host: 'pc_agnes' }]);
            assert.equal(told, 1);
            assert.equal(mailWaiting('pc_agnes'), 3);
            assert.equal(mb.mailUnloaded('pc_agnes'), false);
            assert.equal(mb.mailDevice('pc_agnes'), true);
            window.mailState = { mailboxes: { box_pc: { messages: [{ id: 'm1', read: true }] } } };
            assert.equal(mailWaiting('pc_agnes'), 2); // read by the player since
            assert.equal(calls.length, 1);
        } finally { window.removeEventListener('mythos-mail-known', on); }
    });
}

test('the stripped PC: the offer asks, reads and then knows there is nothing left', async () => {
    strippedSetup();
    window.gameConfirm = async () => true;
    let ended;
    const done = new Promise((r) => { ended = r; });
    assert.equal(await offerMail({ host: 'pc_agnes' }, 'PC-1', { onDone: ended }), 'started');
    await done;
    assert.equal(window.gameState.globalVariables[TOKENS], 700);
    answer = () => ({ count: 0, cost: 0, messages: [] });
    assert.equal(mailWaiting('pc_agnes'), 0);
    await settle();
    const asked = calls.length;
    assert.equal(mailWaiting('pc_agnes'), 0);
    assert.equal(mb.mailUnloaded('pc_agnes'), false);
    assert.equal(mb.mailDevice('pc_agnes'), true); // has a mail program, nothing unread
    await settle();
    assert.equal(calls.length, asked);
});

test('a PC with no mailbox is asked about once, and again when an account opens or the refusal is old', async () => {
    strippedSetup();
    window.gameState.globalVariables.acct_mm_ravi = false;
    answer = () => ({ read: false, facts: {} });
    const { askMs, refusedMs } = MAILBOX_PACE;
    MAILBOX_PACE.askMs = 0;
    try {
        mailWaiting('pc_agnes'); await settle();
        for (let i = 0; i < 5; i += 1) { assert.equal(mailWaiting('pc_agnes'), 0); await settle(); }
        assert.equal(calls.length, 1);
        assert.equal(mb.mailUnloaded('pc_agnes'), false);
        assert.equal(mb.mailDevice('pc_agnes'), false);
        window.gameState.globalVariables.acct_mm_ravi = true;
        assert.equal(mb.mailUnloaded('pc_agnes'), true);
        mailWaiting('pc_agnes'); await settle();
        assert.equal(calls.length, 2);
        MAILBOX_PACE.refusedMs = 0;
        mailWaiting('pc_agnes'); await settle();
        assert.equal(calls.length, 3); // the refusal is old
        mailWaiting('pc_agnes'); await settle();
        assert.equal(calls.length, 3); // an answer that no longer holds: spaced out by retryMs
    } finally { Object.assign(MAILBOX_PACE, { askMs, refusedMs }); }
});

test('mail delivered after a "nothing unread" answer is asked about, not hidden until the answer is old', async () => {
    strippedSetup();
    window.mailState = { mailboxes: { box_pc: { messages: [] } } };
    answer = () => ({ count: 0, cost: 0, messages: [] });
    const { askMs } = MAILBOX_PACE;
    MAILBOX_PACE.askMs = 0;
    try {
        mailWaiting('pc_agnes'); await settle();
        mailWaiting('pc_agnes'); await settle();
        assert.equal(calls.length, 1);
        assert.equal(mb.mailUnloaded('pc_agnes'), false);
        window.mailState.mailboxes.box_pc.messages.push({ id: 'm_late', read: false });
        assert.equal(mb.mailUnloaded('pc_agnes'), true); // a tap asks instead of saying there is none
        answer = () => ({ count: 1, cost: 100, messages: ['m_late'] });
        mailWaiting('pc_agnes'); await settle();
        assert.equal(calls.length, 2);
        assert.equal(mailWaiting('pc_agnes'), 1);
    } finally { MAILBOX_PACE.askMs = askMs; }
});

test('a held object that is no sign-in PC is never asked about', async () => {
    strippedSetup();
    window.rooms.office.objects.pc.scenarioData.lockType = 'pin';
    assert.equal(mailWaiting('pc_agnes'), 0);
    assert.equal(mb.mailUnloaded('pc_agnes'), false);
    await settle();
    assert.equal(calls.length, 0);
});

test('no answer about a PC: nothing shown, no storm of requests, and a cast still asks', async () => {
    strippedSetup();
    answer = () => { throw new Error('offline'); };
    for (let i = 0; i < 10; i += 1) { assert.equal(mailWaiting('pc_agnes'), 0); await settle(); }
    assert.equal(calls.length, 1);
    assert.equal(mb.mailUnloaded('pc_agnes'), true);
});

test('the stripped PC on the wrong side, or with people off, is never asked about', async () => {
    for (const opts of [{ role: ['people'] }, { people: false }]) {
        strippedSetup(opts);
        assert.equal(mailWaiting('pc_agnes'), 0);
        assert.equal(mb.mailUnloaded('pc_agnes'), false);
        await settle();
        assert.equal(calls.length, 0);
    }
});

test('a background quote for another machine does not settle a lost message', async () => {
    strippedSetup();
    answer = (body) => { if (body.message) throw new Error('lost'); return { count: 1, cost: 100, messages: ['m1'] }; };
    await runMail({ host: 'pc_agnes' }, { count: 1, cost: 100, messages: ['m1'] }, 'PC-1');
    answer = () => ({ count: 0, cost: 0, messages: [] });
    await quoteMail({ host: 'pc_other' });
    answer = () => ({ count: 1, cost: 100, messages: ['m1'] });
    await quoteMail({ host: 'pc_agnes' });
    assert.equal(mailWaiting('pc_agnes'), 1);
});
