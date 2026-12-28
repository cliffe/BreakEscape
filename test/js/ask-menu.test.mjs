// Topic clues' Ask about menu (ENGINE_PLAN_B.md 5.2): the pure levels and the state machine in
// minigames/helpers/ask-menu.js. Who lists suspects in order with a topic left (the speaker as "Yourself"),
// then Back; Topic lists that person's unasked questions, then Back; asked keys drop out; everyone is listed.
// Run with: node test/js/ask-menu.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOPICS, askKey, topicsLeft, askLeft, askWho, askTopics, questionFor, AskMenu } from '../../public/break_escape/js/minigames/helpers/ask-menu.js';

const suspects = ['s1', 's2', 's3', 's4', 's5'];
const names = { s1: 'Ada', s2: 'Ben', s3: 'Cora', s4: 'Dev', s5: 'Eli' };
const allKeys = (speaker, about) => TOPICS.map((t) => askKey(speaker, about, t));

test('keys and topics left', () => {
    assert.equal(askKey('s1', 's2', 'location'), 's1/s2/location');
    assert.deepEqual(topicsLeft({ speaker: 's1', about: 's2', asked: ['s1/s2/interests'] }), ['location', 'belongings']);
    assert.deepEqual(topicsLeft({ speaker: 's1', about: 's2', asked: new Set(allKeys('s1', 's2')) }), []);
    // another speaker's questions do not count
    assert.deepEqual(topicsLeft({ speaker: 's3', about: 's2', asked: allKeys('s1', 's2') }), TOPICS.slice());
});

test('Who: suspects in order, Yourself for the speaker, Back last with its own arrow, everyone listed', () => {
    const items = askWho({ speaker: 's2', suspects, names, asked: [] });
    assert.deepEqual(items.map((i) => i.text), ['Ada', 'Yourself', 'Cora', 'Dev', 'Eli', 'Back']);
    // Back steps up a level; it is not Leave, so it carries its own tag, never kind:leave (review B m1)
    assert.deepEqual(items[5].tags, ['kind:back']);
    assert.deepEqual(items[0].tags, ['kind:ask']);
    assert.equal(items[1].ask.about, 's2');
    // six suspects: all six and Back (the chat's list scrolls; review B m3)
    const six = askWho({ speaker: 's1', suspects: [...suspects, 's6'], names, asked: [] });
    assert.equal(six.length, 7);
    assert.equal(six[5].text, 's6');
    assert.equal(six[6].text, 'Back');
});

test('Who: a person with nothing left drops out', () => {
    const items = askWho({ speaker: 's1', suspects, names, asked: [...allKeys('s1', 's3'), 's1/s4/location'] });
    assert.deepEqual(items.map((i) => i.text), ['Yourself', 'Ben', 'Dev', 'Eli', 'Back']);
});

test('Topic: questions with the scenario wording, self form for the speaker, defaults otherwise', () => {
    const questions = { location: { other: 'Where was {name} when the bell rang?', self: 'Where were you when the bell rang?' } };
    const other = askTopics({ speaker: 's1', about: 's2', names, asked: ['s1/s2/interests'], questions });
    assert.deepEqual(other.map((i) => i.text), ['Where was Ben when the bell rang?', 'What does Ben carry?', 'Back']);
    assert.deepEqual(other.map((i) => i.ask.topic), ['location', 'belongings', undefined]);
    const self = askTopics({ speaker: 's1', about: 's1', names, asked: [], questions });
    assert.deepEqual(self.map((i) => i.text), ['Where were you when the bell rang?', 'What are you into?', 'What do you carry?', 'Back']);
    assert.equal(questionFor({ speaker: 's1', about: 's9', topic: 'interests', names }), 'What is s9 into?');
});

test('a topic dealt no tile is never offered', () => {
    const tiles = { location: 1, interests: 0, belongings: 2 };
    assert.deepEqual(topicsLeft({ speaker: 's1', about: 's2', asked: [], tiles }), ['location', 'belongings']);
    const items = askTopics({ speaker: 's1', about: 's2', names, asked: ['s1/s2/location', 's1/s2/belongings'], tiles });
    assert.deepEqual(items.map((i) => i.text), ['Back']);
    assert.deepEqual(askWho({ speaker: 's1', suspects: ['s2'], names, asked: ['s1/s2/location', 's1/s2/belongings'], tiles }).map((i) => i.text), ['Back']);
});

test('a topic the player has for certain (known) is never offered', () => {
    const known = ['s2/interests'];
    assert.deepEqual(topicsLeft({ speaker: 's1', about: 's2', asked: [], known }), ['location', 'belongings']);
    assert.deepEqual(topicsLeft({ speaker: 's1', about: 's3', asked: [], known }), TOPICS.slice());
    const all = suspects.flatMap((s) => TOPICS.map((t) => `${s}/${t}`));
    assert.equal(askLeft({ speaker: 's1', suspects, asked: [], known: all }), false);
    assert.ok(!askWho({ speaker: 's1', suspects, names, asked: [], known: TOPICS.map((t) => `s2/${t}`) }).some((i) => i.ask.about === 's2'));
    const menu = new AskMenu({ speaker: 's1', ctx: { suspects, names, known } });
    menu.open(); menu.choose(1);
    assert.equal(menu.items().length, 3, 'two topics and Back');
});

test('askLeft', () => {
    assert.equal(askLeft({ speaker: 's1', suspects: ['s1'], asked: [] }), true);
    assert.equal(askLeft({ speaker: 's1', suspects: ['s1'], asked: allKeys('s1', 's1') }), false);
});

test('state machine: hub -> Who -> Topic -> ask -> back to that person, then Who, then hub', () => {
    const asked = new Set();
    const m = new AskMenu({ speaker: 's1', ctx: () => ({ suspects: ['s1', 's2'], names, asked }) });
    assert.equal(m.isOpen, false);
    assert.deepEqual(m.open().map((i) => i.text), ['Yourself', 'Ben', 'Back']);
    assert.deepEqual(m.choose(1), { type: 'level' });
    assert.equal(m.items().length, 4);
    const pick = m.choose(0);
    assert.deepEqual(pick, { type: 'ask', speaker: 's1', about: 's2', topic: 'location', question: 'Where was Ben last night?' });
    asked.add(askKey('s1', 's2', 'location'));
    assert.deepEqual(m.afterAnswer('s2'), { type: 'level' });
    assert.deepEqual(m.items().map((i) => i.text), ['What is Ben into?', 'What does Ben carry?', 'Back']);
    // Back at Topic goes to Who; Back at Who closes
    assert.deepEqual(m.choose(2), { type: 'level' });
    assert.equal(m.level.kind, 'who');
    assert.deepEqual(m.choose(2), { type: 'hub' });
    assert.equal(m.isOpen, false);
    // finish Ben: the answer to the last of his goes to Who
    m.open(); m.choose(1);
    asked.add(askKey('s1', 's2', 'interests')); asked.add(askKey('s1', 's2', 'belongings'));
    assert.deepEqual(m.afterAnswer('s2'), { type: 'level' });
    assert.deepEqual(m.items().map((i) => i.text), ['Yourself', 'Back']);
    // finish Yourself: the last answer closes the menu
    for (const k of allKeys('s1', 's1')) asked.add(k);
    assert.deepEqual(m.afterAnswer('s1'), { type: 'hub' });
    assert.deepEqual(m.open(), []);
    assert.equal(m.isOpen, false);
});

test('state machine: a stale index names nothing; the cap closes the menu', () => {
    let capReached = false;
    const m = new AskMenu({ speaker: 's1', ctx: () => ({ suspects, names, asked: [], capReached }) });
    m.open();
    assert.deepEqual(m.choose(9), { type: 'none' });
    m.choose(0);
    capReached = true;
    assert.deepEqual(m.afterAnswer('s1'), { type: 'hub' });
    assert.deepEqual(m.open(), []);
});
