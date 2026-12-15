// door-gates.js takes its keys, closed frame and open animation from the door's style
// (props.doorStyle, via window.DoorStyles). With no style the originals apply (door-gates-side.test.mjs).
// Run with: node test/js/door-gates-style.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = {};
const styles = await import('../../public/break_escape/js/systems/door-styles.js');   // sets window.DoorStyles
const { DoorGates } = await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));

function sprite(props) {
    const log = [];
    const s = {
        doorProperties: props, log,
        scene: { anims: { exists: () => true } },
        play: (k) => log.push('play:' + k),
        playReverse: (k) => log.push('rev:' + k),
        anims: { currentAnim: { key: 'cur' } },
        texture: { key: 'whatever' },
        setTexture: (k, f) => log.push(`tex:${k}:${f}`),
        setFrame: (f) => log.push('frame:' + f),
        once: (ev, fn) => { s._done = fn; }
    };
    return s;
}

test('a catalogued side style: its open animation, and it closes on its own sheet and closed frame', () => {
    styles.DOOR_STYLES.t_side = { side: { kind: 'flat', sheet: 't_side_sheet', closedFrame: 2, openAnim: 't_side_open', openFrame: 4 } };
    try {
        const gates = new DoorGates();
        const s = sprite({ direction: 'east', isSideDoor: true, open: false, doorStyle: { style: 't_side', tint: null } });
        gates._applySprite(s, true);
        assert.deepEqual(s.log, ['play:t_side_open']);
        s.log.length = 0;
        gates._applySprite(s, false);
        assert.deepEqual(s.log, ['rev:cur']);
        s._done();   // texture is not the closed sheet: reset it to the style's sheet, closed frame
        assert.deepEqual(s.log.slice(-1), ['tex:t_side_sheet:2']);
        s.texture.key = 't_side_sheet';
        s.log.length = 0;
        s._done();   // same sheet: just the closed frame
        assert.deepEqual(s.log, ['frame:2']);
    } finally { delete styles.DOOR_STYLES.t_side; }
});

test('a door with no style, or the default style, uses the original keys and frame 0', () => {
    const gates = new DoorGates();
    for (const doorStyle of [undefined, { style: 'default', tint: null }]) {
        const n = sprite({ direction: 'north', open: false, doorStyle });
        gates._applySprite(n, true);
        assert.deepEqual(n.log, ['play:door_open']);
        gates._applySprite(n, false);
        n.log.length = 0;
        n._done();
        assert.deepEqual(n.log, ['tex:door_32:0']);
        const e = sprite({ direction: 'east', isSideDoor: true, open: false, doorStyle });
        e.texture.key = 'door_side_sheet_32';
        gates._applySprite(e, true);
        assert.deepEqual(e.log, ['play:door_side_open']);
        gates._applySprite(e, false);
        e.log.length = 0;
        e._done();
        assert.deepEqual(e.log, ['frame:0']);
    }
});

test('with no window.DoorStyles the fallback parts are the original names', () => {
    const saved = window.DoorStyles; delete window.DoorStyles;
    try {
        const gates = new DoorGates();
        const e = sprite({ direction: 'west', isSideDoor: true, open: false });
        gates._applySprite(e, true);
        assert.deepEqual(e.log, ['play:door_side_open']);
    } finally { window.DoorStyles = saved; }
});

test('a tinted door closes on its own texture with the tint kept (re-applied after setTexture)', () => {
    const gates = new DoorGates();
    for (const [direction, closedKey] of [['north', 'door_32'], ['east', 'door_side_sheet_32']]) {
        const side = direction === 'east';
        const s = sprite({ direction, isSideDoor: side, open: false, doorStyle: { style: 'default', tint: '#7a6a8a' } });
        const tints = [];
        s.setTint = (c) => tints.push(c);
        gates._applySprite(s, true);
        assert.deepEqual(s.log, [side ? 'play:door_side_open' : 'play:door_open']);
        assert.deepEqual(tints, [0x7a6a8a], 'the tint is held through the open animation');
        gates._applySprite(s, false);
        s.log.length = 0; tints.length = 0;
        s.texture.key = 'door_sheet';      // the open animation left the sheet texture on a N/S door
        s._done();
        assert.deepEqual(s.log, [`tex:${closedKey}:0`], 'it closes on its own closed texture and frame');
        assert.deepEqual(tints, [0x7a6a8a], 'the tint is re-applied after setTexture');
    }
});

test('an untinted door is never given setTint', () => {
    const gates = new DoorGates();
    const s = sprite({ direction: 'north', open: false, doorStyle: { style: 'default', tint: null } });
    let called = false; s.setTint = () => { called = true; };
    gates._applySprite(s, true); gates._applySprite(s, false); s.texture.key = 'x'; s._done();
    assert.equal(called, false);
});

test('S6b: a gate on an sd2 leaf plays door_sd2_open, closes the leaf only (reverse, then shut frame 0 on its own sheet)', () => {
    const gates = new DoorGates();
    for (const doorStyle of [{ style: 'sd2', tint: '#d2ac7e' }, { style: 'eh_lodge_sd2', tint: null }]) {
        const s = sprite({ direction: 'west', isSideDoor: true, shared: true, sloped: true, open: false, doorStyle });
        const tints = [];
        s.setTint = (c) => tints.push(c);
        s.texture.key = 'door_sd2_leaf';
        gates._applySprite(s, true);
        assert.deepEqual(s.log, ['play:door_sd2_open'], doorStyle.style);
        assert.equal(s.doorProperties.open, true);
        s.log.length = 0;
        gates._applySprite(s, false);
        assert.deepEqual(s.log, ['rev:cur'], 'the leaf swings shut again');
        s.log.length = 0;
        s._done();
        assert.deepEqual(s.log, ['frame:0'], 'ends on the shut frame of the same sheet, never the old open frame');
        // nothing but the registered sprite is touched: the square and wall cut are images the gate never sees
        assert.equal(s.doorProperties.open, false);
    }
});
