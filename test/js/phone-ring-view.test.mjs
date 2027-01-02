import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bannerEdge, screenFractionOf, openRingView, RING_VIEW_CLASS } from '../../public/break_escape/js/minigames/phone-chat/phone-ring-view.js';

function el() {
    const o = {
        children: [], listeners: {}, classes: new Set(), parent: null, textContent: '',
        setAttribute() {},
        appendChild(c) { c.parent = o; o.children.push(c); },
        remove() { if (o.parent) o.parent.children = o.parent.children.filter((c) => c !== o); },
        addEventListener(n, f) { o.listeners[n] = f; },
    };
    o.classList = { add: (c) => o.classes.add(c), remove: (c) => o.classes.delete(c) };
    return o;
}

test('the banner moves to the bottom only when the person is near the top', () => {
    assert.equal(bannerEdge(0.2), 'bottom');
    assert.equal(bannerEdge(0.5), 'top');
    assert.equal(bannerEdge(null), 'top');
    assert.equal(bannerEdge(-2), 'top');
});

test('screenFractionOf reads the person against the camera view', () => {
    const sprite = { y: 150, scene: { cameras: { main: { worldView: { y: 100, height: 200 } } } } };
    const win = { npcManager: { getNPC: (id) => (id === 'nadia' ? { _sprite: sprite } : null) } };
    assert.equal(screenFractionOf('nadia', win), 0.25);
    assert.equal(screenFractionOf('tom', win), null);
});

test('the ringing view names the person, hangs up, and restores', () => {
    const box = el();
    let hung = 0;
    const view = openRingView(box, { name: 'Nadia', onHangUp: () => hung++ }, { createElement: el });
    assert.ok(box.classes.has(RING_VIEW_CLASS));
    const [line, button] = box.children[0].children;
    assert.equal(line.textContent, 'Calling Nadia...');
    button.listeners.click({ preventDefault() {}, stopPropagation() {} });
    assert.equal(hung, 1);
    view.pickedUp();
    assert.equal(line.textContent, 'Nadia picked up.');
    view.end();
    view.end();
    assert.equal(box.children.length, 0);
    assert.equal(box.classes.has(RING_VIEW_CLASS), false);
});

test('the phone opens it only for inRoom and ends it wherever the dial stops', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/minigames/phone-chat/phone-chat-minigame.js', import.meta.url), 'utf8');
    assert.match(src, /if \(!npc\?\.inRoom \|\| !this\.container\) return;/);
    assert.match(src, /_stopDial\(\) \{\s*this\._endRingView\(\);/);
    assert.match(src, /if \(this\._ringView\) this\._pickUp\(npcId\); else this\._connectOutgoing\(npcId\);/);
});
