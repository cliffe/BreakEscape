// "Look round" on a signed-in PC: what the Panels draw from `view.looks` and the local findings.
// Run with: node test/js/network-view-look-panels.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mount, loadFixture } from './support/network-view-harness.mjs';

const ID = 'desk_pc';
const clone = (v) => JSON.parse(JSON.stringify(v));
const HOSTILE = '<img src=x onerror="window.__pwned=1"></p><b>bold</b>"\'&';

const h = await mount(loadFixture('admin_session'));
const scene = h.view();
const renderer = scene.renderer;
const base = clone(renderer.view);
const root = () => renderer.game;
// The view's refetch timer would hold the process open
test.after(() => { window.MinigameFramework.endMinigame(false, null); window.close(); });

const rowIn = (view, id = ID) => [view.hosts, ...(view.networks || []).map(b => b.hosts)]
    .flatMap(l => l || []).find(r => r.id === id);
/** The view with looks for the desk PC, its session a plain user's, `extra` laid over its row. */
function viewWith({ looks = { done: false, busy: false, entries: [] }, row = {}, view = {} } = {}) {
    const v = Object.assign(clone(base), view);
    Object.assign(rowIn(v), row);
    if (looks) v.looks = { [ID]: looks };
    return v;
}
const draw = (view) => renderer.render(view, scene.currentOffers(), scene.sceneState());
const li = (id = ID) => root().querySelector(`li[data-host-id="${id}"]`);
const lines = () => [...li().querySelectorAll('[data-look-line]')];
const button = () => li().querySelector('[data-action="look-round"]');
const done = (entries = []) => ({ done: true, busy: false, entries });

const ENTRIES = [
    { via: 'config', shape: 'settings', file: '/etc/desk/desk.conf' },
    { via: 'perms', shape: 'service_perms', path: 'C:\\Desk\\agent.exe', acl: 'Users:(M)' },
    { via: 'sudo', shape: 'sudo_rule', rule: '(root) NOPASSWD: /opt/desk/bin/dbctl *' },
    { via: 'cron', shape: 'root_job', job: '* * * * * root /opt/desk/tidy.sh' }
];
const finding = (over = {}) => ({
    id: `${ID}.this_machine.rule`, alias: 'f9', hostId: ID, service: 'this_machine', local: true,
    summary: 'Something here looks out of place. Test it to see what.', status: 'unconfirmed', kindHidden: true, ...over
});
const CARD = { local_misconfig: { id: 'local_misconfig', name: 'Local misconfiguration', itemId: 'card_local_misconfig',
    summary: 'Use a mistake on this machine', worksOn: { class: 'misconfig' } } };

test('with no looks there is no button and no block', () => {
    draw(viewWith({ looks: null }));
    assert.equal(root().querySelector('.network-local, [data-action="look-round"]'), null);
});

test('before a look a PC with a mistake draws exactly as a clean one', () => {
    const clean = viewWith();
    const holds = viewWith({ row: { session: { ...rowIn(base).session, look: ENTRIES, looked: ['sudo'] } } });
    draw(clean);
    // The panel title's id counts up with each draw
    const html = () => root().innerHTML.replace(/nv-panel-title-\d+/g, 'nv-panel-title');
    const a = html();
    draw(holds);
    assert.equal(html(), a);
    assert.equal(button().textContent, 'Look round');
    assert.equal(li().querySelector('.network-local').innerHTML, button().outerHTML);
    assert.ok(!li().textContent.includes('This machine'));
});

test('after a look: four lines in the spec order, filled by via, all styled alike', () => {
    draw(viewWith({ looks: done(ENTRIES) }));
    assert.deepEqual(lines().map(p => p.textContent), [
        'Admin rules for this account: (root) NOPASSWD: /opt/desk/bin/dbctl *',
        'Timed jobs run as admin: * * * * * root /opt/desk/tidy.sh',
        'Programs run as admin: C:\\Desk\\agent.exe Users:(M)',
        'Settings files: /etc/desk/desk.conf'
    ]);
    assert.equal(new Set(lines().map(p => p.className)).size, 1);
    assert.equal(li().querySelector('.network-local-head').textContent, 'This machine');
    assert.equal(button().disabled, false);
});

test('after a look on a clean PC: each line says only what was seen, and no other message', () => {
    draw(viewWith({ looks: done() }));
    assert.deepEqual(lines().map(p => p.textContent), [
        'Admin rules for this account: none',
        'Timed jobs run as admin: none this account can change',
        'Programs run as admin: none this account can change',
        'Settings files: none with a password'
    ]);
    assert.equal(li().querySelector('.network-findings'), null);
    assert.ok(!/nothing found/i.test(li().textContent));
});

// The scene puts a row in `looks` only when it may be looked round (a claimed row carries no session)
test('the button follows `looks`: drawn for a claimed row, none without an entry', () => {
    draw(viewWith({ row: { session: null }, looks: done(ENTRIES) }));
    assert.ok(li().querySelector('.network-local'));
    draw(viewWith({ looks: null, view: { looks: {} } }));
    assert.equal(li().querySelector('.network-local'), null);
});

test('a find shows under the lines with Test, then the attacks and Run', () => {
    draw(viewWith({ looks: done(ENTRIES), row: { findings: [finding()] } }));
    const row = li().querySelector('.network-local .network-finding[data-finding="f9"]');
    assert.ok(row.querySelector('[data-action="confirm"]'));
    assert.equal(li().querySelectorAll('[data-finding="f9"]').length, 1);
    draw(viewWith({ looks: done(ENTRIES), view: { techniques: CARD },
        row: { findings: [finding({ status: 'confirmed', class: 'misconfig', kindHidden: false })] } }));
    assert.ok(li().querySelector('.network-local [data-technique="local_misconfig"]'));
    assert.ok(li().closest('.nv-panel').querySelector('.nv-runbar [data-action="use"]'));
});

test('a settings-file find shows its lines and has no Test or Run', () => {
    draw(viewWith({ looks: done(ENTRIES), view: { techniques: CARD },
        row: { findings: [finding({ status: 'confirmed', class: 'misconfig', lines: ['user = admin', 'password = tulip'] })] } }));
    const row = li().querySelector('.network-finding[data-finding="f9"]');
    assert.equal(row.querySelector('.network-finding-file').textContent, 'user = admin\npassword = tulip');
    assert.equal(row.querySelector('[data-action="confirm"], [data-technique]'), null);
    assert.equal(li().closest('.nv-panel').querySelector('[data-action="use"]'), null);
});

test('a job mistake shows its job on the timed jobs line and its script and rights on the programs line', () => {
    const job = { shape: 'root_job', job: '* * * * * root /opt/desk/tidy.sh', script: '/opt/desk/tidy.sh', mode: '-rwxrwxrwx root root' };
    for (const via of ['cron', 'perms']) {
        draw(viewWith({ looks: done([{ via, ...job }]) }));
        assert.equal(lines()[1].textContent, `Timed jobs run as admin: ${job.job}`, via);
        assert.equal(lines()[2].textContent, `Programs run as admin: ${job.script} ${job.mode}`, via);
        assert.equal(lines()[0].textContent, 'Admin rules for this account: none', via);
    }
});

test('hostile text in every field stays text', () => {
    const entries = [['sudo', 'sudo_rule'], ['cron', 'root_job'], ['config', 'settings']].map(([via, shape]) => ({ via, shape,
        rule: HOSTILE, job: HOSTILE, script: HOSTILE, path: HOSTILE, mode: HOSTILE, acl: HOSTILE, file: HOSTILE }));
    const bad = finding({ alias: HOSTILE, id: HOSTILE, summary: HOSTILE, service: HOSTILE, class: HOSTILE, severity: HOSTILE,
        needs: [{ kind: 'session', label: HOSTILE, met: false }] });
    const file = finding({ alias: 'f8', id: 'f8', status: 'confirmed', lines: [HOSTILE, HOSTILE] });
    draw(viewWith({ looks: done(entries), row: { findings: [bad, file] } }));
    assert.equal(li().querySelectorAll('.network-local img, .network-local b').length, 0);
    assert.equal(lines()[0].textContent, `Admin rules for this account: ${HOSTILE}`);
    assert.equal(lines()[2].textContent, `Programs run as admin: ${HOSTILE} ${HOSTILE}`);
    assert.equal(li().querySelector('.network-finding-file').textContent, `${HOSTILE}\n${HOSTILE}`);
});

test('the button sends look-round for its PC; focus stays on it through the busy redraws', () => {
    draw(viewWith());
    const sent = [];
    const ctx = renderer.ctx;
    renderer.ctx = { ...ctx, perform: (offer) => { sent.push([offer.action, offer.target]); } };
    document.body.contains(root()) || assert.fail('not mounted');
    button().focus();
    button().click();
    renderer.ctx = ctx;
    assert.deepEqual(sent, [['look-round', ID]]);
    draw(viewWith({ looks: { done: false, busy: true, entries: [] } }));
    assert.equal(button().disabled, true);
    assert.equal(button().textContent, 'Looking round...');
    draw(viewWith({ looks: done(ENTRIES) }));
    assert.equal(document.activeElement, button());
});

test('the stylesheet: 2px borders, no rounded corners', () => {
    const css = readFileSync(new URL('../../public/break_escape/css/network-view-minigame.css', import.meta.url), 'utf8');
    const part = css.slice(css.indexOf('/* "Look round"'), css.indexOf('/* Ops (S3): the Techniques panel'));
    assert.ok(part.includes('border: 2px solid'));
    assert.ok(!/border-radius:\s*[1-9]/.test(part));
});

test('settings files: each listed with its own Read the file; only the pressed one busy; a read clean file says so', () => {
    const files = [{ line: 'config', key: 'config:0', file: '/etc/desk/desk.conf', state: 'open' },
        { line: 'config', key: 'config:1', file: '/etc/other/other.conf', state: 'open' }];
    const reads = () => [...li().querySelectorAll('[data-look-item] [data-action="look-test"]')];
    draw(viewWith({ looks: { ...done(), unread: ['/etc/desk/desk.conf'], items: files } }));
    assert.equal(lines()[3].textContent, 'Settings files:');
    assert.deepEqual([...li().querySelectorAll('.network-look-text')].map(e => e.textContent), files.map(f => f.file));
    assert.deepEqual(reads().map(b => b.textContent), ['Read the file', 'Read the file']);
    const sent = [];
    const send = renderer._send;
    renderer._send = (offer) => sent.push([offer.action, offer.target, offer.ids.item]);
    reads()[1].click();
    renderer._send = send;
    assert.deepEqual(sent, [['look-test', ID, 'config:1']]);
    draw(viewWith({ looks: { ...done(), unread: [], items: [{ ...files[0], state: 'busy' }, files[1]] } }));
    assert.deepEqual(reads().map(b => [b.textContent, b.disabled]), [['Reading the file...', true], ['Read the file', false]]);
    draw(viewWith({ looks: { ...done(), unread: [], items: [{ ...files[0], state: 'read', lines: ['# desk', 'workers = 2'] }, files[1]] } }));
    const first = li().querySelector('[data-look-item="config:0"]');
    assert.equal(first.querySelector('.network-look-file').textContent, '# desk\nworkers = 2');
    assert.equal(first.querySelector('.network-look-fine').textContent, 'There is no password in this settings file.');
    assert.equal(first.querySelector('[data-action]'), null);
    // A find made from the Console, before the round: as before, with no button
    draw(viewWith({ looks: { done: false, busy: false, entries: [], unread: [] },
        row: { findings: [finding({ status: 'confirmed', lines: ['password = tulip'] })] } }));
    assert.equal(reads().length, 0);
    assert.ok(li().querySelector('.network-finding-file'));
});

test('items: one per line entry with Test, drawn alike; a tested harmless one says why it is fine; hostile words stay text', () => {
    const items = [
        { line: 'cron', key: 'cron:0', state: 'open', job: '5 7 * * * root /opt/a/run.sh' },
        { line: 'cron', key: 'cron:1', state: 'fine', job: HOSTILE },
        { line: 'perms', key: 'perms:0', state: 'busy', path: '/opt/a/run.sh', rights: '-rwxr-xr-x root root' },
        { line: 'perms', key: 'perms:1', state: 'done', path: HOSTILE, rights: HOSTILE }
    ];
    draw(viewWith({ looks: { ...done(), items } }));
    const el = (k) => li().querySelector(`[data-look-item="${k}"]`);
    assert.deepEqual(lines().map(p => p.textContent), ['Admin rules for this account: none', 'Timed jobs run as admin:', 'Programs run as admin:', 'Settings files: none with a password']);
    assert.equal(el('cron:0').querySelector('[data-action="look-test"]').textContent, 'Test');
    assert.equal(el('cron:1').querySelector('[data-action]'), null);
    assert.equal(el('cron:1').querySelector('.network-look-fine').textContent, 'Only admin can change this script, so an ordinary account can\'t use the job.');
    assert.equal(el('cron:1').querySelector('.network-look-text').textContent, HOSTILE);
    assert.equal(el('perms:0').querySelector('button').disabled, true);
    assert.equal(el('perms:0').querySelector('button').textContent, 'Confirming...');
    assert.equal(el('perms:1').querySelector('[data-action], .network-look-fine'), null);
    assert.equal(el('perms:1').querySelector('.network-look-text').textContent, `${HOSTILE} ${HOSTILE}`);
    assert.equal(li().querySelectorAll('.network-local img, .network-local b').length, 0);
    // Nothing on an item names a finding
    assert.ok(![...li().querySelectorAll('[data-look-item], [data-look-item] *')].some(e => [...e.attributes].some(a => /finding|alias/.test(a.name))));
});

test('the stylesheet: item buttons 44px high on touch, long paths wrap', () => {
    const css = readFileSync(new URL('../../public/break_escape/css/network-view-minigame.css', import.meta.url), 'utf8');
    const part = css.slice(css.indexOf('/* "Look round"'), css.indexOf('/* Ops (S3): the Techniques panel'));
    assert.match(part, /@media \(pointer: coarse\)\s*\{\s*\.network-look-test \{ min-height: 44px; \}/);
    assert.match(part, /\.network-look-text \{[^}]*overflow-wrap: anywhere/);
});

test('after Read the file the panel shows what it held, or the settings line of a clean machine', () => {
    draw(viewWith({ looks: done(ENTRIES), row: { findings: [finding({ status: 'confirmed', lines: ['password = tulip'] })] } }));
    assert.equal(renderer.readElement(ID).dataset.finding, 'f9');
    assert.equal(renderer.showRead(ID), true);
    draw(viewWith({ looks: done([]) }));
    assert.equal(renderer.readElement(ID).dataset.lookLine, 'config');
    draw(viewWith());
    assert.equal(renderer.showRead(ID), false);
});
