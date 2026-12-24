// m02 story slice 6 (Part 3, ending and closing lines): what the late-game text rework changed, pinned
// against the scenario and ink sources. GONE: strings the rework removed. HAS: strings it put in.
// Also the structure checks (PIN ladder, keypad block, Bed 2 ladder, Gary's gary_news tunnel and way-out
// guard) and the VAR/scenario-global pairing for Gary's and Hodan's ink.
// Run with: node --test test/js/m02-playtest2-part3.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
const ink = f => readFileSync(join(DIR, 'ink', f + '.ink'), 'utf8');
const FILES = {
    S: readFileSync(join(DIR, 'scenario.json.erb'), 'utf8'),
    H: ink('m02_phone_agent0x99'),
    V: ink('m02_npc_security_guard'),
    HW: ink('m02_npc_hodan_warsame'),
    BN: ink('m02_npc_receptionist'),
    GW: ink('m02_npc_gary_whitlock'),
    K: ink('m02_npc_sarah_kim'),
};

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(DIR, 'scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());
const GLOBALS = SC.globalVariables;

const count = (text, s) => text.split(s).length - 1;
// The lines of a knot, from its header to the next header (found by name, never by line number).
const knot = (text, name) => {
    const lines = text.split('\n');
    const i = lines.findIndex(l => l.trim() === `=== ${name} ===`);
    assert.ok(i >= 0, `knot ${name} exists`);
    let j = i + 1;
    while (j < lines.length && !/^===/.test(lines[j])) j++;
    return lines.slice(i + 1, j);
};

const GONE = [
    ["H", "physical PIN safe"],
    ["H", "institutional dates"],
    ["H", "The answer's somewhere in the building"],
    ["H", "and not hint_pin_given} [I need the offline backup keys]"],
    ["H", "Trust it. Hospitals are consistent"],
    ["H", "noisy way"],
    ["H", "Nobody to ask, so don't"],
    ["H", "Clamp it on, read the lights"],
    ["H", "full exploit chain"],
    ["H", "Anonymous FTP"],
    ["H", "Ghost's deployment log"],
    ["H", "what each drug is for"],
    ["H", "Their box was in IT"],
    ["H", "Ghost has a pump live there"],
    ["H", "Independent recovery"],
    ["H", "six-hour delay"],
    ["H", "selling something"],
    ["H", "decimal point"],
    ["H", "smaller and harder"],
    ["H", "cut your line to me"],
    ["H", "That's pressure, nothing more"],
    ["H", "cut my SAFETYNET connection"],
    ["H", "ENTROPY cells are ideological"],
    ["H", "Ghost's right about St. Catherine's"],
    ["H", "how do we fight true believers"],
    ["H", "back in 2010"],
    ["H", "Patient ward"],
    ["H", "safe in emergency storage"],
    ["H", "Come at him from the side"],
    ["H", "last decision of this mission"],
    ["H", "whether you're honouring it"],
    ["H", "Fastest of the lot"],
    ["H", "official channels"],
    ["H", "Keypad code's in Kim's desk diary"],
    ["H", "One of three"],
    ["H", "He'll point you at it if he trusts you"],
    ["H", "enjoy the symmetry"],
    ["H", "Ghost's badge number"],
    ["H", "{cover_burned and not insider_advice_given} [Who pulls"],
    ["S", "I can see the whole row again"],
    ["S", "hours, then. Bay B's calling families"],
    ["V", "unlocked the north doors myself"],
    ["HW", "while you were in IT"],
    ["HW", "{not night_staff_attacked && cover_burned} [Seen anyone on a phone tonight?]"],
    ["BN", "aren't behind a locked door tonight"],
    ["BN", "I'll sign for them"],
    ["BN", "before this started"],
    ["BN", "not on any rota I've seen"],
    ["BN", "{insider_identified} [Graham Reeves."],
    ["GW", "affiliate"],
    ["GW", "helped ENTROPY in"],
    ["GW", "A contractor set it up in 2011"],
    ["GW", "Because nobody would pay to move it"],
    ["GW", "as though it might bruise"],
    ["GW", "the ventilation is the loudest thing"],
    ["GW", "{not topic_vulnerability} [Walk me through the vulnerability.]"],
    ["GW", "{not topic_passwords and not password_hints_found} [Is there"],
    ["K", "what will finish me, when I'm old"],
    ["K", "That's management, dressed as an apology"],
    ["H", "Which patient is getting worse?"],
];

// [row, file key, exact string]
const HAS = [
    ["S56 tier 0", "H", "Gary's backup procedures put the offline keys in a PIN safe. The emergency store, far end of Ward 3."],
    ["S56 tier 1", "H", "Four digits, and the code isn't in his procedures. It'll be a number that means something to the hospital."],
    ["S56 tier 2", "H", "Probably a year. Look at what the hospital puts up on its walls."],
    ["S56 tier 3", "H", "The founding plaque by the main doors in reception. Try the year on it."],
    ["S56 re-entry", "H", "Same as before: the safe in the emergency store, far end of Ward 3. Four digits, a number that means something to the hospital."],
    ["S56 other way", "H", "Then the other way. There's a sealed case behind the rack in the server room. Not hospital kit, no key for it anywhere."],
    ["S56 try it", "H", "Then try it."],
    ["S56 hub choice (gate)", "H", "+ {flag_database_submitted and not offline_keys_recovered and not ransom_decision_made and not pin_hint_plaque_given} [I need the offline backup keys]"],
    ["S57", "H", "No code on file. There's a PIN cracker behind the server rack. Pick the case's lock and take it to the safe in Val's office."],
    ["S58 choice", "H", "[How many flags am I after?]"],
    ["S58 flags", "H", "Four flags on that box. One is in its public files, no login needed. Gary's login gets the next."],
    ["S58 flags 2", "H", "The last two are Ghost's own logs, and only root can read them."],
    ["S58 first three", "H", "The first three flags go in at the drop-site."],
    ["S58 log", "H", "The exploit gets you root on the backup server. Ghost's Deployment Log is in there."],
    ["S59 tier 1, cut", "H", "Their line into the ward is cut, but the pump keeps the rate they set. Get to Bed 2."],
    ["S59 tier 1, not cut", "H", "Ghost says it's a pump on Ward 3. Look at which patient is getting worse, and which pump is still on the network."],
    ["S29 tier 2", "H", "The ward keeps a device register at the nurses' station. It says which pump is on which bed."],
    ["S59 tier 3, not cut, line 1", "H", "Find the bed where the patient is getting worse. Off the network, that pump shows its real rate."],
    ["S59 tier 3, not cut, last line", "H", "Pull its network lead, or cut Ghost off where they get in, in IT."],
    ["S59 tier 3, cut", "H", "With the network gone, each pump shows its real rate. Find the wrong one and point Sister Doyle at it."],
    ["S59 general, not cut", "H", "Ward 3 first. Ghost has a pump there and the clock is running. Start at the nurses' station."],
    ["S59 general, cut", "H", "Ward 3 first. Ghost's line is cut but the pump still has their rate. Get to Bed 2."],
    ["S60 recovery", "H", "You have both key sets. Recovery without paying is on the table."],
    ["S60 estimates", "H", "They're estimates, and tonight they're the best figures anyone has."],
    ["S60 trade-off", "H", "Paying is faster, and it pays them. Doing it yourself is slower, and it doesn't."],
    ["S61 doors", "H", "They can see which doors you've opened, and they want you to know it."],
    ["S61 pressure", "H", "Mostly that's pressure. Don't assume it's all they can do."],
    ["D1 reply", "H", "They say so. What Ghost wants is this hospital made an example, so the next one pays the day the note lands."],
    ["D1 board", "H", "Ghost's own papers projected deaths before the operation started, and they went ahead anyway."],
    ["D1 choice", "H", "[What do we do about ENTROPY's cells?]"],
    ["D2", "H", "A clean release shipped days later, in 2010. Their backup appliance was built from the poisoned one, and the vendor won't patch it. Your target."],
    ["S62 gate (HaX)", "H", "{cover_burned and not insider_advice_given and not insider_identified} [Who pulls"],
    ["S63 intro", "H", "Ward 3, Bed 4, Mr Pryce. His ventilator's out of sync and nothing carries the alarm to the desk."],
    ["S63 general", "H", "Bed 4 is alarming and nobody's coming for him. Ward 3, now. Talk to Mr Pryce and bag him by hand."],
    ["S63 safe", "H", "And the safe in the emergency store has the offline keys. You want both to recover on your own."],
    ["S64", "H", "There's a breathing bag clipped to the bed frame."],
    ["S65 tonight", "H", "That's the last decision tonight."],
    ["D3", "H", "Send, and the other trusts and the press have it tonight. Don't, and it stays inside the hospital."],
    ["S65 honour", "H", "Then the only question is whether you honour it."],
    ["S65 relay", "H", "If you want his name cleared in public, the comms relay is where you do it."],
    ["S66 free keys", "H", "Fast, and they get no money. But the keys stay Ghost's, and whatever they unlock, Ghost can reach again."],
    ["S66 console", "H", "Only what the Recovery Console lists. The more keys you bring it, the more routes it offers."],
    ["S67 pointer", "H", "The boardroom's on a keypad. Somebody senior will have written the code down."],
    ["S67 plain", "H", "Kim's desk diary has the keypad code."],
    ["S67 cracker", "H", "Or clamp the cracker on it."],
    ["S69", "H", "The server room card, and the shared admin login for the backup box. Gary knows where its password is written down."],
    ["S70", "H", "Their own tool. Go."],
    ["S55", "H", "Put the badge number from Ghost's log next to the boardroom post log."],
    ["S71", "S", "First monitors are coming back. Thank God."],
    ["S72 eight", "S", "Bay B's calling families in."],
    ["S72 four", "S", "Bay B's calling families in."],
    ["S73", "V", "Panel said fire, and the north doors released on their own. I never touched them. Somebody rang down and said facilities had it in hand."],
    ["S75", "HW", "A man in a suit. I was doing the boardroom bins earlier on."],
    ["S62 gate (Hodan)", "HW", "{not night_staff_attacked && cover_burned && not insider_identified} [Seen anyone on a phone tonight?]"],
    ["S79 phones", "BN", "But there's four internal phones on this side of the building still working tonight. Three of them are on my desk."],
    ["S79 signed", "BN", "He said, \"That's alright, Bernie, they're with me.\" And I let him."],
    ["S79 July", "BN", "I'd never once clapped eyes on that man before July."],
    ["S79 Val", "BN", "Ask Val. She's had him in her notebook for weeks."],
    ["S79 gate", "BN", "{insider_identified and not reeves_told_all} [Graham Reeves."],
    ["S77 line", "GW", "You think the person who let them in is the bloke who sent seven emails begging the board to replace that box."],
    ["S77 choice", "GW", "[Someone inside helped them in. Was that you?]"],
    ["S78 contractor", "GW", "A contractor put it on the main network in 2011. Moving it has lost out to something more urgent every year since."],
    ["S78 narrator 1", "GW", "Narrator: He reads the statement twice, then folds it carefully."],
    ["S78 narrator 2", "GW", "Narrator: He says nothing for a long moment."],
    ["S78 Kim 1", "K", "And the worst of it is, he'll believe it was my idea."],
    ["S78 Kim 2", "K", "If I go in now, I'm asking him to forgive me while the wards are on generators."],
    ["6B greeting 1", "GW", "Gary Whitlock: Port seventeen. I've been through the patch log twice. Nobody logged that lead."],
    ["6B greeting 2", "GW", "Gary Whitlock: I heard they paid. A hundred and fifty thousand, when the fix was eighty-five."],
    ["6B greeting 3", "GW", "Gary Whitlock: The wards are coming back on keys the attackers handed over. Nobody paid. I'll be rebuilding every one of those servers."],
    ["6B greeting 4", "GW", "Gary Whitlock: They're restoring with my offline keys and nobody was paid. First time anyone's been glad I kept them."],
    ["6B condition 1", "GW", "- gave_keycard and ghost_clinical_cut and not gary_said_port17:"],
    ["6B condition 2", "GW", "- gave_keycard and ransom_decision_made and paid_ransom and not gary_said_decision:"],
    ["6B condition 3", "GW", "- gave_keycard and ransom_decision_made and ghost_keys_used and not gary_said_decision:"],
    ["6B condition 4", "GW", "- gave_keycard and ransom_decision_made and not paid_ransom and not ghost_keys_used and not gary_said_decision:"],
    ["6B gates", "GW", "+ {not topic_vulnerability and not flag_proftpd_submitted} [Walk me through the vulnerability.]"],
    ["6B gates (2)", "GW", "+ {not topic_passwords and not password_hints_found and not flag_ssh_submitted} [What's the admin login on that backup server?]"],
];

test('GONE: every string the rework removed is absent from its file', () => {
    assert.equal(GONE.length, 60);
    for (const [f, s] of GONE) assert.ok(!FILES[f].includes(s), `${f} still has: ${s}`);
});

test('HAS: every string the rework put in is present in its file', () => {
    assert.equal(HAS.length, 76);
    for (const [row, f, s] of HAS) assert.ok(FILES[f].includes(s), `${row} (${f}) missing: ${s}`);
});

test('HaX: PIN ladder knots (S56)', () => {
    const H = FILES.H;
    for (const s of ['=== hint_pin_safe_choices ===', 'VAR pin_hint_narrowed = false', 'VAR keypad_hint_pointed = false', 'VAR ghost_clinical_cut = false']) assert.ok(H.includes(s), s);
    const choices = knot(H, 'hint_pin_safe_choices');
    assert.equal(choices[0].trim(), '{offline_keys_recovered or ransom_decision_made:');
    // tier gates: narrowing is offered once, the plaque only after narrowing
    assert.ok(choices.some(l => /\+ \{not pin_hint_narrowed\} \[Narrow it down for me\.\]/.test(l)));
    assert.ok(choices.some(l => /\+ \{pin_hint_narrowed\} \[Just tell me where\.\]/.test(l)));
    assert.ok(choices.some(l => /~ pin_hint_narrowed = true/.test(l)));
    // the entry knot sets the escrow tag once and re-enters the ladder
    const entry = knot(H, 'hint_pin_safe').join('\n');
    assert.ok(entry.includes('#set_global:escrow_safe_known:true'));
    assert.ok(entry.includes('-> hint_pin_safe_choices'));
});

test('HaX: keypad hint is two tiers, pointer first, plain second (S67)', () => {
    const H = FILES.H;
    assert.ok(H.includes('~ keypad_hint_pointed = true'));
    assert.equal(count(H, "Kim's desk diary has the keypad code."), 3, 'general_advice, doors_nudge and the hub question');
    const advice = knot(H, 'general_advice').join('\n');
    const a = advice.indexOf('{not found_boardroom_code and not in_conference_room and not inspected_asset_post:');
    const b = advice.indexOf('{pin_cracker_found:', a);
    assert.ok(a >= 0 && b > a, 'keypad block sits before the cracker line');
    const block = advice.slice(a, b);
    // The pointer plays first in a game (the else arm, which also sets the flag); the plain line is the
    // `{keypad_hint_pointed or keypad_nudge_sent:` arm, so it only plays once the pointer has been given,
    // by HaX's hub or by the S7 Boardroom keypad text (keypad_nudge_sent, a synced scenario global).
    const bl = block.split('\n').map(l => l.trim());
    const arm = bl.indexOf('{keypad_hint_pointed or keypad_nudge_sent:');
    const els = bl.indexOf('- else:');
    const plain = bl.indexOf("Kim's desk diary has the keypad code.");
    const pointer = bl.indexOf("The boardroom's on a keypad. Somebody senior will have written the code down.");
    assert.ok(arm >= 0 && els > arm, 'pointed arm, then else arm');
    assert.ok(plain > arm && plain < els, 'plain line is in the pointed arm');
    assert.ok(pointer > els, 'pointer is in the else arm');
    assert.ok(bl.indexOf('~ keypad_hint_pointed = true') > els, 'the flag is set where the pointer is given');
    // doors_nudge: once its tier-4 plain answer has been given (second ask), the pointer is not offered after it
    const nudge = knot(H, 'doors_nudge').join('\n');
    const t4 = nudge.slice(nudge.indexOf('- tier == 4:'), nudge.indexOf('- else:'));
    assert.ok(/\{doors_asks > 1 and not in_conference_room:\s*\n\s*~ keypad_hint_pointed = true\s*\n\s*\}/.test(t4), 'tier 4 sets keypad_hint_pointed on the plain answer');
});

test('HaX: Bed 2 ladder and the ghost_clinical_cut arms (S59, S29)', () => {
    assert.equal(count(FILES.H, '{ghost_clinical_cut:'), 2, 'crisis_nudge x2');
    assert.ok(knot(FILES.H, 'general_advice').some(l => l.trim() === '- ghost_clinical_cut:'), 'general_advice has its own arm');
    const nudge = knot(FILES.H, 'crisis_nudge');
    assert.equal(nudge.filter(l => l.trim() === '{ghost_clinical_cut:').length, 2);
    assert.ok(nudge.some(l => /crisis_nudge_level == 2:/.test(l)));
    // every cut-arm is a multi-line block with an else; MI3 adds a fourth for Sister Doyle knocked out
    assert.equal(nudge.filter(l => l.trim() === '- else:').length, 4);
});

test('Hodan and Bernie: the insider_identified gates (S62, S75, S79)', () => {
    assert.ok(FILES.HW.includes('VAR insider_identified = false'));
    assert.ok(FILES.HW.includes('&& not insider_identified} [Seen anyone on a phone tonight?]'));
    assert.ok(FILES.BN.includes('VAR reeves_told_all = false'));
    const re = knot(FILES.BN, 'reeves_confirmed').map(l => l.trim()).filter(Boolean);
    assert.equal(re[0], '~ reeves_told_all = true');
    for (const s of ['Which phones can reach control?]', "who doesn't belong?]", 'How long has he been around?]']) {
        const lines = FILES.BN.split('\n').filter(l => l.includes(s));
        assert.ok(lines.length >= 1, s);
        for (const l of lines) assert.ok(l.includes('not insider_identified'), `Bernie gate: ${l}`);
    }
});

test('Gary: gary_news tunnel and greeting structure (6B)', () => {
    const G = FILES.GW;
    // PX part B M7: gary_said_port17 became a scenario global (the cabinet-pull mapping sets it), so it must sync
    assert.ok('gary_said_port17' in GLOBALS);
    for (const v of ['ghost_clinical_cut', 'ransom_decision_made', 'paid_ransom', 'ghost_keys_used', 'flag_ssh_submitted', 'flag_proftpd_submitted', 'gary_said_port17', 'gary_said_decision', 'gary_leaving']) {
        assert.ok(G.includes(`VAR ${v} = false`), v);
    }
    const news = knot(G, 'gary_news');
    assert.equal(news[0].trim(), '{gary_leaving:');
    assert.equal(news[1].trim(), '~ gary_leaving = false');
    assert.equal(count(G, '-> gary_news ->'), 4);
    for (const k of ['hub', 'defensive_hub', 'the_ask', 'gary_waiting']) assert.ok(knot(G, k).some(l => l.trim() === '-> gary_news ->'), `${k} calls gary_news`);
    // the four greetings play only from gary_news, never from returning
    const ret = knot(G, 'returning').join('\n');
    for (const [row, f, s] of HAS.filter(h => /^6B greeting/.test(h[0]))) assert.ok(!ret.includes(s.replace(/^Gary Whitlock: /, '')), row);
    assert.equal(count(G, 'not flag_proftpd_submitted} [Walk me through the vulnerability.]'), 2);
    assert.ok(G.includes("not flag_ssh_submitted} [What's the admin login"));
});

test('Gary: ~ gary_leaving = true at all seven exits, each followed by #exit_conversation', () => {
    const lines = FILES.GW.split('\n');
    const idx = lines.map((l, i) => (l.trim() === '~ gary_leaving = true' ? i : -1)).filter(i => i >= 0);
    assert.equal(idx.length, 7);
    for (const i of idx) assert.equal(lines[i + 1].trim(), '#exit_conversation', `line ${i + 1}`);
    // the guard sits in the seven named exits only: the two exits that end in DONE do not set it
    const exits = lines.map((l, i) => (l.trim().endsWith('#exit_conversation') ? i : -1)).filter(i => i >= 0);
    const bare = exits.filter(i => lines[i - 1].trim() !== '~ gary_leaving = true');
    assert.equal(bare.length, 2);
    for (const i of bare) assert.ok(lines.slice(i + 1, i + 4).some(l => /DONE$/.test(l.trim())), `bare exit at ${i + 1} ends the story`);
    // and the seven sit under the named exits
    const owners = idx.map(i => { let j = i; while (j >= 0 && !/^(===|\s*[+*] )/.test(lines[j])) j--; return lines[j].trim(); });
    const want = [['Nothing yet. I\'ll come back.', 1], ['[I should get on.]', 2], ['Still nothing. I\'ll come back.', 1], ['[Fine.]', 1], ["You'll know. I'll make sure of it.", 1], ['=== lanyard_refused_out ===', 1]];
    for (const [w, n] of want) assert.equal(owners.filter(o => o.includes(w)).length, n, w);
});

test('Gary and Hodan: every VAR is a scenario global or a known local', () => {
    const LOCAL = {
        GW: ['gave_lanyard', 'lanyard_refused', 'topic_warnings', 'topic_vulnerability', 'topic_family', 'topic_passwords', 'login_explained', 'showed_him_the_email', 'met_gary', 'gary_protected_locally', 'gary_waiting_primed', 'hub_quiet', 'radio_burn_heard', 'cost_checked', 'cost_failed', 'gary_said_decision', 'gary_leaving', 'gary_box_said', 'gary_cabinet_followup_done', 'gary_accused', 'gary_accuse_soft_heard', 'cabinet_offer_heard'],
        HW: ['hub_quiet', 'met_player', 'hodan_quiet_seeker'],
    };
    for (const f of ['GW', 'HW']) {
        const vars = [...FILES[f].matchAll(/^VAR (\w+)/gm)].map(m => m[1]);
        assert.ok(vars.length > 5, f);
        for (const v of vars) {
            if (LOCAL[f].includes(v)) assert.ok(!(v in GLOBALS), `${f} ${v} is ink-local, so a scenario global of that name would seed it`);
            else assert.ok(v in GLOBALS, `${f}: VAR ${v} has no scenario global, so it would never sync`);
        }
    }
    // the VARs this slice added to the four files
    // PX part B M7: gary_said_port17 became a scenario global (the cabinet-pull mapping sets it), so it must sync
    assert.ok('gary_said_port17' in GLOBALS);
    for (const v of ['ghost_clinical_cut', 'ransom_decision_made', 'paid_ransom', 'ghost_keys_used', 'flag_ssh_submitted', 'flag_proftpd_submitted', 'insider_identified']) assert.ok(v in GLOBALS, v);
    assert.ok('ghost_clinical_cut' in GLOBALS && FILES.H.includes('VAR ghost_clinical_cut = false'));
    // HaX's two new tier flags are ink-local, saved with the phone state
    for (const v of ['pin_hint_narrowed', 'keypad_hint_pointed', 'reeves_told_all']) assert.ok(!(v in GLOBALS), v);
});
