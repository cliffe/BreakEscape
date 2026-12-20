// Every full-screen overlay that covers the game carries data-blocks-ring, so a ringing call waits
// under it (phone-ringer-dom.js isPaused) instead of ringing over it: the rite overlay, the mission
// success screen, the end screen, the ending question, the KO screen and the credits.
// The rite, success and end screens are built by the real modules into the ring harness's jsdom and
// checked against the real ringer: held while up, the full window once closed. The KO screen, the
// ending question and the credits are built inside classes or behind audio and Phaser, so those three
// are checked in source (the marker is set on the element the builder creates; the element is hidden
// with display:none until shown, which the ringer already treats as not blocking).
// Credits are the DOM element #bv-credits-overlay, not a Phaser scene.
// Run with: node test/js/phone-ringer-blocks-ring-screens.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeWorld, jsRoot } from './phone-ring-harness.mjs';

const npc = { id: 'caller', displayName: 'Caller One', avatar: 'assets/x.png' };
const ringConfig = { handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0 };
const RING_WINDOW = 20000;
const missed = (w) => w.dispatcher.emitted.filter(([n]) => n === 'phone_call_missed:caller').length;

const rite = await import(join(jsRoot, 'ui/rite-screen.js'));
const success = await import(join(jsRoot, 'ui/success-screen.js'));
const actions = await import(join(jsRoot, 'systems/apply-actions.js'));

const view = rite.riteView({ trigger: 'seal', data: { ok: true, level: 10, max: 100, drift: 0, causes: [] }, tiers: [{ at: 0, label: 'Quiet' }], atRite: [], wronged: 0, helped: 0 });

// Each screen: how to put it up (returns a close function) and the selector of its root.
const SCREENS = [
    { name: 'rite overlay', sel: '.rite-overlay', open: (w) => { const r = rite.openRiteScreen({ doc: w.win.document, view, armMs: 0 }); return () => r.close(); } },
    { name: 'mission success screen', sel: '#scenario-success-screen', open: (w) => {
        success._resetSuccessScreen();
        w.win.player = { disableMovement: false };
        w.win.MinigameFramework = w.fw;
        success.showSuccessScreen({ title: 'Done' }, { idleMs: 0, pollMs: 1, schedule: (fn) => fn() });
        return () => success.closeSuccessScreen();
    } },
    { name: 'end screen', sel: '#scenario-end-screen', open: (w) => {
        w.win.breakEscapeConfig = {};
        actions.showEndScreen({ title: 'MISSION COMPLETE' });
        return () => w.win.document.getElementById('scenario-end-screen')?.remove();
    } },
];

for (const s of SCREENS) {
    test(`${s.name}: the root carries data-blocks-ring`, () => {
        const w = makeWorld({ npcs: [npc] });
        try {
            const close = s.open(w);
            const el = w.win.document.querySelector(s.sel);
            assert.ok(el, `${s.name} is in the DOM`);
            assert.ok(el.hasAttribute('data-blocks-ring'), `${s.name} has data-blocks-ring`);
            close();
        } finally { w.restore(); }
    });

    test(`${s.name}: a ring is held while it is up and gets the full window after it closes`, async () => {
        const w = makeWorld({ npcs: [npc] });
        try {
            const close = s.open(w);
            w.nm._handleEventMapping('caller', 'door_unlock_attempt', ringConfig, {});
            await w.advance(30000);
            assert.equal(w.ringer.stateOf('caller'), 'ringing', `still ringing after 30 s behind the ${s.name}`);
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

// Builders that need a class instance, audio or Phaser: the marker is set on the created element.
const src = (rel) => readFileSync(join(jsRoot, rel), 'utf8');
const SOURCE_CHECKS = [
    { name: 'ending question', file: 'systems/ending-check.js', anchor: "overlay.className = 'ending-check-overlay';", marker: "overlay.setAttribute('data-blocks-ring', '')" },
    { name: 'KO screen', file: 'ui/game-over-screen.js', anchor: "this.overlay.id = 'game-over-screen';", marker: "this.overlay.setAttribute('data-blocks-ring', '')" },
    { name: 'credits', file: 'music/bond-visualiser.js', anchor: "creditsEl.id = 'bv-credits-overlay';", marker: "creditsEl.setAttribute('data-blocks-ring', '')" },
];
for (const c of SOURCE_CHECKS) {
    test(`${c.name}: the builder sets data-blocks-ring on the root it creates`, () => {
        const s = src(c.file);
        const i = s.indexOf(c.anchor);
        assert.ok(i >= 0, 'builder found');
        assert.ok(s.slice(i, i + 400).includes(c.marker), `${c.file} sets data-blocks-ring beside "${c.anchor}"`);
    });
}

test('KO screen and credits are display:none until shown, so the marker never holds a ring early', () => {
    assert.match(src('ui/game-over-screen.js'), /display: none;\s*justify-content: center/);
    assert.match(readFileSync(join(jsRoot, '../css/bond-visualiser.css'), 'utf8'), /#bv-credits-overlay \{\s*display: none;/);
});

// Behaviour twin of the check above. The KO screen and credits are built inside a class / behind
// Phaser, so a stand-in element with the same marker and the same display:none-until-shown CSS is
// put in front of the real ringer: hidden it does not hold a ring, shown it does, hidden again it lets go.
test('a data-blocks-ring element at display:none lets a ring run out; shown it holds the ring; hidden again it releases it', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const doc = w.win.document;
        const el = doc.createElement('div');
        el.id = 'game-over-screen';
        el.setAttribute('data-blocks-ring', '');
        el.style.display = 'none';
        doc.body.appendChild(el);

        w.nm._handleEventMapping('caller', 'door_unlock_attempt', ringConfig, {});
        await w.advance(RING_WINDOW + 1000);
        assert.equal(w.ringer.stateOf('caller'), null, 'hidden: the ring ran out');
        assert.equal(missed(w), 1);

        el.style.display = 'flex';
        w.nm._handleEventMapping('caller', 'door_unlock_attempt', { ...ringConfig, once: false }, {});
        await w.advance(30000);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'shown: the ring is held past its window');
        assert.equal(missed(w), 1, 'not swallowed while shown');

        el.style.display = 'none';
        await w.advance(RING_WINDOW - 1500);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'hidden again: the full window is left');
        await w.advance(3000);
        assert.equal(w.ringer.stateOf('caller'), null, 'then it runs out');
        assert.equal(missed(w), 2);
    } finally { w.restore(); }
});
