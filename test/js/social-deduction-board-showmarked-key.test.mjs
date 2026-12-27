// showMarked "key" (EH B1, timing-04): the star goes on the KEY only, the casebook legend ("What the icons mean") and the
// column-head supply icons, and never on a found tile until the case closes. The board then says which kinds of find are
// marked and leaves whose tile it is to the player. Absent, true, false and a condition keep their meaning, and the
// solver reads the clue config whatever the value.
// Run with: node test/js/social-deduction-board-showmarked-key.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const FX = JSON.parse(readFileSync(join(here, 'fixtures/social/deduction-board.json'), 'utf8'));

const dir = mkdtempSync(join(tmpdir(), 'social-deduction-board-showmarked-key-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['minigames/intel-board/intel-board-minigame.js', 'minigames/intel-board/board-model.js',
    'minigames/intel-board/deduction-model.js', 'minigames/intel-board/casebook-entries.js', 'minigames/intel-board/deduction-view.js', 'minigames/intel-board/deduction-icon-view.js', 'minigames/intel-board/deduction-book-view.js', 'minigames/intel-board/icon-art.js',
    'systems/social-deduction.js', 'systems/deduction-strings.js', 'systems/doom-model.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'utils/npc-headshot.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><head></head><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
globalThis.MutationObserver = dom.window.MutationObserver;
globalThis.Image = class { set src(v) { this._src = v; setTimeout(() => this.onerror?.(), 0); } get src() { return this._src; } };
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
window.stateSync = { sync: () => {} };
window.MinigameFramework = { currentMinigame: null, endMinigame() {} };

const { IntelBoardMinigame } = await import(pathToFileURL(join(dir, 'minigames/intel-board/intel-board-minigame.js')));
const M = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-model.js')));

const clone = (o) => JSON.parse(JSON.stringify(o));
const A = 'ded_a_';
const HELD = ['a_okafor_pass', 'a_okafor_want', 'a_okafor_carry_1'];
const CLOSED = { closed: true, retry: 'used', disclosed: false, verdicts: {} };

// The icon view with a legend; v undefined deletes showMarked
function fixture(v, { icons = true } = {}) {
    const f = clone(FX.A);
    const d = f.deduction;
    if (icons) {
        d.boardView = 'icons';
        for (const [c, def] of Object.entries(d.clues)) def.icon = `ic-${c.replace(/_/g, '-')}`;
        d.slots.forEach((y, i) => { y.icon = `slot-${i}`; y.short = `s${i}`; });
        d.strings = { legendHeading: 'What the icons mean' };
    }
    if (v === undefined) delete d.showMarked; else d.showMarked = v;
    return f;
}
function pub(f, held = HELD, extra = {}) {
    const social = { deduction: f.deduction, people: f.people, intelFacts: {} };
    for (const id of held) social.intelFacts[id] = f.intelFacts[id];
    const globals = { ...extra };
    for (const id of held) globals[`se_intel_${id}`] = true;
    return { social, globals };
}
const build = (f, cv = {}, extra = {}) => { const { social, globals } = pub(f, HELD, extra); return M.buildDeductionModel(social, globals, cv, {}); };

// What the model draws: the brass key's supply and legend star, the found brass-key tile's badge, the text cell's flag
function stars(m) {
    const sup = m.iconBoard.heads.find((h) => h.slot === 'carry').supply.find((x) => x.clue === 'brass_key');
    const leg = m.iconBoard.legend.rows.find((r) => r.slot === 'carry').items.find((x) => x.clue === 'brass_key');
    const tile = m.iconBoard.rows.find((r) => r.suspect === `${A}okafor`).tiles.find((t) => t.state === 'found' && t.clue === 'brass_key');
    const cell = m.suspects.find((s) => s.id === `${A}okafor`).slots.find((y) => y.id === 'carry').cells.find((c) => c.clue === 'brass_key');
    return { supply: sup.marked, legend: leg.marked, tile: tile.badges.includes('marked'), cell: cell.marked };
}
const ALL = { supply: true, legend: true, tile: true, cell: true };
const NONE = { supply: false, legend: false, tile: false, cell: false };
const KEY = { supply: true, legend: true, tile: false, cell: false };

// ---------------------------------------------------------------- model

test('model: "key" stars the legend and the supply, never the found tile or the text cell', () => {
    assert.deepEqual(stars(build(fixture('key'))), KEY);
});

test('model: "key" on a closed case stars the found tile as well', () => {
    assert.deepEqual(stars(build(fixture('key'), CLOSED)), ALL);
});

test('model: absent, true, false and a condition draw as before', () => {
    assert.deepEqual(stars(build(fixture(undefined))), ALL, 'absent');
    assert.deepEqual(stars(build(fixture(true))), ALL, 'true');
    assert.deepEqual(stars(build(fixture(false))), NONE, 'false');
    const cond = 'globalVars.lodge_plain_read === true';
    assert.deepEqual(stars(build(fixture(cond))), NONE, 'condition false');
    assert.deepEqual(stars(build(fixture(cond), {}, { lodge_plain_read: true })), ALL, 'condition true');
    assert.deepEqual(stars(build(fixture(false), CLOSED)), ALL, 'false, closed');
});

test('model: "key" is not read as a condition (no global named key turns it on or off)', () => {
    assert.deepEqual(stars(build(fixture('key'), {}, { key: true })), KEY);
    assert.deepEqual(stars(build(fixture('key'), {}, { key: false })), KEY);
});

test('model: "key" changes no evaluation; only the star differs from absent', () => {
    const a = build(fixture(undefined));
    const k = build(fixture('key'));
    const ev = (m) => m.suspects.map((s) => [s.id, JSON.stringify(s.profiles || s.evals || null)]);
    assert.deepEqual(ev(k), ev(a));
    assert.deepEqual(k.iconBoard.keyLines, a.iconBoard.keyLines);
    const rowsNoBadge = (m) => m.iconBoard.rows.map((r) => r.tiles.map((t) => ({ ...t, aria: undefined, badges: t.badges.filter((b) => b !== 'marked') })));
    assert.deepEqual(rowsNoBadge(k), rowsNoBadge(a));
});

test('model: "key" in the text view draws no star on a cell until the case closes', () => {
    const open = build(fixture('key', { icons: false }));
    assert.equal(open.iconBoard, null);
    const cell = (m) => m.suspects.find((s) => s.id === `${A}okafor`).slots.find((y) => y.id === 'carry').cells.find((c) => c.clue === 'brass_key');
    assert.equal(cell(open).marked, false);
    assert.equal(cell(build(fixture('key', { icons: false }), CLOSED)).marked, true);
});

// ---------------------------------------------------------------- view

function stubRuntime(globals, caseView = {}) {
    return {
        calls: [], verdicts: {}, caseView,
        setMark() { return { ok: true }; }, markDeducedSeen() { return false; },
        markSeen() {}, async submitFinal() { return { ok: true }; }, async retryCall() { return { ok: true }; }, async declineRetry() { return { ok: true }; },
        finishDebrief() { return Promise.resolve(); }, lastVerdict() { return null; }, markTipSeen() { return false; },
        getState() { return { case: caseView, truth: null, held: [], decidable: {} }; }
    };
}
let current = null;
async function open(f, caseView = {}) {
    current?.cleanup?.();
    document.body.innerHTML = '';
    document.head.innerHTML = '';
    const { social, globals } = pub(f);
    window.gameState = { globalVariables: globals };
    window.gameScenario = { social };
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new IntelBoardMinigame(container, { mode: 'deduction', runtime: stubRuntime(globals, caseView), view: 'board' });
    scene._sceneType = 'intel-board';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    await scene.deductionReady;
    current = scene;
    return scene;
}
function drawn(scene) {
    const c = scene.container;
    const leg = [...c.querySelectorAll('.ded-legend-item.is-mark')];
    const legStars = leg.filter((x) => x.querySelector('img[src$="star.png"]')).length;
    const heads = [...c.querySelectorAll('.ded-supply-marked')].filter((x) => x.querySelector('img[src$="star.png"]')).length;
    const tiles = [...c.querySelectorAll('.ded-tile[data-fact]')];
    const tileStars = tiles.filter((t) => t.querySelector('img[src$="star.png"]') || t.querySelector('.ded-marked')).length;
    return { legStars, heads, found: tiles.length, tileStars };
}

test('view: "key" draws the star in "What the icons mean" and on the column-head icons, none on a found tile', async () => {
    const d = drawn(await open(fixture('key')));
    assert.ok(d.legStars > 0, 'legend star');
    assert.ok(d.heads > 0, 'column-head star');
    assert.ok(d.found >= 3, 'the held tiles are drawn');
    assert.equal(d.tileStars, 0, 'no found tile carries the star');
});

test('view: "key" on a closed case stars the found marked tiles', async () => {
    const d = drawn(await open(fixture('key'), CLOSED));
    assert.ok(d.tileStars > 0);
});

test('view: absent and true star the key and the tiles; false stars nothing', async () => {
    for (const v of [undefined, true]) {
        const d = drawn(await open(fixture(v)));
        assert.ok(d.legStars > 0 && d.heads > 0 && d.tileStars > 0, `showMarked ${JSON.stringify(v)}`);
    }
    const n = drawn(await open(fixture(false)));
    assert.deepEqual([n.legStars, n.heads, n.tileStars], [0, 0, 0]);
    current?.cleanup?.();
});
