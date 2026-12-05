# ca03 "Help-desk reset": plan review R2

Reviewed: `ca03_PLAN.md` (R1 text), read cold. Code opened at every cited file:line on branch `video/ca-trailers-15-01`. Sibling plans read for mechanic overlap: ca08, ca11, ca16, ca17. Nothing was run; these are reading findings.

`M/` is `public/break_escape/js/minigames/`, `S` is `scenarios/ca03_helpdesk_reset/scenario.json.erb`.

Counts: 1 Blocker, 8 Major, 10 minor.

## Verdict

The idea is right and it is the best attacker moment this episode has had: a voiced call where you do not know the answers and look them up while the agent waits. The plan as written cannot be built the way section 7 describes, because it removes the two things the call's result and the flip are made from. Fixing that also shrinks engine part C a good deal, since most of what C asks for already exists under other names. The prompt table and the ring-back both need accuracy repairs before a practitioner would sign them.

## The four unchecked items

1. **What writes `pretext_<callId>_outcome`.** `finalisePretext` in `M/person-chat/person-chat-pretext.js:421-449`, reached from the phone through `_finishPretextCall` and `_leavePretextCall` (`M/phone-chat/phone-chat-minigame.js:1970-1988`). The value comes from `outcomeFor` (`:408-412`): `reported`, else `got_it` when an ask was granted through the `pretext_ask` external, else `walked_away`. The ink never sets it. The session only exists when the call is opened with `pretextCallId` (`attachPretext`, `:676-679`). The prep card does not write it, so dropping the card is safe; dropping the line tables is not (B1).
2. **Can `PhoneCallVoice` be driven from the triage card.** Yes on the client. The class (`M/phone-chat/phone-call-voice.js:158-212`) takes a `TTSManager` and exposes `speak(speakerId, text)`; its one import is `phone-chat-speaker.js`. The catch is on the server: `/tts` only voices a line it can find for that NPC in the scenario (`app/services/break_escape/tts_line_resolver.rb:45-69`, `tts_line_extractor.rb:469-480`), and the triage scene has no TTS today (no reference in `M/inbox-triage/`). See M3.
3. **Is TTS cached per scenario.** Yes: `CACHE_DIR/{scenario_name}/{hash}.mp3` (`app/services/break_escape/tts_service.rb:198-217`, `:275-277`), and `tts_cache/ca03_helpdesk_reset` and `tts_cache/ca03_helpdesk_reset_defend` are separate folders. The twin's five repeats are real clips. The 28 estimate stands.
4. **Hold-music asset.** None. `public/break_escape/assets/sounds/` has `phone_ringtone`, `phone_vibrate`, `desk_phone_ring` and `distant_phone` and nothing for hold. The ring-back tone is synthesised with Web Audio (`M/phone-chat/phone-dial.js:35`), and a hold tone could be made the same way with no asset and no owner cost.

## Engine claims, checked

| Claim in the plan | Found |
|---|---|
| Every prompt combination works (`authenticator-minigame.js:12-17`) | True. `_confirmChoice` always appends an approve event (`:374`) |
| Runner forwards `choice` whole (`episode-model.js:716-726`) | True, at `:715-721` |
| Ring back is already a verdict (`triage-kinds.js:162`) | True |
| Per-verdict progress saved (`inbox-triage-minigame.js:1009`) | True, `:1009-1013` |
| `startRingback` at `phone-dial.js:35`, no imports | True. The file also has ring-out and "No answer" timings (`:13-15`) |
| Phone is a plain `MinigameScene` (`:38`) | True |
| Prep card starts the call with plain `startMinigame` (`:350-356`) | True |
| Runner returns by watching the outcome global (`:1610-1655`) | True. It completes `write` on any outcome and skips `mfa` unless the outcome is `got_it` (`:93-96`, `:1636-1653`). See M2 |
| Phone saves and restores a story mid-call (`:2247-2277`, ringer `:452-455`) | True, and there is more: a pretext session left open resumes on reopen and merges new `blanks` over the saved ones (`person-chat-pretext.js:697-711`), and the phone re-asserts them on the restored story (`phone-chat-minigame.js:696-712`). See M1 |
| Manager reads `params.suspended` (`minigame-manager.js:69-76`) | True, and it is not tied to `SocialOverlayScene`: any scene that sets the flag is paused without its `onComplete` (`:540-563`) and reopened through `returnTo` (`:630`) |
| `childLaunch` at `:741-742` | Off by three: the call branch is `:738-740` |
| Research pages at `S:532-599` | Those lines are `intelFacts`. The pages start at `S:600` |
| Stage order legal (`awareness.rb:262-275`) | True |

## Blocker

**B1. Replacing the line tables with ink pips removes the call's result and the flip.** Section 7 says the `pretextNpcs` line tables and thresholds (`S:487-529`, `S:721-867`) are "replaced by the three-pip call" and that "the call's ink must end by setting" the outcome. Neither works. The outcome is `got_it` only when `pretext_ask` grants an ask defined in those tables. Anything else makes the runner skip the prompt beat (`episode-runner-minigame.js:93-96`), so a player who wins the new call would be told their call missed. The flip is rebuilt from the session log of line ids and the `blanks`, read against `spec.lines` (`episode-model.js:937-968`); with no tables it shows an empty transcript and no claims. The fallback has the same hole, because the prep card it drops is what fills `blanks` today.

Fix: keep the tables, trimmed to the lines the new call uses, and keep `pretext_say` and `pretext_ask` in the ink. A looked-up answer becomes a blank. Wrong answers are then judged by the existing judge, the three "pips" are the three thresholds already authored (`wary`, `refuses`, `reports`), and outcome and flip need no change.

## Major

**M1. Part C is mis-scoped; most of it exists.** The plan invents a story save, a suspended marker and an ink-variable write. The manager already pauses any scene that sets `params.suspended` and reopens it through `returnTo`. Phone cleanup does not finalise the pretext session (`phone-chat-minigame.js:2204-2240`; finalising only happens in `closeConversation`). A reopen with `pretextCallId` and no `startKnot` resumes the open session and merges new blanks. So C is: one ink tag handler in the phone, an answer mode in the research pages, and a direct launch from the runner. That is medium work, and the risk moves to three things a proof must show: lines already heard are not spoken again on return, the dial animation does not replay, and the conversation-closed event the phone emits on teardown (`:2211`) fires no mapping.

On the fallback (short research, then answer choices in the call): it delivers the shorter length and the facts handled twice. It loses the one thing that makes ca03 unlike the eight research-then-compose episodes, which is not knowing the answer when the question lands. I put it at about half the fun for about a fifth of the cost. With C re-scoped, the gap in cost is two or three days against half a day, so C is worth a one-day proof with a hard stop. If the proof is not clean in a day, take the fallback and do not look back.

**M2. "The player rings again" is not supported.** The watcher completes the `write` stage on the first outcome of any kind. A call that ends on the third miss sends the player to the flip with "your call didn't get through" and no prompt beat. The plan's restart, with the call resuming "at the question they missed", needs runner work it does not list, and a desk that remembers where a failed caller got to is not how desks behave. Real callers do ring again, and nothing links the two calls. Design it that way: a fresh call, and a runner panel that offers "Ring again" or "Carry on".

**M3. Voice in the call card needs server work and NPC records.** Gordon and the caller have no NPC record, so `/tts` has no voice for them. The extractor has no source for lines inside a triage call, so the batch would not generate them and the endpoint would refuse them. The plan's "small clip player for pre-generated lines" has nothing to fetch from: clips are served by `/tts`, keyed on speaker and text. Needed: two voice-bearing records in both scenarios that do not show up as phone contacts, a new extractor source with a Ruby test, and `phone-call-voice.js` plus `phone-chat-speaker.js` in the harness copy lists.

**M4. The prompt table has three accuracy problems.**
- "Denied and reported" can be "tried again straight away". A report gets the password reset (the episode's own `reportReply` says so, `S:176`), so the attacker is out. Letting the retry through teaches that reporting does nothing, against lesson 3.
- The password was reset mid-morning. Prompts at 22:40 or 02:14 assume Gordon has not tried to sign in all day and found his own password refused. The scene needs one sentence that makes the window honest.
- The evening and night rows are identical and six of nine cells win, so the timing pick has two real values and the count pick matters in three cells. Two or three prompts to a sleeping man would more likely be slept through than tapped.

Also for Part A: Close is locked while `approvedAt === null` (`authenticator-minigame.js:449`), so a denied run has no exit unless the lock is moved to "outcome shown".

**M5. Overlap with ca11, and a false uniqueness claim.** ca11's attacker moment is "Ring Payroll": three calls, knock-backs that reveal what the desk wants, answers taken from a document. ca03 has three pips, "That's not what I have here", answers taken from web pages. "The only episode where the player places a phone call" is untrue across this plan set. What ca11 cannot do is the voiced live conversation, the hold, and the ring-back dodge; ca03 should lean on those, drop the claim, and not present itself as three attempts. The prompt beat and ca16's reply watch both show items arriving on a clock. ca03's is pick-then-watch with no countdown and should stay that way; the hold must not gain a timer either.

**M6. The look-up is too easy to carry F2.** The pages hold five facts (`S:532-599`) and no decoys. "Who is your manager" has exactly one candidate sentence. The plan scores F2 at 3 for what is a two-click task. Three decoys would make it a reading task: a former head of Claims in an old news item, another speaker's staff reference on the same programme, an out-of-date team on the social profile.

**M7. Leila becomes the weak link.** She offers the ring-back and is talked out of it. That is a person failing, which the rubric's O2 and O4 ask us to avoid ("not 'they were stupid'"), and the plan's own O4 line says the checks were the weak part. Today's ink is worse: she says the callback "is how I confirm it's really you" (`leila_servicedesk.ink:98`) and then resets anyway. Make it the procedure: at Quayholt the ring-back is a courtesy the agent may offer, not a step she must take. The defend half then turns it into a rule, which is the lesson.

**M8. Ringing the attacker's number scores as correct.** The verdict is Ring back whichever number is rung, so a learner who rings the number the caller gave gets full marks for the exact mistake the episode is about. A line on the result card does not balance that. At least show it amber, record the first pick in its own global, and let the learner ring the directory number straight after. Whether it should cost the point is the owner's call.

## Minor

- m1. Pointer drift: `S:532-599` (facts, not pages), `episode-model.js:741-742` (call branch is `:738-740`), `:716-726` (`:715-721`).
- m2. Framing phrases missed: `mission.json:3` in both scenarios ("authorised exercise", and "for IT service desk staff", which contradicts a general audience), `darren_price.ink:47` ("research us"), the hints at `S:863-867` ("before you call").
- m3. The staff number is a line of text on the events page today (`S` block `blk_conf_bio`). A "badge photo" would be new art. Keep it as text.
- m4. Hold music need not be an owner item: synthesise it.
- m5. Stage timings add up to 11.5 minutes before the step-away, and the ring-backs add about a minute to the queue. Honest total is 13 to 14. The rubric's F5 anchor for a 3 is 15 to 20, so 2 is the right score.
- m6. The third call (Marcus Hale, `S:382` onward) gets no callback block, so Ring back behaves differently on one card in three.
- m7. No case where the number on file does not answer. A desk line that rings out before the mobile connects costs nothing in voice and shows the check takes persistence.
- m8. "Two plainly labelled buttons" makes the pick a formality and counts as a prompt under P1. Put the numbers on the buttons with the source in small print.
- m9. Self-scores are generous: F3 counts "nine prompt outcomes" where there are three kinds; A1 at 2 with the retry-after-report in place.
- m10. Risks section does not mention the player_state size of the new records. They are small and fixed, and the plan should say so.

## Rubric, plan as reviewed (estimates from the text, no playtest)

| | Score | Evidence |
|---|---|---|
| F1 hook | 3 | Call inside the first minute |
| F2 challenge | 2 | Five facts, no decoys; number pick is a formality |
| F3 agency | 2 | Two excuses change Leila's reply; prompt picks collapse to three kinds, two rows the same |
| F4 world | 3 | Leila, Gordon, the caller, all voiced |
| F5 pace | 2 | 13 to 14 minutes |
| F6 replay | 2 | Unproven |
| O1 method shown | 3 | Look up, answer, dodge, time the prompts |
| O2 reasoning | 2 | Works because Leila gives way on her own offer |
| O3 transfer | 3 | "Ring back on the number I hold" |
| O4 tone | 2 | Same cause as O2 |
| A1 correct | 1 | Retry after a report; lockout timeline; slept-through case |
| A2 safe | 2 | Pattern level |
| P1 practice | 2 | Rings and hears who answers, but labelled so the choice is prompted, and the wrong number scores right |

Total 29 of 39 (the plan claims 35). No item at 0. A1 is below the release bar until M4 is fixed and read by a practitioner.

## Cost against value

- Part A (prompt results): small, and it turns a no-lose pick into a puzzle. Do it.
- Part B (ring-back in the card): medium once M3's server work is counted. It is the prevention the owner's brief asks for, in the full episode and the twin. Do it.
- Part C (open-book call): medium after M1, with a one-day proof. Do the proof; fall back if it is not clean.
- 28 clips and two voices are in proportion.
