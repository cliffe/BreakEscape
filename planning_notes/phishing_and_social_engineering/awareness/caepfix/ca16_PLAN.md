# ca16 Insider risk: episode plan (R1)

Scope: `scenarios/ca16_insider_risk/` (full) and `scenarios/ca16_insider_risk_defend/` (twin). Plan only; nothing is built.

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `S` = `scenarios/ca16_insider_risk/scenario.json.erb`; `INK` = `scenarios/ca16_insider_risk/ink/anjali_rao.ink`; `TS` = `docs/video/scripts/ca16_trailer_script_r2.md`.

Constraint: a trailer is approved and in production from the present episode (`TS`). This plan leaves the choice stage, the concern form, the inbox and Niamh's beat exactly as they are. Section 7 lists what the trailer shows and the three things this plan does change.

## 1. The lesson

What the player should be able to say afterwards: "My login is my name on the record. An offer gets reported without a reply, because any reply tells them I might say yes. I pass on what I saw, not who I think did it."

The episode already defines insider risk as harm from people who have access, by accident, by careless favour or on purpose. This plan uses those three words as the thread from start to finish.

## 2. Why the present episode needs a new shape

It runs five choices that nothing connects (`S:453-542`), two different people ask for a login (Reuben on a card, Niamh in the room), and the brief promises "a couple of calls" and "sign-in prompts" (`S:146`) the inbox does not hold. The player never sees where the outside offer comes from or why a reply matters, though the flip says "the same message had gone to several people; the one who reported it warned everyone" (`S:668`).

## 3. The attacker moment: "Who writes back?"

Framing on screen: "That offer came from someone. Take their seat for a minute and see what they were waiting for." Never a test or audit.

Placement: after the flip, before the concern form. The player has just read where a reply led; now they sit at the other end of the same message.

Mechanic: **reply watch** (new, section 6). The player is the contact behind the handle "Opportunities".

1. One button: send the offer to eight Quayholt staff. They are numbered, not named or described.
2. Replies arrive live over about forty seconds. Five stay silent. One writes "Not interested." One writes "Who is this?" One says nothing, and a banner appears: "Reported. Security has your handle. Blocked in 30 seconds." A countdown starts.
3. Before the clock runs out the player picks one person to write to again and one of three follow-ups: "Lend me your login for an hour", "Email me the client list", "Just tap Approve when your phone asks". These are the episode's own three requests.
4. Outcome. Chasing a silent person gets nothing. Chasing "Not interested" gets blocked sooner. Chasing "Who is this?" gets an answer whatever the follow-up, and the closing line is: "They only asked a question. That was all you needed. Whatever happens next is recorded under their name, not yours."
5. Last card: "One person reported it. Thirty seconds later you were blocked for all eight."

Why it is fun. Messages trickle in, a clock starts, and the player has to read three replies and commit. The surprise is that the curious reply, the one most players would send themselves, is the opening. About 90 seconds.

What it teaches. Why "reply to find out who's behind it" is the wrong move, and what one report does for everyone else. It asks the player to suspect nobody: the person who replied was curious, not crooked.

How it feeds the rest. The concern form that follows asks what was offered, where, and who it reached. The player has just seen it reach eight people. The debrief card "The report you built" gains one sentence saying so.

## 4. The prevention moment

All existing, all kept:

1. **Raise a concern** (concern form, `S:552-616`): facts, not a verdict.
2. **Inbox** (six rows, `S:141-430`): the same requests come back.
3. **Keep your login** (Niamh in the room after the kiosk, `S:1014`): the Reuben card's request, now from someone standing in front of you, with nothing prompting the answer.

Tidy-ups that carry the thread:

- Anjali's welcome gains one sentence before the kept lines: "Three ways it happens this week: by accident, as a favour, and once on purpose." Lines 57 and 60 stay as written.
- Brief (`S:146`, and the twin's `:86`): "a couple of calls" and "some sign-in prompts" become what the set holds, one call and one sign-in prompt.
- "Authorised exercise" in `S:5`, `S:444` and `S:629` is reworded. The definition sentence in each stays word for word.
- Debrief cards (`S:656-664`): each of the two Niamh cards gains "Reuben on the card and Niamh just now were the same request."
- Debrief card order: "Three things to keep" moves to last.

What this does not cure. The five choices keep their present order and wording because the trailer shows three of them with their counter. Samira, Ross and Craig stay as names the player never meets. Once the trailer has shipped, the choice stage could be cut to four in the order accident, favour, purpose, rumour; that is a later decision.

## 5. Cast and rooms reused

- Room `training_room`, type `room_aw_quayholt`; Niamh's PC, the cooler and binders stay.
- Anjali Rao (host), Niamh Doherty and Darren Price (ambient).
- Text-only names unchanged. The eight staff in the attacker scene have no names.

## 6. Changes, with file pointers

Engine:

1. **`play` stage.** A new stage id in `STAGE_IDS` and `ATTACK_STAGES` (`EM:36-37`), allowed after `flip`. Its block names a registered scene and params; `childLaunch` (`EM:692-721`) returns it. Unknown ids are dropped silently (`EM:233`), so the validator (`scripts/validate_social/awareness.rb:739`) and the step strip (`public/break_escape/js/minigames/episode-runner/step-strip.js:14,57`) need it too. As an attack stage it is left out of the twin (`EM:234`).
2. **Reply watch minigame.** New directory `public/break_escape/js/minigames/reply-watch/`, model and view, using the injectable scheduler pattern in `authenticator/authenticator-minigame.js:35-84` so tests step the timeline by hand. Config: `recipients` (count), `replies[{slot, at, kind, text}]`, `report {at, blockAfter}`, `followUps[{id,label}]`, `outcomes{}`, `strings`. Register in `minigames/index.js:198-283`; add to the JS test harness copy lists.

Both ship with unit tests, a focused test scenario and a live browser proof. The existing access-log minigame was considered and set aside: it is built round one anomaly row and reads its data from a sprite (`log-filter/log-filter-minigame.js:10-27,188`).

Scenario:

- `S:445-451`: stages `brief, mistake, flip, play, defend, debrief`; add the `play` block.
- `S:5`, `S:146`, `S:444`, `S:629`, `S:638-665`: the text changes in section 4.
- `scenarios/ca16_insider_risk_defend/scenario.json.erb:86`: the brief fix only.
- No change to `S:453-542` (choices), `S:552-616` (form), `S:141-430` (inbox), `S:666-688` (flip text), Niamh's mappings or the timers.

Ink:

- `INK:33-68`: one sentence added to the welcome; lines 57 and 60 untouched.
- `scenarios/_office_kit/ink/darren_price_ambient.ink:76`: no change.

## 7. The trailer

Unchanged, checked against `TS:36-50`:

| Trailer shot | Source |
|---|---|
| Niamh: "Hang on, my screen's thrown me out." | `S:971` |
| Define card | `S:5`, `S:629`, `S:641`, `INK:57` (definition sentences kept verbatim) |
| Reuben card and option; "Reuben clicked the wrong shortcut..." | `S:458`, `S:463-465`, `S:672` |
| Ross card and option; "The client list sat in a personal inbox..." | `S:509`, `S:519`, `S:680` |
| Offer card and option; "A reply drew more pressure..." | `S:492`, `S:496`, `S:668` |
| Choice counter "Choice n of 5" and order | `consequence-sandbox.js:28,109` |
| Entry to the choices; welcome line "Make this week's calls first" | `INK:60` |
| Raise a concern launch panel, form groups | `S:604-606`, `S:559`, `S:569` |
| "Facts, not a verdict" card | `S:649` |
| Inbox, six rows in order | `S:233-402` |
| Niamh's ask | `S:1014` |

**Changed, and visible if filmed after the build:**

1. **The step strip gains one step** between the flip and the concern form. Takes already recorded (t04, t05, t07) show the present strip. The takes still to record (t04c, t04d, t05c, t05d, t09) would show the new one if filmed after the build. Film them before, or accept the mix.
2. **The brief and scope text** lose "authorised exercise". Any take that shows the full brief changes; the definition sentence the trailer quotes does not.
3. **Debrief card order.** "Three things to keep" (`S:648-649`), the source of the trailer's lesson card, moves to last. Its text is unchanged.

The trailer's line "Then the same requests come back" stays true. The trailer never shows the attacker scene; nothing in it is contradicted by one.

## 8. New spoken lines (estimate 4)

- Anjali, 4: the added welcome sentence (1), a line after the attacker scene (1), two sign-off variants that mention the report (2).

Sample: "One of them told us. That's all it took."

On-screen text to write: 3 reply texts, 3 follow-ups, about 8 outcome lines.

## 9. Risks

- The muddle is eased, not removed, while the trailer pins the choice stage. This is the main limit of the plan.
- The scene shows a colleague replying. The text must keep that person blameless and unnamed, or it works against "no verdict on anyone".
- Timed play can rush slower readers. The countdown pauses while a reply is open, and running out of time shows the outcome with no penalty.
- A live-timing scene sits near the sign-in prompt scene in the helpdesk episode. Here the player reads replies and chooses whom to chase; they do not fire prompts. Whoever plans that episode should know.
- The follow-up "tap Approve" needs one accurate sentence: it only helps someone who already has the password.
- Four lines to voice; Anjali's cached welcome gains one line.

## 10. Rubric scores (projected, out of 3)

| | Score | Why |
|---|---|---|
| F1 hook | 2 | Opens as now, on the brief and five choices |
| F2 challenge | 2 | The choices stay easy; the scene and form need thought |
| F3 agency | 2 | Choices feed the flip; who to chase; Niamh's answer |
| F4 characters | 2 | Niamh in person; others text |
| F5 pace | 2 | About 16 minutes |
| F6 replay | 2 | |
| O1 goal and method | 3 | The player sends the offer and chases a reply |
| O2 reasoning | 3 | Why a reply is enough; why they want your name |
| O3 transfer | 3 | Don't reply, screenshot, report; refuse the login |
| O4 tone | 3 | |
| A1 accuracy | 2 | Pending a practitioner read |
| A2 safe takeaway | 3 | No evasion taught |
| P1 practice | 3 | Niamh's ask is unprompted, both outcomes shown |
| Total | 32 / 39 | |
