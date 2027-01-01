// The OSINT browser overlay (SE design 02 N1, N3 to N7; packet P2-A): pages, selectable blocks,
// the one award path through grantFact, the properties panel and tools panel, Close as a normal
// exit, Case file through return-to, and persisted state. Uses the real files in a jsdom document.
// Run with: bundle exec node --test test/js/social-osint-browser.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const fixture = JSON.parse(readFileSync(join(here, 'fixtures/social/osint-browser-social.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));

// The real files, copied with their relative layout into an ESM folder
const dir = mkdtempSync(join(tmpdir(), 'social-osint-browser-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const files = readdirSync(join(js, 'minigames/osint-browser')).filter((f) => f.endsWith('.js')).map((f) => `minigames/osint-browser/${f}`);
for (const rel of [...files, 'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/global-writer.js', 'systems/social-intel.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
const ended = [];
const started = [];
let syncs = 0;
const notes = [];
window.stateSync = { sync: () => { syncs++; } };
window.addNote = (title, text) => { notes.push({ title, text }); };
window.eventDispatcher = { emit() {} };
window.MinigameFramework = {
    currentMinigame: null,
    endMinigame(success, result) { ended.push({ success, result }); },
    startMinigame(type, c, params) { started.push({ type, params }); return { type, params }; }
};

const { OsintBrowserMinigame } = await import(pathToFileURL(join(dir, 'minigames/osint-browser/osint-browser-minigame.js')));
const model = await import(pathToFileURL(join(dir, 'minigames/osint-browser/osint-model.js')));
const { formatAddress } = await import(pathToFileURL(join(dir, 'minigames/osint-browser/address-bar.js')));

let social = clone(fixture);
function setGlobals(g = {}) {
    social = clone(fixture);
    window.gameState = { globalVariables: { ...g } };
    window.gameScenario = { social };
    notes.length = 0; ended.length = 0; started.length = 0; syncs = 0;
}

let current = null;
function open(params = {}) {
    current?.cleanup(); // a left-open scene would keep its capture-phase Esc handler on document
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new OsintBrowserMinigame(container, params);
    scene._sceneType = 'osint-browser';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    current = scene;
    return scene;
}

const text = (s) => s.container.textContent.replace(/\s+/g, ' ');
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
const block = (s, id) => s.container.querySelector(`.ob-block[data-id="${id}"]`);
const pick = (s, id) => { click(block(s, id)); return s.getTestState().osint; };
const esc = () => document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
const linkTo = (s, label) => [...s.container.querySelectorAll('a.ob-link, a.ob-profile-link')].find((a) => a.textContent.trim().startsWith(label));
const siteButton = (s, id) => s.container.querySelector(`.ob-site[data-site="${id}"]`);

test('opens on the first site and page, keyboard-owning, with nothing typed anywhere', () => {
    setGlobals();
    const s = open();
    const st = s.getTestState();
    assert.equal(s.params.requiresKeyboardInput, true);
    assert.equal(s.params.disableClose, true);
    assert.equal(st.overlay.sceneType, 'osint-browser');
    assert.equal(st.overlay.closeMode, 'close');
    assert.equal(st.osint.location, 'company.team');
    assert.equal(st.osint.address, 'ledgerwell.example');
    assert.deepEqual(st.osint.sites.map((x) => x.id), ['company', 'social', 'deck']);
    assert.equal(st.osint.typedInputs, 0);
    assert.equal(s.container.querySelectorAll('input, textarea, select').length, 0);
    assert.ok(s.closeButton, 'own Close control');
    assert.ok(s.caseButton, 'Case file button when the scenario has an intel board');
    // every staff row is a button; the address bar is not a control
    assert.equal(s.container.querySelectorAll('.ob-block').length, 3);
    assert.equal(s.container.querySelector('.ob-address-text').tagName, 'SPAN');
    // visiting the opening page is recorded at once
    assert.deepEqual(st.osint.visited, ['company', 'company.team']);
});

test('on a phone the open site\'s tab is scrolled fully into the tab row, and only when the row overflows', () => {
    setGlobals();
    const s = open();
    const box = (left, width) => () => ({ left, right: left + width, width });
    const tab = s.strip.querySelector('.ob-site.is-current');
    s.strip.getBoundingClientRect = box(0, 300);
    Object.defineProperty(s.strip, 'clientWidth', { value: 300, configurable: true });
    Object.defineProperty(s.strip, 'scrollWidth', { value: 700, configurable: true });
    tab.getBoundingClientRect = box(250, 150); // 100px off the right edge
    s.strip.scrollLeft = 0;
    s._showCurrentSite();
    assert.equal(s.strip.scrollLeft, 108);
    tab.getBoundingClientRect = box(-60, 150); // cut on the left
    s._showCurrentSite();
    assert.equal(s.strip.scrollLeft, 40);
    Object.defineProperty(s.strip, 'scrollWidth', { value: 300, configurable: true });
    s._showCurrentSite();
    assert.equal(s.strip.scrollLeft, 40, 'a row that fits is left alone');
});

test('selecting a block collects its fact once: global, note, sync, badge; a decoy says so', () => {
    setGlobals();
    const s = open();
    const before = syncs;
    let o = pick(s, 'row_pierce');
    assert.equal(window.gameState.globalVariables.se_intel_pierce_role, true);
    assert.equal(o.last.outcome, 'noted');
    assert.deepEqual(o.collected, ['pierce_role']);
    assert.match(o.live, /^Noted: Melanie Pierce works in Finance\./);
    assert.ok(block(s, 'row_pierce').classList.contains('is-noted'));
    assert.match(block(s, 'row_pierce').textContent, /Noted/);
    assert.equal(notes.length, 1);
    assert.equal(notes[0].title, 'Evidence: Melanie Pierce');
    assert.ok(syncs > before);

    o = pick(s, 'row_pierce'); // a repeat collect changes nothing
    assert.equal(o.last.outcome, 'already');
    assert.equal(notes.length, 1);
    assert.deepEqual(o.collected, ['pierce_role']);

    o = pick(s, 'row_baker'); // no fact on the block
    assert.equal(o.last.outcome, 'nothing');
    assert.equal(o.live, 'Nothing here you can use.');
    assert.match(s.container.querySelector('[data-for="row_baker"]').textContent, /Nothing here you can use\./);
    assert.equal(window.gameState.globalVariables.se_intel_baker_namesake, undefined);
});

test('pinHints off by default: no visible pin affordance on blocks', () => {
    setGlobals();
    const s = open();
    assert.ok(s.container.querySelector('.ob-pin') === null);
    // the screen-reader hint is still present for assistive tech
    assert.ok(s.container.querySelector('#ob-hint-add'));
});

test('pinHints on: each not-yet-noted block shows a visible Pin, replaced by Noted once pinned (E14-M1)', () => {
    setGlobals();
    social.osint.pinHints = true;
    const s = open();
    const pins = s.container.querySelectorAll('.ob-pin');
    assert.equal(pins.length, s.container.querySelectorAll('.ob-block:not(.is-noted)').length);
    assert.ok(pins.length >= 1);
    assert.match(pins[0].textContent, /Pin/);
    // the pin label sits inside the block button, so keyboard focus reaches it
    assert.equal(pins[0].closest('.ob-block').tagName, 'BUTTON');
    pick(s, 'row_pierce');
    const pierce = block(s, 'row_pierce');
    assert.ok(pierce.classList.contains('is-noted'));
    assert.ok(pierce.querySelector('.ob-pin') === null, 'a pinned block shows Noted, not Pin');
    assert.match(pierce.textContent, /Noted/);
});

test('pinFactsOnly (opt-in): the pin shows only on blocks that carry a fact', () => {
    setGlobals();
    social.osint.pinHints = true;
    social.osint.pinFactsOnly = true;
    const s = open();
    const open_ = s.container.querySelectorAll('.ob-block:not(.is-noted)');
    const withFact = [...open_].filter((b) => b.getAttribute('data-fact'));
    assert.equal(s.container.querySelectorAll('.ob-pin').length, withFact.length);
    assert.ok(withFact.length < open_.length, 'the page has blocks with no fact, which show no pin');
});

test('pinHints: the pin word is data (osint.pinLabel)', () => {
    setGlobals();
    social.osint.pinHints = true;
    social.osint.pinLabel = 'Add to notes';
    const s = open();
    assert.match(s.container.querySelector('.ob-pin').textContent, /Add to notes/);
});

test('noteToast (opt-in): a line over the browser when a block is recorded, once per fact; off by default', () => {
    const alerts = [];
    window.gameAlert = (...a) => alerts.push(a);
    const lines = (s) => [...s.container.querySelectorAll('.ob-note-toast')].map((e) => e.textContent);
    setGlobals();
    let s = open();
    pick(s, 'row_pierce');
    assert.equal(lines(s).length, 0, 'default: unchanged, no line');
    setGlobals();
    social.osint.noteToast = true;
    s = open();
    pick(s, 'row_pierce');
    pick(s, 'row_pierce');
    assert.equal(lines(s).length, 1);
    assert.match(lines(s)[0], /^Noted: Melanie Pierce works in Finance/);
    assert.equal(alerts.filter((a) => /^Noted:/.test(a[0])).length, 0, 'not a game toast: it would wait behind the open browser');
    pick(s, 'row_baker');   // no fact: nothing recorded, no line
    assert.equal(lines(s).length, 1);
    s.complete(true);
    assert.equal(lines(s).length, 0, 'gone on close');
    delete window.gameAlert;
});

test('leaveReminder (opt-in): closing with noteable blocks drawn but not picked warns once; picked ones are not counted', () => {
    const alerts = [];
    window.gameAlert = (...a) => alerts.push(a);
    setGlobals();
    let s = open();
    s.complete(true);
    assert.equal(alerts.length, 0, 'default: unchanged, no reminder');

    setGlobals();
    social.osint.leaveReminder = true;
    s = open();
    const drawn = s.getTestState().osint.blocks.filter((b) => b.fact).length;
    assert.ok(drawn >= 2, 'the page draws several noteable blocks');
    pick(s, 'row_pierce');
    alerts.length = 0;
    s.complete(true);
    s.complete(true);
    assert.equal(alerts.length, 1, 'one reminder, not one per close call');
    assert.equal(alerts[0][1], 'warning');
    assert.match(alerts[0][0], new RegExp(`${drawn - 1} clue`));

    // everything noted: nothing to say
    setGlobals();
    social.osint.leaveReminder = 'Left {n} clue{s}.';
    s = open();
    for (const b of s.getTestState().osint.blocks.filter((x) => x.fact)) pick(s, b.id);
    alerts.length = 0;
    s.complete(true);
    assert.equal(alerts.length, 0);

    // a custom line fills {n} and {s}
    setGlobals();
    social.osint.leaveReminder = 'Left {n} clue{s}.';
    s = open();
    s.complete(true);
    assert.equal(alerts[0][0], `Left ${drawn} clue${drawn === 1 ? '' : 's'}.`);

    // a browser that only steps aside for the case file does not nag
    setGlobals();
    social.osint.leaveReminder = true;
    alerts.length = 0;
    s = open({ suspended: true });
    s.complete(true);
    assert.equal(alerts.length, 0);
    delete window.gameAlert;
});

test('the four flagship facts found by browsing set target_ready_pierce (and not osint_done)', () => {
    setGlobals();
    const s = open();
    pick(s, 'row_pierce');
    click(linkTo(s, 'Read the team notes'));
    assert.equal(s.getTestState().osint.location, 'company.notes');
    pick(s, 'note_q3');
    click(siteButton(s, 'social'));
    click(linkTo(s, 'Melanie Pierce'));
    pick(s, 'post_pierce_jed');
    assert.notEqual(window.gameState.globalVariables.target_ready_pierce, true, 'email pattern still missing');
    click(siteButton(s, 'tools'));
    click(s.container.querySelector('.ob-tool[data-tool="hunter"]'));
    pick(s, 'r_pattern');
    const g = window.gameState.globalVariables;
    assert.equal(g.target_ready_pierce, true);
    assert.notEqual(g.osint_done, true, 'hampshire is not ready yet');
});

test('a profile is hidden by showIf until the global holds, and appears after the grant', () => {
    setGlobals();
    const s = open();
    click(siteButton(s, 'social'));
    assert.equal(s.getTestState().osint.view, 'social');
    assert.deepEqual(s.getTestState().osint.pages, ['pierce']);
    assert.ok(!linkTo(s, 'Chris Hampshire'));
    click(siteButton(s, 'company'));
    click(linkTo(s, 'Careers'));
    pick(s, 'careers_inbox');
    click(siteButton(s, 'social'));
    assert.deepEqual(s.getTestState().osint.pages, ['pierce', 'hampshire']);
    click(linkTo(s, 'Chris Hampshire'));
    assert.equal(s.getTestState().osint.location, 'social.hampshire');
    assert.equal(s.getTestState().osint.address, 'friendface.example');
    pick(s, 'post_hampshire_cvs');
    assert.equal(window.gameState.globalVariables.se_intel_hampshire_cv_backlog, true);
});

test('page links switch the shown page, never navigate: window.location is unchanged', () => {
    setGlobals();
    const before = window.location.href;
    const s = open();
    const a = linkTo(s, 'Read the team notes');
    assert.equal(a.getAttribute('href'), '#');
    const ev = new window.MouseEvent('click', { bubbles: true, cancelable: true });
    a.dispatchEvent(ev);
    assert.equal(ev.defaultPrevented, true);
    assert.equal(window.location.href, before);
    assert.equal(s.getTestState().osint.pageId, 'notes');
    assert.match(text(s), /Q3 balance sheet/);
    // the Archive page is reached from the footer of a company page, not the page nav
    assert.ok(!s.container.querySelector('.ob-pagenav').textContent.includes('Archive'));
    click(linkTo(s, 'Archive'));
    assert.equal(s.getTestState().osint.location, 'company.archive');
    pick(s, 'org_old_chart');
    assert.equal(window.gameState.globalVariables.se_intel_old_org_chart, true);
    assert.equal(window.location.href, before);
});

test('the document properties panel is an Esc layer; its field collects the fact', () => {
    setGlobals();
    const s = open();
    click(siteButton(s, 'deck'));
    let st = s.getTestState();
    assert.equal(st.osint.view, 'document');
    assert.equal(st.osint.address, 'ledgerwell.example/Q3.pdf');
    assert.equal(st.osint.propertiesOpen, false);
    click(s.container.querySelector('.ob-props-open'));
    st = s.getTestState();
    assert.equal(st.osint.propertiesOpen, true);
    assert.deepEqual(st.overlay.layers, ['document-properties']);
    assert.ok(s.container.querySelector('.cc-button'), 'the exiftool card sits in the panel');
    esc(); // first Esc: the panel only
    st = s.getTestState();
    assert.equal(st.osint.propertiesOpen, false);
    assert.deepEqual(st.overlay.layers, []);
    assert.equal(ended.length, 0);
    assert.equal(document.activeElement?.className.includes('ob-props-open'), true, 'focus returns to the opener');
    click(s.container.querySelector('.ob-props-open'));
    const o = pick(s, 'f_author');
    assert.equal(o.last.outcome, 'noted');
    assert.equal(window.gameState.globalVariables.se_intel_username_convention, true);
    pick(s, 'f_software');
    assert.equal(s.getTestState().osint.last.outcome, 'nothing');
    esc();
    esc(); // second Esc: the overlay
    assert.equal(ended.length, 1);
    assert.equal(ended[0].success, true);
});

test('tools: entries unlock by visited page or held fact; decoys and namesake; cards toggle', () => {
    setGlobals();
    const s = open();
    click(siteButton(s, 'tools'));
    let t = s.getTestState().osint.tools;
    assert.deepEqual(t.available.sort(), ['hunter', 'name_baker']);
    assert.deepEqual(t.locked.sort(), ['by_fact', 'name_pierce_decoy']);
    // pick the name search: two results; the right one explains itself and grants nothing
    click(s.container.querySelector('.ob-tool[data-tool="name_baker"]'));
    let o = pick(s, 'r_jed');
    assert.equal(o.last.outcome, 'info');
    assert.match(o.live, /Same employer and role/);
    assert.equal(window.gameState.globalVariables.se_intel_baker_namesake, undefined);
    o = pick(s, 'r_namesake');
    assert.equal(o.last.outcome, 'noted');
    assert.equal(window.gameState.globalVariables.se_intel_baker_namesake, true);
    // the concept card is behind a visible button
    const cardBtn = s.container.querySelector('.cc-button');
    assert.equal(cardBtn.textContent, 'What is this?');
    assert.equal(cardBtn.getAttribute('aria-expanded'), 'false');
    click(cardBtn);
    assert.deepEqual(s.getTestState().osint.openCards, ['tool_hunter']);
    assert.match(text(s), /Hunter shows the address pattern/);
    // visiting the document unlocks the decoy, which returns nothing
    click(siteButton(s, 'deck'));
    click(siteButton(s, 'tools'));
    assert.ok(s.getTestState().osint.tools.available.includes('name_pierce_decoy'));
    click(s.container.querySelector('.ob-tool[data-tool="name_pierce_decoy"]'));
    assert.match(text(s), /No public results/);
    // a held fact unlocks the fact-gated entry
    click(siteButton(s, 'company'));
    pick(s, 'row_pierce');
    click(siteButton(s, 'tools'));
    assert.ok(s.getTestState().osint.tools.available.includes('by_fact'));
    assert.equal(s.getTestState().osint.typedInputs, 0);
});

test('Close and Esc are a normal exit with the collected facts and visited pages', () => {
    setGlobals();
    const s = open();
    pick(s, 'row_pierce');
    click(s.closeButton);
    assert.equal(ended.length, 1);
    assert.equal(ended[0].success, true);
    assert.deepEqual(ended[0].result.collected, ['pierce_role']);
    assert.deepEqual(ended[0].result.visited, ['company', 'company.team']);
    const s2 = open();
    esc();
    assert.equal(ended.length, 2);
    assert.equal(ended[1].success, true);
    assert.equal(s2.gameResult.aborted, undefined);
});

test('Case file launches the board with returnTo and the same place; reopen resumes there', () => {
    setGlobals();
    const s = open();
    click(linkTo(s, 'Read the team notes'));
    pick(s, 'note_q3');
    click(s.caseButton);
    assert.equal(started.length, 1);
    assert.equal(started[0].type, 'intel-board');
    assert.equal(started[0].params.mode, 'recon');
    assert.equal(started[0].params.returnTo.sceneType, 'osint-browser');
    assert.deepEqual(started[0].params.returnTo.params, { start: 'company.notes' });
    assert.equal(s.params.suspended, true);
    // the returnTo params reopen the browser at the same page
    const back = open({ ...started[0].params.returnTo.params });
    assert.equal(back.getTestState().osint.location, 'company.notes');
    assert.ok(block(back, 'note_q3').classList.contains('is-noted'));
});

test('a reload keeps visited pages, granted facts and the last place', () => {
    setGlobals();
    let s = open();
    click(linkTo(s, 'Read the team notes'));
    pick(s, 'note_q3');
    click(siteButton(s, 'deck'));
    const saved = clone(window.gameState.globalVariables); // what the server restores
    assert.deepEqual(saved.se_osint_state.visited, ['company', 'company.team', 'company.notes', 'deck']);
    setGlobals(saved);
    s = open();
    const st = s.getTestState().osint;
    assert.equal(st.location, 'deck');
    assert.deepEqual(st.visited, ['company', 'company.team', 'company.notes', 'deck']);
    click(siteButton(s, 'company'));
    click(linkTo(s, 'Read the team notes'));
    assert.ok(block(s, 'note_q3').classList.contains('is-noted'));
    // an explicit start wins over the saved place; a bad one falls back
    const savedAt = s.getTestState().osint.at;
    assert.equal(open({ start: 'nope.nothing' }).getTestState().osint.location, savedAt, 'a bad start falls back to the saved place');
    assert.equal(open({ start: 'company.notes' }).getTestState().osint.location, 'company.notes');
});

test('siteIds limit the sites; the awareness profile has no tools panel or document', () => {
    setGlobals();
    let s = open({ siteIds: ['company'] });
    assert.deepEqual(s.getTestState().osint.sites.map((x) => x.id), ['company']);
    social.osint.profile = 'awareness';
    s = open();
    assert.deepEqual(s.getTestState().osint.sites.map((x) => x.id), ['company', 'social']);
    assert.ok(!siteButton(s, 'tools'));
    assert.equal(s.getTestState().osint.tools.toolsOn, false);
});

test('authored text is never parsed as markup; domains draw raw, not through displayDashes', () => {
    setGlobals();
    social.osint.sites[0].pages[0].blocks[0].name = '<img src=x onerror="window.__pwn=1"> M--P';
    social.osint.sites[0].pages[0].blocks[0].address = 'm.pierce@xn--ledgerwll-e3a.example';
    social.osint.sites[0].url = 'xn--ledgerwll-e3a.example';
    social.osint.sites[1].url = 'ledgerwell.exаmple'; // Cyrillic a, kept as typed
    const s = open();
    assert.equal(s.container.querySelectorAll('.ob-main img[src="x"]').length, 0);
    assert.equal(window.__pwn, undefined);
    assert.match(text(s), /<img src=x onerror=/);
    assert.match(text(s), /M--P/, 'double hyphens untouched');
    assert.equal(s.container.querySelector('.ob-address-text').textContent, 'xn--ledgerwll-e3a.example');
    assert.equal(s.container.querySelector('.ob-staff-address').textContent, 'm.pierce@xn--ledgerwll-e3a.example');
    assert.equal(siteButton(s, 'social').querySelector('.ob-site-url').textContent, 'ledgerwell.exаmple');
    // domain-bearing strings carry the readable-face class
    for (const sel of ['.ob-address-text', '.ob-staff-address', '.ob-site-url']) {
        assert.ok(s.container.querySelector(sel).classList.contains('ob-readable'), sel);
    }
});

test('arrow keys move along the sites strip; every control is reachable by Tab (no positive tabindex)', () => {
    setGlobals();
    const s = open();
    const btns = [...s.container.querySelectorAll('.ob-site')];
    btns[0].focus();
    btns[0].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    assert.ok(document.activeElement === btns[1]);
    btns[1].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
    assert.ok(document.activeElement === btns[0]);
    for (const el of s.container.querySelectorAll('button, a[href]')) assert.ok(!(el.tabIndex > 0));
});

test('the stylesheet puts domains in the address face and has a narrow layout', () => {
    const css = readFileSync(join(js, '../css/osint-browser-minigame.css'), 'utf8');
    // Match within a single rule block (up to the next `{`, then the first declaration):
    // a loose [\s\S]*? would pass even if the font-family moved to a later, unrelated rule.
    assert.match(css, /\.ob-address-text[^{]*\{[^}]*font-family:\s*var\(--se-font-address/);
    assert.match(css, /\.ob-staff-address[^{]*\{[^}]*font-family:\s*var\(--se-font-address/);
    assert.match(css, /\.ob-handle[^{]*\{[^}]*font-family:\s*var\(--se-font-address/);
    assert.match(css, /@media \(max-width: 700px\)/);
    assert.match(css, /prefers-reduced-motion/);
    assert.doesNotMatch(css, /#0f0\b|#00ff00/i, 'nothing hard-coded green');
});

test('a post and a paragraph carry the readable face', () => {
    setGlobals();
    const s = open();
    const post = s._lines({ kind: 'post', text: 'Month-end is painless.' })[0];
    const para = s._lines({ kind: 'p', text: 'Friday lunch is in the kitchen.' })[0];
    assert.ok(post.classList.contains('ob-post-text') && post.classList.contains('ob-readable'));
    assert.ok(para.classList.contains('ob-block-text') && para.classList.contains('ob-readable'));
});

test('a field block authored with only text (no label/value) shows its text, not an empty box (E5-1)', () => {
    setGlobals();
    const s = open();
    // blk_itdesk-style: kind field, only `text`. Without the fallback this renders two empty
    // spans (an empty dashed box), hiding the noteable fact behind a blank control.
    const lines = s._lines({ kind: 'field', text: 'IT notices come from the service desk, it-servicedesk@quayholt.example.' });
    assert.equal(lines.length, 1, 'one readable line, not an empty label/value pair');
    assert.equal(lines[0].textContent, 'IT notices come from the service desk, it-servicedesk@quayholt.example.');
    assert.ok(lines[0].classList.contains('ob-readable'));
    // A normal field (label + value) is unchanged.
    const normal = s._lines({ kind: 'field', label: 'Author', value: 'J. Baker' });
    assert.equal(normal.length, 2);
    assert.equal(normal[0].textContent, 'Author');
    assert.equal(normal[1].textContent, 'J. Baker');
});

test('a profile with no avatar falls back to the default person icon, never nothing (R-8)', () => {
    setGlobals();
    const s = open();
    // A profile whose person is unknown and carries no avatar: 00 says the fallback is the
    // default icon, so _headshot returns an <img>, not null.
    const img = s._headshot({ person: 'nobody' });
    assert.ok(img, 'no headshot element for a profile without an avatar');
    assert.equal(img.tagName, 'IMG');
    assert.ok(img.classList.contains('ob-headshot') && img.classList.contains('ob-headshot-default'));
    assert.match(img.getAttribute('src'), /friendface_placeholder\.png$/);
});

test('collecting the fact that makes a target ready toasts "Ready to approach" (F4/R-7)', () => {
    setGlobals();
    const alerts = [];
    window.gameAlert = (msg, kind, title, ms) => { alerts.push({ msg, kind, title, ms }); };
    const s = open();
    // Collect the four flagship facts; the last one flips target_ready_pierce and must toast.
    pick(s, 'row_pierce');
    click(linkTo(s, 'Read the team notes'));
    pick(s, 'note_q3');
    click(siteButton(s, 'social'));
    click(linkTo(s, 'Melanie Pierce'));
    pick(s, 'post_pierce_jed');
    assert.equal(alerts.length, 0, 'no ready toast before the target is ready');
    click(siteButton(s, 'tools'));
    click(s.container.querySelector('.ob-tool[data-tool="hunter"]'));
    pick(s, 'r_pattern');
    assert.equal(window.gameState.globalVariables.target_ready_pierce, true);
    assert.equal(alerts.length, 1, 'one ready toast when the target becomes newly ready');
    assert.equal(alerts[0].title, 'Ready to approach');
    assert.equal(alerts[0].kind, 'success');
    delete window.gameAlert;
});

test('model: sites, links, tools and state are read defensively', () => {
    const osint = fixture.osint;
    const sites = model.listSites(osint, {});
    assert.equal(sites.length, 3);
    assert.equal(model.listSites(osint, { siteIds: ['deck'] }).length, 1);
    assert.equal(model.resolveLink(sites, 'company', 'notes', {}), 'company.notes');
    assert.equal(model.resolveLink(sites, 'company', 'social.pierce', {}), 'social.pierce');
    assert.equal(model.resolveLink(sites, 'company', 'social.hampshire', {}), null, 'hidden by showIf');
    assert.equal(model.resolveLink(sites, 'company', 'nowhere', {}), null);
    assert.equal(model.toolUnlocked({ unlockedBy: { visited: 'deck' } }, ['deck'], {}), true);
    assert.equal(model.toolUnlocked({ unlockedBy: { visited: 'deck' } }, ['company'], {}), false);
    assert.equal(model.toolUnlocked({ unlockedBy: { fact: 'x' } }, [], { se_intel_x: true }), true);
    assert.equal(model.toolUnlocked({}, [], {}), true);
    assert.equal(model.toolUnlocked({ unlockedBy: { other: 1 } }, [], {}), false);
    assert.deepEqual(model.readOsintState({ se_osint_state: 'junk' }), { visited: [], at: null });
    assert.deepEqual(model.readOsintState({ se_osint_state: { visited: ['a', 3, 'a'], at: 'a' } }), { visited: ['a'], at: 'a' });
});

test('formatAddress returns the authored host as typed', () => {
    assert.equal(formatAddress({ url: 'ledgerwell.example' }), 'ledgerwell.example');
    assert.equal(formatAddress({ url: 'xn--ledgerwll-e3a.example' }), 'xn--ledgerwll-e3a.example');
    assert.equal(formatAddress({ url: 'ledgerwell.exаmple' }), 'ledgerwell.exаmple');
    assert.equal(formatAddress({ url: 'ledgerwell.example' }, { path: '/team' }), 'ledgerwell.example/team');
    assert.equal(formatAddress({ url: 'a.example' }, { url: 'b.example/x' }), 'b.example/x');
    assert.equal(formatAddress(null), '');
});

test('E1-E4 P4-10: start "@home" opens the first site, not the last page visited; without it the last page comes back', () => {
    setGlobals();
    const first = open().getTestState().osint.location;
    window.gameState.globalVariables.se_osint_state = { visited: ['company.notes'], at: 'company.notes' };
    assert.equal(open().getTestState().osint.location, 'company.notes', 'a plain reopen resumes');
    assert.equal(open({ start: '@home' }).getTestState().osint.location, first, '@home ignores the last page');
});

test('R19 F19-2: the status line from a note is cleared when the player moves to another page', () => {
    setGlobals();
    const s = open();
    let o = pick(s, 'row_pierce');
    assert.match(o.live, /^Noted: /);
    assert.match(s.live.textContent, /^Noted: /);
    click(linkTo(s, 'Read the team notes'));
    assert.equal(s.live.textContent, '');
    assert.equal(s.getTestState().osint.live, '');
});

// ── F-E18-3: an address inside a feedback/"Noted:" line must read dark-on-light, not dark-on-dark.
//    The inline span uses class ob-addr (address font only), never ob-address, which is the dark
//    address-bar container; the container keeps its dark box, the inline span has none.
const { addressify } = await import(pathToFileURL(join(dir, 'minigames/osint-browser/osint-browser-minigame.js')));

test('addressify wraps an address in .ob-addr, never the .ob-address container class (F-E18-3)', () => {
    const parts = addressify('Noted: built as first.last@merrin-sallow.example for everyone');
    const spans = parts.filter((p) => p && typeof p === 'object' && p.nodeType === 1);
    assert.equal(spans.length, 1, 'one address span');
    assert.equal(spans[0].getAttribute('class'), 'ob-addr');
    assert.equal(spans[0].textContent, 'first.last@merrin-sallow.example');
    assert.ok(!spans[0].classList.contains('ob-address'), 'must not reuse the dark address-bar class');
});

test('CSS: .ob-addr sets the address font with no box; the .ob-address container keeps its dark box (F-E18-3)', () => {
    const css = readFileSync(join(js, '../css/osint-browser-minigame.css'), 'utf8');
    assert.match(css, /\.ob-addr\s*\{[^}]*font-family:\s*var\(--se-font-address/);
    assert.ok(!/\.ob-addr\s*\{[^}]*background/.test(css), 'the inline address span has no background box');
    assert.match(css, /\.ob-address\s*\{[^}]*background:\s*var\(--ui-bg/, 'the container keeps its dark box');
});

// ── Access slice 9.2 C (ACCESS_MODEL_SLICE_9_2_PLAN.md 8.3): revealed feed posts ─────────────
const { SocialFeed } = await import(pathToFileURL(join(js, 'systems/social-feed.js')));

function feedFor() {
    return new SocialFeed({
        mergeFact(id, entry) { window.gameScenario.social.intelFacts[id] = entry; },
        emit(name, data) { window.eventDispatcher.emit(name, data); }
    });
}
const feedAnswer = (index, id, text, fact = null) => ({
    index, site: 'social', person: 'pierce', done: false,
    post: { id, text, ...(fact ? { fact: fact.id } : {}) }, fact
});
const PET = { id: 'pierce_pet', entry: { label: 'Pet', subject: 'pierce', text: 'Melanie Pierce has a cat called Mittens.' } };

test('9.2 C: revealed feed posts are listed first, newest at the top, then the authored post', () => {
    setGlobals();
    const feed = feedFor();
    feed.apply('pierce', feedAnswer(0, 'feed_pierce_1', 'Mittens knocked my coffee over again.', PET));
    feed.apply('pierce', feedAnswer(1, 'feed_pierce_2', 'Long week in finance, glad it is Friday.'));
    const s = open({ start: 'social.pierce', feed });
    const ids = [...s.container.querySelectorAll('.ob-block')].map((b) => b.getAttribute('data-id'));
    assert.deepEqual(ids.slice(0, 3), ['feed_pierce_2', 'feed_pierce_1', 'post_pierce_jed']);
});

test('9.2 C: clicking a feed post grants its fact once, with its text in the evidence note', () => {
    setGlobals();
    const feed = feedFor();
    feed.apply('pierce', feedAnswer(0, 'feed_pierce_1', 'Mittens knocked my coffee over again.', PET));
    assert.deepEqual(window.gameScenario.social.intelFacts.pierce_pet, { ...PET.entry, noteText: PET.entry.text }, 'merged before it is listed, with its escaped notebook text');
    const s = open({ start: 'social.pierce', feed });
    assert.equal(pick(s, 'feed_pierce_1').last.outcome, 'noted');
    assert.equal(window.gameState.globalVariables.se_intel_pierce_pet, true);
    assert.equal(notes.filter((n) => n.text === PET.entry.text).length, 1);
    assert.equal(pick(s, 'feed_pierce_1').last.outcome, 'already');
    assert.equal(notes.filter((n) => n.text === PET.entry.text).length, 1, 'once');
});

test('9.2 C: an unrevealed feed fact cannot be granted', () => {
    setGlobals();
    const s = open({ start: 'social.pierce', feed: feedFor() });
    s.selectBlock({ id: 'forged', kind: 'post', text: 'x', fact: 'pierce_pet' });
    assert.equal(s.getTestState().osint.last.outcome, 'nothing');
    assert.equal(window.gameState.globalVariables.se_intel_pierce_pet, undefined);
});

test('9.2 C: a profile with no revealed posts renders as it did with no feed', () => {
    setGlobals();
    const plain = text(open({ start: 'social.pierce' }));
    setGlobals();
    const feed = feedFor();
    feed.apply('other', { ...feedAnswer(0, 'feed_hamp', 'Not on this profile.'), person: 'hampshire' });
    assert.equal(text(open({ start: 'social.pierce', feed })), plain);
});

test('9.2 C: an open profile re-renders on npc_posted; another profile does not', () => {
    setGlobals();
    const handlers = new Map();
    const saved = window.eventDispatcher;
    window.eventDispatcher = {
        on(n, cb) { handlers.set(n, [...(handlers.get(n) || []), cb]); },
        off(n, cb) { handlers.set(n, (handlers.get(n) || []).filter((x) => x !== cb)); },
        emit(n, d) { for (const [k, cbs] of handlers) if (k === n || (k.endsWith(':*') && n.startsWith(k.slice(0, -1)))) cbs.forEach((cb) => cb(d, n)); }
    };
    try {
        const feed = feedFor();
        const s = open({ start: 'social.pierce', feed });
        assert.equal(block(s, 'feed_pierce_1'), null);
        s.main.scrollTop = 120;
        // A real browser resets the scroll when the content is cleared; the stub DOM does not
        const render = s._renderMain.bind(s);
        s._renderMain = () => { s.main.scrollTop = 0; render(); };
        feed.apply('pierce', feedAnswer(0, 'feed_pierce_1', 'Mittens knocked my coffee over again.', PET));
        assert.ok(block(s, 'feed_pierce_1'), 'shown without closing the browser');
        assert.equal(s.main.scrollTop, 120, 'review C R1 nit: the scroll position is kept');
        s.cleanup();
        assert.equal((handlers.get('npc_posted:*') || []).length, 0, 'the listener is removed on close');
    } finally { window.eventDispatcher = saved; }
});

test('9.2 C: hostile post text and dates render as plain text, never markup', () => {
    setGlobals();
    const feed = feedFor();
    const hostile = '<img src=x onerror="window.__pwned=1"><b>bold</b> **star** -- `tick`';
    feed.apply('pierce', { ...feedAnswer(0, 'feed_evil', hostile), post: { id: 'feed_evil', text: hostile, date: '<i>today</i>', note: '<script>x</script>' } });
    const s = open({ start: 'social.pierce', feed });
    const b = block(s, 'feed_evil');
    assert.ok(b.querySelector('.ob-post-text img, .ob-post-text b, i, script') === null);
    assert.equal(b.querySelectorAll('img').length, 1, 'the only image is the poster headshot');
    assert.ok(b.textContent.includes(hostile));
    assert.ok(b.textContent.includes('<i>today</i>'));
    assert.equal(window.__pwned, undefined);
});

// ── C3 (ACCESS_MODEL_SLICE_9_2_C3_PLAN.md 4): threads under feed posts ───────────────────────
const replyAnswer = (index, seq, id, text, thread, poster, named, person) => ({
    index, seq, site: 'social', person, done: false, post: { id, text, replyTo: thread },
    replyToNpc: poster, replyToPerson: poster, namedNpc: named, namedPerson: named
});

test('C3: a thread draws under its post, oldest first; the replier\'s profile lists its reply with "Replied to"', () => {
    setGlobals({ se_intel_hampshire_careers: true });
    const feed = feedFor();
    feed.apply('pierce', { ...feedAnswer(0, 'feed_pierce_1', 'The shared drive is down again today.'), seq: 1 });
    feed.apply('hampshire', replyAnswer(0, 2, 'hamp_re', 'Pierce, mine went down too this morning.', 'feed_pierce_1', 'pierce', 'pierce', 'hampshire'));
    feed.apply('pierce', replyAnswer(1, 3, 'pierce_answer', 'Hampshire, did IT ever ring you back?', 'feed_pierce_1', 'pierce', 'hampshire', 'pierce'));
    let s = open({ start: 'social.pierce', feed });
    const replies = [...s.container.querySelectorAll('.ob-thread .ob-reply')].map((r) => r.getAttribute('data-post'));
    assert.deepEqual(replies, ['hamp_re', 'pierce_answer']);
    assert.equal(block(s, 'pierce_answer'), null, 'the answer is not a block of its own');
    assert.ok(s.container.querySelector('.ob-reply-to') === null, 'no "Replied to" line in a thread');
    s = open({ start: 'social.hampshire', feed });
    const own = s.container.querySelector('.ob-reply-own');
    assert.ok(own, 'the reply is listed on its replier\'s profile');
    assert.match(own.querySelector('.ob-reply-to').textContent, /^Replied to /);
    assert.ok(own.querySelector('.ob-thread') === null);
    assert.ok(!text(s).includes('The shared drive is down again today.'), 'the thread post is not repeated');
});

test('C3: a stand-in feed with no repliesFor draws posts with no thread', () => {
    setGlobals();
    const feed = { postsFor: () => [{ id: 'feed_pierce_1', text: 'The shared drive is down again today.' }] };
    const s = open({ start: 'social.pierce', feed });
    assert.ok(block(s, 'feed_pierce_1'));
    assert.ok(s.container.querySelector('.ob-thread') === null);
});

test('C3: a reply arriving re-renders the open thread poster\'s profile; reply text is plain text', () => {
    setGlobals();
    const handlers = new Map();
    const saved = window.eventDispatcher;
    window.eventDispatcher = {
        on(n, cb) { handlers.set(n, [...(handlers.get(n) || []), cb]); },
        off(n, cb) { handlers.set(n, (handlers.get(n) || []).filter((x) => x !== cb)); },
        emit(n, d) { for (const [k, cbs] of handlers) if (k === n || (k.endsWith(':*') && n.startsWith(k.slice(0, -1)))) cbs.forEach((cb) => cb(d, n)); }
    };
    try {
        const feed = feedFor();
        feed.apply('pierce', { ...feedAnswer(0, 'feed_pierce_1', 'The shared drive is down again today.'), seq: 1 });
        const s = open({ start: 'social.pierce', feed });
        assert.ok(s.container.querySelector('.ob-thread') === null);
        const hostile = '<b>bold</b> reply <img src=x onerror="window.__pwned2=1">';
        feed.apply('hampshire', replyAnswer(0, 2, 'hamp_re', hostile, 'feed_pierce_1', 'pierce', 'pierce', 'hampshire'));
        const r = s.container.querySelector('.ob-thread .ob-reply');
        assert.ok(r, 'drawn without closing the browser');
        assert.ok(r.querySelector('.ob-text b, .ob-text img, .ob-text *') === null, 'the headshot is the only image');
        assert.ok(r.textContent.includes(hostile));
        assert.equal(window.__pwned2, undefined);
        s.cleanup();
    } finally { window.eventDispatcher = saved; }
});

// ── Friendface reactions (FRIENDFACE_REACTIONS_PLAN.md sections 4 and 11): chips and names line ──
const rx = (postId, npc, key, person = npc) => ({ postId, npc, person, key });
// jsdom 26 has no PointerEvent: a MouseEvent with a defined pointerType stands in
function ptr(el, type, pointerType = 'mouse') {
    const e = new window.MouseEvent(type, { bubbles: !['pointerenter', 'pointerleave'].includes(type), cancelable: true });
    Object.defineProperty(e, 'pointerType', { value: pointerType });
    el.dispatchEvent(e);
}
// A pointer click as a browser sends it: pointerdown, focus (if not already), click
function tap(el, pointerType = 'mouse') {
    ptr(el, 'pointerdown', pointerType);
    if (document.activeElement !== el) el.focus();
    click(el);
}
function withBus(fn) {
    const handlers = new Map();
    const saved = window.eventDispatcher;
    window.eventDispatcher = {
        on(n, cb) { handlers.set(n, [...(handlers.get(n) || []), cb]); },
        off(n, cb) { handlers.set(n, (handlers.get(n) || []).filter((x) => x !== cb)); },
        emit(n, d) { for (const [k, cbs] of handlers) if (k === n || (k.endsWith(':*') && n.startsWith(k.slice(0, -1)))) cbs.forEach((cb) => cb(d, n)); }
    };
    try { return fn(handlers); } finally { window.eventDispatcher = saved; }
}
// Pierce's post with Like 1 (Sofia Lord) and Sad 2 (Jed Baker, Chris Hampshire); Hampshire's reply
// in its thread with Like 1 (Jed Baker)
function rxFeed() {
    const feed = feedFor();
    feed.apply('pierce', { ...feedAnswer(0, 'feed_pierce_1', 'The shared drive is down again today.'), seq: 1 });
    feed.apply('hampshire', { ...replyAnswer(0, 2, 'hamp_re', 'Pierce, mine went down too.', 'feed_pierce_1', 'pierce', 'pierce', 'hampshire'),
        reactions: [rx('feed_pierce_1', 'hampshire', 'sad')] });
    feed.apply('baker', { ...feedAnswer(0, 'feed_baker_1', 'Lunch at one.'), person: 'baker', seq: 3,
        reactions: [rx('feed_pierce_1', 'baker', 'sad'), rx('feed_pierce_1', 'lord', 'like'), rx('hamp_re', 'baker', 'like')] });
    return feed;
}
const row = (s, postId) => s.container.querySelector(`.ob-reactions[data-post="${postId}"]`);
const chip = (s, postId, key) => s.container.querySelector(`.ob-reaction[data-focus="reaction:${postId}:${key}"]`);
const names = (s, postId) => row(s, postId).querySelector('.ob-reaction-names').textContent;
const layers = (s) => s.getTestState().overlay.layers;

test('reactions: each chip is a button outside the post block, named with the reactors; the names line is there and empty', () => {
    setGlobals({ se_intel_hampshire_careers: true });
    const s = open({ start: 'social.pierce', feed: rxFeed() });
    const r = row(s, 'feed_pierce_1');
    assert.ok(r, 'a row under the post');
    assert.ok(r.closest('.ob-block') === null, 'never inside the post button');
    assert.equal(r.parentElement.className, 'ob-blocks', 'a sibling in ob-blocks');
    const chips = [...r.querySelectorAll('.ob-reaction')];
    assert.deepEqual(chips.map((c) => c.getAttribute('data-key')), ['like', 'sad'], 'key order');
    for (const c of chips) {
        assert.equal(c.tagName, 'BUTTON');
        assert.equal(c.getAttribute('type'), 'button');
        assert.equal(c.hasAttribute('aria-expanded'), false);
        assert.equal(c.querySelector('img').getAttribute('alt'), '');
        // q80: the 16x16 art at a whole 2x, never below 32px
        const img = c.querySelector('img');
        assert.equal(img.className, 'ob-reaction-icon');
        assert.equal(img.getAttribute('width'), '32');
        assert.equal(img.getAttribute('height'), '32');
        assert.equal(img.getAttribute('style'), null, 'no inline size that could override the CSS');
    }
    const sad = chip(s, 'feed_pierce_1', 'sad');
    assert.equal(sad.getAttribute('aria-label'), 'Sad, 2: Jed Baker, Chris Hampshire');
    assert.equal(sad.querySelector('.ob-reaction-count').textContent, '2');
    assert.match(sad.querySelector('img').getAttribute('src'), /\/assets\/icons\/reaction-sad\.png$/);
    const line = r.querySelector('.ob-reaction-names');
    assert.equal(line.getAttribute('aria-hidden'), 'true');
    assert.equal(line.textContent, '');
    // a reply in the thread carries its own row, at the end of its entry
    const reRow = s.container.querySelector('.ob-thread .ob-reply[data-post="hamp_re"] > .ob-reactions:last-child');
    assert.ok(reRow, 'the reply\'s row');
    assert.equal(chip(s, 'hamp_re', 'like').getAttribute('aria-label'), 'Like, 1: Jed Baker');
    // and on the replier's own profile
    const own = open({ start: 'social.hampshire', feed: s.params.feed });
    assert.ok(own.container.querySelector('.ob-reply-own .ob-reactions .ob-reaction'));
    // a post with no reactions (Pierce's authored one) has no row
    const again = open({ start: 'social.pierce', feed: s.params.feed });
    assert.ok(block(again, 'post_pierce_jed'));
    assert.deepEqual([...again.container.querySelectorAll('.ob-reactions')].map((x) => x.getAttribute('data-post')), ['feed_pierce_1', 'hamp_re']);
});

test('reactions: keyboard focus and mouse hover fill the names line; a touch hover fills nothing', () => {
    setGlobals();
    const s = open({ start: 'social.pierce', feed: rxFeed() });
    const sad = chip(s, 'feed_pierce_1', 'sad');
    sad.focus();
    assert.equal(names(s, 'feed_pierce_1'), 'Sad: Jed Baker, Chris Hampshire');
    sad.blur();
    assert.equal(names(s, 'feed_pierce_1'), '');
    ptr(sad, 'pointerenter', 'touch');
    assert.equal(names(s, 'feed_pierce_1'), '', 'a tap\'s emulated hover is ignored');
    ptr(sad, 'pointerenter', 'mouse');
    assert.equal(names(s, 'feed_pierce_1'), 'Sad: Jed Baker, Chris Hampshire');
    ptr(row(s, 'feed_pierce_1'), 'pointerleave', 'mouse');
    assert.equal(names(s, 'feed_pierce_1'), '');
    assert.deepEqual(layers(s), [], 'focus and hover push no layer');
});

test('reactions: a click opens the chip (data-open, one layer); a second click closes it with the chip still focused', () => {
    setGlobals();
    const s = open({ start: 'social.pierce', feed: rxFeed() });
    const sad = chip(s, 'feed_pierce_1', 'sad');
    tap(sad, 'touch');
    assert.ok(sad.hasAttribute('data-open'));
    assert.equal(names(s, 'feed_pierce_1'), 'Sad: Jed Baker, Chris Hampshire');
    assert.deepEqual(layers(s), ['reaction-names']);
    tap(sad, 'touch');
    assert.ok(document.activeElement === sad, 'still focused');
    assert.equal(sad.hasAttribute('data-open'), false);
    assert.equal(names(s, 'feed_pierce_1'), '', 'pointer focus does not keep the line up');
    assert.deepEqual(layers(s), []);
});

test('reactions: the pointer-focus mark clears, so a keyboard focus after two clicks shows its names', () => {
    setGlobals();
    const s = open({ start: 'social.pierce', feed: rxFeed() });
    tap(chip(s, 'feed_pierce_1', 'sad'));
    tap(chip(s, 'feed_pierce_1', 'sad'));
    chip(s, 'feed_pierce_1', 'like').focus();
    assert.equal(names(s, 'feed_pierce_1'), 'Like: Sofia Lord');
});

test('reactions: a press on a keyboard-focused chip released off it still lets the next keyboard focus show its names', () => {
    setGlobals();
    for (const end of ['pointerup', 'pointercancel']) {
        const s = open({ start: 'social.pierce', feed: rxFeed() });
        const sad = chip(s, 'feed_pierce_1', 'sad');
        sad.focus();
        assert.equal(names(s, 'feed_pierce_1'), 'Sad: Jed Baker, Chris Hampshire');
        ptr(sad, 'pointerdown');           // already focused: no focusin, and no click follows
        ptr(document.body, end);           // the press ends off the chip
        chip(s, 'feed_pierce_1', 'like').focus();
        assert.equal(names(s, 'feed_pierce_1'), 'Like: Sofia Lord', `after ${end} off the chip`);
        s.cleanup();
    }
    // Paired: with the press still held, the next focus is pointer focus and shows nothing new
    const s = open({ start: 'social.pierce', feed: rxFeed() });
    ptr(chip(s, 'feed_pierce_1', 'like'), 'pointerdown');
    chip(s, 'feed_pierce_1', 'like').focus();
    assert.equal(names(s, 'feed_pierce_1'), '');
    s.cleanup();
});

test('reactions: a re-render does not turn pointer focus into keyboard focus', () => {
    setGlobals();
    withBus(() => {
        const feed = rxFeed();
        const s = open({ start: 'social.pierce', feed });
        tap(chip(s, 'feed_pierce_1', 'sad'));
        feed.apply('lord', { ...feedAnswer(0, 'feed_lord_1', 'Back from leave.'), person: 'lord', seq: 4, reactions: [rx('feed_pierce_1', 'lord', 'sad')] });
        const sad = chip(s, 'feed_pierce_1', 'sad');
        assert.ok(document.activeElement === sad, 'focus came back to the new chip');
        assert.ok(sad.hasAttribute('data-open'), 'still open after the re-render');
        tap(sad);
        assert.equal(names(s, 'feed_pierce_1'), '');
        assert.equal(sad.hasAttribute('data-open'), false);
    });
});

test('reactions: in a row, an open chip wins over a hovered one; closing it shows the hovered one', () => {
    setGlobals();
    const s = open({ start: 'social.pierce', feed: rxFeed() });
    tap(chip(s, 'feed_pierce_1', 'sad'), 'touch');
    ptr(chip(s, 'feed_pierce_1', 'like'), 'pointerenter', 'mouse');
    assert.equal(names(s, 'feed_pierce_1'), 'Sad: Jed Baker, Chris Hampshire');
    esc();
    assert.equal(names(s, 'feed_pierce_1'), 'Like: Sofia Lord');
});

test('reactions: keyboard focus on another chip moves the open state and removes the layer', () => {
    setGlobals();
    const s = open({ start: 'social.pierce', feed: rxFeed() });
    const like = chip(s, 'feed_pierce_1', 'like');
    like.focus();
    click(like); // Enter on a focused button
    assert.ok(like.hasAttribute('data-open'));
    chip(s, 'feed_pierce_1', 'sad').focus(); // Tab
    assert.equal(names(s, 'feed_pierce_1'), 'Sad: Jed Baker, Chris Hampshire');
    assert.equal(like.hasAttribute('data-open'), false);
    assert.deepEqual(s._layers, []);
});

test('reactions: precedence is per row: an open chip in one row does not blank a hovered chip in another', () => {
    setGlobals();
    const s = open({ start: 'social.pierce', feed: rxFeed() });
    tap(chip(s, 'feed_pierce_1', 'sad'), 'touch');
    ptr(chip(s, 'hamp_re', 'like'), 'pointerenter', 'mouse');
    assert.equal(names(s, 'feed_pierce_1'), 'Sad: Jed Baker, Chris Hampshire');
    assert.equal(names(s, 'hamp_re'), 'Like: Jed Baker');
});

test('reactions: Esc through the overlay closes the names line first, then the browser', () => {
    setGlobals();
    const s = open({ start: 'social.pierce', feed: rxFeed() });
    const sad = chip(s, 'feed_pierce_1', 'sad');
    tap(sad, 'touch');
    esc();
    assert.equal(names(s, 'feed_pierce_1'), '');
    assert.equal(sad.hasAttribute('data-open'), false);
    assert.deepEqual(s._layers, []);
    assert.equal(ended.length, 0, 'the browser is still open');
    esc();
    assert.equal(ended.length, 1, 'the second Esc closes the browser');
});

test('reactions: a keyboard user\'s first Esc closes the open state and leaves the focused names showing', () => {
    setGlobals();
    const s = open({ start: 'social.pierce', feed: rxFeed() });
    const sad = chip(s, 'feed_pierce_1', 'sad');
    sad.focus();
    click(sad);
    assert.deepEqual(layers(s), ['reaction-names']);
    esc();
    assert.equal(sad.hasAttribute('data-open'), false);
    assert.deepEqual(s._layers, []);
    assert.equal(names(s, 'feed_pierce_1'), 'Sad: Jed Baker, Chris Hampshire', 'focus still shows it');
    assert.equal(ended.length, 0);
    esc();
    assert.equal(ended.length, 1);
});

test('reactions: no stale layer after go(), a click on another chip, or closing the minigame', () => {
    setGlobals();
    const feed = rxFeed();
    let s = open({ start: 'social.pierce', feed });
    tap(chip(s, 'feed_pierce_1', 'sad'), 'touch');
    s.go('social');
    assert.deepEqual(s._layers, []);
    esc();
    assert.equal(ended.length, 1, 'Esc then closes the browser');
    setGlobals();
    s = open({ start: 'social.pierce', feed });
    tap(chip(s, 'feed_pierce_1', 'sad'), 'touch');
    tap(chip(s, 'feed_pierce_1', 'like'), 'touch');
    assert.equal(s._layers.length, 1, 'one layer');
    assert.equal(chip(s, 'feed_pierce_1', 'sad').hasAttribute('data-open'), false);
    esc();
    assert.equal(names(s, 'feed_pierce_1'), '');
    tap(chip(s, 'feed_pierce_1', 'like'), 'touch');
    assert.doesNotThrow(() => s.cleanup());
    assert.deepEqual(s._layers, []);
    current = null;
});

test('reactions: focus and an open names line survive npc_reacted and npc_posted re-renders', () => {
    setGlobals();
    withBus((handlers) => {
        const feed = rxFeed();
        const s = open({ start: 'social.pierce', feed });
        const like = chip(s, 'feed_pierce_1', 'like');
        like.focus();
        click(like);
        // npc_posted: a new post on Pierce's profile
        feed.apply('pierce', { ...feedAnswer(1, 'feed_pierce_2', 'Friday at last.'), seq: 5 });
        assert.ok(document.activeElement === chip(s, 'feed_pierce_1', 'like'));
        assert.ok(chip(s, 'feed_pierce_1', 'like').hasAttribute('data-open'));
        // npc_reacted: a reaction carried by a post on another profile
        feed.apply('lord', { ...feedAnswer(0, 'feed_lord_1', 'Back from leave.'), person: 'lord', seq: 6, reactions: [rx('feed_pierce_2', 'lord', 'laugh')] });
        assert.ok(chip(s, 'feed_pierce_2', 'laugh'), 'drawn by the npc_reacted re-render');
        assert.ok(document.activeElement === chip(s, 'feed_pierce_1', 'like'));
        assert.ok(chip(s, 'feed_pierce_1', 'like').hasAttribute('data-open'));
        assert.deepEqual(layers(s), ['reaction-names']);
        s.cleanup();
        assert.equal((handlers.get('npc_reacted:*') || []).length, 0, 'the listener is removed on close');
        current = null;
    });
});

test('reactions: npc_reacted re-renders the target\'s profile and the target reply\'s thread poster only', () => {
    setGlobals({ se_intel_hampshire_careers: true });
    withBus(() => {
        const feed = rxFeed();
        // Pierce's profile draws hamp_re in its thread; the carrying post is Lord's, on another thread
        let s = open({ start: 'social.pierce', feed });
        let renders = 0;
        const render = s._renderMain.bind(s);
        s._renderMain = () => { renders++; render(); };
        feed.apply('lord', { ...feedAnswer(0, 'feed_lord_1', 'Back from leave.'), person: 'lord', seq: 4, reactions: [rx('hamp_re', 'lord', 'laugh')] });
        assert.equal(renders, 1, 'only the npc_reacted re-render reaches the thread poster');
        assert.ok(chip(s, 'hamp_re', 'laugh'));
        // another profile (Hampshire's, which draws hamp_re but not Pierce's post) is not redrawn
        s = open({ start: 'social.hampshire', feed });
        assert.equal(s.place.view, 'social');
        renders = 0;
        const render2 = s._renderMain.bind(s);
        s._renderMain = () => { renders++; render2(); };
        feed.apply('lord', { ...feedAnswer(1, 'feed_lord_2', 'Coffee?'), person: 'lord', seq: 5, reactions: [rx('feed_pierce_1', 'lord', 'laugh')] });
        assert.equal(renders, 0);
    });
});

test('reactions: a missing icon draws the label; counts show; a stand-in feed with no reactionsFor draws no row', () => {
    setGlobals();
    const s = open({ start: 'social.pierce', feed: rxFeed() });
    const img = chip(s, 'feed_pierce_1', 'sad').querySelector('img');
    img.dispatchEvent(new window.Event('error'));
    const sad = chip(s, 'feed_pierce_1', 'sad');
    assert.ok(sad.querySelector('img') === null);
    assert.equal(sad.querySelector('.ob-reaction-label').textContent, 'Sad');
    assert.equal(sad.querySelector('.ob-reaction-count').textContent, '2');
    s._renderMain();
    assert.ok(chip(s, 'feed_pierce_1', 'sad').querySelector('img') === null, 'remembered across a re-render');
    assert.equal(chip(s, 'feed_pierce_1', 'sad').querySelector('.ob-reaction-label').textContent, 'Sad');
    const plain = open({ start: 'social.pierce', feed: { postsFor: () => [{ id: 'feed_pierce_1', text: 'The shared drive is down again today.' }] } });
    assert.ok(block(plain, 'feed_pierce_1'));
    assert.ok(plain.container.querySelector('.ob-reactions') === null);
});

test('F6: a withheld deduction cell says Noted once per block; a second click while pending adds nothing', () => {
    setGlobals();
    social.deduction = { skeleton: { cell_x: { suspect: 'a', slot: 'motive' } } };
    // the block carries a cell the server still withholds; the runtime claims it and answers later
        const patch = (n) => { if (Array.isArray(n)) n.forEach(patch); else if (n && typeof n === 'object') { if (n.id === 'row_baker') n.fact = 'cell_x'; Object.values(n).forEach(patch); } };
    patch(social);
    const claims = [];
    window.deductionRuntime = {
        claimFor: () => ({ via: 'osint', id: 'row_baker' }),
        claimCell: (id) => { claims.push(id); return Promise.resolve({ granted: false }); }
    };
    try {
        const s = open();
        let o = pick(s, 'row_baker');
        assert.equal(o.last.outcome, 'noted');
        assert.deepEqual(o.collected, ['cell_x']);
        o = pick(s, 'row_baker'); // a double click
        assert.equal(o.last.outcome, 'noted');
        assert.deepEqual(o.collected, ['cell_x'], 'the cell is collected once');
        assert.equal(s.container.querySelectorAll('[data-for="row_baker"]').length, 1, 'one Noted line for the block');
    } finally { delete window.deductionRuntime; }
});

test('noteToast and leaveReminder on a withheld (pending) deduction cell: toasts once, and the picked block is not counted as left', () => {
    const alerts = [];
    window.gameAlert = (...a) => alerts.push(a);
    setGlobals();
    social.osint.noteToast = true;
    social.osint.leaveReminder = true;
    social.deduction = { skeleton: { cell_x: { suspect: 'a', slot: 'motive' } } };
    const patch = (n) => { if (Array.isArray(n)) n.forEach(patch); else if (n && typeof n === 'object') { if (n.id === 'row_baker') n.fact = 'cell_x'; Object.values(n).forEach(patch); } };
    patch(social);
    window.deductionRuntime = {
        claimFor: () => ({ via: 'osint', id: 'row_baker' }),
        claimCell: () => Promise.resolve({ granted: false })
    };
    try {
        const s = open();
        pick(s, 'row_baker');
        pick(s, 'row_baker');
        const lines = [...s.container.querySelectorAll('.ob-note-toast')].map((e) => e.textContent);
        assert.deepEqual(lines, ['Noted: added to your notes'], 'one line for the pending pick, no raw cell id');
        alerts.length = 0;
        s.complete(true);
        const drawn = s.getTestState().osint.blocks.filter((x) => x.fact).length;
        const left = alerts.filter((a) => a[1] === 'warning');
        if (drawn > 1) {
            assert.equal(left.length, 1);
            assert.match(left[0][0], new RegExp(`${drawn - 1} clue`), 'the pending pick is not counted as left');
        } else assert.equal(left.length, 0);
    } finally { delete window.deductionRuntime; delete window.gameAlert; }
});

test('a staff row draws the 32px face of a person with a character, inside the clickable block', () => {
    setGlobals();
    social.people.find((p) => p.id === 'pierce').character = 'woman_in_blue_suit';
    const s = open();
    const row = block(s, 'row_pierce');
    const imgs = row.querySelectorAll('img');
    assert.equal(imgs.length, 1);
    const img = imgs[0];
    assert.ok(img.classList.contains('ob-headshot'));
    assert.ok(!img.classList.contains('ob-headshot-default'), 'never the silhouette on a staff row');
    assert.equal(img.getAttribute('src'), '/break_escape/assets/characters/woman_in_blue_suit_headshot.png');
    assert.equal(img.getAttribute('width'), '32');
    assert.equal(img.getAttribute('height'), '32');
    assert.equal(row.querySelector('.ob-staff-name').textContent, 'Melanie Pierce');
    assert.equal(row.querySelector('.ob-staff-address').textContent, 'm.pierce@ledgerwell.example');
    // a person with no character in the same list stays without one
    assert.equal(block(s, 'row_baker').querySelectorAll('img').length, 0);
});

test('a staff row without a character, avatar or npc sheet has no image and the old three spans', () => {
    setGlobals();
    const s = open();
    const row = block(s, 'row_pierce');
    assert.equal(row.querySelectorAll('img').length, 0);
    assert.equal(row.querySelector('.ob-staff-row'), null);
    assert.deepEqual([...row.children].map((c) => c.className), [
        'ob-line ob-staff-name', 'ob-line ob-staff-role', 'ob-line ob-staff-address ob-readable']);
});

test('a staff face that fails to load is removed, leaving no broken image or silhouette', () => {
    setGlobals();
    social.people.find((p) => p.id === 'pierce').character = 'nobody_here';
    const s = open();
    const row = block(s, 'row_pierce');
    row.querySelector('img').dispatchEvent(new window.Event('error'));
    assert.equal(row.querySelectorAll('img').length, 0);
    assert.equal(row.querySelector('.ob-staff-name').textContent, 'Melanie Pierce');
});

test('clicking a staff row with a face still awards its fact', () => {
    setGlobals();
    social.people.find((p) => p.id === 'pierce').character = 'woman_in_blue_suit';
    const s = open();
    // click the face itself: the click bubbles to the block
    click(block(s, 'row_pierce').querySelector('img'));
    assert.equal(window.gameState.globalVariables.se_intel_pierce_role, true);
    assert.deepEqual(s.getTestState().osint.collected, ['pierce_role']);
});

test('pinHints: a Pin click on a no-fact block with a note reads as "not pinned" (question mark, amber), not as done', () => {
    setGlobals();
    social.osint.pinHints = true;
    const s = open();
    click(siteButton(s, 'tools'));
    click(s.container.querySelector('.ob-tool[data-tool="name_baker"]'));
    const o = pick(s, 'r_jed');
    assert.equal(o.last.outcome, 'info');
    const fb = s.container.querySelector('[data-for="r_jed"]');
    assert.ok(fb.classList.contains('is-unpinned'));
    assert.ok(!block(s, 'r_jed').classList.contains('is-noted'));
    assert.match(fb.querySelector('img, svg, .ob-icon')?.outerHTML || '', /mark-question/);
    assert.match(fb.textContent, /Same employer and role/, 'the block\'s own note is still the line shown');
});

test('pinHints off: a no-fact note keeps the plain tick line (no unpinned styling)', () => {
    setGlobals();
    const s = open();
    click(siteButton(s, 'tools'));
    click(s.container.querySelector('.ob-tool[data-tool="name_baker"]'));
    pick(s, 'r_jed');
    const fb = s.container.querySelector('[data-for="r_jed"]');
    assert.ok(!fb.classList.contains('is-unpinned'));
    assert.match(fb.querySelector('img, svg, .ob-icon')?.outerHTML || '', /mark-tick/);
});

test('a lookup brings its results to the top of the page when they are not all in view, clear of the tutorial strip', () => {
    const rect = (top, height) => ({ left: 0, right: 600, width: 600, top, height, bottom: top + height });
    const proto = window.HTMLElement.prototype;
    const real = proto.getBoundingClientRect;
    let main = null;
    let resultsAt = 500;   // in page coordinates: below a 60..360 page
    let stripAt = null;
    proto.getBoundingClientRect = function () {
        if (this.classList.contains('ob-main')) return rect(60, 300);
        if (this.classList.contains('ob-results')) return rect(resultsAt - (main?.scrollTop || 0), 100);
        if (this.classList.contains('tutorial-panel')) return rect(stripAt, 56);
        return real.call(this);
    };
    Object.defineProperty(window, 'innerHeight', { value: 375, configurable: true });
    try {
        const run = () => {
            setGlobals();
            const s = open({ social });
            if (stripAt !== null) {
                const o = document.body.appendChild(document.createElement('div'));
                o.className = 'tutorial-overlay tutorial-over-minigame';
                o.appendChild(document.createElement('div')).className = 'tutorial-panel';
            }
            main = s.main;
            let at = 0;
            Object.defineProperty(main, 'scrollTop', { get: () => at, set: (v) => { at = v; }, configurable: true });
            s._toolId = 'hunter';
            s._renderMain = () => {
                main.innerHTML = '<section class="ob-results"></section>';
            };
            s._renderMain();
            s._revealResults();
            return resultsAt - at;
        };
        assert.equal(run(), 60, 'below the page: to its top');
        resultsAt = 100;
        assert.equal(run(), 100, 'all in view: not moved');
        resultsAt = 500; stripAt = 4;   // strip 4..60 at the top
        assert.equal(run(), 60);
        stripAt = 30;   // 30..86 covers the head of the page
        assert.equal(run(), 86, 'under the strip at the top');
        resultsAt = 280; stripAt = 315;   // a strip at the foot covers 315..371
        assert.equal(run(), 60, 'under the strip at the foot: moved up');
    } finally {
        proto.getBoundingClientRect = real;
    }
});

test('hideIf: a noted post stays noted after it is hidden, and a hidden open profile falls back to the list', () => {
    setGlobals();
    const profile = social.osint.sites.find((x) => x.id === 'social').profiles.find((p) => p.person === 'pierce');
    profile.posts.find((p) => p.id === 'post_pierce_jed').hideIf = 'post_gone';
    profile.hideIf = 'profile_private';
    const s = open();
    click(siteButton(s, 'social'));
    click(linkTo(s, 'Melanie Pierce'));
    pick(s, 'post_pierce_jed');
    const noted = clone(notes);
    const held = Object.keys(window.gameState.globalVariables).filter((k) => k.startsWith('se_intel_'));
    assert.equal(noted.length, 1);

    window.gameState.globalVariables.post_gone = true;
    s.go('social.pierce');
    assert.equal(block(s, 'post_pierce_jed'), null);

    window.gameState.globalVariables.profile_private = true;
    s._renderMain(); // the profile goes while it is open
    assert.ok(s.container.querySelector('.ob-profiles'), 'the People list');
    assert.ok(!linkTo(s, 'Melanie Pierce'));
    assert.deepEqual(notes, noted, 'the Notebook entry is untouched');
    for (const key of held) assert.equal(window.gameState.globalVariables[key], true, key);
});

test('hideIf on one post: only it goes, authored or live, and the others stay in the feed', () => {
    setGlobals();
    const profile = social.osint.sites.find((x) => x.id === 'social').profiles.find((p) => p.person === 'pierce');
    profile.posts.push({ id: 'post_extra', text: 'Still here.' }, { id: 'post_list', text: 'Soon private.', hideIf: ['noted', 'private'] });
    const feed = {
        postsFor: () => [{ id: 'live_kept', text: 'Live and kept.' }, { id: 'live_gone', text: 'Live and gone.', hideIf: 'private' }],
        repliesFor: () => [], reactionsFor: () => []
    };
    const s = open({ feed });
    click(siteButton(s, 'social'));
    click(linkTo(s, 'Melanie Pierce'));
    assert.match(text(s), /Soon private\./, 'none true');
    assert.match(text(s), /Live and gone\./);
    window.gameState.globalVariables.noted = true;
    s._renderMain();
    assert.match(text(s), /Soon private\./, 'some true');
    window.gameState.globalVariables.private = true;
    s._renderMain();
    assert.doesNotMatch(text(s), /Soon private\.|Live and gone\./);
    assert.match(text(s), /Still here\./);
    assert.match(text(s), /Live and kept\./);
});

// The real SocialFeed with its live deps (the toast goes to w.gameAlert), so hideIf has to survive
// the feed's own copy of the post
const { liveDeps } = await import(pathToFileURL(join(js, 'systems/social-feed.js')));
function realFeed() {
    const toasts = [];
    const w = {
        gameScenario: window.gameScenario, gameState: window.gameState,
        gameAlert: (message) => toasts.push(message)
    };
    const feed = new SocialFeed(liveDeps({}, w));
    return { feed, toasts };
}
const item = (index, post, extra = {}) => ({ index, site: 'social', person: 'pierce', post, fact: null, ...extra });
function openPierce(feed) {
    const s = open({ feed });
    click(siteButton(s, 'social'));
    click(linkTo(s, 'Melanie Pierce'));
    return s;
}

for (const way of ['apply', 'restore']) {
    for (const [kind, hideIf] of [['string', 'private'], ['list', ['noted', 'private']]]) {
        test(`hideIf through the real feed (${way}, ${kind}): kept, hidden while it holds, back when it stops`, () => {
            setGlobals();
            const { feed, toasts } = realFeed();
            const send = (index, id, extra) => {
                const it = item(index, { id, text: `Text of ${id}.`, ...extra });
                if (way === 'apply') feed.apply('pierce', it);
                else feed.restore({ pierce: { site: 'social', person: 'pierce', posts: [it] } });
            };
            send(0, 'live_kept');
            send(1, 'live_gone', { hideIf });
            assert.deepEqual(feed.postsFor('social', 'pierce').map((p) => p.hideIf), [hideIf, undefined]);
            const s = openPierce(feed);
            assert.match(text(s), /Text of live_gone\./, 'false');
            window.gameState.globalVariables.noted = true;
            window.gameState.globalVariables.private = true;
            s._renderMain();
            assert.doesNotMatch(text(s), /Text of live_gone\./, 'true');
            assert.match(text(s), /Text of live_kept\./);
            const before = toasts.length;
            send(2, 'live_while', { hideIf });
            assert.equal(toasts.length, before, 'no toast while it holds');
            window.gameState.globalVariables.private = false;
            window.gameState.globalVariables.noted = false;
            s._renderMain();
            assert.match(text(s), /Text of live_gone\./, 'false again');
            send(3, 'live_after', { hideIf });
            assert.equal(toasts.length, way === 'apply' ? before + 1 : 0);
        });
    }
}

const reply = (index, id, extra = {}) => ({ index, site: 'social', person: 'hampshire', replyToNpc: 'pierce', replyToPerson: 'pierce',
    namedNpc: 'pierce', namedPerson: 'pierce', post: { id, text: `Text of ${id}.`, replyTo: 'p_thread', ...extra }, fact: null });
function openProfile(s, person) {
    click(siteButton(s, 'social'));
    if (linkTo(s, 'All profiles')) click(linkTo(s, 'All profiles'));
    click(s.container.querySelector(`a.ob-profile-link[data-focus*="${person}"]`) || linkTo(s, person === 'pierce' ? 'Melanie Pierce' : s._profileName({ person })));
}

test('hideIf through the real feed: a reply to a hidden post is hidden on both profiles and gets no toast', () => {
    setGlobals({ se_intel_hampshire_careers: true });
    const { feed, toasts } = realFeed();
    feed.apply('pierce', item(0, { id: 'p_thread', text: 'Thread post.', hideIf: 'private' }));
    feed.apply('hampshire', reply(0, 'r_one'));
    const s = open({ feed });
    for (const person of ['pierce', 'hampshire']) {
        openProfile(s, person);
        assert.match(text(s), /Text of r_one\./, `${person}, shown`);
    }
    window.gameState.globalVariables.private = true;
    for (const person of ['pierce', 'hampshire']) {
        openProfile(s, person);
        assert.doesNotMatch(text(s), /Text of r_one\./, `${person}, hidden`);
    }
    const before = toasts.length;
    feed.apply('hampshire', reply(1, 'r_two'));
    assert.equal(toasts.length, before, 'no toast for a reply to a hidden post');
    window.gameState.globalVariables.private = false;
    feed.apply('hampshire', reply(2, 'r_three'));
    assert.equal(toasts.length, before + 1);
});

test('hideIf through the real feed: a reply whose post is not stored is judged on its own', () => {
    setGlobals({ se_intel_hampshire_careers: true, private: true });
    const { feed, toasts } = realFeed();
    feed.apply('hampshire', reply(0, 'r_alone'));
    feed.apply('hampshire', reply(1, 'r_gone', { hideIf: 'private' }));
    assert.equal(toasts.length, 1);
    const s = open({ feed });
    openProfile(s, 'hampshire');
    assert.match(text(s), /Text of r_alone\./);
    assert.doesNotMatch(text(s), /Text of r_gone\./);
});

test('hideIf: techniques are heard only from the posts and blocks on show', () => {
    setGlobals({ private: true });
    const profile = social.osint.sites.find((x) => x.id === 'social').profiles.find((p) => p.person === 'pierce');
    profile.posts = [{ id: 'm_kept', text: 'Kept.' }, { id: 'm_gone', text: 'Gone.', hideIf: 'private' }];
    profile.blocks = [{ id: 'b_kept', text: 'Kept too.' }, { id: 'b_gone', text: 'Gone too.', hideIf: 'private' }];
    const heard = [];
    window.heardTechniques = { mentioned: (thing) => heard.push(thing.id) };
    try {
        const s = open({ feed: null });
        openProfile(s, 'pierce');
        assert.deepEqual([...new Set(heard)].sort(), ['b_kept', 'm_kept']);
    } finally {
        delete window.heardTechniques;
    }
});
