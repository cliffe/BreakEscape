// The objectives panel is hidden while the ending overlays are up and restored on a non-final close.
// Success screen: real source in jsdom. Credits / mission-over overlay (bond-visualiser.js): by source.
// Run with: node --test test/js/ending-hides-objectives-panel.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'ending-panel-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['ui/success-screen.js', 'utils/display-dashes.js', 'utils/desktop-app.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
console.log = () => {};
const S = await import(pathToFileURL(join(dir, 'ui/success-screen.js')));

test('success screen hides the objectives panel on open and shows it on close', () => {
    const calls = [];
    window.objectivesPanel = { hide: () => calls.push('hide'), show: () => calls.push('show') };
    window.MinigameFramework = { currentMinigame: null };
    window.player = { disableMovement: false };
    window.breakEscapeConfig = {};
    S._resetSuccessScreen();
    S.showSuccessScreen({ title: 'Done', body: 'x' }, { idleMs: 1000, pollMs: 250, schedule: (fn) => fn() });
    assert.ok(document.getElementById(S.SUCCESS_SCREEN_ID));
    assert.deepEqual(calls, ['hide']);
    S.closeSuccessScreen();
    assert.deepEqual(calls, ['hide', 'show']);
    S.closeSuccessScreen();   // not open: no second show
    assert.deepEqual(calls, ['hide', 'show']);
});

test('success screen without an objectives panel still opens', () => {
    delete window.objectivesPanel;
    S._resetSuccessScreen();
    S.showSuccessScreen({ title: 'Done' }, { idleMs: 1000, pollMs: 250, schedule: (fn) => fn() });
    assert.ok(document.getElementById(S.SUCCESS_SCREEN_ID));
    S.closeSuccessScreen();
});

const vis = readFileSync(join(js, 'music/bond-visualiser.js'), 'utf8');
const open = vis.match(/function _open_overlay\(opts = \{\}\) \{[\s\S]*?\n\}\n/)[0];
const close = vis.match(/function _close_overlay\(\) \{[\s\S]*?\n\}\n/)[0];

test('credits / mission-over open hides the panel, before the credits hold starts', () => {
    const hide = open.indexOf("if (opts.credits?.length || opts.missionOver) {");
    assert.ok(hide > 0);
    assert.match(open.slice(hide, hide + 500), /window\.objectivesPanel\.hide\(\)/);
    assert.ok(hide < open.indexOf('_showCreditsHold('), 'hidden before the hold shows');
    assert.ok(hide < open.indexOf('_startCredits(opts.credits)'));
});
test('a non-final close restores the panel; a mission-over close returns early and does not', () => {
    assert.match(close, /window\.objectivesPanel\?\.show\?\.\(\)/);
    assert.ok(close.indexOf('if (_disableClose || _missionOver) return;') < close.indexOf('objectivesPanel'));
});

test('CA conclusion path leaves the objectives panel up (its X hands the way out to the panel button)', () => {
    const calls = [];
    window.objectivesPanel = { hide: () => calls.push('hide'), show: () => calls.push('show') };
    window.MinigameFramework = { currentMinigame: null };
    window.player = { disableMovement: false };
    window.breakEscapeConfig = { missionTitleStyle: 'ca' };
    let ca = 0;
    window.endingCheck = { showCaEnd: () => { ca++; } };
    S._resetSuccessScreen();
    S.showSuccessScreen({ title: 'Done' }, { idleMs: 1000, pollMs: 250, schedule: (fn) => fn() });
    assert.equal(ca, 1, 'the CA screen took over');
    assert.deepEqual(calls, [], 'no hide, no show');
    delete window.endingCheck;
    window.breakEscapeConfig = {};
});
test('closing the success screen restores the panel only when this screen hid it', () => {
    const calls = [];
    window.objectivesPanel = { hide: () => calls.push('hide'), show: () => calls.push('show') };
    S._resetSuccessScreen();
    S.closeSuccessScreen();
    assert.deepEqual(calls, [], 'nothing open, nothing restored');
});
test('the overlay restores the panel only when it hid it (flag in the source)', () => {
    assert.match(vis, /let _panelHiddenHere = false/);
    assert.match(open, /_panelHiddenHere = true;/);
    assert.match(close, /if \(_panelHiddenHere\) \{\s*_panelHiddenHere = false;[\s\S]*?show\?\.\(\)/);
});

// A reload of a finished mission: the ending overlay opens before game.js's dynamic import has built
// the panel. The overlay leaves a note, game.js applies it when it builds the panel.
test('success screen opened before the panel exists leaves a note; closing it clears the note', () => {
    delete window.objectivesPanel;
    delete window.__objectivesPanelHideWanted;
    S._resetSuccessScreen();
    S.showSuccessScreen({ title: 'Done' }, { idleMs: 1000, pollMs: 250, schedule: (fn) => fn() });
    assert.equal(window.__objectivesPanelHideWanted, true);
    S.closeSuccessScreen();
    assert.equal(window.__objectivesPanelHideWanted, false);
});
test('game.js hides a panel it builds while an ending overlay is waiting; the credits overlay leaves the same note', async () => {
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    assert.match(game, /import \{ applyPanelHideNote \} from '\.\.\/ui\/objectives-panel-hide-note\.js'/);
    const built = game.indexOf('window.objectivesPanel = new module.ObjectivesPanel(window.objectivesManager);');
    assert.ok(built > 0);
    assert.match(game.slice(built, built + 500), /applyPanelHideNote\(window\.objectivesPanel\);/);
    assert.match(open, /else window\.__objectivesPanelHideWanted = true;/);
    assert.match(close, /window\.__objectivesPanelHideWanted = false;/);
});

// Behaviour of the half game.js runs (applyPanelHideNote is the helper game.js calls after building the panel).
const note = join(dir, 'ui/objectives-panel-hide-note.js');
mkdirSync(dirname(note), { recursive: true });
writeFileSync(note, readFileSync(join(js, 'ui/objectives-panel-hide-note.js'), 'utf8'));
const { applyPanelHideNote } = await import(pathToFileURL(note));
const fakePanel = () => { const calls = []; return { calls, hide: () => calls.push('hide'), show: () => calls.push('show') }; };
const open1 = () => S.showSuccessScreen({ title: 'Done' }, { idleMs: 1000, pollMs: 250, schedule: (fn) => fn() });

test('a panel built after the ending overlay opened starts hidden, and the close shows it again', () => {
    delete window.objectivesPanel;
    delete window.__objectivesPanelHideWanted;
    S._resetSuccessScreen();
    open1();
    const panel = fakePanel();
    window.objectivesPanel = panel;            // game.js: window.objectivesPanel = new ObjectivesPanel(...)
    assert.equal(applyPanelHideNote(window.objectivesPanel), true);
    assert.deepEqual(panel.calls, ['hide']);
    S.closeSuccessScreen();
    assert.deepEqual(panel.calls, ['hide', 'show']);
    assert.equal(window.__objectivesPanelHideWanted, false);
});
test('a panel built after the overlay closed is not hidden (the note is cleared on close)', () => {
    delete window.objectivesPanel;
    S._resetSuccessScreen();
    open1();
    S.closeSuccessScreen();
    const panel = fakePanel();
    window.objectivesPanel = panel;
    assert.equal(applyPanelHideNote(window.objectivesPanel), false);
    assert.deepEqual(panel.calls, []);
});
test('a panel built with no overlay and no note is not hidden; a missing panel is ignored', () => {
    delete window.__objectivesPanelHideWanted;
    const panel = fakePanel();
    assert.equal(applyPanelHideNote(panel), false);
    assert.deepEqual(panel.calls, []);
    window.__objectivesPanelHideWanted = true;
    assert.equal(applyPanelHideNote(null), false);
    delete window.__objectivesPanelHideWanted;
});
