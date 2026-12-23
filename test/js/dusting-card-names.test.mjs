// On medium and hard the reference cards are numbered, not named, until the match, so the print is matched on its ridges
// and not on a guess at who did it. Easy names the cards from the start. Every place a card is named follows the same rule.
// Run with: node test/js/dusting-card-names.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, '../../public/break_escape');

const tmp = mkdtempSync(join(tmpdir(), 'dusting-body-'));
cpSync(join(pub, 'js'), join(tmp, 'js'), { recursive: true });
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}');
const dom = new JSDOM('<!doctype html><body></body>');
const doc = dom.window.document;
globalThis.window = { gameState: { globalVariables: {} }, innerWidth: 1280, innerHeight: 720 };
globalThis.document = doc;
globalThis.Image = class {};
const { DustingMinigame } = await import(pathToFileURL(join(tmp, 'js/minigames/dusting/dusting-game.js')).href);

const mark = (type, x, y, dx, dy) => ({ type, x, y, dx, dy });
const LONG = 'Bartholomew Featherstonehaugh-Smythe';
/** A compare-step game with a real (JSDOM) panel. _renderPanel is replaced by a small one that builds the same controls. */
function compareGame(labels = ['Jesse Tran', LONG, 'Margaret Sorensen']) {
    const g = Object.create(DustingMinigame.prototype);
    const liftMarks = [mark('ending', 60, 50, 10, -5), mark('bifurcation', 40, 70, -12, 14)];
    const features = (pattern, marks) => ({ pattern, opens: null, marks });
    const panel = doc.createElement('div');
    doc.body.innerHTML = '';
    doc.body.appendChild(panel);
    Object.assign(g, {
        step: 'compare', patternOk: true, identified: false, viewing: null, message: '', dirty: false, fullLift: false,
        ownerName: 'Margaret Sorensen', panel, forensicEl: { textContent: '' }, announced: [],
        print: { pattern: 'whorl', cores: [], deltas: [], minutiae: [] },
        liftMarks, liftFeatures: features('whorl', liftMarks),
        candidates: labels.map((label, i) => ({
            index: i, label, pattern: 'whorl', correct: i === labels.length - 1, rejected: false,
            marks: i === labels.length - 1 ? liftMarks : [mark('ending', 61, 52, 10, -5)]
        }))
    });
    for (const c of g.candidates) c.features = features(c.pattern, c.marks);
    g._renderPanel = function () {
        this.panel.innerHTML = '<div class="dusting-refs"></div><div class="dusting-buttons"></div>';
        this.panel.querySelector('.dusting-refs').appendChild(this._refCards(!!this.identified));
        const b = this.panel.querySelector('.dusting-buttons');
        b.innerHTML = this.identified ? '<button data-action="finish">Log the print</button>' : '<button data-action="unidentified">Log as unidentified</button>';
    };
    g._drawCard = () => {};
    g._updateAria = () => {};
    g.announce = m => g.announced.push(m);
    return g;
}

const NAMES = ['Jesse Tran', LONG, 'Margaret Sorensen'];
const hasName = s => NAMES.some(n => String(s).toLowerCase().includes(n.toLowerCase()));
/** Everything the cards show or say: text, titles and aria labels. */
const words = (g, done) => {
    const h = doc.createElement('div');
    h.appendChild(g._refCards(done));
    return [h.textContent, ...[...h.querySelectorAll('*')].flatMap(e => [e.getAttribute('title'), e.getAttribute('aria-label')])].filter(Boolean).join(' | ');
};
const at = difficultyId => Object.assign(compareGame(), { difficultyId, _updateAria() {}, _isTouch: () => false });

for (const d of ['medium', 'hard']) {
    test(`${d}: cards are numbered with no name in text, title or label`, () => {
        const g = at(d);
        const w = words(g, false);
        assert.ok(!hasName(w), w);
        for (const n of [1, 2, 3]) assert.ok(w.includes(`Reference card ${n}`) && w.includes(`Card ${n}`));
        assert.match(w, /View large \(V\): card 2/);
        g._viewCard(1);
        assert.match(g.announced.at(-1), /^Showing card 2, at full size\./);
        assert.ok(!g.announced.some(hasName));
    });

    test(`${d}: a wrong pick keeps the names covered, the match shows them all`, () => {
        const g = at(d);
        g._chooseRef(0);
        assert.equal(g.candidates[0].rejected, true);
        assert.match(words(g, false), /Reference card 1, not a match/);
        assert.ok(!hasName(words(g, false)));
        assert.ok(!hasName(g.announced.join(' ')));
        g._chooseRef(2);
        assert.equal(g.identified, true);
        const w = words(g, true);
        for (const n of NAMES) assert.ok(w.includes(n), n);
        assert.match(w, /Reference card 3: Margaret Sorensen, match/);
    });
}

test('easy names the cards from the start', () => {
    const w = words(at('easy'), false);
    for (const n of NAMES) assert.ok(w.includes(n), n);
});

test('the large card tag is a number until the match', () => {
    const g = at('medium');
    const drawn = [];
    g.ctx = { save() {}, restore() {}, fillRect() {}, measureText: t => ({ width: t.length * 4 }), fillText: t => drawn.push(t) };
    delete g._drawCard;   // the real one
    g._paintReference = () => {};
    g.viewing = 1;
    g._drawCard();
    assert.deepEqual(drawn, ['CARD 2']);
    g.difficultyId = 'easy';
    g._drawCard();
    assert.equal(drawn[1], `CARD 2: ${LONG.toUpperCase()}`);
});

test('no card name is built outside the shared title', () => {
    const src = readFileSync(join(pub, 'js/minigames/dusting/dusting-game.js'), 'utf8');
    const uses = src.split('\n').filter(l => /\b(c|v|cand|shown|candidates\[[^\]]+\])\.label\b/.test(l) && !/_namesCovered\(\)/.test(l));
    assert.equal(uses.length, 1, uses.join('\n'));   // the test bridge's debug block, which names the answer on purpose
    assert.match(uses[0], /label: c\.label, pattern: c\.pattern/);
});
