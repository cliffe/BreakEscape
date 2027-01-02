// Live fault 1 (clue livefix 2): "Ask about..." stayed greyed ("Find out something about Ash first.") after a clue
// about Ash landed, and worked only after a reload. The gate read view.openers, built once at load; the server's
// tc_open_<s> rides the answer that earned the clue (serverGlobals) and was never read. Real path here: the real
// StateSync.applyServerWrites with a real answer shape, the real global writer, then the real gateContextFor/gateOf.
// Run with: node test/js/topic-clue-opener-live.test.mjs

import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'tc-opener-live-'));
const copy = (src, name, fix = (s) => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
const toMjs = (s) => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'");
copy('config.js', 'config.mjs');
copy('api-client.js', 'api-client.mjs', toMjs);
copy('state-sync.js', 'state-sync.mjs', toMjs);
copy('systems/global-writer.js', 'global-writer.mjs');
// choice-gate imports '../../systems/deduction-strings.js': keep that layout
mkdirSync(join(dir, 'systems'), { recursive: true });
mkdirSync(join(dir, 'a', 'b'), { recursive: true });
copy('systems/deduction-strings.js', 'systems/deduction-strings.js');
copy('minigames/helpers/choice-gate.js', 'a/b/choice-gate.mjs');
copy('minigames/helpers/influence-view.js', 'a/b/influence-view.js');

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
globalThis.window = { breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' } };
globalThis.document = { querySelector: () => null };
const load = (name) => import(pathToFileURL(join(dir, name)).href);
const { StateSync } = await load('state-sync.mjs');
const { writeGlobal } = await load('global-writer.mjs');
const G = await load('a/b/choice-gate.mjs');

function setup({ openers = { ash: false, bram: true }, globals = {} } = {}) {
    G.localAsked.clear();
    Object.assign(globalThis.window, {
        gameState: { globalVariables: { tc_open_ash: false, ...globals } },
        gameScenario: {
            social: {
                people: [{ id: 'ash', name: 'Ash' }, { id: 'bram', name: 'Bram' }],
                deduction: {
                    suspects: ['ash', 'bram'],
                    // the bootstrap view, as DeductionCase#topic_clues_public_view built it at load
                    topicClues: { openers: { ...openers }, asked: [], askCap: 3, askCount: {}, tiles: { location: 1, interests: 2, belongings: 2 } }
                }
            }
        },
        npcConversationStateManager: { isGlobalVariable: () => true, broadcastGlobalVariableChange() {} },
        eventDispatcher: { emit() {}, on() {} }
    });
    const sync = new StateSync();
    sync.writeGlobal = writeGlobal;
    return sync;
}

const ASK = ['ask_about'];

test('a clue about Ash lands (serverGlobals tc_open_ash true): Ask about opens without a reload', () => {
    const sync = setup();
    const before = G.gateOf(ASK, G.gateContextFor('ash'));
    assert.match(before.reason || '', /Find out something about Ash first/, 'greyed before any clue');
    // the answer of the request that earned Ash's location clue (door log, break-in, quest...)
    sync.applyServerWrites({ ok: true, serverGlobals: { tc_open_ash: true, tc_held_ash: 1 } });
    assert.equal(window.gameState.globalVariables.tc_open_ash, true);
    assert.equal(window.gameScenario.social.deduction.topicClues.openers.ash, false, 'the load-time view is still stale');
    assert.deepEqual(G.gateOf(ASK, G.gateContextFor('ash')), { askAbout: true });
});

test('the load-time view alone still opens a speaker (a reload with the clue held)', () => {
    setup({ openers: { ash: true, bram: true } });
    assert.deepEqual(G.gateOf(ASK, G.gateContextFor('ash')), { askAbout: true });
});

test('no clue at all: still greyed with the plain line', () => {
    setup();
    assert.ok(G.gateOf(ASK, G.gateContextFor('ash')).reason);
});

test('the live value never lifts the cap', () => {
    setup({ globals: { tc_open_ash: true } });
    window.gameScenario.social.deduction.topicClues.askCount = { ash: 3 };
    assert.match(G.gateOf(ASK, G.gateContextFor('ash')).reason || '', /nothing more/);
});
