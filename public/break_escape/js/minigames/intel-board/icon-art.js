// The deduction icon art size in px: the ONE source. This branch needs the 48 px art batch (every icon PNG is 48x48); it does not
// land without it, and there is no 32 px fallback (the 60 px tile frames, the 2x maths and the tests are all built on 48).
// Import-free on purpose (data: URL test harnesses load these modules one by one).
// Mirrors that cannot import it, each pinned to this value by test/js/social-deduction-board-icons-view.test.mjs:
//   --ded-art-px in css/intel-board-deduction-icons.css (CSS cannot import JS)
//   ICON_ART_PX in systems/notifications.js (a dozen toast test harnesses load it as a data: URL, so it has no imports)
export const ICON_ART_PX = 48;
