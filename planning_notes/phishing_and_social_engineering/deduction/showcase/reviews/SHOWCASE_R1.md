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

---

# Round 2

Reviewer: fresh adversarial read-only reviewer. Target: `SHOWCASE_PLAN.md` rev 1 (commit `f7727d5b0`). Line refs are
rev 1's plan lines unless a file is named. Engine paths are under `public/break_escape/js/` unless they start
with `app/`, `lib/` or `scripts/`.

## R1 findings: status

| Finding | Status |
|---|---|
| SR1-1 | Holds: steps at `wrongCount` 1 and 2 are reachable with two innocents (:355-364). The rite sum needs a condition the grammar can express (SR2-6) |
| SR1-2 | Holds. Re-worked: opening 1 decided / 3 open / 0 guilty; after the code log and the photo, Thorne goes `in_corridor` by pigeonhole and guilty by `guiltyCount` with `gain` blank (:207, :213-220) |
| SR1-3 | Holds for SC1, SC2, SC3, SC5, SC6 (re-worked by hand). For SC4 the table is right but the margin is exactly `minOpen` and the cleared pair makes the tamper beats moot (SR2-5) |
| SR1-4 | Holds; the open point is settled below (Q1: yes) |
| SR1-5 | Holds (:410-411) |
| SR1-6 | Holds |
| SR1-7 | The split holds, and the guard now counts interactions (:127-130). **SC6 itself is over budget** (SR2-1) |
| SR1-8 | Holds; the review form wiring needs four triggers (SR2-8) |
| SR1-9 | Holds; "chips the player holds" is not buildable (SR2-11) |
| SR1-10 | Holds (both lists, `at: "verdict"`); the toast goes silent once the list is used up (SR2-7) |
| SR1-11 | Holds in principle; SC6's phishing has scope, framing and voice problems (SR2-1, SR2-2, SR2-10) |
| SR1-12 | Holds (:1057-1058) |
| SR1-13 | Holds (:682-688) |
| SR1-14, SR1-15, SR1-16 | Hold |
| SR1-17 | **Regressed.** SC6's `cost: true` in a top-level trigger is a DL16 error and gives no coverage (SR2-3) |
| SR1-18 to SR1-27 | Hold (SR1-22's lift arithmetic: SR2-6) |
| SR1-28 | Partly. The emulated swipe does write a row (Q3), but the row cannot be the flaggable anomaly (SR2-4) |
| SR1-29 | Holds |
| SR1-30 | Holds: the event string is `'player_ko'` (`events/combat-events.js:3`, emitted at `systems/player-health.js:122`). "The player in the Undercroft" needs a global (SR2-6) |

## The three engine answers

**Q1. Does a server write fire `global_variable_changed:deduction_closed`? Yes.** On close the server writes the
outcome globals, then the count globals, then `deduction_closed` and `deduction_solved` in one
`write_server_globals!` (`app/models/break_escape/deduction_case.rb:702-709`). `write_server_globals!` records the
names in write order (`app/models/break_escape/wearables.rb:136-139`, `app/models/break_escape/game.rb:224-227`).
`deduction_answer` adds them to the answer as `serverGlobals` (`app/controllers/break_escape/games_controller.rb:2796`,
`game.rb:258-268`). The runtime's `request()` calls `stateSync.applyServerWrites` on every 2xx answer that carries
them (`systems/deduction-runtime.js:200-206`). Each global goes through `writeGlobal` (`state-sync.js:372-396`; the
writer is set at `main.js:164`). `writeGlobal` emits `global_variable_changed:<name>` on a change
(`systems/global-writer.js:191-196`). `deduction_closed` is not in `SERVER_OWNED_GLOBALS` (`state-sync.js:94`), and no
client code writes it first, so it changes and emits. The count globals are written earlier in the same loop, so a
trigger on `deduction_closed` reads their final values. Caveat: the trigger fires only once, at the live close
(`once` defaults to true, `systems/scenario-triggers.js:110-111`). After a reload, the rite and foes persist through the
globals and the recorded NPC visibility (`systems/npc-behavior.js:471-473`), not through the trigger firing again.

**Q2. Does `reveal_hostiles` run from a top-level trigger? Yes.** `installScenarioTriggers` passes each trigger's
`actions` to `applyActions` with `source: "trigger:<id>"` (`systems/scenario-triggers.js:116-120`). `applyActions`
has a general `reveal_hostiles` case (`systems/apply-actions.js:757-768`) that calls `npcBehaviorManager.setNPCVisible`.
That call records the visibility for an NPC whose room has not loaded (`systems/npc-behavior.js:460-501`). The trigger
lint allows the action (`scripts/action_key_table.json:34`, `scripts/validate_social/triggers.rb:140-144`). The
DL14 role check (`scripts/validate_social/deduction.rb:1134-1140`) asks for `behavior.initiallyHidden` and
`hostile.startHostile` on each role NPC.

**Q3. Does an emulated RFID swipe add a door-log row? Yes, with conditions.** A granted unlock by `method: "rfid"`
writes `badge_swipe` (ok) when the lock is in force and not already open
(`games_controller.rb:1254-1256`, `:1341` door, `:1368` object). The write goes through `write_badge_swipe_ok!`
(`app/models/break_escape/game.rb:4638-4652`), which writes nothing when the door is out of reach (`:4621-4634`).
`write_log_row!` stores the row in every source that takes `badge_swipe`, so a `door_controller` source with
`"events": ["badge_swipe"]` gets it (`app/models/break_escape/ops_log.rb:332-365`, `:678-705`;
`lib/break_escape/ops_log_events.rb:25`). The row names Tully (`as: { npc }`) only when the request sent one card,
or a source sets `showCardHolder` (`game.rb:4666-4692`). Only the first swipe at each door writes a row. But a play
row's id is an HMAC of the game, source and seq (`ops_log.rb:277-281`). An `anomaly.rowId` therefore cannot name it,
and the clone's row cannot be the flaggable anomaly (SR2-4).

## New findings

### Major

**SR2-1 (major). SC6 is far over the 25-interaction budget: four lures, each composed separately.** Plan :832, :143,
:882-883. The mail client sends to one target per message (`minigames/mail-client/mail-bridge.js` sends to a single
`target`). A landing closes the composer, and the next lure starts from scratch
(`mail-client-minigame.js:896-921`). Each lure needs these steps:
- open the client and pick the To;
- pick From, greeting, pretext and ask;
- fill the slots and add a link;
- send.

That is about 8 interactions per lure, so 30+ for four. The rest of SC6's critical path is about 20 more: scope, HR
key, IT code, the gateway, the contract, the concern form, the referral list, the five-section review form and the
outbox. Each reply also waits the default 20 s (`systems/mail-scheduler.js:49`, `:599-606`). If the player skips the
lures and uses the asset register instead (:833), the phishing becomes optional, which is open point 3 (:1089-1091).
**Fix:** one data-only target, the **design-team list** (`sc6_lure_team`), composed once. It has one
`outcome.setGlobal` `sc6_team_clicked`, and one trigger grants the four `device` cells in a single `grant_facts`
batch. Parity holds by construction (one config, four rows), and "everyone clicks" is automatic. Set
`emailReplyDelay` to about 5 s. Drop the asset register (SE rule R: free, unlimited retries, so a lure always lands in
the end), or move it behind a failed lure as a fallback. Recount the walkthrough to 25 or fewer.

**SR2-2 (major). SC6's phishing framing misses the SE authoring rules, and its purpose reads as covertly phishing
suspects.** Plan :795-797, :832, :872. The SE rules for lures in this game are:
- a signed RoE gate before any sending;
- work addresses only (`designs/10_lab_social_engineering.md:113-127`, `:851-862`);
- no distress pretexts, enforced by the authored template library (`:668-674`);
- invented `.example` brands with a generic or parody look (`README.md` rule S);
- the Computer Misuse Act line and the stop rule.

None of these is in SC6. Two engine gaps make it worse:
- If the lure links a landing page that has a `capture` block, the bridge records a **credential capture**
  (`mail-bridge.js:422-439`). An HR simulation must collect no passwords.
- The scope gate does not touch the mail client. Nothing stops a lure before `sc6_scope_signed` except the HR door.

There is also a framing problem: HR picks four suspects to phish during a leak inquiry, and that teaches phishing
simulations as an investigative trap.
**Fix:** the case sheet states the RoE inside Dr Hale-Okoro's scope topic:
- work addresses only;
- click-only landing (no `capture`, no `foothold`);
- templates from the library only;
- `.example` domains;
- the CMA line;
- everyone told afterwards.

Gate the lure contact with `revealedBy: "sc6_scope_signed"` (`minigames/mail-client/mail-data.js:60-67`). Frame the
test as the **design team's scheduled awareness simulation**, whose click log HR lets SAFETYNET read for device data.
HaX says once: "A click is never a disciplinary finding." Add that sentence to lesson (1).

**SR2-3 (major). `set_global` with `cost: true` in a top-level trigger is a validator error, and the coverage row has
no real home.** Plan :859, :967. The trigger lint allows only the action table's keys plus `type` and `condition`
(`scripts/validate_social/triggers.rb:140-144`). `set_global` has optional key `value` only
(`scripts/action_key_table.json:4`), so `cost` is a DL16 error. `cost` has meaning only inside the deduction lists,
where DL9 derives rigidity (`scripts/validate_social/deduction.rb:2643-2647`, `:2666`, `:2679`).
**Fix:** in SC6, use a plain `set_global sc6_port_down`. Move the coverage row to SC2: give `onMissedGuilty`'s
`sc2_inside_help` `cost: true` and have a gate read it (the lantern's or the Undercroft door's condition). SC2 is
`reveal: "now"`, so the DL9 `at` warning (`:2785`) does not apply, and SC2 is `costly` already.

**SR2-4 (major). SC5's chosen anomaly branch cannot be built.** Plan :736-740, :776. Q3 says the emulated swipe
writes a row, so the builder would take the plan's "if it does" branch. But the flag target is
`minigameData.anomaly.rowId`, compared on the client (`minigames/ops-log/ops-log-minigame.js:58-59`, `:472-476`). A play
row's id is a per-game HMAC (`ops_log.rb:277-281`), so only an authored `seedRows` row (`ops_log.rb:392-405`) can be
the anomaly.
**Fix:** the player's clone row shows as an ordinary play row: "Sam Tully — Finance stores", stamped when they
swiped. Tully remarks on it when asked about the log ("That wasn't me; I was here"), and the lesson lands without a
flag. The one flaggable anomaly is a seed row, the cleaner's, closed by Tully's line. The case sheet also sets:
- the cloner sends one card, so the row names Tully (`game.rb:4685-4692`);
- the game-clock start, so play rows sort after the seed rows.

The bridge asserts the row appears only after the first emulated swipe.

**SR2-5 (major). SC4's tamper beats destroy only evidence about members already cleared, and DL8 sits exactly on the
line.** Plan :603, :615-620, :641-645. At the opening, the register and Pip give `no_key` to Oakes and Vale, so both are
clear and only the two guilty members stay open. That is 2 open, exactly `ceil(0.5 × 4)`
(`deduction.rb:2172-2177`), so one more opening fact makes it an error. A tamper fades the **first unheld** cell
(`systems/deduction-runtime.js:964-976`), so:
- bell 1 fades `sc4_verger_meeting` (Oakes, cleared);
- bell 2 fades `sc4_scholar_fund` (Vale, cleared);
- the first accusation fades `sc4_verger_meeting`.

The shredder and backup recoveries (jobs 2 and 3) then rescue cells that cannot change any verdict. The aha "the
bells are burning exactly those" is false, and the board stays a two-guilty confirmation from minute one. Coverage
:935 also claims a pigeonhole on "Crane's crypt key at the opening", but the register grants it directly.
**Fix:**
- Move the crypt-key register into the vestry.
- Change Pip's three topics, each still naming all four (P-c), to grant `crypt_key` Hale, `closed_meeting` Oakes and
  `fund_paid` Vale.

Re-worked:
- Opening: Crane meeting (chalice), Hale key, Oakes meeting, Vale fund. 0 decided, 4 open, 0 guilty.
- Opening + vestry: Vale (absent) and Oakes (no key) clear; Crane and Hale open on the fund.
- Opening + library: Oakes (not paid) clear; Crane, Hale and Vale open.

No warning. Bell 1 then fades `sc4_scholar_meeting` (Vale, open) and bell 2 `sc4_treasurer_fund` (Hale, open), so the
recoveries matter. Drop SC4 from the pigeonhole row (SC1 covers it).

### Minor

**SR2-6 (minor). The SC2 conditions need the strict grammar: no arithmetic, no parentheses.** Plan :366-373, :375-378.
`parseActionCondition` allows only `globalVars.x OP literal` terms joined by `&&` and `||`
(`utils/global-condition.js:71-121`). So the rite cannot test "`deduction_wrong_calls + deduction_missed` ≥ 2", and the
lantern cannot test "band minus lifts" directly.
**Fix:** enumerate the cases in the triggers on `deduction_closed`. For example, blazing is
`globalVars.deduction_wrong_calls >= 2 || globalVars.deduction_missed >= 2 || globalVars.deduction_wrong_calls >= 1 && globalVars.deduction_missed >= 1`.
Let those triggers set one number `sc2_seals` (1 to 3), and have the lantern's variants read only that. Two more
gaps in the loss trigger:
- "The player in the Undercroft" needs a `room_entered` trigger that sets `sc2_in_undercroft`.
- The non-blazing restore trigger needs `once: false` (`scenario-triggers.js:110-111`), or a second KO does nothing.

**SR2-7 (minor). SC4's accusation tamper has no `emptyText`.** Plan :619. Once its four cells are held or faded, an
accusation or toll shows no toast (`deduction-runtime.js:971-975`). Late calls then go silent, against the brief's
"the others will know". **Fix:** add `emptyText` "They know who you suspect. There is nothing left for them to burn."

**SR2-8 (minor). SC6's review form needs four triggers, and "Already referred" can be wrong.** Plan :858. One trigger
runs one fixed list. Write `sc6_nfa_<s>` with `{ setVariable, fromSection, equalsValue }`
(`minigames/coverage-decision-form/coverage-decision-form-minigame.js:31-34`, `:222-229`), then use four triggers on
`global_variable_changed:sc6_nfa_<s>`. A member marked "Already referred" who was never referred has no verdict, and
the close stores that as `clear`/`none` (`deduction_case.rb:402`). **Fix:** the outbox confirm names every member
without a call ("No call yet: Ollie Baird. Send anyway?").

**SR2-9 (minor). SC6's isolation has no restore to work with.** Plan :859, :889-890. The map only severs, and it reads
`severVar` on init (`minigames/network-segmentation-map/network-segmentation-map-minigame.js:68-69`, `:306-316`).
Bridge job 3's "restore; reload → the map reopens severed" contradicts itself. **Fix:**
- Restoring is a HaX ink choice that sets the `severVar` and `sc6_port_down` to false.
- The `sc6_port_down` trigger has `once: false`.
- Name how the mail PC refuses while a port is down: a locked state or an object condition.
- After the restore, the bridge asserts that the map reopens unsevered.

**SR2-10 (minor). SC6's click log is written as the target's own reply.** Plan :832. A data-only reply comes from the
target's address (`mail-bridge.js:479-491`), so "Clicked from an unmanaged phone" reads as the suspect telling you their
device: their own word (SO-S12), and out of voice. **Fix:** give every target the same in-voice `replies.landed`. Put
the device facts on a simulation-console record (a `command_board`, or `textVariants` on `sc6_team_clicked`) in the
HR office. The cell grant stays on the global.

**SR2-11 (minor). SC6's concern-form chips are a fixed list.** Plan :856. The model has no per-chip held gate
(`minigames/concern-form/concern-form-model.js:1-21`), so "the chips are the facts the player holds" cannot be built.
**Fix:** a fixed list of true facts from the case, with no red herrings. HaX's reply reads the picked globals.

**SR2-12 (minor). "Not given freely" must be an explicit ink condition.** Plan :93-96, :815. The DL8 free-lines walk
treats every knot reached by an unconditioned divert or choice as free (`deduction.rb:1906-1917`, `:2041-2050`). A key
handed over in a "signing" knot that is reached by a choice is therefore free. If SC6's HR key counted as free, the HR
office would open: 2 decided, 2 open, and opening + IT room decides everyone (a warning). **Fix:** the case sheets
condition every code or key line on a global, written `{sc6_scope_read: ...}`. This covers SC6's HR key, SC1's Dace
code and SC5's key-safe code. Check each with the validator's numbers.

**SR2-13 (minor). SC5 and SC2 sit at the budget edge.** Plan :143. Hand count:
- SC5, about 27: door log, scope, key safe, clone, emulate, four mixer links, drawers, comms closet, four network-log
  lookups, the forensic tab, final call.
- SC2, about 24: kind word, CCTV, ring choice, shift notes, cupboard, forum, two vouches, accuse, go down, lantern
  seals.

**Fix:** in SC5, the network-log lookups and the Wi-Fi tab both grant all four `device` cells. Keep the tab on the
critical path and make the lookups optional (a bridge job still covers E7 `onOpen`). In SC2, mark the coats optional
on the critical path; Penhallow's Keeper verdict does not need a sign.

## Coverage spot-check (10 more rows)

| Row | Verdict |
|---|---|
| S18 fingerprint (SC4 chalice) | Real: `fingerprint_collected:<ownerId>` with `identified` in the payload (`systems/biometrics.js:90-95`); the trigger `on` carries the owner suffix |
| S18 `npc_reported` `where: { character }` (SC4) | Real (`systems/social-influence.js:736`); `#report:pressed` needs Pip's `reports` threshold (`minigames/helpers/chat-helpers.js:860-864`) |
| E6 `activatedVar` (SC4 bells) | Real (`minigames/esd-pushbutton/esd-pushbutton-minigame.js:19`, `:74-77`) |
| S20 `verdict` action (SC4, SC6) | Real (`apply-actions.js:691-698`; the default kind is `act` for guilty and `trust` for clear) |
| E11 per-section globals (SC6) | Real through `fromSection` + `equalsValue`; four triggers, not one (SR2-8) |
| E10 mixer `onMatched` (SC5) | Real (`minigames/blockchain-explorer/mixer-match-board.js:20`, `:82`, `:147`) |
| E7 log-filter `onOpen` (SC5) | Real (`minigames/log-filter/*`, `onOpen` at `:943-945`) |
| A minigame's own global as a trigger route (SC6 lure) | Real: `outcomeGlobalFor` → text job → `writeGlobal` on delivery (`mail-bridge.js:479`, `systems/mail-scheduler.js:630-636`, `:780`), about 20 s after sending |
| S20 `set_global` `cost: true` (SC6) | **Not real**: DL16 error in a trigger (SR2-3) |
| S17 pigeonhole (SC4) | **Not real**: direct grants (SR2-5) |
| S18 `condition` (SC2 rite bands) | Real once enumerated (SR2-6) |
| S24 board from `#trigger_minigame` (SC1) | Real (`chat-helpers.js:246-256`; `case-file` is a registered starter, `systems/ink-minigame-launch.js:10`) |

## Fun and scope (hand counts of critical-path interactions)

| Showcase | Count | Verdict |
|---|---|---|
| SC1 | about 17 | Fine; the storm clock and pigeonhole climax are good |
| SC2 | about 24 | At the edge (SR2-13) |
| SC3 | about 13 | Fine |
| SC4 | about 16 clean, more with recovery | Fine in count; the tamper beats are toothless as written (SR2-5) |
| SC5 | about 27 | Over by a little (SR2-13) |
| SC6 | about 50 | Over (SR2-1); with one team lure, about 22 |

## Round 2 counts

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 5 (SR2-1 to SR2-5) |
| Minor | 8 (SR2-6 to SR2-13) |
| **Total** | **13** |

R1: 27 hold, 2 hold in part (SR1-7, SR1-28), 1 regressed (SR1-17).

## Round 2 outcomes

Revision: `SHOWCASE_PLAN.md` rev 2 (2026-12-02). Section refs are rev 2's. All 13 findings are taken.

| Finding | Outcome |
|---|---|
| SR2-1 | Fixed. One data-only target, the design-team list (`sc6_lure_team`), composed once; From forced and greeting/ask defaulted (`mail-composer.js:443-450`), so the lure is six interactions; `outcome.setGlobal sc6_team_clicked` and one trigger grant the four `device` cells in one batch; `emailReplyDelay: 5`; the asset register is dropped (rule R retries). The port maps (E12) move to SC5 (optional, bridge job 4). SC6's critical path is counted at 24 (§7), within §0.5's 25 |
| SR2-2 | Fixed. SC6 is the design team's scheduled, sanctioned awareness simulation the player runs for HR; a table in §7 maps each SE rule to its source and to SC6: the RoE gate with the stop-rule question and the law line (`10_lab_social_engineering.md:111-128`), `revealedBy: "sc6_roe_signed"` on the only contact (`mail-data.js:58-70`), work list address only (`:117-118`, `:851-855`), no landing page so no capture or foothold (`README.md:217-221`, `mail-bridge.js:406-439`), `.example` invented brand (rule S), library-only pretexts with no distress (`:668-674`), everyone told the same day. HaX: "A click is never a disciplinary finding", also in lesson (1) |
| SR2-3 | Fixed. SC6's `set_global` has no `cost`. The `cost: true` row moves to SC2's `onMissedGuilty` `sc2_inside_help` (a stakes list DL9 reads), and the lantern's ink gates the seals behind "Cut the cord they tied" while it is true (§3, job 3) |
| SR2-4 | Fixed. The flaggable anomaly is an authored seed row (the cleaner's), closed by Tully. The clone's row is an ordinary play row naming Tully (one card sent, `game.rb:4666-4692`; game-clock start set), which Tully disowns; the bridge asserts it appears only after the first emulated swipe (§6) |
| SR2-5 | Fixed as proposed. The register is in the vestry; Pip grants `crypt_key` Hale, `closed_meeting` Oakes, `fund_paid` Vale, each topic still naming all four. DL8: 0 / 4 / 0 (two above `minOpen`); + vestry 2 / 2 / 0; + library 1 / 3 / 0; no warning. Bell 1 fades Vale's meeting, bell 2 Hale's fund. SC4 leaves the pigeonhole row |
| SR2-6 | Fixed. The rite and the seals are six triggers on `deduction_closed` with enumerated conditions in the strict grammar (`===`, `!`, DNF); the lantern reads only `sc2_seals`. Lifts are one shared `sc2_lifted` (open point 8). `room_entered:sc2_undercroft` sets `sc2_in_undercroft`; the restore trigger is `once: false` |
| SR2-7 | Fixed. The accusation tamper has `emptyText` "They know who you suspect. There is nothing left for them to burn." (job 1 asserts it) |
| SR2-8 | Fixed. Four `fromSection` / `equalsValue` writes and four triggers. The form's option is "Referred (keep the referral)"; an outbox status screen (`statusRows` on `deduction_verdict_<s>`, written at the call, `deduction_case.rb:644`) shows "No call yet", and the confirm names that state; job 3 covers it |
| SR2-9 | Fixed in SC5, where E12 now lives: restore is HaX's ink choice setting the `severVar` false; the map reopens unsevered (job 4). Rev 1's "each needing HaX's sign-off" was wrong: the engine never blocks a sever (`network-segmentation-map-minigame.js:250-316`), so SC5 uses two sign-offs and `resultVar`, with a debrief note for a cut without them. The mail-PC refusal is moot (no port cost in SC6) |
| SR2-10 | Fixed. One neutral in-voice `replies.landed` ("delivered to 4 members"); the device facts sit on the HR office simulation console (`command_board` `textVariants` on `sc6_team_clicked`); the grant stays on the global |
| SR2-11 | Fixed. The concern form has a fixed list of four true fact chips, no red herrings; HaX's reply reads the picked globals |
| SR2-12 | Fixed. §0.3 states the rule and lists every key and code line with its ink condition (SC1 to SC6); the data agent records the validator's opening-room list |
| SR2-13 | Fixed. SC5's network-log lookups are optional (Wi-Fi tab on the path; job 1 still covers `onOpen`): 19. SC2's coats are optional: 20. Every showcase has a counted critical path (§0.5, §8) |

Q1 to Q3: open points 1, 2 and 4 are settled with the reviewer's lines (§11). The coverage table (§9) is
updated: pigeonhole SC1 only; `cost: true` SC2; E12 SC5; phishing SC6 under the SE rules; new rows for
`once: false`, the `revealedBy` gate, the seed-row anomaly and the clone's play row. Every claimed row names a
critical-path step or a named bridge job. Parity is re-checked in SC2, SC4, SC5 and SC6's sections.

New for round 3 to check: SC6's simulation framing and the rule table against the SE docs; the SC2 condition
enumeration (exhaustive and exclusive); SC4's DL8 numbers; SC5's port-map sign-offs.

---

# Round 3

Reviewer: fresh adversarial read-only reviewer. Target: `SHOWCASE_PLAN.md` rev 2 (commit `ec3936d46`). Line refs are
rev 2's plan lines unless a file is named. Engine paths are under `public/break_escape/js/` unless they start with
`app/`, `lib/` or `scripts/`.

## R2 findings: status

| Finding | Status |
|---|---|
| SR2-1 | Holds in shape (one team target, composed once, `emailReplyDelay: 5`). The count of 24 includes step 8, a link that cannot be built as specified (SR3-1); without it the path is 23 |
| SR2-2 | **Partly.** The rule table (:907-916), `revealedBy` gate and law line are right. Two gaps: the "no capture" row contradicts the link step (SR3-1), and the device data is put to a second purpose the RoE never states (SR3-2) |
| SR2-3 | Holds in place (`onMissedGuilty`, read by the lantern's ink, which DL9's `gate_readers` scans, `deduction.rb:2403-2418`). The literal JSON uses `name`, not `key` (SR3-6) |
| SR2-4 | Holds |
| SR2-5 | **Partly.** The DL8 numbers are right (re-worked by hand below). But the bells still never change a verdict: count elimination refills each single faded cell, and which cell fades depends on play order (SR3-3) |
| SR2-6 | Holds. Checked every case of W, M ∈ {0, 1, 2+} × `sc2_lifted`: each lands in exactly one rite trigger and one seal trigger. `!globalVars.x` and a bare `globalVars.x` are legal terms (`utils/global-condition.js:86-87`). The count globals are integers (`deduction_case.rb:654-657`), so `===` on a number works. Fun problem with the seal values: SR3-5 |
| SR2-7 | Holds |
| SR2-8 | Holds. `equalsValue` compares the option's `value`, not its label (SR3-7) |
| SR2-9 | Holds for the logic. The E12 map's content is unspecified, and its modal text is hard-coded hospital text (SR3-4) |
| SR2-10, SR2-11, SR2-12, SR2-13 | Hold |

## SC4 DL8, re-checked by hand (`deduction_eval.rb:255-276`)

- **Opening:** held = Crane `closed_meeting` (chalice); Pip's three grants: Hale `crypt_key`, Oakes `closed_meeting`,
  Vale `fund_paid`.
  - `closed_meeting`: 1 remaining, and others hidden ≥ 2 for each of Hale and Vale.
  - `fund_paid`: 2 remaining, others hidden = 2 for each of Crane, Hale and Oakes, so 2 > 2 is false.
  - `crypt_key`: 1 remaining, others hidden = 2.
  - No pigeonhole fires and no count reaches 0. **0 / 4 / 0.** Correct.
- **+ vestry:** 2 / 2 / 0. **+ library** (the backup console's network share): 1 / 3 / 0. Both correct, no warning.
- **But the threat is not live.** Bell 2 fades Hale's `fund_paid`. Once the ledger gives the other three `fund` cells,
  `remaining[fund_paid]` is 1 and Hale's `others_of` is 0, so `eval_has` returns T by pigeonhole (`:264-266`).
  Bell 1 fades Vale's `absent`, but the register's `no_key` clears her anyway. See SR3-3.

## SC6's simulation against the lab's rules

- **What holds:** the RoE gate comes first and cannot be skipped. It has the stop-rule question and the law line
  (`10_lab_social_engineering.md:111-128`). `revealedBy` filters the To list (`mail-data.js:63-66`). The only
  address is a work list, and the domains end `.example` (rule S, `README.md:209-215`). The pretexts are
  library-only with no distress (`:668-674`), retries are free (rule R), the whole team gets the same email,
  and HaX's "a click is never a disciplinary finding" is present.
- **What does not hold:**
  - The link step contradicts "no capture". A link exists only as a `link` payload kit with a `landingPageId`,
    built in the landing-page builder (`mail-composer.js:666-690`). A built page that lands records a
    `credential` capture even when it has no `capture` block (`mail-bridge.js:415-439`). See SR3-1.
  - The device data is reused for the inquiry, a purpose the RoE never states. See SR3-2.
- **Verdict.** Sanctioned in form. It reads as covert phishing only through the purpose gap (SR3-2), and it
  records a credential capture only if a builder adds a landing page to make step 8 work (SR3-1). Fix both
  and it is clean.
- **The step count.** 24 is real only with step 8. The composer auto-selects the only visible contact
  (`mail-composer.js:425-430`), so step 5 may cost nothing. A realistic count is 22 or 23.

## The planner's open points

- **One seal lift (SC2, plan point 8).** The escalation reads clearly: the rite comes from W + M, the acolytes
  from W, the lamplighter from M, and the seals from the rite band minus one lift. The enumeration is correct,
  and two lifts are not needed. But on the clean path the lift does nothing you can see (SR3-5).
- **E12 two sign-offs plus `resultVar` (SC5).** Correct against the engine:
  - the sever is never blocked (`network-segmentation-map-minigame.js:296-316`);
  - `resultVar` is written only when `itsecVar` and `clinicalVar` are both `=== true` (`:308-314`);
  - the modal names the missing sign-offs (`:251-270`);
  - on a reopen the map reads `severVar` (`:68-69`).

  Two gaps the plan does not cover:
  - the map needs content and the engine's modal text is hospital text (SR3-4);
  - the tester signs off its own containment (SR3-11).

## New findings

### Major

**SR3-1 (major). SC6 step 8 ("Link: the training link") cannot be built without a landing page, and any landing page
breaks the "no capture" rule.** Plan :912, :951, :992.
- The composer offers a link only as a `link` payload kit with a `landingPageId`. That page must be in
  `social.landingPages`, must list the target, and must be built in the landing-page builder before it attaches
  (`mail-composer.js:666-690`, `:1376-1391`). So "no `landingPage` object" means there is no link to add.
- If a builder adds a page so that step 8 works, a landed send with a built page that meets its threshold
  becomes `submitted` (`landing-page-builder/landing-page-model.js:705-714`). `recordCapture(..., kind:
  'credential')` then runs whether or not the page has a `capture` block: `cap` is null, but the call is outside
  that check (`mail-bridge.js:422-439`). The player also passes through the sign-in page builder.
- Bridge job 1's "no capture record" would then fail.

**Fix:**
- Drop step 8. The target has no `expectedLink`, so `linkCredible` is not required (`phish-rules.js:207-212`), and
  the lure lands on sender, pretext and slot alone.
- The template body names the training page in plain text.
- The console says "4 of 4 opened it and pressed 'View the pack'".
- Recount to 23 or fewer.
- State in the rule table: "no link kit, no landing page; a landed page always writes a capture record
  (`mail-bridge.js:422-439`)".

**SR3-2 (major). SC6 reuses awareness-test data for an insider inquiry without saying so in the RoE, which is the
reading of covert phishing the rev 2 fix meant to remove.** Plan :894-902, :909, :975 (chip "clicks came from
personal phones"), :1008-1009.
- The player is the outside investigator and runs the client's awareness test during the leak inquiry. The plan
  then feeds the click log into a referral.
- That is purpose creep: using an awareness programme for an investigation undermines it in practice. It also
  sits uneasily beside lesson (1), "a click is never a disciplinary finding", when a click-derived fact is one of
  the two facts behind the referral.

**Fix:**
- The signed RoE states both purposes up front: the quarterly awareness test, and a device-enrolment check
  whose result (device type and enrolment only, no click timing or content) the inquiry may read. It is signed
  by HR and the client's legal or data-protection lead, and staff policy says so.
- HaX's line becomes: "The log tells us which phones aren't enrolled. That's all we take from it."
- The concern chip reads "Callum's and Joss's phones are not enrolled" (an asset fact), not "clicks came from…".
- Lesson (1) adds: "Data collected for one purpose is used for another only when the paperwork says so."
- Open point 7's word-for-word check gains this purpose line.

**SR3-3 (major). SC4's bells, and SC5's clean-up, never change a verdict: count elimination refills one faded cell, and
the faded cell depends on play order.** Plan :680-685, :714-716, :654, :808-809.

*Refilled by count.* With fixed counts, fading one cell of a slot whose other cells are all held is undone by
the pigeonhole (`deduction_eval.rb:264-266`):
- Bell 2: Crane and Vale are `fund_paid` and Oakes is `not_paid`, so Hale is `fund_paid` by pigeonhole. The
  backup console only clears the debrief's "Evidence destroyed".
- Bell 1: Vale's `absent` does not matter, because the register's `no_key` clears her.
- SC5's clean-up behaves the same way: the BLE sweep never changes a call.

*Depends on play order.* Each list fades the first **unheld** cell (`deduction-runtime.js:964-976`). The plan
assumes the chalice and Pip are done by 2:30. If they are not, bell 1 fades Oakes's meeting, which is Pip's grant.
Pip's topic then grants nothing, and her lines carry no faded variant: a P-k gap.

**Fix:**
- Each bell runs **two** tampers, each list led by its target, so the slot cannot be completed by count:
  - bell 1: Hale's `closed_meeting` and Vale's `absent` (remaining 1 for 2 hidden: open until the shredder);
  - bell 2: Hale's `fund_paid` and Oakes's `not_paid` (open until the backup).
- Every source of a listed cell (Pip's three topics, the chalice) checks `deduction_faded_<f>` and has a faded
  variant (P-k).
- The case sheet re-runs the evaluator after each bell and records that Hale stays open until the recovery.
- SC5: either fade two `device` cells (Cole's `own_device` and Dane's `no_device`), or say plainly that the BLE
  sweep restores the record and not a call.

**SR3-4 (major). SC5's port maps cannot be built from the plan: the map's content is unspecified and its modal text is
fixed to a hospital.**
- *Where:* plan :810 and :877-880.
- *Hospital text.* `_buildModalBodyHTML` hard-codes:
  - "This will disconnect all clinical zone systems from the enterprise network.";
  - the heading "CLINICAL CONSEQUENCES:".

  See `network-segmentation-map-minigame.js:168-185`.
- *Fixed slots.* The topology has four fixed slots: external, enterprise, clinical, legacy (`:11-16`).
- *A rule to open first.* The sever button stays disabled until a rule is opened (`rulesReviewedVar`,
  `:333-341`). That needs `rules[]`, `zones[]` and the consequence lists (`:16-26`). The plan names none of them.
- *Shared variable.* Four maps share the default `network_rules_reviewed` unless each sets its own.

**Fix:**
- *Engine.* An E12 follow-up (owner: the E12 packet) adds a `modalIntro` and a `modalConsequencesLabel` param, with
  today's text as the default.
- *Content.* The SC5 case sheet gives one shared template for:
  - zones: external = internet, enterprise = office LAN, clinical slot labelled "Lab network", legacy = the desk
    port;
  - one rule;
  - the consequence strings;
  - a per-map `rulesReviewedVar`.
- *Path count.* The bridge's sever counts the rule-open step.

**SR3-5 (major). SC2's headline "aha" (a right vouch lifts a seal) does nothing on the clean path.**
- *Where:* plan :405-410, :443-446 and job 1 at :466.
- *Why.* Guttering gives `sc2_seals 1` with or without `sc2_lifted`. The player who vouches for Morrow, the
  scary right call, faces the same lantern as one who never vouched. Job 1 asserts 1 either way.
- *Where it shows.* A lift is visible only after a wrong or missed call.

**Fix:**
- Keep one lift at most (no second lift is needed). Shift the values instead: guttering 2 / 1, kindled 3 / 2,
  blazing 4 / 3 (unlifted / lifted).
- The same six conditions apply; only the values and the lantern's four variants change.
- Job 1 asserts `sc2_seals 1` with the lift.
- Add a control job (or a step in job 3's twin) with no vouch, asserting 2.
- The lantern's ink names the lift: "One seal is already loose. Morrow read it for you."

### Minor

**SR3-6 (minor). The `cost` global's JSON uses `name`.** Plan :370. `set_global` takes `key` (`scripts/action_key_table.json:4`).
DL9 reads `action['key']` (`deduction.rb:2648`, `:2667`). With `name`, the validator errors "cost global '' is read by
no gate", and the client warns of no key. **Fix:** `{ "type": "set_global", "key": "sc2_inside_help", "value": true, "cost": true }`.

**SR3-7 (minor). SC6's `equalsValue` must match the option's `value`.** Plan :977. The form compares the selected option's
`value` (`coverage-decision-form-minigame.js:223-226`), not its label. **Fix:** the case sheet gives options
`{ "value": "nfa", "label": "No further action" }` and `{ "value": "referred", "label": "Referred (keep the referral)" }`
with `equalsValue: "nfa"`.

**SR3-8 (minor). SC6's review form records up to four `trust` verdicts on one submit with no warning (P-l).**
Plan :977, :1018-1019. The parity line warns only the referral and the outbox. **Fix:** the form's lead line says
"Submitting records 'No further action' for each member you mark. It cannot be changed." HaX says it once, before
the player reaches the form.

**SR3-9 (minor). Two rows in SC6's rule table are not the lab's.** Plan :909, :916.
- Stage 0 has two steps: the scope-card sort and the stop-rule question (`10_lab_social_engineering.md:115-128`).
  SC6 keeps only the second.
- "Everyone told afterwards" cites the review, not an SE doc.

**Fix:** mark the dropped scope sort as a budget cut, with the reason: the only address is the work list, so
`revealedBy` and the mail config enforce the scope. Mark "everyone told" as SC6's own rule.

**SR3-10 (minor). SC4's critical path omits the wait for bell 3.** Plan :700, :706-708. "Down to the crypt" appears only
after bell 3 (~7:30). A player who is done at 5 minutes must ring the rope, which is one more interaction and brings
bell 3's tamper forward. **Fix:** count "ring the bell" (17). Have HaX say once, "Ring it when you're sure."

**SR3-11 (minor). SC5: the tester signs off its own containment.** Plan :810 (`itsecLabel` "SAFETYNET (HaX)"). Lesson (3) is
"cutting a port needs both sign-offs". Authority to cut a client's port is the client's, not the tester's.
**Fix:** `itsecLabel` "Brightwater IT security (on call)" and `clinicalLabel` "Design office manager". HaX and Tully
obtain them, and the global names stay as they are.

## Parity re-check (P-a to P-l)

| Showcase | Result |
|---|---|
| SC2 | Holds. P-i: the seal and foe conditions read only counts and the shared `sc2_lifted` |
| SC4 | P-k gap: Pip's topics and the chalice can be faded with no variant (SR3-3). The rest holds (P-c: Pip's grants hit one guilty and two clear) |
| SC5 | Holds. P-d: the drawers are one per truth with one key, and four identical maps. P-l: the scope warns forced entry |
| SC6 | P-l gap: the review form's clear verdicts (SR3-8). The rest holds (P-a: one target and one batch) |

## Coverage spot-check (10 rows)

| Row | Verdict |
|---|---|
| Phishing a suspect (SC6) | Real once step 8 is dropped (SR3-1) |
| Mail contact gated by `revealedBy` (SC6 job 1) | Real (`mail-data.js:63-66`) |
| `once: false` (SC2 job 3) | Real (`scenario-triggers.js:110-111`; the fired key is written only after `where` and `condition` pass) |
| S20 `set_global` `cost: true` (SC2) | Real in a stakes list; the JSON needs `key` (SR3-6) |
| S18 `condition` (SC2 rite and seals) | Real; exhaustive and exclusive |
| S20 `verdict` action (SC6 form triggers) | Real (`apply-actions.js:690-696`; `value: "clear"` defaults the kind to `trust`) |
| E11 `fromSection` / `equalsValue` (SC6) | Real (`coverage-decision-form-minigame.js:222-229`); matches on `value` (SR3-7) |
| E12 sign-offs and `resultVar` (SC5 job 4) | Logic real (`:296-316`); content and modal text missing (SR3-4) |
| S21 `at` override (SC4) | Real (`deduction_case.rb` `deduction_timing`) |
| `command_board` status on `deduction_verdict_<s>` (SC6 job 3) | Real: the global is written only for a non-`none` call (`deduction_case.rb:644`), so an empty one reads "No call yet" |

## Build readiness

Data and ink agents start from the **case sheets** (W2), not from this plan (§10 step 1). So "tomorrow" means the five
Opus case-sheet writers, who would still face these decisions:

1. SC6: drop the link step, or keep it with a page, which breaks "no capture" (SR3-1). Also the RoE's second purpose
   and its signatories (SR3-2).
2. SC4: two-cell bell fades, list order and Pip's faded variants (SR3-3). SC5: whether the clean-up should bite.
3. SC5: the port map's zones, rule, consequence text and per-map `rulesReviewedVar`, plus an engine param for the
   modal text, which is outside a data agent's files (SR3-4). Also the sign-off parties (SR3-11).
4. SC2: the seal values (SR3-5).
5. SC6: the form's option `value`s (SR3-7). SC2: the engine's default KO handling on a non-blazing KO is left "to
   the case sheet" (:432). That is a lookup, not a decision.

Everything else (ids, routes, DL8 tables, triggers, conditions, bridge jobs) is specified well enough to write
case sheets without a design call.

## Round 3 counts

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 5 (SR3-1 to SR3-5) |
| Minor | 6 (SR3-6 to SR3-11) |
| **Total** | **11** |

R2: 11 hold (SR2-1, SR2-3, SR2-4, SR2-6 to SR2-13 in substance, with follow-ups SR3-4, SR3-6, SR3-7), 2 hold in part
(SR2-2, SR2-5), 0 regressed.

## Round 3 outcomes

Revision: `SHOWCASE_PLAN.md` rev 3 (2026-12-02). Section refs are rev 3's. All 11 findings are taken, with the
orchestrator's decisions (SR3-1 to SR3-6, SR3-11, the parity items and the five decision areas).

| Finding | Outcome |
|---|---|
| SR3-1 | Fixed. SC6 has no link step, no link kit and no landing page; the target has no `expectedLink`, so the lure lands on sender, pretext and slot (`phish-rules.js:207-212`). The template body names the training page in plain text; the console reads "4 of 4 opened it and pressed 'View the pack'". The rule table's capture row cites `mail-bridge.js:422-439` (a landed page always writes a capture). Path recounted: 24, or 23 when the composer auto-selects the contact (§7). Rev 2's "three sections" on the review form was a miscount (the submit needs all four, `coverage-decision-form-minigame.js:199-209`), which is why the total stays 24 |
| SR3-2 | Fixed. The RoE text is in §7 in full: both purposes (the quarterly awareness test; a device-enrolment check, device type and enrolment only, which the leak inquiry may read), both signatories (Dr Hale-Okoro, HR; Tomasz Wren, data protection officer), shown before the stop-rule question and before anything is sent. HaX's line, the asset-fact chip, lesson (1)'s purpose line and open point 7's check are added; a "purpose limitation" row in the rule table is marked as SC6's own rule |
| SR3-3 | Fixed. SC4 bells 1 and 2 and SC5's clean-up each run two tampers, each list led by its target (Hale's meeting and Vale's absence; Hale's payment and Oakes's non-payment; Cole's and Dane's devices). Re-worked by hand (§5 and §6 fade tables, `deduction_eval.rb:255-276`): each fade leaves 1 clue for 2 hidden cells, so Hale stays open until the shredder and the backup, and Cole until the BLE sweep, in any play order (the bells' lists hold no chalice or Pip cell). DL8 is unchanged (0 / 4 / 0, + vestry 2 / 2 / 0, + library 1 / 3 / 0). Every non-recovery route to a listed cell has `closedBy` (`deduction_case.rb:955`) and a faded variant: the chalice, Pip's meeting and fund topics (witness lines), Vale's letter, SC5's forensic blocks and log rows. P-k widened in §0.2. New jobs: SC4 2b (order) and the faded Pip line in job 5; SC5 job 3 asserts Cole open |
| SR3-4 | Fixed. §6 has a full port map template (every key, the zones, one rule, consequence strings, a per-map `rulesReviewedVar`). The engine packet **P10b-E13** is a new §10.1 row: `confirmText` has already landed (`2e5d1b4b4`, with `test/js/nsm-confirm-text.test.mjs`); `consequencesLabel` and `rulesIntro` are still to land, because "CLINICAL CONSEQUENCES:" (`:180`) and the panel's intro (`:393-394`) are hospital text too. SC5's data agent waits for E13 |
| SR3-5 | Fixed. Seals 2 / 1, 3 / 2, 4 / 3 with four exclusive and exhaustive conditions and a W × M × lifted table; four lantern variants; the lift line names the helper; job 1 asserts 1, job 2 asserts 4, job 3 asserts 2, and a new control job 3b (no vouch) asserts 2 |
| SR3-6 | Fixed: `"key": "sc2_inside_help"` |
| SR3-7 | Fixed: options `nfa` / `referred` with labels and sublabels, `equalsValue: "nfa"` |
| SR3-8 | Fixed by warnings, not a cap: every "No further action" option's sublabel warns, HaX warns once at signing (before the HR office opens), and "That's everyone" with no referral asks again. Job 3b covers a player who clears all four |
| SR3-9 | Fixed. The scope-card sort is marked as a budget cut, with the reason; "everyone told" and "purpose limitation" are marked SC6's own rules |
| SR3-10 | Fixed. "Ring the bell" is counted (SC4: 17); HaX says "Ring it when you're sure." once |
| SR3-11 | Fixed. Both sign-offs are the client's: "Brightwater IT security (on call)" through HaX, "Brightwater site manager" through Tully; the global names are unchanged; lesson (3) and the debrief note say "the client's" |

**Engine lookup, SC2's KO.** There is no teleport action, so there is no "stair head" placement. The restore is
the engine's default: the game-over overlay (`ui/game-over-screen.js:154-161`) and Respawn (`:183-215`). The
non-blazing trigger adds only a HaX hint. On the blazing branch, the trigger completes the conclusion task, so
Respawn lands on the loss credits, and the bridge asserts that.

**The five decision areas** are settled in §11 points 9 to 13. The coverage table (§9) gains rows for two-tamper
beats, an order-free fade, route `closedBy` with a faded witness line, the no-link lure and E13. §8 gains the
recovery-path counts.

**For round 4 to check:**
- the fade tables in §5 and §6 against the evaluator;
- SC6's RoE text against the SE lab's wording;
- the port map template against `network-segmentation-map-minigame.js`;
- that E13(b)'s defaults reproduce sis01's text exactly.

# Round 4

Reviewer: fresh adversarial read-only reviewer. Target: `SHOWCASE_PLAN.md` rev 3 (commit `4571a84fb`). Line refs are
rev 3's plan lines unless a file is named. Engine paths are under `public/break_escape/js/` unless they start with
`app/`, `lib/`, `scripts/` or `scenarios/`. Focus: build readiness for the W2 case-sheet writers.

## R3 findings: status

| Finding | Status |
|---|---|
| SR3-1 | Holds: no link kit, no landing page, the capture row cites `mail-bridge.js:422-439`. But the fiction still has a click with nothing to click (SR4-5) |
| SR3-2 | Holds. The RoE (:1047-1059) names both purposes and both signatories, and is shown before the stop-rule question and before anything is sent; HaX's line, the asset-fact chip and lesson (1) match |
| SR3-3 | **Holds for the evaluator**, re-walked by hand below, in every play order. Three wiring gaps make the recoveries unbuildable or breakable as written (SR4-2, SR4-3, SR4-4) |
| SR3-4 | Holds in shape. E13 has in fact landed (SR4-6). The template's `connectionType` stops the sever (SR4-1) |
| SR3-5 | Holds. Checked all W × M × lifted cases against the four seal conditions (:428-431): each case lands in exactly one, and the table (:439-446) matches. Job 1 asserts 1 (lifted) and job 3b asserts 2 (no vouch), so the control proves the lift |
| SR3-6, SR3-7, SR3-9, SR3-11 | Hold |
| SR3-8 | Holds. The sublabel on every "No further action", HaX's line at signing and the no-referral question are all present (:1131). The third warning only fires when nobody is referred, which is right |
| SR3-10 | Holds (17 counted). How "Ring it now" brings the bell-3 timer forward is not specified (SR4-7) |

## SC4 and SC5 fades, walked by hand

Rules used: a tamper fades the first cell in its list that is neither held nor faded (`deduction-runtime.js:963-985`).
A hidden cell is T by pigeonhole only when `remaining > others hidden` (`deduction_eval.rb:262-266`). A route claim is
refused when its `closedBy` global is true (`deduction_case.rb:955`). A route claim earns with `fade_check: false`
(`:246`).

- **SC4, bell 1 before the vestry.** Bell 1 fades Hale's and Vale's meeting cells. The minutes then give Crane and
  Oakes. `closed_meeting` has 1 left with Hale and Vale hidden, so 1 > 1 is false and Hale is **U**. Vale is F by
  `no_key`. The shredder has no `closedBy`, so it earns Hale's cell. Correct.
- **SC4, bell 2 before the ledger.** Bell 2 fades Hale's `fund_paid` and Oakes's `not_paid`. `fund_paid` has 1 left
  with Hale and Oakes hidden, so Hale is **U**. The backup restores both. Correct.
- **SC4, play order.** Bells 1 and 2 never list a chalice or Pip cell, so job 2b's order cannot change what they
  fade. Correct.
- **SC4, the other lists.** Bell 3, the press and the accusation list do hit chalice and Pip cells. Each of those
  routes has `closedBy` and a faded variant, and the shredder or the backup restores every one. Correct.
- **SC4, the threat.** Bells 1 and 2 each threaten Hale's verdict, which is a verdict-changing cell, and the close
  waits for the player. **But** the backup recovery is not always open: see SR4-2.
- **SC5, the clean-up.** It fades Cole's and Dane's device cells. Forensic trigger 2 gives Ferro and Brack.
  `own_device` has 1 left with Cole and Dane hidden, so Cole is **U**. Exfiltration needs `paid` T and `own_device`
  U, so it is U and Cole stays open. Dane is F (`not_paid`). Correct.
- **SC5, the BLE recovery.** It has no hook that fires (SR4-4).
- **SC5, trigger conditions.** The two forensic triggers are exclusive and exhaustive, and each names the fade
  globals (DL7(c), `scripts/validate_social/deduction.rb:1721-1752`).

## SC2's KO and Respawn

- On the blazing branch, the KO trigger completes the conclusion task. The server concludes, and
  `handleMissionConcluded` opens the credits (`systems/objectives-manager.js:888-891`, `:1433-1470`). The credits
  overlay is at z-index 200000 (`music/bond-visualiser.js:1757`) and the game-over overlay at 10000
  (`ui/game-over-screen.js:44`), so the credits cover the KO screen.
- If the conclude answer is slower than the 1 s delay and the player clicks Respawn first, the reload replays the
  conclusion (`main.js:231-241`).
- **So the assumption holds:** either way the player lands on the loss credits. Two details are wrong, though
  (SR4-8).

## SC6 against the brief

- **RoE.** Both purposes and both signatories are up front (:1050-1058). The stop rule and the law line are
  present.
- **Nothing capturable.** No link kit and no landing page, so no capture record is possible
  (`mail-bridge.js:422-439` never runs).
- **The 24 steps.** 1-10, the concern form 11-14 (4), the referral 15-16, the review form 17-22 (open, four
  sections, submit), and the outbox 23-24. This is one under the cap of 25, and the bridge's own weak-lure retry
  is not counted.
- **The clear warnings.** All three are present (SR3-8 above).
- **The new problem is the click** (SR4-5).

## SC5 against the engine

- **Sign-offs.** Both are the client's, and the global names are unchanged.
- **E13.** It **landed in `7f26edcda`** (`consequencesLabel`, `rulesIntro`). With a key absent, the default
  branch is the old literal: "CLINICAL CONSEQUENCES:" at `network-segmentation-map-minigame.js:181`, and
  "<n> legacy exception rule(s) currently bridge enterprise and clinical zones." at `:396-397`. So sis01's text is
  reproduced. The test is `test/js/nsm-confirm-text.test.mjs`.
- **The template.** `zones` (`{slot, label, devices}`), `severConsequences`, `defaultConsequences` (`{section,
  items}`), `modalConsequences`, `auth` and the per-map `rulesReviewedVar` all match the code. `connectionType` does
  not (SR4-1).

## New findings

### Major

**SR4-1 (major). SC5's port map rule has `"connectionType": "legacy exception"`, so its line is never drawn and CUT
PORT never unlocks.** Plan :914.
- *The code.* The map draws a rule only when `connectionType === 'direct'` or `'curved'`
  (`network-segmentation-map-minigame.js:490-491`). The rule's line, `!` marker and label are the only controls
  that open it (`_wireRuleToggle`, `:505-512`, `:530-538`). Sever stays locked until a rule is opened (`:150-156`).
- *The result.* With "legacy exception" there is nothing to click, and the map is a dead end.
- *How the template got it.* The value reads like sis01's `rulesIntro` wording, not like the code's enum (sis01:
  `scenarios/sis01_healthcare/scenario.json.erb:2193`, `:2207`).

**Fix:**
- Use `"connectionType": "curved"`, `"fromSlot": "legacy"`, `"toSlot": "clinical"`. The arc is drawn between the
  tops of any two slots (`:523-528`), and it labels itself "NO SEGMENTATION".
- The E13 owner, or SC5's data agent on its stub, takes one screenshot to prove the arc is clickable. If it is not,
  use `"direct"` with the same slots.
- Job 4 asserts `sc5_port_rules_<s>` after the click (it already plans to).

**SR4-2 (major). SC4's compromised backup can lock Hale open for good, and the plan does not say how the backup
grants.** Plan :713, :796, job 3 at :825.
- *One restore per game.* The console locks to the first source picked: `backup_recovery_source` persists and sets
  `choiceLocked` (`backup-recovery-minigame.js:108-113`).
- *A compromised pick fails.* It writes `backup_reinfected` and shows "RESTORE FAILED" (`:346-349`, `:369-380`).
- *What follows.* After bell 2 has faded Hale's `fund_paid`, a player who picks the network share can never reach
  the clean stick. Unless the route fires on any restore, Hale stays U, so "never the case" (:713) is false.
- *Also unspecified:*
  - the route's trigger and condition;
  - the second tamper's list and its event;
  - the vestry safe's lock and where its code or key comes from;
  - the steps to open the safe, which are not in the path count.

**Fix (no choice left to the writer):**
- *The route.* Copy fixture D's `t_d_backup`: a trigger on `global_variable_changed:backup_restore_initiated` with
  `where: { value: true }` grants all four `fund` cells for **either** source, with no `closedBy`
  (`scenarios/test_social_deduction_d/scenario.json.erb:403-415`).
- *The network share's text.* Its `outcomeHeader`, `outcomeStatus` and `outcomeBullets` say the ledger came back,
  but from a share the Chapter can reach ("Restored. The share is on the chapter's network: someone saw you do it.").
  The engine allows authored outcome text (`:383-395`).
- *The second tamper.* It runs on `global_variable_changed:backup_reinfected` (a compromised pick, or a clean pick
  without isolation after 30 s). Its list holds **meeting cells only**, so it cannot race the restore's own claim:
  - list: `[sc4_choir_meeting, sc4_verger_meeting, sc4_scholar_meeting, sc4_treasurer_meeting]`;
  - text: "Someone on the network saw the restore. A page of the minutes is gone.";
  - `emptyText`: "They saw the restore. There was nothing left to burn.";
  - the shredder recovers it.
- *The safe.* Its code is on the till post-it beside the laptop passwords, so there is no new route and no new
  room. Count it: open the safe and take the stick (2). The path with both recoveries becomes about 24.

**SR4-3 (major). SC4's minutes and ledger each grant four cells that fade one at a time, and the plan gives no wiring
that keeps the unfaded cells.** Plan :710, :712, :735-737.
- *What the lint needs.* DL7(c) needs each `closedBy` **trigger** route's `condition` to carry a closing term for
  that cell (`scripts/validate_social/deduction.rb:1735-1741`). On an **object** route it is a warning (`:1747-1748`).
- *Every cell can fade.* Every `meeting` cell is in some tamper list (Crane: bell 3; Oakes: press, accusation; Hale:
  bells 1 and 3, press; Vale: bell 1, accusation), and so is every `fund` cell.
- *The obvious wiring breaks.* One batch trigger gated `!a && !b && !c && !d` stops working as soon as bell 1 fades
  Hale's cell. Crane's and Oakes's minutes route then depends on play order again, which is the problem SR3-3
  removed.
- *SC5's pattern does not scale.* SC5's two exclusive triggers suit two fadable cells, not four independent ones
  (16 cases).

**Fix:**
- The minutes and the ledger file each set a read global (`sc4_minutes_read`, `sc4_ledger_read`) through
  `triggerOnInteract` `set_global`, which is not a route.
- **Four top-level triggers per source**, one per cell, each on that global with
  `condition: "!globalVars.deduction_faded_<cell>"`, granting that cell alone. Each cell's route is
  `via: "trigger"` with that trigger's id and `closedBy: "deduction_faded_<cell>"`.
- The shredder and the backup keep one batch trigger each, with no `closedBy`.
- The case sheet lists the eight triggers. The bridge asserts that after bell 1 the minutes still give Crane and
  Oakes.

**SR4-4 (major). SC5's BLE sweep, the recovery that makes the clean-up bite, has no hook.** Plan :899, path count :971.
- *What the scanner can do.* `ble-scanner` changes the world only when a device is **paired**: `applyBlePairEffects`
  sets `onPairSetGlobal` and `completesTask` (`ble-scanner-minigame.js:12-33`, called at `:612-626`). A scan that
  only lists beacons writes nothing.
- *What the plan leaves open.* "the devices still beacon; grants all four `device` cells" names no device, no PIN,
  no global and no trigger.
- *A scope trap.* Pairing a suspect's own phone would step outside the signed physical scope.

**Fix:**
- *The device.* One BLE object in the clean room: the client's own "Clean-room asset tracker", which logs every
  device that beacons in the room.
- *Pairing.* Its PIN is printed on its label, so it is in scope and there is no new route.
- *The hook.* It has `onPairSetGlobal: { "sc5_ble_swept": true }`, and one top-level trigger on that global grants
  the four `device` cells with no `closedBy`.
- *The tracker's text.* It lists Cole's and Ferro's phones, and says nothing seen for Brack or Dane.
- *Path count.* The BLE path is about 23 (scanner, open, pair).

**SR4-5 (major). SC6's lure has no link, but the slot, the RoE, the console and lesson (2) all describe a click.**
Plan :1050-1052, :1097 ("Clicked from an unmanaged phone"), :1107 ("pressed 'View the pack'"), :1192-1194.
- *The contradiction.* The template body names the page in plain text: "on the intranet, Brand > Packs". So there is
  no button and nothing to click, and no click to carry a device type. The RoE is to be copied word for word
  (open point 7), so the writer inherits text that contradicts the mechanics.
- *Why it matters.* The showcase teaches exactly this measurement.

**Fix.** Measure the visit the email asks for, and keep the mechanics as they are:
- the slot reads "Opened the pack on an unmanaged phone";
- RoE purpose (2) reads "for each visit to the brand-pack page this week, the device type and whether it is
  enrolled";
- the console reads "4 of 4 opened the pack on the intranet. Device and enrolment per visit: …";
- lesson (2) reads "A visit shows which device, not intent";
- the concern chip and HaX's line stay as they are. "Click" is then gone from the plan, except in "a click is never
  a disciplinary finding". That line can stay: it is the policy's wording.

### Minor

**SR4-6 (minor). E13 has landed, but the plan still says "to land" and makes SC5's data agent wait.** Plan :919-920,
:925-927, :1403, :1412.
- `7f26edcda` adds `consequencesLabel` and `rulesIntro`.
- Each default is the old literal (`network-segmentation-map-minigame.js:179-181`, `:393-397`).

**Fix:** mark both keys as landed and drop the W3 wait.

**SR4-7 (minor). Timed beats: an early bell 3 can fire twice, and bells or the clean-up that ring after the close
add "Evidence destroyed" lines to the debrief.** Plan :738-743, :898.
- *After the close.* The runtime still records a fade after the close (`deduction-runtime.js:978-982`). The debrief
  then lists it (`deduction-strings.js:49`, `:107`).
- *When it happens.* A player who rings bell 3 at 2:00 and goes down still gets bell 2 at 5:00, and its debrief line
  reads as if the player let evidence burn.
- *Double fire.* An early ring plus the timer can run bell 3's tamper twice.

**Fix.** Use fixture D's timer pattern (`timers[]` with `cancelOnGlobal`, `test_social_deduction_d/scenario.json.erb:540-560`):
- the bell-3 timer sets `sc4_last_bell_go`, with `cancelOnGlobal: "sc4_last_bell"`;
- the rope's "Ring it now" sets the same global;
- one trigger on it (`once`) runs the tamper and sets `sc4_last_bell`;
- bells 1 and 2 and SC5's clean-up carry `cancelOnGlobal: "deduction_closed"`.

**SR4-8 (minor). SC2's blazing KO: an open optional objective puts the ending check above the KO screen, and the
bridge plans a Respawn click the credits cover.** Plan :473-476.
- *The ending check.* The ending-check overlay is at z-index 10001 (`css/notifications.css:462-463`), above the
  game-over overlay. Any visible optional task asks "Before the mission ends" of a knocked-out player
  (`systems/ending-check.js`, `objectives-manager.js:791-805`).
- *The Respawn click.* The credits cover Respawn (z-index 200000), so "the loss credits after Respawn" can only be
  checked on the slow path.

**Fix:**
- SC2's `mission.json` sets `"endingCheck": false`, or SC2 has no optional task (the coats are optional sources,
  not tasks; the case sheet says so).
- The bridge asserts the loss credits after the KO with no Respawn click, and does a separate reload to check the
  replay.

**SR4-9 (minor). SC4's press text names the ledger whatever it fades.** Plan :740.
- The list is `[choir_fund, verger_meeting, treasurer_meeting, scholar_fund]`. Once Crane's fund is held, the press
  fades a **meeting** cell, but the toast still says "A page is missing from the ledger".

**Fix:** "Pip told someone you were asking. Something's gone from the records."

**SR4-10 (minor, fun). SC6 reads as a test harness.**
- *The numbers.* 12 of its 24 steps are form fields (concern form 4, review form 6, outbox 2).
- *What is missing.* After the send, the most human beat (four colleagues finding out they clicked a test) happens
  off screen, as one debrief line.

**Fix:**
- *Live results.* The simulation console fills in live, one row a second.
- *A counted step.* The 17:00 "This was a test" note becomes something the player sends (one interaction).
- *The reactions.* Each of the four members gives one reaction bark in their own voice in the design office:
  relieved, sheepish, annoyed, amused. All four react, so P-a and P-e hold, and no bark grants anything.
- *Paying for the step.* Merge the outbox into the review form's submit: `submittedVar` opens the same warned
  confirm. That saves one step, so the path stays at 24.

## Fun, after four revisions

| Showcase | Verdict |
|---|---|
| SC2 | Lively. The calls build the boss room, and the lift now shows on the clean path |
| SC4 | Lively. The bells burn records the player needs, and the two rescues matter. SR4-2 to SR4-3 keep them honest |
| SC5 | Lively as a gadget tour. The clean-up bites only once SR4-4 gives the sweep a hook |
| SC6 | **Checklist**: half of the path is form fields. Fix in SR4-10 |
| SC1, SC3 | Not re-read in depth this round (no rev 3 change). Their R2 counts (17, 13) still fit |

## Build readiness

Could a case-sheet writer start tomorrow with no design decision?

| Showcase | Ready? | Decisions left |
|---|---|---|
| SC2 | Ready once SR4-8 is applied | none of substance |
| SC4 | **No** | the backup route trigger, the compromised outcome text, the second tamper and the safe (SR4-2); the per-cell trigger wiring for the minutes and the ledger (SR4-3); the bell-3 early-ring and post-close timer mechanism (SR4-7) |
| SC5 | **No** | the BLE device, its pairing and its global (SR4-4); the rule's `connectionType` (SR4-1). E13 is no longer a wait (SR4-6) |
| SC6 | **No (wording)** | the click/visit wording in the RoE, the slot and the console (SR4-5), which open point 7 says is copied word for word |

Each fix above names its values, so applying them in rev 4 leaves no decision for the writers. No blocker: every gap
can be settled in the plan without new engine work.

## Round 4 counts

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 5 (SR4-1 to SR4-5) |
| Minor | 5 (SR4-6 to SR4-10) |
| **Total** | **10** |

R3: 9 hold in full (SR3-2, SR3-5, SR3-6, SR3-7, SR3-8, SR3-9, SR3-10, SR3-11, and SR3-1 for capture). SR3-3 and
SR3-4 hold in their logic, with the wiring follow-ups SR4-1 to SR4-4. None regressed.

## Round 4 outcomes

Revision: `SHOWCASE_PLAN.md` rev 4 (2026-12-02). Section refs are rev 4's. All 10 findings are taken with the
reviewer's named values; two small deviations are explained in the table. Every showcase is now marked
**Build: ready** at the top of its section, and §8 has a readiness row.

| Finding | Outcome |
|---|---|
| SR4-1 | Fixed. The template's rule is `"connectionType": "curved"`, `"fromSlot": "legacy"`, `"toSlot": "clinical"` (§6). SC5's data agent screenshots the arc on its stub; `"direct"` with the same slots is the named fallback. Job 4 clicks the arc and asserts `sc5_port_rules_<s>` |
| SR4-2 | Fixed. `t_sc4_backup` copies fixture D's `t_d_backup`: `global_variable_changed:backup_restore_initiated`, `where: { value: true }`, one batch of the four `fund` cells, no `closedBy`, so either source restores Hale's line. The network share has authored `outcomeTone` / `outcomeHeader` / `outcomeStatus` / `outcomeBullets`. The second tamper `t_sc4_reinfected` on `backup_reinfected` uses the named meeting-only list, text and `emptyText`; the shredder recovers it. The stick sits in the vestry safe (`lockType: "pin"`, code on the till post-it), and the clean source `needs` the `stick` key slot (`backup-recovery-minigame.js:176-235`), so the safe is a real step. Fade table gains two rows; path with both recoveries is 24. Job 3 gains variants 3b (stick without isolation, 30 s), 3c (isolated, no tamper) |
| SR4-3 | Fixed, with one deviation: the read globals are set through **`onRead.setVariable`**, not `triggerOnInteract` `set_global`. `triggerOnInteract` returns before the reader opens (`interactions.js:1198-1205`; DL26's reason), so the minutes and the ledger would never show; `onRead` fires for a `text_file` or note in the world or in a container (`interactions.js:2068-2090`, `container-minigame.js:2440-2464`). Eight per-cell triggers (`t_sc4_minutes_<role>`, `t_sc4_ledger_<role>`) and Vale's letter trigger, each with the fade condition and `closedBy`. A failed condition does not use a trigger up (`scenario-triggers.js:110-113`), but the read global never changes again, so the recovery is the only way back. The rule is general in new §0.6. Job 2 asserts the minutes still give Crane and Oakes after bell 1 |
| SR4-4 | Fixed, with one deviation for SO-S3. The scanner can only pair (`ble-scanner-minigame.js:12-33`, `:547-626`), and a BLE object is a lock that opens when paired (`unlock-system.js:1504-1531`; server trusts it, `game.rb:5299-5303`). So the client's **clean-room asset tracker** is a BLE-locked box with PIN 4471 on its label (in scope). Its log is a `notes` item inside, granted by a pickup trigger with `where.itemId` (no `closedBy`), so the clue is what the lock hides and not the pair event, which `onPairSetGlobal` alone would have been. `onPairSetGlobal` sets `sc5_tracker_paired` for the debrief only. Path 23. Coverage row "A BLE lock paired with a PIN, the clue behind it"; the "Physical puzzles" row says "BLE pairing" |
| SR4-5 | Fixed. The slot is "Opened the pack on an unmanaged phone"; RoE purpose (2) is "for each visit to the brand-pack page this week, the device type and whether it is enrolled"; the console reads "4 of 4 opened the pack on the intranet. Device and enrolment per visit only"; lesson (2) is "A visit shows which device, not intent". The global is renamed `sc6_pack_visited`. "Click" survives only in the policy line "a click is never a disciplinary finding" (HaX and the RoE), in SC2's Respawn click and in SC5's map controls |
| SR4-6 | Fixed. E13's three keys are marked landed (`2e5d1b4b4`, `7f26edcda`) in §6, §9 and §10.1; the W3 wait is gone |
| SR4-7 | Fixed. Fixture D's pattern in new §0.6 and SC4's tamper table: bells 1 and 2 and SC5's clean-up are timers with `"cancelOnGlobal": "deduction_closed"` that set a `_go` global, and their triggers also read `!globalVars.deduction_closed`; bell 3's timer has `"cancelOnGlobal": "sc4_last_bell"`, the rope sets the same `sc4_last_bell_go`, and one `once` trigger runs the tamper and sets `sc4_last_bell`. Job 3d (rope, then wait) and SC5 job 3 (early final call) assert it |
| SR4-8 | Fixed. SC2's `mission.json` sets `"endingCheck": false`, and SC2 has no optional task (the coats, sheet and flyer are optional sources). Job 2 asserts the loss credits after the KO with no Respawn click, then reloads to check the replay |
| SR4-9 | Fixed: "Pip told someone you were asking. Something's gone from the records." |
| SR4-10 | Fixed. The console fills in live: four `startOnGlobal: "sc6_pack_visited"` timers at 1 to 4 s set row globals, and `statusRows` (fixture D's shape) go from "No visit yet" to each device row, in surname order. The player posts the "This was a test" note from the design office's noticeboard screen (one click, revealed on `sc6_pack_visited`), and all four staff react with one `eventMappings` bark each (relieved, sheepish, amused, annoyed; none grants). The review form's last completion action sets `sc6_review_done`, whose trigger opens the outbox's warned confirm, so the outbox becomes the optional fallback after "Not yet". Path 24 (25 with the console) |

**SC1 and SC3 re-read (unchanged since rev 2) against the current engine and lints.**
- *SC1, DL25:* the photo tablet is PIN-locked, so a `triggerOnInteract` grant on it would be a DL25 error. The
  photo is now a `notes` item in the tablet's `contents` with a pickup trigger (`where.itemId`), and the desk,
  briefcase and vanity case follow suit; the selfie is an instant-camera print, so no phone sits inside a case.
  DL8 is unchanged (the pickup trigger's container counts, `deduction.rb:2101-2112`).
- *SC3, P-k and DL7(c):* the backfire list holds three parcel cells, so the parcel book gets four per-cell pickup
  triggers (three with a fade condition and `closedBy`), and Lunt's scanner is the one-batch recovery. Job 2
  asserts the unfaded cells still land.
- *Both, DL20b:* every case file writes `"minigameData": { "mode": "deduction" }`.
- *Both, DL34 to DL36:* no stakes-list `condition`, no end-game room, no `onEarn`. Quiet. Timers carry
  `cancelOnGlobal` (SC1's Dace call and car; SC3's van).
- *Found on the way, SC2:* DL35 (the Undercroft opens only from `stakes.onClose`) and DL36 (HaX's ring choices
  read the `onEarn` global `sc2_ring_sighted` under `not deduction_closed`) are stated.

**Also checked.** SC6's noticeboard screen uses a `hint` to show the note, because `triggerOnInteract` returns
before `observations` (`interactions.js:1198-1205`). DL8 tables for SC3, SC4, SC5 and SC6 each carry a rev 4
line: the new objects add no opening fact, so every table and one-place check is unchanged. Coverage gains
rows for per-cell triggers, the any-restore recovery, `keySlots`, timer cancels, `startOnGlobal`, the BLE lock,
NPC barks, a trigger-run `confirm_action`, `endingCheck: false` and the rev 4 lints. §11 points 14 to 20 record
the settlements.

**For round 5 to check:**
- the per-cell triggers in SC3 and SC4 against DL7(c) on a stub;
- that the merged confirm in SC6 opens above the review form and that the four `trust` answers land before the
  close (the bridge waits for them);
- that the curved arc opens the port rule (the stub screenshot).

# Round 5 (final)

Reviewer: a fresh, adversarial, read-only pass on `SHOWCASE_PLAN.md` rev 4 (`7fbdfd947`). Every claim below was
checked in the code on `build/deduction` at that commit. Section refs are rev 4's.

## R4 findings: status

| Finding | Status | Checked against |
|---|---|---|
| SR4-1 (SC5 rule `connectionType`) | **Holds.** `curved` rules are drawn for any two named slots, and the line, its hit path, the `!` marker and the label are all wired to `_toggleRule` (`network-segmentation-map-minigame.js:529-551`, `:655-666`). The toggle writes `rulesReviewedVar` (`:345-347`), and that unlocks CUT PORT (`:150-156`). See answer 3 | code |
| SR4-2 (SC4 backup on any restore) | **Holds.** `backup_restore_initiated` is in `BACKUP_GLOBALS`, so `t_sc4_backup` resolves to the library for the server's claim check (`deduction_routes.rb:23`, `:273-283`) | code |
| SR4-3 (per-cell triggers) | **Holds in logic, and the deviation is right.** An object with `triggerOnInteract` runs its actions and returns (`interactions.js:1202-1204`) before the `text_file` branch (`:2068-2088`) and the notes branch (`:2160-2174`), and both of those fire `onRead.setVariable`. In a container the read hook is at `container-minigame.js:2557-2584` (the plan's `:2440-2464` has drifted). **But** a trigger on `global_variable_changed:sc4_minutes_read` has no room the server can find, so every claim is refused. See SR5-1 | code |
| SR4-4 (BLE asset tracker) | **Holds, and the deviation is right.** A `ble` lock needs a `ble_scanner` in the inventory and opens the scanner pre-targeted on the object (`unlock-system.js:1504-1534`). A PIN pair completes it (`ble-scanner-minigame.js:547-576`, `:578-596`), and the server trusts the method (`game.rb:5299-5304`). `onPairSetGlobal` is only a debrief global, and the clue is the log inside. The trigger's `where.itemId` gives it a room (`deduction_routes.rb:220-229`) and a closed container for DL8 (`deduction.rb:2104-2115`). Three wrong PINs, though, lock the only recovery for the session. See SR5-3 | code |
| SR4-5 (visit, not click) | **Holds.** The slot, RoE purpose (2), the console and lesson (2) all measure the visit. "Click" is left only in the policy line | plan |
| SR4-6 (E13 landed) | **Holds** | plan, `7f26edcda` |
| SR4-7 (timers stop at the close) | **Holds.** `cancelOnGlobal` and `startOnGlobal` exist (`ui/scenario-timer-dispatcher.js`, `ui/scenario-timer.js:51-59`). Every tamper trigger reads `!globalVars.deduction_closed`. Bell 3 has one `_go` global | code |
| SR4-8 (SC2 `endingCheck: false`) | **Holds** (`systems/ending-check.js:22`) | code |
| SR4-9 (press text) | **Holds** | plan |
| SR4-10 (SC6 as a game) | **Holds.** See answer 2. The merged confirm reuses the outbox text, which points at a screen the player is not looking at (SR5-4) | code |

## The planner's three open checks

**1. Do one-trigger-per-clue routes pass DL7(c)? Yes.** For a `trigger` route with `closedBy`, `dl7_gate` reads that
trigger's own `condition` (`route_source`, `deduction.rb:3089-3091`). It needs a closing term matching
`!globalVars.<g>` (`:1730-1741`), and `condition: "!globalVars.deduction_faded_<cell>"` matches. `dl7_fade` needs three
things (`:1708-1722`):
- a `closedBy` route;
- an open route (the shredder, the backup, the scanner, the tracker);
- no route that is both, which holds because each recovery has its own trigger id.

A failed condition does not use the trigger up, because the once-key is written only after `where` and `condition`
pass (`scenario-triggers.js:110-116`). Two lint housekeeping items are not in the plan (SR5-5). DL7(c) passes. The
**server's** room check does not pass for the global-change routes (SR5-1).

**2. Does SC6's close dialog open above the review form, and do the four "No further action" verdicts land first?
Yes to both.**
- *Above the form.* The form stays open after submit (`coverage-decision-form-minigame.js:213-231`). The confirm
  overlay is `.game-confirm-overlay` at z-index 3000 (`css/notifications.css:266-270`), above the minigame shell at
  1500 (`css/minigames-framework.css:19`).
- *Order.* The form writes `submittedVar`, then each completion action in list order. Each write emits synchronously
  (`:271-280`; `npcManager.setGlobalVariable` does not exist, so the fallback emit runs). The four `sc6_nfa_<s>`
  triggers fire before `sc6_review_done`, and each `verdict` action calls `recordVerdict`.
- *The queue.* `recordVerdict` writes its `ded_pv` entry and enqueues the job **before its first `await`**
  (`deduction-runtime.js:381-386`), and the runtime has one ordered queue (`:211-229`). `verdict_close` runs only on
  the confirm click, and its `closeJob` enqueues behind the verdicts. It also re-sends any saved `ded_pv` entry inline
  before it closes (`:541-548`). So the trust verdicts always land first, even on a fast click. The bridge's wait is
  belt and braces, not a need.

**3. Does SC5's curved arc open the port rule? Yes, by the code.** The curved branch looks up `slot[rule.fromSlot]`
and `slot[rule.toSlot]` for any slot names (`:530-533`). It draws the arc, an 18-pixel invisible hit path, the `!`
marker and the label, and wires each to `_wireRuleToggle` (`:539-546`). The `pointerEvents: 'stroke'` on the hit path
makes the arc clickable (`:657-658`). The click runs `_toggleRule`, which writes `rulesReviewedVar` (`:345-347`). The
stub screenshot is now a **look** check only (where the arc and the "NO SEGMENTATION" label sit, given the fixed slot
layout). The `"direct"` fallback should not be needed.

## New findings

### Major

**SR5-1 (major). The server refuses every claim from a trigger on a global that the route tracer cannot see. That
covers SC4's minutes, ledger and letter, and SC5's mixer, forensic tab and network-log triggers. The plan never
tells the writer to declare the route's `room`.** §0.6, SC4 rows :850-852, SC5 rows :1062-1064.
- *The server check.* A `trigger` claim passes only when `room_of` returns a room the player has reached
  (`deduction_case.rb:958-961`).
- *Where the room comes from.* For a `global_variable_changed:<g>` trigger with no `where.itemId` or `objectId`, the
  room comes from `global_writer_room` (`deduction_routes.rb:240-251`, `:273-301`). That reads only
  `completionActions` and `triggerOnInteract` `set_global`, a **top-level** `stateWrites` value, the forensic
  platform's `reviewedVar` / `confirmedVar`, and the backup globals.
- *What it cannot see:*
  - `onRead.setVariable` (SC4: `sc4_minutes_read`, `sc4_ledger_read`, `sc4_letter_read`);
  - a forensic **tab** `onView` (SC5: `sc5_wifi_viewed`, both triggers, **critical path**);
  - the mixer's nested `stateWrites.onMatched` map (SC5: the four `money` triggers, **critical path**);
  - a log-filter record `onOpen` (SC5: `sc5_netlog_<s>`).
- *Proof.* A scratch call of `room_of` on each of these four shapes returns `nil`. The same call on a top-level
  `stateWrites.onTraced` returns the room.
- *The result.* With the routes as written, SC4's minutes and ledger grant nothing, and SC5's money and device cells
  never land. The validator does not catch it: DL30 errors only on `ROUTES::NONE` (`deduction.rb:960-964`), and DL18
  has no room check (`:3123-3135`). The plan's DL8 note at :868-869 ("count by their declared rooms") shows the
  intent, but no route row states the key.

**Fix (no engine work):**
- *A rule for §0.6.* "A `via: "trigger"` route whose trigger listens on `global_variable_changed:<g>` declares
  `"room": "<room id>"` unless `<g>` is written by a `set_global` in `completionActions` or `triggerOnInteract`, a
  top-level `stateWrites` value, the forensic platform's `reviewedVar` or `confirmedVar`, or the backup console.
  `room_of` reads the declared room first (`deduction_routes.rb:199`). Fixture C does this (`t_c_badge`,
  `test_social_deduction_c/scenario.json.erb:696`), and so does SC6's visit trigger."
- *SC4.*
  - The four `t_sc4_minutes_<role>` routes get the vestry's id.
  - The four `t_sc4_ledger_<role>` routes and `t_sc4_letter` get the library's id.
- *SC5.*
  - The four mixer triggers get `"room": "sc5_stores"`.
  - Forensic triggers 1 and 2 and the four network-log triggers get the comms closet's id.
- *A bridge assert.* Each job asserts the cell **lands on the board** (server-held, not just the toast) after each
  of these sources.
- *Optional engine follow-up (not for this packet).* Teach `writes_global?` the four shapes, or add a DL30 error for
  a trigger route whose room resolves to `nil`.

### Minor

**SR5-2 (minor). A note in `contents` fires `item_picked_up` only when it is `takeable: true`, and the plan's rule
does not say so.** §0.6 :216-221, SC1 :322-330, SC3 :695-702, SC5 :1066.
- *The code.* The world handler emits `item_picked_up:<type>` for a notes item only `if (data.takeable)`
  (`interactions.js:2176-2186`). A container note reaches that handler only with `readable: true` and `text`
  (`container-minigame.js:2588`, and the comment at `:2880-2884`).
- *The result.* A note written as "a readable `notes` item" without `takeable: true` reads normally, but its pickup
  trigger never fires.

**Fix.** Add to §0.6: "A clue note in `contents` has `"takeable": true, "readable": true` and `text`, as fixture A's
coats do (`test_social_deduction_a/scenario.json.erb:468-476`)."

**SR5-3 (minor). The asset tracker's `maxPinAttempts: 3` can lock SC5's only post-clean-up route to Cole for the
session.** :1066, job 3 :1191.
- *The code.* PIN attempts are counted per device and kept in `gameState.bleDevices`, which is restored whenever the
  scanner reopens (`ble-scanner-minigame.js:217-233`, `:549-576`, `:640-643`). Three misses disable PIN entry for
  good.
- *Why it matters.* After the clean-up the tracker is Cole's only route (§6 "The clean-up, worked by hand"). It also
  breaks §5's "every fade has a recovery the player can still reach" in spirit.

**Fix.** `maxPinAttempts: 10`. Job 3 asserts that a wrong PIN shows "Incorrect PIN" and the count goes down, and that
the right PIN still pairs.

**SR5-4 (minor). SC6's merged confirm reuses the outbox text, which says "Anyone the screen shows as 'No call yet'".
When it opens, the player is looking at the review form, not the status screen.** :1327, :1333.

**Fix.** Give the form's confirm its own text: "Send the review to HR? Anyone you marked 'Referred' but did not
refer to HaX is recorded as no further action." Keep "Send to HR" / "Not yet". The outbox keeps its text. Two
different texts also keep `gameConfirmOpen(text)` (`apply-actions.js:643`) from treating them as one dialog.

**SR5-5 (minor, lint-caught). Two lint housekeeping items the plan never states.**
- Every `object`, `trigger` or `timer` route needs a `place` (DL18 error, `deduction.rb:3131`).
- Every fadable cell needs `deduction_faded_<cell>` declared `false` in the scenario globals (DL7 error, `:1717`).
  That covers SC3's three parcel cells, SC4's twelve listed cells and SC5's two device cells.

**Fix.** One line in §0.6. The validator catches both, so this is only to save a writer's round trip.

**SR5-6 (minor, wording). Two loose statements in §0.6.**
- The container line refs have drifted (`container-minigame.js:2440-2464` is now `:2557-2584`).
- "It never re-runs because the read global does not change again" is not quite true. `onRead` re-emits
  `global_variable_changed` on every read with no change check (`interactions.js:2074-2088`, `:2162-2174`). It is
  harmless because the fade condition stays false, and a world note is taken on its first read.

**Fix.** "A re-read re-emits the event, but the fade condition still fails, so the recovery route is the only way
back."

## Fun, a last read as a player

| Showcase | The "aha" | Verdict |
|---|---|---|
| SC1 | The photo uses up both "seen elsewhere" clues, and Thorne flips to Poisoner **by count** with his motive still blank | Real, and the best teaching moment of the six |
| SC2 | Vouching for the scariest-looking member lifts a seal, and the lantern says who helped | Real. The boss room reads the player's calls |
| SC3 | The drop handle posts from two places, and the shared front-desk account makes Halloway look as guilty as Pike until the parcel book | Real but quiet. The best beat (the charger box *was* the drop) arrives only in the debrief. Pike's hand-over line could hint at it ("Mind that box, it's precious"). A taste note, not a finding |
| SC4 | Records burn on the bell, Hale stays open however you count, and two rescues bring him back (the share works, but someone sees) | Real, and the most game-like. Busy, but every step pays |
| SC5 | You clone the guard's badge, and the log blames Sam while Sam sits at the desk. If the clean-up wins, the tracker still heard Cole's phone | Real, twice |
| SC6 | Everyone opened the pack, so a visit proves nothing. The note and the four reactions make it human | Real. Ten of its 24 steps are still form fields, which suits its subject |

## Build readiness

| Showcase | Ready? | Left before a writer starts |
|---|---|---|
| SC1 | Ready | SR5-2 (`takeable: true` on four notes) |
| SC2 | Ready | none |
| SC3 | Ready | SR5-2 (two notes), SR5-5 |
| SC4 | **Ready once SR5-1 is written in** | the `room` on nine trigger routes (SR5-1); SR5-5 |
| SC5 | **Ready once SR5-1 is written in** | the `room` on ten trigger routes (SR5-1); SR5-2, SR5-3 |
| SC6 | Ready | SR5-4 (one text) |

None of these is a design decision: each fix names its value. No new engine work is needed.

## Round 5 counts

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 1 (SR5-1) |
| Minor | 5 (SR5-2 to SR5-6) |
| **Total** | **6** |

R4: all ten hold. SR4-3 and SR4-4's deviations are verified as right. SR4-3's wiring needs SR5-1's `room` to work on
the server.

## Everything still open at the close of the loop

| Item | Severity | Where |
|---|---|---|
| SR5-1: declare `room` on global-change trigger routes (SC4 ×9, SC5 ×10), plus the §0.6 rule | **major** | §0.6, §5, §6 |
| SR5-2: `takeable: true` on clue notes in `contents` | minor | §0.6, SC1, SC3, SC5 |
| SR5-3: tracker `maxPinAttempts: 10` | minor | §6 |
| SR5-4: the review form's own confirm text | minor | §7 |
| SR5-5: `place` on routes, `deduction_faded_*` declared `false` | minor (lint-caught) | §0.6 |
| SR5-6: line refs and the re-read wording | minor (wording) | §0.6 |
| SC5 arc screenshot: function proven in code, only the look is unchecked | minor (check) | §6 |
| §11 point 5: Eldritch society names are placeholders until the universe-bible pass | minor (content, user) | §11 |
| §11 point 6: E8 stays skipped | none (recorded) | §11 |
| Optional engine follow-up: `writes_global?` learns `onRead`, tab `onView`, `stateWrites.onMatched` and record `onOpen`, or DL30 errors on a `nil` trigger-route room | minor (engine, later) | `deduction_routes.rb:290-301` |

**Loop closed after round 5.** One major (SR5-1) and five minors are open. All are fixed in the plan's text with
the values named above, and no design decision or engine packet is left before the case sheets start.

# Final fix pass outcomes

Applied to `SHOWCASE_PLAN.md`, now **rev 5: review loop closed, final fix pass applied**. No design decision or engine
work was needed; each fix used the value the round 5 text names.

| Finding | Outcome |
|---|---|
| SR5-1 (major) | New §0.6 rule: every trigger route whose trigger listens on a global declares `room`; the server refuses a route it cannot place (`deduction_routes.rb:273-301`, `deduction_case.rb:958-961`). SC4: nine routes (four minutes -> `sc4_vestry`; four ledger and the letter -> `sc4_library`). SC5: ten routes (four mixer -> `sc5_stores`; two forensic and four network-log -> `sc5_comms`). Room ids are named in each section's room list. Each bridge job asserts the cell lands on the board |
| SR5-2 | §0.6 rule: clue notes in `contents` are `takeable: true`, `readable: true` with `text`. Applied to SC1 (tablet photo and three notes), SC3 (parcel book, Lunt's scanner) and SC5 (`sc5_tracker_log`) |
| SR5-3 | SC5 tracker `maxPinAttempts: 10`; job 3 asserts a wrong PIN shows "Incorrect PIN", the count goes down, and the right PIN still pairs |
| SR5-4 | SC6's review-form confirm has its own text ("Send the review to HR? Anyone you marked 'Referred' but did not refer to HaX is recorded as no further action."); the outbox keeps its text |
| SR5-5 | §0.6 line: `place` on every `object`, `trigger` and `timer` route; `deduction_faded_<cell>` declared `false` (SC3 three, SC4 twelve, SC5 two). Also stated in the SC4 and SC5 data rows |
| SR5-6 | Container line refs now `container-minigame.js:2557-2584`; the re-read wording now says a re-read re-emits the event but the fade condition still fails |

Still open (unchanged, not plan edits): SC5 arc screenshot look check; §11 points 5 and 6; the optional engine
follow-up to teach `writes_global?` the four shapes or add a DL30 error for a `nil` trigger-route room.
