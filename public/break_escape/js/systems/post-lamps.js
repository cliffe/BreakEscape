/**
 * The Cthulhu fight's post lamps (opt-in: cthulhuFight.postLamps, read by resolveFightConfig in cthulhu-fight.js). One
 * small pixel-art lamp sits on each named post's sprite and shows whether that post helps (its lamp global equals
 * lampGreen, the same test as lampHelps): lit, it is bright green glass with a white glint and four short rays; unlit,
 * dark grey glass and no rays, so shape and brightness differ as well as colour. Whole pixels at the game's scale, no
 * gradients or glow.
 *
 * Each lamp sits on its post's top edge, moved by the entry's dx/dy (world px), one small step above the post's depth
 * so it sorts with its post. The globals are read every frame, so the lamps are right from the first frame in the room
 * and after a reload. A lamp shows only while the player is in the fight's room and its post's sprite is live; it is
 * hidden otherwise and destroyed with the scene.
 */

/** The lamp, one character per pixel: o outline, b metal base, G lit glass, W glint, y ray, D dark glass, . none. */
export const LAMP = Object.freeze({
    lit: Object.freeze([
        '....y....',
        '..ooooo..',
        'y.oWGGo.y',
        '..oGGGo..',
        '..oGGGo..',
        '.obbbbbo.',
        '.ooooooo.'
    ]),
    dark: Object.freeze([
        '.........',
        '..ooooo..',
        '..oDDDo..',
        '..oDDDo..',
        '..oDDDo..',
        '.obbbbbo.',
        '.ooooooo.'
    ]),
    colours: Object.freeze({ o: 0x141817, b: 0x55605c, G: 0x3fe04c, W: 0xe4ffdc, y: 0x8cf58a, D: 0x262e2b }),
    overlap: 2,          // rows of the lamp's base that sit over the post's top edge
    depthStep: 0.0005    // above the post's depth
});

/** The lamp's pixels as [x, y, colour], x and y from its top-left. */
export function lampPixels(lit) {
    const out = [];
    const rows = lit ? LAMP.lit : LAMP.dark;
    rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
            const c = LAMP.colours[row[x]];
            if (c !== undefined) out.push([x, y, c]);
        }
    });
    return out;
}

/** Where a lamp's top-left goes for a post whose bounds are given: centred on its top edge, moved by dx/dy. */
export function lampOrigin(bounds, dx = 0, dy = 0) {
    const w = LAMP.lit[0].length, h = LAMP.lit.length;
    return {
        x: Math.round(bounds.x + bounds.width / 2 - w / 2 + dx),
        y: Math.round(bounds.y - h + LAMP.overlap + dy)
    };
}

function defaultEnv(cfg) {
    const w = typeof window !== 'undefined' ? window : {};
    return {
        room: () => w.currentPlayerRoom,
        sprite: (id) => w.rooms?.[cfg.room]?.objects?.[id] ?? null,
        readGlobal: (n) => w.gameState?.globalVariables?.[n]
    };
}

const live = (s) => !!s && s.active !== false && s.visible !== false && (s.scene === undefined || !!s.scene);

/** The lamps for one scene. tick() each frame; destroy() with the scene. */
export function createPostLamps(scene, cfg, envOverrides = {}) {
    const env = { ...defaultEnv(cfg), ...envOverrides };
    const lamps = Object.entries(cfg.postLamps || {}).map(([post, at]) => ({ post, at, g: null, lit: null, shown: false }));

    const hide = (l) => { if (l.shown) { l.shown = false; l.g?.setVisible(false); } };

    const draw = (l, lit) => {
        if (!l.g) l.g = scene.add.graphics();
        l.g.clear();
        for (const [x, y, c] of lampPixels(lit)) { l.g.fillStyle(c, 1); l.g.fillRect(x, y, 1, 1); }
        l.lit = lit;
    };

    const tick = () => {
        const here = env.room() === cfg.room;
        for (const l of lamps) {
            const s = here ? env.sprite(l.at.object) : null;
            if (!live(s)) { hide(l); continue; }
            const lit = env.readGlobal(cfg.lamps[l.post]) === cfg.lampGreen;
            if (l.lit !== lit || !l.g) draw(l, lit);
            const o = lampOrigin(s.getBounds(), l.at.dx, l.at.dy);
            l.g.setPosition(o.x, o.y);
            l.g.setDepth((Number(s.depth) || 0) + LAMP.depthStep);
            if (!l.shown) { l.shown = true; l.g.setVisible(true); }
        }
    };

    const destroy = () => { for (const l of lamps) { l.g?.destroy(); l.g = null; l.shown = false; } };

    return { tick, destroy, lamps: () => lamps.map((l) => ({ post: l.post, lit: l.lit, shown: l.shown })) };
}
