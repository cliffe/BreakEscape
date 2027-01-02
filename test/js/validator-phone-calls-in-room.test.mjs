// scripts/validate_phone_calls.rb, the `inRoom` rules (a contact answered by a room NPC): each rule
// firing and staying quiet. Ink is compiled with bin/inklecate into a scratch folder.
// Run with: node test/js/validator-phone-calls-in-room.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = spawnSync('ruby', ['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

if (ruby.status !== 0 && process.env.CI) {
    test('ruby is available (required under CI)', () => assert.fail('ruby not found'));
}

const tmpDirs = [];
test.after(() => { for (const d of tmpDirs) rmSync(d, { recursive: true, force: true }); });

const INK = `VAR se_intel_name = false
VAR got_code = false
VAR tried = false

=== start ===
+ [Anything new?]
    -> start

=== call_code ===
Stores, hello.
~ tried = true
+ {not se_intel_name} [Say who sent you] #needs:se_intel_name #needs_reason:needs_name
    -> bye
+ {se_intel_name} [Colin asked me to ring.]
    -> give
+ [Never mind.]
    -> bye

=== give ===
{got_code: As I said. | It is on the sheet.}
~ got_code = true
-> bye

=== bye ===
Bye then. #exit_conversation
-> DONE
`;

// Run the whole check on a scenario with one contact; `ink` replaces the contact's story
function check(edit = () => {}, ink = INK) {
    const base = mkdtempSync(join(tmpdir(), 'pcr-'));
    tmpDirs.push(base);
    mkdirSync(join(base, 'ink'), { recursive: true });
    writeFileSync(join(base, 'ink/c.ink'), ink);
    const r = spawnSync(join(root, 'bin/inklecate'), ['-o', join(base, 'ink/c.json'), join(base, 'ink/c.ink')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const voice = { name: 'Aoede', language: 'en-GB' };
    const scenario = {
        globalVariables: { se_intel_name: false },
        social: { intelFacts: { name: { text: 'Colin' } } },
        rooms: {
            office: {
                npcs: [
                    { id: 'nadia', displayName: 'Nadia', npcType: 'person', avatar: 'a.png', voice },
                    { id: 'nadia_phone', displayName: 'Nadia', npcType: 'phone', inRoom: 'nadia', avatar: 'a.png', voice,
                        voiced: true, storyPath: 'ink/c.json', call: { knot: 'call_code' } }
                ]
            }
        }
    };
    edit(scenario, scenario.rooms.office.npcs);
    const whole = `require ${JSON.stringify(join(root, 'scripts/server_owned_globals.rb'))}
      require ${JSON.stringify(join(root, 'scripts/validate_phone_calls.rb'))}
      data = JSON.parse(STDIN.read)
      puts JSON.generate(ValidatePhoneCalls.check_in_room(data, ValidatePhoneCalls.records(data), ${JSON.stringify(base)}))`;
    const out = spawnSync('ruby', ['-e', whole], { input: JSON.stringify(scenario), encoding: 'utf8', env });
    assert.equal(out.status, 0, out.stderr);
    return JSON.parse(out.stdout.trim().split('\n').pop());
}

const fires = (list, mark, frag) => assert.ok(list.some(s => s.startsWith(mark) && s.includes(frag)),
    `expected ${mark} "${frag}" in:\n${list.join('\n') || '(none)'}`);
const ERR = '❌';
const WARN = '⚠️';

test('a sound inRoom contact is clean', { skip }, () => assert.deepEqual(check(), []));

test('a contact without inRoom is not looked at', { skip }, () => {
    const ink = INK.replace('+ [Never mind.]', '* [Never mind.]');
    assert.deepEqual(check((s, [, c]) => { delete c.inRoom; c.voice = { name: 'Puck' }; s.globalVariables = {}; }, ink), []);
});

test('callView is fine with inRoom and pointless without it', { skip }, () => {
    assert.deepEqual(check((s, [, c]) => { c.callView = false; }), []);
    fires(check((s, [, c]) => { c.callView = false; delete c.inRoom; }), WARN, 'callView does nothing without inRoom');
});

test('inRoom must name a person NPC', { skip }, () => {
    fires(check((s, [, c]) => { c.inRoom = 'nobody'; }), ERR, 'names no person NPC');
    fires(check((s, [, c]) => { c.inRoom = 'nadia_phone'; }), ERR, 'names no person NPC');
});

test('inRoom is only for phone NPCs', { skip }, () => {
    fires(check((s, [p]) => { p.inRoom = 'nadia'; p.call = { knot: 'call_code' }; p.storyPath = 'ink/c.json'; }), ERR, 'only for phone NPCs');
});

test('two contacts cannot share one person', { skip }, () => {
    fires(check((s, npcs) => { npcs.push({ ...npcs[1], id: 'other_phone' }); }), ERR, 'one contact each');
});

test('inRoom needs a call entry', { skip }, () => {
    fires(check((s, [, c]) => { delete c.call; }), ERR, 'needs a call entry');
    fires(check((s, [, c]) => { c.call = [{}]; }), ERR, 'needs a call entry');
});

test('a missing call knot is reported by the call entry check', { skip }, () => {
    assert.deepEqual(check((s, [, c]) => { c.call = { knot: 'nope' }; }), []);
});

test('a global the call reads must be in globalVariables', { skip }, () => {
    fires(check(s => { s.globalVariables = {}; }), ERR, 'reads "se_intel_name"');
    // player_role is declared by the server when there are roles; a VAR the ink assigns is its own
    const ink = INK.replace('Stores, hello.', 'Stores, hello. {player_role == "x": Hi.}').replace('VAR tried', 'VAR player_role = ""\nVAR tried');
    assert.deepEqual(check(s => { s.playerRoles = [{ id: 'x' }]; }, ink), []);
    fires(check(() => {}, ink), ERR, 'reads "player_role"');
});

test('once-only choices in a call knot warn, including in knots it leads to', { skip }, () => {
    fires(check(() => {}, INK.replace('+ [Never mind.]', '* [Never mind.]')), WARN, 'once-only');
    const deeper = INK.replace('Bye then. #exit_conversation', '* [Bye]\n    Bye then. #exit_conversation');
    fires(check(() => {}, deeper), WARN, 'call knot "bye" has a once-only');
});

test('#needs must name a declared global or a declared fact', { skip }, () => {
    const ink = INK.replaceAll('se_intel_name', 'mystery');
    const out = check(s => { s.globalVariables = { other: false }; }, ink);
    fires(out, WARN, '#needs:mystery is neither');
    // a declared intel fact passes this rule (the read of an undeclared global is still an error)
    assert.ok(!check(s => { s.globalVariables = {}; }).some(s => s.includes('is neither')));
});

test('#needs wants a held-fact twin in the same knot', { skip }, () => {
    const none = INK.replace('+ {se_intel_name} [Colin asked me to ring.]\n    -> give', '+ [Just ring.]\n    -> give');
    fires(check(() => {}, none), WARN, 'no matching {se_intel_name}');
    const negated = INK.replace('+ {se_intel_name} [', '+ {not se_intel_name} [');
    fires(check(() => {}, negated), WARN, 'no matching');
});

test('a call knot with no way to end warns', { skip }, () => {
    const ink = `VAR x = false
=== start ===
+ [Hm] -> start
=== call_code ===
Hello.
+ [Again]
    -> call_code
`;
    fires(check(s => { s.globalVariables = { x: false }; }, ink), WARN, 'no ending path');
    // a tag the engine does not have ends nothing
    fires(check(s => { s.globalVariables = { x: false }; }, ink.replace('Hello.', 'Hello. #end_call')), WARN, 'no ending path');
    // going back to the home knot, or DONE, is an end
    assert.deepEqual(check(() => {}, ink.replace('-> call_code', '-> start')), []);
    assert.deepEqual(check(() => {}, ink.replace('-> call_code', '-> DONE')), []);
});

test('a different voice or avatar from the room person warns, only when both are set', { skip }, () => {
    fires(check((s, [, c]) => { c.voice = { name: 'Puck' }; }), WARN, 'voice differs');
    fires(check((s, [, c]) => { c.avatar = 'b.png'; }), WARN, 'avatar differs');
    assert.deepEqual(check((s, [p, c]) => { delete p.avatar; c.avatar = 'b.png'; delete c.voice; }), []);
});

test('phoneTheme on an inRoom contact warns', { skip }, () => {
    fires(check((s, [, c]) => { c.phoneTheme = 'terminal'; }), WARN, 'phoneTheme is ignored');
});

test('#grant_fact in a call knot warns, and not outside one', { skip }, () => {
    fires(check(() => {}, INK.replace('Stores, hello.', 'Stores, hello. #grant_fact:name')), WARN, '#grant_fact in a call knot');
    assert.deepEqual(check(() => {}, INK.replace('[Anything new?]', '[Anything new?] #grant_fact:name')), []);
});

test('an inRoom phone contact in the top-level npcs warns that it never loads', { skip }, () => {
    fires(check((s, npcs) => { s.npcs = [npcs.pop()]; }), WARN, "never loads; put it in a room's npcs");
});
