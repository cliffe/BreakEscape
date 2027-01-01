/**
 * jsdom harness for the container note paging tests: the copy list of note-returns-to-container
 * plus counters for fetches, adds, events, toasts and drawer sounds. Import this file first.
 */
import './phaser-alive-fs.mjs';
import { reapAfterTests } from './leftover-timers.mjs';
reapAfterTests();
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

export const realConsole = { ...console };
export const warns = [];
for (const k of ['log', 'info', 'debug', 'error']) console[k] = () => {};
console.warn = (...a) => { warns.push(a.join(' ')); };

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../../public/break_escape/js');
const root = mkdtempSync(join(tmpdir(), 'note-paging-'));
const dir = join(root, 'app');
process.on('exit', () => rmSync(root, { recursive: true, force: true }));
mkdirSync(join(root, 'js/core'), { recursive: true });
writeFileSync(join(root, 'js/core/player.js'), 'export function setPlayerInput() {}\n');
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
put('utils/helpers.js', 'export function makeDraggable() {}\n');
put('utils/display-dashes.js', 'export function displayDashes(s) { return s; }\n');
put('utils/conditional-text.js', 'export function resolveObjectField(o, f, d) { return (o && o[f] != null) ? o[f] : d; }\n');
put('systems/inventory.js',
    'export const adds = [];\n' +
    'export async function addToInventory(sprite) {\n' +
    '  adds.push(sprite);\n' +
    '  const L = globalThis.window && globalThis.window.__harnessLog; const d = sprite && sprite.scenarioData;\n' +
    '  if (L && L.holdAdds) await new Promise(release => L.heldAdds.push({ id: d.id, release }));\n' +
    '  if (L && L.addDelayMs) await new Promise(r => setTimeout(r, L.addDelayMs));\n' +
    '  if (L && L.refuseAdd) return { ok: false, reason: "refused" };\n' +
    '  if (L && d && !/^notes\\d*$/.test(d.type)) { L.taken.add(d.id); L.events.push("item_picked_up:" + d.type); }\n' +
    '  return { ok: true, reason: "added" };\n}\n' +
    'export function removeFromInventory() {}\n' +
    'export function inventoryImageKey(d) { return (typeof d?.sprite === "string" && d.sprite) || d?.type; }\n');
for (const rel of ['utils/escape-html.js', 'utils/more-below.js', 'utils/scroll-cue.js', 'utils/computer-keywords.js', 'utils/pc-monitor.js',
    'utils/npc-headshot.js', 'utils/pc-taskbar.js', 'utils/author-html.js', 'utils/remote-host-text.js', 'utils/compromise-bolt.js',
    'utils/sync-before-fetch.js', 'utils/container-read.js', 'utils/desktop-answer.js', 'utils/note-markdown.js', 'systems/notice-style.js', 'utils/test-state-text.js',
    'minigames/container/container-item-image.js', 'minigames/framework/base-minigame.js',
    'minigames/container/container-minigame.js', 'minigames/container/cached-accounts-panel.js', 'minigames/network-view/ops-model.js', 'minigames/network-view/attack-words.js', 'systems/pc-sessions.js', 'systems/mfa-client.js', 'systems/helpdesk-client.js',
    'minigames/framework/minigame-manager.js', 'minigames/notes/notes-minigame.js', 'minigames/text-file/text-file-minigame.js',
    'systems/test-bridge/minigames.js', 'systems/test-bridge/input.js', 'utils/overlay-open.js']) copy(rel);
put('systems/test-bridge/log.js', 'export const logAction = () => {};\n');
put('systems/test-bridge/state.js',
    'export function activeMinigameSummary() {\n' +
    '  const fw = window.MinigameFramework; const mg = fw?.currentMinigame; if (!mg) return null;\n' +
    '  let id = null; for (const [k, C] of Object.entries(fw.registeredScenes || {})) { if (mg instanceof C) { id = k; break; } }\n' +
    '  return { id: id || mg.constructor.name };\n}\n');

export const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.PointerEvent = dom.window.PointerEvent || dom.window.MouseEvent;
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
window.HTMLElement.prototype.getBoundingClientRect = function () {
    const shown = this.style.display !== 'none';
    return { width: shown ? 20 : 0, height: shown ? 20 : 0, left: 0, top: 0, right: 20, bottom: 20, x: 0, y: 0 };
};
Object.defineProperty(window.HTMLElement.prototype, 'scrollHeight', { configurable: true, get() { return this.classList.contains('minigame-game-container') ? 1000 : 0; } });
Object.defineProperty(window.HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return this.classList.contains('minigame-game-container') ? 300 : 0; } });
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
export const containerMod = await imp('minigames/container/container-minigame.js');
export const notesMod = await imp('minigames/notes/notes-minigame.js');
export const { MinigameFramework } = await imp('minigames/framework/minigame-manager.js');
export const { adds, addToInventory: stubAdd } = await imp('systems/inventory.js');
const { ContainerMinigame, returnToContainerAfterNotes, startContainerMinigame, lastNoteClosesToWorld } = containerMod;
const { NotesMinigame, startNotesMinigame } = notesMod;
export const textMod = await imp('minigames/text-file/text-file-minigame.js');
const { TextFileMinigame, returnToTextFileAfterNotes } = textMod;

export const settle = async (ms = 250) => { await new Promise(r => setTimeout(r, ms)); };
export const note = (id, name, extra = {}) => ({ type: 'notes', id, name, takeable: true, readable: true, text: `Text of ${name}`, ...extra });

export const log = { fetches: [], alerts: [], events: [], taken: new Set(), noteAdds: [], sounds: [], announces: [], returnsToChat: 0, fetchDelayMs: 0, addDelayMs: 0, holdAdds: false, heldAdds: [], sprites: [], fileOpens: [], refuseAdd: false };

/** Reset the world; serverContents is what the fake server lists (minus what was registered as taken). */
export function setup(serverContents) {
    Object.assign(log, { fetches: [], alerts: [], events: [], taken: new Set(), noteAdds: [], sounds: [], announces: [], returnsToChat: 0, addDelayMs: 0, holdAdds: false, heldAdds: [], sprites: [], fileOpens: [], refuseAdd: false });
    window.__harnessLog = log;
    warns.length = 0;
    adds.length = 0;
    document.body.innerHTML = '';
    for (const k of Object.keys(MinigameFramework.registeredScenes)) delete MinigameFramework.registeredScenes[k];
    MinigameFramework.currentMinigame = null;
    MinigameFramework.mainGameScene = {};
    MinigameFramework.registerScene('container', ContainerMinigame);
    MinigameFramework.registerScene('notes', NotesMinigame);
    MinigameFramework.registerScene('text-file', TextFileMinigame);
    window.returnToTextFileAfterNotes = returnToTextFileAfterNotes;
    window.MinigameFramework = MinigameFramework;
    window.pendingContainerReturn = null;
    window.pendingTextFileReturn = null;
    window.pendingPhoneReturn = null;
    window.pendingConversationReturn = null;
    window.currentPlayerRoom = 'office';
    window.breakEscapeConfig = { gameId: 9 };
    window.inventory = { items: [] };
    window.gameState = { notes: [], globalVariables: {} };
    window.gameAlert = (m, kind, title) => { log.alerts.push({ m, title }); };
    window.noteAddedText = (n) => `Added "${n}" to your notes.`;
    window.announceNoteAdded = (n) => { log.announces.push(n); window.gameAlert(`Added "${n}" to your notes.`, 'info', 'Note Added', 3000); };
    window.expectPanelWithin = () => {};
    window.clearExpectedPanel = () => {};
    window.lastNoteClosesToWorld = lastNoteClosesToWorld;
    window.playUISound = (s) => { log.sounds.push(s); };
    window.eventDispatcher = { emit(name, data) { log.events.push(name); }, on() {}, off() {} };
    window.returnToContainerAfterNotes = returnToContainerAfterNotes;
    window.startNotesMinigame = startNotesMinigame;
    window.returnToConversationAfterNPCInventory = () => { log.returnsToChat++; };
    window.startContainerMinigame = (item, contents, takeable, desktop, npcOptions, extra) =>
        startContainerMinigame(item, contents, takeable, desktop, npcOptions, extra);
    window.fetch = globalThis.fetch = async (url) => {
        log.fetches.push(String(url));
        if (log.fetchDelayMs) await new Promise(r => setTimeout(r, log.fetchDelayMs));
        const left = serverContents.filter(i => !log.taken.has(i.id));
        return { ok: true, status: 200, statusText: 'OK', json: async () => JSON.parse(JSON.stringify({ contents: left })) };
    };
    // interactions.js for a readable note: take it (registers it) and open the viewer
    window.handleObjectInteraction = (sprite) => {
        const d = sprite.scenarioData;
        if (d.type === 'text_file') { routeTextFile(sprite); return; }
        if (d.takeable) { d.takeable = false; log.taken.add(d.id); log.noteAdds.push(d.id); log.events.push(`item_picked_up:${d.type}`); }
        // a kept or filed note opens as a filed page (autoAddToNotes false), as interactions.js does
        const kept = d.addToNotes === false || !!d.storeIn;
        log.sprites.push(sprite);
        if (kept) window.startNotesMinigame(sprite, d.text, d.observations || '', null, false, false);
        else window.startNotesMinigame(sprite, d.text, d.observations || '');
    };
}

/** interactions.js for a text_file (2127-2184): the read action unless applied, the reader, then the take of a takeable one. */
function routeTextFile(sprite) {
    const d = sprite.scenarioData;
    const act = d.onRead || d.onPickup;
    if (!sprite._readApplied && act?.setVariable) {
        for (const [name, value] of Object.entries(act.setVariable)) {
            window.gameState.globalVariables[name] = value;
            log.events.push(`global_variable_changed:${name}`);
        }
    }
    log.fileOpens.push(sprite);
    MinigameFramework.startMinigame('text-file', null, {
        title: `Text File - ${d.name}`, fileName: d.name, itemId: d.id || null, fileContent: d.text,
        fileType: d.fileType || 'text', observations: d.observations || '', lockable: sprite,
        pagerKey: sprite.pagerKey || null, readerToken: sprite.readerToken || null, source: d.source || 'Unknown Source', onComplete: () => {}
    });
    if (d.takeable) {
        d.takeable = false;
        Promise.resolve(stubAdd(sprite)).then(res => { if (res && res.ok === false) d.takeable = true; });
    }
}

/** With log.holdAdds on, no add is answered until the test says so: wait for the `n`th to be sent. */
export async function addSent(n) {
    for (let i = 0; i < 1000 && log.heldAdds.length < n; i++) await settle(5);
    if (log.heldAdds.length < n) throw new Error(`add ${n} was never sent`);
}
/** Answer the `n`th add sent (from 1) and let what follows it run. */
export async function answerAdd(n) {
    log.heldAdds[n - 1].release();
    await settle(20);
}
export const current = () => MinigameFramework.currentMinigame;
export const slots = () => [...document.querySelectorAll('.container-content-item')];
export const BOX = () => ({ scenarioData: { id: 'box1', name: 'Desk drawer', type: 'suitcase', locked: false } });
export async function openBox(contents, item = BOX(), takeable = false, desktop = false, npcOptions = null) {
    window.startContainerMinigame(item, contents.map(c => ({ ...c })), takeable, desktop, npcOptions);
    await settle(20);
}
export const closeViewer = async () => { current().closeByPlayer(); await settle(); };
