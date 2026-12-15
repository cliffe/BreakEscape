// m04 story slice S10: the m04 to m05 hand-off. m04 exports three names; m05 imports them as
// m04_<name> in its opening ink. The m05 half skips while m05 does not yet import any of the three
// (the m05 batch lands them), and fails if m05 imports some but not all, or declares the wrong VAR.
// Run with: node --test test/js/m04-m05-handoff.test.mjs
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, existsSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const m04 = readFileSync(join(root, 'scenarios/m04_critical_failure/scenario.json.erb'), 'utf8');
const m05Path = join(root, 'scenarios/m05_insider_trading/scenario.json.erb');
const m05 = existsSync(m05Path) ? readFileSync(m05Path, 'utf8') : '';

const NAMES = ['disclosure_choice', 'crew_hurt', 'mercer_signature_found'];
const DEFAULTS = { disclosure_choice: '""', crew_hurt: 'false', mercer_signature_found: 'false' };

const arrayAfter = (text, key) => {
    const m = text.match(new RegExp(`"${key}":\\s*\\[([\\s\\S]*?)\\]`));
    return m ? m[1] : null;
};

test('m04 exportGlobals lists the three names m05 imports', () => {
    const body = arrayAfter(m04, 'exportGlobals');
    assert.ok(body, 'm04 has an exportGlobals array');
    const exported = [...body.matchAll(/"([a-z0-9_]+)"/g)].map(x => x[1]);
    for (const n of NAMES) assert.ok(exported.includes(n), `m04 exportGlobals lost ${n}`);
    // m05 already read these two before the rework: renaming either breaks it.
    for (const n of ['voltage_captured', 'voltage_escaped']) assert.ok(exported.includes(n), `m04 exportGlobals lost ${n}`);
});

test('m04 declares the exported hand-off globals', () => {
    for (const n of ['crew_hurt', 'mercer_signature_found']) {
        assert.match(m04, new RegExp(`"${n}":\\s*false`), `${n} declared false in m04 globalVariables`);
    }
    assert.match(m04, /"disclosure_choice":/, 'disclosure_choice declared in m04 globalVariables');
});

const imports = body => [...(body || '').matchAll(/"from":\s*"m04_critical_failure",\s*"var":\s*"([a-z0-9_]+)"(?:,\s*"default":\s*([^}\s]+))?/g)]
    .map(x => ({ name: x[1], def: x[2] }));
const m05Imports = imports(arrayAfter(m05, 'importGlobals'));
const handoff = m05Imports.filter(i => NAMES.includes(i.name));
const skip = handoff.length === 0 ? 'm05 does not import the m04 hand-off names yet (m05 batch)' : false;

test('m05 imports all three names from m04, with neutral defaults', { skip }, () => {
    for (const n of NAMES) {
        const hit = handoff.find(i => i.name === n);
        assert.ok(hit, `m05 importGlobals is missing ${n}`);
        assert.equal(hit.def.replace(/,$/, ''), DEFAULTS[n], `${n} default`);
    }
    const exported = [...arrayAfter(m04, 'exportGlobals').matchAll(/"([a-z0-9_]+)"/g)].map(x => x[1]);
    for (const i of m05Imports) assert.ok(exported.includes(i.name), `m05 imports ${i.name}, which m04 does not export`);
});

test('m05 opening ink declares the m04_ prefixed VARs', { skip }, () => {
    const ink = readFileSync(join(root, 'scenarios/m05_insider_trading/ink/m05_insider_trading_opening.ink'), 'utf8');
    for (const n of NAMES) assert.match(ink, new RegExp(`^VAR m04_${n}\\s*=`, 'm'), `m05 opening declares m04_${n}`);
});

test('m05 crew line matches m04 (SCADA room, not hospital)', { skip }, () => {
    const ink = readFileSync(join(root, 'scenarios/m05_insider_trading/ink/m05_insider_trading_opening.ink'), 'utf8');
    const m = ink.match(/\{m04_crew_hurt:\s*\n\s*[^\n]*?: ([^\n]*)/);
    assert.ok(m, 'm05 opening has a line read on m04_crew_hurt');
    assert.ok(!/hospital/i.test(m[1]), 'Dee is tied up, not in hospital');
    assert.ok(!/control room/i.test(m[1]), 'the room is the SCADA room');
    assert.match(m[1], /SCADA room/);
});
