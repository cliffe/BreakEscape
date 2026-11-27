import React from 'react';
import { Img, staticFile } from 'remotion';
import { CA, CaTab, stepped, snapTo, easeOut, isStacked, tabFont, textWidth, fitSize, crisp } from '../ca';
import { GNF_FONT, VT_FONT, PIXEL_FONT } from '../fonts';
import { closeFrames, closeStages } from '../timeline.js';
import { closeMark, closeSizes, closeLayoutC, captionLinesAt, captionLinesDuring, LAYOUT_C, scaleGap } from '../closeLayout.js';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const GRID = (u: number) => `repeating-linear-gradient(0deg, transparent 0, transparent ${7 * u}px, rgba(0,0,0,0.12) ${7 * u}px, rgba(0,0,0,0.12) ${8 * u}px), repeating-linear-gradient(90deg, transparent 0, transparent ${7 * u}px, rgba(0,0,0,0.12) ${7 * u}px, rgba(0,0,0,0.12) ${8 * u}px)`;

/**
 * ca-close: two big halves (attacker #8c3b2e, defender #2f5f8a, each half the frame, with their tabs) slide in from the
 * edges and meet at the seam (frames 0-24, a flash on the seam when they touch), hold a beat, then shrink in stepped moves
 * into the two overlapped squares of the Cyber Aware mark (30-52) on the ca-surface frame. Then CYBER AWARE, the episode
 * name, the small Hacktivity line at the foot (from 56) and the tagline (default "Play the attack · Learn to stop it"; the owner dropped "15 minutes, in your browser · No installs", 2026-11-22) (from 64).
 * Optional (existing edits render unchanged): shot.ca.alsoInside = up to 3 chips (<= 28 chars) under an "Also inside:" label; shot.ca.only = the "The only..." line(s) (array, <= 28 chars each);
 * shot.ca.stages = { split } seconds (or { split_frames }) from the close's start: stage 1 (from the tagline time) shows only + chips, stage 2 (from split) shows the CTA plate at the foot. Chips stack one to a line on 9:16 and 1:1.
 * shot.ca = { name, tagline, hacktivity, cta?, wordmark? } (cta replaces the Hacktivity line with a plate, e.g. "Learn on Hacktivity.co.uk"). Stacked (attacker above) on 9:16 and 1:1.
 */
export const CaClose: React.FC<{ shot: any; w: number; h: number; aspect: string; frame: number; frames: number; fps?: number; vo?: any[] }> = ({ shot, w, h, aspect, frame, frames, fps = 30, vo }) => {
  const cfg = shot.ca || {};
  const fontOf = (k: string) => (k === 'pixel' ? PIXEL_FONT : k === 'gnf' ? GNF_FONT : VT_FONT);
  const measure = (t: string, k: string, sz: number) => textWidth(t, fontOf(k), sz);
  const M = closeMark({ w, h, cfg, measure }); // the mark group (shared with the linter and the layout C tests)
  const { u, stacked, mS, off, gw, textFont, wmLines, wmLead, logo, logoW, logoH, wmH, cwWord, gap, gx, gy } = M;
  const q = 4 * u;
  const f = frame, tf = tabFont(w, h);
  const cf = closeFrames(cfg.timing, frames, fps); // default: written for 3 s at 30 fps and stretched; shot.ca.timing (seconds from the close's start) overrides
  const { nameFit, tagLines, tagSize, hackSize } = closeSizes({ w, h, cfg, measure });
  const dark = cfg.ground === 'dark';
  const P = dark ? { surface: '#15171c', ink: '#ece8e3', line: '#3a3f48', frame: '#2a2e36' } : { surface: CA.surface, ink: CA.ink, line: CA.line, frame: CA.ink };
  const sqA = { x: snapTo(gx, q), y: snapTo(gy, q), s: mS }, sqD = { x: snapTo(gx + off, q), y: snapTo(gy + off, q), s: mS };

  // phases
  // one step per frame (n = the phase's frame count): the phases are stretched by `scale`, so a fixed step count (8, 10) gave 4-6 frames per step, 5-7 fps
  const tIn = easeOut(stepped(f / cf.slideEnd, cf.slideEnd));             // halves slide in
  const tShrink = stepped((f - cf.shrinkStart) / cf.shrinkLen, cf.shrinkLen);        // halves shrink into the squares
  const half = stacked ? h / 2 : w / 2;
  const slide = Math.round((1 - tIn) * half);
  const A = stacked ? { x: 0, y: -slide, w, h: h / 2 } : { x: -slide, y: 0, w: w / 2, h };
  const D = stacked ? { x: 0, y: h / 2 + slide, w, h: h / 2 } : { x: w / 2 + slide, y: 0, w: w / 2, h };
  const lerpRect = (r: any, sq: any) => ({ x: lerp(r.x, sq.x, tShrink), y: lerp(r.y, sq.y, tShrink), w: lerp(r.w, sq.s, tShrink), h: lerp(r.h, sq.s, tShrink) });
  const rA = lerpRect(A, sqA), rD = lerpRect(D, sqD);
  const halvesDone = tShrink >= 1;
  const touch = f >= cf.slideEnd && f < cf.flashEnd; // flash on the seam as they meet
  const showTabs = tShrink < 0.35;
  const textIn = f >= cf.text;
  const st = closeStages(cfg.stages, fps); // null: the original single-stage card
  const chips: string[] = Array.isArray(cfg.alsoInside) ? cfg.alsoInside.slice(0, 3) : [];
  const onlyLines: string[] = Array.isArray(cfg.only) ? cfg.only : typeof cfg.only === 'string' ? cfg.only.split('\n') : [];
  const stage1 = f >= cf.tag && (!st || f < st.split);
  const hackIn = st ? f >= st.split : f >= cf.url;
  const tagIn = f >= cf.tag && (!st || (f >= st.split && typeof cfg.tagline === 'string')); // staged: the tagline only shows in stage 2, and only when the edit asks for it
  const hackW = Math.round(w * 0.18);
  const gnfW = textWidth('Hacktivity', GNF_FONT, hackSize);

  const rectStyle = (r: any, c: string): React.CSSProperties => ({ position: 'absolute', left: Math.round(r.x), top: Math.round(r.y), width: Math.round(r.w), height: Math.round(r.h), boxSizing: 'border-box', background: c, border: `${2 * u}px solid ${CA.ink}`, overflow: 'hidden' });
  const { tx, ty } = M;
  // episode name: fitted to the frame (ca14 "Social media and oversharing" overflowed 9:16 at the fixed size)
  const belowY = stacked ? ty + wmH + (logo ? Math.round(mS * 0.4) : 6 * u * 2) : gy + gw + Math.round(mS * 0.45);
  // stage-1 / chips block: "The only..." lines, "Also inside:" label, chips. Biggest VT323 size (multiple of 8) at which it fits the width and the height left.
  const nameH = cfg.name ? Math.round(nameFit * 1.25) : 0;
  const tagH = !st && tagIn ? tagLines.length * tagSize + 4 * u : 0;
  const blockTop = belowY + nameH + 4 * u + tagH + 6 * u;
  const capLines = captionLinesAt(cfg, vo, (shot.startSec ?? 0) + f / fps); // a voice-over caption drawn over this card (CaVo) takes the foot in stage 1: keep the block clear of it; ca.vo_caption false: none
  const capHOf = (n: number) => Math.round(h * 0.06) + n * Math.max(48, Math.round((Math.min(w, h) * 0.056) / 4) * 4) + 8 * u;
  const capH = capLines && !hackIn ? capHOf(capLines) : 0;
  const blockBottom = h - (st ? 20 * u : 20 * u + hackSize + 28 * u) - capH; // unstaged: keep clear of the foot plate
  const padX = 4 * u, padY = 2 * u, cGap = 4 * u;
  const blockLayout = (() => {
    if (!chips.length && !onlyLines.length) return null;
    const sizes = [56, 48, 40, 32, 24];
    for (const sz of sizes) {
      const chipH = sz + 2 * padY + 4 * u, widths = chips.map((c) => Math.ceil(textWidth(c, VT_FONT, sz)) + 2 * padX + 4 * u);
      const rowW = widths.reduce((a, b) => a + b, 0) + cGap * Math.max(0, widths.length - 1);
      const chipsW = stacked ? Math.max(0, ...widths) : rowW, chipsH = !chips.length ? 0 : stacked ? chips.length * chipH + (chips.length - 1) * cGap : chipH;
      const onlyW = Math.max(0, ...onlyLines.map((l) => textWidth(l, VT_FONT, sz)));
      const onlyH = onlyLines.length * sz, labelH = chips.length ? sz + cGap : 0;
      const total = onlyH + (onlyH && chips.length ? 4 * u : 0) + labelH + chipsH;
      if (Math.max(chipsW, onlyW) <= w * 0.9 && blockTop + total <= blockBottom) return { sz, chipH, widths, total, onlyH };
    }
    const sz = sizes[sizes.length - 1], chipH = sz + 2 * padY + 4 * u;
    return { sz, chipH, widths: chips.map((c) => Math.ceil(textWidth(c, VT_FONT, sz)) + 2 * padX + 4 * u), total: 0, onlyH: onlyLines.length * sz };
  })();
  // layout C (ca.only_pos "top"): mark, `only` lines, episode name, [tagline], "Also inside:", chips. Stage independent (the name keeps its y at the split).
  // It never falls back to option A: if the block cannot fit it throws, so a render fails loudly instead of drawing the old order.
  if (cfg.only_pos != null && cfg.only_pos !== 'top') throw new Error(`ca.only_pos must be "top" (layout C) or absent (option A), got ${JSON.stringify(cfg.only_pos)}`);
  const LC: any = (() => {
    if (cfg.only_pos !== 'top') return null;
    const t0 = shot.startSec ?? 0, t1 = shot.endSec ?? t0 + frames / fps;
    const capN = captionLinesDuring(cfg, vo, t0, t1);
    const r = closeLayoutC({ w, h, cfg, measure, capLines: capN });
    if (!r.ok) throw new Error(`[CaClose] ${r.reason}. Layout C does not fall back to option A: change the edit (ca.layout mark_y, shorter lines or chips) or ask CA0.`);
    for (const m of r.warnings) console.warn(`[CaClose] ${m}`);
    return r;
  })();
  void scaleGap; void LAYOUT_C;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: P.surface }}>
      {/* the two halves: moving blocks that become the mark's squares */}
      <div style={{ ...rectStyle(rA, CA.attack), backgroundImage: halvesDone ? 'none' : GRID(u), zIndex: 1 }}>
        {showTabs ? <CaTab label={shot.seat_labels?.attack ?? 'ATTACKER'} bg={CA.attack} size={tf} u={u} style={{ left: 8 * u, top: 8 * u, border: `${2 * u}px solid ${CA.ink}` }} /> : null}
      </div>
      <div style={{ ...rectStyle(rD, CA.defend), backgroundImage: halvesDone ? 'none' : GRID(u), zIndex: 2 }}>
        {showTabs ? <CaTab label={shot.seat_labels?.defend ?? 'DEFENDER'} bg={CA.defend} size={tf} u={u} style={{ left: 8 * u, top: 8 * u }} /> : null}
      </div>
      {touch ? <div style={{ position: 'absolute', zIndex: 3, background: CA.line, ...(stacked ? { left: 0, width: w, top: h / 2 - 2 * u, height: 4 * u } : { top: 0, height: h, left: w / 2 - 2 * u, width: 4 * u }) }} /> : null}
      {textIn && logo ? <Img src={staticFile(logo)} style={{ position: 'absolute', left: tx, top: ty, width: logoW, height: logoH, display: 'block' }} /> : null}
      {textIn && !logo ? <div style={{ position: 'absolute', left: tx, top: ty, fontFamily: PIXEL_FONT, fontSize: textFont, lineHeight: 1, color: CA.mark, whiteSpace: 'nowrap', textAlign: stacked ? 'center' : 'left', width: stacked ? cwWord : undefined, ...crisp }}>{wmLines.map((l, i) => <div key={i} style={{ marginTop: i ? wmLead - textFont : 0 }}>{l}</div>)}</div> : null}
      {textIn && cfg.name ? <div style={{ position: 'absolute', left: 0, right: 0, top: LC ? LC.nameTop : belowY, textAlign: 'center', fontFamily: GNF_FONT, fontSize: nameFit, lineHeight: LC ? `${LC.nameBox}px` : 1.1, color: P.ink, whiteSpace: 'nowrap', ...crisp }}>{cfg.name}</div> : null}
      {tagIn ? <div style={{ position: 'absolute', left: 0, right: 0, top: LC ? LC.nextTop : belowY + (cfg.name ? Math.round(nameFit * 1.25) : 0) + 4 * u, textAlign: 'center', fontFamily: VT_FONT, fontSize: tagSize, lineHeight: 1, color: P.ink, whiteSpace: 'nowrap', ...crisp }}>{tagLines.map((l, i) => <div key={i}>{l}</div>)}</div> : null}
      {stage1 && LC ? (
        <>
          <div style={{ position: 'absolute', left: 0, right: 0, top: LC.onlyTop, display: 'flex', flexDirection: 'column', alignItems: 'center', fontFamily: VT_FONT, fontSize: LC.sz, lineHeight: `${LC.sz}px`, color: P.ink, whiteSpace: 'nowrap', ...crisp }}>
            {LC.lines.map((l: string, i: number) => <div key={i}>{l}</div>)}
          </div>
          {chips.length ? (
            <div style={{ position: 'absolute', left: 0, right: 0, top: LC.labelTop, display: 'flex', flexDirection: 'column', alignItems: 'center', fontFamily: VT_FONT, fontSize: LC.sz, lineHeight: `${LC.sz}px`, color: P.ink, whiteSpace: 'nowrap', ...crisp }}>
              <div style={{ marginBottom: LC.cGap }}>Also inside:</div>
              <div style={{ display: 'flex', flexDirection: stacked ? 'column' : 'row', alignItems: 'center', gap: LC.cGap }}>
                {chips.map((c, i) => <div key={i} style={{ boxSizing: 'border-box', height: LC.chipH, width: stacked ? undefined : LC.widths[i], padding: `${padY}px ${padX}px`, display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: `${LC.sz}px`, background: dark ? '#23262d' : '#fff', border: `${2 * u}px solid ${P.ink}`, ...crisp }}>{c}</div>)}
              </div>
            </div>
          ) : null}
        </>
      ) : null}
      {stage1 && !LC && blockLayout ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: blockTop, display: 'flex', flexDirection: 'column', alignItems: 'center', fontFamily: VT_FONT, fontSize: blockLayout.sz, lineHeight: 1, color: P.ink, whiteSpace: 'nowrap', ...crisp }}>
          {onlyLines.map((l, i) => <div key={i}>{l}</div>)}
          {chips.length ? <div style={{ marginTop: onlyLines.length ? 4 * u : 0, marginBottom: cGap }}>Also inside:</div> : null}
          {chips.length ? (
            <div style={{ display: 'flex', flexDirection: stacked ? 'column' : 'row', alignItems: 'center', gap: cGap }}>
              {chips.map((c, i) => <div key={i} style={{ boxSizing: 'border-box', height: blockLayout.chipH, width: stacked ? undefined : blockLayout.widths[i], padding: `${padY}px ${padX}px`, display: 'flex', alignItems: 'center', justifyContent: 'center', background: dark ? '#23262d' : '#fff', border: `${2 * u}px solid ${P.ink}`, ...crisp }}>{c}</div>)}
            </div>
          ) : null}
        </div>
      ) : null}
      {hackIn ? (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 18 * u, display: 'flex', flexDirection: 'column', alignItems: 'center', ...crisp }}>
          <div style={{ width: Math.round(w * (stacked ? 0.5 : 0.36)), height: 2 * u, background: P.line, marginBottom: 6 * u }} />
          {cfg.cta
            // call to action (owner r3: "end on a CTA to learn on Hacktivity.co.uk"): a seat-coloured plate in place of the plain Hacktivity line, fitted to the frame
            ? <div style={{ background: CA.defend, border: `${2 * u}px solid ${CA.ink}`, padding: `${4 * u}px ${10 * u}px`, fontFamily: GNF_FONT, fontSize: fitSize([cfg.cta], GNF_FONT, stacked ? [88, 80, 72, 64, 56, 48] : [hackSize, Math.round(hackSize * 0.8 / 8) * 8, Math.round(hackSize * 0.65 / 8) * 8, 24], w * 0.8), lineHeight: 1, color: '#fff', whiteSpace: 'nowrap', textAlign: 'center' }}>{cfg.cta}</div>
            : <div style={{ fontFamily: GNF_FONT, fontSize: hackSize, lineHeight: 1, color: P.ink, width: Math.max(gnfW, hackW), textAlign: 'center' }}>{cfg.hacktivity ?? 'Hacktivity'}</div>}
        </div>
      ) : null}
      <div style={{ position: 'absolute', inset: 0, border: `${2 * u}px solid ${P.frame}`, boxSizing: 'border-box', zIndex: 5 }} />
    </div>
  );
};
