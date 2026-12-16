// Every static prop image that a PROP_ANIMATIONS entry or an A2a lodge key names must have a load.image line in game.js
// pointing at an existing PNG. The flame sheets (<key>__anim) are queued by queuePropAnimationLoads, not by game.js.
// Run with: node test/js/prop-static-load-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const pub = join(root, 'public/break_escape');
const game = readFileSync(join(pub, 'js/core/game.js'), 'utf8');
const { PROP_ANIMATIONS } = await import(pathToFileURL(join(pub, 'js/systems/prop-animations.js')).href);

// A2a keys that are static images without a flame sheet
const STATIC_ONLY = ['eh_lodge_iron_pole_lantern', 'eh_lodge_caged_lantern', 'eh_lodge_net_stack', 'eh_lodge_cask', 'eh_lodge_stool', 'eh_lodge_stick_stand', 'eh_lodge_pew', 'eh_lodge_kneeler_stack', 'eh_lodge_chair_stack', 'eh_lodge_reading_table_lamp', 'eh_lodge_tall_lantern', 'eh_lodge_periodicals_rack', 'eh_lodge_globe', 'eh_lodge_exec_desk', 'eh_lodge_exec_desk_bare', 'eh_lodge_catalogue_desk', 'eh_lodge_writing_desk', 'eh_lodge_stone_pillar', 'eh_lodge_porter_desk', 'eh_lodge_trestle_table', 'eh_lodge_long_table', 'eh_lodge_wide_table', 'eh_lodge_coat_rack', 'eh_lodge_coat_rack_b', 'eh_lodge_portrait', 'eh_lodge_serving_counter', 'eh_lodge_back_shelf', 'eh_lodge_spirits_rack', 'eh_lodge_round_table', 'eh_lodge_snug_chair_e', 'eh_lodge_snug_chair_w', 'eh_lodge_dartboard_old', 'eh_lodge_secretary_desk', 'eh_lodge_side_table', 'eh_lodge_filing_cabinet_oak', 'eh_lodge_bookcase_low', 'eh_lodge_sash_window', 'eh_lodge_peg_board', 'eh_lodge_painting_sea', 'eh_lodge_hanging_cloak_a', 'eh_lodge_hanging_cloak_b', 'eh_lodge_hanging_cloak_hooded', 'eh_lodge_low_cupboard', 'eh_lodge_settle', 'eh_lodge_boot_rack'];
const keys = [...new Set([...Object.keys(PROP_ANIMATIONS), ...STATIC_ONLY])];

test('every animated or A2a prop key has a game.js load.image line for its static PNG', () => {
    assert.ok(keys.length >= 6);
    for (const key of keys) {
        const re = new RegExp(`this\\.load\\.image\\('${key}',\\s*'objects/${key}\\.png'\\)`);
        assert.match(game, re, `load line for ${key}`);
        assert.ok(existsSync(join(pub, 'assets/objects', `${key}.png`)), `${key}.png exists`);
    }
});

test('every PROP_ANIMATIONS flame sheet exists and is loaded by prop-animations.js, not game.js', () => {
    for (const [key, entry] of Object.entries(PROP_ANIMATIONS)) {
        assert.ok(existsSync(join(pub, 'assets', entry.sheet)), `${entry.sheet} exists`);
        assert.ok(!game.includes(entry.sheet), `game.js does not load ${entry.sheet} itself (${key})`);
    }
});
