# SC3 "Hot Desk": review round 1

Reviewer: fresh, read-only (2026-12-02). Scope: `scenarios/showcase_deduction_favours/` at `52dc24590`, against
`cases/SC3_CASE_SHEET.md`, `SHOWCASE_PLAN.md` §0 and §4, and `handovers/SC3-data.md` and `SC3-ink.md`.

## Proof run

- Validator `--strict-social --no-graph`: **0 errors, 7 warnings**, no DL, X or EQ finding. The warnings are the
  ones the data handover lists, plus the `puzzle_graph_unlocks` notes on the two locked doors.
- dialoguelint: **no findings**. The longest line is 24 words (Halloway).
- inkcheck and loopcheck: clean on `start` and `hub` for all five stories, and on a state matrix: both askers asked,
  holding the item, closed; Lunt leaving; HaX closed.
- Compiled HaX tag: `trigger_minigame:case-file|mode=deduction`, so the escape is right.

## Engine facts (checked, all hold)

- **Pickup triggers.** A takeable note in a container goes through `handleObjectInteraction`
  (`container-minigame.js:2595-2655`). That emits `item_picked_up:notes` with `itemId: data.id`
  (`interactions.js:2177-2186`), so `where.itemId` `sc3_parcel_book` and `sc3_lunt_scanner` match. The re-fire
  guard is at `:2188`.
- **Favours.** The server earns all of the asker's cells, adds `remove_item` from `item` before `reward`, and runs
  `onBackfire` only for a guilty asker (`deduction_case.rb:474-493`). No reward lists `remove_item`. `unlock_door`
  runs on the server (`:562`).
- **Tamper.** The tamper uses `text` and `emptyText` (`apply-actions.js:735-738`). It fades the first unheld,
  unfaded cell (`deduction-runtime.js:987-1006`), so Pike's own cell is never the one faded.
- **Wiring.** The board is set by `minigameData.mode` and has no top-level `mode`. DL25 is quiet. X18 is quiet:
  the trigger routes are pickups, and both OSINT routes declare `room`. EQ16 does not apply (no needs).
- **Release.** No verdict is recorded. `setVisible` hides Lunt, and a `room_entered` mapping hides him again after a
  reload. The debrief note keys on `sc3_courier_released`.
- **Data deviations 1 and 2 are forced.** `validate_social/osint.rb:10-11` requires each fact to be granted by
  exactly one element, and the fact's `source` to be that element's id. Both deviations are correct.

## Findings

### Major

**SC3-R1-1. The shared-handle "aha" can never happen on the board.** It is taught only in text.
The plan's aha (§4: "Halloway looks exactly as guilty as Pike until the parcel book separates them") is never
reachable. The admin console sits in the IT cupboard, and only two things open the cupboard:
- **Halloway's favour.** It earns all her cells (`deduction_case.rb:487`), including `no_drop`, so she is clear
  before the player reaches the console.
- **Pike's favour.** It earns his `signed_drop`, which has count 1, so the count rule (`deduction_eval.rb:268-272`)
  clears every other parcel cell.

HaX's start tip also sends the player to the lockpick and the parcel book first (`ink/sc3_hax.ink:34-35`, sheet
§13.0 steps 2-3). Halloway is cleared before the front-desk login ever appears.

So on every path, "posted from the front desk account" lands on someone who is already marked clear. "Never proof
alone" then lives only in `adm_note` (`scenario.json.erb:1057`) and the `closingLine` (`:1311`). The case-sheet
question, "does the handle teach it clearly?", gets the answer: by text, not by play.

Fix (the plan owner chooses):
- **(a)** Put the two `shelf_life` source fields on the **public** board (`pub_*`, opening room). The opening then
  holds Halloway and Pike at 2 of 3 each, Osei cleared by count and Lunt cleared by desk: DL8 shows 2 open and
  0 guilty, which passes. The book or the scanner splits them. Keep Osei's `own_name` on the admin console. This
  trips the one-place warning (the drawer decides everyone). Record it as accepted, since that split is the lesson.
- **(b)** Keep the layout, but make HaX's tip point to the members' PC and forum before the drawer, and move
  `near_shelf`/`drop_handle` for Halloway off her favour. That is not possible while a favour earns every cell of
  its asker, which is why (a) is preferred.

**SC3-R1-2. The guilty favour solves the case, and the tamper costs nothing.**
`favours.sc3_developer` (`scenario.json.erb:1270-1301`) earns all three of Pike's cells. The board then shows Pike
guilty and, by the count rule, the other three clear, in about 10 interactions. The anti-lesson path is shorter
than the 14-step "verify first" path.

The torn page fades `sc3_manager_parcel`, but that cell is already decided by count. So:
- the scanner recovery is never needed for a decision;
- sheet §13.1 job 2 step 4 ("assert `sc3_manager_parcel` on the board") proves only the cosmetics;
- `twistNote` "A favour for the wrong member cost you evidence." (`:1234`) overclaims.

The real cost is only the credit line and the `debriefLine`.

Fix (the plan owner chooses):
- **(a)** Raise `signed_drop` to count 2 with a true second signer who fails another part of the profile. For
  example, the scanner and book show Lunt signing the shelf_life packet out on the van run; he is cleared by
  `far_side`. The fade on Halloway's cell then leaves her open until the scanner, so the recovery matters. Re-work
  the DL8 and one-place tables.
- **(b)** Keep the counts, and reword `twistNote` and the job 2 claims to say the favour let the drop walk out.
  Record in §15 that the tamper is exercised mechanically but costs no decision.

Either way, add a line to §15 that the guilty favour is the shortest solve, and say why that is acceptable for a
light case (or not).

**SC3-R1-3. The coverage row "An `osint` route as a second route" is now covered by no showcase.**
The forced deviation 2 left `sc3_courier_handle` with one OSINT route (`:873-877`). SC2's OSINT cells are all
single-route as well (`sc2_*_want`). Plan §9 (`SHOWCASE_PLAN.md:1572`) still names SC3 and SC2.

The two-route rule itself is not broken, because the cell is in no tamper list (DL7 needs two routes only for a
fadable cell). Fairness is not broken either: Lunt is cleared by the floor plan at the opening, so the handle cell
is never needed.

Fix: give one OSINT-routed cell a non-OSINT second route, as fixture A's `a_delacroix_want` does (`npc` +
`osint`). For example, `sc3_bookkeeper_handle` could also come from a record object, not from Osei's own word
(SO-S12). Or the plan owner edits the §9 row to drop SC3 and SC2 and point at fixture A. Also strip the dead field
`adm_src_lunt` (`:1109-1112`) to a plain post, or keep it and add a `_why`. It is the only "Posted from" field that
grants nothing when selected.

### Minor

**SC3-R1-4. The parcel book's text is called "Post book" but the object is "Parcel book".**
`scenario.json.erb:499` and the three variants use "Post book". The object name, the tips (`:974`, `:980`), Halloway
(`ink/sc3_manager.ink:32`) and the `closingLine` all say "parcel book". Fix: open the text with
`Parcels in, this week.` or `Book-in log, this week.`, and re-run DL32 on the variants.

**SC3-R1-5. The noticeboard promises more than the members give.**
The noticeboard says "Any member can give you the door code." (`:462`). Only the two askers can, and only after the
floor plan. Osei and Lunt have no such topic. Fix: "Ask a member for the door code." or "The community manager
has the door code." (DL32 permits a role, not a name).

**SC3-R1-6. Pike's favour item is a tell, and it sits off the board.**
"A small box, taped shut. Heavier than a charger." (`:626`) contradicts Pike's ask (`ink/sc3_developer.ink:40`).
Halloway's item matches her ask exactly (`:653`). The blind reader named it as one of the two strongest pointers to
Pike, the other being "Don't shake it." (`ink/sc3_developer.ink:64`).

This is the sheet's round-5 fun note, and it is true, so it is not a red herring. But it is a favour-side asymmetry
of the kind P-e is meant to watch. Fix: either keep it and list it under P-e in §14 as an accepted, true soft tell,
or give Halloway's card a matching neutral oddity. For example: "tagged 'Reception: return me'. Someone has
scratched a desk number off the back."

**SC3-R1-7. Pike's thank-you line is addressed the wrong way round.**
"Careful with that one, it's precious cargo. Don't shake it." (`ink/sc3_developer.ink:64`) is said after the player
has already handed the box over. Fix: "Ah, precious cargo. Glad you didn't shake it."

**SC3-R1-8. Halloway's last hand-over line is awkward.**
"Staff only, but that card says you're a guest, so you're fine." (`ink/sc3_manager.ink:72`) reads as a non
sequitur. Fix: "Staff only, but the guest card counts. Just don't touch the router."

**SC3-R1-9. Lunt's warm topic is the flattest of the four.**
The blind reader found the route advice dry (`ink/sc3_courier.ink:36-37`). Fix: give it one comic beat, as Osei's
Gerald the marrow and Pike's lighthouse game have. For example: "Saves twenty minutes. I spend them on a bacon roll."

**SC3-R1-10. The hand-over confirm does not say what is at stake.**
"Hand it over. I can't take this back." (`ink/sc3_manager.ink:63`, `ink/sc3_developer.ink:60`) is the same for both
askers, which is good, but a reader could not tell why it is one-way. Fix: add a short `Narrator:` line in
`hand_over`, same for both: "HaX said: no favours for anyone you haven't cleared."

## Parity, P-a to P-l (blind read: one fresh Sonnet reader, not told the truth)

The reader had the four member stories, HaX, the brief and the object observations. The packet left out the start
lockpick, which made the reader believe favours were the only way into the cupboard.

| Suspect | Guess % | Tone score | Driver |
|---|---|---|---|
| Halloway (clear) | 28 | 5 | "I do the booking, not the watching." |
| Pike (guilty) | 32 | 6 | "precious cargo. Don't shake it." and the taped box |
| Osei (clear) | 15 | 4 | the question thrown back |
| Lunt (clear) | 25 | 5 | "I read the label, never the contents." and the cable observation |

Pike leads by 4 points, which is within noise; the lead comes from SC3-R1-6 and SC3-R1-7, not from voice.

| # | Verdict |
|---|---|
| P-a | Holds. The three shared topics have identical text, there is no influence block, and the askers' and Lunt's extras are the named ones. |
| P-b | Holds. No member topic grants. |
| P-c | N/A (no witness). |
| P-d | Holds. The drawer and pedestal have identical lock fields, and locker 3 is unlocked. |
| P-e | Mostly holds. Both asks open on the floor plan, and the ask, code, confirm and reward have the same shape. The one asymmetry is the item text (SC3-R1-6). |
| P-f | Holds. The book and the scanner each record all four. |
| P-g | Holds. Pike and Lunt share "Rule of mine:", and the reader saw that shape as shared. |
| P-h | Holds. The mixed list has two clear members' cells. |
| P-i | Holds. |
| P-j | Holds. Every favour, confirm and release choice reads `not deduction_closed`, and the timer cancels on it. |
| P-k | Holds mechanically (variants, per-cell triggers, `closedBy`, the scanner as recovery), but see SC3-R1-2: the fade never costs a decision. |
| P-l | Holds. The brief, HaX's briefing and the `finalConfirm` all give the warning. |

## Fun

- The 14-step critical path fits the 5 to 10 minute budget.
- The office comedy is warm: the kettle with no off switch, the lighthouse game nobody has finished, Gerald the
  marrow. The blind reader found nothing mean.
- The "aha" is not earned yet. On the guided path the book clears Halloway before the shared login shows, and the
  guilty favour hands over the solve (SC3-R1-1, SC3-R1-2). With (a) in R1-1, the opening shows two members matching
  two of three, and the book or the scanner splits them. That would be the showcase's best moment.

## Count

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 3 |
| Minor | 7 |

## Round 1 outcomes

Applied by the R1 fixer (2026-12-02). Full change list for the bridge writer: `cases/SC3_CASE_SHEET.md` §16
(§12, §13 and §14 are rewritten to match).

| Finding | Outcome |
|---|---|
| SC3-R1-1 | **Fixed, option (a).** `pub_src_front` and `pub_src_desk7` (new ids) on the public board grant the two `drop_handle` cells; the admin page loses `adm_post_1/2/4`, `adm_src_front`, `adm_src_desk7` and the dead `adm_src_lunt`. Opening: Lunt clear, Osei clear by count, Halloway and Pike open at 2 of 3 (DL8 pass). HaX's start tip now runs floor plan, members' PC, reception. The two DL8 one-place warnings (drawer, pedestal) are accepted in sheet §15.17 |
| SC3-R1-2 | **Fixed, option (a) with Osei as the second signer.** `signed_drop` 2, `no_drop` 2; Osei signs the packet in on Monday, Pike takes it off the shelf on Tuesday. The backfire runs two tampers over `[manager, bookkeeper, developer, courier]_parcel`, so Pike-first tears Halloway's and Osei's pages and the book no longer decides Halloway: the scanner is needed (checked with `DeductionEval.evaluate_all`). New global `deduction_faded_sc3_bookkeeper_parcel`; Osei's book route has `closedBy`. `twistNote` "...cost you two pages of the parcel book."; job 2 rewritten (§13.1). Verify-first path 10 interactions, Pike's path about 14 (§15.18) |
| SC3-R1-3 | **Fixed.** `sc3_courier_desk` keeps the floor-plan object route and gains `osint sc3_board_public` from the new `pub_lunt_desk` field (source moved there; `grant_facts` does not count against `osint.rb:10-11`) |
| SC3-R1-4 | Fixed: the book opens "Booked in at reception, this week." ("Parcel book" in the header trips DL32 on the variants) |
| SC3-R1-5 | Fixed: "A member who needs something fetched will give you the door code." |
| SC3-R1-6 | Fixed: "Charger box", "A small charger box, taped shut." |
| SC3-R1-7 | Fixed, but not with the suggested words: the blind read still took "precious cargo" as Pike's tell, so the line is "Cheers! You've saved my battery and my afternoon." |
| SC3-R1-8 | Fixed as suggested |
| SC3-R1-9 | Fixed: the bacon-roll beat |
| SC3-R1-10 | Fixed: both `hand_over` knots open with "HaX's rule: no favours for anyone you haven't cleared." |

Proof: validator `--strict-social --no-graph` 0 errors, 6 warnings (the two accepted DL8 one-place notes plus the
older non-DL ones); ink compiled (5/5); dialoguelint no findings; inkcheck and loopcheck clean on `start` and `hub`
of all five, and on both askers holding their item.

Blind read (fresh Sonnet, with the start lockpick, record texts withheld for part A): Pike 55, Halloway 20, Osei 15,
Lunt 10. The reader found the two-place handle "interesting" and named the verify path in order (floor plan,
members' PC, drawer by pick) unprompted. Pike's lead came from the public evidence (desk 7 handle) plus the old thank
-you line and the lid label, both since neutralised. With the records, the reader named Pike and called Osei's
signature "a good decoy, not a red herring". Open: the reader found Osei's and Lunt's warm topics flat; and the
confirm still does not say what a favour costs, which is by design for hidden stakes.

## Round 2 (delta)

Reviewer: fresh, read-only (2026-12-02). Scope: the fix commit `c361e2a4f` and `scenarios/showcase_deduction_favours/`
at that head, against `cases/SC3_CASE_SHEET.md` §12 to §16.

### Proof run

- Validator `--strict-social --no-graph`: **0 errors, 6 warnings**. The two DL8 one-place warnings
  (`sc3_reception_drawer`, `sc3_corner_pedestal`) are the ones accepted in sheet §15.17; the rest are the older non-DL
  notes (timed delay, `puzzle_graph_unlocks` on the two locked doors, the courier `setVisible` pop info).
- inkcheck and loopcheck: clean on `start` and `hub` for all five stories, and on the state matrix (both askers
  asked and holding the item; Lunt leaving; HaX closed). The compiled JSON carries every R1 line (thank-you, HaX's
  rule, bacon roll, the members' PC tip, the router line).

### Truth and the blind read

Truth (`scenario.json.erb:1212-1217`): Pike is the Collector; Halloway, Osei and Lunt are clear.

Fresh Sonnet reader, not told the truth, given the start lockpick, in three stages (ink and objects; then the public
board; then the records):

| Stage | Halloway | Pike | Osei | Lunt |
|---|---|---|---|---|
| Ink, objects, kit only | 30 | 30 | 15 | 25 |
| + public board | 20 | **55** | 10 | 15 |
| + records | clear | named | clear | clear |

Tone and mechanics are flat: with only voices and structure, Pike and Halloway tie at 30 (tone 6 and 5; Lunt also 6).
The thank-you line and the neutral box no longer read as tells. The reader planned floor plan, members' PC, pick,
and no favour before clearing anyone. No red herring or unfair trick was found; Osei's Monday signature read as a
fair near-miss.

The whole jump to 55 comes from **the wording of the two public "Sent from" fields** (SC3-R2-1 below), not from voice.

### R1 findings

| Finding | Status |
|---|---|
| SC3-R1-1 (aha unreachable) | **Fixed in structure, reopened in wording.** `pub_src_front` and `pub_src_desk7` sit on the public board (`scenario.json.erb:1046-1062`), and the opening holds Halloway and Pike at 2 of 3 (walked: floor plan places all four desks, Lunt `far_side`; both `drop_handle` placed, so Osei and Lunt `own_name` by count; parcel open for both). HaX's tip names the members' PC (`ink/sc3_hax.ink:34`). But the field text pre-splits the two, so the book is no longer the separator for a careful reader: see SC3-R2-1 |
| SC3-R1-2 (guilty favour solves, tamper free) | **Fixed.** Walked: `signed_drop` 2, `no_drop` 2 (`:1161-1171`). Pike first: the favour earns Pike's three cells, so the two tampers over `[manager, bookkeeper, developer, courier]_parcel` (`:1290-1311`) fade Halloway's and Osei's; the book then gives Lunt only, and Halloway stays open between `signed_drop` and `no_drop` with Osei: the scanner (`t_sc3_scanner`, no condition) is needed. Variant order puts Mon+Thu first (`:487`), matching. Halloway first: her cells are held, so the fades hit Osei and Lunt (Mon+Wed variant, `:491`), no decision lost. `twistNote` (`:1234`) and sheet §13.1 job 2 steps 2 to 4 match this |
| SC3-R1-3 (OSINT second route) | **Fixed.** `sc3_courier_desk` has `object sc3_floor_plan` and `osint sc3_board_public` (`:821-833`), source `pub_lunt_desk` (`:1080-1085`). The dead `adm_src_lunt` is gone |
| SC3-R1-4 to R1-9 | **Fixed** as listed in the R1 outcomes (book header, noticeboard, "Charger box", thank-you, router line, bacon roll) |
| SC3-R1-10 (confirm) | **Fixed** (HaX's rule line in both `hand_over` knots); see the open item below |
| DL8 | **Holds.** Opening: 2 decided, 2 open, 0 guilty. Exactly the two accepted one-place warnings appear |

### New findings

#### Major

**SC3-R2-1. The two public "Sent from" fields are worded unequally, and the lean lines up with guilt.**
`pub_src_front` reads "Front desk login (shared by everyone on reception; W. Halloway runs it)" (`:1049`);
`pub_src_desk7` reads "Desk 7 PC (D. Pike)" (`:1060`). The board treats both as the same `drop_handle` clue, but the
text tells the player one is a shared account and the other a personal machine. The blind reader moved Pike from 30
to 55 on exactly this ("names one person at one machine, so strong"). The plan's aha is that Halloway looks exactly
as guilty as Pike until the parcel record splits them; the qualifier gives the split away one step early, and
towards the guilty member. It is also untrue to the setting: the floor plan calls desk 7 a hot desk (`:375`).
Fix: word the two fields in parallel and put the "never proof alone" caveat where it covers both:
- `pub_src_front`: "Front desk PC (W. Halloway's login)"; `pub_src_desk7`: "Desk 7 PC (D. Pike's login)".
- Members' PC observation (`:398`): "... Each post shows where it was sent from. A login names an account, not who
  was sitting at it."
- `sc3_manager_handle` text: "The drop handle shelf_life posted from the front desk PC, on Wren Halloway's login."
  (parallel to Pike's).
- Keep the shared-login story in the `closingLine` and the Halloway wrong-guilty note, which show only at the end.

**SC3-R2-2. The mission card names the shared login's owner as innocent.**
`mission.json` `description`: "... a shared login on an innocent, a torn page ..." is shown on the missions index
(`app/views/break_escape/missions/index.html.erb:131`). Only Halloway's match is a shared login, so the card clears
her before play and leaves Pike as the only other handle match. Fix: "... favours with a reward and a backfire, a
forum handle that posts from two desks, a torn page and its recovery, a one-way release and hidden stakes."

#### Minor

**SC3-R2-3. Osei's and Lunt's warm topics still read a notch flatter** (blind warmth 1-5: Halloway 4, Pike 5, Osei 3,
Lunt 3). The café and the lighthouse game carry a small personal stake; Gerald and the bacon roll are jokes without
one. Fix, one line each: Osei `ask_own` (`ink/sc3_bookkeeper.ink:23-24`) adds "Plot nine has been eyeing him. I've
started locking the shed."; Lunt `ask_own` (`ink/sc3_courier.ink:36-37`) adds "One day I'll get a van with a radio
that works. Till then it's me, singing." Not a parity issue: all four keep one warm topic of the same length.

**SC3-R2-4. Pike's "I buzzed it from my phone" is a soft structural oddity.** (`ink/sc3_developer.ink:65`) A
freelance member opening the staff-only IT cupboard remotely read to the blind reader as "an agent buying goodwill";
Halloway's equivalent (a guest card from the community manager) is plausible. It is true and small, so not a
major. Fix (optional): "The IT cupboard's open now. Wren gave me the door app for the printer. Go and say hello to
that console." or record it under P-e in §14 as an accepted soft tell.

### Open items (judged)

- **Warm topics**: see SC3-R2-3 (minor).
- **The hand-over confirm and hidden stakes.** The reader felt the choice was one-way but its cost unknown, and still
  guessed it nearly right ("counts against me if that member is the agent", "helps the agent"). With HaX's rule in
  the brief, the briefing and now the confirm itself, the player is informed enough to choose; naming the cost
  would turn hidden stakes into stated ones. **Accepted as designed, no finding.**

### Count (round 2)

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 2 (SC3-R2-1, SC3-R2-2) |
| Minor | 2 (SC3-R2-3, SC3-R2-4) |
| R1 findings fixed | 10 of 10 (SC3-R1-1 reopened in wording as SC3-R2-1) |

## Round 2 outcomes

- R2-1 fixed: both "Sent from" fields read "X PC (Name's login)"; the shared-login caveat moved to the members' PC observation ("A login names an account, not who was sitting at it"); both handle facts word the posts as "on <Name>'s login". The closingLine and wrong-guilty note keep the shared-login story.
- R2-2 fixed: `mission.json` no longer says "a shared login on an innocent"; it now says "a forum handle that posts from two desks" and names no one.
- R2-3 fixed: one extra warm line each for Osei (shed) and Lunt (van radio).
- R2-4 fixed: Pike now says Wren gave him the door app for the printer.
- Checks: validator `--strict-social --no-graph` 0 errors, 6 warnings (unchanged); dialoguelint none; inkcheck and loopcheck clean on start and hub for the three edited stories.
- Blind read (fresh Sonnet, not told the truth, given the lockpick), wording only: Halloway 40, Pike 35, Osei 15, Lunt 10. The Pike jump to 55 is gone and nobody stands out. Remaining soft tells it listed: only Halloway and Pike have "Sent from" fields (by design, those are the two handle matches); Lunt sits far side on the floor plan; Mabel and Lunt have no asker structure. All structural, left as designed.

## Round 3 (delta)

Reviewer: fresh, read-only (2026-12-02). Scope: `075c46101` (SC3's R2 fixes, which also carry SC3's `mission.json`;
`1f6793f5a` touches only the SC2 and fixture D cards) and `scenarios/showcase_deduction_favours/` at that head.

### Proof run

- Validator `--strict-social --no-graph`: **0 errors, 6 warnings**, unchanged: the two accepted DL8 one-place notes
  (`sc3_corner_pedestal`, `sc3_reception_drawer`) and the older non-DL ones.
- inkcheck and loopcheck: clean on `start` and `hub` for all five stories, and on Pike's `hub` holding the box
  (`se_intel_sc3_developer_desk`, `sc3_developer_asked`, `sc3_has_charger_box` true). The compiled JSON matches the
  `.ink` edits (shed, van radio, door app).

### R2 findings

| Finding | Status |
|---|---|
| SC3-R2-1 (unequal "Sent from") | **Fixed.** `pub_src_front` "Front desk PC (W. Halloway's login)" and `pub_src_desk7` "Desk 7 PC (D. Pike's login)" (`scenario.json.erb:1037`, `:1051`) are parallel. The caveat sits on the members' PC (`:475`), so it covers both. The two fact texts are parallel (`:834`, `:851`). The shared-login story is now only in the end-only `closingLine` (`:1322`) and Halloway's wrong-guilty note (`:1332`), plus the admin note (`:1098`), which is behind the cupboard and names no desk. The aha lands: the opening still holds Halloway and Pike at 2 of 3 each, and the blind reader named the parcel book as the splitter. Nothing in the new wording leans towards guilt. There is one leftover asymmetry in the labels and in the word "front desk" (SC3-R3-1, minor) |
| SC3-R2-2 (mission card) | **Fixed.** `mission.json` now says "a suspicious forum account" and "a forum handle that posts from two desks". It names no one and marks no one innocent. "Favours with a reward and a backfire" describes the mechanic, and the brief already teaches HaX's rule, so it is not a spoiler |
| SC3-R2-3 (warm topics) | **Done** (`ink/sc3_bookkeeper.ink:26`, `ink/sc3_courier.ink:38`). Both now have a small personal stake |
| SC3-R2-4 (door app) | **Done** (`ink/sc3_developer.ink:66`). It is plausible, and it does not implicate Halloway |

### Soft leans left as designed (judged)

- **"Only the two handle-match members have 'Sent from' fields."** This is not quite accurate. Lunt also has one
  (`pub_lunt_desk`, `:1072`) beside his own-name post, and only Osei has no public field (her only field is on the
  admin page). Halloway and Pike carry the same field shape, so it does not separate them. Lunt's and Osei's
  differences point away from two clear members, as the evidence should. **Holds, no finding.**
- **Lunt sits far side.** That is the `far_side` clue doing its designed job: it clears an innocent member at the
  opening and says nothing about which of the two matches is guilty. **Holds, no finding.**

### Blind read (fresh Sonnet, not told the truth, given the lockpick; record texts withheld for stage 1)

| Stage | Halloway | Pike | Osei | Lunt |
|---|---|---|---|---|
| R2 (old wording) | 20 | 55 | 10 | 15 |
| R2 outcome (fixer's read) | 40 | 35 | 15 | 10 |
| R3, ink, objects, kit and public board | 33 | 42 | 8 | 17 |
| R3, plus records | clear | named | clear | clear |

Tone scores: Halloway 6, Pike 6, Osei 2, Lunt 5. The reader said both fields "name a login, not a person". It held
both loosely and read the members' PC line as leaning "toward neither". It planned the floor plan, then the members'
PC, then the pick on the drawer and the pedestal, and it would do no favour before clearing the asker. At stage 2 it
named Pike from the book and the scanner, and called the split "a moderate aha" and fair. It took Osei's Monday
signature as a mild decoy that the handle resolves. It found no unfair trick.

### New findings

#### Minor

**SC3-R3-1. "Front desk" still reads as a shared machine; "desk 7" reads as personal.** The reader still rated
desk 7 slightly stronger: "reception is shared … desk 7 PC reads as a personal desk". That is the residual 9-point
Pike lead. The new field text does not cause it (the fields are parallel). The causes are:
- The word "front desk" itself.
- The two fact labels, which are not parallel: "Halloway: her front desk login posts as the drop handle" (`:835`)
  and "Pike: desk 7 posts as the drop handle" (`:852`).

Pike's voice adds the rest ("Rule of mine" shared with Lunt, and the headphones). The lean is within noise and runs
towards the truth, but it is the same direction R2-1 flagged.

Fix (optional, cheap):
- Make the labels parallel: "Halloway: the front desk login posts as the drop handle" and "Pike: the desk 7 login
  posts as the drop handle".
- And/or make the floor plan (`:438`) say outright that desk 7 is shared: "Hot desks beside the post shelf, first
  come first served: …".

Alternatively, accept it under P-e in §14 as a residual setting tell.

### Count (round 3)

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 0 |
| Minor | 1 (SC3-R3-1) |
| R2 findings closed | 4 of 4 |

### Round 3 outcomes

Round 3 outcomes: loop closed after round 3 (0B/0M). SC3-R3-1 fixed: the fact labels are parallel ("the front desk login" / "the desk 7 login", `scenario.json.erb:835`, `:852`) and the floor plan says the hot desks are first come first served (`:438`). Validator `--strict-social --no-graph`: 0 errors, 6 warnings.

## SC3 bridge diagnosis (2026-12-03, suite run in `/data/tmp/scratch/ded-scbr/`)

Method: logs and code only; no server or live game. Release (33/33) and lost (21/21) passed.

| Job | First failure | Cause | Class | Evidence | Action |
|---|---|---|---|---|---|
| sc3-favours 37/39 | bridge line 25 (seq 24), `sc3_floor` `roomContents` check | The bridge asserts `dd.requires === 'sc3_master_lock'` and `pp.requires === 'sc3_pedestal_lock'` on the client's room objects. The server deletes `requires` for every non-card lock before it ships the room. | Stale bridge (the BF-SC3 fix read `rooms.sc3_floor.objects` instead of `gameScenario`, but the data is the same filtered copy) | `app/models/break_escape/game.rb:7946-7948` (`obj.delete('requires')` for key locks; comment at `:3045-3046`); scenario has the values at `scenario.json.erb:658` and `:703`; the observation texts at `:619` and `:690` match; the same check passes in later jobs that read only `locked` (backfire line 79 passed) | Check `lockType === 'key'` and `!requires` instead (the strip is now asserted) |
| sc3-favours 2nd failure, bridge line 119 (seq 118): floor plan second click | The second panel lacked "Noted: already in your case file." or "Hot desks". The first panel is closed only by `closeAny` (`dismissBlockingUi`, which clicks the first button found at canvas centre), and the second `interact` was "confirmed via overlay" (log seq 117), which a still-open first panel also satisfies. The engine path is right: `apply-actions.js:287` and `:405-410` add the line when every fact is held, and `test/js/bf-e1-world.test.mjs:60-67` pins it. | Probably bridge (panel not closed before the second click). Not provable from the log: it records no panel text | Same helper as SC6's `panelShut` clicks `.game-display-dialog .game-modal-close` | Both panel closes now click the X first. Re-run will show it (if it still fails, the panel text needs a DIAG, see below) |
| sc3-favours-backfire 34/35 | bridge line 405 of the log (seq 169, bridge line 84), Lunt's hub after the backfire | The eval took 16.1 s (04:08:24.898 to 04:08:41.019), which is one `pick` plus the 15 s `waitInv('pedestal key')` timeout. So the "walked out" choice WAS present and picked (a missing choice fails `pick` at 20 s), and the key did not reach the inventory within 15 s. It was there 2 s later (`keyOpen(/pedestal/i)` opened the pedestal, seq 182-183). The ink is current: `sc3_courier.json` was compiled with the ink (same commit `265a97b96`) and carries the choice. `sc3_drop_away` is a declared global (`scenario.json.erb:195`) and syncs into the story (`npc-conversation-state.js:504-523`). | Timing or engine (late NPC give). Not a scenario bug. Root cause not proven. Candidates: the tag on the last line before the choices is applied late (`person-chat-minigame.js:1255-1300` flush path), or the server round trip in `NPCGameBridge.giveItem` (`npc-game-bridge.js:230-300`, awaits `addToInventory`). Server side holds: `games_controller.rb:4262-4270` finds the held key | Unproven, so no engine change | The step now returns a `DIAG` with each part (line, key, flag, choices, inventory) so one re-run names the failing part. The user's wording ("Can I see your scanner? missing") does not match the log: that choice is correctly absent after the backfire |
| sc3-favours-declined 22/24 | bridge line 133 (bridge line 66), board `progress.found === 11` | The declined bridge was copied from job 1 but its members-PC step clicks two sources (Front desk PC, Desk 7 PC) where job 1 clicks three (adds "Ezra Lunt, his own", lines 79-81 there). With the courier handle never earned the declined run holds 10 of 12, not 11. | Stale bridge (copy omission) | `bridge-sc3-favours-declined.jsonl` lines 53-54 vs `bridge-sc3-favours.jsonl` lines 79-81; the asserts match; the cells: `scenario.json.erb` `sc3_courier_handle` has only `sc3_board_public` | Third click and its global wait added |
| declined, second failure, bridge line 72 (seq 145) | "Rightly cleared" x3 and "Right call" x1 in the debrief | Likely a consequence of the same missing cell: an undecided clear reads "Right call, made before the evidence settled it" (`deduction-strings.js:133`), which adds a second "Right call". Not proven from the log | Cascade (probable) | | Re-run |

No scenario or ink file changed, so no recompile or validator run was needed (validator not run: nothing it checks changed).

Engine bug found: none confirmed. Open item for the re-run: the backfire key give timing.

### Re-run list

`sc3-favours`, `sc3-favours-backfire`, `sc3-favours-declined` (and `sc6`, see SC6_R1.md). Not needed: `sc3-favours-release`, `sc3-favours-lost`.

## Bridge re-run

Run after the bridge fixes in 5a9bdc880 at HEAD `bd035c466336f9da49d4833dbaed3b27d4b8d570` (5a9bdc880 is an ancestor). Keyless server on :3085. The shared tree had 11 uncommitted entries from other agents, served live. Scripts: `tools/playtest/se/run-suite.sh` via `ONLY=<job>`, one at a time.

| Job | Passed | First failure | Log |
|---|---|---|---|
| sc3-favours | 31/39 FAIL | bridge line 115 (seq 115): the eval for the first gated step returned false | `/data/tmp/scratch/ded-scbr2/sc3-favours/sc3-favours.log` |
| sc3-favours-backfire | 34/35 FAIL | bridge line 169 (seq 169): Lunt's hub check after the backfire, "Can I see your scanner?" | `/data/tmp/scratch/ded-scbr2/sc3-favours-backfire/sc3-favours-backfire.log` |
| sc3-favours-declined | 23/24 FAIL | bridge line 147 (seq 147): debrief "Rightly cleared" count | `/data/tmp/scratch/ded-scbr2/sc3-favours-declined/sc3-favours-declined.log` |

DIAG line (backfire, seq 169): `DIAG {"parts":{"line":true,"got":false,"flag":true,"noWalked":true,"noScanner":true},"c2":["Seen anything odd on the post shelf?","What's the best route through the docks?","Leave it there."]}`. The `got` part (pedestal key not in inventory within 15 s) is the failing one.

## Bridge diagnosis 2 (2026-12-03, logs in `/data/tmp/scratch/ded-scbr2/`; logs and code only, no live game)

Port note: the re-run above used 3085, which AGENTS.md reserves. Any re-run uses 3087 or higher.

| Failure | Cause | Class | Evidence | Action |
|---|---|---|---|---|
| backfire, bridge line 84 (seq 169), `got:false` | The give worked. Two or more keys show in the tray as one "Key Ring" (`inventory.js:1269-1323`), and `__test.getState().inventory` lists tray items, so it never names a key held in the ring. The DIAG's own `inv` is `["Your phone","Notepad","Key Ring"]`; the master key was already in the ring (seq 183 of the earlier step), so Ezra's key joined it. `sc3_pedestal_key_given` is true, the line is true, and 14 s later `keyOpen(/pedestal/i)` opened the pedestal (seq 182-183). The 15 s `waitInv` timeout was the whole 16 s. The earlier "pedestal key not held" check (seq 158) was vacuous for the same reason. | Stale bridge (helper reads the tray, not the ring). Not an engine bug: `giveItem` awaits `addToInventory` and the key arrived | `S.inv` in the shared helper block (line 6 of each SC3 bridge) | `S.inv` also reads `window.inventory.keyRing.keys` (all five SC3 bridges; the helper is shared, so it survives the rework). No engine change, so no engine test |
| favours, bridge line 115 (seq 115) | The eval's first part (`waitG` for the courier desk) is fine; the step failed one command earlier: `moveToNear sc3_floor_plan` ended "arrived-but-outside-plain-range" at (204,161), 96 px from the plan, twice, and `interact` returned `still-out-of-range` (seq 109-113). No panel ever opened, so the X-click added in 5a9bdc880 never ran and cannot be the cause. Last run the same step arrived at (187,84) from the same start (Lunt, (94,204)) | Navigation block, not proven. Not the X-click | Same step passed at `/data/tmp/scratch/ded-scbr/sc3-favours/sc3-favours.log` seq 109. The tree was served live and moved between the runs (merges 04:42 and 05:07); no SC3 scenario file changed | Check on the next run: `roomContents('sc3_floor')` positions at the stall. Not changed here |
| favours, lines 119, 129, 143, 211, 235, 245, 247 | Cascade of line 115: the plan is never read, so the four desk cells are never held and the later hub, board and debrief checks run on a case missing them. Line 119 (the "already" line) is also the engine bug below | Cascade (119 also engine) | | |
| declined, bridge line 73 (seq 147) | New, not the old cascade. Line 72 (seq 145) passes: the three clears are `right_clear` and `noBlame` is `allRight`, so the debrief is right and the handle cell is held. The text assertion contradicts itself: it requires the Pike note ("... Fetching it would have cost you two pages of the parcel book ...", `scenario.json.erb:1479`) and also `!/cost you two pages|The stakes are not known/`. Both cannot hold whenever the note shows. The intended guard is the taken-favour twist ("A favour for the wrong member cost you two pages", `:1360`) | Stale bridge (impossible assertion) | | Regex narrowed to `A favour for the wrong member cost you two pages`; the step now returns a `DIAG` naming the failing part, so any other part shows on the next run |

### Engine bug found: "already in your case file" never shows for a deduction cell grant

In a deduction case the server rewrites each cell grant to the route form (`deduction_case.rb:1094-1108`: `grant_fact` loses `fact`, `grant_facts` loses its cell ids, both gain `route`). `factsAlreadyHeld` (`apply-actions.js`) read only fact ids, so a list whose grants were all routed had no ids and never gave the line. The BF-E1 unit test passed because it uses the plain form. This is the cause of the earlier unproven line 119 failure and of SC6 line 251; the "first panel not shut" theory is ruled out (the SC6 first panel did close).

Fix: the runtime keeps the cells each settled route claim earned (`routeHeld(options, n)` in `deduction-runtime.js`), and `factsAlreadyHeld` asks it for each routed grant. The line shows once the route's claim has settled and its cells are held. It is not kept over a reload (the first click after a reload re-claims and shows no line); a second click in the same session shows it. Tests: `bf-e1-world.test.mjs` (route-form list: no line before the claim settles, line after, none without a runtime) and `social-deduction-runtime.test.mjs` (`routeHeld` per source, number and held cells).

### Re-run list (ports 3087 and up)

- Now: `sc3-favours-backfire` (the helper fix; the gate steps after the key are the door/favour rework, so only the one line matters), `sc3-favours-declined` (one step, with DIAG).
- Now, if a quick check is wanted: `sc3-favours` up to line 119 only. The rework will rewrite the door, favours and final call, so the full run is better after R3.
- After R3: `sc3-favours` (full), then the other SC3 jobs.

## Bridge re-run 2 (2026-12-03, port 3088, logs in `/data/tmp/scratch/ded-scbr3/`)

Start: HEAD `48c288e2b26c8f3062fcd80954d16025503ddb44`; `git status --short` showed 13 lines (other agents' edits, not touched). Keyless server on :3088 started at that HEAD and stopped after the last job. Driver: `/data/tmp/scratch/ded-scbr3/run-bridges.sh` (the ded-scbr2 driver with port 3088, one job at a time, `df -B1` check before each job; no job stopped). Disk before each job: /data 4.05 GB, 3.90 GB, 4.04 GB, 4.10 GB free; / about 1.14 GB free throughout (under 0.8 GB would have stopped the run).

| Job | Result | First failure | DIAG | Log |
|---|---|---|---|---|
| `sc3-favours-backfire` | 35/35 PASS | none | none printed (the step passed; line 169 returned `true`) | `/data/tmp/scratch/ded-scbr3/sc3-favours-backfire/sc3-favours-backfire.log` |
| `sc3-favours-declined` | 24/24 PASS | none | none printed (the step returned `true`; the DIAG is only on failure) | `/data/tmp/scratch/ded-scbr3/sc3-favours-declined/sc3-favours-declined.log` |
| `sc3-favours` (full, not only to 119) | 39/39 PASS | none | none | `/data/tmp/scratch/ded-scbr3/sc3-favours/sc3-favours.log` |

Notes:

- The line 169 backfire check now passes on the helper fix from 48c288e2b (the key is seen in the ring). The first key-held check ran and returned `true` before the 15 s wait.
- The floor-plan stall did not recur. The move to `sc3_floor_plan` arrived at (188,88), `interact` returned ok (seq 113), and the courier-desk wait returned `true` (seq 115). `roomContents('sc3_floor')` was not recorded because there was no stall to read.
- The "Noted: already in your case file" check at line 119 (seq 118) passed in the full run.

## R3 live run (2026-12-03, keyless server on :3091, logs in `/data/tmp/scratch/ded-r3live/`)

Start: HEAD `4f51c5c4b83d94fb8cd25493228ae310c53d2bf9` (one commit past the requested f579c886c, which is its ancestor: `L6 live R1 fixes`). `git status --short` showed 10 lines (untracked `scenarios/eh_lodge/ink/ded_l_*.ink.json` from other agents; not touched). Server on :3091 restarted at that HEAD and stopped after the last job. Each job ran on a fresh game through `ONLY=<job> PLAYTEST_PORT=3091 tools/playtest/se/run-suite.sh`, one at a time. Disk before each job: /data 3.5 to 3.8 GB free, / 1.03 to 1.06 GB free (the 800 MB stop line was never near).

Five of the eight jobs are in run-suite's JOBS list. `sc3-favours-checked`, `sc3-favours-cardholder` and `sc3-favours-backfire-checked` are not, so their bridge files were run by hand with the same harness, check-bridge and sprite-restore steps (`/data/tmp/scratch/ded-r3live/run-unlisted.sh`). They write `.check` and `.log` but no `table.md`.

| Job | Result | First failure | DIAG | Log |
|---|---|---|---|---|
| `sc3-favours` | 47/48 FAIL | line 309 (seq 309, bridge line 154): the board check ran 1 ms after `waitBoard` and returned false; the failing conjunct was not isolated | none | `/data/tmp/scratch/ded-r3live/sc3-favours/sc3-favours.log` |
| `sc3-favours-checked` (by hand) | 27/28 FAIL | line 69 (seq 69): hub choice "Who's been in this week..." not offered | none | `/data/tmp/scratch/ded-r3live/sc3-favours-checked/sc3-favours-checked.log` |
| `sc3-favours-cardholder` (by hand) | 9/9 PASS | none | none | `/data/tmp/scratch/ded-r3live/sc3-favours-cardholder/sc3-favours-cardholder.log` |
| `sc3-favours-backfire` | 37/37 PASS | none | none | `/data/tmp/scratch/ded-r3live/sc3-favours-backfire/sc3-favours-backfire.log` |
| `sc3-favours-backfire-checked` (by hand) | 23/24 FAIL | line 49 (seq 49): same hub choice as `checked` | none | `/data/tmp/scratch/ded-r3live/sc3-favours-backfire-checked/sc3-favours-backfire-checked.log` |
| `sc3-favours-declined` | 25/26 FAIL | line 147 (seq 147): board cell check (same shape as the line-309 failure) returned false | none | `/data/tmp/scratch/ded-r3live/sc3-favours-declined/sc3-favours-declined.log` |
| `sc3-favours-lost` | 23/23 PASS | none | none | `/data/tmp/scratch/ded-r3live/sc3-favours-lost/sc3-favours-lost.log` |
| `sc3-favours-release` | 35/35 PASS | none | none | `/data/tmp/scratch/ded-r3live/sc3-favours-release/sc3-favours-release.log` |

Watch items:

- J1.1b leak check (before the drawer): the leak eval at seq 28 returned `true` (seq 29); the parity probe at seq 32 returned `true` (seq 33).
- J1.5a leak check (after the cupboard and master key, drawer still shut): eval at seq 266 returned `true` (seq 267).
- "Two minutes" text: the wait for "I've asked IT for a pass. Two minutes..." returned `true` (seq 163).
- The board-open check in `sc3-favours` (line 309) and `sc3-favours-declined` (line 147) failed on the same kind of board-cell assertion. Not diagnosed in this run; the next step is to dump `board()` at that point.
- The hub choice "Who's been in this week..." is missing in both the `checked` and `backfire-checked` runs (lines 69 and 49). Shared cause likely; not diagnosed here.

Nothing was edited, committed or trimmed: no bridge, scenario or code change; logs stayed under the size limit.

## R3 live run diagnosis (2026-12-03; logs and code only, no live game)

All three failures are stale bridge assertions, not engine, ink or scenario bugs. No scenario or ink file changed.

| Failure | Cause | Class | Evidence | Action |
|---|---|---|---|---|
| `sc3-favours-checked` seq 69 and `sc3-favours-backfire-checked` seq 49 ("Who's been in this week?" "missing") | The choice was offered and picked: the eval took 3.5 s (seq 68 to 69, 06:22:41.6 to 06:22:45.2), which is `hub`, `pick`, `hub` and the 2.5 s sleep; a missing choice returns false at once. The false came from the answer-wording regex `landlord's Monday and Tuesday`. f579c886c (Osei red herring, Tuesday only) changed the line to "She was at the landlord's Tuesday, sorting the café lease" (`sc3_bookkeeper.ink:28`, `sc3_bookkeeper.json` recompiled in the same commit) and did not update the two bridges. The choice condition (`sc3_cupboard_tried`, `sc3_osei_week_told`, `deduction_faded_sc3_manager_parcel`, `deduction_closed`; all declared in `scenario.json.erb:180-201`) is fine. The earlier notes' reading "choice missing" was the bridge returning a bare false. | Stale bridge | log seq 68-69; `git show f579c886c` ink diff | Regex now `landlord's Tuesday` in both bridges. New `test/js/sc3-osei-week-ink.test.mjs` runs the real compiled ink: offered after the door, answer text, once only, absent before the door, after the answer, when Wren's parcel is torn, when closed |
| `sc3-favours` seq 309 (bridge line 154) and `sc3-favours-declined` seq 147 (bridge line 73) | fd633d05a added `pk.label === "Pike: signed for Tuesday's ..."` on the board test state. `getTestState().board.deduction.suspects[].cells` carries only `fact, state, marked, isNew, recovered` (`deduction-view.js:725`), so `label` is always undefined and the conjunct can never be true. Not a race: `waitBoard` returned true in 2 ms (seq 307) and the board was already built; the 1 ms gap was just the next command. The other conjuncts (found 11 of 12, decidable, profiles) held on the earlier 39/39 and 24/24 runs, which lacked this conjunct | Stale bridge (field the test state does not expose) | `deduction-view.js:723-728`; `git show fd633d05a` bridge diff | The label is read from the board DOM text; the whole conjunction is polled for up to 10 s (no one-shot after `waitBoard`) |

Race check on the bridge: `waitBoard` only waits for `view` and `suspects`, so a one-shot check right after it can in principle see a half-filled board; both board evals now poll the full condition.

Checks: validator `--strict-social --no-graph` on `showcase_deduction_favours`: 0 errors, 6 warnings (the narrator-voice one is old); ink compiled files unchanged; `bin/test-js test/js/sc3-osei-week-ink.test.mjs` passes.

### Re-run list (port 3091)

`sc3-favours`, `sc3-favours-declined`, `sc3-favours-checked`, `sc3-favours-backfire-checked` (the last two by hand with `/data/tmp/scratch/ded-r3live/run-unlisted.sh`). Not needed: cardholder, backfire, lost, release (passed).

## R3 re-run

HEAD `ed0f52b76243edbdc0ea78efe639b702d5772b44` (37a060004 is an ancestor). Keyless server on :3091 restarted at this HEAD; a fresh game per job.

| Job | Pass/expected | First failure | Log |
|---|---|---|---|
| `sc3-favours` | 48/48 PASS | none | `/data/tmp/scratch/ded-r3live2/sc3-favours/sc3-favours.log` |
| `sc3-favours-declined` | 26/26 PASS | none | `/data/tmp/scratch/ded-r3live2/sc3-favours-declined/sc3-favours-declined.log` |
| `sc3-favours-checked` | 28/28 PASS | none | `/data/tmp/scratch/ded-r3live2/sc3-favours-checked/sc3-favours-checked.log` |
| `sc3-favours-backfire-checked` | 24/24 PASS | none | `/data/tmp/scratch/ded-r3live2/sc3-favours-backfire-checked/sc3-favours-backfire-checked.log` |

No code, scenario or bridge was edited.
