// Reply board (caepfix, ca16): the model's state machine and the view in jsdom.
// Run with: node test/js/social-reply-board.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'social-reply-board-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/reply-board/reply-board-model.js', 'minigames/reply-board/reply-board-minigame.js', 'systems/global-writer.js',
    'minigames/framework/minigame-manager.js', 'minigames/framework/base-minigame.js',
    'minigames/framework/social-overlay.js', 'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'utils/scroll-cue.js'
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
const errors = [];
console.error = (...a) => errors.push(a.map(String).join(' '));
window.eventDispatcher = { emit() {} };
window.pauseKeyboardInput = () => {};
window.resumeKeyboardInput = () => {};
window.gameAlert = () => {};

const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const { MinigameFramework: FW } = await load('minigames/framework/minigame-manager.js');
const { ReplyBoard, normaliseConfig, endingFor, STAGES } = await load('minigames/reply-board/reply-board-model.js');
const { ReplyBoardMinigame } = await load('minigames/reply-board/reply-board-minigame.js');
window.MinigameFramework = FW;
FW.init({ input: { mouse: { enabled: true }, keyboard: { enabled: true } } });
FW.registerScene('reply-board', ReplyBoardMinigame);

const raw = () => ({
    offer: 'Free parking for staff. Reply YES.',
    rows: [
        { slot: 1, state: 'none' }, { slot: 2, state: 'read' },
        { slot: 3, state: 'reply', kind: 'refused', text: 'No thanks.' },
        { slot: 4, state: 'reply', kind: 'curious', text: 'Who is this?' },
        { slot: 5, state: 'none' }, { slot: 6, state: 'read' }, { slot: 7, state: 'none' }, { slot: 8, state: 'none' }
    ],
    asks: [
        { id: 'name', label: 'Ask their name', purpose: 'A name lets you pick the next target.' },
        { id: 'role', label: 'Ask their team', purpose: 'A team tells you what they can open.' },
        { id: 'link', label: 'Send a link', purpose: 'A link needs one click.' }
    ],
    messages: 2,
    outcomes: {
        silent: 'Nothing comes back.',
        refused: { reply: 'I am reporting this.', note: 'A refusal still tells you the number is live.', again: 'They do not answer a second time.' },
        curious: { replies: ['Who is this?', 'Go on then.'] }
    },
    quiet: 'The board goes quiet.',
    report: { slot: 5, heading: 'The firm\'s side', lines: ['Number 5 reported you.'] },
    last: { text: 'Two of eight wrote back.', safe: 'You reported the offer.', unsafe: 'You answered the offer.' },
    youWere: { beat: 'engage' },
    asksHeading: 'Questions you never saw explained'
});
const make = (unsafeBeats = null, r = raw()) => new ReplyBoard(normaliseConfig(r).config, { unsafeBeats });
const spend = (m, slot, ask) => { m.pickRow(slot); m.pickAsk(ask); return m.submit(); };

test('normaliseConfig: clean config passes, bad ones give problems and null', () => {
    const ok = normaliseConfig(raw());
    assert.equal(ok.problems.length, 0);
    assert.equal(ok.config.rows.length, 8);
    assert.equal(ok.config.messages, 2);
    assert.equal(normaliseConfig(null).config, null);
    const r = raw(); r.report.slot = 3; // a replying row cannot be the report row
    assert.match(normaliseConfig(r).problems.join(), /report\.slot/);
    const r2 = raw(); r2.rows.push({ slot: 8, state: 'none' });
    assert.ok(normaliseConfig(r2).problems.length > 0 || normaliseConfig(r2).config.rows.length === 8);
    const r3 = raw(); r3.messages = 99;
    assert.equal(normaliseConfig(r3).config.messages, 5);
    const r4 = raw(); delete r4.messages;
    assert.equal(normaliseConfig(r4).config.messages, 2);
});

test('stages and the foothold count', () => {
    assert.deepEqual([...STAGES], ['send', 'board', 'quiet', 'reveal', 'last']);
    const m = make();
    assert.deepEqual(m.onList, []);
    assert.equal(m.canSubmit, false);
    assert.equal(m.submit(), null, 'nothing sends before the offer is sent');
    assert.equal(m.send(), true);
    assert.equal(m.send(), false);
    assert.deepEqual(m.onList, [3, 4]);
    assert.equal(m.rowViews().find((v) => v.slot === 3).onList, true);
    assert.equal(m.rowViews().find((v) => v.slot === 2).label, 'Read');
});

test('submit needs a row and an ask and spends the budget', () => {
    const m = make();
    m.send();
    m.pickRow(1);
    assert.equal(m.canSubmit, false);
    m.pickAsk('name');
    assert.equal(m.canSubmit, true);
    m.pickRow(99); m.pickAsk('nope');
    assert.equal(m.pickedRow, 1);
    assert.equal(m.pickedAsk, 'name');
    spend(m, 1, 'name');
    assert.equal(m.left, 1);
    assert.equal(m.stage, 'board');
    assert.equal(m.pickedRow, null);
    spend(m, 2, 'role');
    assert.equal(m.left, 0);
    assert.equal(m.stage, 'quiet');
    assert.equal(m.submit(), null);
});

test('silent rows give the silent note and no purpose', () => {
    const m = make();
    m.send();
    const e = spend(m, 1, 'name');
    assert.equal(e.replied, false);
    assert.deepEqual(e.lines.map((l) => l.who), ['you', 'note']);
    assert.equal(m.explained.size, 0);
});

test('refused row replies once, then only the again note', () => {
    const r = raw(); r.messages = 3;
    const m = make(null, r);
    m.send();
    const first = spend(m, 3, 'name');
    assert.equal(first.replied, true);
    assert.deepEqual(first.lines.map((l) => l.who), ['you', 'them', 'note', 'note']);
    assert.ok(m.explained.has('name'));
    const second = spend(m, 3, 'role');
    assert.equal(second.replied, false);
    assert.equal(second.lines.at(-1).text, 'They do not answer a second time.');
    assert.ok(!m.explained.has('role'));
});

test('curious row walks its replies and sticks on the last', () => {
    const r = raw(); r.messages = 3;
    const m = make(null, r);
    m.send();
    assert.equal(spend(m, 4, 'name').lines[1].text, 'Who is this?');
    assert.equal(spend(m, 4, 'role').lines[1].text, 'Go on then.');
    assert.equal(spend(m, 4, 'link').lines[1].text, 'Go on then.');
});

test('the same person twice counts separately from two people', () => {
    const m = make();
    m.send();
    spend(m, 4, 'name');
    spend(m, 4, 'role');
    assert.equal(m.sentTo.get(4), 2);
    assert.deepEqual(m.state().log.map((e) => e.slot), [4, 4]);
});

test('advance goes quiet -> reveal -> last and stops', () => {
    const m = make();
    m.send(); spend(m, 1, 'name'); spend(m, 2, 'role');
    assert.equal(m.advance(), 'reveal');
    const views = m.rowViews();
    assert.equal(views.find((v) => v.slot === 5).label, 'Reported');
    // the reveal agrees with the summary counts: 5 warned (did nothing), 2 replies kept, 1 reported
    assert.equal(views.filter((v) => v.label === 'Warned').length, 5);
    assert.equal(views.filter((v) => v.tone === 'reply').length, 2);
    assert.equal(views.find((v) => v.slot === 3).label, 'No thanks.');
    assert.equal(views.filter((v) => v.tone === 'warned').length, m.summaryCounts().quiet);
    assert.equal(m.advance(), 'last');
    assert.equal(m.advance(), 'last');
});

test('three endings', () => {
    const cfg = normaliseConfig(raw()).config;
    assert.equal(endingFor(cfg, ['engage']), 'unsafe');
    assert.equal(endingFor(cfg, ['report']), 'safe');
    assert.equal(endingFor(cfg, []), 'safe');
    assert.equal(endingFor(cfg, null), 'none');
    assert.equal(endingFor({ youWere: null }, []), 'none');
    const lines = (ub) => { const m = make(ub); m.send(); return m.lastLines().filter((l) => l.kind === 'you').map((l) => l.text); };
    assert.deepEqual(lines(['engage']), ['You answered the offer.']);
    assert.deepEqual(lines([]), ['You reported the offer.']);
    assert.deepEqual(lines(null), []);
});

test('unexplained purposes are the asks no reply explained', () => {
    const m = make();
    m.send();
    spend(m, 4, 'name'); // a reply explains 'name'
    spend(m, 1, 'role'); // silence explains nothing
    assert.deepEqual(m.unexplained().map((a) => a.id), ['role', 'link']);
    const asks = m.lastLines().find((l) => l.kind === 'asks');
    assert.equal(asks.heading, 'Questions you never saw explained');
    assert.deepEqual(asks.items.map((i) => i.label), ['Ask their team', 'Send a link']);
});

test('asksScope picked lists only the asks the player sent and left unexplained', () => {
    const m = make(null, { ...raw(), asksScope: 'picked' });
    m.send();
    spend(m, 4, 'name'); // a reply explains 'name'
    spend(m, 1, 'role'); // silence explains nothing, but 'role' was sent
    assert.deepEqual(m.unexplained().map((a) => a.id), ['role']);
    const asks = m.lastLines().find((l) => l.kind === 'asks');
    assert.deepEqual(asks.items.map((i) => i.label), ['Ask their team']);
    // 'link' was never sent, so it is not listed
    assert.ok(!asks.items.some((i) => i.label === 'Send a link'));
});

// ── the view ────────────────────────────────────────────────────────────────
function open(params = {}) {
    while (FW.currentMinigame) FW.forceCloseMinigame();
    document.body.textContent = '';
    const c = document.body;
    let result;
    FW.startMinigame('reply-board', null, { board: raw(), unsafeBeats: ['engage'], onComplete: (ok, r) => { result = r; }, ...params });
    const scene = FW.currentMinigame;
    return { scene, c, res: () => result };
}
const q = (s) => document.querySelector(s);
const click = (n) => n.dispatchEvent(new window.Event('click', { bubbles: true, cancelable: true }));
const pick = (sel) => { const i = q(sel); i.checked = true; i.dispatchEvent(new window.Event('change', { bubbles: true })); };

test('view: full run, counter, pips, reveal, finish writes the global', () => {
    const writes = [];
    const { scene, res } = open({ landedGlobal: 'rb_landed', write: (n, v) => writes.push([n, v]) });
    assert.equal(scene.getTestState().replyBoard.stage, 'send');
    assert.equal(q('.rb-offer').textContent, 'Free parking for staff. Reply YES.');
    assert.equal(document.querySelectorAll('.rb-chip').length, 8);
    click(q('.rb-send'));
    assert.equal(q('.rb-counter').textContent, 'On your list: 2 of 8');
    assert.equal(document.querySelectorAll('.rb-pip').length, 2);
    assert.equal(document.querySelectorAll('.rb-pip-used').length, 0);
    assert.equal(q('.rb-submit').disabled, true);
    assert.equal(q('.rb-submit').textContent, 'Send message 1 of 2');
    // the pinned bar wraps the hint (above) and the button, and is the last child of the body
    assert.equal(q('.rb-actions').lastElementChild, q('.rb-submit'));
    assert.equal(q('.rb-actions .rb-hint').nextElementSibling, q('.rb-submit'));
    assert.equal(q('.rb-body').lastElementChild, q('.rb-actions'));
    pick('.rb-option[data-slot="3"] input');
    pick('.rb-ask[data-ask="name"] input');
    assert.equal(q('.rb-submit').disabled, false);
    click(q('.rb-submit'));
    assert.equal(document.querySelectorAll('.rb-pip-used').length, 1);
    assert.match(q('.rb-log').textContent, /I am reporting this\./);
    assert.match(q('.rb-log').textContent, /A name lets you pick/);
    assert.equal(q('.rb-submit').textContent, 'Send message 2 of 2');
    // the reply sits before the rows and the pinned bar, so it is not left below it
    assert.ok(q('.rb-log').compareDocumentPosition(q('.rb-actions')) & window.Node.DOCUMENT_POSITION_FOLLOWING);
    assert.ok(q('.rb-log').compareDocumentPosition(q('.rb-set')) & window.Node.DOCUMENT_POSITION_FOLLOWING);
    pick('.rb-option[data-slot="4"] input');
    pick('.rb-ask[data-ask="role"] input');
    click(q('.rb-submit'));
    assert.equal(q('.rb-body').dataset.stage, 'quiet');
    assert.equal(q('.rb-quiet').textContent, 'The board goes quiet.');
    assert.equal(q('.rb-actions').lastElementChild, q('.rb-see'));
    click(q('.rb-see'));
    assert.equal(q('.rb-body').dataset.stage, 'reveal');
    assert.equal(q('.rb-chip[data-slot="5"] .rb-chip-label').textContent, 'Reported');
    assert.match(q('.rb-report').textContent, /Number 5 reported you/);
    click(q('.rb-next'));
    assert.match(q('.rb-you').textContent, /answered the offer/);
    assert.match(q('.rb-ask-item').textContent, /A link needs one click/);
    assert.deepEqual(writes, []);
    click(q('.rb-finish'));
    assert.deepEqual(writes, [['rb_landed', true]]);
    assert.deepEqual(res(), { finished: true });
});

test('view: finish without landedGlobal writes nothing but finishes', () => {
    const writes = [];
    const { res } = open({ write: (n, v) => writes.push([n, v]) });
    click(q('.rb-send'));
    FW.currentMinigame.model.stage = 'last';
    FW.currentMinigame.render();
    click(q('.rb-finish'));
    assert.deepEqual(writes, []);
    assert.deepEqual(res(), { finished: true });
});

test('view: X part-way gives finished:false and writes nothing', () => {
    const writes = [];
    const { res } = open({ landedGlobal: 'rb_landed', write: (n, v) => writes.push([n, v]) });
    click(q('.rb-send'));
    const x = q('.rb-bar .se-overlay-close');
    assert.ok(x, 'the scene has its own X');
    click(x);
    assert.deepEqual(writes, []);
    assert.deepEqual(res(), { finished: false });
});

test('view: hostile text goes in as text, not markup', () => {
    const r = raw();
    r.offer = '<img src=x onerror="window.__pwn=1">Offer';
    r.rows[2].text = '<b>bold</b>';
    open({ board: r });
    assert.equal(document.querySelectorAll('.rb-root img').length, 0);
    click(q('.rb-send'));
    assert.equal(document.querySelectorAll('.rb-root b').length, 0);
    assert.equal(window.__pwn, undefined);
});

test('view: a config with no usable board shows a note, not a crash', () => {
    open({ board: { offer: 'x' } });
    assert.match(q('.rb-text').textContent, /no usable board/);
});

test('no console errors', () => { assert.deepEqual(errors, []); });

test('last card summary counts come from the board rows, not typed numbers', () => {
    const r = raw();
    r.last.text = '{Quiet} of the {total} numbers did nothing. {Replied} replied, {replied} in all. {quiet} stayed quiet.';
    const m = make(null, r);
    m.send();
    // rows: 1 none, 2 read, 3 reply, 4 reply, 5 none (the reporter), 6 read, 7 none, 8 none -> quiet 5, replied 2, total 8
    assert.deepEqual(m.summaryCounts(), { quiet: 5, replied: 2, total: 8 });
    assert.equal(m.lastLines().find((l) => l.kind === 'text').text, 'Five of the eight numbers did nothing. Two replied, two in all. five stayed quiet.');
    // nobody replied: the sentence says none rather than a stale count
    const none = raw();
    none.rows = none.rows.map((row) => (row.state === 'reply' ? { slot: row.slot, state: 'none' } : row));
    none.last.text = '{Replied} replied.';
    const m2 = make(null, none);
    m2.send();
    assert.equal(m2.summaryText(), 'None replied.');
    // a textNoReply variant replaces the text only when nobody replied
    none.last.text = '{Replied} replied.';
    none.last.textNoReply = 'Nobody replied. {Quiet} stayed quiet.';
    const m3 = make(null, none);
    m3.send();
    assert.equal(m3.summaryText(), 'Nobody replied. Seven stayed quiet.');
    const some = raw();
    some.last.text = '{Replied} replied.';
    some.last.textNoReply = 'Nobody replied.';
    const m4 = make(null, some);
    m4.send();
    assert.equal(m4.summaryText(), 'Two replied.');
    // plain text with no token is unchanged
    assert.equal(make().summaryText(), 'Two of eight wrote back.');
});

test('view: submit button is described by the pick hint', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/minigames/reply-board/reply-board-minigame.js', import.meta.url), 'utf8');
    assert.match(src, /setAttribute\('aria-describedby', 'rb-hint'\)/);
    assert.match(src, /this\.hint\.id = 'rb-hint'/);
    assert.doesNotMatch(src, /card\.scrollIntoView/);
});
