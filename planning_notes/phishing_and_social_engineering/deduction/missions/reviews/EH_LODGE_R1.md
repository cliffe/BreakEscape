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
