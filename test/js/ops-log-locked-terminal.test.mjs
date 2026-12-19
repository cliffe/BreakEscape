// A locked ops_log_terminal (an rfid badge reader on a door log) goes to the unlock flow and does
// not open the log; once unlocked it opens. Runs the REAL `ops_log_terminal` branch of
// interactions.js, as ops-log-viewer.test.mjs does.
// Run with: bin/test-js test/js/ops-log-locked-terminal.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/systems/interactions.js'), 'utf8');

function branch() {
    const start = src.search(/if \(sprite\.scenarioData\.type === 'ops_log_terminal'\) \{/);
    assert.ok(start > 0, 'ops_log_terminal branch exists');
    const rest = src.slice(start);
    return rest.slice(0, rest.indexOf('\n    }\n')) + '\n    }\n';
}

// The branch calls the shared opener (also used by unlock-system.js after a swipe): slice the real function
function openerSource() {
    const start = src.search(/export function openOpsLogTerminal\(sprite\) \{/);
    assert.ok(start > 0, 'openOpsLogTerminal exists');
    const rest = src.slice(start);
    return rest.slice(0, rest.indexOf('\n}\n') + 3).replace('export ', '');
}

function run(scenarioData) {
    const started = [], unlocked = [];
    const sprite = { scenarioData, objectId: 'lodge_door_log' };
    const win = { MinigameFramework: { mainGameScene: {}, startMinigame: (...a) => started.push(a) } };
    const fn = new Function('sprite', 'window', 'handleUnlock', 'routeInfoOf', 'routeInfoBinderOf',
        `${openerSource()}\n${branch()} return 'fell through';`);
    const r = fn(sprite, win, (...a) => unlocked.push(a), () => undefined, () => undefined);
    return { started, unlocked, r, sprite };
}

const READER = { type: 'ops_log_terminal', id: 'lodge_door_log', name: 'Door log', minigameData: { logSource: 'door_controller' } };

test('a locked reader goes to handleUnlock as an item and does not start the log', () => {
    const { started, unlocked, sprite } = run({ ...READER, locked: true, lockType: 'rfid', requires: 'some_card' });
    assert.equal(started.length, 0, 'no ops-log minigame while locked');
    assert.equal(unlocked.length, 1);
    assert.equal(unlocked[0][0], sprite);
    assert.equal(unlocked[0][1], 'item');
});

test('an unlocked reader (or one with locked false) starts the log and skips the unlock flow', () => {
    for (const extra of [{}, { locked: false, lockType: 'rfid', requires: 'some_card' }]) {
        const { started, unlocked } = run({ ...READER, ...extra });
        assert.equal(unlocked.length, 0);
        assert.equal(started.length, 1);
        assert.equal(started[0][0], 'ops-log');
    }
});

test('the same reader opens on the click after the swipe clears locked', () => {
    const data = { ...READER, locked: true, lockType: 'rfid', requires: 'some_card' };
    assert.equal(run(data).started.length, 0);
    data.locked = false; // what unlockTarget does for an item
    assert.equal(run(data).started.length, 1);
});

// Another locked typed object that returns before the generic lock check: the patch panel (the
// pattern the reader now follows). Same real-branch approach.
test('a locked patch panel goes to handleUnlock as an item; an unlocked one opens the panel', () => {
    const start = src.search(/if \(Array\.isArray\(sprite\.scenarioData\.panelPorts\)\) \{/);
    assert.ok(start > 0, 'panelPorts branch exists');
    const rest = src.slice(start);
    const body = rest.slice(0, rest.indexOf('\n    }\n')) + '\n    }\n';
    const go = (data) => {
        const opened = [], unlocked = [];
        const sprite = { scenarioData: data };
        const r = new Function('sprite', 'window', 'handleUnlock', `${body} return 'fell through';`)(
            sprite, { startPatchPanelMinigame: (d) => opened.push(d) }, (...a) => unlocked.push(a));
        return { opened, unlocked, sprite, r };
    };
    const locked = go({ id: 'panel', panelPorts: [{}], locked: true });
    assert.equal(locked.opened.length, 0);
    assert.deepEqual(locked.unlocked, [[locked.sprite, 'item']]);
    const open = go({ id: 'panel', panelPorts: [{}] });
    assert.equal(open.unlocked.length, 0);
    assert.equal(open.opened.length, 1);
});
