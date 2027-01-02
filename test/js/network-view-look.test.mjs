// "Look round" in the network view: only a view with `localLook`; what the renderer is handed before and
// after a look; the request, its refusals and its result; Test and Run on a finding made there.
// The server is a fake ApiClient shaped like the contract. Panels draw the button elsewhere.
// Run with: node test/js/network-view-look.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mount, settle, imp } from './support/network-view-harness.mjs';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
let pcSource = read('systems/pc-sessions.js');
for (const [from, file] of [["'../utils/sync-before-fetch.js'", 'utils/sync-before-fetch.js'], ["'./mfa-client.js'", 'systems/mfa-client.js'], ["'./helpdesk-client.js'", 'systems/helpdesk-client.js']]) {
    pcSource = pcSource.split(from).join(`'${dataUrl(read(file))}'`);
}
const { PcSessions } = await import(dataUrl(pcSource));
const { commandFor } = await imp('minigames/network-view/terminal-grammar.js');

const PC = 'fd-desk-01';
const FID = `${PC}.this_machine.dbctl_rule`;
const ALL = ['sudo', 'cron', 'perms', 'config'];
const LOOK = [{ via: 'sudo', shape: 'sudo_rule', rule: '(root) NOPASSWD: /opt/deskbook/bin/dbctl *' }];
const FINDING = {
    id: FID, alias: 'f3', hostId: PC, service: 'this_machine', local: true,
    summary: 'Something here looks out of place. Test it to see what.', status: 'unconfirmed', kindHidden: true
};
const SESSION = { username: 'desk', displayName: 'Front Desk', via: 'password' };
const clone = (v) => JSON.parse(JSON.stringify(v));

function serverBody({ flag = true, rows = null, hints = null } = {}) {
    return {
        ...(flag ? { localLook: true } : {}),
        ...(hints ? { techniqueHints: hints } : {}),
        techniques: { local_misconfig: { itemId: 'card_local_misconfig', name: 'Local misconfiguration' } },
        footholds: [{
            id: 'fh1', via: 'network', name: 'Office LAN', itemId: 'implant', sourceId: 'port_a',
            network: { id: 'lan', name: 'Office LAN' },
            hosts: rows || [{ id: PC, kind: 'pc', host: 'FD-DESK-01', session: { ...SESSION } }]
        }]
    };
}

/** A mounted view with a real session mirror. `look` is what the session at the PC came with. */
async function open({ body = serverBody(), look = null, looked = null, params = {} } = {}) {
    const h = await mount(body, { params });
    const sessions = new PcSessions();
    window.eventDispatcher = { emit: (n, d) => h.events.push([n, d]) };
    window.ApiClient.logout = async () => ({});
    sessions.load({ [PC]: { npcId: 'desk', ...SESSION, ...(look ? { look } : {}), ...(looked ? { looked } : {}) } }, [PC]);
    window.pcSessions = sessions;
    h.refreshes = 0;
    window.keyring = { refresh: async () => { h.refreshes++; } };
    h.scene = h.view();
    h.scene.redraw();
    h.sessions = sessions;
    h.body = body;
    h.row = () => h.scene.view.hosts.find(r => r.id === PC);
    h.handed = () => ({ view: h.scene.renderer.view, offers: h.scene.renderer.offers });
    return h;
}

/** The fake POST /network/look: answers, and the next GET /network holds what it found. */
function fakeLook(h, { findings = [], keyringChanged = false, status = null, hold = false } = {}) {
    const out = { calls: [], release: null };
    window.ApiClient.networkLook = async (pc, via, opts) => {
        out.calls.push([pc, via, ...(opts ? [opts] : [])]);
        if (hold) await new Promise(r => { out.release = r; });
        if (status) throw Object.assign(new Error('no'), { status, body: { success: false, reason: status === 404 ? 'not_found' : 'x' } });
        if (findings.length) h.body.footholds[0].hosts[0].localFindings = clone(findings);
        return { success: true, looked: ALL, findings: clone(findings), ...(keyringChanged ? { keyringChanged: true } : {}) };
    };
    return out;
}

const press = (h) => h.scene.dispatch({ action: 'look-round', target: PC });
/** A PC's look state less its items (the things listed to compare). */
const bare = (st) => { const { items, ...rest } = st || {}; return rest; };
/** Test on the "This machine" item with this key, as the Panels button sends it. */
const testItem = (h, item) => h.scene.dispatch({ action: 'look-test', target: PC, ids: { item } });
/** As after a Test whose answer left the finding to be tested again: drawn, with its offers. */
function reveal(h, id = FID) {
    h.scene.lookShown.add(id);
    h.scene.view = h.scene.foldLocal(h.scene.view);
    h.scene.redraw();
}
// The last view's refetch timer would keep node running
test.after(() => window.MinigameFramework?.endMinigame?.(false, null));

test('without localLook nothing is added to the view, the offers or the requests', async () => {
    const body = serverBody({ flag: false });
    body.footholds[0].hosts[0].localFindings = [FINDING];
    const h = await open({ body, look: LOOK, looked: ALL });
    const { view, offers } = h.handed();
    assert.equal('looks' in view, false);
    assert.equal('localLook' in view, false);
    assert.equal('findings' in view.hosts[0], false);
    assert.equal(offers.some(o => o.target === FID), false);
    const look = fakeLook(h);
    assert.deepEqual(await press(h), { sent: false });
    assert.equal(look.calls.length, 0);
});

test('before a look the renderer is handed the same thing for a PC with a mistake and one without', async () => {
    const seen = async (opts) => {
        const h = await open(opts);
        return JSON.stringify([h.handed(), h.scene.sceneState().notice, h.scene.getTestState().rows]);
    };
    const clean = await seen({});
    assert.equal(await seen({ look: LOOK }), clean);
    assert.equal(await seen({ look: LOOK, looked: ['sudo', 'cron'] }), await seen({ looked: ['sudo', 'cron'] }));
    const h = await open({ look: LOOK });
    assert.deepEqual(h.handed().view.looks, { [PC]: { done: false, busy: false, entries: [], unread: [] } });
});

test('only a live PC session has a looks key: a clean one does; signed out, locked, claimed and down do not', async () => {
    const row = (id, extra) => ({ id, kind: 'pc', host: id, session: { ...SESSION }, ...extra });
    const h = await open({ body: serverBody({ rows: [
        row(PC), row('out', { session: undefined }), row('locked', { session: { ...SESSION, locked: true } }),
        row('claim', { session: { ...SESSION, via: 'claim' } }), row('off', { responding: false, localFindings: [FINDING] })
    ] }) });
    assert.deepEqual(Object.keys(h.handed().view.looks), [PC]);
    assert.equal(h.handed().view.hosts.find(r => r.id === 'off').findings, undefined);
});

test('a look sends all four, is busy while out, ignores a second press, then shows what it found', async () => {
    const h = await open({ look: LOOK });
    const look = fakeLook(h, { findings: [FINDING], hold: true });
    const first = press(h);
    await settle();
    assert.deepEqual(h.handed().view.looks[PC], { done: false, busy: true, entries: [], unread: [] });
    assert.deepEqual(await press(h), { sent: false });
    look.release();
    await first;
    assert.deepEqual(look.calls, [[PC, ALL]]);
    assert.deepEqual(bare(h.handed().view.looks[PC]), { done: true, busy: false, entries: LOOK, unread: [] });
    // Held, but not drawn and not offered until its own item is tested: the rule is listed with Test like any item
    assert.deepEqual(h.row().findings, []);
    assert.deepEqual(h.row().localFindings, [FINDING]);
    assert.deepEqual(h.handed().view.looks[PC].items.filter(i => i.line === 'sudo'), [{ line: 'sudo', key: 'sudo:0', state: 'open', rule: LOOK[0].rule }]);
    assert.deepEqual(h.sessions.localOf(PC).looked, ALL);
    assert.deepEqual(h.handed().offers.filter(o => o.action === 'confirm').map(o => o.target), []);
    assert.equal(h.calls.filter(c => c[0] === 'network').length, 1);
    assert.equal(h.refreshes, 0);
    // All four done: a further press sends nothing
    assert.deepEqual(await press(h), { sent: false });
    assert.equal(look.calls.length, 1);
});

test('a look-round button inside the row reaches the request through the Panels click handler', async () => {
    const h = await open();
    const look = fakeLook(h);
    const li = h.scene.container.querySelector(`li[data-host-id="${PC}"]`);
    let button = li.querySelector('[data-action="look-round"]');
    if (!button) { button = document.createElement('button'); button.dataset.action = 'look-round'; li.appendChild(button); }
    button.click();
    await settle(12);
    assert.deepEqual(look.calls, [[PC, ALL]]);
    assert.deepEqual(bare(h.handed().view.looks[PC]), { done: true, busy: false, entries: [], unread: [] });
});

test('keyringChanged refreshes the keyring once', async () => {
    const h = await open({ look: LOOK });
    fakeLook(h, { findings: [{ ...FINDING, status: 'confirmed', lines: ['password = x'] }], keyringChanged: true });
    await press(h);
    h.scene.redraw();
    await h.scene.refetch({ sync: false });
    assert.equal(h.refreshes, 1);
    assert.equal(h.handed().offers.some(o => o.action === 'confirm'), false);
});

test('a 404 says the player is signed out there; another failure says the general words', async () => {
    for (const [status, words] of [[404, 'You are no longer signed in there.'], [500, 'No reply came back. Nothing finished.']]) {
        const h = await open();
        fakeLook(h, { status });
        await press(h);
        assert.equal(h.scene.notice, words);
        if (status === 404) {
            // The session is over: no button and nothing to read
            assert.equal(h.handed().view.looks[PC], undefined);
            assert.equal(h.sessions.localOf(PC), null);
        } else {
            assert.equal(h.handed().view.looks[PC].busy, false);
            assert.equal(h.handed().view.looks[PC].done, false);
            assert.equal(h.sessions.localOf(PC).looked, undefined);
        }
    }
});

test('after a reload the looks and finds come back from the saved session data', async () => {
    const body = serverBody();
    body.footholds[0].hosts[0].localFindings = [FINDING];
    const h = await open({ body, look: LOOK, looked: ALL });
    assert.deepEqual(bare(h.handed().view.looks[PC]), { done: true, busy: false, entries: LOOK, unread: [] });
    // An untested find stays out of sight after a reload too; a settled one comes back drawn
    assert.deepEqual(h.row().findings, []);
    const done = serverBody();
    done.footholds[0].hosts[0].localFindings = [{ ...FINDING, status: 'confirmed' }];
    const again = await open({ body: done, look: LOOK, looked: ALL });
    assert.deepEqual(again.row().findings, [{ ...FINDING, status: 'confirmed' }]);
});

test('Test on its item sends the confirm with `pc`; then Run runs it with no foothold, and notes the session', async () => {
    const body = serverBody();
    body.footholds[0].hosts[0].localFindings = [FINDING];
    const h = await open({ body, look: LOOK, looked: ALL });
    const confirmed = { ...FINDING, status: 'confirmed', kindHidden: undefined };
    const calls = [];
    window.ApiClient.networkConfirm = async (foothold, params) => {
        calls.push(['confirm', foothold, params]);
        h.body.footholds[0].hosts[0].localFindings = [clone(confirmed)];
        return { success: true, finding: clone(confirmed) };
    };
    window.ApiClient.networkTechnique = async (foothold, params) => {
        calls.push(['technique', foothold, params]);
        return { success: true, grant: 'session', session: { npcId: 'desk_admin', username: 'root', displayName: 'Desk administrator', via: 'technique', access: 'admin', look: LOOK, looked: ALL } };
    };
    assert.equal(h.scene.currentOffers().some(o => o.ids?.findingId === FID), false);
    await testItem(h, 'sudo:0');
    const use = h.scene.currentOffers().find(o => o.action === 'use' && o.ids.findingId === FID);
    assert.ok(use);
    await h.scene.dispatch(use);
    await settle(12);
    assert.deepEqual(calls, [
        ['confirm', null, { findingId: FID, pc: PC }],
        ['technique', null, { findingId: FID, itemId: 'card_local_misconfig', pc: PC }]
    ]);
    assert.equal(h.row().findings[0].status, 'confirmed');
    assert.equal(h.sessions.get(PC).access, 'admin');
    assert.deepEqual(h.sessions.localOf(PC), { look: LOOK, looked: ALL });
});

test('a Test answer is drawn once the wait is over and survives a redraw before the refetch', async () => {
    const body = serverBody();
    body.footholds[0].hosts[0].localFindings = [FINDING];
    const h = await open({ body, look: LOOK, looked: ALL });
    window.ApiClient.networkConfirm = async () => ({ success: true, finding: { ...FINDING, status: 'confirmed' } });
    window.ApiClient.network = async () => { throw new Error('down'); };
    window.networkLinks.view = async () => ({ ok: false, reason: 'error' });
    await testItem(h, 'sudo:0');
    h.scene.redraw();
    assert.equal(h.row().findings[0].status, 'confirmed');
    assert.equal(h.row().localFindings[0].status, 'confirmed');
});

test('a hint on a local finding asks the look route, repeating only looks already done', async () => {
    const body = serverBody({ hints: 'ask' });
    body.footholds[0].hosts[0].localFindings = [FINDING];
    const h = await open({ body, looked: ['sudo'] });
    reveal(h);
    const calls = [];
    window.ApiClient.networkLook = async (pc, via, opts) => {
        calls.push([pc, via, opts]);
        return { success: true, looked: ['sudo'], findings: [{ ...FINDING, family: 'sudo_rule', fits: ['local_misconfig'], missing: false }] };
    };
    assert.deepEqual(await h.scene.hintFits(FID), { fits: ['local_misconfig'], missing: false });
    assert.deepEqual(calls, [[PC, ['sudo'], { hint: FID }]]);
    assert.equal(h.row().findings[0].family, 'sudo_rule');
});

test('the scene hands the console no local finding and no offer on one, and commandFor copes without it', async () => {
    const body = serverBody();
    body.footholds[0].network = { id: 'lan', name: 'Office LAN' };
    body.footholds[0].networks = [{ id: 'lan', name: 'Office LAN', route: 'up', swept: true, ops: true }];
    body.footholds[0].hosts[0].localFindings = [FINDING];
    const h = await open({ body, look: LOOK, looked: ALL, params: { skin: 'gui' } });
    reveal(h);
    const seen = h.scene.terminalView();
    for (const o of h.scene.currentOffers().filter(x => x.ids?.findingId === FID)) {
        assert.doesNotThrow(() => commandFor(o, seen), o.action);
    }
    // A Run in the friendly view writes the log with that view, and must not throw
    window.ApiClient.networkConfirm = async () => ({ success: true, finding: { ...FINDING, status: 'confirmed' } });
    window.ApiClient.networkTechnique = async () => ({ success: false, reason: 'wrong_family' });
    const warned = [];
    console.warn = (...a) => warned.push(a.join(' '));
    const out = await h.scene.dispatch(h.scene.currentOffers().find(o => o.action === 'use'));
    console.warn = () => {};
    assert.equal(out.sent, true);
    assert.deepEqual(warned, []);
    const log = JSON.stringify(h.scene.opsLog(false));
    assert.equal(log.includes('No reply came back'), false, log);
    assert.ok(log.includes('check'), log);
    // What the scene hands over: the console adds the PC's finds itself (local-console.js)
    const given = [];
    const proto = (await imp('minigames/network-view/network-view-terminal.js')).TerminalRenderer.prototype;
    const draw = proto.render;
    proto.render = function (view, offers, scene) { given.push({ view, offers }); return draw.call(this, view, offers, scene); };
    assert.equal(h.scene.pressSkin('cli'), true);
    await settle();
    assert.equal(h.scene.mounted, 'cli');
    // `localFindings` stays on the row: a console branch reads it there itself
    h.scene.redraw();
    h.scene.resyncTerminal();
    proto.render = draw;
    assert.ok(given.length);
    for (const g of given) {
        assert.equal(g.view.hosts.flatMap(r => r.findings || []).some(f => f.id === FID), false);
        assert.equal(g.offers.some(o => o.ids?.findingId === FID), false);
    }
    assert.equal(h.row().findings.length, 1);
    process.stdout.write(`# log ${log.slice(0, 600)}\n`);
});

// Both halves together: the Panels button and rows, this file's fake server behind them
test('both halves: press the button, lines and find appear, Run takes admin, and a reload keeps them', async () => {
    const h = await open({ look: LOOK });
    const look = fakeLook(h, { findings: [FINDING] });
    const li = () => h.scene.container.querySelector(`li[data-host-id="${PC}"]`);
    const lines = () => [...li().querySelectorAll('[data-look-line]')].map(p => p.textContent);
    assert.equal(lines().length, 0);
    li().querySelector('[data-action="look-round"]').click();
    await settle(12);
    assert.deepEqual(look.calls, [[PC, ALL]]);
    assert.equal(lines().length, 4);
    // The rule is listed under its line with Test; the find shows only once that Test is answered
    const rule = li().querySelector('[data-look-line="sudo"] + ul [data-look-item]');
    assert.equal(rule.querySelector('.network-look-text').textContent, LOOK[0].rule);
    assert.equal(li().querySelector('[data-finding="f3"]'), null);
    const calls = [];
    const confirmed = { ...FINDING, status: 'confirmed', kindHidden: undefined };
    const admin = { npcId: 'desk_admin', username: 'root', displayName: 'Desk administrator', via: 'technique', access: 'admin', look: LOOK, looked: ALL };
    window.ApiClient.networkConfirm = async (foothold, p) => {
        calls.push('confirm');
        h.body.footholds[0].hosts[0].localFindings = [clone(confirmed)];
        return { success: true, finding: clone(confirmed) };
    };
    window.ApiClient.networkTechnique = async () => {
        calls.push('technique');
        h.body.footholds[0].hosts[0].session = { username: 'root', displayName: 'Desk administrator', via: 'technique', access: 'admin' };
        return { success: true, grant: 'session', session: admin };
    };
    rule.querySelector('[data-action="look-test"]').click();
    await new Promise(r => setTimeout(r, 750));
    await settle(12);
    assert.deepEqual(calls, ['confirm']);
    assert.ok(li().querySelector('[data-finding="f3"]'));
    assert.equal(li().querySelector('[data-look-item="sudo:0"] [data-action]'), null, 'the tested item has no button left');
    await h.scene.dispatch(h.scene.currentOffers().find(o => o.action === 'use' && o.ids.findingId === FID));
    await settle(12);
    assert.deepEqual(calls, ['confirm', 'technique']);
    assert.equal(h.sessions.get(PC).username, 'root');
    assert.equal(h.sessions.get(PC).access, 'admin');
    assert.equal(h.sessions.list().length, 1);

    // Reload: a new page and view, with the session and the row as the server now holds them
    const again = await open({ body: clone(h.body), look: LOOK, looked: ALL });
    const row = again.scene.container.querySelector(`li[data-host-id="${PC}"]`);
    assert.equal(row.querySelectorAll('[data-look-line]').length, 4);
    // An administrator's session has no rule to list, as in the Console
    assert.equal(row.querySelector('[data-look-item="sudo:0"]'), null);
    assert.ok(row.querySelector('[data-finding="f3"]'));
});

test('a find from a single look is not drawn until tested; Look round is still there', async () => {
    const body = serverBody();
    body.footholds[0].hosts[0].localFindings = [FINDING];
    const h = await open({ body, look: LOOK, looked: ['sudo'] });
    const li = h.scene.container.querySelector(`li[data-host-id="${PC}"]`);
    assert.equal(li.querySelector('[data-finding="f3"]'), null);
    assert.equal(li.querySelectorAll('[data-look-line]').length, 0);
    assert.ok(li.querySelector('[data-action="look-round"]'));
});

// The two views read the same answers through the same pcSessions: a find, its offers and its use must match
test('one local find: the Friendly view and the Console agree, before use, after it and after a reload', async () => {
    const TAKEN = { npcId: 'desk_admin', username: 'root', displayName: 'Desk administrator', via: 'technique', access: 'admin' };
    const REAL = { ...FINDING, status: 'confirmed', kindHidden: false, class: 'misconfig' };
    const shown = (view, offers) => {
        const row = view.hosts.find(r => r.id === PC);
        return {
            finds: (row.findings || []).filter(f => f.local).map(f => [f.id, f.status]),
            offers: offers.filter(o => (o.ids?.findingId ?? String(o.target)).includes(FID) && (o.action === 'confirm' || o.action === 'use'))
                .map(o => `${o.action}|${o.target}`).sort(),
            who: [row.session?.username, row.session?.access ?? null]
        };
    };
    const play = async (skin) => {
        const body = serverBody();
        body.footholds[0].techniques = body.techniques;
        body.footholds[0].networks = [{ id: 'lan', name: 'Office LAN', route: 'up', swept: true, ops: true }];
        const h = await open({ body, look: LOOK, params: { skin: 'gui' } });
        window.ApiClient.networkLook = async () => {
            body.footholds[0].hosts[0].localFindings = [clone(FINDING)];
            return { success: true, looked: ALL, findings: [clone(FINDING)] };
        };
        window.ApiClient.networkConfirm = async () => {
            body.footholds[0].hosts[0].localFindings = [clone(REAL)];
            return { success: true, finding: clone(REAL) };
        };
        window.ApiClient.networkTechnique = async () => {
            body.footholds[0].hosts[0].localFindings = [{ ...REAL, status: 'used' }];
            body.footholds[0].hosts[0].session = { username: 'root', displayName: 'Desk administrator', via: 'technique', access: 'admin' };
            return { success: true, grant: 'session', session: clone(TAKEN) };
        };
        const read = () => (h.scene.mounted === 'cli'
            ? shown(h.scene.renderer.view, h.scene.renderer.offers)
            : shown(h.scene.view, h.scene.currentOffers()));
        await press(h);
        // Panels draw the find once it is tested (the Console lists it from the look itself)
        if (skin === 'gui') reveal(h);
        if (skin === 'cli') { if (h.scene.mounted !== 'cli') assert.equal(h.scene.pressSkin('cli'), true, `mounted ${h.scene.mounted} ${h.scene.status}`); await settle(); }
        const found = read();
        const offers = skin === 'cli' ? h.scene.renderer.offers : h.scene.currentOffers();
        const use = offers.find(o => o.action === 'use' && o.ids?.findingId === FID);
        assert.ok(use, `${skin}: ${JSON.stringify(found)}`);
        if (skin === 'cli') await h.scene.renderer._send(use, 'run'); else await h.scene.dispatch(use);
        for (let i = 0; i < 6; i++) await settle();
        const used = read();
        // A reload: a new page, with only what the server now sends
        const again = await open({ body, look: LOOK, looked: ALL, params: { skin } });
        again.sessions.noteTechniqueSession(PC, { ...TAKEN, look: LOOK, looked: ALL });
        again.scene.redraw();
        await settle();
        const reloaded = again.scene.mounted === 'cli'
            ? shown(again.scene.renderer.view, again.scene.renderer.offers)
            : shown(again.scene.view, again.scene.currentOffers());
        return { found, used, reloaded };
    };
    const gui = await play('gui');
    const cli = await play('cli');
    assert.deepEqual(gui.found.finds, [[FID, 'unconfirmed']]);
    assert.deepEqual(gui.used.who, ['root', 'admin']);
    assert.deepEqual(cli, gui);
});

test('a hint on a local finding sends nothing while no look has been done', async () => {
    const body = serverBody({ hints: 'ask' });
    body.footholds[0].hosts[0].localFindings = [FINDING];
    const h = await open({ body, look: LOOK });
    const look = fakeLook(h);
    assert.equal(await h.scene.hintFits(FID), null);
    assert.deepEqual(look.calls, []);
});

test('Look round is offered and works on a claimed session, whose row carries none', async () => {
    const h = await open({ body: serverBody({ rows: [{ id: PC, kind: 'pc', host: 'FD-DESK-01' }] }) });
    window.ApiClient.login = async () => ({ success: true, npcId: 'desk', username: 'desk', displayName: 'Front Desk' });
    assert.equal((await h.sessions.claim(PC)).ok, true);
    assert.equal(h.sessions.get(PC).via, 'claim');
    h.scene.redraw();
    assert.deepEqual(Object.keys(h.handed().view.looks), [PC]);
    const look = fakeLook(h, { findings: [FINDING] });
    await press(h);
    assert.deepEqual(look.calls, [[PC, ALL]]);
    assert.deepEqual(h.row().localFindings, [FINDING]);
    assert.deepEqual(h.row().findings, []);
});

// A PC with a find on it, as the open view holds it: on the list, with a Test and a Run
const withFind = async () => {
    const body = serverBody();
    body.footholds[0].hosts[0].localFindings = [clone(FINDING)];
    const h = await open({ body, look: LOOK, looked: ALL });
    reveal(h);
    h.finds = () => (h.row().findings || []).filter(f => f.local).map(f => f.id);
    h.findOffers = () => h.scene.currentOffers().filter(o => o.ids?.findingId === FID || o.target === FID).map(o => o.action);
    assert.deepEqual(h.finds(), [FID]);
    assert.ok(h.findOffers().includes('use'));
    return h;
};

test('a locked or signed-out PC row loses its local finds and their offers', async () => {
    for (const end of [(s) => { s.sessions.get(PC).locked = true; }, (s) => s.signOut(PC)]) {
        const h = await withFind();
        await end(h.sessions);
        h.scene.redraw();
        assert.deepEqual(h.finds(), []);
        assert.deepEqual(h.findOffers(), []);
        assert.equal('looks' in h.handed().view && PC in h.handed().view.looks, false);
    }
});

test('a claim found on load is over: the PC is gone and its finds are not listed', async () => {
    const h = await withFind();
    h.sessions.load({ [PC]: { npcId: 'desk', username: 'desk', via: 'claim', look: LOOK, looked: ALL } }, []);
    assert.equal(h.sessions.isGone(PC), true);
    assert.equal(h.sessions.localOf(PC), null);
    // The row may still carry a session from before the server heard of the sign-out
    h.scene.redraw();
    assert.deepEqual(h.finds(), []);
    assert.deepEqual(h.findOffers(), []);
});

test('a 404 from confirm or use on a local finding: signed out there, said, and the map asked again', async () => {
    const gone = () => { throw Object.assign(new Error('no'), { status: 404, body: { success: false, reason: 'not_found' } }); };
    for (const at of ['networkConfirm', 'networkTechnique']) {
        const h = await withFind();
        window.ApiClient.networkConfirm = async () => ({ success: true, finding: { ...FINDING, status: 'confirmed' } });
        window.ApiClient[at] = async () => gone();
        let loads = 0;
        const view = window.networkLinks.view;
        window.networkLinks.view = (...a) => { loads++; return view(...a); };
        await h.scene.dispatch(h.scene.currentOffers().find(o => o.action === 'use' && o.ids.findingId === FID));
        await settle(12);
        assert.equal(h.sessions.isGone(PC), true, at);
        assert.equal(h.scene.sceneState().notice, 'You are no longer signed in there.', at);
        assert.ok(loads > 0, at);
        assert.deepEqual(h.finds(), [], at);
    }
});

const FILE = '/etc/desk/desk.conf';
const PATHS = { linux: { settings: [FILE] }, windows: { settings: [] } };
const SETTINGS = { via: 'config', shape: 'settings', file: FILE };
const pathsBody = (over = {}) => serverBody({ rows: [{ id: PC, kind: 'pc', host: 'FD-DESK-01', system: 'linux',
    session: { ...SESSION }, lookPaths: PATHS, ...over }] });

/** A look route that keeps what has been looked at, as the server does. */
function countingLook(h, { findings = [] } = {}) {
    const out = { calls: [], looked: new Set(), release: null, hold: false };
    window.ApiClient.networkLook = async (pc, via) => {
        out.calls.push(via);
        if (out.hold) await new Promise(r => { out.release = r; });
        via.forEach(v => out.looked.add(v));
        const found = out.looked.has('config') ? findings : [];
        if (found.length) h.body.footholds[0].hosts[0].localFindings = clone(found);
        return { success: true, looked: [...out.looked], findings: clone(found) };
    };
    return out;
}
const act = (h, action) => h.scene.dispatch({ action, target: PC });

test('with a planted settings path, Look round leaves the file; Read the file posts config alone', async () => {
    const found = { ...FINDING, status: 'confirmed', lines: ['password = tulip'] };
    const h = await open({ body: pathsBody(), look: [...LOOK, SETTINGS] });
    const look = countingLook(h, { findings: [found] });
    assert.deepEqual(await act(h, 'read-settings'), { sent: false });
    await act(h, 'look-round');
    assert.deepEqual(look.calls, [['sudo', 'cron', 'perms']]);
    assert.deepEqual(bare(h.handed().view.looks[PC]), { done: true, busy: false, entries: LOOK, unread: [FILE] });
    assert.deepEqual(h.row().findings ?? [], []);
    look.hold = true;
    const out = act(h, 'read-settings');
    await settle();
    assert.equal(h.handed().view.looks[PC].reading, true);
    assert.equal(h.handed().view.looks[PC].busy, false);
    assert.deepEqual(await act(h, 'read-settings'), { sent: false });
    const shown = [];
    const real = h.scene.renderer.showRead.bind(h.scene.renderer);
    h.scene.renderer.showRead = (id) => { shown.push([id, !!h.scene.renderer.readElement(id)]); return real(id); };
    look.release();
    await out;
    assert.deepEqual(shown, [[PC, true]], 'what the file held is scrolled into view');
    assert.deepEqual(look.calls[1], ['config']);
    assert.deepEqual(bare(h.handed().view.looks[PC]), { done: true, busy: false, entries: [...LOOK, SETTINGS], unread: [] });
    assert.deepEqual(h.row().findings, [found]);
});

test('an unread settings file draws the same on a PC with a mistake and a clean one', async () => {
    const seen = async (look) => {
        const h = await open({ body: pathsBody(), look, looked: ['sudo', 'cron', 'perms'] });
        h.scene.redraw();
        return [h.scene.renderer.game.innerHTML.replace(/nv-panel-title-\d+/g, 'nv-panel-title'),
            JSON.stringify(h.handed().view.looks)];
    };
    const clean = await seen(null);
    assert.deepEqual(await seen([SETTINGS]), clean);
    assert.match(clean[0], /data-action="look-test"[^>]*>Read the file</);
});

test('with no planted settings path for the system, Look round still posts all four', async () => {
    const h = await open({ body: pathsBody({ system: 'windows' }) });
    const look = countingLook(h);
    await act(h, 'look-round');
    assert.deepEqual(look.calls, [ALL]);
    assert.deepEqual(h.handed().view.looks[PC].unread, []);
});

// ---------------------------------------------------------------------------------------------
// "This machine" items: the player finds the mistake by comparing, then testing it
// ---------------------------------------------------------------------------------------------

const ROTA = { script: '/opt/rota/sync.sh', file: '/etc/cron.d/rota' };
const NIGHT = { script: '/opt/night/pack.sh', file: '/etc/cron.d/night' };
const jobLook = (j) => ({ via: 'cron', shape: 'root_job', file: j.file, job: `*/5 * * * * root ${j.script}`, script: j.script, mode: '-rwxrwxrwx root root' });
const WIN_JOB = { script: 'C:\\Rota\\sync.cmd', file: 'unused' };
const WIN_JOB_LOOK = { via: 'cron', shape: 'root_job', file: 'unused', job: 'C:\\Rota\\sync.cmd (hourly)', script: WIN_JOB.script, mode: '-rwxrwxr-x root frontdesk' };
const WIN_SVC_LOOK = { via: 'perms', shape: 'service_perms', service: 'BookingSync (runs as LocalSystem)', path: 'C:\\Deskbook\\Sync\\sync.exe', acl: 'BUILTIN\\Users:(OI)(CI)(M)' };
const DESK_INI = 'C:\\ProgramData\\Deskbook\\deskbook.ini';
const WIN_SETTINGS = { via: 'config', shape: 'settings', file: DESK_INI };

/** The mission's planted paths (the same on every PC) and the mistakes one PC of each system may have. */
const CASES = {
    linux: {
        paths: { linux: { jobs: [ROTA, NIGHT], settings: [FILE] } },
        faults: { 'a job': [jobLook(ROTA)], 'a settings file': [SETTINGS] }
    },
    windows: {
        paths: { windows: { jobs: [WIN_JOB], services: [{ path: WIN_SVC_LOOK.path, service: WIN_SVC_LOOK.service }], settings: [DESK_INI] } },
        faults: { 'a task': [WIN_JOB_LOOK], 'a service': [WIN_SVC_LOOK], 'a settings file': [WIN_SETTINGS] }
    }
};
const itemBody = (system, paths, findings = []) => serverBody({ rows: [{ id: PC, kind: 'pc', host: 'FD-DESK-01', system,
    session: { ...SESSION }, lookPaths: paths, ...(findings.length ? { localFindings: clone(findings) } : {}) }] });
const findingN = (n, over = {}) => ({ ...FINDING, id: `${PC}.this_machine.m${n}`, alias: `f${n}`, ...over });
/** The mistakes of a look list that the server holds an untested finding for before "Read the file". */
const held = (look) => look.filter(l => l.shape !== 'settings').map((l, i) => findingN(i + 1));
const ROUND = ['sudo', 'cron', 'perms'];

async function openItems(system, look, { findings = held(look), paths = CASES[system].paths, looked = ROUND, params = {} } = {}) {
    const h = await open({ body: itemBody(system, paths, findings), look: look.length ? look : null, looked, params });
    h.li = () => h.scene.container.querySelector(`li[data-host-id="${PC}"]`);
    h.items = (line) => [...h.li().querySelectorAll(`[data-look-line="${line}"] + ul [data-look-item]`)];
    h.item = (text) => [...h.li().querySelectorAll('[data-look-item]')].find(e => e.querySelector('.network-look-text').textContent.includes(text));
    h.press = (el) => el.querySelector('[data-action="look-test"]').click();
    h.confirms = [];
    window.ApiClient.networkConfirm = async (foothold, p) => {
        h.confirms.push(p.findingId);
        const row = h.body.footholds[0].hosts[0];
        row.localFindings = row.localFindings.map(f => (f.id === p.findingId ? { ...f, status: 'confirmed', kindHidden: false } : f));
        return { success: true, finding: clone(row.localFindings.find(f => f.id === p.findingId)) };
    };
    return h;
}
/** The whole PC row as drawn, with only the items' own words (the job line, paths and rights) taken out. */
function shape(h) {
    const copy = h.li().cloneNode(true);
    copy.querySelectorAll('.network-look-text').forEach(e => { e.textContent = ''; });
    return copy.outerHTML.replace(/nv-panel-title-\d+/g, 'nv-panel-title');
}
const wait = async (ms) => { await new Promise(r => setTimeout(r, ms)); await settle(12); };

for (const [system, { faults }] of Object.entries(CASES)) {
    for (const [what, look] of Object.entries(faults)) {
        test(`${system}: before any Test, a PC with ${what} wrong draws the same row as a clean one`, async () => {
            const clean = await openItems(system, []);
            const words = (h) => [...h.li().querySelectorAll('[data-look-item] .network-look-text')].map(e => e.textContent);
            const cleanShape = shape(clean);
            const cleanWords = words(clean);
            const faulty = await openItems(system, look);
            assert.equal(shape(faulty), cleanShape);
            assert.ok(cleanWords.length >= 4, cleanWords.join(' | '));
            assert.equal(faulty.li().querySelector('[data-finding]'), null);
            // A mistake in a job or program is there to be seen in the words alone
            if (look[0].shape !== 'settings') assert.notDeepEqual(words(faulty), cleanWords);
        });
    }

    test(`${system}: the items are the same, in the same order, after a reload`, async () => {
        const look = Object.values(faults).flat();
        const words = (h) => [...h.li().querySelectorAll('[data-look-item]')].map(e => [e.dataset.lookItem, e.querySelector('.network-look-text').textContent]);
        const first = words(await openItems(system, look));
        assert.ok(first.length >= 4, JSON.stringify(first));
        assert.deepEqual(words(await openItems(system, clone(look))), first);
    });

    test(`${system}: Test on a harmless item sends nothing, waits, then says why it is fine`, async () => {
        const look = Object.values(faults)[0];
        const h = await openItems(system, look);
        const fine = { cron: 'Only admin can change this script, so an ordinary account can\'t use the job.', perms: 'Only admin can change this program.' };
        for (const line of ['cron', 'perms']) {
            const plan = h.scene.lookPlan(PC, h.row()).find(i => i.line === line && !i.planted);
            const el = () => h.li().querySelector(`[data-look-item="${plan.key}"]`);
            const before = h.calls.length;
            h.press(el());
            await settle(12);
            assert.equal(el().dataset.state, 'busy');
            assert.equal(el().querySelector('button').disabled, true);
            await wait(450);
            assert.equal(el().dataset.state, 'busy', 'still waiting before 700 ms');
            await wait(350);
            assert.equal(el().dataset.state, 'fine');
            assert.equal(el().querySelector('button'), null);
            assert.equal(el().querySelector('.network-look-fine').textContent, fine[line]);
            assert.deepEqual(h.confirms, []);
            assert.equal(h.calls.length, before);
            assert.equal(h.li().querySelector('[data-finding]'), null);
        }
    });

    test(`${system}: Test on the real item sends the confirm, and the row shows only after the same wait`, async () => {
        const look = Object.values(faults)[0];
        const h = await openItems(system, look);
        const id = findingN(1).id;
        const plan = h.scene.lookPlan(PC, h.row()).find(i => i.planted);
        assert.equal(plan.findingId, id);
        const el = () => h.li().querySelector(`[data-look-item="${plan.key}"]`);
        // The word on an item's button is the word on a finding's
        assert.equal(el().querySelector('button').textContent, 'Test');
        h.press(el());
        await wait(100);
        assert.deepEqual(h.confirms, [id]);
        assert.equal(el().dataset.state, 'busy');
        assert.equal(h.li().querySelector('[data-finding]'), null, 'answered, but not drawn yet');
        h.scene.redraw();
        assert.equal(h.li().querySelector('[data-finding]'), null, 'nor by a redraw');
        await wait(700);
        assert.ok(h.li().querySelector('[data-finding="f1"]'));
        assert.equal(el().dataset.state, 'done');
        assert.equal(el().querySelector('[data-action]'), null);
    });
}

for (const [how, answer] of [['throws', async () => { throw Object.assign(new Error('no'), { status: 500, body: {} }); }],
    ['says no', async () => ({ success: false, reason: 'x' })]]) {
    test(`a confirm that ${how} shows no row, and the item can be tested again`, async () => {
        const h = await openItems('linux', [jobLook(ROTA)]);
        const before = shape(h);
        const calls = [];
        window.ApiClient.networkConfirm = async (f, p) => { calls.push(p.findingId); return answer(); };
        const plan = h.scene.lookPlan(PC, h.row()).find(i => i.planted);
        h.press(h.li().querySelector(`[data-look-item="${plan.key}"]`));
        await wait(800);
        assert.deepEqual(calls, [findingN(1).id]);
        assert.equal(h.li().querySelector('[data-finding]'), null);
        assert.equal(h.li().querySelector(`[data-look-item="${plan.key}"]`).dataset.state, 'open');
        assert.equal(h.li().querySelector('.network-look-fine'), null);
        assert.equal(h.scene.lookShown.size, 0);
        assert.equal(h.scene.lookHeld.size, 0);
        // Nothing new in the row but what the answer itself said
        assert.equal(shape(h).includes('data-finding'), false);
        assert.equal((shape(h).match(/data-state="open"/g) || []).length, (before.match(/data-state="open"/g) || []).length);
    });
}

test('when the find list and the look list differ in number, nothing is confirmed and no item is called fine', async () => {
    const h = await openItems('linux', [jobLook(ROTA)], { findings: [] });
    const plan = h.scene.lookPlan(PC, h.row()).find(i => i.planted);
    assert.equal(plan.findingId, null);
    const el = () => h.li().querySelector(`[data-look-item="${plan.key}"]`);
    h.press(el());
    await wait(800);
    assert.deepEqual(h.confirms, []);
    assert.equal(el().dataset.state, 'open');
    assert.equal(el().querySelector('.network-look-fine'), null);
    assert.equal(h.scene.notice, 'No reply came back. Nothing finished.');
});

test('two mistakes on one PC: each item confirms its own finding, and shows only its own row', async () => {
    for (const [system, look] of [['linux', [jobLook(ROTA), jobLook(NIGHT)]], ['windows', [WIN_SVC_LOOK, WIN_JOB_LOOK]]]) {
        const h = await openItems(system, look);
        const path = (l) => l.script ?? l.path;
        const line = system === 'linux' ? ['cron', 'cron'] : ['perms', 'cron'];
        const pick = (n) => h.scene.lookPlan(PC, h.row()).find(i => i.planted && i.line === line[n] && (i.job ?? i.path).includes(path(look[n])));
        const first = pick(1);
        assert.equal(first.findingId, findingN(2).id, system);
        h.press(h.li().querySelector(`[data-look-item="${first.key}"]`));
        await wait(800);
        assert.deepEqual(h.confirms, [findingN(2).id], system);
        assert.deepEqual([...h.li().querySelectorAll('[data-finding]')].map(e => e.dataset.finding), ['f2'], system);
        h.press(h.li().querySelector(`[data-look-item="${pick(0).key}"]`));
        await wait(800);
        assert.deepEqual(h.confirms, [findingN(2).id, findingN(1).id], system);
        assert.equal(h.li().querySelectorAll('[data-finding]').length, 2, system);
    }
});

test('with one of two mistakes fixed, the other still pairs with its own finding', async () => {
    // The server's look list drops the fixed one; the finding stays in the list, marked fixed
    const fixed = findingN(1, { status: 'confirmed', fixed: true, kindHidden: false });
    const h = await openItems('linux', [jobLook(NIGHT)], { findings: [fixed, findingN(2)] });
    const plan = h.scene.lookPlan(PC, h.row()).filter(i => i.planted);
    // The job and the script it runs: both are the mistake still there
    assert.deepEqual(plan.map(i => [i.line, i.findingId]), [['cron', findingN(2).id], ['perms', findingN(2).id]]);
    assert.deepEqual([...h.li().querySelectorAll('[data-finding]')].map(e => e.dataset.finding), ['f1']);
    h.press(h.li().querySelector(`[data-look-item="${plan[0].key}"]`));
    await wait(800);
    assert.deepEqual(h.confirms, [findingN(2).id]);
});

// A PC whose two timed jobs are both wrong: the Test on each one's job line
const jobItem = (h, job) => h.items('cron').find(e => e.querySelector('.network-look-text').textContent.includes(job.script));
const rowOnServer = (h) => h.body.footholds[0].hosts[0];

test('Look round answers in another order than the page held: each item still confirms its own finding', async () => {
    // One find already here from a single look: the second job's
    const h = await openItems('linux', [jobLook(ROTA), jobLook(NIGHT)], { findings: [findingN(2)], looked: ['cron'] });
    const look = fakeLook(h, { findings: [findingN(1), findingN(2)] });
    // The refetch after the look does not get through, so the page has only the answer to order them by
    window.networkLinks.view = async () => ({ ok: false, reason: 'error' });
    await press(h);
    assert.equal(look.calls.length, 1);
    h.press(jobItem(h, ROTA));
    await wait(800);
    assert.deepEqual(h.confirms, [findingN(1).id]);
    h.press(jobItem(h, NIGHT));
    await wait(800);
    assert.deepEqual(h.confirms, [findingN(1).id, findingN(2).id]);
});

test('a mistake the story fixes untested: the other keeps its pairing, the fixed one sends nothing', async () => {
    const h = await openItems('linux', [jobLook(ROTA), jobLook(NIGHT)]);
    // The server's row marks the first fixed; the look list the session came with still holds both
    rowOnServer(h).localFindings = [findingN(1, { status: 'confirmed', fixed: true, kindHidden: false }), findingN(2)];
    await h.scene.refetch({ sync: false });
    assert.equal(h.row().localFindings[0].fixed, true);
    h.press(jobItem(h, NIGHT));
    await wait(800);
    assert.deepEqual(h.confirms, [findingN(2).id]);
    h.press(jobItem(h, ROTA));
    await wait(800);
    assert.deepEqual(h.confirms, [findingN(2).id]);
    assert.equal(h.scene.notice, 'No reply came back. Nothing finished.');
    assert.equal(jobItem(h, ROTA).querySelector('.network-look-fine'), null);
});

test('a job and its script are one finding: Test on both before the answer sends one Confirm', async () => {
    const h = await openItems('linux', [jobLook(ROTA)]);
    const answer = window.ApiClient.networkConfirm;
    let release;
    const out = new Promise(r => { release = r; });
    let calls = 0;
    window.ApiClient.networkConfirm = async (f, p) => { calls++; await out; return answer(f, p); };
    const both = h.scene.lookPlan(PC, h.row()).filter(i => i.planted);
    assert.deepEqual(both.map(i => [i.line, i.findingId]), [['cron', findingN(1).id], ['perms', findingN(1).id]]);
    const el = (i) => h.li().querySelector(`[data-look-item="${i.key}"]`);
    for (const i of both) h.press(el(i));
    await wait(100);
    assert.equal(calls, 1);
    release();
    await wait(800);
    assert.equal(calls, 1);
    assert.deepEqual(both.map(i => el(i).dataset.state), ['done', 'done']);
    assert.notEqual(h.scene.notice, 'No reply came back. Nothing finished.');
});

// ---- The administrator lists no rule ----

const ADMIN = { npcId: 'desk_admin', username: 'root', displayName: 'Desk administrator', via: 'technique', access: 'admin' };
const sudoLine = (h) => h.li().querySelector('[data-look-line="sudo"]').textContent;
const RULE_CASES = { planted: [...LOOK, jobLook(ROTA)], clean: [jobLook(ROTA)] };
const noRule = (h, name) => {
    assert.equal(h.li().querySelector('[data-look-line="sudo"] + ul'), null, name);
    assert.equal(h.li().querySelector('[data-look-item^="sudo:"]'), null, name);
    return sudoLine(h);
};
/** An administrator's session as the server gives it: on the row and on the page's session. */
async function openAdmin(look) {
    const h = await openItems('linux', look);
    rowOnServer(h).session = { ...ADMIN };
    h.sessions.noteTechniqueSession(PC, { ...ADMIN, look, looked: ROUND });
    await h.scene.refetch({ sync: false });
    h.scene.redraw();
    return h;
}

test('an administrator\'s session lists no rule, and the line reads the same with or without one', async () => {
    const lines = [];
    for (const [name, look] of Object.entries(RULE_CASES)) {
        const h = await openAdmin(look);
        assert.equal(h.row().session.access, 'admin');
        lines.push(noRule(h, name));
    }
    assert.deepEqual(lines, ['Admin rules for this account: none', 'Admin rules for this account: none']);
});

/** Run the job's find in the Friendly view or the Console; only the Friendly view's server row says admin after. */
async function stepUp(look, skin) {
    const id = findingN(look.length).id; // the job's finding
    const h = await openItems('linux', look, { params: { skin: 'gui' } });
    Object.assign(h.body.footholds[0], { techniques: h.body.techniques, networks: [{ id: 'lan', name: 'Office LAN', route: 'up', swept: true, ops: true }] });
    await h.scene.refetch({ sync: false });
    assert.equal(!!h.li().querySelector('[data-look-item="sudo:0"]'), look.some(l => l.shape === 'sudo_rule'));
    h.press(jobItem(h, ROTA));
    await wait(800);
    window.ApiClient.networkTechnique = async () => {
        if (skin === 'gui') rowOnServer(h).session = { ...ADMIN };
        return { success: true, grant: 'session', session: { ...ADMIN, look, looked: ROUND } };
    };
    if (skin === 'cli') { assert.equal(h.scene.pressSkin('cli'), true); await settle(12); }
    const use = (skin === 'cli' ? h.scene.renderer.offers : h.scene.currentOffers()).find(o => o.action === 'use' && o.ids.findingId === id);
    assert.ok(use, `${skin}: the Run is offered`);
    if (skin === 'cli') await h.scene.renderer._send(use, 'run'); else await h.scene.dispatch(use);
    await settle(12);
    if (skin === 'cli') {
        assert.equal(rowOnServer(h).session.access, undefined);
        assert.equal(h.scene.pressSkin('gui'), true);
        await settle(12);
    }
    h.scene.redraw();
    assert.equal(h.sessions.get(PC).access, 'admin');
    return h;
}

for (const [skin, where] of [['gui', 'the Friendly view'], ['cli', 'the Console, its row not yet saying so']]) {
    test(`a step up in this page from ${where} takes the rule off the list`, async () => {
        const lines = [];
        for (const [name, look] of Object.entries(RULE_CASES)) lines.push(noRule(await stepUp(look, skin), name));
        assert.deepEqual(lines, ['Admin rules for this account: none', 'Admin rules for this account: none']);
    });
}

test('after a reload an administrator still has no rule listed', async () => {
    const lines = [];
    for (const [name, look] of Object.entries(RULE_CASES)) {
        const body = clone((await openAdmin(look)).body);
        const h = await open({ body, look, looked: ROUND });
        h.sessions.noteTechniqueSession(PC, { ...ADMIN, look, looked: ROUND });
        h.li = () => h.scene.container.querySelector(`li[data-host-id="${PC}"]`);
        h.scene.redraw();
        assert.equal(h.row().session.access, 'admin');
        lines.push(noRule(h, name));
    }
    assert.deepEqual(lines, ['Admin rules for this account: none', 'Admin rules for this account: none']);
});

// ---- A reload after the story fixed a mistake nobody had tested: the server lists one fewer, and the held row does not say why ----

for (const [which, fixed, live] of [['first', NIGHT, ROTA], ['second', ROTA, NIGHT]]) {
    test(`reload with the ${which} mistake fixed and untested: Test on the other still finds it`, async () => {
        const goneId = findingN(which === 'first' ? 1 : 2).id;
        const liveId = findingN(which === 'first' ? 2 : 1).id;
        const h = await openItems('linux', [jobLook(live)], { findings: [findingN(1), findingN(2)] });
        window.ApiClient.networkConfirm = async (f, p) => {
            const id = typeof p === 'string' ? p : p?.finding_id ?? p?.findingId ?? f;
            h.confirms.push(id);
            const at = rowOnServer(h).localFindings.findIndex(x => x.id === id);
            const row = { ...rowOnServer(h).localFindings[at], status: 'confirmed', kindHidden: undefined, ...(id === goneId ? { fixed: true } : {}) };
            rowOnServer(h).localFindings[at] = row;
            return { success: true, finding: clone(row) };
        };
        assert.equal(h.li().querySelectorAll('[data-finding]').length, 0);
        h.press(jobItem(h, live));
        await wait(900);
        assert.ok(h.confirms.includes(liveId), h.confirms.join());
        assert.equal(new Set(h.confirms).size, h.confirms.length, 'each is sent once');
        // The held order says the first could be either; once a live one is found, no other is tested
        assert.deepEqual(h.confirms, which === 'first' ? [goneId, liveId] : [liveId]);
        assert.equal(jobItem(h, live).dataset.state, 'done');
        assert.notEqual(h.scene.notice, 'No reply came back. Nothing finished.');
        assert.equal(h.row().localFindings.find(f => f.id === liveId).status, 'confirmed');
        // The mended job is an ordinary one now: it is still listed, and its Test says it is fine
        const sent = h.confirms.length;
        h.press(jobItem(h, fixed));
        await wait(900);
        assert.ok(jobItem(h, fixed).querySelector('.network-look-fine'));
        assert.equal(h.confirms.length, sent);
    });
}

test('Look round brings its list into view once it is drawn; a failed look moves nothing', async () => {
    for (const fail of [false, true]) {
        const h = await openItems('linux', [jobLook(ROTA)], { looked: [] });
        const shown = [];
        const real = h.scene.renderer.showLooked.bind(h.scene.renderer);
        h.scene.renderer.showLooked = (id) => { shown.push([id, !!h.scene.renderer.lookedElement(id)]); return real(id); };
        window.ApiClient.networkLook = async () => (fail ? { success: false } : { success: true, looked: ['sudo', 'cron', 'perms', 'config'], findings: [] });
        h.li().querySelector('[data-action="look-round"]').click();
        await wait(50);
        assert.deepEqual(shown, fail ? [] : [[PC, true]]);
    }
});

test('a Test that finds something brings that vulnerability into view; a harmless one moves nothing', async () => {
    const h = await openItems('linux', [jobLook(ROTA)]);
    const shown = [];
    const real = h.scene.renderer.showFinding.bind(h.scene.renderer);
    h.scene.renderer.showFinding = (id) => { shown.push([id, !!h.li().querySelector('[data-finding]')]); return real(id); };
    h.press(jobItem(h, NIGHT));
    await wait(900);
    assert.deepEqual(shown, []);
    h.press(jobItem(h, ROTA));
    await wait(900);
    assert.deepEqual(shown, [[h.confirms[0], true]], 'once, after it is drawn');
});

test('a redraw gives focus back without moving the panel, and keeps its place once the words are in', async () => {
    const proto = window.HTMLElement.prototype;
    const realFocus = proto.focus;
    const asked = [];
    const h = await openItems('linux', [jobLook(ROTA)], { looked: [] });
    window.ApiClient.networkLook = async () => ({ success: true, looked: ['sudo', 'cron', 'perms', 'config'], findings: [] });
    proto.focus = function (opts) { if (this.dataset?.action) asked.push([this.dataset.action, opts?.preventScroll]); return realFocus.call(this, opts); };
    try {
        const btn = h.li().querySelector('[data-action="look-round"]');
        realFocus.call(btn);
        btn.click();
        await wait(50);
        h.scene.renderer.restoreFocus({ id: PC, action: 'look-test', sub: jobItem(h, NIGHT).dataset.lookItem, card: null });
        assert.ok(asked.length, 'focus was given back');
        assert.deepEqual(asked.filter(([, still]) => still !== true), []);
    } finally { proto.focus = realFocus; }
    // The place is put back after the item's words, which change the height above it
    const map = h.scene.renderer;
    let words = null;
    const box = () => map.game.querySelector('.nv-target');
    box().scrollTop = 55;
    const desc = Object.getOwnPropertyDescriptor(window.Element.prototype, 'scrollTop');
    Object.defineProperty(window.Element.prototype, 'scrollTop', { ...desc, set(v) {
        if (this.classList.contains('nv-target')) words ??= this.querySelector('.network-look-text')?.textContent ?? '';
        desc.set.call(this, v);
    } });
    try { h.press(jobItem(h, NIGHT)); } finally { Object.defineProperty(window.Element.prototype, 'scrollTop', desc); }
    assert.match(words, /\S/, 'the words were in when the scroll was put back');
    assert.equal(box().scrollTop, 55);
});

test('after a Test its focus goes on to the next control, and to the vulnerability when one is found', async () => {
    const h = await openItems('linux', [jobLook(ROTA)]);
    const keyed = (li) => { const b = li.querySelector('[data-action="look-test"]'); b.focus(); b.click(); };
    const before = jobItem(h, NIGHT);
    const key = before.dataset.lookItem;
    keyed(before);
    await wait(900);
    const at = document.activeElement;
    assert.ok(h.li().contains(at) && at.dataset.action, 'not dropped on the page');
    const item = h.scene.renderer.lookItemElement(PC, key);
    assert.ok(item.compareDocumentPosition(at) & 4, 'the one after it');
    // What is asked by Enter stays one Test: the next is not pressed
    assert.equal(h.confirms.length, 0);
    keyed(jobItem(h, ROTA));
    await wait(900);
    assert.ok(document.activeElement.closest('[data-finding]'), document.activeElement.outerHTML.slice(0, 120));
    // Focus put elsewhere while the Test is out is left there
    const other = await openItems('linux', [jobLook(ROTA)]);
    keyed(jobItem(other, NIGHT));
    const box = document.body.appendChild(document.createElement('input'));
    box.focus();
    await wait(900);
    assert.equal(document.activeElement, box);
    box.remove();
    // Back is drawn again with the answer, which drops its focus: the list does not take it
    const gone = await openItems('linux', [jobLook(ROTA)]);
    keyed(jobItem(gone, NIGHT));
    gone.scene.container.querySelector('[data-back]').focus();
    await wait(900);
    assert.equal(document.activeElement.closest('[data-look-item], [data-finding]'), null);
});

test('after a find by keyboard, a control the styles hide is passed over, and with no attack card the nearest one is used', async () => {
    const proto = window.HTMLElement.prototype;
    const realFocus = proto.focus;
    for (const card of [true, false]) {
        const h = await openItems('linux', [jobLook(ROTA)]);
        if (!card) {
            h.body.techniques = {};
            h.body.footholds[0].techniques = {};
            await h.scene.refetch({ sync: false });
            h.scene.redraw();
        }
        // In a browser the finding's own pick button is display:none here, and focus() on it does nothing
        proto.focus = function (o) { if (this.dataset?.action !== 'select-finding') realFocus.call(this, o); };
        try {
            const b = jobItem(h, ROTA).querySelector('[data-action="look-test"]');
            b.focus();
            b.click();
            await wait(900);
        } finally { proto.focus = realFocus; }
        const at = document.activeElement;
        assert.ok(h.li().contains(at) && at.dataset.action, `card ${card}`);
        assert.equal(!!at.closest('[data-finding]'), card);
    }
});

test('after Read on a settings file the focus moves on too, and a refused one keeps it', async () => {
    for (const [look, ok, keys] of [[[SETTINGS], true, true], [[SETTINGS], true, false], [[], true, true], [[SETTINGS], false, true]]) {
        const h = await openItems('linux', look);
        const item = [...h.li().querySelectorAll('[data-look-line="config"] + ul [data-look-item]')].find(e => e.textContent.includes(FILE));
        const key = item.dataset.lookItem;
        const found = ok && look.length ? [{ ...findingN(9), via: 'config', status: 'confirmed', kindHidden: false }] : [];
        window.ApiClient.networkLook = async () => {
            if (!ok) return { success: false };
            const row = h.body.footholds[0].hosts[0];
            row.localFindings = [...(row.localFindings || []), ...found];
            return { success: true, looked: ALL, findings: clone(row.localFindings) };
        };
        const reads = [];
        h.scene.renderer.showRead = (id) => { reads.push(id); };
        h.scene.renderer.byKeyboard = () => keys;
        const b = item.querySelector('[data-action="look-test"]');
        b.focus();
        b.click();
        await wait(900);
        assert.equal(reads.length, !ok ? 0 : keys ? 2 : 1, 'a tap scrolls once');
        const at = document.activeElement;
        assert.ok(h.li().contains(at) && at.dataset.action, `${look.length} ${ok}: ${at.outerHTML.slice(0, 90)}`);
        if (!ok) assert.equal(at.closest('[data-look-item]')?.dataset.lookItem, key);
        if (found.length) assert.ok(at.closest('[data-finding]'), 'on what the file held');
    }
});

test('by keyboard the control with the focus is brought back into view, when what was found still fits whole', async () => {
    const h = await openItems('linux', [jobLook(ROTA)]);
    const map = h.scene.renderer;
    const proto = window.HTMLElement.prototype;
    const real = proto.getBoundingClientRect;
    const key = jobItem(h, ROTA).dataset.lookItem;
    // [the focused control's top, the bottom of what was found, how far back]
    for (const [top, bottom, by] of [[36, 228, 54], [36, 270, 0], [120, 228, 0]]) {
        const box = map.game.querySelector('.nv-target');
        box.scrollTop = 200;
        jobItem(h, NIGHT).querySelector('[data-action="look-test"]').focus();
        proto.getBoundingClientRect = function () {
            const r = this.matches('.nv-target') ? [86, 314] : this === document.activeElement ? [top, top + 46]
                : this.matches('[data-look-item]') ? [90, bottom] : [314, 314];
            return { top: r[0], bottom: r[1], height: r[1] - r[0], left: 0, right: 0, width: 0 };
        };
        try { map.showPlace(PC, key, null); } finally { proto.getBoundingClientRect = real; }
        assert.equal(box.scrollTop, 200 - by, `${top} ${bottom}`);
    }
    // Asked for after a find by keyboard, never after a tap
    for (const keys of [true, false]) {
        const o = await openItems('linux', [jobLook(ROTA)]);
        const asked = [];
        o.scene.renderer.byKeyboard = () => keys;
        o.scene.renderer.showPlace = (...a) => { asked.push(a); };
        const b = jobItem(o, ROTA).querySelector('[data-action="look-test"]');
        b.focus();
        b.click();
        await wait(900);
        assert.equal(asked.length, keys ? 1 : 0);
    }
});

test('only a harmless answer asks for its place: a refused or failed Test moves nothing', async () => {
    for (const [answer, which, times] of [[null, NIGHT, 1], [{ success: false, error: 'no' }, ROTA, 0], ['throw', ROTA, 0]]) {
        const h = await openItems('linux', [jobLook(ROTA)]);
        if (answer) window.ApiClient.networkConfirm = async () => { if (answer === 'throw') throw new Error('offline'); return answer; };
        const shown = [];
        h.scene.renderer.showAnswer = (...a) => { shown.push(a); };
        h.press(jobItem(h, which));
        await wait(900);
        assert.equal(shown.length, times, JSON.stringify(answer));
    }
});

test('a harmless answer cut off below is brought up by just that much; one in view moves nothing', async () => {
    const h = await openItems('linux', [jobLook(ROTA)]);
    const proto = window.HTMLElement.prototype;
    const real = proto.getBoundingClientRect;
    for (const [bottom, by] of [[290, 0], [330, 34]]) {
        const box = h.scene.renderer.game.querySelector('.nv-target');
        box.scrollTop = 10;
        proto.getBoundingClientRect = function () {
            const r = this.matches('.nv-target') ? [100, 300] : this.matches('[data-look-item]') ? [250, bottom] : [0, 0];
            return { top: r[0], bottom: r[1], height: r[1] - r[0], left: 0, right: 0, width: 0 };
        };
        try { h.scene.renderer.showAnswer(PC, jobItem(h, NIGHT).dataset.lookItem); } finally { proto.getBoundingClientRect = real; }
        assert.equal(box.scrollTop, 10 + by);
    }
});

test('two live mistakes and a third fixed untested: one press of Test finds one, and each line finds its own', async () => {
    const THIRD = { script: '/opt/third/third.sh', file: '/etc/cron.d/third' };
    for (const gone of [1, 3]) {
        const ids = [1, 2, 3].map(n => findingN(n).id);
        const jobs = [NIGHT, ROTA, THIRD];
        const live = jobs.filter((_, i) => i !== gone - 1);
        const h = await openItems('linux', live.map(j => jobLook(j)), { findings: [findingN(1), findingN(2), findingN(3)] });
        window.ApiClient.networkConfirm = async (f, p) => {
            const id = typeof p === 'string' ? p : p?.finding_id ?? p?.findingId ?? f;
            h.confirms.push(id);
            const at = rowOnServer(h).localFindings.findIndex(x => x.id === id);
            const row = { ...rowOnServer(h).localFindings[at], status: 'confirmed', kindHidden: undefined, ...(id === ids[gone - 1] ? { fixed: true } : {}) };
            rowOnServer(h).localFindings[at] = row;
            return { success: true, finding: clone(row) };
        };
        const liveSent = () => h.confirms.filter(id => id !== ids[gone - 1]);
        h.press(jobItem(h, live[0]));
        await wait(900);
        assert.deepEqual(liveSent(), [ids[jobs.indexOf(live[0])]], 'only its own');
        h.press(jobItem(h, live[1]));
        await wait(900);
        assert.deepEqual(liveSent(), live.map(j => ids[jobs.indexOf(j)]));
        assert.deepEqual(live.map(j => jobItem(h, j).dataset.state), ['done', 'done']);
    }
});

test('a mistake tested before a reload, and a later one fixed untested: its line is done, and no other is tested for it', async () => {
    const h = await openItems('linux', [jobLook(NIGHT), jobLook(ROTA)],
        { findings: [findingN(1, { status: 'confirmed', kindHidden: false }), findingN(2), findingN(3)] });
    assert.equal(jobItem(h, NIGHT).dataset.state, 'done');
    assert.equal(jobItem(h, ROTA).dataset.state, 'open');
    h.press(jobItem(h, ROTA));
    await wait(900);
    assert.deepEqual(h.confirms, [findingN(2).id]);
    assert.equal(jobItem(h, ROTA).dataset.state, 'done');
});
