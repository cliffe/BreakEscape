// scripts/validate_phone_calls.rb check_phone_calls (docs/achitechture/PHONE_CALLS_PLAN.md 4.3):
// the `ring` and `call` forms, #place_call, voicemail knots, call-set warnings, the voiced-line
// checks and the "call me" warning. One clean case and one failing fixture per rule. Each test writes
// a scratch scenario folder, compiles its ink with bin/inklecate, and calls the check in-process.
// Run with: node --test test/js/validator-phone-calls.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = spawnSync('ruby', ['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const inklecate = join(root, 'bin/inklecate');
const env = { ...process.env, LANG: 'C.UTF-8' };

if (ruby.status !== 0 && process.env.CI) {
    test('ruby is available (required under CI)', () => {
        assert.fail('ruby not found: the validator tests cannot run, and CI must not skip them');
    });
}

const tmpDirs = [];
test.after(() => { for (const d of tmpDirs) rmSync(d, { recursive: true, force: true }); });

const compiled = new Map(); // ink text -> compiled JSON

// Write ink sources (name -> text) under a scratch base dir and compile each.
function buildInk(inks) {
    const base = mkdtempSync(join(tmpdir(), 'pc-'));
    tmpDirs.push(base);
    const dir = join(base, 'scenarios/t/ink');
    mkdirSync(dir, { recursive: true });
    for (const [name, text] of Object.entries(inks)) {
        writeFileSync(join(dir, `${name}.ink`), text);
        // The compile is deterministic and the ink is standalone: compile each distinct text once, reuse the JSON.
        // (a text that INCLUDEs another file also depends on the other texts, so its key is the whole set)
        const key = /INCLUDE/.test(text) ? `${name}\0${JSON.stringify(inks)}` : text;
        if (!compiled.has(key)) {
            const r = spawnSync(inklecate, ['-o', join(dir, `${name}.json`), join(dir, `${name}.ink`)], { encoding: 'utf8' });
            assert.equal(r.status, 0, `ink ${name} failed to compile:\n${r.stdout}\n${r.stderr}`);
            assert.ok(!/ERROR/.test(r.stdout + r.stderr), `ink ${name}:\n${r.stdout}${r.stderr}`);
            compiled.set(key, readFileSync(join(dir, `${name}.json`), 'utf8'));
        } else {
            writeFileSync(join(dir, `${name}.json`), compiled.get(key));
        }
    }
    return base;
}

function run(scenario, base) {
    // server_owned_globals is loaded as validate_scenario.rb loads it, for the shownName.until rule
    const script = `require ${JSON.stringify(join(root, 'scripts/server_owned_globals.rb'))}
      require ${JSON.stringify(join(root, 'scripts/validate_phone_calls.rb'))}
      puts JSON.generate(check_phone_calls(JSON.parse(STDIN.read), ${JSON.stringify(base)}))`;
    const r = spawnSync('ruby', ['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

const errors = list => list.filter(s => s.startsWith('❌'));
const warnings = list => list.filter(s => s.startsWith('⚠️'));
// the shared ink declares the call VARs; cases about other rules drop that warning
const noVar = list => list.filter(s => !s.includes(': VAR call_'));
const has = (list, frag) => list.some(s => s.includes(frag));
const assertHas = (list, frag) => assert.ok(has(list, frag), `expected "${frag}" in:\n${list.join('\n') || '(none)'}`);
const assertNone = (list, frag) => assert.ok(!has(list, frag), `did not expect "${frag}" in:\n${list.join('\n')}`);

const VOICE = { name: 'Aoede', style: 'calm', language: 'en-GB' };

const INK = `VAR call_answer_seconds = 0
VAR call_is_callback = false

=== start ===
Text me when you need me.
+ [Anything new?]
    Not yet.
    -> start

=== ring_call ===
// lint: call-knot
{
- call_is_callback: Thanks for ringing back.
- call_answer_seconds > 10: There you are.
- else: Good, you are there.
}
That is all.
#exit_conversation
-> DONE

=== support_call ===
// lint: call-knot
Support here.
+ [Thanks.]
    Anytime.
    #exit_conversation
    -> DONE

=== vm ===
// lint: call-knot
voice: Leave a message.
-> DONE
`;

// A scenario with one phone contact "hax"; `npc` overrides, `extra` adds top-level keys.
function scenario(npc = {}, extra = {}) {
    return {
        startRoom: 'office',
        startItemsInInventory: [{ type: 'phone', phoneId: 'player_phone', npcIds: ['hax'] }],
        rooms: {
            office: {
                type: 'room_office',
                npcs: [{
                    id: 'hax', displayName: 'HaX', npcType: 'phone', phoneId: 'player_phone', voice: VOICE,
                    storyPath: 'scenarios/t/ink/hax.json', currentKnot: 'start', eventMappings: [], ...npc
                }]
            }
        },
        ...extra
    };
}
const ringMap = (over = {}) => ({ eventPattern: 'go', conversationMode: 'phone-chat', targetKnot: 'ring_call', ring: true, ...over });

function check(npc, inks = { hax: INK }, extra = {}) {
    return run(scenario(npc, extra), buildInk(inks));
}

test('clean: ring true, ring object, call entry and a list all pass with no output', { skip }, () => {
    assert.deepEqual(check({ eventMappings: [ringMap()] }), []);
    assert.deepEqual(check({ eventMappings: [ringMap({ ring: { onMissed: 'voicemail', voicemailKnot: 'vm', withheld: true, untilAnswered: true } })] }), []);
    assert.deepEqual(check({ call: { knot: 'support_call', when: 'globalVars.ally && !globalVars.ko', unavailable: 'hidden' } }, { hax: INK }, { globalVariables: { ally: false, ko: false } }), []);
    assert.deepEqual(check({ call: [{ knot: 'support_call', button: false }, { knot: 'ring_call' }] }), []);
    assert.deepEqual(check({ timedConversation: { delay: 1000, targetKnot: 'ring_call', ring: true } }), []);
});

test('error: ring on a non-phone-chat mapping, a video call, a non-phone NPC', { skip }, () => {
    assertHas(errors(check({ eventMappings: [ringMap({ conversationMode: 'person-chat' })] })), 'ring needs conversationMode "phone-chat"');
    assertHas(errors(check({ eventMappings: [ringMap({ conversationMode: 'video-call' })] })), 'not allowed on a video call');
    assertHas(errors(check({ timedConversation: { delay: 0, targetKnot: 'ring_call', videoCall: true, ring: true } })), 'not allowed on a video call');
    assertHas(errors(check({ npcType: 'person', eventMappings: [ringMap()] })), 'non-phone NPC');
    assert.deepEqual(errors(check({ eventMappings: [ringMap({ ring: false })] })), []);
});

test('error: a call entry knot or voicemailKnot that is not in the ink', { skip }, () => {
    assertHas(errors(check({ call: { knot: 'nowhere' } })), 'call.knot "nowhere" is not a knot');
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { onMissed: 'voicemail', voicemailKnot: 'nowhere' } })] })), 'voicemailKnot "nowhere" is not a knot');
    assertHas(errors(check({ eventMappings: [ringMap({ targetKnot: 'nowhere' })] })), 'targetKnot "nowhere" is not a knot');
});

test('error: call knot, ring targetKnot or timed ring on the home knot, unless the contact is voiced', { skip }, () => {
    assertHas(errors(check({ call: { knot: 'start' } })), 'is the contact\'s home knot');
    assertHas(errors(check({ eventMappings: [ringMap({ targetKnot: 'start' })] })), 'is the contact\'s home knot');
    assertHas(errors(check({ timedConversation: { delay: 0, targetKnot: 'start', ring: true } })), 'is the contact\'s home knot');
    assertHas(errors(check({ currentKnot: 'support_call', call: { knot: 'support_call' } })), 'is the contact\'s home knot');
    assert.deepEqual(errors(check({ voiced: true, call: { knot: 'start' } })), []);
});

test('error: ring option values (onMissed, voicemail, withheld, untilAnswered, shape)', { skip }, () => {
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { onMissed: 'voicemail' } })] })), 'needs ring.voicemailKnot');
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { onMissed: 'sms' } })] })), 'onMissed must be');
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { withheld: true } })] })), 'withheld call cannot be rung back');
    assert.deepEqual(errors(check({ eventMappings: [ringMap({ disableClose: true, ring: { withheld: true } })] })), []);
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { withheld: 'yes' } })] })), 'withheld must be true or false');
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { untilAnswered: 'yes' } })] })), 'untilAnswered must be true or false');
    assertHas(errors(check({ eventMappings: [ringMap({ ring: 'yes' })] })), 'ring must be true or an object');
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { voicemailKnot: 3 } })] })), 'voicemailKnot must be a non-empty string');
    assertHas(warnings(check({ eventMappings: [ringMap({ ring: { loud: true } })] })), 'unknown field "loud"');
});

test('error: call entry values (shape, unavailable, button, when)', { skip }, () => {
    assertHas(errors(check({ call: 'support_call' })), 'call must be an object or a list of objects');
    assertHas(errors(check({ call: [{ knot: 'support_call' }, 7] })), 'call[1] must be an object');
    assertHas(errors(check({ call: {} })), 'call.knot is required');
    assertHas(errors(check({ call: { knot: 'support_call', unavailable: 'later' } })), 'unavailable must be');
    assertHas(errors(check({ call: { knot: 'support_call', button: 'no' } })), 'button must be true or false');
    assertHas(errors(check({ call: { knot: 'support_call', when: 4 } })), 'when must be a condition string');
    assertHas(warnings(check({ call: { knot: 'support_call', label: 'x' } })), 'unknown field "label"');
    assertHas(errors(check({ npcType: 'person', call: { knot: 'support_call' } })), 'only for phone NPCs');
});

test('error: call.when that uses value, name or data.', { skip }, () => {
    for (const [when, term] of [['value === true', '`value`'], ['name === "x"', '`name`'], ['data.room === "a"', '`data.`']]) {
        assertHas(errors(check({ call: { knot: 'support_call', when } })), term);
    }
    // a global that merely contains the word, and a quoted string, are fine
    const declared = { globalVariables: { value_seen: false, name_ok: false, who: '' } };
    assert.deepEqual(errors(check({ call: { knot: 'support_call', when: 'globalVars.value_seen && globalVars.name_ok' } }, { hax: INK }, declared)), []);
    assert.deepEqual(errors(check({ call: { knot: 'support_call', when: 'globalVars.who === "name"' } }, { hax: INK }, declared)), []);
});

test('error: call.when containing || says to write two entries', { skip }, () => {
    const declared = { globalVariables: { a: false, b: false } };
    assertHas(errors(check({ call: { knot: 'support_call', when: 'globalVars.a || globalVars.b' } }, { hax: INK }, declared)), 'Write two entries with the same knot');
    assert.deepEqual(errors(check({ call: { knot: 'support_call', when: 'globalVars.a && globalVars.b' } }, { hax: INK }, declared)), []);
});

test('warn: untilAnswered on a forced call, and a call knot that never reads call_answer_seconds', { skip }, () => {
    assertHas(warnings(check({ eventMappings: [ringMap({ disableClose: true, ring: { untilAnswered: true } })] })), 'has no effect on a forced call');
    const quiet = INK.replace(/\{\n- call_is_callback[\s\S]*?\n\}\n/, 'Good.\n');
    const w = warnings(check({ eventMappings: [ringMap({ ring: { untilAnswered: true } })] }, { hax: quiet }));
    assertHas(w, 'never reads call_answer_seconds');
    assertNone(warnings(check({ eventMappings: [ringMap({ ring: true })] }, { hax: quiet })), 'never reads');
    assertNone(warnings(check({ eventMappings: [ringMap({ ring: { untilAnswered: true } })] })), 'never reads');
});

test('#place_call: a good hub choice passes; wrong knot, no target, a choice line and a missing -> DONE fail', { skip }, () => {
    const hub = (tagLine, after = '    -> DONE') => `${INK.replace('+ [Anything new?]', `+ [Ring them.]\n    ${tagLine}\n${after}\n+ [Anything new?]`)}`;
    const good = hub('#place_call:support_call');
    assert.deepEqual(check({ call: { knot: 'support_call' } }, { hax: good }), []);
    // a bare #place_call dials a pending callback: needs a ring with callback, or a call entry
    assert.deepEqual(check({ eventMappings: [ringMap()] }, { hax: hub('#place_call') }), []);
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { onMissed: 'voicemail', voicemailKnot: 'vm' } })] }, { hax: hub('#place_call') })), 'no call entry and no ring with onMissed "callback"');
    assertHas(errors(check({ call: { knot: 'support_call' } }, { hax: hub('#place_call:ring_call') })), '#place_call:ring_call is not one of the contact\'s call entries');
    assertHas(errors(check({}, { hax: hub('#place_call') })), 'no call entry and no ring');
    const choiceTag = INK.replace('+ [Anything new?]', '+ [Ring them.] #place_call:support_call\n    -> DONE\n+ [Anything new?]');
    assertHas(errors(check({ call: { knot: 'support_call' } }, { hax: choiceTag })), 'on a choice line is never run');
    const noDone = hub('#place_call:support_call', '    -> start');
    assertHas(warnings(check({ call: { knot: 'support_call' } }, { hax: noDone })), 'is not -> DONE');
});

test('VAR types: an error for the wrong default, a warning when nothing can set the VAR', { skip }, () => {
    const badInt = INK.replace('VAR call_answer_seconds = 0', 'VAR call_answer_seconds = 1.5');
    assertHas(errors(check({ eventMappings: [ringMap()] }, { hax: badInt })), 'call_answer_seconds must default to an integer');
    const badBool = INK.replace('VAR call_is_callback = false', 'VAR call_is_callback = 0');
    assertHas(errors(check({ eventMappings: [ringMap()] }, { hax: badBool })), 'call_is_callback must default to true or false');
    const w = warnings(check({}, { hax: INK }));
    assertHas(w, 'VAR call_answer_seconds is declared');
    assertHas(w, 'VAR call_is_callback is declared');
    assert.deepEqual(warnings(check({ eventMappings: [ringMap()] })), []);
    // an old-style voiced contact takes calls already, so the declaration is not flagged
    assert.deepEqual(warnings(check({ voiced: true })), []);
});

test('warn: a call start knot reachable from the home knot, a shared knot, a divert home', { skip }, () => {
    const reachStart = INK.replace('    Not yet.\n    -> start', '    Not yet.\n    -> support_call');
    assertHas(warnings(check({ call: { knot: 'support_call' } }, { hax: reachStart })), 'is reachable from the home knot');
    assert.deepEqual(warnings(check({ voiced: true, call: { knot: 'support_call' } }, { hax: reachStart })), []);
    const shared = INK.replace('Support here.', 'Support here.\n-> shared')
        .replace('    Not yet.\n    -> start', '    Not yet.\n    -> shared') + '\n=== shared ===\nShared line.\n-> DONE\n';
    assertHas(warnings(check({ call: { knot: 'support_call' } }, { hax: shared })), 'knot "shared" is in the call and also reachable');
    const home = INK.replace('    Anytime.\n    #exit_conversation\n    -> DONE', '    Anytime.\n    -> start');
    assertHas(warnings(check({ call: { knot: 'support_call' } }, { hax: home })), 'diverts to the home knot');
    assert.deepEqual(warnings(check({ call: { knot: 'support_call' } })), []);
});

test('warn: a call knot that reaches the home knot without #exit_conversation first (chat-close cluster)', { skip }, () => {
    const call = { call: { knot: 'support_call' } };
    // a second choice that goes home while the first exits: the home route is the one that warns
    const oneWay = INK.replace('    Anytime.\n    #exit_conversation\n    -> DONE',
        '    Anytime.\n    #exit_conversation\n    -> DONE\n+ [Actually, one more thing.]\n    Go on.\n    -> start');
    assertHas(warnings(check(call, { hax: oneWay })), 'diverts to the home knot');
    // the exit tag comes first on the same path: the call is closed before the divert, so no warning
    const exitFirst = INK.replace('    Anytime.\n    #exit_conversation\n    -> DONE', '    Anytime.\n    #exit_conversation\n    -> start');
    assertNone(warnings(check(call, { hax: exitFirst })), 'diverts to the home knot');
    // no exit anywhere on the path: the divert home still warns
    const noExit = INK.replace('    Anytime.\n    #exit_conversation\n    -> DONE', '    Anytime.\n    -> start');
    assertHas(warnings(check(call, { hax: noExit })), 'diverts to the home knot');
});

test('warn: no voice, callId with a call entry, a call contact the phone never lists', { skip }, () => {
    assertHas(warnings(check({ voice: undefined, call: { knot: 'support_call' } })), 'no voice');
    assertNone(warnings(check({ call: { knot: 'support_call' } })), 'no voice');
    assertHas(warnings(check({ callId: 'x', call: { knot: 'support_call' } })), 'has callId and a call entry');
    const unlisted = { startItemsInInventory: [{ type: 'phone', phoneId: 'player_phone', npcIds: ['other'] }] };
    assertHas(warnings(check({ call: { knot: 'support_call' } }, { hax: INK }, unlisted)), 'never appears');
    // history from timedMessages, a sendTimedMessage or a ring means the thread exists
    assertNone(warnings(check({ call: { knot: 'support_call' }, timedMessages: [{ delay: 1, message: 'hi' }] }, { hax: INK }, unlisted)), 'never appears');
    assertNone(warnings(check({ call: { knot: 'support_call' }, eventMappings: [{ eventPattern: 'x', sendTimedMessage: { message: 'hi', delay: 1 } }] }, { hax: INK }, unlisted)), 'never appears');
    assertNone(warnings(check({ call: { knot: 'support_call' }, eventMappings: [ringMap()] }, { hax: INK }, unlisted)), 'never appears');
});

test('voiced-line checks on the call set and voicemail knots: printed variables, stage directions', { skip }, () => {
    const printed = INK.replace('Support here.', 'Support here, {player_name}.');
    assertHas(warnings(check({ call: { knot: 'support_call' } }, { hax: printed.replace('VAR call_is', 'VAR player_name = "x"\nVAR call_is') })), 'prints {player_name}');
    const stage = INK.replace('Support here.', 'Support here. *sighs*');
    assertHas(warnings(check({ call: { knot: 'support_call' } }, { hax: stage })), 'inline stage direction');
    const paren = INK.replace('Support here.', 'Support here. (pauses)');
    assertHas(warnings(check({ call: { knot: 'support_call' } }, { hax: paren })), 'inline stage direction');
    const vm = INK.replace('voice: Leave a message.', 'voice: Message {call_answer_seconds} left. *sighs*');
    const w = warnings(check({ eventMappings: [ringMap({ ring: { onMissed: 'voicemail', voicemailKnot: 'vm' } })] }, { hax: vm }));
    assertHas(w, 'prints {call_answer_seconds}');
    assertHas(w, 'inline stage direction');
    // conditionals, one-word emphasis, a parenthetical aside and narration are fine
    const fine = INK.replace('Support here.', 'Support here, and I *mean* it (and I will bring you in).\nNarrator: *sighs* {call_is_callback: He waits.}');
    assert.deepEqual(warnings(check({ call: { knot: 'support_call' } }, { hax: fine })), []);
    // the text knot is not checked
    const textKnot = INK.replace('Text me when you need me.', 'Text me *sighs* {call_answer_seconds}.');
    assert.deepEqual(warnings(check({ call: { knot: 'support_call' } }, { hax: textKnot })), []);
});

test('warn: "call me" / "ring me" in a timed text, a bark, a message or a text knot of a contact who cannot be called', { skip }, () => {
    const txt = 'Call me when you are done.';
    assertHas(warnings(check({ timedMessages: [{ delay: 1, message: txt }] })), 'timedMessages[0]');
    assertHas(warnings(check({ eventMappings: [{ eventPattern: 'x', sendTimedMessage: { message: 'Then RING ME.', delay: 1 } }] })), 'sendTimedMessage');
    assertHas(warnings(check({ eventMappings: [{ eventPattern: 'x', bark: { message: txt } }] })), 'bark');
    assertHas(warnings(check({ eventMappings: [{ eventPattern: 'x', bark: txt }] })), 'bark');
    const inkLine = INK.replace('Not yet.', 'Ring me when it matters.');
    assertHas(warnings(check({}, { hax: inkLine })), 'hax.ink:7');
    // one warning for the same text on several mappings, with a count; an in-person NPC is not checked
    const dup = check({ eventMappings: [1, 2, 3].map(n => ({ eventPattern: `e${n}`, sendTimedMessage: { message: txt, delay: 1 } })) });
    assert.equal(warnings(dup).filter(w => w.includes('says "Call me')).length, 1);
    assertHas(dup, 'and 2 more with the same text');
    assert.deepEqual(noVar(warnings(check({ npcType: 'person', timedMessages: [{ delay: 1, message: txt }] }, { hax: inkLine }))), []);
    // "Bring me in", player choices and comments do not match
    const quiet = INK.replace('Not yet.', 'Bring me a coffee.\n    // call me later\n') + '\n=== extra ===\n+ [Call me back.]\n    Fine.\n    -> DONE\n';
    assertNone(warnings(check({ timedMessages: [{ delay: 1, message: 'Bring me in.' }] }, { hax: quiet })), "can't call");
    assert.deepEqual(noVar(warnings(check({}, { hax: quiet }))), []);
    // a call entry, a ring or an old-style voiced form makes the same text fine
    assert.deepEqual(warnings(check({ call: { knot: 'support_call' }, timedMessages: [{ delay: 1, message: txt }] }, { hax: inkLine })), []);
    assert.deepEqual(warnings(check({ eventMappings: [ringMap()], timedMessages: [{ delay: 1, message: txt }] }, { hax: inkLine })), []);
    assert.deepEqual(warnings(check({ voiced: true, timedMessages: [{ delay: 1, message: txt }] }, { hax: inkLine })), []);
});

test('a contact with no phone-call features, and a non-object scenario, produce nothing', { skip }, () => {
    assert.deepEqual(noVar(check({})), []);
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_phone_calls.rb'))}
      puts JSON.generate(check_phone_calls([], '/tmp'))`;
    assert.equal(spawnSync('ruby', ['-e', script], { encoding: 'utf8' }).stdout.trim(), '[]');
});

test('the CLI: test_phone_calls is clean, lab_social_engineering has no phone-call output, ring and call are known fields', { skip, timeout: 120000 }, () => {
    for (const name of ['test_phone_calls', 'lab_social_engineering']) {
        const r = spawnSync('ruby', [join(root, 'scripts/validate_scenario.rb'), join(root, `scenarios/${name}/scenario.json.erb`), '--no-graph', '--no-lint'],
            { encoding: 'utf8', env, cwd: root });
        assert.equal(r.status, 0, r.stdout + r.stderr);
        // the MI2 replay warning is standing advice, and test_phone_calls has several ring knots on purpose
        const phoneLines = r.stdout.split('\n').filter(l => /phone calls:/.test(l) && !/a hung-up call leaves a Call back/.test(l));
        assert.deepEqual(phoneLines, [], `${name}:\n${phoneLines.join('\n')}`);
        assert.ok(!/unknown field\(s\)[\s\S]{0,400}\b(ring|call)\b'/.test(r.stdout.split('Checking ink')[0]), `${name}: ring/call flagged as unknown`);
        assert.ok(!/VAR call_(?:answer_seconds|is_callback) is read but never set/.test(r.stdout), `${name}: engine VAR flagged`);
    }
});

// ---- A7a review round 1 fixes ----

test('M1: a ring with no targetKnot is an error unless the contact is voiced', { skip }, () => {
    const noTarget = { eventPattern: 'go', conversationMode: 'phone-chat', ring: true };
    assertHas(errors(check({ eventMappings: [noTarget] })), 'ring needs a targetKnot');
    assertHas(errors(check({ eventMappings: [{ ...noTarget, ring: { onMissed: 'callback' } }] })), 'ring needs a targetKnot');
    assertHas(errors(check({ timedConversation: { delay: 0, ring: true } })), 'ring needs a targetKnot');
    assertNone(errors(check({ eventMappings: [ringMap()] })), 'ring needs a targetKnot');
    assertNone(errors(check({ eventMappings: [{ ...noTarget, knot: 'ring_call' }] })), 'ring needs a targetKnot');
    assertNone(errors(check({ voiced: true, eventMappings: [noTarget] })), 'ring needs a targetKnot');
});

test('M3: an ink function used by the thread and the call is not a shared knot', { skip }, () => {
    const withFn = INK.replace('    Not yet.\n    -> start', '    Not yet. {both()}\n    -> start')
        .replace('Support here.', 'Support here. {both()}') + '\n=== function both() ===\n~ return 1\n';
    assertNone(warnings(check({ call: { knot: 'support_call' } }, { hax: withFn })), 'knot "both"');
    // a real shared knot still warns
    const shared = INK.replace('Support here.', 'Support here.\n-> shared')
        .replace('    Not yet.\n    -> start', '    Not yet.\n    -> shared') + '\n=== shared ===\nShared line.\n-> DONE\n';
    assertHas(warnings(check({ call: { knot: 'support_call' } }, { hax: shared })), 'knot "shared"');
});

test('m2: the call-me exemption is for a contact-level voiced contact only', { skip }, () => {
    const inkLine = INK.replace('Not yet.', 'Ring me when it matters.');
    assert.deepEqual(warnings(check({ voiced: true }, { hax: inkLine })), []);
    const mapped = { eventPattern: 'x', conversationMode: 'phone-chat', voiced: true, targetKnot: 'ring_call' };
    assertHas(warnings(check({ eventMappings: [mapped] }, { hax: inkLine })), 'hax.ink:7');
    assertHas(warnings(check({ timedConversation: { delay: 1, targetKnot: 'ring_call', voiced: true } }, { hax: inkLine })), 'hax.ink:7');
});

test('m3: a phoneId that names no phone item is skipped, not warned', { skip }, () => {
    assertNone(warnings(check({ phoneId: 'no_such_phone', call: { knot: 'support_call' } })), 'never appears');
});

test('m6: a plain phone-chat mapping gives the thread history', { skip }, () => {
    const unlisted = { startItemsInInventory: [{ type: 'phone', phoneId: 'player_phone', npcIds: ['other'] }] };
    assertNone(warnings(check({ call: { knot: 'support_call' }, eventMappings: [{ eventPattern: 'x', conversationMode: 'phone-chat', targetKnot: 'start' }] }, { hax: INK }, unlisted)), 'never appears');
});

test('nit: ring.onMissed "voicemail" on a forced call warns', { skip }, () => {
    const w = warnings(check({ eventMappings: [ringMap({ disableClose: true, ring: { onMissed: 'voicemail', voicemailKnot: 'vm' } })] }));
    assertHas(w, 'cannot be missed');
    assertNone(warnings(check({ eventMappings: [ringMap({ ring: { onMissed: 'voicemail', voicemailKnot: 'vm' } })] })), 'cannot be missed');
});

test('m5: the CLI lint finds no call-in-text-thread on test_phone_calls or lab_social_engineering', { skip, timeout: 120000 }, () => {
    for (const name of ['test_phone_calls', 'lab_social_engineering']) {
        const r = spawnSync('node', [join(root, 'scripts/ink_runtime_check/dialoguelint.mjs'), join(root, `scenarios/${name}`), '--json'], { encoding: 'utf8', env, cwd: root });
        assert.equal(r.status, 0, r.stderr);
        const out = JSON.parse(r.stdout);
        const hits = out.files.flatMap(f => f.findings.filter(x => x.rule === 'call-in-text-thread').map(x => `${f.file}:${x.line}`));
        assert.deepEqual(hits, [], name);
    }
});

// ---- A7a review round 2 fixes ----

test('N1: call promises without "me" warn for a contact who cannot be called; noun uses and the contact\'s own ring do not', { skip }, () => {
    const withLine = line => ({ hax: INK.replace('Not yet.', line) });
    for (const line of ['Call anytime.', 'Call if you get stuck.', 'Phone me when you\'ve decided.', 'Ring whenever you like.', 'Call when you\'ve got something.', 'Call it in when you have something.', 'Call back when you\'re sure.', 'Ring back once it is done.']) {
        assertHas(warnings(check({}, withLine(line))), 'hax.ink:7');
        assertHas(warnings(check({ timedMessages: [{ delay: 1, message: line }] })), 'timedMessages[0]');
    }
    for (const line of ['I\'ll ring when you\'re at the isolator.', 'I\'ll call if I need you.', 'Waiting on your call.', 'The call if it comes will be short.', 'Calling it a night.', 'I\'ll call back when I know.', 'I\'ll call you back.', 'She called back an hour ago.', 'Nightshade rings back later.']) {
        assert.deepEqual(noVar(warnings(check({}, withLine(line)))), [], line);
        assert.deepEqual(warnings(check({ timedMessages: [{ delay: 1, message: line }] })).filter(w => w.includes('timedMessages')), [], line);
    }
    // R3 m1: someone else's call back, and nouns with an adjective, are not a request to the player
    for (const line of ['Tell him to call back.', 'Did she call back?', 'If they call back, stall.', 'Ask Dev to ring back once he has it.', 'We will call back.', 'It is a judgement call if ever there was one.', 'That was a conference call if you like.']) {
        assert.deepEqual(noVar(warnings(check({}, withLine(line)))), [], line);
    }
    // ... but the bare ask still warns
    assertHas(warnings(check({}, withLine('Call back when you\'re sure.'))), 'hax.ink:7');
    // R3 nit 1: "phone me" alone is a request
    assertHas(warnings(check({}, withLine('Phone me.'))), 'hax.ink:7');
    assertHas(warnings(check({}, withLine('Phone me tonight.'))), 'hax.ink:7');
    // a choice's own text (in the brackets) is the player's
    assert.deepEqual(noVar(warnings(check({}, withLine('+ [I\'ll call if I need you.]\n        Fine.')))), []);
    // a contact with a call entry may say it
    assert.deepEqual(warnings(check({ call: { knot: 'support_call' } }, withLine('Call anytime.'))), []);
});

test('N2: globalVars.<name> in call.when that nothing declares or sets is an error', { skip }, () => {
    const bad = check({ call: { knot: 'support_call', when: '!globalVars.line_dead' } });
    assertHas(errors(bad), 'call.when reads globalVars.line_dead');
    // declared, set by setGlobal, set by an ink tag, carried over by importGlobals (the name is built, not matched by pattern)
    const ok = (extra, inks) => assertNone(errors(check({ call: { knot: 'support_call', when: '!globalVars.line_dead' } }, inks, extra)), 'line_dead');
    ok({ globalVariables: { line_dead: false } });
    ok({ startItemsInInventory: [{ type: 'phone', phoneId: 'player_phone', npcIds: ['hax'] }], timers: [{ id: 't', actions: [], setGlobal: { line_dead: true } }] });
    ok({}, { hax: INK.replace('That is all.', 'That is all.\n#set_global:line_dead:true') });
    const carry = (name, entry) => assertNone(errors(check({ call: { knot: 'support_call', when: `globalVars.${name}` } }, { hax: INK }, { importGlobals: [entry] })), name);
    carry('m05_line_dead', { from: 'm05_x', var: 'line_dead', default: false });
    carry('met_maya', { from: 'm01_first_contact', as: 'met_maya', default: false });
    carry('m06_completed', { from: 'm06_follow_the_money', completed: 'm06_completed' });
    // a name that merely looks like a carryover name, but is not imported, is still an error
    assertHas(errors(check({ call: { knot: 'support_call', when: 'globalVars.m05_never_imported' } })), 'm05_never_imported');
});

test('N2 (R3 m2): every setter the engine has declares a name', { skip }, () => {
    const ok = (extra, inks) => assertNone(errors(check({ call: { knot: 'support_call', when: '!globalVars.line_dead' } }, inks, extra)), 'line_dead');
    ok({ importedGlobals: { line_dead: false } });
    ok({ rooms: { r: { npcs: [{ id: 'x', setGlobalOnStart: 'line_dead' }] } } });
    ok({ rooms: { r: { npcs: [{ id: 'x', globalVarOnKO: 'line_dead' }] } } });
    ok({ timers: [{ id: 't', setGlobal: 'line_dead' }] });
    ok({ objectives: [{ tasks: [{ onComplete: { setGlobal: { line_dead: true } } }] }] });
    ok({ rooms: { r: { objects: [{ onRead: { setVariable: { line_dead: true } } }] } } });
    ok({ timers: [{ id: 't', actions: [{ type: 'set_global', key: 'line_dead', value: true }] }] });
    ok({}, { hax: INK.replace('That is all.', 'That is all.\n#set_variable:line_dead:true') });
    // setGlobalPrefix is a prefix, not a name
    assertHas(errors(check({ call: { knot: 'support_call', when: '!globalVars.line_dead' } }, { hax: INK }, { timers: [{ id: 't', setGlobalPrefix: 'line_dead' }] })), 'line_dead');
});

test('N2: the error says so when the name is an ink VAR; a mapping condition only warns', { skip }, () => {
    const ink = 'VAR line_dead = false\n' + INK;
    assertHas(errors(check({ call: { knot: 'support_call', when: '!globalVars.line_dead' } }, { hax: ink })), 'declare it in globalVariables so the ink VAR syncs to it');
    const cond = check({ eventMappings: [ringMap({ condition: '!globalVars.line_dead' })] });
    assertNone(errors(cond), 'line_dead');
    assertHas(warnings(cond), 'eventMappings[0].condition reads globalVars.line_dead');
    assertNone(warnings(check({ eventMappings: [ringMap({ condition: '!globalVars.line_dead' })] }, { hax: INK }, { globalVariables: { line_dead: false } })), 'line_dead');
});

test('m3: an ink function defined in an INCLUDE\'d file is not a shared knot', { skip }, () => {
    const hax = 'INCLUDE helpers.ink\n' + INK.replace('    Not yet.\n    -> start', '    Not yet. {both()}\n    -> start').replace('Support here.', 'Support here. {both()}');
    const inks = { helpers: '=== function both() ===\n~ return 1\n', hax };
    assertNone(warnings(check({ call: { knot: 'support_call' } }, inks)), 'knot "both"');
});

test('m4: an empty npcIds filters nothing, so it does not warn that the contact is unlisted', { skip }, () => {
    const empty = { startItemsInInventory: [{ type: 'phone', phoneId: 'player_phone', npcIds: [] }] };
    assertNone(warnings(check({ call: { knot: 'support_call' } }, { hax: INK }, empty)), 'never appears');
    // a non-empty list that omits the contact still warns
    const other = { startItemsInInventory: [{ type: 'phone', phoneId: 'player_phone', npcIds: ['other'] }] };
    assertHas(warnings(check({ call: { knot: 'support_call' } }, { hax: INK }, other)), 'never appears');
});

test('#place_call:<knot> errors when the contact has no call entry at all, with a ring, or with spaced tag forms', { skip }, () => {
    const hub = tag => INK.replace('    Not yet.\n    -> start', `    Not yet.\n    ${tag}\n    -> DONE`);
    assertHas(errors(check({}, { hax: hub('#place_call:support_call') })), 'is not one of the contact\'s call entries');
    assertHas(errors(check({ eventMappings: [ringMap()] }, { hax: hub('#place_call:support_call') })), 'is not one of the contact\'s call entries');
    assertHas(errors(check({ call: { knot: 'support_call' } }, { hax: hub('# place_call : ring_call') })), '#place_call:ring_call is not one of');
    assert.deepEqual(errors(check({ call: { knot: 'support_call' } }, { hax: hub('# place_call : support_call') })), []);
});

test('conversation_closed mapping on a calling contact warns unless onceOnly or a condition guards it', { skip }, () => {
    const closed = (over = {}) => ({ eventPattern: 'conversation_closed:hax', setGlobal: { seen: true }, ...over });
    const glob = { globalVariables: { seen: false } };
    const frag = 'again on each later thread visit';
    assertHas(warnings(check({ call: { knot: 'support_call' }, eventMappings: [closed()] }, { hax: INK }, glob)), frag);
    assertHas(warnings(check({ eventMappings: [ringMap(), closed({ eventPattern: 'conversation_closed:other' })] }, { hax: INK }, glob)), frag);
    assertHas(warnings(check({ timedConversation: { delay: 0, targetKnot: 'ring_call', ring: true }, eventMappings: [closed()] }, { hax: INK }, glob)), frag);
    assertNone(warnings(check({ call: { knot: 'support_call' }, eventMappings: [closed({ onceOnly: true })] }, { hax: INK }, glob)), frag);
    assertNone(warnings(check({ call: { knot: 'support_call' }, eventMappings: [closed({ condition: 'globalVars.seen !== true' })] }, { hax: INK }, glob)), frag);
    // a contact with no call or ring never gets the double emit
    assertNone(warnings(check({ eventMappings: [closed()] }, { hax: INK }, glob)), frag);
});

test('sweep item 7: ring.callbackWhen is validated like a call condition', { skip }, () => {
    const glob = { globalVariables: { live: false } };
    // clean: a globalVars condition with onMissed callback (the default)
    assert.deepEqual(check({ eventMappings: [ringMap({ ring: { callbackWhen: 'globalVars.live !== true' } })] }, { hax: INK }, glob), []);
    // error: an undeclared global
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { callbackWhen: 'globalVars.nope !== true' } })] })),
        'ring.callbackWhen reads globalVars.nope');
    // error: a non-event-mapping term
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { callbackWhen: 'data.x === true' } })] }, { hax: INK }, glob)),
        'ring.callbackWhen uses');
    // error: an || (the condition reads only && chains of globalVars. terms)
    const glob2cb = { globalVariables: { live: false, other: false } };
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { callbackWhen: 'globalVars.live !== true || globalVars.other !== true' } })] }, { hax: INK }, glob2cb)),
        'ring.callbackWhen contains `||`');
    // error: a non-globalVars term the engine would skip
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { callbackWhen: 'globalVars.live !== true && someFn()' } })] }, { hax: INK }, glob)),
        'non-globalVars. term');
    // clean: a negated global and a comparison to a globalVars value
    assert.deepEqual(errors(check({ eventMappings: [ringMap({ ring: { callbackWhen: '!globalVars.live && globalVars.other !== true' } })] }, { hax: INK }, glob2cb)), []);
    // error: a non-string
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { callbackWhen: 7 } })] })), 'ring.callbackWhen must be a non-empty condition string');
    // warn: callbackWhen with onMissed voicemail has no effect
    assertHas(warnings(check({ eventMappings: [ringMap({ ring: { onMissed: 'voicemail', voicemailKnot: 'vm', callbackWhen: 'globalVars.live !== true' } })] }, { hax: INK }, glob)),
        'callbackWhen has no effect');
    // callbackWhen is a known ring field (no "unknown field" warning)
    assertNone(warnings(check({ eventMappings: [ringMap({ ring: { callbackWhen: 'globalVars.live !== true' } })] }, { hax: INK }, glob)), 'unknown field "callbackWhen"');
});

test('M1 R4: ring.ringWhile is validated like a call condition', { skip }, () => {
    const glob = { globalVariables: { live: false } };
    // clean: a globalVars condition
    assert.deepEqual(check({ eventMappings: [ringMap({ ring: { ringWhile: 'globalVars.live !== true' } })] }, { hax: INK }, glob), []);
    // error: an undeclared global
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { ringWhile: 'globalVars.nope !== true' } })] })),
        'ring.ringWhile reads globalVars.nope');
    // error: a non-event-mapping term
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { ringWhile: 'data.x === true' } })] }, { hax: INK }, glob)),
        'ring.ringWhile uses');
    // error (m1): an || passes the old slicing but the engine never drops the ring on it
    const glob2rw = { globalVariables: { live: false, other: false } };
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { ringWhile: 'globalVars.live !== true || globalVars.other !== true' } })] }, { hax: INK }, glob2rw)),
        'ring.ringWhile contains `||`');
    // error (m1): a non-globalVars term the engine's globalOnly would skip
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { ringWhile: 'globalVars.live !== true && someFn()' } })] }, { hax: INK }, glob)),
        'non-globalVars. term');
    // clean: a negated global and a comparison to a globalVars value
    assert.deepEqual(errors(check({ eventMappings: [ringMap({ ring: { ringWhile: '!globalVars.live && globalVars.other !== true' } })] }, { hax: INK }, glob2rw)), []);
    // error: a non-string
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { ringWhile: 7 } })] })), 'ring.ringWhile must be a non-empty condition string');
    // warn: ringWhile on a forced call has no effect
    assertHas(warnings(check({ eventMappings: [ringMap({ ring: { ringWhile: 'globalVars.live !== true' }, disableClose: true })] }, { hax: INK }, glob)),
        'ring.ringWhile has no effect on a forced call');
    // ringWhile is a known ring field (no "unknown field" warning)
    assertNone(warnings(check({ eventMappings: [ringMap({ ring: { ringWhile: 'globalVars.live !== true' } })] }, { hax: INK }, glob)), 'unknown field "ringWhile"');
});

test('ring.ringWhile outside the saved-condition allow-list, or over 400 characters, warns it would be logged as missed after a reload', { skip }, () => {
    const glob = { globalVariables: { live: false } };
    const frag = 'would be logged as missed';
    // clean: ordinary conditions, including a comparison and a quoted literal
    assertNone(warnings(check({ eventMappings: [ringMap({ ring: { ringWhile: 'globalVars.live !== true' } })] }, { hax: INK }, glob)), frag);
    assertNone(warnings(check({ eventMappings: [ringMap({ ring: { ringWhile: 'globalVars.live !== "a_b-c"' } })] }, { hax: INK }, glob)), frag);
    assertNone(warnings(check({ eventMappings: [ringMap({ ring: { ringWhile: 'globalVars.live <= 3 && !globalVars.live' } })] }, { hax: INK }, glob)), frag);
    // warn: a character outside the allow-list (a non-ASCII letter, a backslash)
    assertHas(warnings(check({ eventMappings: [ringMap({ ring: { ringWhile: 'globalVars.live !== "café"' } })] }, { hax: INK }, glob)), frag);
    assertHas(warnings(check({ eventMappings: [ringMap({ ring: { ringWhile: 'globalVars.live !== "a\\\\b"' } })] }, { hax: INK }, glob)), frag);
    // warn: over 400 characters (exactly 400 is fine)
    const ofLength = (len) => 'globalVars.live !== true' + ' '.repeat(len - 388) + ' && globalVars.live !== true'.repeat(13);
    assert.equal(ofLength(400).length, 400);
    assertNone(warnings(check({ eventMappings: [ringMap({ ring: { ringWhile: ofLength(400) } })] }, { hax: INK }, glob)), frag);
    assertHas(warnings(check({ eventMappings: [ringMap({ ring: { ringWhile: ofLength(401) } })] }, { hax: INK }, glob)), frag);
    // the quote-stripping regex is linear: a long run of backslashes after an open quote returns
    check({ eventMappings: [ringMap({ ring: { ringWhile: `globalVars.live !== "${'\\'.repeat(5000)}` } })] }, { hax: INK }, glob);
});

test('sweep item 5 / A6 n-e: a voicemail knot with no voice: line warns', { skip }, () => {
    const silent = INK + `
=== vm_silent ===
#set_global:heard_vm:true
-> DONE
`;
    assertHas(warnings(check({ eventMappings: [ringMap({ ring: { onMissed: 'voicemail', voicemailKnot: 'vm_silent' } })] }, { hax: silent })),
        'produces no voice: line');
    // a normal voicemail knot (vm has a voice: line) does not warn
    assertNone(warnings(check({ eventMappings: [ringMap({ ring: { onMissed: 'voicemail', voicemailKnot: 'vm' } })] }, { hax: INK })),
        'produces no voice: line');
});

// ---- MI2: onHangUp and the replay warning ----

const replayWarn = list => warnings(list).filter(w => w.includes('a hung-up call leaves a Call back'));
const withBody = (body, extra = '') => 'VAR trust = 0\n' + INK.replace('=== ring_call ===\n// lint: call-knot\n', `=== ring_call ===\n// lint: call-knot\n${body}\n`) + extra;

test('MI2: onHangUp is a known ring key; "callback" and "none" pass, anything else is an error', { skip }, () => {
    for (const v of ['callback', 'none']) {
        assert.deepEqual(check({ eventMappings: [ringMap({ ring: { onHangUp: v } })] }), []);
    }
    assertHas(errors(check({ eventMappings: [ringMap({ ring: { onHangUp: 'redial' } })] })), 'ring.onHangUp must be "callback" or "none"');
    assertNone(warnings(check({ eventMappings: [ringMap({ ring: { onHangUp: 'none' } })] })), 'unknown field');
});

test('MI2: a mapping-level onHangUp is checked; on a voiced mapping with no ring it passes', { skip }, () => {
    const held = (v, over = {}) => ({ eventPattern: 'go', conversationMode: 'phone-chat', voiced: true, knot: 'ring_call', onHangUp: v, ...over });
    assert.deepEqual(errors(check({ eventMappings: [held('none')] })), []);
    assertHas(errors(check({ eventMappings: [held('later')] })), 'onHangUp must be "callback" or "none"');
    assertHas(errors(check({ eventMappings: [ringMap({ onHangUp: 'later' })] })), 'onHangUp must be "callback" or "none"');
    assertHas(warnings(check({ eventMappings: [held('none', { disableClose: true })] })), 'onHangUp has no effect on a forced call');
});

test('MI2: onHangUp on a forced or withheld call warns that it has no effect', { skip }, () => {
    assertHas(warnings(check({ eventMappings: [ringMap({ disableClose: true, ring: { onHangUp: 'none' } })] })), 'onHangUp has no effect on a forced call');
    const w = warnings(check({ eventMappings: [ringMap({ ring: { onMissed: 'voicemail', voicemailKnot: 'vm', withheld: true, onHangUp: 'none' } })] }));
    assertHas(w, 'onHangUp has no effect on a withheld call');
    assertNone(warnings(check({ eventMappings: [ringMap({ ring: { onHangUp: 'none' } })] })), 'no effect');
});

test('MI2 replay warning: the default fixture stays quiet; each rule fires on its own', { skip }, () => {
    assert.deepEqual(replayWarn(check({ eventMappings: [ringMap()] })), []);
    const one = body => replayWarn(check({ eventMappings: [ringMap()] }, { hax: withBody(body) }));
    for (const tag of ['give_item:pass', 'influence_sam:1', 'send_email:x', 'add_note:x', 'doom_add:1', 'trigger_minigame:x', 'helpdesk_request:x', 'deduction_favour:x']) {
        assertHas(one(`#${tag}`), `ring_call (#${tag.split(':')[0]} tag)`);
    }
    assertHas(one('~ trust += 1'), '+=/-= assignment');
    assertHas(one('~ trust -= 1'), '+=/-= assignment');
    assertHas(one('{once: Hello again.}'), '{once}/sequence text');
    assertHas(one('{&Hi|Hello}'), '{once}/sequence text');
    assertHas(one('{Hi|Hello}'), '{once}/sequence text');
    assertHas(one('{stopping:\n- Hi\n- Hello\n}'), '{once}/sequence text');
    // a plain assignment, a conditional with an else and a negated condition are replay-safe
    assertHas(one('~ trust = trust + 1'), '+=/-= assignment');
    assertHas(one('~ trust = trust - 1'), '+=/-= assignment');
    assert.deepEqual(one('~ trust = 2 + trust'), []);
    assert.deepEqual(one('~ trust = 1'), []);
    assert.deepEqual(one('{call_is_callback: Again.|First time.}'), []);
    assert.deepEqual(one('{!call_is_callback: First time.}'), []);
    // the rule 4 case (every choice a *) is dropped
    assert.deepEqual(replayWarn(check({ eventMappings: [ringMap({ targetKnot: 'support_call' })] }, { hax: INK.replace('+ [Thanks.]', '* [Thanks.]') })), []);
});

test('MI2 replay warning: only the lines before the first choice count; other knots and comments are ignored', { skip }, () => {
    const after = INK.replace('Support here.\n+ [Thanks.]\n    Anytime.', 'Support here.\n+ [Thanks.]\n    #give_item:pass\n    Anytime.');
    assert.deepEqual(replayWarn(check({ eventMappings: [ringMap({ targetKnot: 'support_call' })] }, { hax: after })), []);
    assert.deepEqual(replayWarn(check({ eventMappings: [ringMap()] }, { hax: withBody('// #give_item:pass') })), []);
    const other = INK.replace('Support here.', 'Support here.\n#give_item:pass');
    assert.deepEqual(replayWarn(check({ eventMappings: [ringMap()] }, { hax: other })), []);
});

test('MI2 replay warning: not for withheld, forced or onHangUp "none" calls', { skip }, () => {
    const ink = withBody('#give_item:pass');
    assertHas(replayWarn(check({ eventMappings: [ringMap()] }, { hax: ink })), 'ring_call');
    assert.deepEqual(replayWarn(check({ eventMappings: [ringMap({ ring: { onHangUp: 'none' } })] }, { hax: ink })), []);
    assert.deepEqual(replayWarn(check({ eventMappings: [ringMap({ onHangUp: 'none' })] }, { hax: ink })), []);
    assert.deepEqual(replayWarn(check({ eventMappings: [ringMap({ disableClose: true })] }, { hax: ink })), []);
    assert.deepEqual(replayWarn(check({ eventMappings: [ringMap({ ring: { onMissed: 'voicemail', voicemailKnot: 'vm', withheld: true } })] }, { hax: ink })), []);
});

test('MI2 replay warning: one aggregated warning per contact, with the later-ring check and the fix', { skip }, () => {
    const ink = withBody('#give_item:pass\n~ trust += 1');
    const w = replayWarn(check({ eventMappings: [ringMap(), ringMap({ eventPattern: 'go2', targetKnot: 'support_call' })] }, { hax: ink }));
    assert.equal(w.length, 1, w.join('\n'));
    assertHas(w, 'ring_call (#give_item tag, +=/-= assignment)');
    assertHas(w, 'check that the later ring knots (support_call) route back to the call they replace');
    assertHas(w, '{call_is_callback: ...}');
    assertHas(w, 'onHangUp: "none"');
    // several ring knots and nothing repeated: still one line, with only the routing check
    const quiet = replayWarn(check({ eventMappings: [ringMap(), ringMap({ eventPattern: 'go2', targetKnot: 'support_call' })] }));
    assert.equal(quiet.length, 1);
    assertNone(quiet, 'Repeats before the first choice');
    assertHas(quiet, 'check that the later ring knots (support_call) route back to');
    // one ring knot that is safe: nothing
    assert.deepEqual(replayWarn(check({ eventMappings: [ringMap()] })), []);
    // a later ring knot opted out with onHangUp "none" is still named in the routing list
    const part = replayWarn(check({ eventMappings: [ringMap(), ringMap({ eventPattern: 'go2', targetKnot: 'support_call', ring: { onHangUp: 'none' } })] }));
    assertHas(part, 'later ring knots (support_call) route back');
});

// ---- shownName -------------------------------------------------------------------------

const REVEAL_INK = `${INK}
=== reveal ===
This is HaX. #set_global:named:true
-> start
`;
const SHOWN = { name: 'Unknown number', until: 'named' };
function shown(npc = {}, globals = { named: false }, ink = REVEAL_INK) {
    return check({ shownName: SHOWN, ...npc }, { hax: ink }, { globalVariables: globals });
}

test('shownName clean: a phone contact, hidden until a global its ink sets', { skip }, () => {
    assert.deepEqual(noVar(shown()), []);
});

test('shownName error: non-phone NPC, not an object', { skip }, () => {
    assertHas(errors(shown({ npcType: 'person' })), 'shownName is only for phone NPCs');
    assertHas(errors(shown({ shownName: 'Unknown number' })), 'shownName must be an object');
});

test('shownName warn: unknown field', { skip }, () => {
    assertHas(warnings(shown({ shownName: { ...SHOWN, avatar: 'x.png' } })), 'shownName: unknown field "avatar"');
});

test('shownName name: empty, too long, gives the real name away, same as displayName', { skip }, () => {
    const named = name => shown({ shownName: { name, until: 'named' } });
    assertHas(errors(named('  ')), 'shownName.name must be a non-empty string');
    assertHas(errors(named(7)), 'shownName.name must be a non-empty string');
    assertHas(errors(named('x'.repeat(41))), 'must be 40 characters or fewer (got 41)');
    assert.deepEqual(noVar(named('x'.repeat(40))), []);
    assertHas(errors(named("hax's burner")), "contains the contact's displayName");
    assertHas(warnings(named('HAX')), 'equals displayName "HaX" (no effect)');
});

test('shownName until: missing, undeclared, truthy at the start, server-owned, never set', { skip }, () => {
    assertHas(errors(shown({ shownName: { name: 'Unknown number' } })), 'shownName.until is required');
    assertHas(errors(shown({}, {})), 'shownName.until "named" is not in globalVariables');
    assertHas(warnings(shown({}, { named: true })), 'globalVariables.named starts truthy');
    assertHas(errors(shown({ shownName: { name: 'Unknown number', until: 'se_captures' } }, { se_captures: false })),
        'shownName.until "se_captures" is a server-owned global');
    assertHas(warnings(shown({}, { named: false }, INK)), 'nothing sets globalVars.named');
});

test('shownName warn: callLabel holds displayName, video call shows the face', { skip }, () => {
    assertHas(warnings(shown({ callLabel: 'HaX mobile' })), 'callLabel "HaX mobile" contains displayName');
    assertHas(warnings(shown({ eventMappings: [{ eventPattern: 'go', conversationMode: 'video-call', targetKnot: 'ring_call' }] })),
        "a video call shows this contact's face");
    assertHas(warnings(shown({ timedConversation: { delay: 1000, targetKnot: 'ring_call', videoCall: true } })),
        "a video call shows this contact's face");
});

test('shownName name: displayName is matched as whole words; one word of it warns', { skip }, () => {
    const pairs = [['Lin', 'Private line'], ['Al', 'Unknown caller'], ['Ed', 'Blocked']];
    for (const [displayName, name] of pairs) {
        const list = noVar(shown({ displayName, shownName: { name, until: 'named' } }));
        assert.deepEqual(list, [], `${displayName} / ${name}`);
    }
    const named = name => shown({ displayName: 'Victor Hale', shownName: { name, until: 'named' } });
    assertHas(errors(named('Not victor hale')), "contains the contact's displayName");
    assert.deepEqual(errors(named('Victor')), []);
    assertHas(warnings(named('Victor')), 'contains "Victor" from displayName');
    assertNone(warnings(named('Halesworth line')), 'from displayName');
});

test('shownName until: an ink assignment counts as setting the global', { skip }, () => {
    const ink = `${INK}
=== reveal ===
This is HaX.
~ named = true
-> start
`.replace('VAR call_is_callback = false', 'VAR call_is_callback = false\nVAR named = false');
    assertNone(warnings(shown({}, { named: false }, ink)), 'nothing sets globalVars.named');
});

// ---- another contact writing the real name as a speaker prefix --------------------------------------

function twoContacts(otherLine, message) {
    const s = scenario({ shownName: SHOWN }, { globalVariables: { named: false } });
    s.rooms.office.npcs.push({
        id: 'omar', displayName: 'Omar Said', npcType: 'phone', phoneId: 'player_phone', voice: VOICE,
        storyPath: 'scenarios/t/ink/omar.json', currentKnot: 'start', eventMappings: [],
        timedMessages: [{ delay: 1000, message }]
    });
    return run(s, buildInk({ hax: REVEAL_INK, omar: `=== start ===\n${otherLine}\n+ [Ok] -> start\n` }));
}

test('shownName clean: the name in another contact\'s text, not as a speaker prefix', { skip }, () => {
    assertNone(warnings(twoContacts('I hear HaX: is that right?', 'Ask about HaX.')), "real name");
});

test('shownName warn: another contact\'s ink or message starts a line with the real name', { skip }, () => {
    assertHas(warnings(twoContacts('HaX: hello.', 'Fine.')), "exports show hax's real name");
    assertHas(warnings(twoContacts('Fine.', 'Listen.\nHaX: hello.')), "exports show hax's real name");
});
