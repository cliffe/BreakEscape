// eh_lodge hall: the AV laptop, the AV dock and Ravi's mug each get their own tap. A blind playtest
// reported the laptop taking taps aimed at the dock. Measured from the scenario's own positions and
// the sprites' real sizes (origin top-left, TILE_SIZE 32), the dock is out of the laptop's reach by
// bounds and by the 32 px tap slop, so a tap on the dock's centre has no rival and a tap on the laptop
// has none either. The rival rule is the engine's own (test-bridge/aim.js, which mirrors
// core/game.js gatherInteractablesNearClick). Fails if a later nudge crowds the two together.
// Run with: bin/test-js test/js/eh-lodge-av-dock-tap-geometry.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderScenario, root } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('eh_lodge');
const skip = error || false;
const js = join(root, 'public/break_escape/js');
const { chooseAimPoint, rivalsAt, TAP_SLOP } = await import(join(js, 'systems/test-bridge/aim.js'));

const TILE = 32;
const pngSize = (key) => {
    const b = readFileSync(join(root, 'public/break_escape/assets/objects', `${key}.png`));
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
};
function entity(o) {
    const { w, h } = pngSize(o.sprite);
    const x = Math.round(o.position.x * TILE), y = Math.round(o.position.y * TILE);
    return { id: o.id, x, y, bounds: { left: x, top: y, right: x + w, bottom: y + h }, inReach: true, swivel: false };
}
const hall = () => scenario.rooms.lodge_hall.objects;
const trio = () => ['lodge_av_laptop', 'lodge_av_dock', 'lodge_coffee_cup'].map((id) => entity(hall().find((o) => o.id === id)));

test('each of laptop, dock and mug has an aim point no neighbour claims, even with all in reach', { skip }, () => {
    const all = trio();
    for (const target of all) {
        const others = all.filter((o) => o.id !== target.id);
        const pick = chooseAimPoint(target, others);
        assert.ok(pick && pick.clean, `${target.id} has a clean tap point`);
    }
});

test('the dock centre is beyond the laptop bounds and tap slop, and the laptop centre beyond the dock', { skip }, () => {
    const [laptop, dock] = trio();
    const centre = (e) => ({ x: (e.bounds.left + e.bounds.right) / 2, y: (e.bounds.top + e.bounds.bottom) / 2 });
    const d = centre(dock), l = centre(laptop);
    assert.deepEqual(rivalsAt(d.x, d.y, [laptop]), [], 'nothing of the laptop at the dock centre');
    assert.deepEqual(rivalsAt(l.x, l.y, [dock]), [], 'nothing of the dock at the laptop centre');
    assert.ok(dock.bounds.left - laptop.bounds.right > TAP_SLOP, 'gap between the two bounds is wider than the tap slop');
});
