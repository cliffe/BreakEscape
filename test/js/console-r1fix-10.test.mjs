// R1 fix 10: plain use: suggestions, an empty search, unset with no module. Run: node test/js/console-r1fix-10.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewOf, setup, parser, said, MSF, SHELL } from './support/console-r1fix.mjs';

const view = viewOf('swept_hosts');
const p = parser(view);

test('a misspelled game verb is suggested at the framework prompt as at the shell', () => {
    for (const [word, verb] of [['scna', 'scan'], ['opne', 'open'], ['swep', 'sweep']]) {
        const r = p(`${word} x`, MSF);
        assert.equal(r.kind, 'message', word);
        assert.deepEqual(r.lines, [`[-] Unknown command: ${word}. Run the help command for more details.`]);
        assert.ok(said(r).includes(`Did you mean ${verb}?`), `${word}: ${said(r)}`);
        assert.ok(said(p(`${word} x`, SHELL)).includes(`Did you mean ${verb}?`), word);
    }
    assert.match(said(p('serch', MSF)), /Did you mean search\?/);
});

test('search with no attack held says where they come from', () => {
    const t = setup({ ...viewOf('swept_hosts'), techniques: {} });
    t.enter('msfconsole -q');
    t.enter('search');
    const at = t.lines().indexOf('[-] No results from search');
    assert.ok(at >= 0, t.lines().join('\n'));
    const line = t.log.lines.find(l => l.map(s => s.text).join('') === 'You have no attacks yet. Techniques you learn in the mission are listed here.');
    assert.ok(line && line.every(s => s.cls === 'note'), t.lines().join('\n'));
    const held = setup(viewOf('techniques'));
    held.enter('msfconsole -q');
    held.enter('search zzzz');
    assert.ok(!held.lines().some(l => /no attacks yet/.test(l)));
});

test('search with attacks held but nothing found yet says what lists them', () => {
    const bare = viewOf('techniques');
    for (const list of [bare.hosts || [], ...(bare.networks || []).map(n => n.hosts || [])]) for (const h of list) h.findings = [];
    for (const typed of ['search', 'search all']) {
        const t = setup(bare);
        t.enter('msfconsole -q');
        t.enter(typed);
        const at = t.lines().indexOf('[-] No results from search');
        assert.ok(at >= 0, t.lines().join('\n'));
        assert.match(t.lines()[at + 1], /^Your attacks are listed here once a check finds a vulnerability they match: db_nmap /);
    }
});

test('unset RHOSTS with no module asks for a module', () => {
    for (const name of ['RHOSTS', 'RPORT']) {
        const r = p(`unset ${name}`, MSF);
        assert.equal(r.args.note, 'Select a module first: search, then use <number>.', name);
    }
});
