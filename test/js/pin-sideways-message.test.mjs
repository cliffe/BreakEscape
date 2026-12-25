// Sideways phone PIN pad (BRIEF2 A2, A3): a wrong code is seen wherever the plate is scrolled (a copy of the message line
// level with the pinned display, over the left column), and the pinned display stops clear of the close X at 601-699px wide.
// PIN_JS / PIN_CSS point the test at other copies of the sources. Run with: node test/js/pin-sideways-message.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, '../../public/break_escape');
const css = readFileSync(process.env.PIN_CSS || join(pub, 'css/pin.css'), 'utf8');
const root = mkdtempSync(join(tmpdir(), 'pin-side-'));
const dir = join(root, 'minigames');
mkdirSync(join(dir, 'pin'), { recursive: true });
mkdirSync(join(dir, 'framework'));
mkdirSync(join(root, 'utils'));
for (const f of ['lock-scope-refusal.js', 'scroll-cue.js']) writeFileSync(join(root, 'utils', f), readFileSync(join(pub, 'js/utils', f), 'utf8'));
writeFileSync(join(dir, 'framework', 'base-minigame.js'), `export class MinigameScene { addEventListener() {} showFailure() {} cleanup() {} }`);
writeFileSync(join(dir, 'pin', 'pin-minigame.mjs'), readFileSync(process.env.PIN_JS || join(pub, 'js/minigames/pin/pin-minigame.js'), 'utf8'));
let sideways = true;
globalThis.window = { matchMedia: () => ({ matches: sideways }) };
globalThis.document = { createElement: () => ({ children: [], appendChild(c) { this.children.push(c); } }) };
const { PinMinigame } = await import(pathToFileURL(join(dir, 'pin', 'pin-minigame.mjs')).href);

const block = q => { const i = css.lastIndexOf(`@media ${q} {`); assert.ok(i >= 0, q); return css.slice(i, css.indexOf('\n}', i)); };
const rect = (top, bottom, left = 0, width = 0) => ({ getBoundingClientRect: () => ({ top, bottom, left, width }) });

function pad(slotTop) {
    const float = { hidden: true, style: {}, className: '', textContent: '', appendChild() {}, parentNode: rect(60, 122, 500, 236) };
    const pin = Object.create(PinMinigame.prototype);
    Object.assign(pin, { messageFloatElement: float, messageSlotElement: rect(slotTop, slotTop + 32, 40, 400), gameContainer: rect(20, 350),
        messageLineElement: { textContent: '', appendChild() {} } });
    return { pin, float };
}

test('a wrong code with its row scrolled off the top shows a copy beside the pinned display, over the left column', () => {
    sideways = true;
    const { pin, float } = pad(-30);
    pin.showPinMessage('Wrong PIN. 3 attempts left.', 'wrong');
    assert.equal(float.hidden, false);
    assert.equal(float.textContent, 'Wrong PIN. 3 attempts left.');
    assert.equal(float.style.left, '-460px', 'lined up with the message row in the left column');
    assert.equal(float.style.width, '400px');
    assert.match(float.className, /wrong/);
    pin.showPinMessage('');
    assert.equal(float.hidden, true, 'the next key clears it');
});

test('no copy while the row is in view, or on any other layout', () => {
    sideways = true;
    let { pin, float } = pad(100);
    pin.showPinMessage('Wrong PIN.', 'wrong');
    assert.equal(float.hidden, true, 'row in view');
    sideways = false;
    ({ pin, float } = pad(-30));
    pin.showPinMessage('Wrong PIN.', 'wrong');
    assert.equal(float.hidden, true, 'desktop and upright');
    sideways = true;
});

test('any digit clears the copy, not only the first of a code', () => {
    sideways = true;
    const { pin, float } = pad(-30);
    Object.assign(pin, { currentInput: '12', pinLength: 4, dustSet: null, updateDisplay() {} });
    pin.showPinMessage('The dust does not take.');
    assert.equal(float.hidden, false);
    pin.handleNumberInput('3');
    assert.equal(pin.currentInput, '123');
    assert.equal(float.hidden, true);
});

test('the copy sits level with the display, takes no taps, and is hidden outside the sideways query', () => {
    assert.match(css, /\n\.pin-minigame-message-float \{ display: none; \}/);
    const b = block('(max-height: 500px) and (min-width: 601px)');
    assert.match(b, /\.pin-minigame-message-float:not\(\[hidden\]\) \{[^}]*position: absolute;[^}]*top: 0;/);
    assert.match(b, /\.pin-minigame-message-float:not\(\[hidden\]\) \{[^}]*pointer-events: none;/);
    assert.doesNotMatch(b, /radius/);
});

test('sideways: display and keys are held in one area, and can never close up over each other', () => {
    // The first of this query's two blocks holds the layout (the message copy has the second)
    const q = '@media (max-height: 500px) and (min-width: 601px) {';
    const i = css.indexOf(q); assert.ok(i >= 0);
    const b = css.slice(i, css.indexOf('\n}', i));
    const rule = sel => { const at = b.indexOf(`${sel} {`); assert.ok(at >= 0, sel); return b.slice(at, b.indexOf('}', at)); };
    const display = rule('.pin-minigame-interface > .pin-minigame-display-container');
    const keypad = rule('.pin-minigame-interface > .pin-minigame-keypad');
    for (const r of [display, keypad]) { assert.match(r, /grid-row: 1 \/ -1;/); assert.match(r, /grid-column: 2;/); assert.match(r, /align-self: start;/); }
    assert.match(display, /\btop: 0;/);
    assert.match(display, /\bheight: 62px;/);
    assert.match(keypad, /\btop: 62px;/);
    assert.match(keypad, /margin: 62px 0 0;/);
    // A held item stops at the end of its area: the display's bottom margin is the keypad's height, so they stop together
    assert.match(keypad, /\bheight: var\(--pin-pad-h\);/);
    assert.match(display, /margin: 0 0 var\(--pin-pad-h\);/);
    assert.match(rule('.pin-minigame-game-container > .scroll-cue-below'), /align-self: flex-start;/, 'MORE BELOW is not over a key');
});
