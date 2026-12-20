/**
 * Container note paging, slice 2: text files (EH1).
 * Run: node test/js/text-file-paging.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { note, setup, openBox, settle, current, slots, log, adds, warns } from './helpers/note-paging-harness.mjs';

const file = (id, name, extra = {}) => ({ type: 'text_file', id, name, takeable: true, text: `Text of ${name}`, ...extra });
const count = (name) => log.events.filter(e => e === name).length;
const click = async (i) => { slots()[i].click(); await settle(300); };

test('D1: a click on a single takeable file opens the reader and takes it once', async () => {
    const f = file('rota', 'rota.txt');
    setup([f]);
    await openBox([f]);
    await click(0);
    assert.equal(log.fileOpens.length, 1, 'the reader opened (a silent take opens none)');
    assert.equal(adds.length, 1, 'taken once');
    assert.equal(count('item_picked_up:text_file'), 1);
    assert.equal(log.fileOpens[0]._readApplied, true);
    assert.equal(log.fileOpens[0].scenarioData.takeable, false, 'interactions.js must not take it a second time');
    // the harness has no main game scene, so the framework says so on every open
    const stray = warns.filter(w => !/Cannot disable main game input/.test(w));
    assert.equal(stray.length, 0, stray.join('|'));
});
