# BLIND_FIXES review, round 1 (fresh)

Reviewer: Opus, read-only. Plan: `showcase/BLIND_FIXES.md` at 407058bb5. Every engine and data claim was checked
against the tree at 407058bb5 (line numbers below are from that head). The game is the deduction showcases: they
must show their feature so a newcomer feels it; fun and clear, not hard.

**Verdict: revise.** The diagnosis is good and most fixes match their findings. But one SC6 fix would leave
players unable to close the case, the SC3 timed unlock cannot work as written, and the SC3 favour's cost is still
told rather than felt. Two engine items clash with the validator or with T10, and DL44 as specified would warn on
scenarios that no packet owns.

## Severity table

| Sev | Count | IDs |
|---|---|---|
| Blocker | 1 | B1 |
| Major | 6 | M1 to M6 |
| Minor | 15 | m1 to m15 |

---

## Blocker

**B1. SC6 3.1(c): `revealOnGlobal: "sc6_review_form"` never fires, so there is no way to close.**
`sc6_review_form` is the form's `submittedVar` (`showcase_deduction_channels/scenario.json.erb:774`). It holds the
answers object (default `{}` at `:138`; `coverage-decision-form-minigame.js:23`), never `true`. A
`revealOnGlobal` object shows only on `=== true` (`core/rooms.js:3080`, `:3094`, `:3170`). So the outbox and the
status screen would stay hidden for good. After "Not yet" on the review confirm, the confirm does not come back:
`t_sc6_review_done` (`:281-297`) fires only on a *change* of `sc6_review_done`, which is already true. The
outbox was the only other route to `verdict_close` (`:1003-1016`). **Fix:** key both reveals on `sc6_review_done`
(the boolean the form sets at `:867`). Add a bridge step to job 1's "Not yet" variant: decline, then close from the
outbox.

## Majors

**M1. SC3 2.1(1): a timer's `unlock_door` cannot open the IT cupboard.**
Timer actions run through `applyActions` with source `timer:<id>` (`ui/scenario-timer-dispatcher.js:255-257`).
`unlock_door` frees the door sprites only for `flag_reward` and `deduction_server` sources. Any other source is
client-only, "and the server would refuse the room" (`systems/apply-actions.js:349-371`). The server's room GET
refuses any room that is not in its `unlockedRooms` (`games_controller.rb:600-616`). So the RFID door would still
ask for a card, and the room would 403. The pattern Pike's reward uses works only because the server runs it
(`deduction_case.rb:579-580`). Two working routes:
- (a) **Recommended.** The timer runs a `give_item` of a temporary IT pass (`keycard` with `opens_lock:
  "sc3_it_card"`). Timer `give_item` is a declared grant that the server accepts (`lib/break_escape/declared_grants.rb:12-14`,
  `games_controller.rb:3967-3982`). The RFID check then stays on the server. The HaX line comes from a bark on a
  global the same timer sets.
- (b) The timer sets a global. HaX's ink then has `#unlock_door:sc3_it_cupboard` behind it, and HaX gets
  `unlockable: ["sc3_it_cupboard"]` (`game.rb:5726-5751`; DL14 at `deduction.rb:1236-1243`). The line **must stay
  conditioned**. A free line from HaX (a room NPC on `sc3_floor`, `:405`) would let DL8's `npc_unlocks?`
  (`deduction.rb:2096-2105`) count the cupboard as an opening room.

Under either route the 120 s wait is enforced only by the client (a declared grant can be claimed at any time,
`games_controller.rb:3971`). That is acceptable under the cheat policy, but the case sheet should say so.

**M2. SC3: the guilty favour is tempting, but its cost is still told, not felt.**
I traced the paths after the lockpick is removed:
- **Careful path:** about 14 interactions, plus a 120 s wait.
- **Halloway's favour:** about 14, no wait, no cost, and her whole card on hand-over (`deduction_case.rb:477`,
  `:494`).
- **Pike's favour:** about 14 and no wait. It hands over Pike's whole card, guilty on all three, so the call is
  settled. Then two pages are torn. Getting them back costs one different click: the scanner sits in the corner
  pedestal, opened by the same master key, on the same floor as the drawer (`:556-590`). The scanner trigger
  grants all four parcel cells (`:273-290`).

So taking either favour beats waiting: a 50 % chance of no cost at all, and a 50 % chance of a cost that is two
toasts and a vanishing NPC. The ending does not change: `onRightGuilty` is empty (`:1238-1241`). Worse, the
`noBlameAllRight` override (`:1319`) says "The drop is shut down" even when the credits say the parcel left
(`:111-113`). The debrief contradicts the one consequence that exists. Fixes, in order of cost:
1. **The drop-away changes the ending (data).** Make `noBlameAllRight` true in both cases ("Every call matched the
   evidence."). Then let a conditional debrief note or `onClose` entry on `sc3_drop_away` take the clean win away:
   "You named the Collector, but the parcel was already gone." With disclosure hidden, the player learns this at
   the end. That is right for `hidden`, and `declinedLine` mirrors it for careful players.
2. **Optional, owner's call: a real time cost.** Let the losing gamble cost the careful player's wait. For example,
   Pike pockets the master key off the hook (the favour fires before the player can reach the cupboard), so the
   drawer and the pedestal need HaX's 2-minute route. With M1(a), that route can give a spare master key instead of
   a pass. Then the right favour saves two minutes and the wrong one loses them plus the drop: tempting *and*
   risky. Check `remove_world_item` on a deduction effect list before building on it.

Also, the closing line (`:1338`) says "the reward told you nothing about who asked". But the backfire's toasts and
Pike's exit say exactly who asked. Reword it so it covers the reward only, or name the backfire as the tell.

**M3. 2.2 and E2-b conflict with DL9 and break fixtures A and C.**
DL9 makes it an **error** for `strings.stakesHidden` not to begin with "The stakes are not known."
(`scripts/validate_social/deduction.rb:2731-2735`, `:2778-2785`). That is why SC3's override opens with the default.
The plan's SC3 text ("Stakes: HaX is keeping them quiet...") fails the validator. Changing the engine default
(E2-b) without changing `STAKES_TEXT` (in BF-L's file) breaks the rule. Changing both turns fixture A's
(`test_social_deduction_a:1001`) and fixture C's (`test_social_deduction_c:769`) overrides into errors, and
breaks `test/js/social-deduction-board-model.test.mjs:184`. **Fix:** drop E2-b. Have SC3 keep the prefix and
improve what follows ("The stakes are not known. HaX is keeping them quiet until the end; one thing he did say: a
favour for the Collector costs you evidence."). Alternatively, make one coordinated change (engine default,
`STAKES_TEXT`, fixtures A and C, the model test) with one owner, signed off against the implementation plan's
§6.3 rule.

**M4. E2-d `deduction.countOnly` leaks data before close, and in SC1 it points at the guilty suspect.**
To mark an *unearned* cell "Work it out: no record shows this", the client must know that cell's flag before
close. T10 says the bootstrap carries no unearned cell (SC1 case sheet §13.1 job 1 step 1). The client case
carries only earned cells (`deduction_case.rb:117-135`). In SC1 the only count-only cell is Thorne's `in_corridor`
(`:816-831`), and Thorne is the poisoner (`:1126-1130`). The marker would say "the guilty one's whereabouts are
unrecorded" before the player has counted. **Fix:** derive the marker instead of declaring it. The model already
knows when a cell is decided by count (`deduction-model.js:437`, `how === 'pigeonhole'`). Show "Worked out by
count" on such cells, and make the progress line "10 of 12 found, 2 worked out by count". That needs no new
field, has no leak, and rewards the count, which is the headline. Dace's nudge line (1.2 data) does the
signalling. `pigeonholeUnfound` already says "the <label> would have shown it directly"
(`deduction-strings.js:195`), so adding the `place` is a small change.

**M5. DL44 as specified fires on scenarios no BF packet owns, and its DL37 premise is wrong.**
Ink choices conditioned on `deduction_verdict_<s> == ""`, where another channel also writes that suspect's
verdict, appear in:
- the eh_lodge handler's report list (`ded_l_handler.ink:196-200`; each suspect's own ink has a `#verdict`). Another
  session has uncommitted edits in eh_lodge's ink;
- SC2's curator vouch list and SC2's HaX (`sc2_curator.ink:65-68`, `sc2_hax.ink:106-157`);
- fixture B (`ded_b_security_manager.ink:42-43`);
- fixture A (`ded_a_venn.ink:26-29`, `ded_a_handler.ink:157`).

Several of these are single-suspect confirm guards (`sc2_hax.ink:114`, `:124`; `sc2_curator.ink:127-163`), not
shrinking rosters. DL37 checks JSON conditions only: "Ink reads its VAR default and is not checked here"
(`deduction.rb:3455-3457`), so nothing in DL37 double-reports. **Fix:** narrow DL44 to the SC6 shape. Fire only
on a choice menu holding verdict-leading choices for **two or more distinct suspects**, each hidden by that
suspect's verdict, **and** where another channel writes the *opposite* kind (a trust or clear verdict against a
report or accuse list). Exclude single-suspect menus. Before BF-L starts, list the expected hits on fixtures A to D,
SC1 to SC6 and eh_lodge, and decide each one.

**M6. The packets that change engine code and server output have no implementation review.**
E2-e changes what the server serves (`deduction_reveal`, `deduction_case.rb:143-162`), and E1 changes interaction
dispatch. AGENTS.md's mission loop puts a fresh Opus implementation review after building and before playtests.
Server-served deltas go to Opus ("Cheaper later rounds"). The plan goes straight from the packets to the blind
replay. **Fix:** add a row: one Opus review of BF-E1, BF-E2 and BF-L together (opus55), then the showcase
packets. E2-d needs a design decision (M4), so it is Opus work or dropped, not Sonnet's.

## Minors

**m1. DL42's spec misses cases and misnames one.** A non-takeable object with `triggerOnInteract` never shows its
readable text: the trigger branch returns first (`interactions.js:1110`, `:1203-1205`), and the readable branch
comes later (`:2141`). So "no readable `text`" must not exempt it. DL42 must also cover a grant with **no** hint:
such objects show only the "Noted" toast, and their `observations` are lost. My probe of the current data finds
these objects:
- fixture A: 2 (`a_camera`, `a_reading_desk`);
- fixture D: 7 (`d_newspaper` and the tickets, bag and umbrella);
- SC2: 2 (`sc2_cctv`, `sc2_flyer`);
- SC1: 1 (`sc1_keypad_log`);
- SC3: 1 (`sc3_floor_plan`);
- SC6: 2 (`sc6_gateway`, `sc6_contract_board`).

The plan's SC6 list names the noticeboard, which grants nothing (it sets `sc6_test_note_sent`, `:567-592`), and
misses `sc6_contract_board`. Give both of SC6's DL42 hits `display: "panel"` (the noticeboard too, for re-reading),
and record the fixture A, D and SC2 hits with an owner or a reason.

**m2. DL43 fires on fixture D.** It has `requireGlobal: "d_last_stop"` (`test_social_deduction_d:2404`) and no
`notesHow`. It is a true positive with no owner. Name it in BF-L's proof.

**m3. E1-a "already in your case file": where does the string live?** If it goes in `deduction-strings.js` (BF-E2's
file), the two parallel packets collide. Give it to one packet.

**m4. E1-a ordering.** The `hint` case sees only its own action (`apply-actions.js:372-384`). The "all held" test
needs a pre-scan of the list **before** that list's grants run. Otherwise the first click already says "already in
your case file". Specify it, and test the first click and the second.

**m5. SC1 1.3(b) text.**
- "Last code used: Hollowmere police, just now" is static on the outside panel (`:631`), so it is wrong before the
  player types anything. It needs an `observationVariants` entry on `sc1_study_seen`.
- The log would name the code for 21:14 but not for 21:01 (`:665`). That invites "whose code was used at 21:01?",
  which sits close to the answer. The designer should settle whether the 21:01 entry names a code. Either way, the
  lesson line should hold for both entries.

**m6. SC1 1.3(a): the kind word works because it is required, not because it was a choice.** It is always offered
and has no cost (`sc1_housekeeper.ink:39`, `:91-101`). That is fine for SC1 and never blocks progress. But the
desk's and the cases' locked text should point to Ashdown, since only `ask_gain` hints at the key (`:66-69`).

**m7. SC3 2.5: the pointers are lopsided.** Halloway (clear) points at the record that clears her; Pike (guilty)
points away, at the admin console. A sharp player can read that as a tell (the P-g family). Point both askers at
the same kind of record.

**m8. SC3 `start_tip`.** "The records you need are behind the IT cupboard door" is wrong: the records are in the
reception drawer (`:500-532`), and the *key* is behind the door. Say "The key to those records...".

**m9. `declinedLine` "asked too".** "Offered" here means the `unlockFact` is earned (`deduction_case.rb:505-510`),
and the floor plan grants it. So a player who never spoke to Pike would read "Dario Pike asked too". Gate the line
on Pike's ask global, or on having met Pike.

**m10. Pike's exit.** Copy Lunt's release, which plays a farewell line and ends the conversation before the
`setVisible` mapping fires (`sc3_courier.ink:47-48`, `scenario.json.erb:390-401`), so Pike does not vanish mid-line.

**m11. SC6's critical path is 26, not 25.** "Refer Callum Reyes" leads to a confirm ("Yes, refer Callum",
`sc6_handler.ink:82-84`) that the case sheet's §13.0 steps 16-18 do not count. The plan restates 25. That is
within any cap I know of, but it should be counted correctly. SC1 is 17, or 18 if the make and the confirm count
as two; the lockpick removal adds nothing. Both are well under 25.

**m12. The blind replay belongs on Sonnet.** AGENTS.md:100 puts blind, persona and dialogue playtests on Sonnet;
Haiku is for scripted runs. A blind run is judgement work.

**m13. The SC3 wait.** If HaX's ask comes after the PC steps, 120 s is idle time. Offer it from `start_tip`, so the
PC reading overlaps the wait, or use about 90 s. Note in the case sheet that the van timer (`:293-305`, 180 s) lands
near the cupboard opening; that is good tension, but the sheet should record it. There is no timer fast-forward in
the test bridge, so the careful job waits in real time.

**m14. Line drift and a simpler E2-a.** DL41 is at `deduction.rb:3515` and DL40 at `:3538-3560`, not `:3552` and
`:3575-3596`. `boardIntro` is shown only outside notes mode (`deduction-model.js:274`, `:288`), that is when the
call can be made or the case is closed. So its "nothing counts" wording is wrong everywhere it appears, and
rewriting `boardIntro` itself is simpler than adding `boardIntroSubmit`. Either works.

**m15. Shared tree.** `app/models/break_escape/deduction_case.rb` has another session's uncommitted edit. BF-E2 must
use the brief's index-only patch for it.

---

## The six questions

**1. Does each fix solve its finding? Is it fun?**
- **SC1:** yes. The count signal (1.2), the call's wording (1.5) and the phone lines (1.6) target the real
  confusion. The kind word now gates the desk, but it is a free click (m6). Use the derived marker (M4).
- **SC6:** yes. One forced order fixes both the overlap and the leak (3.1 and 3.2), once B1 is fixed. Keeping all
  four names is a sound belt-and-braces change.
- **SC3:** the redesign does create a choice, and HaX names the price up front. But with M2 open, the favour is
  tempting and **not** risky: the losing gamble costs about one click and nothing at the end. Fix M2(1) at least.

**2. Feasibility.**
- Timers: `startOnGlobal` and `cancelOnGlobal` exist (`scenario-timer-dispatcher.js:92-140`), but `unlock_door`
  from a timer does not work (M1).
- Tearing pages: confirmed. The favour earns all of Pike's cells first (`deduction_case.rb:494`). Then each tamper
  fades the first cell that is neither held nor faded (`deduction-runtime.js:1072-1093`). The list order puts
  Halloway's and Osei's pages first, as the case sheet expects.
- The review-form lock: the `coverage_decision_form` branch (`interactions.js:1785-1792`) returns before the
  generic gate (`:1907-1918`), so E1-d is needed and is a copy of that gate.
- The readable panel: `gameDisplayParts` and `gameDisplay` exist (`interactions.js:841-850`). E1-a is feasible,
  with m4.
- `statusOnly`: the layout is hard-coded (`command-board-minigame.js:275-303`); feasible.
- Pike's `setVisible` mapping: server-written globals reach the client listeners (`state-sync.js:372-394`), so it
  works.

**3. Opt-in.** Holds. No scenario sets `display`, `statusOnly`, `ambientConsumables`, or a `requiresGlobal` on a
coverage form today, so E1 is inert elsewhere. E2 is on the deduction path only, apart from M3's ripple into the
fixtures.

**4. Lints.** DL42 is sound once m1's scope is applied. DL43 is sound, with one true positive (m2). DL44 needs
narrowing (M5). Each needs a passing and a failing unit case, as the plan says.

**5. Solvability.** SC3's DL8 is unchanged. `lock_open?` matches only `id`, `key_id` and `card_id`
(`deduction.rb:2072-2082`), so the lockpick never counted, and timers are outside `opening_items`
(`:2045-2053`). The opening table (Lunt clear, Osei clear by count, Halloway and Pike open) and the one-place
table stand, provided the M1(b) line stays conditioned. SC1 is at 17, under the 25-step cap. Its key route can't
be missed (the kind word is unconditioned, `sc1_housekeeper.ink:39`).

**6. Order and models.** Running the three engine and lint packets in parallel is right, after these changes:
- give E2-b's `STAKES_TEXT` to one owner, or drop E2-b (M3);
- give the E1-a string to one packet (m3);
- E2-d is Opus or dropped (M4);
- add an Opus review of the engine and lint packets before the showcase packets (M6);
- run the blind replay on Sonnet (m12).

The showcase packets on Sonnet are right.

---

# Round 2 (delta)

Reviewer: Opus, read-only. Plan: `showcase/BLIND_FIXES.md` rev 2 at 612b7d9d5. Claims checked against the tree at
d2abaa75a (line numbers below are from that head). Game: the deduction showcases, which must show their feature so
a newcomer feels it; fun and clear, not hard.

**Verdict: revise (small).** Every round 1 blocker and major is closed, and the two author's calls hold. Rev 2's SC3
redesign adds two new majors: Pike's exit and Lunt's key line put Pike's guilt into client files and break P-e's
identical shape, and the pedestal is a dead lead on the careful path. Both have cheap data fixes.

## Severity table

| Sev | Count | IDs |
|---|---|---|
| Blocker | 0 | |
| Major | 2 | R2-M1, R2-M2 |
| Minor | 6 | R2-m1 to R2-m6 |

Round 1 outcomes: B1, M1 to M6 and m1 to m15 all **fixed** in rev 2 (checks below). None withdrawn.

## 1. Round 1 fixes, checked against the code

- **B1, SC6 reveal: fixed.** `sc6_review_done` is the boolean the form sets (`channels/scenario.json.erb:866-867`);
  `revealOnGlobal` reveals on `data.value === true` (`core/rooms.js:3093`) and on reload via `isGlobalTrue`
  (`:3081-3083`, `:3170`). The confirm trigger fires only on the change (`:281-297`), so the outbox after "Not yet"
  is the right fallback. **Count of 25: correct** by the every-confirm rule. The sheet's 16 to 18
  (`SC6_CASE_SHEET.md:588-590`) missed "Yes, refer Callum" (`sc6_handler.ink:84`). HaX's `concern_reply` auto-opens
  as a phone chat (`scenario.json.erb:435-440`), so it costs no click, and cutting "Go through the names."
  (`sc6_handler.ink:70`) brings it back to 25. The only other confirms (`:289`, `:1009`) are step 25 and the optional
  outbox.
- **M1, the IT pass: server-backed, and the server accepts the room.** A timer's `actions[j]` give_item is an
  executed grant (`declared_grants.rb:99-101`). The claim takes the declared-grant branch with no room check
  (`games_controller.rb:4014-4029`). The RFID check reads a held keycard's `opens_lock` through `lock_ref`
  (`game.rb:4520-4541`), the same shape as Halloway's guest card (`favours/scenario.json.erb:331-338`). Timer
  give_items retry until the server answers (`scenario-timer-dispatcher.js:285-326`), and `startOnGlobal` resumes
  after a reload (`:92-120`). The client-only 90 s wait is recorded as accepted. See R2-m4 for two small
  data notes.
- **M2, Pike's cost: fixed, with R2-M1 and R2-M2 below.** The pedestal gets its own lock and Lunt's key comes on a
  line conditioned on `sc3_drop_away`. The scanner's claim earns faded cells (`deduction_case.rb:262`,
  `fade_check: false`), so the recovery works, and P-k holds.
  - It stays outside DL8's opening set twice over. The line is conditioned, and `lock_open?` matches only `id`,
    `key_id` and `card_id` (`deduction.rb:2083-2088`), never `opens_lock`. So `sc3_pedestal_key` cannot meet
    `requires: sc3_pedestal_lock` even on a free line.
  - The ending now changes: two notes, a conditioned credit and a `noBlameAllRight` that no longer says "shut
    down". The closing line no longer contradicts the backfire's tell.
- **M3, `stakesHidden`: fixed.** It keeps DL9's prefix, checked with `start_with?` (`deduction.rb:2730-2734`,
  `:2778-2785`). The engine default and fixtures A and C are untouched.
- **M4, SC1 names no one: fixed.** There is no `countOnly` and no board marker. Dace's count line names no guest, room
  or time. E2-d reads routes only from the post-close reveal (`deduction_case.rb:144-162`; `facts` with `all: true`,
  `:269-279`). Thorne's `in_corridor` has an `npc` route only (`board/scenario.json.erb:817-831`), so it gets
  `pigeonholeNoRecord` as the plan says.
- **M5, DL44: fixed.** I counted the JSON `verdict` actions: SC6 has 4 (`trust`, `:229-279`), SC4 4, fixture C 3,
  and eh_lodge, SC1, SC2, SC3, SC5 and fixtures A, B and D have 0. This matches the plan's per-scenario list. SC6
  goes quiet once 3.2 drops the verdict conditions (rule 2).
- **M6, m1 to m15:** in the plan as described (the table at `BLIND_FIXES.md:26-49`). m14's line refs are right at
  this head (DL41 at `deduction.rb:3552`).

## 2. The author's two calls

**`declinedLine` as a conditional `debrief.notes` entry: accept. Keep E2 client-only; no engine field.**
- Notes never reach the client before close. The bootstrap's debrief keeps only `heading`, `finishGoesOnLine` and
  `finishEndsLine` (`deduction_case.rb:29`, `:200-201`).
- The reveal filters notes by condition on the server (`:153-155`), and the client filters again
  (`deduction-model.js:554-556`).
- Both inputs are real server globals: `sc3_developer_asked` comes from `#set_global`
  (`sc3_developer.ink:40`, declared at `scenario.json.erb:194`), and `deduction_favour_sc3_developer` is written on
  a favour (`deduction_case.rb:497`).
- The `ActionCondition` grammar takes `&&`, `!` and `===` (`action_condition.rb:11-23`).
- The engine field would add a server change, a Rails test and an index-only patch on a shared file, for nothing
  the data cannot already say.

**Lunt's pedestal key: fair, findable and outside DL8, with a felt cost that is not punishing. Two fixes below.**
- **Fair and findable.** Lunt's pointer, the pedestal's locked text and HaX's bark all name the scanner and its
  keeper.
- **Outside DL8:** see M2 above.
- **The cost is felt.** The backfire costs about five interactions and a walk back to someone, and only if you
  kept Lunt around.
- **Not punishing.** Even with Lunt gone, Halloway's favour re-earns her torn cell (R2-m1).
- **Fun:** two problems. The key's line names Pike in client data (R2-M1), and for the careful player the pedestal
  is a lock with no way in (R2-M2).

## 3. SC3 overall

- **Risky: yes.** The price is told up front, felt when it lands, and changes the ending.
- **Waiting: fair.** The pass is asked from the first tip and lands while the player reads.
- **Tempting: only moderately.**
  - Both favours need a trip to the lockers for the item (`sc3_spare_keycard`, `sc3_charger_box`, both
    `"room": "sc3_lockers"`, `scenario.json.erb:1259`, `:1272`). With the wait overlapping the reading,
    the favour saves little or no time.
  - Its real pull is the asker's whole card at once (`deduction_case.rb:477`, `:496`), and rev 2's confirm says so
    ("you'll see everything about <Name>").
  - That is probably enough for newcomers (the R1 blind tester took a costless favour anyway), and the declined path
    still teaches through the dodged-bullet note.
  - The plan's path table should be honest about this (R2-m3), and the blind replay should record whether the
    tester takes a favour.

## Majors

**R2-M1. Rev 2 puts Pike's guilt into client files and breaks P-e's identical shape.**

The server hides `onBackfire` from the client because it would say who is guilty (`deduction_case.rb:484-486`,
`PUBLIC_FAVOUR_KEYS` at `:28`). The SC3 sheet requires the two askers' stories to have an identical shape
(`SC3_CASE_SHEET.md:487`, P-e at `:663`). Rev 2 adds four tells that only Pike has, all shipped to the browser:
1. Pike's `favour_done` (`sc3_developer.ink:63-64`) gains `VAR sc3_drop_away` and a branch that runs on it.
   Halloway's (`sc3_manager.ink:66-71`) does not.
2. A `sc3_pike_left` global, with `setVisible` mappings on Pike only.
3. Lunt's choice text, "Pike just walked out with a parcel", is in `sc3_courier.json`.
4. Lunt's reply, "He did what?", genders the asker.

Anyone who reads the story JSON or the scenario's eventMappings sees that only Pike's favour can set the drop
loose. **Fix (data, symmetric):**
- Both askers' `favour_done` knots declare `VAR sc3_drop_away` and carry the same
  `{ sc3_drop_away: ... #set_global:sc3_<role>_left:true #exit_conversation }` branch.
- Both NPCs get the two `setVisible` mappings on their own `sc3_<role>_left`, and both globals are declared.
- Lunt's choice becomes "[The member I helped just walked out with a parcel. Can I see your scanner?]", and his
  reply "They did what? I signed that in. ..."

The bridge's parity probe should then assert the identical VAR lists and the mapping shapes, as SC6's job 1 step 2
does (`SC6_CASE_SHEET.md:602`).

**R2-M2. On the careful path, the pedestal is a dead lead: the 2.4 finding comes back.**

Rev 2 has the pedestal's locked text say "His key, not the master", and Lunt's `ask_shelf` pointer say "It's docked
in my pedestal; I keep the key" (2.5). But the only key line is conditioned on `sc3_drop_away`. A player who never
backs Pike, the default and recommended route, is told where a key is and has no way to ask for it, so they will try
every Lunt topic. **Fix (ink):**
- Add one choice before the drop that refuses and gives the reason:
  `{not sc3_drop_away and not deduction_closed} [Can I see your scanner?]` leads to "Company kit. It stays docked
  unless something goes missing on my watch." This closes the lead, and it foreshadows the unlock.
- The after-drop choice replaces it.
- Both are conditioned, so DL8 is unchanged.
- The careful bridge asserts the refusal.

## Minors

**R2-m1. The "lost" path is softer than the plan says.** A favour earns every cell of the asker with
`fade_check: false` (`deduction_case.rb:496`, `:73-82`), so it re-earns a torn page. With Lunt gone, the player can
still settle Halloway by taking her favour. That is a second gamble under hidden stakes (no `guiltyCount`;
`signed_drop` and `drop_handle` are both count 2, `scenario.json.erb:1164-1181`). This is good design: the cost
is real, but there is a way out. Say so in 2.1 step 3 instead of "lost that record for good ... or guess", and have
`showcase-favours-lost` assert Halloway's favour still clears her.

**R2-m2. The drop-away note's condition and duplicates.**
- The note "You named Dario Pike, but the drop parcel had already left" has the condition `sc3_drop_away` alone.
  Add `&& globalVars.deduction_outcome_sc3_developer === 'right_guilty'`, because outcomes are
  `right_guilty` and so on (`deduction_eval.rb:464`).
- The same fact is then told four times: Pike's `debriefLine` (`scenario.json.erb:1312`, shown as a backfired
  favour at `deduction-model.js:602-610`), this note, the credits line, and the new `twistNote`. Keep the
  `debriefLine` and the credits, and make the note only the outcome-specific half ("You named him, but too late").

**R2-m3. The path table in 2.1 leaves out the locker trip for both favours.** Correct the "Time" column, and state
that the pull is the settled card, not the saved time (§3 above). If the blind replay shows nobody takes a favour,
lengthen the pass to about 120 s; the van timer is at 180 s (`:293-305`).

**R2-m4. IT pass data details.**
- Declare `sc3_hax_cupboard_asked` and the new `_left` globals in `globalVariables`.
- Write the timer action in the declared-grant shape, `{ "type": "give_item", "item": { ... } }`
  (`declared_grants.rb:48-56`).
- Condition HaX's "sent you a pass" bark so it says something else when the cupboard is already open. A favour can
  open it before the 90 s are up, and the pass still arrives then, which is harmless but reads oddly.

**R2-m5. Optional: a matching note for Halloway.** Add "Wren Halloway asked a favour too. It would have cost
nothing: she was clear." on `sc3_manager_asked && !deduction_favour_sc3_manager`. Together with Pike's note this
completes the closing line's lesson that the reward is the same whoever asks. It also keeps the debrief notes
symmetric.

**R2-m6. 3.1(f) wording.** "HaX's `concern_reply` opens the name list directly" needs one sentence on where
"[Not yet. I'll come back to it.]" lives. It goes either in `referrals` (then the hub entry shows it too, which is
fine) or in a copy of the list in `concern_reply`. A diverted knot cannot add a choice only for one entry without a
flag. Pick one so the bridge and the count agree.

## Anything new

- Removing SC3's lockpick also touches HaX's `start_tip` (`sc3_hax.ink:33-37`) and every bridge that uses it. BF-SC3
  should grep its bridges and case sheet for `lockpick`.
- Next round: R2-M1 and R2-M2 are data and ink fixes that need no new engine decision, but R2-M1 touches what the
  client is served. Under "Cheaper later rounds", a round 3 delta goes to Opus.
