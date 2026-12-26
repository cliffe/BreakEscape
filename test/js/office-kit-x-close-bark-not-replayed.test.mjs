// X closes a kit colleague's chat and the mapping resets the choice to ''. A spoken line (ask bark, lead-in bark)
// that npc-barks held when the chat opened over it is released at close, its condition (choice === '') holds
// again, and the line replays seconds after the player already heard the colleague. The generator
// (office_kit.py step_away_defaults) therefore adds a <prefix>_talked global, set by the X-close mapping
// at the X close (with the choice reset) and never cleared, and guards every spoken-line mapping that reads the empty choice with it.
// Run with: node test/js/office-kit-x-close-bark-not-replayed.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf, holds } from './helpers/mapping-sim.mjs';

const SHELLS = ['ca02_cv_lures', 'ca03_helpdesk_reset', 'ca05_signin_pages', 'ca06_texts_and_qr', 'ca07_voice_ceo',
    'ca09_passwords', 'ca10_downloads_and_fake_checks', 'ca13_ai_assistant', 'ca14_social_media', 'ca15_shadow_it',
    'ca16_insider_risk', 'ca16_insider_risk_defend', 'ca18_credential_attacks_at_scale', 'ca19_malware_and_updates'];

const isX = (m) => /^conversation_closed:/.test(m.eventPattern || '') && m.setGlobal && Object.values(m.setGlobal).includes('');

function groups(scenario) {
    const out = [];
    for (const npc of npcsOf(scenario)) {
        const list = npc.eventMappings || [];
        for (const x of list.filter(isX)) {
            const key = Object.keys(x.setGlobal).find((k) => x.setGlobal[k] === '');
            out.push({ npc, list, key, talked: key.replace(/_choice$/, '_talked') });
        }
    }
    return out;
}

for (const name of SHELLS) {
    const { scenario, error } = renderScenario(name);
    test(`${name}: spoken lines that read the empty choice stop once the player has talked`, { skip: error || false }, () => {
        const gs = groups(scenario);
        assert.ok(gs.length > 0, 'an X mapping exists');
        for (const g of gs) {
            assert.equal(scenario.startState?.globalVars?.[g.talked] ?? scenario.globalVariables?.[g.talked], false, `${g.talked} declared false`);
            const xs = g.list.filter((m) => isX(m) && m.setGlobal[g.key] === '');
            assert.ok(xs.length > 0);
            for (const x of xs) {
                assert.equal(x.setGlobal[g.talked], true, 'the X mapping sets talked as it resets the choice');
                assert.equal(Object.keys(x.setGlobal)[0], g.talked, 'talked is written first');
            }
            // ca16 (clockAfterClose) also sets it on a heard close before the question, and on reload
            const others = g.list.filter((m) => !isX(m) && m.setGlobal && g.talked in m.setGlobal);
            assert.equal(others.length, name.startsWith('ca16_') ? 3 : 0, 'nothing else sets it');
            assert.ok(others.every((m) => m.setGlobal[g.talked] === true), 'nothing resets it');
            const spoken = g.list.filter((m) => !/^conversation_closed/.test(m.eventPattern || '') && (m.bark || (m.targetKnot && !m.conversationMode))
                && (m.condition || '').includes(`globalVars.${g.key} === ''`));
            for (const m of spoken) {
                assert.ok(m.condition.includes(`globalVars.${g.talked} !== true`), `${m.eventPattern} guarded`);
                const base = {};
                const re = new RegExp(`globalVars\\.(\\w+)`, 'g');
                for (const [, k] of m.condition.matchAll(re)) base[k] = true;
                base[g.key] = ''; base[g.talked] = false;
                // Not asserting the other terms hold; only that talked flips the result off.
                const data = { owner: 'patrol', value: true };
                const on = holds(m.condition, { data, globals: { ...base, [g.talked]: false } });
                const off = holds(m.condition, { data, globals: { ...base, [g.talked]: true } });
                assert.equal(off, false, `${m.eventPattern} fails once talked`);
                assert.equal(on && !off, on, 'talked is the only difference');
            }
        }
    });
}
