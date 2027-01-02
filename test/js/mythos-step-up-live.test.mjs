// Mythos's step up to admin, in the order a player meets it: signed in as an ordinary user, Look round
// in the view, cast in the room, Test in the view, cast again, say yes. The view, the room's cast
// (systems/mythos-cast.js) and the reach (systems/mythos-run.js) are the real ones; the server is a fake
// ApiClient that keeps one body (the test_ops_local_step front desk PC) and changes it as the server would.
// Run with: node test/js/mythos-step-up-live.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mount, settle, imp } from './support/network-view-harness.mjs';
import { mythosTmp, thing } from './mythos-harness.mjs';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
let pcSource = read('systems/pc-sessions.js');
for (const [from, file] of [["'../utils/sync-before-fetch.js'", 'utils/sync-before-fetch.js'], ["'./mfa-client.js'", 'systems/mfa-client.js'], ["'./helpdesk-client.js'", 'systems/helpdesk-client.js']]) {
    pcSource = pcSource.split(from).join(`'${dataUrl(read(file))}'`);
}
const { PcSessions } = await import(dataUrl(pcSource));

const room = await mythosTmp();
const C = await room.imp('systems/mythos-cast.js');
const run = await imp('systems/mythos-run.js');
const { forgetAssistantMemory, assistantWallet } = await imp('minigames/network-view/hail-runner.js');
const { logFor } = await imp('minigames/network-view/terminal-format.js');
const { resetLocal } = await imp('minigames/network-view/local-console.js');
const { ASSISTANT_DEFAULTS, assistantSettings } = await imp('minigames/network-view/mythos.js');

const NAME = ASSISTANT_DEFAULTS.name;
const TOKENS = 12000;
const PC = 'fd_desk_01';
const FID = 'fh1';
const FINDING = `${PC}.this_machine.dbctl_rule`;
const clone = (v) => JSON.parse(JSON.stringify(v));
const SESSION = { username: 'rpatel', displayName: 'Ravina Patel', via: 'password' };
const CARD = { local_misconfig: { itemId: 'card_local_misconfig', name: 'Local misconfiguration',
    worksOn: { class: 'misconfig', families: ['sudo_rule', 'root_job', 'service_perms'] } } };
/** What the session holds of the PC's mistake: the "This machine" block lists it from this. */
const LOOK = [{ via: 'sudo', shape: 'sudo_rule', rule: '(root) NOPASSWD: /opt/deskbook/bin/dbctl *' }];
const NO_TRY = "Already in as an ordinary user. I can't go further without an attack for what you found. Nothing spent.";

/** The server's copy: the front desk PC, held as an ordinary user, nothing found on it yet. */
function server({ cards = true, mistake = true, remote = true, explained = true } = {}) {
    const row = { id: PC, kind: 'pc', name: 'Front desk PC', host: 'FD-DESK-01', sprite: 'pc_desktop', headless: false,
        system: 'linux', remoteSignIn: remote, ...(remote ? { session: { ...SESSION, remote: false } } : {}) };
    const body = {
        localLook: true, techniques: cards ? clone(CARD) : {},
        footholds: [{ id: FID, via: 'network', name: 'Office network', itemId: 'kit_dropbox', sourceId: 'office_port',
            network: { id: 'office_lan', name: 'Office network' }, hosts: [row] }]
    };
    const found = { id: FINDING, alias: 'f1', hostId: PC, service: 'this_machine', local: true, status: 'unconfirmed', kindHidden: true,
        summary: 'Something here looks out of place. Test it to see what.' };
    const s = { body, row, looks: [], confirms: [], runs: [], look: mistake ? LOOK : [] };
    s.api = {
        networkLook: async (pc, vias) => {
            s.looks.push([pc, vias]);
            if (mistake) row.localFindings = [clone(found)];
            return { success: true, looked: [...vias], findings: clone(row.localFindings || []) };
        },
        networkConfirm: async (id, params) => {
            s.confirms.push(params);
            const f = row.localFindings.find(x => x.id === params.findingId);
            // The server's own row (ops_local_look_test.rb): with a written explanation the kind counts as shown, without one it stays back
            Object.assign(f, { status: 'confirmed', severity: 'high' }, explained
                ? { class: 'misconfig', family: { id: 'sudo_rule', name: 'Sudo rule' }, kindShown: true,
                    summary: 'The rule lets this account give dbctl any instruction, as admin.' }
                : { summary: 'Something here really is wrong.' });
            if (explained) delete f.kindHidden;
            return { success: true, finding: clone(f) };
        },
        networkTechnique: async (id, params) => {
            s.runs.push(params);
            const f = row.localFindings.find(x => x.id === params.findingId);
            Object.assign(f, { used: true, workedWith: 'local_misconfig', workedGrant: 'session' });
            if (row.session) row.session.access = 'admin';
            s.admin = true;
            return { success: true, grant: 'session', session: { pcId: PC, access: 'admin' }, finding: clone(f) };
        }
    };
    return s;
}

/** The page: the room's cast at the PC, and the view opened from the drop box. */
async function page(s, extra = {}) {
    forgetAssistantMemory();
    resetLocal();
    const p = { s, said: [], asked: [], sessions: new PcSessions() };
    p.sessions.load({ [PC]: { npcId: 'receptionist', ...SESSION, look: s.look } }, [PC]);
    p.openView = async () => {
        const h = await mount(s.body, { params: { assistant: { tokens: TOKENS }, hailGapMs: 0, skin: 'cli' } });
        // mount gives a fresh server and page stand-ins: put this one's back
        Object.assign(window.ApiClient, s.api, { network: async () => clone(s.body), logout: async () => ({}) });
        window.pcSessions = p.sessions;
        window.gameScenario = { networkView: { assistant: { tokens: TOKENS } } };
        window.gameAlert = (text) => p.said.push(String(text));
        h.scene = h.view();
        h.scene.redraw();
        p.h = h;
        return h;
    };
    p.closeView = () => { window.MinigameFramework?.endMinigame?.(false, null); };
    const w = window;
    w.gameAlert = (text) => p.said.push(String(text));
    p.pc = thing(PC, { lockType: 'login', name: 'Front desk PC' });
    w.rooms = { front_office: { objects: { pc: p.pc } } };
    w.player = { x: 90, y: 100 };
    w.setInterval = () => 1;
    w.clearInterval = () => {};
    w.matchMedia = () => ({ matches: true });
    w.soundManager = { play() {} };
    w.handleObjectInteraction = (obj) => p.said.push(`[opened ${obj.scenarioData.id}]`);
    const api = {
        mythosConfig: run.mythosConfig, mythosReach: run.mythosReach, mythosGlance: run.mythosGlance, mythosStepUp: run.mythosStepUp,
        // The game's yes/no: the price asked is kept, and the player says yes
        mythosAsk: async (q) => { p.asked.push(q); return true; },
        // As mythos-run's open: the view at that machine, and the run started there
        mythosOpen: async ({ hostId }) => {
            const h = await p.openView();
            h.scene.castTarget = hostId;
            h.scene.startCast();
            await h.scene.castRun;
            await settle();
        },
        ...extra
    };
    const fx = { later: () => {}, showCry: () => () => {}, playSignal: async (scene, from, to, opts) => !opts.abort() };
    p.cast = C.installMythosCast({ api, scene: null, w, doc: w.document, fx });
    /** Arm and tap the PC in the room, as the player does: with the view closed. */
    p.castInRoom = async () => {
        p.closeView();
        await run.mythosFetch();
        p.cast.arm();
        p.cast.handleTap({ objects: [p.pc], inReach: () => true, walk: () => true });
        for (let i = 0; i < 20; i++) await settle();
        if (p.h && window.MinigameFramework?.currentMinigame) await settle();
    };
    // The page's links are this server's, not the last test's: the drop box plugged in, its view fetched
    await p.openView();
    p.closeView();
    p.spent = () => TOKENS - assistantWallet(assistantSettings({ tokens: TOKENS })).left();
    return p;
}

const viewLines = (p) => (logFor(FID)?.lines || []).map(l => l.map(x => x.text).join(''));
const hailButton = (p) => p.h.scene.container.querySelector('[data-hail]');

async function lookRound(p) {
    const h = await p.openView();
    // The row's Look round button (the scene's dispatch of 'look-round')
    assert.equal((await h.scene.lookRound(PC)).sent, true, 'Look round is offered on the held PC');
    await settle();
    h.scene.redraw();
}

async function testInView(p) {
    const h = await p.openView();
    // Test on the mistake's own item under "This machine": the find has no row or offer of its own before that
    assert.equal(h.scene.currentOffers().some(o => o.target === FINDING), false);
    assert.equal((await h.scene.lookTest(PC, 'sudo:0')).sent, true, 'Test is offered on the found mistake');
    await settle();
    h.scene.redraw();
}

test('(a) an attack held: sign in, Look round, Test, cast, yes: the step up is offered, priced and won', async () => {
    const s = server();
    const p = await page(s);
    let h = await p.openView();
    assert.equal(hailButton(p), null, 'no Mythos button on a held machine with nothing found');
    await lookRound(p);
    assert.deepEqual(s.looks.map(l => l[0]), [PC]);
    assert.equal(hailButton(p), null, 'found but not tested: still no button, as on a clean machine');
    await p.castInRoom();
    assert.deepEqual(p.said.splice(0).filter(t => !t.startsWith('[')), [C.MYTHOS_ROOM_LINES.needsTest]);
    assert.deepEqual([p.asked.length, s.confirms.length, s.runs.length, p.spent()], [0, 0, 0, 0]);
    await testInView(p);
    assert.ok(hailButton(p), 'the Mythos button is there once the mistake has been tested');
    await p.castInRoom();
    assert.equal(p.asked.length, 1, `asked once, said: ${p.said.join(' | ')}`);
    assert.ok(p.asked[0].price?.most > 0, 'a price is asked');
    assert.equal(s.confirms.length, 1, 'the only test is the player\'s own');
    assert.equal(s.runs.length, 1, 'and ran the attack held');
    assert.equal(s.row.session.access, 'admin');
    const badge = p.h.scene.container.querySelector(`.nv-node:has([data-choose="${PC}"]) .nv-badge`);
    assert.equal(badge?.textContent, 'Admin', 'the map says admin straight away, without reopening');
    assert.ok(badge.classList.contains('nv-badge-in'), 'still marked as compromised');
    assert.ok(viewLines(p).some(t => t.startsWith(`${NAME} is in as admin on Front desk PC.`)), viewLines(p).join('\n'));
    assert.ok(p.spent() > 0);
});

test('(b) no attack held: every cast says so plainly, asks nothing and spends nothing', async () => {
    const s = server({ cards: false });
    const p = await page(s);
    await p.castInRoom();
    assert.deepEqual(p.said.filter(t => !t.startsWith('[')), [C.MYTHOS_ROOM_LINES.needsTest], 'before Look round: what it needs, no hint');
    p.said.length = 0;
    let h = await p.openView();
    assert.ok(!/attack for what you found/.test(h.scene.container.textContent), 'nothing said before a find');
    await lookRound(p);
    assert.equal(hailButton(p), null, 'no button: nothing Mythos can do there');
    assert.ok(!/attack for what you found/.test(p.h.scene.container.textContent), 'nothing said before the Test');
    await p.castInRoom();
    assert.deepEqual(p.said.filter(t => !t.startsWith('[')), [C.MYTHOS_ROOM_LINES.needsTest], 'found, untested: as on a clean machine');
    p.said.length = 0;
    await testInView(p);
    assert.match(p.h.scene.container.querySelector('.nv-hail-status')?.textContent || '', /Already in on Front desk PC as an ordinary user\. I can't go further without an attack for what you found\./);
    await p.castInRoom();
    assert.deepEqual(p.said.filter(t => !t.startsWith('[')), [NO_TRY], 'found, tested');
    assert.deepEqual([p.asked.length, s.runs.length, p.spent()], [0, 0, 0]);
    assert.ok(!NO_TRY.includes('Local misconfiguration') && !/sudo|dbctl/i.test(NO_TRY), 'never names the attack or the kind');
});

// The player's most natural order (BE0's live play, 1 Jan): told there is no attack, they pick the card up and
// cast again from the room. No view is opened in between, so only the cast itself can learn of the card.
for (const mail of [false, true]) {
    test(`(c) no attack held, the card picked up, cast again with no view opened: offered and won${mail ? ' (mail on)' : ''}`, async () => {
        const s = server({ cards: false });
        const p = await page(s, mail ? { mythosOfferMail: async () => 'none', mythosMailWaiting: () => 0, mythosMailUnloaded: () => false, mythosMailDevice: () => false } : {});
        await lookRound(p);
        await testInView(p);
        p.closeView();
        const tap = async () => {
            // Straight from arming to the tap: nothing waits for the glow's own fetch
            p.cast.arm();
            p.cast.handleTap({ objects: [p.pc], inReach: () => true, walk: () => true });
            for (let i = 0; i < 20; i++) await settle();
        };
        await tap();
        assert.deepEqual(p.said.splice(0), [NO_TRY, `[opened ${PC}]`], 'told once, and the PC opens as it did');
        assert.deepEqual([p.asked.length, s.runs.length, p.spent()], [0, 0, 0]);
        s.body.techniques = clone(CARD);
        await tap();
        assert.equal(p.asked.length, 1, `asked on the first cast after the pickup, said: ${p.said.join(' | ')}`);
        assert.ok(!p.said.includes(NO_TRY));
        assert.equal(s.runs.length, 1);
        assert.equal(s.row.session.access, 'admin');
    });
}

test('(c) the card picked up: the PC glows once Mythos is armed, and a failed answer still opens the PC', async () => {
    const s = server({ cards: false });
    const p = await page(s);
    await lookRound(p);
    await testInView(p);
    p.closeView();
    assert.equal(run.mythosGlance(PC), 'taken');
    s.body.techniques = clone(CARD);
    await run.mythosFetch();
    assert.equal(run.mythosGlance(PC), 'reach');
    s.body.techniques = {};
    await window.networkLinks.view(FID, { sync: false });
    window.ApiClient.network = async () => { throw new Error('no answer'); };
    p.said.length = 0;
    p.cast.arm();
    p.cast.handleTap({ objects: [p.pc], inReach: () => true, walk: () => true });
    for (let i = 0; i < 20; i++) await settle();
    assert.deepEqual(p.said, [NO_TRY, `[opened ${PC}]`]);
});

// Cards held, none for this mistake (BE0's live play, 2 Jan). Once the Test has shown the kind, the cast says so
// and asks nothing; while it is hidden only a run can tell, so it is still offered.
const OTHER = { default_login: { itemId: 'card_default_login', name: 'Default login', worksOn: { class: 'default_creds' } } };

test('(d) only cards for another kind held: refused free once the Test has shown the kind, over the PC window', async () => {
    const s = server();
    s.body.techniqueHints = 'ask';
    s.body.techniques = clone(OTHER);
    const p = await page(s);
    await lookRound(p);
    assert.equal(hailButton(p), null, 'not tested: no button');
    await testInView(p);
    assert.equal(hailButton(p), null, 'kind shown: no button');
    const types = [];
    p.closeView();
    window.gameAlert = (text, type) => { p.said.push(String(text)); types.push(type); };
    p.said.length = 0;
    await p.castInRoom();
    assert.deepEqual(p.said, [NO_TRY, `[opened ${PC}]`]);
    assert.deepEqual(types, ['warning'], 'a warning shows over the PC window, an info waits for it to close');
    assert.deepEqual([p.asked.length, s.runs.length, p.spent()], [0, 0, 0]);
});

test('(d) a card of the same class but another family: refused free too once the Test has shown the kind', async () => {
    const s = server();
    s.body.techniqueHints = 'ask';
    s.body.techniques = { root_only: { itemId: 'card_root_only', name: 'Root job', worksOn: { class: 'misconfig' },
        families: [{ id: 'root_job', name: 'Root job' }] } };
    const p = await page(s);
    await lookRound(p);
    await testInView(p);
    assert.equal(hailButton(p), null);
    await p.castInRoom();
    assert.deepEqual([p.asked.length, s.runs.length, p.spent()], [0, 0, 0]);
});

test('(d) tested, but with no written explanation: the kind is still hidden, so a try is still offered', async () => {
    const s = server({ explained: false });
    s.body.techniqueHints = 'ask';
    s.body.techniques = clone(OTHER);
    const p = await page(s);
    await lookRound(p);
    await testInView(p);
    assert.ok(hailButton(p));
});

test('(d) the right card among others: only that one is run', async () => {
    const s = server();
    s.body.techniques = { ...clone(OTHER), ...clone(CARD) };
    const p = await page(s);
    await lookRound(p);
    await testInView(p);
    await p.castInRoom();
    assert.equal(s.runs.length, 1);
    assert.equal(s.row.session.access, 'admin');
});

test('a machine with no mistake: the cast is the same before and after Look round', async () => {
    const said = [];
    for (const cards of [true, false]) {
        const s = server({ cards, mistake: false });
        const p = await page(s);
        await p.castInRoom();
        const before = p.said.splice(0);
        await lookRound(p);
        assert.equal(hailButton(p), null);
        await p.castInRoom();
        said.push(before, p.said.splice(0));
        assert.deepEqual([p.asked.length, s.confirms.length, s.runs.length, p.spent()], [0, 0, 0, 0]);
    }
    for (const one of said) assert.deepEqual(one, said[0]);
});

