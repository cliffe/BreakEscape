// E1: optional per-card Darkside clone duration. Card field `darksideMs` overrides the
// protocol default (30000); absent or invalid values keep the default; valid values clamp
// to 3000..120000. The progress callback reports the duration actually used, so the
// progress bar and percentage in the RFID UI follow the override.
// Run with: node --test test/js/rfid-clone-duration.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, basename } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const src = (p) => join(root, 'public/break_escape/js', p);
const tmp = mkdtempSync(join(tmpdir(), 'rfid-dur-'));
function copy(p, rewrites = {}) {
    let code = readFileSync(src(p), 'utf8');
    for (const [from, to] of Object.entries(rewrites)) code = code.split(from).join(to);
    const out = join(tmp, basename(p).replace(/\.js$/, '.mjs'));
    writeFileSync(out, code);
    return pathToFileURL(out).href;
}
globalThis.window = globalThis.window || { gameState: { globalVariables: {} }, location: { origin: 'http://x' } };
copy('minigames/rfid/rfid-protocols.js');
const attacksUrl = copy('minigames/rfid/rfid-attacks.js', { "'./rfid-protocols.js'": "'./rfid-protocols.mjs'" });
const { MIFAREAttackManager } = await import(attacksUrl);
const { ATTACK_DURATIONS } = await import(pathToFileURL(join(tmp, 'rfid-protocols.mjs')).href);

// Run one Darkside attack with a fake clock and return the duration its callback reports.
async function durationFor(cardData, protocol = 'MIFARE_Classic_Custom_Keys') {
    const { mock } = await import('node:test');
    mock.timers.enable({ apis: ['setInterval', 'Date'] });
    try {
        const mgr = new MIFAREAttackManager();
        let reported = null;
        let finishedAt = null;
        const p = mgr.startDarksideAttack('AABBCCDD', (d) => { reported = d; }, protocol, cardData)
            .then(() => { finishedAt = Date.now(); });
        const t0 = Date.now();
        mock.timers.tick(500);
        const first = reported && reported.duration;
        // run to completion
        for (let i = 0; i < 400 && finishedAt === null; i++) { mock.timers.tick(500); await Promise.resolve(); }
        await p;
        return { first, tookMs: finishedAt === null ? null : finishedAt - t0 };
    } finally {
        mock.timers.reset();
    }
}

test('default stays 30000 when the card has no field', async () => {
    assert.equal(ATTACK_DURATIONS.darkside, 30000);
    assert.equal((await durationFor({})).first, 30000);
    assert.equal((await durationFor(undefined)).first, 30000);
    assert.equal((await durationFor({ name: 'x', rfid_protocol: 'MIFARE_Classic_Custom_Keys' })).first, 30000);
});

test('darksideMs overrides the default', async () => {
    assert.equal((await durationFor({ darksideMs: 15000 })).first, 15000);
    assert.equal((await durationFor({ darksideMs: 6000 })).first, 6000);
});

test('the attack really finishes at the overridden duration', async () => {
    const r = await durationFor({ darksideMs: 15000 });
    // the harness checks completion once per 500 ms tick, so allow one tick of slack
    assert.ok(r.tookMs >= 15000 && r.tookMs <= 15500, `took ${r.tookMs}`);
    const d = await durationFor({});
    assert.ok(d.tookMs >= 30000 && d.tookMs <= 30500, `took ${d.tookMs}`);
});

test('invalid values fall back to the default', async () => {
    for (const bad of ['15000', null, NaN, Infinity, -5, 0, {}, [], true]) {
        assert.equal((await durationFor({ darksideMs: bad })).first, 30000, `bad value ${String(bad)}`);
    }
});

test('valid values clamp to 3000..120000', async () => {
    assert.equal((await durationFor({ darksideMs: 500 })).first, 3000);
    assert.equal((await durationFor({ darksideMs: 999999 })).first, 120000);
    assert.equal((await durationFor({ darksideMs: 3000 })).first, 3000);
    assert.equal((await durationFor({ darksideMs: 120000 })).first, 120000);
});

test('weak-defaults protocol keeps its 10 s unless the card sets a value', async () => {
    assert.equal((await durationFor({}, 'MIFARE_Classic_Weak_Defaults')).first, 10000);
    assert.equal((await durationFor({ darksideMs: 20000 }, 'MIFARE_Classic_Weak_Defaults')).first, 20000);
});

test('the #clone_keycard launch carries darksideMs from the NPC card through to the minigame', () => {
    const code = readFileSync(src('minigames/helpers/chat-helpers.js'), 'utf8');
    assert.match(code, /for \(const key of \[[^\]]*'darksideMs'[^\]]*\]\)/);
});

test('m09 sets 15 s on both copies of the stacks card (NPC rfidCard and its itemsHeld twin)', () => {
    const erb = readFileSync(join(root, 'scenarios/m09_digital_archaeology/scenario.json.erb'), 'utf8');
    assert.equal((erb.match(/"darksideMs": 15000/g) || []).length, 2);
});
