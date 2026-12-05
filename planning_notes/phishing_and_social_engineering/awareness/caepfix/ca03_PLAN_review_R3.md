# ca03 "Help-desk reset": plan review R3

Reviewed: `ca03_PLAN.md` (R2 text), read cold, on branch `video/ca-trailers-15-01`. Code opened at the lines cited below. Sibling plans ca08, ca11, ca16 and ca17 checked for overlap through a digest, with ca11's "Ring Payroll" passage read directly. Nothing was run: every finding is from reading.

`M/` is `public/break_escape/js/minigames/`, `S` is `scenarios/ca03_helpdesk_reset/scenario.json.erb`.

Counts: 1 Blocker, 6 Major, 10 minor.

## Verdict

The design holds. The three engine parts are the right three, no new stage id is needed, and the episode stays untimed. What is wrong is in the detail of parts B and C: "Ring again" hangs on its second failed call, the answer the player has just looked up will not be on offer when the call comes back, and any exit from the pages other than a clean close leaves the call open with no way back to the kiosk. The proof list for part C misses those. The clip estimate is high by about six.

## Claims checked against the code

| Claim in the plan | Found |
|---|---|
| Outcome is written by `finalisePretext` and is `got_it` only on a granted ask (`M/person-chat/person-chat-pretext.js:421-449`, `:408-412`) | True. Two things the plan does not use: `got_it` is sticky across calls (`:427-435`), and every failed call adds one to `pretext_<callId>_reports` (`:452-457`) |
| The flip is rebuilt from line ids and blanks (`M/episode-runner/episode-model.js:937-968`) | True, with two limits: it returns nothing unless the call landed (`:938`), and a log row holds an id and a band, never the value said (`person-chat-pretext.js:287`). See M2 and m2 |
| A reopen resumes an open session and merges new blanks (`person-chat-pretext.js:697-711`) | True. A resume also skips the influence reset (`:719-725`), so Leila's patience carries across a look-up, which is wanted |
| The phone re-asserts blanks on the restored story (`M/phone-chat/phone-chat-minigame.js:696-712`) | True for the VARs. The choices are a different matter: the re-bake is forced only for a fresh call (`:705`). See M1 |
| Phone teardown does not finalise the session (`:2204-2240`) | True. It also ends the live influence run (`:2217`) and destroys the call voice (`:2212`) |
| The manager pauses a suspended scene and reopens it through `returnTo` (`M/framework/minigame-manager.js:69-76`, `:540-563`, `:616-636`) | True. Reopen happens only on a normal exit (`:612-614`); otherwise the parent's `onComplete` is run once as aborted (`:641-651`). See M3 |
| The watcher completes `write` on any outcome and skips `mfa` if unlanded (`M/episode-runner/episode-runner-minigame.js:93-96`, `:1636-1653`) | True. The end test is `outcome && (heard || outcome !== before)` (`:1636`), with `before` read at launch (`:1403`). See B1 |
| `/tts` voices only a line it can find for that NPC (`app/services/break_escape/tts_line_resolver.rb:45-69`) | True. A record with a `voice` hash and no story takes the third branch (`:65-69`): its barks, shared chatter, or a line the extractor indexes under its id |
| Stage order `brief, write, mfa, flip, defend, debrief` is legal (`scripts/validate_social/awareness.rb:261-276`) | True (`:260-276`) |
| Every prompt combination works; Close is locked until approved (`M/authenticator/authenticator-minigame.js:374`, `:449`) | True |
| Per-verdict progress is handed to the runner (`M/inbox-triage/inbox-triage-minigame.js:1009-1013`) | True |

Not re-opened this round, taken from the plan as written: `S:194-202`, `S:214-262`, `S:275` onward, `phone-dial.js:35`, `triage-kinds.js:162`, `tts_service.rb:198-217`, `pretext-card.js` `optionsForFact`.

## The lightest voice record

R2 left this "to check at build". The answer from the code:

- The voice the endpoint uses comes from `Mission.voice_configs_from`, which reads room `npcs` and room `objects` only (`app/models/break_escape/mission.rb:298-310`). A headless record under `social.characters` is found by `find_npc` (`tts_line_resolver.rb:88-96`) but can never be given a voice. That route is closed.
- The lightest record that works is a room `npcs` entry with `id`, `displayName`, `npcType: "phone"`, a `voice` hash, a `phoneId` that no phone in the scenario uses, and no `storyPath`. The phone lists contacts by exact `phoneId` match (`public/break_escape/js/systems/npc-manager.js:821-824`), so it never appears as a contact. The engine already uses this device for its own mail-only records (`HEADLESS_PHONE_ID`, `app/models/break_escape/game.rb:5656-5658`).
- The batch will not list its lines without new code: event barks are listed for person NPCs only (`app/services/break_escape/tts_line_extractor.rb:119-126`) and chatter skips phone NPCs (`:131-139`). So the extractor source the plan asks for is needed, and it has to feed two indexes, the batch `entries` and the endpoint's `spoken_lines` (`:475-486`). The plan names only "a source".
- Heavier fallback with a precedent: a hidden person NPC, as m09's `hax_voice` (`scenarios/m09_digital_archaeology/scenario.json.erb:1129-1146`). It needs a sprite and a position.

Not verified: that the scenario validator, the schema and the client's NPC registration accept a phone NPC with no story. No scenario does this today. Half an hour at the start of part B settles it.

## Blocker

**B1. "Ring again" never comes back from a second failed call with the same outcome.** The watcher treats a call as over when the outcome global differs from the value it held at launch, or when it hears a change event for it (`episode-runner-minigame.js:1636`). `finalisePretext` writes the outcome with a plain write (`person-chat-pretext.js:435`), and the writer emits the event only when the value changes (`public/break_escape/js/systems/global-writer.js:18-19`). First call reported, player rings again, second call reported: same value, no event, and the watcher waits until its four-hour give-up with the player shut out of the kiosk. Today this cannot happen because the first outcome closes the stage. Step 4 of part C makes it the normal path for a player who is struggling.

Fix: the watcher also reads `pretext_<callId>_reports` at launch and treats a rise as a call that has ended. The counter goes up on every failed call (`person-chat-pretext.js:452-457`), so no engine-wide change to how the outcome is written is needed.

## Major

**M1. The answer just looked up is not offered when the call returns.** A reopened call restores its saved choices. They are re-evaluated only when a global changed, or when the re-bake is forced, and it is forced only for a fresh call: `forcePretextRebake = !!(this._pretext && !this._pretext.resuming)` (`phone-chat-minigame.js:705`). A return from a look-up is a resumed session whose blanks have just changed, and blanks are story-local. The player would come back to the same "One second…" choice and nothing else. Fix: force the re-bake when the reopen carried new blanks. The same re-run must not act on the `# lookup` tag again; the code says leading text and tags already in the thread are not replayed (`:692-697`), and the proof has to show it.

**M2. The flip replays a wrong answer as the right one.** Log rows carry line ids, not values (`person-chat-pretext.js:287`), and `flipCall` fills every row from the final blanks (`episode-model.js:946-955`). A player who gives the old Head of Claims and then the right one sees the right name twice in "the call as Leila heard it", and the miss has vanished. Fix in `flipCall`: when a line id repeats, keep the last occurrence and show the earlier ones as one fixed line ("An earlier answer did not match her screen"), with a node test. That row is also a good defender note: an answer missed and the call went on.

**M3. Leaving the pages any way but a clean close strands the call.** Esc in a social overlay is an abort today (`M/framework/social-overlay.js:146-149`), and the manager reopens a parent only on a normal exit (`minigame-manager.js:612-614`). The plan makes Close and Esc normal exits in answer mode, which covers the player's own keys. Anything else that closes the pages (a forced conversation, a step-away bark that opens an overlay) runs the phone's `onComplete` as aborted (`:641-651`) and leaves the session open with no outcome, so the watcher never hands back. Fix: the call's launch passes an `onComplete` that, on `{ aborted: true, viaChild: true }`, reopens the call in place. The rule to build and prove is "every way out of the pages leads back to the call".

**M4. The first question asks for two facts and a look-up returns one.** Section 3 has Leila ask "which team and who is your manager", then "the next fact the player clicks is the answer". The three decoys are one each for team, manager and staff number. Three questions, one fact each, is what the design already implies. It costs one more spoken line.

**M5. The clip estimate is about six high, and the twin's is incomplete.**

- Darren: "brief hub 4 reworded" does not match the ink. The brief side of his hub is two lines (`ink/darren_price.ink:45`, `:47`). His closing (`:42`) already says "A callback on the number we already hold does", so it can stand as the on-file version and only the other version is new. That is 3 clips, where the plan has 6.
- The twin's Darren has no ring-back line at all; his lines are about the overnight prompt (`scenarios/ca03_helpdesk_reset_defend/ink/darren_price.ink:22-31`). If Darren is to say anything about which number was rung, the twin needs 1 clip the plan does not count.
- Gordon's two lines on the impostor's call and the caller's two lines can each be one line. The player says nothing in between, so nothing is lost. That saves 2 clips per scenario.
- Leila's reset line changes: today she "sent a temporary password through" (`ink/leila_servicedesk.ink:107`) and the plan has her read one out. That is the "spare" in the plan's count, and it should be named. With three questions (M4) she has one more line. "Back from hold" can go: the hold tone stopping and the answer appearing do that job.
- Result: Leila 12, Gordon 2, caller 1, Darren 3 in the full episode (18); Gordon 2, caller 1, Darren 1 in the twin (4). About 22, against 28.
- The twin's repeats cannot be avoided without changing the cache, which is keyed by scenario folder.

**M6. Part B's server work is under-specified.** See "The lightest voice record" above: the record shape is now known, the headless route is closed, and the extractor source must feed both indexes. Add a Ruby test that the endpoint's own chain serves a ring-back line and refuses one under the wrong speaker.

## Minor

- m1. "Line list trimmed" misdescribes the work. The table has six lines today (`S:721-867`); the new call needs about nine. It is a rewrite.
- m2. "The flip shows the call Leila stopped" overstates it. `flipCall` returns nothing for an unlanded call (`episode-model.js:938`), so the flip shows the `flipMissed` paragraph and no transcript (`M/episode-runner/flip-view.js:63`). Say so, or it will be built as a transcript.
- m3. `leila_alerted` is set on the third threshold with no `clearOnRearm` (`S:519-523`) and stays true across a second call. Nothing reads it today; confirm, and keep the new ink from reading it.
- m4. The end-of-call debrief panel (`person-chat-pretext.js:553` onward) appears after every call, failed ones included, before the kiosk's "Ring again". The plan's timings and its text for a stopped call should allow for it.
- m5. "One global, a map of at most three call ids" cannot be read by ink. Darren's line needs one boolean for the impostor's call. The per-call picks already travel in the progress hand-off, so the map can go.
- m6. Darren's line at `ink/darren_price.ink:45` says the call "has gone through" for any outcome, including a call Leila stopped.
- m7. Each failed call advances the hint ladder (`person-chat-pretext.js:444-457`). With "Ring again" the hints (`S:863-867`) become part of the design and should be rewritten for a second and third call, not only stripped of framing words.
- m8. Voicing the supplier ring-back needs two new voices (the switchboard and Marcus), not one.
- m9. The aside about ca11 is inaccurate. ca11's "Ring Payroll" asks questions one at a time and answers them from a pad (`ca11_PLAN.md:47-48`), which is the same loop of question, source, answer. What ca03 has that ca11 does not: a voice, a hold, and sources that are partly wrong. ca11 also uses the words "Ring back when you have", which is ca03's defender habit said by the other side; worth a note to whoever owns ca11.
- m10. Step 3 starts the call with `callLaunch`, which always sets `startKnot` (`M/pretext-prep/pretext-card.js:290-293`). After a reload mid-call that would re-run the greeting over an open session and double its log. The launch has to drop `startKnot` when the saved session for the call is open.

## Is the one-day proof list complete?

No. It has five items; it needs these as well:

1. The answer just picked is offered as a choice, with its text filled, when the call returns (M1).
2. The `# lookup` tag does not fire again on return or after a reload.
3. Leila's band is the same after a look-up as before it.
4. A second look-up in the same call works.
5. Close, the X and Esc all return to the call; a forced close of the pages also ends back in the call (M3). R2 lists Esc only.
6. The hold line finishes or is cut cleanly when the pages open.
7. A call with a look-up in it still hands back to the kiosk when it ends.
8. The reload case names its mechanism (m10): the kiosk reopens at `write`, the call is launched without `startKnot`, and the thread is restored in place.

These are observations on one scripted run plus one reload, so a day is still realistic. The stop rule should stay hard.

## Rubric (plan as reviewed; estimates from the text, no playtest)

| | Score | Evidence |
|---|---|---|
| F1 hook | 3 | Section 3: the phone rings out in the first minute |
| F2 challenge | 2 | Three decoys read with someone holding; a prompt table with a best play. As written, B1 and M1 would each produce a stall, so 3 is out of reach until they are fixed and played |
| F3 agency | 3 | Two working replies answered differently; five kinds of prompt result; which number to ring, with a different voice answering |
| F4 world | 3 | Leila, Gordon and the caller, all voiced |
| F5 pace | 2 | 13 to 14 minutes against an anchor of 15 to 20 |
| F6 replay | 2 | Unproven; "Try a different day" and "Ring again" both invite a second go |
| O1 method shown | 3 | The player looks up, answers, turns down the ring-back, picks the hour |
| O2 reasoning | 3 | Public answers, a full queue, and a check the procedure left optional |
| O3 transfer | 3 | "Ring back on the number I hold", and the cue is on the button |
| O4 tone | 3 | Leila follows her procedure; nobody is the fool |
| A1 correct | 2 | Prompt table unread by a practitioner; the flip would misreport a corrected answer (M2) |
| A2 safe | 2 | Pattern level. The prompt table rewards finding the hour and the count, which is as far as it should go; keep the counts coarse and the results in Gordon's terms |
| P1 practice | 3 | Three ring-backs, numbers shown and unlabelled as right or wrong, a voice on each, both paths heard |

Total 34 of 39, matching the plan's own estimate. No item at 0. A1 stays below the release bar until the practitioner read is done.

Twin, estimate: F1 2, F2 2, F3 2, F4 3, F5 2, F6 2, O1 2, O2 2, O3 3, O4 3, A1 2, A2 3, P1 3. Total 31.

Was the rubric useful this round: F2 and A1 were. F2's "no stall over 90 seconds" is what made the watcher hang and the stale choice count as design defects, not build details. A1 caught the flip. F5 keeps marking a tight 13-minute episode down for being under 15, which is not a fault here.

## Overlap with sibling plans

- No sibling touches the phone scene, the research pages, the call card, `/tts` or the extractor. Part C's runner change sits in `_launchCall` and `watchCall`; ca08, ca11 and ca16 change the runner's launch chain for a `play` stage (their plans cite `episode-runner-minigame.js:1222-1323`). Different functions, same file: agree an order before building.
- ca03 adds no stage id, so the `play` ordering and `landedGlobal` rulings do not apply.
- ca08 is the timed one (a 60-minute clock that moves per action). ca03's hold and prompt beat have no clock and should keep none.

## Cost against value

- Part A: small, and it gives the prompt beat a way to lose. Do it.
- Part B: medium. The record shape is now known. Do it.
- Part C: medium, with B1 and M1 to M3 added to the work. Still worth the one-day proof; the fallback is still acceptable.
- 22 clips and two new voices.
