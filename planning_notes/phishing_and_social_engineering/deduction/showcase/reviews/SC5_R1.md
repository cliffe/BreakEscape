# SC5 "Access Review": review round 1

Reviewer: fresh read-only reviewer, 2026-12-02. Scope: `scenarios/showcase_deduction_kit/` (data and ink) against
`cases/SC5_CASE_SHEET.md`, `SHOWCASE_PLAN.md` §0 and §6, and handovers `SC5-data.md` and `SC5-ink.md`. Every
claim was checked against the engine code at the cited lines. Ink line numbers are file lines. Data line numbers are
lines of `scenario.json.erb`.

## Proof run

- Validator (`--strict-social --no-graph`): **0 errors, 4 warnings, no DL finding**. The warnings are the 20 s
  `timedConversation`, the lockpick with no `puzzle_graph_unlocks`, `||` in `t_sc5_wifi_part`, and the hidden
  cleaner with no `_talk` sprite.
  - The `||` warning is safe. Trigger conditions go through `evaluateActionCondition`
    (`scenario-triggers.js:113-114`), and that function splits on `||` (`utils/global-condition.js:59-60`).
- dialoguelint: "Totals by rule: none".
- inkcheck: clean on all six stories.
- loopcheck: clean on `start` and `hub` of all six stories.
- Blind read: one fresh Sonnet reader, not told the truth (see Parity below).

## Hooks against the code (all wired correctly)

| Hook | Trigger `where` | Emit | Verdict |
|---|---|---|---|
| E4 `card_cloned` | `cardOwner: sc5_guard` | `rfid-minigame.js:569-575`. The `cloneSource.npc_id` comes from `chat-helpers.js:470-475` and the card's `card_id` from Tully's `rfidCard` (`:424-431`) | OK |
| E4 `card_emulated` | `cardId`, `targetId: sc5_stores`, `success: true` | Both success paths carry all three: the access-list path (`rfid-minigame.js:336-341`, `:370`) and the requires path (`:493-500`). `targetId` is the door's `connectedRoom` (`:317-320`) | OK. It drives only story lines (see M4) |
| E5 `item_unlocked.method` | drawer id + `lockpick` | `unlock-system.js:1907-1913`, an authored container with contents. The `method` comes from `:1241-1251` and `:1286` | OK |
| E5 `door_unlocked.method` | `connectedRoom: sc5_comms` + `lockpick` | `unlock-system.js:1879-1885` | OK |
| E7 log-filter `onOpen` | `sc5_netlog_<s>` | `log-filter-minigame.js:943-953`, `:1096-1098`. A purged row no longer matches its account (`:266-282`) | OK |
| E7 forensic `onView` / `showIf` | `sc5_wifi_viewed` | `forensic-data-platform-minigame.js:312-317`. `showIf` accepts a bare name or the strict grammar (`:186-189`) | OK. `writeGlobal` emits only on a change (`global-writer.js:167`), so a re-view never re-fires the trigger |
| E10 `onMatched` | `sc5_mix_<s>` | `mixer-match-board.js:146-148` | OK. The board after the fourth link is broken (M2) |
| E12 nsm `writeGlobal` / `resultVar` | `severVar`, `auth` | `network-segmentation-map-minigame.js:315-325` | OK |
| E13 `confirmText` / `consequencesLabel` / `rulesIntro` | n/a | `:176-185`, `:396-402` | All three keys are set on all four maps |
| Curved arc | `connectionType: curved` | drawn at `:491`, `:530` | The data is correct. The screenshot is still owed (m9) |

Engine rules:

- **X18.** Every trigger route on a global declares a room. Pickup routes are placed through `where.itemId`.
  Data agent's count: 18 route entries over 11 triggers (sheet §5 says 22; see m6).
- **DL25 / DL26.** No `triggerOnInteract` anywhere.
- **EQ16.** No levers. A trigger's `where.itemId` is no longer read as a lock reference (`game.rb:1512-1514`).
- **Board.** `minigameData.mode: "deduction"` is set and there is no top-level `mode`.
- **Anomaly seed row.** `s5` uses `as: "sc5_cleaner"`, which prints the NPC's name (`ops_log.rb:463-468`).
- **Hidden `sc5_cleaner`.** It has `initiallyHidden` and no story.
- **Clone play row.** It names Tully, because one card is sent (`game.rb:4676-4693`).
- **Forensic callout.** It uses `body`, which `_renderCallout` reads (`forensic-data-platform-minigame.js:181`).
- **Port maps.** The four maps are identical except for the suspect id, the name and the desk number (checked by
  substitution).
- **Drawers.** The two drawers have identical lock fields.

## Findings

### Major

**M1. The door-log flag, the gate to all four opening cells, is a guess, and it teaches the wrong row.**
`scenario.json.erb:122`, `:781-783`; `sc5_guard.ink:47`.

- The only accepted flag is the cleaner's 22:40 swipe. Nothing on that row looks odd: it is an `ok` swipe by a
  named person, between Brack's 21:15 and Dane's 23:05.
- A player who reasons well flags an after-hours swipe by a suspect and gets "NOT THIS ONE"
  (`ops-log-minigame.js:476-481`). Those swipes are the rows the Access profile is about.
- Tully's door-log line explains the cleaner's swipe as normal. So a player who talks to him first is told that the
  row the game wants flagged is not odd.
- Fix: make `s5` genuinely odd and keep it closed by Tully (P3).
  - Set `"result": "denied"`, which is valid for `badge_swipe` (`ops_log_events.rb:25`), at an off hour such as
    "Thu 02:14".
  - Set `flagActionLabel` to "Flag the swipe that was refused".
  - Change Tully's line to: "That refused swipe in the night? The cleaner, trying her visitor pass on the clean room
    again."
  - The row is then the one visibly odd entry, and the line resolves it truthfully.

**M2. After the fourth link, the wallet tracer asks a question with no right answer.**
`scenario.json.erb:977-1070`; `mixer-match-board.js:156`, `:321`; `mixer-match-model.js:134`.

- Once all four deposits are matched, the board says "Now look at where they landed" and then "The mixer broke the
  chain… Which wallet did all 4 of your matches land in?", with one button per wallet.
- Every button answers "Only 1 of your 4…". The `completionText` never shows, the "Wallet found" status stays
  pending, and `checkCase` logs a case-data warning.
- The address-reuse lesson does not fit this case, and the player ends the best gadget on a failure.
- Fix, two options:
  - Engine (preferred, small): add a `minigameData.nameSlot: false` option. When it is set, `allMatched()` shows
    `completionText`, sets the status done, and skips the slot step and the `checkCase` reuse check.
  - Data-only: restructure the case into one shared exit slot. This breaks the per-suspect `money` design, so it is
    not recommended.
- Until one of these is done, the bridge (job 1 step 8) must assert that the slot prompt is absent.

**M3. The brief and the lockpick still say "unless logged", which the game cannot honour.**
`scenario.json.erb:3` (brief: "Out of scope unless logged: forcing any lock") and `:57` (lockpick: "…out of scope
unless you log it").

- There is no logging mechanic. Every pick fires the "Out of scope" hint, the debrief note and the credits line.
- HaX says "Don't force any lock" (`sc5_hax.ink:34`). So the brief promises an exemption that the game then punishes.
- The ink agent was right to drop it. Real test scopes normally forbid forced entry unless it is explicitly
  authorised in advance, so "unless logged" is also a weaker lesson.
- Fix:
  - Brief: "Out of scope: forcing any lock."
  - Lockpick observation: "Part of the kit. Forcing a lock is outside this test's scope."
  - Case sheet §2.1 and §10.1, and plan §6, to match.
  - P-l still holds: the brief, HaX and the hint all warn.

**M4. The headline "aha" (the log blames Sam) depends on the player going back to look.**
`scenario.json.erb:334` (`t_sc5_stores_clone`); `sc5_guard.ink:49-52`; `sc5_hax.ink` `clone_row`.

- E4 `card_emulated` only sets `sc5_stores_by_clone`. That global is read by an optional Tully topic and an optional
  HaX choice. Nothing prompts the player to reopen the door log.
- So many players will never see the "Sam Tully — Finance stores" row: lesson 1 of four is missed.
- Fix: add one action to `t_sc5_stores_clone`:
  `{ "type": "hint", "title": "Door log", "message": "The door log just recorded a swipe at the finance stores. Whose name is on it?" }`.
  The message names no suspect (DL32). The hook then drives a beat on every run.

**M5. The segmentation lesson does not match the evidence.**
Port maps (`scenario.json.erb:1504`, `:1509`, and the other three maps); forensic tab (`:1375`).

- The device evidence is a personal phone on the lab **Wi-Fi**. The containment offered is cutting a **wired desk
  port** ("A phone or laptop plugged in at this desk can reach the lab file share"). That would not stop a phone on
  Wi-Fi.
- Nothing in play motivates a cut: no HaX line, no objective. E12 only gets exercised by a player who clicks the
  panels unprompted.
- Fix:
  - Make the rule match what was seen. Example: zone `legacy` "<Name>'s devices" and rule title "<Name>'s
    unenrolled phone is allowed onto the lab Wi-Fi", with the consequence "Blocking it drops that phone from the lab
    Wi-Fi until IT re-enrols it". Rename the objects "Wi-Fi access list, desk 2F-nn", or keep the patch panel and
    change the evidence. One of the two has to move.
  - Add one optional HaX hub line under `{ sc5_wifi_viewed … }` (VAR declared): "If you want a device off the lab
    network before the interviews, the client has to say so: their IT and their site manager." It names no suspect
    and gives the player a reason to try the hook.

### Minor

- **m1.** `scenario.json.erb:215`: the credits line "One referral went to someone…" is wrong when two wrong
  referrals are made. Fix: "A referral went to someone the evidence did not support."
- **m2.** Continuity of the device records.
  - `:1375` calls every Wi-Fi row "clean-room staff", but Cole and Brack are not clean-room staff. Fix: "Each row is
    one member of staff."
  - `:1136`: the tracker saw Cole's phone "in the clean room" for 7 days, but the door log has her in once, in hours.
    Fix: "Personal devices heard by the clean-room tracker, last 7 days (Bluetooth and lab Wi-Fi, which reaches the
    office floor)".
- **m3.** After the purge, the only pointer to the recovery is HaX's hub line (`sc5_hax.ink:41`), which the player
  sees only by opening HaX. Fix: tamper B's text (`scenario.json.erb:641`) becomes "Two devices' rows are gone. The
  clean room has its own tracker." That is P-k safe and names no one.
- **m4.** Location slips. Ferro is placed in the office but says "Mind the benches on your way out"
  (`sc5_tech.ink:30`) and "about to gown up". Brack, at the security desk, says "Mind the pipes by the door"
  (`sc5_facilities.ink:7`). Fix: make the lines place-neutral, or place Ferro in the clean room. Placing her there
  changes the DL8 rooms, so prefer the wording fix.
- **m5.** The fact labels "Brack: clean room after hours" and "Dane: clean room after hours" state a person, while
  the closing line teaches "a log records a card". Fix: labels "Brack's card: clean room after hours" and the same
  for Dane. The fact `text` already says "card". This strengthens lesson 1 at no cost.
- **m6.** Case sheet §5 says "22 route entries over 11 triggers". The real count is 18 (4 door log + 4 mixer + 4
  network log + 4 + 2 Wi-Fi). Correct the sheet so bridge job 1 asserts the right number.
- **m7.** `sc5_tracker_paired` (`:280`, `:1122`) is written and never read. The plan said "for the debrief only".
  Fix: drop it, or add a credits line on it.
- **m8.** The hidden `sc5_cleaner` raises the validator warning for a missing `_talk` sprite (`:1099`). Fix: add
  `spriteTalk` from a sheet that has one, or accept the warning and record it.
- **m9.** The port-map arc screenshot (sheet §2, plan §6 SR4-1) is still owed. Neither handover took it. It is due
  in the first playtest.
- **m10.** Holding only the comms key, or holding no keys, sends the drawers straight into the lockpick
  (`unlock-system.js:1230-1253`). The player can be told off without choosing to pick. Picking a drawer in front of
  its owner also draws no reaction.
  - Fix: Tully's key-safe line (`sc5_guard.ink:42`) already names both keys, so this is acceptable. Optionally add
    the drawer key to the key safe's observations.
- **m11.** The unauthorised-cut debrief note disappears if HaX restores the port, or if a later authorised cut sets
  the shared `resultVar`. Fix: add a trigger on each `sc5_port_<s>` true with condition
  `!globalVars.sc5_isolation_authorised` that sets a sticky `sc5_port_unauth_<s>`, and key the notes on that.

## Parity (P-a to P-l)

| # | Result |
|---|---|
| P-a | Holds. Every suspect has the same 3 choices, no influence block, no VARs, and only `#exit_conversation` |
| P-b | Holds. No suspect topic grants anything |
| P-c | Holds. Tully names no suspect. The blind reader saw no pointer |
| P-d | Holds. The drawers have identical lock fields, and the four maps are identical apart from the substituted names |
| P-e | Not applicable |
| P-f | Holds. The mixer and the drawers each record one guilty and one clear suspect, and every other record covers all four |
| P-g | Holds (blind read below) |
| P-h | Holds. Both tamper lists hold Dane's cell (clear) |
| P-i | Holds |
| P-j | Holds. The final call reads `deduction_closed`, the timers cancel on it and the HaX and Tully choices are gated on it |
| P-k | Holds. There are `stateOverrides`, the negated `showIf` with its purge twin, and `closedBy` on both fadable cells' non-recovery routes |
| P-l | Holds, but the brief's forced-entry warning is wrong (M3) |

**Blind read (fresh Sonnet, files stripped of comments, truth withheld).**

- Scores: Ferro 4, **Brack 6**, Cole 3, **Dane 7** (Brack and Cole are the guilty pair).
- Best guess: Dane at 40%, then Brack at 35%. Forced to name a set, the reader chose Dane and Brack.
- Mechanics: no difference ("same structure, 3 topics, no conditions, only `#exit_conversation`").
- Tells named:
  - The two "vague place + Nothing to report" evening lines (Brack and Dane, one guilty and one clear: the intended
    shared shape).
  - Dane's "rota" said twice.
  - Ferro's question back.
  - Cole's "I take the invoices home" as a mild handling slip.
- Result: the top pick is innocent, and the guilty Cole scores lowest. There is no guilt-tracking tell. P-g holds.
- Cole's "invoices home" line is a small guilty-side tell. Watch it, but no change is needed.

## Fun and teaching

- **Length.** 19 interactions, or 23 on the recovery path. This is within the 25 cap and fits the 5 to 10 minute
  target. The 6-minute clean-up is warned twice (HaX's first call and the 5:00 hint), so the race is fair.
- **Gadgets.**
  - The clone, emulation, PIN pad, BLE pairing and network lookups are each satisfying.
  - The wallet tracer is the best puzzle but ends on an unanswerable prompt (M2).
  - The door-log flag is a guess (M1).
  - The port maps are unmotivated (M5).
- **The aha.** Sound in design, but it relies on the player going back to the door log (M4). The two-profile
  structure, where the Exfiltration referral needs no after-hours swipe, is a good, earned twist.
- **Lessons.**
  - Badge cloning: correct, once M4 lands.
  - Forced entry: correct, once M3 lands.
  - Log tampering with a recovery from an independent sensor: correct and well shown.
  - Segmentation: muddled until M5.
  - The next-step verdict nouns and "a match supports an interview, not a finding" are clear throughout.

## Counts

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 5 |
| Minor | 11 |

## Round 1 outcomes

Fixed in commit "Showcase SC5: review R1 fixes" (2026-12-02).

| # | Outcome |
|---|---|
| M1 | Done. `s5` is a refused swipe (`Fri 02:14`, `denied`), moved after `s6` because seed rows must ascend (id kept). Label "Flag the swipe that was refused". Tully's cleaner lines now sit inside `{ sc5_doorlog_flagged: }`: he closes the row after the flag and no longer explains it beforehand |
| M2 | Done: `"skipFinalTrace": true` on the board, read by P10b-E15 (`81b80dc6f`). Bridge job 1 step 8 asserts no slot prompt (sheet updated) |
| M3 | Done. Brief "Out of scope: forcing any lock."; lockpick "Part of the kit. Forcing a lock is outside this test's scope."; case sheet §2.1, §10.1 and §11.3 match. SHOWCASE_PLAN.md §6 left for its owner (file modified by another session) |
| M4 | Done. `t_sc5_stores_clone` adds the "Door log" hint (names no suspect) |
| M5 | Done by moving the cut to the evidence: the four maps are now lab Wi-Fi access lists ("<Name>'s unenrolled devices are allowed onto the lab Wi-Fi", button BLOCK DEVICES, "until IT re-enrols them"). Two sign-offs kept. HaX hub line under `{ sc5_wifi_viewed and not deduction_closed }` gives the reason in play. Brief, Tully, HaX and debrief wording follow. Ids and vars unchanged |
| m1 | Done ("A referral went to…") |
| m2 | Done (both texts) |
| m3 | Done (tamper B names the tracker) |
| m4 | Done by wording: Ferro "Right. Back to the coating."; Brack "Anything round here that hisses, leave it to me." |
| m5 | Done ("Brack's card: …", "Dane's card: …") |
| m6 | Done: sheet says 18 route entries over 11 triggers |
| m7 | Done: credits line "The asset tracker's own log filled the gap the clean-up left." on `sc5_tracker_paired && sc5_cleanup_go` |
| m8 | Done: cleaner uses `female_office_worker` with its talk and viseme sheets; the warning is gone |
| m9 | Open, for the bridge job (unchanged) |
| m10 | Done: key-safe observation names the spare comms and desk keys |
| m11 | Done: sticky `sc5_port_unauth_<s>` via `t_sc5_port_unauth_<s>` (condition `!sc5_isolation_authorised`); the four notes read it |

Proof: validator `--strict-social --no-graph` **0 errors, 3 warnings** (20 s timed call, lockpick graph, `||`); dialoguelint
"Totals by rule: none"; inkcheck clean on all six; loopcheck clean on `start` and `hub` of all six. No room changes, so
door alignment is unchanged.

Blind read (fresh Sonnet, comments stripped, truth withheld): Ferro 2, **Brack 7**, Cole 1, Dane 6; best guess Brack
40 %, forced set Brack and Dane. No mechanical difference; Tully and HaX point at no one. The top pick is now a guilty
suspect (R1's reader picked Dane). The cause is still the shared vague-evening shape (one guilty, one clear) and the
other guilty suspect scores lowest, so the read stays near chance on the set. P-g holds, but watch it. One reader note
acted on: Tully's cleaner line now reads "She mops the corridor outside it."

## Round 2 (delta)

Reviewer: fresh read-only reviewer, 2026-12-02. Scope: commit `c94593f55` against the R1 findings, with E15
(`81b80dc6f`). Line numbers are those of `scenario.json.erb` and of the engine files at the branch head.

### Proof run

- Validator (`--strict-social --no-graph`): **0 errors, 3 warnings**: the 20 s timed call, the lockpick graph and
  `||` in `t_sc5_wifi_part`. No DL finding, so the four new `t_sc5_port_unauth_<s>` routes trace to a room (X18).
- dialoguelint: "Totals by rule: none".
- inkcheck: clean on all six stories.
- loopcheck: clean on `start` and `hub` of all six stories.
- The compiled `.json` holds the new guard and HaX lines, so the ink and the JSON are in step.

### R1 findings

| # | Status | Check |
|---|---|---|
| M1 | **Fixed** | `s5` is `Fri 02:14`, `denied`, placed after `s6` (`:132-142`). `denied` passes the seed filter (`ops_log.rb:409-413`) and shows as `DENIED` (`:449`). The flag sets `sc5_doorlog_flagged` (`:858-864`), which gates the grant (`:309-325`) and Tully's explanation (`sc5_guard.ink:48-52`). Tully no longer explains the row before the flag. The row is now the one plainly odd entry: refused, 02:14, a non-suspect. A player who reads the RESULT column finds it. That is a small read, not a guess, which fits "not hard". See n2 for the label |
| M2 | **Fixed** (cosmetic left) | `skipFinalTrace: true` (`:1139`). After the fourth link `tryLink` sets `traced` and skips the slot step (`mixer-match-board.js:158-162`), so no unanswerable prompt appears. See n1 for the TRACED panel |
| M3 | **Fixed** in the scenario and the case sheet | Brief `:3` and lockpick `:57` match HaX. **For the plan owner:** `SHOWCASE_PLAN.md:1036` still says "*Out of scope unless logged:* forcing any lock". It should read "*Out of scope:* forcing any lock." |
| M4 | **Fixed** | The `hint` action is applied by `apply-actions.js:370-381` and fires once (`scenario-triggers.js:110-111`). It names no suspect |
| M5 | **Fixed** | See the M5 check below |
| m1-m8, m10 | **Fixed** as R1's outcome table says | Spot-checked: `:215`, `:1212`, `:1451`, `:654`, ink lines, `:2075`, `:2218`, `:1173-1175`, `:303` |
| m9 | **Open** | Still owed for the bridge job. The arc is now the Wi-Fi exception |
| m11 | **Fixed** | `t_sc5_port_unauth_<s>` (`:677-737`). The nsm writes `resultVar` before `severVar` (`network-segmentation-map-minigame.js:321-325`). So when both sign-offs are in, the trigger's `!sc5_isolation_authorised` condition is false and the trigger is not marked as fired (`scenario-triggers.js:113-116`). A block without both sign-offs leaves a sticky note that a later restore cannot clear. Correct |

**M5 check (the Wi-Fi access list).**

- **Consistent with the evidence.** The device evidence is a lab Wi-Fi capture and the tracker's Bluetooth and
  Wi-Fi log. The forensic tab notes that office PCs are wired and absent. The control now acts on the same
  medium: each person's unenrolled devices are allowed onto the lab Wi-Fi by an old exception. Every text the
  player sees follows the change: the map title, the BLOCK DEVICES button, the rule, the consequences, the modal,
  the hints, the brief, Tully's sign-off topic, HaX's heads-up and restore lines, and the debrief notes. No
  "port", "patch" or "cut" wording is left in the player-facing text. The ids keep the `port` name, but players
  never see ids.
- **The lesson is correct.**
  - An exception that lets unmanaged personal devices onto a sensitive network is the weakness.
  - Removing the exception, and allowing the devices back only once they are enrolled, is the right fix.
  - A tester does not change a client's systems without the client's authorisation. Here that is two sign-offs:
    IT security, and the site manager.
  - HaX's reason line, "before the interviews", frames the block as containment that the client must order. It
    names no suspect and is gated on `sc5_wifi_viewed` (`sc5_hax.ink:44-46`).
- The two sign-offs are unchanged (`:1526-1533`). The four maps are still identical apart from the name and the
  desk number.
- See n3 and n4 for two small gaps.

### Parity: blind read (fresh Sonnet, comments stripped, truth withheld)

- Scores: Ferro 4, **Brack 5**, Cole 3, Dane 4 (Brack and Cole are guilty).
- Best guess: Brack at 30%, which the reader called "barely above chance". Forced to refer a set, the reader chose
  Brack only, and added that "the dialogue supports referring no one".
- Mechanics: none. All four scripts have 28 lines, 3 topics, no variables, no conditions, and only the
  `#exit_conversation` tag. The HaX variables are symmetric.
- Tully and HaX point at no one. The reader read Tully's lines as clearing a non-suspect.
- **Judgement: P-g holds.** The spread is two points, and the guilty pair sits top and bottom again, so the set is
  read at chance. One pattern is worth watching. Brack has topped two reads in a row (40%, then 30%), each time on
  "I don't clock myself in and out", which echoes the Access profile. See n5.

### New findings

No blocker or major finding.

**Minor**

- **n1.** With `skipFinalTrace`, the TRACED panel shows a big line that reads just "wallet". The cause:
  `renderMiddle` prints `slotLabel` followed by `reusedSlot(...)`, and `reusedSlot` returns null here because
  each deposit lands in a different wallet (`mixer-match-board.js:318-322`, `mixer-match-model.js:117`). Also,
  every time the board opens, `checkCase` still logs "the required deposits do not all land in one slot" to the
  console (`mixer-match-board.js:70`, `mixer-match-model.js:133-135`).
  - Fix, for the E15 owner: when `skipFinalTrace` is set and the slot is null, drop the big line, and skip the
    reuse clause in `checkCase`.
  - The `completionText` already says the right thing.
- **n2.** The flag button's label, "Flag the swipe that was refused", appears on every selected row
  (`ops-log-minigame.js:463`). So it reads oddly on an `ok` row, and it states the answer's test.
  - The row is now plainly odd, so "Flag the odd swipe" would make the flag a small deduction without the R1 trap.
  - Optional. The current label is acceptable under "not hard".
- **n3.** Each access list says the named person's devices "are allowed onto the lab Wi-Fi". A player can read
  that as the Exfiltration evidence for all four, but "allowed" is not "seen".
  - Fix: add to each `rulesIntro`: "This list says whose devices may join, not whose did."
  - This also teaches the difference between the policy and the logs.
- **n4.** A block made with both sign-offs earns nothing in the debrief, while one made without them earns a note.
  - Optional: add a credits line on `globalVars.sc5_isolation_authorised`, such as "A device block went in with
    the client's two sign-offs." That way the right way is also seen.
- **n5.** Parity watch: Brack's "I don't clock myself in and out" (`sc5_facilities.ink`, `ask_evening`) is the
  line that has put him top in two reads.
  - Optional: make it as plain as Dane's rota line, for example "Oh, about the building somewhere. Boilers don't
    keep office hours."
  - Or leave it, since the set is still read at chance.

### Counts (round 2)

| Severity | New | R1 still open |
|---|---|---|
| Blocker | 0 | 0 |
| Major | 0 | 0 |
| Minor | 5 | 1 (m9, the bridge screenshot) |

### Round 2 fixes and outcomes

- n1: engine change, defaults unchanged. With `skipFinalTrace`, the finished panel drops the big "wallet ..." line when the matches share no slot, and `checkCase` skips the one-slot rule (`mixer-match-board.js` `renderMiddle`, `mixer-match-model.js` `checkCase`). New test in `mixer-match-onmatched.test.mjs`; the four mixer and blockchain JS tests pass.
- n2: flag label is now "Flag the odd swipe". n3: each access list adds "This list says whose devices may join, not whose did." n4: credits line "A device block went in with the client's two sign-offs." (`sc5_isolation_authorised`, set only on a sever).
- n5 and parity: Brack's line is now "Oh, about the building somewhere. Boilers don't keep office hours." (same shape as Dane's rota line).
- Parity re-read (fresh Sonnet, truth withheld): Ferro 3, Brack 4, Cole 1, Dane 4; referred Brack and Dane at about 55%, "a weak call". Brack no longer sits alone on top (tied with Dane, an innocent); the spread is wider than before, with Cole low on "specific mundane detail". Not chased further: one read, low confidence.
- SHOWCASE_PLAN.md:1036 now reads "Out of scope: forcing any lock".
- Validator (`--strict-social --no-graph`) 0 errors, 3 warnings; dialoguelint none; inkcheck and loopcheck clean on all six stories.

Round 2 outcomes: loop closed after round 2 (0B/0M)
