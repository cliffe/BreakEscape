// What the player sees of influence: the number, a question's cost, the greyed choice, the ways to raise it, the
// con and rapport badges, the messages, and one set of quest and favour icons everywhere.
// Run with: node test/js/influence-view.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const src = (rel) => readFileSync(join(js, rel), 'utf8');
const dir = mkdtempSync(join(tmpdir(), 'influence-view-'));
const put = (rel, text = src(rel)) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/deduction-strings.js', 'minigames/helpers/influence-view.js', 'minigames/helpers/choice-gate.js',
    'minigames/helpers/ask-menu.js', 'minigames/helpers/choice-kinds.js', 'minigames/intel-board/icon-art.js', 'ui/influence-notice.js']) put(rel);
put('minigames/helpers/chat-helpers.js', 'export function showInfluencePopup() {}\n'); // the real one pulls in the game
const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const V = await load('minigames/helpers/influence-view.js');
const G = await load('minigames/helpers/choice-gate.js');
const { AskMenu } = await load('minigames/helpers/ask-menu.js');
const K = await load('minigames/helpers/choice-kinds.js');
const A = await load('minigames/intel-board/icon-art.js');
const N = await load('ui/influence-notice.js');
const { deductionStrings } = await load('systems/deduction-strings.js');
const S = deductionStrings();

const NONE = { find: null, moment: null, favour: 'none', con: 'none', rapport: 'none' };
const view = (have, raised = {}, extra = {}) => ({
    influence: { cost: { other: 1, self: 2 }, favour: 2, people: { joan: { have, last: null, raised: { ...NONE, ...raised } } } },
    openers: {}, asked: [], ...extra
});
function world(have, raised, { closed = false } = {}) {
    const v = view(have, raised);
    return {
        v,
        win: {
            gameScenario: { social: { deduction: { suspects: ['joan', 'colin'] }, people: [{ id: 'joan', name: 'Joan' }, { id: 'colin', name: 'Colin' }] } },
            gameState: { globalVariables: {} },
            deductionRuntime: { topicClues: () => v, case: { closed } }
        }
    };
}
const ctxOf = (...args) => G.gateContextFor('joan', world(...args).win);
const ways = (raised) => V.shortLine(V.influenceFor(view(0, raised), 'joan'), 1, 'Joan', S).replace(/^.*?You have \d+\. /, '');

test('the number: shown for a person who has one, nothing in a mission without influence', () => {
    assert.equal(V.labelFor(ctxOf(2)), 'Influence 2');
    assert.equal(V.labelFor(ctxOf(0)), 'Influence 0');
    assert.equal(V.influenceFor({ asked: [] }, 'joan'), null);
    assert.equal(V.influenceFor(view(2), 'colin'), null);
    assert.equal(V.influenceFor(view(2), 'constructor'), null);
});

test('the Ask about row: open with enough for any question, greyed with the price and the reason without', () => {
    assert.deepEqual(G.gateOf(['ask_about'], ctxOf(1)), { askAbout: true });
    const gate = G.gateOf(['ask_about'], ctxOf(0, { find: false }));
    assert.equal(gate.reason, 'Needs 1 influence. You have 0. Find something out about Joan.');
});

test('the Ask about row: a closed case names no way to raise it', () => {
    assert.equal(G.gateOf(['ask_about'], ctxOf(0, { rapport: 'locked', con: 'locked' }, { closed: true })).reason, S.askClosed);
});

test('the ways to raise it: only those still open', () => {
    assert.equal(ways({ find: true, moment: true, favour: 'done', con: 'done', rapport: 'done' }), 'Search, or ask somebody else.');
    assert.equal(ways({ find: false, favour: 'open' }), 'Find something out about Joan, or do them a favour.');
    assert.equal(ways({ rapport: 'open' }), 'Talk about what they posted.');
    assert.equal(ways({ rapport: 'locked' }), 'Read their posts.');
    assert.equal(ways({ con: 'open' }), 'Con them.');
});

test('the ways to raise it: a con that is not open yet is named only beside a way to get there', () => {
    assert.equal(ways({ con: 'locked' }), 'Search, or ask somebody else.');
    assert.equal(ways({ con: 'locked', find: false }), 'Find something out about Joan, or get on better terms, then con them.');
});

test('the ways to raise it: three at most', () => {
    const line = ways({ find: false, moment: false, favour: 'open', con: 'locked', rapport: 'open' });
    assert.equal(line, 'Talk about what they posted, find something out about Joan, or do them a favour.');
});

test('the questions: each shows its cost, and one that costs too much is greyed and cannot be picked', () => {
    const ctx = ctxOf(1);
    const inf = V.influenceFor(ctx.view, 'joan');
    const menu = new AskMenu({
        speaker: 'joan',
        ctx: () => ({
            suspects: ctx.suspects, names: ctx.names, asked: [], strings: ctx.strings,
            shortFor: (about) => G.influenceShort(ctx, about),
            costFor: (about) => V.costLine(V.costOf(inf, 'joan', about), ctx.strings)
        })
    });
    menu.open();
    const who = menu.items();
    const self = who.findIndex((i) => i.ask.about === 'joan'), other = who.findIndex((i) => i.ask.about === 'colin');
    assert.match(who[self].gate.reason, /^Needs 2 influence\. You have 1\./);
    assert.equal(who[other].gate, undefined);
    assert.deepEqual(menu.choose(self), { type: 'none' });
    menu.choose(other);
    assert.ok(menu.items().filter((i) => i.ask.kind === 'topic').every((i) => i.cost === '1 influence'));
});

test('a refusal from the server reads the same as the greyed choice', () => {
    const ctx = ctxOf(1, { find: false });
    assert.equal(G.refusalText('influence', { ...ctx, about: 'joan' }), G.influenceShort(ctx, 'joan'));
});

test('a refusal from the server when this page thought they had enough: the server\'s numbers, never "No answer"', () => {
    const ctx = ctxOf(2, { find: false });
    assert.equal(G.influenceShort(ctx, 'colin'), '');
    assert.equal(G.refusalText('influence', { ...ctx, about: 'colin' }, { ok: false, reason: 'influence', need: 1, have: 0 }),
        'Needs 1 influence. You have 0. Find something out about Joan.');
});

test('regate: a drawn menu is greyed or opened again in place', () => {
    const doc = new JSDOM('<div><button data-index="0"></button><button data-index="1"></button></div>').window.document;
    const box = doc.querySelector('div');
    const w = world(0, { find: false });
    globalThis.window = w.win;
    const tags = [['ask_about'], ['kind:say']];
    try {
        assert.ok(G.regate(box, tags, 'joan')[0].reason);
        assert.ok(box.querySelector('[data-index="0"]').dataset.reason);
        w.v.influence.people.joan.have = 1;
        assert.equal(G.regate(box, tags, 'joan')[0].reason, undefined);
        assert.equal(box.querySelector('[data-index="0"]').dataset.reason, undefined);
        assert.equal(box.querySelector('[data-index="1"]').dataset.reason, undefined);
        assert.equal(G.regate(box, null, 'joan'), null);
    } finally { delete globalThis.window; }
});

test('con and rapport: the choice says what it gives, and its text stays its own', () => {
    const doc = new JSDOM('').window.document;
    const draw = (kind) => { const b = doc.createElement('button'); K.fillKindButton(b, 'Hello', [`kind:${kind}`], doc); return b; };
    for (const [kind, gain] of [['con', '+1 influence'], ['rapport', 'From their post: +1 influence'], ['trick', undefined]]) {
        const b = draw(kind);
        assert.equal(b.textContent, 'Hello');
        assert.equal(b.querySelector('.choice-kind-text').dataset.gain, gain);
        assert.ok(!b.hasAttribute('aria-description')); // the drawn words are in the accessible name already: heard once
    }
});

test('a quest and a favour have one icon and one word in the chats, the task list and the casebook', () => {
    const tasks = new Function(`return ${src('ui/objectives-panel.js').match(/TASK_KINDS = (Object\.freeze\(\{[\s\S]*?\}\));/)[1]}`)();
    for (const kind of ['quest', 'favour']) {
        const book = A.jobKind(kind);
        assert.equal(tasks[kind].icon.split('/').pop(), K.CHOICE_KINDS[kind].icon);
        assert.equal(tasks[kind].label, K.CHOICE_KINDS[kind].label);
        assert.deepEqual({ ...book }, { ...tasks[kind] });
    }
    assert.ok(!A.jobKind('constructor'));
});

/** The notice with a hand-run clock. */
function notices(have = 2) {
    const on = {}, shown = [], timers = [];
    let t = 1000;
    const { win, v } = world(have);
    N.installInfluenceNotice({
        dispatcher: { on: (n, f) => { on[n] = f; } }, win, popup: (...a) => shown.push(a),
        later: (fn, ms) => timers.push({ at: t + ms, fn }), now: () => t
    });
    return {
        shown, win, v,
        influence: (e) => on.clue_influence_changed(e),
        mood: (e) => on.npc_influence_changed(e),
        pass(ms) { t += ms; for (const x of timers.splice(0)) if (x.at <= t) x.fn(); else timers.push(x); }
    };
}

test('messages: gained, spent and lost each have their own look', () => {
    assert.deepEqual(N.noticeFor({ suspect: 'joan', delta: 2, why: 'favour' }, { joan: 'Joan' }), { name: 'Joan', direction: 'increased', amount: 2 });
    assert.equal(N.noticeFor({ suspect: 'joan', delta: -1, why: 'ask:joan|colin|seen' }).direction, 'spent');
    assert.equal(N.noticeFor({ suspect: 'joan', delta: -1, why: 'wronged:joan' }).direction, 'decreased');
    assert.equal(N.noticeFor({ suspect: 'joan', from: 1, to: 1 }), null);
});

test('messages: the open chat is told', () => {
    const n = notices();
    let told = 0;
    n.win.MinigameFramework = { currentMinigame: { ui: { refreshInfluence: () => told++ } } };
    n.influence({ suspect: 'joan', from: 1, to: 2, delta: 1, why: 'con' });
    assert.equal(told, 1);
    assert.deepEqual(n.shown, [['Joan', 'increased', 1]]);
});

test('mood: a fall says so in words, a rise and a person without the number say nothing', () => {
    const n = notices();
    n.mood({ character: 'joan', delta: 5 });
    n.mood({ character: 'colin', delta: -5 });
    n.mood({ character: 'joan', delta: -5, silent: true });
    n.pass(5000);
    assert.equal(n.shown.length, 0);
    n.mood({ character: 'joan', delta: -5 });
    n.pass(N.SAME_ACT_MS);
    assert.deepEqual(n.shown, [['Joan', 'decreased', null, 'Joan is less friendly now']]);
});

test('mood: a call starting again is not a fall, and the character may go by another id', () => {
    const n = notices();
    n.mood({ character: 'joan', delta: -5, reason: 'new_call' });
    n.pass(5000);
    assert.equal(n.shown.length, 0);
    n.mood({ character: 'joan_social', npcId: 'joan', delta: -5 });
    n.pass(N.SAME_ACT_MS);
    assert.equal(n.shown.length, 1);
});

test('messages: a scene that starts again leaves one set of handlers', () => {
    const on = new Map(), shown = [];
    const dispatcher = {
        on: (n, f) => on.set(n, [...(on.get(n) || []), f]),
        off: (n, f) => on.set(n, (on.get(n) || []).filter((x) => x !== f))
    };
    const { win } = world(2);
    for (let i = 0; i < 2; i++) N.installInfluenceNotice({ dispatcher, win, popup: (...a) => shown.push(a) });
    for (const f of on.get('clue_influence_changed')) f({ suspect: 'joan', delta: 1, why: 'find' });
    assert.equal(shown.length, 1);
    assert.equal(on.get('npc_influence_changed').length, 1);
});

test('messages: an open Ask about menu is drawn again', () => {
    const n = notices();
    let drawn = 0;
    n.win.MinigameFramework = { currentMinigame: { _askMenu: { refresh: () => drawn++ } } };
    n.influence({ suspect: 'joan', delta: 1, why: 'moment' });
    assert.equal(drawn, 1);
});

test('mood: one act that lowers both shows only the influence message, whichever comes first', () => {
    for (const first of ['mood', 'influence']) {
        const n = notices();
        const mood = () => n.mood({ character: 'joan', delta: -5 });
        const lost = () => n.influence({ suspect: 'joan', from: 2, to: 1, delta: -1, why: 'lapse' });
        if (first === 'mood') { mood(); n.pass(300); lost(); } else { lost(); n.pass(300); mood(); }
        n.pass(N.SAME_ACT_MS + 1);
        assert.deepEqual(n.shown, [['Joan', 'decreased', 1]], first);
    }
});

test('mood: influence spent on a question does not hide it', () => {
    const n = notices();
    n.influence({ suspect: 'joan', from: 2, to: 1, delta: -1, why: 'ask:joan|colin|seen' });
    n.mood({ character: 'joan', delta: -5 });
    n.pass(N.SAME_ACT_MS);
    assert.equal(n.shown.length, 2);
});
