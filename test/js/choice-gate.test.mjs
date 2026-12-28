// Choice gate (topic clues, plan B 5.3): `#ask_about` and `#needs:<global>` tags give a choice no gate,
// the Ask about menu, a greyed reason or hidden. No topicClues config: `#ask_about` has no gate.
// Run with: node test/js/choice-gate.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const G = await import(pathToFileURL(join(js, 'minigames/helpers/choice-gate.js')).href);

function win({ topicClues, globals = {}, strings, people, contacts } = {}) {
    const deduction = { suspects: ['s1', 's2', 's3'] };
    if (topicClues !== undefined) deduction.topicClues = topicClues;
    if (strings) deduction.strings = strings;
    if (contacts) deduction.topicClues = { ...(deduction.topicClues || {}), contacts };
    return {
        gameScenario: { social: { deduction, people: people || [{ id: 's1', name: 'Ann', forms: { full: 'Ann Marsh' } }, { id: 's2', name: 'Bo' }] } },
        gameState: { globalVariables: globals }
    };
}
const allKeys = (speaker) => ['s1', 's2', 's3'].flatMap((a) => G.ASK_TOPICS.map((t) => G.askKeyOf(speaker, a, t)));

test('tag parsing', () => {
    assert.equal(G.hasAskAbout(['kind:ask', 'ask_about']), true);
    assert.equal(G.hasAskAbout([' ASK_ABOUT ']), true);
    assert.equal(G.hasAskAbout(['kind:ask']), false);
    assert.equal(G.hasAskAbout(undefined), false);
    assert.deepEqual(G.needsOf(['kind:show', 'needs:tc_mark_s1']), { global: 'tc_mark_s1', reasonKey: null });
    assert.deepEqual(G.needsOf(['needs:x', 'needs_reason:askClosed']), { global: 'x', reasonKey: 'askClosed' });
    assert.equal(G.needsOf(['needs:']), null);
    assert.equal(G.choicesNeedGate([{ tags: ['kind:ask'] }, { tags: [] }]), false);
    assert.equal(G.choicesNeedGate([{ tags: ['kind:ask'] }, { tags: ['needs:a'] }]), true);
});

test('no topicClues: ask_about has no gate, needs still gates', () => {
    const ctx = G.gateContextFor('s1', win());
    assert.equal(ctx.speaker, null);
    assert.equal(ctx.view, null);
    assert.equal(G.gateOf(['ask_about'], ctx), null);
    assert.equal(G.gateOf(['kind:help'], ctx), null);
    assert.deepEqual(G.gateOf(['needs:m'], ctx), { reason: 'Not yet. Find what this needs first.' });
    assert.equal(G.gateOf(['needs:m'], G.gateContextFor('s1', win({ globals: { m: true } }))), null);
    assert.equal(G.gateContextFor('s1', {}), null);
});

test('needs_reason picks a strings key; an unknown key falls back to needsClue', () => {
    const ctx = G.gateContextFor('x', win());
    assert.deepEqual(G.gateOf(['needs:m', 'needs_reason:askClosed'], ctx), { reason: 'The case is closed.' });
    assert.deepEqual(G.gateOf(['needs:m', 'needs_reason:nope'], ctx), { reason: 'Not yet. Find what this needs first.' });
});

test("needs_reason: a mission's own needs_ string reaches the greyed reply, as plain text, capped (review B M3)", () => {
    const long = 'Ask Eve about the club once you have seen its post. '.repeat(6);
    const ctx = G.gateContextFor('x', win({ strings: { needs_club: '  See <b>the club</b>\n post first.  ', needs_long: long, other_key: 'ignored' } }));
    // plain text: kept as written (the view sets textContent), white space folded
    assert.deepEqual(G.gateOf(['needs:m', 'needs_reason:needs_club'], ctx), { reason: 'See <b>the club</b> post first.' });
    const cut = G.gateOf(['needs:m', 'needs_reason:needs_long'], ctx).reason;
    assert.ok(cut.length <= 120, `capped: ${cut.length}`);
    assert.ok(cut.endsWith('…'));
    // a key that does not start with needs_ is still dropped, so it falls back
    assert.deepEqual(G.gateOf(['needs:m', 'needs_reason:other_key'], ctx), { reason: 'Not yet. Find what this needs first.' });
    // the nudge goes in as text, never markup
    const b = document.createElement('div');
    G.showNudge(b, G.gateOf(['needs:m', 'needs_reason:needs_club'], ctx).reason);
    assert.equal(b.querySelector('b'), null);
});

test('ask_about: no opener greys, opener opens the menu', () => {
    const shut = G.gateContextFor('s1', win({ topicClues: { openers: { s1: false }, asked: [] } }));
    assert.deepEqual(G.gateOf(['ask_about'], shut), { reason: 'Find out something about Ann Marsh first.', inline: true });
    const open = G.gateContextFor('s1', win({ topicClues: { openers: { s1: true }, asked: [] } }));
    assert.deepEqual(G.gateOf(['kind:ask', 'ask_about'], open), { askAbout: true });
});

test('ask_about: cap greys with the full name; mission override applies', () => {
    const tc = { openers: { s1: true }, asked: [], askCap: 2, askCount: { s1: 2 } };
    assert.deepEqual(G.gateOf(['ask_about'], G.gateContextFor('s1', win({ topicClues: tc }))), { reason: 'Ann Marsh has nothing more to tell you.', inline: true });
    const over = G.gateContextFor('s1', win({ topicClues: tc, strings: { askCap: '<name> is done.' } }));
    assert.deepEqual(G.gateOf(['ask_about'], over), { reason: 'Ann Marsh is done.', inline: true });
    assert.deepEqual(G.gateOf(['ask_about'], G.gateContextFor('s1', win({ topicClues: { ...tc, askCount: { s1: 1 } } }))), { askAbout: true });
});

test('ask_about: hidden once nothing is left, local asks count', () => {
    G.localAsked.clear();
    const done = G.gateContextFor('s1', win({ topicClues: { openers: { s1: true }, asked: allKeys('s1') } }));
    assert.deepEqual(G.gateOf(['ask_about'], done), { hidden: true });
    // hidden wins over no opener
    const doneShut = G.gateContextFor('s1', win({ topicClues: { openers: { s1: false }, asked: allKeys('s1') } }));
    assert.deepEqual(G.gateOf(['ask_about'], doneShut), { hidden: true });
    const keys = allKeys('s1');
    const last = keys.pop();
    const almost = () => G.gateContextFor('s1', win({ topicClues: { openers: { s1: true }, asked: keys } }));
    assert.deepEqual(G.gateOf(['ask_about'], almost()), { askAbout: true });
    G.localAsked.add(last);
    assert.deepEqual(G.gateOf(['ask_about'], almost()), { hidden: true });
    G.localAsked.clear();
    // a topic with no tiles is not offered
    const noBel = G.gateContextFor('s1', win({ topicClues: { tiles: { location: 1, interests: 2, belongings: 0 }, openers: { s1: true },
        asked: allKeys('s1').filter((k) => !k.endsWith('/belongings')) } }));
    assert.deepEqual(G.gateOf(['ask_about'], noBel), { hidden: true });
});

test('speaker: a suspect, a contact phone NPC, or none', () => {
    const w = win({ topicClues: { openers: { s2: true }, asked: [] }, contacts: { s2: { phone: 'bo_phone' } } });
    assert.equal(G.gateContextFor('s2', w).speaker, 's2');
    assert.equal(G.gateContextFor('bo_phone', w).speaker, 's2');
    assert.equal(G.gateContextFor('clerk', w).speaker, null);
    assert.equal(G.gateOf(['ask_about'], G.gateContextFor('clerk', w)), null);
    assert.deepEqual(G.gateContextFor('s2', w).names, { s1: 'Ann Marsh', s2: 'Bo', s3: 's3' });
});

test('the runtime view wins over the bootstrap view', () => {
    const w = win({ topicClues: { openers: { s1: false }, asked: [] } });
    w.deductionRuntime = { topicClues: () => ({ openers: { s1: true }, asked: [] }) };
    assert.deepEqual(G.gateOf(['ask_about'], G.gateContextFor('s1', w)), { askAbout: true });
});

test('refusal texts', () => {
    const ctx = G.gateContextFor('s1', win({ topicClues: { openers: {}, asked: [] } }));
    assert.equal(G.refusalText('out_of_reach', ctx), 'Go and find them first.');
    assert.equal(G.refusalText('talk_closed', ctx), "They won't talk to you now.");
    assert.equal(G.refusalText('closed', ctx), 'The case is closed.');
    assert.equal(G.refusalText('cap_reached', ctx), 'Ann Marsh has nothing more to tell you.');
    assert.equal(G.refusalText('no_opener', ctx), 'Find out something about Ann Marsh first.');
    // a failed call or a busy server: a short line, never silence (review B M2)
    assert.equal(G.refusalText('request', ctx), 'No answer. Try again in a moment.');
    assert.equal(G.refusalText('busy', ctx), 'No answer. Try again in a moment.');
    assert.equal(G.refusalText('not_dealt', ctx), "The case isn't ready.");
    assert.equal(G.refusalText('made_up', ctx), '');
    // no speaker (the break-in picker): no stray placeholder
    assert.equal(G.refusalText('no_opener', {}), 'Find out something about them first.');
});

test('applyGate and showNudge', () => {
    const b = document.createElement('button');
    b.textContent = 'Ask about...';
    G.applyGate(b, { reason: 'Why' });
    assert.equal(b.getAttribute('aria-disabled'), 'true');
    assert.equal(b.dataset.greyed, 'true');
    assert.equal(b.getAttribute('aria-description'), 'Why');
    assert.equal(b.textContent, 'Ask about...');
    assert.equal(b.disabled, false);
    G.applyGate(b, { hidden: true });
    assert.equal(b.hidden, true);
    assert.equal(b.dataset.greyed, undefined);
    G.applyGate(b, null);
    assert.equal(b.hidden, false);
    assert.equal(b.hasAttribute('aria-disabled'), false);
    const box = document.createElement('div');
    G.showNudge(box, 'one');
    G.showNudge(box, 'two');
    assert.equal(box.querySelectorAll('p.choice-nudge').length, 1);
    assert.equal(box.querySelector('p.choice-nudge').textContent, 'two');
    G.showNudge(box, '');
    assert.equal(box.querySelectorAll('p.choice-nudge').length, 0);
});

test('a locked Ask about carries its reason on the button before any tap; a later gate clears it', () => {
    const b = { dataset: {}, hidden: false, setAttribute() {}, removeAttribute() {} };
    G.applyGate(b, { reason: 'Find out something first.', inline: true });
    assert.equal(b.dataset.reason, 'Find out something first.');
    G.applyGate(b, { askAbout: true });
    assert.equal(b.dataset.reason, undefined);
    G.applyGate(b, { reason: 'Needs a clue.' });
    assert.equal(b.dataset.reason, undefined, 'a needs gate keeps its tap-for-reason line');
});
