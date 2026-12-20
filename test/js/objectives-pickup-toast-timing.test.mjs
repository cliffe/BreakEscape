// m06 PX leg 4: after Irina hands over the password list, the task-done toast arrived
// about 5 s later. The meet_irina completion (and the aim it opens) held the desktop
// toast queue. A pickup the player just made should not wait the full 5400 ms gap.
// Run with: bin/test-js test/js/objectives-pickup-toast-timing.test.mjs
import test, { mock } from 'node:test';
import { shimAim } from './helpers/aim-shim.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const src = readFileSync(join(root, 'public/break_escape/js/systems/objectives-manager.js'), 'utf8');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const erb = readFileSync(join(root, 'scenarios/m06_follow_the_money/scenario.json.erb'), 'utf8');

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null, getElementById: () => null };
const toasts = [];
window.gameAlert = (message, type, title) => {
    const el = { nodeType: 1, style: {}, message, type, title };
    toasts.push({ message, type, title, el });
    return el;
};
const removed = [];
window.removeNotification = (el) => { removed.push(el); };

const { ObjectivesManager } = await import(dataUrl(shimAim(src)));

// Real m06 titles and ids from scenario.json.erb objectives (establish_cover, access_backend_systems).
function m06Aims() {
    assert.match(erb, /"taskId": "meet_irina"/);
    assert.match(erb, /"taskId": "obtain_access_tools"/);
    assert.match(erb, /"targetItemIds": \["m06_password_dictionary", "relayed_password_dictionary"\]/);
    assert.match(erb, /"onComplete": \{ "unlockAim": "access_backend_systems" \}/);
    return [
        {
            aimId: 'establish_cover',
            title: 'Establish Cover',
            status: 'active',
            order: 0,
            tasks: [
                { taskId: 'receive_briefing', title: "Take Agent HaX's mission briefing", type: 'custom', status: 'completed' },
                { taskId: 'meet_irina', title: 'Introduce yourself to Dr. Irina Volkova on the trading floor',
                    type: 'npc_conversation', targetNPC: 'irina_volkova', status: 'active',
                    onComplete: { unlockAim: 'access_backend_systems' } },
            ],
        },
        {
            aimId: 'access_backend_systems',
            title: 'Work The Floor',
            status: 'locked',
            unlockCondition: { aimCompleted: 'establish_cover' },
            order: 1,
            tasks: [
                { taskId: 'obtain_access_tools', title: "Get Irina's password dictionary list",
                    type: 'collect_items', targetItemIds: ['m06_password_dictionary', 'relayed_password_dictionary'],
                    targetCount: 1, currentCount: 0, status: 'active', optional: true },
            ],
        },
    ];
}

function manager() {
    toasts.length = 0;
    removed.length = 0;
    window.gameState = { globalVariables: {}, objectives: null };
    window.breakEscapeConfig = {};
    window.gameScenario = {};
    window.objectivesPanel = {
        content: { textContent: 'Establish Cover Introduce yourself to Dr. Irina Volkova on the trading floor Work The Floor Get Irina\'s password dictionary list' },
        foldToast: () => false,
    };
    const m = new ObjectivesManager({ on() {}, emit() {} });
    m.initialize(m06Aims());
    m.initialized = true;
    return m;
}

const tick = () => new Promise((r) => setImmediate(r));

test('m06 wordlist pickup: meet_irina held the queue; the pickup toast shows after 1.5 s, not 5.4 s', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        const m = manager();
        await m.completeTask('meet_irina');
        await tick();
        assert.ok(toasts.length >= 1, 'meet_irina raises at least its task toast');
        const beforePickup = toasts.length;
        m.handleItemPickup({
            itemType: 'text_file',
            itemId: 'm06_password_dictionary',
            itemName: 'Password Dictionary List',
        });
        await tick();
        await tick();
        assert.equal(m.taskIndex.obtain_access_tools.status, 'completed');
        assert.equal(toasts.length, beforePickup, 'pickup toast waits: queue still busy');
        mock.timers.tick(1499);
        assert.equal(toasts.length, beforePickup, 'current toast still has its 1.5 s');
        mock.timers.tick(1);
        assert.ok(toasts.length > beforePickup, 'queue advances once the current toast has had 1.5 s');
        // Earlier meet_irina / aim toasts keep their order; each gets 1.5 s while the pickup toast waits
        for (let i = 0; i < 6 && !toasts.some((t) => /password dictionary list/i.test(t.message)); i++) {
            mock.timers.tick(1500);
        }
        assert.ok(toasts.some((t) => /password dictionary list/i.test(t.message)),
            'pickup task toast shows without waiting the full 5400 ms behind each earlier toast');
        const pickupAt = toasts.findIndex((t) => /password dictionary list/i.test(t.message));
        assert.ok(pickupAt >= beforePickup, 'order is unchanged: earlier toasts still come first');
    } finally {
        mock.timers.reset();
    }
});

test('m09 burst: three task toasts in one tick still keep the 5400 ms gap', () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        toasts.length = 0;
        const m = new ObjectivesManager({ on() {}, emit() {} });
        m.showTaskCompleteNotification({ title: 'One' });
        m.showTaskCompleteNotification({ title: 'Two' });
        m.showTaskCompleteNotification({ title: 'Three' });
        assert.equal(toasts.length, 1);
        mock.timers.tick(5399);
        assert.equal(toasts.length, 1);
        mock.timers.tick(1);
        assert.equal(toasts.length, 2);
    } finally {
        mock.timers.reset();
    }
});

test('a cut toast whose words are not in the panel or notes is shown again after the pickup toast', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        const m = manager();
        window.objectivesPanel = { content: { textContent: '' }, foldToast: () => false };
        m.showTaskCompleteNotification({ title: 'A clue the panel does not hold' });
        assert.equal(toasts.length, 1);
        m.handleItemPickup({
            itemType: 'text_file',
            itemId: 'm06_password_dictionary',
            itemName: 'Password Dictionary List',
        });
        await tick();
        await tick();
        mock.timers.tick(1500);
        const messages = toasts.map((t) => t.message);
        assert.ok(messages.some((t) => /password dictionary list/i.test(t)), 'pickup toast shown');
        mock.timers.tick(5400);
        assert.ok(toasts.filter((t) => /A clue the panel does not hold/.test(t.message)).length >= 2,
            'the cut toast is replayed because its text was not kept');
        assert.ok(removed.length >= 1, 'the current toast was taken down before the next showed');
    } finally {
        mock.timers.reset();
    }
});
