# ca07 trailer script r5: review R4, sell and truth

27 Nov 2026. Delta review of `docs/video/scripts/ca07_trailer_script_r5.md` (26bab67f8) against the R3 sell review (`ca07_trailer_script_r4_review_R3_sell.md`, c9cb0a02c), `docs/video/recipes/ca-trailer-rules.md` and the CA rubric (`tmp/handover/ac0/CA_FUN_USP_RUBRIC.md`). Scenario lines checked by grep only, at this branch's HEAD: att = `scenarios/ca07_voice_ceo/scenario.json.erb`, def = `scenarios/ca07_voice_ceo_defend/scenario.json.erb`, graham = `scenarios/_office_kit/ink/graham_whitfield_ambient.ink`. The script was not edited. No SecGen file opened.

**Count: 0 Blocker, 1 Major, 3 minor.**

Verdict: all seven R3 sell findings are fixed or validly answered, and the beat arithmetic holds (177 beats, 74.579 s; the 170-beat re-time forecast adds up). The fixed line, the CTA and UK English are right, and no audit or authorised-test framing reaches the viewer. One new truth problem came in with the R3 minor 3 fix: the chip `LATER, A LIVE CALL` calls Graham's call a second, separate call, and it is the same call the hook opens on.

## R3 sell findings

| R3 finding | Status | Check |
|---|---|---|
| Major 1, threat sentence over a still list | Fixed | Beat 3 spec: cursor onto "07700 900771 (not in your contacts)" at 2.0 s, mark `hover-cloned`, dry-run check, no drawn highlight (M15). The row exists (def `:136`). Beat 8 opens the same row. The new take is not recorded yet, so the hover is unproven until the dry run |
| Major 2, held stills after the voice | Validly answered | "Re-time after voicing (M17)" is a written six-step procedure with floors, spend order and edit-list record. It cannot be done before measured clips exist. The forecast adds up (12 freed, 5 spent, 170 beats, 71.630 s) |
| minor 1, 16-beat pick | Fixed | Lands 13, pick 16, per the R3 table. Beat sum rechecked: 177 |
| minor 2, probed close timing | Fixed | Block is `0.4 / 0.8 / 0.8 / 0.9 / 1.0` |
| minor 3, "mine's died" then "his own mobile" | Answered, but see Major 1 | The chip is loosened as asked, and the T3 note's claim that the voicemail and the call are separate attempts is true. The new wording says more than that |
| minor 4, pick chip | Fixed and true | `HIS VOICE. HIS NUMBER.` rests on att `:416` and `:421` (caller's number shows as Ravinder's saved mobile; voice built from recordings) and graham `:92`. It sets up v27 and graham `:32` |
| minor 5, unseen bad ending | Logged | Beat note plus owner question 7 |

## Truth, new and changed lines

| Line | True? | Checked against |
|---|---|---|
| Hook "Ravinder's on the line, from his mobile." | Yes | att `:1072`, exact |
| Office line and pick options and reply | Yes | att `:1079`; graham `:87`, `:89`, `:92`, exact |
| "There we are. Paid." (option) | Yes | graham `:94`, exact |
| Voicemail transcript line, number, "mine's died" | Yes | def `:133`, `:136`, `:146` |
| Email "Need this paid today", Ravinder's private address | Yes | def `:208`-`:216`; "I've left you a voicemail about it too" |
| Also inside chips | Yes | att `:406`-`:407`, def `:310`-`:311`, def `:105` (the genuine voicemail from the train) |
| Episode text changes table | Yes | att `:5`, `:358`, `:389`, `:563`, `:593`, `:598`, `:599`, `:1184`; def `:285`, `:298`. Each quoted text is present |
| `LATER, A LIVE CALL` as "a second, separate call" | No | Major 1 |
| "The defender's half shows ... a live call that Graham takes" | Partly | Major 1 |
| `YOUR TWO ANSWERS` | Partly | minor 1 |

## Findings

### Major 1. The "live call" is the hook's call, not a later one, and it belongs to the scammer's half (beat 10; T3, T11, S3)

Evidence. The hook bark (att `:1072`, "Ravinder's on the line, from his mobile.") fires when the learner's email goes out (`kit_ca07_out`, att `:1066`-`:1072`). The office question (att `:1079`, "Sounds just like him... Go ahead?") fires 5.5 s later from the same trigger chain and sits in the attack episode. The defend episode has no `ca07_call` (grep: the only `kit_ca07` there is `kit_ca07_host_said` at def `:64`). att `:416` tells the result as the attacker's: "The attacker had set the call up to show Ravinder's saved mobile". So the hook and beat 10 are one call, seconds apart in the game.

The script, though, says in beat 10 "a second, separate call", puts `LATER, A LIVE CALL` on it, and in "What this cut does" lists it as the third arrival in "the defender's half". A viewer who watched the hook (Graham, call on hold) will see a chip that says a new call has come, 40 s on and after the blue "Now it's your phone" card. T11 says no claim stronger than the episode, and the chip is one. The R3 minor 3 problem (voicemail "phone's died" against the live call's own mobile) was real, but the voicemail and the call being separate attempts does not make the call "later than the email".

Fix. Keep the order and the cut; change the label and the prose.
1. Beat 10 chip: `THE CALL ON HOLD` (16 characters, 4 words, reads in about 2 s on 7.163 s). It pays off the hook, which is T7, and it does not claim the call is new.
2. "What this cut does": say the defender's half shows two arrivals (voicemail, email) and then Graham, whose call has been on hold since the opening.
3. Beat 10 "how it serves": replace "a second, separate call" with "the call from the opening, now with a question". Re-word the T3 paragraph the same way, and the "Closed:" line and the R3 minor 3 disposition.
4. Chips run `A VOICEMAIL`, `THEN AN EMAIL`, `THE CALL ON HOLD`. No voiced line changes, no beat changes.
5. Do not add a line saying the player "answers Graham as the defender". The blue card sits before a pick that the episode runs during the scammer half's step-away; the VO never claims otherwise, so leave the structure alone. If the owner would rather have it true to the game's order, the alternative is to move beats 10 and 11 to between beats 6 and 7. It would put the attacker's email and its landing next to the call it backs (a better attacker story, O1 and O2) but breaks the lesson following Graham's reply and re-opens all timing; do not do it in this round.

### minor 1. `YOUR TWO ANSWERS` leaves out the third option (beat 11, 16:9 inset)

graham `:98` has `[Say nothing]`, which the script hides on purpose. A label that says "two" is a count the episode does not hold, and "answers" is near game furniture (T8). Fix: label `YOUR CALL` (9 characters; the double meaning with the phone is free). It also reads with the chip `HIS VOICE. HIS NUMBER.` rather than repeating "your".

### minor 2. The first 16 s show the target's side, then the scammer gets 12.6 s

Hook (Graham), then the finance phone's list, then the scammer's seat from 16.0 s; the attacker footage is beats 4 to 6 (email compose, then the reply), 12.6 s of 74.6. The fixed line says "attacker first" and the pitch of the course is the attacker's view (S2). It passes, because v21 names the seat and v4/v23 are in the scammer's terms, and the order of shots matches the order in the episode. It is thin for rubric O1. Fix: no change now; if the re-time frees beats, the first spare beat after the pick's goes to build (already planned: 10 to 11) and the second to lands. Owner question 8 below.

### minor 3. Owner question 7: say yes now, not "decide later"

The wrong pick costs one second-take and 7 beats; it is the only moment the trailer shows a loss (graham `:94`, "There we are. Paid.", then att `:421` "moved on within minutes"). Without it the pick has no stakes (F3, P1). The re-time already forecasts 7 beats free (12 freed, 5 spent) and lands on 177. Fix: change the default to "yes, record the second pick take with the first batch; decide in the re-time whether it fits". It costs only a take, not voicing.

## Owner questions: recommendations

| # | Question | Recommendation |
|---|---|---|
| 1 | Shipped finals | Default. Replace in one step |
| 2 | Seat word | Default (keep both) |
| 3 | Pick chip | In, true (att `:416`, `:421`) |
| 4 | "Also inside" first chip | Keep "If you can't reach them" |
| 5 | v25 wording | Keep. The name makes the voicemail personal |
| 6 | Audible cloned voice | Not for this cut. Backlog is right |
| 7 | Wrong pick's cost | Yes, record it (minor 3) |
| 8 | New: first-seat balance | Leave as is; revisit after the re-time (minor 2) |

## Sell and rules, brief

| Rule | Result |
|---|---|
| S1 | Pass. Longest shot with no voice is the office beat, and Graham speaks through it |
| S2 | Pass. No audit, authorised, scope, red team or exercise wording in VO, cards, chips or captions. The only hits are in the "Episode text changes requested" table, which quotes the episode |
| S3 | Pass. The learner writes and sends the email (att `:500`-`:556`) |
| S4, W3 | Pass. Fixed line exact in v-table, caption and card; CTA "Learn on Hacktivity.co.uk" exact on the plate and as the last spoken words |
| S6 | Pass. The wrong answer is readable at 32 px and the cursor rests on it |
| T3, T11 | Fail on the chip, see Major 1 |
| T7 | Pass, and better after Major 1's fix |
| M rules | No lint-level fault found in the cited blocks. Close timing is the probed one |

## Rubric (script as a pitch of the episode)

| Item | Score | Evidence |
|---|---|---|
| F1 hook | 3 | A boss's call on hold in the first 2.9 s |
| F3 choice | 2 | One pick with the tempting wrong answer shown; the wrong consequence waits on question 7 |
| F4 characters | 2 | Graham, Ravinder, Tom named; Tom's reply quoted |
| O1 method shown | 2 | The email is shown; the cloning is told, not shown |
| O2 reasoning visible | 2 | v4 and v23 give the scammer's aim and ask; "keep it quiet" is the tell |
| O3 transfer | 3 | v27 "Ring back on a number you already hold" and Graham's reply |
| O4 tone | 3 | No blame; "Sounds just like him" is sympathetic |
| A1 accuracy | 2 | Everything true except the chip (Major 1) |
| A2 safe takeaway | 3 | One principle, an action, no absolute |
| P1 see it play out | 2 | Good path only; question 7 adds the loss |

### Rubric usefulness

| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| F1 hook | yes | Pointed to the hook's 2.9 s; it also exposed that the hook's call is the same as beat 10 |
| F3 choice | yes | Showed the missing consequence and justified question 7 |
| F4 characters | partly | Covered by naming; no trailer-specific test |
| O1 method shown | yes | Found the thin attacker footage (minor 2) |
| O2 reasoning visible | partly | Fits v23 only |
| O3 transfer | yes | The lesson plus the pick lines |
| O4 tone | partly | Nothing at risk in this script |
| A1 accuracy | yes | Led to the cross-file check behind Major 1 |
| A2 safe takeaway | partly | No absolutes found |
| P1 see it play out | yes | Backed question 7 |
| F2, F5, F6 | no | Episode play measures; not applicable to a script |
