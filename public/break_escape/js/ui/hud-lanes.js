/**
 * HUD lanes (UI decisions H1 and B2, option A of each, 2026-11-14).
 *
 * Every HUD message type has a lane of its own, so toasts, barks, the caption, the objectives
 * and the tray never land on each other:
 *
 *   1. top bar      objectives (a one-line pill on phones) at the left, menu buttons at the right
 *   2. notify lane  system toasts first, then phone texts under them (a phone contact's message)
 *   3.              (the world view)
 *   4. message lane speech from someone in the building who is out of view, above the caption
 *   5. bottom dock  avatar and hearts, the tray, Block and Punch
 *
 * The top bar and the dock are measured; the two lanes between them split the free height,
 * and each lane's members are placed one after another inside it, each limited to what is left.
 * So two lanes never meet, and two members of one lane never meet.
 *
 * The incoming-call banner (#phone-ring-layer) is a fixed top-centre strip, above minigames. While
 * a minigame is open it must never cover a control the player needs (a key, a button, an input, the
 * PIN entry display, a title or the close X): ringLayerSpot tries the bottom of the screen, the
 * spot below the minigame's frame, the right-hand end of the notify lane, and only when none is
 * clear the top centre (a covered title costs less than a covered key). It also keeps off the
 * toasts showing in the notify lane (UI backlog item 5d, review R1 M1 and m2).
 *
 * Pure parts (computeLanes, stackMembers, ringLayerSpot, timerSpot, barkSource, arrowDirection, isCompactViewport) are
 * unit tested; startHudLanes() measures and applies them in the browser.
 */

export const LANE_GAP = 8;          // px between a lane and its neighbours, and between members
export const SIDE_GUTTER = 16;      // px either side of a lane on a phone
export const DESKTOP_RIGHT = 20;    // px from the right edge to the notify lane on a wide screen
// The narrowest a toast lane gets on a wide screen (times the HUD zoom). A wide panel such as the
// terminal-themed phone (880 px of a 1280 px screen) leaves 164 px beside it, which is one letter
// per line (m02 live check, 5 Dec). Below this the lane keeps its width and runs under the phone's
// edge instead (never under the objectives panel). toastSpot is given the phone's message boxes as
// text to keep clear of, and moves the toast off them when it can; with no clear place it covers
// the least text.
export const NOTIFY_MIN_WIDTH = 320;
// The free height between the top bar and the dock: the two lanes together may use at most this
// share of it, so the rest always stays world view. Space no message needs is split in the
// ratio of the shares below; when the messages need more than the budget, it is split by need.
// Phones held sideways (500 px tall or less) have so little height that the lanes may use
// nearly all of it for the few seconds a message shows.
export const LANE_BUDGET = { compact: 0.75, short: 0.95, wide: 0.8 };

/** The budget share for a measurement. */
export function laneBudgetShare({ compact, vh }) {
  if (compact && vh <= COMPACT_MAX_HEIGHT) return LANE_BUDGET.short;
  return compact ? LANE_BUDGET.compact : LANE_BUDGET.wide;
}

/**
 * Which lane members step aside (are hidden until there is room) when the messages need more
 * than the budget, in this order: the caption first (it comes back on the next hover or tap),
 * then the phone texts one at a time, oldest first (they are kept in the phone thread, with the
 * unread badge, and their countdown waits while they are hidden). Speech is voiced and toasts
 * explain a refusal, so they never step aside; they share what is left.
 * @param {{caption:number, speech:number, toasts:number, phone:number|number[], phoneExtra?:number}} h
 *   heights (0 = none); phone is one height or each text's height, oldest first; phoneExtra is
 *   the "Clear all" button, counted while two or more texts show (it hides with fewer)
 * @returns {{caption:boolean, phone:boolean, phoneHidden:number}} phone is true when every text
 *   stepped aside; phoneHidden is how many did (the oldest ones)
 */
export function laneYields(h, budget, gap = LANE_GAP) {
  const texts = (Array.isArray(h.phone) ? h.phone : [h.phone]).map(x => Math.max(0, x || 0)).filter(x => x > 0);
  const extra = Math.max(0, h.phoneExtra || 0);
  const sum = (list) => list.filter(x => x > 0).reduce((a, x) => a + x + gap, 0);
  const need = (cap, hidden) => {
    const shown = texts.slice(hidden);
    return sum([cap, h.speech, h.toasts]) + sum(shown) + (shown.length >= 2 && extra ? extra + gap : 0);
  };
  const out = { caption: false, phone: false, phoneHidden: 0 };
  if (need(h.caption, 0) <= budget) return out;
  if (h.caption > 0 && (h.speech > 0 || h.toasts > 0 || texts.length > 0)) out.caption = true;
  const cap = out.caption ? 0 : h.caption;
  if (need(cap, 0) <= budget) return out;
  // Texts make way for speech or a toast; among themselves the newest always shows
  const keep = (h.speech > 0 || h.toasts > 0) ? 0 : 1;
  let n = 0;
  while (n < texts.length - keep && need(cap, n) > budget) n++;
  out.phoneHidden = n;
  out.phone = n > 0 && n === texts.length;
  return out;
}

/**
 * Which phone texts step aside, one flag each (true = hidden, countdown paused), when they and the rest
 * of the lanes need more than the budget. Texts not seen yet go first, newest first, so waiting texts
 * come back oldest first; then, only when `seenMayHide`, texts already seen, oldest first. A seen text
 * is the one being read: an ordinary toast waits for it instead (applyLanesPass). At least `keep` texts
 * stay. Pure.
 * @param {{h:number[], seen?:boolean[], fixed?:number, extra?:number, seenMayHide?:boolean, keep?:number}} a
 *   h: each text's height, oldest first (0 = not laid out, never counted); fixed: the other members'
 *   need with their gaps (caption, speech, toasts); extra: the "Clear all" button, counted while two or
 *   more texts show
 * @returns {boolean[]}
 */
export function textsToHide({ h = [], seen = [], fixed = 0, extra = 0, seenMayHide = true, keep = 1 } = {}, budget, gap = LANE_GAP) {
  const hide = h.map(() => false);
  const shown = () => h.filter((x, i) => x > 0 && !hide[i]);
  const need = () => {
    const s = shown();
    return fixed + s.reduce((a, x) => a + x + gap, 0) + (s.length >= 2 && extra > 0 ? extra + gap : 0);
  };
  const order = [];
  for (let i = h.length - 1; i >= 0; i--) if (h[i] > 0 && !seen[i]) order.push(i);
  if (seenMayHide) for (let i = 0; i < h.length; i++) if (h[i] > 0 && seen[i]) order.push(i);
  for (const i of order) {
    if (need() <= budget || shown().length <= keep) break;
    hide[i] = true;
  }
  return hide;
}
export const NOTIFY_SHARE = { compact: 0.4, wide: 0.5 };
export const MESSAGE_SHARE = { compact: 0.3, wide: 0.3 };

/**
 * The one rule for the phone layout (body.hud-compact). Every JS copy imports these; the CSS media
 * queries (max-width: 899.98px, max-height: 500px) are pinned to them by test/js/compact-hud-rule.test.mjs.
 * New compact CSS keys on body.hud-compact, which measureHud sets from isCompactViewport. A new @media copy
 * goes in COMPACT_QUERIES in that test (only objectives.css, ui-themes.css and hud.css are scanned).
 * Keep this file import-free: several test harnesses load it through a data: URL, which cannot resolve imports.
 */
export const COMPACT_MAX_WIDTH_EXCL = 900;   // compact when narrower than this
export const COMPACT_MAX_HEIGHT = 500;       // or this tall or less

/** Phones and small windows: narrower than 900 px, or 500 px tall or less (phones sideways). */
export function isCompactViewport(vw, vh) {
  return vw < COMPACT_MAX_WIDTH_EXCL || vh <= COMPACT_MAX_HEIGHT;
}

/**
 * Where a bark goes when it is not a speech bubble (B2 option A):
 *   'phone'  a text from a phone contact: phone notification in the notify lane, tap opens the thread
 *   'speech' a person in the building, out of view: a line in the message lane, not clickable
 * payload.channel ('phone' or 'speech') wins when a caller knows; a timed message with a phone id
 * is a text whoever sends it. A caller's own click handler keeps the bark clickable (phone).
 * Phone contacts are registered when the game starts, so any other sender (a person, or an NPC
 * whose room has not loaded and so is not registered yet) is speech (review R1 M4).
 */
export function barkSource({ npcType = null, channel = null, hasClickHandler = false } = {}) {
  if (channel === 'phone' || channel === 'speech') return channel;
  if (npcType === 'phone') return 'phone';
  if (hasClickHandler) return 'phone';
  return 'speech';
}

// Dialogs and modals the bark lanes sit under (css/npc-barks.css) and hold new barks for
// (npc-barks.js _shouldDefer), review R1 M1. Minigames and conversations have their own hold.
// The tutorial's step panel holds them too while it shows (review R2 M3): it covers the notify lane.
// The rite screen (ui/rite-screen.js) too: a member's line at a body search drew over its GO BELOW (lodge, 1280x720).
export const DIALOG_SELECTORS = ['.tutorial-prompt-overlay', '.tutorial-overlay .tutorial-panel', '.game-confirm-overlay', '#game-menu-overlay.visible',
  '#player-preferences-modal', '.ending-check-overlay', '.success-screen-overlay', '.rite-overlay'];

/** True while one of DIALOG_SELECTORS shows, or the tutorial prompt is due (shows, or is in its settle delay or clear-debounce; not while held behind an opening screen). */
export function dialogLayerOpen(doc = (typeof document !== 'undefined' ? document : null),
  win = (typeof window !== 'undefined' ? window : null)) {
  try { const t = win?.getTutorialManager?.(); if (t && (t.isPromptDue ? t.isPromptDue() : t.isPromptOpen?.())) return true; } catch (e) { /* no tutorial */ }
  if (!doc?.querySelectorAll) return false;
  for (const el of doc.querySelectorAll(DIALOG_SELECTORS.join(', '))) {
    if (el.style && el.style.display === 'none') continue;
    const cs = gcs(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    return true;
  }
  return false;
}

// Boxes that stand at the top centre only some of the time: the speech stack starts under them
const TOP_CENTRE = ['.tutorial-overlay.tutorial-compact .tutorial-panel', '#cthulhu-callout'];
export const SPEECH_TOP = 14;          // px from the top of a wide screen to the speech stack (the objectives' top)
export const SPEECH_TOP_MIN_WIDTH = 240; // narrower than this between the top bar's ends, the stack stays above the dock
export const SPEECH_TOP_CARDS = 2;     // the most speech lines shown at the top; the next ones wait

/**
 * Wide screens: where passing speech goes, at the top centre between the objectives panel and the
 * menu buttons, out of the middle of the room. Centred on the screen where that fits, else shifted
 * and narrowed into the gap. `blocks` are boxes that may stand in that gap (countdown, doom strip,
 * boss bar, ringing call): the stack starts below any it would cover. The values are screen px.
 * @returns {{top:number,left:number,width:number}|null} null when the gap is too narrow
 */
export function speechTopSpot({ vw, z = 1, leftEdge = 0, rightEdge = vw, preferred = 720, blocks = [], gap = LANE_GAP } = {}) {
  const lo = Math.max(SIDE_GUTTER, leftEdge + gap);
  const hi = Math.min(vw - SIDE_GUTTER, rightEdge - gap);
  if (hi - lo < SPEECH_TOP_MIN_WIDTH * z) return null;
  const width = Math.min(preferred, hi - lo);
  const left = Math.min(Math.max((vw - width) / 2, lo), hi - width);
  let top = SPEECH_TOP * z;
  for (const b of blocks.filter(Boolean).sort((a, c) => a.top - c.top)) {
    if (b.left < left + width && b.right > left && b.bottom + gap > top) top = b.bottom + gap;
  }
  return { top: Math.round(top), left: Math.round(left), width: Math.floor(width) };
}

/**
 * The lane rectangles in screen pixels.
 * @param {object} m
 *   vw, vh          window size
 *   compact         phone layout (isCompactViewport)
 *   topBarBottom    lowest bottom edge of the top bar's pieces (objectives, menu buttons)
 *   dockTop         highest top edge of the dock's pieces (tray, avatar, Block/Punch)
 *   leftPanelRight  right edge of a wide screen's objectives panel (the notify lane always keeps clear)
 *   phoneRight      right edge of the open phone on a wide screen (0 = none); the lane keeps clear of it
 *                   too, except that notifyMinWidth may take space the phone leaves
 *   rightRailLeft   left edge of the doom bar's vertical rail (doom design 1.1, n2); default vw, so a
 *                   page without the rail gets today's lanes. A wide screen's notify lane ends
 *                   LANE_GAP left of it and the message lane keeps clear of it, centred.
 *   notifyWidth     wide screens: the notify lane's preferred width (600 at zoom 1)
 *   notifyMinWidth  wide screens: the narrowest the lane gets (NOTIFY_MIN_WIDTH at zoom 1), even when a wide panel leaves less
 *   messageWidth    the message lane's preferred width (720 at zoom 1)
 *   notifyFloor     height the notify lane must have whole (a finished-task line, review R2 M4):
 *                   it may take the world view's reserve, and the message lane keeps what is left
 *   fightColumn     compact only: a fight on a short sideways phone (fightColumnWidth), both lanes
 *                   become a column this wide at the left gutter; 0 (default) is no fight
 * @returns {{ notify: {top,left,width,maxHeight}, message: {bottom,left,width,maxHeight}, world: {top,bottom} }}
 */
export function computeLanes({ vw, vh, compact, topBarBottom = 0, dockTop = null, leftPanelRight = 0, phoneRight = 0,
  notifyWidth = 600, notifyMinWidth = NOTIFY_MIN_WIDTH, messageWidth = 720, notifyTopMin = 0, notifyContent = 0, messageContent = 0, notifyFloor = 0,
  rightRailLeft = vw, fightColumn = 0 } = {}) {
  // A missing or non-finite value is "no rail" (without this, min(vw - 20, undefined - 8) is NaN)
  const railLeft = Number.isFinite(rightRailLeft) ? rightRailLeft : vw;
  const dock = Number.isFinite(dockTop) ? Math.min(dockTop, vh) : vh;
  const notifyTop = Math.round(Math.max(topBarBottom, notifyTopMin) + LANE_GAP);
  const messageBottomY = Math.round(dock - LANE_GAP);            // the lane's lower edge, as a y
  const free = Math.max(0, messageBottomY - notifyTop);
  const share = compact ? 'compact' : 'wide';
  const budget = Math.floor(free * laneBudgetShare({ compact, vh }));
  const needN = Math.max(0, notifyContent || 0);
  const needM = Math.max(0, messageContent || 0);
  let notifyMax;
  let messageMax;
  if (needN + needM <= budget) {
    const spare = budget - needN - needM;
    const k = NOTIFY_SHARE[share] / (NOTIFY_SHARE[share] + MESSAGE_SHARE[share]);
    notifyMax = Math.floor(needN + spare * k);
    messageMax = budget - notifyMax;
  } else {
    notifyMax = Math.floor(budget * needN / (needN + needM));
    messageMax = budget - notifyMax;
  }
  // A finished task or aim is never cut: it may use the reserve, and the message lane keeps
  // what is left of the free height (the lanes still never meet)
  const floor = Math.ceil(Math.max(0, notifyFloor || 0));
  if (floor > notifyMax) {
    notifyMax = Math.min(floor, free);
    messageMax = Math.max(0, Math.min(Math.max(messageMax, needM), free - notifyMax - LANE_GAP));
  }

  let nLeft;
  let nWidth;
  if (compact) {
    nLeft = SIDE_GUTTER;
    nWidth = vw - 2 * SIDE_GUTTER;
  } else {
    const objLeft = Math.max(SIDE_GUTTER, leftPanelRight + SIDE_GUTTER);
    const clearLeft = Math.max(objLeft, phoneRight + SIDE_GUTTER);
    const nRight = Math.min(vw - DESKTOP_RIGHT, railLeft - LANE_GAP);
    nWidth = Math.max(0, Math.min(notifyWidth, nRight - clearLeft));
    // The floor may take space the phone leaves, never the objectives panel's
    if (nWidth < notifyMinWidth) nWidth = Math.max(nWidth, Math.min(notifyWidth, notifyMinWidth, nRight - objLeft));
    nLeft = nRight - nWidth;
  }
  const side = compact ? SIDE_GUTTER : Math.max(SIDE_GUTTER, vw - railLeft + LANE_GAP);
  let mWidth = Math.min(messageWidth, vw - 2 * side);
  let mLeft = Math.round((vw - mWidth) / 2);
  // A fight on a short sideways phone: both lanes are the left column, the middle stays the fighters'
  const col = compact && Number.isFinite(fightColumn) && fightColumn > 0 ? Math.min(fightColumn, vw - 2 * SIDE_GUTTER) : 0;
  if (col) {
    nLeft = mLeft = SIDE_GUTTER;
    nWidth = mWidth = col;
  }
  return {
    notify: { top: notifyTop, left: Math.round(nLeft), width: Math.round(nWidth), maxHeight: notifyMax },
    message: { bottom: Math.round(vh - messageBottomY), left: mLeft, width: Math.round(mWidth), maxHeight: messageMax },
    world: { top: notifyTop + notifyMax, bottom: messageBottomY - messageMax }
  };
}

// A fight on a phone held sideways (body.hud-fight, set by ui/hud.js while window.playerInCombat()
// and not knocked out): speech, captions, toasts and texts go in a column at the left so the
// middle, where the camera keeps both fighters, stays clear. The fighters are assumed within
// FIGHT_BOX_* of the screen's middle (two sprites a punch apart at zoom 1).
export const FIGHT_CLASS = 'hud-fight';
// A short sideways phone with the tide bar up (a horizontal #doom-bar) and its card shut: the toasts slim to
// the boss lane's one-line form (css/notifications.css), so a handler's line under the bar ends clear of the
// player. Not in a fight, under the boss bar or a panel, nor over the open card (that one is MI2's).
export const TIDE_SHORT_CLASS = 'hud-tide-short';
const TIDE_BAR_ON = '#doom-bar.doom-bar--on:not(.doom-bar--rail)';
export const FIGHT_COLUMN_MIN = 200;   // times the HUD zoom
export const FIGHT_COLUMN_MAX = 340;   // the walk-near caption column's cap (css/hud.css)
export const FIGHT_COLUMN_CLEAR = 128; // px kept from the middle: the fighter box's half width plus a gap
export const FIGHT_BOX_HALF_W = 104;
export const FIGHT_BOX_UP = 80;
export const FIGHT_BOX_DOWN = 64;

// The fight column's line limits (P134, P135): the most lines a phone text or a speech line may show so the
// card stays within the lane budget (a phone text taller than it never shows, P133). css/npc-barks.css reads
// them as --fight-text-lines and --fight-speech-lines, with its fixed numbers as the fallback.
export const FIGHT_LINES_MIN = 1;
export const FIGHT_LINES_MAX = 10;
// A phone text stops sooner, so that on the taller sideways phones an arriving toast still fits beside it
export const FIGHT_TEXT_LINES_MAX = 5;
export const FIGHT_TEXT_LINES_VAR = '--fight-text-lines';
export const FIGHT_SPEECH_LINES_VAR = '--fight-speech-lines';

/**
 * The most whole lines of height lineH that fit with the card's frame and buttons (chrome) in budget, all in
 * screen px, rounded down with 1 px to spare (the rects are fractional); between FIGHT_LINES_MIN and _MAX.
 * Null when the inputs are not usable (the stylesheet's fallback then applies). Pure.
 */
export function fightLineLimit({ budget, chrome, lineH }) {
  if (![budget, chrome, lineH].every(Number.isFinite) || lineH <= 0 || chrome < 0 || budget <= 0) return null;
  let n = Math.floor((budget - 1 - chrome) / lineH);
  while (n > FIGHT_LINES_MIN && chrome + Math.ceil(n * lineH) > budget - 1) n--;
  return Math.max(FIGHT_LINES_MIN, Math.min(FIGHT_LINES_MAX, n));
}

/** The fight column's width in screen px: vw / 2 less FIGHT_COLUMN_CLEAR, kept between the two caps. Pure. */
export function fightColumnWidth(vw, z = 1) {
  const zz = Number.isFinite(z) && z > 0 ? z : 1;
  return Math.floor(Math.min(FIGHT_COLUMN_MAX * zz, Math.max(FIGHT_COLUMN_MIN * zz, vw / 2 - FIGHT_COLUMN_CLEAR)));
}

/**
 * Where the fighters stand, kept clear of a toast block moved in a fight: the box round the middle,
 * trimmed so it starts past the left column and ends before the mirrored right one (at 568 px the
 * column reaches the box's outer margin; the bodies, the middle 128 px, stay clear). Pure.
 */
export function fightBox({ vw, vh, column, margin = TOAST_SPOT_MARGIN, gutter = SIDE_GUTTER }) {
  return {
    left: Math.max(vw / 2 - FIGHT_BOX_HALF_W, gutter + column + margin),
    right: Math.min(vw / 2 + FIGHT_BOX_HALF_W, vw - gutter - column - margin),
    top: vh / 2 - FIGHT_BOX_UP,
    bottom: vh / 2 + FIGHT_BOX_DOWN
  };
}

// The narrowest the notify lane gets beside an open doom card before it goes under the card instead
export const CARD_BESIDE_MIN = 240;

/**
 * Keep the notify lane off the open doom card (the panel opened from the tide bar): it ends left of
 * the card, or starts right of it, while at least `min` px are left there; else it starts under the
 * card (a phone held upright). `card` is null when closed, and the lane is returned as it was. Pure.
 */
export function laneClearOfCard(lane, card, { min = CARD_BESIDE_MIN, gap = LANE_GAP } = {}) {
  if (!card) return lane;
  const right = lane.left + lane.width;
  if (card.right + gap <= lane.left || card.left - gap >= right) return lane;
  if (card.bottom + gap <= lane.top || card.top >= lane.top + lane.maxHeight) return lane;
  const before = Math.floor(card.left - gap - lane.left);
  if (before >= min) return { ...lane, width: before };
  const left = Math.ceil(card.right + gap);
  if (right - left >= min) return { ...lane, left, width: right - left };
  const top = Math.ceil(card.bottom + gap);
  return { ...lane, top, maxHeight: Math.max(0, lane.top + lane.maxHeight - top) };
}

/**
 * Members of one lane, in order from the lane's anchored edge: each starts after the ones before
 * it (plus a gap, if they show) and may use only the height left. Heights are screen px; an empty
 * member (height 0) takes no gap.
 * @returns {Array<{offset:number, maxHeight:number}>}
 */
export function stackMembers(heights, laneMax, gap = LANE_GAP) {
  let used = 0;
  return heights.map((h) => {
    const offset = used;
    const maxHeight = Math.max(0, laneMax - used);
    const shown = Math.min(Math.max(0, h || 0), maxHeight);
    if (shown > 0) used += shown + gap;
    return { offset, maxHeight };
  });
}

/**
 * Where the incoming-call banner goes while a minigame is open (UI backlog 5d, review R1 M1).
 * `titles` and `controls` are the boxes of the minigame's headings and of everything the player
 * can press or must read (buttons, inputs, the PIN display). `reading` is the line a person-chat
 * conversation is showing, a blocker like the controls. Toasts are not obstacles: the banner
 * is placed first and the toasts keep clear of it (toastSpot), so the two never chase each other.
 * Spots, tried in order, the first that touches none of them wins:
 *   1. bottom   the bottom centre (where the tutorial step panel's banner sits, phone-ring.css)
 *   2. bottom   then the bottom right
 *   3. below    just under the minigame's frame (`frame`), kept inside the viewport
 *   4. lane     the right-hand end of the notify lane
 *   5. default  the top centre, then the top left (a sideways phone's Mission Brief: its X is under the top centre)
 * `reading` (the person-chat dialogue line, measureMinigame) blocks like titles and controls.
 * With none clear, the top centre where it always sat: a covered title costs less than a covered key.
 * `avoid` (the person-chat speaker) is a preference: the spots above, then the top centre and the
 * top left, are first tried clear of it as well; with none, it is ignored.
 * With no minigame boxes at all it stays top centre. Boxes are grown by `margin` (default 4px).
 * @param {{vw:number, vh:number, size:{width:number,height:number},
 *          titles?:Array<{left,top,right,bottom}>, controls?:Array<{left,top,right,bottom}>,
 *          reading?:Array<{left,top,right,bottom}>, frame?:{left,top,right,bottom}|null,
 *          avoid?:Array<{left,top,right,bottom}>,
 *          lane?:{top:number,left:number,width:number}, top?:number, edge?:number, margin?:number}} a
 * @returns {{name:'default'|'bottom'|'below'|'lane'|'top-left', top:number, left:number}}
 */
export function ringLayerSpot({ vw, vh = 0, size, titles = [], controls = [], reading = [], avoid = [], frame = null, lane,
  top = 12, edge = SIDE_GUTTER, margin = 4 } = {}) {
  const w = Math.max(0, size?.width || 0);
  const h = Math.max(0, size?.height || 0);
  const centre = Math.round((vw - w) / 2);
  const blockers = [...titles, ...controls, ...reading];
  if (!blockers.length && !avoid.length) return { name: 'default', top, left: centre };
  const hits = (l, tp, list) => list.some(r => l < r.right + margin && r.left < l + w + margin && tp < r.bottom + margin && r.top < tp + h + margin);
  const fit = (y) => Math.round(vh > 0 ? Math.max(0, Math.min(y, vh - h - edge)) : y);
  const bottom = fit(vh - h - edge);
  const right = Math.round(Math.max(0, vw - w - edge));
  const spots = [['bottom', centre, bottom], ['bottom', right, bottom]];
  if (frame) spots.push(['below', centre, fit(frame.bottom + margin + 4)]);
  if (lane) {
    const laneLeft = Math.round(Math.max(lane.left, lane.left + lane.width - w));
    spots.push(['lane', laneLeft, lane.top]);
  }
  const first = (list, all) => {
    const s = all.find(([, l, tp]) => !hits(l, tp, list));
    return s ? { name: s[0], left: s[1], top: s[2] } : null;
  };
  return (avoid.length && first([...blockers, ...avoid], [...spots, ['default', centre, top], ['top-left', edge, top]]))
    || first(blockers, [...spots, ['default', centre, top], ['top-left', edge, top]])
    || { name: 'default', top, left: centre };
}

/**
 * Where the call banner or pill goes with no panel open: its CSS home, or, when the scenario
 * countdown or the boss bar is there, just under them, so the time (and a progress bar's label and
 * typed text) stays readable. `blocks` are the boxes to clear; null when home is already clear or
 * there is no room below.
 * @returns {{name:'under', top:number, left:number}|null}
 */
export function ringUnderTopBar({ vh = 0, size, home, blocks = [], margin = 4 } = {}) {
  const w = Math.max(0, size?.width || 0);
  const h = Math.max(0, size?.height || 0);
  const left = Math.round(home?.left ?? 0);
  let top = Math.round(home?.top ?? 0);
  let moved = false;
  // Top to bottom, so clearing one box is checked against the next
  for (const b of blocks.filter(Boolean).sort((x, y) => x.top - y.top)) {
    if (left < b.right + margin && b.left < left + w + margin && top < b.bottom + margin && b.top < top + h + margin) {
      top = Math.round(b.bottom + margin + 4);
      moved = true;
    }
  }
  if (!moved || (vh > 0 && top + h > vh)) return null;
  return { name: 'under', top, left };
}

// How far the countdown may rise over a console's frame above its title bar (timerSpot): the frame art
// there is about 14px thick. A two-line console bar is 74px high and the countdown 84px.
const HEADER_RISE = 12;
// Narrower boxes timerSpot tries when the countdown clears nothing at its CSS width (screen px at zoom 1;
// placeTimer scales them by the HUD zoom). 240 holds "72 h left" and a two-line label; below 200 the
// label would run to three or more lines.
export const TIMER_NARROW_WIDTHS = [320, 280, 240, 200];
export const TIMER_LINE_CLASS = 'scenario-timer--line';   // the one-line form for a title bar (css/hud.css)

/**
 * Where the scenario countdown (#scenario-timer-display) goes while a panel is open. Pure; screen px.
 * The timer stays above the chat container on purpose (the stakes stay visible), so it must not
 * sit on the panel's header, a button or the X. `home` is the box where the CSS puts it. Tried in
 * order, a place counting only when it fits the screen and clears every blocker:
 *   first, clear of the panel's whole `frame` as well as titles, texts and controls:
 *   default (home), beside the frame (right, then left, at home's top), below the frame, above
 *   the frame;
 *   then clear of titles, texts and controls only (the frame is covered where it has to be):
 *   default, the free room in a panel's own header, the top strip, the bottom strip, both centred.
 * `bars` are those headers, each with `used`, the boxes of what is drawn in it: a header runs the
 * full width of its panel, but its words and X rarely do. The timer goes as far right as is clear.
 * Controls that are rows of a scrolling list (`listRow`) are not blockers, as in toastSpot.
 * Nothing clear at the CSS width: with `sizeAt(maxWidth)` (the box measured under that cap, screen px, or
 * null when the clock itself would wrap), the same places but the CSS home are tried again for each
 * of `narrow`: the frame-clear places at every width, widest first, then the header places, then the
 * strips; the answer then carries `maxWidth`, `width` and `height`. Then, at the CSS width, the top
 * strip over a header's bare edge (clear of its words, buttons and X, as the header place is).
 * A timer that clears something at its CSS width is placed exactly as before.
 * Nothing clear: default, where the CSS puts it. With no blockers at all, or no viewport height
 * (nothing to test a place against), it never moves.
 * @param {{vw:number, vh:number, size:{width:number,height:number}, home:{left:number,top:number},
 *          frame?:object|null, titles?:Array, texts?:Array, controls?:Array,
 *          bars?:Array, edge?:number, margin?:number, sizeAt?:Function|null, narrow?:number[]}} a
 * @returns {{name:'default'|'right'|'left'|'below'|'above'|'header'|'top'|'bottom', top:number, left:number,
 *   maxWidth?:number, width?:number, height?:number}}
 */
export function timerSpot({ vw, vh = 0, size, home, frame = null, titles = [], texts = [], controls = [], bars = [],
  edge = TOAST_SPOT_EDGE, margin = 4, sizeAt = null, narrow = TIMER_NARROW_WIDTHS, xs = [], lineAt = null } = {}) {
  const w0 = Math.max(0, size?.width || 0);
  const h0 = Math.max(0, size?.height || 0);
  const dflt = { name: 'default', top: Math.round(home?.top ?? 0), left: Math.round(home?.left ?? 0) };
  const parts = [...titles, ...texts, ...controls.filter(c => !c.listRow)];
  if ((!frame && !parts.length) || !(vh > 0)) return dflt;
  const near = parts;
  const whole = frame ? [frame, ...near] : near;
  const gap = margin + 4;
  // The rungs for a box w x h, by group: 'clear' (clear of the whole frame), 'bar' (in a header's free
  // room), 'strip' (the top or bottom strip), 'barEdge' (the top strip, clear of a header's words and X
  // but over its bare edge). `withHome` is false on the narrower tries: the CSS home is for the CSS width.
  const rungs = (w, h, withHome) => {
    const fits = (l, t) => l >= 0 && l + w <= vw && t >= 0 && (!vh || t + h <= vh);
    const hits = (l, t, list) => list.some(r => l < r.right + margin && r.left < l + w + margin && t < r.bottom + margin && r.top < t + h + margin);
    const centre = Math.round((vw - w) / 2);
    const tryList = (list, cands) => {
      for (const [name, l, t] of cands) {
        const left = Math.round(l);
        const tp = Math.round(t);
        if (fits(left, tp) && !hits(left, tp, list)) return { name, top: tp, left };
      }
      return null;
    };
    const first = withHome ? [['default', dflt.left, dflt.top]] : [];
    // Above and below keep the CSS box's centre: a narrower box moves right by half what it lost
    const midLeft = dflt.left + (w0 - w) / 2;
    if (frame) {
      first.push(['right', frame.right + gap, dflt.top], ['left', frame.left - gap - w, dflt.top],
        ['below', midLeft, frame.bottom + gap], ['above', midLeft, frame.top - gap - h]);
    }
    const inside = (r, bar) => bar.left <= r.left && bar.top <= r.top && bar.right >= r.right && bar.bottom >= r.bottom;
    // A header's own box is no blocker, only what is drawn in it
    const barList = () => [...titles.filter(t => !bars.some(bar => inside(t, bar))), ...bars.flatMap(bar => bar.used), ...texts, ...controls.filter(c => !c.listRow)];
    const inBar = () => {
      const list = barList();
      for (const bar of bars) {
        // The timer may rise over the frame art above the bar, but hangs at most `margin` over the
        // panel's body. A one-row bar is too low for it.
        if (h > bar.bottom - bar.top + HEADER_RISE + margin) continue;
        const top = Math.min(bar.top + (bar.bottom - bar.top - h) / 2, bar.bottom + margin - h);
        const lefts = [bar.right, ...bar.used.map(u => u.left)].map(x => x - gap - w).filter(l => l >= bar.left).sort((p, q) => q - p);
        const spot = tryList(list, lefts.map(l => ['header', l, top]));
        if (spot) return spot;
      }
      return null;
    };
    return {
      frameClear: () => tryList(whole, first),
      // The one-line form in a header's free room: level with its middle, else near its top (a tall header
      // with a description under the title)
      line: () => {
        const list = barList();
        for (const bar of bars) {
          if (h > bar.bottom - bar.top + HEADER_RISE + margin) continue;
          const lefts = [bar.right, ...bar.used.map(u => u.left)].map(x => x - gap - w).filter(l => l >= bar.left).sort((p, q) => q - p);
          for (const top of [Math.min(bar.top + (bar.bottom - bar.top - h) / 2, bar.bottom + margin - h), bar.top + margin]) {
            const spot = tryList(list, lefts.map(l => ['line', l, Math.max(0, top)]));
            if (spot) return spot;
          }
        }
        return null;
      },
      clear: () => tryList(whole, first) || (withHome ? tryList(near, [['default', dflt.left, dflt.top]]) : null),
      bar: inBar,
      // Beside the X at the top before the foot: a conversation's name and choices are at the left
      strip: () => tryList(near, [['top', centre, edge], ...xs.map(x => ['top', x.left - gap - w, edge]), ['bottom', centre, vh - h - edge]]),
      barEdge: () => (bars.length ? tryList(barList(), [['top', centre, edge]]) : null),
    };
  };
  const wide = rungs(w0, h0, true);
  // A panel with a title bar and no room round it: the box, or its one-line form, goes in the bar
  if (lineAt && bars.length) {
    const inHeader = wide.frameClear() || wide.bar();
    if (inHeader) return inHeader;
    // Room beside the window for a narrower box (a small window, not a full screen) still comes first
    for (const mw of typeof sizeAt === 'function' ? narrow.filter(mw => mw < w0) : []) {
      const sz = sizeAt(mw);
      const spot = sz && sz.width > 0 && sz.height > 0 ? rungs(sz.width, sz.height, false).clear() : null;
      if (spot) return { ...spot, maxWidth: mw, width: sz.width, height: sz.height };
    }
    // As one line first, then narrower, where the label and clock wrap
    for (const mw of [null, ...narrow]) {
      const sz = lineAt(mw);
      const spot = sz && sz.width > 0 && sz.height > 0 ? rungs(sz.width, sz.height, false).line() : null;
      if (spot) return { ...spot, maxWidth: mw, width: sz.width, height: sz.height };
    }
  }
  const found = wide.clear() || wide.bar() || wide.strip();
  if (found) return found;
  // No room for the box and no title bar to take it (a lock screen): the one-line form at the top or foot
  if (lineAt) {
    for (const mw of [null, ...narrow]) {
      const sz = lineAt(mw);
      const spot = sz && sz.width > 0 && sz.height > 0 ? rungs(sz.width, sz.height, false).strip() : null;
      if (spot) return { ...spot, name: 'line', maxWidth: mw, width: sz.width, height: sz.height };
    }
  }
  // Nothing clears at the CSS width. Narrower, the label wraps and the clock stays whole (sis02's NIS
  // form at 1400x1000: 317 px free each side of the window, a 375 px box): each group again, widest
  // first. Only here, so a timer that places today places the same.
  // Each width is measured only when first tried (a forced layout each: review R1 m6)
  const widths = typeof sizeAt === 'function' ? narrow.filter(mw => mw < w0) : [];
  const sized = new Map();
  const at = (mw) => {
    if (!sized.has(mw)) {
      const sz = sizeAt(mw);
      sized.set(mw, sz && sz.width > 0 && sz.height > 0 ? { sz, r: rungs(sz.width, sz.height, false) } : null);
    }
    return sized.get(mw);
  };
  for (const group of ['clear', 'bar', 'strip']) {
    for (const mw of widths) {
      const e = at(mw);
      const spot = e && e.r[group]();
      if (spot) return { ...spot, maxWidth: mw, width: e.sz.width, height: e.sz.height };
    }
  }
  // Last before covering a title: the top strip over a header's bare top edge, clear of its words and
  // X (the log filter's window at 1400x1000 runs almost edge to edge, with no free side and a bar too
  // low for the box)
  return wide.barEdge() || dflt;
}

// ------------------------------------------------------------ toasts over an open panel

export const TOAST_SPOT_MARGIN = 4;     // px kept round every blocker
export const TOAST_SPOT_STEP = 8;       // px between the tops tried
export const TOAST_SPOT_EDGE = 8;       // px kept from the viewport's top and bottom
export const TOAST_SPOT_WIDTHS = [480, 360, 240];   // narrower widths tried, times the HUD zoom
export const PANEL_THROTTLE_MS = 100;   // changes inside an open panel re-place at most this often

const overlaps = (l, t, w, h, m) => (r) => l < r.right + m && r.left < l + w + m && t < r.bottom + m && r.top < t + h + m;
const areaOver = (l, t, w, h, r) => Math.max(0, Math.min(l + w, r.right) - Math.max(l, r.left))
  * Math.max(0, Math.min(t + h, r.bottom) - Math.max(t, r.top));

/** Controls that are not inside another control's box (a table row and its cells count once). */
export function outermostBoxes(boxes) {
  // Largest first (equal boxes in input order): a box is inside another only if that one comes
  // earlier, and an inner box of a dropped box is inside the dropped box's keeper too, so each is
  // tested against the keepers alone
  const area = (b) => (b.right - b.left) * (b.bottom - b.top);
  const order = boxes.map((b, i) => i).sort((i, j) => area(boxes[j]) - area(boxes[i]) || i - j);
  const keep = [];
  const kept = new Set();
  for (const i of order) {
    const a = boxes[i];
    if (keep.some(b => b.left <= a.left && b.top <= a.top && b.right >= a.right && b.bottom >= a.bottom)) continue;
    keep.push(a);
    kept.add(i);
  }
  return boxes.filter((a, i) => kept.has(i));
}

/**
 * Where the notify lane's toast block goes while a panel (a minigame or a workstation popup) is
 * open. Pure; every number is screen px.
 *
 * Blockers: `titles` (headings and the close X), `texts` (text the player reads, such as a phone
 * thread's message bubbles: avoided like titles; the last one is marked `newest: true`, and the
 * fallback ranks places by it, see rung 1), `xs` (the close X on its own), `controls` (boxes;
 * those with `listRow: true` are rows in a scrolling list and are not avoided), `canvases` (play
 * canvases), `banner` (the incoming-call banner, or null) and `timer` (the scenario countdown's box
 * wherever it shows, moved or at its CSS home, or null; hard like the banner).
 *   1. the lane, at the lane width, when clear (checked first, so a block that moved comes back)
 *   2. `current`, the block's place now when it is away from the lane, if still clear (no jitter)
 *   3. the nearest clear place: sides right-aligned to the lane, centred, the 16 px left gutter;
 *      on each side the lane width then 480, 360 and 240 times `z` (not wider than the lane, except
 *      that with `texts` the wider ones come last); for
 *      each width the tops in 8 px steps, nearest to the lane top first
 *   4. the fallback rungs, over the same places with the lane first; the X and the banner are
 *      never covered: (1) cover a title (over `texts`: not the newest text if any place avoids it,
 *      then the fewest texts touched, then the fewest pixels, then the side `current` is on), (2) the fewest canvas pixels, (3) the fewest outermost
 *      controls (title-free wins a tie), (4) nothing fits whole: the lane column, top just under
 *      any X or banner in it, cut at the viewport bottom
 * `heightAt(w)` is the block's height at width `w`. With `clearOnly` the fallback is not tried and
 * null means no clear place. With `listRows` (the phone's contact list) a place clear of the list's
 * rows too is looked for first (empty list space, the panel's edge), then the search above: a toast over
 * the top contact took the tap meant for it, or the Call back under it. `bottom` (default the viewport less `edge`) is the lowest y a place may
 * reach: with no panel open the dock's top less a gap.
 * @returns {{name:'lane'|'current'|'moved'|'fallback', rung:number, side:string, left:number,
 *   top:number, width:number, height:number, maxHeight:number|null, covers?:object}|null}
 */
export function toastSpot(opts = {}) {
  if (opts.listRows && opts.controls?.some(c => c.listRow)) {
    const clear = toastSpotOf({ ...opts, clearOnly: true, controls: opts.controls.map(c => (c.listRow ? { ...c, listRow: false } : c)) });
    if (clear) return clear;
  }
  return toastSpotOf(opts);
}

function toastSpotOf({ vw, vh, lane, z = 1, heightAt, titles = [], texts = [], xs = [], controls = [], canvases = [],
  banner = null, timer = null, current = null, margin = TOAST_SPOT_MARGIN, step = TOAST_SPOT_STEP, edge = TOAST_SPOT_EDGE,
  gutter = SIDE_GUTTER, clearOnly = false, bottom = null } = {}) {
  const heights = new Map();
  const hAt = (w) => {
    if (!heights.has(w)) { const h = Number(heightAt?.(w)); heights.set(w, Number.isFinite(h) && h > 0 ? Math.ceil(h) : 0); }
    return heights.get(w);
  };
  // A box inside another control's box can only be overlapped with it: the outermost boxes decide
  const ctl = outermostBoxes(controls.filter(c => !c.listRow));
  const hard = [...xs, ...(banner ? [banner] : []), ...(timer ? [timer] : [])];
  const floor = Number.isFinite(bottom) ? Math.min(bottom, vh - edge) : vh - edge;
  const fits = (p) => p.left >= 0 && p.left + p.width <= vw && p.top >= edge && p.top + p.height <= floor;
  const clearOf = (p, list) => !list.some(overlaps(p.left, p.top, p.width, p.height, margin));
  const allBlockers = [...titles, ...texts, ...hard, ...ctl, ...canvases];
  const spot = (name, rung, side, left, top, width, extra = {}) => ({ name, rung, side, left: Math.round(left),
    top: Math.round(top), width, height: hAt(width), maxHeight: null, ...extra });

  const laneW = Math.round(lane.width);
  const laneP = spot('lane', 0, 'lane', lane.left, lane.top, laneW);
  if (laneP.height && fits(laneP) && clearOf(laneP, allBlockers)) return laneP;
  if (current && Number.isFinite(current.top) && Number.isFinite(current.left) && current.width > 0) {
    const cw = Math.round(current.width);
    const cur = spot('current', 0, current.side || 'current', current.left, current.top, cw);
    if (cur.height && fits(cur) && clearOf(cur, allBlockers)) return cur;
  }
  const widths = [laneW];
  for (const base of TOAST_SPOT_WIDTHS) {
    const w = Math.round(base * z);
    if (w <= laneW && !widths.includes(w)) widths.push(w);
  }
  // Over text, a place wider than the lane is tried last: the gap under a short thread, where a
  // wide, short toast covers no text (the lane's own width is only a preference)
  if (texts.length) {
    for (const base of TOAST_SPOT_WIDTHS) {
      const w = Math.round(base * z);
      if (w > laneW && !widths.includes(w)) widths.push(w);   // 480 before 360: the wide one is wanted; 360 only if 480 finds no clear place
    }
  }
  const sides = [['lane-side', w => lane.left + lane.width - w], ['centre', w => (vw - w) / 2], ['left', () => gutter]];
  // Every place in search order, lazily (a clear one usually turns up early)
  function* places() {
    for (const [side, xf] of sides) {
      for (const w of widths) {
        const h = hAt(w);
        if (!h) continue;
        const left = Math.round(xf(w));
        if (left < 0 || left + w > vw) continue;
        const tops = [];
        for (let t = edge; t + h <= floor; t += step) tops.push(t);
        tops.sort((a, b) => Math.abs(a - lane.top) - Math.abs(b - lane.top) || a - b);
        for (const t of tops) yield spot('moved', 0, side, left, t, w);
      }
    }
  }
  for (const p of places()) if (clearOf(p, allBlockers)) return p;
  if (clearOnly) return null;

  // Fallback (2.4): the lane first, then the same places; the X and the banner are hard in every rung
  const all = [laneP, ...places()].filter(p => p.height && fits(p));
  const titleHit = (p) => titles.some(overlaps(p.left, p.top, p.width, p.height, margin));
  const textPx = (p) => texts.reduce((a, k) => a + areaOver(p.left, p.top, p.width, p.height, k), 0);
  // Over text the places are ranked by what the player loses: (1) the newest message untouched if
  // any place allows it, (2) the fewest messages touched, (3) the fewest pixels, (4) on a tie the
  // side the block is on now, so it does not swap sides for a few pixels
  const sideNow = current?.side;
  const score = (p) => {
    const hit = texts.filter(k => areaOver(p.left, p.top, p.width, p.height, k) > 0);
    return [hit.some(k => k.newest) ? 1 : 0, hit.length, textPx(p), p.side === sideNow ? 0 : 1];
  };
  const better = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
  let r1 = null;
  let r1Score = null;
  for (const p of all) {
    if (!clearOf(p, [...hard, ...ctl, ...canvases])) continue;
    const sc = texts.length ? score(p) : [0, 0, 0, 0];
    if (!r1 || better(sc, r1Score)) { r1 = p; r1Score = sc; }
    if (!texts.length || (r1Score[1] === 0 && r1Score[3] === 0)) break;
  }
  if (r1) return { ...r1, name: 'fallback', rung: 1, covers: { titles: titles.filter(overlaps(r1.left, r1.top, r1.width, r1.height, margin)).length } };
  if (canvases.length) {
    let best = null;
    for (const p of all) {
      if (!clearOf(p, [...hard, ...ctl])) continue;
      const px = canvases.reduce((a, k) => a + areaOver(p.left, p.top, p.width, p.height, k), 0);
      if (!best || px < best.px) best = { p, px };
    }
    if (best) return { ...best.p, name: 'fallback', rung: 2, covers: { canvasPx: best.px, titles: titleHit(best.p) ? 1 : 0 } };
  }
  const outer = ctl;
  let best3 = null;
  all.forEach((p, i) => {
    if (!clearOf(p, hard)) return;
    const n = outer.filter(overlaps(p.left, p.top, p.width, p.height, margin)).length;
    const tt = titleHit(p) ? 1 : 0;
    if (!best3 || n < best3.n || (n === best3.n && tt < best3.tt)) best3 = { p, n, tt, i };
  });
  if (best3) return { ...best3.p, name: 'fallback', rung: 3, covers: { controls: best3.n, titles: best3.tt } };
  // Nothing fits whole: the lane column, starting under any X or banner in it, cut at the bottom
  let top = lane.top;
  for (const r of hard) {
    if (lane.left < r.right + margin && r.left < lane.left + laneW + margin && r.top < vh - edge) {
      top = Math.max(top, Math.ceil(r.bottom + margin));
    }
  }
  if (top > vh - edge - step) top = lane.top;
  return { ...laneP, name: 'fallback', rung: 4, top: Math.round(top), maxHeight: Math.max(0, Math.round(vh - edge - top)) };
}

export const TOAST_WARNING_FLOOR_MS = 1500;   // TOAST_STAGGER_MS in notifications.js
export const TOAST_ERROR_FLOOR_MS = 5000;     // ERROR_TOAST_MIN_MS in notifications.js
export const TOAST_WARNING_WAIT_MS = 5000;    // a warning behind errors waits no longer than this

/**
 * The answer for each toast waiting to show over a panel (warnings and errors). Pure.
 * @param {object} a
 *   block    the toasts showing now, in container order: [{el, type, shownAt, duration}]
 *            (closing ones left out by the caller)
 *   pending  the toasts waiting, in arrival order: [{el, type, arrivedAt}]
 *   now      Date.now()
 *   spotFor  (toasts) => truthy when the block made of these toasts has a clear place
 *   panelOpen  false: every answer is 'stack'
 * @returns {Array<{el, answer:'stack'|'wait'|object}>} queue order (errors first, then warnings);
 *   an element answer means "replace that toast at its floor"
 */
export function pendingAnswers({ block = [], pending = [], now = Date.now(), spotFor = () => true, panelOpen = true } = {}) {
  const errorsFirst = [...pending.filter(p => p.type === 'error'), ...pending.filter(p => p.type !== 'error')];
  if (!panelOpen) return errorsFirst.map(p => ({ el: p.el, answer: 'stack' }));
  const stacked = [];
  const targeted = new Set();
  const out = [];
  const byShown = (a, b) => (a.shownAt || 0) - (b.shownAt || 0);
  for (const p of errorsFirst) {
    let answer;
    const shownNow = [...block, ...stacked];
    if (spotFor([...shownNow, p])) answer = 'stack';
    else {
      const errors = shownNow.filter(t => t.type === 'error');
      if (p.type === 'error') {
        if (errors.length === 0) {
          const warn = block.filter(t => t.type === 'warning').sort(byShown)[0];
          answer = warn ? warn.el : 'stack';
        } else if (errors.length === 1) {
          answer = 'stack';
        } else {
          const target = block.filter(t => t.type === 'error' && t.duration > 0 && !targeted.has(t.el)).sort(byShown)[0];
          if (target) { targeted.add(target.el); answer = target.el; } else answer = 'wait';
        }
      } else {
        const warn = shownNow.filter(t => t.type === 'warning' && !targeted.has(t.el)).sort(byShown)[0];
        if (warn) { targeted.add(warn.el); answer = warn.el; }
        else if (errors.length) {
          const oldest = Math.min(...errors.map(t => (Number.isFinite(t.shownAt) ? t.shownAt : now)));
          answer = (now - oldest >= TOAST_ERROR_FLOOR_MS || now - (p.arrivedAt ?? now) >= TOAST_WARNING_WAIT_MS) ? 'stack' : 'wait';
        } else answer = 'stack';
      }
    }
    if (answer === 'stack') stacked.push({ el: p.el, type: p.type, shownAt: now, duration: p.duration });
    out.push({ el: p.el, answer });
  }
  return out;
}

/**
 * The arrow pointing from the player towards an off-screen speaker: one of eight compass points
 * ('n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'), or null when either position is unknown or they
 * are on the same spot. Screen y grows downwards.
 */
export function arrowDirection(from, to) {
  if (!from || !to) return null;
  const dx = Number(to.x) - Number(from.x);
  const dy = Number(to.y) - Number(from.y);
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || (Math.abs(dx) < 1 && Math.abs(dy) < 1)) return null;
  const deg = (Math.atan2(-dy, dx) * 180 / Math.PI + 360) % 360;   // 0 = east, counter-clockwise
  const points = ['e', 'ne', 'n', 'nw', 'w', 'sw', 's', 'se'];
  return points[Math.round(deg / 45) % 8];
}

// ---------------------------------------------------------------- browser side

function gcs(el) {
  const w = el?.ownerDocument?.defaultView || (typeof window !== 'undefined' ? window : null);
  return w && w.getComputedStyle ? w.getComputedStyle(el) : { zoom: '1', display: '', visibility: '', getPropertyValue: () => '' };
}

// '#doom-bar:not(.doom-bar--rail)' is the doom bar's horizontal forms and phone strip (they sit in the top
// bar); its vertical rail is measured on its own (RAIL_SELECTOR) so it never enters topBarBottom.
const TIMER = '#scenario-timer-display';
const TIMER_AWAY_ATTR = 'data-hud-away';
const TOP_BAR = ['.objectives-panel', '#music-widget-btn-anchor', '#hud-torch-button', '#toggle-buttons-container', TIMER,
  '#doom-bar:not(.doom-bar--rail)'];
const RAIL_SELECTOR = '#doom-bar.doom-bar--rail';
const DOOM_CARD = '.doom-card.doom-card--on';
// The strip that shows while the assistant reads mail, and its finished line (systems/mythos-mailbox.js). It places
// itself under the top controls, never by the lanes, so measuring it cannot make the two creep down the page.
const MAILBOX_BOX = '[data-mythos-mailbox]';
const DOOM_DELTA = '#doom-bar:not(.doom-bar--rail) .doom-delta.doom-delta--show';
const RAIL_DELTA = '#doom-bar.doom-bar--rail .doom-delta.doom-delta--show';
// The boss bar (ui/boss-bar.js) is deliberately NOT in TOP_BAR: a member the layout pass positions would be
// measured at its last position and creep down by LANE_GAP on every relayout. It is placed by arithmetic
// below the measured top bar instead (foldBossBar), from its fixed CSS height times the HUD zoom.
export const BOSS_BAR = '#boss-bar';
export const BOSS_BAR_HEIGHT = 40;   // CSS px, the height in css/boss-bar.css
// Short screens (COMPACT_MAX_HEIGHT or less) while the bar shows: ui/boss-bar.js sets body.hud-boss-short and
// css/boss-bar.css draws the bar as one slim row (this height) with the name on it. The bar then sits under
// the objectives pill, left of the menu buttons, when that leaves it BOSS_SHORT_MIN_WIDTH; the toasts and
// speech lines share the lane under it, BOSS_SHORT_GAP (2 px) apart, so the centre of the room stays clear.
export const BOSS_BAR_SLIM_HEIGHT = 20;
export const BOSS_SHORT_GAP = 2;
export const BOSS_SHORT_MIN_WIDTH = 240;
// The hearts sit inside #player-hud-buttons but outside its box (themed HUD), so they are measured
// on their own: without Block/Punch they are the dock's top (review R1 M6)
// The open bag (inventory-bag.js) covers the lower screen: toasts go above it, and above its pick-up message
const BAG_PANEL = '#bag-panel';
const DOCK = ['#inventory-container', '#player-hud-buttons', '#combat-buttons', '#health-ui-container', '#bag-toast', BAG_PANEL];
// The open phone (a wide screen): the notify lane keeps clear of its right edge (m06 F3, R1 M5)
const PHONE_FRAME = '[data-minigame="phone-chat"] .phone-messages-container';

function shownRect(el) {
  if (!el || !el.getBoundingClientRect) return null;
  const r = el.getBoundingClientRect();
  if (!r || r.width <= 0 || r.height <= 0) return null;
  const cs = gcs(el);
  if (cs.display === 'none' || cs.visibility === 'hidden') return null;
  return r;
}

function zoomOf(el) {
  const z = parseFloat(gcs(el).zoom);
  return Number.isFinite(z) && z > 0 ? z : 1;
}

/** The dock's top edge (screen px): the highest of its members in the lower half, or vh without any. `clearOf`: a screen x; an open bag wholly left of it is beside the asker and doesn't count. */
export function dockTopOf(doc, vh, clearOf = null) {
  let dockTop = vh;
  for (const sel of DOCK) {
    const r = shownRect(doc.querySelector(sel));
    // Hearts fixed above the strip, on a screen under 320px high (568x260, a browser's bars showing):
    // speech and captions pass over them, or the lane is too short to show a word (P131)
    if (sel === '#health-ui-container' && vh < 320) continue;
    // The bag rises from the tray and may reach above half height: it counts wherever its top is
    if (sel === BAG_PANEL && r && clearOf !== null && r.right <= clearOf) continue;
    if (r && (r.top > vh / 2 || sel === BAG_PANEL)) dockTop = Math.min(dockTop, r.top);
  }
  return dockTop;
}

/** Read the top bar and dock from the page. */
export function measureHud(doc = document, win = window) {
  const vw = win.innerWidth;
  const vh = win.innerHeight;
  const compact = isCompactViewport(vw, vh);
  let topBarBottom = 0;
  let leftPanelRight = 0;
  let phoneRight = 0;
  const topBoxes = [];   // the top bar's members, for the slim boss bar (foldBossBar)
  for (const sel of TOP_BAR) {
    const el = doc.querySelector(sel);
    // A countdown placed away from its CSS spot (placeTimer) no longer pushes the lanes down
    // beside the panel (right or left, at home's top) it still sits in the top band, so it still counts (R1 m2)
    if (sel === TIMER && el?.hasAttribute?.(TIMER_AWAY_ATTR) && !['right', 'left', 'sheet', 'strip'].includes(el.getAttribute(TIMER_AWAY_ATTR))) continue;
    const r = shownRect(el);
    // Under an open objectives sheet it may start below half height; the lanes still go under it
    if (!r || (r.top > vh / 2 && el?.getAttribute?.(TIMER_AWAY_ATTR) !== 'sheet')) continue;
    // Wide screens: the objectives panel is a column at the left, beside the notify lane, not above it
    if (!compact && sel === '.objectives-panel') { leftPanelRight = r.right; continue; }
    topBarBottom = Math.max(topBarBottom, r.bottom);
    topBoxes.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  }
  // The bar's "+N" change chip hangs under a horizontal bar, where the first toast would cover it: the
  // lanes start below it for as long as it shows (ui/doom-bar-ui.js relayouts when it comes and goes)
  const delta = shownRect(doc.querySelector(DOOM_DELTA));
  if (delta && delta.top < vh / 2) {
    topBarBottom = Math.max(topBarBottom, delta.bottom);
    topBoxes.push({ left: delta.left, top: delta.top, right: delta.right, bottom: delta.bottom });
  }
  // The mail strip: with nothing open, messages start under it, never over its Skip, Stop or X. Over a panel the
  // toast block finds its own place (placeNotifyBlock).
  const mail = panelOpenIn(doc, win) ? null : shownRect(doc.querySelector(MAILBOX_BOX));
  if (mail && mail.top < vh / 2) {
    topBarBottom = Math.max(topBarBottom, mail.bottom);
    topBoxes.push({ left: mail.left, top: mail.top, right: mail.right, bottom: mail.bottom });
  }
  const dockTop = dockTopOf(doc, vh);
  // A wide screen with the phone open: toasts and phone texts stay right of the phone, clear of
  // its header and unread badge (m06 F3); the lane's inline width replaced the CSS rule for it
  if (!compact) {
    const ph = shownRect(doc.querySelector(PHONE_FRAME));
    if (ph) phoneRight = ph.right;
  }
  // The doom bar's rail (absent: vw, so the lanes are today's). Compact layouts never have one.
  let rightRailLeft = vw;
  if (!compact) {
    const rr = shownRect(doc.querySelector(RAIL_SELECTOR));
    if (rr && rr.top < vh / 2 && rr.left > vw / 2) {
      rightRailLeft = rr.left;
      // The rail's "+N" chip hangs at its left: while it shows, the lanes end left of the chip
      const chip = shownRect(doc.querySelector(RAIL_DELTA));
      if (chip) rightRailLeft = Math.min(rightRailLeft, chip.left);
    }
  }
  // Room for the objectives pill on a phone: up to 8 px short of the menu buttons
  let menuLeft = vw;
  for (const sel of ['#music-widget-btn-anchor', '#toggle-buttons-container']) {
    const r = shownRect(doc.querySelector(sel));
    // The cluster is on the right when its middle is: three buttons (VM, music, casebook) can start left of vw / 2 on a phone
    if (r && r.top < vh / 2 && (r.left + r.right) / 2 > vw / 2) menuLeft = Math.min(menuLeft, r.left);
  }
  // The notify lane starts where it always did on a wide screen (86 px below the top, zoomed),
  // under the music and VM buttons even before they draw
  const z = parseFloat(gcs(doc.documentElement).getPropertyValue('--hud-zoom')) || 1;
  return { vw, vh, compact, topBarBottom, dockTop, leftPanelRight, phoneRight, notifyWidth: 600 * z, notifyMinWidth: NOTIFY_MIN_WIDTH * z, messageWidth: 720 * z,
    notifyTopMin: compact ? 0 : 78 * z, menuLeft, rightRailLeft, topBoxes };
}

/**
 * Make room for the boss bar: its top is LANE_GAP below the measured top bar (or the notify lane's
 * minimum top), its height is the fixed CSS height times the HUD zoom, and the top bar's bottom is
 * raised to its bottom so the notify lane starts LANE_GAP below it. Left and width are the notify
 * lane's (a first computeLanes pass, which does not depend on top). Mutates m.topBarBottom.
 * @returns {{top:number,height:number,left:number,width:number}|null} null when the bar is not shown
 */
export function foldBossBar(m, { on, zoom = 1 } = {}) {
  if (!on) return null;
  const z = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  if (m.compact && m.vh <= COMPACT_MAX_HEIGHT) return foldBossBarShort(m, z);
  const top = Math.round(Math.max(m.topBarBottom || 0, m.notifyTopMin || 0) + LANE_GAP);
  const height = Math.round(BOSS_BAR_HEIGHT * z);
  const first = computeLanes(m);
  m.topBarBottom = top + height;
  return { top, height, left: first.notify.left, width: first.notify.width };
}

/**
 * The slim bar on a short screen (see BOSS_BAR_SLIM_HEIGHT). Under the pill and left of the menu buttons when
 * that is at least BOSS_SHORT_MIN_WIDTH wide (the buttons reach lower than the pill), else the lane's full width
 * under the whole top bar. The lanes then start BOSS_SHORT_GAP under whichever is lower, the bar or the buttons.
 * Mutates m.topBarBottom (to the lanes' top less LANE_GAP, which computeLanes adds back).
 * @returns {{top,height,left,width,short:true}}
 */
export function foldBossBarShort(m, z = 1) {
  const height = Math.round(BOSS_BAR_SLIM_HEIGHT * z);
  const gap = BOSS_SHORT_GAP;
  const first = computeLanes(m);
  const left = first.notify.left;
  let right = left + first.notify.width;
  const menu = Number.isFinite(m.menuLeft) && m.menuLeft < m.vw ? m.menuLeft - LANE_GAP : null;
  let top;
  if (menu !== null && menu - left >= BOSS_SHORT_MIN_WIDTH * z) {
    right = Math.min(right, menu);
    // Only what is above the bar's own span pushes it down
    const above = (m.topBoxes || []).filter(b => b.left < right && b.right > left).reduce((a, b) => Math.max(a, b.bottom), 0);
    top = Math.round(Math.max(above, m.notifyTopMin || 0) + gap);
  } else {
    top = Math.round(Math.max(m.topBarBottom || 0, m.notifyTopMin || 0) + gap);
  }
  const laneTop = Math.max(top + height, m.topBarBottom || 0) + gap;
  m.topBarBottom = laneTop - LANE_GAP;
  return { top, height, left, width: Math.max(0, Math.round(right - left)), short: true };
}

/**
 * Where the speech lines go on a short screen during a boss fight: in the top lane, under what the notify
 * lane shows (its stack's last offset plus the phone texts), rather than up from the dock over the room.
 * @returns {{top:number, maxHeight:number}}
 */
export function bossShortSpeechSpot({ notifyTop, phoneOffset = 0, phoneH = 0, dockTop, gap = BOSS_SHORT_GAP }) {
  const top = Math.round(notifyTop + phoneOffset + (phoneH > 0 ? phoneH + gap : 0));
  return { top, maxHeight: Math.max(0, Math.round(dockTop - gap - top)) };
}

function setPx(el, prop, screenPx) {
  el.style[prop] = `${Math.round(screenPx / zoomOf(el))}px`;
}

function heightOf(el) {
  const r = shownRect(el);
  return r ? r.height : 0;
}

/** A shown element's height with its bottom margin (toasts are spaced by margin), screen px. */
function outerHeightOf(el) {
  const h = heightOf(el);
  if (!h) return 0;
  const mb = parseFloat(gcs(el).marginBottom);
  return h + (Number.isFinite(mb) ? mb * zoomOf(el) : 0);
}

/**
 * How far (screen px) to lift the hearts so they never meet Block/Punch. Both are boxes
 * {left, top, right, bottom}; the lift is zero unless they overlap or sit closer than gap on
 * both axes, and then the hearts' bottom ends gap above the buttons' top.
 */
export function heartsLift(hearts, combat, gap = LANE_GAP) {
  if (!hearts || !combat) return 0;
  const near = hearts.left < combat.right + gap && combat.left < hearts.right + gap
    && hearts.top < combat.bottom + gap && combat.top < hearts.bottom + gap;
  return near ? Math.max(0, Math.round(hearts.bottom - (combat.top - gap))) : 0;
}

// On a narrow phone, or a small one held sideways, the hearts (fixed at the left, above the avatar) and Block/Punch (fixed at the
// right, above the strip) can reach each other (360 px wide: 4 px, 320 px: 44 px). The hearts rise
// above the buttons; CSS reads --hearts-lift only in its narrow-phone rule. Measured with the lift
// cleared so the answer does not depend on the last one.
function placeHearts(doc) {
  const el = doc.getElementById('health-ui-container');
  if (!el) return;
  const prev = el.style.getPropertyValue('--hearts-lift');
  if (prev) el.style.removeProperty('--hearts-lift');
  const h = shownRect(el);
  const c = shownRect(doc.getElementById('combat-buttons'));
  const lift = h && c ? heartsLift(h, c) : 0;
  if (lift > 0) el.style.setProperty('--hearts-lift', `${Math.round(lift / zoomOf(el))}px`);
}

// The headings of an open minigame the incoming-call banner keeps clear of (item 5d): the console
// window's title bar, the framework header (hidden in a console, so not measured then), a
// scene's own title line (the PIN pad's "Enter PIN: ...") and the close X beside them.
const MINIGAME_TITLES = ['.console-titlebar', '.minigame-header', '[class*="minigame-title"]', '.minigame-close-button', '.laptop-frame-name'];
// What the player presses or reads inside an open minigame or console window (review R1 M1)
const MINIGAME_CONTROLS = ['button', 'input', 'textarea', 'select', 'a[href]', '[role="button"]', '[onclick]',
  '[tabindex]:not([tabindex="-1"])', '.pin-minigame-display'];

function boxOf(r) { return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; }

// The pointer-cursor scan, cached per element (toast plan 2.8): `cursor` is { map: WeakMap,
// dirty: null | Node[] }; null re-reads everything, otherwise only elements inside a node named
// in the panel's mutation records are read again. Without a cache every element is read.
function pointerCursor(el, cursor) {
  if (!cursor) return gcs(el).cursor === 'pointer';
  const d = cursor.dirty;
  if (d === null || !cursor.map.has(el) || d.some(n => n === el || n.contains?.(el))) {
    cursor.map.set(el, gcs(el).cursor === 'pointer');
  }
  return cursor.map.get(el);
}

// The workstation popups (CyberChef, lab sheets) are plain DOM outside any .minigame-container
const POPUP_ROOTS = ['#laptop-popup', '#lab-popup'];
// A scrolling list counts as one only while its scroller is under this share of the frame's height
export const LIST_FRAME_SHARE = 0.6;

// `memo` (a Map, one per measure pass) keeps the answer per element: a panel with hundreds of
// controls walks the same few ancestors for each, and each read is a getComputedStyle call
function scrollsY(el, memo = null) {
  if (memo && memo.has(el)) return memo.get(el);
  const v = /(auto|scroll)/.test(gcs(el).overflowY || '') && el.scrollHeight > el.clientHeight + 1;
  if (memo) memo.set(el, v);
  return v;
}

/**
 * A control that is a row in a scrolling list (toasts may cover those, 2.2 of the toast plan):
 * its nearest scrolling ancestor is inside the panel and is not the panel root, the frame or an
 * ancestor of the frame; that scroller is under LIST_FRAME_SHARE of the frame's height; and the
 * control, or an ancestor of it below the scroller, is one of at least 3 siblings with the same
 * tag and class.
 */
function isListRow(el, root, frameEl, frameH, memo = null) {
  let sc = null;
  for (let q = el.parentElement; q && q !== root.parentElement; q = q.parentElement) {
    if (scrollsY(q, memo)) { sc = q; break; }
  }
  if (!sc || sc === root || sc === frameEl || (frameEl && sc.contains(frameEl))) return false;
  if (!(frameH > 0) || sc.clientHeight >= LIST_FRAME_SHARE * frameH) return false;
  for (let n = el; n && n !== sc; n = n.parentElement) {
    const par = n.parentElement;
    if (!par) break;
    let k = 0;
    for (const c of par.children) if (c.tagName === n.tagName && c.className === n.className && ++k >= 3) return true;
  }
  return false;
}

/**
 * The boxes in the open minigame(s) and the shown workstation popup: headings (`titles`, the close
 * X among them), `texts` (a phone thread's message bubbles), `reading` (the person-chat line being
 * shown; kept apart from `texts` so only the call banner treats it as a blocker), the close X on its own (`xs`), controls (the listed selectors plus anything with
 * a pointer cursor; each box carries `listRow`, see isListRow), play `canvases` (not the
 * conversation portrait) and the frame to place a banner under. Shown elements only; an element
 * over half the screen (a clickable backdrop) is no control.
 */
export function measureMinigame(doc, win, cursor = null) {
  const titles = [];
  const texts = [];
  const reading = [];
  const xs = [];
  const controls = [];
  const canvases = [];
  const figures = [];
  let frame = null;
  const area = (win.innerWidth || 0) * (win.innerHeight || 0);
  const grow = (fr) => {
    frame = frame ? { left: Math.min(frame.left, fr.left), top: Math.min(frame.top, fr.top), right: Math.max(frame.right, fr.right), bottom: Math.max(frame.bottom, fr.bottom) } : boxOf(fr);
  };
  for (const mg of doc.querySelectorAll('.minigame-container')) {
    if (!shownRect(mg)) continue;
    for (const sel of MINIGAME_TITLES) {
      for (const t of mg.querySelectorAll(sel)) {
        const r = shownRect(t);
        if (!r) continue;
        titles.push(boxOf(r));
        if (sel === '.minigame-close-button') xs.push(boxOf(r));
      }
    }
    const anchor = win.MinigameFramework?.currentMinigame?.closeAnchor?.();
    const frameEl = anchor && mg.contains(anchor) ? anchor : mg.querySelector('.minigame-game-container');
    const fr = shownRect(frameEl);
    const frameH = fr ? fr.height : (shownRect(mg)?.height || 0);
    const seen = new Set();
    const scrollMemo = new Map();
    const add = (el) => {
      if (seen.has(el) || el.closest?.('#phone-ring-layer')) return;
      seen.add(el);
      // A play canvas is a canvas, not also a control (the dusting canvas has tabindex and was
      // counted as both, which ruled out the place that covers a canvas rather than a control)
      if (el.tagName === 'CANVAS' && !el.classList.contains('person-chat-portrait')) return;
      const r = shownRect(el);
      if (r && (!area || r.width * r.height <= area / 2)) controls.push({ ...boxOf(r), listRow: isListRow(el, mg, frameEl, frameH, scrollMemo) });
    };
    // The phone thread's message bubbles are text to read: the part inside the scroller's box counts
    const thread = mg.querySelector('.phone-messages-container');
    const tb = thread ? shownRect(thread) : null;
    if (tb) {
      for (const b of mg.querySelectorAll('.phone-messages-container .message-bubble')) {
        const r = shownRect(b);
        if (!r) continue;
        const box = { left: Math.max(r.left, tb.left), top: Math.max(r.top, tb.top), right: Math.min(r.right, tb.right), bottom: Math.min(r.bottom, tb.bottom) };
        if (box.right > box.left && box.bottom > box.top) texts.push(box);
      }
      // The last message the player can see is the newest (bubbles are in DOM order, oldest first)
      if (texts.length) texts[texts.length - 1].newest = true;
    }
    // The speaker's name over it: the words' own box, not the block's full width
    // A lock screen's item strip (its name and description) is read the same way, as are its
    // status line and the observations line over a PC's desktop
    for (const n of mg.querySelectorAll('.person-chat-speaker-name, .lockpicking-item-info h4, .lockpicking-item-info p, .lockpick-feedback, .pc-desktop-status')) {
      if (!n.textContent.trim() || !shownRect(n)) continue;
      const range = doc.createRange?.();
      range?.selectNodeContents(n);
      const r = range?.getBoundingClientRect?.() || n.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) reading.push(boxOf(r));
    }
    // A person-chat conversation: the dialogue line is what the player is reading (an empty one is no box).
    // The caption area scrolls (long line plus choices on a phone), so only the part inside its box counts,
    // as for the thread bubbles above (R1 S1: the unclipped box ran up over the portrait and blocked the lane).
    for (const d of mg.querySelectorAll('.person-chat-dialogue-text')) {
      if (!d.textContent.trim()) continue;
      const r = shownRect(d);
      if (!r) continue;
      const cb = shownRect(d.closest('.person-chat-caption-area'));
      const box = cb ? { left: Math.max(r.left, cb.left), top: Math.max(r.top, cb.top), right: Math.min(r.right, cb.right), bottom: Math.min(r.bottom, cb.bottom) } : boxOf(r);
      if (box.right > box.left && box.bottom > box.top) reading.push(box);
    }
    mg.querySelectorAll(MINIGAME_CONTROLS.join(', ')).forEach(add);
    // The terminal skip hint is pointer-events: none, so it is not a control; toasts and phone
    // texts must still keep off it (m07 proof G: a toast sat on "Space, Enter or click to skip").
    mg.querySelectorAll('#phone-skip-hint, .phone-skip-hint').forEach((el) => { if (!el.hidden) add(el); });
    mg.querySelectorAll('*').forEach((el) => { if (!seen.has(el) && pointerCursor(el, cursor)) add(el); });
    for (const c of mg.querySelectorAll('canvas')) {
      const r = shownRect(c);
      if (!r) continue;
      if (!c.classList.contains('person-chat-portrait')) { canvases.push(boxOf(r)); continue; }
      // Where the speaker is drawn on it (PersonChatPortraits._noteFigure), cut to the canvas
      const [x, y, w, h] = (c.dataset?.figure || '').split(',').map(Number);
      if (!(w > 0 && h > 0 && c.width > 0 && c.height > 0)) continue;
      const sx = r.width / c.width, sy = r.height / c.height;
      const box = { left: Math.max(r.left, r.left + x * sx), top: Math.max(r.top, r.top + y * sy),
        right: Math.min(r.right, r.left + (x + w) * sx), bottom: Math.min(r.bottom, r.top + (y + h) * sy) };
      if (box.right > box.left && box.bottom > box.top) figures.push(box);
    }
    if (fr) grow(fr);
  }
  for (const sel of POPUP_ROOTS) {
    const pop = doc.querySelector(sel);
    if (!pop || !shownRect(pop)) continue;
    for (const t of pop.querySelectorAll('.title-bar')) { const r = shownRect(t); if (r) titles.push(boxOf(r)); }
    for (const x of pop.querySelectorAll('.minigame-close-button')) {
      const r = shownRect(x);
      if (r) { titles.push(boxOf(r)); xs.push(boxOf(r)); }
    }
    const fr = shownRect(pop.querySelector('.laptop-screen'));
    if (fr) grow(fr);
  }
  // A read-only gameDisplay popup (a note, a sign): its title and X are what a ringing banner must
  // keep off, at any screen size or --hud-zoom. One set aside for a call (data-call-aside) is hidden.
  for (const ov of doc.querySelectorAll('.game-display-overlay:not([data-call-aside])')) {
    if (!shownRect(ov)) continue;
    for (const t of ov.querySelectorAll('.game-display-title')) { const r = shownRect(t); if (r) titles.push(boxOf(r)); }
    for (const x of ov.querySelectorAll('.game-modal-close')) {
      const r = shownRect(x);
      if (r) { titles.push(boxOf(r)); xs.push(boxOf(r)); }
    }
  }
  return { titles, texts, reading, xs, controls, canvases, figures, frame };
}

/**
 * What a toast block shown above a confirm or read-only popup must keep off (toastSpot's boxes), or
 * null with no such popup up. The buttons and X are hard (xs); the title and text are soft, so a
 * toast covers them only when the screen has no other room. The ending check stays above toasts.
 * The tutorial prompt counts too when asked (`prompt`). `openedAt` is when the newest of them opened
 * (stampPopupOpen), for the toasts already up then (0 when not known).
 */
function measureDialog(doc, { prompt = false } = {}) {
  const titles = [];
  const texts = [];
  const xs = [];
  let open = false;
  let openedAt = 0;
  const shownOf = sel => Array.from(doc.querySelectorAll(sel)).filter(ov => shownRect(ov));
  let overlays = shownOf('.game-confirm-overlay:not(.ending-check-overlay)');
  // A confirm or popup over the prompt decides alone: the prompt under it can't be read or tapped
  if (!overlays.length && prompt) overlays = shownOf('.tutorial-prompt-overlay');
  for (const ov of overlays) {
    open = true;
    if (typeof ov._hudOpenedAt === 'number') openedAt = Math.max(openedAt, ov._hudOpenedAt);
    const add = (sel, list) => {
      for (const el of ov.querySelectorAll(sel)) { const r = shownRect(el); if (r) list.push(boxOf(r)); }
    };
    add('.game-display-title, .tutorial-prompt-modal h2', titles);
    add('.game-display-body, .game-confirm-message, .tutorial-prompt-modal p', texts);
    add('button, input, select, textarea, a[href]', xs);
  }
  return open ? { titles, texts, xs, openedAt } : null;
}

/**
 * When a confirm or read-only popup, or a minigame's container, opened: stamped as the body observer
 * (startHudLanes) sees it added.
 * One never stamped has openedAt 0: no toast counts as up before it, and the placing is as it was.
 */
function stampPopupOpen(ov, now = Date.now()) {
  if (typeof ov._hudOpenedAt !== 'number') ov._hudOpenedAt = now;
}

const CLIP_MIN_HEIGHT = 44;   // a clipped toast keeps room for its close X

/** Ends a cut made for a popup (clipSpot). */
function unclip(t) {
  if (t.dataset.hudClipped) { delete t.dataset.hudClipped; t.style.maxHeight = ''; t.style.boxSizing = ''; }
}

// Above a popup only warnings and errors show (notifications.css hides the rest)
const isLoud = (t) => t.classList.contains('warning') || t.classList.contains('error');

/**
 * A toast already up when a popup or panel opened (`openedAt`, stampPopupOpen) waits for the close rather
 * than cover its text, unless it is urgent: an error, a warning raised with `immediate` (feedback on the
 * player's own act, a catch cue) or any toast raised with `neverWait` (attack advice). Those keep the
 * placing they had before the wait rule: shown late, "Fight or run" is stale and the cost of a catch
 * comes after the confrontation it caused. Pure.
 */
export function waitsBehindPanel(toast, openedAt) {
  if (!(typeof toast?.shownAt === 'number' && toast.shownAt < openedAt)) return false;
  return !(toast.type === 'error' || (toast.type === 'warning' && toast.immediate === true) || toast.neverWait === true);
}

/**
 * No place takes a toast whole clear of the popup's controls: the free space, among the widths and
 * sides toastSpot tries, that shows the most of it. Null when there is none worth showing. Pure.
 */
function clipSpot({ vw, vh, lane, z, heightAt, hard }) {
  const m = TOAST_SPOT_MARGIN;
  const laneW = Math.round(lane.width);
  const widths = [laneW, ...TOAST_SPOT_WIDTHS.map(w => Math.round(w * z)).filter(w => w < laneW)];
  let best = null;
  for (const width of widths) {
    for (const x of [lane.left + lane.width - width, (vw - width) / 2, SIDE_GUTTER]) {
      const left = Math.round(x);
      if (left < 0 || left + width > vw) continue;
      const inColumn = hard.filter(b => left < b.right + m && b.left < left + width + m).sort((a, b) => a.top - b.top);
      let top = TOAST_SPOT_EDGE;
      for (const b of [...inColumn, { top: vh - TOAST_SPOT_EDGE + m, bottom: vh }]) {
        const room = Math.floor(Math.min(b.top - m, vh - TOAST_SPOT_EDGE) - top);
        const seen = Math.min(room, heightAt(width));
        if (seen >= CLIP_MIN_HEIGHT && (!best || seen > best.height)) best = { name: 'clipped', side: 'clipped', left, top: Math.round(top), width, height: seen };
        top = Math.max(top, Math.ceil(b.bottom + m));
      }
    }
  }
  return best;
}

const WAIT_PILL_ID = 'phone-ring-waiting-pill';

/** A person chat open on a phone: its caption and X make room for whatever says a call is there. */
function phoneTalkOpen(doc, win) {
  if (!win || !isCompactViewport(win.innerWidth, win.innerHeight)) return null;
  return [...doc.querySelectorAll('.minigame-container[data-minigame="person-chat"]')].find(el => shownRect(el)) || null;
}

const RING_CLEAR_CLASS = 'ring-over-chat';
const RING_CLEAR_VAR = '--ring-clear';

/**
 * On a phone, push an open person chat and its X below the ring banner or "Call waiting" pill
 * (css/phone-ring.css), so neither covers the speaker's name or the X. Removed when either goes.
 */
function makeRingRoom(doc, win) {
  const body = doc.body;
  if (!body) return;
  let bottom = 0;
  if (phoneTalkOpen(doc, win)) {
    for (const el of doc.querySelectorAll(`#phone-ring-layer .incoming-call, #${WAIT_PILL_ID}`)) {
      const r = shownRect(el);
      // A pill at the foot of the screen covers nothing at the top
      if (r && r.top < win.innerHeight / 2) bottom = Math.max(bottom, r.bottom);
    }
  }
  const want = bottom ? `${Math.ceil(bottom) + 4}px` : '';
  if (body.style.getPropertyValue(RING_CLEAR_VAR) === want) return;
  if (want) body.style.setProperty(RING_CLEAR_VAR, want); else body.style.removeProperty(RING_CLEAR_VAR);
  body.classList.toggle(RING_CLEAR_CLASS, !!want);
}

/**
 * A small steady "Call waiting" pill (display only: it takes no taps) over an open panel while the
 * ringing banner is hidden, so the player can see a call is waiting. 2px border, pixel font, no radius,
 * no animation. Removed by placeRingLayer as soon as the banner shows again or the call ends.
 */
function setWaitingPill(doc, name) {
  let pill = doc.getElementById(WAIT_PILL_ID);
  if (name === null) { pill?.remove(); return; }
  if (!pill) {
    pill = doc.createElement('div');
    pill.id = WAIT_PILL_ID;
    pill.setAttribute('role', 'status');
    // A flat status label, not a button: dim border and text, default cursor, no hover or pressed look
    pill.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:2300;'
      + 'pointer-events:none;cursor:default;user-select:none;padding:4px 8px;background:#1b2a33;color:#aebcc4;'
      + 'border:2px solid #5d727d;'
      + "border-radius:0;font-family:'Press Start 2P','Courier New',monospace;font-size:8px;line-height:12px;"
      + 'white-space:nowrap;image-rendering:pixelated;';
    doc.body.appendChild(pill);
  }
  const text = name ? `Call waiting: ${name}` : 'Call waiting';
  if (pill.textContent !== text) pill.textContent = text;
  placeWaitingPill(doc, pill);
}

/** Gap kept between the pill and the open panel's edge (screen px). */
export const WAIT_PILL_GAP = 6;

/**
 * Keep the pill clear of the open panel: above its top edge when there is room, else below its bottom
 * edge, else the top of the screen. Never touching the panel's top edge (gap WAIT_PILL_GAP).
 */
function placeWaitingPill(doc, pill) {
  const view = doc.defaultView;
  const vh = view?.innerHeight || 0;
  const vw = view?.innerWidth || 0;
  // Phone conversation: the pill stays at the top and the chat is pushed down under it (makeRingRoom)
  if (phoneTalkOpen(doc, view)) { if (pill.style.top !== '8px') pill.style.top = '8px'; return; }
  // The minigame container is a full-screen backdrop; the paper or window is a child inside it
  const covers = (r) => !!r && r.width >= vw * 0.9 && r.height >= vh * 0.9;
  let frame = null;
  for (const mg of doc.querySelectorAll('.minigame-container')) {
    const box = shownRect(mg);
    if (!box) continue;
    frame = box;
    if (covers(box)) {
      const inner = shownRect(mg.querySelector('.notes-minigame-notepad'))
        || shownRect(mg.querySelector('.minigame-game-container > *'));
      if (inner && !covers(inner)) frame = inner;
    }
    break;
  }
  if (!frame || !vh || covers(frame)) return;
  const ph = pill.getBoundingClientRect().height || 28;
  let top = 8;
  if (frame.top - WAIT_PILL_GAP - ph >= 0) top = frame.top - WAIT_PILL_GAP - ph;
  else if (frame.bottom + WAIT_PILL_GAP + ph <= vh) top = frame.bottom + WAIT_PILL_GAP;
  const want = `${Math.round(top)}px`;
  if (pill.style.top !== want) pill.style.top = want;
}

function placeRingLayer(doc, win, lanes, measure, timerBox = null, { panelOpen = true, bossBox = null } = {}) {
  const layer = doc.getElementById('phone-ring-layer');
  if (!layer) { setWaitingPill(doc, null); return null; }
  const clear = () => { for (const k of ['top', 'left', 'transform']) if (layer.style[k]) layer.style[k] = ''; };
  // A ringing banner (not the hold or waiting pill) steps aside while any panel or minigame is open.
  // The ringer owns the call: the ringtone and the nudges run on, and the next pass after the panel
  // closes shows the banner again only if the ringer still has it in the layer (an answered,
  // declined or missed call took it out of the layer, so nothing comes back).
  // A minigame that yields to a call (the launch device) keeps the banner: Answer closes it for the
  // call, so the banner stays up and tappable, placed over it as over any minigame.
  const call = layer.querySelector('.incoming-call');
  const ringing = !!call && !call.classList.contains('incoming-call-hold');
  if (ringing && panelOpenIn(doc, win) && !yieldingMinigameOnly(doc, win)) {
    clear();
    // Focus on the banner's button would drop to <body> when the layer hides: hand it to the panel
    const focused = doc.activeElement;
    layer.style.display = 'none';
    setWaitingPill(doc, (call.querySelector('.incoming-call-name')?.textContent || '').trim());
    if (focused && layer.contains(focused)) {
      const target = doc.querySelector('.minigame-container button:not(.minigame-close-button):not([disabled]), .minigame-container [tabindex="0"]')
        || doc.querySelector('.minigame-container .minigame-close-button');
      try { (target || focused).blur?.(); target?.focus?.(); } catch (e) { /* cosmetic */ }
    }
    return null;
  }
  if (layer.style.display) layer.style.display = '';
  setWaitingPill(doc, null);
  // Only a banner over a minigame needs placing; the tutorial step panel has its own spot (CSS)
  if (!shownRect(layer.querySelector('.incoming-call')) || layer.classList.contains('under-tutorial')) { clear(); return null; }
  // A phone conversation makes room under the CSS spot (makeRingRoom), so the banner or pill stays there
  if (phoneTalkOpen(doc, win)) { clear(); return { name: 'default', box: boxOf(layer.getBoundingClientRect()) }; }
  const mg = measure();
  clear();                                   // measure the banner where the CSS puts it
  const box = layer.getBoundingClientRect();
  const size = { width: box.width, height: box.height };
  const under = panelOpen ? null : ringUnderTopBar({ vh: win.innerHeight, size, home: box, blocks: [timerBox, bossBox] });
  const spot = under || ringLayerSpot({ vw: win.innerWidth, vh: win.innerHeight, size,
    titles: mg.titles, controls: panelOpen && timerBox ? [...mg.controls, timerBox] : mg.controls, reading: mg.reading, avoid: mg.figures, frame: mg.frame, lane: lanes.notify });
  // The banner's box once placed, for the toasts to keep clear of
  spot.box = spot.name === 'default' ? boxOf(box)
    : { left: spot.left, top: spot.top, right: spot.left + box.width, bottom: spot.top + box.height };
  if (spot.name === 'default') return spot;
  layer.style.transform = 'none';
  setPx(layer, 'top', spot.top);
  setPx(layer, 'left', spot.left);
  return spot;
}

/**
 * The open panels' headers with the boxes of what is drawn in each: the words themselves (a heading's
 * own box runs the full width) and its buttons and pictures. For timerSpot's `bars`. Only the last
 * shown container's: a header under another panel is no place for the timer.
 */
function headerBars(doc, xs = []) {
  const bars = [];
  const top = [...doc.querySelectorAll('.minigame-container')].filter(shownRect).pop();
  if (!top) return bars;
  for (const el of top.querySelectorAll('.minigame-header, .console-titlebar')) {
    const r = shownRect(el);
    if (!r) continue;
    const used = [...xs];
    const walk = doc.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */);
    const range = doc.createRange();
    if (!range.getClientRects) return [];
    while (walk.nextNode()) {
      if (!walk.currentNode.data.trim()) continue;
      range.selectNodeContents(walk.currentNode);
      for (const t of range.getClientRects()) if (t.width > 0 && t.height > 0) used.push(boxOf(t));
    }
    for (const c of el.querySelectorAll('button, input, select, a, img, svg, canvas')) { const b = shownRect(c); if (b) used.push(boxOf(b)); }
    bars.push({ ...boxOf(r), used });
  }
  return bars;
}

/**
 * The scenario countdown over an open panel (timerSpot). The inline placement is cleared first and
 * the box measured where the CSS puts it, as placeHearts does, so the answer never depends on the
 * last pass. A moved timer carries data-hud-away so measureHud leaves it out of the top bar.
 * Runs before measureHud. `panelOpen` is false when nothing is open: the timer goes home.
 * @returns {{name:string, top:number, left:number, box:object}|null} the spot when moved away, else null
 */
function placeTimer(doc, win, measure, panelOpen) {
  const el = doc.querySelector(TIMER);
  const panel = doc.querySelector('.objectives-panel');
  if (!el) { setSheetClockRoom(panel, ''); setBarStrip(doc, false); return null; }
  const home = () => {
    for (const k of ['top', 'left', 'transform', 'maxWidth', 'width', 'pointerEvents', 'zIndex']) if (el.style[k]) el.style[k] = '';
    if (el.classList.contains(TIMER_LINE_CLASS)) el.classList.remove(TIMER_LINE_CLASS);
    if (el.hasAttribute(TIMER_AWAY_ATTR)) el.removeAttribute(TIMER_AWAY_ATTR);
  };
  home();
  const hidden = el.classList.contains('hidden') || !shownRect(el);
  if (!hidden && !panelOpen) {
    const strip = placeTimerStrip(doc, win, el, panel);
    if (strip) return strip;
    return placeTimerBySheet(win, el, panel);
  }
  setBarStrip(doc, false);
  setSheetClockRoom(panel, '');
  if (hidden) return null;
  const mg = measure();
  const box = el.getBoundingClientRect();
  // The phone's game container fills the screen; the phone itself is the box to stand beside.
  // The other top-bar pieces sit under the container's backdrop while a panel is open, so they
  // are not blockers.
  const ph = shownRect(doc.querySelector(PHONE_FRAME));
  const z = zoomOf(el);
  // Compact screens already have their own one-line form docked at the top edge (css/hud.css)
  const lineAt = isCompactViewport(win.innerWidth, win.innerHeight) ? null : (mw) => {
    el.classList.add(TIMER_LINE_CLASS);
    const size = timerSizeAt(el, mw === null ? win.innerWidth : mw * z);
    el.classList.remove(TIMER_LINE_CLASS);
    return size;
  };
  const spot = timerSpot({ vw: win.innerWidth, vh: win.innerHeight, size: { width: box.width, height: box.height },
    home: { left: box.left, top: box.top }, frame: ph ? boxOf(ph) : mg.frame, titles: mg.titles, texts: [...(mg.texts || []), ...(mg.reading || [])], controls: mg.controls, bars: headerBars(doc, mg.xs), xs: mg.xs, lineAt,
    sizeAt: (mw) => timerSizeAt(el, mw), narrow: TIMER_NARROW_WIDTHS.map(w => w * z) });
  if (spot.name === 'default') return null;
  el.style.transform = 'none';
  if (spot.name === 'line') el.classList.add(TIMER_LINE_CLASS);
  if (spot.maxWidth) setPx(el, 'maxWidth', spot.name === 'line' ? spot.maxWidth * z : spot.maxWidth);
  else if (spot.name === 'line') setPx(el, 'maxWidth', win.innerWidth);
  setPx(el, 'top', spot.top);
  setPx(el, 'left', spot.left);
  el.setAttribute(TIMER_AWAY_ATTR, spot.name);
  const w = spot.width || box.width;
  const h = spot.height || box.height;
  return { ...spot, box: { left: spot.left, top: spot.top, right: spot.left + w, bottom: spot.top + h } };
}

// The confirms the countdown is drawn above on a phone (css/hud.css, z-index 3001): not signs, HMI popups
// or the ending check, which it stays under
const LIFTED_OVER_CONFIRM = '.game-confirm-overlay:not(.game-display-overlay):not(.ending-check-overlay)';
export const CONFIRM_CLOCK_EDGE = 2;     // px kept from the screen's edge over a confirm
export const CONFIRM_CLOCK_MARGIN = 2;   // px kept round the confirm's text, buttons and X
export const TIMER_Z = 1600;             // the countdown's own layer (css/hud.css), under a confirm

/**
 * Where the countdown stands over an open confirm: where it already is when that clears the confirm's
 * text, buttons and X. Otherwise the first clear place of: slid left past the X on the same line, above
 * the confirm, below it, slid left at the screen's top edge, and in the gap left of its button (a small
 * phone held sideways, which the confirm fills).
 * Boxes in screen px.
 * @param {{vw:number, vh:number, box:object, dialog:object, parts:Array, xs:Array}} a `parts` holds the
 *   text and the buttons, `xs` the X
 * @returns {{left:number, top:number}|'under'|null} the new spot; null when it is clear where it is; 'under'
 *   when nowhere is clear
 */
export function confirmClockSpot({ vw, vh, box, dialog, parts, xs }) {
  const w = box.right - box.left;
  const h = box.bottom - box.top;
  const m = CONFIRM_CLOCK_MARGIN;
  const all = [...parts, ...xs];
  const clear = (l, t) => !all.some(overlaps(l, t, w, h, m));
  if (clear(box.left, box.top)) return null;
  const row = parts.reduce((a, p) => (a && a.bottom >= p.bottom ? a : p), null) || dialog;
  // Whole px, rounded away from the X
  const besideX = Math.floor(Math.min(box.left, ...xs.map(x => x.left - m - w)));
  for (const [left, top] of [
    [besideX, box.top],
    [box.left, Math.floor(dialog.top - m - h)],
    [box.left, Math.ceil(dialog.bottom + m)],
    [besideX, CONFIRM_CLOCK_EDGE],
    // Under the start of the text, level with the button row
    [Math.ceil(Math.min(dialog.right, ...parts.map(p => p.left))), Math.round((row.top + row.bottom - h) / 2)],
  ]) {
    if (left < CONFIRM_CLOCK_EDGE || left + w > vw - CONFIRM_CLOCK_EDGE
      || top < CONFIRM_CLOCK_EDGE || top + h > vh - CONFIRM_CLOCK_EDGE) continue;
    if (clear(left, top)) return { left, top };
  }
  return 'under';
}

/**
 * On a phone the countdown is drawn above a confirm, so the player sees the stakes while deciding. A tall
 * confirm (sis02's "Disconnect cable" at 844x390) reaches up into the top bar, where the clock covered
 * its X: the clock then moves clear of the X, the words and the buttons. With no room for that
 * at all it goes under this confirm, so the way out always shows. Runs on whatever placeTimer chose, which
 * starts from the CSS home each pass, so closing the confirm puts the clock back.
 * @returns {object|null} placeTimer's answer, with the new spot when it had to move; its name stays (the
 *   strip's pill room goes by it), and is 'confirm' when placeTimer had left the clock at home
 */
function clearOfConfirm(doc, win, place) {
  const vw = win.innerWidth;
  const vh = win.innerHeight;
  if (!isCompactViewport(vw, vh)) return place;
  const el = doc.querySelector(TIMER);
  const overlay = [...doc.querySelectorAll(LIFTED_OVER_CONFIRM)].filter(shownRect).pop();
  const dialog = overlay && shownRect(overlay.querySelector('.game-confirm-dialog'));
  const now = dialog && el && !el.classList.contains('hidden') ? shownRect(el) : null;
  if (!now) return place;
  const boxesOf = sel => [...overlay.querySelectorAll(sel)].map(shownRect).filter(Boolean).map(boxOf);
  const spot = confirmClockSpot({ vw, vh, box: boxOf(now), dialog: boxOf(dialog),
    parts: boxesOf('.game-confirm-message, .game-confirm-buttons button'), xs: boxesOf('.game-modal-close') });
  if (!spot) return place;
  if (spot === 'under') { el.style.zIndex = String(TIMER_Z); return place; }
  el.style.transform = 'none';
  setPx(el, 'top', spot.top);
  setPx(el, 'left', spot.left);
  // Low on the screen it is no longer part of the top bar, whatever it was beside (measureHud)
  if (!place || spot.top > vh / 2) el.setAttribute(TIMER_AWAY_ATTR, 'confirm');
  return { name: 'confirm', ...place, ...spot,
    box: { left: spot.left, top: spot.top, right: spot.left + now.width, bottom: spot.top + now.height } };
}

/**
 * The countdown's box at a narrower cap (screen px), for timerSpot's `sizeAt`: the label wraps, and a
 * clock that would wrap or spill too ("72 h left" on two lines) makes it null. So does a label cut
 * short: the compact one-line countdown's label is nowrap with an ellipsis, or a two-line clamp
 * (css/hud.css), and narrowed it would read "NOTIFY OF..." (review R1 m1). Leaves the cap off.
 * Answers are kept per element for the same words, zoom, classes (its own and the body's) and viewport, so a pass with a panel
 * open does not force up to four layouts each time (review R1 m6).
 */
export function timerSizeAt(el, maxWidth) {
  const win = el.ownerDocument?.defaultView;
  const key = [el.textContent, el.className, el.ownerDocument?.body?.className, zoomOf(el), win?.innerWidth, win?.innerHeight].join('|');
  if (el._sizeAtKey !== key) { el._sizeAtKey = key; el._sizeAt = new Map(); }
  if (el._sizeAt.has(maxWidth)) return el._sizeAt.get(maxWidth);
  const clocks = [...el.querySelectorAll('.scenario-timer-clock')];
  const labels = [...el.querySelectorAll('.scenario-timer-label')];
  const before = clocks.map(c => c.getBoundingClientRect().height);
  setPx(el, 'maxWidth', maxWidth);
  const r = el.getBoundingClientRect();
  const whole = c => c.scrollWidth <= c.clientWidth + 1;
  const ok = whole(el)
    && clocks.every((c, i) => c.getBoundingClientRect().height <= before[i] + 1 && whole(c))
    && labels.every(c => whole(c) && c.scrollHeight <= c.clientHeight + 1);
  el.style.maxWidth = '';
  const out = ok && r.width > 0 && r.height > 0 ? { width: r.width, height: r.height } : null;
  el._sizeAt.set(maxWidth, out);
  return out;
}

// Held sideways on a short phone (pi1 fight view, layout item 1) the countdown is a slim strip in the top
// bar, between the folded objectives pill and the menu buttons, instead of a box over the middle of the
// screen (top 92, centred) where the camera keeps the player and whoever they face. Screen px at zoom 1.
export const BAR_STRIP = 'hud-bar-strip';   // body class, css/hud.css
export const STRIP_MAX_WIDTH = 240;
export const STRIP_MIN_WIDTH = 120;         // less than this beside the pill: the CSS home instead
export const STRIP_PILL_MIN = 176;          // the pill keeps its count and a few characters
export const STRIP_PILL_MAX = 480;          // the folded pill's CSS cap (css/objectives.css)
export const STRIP_STEP = 16;               // the width moves in steps, so a new label or digit does not shift the pill
// A bar's revealed code (progressBar.revealText, one line, Press Start 2P: each character 1em wide) is
// read whole: the strip asks for its width, past STRIP_MAX_WIDTH where the pill can spare it. Where
// it cannot (568 px wide), the reveal steps down to 7px and the strip's side padding to 4px
// (STRIP_TIGHT, css/hud.css). Screen px at zoom 1.
export const STRIP_REVEAL_CHAR = 8;
export const STRIP_CHROME = 20;             // a 2px border and 8px padding each side
export const STRIP_TIGHT = 'scenario-timer--strip-tight';

function setBarStrip(doc, on) {
  const b = doc.body;
  if (b && b.classList.contains(BAR_STRIP) !== on) b.classList.toggle(BAR_STRIP, on);
}

/**
 * Where the strip goes, from the pill's box and the menu buttons' left edge (screen px). Pure.
 * `natural` is the box's width with the strip styles on and `maxWidth` applied. The pill keeps at
 * least STRIP_PILL_MIN; the strip is centred in the gap between the pill's widest right edge (up to
 * its 480 cap) and the buttons, 8 px clear of each.
 * @returns {{maxWidth:number}|{maxWidth:number,width:number,left:number,top:number,pillEdge:number}|null}
 *   null: no room (below STRIP_MIN_WIDTH); without `natural`, only the maxWidth to measure at
 */
export function stripSpot({ vw, pill, menuLeft = null, z = 1, pillZ = z, natural = null, want = null, gap = LANE_GAP } = {}) {
  const right = Number.isFinite(menuLeft) && menuLeft < vw ? menuLeft : vw - SIDE_GUTTER + gap;
  const edge = right - gap;
  const step = STRIP_STEP * z;
  const up = (w) => Math.ceil(w / step - 0.01) * step;
  // `want`: the width a revealed code needs whole, which may pass STRIP_MAX_WIDTH
  const cap = Number.isFinite(want) ? Math.max(STRIP_MAX_WIDTH * z, up(want)) : STRIP_MAX_WIDTH * z;
  const maxWidth = Math.floor(Math.min(cap, edge - (pill.left + STRIP_PILL_MIN * pillZ) - gap));
  if (maxWidth < STRIP_MIN_WIDTH * z) return null;
  if (!Number.isFinite(natural)) return { maxWidth };
  const need = Number.isFinite(want) ? Math.max(natural, want) : natural;
  const width = Math.min(maxWidth, Math.max(STRIP_MIN_WIDTH * z, up(need)));
  const pillRight = pill.left + Math.min(STRIP_PILL_MAX * pillZ, edge - width - gap - pill.left);
  const left = Math.round(pillRight + (right - pillRight - width) / 2);
  return { maxWidth, width: Math.round(width), left, top: Math.round(pill.top), pillEdge: left };
}

/** The strip, when held sideways and short with the pill folded and no doom bar; else the class is cleared. */
function placeTimerStrip(doc, win, el, panel) {
  const vw = win.innerWidth;
  const vh = win.innerHeight;
  const pr = panel && !panel.classList.contains('objectives-sheet') ? shownRect(panel) : null;
  const ok = pr && isCompactViewport(vw, vh) && vw > vh && vh <= COMPACT_MAX_HEIGHT && !doc.querySelector('.doom-bar--on');
  let menuLeft = null;
  if (ok) {
    for (const sel of ['#music-widget-btn-anchor', '#toggle-buttons-container']) {
      const r = shownRect(doc.querySelector(sel));
      if (r && r.top < vh / 2 && (r.left + r.right) / 2 > vw / 2) menuLeft = Math.min(menuLeft ?? vw, r.left);
    }
  }
  const z = zoomOf(el);
  // The longest revealed code (dots until revealed, so the width holds from the start)
  let chars = 0;
  for (const r of el.querySelectorAll('.scenario-timer-bar-reveal')) chars = Math.max(chars, Array.from(r.textContent || '').length);
  const want = chars ? (chars * STRIP_REVEAL_CHAR + STRIP_CHROME) * z : null;
  const args = ok ? { vw, pill: pr, menuLeft, z, pillZ: zoomOf(panel), want } : null;
  const room = args ? stripSpot(args) : null;
  const setTight = (on) => { if (el.classList.contains(STRIP_TIGHT) !== on) el.classList.toggle(STRIP_TIGHT, on); };
  if (!room) { setTight(false); setBarStrip(doc, false); return null; }
  setBarStrip(doc, true);
  setPx(el, 'maxWidth', room.maxWidth);
  const spot = stripSpot({ ...args, natural: el.getBoundingClientRect().width });
  // Still too narrow for the code at 8px: one font step down. Decided from the character count, so it cannot flap
  setTight(!!want && spot.width < want);
  const h = el.getBoundingClientRect().height;
  setPx(el, 'width', spot.width);
  el.style.transform = 'none';
  setPx(el, 'top', spot.top);
  setPx(el, 'left', spot.left);
  el.setAttribute(TIMER_AWAY_ATTR, 'strip');
  return { name: 'strip', top: spot.top, left: spot.left, pillEdge: spot.pillEdge,
    box: { left: spot.left, top: spot.top, right: spot.left + spot.width, bottom: spot.top + h } };
}

/** The lowest bottom edge (screen px) of the music and menu buttons in the top right quarter, or null. */
function menuButtonsBottom(doc, vw, vh) {
  let bottom = null;
  for (const sel of ['#music-widget-btn-anchor', '#hud-torch-button', '#toggle-buttons-container']) {
    const r = shownRect(doc?.querySelector(sel));
    if (r && r.top < vh / 2 && (r.left + r.right) / 2 > vw / 2) bottom = Math.max(bottom ?? r.bottom, r.bottom);
  }
  return bottom;
}

// The narrowest (screen px) the objectives sheet may get to make room for the countdown beside it
export const SHEET_MIN_WIDTH = 320;
const SHEET_CLOCK_MAX_WIDTH = 240;   // beside the sheet a longer label wraps (screen px)
const SHEET_CLOCK_MIN_WIDTH = 170;   // a short label and the digits in a themed frame
const SHEET_CLOCK_ROOM = '--sheet-clock-room';   // read by .objectives-sheet's width (css/objectives.css)

/** Set or remove the room the sheet leaves for the countdown, only on a change: the sheet's size is observed. */
function setSheetClockRoom(panel, value) {
  if (!panel || panel.style.getPropertyValue(SHEET_CLOCK_ROOM) === value) return;
  if (value) panel.style.setProperty(SHEET_CLOCK_ROOM, value);
  else panel.style.removeProperty(SHEET_CLOCK_ROOM);
}

/**
 * A phone's open objectives sheet (.objectives-sheet, compact layouts only): neither it nor the
 * countdown covers the other's text (phone sweep F10). Held sideways (short and wide), the countdown
 * stands to the sheet's right, under the music and menu buttons (level with the sheet's top when there
 * are none), and the sheet narrows for it: under the sheet it left the lanes no height. Otherwise, or when the sheet would get narrower than SHEET_MIN_WIDTH, it goes
 * below, centred as the CSS has it; a sheet too tall for that leaves it at the bottom edge.
 */
function placeTimerBySheet(win, el, panel) {
  const sheet = panel?.classList.contains('objectives-sheet') ? shownRect(panel) : null;
  if (!sheet) { setSheetClockRoom(panel, ''); return null; }
  const vw = win.innerWidth;
  const vh = win.innerHeight;
  // The sheet's 16px margins are inside its zoom, so the countdown keeps the same one
  const margin = SIDE_GUTTER * zoomOf(panel);
  const most = Math.min(SHEET_CLOCK_MAX_WIDTH, vw - 2 * margin - LANE_GAP - SHEET_MIN_WIDTH);
  const beside = vh <= COMPACT_MAX_HEIGHT && vw > vh && most >= SHEET_CLOCK_MIN_WIDTH;
  if (beside) setPx(el, 'maxWidth', most);        // measured with its label wrapped
  const box = el.getBoundingClientRect();
  if (beside && box.width <= most + 1) {
    setSheetClockRoom(panel, `${Math.ceil((box.width + LANE_GAP) / zoomOf(panel))}px`);
    // Under the music and menu buttons, never over them (they stay tappable); level with the sheet without them.
    // A box too tall for that (a large HUD zoom, a wrapped label) rises back over the buttons, no higher than the
    // sheet's top, rather than reach down over the dock (Block, Punch, the inventory's right end).
    const below = menuButtonsBottom(el.ownerDocument, vw, vh);
    const under = below === null ? -Infinity : below + LANE_GAP;
    const lowest = dockTopOf(el.ownerDocument, vh) - LANE_GAP - box.height;
    const top = Math.round(Math.max(sheet.top, Math.min(under, lowest)));
    const left = Math.round(vw - margin - box.width);
    el.style.transform = 'none';
    setPx(el, 'top', top);
    setPx(el, 'left', left);
    el.setAttribute(TIMER_AWAY_ATTR, 'sheet');
    return { name: 'sheet', top, left, box: { left, top, right: left + box.width, bottom: top + box.height } };
  }
  if (el.style.maxWidth) el.style.maxWidth = '';
  setSheetClockRoom(panel, '');
  const under = el.getBoundingClientRect();
  const top = Math.round(Math.min(sheet.bottom + 4, vh - under.height));
  if (top <= under.top) return null;
  setPx(el, 'top', top);
  el.setAttribute(TIMER_AWAY_ATTR, 'sheet');
  return { name: 'sheet', top, left: under.left, box: { left: under.left, top, right: under.right, bottom: top + under.height } };
}

// A phone held sideways with the objectives sheet open (and no fight, whose column has its own limits):
// the sheet left the notify lane about one line of a phone text, and the lane clipped the rest mid-line
// (ph07). The text shows as many whole lines as the lane budget holds, SHEET_TEXT_LINES_MAX at most
// (css/npc-barks.css reads --sheet-text-lines; Open shows the rest), and while a text is up the sheet gives
// way (--sheet-max-h, css/objectives.css) so that SHEET_TEXT_LINES_WANT lines fit, down to SHEET_MIN_HEIGHT.
// Both answers come from the card's frame, its tallest other part and its line height, which do not depend
// on how many lines show, and from the dock and the other top-bar members: no answer feeds its own input.
export const SHEET_TEXT_LINES_VAR = '--sheet-text-lines';
export const SHEET_MAX_H_VAR = '--sheet-max-h';
export const SHEET_TEXT_LINES_WANT = 2;
export const SHEET_TEXT_LINES_MAX = 4;
export const SHEET_MIN_HEIGHT = 96;   // the header and one row (px before the zoom)

/**
 * How many whole lines fit: the most n (1 to max) with frame + max(floor, n * lineH) + gap within budget,
 * as the lanes count a member (its height and one LANE_GAP). 1 when none does; null when the inputs are unusable. Pure.
 */
export function sheetTextLines({ budget, frame, floor = 0, lineH, max = SHEET_TEXT_LINES_MAX, gap = LANE_GAP }) {
  if (![budget, frame, floor, lineH].every(Number.isFinite) || lineH <= 0 || frame < 0) return null;
  let n = Math.max(1, Math.floor(max));
  while (n > 1 && frame + Math.max(floor, Math.ceil(n * lineH)) + gap > budget) n--;
  return n;
}

/**
 * The sheet's bottom edge (screen px) that leaves the lanes a budget of `need` (see computeLanes), never
 * above `floorBottom` (the sheet's least height, or another top-bar member already lower). Pure.
 */
export function sheetBottomFor({ need, dockTop, vh, floorBottom, share = LANE_BUDGET.short, gap = LANE_GAP }) {
  const dock = Number.isFinite(dockTop) ? Math.min(dockTop, vh) : vh;
  const messageBottomY = Math.round(dock - gap);
  // floor(free * share) >= need, with free = messageBottomY - round(bottom + gap); 1 px for the rounding
  const free = Math.ceil(need / share) + 1;
  return Math.max(floorBottom, messageBottomY - free - gap);
}

function setStyleVar(el, prop, want) {
  if (!el?.style?.getPropertyValue || el.style.getPropertyValue(prop) === want) return;
  if (want) el.style.setProperty(prop, want); else el.style.removeProperty(prop);
}

/** The newest shown phone text's frame, tallest other part and line height, without the zoom; kept on the host. */
function phoneCardMetrics(host) {
  if (!host) return null;
  const z = zoomOf(host);
  const cards = Array.from(host.querySelectorAll('.npc-bark')).filter(c => !c._removing && !c.classList.contains('hud-lane-yield')).reverse();
  for (const card of cards) {
    const text = card.querySelector('.npc-bark-text');
    if (!shownRect(card) || !text || !shownRect(text)) continue;
    const cs = gcs(card);
    const px = (v) => parseFloat(v) || 0;
    const frame = px(cs.paddingTop) + px(cs.paddingBottom) + px(cs.borderTopWidth) + px(cs.borderBottomWidth);
    const lineH = parseFloat(gcs(text).lineHeight);
    if (!Number.isFinite(lineH) || lineH <= 0) continue;
    // The face, Open and X share the row: a one-line text is as tall as the tallest of them
    let floor = 0;
    for (const part of card.children) {
      if (part === text) continue;
      const r = shownRect(part);
      if (!r) continue;
      const ps = gcs(part);
      floor = Math.max(floor, r.height / z + px(ps.marginTop) + px(ps.marginBottom));
    }
    // Its whole height (a clamp hides the rest, it does not take it away): a shorter text needs no more room
    const lines = text.scrollHeight > 0 ? Math.max(1, Math.round(text.scrollHeight / lineH)) : Infinity;
    host._sheetCard = { frame, floor, lineH, lines };
    break;
  }
  const s = host._sheetCard;
  return s ? { frame: s.frame * z, floor: s.floor * z, lineH: s.lineH * z, lines: s.lines, z } : null;
}

/**
 * Sets SHEET_MAX_H_VAR on the open sheet (written only on a change), or removes it with SHEET_TEXT_LINES_VAR.
 * Only with the countdown beside the sheet or not shown: one under the sheet moves with its bottom edge.
 * @returns {{changed:boolean, card:object|null}} changed: the top bar must be measured again; card: the
 *   phone text's measures for setSheetTextLines (null: nothing to fit)
 */
function fitSheetText(doc, m, { on, timerBox = null } = {}) {
  const panel = doc.querySelector('.objectives-panel');
  const sheet = on && panel?.classList.contains('objectives-sheet') ? shownRect(panel) : null;
  const host = doc.getElementById('npc-bark-container');
  const anyText = !!host && Array.from(host.querySelectorAll('.npc-bark')).some(c => !c._removing);
  const beside = sheet && (!timerBox || timerBox.left >= sheet.right - 1);
  const card = beside && anyText ? phoneCardMetrics(host) : null;
  const before = panel?.style?.getPropertyValue?.(SHEET_MAX_H_VAR) || '';
  if (!card) {
    setStyleVar(panel, SHEET_MAX_H_VAR, '');
    setStyleVar(doc.body, SHEET_TEXT_LINES_VAR, '');
    return { changed: before !== '', card: null };
  }
  const zp = zoomOf(panel);
  // The countdown and the buttons stay where they are: the sheet need not go higher than they reach
  const others = Math.max(timerBox?.bottom || 0, menuButtonsBottom(doc, m.vw, m.vh) || 0);
  const want = card.frame + Math.max(card.floor, Math.ceil(Math.min(SHEET_TEXT_LINES_WANT, card.lines) * card.lineH)) + LANE_GAP;
  const bottom = sheetBottomFor({ need: want, dockTop: m.dockTop, vh: m.vh, share: laneBudgetShare(m),
    floorBottom: Math.max(others, sheet.top + SHEET_MIN_HEIGHT * zp) });
  const height = bottom - sheet.top;
  // Below the CSS cap only; at or above it the sheet keeps its own height. The cap is 50vh inside the sheet's
  // zoom, which scales vh too: on screen it is half the height times the zoom.
  setStyleVar(panel, SHEET_MAX_H_VAR, height < (m.vh / 2) * zp ? `${Math.floor(height / zp)}px` : '');
  return { changed: (panel.style.getPropertyValue(SHEET_MAX_H_VAR) || '') !== before, card };
}

/**
 * The line limit from the lane budget, measured after the sheet gave way (fitSheetText). When not even one
 * line fits, the newest text steps aside (applyLanesPass, decide) rather than show cut. A text that has
 * stepped aside counts at no more than its height at this limit, so it comes back as soon as that fits
 * (the countdown gone, the sheet closed, a smaller zoom): a height measured at more lines would keep it away.
 */
function setSheetTextLines(doc, m, card) {
  if (!card) { setStyleVar(doc.body, SHEET_TEXT_LINES_VAR, ''); return; }
  const L = computeLanes(m);
  const budget = Math.floor(Math.max(0, (m.vh - L.message.bottom) - L.notify.top) * laneBudgetShare(m));
  const n = sheetTextLines({ budget, frame: card.frame, floor: card.floor, lineH: card.lineH });
  setStyleVar(doc.body, SHEET_TEXT_LINES_VAR, n === null ? '' : String(n));
  if (n === null) return;
  const most = card.frame + Math.max(card.floor, Math.ceil(Math.min(n, card.lines) * card.lineH));
  const host = doc.getElementById('npc-bark-container');
  for (const el of host ? host.querySelectorAll('.npc-bark.hud-lane-yield') : []) {
    if (el._laneH > most) el._laneH = most;
  }
}

// ------------------------------------------------- the toast block over an open panel

/** A minigame (not ending) or a workstation popup is open: overlay-open.js fullScreenPanelOpen. */
function panelOpenIn(doc, win) {
  const m = win.MinigameFramework?.currentMinigame;
  if (m && !m._ending) return true;
  return POPUP_ROOTS.some((sel) => {
    const el = doc.querySelector(sel);
    return !!el && !!el.style && el.style.display !== '' && el.style.display !== 'none';
  });
}

/**
 * When the open minigame opened: the newest stamp (stampPopupOpen, set by the lanes' body observer as a
 * `.minigame-container` is added) on a shown one. 0 when not known (a workstation popup, a container
 * the page supplied): no toast counts as up before it, and the placing over it is as it was.
 */
function panelOpenedAt(doc) {
  let at = 0;
  // Not querySelectorAll: that is the panel measure's own query, counted once per relayout in tests
  for (const mg of doc.getElementsByClassName('minigame-container')) {
    if (typeof mg._hudOpenedAt === 'number' && shownRect(mg)) at = Math.max(at, mg._hudOpenedAt);
  }
  return at;
}

/**
 * The open minigame's text the player reads (a note's lines, a form's labels), as boxes: every shown
 * element with text of its own. Only measured for a toast up from before the panel (placeNotifyBlock).
 */
function panelReading(doc) {
  const out = [];
  for (const mg of doc.getElementsByClassName('minigame-container')) {
    if (!shownRect(mg)) continue;
    for (const el of mg.querySelectorAll('*')) {
      if (!Array.from(el.childNodes).some(c => c.nodeType === 3 && c.textContent.trim())) continue;
      const r = shownRect(el);
      if (r) out.push(boxOf(r));
    }
  }
  return out;
}

/**
 * The open panel is a minigame that yields to a call (`yieldsToCall` true, as phone-ringer-dom.js
 * reads it: never a conversation) and no workstation popup is up. The ringing banner shows over it.
 */
function yieldingMinigameOnly(doc, win) {
  const m = win.MinigameFramework?.currentMinigame;
  if (!m || m._ending || m.yieldsToCall !== true) return false;
  if (m._sceneType === 'person-chat' || m._sceneType === 'phone-chat') return false;
  return !POPUP_ROOTS.some((sel) => {
    const el = doc.querySelector(sel);
    return !!el && !!el.style && el.style.display !== '' && el.style.display !== 'none';
  });
}

function phoneOpenIn(doc) {
  return !!shownRect(doc.querySelector('[data-minigame="phone-chat"]'));
}

/**
 * The phone is open on its contact list, not a conversation (as notifications.js phoneListShowing reads it;
 * the DOM decides when the minigame has no ui yet). Toasts keep off its rows where they can (toastSpot listRows).
 */
export function phoneListIn(doc, win) {
  const m = win.MinigameFramework?.currentMinigame;
  if (!m || m._ending || m._sceneType !== 'phone-chat') return false;
  const view = m.ui?.getCurrentView?.();
  if (view) return view === 'contact-list';
  return !!shownRect(doc.querySelector('[data-minigame="phone-chat"] .contact-item'));
}

/**
 * A countdown text (`.npc-bark--over-minigame`, not leaving) is up over an open minigame, so the
 * phone texts are placed with the toast block. False while a person-chat, title screen or forced
 * scene covers texts (`minigame-covers-texts`): the text is under that scene.
 */
function barkOverMinigame(doc, win) {
  const cl = doc.body?.classList;
  if (!cl?.contains('minigame-holds-barks') || cl.contains('minigame-covers-texts') || !panelOpenIn(doc, win)) return false;
  return Array.from(doc.querySelectorAll('#npc-bark-container .npc-bark--over-minigame')).some(b => !b._removing);
}

const KIT_GAP = 8;   // under the kit's print picture, and round its X

/**
 * The open fingerprint kit's root while a speech line marked overMinigame is up over it, else null.
 * barkOverMinigame above is about phone texts only.
 */
function kitUnderSpeech(doc, speechEl) {
  const cl = doc.body?.classList;
  if (!speechEl || !cl?.contains('minigame-holds-barks') || cl.contains('minigame-covers-texts')) return null;
  if (!speechEl.querySelector('.npc-bark--over-minigame')) return null;
  const root = doc.querySelector('.minigame-container[data-minigame="dusting"] .dusting-root');
  return shownRect(root) ? root : null;
}

/**
 * Where that line goes on the fingerprint kit (its usual place lies over the kit's choices); returns its box.
 * Wide screens: under the print picture, at the picture's width; a step with no room there puts it over the
 * step row, right of the title's words. Small screens: over the step row, growing up over the title.
 * Always left of the X, and nothing under either place can be pressed.
 */
function placeKitSpeech(speech, root, vw) {
  const doc = root.ownerDocument;
  const mg = root.closest('.minigame-container');
  const rectOf = (sel) => shownRect(root.querySelector(sel));
  const place = (left, width) => {
    speech.style.position = 'fixed';
    speech.style.bottom = 'auto';
    setPx(speech, 'left', left);
    setPx(speech, 'width', width);
    speech.style.maxHeight = 'none';
    return Math.ceil(speechContentOf(speech));
  };
  const at = (top, left, width, h) => {
    setPx(speech, 'top', top);
    setPx(speech, 'maxHeight', h);
    speech.style.overflow = 'hidden';
    speech.dataset.lane = 'message';
    return { left, top, right: left + width, bottom: top + h };
  };
  const wide = vw > 760 && !root.classList.contains('dusting-short');
  const stage = rectOf('.dusting-stage');
  if (wide && stage) {
    const picture = rectOf('.dusting-canvas') || stage;
    const h = place(picture.left, picture.width);
    // Free down to the first full-width row under the two columns, or the foot of the scrolling body
    const below = Array.from(root.querySelectorAll('.dusting-main ~ *'), shownRect)
      .filter(r => r && r.height > 2).map(r => r.top);
    const limit = Math.min(rectOf('.dusting-body')?.bottom ?? Infinity, ...below);
    const top = stage.bottom + KIT_GAP;
    if (top + h <= limit) return at(top, picture.left, picture.width, h);
  }
  const frame = root.getBoundingClientRect();
  const steps = rectOf('.dusting-steps') || frame;
  const x = shownRect(mg?.querySelector('.minigame-close-button'));
  const right = Math.min(frame.right, x ? x.left : frame.right) - KIT_GAP;
  let left = frame.left + KIT_GAP;
  // Wide screens have width to spare beside the title's words, so those stay readable too
  const object = root.querySelector('.dusting-object');
  if (wide && object) {
    const words = doc.createRange();
    words.selectNodeContents(object);
    left = Math.max(left, words.getBoundingClientRect().right + KIT_GAP);
  }
  const h = place(left, right - left);
  return at(Math.max(0, steps.bottom - h), left, right - left, h);
}

/**
 * An element's height (screen px) laid out at screen width `w`: a clone inside a hidden host
 * with the zoom `z` of the element's container, so the answer is in screen px as the boxes are.
 * The host goes on `body`, never inside a lane container (it would add to the lane sums).
 */
const MEASURE_HOST_ATTR = 'data-hud-measure';
const isMeasureHost = (n) => n?.nodeType === 1 && n.hasAttribute?.(MEASURE_HOST_ATTR);

function cloneHeightAt(doc, el, w, z, { keepId = false, fontFrom = null } = {}) {
  const body = doc.body;
  if (!body?.appendChild) return 0;
  const host = doc.createElement('div');
  host.style.cssText = 'position: fixed; left: -9000px; top: 0; visibility: hidden; pointer-events: none;';
  host.style.zoom = String(z);
  host.setAttribute(MEASURE_HOST_ATTR, '1');   // the lanes' own body observer ignores it
  if (fontFrom) {
    const cs = gcs(fontFrom);
    for (const k of ['fontFamily', 'fontSize', 'lineHeight', 'letterSpacing']) if (cs[k]) host.style[k] = cs[k];
  }
  const c = el.cloneNode(true);
  if (!keepId) c.removeAttribute?.('id');
  c.classList.remove('toast-pending', 'hud-lane-yield');
  if (c.classList.contains('notification')) c.classList.add('show', 'placed-over-panel');
  Object.assign(c.style, { position: 'static', transform: 'none', transition: 'none', boxSizing: 'border-box',
    width: `${w / z}px`, maxHeight: 'none', top: 'auto', left: 'auto' });
  host.appendChild(c);
  body.appendChild(host);
  try { return Math.ceil(c.getBoundingClientRect().height || 0); } finally { host.remove(); }
}

// What else changes a clone's height without touching the DOM it copies: the web font arriving
// (the fallback font wraps differently) and a UI theme switch (themed padding and borders)
const renderEnv = (doc) => `${doc.fonts?.status || ''}${doc.documentElement?.dataset?.uiTheme || ''}`;

/** A toast's height at screen width `w`, cached on the toast by width and zoom (its text never changes). */
function toastHeightAt(doc, t, w, z, container) {
  const key = `${w}@${z}#${renderEnv(doc)}@${doc.body?.classList.contains('hud-compact') ? 'c' : 'w'}${doc.body?.classList.contains(TIDE_SHORT_CLASS) ? 't' : ''}`;   // compact and slim (tide) padding differ
  if (!t._hudLaneH) t._hudLaneH = new Map();
  if (!t._hudLaneH.has(key)) {
    // A long drag adds a width per frame (R4 n2). 16 is well above the 5 to 10 keys one pass
    // needs (lane widths x rungs), so a steady screen never misses and a drag re-clones in bursts
    if (t._hudLaneH.size >= 16) t._hudLaneH.clear();
    t._hudLaneH.set(key, cloneHeightAt(doc, t, w, z, { fontFrom: container }));
  }
  return t._hudLaneH.get(key);
}

function clearBlockPlacing(el) {
  for (const k of ['top', 'left', 'right', 'bottom', 'width', 'maxHeight']) if (el.style[k]) el.style[k] = '';
}

// A short viewport with no clear place for the block shows only the newest toast. The older ones
// step aside through the lanes' own yield (class hud-lane-yield, el._onLaneYield: notifications.js
// pauses the countdown and gives the time back, at least TOAST_RESUME_MIN_MS) and carry SHORT_HELD
// so applyLanesPass does not bring them back on its own. DOCK_OVERLAP marks the container and
// toast of a newest toast that is itself too tall: they pass taps through to the dock.
const SHORT_HELD = 'toast-short-held';
const DOCK_OVERLAP = 'toast-dock-overlap';

function holdToast(t) {
  if (t.classList.contains(SHORT_HELD)) return;   // only shown toasts come here, never one aside for another reason
  t.classList.add(SHORT_HELD, 'hud-lane-yield');
  try { t._onLaneYield?.(true); } catch (e) { /* the toast closed meanwhile */ }
}

function releaseToast(t) {
  if (!t.classList.contains(SHORT_HELD)) return;
  t.classList.remove(SHORT_HELD, 'hud-lane-yield');
  t._speechWaiting = false;
  try { t._onLaneYield?.(false); } catch (e) { /* the toast closed meanwhile */ }
}

// The stylesheet gives a toast's action and close buttons pointer-events: auto, so a button lying over
// a dock button would take the tap meant for it. Those buttons (and only those: one above the dock
// stays tappable, or a toast with no timeout could never be closed) get an inline none while it overlaps.
// In a fight on a short phone held sideways (`keepAction`) the action button keeps its taps: the toast is in the
// left column, over the portrait and hearts, never Punch or Block, and a drawn button must work.
const TOAST_BUTTONS = '.notification-action, .notification-close';
const overlapsAny = (r, boxes) => boxes.some(b => r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom);

function setDockOverlap(el, toast, on, dockBoxes = [], keepAction = false) {
  if (on) {
    el.dataset.dockOverlap = '1';
    el.style.pointerEvents = 'none';
    toast.classList.add(DOCK_OVERLAP);
    toast.style.pointerEvents = 'none';
    for (const b of toast.querySelectorAll(TOAST_BUTTONS)) {
      if (keepAction && b.classList.contains('notification-action')) continue;
      const r = b.getBoundingClientRect();
      if (r && r.width > 0 && r.height > 0 && overlapsAny(r, dockBoxes)) { b.dataset.dockPassthrough = '1'; b.style.pointerEvents = 'none'; }
    }
    return;
  }
  if (el.dataset.dockOverlap) { delete el.dataset.dockOverlap; el.style.pointerEvents = ''; }
  // A toast being removed keeps the none removeNotification gave it
  for (const t of el.querySelectorAll(`.${DOCK_OVERLAP}`)) {
    t.classList.remove(DOCK_OVERLAP);
    if (!t._toast?.closing) t.style.pointerEvents = '';
  }
  for (const b of el.querySelectorAll('[data-dock-passthrough]')) {
    delete b.dataset.dockPassthrough;
    if (!b.closest('.notification')?._toast?.closing) b.style.pointerEvents = '';
  }
}

// Held sideways on a short phone, a toast that shown alone would reach the speech line or the caption
// waits (held as above) until the line ends, at most SPEECH_HOLD_MAX_MS for the whole hold: a second
// line straight after the first does not start it again. One relayout timer per hold fires the cap
// when nothing else places the lanes; it is cleared when the hold ends. The toasts in the block when
// a hold ends are marked, so one shown after waiting is not hidden again by the next line.
export const SPEECH_HOLD_MAX_MS = 6000;

function startSpeechHold(el, win, now) {
  if (el._speechHold) return;
  const relayout = () => { try { win.hudLanesRelayout?.(); } catch (e) { /* the lanes re-place on their own frame */ } };
  el._speechHold = { since: now, timer: win.setTimeout(relayout, SPEECH_HOLD_MAX_MS + 16) };
}

function endSpeechHold(el, toasts = []) {
  const hold = el._speechHold;
  if (!hold) return;
  el._speechHold = null;
  try { el.ownerDocument?.defaultView?.clearTimeout(hold.timer); } catch (e) { /* the window is gone */ }
  for (const t of toasts) t._speechHoldDone = true;
}

/** Every held toast shows again and the pass-through ends (the path no longer applies). */
function clearShortHold(el) {
  for (const t of el.querySelectorAll(`.${SHORT_HELD}`)) releaseToast(t);
  setDockOverlap(el, null, false);
}

// A boss fight on a short screen: the top lane under the bar holds one message block of two text lines at
// most (BOSS_SHORT_BUDGET screen px: a two-line toast or speech card, or one line of each).
export const BOSS_SHORT_BUDGET = 46;

/**
 * One toast at a time under the boss bar, the rest held with their countdowns paused (the short-viewport
 * hold; clearShortHold lets them all go when the fight ends). A warning or error shows at once, whatever is
 * up: an ordinary toast it interrupts is held and comes back next, and speech goes under it. Otherwise the
 * one on screen stays until it goes, then the oldest. While a speech line shows (one not drawn on the bar)
 * no held or new ordinary toast starts; one already up stays only if it and the speech both fit the budget.
 */
function holdBossToasts(toastsEl, speechEl, speechH) {
  const all = Array.from(toastsEl.querySelectorAll('.notification')).filter(t => !t.classList.contains('toast-pending'));
  // A toast still animating out keeps its room until it is removed
  const leaving = all.some(t => t._toast?.closing && !t.classList.contains('hud-lane-yield'));
  const live = all.filter(t => !t._toast?.closing);
  const speech = !!speechEl && Array.from(speechEl.querySelectorAll('.npc-bark')).some(c => !c.classList.contains('boss-bar-line')
    && !unseenSpeechCards(speechEl).includes(c));
  const cur = live.find(t => t._bossShown && isLoud(t)) || live.find(isLoud)
    || live.find(t => t._bossShown) || (speech ? null : live[0]) || null;
  let show = leaving ? null : cur;
  if (show && speech && !isLoud(show) && (show.classList.contains('hud-lane-yield') || outerHeightOf(show) + speechH > BOSS_SHORT_BUDGET)) show = null;
  for (const t of live) {
    if (t !== show) {
      // (one already aside for another reason becomes this hold's to bring back)
      holdToast(t);
      continue;
    }
    t._bossShown = true;
    if (!t.classList.contains('hud-lane-yield')) continue;
    t.classList.remove(SHORT_HELD, 'hud-lane-yield');
    try { t._onLaneYield?.(false); } catch (e) { /* the toast closed meanwhile */ }
  }
}

// Speech cards on a phone held sideways. The lane clips what does not fit, so a second long card was cut
// to a sliver while its countdown ran (after a boss KO the cards go back to full size). A card with no
// room now waits, unseen and paused (el._onLaneWait, npc-barks.js), until the card ahead of it goes.
// The first card always has room, so a card too tall on its own still counts down and leaves. A line
// that has stepped aside for a toast (.speech-covered) is unseen too, so it is paused; not under a
// toast that stays until closed, which could keep it waiting for ever.
const SPEECH_WAITING = 'speech-waiting';

/** Waiting cards nobody can see. The first card still there never waits, so it counts at once. */
function unseenSpeechCards(speechEl) {
  const cards = Array.from(speechEl.querySelectorAll('.npc-bark'));
  const first = speechEl.dataset.frozen ? null : cards.find(c => !c._removing);
  return cards.filter(c => c !== first && c.classList.contains(SPEECH_WAITING));
}

/** The speech block's height that the toasts and the lanes keep off, screen px: not the waiting cards'. */
function speechContentOf(speechEl) {
  if (!speechEl) return 0;
  const zoom = zoomOf(speechEl);
  const unseen = unseenSpeechCards(speechEl).reduce((sum, c) => {
    const h = c.getBoundingClientRect().height;
    return h ? sum + h + LANE_GAP * zoom : sum;
  }, 0);
  return Math.max(0, speechEl.scrollHeight * zoom - unseen);
}

/**
 * `top` is the wide screen's stack: SPEECH_TOP_CARDS show and the rest wait, under the same age and
 * card limits, except that a line kept at any age is never closed (_capHeld).
 * `room` is the lane's height in screen px, or null to let every card go. A card never yet seen that has
 * grown stale by the time it is due to be let go is closed instead (el._laneStale, el._laneDrop), and the speech host then keeps its
 * card limit (_capHeld, npc-barks.js). Returns true when which cards are waiting has changed.
 */
function holdSpeechCards(speechEl, room, covered, top = false, frozen = false) {
  if (!speechEl) return false;
  // `frozen` (a panel over the top stack): what is waiting stays waiting, not let out behind it
  if (frozen) speechEl.dataset.frozen = '1';
  else delete speechEl.dataset.frozen;
  if (room === null) delete speechEl.dataset.waits;
  else speechEl.dataset.waits = '1';   // the bark system then closes no card early to make room
  const look = () => Array.from(speechEl.querySelectorAll('.npc-bark'), c => +c.classList.contains(SPEECH_WAITING)).join('');
  const before = look();
  const gap = LANE_GAP * zoomOf(speechEl);
  let used = 0;
  let full = false;
  // The top stack: a line already on screen is not taken back, and a voiced line is never hidden
  // while its voice loads or plays (its audio started when it was drawn). Those take their places first.
  // A line marked to show over a minigame never waits; one the minigame's CSS hides takes no place
  const stays = card => top && !card._removing && gcs(card).display !== 'none'
    && (card.classList.contains('npc-bark--over-minigame') || !!(card._voiceDue || card._voiceHold)
      || (!!card._topSeen && !card.classList.contains(SPEECH_WAITING)));
  let shown = Array.from(speechEl.querySelectorAll('.npc-bark')).filter(stays).length;
  // A line on screen that no longer fits whole (the bag opened under the top stack) waits too, unless
  // it is voiced or over a minigame; the room those need further down is kept for them (`due`)
  const pinned = card => stays(card) && (card.classList.contains('npc-bark--over-minigame') || !!(card._voiceDue || card._voiceHold));
  let due = Array.from(speechEl.querySelectorAll('.npc-bark')).filter(pinned)
    .reduce((sum, card) => sum + card.getBoundingClientRect().height + gap, 0);
  const max = top ? SPEECH_TOP_CARDS : speechEl._maxCards || Infinity;   // the bark system's card limit: one past it waits, room or not
  for (const card of speechEl.querySelectorAll('.npc-bark')) {
    // A line drawn on the boss bar (css/boss-bar.css), or one a minigame hides, takes no room
    const h = card.classList.contains('boss-bar-line') ? 0 : card.getBoundingClientRect().height;
    if (card._removing) { if (h) used += h + gap; continue; }   // still fading, keeps its room
    // Hidden while another line is shown over a minigame (css/npc-barks.css): unseen, so held
    const hidden = gcs(card).display === 'none';
    let wait = false;
    // 1 px: the lane's max-height is rounded. Once one waits, those under it wait too
    let staying = stays(card);
    const kept = pinned(card);
    if (kept) due -= h + gap;
    const short = room !== null && h > 0 && used + due > 0 && used + h + due > room + 1;
    if (staying && !kept && short) { staying = false; shown--; wait = true; }
    else if (!staying && frozen && h && !hidden && card.classList.contains(SPEECH_WAITING)) wait = true;
    else if (!staying && room !== null && h && !hidden) wait = full || shown >= max || short;
    if (!staying && !wait && !hidden) shown++;
    const held = room !== null && (wait || covered || hidden);
    // Stale closes only a card never seen: one partly read resumes its remaining time
    if (!held && card._laneHeld && !card._laneSeen && card._laneStale?.()) { card._laneDrop?.(); continue; }
    if (!held) card._laneSeen = true;
    if (!held && top) card._topSeen = true;   // on screen in the top stack (stays)
    if (room !== null && h && !hidden) { if (!staying) full = wait; if (!wait) used += h + gap; }   // a waiting line takes no room
    if (!hidden || room === null) card.classList.toggle(SPEECH_WAITING, wait);
    if (held === !!card._laneHeld) continue;
    card._laneHeld = held;
    try { card._onLaneWait?.(held); } catch (e) { /* the bark closed meanwhile */ }
  }
  if (top) speechEl.dataset.top = '1';
  else delete speechEl.dataset.top;
  if (room !== null) speechEl._capHeld?.();
  return look() !== before;
}

/** A phone text from a timed message marked urgent (stored as deliverWhileTalking, npc-manager.js). */
function urgentText(win, el) {
  return !!win.npcManager?.timedMessages?.some(m => m.deliverWhileTalking && m.npcId === el._npcId && m.text === el._barkText);
}

/**
 * The notify lane's toasts while a panel is open (toast plan 2.3 to 2.6): one block (the toast
 * container, and the phone-text container under it over the phone) placed by toastSpot, the
 * class `placed-over-panel` on each toast in it while it is away from the lane, and an answer
 * (pendingAnswers) for every toast waiting with `toast-pending`. Runs after the banner is
 * placed. `prev` is the last pass's { away, spot }. Returns the new { away, spot }.
 */
function placeNotifyBlock(doc, win, lanes, measure, prev, ringSpot, timerBox = null, dockTop = null, clueH = 0, dialog = null, bossHold = false) {
  const el = doc.getElementById('notification-container');
  if (!el) return { away: false, spot: null };
  const n = lanes.notify;
  const phoneEl = doc.getElementById('npc-bark-container');
  const toLane = (members) => {
    for (const m of members) {
      if (!m) continue;
      if (prev.away) { setPx(m, 'top', n.top); setPx(m, 'left', n.left); setPx(m, 'width', n.width); m.style.maxHeight = 'none'; }
    }
  };
  const setClass = (on) => {
    for (const t of el.querySelectorAll('.notification')) {
      const want = on.has(t);
      if (t.classList.contains('placed-over-panel') !== want) t.classList.toggle('placed-over-panel', want);
    }
  };
  const answerAll = (answers) => {
    for (const { el: t, answer } of answers) {
      try { t._onReplace?.(answer); } catch (e) { /* the toast went meanwhile */ }
    }
  };
  try {
    const all = Array.from(el.querySelectorAll('.notification'));
    const shownEls = all.filter(t => !t.classList.contains('toast-pending') && !t._toast?.closing && !t.classList.contains('hud-lane-yield'));
    const pendingEls = all.filter(t => t.classList.contains('toast-pending') && !t._toast?.closing);
    const panelOpen = panelOpenIn(doc, win);
    const openedAt = panelOpen ? panelOpenedAt(doc) : 0;
    // "Phone texts ride with the block": the phone is open, or a countdown text is over a minigame
    const overMg = barkOverMinigame(doc, win);
    const phoneOpen = panelOpen && !!phoneEl && (phoneOpenIn(doc) || overMg);
    const z = zoomOf(el);
    const gapOf = (t) => { const mb = parseFloat(gcs(t).marginBottom); return (Number.isFinite(mb) ? mb : 10) * z; };
    const texts = phoneOpen ? Array.from(phoneEl.querySelectorAll('.npc-bark')).filter(b => !b._removing && !b.classList.contains('hud-lane-yield')) : [];
    // Kept on the phone container across passes: keyed by width, zoom and compact flag, and dropped
    // when what the clone renders changes (review R1 M1). The clone copies every child, so the
    // signature reads every child: its text, whether it is leaving or stepped aside, whether its
    // headshot is showing (unhidden on image load, no text change), and the clear-all button.
    const phoneSig = phoneEl
      ? Array.from(phoneEl.children).map(b => [b.textContent, b._removing ? 'r' : '', b.classList.contains('hud-lane-yield') ? 'y' : '',
        b.querySelector?.('.npc-bark-head')?.hidden === false ? 'h' : '', b.style?.display || ''].join('\u0002')).join('\u0001')
        + `|${doc.body?.classList.contains('hud-compact') ? 'c' : 'w'}|${renderEnv(doc)}`
      : '';
    if (phoneEl && phoneEl._hudLaneSig !== phoneSig) { phoneEl._hudLaneSig = phoneSig; phoneEl._hudLaneH = new Map(); }
    const phoneH = (w) => {
      if (!texts.length) return 0;
      const cache = phoneEl._hudLaneH || (phoneEl._hudLaneH = new Map());
      const key = `${w}@${zoomOf(phoneEl)}`;
      if (!cache.has(key)) {
        if (cache.size >= 8) cache.clear();   // a window drag adds a width per frame (R2 n2)
        cache.set(key, cloneHeightAt(doc, phoneEl, w, zoomOf(phoneEl), { keepId: true, fontFrom: phoneEl }));
      }
      return cache.get(key);
    };
    // The toasts' part: heights plus one gap between each pair; the phone texts start one gap below
    const toastsPart = (list, w) => list.reduce((h, t, i) => h + toastHeightAt(doc, t, w, z, el) + (i ? gapOf(t) : 0), 0);
    const heightFor = (list) => (w) => {
      const tp = toastsPart(list, w);
      const ph = phoneH(w);
      return ph ? tp + (list.length ? gapOf(list[list.length - 1]) : 0) + ph : tp;
    };
    // A confirm or read-only popup covers any panel: its boxes decide, and nothing waits on or
    // supersedes for want of room in the dimmed panel
    const mg = panelOpen && !dialog ? measure() : null;
    const banner = ringSpot?.box && shownRect(doc.querySelector('#phone-ring-layer .incoming-call')) ? ringSpot.box : null;
    // The countdown stays readable over an open panel wherever it sits (moved, or at its CSS home
    // when that already clears the panel, backlog 56): a toast that leaves the lane must not land on it.
    const spotArgs = mg ? { vw: win.innerWidth, vh: win.innerHeight, lane: n, z, titles: mg.titles, texts: mg.texts || [], xs: lanes.kitSpeech ? [...mg.xs, lanes.kitSpeech] : mg.xs,
      controls: mg.controls, canvases: mg.canvases, banner, timer: timerBox, listRows: phoneListIn(doc, win) } : null;
    const info = (t) => ({ el: t, type: t._toast?.type, shownAt: t._toast?.shownAt, arrivedAt: t._toast?.arrivedAt, duration: t._toast?.duration });
    const answers = pendingAnswers({ block: shownEls.map(info), pending: pendingEls.map(info), now: Date.now(), panelOpen: panelOpen && !dialog,
      spotFor: (list) => !!toastSpot({ ...spotArgs, heightAt: heightFor(list.map(x => x.el)), clearOnly: true }) });
    // Two warnings shown over the panel with no clear place for both (a panel opened over
    // them): the older goes once it has been up 1.5 s, the warning rule of plan 2.5
    // A pass where the condition no longer holds (the panel closed, room appeared) cancels it.
    const warns = shownEls.filter(t => t._toast?.type === 'warning');
    const superseded = new Set();
    if (spotArgs && warns.length > 1 && !toastSpot({ ...spotArgs, heightAt: heightFor(shownEls), clearOnly: true })) {
      const newest = warns.reduce((a, b) => ((b._toast.shownAt || 0) >= (a._toast.shownAt || 0) ? b : a));
      for (const t of warns) if (t !== newest) superseded.add(t);
    }
    // Every warning that is not waiting hears it, including one that stepped aside (hud-lane-yield)
    // and so is in neither list, or its timer runs on after the panel closes (R2 m1)
    for (const t of all) {
      if (t._toast?.type !== 'warning' || t._toast.pending || t._toast.closing) continue;
      try { t._onSupersede?.(superseded.has(t)); } catch (e) { /* gone */ }
    }
    const stacked = new Set(answers.filter(a => a.answer === 'stack').map(a => a.el));
    const blockEls = all.filter(t => shownEls.includes(t) || stacked.has(t));
    let res = { away: false, spot: null };
    let placed = false;
    let shortHeld = false;
    let whole = false;
    for (const t of all) {
      unclip(t);
    }
    // A confirm or read-only popup: warnings and errors show above it (notifications.css), so the
    // block goes clear of its buttons, inputs and X. When they do not all fit, the newest that does
    // shows and the others wait, countdowns paused, as on a short viewport.
    const loud = dialog ? all.filter(t => isLoud(t) && !t._toast?.closing && !t.classList.contains('toast-pending')) : [];
    if (loud.length) {
      // A short screen's pass-through ends here, or it would stop taps on a toast's X over the popup
      setDockOverlap(el, null, false);
      for (const t of loud) {
        // One aside for a finished-task line comes back: under a popup only this branch holds them
        if (t.classList.contains('hud-lane-yield') && !t.classList.contains(SHORT_HELD)) {
          t.classList.remove('hud-lane-yield');
          try { t._onLaneYield?.(false); } catch (e) { /* the toast closed meanwhile */ }
        }
      }
      const hard = [...dialog.xs, ...(banner ? [banner] : []), ...(timerBox ? [timerBox] : [])];
      const vw = win.innerWidth;
      const vh = win.innerHeight;
      // One already up when the popup opened did not come from it: it goes only where it covers none of the
      // popup's title and text, else it waits, countdown paused, and shows once the popup closes (lodge phone
      // fault 4: "Case file" over a sideways examine). One raised over the popup (an alarm) may cover them, as may
      // an urgent one (waitsBehindPanel).
      const before = (t) => waitsBehindPanel(t._toast, dialog.openedAt);
      const placeFor = (list) => {
        const heightAt = (w) => toastsPart(list, w);
        const spot = toastSpot({ vw, vh, lane: n, z, heightAt, ...dialog, banner, timer: timerBox, current: prev.away ? prev.spot : null,
          clearOnly: list.some(before) });
        if (!spot) return null;
        const h = heightAt(spot.width);
        const onScreen = spot.left >= 0 && spot.top >= 0 && spot.left + spot.width <= vw && spot.top + h <= vh;
        return onScreen && !hard.some(overlaps(spot.left, spot.top, spot.width, h, TOAST_SPOT_MARGIN)) ? spot : null;
      };
      const newestFirst = [...loud].sort((a, b) => (b._toast?.shownAt || 0) - (a._toast?.shownAt || 0));
      let show = loud;
      let spot = placeFor(show);
      for (const t of newestFirst) {
        if (spot) break;
        show = [t];
        spot = placeFor(show);
      }
      let clipped = null;
      if (!spot) {
        const newest = newestFirst[0];
        spot = before(newest) ? null : clipSpot({ vw, vh, lane: n, z, heightAt: (w) => toastsPart([newest], w), hard });
        show = spot ? [newest] : [];
        clipped = spot ? newest : null;
      }
      for (const t of loud) { if (show.includes(t)) releaseToast(t); else holdToast(t); }
      shortHeld = true;
      setClass(new Set(show));
      if (spot) {
        setPx(el, 'top', spot.top);
        setPx(el, 'left', spot.left);
        setPx(el, 'width', spot.width);
        el.style.maxHeight = 'none';
        if (clipped) {
          // The toast's own frame clips (.notification has overflow: hidden)
          clipped.dataset.hudClipped = '1';
          clipped.style.boxSizing = 'border-box';
          clipped.style.maxHeight = `${Math.floor(spot.height / z)}px`;
        }
        const atLane = Math.round(spot.left) === Math.round(n.left) && Math.round(spot.top) === Math.round(n.top) && Math.round(spot.width) === Math.round(n.width);
        res = { away: !atLane, spot };
        placed = true;
      }
    } else if (!dialog && panelOpen && (blockEls.length || texts.length || all.some(t => t.classList.contains(SHORT_HELD)))) {
      // One already up when the panel opened did not come from it: it goes only where it covers none of the
      // panel's title, text or buttons, else it waits, countdown paused, and shows once the panel closes (lodge
      // phone fault 4: "Case file" over a sideways note). One raised over the panel, or an urgent one
      // (waitsBehindPanel), keeps the fallback. As for a popup (measureDialog), with the panel's own text
      // measured too (panelReading).
      const before = (t) => waitsBehindPanel(t._toast, openedAt);
      const heldNow = all.filter(t => t.classList.contains(SHORT_HELD) && !t._toast?.closing && !t._toast?.pending);
      const early = [...blockEls, ...heldNow].filter(before);
      // Held by another rule (a popup over the panel) and not from before the panel: back in the block
      for (const t of heldNow) if (!before(t)) { releaseToast(t); blockEls.push(t); }
      if (early.length) {
        const fresh = blockEls.filter(t => !before(t));
        const strict = { ...spotArgs, texts: [...spotArgs.texts, ...(mg.reading || []), ...panelReading(doc)],
          controls: spotArgs.controls.map(c => (c.listRow ? { ...c, listRow: false } : c)), listRows: false };
        const ok = !!toastSpot({ ...strict, heightAt: heightFor([...fresh, ...early]), clearOnly: true,
          current: prev.away ? prev.spot : null });
        for (const t of early) { if (ok) releaseToast(t); else holdToast(t); }
        if (ok) {
          Object.assign(spotArgs, strict);
          // One let go this pass (room appeared: the phone turned upright) is placed with the block
          for (const t of early) if (!blockEls.includes(t)) blockEls.push(t);
        } else {
          shortHeld = true;
          blockEls.splice(0, blockEls.length, ...fresh);
        }
      }
    }
    if (!placed && !loud.length && !dialog && panelOpen && (blockEls.length || texts.length)) {
      const spot = toastSpot({ ...spotArgs, heightAt: heightFor(blockEls), current: prev.away ? prev.spot : null });
      if (spot && spot.name !== 'lane') {
        setPx(el, 'top', spot.top);
        setPx(el, 'left', spot.left);
        setPx(el, 'width', spot.width);
        if (spot.maxHeight != null) setPx(el, 'maxHeight', spot.maxHeight); else el.style.maxHeight = 'none';
        if (phoneOpen) {
          const below = blockEls.length ? toastsPart(blockEls, spot.width) + gapOf(blockEls[blockEls.length - 1]) : 0;
          setPx(phoneEl, 'top', spot.top + below);
          setPx(phoneEl, 'left', spot.left);
          setPx(phoneEl, 'width', spot.width);
          phoneEl.style.maxHeight = 'none';
        }
        setClass(new Set(blockEls));
        // A fallback place that is the lane's own box is still the lane: the sums keep counting it (R1 n1)
        const atLane = Math.round(spot.left) === Math.round(n.left) && Math.round(spot.top) === Math.round(n.top) && Math.round(spot.width) === Math.round(n.width);
        res = { away: !atLane, spot };
        placed = true;
      } else {
        res.spot = spot;
        // In the lane, a clue card above must not clip the countdown text
        if (overMg && phoneEl) phoneEl.style.maxHeight = 'none';
      }
    }
    // No panel: a toast too tall for the room above the dock (a landscape phone, the lane starting
    // under the countdown, the clue card above the toasts) would be cut off at the dock. Move the
    // block to a clear place beside the countdown, top bar and card. With none, only the newest toast
    // shows and the older ones are held, countdowns paused, until it goes; if it alone is still too
    // tall it overlaps the dock and passes taps through (setDockOverlap).
    // Held toasts count with the shown ones, or the block would fit again once they are held and flap.
    const heldEls = all.filter(t => t.classList.contains(SHORT_HELD) && !t._toast?.closing);
    const cand = all.filter(t => shownEls.includes(t) || heldEls.includes(t));
    // Only a short phone held sideways (applyLanesPass's `column`) takes the placing below the main
    // one: every other screen keeps the placing it had before the fight view (pi1 review R1 F10)
    let speechWait = false;
    let capped = false;
    let coversSpeech = false;
    // In a short-screen boss fight holdBossToasts has already chosen: leave its holds alone
    if (bossHold) { shortHeld = true; setDockOverlap(el, null, false); }
    if (!bossHold && !placed && !dialog && !panelOpen && cand.length && Number.isFinite(dockTop) && !lanes.sideways) {
      const bottom = Math.round(dockTop - LANE_GAP);
      const heightAtBlock = heightFor(cand);
      const room = bottom - (n.top + clueH);
      if (heightAtBlock(Math.round(n.width)) > room) {
        const hard = [];
        for (const sel of [...TOP_BAR, ...DOCK, '#npc-speech-container', '#clue-popup-layer > *', DOOM_CARD]) {
          for (const x of doc.querySelectorAll(sel)) { const r = shownRect(x); if (r) hard.push(boxOf(r)); }
        }
        const caption = doc.getElementById('hud-info-label');
        const capRect = caption && caption.classList.contains('visible') ? shownRect(caption) : null;
        if (capRect) hard.push(boxOf(capRect));
        const spot = toastSpot({ vw: win.innerWidth, vh: win.innerHeight, lane: n, z, heightAt: heightAtBlock, xs: hard,
          banner: ringSpot?.box && shownRect(doc.querySelector('#phone-ring-layer .incoming-call')) ? ringSpot.box : null,
          timer: timerBox, bottom, clearOnly: true, current: prev.away ? prev.spot : null });
        if (spot && spot.name !== 'lane') {
          setPx(el, 'top', spot.top);
          setPx(el, 'left', spot.left);
          setPx(el, 'width', spot.width);
          el.style.maxHeight = 'none';
          if (phoneEl) {
            // The toasts no longer take the lane's room: the phone texts start at its top
            setPx(phoneEl, 'top', n.top);
            setPx(phoneEl, 'left', n.left);
            setPx(phoneEl, 'width', n.width);
            phoneEl.style.maxHeight = 'none';
          }
          clearShortHold(el);
          setClass(new Set(cand));
          res = { away: true, spot };
          placed = true;
        } else {
          shortHeld = true;
          // A finished task or aim (brief) or feedback (immediate), the lanes' priority toasts, is not held behind an ordinary one
          const pri = cand.filter(t => t.classList.contains('brief') || t.classList.contains('immediate'));
          const newest = (pri.length ? pri : cand).reduce((a, b) => ((b._toast?.shownAt || 0) >= (a._toast?.shownAt || 0) ? b : a));
          for (const t of cand) { if (t === newest) releaseToast(t); else holdToast(t); }
          setDockOverlap(el, null, false);
          if (heightFor([newest])(Math.round(n.width)) > room) {
            setDockOverlap(el, newest, true, DOCK.flatMap(sel => Array.from(doc.querySelectorAll(sel))).map(shownRect).filter(Boolean).map(boxOf));
            el.style.maxHeight = 'none';
          }
        }
      }
    } else if (!bossHold && !placed && !dialog && !panelOpen && cand.length && Number.isFinite(dockTop)) {
      const bottom = Math.round(dockTop - LANE_GAP);
      const heightAtBlock = heightFor(cand);
      const room = bottom - (n.top + clueH);
      // The container is cut at its lane height (applyLanesPass's stack), which on a short screen is
      // at most LANE_BUDGET.short of the room: a block between the two was cut mid-line and not moved
      const laneH = Math.max(0, n.maxHeight - (clueH ? clueH + LANE_GAP : 0));
      const fitH = Math.min(room, laneH);
      const blockH = heightAtBlock(Math.round(n.width));
      if (blockH > fitH) {
        const hard = [];
        for (const sel of [...TOP_BAR, ...DOCK, '#npc-speech-container', '#clue-popup-layer > *', DOOM_CARD]) {
          for (const x of doc.querySelectorAll(sel)) { const r = shownRect(x); if (r) hard.push(boxOf(r)); }
        }
        const caption = doc.getElementById('hud-info-label');
        const capRect = caption && caption.classList.contains('visible') ? shownRect(caption) : null;
        if (capRect) hard.push(boxOf(capRect));
        const fight = lanes.fight || null;
        if (fight) hard.push(fight.box);
        // The first-fight hint by Punch (ui/combat-hint-callout.js, P136): kept clear like Block and Punch. With no
        // other clear place the toast waits as for the speech line (SPEECH_HOLD_MAX_MS at most); the hint is gone
        // after 5 s, and its leaving body (observed) places the block again
        const hintRect = fight ? shownRect(doc.getElementById('combat-hint')) : null;
        if (hintRect) hard.push(boxOf(hintRect));
        // The speech line's whole height (its shown box may be cut by the lane split this pass)
        const speechBox = lanes.speech || null;
        if (speechBox) hard.push(speechBox);
        const ringBox = ringSpot?.box && shownRect(doc.querySelector('#phone-ring-layer .incoming-call')) ? ringSpot.box : null;
        // Where it is now (under any clue card), whole: the lane's share is only a budget, and
        // nothing the player reads or taps is in the way, so it stays put rather than moving
        const inTop = n.top + (clueH ? clueH + LANE_GAP : 0);
        const stayWhole = inTop + blockH <= bottom
          && ![...hard, ...(ringBox ? [ringBox] : []), ...(timerBox ? [timerBox] : [])].some(overlaps(n.left, inTop, n.width, blockH, TOAST_SPOT_MARGIN));
        // A place found in a fight is not kept after it (nor one from before it): the block goes back to the lane's width
        const current = prev.away && prev.spot && !!prev.spot.fight === !!fight ? prev.spot : null;
        const spotIn = (lane, heightAt = heightAtBlock, cur = current) => toastSpot({ vw: win.innerWidth, vh: win.innerHeight, lane, z, heightAt,
          xs: hard, banner: ringBox, timer: timerBox, bottom, clearOnly: true, current: cur });
        let spot = stayWhole ? null : spotIn(n);
        // In a fight every place toastSpot tries is in the left column (the centre is the fighters'):
        // the mirrored column at the right, above Block and Punch, is the one other clear place
        if (!stayWhole && !spot && fight) {
          const right = spotIn(fight.mirror);
          if (right) spot = { ...right, name: 'moved', side: right.name === 'lane' ? 'fight-right' : right.side };
        }
        if (spot && fight) spot = { ...spot, fight: true };
        const moveTo = (s, heldToo) => {
          setPx(el, 'top', s.top);
          setPx(el, 'left', s.left);
          setPx(el, 'width', s.width);
          el.style.maxHeight = 'none';
          if (phoneEl) {
            // The toasts no longer take the lane's room: the phone texts start at its top
            setPx(phoneEl, 'top', n.top);
            setPx(phoneEl, 'left', n.left);
            setPx(phoneEl, 'width', n.width);
            phoneEl.style.maxHeight = 'none';
          }
          if (!heldToo) clearShortHold(el);
          setClass(new Set(cand));
          res = { away: true, spot: s };
          placed = true;
        };
        if (stayWhole || (spot && spot.name === 'lane')) {
          // Clear in the lane above the dock, only taller than the lane's share: shown whole
          whole = true;
        } else if (spot) {
          moveTo(spot, false);
        } else {
          shortHeld = true;
          // A finished task or aim (brief) or feedback (immediate), the lanes' priority toasts, is not held behind an ordinary one
          const pri = cand.filter(t => t.classList.contains('brief') || t.classList.contains('immediate'));
          const newest = (pri.length ? pri : cand).reduce((a, b) => ((b._toast?.shownAt || 0) >= (a._toast?.shownAt || 0) ? b : a));
          const newestH = heightFor([newest])(Math.round(n.width));
          // Shown alone it would run down into the speech line (voiced, it never steps aside) or the
          // caption below it. The speech line counts wherever it starts (tall, or with a clue card above
          // pushing the toast down: review R2-1); a caption already level with the toast's top is covered
          // cut or whole, so it is not waited for.
          const overSpeech = [speechBox, capRect && capRect.top >= inTop ? boxOf(capRect) : null].filter(b => b && b.bottom > inTop)
            .some(overlaps(n.left, inTop, n.width, Math.min(newestH, bottom - inTop), TOAST_SPOT_MARGIN));
          // In a fight, first the mirrored column for the newest alone, the older ones held (review R1 F6)
          const right = overSpeech && fight ? spotIn(fight.mirror, heightFor([newest]), null) : null;
          // Otherwise it waits, its countdown paused, until the line ends or the hold has lasted
          // SPEECH_HOLD_MAX_MS (once per hold, however many lines follow). Feedback (immediate) never waits.
          const now = Date.now();
          capped = !!el._speechHold && now - el._speechHold.since >= SPEECH_HOLD_MAX_MS;
          const wait = overSpeech && !right && !capped && !newest.classList.contains('immediate') && !newest._speechHoldDone;
          for (const t of cand) { if (t === newest && !wait) releaseToast(t); else holdToast(t); }
          // Shown over the line after its wait (or feedback, which never waits): two boxes one on the other read
          // as neither, so the line steps aside until the toast goes (applyLanesPass hides it, still measured)
          coversSpeech = !wait && !right && !!speechBox && speechBox.bottom > inTop
            && overlaps(n.left, inTop, n.width, newestH, 0)(speechBox);
          setDockOverlap(el, null, false);
          if (right) {
            moveTo({ ...right, name: 'moved', side: 'fight-right', fight: true }, true);
          } else if (wait) {
            speechWait = true;
            // Never on screen yet: a panel opening now replays it after the close (notifications.js, review R2-2)
            if (!newest._lanesShown) newest._speechWaiting = true;
            startSpeechHold(el, win, now);
          } else if (newestH > room) {
            setDockOverlap(el, newest, true, DOCK.flatMap(sel => Array.from(doc.querySelectorAll(sel))).map(shownRect).filter(Boolean).map(boxOf), !!fight);
            el.style.maxHeight = 'none';
          } else if (newestH > fitH) {
            // It fits above the dock but not in the lane's share: whole, never cut mid-line
            whole = true;
          }
        }
      }
    }
    // A toast left showing by this pass has been on screen
    for (const t of cand) {
      if (t.classList.contains(SHORT_HELD)) continue;
      t._lanesShown = true;
      // It waited for a text and is on screen by another path (a fight started): not unseen any more
      if (t._textWaiting && !t.classList.contains('hud-lane-yield')) { t._textWaiting = false; t._speechWaiting = false; }
    }
    // Only the toasts that show are marked done, unless the cap fired: one still held behind a newer
    // (immediate, short or right-column) toast waits again for the line (review R2-3)
    if (!speechWait) endSpeechHold(el, shortHeld && !capped ? cand.filter(t => !t.classList.contains(SHORT_HELD)) : cand);
    if (!shortHeld) clearShortHold(el);
    if (!placed) { toLane([el, phoneEl]); if (!loud.length) setClass(new Set()); }
    if (whole && !placed) el.style.maxHeight = 'none';
    answerAll(answers);
    return coversSpeech ? { ...res, coversSpeech } : res;
  } catch (e) {
    // Fail open: the block goes back to the lane and every waiting toast shows (2.6 item 8)
    try { endSpeechHold(el); clearShortHold(el); toLane([el, phoneEl]); setClass(new Set()); } catch (e2) { /* nothing more to do */ }
    for (const t of el.querySelectorAll('.notification')) { try { t._onSupersede?.(false); } catch (e3) { /* gone */ } }
    answerAll(Array.from(el.querySelectorAll('.notification.toast-pending')).map(t => ({ el: t, answer: 'stack' })));
    console.debug('[hud-lanes] toast block', e);
    return { away: false, spot: null };
  }
}

/**
 * The relayout itself failed (rAF catch, 2.6 item 8): the toast container goes back to its
 * stylesheet spot at the top right and every waiting toast shows there.
 */
export function failOpenToasts(doc, win) {
  const el = doc.getElementById('notification-container');
  if (win?.__hudLanes) win.__hudLanes.notifyAway = false;
  // Speech cards held by an earlier pass are let go too: no later pass may come to do it
  try {
    const speech = doc.getElementById('npc-speech-container');
    speech?.classList.remove('speech-covered');
    holdSpeechCards(speech, null, false);
  } catch (e) { /* the toasts below still open */ }
  if (!el) return;
  clearBlockPlacing(el);
  clearShortHold(el);
  for (const t of el.querySelectorAll('.notification')) {
    t.classList.remove('placed-over-panel');
    unclip(t);
    if (t.classList.contains('toast-pending')) { try { t._onReplace?.('stack'); } catch (e) { /* gone */ } }
  }
}

/**
 * Place the lane members for one measurement. Exposed for tests and the proof scripts. When the
 * block's away answer flips, the lane sums used the old answer, so a second pass runs in the same
 * frame (R3 m1: otherwise one frame paints the phone texts over the toasts after a panel closes).
 * It cannot loop: a third pass is queued for the next frame only if the answer flips again.
 */
export function applyLanes(doc = document, win = window, opts = {}) {
  const before = !!win.__hudLanes?.notifyAway;
  const was = toastLook(doc);
  const shared = { panel: null };   // the panel's boxes, measured once for both passes
  let r = applyLanesPass(doc, win, { ...opts, shared });
  // The pill changed rows: the lanes were measured with it in the old place, and the doom bar (which
  // watches sizes, not positions) has to be told
  if (r.pillMoved && typeof win.Event === 'function') win.dispatchEvent?.(new win.Event('be:pill-moved'));
  // A change in which speech cards wait changes the speech box too: place once more (never a third time for it)
  if (r.block.away !== before || r.speechChanged || r.pillMoved) {
    const mid = r.block.away;
    r = applyLanesPass(doc, win, { ...opts, shared });
    if (r.block.away !== mid) win.__hudLanesStarted?.relayout?.();
  }
  makeRingRoom(doc, win);
  // A toast the pass moved may now be under the pointer, or no longer: notifications.js holds a
  // toast's countdown while the pointer is over it, and re-checks only on pointer and layout events
  if (was !== null && toastLook(doc) !== was) {
    try { win.refreshToastHover?.(); } catch (e) { /* a hold must never break the lanes */ }
  }
  return r;
}

// Each toast's box and classes, as one string; null when no toast shows (nothing to re-check).
// The classes matter: entering or leaving dock overlap (toast-dock-overlap) changes whether
// notifications.js may hover-hold the toast. A toast that first appears during the pass is skipped
// (was === null, no toast before) because notifications.js re-checks hover on its own add and layout paths.
function toastLook(doc) {
  const list = doc.querySelectorAll('#notification-container .notification');
  if (!list.length) return null;
  return Array.from(list, (el) => {
    const r = el.getBoundingClientRect();
    return `${r.left},${r.top},${r.width},${r.height}|${el.className}`;
  }).join(';');
}

const CAPTION_WIDE = 'hud-caption-wide';   // css/hud.css

// The objectives pill on a phone may use the width up to the menu buttons (review R1 M2). Held
// sideways, the call banner sits over its end: while it does, the pill stops 8 px short of it.
/**
 * Portrait phones whose top-right row holds PILL_ROW2_BUTTONS or more buttons leave the folded objectives pill
 * too little room for its words ("0/2" only): the pill then takes its own row under the buttons (body class
 * PILL_ROW2_CLASS, top --hud-pill-top), beside the torch button that sits there on a narrow phone, and the
 * countdown moves under it (css/hud.css). It does the same when fewer buttons still leave the pill under
 * PILL_ROW1_MIN css px beside them, the width two lines of a task need without a cut word or "..." (110 px broke
 * "Read" into "Rea d..." at 360, and more than that still ended lines in "...").
 * Decided from the buttons, their left edge and the screen shape only (never the pill's own row), so it cannot flap.
 */
export const PILL_ROW2_BUTTONS = 4;
export const PILL_ROW1_MIN = 180;
export const PILL_ROW2_CLASS = 'hud-pill-row2';
export function pillRowTwo({ compact, vw, vh, rowButtons, room = null }) {
  if (!compact || !(vh > vw)) return false;
  return rowButtons >= PILL_ROW2_BUTTONS || (Number.isFinite(room) && room < PILL_ROW1_MIN);
}

/** The pill's second-row spot: { top, right } in screen px, under the button row and left of the torch below it. */
export function pillRowTwoSpot({ vw, row, torch = null, gap = LANE_GAP, gutter = SIDE_GUTTER }) {
  const top = Math.round(row.bottom + gap);
  const beside = torch && torch.top >= row.bottom - 1 ? torch.left - gap : vw - gutter;
  return { top, right: Math.round(beside) };
}

/** The top-right button row's box and how many buttons stand in it (the torch on its own row below is not one). */
function buttonRow(doc) {
  const anchor = doc.querySelector('#music-widget-btn-anchor');
  const row = shownRect(anchor);
  if (!row) return { row: null, count: 0 };
  let count = 0;
  for (const c of Array.from(anchor.children || [])) {
    const r = shownRect(c);
    if (r && r.width > 0 && r.top < row.bottom - 1 && r.bottom > row.top + 1) count++;
  }
  return { row, count };
}

function setPillRowTwo(doc, on, topCss = null) {
  const body = doc.body;
  const root = doc.documentElement.style;
  let moved = false;
  if (body && body.classList.contains(PILL_ROW2_CLASS) !== on) { body.classList.toggle(PILL_ROW2_CLASS, on); moved = true; }
  const want = on && topCss !== null ? `${topCss}px` : '';
  if (root.getPropertyValue('--hud-pill-top') !== want) {
    if (want) root.setProperty('--hud-pill-top', want); else root.removeProperty('--hud-pill-top');
    moved = true;
  }
  return moved;
}

/** Sizes and places the objectives pill; true when it changed rows, so what was measured before is stale. */
function sizePill(doc, m, ringSpot, stripEdge = null) {
  const pill = doc.querySelector('.objectives-panel');
  if (!pill || !m.compact) return setPillRowTwo(doc, false);
  const pr = shownRect(pill);
  if (!pr) return false;
  const { row, count } = buttonRow(doc);
  const menu = Number.isFinite(m.menuLeft) && m.menuLeft < m.vw ? m.menuLeft : null;
  // The pill's room beside the buttons (css px), as the row-one branch below works it out
  const rowOneRoom = menu === null ? null : Math.floor((menu - 8 - pr.left) / zoomOf(pill));
  if (row && pillRowTwo({ compact: m.compact, vw: m.vw, vh: m.vh, rowButtons: count, room: rowOneRoom })) {
    const z = zoomOf(pill);
    const spot = pillRowTwoSpot({ vw: m.vw, row, torch: shownRect(doc.querySelector('#hud-torch-button')) });
    const moved = setPillRowTwo(doc, true, Math.round((spot.top / z) * 100) / 100);
    const room = `${Math.max(44, Math.floor((spot.right - pr.left) / z))}px`;
    const rs = doc.documentElement.style;
    if (rs.getPropertyValue('--hud-pill-room') !== room) rs.setProperty('--hud-pill-room', room);
    // The clock and the doom bar stand under the pill, which grows to two lines: give them its real foot
    // (read after the width is set) and report a change, as nothing else tells the doom bar in time
    const foot = `${Math.ceil(pill.getBoundingClientRect().bottom / z)}px`;
    if (rs.getPropertyValue('--hud-pill-foot') === foot) return moved;
    rs.setProperty('--hud-pill-foot', foot);
    return true;
  }
  if (doc.documentElement.style.getPropertyValue('--hud-pill-foot')) doc.documentElement.style.removeProperty('--hud-pill-foot');
  const moved = setPillRowTwo(doc, false);
  const ringEdge = m.vw > m.vh && ringSpot?.box && ringSpot.box.left > pr.left
    && ringSpot.box.top < pr.bottom && ringSpot.box.bottom > pr.top ? ringSpot.box.left : null;
  // The bar strip (placeTimerStrip) is a hard edge like the card: it already left the pill its minimum
  const strip = Number.isFinite(stripEdge) && stripEdge > pr.left ? stripEdge : null;
  const card = ringEdge === null ? strip : (strip === null ? ringEdge : Math.min(ringEdge, strip));
  const root = doc.documentElement.style;
  if (menu === null && card === null) {
    // The menu buttons are gone: give the pill its CSS width back (review HUD_LANES_CENTRE m2)
    if (root.getPropertyValue('--hud-pill-room')) root.removeProperty('--hud-pill-room');
    return moved;
  }
  const z = zoomOf(pill);
  let px = menu === null ? Infinity : Math.max(44, Math.floor((menu - 8 - pr.left) / z));
  // The card is a hard edge: no 120 px floor past it, only enough for the icon
  if (card !== null) px = Math.min(px, Math.max(44, Math.floor((card - 8 - pr.left) / z)));
  const room = `${px}px`;
  if (root.getPropertyValue('--hud-pill-room') !== room) root.setProperty('--hud-pill-room', room);
  return moved;
}

/**
 * The fight column's line limits (fightLineLimit), set on body as FIGHT_TEXT_LINES_VAR and FIGHT_SPEECH_LINES_VAR
 * before the cards are measured, from the lane budget decide() uses (notify.top and message.bottom do not depend
 * on what the lanes hold) and the newest shown card's frame and line height (kept without the zoom, so a card that
 * has stepped aside still has its limit after the screen size or zoom changes). Written only when they change; removed out of a fight.
 */
function setFightLines(doc, m, fight, phoneEl, speechEl) {
  const body = doc.body;
  if (!body) return;
  const put = (prop, want) => {
    if (body.style.getPropertyValue(prop) === want) return;
    if (want) body.style.setProperty(prop, want); else body.style.removeProperty(prop);
  };
  if (!fight) { put(FIGHT_TEXT_LINES_VAR, ''); put(FIGHT_SPEECH_LINES_VAR, ''); return; }
  const L = computeLanes(m);
  const budget = Math.floor(Math.max(0, (m.vh - L.message.bottom) - L.notify.top) * laneBudgetShare(m));
  const limit = (host, prop, most) => {
    if (!host) { put(prop, ''); return null; }
    // --hud-zoom sits on the container: the rects are zoomed screen px, the computed line height is not
    const z = zoomOf(host);
    const cards = Array.from(host.querySelectorAll('.npc-bark')).filter(c => !c._removing).reverse();
    for (const card of cards) {
      const text = card.querySelector('.npc-bark-text');
      const cr = shownRect(card);
      const tr = text ? shownRect(text) : null;
      if (!cr || !tr) continue;
      const lineH = parseFloat(gcs(text).lineHeight);
      if (!Number.isFinite(lineH) || lineH <= 0) continue;
      host._fightLines = { chrome: Math.max(0, cr.height - tr.height) / z, lineH };
      break;
    }
    const s = host._fightLines;
    const chrome = s ? s.chrome * z : NaN;
    const lineH = s ? s.lineH * z : NaN;
    const fit = fightLineLimit({ budget, chrome, lineH });
    const n = fit === null ? null : Math.min(fit, most);
    put(prop, n === null ? '' : String(n));
    return n === null ? null : { chrome, lineH, z };
  };
  const text = limit(phoneEl, FIGHT_TEXT_LINES_VAR, FIGHT_TEXT_LINES_MAX);
  limit(speechEl, FIGHT_SPEECH_LINES_VAR, FIGHT_LINES_MAX);
  // A text that stepped aside counts at its last height (yieldable). It is no taller now than the lines the
  // stylesheet clamps it to (the limit, or fewer on a shorter screen), so one measured on a taller screen or
  // under a larger limit is not stranded
  if (!phoneEl) return;
  for (const el of phoneEl.querySelectorAll('.npc-bark.hud-lane-yield')) {
    const t = el.querySelector('.npc-bark-text');
    if (!t) continue;
    // No text has shown in a fight yet, so the frame is not known: one that stepped aside before the fight, or
    // before the phone was turned sideways, has that layout's height. It counts as the whole budget, so it comes
    // back once it has the lane to itself, and is measured then
    if (!text) {
      if (el._laneH > budget) el._laneH = budget;
      continue;
    }
    const cs = gcs(t);
    const clamp = cs ? parseInt(cs.webkitLineClamp, 10) : NaN;
    if (!(clamp > 0)) continue;
    // A hidden card's line height may come back as the plain number the stylesheet gives (1.2), not px
    const own = /px$/.test(cs.lineHeight) ? parseFloat(cs.lineHeight) * text.z : NaN;
    const max = text.chrome + Math.ceil(clamp * (own || text.lineH));
    if (el._laneH > max) el._laneH = max;
  }
}

function applyLanesPass(doc, win, { cursor = null, shared = { panel: null } } = {}) {
  placeHearts(doc);
  // One measure of the open panel per relayout, shared by the countdown, the banner and the toast block
  const measure = () => (shared.panel ||= measureMinigame(doc, win, cursor));
  // The countdown first: a moved one is left out of the top bar that measureHud reads
  const panelOpen = panelOpenIn(doc, win);
  const timerPlace = clearOfConfirm(doc, win, placeTimer(doc, win, measure, panelOpen));
  // The countdown's box wherever it shows: moved by placeTimer, or at its CSS home (timerSpot keeps it
  // there when home already clears the panel). The banner and the toast block both keep off it.
  const timerEl = doc.querySelector(TIMER);
  const timerHome = !timerPlace && timerEl && !timerEl.classList.contains('hidden') ? shownRect(timerEl) : null;
  const timerBox = timerPlace?.box || (timerHome ? boxOf(timerHome) : null);
  const m = measureHud(doc, win);
  const bossEl = doc.querySelector(BOSS_BAR);
  // Sideways with the objectives sheet open, out of a fight and the boss bar's short layout: the phone text
  // shows whole lines and the sheet gives way for two (fitSheetText). Before any card is measured.
  const sheetFit = fitSheetText(doc, m, { timerBox, on: m.compact && m.vw > m.vh && m.vh <= COMPACT_MAX_HEIGHT && !panelOpen
    && !doc.body?.classList.contains(FIGHT_CLASS) && !bossEl?.classList.contains('boss-bar--on') });
  if (sheetFit.changed) Object.assign(m, measureHud(doc, win));
  setSheetTextLines(doc, m, sheetFit.card);
  const boss = foldBossBar(m, { on: !!bossEl && bossEl.classList.contains('boss-bar--on'), zoom: bossEl ? zoomOf(bossEl) : 1 });
  const bossShort = !!boss?.short;
  if (bossEl && boss) {
    setPx(bossEl, 'top', boss.top);
    setPx(bossEl, 'left', boss.left);
    setPx(bossEl, 'width', boss.width);
  }
  // The toast block placed away from the lane over a panel counts as 0 in the lane sums (toast
  // plan 2.7); the sums run before it is placed, so they read the last pass's answer
  const prevBlock = { away: !!win.__hudLanes?.notifyAway, spot: win.__hudLanes?.notifySpot || null };
  const overMg = barkOverMinigame(doc, win);
  const awayPhone = prevBlock.away && (phoneOpenIn(doc) || overMg);
  const toastsEl = doc.getElementById('notification-container');
  const phoneEl = doc.getElementById('npc-bark-container');
  const captionEl = doc.getElementById('hud-info-label');
  const speechEl = doc.getElementById('npc-speech-container');
  const contentOf = (el) => (el ? el.scrollHeight * zoomOf(el) : 0);
  // The caption's own height, not the box the lane clipped it to on the last pass: measured
  // clipped, a caption squeezed once stayed squeezed (phone sweep F2: a 10 px strip under the
  // open objectives sideways). Its frame (border) counts; scrollHeight leaves it out.
  const capOf = (el) => {
    if (!el || !el.classList.contains('visible')) return 0;
    const shown = heightOf(el);
    if (!shown) return 0;
    const frame = Math.max(0, (el.offsetHeight || 0) - (el.clientHeight || 0));
    return Math.max(shown, ((el.scrollHeight || 0) + frame) * zoomOf(el));
  };
  const sum = (hs) => hs.filter(h => h > 0).reduce((a, h) => a + h + LANE_GAP, 0);
  // A member that has stepped aside counts at the height it had when it last showed. Classes
  // are only written when they change, so placing the lanes never sets off another placing.
  const yieldable = (el, h) => {
    if (!el) return { h: 0, was: false };
    const was = el.classList.contains('hud-lane-yield');
    if (!was && h > 0) el._laneH = h;
    return { h: was ? (el._laneH || 0) : h, was };
  };
  const visibleCap = !!captionEl?.classList.contains('visible');
  // Held sideways the caption is a narrow column (css/hud.css). One too tall for the lanes goes
  // full width instead (CAPTION_WIDE, below) and stays so while its text is unchanged.
  const column = m.compact && m.vw > m.vh && m.vh <= COMPACT_MAX_HEIGHT;
  // A fight there: every lane is a column at the left (FIGHT_CLASS). Not under a panel or a dialog,
  // which own the screen, so a class left on while the scene is paused changes nothing. Nor under the
  // boss bar, whose own layout (hud-boss-short) puts everything in one lane at the top.
  const fight = column && !bossShort && !panelOpen && !!doc.body?.classList.contains(FIGHT_CLASS) && !dialogLayerOpen(doc, win);
  m.fightColumn = fight ? fightColumnWidth(m.vw, m.notifyWidth / 600) : 0;
  // Before the toasts are measured, so their heights are the slim ones
  // (the mail strip leaves as little room as the tide bar, so the toasts under it are slim too)
  const tideShort = column && !bossShort && !fight && !panelOpen
    && (!!shownRect(doc.querySelector(TIDE_BAR_ON)) || !!shownRect(doc.querySelector(MAILBOX_BOX)))
    && !shownRect(doc.querySelector(DOOM_CARD));
  if (doc.body && doc.body.classList.contains(TIDE_SHORT_CLASS) !== tideShort) doc.body.classList.toggle(TIDE_SHORT_CLASS, tideShort);
  // The caption is the column's width in a fight; back to the stylesheet's after
  if (captionEl) {
    const want = fight ? `${Math.round(m.fightColumn / zoomOf(captionEl))}px` : '';
    if ((captionEl._fightMax || '') !== want) {
      captionEl.style.maxWidth = want;
      captionEl._fightMax = want;
    }
  }
  // The fight column's line limits, before any card is measured (P134, P135)
  setFightLines(doc, m, fight, phoneEl, speechEl);
  if (captionEl?.classList.contains(CAPTION_WIDE)
      && (!column || fight || !visibleCap || captionEl.textContent !== captionEl._wideFor)) {
    captionEl.classList.remove(CAPTION_WIDE);
    // New words: shown and measured afresh in the column
    if (column && visibleCap) captionEl.classList.remove('hud-lane-yield');
  }
  const cap = yieldable(captionEl, visibleCap ? capOf(captionEl) : 0);
  if (!visibleCap) cap.h = 0;
  else if (captionEl.classList.contains(CAPTION_WIDE)) {
    // Stepped aside it cannot be measured, and _laneH may hold the column's height
    if (cap.was) cap.h = captionEl._wideH || cap.h;
    else captionEl._wideH = cap.h;
  }
  // Phone texts step aside one at a time, oldest first (review R1 m1): each is measured on its own
  // Under a countdown text the older ones are hidden by CSS: left out, so one that had stepped aside stays paused
  const allTexts = phoneEl ? Array.from(phoneEl.querySelectorAll('.npc-bark'))
    .filter(el => !el._removing && (!overMg || el.classList.contains('npc-bark--over-minigame'))) : [];
  // A boss fight on a short screen holds the other texts; one marked urgent shows anyway
  const urgent = bossShort ? allTexts.filter(el => urgentText(win, el)) : [];
  for (const el of urgent) {
    if (!el.classList.contains('hud-lane-yield')) continue;
    el.classList.remove('hud-lane-yield');
    el._ringWait = false;
    try { el._onLaneYield?.(false); } catch (e) { /* the bark closed meanwhile */ }
  }
  const texts = allTexts.filter(el => !urgent.includes(el));
  const textH = texts.map(el => yieldable(el, heightOf(el)).h);
  const clearAllEl = phoneEl?.querySelector('.npc-bark-clear-all');
  // Its height as last seen: CSS hides it while fewer than two texts show, and a height that
  // came and went with it would make the placing flip between two answers
  const seenClearAll = clearAllEl ? heightOf(clearAllEl) : 0;
  if (clearAllEl && seenClearAll > 0) clearAllEl._laneH = seenClearAll;
  const clearAllH = clearAllEl ? (seenClearAll || clearAllEl._laneH || 0) : 0;
  // hide: one flag per text (true = stepped aside), or null for all of them
  const phoneSum = (hide) => {
    if (awayPhone) return 0;
    const shown = textH.filter((h, i) => h > 0 && !hide?.[i]);
    return sum(shown) + (shown.length >= 2 && clearAllH ? clearAllH + LANE_GAP : 0);
  };
  const toastH = prevBlock.away ? 0 : contentOf(toastsEl);
  // The clue popup's card (ui/clue-popup.js) is the notify lane's first member: the toasts sit under it
  const clueEl = doc.getElementById('clue-popup-layer');
  const clueH = clueEl ? Array.from(clueEl.children).reduce((h, c) => h + (c.offsetHeight || 0), 0) * zoomOf(clueEl) : 0;
  // Wide screens with nothing open: passing speech is a stack at the top centre, not in the message
  // lane over the room. Its width is set first, so its height is measured as it will show
  let speechTop = null;
  if (!m.compact && !panelOpen && speechEl) {
    const z = m.messageWidth / 720;
    // (only while they are at the top: the tutorial strip also sits at the foot, or the bottom left)
    const centre = TOP_CENTRE.map(sel => shownRect(doc.querySelector(sel))).filter(r => r && r.top < m.vh / 2);
    speechTop = speechTopSpot({ vw: m.vw, z, leftEdge: m.leftPanelRight, rightEdge: Math.min(m.menuLeft, m.rightRailLeft),
      preferred: m.messageWidth, blocks: [...m.topBoxes, ...centre, boss && { left: boss.left, top: boss.top, right: boss.left + boss.width, bottom: boss.top + boss.height }] });
    if (speechTop) setPx(speechEl, 'width', speechTop.width);
  }
  const speechH = speechContentOf(speechEl);
  const laneSpeechH = speechTop ? 0 : speechH;   // the message lane's share of it
  m.notifyContent = sum([clueH, toastH, phoneSum(null)]);
  m.messageContent = sum([cap.h, laneSpeechH]);
  const bossBox = boss ? { left: boss.left, top: boss.top, right: boss.left + boss.width, bottom: boss.top + boss.height } : null;
  // With nothing open, on any size of screen, the cards start under a ringing call's banner, never over its
  // Answer and Decline (on a wide one a countdown pushes the banner down beside them: m07 at 1400x1000).
  // Placed here for its box; with no panel its place does not depend on the lanes, so the call below gives
  // the same answer. The boss bar's short layout keeps its own single lane.
  let underRing = false;
  if (!panelOpen && !bossShort && doc.querySelector('#phone-ring-layer .incoming-call:not(.incoming-call-hold)')) {
    const n0 = computeLanes(m).notify;
    const spot = placeRingLayer(doc, win, { notify: n0 }, measure, timerBox, { panelOpen, bossBox });
    // Over an open note the banner sits at the foot of the screen: the lane stays where it was
    const ring = ['default', 'under', 'top-left'].includes(spot?.name) ? spot.box : null;
    if (ring && ring.left < n0.left + n0.width && ring.right > n0.left) {
      underRing = true;
      m.notifyTopMin = Math.max(m.notifyTopMin || 0, ring.bottom);
    }
  }
  // The notify lane (clue card, toasts, phone texts) shares the top: it starts under the speech stack
  if (speechTop && speechH > 0) {
    const ringing = shownRect(doc.querySelector('#phone-ring-layer .incoming-call:not(.incoming-call-hold)'));
    if (ringing && ringing.top < m.vh / 2 && ringing.left < speechTop.left + speechTop.width && ringing.right > speechTop.left) {
      speechTop.top = Math.max(speechTop.top, Math.round(ringing.bottom + LANE_GAP));
    }
    const n0 = computeLanes(m).notify;
    if (n0.left < speechTop.left + speechTop.width && n0.left + n0.width > speechTop.left) {
      m.notifyTopMin = Math.max(m.notifyTopMin || 0, speechTop.top + speechH);
    }
  }
  // A text hidden under a ringing banner would, once the call is answered, come up behind the call's own panel
  // and run out there unseen, so it waits until the call and any open panel are gone (callActive covers the gap before
  // the panel opens). A countdown text shows over a panel, so it does not wait
  const afterRing = !underRing && (panelOpen || !!win.phoneRinger?.callActive?.());
  let ringHeld = 0;   // how many texts, oldest first, up to the newest one still held
  texts.forEach((el, i) => {
    if (el._ringWait && afterRing && !el.classList.contains('npc-bark--over-minigame')) ringHeld = i + 1;
  });
  // A panel lies over the texts (their layer is under the minigames'), except the phone's own chat on a wide
  // screen, beside which they show, and a countdown text drawn over its minigame. A text not seen yet waits
  // there, countdown paused, and shows once the panel closes, however it closes (sideways at 844x390 one
  // stepped aside for a toast and then ran out behind the notes, never read).
  const covered = panelOpen && !overMg && !(phoneOpenIn(doc) && !m.compact);
  let lanes = computeLanes(m);
  // A lane too short for the card yields the card, never the toasts (review R3 M2): the card is dropped from every sum
  let clueShown = clueH;
  if (clueH > 0 && clueH > lanes.notify.maxHeight) {
    clueShown = 0;
    m.notifyContent = sum([0, toastH, phoneSum(null)]);
    lanes = computeLanes(m);
  }
  // One at a time when space is short (H1 option A): see laneYields for the order
  // A countdown text over a minigame never steps aside, away yet or not: on the pass it arrives the
  // block's answer is still the old one, and a hidden text's countdown would be paused
  const phoneStays = awayPhone || overMg;
  const priority = el => el.classList.contains('brief') || el.classList.contains('immediate');
  // (a toast held on a short viewport is placeNotifyBlock's to bring back, not this loop's)
  const toastEls = toastsEl ? Array.from(toastsEl.querySelectorAll('.notification'))
    .filter(el => !el._toast?.closing && !el.classList.contains('toast-pending') && !el.classList.contains(SHORT_HELD)) : [];
  const yieldToast = (el, hide) => {
    if (el.classList.contains('hud-lane-yield') === hide) return;
    el.classList.toggle('hud-lane-yield', hide);
    try { el._onLaneYield?.(hide); } catch (e) { /* the toast closed meanwhile */ }
  };
  // Under a confirm or read-only popup placeNotifyBlock alone holds and releases them
  // The tutorial prompt counts only with warnings and errors alone up: it hides no other toast, so an
  // ordinary or brief one keeps the lanes' own rules. Not under a panel or chat, which lies over it.
  const prompt = !panelOpen && toastEls.length > 0 && toastEls.every(isLoud);
  const dialog = toastsEl?.querySelector('.notification') ? measureDialog(doc, { prompt }) : null;
  // A confirm or read-only popup lies over the texts too (npc-barks.css puts them under its overlay): a text not
  // seen yet waits there the same way, and is not counted as seen. It shows once the popup goes (the overlay is
  // removed from the body, or set aside for a call, and either queues a pass).
  // The end-of-episode question lies over the texts the same way; measureDialog leaves it out because toasts
  // stay above it, so it is asked for here.
  const popupOver = !overMg && texts.length > 0
    && (!!measureDialog(doc) || !!shownRect(doc.querySelector('.ending-check-overlay')));
  const panelHeld = texts.map(el => (covered || popupOver) && typeof el._seenAt !== 'number'
    && !el.classList.contains('npc-bark--over-minigame'));
  // An ordinary toast: a timed info or success line with nothing to press and no answer to a tap. It alone
  // waits for a phone text already being read (seen); every other toast, and speech, has the text step aside.
  const ordinary = (el) => {
    const r = el._toast || {};
    return (r.type === 'info' || r.type === 'success') && !priority(el) && !isLoud(el) && r.duration > 0
      && !r.action && r.kind !== 'feedback' && !r.answersTap;
  };
  let budget = 0;   // the toast loop below reads it too
  let sheetWait = false;   // the newest text waits for the sheet (or a ringing call) to go, not for a toast
  const decide = () => {
    const free = Math.max(0, (m.vh - lanes.message.bottom) - lanes.notify.top);
    budget = Math.floor(free * laneBudgetShare(m));
    // A boss fight on a short screen: one lane with room for one line, so the caption and the phone texts
    // step aside for a toast or speech, and only the newest text shows on its own (their countdowns wait)
    const yieldBudget = bossShort ? 1 : budget;
    // The fight column has room for one phone text: the older ones wait, countdowns paused
    // Texts held after a ring are not drawn either, so nothing makes room for them
    const older = Math.max(ringHeld, fight && !phoneStays ? textH.length - 1 : 0);
    // The texts that share the lanes: not held after a ring or by the fight column, nor waiting behind a panel
    const sharing = phoneStays ? [] : textH.map((h, i) => i).filter(i => i >= older && !panelHeld[i]);
    const out = laneYields({ caption: cap.h, speech: laneSpeechH, toasts: toastH, phone: sharing.map(i => textH[i]), phoneExtra: phoneStays ? 0 : clearAllH }, yieldBudget);
    // A caption taller than the whole message lane steps aside too, alone or not: readable or not
    // shown, never a sliver (phone sweep F2). It comes back when the lane has room again.
    if (!out.caption && cap.h > 0 && cap.h > lanes.message.maxHeight) out.caption = true;
    // laneYields decides the caption; textsToHide which of those sharing step aside: the ones not seen yet
    // first, newest first, and a seen one only for speech, a toast that is not ordinary, a panel or popup,
    // the short boss layout, or with no toast up (as before, oldest first). Otherwise an ordinary toast
    // waits for the seen text (the toast loop below).
    // Under a ringing banner and in the short boss layout the old order stands (oldest first, the newest shows)
    const oldOrder = underRing || bossShort;
    // No toast at all, not "no toast showing": one stepped aside for the text takes no room, and counting that
    // as none let the text step aside for it on the next pass, then the toast for the text, every frame.
    const seenMayHide = oldOrder || panelOpen || speechH > 0 || toastEls.length === 0 || !!dialog
      || toastEls.some(el => !el.classList.contains('hud-lane-yield') && !ordinary(el));
    // Only a seen text on screen is being read. One already stepped aside (for speech, a loud toast, a rewrap
    // after a rotation) waits like an unseen one, so it never pushes a toast on screen aside to come back, and
    // the waiting texts come back oldest first.
    const reading = (el) => typeof el._seenAt === 'number' && !el.classList.contains('hud-lane-yield');
    const flags = textsToHide({ h: sharing.map(i => textH[i]), seen: sharing.map(i => oldOrder || reading(texts[i])),
      fixed: sum([out.caption ? 0 : cap.h, laneSpeechH, toastH]), extra: phoneStays ? 0 : clearAllH, seenMayHide,
      keep: speechH > 0 || toastH > 0 ? 0 : 1 }, yieldBudget);
    const hide = textH.map((h, i) => i < older || panelHeld[i]);
    sharing.forEach((i, k) => { if (flags[k]) hide[i] = true; });
    out.hide = hide;
    // One text taller than the whole lane waits too: its Open and X would be cut off the end (568x320)
    if (fight && !phoneStays && hide.some(h => !h) && textH[textH.length - 1] > budget) hide.fill(true);
    // The same under the open sheet sideways: its line limit is one when none fits, and that one would show
    // cut (568x320 with a tall countdown, or a HUD zoom above 1). It waits, countdown paused, unread badge kept.
    // Under a ringing call's banner too: it shows whole once the call is answered, declined or missed.
    sheetWait = (!!sheetFit.card || underRing) && !phoneStays && textH.length > 0 && textH[textH.length - 1] > budget;
    if (sheetWait) hide.fill(true);
    out.phoneHidden = hide.filter(Boolean).length;
    return out;
  };
  let y = decide();
  // The column would hide it: try the full width, and step aside only if that does not fit either.
  // Not in a fight: full width would cover the fighters, so a caption too tall steps aside.
  if (y.caption && column && !fight && visibleCap && !captionEl.classList.contains(CAPTION_WIDE)) {
    captionEl.classList.add(CAPTION_WIDE);
    captionEl.classList.remove('hud-lane-yield');   // display: none cannot be measured
    captionEl._wideFor = captionEl.textContent;
    cap.h = captionEl._wideH = capOf(captionEl);
    m.messageContent = sum([cap.h, laneSpeechH]);
    lanes = computeLanes(m);
    y = decide();
  }
  if (captionEl && y.caption !== captionEl.classList.contains('hud-lane-yield')) captionEl.classList.toggle('hud-lane-yield', y.caption);
  texts.forEach((el, i) => {
    const hide = y.hide[i];
    el._ringWait = hide && (underRing || i < ringHeld);
    // No toast waits for it meanwhile (notifications.js textHasTurn)
    el._sheetWait = hide && (sheetWait || i < ringHeld || panelHeld[i]);
    const was = el.classList.contains('hud-lane-yield');
    if (hide === was) return;
    el.classList.toggle('hud-lane-yield', hide);
    // The bark system pauses a hidden text's countdown and resumes it when it shows again
    try { el._onLaneYield?.(hide); } catch (e) { /* the bark closed meanwhile */ }
  });
  // A text counts as seen on the first pass that leaves it on screen with no panel or popup over it
  // and has a height: one not laid out yet has not been read, and marking it would put it before an older one
  if (!covered && !popupOver) {
    const now = Date.now();
    texts.forEach((el, i) => { if (!y.hide[i] && textH[i] > 0 && typeof el._seenAt !== 'number') el._seenAt = now; });
  }
  // The container itself no longer steps aside as a whole
  if (phoneEl?.classList.contains('hud-lane-yield')) phoneEl.classList.remove('hud-lane-yield');
  if (y.caption || y.phoneHidden) {
    m.notifyContent = sum([clueShown, toastH, phoneSum(y.hide)]);
    m.messageContent = sum([y.caption ? 0 : cap.h, laneSpeechH]);
    lanes = computeLanes(m);
  }
  // The open tide card is read, so the toasts keep off it (lanes.notify is what the block is placed from)
  const cardRect = shownRect(doc.querySelector(DOOM_CARD));
  if (cardRect) lanes.notify = laneClearOfCard(lanes.notify, cardRect, { min: CARD_BESIDE_MIN * (m.notifyWidth / 600) });
  // A finished task or aim (a brief toast) is never cut (review R2 M4). The caption and texts
  // have stepped aside above; next the other toasts step aside, oldest first (their countdown
  // waits, notifications.js), and they stay aside while a brief line shows. Then the notify lane
  // gets the brief line's height whole (notifyFloor). With no brief line they all come back.
  // An immediate toast (feedback on something the player just did) skips the cap the same way,
  // so on the one-toast phone lane the others step aside for it too.
  // Over a panel or popup the block logic decides instead (placeNotifyBlock)
  const bossHold = bossShort && !panelOpen && !dialog;
  if (dialog || bossHold) { /* nothing steps aside here */ } else if (toastEls.some(priority)) {
    let tH = toastH;
    for (const el of toastEls) {
      if (tH <= lanes.notify.maxHeight) break;
      if (priority(el) || el.classList.contains('hud-lane-yield')) continue;
      const oh = outerHeightOf(el);
      if (oh > 0) el._laneH = oh;
      tH = Math.max(0, tH - oh);
      yieldToast(el, true);
      m.notifyContent = sum([clueShown, tH, phoneSum(y.hide)]);
      lanes = computeLanes(m);
    }
    if (tH > lanes.notify.maxHeight) {
      m.notifyFloor = tH;
      lanes = computeLanes(m);
    }
  } else {
    // With no brief line the toasts come back oldest first, each only when it fits whole next to
    // what shows (as texts do): until then it stays aside with its countdown paused, and shows
    // when the speech line or text that needed the room ends (review R3 m1). A toast with
    // nothing else to share the lanes with always comes back.
    let tH = toastH;
    // A phone text being read (seen, showing) keeps its place: an ordinary toast that would crowd it waits,
    // newest first, countdown paused, and comes back below once the text has gone. Other toasts never wait
    // here (textsToHide has the text step aside for them). Not under a panel, whose own rules stand.
    if (!panelOpen && texts.some((el, i) => !y.hide[i] && typeof el._seenAt === 'number')) {
      for (const el of [...toastEls].reverse()) {
        if (sum([tH, phoneSum(y.hide)]) + m.messageContent <= budget) break;
        if (el.classList.contains('hud-lane-yield') || !ordinary(el)) continue;
        const oh = outerHeightOf(el);
        if (oh > 0) el._laneH = oh;
        tH = Math.max(0, tH - oh);
        // Never on screen yet: a panel opening while it waits replays it after the close instead of
        // dismissing it as read (notifications.js holdRecentNotifications), as placeNotifyBlock's speech wait does
        if (!el._lanesShown) { el._speechWaiting = true; el._textWaiting = true; }
        yieldToast(el, true);
        m.notifyContent = sum([clueShown, tH, phoneSum(y.hide)]);
        lanes = computeLanes(m);
      }
    }
    for (const el of toastEls) {
      if (!el.classList.contains('hud-lane-yield')) continue;
      const back = el._laneH || 0;
      let message = m.messageContent;
      let fits = sum([tH + back, phoneSum(y.hide)]) + message <= budget;
      // The caption gives way to a toast (laneYields), but a toast stepped aside has no height there, so the
      // caption of an object the player stands beside would keep it waiting for good
      const capAway = !fits && !y.caption && cap.h > 0;
      if (capAway) {
        message = sum([0, laneSpeechH]);
        fits = sum([tH + back, phoneSum(y.hide)]) + message <= budget;
      }
      if (!fits && (tH > 0 || phoneSum(y.hide) + message > 0)) break;
      if (capAway) {
        y.caption = true;
        captionEl.classList.add('hud-lane-yield');
        m.messageContent = message;
      }
      if (el._textWaiting) { el._textWaiting = false; el._speechWaiting = false; }
      yieldToast(el, false);
      tH += back;
      m.notifyContent = sum([clueShown, tH, phoneSum(y.hide)]);
      lanes = computeLanes(m);
    }
  }
  const body = doc.body;
  if (body) {
    body.classList.toggle('hud-compact', m.compact);
    body.dataset.hudLanes = 'on';
  }

  // Notify lane: toasts, then phone texts
  const toasts = doc.getElementById('notification-container');
  const phone = doc.getElementById('npc-bark-container');
  const n = lanes.notify;
  if (bossHold && toasts) {
    // Widths first, so heights are measured as they will show
    setPx(toasts, 'width', n.width);
    if (speechEl) setPx(speechEl, 'width', lanes.message.width);
    holdBossToasts(toasts, speechEl, speechContentOf(speechEl));
  }
  const clueFits = clueShown > 0 && clueShown <= n.maxHeight;
  const nHeights = [clueFits ? clueShown : 0, toasts && !prevBlock.away ? toasts.scrollHeight * zoomOf(toasts) : 0, 0];
  // Short-screen boss fight: the toasts' own 4 px margin (css/boss-bar.css) is the only gap
  const nStack = stackMembers(nHeights, n.maxHeight, bossShort ? 0 : LANE_GAP);
  // No overflow clip on the layer: the card flies out of it into the casebook button
  if (clueEl) {
    clueEl.style.position = 'fixed';
    setPx(clueEl, 'top', n.top + nStack[0].offset);
    clueEl.style.bottom = 'auto';
    clueEl.style.right = 'auto';
    setPx(clueEl, 'left', n.left);
    setPx(clueEl, 'width', n.width);
    clueEl.style.maxWidth = 'none';
    clueEl.dataset.lane = 'notify';
    // Placed now, so it may show; a lane too short for the card yields it and the toasts keep the room.
    // The popup reads data-yielded and raises the clue's "Noted" toast instead.
    const yielded = clueH > 0 && !clueFits;
    clueEl.style.visibility = yielded ? 'hidden' : '';
    if (yielded) clueEl.dataset.yielded = '1'; else delete clueEl.dataset.yielded;
  }
  [toasts, phone].forEach((el, i) => {
    if (!el) return;
    el.style.position = 'fixed';
    setPx(el, 'top', n.top + nStack[i + 1].offset);
    el.style.bottom = 'auto';
    el.style.right = 'auto';
    setPx(el, 'left', n.left);
    setPx(el, 'width', n.width);
    el.style.maxWidth = 'none';
    setPx(el, 'maxHeight', nStack[i + 1].maxHeight);
    // One toast under the boss bar: not clipped, so the close button's touch target stays whole
    // Slim tide toasts likewise: the X's target reaches past the slim toast's edge
    el.style.overflow = (bossHold || tideShort) && el === toasts ? 'visible' : 'hidden';
    el.dataset.lane = 'notify';
  });
  if (phone) phone.style.flexDirection = 'column';

  // Message lane, from the dock upwards: the caption, then speech
  const caption = doc.getElementById('hud-info-label');
  const speech = doc.getElementById('npc-speech-container');
  const g = lanes.message;
  const capShown = caption && caption.classList.contains('visible') && !caption.classList.contains('hud-lane-yield') ? heightOf(caption) : 0;
  const mStack = stackMembers([capShown, 0], g.maxHeight);
  if (caption) {
    setPx(caption, 'bottom', g.bottom + mStack[0].offset);
    setPx(caption, 'maxHeight', mStack[0].maxHeight);
    caption.style.overflow = 'hidden';
    caption.dataset.lane = 'message';
  }
  const kit = kitUnderSpeech(doc, speech);
  const kitBox = kit ? placeKitSpeech(speech, kit, m.vw) : null;
  if (kitBox) {
    // placed
  } else if (speech && bossShort) {
    // In the top lane under the toasts and texts: the room between the lanes stays clear for the fight
    const spot = bossShortSpeechSpot({ notifyTop: n.top, phoneOffset: nStack[2].offset, phoneH: phone ? heightOf(phone) : 0,
      dockTop: Number.isFinite(m.dockTop) ? m.dockTop : m.vh });
    speech.style.position = 'fixed';
    setPx(speech, 'top', spot.top);
    speech.style.bottom = 'auto';
    setPx(speech, 'left', g.left);
    setPx(speech, 'width', g.width);
    setPx(speech, 'maxHeight', spot.maxHeight);
    speech.style.overflow = 'hidden';
    speech.dataset.lane = 'message';
  } else if (speech && speechTop) {
    speech.style.position = 'fixed';
    setPx(speech, 'top', speechTop.top);
    speech.style.bottom = 'auto';
    setPx(speech, 'left', speechTop.left);
    setPx(speech, 'width', speechTop.width);
    setPx(speech, 'maxHeight', Math.max(0, (Number.isFinite(m.dockTop) ? m.dockTop : m.vh) - speechTop.top - LANE_GAP));
    speech.style.overflow = 'hidden';
    speech.dataset.lane = 'message';
  } else if (speech) {
    speech.style.position = 'fixed';
    setPx(speech, 'bottom', g.bottom + mStack[1].offset);
    speech.style.top = 'auto';
    setPx(speech, 'left', g.left);
    setPx(speech, 'width', g.width);
    setPx(speech, 'maxHeight', mStack[1].maxHeight);
    speech.style.overflow = 'hidden';
    speech.dataset.lane = 'message';
  }
  // In a fight the toast block keeps off the fighters and off the speech line's whole height (its
  // box may be cut this pass), and may use the mirrored right column (placeNotifyBlock)
  // Held sideways on a short phone, in a fight or not, a toast shown alone waits for the speech line
  // (placeNotifyBlock), measured at its natural height for the same reason
  // (the short-screen boss layout holds its own toasts: holdBossToasts)
  lanes.sideways = column && !bossShort;
  // The box sits on the bottom but its cards run down from its top, the showing ones above the waiting:
  // the line to keep off starts at the top of the box (speechH when that is taller still)
  const boxH = Math.max(Math.min(contentOf(speechEl), mStack[1].maxHeight), speechH);
  const sTop = lanes.sideways && speechH > 0 ? Math.round(m.vh - g.bottom - mStack[1].offset - boxH) : null;
  lanes.speech = sTop === null ? null : { left: g.left, top: sTop, right: g.left + g.width, bottom: Math.round(sTop + speechH) };
  // Over the fingerprint kit it is elsewhere, and the phone texts and toasts keep off it (placeNotifyBlock)
  if (kitBox) lanes.speech = lanes.kitSpeech = kitBox;
  if (fight) {
    const col = lanes.notify.width;
    lanes.fight = { column: col, box: fightBox({ vw: m.vw, vh: m.vh, column: col }), speech: lanes.speech,
      mirror: { ...lanes.notify, left: m.vw - SIDE_GUTTER - col } };
  }
  const ringSpot = placeRingLayer(doc, win, lanes, measure, timerBox, { panelOpen, bossBox });
  const pillMoved = sizePill(doc, m, ringSpot, timerPlace?.name === 'strip' ? timerPlace.pillEdge : null);
  const block = placeNotifyBlock(doc, win, lanes, measure, prevBlock, ringSpot, timerBox, m.dockTop, clueFits ? clueShown : 0, dialog, bossHold);
  win.__hudLanes = { measured: m, lanes, boss, ringSpot, timerSpot: timerPlace, notifyAway: block.away, notifySpot: block.spot, toastSpot, pendingAnswers,
    fightColumn: m.fightColumn || 0 };
  if (speech && speech.classList.contains('speech-covered') !== !!block.coversSpeech) speech.classList.toggle('speech-covered', !!block.coversSpeech);
  // Only held sideways (and released on turning upright): desktop and portrait are as they were
  const sticky = !!toasts && Array.from(toasts.children).some(t => t._toast && !(t._toast.duration > 0));
  // A panel opened over the top stack keeps its waiting lines waiting, under the same age and card limits
  const frozen = !m.compact && panelOpen && !!speech?.querySelector(`.npc-bark.${SPEECH_WAITING}`);
  const speechChanged = holdSpeechCards(speech,
    frozen ? Infinity : speechTop || (column && !kitBox) ? (parseFloat(speech?.style.maxHeight) || 0) * (speech ? zoomOf(speech) : 1) : null,
    !!block.coversSpeech && !sticky, !!speechTop || frozen, frozen);
  return { measured: m, lanes, block, speechChanged, pillMoved };
}

/**
 * Keep the lanes placed: on resize, whenever a member or an anchor changes size, and when HUD
 * pieces come and go (Block/Punch appear in a fight). Placement waits for the next frame and
 * runs once per frame at most.
 */
export function startHudLanes(doc = document, win = window) {
  if (win.__hudLanesStarted) return win.__hudLanesStarted;
  // `queued` is true exactly while a frame for applyLanes is queued; an explicit call queues one
  // unless one already is. The panel throttle below has its own timer and never touches it.
  let queued = false;
  const cursor = { map: new WeakMap(), dirty: null };
  const perf = win.performance;
  const run = () => {
    queued = false;
    const timing = !!win.__hudLanesTiming && typeof perf?.mark === 'function';
    if (timing) perf.mark('hud-lanes-relayout-start');
    try {
      applyLanes(doc, win, { cursor });
      syncPanelWatch();
    } catch (e) {
      console.debug('[hud-lanes]', e);
      try { failOpenToasts(doc, win); } catch (e2) { /* the toasts' own hard release stands behind this */ }
    }
    // From here only what the panel observers report is read again
    cursor.dirty = watching.length ? [] : null;
    if (timing) {
      try {
        perf.mark('hud-lanes-relayout-end');
        perf.measure('hud-lanes-relayout', 'hud-lanes-relayout-start', 'hud-lanes-relayout-end');
      } catch (e) { /* no user timing */ }
      perf.clearMarks?.('hud-lanes-relayout-start');
      perf.clearMarks?.('hud-lanes-relayout-end');
    }
  };
  const relayout = () => {
    if (queued) return;
    queued = true;
    win.requestAnimationFrame(run);
  };
  win.addEventListener('resize', relayout);
  // Changes inside an open panel re-place the banner and the toasts at most once per
  // PANEL_THROTTLE_MS, with a trailing call so the last state is always placed (toast plan 2.8)
  let thrTimer = null;
  let thrLast = -Infinity;
  const throttled = () => {
    if (thrTimer) return;
    const wait = PANEL_THROTTLE_MS - (Date.now() - thrLast);
    if (wait <= 0) { thrLast = Date.now(); relayout(); return; }
    thrTimer = setTimeout(() => { thrTimer = null; thrLast = Date.now(); relayout(); }, wait);
  };
  // While a toast or the banner shows, every minigame container and the shown popup are watched:
  // anything that appears, moves or changes class inside re-places them. The set is re-checked
  // on every relayout, so a container shown later is picked up; observers are only re-attached
  // when it changes.
  let watching = [];
  const panelMo = typeof win.MutationObserver === 'function' ? new win.MutationObserver((records) => {
    if (cursor.dirty) for (const r of records) cursor.dirty.push(r.target);
    throttled();
  }) : null;
  const panelRo = typeof win.ResizeObserver === 'function' ? new win.ResizeObserver(() => { cursor.dirty = null; throttled(); }) : null;
  const syncPanelWatch = () => {
    // Only while a toast or the banner shows over an open panel (review R1 n3): lane toasts with
    // nothing open do not attach observers to hidden scene DOM
    // The countdown counts too: it moves when what is inside the open panel moves
    // The element is always in the page and is hidden by display:none, so it must be shown (R1 M1)
    const tEl = doc.querySelector(TIMER);
    const timerUp = !!tEl && !tEl.classList.contains('hidden') && !!shownRect(tEl) && panelOpenIn(doc, win);
    const up = timerUp || !!kitUnderSpeech(doc, doc.getElementById('npc-speech-container')) || ((!!doc.querySelector('#phone-ring-layer .incoming-call') || !!doc.querySelector('#notification-container .notification')
      || barkOverMinigame(doc, win))
      && (panelOpenIn(doc, win) || !!doc.querySelector('#phone-ring-layer .incoming-call')));
    const want = up ? [...doc.querySelectorAll('.minigame-container'),
      ...POPUP_ROOTS.map(sel => doc.querySelector(sel)).filter(el => el && shownRect(el))] : [];
    if (want.length === watching.length && want.every((el, i) => el === watching[i])) return;
    panelMo?.disconnect();
    panelRo?.disconnect();
    cursor.dirty = null;
    watching = want;
    for (const el of want) {
      panelMo?.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden', 'disabled'] });
      if (panelRo) {
        panelRo.observe(el);
        const frame = el.querySelector('.minigame-game-container, .laptop-screen');
        if (frame) panelRo.observe(frame);
      }
    }
  };
  const ro = typeof win.ResizeObserver === 'function' ? new win.ResizeObserver(relayout) : null;
  const watched = new Set();
  const watch = () => {
    if (!ro) return;
    for (const sel of [...TOP_BAR, ...DOCK, BOSS_BAR, '#notification-container', '#hud-info-label', '#npc-bark-container', '#npc-speech-container',
      ...TOP_CENTRE]) {   // shown or hidden, the speech stack moves
      const el = doc.querySelector(sel);
      if (el && !watched.has(el)) { watched.add(el); ro.observe(el); }
    }
  };
  // Pieces added later (the objectives panel, Block/Punch), caption show/hide, toasts in and out
  const attached = new Set();
  let mo = null;
  const attach = () => {
    const cap = doc.getElementById('hud-info-label');
    if (cap && !attached.has(cap)) { attached.add(cap); mo.observe(cap, { attributes: true, attributeFilter: ['class'] }); }
    const toasts = doc.getElementById('notification-container');
    if (toasts && !attached.has(toasts)) { attached.add(toasts); mo.observe(toasts, { childList: true }); }
    // A text or speech line added to a lane already at its maxHeight changes no size, so the
    // ResizeObserver says nothing: the new one would sit off the end until the next pass
    for (const id of ['npc-bark-container', 'npc-speech-container']) {
      const box = doc.getElementById(id);
      if (box && !attached.has(box)) { attached.add(box); mo.observe(box, { childList: true }); }
    }
    // The incoming-call banner comes and goes inside its layer (item 5d)
    const ring = doc.getElementById('phone-ring-layer');
    if (ring && !attached.has(ring)) { attached.add(ring); mo.observe(ring, { childList: true, attributes: true, attributeFilter: ['class'] }); }
    // A workstation popup opening or closing (display toggled) hides or returns a ringing banner
    for (const sel of POPUP_ROOTS) {
      const pop = doc.querySelector(sel);
      if (pop && !attached.has(pop)) { attached.add(pop); mo.observe(pop, { attributes: true, attributeFilter: ['style'] }); }
    }
  };
  mo = new win.MutationObserver((records) => {
    // The measuring hosts come and go on body; that must not queue another pass (review R1 M1)
    const real = records.some(r => ![...r.addedNodes, ...r.removedNodes].every(isMeasureHost) || (!r.addedNodes.length && !r.removedNodes.length));
    if (!real) return;
    for (const r of records) for (const a of r.addedNodes) if (a.classList?.contains('game-confirm-overlay') || a.classList?.contains('minigame-container')) stampPopupOpen(a);
    watch(); attach(); relayout();
  });
  mo.observe(doc.body, { childList: true });
  watch();
  attach();
  relayout();
  win.__hudLanesStarted = { relayout, stop: () => {
    ro?.disconnect(); mo.disconnect(); panelMo?.disconnect(); panelRo?.disconnect(); watching = [];
    clearTimeout(thrTimer); thrTimer = null;
    win.removeEventListener('resize', relayout); win.__hudLanesStarted = null;
  } };
  win.hudLanesRelayout = relayout;
  return win.__hudLanesStarted;
}
