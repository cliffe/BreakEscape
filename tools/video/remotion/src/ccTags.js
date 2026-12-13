// Pure helpers for the Critical Cases tags over footage (CcTags.tsx, the edit linter, the tests). No React, no fonts.
// shot.cc_tags = [{ kind, text, sub?, from?, to?, accent? }], seconds from the shot's start (default the whole shot).
//   plate: a name plate (name, role in sub) low on the frame, on the side of the speaker (side "left"|"right", default left)
//   place: a place tag (hospital or plant) at the top left
//   label: a montage label, bottom centre
// accent: "teal" | "amber" | "cream" or a #rrggbb colour; absent: the case accent (edit-level cc.accent / the shot's cc.case).
export const CC_TAG_KINDS = ['plate', 'place', 'label'];
export const CC_TAG_ACCENTS = { teal: '#46c4c0', amber: '#e69a46', cream: '#f1eee7' };
export const resolveAccent = (a, fallback) => (a && CC_TAG_ACCENTS[a]) || (/^#[0-9a-f]{6}$/i.test(a || '') ? a : fallback);
/** Visible window of a tag in shot seconds. */
export const tagWindow = (t, duration) => [t.from ?? 0, t.to ?? duration];
export const tagVisible = (t, duration, localSec) => { const [a, b] = tagWindow(t, duration); return localSec >= a - 1e-6 && localSec < b - 1e-6; };
/** Text lines of a tag: [text, sub?], upper-case for the pixel font. */
export const tagLines = (t) => [t.text, t.sub].filter((x) => typeof x === 'string' && x.trim()).map((x) => x.toUpperCase());
/** Press Start 2P size for a tag (multiple of 8, at least 16): the same rule as the seat labels. */
export const tagFont = (w, h, kind) => Math.max(16, Math.round((Math.min(w, h) * (kind === 'plate' ? 0.03 : 0.026)) / 8) * 8);
/** Box anchor in output px: { left|right, top|bottom } offsets from the frame edge. */
export function tagAnchor(t, w, h) {
  const m = Math.round(Math.min(w, h) * 0.04), portrait = h > w;
  if (t.kind === 'place') return { left: m, top: m };
  if (t.kind === 'label') return { centre: true, bottom: Math.round(h * (portrait ? 0.16 : 0.08)) };
  // plates sit under the place tag at the top left, clear of the burned dialogue caption low on the frame (7 Dec)
  return { left: m, top: m + Math.round(tagFont(w, h, 'place') * 2.8) };
}
/** Problems with a shot's cc_tags (lint errors, one string each). Branding rule: no Break Escape, Hacktivity Labs or Labs wording. */
export function ccTagProblems(tags, duration) {
  if (!Array.isArray(tags) || !tags.length) return ['cc_tags must be a non-empty array'];
  const out = [];
  tags.forEach((t, i) => {
    const id = `cc_tags[${i}]`;
    if (!CC_TAG_KINDS.includes(t?.kind)) { out.push(`${id}.kind must be ${CC_TAG_KINDS.join('|')}, got ${t?.kind}`); return; }
    if (typeof t.text !== 'string' || !t.text.trim()) out.push(`${id}.text must be a non-empty string`);
    else if (/break\s*escape|hacktivity\s*labs|\blabs\b/i.test(`${t.text} ${t.sub || ''}`)) out.push(`${id} must not carry Break Escape or Hacktivity Labs branding`);
    if (t.sub != null && typeof t.sub !== 'string') out.push(`${id}.sub must be a string`);
    if (t.from != null || t.to != null) { const [a, b] = tagWindow(t, duration); if (!(a >= 0) || !(b > a) || b > duration + 1e-6) out.push(`${id} from/to must satisfy 0 <= from < to <= ${duration}`); }
    if (t.accent != null && !(t.accent in CC_TAG_ACCENTS) && !/^#[0-9a-f]{6}$/i.test(t.accent)) out.push(`${id}.accent must be teal|amber|cream or #rrggbb, got ${t.accent}`);
    if (t.side != null && !['left', 'right'].includes(t.side)) out.push(`${id}.side must be left|right`);
  });
  return out;
}
