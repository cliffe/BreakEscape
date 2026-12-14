// Door style tint vs the proximity highlight (interactions.js): a door carrying a style tint
// (sprite._restTint, set by doors.js applyDoorTint and door-gates.js) goes blue when the player is
// near and returns to its style tint when they leave, leave the viewport, or the door opens. An
// untinted door (every shipped mission) ends with no tint, exactly as before.
// Run with: node test/js/door-style-highlight-tint.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'door-tint-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));

let n = 0;
function load(rel, overrides = {}) {
    let src = readFileSync(join(js, rel), 'utf8');
    src = src.replace(/^import\s+([\s\S]*?)\s+from\s+'(\.[^']+)';?$/gm, (_, clause) => {
        const file = `stub${++n}.mjs`;
        const ns = clause.match(/^\*\s+as\s+(\w+)$/);
        const names = ns ? [] : [...clause.matchAll(/(\w+)(?:\s+as\s+(\w+))?/g)].map(m => m[1]).filter(x => x !== 'as');
        const body = names.map(name => (name in overrides
            ? `export const ${name} = globalThis.__ov.${name};`
            : `export const ${name} = class { static x = 1 };`)).join('\n');
        writeFileSync(join(dir, file), ns ? 'export const x = 1;' : body);
        return ns ? `import * as ${ns[1]} from './${file}';` : `import { ${names.join(', ')} } from './${file}';`;
    });
    src = src.replace(/^export \{ inventoryMenuFor \};$/m, '');
    const out = `mod${++n}.mjs`;
    writeFileSync(join(dir, out), src);
    return import(pathToFileURL(join(dir, out)).href);
}

globalThis.window = { eventDispatcher: { on() {}, emit() {} } };
globalThis.performance ??= { now: () => Date.now() };
const rooms = { lab: { objects: {}, doorSprites: {} } };
globalThis.__ov = {
    INTERACTION_RANGE: 32, INTERACTION_RANGE_SQ: 1024, INTERACTION_CHECK_INTERVAL: 0, DOOR_INTERACTION_RANGE_SQ: 4096, overlayDepth: () => 0,
    rooms,
    interactionLineClear: () => true,
    reachX: (o) => o.x, reachYSeated: (o) => o.y, npcReachDistSq: (p, o, d) => d, seatedNpcReachDistSq: (p, o, d) => d,
    hasTriggerOnInteract: () => false, isDroppableInventoryItem: () => false, inventoryMenuFor: () => null
};
const interactions = await load('systems/interactions.js', globalThis.__ov);

const HIGHLIGHT = 0x4da6ff;
const STYLE = 0x7a6a8a;
function door({ styled = false } = {}) {
    const d = {
        active: true, scene: {}, x: 0, y: 0, isHighlighted: false, tintTopLeft: 0xffffff,
        doorProperties: { open: false },
        setTint(c) { this.tintTopLeft = c; },
        clearTint() { this.tintTopLeft = 0xffffff; }
    };
    if (styled) { d._restTint = STYLE; d.tintTopLeft = STYLE; }
    return d;
}
function tick(player) {
    window.player = { direction: 'down', ...player };
    window.seating = undefined;
    interactions.checkObjectInteractions.call({});
}
const near = { x: 0, y: 0 };
const far = { x: 900, y: 900 };

test('a styled door goes blue near and back to its style tint after the player walks away; an untinted door ends clear', () => {
    const styled = door({ styled: true });
    const plain = door();
    rooms.lab.doorSprites = { s: styled, p: plain };
    tick(near);
    assert.equal(styled.tintTopLeft, HIGHLIGHT);
    assert.equal(plain.tintTopLeft, HIGHLIGHT);
    tick(far);
    assert.equal(styled.tintTopLeft, STYLE, 'the style tint survives the highlight');
    assert.equal(plain.tintTopLeft, 0xffffff, 'an untinted door has no tint after the highlight, as before');
    tick(near); tick(far);
    assert.equal(styled.tintTopLeft, STYLE, 'and survives a second visit');
});

test('the same when the door leaves the viewport while highlighted', () => {
    const styled = door({ styled: true });
    const plain = door();
    rooms.lab.doorSprites = { s: styled, p: plain };
    tick(near);
    interactions.setGameInstance({ cameras: { main: { scrollX: 5000, scrollY: 5000, width: 100, height: 100 } } });
    tick(near);
    interactions.setGameInstance(null);
    assert.equal(styled.tintTopLeft, STYLE);
    assert.equal(plain.tintTopLeft, 0xffffff);
});

test('the same when the door opens while highlighted', () => {
    const styled = door({ styled: true });
    const plain = door();
    rooms.lab.doorSprites = { s: styled, p: plain };
    tick(near);
    styled.doorProperties.open = true; plain.doorProperties.open = true;
    tick(near);
    assert.equal(styled.tintTopLeft, STYLE);
    assert.equal(plain.tintTopLeft, 0xffffff);
    assert.equal(styled.isHighlighted, false);
});

test('doors.js and door-gates.js store the style tint as _restTint', () => {
    assert.match(readFileSync(join(js, 'systems/doors.js'), 'utf8'), /sprite\._restTint = c/);
    assert.match(readFileSync(join(js, 'systems/door-gates.js'), 'utf8'), /sprite\._restTint = tint/);
});

test('the hidden twin of a shared doorway (visualSuppressed) gets no highlight and no lock icon; its drawn twin does', () => {
    const drawn = door();
    const twin = door();
    twin.visualSuppressed = true;
    rooms.lab.doorSprites = { d: drawn, t: twin };
    tick(near);
    assert.equal(drawn.tintTopLeft, HIGHLIGHT, 'the drawn sprite highlights');
    assert.equal(drawn.isHighlighted, true);
    assert.equal(twin.tintTopLeft, 0xffffff, 'the hidden twin is not tinted');
    assert.ok(!twin.isHighlighted);
    assert.ok(!twin.interactionIndicator, 'no second indicator stacked on the first');
});
