# Icon board core packets, review R1 (3 Dec 2026)

Scope: A1 (617734d7a, c2f7eb2d5), A2 (65b84296e), B2 (434e5e3f1), B3 (c57ca13bb), B1 (e98b60ec9) against
ICON_BOARD_PLAN §1 to §10. Fixes are in the commits listed at the end.

## Verdicts

| Packet | Verdict |
|---|---|
| A1 model and strings | Pass. Key grammar, Fits (counting off, own-cell signature), tri-state leaves, strip cases a to e and count, nudge values and countTip all match the plan. Findings L1, L2. |
| A2 placeholders | Pass. 63 PNGs, names match §4 exactly, sizes 32/44/16/44x20. |
| B2 schema, validator, PUBLIC_KEYS | Pass after fixes. F3 (profile icon rejected by the schema), F4 (missing clue icon only a warning), F9 (placeholder names), F10. Commit 434e5e3f1 also swept in unrelated DL33 task-key edits (F11, process). |
| B3 runtime and toast | Pass. Snapshot is inside the queued job, local diff has parity test, no new import, markTipSeen idempotent and outside `ded_seen:`. Finding L3 (/none toast). |
| B1 view and CSS | Pass after fixes. F1 (text view altered), F2 (phone sheet), F5 (English constants), F6. |

## Findings

| Id | Sev | Finding | Status |
|---|---|---|---|
| F1 | High | The icon stylesheet is linked for every deduction board. Unscoped `.ded-cell-shown/-hidden/-destroyed { background-image: tile PNG !important }`, `.ded-radio.is-on::after` and `.ded-cell:focus-visible` hit the text view's cells and marks, breaking "text view unchanged when boardView is absent". | Fixed 485b53c82: all rules scoped to `.ded-icons`; CSS scope test plus a real-engine computed-style check. |
| F2 | High | Phone key sheet (`absolute; inset:0`) had the sticky `.ded-key` as containing block, so it was clamped to the 44 px bar (measured 358x44). | Fixed f040c4308 (open key is `position: static`); real-browser layout test fails without it. |
| F3 | High | Schema: `profiles[].icon` was inserted inside `parts` (a stray keyword), so profile `icon` was rejected as an additional property. | Fixed 82a515bae, test. |
| F4 | Med | A clue with no icon under `boardView: "icons"` was a warning, but the model silently falls back to the text view for the whole case. | Fixed 430876485: error. Slots keep the warning. |
| F5 | Med | B1 hard-coded "no", "has", "ruled out", "not found" and the pip name's "of". | Fixed 003d707a2 (+ b1ca35baa pin): `leafNo`, `leafHas`, `leafRuledOut`, `leafNotFound`, `supplyCount`, overridable, in the schema strings list. |
| F6 | Low | `.ded-rowfull` drew the 32 px PNG at 24 px (not 1x/2x). | Fixed f040c4308. |
| F7 | Low | `nudge: "afterTip"` with `countTip: false` can never show the chip. | Fixed 430876485: DL45 warning. |
| F8 | Low | View stylesheet test had a vacuous `|| true` assertion. | Replaced by real pixel-art checks (whole font sizes, 2 px borders). The old line remains, harmless. |
| F9 | Low | Schema string descriptions said `<n>` and `<slot>`; the engine fills `<k>` and `<slot label>`. | Fixed 82a515bae, test. |
| F10 | Info | `deduction-view.js doomView()` copies the 15 % near rule of `doom-bar-ui.js`. | Open: import the shared helper when the harness lists allow. |
| F11 | Info | 434e5e3f1 included other agents' DL33 hunks (not B2's). | Process note only. |
| L1 | Low | Non-overridable `fitsLive`, `cellNewSuffix` (", new") and `cellMarkedSuffix` strings; a Fits line with no outlined tiles (a `not`-only rule) reads "Name:  fits Line". | Open. |
| L2 | Low | Key sheet is not a dialog: focus is not moved or trapped. Key line `aria-label` plus visible `.ded-cap` can be read twice. | Open (focus stance is in plan §11). |
| L3 | Low | The "Noted" toast for a `/none` clue shows the base icon without the slash, so "no study code" shows the bare keypad. | Open (needs a composed icon in notifications). |

## Checks with no finding

Hidden and destroyed tiles carry no clue, icon or fact id (DOM, aria, getTestState); `data-fact` only on found tiles.
No server data added (two PUBLIC_KEYS only) and no player_state growth beyond the one planned `ded_tip:count`; call memory is in memory.
Textcontent everywhere (no innerHTML in the view, tested). Roving tabindex, Escape layers, Words `aria-pressed` with
throwing storage, reduced motion (all animations covered) all present and tested. Doom chip hidden when the bar is not shown.

## Tests run

All social-deduction*, deduction-*, validator-social-deduction*, notifications*, doom-* JS files plus the files that read
the schema or strings: 45 files pass. Rails `deduction_case_test` and `deduction_scenario_schema_test` pass under the
tests lock. rubocop on scripts/validate_social/deduction.rb: no offences. New tests:
validator-social-deduction-icons-schema, social-deduction-board-icons-css-scope, social-deduction-board-icons-phone-layout
(the last two use Playwright's Chromium and skip without it).

## Commits

82a515bae schema; 003d707a2 strings; f040c4308 phone sheet and row-full; 430876485 validator; 485b53c82 CSS scope; b1ca35baa pin.
