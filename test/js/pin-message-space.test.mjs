// A wrong PIN must not move the keys: the message's space is reserved by a hidden sizer holding
// the longest wrong-PIN line, the attempts log has one fixed height per size, and a long title
// stays clear of the close X. PIN_JS / PIN_CSS point the test at other copies of the sources.
// Run with: node test/js/pin-message-space.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, '../../public/break_escape');
const root = mkdtempSync(join(tmpdir(), 'pin-space-'));
const dir = join(root, 'minigames');
mkdirSync(join(dir, 'pin'), { recursive: true });
mkdirSync(join(dir, 'framework'));
mkdirSync(join(root, 'utils'));
writeFileSync(join(root, 'utils', 'lock-scope-refusal.js'), readFileSync(join(pub, 'js/utils/lock-scope-refusal.js'), 'utf8'));
writeFileSync(join(root, 'utils', 'scroll-cue.js'), readFileSync(join(pub, 'js/utils/scroll-cue.js'), 'utf8'));
writeFileSync(join(dir, 'framework', 'base-minigame.js'), `
export class MinigameScene {
    constructor(container, params) { this.container = container; this.params = params; }
    showFailure() {}
    showSuccess() {}
    addEventListener() {}
    getTestState() { return {}; }
    cleanup() {}
}
`);
writeFileSync(join(dir, 'pin', 'pin-minigame.mjs'),
    readFileSync(process.env.PIN_JS || join(pub, 'js/minigames/pin/pin-minigame.js'), 'utf8'));

class El {
    constructor() {
        this.children = []; this.attrs = {}; this.className = ''; this.own = '';
        this.style = {}; this.dataset = {};
        this.classList = {
            add: (c) => { this.className = `${this.className} ${c}`.trim(); },
            contains: (c) => this.className.split(' ').includes(c),
            remove() {}, toggle() {}
        };
    }
    // as the DOM does: reading joins the children, assigning replaces them
    get textContent() { return this.own + this.children.map(c => c.textContent).join(''); }
    set textContent(v) { this.own = String(v); this.children = []; }
    set innerHTML(v) { this.textContent = ''; this.html = v; }
    appendChild(c) { this.children.push(c); c.parent = this; return c; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    addEventListener() {}
    removeEventListener() {}
    find(cls) {
        if (this.className.split(' ').includes(cls)) return this;
        for (const c of this.children) { const f = c.find(cls); if (f) return f; }
        return null;
    }
}
globalThis.document = { createElement: () => new El() };
globalThis.window = { breakEscapeConfig: { gameId: 1 } };
const { PinMinigame } = await import(pathToFileURL(join(dir, 'pin', 'pin-minigame.mjs')).href);

function pad(params) {
    const pin = new PinMinigame({}, { pinLength: 4, type: 'safe', ...params });
    pin.gameContainer = new El();
    pin.createPinInterface();
    const ui = pin.gameContainer.children[0];
    const slot = ui.find('pin-minigame-message-slot');
    assert.ok(slot, 'the pad has a message slot');
    assert.ok(ui.children.includes(slot), 'the slot is the interface child');
    const [sizer, line] = slot.children;
    return { pin, ui, slot, sizer, line };
}

const hint = 'The notice board by the door lists who holds which code.';
const pads = {
    hint: { maxAttempts: 5, lockable: { scenarioData: { wrongPinHint: hint } } },
    'no hint': { maxAttempts: 3, lockable: { scenarioData: {} } },
    cracker: { hasPinCracker: true, lockable: { doorProperties: { wrongPinHint: hint } } }
};

for (const [name, params] of Object.entries(pads)) {
    test(`${name} pad: the sizer holds the wrong-PIN line at the highest attempts count`, () => {
        const { pin, sizer, line } = pad(params);
        assert.equal(sizer.className, 'pin-minigame-message-sizer');
        assert.equal(line, pin.messageLineElement);
        const sized = sizer.textContent;
        assert.ok(sized.startsWith('Incorrect PIN.'));
        // the first wrong code leaves the most attempts
        pin.displayElement = new El();
        pin.attemptCount = 1;
        pin.handleFailure();
        assert.equal(line.textContent, sized);
        assert.equal(line.children.length, sizer.children.length);
        pin.showPinMessage('');
        assert.equal(line.textContent, '');
        assert.equal(line.children.length, 0, 'the hint element goes with the line');
        assert.equal(sizer.textContent, sized, 'showing and clearing leaves the sizer alone');
        assert.equal(sizer.className, 'pin-minigame-message-sizer');
    });
}

test('the sizer is hidden from screen readers and is not the live region', () => {
    const { sizer, line } = pad(pads.hint);
    assert.equal(sizer.attrs['aria-hidden'], 'true');
    assert.equal(sizer.attrs.role, undefined);
    assert.equal(sizer.attrs['aria-live'], undefined);
    assert.equal(line.attrs.role, 'status');
    assert.equal(line.attrs['aria-live'], 'polite');
    assert.equal(line.attrs['aria-hidden'], undefined);
    assert.equal(line.className, 'pin-minigame-message');
});

test('the hint has its own element in the line and the sizer, as text', () => {
    const markup = '<b>Look</b> at the plate.';
    const { pin, ui, sizer, line } = pad({ maxAttempts: 5, lockable: { wrongPinHint: markup } });
    pin.displayElement = new El();
    pin.attemptCount = 1;
    pin.handleFailure();
    for (const el of [sizer, line]) {
        assert.equal(el.children.length, 1);
        assert.equal(el.children[0].className, 'pin-minigame-message-hint');
        assert.equal(el.children[0].textContent, markup);
        assert.equal(el.children[0].html, undefined);
        assert.equal(el.textContent, `Incorrect PIN. 4 attempts remaining.\n${markup}`);
    }
    assert.ok(ui.className.split(' ').includes('pin-minigame-hinted'));
});

test('the cracker verdict is short only when there is a hint; counts are unchanged', () => {
    assert.equal(pad(pads.cracker).sizer.textContent, `Incorrect PIN.\n${hint}`);
    assert.equal(pad({ hasPinCracker: true }).sizer.textContent, "Incorrect PIN. Read the cracker's lights and try again.");
    assert.equal(pad(pads.hint).sizer.textContent, `Incorrect PIN. 4 attempts remaining.\n${hint}`);
});

test('a pad without a wrongPinHint is not marked as hinted', () => {
    for (const params of [pads['no hint'], { hasPinCracker: true }, { lockedHint: 'Ask at the desk.' }]) {
        const { ui, sizer } = pad(params);
        assert.ok(!ui.className.includes('pin-minigame-hinted'));
        assert.equal(sizer.children.length, 0);
    }
});

// Every rule in the sheet, with the @media it sits in ('' outside one)
const css = readFileSync(process.env.PIN_CSS || join(pub, 'css/pin.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const all = [];
(function walk(block, media) {
    for (let i = 0, open; (open = block.indexOf('{', i)) >= 0;) {
        const head = block.slice(i, open).trim();
        let depth = 1, j = open + 1;
        for (; depth && j < block.length; j++) depth += block[j] === '{' ? 1 : block[j] === '}' ? -1 : 0;
        const body = block.slice(open + 1, j - 1);
        if (head.startsWith('@media')) walk(body, head);
        else if (!head.startsWith('@')) {
            const decls = Object.fromEntries(body.split(';').filter(d => d.includes(':'))
                .map(d => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]));
            all.push({ media, selectors: head.split(',').map(s => s.trim().replace(/\s+/g, ' ')), decls });
        }
        i = j;
    }
})(css, '');
const rule = (selector, media = '') => {
    const found = all.filter(r => r.selectors.includes(selector) && (media ? r.media.includes(media) : !r.media));
    assert.ok(found.length, `no rule for ${selector} ${media}`);
    return Object.assign({}, ...found.map(r => r.decls));
};

test('the attempts log has a fixed height equal to its max-height at every size', () => {
    const logs = all.filter(r => r.selectors.some(s => s.endsWith('.pin-minigame-attempts-log'))
        && (r.decls.height || r.decls['max-height']));
    assert.ok(logs.length >= 6);
    for (const r of logs) assert.equal(r.decls.height, r.decls['max-height'], `${r.media} ${r.selectors}`);
    assert.equal(rule('.pin-minigame-attempts-log').height, '136px');
    assert.ok(parseInt(rule('.pin-minigame-attempts-log', '(max-width: 600px)').height, 10) <= 88);
    assert.equal(rule('.pin-minigame-interface:has(.pin-minigame-locked-hint) .pin-minigame-attempts-log',
        '(max-height: 700px) and (max-width: 600px)').height, '40px');
});

test('on phone widths the title is padded clear of the X on both sides', () => {
    const title = rule('.pin-minigame-title', '(max-width: 600px)');
    // 15px in + 30px wide + 14px of hit area, less the plate's 20px side padding
    const sides = title.padding.split(' ');
    assert.ok(parseInt(sides[1], 10) >= 15 + 30 + 14 - 20);
    assert.equal(sides.length, 2, 'the same left and right');
    assert.equal(title['box-sizing'], 'border-box', 'padding stays inside max-width: 100%');
});

test('the slot stacks sizer and line in one cell and both wrap alike', () => {
    const slot = rule('.pin-minigame-message-slot');
    assert.equal(slot.display, 'grid');
    assert.equal(slot['align-items'], 'start');
    assert.equal(slot.width, '100%');
    assert.equal(rule('.pin-minigame-message-slot > *')['grid-area'], '1 / 1');
    assert.equal(rule('.pin-minigame-message-sizer').visibility, 'hidden');
    // every rule that sizes the line sizes the sizer too (the 601-699px collapse apart)
    for (const r of all.filter(r => r.selectors.includes('.pin-minigame-message'))) {
        assert.ok(r.selectors.includes('.pin-minigame-message-sizer'), `${r.media} sizes the line alone`);
    }
    assert.equal(rule('.pin-minigame-message-sizer')['min-height'], '56px');
    assert.equal(rule('.pin-minigame-message-slot', '(max-height: 840px)').margin, '0 auto');
    assert.equal(rule('.pin-minigame-message-slot', '(min-width: 700px)')['max-width'], '400px');
});

test('601-699px sideways: nothing is reserved and an empty line collapses', () => {
    const m = '(min-width: 601px) and (max-width: 699px)';
    assert.equal(rule('.pin-minigame-message-slot > .pin-minigame-message-sizer', m).display, 'none');
    assert.equal(rule('.pin-minigame-message-slot > .pin-minigame-message:empty', m)['min-height'], '0');
    assert.equal(rule('.pin-minigame-interface > .pin-minigame-message-slot', m).margin, '0 0 8px');
    assert.equal(rule('.pin-minigame-interface > .pin-minigame-message-slot:has(> .pin-minigame-message:empty)', m).margin, '0');
});

test('the hint is 16px on 18px, and a hinted pad trims around it without touching the keys', () => {
    const h = rule('.pin-minigame-message-hint');
    assert.equal(h.display, 'block');
    assert.equal(h['font-size'], '16px');
    assert.equal(h['line-height'], '18px');
    assert.equal(h['font-family'], undefined, 'inherits VT323, as the lockedHint uses');
    const upright = '(max-width: 600px)', side = '(max-height: 520px) and (min-width: 700px)';
    assert.equal(rule('.pin-minigame-interface.pin-minigame-hinted', upright).gap, '10px');
    assert.equal(rule('.pin-minigame-hinted .pin-minigame-message-slot', upright).margin, '0 auto');
    assert.equal(rule('.pin-minigame-hinted .pin-minigame-attempts-log', side).height, '40px');
    for (const r of all.filter(r => r.selectors.some(s => s.includes('pin-minigame-hinted')))) {
        assert.ok(!r.selectors.some(s => /pin-minigame-(key|keypad)\b/.test(s)), 'no key is resized');
    }
});

test('the pad says MORE BELOW through the shared cue, as the last thing in the plate, and drops it on close', () => {
    const { pin } = pad(pads.cracker);
    const cue = pin.gameContainer.children.at(-1);
    assert.ok(cue.className.split(' ').includes('scroll-cue-below'));
    assert.equal(pin._moreBelow.cue, cue);
    let removed = 0;
    cue.remove = () => { removed++; };
    PinMinigame.prototype.cleanup.call(pin);
    assert.equal(removed, 1);
    assert.equal(pin._moreBelow, null);
    PinMinigame.prototype.cleanup.call(pin); // a second close is harmless
    assert.equal(removed, 1);
});

test('sideways, the MORE BELOW badge sits left of the keypad, not over ENTER (m07 cable vault, 844x390)', () => {
    const side = '(max-height: 520px) and (min-width: 700px)';
    const cue = rule('.pin-minigame-game-container > .scroll-cue-below', side);
    assert.equal(cue['align-self'], 'flex-start');
    assert.match(cue['margin-left'], /^0 !important$/, "beats the cue's inline margin-left: auto");
    assert.equal(rule('.pin-minigame-interface > .pin-minigame-keypad', side)['grid-column'], '2');
});
