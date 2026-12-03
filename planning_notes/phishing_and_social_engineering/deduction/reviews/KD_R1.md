# Fixture D (the night train, strict) review, round 1

Reviewer: fresh read-only reviewer, P10-R1. Scope: `scenarios/test_social_deduction_d/`, handovers P10-K-D-data.md and P10-K-D-ink.md, commits `--grep='P10-K-D'`.

Taken as given: "Saltmarsh Halt", "A. Sato", close only through the final call with `strings.finalConfirm` and "Go back", clue labels matched to fixture A.

## Findings

No blockers. The case is solvable, recoverable and honest at the end. The findings are about warning the player that a knockout counts as a call, about tone, and about what the in-world text says.

### KD-R1-1 (major): the brief never says a knockout is a call, and in a strict case one wrong punch loses the mission
`scenario.json.erb:6` (brief) and `:2273-2276` (`briefText`). Attacks are on and `ko` is allowed, so knocking out an innocent locks a guilty mark that is judged at the final call, and that is a certain loss. The only warning is the engine's first-punch toast ("…counts as accusing them. A wrong one loses the mission."), which comes after the player has already decided to fight. Naming is warned five times (the brief, the board's stakes line, the door confirms, the guard after stop 4 at `ded_d_guard.ink:28-29`, and `strings.finalConfirm`). Knocking someone out is warned only by that one toast. A student who reads "name an innocent" as the board call will feel cheated.
**Fix:** add one sentence to the brief after the stakes line, for example "Knocking a passenger out names them as a cultist." Leave `briefText` as it is so DL9(d) still matches verbatim. Optionally add a guard `at_stop` line in her own voice.

### KD-R1-2 (minor): the witnesses are warmer about the innocent passengers than about the guilty ones (tone parity, §7.1)
`ded_d_steward.ink:52` (Sato: "She laughed, at least."), `:60` (Chen: "Lit up when she said it. I hope it's worth the wait for her."), `:68` (Mensah: "He seemed glad of it."), `:76` (de Vries: "…he hardly touched a drop."), `ded_d_conductor.ink:74` (Volkov: "I nodded a lot."). A blind Sonnet read (truth hidden, ink only) ranked the steward's Chen line the most innocent line in the fixture and its de Vries follow-up among the most suspicious. It flagged the conductor's Volkov line as sceptical. The warmth follows the truth: both innocents get sympathy, and Sato's "asked me twice" sounds insistent. §7.1 is about suspects' own voices, but witness colour leaks the same way.
**Fix:** give every second line the same register, either all neutral and practical (what the steward did: "So I've kept the trolley away from him") or one warm beat each. Drop "hardly touched a drop" or give an innocent passenger a matching odd detail. Change "asked me twice" to "asked me".

### KD-R1-3 (minor): passenger voices pass the blind re-read, with one structural difference left
The re-read after `32ca161f0` put every passenger near the prior (25-45 %, top guess Volkov at 45 %), so the tone fixes hold. The remaining difference: Chen, Volkov and Mensah show an item and the board adds a clue, but Sato (`ded_d_sato.ink:25-28`) and de Vries (`ded_d_devries.ink:25-28`) only point elsewhere and nothing is added. That is 2 of 3 guilty against 0 of 2 innocent. The plan sets which clues come from ink, so the split cannot move. Make the two pointer topics clearly useful so that "nothing noted" reads as a lead, not as a dodge.
**Fix:** Sato's line names where lost things go ("The steward says lost property ends up in carriage 3."). De Vries's already points at the paper. Keep it, and make sure the newspaper is visible beside him.

### KD-R1-4 (minor): the luggage rack label gives the player no reason for the Archive fact
`scenario.json.erb:802` (the label reads "Reserved: A. Sato, seat 1A") against `d_sato_pass` text "came to the train from the Archive reading room". The player touches a seat reservation and the board notes "Sato: in the Archive", which feels like magic. The neutral label text is deliberate (the fade must not contradict it, and DL32(f) on observations). The explanation can go in what ships only with the grant.
**Fix:** a titled hint on `t_d_rack`'s success path, written like the `_gone` twin ("A reading-room cloakroom tag is tied under the reservation."). This is a trigger hint, not an object observation, so it reaches the browser only when the trigger fires. Note that DL32(f) checks trigger hint text with names, and this line has no name, so it stays quiet.

### KD-R1-5 (minor): after a fade, the faded objects still describe what was taken
`scenario.json.erb:802` (rack: "A brown label is tied to the rack") and `:1072` (phone: "A phone lies face down on seat 3B.") have no `observationVariants`. After stop 1 or stop 3 the hint says the label is torn off or the phone is gone, but the hover/inspect text still describes it, and the phone sprite stays on the seat. The door objects already use the `observationVariants` pattern (`:812-816`).
**Fix:** add `observationVariants` on `globalVars.deduction_faded_d_sato_pass` ("A torn string hangs from the rack.") and `…_d_devries_carry_2` ("Seat 3B is empty.") and, for consistency, on `d_coat` (`…_d_chen_carry_1`: "The coat's pocket hangs turned out."). None of these texts names a suspect or a clue word, so DL32(f) stays quiet.

### KD-R1-6 (minor): guard's log row "Luggage rack, car 3" names something that is not in carriage 3
`scenario.json.erb:1203`. The fadable source is "Phone on the seat" at seat 3B. Car 3 has no luggage rack object, so the row reads as a different place from the hint "The phone has gone from the seat." The plan wrote this label (§9.4), so it is not a build error.
**Fix (plan and data):** "Seat 3B, car 3", which names the place, not the owner, so §3.9 text parity holds. Raise it with the plan owner; D's bridge D3 checks the row label.

### KD-R1-7 (minor): the brief's marked want and the board's chip use different words, and the brief's wording sits close to the Archive pass
`scenario.json.erb:6` ("wanting the Codex or a post in the Archive") against `:2139` (the clue label "wants a promotion" ✦) and `:1898` (the fact label "wants a post in the Archive"). A careful reader can link them through the fact label. But "a post in the Archive" sits beside the unmarked "In the Archive" pass, which is also half of Courier, and a student who counts the Archive pass as a cult sign miscounts Devotee. The board's ✦ corrects it, so this is minor. The text is the plan's own (§9.4).
**Fix:** brief "wanting the Codex or a promotion (a post in the Archive, say)", or ask the plan owner to change §9.4's quoted brief.

### KD-R1-8 (minor): "the only bag" describes a notebook
`scenario.json.erb:1785`, the plan's quoted text. A notebook is not a bag.
**Fix:** "It's the only thing Sato brought aboard." It is a plan text edit, so flag it to the plan owner.

### KD-R1-9 (minor): the guard (phone NPC) has no `avatar`
`scenario.json.erb:686`. The validator lists it under missing recommended fields. **Fix:** add a phone avatar, as m01's phone contacts have.

## Checked and clean

- **Spec cells and truth:** 18 cells, ids by suspect and slot (DL32(a) quiet); counts and truth match §9.4. A probe of the real evaluator (`systems/social-deduction.js`) over the built data: all facts gives Sato, de Vries and Volkov guilty, Chen and Mensah clear. Removing any one of the glass, Sato's pass, the notebook, car 5, the newspaper, the briefcase or Volkov's want still decides all five. Losing Chen's charm and de Vries's SIM together leaves both open (§9.4's one case, and both have recoveries). With no glass and an early Volkov KO, de Vries is open, so the steward fallback is needed, as §9.4 says.
- **Stops:** a timer and a door object each set `d_stop_<n>_go`, and `t_d_stop_<n>` (`once`) runs the stop. The stop-1 timer runs from the start; stops 2 to 4 start on `d_in_car<n>`. Both stop timers and both hint timers carry `cancelOnGlobal`. `emptyText` is set on each stop. Stop 4 sets `d_last_stop`. After a stop the door objects show a hint (better than the plan's silent no-op).
- **Guard mappings:** the guard is in `d_car1.npcs`; each stop has a `global_variable_changed` mapping (`onceOnly`, `unlockDoor`), a `door_unlock_attempt` mapping with `&&` only, and a gated failure bark. Payload keys checked against `unlock-system.js:1158-1176` (`connectedRoom`, and `door_unlock_failed:<room>`).
- **Trigger `where` keys against the emit sites:** `fingerprint_collected` and `fingerprint_identified` payloads carry `objectId` and `identified` (`biometrics.js:90-97`); `item_picked_up:<type>` carries `itemId` (`inventory.js:1103-1106`, `container-minigame.js`); `room_entered:<room>` (`rooms.js:3249`). `backup_restore_initiated` is declared along with m02's four companion globals and `network_isolated: true`.
- **Declared globals:** every cell, verdict, outcome, decidable (×5), faded (×3), `mission_failed` (""), counts, stops, the car flags, the checked flags, the shred flag, the smudged flag, the ending flag, and each witness's band flags. The ink VARs match the declared names.
- **`give_item`:** `#give_item:key:d_master_key` (`ded_d_conductor.ink:98`, its own line, attaching to the next line) parses in `chat-helpers.js:130-150` to type `key` with selector `d_master_key`, which matches `id` in `npc-game-bridge.js:255-268`. The key is in the conductor's `itemsHeld`; its `opens_lock` and `keyPins` match the briefcase.
- **The server holds the solution:** `revealsFacts` on Volkov's key is stripped until earned (`deduction_case.rb:981-983`); the briefcase letter is in a locked container whose contents are withheld (`game.rb:3028`); every passenger holds a plain "Key" (the comparable-items rule); the guard log reads only `d_stop_*` and `deduction_faded_*` and uses the fact form for every timeline entry (DL27); no shipped string names a suspect with a clue word; the tamper set mixes guilty and innocent cells.
- **Truth-only grants:** no suspect's own word grants anything; the shown items are granted on `Narrator:` lines; the witnesses' granted lines are true.
- **Witness budgets:** the influence range is −100 to 100, so the kind word works in any order. The steward's worst case is −45+20 = −25, with the glass answered at −10 or higher. The conductor's 4 topics follow the same arithmetic. Neither reaches `refuses` (−40).
- **Ending:** two music entries on `d_ending` (win: `!mission_failed`, victory, "CASE CLOSED"; loss: `mission_failed`, `end`, "MISSION FAILED", "THE RITUAL COMPLETED", its own closing card, truth-neutral count lines). The conclusion screen is the `bond_visualiser` with "CASE CLOSED"; the ticker is "CASE CLOSED" and "NIGHT TRAIN". "COMPLETE", "SUCCESS" and "WELL PLAYED" appear nowhere. `solvedTask`, `scoreLine`, scoring `tasks`, `retry: 0`. `finalConfirm` begins with the default text.
- **Fairness walk:** a careful player gets the strict warning in the brief (shown once, re-readable on the board), on the board's stakes line, at three door confirms, from the guard after stop 4 and in the final confirm, and with the nudge on the confirm lists any guesses. Every suspect is decided before car 5. A hasty player who skips every source still loses nothing for good: doors never re-lock, every fade has a recovery that stays open, and the nudge shows who is still a guess. Only a deliberate guess or a KO (KD-R1-1) can lose.
- **Proofs re-run:** validator `--strict-social --no-graph`: 0 errors, 1 warning (the expected rfid `d_door_release`), plus the missing guard avatar. dialoguelint: "Totals by rule: none", max 21 words. loopcheck is clean on every hub (the witnesses also with wary and `d_glass_smudged`); inkcheck is clean from `start` on all 8. Nothing was written into the scenario folder.

## Count

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 1 |
| Minor | 8 |

## Round 1 outcomes

All nine addressed; knot names, tags, cell ids and globals unchanged. Commit `P10-K-D: review R1 fixes`.
- KD-R1-1: brief now says a knockout is a call (`briefText` verbatim); guard's after-stop-4 line adds "Knocking someone out counts as a call too."
- KD-R1-2: witness second lines made plain and practical (steward x4, conductor's Volkov line); "asked me twice" -> "asked me" (also in fact text).
- KD-R1-3: Sato's lost-notebook topic now points to carriage 3 lost property; de Vries's paper line says it is on the table.
- KD-R1-4: `t_d_rack` success path adds a hint ("A reading-room cloakroom tag is tied under the reservation.").
- KD-R1-5: `observationVariants` on `d_rack`, `d_devries_phone`, `d_coat`. The phone sprite still shows on the seat (not changed).
- KD-R1-6/7/8: plan-text deviations logged in P10-K-D-ink.md.
- KD-R1-9: guard avatar `female_security_guard_v2_headshot.png`.
- Blind read (sonnet, truth hidden): guesses de Vries 70, Volkov 55, Sato 45, Mensah 30, Chen 25. Tells it named: de Vries's counter-question and Volkov's "read over" small-talk lines, now softened to plain guarded lines. Not re-read after that last tweak; clue-driven items (the sigil ring) rightly point to the guilty.
- Proofs: validator --strict-social --no-graph 0 errors, 1 warning (expected rfid); dialoguelint none; inkcheck and loopcheck clean.

# Round 2

Reviewer: fresh read-only reviewer, P10-R2. Inputs: Round 1 above, commit `781b91cc8` (P10-K-D: review R1 fixes), the "Round 1 review deviations" in `handovers/P10-K-D-ink.md`, the fixture, plan §7.1 and §9.4. All paths are under `scenarios/test_social_deduction_d/` unless stated.

**Truth** (`scenario.json.erb:2264-2270`): Sato (Courier), de Vries (Devotee) and Volkov (Keyholder) are guilty. Chen and Mensah are clear.

## Status of the Round 1 findings

| R1 | Status | Evidence |
|---|---|---|
| KD-R1-1 knockout warning | **Fixed**, follow-up KD-R2-4 | The brief has the new sentence (`scenario.json.erb:6`), and `briefText` is unchanged (`:2289`). The guard says it at `ink/ded_d_guard.ink:29` (18 words, within the phone cap), but only in the `d_stop_4` branch, after the last stop. |
| KD-R1-2 witness warmth | **Fixed** for the five lines named | Steward `:51-52, :60, :68, :76` and conductor `:74` are now plain. One residue (`ded_d_conductor.ink:66`) goes into KD-R2-1. |
| KD-R1-3 the topics that grant split by guilt | **Open, raised to major** (KD-R2-2) | Sato and de Vries still grant nothing. The orchestrator's mechanics check makes this a major. |
| KD-R1-4 rack reason | **Fixed** | `t_d_rack` success hint (`:254-258`). It is a trigger hint with no name, and DL32(f) is quiet. |
| KD-R1-5 faded objects | **Fixed** | Variants at `:808-813` (rack), `:930-935` (coat) and `:1090-1095` (phone). The condition form matches the doors. `resolveObjectField` (`public/break_escape/js/utils/conditional-text.js:107-111`) resolves them, and `deduction-runtime.js:915` sets `deduction_faded_*`. The name and sprite still show a phone (KD-R2-5). |
| KD-R1-6 log row | **Fixed in data**. The plan mirror is still owed. | The row now reads "Seat 3B, car 3" (`:1227`, LOST "Something taken"). It agrees with the phone object (`:1090` "on seat 3B", variant "Seat 3B is empty."), the fade hint (`:336`), the glass (`:1075`) and the recovery route for the same clue, `d_devries_carry_2` (backup "Handset charged at seat 3B", `:1486`, `:1498`). It names a place, not an owner (§3.9). Plan §9.4 still says "Luggage rack, car 3" (plan `:5530`), so the plan owner must mirror it before bridge D3 is written. |
| KD-R1-7 brief wording | **Fixed in data**. The plan mirror is still owed. | `:6` "a promotion (a post in the Archive, say)". |
| KD-R1-8 "only bag" | **Fixed in data**. The plan mirror is still owed. | `:1809`. |
| KD-R1-9 guard avatar | **Fixed** | `:695`. The validator no longer lists it. |

## New findings

### KD-R2-1 (major): the passenger voices still rank the three guilty above the two clear, and the R1 fix added a shared tell
The fixer's blind read gave de Vries 70, Volkov 55, Sato 45, Mensah 30 and Chen 25. That is exactly the guilt order. My blind read (a fresh Sonnet, given only the five passengers' and the two witnesses' ink with comments stripped, truth not told) gave **de Vries 85, Volkov 55, Sato 25, Chen 20, Mensah 15**. The order is again three guilty above two clear.

Some of this comes from clues, which the plan requires and which are not findings: the sigil ring (`ded_d_steward.ink:75`), Volkov's charm (`ded_d_volkov.ink:26`), Archive and garden passes (`ded_d_conductor.ink:49, :65`), and the Codex want (`ded_d_steward.ink:51`, balanced by Chen's at `:59`). The rest is register:
- `ded_d_sato.ink:22` and `ded_d_devries.ink:22` are now the same sentence: "It's been a long week/day, and I'd rather not go over it." The R1 fix copied Sato's line into de Vries's. The blind reader named this pairing the strongest tone tell ("reads as a shared script") and raised Sato for it.
- `ded_d_volkov.ink:22` ("I'd rather keep my head in the book") gives the third guilty passenger the same "I'd rather…" refusal. Chen (`ded_d_chen.ink:22`) and Mensah (`ded_d_mensah.ink:22`) use other shapes, and Mensah's ends in an open offer ("Ask me about anything else.").
- `ded_d_volkov.ink:27`: "I'm not superstitious, but…" read as protesting too much. The charm is a clue; the hedge is register.
- `ded_d_chen.ink:27` and `ded_d_mensah.ink:27` give a warm personal detail ("mostly my reflection", "my mother lives by the sea"). Sato's and de Vries's second topics (`:27`) give none.
- `ded_d_conductor.ink:66`: "He gave it a good shove." This is the only physical, forceful colour, and it goes to a guilty passenger.

**Fix:** give all five guarded lines different shapes, and make sure at least one clear passenger shares a construction with a guilty one. For example, de Vries: "Long enough. I'm off the clock tonight, so no shop talk." Chen: "…I'd rather not bore you with it." Drop Volkov's hedge ("My grandmother's. It's been on every trip I've taken."). Give Sato's and de Vries's `:27` a small personal detail (Sato: "…I'd written half a lecture in it."). Make the conductor's `:66` neutral ("That gate sticks in the damp."). Then re-run a blind read with the truth hidden and record the numbers. Aim for no consistent split between the three and the two.

### KD-R2-2 (major): the mechanics split by guilt. Two of the three guilty grant nothing from their own topic, and the conductor only knows about the guilty
The orchestrator asked me to check that every passenger has the same mechanics (after fixture C's influence finding). These are the same for all five: the NPC data (one plain "Key", `npcType` person, no influence block, no `social.characters` entry; Volkov's `revealsFacts` is stripped until earned, `deduction_case.rb:981-983`), the free questions, no refusals or wary path for any passenger, no favours, and the hub shape. These differ, and the difference lines up with guilt:
- **Topics that grant:** Chen (`ded_d_chen.ink:26`), Volkov (`ded_d_volkov.ink:26`) and Mensah (`ded_d_mensah.ink:26`) add a clue to the board. Sato (`ded_d_sato.ink:25-28`) and de Vries (`ded_d_devries.ink:25-28`) never do. So "asked, and nothing was noted" means guilty, two times in two.
- **Who the conductor covers:** all four of his topics (`ded_d_conductor.ink:38-41`) are about Sato, de Vries and Volkov. Chen's and Mensah's passes come only from tickets lying in their carriages (`d_chen_ticket` `:903`, `d_mensah_ticket` `:1598`). So "whose pass you need a witness for" is the guilty set, and "a ticket lying around" means clear.

**Fix (plan §9.4 routes, so the plan owner must agree):**
1. Add an `npc` route for `d_devries_want` on the Narrator line of `ask_paper` (for example "He nods at the newspaper; a job advert is circled in ink. #grant_fact:d_devries_want"). That is true, so it is allowed. Then either give Sato's `ask_lost` a granting Narrator line, or make one clear passenger's topic a pointer (for example, Mensah's umbrella moved to an object route). Either way, "grants nothing" no longer matches guilt.
2. Give the conductor one topic about a clear passenger. For example, add an `npc` route for `d_mensah_pass` ("Mr Mensah came from the lecture hall, same as Mr de Vries."), keep the ticket, and remove one guilty topic or move it to an object. Recheck the conductor's influence budget (§7.2) if the topic count changes.

### KD-R2-3 (minor): the only locked container on the train belongs to a guilty suspect
`scenario.json.erb:1431-1433` ("Briefcase under seat 4A", key lock, the brass-key letter inside). It is the one locked object across five carriages. The Keyholder evidence has to be gated, but the lock itself says "this passenger hides something".
**Fix:** add a locked twin for a clear passenger that the conductor's master key also opens (for example, Chen's or Mensah's case holding their umbrella or notebook as an alternative route), or say in the conductor's kind-word line that he has been asked to open several cases.

### KD-R2-4 (minor): the guard's knockout warning comes only after the last stop
`ded_d_guard.ink:27-29`. By the `d_stop_4` branch, every passenger has been reachable for three or four stops, so any punch has already landed. The brief (`:6`) and the plan's profile-card line (plan `:3367`) cover the start, so this is minor.
**Fix:** add one line to `at_stop` (`:41-43`), under 25 words, for example "And knocking a passenger out counts as your call on them."

### KD-R2-5 (minor): after the stop-3 fade, the phone object still shows as a phone
`scenario.json.erb:1083-1095`. The hover text now says "Seat 3B is empty." but the object keeps `name` "Phone on the seat" and its sprite. `spriteVariants` is resolved only when the room is built (`public/break_escape/js/core/rooms.js:532-534`), and car 3 is usually loaded before stop 3.
**Fix:** a neutral `name` ("Seat 3B") so the name never contradicts the variant. Leave the sprite, or hide or swap it in the fade action if the engine has a hook. Not checked live.

## Proofs re-run (round 2)

- Validator `scripts/validate_scenario.rb …/scenario.json.erb --strict-social --no-graph`: exit 0, **0 errors, 1 warning** (the expected rfid `d_door_release`).
- dialoguelint on the fixture: `Totals by rule: none`.
- inkcheck from `start`: clean on all 8 stories.
- loopcheck: clean on `hub` (passengers and guard) and `topics` (witnesses).
- Compiled `.json` checked against `.ink`: the R1 texts are present in the JSON.
- Nothing was written into the scenario folder (`git status` clean).

## Count (round 2)

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 2 (KD-R2-1, KD-R2-2) |
| Minor | 3 (KD-R2-3, KD-R2-4, KD-R2-5) |
| R1 fixed | 8 of 9 (6 to 8 still need the plan mirror) |
| R1 open | 1 (KD-R1-3, now inside KD-R2-2) |

## Round 2 outcomes

Commit `P10-K-D: review R2 fixes`. Route changes are logged as deviations in `handovers/P10-K-D-ink.md`
("Round 2 review deviations"), with the `atoms.js`/`conformance.json` text for their owner.
- KD-R2-1 (tone): five guarded lines with five different shapes (Sato "Ask me again after a coffee", Chen
  "I won't bore you with it", de Vries "no shop talk", Volkov "if I'm left to it", Mensah "that's all I'll
  say"); no "I'd rather" left among passengers; Mensah's open offer dropped; Volkov's hedge dropped ("It's
  been on every trip I've taken."); warm specific details for Sato (recipes) and de Vries (his daughter);
  the conductor's "good shove" line is gone with the topic.
- KD-R2-2 (mechanics): no passenger topic grants anything now (each points at an object); every pass is on an
  object in the passenger's own carriage; the conductor covers Sato, Chen, Volkov, Mensah (2 guilty, 2 clear).
  DL8/DL6 re-run: identical to §9.4's hand check.
- KD-R2-3: Chen's locked case `d_chen_case` (car 2) holds her notebook (true, harmless; lockpick or master key).
- KD-R2-4: the guard warns about knockouts before stop 1 (`next_stop`) and in `at_stop`.
- KD-R2-5: phone name neutral "Seat 3B" (no engine name variant exists); sprite `phone1` swaps to a blank
  `empty_spot1` via `spriteVariants` on the fade (live listener, `rooms.js:713-757`). Not checked live.
- Blind read (fresh Sonnet, truth hidden, ink + route/object table): Sato 35, Chen 40, de Vries 55, Volkov 55,
  Mensah 45; "cannot form a confident guilt ranking"; a guilty passenger is lowest. Residual weak tell it named:
  the witnesses mention de Vries and Volkov less (budget-bound; left).
- Proofs: validator --strict-social --no-graph 0 errors, 1 warning (expected rfid); dialoguelint none (max 21
  words); inkcheck and loopcheck clean on all 8 (witnesses also wary + `d_glass_smudged`, guard per stop);
  social-deduction-eval and validator-social-deduction-eval 2 passed.

# Round 3 (delta)

Reviewer: fresh read-only reviewer, P10-R3. Inputs: Rounds 1 and 2 above, commit `6a8cfb2fa` (P10-K-D: review R2 fixes), "Round 2 review deviations" in `handovers/P10-K-D-ink.md:88-128`, the fixture. Paths are under `scenarios/test_social_deduction_d/` unless stated. Truth: Sato, de Vries, Volkov guilty; Chen, Mensah clear.

## Status of the Round 2 findings

| R2 | Status | Evidence |
|---|---|---|
| KD-R2-1 tone | **Fixed** | Five guarded lines, five shapes (`ink/ded_d_sato.ink:22`, `chen:22`, `devries:22`, `volkov:22`, `mensah:22`); no passenger "I'd rather"; "Long enough" opens lines for de Vries, Volkov (guilty) and Mensah (clear), so a shared construction now crosses the split. Volkov's hedge is gone (`volkov:27`); Sato and de Vries have a personal detail (`sato:27`, `devries:27`); the "good shove" line is gone with its topic. The fixer's blind read (recorded above) is flat. Residue in KD-R3-2 and KD-R3-3. |
| KD-R2-2 mechanics | **Fixed** | No passenger's ink grants anything (`grep -c grant_fact` = 0 in all five compiled `.json`). Each own topic points at an object: Sato to the lost-property box (car 3, the plan's place), Chen to `d_chen_case` (`scenario.json.erb:946`), de Vries to the newspaper, Volkov to `d_volkov_bag` (`:1544`), Mensah to `d_mensah_umbrella` (`:1679`). Every pass is on an object in the owner's carriage: rack car 1, tickets car 2 (`:903`), 3 (`:1060`), 4 (`:1526`), 5 (`:1712`). The conductor's menu (`ink/ded_d_conductor.ink:39-42`) is Sato pass, Chen pass, Volkov want, Mensah pass: 2 guilty, 2 clear. In play Chen's option is usually already hidden at car 4 (her ticket was read in car 2), which leaves 2 guilty to 1 clear on screen; acceptable, since the hidden one is the player's own doing. |
| KD-R2-3 the only lock is guilty | **Fixed** | `d_chen_case` (`:946-978`) is a key lock with the briefcase's `requires` and pins, the same `suitcase` type and container shape as `d_briefcase`, and the item inside uses `revealsFacts` like the brass-key letter. Locked containers are now 1 guilty (briefcase) and 1 clear (Chen's case). Shape across the new objects: Volkov's bag, Mensah's umbrella and the two new tickets are all unlocked `notes` objects with `triggerOnInteract` `grant_fact`, the same as Chen's and Mensah's existing tickets. A lock does not line up with innocence: each lock gates one suspect's decision (Chen's notebook is needed to clear her at car 2, probe below; the letter convicts Volkov), and the lockpick is in the starting kit (`:40`), so neither needs the conductor. |
| KD-R2-4 knockout warning late | **Fixed** | `ink/ded_d_guard.ink:38` (`next_stop`, before stop 1) and `:45` (`at_stop`, always shown). Both under the phone cap; dialoguelint quiet. Wording nit in KD-R3-4. |
| KD-R2-5 faded phone | **Fixed** (not checked live) | `name` "Seat 3B" (`:1136`); `sprite` `phone1` with `spriteVariants` on `globalVars.deduction_faded_d_devries_carry_2` -> `empty_spot1` (`:1137-1143`). `empty_spot1.png` is a valid PNG: signature, IHDR/IDAT/IEND CRCs all good, 20x17 RGBA (the same size as `phone1.png`), every decompressed byte 0, so fully transparent. `spriteVariants` is type-agnostic: it is read on both creation paths (`public/break_escape/js/core/rooms.js:533-534` Tiled match, `:622-623` positioned fallback) and live by `registerSpriteVariantListeners` (`rooms.js:715-757`, registered at `:771`, `:878`, `:2524`), which loads an unpreloaded key from `objects/<key>.png` on demand. The fade write goes through `writeGlobal` (`systems/global-writer.js:146-196`), which emits `global_variable_changed:<name>` on change, so the listener fires. `phone1` is preloaded (`core/game.js:726`). |

R1 plan mirrors (KD-R1-6, 7, 8) and the R2 route changes are still owed to plan §9.4 and the `atoms.js`/`conformance.json` owner (`handovers/P10-K-D-ink.md:121-128`); not a fixture finding.

## DL8 / DL6: the staged reveal

The validator is silent on DL6 and DL8 (no line of either). A probe of the real evaluator (`systems/social-deduction.js` `evaluateAll`) over the rendered `.erb`, adding each car's routes in turn (car 1: rack, steward ×3; car 2: Chen's ticket, coat, case; car 3: de Vries's ticket, newspaper, glass, phone, lost property; car 4: Volkov's ticket, bag, briefcase, conductor's Volkov want and Mensah pass; car 5: umbrella):

| After | Sato | Chen | de Vries | Volkov | Mensah |
|---|---|---|---|---|---|
| car 1 (opening) | open | open | open | open | open |
| car 2 | open | **clear** (card) | open | open | open |
| car 3 | **guilty** (Courier) | clear | **guilty** (Devotee) | open | open |
| car 4 | guilty | clear | guilty | **guilty** (Keyholder) | **clear** (count: brass key placed) |
| car 5 | guilty | clear | guilty | guilty | clear (card) |

Opening 0 of 5, then by car, as the handover states (`P10-K-D-ink.md:90-93`). Note: Chen at car 2 needs both the coat's charm and the case's notebook (either alone leaves her open), so her early clear now runs through the lockpick; without the notebook she is cleared at car 4 by count. Dropping the Volkov bag or the umbrella still decides all five.

## New findings

### KD-R3-1 (minor): the witnesses still name de Vries and Volkov less than the others
`ink/ded_d_steward.ink:40-43` and `ink/ded_d_conductor.ink:39-42`. Mentions on the menus: Sato 2, Chen 2, Mensah 2, Volkov 1, de Vries 0 (1 only after a smudged lift). The two least-mentioned are guilty, which is the weak tell the fixer's blind read named. Adding a clue topic is not possible: the steward's fallback must still be answerable after three topics and the kind word, and the conductor is already at four. **A fair fix inside the budgets:** a neutral, non-granting mention in a second line that already exists, attached to a clear passenger's answer so it never links two guilty people, with no new topic, no charge and no fact:
- `ink/ded_d_steward.ink:68` (after Mensah's want): "So I've kept the trolley well away. Mr de Vries in 3 had the last sandwiches." (It matches his own hub line, `ded_d_devries.ink:9,13`.)
- `ink/ded_d_conductor.ink:67` (after Mensah's pass): "Made the train with a minute to spare. Mr Volkov was in his window seat long before." (It matches `ded_d_volkov.ink:9,13`.)
That gives 2, 2, 2, 2, 1(+1), keeps each line under 25 words, and grants nothing, so DL27/DL32 and the budgets are unchanged. Re-run dialoguelint and loopcheck after.

### KD-R3-2 (minor): the clear passenger's notebook proves her own words; the guilty one's says nothing
`scenario.json.erb:975` (Chen's notebook: "…Mostly my own reflection.") echoes `ink/ded_d_chen.ink:27` ("Tonight it's mostly my reflection."), while Sato's handed-in notebook (`:1095`, "A leather notebook… Inside the cover: A. Sato.") neither shows nor contradicts "Three years of recipes, all in pencil" (`ink/ded_d_sato.ink:27`). A player who reads both finds the innocent's story checked out and the guilty one's unverifiable. **Fix:** add the matching detail to `d_lost_notebook`'s `text`, for example "…Page after page of pencilled recipes. Inside the cover: A. Sato." (true, names no clue word, DL32(f) quiet).

### KD-R3-3 (minor): the lockpick's graph hint names only the briefcase
`scenario.json.erb:43` `"puzzle_graph_unlocks": "d_briefcase"`. The lockpick now also opens `d_chen_case`, which the dungeon graph will not show. No runtime effect. **Fix:** list both if the field takes an array, or note `d_chen_case` in the item's `_why`.

### KD-R3-4 (minor): "at any stop" narrows the knockout warning
`ink/ded_d_guard.ink:45` "…counts as your call on them, at any stop." It can read as "only at a stop". `:38` says the same thing without the tail. **Fix:** drop ", at any stop" (or "…on them, stop or no stop.").

## Proofs re-run (round 3)

- Validator `scripts/validate_scenario.rb …/scenario.json.erb --strict-social --no-graph` (RBENV 2.7.8): exit 0, **0 errors, 1 warning** (the expected rfid `d_door_release`); no DL6/DL8 line.
- dialoguelint on the fixture: `Totals by rule: none`.
- inkcheck from `start`: ✅ on all 8 (steward and conductor depth-capped with 0 branches unexplored, as before).
- loopcheck: ✅ on `hub` for the five passengers and the guard (also with `d_stop_1`..`d_stop_4`), and on `topics` for both witnesses, plain, wary, and `d_glass_smudged`.
- Compiled `.json` carries the R2 texts (guarded lines, guard warning, conductor knots, Chen's case line); passengers' `.json` hold no `grant_fact`.
- Nothing written into the scenario folder (`git status` clean there).

## Count (round 3)

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 0 |
| Minor | 4 (KD-R3-1 to KD-R3-4) |
| R2 fixed | 5 of 5 (R2-5 not checked live) |
| R2 open | 0 |
| Plan mirrors owed | R1-6, R1-7, R1-8 and the R2 routes |

R3 minors fixed in 48257e5e8; loop closed after round 3 (0B/0M).
