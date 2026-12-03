# BLIND_FIXES_R3 review, round 1 (fresh)

Reviewer: Opus, read-only. Plan: `showcase/BLIND_FIXES_R3.md` rev 1 at `362035c07`. Every engine and data claim
was checked against the tree at `362035c07` (line numbers below are from that head). Logs read:
`/data/tmp/scratch/ded-bl2/sc1.jsonl`, `sc1b.jsonl`, `sc3.jsonl`, `sc6.jsonl`. The yardstick is the plan's own: the
player feels smart, tempted and in control, nothing feels like a test rig, and there are no red herrings.

**Verdict: revise.** The diagnosis is sharp, and the shape of the SC3 redesign (the pass starts at the door, a
check-then-help lane, the cost felt in play) is the right one. But Osei's new alibi, as specified, points straight
at Osei, which is the one thing the plan rules out. The door hook uses an event that fires when the door opens, the
check lane is hard to find and lets a player close the case by elimination before the parcel book, and the plan's
own Osei-first backfire assertion is wrong against the tamper code. R3-E misses the two places that would stop
`countsView` and `nudge: "summary"` reaching the board. SC6's blocked chips need engine support the plan treats as
data, and one of them is a trick question.

## Severity table

| # | Sev | Area | One line |
|---|---|---|---|
| B1 | Blocker | SC3 1.2 step 3 | Osei's alibi for Wren puts Osei in the front-desk chair on Monday, the day the drop handle posted from that PC: a red herring at Osei |
| M1 | Major | SC3 1.2 step 1 | `door_unlock_attempt` fires for a card-holder too, so HaX says "give it two minutes" while the door opens |
| M2 | Major | SC3 1.2 | A player who did a favour in small talk never meets the three lanes; after Pike's favour the pass and van clocks never start |
| M3 | Major | SC3 1.2 step 3 | The check lane is a hidden key: nothing sends the player back to Osei, and her choice appears only on a second visit |
| M4 | Major | SC3 1.2 / Q1 | Once Wren is cleared, Pike is the only open member, so a player can call the case at the door and skip the cupboard, the book and the near-miss |
| M5 | Major | SC3 1.2 step 3 | Osei-first backfire: the tamper fades Osei's cell, then Pike's own. The book has no variant for that pair, so it shows Pike's line but grants nothing |
| M6 | Major | R3-E | `countsView` is not in `PUBLIC_KEYS`, and the schema rejects `countsView`, `nudge: "summary"` and the two new strings |
| M7 | Major | SC6 R3-6.2 | Per-chip feedback does not exist, `requireNoConclusion` is not set, and "Joss and Callum clicked" is a fact filed under conclusions (a trick) |
| M8 | Major | SC6 R3-6.2 | Chips have no earned-fact gate, and `required` plus `feedbackRequired` names the answer, so the checklist gets worse |
| M9 | Major | §4 order | R3-M, R3-D and R3-SC3 edit the same SC3 files at once; the table and the text disagree on R3-SC3's dependency |
| m1 | Minor | SC1 R3-1.2 | The nameless line still names someone when only one card holds a clue, and it keeps counting suspects already marked |
| m2 | Minor | SC3 1.2 step 2 | The door bark sets `*_asked` without the code ("code again?" for a code never given); the two barks are not the same shape |
| m3 | Minor | SC3 1.2 step 3 | `sc3_manager_parcel` text says "The parcel book shows..." when Osei gave it |
| m4 | Minor | Claims | Citation drift: labels are withheld at `deduction_case.rb:186-189`, not 228-242; `confirm_action` is at `apply-actions.js:674-696`; `freely_given` is about items |
| m5 | Minor | SC6 R3-6.1 | The notice confirm comes back after posting; Whitlock's push cannot be turned down, only ignored |
| m6 | Minor | SC6 R3-6.3/6.4 | `closeOnSubmit` keeps a submit-then-send double step whose "Not yet" changes nothing; two label keys already exist |
| m7 | Minor | SC3 audit | Osei's ink is the first client file in SC3 that clears a named member; the rev 2.1 audit needs to say it is allowed. The choice is not once-only |
| m8 | Minor | SC3 wiring | Use a top-level trigger (the `eh_lodge` pattern) rather than a HaX mapping; the careful bridge waits 120 s in real time |

**Counts: 1 blocker, 9 majors, 8 minors.**

---

## B1 (Blocker). Osei's alibi points at Osei

**Plan.** 1.2 step 3: Osei says Wren was at the landlord's on Monday and Tuesday, "Mabel covered reception and
signed in whatever came", and "Her login sits on that front desk PC. Anyone in the chair is 'Wren' as far as the
forum knows." The plan says the line "points at nobody".

**Data.** The front-desk post is Monday's: `pub_post_1` "Collection Tuesday, usual shelf. Small box." dated
"Monday", sent from "Front desk PC (W. Halloway's login)" (`scenario.json.erb:1153-1164`). The book and the scanner
both have Osei taking the packet in on Monday (`:627`, `:698`). The floor plan has her by the shelf (case sheet `:311`).

**Failure scenario.** A careful player reads the forum, tries the door, asks Osei, and hears that Osei sat at
reception on Monday, the chair whose login posted the drop on Monday, and that she signed the drop packet in that
day. To that player Osei matches all three parts: by the shelf, in the chair that posted, signed for it. The
clue that clears her (`own_name`) is on the admin console inside the cupboard (`:994-1008`), so at the door nothing
answers the doubt. The "smart" lane makes the innocent witness the prime suspect. That is a red herring, and it
also undercuts her testimony: why trust the alibi of the person it implicates?

**Fix.** Keep Osei out of the chair. For example: Wren was at the landlord's Monday and Tuesday; the front desk
sat empty, and Osei signed Monday's post in at the front door from her own desk ("I don't touch that PC; it's
Wren's login and anyone passing can use it"). That clears Wren of signing (`no_drop`), keeps "a login names an
account" and places nobody in the chair. Ink and data only. The R3-D brief should state the constraint: the
testimony must not place any member at the front-desk PC on Monday.

## M1 (Major). The door hook fires when the door opens

**Plan.** 1.2 step 1: set `sc3_cupboard_tried` on `door_unlock_attempt` "for `sc3_it_cupboard` while it is locked".
It cites seq 199 as proof that the event fires.

**Code.** `door_unlock_attempt` is emitted before the outcome is known, for any door still locked on the client,
"so a player holding the key still triggers it" (`unlock-system.js:1152-1167`). At seq 199 the player already held
the pass and the event fired beside `door_unlocked`. A refusal emits `door_unlock_failed` and
`door_unlock_failed:<connectedRoom>` with reason `no_card` (`:1168-1176`, `:1742`), which m07 switched to for exactly
this reason (`m07_architects_gambit/scenario.json.erb:1303`).

**Failure scenario.** A player helps Wren during small talk (her ask stays, `sc3_manager.ink:26`), takes the guest
card, and walks to the cupboard. The door opens on the first click. At the same moment HaX says "Staff only? I've
asked building IT for a day pass... give it two minutes", Pike barks "Cupboard? Grab my charger...", the pass timer
starts, and the van clock starts too. Every line is wrong for what the player can see.

**Fix.** Key the global on `door_unlock_failed:sc3_it_cupboard` (or `door_unlock_failed` with `where:
{connectedRoom: "sc3_it_cupboard"}`). As a belt, add `!globalVars.sc3_keycard_returned` to the barks' conditions.

## M2 (Major). Not every player reaches the three lanes, and Pike's route never starts the clocks

**Plan.** "At the IT cupboard door, every player gets the same three-way choice." Both small-talk asks stay
(`sc3_manager.ink:26`, `sc3_developer.ink:23`, gated only on the floor-plan fact). R3-3.4 anchors the van timer to
`sc3_cupboard_tried` to make Lunt's departure "a real clock for the gambler's recovery route".

**Failure scenario.** As in replay 2 (seq 154-191, both items fetched before the door), a player hears Pike's
small-talk ask, fetches the box and hands it over before ever touching the door. Pike's reward is a server
`unlock_door` (`scenario.json.erb:1412-1416`), so the door is open when the player arrives, no unlock event fires,
and `sc3_cupboard_tried` is never set. The backfire tears two pages and HaX points at Lunt's scanner, but the van
timer never starts, so Lunt never leaves. The early gambler, the player the clock was for, has no clock. A Wren
helper gets the M1 barks instead. Neither meets the three lanes.

**Fix.** Pick one. (a) Move the asks to the door: drop the small-talk `ask_favour` choice and let the door barks be
the asks (they already set `*_asked`), which also fixes diagnosis point 3 fully. (b) Keep the small-talk asks and
also set `sc3_cupboard_tried` from each asker's `favour_done`, so the van clock starts on any path to the cupboard.
(a) is better for the temptation: the offer arrives at the moment of wanting, which is the plan's own diagnosis.

## M3 (Major). The check lane is a hidden key

**Plan.** Osei's choice is conditioned on `se_intel_sc3_manager_handle` and "pays off Wren's own small talk about
the café and the lease".

**Failure scenario.** Wren's café line says "The landlord says the lease is the hard part" (`sc3_manager.ink:39`).
Nothing in it places her away on Monday or Tuesday, and nothing points at Osei. In replay 2 the player talked to
every member (seq 84-95) **before** reading the forum (about seq 115), so Osei's new choice does not exist on the
only visit most players make. HaX's door bark points at the other two lanes ("give it two minutes. Or one of the
members has a way in"). A player at the door has no reason to walk back to Osei and reopen the chat, so the lane the
plan calls "smart" is found by trying every NPC again. Blind check 3 would most likely see wait or gamble only.

**Fix.** Make the lane visible without naming the answer. (1) HaX's door bark names the check: "...Or one of the
members has a way in. If you help one, check them first: someone on the floor will know who was in this week."
(2) Wren's café topic gets one line placing her away ("I was at the landlord's Monday and Tuesday, signing my life
away"), so Osei's choice becomes the follow-up the plan describes. A suspect's own alibi is a claim to check, which
is the lesson. (3) Optional: Osei's question appears once `sc3_cupboard_tried` is set as well, so a door-first
player who has read the forum finds it on any visit.

## M4 (Major). The check lane lets a player call the case at the door

**Data.** SC3 has no `guiltyCount` and `finalCall` is only `requiresAll: true` (`scenario.json.erb:1353-1355`).
`nudge` is false (`:1381`), so the final panel has no guess line (`deduction-model.js:262`, `guessLine: nudgeOn ? ...`).

**Failure scenario.** The player clears Lunt (floor plan), Osei (by count, once both handles are placed) and now
Wren (Osei's testimony), all in the opening rooms. Pike is the only member left. The brief says "the Collector"
in the singular, so most players will take him by elimination, mark all four, walk north to HaX's laptop in the pod
and make the call. It is right, and they never enter the cupboard, never read the parcel book and never see
"(a small box)". The showcase's aha (the parcel book splits the two drop-handle members, case sheet `:553`) and the
plan's best moment are skipped, and the player has won with a guess the game did not challenge. Before this plan
the same player faced a 50/50 at the door, which kept them going.

**Fix.** Gate the call on evidence: `verdicts.finalCall.requireGlobal` (`deduction-model.js:248`) set to a declared
global written when the book or the scanner is read (both are triggers already, `scenario.json.erb:206-299`). Or
keep the call open and ask DL8 at the door (below) to report "decided by elimination". The first is one key and
needs no engine work. The packet should also confirm what the pod laptop shows when the gate is closed.

## M5 (Major). The Osei-first backfire tears Pike's own page

**Plan.** 1.2 step 3, "Tamper interplay": "If Osei has given Halloway's cell, the tamper falls on Osei's or Lunt's,
so the scanner recovery still matters." `showcase-favours-backfire` gains that variant.

**Code.** `tamper()` fades the first id in list order that is neither held nor faded
(`deduction-runtime.js:1145`). Pike's `onBackfire` lists `[manager, bookkeeper, developer, courier]` twice
(`scenario.json.erb:1422-1452`). With the manager cell held, tamper 1 fades **bookkeeper** and tamper 2 fades
**developer**, Pike's own cell, not Lunt's.

**Failure scenario.** The parcel book's `textVariants` cover manager+bookkeeper, bookkeeper+courier and the four
singles (`:628-653`). Bookkeeper+developer has no variant, so the first match is `bookkeeper` alone (`:640-643`).
The book shows Monday torn and "Tue: the 'shelf_life' packet, off the shelf. Sgd. D. Pike." intact. But
`t_sc3_book_developer` is conditioned on `!deduction_faded_sc3_developer_parcel` (`:237`), so reading it grants
Pike nothing. The player reads Pike's signature and the board stays blank: it looks like a bug. The planned bridge
assertion would also fail.

**Fix.** Narratively, Pike tearing his own Tuesday page is better than the plan's version. Add a
`bookkeeper && developer` variant (Mon and Tue torn) **above** the singles. Correct the plan's sentence and bridge
assertion: Osei's then Pike's page, recovery through the scanner only. The packet should check every pair the two
tampers can now produce, since the Osei route changes which cell is held. The pairs are
{manager or bookkeeper first} × {next unheld}.

## M6 (Major). R3-E's new keys cannot reach the board or pass the schema

**Code.**
- `PUBLIC_KEYS` (`deduction_case.rb:25-26`) lists what the client receives of `social.deduction`, and `countsView`
  is not in it. `deduction_public_view` slices to those keys (`:196`), so the board never sees
  `countsView: "grid"`. (`nudge` is listed, so `"summary"` would pass through.)
- `scripts/scenario-schema.json` `definitions.socialDeduction` has `additionalProperties: false`, types `nudge` as
  boolean (`:1938`), and its `strings` object is closed too (19 keys, no `countsHeadingGrid` or `nudgeSummary`).
- DL1 errors on a non-boolean `nudge` (`validate_social/deduction.rb:381-384`). Line `:513` and DL12 (`:3189-3194`)
  branch on `nudge == true` / `== false`, so `"summary"` falls between them.

**Failure scenario.** R3-E's model tests pass, because they build the social object directly. R3-SC1 sets the two
keys and the validator fails on the schema. If that is patched locally, the bridge still shows the old counts
panel because the server strips the key.

**Fix.** Add to R3-E's files: `deduction_case.rb` (`PUBLIC_KEYS` gains `countsView`), `scenario-schema.json`
(`countsView` enum, `nudge` as boolean or `"summary"`, the two strings), DL1's check, and a decision for `:513` and
DL12 in summary mode (no `deduction_decidable_*` writes, since the runtime returns early on `nudge !== true`,
`deduction-runtime.js:1236`). Proof should include one Rails test, or a bootstrap grep, showing `countsView` in the
public view.

## M7 (Major). SC6's blocked chips: no per-chip feedback, and one chip is a trick

**Code.** Conclusion chips keep only `id` and `label` (`concern-form-model.js:117-126`). Feedback is one line per
tone (`TONE_KEY`, `:186-189`), plus `mustRemoveConclusion` when the opt-in `requireNoConclusion` holds Done
(`concern-form-minigame.js:219-228`). SC6's config does not set `requireNoConclusion`
(`scenario.json.erb:720-757`), and the plan does not name it as the switch. Only one conclusion can be kept, so a
second pick replaces the first (`DEFAULT_TEXT.conclusionsNote`).

**Failure scenario.** The player picks "Joss and Callum clicked the test email". Without `requireNoConclusion`, Done
still appears and the report is sent with it. With the key set, the player reads the generic "Take the conclusion
out before you send this. A report is for what you saw, not what you think it means." That line is false for this
chip, because the player **did** see the click. The lesson "a click is never a finding" is not said, and the
player feels caught out by a true fact filed under "What you think it means (optional)". That is a trick
question, not a lesson. "Callum leaked the design file" works, because it is a judgement.

**Fix.** (1) Set `requireNoConclusion: true`. (2) Small engine opt-in: a conclusion chip may carry `feedback`, shown
in place of `mustRemoveConclusion` while that chip is picked (`cleanConclusionChips` keeps it, `_feedback` prefers
it). Add it to R3-E and the form test. (3) Reword the click chip as the judgement the rule forbids: "Joss and
Callum fell for the test, so they're a risk", with feedback in HR's voice: "A click in an awareness test is never a
finding. You signed that." That teaches the rule rather than catching the player out.

## M8 (Major). The chip list still gives the facts away, and `required` names the answer

**Code.** No chip is gated on anything earned: `cleanFactChips` keeps every well-formed chip
(`concern-form-model.js:103-115`), and the minigame draws all of them. Packet check (d) will find no gate. With (a),
a report that lacks a required chip shows "Add the fact that matters most before you finish: {missing}" with the
chip labels filled in (`DEFAULT_TEXT.feedbackRequired`; `concern-form-minigame.js:229-232`).

**Failure scenario.** The player who complained that the chips gave the facts away now meets the same four
finding-shaped chips, possibly before finding anything (the terminal sits in the HR office). A player who picks the
two irrelevant chips is told by name which two to add. The form does the player's thinking twice, the "test rig"
feeling the plan sets out to remove.

**Fix.** Either (i) an engine opt-in `showIf` (a global condition) per fact chip, keyed on the earning globals, so
a chip appears only once its evidence is held; or (ii) keep the chips ungated but drop `required` and override
`feedbackRequired` with a line that does not name a chip ("Something you found matters more than these. Look at
what you'd want HR to act on."). (i) is the real fix for the complaint. Reword chips as the record seen (the plan's
(d)) in both cases.

## M9 (Major). Packet ownership and order

- §4 says R3-E, R3-D, R3-M and R3-SC3 "can run at once", but the table makes R3-SC3 depend on R3-D's text.
- R3-M edits SC3's `scenario_brief` and `stakesHidden` in `showcase_deduction_favours/scenario.json.erb`, which
  R3-SC3 is editing at the same time. R3-D and R3-SC3 both touch `sc3_hax.ink` and `sc3_bookkeeper.ink` (R3-SC3
  removes the hub choice and adds the grant tag). The build brief allows one owner per shared file, and a stale
  shared index has already reverted six paths once (`c45d3babd`).
- R3-1.1 says "SC1, SC3 and SC6 set the key", but R3-SC3 is said to need no engine change. Setting `countsView`
  before R3-E fails the schema (M6).
- R3-M sets SC6 form labels whose keys R3-E adds. Its "none" dependency is wrong for that part.

**Fix.** Fold R3-M's SC3 cuts into R3-SC3 and its SC6 labels into R3-SC6. Make R3-D a text-only hand-off (exact
lines in its report) that the data packets paste, so each ink file has one writer. Run R3-SC3 after R3-D, and either
drop `countsView` from SC3 and SC6 (they gain nothing from the grid) or make R3-SC3 wait for R3-E.

---

## Minors

**m1. The nameless nudge (R3-1.2).** "You could settle 1 of the 4 now" names someone when only one card holds a
found clue (Lark at the start of sc1b, one clue on one card). Once the player has marked everyone, "4 of the 4"
reads as a nag. Count only decidable **unmarked** suspects, and hide the line while fewer than two cards hold any
clue. Say explicitly that summary mode drops `finalGuessing`, which names suspects (`deduction-model.js:262`).
With that guard, the grid plus Dace's static "[Any advice?]" line removes the solve-by-counting without leaving a
player stuck. The empty pip in "in the study corridor" beside Thorne's hidden cell is the count the player is meant
to do.

**m2. Door barks and the code.** Setting `sc3_<role>_asked` from a bark opens "[What's the locker-room code
again?]" (`sc3_manager.ink:27`) for a code the player was never told. Let each door bark carry the code ("...code's
4417"), or give `code_again` a first-time wording. The two barks are also not "word-for-word the same shape"
("Locked out? Bring... and the guest card's yours" against "Cupboard? Grab... and I'll let you in"). Write them to
one template, since P-e is the plan's own rule.

**m3. The fact text.** `sc3_manager_parcel` reads "The parcel book shows Wren Halloway never signed for the drop
parcel" (`scenario.json.erb:1028`). Earned from Osei, it names the wrong source. Use a source-neutral text ("Wren
Halloway never signed for the drop parcel").

**m4. Citation drift (claims verified, lines wrong).**
- Clue labels are withheld until earned: true. The withholding is the unearned-cell delete in
  `apply_deduction_public_view!` (`deduction_case.rb:186-189`) plus `withhold_unearned_facts!`
  (`earned_facts.rb:68-74`); `withhold_case_ties!` (`:228-242`) strips hooks and grants, not labels. The leak grep is
  still the right proof.
- `confirm_action` is at `apply-actions.js:674-696` (634-655 is `tint_objects`). It supports `confirmLabel` and
  `cancelLabel`.
- The noticeboard completion is confirmed: `triggerOnInteract` sets `sc6_test_note_sent`
  (`showcase_deduction_channels/scenario.json.erb:579-592`), and `t_sc6_note` completes `sc6_task_told` on it (`:204-214`).
- DL8 ignores Osei's choice because of `npc_grant_open?` (`validate_social/deduction.rb:2212-2219`, where
  `deduction_closed` is not an "own" variable), not because of `freely_given` (`:2069`, which handles items).
- The locked-door event: see M1.

**m5. SC6 notice (R3-6.1).** `triggerOnInteract` runs on every use, so after posting, a second click opens "Post
to the team" again. Split by condition: unposted gets the confirm, posted gets the "Posted" panel only. Whitlock's
bark asks for something the screen cannot do, so the player can only ignore her, not refuse her. Either give her
ink one reply choice ("[No names. That's the rule we signed.]") or drop the bark. As written, it is a nag.

**m6. SC6 close (R3-6.3, R3-6.4).** The form's completion actions record the NFA verdicts on submit (the
`sc6_nfa_*` triggers, `:258-279`) and lock the radios. The "Send to HR?" confirm that follows therefore has a
"Not yet" that changes nothing on the form. `closeOnSubmit` makes it visible but keeps two confirms for one act,
which is the "double click" the player reported. Better: let `t_sc6_review_done` run `verdict_close` directly, and
put the warning on the submit (the sublabel already says "Recorded when you submit"). Or keep the form open and fix
the confirm's z-order. On labels: the window title already comes from `formTitle` (`consoleTitle()`,
`coverage-decision-form-minigame.js:99-101`), and `headerRef` and `claimsManager` are already data (`:54-55`). Only
the "Policy Ref:"/"Claims Manager:" prefixes (`:106-107`), the button text (`:147`) and the submitted text (`:247`)
need keys, and the `super` title (`:52`) should take `formTitle`.

**m7. Client-served innocence.** `sc3_bookkeeper.json` is shipped and will carry a line that clears Wren by name.
That is fine for "server holds the solution, best effort", but the rev 2.1 audit ("no guilt-specific string in a
client file") should record it as an accepted exception, or blind check 3's auditors will flag it. Make the choice
once-only (`not sc3_osei_asked_wren`), so it does not sit in her hub for the rest of the game.

**m8. Wiring and bridges.** A top-level trigger with `on: "door_unlock_failed"` and `where: {connectedRoom}` is the
established pattern (`eh_lodge/scenario.json.erb:5315-5342`) and keeps the global out of HaX's mappings. The
careful bridge waiting 120 s in real time is slow but valid. If the harness can advance scenario timers, use that
and keep one real-time run.

---

## The four checks asked for

**SC3's three lanes.** The pass starting at the door and the askers offering at the door are right, and the
"(a small box)" label is good. It is earned only with the book (the label is withheld until then, m4), it
connects to "A small charger box, taped shut" (`:766`) and the forum's "Small box." without deciding anyone, and
by then Pike is decided, so it cannot be a giveaway. Keep "signed" in it ("Pike: signed for Tuesday's 'shelf_life'
packet, off the shelf (a small box)") so the cell still reads against the profile part. The favour tempts strongly
only for a player who already carries both items (the gamble is instant against a 120 s wait). Otherwise the
gamble and check lanes differ by one short talk with Osei, since both items sit in the same locker room. That is
fine **if** the check lane is findable (M3). Mabel's alibi is not yet fair: as written it is a red herring (B1) and
a hidden key (M3).

**SC1.** The grid and the nameless line remove the solve-by-counting. With m1's guard and Dace's static advice,
players are not left stuck. M6 must be fixed, or neither change ships.

**SC6.** As written, the blocked chips will feel like trick questions (M7), and the list still hands over the facts
(M8). With per-chip feedback, the click chip reworded as a judgement, and either gating or no named
`required` line, they teach "a click is never a finding".

**Effort, routing, order.** Model routing is right: opus55 for dialogue and the review, Sonnet for engine and data,
Haiku for cuts, blind play on Sonnet or Haiku. R3-E has grown (schema, `PUBLIC_KEYS`, chip feedback, possibly chip
gating) but is still one Sonnet packet. Split the form work (R3-6.2, 6.3, 6.4) into its own packet if it passes
the context budget. The order needs M9's fixes.

## Owner questions

- **Q1 (Osei clears Wren before the cupboard): (a), with conditions.** It is the right lesson. But it ships only
  with B1 (Osei out of the chair), M3 (the lane signposted) and M4 (no call by elimination before the book).
  Without M4, (a) turns the second half of SC3 optional.
- **Q2 (SC1 nudge): (a) `"summary"`, with m1's guard.** (b) `false` is the right fallback. Note that with (b), SC1
  stops being the nudge's showcase and SHOWCASE_PLAN §2 needs a line saying so.
- **Q3 (SC6 channels): (a), keep three.** Make the review form's send a single step (m6). Otherwise the "close is
  long" finding returns in blind check 3.
- **Q4 (120 s wait): (a).** The check lane is shorter than the wait (talk, locker room, hand-over), so the wait is
  the fallback, not the main path. 120 s is a fair price, tunable by one number. It only works once M1 and M2 are
  fixed, because otherwise the clock starts in the wrong place, or never.

---

## Response to R1 (plan rev 2)

| # | How rev 2 handles it |
|---|---|
| B1 | Accepted. Osei's choice becomes one question about everyone, "Who's been in this week?" (§1.2 step 3). Reception sat empty Mon and Tue; she signed the post in without saying where or which packet; Wren's login sits open on the front desk PC; Dario was at desk 7; Ezra on the van. No member sits at the front desk PC. That rule goes in R3-D's brief and R3-R's checklist. Wren's own small talk makes the claim, and Osei checks it. Osei is already clear by count, so the player can trust her |
| M1 | Accepted. A top-level trigger on `door_unlock_failed` with `where.connectedRoom: "sc3_it_cupboard"` sets `sc3_cupboard_tried` (step 1). The barks also carry `!deduction_favour_sc3_<role>`. New bridge `-cardholder` checks that a working card triggers nothing |
| M2 | Accepted with option (a) plus a fallback. Asks happen only after the door (step 2): triggers on `sc3_cupboard_tried` set `*_asked` when the desk fact is held, the barks are the asks, and the small-talk ask stays only as a post-door fallback for a player who read the floor plan late. Every player tries the door before any favour, so the pass and van clocks start for everyone |
| M3 | Accepted. HaX's door bark names the check without naming anyone ("check their story first: whoever minds the post when reception's empty knows who was in"). Wren's café topic places her away Mon and Tue, and Pike's topic gets a matching week line for parity. Osei's question opens on `sc3_cupboard_tried`, so it is there on any visit after the door |
| M4 | Accepted. `verdicts.finalCall.requireGlobal: "sc3_parcel_record_seen"` is set by two new triggers (book or scanner, no condition). `strings.notesHow` covers DL43 and `closeRoute` gains the clause. The packet confirms the pod laptop's notes mode with a screenshot (step 5) |
| M5 | Checked against the code; not reproduced. The server earns Pike's cells before reward and `onBackfire` (`deduction_case.rb:497`, then `:501-504`). The client grants the answer's facts before running the effects (`deduction-runtime.js:1201-1203`), and `tamper()` skips held cells (`:1125`, `:1145`), so Pike's cell is never faded. With Halloway's cell held, the tears land on Osei's (Mon) and then Lunt's (Wed), and that pair has a variant (`:634`). Rev 1's "or" was loose. Rev 2 gives the full pair table (§1.3), the bridge asserts it, and no new variant is added |
| M6 | Accepted. R3-E1 lists `PUBLIC_KEYS`, the schema (`countsView` enum, `nudge` boolean or `"summary"`, two strings), `OVERRIDABLE_KEYS`, DL1, DL13 (unchanged, correct) and DL12 (widened to `!= true`), plus a Rails test showing `countsView` in the public view |
| M7 | Accepted. `requireNoConclusion: true`, and a per-chip `feedback` opt-in replaces `mustRemoveConclusion` while that chip is picked. The click chip now reads "Joss and Callum fell for the test, so they're a risk", with its own line (§3.2 item 5) |
| M8 | Accepted with fix (i). Each fact chip has a `showIf`, a new `factsNone` empty line, chips are worded as the record seen, and `required` is dropped, so no line names the answer. The irrelevant chips get non-blocking per-chip reasons, and a report HR cannot act on gets a debrief note. Owner question Q5 is added |
| M9 | Accepted. R3-M is folded into R3-SC3 and R3-SC6. R3-D writes text only, to `handovers/R3-D_lines.md`. R3-E is split into E1 (board) and E2 (forms). Waves: D, E1 and E2 first, then SC3 (after D), SC1 (after D and E1) and SC6 (after D and E2). Only SC1 sets `countsView`. Each packet's owned files are listed |
| m1 | Accepted. The count covers unmarked decidable suspects only. The line is hidden at 0 and while fewer than two cards hold a clue, and `guessLine` is off in summary mode (a model test pins this) |
| m2 | Accepted. Both barks follow one template that includes the code, and `[What's the locker-room code again?]` becomes `[What was it you needed?]` in both inks |
| m3 | Accepted. `sc3_manager_parcel` text is now source-neutral |
| m4 | Accepted. Citations are corrected (labels at `deduction_case.rb:180-189` and `earned_facts.rb:68-74`; `confirm_action` at `apply-actions.js:674-696`; DL8 via `npc_grant_open?`) |
| m5 | Accepted. The noticeboard is split by condition: the confirm shows only when unposted. Whitlock's bark is dropped, and the temptation moves to the concern form's click chip, where it is a real choice |
| m6 | Accepted. `t_sc6_review_done` runs `verdict_close` directly and the warning moves to the submit sublabel. The packet checks the debrief shows after the form closes, with z-order as the fallback. `closeOnSubmit` is dropped, and label keys cover only the hard-coded text |
| m7 | Accepted. Osei's choice is once-only (`sc3_osei_week_told`), and the case sheet's tell audit records the accepted exception |
| m8 | Accepted. The trigger is top-level (no HaX mapping). Bridges use the harness's timer advance where it has one and keep one real-time run |
| Q1-Q4 | The reviewer's views are folded in: Q1 (a) on B1, M3 and M4, all met; Q2 (a) with m1's guard, and (b) adds a SHOWCASE_PLAN line; Q3 (a) with the one-step send; Q4 (a), now started correctly for every player. Q5 is new (SC6 chip gating) |

---

# Review round 2 (delta review of rev 2)

Reviewer: Opus, read-only. Plan: `showcase/BLIND_FIXES_R3.md` rev 2 at `9529681e3`. Every engine and data claim
below was checked against the tree at that head (file:line from that head). Nothing was run live and nothing was
edited. The yardstick is the plan's own: smart, tempted, in control, no red herrings, "fun, not hard".

**Verdict: REVISE (0 blockers, 2 majors, 9 minors).** Rev 2 resolves R1 well. B1, M1, M2, M3, M4, M6 (board half),
M9 (data half) are fixed as the plan says, and the planner is right about M5 (R1 was wrong, see below). The two
majors are both the M6 class again, this time in the SC6 half: the plan's R3-6.3 would fail the validator as
written, and R3-E2's new form keys have no schema or validator owner. Both are small, and no design change is
needed to clear them.

## R1 findings: does rev 2 really resolve them?

| R1 | Resolved? | Evidence |
|---|---|---|
| B1 | Yes, with one minor left (m2-1) | The answer no longer seats Osei at the front desk PC; the plan states the rule and puts it in R3-D's brief. See "Osei's answer" below |
| M1 | Yes | `door_unlock_failed` fires only on refusals (`unlock-system.js:1169-1176`; reasons at `:1312`, `:1661`, `:1666`, `:1730`, `:1742`). The payload is `{...doorAttemptData, reason}` (`:1158-1164`), and `doorAttemptData.connectedRoom` is `doorProperties.connectedRoom`, so it carries `connectedRoom`. `door_unlock_failed:<room>` is also emitted (`:1173`). The cupboard is `lockType: rfid`, `requires: sc3_it_card` (`scenario.json.erb:807-809`), with no access list and no cloner in SC3, so the held-wrong-card and no-card cases both reach `:1742` |
| M2 | Yes | Every favour path now goes through a refused door try (see "Door-first flow") |
| M3 | Yes | HaX bark, Wren and Pike's week lines, and the choice opens on `sc3_cupboard_tried` for any visit after the door |
| M4 | Yes, client-side only (as the plan says) | `finalCall.requireGlobal` is read at `deduction-runtime.js:634` and `deduction-model.js:248`. No server code reads it (grep of `app/` and `lib/` finds no deduction use), so it shapes the experience only. DL43 (`validate_social/deduction.rb:3623-3630`) demands `strings.notesHow`, which the plan sets |
| M5 | **The planner is right; R1 was wrong** | See below |
| M6 | Board half yes; form half **no** (M-A, M-B) | `PUBLIC_KEYS` `deduction_case.rb:25-26`, schema `:1938`, DL1 `:381-384`, DL13 `:513`, DL12 `:3189-3194`, `OVERRIDABLE_KEYS` `deduction-strings.js:16` are all listed and correct |
| M7 | Design yes; plumbing not complete | `feedback` and `requireNoConclusion` as designed. Per-chip `feedback` is new engine work and is counted in R3-E2, but its schema and validator pieces are not (M-B) |
| M8 | Design yes; same plumbing gap | `showIf` is new engine work, counted in R3-E2 (`concern-form-model.js` has no `showIf` or `feedback`; confirmed by grep). Same gap (M-B) |
| M9 | Mostly | R3-M is folded, R3-D is text only, each ink file has one writer. Three shared files have no single owner (M-B) |
| m1 to m8 | Yes | Citations re-checked: `confirm_action` `apply-actions.js:674-696` (per-action `condition` also exists, `:290-292`, so the notice split works); labels withheld `deduction_case.rb:180-189` and `earned_facts.rb:68-74`; DL8 `npc_grant_open?` `:2212-2219`; trigger `once` default `scenario-triggers.js:108-110` |

### M5 settled: the planner is right

`deduction_case.rb:497` runs `earn_cells!(cells, fade_check: false)` for **all** of Pike's cells (every cell whose
`deduction.suspect` is `sc3_developer`, which includes `sc3_developer_parcel`, `scenario.json.erb:1050`) before
`onBackfire` is appended and run (`:501-504`). The server answer carries those cells as `facts`. The client grants
them first (`grantFavourFacts`, `deduction-runtime.js:1197-1201`, which writes the held global synchronously via
`grantFact` -> `writeGlobal`, `social-intel.js:229`) and only then `await runEffects(answer.effects)` (`:1203`).
`tamper()` computes `ids.find((x) => !isHeld(x) && !isFaded(x))` (`:1145`) and `isHeld` is the intel global
(`:1125`), so `sc3_developer_parcel` is held and is never chosen. The list order is
`[manager, bookkeeper, developer, courier]` (`scenario.json.erb:1434-1452`). With the manager cell held, tamper 1
fades bookkeeper (Mon) and tamper 2 fades courier (Wed). That pair has a book variant (`:634`, second entry). Without
it held, the pair is manager (Thu) and bookkeeper (Mon), variant one (`:630`). R1 forgot that Pike's own cell is
earned by the same request. The plan's three-row table is correct, and the bridge assertions (Mon and Wed torn, Tue
intact, `deduction_faded_sc3_developer_parcel` false) are right. No new variant is needed.

### Osei's new answer (B1)

- **Fair and findable.** Yes. HaX's bark ("whoever minds the post when reception's empty") points at a line Osei
  already says (`sc3_bookkeeper.ink:21`), her choice opens on `sc3_cupboard_tried` so it exists on any visit after
  the door, and Wren's own line gives the player the claim to check.
- **Clears only who it should.** The granted cell is `sc3_manager_parcel` (`no_drop`, Wren). It routes through
  `deduction_claim_ok?` -> `npc_encountered?` (`deduction_case.rb:1019`), which a talked-to Osei satisfies, and the
  `#grant_fact` tag pattern is the shipped one (`eh_lodge/ink/ded_l_secretary.ink:40`). It also reaches DL8 as the
  plan says (`npc_grant_open?`, `:2212-2219`). Counts after it: `no_drop` has 2 places and `signed_drop` 2
  (`scenario.json.erb:1294-1307`), so Pike's parcel cell stays open until the book or scanner, and the opening table
  is unchanged. The Wren cell's `closedBy` is on the book route only, so the new route is not closed by a tear.
- **Red herrings.** No line seats Osei in the chair. One residual implication is m2-1 below.

## Door-first flow

- **Every order works, because no card can exist before the door.** The asks are gated on `sc3_cupboard_tried`
  (small-talk fallback) or fire from it (triggers), the HaX pass choice is removed, and Pike's reward and Wren's
  guest card both come after an ask. So "a player who opens the door with a card first" cannot happen in play; the
  `-cardholder` bridge is a harness-only guard, and that is fine. A door try before the floor plan sets the global
  and starts both clocks; the asks then open by the small-talk fallback. A door try after the floor plan sets
  `*_asked` through the triggers (the desk fact is the favour's `unlockFact`, `deduction_case.rb:485-490`).
- **Both clocks.** `startOnGlobal` timers listen for `global_variable_changed:<name>` (`scenario-timer.js:59-65`), so
  a trigger-written global starts them. The van clock runs for every player, including a Pike-first gambler.
- **Missed bark.** A bark dropped because the player walked off leaves `*_asked` true and the small-talk ask hidden;
  the plan's `[What was it you needed?]` restates item, place, code and reward, so nothing is lost. Good.
- **Remaining gaps are minor** (m2-3, m2-4).

## Findings

| # | Sev | Area | One line |
|---|---|---|---|
| M-A | Major | SC6 R3-6.3(a) | `verdict_close` outside a `confirm_action` is a validator ERROR (DL12), and the plan lists no validator change |
| M-B | Major | R3-E2, §4 ownership | The form keys have no schema or validator owner: `minigame-data-schemas.json` rejects the coverage-form keys, `socialConcernForm` is closed to `showIf`/`feedback`, and the "hand text to R3-E1" route races in wave 1 |
| m2-1 | Minor | SC3 Osei | Residual implication: Wren away, "reception empty", login "open all week", and only Osei minding the post |
| m2-2 | Minor | SC3 debrief | `sc3_manager_checked_at_favour` is read after the favour tag; the ink VAR can already be true for everyone |
| m2-3 | Minor | SC3 HaX bark | The door bark says "take one of them up on it" when no offer exists yet (floor plan not read) |
| m2-4 | Minor | SC3 inks | The three inks need new synced `VAR`s that the plan does not name |
| m2-5 | Minor | SC6 chip | "Joss and Callum fell for the test" singles out two of four who all opened the pack |
| m2-6 | Minor | SC6 debrief | The "nothing HR could act on" note has no `sc6_concern_done` guard |
| m2-7 | Minor | SC1 | Leftover `deduction_decidable_*` VARs and globals will trip DL12's widened nudge-read warning |
| m2-8 | Minor | SC3 text | `notesHow` reads oddly when the player is standing at the laptop; HaX's door bark nearly hands over the lane |
| m2-9 | Minor | SC1 Dace | The static `[Any advice?]` names the whole method from the first minute |

**Counts: 0 blockers, 2 majors, 9 minors.**

---

### M-A (Major). R3-6.3(a) fails DL12

**Plan.** R3-6.3: `t_sc6_review_done` "runs `verdict_close` directly; its `confirm_action` goes." Proof lists only
form tests and bridges; "DL25 and DL26 stay quiet" is the only validator remark.

**Code.** `validate_social/deduction.rb:3088-3108`: every `verdict_close` action must be inside a
`confirm_action`'s `onConfirm`, else `err('DL12: a verdict_close action must sit in a confirm_action\'s onConfirm')`.
The engine comment says the same (`apply-actions.js:740`). The ink form has its own twin (a `#verdict_close` needs a
"Not yet" choice beside it, `:3073`). The rule is deliberate: closing is irreversible.

**Failure scenario.** R3-SC6 follows the plan, runs `--strict-social --no-graph`, and gets a hard error. The packet
either keeps the confirm (and the "one step" fix is lost, so the close-length finding returns in blind check 3), or
edits `validate_social/deduction.rb`, which only R3-E1 owns, mid-wave, with no brief to do so.

**Fix.** Pick one in the plan. (a) Keep the single confirm and drop the second one by making the form's submit the
confirm: the form's own submit button already says "Sent to HR when you submit", and the confirm opens on the same
click while the form is open, which is the z-order fix the plan names as its fallback. (b) Keep the plan's design and
add a counted validator change (an exemption for a `verdict_close` run by a trigger on a form's submit global, with a
test), owned by R3-E1 or a named packet. (a) is cheaper and keeps the irreversible-act confirm, which the "every
confirm" rule in the plan's own critical-path count relies on.

### M-B (Major). R3-E2's keys have no schema or validator owner

**Plan.** R3-E2 owns "concern-form model and minigame, coverage form JS, their tests" and "if it needs
`scenario-schema.json`, it hands the exact text to R3-E1, the owner". R3-E1 and R3-E2 are both wave 1.

**Code.**
- The coverage form's `minigameData` is checked key by key against `scripts/minigame-data-schemas.json`
  (`coverage_decision_form`: `required` `sections`, `completionActions`; `optional` `headerRef`, `claimsManager`,
  `openVar`, `requiresGlobal`, `lockedMessage`, `formTitle`, `outcomeSpeaker`, `outcomeQuoteSection`,
  `outcomeQuotes`, `submittedVar`, `headerOrg`). `validate_scenario.rb:1050-1054` turns any other key into
  `❌ ERROR ... undeclared field`. R3-6.3(b) and R3-6.4 add `sectionDefaults`, `refLabel`, `managerLabel`,
  `submitLabel` and `submittedLabel`, all top-level keys. The file is in neither packet's owned list.
- `socialConcernForm` in `scenario-schema.json` (about `:3375-3430`) closes both chip item objects
  (`additionalProperties: false` after `id`, `label`, `kind`, `required`; and `id`, `label` for conclusion chips), so
  a chip `showIf` or `feedback` is an unknown key for any `social.exercises` concern form (checked at
  `validate_social/exercises.rb:78`). SC6 uses an inline `minigameData.config`, which `concern_form_config_checks`
  (`awareness.rb:2853-2910`) reads without a key check, so SC6 itself may pass, but E16 and any future user of the
  shared form cannot use the new keys, and the validator never checks that a `showIf` global exists. The same
  applies to the new `factsNone` string.
- Wave 1 runs E1 and E2 at once. E1 cannot apply text E2 produces at the end of its own run, so the hand-off is
  either a second E1 pass or a silent edit by E2 to a file it does not own.

**Failure scenario.** R3-E2 finishes with green form tests. R3-SC6 sets `refLabel` and the validator errors, which
blocks the train check. Nobody owns the fix, which is the R1 M6 failure again.

**Fix.** Name the writers. Give R3-E2 `scripts/minigame-data-schemas.json`, the `socialConcernForm` block of
`scenario-schema.json` (both chip item schemas gain `showIf` and `feedback`, `strings` gains `factsNone`), and a
small `awareness.rb` check that a chip's `showIf` names a global the scenario declares; R3-E1 keeps the
`socialDeduction` block. The two edits are in different blocks of one JSON file, so say so and run E2's schema edit
as an index-only patch after E1's, or put both in E1 (E1 is the one with the schema rights) with the text fixed in
this plan now rather than handed over later.

## Minors

**m2-1. Osei's answer, residual implication (SC3 step 3).** The plan removes Osei from the chair, but the set of
lines still leaves her as the only person who could have used Wren's login on Monday: Wren away, "reception sat
empty", "Wren's login sits open all week", Dario "at desk 7 every day", Ezra "out on the van runs", and Osei "signs
parcels in myself when reception's empty" (shipped, `sc3_bookkeeper.ink:21`; the scanner has her at the front door
Monday 10:12, `scenario.json.erb:698`). A player who asks "who posted from the front desk on Monday?" and has no
count in mind is steered to Osei by elimination. The count clears her (both `drop_handle` places go to the front
desk login and desk 7), so this is Minor, but it is the exact reading B1 was about. Fix: drop "reception sat empty"
(say only that Wren was at the landlord's Monday and Tuesday) and move "my login's open on the front desk PC, it
always is" to Wren's own small talk, so the shared-login lesson stays and Osei's testimony is a plain alibi for one
person. Parity with Pike's line is unaffected.

**m2-2. `sc3_manager_checked_at_favour` timing (SC3 1.3).** The plan sets it in `favour_done`
(`sc3_manager.ink:69`) as `~ x = se_intel_sc3_manager_parcel`. `#deduction_favour` fires on that knot's first line
and the server's answer grants Wren's parcel cell (every cell of the suspect is earned, `deduction_case.rb:497`)
asynchronously. If the global is written and synced into the ink before the `~` line runs, every helper reads
"checked". Capture it in `hand_over` (before the confirm) instead.

**m2-3. HaX's door bark with no offers.** The bark has no condition, but the asker barks need the desk fact. A
player who tries the door first (before the floor plan) is told "take one of them up on it" with no offer to take.
Condition the "or take one of them up on it" half on the desk fact, or write the bark so it reads true without it.

**m2-4. Named ink variables.** `sc3_bookkeeper.ink` declares only `deduction_closed`. The new choice needs
`sc3_cupboard_tried` and `sc3_osei_week_told` as synced `VAR`s (the "Synced scenario global" form, as
`sc3_manager.ink:8-14`), and `sc3_manager.ink`, `sc3_developer.ink` need `sc3_cupboard_tried` too. Add them to the
packet row so the validator's ink-var checks pass.

**m2-5. The "fell for the test" chip.** `closingLine` says "Everyone opened the pack" (`scenario.json.erb:1411`);
the device check logs all four (`:1135-1190`). The chip names only Joss and Callum, because their phones are
unenrolled. A careful player will say "but Fern and Ollie opened it too". Word it as the judgement that is wrong in
itself: "Anyone who opened the pack is a risk" with the same feedback. The chip's `showIf` (`se_intel_sc6_designer_device`)
is fine, and the rest of the form's design stands. Also note that the gateway log grants all four `*_sent` facts in
one batch (`:1079-1082`), so after the log the form shows three chips, two of them irrelevant, and picking all of
them still gets "Good": the only real temptation is the conclusion chip, and the debrief note is the only cost.
That is acceptable, but blind check 3 should expect the "checklist" complaint to shrink, not vanish.

**m2-6. Debrief note guard (SC6 3.2 item 6).** The condition as written
(`!sc6_concern_picked_designer_sent && !sc6_concern_picked_phones_unenrolled`) is also true for a player who never
filed. Add `sc6_concern_done`; the existing "not filed" note (`:1420`) would otherwise show beside it.

**m2-7. SC1 leftovers.** `sc1_inspector.ink:14-17` declares four `deduction_decidable_*` VARs and
`scenario.json.erb:179-182` four globals. With `nudge: "summary"` the runtime writes none, and DL12's widened
`dl12_nudge_reads` (`:3189-3194`) greps the story source for `deduction_decidable_`, so leaving the declarations
warns. R3-SC1 should delete the VARs and the globals with the `:66-85` block.

**m2-8. Text details.** `notesHow` says "HaX makes the call on his laptop in the meeting pod" and it is shown on that
laptop's own board when the gate is shut; "once you've seen who signed for the parcel, come back here" reads better.
HaX's door bark ("check their story first: whoever minds the post...") is close to an instruction; R3-D should keep
it a nudge (the riddle is fine, naming "the person who signs parcels in" is not).

**m2-9. Dace's static advice (R3-1.3).** "Where the profile says how many did something and you've placed the rest,
whoever's left is your answer. Count it." is available from the first minute and states the whole method. It is
optional, which is why this is Minor, but it undoes some of what the grid is for. Make it a hint about the
profile ("Read what the profile says about how many") rather than the rule.

## Packet waves: one writer per file?

Data and ink files: yes. R3-D writes only `handovers/R3-D_lines.md`; each scenario folder, ink pair and case sheet has
one writer; R3-SC1 and R3-SC6 wait for the engine packet they use. Not yet single-writer: `scripts/minigame-data-schemas.json`
(unowned), the `socialConcernForm` block of `scripts/scenario-schema.json` (R3-E1 owns the file, R3-E2 needs the
edit, both in wave 1; M-B), `scripts/validate_social/deduction.rb` DL12 (M-A), `scripts/validate_social/awareness.rb`
(unowned), and `SHOWCASE_PLAN.md` §2 if Q2 (b) is taken (unowned). Bridge scripts and `bridge-e11-coverage` are
named but their path is not; give each to the packet that runs it.

## Is it fun?

The shape is right and the cost is now felt. The strongest new beat is the Wren lane: the player reads a
suspect's own claim, finds the one person who can check it, and the board answers. The near-miss label "(a small
box)" and the backfire tears land well. Three honest worries for blind check 3:

1. **The gamble may be dominated.** The check lane costs one short talk with Osei, and it clears Wren but never
   Pike. A player who checks both ends up with three cleared members and one name, so "help Pike unchecked" is no
   longer tempting; it is knowingly helping the last suspect. The temptation survives only for a player who skips
   the check, and HaX's door bark and the confirm's "Have you checked?" both nag that player. The 120 s wait and the
   45 s gamble are close in cost to a 60-90 s check. That is a fine teaching shape, but it is "smart" more than
   "tempted"; blind check 3's question "do they say the temptation unprompted" is the right test, and Q4's one-number
   switch (a longer wait, or a sweeter Pike reward) is the lever.
2. **Elimination now names Pike before the book.** The M4 gate stops the call, not the knowledge. The book becomes
   confirmation rather than discovery for a player who clears three members. If blind check 3 reads that flat,
   the cheapest lever is to let Osei's answer clear Wren only after the forum is read, not at the door. I would not
   change it before the check.
3. **SC6** gains real choices (post the notice, conclusion chips) and one fewer click at the close, which are the
   right things. The "checklist" feel only shrinks (m2-5).

## Verdict

**REVISE.** Fix M-A and M-B in the plan (a few lines each, no redesign), fold m2-1 to m2-9 into R3-D and the packet
rows, and the plan is a GO without another full round; a one-pass confirmation of those edits is enough.

---

## Response to R2 (plan rev 3)

| # | How rev 3 handles it |
|---|---|
| M-A | Accepted, option (a). `t_sc6_review_done` keeps its one `confirm_action`, which holds the `verdict_close`, so DL12 holds and no validator change is made; rev 2's direct `verdict_close` is dropped. The form's submit opens that confirm on the same click, and R3-E2 fixes why it was drawn behind the open form (the plan's own fallback). Plain z-index does not explain the fault (`.game-confirm-overlay` 3000, `notifications.css:270`; `.minigame-container` 1500, `minigames-framework.css:19`), so R3-E2 finds the cause from a form-open state and a test pins the confirm on top. "Not yet" is a real answer: the case stays open and the HR outbox (`scenario.json.erb:1005-1035`) sends later. The confirm's button becomes "Send it" and the form's badge "Review recorded", so no label says "Sent" before it is (R3-6.3, R3-6.4, Q3) |
| M-B | Accepted. New §4.1 names one writer per shared file or block. R3-E2 writes its own schema and validator text, nothing is handed to R3-E1: `minigame-data-schemas.json` `coverage_decision_form.optional` gains `sectionDefaults`, `refLabel`, `managerLabel`, `submitLabel`, `submittedLabel`; the `socialConcernForm` block gains `showIf` and `feedback` on both chip item schemas and a described `factsNone`; `awareness.rb` `concern_form_config_checks` checks that a chip's `showIf` names a declared global (its caller `exercises.rb:78` passes the globals in), with `validator-exercise-station.test.mjs`. R3-E1 keeps the `socialDeduction` block and `deduction.rb`; the two blocks of `scenario-schema.json` land as index-only patches, second committer re-reads. DL12's `verdict_close` rule is changed by nobody. `SHOWCASE_PLAN.md` §2 goes to R3-SC1 (only under Q2 (b)). Each bridge script goes to the packet that runs it, and `bridge-e11-coverage` (`tools/playtest/10b/`) is only re-run, by R3-E2 |
| m2-1 | Accepted. "Reception sat empty" is cut from Osei's answer, from HaX's bark, and from her shipped `ask_shelf` line (`sc3_bookkeeper.ink:21`). The open-login line moves to Wren's own small talk. Osei's answer drops the Dario and Ezra lines as well and becomes a plain alibi for Wren ("Everyone else: the usual"). R3-D's self-check and R3-R's checklist run an elimination test, not only the "nobody in the chair" rule |
| m2-2 | Accepted. `sc3_manager_checked_at_favour` is written in `hand_over`, before the confirm's choices, not in `favour_done` |
| m2-3 | Accepted. HaX's door bark has two variants on the same event, one firing: with either asker's desk fact held it mentions the offers; with neither it only names the pass and the two-minute wait |
| m2-4 | Accepted. The new synced `VAR`s are named per ink (`sc3_bookkeeper.ink`: `sc3_cupboard_tried`, `sc3_osei_week_told`; `sc3_manager.ink`: `sc3_cupboard_tried`, `sc3_manager_checked_at_favour`, `se_intel_sc3_manager_parcel`; `sc3_developer.ink`: `sc3_cupboard_tried`) and are in R3-SC3's row |
| m2-5 | Accepted. The chip reads "Anyone who opened the pack is a risk", same feedback and `showIf`. §3.2 item 7 records that the gateway log's single batch leaves the form partly a checklist, and §6 tells blind check 3 to expect the complaint to shrink, not vanish |
| m2-6 | Accepted. The debrief note's condition gains `sc6_concern_done` |
| m2-7 | Accepted. R3-SC1 deletes the four `deduction_decidable_*` VARs and globals with the `:66-85` block; its proof includes a grep and a DL12-quiet validator run |
| m2-8 | Accepted. `notesHow` reads "Once you've seen who signed for the parcel, come back here and HaX will make the call." (the packet checks the board opens only at the pod laptop). HaX's bark keeps "minds the post" as a riddle and may not name a member or the job of signing parcels in |
| m2-9 | Accepted. Dace's `[Any advice?]` becomes a pointer at the profile ("Read what each profile says about how many."), not the counting rule |
| Is it fun? | Worries 1 (the gamble may be dominated) and 2 (elimination names Pike before the book) are named in §6 with the lever for each: Q4's one number or a sweeter Pike reward for 1; gating Osei's answer on her own forum cell (`se_intel_sc3_bookkeeper_handle`) for 2. Neither changes before blind check 3. Worry 3 is m2-5 |

---

# Review round 3 (confirmation of rev 3, commit 0c392684e)

One pass, read-only. Every engine claim below was checked against the branch code at the line given.

## Severity table

| # | Sev | Where | One line |
|---|---|---|---|
| n3-1 | Minor | `SHOWCASE_PLAN.md`, R3-SC1 | The plan's recommended `nudge: "summary"` (Q2 (a)) also makes the showcase plan stale, but the edit is tied to Q2 (b) only |
| n3-2 | Minor | R3-E2, R3-SC6 | The M-A root cause is not visible in the confirm path; the packet should say what it does if the fault is the form's submit timing |
| n3-3 | Minor | R3-SC6 | The two new conclusion chips write `sc6_concern_picked_<id>` globals that the packet row does not tell it to declare |
| n3-4 | Minor | §4.1 wording | The awareness check's "one caller" is `config_issues`, and SC6 reaches it by the inline-station route, not `exercises.rb:78` |

**Counts: 0 blockers, 0 majors, 4 minors.**

## M-A: resolved

- DL12 holds. `validate_social/deduction.rb:3088-3108` errors on any `verdict_close` outside a `confirm_action`'s
  `onConfirm`. Rev 3 keeps `t_sc6_review_done`'s one `confirm_action` with the `verdict_close` inside it (as shipped,
  `scenario.json.erb:282-300`), and the HR outbox confirm (`:1005-1035`) already has the same shape. Only labels
  change. No validator edit is asked of anyone, and §4.1 says so in its `deduction.rb` row.
- "Not yet" is a real answer. The form's completion actions only write the NFA globals and `sc6_review_done`
  (`:850-875`), so the case stays open. The trigger is once-only, but the outbox is revealed by `sc6_review_done` and
  carries its own confirm, so the player can still send later.
- The z-order investigation is a real task: R3-E2's scope names the cause search, an owned test (the confirm drawn
  over an open form, in the DOM, visible, on top), the two files it may touch (`notifications.js` and `.css`, owned
  by it alone, §4.1) and the runtime wait as a packet check. The plan's own arithmetic is right: `.game-confirm-overlay`
  is `z-index: 3000` (`notifications.css:270`) and `.minigame-container` is 1500 (`minigames-framework.css:19`).
  The runtime wait it cites is real (`deduction-runtime.js:1190`, `:1215`, `:1295`).
- Note on the cause (n3-2 below): nothing in `gameConfirm` (`notifications.js:1214-1325`) or `confirm_action`
  (`apply-actions.js:674-700`) waits for a minigame to close, so the late confirm in replay 2 was probably decided
  before the confirm is requested.

## M-B: resolved

§4.1 now names one writer for every shared file or block the plan touches, and I could find no other file that
needs one:
- `minigame-data-schemas.json` `coverage_decision_form.optional`: R3-E2, plain commit. The undeclared-key error is
  at `validate_scenario.rb:1050-1054`, as the plan says.
- `scenario-schema.json`: `socialDeduction` is R3-E1's block and `socialConcernForm` (`:3375`) is R3-E2's, both
  index-only patches. The chip item schemas are closed (`additionalProperties: false`, `:3395-3420`), so R3-E2's
  `showIf` and `feedback` additions are needed and are the right place. `scenario-schema.json:1941-1961`
  (`strings`, `notesHow`) is R3-E1's block.
- `awareness.rb` `concern_form_config_checks` (`:2853-2910`): R3-E2. `ctx.all_globals` exists
  (`exercises.rb:132`), so the declared-global check is feasible (n3-4 on the wording).
- `deduction.rb`: R3-E1 only, DL1 (`:381-384`), DL13 stays `== true` (`:513`), DL12's nudge-read widens
  (`:3189-3194`). I checked who reads `deduction_decidable_` in ink: every such scenario sets `nudge: true`
  (A, SC2, SC4, SC5, SC6) except SC1, which R3-SC1 clears, so the widening adds no new warning elsewhere.
- `deduction_case.rb` `PUBLIC_KEYS` (`:25-26`) already holds `nudge`; R3-E1 adds `countsView`. Right.
- Bridge scripts: each has an owner; `bridge-e11-coverage` exists and is only re-run. The packet's named test files
  all exist.

## The minors

m2-1 to m2-9 are all folded in, in the packet rows and the sections they belong to, as the Response table says. I
checked three against the code and ink:
- m2-1: the shipped line is `sc3_bookkeeper.ink:21` ("When reception's empty I sign parcels in myself"); the trim to
  "I sign the parcels in myself." removes the only place that says reception sat empty. The floor plan already puts
  Pike at desk 7 (`scenario.json.erb:564`), so his small-talk line adds nothing new.
- m2-2: `hand_over` is `sc3_manager.ink:63`; the capture before the choices works and the later `favour_done`
  (`:69`) is untouched. The ink must declare `se_intel_sc3_manager_parcel` as a VAR, which the plan names.
- m2-7: confirmed above.

## The three self-flagged choices

1. **Osei's answer cut to an alibi for Wren alone: sound.** It is a plain alibi, names nobody else, and the new
   `npc` route (`{ via: "npc", id: "sc3_bookkeeper" }`) matches the `#grant_fact` scan (`deduction.rb:907`, `:952`).
   The rule at `:1002-1004` concerns an NPC speaking of themselves, so it does not fire (Osei speaks of Wren).
   DL8's `npc_grant_open?` (`:2212-2219`) keeps the choice out of the opening table, because the condition reads
   `sc3_cupboard_tried`, which is not one of her own variables. One wording point: "back Thursday" leaves Wednesday
   unexplained; "away until Thursday" is cleaner and means the same.
2. **Her parcel line trimmed: sound.** The book (`:627`) and scanner (`:698`) already put Osei at the front door on
   Monday, so the trim loses nothing, and the plan changes that one line in ink only.
3. **`SHOWCASE_PLAN.md` given to R3-SC1: the right owner, but see n3-1** for when the edit is needed.

## Findings

### n3-1 (Minor). The showcase plan is stale under Q2 (a), not only Q2 (b)

**Plan.** §4.1 and the R3-SC1 row: "`SHOWCASE_PLAN.md` §2, only if Q2 (b) is taken".

**Code and docs.** `SHOWCASE_PLAN.md` names SC1 as the nudge's showcase at `:271`, `:281`, `:381` ("the nudge **on**"),
`:1451` (the nudge row), `:1542` (S21) and `:1551` ("Nudge how line (card / count): SC1 (Pellow by card, Thorne by
count)"). Q2 (a), the recommended option, changes SC1 to a nameless summary line and removes the per-card how-line,
so those lines are wrong under (a) as well. S21's "on" list still holds (SC2, SC5, SC6 stay `true`), but the how-line
row loses its only showcase.

**Fix.** Let R3-SC1 edit the six lines whichever option is taken, and name the scenario that now carries the how-line
(SC6, or SC2 or SC5). No other packet touches the file, so the single-writer rule holds.

### n3-2 (Minor). M-A: what R3-E2 does if the fault is the submit timing

The packet lists three hypotheses (stacking context, focus or modal hold, the trigger waiting for a free screen). The
code read rules out the confirm path itself (see "M-A" above), so the likeliest remaining cause is that
`sc6_review_done` is written, or its trigger runs, only after the form closes. If so the fix is in the coverage form's
submit ordering, which `bridge-e11-coverage` and `sis03_cyber_insurance` also use. Add one sentence: if the cause is
the form's completion timing, R3-E2 keeps the change behind the new opt-in (or reports), and the proof reruns
`coverage-form-keeps-answer.test.mjs` and the E11 bridge. Also give the confirm-over-form test a file name (the row
says only "a confirm-over-form test").

### n3-3 (Minor). New conclusion chips write globals

`exercise-station-starter.js:111-120` writes one `<prefix>picked_<id>` global per picked fact and conclusion chip.
SC6 declares only the four fact ones (`scenario.json.erb:130-133`). Add `sc6_concern_picked_<conclusion id>` for both
new conclusion chips to R3-SC6's declared globals. The validator does not check these today
(`exercises.rb:129-134` checks only `done` and `percent`), so nothing would catch it.

### n3-4 (Minor). The "one caller" wording

§4.1 says the awareness check's caller is `exercises.rb:78`. That line is the `when 'concern-form'` branch inside
`config_issues` (`:74`), which is called from `:65` (a `social.exercises` entry) and `:113` (an inline station
`minigameData.config`, the route SC6 uses). R3-E2 should pass the declared globals into `config_issues` and its test
should cover the inline route, or SC6's `showIf` names would go unchecked.

## Is it fun? (delta)

Nothing in rev 3 changes the round 2 view. The SC6 close is now one real choice with a visible "Not yet", and the SC3
check lane no longer implicates anyone. The two fun worries are named in §6 with their levers and rightly left for
blind check 3.

## Verdict

**GO.** No blockers or majors. M-A and M-B are resolved, the minors are folded in, the three self-flagged choices are
sound, and I found nothing new that is broken. Fold n3-1 to n3-4 into the packet rows as they are built; none needs
another review round.
