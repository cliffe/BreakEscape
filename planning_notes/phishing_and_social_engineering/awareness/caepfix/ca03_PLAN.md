# ca03 "Help-desk reset": episode plan (R1)

Status: plan only. Nothing in `scenarios/`, the ink or the engine has been changed.

Scope: `scenarios/ca03_helpdesk_reset/` (full, hand-authored) and `scenarios/ca03_helpdesk_reset_defend/` (generated twin). Audience: general staff, no technical background. Target length: 12 to 13 minutes full (today 15 to 17), 8 minutes twin.

Paths are relative to the repo root; `M/` stands for `public/break_escape/js/minigames/`.

## 1. The lesson

On a phone call, knowing the right facts proves nothing, because the facts are on the internet. The check that works is to hang up and ring back on a number you already hold.

What the learner should be able to say afterwards:

1. A name, team, manager and staff number can all be read off a company website and a social profile in a couple of minutes.
2. Anyone who can reset, unlock, pay or change details for a caller rings back on the number on file, never one the caller gives.
3. A sign-in prompt you did not start means someone has your password. Deny it and report it.

The habit line and Monday card keep their current wording (`scenarios/ca03_helpdesk_reset/scenario.json.erb:129`, `:426`).

## 2. What the episode is today, and what goes

Today the player handles the same four facts three times: collect them on the research pages, fill them into a prep card, then say them on the call (`stages` at `scenario.json.erb:194-202`). The sign-in prompt beat lets the player pick a time and a count, but every combination works (`M/authenticator/authenticator-minigame.js:12-17`). In the defend queue Ring back is a button, and what the ring-back found is one line of text (`reportReply`, `:329`).

Changes in outline:

- Research and the prep card fold into the call.
- The prompt beat gets three kinds of result.
- Ringing back becomes something the player does, in both the full episode and the twin.
- Every "authorised exercise", "red team" and "vishing" phrase the player can see goes: `scenario_brief` (`:5`), end goal (`:6`), objective titles (`:25-40`), `scopeNote` (`:193`), `strings.brief` (`:418`), observations (`:1211`, `:1215`); twin `:142`, `:294`. The framing is "see how a stranger gets a reset with a browser and a phone". The internal task id `place_vishing_call` stays so mappings still fire.

## 3. The attacker moment: "Open book"

**Mechanic: a call where you look the answers up while on hold.** The phone rings out to the Quayholt service desk in the first minute. Leila Nassar answers (voiced) and runs her usual checks one at a time: which team and who is your manager, then your staff number. The player does not know the answers. Each time they pick "One second…", Leila says she will hold, and the company's public pages open with her question pinned across the top (the existing `quayholt_site` and `quayholt_social` pages, `scenario.json.erb:532-599`). The next fact the player clicks is the answer they give when the call comes back.

- Right answer: Leila moves on.
- Wrong answer: "That's not what I have here." One of three patience pips goes. On the third miss she ends the call politely. The player rings again and the call picks up at the question they missed, with one short line from Leila.

Then Leila offers to ring back on the desk line. The player picks a reason not to be rung back. Two of the reasons work, each built from something on the events page (he is at the conference and about to present; his desk phone is diverted while he travels), and Leila answers each differently. A third reason with nothing behind it costs a pip. She resets the password. This is the only episode in the course where the player places a phone call (ca12's approach is face to face).

**The second beat: when to send the prompts (1 minute).** The existing `mfa` stage stays as the course's only one, with one change: the picks lead to three kinds of result.

| | Two or three | A dozen | One after another (30) |
|---|---|---|---|
| Working hours | Denied | Denied and reported | Denied and reported |
| Late evening | Tapped | Tapped | Tapped, reported in the morning |
| Early hours | Tapped | Tapped | Tapped, reported in the morning |

- Denied: Gordon is at his desk and alert, and a prompt he did not ask for looks wrong. With a dozen or more he rings the desk as well.
- Tapped: tired and off the clock, he taps to make it stop.
- Tapped, reported in the morning: a flood in the night does get the tap, and it is also something he remembers. He mentions it at nine, and the access lasts a few hours.

A denied attempt can be tried again straight away. After two denied attempts the scene points at the late hours and says why, so nobody is stuck. The existing defender note about number matching and reporting stays (`:270`).

**Why it is fun.** It is an open-book test where the book is the company's own website, taken with someone waiting on the line. The pips give it a pulse without a timer. Finding a staff number on a conference badge photo while Leila holds is the joke and the lesson together. The prompt beat is a two-pick puzzle with a reason behind each of its three results.

**What it shows about the attacker.** Goal: a reset, then a tap. Steps: look up, answer, dodge the ring-back, pick the tired hour. Why it works on Leila: every answer matched her screen and the queue was full. Why the hour matters: an alert person denies and reports.

About four minutes in total, against about nine today.

## 4. The prevention moment: ring back yourself

The seat swaps: the player is Leila with the existing queue of three calls and one overnight prompt (`e3_service_desk_queue`, `scenario.json.erb:132-181`, calls at `:275` onward). This stays the scored part and the score formula does not change.

New, inside the call card: when the player picks Ring back (already a verdict, `M/inbox-triage/triage-kinds.js:162`) on a call that has a callback block, the card asks which number, with two plainly labelled buttons: "Staff directory: desk and mobile on file" and "The mobile the caller just gave". The ring-back tone plays, then the answer.

On the impostor's call (`e3_call_gordon_impostor`, `:277-330`):

- Number on file: Gordon answers (voiced). He is at the conference, has not rung the desk and is signed in fine. The call is flagged.
- Number the caller gave: the caller answers (voiced, a different voice from Gordon's) and smoothly confirms everything. The card then says what just happened: you rang the number he handed you, and he vouched for himself.

On the genuine call from Gordon (`e3_call_gordon_real`, `:333` onward): the number on file reaches him (one voiced line: mildly put out, glad you checked), so the check is seen to cost a minute and nothing more.

Picking Comply on the impostor's call shows the consequence already written for it, then offers the ring-back as "what the check would have found".

Which number was rung is recorded. The result card says it in words ("Rang back on the number the caller gave"), and Darren's closing line has two versions. The scored verdict is still Ring back, so course measures stay comparable.

The overnight prompt keeps Approve / Deny / Deny and report. The post-defend step-away with the locked-out colleagues stays as it is.

## 5. Stage order and timing

`brief` (1 min) → `write` (the open-book call, 3) → `mfa` (1) → `flip` (0.5, the call as Leila heard it) → `defend` (5, with the ring-back) → optional step-away → `debrief` (1). About 12 to 13 minutes.

This order is already legal: research may be dropped and `mfa` may follow `write` (`scripts/validate_social/awareness.rb:262-275`). The flip stays because every accepted order contains it.

Twin: `brief`, `defend` (with the ring-back), `debrief`.

## 6. Cast and rooms reused

- Room `training_room`, type `room_aw_quayholt` (`scenario.json.erb:890-893`). No new room.
- Darren Price (host, voice Orus): briefs and closes.
- Leila Nassar (`leila_servicedesk`, phone NPC, voice Laomedeia): answers the player's call.
- Anjali Rao and Niamh Doherty (office-kit ambient): unchanged, including the set piece.
- Gordon McLeish: today text only; gains a voice for three short ring-back lines.
- The caller who is not Gordon: unnamed, a second voice for two lines.
- Ngozi Okonkwo stays off-stage.

## 7. Changes, with file pointers

Engine work comes in three parts, cheapest first. Parts A and B stand on their own; the episode is better with only those two than it is today.

**A. Prompt results (small).** `M/authenticator/authenticator-minigame.js` and `authenticator-model.js`: decision mode reads an optional `choice.results` table (timing id × count id → `approve`, `deny`, `deny_report` or `approve_reported`), with retry after a denial and a pointer after two. Without the table, behaviour is unchanged. `M/episode-runner/episode-model.js` already forwards `choice` whole (`:716-726`).

**B. Ring-back in the call card (medium).** `M/inbox-triage/inbox-triage-minigame.js` and `triage-kinds.js`: an optional `callback` block on a call message (two entries, each with label, which is on file, and answer lines). After a Ring back verdict the card shows the two buttons, plays the tone with `startRingback` (`M/phone-chat/phone-dial.js:35`; the file has no imports), then shows the answer lines and plays their audio. The pick is added to the per-verdict progress the runner already saves (`inbox-triage-minigame.js:1009`) and to the result card. Scoring files are not touched. To check at build: whether the phone's voice player (`M/phone-chat/phone-call-voice.js:158`) can be driven from the card; if not, a small clip player for pre-generated lines.

**C. Open-book call (large; prove it first).** Today the phone cannot hand over to another scene and come back: it is a plain `MinigameScene` (`M/phone-chat/phone-chat-minigame.js:38`) with no child launch, the prep card starts it with a plain `startMinigame` (`M/pretext-prep/pretext-prep-minigame.js:350-356`), and the runner returns by watching the call's outcome global (`M/episode-runner/episode-runner-minigame.js:1610-1655`). The phone does already save and restore a story mid-conversation (`phone-chat-minigame.js:2247-2277`; `M/phone-chat/phone-ringer-dom.js:452-455`). The work:

1. `phone-chat-minigame.js`: on an ink tag `# lookup:<slot>`, save the story, mark the call suspended (`params.suspended`, which the manager reads at `M/framework/minigame-manager.js:69-76` so the call is paused, not failed), and start the research pages with a `returnTo` pointing at the call. On reopen: no `startKnot`, set the ink variable for the slot from the returned fact id, continue. Spoken lines already heard are not replayed.
2. `M/osint-browser/osint-browser-minigame.js`: an `answer` param (slot, question text). The question is pinned at the top; the next fact clicked closes the pages and returns its id. Without the param, behaviour is unchanged.
3. `episode-model.js` `childLaunch` (`:741-742`) and the runner's call launch (`episode-runner-minigame.js:1405`): when `attack.callMode` is `"openBook"`, open the call directly with no prep card. The watcher stays as it is. To check at build: what writes `pretext_<callId>_outcome` (`episode-model.js:832`) once the prep card and its judging are out of the path; the call's ink must end by setting it.
4. Pips and the restart point are ink variables; no engine work.

Proof first: a throwaway test scenario with one voiced question, one look-up and one resume, shown live in a browser, before any ca03 content is written. If the proof fails or drags, the fallback is: keep a short `osint` stage (two minutes), drop the prep card, and have Leila's questions offer every fact the player collected as answer choices. The four facts are then handled twice, not three times, and no phone or research-page changes are needed.

Schema, `scripts/validate_social/`, node tests for each part, the harness copy lists, and one small test scenario with live proof for each of A, B and C.

Scenario (`scenarios/ca03_helpdesk_reset/scenario.json.erb`):

- `stages` (`:194-202`) → `brief, write, mfa, flip, defend, debrief`; `attack.callMode`.
- `mfa.choice` (`:214-262`): add `results`; rewrite the timing outcomes and count notes to match the table in section 3.
- `pretextNpcs` line tables and influence thresholds (`:487-529`, `:721-867`) replaced by the three-pip call; Leila's globals reduced to match (`:68-100`).
- `defend.calls` (`:275` onward): `callback` blocks on the impostor's call and the genuine call.
- Objectives (`:25-66`): "Place the vishing call" → "Get a reset you have no right to". New event mappings go last.
- Strings: the phrases in section 2, `flipIntro`, `flipDefenderLine` (`:421`), concept panel trimmed so it does not repeat the defender note.
- Planning fragments `awareness/e3/attack.json`, `defend.json`; parity test allow-list.

Ink:

- `ink/leila_servicedesk.ink` rewritten for the open-book call (`:49-113` today).
- `ink/darren_price.ink`: brief hub reworded (`:22-51`), two closing variants.

Twin: `callback` blocks and wording, through `gen_e3_e5_shells.py` and `e3/defend.json`, regenerated to scratch and copied in.

## 8. New spoken lines

- Leila, the call: greeting 1, two checks 2, hold 1, wrong answer 2, pick-up after a restart 1, ring-back offer 1, replies to the two reasons 2, reset 1, call ended 1. About 12, reusing existing wording where it can stay word for word.
- Gordon on the number on file: 2 (impostor's call), 1 (genuine call).
- The caller on his own number: 2.
- Darren: brief hub 4 reworded, 2 closing variants.

Full episode: about 23 clips. Twin: the 5 ring-back lines again if audio is cached per scenario (to confirm against `tts_cache/ca03_helpdesk_reset*`). Estimate for TTS: 28 clips. Gordon and the caller need voices picked first.

## 9. Risks

- Part C changes the phone scene, which every mission uses. It is opt-in by tag and proved on a test scenario first, with a fallback that needs none of it.
- The look-up is call, pages, call. If it feels stop-start, Leila's hold line and the pinned question carry it; a playtest decides.
- The prompt beat now has denied picks. A denial is explained in Gordon's terms and can be retried at once.
- A ring-back to the wrong number must not read as a trick. The two buttons are labelled plainly and the genuine call shows the right number working.
- Two new voices for seven lines between them.
- The scored queue is unchanged in its formula. The result card and Darren's line carry the difference between the two numbers.

## 10. Rubric scores (plan-stage estimates, to be replaced by playtest evidence)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | The phone is ringing inside the first minute |
| F2 challenge | 3 | Find the answer while someone holds; a two-pick puzzle with three results; no dead end |
| F3 agency | 3 | Two working excuses, nine prompt outcomes, two numbers to ring |
| F4 world | 3 | Leila, Gordon, and the caller who is not Gordon |
| F5 pace | 2 | 12 to 13 minutes if the look-ups stay brisk |
| F6 replay | 2 | Unproven |
| O1 method shown | 3 | Player looks up, answers, dodges, times the prompts |
| O2 reasoning | 3 | Why the answers passed; why the hour matters |
| O3 transfer | 3 | "Ring back on the number I hold" |
| O4 tone | 3 | Leila is doing her job well; the checks were the weak part |
| A1 correct | 2 | Prompt table needs a practitioner read |
| A2 safe | 2 | Pattern level; no script a caller could lift |
| P1 practice | 3 | Player rings and hears who answers, on both numbers, and the record says which |

Total 35 of 39 (estimate). Twin: gains the ring-back, so P1 rises from 1 to 3; other scores as today.

## 11. Needs the owner's yes

1. Engine part A: results table in the sign-in prompt scene.
2. Engine part B: ring-back inside the triage call card (full episode and twin).
3. Engine part C: suspend and resume in the phone scene, answer mode in the research pages, direct call launch from the runner. Includes the proof-first step and the fallback in section 7.
4. No new stage ids. One new episode field, `attack.callMode`.
5. Voices: Gordon McLeish, and the unnamed caller (must sound unlike Gordon).
6. Headshots: none required by this plan. Optional: Gordon on the call card.
7. About 28 new clips (Leila 12, Gordon 3, caller 2, Darren 6, twin repeats 5).
8. Hold tone or music during the look-up, if no suitable asset exists.
