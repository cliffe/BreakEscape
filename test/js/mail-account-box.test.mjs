// Mail review M2: the account box shortens only when "Name <address>" does not fit, and the list
// keeps the full lines. jsdom has no layout, so widths are stubbed: 8px a character.
// Run with: node test/js/mail-account-box.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/minigames/mail-client/mail-client-minigame.js'), 'utf8');
import { JSDOM } from 'jsdom';

// The two methods under test are lifted from the class, so no import graph is needed.
const method = (name) => {
    const start = src.indexOf(`\n    ${name}(`);
    assert.ok(start >= 0, `${name} exists`);
    return src.slice(start, src.indexOf('\n    }\n', start) + 6);
};
const { window } = new JSDOM('<!doctype html><body><div><span></span><select></select></div></body>');
const Box = new Function(`return class { ${method('_accountOptionText')} ${method('_fitAccount')} unreadOf() { return 0; } }`)();

let room = 0;
Object.defineProperty(window.HTMLSelectElement.prototype, 'offsetWidth', {
    get() { return this.style.visibility === 'hidden' ? this.options[0].textContent.length * 8 : room; }
});

const ME = { id: 'guest', displayName: 'Operator', address: 'guest@workstation.example' };
const OTHER = { id: 'free', displayName: 'T. Test', address: 'tarnside.test@freemail.example' };
const make = () => {
    const sw = window.document.querySelector('select');
    sw.textContent = '';
    const box = Object.assign(new Box(), { account: ME, switcher: sw, accountLabel: null });
    for (const a of [ME, OTHER]) {
        const o = window.document.createElement('option');
        o.value = a.id;
        o.textContent = box._accountOptionText(a);
        sw.appendChild(o);
    }
    return { box, texts: () => [...sw.options].map((o) => o.textContent) };
};
const FULL = 'Operator <guest@workstation.example>';
const OTHER_FULL = 'T. Test <tarnside.test@freemail.example>';

test('m5: after the width watch is stopped, the next render watches again', () => {
    const Watched = new Function(`return class { ${method('_watchWidth')} _fitAccount() {} }`)();
    let made = 0;
    const root = { ownerDocument: { defaultView: { ResizeObserver: class { constructor() { made += 1; } observe() {} disconnect() {} } } } };
    const box = Object.assign(new Watched(), { root });
    box._watchWidth();
    box._watchWidth();
    assert.equal(made, 1);
    box._narrowOff();
    box._watchWidth();
    assert.equal(made, 2);
});

test('M2: a box with room keeps Name <address>', () => {
    room = 400;
    const { box, texts } = make();
    box._fitAccount();
    assert.deepEqual(texts(), [FULL, OTHER_FULL]);
});

test('M2: a box without room shows the address; the list in use has the full lines again', () => {
    room = 220;
    const { box, texts } = make();
    box._fitAccount();
    assert.deepEqual(texts(), [ME.address, OTHER_FULL]);
    box._accountInUse = true;
    box._fitAccount();
    assert.deepEqual(texts(), [FULL, OTHER_FULL]);
    box._accountInUse = false;
    room = 400;
    box._fitAccount();
    assert.deepEqual(texts(), [FULL, OTHER_FULL]);
});

test('focus alone does not open the list; an opening key does, and Escape shortens again', () => {
    assert.ok(!/\[[^\]]*'focus'[^\]]*\]\) \{\s*this\.addEventListener\(this\.switcher/.test(src), 'focus is not wired');
    const Keys = new Function(`return class { ${method('_accountOptionText')} ${method('_fitAccount')} ${method('_accountEvent')} ${method('_accountUse')} unreadOf() { return 0; } }`)();
    room = 220;
    const { box, texts } = make();
    Object.setPrototypeOf(box, Keys.prototype);
    box._fitAccount();
    for (const e of [{ type: 'keydown', key: 'Tab' }, { type: 'keydown', key: 'Shift' }, { type: 'keyup', key: 'Tab' }]) box._accountEvent(e);
    assert.deepEqual(texts(), [ME.address, OTHER_FULL]);
    for (const type of ['keydown', 'keyup']) {
        box._accountEvent({ type: 'keydown', key: 'Enter' });
        assert.deepEqual(texts(), [FULL, OTHER_FULL]);
        box._accountEvent({ type, key: 'Escape' });
        assert.deepEqual(texts(), [ME.address, OTHER_FULL], type);
    }
});
