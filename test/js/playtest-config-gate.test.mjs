// The playtest session's character-configuration gate
// (.claude/skills/playtest-scenario/scripts/config-gate.js), driven with a stub
// page so no real browser is launched. A freshly started Hacktivity game
// redirects the play URL to /break_escape/configuration; the gate completes the
// form and returns to the play URL. An already-configured game never lands on
// the configuration page, so the gate is a no-op.
// Run with: bin/test-js test/js/playtest-config-gate.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const require = createRequire(import.meta.url);
const { completeConfiguration, isConfigurationUrl, SPRITE_SELECTOR, SUBMIT_SELECTOR } =
  require(join(root, '.claude/skills/playtest-scenario/scripts/config-gate.js'));

const PLAY_URL = 'https://localhost:3000/hacktivities/61/play/mission/68?skip_resume=1';
const CONFIG_URL = 'https://localhost:3000/break_escape/configuration?game_id=68';

// A Playwright-page stand-in with a small DOM: sprite radios, the name field and
// the submit button. The real radios are display:none, so a visibility wait on
// them throws, as it would time out for real.
function makeStubPage({ startUrl = CONFIG_URL, afterSubmitUrl = PLAY_URL, button = 'Save Configuration',
                        radios = [{ value: 'first' }, { value: 'saved', checked: true }],
                        preview = 'saved' } = {}) {
  const calls = { waitForSelector: [], click: [], goto: [] };
  let url = startUrl;
  const name = { disabled: false };
  const dom = radios.map(r => ({ checked: false, disabled: false, ...r, dispatchEvent() { dom.forEach(o => { if (o !== this) o.checked = false; }); } }));
  const page = {
    url: () => url,
    waitForSelector: async (sel, opts = {}) => {
      calls.waitForSelector.push({ sel, opts });
      if (sel === SPRITE_SELECTOR && opts.state !== 'attached') throw new Error('timeout: waiting to be visible');
    },
    evaluate: async (fn, arg) => {
      globalThis.document = {
        querySelectorAll: () => dom,
        scripts: [{ textContent: '' }, { textContent: `let selectedSprite = '${preview}';` }],
        querySelector: (q) => q === SUBMIT_SELECTOR ? { value: button }
          : q.includes('in_game_name') ? name
          : q.includes(':checked') ? dom.find(r => r.checked && !r.disabled) ?? null : dom[0] ?? null,
      };
      try { return fn(arg); } finally { delete globalThis.document; }
    },
    click: async (sel) => { calls.click.push(sel); url = afterSubmitUrl; },
    waitForNavigation: async () => {},
    goto: async (u) => { calls.goto.push(u); url = u; }
  };
  const checked = () => dom.filter(r => r.checked).map(r => r.value);
  return { page, calls, name, checked };
}

test('isConfigurationUrl matches only the configuration page', () => {
  assert.equal(isConfigurationUrl(CONFIG_URL), true);
  assert.equal(isConfigurationUrl(PLAY_URL), false);
  assert.equal(isConfigurationUrl(undefined), false);
  assert.equal(isConfigurationUrl(null), false);
});

test('the saved sprite is submitted unchanged, without the name, then back to the play URL', async () => {
  const { page, calls, name, checked } = makeStubPage({ afterSubmitUrl: 'https://localhost:3000/break_escape' });
  const emitted = [];
  assert.equal(await completeConfiguration({ page, gotoUrl: PLAY_URL, emit: (o) => emitted.push(o) }), true);
  assert.deepEqual(checked(), ['saved']);
  assert.equal(name.disabled, true, 'the name field is left out of the submit');
  assert.deepEqual(calls.click, [SUBMIT_SELECTOR]);
  assert.deepEqual(calls.goto, [PLAY_URL]);
  assert.ok(emitted.some(e => e.event === 'configuration-completed'));
  assert.equal(calls.waitForSelector.find(w => w.sel === SPRITE_SELECTOR).opts.state, 'attached');
});

for (const [why, radios] of [
  ['locked', [{ value: 'first' }, { value: 'vivian_ashby', checked: true, disabled: true }]],
  ['not listed', [{ value: 'first' }]],
]) {
  test(`saved sprite ${why}: no other is picked and nothing is submitted`, async () => {
    const { page, calls, checked } = makeStubPage({ radios, preview: 'vivian_ashby' });
    const before = checked();
    await assert.rejects(completeConfiguration({ page, gotoUrl: PLAY_URL }), /set BE_SPRITE/);
    assert.deepEqual(checked(), before);
    assert.deepEqual(calls.click, []);
  });

  test(`saved sprite ${why}, start-screens step: the form is skipped for the difficulty page`, async () => {
    const { page, calls, checked } = makeStubPage({ radios, button: 'Next', preview: 'vivian_ashby' });
    const before = checked();
    assert.equal(await completeConfiguration({ page, gotoUrl: PLAY_URL }), true);
    assert.deepEqual(checked(), before);
    assert.deepEqual(calls.click, []);
    assert.deepEqual(calls.goto, ['https://localhost:3000/break_escape/games/68/difficulty']);
  });
}

for (const button of ['Save Configuration', 'Next']) {
  test(`no saved sprite ("${button}"): the first offered is taken, submitted and said`, async () => {
    const { page, calls, name, checked } = makeStubPage({ button, preview: 'first', radios: [{ value: 'first' }, { value: 'second' }] });
    const emitted = [];
    await completeConfiguration({ page, gotoUrl: PLAY_URL, emit: (o) => emitted.push(o) });
    assert.deepEqual(checked(), ['first']);
    assert.equal(name.disabled, true);
    assert.deepEqual(calls.click, [SUBMIT_SELECTOR]);
    assert.equal(emitted.filter(e => e.event === 'sprite-picked' && e.sprite === 'first').length, 1);
  });
}

test('BE_SPRITE chooses and saves that sprite; one not offered is an error', async () => {
  const chosen = makeStubPage({ button: 'Next' });
  await completeConfiguration({ page: chosen.page, gotoUrl: PLAY_URL, sprite: 'first' });
  assert.deepEqual(chosen.checked(), ['first']);
  assert.deepEqual(chosen.calls.click, [SUBMIT_SELECTOR]);
  const bad = makeStubPage();
  await assert.rejects(completeConfiguration({ page: bad.page, gotoUrl: PLAY_URL, sprite: 'nobody' }), /not offered; offered: first, saved/);
  assert.deepEqual(bad.calls.click, []);
});

test('a fresh game landing straight on the play URL needs no extra navigation', async () => {
  const { page, calls } = makeStubPage();
  const done = await completeConfiguration({ page, gotoUrl: PLAY_URL });
  assert.equal(done, true);
  assert.deepEqual(calls.click, [SUBMIT_SELECTOR]);
  assert.deepEqual(calls.goto, [], 'already on the play URL, so no re-navigation');
});

test('an already-configured game: the gate is a no-op', async () => {
  const { page, calls } = makeStubPage({ startUrl: PLAY_URL });
  const done = await completeConfiguration({ page, gotoUrl: PLAY_URL });
  assert.equal(done, false, 'nothing to do when not on the configuration page');
  assert.deepEqual(calls.click, []);
  assert.deepEqual(calls.goto, []);
  assert.deepEqual(calls.waitForSelector, []);
});
