// An app opened from a PC desktop closes back to that desktop (eh/pc-return-friction, F1).
// Live finding: lodge_foyer front_desk_pc, sign in, open Mail, press the mail window's X, and the
// whole PC closed. The social overlays (mail client, OSINT browser, intel board and the rest) end
// through requestClose(), which never marked the close as the player's own, so the desktop's
// armed return took it for a forced close and let it go. Also: a PC desktop with no sign-in
// (an unlocked one) armed no return at all.
// The real container-minigame.js, base-minigame.js and social-overlay.js run against jsdom.
// Run with: node test/js/desktop-app-return.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'desktop-app-return-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
put('utils/helpers.js', 'export function makeDraggable() {}\n');
put('utils/display-dashes.js', 'export function displayDashes(s) { return s; }\n');
put('ui/modal-stack.js', 'export function openModalCount() { return 0; }\n');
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
// The intel board's deduction view, with its engine helpers stubbed: only its requestClose runs here
put('systems/deduction-strings.js', 'export const deductionStrings = () => ({});\nexport const fillString = (s) => s;\nexport const heldItemIds = () => [];\nexport const belowNowView = () => null;\n');
put('systems/doom-model.js', 'export const readout = () => ({});\n');
put('minigames/intel-board/icon-art.js', 'export const ICON_ART_PX = 16;\n');
put('minigames/intel-board/deduction-book-view.js', 'export const renderBookBoard = () => [];\nexport const threatEl = () => null;\n');
put('minigames/intel-board/deduction-icon-view.js',
    'export const renderIconBoard = () => {};\nexport const settleTilePop = () => {}; export const closeIconLayers = () => false;\nexport const newIconState = () => ({});\n' +
    'export const iconTestState = () => ({});\nexport const stopWatch = () => {}; export const tideChipEl = () => null;\nexport const moodPipEl = () => null;\n' +
    'export const witnessesEl = () => null;\nexport const leadsEl = () => null;\n');
copy('minigames/intel-board/deduction-view.js');
for (const rel of ['minigames/container/container-item-image.js', 'minigames/framework/base-minigame.js',
    'minigames/framework/social-overlay.js',
    'minigames/container/container-minigame.js', 'minigames/container/cached-accounts-panel.js', 'minigames/network-view/ops-model.js', 'minigames/network-view/attack-words.js', 'minigames/network-view/attack-fit.js', 'systems/pc-sessions.js', 'systems/mfa-client.js', 'systems/helpdesk-client.js',
    'minigames/framework/minigame-manager.js']) copy(rel);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const { ContainerMinigame, networkReturnArmed, disarmNetworkReturn } = await imp('minigames/container/container-minigame.js');
const { PcSessions } = await imp('systems/pc-sessions.js');
const { MinigameScene } = await imp('minigames/framework/base-minigame.js');
const { SocialOverlayScene } = await imp('minigames/framework/social-overlay.js');
const { DeductionBoard } = await imp('minigames/intel-board/deduction-view.js');
const { NETWORK_RETURN_GRACE_MS } = await imp('minigames/container/container-minigame.js');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const settle = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };

// Stand-ins for the apps: a social overlay (the mail client's base) in either close mode, and a
// plain framework minigame (the ops log's base) whose X is the framework's closeByPlayer
class MailLike extends SocialOverlayScene {
    constructor(container, params) { super(container, params); this.sent = !!params.sent; }
    get closeMode() { return this.sent ? 'close' : 'abort'; }
    init() {}
}
class PlainApp extends MinigameScene {
    init() {}
}
// A lock screen (a PIN pad): its success is held, and its X or Esc commits it
class HoldApp extends MinigameScene {
    init() {}
}

const MAIL = { id: 'mail_app', type: 'mail_terminal', name: 'Mail', takeable: false };
const OPS = { id: 'ops_app', type: 'ops_log_terminal', name: 'Mail link log', takeable: false };
const ANSWERS = {
    signed_pc: { contents: [MAIL, OPS], session: { npcId: 'sam', username: 'sokafor', via: 'password' } },
    plain_pc: { contents: [MAIL, OPS] }
};

let started, interactions;

function setup() {
    started = []; interactions = [];
    document.body.innerHTML = '';
    disarmNetworkReturn();
    window.pendingContainerReturn = null;
    window.pendingTextFileReturn = null;
    window.openModalCount = () => 0;
    window.breakEscapeConfig = { gameId: 9 };
    window.inventory = { items: [] };
    const listeners = new Map();
    window.eventDispatcher = {
        emit: (n, d) => { [...(listeners.get(n) || [])].forEach(fn => fn(d)); },
        on: (n, fn) => { if (!listeners.has(n)) listeners.set(n, new Set()); listeners.get(n).add(fn); },
        off: (n, fn) => listeners.get(n)?.delete(fn)
    };
    window.gameAlert = () => {};
    window.playUISound = () => {};
    window.ApiClient = { unlock: async () => ({ success: true }), login: async () => ({ success: true }), logout: async () => ({ success: true }) };
    window.fetch = globalThis.fetch = async (url) => {
        const id = decodeURIComponent(url.split('/container/')[1].split('?')[0]);
        const body = ANSWERS[id];
        return { ok: !!body, status: body ? 200 : 404, statusText: body ? 'OK' : 'Not Found', json: async () => JSON.parse(JSON.stringify(body || { error: 'Container not found' })) };
    };
    window.pcSessions = new PcSessions();
    const classes = { container: ContainerMinigame, 'mail-like': MailLike, 'plain-app': PlainApp, 'hold-app': HoldApp };
    window.MinigameFramework = {
        currentMinigame: null,
        mainGameScene: {},
        startMinigame(type, container, params) {
            if (this.currentMinigame) this.endMinigame(false, null);
            started.push([type, params]);
            const el = document.createElement('div');
            document.body.appendChild(el);
            const m = new classes[type](el, params);
            m._sceneType = type;
            this.currentMinigame = m;
            m.init();
            m.start();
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
        window.MinigameFramework.startMinigame('container', null, { title: item.scenarioData.name, containerItem: item, contents, isTakeable: takeable, desktopMode: desktop, cancelText: 'Close', showCancel: true, fromReturn: !!extra?.fromReturn, focusReturn: extra?.focusReturn || null });
}

const current = () => window.MinigameFramework.currentMinigame;
const SIGNED = () => ({ scenarioData: { id: 'signed_pc', name: 'Front desk PC', type: 'pc', lockType: 'login', locked: true } });
const PLAIN = () => ({ scenarioData: { id: 'plain_pc', name: 'Reception PC', type: 'pc', locked: false } });

async function openDesktop(kind) {
    let desk;
    if (kind === 'signed') {
        await window.pcSessions.signIn('signed_pc', 'sokafor', 'x');
        desk = SIGNED();
    } else {
        desk = PLAIN();
    }
    window.startContainerMinigame(desk, null, false, true);
    await settle();
    assert.equal(current()._sceneType, 'container', 'the desktop is open');
    return desk;
}

// A desktop icon opens its app: the real handleInteractiveItem hands over to the app (the
// main game's handler stands in for it here and starts the stand-in)
function openApp(item, type, params = {}) {
    window.handleObjectInteraction = (sprite) => {
        interactions.push(sprite);
        window.MinigameFramework.startMinigame(type, null, params);
    };
    current().handleInteractiveItem({ ...item }, null);
    assert.equal(current()._sceneType, type, 'the app is open');
}

for (const kind of ['signed', 'plain']) {
    const label = kind === 'signed' ? 'a sign-in desktop' : 'an unlocked desktop';

    test(`${label}: the mail window's X (nothing sent) comes back to the desktop`, async () => {
        setup();
        const desk = await openDesktop(kind);
        openApp(MAIL, 'mail-like');
        assert.equal(networkReturnArmed(), true, 'the desktop armed its return');
        current().requestClose();
        await settle();
        assert.equal(current()?._sceneType, 'container', 'the desktop is back');
        assert.ok(current()?.containerItem === desk, 'the desktop reopened is the one left');
        assert.ok(window.pendingContainerReturn === null, 'the return is spent');
        assert.equal(networkReturnArmed(), false);
    });

    test(`${label}: the mail window's X after a send also comes back, without the grace wait`, async () => {
        setup();
        await openDesktop(kind);
        openApp(MAIL, 'mail-like', { sent: true });
        current().requestClose(); // closeMode 'close': complete(true)
        await settle(); // a few ticks, far short of NETWORK_RETURN_GRACE_MS
        assert.equal(current()?._sceneType, 'container', 'the desktop is back at once');
    });

    test(`${label}: Esc inside the mail window is the same as its X`, async () => {
        setup();
        await openDesktop(kind);
        openApp(MAIL, 'mail-like');
        document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await settle();
        assert.equal(current()?._sceneType, 'container', 'back on the desktop, not in the world');
    });

    test(`${label}: a framework app (the ops log) closes back through the shell X`, async () => {
        setup();
        await openDesktop(kind);
        openApp(OPS, 'plain-app');
        current().closeByPlayer();
        await settle();
        assert.equal(current()?._sceneType, 'container');
    });

    test(`${label}: a forced close of the app (a hit) stays in the world`, async () => {
        setup();
        await openDesktop(kind);
        openApp(MAIL, 'mail-like');
        current().complete(false); // not requestClose: nothing the player did
        await settle();
        assert.ok(current() === null, 'the world');
        assert.ok(window.pendingContainerReturn === null, 'no stale return');
        assert.equal(networkReturnArmed(), false);
    });

    test(`${label}: the desktop's own X closes the whole PC, and nothing is left armed`, async () => {
        setup();
        await openDesktop(kind);
        openApp(MAIL, 'mail-like');
        current().requestClose();
        await settle();
        assert.equal(current()._sceneType, 'container');
        current().closeByPlayer(); // the desktop's X
        await settle();
        assert.ok(current() === null, 'the world');
        assert.ok(window.pendingContainerReturn === null, 'the return is spent');
        assert.equal(networkReturnArmed(), false);
    });

    test(`${label}: Esc on the desktop closes the whole PC`, async () => {
        setup();
        await openDesktop(kind);
        document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await settle();
        assert.ok(current() === null, 'the world');
    });
}

test('a social overlay marks its own Close as the player\'s close', () => {
    setup();
    const el = document.createElement('div');
    document.body.appendChild(el);
    const m = new MailLike(el, {});
    window.MinigameFramework.currentMinigame = m;
    m.start();
    assert.equal(m.closedByPlayer, undefined);
    m.requestClose();
    assert.equal(m.closedByPlayer, true);
});

// ---- R1 fixes: the player's X alone skips the grace

const HOLD = { id: 'hold_app', type: 'pin_pad', name: 'Archive', takeable: false };

for (const kind of ['signed', 'plain']) {
    const label = kind === 'signed' ? 'a sign-in desktop' : 'an unlocked desktop';

    test(`${label}: an early X during a held success keeps the grace (the unlock's folder may still open)`, async () => {
        setup();
        await openDesktop(kind);
        openApp(HOLD, 'hold-app');
        current().markSuccessPending(); // success decided, the hold is running
        current().closeByPlayer(); // the lock screen's X or Esc commits the success
        await settle();
        assert.ok(current() === null, 'no reopen yet: the folder this unlock opens may be on its way');
        assert.equal(networkReturnArmed(), true, 'still armed for the grace');
        // The unlock's folder opens inside the grace: it is not displaced by the desktop
        window.startContainerMinigame({ scenarioData: { id: 'plain_pc', name: 'Folder', type: 'pc', locked: false } }, null, false, true);
        await settle();
        await sleep(NETWORK_RETURN_GRACE_MS + 200);
        assert.equal(current()?.containerItem?.scenarioData?.name, 'Folder', 'the folder stays');
    });

    test(`${label}: a lock screen's X without a success comes back at once`, async () => {
        setup();
        await openDesktop(kind);
        openApp(HOLD, 'hold-app');
        current().closeByPlayer();
        await settle();
        assert.equal(current()?._sceneType, 'container', 'the desktop is back');
    });

    test(`${label}: an overlay's own success close keeps the grace, and a follow-up is not displaced`, async () => {
        setup();
        await openDesktop(kind);
        openApp(MAIL, 'mail-like', { sent: true });
        current().close(); // the app finished on its own (a mail sent), not the player's X
        await settle();
        assert.ok(current() === null, 'the grace is running: an ink, phone or reward may follow');
        assert.equal(networkReturnArmed(), true);
        window.MinigameFramework.startMinigame('plain-app', null, {}); // the follow-up opens inside the grace
        await settle();
        await sleep(NETWORK_RETURN_GRACE_MS + 200);
        assert.equal(current()?._sceneType, 'plain-app', 'the follow-up stays open, not displaced by the desktop');
    });

    test(`${label}: an overlay's X (no success) gets no wait at all`, async () => {
        setup();
        await openDesktop(kind);
        openApp(MAIL, 'mail-like');
        current().requestClose();
        await settle(2);
        assert.equal(current()?._sceneType, 'container', 'back within a couple of ticks');
    });

    test(`${label}: the intel board's deduction X comes back to the desktop at once`, async () => {
        setup();
        await openDesktop(kind);
        openApp(MAIL, 'mail-like', { sent: true }); // a social overlay: the intel board's base
        const scene = current();
        const fake = { view: 'board', body: document.createElement('div'), model: {}, scene, markSeen() {} };
        DeductionBoard.prototype.requestClose.call(fake);
        await settle(2);
        assert.equal(scene.playerCloseNoFollowUp, true);
        assert.equal(current()?._sceneType, 'container', 'the desktop is back, no grace wait');
    });

    test(`${label}: a readable shown in a dialog is not reopened behind it`, async () => {
        setup();
        await openDesktop(kind);
        window.handleObjectInteraction = (sprite) => { interactions.push(sprite); window.openModalCount = () => 1; }; // gameDisplay opens a dialog, no minigame
        current().handleInteractiveItem({ ...MAIL, readable: true }, null);
        await settle();
        assert.ok(current() === null, 'no desktop behind the dialog');
        assert.equal(networkReturnArmed(), true, 'the dialog\'s hand-back still owns the return');
    });

    test(`${label}: an unlocked folder that opens after its server verify keeps the desktop as its way back (fix 6 R1)`, async () => {
        setup();
        const desk = await openDesktop(kind);
        const archive = { id: 'archive', name: 'Archive', type: 'folder', locked: false, hasContents: true, contents: [] };
        const containersBefore = started.filter(s => s[0] === 'container').length;
        // handleUnlock verifies an unlocked folder with the server first, so it opens a moment later
        window.handleObjectInteraction = (sprite) => {
            interactions.push(sprite);
            setTimeout(() => window.MinigameFramework.startMinigame('container', null, {
                title: 'Archive', containerItem: { scenarioData: archive }, contents: [], isTakeable: false, desktopMode: false
            }), 30);
        };
        current().handleInteractiveItem({ ...archive }, null);
        await settle(); // a few ticks: the old check at 0 ms reopened the desktop here
        assert.equal(started.filter(s => s[0] === 'container').length, containersBefore,
            'the desktop is not reopened while the folder is still on its way');
        await new Promise(r => setTimeout(r, 60));
        assert.equal(current()?.containerItem?.scenarioData?.id, 'archive', 'the folder opened');
        assert.ok(current().desktopBack === desk, 'the folder remembers the desktop, so its last note goes back there');
    });

    test(`${label}: with no dialog open, an item that opens nothing comes straight back`, async () => {
        setup();
        await openDesktop(kind);
        window.handleObjectInteraction = (sprite) => { interactions.push(sprite); };
        current().handleInteractiveItem({ ...MAIL }, null);
        await settle();
        assert.equal(current()?._sceneType, 'container');
    });
}

// ---- fix 7 R1: the desktop is handed to the folder open, not guessed at with a fixed grace

const FOLDER = { id: 'notes_folder', type: 'pc', name: 'Notes', takeable: false, hasContents: true, locked: false };

test('fix 7 R1: a verify slower than the grace still lands the folder with its way back', async () => {
    setup();
    const desk = await openDesktop('plain');
    let sprite = null;
    window.handleObjectInteraction = (s) => { sprite = s; }; // the opener: verify is still running
    current().handleInteractiveItem({ ...FOLDER }, null);
    await settle();
    assert.ok(sprite?.desktopBackFrom === desk, 'the opener request carries the desktop it came from');
    assert.equal(typeof sprite.onOpenSettled, 'function');
    await sleep(NETWORK_RETURN_GRACE_MS + 300); // a slow verify: past the old fixed grace
    assert.ok(current() === null, 'the desktop is not reopened under the slow verify');
    assert.equal(networkReturnArmed(), true, 'the safety net is still armed');
    // the verify answers: the folder opens, handed the desktop
    window.MinigameFramework.startMinigame('plain-app', null, {});
    assert.equal(current()._sceneType, 'plain-app', 'the folder stays open');
});

test('fix 7 R1: a refused open returns to the desktop at once, with no wait', async () => {
    setup();
    const desk = await openDesktop('plain');
    window.handleObjectInteraction = (s) => { setTimeout(() => s.onOpenSettled?.(), 0); }; // refused: nothing opens
    current().handleInteractiveItem({ ...FOLDER }, null);
    await settle(6);
    assert.equal(current()?._sceneType, 'container', 'the desktop is back long before the grace');
    assert.ok(current()?.containerItem === desk);
});

test('fix 7 R1: the opener wiring settles on refusal, failure and a finished open', () => {
    const unlock = readFileSync(join(js, 'systems/unlock-system.js'), 'utf8');
    assert.ok(unlock.split('lockable.onOpenSettled?.()').length - 1 >= 4, 'refused, failed and opened paths all settle');
    const inter = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
    assert.ok(inter.includes('desktopBack: sprite.desktopBackFrom'), 'the container open passes the desktop on');
});
