// Room preload S3a R2: a dormant NPC (a previewed room nobody has entered) is not a dusting decoy name.
// Run with: node --test test/js/room-dormancy-dusting.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, '../../public/break_escape');
const root = mkdtempSync(join(tmpdir(), 'dusting-dormant-'));
cpSync(join(pub, 'js'), join(root, 'js'), { recursive: true });
writeFileSync(join(root, 'package.json'), '{"type":"module"}');

const el = () => ({ setAttribute() {}, appendChild() {}, style: {} });
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { getElementById: () => null, createElement: el, head: { appendChild() {} }, body: { appendChild() {} } };
globalThis.Image = class {};
const { DustingMinigame: Game } = await import(pathToFileURL(join(root, 'js/minigames/dusting/dusting-game.js')).href);
const { generatePrint } = await import(pathToFileURL(join(root, 'js/minigames/dusting/fingerprint-generator.js')).href);
const { DIFFICULTY } = await import(pathToFileURL(join(root, 'js/minigames/dusting/dusting-model.js')).href);

function labels() {
    const g = Object.create(Game.prototype);
    Object.assign(g, {
        data: { fingerprintCandidateCount: 4 }, objectId: 'mug', owner: 'David Torres', ownerName: 'David Torres',
        diff: DIFFICULTY.easy, print: generatePrint({ owner: 'David Torres', pattern: 'whorl', variant: 'panel' })
    });
    g._buildCandidates();
    return g.candidates.map(c => c.label);
}

test('a dormant NPC is never a decoy name, an awake one can be, and the dormant one is back after wake', () => {
    const npcs = new Map([
        ['sleepy', { id: 'sleepy', displayName: 'Sleepy Sleeper' }],
        ['awake1', { id: 'awake1', displayName: 'Alice Awake' }],
        ['awake2', { id: 'awake2', displayName: 'Bob Awake' }],
        ['awake3', { id: 'awake3', displayName: 'Cara Awake' }]
    ]);
    window.npcManager = { npcs };
    let dormantIds = new Set(['sleepy']);
    window.roomDormancy = { isNpcDormant: (id) => dormantIds.has(id) };
    for (let i = 0; i < 25; i++) assert.ok(!labels().includes('Sleepy Sleeper'), 'dormant name never shown');
    assert.ok(labels().includes('David Torres'));
    // positive control: once awake, the name is a candidate (with three decoys needed and four NPCs, it shows up)
    dormantIds = new Set();
    let seen = false;
    for (let i = 0; i < 60 && !seen; i++) seen = labels().includes('Sleepy Sleeper');
    assert.ok(seen, 'after wake the name can be a decoy');
    delete window.npcManager; delete window.roomDormancy;
});
