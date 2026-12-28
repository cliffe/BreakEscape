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
