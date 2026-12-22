/**
 * Lockpicking canvas text in GNF, the game's bitmap pixel font (utils/pixel-text.js), in place of
 * VT323, which blurred at the canvas's sizes.
 *
 *   pixelLabel(scene, x, y, lines, opts)  a teaching label: one centred pixel text per line on a
 *                                         dark backing, in a container whose (x, y) is the box's
 *                                         top left. opts { scale, color, background, padX, padY }
 *   setPixelLabel(c, lines, scale)        change its lines and whole-number scale
 *   pixelLabelSize(c)                     { w, h } of the box, padding included
 *   measurePixelLabel(chars, lines, scale, padX, padY)   the same box, pure, from the font's chars
 *   centredPixelLines(scene, cx, top, text, opts)        a name wrapped to `wrap` px and centred
 *                                         under cx, as pixel texts (one a line); see keyNameLines
 *   keyNameLines(chars, text, width, maxLines)   pure: the scale and lines a key name is drawn at
 *   snapToWorldPixel(t, parent)           shift a text in a container placed on a fraction of a
 *                                         pixel so it still lands on whole pixels
 *   pixelFontNearest(scene)               sample the font sheets without smoothing (this game has
 *                                         no pixelArt flag, so its textures default to linear)
 *
 * Every size is a whole-number scale of the font and every position a whole pixel. Without the
 * sheet (a load failure, node tests) pixelText falls back to a canvas Text in the GNF web font,
 * and these helpers measure that instead.
 */
import {
    pixelText, setPixelText, setPixelScale, pixelTextBox, pixelFontData, pixelSafe, measurePixelText,
    wrapPixelText, pixelScale, PIXEL_LINE_HEIGHT, PIXEL_LINE_BOX, PIXEL_FONT, PIXEL_FONT_SHADOW
} from '../../utils/pixel-text.js';

export const LABEL_BACKGROUND = 0x0b0f0c;

function inkWidth(chars, line) {
    const m = measurePixelText(chars, line);
    return m.right - m.left;
}

/** Pure: the box of a label of these lines at this scale, padding included. */
export function measurePixelLabel(chars, lines, scale, padX = 0, padY = 0) {
    const s = pixelScale(scale);
    const list = (Array.isArray(lines) ? lines : String(lines ?? '').split('\n')).map((l) => pixelSafe(l, chars));
    const inner = Math.max(0, ...list.map((l) => inkWidth(chars, l))) * s;
    const h = ((list.length - 1) * PIXEL_LINE_HEIGHT + PIXEL_LINE_BOX) * s;
    return { w: inner + 2 * padX, h: h + 2 * padY };
}

/** Make a teaching label. */
export function pixelLabel(scene, x, y, lines, opts = {}) {
    const c = scene.add.container(Math.round(x), Math.round(y));
    const bg = opts.background == null ? null : scene.add.graphics();
    if (bg) c.add(bg);
    c.pixelLabel = {
        scene, bg, texts: [], lines: [], scale: pixelScale(opts.scale ?? 2),
        color: opts.color ?? '#00ff00', background: opts.background ?? null,
        padX: opts.padX ?? 0, padY: opts.padY ?? 0, size: { w: 0, h: 0 }
    };
    setPixelLabel(c, lines, c.pixelLabel.scale);
    return c;
}

/** Change a label's lines (an array, or a string split at \n) and scale; the box's top left stays. */
export function setPixelLabel(c, lines, scale) {
    const st = c.pixelLabel;
    const list = Array.isArray(lines) ? lines.map(String) : String(lines ?? '').split('\n');
    const s = pixelScale(scale ?? st.scale);
    st.scale = s;
    st.lines = list;
    while (st.texts.length > list.length) st.texts.pop().destroy?.();
    while (st.texts.length < list.length) {
        const t = pixelText(st.scene, 0, 0, '', { scale: s, color: st.color, origin: [0, 0] });
        st.texts.push(t);
        c.add(t);
    }
    st.texts.forEach((t, i) => { setPixelScale(t, s); setPixelText(t, list[i]); });
    const boxes = st.texts.map((t) => pixelTextBox(t));
    const bitmap = !!st.texts[0]?.pixelFont;
    const pitch = bitmap ? PIXEL_LINE_HEIGHT * s : Math.max(...boxes.map((b) => b.height));
    const inner = Math.max(0, ...boxes.map((b) => b.width));
    const lastH = bitmap ? PIXEL_LINE_BOX * s : (boxes[boxes.length - 1]?.height || 0);
    const w = inner + 2 * st.padX;
    const h = (list.length - 1) * pitch + lastH + 2 * st.padY;
    st.texts.forEach((t, i) => {
        // Each line centred in the box, on a whole pixel
        setPixelText(t, list[i], { x: st.padX + Math.floor((inner - boxes[i].width) / 2), y: st.padY + i * pitch });
    });
    if (st.bg) {
        st.bg.clear();
        st.bg.fillStyle(st.background, 1);
        st.bg.fillRect(0, 0, w, h);
    }
    st.size = { w, h };
    return c;
}

export function pixelLabelSize(c) {
    return { ...c.pixelLabel.size };
}

/**
 * Pure: how a key name is drawn under its key, `width` px wide: at x2 in up to `maxLines` lines,
 * else at x1 (a name that would need more lines than the panel holds). Returns { scale, lines }.
 */
export function keyNameLines(chars, text, width, maxLines = 2) {
    const safe = pixelSafe(text, chars);
    for (const scale of [2, 1]) {
        const lines = wrapPixelText(chars, safe, width, { scale }).split('\n');
        const fits = lines.every((l) => inkWidth(chars, l) * scale <= width);
        if (scale === 1 || (lines.length <= maxLines && fits)) return { scale, lines };
    }
    return { scale: 1, lines: [safe] };
}

/**
 * A name centred under cx from `top`, wrapped to `wrap` px (see keyNameLines). One pixel text a
 * line with the sheet; one wrapped, centred canvas Text without it. Returns the texts made.
 */
export function centredPixelLines(scene, cx, top, text, { color = '#ffffff', wrap = 0, maxLines = 2 } = {}) {
    const chars = pixelFontData(scene)?.chars;
    if (chars && scene.add?.bitmapText) {
        const { scale, lines } = wrap > 0 ? keyNameLines(chars, text, wrap, maxLines) : { scale: 2, lines: [String(text)] };
        return lines.map((line, i) => pixelText(scene, cx, top + i * PIXEL_LINE_HEIGHT * scale, line, { scale, color, origin: [0.5, 0] }));
    }
    const t = pixelText(scene, cx, top, text, { scale: 2, color, origin: [0.5, 0], wrap });
    t.setAlign?.('center');
    // A canvas line can be a little taller than the sheet's; past `maxLines` of them it would run
    // out of the key panel, so it takes x1 as the sheet path does
    if (wrap > 0 && t.height > maxLines * PIXEL_LINE_HEIGHT * 2) setPixelScale(t, 1);
    return [t];
}

/** Shift `t` (a child of `parent`) so its world position is a whole pixel. */
export function snapToWorldPixel(t, parent) {
    const fx = (parent?.x || 0) - Math.round(parent?.x || 0);
    const fy = (parent?.y || 0) - Math.round(parent?.y || 0);
    if (fx || fy) t.setPosition?.(t.x - fx, t.y - fy);
    return t;
}

/** Nearest-neighbour sampling for the font sheets in this scene's texture manager. */
export function pixelFontNearest(scene) {
    const nearest = globalThis.Phaser?.Textures?.FilterMode?.NEAREST ?? 1;
    for (const key of [PIXEL_FONT, PIXEL_FONT_SHADOW]) {
        // get() hands back Phaser's shared placeholder for a sheet that failed to load
        if (scene?.textures?.exists?.(key)) scene.textures.get(key).setFilter?.(nearest);
    }
}
