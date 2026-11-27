# ca03 "Help-desk reset": episode plan (R2)

Status: plan only. Nothing in `scenarios/`, the ink or the engine has been changed.

Scope: `scenarios/ca03_helpdesk_reset/` (full, hand-authored) and `scenarios/ca03_helpdesk_reset_defend/` (generated twin). Audience: general staff, no technical background. Target length: 13 to 14 minutes full (today 15 to 17), 8 to 9 minutes twin.

Paths are relative to the repo root. `M/` stands for `public/break_escape/js/minigames/`, `S` for `scenarios/ca03_helpdesk_reset/scenario.json.erb`.

## 1. The lesson

On a phone call, knowing the right facts proves nothing, because the facts are on the internet. The check that works is to hang up and ring back on a number you already hold.

What the learner should be able to say afterwards:

1. A name, team, manager and staff number can all be read off a company website and a social profile in a couple of minutes.
2. Anyone who can reset, unlock, pay or change details for a caller rings back on the number on file, never one the caller gives.
3. A sign-in prompt you did not start means someone has your password. Deny it and report it, because the report is what gets the password changed.

The habit line and Monday card keep their current wording (`S:129`, `S:426`).

## 2. What the episode is today, and what goes

Today the player handles the same four facts three times: collect them on the research pages, fill them into a prep card, then say them on the call (`stages` at `S:194-202`). The sign-in prompt beat lets the player pick a time and a count, but every combination works (`M/authenticator/authenticator-minigame.js:12-17`, `:374`). In the defend queue Ring back is a button, and what the ring-back found is one line of text (`reportReply`, `S:329`). On the call, Leila says a callback "is how I confirm it's really you" and then resets the password without one (`ink/leila_servicedesk.ink:98`, `:105`), which makes her look careless.

Changes in outline:

- Research and the prep card fold into the call.
- The prompt beat can be lost, and a report ends it.
- Ringing back becomes something the player does, in both the full episode and the twin.
- At Quayholt the ring-back is a courtesy an agent may offer. Nothing in the procedure requires it. That is the weakness the caller uses, and the defend half is where the player makes it a rule.
- Every "authorised exercise", "red team" and "vishing" phrase the player can see goes: `scenario_brief` (`S:5`), end goal (`S:6`), objective titles (`S:25-40`), `scopeNote` (`S:193`), `strings.brief` (`S:418`), the hints (`S:863-867`), observations (`S:1211`, `S:1215`), Darren's welcome (`ink/darren_price.ink:47`), `mission.json:3`; twin `scenario.json.erb:142`, `:294` and `mission.json:3`. Both `mission.json` descriptions also say "for IT service desk staff"; that becomes "for anyone who answers a phone at work". The framing is "see how a stranger gets a reset with a browser and a phone". The internal task id `place_vishing_call` stays so its mapping (`S:954`) still fires.

## 3. The attacker moment: "Open book"

**Mechanic: a live, voiced call where you look the answers up while the other person holds.** No other episode has a spoken conversation the player has to keep up with. (ca11 has a "Ring Payroll" button that returns a line of text; this is a different thing and the two should not be described alike.)

The phone rings out to the Quayholt service desk in the first minute. Leila Nassar answers and runs her checks one at a time: which team and who is your manager, then your staff number. The player does not know the answers. Each question offers "One second…" beside any answers already found. Picking it puts Leila on hold (a soft synthesised hold tone, no countdown) and opens the company's public pages with her question pinned across the top. The next fact the player clicks is the answer they give when the call comes back. Close or Esc on the pages returns to the call with nothing picked, and Leila waits.

**The pages are a reading task.** Today they hold five facts and one candidate per question (`intelFacts`, `S:532-599`; pages from `S:600`). Three decoys are added, each wrong for a reason a careful reader can see:

- an old news item naming the previous Head of Claims;
- a second speaker on the same conference programme, with their own staff reference on the next line;
- an out-of-date line on the social profile that puts Gordon in Underwriting.

The staff reference stays a line of text on the events page. No new art.

**Leila's patience.** A wrong answer gets "That's not what I have here." and moves her one step along the three thresholds she already has (wary, refuses, reports; `S:487-529`), shown with the existing band icons. On the third she says she will ring the desk line herself and ends the call. The kiosk then offers two buttons: "Ring again" or "Carry on". Ringing again is a fresh call from the greeting, with answers already found offered as choices. Nothing connects the two calls, and the flip says so, because that is how it goes for real callers too. Carrying on goes to the flip without the prompt beat, and the flip shows the call Leila stopped: her ring-back is what beat you.

**The ring-back offer.** With both checks passed, Leila offers: "I can ring you back on your desk line if that's easier?" The player picks a reply. Two work, each built from something on the events and social pages (he is at the conference and about to go on stage; his desk phone is in an empty office this week), and Leila answers each differently. A third with nothing behind it ("I'd just rather not") moves her a step. She resets the password and reads out a temporary one.

**The second beat: when to send the prompts (about 1.5 minutes).** The existing `mfa` stage stays, as pick-then-watch with no clock on the player. Its intro gains one honest sentence: the temporary password works until Gordon next signs in on his laptop and finds his own refused, and he is at a conference living on his phone, so there is probably until tomorrow morning.

| | Two or three | A dozen | One after another (30) |
|---|---|---|---|
| Mid-morning, between sessions | Denied | Denied and reported | Denied and reported |
| Late evening, at the conference dinner | Denied | Tapped | Tapped, reported in the morning |
| Early hours, asleep in the hotel | Slept through | Tapped | Tapped, reported in the morning |

- Denied: he is awake and a prompt he did not ask for looks wrong. He taps No and thinks no more of it. The player can send again.
- Slept through: two buzzes do not wake him and the prompts expire. The player can send again.
- Denied and reported: he rings the desk, the password is changed, and the temporary one is dead. The scene says "You're locked out" and stops. A button offers "Try a different day", labelled as a what-if; "Carry on" takes the loss to the flip.
- Tapped: tired and off the clock, he taps to make it stop.
- Tapped, reported in the morning: the flood gets the tap and is also something he remembers. He mentions it at nine, and the access lasts a few hours.

After two attempts without a tap the scene points at the hour and the count and says why. The existing defender note on number matching stays (`S:270`). This table needs a practitioner's read before build.

**Why it is fun.** It is an open-book test where the book is the company's own website, some of it out of date, taken with a real voice waiting on the line. Finding the right staff number while Leila holds is the joke and the lesson together. The prompt beat has a best play (a dozen, off the clock) that has to be found, and a way to lose.

**What it shows about the attacker.** Goal: a reset, then a tap. Steps: look up, answer, turn down the ring-back, pick the tired hour. Why it works: every answer matched Leila's screen, the queue was full, and the one check that would have caught it was optional. Why the hour matters: an alert person denies and reports, and a report ends it.

About five minutes in total, against about nine today.

## 4. The prevention moment: ring back yourself

The seat swaps: the player is Leila with the existing queue of three calls and one overnight prompt (`e3_service_desk_queue`, `S:132-181`; calls at `S:275` onward). This stays the scored part and the score formula does not change.

New, inside the call card: when the player picks Ring back (already a verdict, `M/inbox-triage/triage-kinds.js:162`), the card asks which number. The two buttons show the numbers themselves, with the source in small print under each: the directory entry (desk extension and mobile on file), and the mobile the caller read out. The ring-back tone plays, then the answer. All three calls have this, so Ring back behaves the same on every card.

The impostor's call (`e3_call_gordon_impostor`, `S:277-330`). His last line changes so that he offers a number: "No sense ringing the desk, I'm not there. Ring this mobile if you must."

- Number on file: the desk line rings out, then the mobile connects and Gordon answers (voiced). He is at the conference, has not rung the desk and is signed in fine. The call is flagged.
- Number the caller gave: the caller answers (voiced, a different voice from Gordon's) and smoothly confirms everything. The card turns amber and says what just happened: you rang the number he handed you, and he vouched for himself. A button offers the directory number straight away, and that second ring plays as above.

The genuine call from Gordon (`e3_call_gordon_real`, `S:333` onward): the number on file reaches him (one voiced line: mildly put out, glad you checked). The check costs a minute.

The supplier call (`e3_call_remote_access`, `S:382` onward): the supplier's number on file reaches their switchboard, which has no such engineer on today; the mobile Marcus gave reaches Marcus. Both answers are text on the card after the tone, unless the owner wants them voiced (section 11).

Picking Comply on the impostor's call shows the consequence already written for it, then offers the ring-back as "what the check would have found".

Which number was rung first is recorded per call. The result card says it in words ("Rang back on the number the caller gave"), and Darren's closing line has two versions. The scored verdict is still Ring back. Whether a first ring to the caller's number should cost the point is an owner decision (section 11); the plan's default is that it does not, and the amber card and Darren's line carry it.

The overnight prompt keeps Approve / Deny / Deny and report. The post-defend step-away with the locked-out colleagues stays as it is.

## 5. Stage order and timing

`brief` (1 min) → `write` (the open-book call, 3 to 4) → `mfa` (1.5) → `flip` (0.5, the call as Leila heard it) → `defend` (6, with the ring-backs) → optional step-away → `debrief` (1). About 13 to 14 minutes.

This order is already legal: research may be dropped and `mfa` may follow `write` (`scripts/validate_social/awareness.rb:261-276`). The flip stays because every accepted order contains it.

Twin: `brief`, `defend` (with the ring-backs), `debrief`.

## 6. Cast and rooms reused

- Room `training_room`, type `room_aw_quayholt` (`S:890-893`). No new room.
- Darren Price (host, voice Orus): briefs and closes.
- Leila Nassar (`leila_servicedesk`, phone NPC, voice Laomedeia, `S:1030-1042`): answers the player's call.
- Anjali Rao and Niamh Doherty (office-kit ambient): unchanged, including the set piece.
- Gordon McLeish: today text only; gains a voice for three short ring-back lines.
- The caller who is not Gordon: unnamed, a second voice for two lines.
- Ngozi Okonkwo stays off-stage.

## 7. Changes, with file pointers

Engine work comes in three parts. A and B stand on their own and do not wait for C. C starts with a one-day proof.

**A. Prompt results (small).** `M/authenticator/authenticator-minigame.js` and `authenticator-model.js`: decision mode reads an optional `choice.results` table (timing id × count id → `approve`, `approve_reported`, `deny`, `deny_report` or `none`). `_confirmChoice` (`:354-387`) appends the approve event only for the two approve kinds; the others end on a result card with the retry or locked-out buttons from section 3. The close lock moves from "approved" to "outcome shown" (`:449`), or a denied run has no exit. The result gains a `result` field. Without the table, behaviour is unchanged. The runner already forwards `choice` whole (`M/episode-runner/episode-model.js:715-721`).

**B. Ring-back in the call card (medium).**

- `M/inbox-triage/inbox-triage-minigame.js` and `triage-kinds.js`: an optional `callback` block on a call message, with two entries, each holding label, number, whether it is on file, an optional ring-out first, and answer lines with a speaker id or none. After a Ring back verdict the card shows the two buttons, plays the tone with `startRingback` (`M/phone-chat/phone-dial.js:35`; the file has no imports and already has ring-out timings at `:13-15`), then shows the answer lines.
- Voice on the client: the card builds a `PhoneCallVoice` (`M/phone-chat/phone-call-voice.js:158-212`) over a `TTSManager` and calls `speak(speakerId, text)` per line. That file imports `phone-chat-speaker.js`; both go in the harness copy lists.
- Voice on the server: `/tts` only voices a line it can find for that NPC in the scenario (`app/services/break_escape/tts_line_resolver.rb:45-69`). `app/services/break_escape/tts_line_extractor.rb` gains a source for `callback` answer lines, with a Ruby test, so the batch generates them and the endpoint accepts them. Gordon and the caller need voice-bearing NPC records in both scenarios. To check at build: the lightest record that gives a voice without adding a contact to the player's phone.
- Records: the first number rung per call goes into the per-verdict progress the runner already saves (`inbox-triage-minigame.js:1009-1013`) and into one global, a map of at most three call ids to `file` or `given`. Fixed size; nothing grows with play. Scoring files are not touched.

**C. Open-book call (medium; proof first).** The call keeps the machinery it has. The outcome global `pretext_<callId>_outcome` is written by `finalisePretext` (`M/person-chat/person-chat-pretext.js:421-449`) and is `got_it` only when the ink's `pretext_ask` grants an ask from the scenario's line tables (`:408-412`). The flip is rebuilt from the session's log of line ids and its blanks (`episode-model.js:937-968`). So the line tables, the judge and the two externals stay, and a looked-up answer travels as a blank.

Pieces that already exist and are reused:

- The manager pauses any scene whose `params.suspended` is true, without running its `onComplete`, and reopens it through the child's `returnTo` (`M/framework/minigame-manager.js:69-76`, `:540-563`, `:616-636`).
- Phone teardown does not finalise the pretext session (`M/phone-chat/phone-chat-minigame.js:2204-2240`), so the session stays open.
- A reopen with `pretextCallId` resumes an open session and merges new `blanks` over the saved ones (`person-chat-pretext.js:697-711`); the phone re-asserts them on the restored story (`phone-chat-minigame.js:696-712`). Reopening without `startKnot` resumes in place, as the notes hand-back does (`:2247-2277`).

The work:

1. `phone-chat-minigame.js`: on an ink tag `# lookup:<blank>`, start the hold tone, set `params.suspended`, and start `osint-browser` with `answer: { blank, question }` and a `returnTo` naming the phone with the call's own params minus `startKnot`.
2. `M/osint-browser/osint-browser-minigame.js`: answer mode. The question is pinned at the top; the next fact clicked is turned into a blank value with the prep card's option rules (`M/pretext-prep/pretext-card.js`, `optionsForFact`), written into `returnTo.params.blanks`, and the pages close. Close and Esc are a normal exit with no blank written, because the manager only reopens a parent after a normal exit (`minigame-manager.js:612-620`). Without the `answer` param, behaviour is unchanged.
3. `episode-model.js` `childLaunch` (call branch, `:738-740`) and the runner's call launch (`M/episode-runner/episode-runner-minigame.js:1405`): when `attack.callMode` is `"openBook"`, start the call directly with the params `callLaunch` builds (`pretext-card.js:287-304`) and the `who` blank pre-filled, as the prep card's `begin()` does (`M/pretext-prep/pretext-prep-minigame.js:350-356`). No prep card.
4. Runner, after a call that did not land: today the watcher completes `write` on any outcome and skips `mfa` (`episode-runner-minigame.js:93-96`, `:1636-1653`). In open-book mode it returns to the `write` panel with "Ring again" and "Carry on". Carry on takes the existing path.

Proof, one day, on a throwaway test scenario with one voiced question, one look-up and one resume, live in a browser. It must show:

- lines already heard are not spoken again when the call comes back;
- the dial animation does not replay;
- the conversation-closed event the phone emits on teardown (`phone-chat-minigame.js:2211`) fires no mapping and does not end the watcher;
- Esc on the pages returns to the call;
- a page reload during the look-up lands back in the call.

**Fallback, if the proof is not clean in a day.** Keep a two-minute `osint` stage with the decoys, drop the prep card (step 3 only), and have Leila's questions offer every fact the player noted as answer choices. Each choice is its own line id with fixed text, so no blanks are needed and the flip still rebuilds from the log; its claims list is empty unless `flipCall` learns to read fixed claims from a line. No phone or research-page changes. This keeps the shorter length and the voiced call and loses the look-up under hold, which is the part that makes the episode its own. Section 4 is unaffected either way.

Schema, `scripts/validate_social/`, node tests for each part, the harness copy lists, and one small test scenario with live proof for each of A, B and C.

Scenario (`S`):

- `stages` (`:194-202`) → `brief, write, mfa, flip, defend, debrief`; `attack.callMode`.
- `mfa.choice` (`:214-262`): new timing labels and times, `results`, outcome text per result kind in place of per-timing outcomes.
- `pretextNpcs` (`:487-529`, `:721-867`): kept. Line list trimmed to the lines the new call uses, two ring-back replies and one weak reply added, thresholds retuned so three wrong answers reach the third.
- Research pages and `intelFacts` (`:532` onward): the three decoys.
- `defend.calls` (`:275` onward): `callback` blocks on all three calls; the impostor's last transcript line.
- NPC records for Gordon and the caller.
- Objectives (`:25-66`): "Place the vishing call" → "Get a reset you have no right to". New event mappings go last.
- Strings: the phrases in section 2, `flipIntro`, `flipDefenderLine` (`:421`), `flipMissed` (`:423`) reworded to "Leila stopped and rang the desk line", concept panel trimmed so it does not repeat the defender note.
- `mission.json` in both scenarios.
- Planning fragments `awareness/e3/attack.json`, `defend.json`; parity test allow-list.

Ink:

- `ink/leila_servicedesk.ink` rewritten as a led sequence (greeting, two checks with hold knots, ring-back offer, reset), still calling `pretext_say` and `pretext_ask` with ids from the tables. The line at `:98` goes; her offer is a courtesy.
- `ink/darren_price.ink`: brief hub reworded (`:22-51`), two closing variants.
- Every route run before a hash is sent.

Twin: `callback` blocks, the two NPC records and wording, through `gen_e3_e5_shells.py` and `e3/defend.json`, regenerated to scratch and copied in.

## 8. New spoken lines

- Leila, the call: two check questions 2, hold 1, back from hold 1, wrong answer 2, ring-back offer 1, replies to the two working reasons 2, reply to the weak one 1, "I'll ring your desk line" 1. That is 11, plus 1 spare for a line that will not survive word for word. The greeting, the two acknowledgements and the reset line are reused as they stand.
- Gordon on the number on file: 2 (impostor's call), 1 (genuine call).
- The caller on his own number: 2.
- Darren: brief hub 4 reworded, 2 closing variants.

Full episode: 23 clips. Twin: the 5 ring-back lines again, because audio is cached per scenario (`app/services/break_escape/tts_service.rb:198-217`; `tts_cache/ca03_helpdesk_reset` and `tts_cache/ca03_helpdesk_reset_defend` are separate folders). Estimate for TTS: 28 clips. Voicing the supplier ring-back would add 2 lines and a third voice, 4 clips across both scenarios. Gordon and the caller need voices picked first. A dialogue review of the new lines comes before any voicing.

## 9. Risks

- Part C touches the phone scene, which every mission uses. The change is one tag handler, off unless the tag is present, proved on a test scenario first, with a fallback that needs none of it.
- The look-up is call, pages, call. If it feels stop-start, the hold tone and the pinned question carry it; a playtest decides.
- The decoys must be fair. Each is wrong for a reason visible on the page (a date, a different name on the same line), and a wrong answer costs one step, never the call.
- The prompt beat can now be lost. A loss is explained in Gordon's terms, and "Try a different day" is one click.
- A ring-back to the caller's number must not read as a trick. The numbers and their sources are on the buttons, and the directory number is offered straight after.
- Voice in the call card is new to that scene and needs the server to know the lines. If it slips, the ring-back ships with tone and text and the voices follow.
- Two new voices for five lines between them.
- New saved state is small and fixed: one result id for the prompt beat, at most three entries for the ring-backs.
- The prompt table has not had a practitioner's read.

## 10. Rubric scores (plan-stage estimates, to be replaced by playtest evidence)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | The phone is ringing inside the first minute |
| F2 challenge | 2 | Read past three decoys with someone holding; a prompt puzzle with a best play. 3 needs a playtest |
| F3 agency | 3 | Two working replies heard differently; five kinds of prompt result; which number to ring, with a different voice answering |
| F4 world | 3 | Leila, Gordon, and the caller who is not Gordon |
| F5 pace | 2 | 13 to 14 minutes |
| F6 replay | 2 | Unproven |
| O1 method shown | 3 | Player looks up, answers, turns down the ring-back, times the prompts |
| O2 reasoning | 3 | The answers were public and the one real check was optional |
| O3 transfer | 3 | "Ring back on the number I hold" |
| O4 tone | 3 | Leila follows her procedure; the procedure is what changes |
| A1 correct | 2 | Prompt table awaits a practitioner read |
| A2 safe | 2 | Pattern level; no script a caller could lift |
| P1 practice | 3 | Player rings, picks the number unprompted, hears who answers on each, three times |

Total 34 of 39 (estimate). Twin: gains the ring-back, so P1 rises from 1 to 3; other scores as today.

## 11. Needs the owner's yes

1. Engine part A: results table in the sign-in prompt scene, including a run that ends locked out.
2. Engine part B: ring-back inside the call card (full episode and twin), with the server-side voice work.
3. Engine part C: look-up from inside the phone call, answer mode in the research pages, direct call launch and "Ring again" in the runner. One-day proof first; the fallback in section 7 if it is not clean.
4. No new stage ids. One new episode field, `attack.callMode`.
5. Scoring: should a first ring-back to the number the caller gave cost the point? Default in this plan: no, it shows amber and is recorded.
6. Quayholt's procedure is rewritten so the ring-back is optional on the attack side. Leila no longer says it is how she confirms a caller.
7. Voices: Gordon McLeish, and the unnamed caller (must sound unlike Gordon).
8. Optional: voice the supplier ring-back (a third voice, 4 more clips).
9. Headshots: none required. Optional: Gordon on the call card.
10. About 28 new clips (Leila 12, Gordon 3, caller 2, Darren 6, twin repeats 5).
11. A practitioner's read of the prompt table in section 3.
