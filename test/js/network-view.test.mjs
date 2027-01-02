// Slice 9.3a step 8 (docs/achitechture/ACCESS_MODEL_SLICE_9_3_PLAN.md 4.3): the network view.
// The rows and their actions for each kind of host and resource; a host row's order (remote
// sign-in off wins over a held session; a claimed session shows Sign in; Open for a password
// session, remote or not); the row attributes; network_viewed and network_host_opened; a
// refetch each time it opens (a return from a desktop); a handover emits no
// network_view_closed and the view's own Close does; it never reads scenario data.
// The real network-view-minigame.js, base-minigame.js and network-links.js run against jsdom.
// Run with: node test/js/network-view.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'network-view-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
put('utils/display-dashes.js', 'export function displayDashes(s) { return s; }\n');
copy('utils/escape-html.js');
copy('utils/more-below.js');
copy('utils/scroll-cue.js');
copy('utils/author-html.js');
copy('utils/conditional-text.js');
copy('utils/parse-literal.js');
copy('systems/global-writer.js');
copy('utils/remote-host-text.js');
copy('utils/sync-before-fetch.js');
copy('utils/desktop-answer.js');
copy('utils/container-read.js');
copy('utils/read-action.js');
copy('minigames/ops-cracker/ops-cracker-model.js');
copy('systems/network-links.js');
copy('minigames/framework/base-minigame.js');
copy('minigames/network-view/ops-model.js');
copy('minigames/network-view/attack-words.js');
copy('minigames/network-view/attack-fit.js');
copy('minigames/network-view/attack-order.js');
copy('minigames/network-view/hail-mary.js');
copy('minigames/network-view/hail-runner.js');
copy('minigames/network-view/mythos-step-up.js');
copy('minigames/network-view/mythos.js');
copy('minigames/network-view/view-texts.js');
copy('minigames/network-view/view-controls.js');
copy('minigames/network-view/network-view-panels.js');
copy('minigames/network-view/advisory-tag.js');
copy('minigames/network-view/network-view-map.js');
copy('minigames/network-view/terminal-grammar.js');
copy('minigames/network-view/terminal-format.js');
copy('minigames/network-view/skin-choice.js');
copy('minigames/network-view/cracker-run.js');
copy('minigames/network-view/cli-gen/cracker-console.js');
copy('minigames/network-view/network-view-terminal.js');
copy('minigames/network-view/terminal-suggest.js');
copy('minigames/network-view/terminal-log-lines.js');
copy('minigames/network-view/terminal-addresses.js');
copy('minigames/network-view/explain-hint.js');
copy('minigames/network-view/terminal-clock.js');
copy('minigames/network-view/local-console.js');
copy('minigames/network-view/cli-gen/local-look.js');
copy('minigames/network-view/cli-gen/reveal.js');
copy('minigames/network-view/cli-gen/range-scan.js');
copy('minigames/network-view/cli-gen/run-lands.js');
copy('minigames/network-view/cli-gen/clean-text.js');
copy('minigames/network-view/cli-gen/explain.js');
copy('minigames/network-view/terminal-log-panel.js');
copy('minigames/network-view/cli-gen/defaults.js');
copy('minigames/network-view/cli-gen/host-address.js');
copy('minigames/network-view/realism/advisory.js');
copy('minigames/network-view/realism/borrowed-authority.js');
copy('minigames/network-view/realism/local-misconfig.js');
copy('minigames/network-view/realism/cover-story.js');
copy('minigames/network-view/realism/default-logins.js');
copy('minigames/network-view/realism/failures.js');
copy('minigames/network-view/realism/fake-page.js');
copy('minigames/network-view/realism/fill.js');
copy('minigames/network-view/realism/forum-module.js');
copy('minigames/network-view/realism/index.js');
copy('minigames/network-view/realism/leftover-accounts.js');
copy('minigames/network-view/realism/missing-updates.js');
copy('minigames/network-view/realism/read-in-clear.js');
copy('minigames/network-view/realism/shared-accounts.js');
copy('minigames/network-view/realism/urgency.js');
copy('minigames/network-view/cli-gen/scanner-output.js');
copy('minigames/network-view/cli-gen/scanner-errors.js');
copy('minigames/network-view/cli-gen/msf-table.js');
copy('minigames/network-view/cli-gen/help-pages.js');
copy('minigames/network-view/cli-gen/msf-route.js');
copy('minigames/network-view/cli-gen/msf-banner.js');
copy('minigames/network-view/cli-gen/session-fs.js');
copy('minigames/network-view/cli-gen/session-desktop.js');
copy('minigames/container/container-item-image.js');
copy('minigames/network-view/cli-gen/session-machine.js');
copy('minigames/network-view/cli-gen/session-tools.js');
copy('minigames/network-view/cli-gen/pivot.js');
copy('minigames/network-view/cli-gen/session-shell.js');
copy('minigames/network-view/cli-gen/framework-console.js');
copy('minigames/network-view/cli-gen/registry.js');
copy('minigames/network-view/network-view-minigame.js');
copy('utils/compromise-bolt.js');
copy('minigames/network-view/compromised-host.js');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const { NetworkViewMinigame, displayOrder, hostAction, resourceAction, shareLockable, REMOTE_OFF_TEXT, SHARE_LOCKED_TEXT, HOST_LOCKED_LABEL, SHARE_LOCKED_LABEL, lockBadgeLabel, NOT_RESPONDING_TEXT, STALE_TEXT, linkOffText,
    downState, viewSubtitle, joinedStatus, DOWN_TAG, POWERED_DOWN_TAG, NO_ROUTE_TEXT, OWN_HEADING, MORE_BELOW_TEXT } =
    await imp('minigames/network-view/network-view-minigame.js');
const { NetworkLinks } = await imp('systems/network-links.js');

const settle = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };

const officeNet = { id: 'office_lan', name: 'Harbour office LAN' };
const foothold = { id: 'jack_comms_port', via: 'jack', name: 'Drop box: comms room', itemId: 'netlink_jack_comms_port',
    sourceId: 'comms_port', network: officeNet };
const HOSTS = [
    { id: 'door_box', kind: 'pc', name: 'Door controller', host: 'HB-DOOR-01', sprite: 'network_rack1', headless: true, remoteSignIn: true },
    { id: 'kiosk_pc', kind: 'pc', name: 'Reception kiosk', host: 'HB-KIOSK-01', sprite: 'pc_desktop', headless: false, remoteSignIn: false },
    { id: 'lena_pc', kind: 'pc', name: "Lena's PC", host: 'HB-FIN-02', sprite: 'pc_desktop', headless: false, remoteSignIn: true,
        session: { username: 'lfox', displayName: 'Lena Fox', via: 'password', remote: true } },
    { id: 'sam_pc', kind: 'pc', name: "Sam's PC", host: 'HB-DESK-01', sprite: 'pc_desktop', headless: false, remoteSignIn: true,
        session: { username: 'sokafor', displayName: 'Sam Okafor', via: 'password', remote: false } },
    { id: 'ledger_archive', kind: 'file_share', name: 'Ledger-Archive', host: 'HB-FS01', open: false },
    { id: 'print_queue', kind: 'printer', name: 'Office print queue', host: 'HB-PRN-01', open: true, observations: 'Three payslips wait.' },
    { id: 'scanned_inbox', kind: 'file_share', name: 'Scanned-Inbox', host: 'HB-FS01', open: true }
];

let events, requests, started, signIns, desktops, scenarioReads, links, answer;

// A small stand-in for MinigameFramework: one minigame at a time, the running one ended
// (cleanup, then onComplete) before the next starts, as minigame-manager.js does.
function framework() {
    return {
        currentMinigame: null,
        mainGameScene: {},
        startMinigame(type, container, params) {
            if (this.currentMinigame) this.endMinigame(false, null);
            started.push([type, params]);
            let m;
            if (type === 'network-view') {
                const el = document.createElement('div');
                document.body.appendChild(el);
                m = new NetworkViewMinigame(el, params);
                m._sceneType = type;
                this.currentMinigame = m;
                m.init();
                m.start();
            } else {
                m = { _sceneType: type, params, cleanup() {} };
                this.currentMinigame = m;
            }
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

function setup({ hosts = HOSTS, gone = false } = {}) {
    events = []; requests = []; started = []; signIns = []; desktops = []; scenarioReads = 0;
    answer = { footholds: [{ ...foothold, hosts: hosts.map(h => ({ ...h })) }] };
    document.body.innerHTML = '';
    window.eventDispatcher = { emit: (n, d) => events.push([n, d]) };
    window.gameAlert = () => {};
    window.inventory = { items: [{ scenarioData: { id: 'netlink_jack_comms_port', type: 'network_link',
        observations: 'Your Network drop box on Spare wall port. Open it to see what it reaches.' } }] };
    window.ApiClient = {
        network: async (id) => {
            requests.push(['network', id]);
            if (gone) throw Object.assign(new Error('gone'), { status: 404 });
            return answer;
        }
    };
    Object.defineProperty(window, 'gameScenario', { configurable: true, get() { scenarioReads++; return {}; } });
    window.MinigameFramework = framework();
    // As the real ones do, each starts its screen at once, replacing the view
    window.openRemoteSignIn = (row, footholdId) => { signIns.push([row.id, footholdId]); window.MinigameFramework.startMinigame('password', null, {}); };
    window.openRemoteDesktop = (pcId, footholdId) => { desktops.push([pcId, footholdId]); window.MinigameFramework.startMinigame('container', null, {}); };
    window.startContainerMinigame = (item, contents, takeable, desktop) => window.MinigameFramework.startMinigame('container', null, { containerItem: item, desktop });
    links = new NetworkLinks();
    window.networkLinks = links;
    links.load([foothold], ['comms_port']);
    window.startNetworkViewMinigame = (footholdId, { message = null } = {}) =>
        window.MinigameFramework.startMinigame('network-view', null, { title: 'Link', footholdId, message });
}

const view = () => window.MinigameFramework.currentMinigame;
const row = (attr, id) => document.querySelector(`[${attr}="${id}"]`);
const named = (n) => events.filter(([e]) => e === n).map(([, d]) => d);

test('hostAction follows 4.3: remote sign-in off, then Open for a password session, then Sign in', () => {
    assert.equal(hostAction({ remoteSignIn: false, session: { via: 'password' } }), 'off', 'off wins over a held session');
    assert.equal(hostAction({ remoteSignIn: true, session: { via: 'password', remote: true } }), 'open');
    assert.equal(hostAction({ remoteSignIn: true, session: { via: 'password', remote: false } }), 'open', 'a local session opens too');
    assert.equal(hostAction({ remoteSignIn: true, session: { via: 'claim' } }), 'sign-in', 'a claimed session is not offered');
    assert.equal(hostAction({ remoteSignIn: true }), 'sign-in');
});

// 9.3b plan 5.2: a host whose own service is off answers "not responding" in place of its control
test('hostAction: a host that is not responding wins over every other action', () => {
    assert.equal(hostAction({ responding: false }), 'not_responding');
    assert.equal(hostAction({ responding: false, remoteSignIn: false }), 'not_responding');
    assert.equal(hostAction({ responding: false, remoteSignIn: true, session: { via: 'password' } }), 'not_responding');
    assert.equal(hostAction({ responding: true, remoteSignIn: true }), 'sign-in', 'only false marks it');
});

// UI slice 6: a held-but-locked session is shown Locked, not Open
test('hostAction: a locked password session is locked, not open', () => {
    assert.equal(hostAction({ remoteSignIn: true, session: { via: 'password', remote: true, locked: true } }), 'locked');
    assert.equal(hostAction({ remoteSignIn: true, session: { via: 'password', remote: false, locked: true } }), 'locked',
        'a local locked session too');
    assert.equal(hostAction({ remoteSignIn: true, session: { via: 'password', remote: true } }), 'open',
        'an unlocked session still opens');
    assert.equal(hostAction({ responding: false, remoteSignIn: true, session: { via: 'password', locked: true } }), 'not_responding',
        'not responding still wins over a locked session');
});

test('a not-responding host row shows the text and no control, and its test state says so', async () => {
    const hosts = HOSTS.map(h => (h.id === 'lena_pc'
        ? { id: 'lena_pc', kind: 'pc', name: "Lena's PC", host: 'HB-FIN-02', sprite: 'pc_desktop', headless: false, responding: false }
        : h));
    setup({ hosts });
    links.open('jack_comms_port');
    await settle();
    const lena = row('data-host-id', 'lena_pc');
    assert.ok(lena.querySelector('[data-action]') === null, 'nothing to click');
    assert.match(lena.textContent, /\(powered down\)/);
    assert.doesNotMatch(lena.textContent, new RegExp(NOT_RESPONDING_TEXT), 'the tag alone says it (R1 n1)');
    const st = window.MinigameFramework.currentMinigame.getTestState();
    assert.equal(st.rows.find(r => r.id === 'lena_pc').action, 'not_responding');
});

test('a not-responding row names a session that is kept there (review R1 nit 6)', async () => {
    const hosts = HOSTS.map(h => (h.id === 'lena_pc'
        ? { id: 'lena_pc', kind: 'pc', name: "Lena's PC", host: 'HB-FIN-02', sprite: 'pc_desktop', headless: false,
            responding: false, heldAs: '<b>Lena</b>' }
        : h));
    setup({ hosts });
    links.open('jack_comms_port');
    await settle();
    const lena = row('data-host-id', 'lena_pc');
    assert.match(lena.textContent, /Session kept: <b>Lena<\/b>/, 'the name is shown as text');
    assert.ok(lena.querySelector('b') === null, 'and never as markup');
});

test('the view lists each row with its action and the row attributes, from GET /network only', async () => {
    setup();
    links.open('jack_comms_port');
    await settle();
    assert.deepEqual(requests, [['network', 'jack_comms_port']]);
    const text = document.querySelector('.console-title').textContent;
    assert.equal(text, 'Drop box: comms room');
    // The subtitle names the network, so the own block is headed "Reachable" (code review R2 m1)
    assert.equal(document.querySelector('.nv-net:first-child .network-block-title').textContent, OWN_HEADING);
    // The inventory line repeated the subtitle: no view shows it (code review R1 m1)
    assert.ok(document.querySelector('.network-view-observations') === null);
    assert.doesNotMatch(document.querySelector('.network-view').textContent, /Your Network drop box/);
    // Display order: computers by host name, then shares, then printers, on the map and in the panels
    assert.deepEqual([...document.querySelectorAll('[data-host-id], [data-resource-id]')].map(el => el.dataset.hostId || el.dataset.resourceId),
        ['sam_pc', 'door_box', 'lena_pc', 'kiosk_pc', 'ledger_archive', 'scanned_inbox', 'print_queue']);
    assert.deepEqual([...document.querySelectorAll('[data-choose]')].map(el => el.dataset.choose),
        ['sam_pc', 'door_box', 'lena_pc', 'kiosk_pc', 'ledger_archive', 'scanned_inbox', 'print_queue']);
    assert.match(row('data-resource-id', 'ledger_archive').querySelector('.network-row-locked').textContent, /Needs account/);
    assert.equal(row('data-host-id', 'door_box').querySelector('[data-action]').dataset.action, 'sign-in');
    assert.ok(row('data-host-id', 'kiosk_pc').querySelector('[data-action]') === null);
    assert.match(row('data-host-id', 'kiosk_pc').textContent, new RegExp(REMOTE_OFF_TEXT));
    assert.equal(row('data-host-id', 'lena_pc').querySelector('[data-action]').dataset.action, 'open');
    assert.match(row('data-host-id', 'lena_pc').textContent, /Open \(Lena Fox\)/);
    assert.match(row('data-host-id', 'sam_pc').textContent, /Open \(Sam Okafor\)/);
    assert.ok(row('data-resource-id', 'ledger_archive').querySelector('[data-action]') === null);
    assert.ok(row('data-resource-id', 'ledger_archive').textContent.includes(SHARE_LOCKED_TEXT));
    assert.equal(row('data-resource-id', 'scanned_inbox').querySelector('[data-action]').dataset.action, 'open');
    assert.equal(row('data-resource-id', 'print_queue').querySelector('[data-action]').dataset.action, 'observe');
    assert.equal(scenarioReads, 0, 'the view never reads scenario data');
});

// UI slice 6: a locked remote PC shows the padlock "Locked" badge in place of Open, with a
// Sign in control that opens the remote sign-in screen (review R2 blocker 1: never stranded).
test('a locked remote session shows a Locked badge and a Sign in control, not Open', async () => {
    const hosts = HOSTS.map(h => h.id === 'lena_pc'
        ? { ...h, session: { ...h.session, locked: true } } : h);
    setup({ hosts });
    links.open('jack_comms_port');
    await settle();
    const lena = row('data-host-id', 'lena_pc');
    const actions = [...lena.querySelectorAll('[data-action]')].map(b => b.dataset.action);
    assert.deepEqual(actions, ['sign-in'], 'Sign in only, no open button on a locked PC');
    assert.match(lena.querySelector('.network-row-locked').textContent, /Locked/);
    // sam_pc is still an ordinary open
    assert.equal(row('data-host-id', 'sam_pc').querySelector('[data-action]').dataset.action, 'open');
    const before = signIns.length;
    lena.querySelector('[data-action="sign-in"]').click();
    assert.equal(signIns.length, before + 1, 'Sign in opens the remote sign-in screen');
    assert.equal(signIns[signIns.length - 1][0], 'lena_pc');
});

// A locked session and a share that needs an account are two different reasons: two labels, one badge look
test('the padlock badge says Locked for a locked session and Needs account for a share', async () => {
    assert.equal(HOST_LOCKED_LABEL, 'Locked');
    assert.equal(SHARE_LOCKED_LABEL, 'Needs account');
    assert.equal(lockBadgeLabel('host'), 'Locked');
    assert.equal(lockBadgeLabel('share'), 'Needs account');
    assert.notEqual(lockBadgeLabel('host'), lockBadgeLabel('share'));
    const hosts = HOSTS.map(h => h.id === 'lena_pc' ? { ...h, session: { ...h.session, locked: true } } : h);
    setup({ hosts });
    links.open('jack_comms_port');
    await settle();
    const host = row('data-host-id', 'lena_pc').querySelector('.network-row-locked');
    const share = row('data-resource-id', 'ledger_archive').querySelector('.network-row-locked');
    assert.equal(host.textContent.trim(), 'Locked');
    assert.equal(share.textContent.trim(), 'Needs account');
    assert.equal(host.className, share.className, 'the same badge look');
    assert.equal(host.querySelector('img').getAttribute('src'), share.querySelector('img').getAttribute('src'));
});

test('a locked share\'s badge keeps its width instead of spilling over the description', () => {
    const css = readFileSync(join(js, '../css/network-view-minigame.css'), 'utf8');
    const rule = css.slice(css.indexOf('.network-row-resource .network-row-control {'), css.indexOf('}', css.indexOf('.network-row-resource .network-row-control {')));
    assert.match(rule, /flex: 0 0 auto;/);
    assert.match(rule, /margin-left: auto;/, 'in a narrow column the badge drops under the label');
    assert.match(css, /\.network-row-resource \{\s*flex-wrap: wrap;/);
    assert.match(css, /\.network-row-word \{\s*white-space: nowrap;/, 'names never break at a hyphen');
    // and a column narrower than a 340px row never scrolls sideways
    assert.match(css, /minmax\(min\(340px, 100%\), 1fr\)/);
});

test('network_viewed carries the network, the host ids and hostList; it fires on every open', async () => {
    setup();
    links.open('jack_comms_port');
    await settle();
    const expected = { footholdId: 'jack_comms_port', networkId: 'office_lan',
        hostIds: ['door_box', 'kiosk_pc', 'lena_pc', 'sam_pc'], hostList: 'door_box,kiosk_pc,lena_pc,sam_pc' };
    assert.deepEqual(named('network_viewed'), [expected]);
    assert.deepEqual(named('network_viewed:office_lan'), [expected]);
});

// Slice 9.3b sub-slice K (5.1): the further-network blocks under the own-network rows.
const SERVER_ROW = { id: 'sv_fs02', kind: 'pc', name: 'Server host', host: 'SV-FS02', sprite: 'pc_desktop', headless: false, remoteSignIn: true };

function withBlocks(blocks) {
    setup();
    answer = { footholds: [{ ...foothold, hosts: HOSTS.map(h => ({ ...h })),
        networks: [{ id: 'office_lan', name: 'Harbour office LAN', via: null, route: 'up', hosts: HOSTS.map(h => ({ ...h })) }, ...blocks] }] };
}

test('a pivot-reached network renders an up block through its host, actionable and emitting its own network_viewed', async () => {
    withBlocks([{ id: 'server_net', name: 'Server network', via: { hostId: 'lena_pc', host: 'HB-FIN-02' }, route: 'up', hosts: [{ ...SERVER_ROW }] }]);
    links.open('jack_comms_port');
    await settle();
    const block = document.querySelector('.nv-net-further:not(.nv-net-down)');
    assert.ok(block, 'an up block is drawn');
    assert.match(block.querySelector('.network-block-title').textContent, /Server network \(through HB-FIN-02\)/);
    assert.ok(block.querySelector('[data-choose="sv_fs02"]'), 'its host is on it');
    assert.equal(row('data-host-id', 'sv_fs02').querySelector('[data-action]').dataset.action, 'sign-in');
    // The pivot network emits its own network_viewed, so a task on it completes
    assert.deepEqual(named('network_viewed:server_net'), [{ footholdId: 'jack_comms_port', networkId: 'server_net',
        hostIds: ['sv_fs02'], hostList: 'sv_fs02', via: 'lena_pc' }]);
    // Clicking the server host signs in through the same foothold
    row('data-host-id', 'sv_fs02').querySelector('[data-action]').click();
    assert.deepEqual(signIns, [['sv_fs02', 'jack_comms_port']]);
});

// Review R3 M1: an implant whose own PC is off is listed, says so, and offers nothing
test('a link whose PC is off says "This link is not responding" and offers no control', async () => {
    setup({ hosts: [] });
    answer.footholds[0].responding = false;
    answer.footholds[0].sourceHost = '<i>HB-FIN-02</i>';
    links.open('jack_comms_port');
    await settle();
    const text = document.querySelector('.network-view').textContent;
    assert.ok(text.includes(linkOffText('<i>HB-FIN-02</i>')), 'the line names the PC as text');
    assert.ok(document.querySelector('.network-view i') === null, 'never as markup');
    assert.doesNotMatch(text, /Nothing answers on this network/);
    assert.ok(document.querySelector('[data-action]') === null, 'nothing to click');
    assert.equal(view().getTestState().responding, false);
});

test('a down block is greyed with "No route" and offers no control', async () => {
    withBlocks([{ id: 'server_net', name: 'Server network', via: { hostId: 'lena_pc', host: 'HB-FIN-02' }, route: 'down', hosts: [{ ...SERVER_ROW }] }]);
    links.open('jack_comms_port');
    await settle();
    const block = document.querySelector('.nv-net-down');
    assert.ok(block, 'a down block is drawn');
    assert.match(block.querySelector('.network-block-title').textContent, /Server network \(through HB-FIN-02\) \(down\)/);
    assert.match(block.querySelector('.nv-node-name').textContent, /^SV-FS02 \(down\)$/, 'the node carries the down tag');
    assert.match(block.querySelector('.network-row-off').textContent, /^No route$/);
    assert.ok(block.querySelector('[data-action]') === null, 'a down row has no control');
    assert.deepEqual(named('network_viewed:server_net'), [], 'a down block emits no network_viewed');
});

test('a down block draws each row as its own kind, under group headings (code review R1 n3)', async () => {
    const share = { id: 'sv_archive', kind: 'file_share', name: 'Archive share', host: 'SV-FS02' };
    withBlocks([{ id: 'server_net', name: 'Server network', via: { hostId: 'lena_pc', host: 'HB-FIN-02' }, route: 'down', hosts: [share, { ...SERVER_ROW }] }]);
    links.open('jack_comms_port');
    await settle();
    const block = document.querySelector('.nv-net-down');
    const kinds = [...block.querySelectorAll('.nv-node-down')].map(li => li.dataset.kind);
    assert.deepEqual(kinds, ['pc', 'file_share'], 'computers first, the share drawn as a share');
    assert.ok(block.querySelector('[data-kind="file_share"] .nv-pic-share'), 'with the share picture');
    assert.ok(block.querySelector('[data-kind="pc"] .nv-pic-pc'), 'and the computer picture');
    assert.ok(block.querySelector('[data-action]') === null, 'still no control');
});

// Review R2 M1 (plan 5.2): the own network down, a session held there. The server sends no
// own rows and one down block for the own network holding only the held-session row; the view
// keeps that block, greyed, and does not also say nothing answers.
test('a session held on the own network shows greyed while the own network is down', async () => {
    setup({ hosts: [] });
    const lena = { id: 'lena_pc', kind: 'pc', name: "Lena's PC", host: 'HB-FIN-02', sprite: 'pc_desktop', headless: false };
    answer.footholds[0].networks = [{ id: 'office_lan', name: 'Harbour office LAN', via: null, route: 'down', hosts: [lena] }];
    links.open('jack_comms_port');
    await settle();
    const block = document.querySelector('.nv-net-down');
    assert.ok(block, 'the own network down block is drawn');
    assert.match(block.querySelector('.network-block-title').textContent, /Harbour office LAN \(down\)/);
    assert.match(block.querySelector('.nv-node-name').textContent, /^HB-FIN-02 \(down\)$/);
    assert.match(block.textContent, /No route/);
    assert.ok(document.querySelector('[data-action]') === null, 'nothing to click');
    assert.doesNotMatch(document.querySelector('.network-view').textContent, /Nothing answers on this network/);
    assert.deepEqual(view().getTestState().networks.map(b => [b.id, b.route]), [['office_lan', 'down']]);
});

test('with the own network up, its own block is not drawn twice', async () => {
    withBlocks([]);
    links.open('jack_comms_port');
    await settle();
    // UX access R2: the own rows sit in one own block with the network's heading, never a second
    assert.equal(document.querySelectorAll('.nv-net').length, 1, 'the own up block is drawn once');
    assert.deepEqual([...document.querySelectorAll('.nv-net-title')].map(el => el.textContent), [OWN_HEADING]);
});

test('Sign in hands over to the remote sign-in screen: network_host_opened, no network_view_closed', async () => {
    setup();
    links.open('jack_comms_port');
    await settle();
    row('data-host-id', 'door_box').querySelector('[data-action]').click();
    await settle();
    assert.deepEqual(signIns, [['door_box', 'jack_comms_port']]);
    assert.deepEqual(named('network_host_opened'), [{ footholdId: 'jack_comms_port', hostId: 'door_box', kind: 'pc' }]);
    assert.equal(named('network_host_opened:door_box').length, 1);
    assert.equal(view()._sceneType, 'password', 'the sign-in screen replaced the view at once');
    await settle();
    assert.equal(named('network_view_closed').length, 0, 'a handover never closes the trip');
    assert.ok(links.trip, 'the trip goes on');
});

test('Open on a held session opens its desktop through the foothold', async () => {
    setup();
    links.open('jack_comms_port');
    await settle();
    const opener = view();
    row('data-host-id', 'lena_pc').querySelector('[data-action]').click();
    assert.deepEqual(desktops, [['lena_pc', 'jack_comms_port']]);
    assert.equal(opener.exitReason, 'handover');
    assert.equal(view()._sceneType, 'container', 'the desktop replaced the view at once');
});

test('a row whose screen does not start leaves the view open, and its Close then ends the trip (review R1 minor 1)', async () => {
    setup();
    window.openRemoteDesktop = (pcId, footholdId) => { desktops.push([pcId, footholdId]); };
    links.open('jack_comms_port');
    await settle();
    row('data-host-id', 'lena_pc').querySelector('[data-action]').click();
    assert.equal(view()._sceneType, 'network-view');
    assert.equal(view().exitReason, 'close');
    document.querySelector('#minigame-close').click();   // the X: no Cancel beside it (slice 7 R1)
    await settle();
    assert.deepEqual(named('network_view_closed'), [{ footholdId: 'jack_comms_port', reason: 'closed' }]);
});

test('an open share opens in the container minigame directly, carrying sourceResourceId', async () => {
    setup();
    links.open('jack_comms_port');
    await settle();
    row('data-resource-id', 'scanned_inbox').querySelector('[data-action]').click();
    await settle();
    const [type, params] = started.at(-1);
    assert.equal(type, 'container');
    assert.equal(params.containerItem.sourceResourceId, 'scanned_inbox');
    assert.equal(params.containerItem.scenarioData.type, 'network_share');
    assert.equal(params.containerItem.scenarioData.networkShare.footholdId, 'jack_comms_port');
    assert.equal(params.containerItem.scenarioData.name, 'Scanned-Inbox (\\\\HB-FS01\\Scanned-Inbox)');
    assert.equal(named('network_view_closed').length, 0);
    assert.deepEqual(shareLockable({ id: 'x', name: 'X' }, 'f').scenarioData.locked, false);
});

test('Look shows a resource\'s observations in the view and keeps it open', async () => {
    setup();
    links.open('jack_comms_port');
    await settle();
    row('data-resource-id', 'print_queue').querySelector('[data-action]').click();
    assert.equal(document.querySelector('.network-view-notice').textContent, 'Three payslips wait.');
    assert.equal(view()._sceneType, 'network-view');
});

// The server marks a share with no contents (missing or []) `listed`: it is looked at,
// never opened.
test('a share with no contents offers Look, shows its observations and opens nothing', async () => {
    const records = { id: 'records', kind: 'file_share', name: 'Client-Records', host: 'LW-FS01', open: true,
        listed: true, observations: 'Top folders: one per client.' };
    setup({ hosts: [...HOSTS, records] });
    links.open('jack_comms_port');
    await settle();
    const control = row('data-resource-id', 'records').querySelector('[data-action]');
    assert.equal(control.dataset.action, 'observe');
    assert.match(control.textContent, /Look/);
    assert.equal(view().getTestState().rows.find(r => r.id === 'records').action, 'observe');
    const before = started.length;
    control.click();
    await settle();
    assert.equal(document.querySelector('.network-view-notice').textContent, 'Top folders: one per client.');
    assert.equal(started.length, before, 'no container is started');
    assert.equal(view()._sceneType, 'network-view');
});

test('resourceAction: a share opens or is locked unless the server marks it listed; other kinds are looked at', () => {
    assert.equal(resourceAction({ kind: 'file_share', open: true }), 'open');
    assert.equal(resourceAction({ kind: 'file_share', open: false }), 'locked');
    assert.equal(resourceAction({ kind: 'file_share', open: false, listed: true }), 'observe');
    assert.equal(resourceAction({ kind: 'file_share', open: true, listed: true }), 'observe', 'listed with no observations');
    assert.equal(resourceAction({ kind: 'file_share', open: true, observations: 'x' }), 'open',
        'observations alone never turn a share into a Look row');
    assert.equal(resourceAction({ kind: 'printer', open: true }), 'observe');
});

test('the view\'s own Close ends the trip: network_view_closed once, reason closed', async () => {
    setup();
    let returned = null;
    links.open('jack_comms_port', { returnTo: (r) => { returned = r; } });
    await settle();
    document.querySelector('#minigame-close').click();   // the X: no Cancel beside it (slice 7 R1)
    await settle();
    assert.deepEqual(named('network_view_closed'), [{ footholdId: 'jack_comms_port', reason: 'closed' }]);
    assert.deepEqual(returned, { reason: 'closed' });
    assert.equal(links.trip, null);
});

test('a return from a desktop refetches the view', async () => {
    setup();
    links.open('jack_comms_port');
    await settle();
    row('data-host-id', 'lena_pc').querySelector('[data-action]').click();
    window.MinigameFramework.startMinigame('container', null, {});
    // The remote desktop closes by its Close: the table resumes the view
    window.MinigameFramework.endMinigame(false, null);
    links.landed('desktop', 'close', { pcId: 'lena_pc' });
    await settle();
    assert.equal(view()._sceneType, 'network-view');
    assert.deepEqual(requests, [['network', 'jack_comms_port'], ['network', 'jack_comms_port']]);
    assert.equal(named('network_viewed').length, 2);
});

test('a refetch that finds the foothold gone goes back to the world with foothold_gone', async () => {
    setup({ gone: true });
    links.open('jack_comms_port');
    await settle();
    assert.deepEqual(named('network_view_closed'), [{ footholdId: 'jack_comms_port', reason: 'foothold_gone' }]);
    assert.equal(window.MinigameFramework.currentMinigame, null);
    assert.equal(links.get('jack_comms_port'), null);
});

// Review R2 m3: a view fetched before the latest globals reached the server says so, and
// fetches once more when the late sync lands, if it is still open
test('a stale view shows the "may be out of date" line and refetches once when the sync lands', async () => {
    setup();
    let land;
    let syncs = 0;
    // A slow link: every sync takes longer than the limit
    window.stateSync = { sync: () => { syncs++; return new Promise(r => { land = r; }); } };
    links.viewSyncWaitMs = 10;
    links.open('jack_comms_port');
    await new Promise(r => setTimeout(r, 30));
    await settle();
    assert.equal(requests.filter(r => r[0] === 'network').length, 1);
    assert.ok(document.querySelector('.network-view-stale'), 'the line shows');
    assert.equal(document.querySelector('.network-view-stale').textContent, STALE_TEXT);

    land(true);
    await view().refetched;
    await settle();
    assert.equal(requests.filter(r => r[0] === 'network').length, 2, 'fetched once more');
    assert.ok(document.querySelector('.network-view-stale') === null, 'the fresh view drops the line');
    assert.equal(syncs, 1, 'the refetch sends no second sync: the globals have landed');
    document.querySelector('#minigame-close')?.click();
    delete links.viewSyncWaitMs;
    delete window.stateSync;
});

test('a stale view closed before the sync lands does not refetch', async () => {
    setup();
    let land;
    window.stateSync = { sync: () => new Promise(r => { land = r; }) };
    links.viewSyncWaitMs = 10;
    links.open('jack_comms_port');
    await new Promise(r => setTimeout(r, 30));
    await settle();
    const m = view();
    document.querySelector('#minigame-close').click();   // the X: no Cancel beside it (slice 7 R1)
    await settle();
    land(true);
    await m.refetched;
    await settle();
    assert.equal(requests.filter(r => r[0] === 'network').length, 1, 'no fetch for a closed view');
    delete links.viewSyncWaitMs;
    delete window.stateSync;
});

test('a resume message shows in the header', async () => {
    setup();
    links.open('jack_comms_port');
    await settle();
    row('data-host-id', 'lena_pc').querySelector('[data-action]').click();
    window.MinigameFramework.startMinigame('container', null, {});
    window.MinigameFramework.endMinigame(false, null);
    links.landed('desktop', 'no_session', { pcId: 'lena_pc', host: 'HB-FIN-02' });
    await settle();
    assert.equal(document.querySelector('.network-view-message').textContent, 'Your session on HB-FIN-02 has ended.');
});

test('displayOrder: computers, shares, printers, other; each by name with numbers as numbers', () => {
    const rows = [
        { id: 'p', kind: 'printer', name: 'Queue' }, { id: 'x', kind: 'camera', name: 'Cam' },
        { id: 'b', kind: 'file_share', name: 'beta' }, { id: 'h10', kind: 'pc', host: 'HB-PC-10' },
        { id: 'a', kind: 'file_share', name: 'Alpha' }, { id: 'h2', kind: 'pc', host: 'HB-PC-2' }
    ];
    assert.deepEqual(displayOrder(rows).map(r => r.id), ['h2', 'h10', 'a', 'b', 'p', 'x']);
    assert.deepEqual(rows.map(r => r.id)[0], 'p', 'the input is not reordered');
    assert.deepEqual(displayOrder(null), []);
});



// ---- UX feedback round slice 1: down language, borders, headers, the joined Wi-Fi view ----

const cssText = readFileSync(join(here, '../../public/break_escape/css/network-view-minigame.css'), 'utf8');
// The body of the first rule whose selector list is exactly `sel`
const ruleBody = (sel) => {
    const re = new RegExp(`(^|})\\s*${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`, 'm');
    return (cssText.match(re) || [])[2] ?? null;
};

test('downState: one tag and reason per state; remote sign-in off is not down', () => {
    assert.deepEqual(downState({ id: 'net', route: 'down' }), { down: true, tag: DOWN_TAG, reason: NO_ROUTE_TEXT, kept: null });
    assert.deepEqual(downState({ id: 'pc', kind: 'pc', heldAs: 'Ian Shaw' }, { inDownBlock: true }),
        { down: true, tag: '(down)', reason: 'No route', kept: 'Ian Shaw' });
    assert.deepEqual(downState({ id: 'pc', kind: 'pc', responding: false, heldAs: 'Lena Fox' }),
        { down: true, tag: POWERED_DOWN_TAG, reason: null, kept: 'Lena Fox' });
    assert.equal(POWERED_DOWN_TAG, '(powered down)');
    assert.deepEqual(downState({ id: 'pc', kind: 'pc', remoteSignIn: false }), { down: false, tag: null, reason: REMOTE_OFF_TEXT, kept: null });
    assert.equal(REMOTE_OFF_TEXT, 'Remote sign-in off');
    assert.deepEqual(downState({ id: 'implant_x', via: 'implant', responding: false, sourceHost: 'HB-X' }),
        { down: true, tag: '(down)', reason: linkOffText('HB-X'), kept: null });
    assert.equal(downState({ id: 'pc', kind: 'pc', remoteSignIn: true }).down, false);
    assert.equal(downState({ id: 'jack_x', via: 'jack' }).down, false);
    assert.equal(downState({ id: 'net', route: 'up', via: null }).down, false);
});

test('a powered-down row is tagged and greyed; a remote sign-in off row is readable, with no tag', async () => {
    const hosts = HOSTS.map(h => (h.id === 'lena_pc'
        ? { id: 'lena_pc', kind: 'pc', name: "Lena's PC", host: 'HB-FIN-02', sprite: 'pc_desktop', headless: false, responding: false, heldAs: 'Lena Fox' }
        : h));
    setup({ hosts });
    links.open('jack_comms_port');
    await settle();
    const lena = row('data-host-id', 'lena_pc');
    assert.ok(lena.classList.contains('network-row-down'));
    assert.equal(lena.querySelector('.network-row-tag').textContent, '(powered down)');
    assert.ok(lena.querySelector('.network-row-off') === null, 'no "Powered down" beside the tag (R1 n1)');
    assert.equal(lena.querySelector('.network-row-kept').textContent, 'Session kept: Lena Fox');
    const kiosk = row('data-host-id', 'kiosk_pc');
    assert.ok(!kiosk.classList.contains('network-row-down'), 'remote sign-in off stays readable');
    assert.ok(kiosk.querySelector('.network-row-tag') === null);
    assert.equal(kiosk.querySelector('.network-row-off').textContent, 'Remote sign-in off');
});

test('a down block row names the session kept there', async () => {
    withBlocks([{ id: 'server_net', name: 'Server network', via: { hostId: 'lena_pc', host: 'HB-FIN-02' }, route: 'down',
        hosts: [{ ...SERVER_ROW, heldAs: 'Ian Shaw' }] }]);
    links.open('jack_comms_port');
    await settle();
    assert.equal(document.querySelector('.nv-net-down .network-row-kept').textContent, 'Session kept: Ian Shaw');
});

test('a link whose PC is off carries "(down)" on its title', async () => {
    setup({ hosts: [] });
    answer.footholds[0].responding = false;
    answer.footholds[0].sourceHost = 'HB-DESK-01';
    links.open('jack_comms_port');
    await settle();
    assert.match(document.querySelector('.console-title').textContent, /Drop box: comms room \(down\)/);
});

test('no reason or tag is in italics: no markup and no italic style', async () => {
    withBlocks([{ id: 'server_net', name: 'Server network', via: null, route: 'down', hosts: [{ ...SERVER_ROW }] }]);
    links.open('jack_comms_port');
    await settle();
    assert.ok(document.querySelector('.network-view i, .network-view em') === null);
    assert.doesNotMatch(cssText, /font-style:\s*italic|oblique/);
    assert.match(ruleBody('.network-view *') || '', /font-style:\s*normal/);
});

test('rows have no border, and the outer frame border is 2px', () => {
    const rowRule = ruleBody('.network-row');
    assert.ok(rowRule, 'the row rule exists');
    assert.doesNotMatch(rowRule, /border/, 'a row has no border');
    assert.match(rowRule, /background:/, 'a row has its own fill');
    assert.doesNotMatch(ruleBody('.network-row-down') || '', /border/);
    // the outer frame is the shared console window's 9-slice (X8): the sheet draws none
    assert.equal(ruleBody('.network-view-frame'), null, 'no frame of its own');
    assert.match(ruleBody('.network-view-rows') || '', /gap:\s*4px/);
    assert.match(ruleBody('.network-block') || '', /border:\s*2px solid/, 'the block keeps its 2px frame');
    assert.doesNotMatch(cssText.replace(/\/\*[\s\S]*?\*\//g, ''), /border[^;]*\b[134]px/, 'no border that is not 2px');
});

test('viewSubtitle adds what the title lacks, for every foothold kind', () => {
    const net = { id: 'office_lan', name: 'Harbour office LAN' };
    const kinds = [
        [{ via: 'jack', name: 'Drop box: Comms room', network: net, source: { name: 'Spare wall port', room: 'Comms room' } },
            'On Harbour office LAN, at Spare wall port'],
        [{ via: 'implant', name: 'Keystroke injector: Desks', network: net, source: { name: "Sam's PC", room: 'Desks' } },
            "On Harbour office LAN, at Sam's PC"],
        [{ via: 'implant', name: 'USB stick: Store', network: net, source: { name: 'Door controller', room: 'Store' } },
            'On Harbour office LAN, at Door controller'],
        [{ via: 'wifi', name: 'Wi-Fi: Guest Wi-Fi', network: { id: 'guest_wifi', name: 'Guest Wi-Fi' }, source: { name: 'Guest access point', room: 'Lobby' } },
            'Access point: Guest access point, Lobby']
    ];
    for (const [v, want] of kinds) {
        const sub = viewSubtitle(v);
        assert.equal(sub, want);
        assert.notEqual(sub, v.name, `${v.via}: the subtitle never repeats the title`);
    }
    assert.equal(viewSubtitle({ via: 'jack', name: 'On X', network: { name: 'X' } }), '', 'one equal to the title is dropped');
});

// Code review R3 m1: a name the server suffixed with its source says where already
test('title and subtitle never both name the source', () => {
    const net = { id: 'office_lan', name: 'Harbour office LAN' };
    const cases = [
        [{ via: 'jack', name: 'Drop box: Comms room, Spare wall port', network: net, source: { name: 'Spare wall port', room: 'Comms room' } },
            'On Harbour office LAN'],
        [{ via: 'implant', name: "Keystroke injector: Desks, Sam's PC", network: net, source: { name: "Sam's PC", room: 'Desks' } },
            'On Harbour office LAN'],
        [{ via: 'jack', name: 'Drop box: Workshop, Bench switch 2', network: net, source: { name: 'Bench switch', room: 'Workshop' } },
            'On Harbour office LAN'],
        [{ via: 'jack', name: 'Drop box: Comms room', network: net, source: { name: 'Spare wall port', room: 'Comms room' } },
            'On Harbour office LAN, at Spare wall port'],
        [{ via: 'jack', name: 'Drop box: Workshop, Bench switch extra', network: net, source: { name: 'Bench switch', room: 'Workshop' } },
            'On Harbour office LAN, at Bench switch']
    ];
    for (const [v, want] of cases) {
        const sub = viewSubtitle(v);
        assert.equal(sub, want, v.name);
        const inTitle = v.name.includes(`, ${v.source.name}`);
        const inSub = sub.includes(v.source.name);
        assert.ok(!(inTitle && inSub) || v.name.endsWith(' extra'), `${v.name}: the source is named once`);
    }
});

test('the shared bar shows the subtitle under the title', async () => {
    setup();
    answer.footholds[0].source = { name: 'Spare wall port', room: 'Comms room' };
    links.open('jack_comms_port');
    await settle();
    assert.equal(document.querySelector('.console-subtitle').textContent, 'On Harbour office LAN, at Spare wall port');
    assert.equal(view().getTestState().subtitle, 'On Harbour office LAN, at Spare wall port');
    assert.ok(document.querySelector('.network-view-status') === null, 'a jack link has no joined line');
});

test('a joined Wi-Fi view: icon by the title, "Joined. You can reach <n> devices from here." and not the stale line', async () => {
    const wifi = { id: 'wifi_guest_wifi', via: 'wifi', name: 'Wi-Fi: Guest Wi-Fi', itemId: 'netlink_wifi_guest_wifi',
        sourceId: 'guest_ap', network: { id: 'guest_wifi', name: 'Guest Wi-Fi' } };
    setup();
    links.load([wifi], ['guest_ap']);
    window.inventory.items = [{ scenarioData: { id: 'netlink_wifi_guest_wifi', type: 'network_link',
        observations: 'Your Wi-Fi link to Guest Wi-Fi. Open it to see what it reaches.' } }];
    answer = { footholds: [{ ...wifi, source: { name: 'Guest access point', room: 'Lobby' },
        hosts: [{ id: 'guest_notice', kind: 'file_share', name: 'Guest-Notice', host: 'HB-GUEST-01', open: true }] }] };
    links.open('wifi_guest_wifi');
    await settle();
    assert.ok(document.querySelector('.network-view-status .network-view-title-icon'), 'the Wi-Fi icon is by the status line');
    assert.equal(document.querySelector('.network-view-status').textContent, 'Joined. You can reach 1 device from here.');
    assert.ok(document.querySelector('.network-view-observations') === null, 'the observations line is replaced');
    assert.doesNotMatch(document.querySelector('.network-view').textContent, /Open it to see what it reaches/);
    assert.equal(document.querySelector('.console-subtitle').textContent, 'Access point: Guest access point, Lobby');
    assert.ok(document.querySelector('.nv-map [data-kind="file_share"] .nv-pic-share'), 'the same map as the jack view');
    // The title names the network, so the own block does not again (R1 n2)
    assert.equal(document.querySelector('.nv-net:first-child .network-block-title').textContent, OWN_HEADING);
    assert.equal(OWN_HEADING, 'Reachable');
    // The load state and the status line are two fields (R1 m3)
    assert.equal(view().getTestState().status, 'ready');
    assert.equal(view().getTestState().statusLine, 'Joined. You can reach 1 device from here.');
    assert.equal(joinedStatus(3), 'Joined. You can reach 3 devices from here.');
});


// ---- Code review R1 fixes ----

const headerLines = () => [...document.querySelectorAll('.console-title, .console-subtitle:not([hidden]), .network-view-header-body > *')].map(el => el.textContent.trim()).filter(Boolean);

test('no header line repeats another, for the jack and both implant views (R1 m1)', async () => {
    for (const [via, name, sourceName] of [['jack', 'Drop box: comms room', 'Spare wall port'],
        ['implant', 'Keystroke injector: Desks', "Sam's PC"], ['implant', 'USB stick: Store', 'Door controller']]) {
        setup();
        Object.assign(answer.footholds[0], { via, name, source: { name: sourceName, room: 'Desks' } });
        window.inventory.items[0].scenarioData.observations = `Your implant on HB-DESK-01. Open it to see what it reaches.`;
        links.open('jack_comms_port');
        await settle();
        const lines = headerLines();
        assert.equal(lines[0], name);
        assert.equal(new Set(lines).size, lines.length, `${name}: ${lines.join(' | ')}`);
        for (const a of lines) for (const b of lines) if (a !== b) assert.ok(!b.includes(a), `${name}: "${a}" is inside "${b}"`);
        // Nor does the heading under the header (code review R2 m1): it never names the network again
        const heading = document.querySelector('.network-block-title').textContent.trim();
        assert.equal(heading, OWN_HEADING);
        for (const line of lines) {
            assert.ok(!line.includes(heading) && !heading.includes(line), `${name}: heading "${heading}" repeats "${line}"`);
        }
        assert.ok(!heading.includes(officeNet.name), `${name}: the heading does not name the network`);
        assert.ok(document.querySelector('.network-view-observations') === null);
        assert.equal(view().getTestState().status, 'ready', 'the load state, not the status line (R1 m3)');
        assert.equal(view().getTestState().statusLine, '');
    }
});

test('the view closes with the X or Esc only: no Close button, the X in the shared bar (R1 m4)', async () => {
    setup();
    links.open('jack_comms_port');
    await settle();
    assert.ok(document.querySelector('#minigame-cancel') === null, 'no framework Close button');
    // The shared shell may keep an empty controls row (slice 7); it must hold no button
    assert.equal(document.querySelectorAll('.minigame-controls button').length, 0, 'no button in the controls row');
    const win = document.querySelector('.console-window');
    assert.ok(win, 'the shared console window exists');
    const x = document.querySelector('#minigame-close');
    // The X is in the shared title bar, outside the scroll area (X8)
    const bar = document.querySelector('.console-titlebar');
    assert.equal(x.parentNode, bar, 'the X is in the shared title bar');
    assert.equal(bar.parentNode, win);
    const list = view().gameContainer;
    assert.equal(list.parentNode, win);
    assert.ok(!list.contains(bar) && !list.contains(x), 'neither the bar nor the X is in the scroll area');
    const header = document.querySelector('.network-view-header');
    assert.deepEqual([...win.children].map(el => el.className.split(' ')[0]).filter(c => c !== 'minigame-header' && c !== 'minigame-message-container'),
        ['console-titlebar', 'network-view-header', list.className.split(' ')[0], 'network-view-more', 'nv-sr-only', 'nv-details'],
        'bar, status strip, map, More below, commands bar');
    assert.ok(list.classList.contains('pixel-scroll'), 'the list scrolls with the pixel-art scrollbar');
    assert.ok(document.querySelector('.console-title').textContent.trim(), 'the title is in the shared bar');
    assert.ok(win.contains(document.querySelector('.network-view')), 'the window wraps the list');
    assert.doesNotMatch(ruleBody('.network-view-header') || '', /sticky|margin:\s*-/, 'no sticky header, no negative margin');
    assert.equal(ruleBody('.network-view-minigame .network-view-frame .minigame-close-button'), null, 'the sheet places no X');
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
    await settle();
    assert.deepEqual(named('network_view_closed'), [{ footholdId: 'jack_comms_port', reason: 'closed' }], 'Esc still closes');
});

test('"More below" shows while the list overflows the frame and hides at the end (R1 m2)', async () => {
    setup();
    links.open('jack_comms_port');
    await settle();
    const m = view();
    const game = m.gameContainer;
    const more = document.querySelector('.console-window > .network-view-more');
    assert.ok(more, 'the cue is in the frame, outside the scrolling list');
    assert.equal(more.textContent.trim(), MORE_BELOW_TEXT);
    assert.ok(more.querySelector('.network-view-more-arrow'), 'with the stepped arrow');
    assert.equal(more.hidden, true, 'hidden when the list fits (jsdom lays out nothing)');
    let top = 0;
    Object.defineProperty(game, 'scrollHeight', { configurable: true, get: () => 900 });
    Object.defineProperty(game, 'clientHeight', { configurable: true, get: () => 400 });
    Object.defineProperty(game, 'scrollTop', { configurable: true, get: () => top, set: (v) => { top = v; } });
    game.dispatchEvent(new window.Event('scroll'));
    assert.equal(more.hidden, false, 'shown while more rows are below');
    assert.equal(m.getTestState().moreBelow, true);
    top = 250;
    game.dispatchEvent(new window.Event('scroll'));
    assert.equal(more.hidden, false, 'still shown part way down');
    top = 500;
    game.dispatchEvent(new window.Event('scroll'));
    assert.equal(more.hidden, true, 'hidden at the end');
    assert.equal(m.getTestState().moreBelow, false);
    // A re-render (a refetch) looks again
    top = 0;
    m.render();
    assert.equal(more.hidden, false);
});

test('rows lay out in two columns when there is room; headings and locked shares span (R1 m2)', async () => {
    assert.match(ruleBody('.network-view-rows') || '', /grid-template-columns:\s*repeat\(auto-fill, minmax\((?:\d+px|min\(\d+px, 100%\)), 1fr\)\)/);
    setup();
    links.open('jack_comms_port');
    await settle();
    assert.ok(row('data-resource-id', 'ledger_archive').classList.contains('network-row-wide'), 'a locked share and its note span');
    assert.ok(!row('data-resource-id', 'scanned_inbox').classList.contains('network-row-wide'));
    // A PC row's host label stays on one line too, and the button shrinks instead (code review R2 m3)
    const hostSpan = row('data-host-id', 'lena_pc').querySelector('.network-row-title > span');
    assert.ok(hostSpan, 'the host title holds a span');
    assert.equal(hostSpan.className, 'network-row-hostname');
    assert.equal(hostSpan.textContent, 'HB-FIN-02');
    assert.match(ruleBody('.network-row-hostname') || '', /white-space:\s*nowrap/);
    assert.match(ruleBody('.network-row-host .network-row-label') || '', /min-width:\s*min-content/);
    // A locked share's label keeps the resource rule's min-content floor; a wide-row min-width: 0
    // overrode it after a merge and squeezed the label to a letter per line at 375-480px (consoles R5 M1)
    assert.match(ruleBody('.network-row-resource .network-row-label') || '', /min-width:\s*min-content/);
    assert.equal(ruleBody('.network-row-wide > .network-row-label'), null, 'no wide-row rule overrides the label floor');
    assert.match(ruleBody('.network-row-control') || '', /flex:\s*0 1 auto/);
    // The open button breaks before the bracket, never inside the name (code review R3 n1)
    const open = row('data-host-id', 'lena_pc').querySelector('[data-action="open"]');
    assert.equal(open.textContent, 'Open (Lena Fox)');
    assert.equal(open.querySelector('.network-row-who').textContent, '(Lena Fox)');
    assert.match(ruleBody('.network-row-who') || '', /white-space:\s*nowrap/);
});

// Code review R3 m2: in a narrow column a down row keeps "Session kept: Ian Shaw" whole and
// its host and "(down)" on one line
test('a down row keeps the kept name and the host with its tag on one line', async () => {
    assert.match(ruleBody('.network-row-kept') || '', /white-space:\s*nowrap/);
    assert.match(ruleBody('.network-row-title') || '', /white-space:\s*nowrap/);
    // When the two do not fit side by side, the control drops under the label, never over it
    assert.match(ruleBody('.network-row-down') || '', /flex-wrap:\s*wrap/);
    assert.match(ruleBody('.network-row-down .network-row-control') || '', /margin-left:\s*auto/);
    withBlocks([{ id: 'server_net', name: 'Server network', via: { hostId: 'lena_pc', host: 'HB-FIN-02' }, route: 'down',
        hosts: [{ ...SERVER_ROW, heldAs: 'Ian Shaw' }] }]);
    links.open('jack_comms_port');
    await settle();
    const kept = document.querySelector('.nv-net-down .network-row-kept');
    assert.equal(kept.textContent, 'Session kept: Ian Shaw', 'the whole note is one nowrap span');
    const title = kept.closest('.nv-node').querySelector('.nv-node-name');
    assert.equal(title.firstChild.textContent.trim(), 'SV-FS02', 'the host and its tag are one line of the node');
    assert.equal(title.querySelector('.network-row-tag').textContent, '(down)', 'and its tag beside it');
});

// The shared pixel-art scrollbar (code review R2 m2): square thumb, 2px border, no radius, and
// the Firefox properties behind a feature check, so Chrome keeps the ::-webkit-scrollbar art
test('the shared .pixel-scroll rule draws a pixel-art scrollbar', () => {
    const util = readFileSync(join(here, '../../public/break_escape/css/utilities.css'), 'utf8');
    const utilRule = (sel) => {
        const re = new RegExp(`(^|})\\s*${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`, 'm');
        return (util.match(re) || [])[2] ?? null;
    };
    const thumb = utilRule('.pixel-scroll::-webkit-scrollbar-thumb') || '';
    assert.match(thumb, /border:\s*2px solid/);
    assert.match(thumb, /border-radius:\s*0;/);
    assert.match(utilRule('.pixel-scroll::-webkit-scrollbar-track') || '', /border-radius:\s*0;/);
    assert.match(utilRule('.pixel-scroll::-webkit-scrollbar-button') || '', /display:\s*none/);
    const ff = util.slice(util.indexOf('@supports not selector(::-webkit-scrollbar)'));
    assert.match(ff, /\.pixel-scroll\s*\{[^}]*scrollbar-color:[^}]*scrollbar-width:|\.pixel-scroll\s*\{[^}]*scrollbar-width:[^}]*scrollbar-color:/);
    // Only the .pixel-scroll rules themselves (other shared rules later in the file may reset
    // box-shadow: none, which is not a shadow)
    const block = (util.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{}]*\.pixel-scroll[^{}]*\{[^}]*\}/g) || []).join('\n');
    assert.ok(block.length > 0, 'pixel-scroll rules found');
    assert.doesNotMatch(block, /border-radius:\s*[1-9]/, 'no radius');
    assert.doesNotMatch(block, /gradient|box-shadow:\s*(?!none)/);
    // The class resets the inherited Firefox properties, so Chrome keeps the art under a parent
    // that sets them (code review R3 n2); the guarded block after it still wins in Firefox
    const base = utilRule('.pixel-scroll') || '';
    assert.match(base, /scrollbar-color:\s*auto;/);
    assert.match(base, /scrollbar-width:\s*auto;/);
    assert.ok(util.indexOf('.pixel-scroll {') < util.indexOf('@supports not selector(::-webkit-scrollbar)'));
    // The game layout loads utilities.css
    const layout = readFileSync(join(here, '../../app/views/break_escape/games/show.html.erb'), 'utf8');
    assert.match(layout, /css\/utilities\.css/);
});

test('the joined count leaves out a powered-down host (R1 n3)', async () => {
    const wifi = { id: 'wifi_guest_wifi', via: 'wifi', name: 'Wi-Fi: Guest Wi-Fi', itemId: 'netlink_wifi_guest_wifi',
        sourceId: 'guest_ap', network: { id: 'guest_wifi', name: 'Guest Wi-Fi' } };
    setup();
    links.load([wifi], ['guest_ap']);
    answer = { footholds: [{ ...wifi, hosts: [
        { id: 'guest_notice', kind: 'file_share', name: 'Guest-Notice', host: 'HB-GUEST-01', open: true },
        { id: 'guest_pc', kind: 'pc', name: 'Guest PC', host: 'HB-GUEST-02', remoteSignIn: true, responding: false }] }] };
    links.open('wifi_guest_wifi');
    await settle();
    assert.equal(document.querySelector('.network-view-status').textContent, 'Joined. You can reach 1 device from here.');
});

// UI slice 6 review R3 nit 1: a locked host's badge and Sign in sit side by side where the row
// is wide, and stack where it is not
test('R3 n1: a locked host row marks its control so badge and button can sit side by side', async () => {
    const hosts = HOSTS.map(h => h.id === 'lena_pc' ? { ...h, session: { ...h.session, locked: true } } : h);
    setup({ hosts });
    links.open('jack_comms_port');
    await settle();
    const lena = row('data-host-id', 'lena_pc').querySelector('.network-row-control');
    assert.ok(lena.classList.contains('network-row-control-locked'));
    assert.ok(lena.querySelector('.network-row-locked') && lena.querySelector('[data-action="sign-in"]'));
    assert.ok(!row('data-host-id', 'sam_pc').querySelector('.network-row-control').classList.contains('network-row-control-locked'));
    const rule = cssText.match(/\.network-row-control-locked \{[^}]*\}/)[0];
    assert.match(rule, /flex-direction:\s*row/);
    assert.match(rule, /flex-wrap:\s*wrap/, 'it wraps (stacks) where it does not fit');
});

test('wordsHtml keeps each word whole (no break at a hyphen) and reads the same', async () => {
    const { wordsHtml } = await import(join(js, 'minigames/network-view/network-view-minigame.js'));
    const html = wordsHtml('Remote sign-in <off>');
    assert.equal(html, '<span class="network-row-word">Remote</span> <span class="network-row-word">sign-in</span> <span class="network-row-word">&lt;off&gt;</span>');
    assert.equal(wordsHtml(''), '');
});

test('hostnameClass keeps short host labels whole and lets very long ones break', async () => {
    const { hostnameClass, NOWRAP_WORD_MAX } = await import(join(js, 'minigames/network-view/network-view-minigame.js'));
    assert.equal(hostnameClass('HB-FS01'), 'network-row-hostname');
    assert.equal(hostnameClass('x'.repeat(NOWRAP_WORD_MAX)), 'network-row-hostname');
    assert.equal(hostnameClass('FINANCE-RECONCILIATION-WS-0001'), 'network-row-hostname-long');
    assert.equal(hostnameClass(undefined), 'network-row-hostname');
});

test('wordsHtml leaves a very long word out of the nowrap span, still escaped (PC polish R2 m2)', async () => {
    const { wordsHtml, NOWRAP_WORD_MAX } = await import(join(js, 'minigames/network-view/network-view-minigame.js'));
    const long = 'Quarterly-Reconciliation-Archive-<2026>';
    assert.ok(long.length > NOWRAP_WORD_MAX);
    assert.equal(wordsHtml(`Old ${long}`), '<span class="network-row-word">Old</span> Quarterly-Reconciliation-Archive-&lt;2026&gt;');
    const edge = 'x'.repeat(NOWRAP_WORD_MAX);
    assert.equal(wordsHtml(edge), `<span class="network-row-word">${edge}</span>`);
});

// ---------------------------------------------------------------- UI PC 2 (critique N05)

const realView = await imp('minigames/network-view/network-view-minigame.js');
function plantedJackSprite() {
    return { texture: { key: 'network_rack1' }, setTexture(k) { this.texture = { key: k }; },
        scenarioData: { id: 'comms_port', type: 'pc', name: 'Spare wall port', networkJack: true } };
}
function setupUnplug(unplug) {
    setup();
    window.startNetworkViewMinigame = realView.startNetworkViewMinigame;
    window.applyInventoryDelta = () => {};
    window.gameConfirm = async () => { throw new Error('no prompt at a planted jack'); };
    window.gameState = { globalVariables: {} };
    window.ApiClient.networkUnplug = unplug || (async (jackId) => {
        requests.push(['unplug', jackId]);
        return { success: true, added: [], removed: ['netlink_jack_comms_port'], endedPcIds: [] };
    });
}

test('UI PC 2 (N05): a click on the planted jack opens the view with Unplug in its header', async () => {
    setupUnplug();
    const out = await links.interactJack(plantedJackSprite());
    await settle(6);
    assert.equal(out.action, 'opened');
    assert.ok(view() instanceof NetworkViewMinigame);
    const btn = document.querySelector('.console-titlebar [data-unplug]');
    assert.ok(btn, 'Unplug sits in the header, outside the scrolling list');
    assert.equal(btn.textContent, realView.UNPLUG_TEXT);
    assert.equal(btn.disabled, false);
    assert.deepEqual(view().getTestState().unplug, { jackId: 'comms_port', selector: '[data-unplug]' });
    assert.ok(document.querySelector('[data-host-id="door_box"]'), 'the rows load as usual');
});

test('UI PC 2 (N05): Unplug takes the box out and the view closes to the world', async () => {
    setupUnplug();
    await links.interactJack(plantedJackSprite());
    await settle(6);
    document.querySelector('[data-unplug]').click();
    await settle(8);
    assert.deepEqual(requests.filter(r => r[0] === 'unplug'), [['unplug', 'comms_port']]);
    assert.equal(window.MinigameFramework.currentMinigame, null, 'the view closed');
    assert.deepEqual(events.filter(e => e[0] === 'network_view_closed').map(e => e[1].reason), ['unplugged']);
    assert.deepEqual(links.list(), []);
});

test('UI PC 2 (N05): a refused Unplug keeps the view open with the button back', async () => {
    setupUnplug(async (jackId) => { requests.push(['unplug', jackId]); throw Object.assign(new Error('no'), { status: 403 }); });
    const toasts = [];
    window.gameAlert = (msg) => { toasts.push(msg); };
    await links.interactJack(plantedJackSprite());
    await settle(6);
    const before = view();
    document.querySelector('[data-unplug]').click();
    assert.equal(document.querySelector('[data-unplug]').disabled, true, 'disabled while it runs');
    assert.equal(document.querySelector('[data-unplug]').textContent, realView.UNPLUGGING_TEXT);
    await settle(8);
    assert.equal(view(), before, 'still open');
    assert.equal(document.querySelector('[data-unplug]').disabled, false);
    assert.equal(document.querySelector('[data-unplug]').textContent, realView.UNPLUG_TEXT);
    assert.equal(links.list().length, 1, 'the box is still in');
    // Fix round 1 (m2): the reason is on the view by the button, not a toast over the header
    const note = document.querySelector('.network-view-header .network-view-unplug-notice');
    assert.equal(note.textContent, "You can't reach that port from here.");
    assert.ok(note.closest('.network-view-header'), 'in the strip under the title bar that holds the button');
    assert.deepEqual(toasts, [], 'no toast');
});

test('UI PC 2 (N05): the view opened from the inventory has no Unplug', async () => {
    setupUnplug();
    links.open('jack_comms_port');
    await settle(6);
    assert.ok(view() instanceof NetworkViewMinigame);
    assert.ok(document.querySelector('[data-unplug]') === null);
    assert.equal(view().getTestState().unplug, null);
    // Fix round 1 (nit): a line says where the box can be unplugged, naming the room and port
    const hint = document.querySelector('.network-view-hint');
    assert.ok(hint, 'a hint line');
    assert.match(hint.textContent, /^You can unplug the box at its port \(.+\)\.$/);
    assert.match(hint.textContent, new RegExp(links.get('jack_comms_port').name.split(': ').slice(1).join(': ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('UI PC 2 fix round 1 (m1, nit): the view at the jack has Unplug and no hint', async () => {
    setupUnplug();
    await links.interactJack(plantedJackSprite());
    await settle(6);
    assert.ok(document.querySelector('[data-unplug]'));
    assert.ok(document.querySelector('.network-view-hint') === null);
});

test('UI PC 2 fix round 1 (m3), P42: short landscape puts Unplug at the right of the strip, in flow', () => {
    const t = cssText;
    const m = t.match(/@media \(orientation: landscape\) and \(max-height: 460px\) \{([\s\S]*?)\n\}\n/);
    assert.ok(m, 'a short-landscape rule');
    // P42: absolute placing gave the strip no height, so the list drew over Unplug
    assert.match(m[1], /\.network-view-header-body > \.network-view-actions \{[^}]*grid-column: 2;[^}]*grid-row: 1 \/ span 2;/);
    assert.match(m[1], /\.network-view-header-body \{[^}]*display: grid;/);
    assert.doesNotMatch(m[1], /position: absolute/);
});

test('UI PC 2 (N05): Unplug shows even when the link did not answer', async () => {
    setupUnplug();
    window.ApiClient.network = async () => { throw Object.assign(new Error('down'), { status: 500 }); };
    await links.interactJack(plantedJackSprite());
    await settle(6);
    assert.ok(document.querySelector('.network-view-error'));
    assert.ok(document.querySelector('.console-titlebar [data-unplug]'));
});

test('UI PC 2 (N05): the Unplug button CSS is pixel art (no radius, no shadow)', () => {
    const body = ruleBody('.network-view .network-view-unplug,\n.network-view-header .network-view-unplug') || '';
    assert.match(body, /padding:\s*4px 12px/);
    assert.doesNotMatch(body, /border-radius|box-shadow/);
});

test('phone kind (Pentest B1): own label, icon, group and rank; unknown kinds sort after phones', () => {
    const src = readFileSync(join(js, 'minigames/network-view/network-view-minigame.js'), 'utf8');
    assert.match(src, /KIND_LABELS = \{[^}]*phone: 'Phone'/);
    assert.match(src, /phone: '\/break_escape\/assets\/objects\/phone5\.png'/);
    assert.match(src, /KIND_GROUPS = \{[^}]*phone: 'Phones'/);
    const rows = [{ id: 'x', kind: 'camera', name: 'Cam' }, { id: 'ph', kind: 'phone', name: 'LW-PH-RECEP' },
        { id: 'p', kind: 'printer', name: 'Queue' }, { id: 'h', kind: 'pc', host: 'A' }];
    assert.deepEqual(displayOrder(rows).map(r => r.id), ['h', 'p', 'ph', 'x']);
});

test('phone rows render through the real view: a Phones heading and the phone5 icon (Pentest B1)', async () => {
    const phones = [
        { id: 'lw_callmgr', kind: 'phone', name: 'Call manager', host: 'LW-CM01', observations: 'Extensions 100 to 140.' },
        { id: 'lw_ph_recep', kind: 'phone', name: 'Reception phone', host: 'LW-PH-RECEP' }
    ];
    setup({ hosts: phones });
    links.open('jack_comms_port');
    await settle();
    assert.equal(document.querySelectorAll('.nv-map [data-kind="phone"] .nv-pic-phone').length, 2);
    const r = row('data-resource-id', 'lw_callmgr') || row('data-host-id', 'lw_callmgr');
    assert.ok(r, 'the phone row is drawn');
    assert.match(r.querySelector('.network-row-icon').getAttribute('src'), /phone5\.png$/);
    assert.match(r.textContent, /LW-CM01/);
    assert.equal(document.querySelectorAll('.network-row-icon[src$="phone5.png"]').length, 2);
});

test('Open on a row whose session came from another desktop opens it with from', async () => {
    setup();
    const froms = [];
    window.openFromDesktop = (pcId, from) => { froms.push([pcId, from]); window.MinigameFramework.startMinigame('container', null, {}); };
    window.openRemoteDesktop = (pcId, footholdId) => { desktops.push([pcId, footholdId]); };
    links.open('jack_comms_port');
    await settle();
    view().act({ id: 'ops_pc', kind: 'pc', session: { route: { from: 'lena_pc' } } }, 'open');
    assert.deepEqual(froms, [['ops_pc', 'lena_pc']]);
    assert.deepEqual(desktops, [], 'not the foothold desktop');
    delete window.openFromDesktop;
});

// Plan 9.3b 5.2: an open view refetches every five seconds. The ticks are driven by hand
// (refetchMs 0 starts no timer, then `await view().refetch()`), or with mocked timers for the
// wiring itself: no sleeps, so a loaded machine cannot miss a window (review R1 t1).
const openManual = async (extra = {}) => {
    window.startNetworkViewMinigame = (footholdId, { message = null } = {}) =>
        window.MinigameFramework.startMinigame('network-view', null, { title: 'Link', footholdId, message, refetchMs: 0, ...extra });
    links.open('jack_comms_port');
    for (let i = 0; i < 8; i++) await new Promise(r => setImmediate(r));
};
const fetches = () => requests.filter(r => r[0] === 'network').length;
const flush = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise(r => setImmediate(r)); };
const withNewPc = () => ({ footholds: [{ ...foothold, hosts: [...HOSTS.map(h => ({ ...h })),
    { id: 'new_pc', kind: 'pc', name: 'New arrival', host: 'HB-NEW-01', sprite: 'pc_desktop', headless: false, remoteSignIn: true }] }] });
const closeView = () => document.querySelector('#minigame-close')?.click();

test('REFETCH_MS is five seconds, and the view defaults to it', async () => {
    const { REFETCH_MS } = await imp('minigames/network-view/network-view-minigame.js');
    assert.equal(REFETCH_MS, 5000);
    setup();
    links.open('jack_comms_port');
    await settle();
    assert.equal(view().refetchMs, 5000);
    closeView();
});

test('a refetch shows a change from the server without reopening', async () => {
    setup();
    await openManual();
    assert.equal(fetches(), 1);
    assert.equal(view()._refetchTimer, null, 'refetchMs 0 starts no timer');
    answer = withNewPc();
    await view().refetch();
    assert.equal(fetches(), 2);
    assert.ok(row('data-host-id', 'new_pc'), 'the change shows');
    closeView();
});

test('a refetch that brings a host up emits network_viewed for it once; an unchanged one emits none (R1 m2)', async () => {
    setup();
    await openManual();
    const before = named('network_viewed').length;
    await view().refetch();
    assert.equal(named('network_viewed').length, before, 'nothing new, nothing emitted');
    answer = withNewPc();
    await view().refetch();
    const fresh = named('network_viewed').slice(before);
    assert.equal(fresh.length, 1);
    assert.ok(fresh[0].hostIds.includes('new_pc'));
    await view().refetch();
    assert.equal(named('network_viewed').length, before + 1, 'seen once, not again');
    closeView();
});

test('a refetch keeps the list scroll and emits nothing when the hosts are the same', async () => {
    setup();
    await openManual();
    const before = named('network_viewed').length;
    view().gameContainer.scrollTop = 37;
    answer = { footholds: [{ ...foothold, hosts: HOSTS.map(h => h.id === 'print_queue' ? { ...h, observations: 'Four payslips wait.' } : { ...h }) }] };
    await view().refetch();
    assert.equal(named('network_viewed').length, before);
    assert.equal(view().gameContainer.scrollTop, 37);
    closeView();
});

test('an unchanged answer draws nothing again', async () => {
    setup();
    await openManual();
    let renders = 0;
    const m = view();
    const render = m.render.bind(m);
    m.render = () => { renders++; render(); };
    await m.refetch();
    assert.equal(fetches(), 2);
    assert.equal(renders, 0);
    closeView();
});

test('refetches never overlap: one on its way holds the next', async () => {
    setup();
    await openManual();
    let inFlight = 0, peak = 0, release;
    window.ApiClient.network = async (id) => {
        requests.push(['network', id]);
        inFlight++; peak = Math.max(peak, inFlight);
        await new Promise(r => { release = r; });
        inFlight--;
        return answer;
    };
    const first = view().refetch();
    await flush();
    assert.equal(await view().refetch(), null, 'the second tick is skipped');
    assert.equal(peak, 1);
    release();
    await first;
    assert.equal(fetches(), 2);
    closeView();
});

test('each refetch syncs first, and sync failure still fetches', async () => {
    setup();
    let syncs = 0;
    window.stateSync = { sync: () => { syncs++; return Promise.resolve(syncs === 2 ? false : true); } };
    await openManual();
    await view().refetch();
    await view().refetch();
    assert.equal(syncs, 3);
    assert.equal(fetches(), 3, 'a sync that reports false does not stop the fetch');
    closeView();
    delete window.stateSync;
});

test('the timer drives refetches (mocked clock), five seconds apart', async () => {
    const { mock } = await import('node:test');
    setup();
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        await openManual({ refetchMs: 5000 });
        await flush();
        assert.equal(fetches(), 1);
        mock.timers.tick(4999);
        await flush();
        assert.equal(fetches(), 1);
        mock.timers.tick(1);
        await flush();
        assert.equal(fetches(), 2);
        answer = withNewPc();
        mock.timers.tick(5000);
        await flush();
        assert.equal(fetches(), 3);
        assert.ok(row('data-host-id', 'new_pc'));
        closeView();
    } finally { mock.timers.reset(); }
});

test('after three unchanged answers the gap widens to 15 s; a change or a click brings it back to 5 s (R1 m3)', async () => {
    const { mock } = await import('node:test');
    setup();
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        await openManual({ refetchMs: 5000 });
        await flush();
        for (let i = 0; i < 3; i++) { mock.timers.tick(5000); await flush(); }
        assert.equal(fetches(), 4, 'three unchanged ticks');
        mock.timers.tick(5000); await flush();
        assert.equal(fetches(), 4, 'now the gap is wider');
        mock.timers.tick(10000); await flush();
        assert.equal(fetches(), 5, 'at 15 s');
        // A change: back to 5 s
        answer = withNewPc();
        mock.timers.tick(15000); await flush();
        assert.equal(fetches(), 6);
        mock.timers.tick(5000); await flush();
        assert.equal(fetches(), 7, 'five seconds again');
        // Idle again, then a click on Look
        for (let i = 0; i < 3; i++) { mock.timers.tick(5000); await flush(); }
        const n = fetches();
        view().act({ id: 'print_queue', kind: 'printer', observations: 'x' }, 'observe');
        mock.timers.tick(5000); await flush();
        assert.equal(fetches(), n + 1, 'a user action brought the short gap back');
        closeView();
    } finally { mock.timers.reset(); }
});

test('a hidden tab is not asked (R1 m3)', async () => {
    setup();
    await openManual();
    let hidden = true;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    try {
        assert.equal(await view().refetch(), null);
        assert.equal(fetches(), 1);
        hidden = false;
        await view().refetch();
        assert.equal(fetches(), 2);
    } finally { delete document.hidden; }
    closeView();
});

test('closing the view stops the timer', async () => {
    const { mock } = await import('node:test');
    setup();
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        await openManual({ refetchMs: 5000 });
        await flush();
        const m = view();
        closeView();
        await flush();
        assert.equal(m._refetchTimer, null);
        mock.timers.tick(60000);
        await flush();
        assert.equal(fetches(), 1, 'no fetch after close');
    } finally { mock.timers.reset(); }
});

test('an answer that lands after the view closed draws nothing, completes nothing and starts no timer (R1 t2)', async () => {
    setup();
    await openManual({ refetchMs: 600000 });
    const m = view();
    // Every request is held and let go together: on a busy machine a second one can start, and a
    // test that kept only the newest would wait for the first for ever
    const held = [];
    let open = false;
    const release = () => { open = true; held.splice(0).forEach(r => r()); };
    window.ApiClient.network = async (id) => {
        requests.push(['network', id]);
        if (!open) await new Promise(r => held.push(r));
        return { footholds: [{ ...foothold, hosts: [] }] };
    };
    const pending = m.refetch();
    for (let i = 0; i < 500 && !held.length; i++) await flush(1);
    assert.ok(held.length, 'the request is on its way before the view closes');
    let renders = 0, completes = 0;
    m.render = () => { renders++; };
    const landed = links.landed.bind(links);
    let landedCalls = 0;
    links.landed = (...a) => { landedCalls++; return landed(...a); };
    closeView();
    await flush();
    const landedAtClose = landedCalls;
    const complete = m.complete.bind(m);
    m.complete = (...a) => { completes++; return complete(...a); };
    release();
    await pending;
    await flush();
    assert.equal(renders, 0);
    assert.equal(completes, 0);
    assert.equal(landedCalls, landedAtClose, 'no second landed()');
    assert.equal(m._refetchTimer, null);
});

test('a handover through a row\'s Sign in stops the timer', async () => {
    setup();
    await openManual({ refetchMs: 5000 });
    const m = view();
    row('data-host-id', 'door_box').querySelector('[data-action="sign-in"]').click();
    await flush();
    assert.equal(m.exitReason, 'handover');
    assert.equal(m._refetchTimer, null);
    assert.equal(fetches(), 1);
});

test('a failed refetch leaves the view as it was; a dropped foothold ends it', async () => {
    setup();
    await openManual({ refetchMs: 5000 });
    window.ApiClient.network = async (id) => { requests.push(['network', id]); throw Object.assign(new Error('x'), { status: 500 }); };
    await view().refetch();
    assert.ok(row('data-host-id', 'lena_pc'), 'still drawn');
    assert.equal(view().status, 'ready');
    window.ApiClient.network = async (id) => { requests.push(['network', id]); throw Object.assign(new Error('gone'), { status: 404 }); };
    const m = view();
    await m.refetch();
    assert.equal(m.exitReason, 'foothold_gone');
    assert.equal(m._refetchTimer, null);
});

test('a Look notice survives a redraw, and goes when its row goes (R1 m1)', async () => {
    setup();
    await openManual();
    row('data-resource-id', 'print_queue').querySelector('[data-action="observe"]').click();
    assert.equal(document.querySelector('.network-view-notice').textContent, 'Three payslips wait.');
    answer = withNewPc();
    await view().refetch();
    assert.equal(document.querySelector('.network-view-notice').textContent, 'Three payslips wait.', 'still there after the redraw');
    answer = { footholds: [{ ...foothold, hosts: HOSTS.filter(h => h.id !== 'print_queue').map(h => ({ ...h })) }] };
    await view().refetch();
    assert.equal(document.querySelector('.network-view-notice').textContent, '', 'the row is gone, so is its text');
    closeView();
});

test('a redraw gives keyboard focus back to the same control (R1 m1)', async () => {
    setup();
    await openManual();
    row('data-resource-id', 'print_queue').querySelector('[data-action="observe"]').focus();
    answer = withNewPc();
    await view().refetch();
    const now = document.activeElement;
    assert.equal(now?.dataset?.action, 'observe');
    assert.equal(now.closest('[data-resource-id]').dataset.resourceId, 'print_queue');
    closeView();
});

test('a redraw waits while a press is in progress in the list, and draws on the next tick (R1 m1)', async () => {
    setup();
    await openManual();
    const m = view();
    m.gameContainer.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
    answer = withNewPc();
    await m.refetch();
    assert.equal(row('data-host-id', 'new_pc'), null, 'held');
    document.dispatchEvent(new window.Event('pointerup'));
    await flush();
    assert.ok(row('data-host-id', 'new_pc'), 'drawn once the press is over');
    closeView();
});

test('redraws add no listeners, and a click still reaches its row (R1 n2)', async () => {
    setup();
    await openManual();
    const m = view();
    const count = m._eventListeners.length;
    for (let i = 0; i < 3; i++) {
        answer = { footholds: [{ ...foothold, hosts: [...HOSTS.map(h => ({ ...h })), { id: `extra_${i}`, kind: 'pc', name: 'x', host: `HB-X-0${i}`, remoteSignIn: true }] }] };
        await m.refetch();
    }
    assert.equal(m._eventListeners.length, count);
    row('data-resource-id', 'print_queue').querySelector('[data-action="observe"]').click();
    assert.equal(m.notice, 'Three payslips wait.');
    closeView();
});


test('R2 m1: a press on Unplug holds the redraw, and an unchanged header keeps the same button', async () => {
    setupUnplug();
    await links.interactJack(plantedJackSprite());
    await settle(6);
    const m = view();
    const btn = document.querySelector('.console-titlebar [data-unplug]');
    // Unchanged answer: the header is not rewritten, so the button element stays
    await m.refetch();
    assert.ok(document.querySelector('.console-titlebar [data-unplug]') === btn, 'unchanged header keeps its button');
    // A press on Unplug (outside the list) holds a changed redraw
    btn.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
    answer = withNewPc();
    await m.refetch();
    assert.equal(row('data-host-id', 'new_pc'), null, 'held behind the Unplug press');
    assert.ok(document.querySelector('.console-titlebar [data-unplug]') === btn, 'same button under the press');
    closeView();
});

test('R2 m2: failed refetches back off like idle ones', async () => {
    const { mock } = await import('node:test');
    setup();
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        await openManual({ refetchMs: 5000 });
        await flush();
        window.ApiClient.network = async (id) => { requests.push(['network', id]); throw Object.assign(new Error('x'), { status: 500 }); };
        for (let i = 0; i < 3; i++) { mock.timers.tick(5000); await flush(); }
        assert.equal(fetches(), 4, 'three failed ticks at 5 s');
        mock.timers.tick(5000); await flush();
        assert.equal(fetches(), 4, 'the fourth waits longer');
        mock.timers.tick(10000); await flush();
        assert.equal(fetches(), 5, 'at 15 s');
        closeView();
    } finally { mock.timers.reset(); }
});

test('R2 n2: a change held behind a press draws on release, even in the idle gap', async () => {
    setup();
    await openManual();
    const m = view();
    m._unchanged = 5;
    m.gameContainer.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
    answer = withNewPc();
    await m.refetch();
    assert.equal(m._unchanged, 0, 'back to the short gap');
    assert.equal(row('data-host-id', 'new_pc'), null);
    document.dispatchEvent(new window.Event('pointerup'));
    await flush();
    assert.ok(row('data-host-id', 'new_pc'), 'drawn on release');
    closeView();
});

test('R2 n3: a press whose release never arrives stops holding after three seconds', async () => {
    const { mock } = await import('node:test');
    setup();
    mock.timers.enable({ apis: ['Date'] });
    try {
        await openManual();
        const m = view();
        m.gameContainer.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
        answer = withNewPc();
        await m.refetch();
        assert.equal(row('data-host-id', 'new_pc'), null, 'held');
        mock.timers.tick(3001);
        await m.refetch();
        assert.ok(row('data-host-id', 'new_pc'), 'the stuck flag no longer holds');
        closeView();
    } finally { mock.timers.reset(); }
});

test('R2 n4: coming back to a visible tab asks at once', async () => {
    setup();
    await openManual();
    const before = fetches();
    let hidden = true;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    try {
        document.dispatchEvent(new window.Event('visibilitychange'));
        await flush();
        assert.equal(fetches(), before, 'still hidden: nothing asked');
        hidden = false;
        answer = withNewPc();
        document.dispatchEvent(new window.Event('visibilitychange'));
        await flush();
        assert.equal(fetches(), before + 1);
        assert.ok(row('data-host-id', 'new_pc'));
    } finally { delete document.hidden; }
    closeView();
});

test('countHeldHashes counts held password hashes that are not cracked, and nothing else', async () => {
    const { countHeldHashes } = await import(join(js, 'minigames/network-view/network-view-minigame.js'));
    const before = window.keyring;
    try {
        window.keyring = { latest: [
            { kind: 'hash', status: 'ready' }, { kind: 'hash', status: 'running' }, { kind: 'hash', status: 'infeasible' },
            { kind: 'hash', status: 'cracked' }, { kind: 'password', source: 'capture' }, null
        ] };
        assert.equal(countHeldHashes(), 3);
        for (const none of [undefined, {}, { latest: 'x' }]) { window.keyring = none; assert.equal(countHeldHashes(), 0); }
    } finally { window.keyring = before; }
});
