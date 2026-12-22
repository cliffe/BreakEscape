// ca04 failed-send path: what each pretext the learner can send is told (Tomás's reply, the send banner,
// the flip, the debrief panel), which of the three once-set globals records it, and that a game with no
// recorded choice reads exactly as before. Also pins the mapping order (new mappings last) and the toast
// behaviour at scenario level: a send that does not land closes the aim with no "Complete" toast.
// Run with: node --test test/js/ca04-sent-pretext.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, cpSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';
import { renderScenario, holds, makeSim } from './helpers/mapping-sim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');

const { scenario, error } = renderScenario('ca04_exec_whaling');
assert.ok(scenario, error);
const social = scenario.social;
const target = social.phishTargets.find((t) => t.id === 'exec_pa');
const strings = social.awarenessEpisode.strings;
const thandiwe = Object.values(scenario.rooms).flatMap((r) => r.npcs || []).find((n) => n.id === 'kit_thandiwe_moyo' || n.displayName === 'Thandiwe Moyo');

// mappings 1 to 6 as they were before this change (the server keys mappings by index, so they may not move or change)
const OLD_MAPPINGS_1_TO_6 = [
    {
        "eventPattern": "global_variable_changed:episode_e4_exec_whaling_defend_complete",
        "condition": "value === true",
        "onceOnly": true,
        "completeTask": "sort_pa_inbox"
    },
    {
        "eventPattern": "global_variable_changed:episode_e4_exec_whaling_state",
        "onceOnly": true,
        "setGlobal": {
            "kit_quiet": true
        }
    },
    {
        "eventPattern": "global_variable_changed:episode_e4_exec_whaling_state",
        "condition": "data.value.stage === 'defend'",
        "onceOnly": true,
        "setGlobal": {
            "kit_attack_done": true
        }
    },
    {
        "eventPattern": "global_variable_changed:episode_e4_exec_whaling_defend_complete",
        "condition": "value === true",
        "onceOnly": true,
        "setGlobal": {
            "kit_defend_done": true
        }
    },
    {
        "eventPattern": "global_variable_changed:episode_e4_exec_whaling_defend_complete",
        "condition": "value === true && globalVars.episode_e4_exec_whaling_defend_percent >= 85",
        "onceOnly": true,
        "setGlobal": {
            "kit_caught": true
        }
    },
    {
        "eventPattern": "global_variable_changed:episode_e4_exec_whaling_state",
        "condition": "data.value.done.includes('debrief')",
        "onceOnly": true,
        "setGlobal": {
            "kit_quiet": false
        }
    }
];

const dir = mkdtempSync(join(tmpdir(), 'ca04-sent-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
cpSync(js, dir, { recursive: true });   // the whole engine tree, so a new import never breaks this test
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
window.gameState = { globalVariables: {} };
const mod = (rel) => import(pathToFileURL(join(dir, rel)));
const { evaluateMessage } = await mod('systems/phish-rules.js');
const { dataOnlyText, sentResultLine } = await mod('minigames/mail-client/mail-bridge.js');
const { renderFlipView } = await mod('minigames/episode-runner/flip-view.js');
const { renderDebrief } = await mod('minigames/episode-runner/debrief-view.js');

const PRETEXTS = ['ms_pretext_pay_now', 'ms_pretext_pay_calm', 'ms_pretext_diary'];
const ASKS = ['ms_ask_confirm', 'ms_ask_calm'];
const GLOBAL = { ms_pretext_pay_now: 'ca04_sent_pay_now', ms_pretext_pay_calm: 'ca04_sent_pay_calm', ms_pretext_diary: 'ca04_sent_diary' };
const ctx = { accounts: social.mailClient.accounts, people: social.people, templates: social.templates, payloadKit: social.payloadKit, intelFacts: social.intelFacts };
const ownedFacts = Object.keys(social.intelFacts);

function judged(pretext, ask, subject) {
    const message = { fromAccount: social.mailClient.accounts[0].id, to: target.address, targetId: target.id, subject,
        headerFrom: { name: 'catherine_full', address: 'catherine_address' }, templates: { from: 'ms_from', greeting: 'ms_greet', pretext, ask },
        slots: { sender_name: 'catherine_full', sender_address: 'catherine_address', trip: 'ms_offsite' }, attachment: null, link: null };
    return evaluateMessage(target, message, { ...ctx, ownedFacts, found: ownedFacts });
}

test('pay pretexts land and the diary does not, under both asks and both subjects', () => {
    for (const subject of ['s_payment', 's_other']) {
        for (const ask of ASKS) {
            for (const p of PRETEXTS) {
                if (p === 'ms_pretext_diary' && subject === 's_payment') continue; // s_payment needs a pay pretext
                const r = judged(p, ask, subject);
                assert.equal(r.landed, p !== 'ms_pretext_diary', `${p} + ${ask} + ${subject}`);
            }
        }
    }
});

const EXPECT = {
    ms_pretext_pay_now: { reply: 'Will do, Catherine. I\'ll get it paid before you land and keep it off the finance thread. Safe travels.', banner: 'It landed. They acted on it.' },
    ms_pretext_pay_calm: { reply: 'No problem, Catherine. I\'ll settle it from the practice account this week and let you know when it\'s done.', banner: 'It landed. They acted on it.' },
    ms_pretext_diary: { reply: 'Hi Catherine, this isn\'t your usual address, so I\'ve sent next week\'s diary to your work email.', banner: 'It did not land. It named no trip and asked for no payment.' }
};

test('Tomás reply and send banner per pretext, by exact text', () => {
    for (const p of PRETEXTS) {
        const r = judged(p, 'ms_ask_calm', p === 'ms_pretext_diary' ? 's_other' : 's_payment');
        assert.equal(dataOnlyText(target, r, social, p), EXPECT[p].reply, p);
        assert.equal(sentResultLine(target, r, p), EXPECT[p].banner, p);
    }
});

test('a message with no pretext template gets today\'s strings', () => {
    const missed = { landed: false, factors: [] };
    assert.equal(dataOnlyText(target, missed, social, null), target.replies.missed);
    assert.equal(sentResultLine(target, missed, null), 'It did not land.');
    assert.equal(dataOnlyText(target, { landed: true, factors: [] }, social, null), target.replies.landed);
    assert.equal(sentResultLine(target, { landed: true, factors: [] }, null), 'It landed. They acted on it.');
});

const text = (el) => el.textContent;
function flipText(globals, missed = true) {
    const c = document.createElement('div');
    renderFlipView(c, { missed, strings, globals, onContinue() {} });
    return text(c);
}
function debriefPanels(globals) {
    const c = document.createElement('div');
    renderDebrief(c, { result: { answers: [], score: 0, total: 0 }, set: { messages: [] }, strings, globals, onFinish() {} });
    return text(c);
}

test('flip, missed path: the diary global shows the new heading and line; no global shows today\'s', () => {
    const entry = strings.flipDefenderLineByGlobal[0];
    assert.equal(entry.global, 'ca04_sent_diary');
    const withDiary = flipText({ ca04_sent_diary: true });
    assert.ok(withDiary.includes('Why Tomás didn\'t pay'));
    assert.ok(withDiary.includes(entry.line));
    for (const g of [{}, { ca04_sent_diary: false, ca04_sent_pay_now: false, ca04_sent_pay_calm: false }]) {
        const t = flipText(g);
        assert.ok(t.includes(strings.flipMissedHeading));
        assert.ok(t.includes(strings.flipMissed));
        assert.ok(!t.includes('Why Tomás didn\'t pay'));
    }
});

const OLD_CONCEPT = "To a real attacker, the urgent request you sent in the partner's name is one authorised payment to an account they control, often followed by a lookalike supplier bank-change to keep the money coming. The call-back on a number you already hold, the habit you just practised, is what breaks that chain, because the payment is checked with the partner before it leaves.";
const HEADINGS = ['What the hurry was buying', 'What the calm request was buying', 'What your email was missing'];

test('debrief concept panel: exactly one entry shows for each global state', () => {
    const states = {
        none: {},
        allFalse: { ca04_sent_pay_now: false, ca04_sent_pay_calm: false, ca04_sent_diary: false },
        pay_now: { ca04_sent_pay_now: true },
        pay_calm: { ca04_sent_pay_calm: true },
        diary: { ca04_sent_diary: true }
    };
    const shown = {};
    for (const [name, g] of Object.entries(states)) {
        const t = debriefPanels(g);
        shown[name] = HEADINGS.filter((h) => t.includes(h));
        assert.equal(shown[name].length, 1, `${name}: ${shown[name]}`);
    }
    assert.equal(strings.conceptPanel.length, 3, 'three entries: pay_now and unrecorded share one');
    assert.deepEqual(shown.none, [HEADINGS[0]]);
    assert.deepEqual(shown.allFalse, [HEADINGS[0]]);
    assert.deepEqual(shown.pay_now, [HEADINGS[0]]);
    assert.deepEqual(shown.pay_calm, [HEADINGS[1]]);
    assert.deepEqual(shown.diary, [HEADINGS[2]]);
    // the unrecorded and pay_now texts are the pre-change string, exactly
    for (const n of ['none', 'allFalse', 'pay_now']) assert.ok(debriefPanels(states[n]).includes(OLD_CONCEPT), n);
    // every variant keeps the second paragraph and the pointer to Thandiwe
    const tail = OLD_CONCEPT && strings.conceptPanel[0].text.split('\n\n')[1];
    for (const n of Object.keys(states)) assert.ok(debriefPanels(states[n]).includes(tail), n);
});

test('mappings: 1 to 6 are unchanged, the four new ones are last, the globals are declared false', () => {
    const ms = thandiwe.eventMappings;
    assert.equal(ms.length, 16, 'the four kit host mappings (debrief seen, step-away, aim unlock, task complete) follow the original twelve: CA slip scene, ca04');
    assert.deepEqual(ms.slice(1, 7), OLD_MAPPINGS_1_TO_6);
    // the four new host mappings are the last four in the key ledger, and the original twelve keep their places
    const ledger = JSON.parse(readFileSync(join(root, 'planning_notes/phishing_and_social_engineering/awareness/office_kits/ledger/ca04_exec_whaling.json'), 'utf8')).lists.host;
    assert.equal(ledger.length, 16);
    assert.deepEqual(ledger.slice(12).map((e) => e.k), ['quiet_off_debrief_seen', 'step_away', 'step_away_unlocks_see_wire_ca04', 'chg_ca04_done_completes_see_wire_ca04']);
    assert.ok(ms[13].eventPattern.includes('episode_step_away'), 'the step-away mapping is the 14th');
    assert.equal(ms[15].completeTask, 'see_wire_ca04', 'the task completion is last');
    // [0] keeps its pattern and index (the drift check) but can no longer fire: the landing completion moved to [11]
    assert.equal(ms[0].eventPattern, 'global_variable_changed:phish_exec_pa_attempts');
    assert.equal(ms[0].condition, 'value < 0');
    assert.equal(ms[11].eventPattern, 'global_variable_changed:phish_exec_pa_landed');
    assert.equal(ms[11].condition, 'value === true');
    assert.equal(ms[11].completeTask, 'land_exec_pa');
    assert.equal(ms[11].toast, undefined);
    for (const g of Object.values(GLOBAL)) assert.strictEqual(scenario.globalVariables[g], false, g);
    for (const [i, p] of PRETEXTS.entries()) assert.deepEqual(ms[7 + i].setGlobal, { [GLOBAL[p]]: true });
    assert.equal(ms[9].toast, false);
    assert.equal(ms[10].toast, false);
    assert.equal(ms[7].toast, undefined);
});

test('mapping conditions pick exactly the sent pretext, and a missing record picks none', () => {
    const ms = thandiwe.eventMappings;
    const data = (templateId) => ({ value: { stage: 'write', sent: templateId ? { templateId } : undefined } });
    for (const [i, p] of PRETEXTS.entries()) {
        for (const q of PRETEXTS) assert.equal(holds(ms[7 + i].condition, { data: data(q), globals: {} }), p === q, `${p} vs ${q}`);
        assert.equal(holds(ms[7 + i].condition, { data: data(null), globals: {} }), false);
    }
});

test('scenario level toast: a diary send closes the aim silently; a landing toasts once with the reply', async () => {
    for (const pretext of ['diary', 'pay_now']) {
        const sim = await makeSim(scenario);
        const alerts = [];
        window.gameAlert = (m, t, title) => alerts.push(`${title}: ${m}`);
        window.gameScenario = scenario;
        const ms = thandiwe.eventMappings;
        const id = `ms_pretext_${pretext}`;
        const fire = async (pattern, d) => {
            for (const m of ms) {
                if (m.eventPattern !== pattern || !holds(m.condition, { data: d, globals: sim.globals })) continue;
                for (const [k, v] of Object.entries(m.setGlobal || {})) sim.globals[k] = v;
                for (const t of [].concat(m.completeTask || [])) await sim.mgr.completeTask(t, m.toast === false ? { toast: false } : {});
            }
        };
        // Send: attempts goes up, the state records the pretext
        await fire('global_variable_changed:phish_exec_pa_attempts', { value: 1, name: 'phish_exec_pa_attempts' });
        await fire('global_variable_changed:episode_e4_exec_whaling_state', { value: { stage: 'flip', sent: { templateId: id } } });
        await new Promise((r) => setTimeout(r, 10));
        if (pretext === 'diary') {
            assert.equal(sim.mgr.taskIndex.land_exec_pa.status, 'completed');
            assert.ok(!alerts.some((a) => /Complete/.test(a)), alerts.join('|'));
        } else {
            assert.equal(sim.mgr.taskIndex.land_exec_pa.status, 'active');
            assert.deepEqual(alerts, []);
            await fire('global_variable_changed:phish_exec_pa_landed', { value: true, name: 'phish_exec_pa_landed' });
            await new Promise((r) => setTimeout(r, 10));
            assert.equal(sim.mgr.taskIndex.land_exec_pa.status, 'completed');
            assert.equal(alerts.filter((a) => /Complete/.test(a)).length, 1, alerts.join('|'));
        }
    }
});

const BANNED = /—|Break Escape|red team|authorised exercise|exercise|fictional firm/i;
test('new learner copy has no em dash or banned phrase', () => {
    const copy = [
        ...PRETEXTS.map((p) => EXPECT[p].reply), EXPECT.ms_pretext_diary.banner,
        ...strings.flipDefenderLineByGlobal.flatMap((e) => [e.heading, e.line]),
        ...strings.conceptPanel.flatMap((e) => [e.heading, e.text])
    ];
    for (const c of copy) assert.doesNotMatch(c, BANNED, c.slice(0, 40));
});

test('the three sent-pretext conditions through the real npc-manager evaluator', async () => {
    const sys = join(here, '../../public/break_escape/js/systems');
    const dir = mkdtempSync(join(tmpdir(), 'ca04-cond-'));
    writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
    writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
    writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
    writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
    writeFileSync(join(dir, 'npc-manager.mjs'), readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
    globalThis.window = globalThis.window || {};
    globalThis.window.gameState = { globalVariables: {} };
    const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
    const m = new NPCManager(null, null);
    m.npcs.set('thandiwe_moyo', { id: 'thandiwe_moyo', npcType: 'person' });
    let idx = 0;
    const fires = (condition, eventData) => m._mappingWouldFire('thandiwe_moyo', 'global_variable_changed', { handlerIndex: idx++, condition, cooldown: 0 }, eventData).fire;
    const ms = thandiwe.eventMappings;
    const states = [{ value: {} }, { value: { sent: { kind: 'guess' } } }, ...PRETEXTS.map((t) => ({ value: { sent: { templateId: t } } }))];
    for (const [i, p] of PRETEXTS.entries()) {
        for (const st of states) {
            assert.equal(fires(ms[7 + i].condition, st), st.value.sent?.templateId === p, `${p} vs ${JSON.stringify(st)}`);
        }
    }
});
