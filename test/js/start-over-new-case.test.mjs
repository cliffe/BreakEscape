// Start over on a deduction case offers Same mystery or New mystery (owner, 26 Dec 2026).
//  - Off (every other mission): the step is unchanged, one Start over, today's text.
//  - On: the erase is said before either choice; each choice has one plain line; X, Enter and
//    Escape cancel with no POST; a tap within CHOICE_ARM_MS of opening does nothing.
//  - Same mystery POSTs /reset exactly as today; New mystery adds newCase: true.
// Real source against jsdom. Run with: node test/js/start-over-new-case.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'start-over-new-case-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['ui/session-restart-confirm.js', 'utils/desktop-app.js', 'systems/npc-chase-leash.js']) {
  mkdirSync(dirname(join(dir, rel)), { recursive: true });
  writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
globalThis.window = globalThis.window || { addEventListener() {} };
const mod = await import(pathToFileURL(join(dir, 'ui/session-restart-confirm.js')).href);
const { installRestartConfirm, CHOICE_ARM_MS, CONFIRM_TEXT, CASE_CONFIRM_TEXT, CASE_CONFIRM_TEXT_CONCLUDED,
  SAME_CASE_LABEL, SAME_CASE_LINE, NEW_CASE_LABEL, NEW_CASE_LINE } = mod;

// The markup as games/show.html.erb has it: the confirm button sits in its own row in the step.
function overlay({ newCaseOffered = true, concluded = false, fetchFn, win = {} } = {}) {
  const d = new JSDOM(`<!doctype html><body>
    <div id="session-main-row" style="display:flex">
      <button id="session-resume-btn">Resume</button>
      <button id="session-restart-btn">Start over</button>
      <button id="session-new-btn">New Session</button>
    </div>
    <div id="session-restart-confirm" role="dialog" style="display:none">
      <button id="session-restart-close-btn" aria-label="Close">X</button>
      <h2>START OVER?</h2>
      <p id="session-restart-confirm-text">old text</p>
      <div><button id="session-restart-confirm-btn">Start over</button></div>
    </div>
    <p id="session-restart-status" style="display:none"></p></body>`).window.document;
  const calls = [];
  let reloads = 0;
  let clock = 1000;
  const ctl = installRestartConfirm({
    doc: d, apiBasePath: '/break_escape/games/7', csrfToken: 'tok', concluded, newCaseOffered, win,
    now: () => clock,
    fetchFn: fetchFn || ((url, o) => { calls.push({ url, opts: o }); return Promise.resolve({ json: () => Promise.resolve({ success: true }) }); }),
    reload: () => { reloads++; }
  });
  const open = () => { d.getElementById('session-restart-btn').click(); clock += CHOICE_ARM_MS; };
  return { d, calls, ctl, open, reloads: () => reloads, advance: (ms) => { clock += ms; } };
}
const shown = (el) => el.style.display !== 'none';
const tick = async () => { for (let i = 0; i < 4; i++) await new Promise(r => setTimeout(r, 0)); };
const id = (d, x) => d.getElementById(x);

test('off: every other mission keeps the single Start over and its text', async () => {
  const { d, calls, open } = overlay({ newCaseOffered: false });
  assert.equal(id(d, 'session-restart-choices'), null);
  assert.equal(id(d, 'session-restart-confirm-text').textContent, CONFIRM_TEXT);
  open();
  id(d, 'session-restart-confirm-btn').click();
  await tick();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].opts.body, undefined);
});

test('on: two choices, each with one line, and the erase said before either', () => {
  const { d } = overlay();
  assert.equal(id(d, 'session-restart-confirm-btn'), null, 'the single Start over is replaced');
  const text = id(d, 'session-restart-confirm-text');
  assert.equal(text.textContent, CASE_CONFIRM_TEXT);
  assert.match(CASE_CONFIRM_TEXT, /erases your progress/);
  const same = id(d, 'session-restart-same-btn');
  const fresh = id(d, 'session-restart-new-btn');
  assert.equal(same.textContent, SAME_CASE_LABEL);
  assert.equal(fresh.textContent, NEW_CASE_LABEL);
  assert.equal(id(d, same.getAttribute('aria-describedby')).textContent, SAME_CASE_LINE);
  assert.equal(id(d, fresh.getAttribute('aria-describedby')).textContent, NEW_CASE_LINE);
  // the warning comes before the choices in reading order
  assert.ok(text.compareDocumentPosition(same) & d.defaultView.Node.DOCUMENT_POSITION_FOLLOWING);
  for (const line of [SAME_CASE_LINE, NEW_CASE_LINE]) assert.ok(!line.includes('\n') && line.length <= 60, line);
  // no rounded corners, 2px borders, 44px targets
  for (const b of [same, fresh]) {
    assert.match(b.getAttribute('style'), /border:2px solid/);
    assert.doesNotMatch(b.getAttribute('style'), /radius/);
    assert.ok(parseInt(b.style.minHeight, 10) >= 44);
    assert.equal(b.type, 'button');
  }
});

test('on, concluded: the text keeps the completion and still says both choices clear the run', () => {
  const { d } = overlay({ concluded: true });
  assert.equal(id(d, 'session-restart-confirm-text').textContent, CASE_CONFIRM_TEXT_CONCLUDED);
});

test('Same mystery POSTs /reset as today, with no newCase', async () => {
  const { d, calls, open, reloads } = overlay();
  open();
  id(d, 'session-restart-same-btn').click();
  await tick();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, '/break_escape/games/7/reset');
  assert.equal(calls[0].opts.method, 'POST');
  assert.equal(calls[0].opts.headers['X-CSRF-Token'], 'tok');
  assert.equal(calls[0].opts.body, undefined);
  assert.equal(reloads(), 1);
});

test('New mystery POSTs /reset with newCase: true', async () => {
  const { d, calls, open, reloads } = overlay();
  open();
  id(d, 'session-restart-new-btn').click();
  assert.equal(id(d, 'session-restart-status').textContent, 'Setting up a new case...');
  await tick();
  assert.equal(calls.length, 1);
  assert.deepEqual(JSON.parse(calls[0].opts.body), { newCase: true });
  assert.equal(reloads(), 1);
});

test('both choices send runIds from a page that sends run ids', async () => {
  const win = { stateSync: { runStamp() {}, stop() {}, start() {} }, objectivesManager: { abandonForRestart() {} } };
  for (const [btn, want] of [['session-restart-same-btn', { runIds: true }], ['session-restart-new-btn', { runIds: true, newCase: true }]]) {
    const { d, calls, open } = overlay({ win });
    open();
    id(d, btn).click();
    await tick();
    assert.deepEqual(JSON.parse(calls[0].opts.body), want);
  }
});

test('a tap that lands as the step opens does nothing (double tap on Start over)', async () => {
  const { d, calls, advance } = overlay();
  id(d, 'session-restart-btn').click();
  id(d, 'session-restart-new-btn').click();
  advance(CHOICE_ARM_MS - 1);
  id(d, 'session-restart-same-btn').click();
  await tick();
  assert.equal(calls.length, 0);
  advance(1);
  id(d, 'session-restart-same-btn').click();
  await tick();
  assert.equal(calls.length, 1);
});

test('X, Enter and Escape cancel with no POST, and focus goes back to Start over', async () => {
  for (const how of ['x', 'handleEnter', 'handleEscape']) {
    const { d, calls, ctl, open, reloads } = overlay();
    open();
    assert.equal(d.activeElement.id, 'session-restart-close-btn');
    if (how === 'x') id(d, 'session-restart-close-btn').click(); else assert.equal(ctl[how](), true);
    await tick();
    assert.equal(ctl.isConfirming(), false, how);
    assert.ok(shown(id(d, 'session-main-row')));
    assert.ok(!shown(id(d, 'session-restart-confirm')));
    assert.equal(d.activeElement.id, 'session-restart-btn');
    assert.equal(calls.length, 0, how);
    assert.equal(reloads(), 0);
  }
});

test('a choice made while the step is closed does nothing', async () => {
  const { d, calls, open } = overlay();
  open();
  id(d, 'session-restart-close-btn').click();
  id(d, 'session-restart-new-btn').click();
  await tick();
  assert.equal(calls.length, 0);
});

test('a refused or failed new case says so and gives the buttons back', async () => {
  const { d, open, reloads } = overlay({
    fetchFn: () => Promise.resolve({ json: () => Promise.resolve({ success: false, error: 'The new case could not be set up. Your game has not changed.' }) })
  });
  open();
  id(d, 'session-restart-new-btn').click();
  assert.equal(id(d, 'session-restart-same-btn').disabled, true, 'busy while the request is out');
  await tick();
  assert.equal(id(d, 'session-restart-status').textContent, 'Error: The new case could not be set up. Your game has not changed.');
  assert.equal(id(d, 'session-restart-new-btn').disabled, false);
  assert.equal(id(d, 'session-restart-same-btn').disabled, false);
  assert.equal(reloads(), 0);
});

test('a second tap while the request is out sends nothing more', async () => {
  let resolve;
  const calls = [];
  const { d, open } = overlay({ fetchFn: (u, o) => { calls.push(o); return new Promise(r => { resolve = r; }); } });
  open();
  id(d, 'session-restart-new-btn').click();
  id(d, 'session-restart-new-btn').click();
  id(d, 'session-restart-same-btn').click();
  await tick();
  assert.equal(calls.length, 1);
  resolve({ json: () => Promise.resolve({ success: true }) });
  await tick();
});

test('the view passes newCaseOffered from Game#new_case_offered? to the confirm', () => {
  const erb = readFileSync(join(here, '../../app/views/break_escape/games/show.html.erb'), 'utf8');
  assert.match(erb, /newCaseOffered: <%= !BreakEscape::Mission\.hacktivity_mode\? && @game\.new_case_offered\? \? 'true' : 'false' %>/);
  assert.match(erb, /newCaseOffered: window\.breakEscapeConfig\.newCaseOffered === true/);
});

test('themes: both choices carry the danger rule', () => {
  const css = readFileSync(join(here, '../../public/break_escape/css/ui-themes.css'), 'utf8');
  const m = css.match(/#session-restart-same-btn,\s*\[data-ui-theme\] #session-resume-overlay #session-restart-new-btn\s*\{([^}]*)\}/);
  assert.ok(m);
  assert.match(m[1], /border: 2px solid var\(--ui-danger\)/);
  assert.match(m[1], /border-image: none/);
});

test('a new case clears what this browser kept about the old one, for this game only', () => {
  const store = new JSDOM('', { url: 'http://localhost/' }).window.localStorage;
  const keep = ['breakEscape.dusting.70.mug', 'be:restline:70:gwen', 'be_laptop_badges:70', 'be_display_settings'];
  const go = ['breakEscape.dusting.7.mug', 'be:restline:7:gwen', 'be_laptop_badges:7'];
  [...keep, ...go].forEach((k) => store.setItem(k, '{}'));
  store.setItem('breakEscape.dusting.index', JSON.stringify([keep[0], go[0]]));
  mod.clearCaseLeftovers(7, store);
  keep.forEach((k) => assert.equal(store.getItem(k), '{}', `${k} is kept`));
  go.forEach((k) => assert.equal(store.getItem(k), null, `${k} is gone`));
  assert.deepEqual(JSON.parse(store.getItem('breakEscape.dusting.index')), [keep[0]]);
  mod.clearCaseLeftovers(7, { get length() { throw new Error('blocked'); } }); // never stops the reload
});

test('only New mystery clears them, and only once the server has said yes', async () => {
  const store = new JSDOM('', { url: 'http://localhost/' }).window.localStorage;
  const key = 'be_laptop_badges:7';
  const had = globalThis.window;
  globalThis.window = { addEventListener() {}, breakEscapeConfig: { gameId: 7 }, localStorage: store };
  try {
    const labelled = (d, text) => [...d.querySelectorAll('button')].find((b) => b.textContent.includes(text));
    const run = async (label, success) => {
      store.setItem(key, '{}');
      const o = overlay({ fetchFn: () => Promise.resolve({ json: () => Promise.resolve({ success }) }) });
      o.open();
      labelled(o.d, label).click();
      await tick();
      assert.equal(o.reloads(), success ? 1 : 0);
      return store.getItem(key);
    };
    assert.equal(await run(SAME_CASE_LABEL, true), '{}');
    assert.equal(await run(NEW_CASE_LABEL, false), '{}');
    assert.equal(await run(NEW_CASE_LABEL, true), null);
  } finally { globalThis.window = had; }
});
