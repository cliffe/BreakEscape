// Landing checklist (this branch must NOT land without the 48 px art):
//   [ ] the 48 px art batch lands in the SAME train (today 52 glyph PNGs in assets/icons/deduction are still 32x32);
//   [ ] `node tools/check-icon-art.mjs` exits 0 (every deduction glyph PNG is ICON_ART_PX square). test/js/icon-art-landing.test.mjs runs it:
//       a warning normally (the art batch is not in yet), a FAILURE with MERGE_BATCH=1, so the train refuses a landing without the art.
// The deduction icon art size in px: the ONE source. This branch needs the 48 px art batch (every deduction glyph PNG is 48x48); it does not
// land without it, and there is no 32 px fallback (the 60 px tile frames, the 2x maths and the tests are all built on 48).
// Import-free on purpose (data: URL test harnesses load these modules one by one).
// Mirrors that cannot import it, each pinned to this value by test/js/social-deduction-board-icons-view.test.mjs:
//   --ded-art-px in css/intel-board-deduction-icons.css (CSS cannot import JS)
//   ICON_ART_PX in systems/notifications.js (a dozen toast test harnesses load it as a data: URL and inline only its three small util imports, so it cannot import this module too)
export const ICON_ART_PX = 48;
