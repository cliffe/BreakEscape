// Full-screen overlays that cover the ring banner hold a ringing call until they close (570
// follow-up): the player preferences / character modal, the bond visualiser (the whole overlay,
// not only its credits) and a lock's second-step pane. Each is put up by its real code in the ring
// harness's jsdom, in front of the real ringer: a ring offered under it does not time out, and it
// gets its full window once the overlay closes (a ring already ringing when it opens keeps the
// time it had left). A forced call waits too: it does not answer itself behind the overlay.
// Also NPCManager._ringsOnPhone (backlog 571): one check for "this conversation rings on the phone",
// used by hasPendingOpeningConversation and _deliverTimedConversation.
// Run with: node test/js/phone-ringer-ring-overlays.test.mjs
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
const missed = (w) => w.dispatcher.emitted.filter(([n]) => n === 'phone_call_missed:caller').length;
const answered = (w) => w.dispatcher.emitted.filter(([n]) => n === 'phone_call_answered:caller').length;
const url = (p) => pathToFileURL(join(jsRoot, p)).href;
const viewsRoot = join(jsRoot, '../../../app/views');

// ---- the overlays' real code -------------------------------------------------------------

const { PlayerHUD } = await import(url('ui/hud.js'));
const lockStep = await import(url('ui/lock-step-pane.js'));

// The visualiser, with its game neighbours stubbed out (as credits-hold-and-replay.test.mjs does)
const bvSrc = readFileSync(join(jsRoot, 'music/bond-visualiser.js'), 'utf8')
    .replace("import MusicController from './music-controller.js';",
        "const MusicController = { isLeader: true, requestLeadership() {}, getState: () => ({ playing: false, isLeader: true }), skip() {}, pause() {}, resume() {}, stopAfterCurrentTrack() {} };")
    .replace(/import \{ silenceBackgroundForEnding, AUDIO_HOLD_TEXT \} from '\.\/ending-audio\.js';/, "const silenceBackgroundForEnding = () => {}; const AUDIO_HOLD_TEXT = 'HOLD';")
    .replace("'../utils/display-dashes.js'", `'${url('utils/display-dashes.js')}'`)
    .replace("'./credits-theme.js'", `'${url('music/credits-theme.js')}'`)
    .replace("'./closing-sequence.js'", `'${url('music/closing-sequence.js')}'`)
    .replace("import { returnToMissions } from '../ui/success-screen.js';", 'const returnToMissions = () => {};')
    .replace("import { cctvFeeds } from './cctv-feeds.js';", 'const cctvFeeds = () => [];')
    .replace("import { ASSETS_PATH } from '../config.js';", "const ASSETS_PATH = '';");
const bvCss = readFileSync(join(jsRoot, '../css/bond-visualiser.css'), 'utf8');

// The preferences modal is static markup in the game page: its root tag, from the partial as it is
function addPrefsModal(doc) {
    const erb = readFileSync(join(viewsRoot, 'break_escape/player_preferences/_modal.html.erb'), 'utf8');
    const tag = erb.split('\n').find((l) => l.includes('id="player-preferences-modal"'));
    assert.ok(tag && !tag.includes('<%'), 'the modal root tag is plain markup');
    const holder = doc.createElement('div');
    holder.innerHTML = `${tag.trim()}</div>`;
    doc.body.appendChild(holder.firstElementChild);
    return doc.getElementById('player-preferences-modal');
}

let BondVisualiser = null;
let bvNodes = [];   // the module builds its overlay once; each world's fresh body gets it back
async function bondVisualiser(w) {
    const doc = w.win.document;
    if (!doc.getElementById('bv-test-css')) {
        const style = doc.createElement('style');
        style.id = 'bv-test-css';
        style.textContent = bvCss;
        doc.head.appendChild(style);
    }
    w.win.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true });
    globalThis.requestAnimationFrame = () => 0;
    globalThis.cancelAnimationFrame = () => {};
    if (!BondVisualiser) {
        ({ BondVisualiser } = await import('data:text/javascript;base64,' + Buffer.from(bvSrc).toString('base64')));
        BondVisualiser.open({});
        BondVisualiser.close();
        bvNodes = ['bond-vis-overlay', 'bv-credits-overlay'].map((id) => doc.getElementById(id));
        assert.ok(bvNodes.every(Boolean), 'the visualiser built its overlay');
    }
    for (const n of bvNodes) if (!n.isConnected) doc.body.appendChild(n);
    return BondVisualiser;
}

// Each overlay: how to put it up with its own code (returns a close function)
const OVERLAYS = [
    { name: 'player preferences modal', open: async (w) => {
        const modal = addPrefsModal(w.win.document);
        const hud = Object.create(PlayerHUD.prototype);
        hud.scene = null;
        hud.closePlayerPreferences();   // as the page has it before anything opens it
        assert.equal(w.win.getComputedStyle(modal).display, 'none');
        hud.openPlayerPreferences();
        assert.equal(modal.style.display, 'flex', 'the HUD opened it');
        return () => hud.closePlayerPreferences();
    } },
    { name: 'lock-step pane', open: async (w) => {
        lockStep.reset();
        lockStep.configure({ lockName: () => 'Server room door', ownerName: () => 'Owner', heldDevice: () => null, playSound: () => {} });
        const pane = lockStep.openPane({ subject: 'door', targetType: 'door', targetId: 'd1', kind: 'mfa', npcId: 'owner', number: 2 });
        assert.ok(w.win.document.querySelector('.lock-step-layer'), 'the pane is up');
        return () => { pane.close(); assert.equal(w.win.document.querySelector('.lock-step-layer'), null, 'the pane is gone'); };
    } },
    { name: 'bond visualiser', open: async (w) => {
        const bv = await bondVisualiser(w);
        bv.open({});
        const el = w.win.document.getElementById('bond-vis-overlay');
        assert.ok(el?.classList.contains('bv-open'), 'the visualiser is open');
        assert.notEqual(w.win.getComputedStyle(el).display, 'none', 'shown while open');
        return () => {
            bv.close();
            assert.equal(w.win.getComputedStyle(el).display, 'none', 'hidden once closed (bond-visualiser.css)');
        };
    } },
];

for (const o of OVERLAYS) {
    test(`${o.name}: a ring offered while it is up is held, and gets the full window after it closes`, async () => {
        const w = makeWorld({ npcs: [npc] });
        try {
            const close = await o.open(w);
            w.nm._handleEventMapping('caller', 'door_unlock_attempt', ringConfig, {});
            await w.advance(30000);
            assert.equal(w.ringer.stateOf('caller'), 'ringing', `still ringing after 30 s behind the ${o.name}`);
            assert.equal(missed(w), 0, 'not swallowed');
            close();
            await w.advance(RING_WINDOW - 1500);
            assert.equal(w.ringer.stateOf('caller'), 'ringing', 'the full window is left after it closes');
            await w.advance(3000);
            assert.equal(w.ringer.stateOf('caller'), null, 'then it runs out');
            assert.equal(missed(w), 1);
        } finally { w.restore(); }
    });
}

for (const o of OVERLAYS) {
    // R1 M1: a forced call ignores ringHidden; only isPaused stops its auto-answer into a phone
    // nobody can see behind the overlay
    test(`${o.name}: a forced call waits behind it and answers itself only after it closes`, async () => {
        const w = makeWorld({ npcs: [npc] });
        try {
            const close = await o.open(w);
            w.nm._handleEventMapping('caller', 'door_unlock_attempt', { ...ringConfig, disableClose: true }, {});
            await w.advance(30000);
            assert.equal(w.ringer.stateOf('caller'), 'ringing', `not auto-answered behind the ${o.name}`);
            assert.equal(answered(w), 0, 'not answered behind it');
            close();
            await w.advance(8000);
            assert.notEqual(w.ringer.stateOf('caller'), 'ringing', 'no longer ringing once the overlay is gone');
            assert.equal(answered(w), 1, 'answered itself (a silent drop would emit no answer)');
            assert.equal(missed(w), 0, 'a forced call is never missed');
        } finally { w.restore(); }
    });

    // R1 N3: an overlay that opens mid-ring hands back only the time the ring had left
    test(`${o.name}: opened mid-ring, the ring keeps the time it had left`, async () => {
        const w = makeWorld({ npcs: [npc] });
        try {
            w.nm._handleEventMapping('caller', 'door_unlock_attempt', ringConfig, {});
            await w.advance(15000);
            assert.equal(w.ringer.stateOf('caller'), 'ringing');
            const close = await o.open(w);
            await w.advance(30000);
            assert.equal(w.ringer.stateOf('caller'), 'ringing', `held while the ${o.name} is up`);
            close();
            await w.advance(RING_WINDOW - 15000 - 1500);
            assert.equal(w.ringer.stateOf('caller'), 'ringing', 'the time left is still left');
            await w.advance(3000);
            assert.equal(w.ringer.stateOf('caller'), null, 'then it runs out');
            assert.equal(missed(w), 1);
        } finally { w.restore(); }
    });
}

test('player preferences modal: closed (display:none, as the page renders it) it does not hold a ring', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        addPrefsModal(w.win.document);
        w.nm._handleEventMapping('caller', 'door_unlock_attempt', ringConfig, {});
        await w.advance(RING_WINDOW + 1000);
        assert.equal(w.ringer.stateOf('caller'), null, 'the ring ran out as usual');
        assert.equal(missed(w), 1);
    } finally { w.restore(); }
});

test('bond visualiser: built but closed it does not hold a ring', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const bv = await bondVisualiser(w);
        bv.open({});
        bv.close();
        const el = w.win.document.getElementById('bond-vis-overlay');
        assert.ok(el, 'the closed overlay stays in the page');
        w.nm._handleEventMapping('caller', 'door_unlock_attempt', ringConfig, {});
        await w.advance(RING_WINDOW + 1000);
        assert.equal(w.ringer.stateOf('caller'), null, 'the ring ran out as usual');
        assert.equal(missed(w), 1);
    } finally { w.restore(); }
});

// ---- NPCManager._ringsOnPhone (backlog 571) ----------------------------------------------

const conv = (extra = {}) => ({ npcId: 'caller', targetKnot: 'ring_call', delay: 0, ring: true, ...extra });

test('_ringsOnPhone: a ring conversation from a phone contact, with the ringer up, rings on the phone', () => {
    const w = makeWorld({ npcs: [npc, { id: 'guard', npcType: 'person' }] });
    try {
        assert.equal(typeof w.nm._ringsOnPhone, 'function');
        assert.equal(w.nm._ringsOnPhone(conv()), true);
        assert.equal(w.nm._ringsOnPhone(conv({ ring: false })), false, 'no ring');
        assert.equal(w.nm._ringsOnPhone(conv({ ring: undefined })), false, 'ring not set');
        assert.equal(w.nm._ringsOnPhone(conv({ videoCall: true })), false, 'a video call is a person-chat');
        assert.equal(w.nm._ringsOnPhone(conv({ npcId: 'guard' })), false, 'not a phone contact');
        assert.equal(w.nm._ringsOnPhone(conv({ npcId: 'nobody' })), false, 'no such NPC');
        const offer = w.win.phoneRinger.offer;
        w.win.phoneRinger.offer = undefined;
        assert.equal(w.nm._ringsOnPhone(conv()), false, 'no ringer');
        w.win.phoneRinger.offer = offer;
    } finally { w.restore(); }
});

test('_ringsOnPhone decides both call sites: hasPendingOpeningConversation and _deliverTimedConversation', () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        w.nm.scheduleTimedConversation({ npcId: 'caller', targetKnot: 'ring_call', delay: 0, ring: true, opening: true });
        const c = w.nm.timedConversations[0];
        assert.equal(w.nm.hasPendingOpeningConversation(), false, 'a ring call does not hold the brief');
        const seen = [];
        w.nm._ringsOnPhone = (x) => { seen.push(x); return false; };
        assert.equal(w.nm.hasPendingOpeningConversation(), true, 'hasPendingOpeningConversation asks _ringsOnPhone');
        assert.ok(seen.includes(c));

        // Delivery: told it does not ring, the same conversation opens as a scene, not a ring offer
        seen.length = 0;
        c.delivered = true;
        w.nm._deliverTimedConversation(c);
        assert.ok(seen.includes(c), '_deliverTimedConversation asks _ringsOnPhone');
        assert.equal(w.ringer.stateOf('caller'), null, 'no ring offer');
        assert.notEqual(c.offered, true, 'not marked offered');
    } finally { w.restore(); }
});

test('_ringsOnPhone true: _deliverTimedConversation offers the ring', () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        w.nm.scheduleTimedConversation({ npcId: 'caller', targetKnot: 'ring_call', delay: 0, ring: true, opening: true });
        const c = w.nm.timedConversations[0];
        c.delivered = true;
        w.nm._deliverTimedConversation(c);
        assert.equal(c.offered, true);
        assert.ok(['queued', 'ringing'].includes(w.ringer.stateOf('caller')));
    } finally { w.restore(); }
});
