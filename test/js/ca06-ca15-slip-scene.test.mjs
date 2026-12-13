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
    ca06_texts_and_qr: { ep: 'ca06', done: 'kit_ca06_done', out: 'kit_ca06_out', npc: 'kit_zainab_hussain', visit: 'ca06_visit', old: 'ca06_notice', obj: 'kit_ca06_notice', msg: 'e6_parking_permit', slipText: /taken down/, goLabel: 'Read the parking notice', slipGo: 'Go and see Zainab' },
    ca15_shadow_it: { ep: 'ca15', done: 'kit_ca15_done', out: 'kit_ca15_out', npc: 'kit_fatima_begum', visit: 'ca15_visit', old: 'ca15_stick', obj: 'kit_ca15_stick', msg: 'e15_posted_stick', slipText: /come off the phone to IT/, goLabel: 'Check lost property', slipGo: 'Go and see Fatima' },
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

    test(`${name}: the request bark and its reload twin open the visit knot, not the practice knot`, { skip }, () => {
        const npc = npcsOf(scenario).find((n) => n.id === w.npc);
        const barks = npc.eventMappings.filter((m) => m.bark && m.targetKnot);
        assert.ok(barks.length >= 2);
        for (const m of barks) assert.equal(m.targetKnot, w.visit, m.eventPattern);
        assert.ok(!JSON.stringify(npc.eventMappings).includes(`"targetKnot":"${w.old}"`));
    });

    test(`${name}: the slip text shows on a slip and not on a clean run`, { skip }, () => {
        const obj = Object.values(scenario.rooms).flatMap((r) => r.objects || []).find((o) => o.id === w.obj);
        const pick = (g) => (obj.observationVariants.find((v) => evalCond(v.condition, g)) || { value: obj.observations }).value;
        assert.match(pick({ [w.out]: true, kit_key_caught: false }), w.slipText);
        assert.doesNotMatch(pick({ [w.out]: true, kit_key_caught: true }), w.slipText);
        assert.doesNotMatch(pick({ [w.out]: false, kit_key_caught: false }), w.slipText, 'not before the step-away');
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
