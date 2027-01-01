// Review fixes in the room: a cast while walking, refusals, knock-out and other screens, a device
// already broken into. Escape goes through the module's own document listener.
// Run with: node test/js/mythos-review-room.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { mythosTmp, thing } from './mythos-harness.mjs';

const { imp, root } = await mythosTmp();
const C = await imp('systems/mythos-cast.js');
const F = await imp('systems/mythos-cast-fx.js');

const flush = () => new Promise((r) => setTimeout(r, 0));

function setup({ reach = { ok: true, footholdId: 'wifi' }, reduced = false, tokens = 900 } = {}) {
    const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
    const w = dom.window;
    const s = { opened: [], reached: [], cries: [], signals: [], lines: [], sounds: [], down: 0, walks: [], hold: null, cleared: 0 };
    const pc = thing('pc1', { lockType: 'login' });
    const printer = thing('printer', { networkHost: 'ops-printer' });
    const mug = thing('mug');
    const hidden = thing('pc2', { lockType: 'login' }, { visible: false });
    const dead = thing('pc3', { lockType: 'login' }, { interactable: false });
    w.rooms = { office: { objects: { pc, printer, mug, hidden, dead } } };
    w.player = { x: 90, y: 100 };
    w.setInterval = () => 1;
    w.clearInterval = () => {};
    w.matchMedia = () => ({ matches: reduced });
    w.gameAlert = (text) => s.lines.push(text);
    w.soundManager = { play: (n) => s.sounds.push(n) };
    w.pcSessions = { has: (id) => s.session === id };
    w.__clearPendingTapUse = () => s.cleared++;
    const api = {
        mythosConfig: () => ({ name: 'Mythos', cry: 'Mythos!', tokens }),
        mythosReach: async (id) => { s.reached.push(id); return reach; },
        mythosOpen: async (o) => { s.opened.push(o); }
    };
    const fx = {
        later: () => {},
        showCry: (scene, player, text) => { s.cries.push(text); return () => s.down++; },
        playSignal: async (scene, from, to, opts) => {
            s.signals.push(opts);
            if (s.hold) await s.hold;
            return !opts.abort();
        }
    };
    w.stopPlayerWalk = () => { s.stopped = (s.stopped || 0) + 1; };
    w.handleObjectInteraction = (o) => { s.used = o; };
    const cast = C.installMythosCast({ api, w, doc: w.document, fx });
    const tap = (obj, { inReach = true, people = false, onPixels } = {}) => cast.handleTap({
        objects: obj ? [obj] : [], people, onPixels, inReach: () => inReach, walk: (o) => { s.walks.push(o); return true; }
    });
    return { w, s, cast, tap, pc, printer, mug, hidden, dead };
}

test('a tap or E in reach ends the walk first, then casts', async () => {
    for (const how of ['tap', 'E']) {
        const t = setup();
        t.cast.arm();
        if (how === 'tap') t.tap(t.pc);
        else t.cast.interact({ target: t.pc }, { inReach: (o) => o === t.pc });
        assert.equal(t.s.stopped, 1, how);
        assert.equal(t.s.cleared, 1, how);
        await flush(); await flush();
        assert.equal(t.s.opened.length, 1, how);
    }
});

test('arrival after a walk casts', async () => {
    const t = setup();
    t.cast.arm();
    t.tap(t.pc, { inReach: false });
    assert.equal(t.s.walks.length, 1);
    assert.equal(t.cast.takeArrival(t.pc), true);
    await flush(); await flush();
    assert.equal(t.s.opened.length, 1);
});

test('a refused tap says why', () => {
    const t = setup();
    t.w.playerInCombat = () => true;
    t.cast.arm();
    t.tap(t.pc);
    assert.deepEqual(t.s.lines, ['Not now: someone is attacking you. Deal with them, then cast Mythos.']);
    assert.equal(t.s.reached.length, 0);
});

test('Escape, another screen and a knock-out each disarm, with nothing sent', () => {
    for (const how of ['escape', 'minigame', 'ko']) {
        const t = setup();
        let tick = null;
        t.w.setInterval = (fn) => { tick = fn; return 1; };
        t.cast.arm();
        if (how === 'escape') t.w.document.dispatchEvent(new t.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        else {
            if (how === 'minigame') t.w.MinigameFramework = { currentMinigame: {} };
            else t.w.playerHealth = { isKO: () => true };
            tick();
        }
        assert.equal(t.cast.armed(), false, how);
        assert.equal(t.s.reached.length + t.s.opened.length, 0, how);
    }
});

test('a device already broken into opens as it usually would', async () => {
    const t = setup({ reach: { ok: true, footholdId: 'wifi', session: true } });
    t.cast.arm();
    t.tap(t.printer);
    await flush(); await flush();
    assert.equal(t.s.used, t.printer);
    assert.equal(t.s.opened.length, 0);
});
