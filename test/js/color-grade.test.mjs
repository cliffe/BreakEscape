// Per-scenario colour grade (systems/color-grade.js): the matrix, the clamps, the off switch,
// and that applyColorGrade adds one ColorMatrix to the main camera and can remove it again.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    gradeMatrix, normaliseGrade, readGradeConfig, gradeSwitchedOff, applyColorGrade, setGradeMatrix, keepGradeSized,
    SATURATION_RANGE, CONTRAST_RANGE
} from '../../public/break_escape/js/systems/color-grade.js';

const IDENTITY = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('an empty config gives the identity matrix and normalises to null', () => {
    assert.deepEqual(gradeMatrix({}), IDENTITY);
    assert.deepEqual(gradeMatrix(null), IDENTITY);
    assert.equal(normaliseGrade({}), null);
    assert.equal(normaliseGrade({ saturation: 0, contrast: 0 }), null);
    assert.equal(normaliseGrade(undefined), null);
});

test('saturation -1 (past the clamp) is clamped, and saturation -0.8 leaves rows summing to 1', () => {
    const m = gradeMatrix({ saturation: -0.8 });
    for (let row = 0; row < 3; row++) {
        close(m[row * 5] + m[row * 5 + 1] + m[row * 5 + 2], 1);   // grey stays grey
        close(m[row * 5 + 4], 0);                                   // no contrast offset
    }
    // The three rows differ only by the diagonal weight: 0.2 of the original colour kept.
    close(m[0] - m[5], 0.2);
});

test('full desaturation (matrix built directly at the clamp floor) mixes toward luma', () => {
    const m = gradeMatrix({ saturation: SATURATION_RANGE[0] });
    // Red channel out for pure red in = 0.299 * 0.8 + 0.2 ... luma share plus kept colour
    close(m[0], 0.299 * 0.8 + 0.2);
    close(m[1], 0.587 * 0.8);
    close(m[2], 0.114 * 0.8);
});

test('contrast pins the offset entries in 0-255 units, pivoting on mid grey', () => {
    const m = gradeMatrix({ contrast: 0.1 });
    close(m[0], 1.1); close(m[6], 1.1); close(m[12], 1.1);
    close(m[4], -12.8); close(m[9], -12.8); close(m[14], -12.8);
    close(m[18], 1); close(m[19], 0);
    // A mid-grey (128) pixel stays 128.
    close(m[0] * 128 + m[4], 128);
});

test('saturation then contrast compose: grey pixels keep the contrast mapping', () => {
    const m = gradeMatrix({ saturation: -0.4, contrast: 0.08 });
    const out = (v) => m[0] * v + m[1] * v + m[2] * v + m[4];
    close(out(128), 128);
    close(out(200), 128 + (200 - 128) * 1.08);
});

test('clamps', () => {
    assert.deepEqual(normaliseGrade({ saturation: -5, contrast: 5 }), { saturation: SATURATION_RANGE[0], contrast: CONTRAST_RANGE[1] });
    assert.deepEqual(normaliseGrade({ saturation: 5, contrast: -5 }), { saturation: SATURATION_RANGE[1], contrast: CONTRAST_RANGE[0] });
    assert.deepEqual(normaliseGrade({ saturation: 'x', contrast: NaN, }), null);
    assert.equal(SATURATION_RANGE[0], -0.8); assert.equal(SATURATION_RANGE[1], 0.3);
    assert.equal(CONTRAST_RANGE[0], -0.3); assert.equal(CONTRAST_RANGE[1], 0.3);
});

test('the off switch: ?grade=off and localStorage breakEscapeGrade=off', () => {
    const scenario = { colorGrade: { saturation: -0.4, contrast: 0.08 } };
    const noStore = { getItem: () => null };
    assert.deepEqual(readGradeConfig(scenario, { search: '' }, noStore), { saturation: -0.4, contrast: 0.08 });
    assert.equal(readGradeConfig(scenario, { search: '?grade=off' }, noStore), null);
    assert.equal(readGradeConfig(scenario, { search: '?x=1&grade=OFF' }, noStore), null);
    assert.deepEqual(readGradeConfig(scenario, { search: '?grade=on' }, noStore), { saturation: -0.4, contrast: 0.08 });
    assert.equal(readGradeConfig(scenario, { search: '' }, { getItem: (k) => (k === 'breakEscapeGrade' ? 'off' : null) }), null);
    assert.equal(gradeSwitchedOff({ search: '' }, { getItem: () => { throw new Error('no storage'); } }), false);
});

test('a scenario without colorGrade is untouched', () => {
    assert.equal(readGradeConfig({}, { search: '' }, { getItem: () => null }), null);
    assert.equal(readGradeConfig(null, { search: '' }, { getItem: () => null }), null);
});

function fakeScene() {
    const added = []; const removed = [];
    const postFX = {
        addColorMatrix() { const fx = { set(m) { fx.matrix = m; } }; added.push(fx); return fx; },
        remove(fx) { removed.push(fx); }
    };
    return { scene: { sys: { game: { renderer: { type: 2 } } }, cameras: { main: { postFX } } }, added, removed };
}

test('applyColorGrade adds one matrix, replaces it, and removes it on null', () => {
    const { scene, added, removed } = fakeScene();
    const used = applyColorGrade(scene, { saturation: -0.4, contrast: 0.08 });
    assert.deepEqual(used, { saturation: -0.4, contrast: 0.08 });
    assert.equal(added.length, 1);
    assert.equal(added[0].matrix.length, 20);
    applyColorGrade(scene, { saturation: -0.2 });
    assert.equal(added.length, 2); assert.equal(removed.length, 1);
    assert.equal(removed[0], added[0]);
    assert.equal(applyColorGrade(scene, null), null);
    assert.equal(removed.length, 2);
    assert.equal(removed[1], added[1]);
});

// A camera whose postFX builds a post pipeline the way Phaser 3.60 does: one render target at the renderer's
// size with autoResize off, so its resize() does nothing until autoResize is turned on.
function sizedScene(w = 640, h = 400) {
    const listeners = new Set();
    const renderer = { type: 2, width: w, height: h };
    const resizeRenderer = (nw, nh) => { renderer.width = nw; renderer.height = nh; listeners.forEach((fn) => fn(nw, nh)); };
    const makeTarget = () => {
        const rt = {
            width: renderer.width, height: renderer.height, autoResize: false,
            setAutoResize(on) { if (on && !rt.autoResize) listeners.add(rt.resize); rt.autoResize = on; return rt; },
            resize(nw, nh) { if (!rt.autoResize) return rt; rt.width = nw; rt.height = nh; return rt; },
        };
        return rt;
    };
    const cam = { postPipelines: [] };
    cam.postFX = {
        addColorMatrix() {
            const fx = { set(m) { fx.matrix = m; } };
            cam.postPipelines.push({ controller: fx, renderer, renderTargets: [makeTarget()] });
            return fx;
        },
        remove(fx) { cam.postPipelines = cam.postPipelines.filter((p) => p.controller !== fx); },
    };
    return { scene: { sys: { game: { renderer } }, cameras: { main: cam } }, cam, resizeRenderer };
}

test('the grade render target follows a renderer resize (applyColorGrade)', () => {
    const { scene, cam, resizeRenderer } = sizedScene(640, 400);
    applyColorGrade(scene, { saturation: -0.2 });
    const rt = cam.postPipelines[0].renderTargets[0];
    assert.equal(rt.autoResize, true);
    resizeRenderer(1280, 800);          // zoom 2 to zoom 1
    assert.deepEqual([rt.width, rt.height], [1280, 800]);
    resizeRenderer(844, 390);           // phone rotated
    assert.deepEqual([rt.width, rt.height], [844, 390]);
    applyColorGrade(scene, null);
});

test('the grade render target follows a renderer resize (setGradeMatrix, the room-grade path)', () => {
    const { scene, cam, resizeRenderer } = sizedScene(640, 400);
    setGradeMatrix({ saturation: -0.1, contrast: 0.05 }, scene);
    setGradeMatrix({ saturation: -0.3, contrast: 0.1 }, scene);      // updated in place, no second pipeline
    assert.equal(cam.postPipelines.length, 1);
    resizeRenderer(427, 267);           // zoom 3
    const rt = cam.postPipelines[0].renderTargets[0];
    assert.deepEqual([rt.width, rt.height], [427, 267]);
    setGradeMatrix(null, scene);
    assert.equal(cam.postPipelines.length, 0);
});

test('the shared Utility frames (fullFrame1/2, halfFrame1/2) follow a renderer resize too', () => {
    const { scene, cam, resizeRenderer } = sizedScene(640, 400);
    const renderer = scene.sys.game.renderer;
    // Phaser's RenderTarget: scale applied inside resize, nothing done while autoResize is off
    const listeners = [];
    const utilTarget = (scale) => {
        const rt = {
            scale, width: 640 * scale, height: 400 * scale, autoResize: false,
            setAutoResize(on) { if (on && !rt.autoResize) listeners.push(rt.resize); rt.autoResize = on; return rt; },
            resize(w, h) { if (!rt.autoResize) return rt; rt.width = w * rt.scale; rt.height = h * rt.scale; return rt; },
        };
        return rt;
    };
    const util = [utilTarget(1), utilTarget(1), utilTarget(0.5), utilTarget(0.5)];
    renderer.pipelines = { UTILITY_PIPELINE: { renderTargets: util } };
    applyColorGrade(scene, { saturation: -0.2 });
    resizeRenderer(1280, 800);
    listeners.forEach((fn) => fn(1280, 800));
    assert.deepEqual(util.map((t) => [t.width, t.height]), [[1280, 800], [1280, 800], [640, 400], [640, 400]]);
    assert.ok(util.every((t) => t.autoResize));
    applyColorGrade(scene, null);
    assert.equal(cam.postPipelines.length, 0);
});

test('keepGradeSized sizes the target now and leaves an unknown effect alone', () => {
    const { cam } = sizedScene(640, 400);
    const fx = cam.postFX.addColorMatrix();
    const pipe = cam.postPipelines[0];
    pipe.renderer.width = 1000; pipe.renderer.height = 700;     // resized before the fix ran
    assert.equal(keepGradeSized(cam, fx), true);
    assert.deepEqual([pipe.renderTargets[0].width, pipe.renderTargets[0].height], [1000, 700]);
    assert.equal(keepGradeSized(cam, {}), false);
    assert.equal(keepGradeSized({}, fx), false);
});

test('applyColorGrade does nothing without postFX (Canvas) or with no grade', () => {
    assert.equal(applyColorGrade({ cameras: { main: {} } }, { saturation: -0.4 }), null);
    const { scene, added } = fakeScene();
    assert.equal(applyColorGrade(scene, {}), null);
    assert.equal(added.length, 0);
});
