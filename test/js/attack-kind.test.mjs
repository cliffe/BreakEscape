// The map lists the attacks of a vulnerability's kind first, only where its row shows that kind, and
// never drops one. Also the screen's words after a win, a dropped card and a saved sign-in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const NV = 'minigames/network-view/';
const { orderedAttacks, kindMatched, onPeople } = await imp(`${NV}attack-order.js`);
const { attacksFor, SERVICE_KINDS } = await imp(`${NV}attack-fit.js`);
const { hailMaryRuns, everyAttack } = await imp(`${NV}hail-mary.js`);
const { modulesOf, allModules, commandFor, parse } = await imp(`${NV}terminal-grammar.js`);
const F = await imp(`${NV}cli-gen/framework-console.js`);
const { realismIds } = await imp(`${NV}realism/index.js`);
const { maskKinds, CLASS_WORDS } = await imp(`${NV}ops-model.js`);
const { nextStep, badgeOf, BADGES, MAP_TEXT } = await imp(`${NV}network-view-map.js`);

const CLASSES = Object.keys(CLASS_WORDS);
const SERVICES = { web: 80, files: 445, print: 9100, camera: 554, remote: 3389, mail: 25, db: 5432, router: 161, pairing: 0, pc: 0, unknown: 4 };
const NAMES = { pairing: 'bluetooth', pc: 'login' };
const techniques = () => Object.fromEntries([...CLASSES, 'odd_class', null]
    .map((c, i) => [`t${i}`, { name: `T${i}`, itemId: `card_${i}`, ...(c ? { worksOn: { class: c } } : {}) }]));
const sorted = (list) => [...list].sort();

test('every held attack for a service stays in shown or more, for every kind of vulnerability and service', () => {
    for (const kind of SERVICE_KINDS) {
        const service = { name: NAMES[kind] || kind, port: SERVICES[kind] };
        const row = { id: 'h', kind: kind === 'pc' ? 'pc' : 'server', services: [service] };
        for (const cls of [...CLASSES, 'odd_class', undefined]) {
            for (const mode of [undefined, 'show', 'ask']) {
                for (const fits of [undefined, ['t0']]) {
                    const view = { techniques: techniques(), techniqueHints: mode };
                    const finding = { id: 'f1', service: service.name, class: cls, status: 'confirmed', fits };
                    const held = attacksFor(view, row, finding).filter(id => !onPeople(view, id));
                    for (const limit of [3, Infinity]) {
                        const r = orderedAttacks(view, row, finding, { limit });
                        assert.deepEqual(sorted([...r.shown, ...r.more]), sorted(held), `${kind} ${cls} ${mode}`);
                        if (fits && held.includes('t0')) assert.ok(r.shown.includes('t0'));
                        const matched = kindMatched(view, row, finding);
                        if (matched) assert.ok(r.shown.every(id => view.techniques[id].worksOn?.class === matched || fits?.includes(id)));
                    }
                    assert.deepEqual(sorted(everyAttack(view, row, finding)), sorted(held));
                }
            }
        }
    }
});

test('the run-everything order and the console search put the same kind first', () => {
    const view = { techniques: techniques() };
    const service = { name: 'files', port: 445 };
    const finding = { id: 'f1', alias: 'f1', service: 'files', class: 'misconfig', status: 'confirmed' };
    const row = { id: 'h', kind: 'server', services: [service], findings: [finding] };
    view.hosts = [row];
    const mine = Object.keys(view.techniques).find(id => view.techniques[id].worksOn?.class === 'misconfig');
    const all = attacksFor(view, row, finding).filter(id => !onPeople(view, id));
    const run = hailMaryRuns(view, row).map(r => r.attackId);
    assert.equal(run[0], mine);
    assert.deepEqual(sorted(run), sorted(all));
    const found = modulesOf(view, 'all').map(m => m.attackId);
    assert.equal(found[0], mine);
    assert.deepEqual(modulesOf(view).map(m => m.attackId), [mine], 'search alone lists the kind on show');
    // search all: the matching ones first, then every other held attack a word could list
    assert.deepEqual(sorted(found.slice(0, all.length)), sorted(all));
    assert.deepEqual(sorted(found), sorted(Object.keys(view.techniques).filter(id => !onPeople(view, id))));
});

test('an ask game whose kind is hidden lists the same whatever the kind is', () => {
    const service = { name: 'files', port: 445 };
    const row = { id: 'h', kind: 'server', services: [service] };
    const view = { techniques: techniques(), techniqueHints: 'ask' };
    const of = (cls) => ({ id: 'f1', service: 'files', status: 'suspected', ...(cls ? { class: cls, kindHidden: true } : {}) });
    const plain = orderedAttacks(view, row, of());
    const game = (cls, shown) => maskKinds({ ...view, hosts: [{ ...row, findings: [{ ...of(cls), alias: 'f1' }] }] }, shown);
    const ids = (v, listing) => modulesOf(v, listing).map(m => m.attackId);
    for (const cls of CLASSES) {
        assert.deepEqual(orderedAttacks(view, row, of(cls)), plain, cls);
        assert.equal(kindMatched(view, row, of(cls)), null);
        assert.deepEqual(ids(game(cls), 'all').slice(0, attacksFor(view, row, of()).length), attacksFor(view, row, of()), cls);
        assert.deepEqual(ids(game(cls)), plain.shown, `search alone, ${cls}`);
    }
    // Once the window has opened the kind, it counts
    assert.equal(kindMatched(view, row, of('misconfig'), new Set(['f1'])), 'misconfig');
    const mine = Object.keys(view.techniques).find(id => view.techniques[id].worksOn?.class === 'misconfig');
    assert.deepEqual(ids(game('misconfig', new Set(['f1']))), [mine], 'the console lists the opened kind first too');
});

// The rows as the console holds them: listed on a network, so each gets a DNS-style name
const onOneLan = (hosts) => ({ network: { id: 'lan' }, networks: [{ id: 'lan', name: 'Office network', hosts }], hosts });

// An ask game on one file share, two cards of each kind, and the finding's kind hidden until the window opens it
const askGame = (cls, opened) => {
    const cards = Object.fromEntries(CLASSES.flatMap(c => [1, 2].map(n => [`${c}_${n}`, { name: `${c} ${n}`, itemId: `card_${c}_${n}`, worksOn: { class: c, ...(c === 'unpatched' ? { product: 'Test Share', versions: ['1.0'] } : {}) } }])));
    const finding = { id: 'f1', alias: 'f1', service: 'files', status: 'suspected', class: cls, kindHidden: true };
    // A named machine and a product on the service: `search <word>` reads both
    const row = { id: 'h', kind: 'device', name: 'files01', address: '10.0.0.5', services: [{ name: 'files', port: 445, product: 'Test Share', version: '1.0' }], findings: [finding] };
    const full = { techniques: cards, techniqueHints: 'ask', ...onOneLan([row]) };
    return { full, row, finding, view: maskKinds(full, new Set(opened ? ['f1'] : [])) };
};
const printed = (view, word) => F.search(view, word).map(l => l.map(s => s.text).join(' ')).join('\n');
const WORDS = ['', 'all', 'files'];
const SHELL = { prompt: 'shell', module: null, technique: null };

test('a hidden kind gives the console no order clue, whichever search is typed', () => {
    for (const word of WORDS) {
        const tables = CLASSES.map(cls => printed(askGame(cls, false).view, word));
        for (const t of tables) assert.equal(t, tables[0], `search ${word}`);
    }
});

test('once opened, search lists the same attacks in the same order as the friendly view', () => {
    for (const cls of CLASSES) {
        const { full, row, finding, view } = askGame(cls, true);
        assert.equal(view.hosts[0].findings[0].kindHidden, true, 'the row keeps the server flag');
        const friendly = { ...full, techniqueHints: 'show' };
        const plain = { ...finding, kindHidden: undefined };
        const want = orderedAttacks(friendly, row, plain);
        const ids = (word) => modulesOf(view, word).map(m => m.attackId);
        assert.deepEqual(ids(''), want.shown, `search, ${cls}`);
        assert.deepEqual(ids('all'), [...want.shown, ...want.more], `search all, ${cls}`);
        assert.deepEqual(want.shown, [`${cls}_1`, `${cls}_2`], cls);
    }
});

test('a number printed before the kind is opened still loads that module afterwards', () => {
    // The last card of the hidden order, so opening its kind moves it to the top of a fresh search
    const last = modulesOf(askGame('misconfig', false).view, 'all').at(-1).attackId;
    const cls = last.replace(/_\d$/, '');
    const closed = askGame(cls, false);
    const opened = askGame(cls, true);
    for (const word of WORDS) {
        const table = modulesOf(closed.view, word);
        assert.notDeepEqual(modulesOf(opened.view, word).map(m => m.attackId), table.map(m => m.attackId), `opening the kind reorders search ${word}`);
        const msf = parse('msfconsole', [], closed.view, SHELL).mode;
        const { mode } = parse(`search ${word}`.trim(), [], closed.view, msf);
        const text = printed(closed.view, word);
        for (const m of table) {
            assert.match(text, new RegExp(`^ *${m.number}\\s+${m.module.replace(/[/{}]/g, '\\$&')}\\s`, 'm'));
            const used = parse(`use ${m.number}`, [], opened.view, mode);
            assert.equal(used.mode?.technique, m.attackId, `search ${word}, use ${m.number}`);
            assert.equal(used.mode?.module, m.findingId);
        }
    }
});

// Types what the console says is typed for a module and gives the module then selected
const reach = (view, command) => {
    let mode = parse('msfconsole', [], view, SHELL).mode;
    for (const step of command.replace(/^msf > /, '').split('; ').slice(0, -1)) mode = parse(step, [], view, mode).mode || mode;
    return { findingId: mode.module, attackId: mode.technique };
};
const everyModuleReached = (view, label) => {
    const all = allModules(view);
    for (const m of all) {
        const ids = { findingId: m.findingId, techniqueId: m.attackId };
        const command = commandFor({ action: 'use', ids }, view);
        if (command.startsWith('msf > use ')) {
            assert.deepEqual(reach(view, command), { findingId: m.findingId, attackId: m.attackId }, `${label}: ${command} [${m.module} shared=${m.shared} row=${m.row.id} port=${m.service?.port} name=${m.row.name} addr=${m.row.address}]`);
            continue;
        }
        // No path can say which: only where two findings of one machine's port share it. A local module has no
        // RHOSTS or RPORT, so any two on its path are twins. The game verb then
        const twins = all.filter(x => x.module === m.module
            && (m.entry?.local || (x.row.id === m.row.id && x.service?.port === m.service?.port)));
        assert.ok(twins.length > 1, `${label}: ${command}`);
        assert.equal(command, `use ${m.attackId} on ${m.alias}`);
    }
};

test('every held attack can be reached by what the console says to type, listed by search or not', () => {
    for (const cls of CLASSES) {
        for (const opened of [false, true]) {
            const { view } = askGame(cls, opened);
            const all = allModules(view);
            assert.deepEqual(sorted(all.map(m => m.attackId)), sorted(Object.keys(view.techniques).filter(id => !onPeople(view, id))));
            assert.ok(all.some(m => !m.shownByDefault), 'some are not in the default list');
            everyModuleReached(view, cls);
        }
    }
});

// Made-up local findings: two on one PC, and one on another
const localRow = (id, address, findings) => ({ id, kind: 'pc', name: id, address, services: [], findings });
const localFinding = (id, alias) => ({ id, alias, local: true, class: 'misconfig', status: 'confirmed' });

test('two local findings on one PC are each reached by what the console says to type', () => {
    const one = [localRow('a', '10.0.0.1', [localFinding('a1', 'f1'), localFinding('a2', 'f2')])];
    const two = [localRow('a', '10.0.0.1', [localFinding('a1', 'f1')]), localRow('b', '10.0.0.2', [localFinding('b1', 'f2')])];
    for (const hosts of [one, two]) {
        const view = { techniques: { local_misconfig: { name: 'Setup mistake', itemId: 'card_l' } }, ...onOneLan(hosts) };
        const offers = allModules(view).map(m => ({ action: 'use', target: m.findingId, ids: { findingId: m.findingId, techniqueId: m.attackId } }));
        assert.equal(offers.length, 2);
        for (const offer of offers) {
            const command = commandFor(offer, view);
            assert.ok(!/RPORT|RHOSTS/.test(command), command);
            const msf = parse('msfconsole', offers, view, SHELL).mode;
            const sent = parse(command, offers, view, msf);
            assert.equal(sent.kind, 'offer', command);
            assert.deepEqual(sent.offer.ids, offer.ids, command);
        }
    }
});

// The machines of a written mission, as the console would hold them once everything is found, with every attack held
const MISSIONS = ['demo_ops_explore', 'demo_ops_recon', 'demo_ops_terminal', 'test_ops_access', 'test_ops_findings', 'test_ops_privilege', 'test_ops_skin'];
const missionView = (name) => {
    const sc = JSON.parse(readFileSync(new URL(`../../scenarios/${name}/scenario.json.erb`, import.meta.url), 'utf8'));
    const addresses = Object.assign({}, ...Object.values(sc.networks || {}).map(n => n.cli?.hosts || {}));
    const hosts = [];
    const walk = (o, key) => {
        if (Array.isArray(o)) return o.forEach(x => walk(x, x?.id));
        if (!o || typeof o !== 'object') return;
        if (Array.isArray(o.services) && o.services.some(s => s?.weaknesses || s?.decoys)) {
            const id = o.id || key;
            const findings = o.services.flatMap(s => [...(s.weaknesses || []), ...(s.decoys || [])]
                .map(w => ({ id: `${id}.${s.name}.${w.id}`, service: s.name, class: w.class, status: 'confirmed', severity: w.severity })));
            hosts.push({ id, kind: o.kind || 'device', name: o.name, ...addresses[id], services: o.services, findings });
        }
        for (const [k, v] of Object.entries(o)) walk(v, k);
    };
    walk(sc, name);
    let n = 0;
    for (const h of hosts) for (const f of h.findings) f.alias = `f${(n += 1)}`;

    const techniques = { ...Object.fromEntries(realismIds().map(id => [id, { name: id, itemId: `card_${id}` }])), ...sc.techniques };
    return { techniques, ...onOneLan(hosts) };
};

test('search reads a service with no product, name or host name without failing', () => {
    const { view } = askGame('unpatched', false);
    for (const host of view.hosts) for (const service of host.services) delete service.product;
    for (const word of ['zzz-nothing', 'files']) assert.doesNotThrow(() => F.search(view, word), word);
});

test('no module name the console prints holds a machine\'s row id', () => {
    for (const name of MISSIONS) {
        const view = missionView(name);
        const all = allModules(view);
        assert.ok(view.hosts.length && all.length, name);
        for (const m of all) {
            const command = commandFor({ action: 'use', ids: { findingId: m.findingId, techniqueId: m.attackId } }, view);
            for (const h of view.hosts) {
                assert.ok(!m.module.includes(h.id), `${name}: ${m.module}`);
                // The game verb names only the card and the finding's alias
                if (command.startsWith('msf >')) assert.ok(!command.includes(h.id), `${name}: ${command}`);
            }
        }
        everyModuleReached(view, name);
    }
});

const root = (h) => h.view().container;
const heading = (h) => root(h).querySelector('[data-finding="f1"] .nv-attacks-head')?.textContent;

test('the heading says which list it is', async () => {
    const body = loadFixture('techniques');
    delete body.techniqueHints;
    const f1 = body.footholds[0].hosts.flatMap(x => x.findings || []).find(f => f.id === 'f1' || f.alias === 'f1');
    delete f1.fits;
    body.techniques = { a: { name: 'A', itemId: 'card_a', worksOn: { class: f1.class } } };
    let h = await mount(body);
    assert.equal(heading(h), 'Attacks that match');
    h.end();
    body.techniques = { a: { name: 'A', itemId: 'card_a' } };
    h = await mount(body);
    assert.equal(heading(h), 'Attacks for this service');
    h.end();
});

test('after a win the next step says you are in, and a saved sign-in is not yet "Compromised"', () => {
    const row = { id: 'h', kind: 'pc', host: 'PC1', services: [], findings: [{ id: 'f1', status: 'confirmed' }], session: { via: 'technique' } };
    assert.equal(nextStep({}, row, null), 'Next: you are in. Press Open to look around.');
    const saved = { ...row, session: null };
    const by = new Map([['f1', { name: 'A', grant: 'credential' }]]);
    assert.equal(BADGES[badgeOf(saved, null, by, {})], 'Sign-in found');
    assert.equal(BADGES[badgeOf(row, null, by, {})], 'Compromised');
});

test('a win is still there when the screen is closed and opened again', async () => {
    const body = loadFixture('techniques');
    const h = await mount(body);
    const game = window.gameState;
    const finding = h.view().view.hosts?.flatMap(r => r.findings || [])[0]
        || h.view().allRows().flatMap(r => r.findings || [])[0];
    h.view().noteWorked(`a@${finding.id}`, { grant: 'record' });
    const kept = h.view().workedBy;
    h.end();
    window.startNetworkViewMinigame(body.footholds[0].id);
    await settle();
    assert.equal(window.gameState, game);
    assert.equal(h.view().workedBy, kept);
    h.end();
});

test('a card dropped on a false or fixed vulnerability says why, and the line goes with the machine', async () => {
    for (const [change, words] of [[{ status: 'false' }, MAP_TEXT.dropFalse], [{ status: 'confirmed', fixed: true }, MAP_TEXT.dropFixed]]) {
        const body = loadFixture('techniques');
        const hosts = body.footholds[0].hosts;
        const host = hosts.find(x => x.findings?.length);
        Object.assign(host.findings[0], change);
        const h = await mount(body);
        const notice = () => root(h).querySelector('.network-view-notice')?.textContent || '';
        root(h).querySelector(`[data-choose="${host.id}"]`).click();
        await h.view().dropCard(Object.keys(body.techniques)[0], host.findings[0].alias);
        await settle();
        assert.ok(notice().includes(words), notice());
        root(h).querySelector(`[data-choose="${hosts.find(x => x.id !== host.id).id}"]`).click();
        await settle();
        assert.ok(!notice().includes(words), notice());
        h.end();
    }
});

test('the read-only commands panel offers no command it does not have', async () => {
    const { mountLogPanel, PANEL_OPENING_TEXT } = await imp(`${NV}terminal-log-panel.js`);
    const fmt = await imp(`${NV}terminal-format.js`);
    const log = fmt.logFor('kind-test', { create: true });
    const el = document.createElement('div');
    const panel = mountLogPanel(el, 'kind-test');
    assert.equal(el.textContent, PANEL_OPENING_TEXT);
    const first = el.querySelector('.network-term-line-out');
    assert.ok(el.querySelector('.network-term-logpanel-empty'));
    fmt.appendLine(log, [{ text: '$ unplug', cls: 'prompt' }]);
    panel.refresh();
    assert.equal(el.querySelector('.network-term-line-out'), first);
    assert.equal(el.querySelector('.network-term-logpanel-empty'), null);
    panel.destroy();
    fmt.dropLog('kind-test');
});
