// Oduya's hand-in item lodge_q_trace comes from doing the trace (her Step B), never from her briefcase, which only
// the quest's reward opens. The chain: the player reads her trace post (grantFact sets se_intel_oduya_trace)
// -> the timer lodge_trace_print_t gives the notes and shows the hint. With the briefcase never opened, the hand-in is reachable.
// Run with: node test/js/eh-lodge-oduya-trace-item.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { current, makeValidate, skip } from './validator-quest-items-common.mjs';

const validate = makeValidate('dl53_probe_oduya_trace');

test('lodge_q_trace is defined once, as a timer give_item, and not in the briefcase', () => {
    const defs = current.split('\n').filter((l) => /"id":\s*"lodge_q_trace"/.test(l));
    assert.equal(defs.length, 1, 'one definition of the item');
    assert.match(defs[0], /"give_item"/);
    assert.ok(current.includes('"id": "lodge_trace_print_t"'));
    // the briefcase's contents list no longer carries it
    const start = current.indexOf('"id": "lodge_oduya_briefcase"');
    assert.ok(start > 0);
    const contents = current.slice(current.indexOf('"contents"', start), current.indexOf('"id": "lodge_item_54"', start) + 40);
    assert.ok(!contents.includes('lodge_q_trace'), 'the item is not in the briefcase');
});

test('the player read -> global -> timer (item and hint) chain is wired, with no serve-time mapping', () => {
    // the one timer starts on the player's own read of her trace post (grantFact sets se_intel_oduya_trace)
    assert.match(current, /"id": "lodge_trace_print_t", "startOnGlobal": "se_intel_oduya_trace"/);
    // the hint rides in the same timer, and the old second timer, global and mapping are gone
    const timer = current.slice(current.indexOf('"id": "lodge_trace_print_t"'));
    assert.match(timer.slice(0, timer.indexOf('<% if cp_fed %>')), /"type": "hint"[^\n]*You print the trace\./);
    assert.ok(!current.includes('lodge_trace_print_say_t'), 'no second timer');
    assert.ok(!current.includes('lodge_trace_printed'), 'no serve-time global');
    assert.ok(!/"setGlobal": \{ "lodge_trace/.test(current), 'no mapping sets a trace global');
    // the briefcase notes no longer share the printout name
    assert.ok(!current.includes('"name": "Trace printout"'));
    assert.ok(current.includes('"name": "Relay trace notes"'));
    // the post the mapping waits for exists on her feed and carries the quest's feed fact
    assert.match(current, /"id": "lodge_feed_oduya_trace", "text": "[^"]*", "fact": "oduya_trace"/);
});

test('the quest item is obtainable without the briefcase (no DL53), and only through the timer', { skip }, () => {
    assert.deepEqual(validate(current), []);
    // take the timer's item away: nothing else provides lodge_q_trace, so DL53 fires for the Oduya quest
    const without = current.replace(/("id": "lodge_trace_print_t"[^\n]*\n[^\n]*)"id": "lodge_q_trace"/, '$1"id": "lodge_q_nowhere"');
    assert.notEqual(without, current);
    const hits = validate(without);
    assert.ok(hits.some((h) => h.includes('lodge_q_trace')), 'DL53 names lodge_q_trace when the timer gives something else');
});
