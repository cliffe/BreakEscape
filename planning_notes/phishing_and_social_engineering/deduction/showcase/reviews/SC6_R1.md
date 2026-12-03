# SC6 "Referral": review round 1

Reviewer: fresh read-only reviewer, 2026-12-02. Scope: `scenarios/showcase_deduction_channels/` (data and ink)
against `cases/SC6_CASE_SHEET.md`, `SHOWCASE_PLAN.md` §0 and §7, and the handovers `SC6-data.md` and `SC6-ink.md`.
All paths below are under `scenarios/showcase_deduction_channels/` unless they name another folder.

## Proof run

- Validator `--strict-social --no-graph`: **0 errors, 5 warnings, no DL finding, no mail note.** The warnings are
  the four `grant_facts` `facts`/`place` schema warnings and the 1500 ms `timedConversation`. Door alignment OK.
- dialoguelint on the mission folder: "Totals by rule: none". (Passed the `.erb` alone, it lints the mail templates
  as ink and reports three `voiced-variable` errors on `{account_name}`, `{account_address}` and `{project}`
  (`scenario.json.erb:1426`, `:1436`). That is a misuse of the tool, not a finding: the folder form is the one
  the tool documents, `dialoguelint.mjs:5-7`.)
- inkcheck: all six clean at `start`; the members are also clean at `hub` with `sc6_test_note_sent=true`.
- loopcheck: `start` and `hub` clean in all six; HaX `referrals` clean with `sc6_concern_done=true`.

## The simulation framing

Each point checked against the data, the ink and the lab rules the sheet cites (§4.3).

| Rule | Holds? | Where |
|---|---|---|
| RoE gate first, both purposes and both signatories before anything is sent | Holds | `ink/sc6_hr.ink:26-42`: the RoE runs in full before `stop_q`. Purposes are at `:28-31` and signatories at `:37`. Nothing can be sent early: the contact is `revealedBy: sc6_roe_signed` (`scenario.json.erb:1484`, enforced at `mail-data.js:67`), the To list is contacts-only, and the PC sits behind a key that is handed over only inside `{ sc6_roe_signed: }` (`sc6_hr.ink:62-66`). The stop-rule question loops with a reason for each wrong answer (`:44-56`). The law line comes once (`:61`). |
| Work addresses only, `.example` brands | Holds | The one contact is `design-team@brightwater.example` (`:1478-1486`). The sender is `brightwater-sim.example` with `spoofsFrom: false` (`:1468`). No personal address appears anywhere in the mail config. |
| No landing page, link kit or credential capture | Holds | `payloadKit: []` (`:1505`). There is no `expectedLink`, no `foothold` and no landing page. The ask names the intranet path in plain text (`:1454`). The RoE says nothing typed is collected (`sc6_hr.ink:33`). |
| The measure is a visit | Holds | `outcome.setGlobal sc6_pack_visited` (`:1595`). The console says "Device and enrolment per visit only" with no times (`:676`). |
| "A click is never a disciplinary finding" | Holds | RoE (`sc6_hr.ink:31`), HaX's first call (`sc6_handler.ink:43`), HR `inquiry` (`sc6_hr.ink:73`), the note "Nobody is in trouble" (`scenario.json.erb:567`) and the `closingLine` (`:1378`). See F2 for the strain the profile wording puts on it. |
| A match earns an interview, never a verdict | Holds | `verdictNoun` "Refer for interview". HR: "A match on the evidence earns someone an interview. It never makes them guilty" (`sc6_hr.ink:73`). HaX: "A referral is a step, not a verdict." (`sc6_handler.ink:146`). The success body says "Interviews are HR's next step" (`scenario.json.erb:81`). |

Nothing reads as covert phishing or credential harvesting. The two problems below are coherence problems inside a
sanctioned test, not safety problems: F1 (retries send more mail than the RoE allows) and F2 (the profile wording
makes the visit itself sound incriminating).

## Contract and engine facts

- **Trigger `where` keys.** Every `where` is `{ "value": true }` on a `global_variable_changed:` event, and every
  emitter carries `value` (`npc-game-bridge.js:63`, `scenario-timer-dispatcher.js:369`, `mail-scheduler.js:780`
  through the shared writer). `matchesWhere` compares keys strictly (`scenario-triggers.js:23-29`). The four
  `t_sc6_nfa_*` triggers have no `where` and gate on `condition`, which is correct: a `false` write fails the
  condition and does not use up the trigger.
- **X18 (every route can be placed in a room).** The four `device` trigger routes declare `room: "sc6_hr_office"`
  (`:1105-1176`). The object routes name `sc6_gateway` (IT room) and `sc6_contract_board` (HR office). Every route
  has a `place`.
- **DL25 and DL26.** No locked object grants a clue. The gateway, the contract and the noticeboard are unlocked
  `notes` objects with no `contents`, no minigame and `takeable: false`, so the validator is quiet.
- **EQ16.** No trigger has `where.itemId`, so it does not apply.
- **Board `mode`.** It is inside `minigameData` (`:437`), with no top-level `mode`.
- **"No further action" before the close.** The four `nfa` writes come before `sc6_review_done` in
  `completionActions` (`:826-850`). `t_sc6_review_done` reads `!deduction_closed` (`:263-280`). The outbox confirm
  carries its own `condition` and its own text, plus a hint after the close (`:975-1006`).
- **Critical path.** It is no longer 24: see F4.
- **Contract.** Rooms, objects, globals, the deduction block, mail data, objectives and mission.json all match the
  sheet. Each recorded deviation has a reason:
  - the full-displayName speaker prefixes;
  - two placements moved (`sc6_admin` to 3,3 and the noticeboard to 8,4);
  - the swapped "Not yet" order;
  - the new `concern_reply` gate.

## Parity P-a to P-l

- **P-a holds.**
  - The four member stories are structurally identical: three hub choices, two lines each in `ask_week` and
    `ask_own`, one `#exit_conversation`, the same VAR and the same `{stopping:}` shape (`sc6_*.ink:5`, `:12-19`).
  - The four bark mappings differ only in their line and delay.
  - The simulation is one target, one event and one four-cell batch.
- **The ink agent's `VAR sc6_test_note_sent`** (against §11.3's "no VARs"): **accept it.**
  - It is read identically in all four stories.
  - It gates only a reaction on re-entry: no choice, grant or tag.
  - It gives each member a reaction in their own voice, which is the plan's "hear the office take it" beat.
  - It does not break P-a, because the shape is the same.
  - Record it in the sheet (F6). The bridge's parity probe should assert the identical VAR list.
- **P-b holds:** no member topic grants anything.
- **P-c holds:** HR's `inquiry` names all four, once each (`sc6_hr.ink:71`).
- **P-d holds:** no member has a container.
- **P-e holds:** all four react to the one note event.
- **P-f holds:**
  - the gateway speaks to all four `sent` cells;
  - the contract is Whitlock's clear twin;
  - the console speaks to every `device` cell.
- **P-g holds.** A blind read by a fresh Sonnet reader, not told the truth, gave these scores out of 10:

  | Member | Score | Note |
  |---|---|---|
  | Amari (clear) | 6 | Her "Is this about the email?" is the innocent tell the sheet allows. |
  | Baird (clear) | 4 | |
  | Whitlock (clear) | 3 | |
  | Reyes (guilty) | 3 | |

  - The reader's best guess was **Amari at about 35 %**, which is wrong.
  - The reader found no structural difference between the four stories and nothing diagnostic in the four reactions.
  - The reader found no shaming. Ollie's "so nobody else feels daft" is self-deprecating, not disciplinary.
- **P-h and P-k do not apply.**
- **P-i holds:** cell ids follow `sc6_<role>_<slot>`, and the rows and sections are in surname order.
- **P-j holds:** HaX's acting choices (`sc6_handler.ink:52-54`, `:75-78`), the form triggers, the form's confirm
  trigger and the outbox all read `deduction_closed`.
- **P-l holds:**
  - the brief warns both kinds of call;
  - HaX warns at `roe_signed` (`:58`) and before an empty referral (`:112`);
  - every "No further action" sublabel warns;
  - both confirms warn.

## Fun and teaching (a play-through in the head)

- **What works.** The opening is clear and warm. The stop-rule question is a real choice with kind corrections.
  Building the lure is a small puzzle: choose the pretext, then the project (one decoy each), with a hint ladder.
  The console rows landing one a second, the note and four barks, and the gateway twist ("everyone opened it, so a
  visit says nothing") are the game's best minute. The debrief lands the lesson.
- **What sags.**
  - The RoE is 12 narrator lines in a row (see F5).
  - The last third is three forms back to back with no person in between (F7): about 13 of the 25 interactions.
  - Neither sinks the case, but the end reads more like paperwork than play.

## Findings

### Major

**F1. Retries send more email to the team than the RoE allows.**
- Files: `scenario.json.erb:1587`, with `:1589-1592` and `sc6_hr.ink:32`.
- The RoE scope is "One email to the design-team work list". The design expects missed sends: the desk-pass decoy,
  the Harbour decoy, and the hint ladder that starts on the second miss.
- Each missed send replies "Auto-reply: delivered to 4 members of design-team. No visits...". So in the story, every
  failed draft really went to the staff, and a learner who retries three times has broken the signed scope three
  times, in a case whose lesson is "run it by the signed rules".
- **Fix:** make a miss a draft that is held before sending, not a delivery. For example, set `replies.missed` to
  "Held for HR sign-off, not sent: the team isn't expecting this, so it would test nothing. Try again."
- Adjust the job 1 assertion text (sheet §13.1 step 5) to match.
- Optionally, make `replies.landed` say the email has gone and the visits are showing on the console, so that only
  one send is ever "delivered".

**F2. The profile words make the visit sound incriminating.**
- Files:
  - `scenario.json.erb:1285`, `:1297-1299`, `:1322-1326` and `:1393`;
  - the brief at `:3`;
  - sheet §4 and §10.1.
- The slot, the `unmanaged` clue, the clause, the profile text, the brief line "Leak: Opened the pack on an
  unmanaged phone, and sent design files outside" and Reyes's "Why" note all name **opening the test email's page**
  as half of what gets someone referred.
- That pulls against "a click is never a disciplinary finding", against purpose (2) (the inquiry reads only device
  type and enrolment), and against the plan's own SR3-2 move, which made the concern chip "an asset fact, not a
  visit" (`:717`).
- The brief already gives the real profile: "shared from a phone outside device management".
- **Fix (plan owner's call; it touches the sheet and the brief together):**
  - relabel the slot and profile part "Uses a phone outside device management";
  - set the `unmanaged` label and clause to "uses a phone outside device management" (DL23 lower-case match);
  - set `managed` to "uses managed devices only";
  - change Reyes's `missed_guilty` note to "uses a phone outside device management";
  - leave the cell texts as they are, because they correctly say the simulation is where the device was logged.
- Re-run the validator for DL9(d), DL10 and DL23.

### Minor

**F3. The noticeboard note contradicts the email.**
- File: `scenario.json.erb:567`.
- The note says "The real pack is on the intranet as usual", but the email sent people to the real intranet page
  (`:1455`), and the console says "4 of 4 opened the pack on the intranet" (`:676`). That implies the test pack
  was fake when it was not.
- **Fix:** "The pack is real and stays on the intranet; the email just came from the test sender."
- Also consider dropping "nothing you typed was collected", since nobody was asked to type anything. It could be
  "nothing was collected but device and enrolment".

**F4. The critical path is 25, not 24.**
- Files: `ink/sc6_handler.ink:66-71`; sheet §13.0 and plan §0.5.
- The ink handover's change makes `concern_reply` ask "Not yet / Go through the names." before the list, which adds
  one interaction.
- With the optional console it is 26, one over the §0.5 cap of 25 if the console is counted.
- **Fix:** update §13.0 and §0.5 to 25, and add "Go through the names." as step 16 in job 1. The alternative is to
  keep the safe-first prompt but drop one step elsewhere: for example, auto-select the only contact, which gives 24.

**F5. The RoE is 12 Narrator lines in a row, with no beat between them.**
- File: `ink/sc6_hr.ink:27-38`.
- It is the right text, but in play it is a wall of legal text before the first choice.
- **Fix, keeping the text word for word:** put one short Hale-Okoro line between the purposes (`:31`) and the
  scope (`:32`), for example "That second purpose is why I asked our data protection officer to sign too." It
  teaches purpose limitation in a person's voice. The `inkcheck` RoE join test must then skip her line.

**F6. The member VAR deviation is not recorded in the contract.**
- Files: sheet §11.3 ("no VARs") and §14 P-a.
- **Fix:** amend §11.3 to allow `VAR sc6_test_note_sent` read only in `hub`, with the same shape in all four.
- Add to the job 1 parity probe (§13.1 step 2) that the four stories declare the same VAR list.
- Note that the reaction plays only on a re-entry (`start` goes straight to `hub.topics`, `sc6_designer.ink:9`).
  A player who first talks to a member after posting the note hears the plain intro, not the reaction. That is
  acceptable, but say so.

**F7. The end game is three forms with no person in between.**
- Files: `scenario.json.erb:688-862`, `sc6_handler.ink:66-118`.
- The concern form, HaX's list and the review form plus confirm come back to back.
- **Fix (cheap):** let Dr Hale-Okoro react once, in person, after the review is sent. For example, give her hub a
  `{deduction_closed:}` line: "Thank you. Facts, one referral, and the clears on record. That's how it should look."
  This also gives her a reason to be in the lobby at the end.

**F8. The "facts never sent" note implies a referral that cannot exist.**
- File: `scenario.json.erb:1388`.
- HaX's referral list is gated on `sc6_concern_done` (`sc6_handler.ink:54`, `:71`), so whenever this note shows,
  Reyes was never referred.
- **Fix:** "You never sent HR the facts, so there was nothing to refer him on."

## Counts

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 2 (F1, F2) |
| Minor | 6 (F3 to F8) |

## Round 1 outcomes

Fixed 2026-12-02, commit "Showcase SC6: review R1 fixes".

- **F1, fixed.** A miss is a draft that the list holds for HR's sign-off, and it never reaches the team. The seeded
  "Simulation sender ready" mail says so. `replies.missed` is the list's hold notice. `replies.byChoice.<pretext>.sentLine`
  replaces the banner "It did not land." with "Held as a draft for HR. Nothing went to the team." Only the one released
  send says "delivered". Dr Hale-Okoro also says it during the RoE ("Anything that misses the brief stays a draft").
  Engine limit, recorded in §4.1: every send is still filed under Sent; in the story that is the sign-off queue.
- **F2, fixed (orchestrator's decision).**
  - The slot, the clues, the clause, the profile and the brief now read "uses a phone outside device management" or
    "uses managed devices only".
  - The four device cells name the device-enrolment check (RoE purpose 2) instead of the visit. The route `place` is
    "the device-enrolment check on the HR office console", so the toast text changes.
  - The Reyes, Amari and Baird debrief notes and the `closingLine` no longer use opening the pack as a reason. The
    closing line says opening it "counted against nobody", and the console's Result row adds "and that is never a
    finding".
  - Sheet §15 item 18 records the change. The clue ids, counts and globals are unchanged, so DL6, DL8 and §12 still
    hold. Validator `--strict-social`: 0 errors, the same 5 warnings, no DL finding.
- **F3, fixed.** The noticeboard now says "nothing was collected but device and enrolment. The pack is real and stays
  on the intranet; the email just came from the test sender."
- **F4, fixed.** The count is 25 (26 with the console). Updated: sheet §1, §13.0 and job 1 step 10 ("Go through the
  names."), and SHOWCASE_PLAN §0.5 and the §7 steps.
- **F5, fixed.** Two lines from Dr Hale-Okoro break up the RoE: one after the purposes (purpose limitation) and one
  after the scope (one email, drafts held). The Narrator text is word for word. A join check must skip her lines.
- **F6, fixed.** §11.3 records the one `VAR sc6_test_note_sent` (read only in `hub`, the same shape in all four, and
  playing only on re-entry). The job 1 parity probe asserts that the four stories have the same VAR list, and P-a
  notes it.
- **F7, fixed.** After the close, Dr Hale-Okoro's `hub` gives a two-line reaction in person, and `start` routes to it.
  HaX's `after_close` points the player to her in reception.
- **F8, fixed.** The note now reads "You never sent HR the facts, so there was nothing to refer him on."
- **Blind read** (fresh Sonnet, read-only). It found no line that ties a click to guilt, and it judged the held
  draft consistent with "one email". From its comments I also:
  - made the `closingLine` tail outcome-neutral ("facts to HR first, then a call on everyone");
  - softened the miss reply ("wouldn't be a fair test");
  - changed the stop-rule rebukes to "Not quite."
  I declined two of its suggestions: closing beats for the four members (they would put parity at risk) and changes to
  the guarded lines (they are P-g by design).
- **For the bridge writer:**
  - Changed: the toast place text, the banners and replies for a miss and a landing, `sc6_hr` `start`/`hub` after the
    close, and HaX `after_close`, which now has two lines.
  - Unchanged: knot names, cell ids and globals.
- **Proof.** Ink compiled 6/0. dialoguelint: "Totals by rule: none". inkcheck and loopcheck are clean on all six
  (`sc6_hr` also with `deduction_closed=true`). Door alignment OK.

## Round 2 (delta)

Reviewer: fresh read-only reviewer, 2026-12-02. Scope: the fix commit 466e06a91 against the R1 findings, and a
re-check of the simulation framing and parity on the current `scenarios/showcase_deduction_channels/`. Paths are
under that folder unless they name another.

### Proof run

- Validator `--strict-social --no-graph`: **0 errors, 5 warnings** (the same four `grant_facts` `facts`/`place`
  schema warnings and the 1500 ms `timedConversation`). No DL finding, no mail note.
- inkcheck: all six clean at `start`. The four members are also clean at `hub` with `sc6_test_note_sent=true`, and
  `sc6_hr` is clean at `start` with `deduction_closed=true`.
- loopcheck: `start` and `hub` are clean in all six. `sc6_hr` `hub` is clean with `deduction_closed=true`, and
  `sc6_handler` `after_close` is clean.
- No `.ink` is newer than its `.json`.

### R1 findings

| R1 | Status | Evidence |
|---|---|---|
| F1 | **Fixed** | See the note below the table. |
| F2 | **Fixed** | See the note below the table. |
| F3 | **Fixed** | The note no longer contradicts the email (`scenario.json.erb:567`). |
| F4 | **Fixed** | Sheet §13.0 counts steps 1 to 25, with "Go through the names." at 16 and "26 with the console". SHOWCASE_PLAN `:209` says 25/26/24. The two new RoE lines add no choice, so the count holds. |
| F5 | **Fixed** | Two of her lines break the run (`ink/sc6_hr.ink:39`, `:42`). The Narrator text is unchanged, and sheet §11.1 records that the join check skips her lines. |
| F6 | **Fixed** | Sheet §11.3 records the one VAR and the job 1 VAR-list probe. |
| F7 | **Fixed** | `sc6_hr.ink:9-21` adds the after-close reaction. HaX's `after_close` points the player to her (`sc6_handler.ink:155`). |
| F8 | **Fixed** | `scenario.json.erb:1388`. |

**F1: only one send reaches the team.**
- In the data, every miss is a held draft:
  - `replies.missed` (`:1587`) is the list's hold notice.
  - `byChoice.sc6_pre_brand_pack.missed` (`:1591`) covers the Harbour decoy.
  - `byChoice.sc6_pre_desk_pass.missed` (`:1598`) covers the desk-pass decoy.
- The engine picks these as expected. `dataOnlyText` picks the byChoice entry by `result.landed`, and
  `sentResultLine` picks `sentLine.missed` in place of "It did not land." (`mail-bridge.js:585-591`, `:615-629`).
  Both key on the chosen pretext (`sentTemplateIdOf`, `:544-548`).
- The desk-pass pretext cannot land: its topic is `facilities`, `pretextRelevant` fails, and the target's interests
  are `brand` only.
- "Delivered" appears only in the `landed` text.
- The engine files every send under Sent. That does not contradict "one email" in what the player sees:
  - the seeded "Simulation sender ready" mail says the list holds every email for HR's sign-off (`:1499`);
  - Dr Hale-Okoro says so during the RoE (`sc6_hr.ink:42`);
  - each send's banner names its fate.
- The only gap is a send after the landing: see N1.

**F2: nothing ties opening the pack to guilt.**
- The slot, the clues, the clause and the profile all say "uses a phone outside device management" or "uses managed
  devices only" (`:1285`, `:1294-1305`, `:1322-1328`). So does the brief (`:3`).
- The four device cells name the device-enrolment check, purpose 2 of the signed RoE (`:1106-1172`). The route
  `place` says so too.
- The console's Result row says the opening "is never a finding" (`:676`). The `closingLine` says it "counted
  against nobody" and names the DPO's purpose (`:1378`). Her new RoE line, "The inquiry gets the device, never the
  click" (`sc6_hr.ink:39`), teaches purpose limitation in a person's voice.
- The evidence has an honest route: a visit records device and enrolment under a purpose both signatories signed, and
  the inquiry reads only that.
- A grep of the data and ink for opening, visiting or clicking finds no line that counts any of them against anyone.
- DL6 and DL8 still hold:
  - the clue ids, counts and cells are unchanged (2 `unmanaged`, 2 `managed`, 2 `sent_out`, 2 `not_sent`);
  - `solution` is unchanged;
  - the strict validator is quiet.
- The blind reader also found no such line.

### The simulation framing (re-checked after the changes)

| Rule | Holds? | Where |
|---|---|---|
| RoE first, both purposes, both signatories | Holds | The RoE runs in full before `stop_q` (`sc6_hr.ink:33-50`). The note copy has the same text (`scenario.json.erb:378`). The contact is `revealedBy: sc6_roe_signed` (`:1484`; `mail-data.js:63-70`). The new lines sit inside the RoE and send nothing. |
| `.example` only | Holds | `:1463`, `:1481`, `:1494`. `spoofsFrom: false`. |
| Nothing capturable | Holds | `payloadKit: []`, no `expectedLink`, no `foothold`, and no landing page. The new note text, "nothing was collected but device and enrolment", is accurate (`:567`). |
| The visit is the measure | Holds | `outcome.setGlobal sc6_pack_visited` (`:1611`). The console reports device and enrolment per visit only. |

### Parity (blind read)

A fresh Sonnet reader, not told the truth, read the scenario and the six ink files.

- **Caveat: the read was not fully blind.** The reader read `scenario.json.erb` in one pass, so it saw `solution`
  before it scored. It says its ink-only scores are honest, but count this read as weaker than R1's.
- **Scores out of 10:** Reyes 6, Whitlock 5, Amari 4, Baird 1.
- **Best guess:** Reyes at about 35 %. Next were Whitlock at about 30 % and Amari at about 25 %. That spread is
  near the floor.
- **Wording:** the reader found no structural giveaway. It flagged Reyes's "I don't count my emails"
  (`ink/sc6_designer.ink:28`) as a faint wording lean.
- **Comparison with R1:** this line is unchanged since R1. That blind reader scored Reyes 3 and guessed Amari. The
  two readers split, so P-g still holds. See N3.
- **Q2 and Q4:** the reader found no line that ties a click to guilt, no shaming, and the framing intact.
- **Q3:** the reader found the post-landing re-send (N1) on its own.

### New findings

**Blocker:** none. **Major:** none.

#### Minor

**N1. A send after the landing is "delivered" again.**
- **The problem.** Nothing stops a second send to the team once the correct email has landed:
  - the contact gates only on `revealedBy` (`mail-data.js:63-70`);
  - `performSend` has no once-landed guard (`mail-bridge.js:402-470`);
  - `maxSends` counts misses too (`mail-client-minigame.js:366-391`), so it cannot do the job.
- **What the player sees.** A learner who reopens the mail PC after the console fills and resends the brand pack
  with Lumen gets "Released by HR and sent: the one email the rules allow." again. The auto-reply also says
  "delivered to 4 members" again (`:1586`, `:1590`, `:1593`).
- **The effect.** That is two emails to the team, in a case whose lesson is the signed scope. The outcome global is
  already true, so nothing else fires. Only the text is wrong, and only off the critical path.
- **Fix, either of these:**
  - Engine, preferred, for the mail owner: add a contact `hiddenBy`/`closedBy` global that mirrors `revealedBy` in
    `visibleContacts`. Set it on `sc6_pack_visited`, and have the mail PC say "Released. The list takes nothing more
    from this account."
  - Data only: record it in sheet §4.1 beside the Sent-folder limit as an accepted engine limit, and add to the
    `landed` reply: "Anything sent after this stays a draft." That keeps the second banner wrong, but it tells the
    player the rule.

**N2. The console colours a person's row red or green.**
- File: `scenario.json.erb:618-660`.
- The unenrolled rows use state `DEGRADED` and the managed rows use `CLEAN`, under each member's name.
- The RoE and the new lines say the result is about the device, not the person. A red row beside "Joss Amari" can
  read as a mark against her, which is the strain F2 removed from the words.
- **Fix (optional):** use a neutral state for "not enrolled" if `command_board` has one. Otherwise, make the label
  carry the asset framing, for example "Phone not enrolled (IT to fix)".

**N3. The one line about email in the members' ink belongs to the guilty member.**
- File: `ink/sc6_designer.ink:28`.
- Reyes's "I don't count my emails" is the only `ask_week` line that mentions email, in a case about a mail leak.
- One of two blind readers leaned on it. R1's reader did not, so P-g holds and this stays minor.
- **Fix (optional):** keep it as a guarded line on purpose and say so in sheet §14 P-g. Or neutralise it, for example
  "Busy, mostly. Type proofs all day."

**Considered and not raised:**
- **The note is optional.** The same-day note is not forced before close. It was by design in R1, and a debrief
  note covers it (`:1395-1398`).
- **Joss's nerves.** Her anxiety (`sc6_intern.ink:28`) is not "distress" under the stop rule.
- **The gateway log.** It is a separate source from the simulation result, so the RoE's "that result and nothing
  else" (`:378`) is not breached.
- **"Never the click."** This line (`sc6_hr.ink:39`) is slightly generous: a "No visit" row would show who did not
  open the pack. With 4 of 4 opening, this case cannot show it.

### Counts (round 2)

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 0 |
| Minor | 3 (N1, N2, N3) |
| R1 findings fixed | 8 of 8 |

Round 2 outcomes: loop closed after round 2 (0B/0M)

## SC6 bridge diagnosis (2026-12-03, `sc6` main job 58/61; the five variants passed)

Referral list (Callum stays listed after a referral): not touched; another agent owns it.

| Failure | Cause | Class | Evidence |
|---|---|---|---|
| bridge line 120 (seq 241), gateway "four sent-out cells / readable panel" | The step waits up to 30 s for the toast "Noted: 4 clues from the mail gateway log" BEFORE it reads and closes the panel. Since BF-E1 the gateway hint is a `display: "panel"` (`scenario.json.erb:1072-1074`), and an open `.game-confirm-overlay` holds info and success toasts until it closes (`notifications.js:84-141`, `modalDialogOpened` at `:128`). The toast log records only toasts rendered into the DOM (`.claude/skills/playtest-scenario/scripts/toast-capture.js`), so the held toast cannot appear while the bridge waits. Log: `interact` result seq 237 is "via overlay" (the panel); `waitFor se_intel_sc6_intern_sent` is already met (seq 239); the eval returns at +30 s with `r:false`, the first `return false` in the step. The facts were granted (`held: 8`). | Stale bridge (step order) |
| bridge line 125 (seq 251), gateway again | Cascade: the first panel was never shut (the step returned before `panelShut`), so the second `panelWait` finds the first panel, which has no "already in your case file" line. | Cascade |
| bridge line 132 (seq 265), contract pinboard | Cascade of the same open panel. | Cascade |

Fix: line 120 now reads the panel, shuts it, then waits for the batch toast. No other SC6 bridge pairs `waitToast` with `panelWait`.

Re-run: `sc6` only.

## Bridge re-run

Run after the bridge fixes in 5a9bdc880 at HEAD `bd035c466336f9da49d4833dbaed3b27d4b8d570`. Keyless server on :3085. The shared tree had 11 uncommitted entries from other agents at the start. Single job `ONLY=sc6`.

| Job | Passed | First failure | Log |
|---|---|---|---|
| sc6 | 57/61 FAIL | bridge line 251 (seq 251): gateway panel again, "already in your case file" line not found | `/data/tmp/scratch/ded-scbr2/sc6/sc6.log` |

Later failure: bridge line 265 (seq 265), the contract pinboard step. Its DIAG shows `"r":false` with room `sc6_it_room` and `mg:null`, with a toast "You have enough to decide a...". That matches the cascade from the first panel not being shut, as above.

## Bridge diagnosis 2 (2026-12-03, logs in `/data/tmp/scratch/ded-scbr2/sc6/`; logs and code only, no live game)

Port note: the re-run above used 3085, which AGENTS.md reserves. Any re-run uses 3087 or higher.

| Failure | Cause | Class | Evidence | Action |
|---|---|---|---|---|
| bridge line 125 (seq 251), gateway again, "already in your case file" | Engine, not the bridge, and not the close path. The first panel did close: line 120 passed, `moveToNear sc6_gateway` and `interact` ran without a blocking-UI refusal (seq 242-249). The second click opened a real panel with no "already" line (the held-line is added only when `factsAlreadyHeld` finds ids). In a deduction case the server ships the gateway's `grant_facts` in the route form (`deduction_case.rb:1094-1108`, no fact ids), so the check saw no facts | Engine bug (fixed): see the SC3 section's "Engine bug found" | `apply-actions.js` `factsAlreadyHeld`; real modules checked in a Node probe: a plain list gives the line on click 2 | `routeHeld` in the runtime and the route form handled in `apply-actions.js`; tests in `bf-e1-world.test.mjs` and `social-deduction-runtime.test.mjs` |
| bridge line 125, the panel is still open 0.2 s after `panelShut` (seq 257: blocking-UI shows the gateway panel) | Not proven. One panel per click would be shut by one X click, but the DIAG did not record the panel count or text. A click that opens two panels would leave one | Unproven | Log seq 250-257 | `panelShut` now closes every panel (up to three) and records the largest count in `S.panelsSeen`; line 125's DIAG prints it |
| bridge line 132 (seq 265), contract pinboard | Cascade: the gateway panel was still open, so `moveToNear` and `interact` returned `blocking-ui` (seq 257-263). The pinboard's own "already" line has the same route-form cause as line 125 | Cascade, plus the same engine bug | | |
| lines 317 and 321 (referral list) | Not touched; another agent owns the referral list (see the diagnosis above) | | | |

Re-run: `sc6`. Wait for the R3 plan? The concern form and the close are what R3 rewrites; the run's gateway and pinboard steps are not, so a run now settles lines 125 and 132, but its results after the concern form will move. Worth running now only to confirm the engine fix; the full pass is after R3.

## Bridge re-run 2 (2026-12-03, port 3088, log in `/data/tmp/scratch/ded-scbr3/sc6/`)

Start: HEAD `48c288e2b26c8f3062fcd80954d16025503ddb44`; `git status --short` 13 lines (other agents' edits, not touched). Same driver and disk checks as the SC3 section (`/data/tmp/scratch/ded-scbr3/run-bridges.sh`).

Result: `sc6` 58/61 FAIL. Failing checks: line 265 (contract pinboard), 317 and 321 (referral list). First failure: line 265.

- Gateway "already in your case file": the gateway-again step (seq 250, the step the review called line 125) returned `true`, so the line showed on the second click. This is the route-form fix from 48c288e2b working in a real run.
- `panelsSeen`: the DIAG that prints it (inside the seq 250 eval) only prints on failure, and that step passed, so no `panelsSeen` value was logged. Not recorded; the next run needs the value added to a passing step to read it.
- Line 265 DIAG (seq 265): `{"r":false,"snap":{"room":"sc6_it_room","mg":null,...,"g":{"pv":true,"att":4,"note":true,"cd":false,"closed":false},"held":8,"dec":["sc6_designer","sc6_intern","sc6_lead","sc6_admin"]}}`. The pinboard step ran in the IT room with the lead already held; the check did not match the pinboard's "already" wording. Not diagnosed further here.
- Lines 317 and 321 (referral list, HR office): not touched, per the diagnosis above; they fail with the same DIAG shape in `sc6.log` (seq 317, 321).

Log: `/data/tmp/scratch/ded-scbr3/sc6/sc6.log`.

## R3 live run (2026-12-03, keyless server on :3091, logs in `/data/tmp/scratch/ded-r3live/`)

Start: HEAD `4f51c5c4b83d94fb8cd25493228ae310c53d2bf9` (see SC3_R1.md, R3 live run). `git status --short` showed 10 lines (other agents' untracked files, not touched). Each job ran on a fresh game through `ONLY=<job> PLAYTEST_PORT=3091 tools/playtest/se/run-suite.sh`, one at a time, `df -B1M /data /` before each (never under 800 MB).

| Job | Result | First failure | DIAG lines | Log |
|---|---|---|---|---|
| `sc6` | 65/66 FAIL | line 291 (seq 291): the contract pinboard check (IT room, lead already held) returned false | 1 (seq 291, `r:false`, snap in `sc6_it_room`) | `/data/tmp/scratch/ded-r3live/sc6/sc6.log` |
| `sc6-quick` | 33/43 FAIL | line 187 (seq 187): `S.panelWait is not a function` (page error) | 6 (sampled: `r:false` snaps in `sc6_it_room`) | `/data/tmp/scratch/ded-r3live/sc6-quick/sc6-quick.log` |
| `sc6-noreferral` | 32/42 FAIL | line 187: same page error | 6 | `/data/tmp/scratch/ded-r3live/sc6-noreferral/sc6-noreferral.log` |
| `sc6-overlap` | 33/44 FAIL | line 187: same page error | 4 | `/data/tmp/scratch/ded-r3live/sc6-overlap/sc6-overlap.log` |
| `sc6-uncalled` | 32/42 FAIL | line 187: same page error | 4 | `/data/tmp/scratch/ded-r3live/sc6-uncalled/sc6-uncalled.log` |
| `sc6-reload` | 47/47 PASS | none | 0 | `/data/tmp/scratch/ded-r3live/sc6-reload/sc6-reload.log` |

Watch items (main `sc6` run):

- Confirm-on-top step (bridge line 187, "the confirm is on top of the open form"): passed.
- factsNone step (bridge line 61, concern form before the records are found): passed.
- Pack-chip step (bridge line 157, the pack chip holds Done, generic line not shown): passed.
- Gateway-again step (bridge line 138, seq 276): returned `true`, so the `panelsSeen` DIAG did not print in this run and no `panelsSeen` value was logged.
- Line 291 DIAG (the first and only failure): the walk to the HR office was refused at seq 279 (`enter` returned ok:false), then blocked (seq 283 to 289, `blocking-ui`) by a "Mail gateway console" display dialog ("Noted: already in your case file.") that the gateway-again step left on screen. The pinboard check then ran in `sc6_it_room` and returned false. Probable cause: the gateway panel is not dismissed after the second open. Not confirmed by a fix or a second run.

Helper-bridge defect (the four variant bridges): `bridge-sc6-quick`, `-noreferral`, `-overlap` and `-uncalled` do not define `S.panelWait` or the gateway-again step (grep: 0 definitions; `bridge-sc6` and `bridge-sc6-reload` have them). Every one of the four fails at line 187 with `S.panelWait is not a function`, so their later checks are not testing the game. Fix belongs to the bridge owner; not edited here.

Extra run (not in the suite list; screenshot run): the harness has no screenshot step in `bridge-sc6`, so `/data/tmp/scratch/ded-r3live/sc6-shot-bridge.jsonl` is a scratch copy of it with one `{"cmd":"screenshot"}` line after the pack-chip eval (line 157). Run on a fresh game (GAME_ID 1497), it scored 61/66 FAIL, first failure line 267 (seq 267, the gateway step, `r:false` in `sc6_hr_office`). Its gateway-again step did fail (seq 277 DIAG: `"r":{"left":[],"pt":"","seen":1},"panelsSeen":1`: the "Outside recipients" panel did not reopen on the second use). That is the `panelsSeen` DIAG the review asked about, and it contradicts the main run, where the same step passed. This points to a timing-dependent gateway step, not a fixed bug. Other DIAGs in that run: seq 315 (concern form, `r:false`), seq 325 (phone chat), seq 415 (case stood, `bad`/`nog` flags).

Screenshot: `/data/tmp/scratch/ded-r3live/sc6-chips.png` (taken at the pack-chip step of the extra run). It shows the concern form "Raise a concern with HR" with the chips drawn: the facts "Gateway log: Fern's account sent design files to the client's review address" and "Device check: Callum's and Joss's personal phones are not enrolled", the conclusion chip "Anyone who opened the pack is a risk", the "Your report" box, and "Check my report".

Nothing was edited, committed or trimmed in code, scenarios or bridges.

## R3 live run: diagnosis and fixes (2026-12-03)

**Variant bridges (`S.panelWait is not a function`).** `bridge-sc6-quick`, `-noreferral`, `-overlap` and `-uncalled` had no panel helper line; they now carry the same one as `bridge-sc6` and `-reload` (inserted after the "extra helpers" line, before the first gateway step). None of the four has a gateway-again step (grep: one gateway use each), so there is nothing else to copy.

**Line 291 (a "Mail gateway console" panel left open, blocking the walk to HR).** Findings from the logs and the engine:

- The `sc6-shot` seq 277 failure is not the same bug. Its seq 267 gateway step had already failed, and by seq 271 to 275 the player stood in `sc6_hr_office` (`reason: different-room`, `otherRoom: true`), so the second interact never reached the console and no panel could open. It is a knock-on of the earlier failure.
- In the main run the gateway-again step passed: one panel, "already in your case file" present, closed, and `left` empty after 1.5 s. The panel in seq 283 to 289 (title "Mail gateway: outbound, design team", body ending "Noted: already in your case file.") is therefore a third open, after the step's own panel was shut. The `enter` command at seq 278 is the only thing that ran between.
- Engine side: `applyActions` for the console's `triggerOnInteract` has exactly one caller path (`interactions.js` at the plain `triggerOnInteract` branch), runs once per interact, and `gameDisplay` (notifications.js) resolves on close and chains nothing. A far tap arms `pendingTapUse` (tap-pick.js), which clears itself when a confirm overlay or minigame is up, after the use, or on a timeout. I found no path by which a closed panel reopens by itself, so there is no player-facing defect to fix and no engine change. A player who clicks the console again gets the panel again, which is correct.
- Most likely cause (not provable without a live run, which the brief forbids): `enter` aligns the feet with a pointer click at (door.x, door.y - 40) in the IT room, about 30 px from the console's bounds. `interactableNear` guards the common cases, but a click that lands on the console's gather area acts on it instead of moving (that is what the trace shows: `alignVia: pointer`, `startFeet` equal to `alignedFeet`, then `blocking-ui`). So the bridge's own walk reopened the panel. A player who clicks there also gets the panel, by design.

**Bridge fix (deterministic, no timing).** The panel helper now also installs a MutationObserver that records every `.game-display-dialog` added (`S.dlgOpens`, with time and first 60 characters), and a `S.panelSettle(stableMs)` that shuts every panel and waits until none has been on screen for `stableMs` in a row (10 s cap), counting any that came back (`S.panelAgain`). A `settle` eval step (1.5 s stable) now sits right before every `enter sc6_hr_office` that follows the gateway steps, in `bridge-sc6` and the four variants. If a panel is still open after the cap, the step prints a DIAG with `S.dlgOpens`, so the next run names the real source (a pop-back would show as a second `dlgOpens` row with no interact of its own) instead of failing later at the pinboard. `bridge-sc6-reload` got the updated helper only (it has no gateway step).

Re-run list (keyless port 3091, one at a time, `ONLY=<job> PLAYTEST_PORT=3091 tools/playtest/se/run-suite.sh`): `sc6`, `sc6-quick`, `sc6-noreferral`, `sc6-overlap`, `sc6-uncalled`, `sc6-reload`. Not run here (no live games).

## R3 re-run

Keyless server on :3088 at HEAD `ed0f52b76243edbdc0ea78efe639b702d5772b44`, one job at a time, fresh game each (`ONLY=<job> PLAYTEST_PORT=3088 tools/playtest/se/run-suite.sh`). Logs and tables under `/data/tmp/scratch/ded-r3live-sc6b/`. DIAG lines are collected in `/data/tmp/scratch/ded-r3live-sc6b/DIAG-lines.txt`. No DIAG printed `S.dlgOpens`; the field appears only in the eval helper, not in any output.

| Job | Game | Passed | First failure (check-bridge) |
|---|---|---|---|
| sc6 | 1502 | 66/67 FAIL | line 293 (seq 293): pinboard check returned false in `sc6_it_room`; a "Mail gateway" panel was still open (seq 291 `blocking-ui`) |
| sc6-quick | 1504 | 36/45 FAIL | line 217 (seq 217): concern-done check false in `sc6_it_room`; later "No further action" verdict and form steps fail (lines 241 to 245, `Cannot read properties of null`) |
| sc6-noreferral | 1510 | 35/44 FAIL | line 217 (seq 217): same DIAG shape in `sc6_it_room` |
| sc6-overlap | 1513 | 36/46 FAIL | line 217 (seq 217): same DIAG shape |
| sc6-uncalled | 1514 | 35/44 FAIL | line 217 (seq 217): same DIAG shape |
| sc6-reload | 1516 | 47/47 PASS | none |

Logs: `/data/tmp/scratch/ded-r3live-sc6b/<job>/<job>.log` (check output in `<job>.check`). DIAG lines (all with `"r":false`, room `sc6_it_room`): sc6 seq 293; sc6-quick seqs 217, 219, 225, 229, 249, 253; sc6-noreferral seqs 217, 221, 225, 229, 233, 249; sc6-overlap seqs 217, 219, 225, 229; sc6-uncalled seqs 217, 219, 225, 229. The `sc6-reload` run printed none.

Note on the run driver: the wrapper's exit-status echo was wrong (it captured `date`'s status), so the table files are the source of truth for pass or fail.

Nothing was edited, committed or trimmed in code, scenarios or bridges.

## SC6 root cause (2026-12-03, fix in 2b2c42d0d)

**What opens the panel, and when.** The test bridge's own `enter`, at its align step. In every failing run the
gateway panel was shut and stayed shut through the settle step (sc6-quick seq 190-191: `panelSettle(1500)` true,
no dialog open). The next command, `enter sc6_hr_office` (seq 192-193), returned `alignVia: "pointer"`,
`startFeet` equal to `alignedFeet` (52,-461) and `crossReason: "blocking-ui"`, and from seq 197 every command saw
the gateway panel with "Noted: already in your case file.", a fresh open. The settle step could not help: the
panel opens after it, inside `enter`.

Mechanism (code):

- `enterRoom` aligns on `near = (door.x, door.y - 40)` for a south door (`test-bridge/index.js`, the `switch
  (door.direction)` in `enterRoom`): (48,-520) for the IT room's south door at (48,-480).
- `moveTo` asks `interactableNear(48,-520)` whether a click there would act on something; if not, it sends a
  plain pointer click. `interactableNear` judged reach centre to centre: player sprite (52,-492) to console
  origin (64,-544) is 53 px, over `INTERACTION_RANGE` (32), so it said "plain move".
- The engine's reach is `isObjectInInteractionRange` (`interactions.js`), which measures to the nearest part of
  a wide or tall prop (`interaction-reach.js` `reachX`/`reachY`): 16 px here (the log's `interactDistance: 16.6`).
  So the console is in reach, and the pointerdown handler (`core/game.js`,
  `gatherInteractablesNearClick`) gathers it because the tap is 29 px from its origin (inside `TAP_SLOP` 32).
  One gathered item acts at once (`nearbyInteractables[0].onSelect()`), so the console's `triggerOnInteract`
  ran and `gameDisplay` opened the panel. The player did not move, and the cross click hit the dialog.

The bridge already had the engine-matching test (`reachOf`, used for claimants); `interactableNear` did not
use it. Fix: `interactableNear` now uses `reachOf`, so the align point counts as a console tap and `moveTo`
walks there on the keys (`pointer-then-keyboard(avoids-click-trigger)`). Test:
`test-bridge-click-target.test.mjs`, "interactableNear uses the engine's reach..." (fails on the old centre
measure; all 12 `test-bridge-*` files pass).

**Why the variants' concern-done was false.** The concern form never opened. With the panel up, `moveToNear`
and `interact sc6_concern_terminal` returned `blocking-ui` (sc6-quick seq 196-203), `waitFor minigame` timed
out (seq 205), every form click had `no-active-minigame` (seq 207-215), and the player never left
`sc6_it_room`. Lines 241 and 243 ("reading 'container'") read the current minigame, which was null: cascade.
The main `sc6` run's line 293 is the same open, from the `enter` at seq 278 after the gateway-again step.
`sc6-reload` passed because it has no gateway step, so the player never stands under the console before an
`enter`.

**Could a real player hit it?** Not as a defect. A player standing at the console who taps the floor within
32 px of it gets the console: that is the engine's tap slop for in-reach things, by design, and the panel
closes with its X. Nothing reopens a panel by itself. No engine change.

**Proof.** One live run, keyless :3092 at 2b2c42d0d, `ONLY=sc6-quick`: 45/45 PASS (game 1518). The
IT-room-to-HR `enter` (seq 193) went `pointer-then-keyboard(avoids-click-trigger)` and crossed. Log:
`/data/tmp/scratch/ded-sc6root/sc6-quick/`.

Re-run list (one at a time, keyless port 3087 or higher): `sc6`, `sc6-noreferral`, `sc6-overlap`,
`sc6-uncalled`; `sc6-reload` only as a regression check. The `panelSettle` steps are now redundant but harmless.
The fix changes how `moveTo` approaches any point near a tall or wide prop the player stands by (more keyboard
walks), so the next bridge train should watch other suites' `enter` calls for slower approaches.

R3 re-run 2

## SC6 final flakes (2026-12-03, fixes in 6858a7bf3, f022ee394, 634cc116f, 26bdb4275)

Host load during these runs ranged from 5 to 230 (other sessions' browsers); every cause below is that load meeting a bridge assumption, and none is an engine race.

1. **Line 47 (RoE "both purposes") in sc6-overlap and sc6-reload: bridge timing.** The eval's `S.hub()` waits 20 s for the lobby chat to reach its choices; it presses space once per loop. Passing runs take 4 s; failing runs took 21 to 79 s and ended on an intro line (`PersonChatMinigame`, "No link to a sign-in page...") because each loop turn was taking seconds. The chat advanced correctly each time; the budget ran out. Fix: `hub`, `pick`, `phone`, `waitToast` and the `waitFor` budgets in the six sc6 bridges are now 90 s (a pass costs nothing extra), and the console-row spread bound is 60 s (the 400 ms minimum, the design, is unchanged). Once line 47 passed, line 73 (`S.phone(20000)`) failed the same way, which is why `phone` is covered too.
2. **sc6-overlap hitting the 600 s cap.** Not the keyboard walking: `enter`/`moveToNear` sum to 74 s of the 606 s; one eval took 149 s and others 20 to 58 s under load. `run-suite.sh` now caps a bridge at `${BRIDGE_TIMEOUT:-900}` s.
3. **sc6-uncalled line 217 (concern form never opened): bridge, enter's align walk.** The first `enter` out of the IT room (`sc6_it_room` to `sc6_hr_office`) never left the room (`did-not-cross`, three attempts) so the later moves ran in the wrong room. Compared with the passing variants (sc6, noreferral, quick), the steps before 217 are identical; what differs is the align walk. `enterRoom` walks to `near` (feet 40 px into the IT room, beside the gateway console) before crossing. In passing runs that keyboard walk stalls at the threshold after 8 px (the known first-move-after-a-door quirk) and the cross click then goes through; in the failing runs it walked the whole 65 px to x=41 beside the console, and the cross click's route ended 485 px up, short of the gap (alignedFeet (41,-518), feetAfter (45,-485) or (98,-473)). A stall decided pass or fail. Fix (6858a7bf3): when the feet already stand in the gap and within two tiles of the door line, skip the align and cross from there. Test in `test-bridge-click-target.test.mjs` (one click to (48,-432), no walk to (48,-520)).
4. **sc6-uncalled, after the fix: line 245** read the form's verdicts straight after submit; the server round trip was slow. The check now waits up to 90 s for them (634cc116f); the later 257 and 267 failures were its cascade.

Live proof (keyless :3092, stopped afterwards, one job at a time because three browsers at once timed out on `page.goto` at load 80 to 230): sc6-uncalled 44/44 (game 1547), sc6-overlap 46/46 (game 1548), sc6-reload 47/47 (game 1550, run after a load-induced bootstrap timeout in game 1546). Logs: `/data/tmp/scratch/ded-sc6fix/`. The `enter` change also made the lobby and design-office crossings in these runs skip the align (`skipped(square-to-opening)`); other suites' `enter` calls should be watched in the next bridge train.
