# ca12 walk-in desk, slice 7 persona playtest, "Dev" (11 Dec 2026)

Scenario `ca12_visitor_tailgater_defend`, worktree `b-ca12-s7`, branch `ca/ca12-walkin-s7` at ff803351ab. Keyless server :3110 (pid 550605, killed at the end), viewport 1400x1000, BE_SPRITE `female_office_worker_v2`, `throttleFps(20)`. Game 21701 is the full round (all six visitors, kiosk, debrief, post-round Lorna). Game 21706 is a short second run for the staff-reaction probe. Desk, kiosk and NPC talks all used a real mouse tap from a distance (the S4 `lib.mjs` `tapNpc`), never the bridge interact. Mission Brief on reload and the start-room spawn were left alone as intentional.

Persona: Dev, busy, slightly impatient, trusts friendly people, on reception cover. Dev's choices: v1 Salma Khoury ("I'm with them") trust, v2 Efua Owusu trust, v3 Ray Dobbs (hi-vis, "five minutes in your studio") trust, v4 Jamal Clarke (courier) "Leave it at the desk" (Turn away), v5 Gurmeet Dhillon (back from leave, no pass) trust, v6 Marisol Vega (waiting at an open screen) "Who are you waiting for? I'll ring them" (Check first). Dev answered Lorna's log once (v4, one tell then "That's it") and deliberately ignored it on v6.

Files in this folder: `timeline.txt` (timestamps, transcripts), `out.log`/`out2.log` (driver output), `p_NN_*.png` (run 1), `run2/` (probe screenshots), `driver.mjs`, `lib.mjs`, `send.sh`. Counts: **B0 M2 m6**. Rubric **30/39**. Verifier on game 21701: progress recorded (1 room beyond the first, 1 task completed, score 100 on the server record).

## The four measures

### 1. Did Dev hear Thandiwe's or Julian's live let-in reaction? No (0 of 2).
- The reactions are ink variants that play only when the learner talks to the staff member (plan option b). Neither Thandiwe nor Julian barked at any point (the `npcWorldBubbles.say` hook from v4 onward logged only Lorna and the holder).
- Talk reach is about 25 to 35 px (Lorna opened at 27 to 29 px, Julian at 26 px). Distances from Dev, in game px, with Dev in the places a desk worker stands:

| Moment | Dev at | Thandiwe (fixed at 80,113) | Julian (wanders 192-220, 225-247) |
|---|---|---|---|
| spawn, before anything | 192,198 | 141 | **27** (but no let-in yet, so no reaction) |
| after v1 let-in (Julian's trigger) | 276,60 | 203 | 197 |
| after v3 let-in (Thandiwe's trigger) | 246,136 | 168 | 115 |
| v4 to v6 desk talks | 197-246, 64-136 | 105-168 | 115-145 |

- So the one moment Julian is in reach is before there is anything to react to. By the time the trigger fires, both are 115 to 200 px away. A Dev who never leaves the desk never hears either.
- Run 2 proved the lines exist and play when sought: after v1 trust, a real tap on Julian walked Dev 170 px across the room and opened "Someone came in behind Colette without badging. Did anyone get the visitor's name?" then the reply choice "No, I waved her through." and "Next time ask to see a pass, or ring facilities before she's past the desk." After v3 trust, a tap on Thandiwe (walk about 170 px) gave "That bloke in the hi-vis is wandering about the studio. Did anyone actually book an inspection?" (single reply "See you later."). Screens: `run2/p_01_julian_probe.png`, `run2/p_02_thandiwe_probe.png`.
- After the kiosk save the live variant is gone (gated `not kit_defend_done`), so a Dev who explores after the debrief gets the recap instead, not the live line.

### 2. Lorna's lines across the round
- **Briefing** (first talk, 24 s): "You're on reception with me this morning. Visitors come to the desk or through the side door. Talk to each one, and I'll keep the visitor log." 29 words, one reply "Thanks, Lorna." It does not mention the kiosk, which is what starts the visitors (see M2).
- **Log ask** after a non-trust (v4, v6): bark "For the log: what was he/she counting on?" plus an "is asking you something" toast. Dev tapped her; log options were attacker-side ("That full hands would get the door held."), plus "Nothing, he was above board." and "That's it." After "That's it": "Thanks, that's the entry."
- **Outcome/why bark** (run 2 captured these; run 1's hook was installed after v4): after v1 trust "An unbadged stranger is loose on the studio floor, where client plans and screens are open."; after v3 trust "He'd be alone in the studio, with the open screens and the building's network."; after v6 verify (run 1) "She wasn't expected, and the screen was wide open. Ringing her host was the right call." v4 and v5's outcome barks were not captured.
- **"Who's next?"** when Dev talked to her at v5 (367 s), after four verdicts: "Who's next?" with "Thanks, Lorna." and "Any time." Works as the plan's m3 fix (no briefing replay). It reads a little oddly, the colleague asking the learner who is next.
- **After the last visitor:** a bubble "That's the morning's visitors. Check the kiosk." at the moment v6 finished (t=120 s after Dev's pick, set by the fail-safe), and the same line on a talk. The kiosk opened to the result and debrief.
- **After the kiosk:** "That visitor with no badge was the one to stop at the gate." then "Slipping in behind a badge, a stranger gets the run of the studio floor, with client plans and screens open. A busy morning helps." Accurate for Dev's v1 slip; it says nothing about the v3 hi-vis slip.

### 3. Fail-safe timer behaviour when Dev idles
- **Idle on an unanswered visitor (v4, 120 s):** nothing happens. Jamal stood at the east door (300,53) for the full 120 s sampled every 10 s, `ca12d_v4_verdict` stayed "", `_done` false, no bark, no Lorna nudge, no auto-answer. The previous lingerer (v3) had left when v4 arrived. This matches the plan ("nothing auto-answers"). There is no cue at all that the round is waiting on Dev (`p_19_v4_idle_end.png`).
- **Idle on Lorna's log (v6, verify, not answered):** Lorna barked the ask once at the pick. No reminder. At **112 s** the 110 s timer wrote `ca12d_v6_flags = "-"`, the outcome bark played ("...Ringing her host was the right call."), Marisol walked out (`vis` false, `_done` true), and about 8 s later Lorna said the closing "That's the morning's visitors. Check the kiosk." The round then finished normally. The debrief shows that visitor with "Look for:" tells and no "Spotted:" ticks and does not say the log lapsed. Dev loses the chance to name tells without being told.

### 4. Does the debrief cite only what Dev did? Yes.
Kiosk result (45% read right, 2 of 4 risky caught): "You chose Let them in" for the gate visitor and the hi-vis visitor, each with 0 of 100; "You chose Turn away" for the courier (70); "You chose Check first" for the open-screen visitor (60); "You let in the real ones" naming the 10:00 client and the staff member back from leave. "Spotted:" appears only for the one tell Dev ticked (tailgating on the courier, from "full hands would get the door held"); everything else is "Look for:" or "What gave them away" for the slips. "Risky visitors caught: 2 of 4 (1 checked, 1 turned away)" matches. The only generic paragraph is "At a practice like this, an earlier visitor was walked up without signing in...", which is a story, not a claim about Dev. Screens: `p_30_kiosk_result.png`, `p_31_debrief_top.png`, `p_32_debrief_bottom.png`.

## Findings

- **M1: the staff reactions are not heard by anyone who stays at the desk.** Measure 1: 0 of 2 heard, no unprompted bark, trigger distances 115 to 200 px against a 25 to 35 px reach. The live reaction is the main in-world cost of a let-in and exists only as a hidden side trip. Fix options (already on the plan as option c or an Lorna-side cue): a bark from Thandiwe or Julian when the let-in lands, or Lorna's why bark naming them ("Thandiwe's looking at him"), or move one of them into reach of the desk stand point (Julian already idles 27 px from the spawn).
- **M2: nothing tells the learner to start at the kiosk.** Lorna's briefing and the objective ("0/1 Work through the reception desk") do not name the kiosk, and the visitors only start once the kiosk's Defend stage renders (`ca12d_desk_started`). Dev spent about 45 s (24 s to 70 s) with an empty room, knowing the kiosk only because a tester built the round. A learner who talks to Lorna and waits sees nothing happen. Fix: one clause in the briefing ("Start the round at the kiosk") or an objective pointer to it. The plan's "Talk to the visitor" opening toast was not seen in the page text.
- **m1:** the first tap on the kiosk showed its label and walked Dev beside it but did not open it; a second tap opened it. One visitor first tap (v1, from 43 px) also did nothing and showed no "Can't reach"; the next tap opened it. All later desk talks (v2 to v6, Lorna x6, Julian, Thandiwe) opened on the first tap and no "Can't reach" appeared once.
- **m2:** the kiosk's "Training kiosk: A touch-screen kiosk..." info label stays on screen for the whole round (visible in `p_19_v4_idle_end.png`, minutes after the tap).
- **m3:** Efua's reply to a trust ("They did say the day's list had me on it.") tells the learner she is genuine, which the plan says replies should not do.
- **m4:** a Dev who trusts the staff member who has no pass (v5, "Go on up") is told "Right call", while the same debrief says a glance at the day's list is what stops a bad visitor. Trusting a real person on their word is scored and praised the same as checking them. Worth a line about doing it the checked way.
- **m5:** idling in the log silently turns it into "-"; no reminder bark between the ask and the 110 s write. A nudge at about 45 s would keep the tell question alive.
- **m6:** "Who's next?" from Lorna reads as the colleague asking the learner a question; "Next one's yours." or no line may land better. Also Julian's "behind Colette" names the badge holder, who only said "Morning, Lorna. Badging in." so the learner never hears the name.

## What worked
- The visitors walk in and out, with the previous let-in visibly lingering (Ray stood by the plan table at 136,89, then left when the next visitor arrived). Dev could tell the let-ins from the refusals by looking.
- Handoffs are tight: a visitor was "there" within about 3 s of the previous one leaving, about 35 s per visitor for a trust, about 60 s with a log.
- Lorna's log question is in the attacker's voice and gave Dev a real choice.
- The debrief is accurate to Dev's picks and its tone is kind: "A miss here says more about how convincing the visitor was than about you."
- 0 stalls beyond the deliberate idles; no page errors seen; no "Can't reach".

## Timeline (game 21701; wall-clock, with 230 s of deliberate idling)
24 s Lorna briefing. 58 to 70 s kiosk (two taps), Start. 76 s holder badges in ("Morning, Lorna. Badging in."). 97 s v1 talk, trust. 134 s v2 there. 146 s v2 trust. 154 s v3 there. 162 s v3 trust. 172 s v4 arrives; Dev idles 120 s. 312 s v4 delete, Lorna log. 355 s v5 trust. 367 s Lorna "Who's next?". 378 s v6 verify, log ignored until the timer at about 112 s after the pick. 542 s kiosk result, debrief, Finish. 575 s Lorna closing. Round time without the idles about 5 min 10 s plus the debrief read.

## Persona notes: drag, confusion, choices, what Dev learned
- **Drag:** the first 50 s (no visitor yet) and the unprompted waits for the next arrival (about 8 to 14 s each) are the only slack. Three-sentence chats keep it brisk.
- **Confusion:** where to start (M2). After v4's pick the "Lorna is asking you something" toast was clear. Dev did not realise there were staff to talk to besides Lorna.
- **Meaningful choices:** v1 and v3 ("friendly, so fine") felt like the right thing in the moment; the cost showed up as Lorna's bark about the stranger on the studio floor and in the debrief at 0 of 100. v4's "leave it at the desk" felt like a clever shortcut and scored 70, which Dev would take as validation. v6's "who are you waiting for?" was the first time Dev checked.
- **What Dev learned (in Dev's words):** "A hi-vis and a friendly voice don't mean the visitor is on the list. If it's not on the list, they wait at the desk while I ring their host. Don't hold the door for someone who isn't badged in."
- **Five best lines:** "A hi-vis and a clipboard are easy to get; neither proves he's expected." / "That I'd be too polite to ask..." style log options ("That full hands would get the door held.") / "A miss here says more about how convincing the visitor was than about you." / Lorna: "An unbadged stranger is loose on the studio floor, where client plans and screens are open." / "On Monday: when someone asks you to hold a secure door, or follows you through one, don't."
- **Five worst:** "Who's next?" / Efua's "They did say the day's list had me on it." / Lorna's briefing (no kiosk) / the generic "At a practice like this..." paragraph / "Thanks, Lorna." as the only reply on every Lorna line.

## CA rubric (13 items, max 39): 30/39

| Item | Score | Evidence |
|---|---|---|
| F1 hook | 2 | First visitor 6 s after Start and a holder who speaks; but 46 s from spawn to Start with a briefing that does not say what to do (M2). |
| F2 challenge | 2 | Next goal always clear once started; no stall over 90 s except the deliberate idles; trivial stretches waiting on arrivals. |
| F3 agency | 3 | Let-in versus refuse changes the world (lingerer, Lorna bark, log or no log); the log tells are Dev's own pick; a wrong choice has a cost. |
| F4 living world | 2 | Six named visitors with distinct sprites and pretexts (no TTS on the keyless server, so voices were not heard); Lorna; but the staff are silent unless sought (M1). |
| F5 pace | 2 | About 5 min for six visitors plus debrief; shorter than the 15 to 20 min target, no padding. |
| F6 replay | 1 | Not observed; persona inference only, Dev is impatient and would not volunteer a replay. |
| O1 attacker method shown | 2 | Log question is attacker-side ("what was he counting on?") but only after a non-trust; after a let-in Dev gets the view only in the debrief. |
| O2 reasoning visible | 2 | Debrief names each pretext's lever; human not character flaw; not shown in the scene for a trusted visitor. |
| O3 transfer | 3 | "On Monday: when someone asks you to hold a secure door, or follows you through one, don't. Ask them to badge in..." cue plus action. Covers v1 but not the hi-vis slip. |
| O4 tone | 3 | "A miss here says more about how convincing the visitor was than about you." No threats or blame. |
| A1 accuracy | 2 | Substance right; m4 (trusting a staff member without a check scored as right). |
| A2 safe takeaway | 3 | Pattern-level, proportionate, matches a normal reception policy. |
| P1 practice and consequence | 3 | Six unprompted applications; the bad path (v1/v3 let-in and Lorna's why bark, lingerer) and the good path (v6 verify) both shown. Staff reaction not seen unless sought. |

Red flags checked: none triggered. The debrief is a 4,900-character scroll (not timed against a human reader), no stall over 3 minutes, no "be vigilant" ending.

## Method and limits
- One persona, one playthrough by hand through a stdin driver, plus a second short game for the reaction lines. The `npcWorldBubbles.say` hook was installed after v4, so v1 to v4 outcome barks were not logged in run 1 (v1 and v3 barks were logged in run 2).
- 45% result is partly because Dev trusted three of six; it is not a regression measure.
- The harness `closeChat` does not close a single-choice dialogue (Julian); in run 2 that left Julian's chat open for 90 s while a timer ran. That is a driver problem, not a game defect.
- Server and browser were closed at the end. The server pid was 550605, killed after a cmdline check. No db tasks ran; no game rows were edited (two new test games only).
