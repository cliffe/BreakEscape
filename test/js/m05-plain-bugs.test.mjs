// m05 plain-bug fixes (FIX_PLAIN_BUGS_R1): Recruiter debrief line follows recruiter_discussed (A2-M4),
// the naming no longer says his badge went through the hallway (PA-M1), Halloran at low influence points
// at a source that works, Owen's own badge via the clone (PA-M3).
// Run with: node test/js/m05-plain-bugs.test.mjs

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const dir = join(root, 'scenarios/m05_insider_trading/ink');
const load = (n) => readFileSync(join(dir, n + '.json'), 'utf8').replace(/^﻿/, '');
const src = (n) => readFileSync(join(dir, n + '.ink'), 'utf8');

function play(file, knot, vars) {
    const s = new Story(load(file));
    for (const [k, v] of Object.entries(vars || {})) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    let out = '';
    for (let i = 0; i < 12; i++) {
        while (s.canContinue) out += s.Continue();
        if (!s.currentChoices.length) break;
        s.ChooseChoiceIndex(0);
    }
    return out;
}

const deal = { recruiter_deal_offered: true, recruiter_deal_decided: true, recruiter_deal_accepted: true };

test('A2-M4: told HaX about the call -> no "report does not mention" claim', () => {
    const out = play('m05_closing_debrief', 'recruiter_reckoning', { ...deal, recruiter_discussed: true });
    assert.match(out, /You told me she rang\. You never told me what you said/);
    assert.match(out, /Long enough to say yes/);
    assert.doesNotMatch(out, /doesn't mention the Recruiter's call/);
});

test('A2-M4: never told HaX -> the original pair stays', () => {
    const out = play('m05_closing_debrief', 'recruiter_reckoning', { ...deal, recruiter_discussed: false });
    assert.match(out, /Your report doesn't mention the Recruiter's call/);
    assert.doesNotMatch(out, /You told me she rang/);
});

test('A2-M4: the debrief reads the same synced global HaX sets', () => {
    assert.match(src('m05_closing_debrief'), /^VAR recruiter_discussed = false/m);
    assert.match(src('m05_phone_agent_0x99'), /~ recruiter_discussed = true/);
});

test('PA-M1: no naming line says his badge went through the hallway', () => {
    for (const f of ['m05_npc_patricia_morgan', 'm05_phone_agent_0x99', 'm05_phone_patricia']) {
        assert.doesNotMatch(src(f), /His badge just went through the hallway/, f);
        // S6 / m10: HaX, Patricia and her phone now name the data centre door and the upload terminal.
        const line = /The data centre door just logged his print\. He's at the upload terminal/;
        assert.match(src(f), line, f);
        assert.match(load(f), line, f + ' (compiled)');
        assert.doesNotMatch(load(f), /His badge just went through/, f + ' (compiled)');
    }
});

test('PA-M3: low-influence Halloran points at Owen\'s own badge, not at Owen handing a spare', () => {
    const out = play('m05_npc_dr_halloran', 'request_research_access', { halloran_influence: 0 });
    assert.match(out, /Owen's own badge opens it\. He won't lend it, but you're the security expert\./);
    assert.doesNotMatch(out, /Owen in IT can sort you out/);
});

test('PA-M3: Owen\'s clone option is open to anyone without the hallway badge, whatever Halloran thinks', () => {
    const owen = src('m05_npc_owen_gallagher');
    assert.match(owen, /^\+ \{has_rfid_cloner and not server_badge_obtained\} \[\(Lean over his log screen[^\n]*\n\s*-> owen_clone/m);
});

test('R1-m2: Owen\'s lethal fate line does not say Torres\'s badge went into the vault (the vault is print-only)', () => {
    const out = play('m05_npc_owen_gallagher', 'start', { final_choice: 'combat_lethal', torres_identified: true });
    const f = src('m05_npc_owen_gallagher');
    assert.doesNotMatch(f, /badge went into the vault/);
    assert.match(f, /David went into the vault an hour ago\. He's not come out\./);
    assert.doesNotMatch(load('m05_npc_owen_gallagher'), /badge went into the vault/);
    void out;
});

test('release play: naming him from inside the data centre never sends the player there', () => {
    const base = { flag3_submitted: true, torres_print_collected: true, vault_reader_seen: true, server_password_obtained: true };
    for (const [file, knot] of [['m05_phone_patricia', 'phone_significant_findings'], ['m05_phone_agent_0x99', 'hax_named']]) {
        const inside = play(file, knot, { ...base, in_vault: true });
        assert.match(inside, /That's the terminal he has to come back to\./, file);
        assert.doesNotMatch(inside, /just logged his|so go\.|The window's close/, file);
        const outside = play(file, knot, { ...base, in_vault: false });
        assert.match(outside, /The data centre door just logged his print/, file);
        assert.doesNotMatch(outside, /come back to/, file);
    }
});
