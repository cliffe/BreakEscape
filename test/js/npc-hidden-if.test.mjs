// NPC hiddenIf: a condition on the globals that, when it holds as the NPC registers, makes
// entry.isVisible false so the sprite is created hidden (npc-manager.js registerNPC).
//   - holds -> hidden; does not hold -> untouched; no hiddenIf -> as before
//   - a recorded setVisible wins either way (true after hiddenIf true, false after hiddenIf false)
//   - reload: globals restored first, then registration, so a save part-way through a move keeps
//     the old record hidden; a saved setVisible true still wins over hiddenIf
// Real NPCManager in jsdom. Run with: node test/js/npc-hidden-if.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });

const NPCManager = (await import(pathToFileURL(join(js, 'systems/npc-manager.js')))).default;
const Dispatcher = (await import(pathToFileURL(join(js, 'systems/npc-events.js')))).default;

function manager(globals = {}) {
    window.gameState = { globalVariables: { ...globals } };
    window.eventDispatcher = new Dispatcher();
    return new NPCManager(window.eventDispatcher, null);
}
const rec = (extra = {}) => ({ id: 'ns_bench', npcType: 'person', hiddenIf: 'globalVars.moved === true', ...extra });

test('hiddenIf holding at register time hides the NPC', () => {
    const m = manager({ moved: true });
    assert.equal(m.registerNPC(rec()).isVisible, false);
    // a plain truthy and a negated form, and && of two terms
    assert.equal(manager({ a: 1 }).registerNPC(rec({ hiddenIf: 'globalVars.a' })).isVisible, false);
    assert.equal(manager({ a: false }).registerNPC(rec({ hiddenIf: '!globalVars.a' })).isVisible, false);
    assert.equal(manager({ a: true, b: 'x' }).registerNPC(rec({ hiddenIf: "globalVars.a && globalVars.b === 'x'" })).isVisible, false);
});

test('hiddenIf not holding leaves visibility alone', () => {
    assert.equal(manager({ moved: false }).registerNPC(rec()).isVisible, undefined);
    assert.equal(manager({ moved: false }).registerNPC(rec({ isVisible: true })).isVisible, true);
    // an unreadable or empty condition never hides
    assert.equal(manager({ moved: true }).registerNPC(rec({ hiddenIf: 'moved is true' })).isVisible, undefined);
    assert.equal(manager({ moved: true }).registerNPC(rec({ hiddenIf: '  ' })).isVisible, undefined);
    assert.equal(manager({ moved: true }).registerNPC(rec({ hiddenIf: 42 })).isVisible, undefined);
});

test('an NPC with no hiddenIf behaves as before', () => {
    const m = manager({ moved: true });
    assert.equal(m.registerNPC({ id: 'plain', npcType: 'person' }).isVisible, undefined);
    assert.equal(m.registerNPC({ id: 'ih', npcType: 'person', behavior: { initiallyHidden: true } }).isVisible, undefined);
    assert.equal(m.registerNPC({ id: 'vis', npcType: 'person', isVisible: true }).isVisible, true);
    assert.deepEqual(m.exportNpcVisibility(), {});
});

test('hiddenIf true, then shown by setVisible true: the shown state sticks across re-registration', () => {
    const m = manager({ moved: true });
    assert.equal(m.registerNPC(rec()).isVisible, false);
    m.recordNpcVisibility('ns_bench', true);
    assert.equal(m.getNPC('ns_bench').isVisible, true);
    assert.equal(m.registerNPC(rec()).isVisible, true);
});

test('hiddenIf false, then hidden by setVisible false: stays hidden', () => {
    const m = manager({ moved: false });
    assert.equal(m.registerNPC(rec()).isVisible, undefined);
    m.recordNpcVisibility('ns_bench', false);
    assert.equal(m.registerNPC(rec()).isVisible, false);
    // a recorded false stays false even once hiddenIf stops holding
    window.gameState.globalVariables.moved = true;
    assert.equal(m.registerNPC(rec()).isVisible, false);
});

test('a recorded setVisible true beats a hiddenIf that holds', () => {
    const m = manager({ moved: true });
    m.recordNpcVisibility('ns_bench', true);
    assert.equal(m.registerNPC(rec()).isVisible, true);
});

test('reload: globals restored first, so hiddenIf holds against the saved state', () => {
    // Before the reload: his walk had started (moved set) and nothing was recorded for the bench copy
    const before = manager({ moved: true });
    before.registerNPC(rec());
    const savedNpcVisibility = JSON.parse(JSON.stringify(before.exportNpcVisibility()));
    const savedGlobals = JSON.parse(JSON.stringify(window.gameState.globalVariables));

    // After: scenario defaults, then the saved globals over them (game.js), then saved visibility,
    // then the room loads and the NPC registers
    const after = manager({ moved: false });
    Object.assign(window.gameState.globalVariables, savedGlobals);
    after.restoreNpcVisibility(savedNpcVisibility);
    assert.equal(after.registerNPC(rec()).isVisible, false);

    // A saved setVisible true wins over hiddenIf after the reload too
    const shown = manager({ moved: false });
    Object.assign(window.gameState.globalVariables, savedGlobals);
    shown.restoreNpcVisibility({ ns_bench: true });
    assert.equal(shown.registerNPC(rec()).isVisible, true);

    // Save made before the move began: the bench copy comes back as it was
    const early = manager({ moved: false });
    early.restoreNpcVisibility({});
    assert.equal(early.registerNPC(rec()).isVisible, undefined);
});

test('a return folded into the condition (moved and not back) works with no event', () => {
    const cond = 'globalVars.moved === true && !globalVars.back';
    assert.equal(manager({ moved: true, back: false }).registerNPC(rec({ hiddenIf: cond })).isVisible, false);
    assert.equal(manager({ moved: true, back: true }).registerNPC(rec({ hiddenIf: cond })).isVisible, undefined);
    assert.equal(manager({ moved: false, back: false }).registerNPC(rec({ hiddenIf: cond })).isVisible, undefined);
    // read once: a change after registering does not show or hide a registered NPC
    const m = manager({ moved: false, back: false });
    m.registerNPC(rec({ hiddenIf: cond }));
    window.gameState.globalVariables.moved = true;
    assert.equal(m.getNPC('ns_bench').isVisible, undefined);
});
