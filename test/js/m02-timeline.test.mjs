// m02 timeline wording (PLAN_R5 1.1): no line in m02's ink or scenario may tell the old
// timeline (booking at one this morning, twelve hours of fuel). Run with:
//   node --test test/js/m02-timeline.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '../../scenarios/m02_ransomed_trust');
const inkDir = join(dir, 'ink');

const BANNED = ['one this morning', '01:02', 'twelve hours', 'twelve-hour', '12 hours', '12 HRS', '12-hour', 'eleven hours'];
// "12-hour clock" is the ransom deadline (02:47 + 12 h = 14:47, PLAN_R5 1.1) and stays.
const ALLOWED = ['12-hour clock'];

// m02_opening_briefing.ink is skipped until slice S2 rewrites it (it still has twelve-hour
// lines). S2 must delete the entry below, and the file must then pass.
const SKIP = new Set(['m02_opening_briefing.ink']);

function offences(label, raw) {
    let text = raw.toLowerCase();
    for (const ok of ALLOWED) text = text.split(ok.toLowerCase()).join('');
    return BANNED.filter((b) => text.includes(b.toLowerCase())).map((b) => `${label}: "${b}"`);
}

const inkFiles = readdirSync(inkDir).filter((f) => f.endsWith('.ink') && !SKIP.has(f));
const sc = readFileSync(join(dir, 'scenario.json.erb'), 'utf8');

test('m02 ink has no old-timeline phrases', () => {
    assert.ok(inkFiles.length >= 10, 'ink files found');
    const bad = inkFiles.flatMap((f) => offences(f, readFileSync(join(inkDir, f), 'utf8')));
    assert.deepEqual(bad, []);
});

test('m02 scenario.json.erb has no old-timeline phrases', () => {
    assert.deepEqual(offences('scenario.json.erb', sc), []);
});

test('ransom screens run 10.6 hours and the escrow route reads 8', () => {
    assert.equal((sc.match(/"timerHours": 10\.6,/g) || []).length, 6);
    assert.equal((sc.match(/"timerHours"/g) || []).length, 6);
    assert.ok(sc.includes('"etaHours": 8,'));
    assert.ok(!sc.includes('"etaHours": 12'));
});

test('the allowed exception is still there once', () => {
    assert.equal((sc.match(/12-hour clock/g) || []).length, 1);
});
