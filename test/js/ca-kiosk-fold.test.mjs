// Phone on its side (844x390): the kiosk Choices and the triage result keep buttons off the text
// and mark content below the fold. Source checks; layout itself is proven in a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const read = (p) => readFileSync(new URL(`../../public/break_escape/${p}`, import.meta.url), 'utf8');
const runner = read('css/episode-runner.css');
const triage = read('css/inbox-triage-minigame.css');

test('Choices: Next is not pinned on a short screen', () => {
    assert.match(runner, /@media \(max-height: 500px\) \{[\s\S]*?\.epr-sbx-root \.epr-sbx-card > \.epr-sbx-confirm \{ position: static;/);
});

test('result: buttons sit beside the text and the figures follow the feedback on a short screen', () => {
    assert.match(triage, /@media \(max-height: 500px\) \{\s*\.tri-result \{ flex-direction: row; \}/);
    assert.match(triage, /> \.tri-numbers,\s*\.tri-result > \.tri-result-body > \.tri-reported \{ order: 1; \}/);
});

test('both screens attach the More below cue, hidden on taller screens', () => {
    assert.match(read('js/minigames/episode-runner/consequence-sandbox.js'), /attachMoreBelowCue\(this\.gameContainer\)/);
    assert.match(read('js/minigames/inbox-triage/inbox-triage-minigame.js'), /attachMoreBelowCue\(body\)/);
    for (const css of [runner, triage]) assert.match(css, /@media \(min-height: 501px\) \{[^}]*\.scroll-cue-below \{ display: none !important; \}/);
});

test('inbox brief: Start sits beside the scrolling text on a short screen only', () => {
    assert.match(triage, /\.tri-brief-body \{ display: contents; \}\s*@media \(max-height: 500px\) \{\s*\.tri-brief:not\(\[hidden\]\) \{ display: flex; overflow: hidden; \}/);
    assert.match(triage, /@media \(min-height: 501px\) \{\s*\.tri-brief-body > \.scroll-cue-below \{ display: none !important; \}/);
    const js = read('js/minigames/inbox-triage/inbox-triage-minigame.js');
    assert.match(js, /panel\.append\(p, start\);\s*this\._briefCue = attachMoreBelowCue\(p\);/);
});

test('kiosk launch button: beside the text on a short screen only', () => {
    assert.match(runner, /@media \(max-height: 500px\) \{\s*\.epr-panel:has\(> \.epr-launch:not\(\.epr-ring-again\)\) \{ display: grid;/);
    assert.match(runner, /> \.epr-launch:not\(\.epr-ring-again\) \{ grid-column: 2; grid-row: 1 \/ span 2;/);
});

test('walk panels and the kiosk first screen: text in its own box, buttons beside it', () => {
    const js = read('js/minigames/episode-runner/episode-runner-minigame.js');
    for (const name of ['_renderStepAway', '_renderSlipCard', '_renderDebriefHold', '_renderBeat', '_renderBriefCards', '_renderBrief']) {
        const from = js.indexOf(`\n    ${name}(`);
        assert.match(js.slice(from, js.indexOf('\n    }\n', from)), /this\._sideButtons\(panel\);/, name);
    }
    assert.match(js, /this\._panelCue = attachMoreBelowCue\(box\);/);
    assert.match(runner, /@media \(min-height: 501px\) \{\s*\.epr-scrollbox > \.scroll-cue-below \{ display: none !important; \}/);
});

test('scrolling text boxes can be reached by keyboard', () => {
    assert.match(read('js/minigames/inbox-triage/inbox-triage-minigame.js'), /'tri-brief-body'\);\s*p\.tabIndex = 0;/);
    assert.match(read('js/minigames/episode-runner/episode-runner-minigame.js'), /'epr-scrollbox'\);\s*box\.tabIndex = 0;/);
});

test('inbox brief on a tall screen: the cue shows only when the brief overflows', async () => {
    const js = read('js/minigames/inbox-triage/inbox-triage-minigame.js');
    assert.match(js, /this\._briefPanelCue = attachMoreBelowCue\(panel, \{ anySize: true \}\);/);
    assert.match(triage, /@media \(max-height: 500px\) \{[^@]*\.tri-brief > \.scroll-cue-below \{ display: none !important; \}/);

    const { attachMoreBelowCue } = await import(`data:text/javascript,${encodeURIComponent(read('js/utils/scroll-cue.js'))}`);
    // A laptop (no phone media query matches) with a 600px panel holding this much brief.
    const cueFor = (contentHeight) => {
        const { window } = new JSDOM('<section></section>');
        window.matchMedia = () => ({ matches: false });
        const panel = window.document.querySelector('section');
        Object.defineProperties(panel, { scrollHeight: { value: contentHeight }, clientHeight: { value: 600 } });
        return attachMoreBelowCue(panel, { anySize: true }).cue;
    };
    assert.equal(cueFor(900).style.display, 'block', 'overflowing');
    assert.equal(cueFor(900).style.visibility, 'visible');
    assert.equal(cueFor(600).style.display, 'none', 'fitting');
});

test('a near-miss tap on a focusable scrolling box scrolls it; a tap on a button does not', async () => {
    const { scrollOnWhenTapped } = await import(`data:text/javascript,${encodeURIComponent(read('js/utils/scroll-cue.js'))}`);
    // A finger 10px above the label, landing on the element picked by `on`.
    const tap = (on, types = ['click']) => {
        const { window } = new JSDOM(`<section tabindex="-1"><div id="box" tabindex="0"><p>text</p>
            <div style="display: contents" tabindex="0"><p id="wrapped">text</p></div><button>Start</button>
            <div tabindex="0" id="other">field</div><span id="cue"></span></div></section>`);
        const doc = window.document;
        const box = doc.getElementById('box');
        const cue = doc.getElementById('cue');
        cue.getBoundingClientRect = () => ({ left: 100, right: 180, top: 176, bottom: 200, width: 80, height: 24 });
        Object.defineProperties(box, { clientHeight: { value: 200 }, scrollHeight: { value: 600 } });
        let scrolled = 0;
        box.scrollBy = () => { scrolled += 1; };
        scrollOnWhenTapped(box, cue, { reach: true });
        const fire = (type, detail) => {
            const e = new window.MouseEvent(type, { bubbles: true, cancelable: true, detail, clientX: 140, clientY: 166 });
            Object.defineProperty(e, 'pointerType', { value: 'touch' });
            doc.querySelector(on).dispatchEvent(e);
        };
        // A finger's whole press, so the click is judged by where the press began (detail 1)
        for (const type of types) fire(type, type === 'click' && types.length > 1 ? 1 : 0);
        return scrolled;
    };
    assert.equal(tap('#box > p'), 1, 'text of the focusable box');
    assert.equal(tap('#box'), 1, 'the box itself');
    assert.equal(tap('#wrapped'), 1, 'text in a focusable wrapper with no box');
    assert.equal(tap('button'), 0, 'a real button');
    assert.equal(tap('#other'), 0, 'another focusable thing');
    const press = ['pointerdown', 'pointerup', 'click'];
    for (const on of ['#box > p', '#box', '#wrapped']) assert.equal(tap(on, press), 1, `full press on ${on}`);
    for (const on of ['button', '#other']) assert.equal(tap(on, press), 0, `full press on ${on}`);
});
