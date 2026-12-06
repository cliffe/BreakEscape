# ca18 trailer script r2: review R1 (sell and truth)

Reviewer: R1, sell and truth. 29 Nov 2026. Script reviewed: `docs/video/scripts/ca18_trailer_script_r2.md` (72.61 s). Checklist: `docs/video/recipes/ca-trailer-rules.md`.

Sources checked, cited ranges only: `scenarios/ca18_credential_attacks_at_scale/scenario.json.erb` ("scn") lines 3–7, 33–37, 59–63, 214–251, 286–290, 312–316, 348–352, 488–538, 576–628, 1040–1075; `ink/ama_owusu.ink` 50–66; `password-guesser-model.js` 45–80 (the panel's own strings); `_office_kit/ink/lorna_easton_ambient.ink` (grep for questions). Frames pulled from the trimmed takes: t02b at 14.5, 18.5, 33.2, 38.5, 50.8, 53.0, 57.4; t04 at 11.5; t05 at 8.0. No SecGen XML or exploit guide opened.

## Verdict

A clear, honest attacker-first trailer with a good hook and a real attack seat. No Blockers. Five Majors, all fixable without changing the shape: the topic line has no cost (T1), "nothing locks" is followed by "two lockout alerts" with the reason missing (T11), the lesson's "different password for every account" answers a stolen-list attack the trailer never sets up (T3), Lorna's line is a statement where the episode has a real question to hand (T7), and the build shot's payoff lands 0.12 s before its cut.

## Findings

### Major

**M1. T1: the topic line says what attackers do, not what it costs.**
v12 "Attackers try one password on every account at once." answers "who does what" but not "why should I care". The cost only arrives with v6 at 32.76 s, 23 s later. T1 asks for both in the topic line.
Fix: v12 → "Attackers try one password everywhere. Weak ones open." (8 words, 1 stop: rate 4.56, stops 4.26; 9.50 to 14.06, tail 0.94 to 15.00). v6 "Some of them open." still pays it off over the red "3 of 5 accounts opened" box. Reserve v12r stays as written (it also lacks cost; if used, accept the gap as a minor).

**M2. T11/T3: "so nothing locks" (v5) then "Two lockout alerts arrive" (v16), with the middle missing.**
A viewer has just been told the spray is built so nothing locks; 13 s later the narrator announces lockout alerts with no cause. The game is consistent (the genuine 08:54 notice, scn `:224`, says IT locked some accounts "as a precaution" after "a run of unusual sign-in attempts"), but the trailer drops that step, and the contradiction is the kind a sharp buyer notices.
Fix: v16 → "IT spots it. Then come the lockout alerts." (8 words, 1 stop: rate 4.56, stops 4.26; 43.56 to 48.12, 0.64 before v8b). True to scn `:224`. Reserve v16r → "Then the lockout alerts arrive." (5 words, 2.85).

**M3. T3/T2: the lesson rests on an attack the trailer never sets up.**
The thread sentence says "the predictable and reused ones open", but every VO line in the attack half is about the spray. The lesson shot (t02b 52.6–59.4) is the guess list's second section, "Passwords from somewhere else" (model `stuffHeading`; scn `:511`–`:526`): a password leaked from another site opening "A work email account" and "A supplier portal login", while "A staff wiki login, used nowhere else" did not work (frames 53.0 waiting, 57.4 opened/struck). "A different password for every account" is the answer to that reuse attack, which no narrator line names. As cut, a viewer reads the struck row as a spray result and the inset "USED NOWHERE ELSE" has nothing to refer back to.
Fix (no re-voice, preferred): frame the lesson shot so the section heading and its game intro ("A password leaked from another site was tried across many services; the ones that open are where someone reused that password at work.") are in the window, above the caption footprint (M18), for at least the first 2.5 s while the two rows turn "opened"; add a timed inset label "REUSED AT WORK" on the two opened rows before "USED NOWHERE ELSE" on the wiki row (M15, both ≤20 characters). The game text then sets up reuse for a muted viewer and v17 pays it off.
Alternative (one re-voice): move v6 to start at 30.97 as "Some open. Reused ones too." (5 words, 1 stop: rate 2.85, stops 2.78; ends 33.82, 0.24 short of the 0.3 gate before 34.36, so trim the cue start to 30.90). Weaker: it lands before the stolen-list rows are shown opening.

**M4. T7: the last cast line is a statement; the episode has the question.**
Lorna L1 "Fenlow have made me reset my password after this morning." (scn `:1058`) is not a question, and cold it needs "Fenlow" explained. The same NPC has the right line at scn `:1065` (also `lorna_easton_ambient.ink:97`): "Kept my old one, changed the season. One less thing to remember. That'll do, won't it?" It is a real question about the topic, and it ties straight to the spray: "Autumn2026" is one of the four candidates on screen in topic and spray.
Fix: take the optional t05r with the `:1065` bark, bubble on (this also closes the M12 minor), and answer it with v17 reworded: "No. A new password for every account. Nothing from the website." (11 words, 2 stops: rate 6.27, stops 6.05; same gate as now, 55.56 to 61.83). The lesson stays one lesson (T2). Chip 3 "A new password, not a tweak" would then repeat the lesson (S5): swap it for "Prompts you didn't start" [24] (scn `:995`, `:1296`). Check `:1065` has cached audio before the take. If the owner declines a new take, keep L1 and log T7 as an owner question.

**M5. Build shot: the payoff lands 0.12 s before the cut, over a picture that repeats the topic shot.**
Build is t02b 38.9–42.6; words-built is at 42.476, shot 3.58 of 3.70. Frame 38.5 shows the same scroll position as the topic shot (frame 33.2): the word rows Verrow! and Autumn2026 at the top edge, the spray section below. The row says "the website words turn 'collected'", but a viewer sees about four frames of it. v4's "staff list" is never on screen in this shot.
Fix: in 40.4 to 44.1 (words-built at shot 2.08; out-point now meets spray's 44.12 in-point, so the two can run as one continuous shot). Check by still that the word rows sit inside the 640 x 360 window at 16:9 and above the caption. Research could then drop to 4.0 s to bring research plus builder nearer the T9 guide.

### Minor

**m1. Off-by-one line refs (the handover's expected issue is real, and there is a second).**
- "scn `:597` Password spraying" (shot table, truth check v12, v5/v6): `:597` is the "Credential stuffing" heading. Password spraying is `:593`–`:594`.
- flipDefenderLine "`:580`": `:580` is `flipDefenderLineNoSpray`; flipDefenderLine is `:581`.
- Checked and correct: ama `:58` (A6), ama `:61` (hook), scn `:5`, `:35`, `:61`, `:216`–`:224`, `:242`–`:249`, `:288`, `:314`, `:350`, `:601`, `:610`, `:624`.
Fix: correct both refs in the shot table and truth check.

**m2. v17 "No words off the website." reads two ways.**
Heard cold it can parse as "no words are off the website". Ama's own phrasing is "none off the website" (ama `:51`).
Fix (if M4 is not taken): "A different password for every account. None off the website." (10 words, 1 stop: rate 5.70, stops 5.25; ends 61.26, 0.90 tail). If M4 is taken, its wording replaces this.

**m3. Alerts at 16:9: the opened card's subject is cropped.**
Window x 470–1110 cuts the card header "Some accounts were briefly locked this morning" at about "briefly lo" (frame t04 11.5: the subject runs to about x 1380). The subject is the evidence for v16's "lockout". The list rows are truncated by the game too.
Fix: shift the window to x 520–1160 and check the list column still fits, or add a 3x inset of the subject line from card-open (label none, the VO names it). R2 to confirm on a still.

**m4. Step counters in frame at 1:1 and 9:16.**
At 1:1 scale 1 (whole panel) the topic and lesson shots show the button "Try the next guess (19 to go)" / "(1 to go)" at the panel foot (frames 33.2, 57.4). It is a counter (T8) and pulls the eye from the rows.
Fix: crop the 1:1 and 9:16 windows to end above the button row.

### Nits

**n1.** v3 "Their website gives the staff and the address pattern." reads a little thin ("gives the staff"). Already voiced; only if re-voicing anyway: "Their website names the staff and the email pattern." (9 words, same gate).

**n2.** v4 "Turn them into a staff list and a word list.": "them" points at the staff and the pattern, while the word list comes from website words. Fine spoken; already voiced.

**n3.** In-game text on the guess list says "practice" ("Words from the practice's own website"). W5 governs trailer text only; no change.

**n4.** Research plus builder is 8.2 s against T9's 6 s guide; the rule allows it because the guess list is the image. M5's fix makes it easy to trim research to 4.0 s if R2 finds drag.

## Checklist

| Rule | Result | Evidence |
|---|---|---|
| S1 narrator sells | pass | VO over every selling beat; cards are titles only |
| S2 attacker's words, banned words | pass | v4, v5 imperative. No audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment in VO, cards, chips, tabs, captions or insets. In-frame hazards checked: t02b top note ("made up for the exercise") is out of frame at 33.2 and later; Ama's welcome ("Merrin & Sallow exercise", ama `:60`) ends before the hook's in-point; frames 14.5 and 18.5 show only the fictional site |
| S3 attacker seat real | pass | scn `:35` "Run the campaign against the practice"; the guess list is built and sprayed by the learner |
| S4 "The only" | pass | batch `only`, once, late, on card with `onCard: "hide"` |
| S5 also inside | pass (see M4 for chip 3 if taken) | three chips ≤28, cited `:350`, `:288`/`:314`, `:624` |
| S6 choice a viewer could get wrong | pass | genuine lockout opened right after Ama's "some fakes"; verdict buttons patched |
| S7 no score or tally | pass | "3 of 5 accounts opened" is the attack's outcome inside the fiction, not a learner score; "0 of 6 sorted" hidden; see m4 for the step counter |
| T1 topic with cost | **fail** | M1 |
| T2 one lesson | pass, weakened by M3 | v17, from scn `:581`, `:601` |
| T3 one thread | **fail** | M3 (reuse not set up); M2 |
| T4 defend opens on the trick | pass | spray → precautionary lockout (scn `:224`) and its fake follow-up (scn `:610`, `:242`–`:250`). The link is in Ama's A6, and M2's fix states it |
| T5 picks | n/a | not a choice-led episode |
| T6 hook on topic | pass | "Attackers rarely pick one person and crack them." (ama `:61`) |
| T7 ending closes its loop | **fail** | M4 |
| T8 no furniture | pass, one minor | m4 |
| T9 own image | pass | the guess list sprayed across every account; see n4 |
| T10 | n/a | |
| T11 true, no stronger | **fail** | M2 (missing middle). Every other line checked true against its cited source |
| W1 UK English | pass | no -ize, color, cybersecurity; "colour" in notes |
| W2 no "Break Escape" | pass | none in script; none in the frames pulled |
| W3 CTA | pass | "Learn on Hacktivity.co.uk" |
| W4 v1 | pass | reused clip |
| W5 plain words | pass | "firm" in VO and cards |
| W6 fixed strings | pass | |
| W7 no "don't say the lesson" rule | pass | |
| Real cases named | none | Merrin & Sallow, Fenlow, Friendface are fictional; no real breach or company named |
| "and that's the point" | absent | |
| Spoilers of defence answers | none, and none needed | v8b asks and does not answer; S7 would allow it anyway |

## The author's expected issues

- **T1 cost:** real. M1.
- **T7 Lorna:** real, and the episode has the fix in its own text (scn `:1065`). M4.
- **S7 tally:** not a fail. "3 of 5 accounts opened" is what the attack achieved inside the story and is the attack half's payoff; keep it. The step counter "(19 to go)" is the closer call (m4).
- **Off-by-one line refs:** real: `:580` should be `:581`. A second, larger one: `:597` should be `:593`–`:594` (m1).
- Others raised in the handover: v17 wording is m2; "A new password, not a tweak" sits close to the lesson only if M4's reworded v17 is adopted; 28 s of guess-list footage is for R2, though M5 removes the repeated picture.

## CA rubric (1 to 5)

- **Accuracy 3/5.** Every line cites a real source and the on-screen strings match the model and scenario (`sprayHeading`, `sprayIntro`, `sprayResult` with `opensCount` 3, `struck` "did not work", the stolen-list rows). Two gaps cost points: the lockout appears after "nothing locks" with no cause (M2), and the lesson answers a reuse attack the narrator never names (M3). Two wrong line refs (m1).
- **Fun 3/5.** The hook is strong and in character; the red "3 of 5 accounts opened" box is a good payoff, and Ama's flip line ("some fakes meant to finish the job") gives the second half tension. Against it: 28 s of a white list panel, a build shot that repeats the topic picture (M5), and a closing colleague who reports rather than asks (M4). With M4's question, which is a little funny ("One less thing to remember"), this would go to 4.
- **USP 4/5.** The attacker half runs from 15.0 to 34.4 s with two imperative lines in the attacker's voice and a real seat; it shows how little the attack needs (public pages, a word list, one password across everyone). It loses a point because the attacker's gain stops at "Some of them open": the episode's own account of what a working sign-in is worth (scn `:610`, tried across every other service the firm uses) is not said, so the jump to the fake lockout feels like a new topic rather than the attacker's next move. M2's fix closes part of that.

## Counts

Blocker 0 · Major 5 · minor 4 · nit 4
