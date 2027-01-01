// test_rogue_wifi's portal has no logo file, so its page must not ask for one.
// Run: node test/js/rogue-wifi-logo.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const scenario = JSON.parse(readFileSync(new URL('../../scenarios/test_rogue_wifi/scenario.json.erb', import.meta.url)));
const twin = scenario.rooms.lounge.objects.find((o) => o.id === 'planted_rogue_ap');
for (const { page } of twin.apPortal.templates) {
    const file = new URL(`../../public/break_escape/assets/social/landing/logo-${page.choices.brand}.png`, import.meta.url);
    assert.ok(!page.choices.logo || existsSync(file), `no logo file for ${page.choices.brand}`);
}
console.log('rogue-wifi-logo: all tests passed');
