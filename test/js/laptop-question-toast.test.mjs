// A question to work out that first opens is toasted as well as badged (lodge FIX3 item 1), once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const mod = await import(pathToFileURL(join(here, '../../public/break_escape/js/systems/laptop-badges.js')));

function fakeWindow(open) {
    const store = new Map();
    const alerts = [];
    return {
        alerts,
        breakEscapeConfig: { gameId: 7 },
        localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v) },
        refreshInventoryTray: () => {},
        gameState: { globalVariables: {} },
        inventory: { items: [{ scenarioData: { id: 'laptop', laptopDesktop: true, contents: [] } }] },
        laptopNotebook: { openQuestions: async () => open() },
        gameAlert: (...args) => alerts.push(args)
    };
}

test('a new question toasts once; a question already seen and no question stay quiet', async () => {
    mod.resetForTests();
    let list = [];
    const w = fakeWindow(() => list);
    assert.equal(await mod.noteQuestions(w), 0);
    assert.equal(w.alerts.length, 0);

    list = [{ id: 'lodge_maint_job', options: [] }];
    assert.equal(await mod.noteQuestions(w), 1);
    assert.equal(w.alerts.length, 1);
    assert.equal(w.alerts[0][0], mod.QUESTION_TOAST);
    assert.ok(mod.count('techniques', w) >= 1, 'still badged');

    assert.equal(await mod.noteQuestions(w), 0, 'seen already');
    assert.equal(w.alerts.length, 1);
});

test('no laptop held: no ask, no toast', async () => {
    mod.resetForTests();
    const w = fakeWindow(() => [{ id: 'q', options: [] }]);
    w.inventory.items = [];
    assert.equal(await mod.noteQuestions(w), 0);
    assert.equal(w.alerts.length, 0);
});
