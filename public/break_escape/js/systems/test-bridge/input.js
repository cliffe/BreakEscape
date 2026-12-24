/**
 * test-bridge/input.js — synthetic input injection.
 *
 * Every function here produces a REAL DOM event at the same place a human's
 * event lands. Nothing in this file calls game logic directly. If you find
 * yourself wanting to add `player.setPosition(...)` or
 * `dialogueManager.open(npc)` here, you are defeating the purpose of the
 * bridge — see docs/test-bridge.md, "Input simulation".
 *
 * Two injection points, mirroring the two the game actually listens on:
 *
 *   Keyboard → document.dispatchEvent(new KeyboardEvent(...))
 *              player.js setupKeyboardInput() binds keydown/keyup on `document`;
 *              person-chat binds keydown on `window` (which document events
 *              bubble to). Both therefore see synthetic keys as real ones.
 *
 *   Pointer  → canvas.dispatchEvent(new PointerEvent(...))
 *              game.js binds scene.input.on('pointerdown'), and Phaser's input
 *              plugin reads native pointer events off the canvas element.
 */

/**
 * Resolve the main game Scene.
 *
 * Careful: `window.game` starts life as the Phaser.Game instance (main.js) but
 * is reassigned to the Scene once create() runs, so at any point after startup
 * `window.game` is a Scene, not a Game. Handle both rather than assuming
 * either — `window.game.scene.scenes[0]` is undefined on a Scene and silently
 * yields a null camera.
 */
export function getScene() {
    const g = window.game;
    if (!g) return null;
    if (g.cameras?.main) return g;                 // already a Scene
    const list = g.scene?.scenes;                  // a Phaser.Game
    if (Array.isArray(list) && list.length) return list[0];
    return null;
}

/** Resolve the underlying Phaser.Game, whichever form window.game is in. */
export function getCoreGame() {
    const g = window.game;
    if (!g) return null;
    return g.sys?.game || (g.scene?.scenes ? g : null);
}

/** Resolve the Phaser canvas element. */
export function getCanvas() {
    return getCoreGame()?.canvas || document.querySelector('#game-container canvas');
}

/**
 * Convert world coordinates to viewport (client) coordinates.
 *
 * The game size flexes around 640x480 and is upscaled by an integer number of
 * device pixels chosen at runtime (main.js applyPixelPerfectScale). Rather than
 * reading that zoom directly, derive the scale from the canvas's rendered CSS
 * size versus the camera's logical size — that stays correct across zoom
 * changes, fullscreen, and browser resizes.
 */
export function worldToClient(worldX, worldY) {
    const canvas = getCanvas();
    const scene = getScene();
    if (!canvas || !scene) return null;

    const cam = scene.cameras.main;
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width / cam.width;
    const scaleY = rect.height / cam.height;
    const p = worldToCamera(cam, worldX, worldY);

    return {
        clientX: rect.left + p.x * scaleX,
        clientY: rect.top + p.y * scaleY
    };
}

/**
 * World point to game (canvas) pixels, allowing for camera zoom: the exact inverse of
 * tapWorldPoint (systems/tap-pick.js), screen = (world - scroll - half) * zoom + half. At zoom 1
 * this is world - scroll, as before (B4c follow-up).
 */
function worldToCamera(cam, worldX, worldY) {
    const zoom = cam.zoom || 1;
    if (zoom === 1) return { x: worldX - cam.scrollX, y: worldY - cam.scrollY };   // bit-identical to before
    const halfW = (cam.width || 0) / 2;
    const halfH = (cam.height || 0) / 2;
    return {
        x: (worldX - cam.scrollX - halfW) * zoom + halfW,
        y: (worldY - cam.scrollY - halfH) * zoom + halfH
    };
}

/** True if a world point currently falls inside the visible camera viewport. */
export function isWorldPointOnScreen(worldX, worldY) {
    const scene = getScene();
    if (!scene) return false;
    const cam = scene.cameras.main;
    const p = worldToCamera(cam, worldX, worldY);
    return p.x >= 0 && p.y >= 0 && p.x <= cam.width && p.y <= cam.height;
}

const KEY_CODES = {
    ' ': 'Space', 'e': 'KeyE', 'w': 'KeyW', 'a': 'KeyA', 's': 'KeyS', 'd': 'KeyD',
    'shift': 'ShiftLeft', 'escape': 'Escape', 'enter': 'Enter', '`': 'Backquote',
    'arrowup': 'ArrowUp', 'arrowdown': 'ArrowDown',
    'arrowleft': 'ArrowLeft', 'arrowright': 'ArrowRight'
};

function codeFor(key) {
    const lower = String(key).toLowerCase();
    if (KEY_CODES[lower]) return KEY_CODES[lower];
    if (/^[0-9]$/.test(key)) return `Digit${key}`;
    if (/^[a-z]$/.test(lower)) return `Key${lower.toUpperCase()}`;
    return key;
}

function keyEventInit(key, shift = false) {
    const lower = String(key).toLowerCase();
    return {
        key: key,
        code: codeFor(key),
        keyCode: key === ' ' ? 32 : key.toUpperCase().charCodeAt(0),
        which: key === ' ' ? 32 : key.toUpperCase().charCodeAt(0),
        shiftKey: shift || lower === 'shift',
        bubbles: true,
        cancelable: true,
        composed: true
    };
}

// ── The hold (play companion) ───────────────────────────────────────────────
// While held, no synthetic input leaves this module: the player has taken the
// controls back. Nothing sets it but the companion, so without one this all
// behaves as if it were not here.
let held = false;
let everHeld = false;       // once true, a release is sent only for what is still recorded
let dispatched = 0;
const keysDown = new Map();     // lower-case key -> { key, shift }
const pointersDown = new Set(); // { canvas, up } for each open synthetic pointer-down

export class TakenBack extends Error {
    constructor() {
        super('TakenBack: the player has taken the controls back');
        this.name = 'TakenBack';
    }
}

function guard() {
    if (held) throw new TakenBack();
}

/** Every synthetic event goes through here, so it can be counted. */
function send(target, event) {
    dispatched += 1;
    target.dispatchEvent(event);
}

export function setHeld(on) {
    held = !!on;
    if (held) everHeld = true;
}

export function isHeld() { return held; }

/** Throw TakenBack when held. For bridge code that acts without dispatching an event. */
export function assertLive() { guard(); }

/** Events dispatched by this module since the page loaded, pointer moves included. */
export function syntheticCount() { return dispatched; }

/** Release whatever this module still has down, and nothing else. */
export function releaseAll() {
    const keys = [...keysDown.values()];
    keysDown.clear();
    for (const { key, shift } of keys) {
        send(document, new KeyboardEvent('keyup', keyEventInit(key, shift)));
    }
    const pointers = [...pointersDown];
    pointersDown.clear();
    for (const { canvas, up } of pointers) {
        send(canvas, new PointerEvent('pointerup', up));
        send(canvas, new MouseEvent('mouseup', up));
    }
}

/** Dispatch a real keydown on document. */
export function keyDown(key, { shift = false } = {}) {
    guard();
    keysDown.set(String(key).toLowerCase(), { key, shift });
    send(document, new KeyboardEvent('keydown', keyEventInit(key, shift)));
}

/** Dispatch a real keyup on document. */
export function keyUp(key, { shift = false } = {}) {
    // A late release must not let go of a key the player is now holding
    if (!keysDown.delete(String(key).toLowerCase()) && everHeld) return;
    send(document, new KeyboardEvent('keyup', keyEventInit(key, shift)));
}

/**
 * Press and release a key, holding it for `holdMs`.
 * Held for at least one frame so the game's update() loop observes the
 * key-down state rather than seeing it appear and vanish between ticks.
 */
export async function pressKey(key, holdMs = 60) {
    keyDown(key);
    await sleepFrames(Math.max(1, Math.round(holdMs / 16)));
    keyUp(key);
}

function pointerEventInit(clientX, clientY, extra = {}) {
    return {
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        buttons: 1,
        clientX, clientY,
        screenX: clientX, screenY: clientY,
        // Phaser 3.60's Pointer reads pageX/pageY, not clientX/clientY.
        // Omitting these leaves the pointer at a bogus position and the
        // scene-level pointerdown never resolves to the intended world point.
        pageX: clientX + window.scrollX,
        pageY: clientY + window.scrollY,
        bubbles: true,
        cancelable: true,
        composed: true,
        ...extra
    };
}

/**
 * Dispatch a real pointerdown/pointerup pair on the game canvas at the given
 * WORLD coordinates. This is the single entry point for all main-world
 * pointer actions: it lands in game.js's scene.input.on('pointerdown')
 * handler, which is the game's own master interaction router (punch mode,
 * disambiguation menu, NPC/object/door in-range interact vs walk-toward,
 * fallthrough to click-to-move).
 */
export async function clickWorld(worldX, worldY, { holdMs = 50 } = {}) {
    guard(); // before the move: a stray one would steer the player's own hold-to-walk
    const canvas = getCanvas();
    const pt = worldToClient(worldX, worldY);
    if (!canvas || !pt) return false;

    // Phaser 3.60's MouseManager binds mousemove/mousedown/mouseup — NOT
    // pointerdown. Dispatching only PointerEvents here looks correct and is
    // silently ignored by the engine: the DOM event fires, the scene's
    // pointerdown handler never runs, and the player simply does not move.
    // Send the mouse events Phaser actually listens for, and the matching
    // pointer events too so any non-Phaser listener sees a normal click.
    const move = pointerEventInit(pt.clientX, pt.clientY, { buttons: 0 });
    const down = pointerEventInit(pt.clientX, pt.clientY);
    const up = pointerEventInit(pt.clientX, pt.clientY, { buttons: 0 });

    send(canvas, new PointerEvent('pointermove', move));
    send(canvas, new MouseEvent('mousemove', move));
    await sleepFrames(1);

    guard();
    const open = { canvas, up };
    pointersDown.add(open);
    send(canvas, new PointerEvent('pointerdown', down));
    send(canvas, new MouseEvent('mousedown', down));
    await sleepFrames(Math.max(1, Math.round(holdMs / 16)));

    if (!pointersDown.delete(open) && everHeld) return true; // releaseAll already sent it
    send(canvas, new PointerEvent('pointerup', up));
    send(canvas, new MouseEvent('mouseup', up));
    return true;
}

/**
 * Why a player could not press `el`: 'disabled' (it, or the form control it sits in, is disabled,
 * itself or by a disabled fieldset), 'aria-disabled' (it or an ancestor is greyed that way), or
 * null when it can be pressed. clickElement's synthetic events reach the handlers of a disabled
 * button, which a real click never does, so every helper that presses a control asks this first.
 */
export function disabledState(el) {
    if (!el) return null;
    const control = el.closest?.('button, input, select, textarea, option') || el;
    if (control.disabled === true || control.matches?.(':disabled')) return 'disabled';
    if (el.closest?.('[aria-disabled="true"]')) return 'aria-disabled';
    return null;
}

/**
 * Dispatch a real click on a DOM element (minigame overlays are plain HTML).
 * Uses a full pointerdown/mousedown/mouseup/click sequence so handlers bound
 * to any of those all fire, as they would for a human click.
 */
export function clickElement(el) {
    guard();
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    send(el, new PointerEvent('pointerdown', pointerEventInit(cx, cy)));
    send(el, new MouseEvent('mousedown', pointerEventInit(cx, cy)));
    send(el, new PointerEvent('pointerup', pointerEventInit(cx, cy, { buttons: 0 })));
    send(el, new MouseEvent('mouseup', pointerEventInit(cx, cy, { buttons: 0 })));
    send(el, new MouseEvent('click', pointerEventInit(cx, cy, { buttons: 0 })));
    return true;
}

/**
 * Type into a text input/textarea the way a human would: focus, then per
 * character fire keydown, set the value, fire input, fire keyup. Minigames
 * that validate on 'input' or on 'keydown' both see what they expect.
 */
export async function typeInto(el, text, { perCharMs = 20 } = {}) {
    guard();
    if (!el) return false;
    el.focus();
    for (const ch of String(text)) {
        guard();
        send(el, new KeyboardEvent('keydown', { ...keyEventInit(ch), bubbles: true }));
        el.value = (el.value || '') + ch;
        send(el, new Event('input', { bubbles: true }));
        send(el, new KeyboardEvent('keyup', { ...keyEventInit(ch), bubbles: true }));
        if (perCharMs) await sleep(perCharMs);
    }
    guard();
    send(el, new Event('change', { bubbles: true }));
    return true;
}

/** Resolve after `n` rendered frames (requestAnimationFrame). */
export function sleepFrames(n = 1) {
    return new Promise(resolve => {
        let remaining = Math.max(1, n);
        const step = () => {
            remaining -= 1;
            if (remaining <= 0) resolve();
            else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    });
}

export function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
