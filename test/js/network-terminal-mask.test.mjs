// 'ask' mode: the Terminal doesn't name a finding's class until a wrong pick or a hint has shown it
// Run with: node test/js/network-terminal-mask.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { fixtureNames, loadFixture } from './support/network-view-harness.mjs';

const dir = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/minigames/network-view');
const load = (f) => import(pathToFileURL(join(dir, f)).href);
const M = await load('ops-model.js');
const G = await load('terminal-grammar.js');
const F = await load('terminal-format.js');
const C = await load('view-controls.js');
const FW = await load('cli-gen/framework-console.js');
const D = await load('cli-gen/defaults.js');

const clone = (v) => JSON.parse(JSON.stringify(v));
const SHELL = Object.freeze({ prompt: 'shell', module: null, technique: null });
const NAMES = [...Object.values(M.CLASS_WORDS), ...Object.keys(M.CLASS_WORDS), ...Object.keys(M.CLASS_WORDS).map(k => k.replace(/_/g, '-'))];
const clean = (text, what) => { for (const n of NAMES) assert.ok(!text.toLowerCase().includes(n.toLowerCase()), `${what} names ${n}: ${text.split("\n").filter(l => l.toLowerCase().includes(n.toLowerCase())).slice(0, 3).join(" | ")}`); };
const textOf = (lines) => lines.map(l => l.map(s => s.text).join('')).join('\n');

/** Every fixture with findings, in 'ask' mode, with served cli words that name the class. */
const views = fixtureNames().flatMap(name => {
    const body = loadFixture(name);
    // No held cards: a card's own "works on" line names its class, which says nothing about a finding
    const v = { ...clone(body.footholds[0]), techniques: {}, techniqueHints: 'ask' };
    const rows = [...(v.hosts || []), ...(v.networks || []).flatMap(b => b.hosts || [])];
    const findings = rows.flatMap(r => r.findings || []);
    for (const f of findings) {
        f.cli = { title: 'Default login found', module: 'admin_page/default_creds_x', script: 'files-misconfig', advisories: ['unpatched'], output: ['weak_auth'] };
        f.summary = 'Something to look at.';
        delete f.falseBecause;
        f.status = 'unconfirmed'; // a settled finding has earned its class
    }
    return findings.length ? [{ name, v }] : [];
});

/** Everything the Terminal can put on screen for a view. */
function everything(v, shown) {
    const seen = M.maskKinds(v, shown);
    const offers = C.offers(v, {});
    const mods = G.modulesOf(seen);
    const out = [textOf(F.formatListing(seen, { kindShown: shown })), textOf(FW.banner()), textOf(FW.search(seen, ''))];
    out.push(...offers.map(o => G.commandFor(o, seen) ?? ''));
    for (const m of mods) {
        const mode = { prompt: 'msf', module: m.findingId, technique: null };
        out.push(textOf(FW.info(seen, mode)), textOf(FW.showOptions(seen, mode)), FW.promptMark(mode, seen));
    }
    out.push(G.complete('use ', offers, seen, { prompt: 'msf', module: null, technique: null }).matches.join(' '));
    for (const row of [...(seen.hosts || []), ...(seen.networks || []).flatMap(b => b.hosts || [])]) {
        for (const s of row.services || []) {
            const answer = { success: true, hostId: row.id, findings: clone(v.hosts?.concat((v.networks || []).flatMap(b => b.hosts || []))
                .find(r => r.id === row.id)?.findings?.filter(f => f.service === s.name) || []) };
            const log = { lines: [[{ text: 'x' }]] };
            F.recordResult(log, { action: 'check', target: `${row.id} ${s.name}`, ids: { hostId: row.id, service: s.name } },
                M.maskAnswer(v, answer, shown), seen, { askMode: true });
            out.push(textOf(log.lines));
        }
    }
    return out.join('\n');
}

test('nothing the Terminal draws names a class before it is shown', () => {
    assert.ok(views.length > 3);
    for (const { name, v } of views) clean(everything(v, new Set()), name);
});

// Held attacks, keyed by their realism ids: the console's modules are these aimed at each finding
const CARDS = { default_logins: { name: 'Held attack A' }, missing_updates: { name: 'Held attack B' } };
const armed = (v) => ({ ...v, techniques: clone(CARDS) });
const consoleText = (v) => G.modulesOf(v).map(m => {
    const mode = { prompt: 'msf', module: m.findingId, technique: m.attackId };
    return [textOf(FW.info(v, mode)), textOf(FW.showOptions(v, mode)), FW.promptMark(mode, v)].join('\n');
}).concat(textOf(FW.search(v, ''))).join('\n');

test('with attacks held, the console says the same whatever a finding\'s kind is, shown or not', () => {
    let compared = 0;
    for (const { name, v } of views) {
        const w = armed(v);
        if (!G.modulesOf(w).length) continue;
        const other = clone(w);
        for (const r of [...(other.hosts || []), ...(other.networks || []).flatMap(b => b.hosts || [])]) {
            for (const f of r.findings || []) f.class = f.class === 'misconfig' ? 'default_creds' : 'misconfig';
        }
        const all = new Set(G.modulesOf(w).map(m => m.findingId));
        const before = consoleText(M.maskKinds(w, new Set()));
        assert.equal(consoleText(M.maskKinds(other, new Set())), before, `${name}: the kind changes what is drawn`);
        // Neither of `other`'s kinds is a software flaw, so showing them adds no number or date (cli-gen-advisory covers those that do)
        assert.equal(consoleText(M.maskKinds(other, all)), before, name);
        assert.ok(!before.includes('admin_page/default_creds_x'), `${name}: a mission's own module is not shown`);
        compared += 1;
    }
    assert.ok(compared > 0);
});

test('a shown finding gets its real words back, and only that one', () => {
    const { v } = views.find(x => G.modulesOf(armed(x.v)).length > 1 && new Set(G.modulesOf(armed(x.v)).map(m => m.findingId)).size > 1);
    const ids = [...new Set(G.modulesOf(armed(v)).map(m => m.findingId))];
    const find = (w, id) => [...(w.hosts || []), ...(w.networks || []).flatMap(b => b.hosts || [])].flatMap(r => r.findings || []).find(f => f.id === id);
    const seen = M.maskKinds(v, new Set([ids[0]]));
    const served = find(v, ids[0]);
    const { advisories, ...cli } = served.cli;
    assert.deepEqual(find(seen, ids[0]), { ...served, cli }, 'the shown finding is as served, but for the advisory id');
    assert.equal(find(seen, ids[1]).class, undefined, 'the other keeps its kind hidden');
    assert.notDeepEqual(find(seen, ids[1]), find(v, ids[1]));
});

test('a module path and number, and confirm <alias>, send the same offer before and after a finding is shown', () => {
    let tried = 0;
    for (const { v } of views) {
        const w = armed(v);
        const offers = C.offers(w, {});
        for (const offer of offers.filter(o => o.action === 'confirm')) {
            const id = offer.ids.findingId;
            const m = G.modulesOf(M.maskKinds(w, new Set())).find(x => x.findingId === id);
            if (!m) continue;
            for (const shown of [new Set(), new Set([id])]) {
                // A path several targets share loads with RHOSTS unset: the offer's own line sets it, by path and by number
                const own = G.commandFor(offer, M.maskKinds(w, shown));
                // (where no address and port tell its modules apart the offer's line is `confirm <alias>`)
                const viaPath = m.shared && own.startsWith(`msf > use ${m.module};`);
                const lines = m.shared
                    ? [`confirm ${m.alias}`, ...(viaPath ? [own, own.replace(`use ${m.module};`, `use ${m.number};`)] : [])]
                    : [`msf > use ${m.number}; check`, `confirm ${m.alias}`, `msf > use ${m.module}; check`];
                if (m.shared) {
                    const bare = G.parse(`msf > use ${m.number}; check`, offers, M.maskKinds(w, shown), SHELL);
                    assert.equal(bare.kind, 'message', 'with RHOSTS unset check sends nothing');
                    assert.match(JSON.stringify(bare), /failed to validate: RHOSTS/);
                }
                for (const line of lines) {
                    const r = G.parse(line, offers, M.maskKinds(w, shown), SHELL);
                    assert.equal(r.kind, 'offer', `${line} ${JSON.stringify(r)}`);
                    assert.deepEqual(r.offer, offer);
                    tried += 1;
                }
            }
        }
    }
    assert.ok(tried > 0);
});

test("'show' mode and no mode hand back the same view and answer, and take no extra module name", () => {
    for (const { v } of views) {
        for (const mode of ['show', undefined]) {
            const w = { ...v, techniqueHints: mode };
            assert.equal(M.maskKinds(w, new Set()), w);
            const answer = { findings: [] };
            assert.equal(M.maskAnswer(w, answer), answer);
            assert.deepEqual(G.modulesOf(armed(w)).map(m => m.module), G.modulesOf(armed({ ...v, techniqueHints: 'ask' })).map(m => m.module));
        }
        const before = clone(v);
        M.maskKinds(v, new Set());
        assert.deepEqual(v, before, 'the view is not changed');
    }
});

test('the severity word stands alone', () => {
    assert.equal(M.findingLabel({ severity: 'high' }), 'High');
});

test('a finding with no severity has no risk line and no stand-in word', () => {
    const view = { techniqueHints: 'ask', techniques: clone(CARDS), hosts: [{ id: 'web', services: [{ name: 'web', label: 'Admin page' }],
        findings: [{ id: 'x1', alias: 'f1', service: 'web', status: 'unconfirmed', summary: 'Something.' }] }] };
    const seen = M.maskKinds(view, new Set());
    const out = [textOf(FW.info(seen, { prompt: 'msf', module: 'x1', technique: 'default_logins' })), textOf(F.formatListing(seen, { kindShown: new Set() }))].join('\n');
    assert.ok(!/Risk:|undefined|\bLow\b/.test(out), out);
});

test('the title names the type and the risk line the severity, never the two together', () => {
    const view = { techniqueHints: 'ask', techniques: clone(CARDS), hosts: [{ id: 'web', services: [{ name: 'web', label: 'Admin page' }],
        findings: [{ id: 'x1', alias: 'f1', service: 'web', class: 'default_creds', severity: 'high', status: 'unconfirmed' }] }] };
    for (const [shown, title] of [[new Set(['x1']), 'Factory password still set on Admin page'], [new Set(), 'Possible vulnerability on Admin page']]) {
        const seen = M.maskKinds(view, shown);
        const f = seen.hosts[0].findings[0];
        assert.equal(D.findingCli(f, seen.hosts[0].services[0]).title, title);
        const lines = textOf(FW.info(seen, { prompt: 'msf', module: 'x1', technique: 'default_logins' })).split('\n');
        assert.ok(lines.some(l => /^\s*Risk:\s+High$/.test(l)), lines.join(' / '));
    }
});
