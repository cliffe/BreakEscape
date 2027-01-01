// R1 fix 1: a target already used is not counted as a second one. Run: node test/js/console-r1fix-01.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { G, C, viewOf, parser, said, setup, MSF, SHELL } from './support/console-r1fix.mjs';

const view = viewOf('swept_hosts');
const p = parser(view);
const ONE = /One target at a time/;
const check = C.offers(view, {}).find(o => o.action === 'check');
const row = view.hosts.find(r => r.id === check.ids.hostId);
const port = row.services.find(s => s.name === check.ids.service).port;
const addr = G.hostAddress(view, row.id);

test('check -p <port> <host> sends the one check', () => {
    for (const line of [`check -p ${port} ${addr}`, `check -p${port} ${addr}`, `check ${addr} -p ${port}`]) {
        const t = setup(viewOf('swept_hosts'));
        t.enter(line);
        assert.equal(t.calls.length, 1, `${line}: ${t.lines().join(' | ')}`);
        assert.equal(t.calls[0][0].target, check.target);
        assert.ok(!t.lines().some(l => ONE.test(l)), line);
    }
    const none = p(`check -p 1 ${addr}`);
    assert.equal(none.kind, 'message');
    assert.doesNotMatch(said(none), ONE);
});

test('use <card> on <finding> with a stray word sends the one use, and names the word', () => {
    const v = viewOf('techniques_unconfirmed');
    const offers = C.offers(v, {});
    const use = offers.find(o => o.action === 'use' && o.ids.techniqueId === 'phish');
    const alias = G.modulesOf(v).find(m => m.findingId === use.ids.findingId).alias;
    for (const [line, mode] of [[`use phish on ${alias} now`, SHELL], [`use phish ${alias} now`, SHELL],
        [`use ${v.techniques.phish.name} on ${alias} now`, SHELL], [`use phish on ${alias} now`, MSF]]) {
        const r = parser(v, offers)(line, mode);
        assert.equal(r.kind, 'offer', `${line}: ${said(r)}`);
        assert.equal(r.offer.target, use.target);
        assert.deepEqual(r.notes, ['Ignored by this console: now'], line);
    }
});

test('one listed target among unread words is never "one target"; two different ones are', () => {
    const other = view.hosts.find(r => r.id !== row.id && r.kind === 'pc');
    for (const line of [`scan -v ${addr}`, `scan a ${addr}`, `signin -x ${addr}`, `open a ${addr}`, `look a ${addr}`,
        `sweep a ${addr}`, `nmap a ${addr}`, `check a b ${addr}`, `confirm a ${addr}`, `scan ${addr} ${addr}`]) {
        const r = p(line);
        assert.equal(r.kind, 'message', line);
        assert.doesNotMatch(said(r), ONE, line);
        assert.match(said(r), /^Nothing was sent\. Not read here: /, line);
    }
    for (const line of [`scan ${addr} ${other.id}`, `nmap ${addr} ${other.id}`, `check ${other.id} http ${addr}`]) {
        assert.match(said(p(line)), ONE, line);
    }
});
