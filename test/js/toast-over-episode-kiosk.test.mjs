// ca07 blind run 07-p3: the Write-half objectives ticked about ten minutes after the send,
// because "Task Complete" and "Objective Complete!" toasts wait while any minigame is open and an
// episode kiosk is open from the brief to the debrief. Those two toasts now show over the kiosk
// (options.overEpisode); everything else still waits.
// Run with: node --test test/js/toast-over-episode-kiosk.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { shimAim } from './helpers/aim-shim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const root = join(here, '../..');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const overlaySrc = readFileSync(join(js, 'utils/overlay-open.js'), 'utf8');

globalThis.window = {};
const notifSrc = readFileSync(join(js, 'systems/notifications.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
    .split("'../utils/overlay-open.js'").join(`'${dataUrl(overlaySrc)}'`);
const { showNotification, showsOverEpisode, dropStaleHeldNotifications, RECENT_TOAST_MS } = await import(dataUrl(notifSrc));
// Info and success paint RECENT_TOAST_MS late and showNotification returns null for them
const settle = () => new Promise((r) => setTimeout(r, RECENT_TOAST_MS + 30));

const stubDocument = (appended) => {
    const el = () => ({
        classList: { add() {}, remove() {} }, style: {}, set innerHTML(v) { this.html = v; },
        querySelector: () => ({ style: {}, addEventListener() {}, appendChild() {} })
    });
    globalThis.document = {
        getElementById: (id) => (id === 'notification-container' ? { appendChild: (n) => appended.push(n) } : null),
        querySelector: () => null, querySelectorAll: () => [],
        createElement: el, createTextNode: (text) => ({ text })
    };
};

test('a task toast shows at once over an open episode kiosk, not over another minigame', async () => {
    const appended = [];
    stubDocument(appended);
    window.MinigameFramework = { currentMinigame: { _sceneType: 'episode-runner' } };
    showNotification('✓ Send your message', 'success', 'Task Complete', 0, { overEpisode: true });
    await settle();
    assert.equal(appended.length, 1, 'shown while the kiosk is open');
    assert.equal(showNotification('Item Acquired', 'success', 'Item', 0), null, 'a plain toast still waits');
    await settle();
    assert.equal(appended.length, 1, 'a plain toast still waits');
    window.MinigameFramework.currentMinigame = { _sceneType: 'phone-chat' };
    assert.equal(showNotification('✓ Another', 'success', 'Task Complete', 0, { overEpisode: true }), null, 'other minigames hold it');
    window.MinigameFramework.currentMinigame = null;
});

test('showsOverEpisode needs the option, an open kiosk and no modal dialog', () => {
    const kiosk = { MinigameFramework: { currentMinigame: { _sceneType: 'episode-runner' } } };
    assert.equal(showsOverEpisode({ overEpisode: true }, kiosk), true);
    assert.equal(showsOverEpisode({}, kiosk), false);
    assert.equal(showsOverEpisode(undefined, kiosk), false);
    assert.equal(showsOverEpisode({ overEpisode: true }, { MinigameFramework: { currentMinigame: { _sceneType: 'episode-runner', _ending: true } } }), false);
    assert.equal(showsOverEpisode({ overEpisode: true }, {}), false);
});

test('the objectives manager raises task and aim completions with overEpisode', () => {
    const src = shimAim(readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8'));
    // P: the options object now also spreads toastDuringCall in, so match its opening
    assert.match(src, /'Task Complete', 5000, \{ overEpisode: true[ ,}]/);
    assert.match(src, /'Objective Complete!', 5000, \{ overEpisode: true \}/);
});

// Unlock toasts wait behind the open kiosk and carry staleIf: released when the kiosk closes (the learner steps
// away), dropped when the task has moved on (Finish ticked it first). The ticks show at once over the kiosk.
const mgrSrc = shimAim(readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8'));
const { ObjectivesManager } = await import(dataUrl(mgrSrc));
const mkManager = () => {
    window.gameState = { globalVariables: {}, objectives: null };
    window.breakEscapeConfig = {};
    window.objectivesPanel = undefined;
    const m = new ObjectivesManager({ on() {}, emit() {} });
    m.initialize([
        { aimId: 'sort', title: 'Sort the inbox', status: 'active', order: 0, tasks: [{ taskId: 'sort_task', title: 'Sort it', type: 'manual', status: 'active' }] },
        { aimId: 'debrief_aim', title: 'Go through the debrief', status: 'locked', order: 1,
          tasks: [{ taskId: 'go_through_debrief', title: 'Go through the debrief at the kiosk', type: 'manual', status: 'locked' }] },
    ]);
    return m;
};
const flush = async (ms = 1400) => { await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, ms)); };

test('defend-complete with the kiosk open: ticks show at once, the debrief unlock waits and comes out when the kiosk closes', async () => {
    window.MinigameFramework = { currentMinigame: null };
    await flush(700);
    const appended = [];
    stubDocument(appended);
    const alerts = [];
    window.gameAlert = (msg, type, title, ...rest) => { alerts.push([msg, title]); return showNotification(msg, type, title, ...rest); };
    const m = mkManager();
    // A kiosk opens only for the mission's awarenessEpisode (startEpisodeRunner), and such a mission
    // raises its toasts through the episode queue, never the objectives batch (isEpisodeToastQueue)
    window.gameScenario = { social: { awarenessEpisode: { id: 'ep' } } };
    window.MinigameFramework = { currentMinigame: { _sceneType: 'episode-runner' } };
    try {
        m.showTaskCompleteNotification?.(m.taskIndex.sort_task);
        m.showAimCompleteNotification(m.aimIndex.sort);
        m.unlockAim('debrief_aim');
        await flush(100 + RECENT_TOAST_MS + 30);
        assert.deepEqual(alerts, [['✓ Sort it', 'Task Complete'], ['🏆 Sort the inbox', 'Objective Complete!'],
            ['New Objective: Go through the debrief', 'Mission Updated']], 'the episode queue: no batch');
        assert.equal(appended.length, 2, 'task tick and aim tick only, no unlock toast over the kiosk');
        window.MinigameFramework.currentMinigame = null;   // step away: the kiosk closes
        await flush(1400);
        assert.equal(appended.length, 3, 'the New Objective toast is released on step-away');
        assert.equal(m.aimIndex.debrief_aim.status, 'active');
    } finally {
        delete window.gameScenario;
    }
});

test('Finish before stepping away drops the held unlock, so no stale New Objective appears', async () => {
    window.MinigameFramework = { currentMinigame: null };
    await flush(700);
    const appended = [];
    stubDocument(appended);
    window.gameAlert = showNotification;
    const m = mkManager();
    window.MinigameFramework = { currentMinigame: { _sceneType: 'episode-runner' } };
    m.unlockAim('debrief_aim');
    await flush(100);
    assert.equal(appended.length, 0, 'held behind the kiosk');
    m.aimIndex.debrief_aim.status = 'completed';   // Finish ticked the debrief
    m.taskIndex.go_through_debrief.status = 'completed';
    window.MinigameFramework.currentMinigame = null;
    await flush(1400);
    assert.equal(appended.length, 0, 'dropped unseen');
});

test('a held New Objective is dropped while its last task is completing (aim still active for the round trip)', async () => {
    window.MinigameFramework = { currentMinigame: null };
    await flush(700);
    const appended = [];
    stubDocument(appended);
    window.gameAlert = showNotification;
    const m = mkManager();
    window.MinigameFramework = { currentMinigame: { _sceneType: 'episode-runner' } };
    m.unlockAim('debrief_aim');
    await flush(100);
    m.taskIndex.go_through_debrief.status = 'completing';   // Finish sent, server not back yet
    assert.equal(m.aimIndex.debrief_aim.status, 'active');
    window.MinigameFramework.currentMinigame = null;
    await flush(1400);
    assert.equal(appended.length, 0, 'dropped in the completing window');
});

test('an aim with no active task because later tasks are still locked keeps its New Objective', async () => {
    window.MinigameFramework = { currentMinigame: null };
    await flush(700);
    const appended = [];
    stubDocument(appended);
    window.gameAlert = showNotification;
    const m = mkManager();
    m.aimIndex.debrief_aim.tasks.push({ taskId: 'later', title: 'Later', type: 'manual', status: 'locked' });
    m.taskIndex.go_through_debrief.status = 'completed';   // done while the aim was hidden
    window.MinigameFramework = { currentMinigame: { _sceneType: 'episode-runner' } };
    m.unlockAim('debrief_aim');
    await flush(100);
    window.MinigameFramework.currentMinigame = null;
    await flush(1400);
    assert.ok(appended.length >= 1, 'released, not dropped');
});

test('staleIf is general: dropStaleHeldNotifications drops any held entry whose staleIf is true, keeps the rest and order', () => {
    const q = [['a', 'info', '', 0, false, { staleIf: () => true }], ['b', 'info', '', 0, false, {}],
        ['c', 'success', '', 0, false, { staleIf: () => false }], ['d', 'info', '', 0, false, { staleIf: () => { throw new Error('x'); } }]];
    assert.equal(dropStaleHeldNotifications(q), 1);
    assert.deepEqual(q.map((e) => e[0]), ['b', 'c', 'd']);
});

test('ca07 completes the Write-half task from the send itself (the attempts global, no delay)', () => {
    const erb = readFileSync(join(root, 'scenarios/ca07_voice_ceo/scenario.json.erb'), 'utf8');
    const i = erb.indexOf('"completeTask": "land_ceo_voice_target"');
    assert.ok(i > 0);
    const block = erb.slice(erb.lastIndexOf('{', i), i);
    assert.match(block, /global_variable_changed:phish_ceo_voice_target_attempts/);
    assert.doesNotMatch(block, /delayMs/);
    const mail = readFileSync(join(js, 'minigames/mail-client/mail-bridge.js'), 'utf8');
    assert.match(mail, /writeGlobal\(`phish_\$\{target\.id\}_attempts`, m\.sent\)/);
});

test('the mail client opened from the kiosk counts as the kiosk; other mail clients and minigames do not', () => {
    const w = (m) => ({ MinigameFramework: { currentMinigame: m } });
    const child = { _sceneType: 'mail-client', params: { returnTo: { sceneType: 'episode-runner' } } };
    assert.equal(showsOverEpisode({ overEpisode: true }, w(child)), true);
    assert.equal(showsOverEpisode({ overEpisode: true }, w({ ...child, _ending: true })), false);
    assert.equal(showsOverEpisode({ overEpisode: true }, w({ _sceneType: 'mail-client', params: {} })), false);
    assert.equal(showsOverEpisode({ overEpisode: true }, w({ _sceneType: 'mail-client' })), false);
    assert.equal(showsOverEpisode({ overEpisode: true }, w({ _sceneType: 'osint-browser', params: { returnTo: { sceneType: 'episode-runner' } } })), false);
});

test('a toast held under another minigame releases once the kiosk is back on top, while a plain toast keeps waiting', async () => {
    const appended = [];
    stubDocument(appended);
    window.MinigameFramework = { currentMinigame: null };
    await new Promise((r) => setTimeout(r, 700));   // let toasts held by the first test flush
    appended.length = 0;
    window.MinigameFramework = { currentMinigame: { _sceneType: 'phone-chat' } };
    assert.equal(showNotification('✓ Held task', 'success', 'Task Complete', 0, { overEpisode: true }), null);
    assert.equal(showNotification('Plain item', 'success', 'Item', 0), null);
    assert.equal(appended.length, 0);
    window.MinigameFramework.currentMinigame = { _sceneType: 'episode-runner' };
    await new Promise((r) => setTimeout(r, 1400));
    assert.equal(appended.length, 1, 'only the overEpisode toast came out over the open kiosk');
    window.MinigameFramework.currentMinigame = null;
    await new Promise((r) => setTimeout(r, 1400));
    assert.equal(appended.length, 2, 'the plain toast shows once nothing is open');
});

test('ca07 flags its target ticksOnSend and the result panel drops the reply-ticks sentence for it', () => {
    const erb = readFileSync(join(root, 'scenarios/ca07_voice_ceo/scenario.json.erb'), 'utf8');
    assert.match(erb, /"ticksOnSend": true/);
    const mail = readFileSync(join(js, 'minigames/mail-client/mail-bridge.js'), 'utf8');
    assert.match(mail, /target\?\.ticksOnSend === true/);
});

// ca12 persona R1209 (M1/m3): "Objective Complete!" covered the result headline. While the kiosk shows its debrief
// the completion waits, and shows once the kiosk has closed; every earlier stage still shows it at once.
test('showsOverEpisode holds a completion while the kiosk debrief is on screen, and not on any other stage', () => {
    const w = (m) => ({ MinigameFramework: { currentMinigame: m } });
    const opt = { overEpisode: true };
    assert.equal(showsOverEpisode(opt, w({ _sceneType: 'episode-runner', _debriefShown: false })), true);
    assert.equal(showsOverEpisode(opt, w({ _sceneType: 'episode-runner' })), true);
    assert.equal(showsOverEpisode(opt, w({ _sceneType: 'episode-runner', _debriefShown: true })), false);
});

test('a task toast raised over the debrief is held, and is shown once the kiosk is gone', async () => {
    const appended = [];
    stubDocument(appended);
    window.MinigameFramework = { currentMinigame: { _sceneType: 'episode-runner', _debriefShown: true } };
    assert.equal(showNotification('✓ Work reception', 'success', 'Task Complete', 0, { overEpisode: true }), null, 'held over the debrief');
    assert.equal(appended.length, 0);
    window.MinigameFramework.currentMinigame = null;
    showNotification('✓ Work reception', 'success', 'Task Complete', 0, { overEpisode: true });
    await settle();
    assert.equal(appended.length, 1);
});
