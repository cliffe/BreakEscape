// The deduction runtime's clueCard / cluePopupCovers (slice 6a): the card data the popup reads. A case that has not
// set cluePopup gets none (so its "Noted" toast stands, as the live lodge's does); a cell's total is the cells of that
// suspect the player holds right now (never unseen ones, never role-dependent); hearsay gives a card with no total.
// Run with: bin/test-js test/js/clue-popup-runtime.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');
const writerUrl = dataUrl(read('systems/global-writer.js'));
const evalUrl = dataUrl(read('systems/social-deduction.js'));
const stringsUrl = dataUrl(read('systems/deduction-strings.js'));
const idleUrl = dataUrl(read('systems/player-idle.js'));
const intelUrl = dataUrl(read('systems/social-intel.js').split("'./global-writer.js'").join(`'${writerUrl}'`));
const entriesUrl = dataUrl(read('minigames/intel-board/casebook-entries.js').split("'../../systems/deduction-strings.js'").join(`'${stringsUrl}'`));
const RT = await import(dataUrl(read('systems/deduction-runtime.js')
    .split("'../minigames/intel-board/casebook-entries.js'").join(`'${entriesUrl}'`)
    .split("'./body-search.js'").join(`'${dataUrl(read('systems/body-search.js'))}'`)
    .split("'./social-deduction.js'").join(`'${evalUrl}'`)
    .split("'./deduction-strings.js'").join(`'${stringsUrl}'`)
    .split("'./player-idle.js'").join(`'${idleUrl}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`)
    .split("'./social-intel.js'").join(`'${intelUrl}'`)));

const scenario = (cluePopup, extra = {}) => ({
    social: {
        people: [{ id: 's1', name: 'Ngozi Okoro' }, { id: 's2', name: 'Erik Lindqvist' }],
        intelFacts: {
            a1: { label: 'A1', deduction: { suspect: 's1', clue: 'c_a' } },
            a2: { label: 'A2', deduction: { suspect: 's1', clue: 'c_b' } },
            b1: { label: 'B1', deduction: { suspect: 's2', clue: 'c_a' } },
            hs: { label: 'HS', text: 'Said to be late', hearsay: { suspect: 's2', clue: 'c_b' } },
            other: { label: 'Other' }
        },
        deduction: {
            suspects: ['s1', 's2'],
            slots: [{ id: 'one' }, { id: 'two' }],
            clues: { c_a: { slot: 'one' }, c_b: { slot: 'two' } },
            profiles: [{ id: 'p', label: 'P', text: 't', rule: { all: [{ has: 'c_a' }] } }],
            verdicts: { allowed: ['accuse', 'report'], when: 'anytime', reveal: 'end' },
            ...(cluePopup === undefined ? {} : { cluePopup }),
            ...extra
        }
    }
});

function install(cluePopup, held = [], extra = {}) {
    const sc = scenario(cluePopup, extra);
    const g = {};
    for (const f of held) g[`se_intel_${f}`] = true;
    globalThis.document = undefined; delete globalThis.document;
    globalThis.window = { __cluePopupStarted: {}, gameState: { globalVariables: g }, gameScenario: sc, stateSync: { sync() {}, nextClientTs: () => 1 }, addEventListener() {}, removeEventListener() {} };
    const rt = RT.installDeductionRuntime({ scenario: sc, api: { post: async () => ({}) } });
    return { rt, g };
}

test('a case without cluePopup has no card and covers nothing (its Noted toast stands)', () => {
    const { rt } = install(undefined, ['a1']);
    assert.equal(rt.clueCard('a1'), null);
    assert.equal(rt.cluePopupCovers('a1'), false);
    rt.uninstall();
    const off = install(false, ['a1']);
    assert.equal(off.rt.clueCard('a1'), null);
    off.rt.uninstall();
});

test('a cell card carries the suspect name and the cells of that suspect held now', () => {
    const { rt, g } = install(true, ['a1']);
    assert.deepEqual(rt.clueCard('a1'), { kind: 'cell', fact: 'a1', suspect: 's1', name: 'Ngozi Okoro', npcId: 's1', total: 1, of: 2 });
    g.se_intel_a2 = true;
    assert.equal(rt.clueCard('se_intel_a2').total, 2, 'prefixed id accepted; the count follows what is held');
    g.se_intel_b1 = true;
    assert.equal(rt.clueCard('b1').total, 1, 'another suspect counts apart');
    rt.uninstall();
});

test('the total counts held clues only: an unheld cell is never in it', () => {
    const { rt } = install(true, ['a1']);
    assert.equal(rt.clueCard('a2').total, 1);
    rt.uninstall();
});

test('hearsay gives a card with no total', () => {
    const { rt } = install(true, ['hs']);
    const c = rt.clueCard('hs');
    assert.equal(c.kind, 'hearsay');
    assert.equal(c.name, 'Erik Lindqvist');
    assert.ok(!('total' in c));
    rt.uninstall();
});

test('a fact that is neither a cell nor hearsay has no card and is not covered', () => {
    const { rt } = install(true, ['other']);
    assert.equal(rt.clueCard('other'), null);
    assert.equal(rt.cluePopupCovers('other'), false);
    assert.equal(rt.cluePopupCovers('a1'), true);
    rt.uninstall();
});

test('review R3 m1: with the popup not running (failed import or disabled) a clue is not covered and keeps its toast', () => {
    const { rt } = install(true);
    assert.equal(rt.cluePopupCovers('a1'), true);
    delete window.__cluePopupStarted;
    assert.equal(rt.cluePopupCovers('a1'), false);
    const toasts = [];
    window.gameAlert = (...a) => toasts.push(a);
    window.gameScenario.social.intelFacts.a1 = scenario(true).social.intelFacts.a1;
    rt.grantFact('a1');
    assert.equal(toasts.length, 1, 'the Noted toast comes back');
    rt.uninstall();
});

test('review R3 m2 / R4 N5: a favour batch toasts only the clues no card covers, and counts only those', async () => {
    const run = async (facts) => {
        const sc = scenario(true);
        sc.social.deduction.favours = { s1: { unlockFact: 'a1' } };
        const g = {};
        globalThis.document = undefined; delete globalThis.document;
        const toasts = [];
        globalThis.window = { __cluePopupStarted: {}, gameState: { globalVariables: g }, gameScenario: sc, gameAlert: (...a) => toasts.push(a), stateSync: { sync() {}, nextClientTs: () => 1 }, addEventListener() {}, removeEventListener() {} };
        const rt = RT.installDeductionRuntime({ scenario: sc, api: { post: async () => ({ facts, effects: [] }) } });
        await rt.doFavour('s1');
        rt.uninstall();
        return toasts.filter((t) => t[2] === rt.strings.toastTitle);
    };
    assert.deepEqual(await run({ a1: {}, a2: {} }), [], 'every clue covered by a card: no batch toast');
    const mixed = await run({ a1: {}, other: {} });
    assert.equal(mixed.length, 1);
    assert.match(mixed[0][0], /^Noted: 1 clue from /, 'the count is the uncovered clue only');
    const two = await run({ other: {}, a1: {}, a2: {} });
    assert.match(two[0][0], /^Noted: 1 clue from /);
});

test('the board grantFact path shows no Noted toast for a covered clue, and still does for an uncovered one', () => {
    const { rt } = install(true);
    const toasts = [];
    window.gameAlert = (...a) => toasts.push(a);
    window.gameScenario.social.intelFacts.a1 = scenario(true).social.intelFacts.a1;
    rt.grantFact('a1');
    assert.deepEqual(toasts, []);
    rt.grantFact('other');
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0][2], 'Noted');
    rt.uninstall();
    const off = install(undefined);
    const t2 = [];
    window.gameAlert = (...a) => t2.push(a);
    off.rt.grantFact('a1');
    assert.equal(t2.length, 1, 'a case that has not opted in keeps its toast');
    off.rt.uninstall();
});

test('lodge unchanged: eh_lodge does not opt in, so its "Noted" toast stays as it is', () => {
    const lodge = readFileSync(join(here, '../../scenarios/eh_lodge/scenario.json.erb'), 'utf8');
    assert.ok(!/cluePopup/.test(lodge));
});

test('the real grant path: social-intel grantFact writes the global, then emits intel_collected, so clueCard counts the clue just earned', async () => {
    const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));
    const { rt } = install(true);
    window.eventDispatcher = new Dispatcher();
    const seen = [];
    window.eventDispatcher.on('intel_collected', (ev) => { const d = ev?.data || ev; seen.push({ fact: d.fact, source: d.source, card: rt.clueCard(d.fact) }); });
    rt.grantFact('a1');
    rt.grantFact('a2');
    rt.grantFact('hs');
    assert.deepEqual(seen.map((x) => [x.fact, x.card?.kind, x.card?.total, x.card?.of]),
        [['a1', 'cell', 1, 2], ['a2', 'cell', 2, 2], ['hs', 'hearsay', undefined, undefined]]);
    rt.uninstall();
    delete window.eventDispatcher;
});

test('a claim answer (source deduction_claim) runs through to one merged popup card at 2/2, and a re-sent claim stays silent', async () => {
    const { JSDOM } = await import('jsdom');
    const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { pathToFileURL } = await import('node:url');
    const dir = mkdtempSync(join(tmpdir(), 'clue-claim-'));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    for (const rel of ['utils/npc-headshot.js', 'ui/clue-popup.js']) {
        mkdirSync(dirname(join(dir, rel)), { recursive: true });
        writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
    }
    const { startCluePopup } = await import(pathToFileURL(join(dir, 'ui/clue-popup.js')));
    const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));
    const { rt } = install(true);
    const dom = new JSDOM('<!doctype html><body><div id="inventory-container"></div></body>');
    const dw = dom.window;
    const dispatcher = new Dispatcher();
    window.eventDispatcher = dispatcher;
    dw.eventDispatcher = dispatcher;
    dw.deductionRuntime = rt;
    dw.npcManager = null;
    const timers = { set: () => 1, clear() {} };
    startCluePopup(dw.document, dw, { timers, reducedMotion: () => true });
    // the claim answer grants each fact with the claim's source, one after the other
    rt.grantFact('a1', { source: 'deduction_claim' });
    rt.grantFact('a2', { source: 'deduction_claim' });
    const cards = [...dw.document.querySelectorAll('.clue-popup-card')];
    assert.equal(cards.length, 1, 'two cells of one person are one card');
    assert.equal(cards[0].querySelector('.clue-popup-count').textContent, '2/2 clues about Ngozi Okoro');
    assert.equal(cards[0].querySelectorAll('.clue-popup-pip.on').length, 2);
    // a restore re-send of a fact the player already holds stays silent: emit it as the runtime does
    dispatcher.emit('intel_collected', { id: 'b1', fact: 'b1', label: 'B1', source: 'deduction_restore' });
    assert.equal(dw.document.querySelectorAll('.clue-popup-card').length, 1);
    rt.uninstall();
    delete window.eventDispatcher;
});

// Owner playtest 29 Dec, point 5: a clue found on a social page (the OSINT browser's direct grant) or earned by the
// server without a claim of this page (a live reconcile) gets the clue notice, held until the open window closes.
test('noteClue raises the Noted toast for a case clue when no popup covers it, and nothing for a non-clue fact', () => {
    const { rt } = install(undefined, ['a1']);
    const alerts = [];
    window.gameAlert = (...a) => alerts.push(a);
    assert.equal(rt.noteClue('a1', 'A1 found'), true);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0][0], 'A1 found');
    assert.equal(alerts[0][2], 'Noted');
    assert.equal(rt.noteClue('other', 'Other'), false, 'a fact outside the case keeps its old behaviour');
    assert.equal(rt.noteClue('hs', 'Said to be late'), true, 'hearsay is a clue too');
    assert.equal(alerts.length, 2);
    rt.uninstall();
});

test('noteClue leaves the notice to the popup when the popup covers the clue', () => {
    const { rt } = install(true, ['a1']);
    const alerts = [];
    window.gameAlert = (...a) => alerts.push(a);
    assert.equal(rt.noteClue('a1', 'A1'), true);
    assert.equal(alerts.length, 0);
    rt.uninstall();
});

function installEarned(earned) {
    const sc = { ...scenario(undefined), deductionCase: { earned } };
    const alerts = [];
    const events = [];
    globalThis.window = { __cluePopupStarted: {}, gameState: { globalVariables: {} }, gameScenario: sc, stateSync: { sync() {}, nextClientTs: () => 1 },
        addEventListener() {}, removeEventListener() {}, gameAlert: (...a) => alerts.push(a), eventDispatcher: { emit: (n, d) => events.push([n, d]), on() {}, off() {} } };
    const rt = RT.installDeductionRuntime({ scenario: sc, api: { post: async () => ({}) } });
    return { rt, alerts, events, g: window.gameState.globalVariables };
}

test('reconcileEarned is quiet on a restore (load) and raises the clue notice when live', () => {
    const quiet = installEarned(['a1']);
    assert.deepEqual(quiet.rt.reconcileEarned(), ['a1']);
    assert.equal(quiet.g.se_intel_a1, true);
    assert.equal(quiet.alerts.length, 0, 'a restore after a load stays quiet');
    assert.equal(quiet.events.find(([n]) => n === 'intel_collected')?.[1]?.source, 'deduction_restore');
    quiet.rt.uninstall();

    const live = installEarned(['a1']);
    assert.deepEqual(live.rt.reconcileEarned({ live: true }), ['a1']);
    assert.equal(live.alerts.length, 1, 'a cell the server earned in play is news: one Noted toast');
    assert.equal(live.alerts[0][2], 'Noted');
    assert.equal(live.events.find(([n]) => n === 'intel_collected')?.[1]?.source, 'deduction_reconcile', 'the popup hears it (it skips only restores)');
    assert.deepEqual(live.rt.reconcileEarned({ live: true }), [], 'held now: no second notice');
    assert.equal(live.alerts.length, 1);
    live.rt.uninstall();
});

test('a cell card carries its clue picture id only under the icon board view; hearsay and bad ids carry none', () => {
    const clues = { c_a: { slot: 'one', icon: 'scar' }, c_b: { slot: 'two', icon: 'ring/none' } };
    const on = install(true, ['a1', 'a2', 'hs'], { boardView: 'icons', clues });
    assert.equal(on.rt.clueCard('a1').icon, 'scar');
    assert.equal(on.rt.clueCard('a2').icon, 'ring/none', 'a "/none" clue keeps its suffix so the popup draws the slash');
    assert.ok(!('icon' in on.rt.clueCard('hs')), 'hearsay has no picture');
    on.rt.uninstall();
    const words = install(true, ['a1'], { clues });
    assert.ok(!('icon' in words.rt.clueCard('a1')), 'a case whose casebook shows no pictures gives the popup none');
    words.rt.uninstall();
    const bad = install(true, ['a1'], { boardView: 'icons', clues: { c_a: { slot: 'one', icon: '../x' }, c_b: { slot: 'two' } } });
    assert.ok(!('icon' in bad.rt.clueCard('a1')), 'an id that is not a plain icon name is dropped');
    bad.rt.uninstall();
});

test('a card says who or what the clue came from, and never shows an id', async () => {
    const { rt } = install(true, ['a1', 'a2', 'hs']);
    await import(entriesUrl);
    await new Promise((r) => setTimeout(r, 0));
    const facts = window.gameScenario.social.intelFacts;
    facts.a1.origin = { how: 'talk', from: 's2' };
    facts.a2.origin = { how: 'found', place: 'The locker' };
    facts.hs.origin = { how: 'talk', from: 'npc_unnamed_7' };
    assert.equal(rt.clueCard('a1').from, 'Erik Lindqvist said so.');
    assert.equal(rt.clueCard('a2').from, 'From the locker.');
    assert.ok(!('from' in rt.clueCard('hs')));
    rt.uninstall();
});

test('a fact with an origin record keeps its source line even when a route names an unnamed NPC', async () => {
    const { rt } = install(true, ['a1']);
    const f = window.gameScenario.social.intelFacts.a1;
    f.origin = { how: 'found', place: 'the locker' };
    f.deduction.routes = [{ via: 'npc', id: 'nobody' }];
    for (let i = 0; i < 50 && !rt.clueCard('a1').from; i++) await new Promise((r) => setTimeout(r, 10));
    assert.equal(rt.clueCard('a1').from, 'From the locker.');
    rt.uninstall();
});

test('a heard answer is never silent: the "Noted" message without the card, the card (no message) with it', () => {
    for (const cluePopup of [false, true]) {
        const { rt } = install(cluePopup);
        const alerts = [];
        window.gameAlert = (...a) => alerts.push(a);
        if (!cluePopup) delete window.__cluePopupStarted;
        assert.equal(rt.grantFact('hs', { source: 'ink', npcId: 's1' }).granted, true);
        assert.deepEqual(alerts.map((a) => [a[0], a[2]]), cluePopup ? [] : [['Said to be late', 'Noted']]);
        assert.equal(rt.clueCard('hs')?.kind, cluePopup ? 'hearsay' : undefined);
        rt.uninstall();
    }
});

test('clueCard marks a clue only told as the casebook does: the book only', async () => {
    for (const [casebook, origin, told] of [['book', { how: 'talk', from: 's2' }, true], ['book', { how: 'search' }, false], [undefined, { how: 'talk', from: 's2' }, false]]) {
        const { rt } = install(true, ['a1'], { casebook });
        window.gameScenario.social.intelFacts.a1.origin = origin;
        await new Promise((r) => setTimeout(r, 30));
        assert.equal(rt.clueCard('a1').told === true, told, `${casebook} ${origin.how}`);
        rt.uninstall();
    }
});
