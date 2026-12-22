/**
 * Per-scenario colour grade: one ColorMatrix on the main camera, for saturation and
 * contrast only. Darkness and tint stay with lighting.js's per-room `ambient`, which
 * multiplies on top. Off unless the scenario sets it, so a scenario without the key
 * renders exactly as before.
 *
 * Scenario (top level):
 *   "colorGrade": { "saturation": -0.4, "contrast": 0.08 }
 * Clamps: saturation -0.8 to 0.3, contrast -0.3 to 0.3. Zero means no change.
 * Switch off with ?grade=off or localStorage breakEscapeGrade=off.
 *
 * Reached through window (set by the import in main.js) so game.js gains no import:
 *   window.initColorGrade(scene, scenario)   game.js create, once
 *   window.setColorGrade(cfg | null)         test hook: change or remove the grade live
 *
 * The grade runs on the main camera's finished frame, so it also dulls the light map,
 * glows and in-canvas overlays. The DOM HUD is not graded. WebGL only; the Canvas
 * renderer has no postFX and the grade is skipped.
 */

export const SATURATION_RANGE = [-0.8, 0.3];
export const CONTRAST_RANGE = [-0.3, 0.3];

// Rec. 601 luma weights: saturation -1 would give equal RGB rows.
const LUMA = [0.299, 0.587, 0.114];

const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** The clamped { saturation, contrast }, or null when the grade does nothing. */
export function normaliseGrade(cfg) {
    if (!cfg || typeof cfg !== 'object') return null;
    const saturation = clamp(num(cfg.saturation), SATURATION_RANGE);
    const contrast = clamp(num(cfg.contrast), CONTRAST_RANGE);
    if (saturation === 0 && contrast === 0) return null;
    return { saturation, contrast };
}

/**
 * The 20-number ColorMatrix (4 rows of 5) for saturation followed by contrast. The
 * offset entries (4, 9, 14, 19) are in 0-255 units, as Phaser 3.60's matrix expects.
 */
export function gradeMatrix(cfg) {
    const g = normaliseGrade(cfg) || { saturation: 0, contrast: 0 };
    const s = 1 + g.saturation;
    const k = 1 + g.contrast;
    const offset = 128 * (1 - k);           // pivot on mid grey (128)
    const out = new Array(20).fill(0);
    for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
            // Saturation row (a mix toward luma), then scaled by the contrast gain.
            out[row * 5 + col] = k * (LUMA[col] * (1 - s) + (row === col ? s : 0));
        }
        out[row * 5 + 4] = offset;
    }
    out[18] = 1;                            // alpha passes through
    return out;
}

/** The grade for a scenario, or null (no key, both zero, or switched off). */
export function readGradeConfig(scenario, location, storage) {
    const loc = location ?? (typeof window !== 'undefined' ? window.location : null);
    const store = storage ?? (typeof window !== 'undefined' ? safeStorage() : null);
    if (gradeSwitchedOff(loc, store)) return null;
    // The player's atmosphere level "off" (Settings, systems/atmosphere/) removes the grade too
    if (typeof window !== 'undefined' && window.atmosphere?.gradeAllowed?.() === false) return null;
    return normaliseGrade(scenario?.colorGrade);
}

function safeStorage() {
    try { return window.localStorage; } catch (e) { return null; }
}

export function gradeSwitchedOff(location, storage) {
    try {
        const q = new URLSearchParams(location?.search || '');
        if ((q.get('grade') || '').toLowerCase() === 'off') return true;
    } catch (e) { /* no query */ }
    try {
        if ((storage?.getItem?.('breakEscapeGrade') || '').toLowerCase() === 'off') return true;
    } catch (e) { /* no storage */ }
    return false;
}

let activeFx = null;
let activeScene = null;

function webglCamera(scene) {
    const P = typeof window !== 'undefined' ? window.Phaser : null;
    if (P && scene?.sys?.game?.renderer?.type !== P.WEBGL) return null;
    return scene?.cameras?.main?.postFX ? scene.cameras.main : null;
}

/**
 * Phaser 3.60 makes a post pipeline's render target with autoResize off, so it keeps the size it had when the
 * grade was added. After a zoom change, window resize or rotation the camera then drew the world into a frame
 * buffer of the old size and the view came out offset or stretched. This turns autoResize on for the grade's
 * pipeline and sizes it to the renderer now; the renderer's resize event keeps it in step from then on (the
 * target's destroy removes that listener). Returns true when a pipeline was found.
 */
export function keepGradeSized(cam, fx) {
    const pipe = (cam?.postPipelines || []).find((p) => p.controller === fx);
    const renderer = pipe?.renderer;
    if (!renderer) return false;
    // The ColorMatrix also draws through the Utility pipeline's shared fullFrame1/2 and halfFrame1/2, made the
    // same way (autoResize off); left alone they squeeze the frame into the boot-size buffer. RenderTarget.resize
    // applies the half frames' 0.5 scale itself.
    const targets = [...(pipe.renderTargets || []), ...(renderer.pipelines?.UTILITY_PIPELINE?.renderTargets || [])];
    for (const rt of targets) {
        rt.setAutoResize?.(true);
        rt.resize?.(renderer.width, renderer.height);
    }
    return true;
}

/** Apply (or replace, or with null remove) the grade on the main camera. Returns the config used. */
export function applyColorGrade(scene, cfg) {
    const cam = webglCamera(scene);
    if (!cam) return null;
    const grade = normaliseGrade(cfg);
    if (activeFx && activeScene === scene) {
        try { cam.postFX.remove(activeFx); } catch (e) { /* already gone */ }
        activeFx = null;
    }
    activeScene = scene;
    if (!grade) return null;
    const fx = cam.postFX.addColorMatrix?.();
    if (!fx) return null;
    keepGradeSized(cam, fx);
    fx.set(gradeMatrix(grade));
    activeFx = fx;
    return grade;
}

/**
 * Change the grade in place: the same ColorMatrix effect is updated with `set`, never removed and re-added, so a
 * per-room grade can move a little each frame (systems/atmosphere/room-grade.js) without a new postFX each call.
 * The effect is made on first use. A grade that does nothing (null, or both zero) removes it, once.
 * Returns the clamped grade, or null. With no `scene` it uses the one the grade was last set on; slice A3 passes the
 * Phaser scene it draws in (window.game is a Game, not a Scene, so it is no fallback).
 */
export function setGradeMatrix(cfg, scene = activeScene) {
    const cam = webglCamera(scene);
    if (!cam) return null;
    const grade = normaliseGrade(cfg);
    if (!grade) {
        if (activeFx) { try { cam.postFX.remove(activeFx); } catch (e) { /* already gone */ } activeFx = null; }
        return null;
    }
    if (!activeFx) {
        activeFx = cam.postFX.addColorMatrix?.() || null;
        if (!activeFx) return null;
        keepGradeSized(cam, activeFx);
        activeScene = scene;
    }
    activeFx.set(gradeMatrix(grade));
    return grade;
}

if (typeof window !== 'undefined') {
    window.setGradeMatrix = setGradeMatrix;
    window.initColorGrade = (scene, scenario) => applyColorGrade(scene, readGradeConfig(scenario));
    window.setColorGrade = (cfg) => applyColorGrade(activeScene || window.game, cfg);
    window.colorGradeMatrix = gradeMatrix;
    window.keepPostFxSized = keepGradeSized;   // any object with postPipelines (npc-sprite-style.js glow)
}
