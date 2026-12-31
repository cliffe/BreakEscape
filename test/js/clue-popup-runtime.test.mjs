// The deduction runtime's clueCard / cluePopupCovers (slice 6a): the card data the popup reads. A case that has not
// set cluePopup gets none (so its "Noted" toast stands; the lodge opts in, so its clues show the card); a cell's total is the cells of that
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
const RT = await import(dataUrl(read('systems/deduction-runtime.js')
    .split("'./body-search.js'").join(`'${dataUrl(read('systems/body-search.js'))}'`)
    .split("'./social-deduction.js'").join(`'${evalUrl}'`)
    .split("'./deduction-strings.js'").join(`'${stringsUrl}'`)
    .split("'./player-idle.js'").join(`'${idleUrl}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`)
    .split("'./social-intel.js'").join(`'${intelUrl}'`)));

const scenario = (cluePopup) => ({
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
            ...(cluePopup === undefined ? {} : { cluePopup })
        }
    }
});

function install(cluePopup, held = []) {
    const sc = scenario(cluePopup);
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
    assert.equal(cards[0].querySelector('.clue-popup-count').textContent, '2/2 clues from Ngozi Okoro');
    assert.equal(cards[0].querySelectorAll('.clue-popup-pip.on').length, 2);
    // a restore re-send of a fact the player already holds stays silent: emit it as the runtime does
    dispatcher.emit('intel_collected', { id: 'b1', fact: 'b1', label: 'B1', source: 'deduction_restore' });
    assert.equal(dw.document.querySelectorAll('.clue-popup-card').length, 1);
    rt.uninstall();
    delete window.eventDispatcher;
});
