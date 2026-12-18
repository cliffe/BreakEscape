// Oduya's hand-in item lodge_q_trace comes from doing the trace (her Step B), never from her briefcase, which only
// the quest's reward opens. The chain: the trace post is served -> her last eventMapping sets lodge_trace_printed
// -> the timer lodge_trace_print_t gives the printout. With the briefcase never opened, the hand-in is reachable.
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

test('the trace post serves -> global -> timer -> item chain is wired', () => {
    assert.match(current, /"eventPattern": "npc_posted:ded_l_oduya",\s*"condition": "data\.postId === 'lodge_feed_oduya_trace'"[^}]*"setGlobal": \{ "lodge_trace_printed": true \}/);
    assert.match(current, /"id": "lodge_trace_print_t", "startOnGlobal": "lodge_trace_printed"/);
    assert.match(current, /"lodge_trace_printed": false,/);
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
