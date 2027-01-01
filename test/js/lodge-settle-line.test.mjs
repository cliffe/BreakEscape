// The lodge: a beaten member's line at the body search. The hub's beaten / wronged line (the <x>_done() branch) could not
// be heard live, because a knocked-out member cannot be talked to and never comes round. Each line now lives once, in
// its own knot (<x>_beaten_line, <x>_wronged_line), which the hub diverts to. The quest's onBeaten / onWronged ends with
// an emit_event (lodge_settle_beaten:<id> / lodge_settle_wronged:<id>), and the member's last two eventMappings bark the
// knot only when the search was tapped (data.searchTapped, set by deduction-runtime doSettle) and the member was never
// handed their quest. Separate event names for beaten and wronged, so no mapping waits on the server's pq_ globals.
// Run with: bin/test-js test/js/lodge-settle-line.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const quests = sc.social.deduction.quests;

// Every NPC definition with this id (rooms' npcs and any top-level list)
function npcsWithId(id) {
    const found = [];
    const walk = (node) => {
        if (Array.isArray(node)) { node.forEach(walk); return; }
        if (!node || typeof node !== 'object') return;
        if (node.id === id && Array.isArray(node.eventMappings) && typeof node.storyPath === 'string') found.push(node);
        Object.values(node).forEach(walk);
    };
    walk(sc);
    return found;
}

const MEMBERS = { quayle: 'Prof. Harriet Quayle', menon: 'Ravi Menon', oduya: 'Delphine Oduya', wrona: 'Tomasz Wrona', hargreaves: 'Mei Lin Hargreaves' };

for (const [x, speaker] of Object.entries(MEMBERS)) {
    const id = `ded_l_${x}`;
    test(`${id}: onBeaten / onWronged end with the member's own settle event`, () => {
        assert.deepEqual(quests[id].onBeaten.at(-1), { type: 'emit_event', event_name: `lodge_settle_beaten:${id}` });
        assert.deepEqual(quests[id].onWronged.at(-1), { type: 'emit_event', event_name: `lodge_settle_wronged:${id}` });
    });

    test(`${id}: two adjacent mappings bark the knot on a tapped search, never for a handed member, once`, () => {
        const npcs = npcsWithId(id);
        assert.equal(npcs.length, 1, 'one NPC definition');
        const maps = npcs[0].eventMappings;
        // They were appended last; later slices (office life) append after them, so pin their order (beaten then
        // wronged, side by side), not the end of the list.
        const at = maps.findIndex((m) => m.eventPattern === `lodge_settle_beaten:${id}`);
        assert.ok(at >= 0, 'the beaten mapping is there');
        const [beaten, wronged] = maps.slice(at, at + 2);
        for (const [m, kind] of [[beaten, 'beaten'], [wronged, 'wronged']]) {
            assert.equal(m.eventPattern, `lodge_settle_${kind}:${id}`);
            assert.equal(m.targetKnot, `${x}_${kind}_line`, "a knot bark: targetKnot, no bark text or conversationMode");
            assert.equal(m.conversationMode, undefined);
            assert.equal(m.condition, `data.searchTapped === true && !globalVars.pq_ded_l_${x}_handed`);
            assert.equal(m.onceOnly, true);
            assert.equal(m.bark, undefined, 'the words live in the ink only');
        }
        assert.equal(maps.filter((m) => /^lodge_settle_/.test(m.eventPattern || '')).length, 2, 'no other settle mapping');
    });

    test(`${id}: each knot speaks one line in the member's voice and comes to rest at the hub's topics`, () => {
        const ink = readFileSync(join(root, `scenarios/eh_lodge/ink/${id}.json`), 'utf8').replace(/^\uFEFF/, '');
        const lines = {};
        for (const kind of ['beaten', 'wronged']) {
            const story = new Story(ink);
            story.allowExternalFunctionFallbacks = true; // the engine binds se_influence; the ink fallback is enough here
            story.ChoosePathString(`${x}_${kind}_line`);
            const text = story.Continue().trim();
            assert.ok(text.startsWith(`${speaker}: `), text);
            assert.ok(story.currentTags.some((t) => /^delivery:/.test(t.trim())), 'keeps its #delivery tag');
            assert.equal(story.canContinue, false, 'one line, then the topics');
            assert.ok(story.currentChoices.length > 0, 'rests on the hub topics');
            lines[kind] = text;
        }
        assert.notEqual(lines.beaten, lines.wronged);
        assert.match(lines.wronged, /wrong|done nothing/);
    });

    test(`${id}: the hub's done branch diverts to the knots, so the words exist once`, () => {
        const src = readFileSync(join(root, `scenarios/eh_lodge/ink/${id}.ink`), 'utf8');
        assert.match(src, new RegExp(`- pq_ded_l_${x}_beaten:\\n\\s*-> ${x}_beaten_line\\n`));
        assert.match(src, new RegExp(`- else:\\n\\s*-> ${x}_wronged_line\\n`));
        const beatenKnot = src.split(`=== ${x}_beaten_line ===\n`)[1].split('\n')[0];
        assert.equal(src.split(beatenKnot).length, 2, 'the beaten line is written once');
    });
}
