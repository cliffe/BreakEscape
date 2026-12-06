// ca16 Craig's ask after the cooler exchange. Pins the mapping delays to the line lengths the engine uses
// (npc-needs.js exchangeLineMs: the bubble time for one exchange line), so lengthening line 5 fails here
// rather than letting the re-entry ask land over it. Voiced clip length is not known to the engine,
// so the live-run window (about 4500 ms for line 5) stays a driver check (ca16-r2-variants.mjs).
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { exchangeLineMs } = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/npc-needs.js')).href);
const erb = readFileSync(join(root, 'scenarios/ca16_insider_risk/scenario.json.erb'), 'utf8');
const scenario = JSON.parse(erb.replace(/<%[\s\S]*?%>/g, ''));
const craig = Object.values(scenario.rooms).flatMap(r => r.npcs || []).find(n => n.id === 'craig_pickering');
const maps = craig.eventMappings;
const ink = readFileSync(join(root, 'scenarios/ca16_insider_risk/ink/craig_pickering.ink'), 'utf8');
const lines = ink.split('\n').filter(l => /^(Craig Pickering|Sofia Marchetti): /.test(l)).map(l => l.replace(/^[^:]+: /, ''));
const line5 = lines[5];
const done = maps.find(m => m.setGlobal && m.setGlobal.ca16_cooler_done === true);
const l5Ask = maps.find(m => m.setGlobal && m.setGlobal.ca16_craig_asked_l5 === true);

test('line 5 is the sixth exchange line (the ink has not been reordered)', () => {
    assert.equal(lines.length, 6);
    assert.match(line5, /reading anything into that/);
});
test('cooler_done delay clears line 5 plus 500 ms and stays under the line-5 ask delay', () => {
    assert.ok(done && l5Ask);
    assert.ok(done.delayMs >= exchangeLineMs(line5) + 500, `done ${done.delayMs} vs line ${exchangeLineMs(line5)}`);
    assert.ok(done.delayMs < l5Ask.delayMs);
});
test('the reload recovery ask is the last mapping, waits past the exchange and guards on every other ask flag', () => {
    const last = maps[maps.length - 1];
    assert.equal(last.setGlobal.ca16_craig_asked_rl, true);
    assert.ok(last.delayMs >= 40000);
    for (const f of ['pre', 're', 'bk', 'l5', 'rl']) assert.match(last.condition, new RegExp(`!globalVars\\.ca16_craig_asked_${f}\\b`));
    // the other asks must yield to it
    for (const m of [maps.find(m => m.setGlobal?.ca16_craig_asked_bk), l5Ask]) assert.match(m.condition, /!globalVars\.ca16_craig_asked_rl/);
});
