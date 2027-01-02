// "Clue confirmed" (SE1): what a clue arriving now settles, read against what was held before. The real runtime,
// social-intel and clue popup are driven together in jsdom; cards are read from the popup's own DOM.
// CLUE_OLD_DIR=<dir> loads any engine file found there instead (to show a case fails on older code).
// Run with: bin/test-js test/js/clue-popup-confirm.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, cpSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const oldDir = process.env.CLUE_OLD_DIR;
const read = (p) => readFileSync(oldDir && existsSync(join(oldDir, p)) ? join(oldDir, p) : join(js, p), 'utf8');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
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
const entries = await import(entriesUrl);
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));

// the whole engine as real files, so the mail and OSINT minigames import as they do in the game
const dir = mkdtempSync(join(tmpdir(), 'clue-confirm-'));
cpSync(js, dir, { recursive: true });
if (oldDir) cpSync(oldDir, dir, { recursive: true });
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const { startCluePopup } = await import(pathToFileURL(join(dir, 'ui/clue-popup.js')));
const { JSDOM } = await import('jsdom');
const boot = new JSDOM('<!doctype html><body></body>');
globalThis.window = boot.window;
globalThis.document = boot.window.document;
const { MailClientMinigame } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-client-minigame.js')));
const { applyActions } = await import(pathToFileURL(join(dir, 'systems/apply-actions.js')));
const { OsintBrowserMinigame } = await import(pathToFileURL(join(dir, 'minigames/osint-browser/osint-browser-minigame.js')));

const sleep = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const clone = (v) => JSON.parse(JSON.stringify(v));
const TOLD = { how: 'talk', from: 's2' };
const FOUND = { how: 'found', place: 'the locker' };

// s1 has two cells of clue c_a (a1 usually told, a1f found) and one of c_b. s2 has hearsay and notes about slot two.
const FACTS = {
    a1: { label: 'Ngozi at the dock', deduction: { suspect: 's1', clue: 'c_a' }, origin: TOLD },
    a1f: { label: 'Dock pass', deduction: { suspect: 's1', clue: 'c_a' }, origin: FOUND },
    a2: { label: 'Ngozi badge', deduction: { suspect: 's1', clue: 'c_b' }, origin: FOUND },
    b1: { label: 'Erik at the dock', deduction: { suspect: 's2', clue: 'c_a' }, origin: FOUND },
    b2: { label: 'Erik badge', deduction: { suspect: 's2', clue: 'c_b' }, origin: FOUND },
    hs: { label: 'Said to carry a badge', text: 'She says Erik had a badge.', hearsay: { suspect: 's2', clue: 'c_b', source: 's1' } }
};
const note = (clue) => ({ label: 'A note', text: 'The note says Erik had something.', hearsay: { suspect: 's2', clue, source: 'mythos' } });

function scenario(facts, { cluePopup = true, people, clues, extra = {} } = {}) {
    return {
        social: {
            people: people || [{ id: 's1', name: 'Ngozi Okoro' }, { id: 's2', name: 'Erik Lindqvist' }],
            intelFacts: facts,
            deduction: {
                casebook: 'book',
                suspects: ['s1', 's2'],
                slots: [{ id: 'one' }, { id: 'two' }],
                clues: clues || { c_a: { slot: 'one', label: 'Dock' }, c_b: { slot: 'two', label: 'Badge' }, c_x: { slot: 'two', label: 'Torch' } },
                profiles: [{ id: 'p', label: 'P', text: 't', rule: { all: [{ has: 'c_a' }] } }],
                verdicts: { allowed: ['accuse', 'report'], when: 'anytime', reveal: 'end' },
                ...(cluePopup === undefined ? {} : { cluePopup }),
                ...extra
            }
        }
    };
}

let live = null;
/** A page: the runtime and (unless popup: false) the real popup. `globals` carries a save over a reload. */
async function page({ facts = clone(FACTS), held = [], globals = null, popup = true, post = null, ...opts } = {}) {
    live?.rt.uninstall();
    const sc = scenario(facts, opts);
    const g = globals || {};
    for (const f of held) g[`se_intel_${f}`] = true;
    const toasts = [];
    const syncs = { count: 0 };
    const dispatcher = new Dispatcher();
    delete globalThis.document;
    globalThis.window = {
        gameState: { globalVariables: g }, gameScenario: sc, eventDispatcher: dispatcher,
        stateSync: { sync() { syncs.count += 1; }, nextClientTs: () => 1 }, addEventListener() {}, removeEventListener() {},
        gameAlert: (...a) => toasts.push(a)
    };
    const rt = RT.installDeductionRuntime({ scenario: sc, dispatcher, api: { post: post || (async () => ({})) } });
    const timers = [];
    let api = null;
    let dw = null;
    if (popup) {
        dw = new JSDOM('<!doctype html><body><div id="inventory-container"></div></body>').window;
        Object.assign(dw, { eventDispatcher: dispatcher, deductionRuntime: rt, gameAlert: window.gameAlert });
        api = startCluePopup(dw.document, dw, {
            timers: { set: (fn, ms) => { const t = { fn, ms }; timers.push(t); return t; }, clear: (t) => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); } },
            reducedMotion: () => true, fadeMs: 1, endedDelayMs: 2
        });
        window.__cluePopupStarted = api;
    }
    const run = (ms) => { for (const t of timers.filter((x) => x.ms === ms)) { if (!timers.includes(t)) continue; timers.splice(timers.indexOf(t), 1); t.fn(); } };
    const text = (el, cls) => el.querySelector(cls)?.textContent;
    /** Every card shown and waiting, in order, dismissing each. */
    const drain = async () => {
        await sleep();
        const out = [];
        while (api?.current()) {
            const el = api.current();
            out.push({ kind: el.dataset.kind, heading: text(el, '.clue-popup-kind'), title: text(el, '.clue-popup-title'), el });
            api.depart();
            run(1);
        }
        return out;
    };
    live = { rt, g, sc, toasts, dispatcher, api, dw, run, drain, syncs };
    await sleep(); // the casebook-entries import: the told states are read from here
    return live;
}
const heads = (cards) => cards.map((c) => `${c.heading}: ${c.title}`);

// ---- case 1: a new clue ------------------------------------------------------------------------

test('case 1: a new clue has today\'s card, with no confirmed mark', async () => {
    const p = await page();
    p.rt.grantFact('a2');
    assert.deepEqual(p.rt.clueCard('a2'), { kind: 'cell', fact: 'a2', suspect: 's1', name: 'Ngozi Okoro', npcId: 's1', total: 1, of: 3, from: 'From the locker.' });
    assert.deepEqual(heads(await p.drain()), ['NEW CLUE: Ngozi badge']);
    assert.deepEqual(p.toasts, []);
});

// ---- case 2: hearsay confirmed -----------------------------------------------------------------

test('case 2: a clue held only as told, then found, is CLUE CONFIRMED', async () => {
    const p = await page({ held: ['a1'] });
    p.rt.grantFact('a1f');
    assert.equal(p.rt.clueCard('a1f').confirmed, 'clue');
    assert.deepEqual(heads(await p.drain()), ['CLUE CONFIRMED: Dock pass']);
});

test('case 2: hearsay held, then the clue found, is CLUE CONFIRMED', async () => {
    const p = await page({ held: ['hs'] });
    p.rt.grantFact('b2');
    assert.equal(p.rt.clueCard('b2').confirmed, 'clue');
    assert.deepEqual(heads(await p.drain()), ['CLUE CONFIRMED: Erik badge']);
});

test('case 2: a Mythos note borne out by a clue that is still only told is NOTE CONFIRMED', async () => {
    const facts = clone(FACTS);
    facts.mythos_b2 = note('c_b');
    facts.b2.origin = TOLD;
    const p = await page({ facts, held: ['mythos_b2'] });
    p.rt.grantFact('b2');
    assert.equal(p.rt.clueCard('b2').confirmed, 'note');
    assert.deepEqual(heads(await p.drain()), ['NOTE CONFIRMED: Erik badge']);
});

test('case 2: a log read that finds a clue already told gives one CLUE CONFIRMED card', async () => {
    const p = await page({ held: ['a1'] });
    p.rt.grantReadFacts({ a1: { ...FACTS.a1, origin: FOUND } }, 'the door log');
    assert.deepEqual((await p.drain()).map((c) => c.heading), ['CLUE CONFIRMED']);
    p.rt.grantReadFacts({ a1: { ...FACTS.a1, origin: FOUND } }, 'the door log');
    assert.deepEqual(await p.drain(), [], 'the same log again says nothing');
});

test('case 2: a claim answer with a find origin replaces a told one; card and casebook agree', async () => {
    const post = async () => ({ granted: true, facts: { a1: { ...clone(FACTS.a1), origin: clone(FOUND) } } });
    const p = await page({ held: ['a1'], post });
    assert.ok(entries.factTold(p.sc.social.intelFacts.a1), 'told to begin with');
    await p.rt.claimCell('a1', { via: 'object', id: 'locker' }, { source: 'object_interact', objectId: 'locker' });
    const cards = await p.drain();
    assert.deepEqual(cards.map((c) => c.heading), ['CLUE CONFIRMED']);
    assert.ok(!cards[0].el.classList.contains('clue-popup-told'), 'the card is not in pencil');
    assert.equal(entries.factTold(p.sc.social.intelFacts.a1), null, 'and neither is the casebook');
});

test('a claim answer with a told origin never replaces a find', async () => {
    const post = async () => ({ granted: true, facts: { a2: { ...clone(FACTS.a2), origin: clone(TOLD) } } });
    const p = await page({ held: ['a2'], post });
    await p.rt.claimCell('a2', { via: 'npc', id: 's2' }, { source: 'ink', npcId: 's2' });
    await p.drain();
    assert.equal(p.sc.social.intelFacts.a2.origin.how, 'found');
});

test('case 2: a confirm and a new clue for one person both show, unmerged', async () => {
    const p = await page({ held: ['a1'] });
    p.rt.grantFact('a2');
    p.rt.grantFact('a1f');
    assert.deepEqual(heads(await p.drain()), ['NEW CLUE: Ngozi badge', 'CLUE CONFIRMED: Dock pass']);
});

test('case 2: a confirm waits behind an open window', async () => {
    const p = await page({ held: ['a1'] });
    p.dw.MinigameFramework = { currentMinigame: {} };
    p.rt.grantFact('a1f');
    await sleep();
    assert.equal(p.api.current(), null);
    assert.equal(p.api.pending(), 1);
    p.dw.MinigameFramework.currentMinigame = null;
    p.dispatcher.emit('minigame_ended', {});
    p.run(2);
    assert.deepEqual((await p.drain()).map((c) => c.heading), ['CLUE CONFIRMED']);
});

test('case 2: with the popup not running the confirm is a toast titled Confirmed', async () => {
    const p = await page({ held: ['a1'], popup: false });
    p.rt.grantReadFacts({ a1: { ...FACTS.a1, origin: FOUND } }, 'the door log');
    await sleep();
    assert.deepEqual(p.toasts.map((t) => t[2]), ['Confirmed']);
});

// ---- case 3: already certain, met again --------------------------------------------------------

const again = (p, source) => p.rt.grantFact('a2', source);
const OBJ = (id) => ({ source: 'object_interact', objectId: id });

test('case 3: a certain clue met at a second object gives one small popup, once per source', async () => {
    const p = await page();
    again(p, OBJ('locker'));
    assert.deepEqual((await p.drain()).map((c) => c.heading), ['NEW CLUE']);
    assert.deepEqual(p.g['ded_src:a2'], ['object:locker'], 'the first source is kept');

    again(p, OBJ('locker'));
    assert.deepEqual(await p.drain(), [], 'the same object again shows nothing');

    again(p, OBJ('rota'));
    const cards = await p.drain();
    assert.deepEqual(cards.map((c) => [c.kind, c.heading, c.title]), [['again', 'CONFIRMED', 'Ngozi Okoro: Badge']]);
    assert.ok(cards[0].el.classList.contains('clue-popup-small'));
    again(p, OBJ('rota'));
    assert.deepEqual(await p.drain(), []);

    again(p, { source: 'ink', npcId: 's2' });
    assert.deepEqual((await p.drain()).map((c) => c.heading), ['CONFIRMED'], 'a person is another source');
    again(p, { source: 'ink', npcId: 's2' });
    assert.deepEqual(await p.drain(), []);

    const after = await page({ globals: p.g });
    again(after, OBJ('locker'));
    again(after, OBJ('rota'));
    again(after, { source: 'ink', npcId: 's2' });
    assert.deepEqual(await after.drain(), [], 'nothing again after a reload');
    assert.deepEqual(after.toasts, []);
});

test('case 3: a clue held with no source list takes the first one silently', async () => {
    const p = await page({ held: ['a2'] });
    again(p, OBJ('rota'));
    assert.deepEqual(await p.drain(), []);
    again(p, OBJ('locker'));
    assert.deepEqual((await p.drain()).map((c) => c.heading), ['CONFIRMED']);
});

test('case 3: a person who tells what is already held for certain gets the small popup, not HEARD', async () => {
    const p = await page({ held: ['b2'] });
    p.rt.grantFact('hs', { source: 'ink', npcId: 's1' });
    assert.deepEqual((await p.drain()).map((c) => [c.kind, c.heading, c.title]), [['again', 'CONFIRMED', 'Erik Lindqvist: Badge']]);
});

test('case 3: another cell of a certain clue is the small popup only when it says nothing new', async () => {
    const same = await page({ held: ['a1f'] });
    same.rt.grantFact('a1');
    assert.deepEqual((await same.drain()).map((c) => c.heading), ['CONFIRMED'], 'no text of its own');

    const facts = clone(FACTS);
    facts.a1f.text = 'Ngozi was at the dock.';
    facts.a1.text = '  ngozi was at the  DOCK  ';
    facts.a1.origin = FOUND;
    const equal = await page({ facts, held: ['a1f'] });
    equal.rt.grantFact('a1');
    assert.deepEqual((await equal.drain()).map((c) => c.heading), ['CONFIRMED'], 'the same words');

    const other = clone(facts);
    other.a1.text = 'Ngozi left the dock at nine.';
    const fresh = await page({ facts: other, held: ['a1f'] });
    fresh.rt.grantFact('a1');
    assert.deepEqual((await fresh.drain()).map((c) => c.heading), ['NEW CLUE'], 'new words keep the card');
});

// ---- case 4 and the silences -------------------------------------------------------------------

test('case 4: hearsay proved wrong is not announced; it is struck as before', async () => {
    const facts = { bx: { label: 'Erik torch', deduction: { suspect: 's2', clue: 'c_x' }, origin: FOUND }, hs: clone(FACTS.hs) };
    const p = await page({ facts, held: ['hs'] });
    p.rt.grantFact('bx');
    assert.ok(!('confirmed' in p.rt.clueCard('bx')));
    assert.deepEqual(heads(await p.drain()), ['NEW CLUE: Erik torch']);
    assert.ok(p.g.ded_hs_struck, 'ded_hs_struck is set');
    assert.deepEqual(p.toasts, []);
});

test('a case without cluePopup gets nothing new', async () => {
    const p = await page({ held: ['a1'], cluePopup: false });
    assert.equal(p.rt.clueCard('a1f'), null);
    p.rt.grantFact('a1f', OBJ('locker'));
    p.rt.grantFact('a1f', OBJ('rota'));
    assert.deepEqual(await p.drain(), []);
    assert.deepEqual(Object.keys(p.g).filter((k) => k.startsWith('ded_src:')), []);
    assert.deepEqual(p.toasts.filter((t) => t[2] === 'Confirmed'), []);
});

test('a restore grant is silent', async () => {
    const p = await page({ held: ['a1'] });
    p.rt.grantFact('a1f', { source: 'deduction_restore' });
    p.rt.grantFact('a1', { source: 'deduction_restore' });
    assert.deepEqual(await p.drain(), []);
    assert.deepEqual(p.toasts.filter((t) => t[2] === 'Confirmed'), []);
});

test('an unchecked Mythos note, right or wrong, gives the same HEARD card and announces nothing', async () => {
    const arrive = async (clue) => {
        const facts = clone(FACTS);
        facts.b2x = { label: 'Erik badge again', deduction: { suspect: 's2', clue: 'c_b' }, origin: FOUND };
        facts.mythos_b2 = note(clue);
        const p = await page({ facts, held: ['b2x'] });
        p.rt.grantFact('mythos_b2', { source: 'ink', npcId: 's1' });
        const card = p.rt.clueCard('mythos_b2');
        const shown = (await p.drain()).map((c) => c.el.outerHTML);
        return { card, shown, toasts: p.toasts.length };
    };
    const right = await arrive('c_b');
    const wrong = await arrive('c_x');
    assert.deepEqual(right, wrong);
    assert.equal(right.card.kind, 'hearsay');
    assert.ok(!('confirmed' in right.card));
    assert.equal(right.shown.length, 1);
    assert.match(right.shown[0], />HEARD</);
});

test('names and clue words are set as text, never as markup', async () => {
    const bad = '<img src=x onerror=alert(1)>';
    const people = [{ id: 's1', name: bad }, { id: 's2', name: 'Erik Lindqvist' }];
    const clues = { c_a: { slot: 'one', label: bad }, c_b: { slot: 'two', label: bad }, c_x: { slot: 'two' } };
    const facts = clone(FACTS);
    facts.a1f.label = bad;
    const p = await page({ facts, people, clues, held: ['a1'] });
    p.rt.grantFact('a1f');
    p.rt.grantFact('a2', OBJ('locker'));
    const full = await p.drain();
    p.rt.grantFact('a2', OBJ('rota'));
    const small = await p.drain();
    assert.equal(small[0].title, `${bad}: ${bad}`);
    for (const c of [...full, ...small]) assert.equal(c.el.querySelector('img[src="x"]'), null);
    assert.ok(full.some((c) => c.title === bad));
});

// ---- review fixes ------------------------------------------------------------------------------

const answering = (answer) => async () => clone(answer);
const FOUND_ENTRY = { ...FACTS.a1, origin: FOUND };
const popups = async (p) => (await p.drain()).map((c) => [c.heading, c.title]);

test('M1: a favour answer with a find origin confirms a held told clue, once', async () => {
    const post = answering({ facts: { a1: FOUND_ENTRY } });
    const p = await page({ held: ['a1'], post, extra: { favours: { s1: {} } } });
    await p.rt.doFavour('s1');
    assert.deepEqual(await popups(p), [['CLUE CONFIRMED', 'Ngozi at the dock']]);
    assert.equal(entries.factTold(p.sc.social.intelFacts.a1), null, 'the casebook is in ink too');
});

test('M1: a search that confirms a told clue does not also say it was already held', async () => {
    const post = answering({ settled: true, facts: { a1: FOUND_ENTRY } });
    const p = await page({ held: ['a1'], post });
    await p.rt.doSettle('s1', { search: true });
    assert.deepEqual((await p.drain()).map((c) => c.heading), ['CLUE CONFIRMED']);
    assert.deepEqual(p.toasts.map((t) => t[0]).filter((m) => /already/.test(m)), []);
});

// Held for certain, each met once from somewhere else, so a search is another source for all of them
const THREE = () => ({
    a1: { label: 'Dock pass', deduction: { suspect: 's1', clue: 'c_a' }, origin: FOUND },
    a2: { label: 'Ngozi badge', deduction: { suspect: 's1', clue: 'c_b' }, origin: FOUND },
    a3: { label: 'Ngozi torch', deduction: { suspect: 's1', clue: 'c_x' }, origin: FOUND },
    b1: clone(FACTS.b1)
});
const seen = (...facts) => Object.fromEntries(facts.map((f) => [`ded_src:${f}`, ['object:desk']]));

test('M2: a search of several held clues gives one small popup and no "already have" toast', async () => {
    const facts = THREE();
    const post = answering({ settled: true, facts: { a1: facts.a1, a2: facts.a2, a3: facts.a3 } });
    const p = await page({ facts, held: ['a1', 'a2', 'a3'], globals: seen('a1', 'a2', 'a3'), post });
    await p.rt.doSettle('s1', { search: true });
    assert.deepEqual(await popups(p), [['CONFIRMED', 'Ngozi Okoro: Dock, Badge +1']]);
    assert.deepEqual(p.toasts, []);
});

test('M2: popups merge while waiting too, and never across people', async () => {
    const facts = THREE();
    const p = await page({ facts, held: ['a1', 'a2', 'b1'], globals: seen('a1', 'a2', 'b1') });
    p.dw.MinigameFramework = { currentMinigame: {} };
    for (const f of ['a1', 'b1', 'a2']) p.rt.grantFact(f, OBJ('locker'));
    assert.equal(p.api.pending(), 2);
    p.dw.MinigameFramework.currentMinigame = null;
    p.dispatcher.emit('minigame_ended', {});
    p.run(2);
    assert.deepEqual((await p.drain()).map((c) => c.title), ['Ngozi Okoro: Dock, Badge', 'Erik Lindqvist: Dock']);
});

test('M2: merging into the popup on screen keeps its own timer', async () => {
    const p = await page({ facts: THREE(), held: ['a1', 'a2'], globals: seen('a1', 'a2') });
    p.rt.grantFact('a1', OBJ('locker'));
    const first = p.api.current();
    const title = first.querySelector('.clue-popup-title');
    p.rt.grantFact('a2', OBJ('locker'));
    assert.equal(p.api.current(), first);
    assert.equal(title.textContent, 'Ngozi Okoro: Dock, Badge');
    assert.equal(p.api.pending(), 1);
    p.run(2100);
    p.run(1);
    assert.equal(p.api.current(), null, 'gone on the first popup\'s own hold');
});

test('M2: with the popup off a search says today\'s toast', async () => {
    const facts = THREE();
    const post = answering({ settled: true, facts: { a1: facts.a1 } });
    const p = await page({ facts, held: ['a1'], globals: seen('a1'), post, cluePopup: false });
    await p.rt.doSettle('s1', { search: true });
    assert.deepEqual(await p.drain(), []);
    assert.equal(p.toasts.filter((t) => /already/.test(t[0])).length, 1);
});

test('m1: two found cells of one told clue in one round confirm it once', async () => {
    const facts = clone(FACTS);
    facts.a1g = { label: 'Dock camera', deduction: { suspect: 's1', clue: 'c_a' }, origin: FOUND };
    const p = await page({ facts, held: ['a1'] });
    p.rt.grantReadFacts({ a1f: facts.a1f, a1g: facts.a1g }, 'the door log');
    assert.deepEqual(heads(await p.drain()), ['CLUE CONFIRMED: Dock pass', 'NEW CLUE: Dock camera']);
});

test('m2: two mails are two sources; the same highlight again is silent', async () => {
    const p = await page();
    const save = (mail) => MailClientMinigame.prototype._saveHighlight.call({ _refresh() {} }, { id: 'h1', grants: 'a2' }, { id: mail });
    save('m1');
    assert.deepEqual((await p.drain()).map((c) => c.heading), ['NEW CLUE']);
    save('m1');
    assert.deepEqual(await p.drain(), []);
    save('m2');
    assert.deepEqual((await p.drain()).map((c) => c.heading), ['CONFIRMED']);
    assert.deepEqual(p.g['ded_src:a2'], ['mail:m1:h1', 'mail:m2:h1']);
});

test('m2: a withheld clue claimed from a mail keeps which mail', async () => {
    const facts = clone(FACTS);
    const entry = facts.a2;
    delete facts.a2;
    const p = await page({ facts, post: answering({ granted: true, facts: { a2: entry } }), extra: { skeleton: { a2: { suspect: 's1', slot: 'two' } } } });
    window.applyActions = applyActions; // the real one: the claimed entry is granted through it
    p.rt.grantFact('a2', { source: 'mail', via: 'mail:m1:h1' });
    await sleep(60);
    assert.deepEqual(p.g['ded_src:a2'], ['mail:m1:h1']);
});

test('m2: a second OSINT page is another source', async () => {
    const p = await page({ held: ['a2'], globals: { 'ded_src:a2': ['object:desk'] } });
    const note = (pageId) => {
        const view = Object.create(OsintBrowserMinigame.prototype);
        Object.assign(view, { params: {}, place: { view: 'page', site: { id: 'club' }, pageId }, _collected: [], _openClaimed: new Set() });
        const via = view._pageVia?.().via;
        p.rt.grantFact('a2', { source: 'osint', ...(via ? { via } : {}) });
    };
    note('ngozi');
    note('archive');
    assert.deepEqual(p.g['ded_src:a2'], ['object:desk', 'osint:club.ngozi', 'osint:club.archive']);
    const src = readFileSync(join(dir, 'minigames/osint-browser/osint-browser-minigame.js'), 'utf8');
    assert.equal(src.split("source: 'osint', ...this._pageVia() }").length - 1, 2, 'both grant calls pass it');
});

test('m3: a pocket search after a favour from the same person is another source', async () => {
    const facts = THREE();
    const post = answering({ settled: true, facts: { a2: facts.a2 } });
    const p = await page({ facts, held: ['a2'], globals: { 'ded_src:a2': ['deduction_favour:s1'] }, post });
    await p.rt.doSettle('s1', { search: true });
    assert.deepEqual((await p.drain()).map((c) => c.heading), ['CONFIRMED']);
});

test('m3: a first grant by restore keeps its source, silently', async () => {
    const p = await page();
    p.rt.grantFact('a2', { source: 'deduction_restore', objectId: 'locker' });
    assert.deepEqual(await p.drain(), []);
    again(p, OBJ('rota'));
    assert.deepEqual((await p.drain()).map((c) => c.heading), ['CONFIRMED']);
});

test('m3: a restored mail claim cannot say which mail, so the next one is taken silently', async () => {
    const p = await page();
    p.rt.grantFact('a2', { source: 'deduction_restore', via: 'mail:' });
    again(p, { source: 'mail', via: 'mail:m1:h1' });
    assert.deepEqual(await p.drain(), []);
    assert.deepEqual(p.g['ded_src:a2'], ['mail:m1:h1']);
});

test('m3: a restore or reconcile that names no source keeps none, so the real first source is not "confirmed"', async () => {
    for (const source of ['deduction_restore', 'deduction_reconcile']) {
        const p = await page();
        p.rt.grantFact('a2', { source });
        await p.drain();
        assert.equal(p.g['ded_src:a2'], undefined, source);
        again(p, OBJ('locker'));
        assert.deepEqual(await p.drain(), [], source);
        assert.deepEqual(p.g['ded_src:a2'], ['object:locker']);
    }
});

test('m4: ded_src is a listed prefix, keeps the first twelve sources and then says nothing', async () => {
    assert.equal(RT.PREFIX.src, 'ded_src:');
    const first = Array.from({ length: 12 }, (_, i) => `object:o${i}`);
    const p = await page({ held: ['a2'], globals: { 'ded_src:a2': [...first] } });
    again(p, OBJ('rota'));
    again(p, OBJ('rota'));
    assert.deepEqual(await p.drain(), []);
    assert.deepEqual(p.g['ded_src:a2'], first);
});

test('m4: keeping the first source asks for no sync of its own', async () => {
    const p = await page();
    const count = async (cluePopup) => {
        const q = cluePopup ? p : await page({ cluePopup: false });
        q.syncs.count = 0;
        q.rt.grantFact('a2');
        await sleep();
        return q.syncs.count;
    };
    const on = await count(true);
    assert.equal(on, await count(false));
});

const lateNote = async (clue) => {
    const facts = clone(FACTS);
    facts.mythos_b2 = note(clue);
    const p = await page({ facts, held: ['b2'] });
    p.rt.grantFact('mythos_b2', { source: 'ink', npcId: 's1' });
    return (await p.drain()).map((c) => [c.kind, c.heading, c.title]);
};

test('HACK1: a late Mythos note that is right about a certain clue is the small popup only', async () => {
    assert.deepEqual(await lateNote('c_b'), [['again', 'CONFIRMED', 'Erik Lindqvist: Badge']]);
});

test('HACK1: a late Mythos note that is wrong gets today\'s HEARD card and nothing new', async () => {
    assert.deepEqual((await lateNote('c_x')).map((c) => c.slice(0, 2)), [['hearsay', 'HEARD']]);
});

test.after(() => live?.rt.uninstall());
