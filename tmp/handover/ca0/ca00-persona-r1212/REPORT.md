# ca00_first_play persona run R_1212

Persona: non-technical office worker, new to the course, mildly sceptical of training, normal pace, reads what is shown. Sprite female_office_worker_v2.
Game id 21999 (my own row), port 3833 (keyless), main hash da867e6f51 (main checkout, no edits). Headless Chromium, fps throttled to 20, real taps on NPCs (moveToNear, then clickAt on the NPC sprite from the front).
Counts: 0 Blocker, 1 Major, 4 minor, 2 nit. Rubric total 20/39 (5 Dec: 21/39). No zero item (P1 is 0, so the "no zero" bar is NOT met).
Grades: accuracy B+ (nothing wrong, one wording tension), fun C-, offensive-perspective USP D+.

## What ca00 turned out to be

The whole episode is: title card, a Mission Brief note, three NPC chats (Niamh Doherty, Anjali Rao, Darren Price), then a 7-card kiosk brief that ends in "YOU'RE SET / Return to episodes", which drops the player on the mission list. There is no attacker half, no defend half, no scored inbox and no debrief screen in this scenario. The kiosk text itself says "In most episodes the first half puts you in the attacker's seat... The scored half is your own inbox", so it describes things the persona does not do here. Wall time about 5 minutes, matching the stated "about 5 minutes". Because the task asked for "the debrief", note that the only closing screen is the "YOU'RE SET" box.

## Findings

Major
- M1. Nothing to do, nothing to decide, nothing to practise. The persona reads text and clicks Next seven times. No attacker step is performed or seen, no choice has a consequence, no habit is applied (P1 0, O1 1). Repro: new game ca00, talk to anyone, open the kiosk, Next x6, Got it. Screens 11, 14. Design call for CA0: an opener needs one practice beat (for example a single sample message to Trust/Report) or an attacker glimpse to clear the bar. Scenario/kiosk content is in scenarios/ca00_first_play (not opened, to stay blind).

minor
- m1. Kiosk card 1 says "Everything here is practice; nothing you do leaves the game." Card 4 says your game is linked to your account and the organiser sees name, email, progress and results. A sceptical reader notices the pair contradict each other. Wording fix: "nothing you do affects the real company".
- m2. The objectives panel (screens 01, 02) shows an aim called "Read the brief" with a sub-task also called "Read the brief" (and "Say hello to a colleague"). Same label twice, reads as a bug.
- m3. Anjali tells you to "say hello to one of the team before you sit down, then open the kiosk". She says it even after the persona already said hello to Niamh (task already ticked), and there is nothing to sit on in the flow (chairs are scenery). Screen 09.
- m4. Niamh and Darren give a single reply ("See you later."). Only Anjali offers a real choice. Replies appear after each line finishes (4 to 5 seconds of waiting each time unless the player knows Space skips). Mild drag in the first minute.

nit
- n1. After "Return to episodes" the persona lands on the full standalone mission list (Cybok Sis, Eldritch Hacker, Lab Games and so on) with no "Episode 1 is next" pointer. Standalone-only view, not checked inside Hacktivity.
- n2. Task Complete toast overlays Niamh's closing line for a moment (screen 08), harmless.

Not findings (harness only): on reload the game offered a "Resume session?" prompt with six "Load session" buttons; my driver's Escape press opened the pause menu on first load (screen 01). I used a reload to see the title card and brief note the driver had skipped.

## What worked
- Title card with attacker/defender split is a clear promise (screen 04).
- Mission Brief note: "Nothing real is asked for and there is nothing to get wrong" lowers the sceptic's guard at once (screen 05).
- Anjali's answer to "I'm a bit worried about getting it wrong": "Nothing here is real and none of it counts against you. Make the wrong call, see what happens, that is what a training day is for." Warm and plain. A real, visible effect of a choice.
- The kiosk brief is short, plain English, names what is recorded and who sees it ("your organiser, the person who runs this course for your team"), states length ("about 5 minutes... most episodes about 15"). The 5 Dec minors about undefined "organiser" and no length look fixed.
- Card 6 gives a usable habit: when pressured to move money, grant access, sign in or read back a code, check through a route you already trust, not the link or number given. Card 7: report, no blame.
- Objective ticks ("Task Complete", "Objective Complete") responded correctly; the "say hello" task now shows in the list.

## Rubric (13 items, 0-3)

| Item | Score | Evidence |
|---|---|---|
| F1 hook | 1 | First action within a minute (walk and talk), but it is a greeting and a task list. First remark of interest: none; "nothing to get wrong" is reassurance, not a hook. |
| F2 challenge | 1 | Always knew the next step (objective panel plus Anjali's "open the kiosk"); no moment of thinking that ends in a success. Longest idle: none. Hints used: 0. |
| F3 agency | 1 | One choice changes a reply (Anjali "worried" branch). Niamh and Darren single-option. Nothing off-path to try. |
| F4 characters | 2 | Anjali (reassures, says what she does) and Niamh ("Give us a shout") are nameable and friendly; persona would quote Anjali's "make the wrong call, see what happens". No ambient behaviour noticed. |
| F5 pace | 2 | About 5 minutes, as stated; no padding, but seven text cards and slow NPC lines. Skim risk on cards 3 and 4. |
| F6 replay/tell | 1 | Persona verdict: "fine, short, I'll do the first real one". No wish to replay or recommend. |
| O1 attacker shown | 1 | Only stated, in one card: "Most attackers are criminals after money... want what your access opens". No step shown or done. |
| O2 reasoning visible | 1 | Card 5 says why anyone targets you ("rarely about you in particular", normal work, a stolen password) but it is told, not shown. |
| O3 transfer | 2 | Persona can say back: "if someone rushes me to pay, sign in or read out a code, I check on a number or site I already know". Cue and action both named (card 6). Not practised. |
| O4 tone | 3 | "Nobody is trying to catch you out", "reporting a mistake quickly is thanked, not blamed". Calm, capable, no fear language. |
| A1 accuracy | 2 | Nothing a practitioner would object to; held at 2 for the card 1 vs card 4 privacy tension (m1) and because I am not a practitioner reviewer. |
| A2 safe takeaway | 3 | Pattern level only; proportionate advice (verify, report). |
| P1 practice/outcome | 0 | Nothing applied, no outcome seen, only stated. |
| Total | 20/39 | 5 Dec: 21/39. Within one point, so no real change in score; the minors fixed since 5 Dec are not enough to move it. |

## Fixed / still there against 5 Dec
I did not read the 5 Dec ca00 report (blind rule). Against the usefulness log rows of 21 Nov (a different run) only: "course length never stated" fixed (stated, card 1); "organiser undefined" fixed (defined, card 4); "host say hello step missing from task list" fixed (task shows); "every reply single-option" still there for two of three NPCs (m4); "no attacker shown at all" still there (M1/O1). The "double end screen" is not seen: one "YOU'RE SET" box, then the mission list.

## Drag, confusion, choices, learning
- Drag: NPC lines wait 4 to 5 seconds before choices show; seven read-only cards. Total about 5 minutes, no stall.
- Confusion: "Read the brief" twice in the objectives (m2); Anjali repeating an instruction already done (m3); where episode 1 is after the last screen (n1).
- Meaningful choices: one (Anjali's worried branch). It changes her reply only, nothing later.
- Learned, in the persona's words: "It's a made-up company, nothing I do here is real. They record my verdicts and my organiser can see them. If something pushes me to pay, log in or read out a code, I stop and check it myself a way I already trust. If I get it wrong, I report it and that is fine."

## Offensive-perspective USP
Not met in ca00. The attacker's goal is stated in one line (money, access, rarely personal) and the persona can say the defence back, but no attacker step is performed or watched and no reasoning is shown. The "attack half" that the brief describes lives in later episodes.

## Usefulness rows

| Date | Run / review | Episode | Item | Finding | New? | Change (hash or none) | Score before → after |
|---|---|---|---|---|---|---|---|
| 12 Dec | R_1212 persona | ca00 | P1 | 0: opener has no practice beat and no outcome, only a 7-card read | Yes: B/M/m review sees a clean, correct brief | none | P1 0 (total 20/39 vs 21/39 on 5 Dec) |
| 12 Dec | R_1212 persona | ca00 | O1 | Attacker named in one card only, nothing performed or shown | Yes: no attacker-perspective lens in the old review | none | 1 |
| 12 Dec | R_1212 persona | ca00 | A1 | Card 1 "nothing you do leaves the game" vs card 4 organiser sees results | No: ordinary wording minor | none | 2 |
| 12 Dec | R_1212 persona | ca00 | F3 | Two of three greeters single-option; one real branch (Anjali) | Partly: fun lens names it | none | 1 |
| 12 Dec | R_1212 persona | ca00 | m | Objectives show "Read the brief" twice; Anjali repeats a done instruction | No: ordinary minors | none | n/a |

## Not seen or verified
- Anjali's "Thanks, Anjali" branch (I took the "worried" branch only) and Darren's full line set.
- Whether the Hacktivity course flow adds a debrief or next-episode link after "Return to episodes".
- Whether the scenario is meant to carry a practice beat (scenario files and walkthroughs not read).
- Audio (keyless server, no TTS).

Cleanup: driver and its browser closed (quit command), tail and server (pid 530229, puma on 3833) killed by PID after checking cmdline and cwd; nothing listening on 3833. Tool calls used: about 42.
