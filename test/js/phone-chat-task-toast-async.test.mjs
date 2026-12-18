// E5 follow-up: on a voiced call the "Task Complete" toast of a line's complete_task was raised about 100 ms
// AFTER the tag promise settled (the objectives manager's completeTask is async and the tag handler dropped
// its promise), so the settle flush found nothing held and the toast waited for the next line (m09 "Same hand.",
// 6.5 s late). With options.settleTasks the tag promise now covers the task's completion.
// Run with: node --test test/js/phone-chat-task-toast-async.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
const { processGameActionTags } = await import(join(js, 'minigames/helpers/chat-helpers.js'));
console.log = () => {};

function method(name, deps) {
    const m = src.match(new RegExp(`\\n    ${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    const names = Object.keys(deps);
    return new Function(...names, `return function (${m[1]}) {\n${m[2]}\n};`)(...names.map(k => deps[k]));
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// The game: held toasts, an event dispatcher whose complete_task listener raises its toast ~100 ms later
function world() {
    const shown = [];
    const held = [];
    const listeners = {};
    globalThis.window = {
        NPCGameBridge: {},
        currentConversationNPCId: 'hax',
        flushHeldNotifications: () => { shown.push(...held.splice(0)); return 0; },
        eventDispatcher: {
            emit: (name, data) => (listeners[name] || []).forEach(fn => fn(data)),
            on: (name, fn) => { (listeners[name] ||= []).push(fn); }
        }
    };
    // Like ObjectivesManager: the listener returns/registers the async completion, which toasts after a round trip
    window.eventDispatcher.on('task_completed_by_npc', (data) => {
        const done = sleep(100).then(() => { held.push(`Task Complete ${data.taskId}`); });
        if (Array.isArray(data.waits)) data.waits.push(done);
    });
    return { shown, held };
}

test('processGameActionTags settles after the complete_task listener has raised its toast', async () => {
    const { held } = world();
    await processGameActionTags(['complete_task:match_hand'], {}, { npcId: 'hax', settleTasks: true });
    assert.deepEqual(held, ['Task Complete match_hand'], 'the toast was raised before the promise settled');
});

test('a line\'s tag run flushes the toast before the next line starts', async () => {
    const { shown } = world();
    const mg = {
        conversation: { id: 'c' },
        _lastTagsDone: null,
        _tagOptions: (npcId) => ({ npcId, settleTasks: true }),
        _applyLineTags(tags) {
            this._lastTagsDone = Promise.resolve(processGameActionTags(tags, {}, this._tagOptions('hax')));
        }
    };
    mg._runLineTags = method('_runLineTags', {});
    mg._runLineTags(['complete_task:match_hand'], 'hax', mg.conversation);
    await sleep(250);   // the next line starts a while later; the toast must already be out
    assert.deepEqual(shown, ['Task Complete match_hand']);
});

test('without settleTasks the tag promise does not wait for the task', async () => {
    const { held } = world();
    await processGameActionTags(['complete_task:match_hand'], {}, { npcId: 'hax' });
    assert.deepEqual(held, [], 'other callers keep their timing');
});
