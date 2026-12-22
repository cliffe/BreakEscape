// A gift toast (# give_item) carries no emoji, as the pixel font has none, and still names the item.
// The toast type ('success' / 'warning') already marks it.
// Run with: node test/js/chat-helpers-gift-toast.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};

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
