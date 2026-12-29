// scripts/validate_found_codes.rb check_found_codes (captured passwords button, plan section 5):
// codeFoundIn on PIN and password locks. One fixture per error and warning, a clean one, and no
// message quoting a code.
// Run with: node test/js/validator-found-codes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

const PIN = '7392';
const WORD = 'Teal-Heron-58';

function issues(scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_found_codes.rb'))}
      puts JSON.generate(check_found_codes(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], {
        input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }
    });
    assert.equal(r.status, 0, r.stderr);
    const list = JSON.parse(r.stdout.trim().split('\n').pop());
    list.forEach(line => [PIN, WORD].forEach(code => assert.ok(!line.includes(code), `message quotes a code: ${line}`)));
    return list;
}
const assertOne = (list, mark, frag) => {
    assert.equal(list.length, 1, list.join('\n'));
    assert.ok(list[0].startsWith(mark) && list[0].includes(frag), list[0]);
};
const assertError = (list, frag) => assertOne(list, '❌', frag);
const assertWarning = (list, frag) => assertOne(list, '⚠️', frag);

const note = (id, text, extra = {}) => ({ id, type: 'notes', name: id, readable: true, takeable: true, text, ...extra });

function clean() {
    return {
        startRoom: 'office',
        startItemsInInventory: [note('brief', `Kit cupboard: ${PIN}.`)],
        rooms: {
            office: {
                type: 'room_office',
                objects: [
                    { id: 'safe', type: 'safe', locked: true, lockType: 'pin', requires: PIN, codeFoundIn: ['card', 'brief'] },
                    note('card', `Safe code ${PIN}`, { takeable: false, addToNotes: false }),
                    { id: 'drawer', type: 'bin', contents: [note('slip', `Cabinet password: ${WORD}`)] },
                    { id: 'cabinet', type: 'safe', locked: true, lockType: 'password', requires: WORD,
                      codeFoundIn: ['slip', 'held_memo', 'sam_held_1'] }
                ],
                npcs: [{ id: 'sam', npcType: 'person', itemsHeld: [
                    note('held_memo', `It is ${WORD}.`), { type: 'notes', name: 'memo', text: WORD }] }]
            },
            store: { type: 'room_office', locked: true, lockType: 'pin', requires: PIN, codeFoundIn: ['card'], objects: [] }
        }
    };
}
const obj = (sc, id) => sc.rooms.office.objects.find(o => o.id === id);

test('a clean scenario raises nothing, and so does one with no codeFoundIn', { skip }, () => {
    assert.deepEqual(issues(clean()), []);
    assert.deepEqual(issues({ rooms: { a: { objects: [{ id: 's', lockType: 'pin', requires: PIN }] } } }), []);
});

test('codeFoundIn on a lock of another kind, or with no code, is an error', { skip }, () => {
    const key = clean();
    obj(key, 'safe').lockType = 'key';
    assertError(issues(key), 'not pin or password');
    const bare = clean();
    delete obj(bare, 'safe').requires;
    assertError(issues(bare), 'no requires');
    const door = clean();
    delete door.rooms.store.lockType;
    assertError(issues(door), 'rooms.store has codeFoundIn');
});

test('a list that is empty or not a list of ids is an error', { skip }, () => {
    for (const bad of [[], 'card', [3]]) {
        const sc = clean();
        obj(sc, 'safe').codeFoundIn = bad;
        assertError(issues(sc), 'non-empty list');
    }
});

test('an id that names no object is an error, account-only holdings included', { skip }, () => {
    const sc = clean();
    obj(sc, 'safe').codeFoundIn = ['nowhere'];
    assertError(issues(sc), "names 'nowhere'");
    const held = clean();
    held.rooms.office.npcs.push({ id: 'ghost', accountOnly: true, itemsHeld: [note('ghost_note', PIN)] });
    obj(held, 'safe').codeFoundIn = ['ghost_note'];
    assertError(issues(held), "names 'ghost_note'");
});

test('a source that does not state the code is an error; a variant that does is enough', { skip }, () => {
    const sc = clean();
    obj(sc, 'card').text = 'Safe code: ask Sam.';
    const list = issues(sc);
    assert.equal(list.length, 2, list.join('\n')); // the safe and the store door both name it
    assert.ok(list.every(l => l.startsWith('❌') && l.includes('do not state the code')), list.join('\n'));
    obj(sc, 'card').textVariants = [{ text: `Now ${PIN}` }];
    assert.deepEqual(issues(sc), []);
});

test('a PIN stated only inside a longer number warns', { skip }, () => {
    const sc = clean();
    obj(sc, 'safe').codeFoundIn = ['card'];
    delete sc.rooms.store.codeFoundIn;
    obj(sc, 'card').text = `Invoice 1${PIN}4`;
    assertWarning(issues(sc), 'part of a longer number');
});

test('a source behind the lock itself warns, for a container and for a door', { skip }, () => {
    const box = clean();
    obj(box, 'cabinet').contents = [note('inside', WORD)];
    obj(box, 'cabinet').codeFoundIn = ['inside'];
    assertWarning(issues(box), 'behind the lock');
    const door = clean();
    door.rooms.store.objects = [note('store_note', PIN)];
    door.rooms.store.codeFoundIn = ['store_note'];
    assertWarning(issues(door), 'behind the lock');
});

test('a card read in place with the code outside its text warns', { skip }, () => {
    const sc = clean();
    delete sc.rooms.store.codeFoundIn;
    obj(sc, 'safe').codeFoundIn = ['card'];
    Object.assign(obj(sc, 'card'), { text: 'A card.', observations: `It says ${PIN}.` });
    assertWarning(issues(sc), 'read in place');
    obj(sc, 'card').addToNotes = true;
    assert.deepEqual(issues(sc), []);
});

test('codeFoundIn on a lock a person holds or the player starts with is an error', { skip }, () => {
    const box = () => ({ id: 'tin', type: 'safe', locked: true, lockType: 'pin', requires: PIN, codeFoundIn: ['card'] });
    const held = clean();
    held.rooms.office.npcs[0].itemsHeld.push(box());
    assertError(issues(held), 'never reads');
    const start = clean();
    start.startItemsInInventory.push(box());
    assertError(issues(start), 'never reads');
    const nested = clean();
    nested.startItemsInInventory.push({ id: 'bag', type: 'bag', contents: [box()] });
    assertError(issues(nested), 'never reads');
});

test('an unnamed note repeating a named source line warns, naming both and never the code', { skip }, () => {
    const sc = clean();
    sc.rooms.office.objects.push(note('scrap', `Torn page\nCabinet password: ${WORD}`));
    assertWarning(issues(sc), "'scrap' repeats a line of 'slip'");
    // A note that only shares the code, or holds the bare code, repeats no line
    const other = clean();
    other.rooms.office.objects.push(note('scrap', `Written on a label: ${WORD}`), note('bare', WORD));
    assert.deepEqual(issues(other), []);
});

// CP1: codeFoundIn on a sign-in PC (lockType login). The note must state, word for word, the
// password of an account the PC admits (authored or desk-issued).
const SIGNIN_PW = 'Plum-Gable-31';
const ISSUED_PW = 'Plum-Issued-07';
function signin(extra = {}) {
    return {
        startRoom: 'office',
        rooms: {
            office: {
                type: 'room_office',
                objects: [
                    { id: 'desk_pc', type: 'pc', locked: true, lockType: 'login', access: { people: ['rae'] },
                      codeFoundIn: ['jotter'], ...extra },
                    note('jotter', `Rae's sign-in: ${SIGNIN_PW}`, { takeable: false, addToNotes: false }),
                    note('reset_slip', `New one: ${ISSUED_PW}`),
                    note('other_slip', 'Nothing useful here')
                ],
                npcs: [
                    { id: 'rae', npcType: 'person', creds: { username: 'r.hale', password: SIGNIN_PW, resetPassword: ISSUED_PW } },
                    { id: 'kit', npcType: 'person', creds: { username: 'k.moss', password: 'Kit-Other-11' } }
                ]
            }
        }
    };
}
const signinIssues = (sc, ...more) => {
    const list = issues(sc);
    list.forEach(line => [SIGNIN_PW, ISSUED_PW, 'Kit-Other-11', ...more].forEach(pw =>
        assert.ok(!line.includes(pw), `message quotes a password: ${line}`)));
    return list;
};

// Where a test points desk_pc away from the jotter, the jotter is a password written down that the
// PC does not name: require that one suggestion and return what else was said.
function besidesJotter(list) {
    const said = list.filter(l => l.startsWith('💡'));
    assert.equal(said.length, 1, list.join('\n'));
    assert.ok(said[0].includes("object 'jotter'") && said[0].includes("'desk_pc'"), said[0]);
    return list.filter(l => l !== said[0]);
}

test('CP1: codeFoundIn on a sign-in PC is allowed when the note states an admitted account\'s password', { skip }, () => {
    assert.deepEqual(signinIssues(signin()), []);
    assert.deepEqual(besidesJotter(signinIssues(signin({ codeFoundIn: ['reset_slip'] }))), [], 'the desk-issued password counts');
    const open = signin();
    delete open.rooms.office.objects[0].access;
    assert.deepEqual(signinIssues(open), [], 'no access list admits every account');
});

test('CP1: a sign-in note that states no admitted account\'s password is an error', { skip }, () => {
    assertError(besidesJotter(signinIssues(signin({ codeFoundIn: ['other_slip'] }))), 'password of an account this sign-in admits');
    const other = signin();
    other.rooms.office.objects[1].text = 'Kit: Kit-Other-11';
    assertError(signinIssues(other), 'password of an account this sign-in admits');
});

test('CP1: a sign-in PC keeps the other codeFoundIn errors', { skip }, () => {
    assertError(besidesJotter(signinIssues(signin({ codeFoundIn: [] }))), 'non-empty list');
    assertError(besidesJotter(signinIssues(signin({ codeFoundIn: ['nowhere'] }))), "names 'nowhere'");
    assertError(signinIssues(signin({ access: { people: ['nobody'] } })), 'no account it admits has a password');
    const held = signin();
    held.rooms.office.npcs[0].itemsHeld = [held.rooms.office.objects.shift()];
    assertError(signinIssues(held), 'never reads');
});

test('CP2: a sign-in note holding another admitted password inside a longer word is an error', { skip }, () => {
    const inside = 'whose text holds the password';
    const prefix = signin(); // the issued password is the start of the one the note states
    prefix.rooms.office.npcs[0].creds.resetPassword = 'Plum-Gable';
    const list = signinIssues(prefix, 'Plum-Gable');
    assertError(list, inside);
    assert.ok(list[0].includes("'desk_pc'") && list[0].includes("'jotter'"), list[0]);
    const two = signin(); // another admitted account's password inside the stated one
    delete two.rooms.office.objects[0].access;
    two.rooms.office.npcs[1].creds.password = 'Gable-3';
    assertError(signinIssues(two, 'Gable-3'), inside);
    const mark = signin(); // the two differ only by closing punctuation
    mark.rooms.office.npcs[0].creds = { username: 'r.hale', password: 'Plum-Gable!', resetPassword: 'Plum-Gable' };
    mark.rooms.office.objects[1].text = "Rae's sign-in: Plum-Gable!";
    assertError(signinIssues(mark, 'Plum-Gable'), inside);
    const both = signin(); // stating each of them as its own word is fine, punctuation around or not
    both.rooms.office.npcs[0].creds.resetPassword = 'Plum-Gable';
    both.rooms.office.objects[1].text = `Was "${SIGNIN_PW}", now (Plum-Gable).`;
    assert.deepEqual(signinIssues(both, 'Plum-Gable'), []);
});

test('CP2: an unnamed note repeating a sign-in note line warns', { skip }, () => {
    const sc = signin({ codeFoundIn: ['reset_slip'] });
    sc.rooms.office.objects.push(note('scrap', `New one: ${ISSUED_PW}`));
    assertWarning(besidesJotter(signinIssues(sc)), "'scrap' repeats a line of 'reset_slip'");
});

test('CP2: a sign-in note kept inside the PC it opens warns', { skip }, () => {
    const sc = signin({ codeFoundIn: ['inside'], contents: [note('inside', `Sign-in: ${SIGNIN_PW}`)] });
    assertWarning(besidesJotter(signinIssues(sc)), 'behind the lock');
});

test('CP2: a sign-in card read in place with the password outside its text warns', { skip }, () => {
    const sc = signin();
    Object.assign(sc.rooms.office.objects[1], { text: 'A jotter.', postitNote: SIGNIN_PW });
    assertWarning(signinIssues(sc), 'read in place');
});

// A password written on something fixed that the sign-in PC does not name: a SUGGESTION, ids only.
const gap = extra => {
    const sc = signin(extra);
    delete sc.rooms.office.objects[0].codeFoundIn;
    return sc;
};
const assertGap = (list, source, pc = "sign-in PC 'desk_pc'") => {
    assertOne(list, '💡 SUGGESTION: found codes:', 'Is this meant to be listed');
    assert.ok(list[0].includes(`${source} states a password that ${pc} accepts`), list[0]);
};

test('a fixed note stating an admitted password that the PC does not name is suggested', { skip }, () => {
    assertGap(signinIssues(gap()), "object 'jotter'");
    assert.deepEqual(besidesJotter(signinIssues(signin({ codeFoundIn: ['reset_slip'] }))), []); // names another note
    const sticky = gap();
    sticky.rooms.office.objects[1] = { id: 'screen', type: 'pc', postitNote: `r.hale / ${SIGNIN_PW}` };
    assertGap(signinIssues(sticky), "object 'screen'");
    const nameless = gap();
    delete nameless.rooms.office.objects[1].id;
    assertGap(signinIssues(nameless), 'an object with no id in room office');
});

test('no suggestion once codeFoundIn names the note', { skip }, () => {
    assert.deepEqual(signinIssues(signin()), []);
});

test('no suggestion for a note that is carried, given, picked up or inside that PC', { skip }, () => {
    const moved = move => {
        const sc = gap();
        const [jotter] = sc.rooms.office.objects.splice(1, 1);
        move(sc, jotter);
        return signinIssues(sc);
    };
    assert.deepEqual(moved((sc, j) => { sc.startItemsInInventory = [j]; }), []);
    assert.deepEqual(moved((sc, j) => { sc.rooms.office.npcs[0].itemsHeld = [j]; }), []);
    assert.deepEqual(moved((sc, j) => sc.rooms.office.objects.push({ ...j, takeable: true })), []);
    assert.deepEqual(moved((sc, j) => { sc.rooms.office.objects[0].contents = [j]; }), []);
});

test('no suggestion for a password that is only part of a longer word, or a PC that refuses the account', { skip }, () => {
    for (const text of [`x${SIGNIN_PW}`, `${SIGNIN_PW}9`, `${SIGNIN_PW}-old`, `old-${SIGNIN_PW}`]) {
        const sc = gap();
        sc.rooms.office.objects[1].text = text;
        assert.deepEqual(signinIssues(sc), [], 'part of a longer word');
    }
    assert.deepEqual(signinIssues(gap({ access: { people: ['kit'] } })), []);
});

// A password PC with an owner that is not a workstation: its owner's return is never announced
const desk = (extra = {}) => ({ rooms: { office: { objects: [
    { id: 'desk_pc', type: 'pc', name: 'Sam desk', locked: true, lockType: 'password', requires: WORD, owner: 'sam', ...extra }
] } } });

test('a password PC with an owner and no workstation field is suggested, by id only', { skip }, () => {
    const list = issues(desk());
    assert.deepEqual(list, ["💡 SUGGESTION: workstation: PC 'desk_pc' has a password lock and an owner: add workstation: true"]);
    assertOne(issues(desk({ type: 'laptop' })), '💡 SUGGESTION', 'add workstation: true');
    assertOne(issues(desk({ id: undefined })), '💡 SUGGESTION', 'a PC with no id in room office');
});

test('no workstation suggestion with any screen field, no owner, another lock or another object', { skip }, () => {
    for (const extra of [{ workstation: true }, { workstation: false }, { locksScreenOnLeave: true }, { lockChance: 0 },
        { owner: undefined }, { lockType: 'pin' }, { type: 'safe' }, { type: 'pc_tower_shell' }]) {
        assert.deepEqual(issues(desk(extra)), [], JSON.stringify(extra));
    }
});
