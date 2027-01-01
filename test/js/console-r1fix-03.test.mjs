// R1 fix 3: a repeated empty scan keeps what the rest of the line did. Run: node test/js/console-r1fix-03.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { C, F, G, viewOf, setup } from './support/console-r1fix.mjs';

/** A terminal at the framework prompt where one host has already answered "nothing to scan". */
function known() {
    const view = viewOf('swept_hosts');
    const t = setup(view);
    const offer = t.offers().find(o => o.action === 'scan');
    F.recordResult(t.log, offer, { success: false, reason: 'not_needed' }, view);
    t.draw();
    t.enter('msfconsole -q');
    return { t, addr: G.hostAddress(view, offer.ids.hostId), from: t.lines().length };
}

test('search; nmap <empty host> keeps the search output and its listing', () => {
    const { t, addr, from } = known();
    t.enter(`search; nmap ${addr}`);
    const out = t.lines().slice(from);
    assert.equal(t.calls.length, 0, 'nothing is sent');
    assert.ok(out.some(l => /ignored states/.test(l)), out.join('\n'));
    assert.ok(out.some(l => /Matching Modules|No results from search/.test(l)), out.join('\n'));
    assert.ok(t.r.testState().mode.listing, 'the listing the next use <n> reads');
});

test('set VERBOSE true; nmap <empty host> keeps the set line and the value', () => {
    const { t, addr, from } = known();
    t.enter(`set VERBOSE true; nmap ${addr}`);
    const out = t.lines().slice(from);
    assert.equal(t.calls.length, 0);
    assert.ok(out.includes('VERBOSE => true'), out.join('\n'));
    assert.ok('VERBOSE' in (t.r.testState().mode.extra || {}), JSON.stringify(t.r.testState().mode));
});
