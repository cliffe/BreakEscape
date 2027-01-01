// test_rogue_wifi: a guest going online must be seen. Run: node test/js/rogue-wifi-cue.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { pickIcon, pressingBubble } from '../../public/break_escape/js/systems/npc-action-icons.js';

const scenario = JSON.parse(readFileSync(new URL('../../scenarios/test_rogue_wifi/scenario.json.erb', import.meta.url)));

for (const [room, id, laptopId] of [['lounge', 'mira', 'mira_laptop'], ['cafe', 'tom', 'tom_laptop']]) {
    const r = scenario.rooms[room];
    const npc = r.npcs.find(n => n.id === id);
    const laptop = r.objects.find(o => o.id === laptopId);
    // Walking and using both show the Wi-Fi icon, as does the "wants to" bubble
    const target = { id: laptopId, type: 'pc', satisfies: 'online' };
    for (const phase of ['goto_target', 'using']) {
        assert.equal(pickIcon({ need: 'online', phase, kind: 'use' }, scenario.actionIcons, target), 'icon:wifi');
    }
    assert.equal(pressingBubble({ pressing: { need: 'online', ratio: 1 } }, scenario.actionIcons, true).value, 'icon:wifi');
    // They start away from the laptop's use spot, so there is a walk to watch
    const use = { x: laptop.position.x + laptop.affordance.useFrom.dx, y: laptop.position.y + laptop.affordance.useFrom.dy };
    assert.ok(Math.hypot(npc.position.x - use.x, npc.position.y - use.y) >= 2, `${id} starts at the laptop`);
    assert.equal(npc.needsHome, undefined);
}
assert.ok(existsSync(new URL('../../public/break_escape/assets/icons/wifi.png', import.meta.url)));
console.log('rogue-wifi-cue: all tests passed');
