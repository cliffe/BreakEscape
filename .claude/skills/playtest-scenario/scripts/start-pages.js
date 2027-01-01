// start-pages.js — the Difficulty and "What do you bring?" (role) pages some
// missions put between character configuration and the game. Each is a set of
// native radios (one already checked: the page's default) and a button; the
// page's own script POSTs the choice and moves on. Missions without these pages
// never land on either URL, so passStartPages does nothing for them.
//
// Browserless test: test/js/playtest-start-pages.test.mjs (stub page).

const START_PATH_RE = /\/break_escape\/games\/[^/?#]+\/(difficulty|role)\/?([?#]|$)/;

const PAGES = {
  difficulty: { option: '--difficulty', input: 'difficulty', submit: '#difficulty-next', message: '#difficulty-message' },
  role: { option: '--role', input: 'roleId', submit: '#role-pick-confirm', message: '#role-pick-message' }
};

/** 'difficulty', 'role' or null. */
function startPageKind(url) {
  const m = typeof url === 'string' && url.match(START_PATH_RE);
  return m ? m[1] : null;
}

/** --difficulty / --role from the parsed argv. Throws when a flag has no value. */
function parseStartOptions(argv) {
  const out = {};
  for (const key of ['difficulty', 'role']) {
    const v = argv[key];
    if (v === undefined) continue;
    if (typeof v !== 'string' || !v.trim()) throw new Error(`--${key} needs a name`);
    out[key] = v.trim();
  }
  return out;
}

/**
 * The option to take: the one `wanted` names (id or shown name, any case), else
 * the page's default. Throws, listing the names offered, when it is not there.
 */
function pickStartOption(kind, options, wanted) {
  const offered = options.filter(o => !o.disabled);
  const describe = o => o.label && o.label.toLowerCase() !== o.value.toLowerCase() ? `${o.label} (${o.value})` : (o.label || o.value);
  if (wanted === undefined) {
    const def = offered.find(o => o.checked) || offered[0];
    if (!def) throw new Error(`the ${kind} page offers no choice`);
    return def;
  }
  const w = wanted.toLowerCase();
  const hit = offered.find(o => o.value.toLowerCase() === w) || offered.find(o => (o.label || '').toLowerCase() === w);
  if (!hit) throw new Error(`${PAGES[kind].option} "${wanted}" is not on the ${kind} page; offered: ${offered.map(describe).join(', ') || 'none'}`);
  return hit;
}

// Run in the page.
function readOptions(input) {
  return [...document.querySelectorAll(`input[name="${input}"]`)].map(r => {
    const name = r.closest('label')?.querySelector('.role-card-name, .ss-diff-name');
    return { value: r.value, label: name ? name.textContent.trim() : '', checked: r.checked, disabled: r.disabled };
  });
}

function checkOption({ input, value }) {
  const radio = [...document.querySelectorAll(`input[name="${input}"]`)].find(r => r.value === value);
  radio.checked = true;
  radio.dispatchEvent(new Event('change', { bubbles: true }));
}

/**
 * While the page is a difficulty or role page, choose and submit it; then go
 * back to `gotoUrl` (the page's own redirect drops ?skip_resume=1).
 *
 * @returns {Promise<string[]>} the kinds of page passed, in order
 */
async function passStartPages({ page, gotoUrl, options = {}, emit = () => {}, timeoutMs = 30000 }) {
  const passed = [];
  for (let kind = startPageKind(page.url()); kind; kind = startPageKind(page.url())) {
    const spec = PAGES[kind];
    if (passed.includes(kind)) throw new Error(`the ${kind} page came back after it was submitted`);
    const offered = await page.evaluate(readOptions, spec.input);
    if (!offered.length) throw new Error(`the ${kind} page has no choice to make (is this session the game's player?): ${page.url()}`);
    const chosen = pickStartOption(kind, offered, options[kind]);
    await page.evaluate(checkOption, { input: spec.input, value: chosen.value });
    const before = page.url();
    try {
      await Promise.all([
        page.waitForURL(u => String(u) !== before, { waitUntil: 'domcontentloaded', timeout: timeoutMs }),
        page.click(spec.submit)
      ]);
    } catch (err) {
      const said = await page.evaluate(sel => document.querySelector(sel)?.textContent.trim(), spec.message).catch(() => '');
      throw new Error(`the ${kind} page did not move on: ${said || String(err && err.message || err)}`);
    }
    passed.push(kind);
    // The page preselects the player's choice from an earlier game when there is one.
    // Difficulty defaults to Normal, role to the first card; anything else was carried over.
    const plain = kind === 'difficulty' ? 'normal' : offered[0].value;
    const prefilled = options[kind] === undefined && chosen.value !== plain;
    emit({ ok: true, event: 'start-page', page: kind, chosen: chosen.label || chosen.value, value: chosen.value,
           by: prefilled ? 'prefilled from an earlier game, not the page default'
             : options[kind] === undefined ? 'page default' : spec.option });
  }
  for (const kind of Object.keys(options)) {
    if (!passed.includes(kind)) emit({ ok: true, event: 'start-page-option-unused', option: PAGES[kind].option, reason: `no ${kind} page was shown` });
  }
  if (passed.length) await page.goto(gotoUrl, { waitUntil: 'domcontentloaded' });
  return passed;
}

module.exports = { startPageKind, parseStartOptions, pickStartOption, passStartPages };
