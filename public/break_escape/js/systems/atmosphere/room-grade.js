/**
 * roomGrade (EH2 slice A3): a colour grade per room, moved to over 600 ms when the player changes room.
 *
 * The grade is one ColorMatrix on the camera, so it follows the room the player is in, not every visible room. The
 * registry still builds an (empty) instance per visible room, which gives Settings its switch and the scenario's
 * per-room on/off; the work is done by a registry ticker, because the lerp back to the scenario's `colorGrade` in
 * a room with no roomGrade has to run when no instance exists. A room with no roomGrade (or the effect switched
 * off by the player) lerps back to the scenario's top-level colorGrade, not to nothing.
 *
 * All changes go through color-grade.js setGradeMatrix, which updates the one effect in place: no postFX is added
 * per frame, and a target of "no grade" removes it once, at the end. At level Off the registry's gate in
 * index.js has already re-run initColorGrade, which is the plain scenario state; this file then only records that
 * state and touches nothing, so Off leaves exactly what initColorGrade gives.
 *
 * Config (atmosphere.roomGrade, top level or lighting.atmosphere.roomGrade): { saturation, contrast } with the
 * ranges of colorGrade (clamped by normaliseGrade).
 */
import { registry, effectConfig, scenarioOptsIn, activeSceneOf } from './registry.js';

// color-grade.js is loaded on the first step, not at import: it sets window.initColorGrade and friends when it
// loads (main.js has already loaded it in the game, so this is the same module), and loading it here would swap
// out a stub a harness installed before importing index.js.
let cg = null;
export function loadGradeModule() {
    return cg ? Promise.resolve(cg) : import('../color-grade.js').then((m) => { cg = m; return m; });
}
const normaliseGrade = (c) => cg.normaliseGrade(c);
const readGradeConfig = (s) => cg.readGradeConfig(s);
const setGradeMatrix = (c, scene) => cg.setGradeMatrix(c, scene);

export const LERP_MS = 600;
export const MILD_GRADE = { saturation: -0.2, contrast: 0.06 };   // the owner's choice for the lodge

const ZERO = { saturation: 0, contrast: 0 };
const same = (a, b) => (a?.saturation ?? 0) === (b?.saturation ?? 0) && (a?.contrast ?? 0) === (b?.contrast ?? 0);

/** One step of the lerp, smoothed (smoothstep), written into `out`. p is clamped to 0..1. Pure. */
export function lerpGrade(from, to, p, out = { saturation: 0, contrast: 0 }) {
    const t = Math.min(1, Math.max(0, p));
    const e = t * t * (3 - 2 * t);
    const a = from || ZERO, b = to || ZERO;
    out.saturation = a.saturation + (b.saturation - a.saturation) * e;
    out.contrast = a.contrast + (b.contrast - a.contrast) * e;
    return out;
}

/**
 * The grade the camera should have in a room: the room's roomGrade when the effect is on there, else the scenario's
 * colorGrade (which readGradeConfig drops at level Off or with ?grade=off). Null means no grade. Pure given the
 * `on` answer and the scenario.
 */
export function targetGrade(scenario, roomId, on, base = readGradeConfig(scenario)) {
    if (on) {
        const cfg = effectConfig('roomGrade', scenario, roomId);
        const g = normaliseGrade(cfg);
        if (g) return g;
        if (cfg) return null;     // configured as all zeros: plain, not the base grade
    }
    return base;
}

// The lerp's state
const st = { cur: null, from: null, to: null, elapsed: 0, lerping: false, started: false, scratch: { saturation: 0, contrast: 0 }, room: null, scenario: null };

export function resetRoomGrade() {
    st.cur = null; st.from = null; st.to = null; st.elapsed = 0; st.lerping = false; st.started = false; st.room = null; st.scenario = null;
}

export const roomGradeState = () => ({ cur: st.cur, to: st.to, lerping: st.lerping, room: st.room });

function applyNow(scene, g) {
    setGradeMatrix(g, scene);
    st.cur = g ? { saturation: g.saturation, contrast: g.contrast } : null;
}

/** One ticker step. Exported so tests can drive it with their own deps. */
export function stepRoomGrade(dt, deps = {}) {
    const scenario = deps.scenario ?? window.gameScenario;
    const room = deps.room ?? window.currentPlayerRoom;
    const scene = deps.scene ?? activeSceneOf(window);
    const reg = deps.registry ?? registry;
    if (!scenario || !room || !scene) return;
    if (!cg) { loadGradeModule(); return; }
    if (scenario !== st.scenario) { resetRoomGrade(); st.scenario = scenario; }

    if (reg.effectiveLevel() === 'off') {
        // index.js re-ran initColorGrade: that is the state. Record it and stay out of the way.
        st.cur = readGradeConfig(scenario);
        st.lerping = false; st.started = false; st.room = null;
        return;
    }
    const on = reg.effectOn('roomGrade', scenario, room);
    const target = targetGrade(scenario, room, on, deps.base ?? readGradeConfig(scenario));
    if (!st.started) {
        // First look: the camera already has the scenario grade; start from it, and go straight to the room's
        st.started = true;
        st.cur = deps.base ?? readGradeConfig(scenario);
        st.room = room;
        if (!same(st.cur, target)) applyNow(scene, target);
        st.to = target;
        return;
    }
    if (!same(target, st.to)) {
        st.from = st.cur ? { saturation: st.cur.saturation, contrast: st.cur.contrast } : null;
        st.to = target;
        st.elapsed = 0;
        st.lerping = true;
        st.room = room;
    }
    if (!st.lerping) return;
    st.elapsed += dt;
    const p = st.elapsed / (deps.lerpMs ?? LERP_MS);
    if (p >= 1) {
        applyNow(scene, st.to);
        st.lerping = false;
        return;
    }
    lerpGrade(st.from, st.to, p, st.scratch);
    setGradeMatrix(st.scratch, scene);
    st.cur = st.scratch;      // read as the lerp's start only after being copied (above), so sharing it allocates nothing
}

registry.registerEffect('roomGrade', {
    label: 'Room colour grade',
    cheap: true,
    build() { return {}; },      // nothing to hold: the ticker below does the work
    destroy() {},
});

/** The ticker runs only in a scenario that configures roomGrade somewhere (top level or in a room). */
export const roomGradeEnabled = (scenario) => scenarioOptsIn(scenario)
    && Object.keys(scenario?.rooms || {}).concat(['']).some((r) => effectConfig('roomGrade', scenario, r) !== null);

registry.registerTicker('roomGrade', {
    everyMs: 1000 / 30,
    enabled: roomGradeEnabled,
    update: (time, dt) => stepRoomGrade(dt),
});
