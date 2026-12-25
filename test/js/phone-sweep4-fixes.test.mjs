// Phone sweep 4 (safety games and desk exercises): one test per fault fixed.
// Run with: node test/js/phone-sweep4-fixes.test.mjs
// PHONE_SWEEP4_ROOT points the same checks at another tree (to see them fail without the fixes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = process.env.PHONE_SWEEP4_ROOT || join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => readFileSync(join(root, 'public/break_escape', p), 'utf8');
const css = (name) => read(`css/${name}.css`).replace(/\/\*[\s\S]*?\*\//g, '');
const src = (p) => read(`js/${p}.js`);

// Top-level blocks of a sheet as [header, body], braces matched
function blocks(text) {
    const out = [];
    let depth = 0, start = 0, open = 0;
    for (let i = 0; i < text.length; i++) {
        if (text[i] === '{') { if (depth++ === 0) open = i; }
        else if (text[i] === '}' && --depth === 0) {
            out.push([text.slice(start, open).trim(), text.slice(open + 1, i)]);
            start = i + 1;
        }
    }
    return out;
}
const media = (text, query) => blocks(text).filter(([h]) => h === `@media ${query}`).map(([, b]) => b).join('\n');
const base = (text) => blocks(text).filter(([h]) => !h.startsWith('@')).map(([h, b]) => `${h} {${b}}`).join('\n');
function rule(text, selector) {
    const found = blocks(text).filter(([h]) => h.split(',').map((s) => s.trim()).includes(selector));
    return found.map(([, b]) => b).join('\n');
}
function has(text, selector, ...decls) {
    const body = rule(text, selector);
    for (const d of decls) {
        const [prop, value] = d.split(/:\s*/);
        const re = new RegExp(`(?:^|[;\\n])\\s*${prop}:\\s*${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(?:;|$)`, 'm');
        assert.match(body, re, `${selector} { ${d} }`);
    }
}

test('P70: on a short screen the drug library scrolls as one, with sticky column headers', () => {
    const m = media(css('drug-library-integrity-minigame'), '(max-height: 500px)');
    has(m, '.dli-wrap', 'overflow-y: auto');
    has(m, '.dli-panel', 'flex: 0 0 auto', 'overflow: visible');
    has(m, '.dli-lib-table th', 'position: sticky', 'top: 0');
    has(m, '.dli-run-bar', 'bottom: 0');
    // The console is the scroller there, so the SCROLL cue watches it and the panel's stays away
    has(m, '.dli-wrap > .scroll-cue', 'display: none !important');
    const js = src('minigames/drug-library-integrity/drug-library-integrity-minigame');
    assert.match(js, /this\._wrapScrollCue = attachScrollCue\(wrap\)/);
    assert.match(js, /this\._wrapScrollCue\.destroy\(\)/);
});

test('P71: upright, the two diff panes stack', () => {
    const m = media(css('drug-library-integrity-minigame'), '(max-width: 600px)');
    has(m, '.dli-diff-split', 'grid-template-columns: 1fr');
    has(m, '.dli-diff-table td', 'padding: 3px 4px');
});

test('P73: the pump MORE BELOW button is 40px on touch', () => {
    has(media(css('infusion-pump-minigame'), '(pointer: coarse)'), '.ip-more-below', 'min-height: 40px', 'box-sizing: border-box');
});

test('P74: on a narrow phone the docked clock label wraps instead of being cut', () => {
    const dock = media(css('hud'), '(max-width: 899.98px), (max-height: 500px)');
    has(media(dock, '(max-width: 480px)'),
        'body:not(:has(.doom-bar--on)):has(.minigame-container) #scenario-timer-display .scenario-timer-label',
        'white-space: normal', '-webkit-line-clamp: 2', 'line-height: 8px');
});

test('P75: sideways, open Details sits beside the diagram', () => {
    const m = media(css('network-architecture-minigame'), '(max-height: 500px) and (orientation: landscape)');
    has(m, '.nad-body:has(> .nad-detail.nad-detail-open)', 'flex-direction: row');
    has(m, '.nad-detail.nad-detail-open', 'flex: 0 0 40%');
});

test('P76: sideways, a picked log row\'s detail is laid over the filters, with a way back', () => {
    const sheet = css('log-filter-minigame');
    has(base(sheet), '.lf-detail-back', 'display: none');
    const m = media(sheet, '(orientation: landscape) and (max-height: 500px)');
    has(m, '.lf-filter-pane', 'box-sizing: border-box', 'width: 220px');
    has(m, '.lf-session-detail', 'position: absolute', 'width: 220px');
    has(m, '.lf-detail-back', 'display: block', 'min-height: 40px');
    // The buttons come before the fields, so [FLAG SESSION] is in view when a row is picked
    has(m, '.lf-session-detail', 'display: grid');
    has(m, '.lf-detail-actions', 'display: contents');
    has(m, '.lf-detail-grid', 'order: 1');
    const js = src('minigames/log-filter/log-filter-minigame');
    assert.match(js, /back\.addEventListener\('click', \(\) => \{\s*this\._clearSelection\(\);[\s\S]{0,160}filterPane\?\.querySelector\?\.\('select, input, button'\)\?\.focus/);
    assert.match(js, /_clearSelection\(\) \{[^}]*this\._selectedEntry = null;/);
});

test('P78: the reason ANNOTATE is disabled stays beside the button, in view', () => {
    const js = src('minigames/scada-historian/scada-historian-minigame');
    assert.match(js, /annotate\.appendChild\(this\._annotateBtn\)/);
    assert.match(js, /annotate\.appendChild\(this\._annotateNote\)/);
    const sheet = css('scada-historian-minigame');
    has(base(sheet), '.sh-annotate-box', 'flex-direction: column', 'flex-shrink: 0');
    has(media(sheet, '(pointer: coarse)'), '.sh-annotate-box', 'position: sticky', 'bottom: -10px');
    has(media(sheet, '(max-width: 600px) and (orientation: landscape) and (max-height: 500px)'),
        '.sh-left-panel', 'max-height: none', 'width: 180px');
});

// A box that scrolls down, enough of the DOM for the cue
function fakeBox({ content, client }) {
    const listeners = {};
    const box = {
        scrollTop: 0, clientHeight: client, children: [], listeners,
        get scrollHeight() { return content + (this.children[0]?.style.display === 'block' ? 20 : 0); },
        addEventListener: (n, f) => { listeners[n] = f; }, removeEventListener: (n) => { delete listeners[n]; },
        appendChild(el) { this.children.push(el); el.remove = () => { this.children.length = 0; }; },
    };
    const doc = { createElement: () => ({ style: {}, offsetHeight: 20, setAttribute() {}, addEventListener() {}, removeEventListener() {} }) };
    return { box, doc };
}

async function scrollCue() {
    const dir = mkdtempSync(join(tmpdir(), 'phone-sweep4-'));
    writeFileSync(join(dir, 'scroll-cue.mjs'), src('utils/scroll-cue'));
    return import(pathToFileURL(join(dir, 'scroll-cue.mjs')).href);
}

test('P80/P81: the MORE BELOW cue shows while content lies below, on phones only', async () => {
    const { attachMoreBelowCue } = await scrollCue();
    const phone = { matchMedia: () => ({ matches: true }) };
    const { box, doc } = fakeBox({ content: 600, client: 300 });
    const c = attachMoreBelowCue(box, { document: doc, window: phone });
    assert.equal(c.cue.textContent, 'MORE BELOW');
    assert.equal(c.cue.style.position, 'sticky');
    assert.equal(c.cue.style.display, 'block');
    assert.equal(c.cue.style.visibility, 'visible');
    box.scrollTop = 320; box.listeners.scroll();
    assert.equal(c.cue.style.visibility, 'hidden', 'hidden at the end');
    c.destroy();
    assert.equal(box.children.length, 0);

    const fits = fakeBox({ content: 300, client: 300 });
    assert.equal(attachMoreBelowCue(fits.box, { document: fits.doc, window: phone }).cue.style.display, 'none');
    const desk = fakeBox({ content: 600, client: 300 });
    const d = attachMoreBelowCue(desk.box, { document: desk.doc, window: { matchMedia: () => ({ matches: false }) } });
    assert.equal(d.cue.style.display, 'none');
});

test('P80: the alarm panel has the cue, and stacks it under the panel', () => {
    assert.match(src('minigames/alarm-panel/alarm-panel-minigame'), /this\._moreBelow = attachMoreBelowCue\(this\.gameContainer\)/);
    has(media(css('alarm-panel-minigame'), '(max-width: 600px), (max-height: 500px)'), '.ap-game-container', 'flex-direction: column');
    // Centred while it fits; plain flex-start left an empty band below on an upright phone
    assert.doesNotMatch(css('alarm-panel-minigame'), /justify-content:\s*flex-start/);
    // The drug library's bar matches its panel's narrow padding, or the SCROLL cue shows for nothing
    has(media(css('drug-library-integrity-minigame'), '(max-width: 600px)'), '.dli-run-bar', 'margin: 14px -10px -10px', 'padding-left: 10px');
});

test('P81: the emergency stop panel has the cue', () => {
    assert.match(src('minigames/esd-pushbutton/esd-pushbutton-minigame'),
        /this\._moreBelow = attachMoreBelowCue\(this\.gameContainer\?\.querySelector\?\.\('\.esd-panel'\)\)/);
});

test('P82: forensic log tables scroll in their own box, with the SCROLL cue', () => {
    has(base(css('forensic-data-platform-minigame')), '.fdp-log-scroll', 'overflow-x: auto', 'max-width: 100%');
    const js = src('minigames/forensic-data-platform/forensic-data-platform-minigame');
    assert.match(js, /<div class="fdp-log-scroll"><table class="fdp-log-table">/);
    assert.match(js, /querySelectorAll\?\.\('\.fdp-log-scroll'\)[^;]*attachScrollCue\(el\)/);
});

test('P84: the newest guess scrolls into view, clear of a shorter control bar', () => {
    assert.match(src('minigames/password-guesser/password-guesser-minigame'),
        /this\.rowNodes\[this\.run\.index - 1\]\?\.li\?\.scrollIntoView\?\.\(\{ block: 'nearest' \}\)/);
    const sheet = css('password-guesser-minigame');
    has(base(sheet), '.epr-gs-root .epr-gs-row', 'scroll-margin-bottom: 88px');
    has(media(sheet, '(max-width: 600px)'), '.epr-gs-root .epr-gs-row', 'scroll-margin-bottom: 216px');
    const short = media(sheet, '(max-height: 500px)');
    has(short, '.epr-gs-root .epr-gs-controls', 'flex-wrap: nowrap');
    has(short, '.epr-gs-root .epr-gs-row', 'scroll-margin-bottom: 64px');
});

test('P85: the assistant\'s reload note has light ink on the dark backdrop', () => {
    const sheet = base(css('assistant-chat-minigame'));
    has(sheet, '.ac-root .ac-reload-note.se-notice', 'color: #cfe0d9');
});

test('P86: the missed-call row\'s badge and time sit at the right-hand edge', () => {
    has(base(css('phone-chat-minigame')), '.contact-meta', 'margin-left: auto');
});

test('held hit notices leave out (Esc) on a touch-first device', () => {
    const js = src('systems/player-damage-interrupt');
    assert.match(js, /deps\.touch \?\? tm\?\.touchFirst === true\) \? '' : ' \(Esc\)'/);
    assert.match(js, /Close the phone\$\{escHint\(deps\)\} to fight back\./);
    assert.match(js, /step away\$\{escHint\(deps\)\} to fight back\./);
});
