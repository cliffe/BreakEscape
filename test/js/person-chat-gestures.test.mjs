// NPC portrait gestures (`# gesture:give` in ink): the gesture timeline, the renderer drawing the
// gesture body with the live viseme face over it (so lip sync and blinks carry on mid-gesture),
// and the tag queue that plays a gesture with the next NPC line.
// Run with: bin/test-js test/js/person-chat-gestures.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'gestures-'));
mkdirSync(join(dir, 'minigames/person-chat'), { recursive: true });
mkdirSync(join(dir, 'ui'), { recursive: true });
copyFileSync(join(js, 'config.js'), join(dir, 'config.js'));
for (const f of ['person-chat-portraits.js', 'lip-sync.js', 'person-chat-camera.js', 'gesture-timeline.js', 'chat-background-fx.js', 'chat-background-fx-catalogue.js']) {
    copyFileSync(join(js, 'minigames/person-chat', f), join(dir, 'minigames/person-chat', f));
}
mkdirSync(join(dir, 'utils'), { recursive: true });
copyFileSync(join(js, 'utils/player-avatar.js'), join(dir, 'utils/player-avatar.js'));
writeFileSync(join(dir, 'ui/pretext-chrome.js'), 'export function influenceTintFilter() { return ""; }\n');

globalThis.window = globalThis;
globalThis.document = { getElementById: () => null, querySelector: () => null };
globalThis.requestAnimationFrame = () => 0;
console.log = () => {}; console.warn = () => {};
const Portraits = (await import(pathToFileURL(join(dir, 'minigames/person-chat/person-chat-portraits.js')))).default;
const { startGesture, gestureFrameAt, gestureTags, DEFAULT_MIN_HOLD_MS } =
    await import(pathToFileURL(join(dir, 'minigames/person-chat/gesture-timeline.js')));

// --- timeline -------------------------------------------------------------------------------

const GIVE = { frames: [1, 2, 3, 4, 5, 6], fps: 10, hold: 3, minHoldMs: 200 }; // 100 ms a frame

test('a gesture plays up to its hold frame, holds while the line is spoken, then plays out', () => {
    const s = startGesture(GIVE, 0);
    assert.deepEqual([0, 100, 200, 399].map(t => gestureFrameAt(s, t, true)), [1, 2, 3, 4]);
    // still speaking long after: stays on the hold frame
    assert.equal(gestureFrameAt(s, 5000, true), 4);
    // speech ends at 6000: the rest plays from there and the gesture ends
    assert.equal(gestureFrameAt(s, 6000, false), 5);
    assert.equal(gestureFrameAt(s, 6100, false), 6);
    assert.equal(gestureFrameAt(s, 6200, false), null);
});

test('a short or silent line still holds the gesture for minHoldMs', () => {
    const s = startGesture(GIVE, 0);
    assert.equal(gestureFrameAt(s, 450, false), 4);     // 50 ms into the hold
    assert.equal(gestureFrameAt(s, 599, false), 4);     // 199 ms
    assert.equal(gestureFrameAt(s, 600, false), 5);     // released at 200 ms
    assert.equal(gestureFrameAt(s, 700, false), 6);
    assert.equal(gestureFrameAt(s, 800, false), null);
});

test('without a hold the clip plays straight through; empty or missing gestures never start', () => {
    const s = startGesture({ frames: [1, 2, 3], fps: 10 }, 1000);
    assert.deepEqual([1000, 1100, 1250, 1300].map(t => gestureFrameAt(s, t, true)), [1, 2, 3, null]);
    assert.equal(startGesture({ frames: [] }, 0), null);
    assert.equal(startGesture(undefined, 0), null);
    assert.equal(gestureFrameAt(null, 0, true), null);
    assert.equal(startGesture({ frames: [1, 2], hold: 1 }, 0).minHoldMs, DEFAULT_MIN_HOLD_MS);
});

test('gesture tags are read from a line\'s tags, case and spacing ignored', () => {
    assert.deepEqual(gestureTags(['speaker:npc', 'gesture:give', ' Gesture : Nod ', 'give_item:lockpick']), ['give', 'nod']);
    assert.deepEqual(gestureTags(['gesture:', 'gestures:give', 'x gesture:give']), []);
    assert.deepEqual(gestureTags(undefined), []);
});

// --- renderer --------------------------------------------------------------------------------

function fakeCtx(draws) {
    return {
        fillStyle: '', filter: 'none', imageSmoothingEnabled: true,
        fillRect() {}, save() {}, restore() {}, translate() {}, scale() {},
        drawImage(img, ...a) { draws.push({ img, a }); }
    };
}

const VISEMES = { image: { name: 'visemes', width: 896, height: 128 }, frameSize: 128, columnFor: { rest: 0 } };
const FACE = [58, 25, 20, 16];
const SHEET = {
    image: { name: 'gestures', width: 896, height: 128 }, frameSize: 128, faceRect: FACE,
    gestures: { give: { frames: [1, 2, 3, 4, 5, 6], fps: 8, hold: 3 } }
};

function make(npc = { id: 'kevin', spriteVisemes: 'v.png', spriteGestures: 'g.png' }) {
    const draws = [];
    const p = new Portraits({}, npc, { clientWidth: 1280, clientHeight: 720 }, null);
    p.canvas = { width: 1280, height: 720 };
    p.ctx = fakeCtx(draws);
    p.flipped = true;
    p.view = { pan: 1, zoom: 1, shift: 0.2 };
    p.visemeSheet = VISEMES;
    p.gestureSheet = SHEET;
    p._gesturePath = npc.spriteGestures;
    return { p, draws };
}

test('a clipped frame draws only the face rect, in place, at the whole-frame scale', () => {
    const { p, draws } = make();
    p.drawPortraitFrame(VISEMES.image, 2 * 128, 0, 128, 128);
    p.drawPortraitFrame(VISEMES.image, 2 * 128, 0, 128, 128, FACE);
    const [full, face] = draws.map(d => d.a);
    const scale = full[6] / full[2];
    assert.deepEqual(face.slice(0, 4), [256 + 58, 25, 20, 16]);                 // source: the face of column 2
    assert.deepEqual(face.slice(4), [full[4] + 58 * scale, full[5] + 25 * scale, 20 * scale, 16 * scale]);
});

test('mid-gesture the body comes from the gesture sheet and the face from the live viseme column', () => {
    const { p, draws } = make();
    p._getCurrentVisemeColumn = () => 4;                    // mouth wide open, as if talking
    assert.equal(p.playGesture('give'), true);
    p.render();
    const sheetDraws = draws.filter(d => d.img === SHEET.image || d.img === VISEMES.image);
    assert.equal(sheetDraws.length, 2);
    assert.equal(sheetDraws[0].img, SHEET.image);
    assert.deepEqual(sheetDraws[0].a.slice(0, 4), [1 * 128, 0, 128, 128]);     // first gesture frame
    assert.equal(sheetDraws[1].img, VISEMES.image);
    assert.deepEqual(sheetDraws[1].a.slice(0, 4), [4 * 128 + 58, 25, 20, 16]); // face of the talking column
});

test('with no gesture running the viseme column is drawn whole', () => {
    const { p, draws } = make();
    p._getCurrentVisemeColumn = () => 1;
    p.render();
    const sheetDraws = draws.filter(d => d.img === SHEET.image || d.img === VISEMES.image);
    assert.equal(sheetDraws.length, 1);
    assert.deepEqual(sheetDraws[0].a.slice(0, 4), [128, 0, 128, 128]);
});

test('unknown gestures and speakers without a sheet are skipped, never thrown', () => {
    const { p } = make();
    assert.equal(p.playGesture('juggle'), false);
    const bare = make({ id: 'sam', spriteVisemes: 'v.png' }).p;
    bare.gestureSheet = null;
    assert.equal(bare.playGesture('give'), false);
    const player = make({ id: 'player', spriteGestures: 'g.png' }).p;
    assert.equal(player.playGesture('give'), false);
});

test('the same speaker\'s next line keeps a running gesture; another speaker ends it', () => {
    const { p } = make();
    p.playGesture('give');
    p._setupGestureSheet();
    assert.ok(p._gesture, 'same sheet: gesture kept');
    p.npc = { id: 'player' };
    p._setupGestureSheet();
    assert.equal(p._gesture, null);
});
