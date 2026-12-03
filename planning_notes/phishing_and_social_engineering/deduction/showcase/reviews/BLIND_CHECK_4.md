# Blind check 4: SC1, SC3, SC6 (3 Dec 2026)

Blind playtest, one pass each, in order SC1 "The Last Course" (game 1595), SC3 "Hot Desk" (game 1604), SC6 "Brightwater Optics" (game 1607). Keyless server on :3098 from the /data/be-deduction worktree (head 72a0246b3), headless. Only the build brief and the playtest skill were read; no scenario folders, inks, plans or earlier reports. Question answered: can a first-time player solve each case (solvability and feel). Logs and verify output are in /data/tmp/scratch/ded-bl4/ (sc1-, sc3-, sc6-session.jsonl, *-verify.txt). All three verify-run.rb runs show progress recorded, score 100, "deduction closed true, finished true". No flags in any of the three, so the earned-secrets table is only door codes, all earned in game before use (see each section). Disk stayed above 800 MB free on /data before each game (914, 902, 902 MB at the checks).

## Summary

| Case | My call | Confidence | Debrief |
| --- | --- | --- | --- |
| SC1 | Rufus Thorne is the poisoner; Ada, Mira, Lark cleared | about 85% (11 of 12 clues; the last was inferred) | Agreed: every call matched, 1 of 1 and 3 rightly cleared |
| SC3 | Dario Pike is the Collector; the other three not agents | about 90% (12 of 12 clues) | Agreed: right call, all rightly cleared |
| SC6 | Refer Callum Reyes; no further action on Joss, Fern, Ollie | about 95% (8 of 8) | Agreed: every call matched |

No blockers. Four small findings (below).

## SC1 The Last Course

(a) Calls. Poisoner: Rufus Thorne; cleared Ada, Mira, Lark. Dace was already "in the drive" when I called. Debrief agreed and explained each one, including the reasoning for the clue I never found.

Route (about 7 minutes): Mrs Ashdown (asked all three questions, then thanked her and got the library desk key), Rufus, Ada, Cook, Doctor, coffee slip, library desk (will), briefcase and vanity case with the desk key, study keypad (code 1847 from Dace's phone call), study log, sticky note (tablet PIN), tablet, last letter.

Earned secrets: study code 1847 (Dace's phone, before the door), tablet PIN 0614 (sticky note in the study, before the tablet), desk key (Mrs Ashdown, for being kind). All earned.

(b) Board. It helped me think and, in one place, nearly did it for me. The profile (three conditions) sits at the top from the start, and the "clue counts" block shows how many of each kind exist ("in the corridor: 2, seen elsewhere: 2"). With 11 of 12 found, Rufus was the only guest with a code, a motive and no alibi, and the counts made "Rufus must be the second one in the corridor" a one-step deduction. I did not need the last clue. That felt fair but a little easy: the counts are what do the thinking, not the clues. The "You could settle 4 more of them now" nudge is gentle and useful.

(c) Moments. Smart: the keypad log says codes record credentials, not people, so Ada (heir, caught on the landing) is cleared by having no code; it felt like the case's real turn. Tempted: Ada looks guilty (heir, landing, instant print). Stuck: never, but one moment of doubt over Rufus's missing "where at nine".

(d) Rig. (1) The study code comes from the inspector's phone call rather than from the world, which is a clean hand-off but a bit of a gift. (2) The keypad log's text, "Noted: already in your case file", and the toast "Noted: 4 clues from..." make the board feel automatic. (3) Dace's phone hints ("A second look finds what the first one skipped", "If he left a PIN on a sticky note...") are a hint line, not a rig, but the sticky-note one is very direct. (4) Rufus's three dialogue replies never give a place, so the player cannot get his whereabouts by asking; "ask the gadgets" is the only route, and the gadgets do not have it. That is the intended hole, and the debrief owns it ("both were found elsewhere, so Rufus Thorne could not have one"), but a first-timer who wants the 12th clue will hunt for it for a while.

(e) Best: Mrs Ashdown's key for thanking her; the will reading "my thanks and nothing more" for Mira and Lark; the debrief paragraph "A door code records a credential, not a person". Worst: the second, slower pass on Rufus's "where were you" gives the same lines again; and the case-file two-step ("Name the poisoner", then "Give Dace the names") is clear but the second screen is easy to miss in a headless read.

## SC3 Hot Desk

(a) Calls. Dario Pike is the Collector. Wren, Mabel and Ezra not agents. 12 of 12 clues. Debrief agreed and added that Dario's favour (the charger box) was the drop parcel itself.

Earned secrets: locker room code 4417 (given by Wren, and by Dario, in conversation, before I used it); IT cupboard pass (see below); master key (IT cupboard hook) for the reception drawer. All earned.

(b) Board. The board did a lot of the thinking: it lists the clue counts for every category ("Posts as the drop handle: 2 in this case") before any are found, so the shape of the answer (two near the shelf with handle, two who signed) was clear early. What I still had to do was get each person's cell filled: the forum "Sent from" lines had to be clicked to be noted, the admin console, the parcel book. It was a good mix of "the board tells you what to find" and "you go and find it".

(c) Moments. Smart: noticing that two members signed for the parcel and two post as the handle, and only one person is both. Tempted: after the first conversations, Wren and Dario each ask for a favour a short while later (the NPCs only offer it on the second visit). I fetched both the keycard and the charger from the locker room (code 4417). When I tried to hand Wren her keycard, the game stopped me with "Have you checked Wren Halloway? Hand it over and you'll see everything about Wren Halloway. If Wren Halloway is the Collector, this helps the drop. Hand it over now?" with "Not yet" or "Hand it over. I can't take this back". I chose "Not yet" and never handed anything over. Stuck: for a few minutes on how to open the IT cupboard (see below).

Favour: yes, it tempted me, mainly because it is the only visible route to an item I wanted. The prompt that asks whether I have checked the person first is a strong, honest warning, and it made me do the checking I would otherwise have skipped.

Locked cupboard: the door needs an RFID card. I first tried the "Spare keycard" from lost property on it (the card is tagged "Reception: return me"); it did not work. I then found I had a "Temporary IT pass" in my inventory that I had not knowingly been given, and it opened the door, after which the console and master key were free. I checked nobody about the pass; I did not use the open front-desk login. So: before I used any shortcut I did check people (Mabel's "Wren was out Tuesday" line cleared her, the parcel book cleared her for me too).

(d) Rig. The big one: I do not know where the Temporary IT pass came from. The log shows it in my inventory the moment I opened Wren's conversation holding the spare keycard (session log seq 305); no line of dialogue gave it, and the toast ("Picked up Temporary IT pass") only showed when I used the door. A first-timer would think they had found a free key. Also: Wren's login is "always open on the front desk PC" and the "master key's on the IT cupboard hook" are said in several NPC lines, and Dario's "Not that I've touched it this week" is a flag-waving lie that gives the answer away to anyone who notices an unprompted denial. The favour prompt itself ("this helps the drop") is also close to a stated answer to anyone who knows the profile: if the game warns that handing it over helps the drop for a given person, the player learns the guilty person only by being warned about the wrong one. I saw it for Wren (not guilty) with the same wording, so it does not give the answer away, which is good; I did not test Dario's version.

(e) Best: the closing note, "And the parcel was in your bag the whole time"; the "Have you checked?" prompt; the forum with shared logins. Worst: the unexplained IT pass; the clicking of "Sent from" lines in the forum to note them (I would not have known to click them; the "Add to notes" line at the end of the page hints it, but I only found the notes were captured by reading the toast text).

## SC6 Brightwater Optics

(a) Calls. Refer Callum Reyes (personal phone not enrolled, sent design files to personal webmail); no further action on Joss (phone but no files), Fern (managed laptop; the files went to the client under the signed contract) and Ollie. Confidence high, because all 8 clues were found. Debrief agreed on all four.

Earned secrets: HR office keys and IT room keys came from Dr Hale-Okoro after I answered the stop-rule question ("Stop and call you") and signed the rules; I used them after. All earned.

(b) Board. The board shows the profile and the clue counts first. This one let the board do the thinking more than the other two: with 8 of 8 clues found each person has exactly the facts that match or miss the profile. The thinking that was left was in the concern form (which facts to send and whether to add a conclusion), and the "Fern sends to the client under contract" decoy, which the contract board on the HR pinboard resolves.

(c) Moments. Smart: the contract board turning "Fern sent files outside" from a red flag into an authorised routine, and the concern form telling me to leave the conclusion out and let HR reach it. Tempted: "Anyone who opened the pack is a risk" is a ready-made wrong conclusion on the concern form; I did not pick it. Stuck: never for long. I misread the mail client "Done" button at first (below).

Concern form: it felt fair. Facts first, an optional conclusion, and the feedback explained itself ("Your facts are what matter here. Leave the conclusion out"). It let me pick the conclusion and told me why that was weaker, rather than rejecting me. It also offered Fern's gateway fact as an option, which is a true fact, not a trap.

"Done" and the close: mixed. The concern form's "Done" appeared after "Check my report" passed, and it closed the form and fired the task. The mail client's "Done" after sending did not close the window (the reply arrived in the inbox and I had to use ×), so I thought it had failed; it just dismissed the sent panel. The access review form was the least obvious: "Send to HR" gave "Review recorded" (a dead button), but nothing was actually sent until I closed the window with ×, which raised "Send the review to HR?" and then I had to click "Send it". A first-timer could easily believe the review was done after "Review recorded" and walk away, losing the referral calls. The first "Send to HR" does not record the review; the close does. This is the one finding I would fix first.

(d) Rig. HaX's phone auto-opens on events and sits over the game; the "Send HR your referrals" menu arrives on its own and is easy to answer wrongly (it asks twice, with an "Are you sure" step, which is good). The noticeboard's "Post to the team" is sent for you by the dialog text ("Nobody is in trouble"), which is good, but it is also a script the player does not write. The debrief's opening for Joss ("The whole team was told the same day...") is a nice touch, not a rig.

(e) Best: the rules-of-engagement scene and its stop-rule question; the contract board; the concern form's "leave the conclusion out". Worst: the review form's two-step ending; HaX's phone popping over other screens.

## Findings

| # | Severity | Finding | Where |
| --- | --- | --- | --- |
| F1 | minor | SC6 review form: "Send to HR" shows "Review recorded" but nothing is sent until the window is closed and "Send it" is chosen; a player can leave after the first and lose the calls. | game 1607, session log seq near the review step |
| F2 | minor | SC3: a "Temporary IT pass" enters the inventory when a conversation with Wren opens (holding her spare keycard), with no line of dialogue and no toast until used. | game 1604, sc3-session.jsonl seq 305 |
| F3 | minor | SC6: the mail client's "Done" leaves the window open (the reply arrives behind it); the concern form's "Done" closes it. Inconsistent. | game 1607 |
| F4 | minor | SC1: Rufus's "where at nine" clue cannot be found by asking or searching; the board's counts and the debrief carry it. Players who want 12 of 12 will hunt. | game 1595 |

0 blockers, 0 majors, 4 minors.

## Notes on method

The harness's `converse` helper loops on hub conversations; some of the repeated transcript lines in the logs are the helper, not the game. SC3 NPC options and the SC6 radios (review form) were driven through the DOM (a visible control click), because the review form's radios are not in the bridge's control list. No hidden mechanics were discovered by inspecting the DOM.

## Fixes (3 Dec 2026)

| # | Cause found | Fix | Proof |
|---|---|---|---|
| F1 | The confirm did open on the same click: `trig_fired:t_sc6_review_done` is in the log at seq 391, before the close. The test bridge's `getState().blockingUi` is only filled for the ending question while a minigame is open (`test-bridge/state.js`, the `mg` branch), so the confirm drawn over the review form read as `blockingUi: null` until the form was closed (seq 397 against 401). The game was right; the harness could not see it, and the blind player closed the form first. No game change. | `state.js` gains `gameConfirmOverlayUi()`; with a minigame open `blockingUi` now reports an open `.game-confirm-overlay` with its buttons ("Send it", "Not yet"). `dismissBlockingUi` already reached it. | `test-bridge-confirm-over-minigame.test.mjs`; the existing `confirm-over-form.test.mjs` (confirm on top of the open form) and the `bridge-sc6` step at the submit still hold. |
| F2 | The pass is given by a timer (`sc3_it_pass_timer`) with no message of its own; the only line is HaX's phone message, sent 1.5 s after `sc3_it_pass_sent`, which the blind player did not see (they were in a conversation at seq 305). | The timer now also runs a `hint` toast titled "Temporary IT pass": "Building IT have sent you a Temporary IT pass. It opens the IT cupboard, and it is in your kit." HaX's phone line is unchanged. | Validator `--strict-social`, 0 errors. |
| F3 | Shared engine: `mail-client-minigame.js _showChecklist`. After a landing, "Done" closes the composer and returns to the inbox by design (A11). | New opt-in `social.mailClient.doneClosesClient` (default false, schema entry added); SC6 sets it, so "Done" also leaves the client, as the concern form's Done leaves its window. Every other scenario is unchanged. | New test in `social-mail-episode-options.test.mjs` (on and off). |
| F4 | By design (SC1 case sheet R1/M1, §5 row `sc1_partner_at_nine`): Thorne's place at nine is the one clue only the counts deduce; Dace gives it after the call. Rufus's guarded line ("You'd know better than me") sent players to the gadgets, which do not have him. | Rufus's second line now reads "Nothing I know of has me down at nine." (no record; Lark's parity line still points at the album). The debrief gains a right-call note for Thorne: nobody could show him at nine; two guests were seen elsewhere and two had to be in the corridor. | Ink compiled, dialoguelint, inkcheck, loopcheck clean; validator `--strict-social` 0 errors. |

Bridges to re-run: `bridge-sc6` (and `-quick`, `-noreferral`, `-overlap`, `-uncalled`, `-reload`: mail client and review step), `bridge-sc3-*` (the pass timer now toasts), `bridge-sc1-board` (Thorne's line and debrief note). The edits are small and no bridge assert reads the changed lines, but none was run here (no live games).
