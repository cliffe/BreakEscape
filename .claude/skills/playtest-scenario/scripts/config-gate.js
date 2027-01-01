// config-gate.js — complete the one-time character configuration a freshly
// started Hacktivity game puts in front of the play URL.
//
// A brand-new Hacktivity game redirects the play URL
// (/hacktivities/<id>/play/mission/<game_id>) to
// /break_escape/configuration?game_id=<id>: a small form with a code name, a
// sprite radio (input[name="player_preference[selected_sprite]"]) and a submit
// button (input[type=submit].btn-primary). The game and its window.__test
// bridge never load on that page, so a session that navigates straight to the
// play URL and waits for window.__test dies with "window.__test never
// appeared". An already-configured game goes straight to the bridge and never
// lands here, so completing the form is a no-op for it.
//
// Kept in its own module so the browserless unit test
// (test/js/playtest-config-gate.test.mjs) can drive completeConfiguration with
// a stub page, without launching a real browser.

const { startPageKind } = require('./start-pages');

const CONFIG_PATH_RE = /\/break_escape\/configuration(\b|\/|\?|$)/;
const SPRITE_SELECTOR = 'input[name="player_preference[selected_sprite]"]';
const SUBMIT_SELECTOR = 'input[type=submit].btn-primary';

/** True when `url` is the character-configuration page. */
function isConfigurationUrl(url) {
  return typeof url === 'string' && CONFIG_PATH_RE.test(url);
}

// Run in the page. Never changes the saved name (the field shows a suggestion,
// not always the saved one, so it is left out of the submit) and never picks a
// saved sprite the caller did not name. The page checks the saved sprite's radio,
// disabled when locked; a saved sprite this mission does not list has no radio,
// but the page's preview script still names it. With nothing saved the preview
// names a listed sprite (or the script cannot be read: treated as saved).
function prepareForm({ selector, sprite }) {
  const radios = [...document.querySelectorAll(selector)];
  const startStep = document.querySelector('input[type=submit].btn-primary')?.value === 'Next';
  const preview = [...document.scripts].map(s => s.textContent.match(/let selectedSprite = '([^']*)'/)?.[1]).find(Boolean);
  const unsaved = !radios.some(r => r.checked) && radios.some(r => r.value === preview);
  let picked;
  if (sprite) {
    const wanted = radios.find(r => r.value === sprite && !r.disabled);
    if (!wanted) return { error: `BE_SPRITE "${sprite}" is not offered; offered: ${radios.filter(r => !r.disabled).map(r => r.value).join(', ')}` };
    wanted.checked = true;
    wanted.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (unsaved) {
    const first = radios.find(r => !r.disabled);
    first.checked = true;
    first.dispatchEvent(new Event('change', { bubbles: true }));
    picked = first.value;
  } else if (startStep) {
    return { skip: true };
  } else if (!radios.some(r => r.checked && !r.disabled)) {
    return { error: 'the saved sprite cannot be kept (this mission does not offer it), so nothing was submitted; set BE_SPRITE to choose one' };
  }
  const name = document.querySelector('input[name="player_preference[in_game_name]"]');
  if (name) name.disabled = true;
  return { picked };
}

/**
 * If the page has landed on the configuration form, get past it without changing
 * the saved player, then return to `gotoUrl`. On the start-screens step (button
 * "Next") the form is not submitted at all: go straight to the difficulty page.
 * Otherwise submit with the saved sprite, or throw. With no saved sprite, take
 * the first offered and submit. Only `sprite` (BE_SPRITE) changes a saved one. A no-op when the page is not on the form.
 *
 * @param {object} opts
 * @param {import('playwright').Page} opts.page  the live page (already navigated to gotoUrl)
 * @param {string} opts.gotoUrl                  the play URL (with skip_resume=1) to return to
 * @param {string} [opts.sprite]                 sprite to choose and save
 * @param {(obj:object)=>void} [opts.emit]       optional structured logger
 * @returns {Promise<boolean>} true if the form was passed, false if nothing to do
 */
async function completeConfiguration({ page, gotoUrl, sprite, emit = () => {} }) {
  if (!isConfigurationUrl(page.url())) return false;

  // The sprite radios are display:none and styled via their <label> cards, so
  // wait for them to be attached: a visibility wait never resolves.
  await page.waitForSelector(SPRITE_SELECTOR, { state: 'attached', timeout: 30000 });
  await page.waitForSelector(SUBMIT_SELECTOR, { timeout: 30000 });
  const form = await page.evaluate(prepareForm, { selector: SPRITE_SELECTOR, sprite });
  if (form.error) throw new Error(form.error);

  if (form.picked) emit({ ok: true, event: 'sprite-picked', sprite: form.picked, reason: 'no saved sprite: took the first offered' });

  if (form.skip) {
    const gameId = new URL(page.url()).searchParams.get('game_id');
    if (!gameId) throw new Error(`no game_id on the configuration page: ${page.url()}`);
    await page.goto(new URL(`games/${gameId}/difficulty`, page.url()).href, { waitUntil: 'domcontentloaded' });
    emit({ ok: true, event: 'configuration-skipped', reason: 'saved sprite and name left alone', url: page.url() });
    return true;
  }

  // Submit, and wait for the save to navigate away from the configuration page.
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }).catch(() => {}),
    page.click(SUBMIT_SELECTOR)
  ]);

  // The save may land anywhere (often the play URL already, sometimes a mission
  // page); force the play URL with skip_resume=1 unless we are already on it.
  // Not from a difficulty or role page, which passStartPages deals with.
  if (!startPageKind(page.url()) && (isConfigurationUrl(page.url()) || !/\/play\//.test(page.url()))) {
    await page.goto(gotoUrl, { waitUntil: 'domcontentloaded' });
  }

  emit({ ok: true, event: 'configuration-completed', url: page.url() });
  return true;
}

module.exports = { isConfigurationUrl, completeConfiguration, CONFIG_PATH_RE, SPRITE_SELECTOR, SUBMIT_SELECTOR };
