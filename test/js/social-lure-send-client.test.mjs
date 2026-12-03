// Lure judge port, packet LJ-C: the client side of a serverJudge phish target.
// systems/se-lure-send-client.js posts the send to POST se/lure_send (stubbed fetch here); the
// mail client does NOT write the landed global for such a target (the server does, through the
// answer's serverGlobals); on a landing the toast and the found-mail reload wait for the 5 s
// auto-reply, and the new mailbox appears in the same open terminal. A target without
// serverJudge behaves exactly as before. The real shell and a real scheduler run in jsdom.
// Run with: bin/test-js test/js/social-lure-send-client.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'social-lure-send-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js',
    'systems/phish-rules.js', 'systems/global-writer.js', 'systems/captures.js', 'systems/capture-client.js',
    'systems/social-influence.js', 'ui/influence-bar.js', 'systems/mail-scheduler.js',
    'systems/mail-ink.js', 'minigames/mail-client/mail-client-minigame.js', 'minigames/mail-client/mail-reader.js',
    'minigames/mail-client/mail-data.js', 'minigames/mail-client/mail-notification.js',
    'minigames/mail-client/mail-composer.js', 'minigames/mail-client/mail-bridge.js',
    'minigames/landing-page-builder/landing-page-model.js',
    'systems/se-lure-send-client.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
console.log = () => {};
console.warn = () => {};

const bridge = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-bridge.js')));
const lure = await import(pathToFileURL(join(dir, 'systems/se-lure-send-client.js')));
const { MailClientMinigame } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-client-minigame.js')));
const { MailScheduler } = await import(pathToFileURL(join(dir, 'systems/mail-scheduler.js')));
const { installCaptureClient } = await import(pathToFileURL(join(dir, 'systems/capture-client.js')));
installCaptureClient({ registerPart: () => {}, sync: () => {} });

const MENON_SEEDS = [{ id: 'menon_1', mailbox: 'menon', from: { name: 'Hosting', address: 'h@forum.example' }, to: 'r.menon@forum.example',
    subject: 'Your host', body: 'hello', time: '08:00', unread: true }];

function social({ serverJudge }) {
    const target = {
        id: 'forum', address: 'r.menon@forum.example', character: null,
        subjects: [{ id: 's_note', text: 'A note', topic: 'general' }],
        interests: { topics: ['general'] }, emailReplyDelay: 5,
        templateSets: { from: ['from_own'], greeting: ['greet_generic'], pretext: ['pretext_host', 'pretext_vague'], ask: ['ask_signin'] },
        primedFor: { distinctiveValues: ['hosting'], minDistinct: 1, trusts: ['*'] },
        requiredFactors: ['pretextRelevant'],
        replies: { landed: 'Thanks, signing in now.', missed: 'Who is this?' },
        outcome: { setGlobal: { lure_forum_landed: true }, landedToast: 'Ravi signed in on your page. His mailbox is now on the guest PC.' }
    };
    if (serverJudge) target.serverJudge = true;
    return {
        people: [{ id: 'menon', kind: 'cast', address: 'r.menon@forum.example', forms: { full: 'Ravi Menon' } }],
        intelFacts: { host: { provides: [{ type: 'service', value: 'hosting', label: 'the hosting', kind: 'distinctive' }] } },
        templates: {
            from_own: { part: 'from', text: '{account_name} <{account_address}>', slots: [] },
            greet_generic: { part: 'greeting', text: 'Hello,', slots: [] },
            pretext_host: { part: 'pretext', text: 'About the hosting.', slots: [], implies: [{ type: 'service', value: 'hosting' }] },
            pretext_vague: { part: 'pretext', text: 'About a thing.', slots: [] },
            ask_signin: { part: 'ask', text: 'Please sign in.', slots: [] }
        },
        mailClient: {
            accounts: [
                { id: 'guest', address: 'guest@workstation.example', displayName: 'Operator', kind: 'given', person: null, mailbox: 'guest', spoofsFrom: true },
                { id: 'menon_pc', address: 'r.menon@forum.example', displayName: 'Ravi Menon', kind: 'found', person: 'menon', unlockedBy: 'acct_menon', mailbox: 'menon', spoofsFrom: false }
            ],
            mailboxes: [{ id: 'guest' }, { id: 'menon' }],
            contacts: [{ id: 'menon', person: 'menon', name: 'Ravi Menon', addresses: ['r.menon@forum.example'], role: 'Forum', targetId: 'forum' }],
            payloadKit: [], checklistTiming: 'onSend'
        },
        phishTargets: [target]
    };
}

const message = (over = {}) => ({
    fromAccount: 'guest', to: 'r.menon@forum.example', targetId: 'forum', subject: 's_note', headerFrom: { account: true },
    templates: { from: 'from_own', greeting: 'greet_generic', pretext: 'pretext_host', ask: 'ask_signin' },
    slots: {}, attachment: null, attachmentKind: null, link: null, linkInfo: null,
    secretDraftField: 'MUST NOT RIDE', ...over
});

let clock = 0;
function openClient({ serverJudge = true, answer, fetchFoundMail } = {}) {
    clock = 0;
    MailClientMinigame._foundMailAsked = new Set();
    const sc = social({ serverJudge });
    window.gameScenario = { social: sc };
    window.gameState = { globalVariables: { phish_forum_attempts: 0, lure_forum_landed: false } };
    window.breakEscapeConfig = { apiBasePath: '/break_escape/games/7', csrfToken: 'tok', gameId: 7 };
    const toasts = [];
    window.showNotification = (text, kind) => toasts.push({ text, kind });
    const calls = [];
    const fetchFn = async (url, opts) => {
        calls.push({ url, opts, body: JSON.parse(opts.body) });
        const a = typeof answer === 'function' ? answer() : answer;
        if (a === 'reject') throw new Error('offline');
        return { ok: a.status ? a.status < 400 : true, json: async () => a.body ?? a };
    };
    const cfg = JSON.parse(JSON.stringify(sc.mailClient));
    const asks = { n: 0 };
    const scheduler = new MailScheduler({ now: () => clock });
    scheduler.init({ scenario: window.gameScenario, saved: null });
    const host = document.getElementById('host');
    host.textContent = '';
    const scene = new MailClientMinigame(host, {
        social: sc, mailClient: cfg, accountIds: ['guest', 'menon_pc'], scheduler, mailState: scheduler.state,
        globals: window.gameState.globalVariables, lureDeps: { fetch: fetchFn },
        fetchFoundMail: fetchFoundMail || (async () => { asks.n += 1; return { messages: MENON_SEEDS }; })
    });
    window.MinigameFramework = { currentMinigame: scene, endMinigame() {} };
    scene.init();
    scene.start();
    return { scene, scheduler, calls, toasts, asks, host };
}
const flush = () => new Promise((r) => setTimeout(r, 0));
const LANDED = { success: true, landed: true, serverGlobals: { lure_forum_landed: true, acct_menon: true } };

test('outcomeGlobalFor: serverJudge targets set none; others as before', () => {
    const t = social({ serverJudge: false }).phishTargets[0];
    assert.equal(bridge.outcomeGlobalFor(t, null), 'lure_forum_landed');
    assert.equal(bridge.outcomeGlobalFor({ ...t, serverJudge: true }, null), null);
    assert.equal(bridge.outcomeGlobalFor({ ...t, serverJudge: false }, null), 'lure_forum_landed');
});

test('lureSendBody keeps only the known keys plus the target; refusalLine words the codes', () => {
    const body = lure.lureSendBody({ message: message(), targetId: 'forum' });
    assert.equal(body.targetId, 'forum');
    assert.equal(body.secretDraftField, undefined);
    assert.deepEqual(body.templates, message().templates);
    assert.equal(body.landed, undefined);
    assert.match(lure.refusalLine({ reason: 'intel_missing' }), /do not know enough/);
    assert.match(lure.refusalLine({ reason: 'member_ko' }), /not at their desk/);
    assert.match(lure.refusalLine({ reason: 'unknown_target' }), /could not be sent/);
    assert.match(lure.refusalLine({ reason: 'not_serverjudged' }), /could not be sent right now/, 'retired code falls to the generic line');
    assert.equal(lure.refusalLine({ reason: 'x', message: ' Server words. ' }), 'Server words.');
    assert.match(lure.refusalLine({ reason: 'weird' }), /could not be sent/);
});

test('serverJudge send landed: posts to se/lure_send, applies serverGlobals, client writes no landed global itself', async () => {
    const { scene, scheduler, calls } = openClient({ answer: LANDED });
    scene._handleComposeSend(message());
    await flush();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, '/break_escape/games/7/se/lure_send');
    assert.equal(calls[0].opts.method, 'POST');
    assert.equal(calls[0].opts.headers['X-CSRF-Token'], 'tok');
    assert.equal(calls[0].body.targetId, 'forum');
    assert.equal(calls[0].body.subject, 's_note');
    assert.equal(calls[0].body.secretDraftField, undefined);
    // The answer's globals are mirrored at once ...
    assert.equal(window.gameState.globalVariables.lure_forum_landed, true);
    assert.equal(window.gameState.globalVariables.acct_menon, true);
    // ... and the client's own reply job carries no outcome global.
    const job = scheduler.state.jobs.find((j) => j.kind === 'text');
    assert.ok(job, 'the auto-reply is still queued by the client');
    assert.equal(job.outcomeGlobal, null);
    scene.cleanup();
});

test('serverJudge: the client never sets the landed global even when the server says miss', async () => {
    const { scene, scheduler } = openClient({ answer: { success: true, landed: false, serverGlobals: {} } });
    scene._handleComposeSend(message());
    await flush();
    clock = 5000; scheduler.tick(clock); await flush();
    // The local judge landed it (the reply arrived), but the global is the server's alone.
    assert.equal(window.gameState.globalVariables.lure_forum_landed, false);
    scene.cleanup();
});

test('toast timing: held until the 5 s auto-reply arrives, then one toast', async () => {
    const { scene, scheduler, toasts, host } = openClient({ answer: LANDED });
    scene._handleComposeSend(message());
    await flush();
    assert.equal(toasts.length, 0, 'answer is in, the reply is not: no toast yet');
    clock = 4000; scheduler.tick(clock); await flush();
    assert.equal(toasts.length, 0, 'still before the reply');
    clock = 5000; scheduler.tick(clock); await flush(); await flush();
    assert.equal(scheduler.state.jobs.length, 0, 'the reply has been delivered');
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0].text, 'Ravi signed in on your page. His mailbox is now on the guest PC.');
    assert.equal(toasts[0].kind, 'success');
    scene.cleanup();
});

test('toast timing: a reply that lands before the answer shows the toast when the answer arrives', async () => {
    let release;
    const gate = new Promise((r) => { release = r; });
    const { scene, scheduler, toasts } = openClient({ answer: () => LANDED });
    const slow = scene.params.lureDeps.fetch;
    scene.params.lureDeps.fetch = async (u, o) => { await gate; return slow(u, o); };
    scene._handleComposeSend(message());
    clock = 5000; scheduler.tick(clock); await flush();
    assert.equal(toasts.length, 0);
    release(); await flush(); await flush();
    assert.equal(toasts.length, 1);
    scene.cleanup();
});

test('found-mail reload while open: the new mailbox appears in the same terminal after the reply', async () => {
    const { scene, scheduler, asks } = openClient({ answer: LANDED });
    assert.equal(scene.accounts.some((a) => a.id === 'menon_pc'), false, 'not listed before the landing');
    assert.equal(asks.n, 0);
    scene._handleComposeSend(message());
    await flush();
    assert.equal(asks.n, 0, 'held until the reply');
    assert.equal(scene.accounts.some((a) => a.id === 'menon_pc'), false);
    clock = 5000; scheduler.tick(clock); await flush(); await flush();
    assert.equal(asks.n, 1, 'found mail reloaded once');
    assert.ok(scene.accounts.some((a) => a.id === 'menon_pc'), 'the account is listed in the open client');
    assert.ok(scene.config.seededMessages.some((m) => m.id === 'menon_1'), 'the seeds were added to the config');
    assert.ok(scene.mailState.mailboxes.menon.messages.some((m) => m.id === 'menon_1'));
    scene.cleanup();
});

test('refusal: no landing, no mailbox, a plain message', async () => {
    const { scene, scheduler, toasts, asks } = openClient({
        answer: { status: 422, body: { success: false, refused: true, reason: 'intel_missing' } } });
    scene._handleComposeSend(message());
    await flush();
    clock = 5000; scheduler.tick(clock); await flush(); await flush();
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0].kind, 'warning');
    assert.match(toasts[0].text, /do not know enough/);
    assert.equal(window.gameState.globalVariables.lure_forum_landed, false);
    assert.equal(window.gameState.globalVariables.acct_menon, undefined);
    assert.equal(asks.n, 0);
    assert.equal(scene.accounts.some((a) => a.id === 'menon_pc'), false);
    scene.cleanup();
});

test('a miss answer and an offline failure change nothing and say nothing', async () => {
    for (const answer of [{ success: true, landed: false, serverGlobals: {} }, 'reject']) {
        const { scene, scheduler, toasts, asks } = openClient({ answer });
        scene._handleComposeSend(message());
        await flush();
        clock = 5000; scheduler.tick(clock); await flush(); await flush();
        assert.equal(toasts.length, 0);
        assert.equal(asks.n, 0);
        assert.equal(window.gameState.globalVariables.acct_menon, undefined);
        scene.cleanup();
    }
});

test('a non-serverJudge target is unchanged: no post, the client sets the landed global on delivery', async () => {
    const { scene, scheduler, calls, toasts, asks } = openClient({ serverJudge: false, answer: LANDED });
    scene._handleComposeSend(message());
    await flush();
    assert.equal(calls.length, 0, 'nothing posted');
    const job = scheduler.state.jobs.find((j) => j.kind === 'text');
    assert.equal(job.outcomeGlobal, 'lure_forum_landed');
    assert.equal(window.gameState.globalVariables.lure_forum_landed, false, 'not until the reply');
    clock = 5000; scheduler.tick(clock); await flush(); await flush();
    assert.equal(window.gameState.globalVariables.lure_forum_landed, true);
    assert.equal(toasts.length, 0);
    assert.equal(asks.n, 0);
    scene.cleanup();
});
