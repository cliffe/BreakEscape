// Toasts raised by chat tags (# give_item, # unlock_door, # set_objective, # reveal_secret, # add_note,
// # give_npc_inventory_items, # clone_keycard) carry no emoji, as the pixel font has none, and keep their
// wording. The toast type ('success' / 'warning' / 'info' / 'error') already marks them.
// Run with: node test/js/chat-helpers-gift-toast.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

for (const k of ['log', 'info', 'warn', 'debug', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'chat-helpers-gift-toast-'));
const copy = (src, name, fix = (s) => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));

copy('utils/room-display-name.js', 'room-display-name.mjs');
copy('utils/parse-literal.js', 'parse-literal.mjs');
copy('utils/global-condition.js', 'global-condition.mjs', (s) => s.replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
copy('utils/portrait-variants.js', 'portrait-variants.mjs', (s) => s.replace("'./global-condition.js'", "'./global-condition.mjs'"));
copy('systems/combat-input.js', 'combat-input.mjs');
copy('minigames/helpers/chat-helpers.js', 'chat-helpers.mjs',
    (s) => s.replace("'../../utils/room-display-name.js'", "'./room-display-name.mjs'")
        .replace("'../../utils/portrait-variants.js'", "'./portrait-variants.mjs'")
        .replace("'../../systems/combat-input.js'", "'./combat-input.mjs'"));
const { processGameActionTags } = await import(pathToFileURL(join(dir, 'chat-helpers.mjs')).href);

const EMOJI = /\p{Extended_Pictographic}/u;

function run(giveResult) {
    const toasts = [];
    globalThis.window = { NPCGameBridge: { giveItem: async () => giveResult } , currentConversationNPCId: 'npc_a' };
    const ui = { showNotification: (text, type) => toasts.push({ text, type }) };
    return processGameActionTags(['give_item:keycard|Visitor Card'], ui).then(() => toasts);
}

test('a gift toast has no emoji and names the item', async () => {
    const toasts = await run({ success: true, item: { name: 'Visitor Card' } });
    assert.equal(toasts.length, 1);
    assert.doesNotMatch(toasts[0].text, EMOJI);
    assert.match(toasts[0].text, /Visitor Card/);
    assert.equal(toasts[0].type, 'success');
});

test('a refused gift toast has no emoji', async () => {
    const toasts = await run({ success: false, error: 'Inventory full' });
    assert.equal(toasts.length, 1);
    assert.doesNotMatch(toasts[0].text, EMOJI);
    assert.equal(toasts[0].text, 'Inventory full');
    assert.equal(toasts[0].type, 'warning');
});

// Runs one tag against a bridge stub and returns the toasts it raised.
async function toastsFor(tag, bridge, extra = {}) {
    const toasts = [];
    globalThis.window = { NPCGameBridge: bridge, currentConversationNPCId: 'npc_a', ...extra };
    const ui = { showNotification: (text, type) => toasts.push({ text, type }) };
    await processGameActionTags([tag], ui);
    await new Promise((r) => setTimeout(r, 0));   // unlock_door settles after the tag returns
    return toasts;
}

test('objective, secret and note toasts have no emoji and keep their wording', async () => {
    const bridge = { setObjective() {}, revealSecret() {}, addNote() {} };
    for (const [tag, text] of [
        ['set_objective:Find the server room', 'New objective: Find the server room'],
        ['reveal_secret:vault_code|1234', 'Secret revealed: vault_code'],
        ['add_note:Visitor log|Seen at 9', 'Note added: Visitor log']
    ]) {
        const toasts = await toastsFor(tag, bridge);
        assert.deepEqual(toasts, [{ text, type: 'info' }]);
        assert.doesNotMatch(toasts[0].text, EMOJI);
    }
});

test('a failed inventory opening toast has no emoji', async () => {
    const toasts = await toastsFor('give_npc_inventory_items', { showNPCInventory: () => ({ success: false, error: 'Nothing to show' }) });
    assert.deepEqual(toasts, [{ text: 'Nothing to show', type: 'warning' }]);
});

test('door unlock toasts have no emoji: success, failure and error', async () => {
    const ok = await toastsFor('unlock_door:ceo', { unlockDoor: async () => ({ success: true }) });
    assert.equal(ok.length, 1);
    assert.match(ok[0].text, /^Door unlocked: /);
    assert.doesNotMatch(ok[0].text, EMOJI);

    const failed = await toastsFor('unlock_door:ceo', { unlockDoor: async () => ({ success: false, error: 'Locked tight' }) });
    assert.equal(failed.length, 1);
    assert.match(failed[0].text, /^Failed to unlock: .* - Locked tight$/);
    assert.equal(failed[0].type, 'warning');
    assert.doesNotMatch(failed[0].text, EMOJI);

    const thrown = await toastsFor('unlock_door:ceo', { unlockDoor: async () => { throw new Error('boom'); } });
    assert.deepEqual(thrown, [{ text: 'Door unlock error: boom', type: 'error' }]);
});

test('the missing RFID cloner toast has no emoji', async () => {
    const toasts = await toastsFor('clone_keycard:badge', {}, { inventory: { items: [] } });
    assert.deepEqual(toasts, [{ text: 'You need an RFID cloner to clone cards', type: 'warning' }]);
});

test('#heard:<id> hands the id to the heard-of store, with no toast; without the store nothing breaks', async () => {
    const added = [];
    const toasts = [];
    const ui = { showNotification: (text) => toasts.push(text) };
    globalThis.window = { NPCGameBridge: {}, heardTechniques: { add: (id) => added.push(id) } };
    await processGameActionTags(['heard:tailgate'], ui);
    assert.deepEqual(added, ['tailgate']);
    assert.deepEqual(toasts, []);
    globalThis.window = { NPCGameBridge: {} };
    await processGameActionTags(['heard:tailgate'], ui);
});
