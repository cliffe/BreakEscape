# Lodge mission: full design review, round 1 (player's experience)

Scope: `scenarios/eh_lodge` as built through L2 to L7 (the case, the levers, the tide and the staged
finale), judged as a player would meet it, against `EH_LODGE_PLAN.md` rev 8.1, the stage reviews in this
folder, `L6_LIVE_RUN.md` and `L7_LIVE_RUN.md`. Method: the `scenario-design-review` skill (validator, then
the design checks), with the scenario rendered to JSON and every lock traced to its key. No scenario or ink
was edited. Reviewed at HEAD `4557b7d16` (branch `build/deduction`).

## Verdict

**1 blocker, 8 majors, 10 minors.** The case itself is well made: every clue is true, each innocent holds
exactly one half of a profile (Menon the DeepOne handle, Hargreaves the leaf and the vestry corridor, Wrona
the tattoo), so the profiles have to be read carefully, and the counts let a careful player clear people by
elimination. The kit is broad and nearly every lock has two or more routes. The problems are at the edges of
the case: the mission opens in silence, one mailbox lets the player prove a cultist without beating any lock,
the phishing lures pay off nothing, two handler and plan promises are not built (the RFID cloner, the
pretext's prep step), and the ending says things that are not true on some routes.

## Phase 1: the validator

`ruby scripts/validate_scenario.rb scenarios/eh_lodge/scenario.json.erb --no-graph` (and `--strict-social
--skip-ink`): **0 errors, 75 warnings**. Dialogue lint: no findings. Room geometry and door alignment: OK.
Objective wiring: OK. DL checks: no DL8 error.

What matters among the warnings:

- **Expected, no action:** "nothing opens" on `lodge_sea_seal` and `lodge_rite_seal` (NPC-only doors, plan §3);
  the five bag locks (lockpick only, by design); DL12 for Gwen and Siobhan (Gwen cannot be pressed, n14);
  DL22 on `lodge_stop_the_rite` (it opens at Finish, by design); the "may be unloaded" needs warnings (plan
  §3, "What is loaded").
- **False positives (record them so nobody "fixes" them):** the three `||` trigger conditions (triggers 68,
  72, 74) are fine: `evaluateActionCondition` splits on `||` (`public/break_escape/js/utils/global-condition.js:110-126`).
  `has_key` in `ded_l_steward.ink` is set by the engine from Gwen's `itemsHeld` (`person-chat-conversation.js:154`),
  and the live run used her keys.
- **Real:** no top-level `narrator` voice while five suspects' inks use `#speaker:narrator` (minor m8); no
  `spriteTalk` portrait for all eight social NPCs (art is L8; m8); `playerRegen` unknown to the schema (it is
  read by the engine since L7, so the schema needs the field, m8); the two `lodge_lure_*_landed` globals that
  nothing reads (major M2); four locked rooms with no `puzzle_graph_unlocks` (m10).

Graph summary not regenerated (`--no-graph`, as the brief requires).

## Reachability: every lock and its key

| Lock | Key and where it comes from | Reachable? |
|---|---|---|
| Key safe (PIN 3917) | Siobhan's desk line from the lodge phone (`ded_l_secretary_line.ink:52`); also pin-dusting, see m6 | **Yes since L7 follow-ups** (`lodge_phone` now has `npcIds`, `scenario.json.erb:372-375`) |
| Office (RFID `lodge_office_card`) | Spare card in the key safe. The cloner route the handler offers does not exist (M3) | Yes, one route |
| Siobhan's PC (`harbourlight`) | Sticky note in her unlocked drawer; keylogger on her keyboard | Yes |
| AV laptop (`Brinesong`) | Card in Menon's bag; Oduya's favour; keylogger on the AV dock | Yes |
| Oduya's phone (0906), Hargreaves's phone (1403) | Tidings posts (9 June, 14 March) plus pin-dust | Yes |
| Five bags (luggage lock) | Lockpick in the owner's window (carries, fridge food, raffle) | Yes |
| Cloakroom (key) | Lockpick; Gwen's keys until the circle is warned | Yes |
| Vestry (biometric) | Quayle's print (sherry glass, bar), Menon's (coffee cup, hall), Siobhan's (mug, office) | Yes |
| Members' portal PC (login) | Captured creds: raffle QR, keylogger | Yes (bonus route) |
| Oduya's lure (needs her address) | Membership roll in the office | Yes, but the lure does nothing (M2) |
| Sea steps, undercroft | Opened at Finish (`onClose`); the sea steps only with Wrona's favour | Yes |
| Wrona's favour (`unlockFact: lodge_wrona_online`) | **The open catalogue PC's directory page** (`lodge_dir_note`, `scenario.json.erb:3033`), also the roll and his portal profile | Yes. `L7_LIVE_RUN.md:249` says this fact "sits behind the Members' portal PC sign-in"; that is wrong, and the favour-gated steps marked BLOCKED there can be run by reading the directory |
| Tide gate | `lodge_dreamer_down` (KO the Dreamer) | Yes |

No other unreachable link was found. The live run's key-safe blocker is fixed. The next weakest links are a
lock whose prep is not needed (M4), a tool the handler names that the player does not have (M3), and a
mailbox that opens too early (M1).

## Findings

### Blocker

**B1. A fresh game opens in silence: no brief, no note, no call, no tide.**
- Evidence: `"show_scenario_brief": "on_resume"` (`scenario.json.erb:34`). On a fresh start that mode shows no
  popup **and** skips adding the brief to the Notepad, because "the NPC briefing cutscene handles it"
  (`public/break_escape/js/utils/helpers.js:13-17`, `utils/scenario-brief.js:17`). The lodge has no such
  cutscene: no `timedConversation` anywhere (validator: "No NPCs with 'timedConversation'"), and the handler
  has no ring, `call` or opening `timedMessages` (`grep` finds no `ring`, `callLabel` or `game_loaded`).
  The tide bar and its drift wait on `eh_briefing_done` (`scenario.json.erb:4536-4538`), which only the
  handler's `start` knot sets (`ded_l_handler.ink:74`).
- Player's view: they stand in the foyer as "Agent" with a lockpick, a print kit, two keyloggers and a
  capture tablet, and nothing says who they are, who the five members are, what marks a cultist, or that the
  tide exists. The profiles, the rules of the whole deduction, are reachable only by opening the case board
  or the phone on their own initiative. Every live run started with "take the handler briefing first" through
  the bridge, so none of them could see this.
- Fix: give the handler an opening ring that fires on game load (the phone-call `ring` with `callLabel`, or a
  `timedMessages` entry at delay 0 with `targetKnot: start`), so the briefing arrives unasked; keep
  `on_resume` only if that ring is certain. Cheaper fallback: `"show_scenario_brief": "once"`, so the brief
  pops up on the first start and sits in the Notepad. Either way, add a first-line pointer to the case board
  in Gwen's opener or the handler's brief ("Your board's on the foyer wall").

### Majors

**M1. Oduya can be proven a Scribe from the open rooms, without beating a lock.**
- Evidence: `social.deduction.onEarn` sets `acct_lodge_oduya` the moment `lodge_oduya_online` is earned
  (`scenario.json.erb:4018-4019`, commit 8f4904b8f). That account (`lodge_oduya_mail`, `:4147-4155`) is on
  the foyer guest PC (`:335`), and her mailbox holds the insurer's note whose highlight grants
  `lodge_oduya_have_1`, her Codex leaf (`lodge_o_cover`, `:4270`). `lodge_oduya_online` is an opening fact
  with three free routes: the forum's "Posted from DELPHINE-PHONE" line on the open catalogue PC
  (`lodge_post_meta`, `:3014`), Quayle's gossip after one small-talk topic (`ded_l_quayle.ink:60`, `:104`),
  and the moderation printout lying in the library (`lodge_item_35`, `:2054`). DeepOne plus a leaf is the
  whole Scribe profile.
- Why it matters: D16(a) says the open rooms "clear two innocents and name nobody". Here a player can name
  Oduya about five minutes in, from the foyer, the library and one chat. DL8 does not see it (L3 R1: "11
  opening facts, 2 decided, 0 guilty"), because it does not follow `onEarn` into the mail client. The
  account also appears in the guest PC's switcher with no story reason: nothing was phished or found.
  Commit 8f4904b8f's note assumed the `online` fact comes from a portal sign-in; it does not.
- Fix: unlock each found mailbox from the lure landing (the M2 fix), not from the `online` fact, keeping
  the server-owned rule of T520: grant a new fact (for example `lodge_oduya_mailbox`) from the landed lure
  and put the `onEarn` on that fact. Then teach DL8 (or its driver) to follow `onEarn` → `unlockedBy` so
  this class is caught. Re-run the DL8 check after.

**M2. The phishing lures land and change nothing; the defender beat is not built.**
- Evidence: both `phishTargets` outcomes only set `lodge_lure_forum_landed` / `lodge_lure_collector_landed`
  (`scenario.json.erb:4439` and the collector's twin), which nothing reads (validator suggestions 123-124 and
  SOCIAL 128-129). The mailboxes the plan ties to the lures (§5.1: "A landed lure gives a found account")
  open from facts instead (M1). Siobhan's "Ravi forwarded me a dodgy renewal email" toast and the MFA debrief
  card (§6.3, m11) are not in the scenario or the inks (`grep` finds neither).
- Player's view: the forum lure needs a careful pretext (the hosting renewal from the guest mailbox),
  lands with "renewal confirmed", and then nothing happens. The collector lure needs the membership roll from
  the locked office and also yields nothing. It is the most teachable route in the mission (CyBOK Adversarial
  Behaviours, plan §12) and currently a dead end.
- Fix: as M1, the landing grants the mailbox fact; add the defender toast on `lodge_lure_forum_landed`
  (Siobhan's line, once) and the MFA line to the debrief or credits.

**M3. The handler offers an RFID cloner the player does not have.**
- Evidence: `ded_l_handler.ink:183-186` ("Clone Siobhan's when she's out from behind her desk, or find the
  spare in the key safe"). `startItemsInInventory` (`scenario.json.erb:46-104`) holds a lockpick, the print
  kit, the phone, two keyloggers and the capture tablet; `grep rfid_cloner` finds nothing. The plan's
  premise lists the cloner among the player's kit (§1) and parks its route on G17 (§6.2).
- Player's view: the first thing the handler says about the office is a route that cannot work, so the
  player may follow Siobhan to the kettle looking for a "clone" prompt that never comes.
- Fix: until G17 lands and the cloner is in the kit, cut the clone half of the line ("The office takes a
  staff card. There's a spare in the key safe. The safe wants a code..."). Update plan §1 the same way.

**M4. The pretext call does not need its prep: the right claim is printed in the menu.**
- Evidence: `ded_l_secretary_line.ink:30-38`: "This is Saltgate Security, your alarm engineer." is offered to
  every caller, whether or not they have read the notice board that names the firm (`scenario.json.erb:414`).
  The plan's design is that Siobhan's checks run "against facts the player holds" (§6.3; §13.1 step 5: "the
  company name is on the notice board"). With three of the four non-exit lines visibly wrong, the call is
  won by reading the menu.
- Why it matters: this is the mission's only pretext call and the only route to the office (M3). The lesson
  ("pretexting runs on facts the caller holds", §12) does not land if no fact is needed.
- Fix: gate the Saltgate line on a global the notice board sets (add `set_global lodge_alarm_firm_seen` to
  its `triggerOnInteract`), and give an ungated generic claim ("I'm calling from your alarm company.") that
  Siobhan refuses with a line that teaches ("Which company? Our contract's on the board by the door, if you
  were really ours."). DL8 is unaffected (the code line stays double-gated).

**M5. On a mixed route the ending says the circle was strong when it was empty.**
- Evidence: the server sets `deduction_solved` false on any wrong outcome (`app/models/break_escape/deduction_case.rb:755`,
  `WRONG_OUTCOMES = wrong_guilty, missed_guilty`, `:285`). The circle's strength is `deduction_missed`, but
  three things key on `deduction_solved` instead: the credit "The circle still had voices to spare."
  (`scenario.json.erb:2805`), the close hint "The chant is thin and ragged. There are gaps in the circle."
  (`:3985`), and the Codex margin "TOO FEW" (`:2524`).
- Player's view: name both cultists correctly and one innocent by mistake. The fight below is right (no
  figures, the waking Dreamer), but the lectern never says TOO FEW, the gaps line never shows, and the
  credits say the circle "still had voices to spare" when it had none.
- Fix: key the three circle lines on `eh_lodge_missed` (0 → "too few", "gaps in the circle"; above 0 →
  "voices to spare"). Keep `deduction_solved` for the Dreamer tier, the "every call right" task and its
  credit, where it is the right test.

**M6. Missed and vouched cultists stay at their posts while the game says they are in the circle.**
- Evidence: a vouched cultist gets the hint "Whoever you just spoke for went straight to the vestry"
  (`scenario.json.erb:3833`); the close says "Anyone you haven't named stands in the circle"
  (`ded_l_handler.ink`, `close_check`). No action moves them: every per-suspect `lose_ally` is
  `"leave": false` and only for named members (`stakes.suspects`), and `onClose` hides nobody. Below, the
  unnamed cultists are anonymous "Robed figure" sprites (`ded_l_robed_figure_1/2`).
- Player's view: after Finish they walk through the bar to the terrace (or the hall to the vestry) past
  Oduya on her stool, then fight a stranger in a robe "for" her.
- Fix: at close, for each `missed_guilty` member run `lose_ally` with `"leave": true` (conditioned on
  `deduction_outcome_<id> === 'missed_guilty'`, one action per suspect, all alike for parity), so their post
  is empty when the player goes down; and give each robed figure a hint or a hook line that names who is
  missing upstairs, from the same outcome globals (the robe hooks already do this for named cultists).

**M7. The case, most of the mission, has one task, and it is a score.**
- Evidence: aim `lodge_members_night` holds only `lodge_case_solved`, "Get every call right", `manual`,
  completed by the server's `solvedTask` (`scenario.json.erb:4833-4846`, `:3969`). Nothing points at the
  board, the handler, the five members or the close. After any wrong call the task can never complete but
  stays on screen as active until the end.
- §2g table:

  | Aim | Required tasks | With an in-world pointer | Dead-zone risk | Narrated transition |
  |---|---|---|---|---|
  | Members' Night | 1 (manual score) | 0 | High at the start (B1) and after a wrong call | Handler hints at each tide mark only |
  | Stop the rite | 3 | 3 (`enter_room`, gate panel, gate press) | Low | Yes: close hints, stair and sea-door hints |

- Fix: give the first aim real steps: "Hear your handler's brief" (on `eh_briefing_done`), "Decide on every
  member (n of 5)" (a counted task from the verdict globals), "Tell your handler when you're ready to go
  below" (on `deduction_closed`); make "Get every call right" an optional bonus task so a mistake does not
  leave a dead task in view.

**M8. Guessing is cheap, so the deduction is easy to skip.**
- Evidence: `verdicts.reveal: "now"` (D2a) answers each call at once ("That's one of them" / "That's a wrong
  one", `ded_l_handler.ink`), so a player who guesses in the worst order finds both cultists in at most five
  calls. The cost of three wrong calls is the worst finale, and Part 5 run 2 tuned that to about 30 s "with
  most of my health left ... a little too gentle for a worst case" (`L7_LIVE_RUN.md:366`). A KO in the finale
  respawns with progress kept. Wrong calls also cost Gwen's keys (the lockpick still opens the hatch) and
  credits lines.
- Why it matters: the brief asks "whether choices matter". They change text and the fight's cast, but the
  player feels almost none of that as a loss, and the fast way to "solve" the case is to name people until
  the handler says yes.
- Fix (owner decision; "fun, not hard" rules out a harsh one): make a wrong call cost something in the case
  itself, for example the wronged member's witness or gossip topic closes and their favour is withdrawn
  (favours are already gated on the verdict), or the nudge goes quiet for that member's evidence; and let
  the board show "named by guessing" on the debrief card when the deciding clauses were not held at the
  time of the call. Do not raise the finale's damage again.

### Minors

**m1. The tide barely moves on its own, despite "Watch the tide."** Drift is 0.25 a minute and stops at 35
(`scenario.json.erb:4538`); the first mark is 50. A careful player sees about 1.75 ft all night, and the rite
mark needs three bad calls. That is the owner's choice (D7, D18), but the brief and the tide's description
("The tide is rising... Mistakes bring it in sooner") promise a clock. Fix: one handler line in the brief
("It only rises fast when you get something wrong"), or reword the bar's description.

**m2. The board is a fixed object in the foyer, but the handler calls it "your notebook".** `lodge_board` is
`takeable: false` at the foyer wall (`scenario.json.erb:307-320`); the handler says "Your notebook keeps the
clues" (`ded_l_handler.ink:73`). Most play is in the hall, bar and library, so every review of the case is a
walk back to the foyer. Fix: either a takeable "Field notebook" `case-file` in the start kit (if the
engine opens one from the inventory; check before building) or a second board in the Great Hall, and match
the handler's word to whichever it is.

**m3. The vestry's door sign uses the NPC-only doors' wording.** The vestry is the player's biometric lock,
but its `door_sign` is "Members of the inner circle only" (`scenario.json.erb:2423`), the same words the
sea steps and undercroft use as their "you cannot open this" refusal (`:2538`, `:2552`). A player who has
just been refused at the sea door may read the vestry as another dead end. Fix: "Vestry. Enrolled members
only." (reads as a reader to beat), and keep "inner circle" for the two doors that are truly shut.

**m4. The officer's robe proves "carries the sigil" from a robe in a chest.** `lodge_item_09` ("a star
stitched under the collar", `scenario.json.erb:2500`) grants `lodge_quayle_have_2`, whose text is "Prof.
Quayle carries the Drowned Star sigil". The handbag ring describes the sigil exactly (a star sinking under
three wavy lines); the robe's plain "a star" does not, and a stored robe is not carried. Fix: describe the
same mark on the robe ("the star under three wavy lines, the Drowned Star"), and let the fact text cover
both ("wears the Drowned Star sigil on her ring and her robe").

**m5. The credits are silent on the good calls and the favours.** They name missed cultists, wrongly named
innocents, the tide band and the sigil choice (`scenario.json.erb:2800-2824`). Nothing for a right vouch (the
"warm moment" of D4), Wrona's sea door, Hargreaves's ward, or a favour done for a cultist (the debrief's
favour lines cover this one before Finish). Fix: one line per member for `right_clear` by vouch, alike for
all five, and one for `eh_end_a`/`eh_end_b`.

**m6. The key safe and both phones can be dusted and tried without limit.** No `maxAttempts` on any PIN lock
(`grep` finds none; the plan's §2.2 says `maxAttempts: 3` for the phones). The print kit shows the key safe's
four digits (1, 3, 7, 9: 24 orders), so the pretext call can be skipped by patience. That may be a fine extra
approach (the handler already says the kit shows which keys get pressed), but it is unplanned. Fix: decide;
if kept, say so in plan §6.2; if not, add `maxAttempts` as the plan says.

**m7. The solved finale is two punches.** A perfect case meets one dim Dreamer of 30 HP (L7 Part 1 step 7)
and a single 10-damage ring. The owner chose one wave (21 O1), so this is a note: the reward is mostly the
quiet ("The chant is thin and ragged"), which M5 currently withholds from some routes.

**m8. Voice and portraits.** No top-level `narrator` voice while five inks narrate (validator ink warning);
no `spriteTalk` for any of the eight social NPCs, so person-chat shows no faces (L8 art); add `playerRegen` to
`scripts/scenario-schema.json` since the engine reads it. Fix with L8.

**m9. The handler's newest topics sit at the bottom.** "About the sigil." and "I'm ready to go below." arrive
late but are listed last (`ded_l_handler.ink:101-108`), against the hub-order rule (m01's handler). Fix:
move them above "Where do I start?".

**m10. Graph metadata.** The office, vestry, sea steps and undercroft have no `puzzle_graph_unlocks`
(validator 11-14): the spare card should carry `lodge_office`, the three print items `lodge_vestry`, and the
two NPC-only doors an author note in the graph. Cosmetic, but the dungeon graph is how later reviewers check
reachability.

## The player's experience, by the questions asked

- **Opening hook and pacing.** The premise is strong (the tide bell at 21:13, a vestry door opened, a
  members' night as cover) but it never reaches a fresh player (B1). Once briefed, the pace is good: Gwen
  points at the fridge, the handler's tips arrive as each tool is first met (exposure-gated, nicely done),
  and the plan's fast route is about 20 minutes. M1 makes the start too fast for Oduya.
- **Locks and keys.** All reachable (table above). Fair and signposted, except the cloner (M3), the
  pretext's unneeded prep (M4) and the vestry sign (m3).
- **Solvable without guessing.** Yes: the profiles plus the clue counts decide every member, every clue is
  true, and the decoys are the innocents' half-profiles, not planted lies. The risks are the other way round:
  one cultist provable too early (M1) and guessing too cheap (M8).
- **Stakes, choices and the tide.** Choices change the finale's cast and the credits, and Gwen's keys; the
  tide is a mistake meter rather than a clock (m1). The difference between the best and worst night is
  mostly text (M8).
- **Ending.** The debrief cards and most credits follow the player's calls; M5 and M6 are where the ending
  contradicts them, and m5 where it forgets the good ones.

## Suggested order

B1, then M1 with M2 (one change: lure → mailbox fact), M3 and M4 (ink and one global), M5 and M6 (onClose and
credits data), M7 (objectives), then M8 as an owner question through BE0. Minors with L8.

> Note (9 Dec 2026): `lodge_board` is now `lodge_casebook`, a carried start item (see the casebook plan); it is no longer a foyer wall object.
