// What the clue objects in eh_lodge say when examined. Clues come from documents, one door-log pick, portal profile pages and
// talk; a preview names the object and never a person, a count or an answer. routeFacts is left only on objects that also
// give other facts.
// Pure data plus conditional-text.js (no window). Run with: node test/js/lodge-route-previews.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { indexScenario, objectOf, setsGlobal } from './helpers/lodge-route-audit.mjs';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dataUrl = (file) => 'data:text/javascript;base64,' + Buffer.from(readFileSync(join(root, file), 'utf8')).toString('base64');
const { resolveObjectField, routeObjectHeld, ROUTE_HELD_TEXT } = await import('data:text/javascript;base64,' + Buffer.from(
  readFileSync(join(root, 'public/break_escape/js/utils/conditional-text.js'), 'utf8')
    .split("'./parse-literal.js'").join(`'${dataUrl('public/break_escape/js/utils/parse-literal.js')}'`)).toString('base64'));
const D = await import(dataUrl('public/break_escape/js/systems/social-deduction.js'));

function render(name) {
    const r = rubySync(['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { input: readFileSync(join(root, `scenarios/${name}/scenario.json.erb`), 'utf8'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}
const sc = render('eh_lodge');
const ix = indexScenario(sc);

// Where each non-talk clue route is read: a document inside a room object, the door log, or a portal profile page.
const places = new Set();
for (const c of ix.cells) for (const r of c.routes) if (r.via !== 'npc' && r.via !== 'favour') places.add(objectOf(ix, r, c));
const documents = [...places].filter((o) => ix.containers.has(o));
// The door log is one pick, read at any terminal that opens it.
const logTerminals = [...ix.containers.values()].filter((i) => !i.item && [i.node, ...(i.node.contents || [])].some((x) => x.minigameData?.logSource === 'lodge_door_log')).map((i) => i.obj);
const previewIds = [...documents, ...logTerminals];
const nodeOf = (id) => ix.containers.get(id).node;

test('the audit finds where the clues are read: ten document objects, the door log on its terminals, five profile pages', () => {
    assert.equal(documents.length, 10);
    assert.deepEqual([...places].filter((o) => o.startsWith('log:')), ['log:lodge_door_log']);
    assert.equal([...places].filter((o) => o.startsWith('site:')).length, 5);
    assert.equal(places.size, 16, 'and no other kind of place');
    for (const id of ['lodge_door_log', 'lodge_doorctl_pc']) assert.ok(logTerminals.includes(id), `${id} opens the door log`);
});

// Non-cell, non-hearsay intel facts a route object grants, found by what the object holds: a mail line's `grants`, a
// grant_fact in its own actions, a trigger tied to one of its items, and (for the OSINT desk) a post's `fact`.
const nonCellFacts = new Set(Object.entries(sc.social.intelFacts).filter(([id, f]) => !f.deduction && !f.hearsay).map(([id]) => id));
function grantedNonCell(id) {
    const info = ix.containers.get(id);
    const out = new Set();
    const text = JSON.stringify(info.node);
    for (const f of nonCellFacts) if (new RegExp(`"(?:grants|fact)":"${f}"`).test(text)) out.add(f);
    const itemIds = new Set((info.node.contents || []).map((c) => c.id));
    for (const t of sc.triggers || []) {
        if (!t.where || !itemIds.has(t.where.itemId)) continue;
        for (const f of nonCellFacts) if (JSON.stringify(t.actions || []).includes(`"fact":"${f}"`)) out.add(f);
    }
    if (info.node.type === 'osint-workstation') {
        const osint = JSON.stringify(sc.social.osint || {});
        for (const f of nonCellFacts) if (osint.includes(`"fact":"${f}"`)) out.add(f);
    }
    if (info.node.type === 'mail_terminal') {
        const mail = JSON.stringify(sc.social.mailClient || {});
        for (const f of nonCellFacts) if (mail.includes(`"grants":"${f}"`)) out.add(f);
    }
    return out;
}

// Objects that grant a non-cell fact (the guest PC, the catalogue PC, Siobhan's PC, Delphine's phone) keep a routeFacts list.
const routeObjects = new Set();
for (const info of ix.containers.values()) if (!info.item && grantedNonCell(info.obj).size) routeObjects.add(info.obj);

// routeFacts drives the "nothing here" line, so it never names a fact the object does not give, and an object that gives
// more than it lists keeps its own text for ever.
test('every object that grants a non-cell fact has routeFacts it really grants, and no clue among them', () => {
    for (const id of routeObjects) {
        const node = nodeOf(id);
        assert.ok(Array.isArray(node.routeFacts) && node.routeFacts.length, `${id} has routeFacts`);
        const granted = grantedNonCell(id);
        assert.deepEqual(node.routeFacts.filter((f) => !granted.has(f)), [], `${id}: routeFacts names only facts it grants`);
        if (node.routeFacts.length < granted.size) assert.equal(node.routeKeepsText, true, `${id} gives more than it lists, so it keeps its text`);
    }
});

test('the non-cell facts the audit knows about (the PIN dates, the address, the lure pretexts)', () => {
    const got = new Map([...routeObjects].map((id) => [id, [...grantedNonCell(id)].sort()]).filter(([, v]) => v.length));
    // lodge_gwen_*: the public post about Gwen's lift-home emails, one for every guest in every deal.
    assert.deepEqual(Object.fromEntries(got), {
        lodge_catalogue_pc: ['lodge_gwen_hargreaves', 'lodge_gwen_menon', 'lodge_gwen_oduya', 'lodge_gwen_quayle', 'lodge_gwen_wrona',
            'lodge_hargreaves_date', 'lodge_mark_ded_l_menon', 'lodge_oduya_date'],
        lodge_siobhan_pc: ['oduya_address'],
        lodge_guest_pc: ['lodge_forum_host', 'lodge_oduya_trade'],
        lodge_oduya_phone: ['lodge_oduya_trade'],
    });
});

// B1: an object that gives the player anything besides intel facts always keeps its normal text (routeKeepsText).
test('an object that also gives a PIN source, a key or password item, a puzzle hint or a lure prerequisite keeps its text', () => {
    const ownAccess = (n) => new Set([n.requires, n.password, n.pin].flat().filter(Boolean));
    const lockValues = [...ix.accessValues].filter((v) => v.length >= 3);
    for (const id of routeObjects) {
        const node = nodeOf(id);
        const text = JSON.stringify(node);
        const reasons = [];
        if (grantedNonCell(id).size) reasons.push('non-cell fact');
        if (/"type":"hint"/.test(text)) reasons.push('hint panel');
        const own = ownAccess(node);
        // another lock's secret sits inside it (the AV laptop password on a card in the bag); a bag's own key id is not one
        if (lockValues.some((v) => !own.has(v) && text.includes(v) && !/_lock$/.test(v) && !/^lodge_.*_(lock)$/.test(v) && v !== node.id)) reasons.push('another lock\'s secret');
        if (reasons.length) assert.equal(node.routeKeepsText, true, `${id} keeps its text: ${reasons.join(', ')}`);
        else assert.equal(node.routeKeepsText, undefined, `${id} has nothing but intel facts, so no routeKeepsText`);
    }
});

test('no other object carries routeFacts or routeKeepsText', () => {
    for (const info of ix.containers.values()) {
        if (info.item || documents.includes(info.obj)) continue;
        for (const key of ['routeFacts', 'routeKeepsText']) if (info.node[key] !== undefined) assert.ok(routeObjects.has(info.obj), `${info.obj} is a route object`);
    }
});

// PQ 7b R2 (M3): a route object's text holds in every deal, so a preview names the object and never promises a kind of
// data or another member's data ("may show where she was", "what another member has").
const HINTY = /\b(may show|might show|has with|have with|another member|where (she|he|they|people) (was|were)|appears? online|shows how|post online)\b/i;
test('every clue object has an observations string that names the object and promises no kind of data', () => {
    for (const id of previewIds) {
        const obs = nodeOf(id).observations;
        assert.equal(typeof obs, 'string', `${id} has observations`);
        assert.doesNotMatch(obs, HINTY, `${id}: the preview names the object only`);
    }
});

const PERSONS = ix.ded.suspects.flatMap((s) => {
    const p = (sc.npcs || []).find((n) => n.id === s) || {};
    return [s.replace(/^ded_l_/, ''), ...(p.displayName ? p.displayName.split(/\s+/) : [])];
}).filter((n) => n.length > 2 && !/^(prof|dr|mr|mrs|ms)\.?$/i.test(n));
const NUMBER = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|couple|pair|several|both|either|twice|double|triple|another)\b(?!\s+member)/i;

test('the lint sees every suspect: all names, first names and display names are checked', () => {
    for (const n of ['Quayle', 'Menon', 'Oduya', 'Wrona', 'Hargreaves', 'Siobhan']) {
        if (n === 'Siobhan') continue;
        assert.ok(PERSONS.some((p) => p.toLowerCase() === n.toLowerCase()), `${n} is in the name list`);
    }
    assert.ok(PERSONS.length >= 5);
});

test('no preview names a suspect as guilty, gives the answer, or shows a route count', () => {
    const FORBID = /\b(guilty|culprit|cultist|cult\b|sworn|scribe|tidemark(ed)?\b|murder|killer|drowned|sigil|tattoo|deepone|codex|belongs?|sunken stars|esoteric)\b/i;
    const COUNT = /\b(two|three|four|five|another|second|third|other|more|extra|several|both|either)\s+(way|ways|route|routes|source|sources|clue|clues|copy|copies)\b|\b\d+\s+(routes?|ways?|clues?)\b/i;
    for (const id of previewIds) {
        const obs = nodeOf(id).observations;
        assert.doesNotMatch(obs, FORBID, `${id}: no answer or profile word in the preview`);
        assert.doesNotMatch(obs, COUNT, `${id}: no route count`);
        assert.doesNotMatch(obs, /\b(guilty|innocent|proves?|proof)\b/i, `${id}: no verdict word`);
        for (const n of PERSONS) assert.doesNotMatch(obs, new RegExp(`${n}[^.]*\\b(is|are|was)\\b[^.]*\\b(guilty|member of the circle)\\b`, 'i'), `${id}: ${n} is not named guilty`);
    }
});

test('previews read the same way for every suspect: no preview names any suspect and none counts what it holds', () => {
    for (const id of previewIds) {
        const node = nodeOf(id);
        if (node.takeable === true) { assert.doesNotMatch(node.observations, /\bmay show\b/i, `${id}: a takeable note carries no preview`); continue; }
        // the sentences the slice adds are those after the first (the first is the object's own place text, which may name its owner)
        const added = node.observations.split(/(?<=\.)\s+/).slice(1).join(' ');
        for (const n of PERSONS) assert.doesNotMatch(added, new RegExp(`\\b${n}\\b`, 'i'), `${id}: preview names no suspect (${n})`);
        assert.doesNotMatch(added, NUMBER, `${id}: the preview gives no count or number word`);
    }
});

// The bags and text-only route objects share one rule: the preview is the object's place text, no frame about its contents.
test('the suspect-owned containers and text-only route objects carry no content frame', () => {
    const ids = ['lodge_quayle_handbag', 'lodge_menon_bag', 'lodge_oduya_briefcase', 'lodge_wrona_duffel', 'lodge_hargreaves_tote',
        'lodge_guest_pc', 'lodge_notice_board', 'lodge_av_laptop', 'lodge_robing_chest', 'lodge_siobhan_pc', 'lodge_oduya_phone'];
    let seen = 0;
    for (const id of ids) {
        const info = ix.containers.get(id);
        if (!info) continue;
        seen += 1;
        const obs = info.node.observations;
        assert.equal(typeof obs, 'string', `${id} has observations`);
        assert.doesNotMatch(obs, HINTY, `${id}: no content frame in the preview`);
    }
    assert.ok(seen >= 8, `the check saw ${seen} of ${ids.length} containers`);
});

test('examine line: the server flag routeHeld switches a text-only route object; routeKeepsText objects are never flagged by it', () => {
    assert.equal(ROUTE_HELD_TEXT, "Nothing here you don't already have.");
    for (const id of previewIds) {
        const node = nodeOf(id);
        assert.equal(resolveObjectField(node, 'observations', null, {}), node.observations, `${id}: no flag, normal text`);
        const flagged = { ...node, routeHeld: true };
        assert.equal(resolveObjectField(flagged, 'observations', null, {}), ROUTE_HELD_TEXT, `${id}: flagged`);
        assert.equal(resolveObjectField(flagged, 'text', null, {}), node.text ?? null, `${id}: text is never switched`);
        assert.equal(routeObjectHeld({ ...node, routeHeld: false }), false);
    }
});

test('an object with no flag never switches; observationVariants win over the held line', () => {
    assert.equal(resolveObjectField({ observations: 'Plain.' }, 'observations', null, {}), 'Plain.');
    assert.equal(resolveObjectField({ observations: 'Plain.', routeHeld: true }, 'observations', null, {}), ROUTE_HELD_TEXT);
    assert.equal(resolveObjectField({ observations: 'Plain.', routeHeld: true, observationVariants: [{ value: 'Variant.' }] }, 'observations', null, {}), 'Variant.');
});

test('test_mistakes_cost_info: its route objects carry routeFacts that name real facts', () => {
    const t = render('test_mistakes_cost_info');
    const facts = t.social.intelFacts;
    const objs = Object.values(t.rooms).flatMap((r) => r.objects || []).filter((o) => o.routeFacts);
    assert.ok(objs.length >= 3);
    for (const o of objs) for (const f of o.routeFacts) assert.ok(facts[f], `${o.id}: ${f} is an intel fact`);
});

// The Order is named only in the undercroft and after: walk every string of the rendered lodge and its compiled ink.
// Failures print ids (keys, object ids, file names) only, never the text.
const orderTimer = 'lodge_order_words_t';
function stringsAt(node, path, out) {
    if (typeof node === 'string') out.push([path, node]);
    else if (node && typeof node === 'object') {
        for (const [k, v] of Object.entries(node)) stringsAt(v, [...path, Array.isArray(node) && v?.id ? v.id : k], out);
    }
    return out;
}
const inkDir = join(root, 'scenarios/eh_lodge/ink');
const lodgeStrings = [
    ...stringsAt(sc, [], []),
    ...readdirSync(inkDir).filter((f) => f.endsWith('.json'))
        .flatMap((f) => stringsAt(JSON.parse(readFileSync(join(inkDir, f), 'utf8').replace(/^\uFEFF/, '')), [f], []))
];
const creditsEvents = sc.music.events.map((e, i) => (e.credits?.length ? i : -1)).filter((i) => i >= 0);
const allowedPlace = (path) => {
    const at = path.join('/');
    if (at.startsWith(`timers/${orderTimer}/`)) return 'timer';
    const i = creditsEvents.find((n) => at.startsWith(`music/events/${n}/credits/`));
    if (i !== undefined) return `credits ${sc.music.events[i].trigger}`;
    if (/^rooms\/lodge_undercroft\/objects\/lodge_font\/observationVariants\//.test(at)) return 'font variant';
    return null;
};
for (const [label, pattern, expected] of [
    ['the full name', /sunken stars|esoteric order/i, ['timer', ...creditsEvents.map((i) => `credits ${sc.music.events[i].trigger}`)]],
    ["\"the Order's\"", /\bthe Order's\b/i, ['font variant']]
]) {
    test(`${label} is only in the reveal timer, the font variant and the credits`, () => {
        const hits = lodgeStrings.filter(([, s]) => pattern.test(s));
        assert.deepEqual(hits.filter(([p]) => !allowedPlace(p)).map(([p]) => p.join('/')), [], 'ids of places that name it too soon');
        const found = new Set(hits.map(([p]) => allowedPlace(p)));
        for (const e of expected) assert.ok(found.has(e), `the walk reaches ${e}`);
    });
}
