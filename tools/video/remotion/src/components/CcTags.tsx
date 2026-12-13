import React from 'react';
import { unit, crisp } from '../ca';
import { PIXEL_FONT } from '../fonts';
import { CC, ccCfg } from '../cc';
import { tagVisible, tagLines, tagFont, tagAnchor, resolveAccent } from '../ccTags.js';

/**
 * Critical Cases tags over footage: name plates, place tags and montage labels (shot.cc_tags, see ccTags.js). A dark box with a 2 unit
 * accent border and cream Press Start 2P capitals (the accent colours the first line of a plate, and the border). Hard on and off at
 * the window edges, nothing else moves. No logo and no brand wording (the lint refuses it).
 */
export const CcTags: React.FC<{ shot: any; w: number; h: number; localSec: number }> = ({ shot, w, h, localSec }) => {
  const tags: any[] = shot.cc_tags; if (!tags?.length) return null;
  const u = unit(w, h), accentDefault = ccCfg(shot).accent;
  return (
    <>
      {tags.filter((t) => tagVisible(t, shot.duration, localSec)).map((t, i) => {
        const accent = resolveAccent(t.accent, accentDefault), size = tagFont(w, h, t.kind), lines = tagLines(t), a = tagAnchor(t, w, h);
        const pos: React.CSSProperties = a.centre ? { left: 0, right: 0, bottom: a.bottom, display: 'flex', justifyContent: 'center' } : { ...(a.left != null ? { left: a.left } : { right: a.right }), ...(a.top != null ? { top: a.top } : { bottom: a.bottom }) };
        return (
          <div key={i} style={{ position: 'absolute', pointerEvents: 'none', ...pos }}>
            <div style={{ boxSizing: 'border-box', background: 'rgba(8,12,15,0.86)', border: `${2 * u}px solid ${accent}`, padding: `${Math.round(size * 0.6)}px ${Math.round(size * 0.8)}px`, fontFamily: PIXEL_FONT, fontSize: size, lineHeight: 1.5, whiteSpace: 'nowrap', textAlign: a.right != null ? 'right' : 'left', ...crisp }}>
              {lines.map((l, j) => <div key={j} style={{ color: j === 0 ? (t.kind === 'plate' ? CC.cream : accent) : CC.cream, fontSize: j === 0 ? size : Math.round(size * 0.75 / 8) * 8 || 8, opacity: j === 0 ? 1 : 0.85 }}>{l}</div>)}
            </div>
          </div>
        );
      })}
    </>
  );
};
