/**
 * The Cthulhu fight's post lamps (opt-in: cthulhuFight.postLamps, read by resolveFightConfig in cthulhu-fight.js). One
 * small pixel-art lamp sits on each named post's sprite and shows whether that post helps (its lamp global equals
 * lampGreen, the same test as lampHelps): lit, it is green glass with a bright centre and short rays; unlit, a pale rim
 * round a dark hollow with a small red X, so the two differ by shape as well as colour. Whole pixels at the game's scale, no
 * gradients or glow.
 *
 * Each lamp sits just above its post's top edge, moved by the entry's dx/dy (world px), one small step above the post's depth
 * so it sorts with its post. The globals are read every frame, so the lamps are right from the first frame in the room
 * and after a reload. A lamp shows only while the player is in the fight's room and its post's sprite is live; it is
 * hidden otherwise and destroyed with the scene.
 */

/** The lamp, one character per pixel: o outline, b metal base, G lit glass, W bright centre, y ray, P pale rim,
 *  D hollow centre, X red cross, . none. */
export const LAMP = Object.freeze({
    lit: Object.freeze([
        '........y........',
        '....ooooooooo....',
        '...oGGGGGGGGGo...',
        '...oGGGGGGGGGo...',
        '...oGGGWWWGGGo...',
        '...oGGWWWWWGGo...',
        'yy.oGGWWWWWGGo.yy',
        '...oGGWWWWWGGo...',
        '...oGGGWWWGGGo...',
        '...oGGGGGGGGGo...',
        '...oGGGGGGGGGo...',
        '..ooooooooooooo..',
        '..obbbbbbbbbbbo..',
        '..ooooooooooooo..'
    ]),
    dark: Object.freeze([
        '.................',
        '....ooooooooo....',
        '...oPPPPPPPPPo...',
        '...oPDDDDDDDPo...',
        '...oPDXDDDXDPo...',
        '...oPDDXDXDDPo...',
        '...oPDDDXDDDPo...',
        '...oPDDXDXDDPo...',
        '...oPDXDDDXDPo...',
        '...oPDDDDDDDPo...',
        '...oPPPPPPPPPo...',
        '..ooooooooooooo..',
        '..obbbbbbbbbbbo..',
        '..ooooooooooooo..'
    ]),
    colours: Object.freeze({ o: 0x141817, b: 0x55605c, G: 0x3fe04c, W: 0xe4ffdc, y: 0x8cf58a, P: 0xd8e0d4, D: 0x1c2220, X: 0xe0382c }),
    overlap: 0,          // rows over the post's top edge: none, so the lamp never covers the post's picture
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
