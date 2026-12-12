# Fable side notes (read-only investigation, 3 Dec 2026)

Three questions, answered from the code and scenario files as they stand on build/deduction.
Nothing was changed, and no database was queried.

## (a) Phone punch button next to the talk or interact prompt

**Short answer:** the interact caption (`#hud-info-label`) is non-interactive
(`pointer-events: none`), so it cannot take a tap. The real mis-tap risk is between Punch and
Block, which sit 12 px apart on narrow phones, and whose visual rings overlap.

Punch and Block (`public/break_escape/js/ui/hud.js`, `public/break_escape/css/hud.css`):

- Created in `createCombatButtons()`, hud.js:214-253. Block is added first (left), Punch second
  (right), hud.js:218-221. Skipped when `attacksDisabled()`, hud.js:76-78.
- Punch fires on `touchstart` and left `mousedown`, not on release, hud.js:225-230. A finger
  that slides off Punch still throws it, and it cannot be cancelled.
- Block holds on `touchstart`, releases on `touchend`/`touchcancel`, hud.js:232-248.
- Container `#combat-buttons`, hud.css:142-158: `position: fixed`, `right: 24px`,
  `bottom: calc(116px + tray-scrollbar)`, `gap: 28px`, `z-index: 1100`, `touch-action: none`.
- Narrow phones (max-width 480px): `gap: 12px`, hud.css:175-179.
- Wide screens or short landscape (min-width 900px, or landscape with max-height 500px): the pair
  drops to the inventory strip's row, hud.css:161-171.
- Button: 64px square, hud.css:181-188. Its bezel is a box-shadow, 11px outside the box, which does
  not take layout space (hud.css:192-198). So on narrow phones the rings overlap by about 10px
  (12 - 22). On wider screens they sit about 6px apart (28 - 22).
- Icon 64px with a 30px circle clip, hud.css:207-215. Caption 10px, `bottom: -24px` under the button,
  hud.css:220-231.
- Themed skins (`[data-ui-theme]`): button 68px, strip 108px, caption `bottom: -28px`,
  ui-themes.css:524-528 and 551-554. Themed buttons have no box-shadow ring, so the 12 px or 28 px
  gap is the edge-to-edge gap.

Interact caption (`#hud-info-label`):

- Shows the nearest interactable's name and text, set from `info-label.js`. Touch-only labels
  last 1500 ms (`TOUCH_LABEL_MS`, info-label.js:39). `setHudLabel` is at info-label.js:68-73.
- Base position, hud.css:382-412: `position: fixed`, `bottom: 120px`, `z-index: 1050`,
  `pointer-events: none`, `width: max-content`, `max-width: min(720px, ...)`.
- Phone portrait (max-width 899.98px and portrait, or max-height 500px+): `bottom: 200px`, plus the
  scrollbar, hud.css:428-436. That leaves about 9 px between the caption's bottom edge and the
  bottom of Punch's ring (200 - (116 + 64 + 11) = 9). In a themed skin it is about 16 px
  (200 - (116 + 68)). By specificity this phone rule beats the themed `bottom: 148px` at
  ui-themes.css:580.
- Dead CSS: `.npc-interaction-prompt` ("Press E to talk") is styled in
  `public/break_escape/css/npc-interactions.css:7-67`, but no JS in `public/break_escape/js` creates
  that element. Only `npc-world-bubbles.js:97` and `hud.css:19` name it. The live talk and interact
  caption is `#hud-info-label`.

Risk, in order: (1) Block and Punch 12 px apart on narrow phones, with Punch firing on touch-down;
(2) the caption at 9 px above the Punch ring, which cannot be tapped but sits close enough to be read
as part of the button cluster; (3) on wider phones, the 6 px ring gap.

## (b) Lodge tide gauge: does it warn well before the undercroft?

**Short answer:** yes, the gauge is on screen from the briefing and the foyer has a readable board,
but the only spoken warnings are at 50 and 70. The rite prompt at 100 is a confirm dialog, reached
after three mistakes.

The gauge (`scenarios/eh_lodge/scenario.json.erb`, `doom` block at lines 5083-5140):

- Start: `doom_start = 23` (line 6), which is 1.2 ft on the HUD (0.05 ft per point).
- Shown from `eh_briefing_done` (`showWhen`). Its description says the tide is "rising in the
  undercroft ... Mistakes bring it in sooner" (line 5086).
- Passive drift: +0.5 per minute from the briefing until 35, paused during VM, conversation and
  minigame. Drift alone cannot reach the first mark at 50.
- Sources (lines 5096-5101): wrong_call +27 (up to 3 times), vouched +27 (up to 2), right_call +1
  (up to 5), right_clear -3 (up to 3), word_out +3 (once). Four of the five have `toast: false`.
  word_out has no `toast` key, so whether it toasts depends on the engine default. Not checked.

Marks and what the player is told:

| Level | HUD ft | What happens |
|---|---|---|
| 50 "stirs" | 2.5 | Handler toast: "The tide's turned early. They've moved the rite up." |
| 70 "robes" | 3.5 | Handler toast: "Another foot. There are robes on the vestry stairs now." |
| 100 "rite" | 5.0 | Confirm dialog, no toast: "The water's in the undercroft, and the rite has begun..." Buttons "Name someone first" / "Go below" if verdicts are missing, otherwise "One moment" / "Go below". Confirming runs `verdict_close`. |

Timing in plain numbers, from 23:

- One wrong call (+27) reaches 50. The first toast therefore comes on the first mistake, before
  anyone is in the undercroft.
- Two wrong calls (77) pass both 50 and 70.
- Three of the +27 items (any mix of wrong calls and vouches) reach 104, which fires the 100 rite
  dialog. This is the only point where the player is told the rite has begun.

The board (`lodge_tide_board`, line 547) is in the `lodge_foyer` room block (room starts line 139,
objects around line 425), not the undercroft. It is readable and shows the live level in words
(`tide_line`, lines 11-19; variants at lines 28-31):

- Under 30: "X ft. Slack water." (23 reads "1.2 ft. Slack water.")
- 30-49: "X ft."
- 50-69: "X ft and rising." (50 reads "2.5 ft and rising.")
- 70-89: "X ft and rising fast." (70 reads "3.5 ft and rising fast.")
- 90 and up: "X ft. The lower steps are under." (90 reads "4.5 ft. The lower steps are under.")

Gaps: there is no toast at 90, and no warning between 70 and the 100 dialog other than the board
wording. The pilots' tide clock (`lodge_tide_clock`, line 1071) is flavour, not the gauge.

## (c) Hacktivity course pass marks near 50-60%

**Short answer:** no pass mark is set in code, config or seeds. Pass marks are an optional,
organiser-set value per listing, with nothing set by default. Nothing in the repo sets one near
50-60, and the live database was not checked.

What exists (grep of `app/`, `config/`, `db/seeds*`, read-only):

- The model: `awareness_pass_percent`, an integer 1-100 or blank, with blank meaning no pass mark.
  Validation is at `app/models/concerns/awareness_settable.rb:102`, `:206-211` (value) and
  `:327-333` (range). It is set on the listing (GameSlot), and the effective value resolves
  listing, then event, then org (`app/models/game_slot.rb:269-274`). It applies only to after-check
  listings (`game_slot.rb:187-194`, `:431-438`).
- Effect: `app/services/event_progress.rb:379-388` marks a concluded attempt `below_pass_mark` when
  `result[:percent] < pass_percent`. Lines 74 and 84 turn that into a `:below_pass` state.
  `app/helpers/progress_helper.rb:71` shows the label "Ended, below the pass mark".
- Awareness score: 100 once concluded and at or above any pass mark, else 0
  (`app/views/game_slots/_form.html.erb:151`, `app/services/event_progress.rb:354`).
- Forms and params: `app/views/shared/_awareness_settings_fields.html.erb:65-73` (the number field,
  min 1, max 100, "Blank: no pass mark"), plus the permitted params in `orgs_controller.rb:112`,
  `events_controller.rb:772,814` and `game_slots_controller.rb:405`.
- Seeds: `db/seeds/awareness_event.rb` and `db/seeds/licence_to_hack_event.rb` set no
  `awareness_pass_percent`. Grep finds no pass value anywhere under `db/`. `config/initializers/break_escape.rb:120-127`
  passes awareness settings to the game but sets no pass value.

Not checked: the score calculation itself (`policy_score` in `app/jobs/game_scoring_job.rb:104-107`)
comes from outside this repo, so I could not confirm whether a LOST score of 55-65 is the same
percent the pass mark is compared with. Live `awareness_pass_percent` values in the database were
not queried, by instruction. An organiser could still have set one through the form.
