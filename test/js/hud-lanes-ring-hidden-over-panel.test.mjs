// The ringing banner steps aside while any panel or minigame is open and returns on close if the
// call is still ringing. Real ringer, real NPCManager and real hud-lanes (applyLanes) on the ring
// harness's jsdom window. The ringtone belongs to the ringer, not the banner, so it runs on while
// the banner is hidden. A call answered, declined or missed meanwhile does not come back.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeWorld, endCall } from './phone-ring-harness.mjs';
import { applyLanes } from '../../public/break_escape/js/ui/hud-lanes.js';

const npc = { id: 'caller', displayName: 'Caller One' };
const ringConfig = () => ({ handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0 });

async function ringing() {
    const w = makeWorld({ npcs: [npc] });
    w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
    await w.advance(300);
    assert.ok(w.banner(), 'the call rings');
    const layer = w.win.document.getElementById('phone-ring-layer');
    const lanes = () => applyLanes(w.win.document, w.win);
    const hidden = () => layer.style.display === 'none';
    const shown = () => !!w.banner() && layer.style.display !== 'none';
    return { w, layer, lanes, hidden, shown };
}

test('hidden while a minigame is open, shown again on close while still ringing', async () => {
    const { w, layer, lanes, hidden, shown } = await ringing();
    try {
        lanes();
        assert.ok(shown(), 'shown with nothing open');
        w.fw.startMinigame('pin', null, {});
        lanes();
        assert.ok(hidden(), 'hidden over the panel');
        assert.ok(w.banner(), 'the ringer still holds the banner');
        assert.equal(layer.style.top, '', 'no inline placement left over the panel');
        w.fw.endMinigame(true);
        lanes();
        assert.ok(shown(), 'back on close');
    } finally { w.restore(); }
});

test('a workstation popup counts as a panel', async () => {
    const { w, lanes, hidden, shown } = await ringing();
    try {
        const laptop = w.win.document.createElement('div');
        laptop.id = 'laptop-popup';
        laptop.style.display = 'block';
        w.win.document.body.appendChild(laptop);
        lanes();
        assert.ok(hidden(), 'hidden over the popup');
        laptop.style.display = 'none';
        lanes();
        assert.ok(shown(), 'back when the popup closes');
    } finally { w.restore(); }
});

test('two panels in a row: never shown while one is open, shown at the end', async () => {
    const { w, lanes, hidden, shown } = await ringing();
    try {
        for (const type of ['pin', 'notes']) {
            w.fw.startMinigame(type, null, {});
            lanes();
            assert.ok(hidden(), `${type} open: hidden`);
            lanes();
            assert.ok(hidden(), `${type} open: still hidden on the next pass`);
            w.fw.endMinigame(true);
            lanes();
            assert.ok(shown(), `${type} closed: shown`);
        }
        // Panel B opened straight after A closed, with no pass between: still hidden
        w.fw.startMinigame('pin', null, {});
        w.fw.endMinigame(true);
        w.fw.startMinigame('notes', null, {});
        lanes();
        assert.ok(hidden());
        w.fw.endMinigame(true);
        lanes();
        assert.ok(shown());
    } finally { w.restore(); }
});

test('declined while hidden: no banner on close', async () => {
    const { w, layer, lanes } = await ringing();
    try {
        w.fw.startMinigame('pin', null, {});
        lanes();
        assert.equal(w.win.phoneRinger.decline('caller'), true);
        lanes();
        assert.equal(w.banner(), null, 'the decline took the banner out');
        w.fw.endMinigame(true);
        await w.advance(300);
        lanes();
        assert.equal(w.banner(), null, 'no ghost banner after the panel closes');
        assert.equal(layer.style.display, '', 'the layer is not left hidden');
    } finally { w.restore(); }
});

test('answered while hidden: no ringing banner on close (the hold pill is not hidden)', async () => {
    const { w, layer, lanes } = await ringing();
    try {
        w.fw.startMinigame('pin', null, {});
        lanes();
        w.win.phoneRinger.answer('caller');
        await w.advance(100);
        lanes();
        assert.ok(layer.querySelector('.incoming-call-hold'), 'the hold pill shows over the panel');
        assert.equal(layer.style.display, '', 'a pill is not a ringing banner and is not hidden');
        w.fw.endMinigame(true);
        await w.advance(1000);
        lanes();
        assert.equal(layer.querySelector('.incoming-call-answer'), null, 'no Answer button comes back');
        assert.equal(layer.style.display, '');
    } finally { w.restore(); }
});

test('not missed while hidden: the call is still there on close and can be answered', async () => {
    const { w, layer, lanes, shown } = await ringing();
    try {
        w.fw.startMinigame('pin', null, {});
        lanes();
        await w.advance(60000);
        lanes();
        assert.ok(w.banner(), 'the ring clock did not run out behind the panel');
        w.fw.endMinigame(true);
        await w.advance(300);
        lanes();
        assert.ok(shown(), 'the banner is back on close');
        await w.advance(10000);
        assert.ok(w.banner(), 'it rings with its time still to run');
        assert.equal(w.win.phoneRinger.answer('caller'), true, 'it can be answered');
        assert.equal(layer.style.display, '');
    } finally { w.restore(); }
});

test('a popup freezes the ring clock too; a decline over a panel is still final', async () => {
    const { w, lanes, shown } = await ringing();
    try {
        const laptop = w.win.document.createElement('div');
        laptop.id = 'laptop-popup';
        laptop.style.display = 'block';
        w.win.document.body.appendChild(laptop);
        lanes();
        await w.advance(60000);
        laptop.style.display = 'none';
        w.win.phoneRinger.onPopupClosed();
        lanes();
        assert.ok(shown(), 'still ringing after a long popup');
        assert.equal(w.win.phoneRinger.decline('caller'), true);
        await w.advance(300);
        assert.equal(w.banner(), null, 'declined is final');
    } finally { w.restore(); }
});

test('room change after a decline: the declined call is not shown again', async () => {
    const { w, lanes } = await ringing();
    try {
        assert.equal(w.win.phoneRinger.decline('caller'), true);
        lanes();
        assert.equal(w.banner(), null);
        for (let i = 0; i < 4; i++) {
            w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
            w.dispatcher.emit('room_entered', { roomId: `room_${i}` });
            await w.advance(300);
            lanes();
            assert.equal(w.banner(), null, `room hop ${i + 1}: still gone`);
        }
        // and the same with a panel opened and closed across a hop
        w.fw.startMinigame('pin', null, {});
        w.dispatcher.emit('room_entered', { roomId: 'room_x' });
        lanes();
        w.fw.endMinigame(true);
        await w.advance(300);
        lanes();
        assert.equal(w.banner(), null);
    } finally { w.restore(); }
});

test('the ringtone runs on while the banner is hidden and stops with the call', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const plays = [];
        const stops = [];
        w.win.soundManager = { sounds: { phone_ringtone: {} }, play: (n, o) => plays.push([n, o]), stop: (n) => stops.push(n) };
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        assert.deepEqual(plays.filter(p => p[0] === 'phone_ringtone').length, 1, 'ringtone started once');
        const lanes = () => applyLanes(w.win.document, w.win);
        w.fw.startMinigame('pin', null, {});
        lanes();
        assert.equal(w.win.document.getElementById('phone-ring-layer').style.display, 'none');
        await w.advance(2000);
        assert.equal(stops.includes('phone_ringtone'), false, 'hiding the banner does not stop the ring');
        w.win.phoneRinger.decline('caller');
        assert.ok(stops.includes('phone_ringtone'), 'the decline stops it');
    } finally { w.restore(); }
});

test('the ringer asks the lanes to place again when a panel opens, closes or a popup closes', async () => {
    const { w } = await ringing();
    try {
        let n = 0;
        w.win.hudLanesRelayout = () => { n++; };
        w.fw.startMinigame('pin', null, {});
        assert.ok(n >= 1, 'on open');
        const before = n;
        w.fw.endMinigame(true);
        assert.ok(n > before, 'on close');
        const mid = n;
        w.win.phoneRinger.onPopupClosed();
        assert.ok(n > mid, 'on popup close');
    } finally { w.restore(); }
});

test('m4: focus on the banner button moves into the panel when the layer hides', async () => {
    const { w, layer, lanes } = await ringing();
    try {
        const doc = w.win.document;
        const btn = layer.querySelector('button');
        assert.ok(btn, 'the banner has a button');
        w.fw.startMinigame('pin', null, {});
        const key = doc.createElement('button');
        key.id = 'panel-key';
        let host = doc.querySelector('.minigame-container');
        if (!host) { host = doc.createElement('div'); host.className = 'minigame-container'; doc.body.appendChild(host); }
        host.appendChild(key);
        btn.focus();
        assert.equal(doc.activeElement, btn);
        lanes();
        assert.equal(layer.style.display, 'none');
        assert.equal(doc.activeElement, key, 'focus went to the panel, not body');
    } finally { w.restore(); }
});

// ── option (c): a steady "Call waiting" pill over the panel while the banner is hidden ──
test('pill: shows when a call rings behind a panel, hides on panel close and on call end, never with no call', async () => {
    const { w, lanes } = await ringing();
    try {
        const doc = w.win.document;
        const pill = () => doc.getElementById('phone-ring-waiting-pill');
        lanes();
        assert.equal(pill(), null, 'no pill while the banner shows');
        w.fw.startMinigame('pin', null, {});
        lanes();
        assert.ok(pill(), 'pill behind a panel');
        assert.equal(pill().textContent, 'Call waiting: Caller One');
        assert.equal(pill().style.pointerEvents, 'none', 'display only');
        assert.equal(pill().style.cursor, 'default', 'not a button: default cursor');
        assert.equal(pill().style.borderRadius, '0');
        assert.match(pill().style.border, /2px/);
        assert.match(pill().style.fontFamily, /Press Start 2P/);
        assert.equal(pill().style.animation, '', 'steady, no flashing');
        w.fw.endMinigame(true);
        lanes();
        assert.equal(pill(), null, 'gone when the panel closes');
        w.fw.startMinigame('pin', null, {});
        lanes();
        assert.ok(pill());
        w.win.phoneRinger.decline('caller');
        lanes();
        assert.equal(pill(), null, 'gone when the call ends');
        w.fw.endMinigame(true);
        w.fw.startMinigame('notes', null, {});
        lanes();
        assert.equal(pill(), null, 'never with no call');
    } finally { w.restore(); }
});

test('pill: gone after the call is answered over the panel', async () => {
    const { w, lanes } = await ringing();
    try {
        const doc = w.win.document;
        w.fw.startMinigame('pin', null, {});
        lanes();
        assert.ok(doc.getElementById('phone-ring-waiting-pill'), 'pill behind a panel');
        w.win.phoneRinger.answer('caller');
        await w.advance(100);
        lanes();
        assert.equal(doc.getElementById('phone-ring-waiting-pill'), null, 'answered: no waiting pill');
    } finally { w.restore(); }
});

test('pill: gone after a miss once the panel is closed', async () => {
    const { w, lanes } = await ringing();
    try {
        const doc = w.win.document;
        w.fw.startMinigame('pin', null, {});
        lanes();
        assert.ok(doc.getElementById('phone-ring-waiting-pill'));
        w.fw.endMinigame(true);
        lanes();
        await w.advance(25000);
        lanes();
        assert.equal(w.banner(), null, 'the unanswered ring timed out');
        assert.equal(doc.getElementById('phone-ring-waiting-pill'), null, 'missed: no waiting pill');
    } finally { w.restore(); }
});

test('pill: absent at every step of the real path: panel, close, answer, call, conversation end', async () => {
    const { w, lanes } = await ringing();
    try {
        const doc = w.win.document;
        const pill = () => doc.getElementById('phone-ring-waiting-pill');
        w.fw.startMinigame('pin', null, {});
        lanes();
        assert.ok(pill(), 'pill while the call rings behind the panel');
        w.fw.endMinigame(true);
        await w.advance(300);
        lanes();
        assert.equal(pill(), null, 'panel closed: the banner is back, no pill');
        assert.ok(w.banner(), 'the banner shows again');
        w.click('.incoming-call-answer');
        await w.advance(700);
        lanes();
        assert.equal(pill(), null, 'answered: no pill');
        assert.equal(w.fw.currentMinigame?._sceneType, 'phone-chat', 'the call opened as a phone-chat');
        endCall(w);
        await w.advance(1000);
        lanes();
        assert.equal(pill(), null, 'conversation ended: no pill');
        await w.advance(5000);
        lanes();
        assert.equal(pill(), null, 'and none comes back once the phone-chat closes');
    } finally { w.restore(); }
});

/** The z-index of the first rule for `selector` in a stylesheet under public/break_escape/css. */
function cssZ(file, selector) {
    const css = readFileSync(new URL(`../../public/break_escape/css/${file}`, import.meta.url), 'utf8');
    const esc = selector.replace(/[.]/g, '\\.');
    const m = css.match(new RegExp(`(?:^|\\n)${esc}\\s*\\{[^}]*?z-index:\\s*(\\d+)`));
    assert.ok(m, `${selector} has a z-index in ${file}`);
    return Number(m[1]);
}

test('pill: z-index sits above minigames and below the pause and confirm overlays, read from the CSS', async () => {
    const minigame = cssZ('minigames-framework.css', '.minigame-container');
    const pause = cssZ('game-menu.css', '.game-menu-overlay');
    const modal = cssZ('modals.css', '.modal-overlay');
    const confirm = cssZ('notifications.css', '.game-confirm-overlay');
    const ring = cssZ('phone-ring.css', '#phone-ring-layer');
    const { w, lanes } = await ringing();
    try {
        w.fw.startMinigame('pin', null, {});
        lanes();
        const z = Number(w.win.document.getElementById('phone-ring-waiting-pill').style.zIndex);
        assert.ok(z > minigame, `over the minigame layer (${minigame})`);
        assert.ok(z < pause, `under the pause menu (${pause})`);
        assert.ok(z < modal, `under the modal overlay (${modal})`);
        assert.ok(z < confirm, `under confirm dialogs (${confirm})`);
        assert.equal(z, ring, 'the same layer as #phone-ring-layer');
    } finally { w.restore(); }
});
