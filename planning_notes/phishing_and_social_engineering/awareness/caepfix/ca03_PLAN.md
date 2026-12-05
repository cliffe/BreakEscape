# ca03 "Help-desk reset": episode plan

Status: plan only. Nothing in `scenarios/`, the ink or the engine has been changed. Practitioner read done (27 Nov); changes folded in are listed in section 12.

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

Today the player handles the same four facts three times: collect them on the research pages, fill them into a prep card, then say them on the call (`stages` at `S:194-202`). The sign-in prompt beat lets the player pick a time and a count, but every combination works (`M/authenticator/authenticator-minigame.js:354-387`). In the defend queue Ring back is a button, and what the ring-back found is one line of text (`reportReply`, `S:329`). On the call, Leila says a callback "is how I confirm it's really you" and then resets the password without one (`ink/leila_servicedesk.ink:96`, `:107`), which makes her look careless.

Changes in outline:

- Research and the prep card fold into the call.
- The prompt beat can be lost, and a report ends it.
- Ringing back becomes something the player does, in both the full episode and the twin.
- At Quayholt the ring-back is a courtesy an agent may offer. Nothing in the procedure requires it. That is the weakness the caller uses, and the defend half is where the player makes it a rule.
- Every "authorised exercise", "red team" and "vishing" phrase the player can see goes: `scenario_brief` (`S:5`), end goal (`S:6`), objective titles (`S:25-40`), `scopeNote` (`S:193`), `strings.brief` (`S:418`), the hints (`S:863-867`), observations (`S:1211`, `S:1215`), Darren's welcome (`ink/darren_price.ink:47`), `mission.json:3`; twin `scenario.json.erb:142`, `:294` and `mission.json:3`. Both `mission.json` descriptions also say "for IT service desk staff"; that becomes "for anyone who answers a phone at work". The framing is "see how a stranger gets a reset with a browser and a phone". The internal task id `place_vishing_call` stays so its mapping (`S:954`) still fires.

## 3. The attacker moment: "Open book"

**Mechanic: a live, voiced call where you look the answers up while the other person holds.** No other episode has a spoken conversation the player has to keep up with. ca11 also has a desk asking questions that the player answers from a source, but there it is text in a strip under a spreadsheet. What is ca03's own: a voice on the line, a hold, and sources that are partly out of date.

The phone rings out to the Quayholt service desk in the first minute. Leila Nassar answers and runs three checks, one fact each: which team are you in, who is your line manager, what is your staff number. The player does not know the answers. Each question offers "One second…" beside any answer already found. Picking it puts Leila on hold (a soft synthesised hold tone, no countdown) and opens the company's public pages with her question pinned across the top. The next fact the player clicks is the answer they will be offered when the call comes back. Close, the X or Esc on the pages returns to the call with nothing picked, and Leila waits. Nothing on this call is timed.

**The pages are a reading task.** Today they hold five facts and one candidate per question (`intelFacts`, `S:532-599`; pages from `S:600`). Three decoys are added, one per question, each wrong for a reason a careful reader can see:

- team: an out-of-date line on the social profile that puts Gordon in Underwriting;
- manager: an old news item naming the previous Head of Claims;
- staff number: a second speaker on the same conference programme, with their own staff reference on the next line.

The staff reference stays a line of text on the events page. No new art.

**Leila's patience.** A wrong answer gets "That's not what I have here." and costs 30 points against the three thresholds she already has (wary, refuses, reports; `S:487-529`), shown with the existing band icons. The rule the player can rely on is three wrong answers and the call is over. The icons follow the running value, so they step once per miss only when the misses come before the right answers: a first miss after two right answers leaves the icon where it was (+30 to 0), a second shows wary, and the third still ends the call. A playtest should watch whether that reads as fair. The numbers that make this true, worked from the judge (`public/break_escape/js/systems/pretext-judge.js:237-366`, `:377-448`): the opener is worth +10 (who, one claim, capped at 10 a line), each right answer +10, each miss -30 (all three facts graded `identity`; staff reference is `lesser`, -20, today and changes), the reset ask costs -10 and is sent once per call, and the weak ring-back reply is a technique line costing -20, offered once per call. Thresholds wary -20, refuses -40, reports -60, and no `floor` on the ask, so it falls back to the refuses threshold (today `floor: 0`, which two misses could never climb back to). Check, run against the judge over every order of up to three misses: one miss leaves her at -20 at worst (wary); two at -50 at worst (refuses); a third always ends the call, because at most two questions can be passed before the third miss, so the best she can hold is +30 - 90 = -60. Two misses then three right answers: -50 + 30 = -20, then the ask -10 = -30, above -40, so the reset is granted. That sum holds only if the ring-back reply between the third answer and the ask costs nothing, so the two working replies are lines with no claim and no technique (today's `cant_callback`, `S:783-790`, carries `deflect` at -10 and would put the grant on -40, inside the refusing band). The weak reply is the only ring-back line that costs anything. The ask's `verification` becomes team, manager and staff reference. A model test runs these sequences against the judge: three straight misses, misses interleaved with right answers, two misses then three rights, each followed by a working reply and the ask; and, with the weak reply taken once before the ask, no misses (granted at +10), one miss (granted at -20, wary) and two misses (refused at -50). The player can look again and correct it. On the third miss she says she will ring the desk line herself and ends the call. The call's own summary panel shows as it does today, then the kiosk offers two buttons: "Ring again" or "Carry on". Ringing again is a fresh call from the greeting with her patience reset, and answers already found are offered as choices. Nothing connects the two calls, and the flip says so, because that is how it goes for real callers too. Carrying on goes to the flip without the prompt beat. For a call that did not land the flip is one paragraph with no transcript: Leila stopped and rang the desk line, and her ring-back is what beat you.

The hints (`S:863-867`) step forward one rung after each failed call, which the engine already does. They are rewritten for that: after one failed call, a pointer to dates on the pages; after two, which page each answer is on.

**The ring-back offer.** With all three checks passed, Leila offers: "I can ring you back on your desk line if that's easier?" The player picks a reply. Two work, each built from something on the events and social pages (he is at the conference and about to go on stage; his desk phone is in an empty office this week), and Leila answers each differently. A third with nothing behind it ("I'd just rather not") is a weak technique and costs -20. It is offered once: after it Leila repeats the offer with only the two working replies, which cost nothing. The player then asks for the reset once, at -10. With no misses and the weak reply she grants it at +10; with one miss, at -20 (wary); with two misses it is refused at -50. On a refusal the ink speaks her third-miss line ("I'll ring your desk line") and ends the call, so it finalises as `walked_away`, counts as a failed call (`person-chat-pretext.js:452-457`), and the kiosk's "Ring again" panel follows. The ask is never sent a second time, so the `maxRefusals` latch (`pretext-judge.js:429-433`), which does not re-arm on the next call, is never reached. On a grant she resets the password and reads out a temporary one.

| Event | Cost |
|---|---|
| Opener | +10 |
| Right answer | +10 each |
| Miss | -30 each |
| Weak ring-back reply | -20, once per call |
| Working ring-back reply | 0 |
| Reset ask | -10, once per call |
| Result after the weak reply | no misses +10 granted; one miss -20 granted; two misses -50 refused |

**The second beat: when to send the prompts (about 1.5 minutes).** The existing `mfa` stage stays, as pick-then-watch with no clock on the player. Its intro gains three honest sentences. The new password works until Gordon notices his own no longer does; he is at a conference living on his phone, so that could be hours, or the morning. "Quayholt's sign-in app still asks only Approve or Deny. Many firms now make you type a number shown on the sign-in screen, which a flood of taps cannot get past. A caller asking you to read that number out is the same attack."

| | Two or three | A dozen | One after another (30) |
|---|---|---|---|
| Mid-morning, between sessions | Denied | Denied and reported | Denied and reported |
| Late evening, at the conference dinner | Denied | Tapped | Tapped, reported in the morning |
| Early hours, asleep in the hotel | Slept through | Tapped | Tapped, reported in the morning |

- Denied: he is awake and a prompt he did not ask for looks wrong. The scene says: "Denied. He taps No and gets on with his evening. Your password still works, and he hasn't told anyone." The player can send again.
- Slept through: two buzzes do not wake him and the prompts expire. The player can send again.
- Denied and reported: he rings the desk, the password is changed, and the temporary one is dead. The scene says "You're locked out" and stops. A button offers "Try a different day", labelled as a what-if; "Carry on" takes the loss to the flip.
- Tapped: tired and off the clock, he taps to make it stop.
- Tapped, reported in the morning: the flood gets the tap and is also something he remembers. He mentions it at nine, and the access lasts a few hours.

After two attempts without a tap the scene points at the hour and the count and says why. The existing defender note on number matching stays (`S:270`) and gains two lines: "If anyone, even 'IT', asks you to approve a prompt or read out its number, that is the attack." and "Prompts nobody approved are worth a look in the morning." The counts stay as coarse as they are here and every result is told from Gordon's side. A practitioner's read (27 Nov) found the table right in outline and coarse enough to be safe, on the condition that the scene says the app still asks Approve or Deny, which the intro now does.

**The flip.** For a call that landed, the flip is the call as Leila heard it, rebuilt from what the player said. If the player gave a wrong answer and then corrected it, the flip shows that: one line, "An earlier answer did not match her screen", above the answer that did. It doubles as a defender note, since an answer missed and the call went on.

**Why it is fun.** It is an open-book test where the book is the company's own website, some of it out of date, taken with a real voice waiting on the line. Finding the right staff number while Leila holds is the joke and the lesson together. The prompt beat has a best play (a dozen, off the clock) that has to be found, and a way to lose.

**What it shows about the attacker.** Goal: a reset, then a tap. Steps: look up, answer, turn down the ring-back, pick the tired hour. Why it works: every answer matched Leila's screen, the queue was full, and the one check that would have caught it was optional. Why the hour matters: an alert person denies and reports, and a report ends it.

About five minutes in total, against about nine today.

## 4. The prevention moment: ring back yourself

The seat swaps: the player is Leila with the existing queue of three calls and one overnight prompt (`e3_service_desk_queue`, `S:132-181`; calls at `S:275` onward). This stays the scored part and the score formula does not change.

New, inside the call card: when the player picks Ring back (already a verdict, `M/inbox-triage/triage-kinds.js:162`), the card asks which number. The two buttons show the numbers themselves, with the source in small print under each: the directory entry (desk extension and mobile on file), and the mobile the caller read out. The ring-back tone plays, then the answer. All three calls have this, so Ring back behaves the same on every card.

The impostor's call (`e3_call_gordon_impostor`, `S:277-330`). His last line changes so that he offers a number: "No sense ringing the desk, I'm not there. Ring this mobile if you must."

- Number on file: the desk line rings out, then the mobile connects and Gordon answers (one voiced line). He is at the conference, has not rung the desk and is signed in fine. The call is flagged.
- Number the caller gave: the caller answers (one voiced line, a different voice from Gordon's) and smoothly confirms everything. The card turns amber and says what just happened: you rang the number he handed you, and he vouched for himself. It adds: "The number a call comes from can be faked. The ring-back works because you choose the number." A button offers the directory number straight away, and that second ring plays as above.

The genuine call from Gordon (`e3_call_gordon_real`, `S:333` onward): the number on file reaches him (one voiced line: mildly put out, glad you checked). The check costs a minute.

The supplier call (`e3_call_remote_access`, `S:382` onward): the supplier's number on file reaches their switchboard, which has no such engineer on today; the mobile Marcus gave reaches Marcus. Both answers are voiced (owner answer, section 11 item 8), each one line, two further voices. The switchboard line states a fact only ("No engineer of that name is booked today") and passes no judgement on Marcus, so the lesson stays on the number and not the person.

Picking Comply on the impostor's call shows the consequence already written for it, then offers the ring-back as "what the check would have found".

Which number was rung first is recorded per call. The result card says it in words ("Rang back on the number the caller gave"). Darren says one extra line afterwards if the player rang the impostor's own number first; otherwise his lines stay as they are. The scored verdict is still Ring back. Whether a first ring to the caller's number should cost the point is an owner decision (section 11); the plan's default is that it does not, and the amber card and Darren's line carry it.

The overnight prompt keeps Approve / Deny / Deny and report. Before the player picks, a text message shows on the card from "Quayholt IT": "We're seeing errors on your account, approve the next prompt and they'll stop." It is on-screen text only, with no voice, art or engine cost beyond a line in the existing card. It puts the pressure a tired person would feel in front of the learner, turns the three-button pick into a read, and gives Deny and report a second reason. Deny and report is still the right verdict and the scoring is unchanged. The post-defend step-away with the locked-out colleagues stays as it is.

## 5. Stage order and timing

`brief` (1 min) → `write` (the open-book call, 3 to 4) → `mfa` (1.5) → `flip` (0.5) → `defend` (6, with the ring-backs) → optional step-away → `debrief` (1). About 13 to 14 minutes.

This order is already legal: research may be dropped and `mfa` may follow `write` (`scripts/validate_social/awareness.rb:260-276`). The flip stays because every accepted order contains it. No new stage id is added.

Twin: `brief`, `defend` (with the ring-backs), `debrief`.

## 6. Cast and rooms reused

- Room `training_room`, type `room_aw_quayholt` (`S:890-893`). No new room.
- Darren Price (host, voice Orus): briefs and closes.
- Leila Nassar (`leila_servicedesk`, phone NPC, voice Laomedeia, `S:1030-1042`): answers the player's call.
- Anjali Rao and Niamh Doherty (office-kit ambient): unchanged, including the set piece.
- Gordon McLeish: today text only; gains a hidden voice record for two ring-back lines.
- The caller who is not Gordon: unnamed, a hidden voice record for one line.
- The supplier's switchboard (unnamed) and Marcus: a hidden voice record each, one line each.
- Headshots (owner answer): no new art. Where a call card needs a face for a heard-only voice, it borrows an existing headshot of a different character the player has seen little of. Which one is picked at build; it is not a character the player sees often, and the caller and Gordon do not share a face.
- Ngozi Okonkwo stays off-stage.

## 7. Changes, with file pointers

Engine work comes in three parts. A and B stand on their own and do not wait for C. C starts with a one-day proof.

**A. Prompt results (small).** `M/authenticator/authenticator-minigame.js` and `authenticator-model.js`: decision mode reads an optional `choice.results` table (timing id × count id → `approve`, `approve_reported`, `deny`, `deny_report` or `none`). `_confirmChoice` (`:354-387`) appends the approve event only for the two approve kinds; the others end on a result card with the retry or locked-out buttons from section 3. The close lock moves from "approved" to "outcome shown" (`:449`), or a denied run has no exit. The result gains a `result` field. Without the table, behaviour is unchanged. The runner already forwards `choice` whole (`M/episode-runner/episode-model.js:715-721`).

**B. Ring-back in the call card (medium).**

- `M/inbox-triage/inbox-triage-minigame.js` and `triage-kinds.js`: an optional `callback` block on a call message, with two entries, each holding label, number, whether it is on file, an optional ring-out first, and one answer line with a speaker id or none. After a Ring back verdict the card shows the two buttons, plays the tone with `startRingback` (`M/phone-chat/phone-dial.js:35`; the file has no imports and already has ring-out timings at `:13-15`), then shows the answer.
- Voice on the client: the card builds a `PhoneCallVoice` (`M/phone-chat/phone-call-voice.js:158-212`) over a `TTSManager` and calls `speak(speakerId, text)`. A missing clip resolves silently, so a keyless server loses only the voice. That file imports `phone-chat-speaker.js`; both go in the harness copy lists.
- Voice records: Gordon, the caller, the supplier's switchboard and Marcus are four hidden person NPCs in the room's `npcs` list, in both scenarios, as m09's raid team and `hax_voice` are (`scenarios/m09_digital_archaeology/scenario.json.erb:1129-1146`): `npcType: "person"`, `behavior.initiallyHidden`, `koImmune`, a `voice` hash, a position and an existing sprite key, no `storyPath`. The server takes voices from room NPC records only (`app/models/break_escape/mission.rb:298-310`), so a record under `social.characters` would not do. A phone NPC with no story does not validate: `scripts/validate_scenario.rb:4493-4495` makes a missing `storyPath` an error on a room phone NPC, and `:4636-4637` does the same for a headless record. The schema itself (`scripts/scenario-schema.json:4606`) only requires `id`, `displayName` and `npcType`.
- Voice on the server: the ring-back lines are authored as speaker-prefixed lines in a knot of the scene host's ink (Darren's story, in each scenario), the way m09's briefing carries `hax_voice:` lines. `/tts` voices a line for a story-less NPC that has a voice when the line is a bark, shared chatter, or a line it speaks in another NPC's story (`app/services/break_escape/tts_line_resolver.rb:65-69`), and the extractor indexes every host-story line under its speaker, both for the batch and for the endpoint (`app/services/break_escape/tts_line_extractor.rb:541-553`, `:559-562`). So `tts_line_extractor.rb` needs no new source. The shape has been tried on a scratch copy of this scenario: two hidden records pass the validator with no error and no warning (each adds a "has no behavior" note, and a borrowed sprite key adds suggestions about a shared sheet and missing visemes), and three prefixed lines in a knot of Darren's ink that nothing diverts to are listed by the batch under the hidden record's id, by id prefix or by display name, served for that id and refused under the other record's id and under Darren's. The walker reads the compiled story's containers and does not need the knot to be reachable. Each `callback` answer line in the scenario JSON must equal the ink line word for word (the clip is keyed on the text). Two checks keep them equal. The validator has no ink walker, so its rule reads the `.ink` source: every `callback` line with a speaker must appear there as `<speaker id>: <text>`. A Ruby test over the extractor and the resolver checks that the batch lists each line once and that the endpoint serves it for its speaker and refuses it under the other speaker's id.
- Chatter: both scenarios have a shared chatter pool of three lines and `ttsPregenerateChatter` on (`S:101-113`), and the batch lists every shared line under every voiced room NPC that is not a phone (`tts_line_extractor.rb:131-140`). Four hidden records would add 12 clips a scenario, 24 in all, that nothing can ever play. `each_chatter_line` gains a skip for records with `behavior.initiallyHidden`, with a Ruby test. m09's hidden speakers are unaffected today because m09 has no shared pool.
- Records: the number rung first on each call travels in the per-verdict progress the runner already saves (`inbox-triage-minigame.js:1009-1013`). One new boolean global, set when the impostor's own number is rung first, is what Darren's ink reads. Fixed size; nothing grows with play. Scoring files are not touched.

**C. Open-book call (medium; proof first).** The call keeps the machinery it has. The outcome global `pretext_<callId>_outcome` is written by `finalisePretext` (`M/person-chat/person-chat-pretext.js:421-449`) and is `got_it` only when the ink's `pretext_ask` grants an ask from the scenario's line tables (`:408-412`). The flip is rebuilt from the session's log of line ids and its blanks (`episode-model.js:937-968`). So the line tables, the judge and the two externals stay, and a looked-up answer travels as a blank.

Pieces that already exist and are reused:

- The manager pauses any scene whose `params.suspended` is true, without running its `onComplete`, and reopens it through the child's `returnTo` after a normal exit (`M/framework/minigame-manager.js:69-76`, `:540-563`, `:612-636`).
- Phone teardown does not finalise the pretext session (`M/phone-chat/phone-chat-minigame.js:2204-2240`), so the session stays open.
- A reopen with `pretextCallId` resumes an open session, merges new `blanks` over the saved ones and leaves Leila's patience where it was (`person-chat-pretext.js:697-725`). The phone re-asserts the blanks on the restored story (`phone-chat-minigame.js:696-712`). Reopening without `startKnot` resumes in place, as the notes hand-back does (`:2247-2277`).
- Each new call resets Leila to her starting patience (`person-chat-pretext.js:719-725`), and each failed call adds one to `pretext_<callId>_reports` (`:452-457`).

The work:

1. `phone-chat-minigame.js`:
   - on an ink tag `# lookup:<blank>`, let the hold line finish, start the hold tone, set `params.suspended`, and start `osint-browser` with `answer: { blank, question }` and a `returnTo` naming the phone, whose params set `startKnot` to `undefined`: the manager merges `returnTo.params` over the call's saved params (`M/framework/minigame-manager.js:629-630`), so leaving the key out would bring the first launch's `startKnot` back and run the greeting again;
   - on a reopen that carried a blank whose value differs from the saved session's, force the choices to be re-evaluated. Today that is forced only for a fresh call (`:705`), so without this the answer just found would not be offered;
   - the re-run must not act on the `# lookup` tag a second time. The re-run starts at the top of the knot that owns the saved choices and drops what it shares with a baseline run (`M/phone-chat/phone-chat-conversation.js:730-800`), so the knot that holds the post-look-up choices keeps its hold line and tag free of the blank, and calls no external (`pretext_say`, `pretext_ask`) above its choices. The reopened phone has a new run id, so an external above the choices would run again and log twice;
   - when nothing was picked, the choices the call returns to include "One second…" again, so Close is never a dead end.
2. `M/osint-browser/osint-browser-minigame.js`: answer mode. The question is pinned at the top; the next fact clicked is turned into a blank value with the prep card's option rules (`M/pretext-prep/pretext-card.js`, `optionsForFact`), written into `returnTo.params.blanks`, and the pages close. Close, the X and Esc are already a normal exit in this scene (`M/osint-browser/osint-browser-minigame.js:20`; the default `closeMode` is `'close'`, `M/framework/social-overlay.js:129-137`), so they reopen the call with no blank written. The blank goes into `this.params.returnTo.params.blanks`; the manager merges that over the call's own saved params (`M/framework/minigame-manager.js:621-624`). Without the `answer` param, behaviour is unchanged.
3. `episode-model.js` `childLaunch` (call branch, `:738-740`) and the runner's `_launchCall` (`M/episode-runner/episode-runner-minigame.js:1391-1423`): when `attack.callMode` is `"openBook"`, start the call directly with the params `callLaunch` builds (`pretext-card.js:287-304`) and the `who` blank pre-filled, as the prep card's `begin()` does (`M/pretext-prep/pretext-prep-minigame.js:350-356`). No prep card. The start is a plain `startMinigame` call, as `begin()` makes, and not `launchChild`: a child launch gives the phone a `returnTo` that reopens the runner when the phone closes normally, and the watcher stops as soon as the runner is open, so a landed call would never complete `write`. For "Ring again" the launch reads the blanks held in `pretext_<callId>_state` from the call that just closed, so the answers already found are offered. Two additions:
   - when the saved session for the call is still open (a reload mid-call), leave `startKnot` out so the thread is restored in place and the greeting is not run again;
   - the launch passes an `onComplete` that reopens the call in place when the pages were closed by something other than the player (`{ aborted: true, viaChild: true }`, `minigame-manager.js:641-651`), and returns at once without reopening if the manager is displacing the scene for a forced conversation (`_displacing`, `:78-98`; the manager ends anything opened during that teardown). In that one case the forced conversation wins, the session stays open, and the next visit to the kiosk resumes the call in place. Every other way out of the pages leads back to the call. This reopen is a direct `startMinigame` from the callback with the launch's own params, `startKnot` left out and `suspended` false; nothing is merged on this path. The callback does nothing on any other result, so a call that ends normally is not reopened.
4. Runner, after a call that did not land. Today two places complete `write` on any outcome and skip `mfa`: the watcher (`episode-runner-minigame.js:93-96`, `:1636-1653`) and the runner itself when it opens at `write` with an outcome set (`_settleCall`, `:428`, `:1359-1371`). In open-book mode both act only on `got_it`; on any other outcome they leave `write` open, and the watcher reopens the kiosk on a panel with "Ring again" and "Carry on". The panel needs no new saved state: it is drawn when the stage is still at `write`, an outcome is recorded and is not `got_it`, and a saved session for the call exists and is closed (`pretext_<callId>_state.open === false`; a missing record is not a closed one, so a first visit shows no panel). If that session is still open, with the first call's outcome still in the globals, the kiosk relaunches the call and it resumes in place, with no panel. A session is left open by a reload or by a forced conversation. Closing the phone does not leave one open: that ends the call as walked away (`M/phone-chat/phone-chat-minigame.js:1976-1986`, `:1999-2002`), which counts as a failed call and leads to the panel. Carry on takes the existing path: `write` done, `mfa` skipped.
5. Watcher: a call counts as ended when the outcome differs from the one at launch, or a change event is heard, or `pretext_<callId>_reports` has risen since launch. Without the third test a second failed call with the same outcome as the first writes an unchanged value, emits nothing (`public/break_escape/js/systems/global-writer.js:18-19`), and the kiosk never reopens.
6. `flipCall` (`episode-model.js:937-968`): when a line id appears more than once in the log, keep the last occurrence and show the earlier ones as one fixed string from the episode's strings. Log rows hold ids and no values (`person-chat-pretext.js:287`), so without this a corrected answer is shown as the right answer twice.

Proof, one day with a hard stop, on a throwaway test scenario with two voiced questions, two look-ups and one reload, live in a browser. It must show:

- lines already heard are not spoken again when the call comes back;
- the dial animation does not replay;
- the answer just picked is offered as a choice with its text filled in;
- the look-up tag does not fire again on return or after a reload;
- Leila's patience band is the same after a look-up as before it;
- a second look-up in the same call works;
- Close, the X and Esc each return to the call with nothing picked, and a forced close of the pages also ends back in the call;
- the hold line finishes or is cut cleanly as the pages open;
- the conversation-closed event the phone emits on teardown (`phone-chat-minigame.js:2211`) fires no mapping and does not end the watcher;
- a call with a look-up in it hands back to the kiosk when it ends;
- a page reload during the look-up lands back in the call, restored in place, with one copy of each line in the session log.
- a call that lands after a look-up completes `write` and the flip follows (the call was started without a `returnTo` to the runner);
- a second failed call ends the call at the third miss exactly as the first did (the new-call reset re-arms the `reports` latch, `public/break_escape/js/systems/social-influence.js:446-453`), and the reset ask is sent once per call, so no report arrives without the value having crossed the threshold (a forced latch would not re-arm and the second call would not end);
- two misses, the weak reply, then "Ring again": the first call ends at the refused ask as `walked_away`, the kiosk panel shows, and the second call starts fresh and ends at the third miss as a first call does;
- "Ring again" leaves no dead end: after a reload mid-way through a second call the kiosk resumes the open call, not the panel.

Steps 4 to 6 do not depend on the proof and are tested on their own: node tests for the watcher (two failed calls with the same outcome both hand back), for the panel after a reload, and for `flipCall` with a repeated line.

**Fallback, if the proof is not clean in a day.** Keep a two-minute `osint` stage with the decoys, drop the prep card (step 3 only), and have Leila's questions offer every fact the player noted as answer choices. Each choice is its own line id with fixed text, so no blanks are needed and the flip still rebuilds from the log; its claims list is empty unless `flipCall` learns to read fixed claims from a line. No phone or research-page changes. Steps 4 to 6 are still built. This keeps the shorter length and the voiced call and loses the look-up under hold, which is the part that makes the episode its own. Section 4 is unaffected either way.

Schema, `scripts/validate_social/`, the Ruby test and the chatter skip from part B, node tests for each part, the harness copy lists, and one small test scenario with live proof for each of A, B and C.

Sibling plans ca08, ca11 and ca16 add a branch to the runner's stage launch chain in the same file as steps 3 to 5. The functions differ; agree a build order before starting.

Scenario (`S`):

- `stages` (`:194-202`) → `brief, write, mfa, flip, defend, debrief`; `attack.callMode`.
- `mfa.choice` (`:214-262`): new timing labels and times, `results`, outcome text per result kind in place of per-timing outcomes.
- `pretextNpcs` (`:487-529`, `:721-867`): kept. The line table is rewritten for the new call (today six lines; about nine after: the opener, three answers, two ring-back replies, the weak reply, the ask). Thresholds, grades and the ask's floor as in section 3, with the model test described there. Confirm nothing reads `leila_alerted` (`:519-523`), which stays set after a stopped call.
- Research pages and `intelFacts` (`:532` onward): the three decoys.
- `defend.calls` (`:275` onward): `callback` blocks on all three calls; the impostor's last transcript line; the impostor review text gains the caller-ID line; the overnight prompt card gains the "Quayholt IT" text message.
- Four hidden person records (Gordon, the caller, the supplier's switchboard and Marcus), and their ring-back lines in Darren's ink; the new boolean global.
- Objectives (`:25-66`): "Place the vishing call" → "Get a reset you have no right to". New event mappings go last.
- Strings: the phrases in section 2, `flipIntro`, `flipDefenderLine` (`:421`), `flipMissed` (`:423`) reworded to "Leila stopped and rang the desk line", the new repeated-answer string, the hints, concept panel trimmed so it does not repeat the defender note. The debrief or concept panel gains one line: "A caller asking to move someone's sign-in app to a new phone is asking for a reset too. Ring back first."
- `mission.json` in both scenarios: the description, and `estimated_duration_minutes` (15 today) to match the new length. The CyBOK keyword "Vishing" (`:20`) stays; it is an index term, not framing.
- Planning fragments `awareness/e3/attack.json`, `defend.json`; parity test allow-list.

Ink:

- `ink/leila_servicedesk.ink` rewritten as a led sequence (greeting, three checks each with a hold knot, ring-back offer, reset), still calling `pretext_say` and `pretext_ask` with ids from the tables. The line at `:96` goes; her offer is a courtesy.
- `ink/darren_price.ink`: the welcome (`:47`) reworded; the line after the call (`:45`) reworded so it is true of a call Leila stopped as well as one that landed; one new line for a first ring to the caller's number. His closing at `:42` stays word for word.
- Twin `ink/darren_price.ink`: the same one new line.
- Every route run before a hash is sent.

Twin: `callback` blocks, the two hidden records, the ring-back lines in its Darren ink, the global and wording, through `gen_e3_e5_shells.py` and `e3/defend.json`, regenerated to scratch and copied in.

## 8. New spoken lines

Full episode:

- Leila, 12: three check questions 3, hold 1, wrong answer 2, ring-back offer 1, replies to the two working reasons 2, reply to the weak one 1, "I'll ring your desk line" 1, the reset line with the temporary password read out 1. The greeting and the three acknowledgements are reused word for word (`ink/leila_servicedesk.ink:50`, `:90`, `:92`, `:100`), so they keep their clips. There is no "back from hold" line: the tone stopping and the answer appearing do that job.
- Gordon on the number on file, 2: one line on the impostor's call, one on the genuine call.
- The caller on his own number, 1.
- The supplier's switchboard 1 and Marcus 1 (owner answer to item 8).
- Darren, 3: welcome, the line after the call, the line for a first ring to the caller's number.

That is 20. Twin: Gordon 2, the caller 1, the switchboard 1, Marcus 1 and Darren's one new line again, 6 clips, because audio is cached per scenario (`app/services/break_escape/tts_service.rb:198-217`; `tts_cache/ca03_helpdesk_reset` and `tts_cache/ca03_helpdesk_reset_defend` are separate folders).

Estimate for TTS: 26 clips at most. The band-1 and band-2 lines ("Let's slow down a moment", "I'm going to stop there. I'll need to verify you") and the reported outcome line ("I'll call you back on the number we hold on file") already have clips in `tts_cache/ca03_helpdesk_reset`; if the dialogue review keeps them for the wrong-answer and third-miss lines, Leila's new lines fall from 12 to as few as 9 and the total to 23. Gordon, the caller, the switchboard and Marcus need voices picked first, and Marcus must sound unlike the switchboard. A dialogue review of the new lines comes before any voicing.

## 9. Risks

- Part C touches the phone scene, which every mission uses. The changes are a tag handler and a forced re-evaluation, both off unless the tag or new blanks are present, proved on a test scenario first, with a fallback that needs neither.
- The watcher change (step 5) runs for every episode with a call. It only adds a way for a call to count as ended, and the counter it reads rises only when a call has been finalised.
- The look-up is call, pages, call. If it feels stop-start, the hold tone and the pinned question carry it; a playtest decides.
- The decoys must be fair. Each is wrong for a reason visible on the page (a date, a different name on the same line), and a wrong answer can be corrected.
- The prompt beat can now be lost. A loss is explained in Gordon's terms, and "Try a different day" is one click.
- A ring-back to the caller's number must not read as a trick. The numbers and their sources are on the buttons, and the directory number is offered straight after.
- Voice in the call card is new to that scene and needs the server to know the lines. If it slips, the ring-back ships with tone and text and the voices follow.
- A hidden person record with no story is an existing shape (m09). It costs a position and a sprite key borrowed from the cast, and the ring-back text lives twice (scenario JSON and ink), kept equal by a validator rule. The chatter skip is one condition in the batch's chatter listing and changes nothing for a scenario without hidden voiced records.
- Four new voices for five lines between them.
- A retuned patience model touches the numbers the whole call turns on. The model test and a live call with two misses are the guard.
- Reopening the call after the pages closes is new. A forced conversation is the one exit that does not return to the call, by design.
- New saved state is small and fixed: one result id for the prompt beat, the first number rung on at most three calls, one boolean.
- The prompt table is right only while the scene states that the app asks Approve or Deny; the intro sentence carries that. Number matching is the default on the commonest work platform, so the sentence must not be cut.
- The "Quayholt IT" text message copies a real attack pattern in wording. It stays generic and is read by the learner as the attacker's move, not something to copy.

## 10. Rubric scores (plan-stage estimates, to be replaced by playtest evidence)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | The phone is ringing inside the first minute |
| F2 challenge | 2 | Three questions, each with a decoy, read with someone holding; a prompt puzzle with a best play. 3 needs a playtest with no stall over 90 seconds |
| F3 agency | 3 | Two working replies heard differently; five kinds of prompt result; which number to ring, with a different voice answering |
| F4 world | 3 | Leila, Gordon, and the caller who is not Gordon |
| F5 pace | 2 | 13 to 14 minutes |
| F6 replay | 2 | Unproven |
| O1 method shown | 3 | Player looks up, answers, turns down the ring-back, times the prompts |
| O2 reasoning | 3 | The answers were public and the one real check was optional |
| O3 transfer | 3 | "Ring back on the number I hold" |
| O4 tone | 3 | Leila follows her procedure; the procedure is what changes |
| A1 correct | 3 | Prompt table read by a practitioner; the scene states the Approve or Deny prompt type |
| A2 safe | 2 | Pattern level; coarse counts; no script a caller could lift |
| P1 practice | 3 | Player rings, picks the number unprompted, hears who answers on each, three times |

Total 35 of 39 (estimate). Twin: 31 of 39 (estimate, unchanged), with P1 rising from 1 to 3 through the ring-back and F4 helped by the two new voices.

## 11. Needs the owner's yes

Eleven items, with the owner's answers recorded where given. Each says what is asked, what the plan does if the answer is yes or nothing is said, and what happens otherwise. Items 1 to 3 are engine work and can be approved separately. Items 5 to 9 are choices with a default.

1. **Engine part A: the sign-in prompt beat can be lost.**
   - Asked: a yes to changing the sign-in prompt scene so that the hour and the number of prompts decide the result, including a run that ends "You're locked out".
   - The plan assumes: yes. Small change, off unless an episode supplies a results table, so no other episode changes.
   - Otherwise: the beat stays as it is today, where every combination works. The episode is still shorter, but its second beat has no way to lose and no best play.

2. **Engine part B: the player rings back themselves, and hears who answers.**
   - Asked: a yes to a ring-back step inside the call card, in the full episode and the twin: pick a number, hear the tone, hear or read the answer. It needs four hidden voice-only characters per scenario (Gordon, the caller, the supplier's switchboard and Marcus) and one small server change so their unused chatter clips are not generated.
   - The plan assumes: yes. Medium change, off unless a call carries a `callback` block.
   - Otherwise: Ring back stays a button and the result stays one line of text. The twin loses the only thing this plan adds to it.

3. **Engine part C: looking the answers up while Leila holds.**
   - Asked: a yes to the look-up from inside the phone call, with the changes that go with it (answer mode on the research pages, the call starting without a prep card, "Ring again" at the kiosk). It touches the phone scene, which every mission uses, so it starts with a one-day proof on a test scenario.
   - The plan assumes: yes to the proof, and to the full build if the proof is clean.
   - Otherwise, or if the proof is not clean in a day: the fallback in section 7. A two-minute research stage stays, the prep card goes, and Leila's questions offer the facts the player noted. Same length and the same voiced call, without the look-up under hold.

4. **One new episode field, no new stage.**
   - Asked: a yes to one new field, `attack.callMode`, that switches a call to open-book.
   - The plan assumes: yes. No new stage id is added and nothing in the episode is timed.
   - Otherwise: none that keeps part C. The field is how the runner knows to skip the prep card.

5. **Scoring: does ringing the caller's own number first cost the point?**
   - Asked: a choice. On the impostor's call the player can ring the number on file or the mobile the caller read out. Both count as "Ring back", which is the right verdict.
   - The plan assumes: no cost. The card turns amber and says what happened, the result card records it, and Darren says one line about it.
   - Otherwise: it costs the point. That is stricter and arguably truer to the lesson, and it means a change to the score rules, which this plan leaves alone.

6. **Quayholt's procedure: the ring-back becomes optional on the attack side.**
   - Asked: a yes to rewriting what Leila says. Today she says a callback "is how I confirm it's really you" and then resets the password without one. In the plan the ring-back is a courtesy she offers, and the caller talks her out of it.
   - The plan assumes: yes. The weak procedure is the lesson, and the defend half is where the player makes the ring-back a rule.
   - Otherwise: the ring-back stays mandatory at Quayholt, and the attack then needs another reason why Leila skips it. Without one she looks careless, which is the fault this item fixes.

7. **New voices.**
   - Asked: a voice each for Gordon McLeish (two lines) and the unnamed caller (one line); item 8 adds the switchboard and Marcus. The caller must sound unlike Gordon, because the player is meant to hear that a different man answered.
   - The plan assumes: both are voiced, and the voices are picked before any clips are made.
   - Otherwise: the ring-backs are tone and text. The episode still works; hearing the wrong voice answer is its strongest defend moment and would be lost.

8. **Voice the supplier ring-back as well.**
   - Owner answer (27 Nov): yes, voice them.
   - The plan does: the third call's ring-back (the supplier's switchboard, and Marcus on his own mobile) is voiced, one line each, two more voices and 4 more clips across the two scenarios. The switchboard line is a plain fact.
   - Otherwise (if the owner reverses it): both answers return to text on the card after the tone.

9. **Headshots.**
   - Owner answer (27 Nov): no new art. Use a headshot of a different character not seen much.
   - The plan does: no new portrait is made. Where a call card shows a face for a heard-only voice, it borrows an existing headshot of a rarely seen character, picked at build.
   - Otherwise: a headshot of Gordon on the call card, which is one new portrait.

10. **New voice clips: 26 at most.**
    - Asked: a yes to the voicing. Full episode 20 (Leila 12, Gordon 2, the caller 1, the switchboard 1, Marcus 1, Darren 3). Twin 6 (Gordon 2, the caller 1, the switchboard 1, Marcus 1, Darren 1), because audio is cached per scenario.
    - The plan assumes: 26 is the ceiling, and it falls to 23 if three lines Leila already has clips for are reused. A dialogue review of the new lines comes first. Voicing needs no further question beyond this one (owner rule from 22 Nov), and item 8 is already answered yes.
    - Otherwise: without item 8 the ceiling is 22. Without the server change in item 2 the batch would also make 24 chatter clips for the four hidden characters that the game can never play.

11. **A practitioner's read of the prompt table.**
    - Owner answer (27 Nov): read before build.
    - Done: an Opus agent acting as a practitioner read the table with web searches. It is right in outline and coarse enough to be safe, with the changes folded into section 3.
    - Nothing further is asked. Accuracy is scored 3 of 3.

Answers recorded for the other items (27 Nov): 1 to 7 take the defaults above (ca03-1 is "No, keep the beat as today": the attack half already shows two NPCs making the wrong choices, so nothing moves to an NPC-first form; the defend half keeps the learner ringing the caller's own number themselves). Course-wide, "authorised exercise" wording may stay in a scenario where designed but stays out of trailers; this episode removes it from the player's view anyway (section 2).

## 12. Changes since FINAL (27 Nov)

1. Section 3 `mfa` intro: temporary-password window reworded to "hours, or the morning". Reason: "tomorrow morning" taught a safe overnight gap. Source: `ca03_PRACTITIONER_READ.md` (Major 2).
2. Section 3 `mfa` intro: added the Approve or Deny and number-matching sentences. Reason: number matching is the default on the commonest platform, so the table is accurate only if the scene says so. Source: `ca03_PRACTITIONER_READ.md` (Major 1).
3. Section 3 "Denied" result reworded to say the password still works. Reason: makes the lesson explicit. Source: `ca03_PRACTITIONER_READ.md` (minor 2).
4. Section 3 defender note gains the "even IT asks" line and the "worth a look in the morning" line. Reason: covers asked-to-approve and logged-prompt points. Source: `ca03_PRACTITIONER_READ.md` (Major 1, minor 4).
5. Section 3 table caveat replaced by the read's finding. Reason: the read is done. Source: `ca03_PRACTITIONER_READ.md` (Q1, Q2).
6. Section 4 impostor card gains the caller-ID-can-be-faked line. Reason: the numbers on the cards invite the idea that caller ID is proof. Source: `ca03_PRACTITIONER_READ.md` (minor 3).
7. Section 7 strings: debrief or concept line on a request to move the sign-in app to a new phone. Reason: current help-desk attacks ask for an MFA reset or new device too. Source: `ca03_PRACTITIONER_READ.md` (minor 1).
8. Section 4 overnight prompt card gains a "Quayholt IT" text message ("approve the next prompt and they'll stop"), text only. Reason: the better mechanic: it shows the attacker's pressure to the learner, makes the pick a read, and costs no voice or art. Source: `ca03_PRACTITIONER_READ.md` (mechanic proposal); adopted: text only, inside the agreed costs, so no owner item.
9. Supplier ring-back now voiced (switchboard and Marcus, one line each; two hidden records added; clips 22 to 26, full 20, twin 6). Reason: owner answer ca03-8. The switchboard line states a fact only. Source: `tmp/handover/ac0/caepfix_answers_2026-11-27.md`, `ca03_PRACTITIONER_READ.md` (minor 5).
10. Headshots: no new art; borrow a rarely seen character's existing headshot where a face is needed. Reason: owner answer ca03-9. Source: `tmp/handover/ac0/caepfix_answers_2026-11-27.md`.
11. Section 10 A1 raised from 2 to 3 (total 35; twin unchanged). Reason: Majors 1 and 2 folded in. Source: `ca03_PRACTITIONER_READ.md` (proposed edit 5).
12. Section 11 records the owner answers (items 8, 9, 11, ca03-1, course-wide wording). Source: `tmp/handover/ac0/caepfix_answers_2026-11-27.md`.
13. Section 9 risks updated: the unread-table risk replaced by the prompt-type and text-message risks. Source: `ca03_PRACTITIONER_READ.md`.
14. Fold check ca03-1: the closing engine-rulings sentence now says ca03 has no `play` stage. Source: `FOLD_CONSISTENCY_CHECK.md` (ca03-1).
15. Fold check ca03-2: change 8 (the "Quayholt IT" text message) is adopted as text only, with no owner item. Source: `FOLD_CONSISTENCY_CHECK.md` (ca03-2).
16. Rubric total re-added in section 10: the 13 scores sum to 35 of 39, so the total stands (twin 31 of 39 unchanged). Source: CA0 ruling on the fold check.

Not applied: nothing from `NPC_WRONG_CHOICE_PASS.md`, which recommends "no" for ca03 (the attack half already shows two NPCs making the wrong choices and the defend call card is the best moment as it is). Engine rulings: ca03 adds no `play` stage (section 5), so the play-stage rulings do not apply to it; the call and the prompt beat stay untimed.
