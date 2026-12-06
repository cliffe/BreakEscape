// A reload of a concluded mission goes straight to the credits: no "Resume session?" overlay, no title
// screen and no Mission Brief under them (ui/load-gates.js, main.js, games/show.html.erb). An unfinished
// mission keeps all three. Run with: node --test test/js/concluded-load-gates.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'load-gates-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const f of ['ui/load-gates.js', 'utils/scenario-brief.js']) {
  const out = join(dir, f.replace('/', '-'));
  writeFileSync(out, readFileSync(join(js, f), 'utf8'));
}
const G = await import(pathToFileURL(join(dir, 'ui-load-gates.js')).href);
const B = await import(pathToFileURL(join(dir, 'utils-scenario-brief.js')).href);

const concluded = { hasProgress: true, missionConcludedAt: '2026-12-06T10:00:00Z' };
const unfinished = { hasProgress: true, missionConcludedAt: null };

test('a concluded load raises neither the resume overlay nor the title screen', () => {
  assert.equal(G.isConcludedLoad(concluded), true);
  assert.equal(G.shouldShowResumeOverlay(concluded, false), false);
  assert.equal(G.shouldShowTitleScreen(concluded), false);
});

test('an unfinished load still raises both', () => {
  assert.equal(G.isConcludedLoad(unfinished), false);
  assert.equal(G.shouldShowResumeOverlay(unfinished, false), true);
  assert.equal(G.shouldShowTitleScreen(unfinished), true);
});

test('resume overlay rules that were already there are unchanged', () => {
  assert.equal(G.shouldShowResumeOverlay(unfinished, true), false, 'skip_resume');
  assert.equal(G.shouldShowResumeOverlay({ hasProgress: false }, false), false, 'no progress');
  assert.equal(G.shouldShowResumeOverlay(null, false), false);
  assert.equal(G.shouldShowTitleScreen({}), true);
  assert.equal(G.shouldShowTitleScreen(undefined), true);
});

test('the Mission Brief reappears on an unfinished reload and not on a concluded one', () => {
  for (const mode of [undefined, 'on_start', 'on_resume']) {
    const sc = { show_scenario_brief: mode };
    assert.equal(B.shouldShowBriefPopup(sc, unfinished, {}), true, `unfinished ${mode}`);
    assert.equal(B.shouldShowBriefPopup(sc, concluded, {}), false, `concluded ${mode}`);
  }
});

test('main.js gates the title screen and show.html.erb gates the overlay on the same module', () => {
  const main = readFileSync(join(js, 'main.js'), 'utf8');
  assert.match(main, /import \{ shouldShowTitleScreen \} from '\.\/ui\/load-gates\.js';/);
  assert.match(main, /window\.startTitleScreenMinigame && shouldShowTitleScreen\(window\.breakEscapeConfig\)/);
  const erb = readFileSync(join(here, '../../app/views/break_escape/games/show.html.erb'), 'utf8');
  const mod = erb.indexOf("src=\"<%= be_asset_path('/break_escape/js/ui/load-gates.js') %>\"");
  const use = erb.indexOf('shouldShowResumeOverlay(window.breakEscapeConfig, skipResume)');
  assert.ok(mod > 0 && use > mod, 'module tag comes before the overlay script that uses it');
  assert.match(erb, /missionConcludedAt: <%= raw json_escape/, 'the config field it reads is still emitted');
});

test('the module publishes its gates on window for the inline overlay script', async () => {
  globalThis.window = {};
  await import(pathToFileURL(join(dir, 'ui-load-gates.js')).href + '?w');
  assert.equal(typeof window.BreakEscapeLoadGates.shouldShowResumeOverlay, 'function');
  delete globalThis.window;
});
