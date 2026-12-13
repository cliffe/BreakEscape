// A3d: slip scenes for ca14_social_media and ca18_credential_attacks_at_scale. Lorna's ambient ink carries a
// consequence knot per shell (ca14_visit, ca18_visit); each shell's post-defend beat is explicit and slip-gated.
// Covers the beat fields, the slip strings, the gating of Lorna's clean invitation barks, the reload re-ask gating,
// the mapping run for a slip and a clean player (mapping-sim), and that the knots fire only in their own shell
// (the Lorna ink runs in ca04 too: its kit_ca14_out / kit_ca18_out never go true there).
// Run with: node test/js/ca14-ca18-slip-scene.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeSim, renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const SHELLS = {
    ca14: { dir: 'ca14_social_media', choice: 'photo_choice', knot: 'ca14_photo', words: [5, 24, 4],
        slipBarks: ['Got a minute? IT have just been round about that new Catherine Merrin account.'],
        cleanBarks: ['Got a lovely one of the team for the studio page.', "It's all of us at our desks. Fine to post?"] },
    ca18: { dir: 'ca18_credential_attacks_at_scale', choice: 'reset_choice', knot: 'ca18_reset', words: [4, 31, 4],
        slipBarks: ['Got a minute? IT have just been on about that "account locked" email.'],
        cleanBarks: ['Fenlow have made me reset my password after this morning.', "Kept my old one, changed the season. One less thing to remember. That'll do, won't it?"] },
};
const words = (s) => s.trim().split(/\s+/).length;

for (const [k, c] of Object.entries(SHELLS)) {
    const { scenario, error } = renderScenario(c.dir);
    const skip = error || false;
    const ep = scenario?.social?.awarenessEpisode;
    const lorna = scenario && npcsOf(scenario).find((n) => n.id === 'kit_lorna_easton');
    const done = `kit_${k}_done`;

    test(`${k}: the post-defend beat is explicit, keeps today's behaviour and names the slip global`, { skip }, () => {
        assert.equal(ep.stepAway, undefined, 'the legacy flag is gone');
        assert.deepEqual(ep.stepAways, [{
            id: 'found_stick', after: 'defend', event: 'episode_step_away', readyGlobal: 'kit_defend_done', doneGlobal: done,
            slipGlobal: 'kit_key_caught', pickedKey: 'stepAwayPicked', strings: 'stepAway', resumeOnDone: true, facilitated: true,
        }]);
        assert.ok(scenario.globalVariables[done] === false && scenario.globalVariables.kit_key_caught === false);
    });

    test(`${k}: the slip card strings are in, with the copy words (the copy header says 25 for ca14; the line is 24), and the Go label is kept`, { skip }, () => {
        const s = ep.strings;
        assert.deepEqual([words(s.stepAwaySlipHeading), words(s.stepAwaySlip), words(s.stepAwaySlipGo)], c.words);
        assert.ok(s.stepAway && s.stepAwayGo, 'the clean card strings stay');
    });

    test(`${k}: Lorna's clean invitation barks need the key message caught; her barks open the visit knot`, { skip }, () => {
        const maps = lorna.eventMappings;
        for (const text of c.cleanBarks) {
            const hits = maps.filter((m) => m.bark === text);
            assert.ok(hits.length >= 1, text);
            for (const m of hits) assert.match(m.condition, /globalVars\.kit_key_caught === true/, text);
        }
        for (const m of maps.filter((x) => x.targetKnot)) assert.equal(m.targetKnot, `${k}_visit`);
        assert.ok(!maps.some((m) => m.targetKnot === c.knot), 'no bark opens the practice knot directly');
    });

    test(`${k}: a slip leaves 60 s or more before any done timer; one tail timer serves both runs`, { skip }, () => {
        const t = scenario.timers;
        const doneTimers = t.filter((x) => x.setGlobal?.[done] === true);
        assert.ok(doneTimers.length >= 3);
        for (const x of doneTimers) assert.ok(x.delayMs >= 60000, x.id);
        const tails = t.filter((x) => /_t_tail/.test(x.id));
        assert.deepEqual(tails.map((x) => x.id), [`kit_${k}_t_tail`], 'the kit tool owns the reply window; no slip twin');
        assert.doesNotMatch(tails[0].condition, /kit_key_caught/);
        assert.ok(tails[0].delayMs < doneTimers.find((x) => x.id === `kit_${k}_t_done`).delayMs);
    });

    test(`${k}: a reload in a slip run does not re-speak the clean bark (game_loaded re-ask is gated), the cue stays`, { skip }, () => {
        const lorna = Object.values(scenario.rooms).flatMap((r) => r.npcs || []).find((n) => n.id === 'kit_lorna_easton');
        const gl = lorna.eventMappings.filter((m) => m.eventPattern === 'game_loaded');
        const barks = gl.filter((m) => m.bark);
        const cues = gl.filter((m) => m.askCue);
        assert.ok(barks.length >= 1 && cues.length >= 1);
        for (const m of barks) assert.match(m.condition, c.slipBarks.includes(m.bark) ? /kit_key_caught !== true/ : /kit_key_caught === true/, m.bark);
        for (const x of c.slipBarks) assert.equal(barks.filter((m) => m.bark === x).length, 1, `a reload twin for: ${x}`);
        for (const m of cues) assert.doesNotMatch(m.condition, /kit_key_caught/);
        // A3 genrearm: the slip call's reload copy has no `asked` clause (a reload in the lead-in finds it already set), but still
        // needs the choice empty and the chat not closed with X
        for (const m of barks.filter((x) => c.slipBarks.includes(x.bark))) {
            assert.doesNotMatch(m.condition, /_asked !== true/, `${k}: no asked clause on the slip call's reload copy`);
            assert.match(m.condition, /_choice === ''/);
            assert.match(m.condition, /_talked !== true/);
        }
    });

    test(`${k}: Lorna's PC text changes on a slip, after the later-state variants`, { skip }, () => {
        const pc = Object.values(scenario.rooms).flatMap((r) => r.objects || []).find((o) => o.id === `kit_${k}_pc`);
        const v = pc.requiresItemHintVariants;
        const i = v.findIndex((x) => /kit_key_caught !== true/.test(x.condition));
        assert.ok(i > 0, 'slip variant present');
        assert.ok(v.slice(0, i).every((x) => /moved|choice|reset_choice/.test(x.condition)));
        assert.ok(v.slice(i + 1).some((x) => x.condition === `globalVars.kit_${k}_out === true`), 'the plain out variant stays last');
    });

    for (const caught of [false, true]) {
        test(`${k}: ${caught ? 'clean' : 'slip'} run: ${caught ? 'the clean bark plays' : 'no clean bark plays'}, the ask cue still fires`, { skip }, async () => {
            const sim = await makeSim(scenario, { delays: true });
            await sim.set('kit_quiet', true);
            await sim.set('kit_key_caught', caught);
            await sim.set('kit_defend_done', true);
            await sim.fire('episode_step_away', {});
            assert.equal(sim.globals[`kit_${k}_out`], true);
            for (let i = 0; i < 4; i++) await sim.tick();
            assert.equal(sim.globals[`kit_${k}_there`], true);
            assert.equal(sim.globals[`kit_${k}_asked`], true, 'the ask flag is set on both routes');
            const barkIdx = lorna.eventMappings.map((m, i) => (m.bark ? i : -1)).filter((i) => i >= 0 && c.cleanBarks.includes(lorna.eventMappings[i].bark));
            const played = barkIdx.filter((i) => sim.fired.includes(`kit_lorna_easton#${i}`));
            if (caught) assert.equal(played.length, 2, 'both clean invitation barks');
            else assert.deepEqual(played, [], 'no clean bark over a slip');
            const slipIdx = lorna.eventMappings.map((m, i) => (c.slipBarks.includes(m.bark) && m.eventPattern !== 'game_loaded' ? i : -1)).filter((i) => i >= 0);
            assert.equal(slipIdx.length, 1);
            assert.equal(sim.fired.includes(`kit_lorna_easton#${slipIdx[0]}`), !caught, 'the slip visit bark plays on a slip only');
        });
    }
}

// The ink: the visit knot plays on a slip only, once, and only in its own shell.
test('Lorna ink: the visit knots are gated on their own shell global, the slip and the first visit', () => {
    const ink = readFileSync(new URL('../../scenarios/_office_kit/ink/lorna_easton_ambient.ink', import.meta.url), 'utf8');
    assert.match(ink, /^\{ kit_ca14_asked \|\| \(kit_ca14_out && not kit_ca14_done\):\n    -> ca14_visit/m);
    assert.match(ink, /^\{ kit_ca18_asked \|\| \(kit_ca18_out && not kit_ca18_done\):\n    -> ca18_visit/m);
    assert.match(ink, /\{ kit_ca14_out && not kit_key_caught && kit_ca14_photo_choice == "":/);
    assert.match(ink, /\{ kit_ca18_out && not kit_key_caught && kit_ca18_reset_choice == "":/);
    assert.match(ink, /^-> ca14_photo$/m);
    assert.match(ink, /^-> ca18_reset$/m);
});

// R1 fixes: Delphine's ca14 bark is split by the key message, and ca18 has a slip-only action bark.
test('ca14: Delphine speaks her clean bark only when the key message was caught; the slip twin comes last', () => {
    const { scenario, error } = renderScenario('ca14_social_media');
    if (error) return;
    const d = npcsOf(scenario).find((n) => n.id === 'kit_delphine_arvanitis');
    const clean = d.eventMappings.findIndex((m) => m.bark && /^Odd\. Catherine/.test(m.bark));
    const slip = d.eventMappings.findIndex((m) => m.bark && /^That fake Catherine account's just liked/.test(m.bark));
    assert.ok(clean >= 0 && slip > clean);
    assert.match(d.eventMappings[clean].condition, /kit_key_caught === true/);
    assert.match(d.eventMappings[slip].condition, /kit_key_caught !== true/);
    assert.equal(slip, d.eventMappings.length - 1);
});

test('ca18: the slip-only action bark fires 3 s after out, and not in a clean run', async () => {
    const { scenario, error } = renderScenario('ca18_credential_attacks_at_scale');
    if (error) return;
    const l = npcsOf(scenario).find((n) => n.id === 'kit_lorna_easton');
    const i = l.eventMappings.findIndex((m) => m.bark === 'Not another sign-in prompt. Deny.');
    assert.ok(i >= 0);
    assert.equal(l.eventMappings[i].delayMs, 3000);
    assert.match(l.eventMappings[i].condition, /kit_key_caught !== true/);
    for (const caught of [false, true]) {
        const sim = await makeSim(scenario, { delays: true });
        await sim.set('kit_quiet', true);
        await sim.set('kit_key_caught', caught);
        await sim.set('kit_defend_done', true);
        await sim.fire('episode_step_away', {});
        for (let i2 = 0; i2 < 4; i2++) await sim.tick();
        assert.equal(sim.fired.includes(`kit_lorna_easton#${i}`), !caught);
    }
});
