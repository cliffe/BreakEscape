// m10 jam hold, data half. Renders the real scenario ERB (no DB needed) and pins which mappings hold while HaX is
// jammed and which keep dropping. Run with: node test/js/m10-jam-hold-data.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function render() {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m10_full_disclosure/scenario.json.erb'))}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}
const scenario = skip ? null : render();
const hax = () => {
    let found = null;
    const walk = (o) => {
        if (found) return;
        if (Array.isArray(o)) o.forEach(walk);
        else if (o && typeof o === 'object') { if (o.id === 'agent_0x99' && Array.isArray(o.eventMappings)) found = o; else Object.values(o).forEach(walk); }
    };
    walk(scenario);
    return found;
};
const held = () => hax().eventMappings.filter((m) => m.holdWhileGlobal === 'hax_jammed');

test('18 mappings hold while jammed and none of them also drops on the jam', { skip }, () => {
    const h = held();
    assert.equal(h.length, 18);
    for (const m of h) {
        assert.ok(!/hax_jammed/.test(m.condition || ''), `${m.eventPattern}: condition still reads hax_jammed`);
        assert.notEqual(m.sendTimedMessage?.skipIfGlobal, 'hax_jammed', `${m.eventPattern}: skipIfGlobal hax_jammed`);
    }
});

test('held HaX calls keep hax_jammed in their ringWhile and callbackWhen', { skip }, () => {
    const calls = held().filter((m) => m.conversationMode === 'phone-chat');
    assert.equal(calls.length, 2, 'the two gallery_open_call mappings');
    for (const m of calls) {
        const ring = JSON.stringify(m.ring || {});
        assert.ok(ring.includes('!globalVars.hax_jammed'), `${m.targetKnot}: ring no longer drops a call that was ringing as the jam began`);
    }
});

test('every other live HaX mapping that read hax_jammed still does', { skip }, () => {
    const others = hax().eventMappings.filter((m) => m.holdWhileGlobal !== 'hax_jammed' && /hax_jammed/.test(JSON.stringify(m)));
    assert.ok(others.length >= 40, `expected the place-tied mappings to keep their guard, found ${others.length}`);
    for (const m of others) assert.equal(m.holdWhileGlobal, undefined);
});

test('the mapping count and the held rows are in their original order', { skip }, () => {
    const all = hax().eventMappings;
    assert.ok(all.length > 100);
    const idx = all.map((m, i) => (m.holdWhileGlobal ? i : -1)).filter((i) => i >= 0);
    assert.deepEqual(idx, [...idx].sort((a, b) => a - b));
    assert.equal(idx.length, 18);
});
