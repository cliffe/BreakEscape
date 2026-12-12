// P10-I1: _beginSocialRun binds se_influence in ordinary person and phone chats.
// The method is lifted out of each source file and run on a stub (as phone-chat-close-race does).
// Run with: bin/test-js test/js/social-influence-chat-binding.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../public/break_escape/js/minigames');
console.log = () => {};

function lift(file, signature) {
    const src = readFileSync(join(root, file), 'utf8');
    const start = src.indexOf(`    ${signature} {`);
    assert.ok(start > 0, `${signature} found in ${file}`);
    const end = src.indexOf('\n    }\n', start);
    return new Function(`return function ${src.slice(start, end + 6).trim().replace(/^_beginSocialRun/, '_beginSocialRun')}`)();
}

const person = lift('person-chat/person-chat-minigame.js', '_beginSocialRun()');
const phone = lift('phone-chat/phone-chat-minigame.js', '_beginSocialRun(npcId)');

function service(calls, social = true) {
    return {
        isSocialCharacter: () => social,
        resolveCharacter: id => ({ characterId: `char_${id}`, channel: null }),
        beginRun: id => calls.push(['beginRun', id]),
        trackTurns: (engine, runId) => { calls.push(['trackTurns', engine, runId]); return () => {}; },
        bindInfluenceExternals: (engine, ctx) => calls.push(['bind', engine, ctx]),
    };
}

test('person chat binds se_influence on its engine with channel person', () => {
    const calls = [];
    globalThis.window = { socialInfluence: service(calls) };
    const engine = { story: {} };
    const mg = { npcId: 'tomas', inkEngine: engine, params: {}, _beginSocialRun: person };
    mg._beginSocialRun();
    const bind = calls.find(c => c[0] === 'bind');
    assert.equal(bind[1], engine);
    assert.equal(bind[2].npcId, 'tomas');
    assert.equal(bind[2].characterId, 'char_tomas');
    assert.equal(bind[2].channel, 'person');
    assert.equal(bind[2].runId, mg._socialRunId);
});

test('phone chat binds on the conversation engine with channel phone', () => {
    const calls = [];
    globalThis.window = { socialInfluence: service(calls) };
    const engine = { story: {} };
    const mg = { conversation: { engine }, inkEngine: { story: {} }, params: {}, _beginSocialRun: phone };
    mg._beginSocialRun('tomas_phone');
    const bind = calls.find(c => c[0] === 'bind');
    assert.equal(bind[1], engine);
    assert.equal(bind[2].channel, 'phone');
    assert.equal(bind[2].characterId, 'char_tomas_phone');
});

test('a pretext call is not bound here (attachPretext does it)', () => {
    for (const [fn, mk, arg] of [[person, () => ({ npcId: 'a', inkEngine: { story: {} } }), []], [phone, () => ({ inkEngine: { story: {} } }), ['a']]]) {
        const calls = [];
        globalThis.window = { socialInfluence: service(calls) };
        const mg = { ...mk(), params: { pretextCallId: 'c1' }, _beginSocialRun: fn };
        mg._beginSocialRun(...arg);
        assert.ok(calls.some(c => c[0] === 'trackTurns'));
        assert.ok(!calls.some(c => c[0] === 'bind'));
    }
});

test('a non-social NPC, or no service, binds nothing and behaves as before', () => {
    const calls = [];
    globalThis.window = { socialInfluence: service(calls, false) };
    const a = { npcId: 'x', inkEngine: { story: {} }, params: {}, _beginSocialRun: person };
    a._beginSocialRun();
    const b = { inkEngine: { story: {} }, params: {}, _beginSocialRun: phone };
    b._beginSocialRun('x');
    assert.deepEqual(calls, []);
    assert.equal(a._socialRunId, undefined);
    globalThis.window = {};
    a._beginSocialRun(); b._beginSocialRun('x');
    assert.equal(a._socialRunId, undefined);
});

test('a service without bindInfluenceExternals, or one that throws, does not break the run', () => {
    const calls = [];
    const svc = service(calls); delete svc.bindInfluenceExternals;
    globalThis.window = { socialInfluence: svc };
    const a = { npcId: 'x', inkEngine: { story: {} }, params: {}, _beginSocialRun: person };
    a._beginSocialRun();
    assert.ok(a._socialRunId);
    const svc2 = service([]); svc2.bindInfluenceExternals = () => { throw new Error('boom'); };
    globalThis.window = { socialInfluence: svc2 };
    const b = { inkEngine: { story: {} }, params: {}, _beginSocialRun: phone };
    b._beginSocialRun('x');
    assert.ok(b._socialRunId);
});
