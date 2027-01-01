// scripts/validate_social/mail_readers.rb: phishTargets inRoom (who is seen reading what the
// player sends), and the schema's inRoom and readOn.
//
// Run with: node test/js/validator-mail-readers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

if (ruby.status !== 0 && process.env.CI) {
    test('ruby is available (required under CI)', () => {
        assert.fail('ruby not found: the validator tests cannot run, and CI must not skip them');
    });
}

function run(script, input) {
    const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(input), maxBuffer: 64 << 20 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

// Only this file's issues; the fixture is not a whole scenario
const lint = j => run(`require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    out = ValidateSocial.check(JSON.parse($stdin.read), repo_root: ${JSON.stringify(root)}, valid_item_types: nil)
    puts JSON.generate(out)`, j).filter(s => s.includes('MAIL READERS'));

const scenario = () => ({
    rooms: {
        office: {
            npcs: [
                { id: 'ann', npcType: 'person', needs: { hunger: {} } },
                { id: 'jo', npcType: 'person', needs: { hunger: {} } },
                { id: 'bo', npcType: 'person' },
                { id: 'record', npcType: 'person', accountOnly: true, needs: { hunger: {} } },
                { id: 'handler', npcType: 'phone' }
            ]
        }
    },
    social: {
        characters: { jo: { emailReplyDelay: 40, channels: { email: 'record', person: 'jo' } } },
        phishTargets: [{ id: 'ann_mail', inRoom: 'ann' }, { id: 'jo_mail', character: 'jo', inRoom: 'jo' }]
    }
});
const withTarget = (extra, change) => {
    const j = scenario();
    j.social.phishTargets = [{ id: 't', ...extra }];
    change?.(j);
    return j;
};

test('a correct link raises nothing', { skip }, () => {
    assert.deepEqual(lint(scenario()), []);
});

test('silent without inRoom, whatever else is wrong', { skip }, () => {
    assert.deepEqual(lint(withTarget({ emailReplyDelay: 1, character: 'jo' })), []);
});

for (const [name, id] of [['an unknown id', 'nobody'], ['an account-only record', 'record'], ['a phone NPC', 'handler']]) {
    test(`error: inRoom is ${name}`, { skip }, () => {
        const got = lint(withTarget({ inRoom: id }));
        assert.equal(got.length, 1);
        assert.match(got[0], /ERROR.*names no person NPC in any room/);
    });
}

test("error: a character target's inRoom differs from channels.person", { skip }, () => {
    const got = lint(withTarget({ character: 'jo', inRoom: 'ann' }));
    assert.equal(got.length, 1);
    assert.match(got[0], /ERROR.*differs from character 'jo' channels\.person/);
});

test('warning: the NPC has no needs', { skip }, () => {
    const got = lint(withTarget({ inRoom: 'bo' }));
    assert.equal(got.length, 1);
    assert.match(got[0], /has no needs/);
    assert.doesNotMatch(got[0], /ERROR/);
});

test('warning when no read could ever show, from the target delay for a data-only target', { skip }, () => {
    const got = lint(withTarget({ inRoom: 'ann', emailReplyDelay: 5 }));
    assert.equal(got.length, 1);
    assert.match(got[0], /reply delay of 5 s .* more than 5 s/);
    assert.doesNotMatch(got[0], /ERROR/);
    assert.deepEqual(lint(withTarget({ inRoom: 'ann', emailReplyDelay: 6 })), []);
});

test("the same warning uses the character's delay for a character target", { skip }, () => {
    const short = j => { j.social.characters.jo.emailReplyDelay = 4; };
    assert.match(lint(withTarget({ character: 'jo', inRoom: 'jo', emailReplyDelay: 30 }, short))[0], /reply delay of 4 s/);
    assert.deepEqual(lint(withTarget({ character: 'jo', inRoom: 'jo', emailReplyDelay: 1 })), []);
});

const noPhone = (objects, npc = {}) => j => {
    Object.assign(j.rooms.office.npcs[0], { phone: false, ...npc });
    j.rooms.office.objects = objects;
};
const pc = { type: 'pc', id: 'ann_pc', workstation: true };

for (const [name, change] of [
    ['no needsHome', noPhone([pc])],
    ['a needsHome that is no computer', noPhone([{ type: 'chair', id: 'seat' }], { needsHome: 'seat' })],
    ['a needsHome naming nothing', noPhone([pc], { needsHome: 'gone_pc' })]
]) {
    test(`warning: phone false and ${name}`, { skip }, () => {
        const got = lint(withTarget({ inRoom: 'ann' }, change));
        assert.equal(got.length, 1);
        assert.match(got[0], /no computer of their own.*never seen reading/);
    });
}

test('phone false with their own computer is fine, unless readOn is phone', { skip }, () => {
    const own = noPhone([pc], { needsHome: 'ann_pc' });
    assert.deepEqual(lint(withTarget({ inRoom: 'ann' }, own)), []);
    const got = lint(withTarget({ inRoom: 'ann', readOn: 'phone' }, own));
    assert.equal(got.length, 1);
    assert.match(got[0], /readOn is "phone".*never seen reading/);
});

test('warning: readOn without inRoom', { skip }, () => {
    const got = lint(withTarget({ readOn: 'phone' }));
    assert.equal(got.length, 1);
    assert.match(got[0], /readOn does nothing without inRoom/);
    const both = scenario();
    both.social.phishTargets.push({ id: 'stray', readOn: 'phone' });
    assert.equal(lint(both).length, 1);
});

test('the schema takes inRoom and readOn "phone" on a phish target, and no other readOn', { skip }, () => {
    const targets = [{ id: 'a', inRoom: 'ann' }, { id: 'b', inRoom: 'ann', readOn: 'phone' }, { id: 'c', inRoom: 'ann', readOn: 'pc' }];
    const counts = run(`require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}; require 'json-schema'
        schema = JSON.parse(File.read(${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))
        sub = { '$ref' => '#/definitions/socialPhishTarget', 'definitions' => schema['definitions'] }
        puts JSON.generate(JSON.parse($stdin.read).map { |t| JSON::Validator.fully_validate(sub, t, strict: false).size })`, targets);
    assert.deepEqual(counts.map(n => n > 0), [false, false, true]);
});

// ── ordinary contacts ───────────────────────────────────────────────────────
const withContact = (extra, change) => {
    const j = scenario();
    j.social.mailClient = { contacts: [{ id: 'c', ...extra }] };
    change?.(j);
    return j;
};
const only = (j, re) => { const got = lint(j); assert.equal(got.length, 1, got.join('\n')); assert.match(got[0], re); };

test('contacts: a correct link raises nothing, own or shared with the target', { skip }, () => {
    assert.deepEqual(lint(withContact({ inRoom: 'ann' })), []);
    assert.deepEqual(lint(withContact({ inRoom: 'ann', targetId: 'ann_mail', npc: 'ann' })), []);
    assert.deepEqual(lint(withContact({ targetId: 'ann_mail', npc: 'ann_mail_record' })), []);
    assert.deepEqual(lint(withContact({ npc: 'ann' })), [], 'no automatic link, no check');
});

test('contacts: the errors', { skip }, () => {
    only(withContact({ inRoom: 'record' }), /ERROR.*names no person NPC/);
    only(withContact({ inRoom: 'ann', npc: 'jo' }), /ERROR.*differs from its npc 'jo'/);
    only(withContact({ inRoom: 'jo', targetId: 'ann_mail' }), /ERROR.*differs from phishTargets 'ann_mail'.*"ann"/);
    only(withContact({ inRoom: 'ann', targetId: 'ann_mail' }, j => { delete j.social.phishTargets[0].inRoom; }),
        /ERROR.*\(nil\); set it on the target, which covers the contact too/);
});

test('contacts: the warnings', { skip }, () => {
    only(withContact({ inRoom: 'bo' }), /contacts 'c': 'bo' has no needs/);
    only(withContact({ inRoom: 'ann', replyDelaySeconds: 5 }), /reply delay of 5 s/);
    only(withContact({ inRoom: 'ann', emailRecord: { replyDelaySeconds: 4 } }), /reply delay of 4 s/);
    assert.deepEqual(lint(withContact({ inRoom: 'ann', replyDelaySeconds: 9, emailRecord: { replyDelaySeconds: 4 } })), []);
    only(withContact({ inRoom: 'ann', readOn: 'phone' }, j => { noPhone([])(j); j.social.phishTargets = []; }), /never seen reading/);
    only(withContact({ readOn: 'phone' }), /readOn does nothing without inRoom/);
    only(withContact({ readOn: 'phone', targetId: 'ann_mail' }), /readOn belongs on phishTargets 'ann_mail'/);
    only(withContact({ inRoom: 'ann', readOn: 'phone', targetId: 'ann_mail' }), /readOn belongs on phishTargets 'ann_mail'.*reads its link/);
    assert.deepEqual(lint(withContact({ inRoom: 'ann', targetId: 'nobody_mail' })), [], 'a missing target has its own check');
});

test('contacts are checked when no target is linked', { skip }, () => {
    only(withContact({ inRoom: 'nobody' }, j => { j.social.phishTargets = []; }), /names no person NPC/);
});

test('the schema takes inRoom and readOn "phone" on a contact, and no other readOn', { skip }, () => {
    const contacts = [{ id: 'a', inRoom: 'ann' }, { id: 'b', inRoom: 'ann', readOn: 'phone' }, { id: 'c', inRoom: 'ann', readOn: 'pc' }];
    const counts = run(`require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}; require 'json-schema'
        schema = JSON.parse(File.read(${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))
        name = schema['definitions'].find { |_, d| d.dig('properties', 'judgedWhen') }.first
        sub = { '$ref' => "#/definitions/#{name}", 'definitions' => schema['definitions'] }
        puts JSON.generate(JSON.parse($stdin.read).map { |c| JSON::Validator.fully_validate(sub, c, strict: false).size })`, contacts);
    assert.deepEqual(counts.map(n => n > 0), [false, false, true]);
});
