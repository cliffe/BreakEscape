// Messages start under the strip that shows while the assistant reads mail (systems/mythos-mailbox.js), never over
// its Skip, Stop or X: during a run, once it has finished, and when messages held behind a panel are let go.
// jsdom has no layout, so boxes are given by hand, from the live check at 844x390 and 390x844.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { applyLanes, LANE_GAP, TIDE_SHORT_CLASS } from '../../public/break_escape/js/ui/hud-lanes.js';

function page(w, h, strip) {
    const win = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true }).window;
    Object.defineProperty(win, 'innerWidth', { value: w, configurable: true });
    Object.defineProperty(win, 'innerHeight', { value: h, configurable: true });
    win.Element.prototype.getBoundingClientRect = function () {
        const r = this._r || [0, 0, 0, 0];
        return { left: r[0], top: r[1], right: r[2], bottom: r[3], width: r[2] - r[0], height: r[3] - r[1] };
    };
    const doc = win.document;
    const pill = doc.createElement('div');
    pill.id = 'toggle-buttons-container';
    pill._r = [w - 220, 16, w - 16, 76];
    const toasts = doc.createElement('div');
    toasts.id = 'notification-container';
    const box = doc.createElement('div');
    box.setAttribute('data-mythos-mailbox', '');
    box._r = strip;
    doc.body.append(pill, toasts);
    return { win, doc, toasts, box, top: () => parseInt(toasts.style.top, 10) };
}

for (const [name, w, h, strip] of [['sideways', 844, 390, [102, 84, 742, 202]], ['upright', 390, 844, [8, 144, 382, 274]], ['desktop', 1280, 800, [320, 90, 960, 170]]]) {
    test(`${name}: messages start a gap under the strip, don't creep, and go back when it closes`, () => {
        const p = page(w, h, strip);
        applyLanes(p.doc, p.win);
        const home = p.top();
        assert.ok(home < strip[3], 'without the strip they start where it would be');
        p.doc.body.append(p.box);
        for (let i = 0; i < 3; i++) {
            applyLanes(p.doc, p.win);
            assert.equal(p.top(), strip[3] + LANE_GAP);
        }
        p.box._r = [strip[0], strip[1], strip[2], strip[3] + 20];   // the finished line is taller
        applyLanes(p.doc, p.win);
        assert.equal(p.top(), strip[3] + 20 + LANE_GAP);
        p.box.remove();
        applyLanes(p.doc, p.win);
        assert.equal(p.top(), home);
        p.win.close();
    });
}

test('messages held behind a panel start under the strip once the panel has closed', () => {
    const p = page(390, 844, [8, 144, 382, 274]);
    p.doc.body.append(p.box);
    p.win.MinigameFramework = { currentMinigame: {} };
    applyLanes(p.doc, p.win);
    p.win.MinigameFramework.currentMinigame = null;
    const toast = p.doc.createElement('div');
    toast.className = 'notification info';
    p.toasts.append(toast);
    applyLanes(p.doc, p.win);
    assert.equal(p.top(), 274 + LANE_GAP);
    p.win.close();
});

test('on a sideways phone the messages under the strip are slim, and only there', () => {
    const p = page(844, 390, [102, 84, 742, 202]);
    const slim = () => p.doc.body.classList.contains(TIDE_SHORT_CLASS);
    applyLanes(p.doc, p.win);
    assert.equal(slim(), false);
    p.doc.body.append(p.box);
    applyLanes(p.doc, p.win);
    assert.equal(slim(), true);
    p.box.remove();
    applyLanes(p.doc, p.win);
    assert.equal(slim(), false);
    p.win.close();
    const up = page(390, 844, [8, 144, 382, 274]);
    up.doc.body.append(up.box);
    applyLanes(up.doc, up.win);
    assert.equal(up.doc.body.classList.contains(TIDE_SHORT_CLASS), false);
    up.win.close();
});
