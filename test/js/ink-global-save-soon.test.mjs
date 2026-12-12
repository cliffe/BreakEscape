// An ink assignment to a declared global asks the state sync to save soon (requestSoon),
// the way an eventMapping setGlobal does, so a tab killed with no pagehide flush (a crash,
// a closed browser, a phone killing a background tab) keeps it. ca17: Nilesh's asked_one
// was lost on a hard close because it waited for the 30 s timer.
// Run with: node --test test/js/ink-global-save-soon.test.mjs
//
// Browser modules are copied to a temp dir as .mjs. Uses the vendored inkjs and the
// fixture test/js/fixtures/global_sync.ink (compiled to .json).

import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'global-sync-test-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('systems/npc-conversation-state.js', 'npc-conversation-state.mjs');

globalThis.window = { gameState: { globalVariables: {} } };
const inkjs = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
globalThis.inkjs = inkjs;
const { default: stateSingleton } = await import(pathToFileURL(join(dir, 'npc-conversation-state.mjs')).href);
const StateManager = stateSingleton.constructor;
const fixtureText = readFileSync(join(here, 'fixtures/global_sync.json'), 'utf8').replace(/^\uFEFF/, '');

function setup({ readOnly = [] } = {}) {
    const manager = new StateManager();
    const declared = { mission_phase: 'day', briefing_seen: false };
    let soon = 0;
    globalThis.window = {
        gameScenario: { globalVariables: { ...declared } },
        gameState: { globalVariables: { ...declared } },
        eventDispatcher: { emit() {} },
        npcConversationStateManager: manager,
        npcManager: { inkEngineCache: new Map() },
        stateSync: { requestSoon() { soon++; } }
    };
    manager.setDeclaredGlobals(Object.keys(declared));
    for (const n of readOnly) manager.isReadOnlyGlobal = (x) => x === n;
    return { manager, soon: () => soon };
}
function run(manager, choiceIndex) {
    const story = new inkjs.Story(fixtureText);
    manager.syncGlobalVariablesToStory(story);
    manager.observeGlobalVariableChanges(story, 'guard');
    story.ChoosePathString('hub');
    story.Continue();
    story.ChooseChoiceIndex(choiceIndex);
    story.Continue();
    return story;
}

test('an ink assignment that changes a declared global asks for a save soon', () => {
    const { manager, soon } = setup();
    run(manager, 1); // Read the brief: ~ briefing_seen = true
    assert.equal(window.gameState.globalVariables.briefing_seen, true);
    assert.ok(soon() >= 1, 'requestSoon was called');
});

test('an assignment to a local VAR (not a global) asks for nothing', () => {
    const { manager, soon } = setup();
    run(manager, 0); // Provoke: ~ guard_hostile = true, local to the ink
    assert.equal(soon(), 0);
});

test('re-assigning the value gameState already holds asks for nothing', () => {
    const { manager, soon } = setup();
    window.gameState.globalVariables.briefing_seen = true;
    run(manager, 1);
    assert.equal(soon(), 0);
});

test('a read-only imported global that ink tries to set is reverted and asks for nothing', () => {
    const { manager, soon } = setup({ readOnly: ['briefing_seen'] });
    run(manager, 1);
    assert.equal(window.gameState.globalVariables.briefing_seen, false);
    assert.equal(soon(), 0);
});

test('no stateSync (a unit harness) does not throw', () => {
    const { manager } = setup();
    delete window.stateSync;
    assert.doesNotThrow(() => run(manager, 1));
});
