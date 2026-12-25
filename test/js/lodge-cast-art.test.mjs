// The nine lodge members wear their own art. Their last-scene "robed" copies keep the hooded walking sheet but
// talk with the member's own portrait, so the face you talk to is the right person, and every member of a kind
// is treated alike, so the art says nothing about who is guilty.
// Failures name ids only, never scenario text.
// Run with: bin/test-js test/js/lodge-cast-art.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { headshotKeys } from '../../public/break_escape/js/utils/npc-headshot.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const CAST = {
    steward: 'gwen_pryce', quayle: 'harriet_quayle', menon: 'ravi_menon', oduya: 'delphine_oduya',
    wrona: 'tomasz_wrona', hargreaves: 'mei_lin_hargreaves', barman: 'kwame_mensah',
    secretary: 'siobhan_doyle', netmender: 'net_mender'
};
const HOOD = (sex) => `${sex}_hacker_hood_down_v2`;
const RITE = { quayle: HOOD('female'), menon: HOOD('male'), oduya: HOOD('female'), wrona: HOOD('male'), hargreaves: HOOD('female') };

const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'], { input: erb, encoding: 'utf8', env: plainRubyEnv() });
let scenario = null;
try { scenario = JSON.parse(r.stdout); } catch (e) { /* reported below, without the text */ }
assert.ok(r.status === 0 && scenario, 'eh_lodge did not render to JSON');

const npcs = Object.values(scenario.rooms).flatMap((room) => room.npcs || []);
const art = (key) => `assets/characters/${key}`;

for (const [member, key] of Object.entries(CAST)) {
    test(`${member}: every copy has the right art`, () => {
        const original = npcs.find((n) => n.id === `ded_l_${member}`);
        assert.ok(original, `ded_l_${member} is missing`);
        // By id and by name, so a copy added later under a new id is still checked.
        const name = original.displayName;
        const copies = npcs.filter((n) => n.id === original.id || n.id === `ded_l_rite_${member}`
            || (n.npcType === 'person' && n.displayName && n.displayName.startsWith(name)));
        assert.ok(copies.length >= (RITE[member] ? 2 : 1), `${member}: a copy is missing`);
        for (const n of copies) {
            const robed = n.id === `ded_l_rite_${member}`;
            const sheet = robed ? RITE[member] : key;
            assert.ok(n.spriteSheet === sheet, `${n.id}: spriteSheet`);
            assert.ok(n.spriteTalk === `${art(key)}_talk.png`, `${n.id}: spriteTalk`);
            assert.ok(n.spriteVisemes === `${art(key)}_visemes.png`, `${n.id}: spriteVisemes`);
            assert.ok(headshotKeys({ avatar: n.avatar, spriteSheet: n.spriteSheet, portrait: n.spriteTalk })[0] === sheet, `${n.id}: headshot`);
        }
    });

    test(`${member}: the art files are there`, () => {
        for (const suffix of ['.png', '.json', '_talk.png', '_visemes.png', '_visemes.json', '_headshot.png']) {
            assert.ok(existsSync(join(root, 'public/break_escape', art(key) + suffix)), key + suffix);
        }
    });
}

test('nobody else wears a member\'s art', () => {
    for (const [member, key] of Object.entries(CAST)) {
        const others = npcs.filter((n) => [n.spriteSheet, n.spriteTalk, n.spriteVisemes].some((v) => v === key || v?.startsWith(`${art(key)}_`))
            && n.id !== `ded_l_${member}` && n.id !== `ded_l_rite_${member}`);
        assert.deepEqual(others.map((n) => n.id), [], key);
    }
});
