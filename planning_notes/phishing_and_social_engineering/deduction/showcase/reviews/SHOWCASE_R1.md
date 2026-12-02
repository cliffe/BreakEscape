# Showcase plan review, round 1

Reviewer: fresh adversarial read-only reviewer. Target: `showcase/SHOWCASE_PLAN.md`.
Severity: blocker / major / minor. Line refs are SHOWCASE_PLAN.md lines unless stated.

## Findings

### Blockers

**SR1-1 (blocker). SC2's escalation step at `wrongCount: 3` can never fire, so the forced close and job 3 are dead.**
Plan :266, :319, :723. The server counts only `wrong_guilty` into `wrongCount`
(`app/models/break_escape/deduction_case.rb:363`, `:405`) and `deduction_wrong_calls` (`:656`). Only an innocent
can be `wrong_guilty`, and SC2 has two innocents (Calloway, Morrow), so the most `wrongCount` can ever reach is 2.
A wrong vouch is `missed_guilty` and does not count. The coverage row "Forced warned close from escalation" is
therefore claimed but unreachable, and `sc2_rite` "blazing" needs both innocents named wrongly.
**Fix:** put the forced warned close on the `wrongCount: 2` step (with `lose_ally` and the tamper), or move the
tamper to `wrongCount: 1` and the close to 2. Rewrite job 3 as "two wrong calls → forced close". Make the
rite bands 0 / 1 / 2, or add `deduction_missed` to the rite so a wrong vouch also feeds the lantern (that is
what `briefText` "Every wrong call feeds the lantern" promises).

**SR1-2 (blocker). SC1 collapses on its two free records and fails DL8, and `guiltyCount` decides Thorne before
the pigeonhole "aha" happens.** Plan :138-:155. DL8 counts the facts from opening rooms, codes given freely and
witness grants (`scripts/validate_social/deduction.rb:2160-2180`, `:1934-2157`). In SC1 those are the keypad
panel (code holders: Thorne and Kestrel have it, Pellow and Lark do not), the coffee slip in the open kitchen,
the tablet photo (its PIN is Ashdown's free first topic) and Ashdown's grants. With those facts Lark, Kestrel
and Pellow (who has no code) are all clear, so with `guiltyCount: 1` Thorne is guilty by count
(`lib/break_escape/deduction_eval.rb:396-409`). That is 3 of 4 decided, which is a DL8 error
(`minOpen` 0.5), and the "aha" (:150-:153) is pre-empted. The will, the briefcase and the vanity case
never matter. (A side note: the aha paragraph says Thorne is "decided, by count" before the will, but his
`gain` stays open until the will has used up `inherits` and both `no_gain` clues. The bridge at :187-:188
gets this right; the prose does not.)
**Fix:** move one record behind a lock. For example, the keypad app log is readable only on the study
panel *inside* the study, or the code-holder list sits behind the tablet's admin view (PIN from Ashdown's
*kind-word* topic, not her free one). Then run the real evaluator over the opening facts in the case sheet
and record the open count. Keep the pigeonhole step as the first thing that decides Thorne.

### Major

**SR1-3 (major). There is no DL8 analysis for any showcase. SC2 and SC4 also collapse on paper, and SC3 and SC5
depend on where things are placed.** Plan §0 (:20-:37) and each case. Worked by hand against the evaluator rules:
- *SC2.* The sign-in sheet (foyer), the forum (reading-room PC) and the curator's free cells are all
  opening facts. They put `in_hall` on Quist and Morrow, so by count `undercroft_stair` goes to Calloway and
  Penhallow. They also give `lantern_codex` to Quist and Penhallow and `other_books` to the other two.
  That makes Penhallow Keeper (guilty) and leaves Calloway and Morrow unable to reach two marked clues
  (clear). The result is 3 of 4 decided and 1 guilty: a DL8 error on both `maxGuilty` and `minOpen`.
- *SC4.* There are only two slots, and the counts are 3/1 and 3/1. One `absent` fact and one `not_paid` fact
  decide all four members. Hale's password is free ("everyone knows it", :492), the vestry post-it is
  loose, and the chalice gives Crane's meeting. So the opening rooms very likely decide everyone and make
  Crane guilty.
- *SC3.* Lunt's scanner is "ungated" (:377), and its room ("the parcel room") is not in the room list
  (:353-:354). If it is in an opening room, it plus the floor plan and the public forum decide 3 of 4.
- *SC5.* If Tully's key-safe code is free and the key safe is in an opening room, the drawers open on the
  key. That puts `paid` on Cole, who is then guilty with `own_device` from the free network log: a DL8
  error. (The lockpick does not count as opening, `deduction.rb:2053-2064`.)
**Fix:** each case sheet gets a "DL8 table": the opening rooms, the opening facts, and the evaluator's result
(open, guilty and clear counts). The builders run `--strict-social --no-graph` on a stub before writing ink.
For SC4, add a third slot or make the counts 2/2 so that one record no longer decides everyone.

**SR1-4 (major). SC2's end game relies on `onClose`, which runs at Finish. The plan never says the Finish must
not conclude the mission.** Plan :267-:278. `onClose` runs only inside `finish_deduction_case!`, after the
tasks settle (`deduction_case.rb:490-525`, `deduction_finish_plan` `:756-787`). If `solvedTask` or any
`onClose` task belongs to the conclusion aim, Finish ends the mission before the Undercroft fight happens.
**Fix:** follow fixture A's sanctum pattern (plan §7.10, "Where something must happen between the debrief and
the credits"):
- no `solvedTask` and no `onClose` task in the conclusion aim;
- the win and loss globals set by a later warned beat (the lantern), not by `onClose`;
- the case sheet shows DL12's "close route reaches the ending" and DL22 quiet.
Alternatively, drive `sc2_rite` and the reveals from top-level triggers on
`global_variable_changed:deduction_closed` with `condition`s on `deduction_wrong_calls`. Under
`reveal: "now"` these counts are already written at each verdict (`deduction_case.rb:366-367`).

**SR1-5 (major). SC2 job 2 asserts "the lamplighter role hidden (no cultist missed)", but Penhallow is never named
in that job.** Plan :315-:318. At close every suspect without a verdict is stored as `clear`/`none`
(`deduction_case.rb:402`), and for a guilty suspect that grades as `missed_guilty`. So `deduction_missed` is 1
and the plan's own rule (:271) reveals the lamplighter. The `closeRoute` text (:257) even says "Anyone you
haven't named goes down with you".
**Fix:** either name Penhallow rightly in job 2 (seal his carrel), or assert that the lamplighter *is*
revealed. Each bridge job should list every suspect's final outcome.

**SR1-6 (major). SC2 is overloaded.** Plan :245-:258, :326. SC2 has:
- seven verdict channels for four suspects (one verdict each, so any single run uses at most four);
- three hidden foes, KO combat, marked clues, trust, a unique item, a lose-able ally, a tamper;
- an end-game fight with variable hit points, two endings, five rooms, six clue sources and six bridge jobs.

That does not fit in 10 minutes. Open point 1 (:828) proposes dropping only the curator's named accuse.
**Fix:**
- Move the **report list** to SC5. SC5's concern form already covers "S21 multiple names in one report".
- Move the **E6 seal levers** to SC4 as an `act` route ("toll the bell over a member's stall"). SC4 is
  accuse-only, so this gives it a second channel and gives E6 a home in a slower scene.
- Keep in SC2: trust (vouch), own-story accuse, the unique-item act, KO, and the end-game gate. Five
  channels, each with a scene.

**SR1-7 (major). SC5 is too big. Split it now, and use a scope guard that measures play time, not agent
time.** Plan :583-:605, :646-:647. SC5 has:
- nine clue sources across five rooms, plus four verdict channels;
- a timed clean-up and a recovery;
- every 10b hook except E6.

The scope guard is "if the Haiku playtest takes over 12 minutes". A Haiku agent's wall-clock time is not a
player's play time (bridge steps are instant, agent think-time is not), so the guard measures the wrong
thing.
**Fix:** split now into `showcase_deduction_kit` (E4, E5, E7, E10, door log, BLE) and
`showcase_deduction_channels` (E3, E11, E12, outbox), each with its own small case. Set the guard as a
count of player actions on the critical path (for example ≤ 25 interactions), measured from the
walkthrough.

**SR1-8 (major). SC5's verdict channels overlap, and only the first verdict for each suspect counts.**
Plan :600-:606, :626-:632. The server refuses a second verdict with 'verdict already given'
(`deduction_case.rb:617`). The concern form, the port maps and the review form can all name the same person.
The review form forces an answer for all four sections (`coverage-decision-form-minigame.js:200`), so for
members already judged it silently does nothing, and a player who uses the form first makes every other
channel pointless. The plan presents the form as the authoritative review, yet the bridge (:629-:631)
depends on the order.
**Fix:** each channel owns distinct suspects by design, or the form has sections only for members with no
verdict. Simplest: drop the concern-form verdict from SC5, keep it as a report of facts (see SR1-9), and let
the review form be the one channel for each member. Isolation stays as the `act`.

**SR1-9 (major). SC5's concern form contradicts its own lesson.** Plan :602. A referral is driven by picking
the **conclusion** chip "Refer <name> for interview". The concern form's built-in feedback tells the
learner to leave conclusions out (`minigames/concern-form/concern-form-model.js:67-69`,
`feedbackFactsVerdict` / `feedbackVerdictOnly`). So the player is told off for the very pick that files the
referral, and the plan says "the form's own feedback carries its conclusion lesson".
**Fix:** drive the `report` verdict from the picked **fact** chips (E3 writes `picked_<chipId>` for facts too,
plan §10.4 E3 row). Keep no conclusion chips, so the form teaches "facts, not verdicts" and the referral
happens on the HR side. Or override the `strings.feedback*` lines so a next-step chip reads as acceptable,
with the plan owner's sign-off.

**SR1-10 (major). SC4's wrong-accusation tamper tells the player the outcome under `reveal: "end"` and teaches
the wrong thing.** Plan :478, :504. The tamper is set on `onWrongGuilty` with `"at": "verdict"`, so a toast
fires only when the accused member is innocent. Accusing a cultist produces nothing, so the player learns
the truth from the toast. This is the case DL9(k) warns about (`deduction.rb:2808-2815`), and the plan has
no `_why`. It also inverts the lesson "acting on a hunch warns the opposition": accusing a real cultist
should warn them most.
**Fix:** run the same tamper on every accusation. Put it in `onRightGuilty` as well, with `at: "verdict"`,
or in a trigger on the verdict event, so the toast fires either way (outcome parity). Add the `_why`.

**SR1-11 (major). No showcase phishes or pretexts a suspect, though the sign-off's main loop names it.**
`SIGNOFF_ANSWERS_2026-12-02.md` S20 ("by phishing them") and the Notes; plan §0.1 :49-:50 cites S20 but its
source list leaves phishing out.
**Fix:** add one phishing or pretext route. Two options:
- SC3: a pretext call or DM to a member that returns their own handle (a record of the reply, not their
  word);
- SC5: a phishing exercise that yields one `device` cell.
Each needs a clear suspect twin (P-a).

**SR1-12 (major). The data agent's step runs the dungeon graph, against the build brief.** Plan :798-:799.
`docs/agents/DEDUCTION_BUILD_BRIEF.md` "Validator: always pass `--no-graph`". A graph run rewrites every
scenario's tracked `dungeon_graph.*` files and dirties the shared tree, which is fatal with eight agents in
parallel (W3).
**Fix:** "validator `--strict-social --no-graph`". At most, one graph for the showcase's own directory,
made by the orchestrator after W5.

**SR1-13 (major). SC5's framing has the reviewer clone a guard's badge and pick staff desks during an "access
review", with no stated scope.** Plan :549-:553, :588-:590. An access review is not a physical pen test.
Teaching it as covert badge cloning and lock picking, with no rules of engagement, misstates good practice.
The chain-of-custody lesson only half covers it.
**Fix:** frame SC5 as an **authorised physical test with a signed scope**. HaX reads the scope in the brief:
cloning a guard's badge with the client's consent is in scope, and picking a desk is out of scope unless
logged. The forced-entry note then teaches "stay inside your scope and keep custody".

### Minor

**SR1-14 (minor). The `item_unlocked` payload: answer to the planner's open question.** Plan :590. For a
scenario object (anything with `scenarioData`), `item_unlocked` carries `{ itemId, itemType, itemName,
lockType, method }` (`systems/unlock-system.js:1907-1913`). `method` is `'lockpick'` or `'key'` from the
lockpick or key path (`:1286`, `:1242`). The second emit, for a lockable with no `scenarioData`
(`:1948-1953`), has **no** `method`. `where` is strict equality on payload keys (`systems/scenario-triggers.js:23-29`).
**Fix:** key each drawer separately: `where: { itemId: "sc5_cole_drawer", method: "lockpick" }` and the same
for Ferro. Then no other lockpicked object can set `sc5_forced_entry`, and the debrief note can name the
drawer. The bridge asserts `method` on both drawers.

**SR1-15 (minor). SC5 `targetId` needs the stores' room id.** Plan :589. `targetId` is the door's
`connectedRoom`, else the object id (`minigames/rfid/rfid-minigame.js:317-319`). The plan names the room only
as "finance stores".
**Fix:** state in the case sheet that the room id is `sc5_stores`, or set `where.targetId` to the real id.
`cardOwner` is the clone source's `npc_id` (`:573`), so `sc5_guard` matches as long as Tully's NPC id is
exactly that.

**SR1-16 (minor). SC3: the open question 2 answer is `light`.** Plan :405, :830. DL9(a) builds the derived
rigidity from the outcome lists, `escalation` and `stakes.suspects` only (`deduction.rb:2651-2660`), not from
favour lists. SC3 has no play-changing action there, so the derived value is `light`, and declaring
`costly` would be a DL9 **error** (`:2682-2690`). Keep `light`. Hidden disclosure needs `twistNote` and **no**
`briefText` (`:2724-2727`), so SC3's case sheet must not carry a `briefText`.

**SR1-17 (minor). SC5's `light` rigidity with `act` and `when: "anytime"` raises DL9(c) warnings.** Plan :607-:609.
A wrong `act` on Ferro or Dane changes nothing in play, which warns (`deduction.rb:2694-2711`). The plan
(:669) implies every showcase is quiet.
**Fix:** either accept and record the two warnings with a `_why`, or give a wrong isolation a cost: a
`set_global` with `cost: true` that a gate reads, for example "the clean-room door stays locked while a
port is down". That turns SC5 `costly` and makes isolating a decision with consequences, which is lesson (5).

**SR1-18 (minor). SC1 (strict) needs the DL9(e) music entries, but the plan lists them only for SC2.** Plan :665,
:740. A strict case needs a credits entry for the win and one for the loss, the loss with its own playlist
and `headerText` (`deduction.rb:2732-2752`).
**Fix:** state SC1's two music entries in its case and add SC1 to the "loss in honest credits" row.

**SR1-19 (minor). SC3: the parcel book "gone" fades one cell, not the book.** Plan :392, :425. `deduction_tamper`
fades only the first fact that is neither held nor faded (`systems/deduction-runtime.js:963-983`). With the
list `[manager, developer, courier]`, only Halloway's `no_drop` fades. The parcel book still grants the
other cells through its per-fact gates, so "The parcel book is gone from the drawer" is untrue in play.
(SC4's "the minutes burn" and "ledger wiped" have the same issue, though its table header states the
first-unheld rule.)
**Fix:** reword the line to "A page is torn from the parcel book", or run one tamper per cell with an `emptyText`.

**SR1-20 (minor). SC3: the IT cupboard is opened twice over.** Plan :380 versus :391. Halloway's `reward`
already runs `unlock_door` on the cupboard, and the guest card given in ink also "opens" it.
**Fix:** pick one. Keep the card, since a held item is the S4 reward the coverage row claims, and make the
reward the intel `grant_fact` instead.

**SR1-21 (minor). SC2's "unique item" is not a clue.** Plan :251. §3.5 (plan :433-:441) defines the unique-item
choice on a **`count: 1` clue** seen through a non-verdict sighting. The Undercroft key is not a cell. As
written, "the key in Quist's hand" is also a guilt signal from outside the clue system (S12's spirit).
**Fix:** make the sighting the `sigil_ring` (count 1) on CCTV. Order HaX's choices with the safe "watch"
first (README lesson "an unasked prompt never offers an instant verdict as its first choice").

**SR1-22 (minor). The SC2 "aha" promises the rite "starts weaker" after a right vouch, but `sc2_rite` reads only
`deduction_wrong_calls`.** Plan :296, :268.
**Fix:** wire Morrow's or Calloway's `onRightClear` helper to remove one seal action from the lantern (a
global the lantern's variants read), or reword the aha.

**SR1-23 (minor). The parity sections for SC2, SC4 and SC5 do not state P-a numbers.** Plan :303-:307, :517-:519,
:621-:623. They do not say whether the suspects have influence blocks, how many topics each has, or which
are charged. SC5 does not describe the suspects' ink at all, so P-a and P-g cannot be checked, and S20's
"themselves (never clearing)" is unmet for SC5.
**Fix:** add a one-line mechanics row per showcase, as SC3 does at :350-:351.

**SR1-24 (minor). Can SC4's Pip actually turn wary?** Plan :493-:498. The KC-R1 F1 lesson: a witness who
can never turn wary leaves the wary bridge undrivable. The plan gives Pip a kind word (+20) and three clue
topics but no topic cost.
**Fix:** state Pip's charged costs (for example −15 each and one sticky, charged topic that grants
nothing), so a careful player reaches `wary` at about three asks.

**SR1-25 (minor). SC4 gaps the case sheet must fill.**
- Bell 3's "last list" is unspecified (:479).
- "Vale's laptop is unlocked while she is at the font" names no mechanism (:492). A bell-1 trigger
  `unlock_object` plus a routine is a guess.
- The reports global `ded_sc4_ringer_reported` (:476) is not an engine name. Either the `reports`
  threshold's effects set it (declare it, DL13), or the trigger listens on `npc_reported` with
  `where: { character: "sc4_ringer" }` (`systems/social-influence.js:736`).

**SR1-26 (minor). "The showcases alone prove every feature" (:676) is not quite true.** `final` KO stays fixture
D's (:718).
**Fix:** reword it to "every row except the `final` KO verdict (fixture D)".

**SR1-27 (minor). Two S-numberings collide.** The plan uses S3, S4, S5, S12, S16 and S20 for sign-off items
(§0.1) and S16 to S25 for engine items (§8: "S20 `verdict` action", "S21 retry"). So "S20" means both "the
main loop" and "the verdict action".
**Fix:** prefix the sign-off items as "SO-S20", or the engine items as "E-S20".

**SR1-28 (minor). SC5's door-log anomaly (the cleaner's row) leads nowhere.** Plan :587. P3 requires the single
flaggable anomaly to sit on a non-suspect row (KA-R1-3). An unexplained after-hours cleaner is a small red
herring under the house rule.
**Fix:** give it a payoff that teaches. For example, the anomaly is the guard's card at the stores while Sam
was at the desk, which is the player's own clone emulation if the log is read after it (the ops-log rows are
server-held: check whether an emulation can add a row; if not, say in one line that the cleaner was mopping
the clean room, true and closed).

**SR1-29 (minor). Parallel bridge and playtest runs share one keyless port.** Plan :814-:815. The brief fixes
port 3043 for this worktree, and W4 and W5 run four bridges and four Haiku playtests in parallel.
**Fix:** state that they share one server with separate games (`swap-scenario-game.rb` per job), or run them
one after another.

**SR1-30 (minor). SC2's player-KO loss needs its event named.** Plan :276-:277. The engine emits
`CombatEvents.PLAYER_KO` (`systems/player-health.js:123`).
**Fix:** the case sheet names the trigger (`on` the player-KO event with `condition` `sc2_rite === "blazing"`)
and says what a KO does under "guttering" or "kindled" (the engine default), so the bridge can assert both.

## Coverage spot-check (17 rows)

| Row | Verdict |
|---|---|
| S17 pigeonhole (SC1) | Real, after the photo or slip; but `guiltyCount` decides Thorne first (SR1-2) |
| S17 `not`, `any` (SC1) | Real |
| S17 `markedAtLeast` (SC2) | Real (Quist ring + codex) |
| S18 `card_cloned` / `card_emulated` with `where` (SC5) | Real; payloads verified (SR1-15) |
| S18 `room_entered` (SC1) | Real but trivial (a neutral global) |
| S20 `deduction_tamper` `emptyText` (SC4) | Real |
| Forced warned close from escalation (SC2) | **Unreachable** (SR1-1) |
| S20 `lose_ally` (SC2) | Real at `wrongCount` 2 |
| S5 outcome globals gate after the case (SC2) | Feasible only with A's Finish pattern (SR1-4) |
| S22 final call `requireGlobal` (SC1) | Real (`deduction-model.js:243`) |
| S21 `retry` (SC1) | Real (`deduction_case.rb:693-700`) |
| A `reports` band (SC4) | Plausible; Pip's costs unstated (SR1-24) |
| S21 `at` override (SC4) | Real, but leaks the outcome (SR1-10) |
| S20 `verdict_close` in `confirm_action` (SC5) | Real |
| S19 `#verdict:trust` (SC2) | Real; grading of a wrong vouch as `missed_guilty` checked (`deduction_case.rb:624`, `:656`) |
| Server-earned cell route on KO (SC2) | Real, but each ticket is reachable only by a KO (a wrong call on an innocent); acceptable, since the coats are the second route |
| S21 multiple names in one report (SC2, SC5) | Real; SC5's concern-form route is muddled (SR1-8) |

## Counts

| Severity | Count |
|---|---|
| Blocker | 2 |
| Major | 11 |
| Minor | 17 |
| **Total** | **30** |

## Top three fun improvements

1. **SC2: let trust change the fight that you can see.** Each right vouch removes a seal from the lantern, and
   each wrong call or missed cultist adds a foe (SR1-1, SR1-22). Then the boss room is a readable scorecard
   of the player's calls.
2. **SC1: make the pigeonhole the climax.** Lock the code-holder list away (SR1-2), so the moment Thorne's row
   flips "by count" happens with the storm clock running, not two clicks into the game.
3. **SC5, split: make the clone pay off in the log.** After the player emulates Sam's badge, the door log's one
   anomaly *is* "Sam" entering the stores while Sam sat at the desk (SR1-28). The player sees with their
   own eyes that a log records a card, not a person.

## Round 1 outcomes

Revision: `SHOWCASE_PLAN.md` rev 1 (2026-12-02). Section refs are rev 1's. All 30 findings are taken.

| Finding | Outcome |
|---|---|
| SR1-1 | Fixed. Escalation at `wrongCount` 1 (lose the curator, tamper) and 2 (forced warned close), both reachable with two innocents; rite bands read `deduction_wrong_calls + deduction_missed`, so the `briefText` is true (§3) |
| SR1-2 | Fixed. The code list is inside the study (code from Dace on a conditioned line); the photo is on a tablet whose PIN is in the study; the pigeonhole and `guiltyCount` now land together late, on the photo (§2, fun idea 2) |
| SR1-3 | Fixed. §0.3 sets out how DL8 builds the opening set (incl. the X11 locked-device rule and the osint / mail / trigger-by-room trap); every case has a DL8 table and a one-place check, worked by hand (results in the §8 row). SC4 gains a third slot; SC3's counts change to 3/1; SC2's forum, coats and CCTV are gated |
| SR1-4 | Fixed. §0.4 states fixture A's Finish pattern; SC2 uses it; the rite and foes come from triggers on `deduction_closed` (open point 1 covers the event check) |
| SR1-5 | Fixed. SC2 job 2 asserts the lamplighter revealed; every SC2 job lists all four outcomes |
| SR1-6 | Fixed. Report list → SC6; E6 levers → SC4 as stall bells; the curator's named accuse dropped; SC2 keeps five channels |
| SR1-7 | Fixed. SC5 split into SC5 kit and SC6 channels; §0.5 measures a player's play time (≤ 25 interactions from the walkthrough) |
| SR1-8 | Fixed. SC6's channels own distinct work: concern form facts only, HaX's list refers, the review form clears, isolation is containment; the overlap is a bridge job asserting the refusal |
| SR1-9 | Fixed. The concern form has fact chips only; a referral is a next step made by HR |
| SR1-10 | Fixed. SC4's tamper is in both `onRightGuilty` and `onWrongGuilty` with `at: "verdict"`, so it fires on every accusation and toll; `_why` given |
| SR1-11 | Fixed. SC6 adds an authorised phishing simulation: four identical data-only lure targets, `outcome.setGlobal` (`phish-rules.js:666-688`) and a trigger grant per member |
| SR1-12 | Fixed. Data agents run `--strict-social --no-graph` (§10) |
| SR1-13 | Fixed. SC5 is an authorised physical test with a signed scope; forced entry is out of scope unless logged |
| SR1-14 | Fixed. One `item_unlocked` trigger per drawer on `{ itemId, method: "lockpick" }`; the no-`scenarioData` emit has no `method`, noted |
| SR1-15 | Fixed. `sc5_stores` named; `cardOwner` from Tully's `npc_id` |
| SR1-16 | Fixed. SC3 stays `light`; no `briefText` |
| SR1-17 | Moot for SC5 (no `act`); SC6's isolation carries a `cost: true` global instead |
| SR1-18 | Fixed. SC1's two music entries; SC1 added to the honest-credits row |
| SR1-19 | Fixed. "A page is torn from the parcel book"; SC4's texts say one page or line |
| SR1-20 | Fixed. The cupboard opens once per favour: Halloway's card, Pike's `unlock_door`; both rewards add intel |
| SR1-21 | Fixed. The unique item is the `sigil_ring` on CCTV; HaX offers "watch" first |
| SR1-22 | Fixed. Right vouches set `sc2_lift_<role>`; the lantern needs one seal fewer per lift |
| SR1-23 | Fixed. A mechanics row in every showcase; SC5 and SC6 suspects described |
| SR1-24 | Fixed. Pip's costs and thresholds stated |
| SR1-25 | Fixed. Bell 3's list named; Vale's laptop by the post-it; reports by `npc_reported` `where: { character }` |
| SR1-26 | Fixed. Coverage says `final` KO stays fixture D's |
| SR1-27 | Fixed. Sign-off items prefixed SO- |
| SR1-28 | Fixed. The anomaly is the player's own clone if the emulated swipe writes a row (fun idea 3), else a closed cleaner line |
| SR1-29 | Fixed. W5 runs jobs one after another on port 3043, one game each |
| SR1-30 | Fixed. The `player_ko` event, both branches |

Fun ideas: 1 (SC2 boss room as a scorecard) and 2 (SC1 pigeonhole as climax) are in; 3 (the clone in the log)
is in, subject to the engine check in §6.

New for round 2 to check: SC6 as a whole (new); the DL8 tables (hand-worked: the data agents confirm with the
validator); open points 1, 2 and 4 (engine checks the case sheets must cite).
