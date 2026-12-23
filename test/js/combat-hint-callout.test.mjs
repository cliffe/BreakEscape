// The first-fight hint's callout: where it goes, and that there is only one.
// Run with: node test/js/combat-hint-callout.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../public/break_escape');
const dir = mkdtempSync(join(tmpdir(), 'combat-hint-callout-'));
writeFileSync(join(dir, 'callout.mjs'), readFileSync(join(root, 'js/ui/combat-hint-callout.js'), 'utf8'));
const { placeCombatHint, showCombatHint } = await import(pathToFileURL(join(dir, 'callout.mjs')).href);

const rect = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height });
const size = { width: 200, height: 48 };
const boxAt = (p) => rect(p.left, p.top, size.width, size.height);
const hits = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const onScreen = (b, v) => b.left >= 0 && b.top >= 0 && b.right <= v.width && b.bottom <= v.height;

// 68 px buttons: in the item bar's row on wide and sideways screens, above it on an upright phone
const SCREENS = [
    { viewport: { width: 844, height: 390 }, buttons: rect(660, 302, 160, 68), itemBar: rect(0, 282, 624, 108) },
    { viewport: { width: 390, height: 844 }, buttons: rect(206, 660, 160, 68), itemBar: rect(0, 736, 390, 108) },
    { viewport: { width: 1280, height: 720 }, buttons: rect(1096, 632, 160, 68), itemBar: rect(0, 612, 1060, 108) }
];

for (const { viewport, buttons, itemBar } of SCREENS) {
    const name = `${viewport.width}x${viewport.height}`;
    const player = rect(viewport.width / 2 - 20, viewport.height / 2 - 40, 40, 80);
    const place = (extra = {}) => {
        const box = boxAt(placeCombatHint({ viewport, buttons, itemBar, size, player, ...extra }));
        assert.ok(onScreen(box, viewport), `${name}: on screen ${JSON.stringify(box)}`);
        return box;
    };

    test(`${name}: right-aligned above the buttons, clear of the strain pips`, () => {
        const box = place();
        assert.equal(box.right, buttons.right);
        assert.ok(box.bottom <= buttons.top - 30, 'above the pips');
        assert.ok(!hits(box, player));
    });

    test(`${name}: a hostile there sends it left of the buttons`, () => {
        const hostile = rect(buttons.right - 40, buttons.top - 100, 40, 60);
        const box = place({ hostiles: [hostile] });
        assert.ok(box.right <= buttons.left, 'left of the buttons');
        assert.ok(!hits(box, hostile));
    });

    test(`${name}: a hostile up the screen leaves it by the buttons`, () => {
        const hostile = rect(viewport.width / 2, 10, 40, 80);
        const box = place({ hostiles: [hostile] });
        assert.equal(box.right, buttons.right);
        assert.ok(!hits(box, hostile));
    });

    test(`${name}: both places taken: it goes where nobody is, never over the buttons`, () => {
        const hostiles = [rect(buttons.right - 40, buttons.top - 100, 40, 60),
            rect(buttons.left - 56, buttons.bottom - 60, 40, 60)];
        const box = place({ hostiles });
        for (const r of [...hostiles, buttons, player]) assert.ok(!hits(box, r), JSON.stringify(box));
    });

    test(`${name}: no buttons: bottom centre above the item bar, moving aside for a hostile`, () => {
        const box = place({ buttons: null, player: null });
        assert.equal(box.left, (viewport.width - size.width) / 2);
        assert.ok(box.bottom <= itemBar.top);
        const hostile = rect(viewport.width / 2 - 10, itemBar.top - 50, 20, 40);
        const moved = place({ buttons: null, player: null, hostiles: [hostile] });
        assert.ok(moved.bottom <= itemBar.top);
        assert.ok(!hits(moved, hostile));
    });
}

test('everywhere covered: the least covered place, still on screen', () => {
    const viewport = { width: 390, height: 844 };
    const buttons = rect(206, 660, 160, 68);
    const pos = placeCombatHint({ viewport, buttons, size, hostiles: [rect(0, 0, 390, 844), rect(100, 500, 290, 300)] });
    assert.ok(onScreen(boxAt(pos), viewport));
});

test('the callout: one at a time, plain text, a status, removed after its time', async () => {
    const body = [];
    globalThis.document = {
        createElement: () => ({
            style: {}, attrs: {},
            setAttribute(k, v) { this.attrs[k] = v; },
            getBoundingClientRect: () => ({ width: 200, height: 48 }),
            remove() { body.splice(body.indexOf(this), 1); }
        }),
        body: { appendChild: (el) => body.push(el) },
        getElementById: () => null
    };
    globalThis.window = { innerWidth: 844, innerHeight: 390 };
    showCombatHint('first', 20);
    showCombatHint('<b>second</b>', 20);
    assert.equal(body.length, 1);
    assert.equal(body[0].id, 'combat-hint');
    assert.equal(body[0].attrs.role, 'status');
    assert.equal(body[0].textContent, '<b>second</b>');
    assert.deepEqual([body[0].style.left, body[0].style.top], ['322px', '334px']);
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(body.length, 0);
});

test('wiring: loaded by game.js, styled, and bubbles keep off it', () => {
    const read = (p) => readFileSync(join(root, p), 'utf8');
    assert.match(read('js/core/game.js'), /import '\.\.\/ui\/combat-hint-callout\.js'/);
    assert.match(read('js/systems/npc-world-bubbles.js'), /HUD_SELECTORS = [^\]]*'#combat-hint'/);
    const css = read('css/hud.css').match(/#combat-hint \{[^}]*\}/)[0];
    assert.match(css, /pointer-events: none/);
    assert.match(css, /border: 2px solid/);
    assert.match(css, /border-radius: 0/);
});
