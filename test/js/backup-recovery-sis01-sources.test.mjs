// sis01 backup console, real scenario sources. Gate 11 Dec: (M1) a tester clicked NAS, Cloud,
// Tape, NAS and the result read as cloud; with one driver the committed source is the one
// last selected, so that run is pinned here. (M2) a restore started before isolation told the
// player nothing on the NAS and tape outcome screens; every source now says it will be reinfected.
// Run with: node --test test/js/backup-recovery-sis01-sources.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderScenario } from './helpers/mapping-sim.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');

// Rendered through the validator's ERB path, as the other scenario tests do: a bare `ruby -rjson`
// under CI's active Bundler env raises Gem::LoadError (json version clash).
const { scenario: rendered, error: renderError } = renderScenario('sis01_healthcare');
if (renderError) throw new Error(`sis01 render failed: ${renderError}`);
const consoleObj = rendered.rooms.major_incident_room.objects.find((o) => o.id === 'backup_console');

globalThis.window = {};
const dashes = dataUrl(read('utils/display-dashes.js'));
const escapeUrl = dataUrl(read('utils/escape-html.js'));
let base = read('minigames/framework/base-minigame.js');
base = base.split("'../../utils/display-dashes.js'").join(`'${dashes}'`).split("'../../utils/escape-html.js'").join(`'${escapeUrl}'`);
let src = read('minigames/backup-recovery/backup-recovery-minigame.js');
src = src.split("'../framework/base-minigame.js'").join(`'${dataUrl(base)}'`).split("'../../utils/display-dashes.js'").join(`'${dashes}'`)
    .split("'../../utils/global-condition.js'").join(`'${dataUrl(read('utils/global-condition.js').split("'./parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`))}'`);
// scroll-cue.js has no imports of its own, so its file URL resolves from a data: module
const { BackupRecoveryMinigame } = await import(dataUrl(src.split("'../../utils/scroll-cue.js'").join(`'${pathToFileURL(join(js, 'utils/scroll-cue.js')).href}'`)));

function open(globals) {
    window.gameState = { globalVariables: { ...globals } };
    window.inventory = { items: [] };
    window.eventDispatcher = { emit() {}, on() {}, off() {} };
    window.addNote = () => ({ read: true });
    const mg = Object.create(BackupRecoveryMinigame.prototype);
    Object.assign(mg, {
        container: {}, params: { lockable: { scenarioData: consoleObj } }, selectedSourceId: null, lockedSourceId: null,
        choiceLocked: false, isSubmitting: false, reinfectionDelayMs: 30000, confirmHoldUntil: 0, confirmHoldMs: 750,
        gameContainer: { innerHTML: '', querySelectorAll: () => [], querySelector: () => null },
        gameState: { isActive: true }, render() {}, bindEvents() {}
    });
    mg.rawSources = mg.resolveSources();
    mg.baseSources = mg.rawSources.map((s) => mg.applyWhenAvailable(s));
    mg.view = mg.computeView();
    mg.sources = mg.view.sources;
    return mg;
}
const timers = [];
globalThis.setTimeout = (fn) => { timers.push(fn); return 0; };

test('M1: NAS, Cloud, Tape, NAS then confirm commits the NAS snapshot', () => {
    const mg = open({ nas_integrity_checked: true, network_isolated: true });
    for (const id of ['nas_snapshot', 'cloud_vendor', 'tape_library', 'nas_snapshot']) mg.handleSelect(id);
    assert.equal(mg.getSelectedSource().id, 'nas_snapshot');
    mg.handleConfirm();
    assert.equal(window.gameState.globalVariables.backup_recovery_source, 'nas_snapshot');
    assert.equal(window.gameState.globalVariables.recovery_eta_hours, 5);
    assert.match(mg.gameContainer.innerHTML, /NAS SNAPSHOT \(SUNDAY 21:00\)/);
    assert.doesNotMatch(mg.gameContainer.innerHTML, /VENDOR CLOUD/);
});

for (const id of ['nas_snapshot', 'cloud_vendor', 'tape_library']) {
    test(`M2: ${id} restored before isolation says it will be reinfected`, () => {
        const mg = open({ nas_integrity_checked: true, network_isolated: false });
        mg.handleSelect(id);
        mg.handleConfirm();
        assert.match(mg.gameContainer.innerHTML, /network is not isolated/);
        assert.equal(window.gameState.globalVariables.global_restore_started_on_network, 'open');
        assert.match(mg.gameContainer.innerHTML, /restore to fail/);
        assert.match(mg.gameContainer.innerHTML, /outcome-panel--danger/);
    });
    test(`M2: ${id} restored after isolation carries no warning`, () => {
        const mg = open({ nas_integrity_checked: true, network_isolated: true });
        mg.handleSelect(id);
        mg.handleConfirm();
        assert.doesNotMatch(mg.gameContainer.innerHTML, /not isolated/);
        assert.equal(window.gameState.globalVariables.global_restore_started_on_network, 'isolated');
        assert.doesNotMatch(mg.gameContainer.innerHTML, /restore to fail/);
    });
}

test('the recorded start state survives isolating while the restore runs', () => {
    const mg = open({ nas_integrity_checked: true, network_isolated: false });
    mg.handleSelect('cloud_vendor');
    mg.handleConfirm();
    window.gameState.globalVariables.network_isolated = true;
    assert.equal(window.gameState.globalVariables.global_restore_started_on_network, 'open');
});
