// m10 Ghost's second call (ghost_hold) must stay callable until answered. The ring is not forced: a player who
// answers and hangs up (End call) before the menu leaves no Missed call and no Call back, and no mapping rings
// again until a reload. The Ghost NPC's `call` entry gives the thread a Call button while the stair call is owed.
// Run with: node --test test/js/m10-ghost-hold-callable.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliseCall, pickButtonCall } from '../../public/break_escape/js/minigames/phone-chat/phone-ring-config.js';

const here = dirname(fileURLToPath(import.meta.url));
const erb = readFileSync(join(here, '../../scenarios/m10_full_disclosure/scenario.json.erb'), 'utf8');
const block = erb.slice(erb.indexOf('"id": "ghost_phone"'), erb.indexOf('"eventMappings"', erb.indexOf('"id": "ghost_phone"')));
const m = block.match(/^\s*"call":\s*(\{.*\}),\s*$/m);

// the condition grammar of call.when: globalVars terms joined by && (a leading ! negates)
const holds = (g) => (when) => when.split('&&').map((t) => t.trim()).every((t) => {
    const neg = t.startsWith('!');
    const hit = t.match(/globalVars\.(\w+)(?:\s*===\s*true)?$/);
    assert.ok(hit, `unsupported term ${t}`);
    return neg ? !g[hit[1]] : !!g[hit[1]];
});

const owed = { flag3_submitted: true, m02_ghost_deal_refused: true, ghost_call_done: true };

test('the Ghost NPC has a call entry for ghost_hold', () => {
    assert.ok(m, 'no "call" entry on ghost_phone');
    const entries = normaliseCall(JSON.parse(m[1]));
    assert.equal(entries.length, 1);
    assert.equal(entries[0].knot, 'ghost_hold');
    assert.equal(entries[0].unavailable, 'hidden');
});

test('the Call button dials ghost_hold while the stair call is owed, and not after', () => {
    const entries = normaliseCall(JSON.parse(m[1]));
    assert.equal(pickButtonCall(entries, holds(owed), null)?.entry.knot, 'ghost_hold');
    assert.equal(pickButtonCall(entries, holds({ ...owed, ghost_second_done: true }), null), null, 'answered');
    assert.equal(pickButtonCall(entries, holds({ ...owed, gallery_open: true }), null), null, 'stair open');
    assert.equal(pickButtonCall(entries, holds({ ...owed, hax_jammed: true }), null), null, 'HaX jammed');
    assert.equal(pickButtonCall(entries, holds({ ...owed, m02_ghost_deal_refused: false }), null), null, 'not refused');
    assert.equal(pickButtonCall(entries, holds({ ...owed, flag3_submitted: false }), null), null, 'flag 3 not in');
    assert.equal(pickButtonCall(entries, holds({ ...owed, ghost_call_done: false }), null), null, 'first call not done');
});
