// The advisory number in the simple view, Mythos's lines and the Console (advisory-tag.js): one id for one
// finding everywhere, only for a flaw in a product whose kind is shown.
// Run with: node test/js/network-view-advisory.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const { logFor, dropLog } = await imp('minigames/network-view/terminal-format.js');
const { forgetAssistantMemory } = await imp('minigames/network-view/hail-runner.js');
const { vulns } = await imp('minigames/network-view/cli-gen/framework-console.js');
const { _resetAddressMemory } = await imp('minigames/network-view/terminal-addresses.js');
const { seedNumber, shownId } = await imp('minigames/network-view/realism/advisory.js');
const { advisoryTag } = await imp('minigames/network-view/advisory-tag.js');

const ID = /CVE-\d{4}-9\d{5}/g;
const YEAR = new Date().getFullYear();
const FLAW = 'web01.web.old_banner';   // alias f10, class unpatched

const store = {};
Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } }
});
window.breakEscapeConfig = { gameId: 41 };

test.beforeEach(() => {
    forgetAssistantMemory();
    for (const k of Object.keys(store)) delete store[k];
    _resetAddressMemory();
});
test.afterEach(() => { const v = window.MinigameFramework?.currentMinigame; if (v) { dropLog(v.footholdId); v.endMinigame?.(); } window.MinigameFramework?.endMinigame?.(false, null); });

/** The techniques fixture with `edit(finding)` run on every finding. */
function body(edit = () => {}, { ask = false } = {}) {
    const b = loadFixture('techniques');
    b.techniques = { a1: { name: 'Attack 1', summary: '', itemId: 'card_1' } };
    delete b.techniqueHints;
    if (ask) b.techniqueHints = 'ask';
    const entry = b.footholds[0];
    for (const host of [...entry.hosts, ...entry.networks.flatMap(x => x.hosts)]) {
        for (const f of host.findings) { delete f.fits; edit(f, host); }
    }
    return b;
}
const hidden = (f) => Object.assign(f, { kindHidden: true });

const root = () => window.MinigameFramework.currentMinigame.container;
const chips = (alias) => [...root().querySelectorAll(`.network-finding[data-finding="${alias}"] .network-finding-advisory`)].map(e => e.textContent);
const consoleIds = (h) => JSON.stringify(vulns(h.view().terminalView())).match(ID) || [];
const stated = (h) => {
    const out = [];
    const walk = (v) => {
        if (!v || typeof v !== 'object') return;
        if ('advisory' in v && 'alias' in v) out.push(v);
        Object.values(v).forEach(walk);
    };
    walk(h.view().getTestState());
    return out;
};
const lines = (h) => (logFor(h.view().footholdId)?.lines || []).map(l => l.map(s => s.text).join(''));
const tick = () => new Promise(r => setTimeout(r, 10));
async function cast(b) {
    const h = await mount(b, { hold: true, params: { assistant: { tokens: 12000 }, hailGapMs: 0 } });
    h.view().castTarget = 'web01';
    h.view().startCast();
    await settle(); await tick(); await settle();
    return h;
}

test('the simple view, Mythos and the Console show one id, also after the record is reread', async () => {
    const make = () => body((f) => { if (f.id === FLAW) f.status = 'unconfirmed'; });
    let h = await cast(make());
    const [id] = chips('f10');
    assert.match(id, new RegExp(`^CVE-${YEAR}-9\\d{5}$`));
    assert.deepEqual(consoleIds(h), [id]);
    assert.equal(stated(h).find(f => f.alias === 'f10').advisory, id);
    assert.ok(lines(h).some(t => t.includes(`f10 (${id})`)), lines(h).join('\n'));

    // A saved number that is not the seeded one is the one every view uses after a reread
    h.end();
    dropLog('jack_a');
    const key = 'breakEscape.consoleAddresses.41';
    const record = JSON.parse(store[key]);
    assert.ok(record.advisory.numbers[FLAW]);
    record.advisory.numbers[FLAW] = '12345';
    store[key] = JSON.stringify(record);
    _resetAddressMemory();
    forgetAssistantMemory();
    h = await cast(make());
    const saved = shownId('12345', record.advisory.day);
    assert.deepEqual(chips('f10'), [saved]);
    assert.deepEqual(consoleIds(h), [saved]);
    assert.ok(lines(h).some(t => t.includes(`f10 (${saved})`)));
});

test('a false finding skipped by Mythos is named with the same id', async () => {
    // A machine with only a false finding starts no run at all, so it gets a second, tested one
    const b = body((f) => { if (f.id === FLAW) f.status = 'false'; });
    const entry = b.footholds[0];
    for (const host of [...entry.hosts, ...entry.networks.flatMap(x => x.hosts)]) {
        if (host.id === 'web01') host.findings.push({ ...host.findings[0], id: 'web01.web.other', alias: 'f11', status: 'confirmed', class: 'default_creds' });
    }
    const h = await cast(b);
    const [id] = chips('f10');
    assert.ok(id);
    assert.ok(lines(h).some(t => t.includes(`f10 (${id})`)), lines(h).join('\n'));
});

test('two findings whose seeded numbers clash keep two ids, the same in every view', async () => {
    const seen = new Map();
    let pair = null;
    for (let i = 0; !pair; i++) {
        const id = `web01.web.c${i}`;
        const n = seedNumber(id);
        if (seen.has(n)) pair = [seen.get(n), id]; else seen.set(n, id);
    }
    const b = body();
    const row = b.footholds[0].networks.flatMap(x => x.hosts).concat(b.footholds[0].hosts).filter(x => x.id === 'web01');
    for (const host of row) host.findings = pair.map((id, i) => ({ ...host.findings[0], id, alias: `f${20 + i}` }));
    const h = await mount(b);
    const shown = [...chips('f20'), ...chips('f21')];
    assert.equal(new Set(shown).size, 2);
    assert.deepEqual(consoleIds(h).sort(), [...shown].sort());
});

test('only a flaw in a product has a number', async () => {
    const h = await mount(body());
    assert.deepEqual(chips('f1'), []);
    assert.equal(stated(h).find(f => f.alias === 'f1').advisory, null);
    assert.equal(chips('f10').length, 1);
    assert.equal(advisoryTag(h.view().terminalView(), { id: 'x', local: true, class: 'misconfiguration' }), '');
    assert.equal(advisoryTag(h.view().terminalView(), null), '');
});

test('ask mode: nothing anywhere while the kind is hidden, then the id once it is open', async () => {
    const h = await cast(body((f) => { hidden(f); if (f.id === FLAW) f.status = 'unconfirmed'; }, { ask: true }));
    assert.equal(root().querySelector('.network-finding-advisory'), null);
    assert.doesNotMatch(document.body.innerHTML, /CVE-|advisor/i);
    assert.doesNotMatch(JSON.stringify(stated(h).map(f => f.advisory)), /CVE/);
    assert.doesNotMatch(JSON.stringify(h.view().getTestState()), /CVE-/);
    assert.ok(lines(h).some(t => t.includes('f10')), 'Mythos named it');
    assert.doesNotMatch(lines(h).join('\n'), /CVE-|advisor|f10 \(/i);
    assert.deepEqual(consoleIds(h), []);

    h.view().showKind(FLAW);
    h.view().redraw();
    await settle();
    const [id] = chips('f10');
    assert.ok(id);
    assert.deepEqual(consoleIds(h), [id]);
    assert.equal(stated(h).find(f => f.alias === 'f10').advisory, id);
});

const PLACEHOLDER = 'CVE-0000-31416';
const written = (f) => {
    if (f.id !== FLAW) return;
    Object.assign(f, { status: 'unconfirmed', summary: `Old build (${PLACEHOLDER}).`, cli: { advisories: [PLACEHOLDER] } });
};

for (const ask of [false, true]) {
    test(`a mission's placeholder id never reaches the screen${ask ? ' (ask mode, hidden)' : ''}`, async () => {
        const b = body((f) => { written(f); if (ask) hidden(f); }, { ask });
        const h = await mount(b, { hold: true });
        const clean = () => {
            assert.doesNotMatch(document.body.innerHTML, /CVE-0000/);
            assert.doesNotMatch(JSON.stringify(h.view().getTestState()), /CVE-0000/);
        };
        clean();
        if (ask) assert.doesNotMatch(document.body.innerHTML, /CVE-/);
        if (!ask) assert.deepEqual(chips('f10'), [`CVE-${YEAR}-931416`]);
        root().querySelector('[data-finding="f10"] [data-action="confirm"]').click();
        await settle();
        const finding = { id: FLAW, alias: 'f10', hostId: 'web01', service: 'web', class: 'unpatched',
            severity: 'high', status: 'false', summary: `Old build (${PLACEHOLDER}).`, falseBecause: `Patched, see ${PLACEHOLDER}.`, needs: [] };
        // The view is fetched again after the answer, so the server's copy changes too
        const entry = b.footholds[0];
        for (const host of [...entry.hosts, ...entry.networks.flatMap(x => x.hosts)]) {
            host.findings = host.findings.map(f => (f.id === FLAW ? finding : f));
        }
        await h.release({ success: true, finding });
        await tick(); await settle();
        assert.ok(root().querySelector('[data-finding="f10"] .network-finding-reason'));
        clean();
        // The test has settled the finding, so its kind is open: the chip and its words carry one id
        const [id] = chips('f10');
        assert.match(id, /^CVE-\d{4}-9\d{5}$/);
        assert.deepEqual([...new Set(root().querySelector('[data-finding="f10"]').textContent.match(ID))], [id]);
    });
}

test('a hostile written id is drawn as text', async () => {
    const nasty = '<img src=x onerror=alert(1)>';
    await mount(body((f) => { if (f.id === FLAW) f.cli = { advisories: [nasty] }; }));
    assert.deepEqual(chips('f10'), [nasty]);
    assert.equal(root().querySelector('.network-finding-advisory img'), null);
});

const CARD_ABOUT = 'servers still open to CVE-0000-11111';
/** A Run refused with `answer`: the view, and the card and finding it was aimed with. */
async function refused(skin, findingId, edit, answer) {
    const b = body((f) => { f.status = 'confirmed'; edit(f); });
    b.techniques.a1.families = [{ id: 'fam', name: 'Family', about: CARD_ABOUT }];
    const h = await mount(b, { params: { skin } });
    window.ApiClient.networkTechnique = async () => answer;
    await h.view().dispatch({ action: 'use', target: `a1|${findingId}`, ids: { findingId } });
    await settle(); await tick(); await settle();
    return h;
}

test('a refusal line: the card keeps its own id, the finding its number', async () => {
    const edit = (f) => { if (f.id === FLAW) f.summary = `Old build (${PLACEHOLDER}).`; };
    const h = await refused('cli', FLAW, edit, { success: false, reason: 'wrong_family' });
    const id = advisoryTag(h.view().terminalView(), h.view().terminalView().networks.flatMap(x => x.hosts)
        .concat(h.view().terminalView().hosts || []).flatMap(x => x.findings || []).find(f => f.id === FLAW));
    assert.match(id, /^CVE-\d{4}-9\d{5}$/);
    assert.ok(h.view().notice.includes(CARD_ABOUT), h.view().notice);
    assert.deepEqual(h.view().notice.match(ID), [id]);
    assert.doesNotMatch(h.view().notice, /31416/);
});

test('a need label is unchanged when the finding has no number, in the notice and on the map', async () => {
    const answer = { success: false, reason: 'need_unmet', need: { kind: 'item', label: 'badge TRN-0000-0101' } };
    let h = await refused('cli', 'web.web.factory_login', () => {}, answer);
    assert.ok(h.view().notice.includes('Missing: badge TRN-0000-0101'), h.view().notice);
    h.end();
    dropLog('jack_a');
    h = await refused('gui', 'web.web.factory_login', () => {}, answer);
    const box = root().querySelector('[data-finding="f1"] .nv-result');
    assert.ok(box.textContent.includes('Missing: badge TRN-0000-0101'), box.textContent);
});
