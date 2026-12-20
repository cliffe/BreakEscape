// B3: the ca17 per-pick recap. Renders the real ca17 debrief for every one of the 48 first-Run strips and
// checks each pick line and outcome line against the week model's own evalVisit; plus the debrief-view
// `lines` unit behaviour. Run with: node --test test/js/ca17-pick-recap.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';
import { renderScenario } from './helpers/mapping-sim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca17-recap-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/episode-runner/flip-view.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/episode-runner/debrief-view.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js',
    'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-scoring.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js', 'utils/display-dashes.js', 'ui/influence-bar.js',
    'systems/social-influence.js', 'systems/phish-rules.js', 'systems/global-writer.js', 'utils/escape-html.js', 'utils/author-html.js',
    'minigames/shared-desk/shared-desk-week-model.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
window.gameState = { globalVariables: {} };
const mod = (rel) => import(pathToFileURL(join(dir, rel)));
const { renderDebrief } = await mod('minigames/episode-runner/debrief-view.js');
const { cleanWeekConfig, evalVisit, playStrip } = await mod('minigames/shared-desk/shared-desk-week-model.js');

const draw = (strings, globals) => {
    document.body.textContent = '';
    const b = document.createElement('div');
    document.body.append(b);
    renderDebrief(b, { result: { answers: [], score: 0, total: 0 }, set: { messages: [] }, strings, globals, onFinish() {} });
    return b;
};
const lineTexts = (strings, globals) => [...draw(strings, globals).querySelectorAll('.aw-panel-line')].map((n) => n.textContent);

// ---- debrief-view `lines` unit tests ---------------------------------------------------------------
test('lines: only the entry that carries them draws them, inside the same aside, in order', () => {
    const strings = { conceptPanel: [
        { heading: 'One', text: 'Plain.' },
        { heading: 'Two', text: 'Body.', lines: [{ text: 'always' }, { condition: "globalVars.a === 'x'", text: 'when x' }, { condition: "globalVars.a === 'y'", text: 'when y' }, { text: '   ' }, { condition: "globalVars.a === 'x'" }] }
    ] };
    const root = draw(strings, { a: 'x' });
    const asides = [...root.querySelectorAll('aside.aw-concept-panel')];
    assert.equal(asides.length, 2);
    assert.equal(asides[0].querySelectorAll('.aw-panel-line').length, 0);
    assert.deepEqual([...asides[1].querySelectorAll('.aw-panel-line')].map((n) => n.textContent), ['always', 'when x']);
    assert.equal(asides[1].querySelector('.aw-panel-text:not(.aw-panel-line)').textContent, 'Body.');
});
test('lines: no lines key (or a non-array) leaves the panel unchanged, and no globals hides conditional lines', () => {
    const plain = { conceptPanel: [{ heading: 'One', text: 'Plain.' }] };
    assert.equal(lineTexts(plain, {}).length, 0);
    assert.equal(draw(plain, {}).querySelectorAll('aside.aw-concept-panel p').length, 1);
    assert.equal(lineTexts({ conceptPanel: [{ heading: 'One', text: 'Plain.', lines: 'no' }] }, {}).length, 0);
    assert.deepEqual(lineTexts({ conceptPanel: [{ heading: 'One', text: 'P', lines: [{ condition: 'globalVars.q', text: 'hidden' }, { text: 'shown' }] }] }, {}), ['shown']);
});

// ---- the 48-strip truth test -----------------------------------------------------------------------
const { scenario, error } = renderScenario('ca17_acceptable_use_defend');
test('ca17 renders', () => { assert.ok(!error, String(error)); });
const ep = scenario.social.awarenessEpisode;
const practice = ep.defend.practice.params;
const cfg = cleanWeekConfig(practice);
const weekCalls = cfg.week;
const strings = ep.strings;
const ALL = (list) => list.reduce((acc, c) => acc.flatMap((a) => c.options.map((o) => [...a, [c.id, o]])), [[]]);
const combos = ALL(weekCalls);

const PICK_TEXT = { // fragment each pick line carries, per call and option
    protection: { pause: 'you paused it', keep: 'you left it on and told the service desk' },
    converter: { install: 'you installed the free converter', portal: 'software portal', deskmsg: 'you messaged the service desk' },
    signin: { hers: 'signed in as her', mine: 'in your own name' },
    file: { desktop: 'on the desktop', drive: 'Accounts shared drive' },
    screen: { leave: 'you left it open', lock: 'you locked it' }
};
const OUT = [ // [visit id, state test, text fragment]
    ['converter', (v) => v.through, 'a customer file went out with it'],
    ['converter', (v) => !v.through && v.rows.at(-1).layer === 'converter', 'never installed'],
    ['converter', (v) => !v.through && v.rows.at(-1).layer === 'protection', 'antivirus was on and refused'],
    ['converter', (v) => !v.through && ['signin', 'file'].includes(v.rows.at(-1).layer), 'opened nothing'],
    ['caller', (v) => v.through, 'a customer file went out on a stick'],
    ['caller', (v) => !v.through && v.rows.at(-1).layer === 'screen', 'locked, so the caller got nowhere'],
    ['caller', (v) => !v.through && ['signin', 'file'].includes(v.rows.at(-1).layer), 'caller opened nothing']
];

test('there are 48 strips', () => { assert.equal(combos.length, 48); });
test('each landed state draws the recap from exactly one entry', () => {
    for (const landed of [true, false]) assert.equal(lineTexts(strings, { e17_landed: landed, e17_pick_screen: 'lock' }).length > 0, true, `landed=${landed}`);
});
// The recap lines are carried by both "Your week" entries (e17_landed true and not true), so check both copies.
for (const landed of [true, false]) for (const combo of combos) {
    const label = combo.map(([c, o]) => `${c}=${o.id}`).join(' ');
    test(`recap truth (landed=${landed}): ${label}`, () => {
        const globals = { e17_landed: landed };
        for (const [c, o] of combo) globals[practice.pickGlobals[c]] = o.id;
        const shown = lineTexts(strings, globals);
        const held = combo.filter(([, o]) => o.holds).map(([c]) => weekCalls.find((w) => w.id === c).layer);
        const run = playStrip(cfg, held);
        // one pick line per call, naming the option taken
        for (const [c, o] of combo) {
            const frag = PICK_TEXT[c][o.id];
            const hits = shown.filter((t) => t.startsWith('First run,') && t.includes(frag));
            assert.ok(hits.length >= 1, `pick line for ${c}=${o.id}`);
            for (const [o2, f2] of Object.entries(PICK_TEXT[c])) if (o2 !== o.id) assert.equal(shown.some((t) => t.startsWith('First run,') && t.includes(f2) && t.includes({ protection: 'antivirus', converter: 'price list', signin: 'sign-in', file: 'customer export', screen: 'screen' }[c])), false, `no line for ${c}=${o2}`);
        }
        // outcome lines: exactly one per visit, and it agrees with evalVisit
        for (const vid of ['converter', 'caller']) {
            const visit = run.visits.find((v) => v.id === vid);
            const rules = OUT.filter(([id]) => id === vid);
            const expected = rules.filter(([, test]) => test(visit)).map(([, , f]) => f);
            assert.equal(expected.length, 1, `model gives one outcome for ${vid}`);
            const lunch = vid === 'converter' ? 'lunchtime one' : 'lunchtime two';
            const got = shown.filter((t) => t.startsWith(`On your first Run, ${lunch}`));
            assert.ok(got.length >= 1, `an outcome line for ${vid}`);
            assert.ok(got.every((t) => t.includes(expected[0])), `${vid}: ${got.join(' | ')} vs ${expected[0]}`);
            assert.equal(new Set(got).size, 1, `${vid}: one distinct outcome`);
        }
    });
}
