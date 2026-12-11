#!/usr/bin/env node
// Edit-list lint. Usage: lint-edit.mjs <edit.json> [--final] [--takes-dir DIR]
// Errors stop the render. --final turns placeholder shots, missing sources and unreviewed spoiler fields into errors.
// Shot types: card, gameplay, title (first shot only), cta, ca_open, ca_close (theme "ca" only). Joins: cut | glitch | blur | dissolve (glitch/blur/dissolve only next to a card or the title; 'card' follows effects.cardJoin).
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { takesDirFor } from './mission.mjs';
import { loadEdit } from './load-edit.mjs';
import { ccTagProblems } from '../src/ccTags.js';
import { buildTimeline, framingAt, visibleRect, ASPECTS, JOIN_FRAMES, CA_ONLY_JOINS, CA_BANNED_JOINS, isCardLike, sourceRef, freezeSec, closeFrames, closeStages } from '../src/timeline.js';
import { closeLayoutC, minClearance, captionLinesDuring, LAYOUT_C } from '../src/closeLayout.js';
const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../../..');
const args = process.argv.slice(2); const final = args.includes('--final');
const tdi = args.indexOf('--takes-dir');
const file = args.find((a, i) => !a.startsWith('--') && !(tdi >= 0 && i === tdi + 1));
if (!file) { console.error('usage: lint-edit.mjs <edit.json> [--final] [--takes-dir DIR]'); process.exit(2); }
const edit = loadEdit(file);
const rawShots = JSON.parse(fs.readFileSync(file, 'utf8')).shots || []; // loadEdit drops the preset names; the CA rules need them
const ca = edit.theme === 'ca';
const cc = edit.theme === 'cc'; // Critical Cases (Incident Simulations): cc_open, cc_close, cards with style "cc"
let takesDir = tdi >= 0 ? args[tdi + 1] : null;   // default video_out/<edit.mission>/takes
if (!takesDir && edit.mission) takesDir = takesDirFor(repo, edit, file);
const errors = [], warns = [];
if (!edit.mission) errors.push('edit: "mission" field missing (for example "mission": "m01"); takes and renders live under video_out/<mission>/');
const E = (id, m) => errors.push(`${id}: ${m}`), W = (id, m) => warns.push(`${id}: ${m}`);
const fps = edit.fps;
if (!Number.isInteger(fps) || fps < 24) E('edit', 'fps must be an integer >= 24');
if (!edit.shots?.length) { E('edit', 'no shots'); }
const tl = buildTimeline(edit);
/** a cc shot's own cc block over the edit-level one (the same merge the composition does) */
const ccOf = (s) => ({ ...(edit.cc || {}), ...(s.cc || {}) });
const beat = edit.beat?.period, boff = edit.beat?.offset ?? 0;
const halfFrame = 0.5 / fps;
if (!beat) E('edit', 'beat.period missing');
const music = edit.music || {};
if (music.none) { /* silent bumper: no music bed, clip sound only */ }
else if (!music.track) E('music', 'track missing');
else if (!fs.existsSync(path.join(repo, 'public/break_escape/assets/music', music.track))) E('music', `track file not found: ${music.track}`);
if (!music.none && (music.start == null || music.length == null)) E('music', 'start/length missing');
const total = tl.totalFrames / fps;
if (music.then != null) { // second music track (mix-audio): {track, start, at, xfade?}
  const t = music.then;
  if (music.none) E('music', 'music.then with music.none');
  if (!t.track) E('music', 'music.then.track missing');
  else if (!fs.existsSync(path.join(repo, 'public/break_escape/assets/music', t.track))) E('music', `music.then track file not found: ${t.track}`);
  if (typeof t.start !== 'number' || t.start < 0) E('music', 'music.then.start must be a number of seconds >= 0 (the position in the second track that plays at `at`)');
  const xfd = t.xfade ?? 0.25;
  if (typeof xfd !== 'number' || !(xfd > 0 && xfd <= 2)) E('music', 'music.then.xfade must be a number of seconds, 0 < xfade <= 2');
  if (typeof t.at !== 'number' || !(t.at > xfd / 2 && t.at < total)) E('music', `music.then.at must lie inside the edit (${(xfd / 2).toFixed(2)} to ${total.toFixed(2)} s)`);
}
if (music.length != null && Math.abs(total - music.length) > 1 / fps + 1e-6) E('music', `shots total ${total.toFixed(3)} s but music window is ${music.length} s`);
if (!music.none && music.start != null && music.start + music.length > 0) {
  const an = music.analysis && path.join(repo, 'tools/video/edits/music', music.analysis);
  if (an && fs.existsSync(an)) { const a = JSON.parse(fs.readFileSync(an, 'utf8')); if (music.start + music.length > a.duration) E('music', 'window runs past the end of the track'); }
}
if (edit.duck?.db == null || edit.duck.db > -8 || edit.duck.db < -10.5) W('duck', 'plan asks for -8 to -10 dB under dialogue');
if (!edit.audio?.fade_ms || edit.audio.fade_ms < 5 || edit.audio.fade_ms > 10) E('audio', 'fade_ms must be 5-10');
const takeFiles = takesDir && fs.existsSync(takesDir) ? new Set(fs.readdirSync(takesDir)) : new Set();
const clipDirs = [path.join(repo, 'tools/video/assets/placeholders'), path.join(repo, 'tools/video/assets/clips'), ...(process.env.BE_CLIPS_DIR ? [process.env.BE_CLIPS_DIR] : [])];
const clipFiles = new Set(clipDirs.flatMap((d) => (fs.existsSync(d) ? fs.readdirSync(d) : [])));
const brandDir = path.join(repo, 'tools/video/assets/brand');
const placeholders = [];
if (edit.effects?.cardJoin != null && !['glitch', 'dissolve'].includes(edit.effects.cardJoin)) E('edit', `effects.cardJoin must be glitch|dissolve, got ${edit.effects.cardJoin}`);
const ids = new Set();

/** Owner's-character lint (script build checklist item 11): the latest marker time at which the take still shows sprite cliffe_schreuders.
 *  Marks: label "frame:sprite-changed" data {from,to} (from cliffe_schreuders) and label "player-sprite" data {key} (key cliffe_schreuders).
 *  Trimmed markers run about 0.1 s late, so a range must start at least 0.1 s after the mark. Markers sit beside the take (or beside the symlink target). */
const ownerCache = new Map();
function ownerSpriteUntil(file) {
  if (ownerCache.has(file)) return ownerCache.get(file);
  let res = null; let res2 = null;
  const cands = [path.join(takesDir, file.replace(/\.mkv$/, '.markers.json'))];
  try { cands.push(fs.realpathSync(path.join(takesDir, file)).replace(/\.mkv$/, '.markers.json')); } catch { /* take missing: no markers */ }
  const mf = cands.find((c) => fs.existsSync(c));
  if (mf) {
    try {
      for (const m of JSON.parse(fs.readFileSync(mf, 'utf8')).markers || []) {
        const t = m.tMs / 1000;
        const own = (m.label === 'frame:sprite-changed' && m.data?.from === 'cliffe_schreuders') || (m.label === 'player-sprite' && m.data?.key === 'cliffe_schreuders');
        if (own && (!res || t > res.t)) res = { t, why: `mark ${m.label} at ${t.toFixed(3)} s` };
        // sprite state timeline: player-sprite sets a key, sprite-changed moves it to data.to
        const key = m.label === 'player-sprite' ? m.data?.key : (m.label === 'frame:sprite-changed' ? m.data?.to : null);
        if (key) (res2 ||= []).push({ t, key });
      }
    } catch { /* unreadable markers: no verdict */ }
  }
  if (res2) { res2.sort((a, b) => a.t - b.t); (res ||= { t: -1, why: '' }).states = res2; }
  ownerCache.set(file, res); return res;
}

tl.shots.forEach((s, i) => {
  const id = s.id || `shot#${i}`;
  if (!s.id) E(id, 'missing id'); else if (ids.has(s.id)) E(id, 'duplicate id'); ids.add(s.id);
  if (!['card', 'gameplay', 'title', 'cta', 'ca_open', 'ca_close', 'cc_open', 'cc_close'].includes(s.type)) E(id, `type must be card|gameplay|title|cta|ca_open|ca_close|cc_open|cc_close, got ${s.type}`);
  if (s.type === 'title' && i !== 0) E(id, 'a title shot is only allowed as the first shot');
  if (!(s.duration > 0)) E(id, 'duration must be > 0');
  const raw = s.join?.type || 'cut';
  if (!['cut', 'glitch', 'blur', 'dissolve', 'card', 'seam', 'flip'].includes(raw)) E(id, `join type must be cut|glitch|blur|dissolve|seam|flip, got ${raw}`);
  if (!ca && CA_ONLY_JOINS.includes(raw)) E(id, `join '${raw}' is for Cyber Aware edits only (set "theme": "ca")`);
  const jt = s.joinType; // after effects.cardJoin
  // join rule: anything other than a cut needs a card (or the title) on at least one side
  if (jt !== 'cut') {
    const prev = tl.shots[i - 1];
    const cardSide = isCardLike(s) || (prev && isCardLike(prev));
    if (!cardSide && jt !== 'flip') E(id, `join '${jt}' between two gameplay shots (${prev ? prev.id : 'start'} -> ${id}): only cuts allowed`);
    if (i === 0 && !isCardLike(s) && !(ca && jt !== 'cut')) E(id, `first shot has join '${jt}' but is not a card or title`);
    if (i === 0 && (jt === 'dissolve' || jt === 'seam' || jt === 'flip')) E(id, `${jt} needs an outgoing shot: not allowed on the first shot`);
    if (jt === 'flip' && prev && (isCardLike(prev) || isCardLike(s))) E(id, 'flip is a gameplay-to-gameplay join (attacker seat to defender seat); use seam into or out of a card');
    const n = s.joinFrames, fr = JOIN_FRAMES[jt];
    if (fr && !(n >= fr.min && n <= fr.max)) E(id, `${jt} frames must be ${fr.min}-${fr.max}, got ${n}`);
    if (jt === 'dissolve') {
      const b = s.join?.block ?? edit.effects?.dissolveBlock ?? 24;
      if (!Number.isInteger(b) || b < 8 || b % 4) E(id, `dissolve block must be an integer multiple of 4 (>= 8), got ${b}`);
    }
  }
  if (s.type === 'gameplay' && i > 0 && tl.shots[i - 1].type === 'gameplay' && jt !== 'cut') { /* covered above */ }
  // beat snapping
  if (s.snap && beat) {
    const onGrid = (t) => { const k = (t - boff) / beat; return Math.abs(k - Math.round(k)) * beat <= halfFrame + 1e-9; };
    if (!onGrid(s.startSec)) E(id, `snap: start ${s.startSec.toFixed(3)} s is off the ${beat}s beat grid`);
    if (!onGrid(s.endSec)) E(id, `snap: end ${s.endSec.toFixed(3)} s is off the beat grid (duration ${s.duration})`);
  }
  // spoiler fields
  const sp = s.spoiler;
  if (!sp) E(id, 'spoiler field missing');
  else {
    for (const k of ['reviewed', 'shows_code', 'shows_identity', 'shows_ending']) if (typeof sp[k] !== 'boolean') E(id, `spoiler.${k} must be a boolean`);
    if (sp.shows_code === true || sp.shows_identity === true || sp.shows_ending === true) E(id, 'spoiler: shot shows a code, an identity or the ending');
    if (!('keypad_partial' in sp)) E(id, 'spoiler.keypad_partial missing (null if not a keypad shot)');
    if (sp.keypad_partial === false) E(id, 'spoiler: keypad is fully entered');
    if (final && sp.reviewed !== true) E(id, 'spoiler not reviewed (--final)');
    else if (sp.reviewed !== true) W(id, 'spoiler not yet reviewed');
  }
  if (s.type === 'title') {
    const t = s.title || {};
    for (const f of [t.art || 'brand/c1_keyhole_hookpick6.png', t.svg || 'brand/safetynet_licence_to_hack.svg']) if (!fs.existsSync(path.join(repo, 'tools/video/assets', f))) E(id, `title asset not found in tools/video/assets: ${f}`);
    for (const [a, v] of Object.entries(t.scale || {})) if (!Number.isInteger(v) || v < 1) E(id, `title.scale.${a} must be an integer >= 1, got ${v}`);
    if (s.source) W(id, 'title has a source (ignored)');
    if (s.clip) { if (!clipFiles.has(s.clip.file)) E(id, `title clip not found: ${s.clip.file}`); if (s.clip.audio && typeof s.clip.audio.gain_db !== 'number') E(id, 'clip.audio.gain_db missing'); }
    // clip.in: seconds into the clip where the title enters (picture and sound). A whole frame, inside the clip; the name must still have time to read once it settles.
    if (s.clip?.in != null) {
      const cin = s.clip.in, cfr = s.clip.frames ?? 117, inF = cin * fps; // frames default to 117, as the renderer does
      if (typeof cin !== 'number' || !Number.isFinite(cin)) E(id, `title clip.in must be a number of seconds, got ${cin}`);
      else if (cin < 0) E(id, `title clip.in must not be negative, got ${cin}`);
      else if (Math.abs(inF - Math.round(inF)) > 1e-6) E(id, `title clip.in ${cin} s is not a whole frame at ${fps} fps`);
      else if (Math.round(inF) >= cfr) E(id, `title clip.in ${cin} s is frame ${Math.round(inF)}, at or past the clip's last frame (${cfr} frames)`);
      else {
        const settle = ((t.reveal_start ?? 3) + (t.reveal_frames ?? 30) - Math.round(inF)) / fps; // seconds into the shot when the name settles
        if (s.duration - settle < 1.96) W(id, `title name settles ${settle.toFixed(2)} s in, leaving ${(s.duration - settle).toFixed(2)} s to read it (4 words and a glitch out need 1.96 s)`);
      }
    }
  } else if (s.type === 'cta') {
    if (!s.clip?.file || !clipFiles.has(s.clip.file)) E(id, `cta needs clip.file in tools/video/assets/clips (${s.clip?.file})`);
    // clip.reverse_frames: after its last frame the clip plays this many whole frames backwards (a reversed copy), then holds
    if (s.clip?.reverse_frames != null) { const r = s.clip.reverse_frames, cf = s.clip.frames ?? 117; if (!Number.isInteger(r) || r < 0 || r > cf - 1) E(id, `clip.reverse_frames must be a whole number of frames, 0-${cf - 1}, got ${r}`); }
    if (!s.phases?.length) E(id, 'cta needs phases[]');
    else { const sum = s.phases.reduce((a, p) => a + p.duration, 0); if (Math.abs(sum - s.duration) > 1 / fps) E(id, `cta phases total ${sum} s, shot is ${s.duration} s`); }
    if (s.theme != null && s.theme !== 'labs') E(id, `cta theme must be "labs" or absent, got ${s.theme}`);
    // curtain.morph_reverse: true (theme labs only) starts the close on Games and morphs to Labs
    if (s.curtain?.morph_reverse != null) { if (typeof s.curtain.morph_reverse !== 'boolean') E(id, 'curtain.morph_reverse must be true or false'); else if (s.theme !== 'labs') E(id, 'curtain.morph_reverse needs "theme": "labs"'); }
    // burned_line { text, from, to }: the game's name burned over the close (seconds from the shot's start)
    if (s.burned_line != null) {
      const b = s.burned_line;
      if (typeof b.text !== 'string' || !b.text.trim()) E(id, 'burned_line.text must be a non-empty string');
      else if (/break\s*escape/i.test(b.text)) E(id, 'burned_line must not name Break Escape');
      if (typeof b.from !== 'number' || typeof b.to !== 'number' || !(b.from >= 0) || !(b.to > b.from) || b.to > s.duration + 1e-6) E(id, `burned_line from/to must satisfy 0 <= from < to <= ${s.duration}`);
    }
    // cta_title { svg?, scale: {aspect: integer}, cy: {aspect: fraction} }: the game's pixel title above "Play now"
    if (s.cta_title != null) {
      const ct = s.cta_title;
      for (const [k, v] of Object.entries(ct.scale || {})) if (!Number.isInteger(v) || v < 1 || v > 30) E(id, `cta_title.scale.${k} must be an integer 1-30 (pixel art scales by whole multiples)`);
      for (const [k, v] of Object.entries(ct.cy || {})) if (typeof v !== 'number' || v < 0.05 || v > 0.95) E(id, `cta_title.cy.${k} must be a fraction 0.05-0.95`);
    }
  } else if (s.type === 'cc_open' || s.type === 'cc_close') {
    if (!cc) E(id, `${s.type} is for Critical Cases edits only (set "theme": "cc")`);
    if (!ccOf(s).case1) E(id, `${s.type} needs the case name: cc.case1 (and cc.case2) on the shot or the edit`);
    if (s.source) W(id, `${s.type} has a source (ignored)`);
    if (s.type === 'cc_open' && s.duration < 2) W(id, 'cc_open under 2 s: the logo and the case title have no time to read');
    if (s.type === 'cc_close' && s.duration < 3) W(id, 'cc_close under 3 s: the case name, series name and call to action will not all land');
  } else if (s.type === 'ca_open' || s.type === 'ca_close') {
    if (!ca) E(id, `${s.type} is for Cyber Aware edits only (set "theme": "ca")`);
    if (s.type === 'ca_open' && !s.ca?.title && !s.ca?.logo) E(id, 'ca_open needs ca.title or ca.logo');
    if (s.source) W(id, `${s.type} has a source (ignored)`);
    if (s.ca?.timing != null) {
      const t = s.ca.timing, keys = ['slide_end', 'shrink_end', 'text', 'url', 'tag'];
      if (s.type !== 'ca_close') E(id, 'ca.timing is for ca_close only');
      else if (typeof t !== 'object' || !keys.every((k) => typeof t[k] === 'number' && t[k] > 0)) E(id, `ca.timing needs positive numbers (seconds from the close's start): ${keys.join(', ')}`);
      else { if (!keys.every((k, i) => i === 0 || t[k] >= t[keys[i - 1]])) E(id, `ca.timing must not fall: ${keys.join(' <= ')}`); if (t.tag > s.duration + 1e-6) E(id, `ca.timing.tag ${t.tag} is past the end of the close (${s.duration} s)`); }
    }
    for (const k of ['alsoInside', 'only', 'stages', 'only_pos']) if (s.ca?.[k] != null && s.type !== 'ca_close') E(id, `ca.${k} is for ca_close only`);
    if (s.type === 'ca_close') {
      const c = s.ca || {};
      if (c.tagline != null) { if (typeof c.tagline !== 'string') E(id, 'ca.tagline must be a string'); else for (const x of c.tagline.split(/ · |\n/)) if ([...x].length > 28) E(id, `ca.tagline line "${x}" is ${[...x].length} characters; the limit is 28 (break it with " · " or "\\n": the card draws one line per part)`); }
      if (c.vo_caption != null && typeof c.vo_caption !== 'boolean') E(id, 'ca.vo_caption must be true or false');
      if (c.alsoInside != null) {
        if (!Array.isArray(c.alsoInside) || c.alsoInside.length < 1 || c.alsoInside.length > 3 || !c.alsoInside.every((x) => typeof x === 'string' && x.trim())) E(id, 'ca.alsoInside must be an array of 1 to 3 non-empty strings (the chips under "Also inside:")');
        else for (const x of c.alsoInside) if ([...x].length > 28) E(id, `ca.alsoInside chip "${x}" is ${[...x].length} characters; the limit is 28 (a chip never wraps)`);
      }
      if (c.only != null) {
        const lines = Array.isArray(c.only) ? c.only : null;
        if (!lines || !lines.length || !lines.every((x) => typeof x === 'string' && x.trim())) E(id, 'ca.only must be an array of non-empty strings (the "The only..." line, one string per line)');
        else for (const x of lines) if ([...x].length > 28) E(id, `ca.only line "${x}" is ${[...x].length} characters; the limit is 28`);
      }
      if (c.only_pos != null) {
        if (c.only_pos !== 'top') E(id, `ca.only_pos must be "top" (layout C: the only lines under the wordmark) or absent (option A), got ${JSON.stringify(c.only_pos)}`);
        else if (!Array.isArray(c.only) || !c.only.length) E(id, 'ca.only_pos "top" needs ca.only lines');
        else if (!c.name) E(id, 'ca.only_pos "top" needs ca.name');
        else {
          // layout C fit, per aspect. Text widths are estimated (no fonts here: VT323 0.4 em, GNF 0.50 em per character, measured with PIL on the shipped faces), so this catches height problems and the clear misses; CaClose re-checks with real fonts and throws.
          const est = (t, font, sz) => [...String(t)].length * sz * (font === 'gnf' ? 0.5 : font === 'pixel' ? 1 : 0.4);
          const capLines = captionLinesDuring(c, edit.vo, s.startSec ?? 0, s.endSec ?? Infinity);
          for (const a of Object.keys(ASPECTS)) {
            const [aw, ah] = (edit.aspects || ASPECTS)[a];
            const r = closeLayoutC({ w: aw, h: ah, cfg: c, measure: est, capLines });
            if (!r.ok) E(id, `ca.only_pos "top" (layout C) does not fit at ${a}: ${r.reason}. It does not fall back to option A; change the edit (ca.layout mark_y, shorter lines or chips) or ask CA0`);
            else {
              for (const m of r.warnings) W(id, `${a}: ${m}`);
              const clr = minClearance(r.elements);
              if (clr < LAYOUT_C.minClear) E(id, `ca.only_pos "top" at ${a}: two elements are ${clr} px apart (minimum ${LAYOUT_C.minClear})`);
            }
          }
        }
      }
      if (c.stages != null) {
        const g = c.stages, sec = g && typeof g === 'object' ? (g.split_frames != null ? g.split_frames / fps : g.split) : NaN;
        if (!g || typeof g !== 'object' || !(typeof sec === 'number' && sec > 0)) E(id, 'ca.stages needs split (seconds from the close\'s start) or split_frames (positive)');
        else {
          if (sec >= s.duration) E(id, `ca.stages split ${sec.toFixed(2)} s is not before the end of the close (${s.duration} s): stage 2 would never show`);
          if (sec < 1.5) W(id, `ca.stages split ${sec.toFixed(2)} s: stage 1 has little time to read`);
          if (s.duration - sec < 1) W(id, `ca.stages: stage 2 (the call to action) lasts ${(s.duration - sec).toFixed(2)} s, under 1 s`);
          if (c.timing && sec <= c.timing.tag) E(id, `ca.stages split ${sec} must be after ca.timing.tag ${c.timing.tag} (stage 1 starts at the tagline time)`);
          // M13: stage 1 is f >= tag && f < split (CaClose); the default timing stretches the tag to 64/90 of the close, so a split without timing usually leaves stage 1 empty
          if (ca) {
            const tagF = closeFrames(c.timing, s.endFrame - s.startFrame, fps).tag, splitF = closeStages(g, fps).split;
            if (!c.timing) E(id, `ca.stages.split without ca.timing: the default timing puts the tag at ${(tagF / fps).toFixed(2)} s, split is ${(splitF / fps).toFixed(2)} s, and stage 1 (chips, only) can never show (rule M13: give an explicit ca.timing)`);
            else if (tagF >= splitF) E(id, `ca.stages split (${(splitF / fps).toFixed(2)} s) is at or before the tag time (${(tagF / fps).toFixed(2)} s): stage 1 never shows (rule M13)`);
          }
          if (!c.cta) W(id, 'ca.stages without ca.cta: stage 2 shows only the plain Hacktivity line');
          if (!c.alsoInside && !c.only) W(id, 'ca.stages without alsoInside or only: stage 1 is empty');
        }
      }
    }
    if (s.type === 'ca_close' && s.duration < 2.5) W(id, 'ca_close under 2.5 s: the halves, mark, Hacktivity line and tagline will not all land');
    if (s.type === 'ca_open' && s.ca?.logo != null) {
      if (typeof s.ca.logo !== 'string' || !fs.existsSync(path.join(repo, 'tools/video/assets', s.ca.logo))) E(id, `ca.logo not found in tools/video/assets: ${s.ca.logo}`);
      if (s.ca.logo_w != null && !(typeof s.ca.logo_w === 'number' && s.ca.logo_w > 0)) E(id, 'ca.logo_w must be a positive number (px at 1080)');
    }
    if (s.type === 'ca_open' && s.duration < 1.5) W(id, 'ca_open under 1.5 s: the title card has no time to read');
  } else if (s.type === 'card') {
    if (s.style === 'ca') {
      if (!(s.text?.length || s.body?.length || s.tool)) E(id, 'ca card needs text[] (GNF lines), body[] (VT323 lines) or tool');
      if (s.chapter != null) {
        if (!['attack', 'defend'].includes(s.chapter)) E(id, `chapter must be attack|defend, got ${s.chapter}`);
        if (!(s.text?.length === 1)) E(id, 'chapter card needs exactly one text[] line (the GNF heading)');
        if ((s.body || []).length > 3) E(id, 'chapter card: at most three bullet lines (body[])');
        // body bullets: an unbroken bullet keeps the legacy 60-character warning; a bullet with forced breaks ("\n", rendered pre-line) is checked per line at 28
        (s.body || []).forEach((b, bi) => {
          if (typeof b !== 'string') { W(id, `chapter card: body[${bi}] must be a string`); return; }
          if (b.includes('\n')) { b.split('\n').forEach((l, li) => { if (l.length > 28) E(id, `chapter card: body[${bi}] line ${li + 1} is ${l.length} characters (forced-break lines are at most 28)`); }); }
          else if (b.length > 60) W(id, 'chapter card: bullet lines of more than 60 characters will wrap on 9:16');
        });
        if (s.text?.[0] && String(typeof s.text[0] === 'string' ? s.text[0] : s.text[0].text).length > 28) W(id, 'chapter card: heading over 28 characters');
        if (s.tool || s.tab || s.seat) E(id, 'chapter card sets its own tab: no tool, tab or seat');
        if (s.reveal != null && s.reveal.at != null) {
          const at = s.reveal.at, n = (s.body || []).length;
          if (!Array.isArray(at) || !at.every((x) => typeof x === 'number' && Number.isFinite(x))) E(id, 'chapter card: reveal.at must be an array of numbers (seconds from the card start)');
          else {
            if (at.length !== n) E(id, `chapter card: reveal.at has ${at.length} entries but the card has ${n} body lines`);
            if (at.some((x) => x < 0)) E(id, 'chapter card: reveal.at must not be negative');
            if (!at.every((x, i) => i === 0 || x > at[i - 1])) E(id, `chapter card: reveal.at must ascend: ${at.join(', ')}`);
            if (s.duration != null && at.some((x) => x >= s.duration)) E(id, `chapter card: reveal.at has a time at or past the card's end (${s.duration} s)`);
            else if (s.duration != null && at.length && at[at.length - 1] + 1.5 > s.duration) W(id, `chapter card: the last bullet shows at ${at[at.length - 1]} s and has under 1.5 s on screen (duration ${s.duration} s)`);
          }
        } else if (s.reveal != null) {
          const st = s.reveal.start ?? 1.2, ea = s.reveal.each ?? 2, n = (s.body || []).length;
          if (!(st >= 0) || !(ea > 0)) E(id, 'chapter card: reveal.start must be >= 0 and reveal.each > 0 (seconds)');
          else if (n && s.duration != null && st + (n - 1) * ea + 1.5 > s.duration) E(id, `chapter card: the last bullet shows at ${(st + (n - 1) * ea).toFixed(1)} s and needs 1.5 s on screen; duration is ${s.duration} s`);
          if (ea > 0 && ea < 1.5) W(id, 'chapter card: reveal.each under 1.5 s is too quick to read a sentence');
        }
      } else {
      if ((s.text || []).length > 2) W(id, 'ca card: more than two GNF lines');
      if ((s.body || []).length > 3) W(id, 'ca card: more than three VT323 lines');
      }
    } else if (s.style === 'cc') {
      if (!cc) E(id, 'card style "cc" is for Critical Cases edits only (set "theme": "cc")');
      if (!(s.text?.length)) E(id, 'cc card needs text[]');
      if ((s.text || []).length > 2) W(id, 'cc card: more than two lines');
      if ((s.text || []).some((l) => String(typeof l === 'string' ? l : l.text).length > 14)) W(id, 'cc card: a line over 14 characters (recipe: about 12) will shrink on 9:16');
    } else if (s.style === 'labs') {
      // Hacktivity Labs card skin (LabsCard.tsx): skin plate (default) | console, two short lines
      if (ca || cc) E(id, 'card style "labs" is for Labs edits (no "theme": "ca" or "cc")');
      if (s.skin != null && !['plate', 'console'].includes(s.skin)) E(id, `labs card skin must be plate|console, got ${s.skin}`);
      if ((s.text || []).length > 2) W(id, 'labs card: more than two lines');
    } else if (ca) E(id, 'card in a Cyber Aware edit needs "style": "ca"');
    else if (cc) E(id, 'card in a Critical Cases edit needs "style": "cc"');
    else if (s.style) W(id, `unknown card style ${s.style}`);
    if (s.style !== 'ca' && s.kind !== 'logo' && s.kind !== 'logo_end' && !(s.text?.length)) E(id, 'card needs text[]');
    if (s.source) W(id, 'card has a source (ignored)');
    if (s.freeze || s.freezeAt != null) W(id, 'freeze/freezeAt is for gameplay shots (ignored on a card)');
  } else {
    const src = s.source;
    if (!src?.file) E(id, 'gameplay shot needs source.file');
    else {
      if (src.type && !['take', 'clip'].includes(src.type)) E(id, `source.type must be take|clip, got ${src.type}`);
      if (!(src.out > src.in)) E(id, 'source.out must be > source.in');
      if (src.out - src.in + 1e-6 < s.duration) E(id, `source span ${(src.out - src.in).toFixed(2)} s is shorter than duration ${s.duration} s`);
      const isClip = src.type === 'clip';
      // placeholder: false says this is final footage, so a missing file is an error (the m07 trailer rendered the placeholder pattern when BE_CLIPS_DIR missed its clips folder)
      if (!(isClip ? clipFiles : takeFiles).has(src.file)) ((final || s.placeholder === false) ? E : W)(id, `${isClip ? 'clip' : 'take'} file not found${s.placeholder === false ? '' : ' yet'} (${src.file}): placeholder pattern will render${isClip ? '; clips are looked up in tools/video/assets/{placeholders,clips} and BE_CLIPS_DIR' : ''}`);
      if (!isClip && takesDir) { // owner's character (sprite cliffe_schreuders) must not appear in the range: read the take's markers
        const own = ownerSpriteUntil(src.file);
        const st = (own?.states || []).filter((x) => x.t <= src.in + 0.1 - 1e-9).pop(); // sprite state at the range start (marks run 0.1 s late)
        if (own && st?.key === 'cliffe_schreuders' && !(src.in < own.t + 0.1)) E(id, `source range starts at ${src.in} s while the player sprite is still cliffe_schreuders (set at ${st.t.toFixed(3)} s, no later mark moves it to another key)`);
        if (own && own.t >= 0 && src.in < own.t + 0.1) E(id, `source range starts at ${src.in} s but the owner's sprite (cliffe_schreuders) is on screen until ${own.t.toFixed(3)} s (${own.why}); start at ${(own.t + 0.1).toFixed(2)} s or later`);
      }
      if (isClip && s.placeholder !== true) W(id, 'clip source without placeholder: true (set it unless the clip is final footage)');
      // freeze / freezeAt: the held frame must be a frame of the take (and should sit in the shot's own window)
      if (s.freeze != null && typeof s.freeze !== 'boolean') E(id, `freeze must be true or false, got ${JSON.stringify(s.freeze)}`);
      if (s.freezeAt != null && !(typeof s.freezeAt === 'number' && Number.isFinite(s.freezeAt))) E(id, `freezeAt must be a number (source seconds), got ${JSON.stringify(s.freezeAt)}`);
      else if (s.freezeAt != null && s.freeze === false) E(id, 'freezeAt with freeze: false (drop one of them)');
      const fz = freezeSec(s, fps);
      if (fz != null) {
        if (fz < 0) E(id, `frozen frame ${fz.toFixed(3)} s is before the start of the ${isClip ? 'clip' : 'take'}`);
        const fdir = isClip ? clipDirs.find((d) => fs.existsSync(path.join(d, src.file))) : takesDir;
        const ff = fdir && path.join(fdir, src.file);
        if (ff && fs.existsSync(ff)) {
          const d = Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', ff], { encoding: 'utf8' }).stdout.trim());
          if (d > 0 && fz > d - 1 / fps + 1e-6) E(id, `frozen frame ${fz.toFixed(3)} s is past the last frame of ${src.file} (${d.toFixed(3)} s)`);
        }
        if (fz < src.in - 1e-6 || fz >= src.out - 1e-6) W(id, `frozen frame ${fz.toFixed(3)} s is outside source.in-out (${src.in}-${src.out}); the audio still plays from source.in`);
      }
    }
    if (s.placeholder === true) { placeholders.push(`${id}${src?.type === 'clip' ? ` (clip ${src.file} ${src.in}-${src.out})` : src?.file ? ` (take ${src.file})` : ' (no footage yet)'}${s.placeholder_note ? ': ' + s.placeholder_note : ''}`); if (final) E(id, 'placeholder shot (--final)'); }
    if (!s.audio || typeof s.audio.gain_db !== 'number') E(id, 'audio.gain_db missing');
    // audio.source {file, in}: the sound comes from another take than the picture (mix-audio), seeking to `in` at the shot's start
    if (s.audio?.source != null) {
      const as = s.audio.source;
      if (!as.file || typeof as.file !== 'string') E(id, 'audio.source.file missing');
      else if (!takeFiles.has(as.file)) ((final || s.placeholder === false) ? E : W)(id, `audio.source take not found${s.placeholder === false ? '' : ' yet'} (${as.file})`);
      if (typeof as.in !== 'number' || as.in < 0) E(id, 'audio.source.in must be a number of seconds >= 0');
    }
    // cc_tags [{kind: plate|place|label, text, sub?, from?, to?, accent?}]: name plates, place tags and montage labels (Critical Cases; no Break Escape or Hacktivity Labs branding)
    if (s.cc_tags != null) {
      if (!cc) E(id, 'cc_tags is for Critical Cases edits (set "theme": "cc")');
      for (const m of ccTagProblems(s.cc_tags, s.duration)) E(id, m);
    }
    if (s.seat != null) {
      const st = typeof s.seat === 'string' ? s.seat : s.seat?.seat;
      if (!ca) E(id, 'seat is for Cyber Aware edits only (set "theme": "ca")');
      if (!['attack', 'defend', 'full'].includes(st)) E(id, `seat must be attack|defend|full, got ${st}`);
      if (typeof s.seat === 'object' && s.seat.chip_px != null && !(typeof s.seat.chip_px === 'number' && s.seat.chip_px >= 8 && s.seat.chip_px <= 128)) E(id, 'seat.chip_px must be a number from 8 to 128 (design px at 1080)');
      if (typeof s.seat === 'object' && s.seat.chips != null) {
        const cs = s.seat.chips;
        if (!Array.isArray(cs)) E(id, 'seat.chips must be an array of { from, to, text }');
        else cs.forEach((c, ci) => {
          if (!(typeof c?.from === 'number' && typeof c?.to === 'number' && c.from >= 0 && c.to > c.from && c.to <= s.duration + 1e-6)) E(id, `seat.chips[${ci}] needs numeric from < to inside the shot (0 to ${s.duration} s)`);
          if (typeof c?.text !== 'string' || !c.text.trim() || c.text.length > 28) E(id, `seat.chips[${ci}].text must be a non-empty string of at most 28 characters`);
        });
      }
      if (typeof s.seat === 'object' && s.seat.chip != null && (typeof s.seat.chip !== 'string' || s.seat.chip.length > 28 || s.seat.chip !== s.seat.chip.toUpperCase())) E(id, 'seat.chip must be an upper-case string of at most 28 characters');
    if (s.lower_third != null) {
      const lt = s.lower_third;
      if (!['plate', 'console'].includes(lt.skin ?? 'plate')) E(id, `lower_third.skin must be plate|console, got ${lt.skin}`);
      if (!Array.isArray(lt.text) || !lt.text.length) E(id, 'lower_third.text must be a non-empty array');
      else if (/break\s*escape/i.test(lt.text.join(' '))) E(id, 'lower_third must not name Break Escape');
    }
    // title_plate { text, sub?, from?, to? }: the Cyber Aware product trailer's title over footage (seconds from the shot's start)
    if (s.title_plate != null) {
      const tp = s.title_plate;
      if (typeof tp.text !== 'string' || !tp.text.trim()) E(id, 'title_plate.text must be a non-empty string');
      else if (/break\s*escape/i.test(tp.text + ' ' + (tp.sub || ''))) E(id, 'title_plate must not name Break Escape');
      if (tp.style != null && !['card', 'tag'].includes(tp.style)) E(id, `title_plate.style must be card|tag, got ${tp.style}`);
      if (tp.from != null || tp.to != null) { const a = tp.from ?? 0, b = tp.to ?? s.duration; if (!(a >= 0) || !(b > a) || b > s.duration + 1e-6) E(id, `title_plate from/to must satisfy 0 <= from < to <= ${s.duration}`); }
    }
    } else if (ca) W(id, 'gameplay shot in a Cyber Aware edit has no seat (use seat "full" for hook and room shots)');
    for (const [mi, m] of (s.masks || []).entries()) {
      if (![m.x, m.y, m.w, m.h].every((v) => typeof v === 'number' && v >= 0) || !(m.w > 0 && m.h > 0)) E(id, `masks[${mi}] needs numeric x, y and w, h > 0 (source pixels)`);
      if (m.from != null && m.to != null && !(m.to > m.from)) E(id, `masks[${mi}]: to must be > from`);
      if (m.aspects != null && !(Array.isArray(m.aspects) && m.aspects.length > 0 && m.aspects.every((a) => ['16:9', '9:16', '1:1'].includes(a)))) E(id, `masks[${mi}].aspects must be a non-empty array of "16:9", "9:16", "1:1"`);
      if (m.rows != null && !(Number.isInteger(m.rows) && m.rows >= 1 && m.rows <= 12)) E(id, `masks[${mi}].rows must be an integer 1-12`);
    }
    // insets: a magnified copy of a source rectangle (small game UI such as the influence meter), drawn at a fixed output position per aspect
    if (s.insets != null) {
      if (!Array.isArray(s.insets)) E(id, 'insets must be an array');
      else s.insets.forEach((ins, ii) => {
        const tag = `insets[${ii}]`; const [sw, sh] = edit.source_size || [1920, 1080];
        const sr = ins?.src; const num = (v) => typeof v === 'number' && Number.isFinite(v);
        if (!sr || ![sr.x, sr.y, sr.w, sr.h].every(num) || !(sr.w > 0 && sr.h > 0)) { E(id, `${tag}.src needs numeric x, y and w, h > 0 (source pixels)`); return; }
        if (sr.x < 0 || sr.y < 0 || sr.x + sr.w > sw || sr.y + sr.h > sh) E(id, `${tag}.src (${sr.x},${sr.y} ${sr.w}x${sr.h}) is not inside the ${sw}x${sh} take frame`);
        if (ins.from != null && !num(ins.from)) E(id, `${tag}.from must be a number (shot seconds)`);
        if (ins.to != null && !num(ins.to)) E(id, `${tag}.to must be a number (shot seconds)`);
        if (num(ins.from) && num(ins.to) && !(ins.to > ins.from)) E(id, `${tag}: to must be > from`);
        if (num(ins.from) && (ins.from < 0 || ins.from >= s.duration)) E(id, `${tag}.from ${ins.from} s is outside the shot (0-${s.duration} s)`);
        if (num(ins.to) && ins.to > s.duration + 1e-6) W(id, `${tag}.to ${ins.to} s is past the end of the shot (${s.duration} s)`);
        if (ins.label != null && (typeof ins.label !== 'string' || !ins.label || ins.label.length > 20 || ins.label !== ins.label.toUpperCase())) E(id, `${tag}.label must be an upper-case string of at most 20 characters`);
        if (!ins.at || typeof ins.at !== 'object' || !Object.keys(ins.at).length) { E(id, `${tag}.at needs an entry per aspect ("16:9", "9:16", "1:1")`); return; }
        for (const [a, p] of Object.entries(ins.at)) {
          if (!ASPECTS[a]) { E(id, `${tag}.at: unknown aspect ${a}`); continue; }
          if (!p || ![p.x, p.y, p.scale].every(num)) { E(id, `${tag}.at["${a}"] needs numeric x, y, scale`); continue; }
          if (p.scale < 1.5 || p.scale > 4) E(id, `${tag}.at["${a}"].scale must be 1.5-4, got ${p.scale}`);
          const [ow, oh] = (edit.aspects || ASPECTS)[a]; const bw = Math.round(sr.w * p.scale), bh = Math.round(sr.h * p.scale);
          if (p.x < 0 || p.y < 0 || p.x + bw > ow || p.y + bh > oh) E(id, `${tag}.at["${a}"]: the inset (${p.x},${p.y} ${bw}x${bh}) is not inside the ${ow}x${oh} output frame`);
          else if (ins.label) { const u = Math.max(1, Math.round(Math.min(ow, oh) / 540)), tf = Math.max(16, Math.round((Math.min(ow, oh) * 0.022) / 8) * 8), ts = Math.max(8, Math.round((tf * 0.67) / 8) * 8); const th = ts + 2 * Math.round(ts * 0.5) + 4 * u; if (p.y < th) W(id, `${tag}.at["${a}"]: y ${p.y} leaves no room for the label tab above (needs ${th} px)`); }
        }
      });
    }
    if (s.caption_breaks != null && typeof s.caption_breaks !== 'boolean') E(id, 'caption_breaks must be true or false');
    if (s.caption_breaks === true) for (const [li, l] of (s.lines || []).entries()) {
      // the speaker prefix sits on the first line of the plain skin; the pixel skin puts it on its own line above
      const segs = String(l.text ?? '').split('\n');
      segs.forEach((seg, si) => { const n = seg.length + (si === 0 && l.speaker && edit.caption_skin !== 'pixel' ? l.speaker.length + 2 : 0); if (n > 28) E(id, `lines[${li}] caption line ${si + 1} is ${n} characters (caption_breaks lines are at most 28)`); });
    }
    if (s.dialogue) {
      if (!s.audio?.dialogue || !s.audio.duck_music) E(id, 'dialogue shot needs audio.dialogue and audio.duck_music true');
      if (!s.lines?.length) E(id, 'dialogue shot needs lines[] (for the .srt)');
      if (s.audio && s.audio.gain_db < -1) W(id, 'dialogue should sit at full level');
    } else if (s.audio && s.audio.gain_db > -3) W(id, `montage shot gain ${s.audio.gain_db} dB: plan says about -6 dB`);
    for (const a of Object.keys(ASPECTS)) {
      const fr = framingAt(s, a, 1); const [w, h] = (edit.aspects || ASPECTS)[a];
      // zoom < 1 is a letterbox: allowed while the source is not shrunk (scale >= 1, so 9:16 down to 0.5625); never in 16:9.
      if (fr.zoom < 1 && (a === '16:9' || Math.max(w / (edit.source_size || [1920, 1080])[0], h / (edit.source_size || [1920, 1080])[1]) * fr.zoom < 1 - 1e-6)) E(id, `${a}: zoom ${fr.zoom} shrinks the source (letterbox allowed only while scale >= 1, never in 16:9)`);
      // pixel-art scale (warning only): output scale s = max(w/sw, h/sh) x zoom should be a whole number. Clips are exempt (no painted-art marker exists, so all source.type "clip" shots skip); `scaleOk: true` silences a reviewed shot.
      if (s.source?.type !== 'clip' && s.scaleOk !== true) {
        const [sw0, sh0] = edit.source_size || [1920, 1080]; const s0 = Math.max(w / sw0, h / sh0);
        const f0 = framingAt(s, a, 0), f1 = framingAt(s, a, 1); const fmt = (v) => String(+v.toFixed(4));
        const sug = (k) => [...new Set([Math.max(1, Math.floor(k)), Math.max(1, Math.ceil(k))])].map((n) => fmt(n / s0)).join(', ');
        const seen = new Set();
        for (const f of [f0, f1]) {
          const sc = s0 * f.zoom; if (seen.has(fmt(f.zoom))) continue; seen.add(fmt(f.zoom));
          if (Math.abs(sc - Math.round(sc)) < 1e-3) continue;
          if (Math.abs(sc * 2 - Math.round(sc * 2)) < 1e-3) W(id, `${a}: half-integer scale s=${fmt(sc)}: OK only for map-only shots with no DOM text and an even source origin (zoom ${fmt(f.zoom)}; "scaleOk": true once reviewed)`);
          else W(id, `${a}: non-integer pixel scale s=${fmt(sc)} (${a}, zoom ${fmt(f.zoom)}); use zoom ${sug(sc)} ("scaleOk": true once reviewed)`);
        }
        if (Math.abs(f0.zoom - f1.zoom) > 1e-6) W(id, `${a}: animated zoom passes through non-integer scales (zoom ${fmt(f0.zoom)} to ${fmt(f1.zoom)}); the pixels shimmer mid-move ("scaleOk": true once reviewed)`);
      }
      if (s.pushin?.crops_ui) {
        const r = visibleRect(fr, w, h, edit.source_size || [1920, 1080]);
        const ui = s.pushin.ui_bottom_fraction ?? 0.22;
        if (r.y1 > 1 - ui + 1e-6) E(id, `${a}: push-in end still shows the dialogue UI (visible bottom ${r.y1.toFixed(2)} > ${(1 - ui).toFixed(2)})`);
      }
    }
  }
});

// Cyber Aware edit rules (theme "ca"): opens with ca-open, closes with ca-close, nothing from SAFETYNET, at most one flip.
if (edit.caption_skin != null && edit.caption_skin !== 'pixel') E('edit', `caption_skin must be "pixel" (or absent), got ${edit.caption_skin}`);
if (edit.theme != null && edit.theme !== 'ca' && edit.theme !== 'cc') E('edit', `unknown theme ${edit.theme} (only "ca" or "cc")`);
// Critical Cases edit rules (theme "cc"): exactly one cc_open and one cc_close (the last shot), nothing from SAFETYNET or Cyber Aware, no seam or flip, no brand names on cards.
if (cc) {
  const shots = tl.shots;
  const opens = shots.filter((s) => s.type === 'cc_open'), closes = shots.filter((s) => s.type === 'cc_close');
  if (opens.length !== 1 && !(opens.length === 0 && edit.cc && edit.cc.noOpen)) E('edit', `a cc edit needs exactly one cc_open shot (the title card), found ${opens.length}`);
  if (closes.length !== 1) E('edit', `a cc edit needs exactly one cc_close shot (the end card), found ${closes.length}`);
  else if (closes[0].index !== shots.length - 1) E(closes[0].id, 'cc_close must be the last shot');
  if (!edit.cc && !shots.every((s) => s.type === 'gameplay' || s.cc)) W('edit', 'no edit-level cc block: every cc shot needs its own cc ({case, accent, panel, case1, case2})');
  rawShots.forEach((r, i) => {
    const id = shots[i]?.id || `shot#${i}`;
    if (r.preset && !/^cc-/.test(r.preset)) E(id, `preset "${r.preset}" is not a Critical Cases preset (cc- presets only)`);
  });
  const banned = /safetynet|hax\b|entropy|cyber aware|break escape|licence to hack/i;
  shots.forEach((s) => {
    const id = s.id;
    if (s.type === 'title' || s.type === 'cta' || s.type === 'ca_open' || s.type === 'ca_close') E(id, `${s.type} is a SAFETYNET or Cyber Aware shot type: not allowed in a cc edit`);
    if (s.type === 'card' && (s.kind === 'logo' || s.kind === 'logo_end')) E(id, 'SAFETYNET logo card: not allowed in a cc edit (use cc_close)');
    if (s.type === 'card' && s.style === 'ca') E(id, 'Cyber Aware card: not allowed in a cc edit');
    const raw = s.join?.type || 'cut';
    if (['seam', 'flip', 'blur', 'card'].includes(raw)) E(id, `join '${raw}' is not allowed in a cc edit: use cut, dissolve, or glitch for the hook-to-title join only`);
    if (raw === 'glitch' && s.type !== 'cc_open') E(id, 'glitch join in a cc edit is for the hook-to-title join only (the shot that leads into cc_open)');
    if (s.hit) E(id, 'hit (glitch FX) is not allowed in a cc edit');
    const c = ccOf(s);
    for (const t of [...(s.text || []).map((l) => (typeof l === 'string' ? l : l.text)), ...(s.body || []), s.tab, c.case1, c.case2, ...(c.series || []), c.cta].filter((t) => typeof t === 'string')) {
      if (banned.test(t)) E(id, `brand name not allowed on a Critical Cases card: "${t}"`);
      if (/\b(color|organization|recogniz\w*|behavior|center|favorite|analyz\w*)\b/i.test(t)) W(id, `US spelling in card text (UK English): "${t}"`);
    }
  });
  const ccAccents = new Set(shots.map((s) => ccOf(s).accent).filter(Boolean));
  if (ccAccents.size > 1) W('edit', `more than one cc accent in one trailer: ${[...ccAccents].join(', ')}`);
}
// A cold open before ca_open: one gameplay shot, or one gameplay shot followed by a hold of the same source (freezeAt set), 5 s or less combined.
function coldOpenOk(shots, openIndex) {
  if (openIndex === 0) return true;
  const pre = shots.slice(0, openIndex);
  if (pre.length === 0 || pre.length > 2 || pre.some((x) => x.type !== 'gameplay')) return false;
  if (pre.length === 2 && !(pre[1].freezeAt != null && pre[0].source?.file && pre[1].source?.file === pre[0].source.file)) return false;
  return pre.reduce((a, x) => a + x.duration, 0) <= 5;
}
if (ca && edit.kind !== 'preview') { // a catalogue preview (docs/video/CA_PREVIEW_CUTS_PLAN.md) is a silent gameplay loop: no open or close card
  const shots = tl.shots;
  const opens = shots.filter((s) => s.type === 'ca_open'), closes = shots.filter((s) => s.type === 'ca_close');
  // edit.kind "product" (the Cyber Aware product trailer, docs/video/scripts/ca_product_trailer_script.md): at most one ca_open (the logo title card), and only as the first shot; the ca_close rule still holds
  if (edit.kind === 'product') { if (opens.length > 1) E(opens[1].id, `a product edit has at most one ca_open shot, found ${opens.length}`); else if (opens[0] && opens[0].index !== 0) E(opens[0].id, 'a product edit allows ca_open only as the first shot'); }
  else if (opens.length !== 1 && !(opens.length === 0 && edit.cc && edit.cc.noOpen)) E('edit', `a CA edit needs exactly one ca_open shot (the ca-open preset), found ${opens.length}`);
  else if (!coldOpenOk(shots, opens[0].index)) E(opens[0].id, 'ca_open must be the first shot, or follow one cold-open gameplay shot (or that shot plus a hold of the same source, freezeAt set) of at most 5 s in all (one voiced line)');
  if (closes.length !== 1) E('edit', `a CA edit needs exactly one ca_close shot (the ca-close preset), found ${closes.length}`);
  else if (closes[0].index !== shots.length - 1) E(closes[0].id, 'ca_close must be the last shot');
  rawShots.forEach((r, i) => {
    const id = shots[i]?.id || `shot#${i}`;
    if (r.preset && !/^ca-/.test(r.preset)) E(id, `preset "${r.preset}" is not a Cyber Aware preset (SAFETYNET presets are not allowed in a CA edit)`);
    if (r.preset === 'ca-open' && shots[i].type !== 'ca_open') E(id, 'ca-open preset must stay type ca_open');
    if (r.preset === 'ca-close' && shots[i].type !== 'ca_close') E(id, 'ca-close preset must stay type ca_close');
  });
  shots.forEach((s) => {
    const id = s.id;
    if (s.type === 'title' || s.type === 'cta') E(id, `${s.type} is a SAFETYNET shot type: not allowed in a CA edit`);
    if (s.type === 'card' && (s.kind === 'logo' || s.kind === 'logo_end')) E(id, 'SAFETYNET logo card: not allowed in a CA edit (use ca_close)');
    const raw = s.join?.type || 'cut';
    if (CA_BANNED_JOINS.includes(raw)) E(id, `join '${raw}' is not allowed in a CA edit (no glitch, no blur streak): use seam, flip, dissolve or cut`);
    if (s.hit) E(id, 'hit (glitch FX) is not allowed in a CA edit');
    if (s.type === 'gameplay' && s.joinType === 'seam' && !isCardLike(shots[s.index - 1] || {}) && !isCardLike(s)) E(id, 'seam between two gameplay shots: only flip or cut');
  });
  if (edit.effects?.cardJoin === 'glitch') E('edit', 'effects.cardJoin "glitch" is not allowed in a CA edit');
  const flips = shots.filter((s) => s.joinType === 'flip');
  if (flips.length > 1) E(flips[1].id, `at most one flip join per trailer, found ${flips.length} (${flips.map((f) => f.id).join(', ')})`);
  for (const f of flips) { const sd = (x) => (typeof x?.seat === 'string' ? x.seat : x?.seat?.seat); if (sd(shots[f.index - 1]) !== 'attack' || sd(f) !== 'defend') W(f.id, 'flip should go from an attack seat to a defend seat'); }
  // Chapter cards: at most one attack and one defend chapter, attack first (the red page says what the attack half covers, the blue page opens the defend half)
  const chapters = shots.filter((s) => s.type === 'card' && s.chapter != null);
  // a lesson card ("lesson": true, defend colour, after the pick) is the principle card and does not count as the defend-half opener
  const atkCh = chapters.filter((s) => s.chapter === 'attack'), defCh = chapters.filter((s) => s.chapter === 'defend' && s.lesson !== true);
  if (atkCh.length > 1) E(atkCh[1].id, `at most one attack chapter card, found ${atkCh.length}`);
  if (defCh.length > 1) E(defCh[1].id, `at most one defend chapter card, found ${defCh.length}`);
  if (atkCh[0] && defCh[0] && atkCh[0].index > defCh[0].index) E(defCh[0].id, 'the attack chapter card must come before the defend chapter card');
  if (defCh[0] && !atkCh[0] && edit.kind !== 'product') W(defCh[0].id, 'defend chapter card without an attack chapter card (every CA episode trailer has both)');
  if (atkCh[0] && !defCh[0]) W(atkCh[0].id, 'attack chapter card without a defend chapter card (every CA episode trailer has both)');
  if (atkCh[0] && defCh[0]) {
    const fl = shots.find((s) => s.joinType === 'flip');
    if (fl && defCh[0].index < fl.index) W(defCh[0].id, 'defend chapter card comes before the flip');
    if (fl && atkCh[0].index > fl.index) W(atkCh[0].id, 'attack chapter card comes after the flip');
  }
  // UK English and banned vocabulary on every designed text field (cards, ca blocks, seat chips)
  const bannedWords = /\b(delve[sd]?|intricate|tapestry|pivotal|underscore[sd]?|landscape|foster(?:s|ed|ing)?|enhance[sd]?|crucial|robust|profound)\b/i;
  const us = /\b(color|organization|recogniz\w*|behavior|center|favorite|analyz\w*)\b/i;
  shots.forEach((s) => {
    const texts = [...(s.text || []).map((l) => (typeof l === 'string' ? l : l.text)), ...(s.body || []), s.tool, s.tab, s.seat?.chip, ...(s.ca ? [s.ca.title, s.ca.company, s.ca.name, s.ca.tagline] : [])].filter((t) => typeof t === 'string');
    for (const t of texts) { if (bannedWords.test(t)) E(s.id, `banned word in card text: "${t}"`); if (us.test(t)) W(s.id, `US spelling in card text (UK English): "${t}"`); }
  });
}
// Voice-over lane: edit.vo = [{ id, start, end, text, file?, onCard?, gain_db? }] in global seconds; every cue is burned as a caption and, with a file, mixed in.
if (edit.vo_skin != null && edit.vo_skin !== 'safetynet') E('vo_skin', `vo_skin must be "safetynet" (or absent), got ${JSON.stringify(edit.vo_skin)}`);
if (edit.vo_captions != null) {
  const vc = edit.vo_captions;
  if (typeof vc !== 'object' || Array.isArray(vc) || Object.entries(vc).some(([k, v]) => !['16:9', '9:16', '1:1'].includes(k) || typeof v !== 'boolean')) E('vo_captions', 'vo_captions must be {"16:9"|"9:16"|"1:1": boolean}');
}
if (edit.caption_top != null) {
  const v = edit.caption_top?.['9:16'];
  if (typeof v !== 'number' || v < 0.4 || v > 0.78) E('caption_top', 'caption_top must be {"9:16": fraction between 0.4 and 0.78}');
}
if (edit.vo != null) {
  if (!Array.isArray(edit.vo)) E('vo', 'vo must be an array of cues');
  else {
    const vids = new Set(); const okCues = []; const num = (v) => typeof v === 'number' && Number.isFinite(v);
    edit.vo.forEach((c, i) => {
      const id = `vo ${c?.id ?? `#${i}`}`;
      if (!c?.id) E(id, 'missing id'); else if (vids.has(c.id)) E(id, 'duplicate id'); vids.add(c?.id);
      if (!num(c?.start) || !num(c?.end)) { E(id, 'start and end must be numbers (global seconds)'); return; }
      if (typeof c.text !== 'string' || !c.text.trim()) { E(id, 'text missing'); return; }
      if (c.start < 0 || c.end > total + 1e-6) E(id, `cue ${c.start}-${c.end} s is outside the trailer (0-${total.toFixed(2)} s)`);
      if (!(c.start < c.end)) { E(id, 'start must be < end'); return; }
      if (c.onCard != null && c.onCard !== 'hide') E(id, `onCard must be "hide" (or left out), got ${JSON.stringify(c.onCard)}`);
      if (c.gain_db != null && !num(c.gain_db)) E(id, 'gain_db must be a number');
      if (c.caption_top != null) {
        const ct = c.caption_top, ok = ct && typeof ct === 'object' && !Array.isArray(ct) && Object.keys(ct).length > 0
          && Object.entries(ct).every(([a, v]) => ['16:9', '9:16', '1:1'].includes(a) && num(v) && v >= 0.4 && v <= 0.78);
        if (!ok) E(id, 'caption_top must be {aspect: fraction between 0.4 and 0.78}, aspects 16:9, 9:16 or 1:1');
        else if (edit.vo_skin !== 'safetynet') W(id, 'caption_top only moves the SAFETYNET announcer plate (vo_skin "safetynet"); ignored here');
      }
      if (c.text.length > 90) W(id, `text is ${c.text.length} characters (over 90): too long for a plate on 9:16`);
      const words = c.text.trim().split(/\s+/).length, wps = words / (c.end - c.start);
      if (wps > 3.0) W(id, `${words} words in ${(c.end - c.start).toFixed(2)} s is ${wps.toFixed(1)} words/s (over 3.0): too fast to say`);
      // house rule M5: every narrator caption line is at most 28 characters in every aspect (CaVo draws cue.caption, else cue.text, pre-line only when caption is set)
      if (ca && c.caption !== false && edit.vo_skin !== 'safetynet') {
        if (c.caption != null && typeof c.caption !== 'string') E(id, 'caption must be a string or false');
        else String(c.caption ?? c.text).split('\n').forEach((l, li) => { const n = [...l].length; if (n > 28) E(id, `caption line ${li + 1} "${l}" is ${n} characters; the limit is 28 (house rule M5: break it with "\\n" in "caption")`); });
      }
      let fileOk = false;
      if (c.file != null) {
        const f = typeof c.file === 'string' ? (path.isAbsolute(c.file) ? c.file : path.join(takesDir || '', c.file)) : null;
        if (!f || !fs.existsSync(f)) (final ? E : W)(id, `file not found (${c.file}): not voiced yet (caption only)`);
        else {
          fileOk = true;
          const d = Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim());
          if (d > 0 && d > c.end - c.start + 0.3) W(id, `audio runs ${d.toFixed(2)} s but the cue is ${(c.end - c.start).toFixed(2)} s: the caption goes before the voice stops`);
        }
      } else W(id, 'not voiced yet (caption only)');
      okCues.push(c);
    });
    // one narrator voice at a time (cues with a file) and one plate at a time (cues whose caption shows); a voiced cue with
    // caption:false may run under a caption-only cue (no file) that carries its words on a shorter plate
    const overlapCheck = (cues, what) => {
      const sorted = [...cues].sort((a, b) => a.start - b.start);
      for (let i = 1; i < sorted.length; i++) if (sorted[i].start < sorted[i - 1].end - 1e-6) E(`vo ${sorted[i].id}`, `overlaps vo ${sorted[i - 1].id} (${sorted[i - 1].start}-${sorted[i - 1].end} s): ${what}`);
    };
    overlapCheck(okCues.filter((c) => c.file), 'one narrator, one voice at a time');
    overlapCheck(okCues.filter((c) => c.caption !== false), 'one narrator, one plate at a time');
    // M13: a visible caption over a close's stage 1 covers the "Also inside:" chips at 1:1 (use ca.only + onCard "hide")
    if (ca) for (const s of tl.shots) {
      if (s.type !== 'ca_close' || !s.ca?.stages || !Array.isArray(s.ca.alsoInside) || !s.ca.alsoInside.length || s.ca.vo_caption === false) continue;
      const cf = closeFrames(s.ca.timing, s.frames, fps), st = closeStages(s.ca.stages, fps);
      const w0 = s.startSec + cf.tag / fps, w1 = s.startSec + st.split / fps;
      for (const c of okCues) if (c.caption !== false && c.onCard !== 'hide' && Math.min(c.end, w1) - Math.max(c.start, w0) > 1e-6) E(`vo ${c.id}`, `caption overlaps ${s.id}'s stage 1 (${w0.toFixed(2)}-${w1.toFixed(2)} s) while the close has alsoInside chips: the caption covers them at 1:1 (rule M13: use ca.only and onCard "hide" on this cue)`);
    }
    // narrator talking over a character: any dialogue line overlapped by more than 0.3 s
    for (const c of okCues) for (const s of tl.shots) {
      if (!s.dialogue || s.type !== 'gameplay') continue;
      for (const l of s.lines || []) {
        const t0 = s.startSec + Math.max(-(s.audio?.pre ?? 0), l.start), t1 = s.startSec + Math.min(s.duration + (s.audio?.post ?? 0), l.end);
        const ov = Math.min(c.end, t1) - Math.max(c.start, t0);
        if (ov > 0.3) W(`vo ${c.id}`, `overlaps ${s.id}'s dialogue line by ${ov.toFixed(2)} s (narrator talking over a character)`);
      }
    }
  }
}
if (tl.shots.length && !isCardLike(tl.shots[0]) && !ca && !cc) W('edit', 'first shot is not a card or title');
if (placeholders.length) { console.log(`PLACEHOLDERS (${placeholders.length}):`); for (const p of placeholders) console.log('  -', p); }
for (const w of warns) console.log('WARN ', w);
for (const e of errors) console.log('ERROR', e);
console.log(`lint ${path.basename(file)}: ${tl.shots.length} shots, ${total.toFixed(2)} s, ${errors.length} error(s), ${warns.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
