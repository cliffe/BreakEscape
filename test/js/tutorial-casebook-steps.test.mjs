// Tutorial casebook steps (systems/tutorial-casebook.js, wired in tutorial-manager.js and core/game.js):
// open the casebook, read the key, open OSINT, find a clue, see it on the row, found vs hearsay.
// Opt-in from scenario.tutorial.casebook; each step is done by doing it, and steps done early count.
// Run with: node test/js/tutorial-casebook-steps.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
const win = dom.window;
globalThis.window = win;
globalThis.document = win.document;
const store = new Map();
globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
};
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/130.0' }, configurable: true, writable: true });
Object.defineProperty(win, 'innerWidth', { value: 1280, configurable: true });
Object.defineProperty(win, 'innerHeight', { value: 800, configurable: true });
win.matchMedia = () => ({ matches: false });

const cb = (await import(dataUrl(readFileSync(join(js, 'systems/tutorial-casebook.js'), 'utf8')))).default;
const { TutorialManager } = await import(dataUrl(readFileSync(join(js, 'systems/tutorial-manager.js'), 'utf8')
    .split("'../ui/hud-lanes.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8'))}'`)));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SCENARIO = {
    social: {
        deduction: { boardView: 'icons' },
        intelFacts: {
            fact_a: { deduction: { routes: [{ via: 'osint' }] } },
            fact_b: { deduction: { routes: [{ via: 'chat' }] } }
        }
    },
    tutorial: { casebook: true }
};

let syncs = 0;
function reset(scenario = SCENARIO) {
    document.body.innerHTML = '';
    store.clear();
    win.gameScenario = scenario;
    win.gameState = { globalVariables: {} };
    win.stateSync = { sync: () => { syncs++; } };
    win.MinigameFramework = { currentMinigame: null };
    win.inventory = { items: [] };
    win.__tutorialCasebookTracker?.stop?.();
    delete win.__tutorialCasebookTracker;
    win.tutorialCasebook = cb;
}
const g = () => win.gameState.globalVariables;
const openCasebook = () => { win.MinigameFramework.currentMinigame = { _sceneType: 'intel-board', params: { mode: 'deduction' } }; };
const openLaptop = () => { win.MinigameFramework.currentMinigame = { _sceneType: 'container', params: { containerItem: { scenarioData: { laptopDesktop: true } } } }; };
const openOsint = () => { win.MinigameFramework.currentMinigame = { _sceneType: 'osint-browser', params: {} }; };
const closeAll = () => { win.MinigameFramework.currentMinigame = null; };
// The board is drawn in its own host, so the tutorial's overlay on the body stays
const boardHost = () => document.getElementById('board-host')
    || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'board-host' }));
const wideBoard = () => { boardHost().innerHTML = '<div class="ded-icons"></div>'; };
const narrowBoard = (open) => {
    boardHost().innerHTML = `<div class="ded-icons ded-narrow"><button data-control="key-sheet" aria-expanded="${open}">Key</button></div>`;
};

// ---------------------------------------------------------------- config

test('no tutorial.casebook (or enabled false) is no config: the old tutorial is unchanged', () => {
    assert.equal(cb.casebookConfig({}), null);
    assert.equal(cb.casebookConfig({ tutorial: {} }), null);
    assert.equal(cb.casebookConfig({ tutorial: { casebook: false } }), null);
    assert.equal(cb.casebookConfig({ tutorial: { casebook: { enabled: false } } }), null);
});

test('true gives the default words, cultist as the culprit, and the osint-route facts as clues', () => {
    const cfg = cb.casebookConfig(SCENARIO);
    assert.deepEqual(cfg.clueFacts, ['fact_a']);
    assert.equal(cfg.culprit, 'cultist');
    assert.equal(cfg.words.key.text, 'The key shows the signs that give a cultist away.');
    assert.equal(cfg.words.open.title, 'Your casebook');
    assert.equal(cfg.prompt.yes, 'Yes, show me');
    for (const id of cb.STEP_IDS) assert.ok(!/\{culprit\}/.test(JSON.stringify(cfg.words[id])));
});

test('a culprit starting with a vowel takes "an", in the default line and in overrides', () => {
    const words = (casebook) => cb.casebookConfig({ ...SCENARIO, tutorial: { casebook } }).words;
    assert.equal(words({ culprit: 'imposter' }).key.text, 'The key shows the signs that give an imposter away.');
    assert.equal(words({ culprit: 'Informer', steps: { open: { text: 'A {culprit} hides. Data {culprit}.' } } }).open.text,
        'An Informer hides. Data Informer.');
    assert.equal(words({ culprit: 'smuggler' }).key.text, 'The key shows the signs that give a smuggler away.');
});

test('the scenario overrides words, culprit and the counted clues; blanks keep the default', () => {
    const cfg = cb.casebookConfig({
        ...SCENARIO,
        tutorial: { casebook: { clueFacts: ['fact_b', ' '], culprit: 'smuggler', prompt: { title: 'Casebook?' },
            steps: { open: { text: 'Rows for people.', objective: '  ' } } } }
    });
    assert.deepEqual(cfg.clueFacts, ['fact_b']);
    assert.equal(cfg.words.key.text, 'The key shows the signs that give a smuggler away.');
    assert.equal(cfg.words.open.text, 'Rows for people.');
    assert.equal(cfg.words.open.objective, cb.DEFAULT_WORDS.open.objective);
    assert.equal(cfg.prompt.title, 'Casebook?');
    assert.equal(cfg.prompt.no, cb.DEFAULT_WORDS.prompt.no);
});

// ---------------------------------------------------------------- planRun

test('planRun: full before the basics are settled; then prompt, resume or none per game', () => {
    reset();
    const cfg = cb.casebookConfig(SCENARIO);
    assert.equal(cb.planRun(win, cfg, false), 'full');
    assert.equal(cb.planRun(win, null, true), 'none');
    assert.equal(cb.planRun(win, cfg, true), 'prompt');
    cb.markStarted(win);
    assert.equal(cb.planRun(win, cfg, true), 'resume');
    cb.markDone(win);
    assert.equal(cb.planRun(win, cfg, true), 'none');
    reset();
    cb.markDeclined(win);
    assert.equal(cb.planRun(win, cfg, true), 'none');
});

// ---------------------------------------------------------------- the tracker and the steps

test('the tracker writes what it sees into saved globals (opening chat casebook + key counts)', () => {
    reset();
    const cfg = cb.casebookConfig(SCENARIO);
    const t = cb.startTracker(win, cfg, { pollMs: 1e6 });
    t.poll();
    assert.equal(g().engine_tutorial_cb_opened, undefined);
    openCasebook();
    narrowBoard(false);
    t.poll();
    assert.equal(g().engine_tutorial_cb_opened, true);
    assert.equal(g().engine_tutorial_cb_key, undefined, 'a phone with the key sheet shut has not shown the key');
    narrowBoard(true);
    t.poll();
    assert.equal(g().engine_tutorial_cb_key, true);
    openOsint();
    t.poll();
    assert.equal(g().engine_tutorial_cb_osint, true);
    assert.ok(syncs > 0, 'each new flag asks for a sync');
    t.stop();
});

test('steps done early complete at once: open and key from the opening; key needs the casebook closed', () => {
    reset();
    const cfg = cb.casebookConfig(SCENARIO);
    const steps = cb.buildSteps(cfg, { w: win });
    const by = Object.fromEntries(steps.map((s) => [s.casebookStep, s]));
    assert.deepEqual(steps.map((s) => s.casebookStep), cb.STEP_IDS);
    assert.equal(by.open.checkComplete(), false);
    openCasebook();
    wideBoard();
    assert.equal(by.open.checkComplete(), true);
    assert.equal(by.key.checkComplete(), false, 'still open');
    closeAll();
    assert.equal(by.key.checkComplete(), true);
    win.__tutorialCasebookTracker.stop();
});

test('the laptop step is OSINT opened, or the clue already held (found another way)', () => {
    reset();
    const cfg = cb.casebookConfig(SCENARIO);
    const by = Object.fromEntries(cb.buildSteps(cfg, { w: win }).map((s) => [s.casebookStep, s]));
    openLaptop();
    assert.equal(by.laptop.checkComplete(), false);
    closeAll();
    g().se_intel_fact_a = true;
    assert.equal(by.laptop.checkComplete(), true);
    win.__tutorialCasebookTracker.stop();
});

test('the lookup step counts only the listed facts; the review needs the casebook seen with it', () => {
    reset();
    const cfg = cb.casebookConfig(SCENARIO);
    const by = Object.fromEntries(cb.buildSteps(cfg, { w: win }).map((s) => [s.casebookStep, s]));
    g().se_intel_fact_b = true;
    assert.equal(by.lookup.checkComplete(), false, 'fact_b is a chat clue, not a counted one');
    g().se_intel_fact_a = true;
    assert.equal(by.lookup.checkComplete(), true);
    assert.equal(by.review.checkComplete(), false);
    openCasebook();
    wideBoard();
    assert.equal(by.review.checkComplete(), true);
    win.__tutorialCasebookTracker.stop();
});

test('the review also counts the board having shown the clue (ded_seen:)', () => {
    reset();
    const cfg = cb.casebookConfig(SCENARIO);
    const by = Object.fromEntries(cb.buildSteps(cfg, { w: win }).map((s) => [s.casebookStep, s]));
    g().se_intel_fact_a = true;
    g()['ded_seen:fact_a'] = true;
    assert.equal(by.review.checkComplete(), true);
    win.__tutorialCasebookTracker.stop();
});

test('the tutorial grants nothing: the steps only read globals the player wrote', () => {
    reset();
    const cfg = cb.casebookConfig(SCENARIO);
    const steps = cb.buildSteps(cfg, { w: win });
    openCasebook(); wideBoard();
    for (const s of steps) s.checkComplete();
    closeAll();
    for (const s of steps) s.checkComplete();
    assert.ok(Object.keys(g()).every((k) => k.startsWith('engine_tutorial_cb_')), Object.keys(g()).join(','));
    win.__tutorialCasebookTracker.stop();
});

test('targetFor: the HUD casebook button, the laptop slot, the OSINT icon, the shut Key bar', () => {
    reset();
    document.body.innerHTML = '<button id="hud-casebook-button"></button><div id="slot"><img id="laptop"></div>';
    const laptop = document.getElementById('laptop');
    laptop.scenarioData = { laptopDesktop: true };
    win.inventory = { items: [laptop] };
    assert.equal(cb.targetFor('open', win)?.id, 'hud-casebook-button');
    assert.equal(cb.targetFor('laptop', win)?.id, 'slot');
    assert.equal(cb.targetFor('hearsay', win), null);
    openLaptop();
    document.body.insertAdjacentHTML('beforeend', '<div class="desktop-icon" data-laptop-app="osint-browser"></div>');
    assert.equal(cb.targetFor('laptop', win)?.dataset.laptopApp, 'osint-browser');
    assert.equal(cb.targetFor('open', win), null, 'no HUD target under a scene');
    openCasebook();
    narrowBoard(false);
    assert.equal(cb.targetFor('key', win)?.dataset.control, 'key-sheet');
    narrowBoard(true);
    assert.equal(cb.targetFor('key', win), null);
});

test('the laptop desktop marks each app icon with data-laptop-app (the stable hook)', () => {
    const src = readFileSync(join(js, 'minigames/container/container-minigame.js'), 'utf8');
    assert.match(src, /icon\.dataset\.laptopApp = item\.laptopApp\.kind/);
});

// ---------------------------------------------------------------- TutorialManager runs

test('a full run appends the six steps after the basics; a casebook-only run has just the six', () => {
    reset();
    const t = new TutorialManager();
    t.start(() => {});
    assert.deepEqual(t.steps.slice(-6).map((s) => s.casebookStep), cb.STEP_IDS);
    assert.ok(t.steps.length > 6);
    t.skip();
    reset();
    const u = new TutorialManager();
    u.start(() => {}, { casebookOnly: true });
    assert.equal(u.steps.length, 6);
    u.skip();
    reset({ social: {} });
    const v = new TutorialManager();
    v.start(() => {});
    assert.ok(v.steps.every((s) => !s.casebookStep), 'no config: the old steps only');
    v.skip();
});

test('done-early steps skip on, a done step moves on by itself, highlight and layer follow', async () => {
    reset();
    document.body.innerHTML = '<button id="hud-casebook-button"></button>';
    g().engine_tutorial_cb_opened = true;
    g().engine_tutorial_cb_key = true;
    const t = new TutorialManager();
    t.start(() => {}, { casebookOnly: true });
    assert.equal(t.steps[0].casebookStep, 'open');
    await sleep(350);
    assert.equal(t.steps[t.currentStep].casebookStep, 'laptop', 'open and key were done by the opening');
    assert.equal(g().engine_tutorial_cb_started, true);
    // the laptop: OSINT opened -> done, shown over the scene as the strip, then on after 800 ms
    openOsint();
    await sleep(250);
    const overlay = document.querySelector('.tutorial-overlay');
    assert.ok(overlay.classList.contains('tutorial-over-minigame'));
    assert.ok(overlay.classList.contains('tutorial-compact'));
    assert.equal(overlay.dataset.place, 'bottom');
    assert.equal(t.steps[t.currentStep].casebookStep, 'laptop');
    await sleep(900);
    assert.equal(t.steps[t.currentStep].casebookStep, 'lookup');
    // the player closes OSINT without a clue: nothing is stuck, the step waits
    closeAll();
    await sleep(250);
    assert.ok(!overlay.classList.contains('tutorial-over-minigame'));
    g().se_intel_fact_a = true;   // found (here or by another route)
    await sleep(1100);
    assert.equal(t.steps[t.currentStep].casebookStep, 'review');
    await sleep(150);
    assert.ok(document.getElementById('hud-casebook-button').classList.contains('tutorial-target'));
    openCasebook();
    wideBoard();
    await sleep(1100);
    assert.equal(t.steps[t.currentStep].casebookStep, 'hearsay');
    assert.equal(document.querySelectorAll('.tutorial-target').length, 0);
    await sleep(250);
    assert.equal(t.stepReady, true, 'the closing line waits for Continue');
    t.nextStep();
    assert.equal(t.active, false);
    assert.equal(g().engine_tutorial_cb_done, true);
    assert.ok(!document.body.classList.contains('tutorial-strip-over-minigame'));
});

test('Skip at a casebook step ends it for this game and clears the highlight', async () => {
    reset();
    document.body.innerHTML = '<button id="hud-casebook-button"></button>';
    const t = new TutorialManager();
    t.start(() => {}, { casebookOnly: true });
    await sleep(250);
    assert.ok(document.getElementById('hud-casebook-button').classList.contains('tutorial-target'));
    t.skip();
    assert.equal(g().engine_tutorial_cb_done, true);
    assert.equal(document.querySelectorAll('.tutorial-target').length, 0);
    assert.equal(cb.planRun(win, cb.casebookConfig(SCENARIO), true), 'none');
});

test('the first casebook step of a full run settles the basics, so a reload resumes', () => {
    reset();
    const t = new TutorialManager();
    t.start(() => {});
    const first = t.steps.findIndex((s) => s.casebookStep);
    t.showStep(first);
    assert.equal(t.hasCompletedTutorial(), true);
    assert.equal(cb.planRun(win, cb.casebookConfig(SCENARIO), true), 'resume');
    t.skip();
});

test('relaunch starts the casebook steps again', () => {
    reset();
    cb.markDone(win);
    const t = new TutorialManager();
    t.start(() => {});
    t.relaunch();
    assert.equal(g().engine_tutorial_cb_done, false);
    assert.ok(t.steps.some((s) => s.casebookStep));
    t.skip();
});

test('the casebook prompt uses its own words as text and "No" leaves the basics answer alone', async () => {
    reset();
    const t = new TutorialManager();
    const words = { title: '<b>Casebook</b>', text: 'Look?', yes: 'Yes', no: 'No' };
    const answer = t.showTutorialPrompt({ words });
    const modal = document.querySelector('.tutorial-prompt-modal');
    assert.equal(modal.querySelector('h2').textContent, '<b>Casebook</b>');
    assert.equal(modal.querySelector('b'), null);
    document.getElementById('tutorial-no').click();
    assert.equal(await answer, false);
    assert.equal(t.hasDeclinedTutorial(), false);
});

test('waitUntilClear resolves after the block lifts and stays clear', async () => {
    const t = new TutorialManager();
    let blocked = true;
    let done = false;
    t.waitUntilClear(() => blocked, { pollMs: 10, clearPolls: 2 }).then(() => { done = true; });
    await sleep(40);
    assert.equal(done, false);
    blocked = false;
    await sleep(60);
    assert.equal(done, true);
});

test('game.js imports the module and branches on planRun; CSS has the frame, layer and no blink when reduced', () => {
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    assert.match(game, /import tutorialCasebook from '\.\.\/systems\/tutorial-casebook\.js'/);
    assert.match(game, /tutorialCasebook\.planRun\(window, casebookCfg, basicsSettled\)/);
    assert.match(game, /tutorialCasebook\.startTracker\(window, casebookCfg\)/);
    const css = readFileSync(join(here, '../../public/break_escape/css/tutorial.css'), 'utf8');
    assert.match(css, /\.tutorial-target \{[^}]*outline: 2px solid/);
    assert.match(css, /\.tutorial-overlay\.tutorial-over-minigame \{\s*z-index: 1550;/);
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    assert.match(reduced, /\.tutorial-target \{\s*animation: none !important;/);
    assert.ok(!/\.tutorial-target[^{]*\{[^}]*border-radius/.test(css));
});
