# ca03 "Help-desk reset": episode plan

Status: plan only. Nothing in `scenarios/`, the ink or the engine has been changed.

Scope: `scenarios/ca03_helpdesk_reset/` (full, hand-authored) and `scenarios/ca03_helpdesk_reset_defend/` (generated twin). Audience: general staff, no technical background. Target length: 12 minutes full (today 15 to 17), 8 minutes twin.

## 1. The lesson

On a phone call, knowing the right facts proves nothing, because the facts are on the internet. The check that works is to hang up and ring back on a number you already hold.

What the learner should be able to say afterwards:

1. A name, team, manager and staff number can all be read off a company website and a social profile in a couple of minutes.
2. Anyone who can reset, unlock, pay or change details for a caller rings back on the number on file, never one the caller gives.
3. A sign-in prompt you did not start means someone has your password. Deny it and report it.

The habit line and Monday card keep their current wording (`scenario.json.erb:129`, `:426`).

## 2. What the episode is today, and what goes

Today the player handles the same four facts three times: collect them on the research pages, fill them into a pretext card, then say them on the call (`stages` at `scenario.json.erb:194-202`: brief, osint, write, mfa, flip, defend, debrief). The sign-in prompt beat lets the player pick a time and a count, but every combination works (`authenticator-minigame.js:12-17`). The defend queue tells the player that a ring-back happened in a line of text (`reportReply`, `scenario.json.erb:~328`).

Changes in outline:

- `osint` and the pretext card are folded into the call itself.
- The prompt beat can fail.
- Ringing back becomes something the player does.
- All "authorised exercise", "red team" and "vishing" wording goes, in both the full episode and the twin (`strings.brief`, `scopeNote`, objective titles at `:25-40`; twin `:142`, `:294`). The framing is "see how a stranger gets a reset with a browser and a phone".

## 3. The attacker moment: "Open book"

**Mechanic: a call where you look the answers up while on hold.** The phone rings out to the Quayholt service desk in the first minute. Leila Nassar answers (voiced) and runs her usual checks, one at a time: which team and who is your manager, then your staff number. The player does not know the answers. Each time, they pick "One second…", Leila says she will hold, hold music plays, and the company's public pages open (the existing `quayholt_site` and `quayholt_social` pages, `scenario.json.erb:532-599`). The next fact the player clicks is the answer they give when the call resumes.

- A right answer: Leila moves on.
- A wrong answer: "That's not what I have here." One of three patience pips goes. Three misses and she ends the call politely; the player can ring again at once.

Then Leila offers to ring back on the desk line. The player picks the reason not to be rung back, built from the events page (he is at the conference, about to present). She resets the password.

**The second beat: when to send the prompts (1 minute).** The existing `mfa` stage stays as the course's only one, with one change: the choice matters. Working hours, or a flood of thirty at any time, fails: Gordon denies and reports, or the rate limit trips, and the screen says why. Late evening or the early hours with a few or a dozen prompts gets the tired tap. The player may try again; after two failed tries the scene shows a working pair and explains it, so nobody is stuck.

**Why it is fun.** It is an open-book test where the book is the company's own website, taken with someone waiting on the line. The hold music and the pips give it a pulse without a timer. Finding a staff number on a conference badge photo while Leila waits is the joke and the lesson at once. The prompt beat is a two-pick puzzle with a reason behind each result.

**What it shows about the attacker.** Goal: a reset, then a tap. Steps: look up, answer, dodge the ring-back, pick the tired hour. Why it works on Leila: every answer matched her screen and the queue was full. Why the hour matters: an alert person reports a prompt they did not ask for.

About four minutes in total, against about nine today.

## 4. The prevention moment: ring back yourself

The seat swaps: the player is Leila with the existing queue of three calls and one overnight prompt (`e3_service_desk_queue`, `scenario.json.erb:132-181`, calls at `:275` onward). This stays the scored part, unchanged in scoring.

New: on the call from "Gordon McLeish, Claims (calling from a mobile)" (`e3_call_gordon_impostor`), choosing Ring back opens the phone's dial screen with two entries: the number in the staff directory, and the mobile the caller just gave. The player picks one and it rings (the dial timeline and ring-back tone already exist, `phone-chat/phone-dial.js`).

- Number on file: the real Gordon answers (voiced). He is at the conference, has not called and is signed in fine. Leila flags the call.
- Number the caller gave: the same smooth voice answers and confirms everything. The feedback line says what just happened: you rang the number he handed you.

Choosing Comply on that call shows the consequence already written for it, then offers the ring-back as "what the check would have found". The one genuine caller in the queue also gets a ring-back answer (one voiced line: mildly put out, glad you checked), so ringing back is seen to cost a minute and nothing more.

The overnight prompt keeps its Approve / Deny / Deny and report choice. Its report reply already shows the outcome.

The post-defend step-away with the locked-out colleagues stays as it is.

## 5. Stage order and timing

`brief` (0.5 min) → `write` (the open-book call, 3) → `mfa` (1) → `flip` (0.5, the call as Leila heard it) → `defend` (5, with the ring-back) → step-away (optional) → `debrief` (1). About 11 to 12 minutes.

Twin: `brief`, `defend` (with the ring-back), `debrief`.

## 6. Cast and rooms reused

- Room `training_room`, type `room_aw_quayholt` (`scenario.json.erb:890-893`). No new room.
- Darren Price (host, voice Orus): briefs and closes.
- Leila Nassar (`leila_servicedesk`, phone NPC, voice Laomedeia): answers the player's call.
- Anjali Rao and Niamh Doherty (office-kit ambient): unchanged, including the set piece.
- Gordon McLeish: today off-stage data; becomes a phone-only voice for the ring-back (two short calls). Needs a voice and a call-screen headshot from the awareness cast art.
- Ngozi Okonkwo stays off-stage.

## 7. Changes, with file pointers

Engine (needs the owner's approval):

- `phone-chat/phone-chat-minigame.js` and `osint-browser/osint-browser-minigame.js`: an ink tag on a choice (`# lookup:<fact>`) that opens the research pages as a child in "answer" mode; the next fact clicked closes the child and returns its id to the call, which sets an ink variable and continues. The framework's child launch and `returnTo` already exist (`osint-browser-minigame.js:18`). Hold tone during the look-up.
- `episode-runner/episode-model.js` `childLaunch` (`:741-742`): when `attack.callMode` is `"openBook"`, the write stage opens the call directly, skipping `pretext-prep`.
- `authenticator/authenticator-minigame.js` and `authenticator-model.js`: decision mode reads an optional `choice.results` table (timing id × count id → `approve`, `deny` or `limit`), with retry and a shown answer after two failures. Without the table, behaviour is unchanged.
- `inbox-triage/inbox-triage-minigame.js`: an optional `callback` block on a call message (entries with label, number, knot; which one is on file). After the verdict is recorded, Ring back opens the dial screen as a child and plays the chosen knot. Scoring is not touched.
- Schema, `scripts/validate_social/`, node tests for each of the three changes, harness copy lists, and one small test scenario for live proof.

Scenario (`scenarios/ca03_helpdesk_reset/scenario.json.erb`):

- `stages` (`:194-202`) → `brief, write, mfa, flip, defend, debrief`; `attack.callMode`.
- `mfa.choice` (`:212-262`): add `results`; rewrite the three timing outcomes and three count notes so failures read as failures.
- `pretextNpcs` line tables and influence thresholds (`:487-529`, `:721-867`) replaced by the three-pip call; Leila's globals reduced to match (`:68-100`).
- `defend.calls` (`:275` onward): `callback` blocks on the impostor call and the genuine call.
- Objectives (`:25-66`): "Place the vishing call" → "Get a reset you have no right to"; task ids kept so mappings still fire. New event mappings appended last.
- Strings: `brief`, `flipIntro`, `flipDefenderLine`, concept panel trimmed so it does not repeat the defender note.
- Planning fragments `awareness/e3/attack.json`, `defend.json`; parity test allow-list.

Ink:

- `ink/leila_servicedesk.ink` rewritten for the open-book call (`:49-113` today).
- New `ink/gordon_callback.ink` (on-file knot, caller-given knot, genuine-caller knot).
- `ink/darren_price.ink` brief hub reworded (`:22-51`).

Twin: `callback` blocks, the Gordon ink and wording, through `gen_e3_e5_shells.py` and `e3/defend.json`, regenerated to scratch and copied in.

## 8. New spoken lines

- Leila, the call: greeting 1, two checks 2, hold 1, wrong-answer 2, ring-back offer 1, two replies to the excuse 2, reset 1, call ended 1. About 11, reusing existing wording where it can stay word for word.
- Gordon on the number on file 3; the impostor on his own number 2; the genuine caller 1.
- Darren: brief hub 4 reworded, 1 new closing line.

Full episode: about 22 clips. Twin: the 6 ring-back lines again in its own cache folder. Estimate for TTS: 28 clips. Gordon needs a voice picked first.

## 9. Risks

- Three engine changes across four shared scenes. Each is opt-in and small, but together they are more engine work than the scenario work.
- The look-up is sequential (call, pages, call), not side by side. If it feels like a stop-start, the hold line and music carry it; a playtest decides.
- The prompt beat now has losing picks. It must explain a loss kindly and never trap the player.
- A ring-back that the player dials wrongly must not read as a trick. The two entries are labelled plainly ("Staff directory" and "Number the caller gave").
- Gordon needs a headshot and a voice: a small art and casting cost.
- ca12 also uses a pretext call. The open-book call drops the prep card and adds live look-up, so the two play differently, but they share the phone.
- The scored queue is unchanged, so course measures stay comparable. The ring-back is feedback, not marks; a player who rings the wrong number still scores as having checked.

## 10. Rubric scores (plan-stage estimates, to be replaced by playtest evidence)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | The phone is ringing inside the first minute |
| F2 challenge | 3 | Find-the-answer under gentle pressure; a two-pick puzzle; no dead end |
| F3 agency | 2 | Prompt picks and the dialled number change outcomes; the call has one route |
| F4 world | 3 | Leila, the two Gordons, the genuine caller's reaction |
| F5 pace | 2 | About 12 minutes if the look-ups stay brisk |
| F6 replay | 2 | Unproven |
| O1 method shown | 3 | Player looks up, answers, dodges, times the prompts |
| O2 reasoning | 3 | Why the answers passed; why the hour matters |
| O3 transfer | 3 | "Ring back on the number I hold" |
| O4 tone | 3 | Leila is doing her job well; the checks were the weak part |
| A1 correct | 2 | Needs a practitioner read of the prompt outcomes |
| A2 safe | 2 | Pattern level; no scripts a caller could lift |
| P1 practice | 3 | Player dials and hears who answers, good and bad |

Total 34 of 39 (estimate). Twin: gains the ring-back, so P1 rises from 1 to 2 or 3; other scores as today.
