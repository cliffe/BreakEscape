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
    assert.deepEqual(G.gateOf(['needs:m'], ctx), { reason: 'Not yet. Find what this needs first.', inline: true });
    assert.equal(G.gateOf(['needs:m'], G.gateContextFor('s1', win({ globals: { m: true } }))), null);
    assert.equal(G.gateContextFor('s1', {}), null);
});

test('needs_reason picks a strings key; an unknown key falls back to needsClue', () => {
    const ctx = G.gateContextFor('x', win());
    assert.deepEqual(G.gateOf(['needs:m', 'needs_reason:askClosed'], ctx), { reason: 'The case is closed.', inline: true });
    assert.deepEqual(G.gateOf(['needs:m', 'needs_reason:nope'], ctx), { reason: 'Not yet. Find what this needs first.', inline: true });
});

test("needs_reason: a mission's own needs_ string reaches the greyed reply, as plain text, capped (review B M3)", () => {
    const long = 'Ask Eve about the club once you have seen its post. '.repeat(6);
    const ctx = G.gateContextFor('x', win({ strings: { needs_club: '  See <b>the club</b>\n post first.  ', needs_long: long, other_key: 'ignored' } }));
    // plain text: kept as written (the view sets textContent), white space folded
    assert.deepEqual(G.gateOf(['needs:m', 'needs_reason:needs_club'], ctx), { reason: 'See <b>the club</b> post first.', inline: true });
    const cut = G.gateOf(['needs:m', 'needs_reason:needs_long'], ctx).reason;
    assert.ok(cut.length <= 120, `capped: ${cut.length}`);
    assert.ok(cut.endsWith('…'));
    // a key that does not start with needs_ is still dropped, so it falls back
    assert.deepEqual(G.gateOf(['needs:m', 'needs_reason:other_key'], ctx), { reason: 'Not yet. Find what this needs first.', inline: true });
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

test('a #needs: gate is inline, with the default reason or its own key, and the button carries it', () => {
    const ctx = G.gateContextFor('x', win({ strings: { needs_club: 'See the club post first.' } }));
    for (const [tags, reason] of [[['needs:m'], 'Not yet. Find what this needs first.'], [['needs:m', 'needs_reason:needs_club'], 'See the club post first.']]) {
        const gate = G.gateOf(tags, ctx);
        assert.deepEqual(gate, { reason, inline: true });
        const b = document.createElement('button');
        G.applyGate(b, gate);
        assert.equal(b.dataset.reason, reason);
        assert.equal(b.getAttribute('aria-description'), reason);
    }
});

test('a locked Ask about carries its reason on the button before any tap; a later gate clears it', () => {
    const b = { dataset: {}, hidden: false, setAttribute() {}, removeAttribute() {} };
    G.applyGate(b, { reason: 'Find out something first.', inline: true });
    assert.equal(b.dataset.reason, 'Find out something first.');
    G.applyGate(b, { askAbout: true });
    assert.equal(b.dataset.reason, undefined);
    G.applyGate(b, { reason: 'Needs a clue.' });
    assert.equal(b.dataset.reason, undefined, 'a gate not marked inline draws nothing on the button');
});

// ---- only talk held about the person: the greyed line says so ----------------------------------------------
const HEARD = 'You\'ve only heard talk about Ann Marsh. Find something yourself first.';
const NOTHING = 'Find out something about Ann Marsh first.';
const talkWin = ({ heard = [], facts = {}, held = [], casebook = 'book', opener = false } = {}) => {
    const w = win({ topicClues: { openers: { s1: opener }, asked: [] }, globals: Object.fromEntries(held.map((f) => [`se_intel_${f}`, true])) });
    Object.assign(w.gameScenario.social, { intelFacts: facts });
    w.gameScenario.social.deduction.casebook = casebook;
    w.deductionRuntime = { case: { heard }, topicClues: () => w.gameScenario.social.deduction.topicClues };
    return w;
};
const lineOf = (w) => {
    const ctx = G.gateContextFor('s1', w);
    const gate = G.gateOf(['ask_about'], ctx);
    assert.equal(G.refusalText('no_opener', ctx), gate.reason, 'the button and the refusal say the same');
    return gate.reason;
};
const found = { deduction: { suspect: 's1' }, origin: { how: 'room' } };
const told = { deduction: { suspect: 's1' }, origin: { how: 'talk', from: 's2' } };
const dealt = { hearsay: { suspect: 's1', source: 's2' } };
const word = (extra = {}) => ({ n: 1, about: 's1', from: 's2', how: 'heard', ...extra });

test('nothing known, hearsay only, hearsay plus found, found only', () => {
    assert.equal(lineOf(talkWin()), NOTHING);
    assert.equal(lineOf(talkWin({ heard: [word()] })), HEARD);
    assert.equal(lineOf(talkWin({ facts: { a: dealt }, held: ['a'] })), HEARD);
    assert.equal(lineOf(talkWin({ facts: { a: told }, held: ['a'] })), HEARD, 'a clue only told counts as talk in the book');
    assert.equal(lineOf(talkWin({ heard: [word()], facts: { a: found }, held: ['a'] })), NOTHING);
    assert.equal(lineOf(talkWin({ facts: { a: found }, held: ['a'] })), NOTHING);
});

test('talk about someone else, a fact not held, their own request, and a cell the icon board shows as found', () => {
    assert.equal(lineOf(talkWin({ heard: [word({ about: 's2' })] })), NOTHING);
    assert.equal(lineOf(talkWin({ facts: { a: dealt } })), NOTHING);
    assert.equal(lineOf(talkWin({ heard: [word({ from: 's1', how: 'request' })] })), NOTHING);
    assert.equal(lineOf(talkWin({ facts: { a: told }, held: ['a'], casebook: 'icons' })), NOTHING);
});

test('hearsay arriving changes the line at the next render, and never opens the talk', () => {
    const w = talkWin();
    assert.equal(lineOf(w), NOTHING);
    w.deductionRuntime.case.heard.push(word());
    assert.equal(lineOf(w), HEARD);
    assert.equal(G.gateOf(['ask_about'], G.gateContextFor('s1', w)).askAbout, undefined);
});

test('with no name the id stands in, with no speaker "them"; a mission can word the line itself', () => {
    const w = talkWin({ heard: [word()] });
    w.gameScenario.social.people = [];
    assert.match(G.gateOf(['ask_about'], G.gateContextFor('s1', w)).reason, /about s1\. Find/);
    assert.equal(G.refusalText('no_opener', null), 'Find out something about them first.');
    w.gameScenario.social.deduction.strings = { askHeardOnly: 'Only gossip on <name> so far.' };
    assert.equal(G.gateOf(['ask_about'], G.gateContextFor('s1', w)).reason, 'Only gossip on s1 so far.');
});

test('the copied "only told" rule agrees with the casebook\'s', async () => {
    const { factTold } = await import(pathToFileURL(join(js, 'minigames/intel-board/casebook-entries.js')).href);
    const routes = (...r) => ({ deduction: { suspect: 's1', routes: r } });
    const cases = [found, told, { deduction: {}, origin: { how: 'mail' } }, { deduction: {}, origin: { how: 'heard' } },
        routes(), routes({ via: 'npc', id: 's2' }), routes({ via: 'mail' }, { via: 'npc', id: 's2' }), routes({ via: 'npc' }, { via: 'room' })];
    for (const fact of cases) assert.equal(G.onlyTold(fact), !!factTold(fact), JSON.stringify(fact));
});
