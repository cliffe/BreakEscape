// scripts/validate_access_work.rb, sub-slice C (ACCESS_MODEL_SLICE_9_2_PLAN.md 8 and 10): social
// media feeds. One fixture per error and warning, a clean fixture that raises none, and the
// posting schedule in the work report.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function run(scenario, fn = 'check') {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(ValidateAccessWork.${fn}(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const issues = s => run(s, 'check');
const errors = list => list.filter(s => s.startsWith('❌'));
const warnings = list => list.filter(s => s.startsWith('⚠️'));
const assertHas = (list, frag) => assert.ok(list.some(s => s.includes(frag)), `expected "${frag}" in:\n${list.join('\n')}`);
const assertLacks = (list, frag) => assert.ok(!list.some(s => s.includes(frag)), `did not expect "${frag}" in:\n${list.join('\n')}`);

function clean() {
    return {
        startRoom: 'lobby',
        chatter: { social_blocked: ['Blocked. Of course.'] },
        policies: { no_social: { social: 'blocked' }, lax: { social: 'allowed' } },
        social: {
            intelFacts: {
                jake_office: { label: 'Office', subject: 'jake', text: 'Jake Brooks works in the finance office.' },
                jake_pet_name: { label: 'Pet', subject: 'jake', text: 'Jake Brooks has a dog called Biscuit.' }
            },
            osint: { sites: [
                { id: 'friendface', type: 'social', name: 'Friendface', profiles: [
                    { person: 'jake', name: 'Jake Brooks', posts: [{ id: 'jake_authored', text: 'Finance office, third floor.', fact: 'jake_office' }] }
                ] },
                { id: 'corp', type: 'company-site', pages: [] }
            ] }
        },
        rooms: {
            lobby: {
                type: 'room_office',
                objects: [{ id: 'jake_pc', type: 'pc', name: 'PC', locked: true, lockType: 'login', policy: 'no_social',
                    affordance: { satisfies: 'work', useSeconds: 5 } }],
                npcs: [{
                    id: 'jake', displayName: 'Jake', npcType: 'person', needsHome: 'jake_pc', needsDeferMin: 0.5,
                    creds: { username: 'jbrooks', password: 'Biscuit1998!' },
                    needs: { social_media: { decayPerMin: 60, urgentAt: 40, initial: 50 } },
                    feed: { site: 'friendface', person: 'jake', posts: [
                        { id: 'jake_post_1', text: 'Biscuit turns 5 today! Best boy.', fact: 'jake_pet_name' },
                        { id: 'jake_post_2', text: 'Back from Crete, three hundred emails waiting.' }
                    ] },
                    itemsHeld: [{ type: 'phone_friendface', id: 'jake_phone', name: "Jake's phone", takeable: true, owner: 'jake' }],
                    // Jake offers his phone (review R2 m2): the give is in his record, as no story file is read here
                    eventMappings: [{ eventPattern: 'global_variable_changed:lend_phone', action: 'give_item:phone_friendface' }]
                }]
            }
        }
    };
}
const jake = s => s.rooms.lobby.npcs[0];
// "phone": false, and so no Friendface phone to hold (q35)
const noPhone = s => { jake(s).phone = false; delete jake(s).itemsHeld; };

test('social: a clean fixture raises nothing', { skip }, () => {
    assert.deepEqual(issues(clean()), []);
});

test('social: the feed site and person must resolve (a social site, a profile on it); feed.posts must be a list', { skip }, () => {
    let s = clean(); jake(s).feed.site = 'nowhere';
    assertHas(errors(issues(s)), "feed.site 'nowhere' names no social.osint site");
    s = clean(); jake(s).feed.site = 'corp';
    assertHas(errors(issues(s)), 'a feed needs a social site');
    s = clean(); jake(s).feed.person = 'lena';
    assertHas(errors(issues(s)), "feed.person 'lena' is no profile");
    s = clean(); jake(s).feed = [{ id: 'x', text: 'a bare list of posts' }];
    assertHas(errors(issues(s)), 'not a bare list');
});

test('social: post ids must be unique against social.osint and other feeds; a fact must exist; an id is required', { skip }, () => {
    let s = clean(); jake(s).feed.posts[1].id = 'jake_authored';
    assertHas(errors(issues(s)), "id 'jake_authored' is also a post or block id in social.osint");
    s = clean(); jake(s).feed.posts[1].id = 'jake_post_1';
    assertHas(errors(issues(s)), "is also jake's feed post id");
    s = clean(); jake(s).feed.posts[1].fact = 'no_such_fact';
    assertHas(errors(issues(s)), "fact 'no_such_fact' names no social.intelFacts entry");
    s = clean(); delete jake(s).feed.posts[1].id;
    assertHas(errors(issues(s)), 'needs an id');
});

test('social: a feed fact granted anywhere else is an error; a readiness slot holding its id is fine', { skip }, () => {
    let s = clean(); s.social.osint.sites[0].profiles[0].posts.push({ id: 'dup', text: 'Look at my dog, everyone!', fact: 'jake_pet_name' });
    assertHas(errors(issues(s)), "feed fact 'jake_pet_name' is also named at social/osint/sites[0]/profiles[0]/posts[1]/fact");
    s = clean(); s.rooms.lobby.objects.push({ id: 'note', type: 'notes', onRead: [{ type: 'grant_fact', fact: 'jake_pet_name' }] });
    assertHas(errors(issues(s)), "feed fact 'jake_pet_name' is also named at rooms/lobby/objects[1]/onRead[0]/fact");
    for (const facts of [['other', 'jake_pet_name'], 'jake_pet_name', { jake_pet_name: true }]) {
        s = clean(); s.rooms.lobby.objects.push({ id: 'note', type: 'notes', onRead: [{ type: 'grant_facts', facts }] });
        assertHas(errors(issues(s)), "feed fact 'jake_pet_name' is also named at rooms/lobby/objects[1]/onRead[0]/facts");
    }
    // a cell of a deduction case: the server turns these grants into routes, but not a plain mention
    s = clean(); s.social.deduction = { suspects: [] }; s.social.intelFacts.jake_pet_name.deduction = { suspect: 'jake', clue: 'dog' };
    s.rooms.lobby.objects.push({ id: 'note', type: 'notes', triggerOnInteract: [{ type: 'grant_fact', fact: 'jake_pet_name' }, { type: 'grant_facts', facts: ['jake_pet_name'] }] });
    assertLacks(errors(issues(s)), "feed fact 'jake_pet_name' is also named at");
    s.rooms.lobby.objects.push({ id: 'doc', type: 'notes', fields: [{ fact: 'jake_pet_name' }] });
    assertHas(errors(issues(s)), "feed fact 'jake_pet_name' is also named at rooms/lobby/objects[2]/fields[0]/fact");
    s = clean(); s.social.calls = { jake_call: { grants: { intel: ['jake_pet_name'] } } };
    assertHas(errors(issues(s)), 'calls/jake_call/grants/intel');
    s = clean(); s.social.intelBoard = { readinessSlots: [{ target: 'jake', needsIntel: ['jake_pet_name'] }] };
    assert.deepEqual(errors(issues(s)), []);
});

test('social: a password in a feed post, a feed fact or a chatter line is an error', { skip }, () => {
    let s = clean(); jake(s).feed.posts[1].text = 'My password is Biscuit1998! do not tell';
    assertHas(errors(issues(s)), "jake.feed.posts[1].text contains jake's password");
    s = clean(); s.social.intelFacts.jake_pet_name.text = 'He logs in with Biscuit1998! every day.';
    assertHas(errors(issues(s)), "social.intelFacts.jake_pet_name.text contains jake's password");
    s = clean(); s.chatter.social_blocked = ['Blocked. Biscuit1998! does not even work here.'];
    assertHas(errors(issues(s)), "chatter.social_blocked contains jake's password");
});

test('social: no phone, no workstation home and no source is an error; a workstation home is enough', { skip }, () => {
    const s = clean();
    noPhone(s);
    jake(s).needsHome = { room: 'lobby', x: 2, y: 2 };
    assertHas(errors(issues(s)), 'no workstation for a home and no object whose affordance.satisfies social_media');
    jake(s).needsHome = 'jake_pc';
    assert.deepEqual(errors(issues(s)), []);
});

test('review C R1 M2: "phone": false with only a blocked own PC and no borrow warns: the need is never met', { skip }, () => {
    let s = clean(); noPhone(s);
    assertHas(warnings(issues(s)), "its only source is its own workstation 'jake_pc', whose policy blocks social media");
    s = clean(); noPhone(s); s.rooms.lobby.objects[0].policy = 'lax';
    assertLacks(warnings(issues(s)), 'its only source is its own workstation');
    s = clean(); noPhone(s); jake(s).workarounds = [{ at: 50, do: 'borrow_session', pc: 'kiosk' }];
    assertLacks(warnings(issues(s)), 'its only source is its own workstation');
    s = clean();
    assertLacks(warnings(issues(s)), 'its only source is its own workstation');
});

test('q33 review R1 m3: "phone": false, social only, at a maxAttempts sign-in PC wants a station_fail or work_fail line', { skip }, () => {
    const lockable = () => {
        const s = clean(); noPhone(s);
        s.policies.locking = { social: 'allowed', maxAttempts: 3 };
        s.rooms.lobby.objects[0].policy = 'locking';
        return s;
    };
    let s = lockable();
    assertHas(warnings(issues(s)), 'jake can fail social media with its account being locked out at its station, but no station_fail');
    s = lockable(); s.chatter.station_fail = ['Locked out again.'];
    assertLacks(warnings(issues(s)), 'can fail social media with');
    s = lockable(); s.chatter.work_fail = ['Nothing works today.'];
    assertLacks(warnings(issues(s)), 'can fail social media with');
    s = lockable(); delete jake(s).phone;
    assertLacks(warnings(issues(s)), 'can fail social media with');
    s = clean(); noPhone(s); s.rooms.lobby.objects[0].policy = 'lax';
    assertLacks(warnings(issues(s)), 'can fail social media with');
});

test('social: needsDeferMin under 0.5 warns with "phone": false and not with a phone', { skip }, () => {
    const s = clean();
    jake(s).needsDeferMin = 0.2;
    assertLacks(warnings(issues(s)), 'needsDeferMin');
    noPhone(s);
    assertHas(warnings(issues(s)), 'needsDeferMin 0.2');
});

test('social: a blocking policy with no phone wants a social_blocked line', { skip }, () => {
    const s = clean();
    noPhone(s);
    s.chatter = {};
    assertHas(warnings(issues(s)), 'no social_blocked line');
    s.chatter = { social_blocked: ['Blocked. Of course.'] };
    assertLacks(warnings(issues(s)), 'no social_blocked line');
});

test('social: short text and text inside another shipped string warn; a feed with no need warns', { skip }, () => {
    let s = clean(); jake(s).feed.posts[1].text = 'Crete!';
    assertHas(warnings(issues(s)), 'jake.feed.posts[1].text is under 12 characters');
    s = clean(); s.social.intelFacts.jake_pet_name.text = 'Has a dog.';
    assertHas(warnings(issues(s)), 'social.intelFacts.jake_pet_name.text is under 12 characters');
    s = clean(); s.rooms.lobby.objects.push({ id: 'card', type: 'notes', text: 'Pinned up: Biscuit turns 5 today! Best boy. (from his feed)' });
    assertHas(warnings(issues(s)), 'jake.feed.posts[0].text occurs inside another string that ships');
    s = clean(); s.rooms.lobby.objects.push({ id: 'card', type: 'notes', text: 'Back from Crete, three hundred emails waiting.' });
    assertHas(warnings(issues(s)), 'jake.feed.posts[1].text occurs inside another string that ships');
    s = clean(); delete jake(s).needs;
    assertHas(errors(issues(s)), 'has a feed but no social_media need');
    // Review C R1 m1: an error when a post names a fact (the feed hides it); a warning otherwise
    s = clean(); delete jake(s).needs; jake(s).feed.posts.forEach((p) => delete p.fact);
    assertHas(warnings(issues(s)), 'has a feed but no social_media need');
    assertLacks(errors(issues(s)), 'has a feed but no social_media need');
});

test('social: a high-awareness poster warns unless the post is deliberate', { skip }, () => {
    const s = clean();
    jake(s).awareness = 'high';
    assertHas(warnings(issues(s)), "carries the fact 'jake_pet_name' but jake's awareness is high");
    jake(s).feed.posts[0].deliberate = true;
    assertLacks(warnings(issues(s)), 'awareness is high');
});

test('social: a guard with challengeOnSight, the need and a phone is walkable once a period', { skip }, () => {
    const s = clean();
    jake(s).los = { enabled: true, challengeOnSight: { event: 'player_in_view_near:jake' } };
    assertHas(warnings(issues(s)), 'can be walked past once every period of the need (about every 60 s)');
    noPhone(s);
    assertLacks(warnings(issues(s)), 'walked past');
});

test('social: the report gives each feed its posting schedule and the server floor', { skip }, () => {
    const lines = run(clean(), 'report_lines');
    const line = lines.find(l => l.startsWith('ℹ️ Feed jake'));
    assert.ok(line, lines.join('\n'));
    assert.match(line, /2 posts; first urgent at 10 s, then about every 80 s; posts expected at about 0:30, 1:50/);
    assert.match(line, /Server floor 51 s/);
});

test('social: the needs validator counts the own workstation as a social_media source with "phone": false', { skip }, () => {
    const s = clean();
    noPhone(s);
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(ValidateNpcNeeds.check(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], { input: JSON.stringify(s), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    const list = JSON.parse(r.stdout.trim().split('\n').pop());
    assertLacks(list, "need 'social_media' has no object");
    jake(s).needsHome = { room: 'lobby', x: 2, y: 2 };
    const r2 = rubySync(['-e', script], { input: JSON.stringify(s), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assertHas(JSON.parse(r2.stdout.trim().split('\n').pop()), "need 'social_media' has no object");
});

test('social: the needs timing line takes socialUse restores at the own PC (default 60)', { skip }, () => {
    const s = clean();
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(ValidateNpcNeeds.check(JSON.parse(STDIN.read)))`;
    const need = (sc) => {
        const r = rubySync(['-e', script], { input: JSON.stringify(sc), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
        assert.equal(r.status, 0, r.stderr);
        return JSON.parse(r.stdout.trim().split('\n').pop()).find(l => l.includes('NPC needs jake.social_media'));
    };
    assert.match(need(s), /P = 1\.0 min between uses \(via 'jake_pc', restores 60\)/);
    jake(s).socialUse = { restores: 30 };
    assert.match(need(s), /P = 0\.5 min between uses \(via 'jake_pc', restores 30\)/);
});

test('social: a feed post is its fact\'s granting element in the OSINT lint; its source names the post', { skip }, () => {
    const lint = (sc) => {
        const script = `require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
          puts JSON.generate(ValidateSocial.check(JSON.parse(STDIN.read), repo_root: ${JSON.stringify(root)}))`;
        const r = rubySync(['-e', script], { input: JSON.stringify(sc), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
        assert.equal(r.status, 0, r.stderr);
        return JSON.parse(r.stdout.trim().split('\n').pop());
    };
    const s = clean();
    s.globalVariables = { se_osint_state: {}, se_intel_jake_office: false, se_intel_jake_pet_name: false };
    s.social.intelFacts.jake_office.source = 'jake_authored';
    s.social.intelFacts.jake_pet_name.source = 'jake_post_1';
    assertLacks(lint(s), 'jake_pet_name');
    s.social.intelFacts.jake_pet_name.source = 'jake_post_2';
    assertHas(lint(s), "fact 'jake_pet_name' source \"jake_post_2\" must equal the id of the element that grants it ('jake_post_1')");
    jake(s).feed.posts[0].fact = null;
    assertHas(lint(s), "fact 'jake_pet_name' is granted by nothing");
    // Review C R1 m1: a post of an NPC with no social_media need is never served, so it grants nothing
    const t = clean();
    t.globalVariables = { se_osint_state: {}, se_intel_jake_office: false, se_intel_jake_pet_name: false };
    t.social.intelFacts.jake_office.source = 'jake_authored';
    t.social.intelFacts.jake_pet_name.source = 'jake_post_1';
    delete jake(t).needs;
    assertHas(lint(t), "fact 'jake_pet_name' is granted by nothing");
});

// q35 (FRIENDFACE_PHONE_ITEM_PLAN.md section 3): Friendface phone items
test('phone: an NPC that posts from a phone must hold its Friendface phone; a "phone": false NPC needs none', { skip }, () => {
    let s = clean(); delete jake(s).itemsHeld;
    assertHas(errors(issues(s)), 'jake posts from a phone');
    s = clean(); delete jake(s).itemsHeld; jake(s).phone = false;
    jake(s).needsHome = 'jake_pc'; s.policies.no_social.social = 'allowed';
    assertLacks(issues(s), 'posts from a phone');
});

test('phone: owner must name the NPC holding it, which has a phone; one each; site only on the player\'s own', { skip }, () => {
    let s = clean(); jake(s).itemsHeld[0].owner = 'nobody';
    assertHas(errors(issues(s)), "owner 'nobody' names no room NPC");
    s = clean(); s.rooms.lobby.objects.push({ type: 'phone_friendface', id: 'loose', name: 'Loose phone', takeable: true, owner: 'jake' });
    assertHas(errors(issues(s)), "is not in jake's itemsHeld");
    s = clean(); jake(s).itemsHeld.push({ type: 'phone_friendface', id: 'jake_phone_2', name: 'Spare', takeable: true, owner: 'jake' });
    assertHas(errors(issues(s)), 'holds 2 Friendface phones');
    s = clean(); jake(s).phone = false;
    assertHas(errors(issues(s)), 'who is "phone": false');
    s = clean(); jake(s).itemsHeld[0].site = 'friendface';
    assertHas(errors(issues(s)), 'only the player\'s own phone');
});

// Ops showcase: the documented shape (docs/ACCESS_AND_NETWORKS.md, "Ways to hold a device"; NPC
// left-behind items, npc-needs.js leftBehindItems): an owned phone that is a room object and that
// its owner leaves behind on a desk (leftBehindChance, with its revealOnGlobal), no itemsHeld entry.
test('phone: an owned phone left behind on a desk (room object, leftBehindChance, revealOnGlobal) is accepted', { skip }, () => {
    const s = clean(); delete jake(s).itemsHeld;
    s.rooms.lobby.objects.push({ type: 'phone_friendface', id: 'jake_phone', name: "Jake's phone", takeable: true, owner: 'jake',
        leftBehindChance: 0.5, revealOnGlobal: 'jake_phone_left' });
    const list = issues(s);
    assertLacks(errors(list), "is not in jake's itemsHeld");
    assertLacks(errors(list), 'posts from a phone');
    assert.deepEqual(errors(list), []);
});

test('phone: every other owned phone placed as a room object is still refused', { skip }, () => {
    const base = () => { const s = clean(); delete jake(s).itemsHeld; return s; };
    const phone = extra => ({ type: 'phone_friendface', id: 'jake_phone', name: "Jake's phone", takeable: true, owner: 'jake', ...extra });
    // no leftBehindChance at all
    let s = base(); s.rooms.lobby.objects.push(phone({}));
    assertHas(errors(issues(s)), "is not in jake's itemsHeld");
    // leftBehindChance of zero never leaves it behind
    s = base(); s.rooms.lobby.objects.push(phone({ leftBehindChance: 0, revealOnGlobal: 'g' }));
    assertHas(errors(issues(s)), "is not in jake's itemsHeld");
    // no revealOnGlobal: the engine never treats it as a left-behind slot
    s = base(); s.rooms.lobby.objects.push(phone({ leftBehindChance: 0.5 }));
    assertHas(errors(issues(s)), "is not in jake's itemsHeld");
    // inside a container: the engine looks only at room objects
    s = base(); s.rooms.lobby.objects.push({ id: 'drawer', type: 'safe', name: 'Drawer', contents: [phone({ leftBehindChance: 0.5, revealOnGlobal: 'g' })] });
    assertHas(errors(issues(s)), "is not in jake's itemsHeld");
    // the left-behind shape does not excuse a bad owner
    s = base(); s.rooms.lobby.objects.push(phone({ owner: 'nobody', leftBehindChance: 0.5, revealOnGlobal: 'g' }));
    assertHas(errors(issues(s)), "owner 'nobody' names no room NPC");
});

test('phone: the player\'s own phone may be anywhere; its site must be a social site', { skip }, () => {
    let s = clean(); s.startItemsInInventory = [{ type: 'phone_friendface', id: 'mine', name: 'Your phone' }];
    assert.deepEqual(errors(issues(s)), []);
    s.startItemsInInventory[0].site = 'corp';
    assertHas(errors(issues(s)), "site 'corp' names no social osint site");
    s.startItemsInInventory[0].site = 'friendface';
    assert.deepEqual(errors(issues(s)), []);
});

// Format 2 note: the old "phoneOf on another type warns" sub-case is dropped. phoneOf is retired to
// the single `owner` field, which is meaningful on any object kind, so the warning no longer exists;
// the retired-key error for phoneOf is covered in validator-retired-keys.test.mjs.
test('phone (review R1 m3, m4, n1): an NPC phone must be takeable and have an id; a phone needs a social site', { skip }, () => {
    let s = clean(); delete jake(s).itemsHeld[0].takeable;
    assertHas(errors(issues(s)), 'is not "takeable": true');
    s = clean(); delete jake(s).itemsHeld[0].id;
    assertHas(errors(issues(s)), 'needs an id');
    s = clean(); s.social.osint.sites = s.social.osint.sites.filter((x) => x.type !== 'social');
    assertHas(errors(issues(s)), 'has no social osint site');
    assert.deepEqual(issues(clean()), []);
});

test('phone (review R2 m2, R3 m1): an NPC phone no give offers is an info line, or an error when the NPC is koImmune', { skip }, () => {
    const msg = 'a KO drop is the only way to obtain it';
    const never = 'is koImmune or nonCombatant, so the player can never obtain it';
    const infos = list => list.filter(x => x.startsWith('ℹ️'));
    let s = clean(); delete jake(s).eventMappings;
    assertHas(infos(issues(s)), msg);
    assert.deepEqual(warnings(issues(s)), []);
    assert.deepEqual(errors(issues(s)), []);
    s = clean(); delete jake(s).eventMappings; jake(s).koImmune = true;
    assertHas(errors(issues(s)), never);
    assertLacks(issues(s), msg);
    s = clean(); jake(s).koImmune = true;
    assertLacks(issues(s), never);
    // A give_npc_inventory_items that filters the phone out is no offer; one that names it, or no filter, is
    s = clean(); jake(s).eventMappings[0].action = 'give_npc_inventory_items:keycard';
    assertHas(infos(issues(s)), msg);
    s = clean(); jake(s).eventMappings[0].action = 'give_npc_inventory_items:keycard,phone_friendface';
    assertLacks(issues(s), msg);
    s = clean(); jake(s).eventMappings[0].action = 'give_npc_inventory_items';
    assertLacks(issues(s), msg);
    // Review R3 n1: the engine trims around the colon, so a spaced tag gives too
    s = clean(); jake(s).eventMappings[0].action = 'give_item : phone_friendface';
    assertLacks(issues(s), msg);
    // The story is read too: the test scenario's Jake gives his phone in his ink
    s = clean(); delete jake(s).eventMappings; jake(s).storyPath = 'scenarios/test_access_social/ink/jake.json';
    assertLacks(issues(s), msg);
    s = clean(); delete jake(s).eventMappings; jake(s).storyPath = 'scenarios/test_access_social/ink/staff.json';
    assertHas(infos(issues(s)), msg);
});

test('phone (review R3 n4): an uncompiled .ink story is read with its INCLUDEs', { skip }, () => {
    const dir = mkdtempSync(join(tmpdir(), 'ff-include-'));
    writeFileSync(join(dir, 'main.ink'), 'INCLUDE parts/give.ink\n=== start ===\nHello.\n-> END\n');
    mkdirSync(join(dir, 'parts'));
    writeFileSync(join(dir, 'parts/give.ink'), '=== lend ===\nHere. #give_item:phone_friendface\n-> END\n');
    try {
        const s = clean(); delete jake(s).eventMappings; jake(s).storyPath = join(dir, 'main.ink');
        assertLacks(issues(s), 'a KO drop is the only way to obtain it');
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});

test('phone (review R3 n2): a JSON give_item action that carries a Friendface phone is an error', { skip }, () => {
    const s = clean();
    s.timers = [{ id: 't1', atSeconds: 5, actions: [{ type: 'give_item', item: { type: 'phone_friendface', name: 'Phone' } }] }];
    assertHas(errors(issues(s)), 'Give a phone with an ink tag');
    assertLacks(issues(clean()), 'Give a phone with an ink tag');
});

test('phone (review R2 n4): two Friendface phones sharing an id are an error', { skip }, () => {
    const s = clean();
    s.rooms.lobby.objects.push({ type: 'phone_friendface', id: 'jake_phone', name: 'Your phone', takeable: true });
    assertHas(errors(issues(s)), "Friendface phone id 'jake_phone' is used by 2 phones");
});
