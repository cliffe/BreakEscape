// Personal quests: a quest's closedBy global (the story closed it) shuts the Quests row and shows its closedText
// in place of "Closed.". The text is plain: the view writes it with textContent, never as markup.
// Run with: node test/js/eh-pq-quest-closed-by.test.mjs

import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'eh-pq-quest-closed-by-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/social-deduction.js', 'systems/deduction-strings.js', 'utils/global-condition.js',
    'minigames/intel-board/deduction-model.js', 'minigames/intel-board/deduction-view.js',
    'minigames/intel-board/deduction-icon-view.js', 'minigames/intel-board/icon-art.js', 'utils/npc-headshot.js',
    'systems/doom-model.js', 'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js', 'ui/modal-stack.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const M = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-model.js')).href);
const STR = await import(pathToFileURL(join(dir, 'systems/deduction-strings.js')).href);
const FX = JSON.parse(readFileSync(join(here, 'fixtures/social/deduction-board.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const A = 'ded_a_';
const V = `${A}venn`;
const Q = STR.QUESTS_STRINGS;
const TEXT = 'Venn left with the ledger. That chance has gone.';

function questsCase(extra = {}) {
    const f = clone(FX.A);
    const d = f.deduction;
    d.boardView = 'icons';
    for (const [c, def] of Object.entries(d.clues)) def.icon = `ic-${c.replace(/_/g, '-')}`;
    d.slots.forEach((y, i) => { y.icon = `slot-${i}`; y.short = `s${i}`; });
    d.gate = 2;
    d.tiers = [{ at: 0, label: 'Low water' }, { at: 50, label: 'Waking' }];
    d.quests = {};
    for (const s of ['venn', 'okafor']) d.quests[`${A}${s}`] = { title: `Job ${s}`, want: `Wants ${s} sorted`, room: 'lobby', item: 'key' };
    Object.assign(d.quests[V], extra);
    return { deduction: d, people: f.people, intelFacts: {} };
}
const row = (social, globals, opts = {}) => M.buildDeductionModel(social, globals, {}, opts).iconBoard.quests.rows.find((r) => r.id === V);
const ready = { questSteps: { [V]: [true, true] }, itemsHeld: ['key'] };

test('closedBy true shuts the row (never Ready) and shows closedText in place of Closed.', () => {
    const social = questsCase({ closedBy: 'venn_gone', closedText: TEXT });
    const r = row(social, { [`pq_${V}_taken`]: true, venn_gone: true }, ready);
    assert.equal(r.state, 'closed');
    assert.equal(r.readyLine, TEXT);
});

test('closedBy false or absent leaves the row as it was', () => {
    const social = questsCase({ closedBy: 'venn_gone', closedText: TEXT });
    for (const g of [{ venn_gone: false }, {}, { venn_gone: 'true' }]) {
        const r = row(social, { [`pq_${V}_taken`]: true, ...g }, ready);
        assert.equal(r.state, 'ready');
        assert.equal(r.readyLine, Q.ready);
    }
    // a quest without the keys is unchanged even when some other global is true
    const plain = row(questsCase(), { [`pq_${V}_taken`]: true, venn_gone: true }, ready);
    assert.equal(plain.state, 'ready');
});

test('closed another way (burned) keeps the plain Closed. line; closedBy with no closedText also says Closed.', () => {
    const social = questsCase({ closedBy: 'venn_gone', closedText: TEXT });
    const burned = row(social, { [`pq_${V}_taken`]: true, [`${V}_burned`]: true, [`${V}_influence`]: -70 }, ready);
    assert.equal(burned.state, 'closed');
    assert.equal(burned.readyLine, Q.closed);
    const noText = row(questsCase({ closedBy: 'venn_gone' }), { [`pq_${V}_taken`]: true, venn_gone: true }, ready);
    assert.equal(noText.state, 'closed');
    assert.equal(noText.readyLine, Q.closed);
});

test('a handed quest stays handed after closedBy turns true (the stamp wins, no closed line)', () => {
    const social = questsCase({ closedBy: 'venn_gone', closedText: TEXT });
    const r = row(social, { [`pq_${V}_taken`]: true, [`pq_${V}_handed`]: true, venn_gone: true }, ready);
    assert.notEqual(r.readyLine, TEXT);
    assert.equal(r.progress, Q.handed);
});

test('closedText is written with textContent: markup in it stays text', async () => {
    const dom = new JSDOM('<!doctype html><body></body>');
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    try {
        const { h } = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-view.js')).href);
        const social = questsCase({ closedBy: 'venn_gone', closedText: 'Gone <img src=x onerror=alert(1)>' });
        const r = row(social, { [`pq_${V}_taken`]: true, venn_gone: true }, ready);
        const p = h('p', { class: 'ded-line ded-qready', text: r.readyLine });
        assert.equal(p.children.length, 0);
        assert.ok(p.textContent.includes('<img'));
    } finally { delete globalThis.window; delete globalThis.document; }
});
