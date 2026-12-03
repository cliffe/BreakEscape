# Owner answers to BE0's form (3 Dec 2026, second batch)

Relayed by BE0 (the integrator) from the owner's form. Owner notes are quoted exactly. "Differs" marks a pick that is not what was built.

## Direction notes (these shape the rest)

- **deduction_board_default: OTHER.** "These have too much text, there should be an icon view. The game mechanic was designed inspired by Horror on the Orient Express The Board Game, which has clues as icons, with a clear key of the combinations of icons that indicate a cultist (and number of slots per NPC suspect)"
- **lodge_profiles_lore: b** (keep the checklist profiles), BUT: "Use iconography -- the player needs some deduction, but most of the fun from the game is solving the puzzle of how to get the clues, and the satisfaction of feeling like Sherlock for putting the clues together (even if it's really just a simple deduction). It's not meant to be hard to put the clues together. The game should be fairly light. They get to put social engineering, physical pen testing skills like keyloggers, etc, into play to gather the clues. The board should be clear icons representing the clues, and an icon guide that shows what combinations of icons result in matching the cultists/agents/guilty."
- **sc6_chips: a.** "Honestly the example screenshot of reporting to HR looks a bit boring for Eldrich Hacker -- let's focus on putting different security/OSINT tools and SE into play. Eldrich Hacker doesn't need to 'teach', except through the gameplay"
- **sc3_favour_pull: a**, but "Rather than a cost of innocent favours, a more punishing penalty for helping cultists. If they just guess incorrectly for every NPC, it should be practically impossible to win, and so the player has an incentive to engage in the deduction game, while an action oriented player is free to skip some of this by guessing."
- **punch_knockback: OTHER.** "m01-m10 is going to be human playtested soon, a more interesting combat system is a positive, and it's currently on the easy side. Some settings such as special attacks, and behaviour of NPCs is already set per NPC (which means this is possible to build upon). So a mix of engine updates to make combat interesting, and scenario settings. It might suit Eldrich Hacker theme to have firearms, and spells, TBC." BE0 asks for the combat plan to be reviewed before anything is built, because engine changes affect m01–m10.
- **lodge_lighting_taste: a**, but "The rooms need complete redesigning created using the usual room dressing cycle" (the mission-room-dressing skill, then lighting).
- **lodge_art_page: done.** "Gemini A: charcoal suit. Monster: Use something similar to this prompt 'Dagon, lovecraftian deep one, fish man. Character design against a plain background' (And update the story to be about Dagon). Cultist: Edit to remove the pouch, make a male and female version. Cast: fine. Cultist: A"

## Other picks

- doom_bar_look: adjust (**differs**). "Make the skull indicator larger, add Tide sideways"
- credits_case_closed: a ("Case closed" line). "The credits screen is the end, and at that point the game is over. If they complete the game, and try to load up that same game, it's already reached it's end."
- lodge_solved_finale: a. "The monster/finale should show partial health, so it's clearly obvious that they are starting with less than the possible max health"
- sc7c_client_crossable: a. "Best effort -- if they can talk to the NPC, the server accepts the possible outcomes"
- sc1_nudge, sc6_close, sc3_wait: a. "Use your own judgement based on my other comments"
- lodge_pretext_lures: b, note "2". lodge_voices_pick: a, note "1". lodge_defaults_notice: a, note "1".
- lodge_handler_accent: a (**differs**).
- sc7_start_level: b, start 29 with the bell at +10 (**differs**).
- lodge_lures_mailbox: b, port the server lure judge as its own packet (**differs**).
- sc3_locker_door: b, fix the map now and probe after (**differs**).
- tide_feedback (owner note): "Getting calls wrong and seeing the doom/tide progress should provide useful feedback." Folded into `CULT_PENALTY_PLAN.md` §5 (a beat per call outcome, the delta pill, the gauge legend).
- All a: lodge_tide_start, lodge_finale_damage, lodge_sea_door_skip, lodge_worst_case_difficulty, lodge_prefight_heal, lodge_handler_voiced, lodge_wrong_call_cost, sc3_price_after_check, sc3_askers_walk_out, sc3_retire_cardholder, sc3_closing_line, lodge_sigil_line, lodge_hint_scope, lodge_vouch_caution, lodge_rite_deadline, lodge_every_call_lost, lodge_kwame_report, sc3_wren_check.

## Order requested by BE0

Send the reviewers' follow-up hash first, separately. Then send a short plan ordering: the icon board, the cult penalty, the lodge redress, Dagon, and the combat plan. The board and combat are engine-wide, so they go through the review loop.
