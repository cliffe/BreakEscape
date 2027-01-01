// Slice 9.3a step 8 (docs/achitechture/ACCESS_MODEL_SLICE_9_3_PLAN.md 4.3 and 4.5): shares in the
// container minigame. A share stub fetches its contents on open; the inventory add from a mapped
// share carries source_pc_id, from a share opened in the view source_resource_id; the remote
// desktop fetch carries the foothold; a share stub never calls handleObjectInteraction or
// /unlock; a text file read from a remote desktop reopens it when closed, and so does one read from
// an ordinary container (lab UX build); a folder opened below a network screen reopens
// its parent (the round 3 review's R3-M1); network_share_opened says how the share was reached.
// The real container-minigame.js, base-minigame.js, text-file-minigame.js and pc-sessions.js
// run against jsdom.
// Run with: node test/js/container-shares.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'container-shares-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
put('utils/helpers.js', 'export function makeDraggable() {}\n');
put('utils/display-dashes.js', 'export function displayDashes(s) { return s; }\n');
copy('utils/escape-html.js');
copy('utils/more-below.js');
copy('utils/scroll-cue.js');
copy('utils/computer-keywords.js');
copy('utils/pc-monitor.js');
copy('utils/npc-headshot.js');
copy('utils/pc-taskbar.js');
copy('utils/author-html.js');
copy('utils/remote-host-text.js');
copy('utils/compromise-bolt.js');
copy('utils/sync-before-fetch.js');
copy('utils/desktop-answer.js');
copy('utils/container-read.js');
put('utils/conditional-text.js', 'export function resolveObjectField(o, f, d) { return (o && o[f] != null) ? o[f] : d; }\n');
put('systems/inventory.js',
    'export const adds = [];\n' +
    'export async function addToInventory(sprite) { adds.push(sprite); return { ok: true, reason: "added" }; }\n' +
    'export function removeFromInventory() {}\n' +
    'export function inventoryImageKey(d) { return (typeof d?.sprite === "string" && d.sprite) || d?.type; }\n');
for (const rel of ['minigames/container/container-item-image.js', 'minigames/framework/base-minigame.js',
    'minigames/container/container-minigame.js', 'minigames/container/cached-accounts-panel.js', 'minigames/network-view/ops-model.js', 'minigames/network-view/attack-words.js', 'minigames/network-view/attack-fit.js', 'systems/pc-sessions.js', 'systems/mfa-client.js', 'systems/helpdesk-client.js',
    'minigames/framework/minigame-manager.js']) copy(rel);
// The text-file reader with its own imports cut to what cleanup needs
put('minigames/text-file/text-file-minigame.js', readFileSync(join(js, 'minigames/text-file/text-file-minigame.js'), 'utf8'));

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const { ContainerMinigame, isNetworkScreenContainer, networkScreenKind, networkReturnArmed, disarmNetworkReturn,
    returnToContainerAfterNotes, startContainerMinigame } = await imp('minigames/container/container-minigame.js');
const { adds } = await imp('systems/inventory.js');
const { PcSessions } = await imp('systems/pc-sessions.js');
let TextFileMinigame = null;
try { ({ TextFileMinigame } = await imp('minigames/text-file/text-file-minigame.js')); } catch (e) { TextFileMinigame = null; }

const settle = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };

const LETTER = { id: 'inbox_letter', type: 'text_file', name: 'scan_0412.pdf', takeable: true, text: 'A letter.' };
const NOTE = { id: 'it_handover', type: 'text_file', name: 'IT handover.txt', takeable: true, transfer: 'copy', text: 'A note.' };
const YEAR_END = { id: 'ledger_yearend', type: 'safe', name: 'Year-end', takeable: false, locked: true, lockType: 'pin' };
const STUB = { id: 'ledger_archive', type: 'network_share', name: 'Ledger-Archive (\\\\HB-FS01\\Ledger-Archive)', takeable: false, locked: false, hasContents: true };
const ANSWERS = {
    lena_pc: { contents: [STUB], session: { npcId: 'lena', username: 'lfox', via: 'password', remote: true, footholdId: 'jack_comms_port', host: 'HB-FIN-02' } },
    sam_pc: { contents: [{ ...STUB, id: 'scanned_inbox', name: 'Scanned-Inbox' }], session: { npcId: 'sam', username: 'sokafor', via: 'password' } },
    ledger_archive: { contents: [NOTE, YEAR_END] },
    scanned_inbox: { contents: [LETTER] },
    ledger_yearend: { contents: [] },
    cabinet: { contents: [LETTER] },
    memo_pc: { contents: [{ id: 'strongbox', type: 'safe', name: 'Strongbox', takeable: false, locked: true, lockType: 'pin' }] },
    drawer: { contents: [LETTER] },
    dana_pc: { contents: [NOTE], session: { npcId: 'dana', username: 'dana', via: 'password' } },
    relay_pc: { contents: [], session: { npcId: 'rt', username: 'u', via: 'credential', relay: true, host: 'HB-FIN-02' } },
    route_pc: { contents: [], session: { npcId: 'rt', username: 'u', via: 'credential', remote: true, footholdId: null, fromPcId: 'lena_pc', host: 'HB-FIN-03' } },
    zip_one: { contents: [{ id: 'zip_note_a', type: 'notes', readable: true, text: 'First.', name: 'Zip note A', takeable: true }] },
    zip_two: { contents: [{ id: 'zip_note_b', type: 'notes', readable: true, text: 'First.', name: 'Zip note B', takeable: true },
        { id: 'zip_note_c', type: 'notes', readable: true, text: 'Second.', name: 'Zip note C', takeable: true }] }
};

let fetches, events, interactions, unlocks, landings, started, sessions;

function setup() {
    fetches = []; events = []; interactions = []; unlocks = []; landings = []; started = []; adds.length = 0;
    document.body.innerHTML = '';
    disarmNetworkReturn();
    window.pendingContainerReturn = null;
    window.pendingTextFileReturn = null;
    window.breakEscapeConfig = { gameId: 9 };
    window.inventory = { items: [] };
    const listeners = new Map();
    window.eventDispatcher = {
        emit: (n, d) => { events.push([n, d]); [...(listeners.get(n) || [])].forEach(fn => fn(d)); },
        on: (n, fn) => { if (!listeners.has(n)) listeners.set(n, new Set()); listeners.get(n).add(fn); },
        off: (n, fn) => listeners.get(n)?.delete(fn)
    };
    window.gameAlert = () => {};
    window.playUISound = () => {};
    window.ApiClient = {
        unlock: async (...a) => { unlocks.push(a); return { success: true }; },
        login: async (pcId, f) => ({ success: true, npcId: pcId === 'sam_pc' ? 'sam' : 'lena', username: 'u', displayName: 'U', via: 'password',
            ...(f.foothold ? { remote: true, footholdId: f.foothold, host: 'HB-FIN-02' } : {}) }),
        logout: async () => ({ success: true })
    };
    window.fetch = globalThis.fetch = async (url) => {
        fetches.push(url);
        const id = decodeURIComponent(url.split('/container/')[1].split('?')[0]);
        const body = ANSWERS[id];
        return { ok: !!body, status: body ? 200 : 404, statusText: body ? 'OK' : 'Not Found', json: async () => JSON.parse(JSON.stringify(body || { error: 'Container not found' })) };
    };
    window.handleObjectInteraction = (sprite) => interactions.push(sprite);
    window.networkLinks = { landed: (...a) => { landings.push(a); return { landing: 'view' }; } };
    window.openRemoteDesktop = (pcId, footholdId) => window.startContainerMinigame(
        { scenarioData: { id: pcId, name: "Lena's PC", host: 'HB-FIN-02', type: 'pc', lockType: 'login', locked: true, remote: { footholdId } } }, null, false, true);
    sessions = new PcSessions();
    window.pcSessions = sessions;
    window.MinigameFramework = {
        currentMinigame: null,
        mainGameScene: {},
        startMinigame(type, container, params) {
            if (this.currentMinigame) this.endMinigame(false, null);
            started.push([type, params]);
            const el = document.createElement('div');
            document.body.appendChild(el);
            const Cls = type === 'container' ? ContainerMinigame : (type === 'text-file' && TextFileMinigame ? TextFileMinigame : null);
            const m = Cls ? new Cls(el, params) : { params, cleanup() {}, container: el };
            m._sceneType = type;
            this.currentMinigame = m;
            if (Cls) { m.init(); m.start(); }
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
    window.startContainerMinigame = (item, contents, takeable, desktop, npcOptions, extra) =>
        window.MinigameFramework.startMinigame('container', null, { title: item.scenarioData.name, containerItem: item, contents, isTakeable: takeable, desktopMode: desktop, cancelText: 'Close', showCancel: true, fromReturn: !!extra?.fromReturn, focusReturn: extra?.focusReturn || null, notice: typeof extra?.notice === 'string' ? extra.notice : '', desktopBack: extra?.desktopBack || null });
}

const current = () => window.MinigameFramework.currentMinigame;
const named = (n) => events.filter(([e]) => e === n).map(([, d]) => d);
// A desktop icon, or a file slot in a share's folder window (UX feedback slice 2a)
const icon = (name) => [...document.querySelectorAll('.desktop-icon, .container-content-slot')].find(el => el.textContent.includes(name));
const remoteDesktop = () => ({ scenarioData: { id: 'lena_pc', name: "Lena's PC", host: 'HB-FIN-02', type: 'pc', lockType: 'login', locked: true, remote: { footholdId: 'jack_comms_port' } } });
const viewShare = () => ({ scenarioData: { id: 'scanned_inbox', type: 'network_share', name: 'Scanned-Inbox', locked: false, networkShare: { footholdId: 'jack_comms_port' } }, sourceResourceId: 'scanned_inbox' });

async function openRemote() {
    await sessions.signIn('lena_pc', 'lfox', 'x', { foothold: 'jack_comms_port' });
    window.startContainerMinigame(remoteDesktop(), null, false, true);
    await settle();
}

test('the remote desktop fetch carries the foothold; a keyboard one does not', async () => {
    setup();
    await openRemote();
    assert.equal(fetches[0], '/break_escape/games/9/container/lena_pc?foothold=jack_comms_port');
    await sessions.signIn('sam_pc', 'sokafor', 'x');
    window.startContainerMinigame({ scenarioData: { id: 'sam_pc', name: "Sam's PC", type: 'pc', lockType: 'login', locked: true } }, null, false, true);
    await settle();
    assert.equal(fetches.at(-1), '/break_escape/games/9/container/sam_pc');
});

test('a share stub opens as a folder fetched from /container, never through handleObjectInteraction or /unlock', async () => {
    setup();
    await openRemote();
    icon('Ledger-Archive').click();
    await settle();
    assert.equal(fetches.at(-1), '/break_escape/games/9/container/ledger_archive');
    assert.equal(interactions.length, 0);
    assert.equal(unlocks.length, 0);
    assert.equal(current().containerItem.scenarioData.id, 'ledger_archive');
    assert.deepEqual(named('network_share_opened'), [{ resourceId: 'ledger_archive', via: 'session', pcId: 'lena_pc' }]);
    assert.deepEqual(landings, [['desktop', 'share', { pcId: 'lena_pc', host: 'HB-FIN-02' }]], 'the desktop handed over');
});

test('a mapped share closed by its Close reopens the desktop it came from', async () => {
    setup();
    await openRemote();
    icon('Ledger-Archive').click();
    await settle();
    document.querySelector('.pc-window-close').click();   // the window's X: no Cancel beside it (slice 7 R1; UI PC 2 m5)
    await settle();
    assert.equal(current().loginPcId, 'lena_pc');
    assert.equal(fetches.at(-1), '/break_escape/games/9/container/lena_pc?foothold=jack_comms_port');
    assert.equal(landings.filter(l => l[1] === 'close').length, 0, 'no landing: the share went back to its desktop');
});

test('the inventory add from a mapped share carries source_pc_id; from a share opened in the view, source_resource_id', async () => {
    setup();
    await openRemote();
    icon('Ledger-Archive').click();
    await settle();
    await current().takeItem(NOTE, icon('IT handover'), 'copy');
    assert.equal(adds.at(-1).sourcePcId, 'lena_pc');
    assert.equal(adds.at(-1).sourceResourceId, undefined);
    window.startContainerMinigame(viewShare(), null, false, true);
    await settle();
    assert.deepEqual(named('network_share_opened').at(-1), { resourceId: 'scanned_inbox', via: 'foothold', pcId: null, footholdId: 'jack_comms_port' });
    await current().takeItem(LETTER, icon('scan_0412'), 'copy');
    assert.equal(adds.at(-1).sourceResourceId, 'scanned_inbox');
    assert.equal(adds.at(-1).sourcePcId, undefined);
    assert.equal(adds.at(-1).transfer, 'copy');
    assert.deepEqual(current().offersTransfer(LETTER), true, 'a share from the view offers Open, Copy, Move');
});

test('a share opened from the view reports share/close to the trip when closed', async () => {
    setup();
    window.startContainerMinigame(viewShare(), null, false, true);
    await settle();
    document.querySelector('#minigame-close').click();   // the X: no Cancel beside it (slice 7 R1)
    assert.deepEqual(landings, [['share', 'close', {}]]);
});

test('a text file read from a remote desktop folder reopens that folder when the reader closes', async (t) => {
    if (!TextFileMinigame) { t.skip('text-file minigame did not load here'); return; }
    setup();
    await openRemote();
    icon('Ledger-Archive').click();
    await settle();
    current().openFileInPlace(NOTE);
    assert.deepEqual(landings.at(-1), ['desktop', 'item', { pcId: 'lena_pc', host: 'HB-FIN-02' }]);
    assert.ok(window.pendingContainerReturn, 'the share is recorded for the reader');
    window.MinigameFramework.startMinigame('text-file', null, { fileName: 'IT handover.txt', fileContent: 'A note.' });
    current().closeByPlayer();
    await new Promise(r => setTimeout(r, 80));
    await settle();
    assert.equal(current()?.containerItem?.scenarioData?.id, 'ledger_archive', 'back in the share');
    assert.equal(window.pendingContainerReturn, null);
});

test('a text file read from an ordinary container reopens its file list when the reader closes', async (t) => {
    if (!TextFileMinigame) { t.skip('text-file minigame did not load here'); return; }
    setup();
    window.returnToContainerAfterNotes = returnToContainerAfterNotes;
    window.startContainerMinigame({ scenarioData: { id: 'cabinet', name: 'Cabinet', type: 'safe', locked: false } }, null, false, false);
    await settle();
    current().handleInteractiveItem({ ...LETTER, takeable: false }, null);
    assert.equal(isNetworkScreenContainer(window.pendingContainerReturn.containerItem), false);
    window.MinigameFramework.startMinigame('text-file', null, { fileName: 'scan_0412.pdf', fileContent: 'A letter.' });
    current().closeByPlayer();
    await new Promise(r => setTimeout(r, 160));
    await settle();
    assert.equal(current()?.containerItem?.scenarioData?.id, 'cabinet', 'back in the cabinet');
    assert.equal(window.pendingContainerReturn, null, 'the return is spent');
    assert.equal(landings.length, 0, 'an ordinary container reports nothing');
});

test('a text file read from the world closes to the world, even with a stale container return', async (t) => {
    if (!TextFileMinigame) { t.skip('text-file minigame did not load here'); return; }
    setup();
    window.returnToContainerAfterNotes = returnToContainerAfterNotes;
    window.pendingContainerReturn = { containerItem: { scenarioData: { id: 'cabinet', name: 'Cabinet', type: 'safe' } },
        contents: [LETTER], isTakeable: false, npcOptions: null };
    window.MinigameFramework.startMinigame('text-file', null, { fileName: 'Wall notice.txt', fileContent: 'Not in the cabinet.' });
    window.MinigameFramework.endMinigame(false, null);
    await new Promise(r => setTimeout(r, 160));
    assert.equal(current(), null);
    assert.equal(window.pendingContainerReturn, null, 'the stale return is cleared');
});

test('the container return is dropped when something else opens before it', async (t) => {
    if (!TextFileMinigame) { t.skip('text-file minigame did not load here'); return; }
    setup();
    window.returnToContainerAfterNotes = returnToContainerAfterNotes;
    window.startContainerMinigame({ scenarioData: { id: 'cabinet', name: 'Cabinet', type: 'safe', locked: false } }, null, false, false);
    await settle();
    current().handleInteractiveItem({ ...LETTER, takeable: false }, null);
    window.MinigameFramework.startMinigame('text-file', null, { fileName: 'scan_0412.pdf', fileContent: 'A letter.' });
    current().closeByPlayer();
    window.MinigameFramework.startMinigame('phone', null, {});
    await new Promise(r => setTimeout(r, 160));
    assert.equal(current()?._sceneType, 'phone', 'the phone stays open');
    assert.equal(window.pendingContainerReturn, null);
});

// ── Lab UX review R1: M1 (only the player's own close goes back), M2 (an ended session), M4 ──
async function readFromCabinet() {
    window.returnToContainerAfterNotes = returnToContainerAfterNotes;
    window.startContainerMinigame({ scenarioData: { id: 'cabinet', name: 'Cabinet', type: 'safe', locked: false } }, null, false, false);
    await settle();
    current().handleInteractiveItem({ ...LETTER, takeable: false }, null);
    window.MinigameFramework.startMinigame('text-file', null, { fileName: 'scan_0412.pdf', fileContent: 'A letter.' });
}
const wait = (ms = 160) => new Promise(r => setTimeout(r, ms));

test('M1: a reader closed by a hit (complete(false)) or the knockout screen stays closed', async (t) => {
    if (!TextFileMinigame) { t.skip('text-file minigame did not load here'); return; }
    setup();
    await readFromCabinet();
    current().complete(false);            // what player-damage-interrupt.js and closeMinigameForKnockout do
    await wait(); await settle();
    assert.equal(current(), null, 'a hit: the player is left in the world');
    assert.equal(window.pendingContainerReturn, null, 'and the return is cleared');
    setup();
    await readFromCabinet();
    window.MinigameFramework.forceCloseMinigame = function () { this.endMinigame(false, null); };
    window.MinigameFramework.forceCloseMinigame();   // a conversation starting, or the fallback close
    await wait(); await settle();
    assert.equal(current(), null, 'a forced close: the world');
});

test('M1: an own close followed by a hit, a knockout or a room change before the return stays in the world', async (t) => {
    if (!TextFileMinigame) { t.skip('text-file minigame did not load here'); return; }
    for (const [label, after] of [
        ['a hit in the gap', () => { window.lastPlayerHitAtWall = () => Date.now(); }],
        ['knocked out', () => { window.playerIsKnockedOut = () => true; }],
        ['another room', () => { window.currentPlayerRoom = 'corridor'; }]
    ]) {
        setup();
        window.currentPlayerRoom = 'office';
        await readFromCabinet();
        current().closeByPlayer();
        after();
        await wait(); await settle();
        assert.equal(current(), null, label);
        assert.equal(window.pendingContainerReturn, null, `${label}: the return is cleared`);
        delete window.lastPlayerHitAtWall; delete window.playerIsKnockedOut; delete window.currentPlayerRoom;
    }
    // The same close with none of them: back in the cabinet
    setup();
    await readFromCabinet();
    current().closeByPlayer();
    await wait(); await settle();
    assert.equal(current()?.containerItem?.scenarioData?.id, 'cabinet');
});

const localDesktop = () => ({ scenarioData: { id: 'dana_pc', name: "Dana's PC", type: 'pc', lockType: 'login', locked: true } });

test('M4: Open from the transfer dialog on a local sign-in desktop returns to the desktop', async (t) => {
    if (!TextFileMinigame) { t.skip('text-file minigame did not load here'); return; }
    setup();
    window.returnToContainerAfterNotes = returnToContainerAfterNotes;
    await sessions.signIn('dana_pc', 'dana', 'x');
    window.startContainerMinigame(localDesktop(), null, false, true);
    await settle();
    current().openFileInPlace(NOTE);
    assert.ok(window.pendingContainerReturn, 'the desktop is recorded for the reader');
    window.MinigameFramework.startMinigame('text-file', null, { fileName: 'IT handover.txt', fileContent: 'A note.' });
    current().closeByPlayer();
    await wait(); await settle();
    assert.equal(current()?.containerItem?.scenarioData?.id, 'dana_pc', 'back on the desktop');
});

test('R1 n2: cameFrom matches the file by id when it has one, so a world file with the same name does not go back', (t) => {
    if (!TextFileMinigame) { t.skip('text-file minigame did not load here'); return; }
    const back = { containerItem: { scenarioData: { id: 'cabinet' } }, contents: [LETTER] };
    assert.equal(TextFileMinigame.cameFrom(back, 'scan_0412.pdf', 'inbox_letter'), true, 'the same file');
    assert.equal(TextFileMinigame.cameFrom(back, 'scan_0412.pdf', 'lobby_scan'), false, 'another file, same name');
    assert.equal(TextFileMinigame.cameFrom(back, 'scan_0412.pdf'), true, 'no id: by name, as before');
    assert.equal(TextFileMinigame.cameFrom(null, 'scan_0412.pdf', 'inbox_letter'), false);
});

test('slice 2: cameFrom with a pager session matches a file taken at open (no longer in contents)', (t) => {
    if (!TextFileMinigame) { t.skip('text-file minigame did not load here'); return; }
    const pager = { key: 'p1' };
    const back = { containerItem: { scenarioData: { id: 'cabinet' } }, contents: [], readerItemId: 'inbox_letter', pager };
    assert.equal(TextFileMinigame.cameFrom(back, 'scan_0412.pdf', 'inbox_letter', pager), true);
    assert.equal(TextFileMinigame.cameFrom(back, 'scan_0412.pdf', 'lobby_scan', null), false, 'another file, no session');
    assert.equal(TextFileMinigame.cameFrom(back, 'scan_0412.pdf', 'lobby_scan', { key: 'p2' }), false, 'another session');
});

test('R2 n3: Open on a type with text but no reader (not a text file or readable note) arms no return', async (t) => {
    if (!TextFileMinigame) { t.skip('text-file minigame did not load here'); return; }
    setup();
    await sessions.signIn('dana_pc', 'dana', 'x');
    window.startContainerMinigame(localDesktop(), null, false, true);
    await settle();
    window.pendingContainerReturn = null;
    current().openFileInPlace({ id: 'memo_doc', type: 'document', name: 'memo.doc', takeable: true, text: 'A memo.' });
    assert.equal(window.pendingContainerReturn, null, 'no reader spends it, so none is armed');
    window.startContainerMinigame(localDesktop(), null, false, true);
    await settle();
    current().openFileInPlace({ id: 'memo_note', type: 'notes', name: 'Memo', takeable: true, readable: true, text: 'A memo.' });
    assert.ok(window.pendingContainerReturn, 'a readable note opens the notes viewer, which spends it');
});

test('M2: a session that ended while the file was open closes to the world with its message, never the sign-in screen', async (t) => {
    if (!TextFileMinigame) { t.skip('text-file minigame did not load here'); return; }
    setup();
    window.returnToContainerAfterNotes = returnToContainerAfterNotes;
    const alerts = [];
    window.gameAlert = (...a) => alerts.push(a[0]);
    const signIns = [];
    window.openLoginSignIn = (l) => signIns.push(l);
    await sessions.signIn('dana_pc', 'dana', 'x');
    window.startContainerMinigame(localDesktop(), null, false, true);
    await settle();
    current().openFileInPlace(NOTE);
    window.MinigameFramework.startMinigame('text-file', null, { fileName: 'IT handover.txt', fileContent: 'A note.' });
    await sessions.displaced('dana_pc', 'Dana');   // Dana sits down while the file is open
    current().closeByPlayer();
    await wait(); await settle();
    assert.equal(current(), null, 'the world, not the desktop');
    assert.deepEqual(signIns, [], 'never the sign-in screen');
    assert.ok(alerts.includes('Dana has signed in at this PC'), 'the message the desktop would have shown');
    assert.equal(sessions.takeEndedMessage('dana_pc'), null, 'shown once');
});

test('M2: a reopened desktop whose fetch answers 403 closes to the world, not to the sign-in screen', async (t) => {
    if (!TextFileMinigame) { t.skip('text-file minigame did not load here'); return; }
    setup();
    window.returnToContainerAfterNotes = returnToContainerAfterNotes;
    const signIns = [];
    window.openLoginSignIn = (l) => signIns.push(l);
    await sessions.signIn('dana_pc', 'dana', 'x');
    window.startContainerMinigame(localDesktop(), null, false, true);
    await settle();
    current().openFileInPlace(NOTE);
    window.MinigameFramework.startMinigame('text-file', null, { fileName: 'IT handover.txt', fileContent: 'A note.' });
    const realFetch = window.fetch;
    window.fetch = globalThis.fetch = async () => ({ ok: false, status: 403, statusText: 'Forbidden', json: async () => ({}) });
    current().closeByPlayer();
    await wait(); await settle(); await wait(80);
    window.fetch = globalThis.fetch = realFetch;
    assert.equal(current(), null);
    assert.deepEqual(signIns, [], 'no sign-in screen from a return');
    assert.equal(sessions.has('dana_pc'), false, 'the local copy is dropped');
});

test('a locked folder opened below a network screen carries its parent, and reopens it on Close (R3-M1)', async () => {
    setup();
    await openRemote();
    icon('Ledger-Archive').click();
    await settle();
    const share = current().containerItem;
    current().handleInteractiveItem(YEAR_END, null);
    const stand = interactions.at(-1);
    assert.equal(stand.parentLockable, share);
    assert.equal(stand.sourcePcId, 'lena_pc');
    assert.equal(networkScreenKind(stand), 'desktop');
    // The PIN screen opened the folder with the same stand-in
    window.startContainerMinigame({ ...stand, scenarioData: { ...YEAR_END, locked: false } }, null, false, true);
    await settle();
    assert.equal(window.pendingContainerReturn, null, 'a stale return is cleared when a container opens');
    document.querySelector('#minigame-close').click();   // the X: no Cancel beside it (slice 7 R1)
    await settle();
    assert.equal(current().containerItem, share, 'back in the share');
});

test('a folder below a share from the view is a share screen; an ordinary nested folder is no network screen', () => {
    setup();
    const share = viewShare();
    assert.equal(networkScreenKind({ scenarioData: { id: 'f' }, sourceResourceId: 'scanned_inbox', parentLockable: share }), 'share');
    assert.equal(networkScreenKind({ scenarioData: { id: 'f' }, sourcePcId: 'sam_pc' }), null);
    assert.equal(isNetworkScreenContainer({ scenarioData: { id: 'f' } }), false);
});

// A stand-in lock screen (the PIN pad): it ends as base-minigame's complete() does, emitting
// minigame_completed or minigame_failed before the framework ends it.
function openPinPad() {
    return window.MinigameFramework.startMinigame('pin', null, { title: 'PIN' });
}
function endPinPad(success) {
    window.eventDispatcher.emit(success ? 'minigame_completed' : 'minigame_failed', { minigameName: 'PinMinigame', success });
    window.MinigameFramework.endMinigame(success, null);
}

test('a cancelled PIN pad on a folder in a mapped share returns to the share, with no stale return (review R1 M1)', async () => {
    setup();
    await openRemote();
    icon('Ledger-Archive').click();
    await settle();
    const share = current().containerItem;
    window.handleObjectInteraction = (sprite) => { interactions.push(sprite); openPinPad(); };
    current().handleInteractiveItem(YEAR_END, null);
    assert.equal(current()._sceneType, 'pin', 'the PIN pad is open');
    assert.equal(networkReturnArmed(), true);
    await settle();
    assert.equal(current()._sceneType, 'pin', 'the pad is not covered while open');
    endPinPad(false);
    await settle();
    assert.equal(current()?.containerItem, share, 'back in the share');
    assert.equal(window.pendingContainerReturn, null, 'the return is spent');
    assert.equal(networkReturnArmed(), false);
});

test('a cancelled PIN pad on a folder in a share from the view returns to that share; a world text file afterwards closes to the world', async (t) => {
    setup();
    window.startContainerMinigame(viewShare(), null, false, true);
    await settle();
    window.handleObjectInteraction = (sprite) => { interactions.push(sprite); openPinPad(); };
    current().handleInteractiveItem({ ...YEAR_END }, null);
    assert.deepEqual(landings.at(-1), ['share', 'item', {}], 'the share handed over');
    endPinPad(false);
    await settle();
    assert.equal(current()?.containerItem?.scenarioData?.id, 'scanned_inbox', 'back in the share');
    assert.equal(current().shareFolder, true, 'in its folder window layout (slice 2a)');
    assert.equal(window.pendingContainerReturn, null);
    if (!TextFileMinigame) { t.skip('text-file minigame did not load here'); return; }
    window.MinigameFramework.endMinigame(false, null);
    await settle();
    window.MinigameFramework.startMinigame('text-file', null, { fileName: 'memo.txt', fileContent: 'A memo in a room.' });
    window.MinigameFramework.endMinigame(false, null);
    await new Promise(r => setTimeout(r, 80));
    assert.equal(current(), null, 'the world text file closes to the world');
});

test('a key-locked folder without the key (an alert, no minigame) returns to the remote desktop at once', async () => {
    setup();
    await openRemote();
    const desktop = current().containerItem;
    window.handleObjectInteraction = (sprite) => { interactions.push(sprite); /* the "Requires key" alert only */ };
    current().handleInteractiveItem({ id: 'hr_folder', type: 'safe', name: 'HR', locked: true, lockType: 'key' }, null);
    assert.equal(current(), null);
    await settle();
    assert.equal(current()?.containerItem, desktop, 'back on the desktop');
    assert.equal(window.pendingContainerReturn, null);
    assert.equal(networkReturnArmed(), false);
});

test('a PIN pad that unlocks its folder hands over to the folder, not back to the share', async () => {
    setup();
    await openRemote();
    icon('Ledger-Archive').click();
    await settle();
    const share = current().containerItem;
    window.handleObjectInteraction = (sprite) => { interactions.push(sprite); openPinPad(); };
    current().handleInteractiveItem(YEAR_END, null);
    const stand = interactions.at(-1);
    endPinPad(true);
    await settle();
    assert.equal(current(), null, 'nothing is reopened while the unlock opens its folder');
    assert.equal(networkReturnArmed(), true);
    window.startContainerMinigame({ ...stand, scenarioData: { ...YEAR_END, locked: false } }, null, false, true);
    await settle();
    assert.equal(networkReturnArmed(), false, 'the folder opening spends the return');
    assert.equal(current().containerItem.scenarioData.id, 'ledger_yearend');
    document.querySelector('#minigame-close').click();   // the X: no Cancel beside it (slice 7 R1)
    await settle();
    assert.equal(current().containerItem, share, 'and its Close is back in the share');
});

test('a hand-over from an ordinary container comes back to it on the player\'s own cancel, never on a forced close', async () => {
    for (const byPlayer of [true, false]) {
        setup();
        window.startContainerMinigame({ scenarioData: { id: 'cabinet', name: 'Cabinet', type: 'safe', locked: false } }, null, false, false);
        await settle();
        const cabinet = current().containerItem;
        window.handleObjectInteraction = (sprite) => {
            interactions.push(sprite);
            openPinPad();
            current().params = { ...current().params, lockable: sprite };
        };
        current().handleInteractiveItem({ ...YEAR_END }, null);
        assert.equal(networkReturnArmed(), true);
        await settle();
        assert.equal(current()._sceneType, 'pin', 'the pad is not covered while open');
        current().closedByPlayer = byPlayer;
        endPinPad(false);
        await settle();
        if (byPlayer) {
            assert.equal(current()?.containerItem, cabinet, 'back in the cabinet');
            assert.ok(!current().desktopMode, 'in its room layout');
        } else {
            assert.equal(current(), null, 'a hit stays in the world');
        }
        assert.equal(window.pendingContainerReturn, null, 'the return is spent');
        assert.equal(networkReturnArmed(), false);
    }
});

test('a note read from a share from the view is added with its share; the share comes back in its own layout (review R1 minor 4)', async () => {
    setup();
    window.startContainerMinigame(viewShare(), null, false, true);
    await settle();
    const memo = { id: 'memo', type: 'notes', name: 'Memo', readable: true, takeable: true, text: 'A memo.' };
    current().handleInteractiveItem(memo, null);
    assert.equal(window.pendingContainerReturn.sourceExtras.sourceResourceId, 'scanned_inbox');
    window.addToInventory = (sprite) => adds.push(sprite);
    window.expectPanelWithin = () => {};
    returnToContainerAfterNotes();
    await settle();
    assert.equal(adds.at(-1).sourceResourceId, 'scanned_inbox');
    assert.equal(current()?.containerItem?.scenarioData?.id, 'scanned_inbox');
    assert.equal(current().shareFolder, true, 'the folder window again (slice 2a)');
    assert.ok(document.querySelector('.share-folder-window'));
});

// The jsdom mock above ends a minigame as minigame-manager.js does today; this one drives a
// trip through the real manager (and base-minigame's complete()), so the two cannot drift
// apart unnoticed (review R1 minor 5).
test('through the real minigame manager: desktop, share, a cancelled PIN pad, back to the share, its Close back to the desktop', async () => {
    setup();
    const { MinigameFramework: MF } = await imp('minigames/framework/minigame-manager.js');
    const { MinigameScene } = await imp('minigames/framework/base-minigame.js');
    class PinPad extends MinigameScene {}
    MF.registeredScenes = {};
    MF.registerScene = MF.registerScene || function (t, C) { this.registeredScenes[t] = C; };
    MF.registeredScenes.container = ContainerMinigame;
    MF.registeredScenes.pin = PinPad;
    MF.currentMinigame = null;
    MF.mainGameScene = {};
    window.resumeKeyboardInput = () => {};
    window.pauseKeyboardInput = () => {};
    window.MinigameFramework = MF;
    try {
        await openRemote();
        const desktop = current().containerItem;
        icon('Ledger-Archive').click();
        await settle();
        const share = current().containerItem;
        assert.equal(share.scenarioData.id, 'ledger_archive');
        window.handleObjectInteraction = (sprite) => { interactions.push(sprite); MF.startMinigame('pin', null, { title: 'PIN' }); };
        current().handleInteractiveItem(YEAR_END, null);
        assert.ok(current() instanceof PinPad);
        current().complete(false); // the pad's Close
        await settle();
        assert.equal(current()?.containerItem, share, 'back in the share');
        assert.equal(window.pendingContainerReturn, null);
        current().complete(false); // the share's Close
        await settle();
        assert.equal(current()?.containerItem?.scenarioData?.id, desktop.scenarioData.id, 'back on the desktop');
        assert.equal(named('minigame_failed').length, 4, 'desktop, share, pad and share each ended once');
    } finally {
        if (MF.currentMinigame) MF.endMinigame(false, null);
    }
});

// Review R3 nit 2: a desktop left open when its PC is switched off closes, and so does a share
// opened from it; the session is kept. At the keyboard: "This PC is off."; remotely: not_responding.
const samDesktop = () => ({ scenarioData: { id: 'sam_pc', name: "Sam's PC", type: 'pc', lockType: 'login', locked: true,
    offWhen: 'sam_pc_off' } });

function switchSamOff() {
    window.gameState.globalVariables.sam_pc_off = true;
    window.eventDispatcher.emit('global_variable_changed:sam_pc_off', { name: 'sam_pc_off', value: true, oldValue: false });
}

test('a keyboard desktop open when its PC goes off closes with "This PC is off." and keeps the session', async () => {
    setup();
    const alerts = [];
    window.gameAlert = (...a) => alerts.push(a);
    window.gameState = { globalVariables: { sam_pc_off: false } };
    await sessions.signIn('sam_pc', 'sokafor', 'x');
    window.startContainerMinigame(samDesktop(), null, false, true);
    await settle();
    assert.equal(current()?.loginPcId, 'sam_pc');
    window.eventDispatcher.emit('global_variable_changed:sam_pc_off', { name: 'sam_pc_off', value: false });
    assert.equal(current()?.loginPcId, 'sam_pc', 'a change that leaves it on keeps it open');
    switchSamOff();
    await settle();
    assert.equal(current(), null, 'the desktop closed');
    assert.deepEqual(alerts.map(a => a[0]), ['This PC is off.']);
    assert.ok(sessions.get('sam_pc'), 'the session is kept');
});

test('a share opened from that desktop closes too when the PC goes off', async () => {
    setup();
    const alerts = [];
    window.gameAlert = (...a) => alerts.push(a);
    window.gameState = { globalVariables: { sam_pc_off: false } };
    await sessions.signIn('sam_pc', 'sokafor', 'x');
    window.startContainerMinigame(samDesktop(), null, false, true);
    await settle();
    icon('Scanned-Inbox').click();
    await settle();
    assert.equal(current().containerItem.scenarioData.id, 'scanned_inbox');
    switchSamOff();
    await settle();
    assert.equal(current(), null, 'the share closed rather than stay open on an off PC');
    assert.deepEqual(alerts.map(a => a[0]), ['This PC is off.']);
});

test('a share clicked on a desktop whose PC is already off says "This PC is off.", not a load error', async () => {
    setup();
    const alerts = [];
    window.gameAlert = (...a) => alerts.push(a);
    window.gameState = { globalVariables: { sam_pc_off: false } };
    await sessions.signIn('sam_pc', 'sokafor', 'x');
    window.startContainerMinigame(samDesktop(), null, false, true);
    await settle();
    // The global changed with no event (a server-side or silent write), and the share is refused
    window.gameState.globalVariables.sam_pc_off = true;
    const saved = ANSWERS.scanned_inbox;
    delete ANSWERS.scanned_inbox;
    try {
        icon('Scanned-Inbox').click();
        await settle();
    } finally { ANSWERS.scanned_inbox = saved; }
    assert.equal(current(), null);
    assert.deepEqual(alerts.map(a => a[0]), ['This PC is off.'], 'no "Could not load container contents"');
});

// UX feedback slice 2a (main3-05, main3-08): a share icon on a desktop shows the share's name
// only, with the UNC path in its tooltip; a share opens as a folder window (title bar with the
// UNC path, a file list, no wallpaper) whose header picture is the folder icon, never the
// missing network_share.png; Close still goes back the way it came.
const { shareLabelParts, containerImageUrl, SHARE_ICON } = await imp('minigames/container/container-item-image.js');

test('slice 2a: shareLabelParts splits "Name (\\\\HOST\\Name)"; a bare name has no path', () => {
    assert.deepEqual(shareLabelParts('Ledger-Archive (\\\\HB-FS01\\Ledger-Archive)'), { name: 'Ledger-Archive', unc: '\\\\HB-FS01\\Ledger-Archive' });
    assert.deepEqual(shareLabelParts('Scanned-Inbox'), { name: 'Scanned-Inbox', unc: null });
    assert.deepEqual(shareLabelParts('Notes (old)'), { name: 'Notes (old)', unc: null });
    assert.deepEqual(shareLabelParts(undefined), { name: '', unc: null });
});

test('slice 2a: a share icon on a remote desktop shows the name only, its UNC path in the tooltip', async () => {
    setup();
    await openRemote();
    const el = document.querySelector('.desktop-icon[data-resource-id="ledger_archive"]');
    assert.ok(el, 'the share icon is drawn');
    assert.equal(el.querySelector('.desktop-icon-label').textContent, 'Ledger-Archive');
    assert.equal(el.title, '\\\\HB-FS01\\Ledger-Archive');
    assert.equal(el.querySelector('img').getAttribute('src'), SHARE_ICON);
});

test('slice 2a: the share header picture is the folder icon, never network_share.png', async () => {
    assert.equal(containerImageUrl({ scenarioData: { type: 'network_share' }, name: 'network_share' }, (d) => d.type), SHARE_ICON);
    assert.equal(containerImageUrl({ scenarioData: { type: 'network_share', iconImage: '/x.png' } }, (d) => d.type), '/x.png');
    setup();
    await openRemote();
    icon('Ledger-Archive').click();
    await settle();
    // In the PC monitor (UX slice 2c) the folder icon is the window's title bar icon
    const icon2 = document.querySelector('.pc-monitor .share-folder-titlebar img.share-folder-icon');
    assert.equal(icon2.getAttribute('src'), SHARE_ICON);
    assert.doesNotMatch(document.body.innerHTML, /network_share\.png/);
});

test('slice 2a: a mapped share opens as a folder window: UNC title bar, file list, no wallpaper', async () => {
    setup();
    await openRemote();
    icon('Ledger-Archive').click();
    await settle();
    const m = current();
    assert.equal(m.shareFolder, true);
    assert.equal(m.desktopMode, false);
    assert.ok(document.querySelector('.desktop-wallpaper') === null, 'no wallpaper');
    assert.ok(document.querySelector('.container-monitor-bezel') === null, 'no old desktop bezel');
    // The folder window fills the screen of the one PC monitor frame (UX slice 2c)
    assert.ok(document.querySelector('.pc-monitor .pc-monitor-screen .share-folder-window'), 'the folder window on the monitor screen');
    assert.ok(document.querySelector('.desktop-icons') === null, 'no desktop icons');
    assert.equal(document.querySelector('.share-folder-path').textContent, '\\\\HB-FS01\\Ledger-Archive');
    const files = [...document.querySelectorAll('.share-folder-files .container-content-label')].map(el => el.textContent);
    assert.deepEqual(files, ['IT handover.txt', 'Year-end']);
    icon('IT handover').querySelector('img').click();
    assert.ok(document.querySelector('.share-folder-window .desktop-transfer-dialog'), 'Copy / Move opens inside the folder window');
});

test('slice 2a: a share from a local desktop closes back to that desktop (parentLockable kept)', async () => {
    setup();
    await sessions.signIn('sam_pc', 'sokafor', 'x');
    const desk = { scenarioData: { id: 'sam_pc', name: "Sam's PC", type: 'pc', lockType: 'login', locked: true } };
    window.startContainerMinigame(desk, null, false, true);
    await settle();
    icon('Scanned-Inbox').click();
    await settle();
    assert.equal(current().shareFolder, true);
    assert.equal(current().parentLockable, desk);
    // The window's X closes it (slice 7: no Cancel beside the X; UI PC 2 m5: the window's own X)
    document.querySelector('.pc-window-close').click();
    await settle();
    assert.equal(current().loginPcId, 'sam_pc', 'back on the local desktop');
    assert.equal(current().desktopMode, true);
    assert.equal(fetches.at(-1), '/break_escape/games/9/container/sam_pc');
});

test('UI PC 2 m5: a share window has the reader\'s X (E08); the window X closes the share, the bezel X closes the PC', async () => {
    setup();
    await sessions.signIn('sam_pc', 'sokafor', 'x');
    const desk = { scenarioData: { id: 'sam_pc', name: "Sam's PC", type: 'pc', lockType: 'login', locked: true } };
    window.startContainerMinigame(desk, null, false, true);
    await settle();
    icon('Scanned-Inbox').click();
    await settle();
    const winX = document.querySelector('.share-folder-titlebar > .pc-window-close');
    assert.ok(winX, 'the X is in the share window\'s title bar');
    assert.equal(winX.getAttribute('aria-label'), 'Close folder');
    // Esc does what the window X does: back to the desktop
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await settle();
    assert.equal(current().loginPcId, 'sam_pc', 'Esc goes back to the desktop');
    // The bezel X from a share closes the PC: the desktop does not reopen
    icon('Scanned-Inbox').click();
    await settle();
    const before = fetches.length;
    document.querySelector('#minigame-close').click();
    await settle();
    assert.equal(current(), null, 'the PC is closed');
    assert.equal(fetches.length, before, 'nothing reopened');
});

test('UI PC 2 m5: the bezel X on a share from a remote desktop lands the trip, the window X returns to the desktop', async () => {
    setup();
    await openRemote();
    icon('Ledger-Archive').click();
    await settle();
    const before = landings.length;
    document.querySelector('#minigame-close').click();
    await settle();
    assert.equal(current(), null, 'no desktop reopened');
    assert.ok(landings.slice(before).some(l => l[1] === 'close'), 'the trip lands as a close');
});

test('slice 2a: a share from a remote desktop closes back to the remote desktop', async () => {
    setup();
    await openRemote();
    icon('Ledger-Archive').click();
    await settle();
    assert.equal(current().shareFolder, true);
    document.querySelector('.pc-window-close').click();
    await settle();
    assert.equal(current().loginPcId, 'lena_pc');
    assert.ok(current().remote, 'the remote desktop again');
    assert.equal(fetches.at(-1), '/break_escape/games/9/container/lena_pc?foothold=jack_comms_port');
});

test('slice 2a: a share opened from the network view is a folder window too, and still reports share/close', async () => {
    setup();
    window.startContainerMinigame(viewShare(), null, false, true);
    await settle();
    assert.equal(current().shareFolder, true);
    assert.ok(document.querySelector('.share-folder-window'));
    document.querySelector('#minigame-close').click();
    assert.deepEqual(landings, [['share', 'close', {}]]);
});

// Slice 2a review R1: the header icon at a whole-number scale (M1), files drawn large on the
// white pane with no tooltip repeating their label (M2, m1), and the mapped share's header
// line names its host, as the network view's does (n3).
const { fitWholeScale } = await imp('minigames/container/container-item-image.js');

test('slice 2a R1: fitWholeScale draws at a whole-number scale, capped, centred by padding', () => {
    const fake = (w, h) => ({ naturalWidth: w, naturalHeight: h, complete: true, style: {}, dataset: {} });
    const folder = fake(26, 18);
    fitWholeScale(folder, 80, { maxScale: 2, pad: true });
    assert.deepEqual([folder.style.width, folder.style.height, folder.dataset.scale], ['52px', '36px', '2']);
    assert.equal(folder.style.padding, '22px 14px 22px 14px', 'centred in the 80px box');
    const glyph = fake(16, 16);
    fitWholeScale(glyph, 64);
    assert.deepEqual([glyph.style.width, glyph.dataset.scale], ['64px', '4'], 'a 16px glyph at x4');
    const big = fake(40, 27);
    fitWholeScale(big, 64);
    assert.equal(big.dataset.scale, '1', 'never a fraction: a 40px picture stays x1 in a 64px cell');
    const huge = fake(100, 100);
    fitWholeScale(huge, 64);
    assert.equal(huge.dataset.scale, '1', 'never below x1');
});

test('slice 2a R1: the folder window header icon is marked for x2; files carry no repeating tooltip; the header names the host', async () => {
    setup();
    await openRemote();
    icon('Ledger-Archive').click();
    await settle();
    // In the PC monitor (UX slice 2c) there is no header box: the icon is the title bar's
    assert.ok(document.querySelector('.container-image-section') === null, 'no header box on the monitor');
    assert.equal(document.querySelectorAll('.share-folder-files .container-content-tooltip').length, 0, 'no tooltip box to clip');
    for (const img of document.querySelectorAll('.share-folder-files .container-content-item')) {
        assert.equal(img.title, '', `${img.alt}: no title repeating the label`);
    }
    assert.equal(document.querySelector('.share-folder-status').textContent, 'A file share on HB-FS01.', 'the status bar names the host');
});

test('slice 2a R1: the folder window CSS fills the frame, with no tile fill and whole-pixel columns', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/container-minigame.css'), 'utf8');
    const rule = (sel) => {
        const at = css.indexOf(`\n${sel} {`);
        assert.ok(at >= 0, `${sel} rule present`);
        return css.slice(at, css.indexOf('}', at));
    };
    assert.match(rule('.share-folder-layout'), /height:\s*100%/);
    assert.match(rule('.container-minigame.share-folder'), /flex:\s*1 1 auto/, 'the window grows with the frame');
    const files = rule('.container-contents-grid.share-folder-files');
    assert.match(files, /max-height:\s*none/);
    assert.match(files, /background:\s*#ffffff/, 'the white pane');
    assert.match(files, /grid-template-columns:\s*repeat\(auto-fill, 160px\)/, 'fixed columns, no quarter pixels');
    const slot = rule('.share-folder-files .container-content-slot,\n.share-folder-files .container-content-slot:hover');
    assert.match(slot, /background:\s*transparent/, 'no grey tile');
    assert.match(rule('.container-image.share-header-icon'), /width:\s*52px;\s*height:\s*36px;\s*padding:\s*22px 14px;/);
});

// UX slice 2a R2: the X on a lock screen opened from a sign-in desktop at the keyboard (Ian's
// archive password) goes back to that desktop, as a share's Close does. Only the player's own
// close: a forced close (a hit, too many wrong passwords) stays in the world.
const ARCHIVE = { id: 'ian_archive', type: 'zip_archive', name: 'Old configs.zip', takeable: false, locked: true, lockType: 'password' };
async function openLocalDesk() {
    await sessions.signIn('sam_pc', 'sokafor', 'x');
    const desk = { scenarioData: { id: 'sam_pc', name: "Sam's PC", type: 'pc', lockType: 'login', locked: true } };
    window.startContainerMinigame(desk, null, false, true);
    await settle();
    window.handleObjectInteraction = (sprite) => { interactions.push(sprite); openPinPad(); };
    return desk;
}
function closeLockScreen({ byPlayer }) {
    const m = current();
    if (byPlayer) m.closedByPlayer = true;
    window.eventDispatcher.emit('minigame_failed', { minigameName: 'PasswordMinigame', success: false });
    window.MinigameFramework.endMinigame(false, null);
}

test('R2: the X on an archive password from a local sign-in desktop returns to that desktop', async () => {
    setup();
    const desk = await openLocalDesk();
    current().handleInteractiveItem({ ...ARCHIVE }, null);
    assert.equal(current()._sceneType, 'pin', 'the lock screen is open');
    assert.equal(networkReturnArmed(), true);
    closeLockScreen({ byPlayer: true });
    await settle();
    assert.equal(current()?.containerItem, desk, 'back on the desktop it was opened from');
    assert.equal(current().loginPcId, 'sam_pc');
    assert.equal(current().desktopMode, true);
    assert.equal(window.pendingContainerReturn, null, 'the return is spent');
    assert.equal(networkReturnArmed(), false);
});

test('R2: a forced close of that lock screen (not the player) stays in the world, with no stale return', async () => {
    setup();
    await openLocalDesk();
    current().handleInteractiveItem({ ...ARCHIVE }, null);
    closeLockScreen({ byPlayer: false });
    await settle();
    assert.equal(current(), null, 'the world');
    assert.equal(window.pendingContainerReturn, null);
    assert.equal(networkReturnArmed(), false);
});

test('R2: an archive password that unlocks hands over to the archive, not back to the desktop', async () => {
    setup();
    await openLocalDesk();
    current().handleInteractiveItem({ ...ARCHIVE }, null);
    const stand = interactions.at(-1);
    endPinPad(true);
    await settle();
    assert.equal(current(), null, 'nothing reopened while the unlock opens the archive');
    window.startContainerMinigame({ ...stand, scenarioData: { ...ARCHIVE, locked: false } }, null, false, false);
    await settle();
    assert.equal(networkReturnArmed(), false, 'the archive opening spends the return');
    assert.equal(current().containerItem.scenarioData.id, 'ian_archive');
});

// UX slice 2a R3 m5: once the archive has opened, nothing is left pending for the desktop, so
// closing the archive and then the Notes later stays in the world
test('R3 m5: after an archive unlock, closing it and then the Notes does not reopen the desktop', async () => {
    setup();
    await openLocalDesk();
    current().handleInteractiveItem({ ...ARCHIVE }, null);
    assert.equal(window.pendingContainerReturn?.pcDesktopReturn, true, 'the desktop return is marked');
    const stand = interactions.at(-1);
    endPinPad(true);
    await settle();
    window.startContainerMinigame({ ...stand, scenarioData: { ...ARCHIVE, locked: false } }, null, false, false);
    await settle();
    assert.equal(current().containerItem.scenarioData.id, 'ian_archive');
    assert.equal(window.pendingContainerReturn, null, 'nothing pending once the archive is open');
    // the archive's own Close: the player's own close lands back on the desktop it came from
    current().closedByPlayer = true;
    window.MinigameFramework.endMinigame(false, null);
    await settle();
    assert.equal(current()?.containerItem?.scenarioData?.id, 'sam_pc', 'the desktop is back');
    assert.ok(icon('Scanned-Inbox'), 'the desktop view is drawn (its icons), not the sign-in screen');
    assert.equal(current().desktopMode, true);
    assert.equal(window.pendingContainerReturn, null, 'and nothing is left pending');
    // the desktop closes (a forced close), then the Notes, opened and closed later from the world
    window.MinigameFramework.endMinigame(false, null);
    await settle();
    returnToContainerAfterNotes();
    await settle();
    assert.equal(current(), null, 'no desktop reopens from nowhere');
});

// eh/pc-return-friction fix 2: the folder's own X goes back to the desktop; a forced close and
// the whole-PC bezel X do not
test('fix2: an unlocked desktop folder closes back to its desktop only on the player\'s own close', async () => {
    for (const how of ['player', 'forced']) {
        setup();
        await openLocalDesk();
        current().handleInteractiveItem({ ...ARCHIVE }, null);
        const stand = interactions.at(-1);
        endPinPad(true);
        await settle();
        window.startContainerMinigame({ ...stand, scenarioData: { ...ARCHIVE, locked: false } }, null, false, false);
        await settle();
        assert.equal(current().desktopBack?.scenarioData?.id, 'sam_pc', 'the folder remembers its desktop');
        if (how === 'player') current().closedByPlayer = true;
        window.MinigameFramework.endMinigame(false, null);
        await settle();
        if (how === 'player') assert.equal(current()?.containerItem?.scenarioData?.id, 'sam_pc', 'X returns to the desktop');
        else assert.equal(current(), null, 'a forced close stays in the world');
    }
    setup();
    await openLocalDesk();
    current().handleInteractiveItem({ ...ARCHIVE }, null);
    const stand = interactions.at(-1);
    endPinPad(true);
    await settle();
    window.startContainerMinigame({ ...stand, scenarioData: { ...ARCHIVE, locked: false } }, null, false, false);
    await settle();
    current().closedByPlayer = true;
    current().closeWholePc = true;
    window.MinigameFramework.endMinigame(false, null);
    await settle();
    assert.equal(current(), null, 'the bezel X closes the whole PC');
});

// eh/pc-return-friction fix 3: a folder on a relay or route desktop returns through its own route
// (the session is re-checked), the raw reopen keeps fromReturn and takeable, the last note goes
// straight to the desktop
async function openFolderFromDesk(folderId) {
    current().handleInteractiveItem({ ...ARCHIVE, id: folderId }, null);
    const stand = interactions.at(-1);
    endPinPad(true);
    await settle();
    window.startContainerMinigame({ ...stand, scenarioData: { ...ARCHIVE, id: folderId, locked: false } }, null, false, false);
    await settle();
    return current();
}

async function openHeldDesk(pcId, session, remote) {
    sessions.sessions.set(pcId, { npcId: 'rt', username: 'u', displayName: 'U', via: 'credential', ...session });
    const desk = { scenarioData: { id: pcId, name: 'Desk PC', type: 'pc', lockType: 'login', locked: true, remote } };
    window.startContainerMinigame(desk, null, false, true);
    await settle();
    window.handleObjectInteraction = (sprite) => { interactions.push(sprite); openPinPad(); };
    return desk;
}

test('fix3: a folder on a relay desktop closes through openRelayDesktop, not a raw reopen of the stale desktop', async () => {
    setup();
    const opened = [];
    window.openRelayDesktop = (pcId) => { opened.push(pcId); return true; };
    await openHeldDesk('relay_pc', { relay: true, host: 'HB-FIN-02' }, { relay: true });
    assert.equal(current().relay?.relay, true, 'the relay desktop is open');
    const folder = await openFolderFromDesk('zip_one');
    assert.equal(folder.desktopBack, null, 'a relay desktop is not a plain local one: no raw return');
    folder.closedByPlayer = true;
    window.MinigameFramework.endMinigame(false, null);
    await settle();
    assert.deepEqual(opened, ['relay_pc'], 'the relay route reopens it, with the session re-checked');
    assert.equal(current(), null, 'no stale desktop opened beside it');
});

test('fix3: a folder on a desktop reached from another desktop closes through openFromDesktop', async () => {
    setup();
    const opened = [];
    window.openFromDesktop = (pcId, fromPcId) => { opened.push([pcId, fromPcId]); return true; };
    await openHeldDesk('route_pc', { remote: true, footholdId: null, fromPcId: 'lena_pc', fromHost: 'HB-FIN-02', host: 'HB-FIN-03' },
        { fromPcId: 'lena_pc', fromHost: 'HB-FIN-02' });
    assert.equal(current().fromRoute?.fromPcId, 'lena_pc', 'the route desktop is open');
    const folder = await openFolderFromDesk('zip_one');
    assert.equal(folder.desktopBack, null, 'a route desktop is not a plain local one: no raw return');
    folder.closedByPlayer = true;
    window.MinigameFramework.endMinigame(false, null);
    await settle();
    assert.deepEqual(opened, [['route_pc', 'lena_pc']]);
    assert.equal(current(), null, 'no stale desktop opened beside it');
});

test('fix3: the raw reopen of a local desktop keeps fromReturn and its takeable flag, and its own close goes to the world', async () => {
    setup();
    await sessions.signIn('sam_pc', 'sokafor', 'x');
    const desk = { scenarioData: { id: 'sam_pc', name: "Sam's PC", type: 'pc', lockType: 'login', locked: true } };
    window.startContainerMinigame(desk, null, true, true);
    await settle();
    window.handleObjectInteraction = (sprite) => { interactions.push(sprite); openPinPad(); };
    const folder = await openFolderFromDesk('zip_one');
    assert.equal(folder.desktopBack, desk);
    folder.closedByPlayer = true;
    window.MinigameFramework.endMinigame(false, null);
    await settle();
    assert.equal(current()?.containerItem, desk, 'back on the desktop');
    const params = started.at(-1)[1];
    assert.equal(params.fromReturn, true, 'an ended session shows "Signed out", never the sign-in screen');
    assert.equal(params.isTakeable, true, 'the takeable flag it was opened with');
    // The loop case: the reopened desktop's own player close ends in the world
    current().closedByPlayer = true;
    window.MinigameFramework.endMinigame(false, null);
    await settle();
    assert.equal(current(), null, 'the desktop closes to the world, not back to itself');
});

test('fix3: the last note of a desktop folder goes straight to the desktop; an earlier note reopens the folder', async () => {
    setup();
    await openLocalDesk();
    // two notes: the first reopens the folder
    let folder = await openFolderFromDesk('zip_two');
    window.handleObjectInteraction = (sprite) => interactions.push(sprite);
    folder.handleInteractiveItem(folder.contents[0], null);
    returnToContainerAfterNotes();
    await settle();
    assert.equal(current()?.containerItem?.scenarioData?.id, 'zip_two', 'a note is left: the folder reopens');
    assert.equal(started.at(-1)[1].desktopBack?.scenarioData?.id, 'sam_pc', 'still closing back to the desktop');
    // the second (last) note: the desktop, once (the real server drops the note already taken)
    current().contents.splice(0, current().contents.length - 1);
    current().handleInteractiveItem(current().contents[0], null);
    returnToContainerAfterNotes();
    await settle();
    assert.equal(current()?.containerItem?.scenarioData?.id, 'sam_pc', 'no empty folder in between');
    assert.equal(started.at(-1)[1].fromReturn, true);
    // one close from here ends in the world
    current().closedByPlayer = true;
    window.MinigameFramework.endMinigame(false, null);
    await settle();
    assert.equal(current(), null);
});

test('fix3: the last note of a desktop folder with the session ended shows "Signed out" and stays in the world', async () => {
    setup();
    const alerts = [];
    await openLocalDesk();
    const folder = await openFolderFromDesk('zip_one');
    window.handleObjectInteraction = (sprite) => interactions.push(sprite);
    folder.handleInteractiveItem(folder.contents[0], null);
    window.gameAlert = (...a) => alerts.push(a);
    sessions.sessions.delete('sam_pc');
    returnToContainerAfterNotes();
    await settle();
    assert.equal(current(), null, 'the world');
    assert.equal(alerts.at(-1)?.[0], 'Signed out');
});

test('fix2: the share window\'s post-it add speaks in its own message line, not a toast', async () => {
    setup();
    const said = []; const toasts = [];
    window.announceNoteAdded = (n) => { toasts.push(n); return true; };
    window.addNote = () => ({ read: false });
    const fake = {
        pcMonitor: null, shareFolder: null, postitAdded: false,
        containerItem: { scenarioData: { name: 'Desk', postitNote: 'a note' } },
        contents: [],
        showMessage: (t, kind) => said.push([t, kind])
    };
    ContainerMinigame.prototype.addPostitToNotebook.call(fake);
    assert.deepEqual(said, [['Added "Postit Note - Desk" to your notes.', 'success']]);
    assert.equal(toasts.length, 0, 'no toast: it would wait for the window to close');
});

test('fix6 R5: a monitored PC\'s desktop and its share window file one and the same Notepad entry', () => {
    setup();
    const filed = [];
    window.addNote = (title, text) => { filed.push([title, text]); return { read: false }; };
    const pc = { name: 'PC B', showPostit: true, postitNote: 'a note' };
    const base = { pcMonitor: {}, postitAdded: false, contents: [{ name: 'Archive' }], showMessage: () => {},
        monitorName() { return pc.name; }, monitorPostit() { return pc.postitNote; } };
    ContainerMinigame.prototype.addPostitToNotebook.call({ ...base, desktopMode: true, shareFolder: null, containerItem: { scenarioData: pc } });
    ContainerMinigame.prototype.addPostitToNotebook.call({ ...base, desktopMode: false, shareFolder: true, containerItem: { scenarioData: { name: 'Share' } } });
    assert.equal(filed.length, 2);
    assert.deepEqual(filed[0], filed[1], 'same title and same text: addNote dedupes them into one page');
});

test('fix2: showMessage is a polite status line for screen readers', async () => {
    setup();
    await openLocalDesk();
    current().showMessage('Saved', 'success');
    const el = document.querySelector('.container-message-success');
    assert.equal(el?.getAttribute('role'), 'status');
});

// UX slice 2a R2 m2: desktop icons at a whole-number scale in their 56px box
test('R2 m2: a mapped share icon on a desktop lands at x2; a 16px glyph at x3; the box keeps its size', async () => {
    setup();
    await openRemote();
    const imgs = [...document.querySelectorAll('.desktop-icon-image')];
    assert.ok(imgs.length >= 1);
    const load = (img, w, h) => {
        Object.defineProperty(img, 'naturalWidth', { value: w, configurable: true });
        Object.defineProperty(img, 'naturalHeight', { value: h, configurable: true });
        img.dispatchEvent(new window.Event('load'));
    };
    const share = imgs[0];
    load(share, 26, 18);
    assert.equal(share.dataset.scale, '2');
    assert.equal(share.style.width, '52px');
    assert.equal(share.style.height, '36px');
    assert.equal(share.style.padding, '10px 2px', '52x36 padded to the 56px box');
    const glyph = document.createElement('img');
    const { fitWholeScale } = await imp('minigames/container/container-item-image.js');
    fitWholeScale(glyph, 56, { pad: true, onlyIfFits: true });
    load(glyph, 16, 16);
    assert.equal(glyph.style.width, '48px', 'a 16px glyph at x3, as before');
    assert.equal(glyph.style.padding, '4px', 'the old 4px padding');
    const big = document.createElement('img');
    fitWholeScale(big, 56, { pad: true, onlyIfFits: true });
    load(big, 64, 64);
    assert.equal(big.style.width, '', 'a picture larger than the box keeps its CSS size');
});

// K3c R6: an unlocked folder in a container (m1: an empty authored folder stays inert), its picture
// on the desktop and in the standard grid (m2) and in the header (containerImageUrl).
test('R6 m1: isInteractiveItem on a folder', () => {
    const f = (item) => ContainerMinigame.prototype.isInteractiveItem.call({}, item);
    assert.equal(f({ type: 'folder', name: 'A', contents: [{ type: 'text_file', name: 'x' }] }), true, 'non-empty contents');
    assert.equal(f({ type: 'folder', name: 'A', hasContents: true }), true, 'hasContents, contents not loaded');
    assert.equal(f({ type: 'folder', name: 'A', contents: [] }), false, 'authored empty folder is inert');
    assert.equal(f({ type: 'folder', name: 'A' }), false, 'neither');
    assert.equal(f({ type: 'folder', name: 'A', locked: true }), true, 'locked takes the lock path');
    assert.equal(f({ type: 'key', name: 'A', contents: [{ type: 'text_file', name: 'x' }] }), false, 'non-folder with contents');
});

const FOLDERS = [
    { id: 'f1', type: 'folder', name: 'Plain', hasContents: true },
    { id: 'f2', type: 'folder', name: 'Custom', hasContents: true, iconImage: '/custom-folder.png' }
];
ANSWERS.folder_desk = { contents: FOLDERS };
ANSWERS.folder_cabinet = { contents: FOLDERS };

test('R6 m2: a folder on a desktop draws SHARE_ICON, or its own iconImage', async () => {
    setup();
    const desk = { scenarioData: { id: 'folder_desk', name: 'Desk', type: 'pc', locked: false } };
    window.startContainerMinigame(desk, null, false, true);
    await settle();
    const src = (name) => icon(name).querySelector('img').getAttribute('src');
    assert.equal(src('Plain'), SHARE_ICON);
    assert.equal(src('Custom'), '/custom-folder.png');
});

test('R6 m2: a folder in the standard grid draws SHARE_ICON, or its own iconImage, never folder.png', async () => {
    setup();
    window.startContainerMinigame({ scenarioData: { id: 'folder_cabinet', name: 'Cabinet', type: 'safe', locked: false } }, null, false, false);
    await settle();
    const src = (name) => icon(name).querySelector('img').getAttribute('src');
    assert.equal(src('Plain'), SHARE_ICON);
    assert.equal(src('Custom'), '/custom-folder.png');
    assert.doesNotMatch(document.body.innerHTML, /objects\/folder\.png/);
});

test('R6: containerImageUrl for a folder: SHARE_ICON, iconImage, or the object URL when a texture exists', () => {
    const tp = (d) => d.type;
    assert.equal(containerImageUrl({ scenarioData: { type: 'folder' } }, tp), SHARE_ICON);
    assert.equal(containerImageUrl({ scenarioData: { type: 'folder', iconImage: '/x.png' } }, tp), '/x.png');
    assert.equal(containerImageUrl({ scenarioData: { type: 'folder' }, texture: { key: 'myfolder' } }, tp), '/break_escape/assets/objects/myfolder.png');
});

// Icon labels R3 m1/m2: the icon a reader was opened from takes the focus again, from the
// hand-over (not from a clock or a module memory), and only after a key open
test('icon focus return: a key-opened interactive file returns focus to its icon through returnToContainerAfterNotes; a mouse open and a dropped return do not', async () => {
    setup();
    window.addToInventory = (sprite) => adds.push(sprite);
    window.expectPanelWithin = () => {};
    const pc = { scenarioData: { id: 'memo_pc', name: 'Strongbox PC', type: 'pc', locked: false } };
    const desk = () => { window.startContainerMinigame(pc, null, false, true); return settle(); };
    const memo = { id: 'strongbox', type: 'safe', name: 'Strongbox', takeable: false, locked: true, lockType: 'pin' };
    // opened by key
    await desk();
    { const mg = current(); mg.openedByKey = true; mg.handleInteractiveItem(memo, null); mg.openedByKey = false; }
    assert.deepEqual(window.pendingContainerReturn.focusReturn, { key: 'strongbox', byKey: true });
    returnToContainerAfterNotes();
    await settle();
    assert.ok(document.activeElement === icon('Strongbox'), 'the icon has the focus again');
    // opened by mouse: the same trip, no focus
    await desk();
    current().handleInteractiveItem(memo, null);
    assert.deepEqual(window.pendingContainerReturn.focusReturn, { key: 'strongbox', byKey: false });
    returnToContainerAfterNotes();
    await settle();
    assert.ok(document.activeElement !== icon('Strongbox'), 'no focus after a mouse open');
    // key open whose return never happens (the reader closed by a hit): a fresh open later focuses nothing
    await desk();
    { const mg = current(); mg.openedByKey = true; mg.handleInteractiveItem(memo, null); mg.openedByKey = false; }
    window.pendingContainerReturn = null;
    window.startContainerMinigame({ scenarioData: { id: 'drawer', name: 'Drawer', type: 'safe', locked: false } }, null, false, false);
    await settle();
    await desk();
    assert.ok(document.activeElement !== icon('Strongbox'), 'a fresh open focuses no old icon');
});

// Icon labels R4 n1: the real startContainerMinigame and the text-file network-screen reopen
// carry the focus mark; the shares setup's window.startContainerMinigame is a copy of the mapping
test('icon focus return: the real startContainerMinigame maps extra.focusReturn to params.focusReturn (null when absent)', async () => {
    setup();
    const mark = { key: 'strongbox', byKey: true };
    startContainerMinigame({ scenarioData: { id: 'memo_pc', name: 'Strongbox PC', type: 'pc', locked: false } }, null, false, true, null, { focusReturn: mark });
    await settle();
    assert.deepEqual(started.at(-1)[1].focusReturn, mark, 'the mark reaches the minigame params');
    startContainerMinigame({ scenarioData: { id: 'memo_pc', name: 'Strongbox PC', type: 'pc', locked: false } }, null, false, true, null, { fromReturn: true });
    await settle();
    assert.equal(started.at(-1)[1].focusReturn, null, 'no mark, none passed');
    // and the reopen after a notes viewer closes goes through the same mapping
    window.pendingContainerReturn = { containerItem: { scenarioData: { id: 'memo_pc', name: 'Strongbox PC', type: 'pc', locked: false } },
        isTakeable: false, focusReturn: mark };
    returnToContainerAfterNotes();
    await settle();
    assert.deepEqual(started.at(-1)[1].focusReturn, mark, 'returnToContainerAfterNotes hands the mark on');
});

test('icon focus return: a text file closed over a network screen reopens it carrying the focus mark', async (t) => {
    if (!TextFileMinigame) { t.skip('text-file minigame did not load here'); return; }
    setup();
    await openRemote();
    const desktop = current().containerItem;
    assert.ok(isNetworkScreenContainer(desktop), 'a remote desktop is a network screen');
    const mark = { key: 'ledger_archive', byKey: true };
    window.pendingContainerReturn = { containerItem: desktop, isTakeable: false, focusReturn: mark };
    const calls = [];
    window.startContainerMinigame = (...a) => calls.push(a);
    window.MinigameFramework.startMinigame('text-file', null, { fileName: 'IT handover.txt', fileContent: 'A note.' });
    current().closeByPlayer();
    await new Promise(r => setTimeout(r, 120));
    await settle();
    assert.equal(calls.length, 1, 'the network screen is reopened once');
    assert.equal(calls[0][0], desktop);
    assert.deepEqual(calls[0][5], { focusReturn: mark }, 'the 6th argument carries the mark');
});

// Plan 9.3b 5.2: the latest globals reach the server before a remote sign-in, a remote desktop
// fetch and a share fetch (the wait the network view uses)
test('a remote sign-in, a remote desktop fetch and a share fetch each sync first; a keyboard desktop does not', async () => {
    setup();
    const order = [];
    window.stateSync = { sync: async () => { order.push('sync'); return true; } };
    const api = window.ApiClient.login;
    window.ApiClient.login = async (...a) => { order.push('login'); return api(...a); };
    const realFetch = window.fetch;
    window.fetch = globalThis.fetch = async (url) => { order.push('fetch'); return realFetch(url); };
    await openRemote();
    assert.deepEqual(order.slice(0, 4), ['sync', 'login', 'sync', 'fetch'], 'sign-in, then the desktop');
    order.length = 0;
    icon('Ledger-Archive').click();
    await settle();
    assert.deepEqual(order, ['sync', 'fetch'], 'the share fetch');
    order.length = 0;
    await sessions.signIn('sam_pc', 'sokafor', 'x');
    window.startContainerMinigame({ scenarioData: { id: 'sam_pc', name: "Sam's PC", type: 'pc', lockType: 'login', locked: true } }, null, false, true);
    await settle();
    assert.deepEqual(order, ['login', 'fetch'], 'a keyboard sign-in and desktop send no sync');
    delete window.stateSync;
});

test('a sync that fails, throws or never lands does not stop the fetch', async () => {
    for (const sync of [async () => false, () => { throw new Error('x'); }, () => Promise.reject(new Error('y'))]) {
        setup();
        window.stateSync = { sync };
        await openRemote();
        assert.equal(fetches[0], '/break_escape/games/9/container/lena_pc?foothold=jack_comms_port');
    }
    setup();
    window.stateSync = { sync: () => new Promise(() => {}) };
    const { syncBeforeFetch } = await imp('utils/sync-before-fetch.js');
    const r = await syncBeforeFetch({ waitMs: 15 });
    assert.equal(r.synced, false);
    assert.equal(r.timedOut, true);
    assert.equal(typeof r.run.then, 'function', 'the sync\'s own promise comes back for a late follow-up');
    delete window.stateSync;
});

test('syncBeforeFetch reports a landed sync, and tolerates no stateSync', async () => {
    const { syncBeforeFetch, SYNC_BEFORE_FETCH_WAIT_MS } = await imp('utils/sync-before-fetch.js');
    assert.equal(SYNC_BEFORE_FETCH_WAIT_MS, 3000);
    delete window.stateSync;
    assert.deepEqual(await syncBeforeFetch(), { synced: false, timedOut: false });
    window.stateSync = { sync: async () => true };
    const landed = await syncBeforeFetch();
    assert.equal(landed.synced, true);
    assert.equal(landed.timedOut, false);
    assert.equal(await landed.run, true);
    delete window.stateSync;
});

// Review R1 M1: a keyring sign-in goes by the same rule as a typed password
test('a keyring sign-in through a foothold or a source desktop syncs first; a keyboard or relay one does not (R1 M1)', async () => {
    setup();
    const order = [];
    window.stateSync = { sync: async () => { order.push('sync'); return true; } };
    window.ApiClient.loginWithCredential = async (pcId, cred, route) => {
        order.push(`cred:${JSON.stringify(route)}`);
        return { success: true, npcId: 'lena', username: 'u', displayName: 'U', via: 'credential' };
    };
    await sessions.signInWithCredential('lena_pc', 'cred_a', { foothold: 'jack_comms_port' });
    assert.deepEqual(order, ['sync', 'cred:{"foothold":"jack_comms_port"}']);
    order.length = 0;
    await sessions.signInWithCredential('lena_pc', 'cred_a', { from: 'sam_pc' });
    assert.deepEqual(order, ['sync', 'cred:{"from":"sam_pc"}']);
    order.length = 0;
    await sessions.signInWithCredential('lena_pc', 'cred_a');
    assert.deepEqual(order, ['cred:{}'], 'the keyboard sends no sync');
    order.length = 0;
    await sessions.signInWithCredential('lena_pc', 'cred_a', { relay: true });
    assert.deepEqual(order, ['cred:{"relay":true}'], 'a relay sends none either');
    delete window.stateSync;
});

// Review R1 n3
test('a remote sign-in error after a sync that ran out of time says the link may be behind; otherwise it does not (R1 n3)', async () => {
    setup();
    const { SYNC_LATE_NOTE } = await imp('systems/pc-sessions.js');
    window.ApiClient.login = async () => { throw Object.assign(new Error('x'), { status: 403, body: { message: 'Not responding' } }); };
    window.stateSync = { sync: () => Promise.resolve(true) };
    let r = await sessions.signIn('lena_pc', 'u', 'x', { foothold: 'jack_comms_port' });
    assert.equal(r.message, 'Not responding', 'sync landed: no note');
    // A sync that never lands: the helper's wait is the real 3 s, so stub the timer short
    const realSetTimeout = globalThis.setTimeout;
    globalThis.setTimeout = (fn, ms, ...a) => realSetTimeout(fn, ms === 3000 ? 5 : ms, ...a);
    try {
        window.stateSync = { sync: () => new Promise(() => {}) };
        r = await sessions.signIn('lena_pc', 'u', 'x', { foothold: 'jack_comms_port' });
        assert.equal(r.message, `Not responding ${SYNC_LATE_NOTE}`);
        assert.equal(r.syncLate, true, 'R2 n1: the flag the drawn lines read');
        assert.equal(r.syncNote, SYNC_LATE_NOTE);
        r = await sessions.signIn('lena_pc', 'u', 'x');
        assert.equal(r.message, 'Not responding', 'a keyboard sign-in has no note');
    } finally { globalThis.setTimeout = realSetTimeout; }
    delete window.stateSync;
});

// Review R1 m5
test('a share closed while its contents load builds no UI and reports no share opened (R1 m5)', async () => {
    setup();
    await openRemote();
    let release;
    const gate = new Promise(r => { release = r; });
    const realFetch = window.fetch;
    window.fetch = globalThis.fetch = async (url) => { await gate; return realFetch(url); };
    const built = [];
    const proto = ContainerMinigame.prototype;
    const create = proto.createContainerUI;
    proto.createContainerUI = function (...a) { built.push(this); return create.apply(this, a); };
    try {
        icon('Ledger-Archive').click();
        await settle();
        const share = current();
        assert.equal(share.shareFolder, true);
        const before = events.filter(([n]) => n === 'network_share_opened').length;
        window.MinigameFramework.endMinigame(false, null);
        release();
        await settle(8);
        assert.equal(built.includes(share), false, 'no UI on the closed screen');
        assert.equal(events.filter(([n]) => n === 'network_share_opened').length, before, 'no share_opened');
        assert.equal(share.tokenLineTimer ?? null, null, 'no interval started');
    } finally { proto.createContainerUI = create; }
});

// Review R2 n5
for (const mode of ['403', 'throw']) test(`a share closed while its contents load shows no error toast: ${mode} (R2 n5)`, async () => {
    {
        setup();
        await openRemote();
        let release;
        const gate = new Promise(r => { release = r; });
        const realFetch = window.fetch;
        let answered = 0;
        window.fetch = globalThis.fetch = async (url) => {
            if (answered++) return realFetch(url);
            await gate;
            if (mode === 'throw') throw new Error('offline');
            return { ok: false, status: 403, statusText: 'Forbidden', json: async () => ({}) };
        };
        const alerts = [];
        try {
            icon('Ledger-Archive').click();
            await settle();
            window.gameAlert = (...a) => alerts.push(a);
            window.MinigameFramework.endMinigame(false, null);
            release();
            await settle(8);
            assert.deepEqual(alerts.filter(a => a[1] === 'error'), [], `no error toast (${mode})`);
        } finally { window.fetch = globalThis.fetch = realFetch; }
    }
});
