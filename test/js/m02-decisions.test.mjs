// m02 owner decisions D177 (Kim's exit line) and D179 (trimmed opening briefing).
// Boolean asserts only (memory safety). Run: node --test test/js/m02-decisions.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const ink = (n) => readFileSync(join(root, 'scenarios/m02_ransomed_trust/ink', n), 'utf8');

function exitText(vars) {
    const s = new inkjs.Story(ink('m02_npc_sarah_kim.json'));
    s.BindExternalFunction('player_name', () => 'Agent', false);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString('hub');
    while (s.canContinue) s.Continue();
    const i = s.currentChoices.findIndex((c) => c.text.includes('I need to get on'));
    assert.ok(i >= 0, 'exit choice present');
    s.ChooseChoiceIndex(i);
    let out = '';
    while (s.canContinue) out += s.Continue();
    return out;
}
const ALT = /If you find me an alternative/;

test('Kim exit: alternative line shows only when the player holds no keys', () => {
    assert.ok(ALT.test(exitText({})) === true, 'no keys: line shown');
    assert.ok(ALT.test(exitText({ offline_keys_recovered: true })) === false, 'holding keys: hidden');
    assert.ok(/Yes\. Go\./.test(exitText({ offline_keys_recovered: true })) === true, 'holding keys: Yes. Go.');
    assert.ok(ALT.test(exitText({ offline_keys_recovered: true, kim_has_escrow_keys: true })) === false, 'handed over: hidden');
});

test('briefing: trimmed lines are gone and the key facts remain', () => {
    const t = ink('m02_opening_briefing.json');
    for (const gone of ['chalkboard', 'Half the NHS', 'genuinely booked', 'still in the wires']) {
        assert.ok(t.includes(gone) === false, `${gone} removed`);
    }
    for (const kept of ['Forty-seven patients', 'Ghost', 'without paying', 'Dr Sarah Kim', 'Gary Whitlock', 'help from someone on the staff']) {
        assert.ok(t.includes(kept), `${kept} kept`);
    }
});

// S10a: the closing debrief's Ghost line depends on whether the player paid.
test('debrief: Ghost line differs for paid and unpaid ransom; "Two weeks after" framing', async () => {
    const { playDebrief } = await import('./m02-debrief-helper.mjs');
    const paid = playDebrief({ paid_ransom: true, ward_recovering: true }, { prefer: ["That's all I wanted to ask"] }).text;
    const unpaid = playDebrief({}, { prefer: ["That's all I wanted to ask"] }).text;
    assert.ok(/Ghost took the money, and the money was half of it\. They wanted St\. Catherine's as the example/.test(paid));
    assert.ok(/Ghost didn't get paid\. The money was only half of it\./.test(unpaid));
    assert.ok(!/Ghost didn't get paid/.test(paid) && !/Ghost took the money/.test(unpaid));
    assert.ok(/Two weeks after St\. Catherine's/.test(paid) && !/Forty-eight hours/.test(unpaid));
});

test('debrief: the Architect answer is reachable from the "who taught Ghost" opening', async () => {
    const { playDebrief } = await import('./m02-debrief-helper.mjs');
    const t = playDebrief({}, { prefer: ['Somebody taught Ghost', 'Then who\'s running the cells', "That's all I wanted to ask"] }).text;
    assert.ok(/The Architect\. I.ll come to them once you.ve heard what it cost\./.test(t));
    assert.ok(/The Architect\. Derek's letter named them\./.test(t), 'the hub option for the Architect is offered after the "who taught Ghost" opening');
});

test('debrief: slow route counts four deaths with Pryce bagged, five without, plus Mrs Hargreaves once settled', async () => {
    const { playDebrief } = await import('./m02-debrief-helper.mjs');
    const slow = (g) => playDebrief(g, { prefer: ["That's all I wanted to ask"] }).text;
    assert.ok(/Offline keys alone took eight hours\. Three people died in that window\./.test(slow({ bed4_manually_stabilised: true })));
    assert.ok(/Four people died in that window/.test(slow({})));
    const settled = { bed2_pump_hijacked: true, bed2_arrested: true, bed2_back: true, bed2_arrest_known_at_decision: true, bed2_warning_seen: true };
    assert.ok(/Four people died in that window/.test(slow({ ...settled, bed4_manually_stabilised: true })));
    assert.ok(/Five people died in that window/.test(slow(settled)));
    // a faster route after the same arrest does not count her
    assert.ok(!/We lost Mrs Hargreaves/.test(slow({ ...settled, ward_recovering: true })));
});

// S10d: pace. The essentials run short; depth sits behind the optional hub.
test('debrief: every route stays brisk on the short path (<= 30 HaX lines, <= 5 lines between choices)', async () => {
    const { playDebrief } = await import('./m02-debrief-helper.mjs');
    const rich = { insider_asset_arrested: true, insider_identified: true, reeves_stance: 'quiet', gary_protected: true, bernie_vouched: true, lore_ghosts_manifesto_found: true, advised_board_refuse: true, val_vouched: true };
    const settled = { bed2_pump_hijacked: true, bed2_arrested: true, bed2_back: true, bed2_arrest_known_at_decision: true, bed2_warning_seen: true, ghost_clinical_cut: true };
    const routes = {
        escrow: {}, escrow_settled: settled, ransom: { paid_ransom: true, ward_recovering: true },
        combined: { ward_recovering: true, bed2_pump_hijacked: true, bed2_saved_at_bed: true, ghost_clinical_cut: true },
        ghost_keys: { ghost_keys_used: true, ghost_deal_accepted: true, ward_recovering: true },
    };
    for (const [k, g] of Object.entries(routes)) for (const extra of [{}, rich]) {
        // S8: the St. Catherine's block is unprompted; "Nothing more on that." is its short path.
        const r = playDebrief({ ...g, ...extra }, { prefer: ['Tell me what it cost', 'Nothing more on that', "That's all I wanted to ask", "Let's take them down"] });
        assert.ok(r.hax <= 30, `${k}: ${r.hax} HaX lines`);
        assert.ok(r.maxRun <= 5, `${k}: run of ${r.maxRun}`);
        assert.ok(/Get some rest, Agent\./.test(r.text), `${k} reaches the close`);
    }
});
