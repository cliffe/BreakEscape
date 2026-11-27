// Pure geometry for the CA close card (no React, no fonts): shared by CaClose.tsx, the edit linter and the tests.
// `measure(text, font, size)` returns a text width in px; font is 'pixel' (wordmark), 'vt' (VT323) or 'gnf' (episode name).

export const unitOf = (w, h) => Math.max(1, Math.round(Math.min(w, h) / 540));
export const stackedOf = (w, h) => w <= h;

/** Layout C (ca.only_pos "top") spec numbers. Gaps are line-box gaps at a 1080 px frame height, scaled by height; MIN_CLEAR is an output-px floor and is not scaled. */
export const LAYOUT_C = { markOnly: 24, onlyName: 48, nameNext: 32, minClear: 16, nameRatio: 1.25, nameLine: 1, sizes: [56, 48, 40, 32, 24], minReadable: 32 };
export const scaleGap = (px, h) => Math.round((px * h) / 1080);

/** The mark group: squares, wordmark or logo. Same numbers CaClose used inline before layout C. */
export function closeMark({ w, h, cfg, measure }) {
  const lay = cfg.layout?.[w === h ? '1:1' : w < h ? '9:16' : '16:9'] || {};
  const u = unitOf(w, h), stacked = stackedOf(w, h);
  const mS = Math.max(48, Math.round((Math.min(w, h) * (stacked ? 0.11 : 0.12)) / 2) * 2);
  const off = Math.round(mS * 0.55), gw = mS + off;
  const textFont = Math.max(16, Math.round((w * (stacked ? 0.05 : 0.027)) / 8) * 8);
  const wmParts = cfg.wordmark ?? ['CYBER AWARE'];
  const wmLines = stacked ? wmParts : [wmParts.join(' ')];
  const wmLead = Math.round(textFont * 1.3);
  const dark = cfg.ground === 'dark';
  const logo = cfg.logo === false ? null : (cfg.logo ?? (wmParts.includes('HACKTIVITY') ? (dark ? 'brand/hacktivity-cyber-aware-logo.svg' : 'brand/hacktivity-cyber-aware-logo-light-nav.svg') : null));
  const LOGO_RATIO = 41.199428 / 10.919;
  const logoH = logo ? Math.round(stacked ? Math.min(gw * 0.9, (w * 0.8) / LOGO_RATIO) : gw * 0.72) : 0;
  const logoW = Math.round(logoH * LOGO_RATIO);
  const wmH = logo ? logoH : textFont + (wmLines.length - 1) * wmLead;
  const cwWord = logo ? logoW : Math.max(...wmLines.map((l) => measure(l, 'pixel', textFont)));
  const gap = Math.round(mS * 0.2);
  const gx = Math.round((w - gw - (stacked ? 0 : gap + cwWord)) / 2);
  const gy = Math.round(h * (lay.mark_y ?? (stacked ? 0.3 : 0.27)));
  const tx = stacked ? Math.round((w - cwWord) / 2) : gx + gw + gap;
  const ty = stacked ? gy + gw + Math.round(mS * 0.5) : gy + Math.round((gw - wmH) / 2);
  const markBottom = Math.max(gy + gw, ty + wmH);
  return { u, stacked, mS, off, gw, textFont, wmLines, wmLead, logo, logoW, logoH, wmH, cwWord, gap, gx, gy, tx, ty, markBottom, markTop: gy };
}

/** Greedy word re-wrap of the `only` lines to maxW at size sz (used only when a line is too wide). */
export function wrapLines(lines, measure, sz, maxW) {
  if (lines.every((l) => measure(l, 'vt', sz) <= maxW)) return lines;
  const words = lines.join(' ').split(/\s+/), out = [];
  let cur = '';
  for (const wd of words) {
    const t = cur ? `${cur} ${wd}` : wd;
    if (!cur || measure(t, 'vt', sz) <= maxW) cur = t; else { out.push(cur); cur = wd; }
  }
  if (cur) out.push(cur);
  return out;
}

/**
 * Layout C vertical layout, top to bottom: mark, `only` lines, episode name, [tagline], "Also inside:" label, chips.
 * Stage independent: nothing here reads the stage, so the name's y is the same before and after the split.
 * p = { w, h, markBottom, onlyLines, nameFit, nameLines (default 1), chips (widths via measure), chipTexts, tagH, blockBottom, measure }
 * Returns { ok, reason?, sz, lines, onlyTop, onlyH, nameTop, nameBox, nameBottom, nextTop, labelTop, chipsTop, chipH, chipsH, bottom, cGap, elements, warnings }.
 * Shrinks the `only` size (and re-wraps lines that are too wide) but never below the name ratio; it never changes the name or drops anything.
 */
export function layoutC(p) {
  const { w, h, markBottom, onlyLines, nameFit, chipTexts = [], tagH = 0, blockBottom, measure } = p;
  const L = LAYOUT_C, u = unitOf(w, h), stacked = stackedOf(w, h);
  const g1 = scaleGap(L.markOnly, h), g2 = scaleGap(L.onlyName, h), g3 = scaleGap(L.nameNext, h);
  const padX = 4 * u, padY = 2 * u, cGap = Math.max(L.minClear, 4 * u);
  const nameBox = Math.round(nameFit * L.nameLine);
  const tried = [];
  for (const sz of L.sizes) {
    if (nameFit < L.nameRatio * sz - 1e-6) { tried.push(`${sz}px: name ${nameFit}px is under ${L.nameRatio}x`); continue; }
    const lines = wrapLines(onlyLines, measure, sz, w * 0.9);
    const chipH = sz + 2 * padY + 4 * u, widths = chipTexts.map((c) => Math.ceil(measure(c, 'vt', sz)) + 2 * padX + 4 * u);
    const rowW = widths.reduce((a, b) => a + b, 0) + cGap * Math.max(0, widths.length - 1);
    const chipsW = stacked ? Math.max(0, ...widths) : rowW;
    const chipsH = !chipTexts.length ? 0 : stacked ? chipTexts.length * chipH + (chipTexts.length - 1) * cGap : chipH;
    const onlyW = Math.max(0, ...lines.map((l) => measure(l, 'vt', sz)));
    const onlyTop = markBottom + g1, onlyH = lines.length * sz;
    const nameTop = onlyTop + onlyH + g2, nameBottom = nameTop + nameBox;
    const nextTop = nameBottom + g3;                       // tagline (unstaged) or the label
    const labelTop = nextTop + (tagH ? tagH + g3 : 0);
    const chipsTop = labelTop + sz + cGap;
    const bottom = chipTexts.length ? chipsTop + chipsH : labelTop;
    if (Math.max(chipsW, onlyW) > w * 0.9) { tried.push(`${sz}px: ${Math.round(Math.max(chipsW, onlyW))} px wide, limit ${Math.round(w * 0.9)}`); continue; }
    if (bottom > blockBottom) { tried.push(`${sz}px: ends at y ${bottom}, limit ${blockBottom}`); continue; }
    const elements = [{ id: 'mark', top: p.markTop ?? markBottom - 1, bottom: markBottom }, { id: 'only', top: onlyTop, bottom: onlyTop + onlyH }, { id: 'name', top: nameTop, bottom: nameBottom }];
    if (tagH) elements.push({ id: 'tagline', top: nextTop, bottom: nextTop + tagH });
    if (chipTexts.length) {
      elements.push({ id: 'label', top: labelTop, bottom: labelTop + sz });
      chipTexts.forEach((_, i) => { const t = stacked ? chipsTop + i * (chipH + cGap) : chipsTop; elements.push({ id: `chip${i + 1}`, top: t, bottom: t + chipH, ...(stacked ? {} : { left: 0 }) }); });
    }
    const warnings = [];
    if (sz < L.minReadable) warnings.push(`layout C: only lines and chips shrank to ${sz} px (under ${L.minReadable} px) to fit ${w}x${h}`);
    return { ok: true, sz, lines, onlyTop, onlyH, nameTop, nameBox, nameBottom, nextTop, labelTop, chipsTop, chipH, chipsH, widths, bottom, cGap, g1, g2, g3, elements, warnings };
  }
  return { ok: false, reason: `layout C does not fit ${w}x${h}: ${tried.join('; ')}`, warnings: [] };
}

/** Smallest vertical clearance between any two elements that share vertical extent order; chips in a 16:9 row sit side by side and are skipped against each other. */
export function minClearance(elements) {
  const sorted = [...elements].sort((a, b) => a.top - b.top);
  let min = Infinity;
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1], b = sorted[i];
    if (a.id.startsWith('chip') && b.id.startsWith('chip') && a.top === b.top) continue; // same row
    min = Math.min(min, b.top - a.bottom);
  }
  return min;
}

export const fitSizeOf = (lines, font, sizes, maxW, measure) => {
  for (const s of sizes) if (Math.max(...lines.map((l) => measure(l, font, s))) <= maxW) return s;
  return sizes[sizes.length - 1];
};

/** Type sizes the close card derives from the frame and the edit (episode name, tagline, foot plate). */
export function closeSizes({ w, h, cfg, measure }) {
  const stacked = stackedOf(w, h);
  const nameSize = Math.max(32, Math.round((Math.min(w, h) * 0.075) / 16) * 16);
  const tagline = cfg.tagline ?? 'Play the attack · Learn to stop it';
  const tagLines = tagline.split(/ · |\n/);
  const tagSize = fitSizeOf(tagLines, 'vt', [96, 80, 64, 48], w * (stacked ? 0.92 : 0.8), measure);
  const nameFit = cfg.name ? fitSizeOf([cfg.name], 'gnf', [nameSize, ...[0.85, 0.7, 0.6, 0.5].map((k) => Math.max(24, Math.round((nameSize * k) / 8) * 8))], w * 0.9, measure) : nameSize;
  const hackW = Math.round(w * 0.18);
  const hackSize = Math.max(32, Math.round((hackW / 5.2) / 16) * 16);
  return { nameSize, nameFit, tagLines, tagSize, hackSize };
}

/**
 * The whole layout C decision for one aspect, from the shot's `ca` block. Used by CaClose, the linter and the tests so they cannot drift.
 * capLines = lines of the tallest narrator caption that can sit over the close (0 when ca.vo_caption is false or the cues are hidden).
 * Returns the layoutC result plus { mark, sizes }; it never falls back to option A (ok: false carries the reason).
 */
export function closeLayoutC({ w, h, cfg, measure, capLines = 0 }) {
  if (cfg.only_pos !== 'top') return { ok: false, reason: 'only_pos is not "top"', warnings: [] };
  const onlyLines = Array.isArray(cfg.only) ? cfg.only : [];
  if (!onlyLines.length) return { ok: false, reason: 'ca.only_pos "top" needs ca.only lines', warnings: [] };
  if (!cfg.name) return { ok: false, reason: 'ca.only_pos "top" needs ca.name', warnings: [] };
  const u = unitOf(w, h), staged = !!cfg.stages;
  const mark = closeMark({ w, h, cfg, measure }), sizes = closeSizes({ w, h, cfg, measure });
  const chips = Array.isArray(cfg.alsoInside) ? cfg.alsoInside.slice(0, 3) : [];
  const capH = capLines ? Math.round(h * 0.06) + capLines * Math.max(48, Math.round((Math.min(w, h) * 0.056) / 4) * 4) + 8 * u : 0;
  const blockBottom = h - (staged ? 20 * u : 20 * u + sizes.hackSize + 28 * u) - capH;
  const r = layoutC({ w, h, markBottom: mark.markBottom, markTop: mark.markTop, onlyLines, nameFit: sizes.nameFit, chipTexts: chips, tagH: !staged ? sizes.tagLines.length * sizes.tagSize + 4 * u : 0, blockBottom, measure });
  return { ...r, mark, sizes, blockBottom };
}

const capLinesOf = (cue) => (cue ? String(cue.caption ?? cue.text).split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / (cue.caption ? 99 : 28))), 0) : 0);
/** A cue that CaVo burns as a caption over the close (cue.onCard "hide" and caption:false suppress it). */
export const isCaptionCue = (c) => !!(c && c.text && c.caption !== false && c.onCard !== 'hide');
/** Lines of the caption showing at global time t over a close, 0 when ca.vo_caption is false (the opt-out, c71b582a5). */
export const captionLinesAt = (cfg, vo, t) => (cfg.vo_caption === false ? 0 : capLinesOf((vo || []).find((c) => isCaptionCue(c) && t >= c.start - 1e-6 && t < c.end - 1e-6)));
/** The tallest caption that shows at any time in [t0, t1): layout C reserves it in both stages so nothing moves when a caption starts. */
export const captionLinesDuring = (cfg, vo, t0, t1) => (cfg.vo_caption === false ? 0 : Math.max(0, ...(vo || []).filter((c) => isCaptionCue(c) && c.start < t1 - 1e-6 && c.end > t0 + 1e-6).map(capLinesOf)));
