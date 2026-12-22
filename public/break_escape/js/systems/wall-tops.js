/**
 * Wall tops by material. core/rooms.js asks window.WallTops.textureFor(roomId, tilesetName) when it binds a
 * room's tileset; the answer is a texture key to use instead of the sheet, or null for "use the sheet as painted".
 *
 * Spec: a room's `wallTop` beats the scenario's top-level `wallTop`. Either is a material name ("stone") or
 * { material, tint: "#rrggbb" }; the tint multiplies the material's palette. Both are read from
 * window.gameScenario (the server keeps a room's wallTop in the bootstrap, sliced to material and tint).
 *
 * Only the tileset named like the room's type (the room's own sheet, e.g. room_eh_lodge_foyer) is painted;
 * shared atlases are left alone. An unknown or unbuilt material falls back to stone with one console.warn
 * per material. The texture is a canvas copy of the sheet with its white band repainted by
 * wall-top-patterns.js paintBand, seeded per room, cached per (sheet, material, tint, seed) as
 * `<sheet>__wt_<material>_<tint>_<seed>`. A sheet with no band (paintBand null) is cached as null, so the
 * sheet is read once. The key is returned only while that texture exists in the scene. Every texture made
 * here is removed, and the cache cleared, on the scene's shutdown.
 */
import { isBuilt, paintBand, paletteFor, detectBand } from './wall-top-patterns.js';

const FALLBACK = 'stone';
const TINT_RE = /^#[0-9a-f]{6}$/i;

/** FNV-1a 32-bit hash of a room id: the per-room seed. */
export function seedFor(roomId) {
    let h = 0x811c9dc5;
    const s = String(roomId);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
}

/** { material, tint } from a wallTop value; null when there is none. A tint that is not #rrggbb is dropped. */
export function parseSpec(spec) {
    if (typeof spec === 'string' && spec) return { material: spec, tint: null };
    if (spec && typeof spec === 'object' && typeof spec.material === 'string' && spec.material) {
        return { material: spec.material, tint: typeof spec.tint === 'string' && TINT_RE.test(spec.tint) ? spec.tint.toLowerCase() : null };
    }
    return null;
}

/** The room's spec if it has one, else the scenario's top-level one; null when neither is set. */
export function resolveSpec(scenario, roomId) {
    const room = scenario?.rooms?.[roomId];
    return parseSpec(room?.wallTop) ?? parseSpec(scenario?.wallTop);
}

/** A palette with every tone multiplied by the tint (#rrggbb / 255 per channel). */
export function tintPalette(pal, tint) {
    if (!pal || !tint) return pal;
    const t = [1, 3, 5].map(i => parseInt(tint.slice(i, i + 2), 16) / 255);
    return Object.fromEntries(Object.entries(pal).map(([k, c]) => [k, c.map((v, i) => Math.round(v * t[i]))]));
}

export const cacheKey = (sheet, material, tint, seed) => `${sheet}__wt_${material}_${tint ? tint.slice(1) : 'none'}_${seed}`;

/**
 * The wall-top service. getScene() returns the Phaser scene (textures, events); getScenario() the
 * scenario bootstrap. warn defaults to console.warn.
 */
export function createWallTops({ getScene, getScenario, warn = (m) => console.warn(m) } = {}) {
    const cache = new Map(); // cacheKey -> texture key, or null when the sheet has no band
    const made = new Set();  // texture keys this module created in the current scene
    const warned = new Set();
    let hookedScene = null;

    const clear = () => {
        const scene = hookedScene;
        for (const k of made) { try { scene?.textures?.remove?.(k); } catch (_) { /* scene gone */ } }
        made.clear();
        cache.clear();
        hookedScene = null;
    };

    const hook = (scene) => {
        if (hookedScene === scene) return;
        if (hookedScene) clear();
        hookedScene = scene;
        scene.events?.once?.('shutdown', clear);
    };

    const materialFor = (material) => {
        if (isBuilt(material)) return material;
        if (!warned.has(material)) {
            warned.add(material);
            warn(`WallTops: wallTop material "${material}" is not built; using ${FALLBACK}`);
        }
        return FALLBACK;
    };

    // Paints a canvas copy of the sheet; returns the new texture key, or null when nothing was painted.
    const build = (scene, sheet, key, material, tint, seed) => {
        const textures = scene.textures;
        const img = textures.get(sheet)?.getSourceImage?.();
        const w = img?.width, h = img?.height;
        if (!w || !h) return null;
        if (textures.exists(key)) textures.remove(key);
        const tex = textures.createCanvas(key, w, h);
        if (!tex) return null;
        try {
            const ctx = tex.context || tex.getContext?.();
            ctx.drawImage(img, 0, 0);
            const imageData = ctx.getImageData(0, 0, w, h);
            const band = detectBand(imageData.data, w, h);
            const palette = band ? tintPalette(paletteFor(material, imageData.data, w, h, band), tint) : null;
            const out = band ? paintBand(imageData.data, w, h, material, { seed, band, palette }) : null;
            if (!out) { textures.remove(key); return null; }
            imageData.data.set(out);
            ctx.putImageData(imageData, 0, 0);
            tex.refresh?.();
            tex.setFilter?.(globalThis.Phaser?.Textures?.FilterMode?.NEAREST ?? 1);
            made.add(key);
            return key;
        } catch (e) {
            try { textures.remove(key); } catch (_) { /* already gone */ }
            warn(`WallTops: could not paint ${sheet}: ${e?.message || e}`);
            return null;
        }
    };

    // sceneArg is the caller's Scene; it wins over getScene(), which is the Phaser.Game until create() ends.
    const textureFor = (roomId, tilesetName, sceneArg) => {
        const scene = sceneArg?.sys ? sceneArg : getScene?.();
        if (!scene?.sys) return null;
        const scenario = getScenario?.();
        const textures = scene?.textures;
        if (!textures?.exists || !textures.createCanvas) return null;
        const roomType = scenario?.rooms?.[roomId]?.type;
        if (!roomType || tilesetName !== roomType) return null;
        const spec = resolveSpec(scenario, roomId);
        if (!spec || !textures.exists(tilesetName)) return null;
        hook(scene);
        const material = materialFor(spec.material);
        const seed = seedFor(roomId);
        const ck = cacheKey(tilesetName, material, spec.tint, seed);
        if (cache.has(ck)) {
            const k = cache.get(ck);
            if (k === null) return null;
            if (textures.exists(k)) return k;
            made.delete(k);
            cache.delete(ck);
        }
        const k = build(scene, tilesetName, ck, material, spec.tint, seed);
        cache.set(ck, k);
        return k && textures.exists(k) ? k : null;
    };

    return { textureFor, clear, _cache: cache, _made: made };
}

if (typeof window !== 'undefined') {
    window.WallTops = createWallTops({ getScene: () => window.game, getScenario: () => window.gameScenario });
}
