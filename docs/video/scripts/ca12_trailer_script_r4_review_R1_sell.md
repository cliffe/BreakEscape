# ca12 trailer script r4: R1 sell and truth review

27 Nov 2026. Reviews `docs/video/scripts/ca12_trailer_script_r4.md` against `docs/video/recipes/ca-trailer-rules.md` (S3 and S4 as amended 27 Nov), the ca12 scenario and ink files on this branch, and the CA fun/USP rubric. The script was not edited. Timing is the other R1 reviewer's job; times appear here only where a replacement line changes a gate.

Paths: "att" is `scenarios/ca12_visitor_tailgater/scenario.json.erb`, "def" is `scenarios/ca12_visitor_tailgater_defend/scenario.json.erb`.

Gate used for every replacement line: the longer of words x 0.57 s and (words x 0.495 s + 0.3 s for each internal stop), with 0.3 s clear after it and the script's 0.1 s lead-in.

## Verdict

**0 Blockers, 3 Majors, 7 minors.** The one-cut decision is right and the first half is the best attack sequence in the batch so far: three imperative lines, three pictures, and a guard who waves the courier in. Two things hold it back. The viewer is never told, in words, who tailgates and what it costs: the topic line is a dictionary entry and the cost line stops before the cost. And one "Also inside" chip repeats the featured lesson. All three have small fixes; the cut grows by 0.5 s to 70.9 s.

| Question the brief asked | Answer |
|---|---|
| Does it sell to a general viewer? | Mostly. Beats 5 to 8 sell. The hook and the topic line are flat, and the lesson sits on a 7.3 s text card |
| Is it true? | Yes. Every quoted line, card and chip was found at its cited line. One beat-table quote is shortened (minor 5) |
| Does it keep the rules? | S5 fails on one chip, T1 fails on the topic line and the cost. Everything else passes |
| Does the cost of tailgating land (T1)? | No. See Majors 1 and 2 |
| Is the attacker seat honest (S2, S3)? | Yes. The learner does the attack. v24 is the one line that leaves the attacker's voice |

## Majors

### Major 1. The topic line names no intruder and no cost (T1)

v20, "Tailgating: following someone through a badged door.", is the episode's glossary entry (att `:259`), and it describes what every member of staff does each morning behind a colleague. T1 asks for "who does what to you and what it costs", and its check is that a first-time viewer can answer "why should I care?" from the topic line alone. This line cannot do that. "Badged door" is also not a phrase a general viewer uses (W5).

Putting the stranger in the sentence does most of the work, because the footage under it is an open door with nobody near it.

- Replacement v20: **"Tailgating: a stranger follows staff through the door."**
- 8 words, 1 internal stop. Rate read 4.56 s, stops read 4.26 s; the gate is 4.56 s.
- The topic shot goes from 4.5 s to 5.0 s (start 9.0, end 13.56, cut 13.9, slack 0.34 s). Every later cut moves 0.5 s; total 70.9 s.
- Definition: 7 words (limit 12).
- Caption: "Tailgating: a stranger\nfollows staff\nthrough the door." (22, 13, 17).
- Rests on: att `:701` heading "In behind a member of staff"; def `:251` "An unbadged stranger"; def `:248` "They came in behind someone else's badge".
- Footage: `t22_door_holds` needs 5.0 s from `jun-through` − 0.2 s. The door holds 2.5 s (att `:2131`), so about 2 s of the shot is a shut door. Start the shot 0.5 s earlier if that reads as dead time.

If the owner wants "locked" in the line: "Tailgating: a stranger follows staff through a locked door." is 9 words, 1 stop, gate 5.13 s, and needs a 5.6 s shot (total 71.5 s). Caption (22, 21, 14).

### Major 2. The cost line stops before the cost, and it is the defender's sentence (T1, S2)

v24, "A stranger is loose on the studio floor.", is the first half of the tailgater card's cost line. The half that was cut is the cost: "where client plans and screens are open" (def `:251`, att `:378`). "The studio floor" means nothing to someone who has not played the episode, so the viewer learns that a person is indoors and is left to guess the harm.

The line also changes seat. For three lines the narrator has spoken to the viewer as the intruder ("Pull on", "Wait", "walk in behind him"), the ATTACKER tab is still up, and then the viewer becomes "a stranger" in the third person. S2 wants the first half told as the attacker would tell it.

- Replacement v24: **"You're in, among the client plans."**
- 6 words, 1 internal stop. Rate read 3.42 s, stops read 3.27 s; the gate is 3.42 s.
- In the 5.0 s flip shot it starts 0.1 s in and ends at 3.52 s, with 1.48 s of slack. The current line has 0.34 s, so the swap also removes the tightest gate in the first half after v23.
- Caption: "You're in, among\nthe client plans." (16, 17).
- Rests on: def `:251` and att `:378`; `ink/lorna_easton.ink:28` in the defend folder ("a stranger gets the run of the studio floor, with client plans and screens open").
- Reserve, if the clip runs long: "You're in. Nobody checked." 4 words, 1 stop, gate 2.28 s, caption (10, 15). It borrows Jo's "Nobody checked." (att `:1922`) and gives up the cost, so use it only with Major 1 applied.

With Majors 1 and 2 fixed the viewer hears "a stranger follows staff through the door" at 9 s and "among the client plans" at 33 s, and T1 passes.

### Major 3. The third "Also inside" chip repeats the featured lesson (S5)

"Unescorted visitors" is the lesson of this cut. v26 says "walk them to reception", the tailgater card that the defend half opens on carries the `no_escort` flag (def `:245`, "Into the studio alone, with nobody signing for them."), and the chip's own source line is "Walk them to their host or back to reception instead." (def `:150`). S5's check is that no chip repeats the featured lesson.

The episode's main attack aim, the cover story at the front desk, is no longer in the trailer at all. A chip is the right place for it.

- Replacement chip: **"A cover story at the desk"** (25 characters).
- On-screen text, never spoken, so no VO gate applies.
- Rests on: att `:34`–`:35` (aim "Run the front-desk pretext"), att `:704` ("One conversation got you past desk and door.").
- S2 and W5: "cover story", not "pretext". No word from the S2 search list.

The row then reads: "Fake fire inspectors" (20), "Unlocked screens" (16), "A cover story at the desk" (25).

## Minors

### minor 1. "Now" opens two lines in a row

v7 "Now swap seats." ends at 38.63 s and v25 "Now watch someone try it on you." starts at 39.3 s. The reserve repeats it a third way.

- Replacement v25: **"Watch someone try it on you."** 6 words, 0 stops. Rate 3.42 s, stops 2.97 s; gate 3.42 s. Slack in the 4.5 s shot rises from 0.41 s to 0.98 s. Caption "Watch someone\ntry it on you." (13, 14).
- Replacement reserve: **"Someone tries it on you."** 5 words, 0 stops, gate 2.85 s. Caption "Someone tries\nit on you." (13, 10).

### minor 2. The hook chip is the firm's name

Over a cold open the chip `MERRIN & SALLOW ARCHITECTS` tells the viewer nothing; the open card gives the firm 3.4 s later. T6 passes as written (a badge tap and a door are the topic's setting), but the hook has no tension until the topic shot.

- Replacement chip on hook and topic: **`THE STAFF DOOR`** (14), which the watch and tailgate shots already use. One chip then names the door from 0 s to 32 s. On-screen text, no gate.

### minor 3. "You play the attacker" is said or shown four times

v2, the red card, the seat tab and v28 all carry it. The card is the one that can change without a re-voice, and S2 prefers the attacker's own words.

- Replacement red card title: **"Get in without a badge"** (22). v2 is still spoken across it, so S1 holds. On-screen text, no gate.

### minor 4. The choice chip asks one question and the lesson answers another

`LET IN, OR CHECK FIRST?` names two of the four buttons, the pointer comes to rest on the right one, and then the lesson card answers with a sentence about someone you do not recognise. v26 also has no cue: it says what to ask, never when. The colleague card's own subject, no badge, is the cue.

- Replacement choice chip: **`NO BADGE. LET THEM IN?`** (22). On-screen text, no gate. The item on screen is "Staff member back from leave, no badge" (def `:453`), so the chip is true of it, and "Ask: can I help you find someone?" follows as the answer.
- Considered and not recommended: putting the cue in the voice, "Don't know them? Ask: can I help you find someone? Then walk them to reception." 15 words, 3 stops, gate 8.55 s. It needs an 8.95 s card.

A smaller point that needs no change: the blue card says "You run the front desk" and the lesson says "walk them to reception". The line is the Monday card's advice to all staff (att `:734`, def `:573`), which is the viewer's real seat, so it reads correctly once the choice chip sets up the cue.

### minor 5. The kit dialog on screen is longer than the beat table says

Beat 5 quotes the dialog as "Put the hi-vis on? In it you pass for a delivery, and staff may let you follow them through the studio door." The text at att `:2025` has a sentence before that and one after: "The hi-vis and the letter are in your kit now." and "You can leave it off and put it on from your kit later." That is 44 words on screen for 3.3 s, with "kit" twice (T8) and "the letter" (owner question 6). Nobody will read it at that length, so the chip and v21 carry the beat. The risk is small.

- Replacement, for row 4 of the script's episode-text table: the dialog becomes **"Put the hi-vis on? In it you pass for a delivery, and staff may let you follow them through the studio door."** (22 words). It is on-screen game text, so no VO gate applies.
- Without the episode change: frame `kit_a` at 3 / 1.6875 / 3 on the middle sentence if its lines fit a 640 x 360 source window, and correct the beat-table quote either way.

### minor 6. The guard says yes, then the panel says nobody had to

In the hero shot Yusuf says "Delivery? Studio's straight through." (att `:2329`). The next picture reads "The door held, so nobody had to say yes." (att `:700`). A viewer hears a yes and then reads that there wasn't one. Yusuf's line is worth keeping: it is the proof that the hi-vis worked.

- No change to the trailer. Add a row to the episode-text table asking for the flip line to become **"The door held, and nobody checked."** (6 words, on-screen text, no gate), which matches Jo's "Nobody checked." (att `:1922`). If the episode changes before `t21r` is recorded, the take picks it up.

### minor 7. "Gate" on the card, "door" everywhere else

The tailgater card says "at the gate" in its title and its stage direction (def `:225`, `:238`). The trailer's voice, chips and first half all say "door". The chip `THE SAME TRICK, YOUR DESK` covers the join well enough for this cut.

- No change to the trailer. Add an episode-text row: callerId **"A visitor at the door, no badge"** (7 words, on-screen text, no gate) and "slips in behind a badge-holder at the door". Lorna's voiced "at the gate" lines (`ink/lorna_easton.ink:37`, defend `:24` and `:27`) would then need a re-voice, so this is the owner's call.

## Truth check

Every claim was opened at its cited line on this branch.

| Item | Script's citation | Found |
|---|---|---|
| v20 definition | att `:259`, def `:105` | Yes, word for word |
| v2, attacker's half | att `:5`, aim `:35` | Yes. Tasks at att `:45`–`:58` mark the hi-vis and "get through the studio door: follow staff in, or have the desk let you through" as optional |
| v21 | att `:5`, `:2025` | Yes. Dialog text is longer than quoted (minor 5) |
| v22, v23 | gate att `:2124`–`:2133`, Jun's route `:1837`–`:1870`, bark `:1882`, `ca12_tailgated` `:1346`–`:1352` | Yes. `holdMs` 2500, `playerMayPassIf` the hi-vis |
| Yusuf's line | att `:2329` | Yes; fires on entering the studio in the hi-vis when the desk has not said yes |
| Flip panel | att `:700`–`:701` | Yes, under the `ca12_tailgated` global |
| v24 | def `:251` | Yes, and the same line is at att `:378` |
| v25, same-trick card | def `:224`–`:238` | Yes |
| Choice card | def `:453`, `:478`, `:487` | Yes. Buttons are "Let them in", "Report", "Turn away", "Check first" (att `:331`–`:334`) |
| v26 | att `:734`, def `:573` | Yes. The source says "I'll walk you to reception"; the trailer's "Then walk them to reception" is a fair turn into the narrator's voice |
| Lorna | `ink/lorna_easton.ink:49` | Yes (attack folder's ink; she says it once the desk half is complete) |
| Chips | att `:431`, `:448`; def `:100`, `:150`, `:153`, `:495` | Yes, all three. The third fails S5 (Major 3) |
| Jo's bark and delay | att `:1918`–`:1922` | Yes, 2600 ms |

One compression to know about, which I do not count as a finding. In the game Jun only starts his loop after the learner has spoken to the desk and walked away (att `:1330`–`:1335`, `:1836`). The trailer shows the tailgate with no desk visit. Nothing the narrator says is false, the take reaches the state by the real path, and tailgating in the world needs no desk conversation, so T11 holds.

## Rules, pass or fail

| Rule | Result | Note |
|---|---|---|
| S1 | Pass | No bullets. Longest silent shot 3.5 s. The lesson card's words are all spoken |
| S2 | Pass | No listed word in VO, cards, chips or captions. v21, v22, v23 are imperatives. v24 leaves the attacker's voice (Major 2) |
| S3 | Pass | The learner puts on the hi-vis and walks through; the game records it (att `:1346`–`:1352`). The seat is real, and the cut gives it 28 s of 70 |
| S4 | Pass | One "The only" line, v28, the fixed wording, late |
| S5 | **Fail** | Chip 3 repeats the lesson (Major 3). Row present, three chips, all 28 or under, none spoken |
| S6 | Pass | The colleague with no badge is a hard item: letting in and turning away are both wrong (def `:478`, `:487`) |
| S7 | Pass | Tally, badge and buttons hidden on the same-trick card; no debrief |
| T1 | **Fail** | Majors 1 and 2 |
| T2 | Pass | One lesson, v26, the episode's own. Cue missing (minor 4) |
| T3 | Pass | One thread. The colleague card is a door decision, so it serves it |
| T4 | Pass | Follow a badge-holder in; "slips in behind a badge-holder" |
| T5, T10 | Not applicable | |
| T6 | Pass, weakly | minor 2 |
| T7 | Pass | Lorna's line is a statement that stands alone. "Pushy" is not set up by anything in the cut, but the line still reads, and v28 and v29 follow |
| T8 | Pass in the trailer's own text | "kit" is in the filmed dialog (minor 5) |
| T9 | Pass | The held door with a hi-vis walking through. No research or builder footage |
| T11 | Pass | See the truth check |
| W1–W7 | Pass | W4 line is v1; W3 string exact; no dashes in VO |
| M5, M9 | Pass on reading | Counts re-run for the replacement lines only. M3, M4, M10 and the hero-beat arithmetic are left to the timing review |

## Rubric (CA fun and USP), scored on what the trailer shows

The rubric was written for playtests, so each score is a proxy: what a viewer would see of that quality in 70 s. Bar: no zero, 26 of 39, accuracy at 3.

| # | Score | Evidence |
|---|---|---|
| F1 Early hook | 2 | A door opens at 0 s, but the first question ("who else gets through?") is not posed until 9 s, and v20 does not pose it (Major 1) |
| F2 Challenge | 2 | The choice shot holds a card where two of four answers are wrong for good reasons. Nothing else shows thinking |
| F3 Agency | 1 | One route shown, no button pressed, no outcome seen to change. The four buttons hint at it |
| F4 Living world | 3 | Three voiced staff in 70 s: "Morning, Yusuf.", "Delivery? Studio's straight through.", "Nobody's in trouble for slowing a pushy visitor down." |
| F5 Pace | 2 | 70.4 s and no dead beat in the first half; the 7.3 s lesson card is the slowest stretch |
| F6 Tell someone | 2 | "You put on a hi-vis and the guard waves you in" is a line people repeat. The cost that would make it worth repeating is missing (Major 2) |
| O1 Method shown | 3 | Three steps done on screen, each with its own imperative line: hi-vis, wait for a badge, walk in behind him |
| O2 Reasoning visible | 2 | The reason is on the flip panel only ("nobody had to say yes") and Yusuf's line shows the uniform working. The narrator never says why |
| O3 Into defence | 2 | A concrete action, said aloud. No cue in the voice (minor 4) |
| O4 Tone | 3 | No threat, nobody mocked; Yusuf is polite and fooled by a routine, and Lorna closes on no blame |
| A1 Correct | 3 | The definition, the 2.5 s held door, and "challenge politely, then escort" are standard practice and match the files |
| A2 Safe takeaway | 3 | Pattern level only: a hi-vis and a held door. No letter, no script to copy. Meets S2's note on A2 |
| P1 Practice or outcome | 1 | The trick comes back at the desk, but no verdict is pressed and no defender outcome is shown |
| **Total** | **29 / 39** | No zero; A1 and A2 at 3. With the three Majors fixed I would expect F1, F6 and O3 to reach 3 (32) |

Rubric usefulness, for the log in `tmp/handover/ac0/CA_RUBRIC_USEFULNESS.md` (not edited by this review):

| Item | Useful on a trailer? | Why |
|---|---|---|
| O1, O2, O3 | Yes | They split "shown", "explained" and "what to do", which is where this script is uneven |
| F6 | Yes | "What would a viewer repeat?" found the missing cost faster than T1's wording did |
| F3, P1 | Weak | A 70 s cut that hides verdicts (S7) cannot score above 1 or 2 on either; they punish the format |
| F5 | Weak | M10 fixes the length; only the longest-shot note carried information |

## Owner questions: recommendations

1. **One cut, the tailgate only.** Agree. It is the T3 fix, and the first half is stronger for it. Give the dropped desk attack a chip (Major 3).
2. **Delphine is not in the trailer.** Leave her out. "Leave the desk alone." would bring back the second idea and tell the viewer about something they have not seen. The compression is honest (see the truth check).
3. **Jo's earpiece line.** Leave it out. "Both" has no referent and Jo is the hired-tester framing that S2 keeps off screen. Use the new v24, and keep "Nobody checked." only as its reserve.
4. **Where the "The only..." line sits.** Keep it late. It clears its gate with 0.53 s, and it is unchanged by the 0.5 s shift. Speaking it across the chip row splits the viewer's attention a little, which is acceptable for a close card.
5. **The lesson on a card.** Keep the card for this round, with the chip change in minor 4 so the card answers a question. Do not put the narrator over Lorna. For R2, one picture is worth a look: after the desk half the full episode sends a visitor, Camila, to the studio door, and the learner can send her to reception (att `:1676`, `:1689`–`:1707`; Lorna's recap at `ink/lorna_easton.ink:39`). If that choice can be filmed with the lesson spoken over Camila walking to the desk, it replaces 7.3 s of text with the lesson being done. I did not find the wording of that choice's options, so it needs a scout before anyone plans on it.
6. **"The letter" in the hi-vis dialog.** Cropping is enough to record `t17r` now; the word is not on the S2 list and cannot be read in 3.3 s. Ask for the shorter dialog anyway (minor 5): it helps the game as well as the take.
7. **"Attacker" or "intruder".** Keep "attacker". It matches v28 and the cached v2. Vary the red card instead (minor 3).
8. **Cost line.** Neither option as written. Keep the voice on the cost and the panel on the reason, but change the line to "You're in, among the client plans." (Major 2). Reading the panel aloud would spend the voice on words already on screen.
9. **Voicing.** Hold until the timing review and R2 agree the lines. Then voice seven for this episode with the changed wordings (v20, v24, v25 and its reserve). I did not check whether v28 and v29 already exist for ca07 or ca10; `~/video-takes-local/ca07/vo` and `ca10/vo` have `Sulafat` and `Sulafat_v2` folders that were not opened.

## Not checked

- Timing beyond the gates of the replacement lines: beat-grid snap, the hero-beat arithmetic (Yusuf's clip ending 0.30 s before the cut, Jo's bark 0.03 s after it), and M10 after the snap.
- Any take, frame or audio file. Nothing is recorded for r4, and I did not open `t14_lorna_noblame` or the cached VO.
- The re-dressed lobby map, so I cannot say whether the waiting spot and the door fit one 960 x 540 window.
- The option wording of the Camila door choice (question 5).
- `delphine_reception.ink`, which this cut does not use.
- The script's own caption counts, apart from the lines replaced here.
