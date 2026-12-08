// A reload that replays the mission's credits (concluded game, conclusion screen of type bond_visualiser)
// raises no "Resume session?" overlay, title screen, Mission Brief popup or tutorial prompt under them.
// Every other load, including a concluded one with a success screen, end_screen or no screen, keeps all four.
// One predicate (ui/load-gates.js willReplayCredits) decides it; main.js's replay shares its pieces.
// Run with: node test/js/concluded-load-gates.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;

const G = await import(pathToFileURL(join(js, 'ui/load-gates.js')).href);
const B = await import(pathToFileURL(join(js, 'utils/scenario-brief.js')).href);
const { introduceScenario } = await import(pathToFileURL(join(js, 'utils/helpers.js')).href);

const NOW = '2026-12-06T10:00:00Z';
const scenarioWith = (type, extra = {}) => ({
  objectives: [{ aimId: 'finish', missionConclusion: true, ...(type ? { conclusionScreen: { type } } : {}) }],
  ...extra
});
const credits = scenarioWith('bond_visualiser');
const concludedCredits = { hasProgress: true, missionConcludedAt: NOW, replaysCredits: true };
const unfinished = { hasProgress: true, missionConcludedAt: null, replaysCredits: false };
const otherTypes = [['success', scenarioWith('success')], ['end_screen', scenarioWith('end_screen')], ['no screen', scenarioWith(null)]];
const concludedOther = { hasProgress: true, missionConcludedAt: NOW, replaysCredits: false };

test('willReplayCredits: only a concluded game with a credits conclusion screen', () => {
  assert.equal(G.willReplayCredits(concludedCredits, credits), true);
  assert.equal(G.willReplayCredits({ ...concludedCredits, replaysCredits: undefined }, credits), true, 'scenario wins over the flag');
  assert.equal(G.willReplayCredits({ hasProgress: true, missionConcludedAt: null }, credits), false, 'not concluded');
  for (const [label, sc] of otherTypes) assert.equal(G.willReplayCredits(concludedOther, sc), false, label);
  assert.equal(G.willReplayCredits(null, credits), false);
  assert.equal(G.willReplayCredits(concludedCredits, { objectives: [] }), false, 'no conclusion aim: nothing replays');
});

test('willReplayCredits: with no scenario yet, the server flag answers', () => {
  assert.equal(G.willReplayCredits(concludedCredits), true);
  assert.equal(G.willReplayCredits(concludedOther), false);
  assert.equal(G.willReplayCredits({ missionConcludedAt: NOW }), false, 'flag absent');
  assert.equal(G.willReplayCredits({ missionConcludedAt: null, replaysCredits: true }), false, 'not concluded');
});

test('concludedReplayAim is what main.js replays: any conclusion screen type, only when concluded', () => {
  assert.equal(G.concludedReplayAim(concludedCredits, credits).aimId, 'finish');
  for (const [label, sc] of otherTypes) assert.equal(G.concludedReplayAim(concludedOther, sc).aimId, 'finish', label);
  assert.equal(G.concludedReplayAim(unfinished, credits), null);
  assert.equal(G.concludedReplayAim(concludedCredits, {}), null);
  assert.equal(G.concludedReplayAim(concludedCredits, null), null);
});

test('credits replay: no resume overlay, no title screen, no tutorial prompt', () => {
  assert.equal(G.shouldShowResumeOverlay(concludedCredits, false), false);
  assert.equal(G.shouldShowTitleScreen(concludedCredits), false);
  assert.equal(G.shouldShowTutorialPrompt(concludedCredits, credits), false);
  assert.equal(G.shouldShowTutorialPrompt(concludedCredits, null), false, 'before the scenario loads');
});

test('concluded with a success screen, end_screen or none: all three are raised as on main', () => {
  for (const [label, sc] of otherTypes) {
    assert.equal(G.shouldShowResumeOverlay(concludedOther, false), true, `overlay ${label}`);
    assert.equal(G.shouldShowTitleScreen(concludedOther), true, `title ${label}`);
    assert.equal(G.shouldShowTutorialPrompt(concludedOther, sc), true, `tutorial ${label}`);
  }
});

test('an unfinished load still raises everything', () => {
  assert.equal(G.shouldShowResumeOverlay(unfinished, false), true);
  assert.equal(G.shouldShowTitleScreen(unfinished), true);
  assert.equal(G.shouldShowTutorialPrompt(unfinished, credits), true);
});

test('resume overlay rules that were already there are unchanged', () => {
  assert.equal(G.shouldShowResumeOverlay(unfinished, true), false, 'skip_resume');
  assert.equal(G.shouldShowResumeOverlay({ hasProgress: false }, false), false, 'no progress');
  assert.equal(G.shouldShowResumeOverlay(null, false), false);
  assert.equal(G.shouldShowTitleScreen({}), true);
  assert.equal(G.shouldShowTitleScreen(undefined), true);
});

test('the module publishes its gates on window for the inline overlay script', () => {
  for (const name of ['willReplayCredits', 'shouldShowResumeOverlay', 'shouldShowTitleScreen', 'shouldShowTutorialPrompt']) {
    assert.equal(typeof window.BreakEscapeLoadGates[name], 'function', name);
  }
});

test('the inline fallback in show.html.erb (module missing) agrees with the module', () => {
  const erb = readFileSync(join(here, '../../app/views/break_escape/games/show.html.erb'), 'utf8');
  const m = erb.match(/: \((skipResume \|\| [^\n]*)\)\) return;/);
  assert.ok(m, 'fallback expression found');
  const fallback = new Function('window', 'skipResume', `return (${m[1]});`);
  const cases = [
    [concludedCredits, false], [concludedOther, false], [unfinished, false], [unfinished, true],
    [{ hasProgress: false }, false], [{ hasProgress: true, missionConcludedAt: NOW }, false]
  ];
  for (const [cfg, skip] of cases) {
    const hidesOverlay = !!fallback({ breakEscapeConfig: cfg }, skip);
    assert.equal(hidesOverlay, !G.shouldShowResumeOverlay(cfg, skip), JSON.stringify([cfg, skip]));
  }
  assert.equal(!!fallback({ breakEscapeConfig: undefined }, false), true, 'no config at all');
});

test('show.html.erb loads the module before the overlay script and still emits both config fields', () => {
  const erb = readFileSync(join(here, '../../app/views/break_escape/games/show.html.erb'), 'utf8');
  const mod = erb.indexOf("be_asset_path('/break_escape/js/ui/load-gates.js')");
  const use = erb.indexOf('shouldShowResumeOverlay(window.breakEscapeConfig, skipResume)');
  assert.ok(mod > 0 && use > mod, 'module tag comes before the overlay script that uses it');
  assert.match(erb, /missionConcludedAt: <%= raw json_escape/);
  assert.match(erb, /replaysCredits: <%=/);
});

test('main.js and game.js use the shared module', () => {
  const main = readFileSync(join(js, 'main.js'), 'utf8');
  assert.match(main, /import \{[^}]*shouldShowTitleScreen[^}]*concludedReplayAim[^}]*\} from '\.\/ui\/load-gates\.js'/);
  assert.match(main, /shouldShowTitleScreen\(window\.breakEscapeConfig\)/);
  assert.match(main, /concludedReplayAim\(window\.breakEscapeConfig, window\.gameScenario\)/);
  const game = readFileSync(join(js, 'core/game.js'), 'utf8');
  assert.match(game, /shouldShowTutorialPrompt\(window\.breakEscapeConfig, window\.gameScenario\)/);
});

test('shouldShowBriefPopup itself is unchanged by conclusion (introduceScenario owns that gate)', () => {
  for (const mode of [undefined, 'on_start', 'on_resume']) {
    assert.equal(B.shouldShowBriefPopup({ show_scenario_brief: mode }, unfinished, {}), true, String(mode));
  }
});

// ---- Restart after conclusion: the page describes the run on screen, not the host's completion record ----
// After a Start over the server sends missionConcludedAt null and replaysCredits false, so nothing replays.
const restartedFresh = { hasProgress: false, missionConcludedAt: null, replaysCredits: false };
const restartedMidRun = { hasProgress: true, missionConcludedAt: null, replaysCredits: false };

test('restarted run, no progress: no replay aim, no credits replay, no resume overlay, title and tutorial as a fresh game', () => {
  for (const [label, sc] of [['credits', credits], ...otherTypes]) {
    assert.equal(G.concludedReplayAim(restartedFresh, sc), null, `replay aim ${label}`);
    assert.equal(G.willReplayCredits(restartedFresh, sc), false, `credits replay ${label}`);
    assert.equal(G.shouldShowTutorialPrompt(restartedFresh, sc), true, `tutorial ${label}`);
  }
  assert.equal(G.shouldShowResumeOverlay(restartedFresh, false), false, 'no progress: no overlay');
  assert.equal(G.shouldShowTitleScreen(restartedFresh), true);
});

test('restarted run, with progress: resume overlay raised, nothing replays', () => {
  for (const [label, sc] of [['credits', credits], ...otherTypes]) {
    assert.equal(G.concludedReplayAim(restartedMidRun, sc), null, `replay aim ${label}`);
    assert.equal(G.willReplayCredits(restartedMidRun, sc), false, `credits replay ${label}`);
    assert.equal(G.shouldShowTutorialPrompt(restartedMidRun, sc), true, `tutorial ${label}`);
  }
  assert.equal(G.shouldShowResumeOverlay(restartedMidRun, false), true, 'overlay up');
  assert.equal(G.shouldShowResumeOverlay(restartedMidRun, true), false, 'skip_resume still wins');
  assert.equal(G.shouldShowTitleScreen(restartedMidRun), true);
});

test('restarted run: the inline fallback in show.html.erb agrees on both configs', () => {
  const erb = readFileSync(join(here, '../../app/views/break_escape/games/show.html.erb'), 'utf8');
  const m = erb.match(/: \((skipResume \|\| [^\n]*)\)\) return;/);
  assert.ok(m, 'fallback expression found');
  const fallback = new Function('window', 'skipResume', `return (${m[1]});`);
  for (const cfg of [restartedFresh, restartedMidRun]) {
    assert.equal(!!fallback({ breakEscapeConfig: cfg }, false), !G.shouldShowResumeOverlay(cfg, false), JSON.stringify(cfg));
  }
});

// ---- introduceScenario on a concluded game ----
function setup(scenario, config) {
  const notes = [];
  const briefs = [];
  window.gameScenario = scenario;
  window.breakEscapeConfig = config;
  window.gameState = {};
  window.loadFollowsRespawn = false;
  window.addNote = (title, text) => notes.push({ title, text });
  window.showMissionBrief = () => briefs.push(true);
  window.MinigameFramework = { currentMinigame: null };
  window.npcManager = undefined;
  return { notes, briefs };
}
const settle = () => new Promise(r => setTimeout(r, 700));
const BRIEF = 'Get in, find the drive.';

for (const mode of [undefined, 'on_start', 'on_resume', 'once']) {
  test(`concluded credits reload, brief mode ${mode}: note added, no popup`, async () => {
    const { notes, briefs } = setup(scenarioWith('bond_visualiser', { show_scenario_brief: mode, scenario_brief: BRIEF }), concludedCredits);
    introduceScenario();
    assert.deepEqual(notes, [{ title: 'Mission Brief', text: BRIEF }]);
    await settle();
    assert.deepEqual(briefs, []);
  });

  test(`unfinished reload, brief mode ${mode}: popup raised as before`, async () => {
    const { notes, briefs } = setup(scenarioWith('bond_visualiser', { show_scenario_brief: mode, scenario_brief: BRIEF }), unfinished);
    introduceScenario();
    await settle();
    assert.equal(notes.length, 1);
    assert.equal(briefs.length, 1);
  });

  for (const [label, sc] of otherTypes) {
    test(`concluded ${label} reload, brief mode ${mode}: brief behaves exactly as on main`, async () => {
      const { notes, briefs } = setup({ ...sc, show_scenario_brief: mode, scenario_brief: BRIEF }, concludedOther);
      introduceScenario();
      await settle();
      assert.equal(notes.length, 1);
      assert.equal(briefs.length, 1, 'popup raised');
    });
  }
}

test('a concluded credits reload of a "once" brief does not record it as shown', async () => {
  const { briefs } = setup(scenarioWith('bond_visualiser', { show_scenario_brief: 'once', scenario_brief: BRIEF }), concludedCredits);
  introduceScenario();
  await settle();
  assert.deepEqual(briefs, []);
  assert.equal(window.gameState.scenarioBriefShown, undefined);
});

// The "Loading credits" cover (games/show.html.erb markup, main.css look, load-gates.js removal).
test('removeCreditsLoadingCover takes the cover down once and is a no-op without one', () => {
  const d = new JSDOM('<!doctype html><body><div id="credits-loading-cover">Loading credits</div><div id="other"></div></body>').window.document;
  assert.equal(G.CREDITS_COVER_ID, 'credits-loading-cover');
  assert.equal(G.removeCreditsLoadingCover(d), true);
  assert.equal(d.getElementById('credits-loading-cover'), null);
  assert.ok(d.getElementById('other'), 'nothing else touched');
  assert.equal(G.removeCreditsLoadingCover(d), false, 'second call: nothing there');
  assert.equal(G.removeCreditsLoadingCover(null), false, 'no document');
  assert.equal(typeof window.BreakEscapeLoadGates.removeCreditsLoadingCover, 'function');
});

test('the view renders the cover only under the server gate, with static text, and a 30 s backstop that removes it', () => {
  const erb = readFileSync(join(here, '../../app/views/break_escape/games/show.html.erb'), 'utf8');
  const block = erb.match(/<% if @game\.replays_credits\? %>\s*(<div id="credits-loading-cover"[^\n]*<\/div>)\s*<script nonce="[^"]*">([\s\S]*?)<\/script>\s*<% end %>/);
  assert.ok(block, 'cover sits inside the replays_credits? gate');
  assert.ok(erb.indexOf('credits-loading-cover') < erb.indexOf('<div id="game-container">'), 'before the game container, so first paint');
  assert.ok(!/<%/.test(block[1]), 'static text: no interpolation in the markup');
  assert.match(block[1], /Loading credits&hellip;/);
  // run the backstop in jsdom with a fake clock
  const d = new JSDOM(`<!doctype html><body>${block[1]}</body>`, { runScripts: 'outside-only' });
  let delay; let fn;
  d.window.setTimeout = (f, ms) => { fn = f; delay = ms; };
  d.window.eval(block[2]);
  assert.equal(delay, 30000);
  assert.ok(d.window.document.getElementById('credits-loading-cover'));
  fn();
  assert.equal(d.window.document.getElementById('credits-loading-cover'), null);
  fn(); // already gone: must not throw
  assert.ok(!/aria-live/.test(block[1]), 'no aria-live on the cover');
  assert.match(block[1], /role="status"/);
});

for (const evName of ['error', 'unhandledrejection']) {
  test(`the inline script removes the cover on a window ${evName} event, once`, () => {
    const erb = readFileSync(join(here, '../../app/views/break_escape/games/show.html.erb'), 'utf8');
    const block = erb.match(/<% if @game\.replays_credits\? %>\s*(<div id="credits-loading-cover"[^\n]*<\/div>)\s*<script nonce="[^"]*">([\s\S]*?)<\/script>\s*<% end %>/);
    const d = new JSDOM(`<!doctype html><body>${block[1]}</body>`, { runScripts: 'outside-only' });
    d.window.setTimeout = () => {};
    d.window.eval(block[2]);
    assert.ok(d.window.document.getElementById('credits-loading-cover'));
    d.window.dispatchEvent(new d.window.Event(evName));
    assert.equal(d.window.document.getElementById('credits-loading-cover'), null);
    // fires once: put a cover back, a second event must leave it (listener was removed)
    d.window.document.body.insertAdjacentHTML('beforeend', block[1]);
    d.window.dispatchEvent(new d.window.Event(evName));
    assert.ok(d.window.document.getElementById('credits-loading-cover'), 'listener removed after the first event');
  });
}

test('the inline script ignores the benign ResizeObserver loop error but drops on a real one', () => {
  const erb = readFileSync(join(here, '../../app/views/break_escape/games/show.html.erb'), 'utf8');
  const block = erb.match(/<% if @game\.replays_credits\? %>\s*(<div id="credits-loading-cover"[^\n]*<\/div>)\s*<script nonce="[^"]*">([\s\S]*?)<\/script>\s*<% end %>/);
  const d = new JSDOM(`<!doctype html><body>${block[1]}</body>`, { runScripts: 'outside-only' });
  d.window.setTimeout = () => {};
  d.window.eval(block[2]);
  const cover = () => d.window.document.getElementById('credits-loading-cover');
  d.window.dispatchEvent(new d.window.ErrorEvent('error', { message: 'ResizeObserver loop completed with undelivered notifications.' }));
  assert.ok(cover(), 'benign ResizeObserver error keeps the cover');
  d.window.dispatchEvent(new d.window.ErrorEvent('error', { message: 'Uncaught TypeError: x is not a function' }));
  assert.equal(cover(), null, 'a real error drops it');
});

test('game.js loaderror for the scenario bootstrap removes the cover before the refusal', () => {
  const game = readFileSync(join(js, 'core/game.js'), 'utf8');
  assert.match(game, /import \{[^}]*removeCreditsLoadingCover[^}]*\} from '\.\.\/ui\/load-gates\.js'/);
  const h = game.indexOf("this.load.once('loaderror'");
  assert.ok(h > 0);
  const end = game.indexOf('\n    });', h);
  assert.ok(end > h, 'handler has a closing });');
  const seg = game.slice(h, end);
  const rm = seg.indexOf('removeCreditsLoadingCover()');
  const apiGuard = seg.indexOf('window.breakEscapeConfig?.apiBasePath');
  const refusal = seg.indexOf('showBootstrapRefusal(url)');
  assert.ok(rm > 0 && rm < apiGuard && apiGuard < refusal, 'remove first, for any scenario load error, then the refusal');
});

test('main.js removes the cover on every replay path and warns at the silent early return', () => {
  const main = readFileSync(join(js, 'main.js'), 'utf8');
  const i = main.indexOf("concludedReplayAim(window.breakEscapeConfig, window.gameScenario)");
  const seg = main.slice(i, i + 1200);
  assert.match(seg, /try \{[\s\S]*console\.warn\([^)]*credits replay skipped[\s\S]*return;[\s\S]*handleMissionConcluded[\s\S]*\} finally \{[\s\S]*removeCreditsLoadingCover\(\)/);
  assert.match(seg, /willReplayCredits\(window\.breakEscapeConfig, window\.gameScenario\)/);
});

test('main.css styles the cover in the pixel font, above the HUD, with square edges and reduced-motion respected', () => {
  const css = readFileSync(join(js, '../css/main.css'), 'utf8');
  const rule = css.match(/#credits-loading-cover \{([^}]*)\}/);
  assert.ok(rule, 'rule present');
  assert.match(rule[1], /Press Start 2P/);
  assert.match(rule[1], /position: fixed/);
  const z = Number(rule[1].match(/z-index: (\d+)/)[1]);
  assert.ok(z >= 20000, 'above the HUD (game-menu.css uses 2500)');
  assert.ok(!/border-radius|gradient/.test(rule[1]));
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*#credits-loading-cover::after \{ animation: none; \}/);
});

test('restarted credits run: the brief popup is raised, not suppressed (the load is not a credits replay)', async () => {
  const { notes, briefs } = setup(scenarioWith('bond_visualiser', { show_scenario_brief: 'on_start', scenario_brief: BRIEF }), restartedFresh);
  introduceScenario();
  await settle();
  assert.equal(notes.length, 1);
  assert.equal(briefs.length, 1);
});

