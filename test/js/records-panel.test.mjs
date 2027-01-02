// H7b R1: the staff desk's records button and window (minigames/container/records-panel.js), the runtime's
// recordsPick (systems/deduction-runtime.js) and the desktop's mount (container-minigame.js). The server's
// answers are written from CONTRACT_PICK.md. Run with: node test/js/records-panel.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const FIX = JSON.parse(readFileSync(join(here, 'fixtures/social_deduction/runtime-core.json'), 'utf8'));
const dir = mkdtempSync(join(tmpdir(), 'records-panel-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
put('utils/helpers.js', 'export function makeDraggable() {}\n');
put('utils/conditional-text.js', 'export function resolveObjectField(o, f, d) { return (o && o[f] != null) ? o[f] : d; }\n');
put('systems/inventory.js', 'export async function addToInventory() { return { ok: true }; }\n' +
    'export function removeFromInventory() {}\nexport function inventoryImageKey(d) { return d?.type; }\n');
for (const rel of ['utils/display-dashes.js', 'utils/read-action.js', 'utils/escape-html.js', 'utils/more-below.js', 'utils/scroll-cue.js',
    'utils/computer-keywords.js', 'utils/pc-monitor.js', 'utils/npc-headshot.js', 'utils/pc-taskbar.js', 'utils/author-html.js',
    'utils/remote-host-text.js', 'utils/compromise-bolt.js', 'utils/sync-before-fetch.js', 'utils/desktop-answer.js', 'utils/container-read.js',
    'utils/note-read-on-open.js',
    'minigames/container/container-item-image.js', 'minigames/framework/base-minigame.js', 'minigames/container/container-minigame.js',
    'minigames/container/cached-accounts-panel.js', 'minigames/container/records-panel.js', 'minigames/helpers/ask-menu.js', 'ui/modal-stack.js',
    'minigames/network-view/ops-model.js', 'minigames/network-view/attack-words.js', 'minigames/network-view/attack-fit.js',
    'systems/pc-sessions.js', 'systems/mfa-client.js', 'systems/helpdesk-client.js',
    'systems/deduction-runtime.js', 'systems/deduction-strings.js', 'systems/body-search.js', 'systems/social-deduction.js',
    'systems/player-idle.js', 'systems/global-writer.js', 'systems/social-intel.js', 'systems/npc-events.js']) copy(rel);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const imp = (rel) => import(pathToFileURL(join(dir, rel)).href);
const R = await imp('minigames/container/records-panel.js');
const RT = await imp('systems/deduction-runtime.js');
const { default: Dispatcher } = await imp('systems/npc-events.js');
const { ContainerMinigame } = await imp('minigames/container/container-minigame.js');
const { PcSessions } = await imp('systems/pc-sessions.js');

const clone = (v) => JSON.parse(JSON.stringify(v));
const settle = async (n = 10) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const bodyText = () => $('.records-body')?.textContent || '';
const choices = () => $$('.records-choice').map((b) => b.textContent);
const press = (label) => {
    const b = $$('.records-choice').find((x) => x.textContent === label);
    assert.ok(b, `a choice "${label}" among ${JSON.stringify(choices())}`);
    b.click();
};

const HOSTILE = '<img src=x onerror="window.pwned=1">';
const RECORDS = (over = {}) => ({ pc: 'fd_desk', name: 'the front desk records', topics: ['location', 'belongings'], spent: false,
    lines: { done: 'Export logged. Duty manager notified.', again: 'Already copied.', empty: 'Nothing left here.' }, ...over });
const fact = (id, suspect, how = 'hack') => ({ [id]: { deduction: { suspect, clue: 'van' }, text: 't', origin: { how, place: 'the front desk records' } } });

/** A dealt case with two people; `answer(body)` is the server. */
function game({ answer = () => ({ found: false, reason: 'closed' }), known = [], tiles = { location: 2, interests: 1, belongings: 1 }, people = null, picks = null } = {}) {
    document.body.innerHTML = '';
    document.head.innerHTML = '';
    const social = clone(FIX.social);
    social.people = people || [{ id: 's1', name: 'Ash Reed' }, { id: 's2', name: 'Bo Lane' }];
    social.deduction.suspects = ['s1', 's2'];
    social.deduction.clues = { van: { label: 'The white van' } };
    social.deduction.skeleton = {};
    social.deduction.topicClues = { tiles, chat: { questions: { belongings: { other: 'Bag of {name}?' } } } };
    social.intelFacts = {};
    const posts = [];
    const alerts = [];
    window.gameState = { globalVariables: {} };
    window.gameScenario = { social, deductionCase: { known, ...(picks ? { recordsPicks: picks } : {}) } };
    window.eventDispatcher = new Dispatcher();
    window.gameAlert = (...a) => alerts.push(a[0]);
    window.MinigameFramework = { currentMinigame: null };
    window.stateSync = { nextClientTs: () => 1, applyServerWrites() {}, async sync() {}, async syncConfirmed() { return true; } };
    const api = { async post(endpoint, body) { posts.push({ endpoint, body: clone(body) }); return answer(body); } };
    const rt = RT.installDeductionRuntime({ scenario: window.gameScenario, dispatcher: window.eventDispatcher, api });
    return { rt, posts, alerts, social };
}

const openWin = (records = RECORDS(), extra = {}) => R.openRecordsWindow({ pcId: 'fd_desk', records, ...extra });

test('Who, Topic, one confirm; Back at each level; no "Yourself"; X closes', () => {
    const t = game();
    let closed = 0;
    openWin(RECORDS(), { onClose: () => closed++ });
    assert.equal($('.records-title').textContent, 'Front desk records');
    assert.ok(bodyText().includes(R.RECORDS_INTRO_TEXT), 'the one copy is said before any choice');
    assert.deepEqual(choices(), ['Ash Reed', 'Bo Lane', 'Back']);
    press('Bo Lane');
    assert.deepEqual(choices(), ['Where was Bo Lane last night?', 'Bag of Bo Lane?', 'Back'], 'the desk offers no interests');
    press('Bag of Bo Lane?');
    assert.ok(bodyText().includes(R.RECORDS_CONFIRM_TEXT));
    assert.deepEqual(choices(), ['Copy it', 'Back']);
    press('Back');
    assert.equal(choices().length, 3);
    press('Back');
    assert.deepEqual(choices(), ['Ash Reed', 'Bo Lane', 'Back']);
    press('Back');
    assert.equal($('.records-overlay'), null);
    openWin(RECORDS(), { onClose: () => closed++ });
    $('.records-x').click();
    assert.equal($('.records-overlay'), null);
    assert.equal(closed, 2);
    assert.equal(t.posts.length, 0, 'nothing was sent');
});

test('no records key: no button and no window', () => {
    game();
    const host = document.createElement('div');
    for (const records of [null, undefined]) {
        assert.equal(R.mountRecordsPanel(host, { pcId: 'fd_desk', records }), null);
        assert.equal(R.openRecordsWindow({ pcId: 'fd_desk', records }), null);
    }
    assert.equal(host.childElementCount, 0);
});

test('a pick posts person and topic, grants the clue, shows the line; the desk is then spent', async () => {
    const t = game({ answer: () => ({ found: true, facts: fact('tc_s2_location_0', 's2'), line: 'Export logged. Duty manager notified.',
        case: { recordsPicks: { fd_desk: 'tc_s2_location_0' } } }) });
    const host = document.createElement('div');
    document.body.appendChild(host);
    const records = RECORDS();
    const panel = R.mountRecordsPanel(host, { pcId: 'fd_desk', records });
    assert.equal($('#records-btn').textContent, 'Front desk records');
    assert.equal($('.records-tag').hidden, true);
    $('#records-btn').click();
    press('Bo Lane');
    press('Where was Bo Lane last night?');
    press('Copy it');
    await settle();
    assert.deepEqual(t.posts, [{ endpoint: '/deduction/records_pick', body: { pc: 'fd_desk', suspect: 's2', topic: 'location' } }]);
    assert.equal(window.gameState.globalVariables.se_intel_tc_s2_location_0, true);
    assert.ok(bodyText().includes('Export logged. Duty manager notified.'));
    assert.ok(bodyText().includes('Bo Lane: The white van.'));
    assert.equal(t.alerts.length, 1, 'the usual clue-found notice, once');
    assert.equal($('.records-tag').hidden, false);
    $('.records-x').click();
    $('#records-btn').click();
    assert.equal(bodyText(), 'Already copied.');
    assert.equal(choices().length, 0);
    panel.destroy();
    assert.equal($('.records-overlay'), null, 'the desktop closing closes the window');
});

test('spent after a reload: from the desktop answer or from the case view', () => {
    for (const [records, picks] of [[RECORDS({ spent: true }), null], [RECORDS(), { fd_desk: 'tc_s1_location_0' }]]) {
        const t = game({ picks });
        openWin(records);
        assert.equal(bodyText(), 'Already copied.');
        assert.equal(choices().length, 0);
        assert.equal(t.posts.length, 0);
    }
});

test('a repeat answer reads as already copied; a clue only heard takes the found origin', async () => {
    const t = game({ answer: () => ({ found: true, repeat: true, facts: fact('tc_s1_location_0', 's1'), line: 'Already copied.' }) });
    t.social.intelFacts.tc_s1_location_0 = { deduction: { suspect: 's1', clue: 'van' }, origin: { how: 'talk' } };
    window.gameState.globalVariables.se_intel_tc_s1_location_0 = true;
    openWin();
    press('Bo Lane');
    press('Where was Bo Lane last night?');
    press('Copy it');
    await settle();
    assert.ok(bodyText().includes('Already copied.'));
    assert.ok(bodyText().includes('Ash Reed: The white van.'), 'the stored clue is named for its own person');
    assert.equal(t.social.intelFacts.tc_s1_location_0.origin.how, 'hack');
});

test('lists: certain topics drop out, dealt-none topics too, and an empty list says so', () => {
    game({ known: ['s1/location', 's1/belongings', 's2/location'] });
    openWin();
    assert.deepEqual(choices(), ['Bo Lane', 'Back']);
    press('Bo Lane');
    assert.deepEqual(choices(), ['Bag of Bo Lane?', 'Back']);
    const t = game({ known: ['s1/location', 's2/location'], tiles: { location: 2, interests: 1, belongings: 0 } });
    openWin();
    assert.equal(bodyText(), 'Nothing left here.');
    assert.equal(choices().length, 0);
    assert.equal(t.posts.length, 0);
});

test('a second press while one is out sends nothing; X still closes and the clue still lands', async () => {
    let release;
    const t = game({ answer: () => new Promise((r) => { release = r; }) });
    const records = RECORDS();
    openWin(records);
    press('Ash Reed');
    press('Where was Ash Reed last night?');
    const copyButton = $$('.records-choice')[0];
    copyButton.click();
    copyButton.click();
    await settle();
    assert.equal(copyButton.disabled, true);
    assert.equal(t.posts.length, 1);
    assert.deepEqual(await t.rt.recordsPick({ pc: 'fd_desk', suspect: 's2', topic: 'location' }), { ok: false, reason: 'busy' });
    $('.records-x').click();
    release({ found: true, facts: fact('tc_s1_location_0', 's1'), line: 'done' });
    await settle();
    assert.equal(t.posts.length, 1);
    assert.equal(window.gameState.globalVariables.se_intel_tc_s1_location_0, true);
    assert.equal(records.spent, true);
    assert.equal($('.records-overlay'), null);
});

test('each refusal has its words, and nothing is granted or spent', async () => {
    const cases = [
        [() => ({ found: false, reason: 'not_admin' }), R.RECORDS_LOST_ADMIN_TEXT],
        [() => ({ found: false, reason: 'closed' }), R.RECORDS_CLOSED_TEXT],
        [() => ({ found: false, reason: 'not_staff' }), R.RECORDS_REFUSED_TEXT],
        [() => ({ found: false, reason: 'not_offered' }), R.RECORDS_REFUSED_TEXT],
        [() => ({ found: false, reason: 'nothing_new', line: 'Nothing left here.' }), 'Nothing left here.'],
        [() => { throw Object.assign(new Error('x'), { status: 422, body: { error: 'bad request' } }); }, R.RECORDS_FAILED_TEXT],
        [() => { throw Object.assign(new Error('x'), { status: 409, body: { error: 'not_dealt' } }); }, R.RECORDS_FAILED_TEXT],
        [() => { throw new Error('down'); }, R.RECORDS_FAILED_TEXT]
    ];
    for (const [answer, words] of cases) {
        game({ answer });
        const records = RECORDS();
        openWin(records);
        press('Ash Reed');
        press('Where was Ash Reed last night?');
        press('Copy it');
        await settle();
        assert.ok(bodyText().includes(words), `${words} <- ${bodyText()}`);
        assert.equal(records.spent, false);
        assert.deepEqual(window.gameState.globalVariables, {});
        $('.records-x').click();
    }
});

test('hostile names, labels and lines are shown as text', async () => {
    game({ people: [{ id: 's1', name: HOSTILE }, { id: 's2', name: 'Bo' }], answer: () => ({ found: true, facts: {}, line: HOSTILE }) });
    const host = document.createElement('div');
    document.body.appendChild(host);
    R.mountRecordsPanel(host, { pcId: 'fd_desk', records: RECORDS({ name: HOSTILE }) });
    $('#records-btn').click();
    assert.equal(choices()[0], HOSTILE);
    press(HOSTILE);
    press(`Where was ${HOSTILE} last night?`);
    press('Copy it');
    await settle();
    assert.ok(bodyText().includes(HOSTILE));
    assert.equal(document.querySelector('img'), null);
    assert.equal(window.pwned, undefined);
});

// ── the desktop's mount: the real container screen over a sign-in desktop ──
async function desktop(extra) {
    game();
    window.openModalCount = () => 0;
    window.breakEscapeConfig = { gameId: 9 };
    window.inventory = { items: [] };
    window.playUISound = () => {};
    window.ApiClient = { login: async () => ({ success: true }), logout: async () => ({ success: true }) };
    window.fetch = globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ contents: [], session: { npcId: 'sam', username: 'admin', via: 'password', access: 'admin' }, ...clone(extra) }) });
    window.pcSessions = new PcSessions();
    await window.pcSessions.signIn('fd_desk', 'admin', 'x');
    const el = document.createElement('div');
    document.body.appendChild(el);
    const m = new ContainerMinigame(el, { containerItem: { scenarioData: { id: 'fd_desk', name: 'Front desk PC', type: 'pc', lockType: 'login', locked: true } }, desktopMode: true });
    window.MinigameFramework = { currentMinigame: m, mainGameScene: {}, endMinigame() {}, startMinigame() {} };
    m.init();
    m.start();
    for (let i = 0; i < 100 && !el.querySelector('.desktop-background'); i++) await new Promise((r) => setTimeout(r, 5));
    await new Promise((r) => setTimeout(r, 50));
    assert.ok(el.querySelector('.pc-desktop'), 'the desktop is drawn');
    return { m, el };
}

test('the sign-in desktop shows the button only with the records key, and takes it away on close', async () => {
    const plain = await desktop({});
    assert.equal(plain.el.querySelector('.records-panel'), null);
    plain.m.cleanup();
    const staff = await desktop({ records: RECORDS() });
    assert.equal(staff.el.querySelector('#records-btn')?.textContent, 'Front desk records');
    assert.ok(staff.el.querySelector('.pc-desktop-tools > .records-panel'), 'in the holder, though it loads late');
    staff.el.querySelector('#records-btn').click();
    assert.ok($('.records-overlay'));
    staff.m.cleanup();
    assert.equal($('.records-overlay'), null);
    assert.equal(staff.el.querySelector('.records-panel'), null);
});
