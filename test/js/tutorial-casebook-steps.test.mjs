// Tutorial casebook steps (systems/tutorial-casebook.js, wired in tutorial-manager.js and core/game.js):
// open the casebook, read the key, open OSINT, find a clue, see it on the row and what its marks mean.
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

// What the server sends as a game starts: no unearned facts (and no se_intel_ global)
const SCENARIO = {
    social: { deduction: { boardView: 'icons' }, intelFacts: {} },
    tutorial: { casebook: { clueFacts: ['fact_a'] } }
};
// `casebook: true` as the page gets it: the server has stripped the unearned OSINT fact, so no clue is named
// (the validator makes this an error: test/scripts/casebook_tutorial_validator_test.rb)
const UNNAMED = {
    social: { deduction: { boardView: 'icons' }, intelFacts: {} },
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

test('true gives the default words and cultist as the culprit, and no clue: only named facts count', () => {
    const cfg = cb.casebookConfig(UNNAMED);
    assert.deepEqual(cfg.clueFacts, []);
    const authored = { ...UNNAMED, social: { intelFacts: { fact_a: { deduction: { routes: [{ via: 'osint' }] } } } } };
    assert.deepEqual(cb.casebookConfig(authored).clueFacts, [], 'no guessing from facts, even when the page holds one');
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
    assert.equal(cb.planRun(win, cfg, false), 'resume', 'mid-steps reload before the basics');
    cb.markDone(win);
    assert.equal(cb.planRun(win, cfg, true), 'none');
    assert.equal(cb.planRun(win, cfg, false), 'resume', 'a reload in the basics after the casebook steps does not ask again');
    reset();
    cb.markDeclined(win);
    assert.equal(cb.planRun(win, cfg, true), 'none');
    assert.equal(cb.planRun(win, cfg, false), 'full', 'never started: the usual question');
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
    assert.equal(by.laptop.checkComplete(), false);
    openLaptop();
    assert.equal(by.laptop.checkComplete(), true);
    assert.equal(by.osint.checkComplete(), false);
    closeAll();
    g().se_intel_fact_a = true;
    assert.equal(by.osint.checkComplete(), true);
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
    assert.equal(by.review.checkComplete(), false, 'open on the clue: its words show');
    closeAll();
    assert.equal(by.review.checkComplete(), true);
    win.__tutorialCasebookTracker.stop();
});

test('the review needs the casebook open on the clue during the step, then closed', () => {
    reset();
    const cfg = cb.casebookConfig(SCENARIO);
    const by = Object.fromEntries(cb.buildSteps(cfg, { w: win }).map((s) => [s.casebookStep, s]));
    g().se_intel_fact_a = true;
    g()['ded_seen:fact_a'] = true;
    assert.equal(by.review.checkComplete(), false, 'the board seen before the step does not count');
    assert.equal(by.review.live().objective, 'Open your casebook.');
    openLaptop();
    assert.equal(by.review.live().objective, 'Close the laptop, then open your casebook.');
    closeAll();
    openCasebook(); wideBoard();
    assert.equal(by.review.checkComplete(), false);
    assert.match(by.review.live().instruction, /a pencil mark means someone told you, and it may be wrong/);
    assert.equal(by.review.live().objective, "Close the casebook to go on.");
    closeAll();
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
    assert.equal(cb.targetFor('osint', win)?.dataset.laptopApp, 'osint-browser');
    assert.equal(cb.targetFor('open', win), null, 'no HUD target under a scene');
    openCasebook();
    narrowBoard(false);
    assert.equal(cb.targetFor('key', win)?.dataset.control, 'key-sheet');
    narrowBoard(true);
    assert.equal(cb.targetFor('key', win), null);
    g().engine_tutorial_cb_key = true;
    narrowBoard(false);   // read and shut again
    assert.equal(cb.targetFor('key', win), null, 'no highlight once read');
});

test('with no HUD casebook button (the bag keeps the casebook in its kit row), the held casebook\'s slot is the target', () => {
    reset();
    document.body.innerHTML = '<div id="kit-casebook"><img id="casebook"></div><div id="kit-laptop"><img id="laptop"></div>';
    const book = document.getElementById('casebook');
    book.scenarioData = { type: 'case-file', minigameData: { mode: 'deduction' } };
    const laptop = document.getElementById('laptop');
    laptop.scenarioData = { laptopDesktop: true };
    win.inventory = { items: [laptop, book] };
    assert.equal(cb.targetFor('open', win)?.id, 'kit-casebook');
    assert.equal(cb.targetFor('key', win)?.id, 'kit-casebook', 'the key step, casebook shut, points at it too');
    assert.equal(cb.targetFor('review', win)?.id, 'kit-casebook');
    book.scenarioData = { type: 'case-file', minigameData: { mode: 'notes' } };
    assert.equal(cb.targetFor('open', win), null, 'a case file that is not the deduction casebook is never the target');
});

test('the laptop desktop marks each app icon with data-laptop-app (the stable hook)', () => {
    const src = readFileSync(join(js, 'minigames/container/container-minigame.js'), 'utf8');
    assert.match(src, /icon\.dataset\.laptopApp = item\.laptopApp\.kind/);
});

// ---------------------------------------------------------------- TutorialManager runs

const progress = () => document.querySelector('.tutorial-progress').textContent;

test('a full run puts the casebook steps before the basics; a casebook-only run has just them', () => {
    reset();
    const t = new TutorialManager();
    t.start(() => {});
    assert.deepEqual(t.steps.slice(0, cb.STEP_IDS.length).map((s) => s.casebookStep), cb.STEP_IDS);
    assert.ok(t.steps.length > cb.STEP_IDS.length);
    t.skip();
    reset();
    const u = new TutorialManager();
    u.start(() => {}, { casebookOnly: true });
    assert.equal(u.steps.length, cb.STEP_IDS.length);
    u.skip();
    reset({ social: {} });
    const v = new TutorialManager();
    v.start(() => {});
    assert.ok(v.steps.every((s) => !s.casebookStep), 'no config: the old steps only');
    assert.match(progress(), /^Step 1 of /);
    v.skip();
});

test('steps done early are left out of the count; four clue steps after the opening, the last ends on closing the casebook', async () => {
    reset();
    document.body.innerHTML = '<button id="hud-casebook-button"></button>';
    g().engine_tutorial_cb_opened = true;
    g().engine_tutorial_cb_key = true;
    const t = new TutorialManager();
    t.start(() => {}, { casebookOnly: true });
    const id = () => t.steps[t.currentStep].casebookStep;
    assert.equal(id(), 'laptop', 'open and key were done by the opening');
    assert.equal(progress(), 'Step 1 of 5');
    assert.equal(g().engine_tutorial_cb_started, true);
    openLaptop();
    await sleep(1100);
    assert.equal(id(), 'osint');
    assert.equal(progress(), 'Step 2 of 5');
    openOsint();
    await sleep(250);
    const overlay = document.querySelector('.tutorial-overlay');
    assert.ok(overlay.classList.contains('tutorial-over-minigame'));
    assert.ok(overlay.classList.contains('tutorial-compact'));
    assert.equal(overlay.dataset.place, 'bottom');
    await sleep(900);
    assert.equal(id(), 'lookup');
    assert.equal(progress(), 'Step 3 of 5');
    // the player closes OSINT without a clue: nothing is stuck, the step waits
    closeAll();
    await sleep(250);
    assert.ok(!overlay.classList.contains('tutorial-over-minigame'));
    g().se_intel_fact_a = true;   // found (here or by another route)
    await sleep(1100);
    assert.equal(id(), 'review');
    assert.equal(progress(), 'Step 4 of 5');
    await sleep(150);
    assert.ok(document.getElementById('hud-casebook-button').classList.contains('tutorial-target'));
    openCasebook();
    wideBoard();
    await sleep(250);
    assert.equal(id(), 'review', 'the step stays while the casebook is open');
    assert.match(document.querySelector('.tutorial-short').textContent, /Solid means you found it/);
    assert.equal(progress(), 'Step 5 of 5', 'the second panel of the review has its own number');
    assert.match(document.querySelector('.tutorial-short').textContent, /Close the casebook to go on\.$/);
    await sleep(1100);
    assert.equal(id(), 'review');
    closeAll();
    await sleep(1100);
    assert.equal(t.active, false);
    assert.equal(g().engine_tutorial_cb_done, true);
    assert.ok(!document.body.classList.contains('tutorial-strip-over-minigame'));
});

test('a clue found before being asked leaves the laptop and lookup steps out', () => {
    reset();
    g().engine_tutorial_cb_opened = true;
    g().engine_tutorial_cb_key = true;
    g().se_intel_fact_a = true;
    const t = new TutorialManager();
    t.start(() => {}, { casebookOnly: true });
    assert.equal(t.steps[t.currentStep].casebookStep, 'review');
    assert.equal(progress(), 'Step 1 of 2');
    t.skip();
});

test('the basics follow the clue steps; reaching them marks the casebook part done', () => {
    reset();
    const t = new TutorialManager();
    t.start(() => {});
    const basic = t.steps.findIndex((s) => !s.casebookStep);
    t.showStep(basic);
    assert.equal(g().engine_tutorial_cb_done, true);
    assert.equal(t.hasCompletedTutorial(), false, 'the basics are still under way');
    t.skip();
    const u = new TutorialManager();
    u.start(() => {});
    assert.ok(u.steps.every((s) => !s.casebookStep), 'done in this game: not shown again');
    u.skip();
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

test('the first casebook step leaves the basics owed, so a reload resumes with both', () => {
    reset();
    const t = new TutorialManager();
    t.start(() => {});
    assert.equal(t.hasCompletedTutorial(), false);
    assert.equal(cb.planRun(win, cb.casebookConfig(SCENARIO), false), 'resume');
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

test('the step total holds for the whole run, and the casebook steps end on the review', async () => {
    reset();
    const t = new TutorialManager();
    t.start(() => {});
    const total = runList(t).length + 1;   // the review's two panels
    assert.equal(progress(), `Step 1 of ${total}`);
    g().se_intel_fact_a = true;   // the clue arrives early: three steps are now done
    t.showStep(1);
    assert.equal(progress(), `Step 2 of ${total}`);
    t.showStep(2);
    assert.equal(t.steps[t.currentStep].casebookStep, 'review');
    assert.equal(progress(), `Step 6 of ${total}`);
    assert.ok(!t.steps.some((s) => s.manual || s.casebookStep === 'hearsay'), 'no step waits on Continue alone');
    t.showStep(t.steps.length - 1);
    assert.equal(progress(), `Step ${total} of ${total}`);
    t.skip();
    reset();
    const u = new TutorialManager();
    u.start(() => {}, { casebookOnly: true });
    assert.equal(u.steps.at(-1).casebookStep, 'review', 'the last step ends on closing the casebook');
    u.skip();
});

test('a reload keeps the step number and the total; a relaunch clears the saved count', () => {
    reset();
    const t = new TutorialManager();
    t.start(() => {});
    const total = runList(t).length + 1;   // the review's two panels
    const saved = g().engine_tutorial_cb_count;
    assert.equal(saved.split('|').length, total);
    assert.equal(progress(), `Step 1 of ${total}`);
    t.skip();
    reset();
    // the reload: open and key are done, the count comes back with the progress
    g().engine_tutorial_cb_count = saved;
    g().engine_tutorial_cb_started = true;
    g().engine_tutorial_cb_opened = true;
    g().engine_tutorial_cb_key = true;
    const u = new TutorialManager();
    u.start(() => {});
    assert.equal(u.steps[u.currentStep].casebookStep, 'laptop');
    assert.equal(progress(), `Step 3 of ${total}`);
    u.skip();
    cb.resetProgress(win);
    assert.equal(g().engine_tutorial_cb_count, false);
    win.__tutorialCasebookTracker?.stop?.();
});

test('casebook runs: walk and talk in one step, then combat, each moving on by itself; the strip clears the top bar', () => {
    reset();
    const t = new TutorialManager();
    t.start(() => {});
    const basics = t.steps.filter((s) => !s.casebookStep);
    assert.deepEqual(basics.map((s) => s.title), BASICS);
    assert.ok(basics.every((s) => s.autoAdvance));
    t.playerMoved = true;
    assert.equal(basics[0].checkComplete(), false);
    t.playerInteracted = true;
    assert.equal(basics[0].checkComplete(), true);
    t.skip();
    reset({ social: {} });
    const u = new TutorialManager();
    u.start(() => {});
    assert.ok(u.steps.some((s) => s.title === 'Running'), 'no casebook config: the full basics');
    assert.ok(u.steps.every((s) => !s.autoAdvance));
    u.skip();
    const css = readFileSync(new URL('../../public/break_escape/css/tutorial.css', import.meta.url), 'utf8');
    assert.match(css, /top: calc\(4px \+ var\(--tutorial-top-clear, 0px\)\)/);
});

test('the first prompt says it covers the casebook and laptop, only when they are to come', () => {
    const text = (scenario, prepare = () => {}) => {
        reset(scenario);
        prepare();
        new TutorialManager().showTutorialPrompt();
        return document.querySelector('.tutorial-prompt-modal p').textContent;
    };
    const basics = 'Would you like to go through a quick tutorial to learn the basic controls?';
    assert.match(text(), /basic controls, your casebook and your laptop\?$/);
    assert.equal(text({}), basics);
    assert.equal(text(undefined, () => cb.markDone(win)), basics, 'casebook part already done');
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

test('targetFor review: under the laptop or OSINT it points at that scene\'s X, then the casebook button', () => {
    reset();
    document.body.innerHTML = '<button id="hud-casebook-button"></button><div id="scene"><button class="minigame-close-button">x</button></div>';
    const x = document.querySelector('.minigame-close-button');
    for (const open of [openLaptop, openOsint]) {
        open();
        win.MinigameFramework.currentMinigame.container = document.getElementById('scene');
        assert.equal(cb.targetFor('review', win), x);
    }
    closeAll();
    assert.equal(cb.targetFor('review', win)?.id, 'hud-casebook-button');
});

test('on a phone the key counts only once its sheet is open, even before the board is sized', () => {
    reset();
    openCasebook();
    document.body.classList.add('hud-compact');
    wideBoard();
    assert.equal(cb.keyVisible(win), false);
    narrowBoard(false);
    assert.equal(cb.keyVisible(win), false);
    narrowBoard(true);
    assert.equal(cb.keyVisible(win), true);
    document.body.classList.remove('hud-compact');
});

test('the book has its key behind the Key tab at every size: it counts once open, and the tab is the target until then', () => {
    reset();
    openCasebook();
    const book = (open) => { boardHost().innerHTML = `<div class="ded-icons ded-book"><button data-control="key-sheet" aria-expanded="${open}">Key</button></div>`; };
    book(false);
    assert.equal(cb.keyVisible(win), false);
    assert.equal(cb.targetFor('key', win)?.dataset.control, 'key-sheet');
    book(true);
    assert.equal(cb.keyVisible(win), true);
    assert.equal(cb.targetFor('key', win), null);
});

test("a scenario's own key-step objective is kept on the book, unless it gives one for the book", () => {
    const key = (step) => cb.casebookConfig({ tutorial: { casebook: { steps: { key: step } } } }).words.key;
    assert.equal(key({}).objectiveBook, cb.DEFAULT_WORDS.key.objectiveBook);
    assert.equal(key({ title: 'The signs' }).objectiveBook, cb.DEFAULT_WORDS.key.objectiveBook);
    assert.equal(key({ objective: 'Read the signs.' }).objectiveBook, undefined);
    assert.equal(key({ objective: 'Read the signs.', objectiveBook: 'Open the tab.' }).objectiveBook, 'Open the tab.');
});

test('a key sheet counts as it opens, however soon it is shut; not once the steps are settled', () => {
    reset();
    cb.noteKeyShown(win);
    assert.equal(g().engine_tutorial_cb_key, true, 'no poll needed');
    reset();
    cb.markDeclined(win);
    cb.noteKeyShown(win);
    assert.equal(g().engine_tutorial_cb_key, undefined);
    reset({ social: {} });
    cb.noteKeyShown(win);
    assert.equal(g().engine_tutorial_cb_key, undefined, 'no config: nothing written');
});

// Casebook runs keep short basics: walking and talking in one step, then Combat
const BASICS = ['Walk and talk', 'Combat Mode'];
// The steps the player will be walked through, in order
const runList = (t) => t.steps.filter((s) => !t.stepAlreadyDone(s)).map((s) => s.casebookStep || s.title);
const started = (opts, prepare = () => {}) => {
    reset();
    prepare();
    const t = new TutorialManager();
    t.start(() => {}, opts);
    const list = runList(t);
    t.skip();
    return list;
};

test('server start state: a new player, a returning player and a clue holder each get the clue steps', () => {
    const all = ['open', 'key', 'laptop', 'osint', 'lookup', 'review'];
    assert.deepEqual(started(), [...all, ...BASICS], 'new player');
    assert.deepEqual(started({ casebookOnly: true }), all, 'returning player: casebook only');
    assert.deepEqual(started(undefined, () => { g().se_intel_fact_a = true; }),
        ['open', 'key', 'review', ...BASICS], 'already holds the clue');
});

test('the clue steps are passed over only when no clue is counted', () => {
    reset({ social: { intelFacts: {} }, tutorial: { casebook: true } });
    const ids = cb.buildSteps(cb.casebookConfig(win.gameScenario), { w: win }).map((s) => s.casebookStep);
    assert.deepEqual(ids, ['open', 'key'], 'no "Found or heard" before the player knows there are clues');
});

test('no highlight comes back during the "Done" pause', async () => {
    reset();
    document.body.innerHTML = '<button id="hud-casebook-button"></button>';
    g().engine_tutorial_cb_opened = true;
    const t = new TutorialManager();
    t.start(() => {}, { casebookOnly: true });
    openCasebook(); wideBoard();
    await sleep(350);
    closeAll();   // the key step is now done, and its target would be the HUD button again
    await sleep(400);
    assert.equal(t.steps[t.currentStep].casebookStep, 'key', 'still in the pause');
    assert.equal(document.querySelectorAll('.tutorial-target').length, 0);
    t.skip();
});

test('the timer stops once everything it records is recorded, even with no answer to the prompt', () => {
    reset();
    const t = cb.startTracker(win, cb.casebookConfig(SCENARIO), { pollMs: 1e6 });
    openCasebook(); wideBoard(); t.poll();
    openLaptop(); t.poll();
    assert.notEqual(t.timer, null, 'OSINT still to see');
    openOsint(); t.poll();
    assert.equal(t.timer, null);
});

test('a relaunch syncs the cleared flags and watches again', async () => {
    reset();
    cb.markDone(win);
    const t = cb.startTracker(win, cb.casebookConfig(SCENARIO), { pollMs: 10 });
    assert.equal(t.timer, null);
    const before = syncs;
    cb.resetProgress(win);
    assert.ok(syncs > before);
    openOsint();
    await sleep(60);
    assert.equal(g().engine_tutorial_cb_osint, true, 'seen with no step polling');
    t.stop();
});

test('a relaunch in a game without the setting forces no sync', () => {
    reset({});
    const before = syncs;
    cb.resetProgress(win);
    assert.equal(syncs, before);
});

// game.js's checkAndShowTutorial, run as written with its five dependencies handed in
async function runGameCheck({ scenario = SCENARIO, globals = {}, basics = false, yes = false } = {}) {
    reset(scenario);
    Object.assign(g(), globals);
    const src = readFileSync(join(js, 'core/game.js'), 'utf8').match(/async function checkAndShowTutorial\(\) \{[\s\S]*?\n\}\n/)[0];
    const calls = [];
    const manager = {
        active: false,
        hasCompletedTutorial: () => basics,
        hasDeclinedTutorial: () => false,
        waitUntilClear: async () => { calls.push('wait'); },
        showTutorialPrompt: async ({ words }) => { calls.push(words ? `ask:${words.title}` : 'ask'); return yes; },
        start: (done, opts) => { calls.push(opts ? `start:${opts.casebookOnly}` : 'start'); }
    };
    await new Function('window', 'shouldShowTutorialPrompt', 'getTutorialManager', 'openingScreenUp', 'tutorialCasebook',
        `${src}; return checkAndShowTutorial();`)(win, () => true, () => manager, () => false, cb);
    win.__tutorialCasebookTracker?.stop();
    return { calls, declined: g().engine_tutorial_cb_declined === true };
}

test('game.js: resume, the casebook prompt, none and the full prompt each do their own thing', async () => {
    const started = { engine_tutorial_cb_started: true };
    assert.deepEqual((await runGameCheck({ globals: started, basics: true })).calls, ['wait', 'start:true']);
    assert.deepEqual((await runGameCheck({ globals: started })).calls, ['wait', 'start:false']);
    assert.deepEqual(await runGameCheck({ basics: true, yes: true }), { calls: ['ask:Your casebook', 'start:true'], declined: false });
    assert.deepEqual(await runGameCheck({ basics: true }), { calls: ['ask:Your casebook'], declined: true });
    assert.deepEqual((await runGameCheck({ basics: true, globals: { engine_tutorial_cb_done: true } })).calls, []);
    assert.deepEqual(await runGameCheck({ yes: true }), { calls: ['ask', 'start'], declined: false });
    assert.deepEqual(await runGameCheck(), { calls: ['ask'], declined: true });
});

test('game.js: a mission with no casebook config keeps the old prompt flow', async () => {
    const none = { social: {} };
    assert.deepEqual(await runGameCheck({ scenario: none, yes: true }), { calls: ['ask', 'start'], declined: false });
    assert.deepEqual(await runGameCheck({ scenario: none }), { calls: ['ask'], declined: false });
    assert.deepEqual((await runGameCheck({ scenario: none, basics: true })).calls, []);
    assert.equal(win.__tutorialCasebookTracker, undefined);
});

test('a highlighted tray slot is scrolled into view before it is framed, once per new target', () => {
    reset();
    const slot = document.createElement('div');
    const seen = [];
    win.revealTraySlot = (el) => seen.push([el, el.className]);
    const self = { highlighted: null, clearHighlight: TutorialManager.prototype.clearHighlight };
    const step = { target: () => slot };
    TutorialManager.prototype.updateHighlight.call(self, step);
    TutorialManager.prototype.updateHighlight.call(self, step);
    assert.deepEqual(seen, [[slot, '']]);
    assert.ok(slot.className, 'then framed');
    delete win.revealTraySlot;
});
