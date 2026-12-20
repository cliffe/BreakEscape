// m07: Agent HaX's server-hall RFID text goes out once (#299, PX t13). The ops-floor twin (sheet
// already read) sets rfid_pin_text_sent, and the renewal_signoff_read-change row reads it, so a tap
// on the sheet, which re-emits the change event with the value already true, cannot send it again.
// Run with: node test/js/m07-rfid-twin-latch.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ERB = readFileSync(join(root, 'scenarios/m07_architects_gambit/scenario.json.erb'), 'utf8');
const TEXT = 'Server hall door, far side of this floor, wants a server-zone badge. Hollis has one, or his badge station prints them. RFID guide?';

// The text of the mapping row holding `at`: from its opening brace to the next row or the end of the list.
function rowAt(at) {
    const start = ERB.lastIndexOf('\n            {', at);
    const ends = [ERB.indexOf('\n            {', at), ERB.indexOf('\n          ]', at)].filter((i) => i > 0);
    return ERB.slice(start, Math.min(...ends));
}
function rowsWith(s) {
    const out = [];
    for (let i = ERB.indexOf(s); i >= 0; i = ERB.indexOf(s, i + 1)) out.push(rowAt(i));
    return out;
}
const cond = (r) => r.match(/"condition": "([^"]*)"/)[1];
const toyGlobals = (vars) => (c) => c.split('&&').every((t) => {
    t = t.trim();
    const neg = t.startsWith('!');
    const m = t.match(/^!?globalVars\.(\w+)(?: === (true|false))?$/);
    if (!m) throw new Error(`unexpected term: ${t}`);
    const v = vars[m[1]];
    return neg ? !v : (m[2] ? v === (m[2] === 'true') : !!v);
});

const rows = rowsWith(`"message": "${TEXT}"`);
const twin = rows.find((r) => /"eventPattern": "room_entered:operations_floor"/.test(r));
const reread = rows.find((r) => /"eventPattern": "global_variable_changed:renewal_signoff_read"/.test(r));

test('the no-PIN RFID text has exactly two senders: the ops-floor twin and the sheet-read row', () => {
    assert.equal(rows.length, 2);
    assert.ok(twin, 'ops-floor twin row');
    assert.ok(reread, 'renewal_signoff_read-change row');
});

test('the twin sets rfid_pin_text_sent and the sheet-read row is blocked by it', () => {
    const sets = JSON.parse(twin.match(/"setGlobal": (\{[^}]*\})/)[1]);
    assert.equal(sets.rfid_pin_text_sent, true, 'twin must latch rfid_pin_text_sent');
    assert.equal(sets.rfid_guide_offered, true);
    assert.match(cond(reread), /!globalVars\.rfid_pin_text_sent/);
});

test('sheet read before entry, then a tap re-emits the change: one text, not two', () => {
    const g = { renewal_signoff_read: true, badge_obtained: false, rfid_guide_offered: false, rfid_pin_text_sent: false };
    const holds = toyGlobals(g);
    let sent = 0;
    // Ops floor entered: the twin fires and applies its setGlobal at fire.
    assert.ok(holds(cond(twin)));
    Object.assign(g, JSON.parse(twin.match(/"setGlobal": (\{[^}]*\})/)[1]));
    sent++;
    // Tap on the sheet: global_variable_changed:renewal_signoff_read with value true again.
    const c = cond(reread).replace(/^value === true && /, '');
    if (holds(c)) sent++;
    assert.equal(sent, 1);
});
