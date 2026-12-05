// P10-CB: fact-form timeline entries ({ id, fact }) compile to a global-driven entry.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compileTimelineDefinition, timelineDefinitions } from '../../public/break_escape/js/minigames/command-board/command-board-timeline.js';

const draw = (def) => (typeof def.text === 'function' ? def.text({}) : def.text);

test('fact form shows nothing until the global and entry exist, then the timeline text', () => {
    const def = compileTimelineDefinition({ id: 't1', fact: 'pierce_role' });
    assert.deepEqual(def.watch, ['se_intel_pierce_role']);
    globalThis.window = { gameScenario: { social: { intelFacts: {} } } };
    assert.equal(def.when({}), false);
    assert.equal(draw(def), '');
    window.gameScenario.social.intelFacts.pierce_role = { text: 'plain', timeline: 'Pierce is the keyholder' };
    assert.equal(def.when({}), false);
    assert.equal(def.when({ se_intel_pierce_role: true }), true);
    assert.equal(draw(def), 'Pierce is the keyholder');
    delete window.gameScenario.social.intelFacts.pierce_role.timeline;
    assert.equal(draw(def), 'plain');
    delete globalThis.window;
});

test('fact form with no window yields empty text', () => {
    assert.equal(draw(compileTimelineDefinition({ id: 't', fact: 'x' })), '');
});

test('text form compiles as before and built-ins are untouched', () => {
    const def = compileTimelineDefinition({ id: 'a', condition: 'globalVars.a === true', text: 'Hello', type: 'security' });
    assert.equal(def.text, 'Hello');
    assert.equal(def.type, 'security');
    assert.deepEqual(def.watch, ['a']);
    assert.equal(def.when({ a: true }), true);
    assert.equal(compileTimelineDefinition({ id: 'z' }), null);
    assert.equal(compileTimelineDefinition({ id: 'z', fact: 5 }), null);
    const builtin = timelineDefinitions({});
    assert.ok(builtin.length > 0);
    assert.equal(timelineDefinitions({ timeline: [{ id: 'q', fact: 'f' }] })[0].watch[0], 'se_intel_f');
});
