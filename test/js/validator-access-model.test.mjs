// scripts/validate_scenario.rb check_access_model (ACCESS_MODEL_PLAN.md, section 8 step 4):
// roles and sign-in details on NPCs, access lists, profiles, policies and sign-in PCs.
// One fixture per error and warning, and a clean fixture that raises none.
// Run with: node --test test/js/validator-access-model.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

const PASSWORD = 'Biscuit2019';

// repoRoot enables the ink checks (storyPath is resolved against it).
function issues(scenario, repoRoot = null) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_access_model(JSON.parse(STDIN.read), ${repoRoot ? JSON.stringify(repoRoot) : 'nil'}, nil))`;
    const r = rubySync(['-e', script], {
        input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }
    });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const errors = list => list.filter(s => s.startsWith('❌'));
const warnings = list => list.filter(s => s.startsWith('⚠️'));
const has = (list, frag) => list.some(s => s.includes(frag));
const assertHas = (list, frag) => assert.ok(has(list, frag), `expected "${frag}" in:\n${list.join('\n')}`);

// Jake (finance, an account, owns jake_pc), Dana (it, an account), Len (a card only).
// finance_office: a role-list rfid door. A staff profile, one policy.
function clean() {
    return {
        startRoom: 'lobby',
        policies: { lax: { autoLockMin: null, maxAttempts: null } },
        defaultPolicy: 'lax',
        accountProfiles: {
            staff_desktop: { for: { roles: ['staff'] }, contents: [{ id: 'staff_handbook', type: 'text_file', name: 'Handbook', text: 'x' }] },
            jake_files: { for: { people: ['jake'] }, contents: [{ id: 'jake_budget', type: 'text_file', name: 'Budget', text: 'y' }] }
        },
        rooms: {
            lobby: {
                type: 'room_office', connections: { north: 'finance_office' },
                objects: [
                    { id: 'jake_pc', type: 'pc', name: "Jake's PC", locked: true, lockType: 'login', access: { roles: ['staff'] }, lockChance: 0, owner: 'jake' },
                    { id: 'hot_desk', type: 'pc', name: 'Hot desk', locked: true, lockType: 'login' },
                    { id: 'jake_badge_copy', type: 'keycard', name: 'Badge', card_id: '4F00A1C2', identity: 'jake' }
                ],
                npcs: [
                    {
                        id: 'jake', displayName: 'Jake Brooks', npcType: 'person', role: 'finance', needsHome: 'jake_pc',
                        needs: { thirst: { decayPerMin: 10, urgentAt: 40 } },
                        creds: { username: 'jbrooks', password: PASSWORD, card: { name: "Jake's badge", card_id: '4F00A1C2', rfid_protocol: 'EM4100' } }
                    },
                    { id: 'dana', displayName: 'Dana Smith', npcType: 'person', role: ['it'], creds: { username: 'dsmith', password: 'Tulip!88' } },
                    { id: 'len', displayName: 'Len', npcType: 'person', rfidCard: { name: "Len's card", card_id: 'LEN-01', rfid_protocol: 'EM4100' } }
                ]
            },
            finance_office: {
                type: 'room_office', connections: { south: 'lobby' },
                locked: true, lockType: 'rfid', access: { roles: ['finance'] }
            }
        }
    };
}
const lobby = sc => sc.rooms.lobby;
const npc = (sc, id) => lobby(sc).npcs.find(n => n.id === id);
const obj = (sc, id) => lobby(sc).objects.find(o => o.id === id);

test('the clean fixture raises no error or warning', { skip }, () => {
    const out = issues(clean());
    assert.deepEqual(errors(out).concat(warnings(out)), []);
});

test('identity reach lists the doors and PCs each card and account opens', { skip }, () => {
    const out = issues(clean());
    assertHas(out, "ℹ️ Identity reach: card '4F00A1C2' (jake) opens door 'finance_office'");
    assertHas(out, "ℹ️ Identity reach: card 'LEN-01' (len) opens nothing");
    assertHas(out, "ℹ️ Identity reach: account 'jbrooks' (jake) signs in at 'jake_pc', 'hot_desk'");
    assertHas(out, "ℹ️ Identity reach: account 'dsmith' (dana) signs in at 'jake_pc', 'hot_desk'");
});

test('a scenario without access model fields gets no reach lines', { skip }, () => {
    const out = issues({ rooms: { hall: { type: 'room_office', npcs: [{ id: 'g', rfidCard: { card_id: 'G1' } }], objects: [] } } });
    assert.deepEqual(out, []);
});

// ---- errors ----

test('unresolved person, policy and card references are errors', { skip }, () => {
    const sc = clean();
    sc.rooms.finance_office.access.people = ['ghost'];
    sc.accountProfiles.jake_files.for.people = ['nobody'];
    obj(sc, 'jake_pc').policy = 'strict';
    sc.defaultPolicy = 'missing';
    sc.rooms.finance_office.requires = ['NO-SUCH-CARD'];
    const out = errors(issues(sc));
    assertHas(out, "'rooms/finance_office' names unknown person 'ghost'");
    assertHas(out, "'accountProfiles/jake_files/for' names unknown person 'nobody'");
    assertHas(out, "policy 'strict' names no entry in 'policies'");
    assertHas(out, "defaultPolicy 'missing' names no entry in 'policies'");
    assertHas(out, "requires card 'NO-SUCH-CARD', which no NPC or keycard carries");
});

test('an owner naming no room NPC is an error on a sign-in PC', { skip }, () => {
    const sc = clean();
    obj(sc, 'hot_desk').owner = 'ghost';
    assertHas(errors(issues(sc)), "sign-in PC 'hot_desk' owner 'ghost' names unknown person");
});

test('a profile item id shared with another profile item or a room object is an error', { skip }, () => {
    const sc = clean();
    sc.accountProfiles.jake_files.contents.push({ id: 'staff_handbook', type: 'text_file', name: 'Dup', text: 'z' });
    sc.accountProfiles.staff_desktop.contents.push({ id: 'jake_pc', type: 'text_file', name: 'Clash', text: 'z' });
    const out = errors(issues(sc));
    assertHas(out, "profile item id 'staff_handbook' is used twice");
    assertHas(out, "profile item id 'jake_pc' at 'accountProfiles/staff_desktop/contents[1]' is also a room object's id");
});

test('role or creds on an NPC record other than a room NPC is an error', { skip }, () => {
    const sc = clean();
    sc.npcs = [{ id: 'top', role: 'finance' }];
    sc.phoneNPCs = [{ id: 'caller', creds: { username: 'c', password: 'p' } }];
    sc.social = { characters: { boss: { channels: { email: 'boss_mail' }, emailRecord: { storyPath: 'scenarios/x/ink/b.json', role: 'it' } } } };
    const out = errors(issues(sc));
    assertHas(out, "'npcs[0]' has 'role'");
    assertHas(out, "'phoneNPCs[0]' has 'creds'");
    assertHas(out, "'social/characters/boss/emailRecord' has 'role'");
});

test('a username with no password, and two accounts with the same username, are errors', { skip }, () => {
    let sc = clean();
    delete npc(sc, 'dana').creds.password;
    assertHas(errors(issues(sc)), "NPC 'dana' has creds.username 'dsmith' but no creds.password");
    sc = clean();
    npc(sc, 'dana').creds.username = '  JBrooks ';
    assertHas(errors(issues(sc)), "accounts 'jake', 'dana' share the username 'jbrooks'");
});

test('a keycard identity naming no NPC carrying its card_id is an error', { skip }, () => {
    const sc = clean();
    obj(sc, 'jake_badge_copy').identity = 'dana';
    assertHas(errors(issues(sc)), "identity 'dana' names no NPC carrying its card_id '4F00A1C2'");
});

test('an account password in a compiled ink file is an error, and the message never quotes it', { skip }, () => {
    const dir = mkdtempSync(join(tmpdir(), 'access-ink-'));
    try {
        mkdirSync(join(dir, 'scenarios/t/ink'), { recursive: true });
        writeFileSync(join(dir, 'scenarios/t/ink/dana.json'), JSON.stringify({ root: [`^It is ${PASSWORD}, I think.`, 'done'] }));
        const sc = clean();
        npc(sc, 'dana').storyPath = 'scenarios/t/ink/dana.json';
        const out = issues(sc, dir);
        assertHas(errors(out), "NPC 'jake' creds.password appears in ink file 'scenarios/t/ink/dana.json'");
        assert.ok(!out.some(s => s.includes(PASSWORD)), 'no message quotes the password');
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});

test('an account holder with a differing usePayload or any addCapture secret is an error', { skip }, () => {
    const sc = clean();
    const jake = npc(sc, 'jake');
    jake.usePayload = { address: 'jake.b', secret: 'other', host: 'mail' };
    jake.eventMappings = [
        { eventPattern: 'a', addCapture: { address: 'JBROOKS', secret: '4471' } },
        { eventPattern: 'b', addCapture: { address: 'someone' } }
    ];
    sc.social = { captures: { revealSecret: true } };
    const out = errors(issues(sc));
    assertHas(out, "usePayload.address 'jake.b', which differs from creds.username 'jbrooks'");
    assertHas(out, 'has a usePayload.secret that differs from creds.password');
    assertHas(out, "eventMappings[0].addCapture has a 'secret'");
    assert.ok(!has(out, "eventMappings[0].addCapture.address"), 'a case-only difference in the address is fine');
    assertHas(out, "eventMappings[1].addCapture.address 'someone' differs from creds.username 'jbrooks'");
});

test('an rfid lock with neither access nor requires, and access on a gate door, are errors', { skip }, () => {
    let sc = clean();
    lobby(sc).objects.push({ id: 'cabinet', type: 'safe', name: 'Cabinet', locked: true, lockType: 'rfid' });
    assertHas(errors(issues(sc)), "'rooms/lobby/objects[3]' is an rfid lock with neither 'requires' nor 'access'");
    sc = clean();
    lobby(sc).doors = [{ connectedRoom: 'finance_office', direction: 'north', gate: { openFor: ['jake'] } }];
    assertHas(errors(issues(sc)), "'rooms/lobby/doors[0]' is a gate door into 'finance_office' with an 'access' list");
    lobby(sc).doors[0].gate.enabled = false;
    assert.ok(!has(issues(sc), 'is a gate door'), 'a disabled gate is not a gate');
});

test('access or acceptsUIDOnly on any door entry (gate or not) is an error: the server reads the room', { skip }, () => {
    const sc = clean();
    lobby(sc).doors = [{ connectedRoom: 'finance_office', direction: 'north', access: { roles: ['it'] }, acceptsUIDOnly: true }];
    const out = errors(issues(sc));
    assertHas(out, "'rooms/lobby/doors[0]' has 'access'; put it on room 'finance_office'");
    assertHas(out, "'rooms/lobby/doors[0]' has 'acceptsUIDOnly'; put it on room 'finance_office'");
    lobby(sc).doors = [{ connectedRoom: 'finance_office', direction: 'north' }];
    assert.ok(!has(issues(sc), "doors[0]' has"), 'a door entry without them is fine');
});

test('an NPC unlockable list or an unlock_object flag reward naming a sign-in PC is an error', { skip }, () => {
    const sc = clean();
    npc(sc, 'dana').unlockable = ['jake_pc'];
    lobby(sc).objects.push({ id: 'station', type: 'pc', name: 'Flags', flagRewards: [{ type: 'unlock_object', objectId: 'hot_desk' }] });
    const out = errors(issues(sc));
    assertHas(out, "NPC 'dana' lists sign-in PC 'jake_pc' in 'unlockable'");
    assertHas(out, "an unlock_object flag reward names sign-in PC 'hot_desk'");
});

test('triggerOnInteract on a sign-in PC, and a sign-in PC id with "|", are errors', { skip }, () => {
    const sc = clean();
    obj(sc, 'hot_desk').triggerOnInteract = [{ type: 'set_global', name: 'x', value: true }];
    lobby(sc).objects.push({ id: 'odd|pc', type: 'pc', name: 'Odd', locked: true, lockType: 'login' });
    const out = errors(issues(sc));
    assertHas(out, "sign-in PC 'hot_desk' has triggerOnInteract");
    assertHas(out, "sign-in PC 'odd|pc' id contains '|'");
});

// ---- warnings ----

test('an access role no NPC holds is a warning, as is a profile that admits nobody', { skip }, () => {
    const sc = clean();
    sc.rooms.finance_office.access.roles.push('auditor');
    sc.accountProfiles.empty = { contents: [] };
    const out = warnings(issues(sc));
    assertHas(out, "'rooms/finance_office' admits role 'auditor', which no NPC holds");
    assertHas(out, "profile 'accountProfiles/empty' has no 'for' roles or people");
    assert.deepEqual(errors(issues(sc)), []);
});

test('an account whose needsHome sign-in PC does not admit it is a warning', { skip }, () => {
    const sc = clean();
    obj(sc, 'jake_pc').access = { roles: ['it'] };
    assertHas(warnings(issues(sc)), "account 'jake' has needsHome 'jake_pc', a sign-in PC whose access list does not admit it");
});

test('an owned sign-in PC with lockChance between 0 and 1 is a warning; 0 and 1 are not', { skip }, () => {
    const sc = clean();
    obj(sc, 'jake_pc').lockChance = 0.5;
    assertHas(warnings(issues(sc)), "sign-in PC 'jake_pc' has lockChance 0.5");
    obj(sc, 'jake_pc').lockChance = 1;
    assert.ok(!has(issues(sc), 'has lockChance'));
});

test('an owned sign-in PC whose owner has no valid needs or interests is a warning', { skip }, () => {
    const sc = clean();
    npc(sc, 'jake').needs = { thirst: { decayPerMin: 0, urgentAt: 40 } };
    assertHas(warnings(issues(sc)), "sign-in PC 'jake_pc' is owned by 'jake', who has no valid needs or interests entry");
    delete npc(sc, 'jake').needs;
    npc(sc, 'jake').interests = { post: { weight: 2 } };
    assert.ok(!has(issues(sc), 'no valid needs or interests'), 'an interest counts');
});

test('an owner placed in a different room from its workstation is a warning', { skip }, () => {
    const sc = clean();
    const jake = npc(sc, 'jake');
    lobby(sc).npcs = lobby(sc).npcs.filter(n => n.id !== 'jake');
    sc.rooms.finance_office.npcs = [jake];
    // a plain workstation owned through owner counts too
    sc.rooms.finance_office.objects = [{ id: 'dana_ws', type: 'pc', name: 'Dana desk', workstation: true, owner: 'dana' }];
    const out = warnings(issues(sc));
    assertHas(out, "NPC 'jake' owns workstation 'jake_pc' in room 'lobby' but is placed in room 'finance_office'");
    assertHas(out, "NPC 'dana' owns workstation 'dana_ws' in room 'finance_office' but is placed in room 'lobby'");
});

test('a sign-in PC under a policy with maxAttempts is a warning', { skip }, () => {
    const sc = clean();
    sc.policies.corp = { maxAttempts: 5 };
    obj(sc, 'hot_desk').policy = 'corp';
    const out = warnings(issues(sc));
    assertHas(out, "sign-in PC 'hot_desk' is under a policy with maxAttempts 5");
    assert.ok(!has(out, "sign-in PC 'jake_pc' is under a policy"), 'the default policy has no limit');
});

test('a capture route on an account holder without revealSecret is a warning', { skip }, () => {
    const sc = clean();
    npc(sc, 'jake').usePayload = { host: 'mail' };
    assertHas(warnings(issues(sc)), "NPC 'jake' has a capture route");
    sc.social = { captures: { revealSecret: true } };
    assert.ok(!has(issues(sc), 'has a capture route'));
    // An explicit false is a choice: the password is typed from its earned source
    sc.social = { captures: { revealSecret: false } };
    assert.ok(!has(issues(sc), 'has a capture route'));
});

test("a #clone_keycard tag naming another NPC's card is a warning", { skip }, () => {
    const dir = mkdtempSync(join(tmpdir(), 'access-clone-'));
    try {
        mkdirSync(join(dir, 'scenarios/t/ink'), { recursive: true });
        writeFileSync(join(dir, 'scenarios/t/ink/dana.ink'), '=== start ===\nLet me see that.\n#clone_keycard:4F00A1C2\n-> END\n');
        writeFileSync(join(dir, 'scenarios/t/ink/jake.ink'), '=== start ===\n#clone_keycard:4F00A1C2\nHere.\n-> END\n');
        const sc = clean();
        npc(sc, 'dana').storyPath = 'scenarios/t/ink/dana.json';
        npc(sc, 'jake').storyPath = 'scenarios/t/ink/jake.json';
        const out = warnings(issues(sc, dir));
        assertHas(out, "'scenarios/t/ink/dana.json' has #clone_keycard:4F00A1C2, which is 'jake''s card, not the speaking NPC's ('dana')");
        assert.ok(!has(out, "'scenarios/t/ink/jake.json' has #clone_keycard"), "the speaker's own card is fine");
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});

test('a card carried by several NPCs and used at an access lock is a warning', { skip }, () => {
    const sc = clean();
    npc(sc, 'dana').creds.card = { name: 'Shared', card_id: '4F00A1C2' };
    const out = issues(sc);
    assertHas(warnings(out), "card '4F00A1C2' is carried by 'jake', 'dana' and is used at access lock(s) 'finance_office'");
    assertHas(out, "ℹ️ Identity reach: card '4F00A1C2' (jake, dana) opens door 'finance_office'");
});

// ---- remoteScreen policy lint (credential keyring K0, section 5.3; review R1 B1/m1/m2) ----
// A tiles policy reaches the policy-name resolution the validator does without ActiveSupport;
// issues() asserts ruby exits 0, so each tiles fixture below is the B1 regression (the old
// `.presence` raised NoMethodError and suppressed every other access-model message).

function headlessPcUnder(sc, policy) {
    lobby(sc).objects.push({
        id: 'door_ctl', type: 'pc', name: 'Door controller', locked: true, lockType: 'login',
        headless: true, access: { roles: ['it'] }, policy
    });
}

test('a remote:blocked policy that sets remoteScreen warns, and the check does not crash', { skip }, () => {
    const sc = clean();
    sc.policies.blocked_rs = { remote: 'blocked', remoteScreen: 'typed' };
    obj(sc, 'hot_desk').policy = 'blocked_rs';
    const out = issues(sc);
    assertHas(warnings(out), "policy 'blocked_rs' sets remoteScreen but remote is 'blocked'");
    assert.ok(!has(out, 'could not run'), out.join('\n'));
});

test("remoteScreen 'tiles' on a policy whose only PC is headless draws the info line (B1 regression)", { skip }, () => {
    const sc = clean();
    sc.policies.headless_tiles = { remoteScreen: 'tiles' };
    headlessPcUnder(sc, 'headless_tiles');
    assertHas(issues(sc), "policy 'headless_tiles' has remoteScreen 'tiles' but every PC under it");
});

test('remoteScreen tiles with a tile-capable PC under it draws no info line', { skip }, () => {
    const sc = clean();
    sc.policies.open_tiles = { remoteScreen: 'tiles' };
    obj(sc, 'hot_desk').policy = 'open_tiles';
    assert.ok(!has(issues(sc), 'no PC tiles show'), 'a tile-capable PC means tiles do show');
});

test('remoteScreen tiles on a policy no PC uses draws no info line (R1 m1)', { skip }, () => {
    const sc = clean();
    sc.policies.spare_tiles = { remoteScreen: 'tiles' };
    assert.ok(!has(issues(sc), "policy 'spare_tiles'"), 'an unused policy is not "every PC tiles hidden"');
});

test('a remote:blocked policy with remoteScreen tiles gets the warning only, never both (R1 m2)', { skip }, () => {
    const sc = clean();
    sc.policies.blocked_tiles = { remote: 'blocked', remoteScreen: 'tiles' };
    headlessPcUnder(sc, 'blocked_tiles');
    const out = issues(sc);
    assertHas(warnings(out), "policy 'blocked_tiles' sets remoteScreen but remote is 'blocked'");
    assert.ok(!has(out, "has remoteScreen 'tiles' but every PC under it"), 'the warning already explains it');
});

// check_lock_credentials (step 7): a keycard carrying an NPC's card opens every access lock
// that admits that NPC, so it is not "a credential that opens nothing".
function lockCredentialIssues(scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_lock_credentials(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], {
        input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }
    });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

test('a keycard opening an access lock through its holder is not reported as opening nothing', { skip }, () => {
    const sc = clean();
    assert.ok(!has(lockCredentialIssues(sc), "credential '4F00A1C2'"), 'Jake\'s badge copy opens finance_office');
    // a keycard whose card no access lock admits is still reported
    lobby(sc).objects.push({ id: 'len_copy', type: 'keycard', name: "Len's spare", card_id: 'LEN-01' });
    assertHas(lockCredentialIssues(sc), "credential 'LEN-01', but no rfid lock 'requires' it");
});

// requiresItemHintVariants (physical pentest follow-up, 3.3): a known object field with the
// { condition, value } shape of the other variant lists, read by the &&-only evaluator.
function validatorIssues(fn, scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(${fn}(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], {
        input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }
    });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
function schemaErrors(scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(validate_json(JSON.parse(STDIN.read), ${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))`;
    const r = rubySync(['-e', script], {
        input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }
    });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
function withHintVariants(variants) {
    const sc = clean();
    lobby(sc).objects.push({
        id: 'plain_pc', type: 'pc', name: 'Plain PC', takeable: false,
        requiresItem: 'keylogger', requiresItemHint: 'Collect the keylogger first.',
        requiresItemHintVariants: variants,
        triggerOnInteract: [{ type: 'set_global', key: 'planted', value: true }]
    });
    return sc;
}

test('requiresItemHintVariants is a known object field with the variant shape', { skip }, () => {
    const sc = withHintVariants([
        { condition: 'globalVars.planted && globalVars.plain_pc_screen_locked', value: 'Planted, screen locked.' },
        { condition: 'globalVars.planted', value: 'Planted.' }
    ]);
    assert.ok(!has(validatorIssues('check_unknown_fields', sc), 'requiresItemHintVariants'));
    assert.ok(!has(validatorIssues('check_engine_limits', sc), 'requiresItemHintVariants'));
    assert.ok(!has(schemaErrors(sc), 'requiresItemHintVariants'));
    // the schema refuses a variant with no value, and one with a stray key
    assertHas(schemaErrors(withHintVariants([{ condition: 'globalVars.planted' }])), 'requiresItemHintVariants');
    assertHas(schemaErrors(withHintVariants([{ condition: 'globalVars.planted', value: 'x', text: 'y' }])), 'requiresItemHintVariants');
});

test("a requiresItemHintVariants condition with '||' or parentheses is an error, reported once", { skip }, () => {
    const sc = withHintVariants([
        { condition: 'globalVars.planted || globalVars.captured', value: 'Either.' },
        { condition: '(globalVars.planted)', value: 'Brackets.' }
    ]);
    const out = validatorIssues('check_engine_limits', sc);
    assertHas(errors(out), "requiresItemHintVariants[0]' condition \"globalVars.planted || globalVars.captured\" uses '||'");
    assertHas(errors(out), "requiresItemHintVariants[1]' condition \"(globalVars.planted)\" uses parentheses");
    assert.equal(out.filter(s => s.includes('requiresItemHintVariants[0]')).length, 1, out.join('\n'));
    // "once" is the other walker leaving this field alone (its checked_elsewhere list)
    assert.ok(!has(validatorIssues('check_or_in_global_conditions', sc), 'requiresItemHintVariants'));
    // and that walker does report a '||' it owns, so the line above is not vacuous
    const other = clean();
    lobby(other).lighting = { variants: [{ condition: 'globalVars.planted || globalVars.captured', ambient: '#101020' }] };
    assertHas(validatorIssues('check_or_in_global_conditions', other), "uses '||'");
});

test('requiresItemHintVariants without requiresItem is a warning: the hints are never shown', { skip }, () => {
    const sc = withHintVariants([{ condition: 'globalVars.planted', value: 'Planted.' }]);
    assert.ok(!has(validatorIssues('check_engine_limits', sc), 'but no requiresItem'));
    const pc = lobby(sc).objects.find(o => o.id === 'plain_pc');
    delete pc.requiresItem;
    const out = validatorIssues('check_engine_limits', sc);
    assert.equal(out.filter(s => s.includes('WARNING') && s.includes('has requiresItemHintVariants but no requiresItem')).length, 1, out.join('\n'));
    // an empty list is nothing to warn about
    pc.requiresItemHintVariants = [];
    assert.ok(!has(validatorIssues('check_engine_limits', sc), 'but no requiresItem'));
});

// requiresItemCondition (lab blind-playtest fix): a known field, checked against the &&-only grammar
// that evaluateGlobalCondition reads, with warnings for the cases where nothing would read it.
function withCondition(extra) {
    const sc = withHintVariants([]);
    Object.assign(lobby(sc).objects.find(o => o.id === 'plain_pc'), {
        requiresItemCondition: 'globalVars.plain_pc_owner_away',
        requiresItemConditionHint: 'She is still there.', ...extra
    });
    return sc;
}

test('requiresItemCondition and its hints are known fields, with no issues on a good condition', { skip }, () => {
    const sc = withCondition({ requiresItemConditionHintVariants: [{ condition: '!globalVars.plain_pc_owner_away && globalVars.n >= 2', value: 'Wait.' }] });
    for (const f of ['requiresItemCondition', 'requiresItemConditionHint', 'requiresItemConditionHintVariants']) {
        assert.ok(!has(validatorIssues('check_unknown_fields', sc), f), f);
        assert.ok(!has(schemaErrors(sc), f), f);
    }
    const out = validatorIssues('check_engine_limits', sc);
    assert.ok(!has(out.filter(s => s.includes('requiresItemCondition')), 'ERROR'), out.join('\n'));
    assert.ok(!has(out, "requiresItemCondition' uses globalVars"), 'workstation globals need no declaration');
    // the schema refuses a hint variant with no value
    assertHas(schemaErrors(withCondition({ requiresItemConditionHintVariants: [{ condition: 'globalVars.x' }] })), 'requiresItemConditionHintVariants');
});

test('a requiresItemCondition the evaluator would mis-read is an error', { skip }, () => {
    for (const bad of ['globalVars.a || globalVars.b', '(globalVars.a)', 'globalVars.a == true', 'globalVars.a === true && nonsense', 'globalVars.a.includes("x")', "globalVars.name === 'O'Brien'", '']) {
        const out = validatorIssues('check_engine_limits', withCondition({ requiresItemCondition: bad }));
        assertHas(errors(out), "requiresItemCondition'");
    }
    for (const good of ['globalVars.a', '!globalVars.a', "globalVars.a === 'x' && !globalVars.b", 'globalVars.n >= 3', 'globalVars.a !== null',
        "globalVars.name === 'O\\'Brien'", 'globalVars.say === "say \\"hi\\""', "globalVars.dir === 'C:\\\\dir'"]) {
        const out = validatorIssues('check_engine_limits', withCondition({ requiresItemCondition: good }));
        assert.ok(!has(errors(out), "requiresItemCondition'"), `${good}: ${out.join('\n')}`);
    }
});

test('a requiresItemConditionHintVariants condition with || is an error, once', { skip }, () => {
    const out = validatorIssues('check_engine_limits', withCondition({ requiresItemConditionHintVariants: [{ condition: 'globalVars.a || globalVars.b', value: 'x' }] }));
    assert.equal(out.filter(s => s.includes('requiresItemConditionHintVariants[0]') && s.includes("uses '||'")).length, 1, out.join('\n'));
    assert.ok(!has(validatorIssues('check_or_in_global_conditions', withCondition({ requiresItemConditionHintVariants: [{ condition: 'globalVars.a || globalVars.b', value: 'x' }] })), 'requiresItemConditionHintVariants'));
});

test('a requiresItemConditionHintVariants condition outside the grammar is an error, a valid one is not', { skip }, () => {
    for (const bad of ['globalVars.a == true', 'globalVars.a === true && nonsense', 'globalVars.a.includes("x")', '']) {
        const out = validatorIssues('check_engine_limits', withCondition({ requiresItemConditionHintVariants: [{ condition: bad, value: 'x' }] }));
        assertHas(errors(out), 'requiresItemConditionHintVariants[0]');
    }
    for (const good of ['globalVars.a', '!globalVars.a && globalVars.n >= 2', "globalVars.a === 'x'"]) {
        const out = validatorIssues('check_engine_limits', withCondition({ requiresItemConditionHintVariants: [{ condition: good, value: 'x' }] }));
        assert.ok(!has(errors(out), 'requiresItemConditionHintVariants[0]'), `${good}: ${out.join('\n')}`);
    }
});

test('requiresItemCondition warns on an undeclared global, a missing requiresItem or triggerOnInteract, and orphan hints', { skip }, () => {
    let out = validatorIssues('check_engine_limits', withCondition({ requiresItemCondition: 'globalVars.nobody_sets_this' }));
    assertHas(out, 'globalVars.nobody_sets_this, which is not in globalVariables');
    const noItem = withCondition({}); delete lobby(noItem).objects.find(o => o.id === 'plain_pc').requiresItem;
    assertHas(validatorIssues('check_engine_limits', noItem), 'has requiresItemCondition but no requiresItem');
    const noTrigger = withCondition({}); delete lobby(noTrigger).objects.find(o => o.id === 'plain_pc').triggerOnInteract;
    assertHas(validatorIssues('check_engine_limits', noTrigger), 'has requiresItemCondition but no triggerOnInteract');
    const orphan = withCondition({}); delete lobby(orphan).objects.find(o => o.id === 'plain_pc').requiresItemCondition;
    assertHas(validatorIssues('check_engine_limits', orphan), 'has requiresItemConditionHint(Variants) but no requiresItemCondition');
    // a declared global passes
    const declared = withCondition({ requiresItemCondition: 'globalVars.declared_flag' }); declared.globalVariables = { declared_flag: false };
    assert.ok(!has(validatorIssues('check_engine_limits', declared), 'declared_flag'));
});

test('aim optional is a known objective field', { skip }, () => {
    const sc = clean();
    sc.objectives = [{ aimId: 'side', title: 'Side', status: 'active', order: 1, optional: true,
        tasks: [{ taskId: 't', title: 'T', type: 'collect_items', targetItems: ['x'], targetCount: 1, currentCount: 0, status: 'active' }] }];
    assert.ok(!has(validatorIssues('check_unknown_fields', sc), "'optional'"));
    assert.ok(!has(schemaErrors(sc), 'optional'), schemaErrors(sc).join('\n'));
    sc.objectives[0].optional = 'yes';
    assertHas(schemaErrors(sc), 'optional');
});

// apply-actions.js runs a `hint` action from triggerOnInteract; the schema's action list has it.
test('a hint action in triggerOnInteract passes the schema, and an unknown action type does not', { skip }, () => {
    const sc = withHintVariants([]);
    const pc = lobby(sc).objects.find(o => o.id === 'plain_pc');
    pc.triggerOnInteract.push({ type: 'hint', title: 'Planted', message: 'Clipped in behind the PC.' });
    assert.ok(!has(schemaErrors(sc), 'triggerOnInteract'), schemaErrors(sc).join('\n'));
    pc.triggerOnInteract.push({ type: 'no_such_action' });
    assertHas(schemaErrors(sc), 'triggerOnInteract');
});

// ---- owner claim q78: an owner whom nothing sends away (OwnerClaim.leave_route) ----

const NEVER_LEAVES = "whom nothing sends away from the post";

test('a tracked owner who never leaves the post is warned about, with a fix', { skip }, () => {
    const sc = clean();
    sc.disableAttacks = true;
    const out = warnings(issues(sc));
    assertHas(out, `sign-in PC 'jake_pc' is owned by 'jake', ${NEVER_LEAVES}`);
    assertHas(out, 'give the owner a need met somewhere else');
});

test('a knock-out that always locks is no route; one that can find the PC open is', { skip }, () => {
    let sc = clean();
    delete obj(sc, 'jake_pc').lockChance;
    obj(sc, 'jake_pc').locksScreenOnLeave = false;
    assert.ok(!has(warnings(issues(sc)), NEVER_LEAVES), 'locksScreenOnLeave false: a knock-out leaves it open');
    sc = clean();
    delete obj(sc, 'jake_pc').lockChance;
    npc(sc, 'jake').habits = { screen: { lockIfAwayOverSeconds: 20 } };
    assertHas(warnings(issues(sc)), NEVER_LEAVES);
});

test('each leave route keeps the never-leaves warning silent', { skip }, () => {
    const routes = {
        'a need source elsewhere': sc => lobby(sc).objects.push({ id: 'water', type: 'notes', name: 'Water', affordance: { satisfies: 'thirst' } }),
        "a colleague's phone": sc => {
            npc(sc, 'jake').answersPhones = true;
            lobby(sc).objects.push({ id: 'dana_phone', type: 'notes', name: 'Phone', deskPhone: true, owner: 'dana' });
        },
        'a print command': sc => { npc(sc, 'jake').eventMappings = [{ eventPattern: 'go', needs: { print: 'copier' } }]; },
        'an own print hook with a habits.print': sc => {
            obj(sc, 'jake_pc').affordance = { satisfies: 'thirst' };
            npc(sc, 'jake').onUse = { jake_pc: { revealOutput: ['copier'] } };
            npc(sc, 'jake').habits = { print: {} };
        },
        'an interest with an item and a place': sc => {
            npc(sc, 'jake').interests = { mail: 2 };
            lobby(sc).objects.push({ id: 'letter', type: 'notes', name: 'Letter', needsTag: 'mail', takeable: true },
                { id: 'tray', type: 'notes', name: 'Tray', affordance: { accepts: 'mail' } });
        }
    };
    for (const [label, edit] of Object.entries(routes)) {
        const sc = clean();
        sc.disableAttacks = true;
        edit(sc);
        assert.ok(!has(warnings(issues(sc)), NEVER_LEAVES), label);
    }
    // and the near misses still warn
    const misses = {
        'the only source is the own PC': sc => { obj(sc, 'jake_pc').affordance = { satisfies: 'thirst' }; },
        'the only source is private to somebody else': sc => {
            lobby(sc).objects.push({ id: 'water', type: 'notes', name: 'Water', private: true, owner: ['dana'], affordance: { satisfies: 'thirst' } });
        },
        'a needs set command and a droppable item for another need': sc => {
            npc(sc, 'jake').eventMappings = [{ eventPattern: 'go', needs: { set: { thirst: 90 } } }];
            lobby(sc).objects.push({ id: 'stapler', type: 'notes', name: 'Stapler', droppable: true, affordance: { satisfies: 'work' } });
        }
    };
    for (const [label, edit] of Object.entries(misses)) {
        const sc = clean();
        sc.disableAttacks = true;
        edit(sc);
        assertHas(warnings(issues(sc)), NEVER_LEAVES);
    }
});

// Review R2: B1, B2 and the cautious layer (a movement source the mirror does not model exactly)
test('droppable sources, social media prints and every cautious movement source keep the warning silent', { skip }, () => {
    const routes = {
        'B1: a droppable source outside needsRooms': sc => {
            npc(sc, 'jake').needsRooms = ['lobby'];
            sc.rooms.finance_office.objects = [{ id: 'water', type: 'notes', name: 'Water', droppable: true, takeable: true, affordance: { satisfies: 'thirst' } }];
        },
        'B2: a print hook on the own station used for social media': sc => {
            npc(sc, 'jake').needs = { social_media: { decayPerMin: 10, urgentAt: 40 } };
            npc(sc, 'jake').onUse = { jake_pc: { revealOutput: ['copier'] } };
            npc(sc, 'jake').habits = { print: {} };
        },
        'a patrol': sc => { npc(sc, 'jake').behavior = { patrol: { waypoints: [{ x: 2, y: 2 }] } }; },
        'a scripted move': sc => { npc(sc, 'jake').eventMappings = [{ eventPattern: 'alarm', patrolOverride: { targetTile: { x: 1, y: 1 } } }]; },
        'navigateToPlayer': sc => { npc(sc, 'jake').eventMappings = { seen: { knot: 'hi', navigateToPlayer: true } }; },
        'a patrol_mode ink tag': sc => { npc(sc, 'jake').storyPath = 'scenarios/ink/test-patrol-toggle.json'; },
        'a social media need': sc => { npc(sc, 'jake').needs.social_media = { decayPerMin: 10, urgentAt: 40 }; },
        'a station hook': sc => { npc(sc, 'jake').onUse = { jake_pc: { revealOutput: ['copier'] } }; },
        'an interest': sc => { npc(sc, 'jake').interests = { mail: 2 }; },
        'answersPhones with no colleague phone': sc => { npc(sc, 'jake').answersPhones = true; },
        'a habits.print': sc => { npc(sc, 'jake').habits = { print: { fetchAfterSeconds: [10, 20] } }; }
    };
    for (const [label, edit] of Object.entries(routes)) {
        const sc = clean();
        sc.disableAttacks = true;
        edit(sc);
        assert.ok(!has(warnings(issues(sc)), NEVER_LEAVES), label);
    }
});

// Review R3: no room or leash test refuses, a held, carried or revealed source counts, and an
// unreadable story allows
test('sources in any room, movable sources and an unreadable story keep the warning silent', { skip }, () => {
    const water = (extra = {}) => ({ id: 'water', type: 'notes', name: 'Water', affordance: { satisfies: 'thirst' }, ...extra });
    const routes = {
        'a fixed source outside needsRooms': sc => {
            npc(sc, 'jake').needsRooms = ['lobby'];
            sc.rooms.finance_office.objects = [water()];
        },
        'a source in a room the owner avoids': sc => {
            npc(sc, 'jake').needsAvoidRooms = ['finance_office'];
            sc.rooms.finance_office.objects = [water()];
        },
        'a source held by a colleague (knock-out drop)': sc => {
            npc(sc, 'jake').needsRooms = ['lobby'];
            npc(sc, 'dana').itemsHeld = [water()];
        },
        'a tagged source (carry drop)': sc => {
            npc(sc, 'jake').needsRooms = ['lobby'];
            sc.rooms.finance_office.objects = [water({ needsTag: 'bottle', takeable: true })];
        },
        'a reveal slot (outputOf)': sc => {
            npc(sc, 'jake').needsRooms = ['lobby'];
            sc.rooms.finance_office.objects = [water({ outputOf: 'copier' })];
        },
        'a storyPath that cannot be read': sc => { npc(sc, 'jake').storyPath = 'scenarios/no_such_scenario/ink/none.json'; }
    };
    for (const [label, edit] of Object.entries(routes)) {
        const sc = clean();
        sc.disableAttacks = true;
        edit(sc);
        assert.ok(!has(warnings(issues(sc)), NEVER_LEAVES), label);
    }
});

// Review R2 n4: the warning names check 10, so it fires only where check 10 is the reason
test('the never-leaves warning is silent where an earlier claim check refuses', { skip }, () => {
    const earlier = {
        'no account': sc => { delete npc(sc, 'jake').creds.username; },
        'the access list does not admit the owner': sc => { obj(sc, 'jake_pc').access = { roles: ['it'] }; },
        'a policy with autoLockMin 0': sc => { sc.policies.lax.autoLockMin = 0; }
    };
    for (const [label, edit] of Object.entries(earlier)) {
        const sc = clean();
        sc.disableAttacks = true;
        edit(sc);
        assert.ok(!has(warnings(issues(sc)), NEVER_LEAVES), label);
    }
});

test('the never-leaves warning judges the prepared data and skips a screen that always locks', { skip }, () => {
    // No lock field and no habit: every leave locks, so the claim is refused already
    let sc = clean();
    delete obj(sc, 'jake_pc').lockChance;
    assert.ok(!has(warnings(issues(sc)), NEVER_LEAVES), 'a screen that always locks');
    // An id-less source gets a stamped id at game creation, so the server sees it; judged on the
    // raw data it would be invisible and the owner would look as if they never left
    sc = clean();
    sc.disableAttacks = true;
    lobby(sc).objects.push({ type: 'notes', name: 'Water', affordance: { satisfies: 'thirst' } });
    assert.ok(!has(warnings(issues(sc)), NEVER_LEAVES), 'object ids stamped first');
});
