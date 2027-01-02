// The network view's technique cards, S3 (ops core plan 5.5, 11.3): the Techniques panel, select a
// finding then a card then Use through `perform`, a drag sending the same request, every refusal's
// words from REFUSAL_TEXT, `hostAction` and `openHere`, the access tag, the compromise bolt on a host
// row, the session handover and the keyring refetch, hostile strings, getTestState. The real view,
// base minigame and network-links.js run against jsdom; the API client is a stub that records calls.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'network-view-tech-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
put('utils/display-dashes.js', 'export function displayDashes(s) { return s; }\n');
for (const f of ['utils/escape-html.js', 'utils/more-below.js', 'utils/scroll-cue.js', 'utils/author-html.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'systems/global-writer.js', 'utils/remote-host-text.js', 'utils/sync-before-fetch.js', 'systems/network-links.js',
    'utils/desktop-answer.js', 'utils/container-read.js', 'utils/read-action.js', 'minigames/ops-cracker/ops-cracker-model.js',
    'minigames/framework/base-minigame.js', 'minigames/network-view/ops-model.js', 'minigames/network-view/cracker-run.js', 'minigames/network-view/cli-gen/cracker-console.js', 'minigames/network-view/attack-words.js', 'minigames/network-view/attack-fit.js',
    'minigames/network-view/attack-order.js',
    'minigames/network-view/hail-mary.js', 'minigames/network-view/hail-runner.js', 'minigames/network-view/mythos-step-up.js', 'minigames/network-view/mythos.js',
    'minigames/network-view/view-texts.js', 'minigames/network-view/view-controls.js', 'minigames/network-view/network-view-panels.js', 'minigames/network-view/advisory-tag.js', 'minigames/network-view/network-view-map.js',
    'minigames/network-view/terminal-grammar.js',
    'minigames/network-view/terminal-format.js',
    'minigames/network-view/skin-choice.js',
    'minigames/network-view/network-view-terminal.js',
    'minigames/network-view/terminal-suggest.js',
    'minigames/network-view/terminal-log-lines.js',
    'minigames/network-view/terminal-addresses.js',
    'minigames/network-view/explain-hint.js',
    'minigames/network-view/terminal-clock.js',
    'minigames/network-view/local-console.js',
    'minigames/network-view/cli-gen/local-look.js',
    'minigames/network-view/cli-gen/reveal.js',
    'minigames/network-view/cli-gen/range-scan.js',
    'minigames/network-view/cli-gen/run-lands.js',
    'minigames/network-view/cli-gen/clean-text.js',
    'minigames/network-view/cli-gen/explain.js',
    'minigames/network-view/terminal-log-panel.js',
    'minigames/network-view/cli-gen/defaults.js',
    'minigames/network-view/cli-gen/host-address.js',
    'minigames/network-view/realism/advisory.js',
    'minigames/network-view/realism/borrowed-authority.js',
    'minigames/network-view/realism/local-misconfig.js',
    'minigames/network-view/realism/cover-story.js',
    'minigames/network-view/realism/default-logins.js',
    'minigames/network-view/realism/failures.js',
    'minigames/network-view/realism/fake-page.js',
    'minigames/network-view/realism/fill.js',
    'minigames/network-view/realism/forum-module.js',
    'minigames/network-view/realism/index.js',
    'minigames/network-view/realism/leftover-accounts.js',
    'minigames/network-view/realism/missing-updates.js',
    'minigames/network-view/realism/read-in-clear.js',
    'minigames/network-view/realism/shared-accounts.js',
    'minigames/network-view/realism/urgency.js',
    'minigames/network-view/cli-gen/scanner-output.js',
    'minigames/network-view/cli-gen/scanner-errors.js',
    'minigames/network-view/cli-gen/msf-table.js',
    'minigames/network-view/cli-gen/help-pages.js',
    'minigames/network-view/cli-gen/msf-route.js',
    'minigames/network-view/cli-gen/msf-banner.js',
    'minigames/network-view/cli-gen/session-fs.js',
    'minigames/network-view/cli-gen/session-desktop.js',
    'minigames/container/container-item-image.js',
    'minigames/network-view/cli-gen/session-machine.js',
    'minigames/network-view/cli-gen/session-tools.js',
    'minigames/network-view/cli-gen/pivot.js',
    'minigames/network-view/cli-gen/session-shell.js',
    'minigames/network-view/cli-gen/framework-console.js',
    'minigames/network-view/cli-gen/registry.js',
    'minigames/network-view/network-view-minigame.js', 'utils/compromise-bolt.js', 'minigames/network-view/compromised-host.js']) copy(f);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const V = await imp('minigames/network-view/network-view-minigame.js');
const { NetworkViewMinigame } = V;
const M = await imp('minigames/network-view/ops-model.js');
const { WIN_PRESS_MS } = await imp('minigames/network-view/network-view-map.js');
const { NetworkLinks } = await imp('systems/network-links.js');

const settle = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };

const net = { id: 'lab_net', name: 'Lab network' };
const foothold = { id: 'jack_a', via: 'jack', name: 'Drop box: lab', itemId: 'netlink_jack_a', sourceId: 'port_a', network: net };
const PRINTER = { id: 'print01', kind: 'device', name: 'Second floor printer', sprite: 'pnw_portable_printer1' };
const SWEPT_PRINTER = { ...PRINTER, scanned: true,
    services: [{ name: 'web', label: 'web', port: 80, product: 'Brackley PrintPanel', version: '2.0' }] };
const PC = { id: 'desk_pc', kind: 'pc', name: 'Desk PC', host: 'LAB-01', sprite: 'pc_desktop', headless: false, remoteSignIn: true };

const heldCopies = new Set();
let serverHints = '';
let calls, answer, events, scanImpl, checkImpl, confirmImpl, techImpl, jacks, opened, noted, keyringCalls, hintImpl, hintFamily, hintSeverity, hintMissing;
const view = () => window.MinigameFramework.currentMinigame;
const q = (sel) => document.querySelector(sel);
const sweepBtn = () => q('[data-network-id] [data-action="sweep"]');
const scanBtn = (id) => q(`[data-host-id="${id}"] [data-action="scan"]`);
const named = (n) => events.filter(([e]) => e === n).map(([, d]) => d);

function framework() {
    return {
        currentMinigame: null, mainGameScene: {},
        startMinigame(type, container, params) {
            if (this.currentMinigame) this.endMinigame(false, null);
            const el = document.createElement('div');
            document.body.appendChild(el);
            const m = new NetworkViewMinigame(el, params);
            m._sceneType = type;
            this.currentMinigame = m;
            m.init(); m.start();
            return m;
        },
        endMinigame(success, result) {
            const m = this.currentMinigame;
            if (!m || m._ending) return;
            m._ending = true;
            m.cleanup();
            m.params?.onComplete?.(success, result);
            if (this.currentMinigame === m) this.currentMinigame = null;
            m.container?.remove?.();
        }
    };
}

// `entry` is the foothold's GET /network entry fields beyond the foothold itself, EXCEPT `techniques`:
// the server sends that map at the TOP LEVEL of the body, beside `footholds` (network_ops.rb
// network_view; plan line 1294), so it is lifted out of `entry` into the body here. The view is then
// fed by the real NetworkLinks.refresh, which is what carries the map on to the stored view (B1).
function setup(entry = {}, { unplug = false } = {}) {
    const { techniques, ...entryFields } = entry;
    window.MinigameFramework?.endMinigame?.(false, null);
    calls = []; events = []; scanImpl = null; checkImpl = null; confirmImpl = null; techImpl = null; opened = []; noted = []; keyringCalls = 0; hintImpl = null; hintFamily = null; hintSeverity = null; hintMissing = false;
    // `techniqueHints` is the server's, beside `footholds` (hintsTest sets the mode)
    answer = { footholds: [{ ...foothold, hosts: [], networks: [], ...entryFields }], ...(techniques ? { techniques } : {}), ...(serverHints ? { techniqueHints: serverHints } : {}) };
    assert.equal('techniques' in answer.footholds[0], false, 'the fixture is the server body shape: no techniques on the entry');
    document.body.innerHTML = '';
    window.eventDispatcher = { emit: (n, d) => events.push([n, d]) };
    window.gameAlert = () => {};
    window.gameState = { globalVariables: {} };
    window.applyInventoryDelta = () => {};
    window.inventory = { items: [] };
    window.ApiClient = {
        network: async (id, { hint } = {}) => {
            calls.push(hint ? ['hint', id, hint] : ['network', id]);
            const body = JSON.parse(JSON.stringify(answer));
            // The server's "ask" answer: `fits` on the hinted row only
            if (hint) {
                const fits = hintImpl ? await hintImpl(hint) : [];
                for (const h of body.footholds[0].hosts) for (const f of h.findings || []) if (f.id === hint) { f.fits = fits; if (hintFamily) f.family = hintFamily; if (hintSeverity) f.severity = hintSeverity; if (hintMissing) f.missing = true; }
            }
            return body;
        },
        networkScan: async (fid, params) => {
            calls.push(['scan', fid, params]);
            if (scanImpl) return scanImpl(fid, params);
            throw Object.assign(new Error('unset'), { status: 500 });
        },
        networkCheck: async (fid, params) => {
            calls.push(['check', fid, params]);
            if (checkImpl) return checkImpl(fid, params);
            throw Object.assign(new Error('unset'), { status: 500 });
        },
        networkConfirm: async (fid, params) => {
            calls.push(['confirm', fid, params]);
            if (confirmImpl) return confirmImpl(fid, params);
            // A Run tests an untested finding first: unless a test says otherwise, the check proves it real
            const found = answer.footholds[0].hosts.flatMap(h => h.findings || []).find(f => f.id === params.findingId);
            if (found) return { success: true, finding: { ...found, status: 'confirmed' } };
            throw Object.assign(new Error('unset'), { status: 500 });
        },
        networkTechnique: async (fid, params) => {
            calls.push(['technique', fid, params]);
            if (techImpl) return techImpl(fid, params);
            throw Object.assign(new Error('unset'), { status: 500 });
        },
        networkUnplug: async (jackId) => { calls.push(['unplug', jackId]); return { success: true, added: [], removed: ['netlink_jack_a'], endedPcIds: [] }; }
    };
    window.pcSessions = { noteTechniqueSession: (...a) => noted.push(a), remoteViewFoothold: (id) => (heldCopies.has(id) ? 'jack_a' : null) };
    heldCopies.clear();
    window.keyring = { refresh: () => { keyringCalls++; return Promise.resolve(); } };
    window.openRemoteDesktop = (pcId, fid) => opened.push([pcId, fid]);
    window.MinigameFramework = framework();
    window.startNetworkViewMinigame = (footholdId, { unplugJack = null } = {}) =>
        window.MinigameFramework.startMinigame('network-view', null, { title: 'Link', footholdId, unplugJack, learnHint: window.gameScenario?.networkView?.learnHint });
    window.networkLinks = new NetworkLinks();
    window.networkLinks.load([foothold], ['port_a']);
    if (unplug) window.networkLinks.trip = { footholdId: 'jack_a', atJack: 'port_a' };
}
async function open(unplugJack = null) {
    window.startNetworkViewMinigame('jack_a', { unplugJack });
    await settle();
}
after(() => { window.MinigameFramework?.endMinigame?.(false, null); });
const deferred = () => { let resolve, reject; const p = new Promise((a, b) => { resolve = a; reject = b; }); return { p, resolve, reject }; };


window.HTMLCanvasElement.prototype.getContext = function () {
    return { fillStyle: '', fillRect() { (globalThis.__rects ||= []).push(1); } };
};

const SVC = { name: 'web', label: 'web', port: 80, product: 'Brackley PrintPanel', version: '2.0' };
const mkFinding = (over = {}) => ({ id: 'print01.web.factory_login', alias: 'f1', hostId: 'print01', service: 'web', class: 'default_creds',
    severity: 'high', summary: 'A factory sign-in still works.', status: 'confirmed',
    needs: [{ kind: 'credential', label: 'An account on this host', met: true }], ...over });
const F1 = mkFinding();
const F2 = mkFinding({ id: 'print01.web.old_banner', alias: 'f2', class: 'unpatched', status: 'unconfirmed', needs: undefined });
const CARD_A = { name: 'Factory defaults page', summary: 'A page of factory sign-ins.', worksOn: { class: 'default_creds' }, itemId: 'card_a_item' };
const CARD_B = { name: 'Old firmware note', summary: 'Notes on out of date firmware.', worksOn: { class: 'unpatched', product: 'Brackley PrintPanel', versions: ['1.9', '2.0'] }, itemId: 'card_b_item' };
const printerRow = (over = {}) => ({ ...PRINTER, scanned: true, services: [SVC], findings: [F1, F2], ...over });
const ENTRY = (over = {}, rowOver = {}) => {
    const hosts = [printerRow(rowOver)];
    return { hosts, networks: [{ id: 'lab_net', name: 'Lab network', route: 'up', via: null, hosts, swept: true, ops: true }],
        techniques: { factory_defaults: CARD_A, old_firmware: CARD_B }, ...over };
};
// On the map the held attacks are listed under each finding: a card and its pick button are scoped to one
const attack = (alias, card) => q(`[data-finding="${alias}"] [data-technique="${card}"]`);
const pickEl = (alias, card) => q(`[data-finding="${alias}"] [data-technique="${card}"] [data-action="select-technique"]`);
const pick = async (alias, card) => { pickEl(alias, card).click(); };
const attackIds = (alias) => [...document.querySelectorAll(`[data-finding="${alias}"] [data-technique]`)].map(c => c.dataset.technique);
// Where a finding's kind shows, cards of other kinds wait behind "Show N more"
const showAll = () => { while (q('[data-more]')) q('[data-more]').click(); };
const useBtn = () => q('[data-techniques] [data-action="use"]');
const techCalls = () => calls.filter(c => c[0] === 'technique');

test('a view with no techniques map has no panel, no select or use control, and no new state keys', async () => {
    setup({ hosts: [PC], networks: [{ id: 'lab_net', name: 'Lab network', route: 'up', via: null, hosts: [PC] }] });
    await open();
    assert.equal(document.querySelectorAll('[data-techniques], [data-technique], [data-action="use"], [data-action="select-technique"]').length, 0);
    const st = view().getTestState();
    for (const k of ['techniques', 'selectedFinding', 'selectedTechnique', 'use', 'canUse', 'grant']) assert.equal(k in st, false, k);
    assert.deepEqual(Object.keys(st.rows[0]).sort(), ['action', 'host', 'id', 'kind', 'name', 'selector', 'session']);
});

test('held cards but no machine answering: no Techniques panel', async () => {
    setup(ENTRY({ hosts: [], networks: [{ id: 'lab_net', name: 'Lab network', route: 'up', via: null, hosts: [], swept: true, ops: true }] }));
    await open();
    assert.equal(document.querySelectorAll('[data-techniques], [data-technique]').length, 0);
});

test('the panel lists held cards with name and summary, no works-on line, and nothing says which card fits which finding', async () => {
    // No class sent: the kind is not on screen, so the list is the service's whole
    setup(ENTRY({}, { findings: [{ ...F1, class: undefined }, { ...F2, class: undefined }] }));
    await open();
    // The card naming the product and version comes first
    for (const alias of ['f1', 'f2']) assert.deepEqual(attackIds(alias), ['old_firmware', 'factory_defaults']);
    const a = attack('f1', 'factory_defaults');
    assert.equal(a.querySelector('.nv-attack-name').textContent, 'Factory defaults page');
    assert.equal(a.querySelector('.nv-attack-summary').textContent, 'A page of factory sign-ins.');
    assert.equal(document.querySelector('.network-technique-works'), null, 'the map leaves out what a card works on');
    assert.ok(!document.body.textContent.includes('versions 1.9') && !document.body.textContent.includes('Families:'));
    assert.equal(useBtn().disabled, true, 'Use waits for a pair');
    // fit is not in the DOM before Use: no finding or card element names the other
    assert.equal(q('[data-finding="f1"] .nv-attacks').outerHTML, q('[data-finding="f2"] .nv-attacks').outerHTML, 'both findings offer the same, unmarked');
    assert.equal(document.querySelector('.nv-attack-fit'), null);
    assert.ok(!document.body.innerHTML.includes('card_a_item'));
    for (const c of document.querySelectorAll('[data-technique]')) assert.ok(!/\bf[12]\b|print01\.web/.test(c.outerHTML), 'a card names no finding');
    const st = view().getTestState();
    assert.deepEqual(st.techniques.map(t => t.id), ['factory_defaults', 'old_firmware']);
    assert.equal(st.techniques[0].itemId, 'card_a_item');
    const json = JSON.stringify(st);
    for (const t of st.techniques) assert.ok(!('fits' in t) && !('finding' in t));
    for (const f of st.rows.find(r => r.id === 'print01').findings) assert.ok(!JSON.stringify(f).includes('factory_defaults'), json.length > 0);
    assert.equal(st.selectedFinding, null);
});

test('hostile card names, summaries, works-on products and grant names are shown as text only', async () => {
    const evil = '<img src=x onerror="window.__pwn=1"><b>x</b>';
    setup(ENTRY({ techniques: { evil_card: { name: evil, summary: evil, worksOn: { class: 'unpatched', product: evil, versions: [evil] }, itemId: 'i1' } } }));
    await open();
    const card = attack('f1', 'evil_card');
    assert.equal(card.querySelector('img'), null);
    assert.equal(card.querySelector('b'), null);
    assert.equal(card.querySelector('.nv-attack-name').textContent, evil);
    assert.equal(card.querySelector('.nv-attack-summary').textContent, evil);
    assert.equal(document.querySelector('.network-technique-works'), null);
    assert.equal(window.__pwn, undefined);
    // a session grant names the host and the account: also text
    techImpl = async () => ({ success: true, grant: 'session', session: { npcId: 'n', displayName: evil, via: 'technique', access: 'admin' } });
    window.openRemoteDesktop = undefined;
    await pick('f1', 'evil_card');
    useBtn().click();
    await settle();
    assert.equal(q('.network-finding-worked img'), null);
    assert.ok(q('.network-finding-worked').textContent.startsWith(`${evil} worked. `));
    assert.equal(q('.network-view-notice img'), null);
});

test('select a finding, select a card, Use: one request through perform with the held item id and the built finding id', async () => {
    setup(ENTRY());
    await open();
    showAll();
    techImpl = async () => ({ success: true, grant: 'credential', keyringChanged: true });
    useBtn().click();
    await settle();
    assert.equal(techCalls().length, 0, 'Use with nothing picked sends nothing');
    q('[data-finding="f1"] [data-action="select-finding"]').click();
    assert.equal(view().getTestState().selectedFinding, 'f1');
    assert.equal(useBtn().disabled, true, 'a finding alone is not a pair');
    pickEl('f1', 'factory_defaults').click();
    assert.equal(useBtn().disabled, false);
    assert.equal(view().getTestState().canUse, true);
    assert.equal(q('[data-finding="f1"]').dataset.selected, 'true');
    assert.equal(pickEl('f1', 'factory_defaults').getAttribute('aria-pressed'), 'true');
    assert.equal(pickEl('f2', 'factory_defaults').getAttribute('aria-pressed'), 'false', 'the pick belongs to one finding');
    useBtn().click();
    assert.equal(useBtn().disabled, true, 'disabled in the same tick as the press');
    assert.deepEqual(view().getTestState().pending, ['use:factory_defaults|print01.web.factory_login']);
    assert.equal(useBtn().textContent, 'Running...', 'the map’s Run button says the phase');
    useBtn().click();
    await settle();
    assert.deepEqual(techCalls(), [['technique', 'jack_a', { findingId: 'print01.web.factory_login', itemId: 'card_a_item' }]]);
    assert.deepEqual(named('network_technique_used'), [{ findingId: 'print01.web.factory_login', techniqueId: 'factory_defaults', grant: 'credential' }]);
    assert.equal(events.filter(([e]) => e === 'network_technique_used:print01.web.factory_login').length, 1);
    assert.ok(calls.filter(c => c[0] === 'network').length >= 2, 'the refetch ran after the success');
    assert.equal(useBtn().disabled, true, 'the weak spot has worked: nothing left to run on it');
});

test('the keyboard path: every control of the path is a focusable button and Enter on each works', async () => {
    setup(ENTRY());
    await open();
    for (const sel of ['[data-finding="f2"] [data-action="select-finding"]', '[data-finding="f2"] [data-technique="old_firmware"] [data-action="select-technique"]', '[data-techniques] [data-action="use"]']) {
        const el = q(sel);
        assert.equal(el.tagName, 'BUTTON', sel);
        assert.equal(el.getAttribute('type'), 'button');
    }
    const st = view().getTestState();
    q(st.rows.find(r => r.id === 'print01').findings[1].select).focus();
    assert.equal(document.activeElement.dataset.action, 'select-finding');
    q(st.rows.find(r => r.id === 'print01').findings[1].select).click();
    assert.equal(document.activeElement.dataset.action, 'select-finding', 'focus stays on the control after the redraw');
    // with a finding picked, the state's select control for a card is the one under it
    const sel = view().getTestState().techniques[1].select;
    q(sel).focus();
    q(sel).click();
    assert.equal(document.activeElement.dataset.action, 'select-technique');
    assert.equal(document.activeElement.closest('[data-technique]').dataset.technique, 'old_firmware');
    assert.equal(document.activeElement.closest('[data-finding]').dataset.finding, 'f2');
    assert.equal(view().getTestState().selectedTechnique, 'old_firmware');
    q(sel).click();
    assert.equal(view().getTestState().selectedTechnique, null, 'picking again lets it go');
});

test('a card on an unconfirmed finding is checked, then sent; a different card or finding makes its own call', async () => {
    setup(ENTRY());
    await open();
    showAll();
    const d1 = deferred();
    techImpl = (fid, p) => (p.itemId === 'card_a_item' ? d1.p : Promise.resolve({ success: false, reason: 'not_confirmed' }));
    await pick('f2', 'factory_defaults');
    useBtn().click();
    assert.equal(techCalls().length, 0, 'an untested finding is tested before anything runs');
    useBtn().click();
    await settle();
    const ops = () => calls.filter(c => c[0] === 'confirm' || c[0] === 'technique').map(c => [c[0], c[2].findingId]);
    assert.deepEqual(ops(), [['confirm', 'print01.web.old_banner'], ['technique', 'print01.web.old_banner']], 'one check, then one attack');
    useBtn().click();
    await settle();
    assert.equal(techCalls().length, 1, 'the same pair again is one call');
    assert.ok(pickEl('f2', 'old_firmware').disabled, 'the finding being run takes no other pick');
    q('[data-finding="f1"] [data-action="select-finding"]').click();
    useBtn().click();
    await settle();
    assert.equal(techCalls().length, 2, 'the same card on another finding makes its own call');
    d1.resolve({ success: false, reason: 'not_confirmed' });
    await settle();
    pickEl('f2', 'old_firmware').click();
    useBtn().click();
    await settle();
    assert.equal(techCalls().length, 3, 'another card on the same finding too');
});

test('a drag of a card onto a finding sends the same request as select-then-Use', async () => {
    setup(ENTRY());
    await open();
    showAll();
    techImpl = async () => ({ success: true, grant: 'credential', keyringChanged: true });
    const card = attack('f2', 'factory_defaults');
    assert.equal(card.getAttribute('draggable'), 'true');
    card.dispatchEvent(new window.Event('dragstart', { bubbles: true }));
    const over = new window.Event('dragover', { bubbles: true, cancelable: true });
    q('[data-finding="f1"] .network-finding-summary').dispatchEvent(over);
    assert.equal(over.defaultPrevented, true, 'a finding accepts the drop');
    q('[data-finding="f1"] .network-finding-summary').dispatchEvent(new window.Event('drop', { bubbles: true, cancelable: true }));
    await settle();
    assert.deepEqual(techCalls(), [['technique', 'jack_a', { findingId: 'print01.web.factory_login', itemId: 'card_a_item' }]]);
    // a drop with no card dragged does nothing
    q('[data-finding="f2"]').dispatchEvent(new window.Event('drop', { bubbles: true, cancelable: true }));
    await settle();
    assert.equal(techCalls().length, 1);
});

// A Run's refusal is said in the result box under the finding
const said = () => q('[data-finding="f1"] .nv-result-line').textContent;

test('every code in ops_refusal_codes.json has words; a use refusal shows them from REFUSAL_TEXT and emits the refused event', async () => {
    const codes = JSON.parse(readFileSync(join(here, '../fixtures/files/ops_refusal_codes.json'), 'utf8'));
    for (const c of codes) assert.ok(typeof M.REFUSAL_TEXT[c] === 'string' && M.REFUSAL_TEXT[c], c);
    setup(ENTRY());
    await open();
    await pick('f1', 'factory_defaults');
    // Each refusal ends with what to try next, and none names the attack that would work
    const next = {
        not_found: 'Check the name and try again.', not_responding: 'Find out why it is switched off.', not_confirmed: 'Confirm it first.',
        false_positive: 'Try another finding.', no_grant: 'Try another finding.', fixed: 'Look for another way in.',
        wrong_class: 'Read the finding again, then pick another attack.', wrong_product: 'Pick an attack made for this product.',
        wrong_version: 'Pick an attack made for this version, or another finding.', need_unmet: 'Get that first, then try again.'
    };
    for (const code of Object.keys(next)) {
        const words = code === 'wrong_class'
            ? 'This attack is for “Factory password still set”. The vulnerability on Brackley PrintPanel is another kind.' : M.REFUSAL_TEXT[code];
        const line = `${code.startsWith('wrong_') ? 'This finding is real. ' : ''}${words} ${next[code]}`;
        events.length = 0;
        techImpl = async () => { throw Object.assign(new Error('x'), { status: 422, body: { success: false, reason: code } }); };
        useBtn().click();
        await settle();
        assert.equal(said(), line, code);
        assert.equal(q('.network-view-notice').textContent, '', 'not said a second time');
        assert.deepEqual(named('network_technique_refused'), [{ findingId: 'print01.web.factory_login', reason: code }]);
        assert.equal(named('network_technique_used').length, 0);
    }
});

test('need_unmet names the missing need; an unknown code is neutral; no answer says the link did not answer', async () => {
    setup(ENTRY());
    await open();
    await pick('f1', 'factory_defaults');
    techImpl = async () => { throw Object.assign(new Error('x'), { status: 422, body: { success: false, reason: 'need_unmet', need: { kind: 'item', label: 'A <b>spanner</b>' } } }); };
    useBtn().click();
    await settle();
    assert.equal(said(), `${M.REFUSAL_TEXT.need_unmet} Missing: A <b>spanner</b>. Get that first, then try again.`);
    assert.equal(q('.nv-result b'), null);
    techImpl = async () => { throw Object.assign(new Error('x'), { status: 422, body: { success: false, reason: 'something_new' } }); };
    useBtn().click();
    await settle();
    assert.equal(said(), M.UNKNOWN_REFUSAL_TEXT);
    techImpl = async () => { throw new Error('down'); };
    useBtn().click();
    await settle();
    assert.equal(said(), M.REFUSAL_TEXT.no_answer);
    assert.equal(named('network_technique_refused').filter(d => d.reason === 'no_answer').length, 0, 'no server refusal, no refused event');
});

test('a session grant records the session and keeps the box up: its Open button, pressed once, opens the desktop', async () => {
    setup(ENTRY({}, { id: 'desk_pc', kind: 'pc', host: 'LAB-01', name: 'Desk PC', sprite: undefined }));
    const desk = { ...PC, scanned: true, services: [SVC], findings: [mkFinding({ hostId: 'desk_pc', id: 'desk_pc.web.factory_login' })] };
    answer.footholds[0].hosts = [desk];
    answer.footholds[0].networks[0].hosts = answer.footholds[0].hosts;
    await open();
    const session = { npcId: 'sam', username: 'sam', displayName: 'Sam', via: 'technique', finding: 'desk_pc.web.factory_login', remote: true, footholdId: 'jack_a', host: 'desk_pc' };
    // The server: the refetch after the Run lists the session on the machine
    techImpl = async () => { desk.session = session; return { success: true, grant: 'session', session, endedPcIds: ['other_pc'] }; };
    window.openRemoteDesktop = (pcId, fid) => { opened.push([pcId, fid]); window.MinigameFramework.endMinigame(false, null); };
    await pick('f1', 'factory_defaults');
    const v = view();
    useBtn().click();
    useBtn()?.click();
    await settle();
    assert.deepEqual(noted, [['desk_pc', session, ['other_pc'], null, false]]);
    assert.deepEqual(opened, [], 'nothing opens by itself');
    const openBtn = () => q('.nv-result-ok .nv-result-open');
    assert.ok(q('.nv-result-ok'), 'the green box');
    assert.equal(openBtn().textContent, 'Open LAB-01');
    assert.equal(document.activeElement, openBtn());
    // the second half of a double press, landing on the new button, does nothing
    openBtn().click();
    await settle();
    assert.deepEqual(opened, []);
    assert.deepEqual(named('network_technique_used'), [{ findingId: 'desk_pc.web.factory_login', techniqueId: 'factory_defaults', grant: 'session' }]);
    assert.equal(keyringCalls, 0);
    await new Promise(r => setTimeout(r, WIN_PRESS_MS + 50));
    openBtn().click();
    await settle();
    assert.deepEqual(opened, [['desk_pc', 'jack_a']]);
    assert.equal(v.exitReason, 'handover');
});

test('a session grant with no desktop to open keeps the view, says so, and draws the level in the panel', async () => {
    setup(ENTRY());
    await open();
    window.openRemoteDesktop = undefined;
    // The server lists the session it gave on the machine's row
    const give = (extra = {}) => async () => {
        const session = { npcId: 'sam', displayName: 'Sam', via: 'technique', finding: F1.id, ...extra };
        answer.footholds[0].hosts[0].session = session;
        return { success: true, grant: 'session', session };
    };
    techImpl = give({ access: 'admin' });
    await pick('f1', 'factory_defaults');
    useBtn().click();
    await settle();
    assert.equal(view().exitReason, 'close');
    assert.equal(q('.network-finding-worked .network-access-tag').textContent, 'admin');
    assert.ok(q('.network-finding-worked').textContent.startsWith('Factory defaults page worked.'));
    assert.ok(said().startsWith('You now hold a session on'), 'the gain is in the box');
    assert.equal(q('.network-technique-grant'), null, 'the Use box does not say it again');
    assert.deepEqual(view().getTestState().grant, { hostId: 'print01', who: 'Sam', access: 'admin' });
    // a user-level grant draws no tag
    // that session ends, and the attack is run again
    delete answer.footholds[0].hosts[0].session;
    await view().refetch();
    await settle();
    assert.equal(q('.network-finding-worked .network-access-tag'), null, 'the tag goes with the session');
    techImpl = give();
    useBtn().click();
    await settle();
    assert.equal(q('.network-finding-worked .network-access-tag'), null);
    assert.equal('access' in view().getTestState().grant, false);
});

test('a finding that gave a session names the machine and the Open button that uses it', async () => {
    const worked = mkFinding({ workedWith: 'factory_defaults', workedGrant: 'session' });
    const session = { npcId: 'sam', displayName: 'Sam', via: 'technique', finding: F1.id };
    const line = () => q('[data-finding="f1"] .network-finding-worked').textContent.trim();
    const pc = { kind: 'pc', name: 'Desk PC', findings: [worked] };
    setup(ENTRY({}, { ...pc, session }));
    await open();
    assert.ok(q('[data-host-id="print01"] [data-action="open"]'));
    assert.equal(line(), "Factory defaults page worked. You're now signed in to Desk PC as Sam. Press Open (Sam) on its row.");
    // once it has worked, a need that held is not left under it as a line of its own
    setup(ENTRY({}, { ...pc, session, findings: [{ ...worked, needs: [{ kind: 'session', label: 'Desk PC', met: true }] }] }));
    await open();
    assert.equal(document.querySelectorAll('[data-finding="f1"] .network-need').length, 0);
    // a session the player signed in to with a password is not put down to the technique
    setup(ENTRY({}, { ...pc, session: { npcId: 'sam', displayName: 'Sam' } }));
    await open();
    assert.equal(line(), 'Factory defaults page worked.');
});

test('the signed-in sentence carries no admin chip: the chip is on the machine row', async () => {
    const worked = mkFinding({ workedWith: 'factory_defaults', workedGrant: 'session' });
    const session = { npcId: 'sam', displayName: 'Desk PC administrator', via: 'technique', finding: F1.id, access: 'admin' };
    setup(ENTRY({}, { kind: 'pc', name: 'Desk PC', findings: [worked], session }));
    await open();
    assert.ok(q('[data-finding="f1"] .network-finding-worked').textContent.includes('signed in to Desk PC as Desk PC administrator'));
    assert.equal(q('.network-finding-worked .network-access-tag'), null);
    assert.equal(q('[data-host-id="print01"] .network-row-control .network-access-tag').textContent, 'admin');
});

test('a credential grant asks the keyring to refetch once and hands nothing over; a repeat that changed nothing does not', async () => {
    setup(ENTRY());
    await open();
    techImpl = async () => ({ success: true, grant: 'credential', keyringChanged: true });
    await pick('f1', 'factory_defaults');
    useBtn().click();
    await settle();
    assert.equal(keyringCalls, 1);
    assert.deepEqual(opened, []);
    assert.equal(q('[data-finding="f1"] .network-finding-worked').textContent.trim(), 'Factory defaults page worked.');
    assert.equal(said(), V.CREDENTIAL_GRANT_TEXT);
    assert.equal(view().getTestState().notice || '', '', 'not said a second time');
    techImpl = async () => ({ success: true, already: true, grant: 'credential', keyringChanged: false });
    useBtn().click();
    await settle();
    assert.equal(keyringCalls, 1);
});

test('hostAction: a blocked host is off unless its session is openHere; a powered-down row stays not responding; others unchanged', () => {
    const sess = { via: 'technique', displayName: 'Sam' };
    assert.equal(V.hostAction({ remoteSignIn: false }), 'off');
    assert.equal(V.hostAction({ remoteSignIn: false, session: sess }), 'off', 'no openHere key: off, as today');
    assert.equal(V.hostAction({ remoteSignIn: false, session: { ...sess, openHere: false } }), 'off');
    assert.equal(V.hostAction({ remoteSignIn: false, session: { ...sess, openHere: true } }), 'open');
    assert.equal(V.hostAction({ remoteSignIn: false, session: { ...sess, openHere: true, locked: true } }), 'locked');
    assert.equal(V.hostAction({ responding: false, remoteSignIn: false, session: { ...sess, openHere: true } }), 'not_responding');
    assert.equal(V.hostAction({ responding: false }), 'not_responding');
    assert.equal(V.hostAction({ remoteSignIn: true }), 'sign-in');
    assert.equal(V.hostAction({ session: { via: 'password' } }), 'open');
    assert.equal(V.hostAction({ session: { via: 'claim' } }), 'sign-in');
});

test('a blocked host row with an openHere technique session shows Open, the admin tag and the bolt; without openHere it shows nothing to click', async () => {
    const mk = (session) => ({ ...PC, remoteSignIn: false, ...(session ? { session } : {}) });
    setup({ hosts: [mk({ via: 'technique', displayName: 'Sam', access: 'admin', openHere: true })], networks: [] });
    await open();
    const row = q('[data-host-id="desk_pc"]');
    assert.equal(row.querySelector('[data-action="open"]').textContent.startsWith('Open'), true);
    assert.equal(row.querySelector('.network-access-tag').textContent, 'admin');
    assert.ok(row.querySelector('.network-row-bolt'));
    await settle();
    assert.ok(row.querySelector('.network-row-bolt .nv-bolts'), 'the bolts are drawn round the picture');
    assert.equal(row.querySelector('.network-row-bolt').getAttribute('aria-label'), 'Compromised');
    const st = view().getTestState().rows[0];
    assert.equal(st.action, 'open');
    assert.equal(st.access, 'admin');
    assert.equal(st.bolt, true);
    setup({ hosts: [mk(null)], networks: [] });
    await open();
    assert.equal(q('[data-host-id="desk_pc"] [data-action]'), null);
    assert.equal(q('.network-row-bolt'), null);
    setup({ hosts: [mk({ via: 'technique', displayName: 'Sam' })], networks: [] });
    await open();
    assert.equal(q('[data-host-id="desk_pc"] [data-action]'), null, 'an absent openHere is off');
});

test('the access tag is drawn only from access admin; the bolts on every machine the player has a session on', async () => {
    const pcs = [
        { ...PC, id: 'a_pc', host: 'A-01', session: { via: 'technique', displayName: 'A', access: 'admin' } },
        { ...PC, id: 'b_pc', host: 'B-01', session: { via: 'technique', displayName: 'B' } },
        { ...PC, id: 'c_pc', host: 'C-01', session: { via: 'password', displayName: 'C', access: 'admin' } },
        { ...PC, id: 'd_pc', host: 'D-01', session: { via: 'password', displayName: 'D' } },
        { ...PC, id: 'e_pc', host: 'E-01', session: { via: 'technique', displayName: 'E', access: 'user' } }
    ];
    setup({ hosts: pcs, networks: [] });
    await open();
    const tag = (id) => !!q(`[data-host-id="${id}"] .network-access-tag`);
    const bolt = (id) => !!q(`[data-host-id="${id}"] .network-row-bolt`);
    assert.deepEqual(['a_pc', 'b_pc', 'c_pc', 'd_pc', 'e_pc'].map(tag), [true, false, true, false, false]);
    assert.deepEqual(['a_pc', 'b_pc', 'c_pc', 'd_pc', 'e_pc'].map(bolt), [true, true, true, true, true]);
});

test('Fixed still comes from fixed alone and a finding of any status has its select control', async () => {
    setup(ENTRY({}, { findings: [mkFinding({ fixed: true }), F2, mkFinding({ id: 'print01.web.x', alias: 'f3', status: 'false', falseBecause: 'Patched.' })] }));
    await open();
    assert.equal(document.querySelectorAll('.network-finding-fixed').length, 1);
    assert.equal(document.querySelectorAll('[data-action="select-finding"]').length, 3);
    assert.equal(document.querySelectorAll('[data-action="confirm"]').length, 1, 'one Confirm per unconfirmed finding');
});

test('a refetch that drops the picked card or finding lets the pick go; a refetch while Use is pending keeps it disabled', async () => {
    setup(ENTRY());
    await open();
    const d = deferred();
    techImpl = () => d.p;
    await pick('f1', 'factory_defaults');
    useBtn().click();
    await view().refetch({ sync: false });
    assert.equal(useBtn().disabled, true, 'still pending after a refetch');
    d.resolve({ success: false, reason: 'no_grant' });
    await settle();
    assert.equal(useBtn().disabled, false);
    answer.techniques = { old_firmware: CARD_B };
    await view().refetch({ sync: false });
    assert.equal(view().getTestState().selectedTechnique, null);
    assert.equal(q('[data-technique="factory_defaults"]'), null);
    answer.footholds[0] = { ...answer.footholds[0], hosts: [], networks: [] };
    delete answer.techniques;
    await view().refetch({ sync: false });
    assert.equal(q('[data-techniques]'), null, 'no card held: no panel');
    assert.ok(!view().getTestState().selectedFinding);
});

test('data-action is only on the ops controls and the existing ones; the offer guard turns away an alias and an unheld card', async () => {
    setup(ENTRY());
    await open();
    const allowed = new Set(['sweep', 'scan', 'check', 'confirm', 'select-finding', 'select-technique', 'use', 'open', 'sign-in', 'observe']);
    for (const el of document.querySelectorAll('[data-action]')) assert.ok(allowed.has(el.dataset.action), el.dataset.action);
    const v = view();
    assert.deepEqual(await v.perform({ action: 'use', target: { card: 'factory_defaults', finding: 'f1' } }), { sent: false }, 'an alias is not an id');
    assert.deepEqual(await v.perform({ action: 'use', target: { card: 'no_such_card', finding: F1.id } }), { sent: false });
    assert.deepEqual(await v.perform({ action: 'use', target: 'factory_defaults' }), { sent: false });
    assert.equal(techCalls().length, 0);
});

test('onSent and onEnded fire for use like any other move, onSent before the request', async () => {
    setup(ENTRY());
    await open();
    const order = [];
    const v = view();
    v.onSent = (offer, echo) => order.push(['sent', offer.action, echo, techCalls().length]);
    v.onEnded = (offer, ans) => order.push(['ended', offer.action, ans?.grant ?? null]);
    techImpl = async () => ({ success: true, grant: 'credential', keyringChanged: true });
    await v.perform({ action: 'use', target: { card: 'factory_defaults', finding: F1.id } }, { echo: 'use f1' });
    assert.deepEqual(order, [['sent', 'use', 'use f1', 0], ['ended', 'use', 'credential']]);
});

test('B1: the view lists the cards of the server body shape (top-level techniques) and the stored view carries the map', async () => {
    setup(ENTRY());
    // the body as network_technique_test.rb asserts it: `techniques` beside `footholds`, none on the entry
    assert.deepEqual(Object.keys(answer).sort(), ['footholds', 'techniques']);
    assert.equal('techniques' in answer.footholds[0], false);
    await open();
    showAll();
    assert.deepEqual(attackIds('f1'), ['factory_defaults', 'old_firmware']);
    assert.deepEqual(Object.keys(window.networkLinks.lastView('jack_a').techniques), ['factory_defaults', 'old_firmware']);
    assert.equal(M.techniqueItemId(window.networkLinks.lastView('jack_a'), 'factory_defaults'), 'card_a_item');
    // a body with no map (no card held) draws no panel, as before
    setup(ENTRY({ techniques: undefined }));
    assert.deepEqual(Object.keys(answer), ['footholds']);
    await open();
    assert.equal(document.querySelectorAll('[data-techniques], [data-technique]').length, 0);
});

test('m2: a repeat session grant (already: true) on a copy the client holds records nothing; on a copy it lacks it is recorded', async () => {
    setup(ENTRY({}, { id: 'desk_pc', kind: 'pc', host: 'LAB-01', name: 'Desk PC', sprite: undefined }));
    answer.footholds[0].hosts = [{ ...PC, scanned: true, services: [SVC], findings: [mkFinding({ hostId: 'desk_pc', id: 'desk_pc.web.factory_login' })] }];
    answer.footholds[0].networks[0].hosts = answer.footholds[0].hosts;
    await open();
    const session = { npcId: 'sam', username: 'sam', displayName: 'Sam', via: 'technique', remote: true, footholdId: 'jack_a', host: 'desk_pc' };
    techImpl = async () => ({ success: true, already: true, grant: 'session', session });
    window.openRemoteDesktop = (pcId, fid) => { opened.push([pcId, fid]); window.MinigameFramework.endMinigame(false, null); };
    heldCopies.add('desk_pc');
    await pick('f1', 'factory_defaults');
    useBtn().click();
    await settle();
    assert.deepEqual(noted, [], 'no copy re-recorded, so no sign-out or sign-in event can fire');
    assert.deepEqual(events.filter(([e]) => /^pc_signed_/.test(e)), []);
    assert.deepEqual(opened, [], 'the box stays: nothing opens by itself');
    // the same repeat with no copy held on the client (a reload) is recorded
    setup(answer.footholds[0] && ENTRY({}, { id: 'desk_pc', kind: 'pc', host: 'LAB-01', name: 'Desk PC', sprite: undefined }));
    answer.footholds[0].hosts = [{ ...PC, scanned: true, services: [SVC], findings: [mkFinding({ hostId: 'desk_pc', id: 'desk_pc.web.factory_login' })] }];
    answer.footholds[0].networks[0].hosts = answer.footholds[0].hosts;
    await open();
    techImpl = async () => ({ success: true, already: true, grant: 'session', session });
    window.openRemoteDesktop = (pcId, fid) => { opened.push([pcId, fid]); window.MinigameFramework.endMinigame(false, null); };
    await pick('f1', 'factory_defaults');
    useBtn().click();
    await settle();
    assert.equal(noted.length, 1);
});

test('m7: a session grant on a host with no row in the stored view when the answer arrives is still recorded, and opens through the foothold', async () => {
    setup(ENTRY({}, { id: 'desk_pc', kind: 'pc', host: 'LAB-01', name: 'Desk PC', sprite: undefined }));
    answer.footholds[0].hosts = [{ ...PC, scanned: true, services: [SVC], findings: [mkFinding({ hostId: 'desk_pc', id: 'desk_pc.web.factory_login' })] }];
    answer.footholds[0].networks[0].hosts = answer.footholds[0].hosts;
    await open();
    const session = { npcId: 'sam', username: 'sam', displayName: 'Sam', via: 'technique', remote: true, footholdId: 'jack_a', host: 'desk_pc' };
    techImpl = async () => {
        // the row leaves the stored view between the press and the answer
        const drop = (o) => { if (Array.isArray(o)) o.forEach(drop); else if (o && typeof o === 'object') { for (const k of Object.keys(o)) { if (k === 'hosts') o[k] = []; else drop(o[k]); } } };
        drop(view().view);
        return { success: true, grant: 'session', session, endedPcIds: ['other_pc'], tokenExpiredPcIds: ['t_pc'] };
    };
    window.openRemoteDesktop = (pcId, fid) => { opened.push([pcId, fid]); window.MinigameFramework.endMinigame(false, null); };
    await pick('f1', 'factory_defaults');
    useBtn().click();
    await settle();
    assert.deepEqual(noted, [['desk_pc', session, ['other_pc'], ['t_pc'], false]]);
    assert.deepEqual(opened, [['desk_pc', 'jack_a']], 'the desktop opens through the session\'s own foothold');
});

test('m1: a grant that ended token sessions passes tokenExpiredPcIds on to the session record', async () => {
    setup(ENTRY({}, { id: 'desk_pc', kind: 'pc', host: 'LAB-01', name: 'Desk PC', sprite: undefined }));
    answer.footholds[0].hosts = [{ ...PC, scanned: true, services: [SVC], findings: [mkFinding({ hostId: 'desk_pc', id: 'desk_pc.web.factory_login' })] }];
    answer.footholds[0].networks[0].hosts = answer.footholds[0].hosts;
    await open();
    const session = { npcId: 'sam', username: 'sam', displayName: 'Sam', via: 'technique', remote: true, footholdId: 'jack_a', host: 'desk_pc' };
    techImpl = async () => ({ success: true, grant: 'session', session, endedPcIds: ['a', 'b'], tokenExpiredPcIds: ['b'] });
    window.openRemoteDesktop = (pcId, fid) => { opened.push([pcId, fid]); window.MinigameFramework.endMinigame(false, null); };
    await pick('f1', 'factory_defaults');
    useBtn().click();
    await settle();
    assert.deepEqual(noted, [['desk_pc', session, ['a', 'b'], ['b'], false]]);
});

test('m4: a drop the guard turns away (the pair is already pending) still redraws with the new pick', async () => {
    setup(ENTRY());
    await open();
    const d = deferred();
    techImpl = () => d.p;
    await pick('f1', 'factory_defaults');
    useBtn().click();
    await settle();
    assert.equal(techCalls().length, 1);
    // drag the other card onto f1: a new pair, sent; then the SAME pair again is turned away
    const out = await view().dropCard('factory_defaults', 'f1');
    assert.equal(out.sent, false);
    // a drop on f2 of a card with no item id: turned away, and the pick moved
    const v = view();
    v.view.techniques.old_firmware.itemId = null;
    q('[data-finding="f1"]').dataset.stale = 'x';
    const before = q('[data-finding="f1"]');
    const turned = await v.dropCard('old_firmware', 'f2');
    assert.equal(turned.sent, false);
    assert.equal(v.selectedFinding, 'print01.web.old_banner');
    assert.notEqual(q('[data-finding="f1"]'), before, 'the list was redrawn');
    assert.equal(q('[data-finding="f2"]').dataset.selected, 'true');
    assert.equal(pickEl('f2', 'old_firmware').getAttribute('aria-pressed'), 'true');
    d.resolve({ success: false, reason: 'not_found' });
    await settle();
});

test('m5: with no card held a finding carries no select control; with a card held it does', async () => {
    setup(ENTRY({ techniques: undefined }));
    await open();
    assert.equal(document.querySelectorAll('[data-action="select-finding"]').length, 0);
    assert.equal(q('[data-finding="f1"] .network-finding-alias').tagName, 'SPAN');
    assert.equal(q('[data-finding="f1"] .network-finding-alias').textContent, 'f1');
    // the state says what is drawn: no select selector while no control is
    const bare = view().getTestState().rows.find(r => r.findings?.length).findings;
    for (const f of bare) assert.equal('select' in f, false);
    setup(ENTRY());
    await open();
    assert.equal(document.querySelectorAll('[data-action="select-finding"]').length, 2);
    for (const f of view().getTestState().rows.find(r => r.findings?.length).findings) assert.ok(q(f.select), 'the named selector matches a control');
});

test('T6: onSent then onEnded for a use that is refused, one that throws and one with no reply; the key goes each time', async () => {
    setup(ENTRY());
    await open();
    const v = view();
    const order = [];
    v.onSent = (offer) => order.push(['sent', techCalls().length]);
    v.onEnded = (offer, ans) => order.push(['ended', ans === null ? 'null' : (ans?.reason ?? 'answer')]);
    const target = { card: 'factory_defaults', finding: F1.id };
    techImpl = async () => { throw Object.assign(new Error('no'), { status: 404, body: { success: false, reason: 'not_found' } }); };
    await v.perform({ action: 'use', target });
    techImpl = async () => { throw new Error('network down'); };
    await v.perform({ action: 'use', target });
    techImpl = async () => null;
    await v.perform({ action: 'use', target });
    assert.deepEqual(order, [['sent', 0], ['ended', 'not_found'], ['sent', 1], ['ended', 'null'], ['sent', 2], ['ended', 'null']]);
    assert.equal(v.pending.size, 0, 'no key left pending');
});

// Ops core tidy (client), phone width: the Use control and the message after an ops action are
// brought into view with scrollIntoView({ block: 'nearest' }), an instant jump (nothing to animate,
// so prefers-reduced-motion is respected by construction).
function stubScroll() {
    const log = [];
    window.Element.prototype.scrollIntoView = function (o) { log.push([this, o]); };
    return log;
}
// jsdom lays nothing out: put finding f1 300px down the target panel and read where the panel scrolls to
function stubRects(t) {
    const proto = window.Element.prototype, real = proto.getBoundingClientRect;
    proto.getBoundingClientRect = function () { const top = this.dataset?.finding === 'f1' ? 300 : 0; return { top, bottom: top }; };
    t.after(() => { proto.getBoundingClientRect = real; });
}
const target = () => q('.nv-target');

test('phone width: picking a finding or a card scrolls the Use control into view; letting a pick go does not', async (t) => {
    setup(ENTRY());
    await open();
    const log = stubScroll();
    q('[data-finding="f1"] [data-action="select-finding"]').click();
    assert.equal(log.length, 1);
    assert.equal(log[0][0], useBtn(), 'requested on the Use control');
    assert.equal(log[0][1].block, 'nearest');
    assert.deepEqual(log[0][1], { block: 'nearest' }, 'an instant jump, no smooth');
    stubRects(t);
    target().scrollTop = 0;
    pickEl('f1', 'factory_defaults').click();
    assert.equal(target().scrollTop, 296, 'the finding, with its attacks, is brought to the top; Run is pinned below');
    target().scrollTop = 0;
    pickEl('f1', 'factory_defaults').click();                                        // lets go
    q('[data-finding="f1"] [data-action="select-finding"]').click();                 // lets go
    assert.equal(log.length, 1, 'no scroll when a pick is let go');
    assert.equal(target().scrollTop, 0);
});
test('phone width: the message after Use (a grant and a refusal) and after a scan is scrolled into view; an empty notice is not', async (t) => {
    setup(ENTRY({}, { scanned: false, services: undefined, findings: undefined }));
    await open();
    let log = stubScroll();
    scanImpl = async () => { throw Object.assign(new Error('x'), { status: 422, body: { success: false, reason: 'not_responding' } }); };
    scanBtn('print01').click();
    await settle();
    const notice = () => q('.network-view-notice');
    assert.ok(notice().textContent, 'the scan refusal is worded');
    assert.ok(log.some(([el]) => el === notice()), 'scan message');
    // Use
    setup(ENTRY());
    await open();
    await pick('f1', 'factory_defaults');
    log = stubScroll();
    stubRects(t);
    log.length = 0;
    target().scrollTop = 0;
    techImpl = async () => { throw Object.assign(new Error('x'), { status: 422, body: { success: false, reason: 'not_found' } }); };
    useBtn().click();
    await settle();
    assert.ok(q('[data-finding="f1"] .nv-result-fail .nv-result-line').textContent, 'the refusal is worded in the Run’s box');
    assert.ok(target().scrollTop >= 296, 'refusal message');
    log.length = 0;
    target().scrollTop = 0;
    techImpl = async () => ({ success: true, grant: 'credential', keyringChanged: true });
    useBtn().click();
    await settle();
    const line = q('[data-finding="f1"] .network-finding-worked');
    assert.ok(line.textContent, 'the grant is worded');
    assert.ok(q('[data-finding="f1"] .nv-result-line').textContent, 'and said in the Run’s result box');
    assert.ok(target().scrollTop >= 296, 'grant message');
    log.length = 0;
    view().showNotice(null);
    assert.equal(log.length, 0, 'clearing a notice scrolls nothing');
});

// ---------------------------------------------------------------------------------------------
// techniqueHints ("show", "ask", unset) and the mastery fields
// ---------------------------------------------------------------------------------------------

const hintsTest = (name, mode, fn) => test(name, async () => {
    serverHints = mode;
    try { await fn(); } finally { serverHints = ''; }
});
const mount = async (entry) => { setup(entry); await open(); };
const F = (over = {}) => mkFinding({ fits: ['factory_defaults'], ...over });
const HINTED = (findings, extra = {}) => ENTRY({}, { findings, ...extra });
const press = async (sel) => { q(sel).click(); await settle(); };
// The map has no closed list: the held attacks sit open under the finding
const askBox = () => q('[data-finding="f1"] .nv-attacks');
const pickSel = (id) => `[data-finding="f1"] .nv-attack[data-technique="${id}"] .nv-attack-pick`;
const pickBtn = (id) => q(pickSel(id));
// Pick under the finding, then the panel's Run
const tryCard = async (id) => { if (pickBtn(id).getAttribute('aria-pressed') !== 'true') await press(pickSel(id)); await press('[data-techniques] [data-action="use"]'); };
const markup = () => askBox().outerHTML;

hintsTest('unset: nothing is added under a finding, even when the server lists what fits', '', async () => {
    await mount(HINTED([F()]));
    assert.equal(q('.network-finding-known, .network-finding-ask, [data-known-use], [data-hint]'), null);
    assert.equal(q('.network-technique-mastery, .network-finding-glance'), null);
});

hintsTest('ask: a row with no severity draws no risk; the hint\'s risk is drawn and kept', 'ask', async () => {
    await mount(HINTED([mkFinding({ severity: undefined })]));
    const card = () => q('[data-finding="f1"]');
    assert.equal(card().querySelector('.network-finding-severity'), null);
    assert.ok(!/undefined|Low/.test(card().textContent), card().textContent);
    hintSeverity = 'high';
    await press('[data-finding="f1"] [data-hint]');
    assert.equal(card().querySelector('.network-finding-severity')?.textContent, 'High');
});

const picks = () => [...askBox().querySelectorAll('.nv-attack')].map(b => b.dataset.technique);

hintsTest('show: the same closed list; opened, the fitting card keeps its place and is marked by icon and words, the rest can be tried', 'show', async () => {
    await mount(HINTED([mkFinding({ status: 'unconfirmed' })]));
    const plain = picks();
    const last = plain[plain.length - 1];
    await mount(HINTED([mkFinding({ status: 'unconfirmed', fits: [last] })]));
    assert.deepEqual(picks(), plain);
    const marks = askBox().querySelectorAll('.nv-attack-fit');
    assert.equal(marks.length, 1);
    const li = pickBtn(last).parentNode;
    assert.equal(li.querySelector('.nv-attack-fit').textContent.trim(), 'Fits this');
    assert.match(li.querySelector('.nv-attack-fit img').getAttribute('src'), /mark-tick\.png$/);
    assert.equal(askBox().querySelector('[data-hint], .network-ask-missing, .network-ask-none'), null);
    assert.equal(hintCalls().length, 0);
    await tryCard(plain[0]);
    assert.equal(techCalls().length, 1);
});

hintsTest('show: a confirmed finding takes the fitting card from the list', 'show', async () => {
    await mount(HINTED([F()]));
    techImpl = async () => ({ success: true, grant: 'credential', keyringChanged: true });
    await tryCard('factory_defaults');
    assert.deepEqual(techCalls().map(c => c[2]), [{ findingId: F1.id, itemId: 'card_a_item' }]);
});

hintsTest('show: the missing line, with no card named and nothing marked', 'show', async () => {
    await mount(HINTED([mkFinding({ fits: [], missing: true })]));
    assert.equal(askBox().querySelector('.network-ask-missing').textContent, 'There\u2019s a technique for this that you don\u2019t have yet.');
    assert.equal(askBox().querySelector('.nv-attack-fit, .network-ask-none, [data-hint]'), null);
});

hintsTest('show: a machine not yet scanned has no findings, so nothing is marked', 'show', async () => {
    await mount(ENTRY({}, { scanned: false, findings: [] }));
    assert.equal(q('.nv-attack-fit, .network-ask-missing, [data-hint]'), null);
});

hintsTest('show: nothing to try on a fixed finding or a switched-off host', 'show', async () => {
    for (const entry of [HINTED([F({ fixed: true })]), HINTED([F()], { responding: false })]) {
        await mount(entry);
        assert.equal(q('.nv-attacks, [data-hint], [data-technique]'), null);
    }
});

hintsTest('the mode is the server\u2019s, not the scenario file\u2019s; a change on refetch redraws and keeps the list open', 'ask', async () => {
    window.gameScenario = { techniqueHints: 'show' };
    try {
        await mount(HINTED([mkFinding()]));
        assert.ok(q('[data-finding="f1"] [data-hint]'));
        answer.techniqueHints = 'show';
        answer.footholds[0].hosts.find(h => h.findings?.length).findings[0].fits = ['factory_defaults'];
        await view().refetch({ sync: false });
        await settle();
        assert.equal(askBox().querySelector('.nv-attack-fit').textContent.trim(), 'Fits this');
        assert.equal(q('[data-finding="f1"] [data-hint]'), null);
        answer.techniqueHints = 'ask';
        delete answer.footholds[0].hosts.find(h => h.findings?.length).findings[0].fits;
        await view().refetch({ sync: false });
        await settle();
        assert.equal(askBox().querySelector('.nv-attack-fit'), null);
        assert.ok(q('[data-finding="f1"] [data-hint]'));
    } finally { window.gameScenario = {}; }
});

hintsTest('the settings switch makes an open view ask again at once, keeping the list open', 'ask', async () => {
    await mount(HINTED([mkFinding()]));
    answer.techniqueHints = 'show';
    answer.footholds[0].hosts.find(h => h.findings?.length).findings[0].fits = ['factory_defaults'];
    const before = calls.length;
    window.dispatchEvent(new window.CustomEvent('be:technique-hints-changed'));
    await settle();
    assert.equal(calls.length, before + 1);
    assert.equal(askBox().querySelector('.nv-attack-fit').textContent.trim(), 'Fits this');
    window.MinigameFramework.endMinigame(false, null);
    window.dispatchEvent(new window.CustomEvent('be:technique-hints-changed'));
    await settle();
    assert.equal(calls.length, before + 1, 'a closed view asks nothing');
});

const hintCalls = () => calls.filter(c => c[0] === 'hint');

hintsTest('ask: the page holds no mark, and nothing is asked, before the hint press', 'ask', async () => {
    await mount(HINTED([mkFinding()]));
    showAll();
    assert.ok(!/fit/i.test(markup()), markup());
    assert.equal(askBox().querySelectorAll('.nv-attack-pick').length, 2);
    assert.equal(hintCalls().length, 0);
    assert.equal(techCalls().length, 0);
});

hintsTest('ask: the hint asks the server about this finding and marks what it says; with none it says so', 'ask', async () => {
    await mount(HINTED([mkFinding()]));
    hintImpl = async () => ['factory_defaults'];
    await press('[data-finding="f1"] [data-hint]');
    assert.deepEqual(hintCalls().map(c => c[2]), [F1.id]);
    assert.equal(askBox().querySelectorAll('.nv-attack-fit').length, 1);
    assert.ok(pickBtn('factory_defaults').parentNode.querySelector('.nv-attack-fit'));
    assert.equal(q('[data-finding="f1"] [data-hint]'), null);
    await mount(HINTED([mkFinding()]));
    await press('[data-finding="f1"] [data-hint]');
    assert.match(askBox().textContent, /None of the techniques you hold fits/);
});

hintsTest('ask: where none fits, the list claims no match, and the none line never carries the mission\'s sentence', 'ask', async () => {
    const said = async (finding, learnHint) => {
        window.gameScenario = { networkView: { learnHint } };
        await mount(HINTED([mkFinding({ kindShown: true, ...finding })]));
        await press('[data-finding="f1"] [data-hint]');
        return [askBox().querySelector('.nv-attacks-head').textContent, askBox().querySelector('.network-ask-none').textContent];
    };
    const NONE = 'None of the techniques you hold fits this one.';
    try {
        window.gameScenario = {};
        await mount(HINTED([mkFinding({ kindShown: true })]));
        assert.equal(askBox().querySelector('.nv-attacks-head').textContent, 'Attacks for this service', 'before the hint: no claim yet');
        hintImpl = async () => ['factory_defaults'];
        await press('[data-finding="f1"] [data-hint]');
        assert.equal(askBox().querySelector('.nv-attacks-head').textContent, 'Attacks that match', 'a hint found one');
        hintImpl = async () => [];
        assert.deepEqual(await said({}, undefined), ['Attacks for this service', NONE]);
        assert.deepEqual(await said({}, 'Something here may teach you.'), ['Attacks for this service', NONE], 'confirmed');
        assert.deepEqual(await said({ status: 'unconfirmed', needs: undefined }, 'Something here may teach you.'), ['Attacks for this service', NONE]);
        for (const bad of [7, {}, ['x'], '  ', '<img src=x onerror=alert(1)>']) assert.equal((await said({}, bad))[1], NONE);
        assert.equal(askBox().querySelector('img[src="x"]'), null);
    } finally { delete window.gameScenario; }
});

hintsTest('ask: a hint that says a card not held fits draws the missing line in place of the none line', 'ask', async () => {
    const MISSING = 'There\u2019s a technique for this that you don\u2019t have yet.';
    try {
        window.gameScenario = { networkView: { learnHint: 'Something here may teach you.' } };
        await mount(HINTED([mkFinding()]));
        hintImpl = async () => [];
        hintMissing = true;
        await press('[data-finding="f1"] [data-hint]');
        assert.equal(askBox().querySelector('.network-ask-missing').textContent, `${MISSING} Something here may teach you.`);
        assert.equal(askBox().querySelector('.nv-attack-fit, .network-ask-none, [data-hint]'), null);
        assert.equal('missing' in M.findFinding(view().view, F1.id).finding, false, 'the row keeps no missing key');
        await mount(HINTED([mkFinding()]));
        hintMissing = false;
        await press('[data-finding="f1"] [data-hint]');
        assert.equal(askBox().querySelector('.network-ask-missing'), null);
        assert.match(askBox().querySelector('.network-ask-none').textContent, /None of the techniques you hold fits/);
    } finally { delete window.gameScenario; }
});

hintsTest('ask: a none-fits hint asked before the confirm can be asked again after it, also over a reopened map', 'ask', async () => {
    const MISSING = 'There\u2019s a technique for this that you don\u2019t have yet.';
    const UNCONF = { status: 'unconfirmed', needs: undefined };
    await mount(HINTED([mkFinding(UNCONF)]));
    hintImpl = async () => [];
    await press('[data-finding="f1"] [data-hint]');
    assert.equal(q('[data-finding="f1"] [data-hint]'), null);
    assert.equal(view().renderer.hintFitsBy.get(F1.id).status, 'unconfirmed');
    confirmImpl = async () => {
        answer.footholds[0].hosts.find(h => h.findings?.length).findings[0] = mkFinding();
        return { success: true, finding: mkFinding() };
    };
    await press('[data-finding="f1"] [data-action="confirm"]');
    assert.ok(q('[data-finding="f1"] [data-hint]'), 'the button is back');
    assert.equal(askBox().querySelector('.network-ask-none'), null);
    assert.equal(hintCalls().length, 1, 'not asked again by itself');
    // The map's memory keeps the answer with its status: a reopened map offers the button too
    const kept = view().renderer.hintFitsBy;
    await mount(HINTED([mkFinding()]));
    Object.assign(view().renderer, { hintFitsBy: kept });
    view().redraw();
    assert.ok(q('[data-finding="f1"] [data-hint]'), 'the button is back after a reopen');
    hintMissing = true;
    await press('[data-finding="f1"] [data-hint]');
    assert.equal(askBox().querySelector('.network-ask-missing').textContent, MISSING);
    assert.equal(askBox().querySelector('.network-ask-none, [data-hint]'), null);
});

hintsTest('ask: a hint that found a held card keeps its mark over the confirm', 'ask', async () => {
    await mount(HINTED([mkFinding({ status: 'unconfirmed', needs: undefined })]));
    hintImpl = async () => ['factory_defaults'];
    await press('[data-finding="f1"] [data-hint]');
    confirmImpl = async () => {
        answer.footholds[0].hosts.find(h => h.findings?.length).findings[0] = mkFinding();
        return { success: true, finding: mkFinding() };
    };
    await press('[data-finding="f1"] [data-action="confirm"]');
    assert.ok(pickBtn('factory_defaults').parentNode.querySelector('.nv-attack-fit'));
    assert.equal(q('[data-finding="f1"] [data-hint]'), null);
});

hintsTest('ask: after another attack is learnt, a hint that found none can be asked again', 'ask', async () => {
    const entry = HINTED([mkFinding()]);
    entry.techniques = { old_firmware: CARD_B };
    await mount(entry);
    await press('[data-finding="f1"] [data-hint]');
    assert.equal(q('[data-finding="f1"] [data-hint]'), null);
    view().view.techniques = { old_firmware: CARD_B, factory_defaults: CARD_A };
    view().redraw();
    assert.equal(askBox().querySelector('.network-ask-none'), null);
    hintImpl = async () => ['factory_defaults'];
    await press('[data-finding="f1"] [data-hint]');
    assert.ok(pickBtn('factory_defaults').parentNode.querySelector('.nv-attack-fit'));
});

hintsTest('ask: a hint with no reply says so and can be asked again', 'ask', async () => {
    await mount(HINTED([mkFinding()]));
    hintImpl = async () => { throw new Error('offline'); };
    await press('[data-finding="f1"] [data-hint]');
    assert.equal(askBox().querySelector('.network-ask-reason').textContent, M.refusalText('no_answer'));
    assert.ok(q('[data-finding="f1"] [data-hint]'));
    assert.equal(askBox().querySelector('.nv-attack-fit, .network-ask-none'), null);
});

hintsTest('ask: a wrong pick says why in the list and leaves it open; a right one closes it', 'ask', async () => {
    await mount(HINTED([F({ status: 'unconfirmed' })]));
    techImpl = async () => ({ success: false, reason: 'wrong_class' });
    await tryCard('old_firmware');
    const said = () => [...document.querySelectorAll('[data-finding="f1"] .nv-result-line')].map(e => e.textContent);
    assert.ok(said().includes(`${M.refusalLine({ reason: 'wrong_class' }, view().view, `old_firmware|${F1.id}`)}`), said().join(' | '));
    assert.ok(said().some(t => t.startsWith('This finding is real. This attack is for “')), said().join(' | '));
    assert.equal(askBox().querySelectorAll('.nv-attack-pick').length, 2);
    assert.equal(askBox().querySelector('.nv-attack-fit'), null);
    techImpl = async () => ({ success: true, grant: 'credential', keyringChanged: false });
    await tryCard('factory_defaults');
    assert.equal(q('[data-finding="f1"] .nv-result-fail'), null, 'the last refusal goes with the win');
    assert.equal(techCalls().length, 2);
});

hintsTest('ask: no button on a false or fixed finding, or with no card held', 'ask', async () => {
    for (const entry of [HINTED([F({ status: 'false' })]), HINTED([F({ fixed: true })]), ENTRY({ techniques: {} }, { findings: [F()] })]) {
        await mount(entry);
        assert.equal(q('.nv-attacks .nv-attack, [data-hint]'), null);
    }
});

hintsTest('the card shows families, machines and progress, and one line once earned', '', async () => {
    const card = { ...CARD_A, families: [{ id: 'shared', name: 'Shared accounts' }], knackAt: 2, knack: false, machines: [{ hostId: 'h', name: 'Desk PC' }] };
    const lines = () => [...document.querySelectorAll('[data-finding="f1"] [data-technique="factory_defaults"] .network-technique-mastery')].map(e => e.textContent);
    await mount(ENTRY({ techniques: { factory_defaults: card } }));
    assert.deepEqual(lines(), ["Worked on: Desk PC. One more machine and you'll have the knack: a check then confirms what it fits."], 'the map leaves out Families');
    await mount(ENTRY({ techniques: { factory_defaults: { ...card, knack: true, machines: [{ name: 'Desk PC' }, { name: 'Printer' }] } } }));
    assert.deepEqual(lines(), ['Worked on: Desk PC, Printer', 'Knack: a check now settles what this fits.']);
});

hintsTest('a knack check says so on the finding and announces it confirmed once', '', async () => {
    await mount(ENTRY({}, { findings: [] }));
    const data = { success: true, hostId: 'print01', service: 'web', knackChecked: [F1.id], knackBy: { [F1.id]: 'Factory defaults page' }, findings: [F()] };
    view().noteKnack(data);
    view().noteKnack(data);
    await view().afterAnswer({ action: 'check', target: 'print01:web' }, data);
    await view().afterAnswer({ action: 'check', target: 'print01:web' }, data);
    assert.deepEqual(named('network_finding_confirmed'), [{ findingId: F1.id, status: 'confirmed' }]);
    await mount(HINTED([F()]));
    view().noteKnack(data);
    view().render();
    assert.equal(q('[data-finding="f1"] .network-finding-glance').textContent, 'Checked by your knack: Factory defaults page');
});

const FAMILY_CARD = { ...CARD_A, families: [{ id: 'shared', name: 'Shared accounts' }, { id: 'own', name: '<b>House</b> rule' }] };

test('wrong_family names both kinds when both are known, else says it plainly', async () => {
    const view_ = { techniques: { factory_defaults: FAMILY_CARD, bare: { name: 'Bare', families: [] } },
        hosts: [{ id: 'h', findings: [{ id: 'x', alias: 'f1', family: { id: 'left', name: 'Left-behind accounts' } }, { id: 'y', alias: 'f2' }] }] };
    const say = (card, finding) => M.refusalLine({ reason: 'wrong_family' }, view_, `${card}|${finding}`);
    assert.equal(say('factory_defaults', 'x'), 'This finding is real. Factory defaults page works on: Shared accounts, <b>House</b> rule. This one is: Left-behind accounts. Pick an attack made for this mistake.');
    for (const line of [say('bare', 'x'), say('factory_defaults', 'y'), M.refusalLine({ reason: 'wrong_family' })]) {
        assert.equal(line, `This finding is real. ${M.REFUSAL_TEXT.wrong_family} Pick an attack made for this mistake.`);
    }
});

hintsTest('ask: the wrong_family line is shown as text in the list and in the Terminal result', 'ask', async () => {
    const F = await imp('minigames/network-view/terminal-format.js');
    await mount(ENTRY({ techniques: { factory_defaults: FAMILY_CARD } }, { findings: [mkFinding({ family: { id: 'left', name: 'Left-behind accounts' } })] }));
    techImpl = async () => ({ success: false, reason: 'wrong_family' });
    await tryCard('factory_defaults');
    const want = 'This finding is real. Factory defaults page works on: Shared accounts, <b>House</b> rule. This one is: Left-behind accounts. Pick an attack made for this mistake.';
    assert.ok([...document.querySelectorAll('[data-finding="f1"] .nv-result-line')].some(e => e.textContent === want.replace(' Pick an attack made for this mistake.', '')), q('[data-finding="f1"]').textContent);
    // The only card held has now been tried, so the box points elsewhere
    assert.ok(q('[data-finding="f1"] .nv-result').textContent.includes('None of the attacks you hold fits this one.'));
    assert.equal(q('[data-finding="f1"] .nv-result b'), null);
    const log = F.logFor('jack_family', { create: true });
    F.recordResult(log, { action: 'use', target: { card: 'factory_defaults', finding: F1.id } }, { success: false, reason: 'wrong_family' }, view().view);
    assert.ok(JSON.stringify(log).includes('This one is: Left-behind accounts. Pick an attack made for this mistake.'), JSON.stringify(log));
});

hintsTest('"Already worked here" sits beside the card that worked on this vulnerability, not on another one of the same machine', 'show', async () => {
    const at = (extra) => ENTRY({ techniques: { factory_defaults: { ...CARD_A, machines: [{ hostId: 'print01', name: 'Desk' }] } } }, { findings: [{ ...F(), ...extra }] });
    // It worked on this one, and the session it gave has gone, so the attacks are listed again
    await mount(at({ workedWith: 'factory_defaults', workedGrant: 'session' }));
    assert.equal(q('[data-finding="f1"] .network-ask-worked').textContent, 'Already worked here');
    // Another attack worked on this one
    await mount(at({ workedWith: 'some_other_card', workedGrant: 'session' }));
    assert.ok(q('[data-finding="f1"] [data-technique="factory_defaults"]'));
    assert.equal(q('.network-ask-worked'), null);
    // It worked on this machine, through another vulnerability
    await mount(at({}));
    assert.ok(q('[data-finding="f1"] [data-technique="factory_defaults"]'));
    assert.equal(q('.network-ask-worked'), null);
});

const KIND = { id: 'left', name: 'Left-behind accounts' };
const KINDED = () => ENTRY({ techniques: { factory_defaults: FAMILY_CARD } }, { findings: [mkFinding({ family: KIND, status: 'unconfirmed' })] });
// Text, every attribute (aria labels and tooltips) and the Terminal's log
const shown = () => document.body.innerHTML;

hintsTest('ask: the kind is nowhere in the page before a wrong pick or a hint, and is there after a hint', 'ask', async () => {
    await mount(KINDED());
    assert.ok(!shown().includes(KIND.name), shown());
    q('[data-finding="f1"] [data-action="select-finding"]')?.click();
    assert.ok(!shown().includes(KIND.name), shown());
    hintImpl = async () => [];
    await press('[data-finding="f1"] [data-hint]');
    assert.equal(q('[data-finding="f1"] .network-finding-kind').textContent, `Kind: ${KIND.name}`);
});

const classTag = () => q('[data-finding="f1"] .network-finding-class');

hintsTest('ask: the class word is left out until a wrong pick or a hint', 'ask', async () => {
    await mount(KINDED());
    assert.equal(classTag(), null);
    assert.equal(classTag(), null);
    hintImpl = async () => [];
    await press('[data-finding="f1"] [data-hint]');
    assert.equal(classTag().textContent, M.classWord(F1.class));
});

for (const mode of ['show', '']) {
    hintsTest(`${mode || 'unset'}: the class word is there from the start`, mode, async () => {
        await mount(KINDED());
        assert.equal(classTag().textContent, M.classWord(F1.class));
    });
}

// As the server sends an unearned finding in "ask" mode: no class, no severity, no cli
const UNEARNED = () => mkFinding({ class: undefined, severity: undefined, status: 'unconfirmed', needs: undefined, kindHidden: true });
const EARNED = (over = {}) => mkFinding({ status: 'unconfirmed', needs: undefined, ...over });
const unearnedMount = async () => {
    await mount(ENTRY({ techniques: { factory_defaults: FAMILY_CARD } }, { findings: [UNEARNED()] }));
    assert.equal(classTag(), null);
    assert.ok(!/undefined/.test(shown()), shown());
};

hintsTest('ask: a row with no class takes it from the hint answer at once', 'ask', async () => {
    await unearnedMount();
    const api = window.ApiClient.network;
    window.ApiClient.network = async (id, opts = {}) => {
        const body = await api(id, opts);
        if (opts.hint) body.footholds[0].hosts.find(h => h.findings?.length).findings[0] = EARNED({ kindShown: true, fits: [] });
        return body;
    };
    await press('[data-finding="f1"] [data-hint]');
    assert.equal(classTag()?.textContent, M.classWord(F1.class));
    assert.equal(M.findFinding(view().view, F1.id).finding.class, F1.class);
    assert.equal('fits' in M.findFinding(view().view, F1.id).finding, false);
});

hintsTest('ask: the row an opening refusal carries is drawn at once', 'ask', async () => {
    await unearnedMount();
    techImpl = async () => ({ success: false, reason: 'wrong_class', kindShown: true, finding: EARNED({ kindShown: true }) });
    await tryCard('factory_defaults');
    assert.equal(classTag()?.textContent, M.classWord(F1.class));
});

for (const [name, over, word] of [
    ['leaves the class word out while the server keeps the kind back', { class: undefined, kindHidden: true }, undefined],
    ['draws the class word when the row carries it', {}, M.classWord(F1.class)]
]) {
    hintsTest(`ask: a confirm ${name}`, 'ask', async () => {
        await unearnedMount();
        confirmImpl = async () => {
            answer.footholds[0].hosts.find(h => h.findings?.length).findings[0] = mkFinding(over); // the next fetch too
            return { success: true, finding: mkFinding(over) };
        };
        await press('[data-finding="f1"] [data-action="confirm"]');
        assert.equal(classTag()?.textContent, word);
        assert.ok(!/undefined/.test(shown()), shown());
    });
}

hintsTest('ask: a hint with no reply opens no kind', 'ask', async () => {
    await mount(KINDED());
    hintImpl = async () => null;
    await press('[data-finding="f1"] [data-hint]');
    assert.ok(!shown().includes(KIND.name));
});

hintsTest('ask: the kind is there after a wrong pick, and stays over a redraw; other refusals open nothing', 'ask', async () => {
    await mount(KINDED());
    techImpl = async () => ({ success: false, reason: 'need_unmet' });
    await tryCard('factory_defaults');
    assert.ok(!shown().includes(KIND.name));
    // The first wrong pick: the server sends nothing about the kind, so nothing opens
    techImpl = async () => ({ success: false, reason: 'wrong_class' });
    await tryCard('factory_defaults');
    assert.ok(!shown().includes(KIND.name));
    assert.equal(classTag(), null);
    techImpl = async () => ({ success: false, reason: 'wrong_class', kindShown: true });
    await tryCard('factory_defaults');
    view().redraw();
    assert.equal(q('[data-finding="f1"] .network-finding-kind').textContent, `Kind: ${KIND.name}`);
});

hintsTest('ask: a row with no family takes it from the refusal and keeps it over a refetch', 'ask', async () => {
    const bare = () => ENTRY({ techniques: { factory_defaults: FAMILY_CARD } }, { findings: [mkFinding()] });
    await mount(bare());
    techImpl = async () => ({ success: false, reason: 'wrong_family', family: KIND, kindShown: true });
    await tryCard('factory_defaults');
    assert.ok(q('[data-finding="f1"] .nv-result').textContent.includes(`This one is: ${KIND.name}.`), markup());
    assert.equal(q('[data-finding="f1"] .network-finding-kind').textContent, `Kind: ${KIND.name}`);
    const fresh = bare();
    M.keepKinds(fresh, view().kinds);
    assert.equal(M.findFinding(fresh, F1.id).finding.family.name, KIND.name);
});

hintsTest('ask: a row the server marks kindShown draws the kind and class with no pick in this window', 'ask', async () => {
    await mount(ENTRY({ techniques: { factory_defaults: FAMILY_CARD } }, { findings: [mkFinding({ family: KIND, kindShown: true })] }));
    assert.equal(q('[data-finding="f1"] .network-finding-kind').textContent, `Kind: ${KIND.name}`);
    assert.equal(classTag().textContent, M.classWord(F1.class));
});

hintsTest('a row with workedWith shows the WORKED tag and line with no use in this window', 'ask', async () => {
    await mount(ENTRY({ techniques: { factory_defaults: FAMILY_CARD } }, { findings: [mkFinding({ status: 'confirmed', workedWith: 'factory_defaults', workedGrant: 'session' })] }));
    assert.ok(q('[data-finding="f1"] .network-finding-worked-tag'), markup());
    assert.equal(q('[data-finding="f1"] .network-finding-worked').textContent.trim(), `${FAMILY_CARD.name} worked.`);
    assert.equal(q('[data-finding="f1"] .network-finding-kind'), null, 'a worked finding does not open the kind');
});

hintsTest('a row with workedWith for a card no longer held says that it worked', 'ask', async () => {
    await mount(ENTRY({}, { findings: [mkFinding({ status: 'confirmed', workedWith: 'gone' })] }));
    assert.equal(q('[data-finding="f1"] .network-finding-worked').textContent.trim(), 'That worked.');
});

hintsTest('ask: a hinted row brings the family and the kind shows', 'ask', async () => {
    await mount(ENTRY({ techniques: { factory_defaults: FAMILY_CARD } }, { findings: [mkFinding()] }));
    hintImpl = async () => [];
    hintFamily = KIND;
    await press('[data-finding="f1"] [data-hint]');
    assert.equal(q('[data-finding="f1"] .network-finding-kind').textContent, `Kind: ${KIND.name}`);
});

hintsTest('a hinted card does not repeat its own name, and the map says nothing of what a card works on', 'ask', async () => {
    const at = (id, cls) => [...document.querySelectorAll(`[data-finding="f1"] [data-technique="${id}"] ${cls}`)].map(e => e.textContent);
    const card = { ...CARD_A, families: [{ id: 'own', name: CARD_A.name }], knackAt: 2, knack: false, machines: [] };
    const talk = { ...CARD_B, families: [{ id: 'other', name: 'Something else' }], worksOn: { class: 'talk' } };
    await mount(ENTRY({ techniqueHints: 'ask', techniques: { factory_defaults: card, old_firmware: talk } }));
    assert.deepEqual(at('factory_defaults', '.network-technique-type'), []);
    assert.deepEqual(at('factory_defaults', '.network-technique-mastery'), [], 'not used yet: no progress line');
    assert.deepEqual(at('factory_defaults', '.network-technique-works'), []);
    assert.deepEqual(at('old_firmware', '.network-technique-works'), []);
    assert.deepEqual(at('old_firmware', '.network-technique-mastery'), []);
    assert.deepEqual(at('old_firmware', '.nv-attack-name'), [], 'a talk card is no attack on a web service');
    assert.ok(!/For talking to people|Families:|Something else/.test(document.body.textContent));
});

hintsTest('a talk technique shows no machines count', 'ask', async () => {
    const at = (cls) => M.masteryLines({ techniques: { t: { knackAt: 2, machines: [], worksOn: { class: cls } } } }, 't');
    assert.deepEqual(at('talk'), []);
    assert.deepEqual(at('unpatched'), ["Get it to work on 2 machines and you'll have the knack: a check then confirms what it fits."]);
});

test('the Terminal names the kind after a wrong pick in ask mode only', async () => {
    const F = await imp('minigames/network-view/terminal-format.js');
    const view_ = { hosts: [{ id: 'h', findings: [{ id: 'x', alias: 'f1', family: KIND }] }] };
    for (const askMode of [true, false]) {
        const log = F.logFor(`jack_kind_${askMode}`, { create: true });
        view_.techniqueHints = askMode ? 'ask' : 'show';
        F.recordResult(log, { action: 'use', target: { card: 'c', finding: 'x' } }, { success: false, reason: 'wrong_class', kindShown: true }, view_, { askMode });
        assert.equal(JSON.stringify(log).includes(`Kind: ${KIND.name}`), askMode);
    }
    // The first wrong pick says no kind
    const first = F.logFor('jack_kind_first', { create: true });
    F.recordResult(first, { action: 'use', target: { card: 'c', finding: 'x' } }, { success: false, reason: 'wrong_class' },
        { ...view_, techniqueHints: 'ask' }, { askMode: true });
    assert.ok(!JSON.stringify(first).includes(KIND.name));
});

test('a wrong pick says what the technique is for and what the machine shows, and names no kind', () => {
    const card = (families) => ({ name: 'Missing updates', families });
    const view_ = { techniques: {
        one: card([{ id: 'a', name: 'Aye', about: 'machines missing a fix.' }]),
        two: card([{ id: 'a', name: 'Aye', about: 'one thing' }, { id: 'b', name: 'Bee', about: '<b>another</b>' }]),
        part: card([{ id: 'a', name: 'Aye', about: 'one thing' }, { id: 'b', name: 'Bee' }]) },
        hosts: [{ id: 'h', findings: [{ id: 'x', alias: 'f1', summary: 'The admin page is as it left the factory.', family: KIND }] }] };
    const say = (id, reason = 'wrong_class') => M.refusalLine({ reason }, view_, `${id}|x`);
    const want = "This finding is real. Missing updates didn't fit. It's for machines missing a fix. This one: the admin page is as it left the factory. Read the finding again, then pick another attack.";
    assert.equal(say('one'), want);
    assert.equal(say('one', 'wrong_family'), want.replace('Read the finding again, then pick another attack.', 'Pick an attack made for this mistake.'));
    assert.equal(M.refusalLine({ reason: 'wrong_class' }, view_, 'one|x', { findingShown: true }),
        "This finding is real. Missing updates didn't fit. It's for machines missing a fix. Read the finding again, then pick another attack.", 'the finding above already says the rest');
    assert.equal(say('two'), "This finding is real. Missing updates didn't fit. It's for one thing, or <b>another</b>. This one: the admin page is as it left the factory. Read the finding again, then pick another attack.");
    assert.equal(say('part'), `This finding is real. ${M.REFUSAL_TEXT.wrong_class} Read the finding again, then pick another attack.`);
    assert.equal(say('part', 'wrong_family'), 'This finding is real. Missing updates works on: Aye, Bee. This one is: Left-behind accounts. Pick an attack made for this mistake.');
    assert.equal(say('one', 'wrong_version'), `This finding is real. ${M.REFUSAL_TEXT.wrong_version} Pick an attack made for this version, or another finding.`);
});

// A Run on the untested f2 whose check finds it false, with `card`: the result box, and the notice a
// layout other than the map gets (none exists today, so the renderer's layout name is changed)
const FALSE_LINE = 'The check shows this finding is a false positive, so no attack will work on it. Try another finding.';
async function runFalse(card, layout = 'map') {
    setup(ENTRY());
    await open();
    view().renderer.layout = layout;
    showAll();
    confirmImpl = async () => ({ success: true, finding: { ...F2, status: 'false', falseBecause: 'The build number is only a label.' } });
    await pick('f2', card);
    useBtn().click();
    await settle();
    assert.equal(techCalls().length, 0, 'no attack is sent on a false finding');
}

test('a check that finds a finding false: the result box is headed False positive and blames no attack, whichever was held', async () => {
    const boxes = [];
    // One that suits its kind, one that does not
    for (const card of ['old_firmware', 'factory_defaults']) {
        await runFalse(card);
        assert.equal(q('[data-finding="f2"] .nv-result-head').textContent, 'False positive', card);
        assert.equal(q('[data-finding="f2"] .nv-result-line').textContent, FALSE_LINE, card);
        boxes.push(q('[data-finding="f2"] .nv-result').textContent);
    }
    assert.equal(boxes[0], boxes[1]);
});

test('a layout with no result box says a false check in its notice, in the same words', async () => {
    await runFalse('old_firmware', 'panels');
    assert.equal(q('.network-view-notice').textContent, FALSE_LINE);
});

test('a wrong pick on a confirmed finding says first that the finding is real', async () => {
    for (const code of ['wrong_class', 'wrong_family', 'wrong_product', 'wrong_version']) {
        setup(ENTRY());
        await open();
        techImpl = async () => ({ success: false, reason: code });
        await pick('f1', 'factory_defaults');
        useBtn().click();
        await settle();
        const why = M.refusalLine({ reason: code }, view().view, `factory_defaults|${F1.id}`, { next: false, findingShown: true });
        assert.ok(why.startsWith('This finding is real. '), why);
        assert.ok(said().startsWith(why), `${code}: ${said()}`);
        assert.equal(q('[data-finding="f1"] .nv-result-head').textContent, 'Did not work', code);
    }
});


// EH1 layout: the card's picture and "Fits this" inside the button, the wider row, the old refusal, the check's answer
hintsTest('ask: after the hint the fitting card carries the mark inside its button; a held card shows its picture', 'ask', async () => {
    hintImpl = null;
    await mount(HINTED([mkFinding()]));
    showAll();
    window.inventory.items = [{ scenarioData: { type: 'technique_card', technique_card: 'factory_defaults', sprite: 'notes1' } }];
    hintImpl = async () => ['factory_defaults'];
    view().redraw();
    assert.equal(askBox().querySelector('.nv-attack-fit'), null);
    assert.match(pickBtn('factory_defaults').querySelector('img.network-card-art').getAttribute('src'), /objects\/notes1\.png$/);
    assert.equal(pickBtn('old_firmware').querySelector('img'), null);
    await press('[data-finding="f1"] [data-hint]');
    assert.ok(pickBtn('factory_defaults').querySelector('.nv-attack-fit'));
    assert.equal(pickBtn('old_firmware').querySelector('.nv-attack-fit'), null);
});

test('a row with a finding is picked out by the rule that gives it the grid\'s width', async () => {
    const css = readFileSync(join(js, '../css/network-view-minigame.css'), 'utf8');
    assert.match(css, /\.network-view-rows > \.network-row:has\(\.network-finding\) \{\s*grid-column: 1 \/ -1;/);
    await mount(ENTRY({}, { findings: [F1] }));
    assert.ok(q('[data-host-id="print01"].network-row'));
    assert.ok(q('[data-host-id="print01"] .network-finding'));
});

hintsTest('confirming a finding clears the refusal its list and the notice were showing', 'ask', async () => {
    await mount(HINTED([mkFinding({ status: 'unconfirmed', needs: undefined })]));
    techImpl = async () => ({ success: false, reason: 'not_confirmed' });
    await tryCard('factory_defaults');
    assert.ok(q('[data-finding="f1"] .nv-result-fail .nv-result-line').textContent);
    assert.equal(q('.network-view-notice').textContent, '');
    confirmImpl = async () => ({ success: true, finding: { id: F1.id, status: 'confirmed' } });
    await press('[data-finding="f1"] [data-action="confirm"]');
    assert.equal(q('[data-finding="f1"] .nv-result'), null);
    assert.equal(q('.network-view-notice').textContent, '');
});

test('a check that finds nothing says so on its tile, and says it again on a repeat', async () => {
    await mount(ENTRY({}, {}));
    checkImpl = async () => ({ success: true, findings: [] });
    await press('[data-host-id="print01"] [data-action="check"]');
    assert.equal(q('[data-host-id="print01"] .network-service-checked').textContent, 'Nothing was found on that service.');
    await press('[data-host-id="print01"] [data-action="check"]');
    assert.equal(q('[data-host-id="print01"] .network-service-checked').textContent, 'Checked again. Nothing was found on that service.');
});

test('a record grant shows in the finding: tag, line, no attacks left, nothing in the Use box, kept across a redraw', async () => {
    serverHints = 'ask';
    try {
        setup(ENTRY());
        await open();
        assert.ok(q('[data-finding="f1"] .nv-attack-pick'));
        techImpl = async () => ({ success: true, grant: 'record' });
        q('[data-finding="f1"] [data-technique="factory_defaults"] .nv-attack-pick').click();
        useBtn().click();
        await settle();
        const li = q('[data-finding="f1"]');
        assert.equal(li.querySelector('.network-finding-head .network-finding-worked-tag').textContent, 'WORKED');
        assert.equal(li.querySelector('.network-finding-worked').textContent.trim(), "Factory defaults page worked. You're into this machine's settings.");
        assert.equal(li.querySelector('.nv-attacks'), null, 'no attacks listed once it has worked');
        assert.equal(view().getTestState().notice || '', '');
        assert.ok(!q('.network-view').textContent.includes('That worked on this machine.'));
        view().redraw();
        assert.ok(q('[data-finding="f1"] .network-finding-worked'), 'a redraw keeps it');
    } finally { serverHints = ''; }
});

test('the print host is named in the finding only when the use is what lets a card be printed', async () => {
    const line = () => q('[data-finding="f1"] .network-finding-worked').textContent.trim();
    const PRINT = 'You can print blank cards at it.';
    try {
        for (const [reads, said] of [[[false, true], true], [[false, false], false], [[true, true], false]]) {
            setup(ENTRY());
            window.gameScenario = { captureRecheck: true };
            const left = [...reads];
            window.ApiClient.get = async (path) => { calls.push(['get', path]); return { canPrint: left.shift() }; };
            await open();
            techImpl = async () => ({ success: true, grant: 'record' });
            await pick('f1', 'factory_defaults');
            useBtn().click();
            await settle();
            assert.equal(line().endsWith(`settings. ${PRINT}`), said, String(reads));
            assert.ok(calls.some(c => c[0] === 'get' && c[1] === '/writable_cards'));
        }
        setup(ENTRY());
        window.gameScenario = {};
        window.ApiClient.get = async () => { throw new Error('not asked without blank cards'); };
        await open();
        techImpl = async () => ({ success: true, grant: 'record' });
        await pick('f1', 'factory_defaults');
        useBtn().click();
        await settle();
        assert.ok(!line().includes(PRINT));
    } finally { delete window.gameScenario; }
});

// ---------------------------------------------------------------------------------------------
// The console lists every held machine attack on every finding, on every difficulty, and never says which fits
// ---------------------------------------------------------------------------------------------

const G = await imp('minigames/network-view/terminal-grammar.js');
const FW = await imp('minigames/network-view/cli-gen/framework-console.js');
const NONE = 'None of these is a usual fit for this service. You can still try one.';

const DB = { name: 'db', label: 'db', port: 5432, product: 'Ledger SQL', version: '9' };
const FIT_CARDS = {
    defaults: { name: 'Factory sign-ins', worksOn: { class: 'default_creds' }, itemId: 'i1' },
    sniff: { name: 'Read in clear', worksOn: { class: 'cleartext' }, itemId: 'i2' },
    module: { name: 'Forum module', worksOn: { class: 'unpatched', product: 'Brackley Forum' }, itemId: 'i3' },
    phish: { name: 'Fake page', worksOn: { class: 'talk' }, itemId: 'i4' }
};
const DIFFICULTIES = ['', 'show', 'ask'];
// A held view with one machine, one service, one finding on it; the console is read from the same view
const fitView = (mode, cards, service = DB) => ({
    ...foothold, ...(mode ? { techniqueHints: mode } : {}), techniques: cards,
    hosts: [], networks: [{ id: 'lab_net', name: 'Lab', route: 'up', via: null, swept: true, ops: true,
        hosts: [printerRow({ services: [service], findings: [mkFinding({ service: service.name, id: `print01.${service.name}.x` })] })] }]
});
// The console lists the attacks that match the scan (attack-order.js); every held machine attack is a module by path
const consoleLists = (mode, cards, service) => {
    const v = fitView(mode, cards, service);
    const mods = G.modulesOf(v);
    const sel = { prompt: 'msf', module: mods[0].findingId, technique: mods[0].attackId };
    const text = (lines) => lines.map(l => l.map(s => s.text).join('')).join('\n');
    return {
        attacks: mods.map(m => m.attackId).sort(),
        usable: G.allModules(v).map(m => m.attackId).sort(),
        paths: G.allModules(v).map(m => m.module).sort(),
        completion: G.complete('use ', [], v, { prompt: 'msf', module: null, technique: null }).matches.sort(),
        info: text(FW.info(v, sel))
    };
};

const unsetLists = consoleLists('', FIT_CARDS);
for (const mode of DIFFICULTIES) {
    const label = mode || 'unset';
    test(`${label}: the console completes and lists the matching attacks; every held machine attack is usable by path`, () => {
        const got = consoleLists(mode, FIT_CARDS);
        // Only sign-in defaults suit a database; the talk card is an attack on people: no module anywhere
        assert.deepEqual(got.attacks, ['defaults']);
        assert.deepEqual(got.usable, ['defaults', 'module', 'sniff']);
        // Tab completes every held machine attack's path, listed or not
        assert.deepEqual(got.completion, [...new Set(got.paths)].sort());
        assert.ok(!got.info.includes(NONE), got.info);
        assert.deepEqual(got, unsetLists, 'the same in every hint mode');
    });

    test(`${label}: with no usual fit the console lists the same way and says nothing about fit`, () => {
        const { defaults, ...others } = FIT_CARDS;
        const got = consoleLists(mode, others);
        assert.deepEqual(got.attacks, ['module', 'sniff']);
        assert.deepEqual(got.usable, ['module', 'sniff']);
        // Tab completes every held machine attack's path, listed or not
        assert.deepEqual(got.completion, [...new Set(got.paths)].sort());
        assert.ok(!got.info.includes(NONE), got.info);
    });
}

// The map's list under the finding, as drawn: one card's markup is its whole item (classes, attributes, names)
const mapList = async (mode, cards, fits) => {
    serverHints = mode;
    try {
        setup({ techniques: cards, hosts: [printerRow({ services: [DB], findings: [mkFinding({ service: 'db', id: 'print01.db.x', ...(fits ? { fits } : {}) })] })] });
        await open();
        const box = q('[data-finding="f1"] .nv-attacks');
        const items = [...box.querySelectorAll('.nv-attack')];
        return { ids: items.map(li => li.dataset.technique), items, box };
    } finally { serverHints = ''; }
};
// Cards alike in all but what they work on, so any difference in an item is a giveaway
const ALIKE = Object.fromEntries(Object.entries(FIT_CARDS).map(([id, c]) => [id, { ...c, name: `Card ${id}` }]));
const anonymous = (li) => li.outerHTML.split(li.dataset.technique).join('ID');
const HELD = ['defaults', 'module', 'phish', 'sniff'];    // 'defaults' alone suits the database

test('show: only the attacks that match are listed, the server\u2019s fit marked', async () => {
    const list = await mapList('show', ALIKE, ['defaults']);
    assert.deepEqual(list.ids, ['defaults']);
    assert.deepEqual(list.items.map(li => !!li.querySelector('.nv-attack-fit')), [true]);
    assert.ok(!list.box.textContent.includes(NONE), list.box.textContent);
});

for (const mode of ['ask', '']) {
    test(`${mode || 'unset'}: only the attacks that match are listed, none marked`, async () => {
        // The server's fits are in the answer and must not be marked
        const list = await mapList(mode, ALIKE, ['defaults']);
        assert.deepEqual(list.ids, ['defaults']);
        assert.equal(list.box.querySelector('.nv-attack-fit, .network-ask-missing, .network-ask-none, .network-technique-works'), null);
        assert.equal(!!list.box.querySelector('[data-hint]'), mode === 'ask');
        assert.ok(!/works on|family|families|usual fit/i.test(list.box.outerHTML), list.box.outerHTML);
    });
}

test('a card dropped on an untested finding: confirm, then use only if real; nothing sent without an item', async () => {
    const sentFor = async (prepare = () => {}) => {
        setup(ENTRY());
        await open();
        prepare();
        await view().dropCard('factory_defaults', 'f2');
        await settle();
        return calls.filter(c => c[0] === 'confirm' || c[0] === 'technique').map(c => c[0]);
    };
    assert.deepEqual(await sentFor(), ['confirm', 'technique'], 'proved real, then used');
    assert.deepEqual(await sentFor(() => { confirmImpl = async () => ({ success: true, finding: { ...F2, status: 'false' } }); }), ['confirm'], 'a false finding stops it');
    assert.deepEqual(await sentFor(() => { view().view.techniques.factory_defaults.itemId = null; }), [], 'no item, nothing sent');
});

test('ask: what a layout receives carries no attack class before an attack has run', async () => {
    serverHints = 'ask';
    try {
        const found = mkFinding({ id: 'print01.web.old_banner', alias: 'f2', class: 'unpatched', status: 'unconfirmed', needs: undefined });
        setup(ENTRY({}, { findings: [found] }));
        await open();
        const m = window.MinigameFramework.currentMinigame;
        const got = [];
        m.renderer.showResult = (offer, answer) => got.push(answer);
        assert.match(JSON.stringify(found), /unpatched/);
        for (const [action, answer] of [['check', { success: true, hostId: 'print01', service: 'web', findings: [found] }],
            ['confirm', { success: true, finding: { ...found, status: 'confirmed', kindHidden: true } }]]) {
            const target = action === 'check' ? 'print01:web' : found.id;
            m.showResult({ action, target, ids: {} }, answer);
        }
        assert.equal(got.length, 2);
        assert.doesNotMatch(JSON.stringify(got), /unpatched/);
        const seen = m.rendererCtx().maskedView();
        const listed = [...(seen.hosts || []), ...(seen.networks || []).flatMap(b => b.hosts || [])].flatMap(h => h.findings || []);
        assert.ok(listed.length && listed.every(f => f.class === undefined), JSON.stringify(listed));
    } finally { serverHints = null; }
});

// ---------------------------------------------------------------------------------------------
// The console: a win stays at the prompt; the player opens the session by its number
// ---------------------------------------------------------------------------------------------

// The view as the game opens it in the Terminal skin (network-view-minigame.js startNetworkViewMinigame passes `skin`)
async function openCli() {
    window.MinigameFramework.startMinigame('network-view', null, { title: 'Link', footholdId: 'jack_a', unplugJack: null, skin: 'cli' });
    await settle();
}

test('console: a Run that opens a session lands in it; desktop, typed before the refetch lands, opens it once', async () => {
    {
        setup(ENTRY({}, { id: 'desk_pc', kind: 'pc', host: 'LAB-01', name: 'Desk PC', sprite: undefined }));
        const desk = { ...PC, scanned: true, services: [SVC], findings: [mkFinding({ hostId: 'desk_pc', id: 'desk_pc.web.factory_login' })] };
        answer.footholds[0].hosts = [desk];
        answer.footholds[0].networks[0].hosts = answer.footholds[0].hosts;
        await openCli();
        const input = q('input');
        assert.ok(input, 'the console is up');
        const type = async (text) => {
            input.value = text;
            input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
            await settle();
        };
        const term = view().renderer;
        const logText = () => term.testState().log.join('\n');
        const session = { npcId: 'sam', username: 'sam', displayName: 'Sam', via: 'technique', remote: true, footholdId: 'jack_a', host: 'desk_pc' };
        // The refetch after the Run is held back, so the next line is typed before the view lists the session
        const gate = deferred();
        const network = window.ApiClient.network;
        let held = false;
        window.ApiClient.network = async (...a) => { if (held) await gate.p; return network(...a); };
        techImpl = async () => { desk.session = session; held = true; return { success: true, grant: 'session', session }; };
        window.openRemoteDesktop = (pcId, fid) => { opened.push([pcId, fid]); window.MinigameFramework.endMinigame(false, null); };
        const mod = G.allModules(view().view).find(m => m.attackId === 'factory_defaults');
        await type('msfconsole');
        await type(`use ${mod.module}`);
        await type('run');
        assert.equal(calls.filter(c => c[0] === 'technique').length, 1, 'the Run was sent');
        assert.deepEqual(opened, [], 'a win opens no desktop by itself');
        assert.match(logText(), /You now hold a session on LAB-01/);
        assert.doesNotMatch(logText(), /Type sessions -i 1 to use it/, 'the console enters it by itself');
        assert.equal(document.activeElement, input, 'the prompt keeps the focus');
        await type('desktop');
        assert.deepEqual(opened, [], 'waits for the refetch');
        assert.doesNotMatch(logText(), /No session/);
        held = false;
        gate.resolve();
        await settle(12);
        assert.deepEqual(opened, [['desk_pc', 'jack_a']], 'desktop, typed ahead, runs in the session and opens that host once');
        assert.doesNotMatch(logText(), /No session/);
    }
});

test('console: a repeat session grant (already: true) also lands in the session', async () => {
    {
        setup(ENTRY({}, { id: 'desk_pc', kind: 'pc', host: 'LAB-01', name: 'Desk PC', sprite: undefined }));
        const session = { npcId: 'sam', username: 'sam', displayName: 'Sam', via: 'technique', remote: true, footholdId: 'jack_a', host: 'desk_pc' };
        const desk = { ...PC, scanned: true, services: [SVC], session, findings: [mkFinding({ hostId: 'desk_pc', id: 'desk_pc.web.factory_login' })] };
        answer.footholds[0].hosts = [desk];
        answer.footholds[0].networks[0].hosts = answer.footholds[0].hosts;
        await openCli();
        heldCopies.add('desk_pc');
        const input = q('input');
        const type = async (text) => {
            input.value = text;
            input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
            await settle();
        };
        techImpl = async () => ({ success: true, already: true, grant: 'session', session });
        window.openRemoteDesktop = (pcId, fid) => { opened.push([pcId, fid]); window.MinigameFramework.endMinigame(false, null); };
        const mod = G.allModules(view().view).find(m => m.attackId === 'factory_defaults');
        await type('msfconsole');
        await type(`use ${mod.module}`);
        await type('run');
        await settle(12);
        assert.deepEqual(opened, []);
        assert.equal(view().renderer.testState().shell, 1);
        await type('desktop');
        await settle(12);
        assert.deepEqual(opened, [['desk_pc', 'jack_a']]);
    }
});

test('the friendly view opening first saves the day the advisory ids are dated from, before the link answers', async () => {
    const TA = await imp('minigames/network-view/terminal-addresses.js');
    const TC = await imp('minigames/network-view/terminal-clock.js');
    setup(ENTRY());
    const config = window.breakEscapeConfig;
    window.breakEscapeConfig = { ...(config || {}), gameId: 'start-day-game' };
    try {
        TC._setClock(() => new Date(2026, 11, 31, 23).getTime());
        window.startNetworkViewMinigame('jack_a', { unplugJack: null });
        TC._setClock(() => new Date(2027, 0, 2, 9).getTime());
        assert.equal(TA.startDay(), '2026-12-31');
        await settle();
        assert.equal(TA.startDay(), '2026-12-31', 'kept once the view has drawn');
    } finally {
        TC._setClock(null);
        window.breakEscapeConfig = config;
        window.MinigameFramework.endMinigame(false, null);
    }
});

// HF17 faults 1 and 2: a session is credited to the attack that opened the one held now, and to none once it ends
const sessionPc = (session, findings) => ({ kind: 'pc', name: 'Desk PC', findings, ...(session ? { session } : {}) });
const wonF = (f, card) => ({ ...f, status: 'confirmed', needs: undefined, workedWith: card, workedGrant: 'session' });
const heldBy = (finding, over = {}) => ({ npcId: 'sam', displayName: 'Sam', via: 'technique', finding: finding.id, ...over });
const workedLine = (alias) => q(`[data-finding="${alias}"] .network-finding-worked`).textContent.trim();
const SIGNED_B = "Old firmware note worked. You're now signed in to Desk PC as Kim. Press Open (Kim) on its row.";

test('two wins on one machine: only the attack that opened the session held now names the account', async () => {
    const found = [wonF(F1, 'factory_defaults'), wonF(F2, 'old_firmware')];
    setup(ENTRY({}, sessionPc(heldBy(F2, { displayName: 'Kim', access: 'admin' }), found)));
    await open();
    assert.equal(workedLine('f2'), SIGNED_B);
    assert.equal(workedLine('f1'), 'Factory defaults page worked.');
});

test('a second attack takes over the line, and the first one keeps only that it worked', async () => {
    setup(ENTRY({}, sessionPc(null, [F1, { ...F2, status: 'confirmed' }])));
    await open();
    window.openRemoteDesktop = undefined;
    const row = () => answer.footholds[0].hosts[0];
    const run = async (alias, card, finding, who) => {
        const session = heldBy(finding, { displayName: who });
        techImpl = async () => {
            row().session = session;
            Object.assign(row().findings.find(f => f.id === finding.id), wonF(finding, card));
            return { success: true, grant: 'session', session };
        };
        showAll();
        await pick(alias, card);
        useBtn().click();
        await settle();
    };
    await run('f1', 'factory_defaults', F1, 'Sam');
    await run('f2', 'old_firmware', F2, 'Kim');
    assert.equal(workedLine('f2'), 'Old firmware note worked.');
    assert.ok(q('[data-finding="f2"] .nv-result-ok').textContent.includes('Kim'), 'the later box names the account it gave');
    assert.equal(workedLine('f1'), 'Factory defaults page worked.');
    assert.equal(q('[data-finding="f1"] .nv-result'), null, 'the earlier green box has gone');
});

test('once the session has ended: no gain sentence, no admin tag, no green box; the WORKED tag stays', async () => {
    setup(ENTRY({}, sessionPc(null, [F1])));
    await open();
    window.openRemoteDesktop = undefined;
    const row = () => answer.footholds[0].hosts[0];
    const session = heldBy(F1, { access: 'admin' });
    techImpl = async () => {
        row().session = session;
        row().findings = [wonF(F1, 'factory_defaults')];
        return { success: true, grant: 'session', session };
    };
    await pick('f1', 'factory_defaults');
    useBtn().click();
    await settle();
    assert.ok(q('[data-finding="f1"] .nv-result-ok'), 'held: the box stands');
    delete row().session;
    await view().refetch();
    await settle();
    assert.equal(workedLine('f1'), 'Factory defaults page worked.');
    assert.equal(q('[data-finding="f1"] .nv-result'), null);
    assert.equal(q('[data-finding="f1"] .network-finding-head .network-finding-worked-tag').textContent, 'WORKED');
    assert.ok(!q('.network-view').textContent.includes('You now hold a session'));
    assert.ok(!q('.network-view').textContent.includes('Compromised'));
});

test('a session win marks the machine Compromised only while held; a record win for good', async () => {
    const { badgeOf } = await import(pathToFileURL(join(dir, 'minigames/network-view/network-view-map.js')));
    const ended = { id: 'desk_pc', kind: 'pc', findings: [wonF(F1, 'factory_defaults')] };
    assert.equal(badgeOf(ended, null, new Map(), {}), 'weak');
    assert.equal(badgeOf(ended, null, new Map([[F1.id, { grant: 'session' }]]), {}), 'weak');
    assert.equal(badgeOf(ended, null, new Map([[F1.id, { grant: 'session', fresh: true }]]), {}), 'in', 'just won, not yet refetched');
    assert.equal(badgeOf({ ...ended, findings: [{ ...F1, workedGrant: 'record' }] }, null, null, {}), 'in');
});

test('console: a wrong pick with every matching attack tried says none fits, as the map does', async () => {
    setup(ENTRY({ techniques: { factory_defaults: CARD_A } }));
    await openCli();
    const input = q('input');
    const type = async (text) => {
        input.value = text;
        input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        await settle();
    };
    techImpl = async () => ({ success: false, reason: 'wrong_class' });
    const mod = G.allModules(view().view).find(m => m.attackId === 'factory_defaults');
    await type(`use ${mod.module}`);
    await type('set RHOSTS 10.221.42.123');
    await type('run');
    assert.equal(techCalls().length, 1, 'the Run was sent');
    const log = view().renderer.testState().log.join('\n');
    assert.match(log, /None of the attacks you hold fits this one\. Another machine, or another way in, may work\./);
    assert.doesNotMatch(log, /pick another attack/);
    assert.doesNotMatch(view().notice || '', /pick another attack/);
});
