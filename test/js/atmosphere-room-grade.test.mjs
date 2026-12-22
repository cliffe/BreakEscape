// Room grade (systems/atmosphere/room-grade.js): lerp maths and clamps, the target per room (a room without a grade
// goes back to the scenario's colorGrade), one postFX throughout, Off leaving initColorGrade's state alone.
// Run with: node test/js/atmosphere-room-grade.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = { location: { search: '' }, localStorage: { getItem: () => null } };
const { applyColorGrade, gradeMatrix } = await import('../../public/break_escape/js/systems/color-grade.js');
const rg = await import('../../public/break_escape/js/systems/atmosphere/room-grade.js');
await rg.loadGradeModule();
const { effectConfig } = await import('../../public/break_escape/js/systems/atmosphere/registry.js');
const { lerpGrade, targetGrade, stepRoomGrade, resetRoomGrade, roomGradeEnabled, LERP_MS, MILD_GRADE } = rg;

const BASE = { saturation: -0.4, contrast: 0.08 };
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

function fakeScene() {
    const added = []; const removed = [];
    const postFX = {
        addColorMatrix() { const fx = { sets: 0, set(m) { fx.sets++; fx.matrix = m; } }; added.push(fx); return fx; },
        remove(fx) { removed.push(fx); },
    };
    return { scene: { sys: { game: { renderer: { type: 2 } } }, cameras: { main: { postFX } } }, added, removed };
}

const scenarioWith = (colorGrade) => ({
    ...(colorGrade ? { colorGrade } : {}),
    atmosphere: { roomGrade: false },
    rooms: { quay: { lighting: {} }, undercroft: { lighting: { atmosphere: { roomGrade: MILD_GRADE } } }, hall: { lighting: { atmosphere: { roomGrade: { saturation: -0.5, contrast: 0.1 } } } } },
});
const regOf = (level = 'full') => ({ effectiveLevel: () => level, effectOn: (id, sc, room) => level !== 'off' && effectConfig(id, sc, room) !== null });

/** Run the lerp for a number of 33 ms ticks in a room. */
function run(scene, scenario, room, ticks, reg = regOf(), base) {
    for (let i = 0; i < ticks; i++) stepRoomGrade(33, { scenario, room, scene, registry: reg, base });
}

test.beforeEach(() => { resetRoomGrade(); globalThis.window = { location: { search: '' }, localStorage: { getItem: () => null } }; });

test('lerpGrade: endpoints, midpoint, clamped progress, and no allocation when given an output', () => {
    const out = { saturation: 0, contrast: 0 };
    assert.equal(lerpGrade(BASE, MILD_GRADE, 0, out), out);
    close(out.saturation, BASE.saturation); close(out.contrast, BASE.contrast);
    lerpGrade(BASE, MILD_GRADE, 1, out);
    close(out.saturation, MILD_GRADE.saturation); close(out.contrast, MILD_GRADE.contrast);
    lerpGrade(BASE, MILD_GRADE, 0.5, out);
    close(out.saturation, (BASE.saturation + MILD_GRADE.saturation) / 2);
    lerpGrade(BASE, MILD_GRADE, 7, out);
    close(out.saturation, MILD_GRADE.saturation);
    lerpGrade(BASE, MILD_GRADE, -3, out);
    close(out.saturation, BASE.saturation);
    lerpGrade(null, MILD_GRADE, 0.5, out);                       // null is "no grade": zeros
    close(out.saturation, MILD_GRADE.saturation / 2);
});

test('the lerp is monotone from start to end (no overshoot past either grade)', () => {
    const out = { saturation: 0, contrast: 0 };
    let prev = BASE.saturation;
    for (let p = 0; p <= 1.0001; p += 0.05) {
        lerpGrade(BASE, MILD_GRADE, p, out);
        assert.ok(out.saturation >= prev - 1e-12 && out.saturation <= MILD_GRADE.saturation + 1e-12);
        prev = out.saturation;
    }
});

test('targetGrade: the room grade when on; the scenario colorGrade when the room has none or the effect is off', () => {
    const sc = scenarioWith(BASE);
    assert.deepEqual(targetGrade(sc, 'undercroft', true, BASE), MILD_GRADE);
    assert.deepEqual(targetGrade(sc, 'quay', true, BASE), BASE);
    assert.deepEqual(targetGrade(sc, 'undercroft', false, BASE), BASE);
    assert.equal(targetGrade(scenarioWith(null), 'quay', true, null), null);
});

test('targetGrade clamps a room grade to the colorGrade ranges', () => {
    const sc = { atmosphere: { roomGrade: { saturation: -3, contrast: 9 } }, rooms: {} };
    assert.deepEqual(targetGrade(sc, 'r', true, null), { saturation: -0.8, contrast: 0.3 });
});

test('the grade follows only the player room: lerp to the undercroft, back to the base in the quay, one postFX throughout', () => {
    const sc = scenarioWith(BASE);
    const { scene, added, removed } = fakeScene();
    applyColorGrade(scene, BASE);                               // what initColorGrade does at game start
    assert.equal(added.length, 1);
    run(scene, sc, 'quay', 3, regOf(), BASE);
    assert.equal(added[0].sets, 1, 'in the quay nothing changes: the base grade is already on');
    run(scene, sc, 'undercroft', 1, regOf(), BASE);             // target changes: the lerp starts
    run(scene, sc, 'undercroft', Math.ceil(LERP_MS / 33) + 2, regOf(), BASE);
    assert.deepEqual(rg.roomGradeState().cur.saturation, MILD_GRADE.saturation);
    assert.ok(added[0].sets > 10, 'lerped in place over many steps');
    const mid = added[0].sets;
    run(scene, sc, 'quay', Math.ceil(LERP_MS / 33) + 2, regOf(), BASE);
    assert.ok(added[0].sets > mid);
    close(rg.roomGradeState().cur.saturation, BASE.saturation);   // back to colorGrade, not to nothing
    close(rg.roomGradeState().cur.contrast, BASE.contrast);
    assert.equal(added.length, 1, 'no addColorMatrix per frame');
    assert.equal(removed.length, 0);
    applyColorGrade(scene, null);                               // clear the module-level effect for the next test
});

test('a room with a grade, then none, in a scenario with no colorGrade: removed once at the end of the lerp', () => {
    const sc = scenarioWith(null);
    const { scene, added, removed } = fakeScene();
    applyColorGrade(scene, null);
    run(scene, sc, 'quay', 2, regOf(), null);
    assert.equal(added.length, 0);
    run(scene, sc, 'undercroft', 25, regOf(), null);
    assert.equal(added.length, 1);
    run(scene, sc, 'quay', 25, regOf(), null);
    assert.equal(added.length, 1);
    assert.equal(removed.length, 1, 'removed once');
    assert.equal(rg.roomGradeState().cur, null);
});

test('the lerp takes LERP_MS: not done halfway, done after', () => {
    const sc = scenarioWith(BASE);
    const { scene } = fakeScene();
    applyColorGrade(scene, BASE);
    run(scene, sc, 'quay', 1, regOf(), BASE);
    run(scene, sc, 'hall', 1, regOf(), BASE);
    run(scene, sc, 'hall', Math.floor(LERP_MS / 2 / 33), regOf(), BASE);
    assert.equal(rg.roomGradeState().lerping, true);
    assert.ok(rg.roomGradeState().cur.saturation > -0.5 && rg.roomGradeState().cur.saturation < BASE.saturation);
    run(scene, sc, 'hall', Math.ceil(LERP_MS / 33) + 1, regOf(), BASE);
    assert.equal(rg.roomGradeState().lerping, false);
    close(rg.roomGradeState().cur.saturation, -0.5);
    applyColorGrade(scene, null);
});

test('level Off: the step touches nothing and records what initColorGrade left (the scenario state)', () => {
    const sc = scenarioWith(BASE);
    const { scene, added, removed } = fakeScene();
    applyColorGrade(scene, null);                                // initColorGrade at Off removes the grade
    globalThis.window.atmosphere = { gradeAllowed: () => false };
    run(scene, sc, 'undercroft', 40, regOf('off'));
    assert.equal(added.length, 0);
    assert.equal(removed.length, 0);
    assert.equal(rg.roomGradeState().cur, null);
    assert.equal(rg.roomGradeState().lerping, false);
});

test('roomGradeEnabled: only a scenario that configures roomGrade somewhere runs the ticker', () => {
    assert.equal(roomGradeEnabled(scenarioWith(BASE)), true);
    assert.equal(roomGradeEnabled({ atmosphere: { vignette: true }, rooms: { a: {} } }), false);
    assert.equal(roomGradeEnabled({ rooms: { a: {} } }), false);
    assert.equal(roomGradeEnabled({ atmosphere: { roomGrade: MILD_GRADE }, rooms: {} }), true);
});

test('MILD_GRADE is the owner choice and builds a matrix that is not the identity', () => {
    assert.deepEqual(MILD_GRADE, { saturation: -0.2, contrast: 0.06 });
    assert.notDeepEqual(gradeMatrix(MILD_GRADE), gradeMatrix({}));
});
