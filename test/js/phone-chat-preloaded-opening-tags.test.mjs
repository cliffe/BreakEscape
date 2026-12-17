// E5: a call that opens on a preloaded opening kept all its tags in npc.deferredTags and ran them at call
// open, so #complete_task on line 2 raised its toast before line 1 was spoken and the call's hold kept it
// until the call closed. Each deferred tag now keeps its line (npc.deferredTagLines); presentation tags
// run from _speakPreloadedOpening after their line, with a held-toast flush; state tags still run at open.
// Methods are lifted out of the source and run on stubs.
// Run with: node --test test/js/phone-chat-preloaded-opening-tags.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
const { deliveryFromTags } = await import(join(js, 'systems/tts-delivery.js'));
console.log = () => {};

function method(name, deps, isAsync = false) {
    const m = src.match(new RegExp(`\\n    ${isAsync ? 'async ' : ''}${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    const names = Object.keys(deps);
    const factory = new Function(...names, `return ${isAsync ? 'async ' : ''}function (${m[1]}) {\n${m[2]}\n};`);
    return factory(...names.map(k => deps[k]));
}

function harness() {
    const events = [];
    globalThis.window = {
        currentConversationNPCId: 'hax',
        flushHeldNotifications: () => { events.push('flush'); return 0; },
        openLineToastWindow: () => {}
    };
    const deps = {
        deliveryFromTags,
        processGameActionTags: async (tags) => { for (const t of tags) events.push(`tag ${t}`); }
    };
    const mg = {
        isConversationActive: true, _typeoutRun: 1, currentNPCId: 'hax', ui: {}, conversation: { id: 'c' },
        npcManager: { getNPC: () => ({ itemsHeld: [] }) },
        _tagOptions: () => ({}),
        _resetSkip() {},
        _applyLineTags(tags) { for (const t of tags) events.push(`tag ${t}`); },
        _speakCallLine: async (msg) => { events.push(`line ${msg.text}`); if (mg.closeAfter === msg.text) mg.isConversationActive = false; }
    };
    mg._deferLineTags = method('_deferLineTags', deps);
    mg._isGatedGiveTag = method('_isGatedGiveTag', deps);
    mg._runLineTags = method('_runLineTags', deps);
    mg._runOpeningTags = method('_runOpeningTags', deps);
    mg._speakPreloadedOpening = method('_speakPreloadedOpening', deps, true);
    return { mg, events };
}

const OPENING = [
    { type: 'npc', text: 'One.', preloaded: true },
    { type: 'npc', text: 'Same hand.', preloaded: true },
    { type: 'npc', text: 'Your move.', preloaded: true }
];
const npcWithTags = () => ({
    id: 'hax',
    deferredTags: ['set_global:seen:true', 'complete_task:match_hand', 'unlock_aim:next'],
    deferredTagLines: [0, 1, 2]
});

test('a voiced preloaded opening runs state tags at open and presentation tags with their line', async () => {
    const { mg, events } = harness();
    const npc = npcWithTags();
    mg._runOpeningTags(npc, 'hax', true);
    assert.ok(events.includes('tag set_global:seen:true'), 'set_global runs at open so the choices see it');
    assert.ok(!events.some(e => /complete_task|unlock_aim/.test(e)), 'presentation tags do not run at open');
    assert.equal(npc.deferredTags, null);
    await mg._speakPreloadedOpening(OPENING);
    const at = (s) => events.indexOf(s);
    assert.ok(at('line Same hand.') >= 0 && at('tag complete_task:match_hand') > at('line Same hand.'), 'task tag after its line');
    assert.ok(at('tag complete_task:match_hand') < at('line Your move.'), 'task tag before the next line');
    assert.ok(events.indexOf('flush', at('tag complete_task:match_hand')) > at('tag complete_task:match_hand'), 'held toast flushed after the tag');
    assert.ok(at('tag unlock_aim:next') > at('line Your move.'));
});

test('a call closed mid-typeout still runs the remaining deferred tags once', async () => {
    const { mg, events } = harness();
    mg._runOpeningTags(npcWithTags(), 'hax', true);
    mg.closeAfter = 'One.';
    await mg._speakPreloadedOpening(OPENING);
    assert.ok(!events.includes('line Same hand.'), 'the close stopped the opening');
    for (const t of ['complete_task:match_hand', 'unlock_aim:next']) {
        assert.equal(events.filter(e => e === `tag ${t}`).length, 1, `${t} ran once`);
    }
});

test('an opening that is not spoken runs every deferred tag at open and releases the held toasts', async () => {
    const { mg, events } = harness();
    mg._runOpeningTags(npcWithTags(), 'hax', false);
    await new Promise(r => setTimeout(r, 0));
    for (const t of ['set_global:seen:true', 'complete_task:match_hand', 'unlock_aim:next']) assert.ok(events.includes(`tag ${t}`));
    assert.ok(events.includes('flush'), 'held toasts released once the lines are on screen');
});

test('tags without saved line numbers (a reload) all run at open', () => {
    const { mg, events } = harness();
    const npc = { id: 'hax', deferredTags: ['complete_task:a', 'unlock_aim:b'] };
    mg._runOpeningTags(npc, 'hax', true);
    assert.deepEqual(events.filter(e => e.startsWith('tag ')), ['tag complete_task:a', 'tag unlock_aim:b']);
});
