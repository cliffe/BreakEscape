// Phone lock screens (sweep faults F7, F8, F9): the PIN pad and the combination lock fit a
// 667x375 sideways phone, and the dial arrows and the shared close X have 40px+ touch targets.
// Reads the CSS, no browser, so the sizes are sums of the declared values.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(path.join(here, '../../public/break_escape/css', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

let pass = 0;
function check(name, fn) {
    try { fn(); pass++; console.log('ok   ' + name); }
    catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; }
}
/** Top-level blocks as [head, body] pairs. */
function blocks(src) {
    const out = [];
    for (let i = 0; ;) {
        const open = src.indexOf('{', i);
        if (open < 0) return out;
        let depth = 1, j = open + 1;
        while (depth) { if (src[j] === '{') depth++; else if (src[j] === '}') depth--; j++; }
        out.push([src.slice(i, open).trim(), src.slice(open + 1, j - 1)]);
        i = j;
    }
}
function matches(head, { w, h, coarse }) {
    return head.replace('@media', '').split(',').some((q) =>
        [...q.matchAll(/\(([a-z-]+):\s*([a-z0-9.]+?)(px)?\)/g)].every(([, k, v]) =>
            k === 'max-width' ? w <= +v : k === 'min-width' ? w >= +v
                : k === 'max-height' ? h <= +v : k === 'min-height' ? h >= +v
                    : k === 'pointer' ? coarse && v === 'coarse' : false));
}
/** Declarations for one exact selector at a viewport, later rules winning. */
function style(file, selector, view) {
    const out = {};
    const walk = (src) => {
        for (const [head, body] of blocks(src)) {
            if (head.startsWith('@media')) { if (matches(head, view)) walk(body); continue; }
            if (!head.split(',').map((s) => s.trim()).includes(selector)) continue;
            for (const decl of body.split(';')) {
                const at = decl.indexOf(':');
                if (at > 0) out[decl.slice(0, at).trim()] = decl.slice(at + 1).trim();
            }
        }
    };
    walk(read(file));
    return out;
}
const px = (v) => parseFloat(v);

const side = { w: 667, h: 375, coarse: true };
const upright = { w: 390, h: 844, coarse: true };
const desktop = { w: 1280, h: 720, coarse: false };

check('F9: sideways PIN keypad has its own full-height column and fits the plate', () => {
    const pin = (s, v = side) => style('pin.css', s, v);
    const pad = pin('.pin-minigame-interface > .pin-minigame-keypad');
    assert.equal(pad['grid-column'], '2');
    assert.equal(pad['grid-row'], '1 / -1');
    assert.equal(pin('.pin-minigame-interface > *')['grid-column'], '1');
    assert.equal(pin('.pin-minigame-interface > .pin-minigame-locked-hint')['grid-column'], '1');
    const v = pin('.pin-minigame-interface');
    const key = px(v['--pin-key-h']), gap = px(v['--pin-pad-gap']), inset = px(v['--pin-pad-pad']);
    assert.ok(key >= 40);
    const display = px(pin('.pin-minigame-interface > .pin-minigame-display-container').height);
    const keypadHeight = display + 4 * key + 3 * gap + 2 * inset + 4;
    const [top, , bottom] = pin('.pin-minigame-game-container').padding.split(' ').map(px);
    // the plate is 331px high at 667x375 (sweep measurement)
    assert.ok(top + keypadHeight + bottom <= 331, `keypad column needs ${top + keypadHeight + bottom}px`);
    const keyWidth = (px(pad.width) - 2 * inset - 2 * gap) / 3;
    assert.ok(keyWidth >= 40);
});

check('F9: phones 700px wide and over: the keypad holds the top of the right column', () => {
    for (const view of [{ w: 740, h: 360, coarse: true }, { w: 932, h: 430, coarse: true }]) {
        const pad = style('pin.css', '.pin-minigame-interface > .pin-minigame-keypad', view);
        assert.equal(pad['grid-row'], '1 / -1');
        assert.equal(pad['align-self'], 'start');   // stays in view beside a long left column
        assert.equal(pad.position, 'sticky');
    }
});

check('F9: upright and desktop PIN layout unchanged', () => {
    for (const v of [upright, desktop]) {
        assert.equal(style('pin.css', '.pin-minigame-interface > .pin-minigame-keypad', v)['grid-row'], undefined);
    }
});

check('F7: three dials fit across 667px', () => {
    const c = (s) => style('combination-minigame.css', s, side);
    const display = c('.combination-dial-display');
    const box = px(display.width) + 2 * px(display.padding.split(' ')[1] ?? display.padding) + 4;
    assert.ok(box - 4 >= 96, 'two 48px digits need 96px');
    const row = 2 * px(c('.combination-dial-arrow').width) + box + 2 * px(c('.combination-dial-row').gap);
    const dials = c('.combination-dials');
    const total = 3 * row + 2 * px(dials.gap) + 2 * px(dials['padding-left']);
    // the frame holds about 630px at 667x375 (sweep shot)
    assert.ok(total <= 615, `dials are ${total}px wide`);
});

check('F7: dial arrows take a 40px+ tap on touch without meeting each other', () => {
    for (const v of [side, upright]) {
        const after = style('combination-minigame.css', '.combination-dial-arrow::after', v);
        assert.equal(after.position, 'absolute');
        assert.equal(style('combination-minigame.css', '.combination-dial-arrow', v).position, 'relative');
        const reach = -px(after.inset) - 2;   // past the 2px border
        assert.ok(36 + 2 * reach >= 40);
        const groups = style('combination-minigame.css', '.combination-dials', v);
        assert.ok(2 * reach <= px(groups.gap), 'neighbouring dials\' areas overlap');
    }
    assert.equal(style('combination-minigame.css', '.combination-dial-arrow::after', desktop).content, undefined);
});

// F8 needed no change: the shared X already reaches past its art. This guards it.
check('F8: shared close X has a 40px+ target on touch', () => {
    for (const v of [side, upright]) {
        const after = style('minigames-framework.css', '.minigame-close-button::after', v);
        assert.equal(after.position, 'absolute');
        const box = px(style('minigames-framework.css', '.minigame-close-button', v).width);
        for (const border of [4, 6]) assert.ok(box - 2 * border - 2 * px(after.inset) >= 40);
    }
});

console.log(`${pass} passed`);
