// Calling a guest out (BRIEF_CALLOUT): the validator's check_call_outs, over both ways a mission sends
// call_out:<npcId> (a mapping's emitEvent, an emit_event action) and gate.knock.
// Run with: node test/js/validator-call-outs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const opts = { skip: rubySync(['--version']).status !== 0 && 'ruby not found' };

function errors(scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_call_outs(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

function world({ gate = {}, mappings = [], objects = [] } = {}) {
    return {
        rooms: {
            hall: {
                doors: [{ connectedRoom: 'guest_room', direction: 'north', gate: { openFor: ['amira'], ownRoom: true, ...gate } }],
                objects: [{ id: 'hall_phone', type: 'phone' }, ...objects],
                npcs: [{ id: 'amira', eventMappings: mappings }, { id: 'clerk' }]
            },
            guest_room: { locked: true, lockType: 'key', objects: [{ id: 'bed1', type: 'bed' }] }
        }
    };
}
const send = (name, data) => world({ mappings: [{ eventPattern: 'x', emitEvent: name, emitEventData: data }] });
const has = (w, re) => assert.ok(errors(w).some(x => re.test(x)), `${re} in ${JSON.stringify(errors(w))}`);

test('clean: knock, a mapping send and an action send with every field', opts, () => {
    assert.deepEqual(errors(world({ gate: { knock: { event: true, label: 'Knock' } } })), []);
    assert.deepEqual(errors(send('call_out:amira', { to: 'hall_phone', staySeconds: 30, urgent: false })), []);
    assert.deepEqual(errors(send('call_out:amira', { to: { room: 'hall', x: 2, y: 3 } })), []);
    assert.deepEqual(errors(world({ objects: [{ id: 'bell', actions: [{ type: 'emit_event', event_name: 'call_out:amira' }] }] })), []);
});

test('errors: unknown NPC, NPC with no own room, both routes', opts, () => {
    has(send('call_out:ghost'), /'ghost' is not an NPC/);
    has(send('call_out:clerk'), /no own room/);
    has(world({ objects: [{ id: 'bell', actions: [{ type: 'emit_event', event_name: 'call_out:clerk' }] }] }), /no own room/);
});

test('errors: the payload key is callOut, on a call_out event only', opts, () => {
    const act = a => world({ objects: [{ id: 'bell', actions: [{ type: 'emit_event', ...a }] }] });
    assert.deepEqual(errors(act({ event_name: 'call_out:amira', callOut: { to: 'hall_phone' } })), []);
    has(act({ event_name: 'call_out:amira', data: { urgent: true } }), /'data', which is not read/);
    has(act({ event_name: 'call_out:amira', callOut: { to: 'nothing' } }), /not an object in any room/);
    has(act({ event_name: 'x', callOut: {} }), /only read on a call_out/);
});

test('errors: where to, how long, urgent, payload', opts, () => {
    has(send('call_out:amira', { to: 'nothing' }), /not an object in any room/);
    has(send('call_out:amira', { to: 'bed1' }), /locked or own room/);
    has(send('call_out:amira', { to: { room: 'guest_room', x: 1, y: 1 } }), /locked or own room/);
    has(send('call_out:amira', { to: { room: 'attic', x: 1, y: 1 } }), /must name a room/);
    has(send('call_out:amira', { to: { room: 'hall', x: '1' } }), /to\/x' must be a number/);
    has(send('call_out:amira', { staySeconds: 121 }), /from 5 to 120/);
    has(send('call_out:amira', { urgent: 'yes' }), /true or false/);
    has(send('call_out:amira', { colour: 1 }), /unknown key/);
});

test('errors: knock only on an own room, and its shape', opts, () => {
    has(world({ gate: { ownRoom: false, knock: { event: true } } }), /only read on an own room/);
    has(world({ gate: { knock: true } }), /must be \{ "event": true/);
    has(world({ gate: { knock: { event: true, label: ' ' } } }), /non-empty text/);
    has(world({ gate: { knock: { event: true, sound: 1 } } }), /unknown key/);
});
