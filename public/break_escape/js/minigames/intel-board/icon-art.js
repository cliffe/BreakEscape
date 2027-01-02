// The deduction icon art size in px: the ONE source. Every deduction glyph PNG is 48x48 (the 48 px PixelLab set); there is no 32 px
// fallback (the 60 px tile frames, the 2x maths and the tests are all built on 48). `node tools/check-icon-art.mjs` checks every PNG,
// and test/js/icon-art-landing.test.mjs runs it (a FAILURE with MERGE_BATCH=1).
// Import-free on purpose (data: URL test harnesses load these modules one by one).
// Mirrors that cannot import it, each pinned to this value by test/js/social-deduction-board-icons-view.test.mjs:
//   --ded-art-px in css/intel-board-deduction-icons.css (CSS cannot import JS)
//   ICON_ART_PX in systems/notifications.js (a dozen toast test harnesses load it as a data: URL and inline only its three small util imports, so it cannot import this module too)
export const ICON_ART_PX = 48;

// The two kinds of job a person can give. The chats (choice-kinds.js) and the task list (ui/objectives-panel.js) draw the same two
// pictures; test/js/influence-view.test.mjs keeps the three the same.
const ICONS = '/break_escape/assets/icons/';
const JOB_KINDS = Object.freeze({
    quest: Object.freeze({ icon: `${ICONS}kind-quest.png`, label: 'Quest', hint: 'Quest: this could change things' }),
    favour: Object.freeze({ icon: `${ICONS}kind-favour.png`, label: 'Favour', hint: 'Favour: this raises their influence' })
});
/** The job a `kind` field names, or null (a quest with no kind draws no icon). */
export const jobKind = (kind) => (typeof kind === 'string' && Object.prototype.hasOwnProperty.call(JOB_KINDS, kind) ? JOB_KINDS[kind] : null);
