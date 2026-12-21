// The held-ring "call waiting" pill: a ring that an overlay holds (the preferences modal, a lock's
// second-step pane, the KO and ending screens) shows a button-less pill, drawn above the overlay, instead
// of a banner whose Answer button nobody can press. Real ringer, real DOM adapter and real NPCManager in
// the ring harness's jsdom; the overlays are put up by their own code, as phone-ringer-ring-overlays does.
// jsdom does not load phone-ring.css, so the stacking and pointer rules are read from the file's text.
// Run with: node test/js/phone-ring-held-indicator.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeWorld, jsRoot } from './phone-ring-harness.mjs';

const npc = { id: 'caller', displayName: 'Caller One', avatar: 'assets/x.png' };
const ringConfig = { handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0 };
const RING_WINDOW = 20000;
const AUTO_ANSWER_MS = 6000;
const HELD_TEXT = 'Caller One · call waiting';
const url = (p) => pathToFileURL(join(jsRoot, p)).href;
const viewsRoot = join(jsRoot, '../../../app/views');
const ringCss = readFileSync(join(jsRoot, '../css/phone-ring.css'), 'utf8');
const missed = (w) => w.dispatcher.emitted.filter(([n]) => n === 'phone_call_missed:caller').length;
const answered = (w) => w.dispatcher.emitted.filter(([n]) => n === 'phone_call_answered:caller').length;

const { PlayerHUD } = await import(url('ui/hud.js'));
const lockStep = await import(url('ui/lock-step-pane.js'));

function addPrefsModal(doc) {
    const erb = readFileSync(join(viewsRoot, 'break_escape/player_preferences/_modal.html.erb'), 'utf8');
    const tag = erb.split('\n').find((l) => l.includes('id="player-preferences-modal"'));
    assert.ok(tag && !tag.includes('<%'), 'the modal root tag is plain markup');
    const holder = doc.createElement('div');
    holder.innerHTML = `${tag.trim()}</div>`;
    doc.body.appendChild(holder.firstElementChild);
    return doc.getElementById('player-preferences-modal');
}

const OVERLAYS = [
    { name: 'player preferences modal', open: async (w) => {
        const modal = addPrefsModal(w.win.document);
        const hud = Object.create(PlayerHUD.prototype);
        hud.scene = null;
        hud.closePlayerPreferences();
        hud.openPlayerPreferences();
        assert.equal(modal.style.display, 'flex');
        return () => hud.closePlayerPreferences();
    } },
    { name: 'lock-step pane', open: async (w) => {
        lockStep.reset();
        lockStep.configure({ lockName: () => 'Server room door', ownerName: () => 'Owner', heldDevice: () => null, playSound: () => {} });
        const pane = lockStep.openPane({ subject: 'door', targetType: 'door', targetId: 'd1', kind: 'mfa', npcId: 'owner', number: 2 });
        assert.ok(w.win.document.querySelector('.lock-step-layer'));
        return () => pane.close();
    } },
];

const layer = (w) => w.win.document.getElementById('phone-ring-layer');
const held = (w) => w.win.document.querySelector('#phone-ring-layer .incoming-call-held');
const noButtons = (w) => {
    assert.equal(w.win.document.querySelector('.incoming-call-answer'), null, 'no Answer button');
    assert.equal(w.win.document.querySelector('.incoming-call-decline'), null, 'no Decline or Hang up button');
};
const other = { id: 'other', displayName: 'Other One', avatar: 'assets/y.png' };
const buzzes = (log) => log.filter((e) => e[0] === 'play' && e[1] === 'phone_vibrate').length;
function fakeSounds(win) {
    const log = [];
    win.soundManager = { sounds: { phone_ringtone: {}, phone_vibrate: {} }, play(n) { log.push(['play', n]); }, stop(n) { log.push(['stop', n]); } };
    return log;
}
const setHidden = (w, v) => Object.defineProperty(w.win.document, 'hidden', { value: v, configurable: true });
const offerRing = (w, extra = {}) => w.nm._handleEventMapping('caller', 'door_unlock_attempt', { ...ringConfig, ...extra }, {});

for (const o of OVERLAYS) {
    test(`${o.name}: a ringing call becomes a held pill, and the banner returns when it closes`, async () => {
        const w = makeWorld({ npcs: [npc] });
        try {
            offerRing(w);
            await w.advance(500);
            assert.ok(w.win.document.querySelector('.incoming-call-answer'), 'rings with Answer first');
            assert.equal(held(w), null);
            assert.equal(layer(w).classList.contains('ring-held'), false);
            const close = await o.open(w);
            await w.advance(500);
            assert.ok(held(w), 'the held pill is up');
            assert.equal(held(w).querySelector('.incoming-call-status').textContent, HELD_TEXT);
            noButtons(w);
            assert.equal(layer(w).classList.contains('ring-held'), true);
            close();
            await w.advance(500);
            assert.equal(held(w), null);
            assert.ok(w.win.document.querySelector('.incoming-call-answer'), 'Answer is back');
            assert.equal(layer(w).classList.contains('ring-held'), false);
            assert.equal(missed(w), 0);
        } finally { w.restore(); }
    });

    test(`${o.name}: the held pill names the right call`, async () => {
        const w = makeWorld({ npcs: [npc, other] });
        try {
            offerRing(w);
            await w.advance(500);
            const close = await o.open(w);
            await w.advance(500);
            assert.equal(held(w)?.dataset.npcId, 'caller');
            assert.equal(w.ringer.stateOf('caller'), 'ringing');
            assert.equal(w.ringer.stateOf('other'), null, 'no other call is in play');
            close();
        } finally { w.restore(); }
    });

    test(`${o.name}: a ring offered while it is up shows the pill at once`, async () => {
        const w = makeWorld({ npcs: [npc] });
        try {
            const close = await o.open(w);
            offerRing(w);
            await w.advance(500);
            assert.equal(held(w)?.querySelector('.incoming-call-status').textContent, HELD_TEXT);
            noButtons(w);
            close();
            await w.advance(RING_WINDOW - 1500);
            assert.equal(w.ringer.stateOf('caller'), 'ringing', 'it still has its full window');
        } finally { w.restore(); }
    });

    test(`${o.name}: a forced call shows the pill, does not answer behind it, and answers after it closes`, async () => {
        const w = makeWorld({ npcs: [npc] });
        try {
            const close = await o.open(w);
            offerRing(w, { disableClose: true });
            await w.advance(3 * AUTO_ANSWER_MS);
            assert.ok(held(w));
            assert.equal(answered(w), 0);
            close();
            await w.advance(AUTO_ANSWER_MS + 1500);
            assert.equal(held(w), null);
            assert.equal(answered(w), 1);
        } finally { w.restore(); }
    });
}

test('a withheld caller reads "Caller · call waiting" in the held pill', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const close = await OVERLAYS[0].open(w);
        w.ringer.offer({ npcId: 'caller', knot: 'ring_call', withheld: true });
        await w.advance(500);
        const el = held(w);
        if (!el) { assert.fail('no held pill'); }
        assert.equal(el.querySelector('.incoming-call-status').textContent, 'Caller · call waiting');
        close();
    } finally { w.restore(); }
});

// ---- a waiting pill behind a chat: one buzz per call, a held pill none ------------------------------

test('m1: a waiting pill buzzes once; pause on and off and a tab hide and show do not buzz again', async () => {
    const w = makeWorld({ npcs: [npc, other] });
    try {
        const log = fakeSounds(w.win);
        w.fw.startMinigame('person-chat', null, { npcId: 'x' });
        offerRing(w);
        await w.advance(3000);
        assert.ok(w.win.document.querySelector('#phone-ring-layer .incoming-call-waiting'), 'the waiting pill shows');
        assert.equal(buzzes(log), 1);
        w.win.breakEscapeSessionOverlayShowing = true;
        await w.advance(500);
        assert.ok(held(w), 'held while paused');
        w.win.breakEscapeSessionOverlayShowing = false;
        await w.advance(500);
        assert.ok(w.win.document.querySelector('#phone-ring-layer .incoming-call-waiting'), 'waiting again');
        setHidden(w, true);
        await w.advance(500);
        setHidden(w, false);
        await w.advance(500);
        assert.ok(w.win.document.querySelector('#phone-ring-layer .incoming-call-waiting'), 'waiting after the tab is back');
        assert.equal(buzzes(log), 1, 'one buzz for the call, not one a redraw');
        // the call rings, is hung up, and a different call falls due behind the chat: it buzzes
        w.fw.endMinigame(true);
        await w.advance(900);
        w.click('.incoming-call-decline');
        w.fw.startMinigame('person-chat', null, { npcId: 'x' });
        w.nm._handleEventMapping('other', 'door_unlock_attempt', { ...ringConfig }, {});
        await w.advance(3000);
        assert.equal(w.win.document.querySelector('#phone-ring-layer .incoming-call-waiting')?.dataset.npcId, 'other');
        assert.equal(buzzes(log), 2, 'a different call buzzes again');
    } finally { w.restore(); }
});

test('m2a: a ring sent back behind a chat with a pause screen up is a held pill, and is waiting again when it lifts', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const log = fakeSounds(w.win);
        w.fw.startMinigame('person-chat', null, { npcId: 'x' });
        offerRing(w);
        await w.advance(3000);
        w.win.breakEscapeSessionOverlayShowing = true;
        await w.advance(500);
        const pill = held(w);
        assert.ok(pill, 'held pill');
        assert.ok(pill.classList.contains('incoming-call-held'));
        assert.equal(layer(w).classList.contains('ring-held'), true);
        assert.equal(pill.querySelector('.incoming-call-status').textContent, HELD_TEXT);
        noButtons(w);
        assert.equal(w.ringer.stateOf('caller'), 'queued', 'it was never ringing: the w: branch');
        w.win.breakEscapeSessionOverlayShowing = false;
        await w.advance(500);
        assert.equal(held(w), null);
        assert.equal(layer(w).classList.contains('ring-held'), false);
        assert.ok(w.win.document.querySelector('#phone-ring-layer .incoming-call-waiting'), 'waiting again');
        assert.equal(buzzes(log), 1, 'one buzz for the call');
    } finally { w.restore(); }
});

test('m1: a call that shows held first buzzes once, when the pause lifts and the pill turns waiting', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const log = fakeSounds(w.win);
        w.win.breakEscapeSessionOverlayShowing = true;
        w.fw.startMinigame('person-chat', null, { npcId: 'x' });
        offerRing(w);
        await w.advance(3000);
        assert.ok(held(w), 'held first');
        assert.equal(buzzes(log), 0, 'a held pill never buzzes');
        w.win.breakEscapeSessionOverlayShowing = false;
        await w.advance(500);
        assert.ok(w.win.document.querySelector('#phone-ring-layer .incoming-call-waiting'), 'waiting once the pause lifts');
        assert.equal(buzzes(log), 1, 'the first moment the player can notice it');
        w.win.breakEscapeSessionOverlayShowing = true;
        await w.advance(500);
        w.win.breakEscapeSessionOverlayShowing = false;
        await w.advance(500);
        assert.equal(buzzes(log), 1, 'no nagging');
    } finally { w.restore(); }
});

test('control: no overlay gives the banner with Answer, no held pill and no ring-held class', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        offerRing(w);
        await w.advance(1000);
        assert.ok(w.win.document.querySelector('.incoming-call-answer'));
        assert.equal(held(w), null);
        assert.equal(layer(w).classList.contains('ring-held'), false);
    } finally { w.restore(); }
});

// ---- the CSS, read as text (jsdom does not load it) ----------------------------------------------

const rules = (css) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim(), body: m[2] }));

test('css: the held layer outranks the 3100 display-popup rule (M1)', () => {
    const popup = rules(ringCss).find((r) => r.sel.startsWith('body:has(.game-display-overlay') && /z-index:\s*3100/.test(r.body));
    assert.ok(popup, 'the 3100 popup rule is still there');
    const heldRules = rules(ringCss).filter((r) => /#phone-ring-layer\.ring-held$/.test(r.sel) && /z-index:\s*10100/.test(r.body));
    assert.ok(heldRules.some((r) => r.sel === '#phone-ring-layer.ring-held'), 'the plain rule sets z-index 10100');
    const withPrefix = heldRules.find((r) => r.sel.startsWith('body:has(.game-display-overlay'));
    assert.ok(withPrefix, 'a second rule repeats the popup rule\'s body:has() prefix, so it wins on specificity');
    assert.equal(withPrefix.sel, popup.sel + '.ring-held', 'the same prefix and the same layer, plus .ring-held');
    assert.ok(!/!important/.test(withPrefix.body));
});

test('css: the held pill takes no clicks and its selector beats the .incoming-call rule (m3)', () => {
    const r = rules(ringCss).find((x) => /^#phone-ring-layer .*\.incoming-call-held$/.test(x.sel) && /pointer-events:\s*none/.test(x.body));
    assert.ok(r, 'a rule sets pointer-events: none on the held pill, under the layer id');
    assert.ok(/\.incoming-call\.incoming-call-held/.test(r.sel), 'two classes plus the id: beats "#phone-ring-layer .incoming-call"');
});

test('css: the layer is hidden while the success screen, the scenario end screen or the credits show', () => {
    const r = rules(ringCss).find((x) => /display:\s*none/.test(x.body) && /ring-held/.test(x.sel));
    assert.ok(r, 'a rule hides the held layer');
    for (const id of ['#scenario-success-screen', '#scenario-end-screen', '#bv-credits-overlay.bv-cr-active']) {
        assert.ok(r.sel.includes(id), `it names ${id}`);
    }
    assert.ok(!/game-over-screen|ending-check/.test(r.sel), 'the KO screen and the ending question keep the pill');
});
