# EH Lodge plan, review round 1

Reviewer: fresh adversarial read-only reviewer, 2026-12-02.
Target: `missions/EH_LODGE_PLAN.md` (draft, commit 4c8b5e7dd).
Bar: a fun, engaging game, not a hard one (sign-off Notes; build brief).

## Findings

Line numbers are `EH_LODGE_PLAN.md` at 4c8b5e7dd. "Plan" alone means `DEDUCTION_IMPLEMENTATION_PLAN.md`.

Overall: the case logic is sound and the shape is right for the user's bar. I checked the truth table
(§4.2) and it holds: Quayle (Sworn and Tidemarked) and Oduya (Scribe) guilty, and the three innocents each
fail on exactly one clause. Each closed area on its own decides three suspects, and every two-area
combination I tried decides four or five, so no single lock is mandatory. The problems are a hand check
that its own lint would reject, a few contradictions in the evidence story, several features the engine
does not have, and more moving parts than a first mission needs.

### Blocker

**B1. The opening rooms decide a guilty suspect three ways, so DL8 fails as designed** (:269-278, with
:215, :219, :225, :250). DL8 counts the start room and every room reachable through open doors (plan
:4460). It counts a phishing or mail route in the room it names (plan :359), and an unlocked container in
an open room as opening. Hargreaves's tote in her coffee window is already counted as opening (:272), so a
needs window cannot be left out for Menon. With that rule:
- *Vestry-handle dusting* (:215, "vestry corridor side", reached from the Great Hall): Quayle `at_vestry`
  plus her shown tattoo makes her **Tidemarked** from the opening rooms.
- *AV laptop in Menon's screen-lock window* (:219, Great Hall; `lockChance 0.3`, so it is open 70 % of the
  time): Menon `in_hall`. The plan's own watch point (:276-278) says that forces Quayle to the vestry by the
  pigeonhole step, so Quayle is guilty.
- *Phishing from the Foyer guest PC* (:225, :250): Oduya's leaf, plus the copier printout (opening), makes
  Oduya **Scribe**.

The hand check gets "1 decided" only by leaving these three out. The real result is up to 3 decided with 2
guilty, which fails `maxGuilty: 0`.
**Fix:** (1) move the print route inside the vestry, for example the Codex lectern or the robing-chest
lid, so the biometric reader gates it; (2) make the AV recording need Menon's password (from his mailbox
after a phish, or a sticky note in the office), not just a screen-lock window; (3) give the phishing route
some preparation from a closed place: Oduya's private address is only on the membership roll (office) or on
a business card in her briefcase. Menon's lure can stay open, because it only grants `online` cells. Then
redo §5.3 with the opening set defined exactly as DL8 defines it, and have the simulator confirm it.
*Alternative (a user call, D16 below):* allow one early guilty (`earlyCollapse.maxGuilty: 1` with a
`_why`), because the AV-laptop pigeonhole is a genuine "feel clever" moment. Even then, the handle and
phishing routes should move.

### Major

**M1. Several beats need runtime re-locking, which the engine does not have** (:72, :313, :430, :431).
The cases: "Gwen locks the hatch when she leaves it", "Cloak hatch locked behind her", "Gwen locks the
cloak hatch for good (… needs a lockpick from then on)", and "the robing chest's code changes". The plan
puts runtime re-locking out of scope (plan :98, §5.6 :2614); `unlock-system.js` only unlocks. A gate door
bars the player completely, so it cannot mean "lockpick only".
**Fix:** keep the hatch locked all the time. Gwen's keys hang on the desk hook only during her tea window
or after "mind the desk". After a wrong call, her ink stops offering the keys (`!eh_circle_warned`), and
the lockpick still works: the authored-gating pattern of §5.6. Drop the code change on the chest. The wrong
call's visible cost is then the clock jump and the lost key route.

**M2. The vestry lock and the door-log lesson contradict each other** (:109, :215, :231, :244). The vestry
is a **biometric** reader, yet the decisive log row says "her **card** opened the vestry at 21:12" and
"her new-member card refused". The anomaly's lesson is "a log records a card, not a person", and the same
log row is then the evidence that Quayle *was* there. Players who learn the lesson will distrust the clue
it gives them.
**Fix:** make the vestry reader biometric and logged to the same controller ("print accepted: H. Quayle",
"print not enrolled: new member"). The lesson becomes "a biometric log names a print, and prints can be
lifted: you just did it". The handle-dusting route goes (see B1). Keep the caretaker's cloned card as the
flagged anomaly on the sea door, which fits "a card is not a person" and needs no other change.

**M3. The 21:12 and 21:13 timing is a gotcha on Quayle's decisive clause** (:28, :128, :168, :215, :231).
Tidemarked says "at the vestry door when it opened at 21:13". The log has Quayle's open at 21:12 and
Hargreaves (innocent) refused at 21:13. A careful reader concludes Hargreaves fits the time and Quayle does
not.
**Fix:** one time throughout. Quayle opens at 21:13 and Hargreaves is refused at 21:14. The slot label and
profile say "around 21:13" or "when the vestry was opened tonight".

**M4. Feed posts are the suspect's own word, which S12 and the README forbid as a clue** (:223, :231,
:234). The README rule (README_scenario_design.md :4577) is: "A suspect's own word never clears them:
alibis and denials come from someone else or from a record." Oduya's "Front row" post is a guilty suspect's
alibi. Hargreaves's "Got lost … creepy door" and "Bought a ward charm" are her own claims. G1 is a separate
problem on top of this.
**Fix (recommend D8 (b)):** feeds carry hints and PIN or OSINT material, not cells. Replace the three feed
routes with records or other people. For Oduya `where`, use the Society's official account live-posting a
front-row photo at 21:13 (a record, not her word) or Kwame. For Hargreaves `where`, use the biometric log
plus Ana or Gwen ("the new girl asked me where the loo was, then came back white as a sheet"). For
Hargreaves's charm, use the tote plus Oduya's sales ledger in the briefcase. That last route also ties the
two "leaf" holders together without making either guilty.

**M5. Locked containers line up with guilt** (:218, :225, :263-265). Quayle's handbag (clasp-locked) and
Oduya's briefcase (locked) are the only locked suspect containers. Menon's bag, Hargreaves's tote and
Wrona's coat are all unlocked. "Which bag is locked?" then answers "who is guilty?", which is the leak
DL32(f) exists to stop.
**Fix:** lock one innocent container and unlock one guilty one. For example: Menon's laptop bag gets a
combination padlock (code from his forum profile or his phone case), and Oduya's briefcase is unlocked
inside the locked cloakroom (the hatch is the gate). Her favour then gives the hatch key rather than the
briefcase key.

**M6. DL14: four of five favour errands lead into the asker's own evidence** (:362-366; plan :968-969
"The errand room should not also hold that suspect's evidence").
- Oduya's errand is literally her briefcase, which holds her leaf and loupe.
- Wrona's tin is in the coat that holds his flask.
- Menon's and Hargreaves's errands are in the office, which holds the key register, the roll and the door
  log.

Each one makes the favour pointless (you see the evidence on the way) and DL14 will warn.
**Fix:** move each errand item away from that suspect's evidence.
- Oduya: "my buyer's envelope is behind the bar; Kwame won't give it to me" (a talk errand).
- Wrona: tobacco tin on the terrace sea-door ledge, behind the sea-door grille, or in Gwen's lost-property
  box.
- Menon: the spare cable is in the vestry cupboard.
- Hargreaves: her notes are in Gwen's confiscated tray at the foyer desk.

Keep one office errand at most, or give it a `_why`.

**M7. "Every wrong call…" promises more than the engine does, and trust leaks the truth** (:40-41,
:381, :430). The server counts `wrongCount` only on `wrong_guilty` (deduction_case.rb:349). Vouching for a
cultist is `missed_guilty`: no clock jump, no escalation. Under `reveal: "now"`, a `trust` verdict tells
the player at once whether that suspect was guilty, which is a free answer about that suspect (paid for
only in the end game).
**Fix:** reword `briefText` and `stakesCostly` to "Every innocent you name warns the circle …". Add a
plain line: "Vouch for a cultist and they walk into the circle." Optionally make `trust` reveal at the end
only. If per-kind reveal does not exist, add it to §15 as a gap. Otherwise accept and state it.

**M8. Mid-case combat in the social hub is a gotcha** (:432, :383). At wrong call 2, robed doormen appear
in the Great Hall, where all five suspects mingle. `ko` is an allowed verdict and "a KO counts as an
accusation", so a stray swing can KO a suspect and record a verdict. The "10-minute warned countdown" has
no stated end, which breaks §10.1's own "never by surprise".
**Fix:** reveal the doormen at the vestry stairs or on the terrace, not the hall. Either suspects leave the
hall when hostiles appear (a mapped bark), or confirm the first-punch warning (§3.8) fires per suspect. State
that the countdown ends in the handler's warned forced-close prompt, not an automatic close. Better still,
drop the countdown (D7 "no time pressure").

**M9. Hargreaves's photocopy is in three places** (:64, :233, :366). She "shows her photocopy proudly", it
is in her tote, and "Siobhan took my photocopy. It's in her office tray". Truth-only fails here: one of the
routes grants something that is not where the plan says it is.
**Fix:** she has her photocopy (show me, and in the tote). Siobhan confiscated her *notebook of
transcriptions*, which is the favour errand. Also relabel the clue "A Codex leaf (or a copy)", or give the
profile text a word on copies, so a pedantic player is not caught out by "holds a leaf".

**M10. The creative walkthrough does not actually settle Menon** (:531-532). By step 6 the player has no
Hargreaves cells (step 6 vouches for her with no evidence) and no Menon `have` cells. The second
`codex_leaf` is unaccounted for, so Menon could still hold it and fit Scribe; "the keys must be his" does
not follow.
**Fix:** add "Hargreaves shows her photocopy" (and the tote, or her feed via M4's replacement) before step
6. Recount: the leaf count is then full, and Menon's two hidden cells must be from {USB, keys}, so he is
clear. Give each walkthrough a cell ledger so the simulator can replay it.

**M11. T1 is a real-time timer that punishes the careful player** (:410). The cost is "~15 real minutes
after the lecture ends" (the lecture's end is never defined) or `gameClock` 22:00. A wrong call jumps the
clock to 22:40 (:431), so the `gameClock` form would fire T1 on the same wrong call, and a timer cannot
read the game clock anyway (G9). This contradicts D7's "no time pressure for careful players" and §14.
**Fix:** drive every tamper by the player. T1 fires on the first wrong call or the first time the player is
caught at a post (`npc_caught_at_post`), and the handler warns about it ("Siobhan's shredding the evening
reports at ten") with a `gameClock` anchor the player can see. Or cut T1 for v1 and keep T2 and T3, both
caused by the player.

**M12. DL7: Wrona's flask has no ungated recovery after T2** (:230, :411). Its routes are the coat (faded
by T2), his favour (gated by `unlockFact` and closed by `lose_ally`) and "Kwame, wary-pressed only" (gated
on wariness, and the press is what fires T2).
**Fix:** add an ungated route. The flask is set down on the terrace bench while he is at the bar (an
opening-room pickup in his `thirst` window). Check that this keeps B1's DL8 fix: Wrona is innocent, so a
`have` cell for him does not force a guilty suspect.

**M13. The unique-item knot gives guilt away to anyone reading the ink** (:395-399). Sigil alone is Sworn,
so the handler's shipped knot "… Quayle has it" with `#verdict:accuse:ded_l_quayle` names a guilty suspect
in plain text. That is worse than fixture A, where the count-1 key is not proof on its own. It falls
within the plan's accepted "ink is served whole" limit (plan :81), but here it is a one-line solution leak.
**Fix:** either put the unique-item choice on a count-1 clue that is not guilt on its own (for example,
make Sworn "sigil **and** `own_name`", so the sigil is "proof with one more look"), or record it in §16 as
an accepted leak and ask the user (D15 below).

**M14. Too much for a first mission** (:610 and the whole). There are 9 NPCs plus 4 hidden hostiles, 8
rooms, 20 cells, 14 clue types, 5 favours, 3 tamper beats, 2 lures, a landing page, a pretext call, an
ops-log, a shredder, biometrics, a combination lock, a boss fight and a BLE scanner. Each is cheap alone,
but together they are a long build and a long first play.
**Fix (cut order, the fun kept):**
1. T1 and Ana (fold Ana into Kwame, D11 (b)).
2. The mid-case doormen and the countdown (M8).
3. Wrona's magnet (m4) and the chest-code change (M1).
4. The BLE scanner, unless it is the only way to find Oduya's phone (D10).
5. "Second press under attack" and "the warden" (m8).

Keep both lures, the pretext call, the ops-log and favours: they are the user's stated loop (S13, S20).

**M15. Oduya's favour reward is a red herring** (:364). "Ravi keeps a backup of the whole forum on his
laptop" is a lead, but Menon's laptop grants only `lodge_keys` (:222). Nothing on it rewards the lead, and
the house rule is no red herrings.
**Fix:** the forum backup on Menon's laptop is a third route to both DeepOne `online` cells (the login log
by device), reached in his screen-lock window or with his password.

### Minor

- **m1** (:218) There is one sigil, but it is both in the handbag and "the brooch pinned to" the robe in
  the chest. Make the handbag hold the sigil ring and the robe hold a name-taped robe with the sigil
  embroidered: two sources of one fact.
- **m2** (:166) "There is only one." in the Sworn text may trip DL10's number heuristic with
  `guiltyCount: null`. The count shows on the board anyway, so drop it or write "The sigil is one of a
  kind."
- **m3** (:307) Lever "Ask Ana to bring the Professor's tea out early" brings tea *to* Quayle, so she stays
  seated by her handbag. Make it "tell her the kettle's on" so she walks to the servery.
- **m4** (:310) Wrona's whisky magnet draws him to the terrace, where he already lives, and he needs no
  window. Cut it.
- **m5** (:411) T2's text says "The cloakroom's been gone through", but its third fact (Quayle's sigil) is
  not in the cloakroom. Either drop the sigil from T2 or make the toast general.
- **m6** (:261 vs :309) "Every suspect `itemsHeld` a phone", yet Oduya's phone sits on the bar shelf. Say
  the shelf phone is a placed `phone_friendface` object and her `itemsHeld` has none, or give every
  suspect the same arrangement (DL32(f)).
- **m7** (:60 vs :307) Quayle "hosts the lecture" but her post is a library armchair. Make her the
  society's chair who introduced the speaker, then retired to the library.
- **m8** (:442-443) "The tide gate needs a second press under attack" and "the warden" are not in §15.
  Add them as gaps or cut them.
- **m9** (:308) The "fuse board in the foyer passage" is not a room on the map. Put it in the Foyer.
- **m10** (:329) Cloning "Quayle's member card" to open the staff office makes no sense. Clone Siobhan's
  card only; Quayle's card has no gate job once M2 makes the vestry biometric.
- **m11** (:486, :488) The phishing lesson is all attacker-side. Add one defender beat: Menon reports the
  second lure to Siobhan (a toast), and a debrief card line ("What would have stopped this: MFA on the
  forum host; not sharing the admin login").
- **m12** (:109, :218) Robing-chest item names ship in room data. Use neutral item names ("Robe") and keep
  the sigil in the withheld `revealsFacts` text.

### The open decisions (§17)

- **D2 (a)** holds. **D3 on** holds. **D4 (a)** holds, but with M7's wording fix. **D6 (a)** holds.
- **D7 (a)** holds, but T1 (M11) and the wrong-2 countdown (M8) break it as drafted.
- **D8:** recommend **(b)** for v1. M4 removes the need for feeds as cells in any case.
- **D10:** keep only if it finds Oduya's phone for the player; otherwise cut.
- **D11:** choose **(b)**, plus M14's cut list. D1, D5, D9, D12, D13 and D14 hold.

Missing decisions:
- **D15** Accept the unique-item ink leak (M13) or change Sworn.
- **D16** `earlyCollapse`: allow one early guilty from a clever pigeonhole (B1 alternative)?
- **D17** Combat in the hall mid-case and accidental KO verdicts (M8).
- **D18** Should tamper beats be timer-driven or only player-caused (M11)?

## Count

| Severity | Count |
|---|---|
| Blocker | 1 |
| Major | 15 |
| Minor | 12 |
| **Total** | **28** |

## Top three "make it more fun"

1. **Catch the shared login live.** While Menon is on stage at the AV desk, a "DeepOne" post appears on
   Tidings (toast). The player who sees that Menon's hands were on the projector, not a phone, has
   *witnessed* the shared-handle lesson. The post's device metadata (DELPHINE-PHONE) is the payoff. It is
   a great "aha" and uses feeds without making them cells.
2. **Reward combined levers.** Ringing Siobhan's phone and tripping the projector within a minute empties
   the office *and* the AV desk together. A wry handler line ("Two birds. Nicely done.") and a short double
   window make the player feel like the heist planner. No new engine, just two levers placed close
   together and the timing measured.
3. **Let the cosmic horror answer the player's progress.** Each right call dims the undercroft's green glow
   on a hall window and quietens the sea sound. Each wrong call adds a wet knocking under the floor and a
   line in the Codex marginalia that was not there before (`textVariants`). Dusting the vestry gets one
   cold bark ("The handle is wet. Seawater."). It costs little and makes the stakes something the player
   can feel and hear.

## Round 1 outcomes

Revision: `EH_LODGE_PLAN.md` rev 1 (commit "EH lodge plan: R1 revision"). Section numbers are rev 1's.

| Finding | Outcome | Where and why |
|---|---|---|
| **B1** early collapse | Fixed | §5.1, §5.3. The vestry print route is the reader's own panel inside the vestry; the AV laptop always needs a password (Menon's bag or Oduya's favour); Oduya's lure needs her address from the membership roll (route `room` = office). Opening set recomputed as DL8 defines it: 2 clear, 0 guilty, 3 open; each closed place checked alone, none decides all. The "one early guilty" alternative is not taken (D16 note only) |
| M1 runtime re-locking | Fixed | §6.1, §7, §10.1. Hatch always locked; Gwen's keys only from her ink while `!eh_circle_warned`; lockpick always works. The chest has no combination, so no code change |
| M2 biometric vs card | Fixed | §3, §5.1, §6.2. Biometric rows read "print accepted / print not enrolled"; lesson is "a print is not a person"; the caretaker's cloned card stays the flagged anomaly |
| M3 21:12 / 21:13 | Fixed | §4, §4.2, §5.1. Quayle 21:13, Hargreaves 21:14; slot and profile say "around 21:13" |
| M4 feeds as the suspect's word | Fixed | §5, §6.3, D8 (b). Feeds give hints and PINs only; replacements are witnesses and timestamped phone photos (records) |
| M5 locks line up with guilt | Fixed | §5.2, §2.2. All five bags have the same lock; phones on the shelf are one guilty, one innocent |
| M6 favour errands into own evidence | Fixed | §7. All five errand items in the cloakroom, which holds no evidence |
| M7 "every wrong call" overpromises | Fixed | §1, §4.3, §10. Text says "every innocent you name"; vouching for a cultist hastens through the shared `onMissedGuilty` list; counting it as an escalation rung is gap G10 / D19 (recommend not for v1); trust's instant reveal accepted (G11) |
| M8 mid-case combat in the hall | Fixed | §2.3, §8.1, §10, D17. No hostiles mid-case; doormen only at close on the vestry stairs; KO stays a verdict (DL11) behind the per-suspect first-punch warning; countdown cut |
| M9 photocopy in three places | Fixed | §4.1, §7. She keeps her photocopy; Siobhan confiscated her notebook (the errand); clue label "A Codex leaf (or a copy of one)" |
| M10 creative walkthrough does not settle Menon | Fixed | §13. Every walkthrough has a cell ledger; Menon is cleared by count only when sigil, both leaves and the flask are placed |
| M11 real-time tamper timer | Fixed | §9, D18. T1 cut; tampering only on a pressed witness's report or a wrong call |
| M12 flask with no ungated recovery | Fixed | §5.1, §9. The terrace-bench pickup is ungated and survives T1 |
| M13 sigil knot names a cultist | Fixed | §8.3, D15. One template for all five, gated by a server-written holder global (G12 fallback: five booleans) |
| M14 too much | Fixed | §18 and throughout. The cut order applied: Ana and T1, mid-case doormen and countdown, magnet and chest code, BLE scanner, second press and warden; also 3 clue types and the key register. 17 cells, 40 routes plus 5 favours, 9 NPCs. Both lures, the pretext call, the ops-log and favours kept |
| M15 Oduya's reward a red herring | Fixed | §7. Her reward is Menon's laptop password, which opens the AV laptop and clears him (used in §13.3) |
| m1 one sigil in two places | Fixed | §5.1. A ring in the handbag, the embroidered robe in the chest |
| m2 "There is only one." | Fixed | §4.2. Dropped |
| m3 tea lever direction | Fixed | §6.1. Kwame puts the kettle on; she walks to the bar |
| m4 Wrona's magnet | Fixed (cut) | §18; his lever is the harbour-office call |
| m5 T2 text vs sigil | Fixed | §9. General toast |
| m6 phones | Fixed | §5.2. Two placed phone objects; `itemsHeld` is a member card only |
| m7 Quayle hosts but sits in the library | Fixed | §2.1. Chair who introduced the speaker |
| m8 second press and warden | Fixed (cut) | §10.2, §18 |
| m9 fuse board location | Fixed | §3. In the Foyer |
| m10 cloning Quayle's card | Fixed | §6.2. Siobhan's card only |
| m11 no defender beat | Fixed | §6.3, §12. Menon reports the lure; debrief card on MFA and shared logins |
| m12 item names ship | Fixed | §5.2, §8.3. "Ring", "Robe"; meaning only in withheld text |
| Fun 1 shared login live | Used | §13.2, §14, O-route on Oduya's DeepOne cell |
| Fun 2 combined levers | Used | §14 (bark depends on G13; the double window works regardless) |
| Fun 3 horror answers progress | Used | §14, on server counts via `textVariants` (ambient and lighting only if they exist, G13) |
| D15 to D18 | Added | §17, with D19 (missed calls on the escalation ladder) |

Also applied (orchestrator rule after R1): **mechanics parity**, §2.2. Every suspect has the same beats,
influence, wary path, one witness topic about them, one bag with the same lock, one window and one lever,
one cloakroom favour; allowed differences are listed and none lines up with guilt.

## Round 2

Reviewer: fresh adversarial read-only reviewer, 2026-12-02. Target: `EH_LODGE_PLAN.md` rev 1 (commit
f1316d53e). Line numbers below are rev 1's. Bar unchanged: fun, engaging and fair, not hard.

Overall: rev 1 is a real improvement. The opening rooms now decide no cultist, the case is smaller, and the
parity table is the right tool. What is left is one parity break the table misses (the two phones), the
"hasten" signal resting on a clock feature that does not work the way the plan assumes, a phishing lure
that earns nothing, an end-game door the lockpick can open, and a run of small consistency fixes.

### R1 findings: status

| Finding | Status | Note |
|---|---|---|
| B1 | **Holds** | Hand-checked again against DL8's own definition (plan :4262-4305): 11 opening facts, 2 clear, 0 guilty, 3 open; passes with no `allowEarly`. Two conditions keep it true: N6 (the keypad code) and the `!eh_circle_warned` gate on Gwen's keys (a gated `#give_item` is not "given freely", plan :4285). The §5.3 single-place table has one wrong row (n1) |
| M1 | Holds | |
| M2 | Holds, with a residue | The lesson "a print is not a person" still sits next to the print row the case trusts. See n6 for a cheap fix that turns it into a moment |
| M3 | Holds, with a residue | 21:13 and 21:14 are consistent. Two witness lines still use chimes (Kwame "when the clock chimed", Gwen "the quarter-past chime"), and no chime falls at 21:13 (n4) |
| M4 | Holds | The wording at :220 now contradicts the show-me and O routes (n7) |
| M5 | **Partly** | The bags are fixed. The phones are not: N1 |
| M6 | Holds | Oduya's backfire text puts a leaf in the cloakroom (n9) |
| M7 | Holds | |
| M8 | Holds | |
| M9 | Holds | |
| M10 | Holds | Ledgers check out (13.1: 17 cells, 16 held; 13.2: Menon cleared by count). One nit, n11 |
| M11 | Holds | |
| M12 | Holds | |
| M13 | Holds | G12 is answered yes below, so the string form works and the boolean fallback is not needed |
| M14 | Holds for the case; the end game is still a build | The case is about right for a first mission now. G5 (boss art and an area attack, needing approval) is the largest single item left; see n12 (missing D20) |
| M15 | Holds | |
| m1 to m12 | Hold | m1: the two sigil routes are now one system twice (n3). m6: see N1 |
| Fun 1 to 3 | Used | Fun 3's sound half needs a change of form (G13 below) |

### Engine questions settled

**G12: can `onEarn` write a string value? Yes.** `onEarn` runs only `set_global` actions
(`app/models/break_escape/deduction_case.rb:85-96`), and the runner writes `action['value']` as given
(`deduction_case.rb:518-520` → `write_server_globals!`, `app/models/break_escape/wearables.rb:136-139`). The
schema leaves `value` free (`scripts/scenario-schema.json:1191`, `x-free-data`); DL14 only requires the key
to be declared (`scripts/validate_social/deduction.rb:1067-1074`). The written global goes back to the
browser as `serverGlobals` (`app/models/break_escape/game.rb:258-261`) and through `writeGlobal` into ink and
listeners (`public/break_escape/js/main.js:163`). `onEarn` stays server-side. Declare
`lodge_sigil_holder` as `""`; `deduction_verdict_<s>` defaults to `''` (`deduction.rb:476`), so §8.3's
`== ""` test is right. Drop the five-boolean fallback from §8.3 and G12 from §15.

**G2: can the SE mail client offer a lure only once an address is known? Yes, two ways.**
(1) A mail contact with `revealedBy: "<global>"` is left out of the To list and the contacts panel until
that global is true (`public/break_escape/js/minigames/mail-client/mail-data.js:58-71`, used by the
composer at `mail-client-minigame.js:643`; schema `scenario-schema.json:1892`). (2) A target's
`requiresIntelToAttempt` blocks the send with a neutral line until the fact is held
(`public/break_escape/js/systems/phish-rules.js:631-655`, linted at `scripts/validate_social/mail.rb:681-684`).
Use (1) for "offered only once known", with (2) as a belt. Have the roll's reading grant the intel fact
whose global (`se_intel_oduya_address`) is the `revealedBy`. DL8 still needs the route's `room:
lodge_office` with a `_why`, because DL8 infers no room for `mail` (plan :4238-4245). The gap closes; no
P13 engine work is needed, only the pattern and a showcase.

**G13: ambient or lighting change on a global, and an "NPC back at post" event.**
- *Lighting on a global: yes.* Room `variants` and per-object `emitters` variants take a `condition` in
  globalVars syntax (`public/break_escape/js/systems/lighting.js:26-39`), and they are checked again on a
  timer (`lighting.js:805-821` room, `:939-949` emitters). Comparisons work
  (`public/break_escape/js/utils/conditional-text.js:48-62`), so the hall window's green glow can step down
  on `globalVars.deduction_right >= 1`, `>= 2`. A one-off brownout is the `lighting_dip` action
  (`public/break_escape/js/systems/apply-actions.js:619-625`), and a top-level trigger can fire it on
  `global_variable_changed:deduction_wrong_calls` (triggers take any event name and a condition:
  `public/break_escape/js/systems/scenario-triggers.js:103-150`).
- *Ambient sound on a global: no, the gap stands.* A room's `ambientSound` is fixed
  (`public/break_escape/js/systems/ambient-choice.js:18-30`), room tone has no global keying
  (`office-room-tone.js`), and `applyActions` has no play-sound action (list at `apply-actions.js:186-212`).
  What exists is a **music** playlist switch on `global_variable_changed:<var>`
  (`public/break_escape/js/music/scenario-music-events.js:9-13`). For v1, do "the sea quietens" and "wet
  knocking" as a music-layer change on `deduction_right` and `deduction_wrong_calls`, plus a `lighting_dip`
  and a `hint` line ("Something knocks, under the floor."). Otherwise cut the sound half.
- *"NPC back at post": yes.* The needs system emits `npc_left_post:<id>` (`npc-needs.js:3405-3416`, with
  `expectedAwayMs`) and `npc_returned_post:<id>` (`npc-needs.js:1580-1586`, `:3677`). Two birds is three
  triggers: on `npc_left_post:ded_l_secretary` set `lodge_siobhan_away` true (`once: false`); on
  `npc_returned_post:ded_l_secretary` set it false; on `npc_left_post:ded_l_menon` with condition
  `globalVars.lodge_siobhan_away` run the handler's line (a `hint` or a phone message). **Caveat:**
  `_leavePost` fires only for a needs job (`npc-needs.js:3406`), so the phone-ring and projector levers must
  be needs jobs or magnets, not scripted walks. State that in §6.1.

### New findings

#### Major

**N1. The two phones break parity, and the break lines up with guilt** (:130, :273-274, :327-329, :347).
Both phones sit on the bar shelf. Oduya's post is the bar stool next to it, so her phone is guarded and
opens in her window. Hargreaves's post is the library desk, so her phone is never guarded, at any time.
With one phone each way, "the guarded phone is the cultist's" holds exactly: the kind of structural tell
§2.2 forbids. The lockout rule "until the owner next leaves it" also means nothing for a phone whose owner
is never there.
**Fix:** each phone charges beside its owner's post and opens in that owner's window: Oduya's on the bar
shelf by her stool, Hargreaves's on the library desk by her tote. Both then work the same way (same PIN
shape, same lockout, same window). Add "phone beside its owner's post" to the §2.2 table.

**N2. "Hasten" rests on a clock that cannot do what §10.1 says** (:38, :451-454, D7).
`gameClock` anchors are **absolute times, forward only**. Each one jumps the clock *to* its time the first
time its condition holds, never back (`public/break_escape/js/systems/game-clock.js:15-21`). So:
- "clock anchor +30 min" (:454) cannot be written;
- `eh_tide_trusted` is one boolean, so a second vouched cultist adds nothing;
- at `rate: 1` from 21:30, a careful player is past 22:40 after 70 minutes, and a wrong call after that
  jumps nowhere. The "phone clock jumps" feeling (:451) is then silent, for exactly the patient player.
**Fix:** make the tide itself the visible signal. A tide board in the foyer (`textVariants` on server
counts: "Low water 23:50" → "23:10" → "22:40") and the handler's line carry the hasten. The clock anchors
become absolute times on count conditions, ordered so that later rungs are later:
`globalVars.deduction_missed >= 1`, `deduction_wrong_calls >= 1`, `>= 2`. These counts are written at
each verdict under `reveal: "now"` (:443-444). Drop "+30 min" and the `eh_tide_trusted` boolean. D7's text
should say "a tide board and the handler", not "clock jumps".

**N3. Menon's lure earns nothing, and the vestry print hunt has no source** (:238, :260-263, :342).
Menon's lure grants only `posts_as_deepone`, which "show me", Siobhan and the printout already give from
the opening rooms. That makes the costliest piece of v1 (a lure and a landing page, written on opus48 under
CVP) pure flavour, and a player who works it out feels cheated. Separately, nothing tells the player whose
prints the vestry reader accepts (Quayle, Menon, Siobhan). Kwame "points out glasses to dust" (:100), but
which glasses, and why those?
**Fix:** one fix serves both. Menon's mailbox holds the reader vendor's "enrolment confirmed" email listing
the three enrolled members. That is a hint, not a cell and not a code, so DL8 does not move. Kwame's
dusting tip names all three glasses alike (sherry glass, coffee cup, Siobhan's mug), so the tip itself
leans on no one. The phish then pays off with "now I know whose print to lift", and the defender beat
(m11) stays.

**N4. The sea door and the vestry stairs can be lockpicked unless the plan says otherwise** (:119, :131,
:135, :404-405). The player carries a lockpick, and "a lockpick opens every key lock" (plan :4276-4280).
If either door is built as a key lock, the player walks into the undercroft mid-case, into hidden hostiles
and the end game.
**Fix:** state both as the plan's NPC-only pattern: an RFID door whose `requires` names a card that exists
nowhere in the scenario, opened only by the close's `#unlock_door` (the stairs; the sea door when
`eh_by_sea`). Add both to §3's table.

#### Minor

- **n1** (:295) The §5.3 office row is wrong. Oduya's mail route has `room: lodge_office` (:242), so the
  office alone gives her leaf too: Quayle guilty (Tidemarked), **Oduya guilty** (Scribe), Wrona and
  Hargreaves clear, and Menon open ({sigil, keys} over Quayle's second `have` and Menon's). That is four
  decided, not three, so there is no DL8 warning, but the simulator will disagree with the table. Fix the
  row. Accept it as pacing: the office is the strong room, and the fast route goes there.
- **n2** (:345, :347, :374) The keypad code is "the founding year" of the Society, and Oduya's PIN is "her
  shop's founding year". Two founding years invite confusion. Worse, a society's founding year is what a
  lodge prints on its notice board or a foundation plaque. If it appears in the text of any loose object
  in an opening room, it counts as "given freely" (plan :4291-4296), the office opens from the start, and
  DL8 fails (the office decides four). **Fix:** make the keypad code something no one can guess (for
  example Siobhan's daughter's birthday, given only by the pretext call or Menon). Add to §5.3: "the
  keypad code appears in no opening-room text, and the pretext call's code line is gated on the pretext
  passing". Give Oduya's PIN another source word.
- **n3** (:236, :251) Quayle's sigil now has two routes in one system (C handbag, C robing chest) plus
  her favour, the same shape as Wrona's flask. The exception sentence names only the flask. Add the sigil
  with a `_why`. Any device route for the sigil outside the vestry would let one place decide all five
  (§5.3's own rule), so accept the shape rather than add a route.
- **n4** (:240, :243, :247) Time words in the evidence. Oduya's door-log row is "in 21:05" with no out,
  yet she is on a bar stool at 21:30, so a careful reader cannot place her in the hall at 21:13. Give her
  "in 21:05, out 21:25" (the lecture break). Kwame's "when the clock chimed" and Gwen's "quarter-past
  chime" point to 21:15, not 21:13. Use "just after ten past, when the tide bell rang" in both, and say
  once in the brief that the tide bell rang at 21:13.
- **n5** (:374) Menon's favour reward (the keypad code) is nearly always redundant. His `unlockFact` is
  `where`, which comes from the office door log, unless the player used the AV laptop. **Fix:** reward a
  print hint ("Kwame never washes my cup till closing; my print's on the vestry reader"), or keep the code
  and note that it serves only the AV-laptop path.
- **n6** (:256-258, :343) The lesson "a print is not a person" sits next to the 21:13 print row the case
  trusts. Make it a moment: when the player opens the vestry with a lifted print, the panel adds a live row
  under the victim's name ("print accepted: R. Menon, 21:52"), with a handler line: "That's you, under his
  name. Which is why the 21:13 row is only half the story without the tattoo." This needs no engine work
  if the panel text is a `textVariants` value keyed on the biometric unlock's global.
- **n7** (:220) "A suspect's own claim or post never grants" contradicts Oduya's show-me (her DeepOne
  posts) and the O routes that read own-name posts. Reword it: "what a post *says* never grants; that a
  post exists under a handle, with its metadata, is a record".
- **n8** (:432-433, :348) T2's surviving route for Menon's keys is the AV laptop, whose password is on a
  card in his laptop bag, the place T2 just emptied. State that the tamper takes only the keys item, and
  that the password card stays. Otherwise the only way left is Oduya's favour, which backfires.
- **n9** (:375, :366) Oduya's backfire says "the envelope held the leaf the rite reads from". That
  contradicts the briefcase and the insurer's note ("leaf 213 travels with you tonight"), and the
  cloakroom "holds no evidence". Make it "the envelope was the buyer's cash; with it in hand she slips down
  to the vestry: one more voice at the rite".
- **n10** (:63, :373) Quayle's look includes "cane with a silver head", but her cane is the errand item
  left with Gwen. Drop the cane from her look ("walks stiffly; her cane is with Gwen"), or make the errand
  her coat.
- **n11** (:529) Step 5 lists "Q, M, O, W where", but W's `where` was held at step 4. The count (14) is
  right; the label is not.
- **n12** (§17) The decision table is hard to decide from the page alone. D4 says "with the M7 wording", D9
  "(G4)", D14 "(Q11)", D16 "(B1)", and D17 "(5 DL11 warnings)" are review shorthand. Give each one a plain
  line on what the owner gets, either way. A decision is missing: **D20 the manifestation**, (a) new
  boss art plus an area attack (G5, needs approval) or (b) reuse existing hostile sprites at scaled HP,
  with the "dread wave" as a `lighting_dip` and a line. Recommend (b) for v1, so the end game does not
  wait on art.
- **n13** (:469, :477) A solved case gets "a short victory lap" against a low-HP manifestation: the best
  play gets the flattest finale. Keep it short, but make it the most spectacular: the circle is short of
  voices, the rite falters on screen (`lighting_dip`, the Codex marginalia line), and the tide gate is the
  climax, not a mop-up.
- **n14** (:100, :432) T1 fires on "Kwame or Gwen" reaching `reports`, but §2.3 makes only Kwame
  pressable. Say whether Gwen can be pressed. If she can, her keys route and her press both bite on her;
  check that this is intended.
- **n15** (:278) "The witnesses" in the opening places includes Siobhan, whose post is the closed office.
  By DL8 her topics are not opening facts (plan :4291-4296's opening-room NPC rule). It is harmless here,
  because both of her cells have other opening routes. Say "Gwen and Kwame" so the simulator's expectation
  matches.

### Fairness walks (hand-checked)

- **Every cell has two routes through different systems**, except Wrona's flask and Quayle's sigil (C and
  C, plus the favour; n3). Each cell also has a route outside the four T1/T2 tamper lists, or an ungated
  survivor (T1: bench, robe, phone and mailbox, photocopy; T2: AV laptop with n8, selfie, vestry panel).
- **A cultist, Oduya, in full.** `where`: door log (office; n4 fixes its times) or the phone selfie. `online`:
  show-me, Siobhan, the printout or the live post. `have`: the briefcase, the phone note, or the mailbox
  after the roll gives her address. **Scribe** follows from DeepOne plus the leaf. Fair, and the shared
  handle (Menon) stops DeepOne alone proving anything.
- **An innocent, Menon, in full.** `online`: DeepOne (opening). `have`: the keys from his bag or the AV
  laptop, or by count once the sigil, both leaves and the flask are placed. `where`: the door log or the AV
  recording. Every profile fails on a clause the player can see: no leaf, no tattoo, no sigil. Fair,
  and the count route is the "clever, not lucky" moment.
- **Parity row by row** (§2.2): ink beats, influence, wary path, one witness topic each, one bag each with
  one cell inside, one lever each, one cloakroom favour each, same verdict routes. All hold except the
  phones (N1). Needs *counts* differ (Menon 3, Oduya and Hargreaves 2, Quayle and Wrona 1). This does not
  line up with guilt, but the table's "one natural needs rhythm" wording should say "one or more needs; one
  window that takes them from their bag". Favour `unlockFact` slots are mixed as stated. Vestry enrolment
  (Quayle guilty, Menon innocent, Siobhan a witness) is mixed.

### Fun

- **Scope:** right for a first mission now: 17 cells, a 20-minute fast route, and every system the user
  named. The one build that does not earn its cost is Menon's lure (N3, fixed cheaply). The end-game art
  (n12, D20) is the only item that could hold up v1.
- **Dead time:** low. Every window has a lever, nothing is on a timer, and the nudge marks progress. Two
  risks: the phone lockout "until the owner next leaves it" (fine once N1 gives each phone an owner
  nearby, since the lever then reopens it), and a player who misses the live DeepOne post. That post is
  bonus only, because the printout carries the same fact.
- **Does the end game feel earned?** Mostly. Counts, favours and rewards visibly shape what waits below.
  Two gaps: the hasten signal (N2) is the player's main feedback on a wrong call, and today it can be
  silent; and the solved finale is the flattest (n13).

### Count, round 2

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 4 (N1 to N4) |
| Minor | 15 (n1 to n15) |
| **Total new** | **19** |
| R1 findings | 27 hold, 1 partly (M5, carried as N1) |

## Round 2 outcomes

Revision: `EH_LODGE_PLAN.md` rev 2 (commit "EH lodge plan: R2 revision"). Section numbers are rev 2's.

| Finding | Outcome | Where and why |
|---|---|---|
| **N1** phones break parity | Fixed | §2.2, §3, §5.2, §6.1. Each phone charges beside its owner's post (Oduya's bar shelf by her stool, Hargreaves's library desk) and opens in that owner's window; same PIN shape, tries and lockout; new "Phone, if placed" parity row |
| **N2** hasten on a clock that cannot jump | Fixed | §1, §10.1, §17 D7. No clock anchors; the foyer tide board's `textVariants` read `deduction_wrong_calls` and `deduction_missed` (`&&` combinations, first match) as a water level; handler line per rung, and on every vouched cultist by a trigger on `global_variable_changed:deduction_missed`. "+30 min" and `eh_tide_trusted` dropped |
| **N3** Menon's lure earns nothing; no print source | Fixed | §5.1, §6.2, §13.2. His mailbox holds the reader's enrolment list (Quayle, Menon, Siobhan), a hint; Kwame names all three glasses alike |
| **N4** stairs and sea door lockpickable | Fixed | §3, §8.2. Undercroft and a new sea-steps room are NPC-only RFID (`lodge_rite_seal`, `lodge_sea_seal`, no such card anywhere), fixture A's sanctum pattern; only the close's unlock lines open them |
| G12 string value | Applied | §8.3, §15. String global only; boolean fallback dropped |
| G2 lure gated on an address | Applied | §5.1, §15. `revealedBy: "se_intel_oduya_address"` on the contact, `requiresIntelToAttempt` as a belt, route `room: lodge_office` with `_why` |
| G13 lighting, sound, back-at-post | Applied | §6.1, §14, §15. Lighting `variants` and `lighting_dip` used; every lever is a needs job or magnet so `npc_left_post`/`npc_returned_post` fire; two birds is three triggers. Ambient sound out of v1, listed as G14 with a `play_sound` action recommended for later |
| n1 office row | Fixed | §5.3. Office decides four (both cultists), Menon open by one cell; accepted as pacing, with condition 6 guarding the margin |
| n2 founding years | Fixed | §5.2, §5.3 conditions 1 and 2, §6.2. Keypad code is Siobhan's own, only on the gated pretext line; no founding year anywhere; Oduya's PIN is her shop's anniversary date; no PIN appears as digits |
| n3 sigil route shape | Fixed | §5.1. Named beside the flask as a C-and-C exception with `_why` |
| n4 time words | Fixed | §1, §4, §5.1. Oduya in 21:05, out 21:25; the tide bell rang at 21:13, used by Kwame, Gwen and the profile |
| n5 Menon's reward redundant | Fixed | §7. His reward is a print hint (his cup); keypad code no longer from him |
| n6 print lesson next to the trusted row | Fixed | §6.2. Live panel row under the lifted print's name, one variant per enrolled member, and a handler line pointing at the two-sign rule |
| n7 "own post never grants" | Fixed | §5. "What a post says never grants; that a post exists under a handle, with its metadata, is a record" |
| n8 T2 vs the password card | Fixed | §9, §13.3. T2 removes only the keys item; the card stays |
| n9 Oduya's backfire | Fixed | §7. `eh_buyer_paid`: the buyer's cash, one more voice at the rite |
| n10 Quayle's cane | Fixed | §2.1. "Walks stiffly (her cane is with Gwen)" |
| n11 step 5 label | Fixed | §13.1. "Q, M, O where" |
| n12 decisions table | Fixed | §17 rewritten: plain question, options, recommendation and why for D1, D2, D4, D6, D7, D12, D15, D16, D17, D19 and new D20 (end-game art, recommend reuse); D3, D5, D8 to D11, D13, D14, D18 moved to "Settled" |
| n13 flat solved finale | Fixed | §10.2, §11, §14. A solved case gets the spectacle: empty places, the rite faltering, the remaining robes fleeing, the tide gate as climax; no grind |
| n14 Gwen pressable? | Fixed | §2.3, §9. Only Kwame can be pressed; T1 fires on his report |
| n15 Siobhan in the opening set | Fixed | §2.3, §5.3. Opening NPCs are Gwen, Kwame and the five suspects |
| DL8 recheck | Passes | §5.3. 11 opening facts: 2 clear, 0 guilty, 3 open; each closed place alone decides at most 4; seven build conditions recorded |

## Round 3

Reviewer: fresh adversarial read-only reviewer, 2026-12-02. Target: `EH_LODGE_PLAN.md` rev 2 (commit
9d537aa02). Line numbers below are rev 2's. Bar unchanged: fun, engaging and fair, not hard.

Overall: the R2 fixes hold on paper, and the case logic (truth table, DL8 opening set, single-place table)
is right. Rev 2's new weak point is the machinery around the case: the close's door unlocks rest on a
handler form the validator rejects and the server cannot find; the office's "RFID or keypad" is one lock
the server cannot check two ways; and several levers name "a job" the needs system has no way to start.
Each has a cheap fix below. The planner's three doubts are settled in "Doubts settled".

### R2 findings: status

| Finding | Status | Note |
|---|---|---|
| N1 phones | **Holds**, with a residue | Each phone sits by its owner. But "three tries, lockout until the owner next leaves their post" (:89, :305-306) is not an engine feature (r1) |
| N2 hasten | **Holds**, with a residue | The count-to-trigger path works (Doubt 3a). The vouch trigger also fires at the close and needs `once: false` written (r4) |
| N3 Menon's lure | Holds | The enrolment list is a hint, DL8 unmoved |
| N4 NPC-only doors | Holds | The close that opens them does not (B1) |
| G2, G12, G13 | Hold | G13's levers: see M2 |
| n1 | Holds | Office decides four, Menon open by one cell; re-walked below |
| n2 | **Holds, but re-homed** | The keypad it guards cannot sit on the office door (M1); condition 1 moves with it |
| n3, n4, n5, n7 to n15 | Hold | |
| n6 live print row | **Partly** | One trigger cannot write "the owner's id": `set_global` writes a fixed value (`apply-actions.js:274-284`). Write one trigger per enrolled owner (r3) |
| DL8 recheck | Holds | 11 opening facts, 2 clear, 0 guilty, 3 open; re-walked by hand against `deduction.rb:1975-2196`. Two modelling traps below (Doubt 1, r5) |

### Doubts settled

**Doubt 1: the PIN loophole. Accept a controlled early lead; do not change the phones' clues.**

*The walk, in DL8's own sets.* A phone is a locked object in an opening room. Its PIN is not "a code given
freely" (`code_given?`, `deduction.rb:2067-2073`; `code_in?` matches the digit string only, `:1936-1938`),
so DL8 counts it as closed, like the bags. If the phones counted as open (a careful player reads the date
on Tidings in the library):
- Hargreaves's phone adds nothing: her `where` (Gwen) and leaf (show me) are already opening facts.
- Oduya's phone adds her `where` (hall, from the selfie) and her leaf (the insurer's note). With DeepOne
  (opening) that is **Scribe: Oduya guilty**. `where` left: {vestry 1, hall 1} for Quayle and Menon;
  `have` left: {sigil, keys} for Quayle's second cell and Menon's. Quayle innocent (hall, keys) with Menon
  guilty (vestry, sigil → Sworn) is consistent, and so is the reverse, so **both stay open**.
- Result: 3 decided (Oduya guilty, Wrona and Hargreaves clear), 2 open. Under DL8 that would be an ERROR
  (`maxGuilty` 0) and a `minOpen` ERROR (2 < 3). In play it is exactly the "Oduya's phone" row of §5.3's
  single-place table (:347), and the same size as "Oduya's briefcase" (:346).

*Judgement.* This is not a new collapse. The lockpick is a start item and opens Oduya's briefcase in her
first window, also from minute one, and gives the same verdict. DL8's "opening" means "no lock beaten",
and a PIN worked out from a post is a lock beaten by skill, as the lockpick is. Working a PIN out from a
post is the OSINT lesson (§12, Privacy). Taking the leaf off the phone would protect a property the bags
already lack, and would make the phone the one device that pays nothing decisive.

*Recommendation.* Accept the controlled early lead: one cultist, never more, from any one lock. Keep the
phones' clues. Then:
1. Reword condition 2 (:361-362) to say what it is for: it keeps the PIN a puzzle and keeps DL8's model
   honest (a literal PIN would make DL8 count the phone open and fail). It is not what keeps the case open.
2. Note in §5.3 and D16 that "the opening rooms decide no cultist" holds, and that any one lock (a bag or a
   phone) can name one cultist early, by design.
3. Note a second PIN source the plan misses: the player carries a fingerprint kit, and dusting a PIN pad
   returns the PIN's digits, unordered (`pin-minigame.js:18-23`). With a 4-digit date that leaves at most 24
   orders. That is fine (it is another skill route), but say so, and see r1 on the lockout.

**Doubt 2: the vestry unlocking at the close through "Go below". Not enforceable as written; fix it with
the server's `onClose`.** (Finding B1.)
- A top-level `phoneNPCs` entry is a validator ERROR ("Phone NPCs should be defined in
  'rooms/{room_id}/npcs[]'", `scripts/validate_scenario.rb:4685-4691`; schema: "Legacy and wrong",
  `scenario-schema.json:1159`).
- A top-level `npcs` entry passes the validator, but the server never finds it: `validate_npc_unlock` looks
  up `scenario_npc_records`, which is room NPCs plus headless email records only (`game.rb:5719-5726`,
  `:5768-5785`). Every `#unlock_door` from that handler is refused, so "Go below" opens nothing and the
  player is shut out of the end game.
- With the handler in a room's `npcs` (`npcType: "phone"`, the start room: the foyer), DL8 reads its free
  lines (`npc_unlocks?`, `deduction.rb:2076-2085`; `free_lines` with `STRICT`, `:1906-1917`). A "Go below"
  choice reached with no condition is free, so the vestry becomes an opening room, the robe and panel make
  Quayle guilty from the start, and DL8 fails. It is only safe if the choice carries a condition.
- And it is not safe on the server either way: `validate_npc_unlock` checks "encountered" and `unlockable`,
  never whether the case is closed (`game.rb:5729-5741`). A forged NPC unlock opens the vestry or the
  undercroft mid-case (best effort, S7).

**Fix (recommended).** Put the unlocks in `stakes.onClose`, which the server runs only at the close:
`unlock_door` is a server action there (`deduction_case.rb:511-536`, `unlock_room!`). So:
`onClose: [unlock_door lodge_vestry, unlock_door lodge_undercroft, unlock_door lodge_sea_steps with
condition: "eh_sea_door_known"]`. The forced close at three wrong calls then opens the same doors with no
extra ink. Take all three rooms out of the handler's `unlockable`, so no NPC route can open them. The
handler (a phone NPC in the foyer's `npcs`) keeps "Go below" as `#verdict_close` only. Set `eh_by_sea`
from a `room_entered`-style trigger on the sea steps, not on the close line, so its value never races the
close. One validator change goes with it: `beyond_close` (`deduction.rb:2201-2221`) counts an
`unlock_door` as beyond the close only when it shares an ink line or an action list with `verdict_close`.
It should also count `stakes.onClose`, or DL6 treats the undercroft as reachable mid-case. Condition 5
becomes "no NPC lists the vestry, sea steps or undercroft in `unlockable`, and they unlock only from
`onClose`": one line to lint.

**Doubt 3: engine questions.**

*(a) Can a server-written count drive a top-level trigger? Yes.* The verdict answer's `serverGlobals`
(`deduction_case.rb:357-360` writes the three counts under `reveal: "now"`) go through
`api-client.js:129-130` → `state-sync.js:372-391` (`applyServerWrites` calls `this.writeGlobal`, set to
the shared writer at `main.js:164`; the counts are not in `SERVER_OWNED_GLOBALS`, `state-sync.js:94`) →
`global-writer.js:146-197`, which emits `global_variable_changed:<name>` when the value changes (:193-197)
→ `scenario-triggers.js:136-151` subscribes each trigger's `on` and runs `handle` (:103-131), checking its
`condition` against the globals. Four caveats for the build:
1. `once` defaults to true (`scenario-triggers.js:108`). A trigger meant to fire on every vouched cultist
   or every wrong call must say `once: false`.
2. It fires on a change only. DL13 makes the counts start at 0 once anything reads them
   (`deduction.rb:491-503`), so the first right call (writing 0 again) fires nothing. Good; keep them
   declared.
3. It also fires at the close: the close stores every unnamed suspect as `clear`/`none`
   (`deduction_case.rb:393`), so an unnamed cultist becomes `missed_guilty` and disclosure rewrites the
   counts (`:683-691`). See r4.
4. Triggers arm on `game_loaded` (`scenario-triggers.js:133-156`); a reload restores the counts without a
   change, so nothing replays. Good.

*(b) Can the office take both RFID and a keypad? No.* (Finding M1.) The client reads a per-door
`doors[]` entry's `lockType` before the room's (`doors.js:493-526`), but the server checks the room's one
lock: `validate_unlock` reads `room['lockType']` and refuses a method that does not match it
(`game.rb:5254-5275`, `UNLOCK_METHODS_BY_LOCK_TYPE` at `:5138-5154`: `rfid` takes only `rfid`, `pin` only
`pin`). The secret-leak validator warns on exactly this ("the player sees one lock and the server checks
another", `validate_secret_leaks.rb:698-735`). The office has one connection (the foyer), so a second
door is not available either.

### New findings

#### Blocker

**B1. The close's door unlocks cannot work as condition 5 describes** (:108, :365-367, :479-490).
Detail and fix under Doubt 2: a top-level handler is a validator error (`phoneNPCs`) or invisible to the
server (`npcs`); a room handler with a free "Go below" fails DL8; the server never checks the close.
**Fix:** unlock the vestry, undercroft and sea steps from `stakes.onClose`; remove them from every
`unlockable`; the handler lives in the foyer's `npcs` as a phone NPC; one `beyond_close` change in the
validator. Rewrite condition 5 and §8.2.

#### Major

**M1. "RFID or keypad" on the office is one lock the server checks one way** (:143, :322, :358-360,
:414; Doubt 3b). **Fix:** keep the office door RFID (Siobhan's card id). Move the keypad to a **key safe on
the foyer wall** (a `pin`-locked container) holding a spare staff card whose `card_id` is the office's
`requires`. The pretext call gives the safe's code, the card opens the door: both routes stay, one lock
each. DL8 then checks condition 1 by itself (the safe is a container in an opening room; its code must not
be given freely, `deduction.rb:2067-2073`), and condition 4's rule extends to the spare card (no loose
copy). Update §3's table, §6.2 and §13.

**M2. Several levers name "a job" the needs system cannot be told to start** (:388-401, :674-679). The
needs system takes the player's influence through a few inputs only: a dropped magnet
(`item_dropped:*`), a desk phone ringing, a door opening, and a global change that switches a source on
(`npc-needs.js:6360-6381`, `onGlobalChanged` :887-909); no `applyActions` type sends an NPC on a job
(action list in `apply-actions.js`). And a desk phone is **answered in place**: "the owner idle at its desk
answers without moving; away it misses the call" (`scenario-schema.json:6497`; `npc-needs.js:4774-4787`).
So "Ring her desk phone … she walks out to see who rang" (:399) keeps Siobhan at her desk; the office never
empties; **two birds** (fun 2) never fires. "A job at the fuse board", "a job at the foyer phone", "a job
at the stacks" and Kwame's kettle (:394-398) name no mechanism either. Oduya's catalogue magnet is the one
lever that matches the engine as written.
**Fix:** for every lever, name the engine input and its file:line in §6.1, and check each with a needs
trace (mission-office-life's live proof). The workable forms: a magnet the player places (the catalogue;
a fresh pot of tea for Quayle and Siobhan, set down by the player or Kwame), a source switched by a
global (the fuse board's `set_global` turns the AV desk's power `offWhen`, if Menon's walk to it can be
made a need), or the desk-phone colleague pattern (`answersPhones`: a ringing phone with its owner away is
claimed by a colleague who walks to it, `npc-needs.js:4776-4797`; ring the **foyer** phone while Gwen is
on her tea run and Siobhan comes out to answer it). Where none fits, either a small engine addition (one
`npc_job` action, "send this NPC to this object as a needs job", which would fire `npc_left_post`) with
approval, or swap the lever for a magnet. Two birds then pairs whichever two levers really empty the office
and the AV desk.

#### Minor

- **r1** (:89, :305-306) "Three tries, then a lockout until the owner next leaves their post" is not in
  the engine: the PIN pad counts attempts per opening of the pad, and reopening it starts again
  (`pin-minigame.js:4-6`, :107-109, :928-940); nothing resets a lock on `npc_left_post`. With the dust
  digits (Doubt 1, point 3) a wrong guess is cheap. **Fix:** drop the lockout claim from §2.2 and §5.2;
  keep `maxAttempts: 3` per opening (the same for both phones). The window is the soft one every bag has:
  the owner catches you (`npc_caught_at_post`, −15, wary).
- **r2** (:305-307) "Posted 9 June" gives 0906 or 0609. Three tries per opening covers both, but a careful
  player should not have to guess the date order. **Fix:** the lock screen hint reads "day and month" (DDMM)
  on both phones alike; this does not leak the PIN.
- **r3** (:420-424) n6's live row needs one trigger per enrolled owner, each with
  `where: { targetId: "lodge_vestry", result: "accepted", owner: "<name>" }` (`biometric_scan` payload,
  `fingerprint-reader-minigame.js:238-243`; `matchesWhere`, `scenario-triggers.js:23-30`), each writing
  its fixed id. Three triggers, written alike, so nothing points at anyone.
- **r4** (:555) The vouch line ("Whoever you just spoke for went straight to the vestry") fires at the
  close too, whenever a cultist was left unnamed (Doubt 3a, caveat 3). A `!deduction_closed` condition does
  not help: disclosure writes the counts before `deduction_closed` in the same hash (`deduction_case.rb:686-689`),
  so the event fires first. **Fix:** send the line from `stakes.onMissedGuilty` with `at: "verdict"`
  (server-run, only at a verdict, `deduction_case.rb:642-656`). It is also the S7 shape. The `lighting_dip`
  trigger on `deduction_wrong_calls` is safe (the close never adds a wrong call); the `deduction_right`
  glow and music steps will jump at the close for unnamed innocents, which is fine at that moment.
- **r5** (:252-268, :324) A DL8 trap for the build. DL8 encloses a route's source only by its *parents*
  (`closed_container` starts at the parent, `deduction.rb:1960-1969`; `route_place`, :2088-2099). A route
  whose source is the locked phone or the AV laptop **itself** counts as open, so the phone rows would land
  in the opening set and DL8 would fail (Doubt 1's walk), tempting a builder to reach for `allowEarly`.
  **Fix:** the clue items (the selfie, the insurer's note, the recording, the key-safe app) sit in the
  device's `contents`, and the route names the item. Better, a validator fix: let `closed_container`
  include the source object's own lock.
- **r6** (:753-757, :788-792) Two §17 entries do not stand on the page alone. **D2** ties two separate
  settings together: option (b) says "two of them" *and* "answered only at the end". Telling the count and
  revealing at once are independent; the real reason for (a) is that a stated count plus an instant answer
  clears the rest the moment the player names two cultists. Say that, or offer three options. **D16**'s
  "the clever count still exists, behind the AV laptop's password" is obscure and not quite true (§13.2
  clears Menon by count after the vestry and the phone, no laptop). Reword: "What you reach without
  beating a lock clears two innocents and names no cultist. Beating any one lock (a bag, a phone) can name
  one cultist." (Doubt 1.)

### The seven build conditions (§5.3): checkable?

| # | Checkable by | Recommendation |
|---|---|---|
| 1 Keypad code | DL8 itself (`code_given?`) once the keypad is the foyer key safe (M1): a free line or loose text with the code makes the safe and so the office opening, and DL8 errors | No new lint. Checklist: the pretext line's condition is the pretext passing |
| 2 PIN digits | DL8 itself (`code_in?`) | No new lint; reword its purpose (Doubt 1) |
| 3 Gwen's keys | DL8 itself (`freely_given` with `STRICT`, `deduction.rb:2041-2051`; loose items, `:2023-2039`) | No new lint |
| 4 Vestry `requires` | DL8 itself (`lock_open?`, `:2053-2064`) | No new lint; extend to the spare card (M1) |
| 5 Close unlocks | Not as written (B1) | **New lint:** a room unlocked by `stakes.onClose` must appear in no NPC's `unlockable` and in no ink `#unlock_door`; plus the `beyond_close` change |
| 6 Sigil and keys not in the office; no place places two of the trio | DL8's one-place ⚠ fires exactly when this breaks (the office would then decide all five) | **Promote** for this mission: the build checklist treats any DL8 ⚠ as a stop, or add an opt-in `earlyCollapse.onePlace: "error"` |
| 7 No witness on Q, M, O `where`; hints grant nothing | Partly: every grant needs a declared route, so a stray grant shows in the route table | Checklist: the simulator asserts the opening set is exactly §5.3's 11 facts; npc-dialog-review checks the hint lines carry no `#grant_fact` |

Lint changes worth making, in order: r5's `closed_container` (a real validator bug that hides closed
devices), B1's `beyond_close` and `unlockable` rule, and the opt-in one-place error.

### §17: can the owner decide from the page?

D1, D4, D6, D7, D12, D15, D17, D19 and D20 can be decided from the page, with sound recommendations. D6's
option (c) "Both" has no line on what it adds; one sentence would do. D2 and D16 need rewording (r6). No
decision is missing; Doubt 1 (accept the phones' early lead) is a reviewer's call, not the owner's, but it
belongs in D16's text.

### Fun

- **The tide board.** Good: a physical, glanceable object that reads the server's counts and never
  contradicts the clock. It lives in the foyer, so the handler's line is what the player actually feels;
  keep both. A small win: the vestry stairs' sign (already planned) and the hall window glow make three
  places, so the player sees the tide without walking back.
- **The levers.** The best idea in the plan and the user's main ask, but M2 means most are not built yet.
  Two or three real levers that work beat seven that do not; the patient route (natural needs) still
  opens every window.
- **The finale.** The solved finale (n13) is right: spectacle, no grind. The worse cases keep a fight
  shaped by the player's calls. Fine.
- **Scope for a first mission.** Heavy but defensible as the showcase the user asked for (S10): 9 NPCs, 17
  cells, 40 routes, 7 levers, 2 lures, 2 tampers, 3 end-game variants. If the build runs long, cut in this
  order: the live DeepOne post (fun 1; the printout carries the fact), the sea door and sea steps (a room,
  a favour reward and an ordering hazard for one first-strike bonus), then two birds. Keep the phones, the
  phish payoff and the tide board: they are the user's named loop (S20).

### Count, round 3

| Severity | Count |
|---|---|
| Blocker | 1 (B1) |
| Major | 2 (M1, M2) |
| Minor | 6 (r1 to r6) |
| **Total new** | **9** |
| R2 findings | 15 hold, 3 hold with a residue (N1, N2, n2), 1 partly (n6) |
| Planner's doubts | 1: accept the early lead (no change to clues); 2: not enforceable, use `onClose`; 3a: yes; 3b: no |

## Round 3 outcomes

Revision: `EH_LODGE_PLAN.md` rev 3 (commit "EH lodge plan: R3 revision"). Section numbers are rev 3's.

| Finding | Outcome | Where and why |
|---|---|---|
| **B1** close unlocks | Fixed as proposed | §8.2. Vestry, undercroft and (on `eh_sea_door_known`) sea steps unlock from `stakes.onClose` (`deduction_case.rb:514-536`); no NPC lists them in `unlockable`, no ink `#unlock_door`. Handler is a phone NPC in the foyer's `npcs`, "Go below" is `#verdict_close` only; `eh_by_sea` from a `room_entered:lodge_sea_steps` trigger. §15 G15 (`beyond_close` reads `onClose`, one line) and G16 (server does not check closure before an NPC unlock: engine question, not this plan) |
| **M1** office two locks | Fixed as proposed | §3, §6.2, §6.3, §13.1. Office is RFID only (`lodge_office_card`); a `pin` key safe on the foyer wall holds a spare card with that `card_id`; the pretext call to Siobhan's desk line (a foyer phone NPC) gives the safe's code on a gated line. Conditions 1 and 4 extended |
| **M2** levers with no mechanism | Fixed, one pattern for all | §6.1. Every suspect and Siobhan: a tagged item the player drops in their notice room, carried to an `accepts` object in another room (`interests` carry: `npc-needs.js:460-471`, `:3477-3495`; `npc_left_post` from `_leavePost`, `:3639-3652`; shipped in `test_needs_sims`). One shape keeps parity by construction. Each lever has a one-line play check (trace, 20 s to leave, 25 s away, ±25 % across suspects); magnet fallback. Desk-phone and fuse-board levers cut (§18). Note: the reviewer's colleague-answers-the-foyer-phone variant also fails, since `_claimAnswerer` takes only a colleague homed in the phone's room (`npc-needs.js:5088`). Gwen's lever stays ink (keys) with her natural tea run as the hatch window |
| r1 lockout | Fixed | §2.2, §5.2. No lockout; `maxAttempts: 3` per opening; owner-catch is the soft window. Dust route noted (`pin-minigame.js:19-23`) |
| r2 date order | Fixed | §2.2, §5.2. Both lock screens: "PIN: day and month" (DDMM) |
| r3 live print row | Fixed | §6.2. Three `biometric_scan` triggers, one per enrolled owner, each a fixed `set_global` |
| r4 vouch line at close | Fixed | §10.1. From `stakes.onMissedGuilty`, `at: "verdict"`; every count trigger says `once: false` |
| r5 DL8 device trap | Fixed in layout; bug queued | §5.1, §5.3, §15 X11. Device clues in `contents`, routes name the item; never `allowEarly` |
| r6 D2, D16 | Reworded | §17. D2 separates "state the number" from "answer at once" with three options and the real reason; D16 states the early lead in plain words; D6 (c) says what it adds |
| Doubt 1 | Accepted | §5.3 "controlled early lead", condition 2's purpose reworded, D16, §16 |
| Doubt 3a | Applied | §10.1, §14. `once: false` on count triggers |
| Build conditions | Marked | §5.3 table: 1 to 4 DL8 today; 5 new lint X12 (plus G15); 6 DL8 ⚠ as a stop for this mission; 7 simulator and npc-dialog-review |
| DL8 recheck | Passes | §5.3. Rev 3 moves (onClose, foyer phone NPCs, key safe, lever props, device `contents`) add no opening fact: 11 facts, 2 clear, 0 guilty, 3 open. The hand check treats locked devices as closed; the built DL8 agrees only through the `contents` layout until X11 lands |

## Round 4

Reviewer: fresh adversarial read-only reviewer, 2026-12-02. Target: `EH_LODGE_PLAN.md` rev 3 (commit
1f30ddf7c). Line numbers below are rev 3's. Bar unchanged: fun, engaging and fair, not hard.

Overall: the case logic is sound and the R3 fixes are the right shapes. Rev 3's new problems are two
engine facts the plan states without checking: the sea-steps unlock's `condition` is not in the grammar
the server reads, so Wrona's favour reward silently does nothing; and `phone_friendface` cannot be a
PIN-locked container. The lever loop works on the engine as built, but nothing ships that proves a carry
**to another room**, and a drop nobody picks up gives the player no feedback at all. Each has a cheap fix.

### R3 findings: status

| Finding | Status | Note |
|---|---|---|
| **B1** close unlocks | **Holds on the server**, with two residues | `unlock_door` is a server action in `run_deduction_actions!` (`deduction_case.rb:535-536`, `unlock_room!` at `game.rb:150-156`); a per-action `condition` is read at :521. But the sea-steps condition as written never holds (N1), and `onClose` runs at the debrief's Finish, not at "Go below" (n1) |
| **M1** office two locks | **Holds** | The server matches an rfid `requires` by **card id**, not by object: `rfid_requires_card` intersects `requires` with every inventory keycard's `card_id` (`game.rb:4521-4547`, `held_keycard_ref_ids` :4553-4565), and a clone counts by the same id (`held_rfid_cards`, :4450-4466). Two keycards with one `card_id` both open the door. The validator warns only on duplicate **object** ids (`validate_scenario.rb:9395`), so the spare needs its own object id and nothing else. E4's "you went in on the secretary's card" reads true for either route |
| **M2** levers | **Holds on the engine; the proof is overstated** | Mechanism confirmed below (M2 answers). New gaps: no cross-room carry ships (n2), the ±25 % check fails by layout (n3), and a failed drop is silent (N3) |
| r1, r2, r3, r4, r6 | Hold | |
| r5 device `contents` | **Holds only for a container type the phone is not** | See N2. X11 is in flight in the worktree (uncommitted: `closed_device`, `DEVICE_TYPES = %w[phone pc laptop tablet workstation]`, `scripts/validate_social/deduction.rb:2088-2098`); `phone_friendface` is not in that list |
| Doubts 1, 3a | Hold | |
| DL8 recheck | **Confirmed** (below) | |

### Answers to the round-4 questions

**B1: can `onClose` unlock rooms, conditionally, on the server? Yes, both.** `finish_deduction_case!`
(`deduction_case.rb:477-509`) runs `plan[:on_close]` through `run_deduction_actions!` once the Finish is
settled (token `close`); each action's `condition` is evaluated against the server's globals first (:521),
and `unlock_door` writes `unlockedRooms` and returns a client effect (:535-536). `eh_sea_door_known` is set
by Wrona's favour reward, which also runs through `run_deduction_actions!` (:467), so the server holds it.
Two catches: the condition string (N1) and the timing (n1).

**M1: a second card with the same id? Yes** (table above). No engine or validator change.

**M2: will an NPC reliably notice a dropped tagged item and carry it to another room?**
- *Notice.* Yes, at once. An idle NPC runs `_select` every 250 ms tick (`NEEDS_TICK_MS`, `npc-needs.js:24`;
  `_tickNpc` :1676-1678, no wait unless it backed off). The item counts when it carries the NPC's tag, is
  `pickable`, lies in a `noticeRooms` room (default: the NPC's home room) and within `noticeRadius`
  (default 24 tiles, :107) of where the NPC **stands** (:3477-3486). An interest beats any need whose score
  is lower than its weight (:1888-1893), so weight 3 or more wins over everything short of a starved need.
- *Carry.* `_carryCandidate` then needs a free, leash-permitted `accepts` object it can path to; it prefers
  the NPC's **own** `needsHome` if that accepts the tag (:3488-3493), else the nearest reachable. A carry is a
  job, so `_leavePost` fires `npc_left_post` (:3639-3652; `_atOwnPost` exempts only use and visit jobs) and
  the walk home fires `npc_returned_post` (`_advanceJob`, around :3911).
- *How long.* Not measured anywhere. Default walk speed is 80 px/s, 2.5 tiles a second (`speedFor`,
  :6229-6234). A one-room carry (library → hall → library) is roughly 15 to 25 s away from the post; a
  two-room carry (bar → hall → library and back) roughly 25 to 40 s. Start latency is under a second if the
  NPC is idle, or the rest of its current job if not. Fair, if the play check confirms the numbers.
- *Silent failures.* Yes, five, none of which tells the player anything (N3): the NPC is in a conversation
  with the player (frozen, :1550-1560; the carry waits until the player walks off); the item went into a
  receptacle (`item_dropped` with `into` is ignored, :6692); the `accepts` object is in use (`_free`;
  the hall lectern, if the lecture has a speaker using it, never accepts); the target room is outside the
  leash or the path is blocked (the carry is simply not a candidate, and the NPC backs off); or the item
  was dropped outside the notice room. A magnet has `magnet_unreachable` (:969-972); a carry has no
  equivalent event.
- *Repeatable.* Yes, and the plan should say so: a delivered item is barred to NPCs only
  (`_npcPlacedBy`, :5668); the player can take it back, and a drop makes a fresh sprite
  (`item-drop.js:1-20`), so the lever works again.
- *What ships.* `test_needs_sims` carries the parcel to Amara's **own desk in the same room** (her
  `needsHome` `amara_pc` is the `accepts` object, scenario :206 and :574), so the home-object preference
  picks it. Nothing ships that walks a carry through a door to another room (n2).

**Can `phone_friendface` hold `contents` behind a PIN? No** (N2). Use a plain `phone` object; then the
build does not need to wait for X11.

**DL8 hand check: confirmed.** Opening rooms foyer, hall, bar, terrace, library. Opening facts 11: Quayle
tattoo and own_name; Menon DeepOne; Oduya DeepOne; Wrona terrace, not_on_forum, tattoo, flask; Hargreaves
vestry, own_name, leaf. Hargreaves (vestry, own name, leaf; no tattoo, no DeepOne, no sigil) and Wrona
(terrace, so Tidemarked fails; no sigil; not on the forum) are clear. Left: `where` {vestry, hall, hall}
for Quayle, Menon and Oduya; `have` {sigil, leaf, keys} for Quayle's second cell, Menon's and Oduya's.
Quayle is innocent only with hall and keys or leaf; Menon and Oduya are innocent only with the keys; each
has a consistent guilty and a consistent innocent completion. **2 decided, 0 guilty, 3 open =
ceil(0.5 × 5): passes, at the margin.** Rev 3's moves add nothing: the handler and the desk line grant no
fact; the desk line's code line is gated (if the pretext's pass knot were an entry knot, `entry_knots`,
`deduction.rb:1885-1896`, would make it free and DL8 would **error**, so a mistake there is loud, not
silent); the key safe is a `pin` container whose code is not given freely; the lever props carry no
`revealsFacts`.

### New findings

#### Major

**N1. The sea-steps unlock's condition is not in the grammar, so it never runs** (:585). The server reads
an action's `condition` with `ActionCondition` (`lib/break_escape/action_condition.rb:6-15`): every term
must be `globalVars.name`, `!globalVars.name` or a comparison on `globalVars.name`, and a malformed
condition is **false** (:47-52). `"eh_sea_door_known"` is malformed, so the sea steps never open, Wrona's
favour reward (the sea door, §7) is a promise the game breaks, and the handler's line "Tomasz's sea door
will be open" is false. Neither validator catches it: `check_action_conditions` walks only
`actions triggerOnInteract onConfirm completionActions flagRewards` (`validate_scenario.rb:7406`), and the
deduction lints check well-formedness only on debrief notes (`deduction.rb:1206-1212`). The same trap waits
in §10.2 (:684), where `deduction_wrong_calls == 0` uses `==`, which the grammar does not have.
**Fix:** write `"condition": "globalVars.eh_sea_door_known"`, and in §10.2 write every `onClose` condition in
the grammar (`globalVars.deduction_wrong_calls === 0 && globalVars.deduction_missed >= 1`). Queue a lint
(**X13**): DL14 runs `ActionCondition.well_formed?` and the declared-global check over every action in
`named_lists` (`deduction.rb:1014-1027`), the same two checks `dl14_notes` already makes.

**N2. `phone_friendface` cannot be a PIN-locked container** (:313; §5.1's device `contents`). A Friendface
phone is an inventory item that opens the feed at its owner's profile (`friendface-phone.js:1-12`). Placed
`takeable`, a click picks it up and skips its lock (`interactions.js:1286-1300`: only `mail_terminal` is
sent to the unlock first) and then opens the feed, never its `contents`. Placed not takeable, the starter
registry opens the feed (`interactions.js:1559-1574`, `minigame-registry.js:35`) before the container and
lock branch is reached (:1957), and the server refuses a phone the player does not hold
(`friendface-phone.js:8`). Either way the PIN pad and the selfie, insurer's note, door photo and photocopy
photo are unreachable, and X11's device list does not include the type. **Fix:** make both phones type
`phone`, not takeable, `locked: true`, `lockType: "pin"`, with the clue items in `contents` and no
`phoneId`, `npcIds`, `text` or `voice` (so the phone-chat branch at `interactions.js:1999-2005` never
applies). The generic container branch (:1957) sends it to `handleUnlock`, the PIN pad and the container
view; the server strips a locked container's contents until it is opened; and `phone` is in X11's
`DEVICE_TYPES`, so the layout and the fixed DL8 agree. The build need not wait for X11. Only if the owner
wants the open phone to show the owner's Friendface feed as well is an engine change needed (a lock check
ahead of the registry branch for a placed `phone_friendface`); that is not needed for this case.

**N3. A drop that does nothing is silent, and this is the mission's core loop** (§6.1, :444-480). Five ways
a lever fails without a sign (M2 answers). A player who drops the catalogue in the bar and sees nothing
happen will not know whether they put it in the wrong place, chose the wrong person or hit a bug, and will
stop using the one tool the user asked for. **Fix, three cheap parts, the same for every NPC:**
1. Each lever item's `observations` names who it is for and where it belongs ("The Society's first-edition
   catalogue. It belongs in the library display case; Mrs Oduya was asking after it."). The player then
   knows the notice room (the owner's room) and the destination.
2. An `eventMappings` bark on `npc_picked_up:<item>` (emitted at `npc-needs.js:3894`), one line per NPC of
   the same length ("Oh, that shouldn't be lying about. I'll put it back."): the player sees the lever take.
3. Check the `accepts` objects can never be busy: no NPC `use`s the lectern, the signing table, the door
   table, the display case, the AV cupboard or the notice board.
The play check (:470-480) adds one line per lever: drop the item with the player standing in conversation
range and confirm the carry starts once they step away.

#### Minor

- **n1** (:577) "`stakes.onClose` runs only at the close" is loose. It runs at the debrief's **Finish**, and
  only when the Finish is settled (`deduction_case.rb:497-505`). That matches §11's order (debrief, then
  below), but two build checks follow: `lodge_case_solved` must not be a `missionConclusion` task and no
  `onClose` `set_global` may start the credits, or Finish raises the engine's ending warning
  (`deduction-runtime.js:841-848`) and the end game is skipped; and if a task refuses, Finish is unsettled,
  the doors stay shut and the player sees "stopped" (`toastFinishStopped`). **Fix:** reword §8.2 to "at
  Finish, after the debrief", and add both checks to §5.3's condition 5.
- **n2** (:451) "The pattern ships in `test_needs_sims`" overstates it: the shipped carry ends at the
  NPC's own desk in the same room. **Fix:** say so, and make the first needs slice of the build a single
  cross-room carry (Menon's clicker, hall to foyer) with a needs trace before the other five are written.
- **n3** (:470-472) "The five suspects' measured absences sit within ±25 % of each other" will fail by the
  map: Quayle, Menon and Hargreaves carry one room over, Oduya and Wrona two. It is not a leak (one guilty
  and one innocent each way), but the check as written stops the build. **Fix:** either set each `accepts`
  object so every round trip crosses the same number of doors (for example Quayle's lectern and
  Hargreaves's signing table at the far end of the hall, Menon's cupboard at the far side of the foyer),
  or change the check to "every absence at least 25 s; the guilty pair's times fall inside the innocents'
  range".
- **n4** (:142, :130) If the lecture has a speaker NPC at the lectern, the lectern is in use and never
  `accepts` Quayle's notes (N3 part 3). Put the `accepts` on a side table by the lectern.
- **n5** (§6.1) Say the lever is repeatable (the player can take a delivered item back and drop it again)
  so a botched first window is never the end of that route. It also answers "nothing punishes patience".

### Fun: one lever shape for everyone

One shape is right for parity, but six identical "drop a thing, they walk off" beats will feel samey by the
fourth. Variety that keeps parity, cheapest first:
1. **Pairs, not one combo.** Generalise "two birds" to any two suspects who share a room: the bar
   (Oduya and Wrona) and the library (Quayle and Hargreaves) can each be emptied at once with two drops, and
   the office plus the AV desk stays the showpiece. Same three-trigger pattern per pair; the handler's line
   is the same for each. Pairs mix guilt (one guilty and one innocent at the bar and in the library), so
   nothing leans.
2. **Two ways to place the item, for every lever.** Carry it yourself, or hand it to Gwen or Kwame ("Could
   you see Captain Wrona gets this?") and they drop it in the notice room on their next round (a `#give_item`
   to a witness who then walks it there is ink plus one carry; if that is too much, the hand-over can simply
   place the item in the room through an existing ink action). The social route reads differently from the
   sneaky one and teaches pretexting gently.
3. **Reactions with character.** The pickup bark (N3) written in each voice: Quayle sniffs at the notes,
   Wrona grumbles about tide tables, Hargreaves is thrilled by the book. Same count and length, different
   colour; the loop feels like people, not a mechanism.
4. **A second, shared lever class for all five:** a magnet every suspect's needs answer (tea for some, the
   terrace brazier for the pipe and fresh-air smokers), so the patient player has a broadcast lever that pulls
   whoever is ready, against the carry's targeted pull. Keep it the declared fallback (:476-479) and make it
   visible in play, not only on failure.

### §17: can the owner decide from the page?

Yes, for every listed decision. D2 and D16 now stand alone; D6 (c) says what it adds. N2 is a build fact,
not an owner's choice, unless the owner wants the open phones to show the Friendface feed (then it is an
engine change to approve; one line under D16 or a new D21 would make that visible). The lever variety above
is the designer's call; if the plan adopts idea 2, add it to §17 as a scope decision, because it adds ink
and a witness walk.

### Count, round 4

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 3 (N1 onClose condition grammar, N2 phone type, N3 silent lever) |
| Minor | 5 (n1 to n5) |
| **Total new** | **8** |
| R3 findings | B1 holds on the server (residues N1, n1); M1 holds; M2 holds on the engine (residues N3, n2, n3); r1 to r4, r6 hold; r5 holds only with N2's object type |
| DL8 | Confirmed by hand: 11 opening facts, 2 clear, 0 guilty, 3 open |

## Round 4 outcomes

Revision: `EH_LODGE_PLAN.md` rev 4 (commit "EH lodge plan: R4 revision"). Section numbers are rev 4's.

| Finding | Outcome | Where and why |
|---|---|---|
| **N1** onClose condition grammar | Fixed as proposed | §8.2: `"condition": "globalVars.eh_sea_door_known"`; the server's grammar quoted from `action_condition.rb:9-14` (read at `deduction_case.rb:534`). §10.2 rewritten as exact condition strings (`=== 0 && … >= 1`, no `==`); §10.3 export mirrors are one `set_global` per value with grammar conditions; §10.1's board conditions written the same way. Lint gap noted as X14 in §15 (`reviews/lints_extra.md`); until it lands, §5.3 condition 5 checks every server-run condition by hand |
| **N2** phone type | Fixed as proposed | §5.2: both phones `type: "phone"`, not takeable, `locked`, `lockType: "pin"`, clues in `contents`, no `phoneId`/`npcIds`/`text`/`voice`/`callId`; the container branch (`interactions.js:1957`) runs before phone-chat. D22 asks the owner whether the feed should also show (recommend no; engine change) |
| **N3** silent lever | Fixed, three parts, plus the fun ideas | §6.1: every lever item's `observations` names owner and destination; one pickup bark per voice on `npc_picked_up:<itemId>` (`npc-needs.js:3894`), lines in the table; every `accepts` object is plain furniture nobody `use`s. Lever menu of three for every suspect: carry, hand-over (Gwen or Kwame; a hidden copy revealed by `revealOnGlobal`, `core/rooms.js:3084-3123`, the player's copy removed by a trigger's `remove_item`), and the shared plate magnet (a `snack` need for all five). Pairs per shared room (bar, library, office and AV), one line for every pair (§14). Owner decision D21 |
| n1 onClose timing | Fixed | §8.2 says "at the debrief's Finish" and walks what the player sees: Go below → phone closes → debrief opens after 1 s idle (`deduction-runtime.js:779-800`) → Finish is the only way out (× and Esc run it too, `deduction-view.js:522-526`) → doors unlock with two hint toasts → walk down. §5.3 condition 5 adds: `lodge_case_solved` not a `missionConclusion` task, no `onClose` credits; an end-to-end check both ways down |
| n2 no cross-room carry ships | Fixed | §6.1 "The first build slice": Menon's clicker hall → foyer with a needs trace before any other lever; if refused, stop and report, and the plate carries the lever role for all five |
| n3 ±25 % parity | Fixed | Every carry now crosses one door each way (Oduya's display case moved to the hall, Wrona's tide board to the terrace). Parity is by route count and kind (one carry, one hand-over, the plate), with a one-door band of 20 to 40 s; a time is fixed by moving the `accepts` object within its room, never the route |
| n4 lectern busy | Fixed | §3: the lecture is a recording, no speaker NPC; the `accepts` is a side table beside the lectern |
| n5 repeatable | Fixed | §6.1 "Repeatable" (`_npcPlacedBy`, `npc-needs.js:6398`); hand-over once per item, carry as often as wanted |
| DL8 recheck | Passes, unchanged | §5.3, with X11 landed (3397e43a7): a locked `phone` or `laptop` is closed even if a route names it. Rev 4's moves (phone type, item text, barks, hand-over copies, the plate, moved `accepts` objects, `onClose` hints) grant nothing and give no code: 11 facts, 2 clear, 0 guilty, 3 open. New condition 8: no locked device has a `triggerOnInteract` (fires before the lock, `interactions.js:1108-1205`; DL25 warns, X13 will error) |
| §17 and §18 | Updated | D21 (lever menu) and D22 (phone feed) in plain words; two settled lines (doors at Finish, plain phones). §18 adds two-door carries, a dead-drop hint, a walking hand-over, the phone feed and per-person magnets |

## Round 5 (final)

Reviewer: fresh adversarial read-only reviewer, 2026-12-02. Target: `EH_LODGE_PLAN.md` rev 4 (commit
1027bb899). Plan line numbers below are rev 4's. Bar unchanged: fun, engaging and fair, not hard.

Overall: rev 4 is in good shape. Every R4 fix holds on the code, the close flow is verified end to end, and
DL8 still passes by hand. Two of the planner's three open questions come back **yes** (with small build
notes). The third does not: **the shared plate, as written, would mostly not work** (F1): it is live on
Gwen's desk from minute one, misses a required global, names its announce line wrongly, and the "seeded
roll" it relies on does not exist, so a drop can draw nobody, which is the silent-lever problem R4 N3 fixed
for the carry. Everything else is minor.

### R4 findings: status

| Finding | Status | Note |
|---|---|---|
| **N1** onClose condition grammar | **Holds** | Every server-run condition in §8.2, §10.2 and §10.3 parses under `ActionCondition` (`lib/break_escape/action_condition.rb:10-23`; `true` is a literal, so `=== true` is fine). Read at `deduction_case.rb:534` before each action |
| **N2** phone type | **Holds** | Plain `phone`, locked, `contents`; no feed fields. D22 states the trade-off |
| **N3** silent lever | **Holds for the carry; fails for the plate** (F1) | Item text, per-voice barks on `npc_picked_up:<itemId>` (`npc-needs.js:3894`) and never-busy `accepts` objects are right. The plate is the new silent case |
| n1 onClose timing | **Holds**, verified | See "§8.2 walked" below. One gap: nothing persistent tells the player where to go after Finish (f3) |
| n2 cross-room carry slice | **Holds** | Still the right first slice; nothing shipped walks a carry through a door |
| n3 one-door parity | **Holds for the five suspects; not for Siobhan** (f2) | Her carry is office → foyer → hall: two doors each way |
| n4 lectern | **Holds** | |
| n5 repeatable | **Holds for the carry** | The holding trigger must be `once: false` or the hand-over branch dies after the first drop (f1); the plate is one serving per person for life (F1) |
| DL8 | **Confirmed by hand again** | 11 opening facts, 2 clear, 0 guilty, 3 open = ceil(0.5 × 5). Rev 4's additions (item `observations`, eventMappings barks, hidden copies, the hand-over knot, the plate, `onClose` hints) grant nothing and carry no code. Watch one thing: the tide table is the one lever item whose text naturally holds numbers; condition 2 already forbids a PIN's digits (0906-style dates) in any opening-room text, and `code_in?` would catch it |

### The three questions, settled from the code

**1. Can a trigger `where` on `item_picked_up:<type>` match the item's id? Yes.** The world-pickup emit is
`item_picked_up:${type}` with payload `{ itemType, itemName, itemId: scenarioData.id || lockRef, lockRef,
collectionGroup, roomId }` (`systems/inventory.js:1103-1108`; the reward path at `:661-668` carries `itemId:
item.id` too). `matchesWhere` requires every `where` key to be `===` the payload's key
(`systems/scenario-triggers.js:22-30`), so `"where": { "itemId": "lodge_clicker" }` matches exactly that
item, whatever else shares its type. A dropped item keeps its id (`item-drop.js:501-502`, `objectId =
worldData.id`), so a re-pickup matches too. Three build notes (f1): triggers default to **once**
(`scenario-triggers.js:108-110`), so both the holding and the clearing trigger need `"once": false`; a
lever item must not be a notes-family type (`notes`, `notes2`, …), because those go to the notepad and
never become a held, droppable item (`inventory.js:984-993`), and paper props (the speaker's notes, the
sign-in sheet, the tide table) are the obvious candidates; and the floor drop emits
`item_dropped:<id>` at `item-drop.js:551` (the plan cites `:609`, which is the put-in-a-receptacle path).

**2. Can the needs system pick up an item revealed later by `revealOnGlobal`? Yes, within about a
second.** The world list is rebuilt from `window.rooms[*].objects` every tick (`listObjects`,
`npc-needs.js:5837-5853`; `_objects`, `:1423-1430`, cached for one tick only), and an item is `pickable`
only while `sp.visible !== false` (`:5668`). The hidden copy is set invisible and non-interactive when its
room is revealed (`hideUntilReveal`, `core/rooms.js:3087-3097`, called from `revealRoom`, `:3170`), and a
listener on `global_variable_changed:<name>` shows it the moment the global turns true
(`showRevealedObject`, `:3116-3123`); a room loaded after that shows it at once (`:3170`). So the copy is
**not** carried early (invisible), and is carried as soon as it shows: an idle NPC re-selects every
250 ms tick, or after at most a 1 s back-off (`SELECT_BACKOFF_TICKS = 4`, `npc-needs.js:43`, `:1692-1696`).
The reveal does not clear back-offs (`onGlobalChanged`, `:912-933`, wakes only `offWhen` sources), but 1 s
is fine. The remove of the player's copy (`remove_item`, `apply-actions.js:412-440`) emits no
`item_dropped`, so `lodge_holding_<item>` stays true after a hand-over: harmless if the branch reads
`lodge_holding_<item> && !lodge_sent_<item>`; write it so (f1).

**3. Does the plate magnet or the `snack` need work as written? No; it needs five changes** (F1). How the
shipped magnet is built (`test_needs_sims/scenario.json.erb:93-105`, globals `:53`, pool `:22`; validator
`scripts/validate_npc_needs.rb:256-334`; engine `npc-needs.js:297-308`, `:950-1011`):
- the cake is a **start inventory item**, not a room object. A magnet lying in a room is registered as a
  live source by the scan (`_noteMagnets`, `:985-991`; `_shownMagnets` takes any shown magnet with a room,
  `:1001-1011`), so a plate on Gwen's desk is a snack table in the foyer from minute one: Menon and Siobhan
  (foyer in their leashes) eat from it on their own before the player ever moves it. The validator also
  warns (`:275-277`, "only a dropped magnet is built");
- `<plate_id>_servings` must be declared in `globalVariables` at the starting count, or the validator
  **errors** (`:286-292`);
- `announce` names a **scenario-level chatter pool** with lines (`"news_cakes": ["Gwen's Welsh cakes are
  out!", …]`), not a line; anything else errors (`:314-322`). `onItemDropped` is an engine method, not a
  setting; the real keys are `tempt`, `servings`, `perPerson`, `announce`, `newsRadius`, plus the
  affordance's `restores`, `useSeconds`, `capacity`;
- **there is no seeded roll for start levels**: `initial` defaults to 100 for every NPC (`npc-needs.js:449`).
  With one shared rate, all six reach the tempt band in the same minute: a plate dropped before then draws
  **nobody** (`magnet_placed` lists them as reachable, so not even `magnet_unreachable` fires), and once
  their `snack` turns urgent with no plate out they park `no_source` (`:2133-2153`);
- `perPerson` counts for the whole game (`s.ate`, `:1027`, `:1156-1158`): with servings 6 and perPerson 1,
  each person comes **once ever**. Drop the plate early in the wrong room and that lever is spent for the
  people who ate.

### §8.2 walked: "Go below" to the open doors

Verified on the code. `openDebrief` waits for idle and launches the case file on the debrief
(`deduction-runtime.js:779-806`, `IDLE_MS` 1000 at `:29`); × and Esc on the debrief run Finish
(`intel-board/deduction-view.js:516-526`); `finishDebrief` holds movement, asks the ending question only
when `finishEnds` is not false **and** open optional tasks exist (`:843`; `ending-check.js:173-178`), runs
the server Finish, which runs `onClose` only once settled (`deduction_case.rb:490-521`), then the client
effects, and gives movement back (`:829-889`). `finishEnds` is true only for a conclusion-aim task among
Finish's tasks or an `onClose` `set_global` that a credits or closing-card music entry keys on
(`deduction_finish_ends?`, `deduction_case.rb:725-733`); condition 5 states this correctly in plain words.

For a player: **clear, and not stuck-looking**, because the board opens by itself one second after the
phone closes, and the player cannot walk again until the doors are already open. Two weak spots (f3): the
handler says "Read **my** notes first", but what opens is the player's own case file, so a player may wait
in the phone for notes that never come; and after Finish the only pointers are two toasts, which vanish. A
player who was in the bar and missed them sees no objective telling them to go to the vestry, and the
vestry door looks exactly as locked as it did all night until tried. That is the one place someone could
think the game had stopped.

### New findings

#### Major

**F1. The shared plate does not work as written** (:498-506; also §2.2 :93, §16 :986, D21 :1070-1079). See
answer 3. **Fix, all on shipped shapes, no engine change:**
1. The plate is a **start inventory item** ("Gwen pressed a plate of Welsh cakes on you at the door")
   with a fixed id, `droppable`, no `needsTag`; Gwen's line "Put them out somewhere. You'll soon see who
   comes." moves to her opener. (Or Gwen gives it by a free `#give_item`; the validator then warns, a false
   positive, because it collects NPC-held items as room objects, `validate_npc_needs.rb:32`.)
2. Declare `<id>_servings` at the starting count.
3. A scenario-level chatter pool for `announce`, one to three lines naming no room.
4. `snack` the same for all six: `initial` **inside** the tempt band (for example `urgentAt` 30, `tempt` 40,
   `initial` 55) and `decayPerMin` 0 or near it, so any drop at any minute draws whoever is nearest and no
   one ever parks `no_source`. This replaces "seeded roll" in :502.
5. State the serving rule in the item's text and in §6.1: either "one each" (servings 6, perPerson 1) or,
   better for "nothing punishes experimenting", two each (servings 12, perPerson 2). That choice is the
   owner's: **suggested D23** below.
Play check (:559-560) becomes: dropped at minute 2 **and** at minute 15, over three seeds, at least one
suspect comes within 30 s each time. Severity: major, because it is the declared fallback for every lever
if the first build slice fails (:544-547) and one of the three menu items D21 sells to the owner.

#### Minor

- **f1** (:488-497) The hand-over's trigger details: both `lodge_holding_<item>` triggers `"once": false`;
  the branch condition written as `lodge_holding_<item> && !lodge_sent_<item>`; no lever item of a
  notes-family type; cite `item-drop.js:551` for the floor drop. Add the three to §5.3's build checklist.
- **f2** (:527, :20, :161) Siobhan's carry crosses **two** doors each way (office → foyer to pick it up,
  foyer → hall to the door table), so her play check fails the 20 to 40 s band, and "every carry crosses
  exactly one door" is untrue. She is a witness, so parity does not need her, but the check would stop the
  build. **Fix:** put the sheet's `accepts` in the foyer (a visitors'-book stand by the front door; observations
  "It lives on the stand by the front door"), so her trip is office → foyer, one door; the empty-office
  window stays a one-door window like everyone's.
- **f3** (:682-700) After Finish, give the player something that stays: an `onClose` `set_global
  lodge_gone_below` (a global no music credits entry keys on, so `finishEnds` stays false) unlocking a
  "Stop the rite" aim through `unlockCondition.globalVariable` (`objectives-manager.js:1082-1133`), first
  task "Go down through the vestry". The plan already mentions "the undercroft objective" (:623) but never
  defines its aim. And reword the handler's line to "Your case file will open on my debrief. When you've
  read it, the way down will open."
- **f4** (:495, :988, :1077) Kwame's "It'll be there before you are" is odd when the copy appears in the bar
  he is standing in (the catalogue and the tide table, whose notice room is the bar); use one line that
  fits both rooms ("Leave it with me; they'll have it."). D21 says "five hidden copies"; there are six
  (Siobhan's sheet).

### §17: can the owner decide from the page?

Yes for D1, D2, D4, D6, D7, D12, D15, D16, D17, D19, D20, D22: each states the question, the options, a
recommendation and why, in plain words. D21 needs two plain facts added so the choice is honest: the cakes
draw each person a limited number of times (F1), and if the first build slice shows the engine cannot carry
an item through a door, (a) and (b) collapse to the cakes alone. **Suggested new item:**

**D23. How often will the cakes draw the same person?** (a) Once each: six cakes, and when a person has had
one they ignore the plate. (b) Twice each: twelve cakes. (c) Gwen refills the plate whenever it is empty
(needs a small extra: a refill line in her ink and a second plate item). **Recommend (b):** a player who puts
the cakes out too early, or in the wrong room, still has a second go, and nothing in the build changes but two
numbers.

### Count, round 5

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 1 (F1 the plate magnet) |
| Minor | 4 (f1 trigger details, f2 Siobhan's two-door carry, f3 after-Finish objective and handler line, f4 hand-over line and count) |
| **Total new** | **5** |
| R4 findings | N1, N2, n1, n2, n4 hold; N3 holds for the carry, fails for the plate (F1); n3 holds for the suspects, not Siobhan (f2); n5 holds for the carry (f1, F1) |
| Questions | 1 yes (`where` on `itemId`); 2 yes (revealed copy carried within ~1 s); 3 no as written (F1 fix) |
| DL8 | Confirmed by hand: 11 opening facts, 2 clear, 0 guilty, 3 open |

### Everything still open at the close of the loop

| Item | Severity | Owner | What closes it |
|---|---|---|---|
| F1 plate magnet | Major | Planner (rev 5), then build | The five changes above; D23 |
| f1 to f4 | Minor | Planner or build | The fixes above; f1 into §5.3's checklist |
| First build slice: a carry through a door | Major risk, unproven | Build | Menon's clicker hall → foyer with a needs trace (§6.1); if refused, the plate (fixed per F1) carries every lever |
| G15 `beyond_close` reads `onClose` | Must land before this mission's validator run | Validator owner | One line in DL6 (§15) |
| X12, X13, X14 lints | Minor until landed (hand checks stand in) | Lint owner (`reviews/lints_extra.md`) | Land; until then §5.3 conditions 5 and 8 by hand, any DL25 warning a stop |
| G16 server does not check closure before an NPC unlock | Engine question, not this mission | Engine owner | Logged; this plan sidesteps it |
| D1 to D23 (D23 new) | Owner decisions | Owner | §17 |
| Sign-off leftovers: board headshots, "Go back" on the final-call confirm, Eldritch Hacker `creditsTheme` | Not this mission's call | Owner | Sign-off form |
| Live play checks (carry band, in-conversation, hand-over, plate, pairs, Gwen) and the end-to-end Finish walk both ways down | Build proof | Build | §6.1 and §8.2 checks with a needs trace |

**Loop closed after round 5.** Open: one major (F1, the plate), four minors (f1 to f4), the unproven
cross-room carry (first build slice), G15 before the validator run, lints X12 to X14, engine question G16,
and the owner's D1 to D23.
