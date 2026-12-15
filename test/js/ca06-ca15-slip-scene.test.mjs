// A3b: slip scenes for ca06_texts_and_qr and ca15_shadow_it (both delete shells: Delete counts as a slip).
// Beat fields, slip card strings, the retargeted request barks, the slip-gated notice/stick text, the backstop
// timers (the earliest done timer leaves at least 60 s after out), and the delete verdict. The ink routes
// (scripts/ink_runtime_check/ca06_routes r14-r16, ca15_routes r13-r15) cover the scene lines and the clean run.
// Run with: node test/js/ca06-ca15-slip-scene.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { isCaughtVerdict } from '../../public/break_escape/js/minigames/inbox-triage/triage-scoring.js';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const SHELLS = {
    ca06_texts_and_qr: { ep: 'ca06', done: 'kit_ca06_done', out: 'kit_ca06_out', npc: 'kit_zainab_hussain', visit: 'ca06_visit', old: 'ca06_notice', obj: 'kit_ca06_notice', msg: 'e6_parking_permit', phone: "His card's been stopped? Right. Poor lad, I'll go and tell him.", slipBark: "Got a minute? There's been bother with that car-park barrier code.", goLabel: 'Read the parking notice', slipGo: 'Go and see Zainab' },
    ca15_shadow_it: { ep: 'ca15', done: 'kit_ca15_done', out: 'kit_ca15_out', npc: 'kit_fatima_begum', visit: 'ca15_visit', old: 'ca15_stick', obj: 'kit_ca15_stick', msg: 'e15_posted_stick', phone: "Rebuilding it? Right. I'll let him know.", slipBark: "Got a minute? IT have just rung about that posted stick.", goLabel: 'Check lost property', slipGo: 'Go and see Fatima' },
};

for (const [name, w] of Object.entries(SHELLS)) {
    const { scenario, error } = renderScenario(name);
    const skip = error || false;
    const ep = scenario?.social?.awarenessEpisode;
    const evalCond = (cond, globals) => new Function('globalVars', `return (${cond});`)(globals);

    test(`${name}: the post-defend beat is explicit, resumes on done and carries the slip global`, { skip }, () => {
        assert.equal(ep.stepAway, undefined, 'no legacy stepAway flag left');
        const beat = ep.stepAways.find((b) => b.after === 'defend' && b.event === 'episode_step_away');
        assert.ok(beat);
        assert.equal(beat.id, 'found_stick');
        assert.equal(beat.readyGlobal, 'kit_defend_done');
        assert.equal(beat.doneGlobal, w.done);
        assert.equal(beat.slipGlobal, 'kit_key_caught');
        assert.equal(beat.pickedKey, 'stepAwayPicked');
        assert.equal(beat.strings, 'stepAway');
        assert.equal(beat.resumeOnDone, true);
        if (w.ep === 'ca06') assert.equal(beat.facilitated, true);
        assert.equal(ep.strings.stepAwayGo, w.goLabel, 'the clean-run Go label is kept');
    });

    test(`${name}: slip card strings are word for word`, { skip }, () => {
        const s = ep.strings;
        assert.equal(s.stepAwaySlipGo, w.slipGo);
        assert.ok(s.stepAwaySlipHeading.length > 0 && s.stepAwaySlip.length > 0);
        assert.doesNotMatch(s.stepAwaySlip, /\byou (did|trusted|deleted)\b/i, 'no you-did wording (fits a quiet delete)');
    });

    test(`${name}: delete counts as a slip (report and verify only)`, { skip }, () => {
        const set = scenario.social.triageSets.find((x) => x.outcome?.messageCaughtVerdicts?.[w.msg]);
        const only = set.outcome.messageCaughtVerdicts[w.msg];
        assert.deepEqual(only, ['report', 'verify']);
        assert.equal(isCaughtVerdict('delete', only), false);
        assert.equal(isCaughtVerdict('trust', only), false);
        assert.equal(isCaughtVerdict('report', only), true);
        assert.equal(set.outcome.messageGlobals[w.msg], 'kit_key_caught');
    });

    test(`${name}: the request bark and its reload twin open the visit knot, in a slip and a clean variant`, { skip }, () => {
        const npc = npcsOf(scenario).find((n) => n.id === w.npc);
        const barks = npc.eventMappings.filter((m) => m.bark && m.targetKnot);
        assert.equal(barks.length, 4, 'practice and slip bark, each with its reload twin');
        for (const m of barks) assert.equal(m.targetKnot, w.visit, m.eventPattern);
        assert.ok(!JSON.stringify(npc.eventMappings).includes(`"targetKnot":"${w.old}"`));
        const slip = barks.filter((m) => m.bark === w.slipBark);
        const practice = barks.filter((m) => m.bark !== w.slipBark);
        assert.equal(slip.length, 2);
        for (const m of slip) assert.ok(m.condition.includes('kit_key_caught !== true'), m.eventPattern);
        for (const m of practice) assert.ok(m.condition.includes('kit_key_caught === true'), m.eventPattern);
    });

    test(`${name}: the slip does not change the practice object, and a phone bark is appended last`, { skip }, () => {
        const obj = Object.values(scenario.rooms).flatMap((r) => r.objects || []).find((o) => o.id === w.obj);
        assert.ok(!JSON.stringify(obj.observationVariants || []).includes('kit_key_caught'), 'the practice answer is not given away');
        const npc = npcsOf(scenario).find((n) => n.id === w.npc);
        const maps = npc.eventMappings;
        const last = maps.find((m) => m.bark === w.phone);
        assert.ok(last, 'the phone bark is there');
        // appended last: it and the slip bark's reload copy are the only mappings after the practice chain
        assert.ok(maps.slice(maps.indexOf(last)).every((m) => /kit_key_caught !== true/.test(m.condition) || /_heard === true/.test(m.condition)), 'only slip mappings follow the phone bark');
        assert.ok(maps.indexOf(last) >= maps.length - 3, 'at the tail, so no landed index moves');
        assert.equal(last.bark, w.phone);
        assert.equal(last.eventPattern, `global_variable_changed:${w.out}`);
        assert.ok(last.condition.includes('kit_key_caught !== true'));
        assert.ok(!last.targetKnot);
    });

    test(`${name}: every done backstop leaves at least 60 s after out for the scene and the choice`, { skip }, () => {
        // A timer that starts on out, or on a global only set after out (asked), must wait 60 s from out.
        const afterOut = new Set([w.out, `kit_${w.ep}_asked`, `kit_${w.ep}_there`]);
        const doneTimers = scenario.timers.filter((t) => t.setGlobal && t.setGlobal[w.done] === true && afterOut.has(t.startOnGlobal));
        assert.ok(doneTimers.length >= 3, 'the three backstops are still there');
        for (const t of doneTimers) {
            const lead = t.startOnGlobal === w.out ? 0 : t.startOnGlobal === `kit_${w.ep}_there` ? 8000 : 8000 + 4000;
            assert.ok(t.delayMs + lead >= 60000, `${t.id}: ${t.delayMs} ms`);
        }
    });
}
