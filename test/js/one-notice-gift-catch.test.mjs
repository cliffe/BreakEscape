// A gift from an NPC and a catch are each announced once. A gift used to raise the chat's own
// "Received:" popup on top of the inventory or note notice; a first lock-pick catch raised the
// "Seen" cue and then the "Someone's watching" hint.
// Run with: node test/js/one-notice-gift-catch.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'warn', 'debug', 'error']) console[k] = () => {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'one-notice-'));
const copy = (src, name, rewrites = []) => {
    let code = readFileSync(join(js, src), 'utf8');
    for (const [a, b] of rewrites) code = code.split(a).join(b);
    writeFileSync(join(dir, name), code);
    return pathToFileURL(join(dir, name)).href;
};
const stub = (name, code) => { writeFileSync(join(dir, name), code); return `'./${name}'`; };

copy('utils/room-display-name.js', 'room-display-name.mjs');
copy('utils/parse-literal.js', 'parse-literal.mjs');
copy('utils/global-condition.js', 'global-condition.mjs', [["'./parse-literal.js'", "'./parse-literal.mjs'"]]);
copy('utils/portrait-variants.js', 'portrait-variants.mjs', [["'./global-condition.js'", "'./global-condition.mjs'"]]);
copy('systems/combat-input.js', 'combat-input.mjs');
copy('utils/conditional-text.js', 'conditional-text.mjs', [["'./parse-literal.js'", "'./parse-literal.mjs'"]]);
copy('utils/key-cut-calculator.js', 'key-cut-calculator.mjs');
const chatUrl = copy('minigames/helpers/chat-helpers.js', 'chat-helpers.mjs', [
    ["'../../utils/room-display-name.js'", "'./room-display-name.mjs'"],
    ["'../../utils/portrait-variants.js'", "'./portrait-variants.mjs'"],
    ["'../../systems/combat-input.js'", "'./combat-input.mjs'"]]);
const actionsUrl = copy('systems/apply-actions.js', 'apply-actions.mjs', [
    ["'../utils/display-dashes.js'", stub('dashes.mjs', 'export const displayDashes = (s) => s;')],
    ["'../utils/escape-html.js'", stub('escape.mjs', 'export const escapeHtml = (s) => String(s);')],
    ["'../utils/author-html.js'", stub('author.mjs', 'export const authorHtml = (s) => String(s);')],
    ["'../utils/conditional-text.js'", "'./conditional-text.mjs'"],
    ["'./global-writer.js'", stub('writer.mjs', 'export function writeGlobal() {}')],
    ["'./social-intel.js'", stub('intel.mjs', 'export function grantFact() {} export function readyToastText() { return ""; } export function readyToastTitle() { return ""; }')]]);
const catchUrl = copy('systems/lockpick-catch.js', 'lockpick-catch.mjs', [["'../utils/key-cut-calculator.js'", "'./key-cut-calculator.mjs'"]]);

globalThis.window = { gameState: { globalVariables: {} } };
const { processGameActionTags } = await import(chatUrl);
const { applyActions } = await import(actionsUrl);
const { catchLockpickInView, resetCatchHint, CATCH_HINT } = await import(catchUrl);
const { NPCGameBridge } = await import('../../public/break_escape/js/systems/npc-game-bridge.js');

/** Every notice the player gets for one ink #give_item, through the real tag handler and bridge. */
async function gift(item, addResult = { ok: true, reason: 'added' }) {
    const notices = [];
    const npc = { id: 'giver', itemsHeld: [item] };
    globalThis.window = {
        gameState: { globalVariables: {} },
        currentConversationNPCId: 'giver',
        npcManager: { getNPC: () => npc },
        eventDispatcher: { emit() {} },
        gameAlert: (message) => notices.push(message),
        addNote: (title) => ({ title, read: false }),
        addToInventory: async () => addResult,
        // inventory.js announcePickup: no toast for a bag arrival, a notes page or a lock pick
        announcePickup: (sprite, res) => {
            const d = sprite.scenarioData;
            if (res.bag) notices.push(`Into your bag: ${d.name}`);   // the bag's own message
            else if (!(d.type === 'notes' && d.addToNotes !== false) && d.type !== 'lockpick') notices.push(`Picked up ${d.name}`);
        }
    };
    window.NPCGameBridge = new NPCGameBridge();
    await processGameActionTags([`give_item:${item.type}`], { showNotification: (message) => notices.push(message) });
    return notices;
}

for (const [label, item, res, expected] of [
    ['an ordinary item', { type: 'id_badge', name: 'Badge' }, undefined, ['Picked up Badge']],
    ['a bag item', { type: 'id_badge', name: 'Badge' }, { ok: true, reason: 'added', bag: true }, ['Into your bag: Badge']],
    ['a note', { type: 'notes', name: 'Slip', text: 'x' }, undefined, ['Added "Slip" to your notes.']],
    ['a lock pick, which has no other notice', { type: 'lockpick', name: 'Picks' }, undefined, ['Received: Picks']]
]) {
    test(`a gift of ${label} is announced once`, async () => {
        assert.deepEqual(await gift(item, res), expected);
    });
}

const afterHintWait = () => new Promise((r) => setTimeout(r, 700));

/** The notices for a first catch; `cue` runs the watcher's scenario trigger (the "Seen" action). */
async function catchOnce({ cue, npc = 'guard', delta = -20 }) {
    resetCatchHint();
    const notices = [];
    globalThis.window = {
        gameState: { globalVariables: {} },
        player: { x: 0, y: 0 },
        currentPlayerRoom: 'office',
        gameAlert: (message) => notices.push(message),
        socialInfluence: { applyAction: () => ({ applied: true, result: { delta } }) }
    };
    window.npcManager = {
        shouldInterruptLockpickingWithPersonChat: () => ({ id: npc, roomId: 'office' }),
        eventDispatcher: { emit: () => { if (cue) applyActions([{ type: 'influence', npc, delta: -20, reason: 'caught' }]); } }
    };
    catchLockpickInView({ doorProperties: { roomId: 'office' } });
    await afterHintWait();
    return notices;
}

test('a catch with a "Seen" cue gives that notice alone', async () => {
    const notices = await catchOnce({ cue: true });
    assert.equal(notices.length, 1, notices.join(' | '));
    assert.match(notices[0], /saw you/);
});

test('a catch with no cue still gives the hint', async () => {
    assert.deepEqual(await catchOnce({ cue: false }), [CATCH_HINT]);
});

test('a catch whose cue is held back as a repeat still gives the hint', async () => {
    const free = { cue: true, npc: 'warden', delta: 0 }; // nothing lost, so a repeat is held back
    assert.equal((await catchOnce(free)).length, 1);
    assert.deepEqual(await catchOnce(free), [CATCH_HINT]);
});
