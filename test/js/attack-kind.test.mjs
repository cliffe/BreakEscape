// The map lists the attacks of a vulnerability's kind first, only where its row shows that kind, and
// never drops one. Also the screen's words after a win, a dropped card and a saved sign-in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const NV = 'minigames/network-view/';
const { orderedAttacks, kindMatched, onPeople } = await imp(`${NV}attack-order.js`);
const { attacksFor, SERVICE_KINDS } = await imp(`${NV}attack-fit.js`);
const { hailMaryRuns, everyAttack } = await imp(`${NV}hail-mary.js`);
const { modulesOf } = await imp(`${NV}terminal-grammar.js`);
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
    const found = modulesOf(view).map(m => m.attackId);
    assert.equal(found[0], mine);
    assert.deepEqual(sorted(found), sorted(all));
});

test('an ask game whose kind is hidden lists the same whatever the kind is', () => {
    const service = { name: 'files', port: 445 };
    const row = { id: 'h', kind: 'server', services: [service] };
    const view = { techniques: techniques(), techniqueHints: 'ask' };
    const of = (cls) => ({ id: 'f1', service: 'files', status: 'suspected', ...(cls ? { class: cls, kindHidden: true } : {}) });
    const plain = orderedAttacks(view, row, of());
    for (const cls of CLASSES) {
        assert.deepEqual(orderedAttacks(view, row, of(cls)), plain, cls);
        assert.equal(kindMatched(view, row, of(cls)), null);
        const masked = maskKinds({ ...view, hosts: [{ ...row, findings: [{ ...of(cls), alias: 'f1' }] }] });
        assert.deepEqual(modulesOf(masked).map(m => m.attackId), attacksFor(view, row, of()), cls);
    }
    // Once the window has opened the kind, it counts
    assert.equal(kindMatched(view, row, of('misconfig'), new Set(['f1'])), 'misconfig');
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
