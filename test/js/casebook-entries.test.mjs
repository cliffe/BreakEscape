// The casebook book's one adapter (casebook-entries.js, ENGINE_PLAN.md §4): origin lines from records (§4.4), the
// fallback from routes (§4.5), the book's rows from today's icon board and from the new mode's `heard` list (made-up
// entries: the server side is not built yet), and the hover text. Run with: bin/test-js test/js/casebook-entries.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'casebook-entries-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['minigames/intel-board/casebook-entries.js', 'systems/deduction-strings.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const C = await import(pathToFileURL(join(dir, 'minigames/intel-board/casebook-entries.js')));
const { deductionStrings } = await import(pathToFileURL(join(dir, 'systems/deduction-strings.js')));
const S = deductionStrings({});
const people = { lin: { name: 'Lin Pascoe' }, bryony: { name: 'Bryony Hale' } };

test('originLine: a relic quest\'s request or hand-in names the item first; an errand without an item keeps its own line', () => {
    const o = (rec) => C.originLine(S, rec, people);
    assert.equal(o({ how: 'request', item: 'the brass compass', from: 'lin' }), 'Lin Pascoe asked you for the brass compass.');
    assert.equal(o({ how: 'errand', item: 'the brass compass', from: 'lin' }), 'Lin Pascoe was delighted when you brought back the brass compass.');
    assert.equal(o({ how: 'errand', from: 'lin' }), 'Lin Pascoe told you after you did their errand.');
    assert.equal(o({ how: 'request', item: 'the brass compass' }), 'Someone asked you for the brass compass.');
    assert.equal(o({ how: 'errand', item: 'the brass compass' }), 'Someone was delighted when you brought back the brass compass.');
    assert.equal(o({ how: 'request' }), null);
});

test('originLine: every how of §4.4, with and without place words', () => {
    const o = (rec) => C.originLine(S, rec, people);
    assert.equal(o({ how: 'found', place: 'the quay' }), 'From the quay.');
    assert.equal(o({ how: 'found', place: "Grace's room" }), "Seen in Grace's room.");
    assert.equal(o({ how: 'found' }), 'You found this yourself.');
    assert.equal(o({ how: 'breakin', place: "Bryony's locker" }), "You found it when you broke into Bryony's locker.");
    assert.equal(o({ how: 'breakin' }), 'You found it when you broke in.');
    assert.equal(o({ how: 'talk', from: 'lin', channel: 'person', place: 'the harbour office' }), 'Lin Pascoe said so, in the harbour office.');
    assert.equal(o({ how: 'talk', from: 'lin' }), 'Lin Pascoe said so.');
    assert.equal(o({ how: 'talk' }), 'Someone said so.');
    assert.equal(o({ how: 'heard', from: 'lin', channel: 'phone' }), 'Lin Pascoe said so, by phone.');
    assert.equal(o({ how: 'heard', from: 'lin', channel: 'email', place: 'ignored' }), 'Lin Pascoe said so, by email.');
    assert.equal(o({ how: 'osint', place: 'Harbour photos, online' }), 'You read it in Harbour photos, online.');
    assert.equal(o({ how: 'brief' }), 'From your briefing.');
    assert.equal(o({ how: 'osint' }), 'From your research.');
    assert.equal(o({ how: 'osint', place: "Dara's profile" }), "You read it on Dara's profile.");
    assert.equal(o({ how: 'osint', place: 'The club page' }), 'You read it on the club page.');
    assert.equal(o({ how: 'osint', place: 'The harbour news feed' }), 'You read it on the harbour news feed.');
    assert.equal(o({ how: 'hack', place: 'The door log' }), 'You saw it in the door log.');
    assert.equal(o({ how: 'hack', place: 'The Gazette' }), 'You saw it in The Gazette.');
    assert.equal(o({ how: 'hack' }), 'From a hack.');
    assert.equal(o({ how: 'mail' }), 'From your mail.');
    assert.equal(o({ how: 'errand', from: 'bryony' }), 'Bryony Hale told you after you did their errand.');
    assert.equal(o({ how: 'errand' }), 'You were told after an errand.');
    assert.equal(o({ how: 'favour', from: 'bryony' }), 'From a favour Bryony Hale did you.');
    assert.equal(o({ how: 'favour' }), 'From a favour.');
    assert.equal(o({ how: 'search', from: 'bryony' }), 'Found when you searched Bryony Hale.');
    assert.equal(o({ how: 'search' }), 'Found in a search.');
    assert.equal(o({ how: 'flag' }), 'From a flag you submitted.');
    assert.equal(o({ how: 'story' }), null);
    assert.equal(o({ how: 'nonsense' }), null);
    assert.equal(o(null), null);
});

test('factOrigin: the record wins; else one route or agreeing routes; else nothing (never a guess)', () => {
    const f = (routes, origin) => ({ deduction: { routes }, ...(origin ? { origin } : {}) });
    assert.equal(C.factOrigin(S, f([{ via: 'npc', id: 'lin' }], { how: 'hack', place: 'The door log' }), people), 'You saw it in the door log.');
    assert.equal(C.factOrigin(S, f([{ via: 'object', id: 'locker', place: 'her locker' }]), people), 'From her locker.');
    assert.equal(C.factOrigin(S, f([{ via: 'npc', id: 'lin' }]), people), 'Lin Pascoe said so.');
    assert.equal(C.factOrigin(S, f([{ via: 'osint', id: 'x' }]), people), 'From your research.');
    assert.equal(C.factOrigin(S, f([{ via: 'object', place: 'the quay' }, { via: 'trigger', place: 'the quay' }]), people), 'From the quay.');
    assert.equal(C.factOrigin(S, f([{ via: 'object', place: 'the quay' }, { via: 'npc', id: 'lin' }]), people), null);
    assert.equal(C.factOrigin(S, f([{ via: 'timer', id: 't' }]), people), null);
    assert.equal(C.factOrigin(S, f([]), people), null);
    assert.equal(C.factOrigin(S, null, people), null);
});

const ib4 = {
    heads: [{ slot: 'where', icon: 'slot-where', label: 'Where', short: 'Where' }, { slot: 'carry', icon: 'eye', label: 'Carries', short: 'Carry' }],
    rows: [{
        suspect: 'bryony',
        tiles: [
            { slot: 'where', state: 'found', fact: 'f1', clue: 'quay', alt: 'The quay', text: 'Seen at the quay at dawn.', origin: 'From her locker.', badges: [] },
            { slot: 'carry', state: 'unknown', alt: 'Carries: ?', aria: 'Carries: ?', badges: [] },
            { slot: 'carry', state: 'found', fact: 'f3', clue: 'keys', alt: 'Keys', text: '', origin: null, badges: [] }
        ],
        hearsay: [
            { fact: 'h1', clue: 'weir', slot: 'where', source: 'lin', sourceName: 'Lin Pascoe', label: 'The weir', text: 'Lin says Bryony walks to the weir.', state: 'struck', heard: 'Heard from Lin Pascoe' },
            { fact: 'h2', clue: 'keys', slot: 'carry', source: 'lin', sourceName: 'Lin Pascoe', label: 'Keys', text: 'Lin says she carries keys.', state: 'inked', heard: 'Heard from Lin Pascoe', origin: 'Lin Pascoe said so, by phone.' },
            { fact: 'h3', clue: 'rope', slot: 'carry', source: 'lin', label: 'Rope', sourceName: 'Lin Pascoe', said: 'Always a rope on her', state: 'pencil', heard: 'Heard from Lin Pascoe' }
        ]
    }]
};

test("today's four-clue rows: entries on found tiles only, hearsay with its proofs", () => {
    const b = C.bookRows(ib4, S);
    assert.deepEqual(b.topics.map((t) => t.id), ['where', 'carry']);
    const r = b.rows[0];
    assert.equal(r.tiles[1].entry, null, 'an unknown tile has no entry');
    assert.equal(C.clueText(r.tiles[0], S), 'Certain: Seen at the quay at dawn. From her locker.');
    assert.equal(C.clueText(r.tiles[2], S), 'Certain: Keys.', 'no text and no origin: the label and only "Certain"');
    assert.equal(C.clueText(r.hearsay[0], S), 'Hearsay: Lin says Bryony walks to the weir. Lin Pascoe said so. Lin Pascoe was wrong: it\'s in her locker.');
    assert.equal(C.clueText(r.hearsay[1], S), 'Hearsay: Lin says she carries keys. Lin Pascoe said so, by phone. What you found backs Lin Pascoe up.');
    assert.equal(C.clueText(r.hearsay[2], S), 'Hearsay: "Always a rope on her" Lin Pascoe said so.');
});

test('the new mode: five cells in three topics plus the heard list (§4.3), state by topic (§4.4)', () => {
    const cell = (slot, clue, origin, alt) => (clue ? { slot, state: 'found', fact: `f-${clue}`, clue, alt, text: `${alt}.`, origin, badges: [] } : { slot, state: 'unknown', alt: '?', aria: '?', badges: [] });
    const ib = {
        heads: [{ slot: 'location', label: 'Location' }, { slot: 'interests', label: 'Interests' }, { slot: 'belongings', label: 'Belongings' }],
        rows: [
            { suspect: 'bryony', tiles: [cell('location', 'harbour', 'You saw it in the door log.', 'The harbour'), cell('interests'), cell('interests'), cell('belongings'), cell('belongings', 'drowned_charts', "You found it when you broke into Bryony's locker.", 'Drowned charts')], hearsay: [] },
            { suspect: 'ezra', tiles: [cell('location'), cell('interests'), cell('interests'), cell('belongings'), cell('belongings')], hearsay: [] }
        ]
    };
    const clues = { drowned_charts: { label: 'Drowned charts', icon: 'charts' }, sounding_line: { label: 'Sounding line', icon: 'line' }, chapel: { label: 'The chapel', icon: 'chapel' } };
    const heard = [
        { n: 4, about: 'ezra', topic: 'interests', clue: 'sounding_line', text: 'Keeps an old sounding line.', how: 'heard', from: 'lin', channel: 'phone' },
        { n: 2, about: 'bryony', topic: 'location', clue: 'chapel', text: 'Prays at the chapel.', how: 'heard', from: 'lin', channel: 'person', place: 'the harbour office' },
        { n: 3, about: 'bryony', topic: 'belongings', clue: 'drowned_charts', text: 'Has old charts.', how: 'heard', from: 'lin', channel: 'email' }
    ];
    const b = C.bookRows(ib, S, { heard, clues, people });
    assert.deepEqual(b.topics.map((t) => t.id), ['location', 'interests', 'belongings']);
    const [br, ez] = b.rows;
    assert.deepEqual(br.hearsay.map((x) => x.clue), ['chapel', 'drowned_charts'], 'merged in n order');
    assert.equal(br.hearsay[0].state, 'struck', 'location has one tile: one find strikes a location answer');
    assert.equal(C.clueText(br.hearsay[0], S), 'Hearsay: Prays at the chapel. Lin Pascoe said so, in the harbour office. Lin Pascoe was wrong: it\'s in the door log.');
    assert.equal(br.hearsay[1].state, 'inked');
    assert.equal(C.clueText(br.hearsay[1], S), "Hearsay: Has old charts. Lin Pascoe said so, by email. Bryony's locker backs Lin Pascoe up.");
    assert.equal(ez.hearsay[0].state, 'pencil');
    assert.equal(ez.hearsay[0].sourceName, 'Lin Pascoe');
    assert.equal(ez.hearsay[0].icon, 'line');
    assert.equal(C.clueText(ez.hearsay[0], S), 'Hearsay: Keeps an old sounding line. Lin Pascoe said so, by phone.');
    assert.equal(ez.tiles.every((t) => t.entry === null && t.clue === undefined), true, 'empty tiles carry no clue');
});

test('proof sentences: every kind of source, a missing place or speaker, never "undefined"', () => {
    const line = (rec) => C.originLine(S, rec, people);
    const say = (state, origins, sourceName = 'Colin') => C.clueText({ state, sourceName, entry: { certain: false, text: 'X.' },
        by: C.bookRows({ heads: [], rows: [{ suspect: 's', tiles: origins.map((origin) => ({ slot: 'a', clue: 'c', state: 'found', origin })),
            hearsay: [{ slot: 'a', clue: 'c', state }] }] }, S).rows[0].hearsay[0].by }, S).replace('Hearsay: X. ', '');
    const rota = line({ how: 'found', place: 'the corridor rota' });
    assert.equal(say('struck', [rota]), "Colin was wrong: it's in the corridor rota.");
    assert.equal(say('inked', [rota]), 'The corridor rota backs Colin up.');
    assert.equal(say('struck', [rota, line({ how: 'hack', place: 'The door log' })]), "Colin was wrong: it's in the corridor rota and the door log.");
    assert.equal(say('inked', [rota, line({ how: 'talk', from: 'lin' })]), 'The corridor rota and Lin Pascoe back Colin up.');
    assert.equal(say('struck', [line({ how: 'talk', from: 'lin', place: 'the lounge' })]), 'Colin was wrong: Lin Pascoe told you otherwise.');
    assert.equal(say('struck', [line({ how: 'errand', from: 'bryony' })]), "Colin was wrong: Bryony Hale's errand shows otherwise.");
    assert.equal(say('inked', [line({ how: 'favour', from: 'bryony' })]), "Bryony Hale's favour backs Colin up.");
    assert.equal(say('inked', [line({ how: 'search', from: 'bryony' })]), 'Your search of Bryony Hale backs Colin up.');
    assert.equal(say('inked', [line({ how: 'flag' })]), 'Your flag backs Colin up.');
    for (const how of ['found', 'breakin', 'talk', 'osint', 'hack', 'mail', 'errand', 'favour', 'search', 'flag', 'story']) {
        for (const state of ['inked', 'struck']) assert.doesNotMatch(say(state, [line({ how })], undefined), /undefined|null|<\w+>/);
    }
    // every other worded route still gives its proof a name
    assert.equal(say('inked', [line({ how: 'osint', place: 'The club page' })]), 'The club page backs Colin up.');
    assert.equal(say('struck', [line({ how: 'osint', place: 'the parish register' })]), "Colin was wrong: it's in the parish register.");
    assert.equal(say('struck', [line({ how: 'breakin', place: "Dara's bookshelf" })]), "Colin was wrong: it's in Dara's bookshelf.");
    assert.equal(say('struck', [line({ how: 'breakin' })]), "Colin was wrong: it's in their things.");
    assert.equal(say('struck', [null], ''), 'That was wrong: what you found shows otherwise.');
    assert.equal(say('inked', [rota], ''), 'The corridor rota backs it up.');
});

test('words only (talk, phone, email) is hearsay, never Certain; anything found is certain', () => {
    const f = (routes, origin) => ({ deduction: { routes }, ...(origin ? { origin } : {}) });
    assert.deepEqual(C.factTold(f([{ via: 'npc', id: 'lin' }])), { from: 'lin' });
    assert.deepEqual(C.factTold(f([{ via: 'npc', id: 'lin' }, { via: 'npc', id: 'ines' }])), { from: null }, 'two speakers: plain Hearsay');
    assert.deepEqual(C.factTold(f([{ via: 'mail' }])), { from: null });
    assert.equal(C.factTold(f([{ via: 'npc', id: 'lin' }, { via: 'object', place: 'the quay' }])), null, 'a route to find it: certain');
    assert.equal(C.factTold(f([{ via: 'osint', place: 'the harbour photo, online' }])), null, 'a page online is found');
    assert.deepEqual(C.factTold(f([], { how: 'heard', from: 'lin', channel: 'phone' })), { from: 'lin' });
    assert.equal(C.factTold(f([{ via: 'npc', id: 'lin' }], { how: 'found', place: 'her locker' })), null, 'the record decides');
    for (const how of ['favour', 'search', 'flag', 'story', 'hack', 'breakin']) assert.equal(C.factTold(f([], { how })), null, how);
    assert.equal(C.factTold(f([])), null);

    const ib = {
        heads: [{ slot: 'where', icon: 'slot-where', label: 'Where', short: 'Where' }],
        rows: [{
            suspect: 'bryony',
            tiles: [
                { slot: 'where', state: 'found', fact: 'f1', clue: 'weir', alt: 'The weir', text: 'Walks to the weir.', origin: 'Lin Pascoe said so.', told: { from: 'lin' }, badges: [] },
                { slot: 'where', state: 'found', fact: 'f2', clue: 'quay', alt: 'The quay', text: '', origin: 'Lin Pascoe said so.', told: { from: null }, badges: [] },
            ],
            hearsay: [{ fact: 'h1', clue: 'weir', slot: 'where', source: 'lin', sourceName: 'Lin Pascoe', label: 'The weir', text: 'Lin says the weir.', state: 'pencil', heard: 'Heard from Lin Pascoe' }]
        }]
    };
    const heard = [{ n: 1, about: 'bryony', topic: 'where', clue: 'weir', from: 'lin' }, { n: 2, about: 'bryony', topic: 'where', clue: 'mill', from: 'lin' }];
    const r = C.bookRows(ib, S, { heard, people: { lin: { name: 'Lin Pascoe' } } }).rows[0];
    assert.equal(r.tiles[0].entry.certain, false);
    assert.equal(C.clueText(r.tiles[0], S), 'Hearsay: Walks to the weir. Heard from Lin Pascoe.');
    assert.doesNotMatch(C.clueText(r.tiles[0], S), /Certain/);
    assert.equal(C.clueText(r.tiles[1], S), 'Hearsay: The quay.', 'no one speaker: plain Hearsay');
    assert.deepEqual(r.hearsay.map((x) => x.clue), ['mill'], 'the weir from Lin shows once, as the told tile');
    assert.equal(r.hearsay[0].state, 'pencil', 'told tiles fill the topic but strike nothing');
});

test('a page online proves things by its name alone', () => {
    const ib = { heads: [{ slot: 'where', icon: 'w', label: 'Where', short: 'Where' }], rows: [{ suspect: 's',
        tiles: [{ slot: 'where', state: 'found', fact: 'f', clue: 'weir', alt: 'The weir', origin: 'You read it in the harbour photo.', badges: [] }],
        hearsay: [{ fact: 'h', clue: 'weir', slot: 'where', source: 'lin', sourceName: 'Lin Pascoe', label: 'The weir', state: 'inked' }] }] };
    const r = C.bookRows(ib, S).rows[0];
    assert.equal(C.proofLine('inked', 'Lin Pascoe', r.hearsay[0].by), 'The harbour photo backs Lin Pascoe up.');
});

test('topic case: a proved-false line says the sources show otherwise, never "it\'s in"', async () => {
    const S = deductionStrings({}); const E = C;
    const by = [{ kind: 'in', name: 'the camera stills' }, { kind: 'in', name: "Dara's drawer" }];
    assert.equal(E.proofLine('struck', 'Bram', by, S), "Bram was wrong: the camera stills and Dara's drawer show otherwise.");
    assert.equal(E.proofLine('struck', 'Bram', by.slice(0, 1), S), 'Bram was wrong: the camera stills show otherwise.');
    assert.equal(E.proofLine('struck', 'Bram', by.slice(1), S), "Bram was wrong: Dara's drawer shows otherwise.");
    assert.equal(E.clueText({ entry: { certain: false, text: 'x' }, state: 'struck', sourceName: 'Bram', by }, S, true).split('Bram was wrong: ')[1], "the camera stills and Dara's drawer show otherwise.");
    assert.equal(E.proofLine('struck', 'Bram', by), "Bram was wrong: it's in the camera stills and Dara's drawer.", 'other cases are as before');
});
