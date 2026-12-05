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
const { showNotification, showsOverEpisode } = await import(dataUrl(notifSrc));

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
    assert.notEqual(showNotification('✓ Send your message', 'success', 'Task Complete', 0, { overEpisode: true }), null);
    assert.equal(appended.length, 1, 'shown while the kiosk is open');
    assert.equal(showNotification('Item Acquired', 'success', 'Item', 0), null, 'a plain toast still waits');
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
    const src = readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8');
    assert.match(src, /'Task Complete', 5000, \{ overEpisode: true \}/);
    assert.match(src, /'Objective Complete!', 5000, \{ overEpisode: true \}/);
});

test('unlock toasts carry overEpisode too: the debrief aim unlock shows at defend-complete, not held to Finish (ca11, ca15)', async () => {
    const src = readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8');
    assert.match(src, /New Objective: \$\{aim\.title\}`, 'info', 'Mission Updated', 5000, \{ overEpisode: true \}/);
    assert.match(src, /New Task: \$\{task\.title\}`, 'info', 'Objective Updated', 5000, \{ overEpisode: true \}/);
    assert.match(src, /\$\{names\}\$\{more\}`, 'info', 'Objective Updated', 5000, \{ overEpisode: true \}/);
    // The held copy was the bug: with the kiosk open the info toast shows at once with the option, waits without it
    const appended = [];
    stubDocument(appended);
    window.MinigameFramework = { currentMinigame: { _sceneType: 'episode-runner' } };
    assert.notEqual(showNotification('New Objective: Go through the debrief', 'info', 'Mission Updated', 0, { overEpisode: true }), null);
    assert.equal(appended.length, 1);
    assert.equal(showNotification('New Objective: Go through the debrief', 'info', 'Mission Updated', 0), null, 'without the option it waits for Finish');
    window.MinigameFramework.currentMinigame = null;
    // Both scenarios use the same pair of mappings, so both get the fix
    for (const id of ['ca11_misdirected_data', 'ca15_shadow_it']) {
        const sc = readFileSync(join(root, 'scenarios', id, 'scenario.json.erb'), 'utf8');
        assert.match(sc, /"unlockAim": "debrief_aim"/, id);
    }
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
