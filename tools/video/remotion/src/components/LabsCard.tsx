import React from 'react';
import { PIXEL_FONT, VT_FONT } from '../fonts';
import { cardLines } from '../timeline.js';

/**
 * Hacktivity Labs card skins (proposal, 3 Dec 2026). Opt in per card with "style": "labs" and "skin": "plate" | "console"
 * (the house navy-purple glitch card stays the default when style is absent). Pixel-art UI rule: pixel fonts only, 2u borders, square corners, flat fills.
 * Palette comes from the Hacktivity Labs logo: plum #dda0dd (the Hacktivity word), off-white #f5f5f5, grey #666666, on a very dark aubergine ground.
 *  - plate:   flat aubergine ground with a faint pixel grid, a plum-framed panel with a hard offset shadow, a "HACKTIVITY LABS" tab on its top edge. Press Start 2P.
 *  - console: black-aubergine ground with scanlines, a framed terminal window with a header strip, lines prefixed ">" and a blinking block cursor. VT323.
 * Also used as a lower-third over gameplay: shot.lower_third = { skin, text: ["RFID", "Cloning"], from?, to? } (seconds from the shot start; text joins with " / ").
 */
export const LABS = { ground: '#120a1a', panel: '#1c1226', plum: '#dda0dd', ink: '#f5f5f5', grey: '#666666', rule: '#5a3f66', shadow: '#07030a', dim: '#2a1a36' };
const crisp = { WebkitFontSmoothing: 'none' as any, textRendering: 'optimizeSpeed' as any };
export type LabsSkin = 'plate' | 'console';
const unitOf = (w: number, h: number) => Math.max(2, Math.round(Math.min(w, h) / 360));
const even = (n: number) => Math.max(8, Math.round(n / 2) * 2);

const Tab: React.FC<{ u: number; size: number }> = ({ u, size }) => (
  <div style={{ position: 'absolute', left: 8 * u, top: -(size + 6 * u) + 0, height: size + 6 * u, padding: `0 ${4 * u}px`, display: 'flex', alignItems: 'center', background: LABS.plum, color: LABS.ground, fontFamily: PIXEL_FONT, fontSize: size, lineHeight: 1, whiteSpace: 'nowrap', ...crisp }}>HACKTIVITY LABS</div>
);

const PlateCard: React.FC<{ lines: string[]; w: number; h: number }> = ({ lines, w, h }) => {
  const u = unitOf(w, h), portrait = h > w;
  const m = Math.round(Math.min(w, h) * (portrait ? 0.09 : 0.1));
  const pw = w - 2 * m, ph = Math.min(h - 2 * m, Math.round(h * (portrait ? 0.34 : 0.56)));
  const maxC = Math.max(...lines.map((l) => l.length), 4);
  const size = even(Math.min(h * 0.095, (pw - 56 * u) / maxC));
  const tabSize = even(Math.max(12, size * 0.36));
  const px = Math.round((w - pw) / 2), py = Math.round((h - ph) / 2) + Math.round(tabSize / 2);
  const corner = (l: number, t: number) => <div style={{ position: 'absolute', left: l, top: t, width: 4 * u, height: 4 * u, background: LABS.plum }} />;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: LABS.ground, backgroundImage: `linear-gradient(${LABS.dim} ${u}px, transparent ${u}px), linear-gradient(90deg, ${LABS.dim} ${u}px, transparent ${u}px)`, backgroundSize: `${16 * u}px ${16 * u}px`, backgroundPosition: '0 0' }}>
      <div style={{ position: 'absolute', left: px + 4 * u, top: py + 4 * u, width: pw, height: ph, background: LABS.shadow }} />
      <div style={{ position: 'absolute', left: px, top: py, width: pw, height: ph, boxSizing: 'border-box', background: LABS.panel, border: `${2 * u}px solid ${LABS.plum}` }}>
        <Tab u={u} size={tabSize} />
        <div style={{ position: 'absolute', inset: 3 * u, border: `${2 * u}px solid ${LABS.rule}`, boxSizing: 'border-box' }} />
        {corner(-2 * u + 0, -2 * u)}{corner(pw - 6 * u, -2 * u)}{corner(-2 * u, ph - 6 * u)}{corner(pw - 6 * u, ph - 6 * u)}
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: Math.round(size * 0.45), textAlign: 'center', fontFamily: PIXEL_FONT, fontSize: size, lineHeight: 1, whiteSpace: 'nowrap', ...crisp }}>
          {lines.map((l, i) => <div key={i} style={{ color: i === 0 ? LABS.ink : LABS.plum, textShadow: `${Math.max(2, u)}px ${Math.max(2, u)}px 0 #000` }}>{l}</div>)}
        </div>
        <div style={{ position: 'absolute', left: 8 * u, right: 8 * u, bottom: 7 * u, height: 2 * u, background: LABS.grey, opacity: 0.8 }} />
      </div>
    </div>
  );
};

const ConsoleCard: React.FC<{ lines: string[]; w: number; h: number; frame: number }> = ({ lines, w, h, frame }) => {
  const u = unitOf(w, h), portrait = h > w;
  const m = Math.round(Math.min(w, h) * 0.07);
  const pw = w - 2 * m, ph = Math.min(h - 2 * m, Math.round(h * (portrait ? 0.4 : 0.68)));
  const px = m, py = Math.round((h - ph) / 2);
  const maxC = Math.max(...lines.map((l) => l.length), 4) + 3; // "> " prefix and the cursor
  const size = even(Math.min(h * 0.16, (pw - 24 * u) / (maxC * 0.46)));
  const hdr = even(Math.max(20, size * 0.3));
  const on = Math.floor(frame / 9) % 2 === 0;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#07030a', backgroundImage: `repeating-linear-gradient(180deg, rgba(221,160,221,0.06) 0px, rgba(221,160,221,0.06) ${u}px, rgba(0,0,0,0) ${u}px, rgba(0,0,0,0) ${3 * u}px)` }}>
      <div style={{ position: 'absolute', left: px, top: py, width: pw, height: ph, boxSizing: 'border-box', background: '#0d0713', border: `${2 * u}px solid ${LABS.plum}` }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: hdr + 6 * u, borderBottom: `${2 * u}px solid ${LABS.grey}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${5 * u}px`, boxSizing: 'border-box', fontFamily: VT_FONT, fontSize: hdr, lineHeight: 1, color: LABS.plum, ...crisp }}>
          <span>HACKTIVITY LABS</span>
          <span style={{ display: 'flex', gap: 3 * u }}>{[0, 1, 2].map((i) => <i key={i} style={{ display: 'block', width: 4 * u, height: 4 * u, background: i === 0 ? LABS.plum : LABS.grey }} />)}</span>
        </div>
        <div style={{ position: 'absolute', left: 8 * u, right: 8 * u, top: hdr + 6 * u, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: Math.round(size * 0.12), fontFamily: VT_FONT, fontSize: size, lineHeight: 1, whiteSpace: 'nowrap', ...crisp }}>
          {lines.map((l, i) => (
            <div key={i} style={{ color: LABS.ink }}>
              <span style={{ color: LABS.plum }}>{'> '}</span>{l}
              {i === lines.length - 1 ? <span style={{ display: 'inline-block', width: size * 0.4, height: size * 0.72, marginLeft: size * 0.12, background: on ? LABS.plum : 'transparent', verticalAlign: 'baseline' }} /> : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/** A Labs card (shot.style "labs"): full-frame title or tool-roll card, two short lines. */
export const LabsCard: React.FC<{ shot: any; w: number; h: number; frame: number }> = ({ shot, w, h, frame }) => {
  const lines = cardLines(shot).map((l: any) => l.text as string);
  return shot.skin === 'console' ? <ConsoleCard lines={lines} w={w} h={h} frame={frame} /> : <PlateCard lines={lines} w={w} h={h} />;
};

/** Lower-third over gameplay: shot.lower_third = { skin, text[], from?, to? }. Steps in from the left over 3 frames. */
export const LabsLowerThird: React.FC<{ shot: any; w: number; h: number; frame: number; fps: number }> = ({ shot, w, h, frame, fps }) => {
  const lt = shot.lower_third; if (!lt) return null;
  const t0 = Math.round((lt.from ?? 0) * fps), t1 = lt.to != null ? Math.round(lt.to * fps) : Infinity;
  if (frame < t0 || frame >= t1) return null;
  const u = unitOf(w, h), text = (lt.text as any[]).map((l) => (typeof l === 'string' ? l : l.text)).join(' / ');
  const con = lt.skin === 'console';
  const size = even(Math.min(h * (con ? 0.07 : 0.045), (w * 0.84 - 30 * u) / (text.length * (con ? 0.46 : 1))));
  const tabSize = even(Math.max(10, size * (con ? 0.45 : 0.5)));
  const step = Math.min(1, (frame - t0 + 1) / 3), off = Math.round((1 - step) * -w * 0.1);
  const mx = Math.round(w * 0.04), by = Math.round(h * 0.07);
  const pad = 6 * u;
  return (
    <div style={{ position: 'absolute', left: mx + off, bottom: by, boxSizing: 'border-box', padding: `${pad}px ${pad + 2 * u}px`, background: con ? '#0d0713' : LABS.panel, border: `${2 * u}px solid ${LABS.plum}`, boxShadow: con ? 'none' : `${3 * u}px ${3 * u}px 0 ${LABS.shadow}`, opacity: 0.97 }}>
      <div style={{ position: 'absolute', left: 4 * u, top: -(tabSize + 5 * u) - 2 * u, height: tabSize + 5 * u, padding: `0 ${3 * u}px`, display: 'flex', alignItems: 'center', background: LABS.plum, color: LABS.ground, fontFamily: con ? VT_FONT : PIXEL_FONT, fontSize: tabSize, lineHeight: 1, whiteSpace: 'nowrap', ...crisp }}>HACKTIVITY LABS</div>
      <div style={{ fontFamily: con ? VT_FONT : PIXEL_FONT, fontSize: size, lineHeight: 1, whiteSpace: 'nowrap', color: LABS.ink, textShadow: con ? 'none' : `${u}px ${u}px 0 #000`, ...crisp }}>
        {con ? <span style={{ color: LABS.plum }}>{'> '}</span> : null}{text}
      </div>
    </div>
  );
};
