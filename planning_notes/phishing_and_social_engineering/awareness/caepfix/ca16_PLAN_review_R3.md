# ca16 Insider risk: plan review R3

Reviewed: `ca16_PLAN.md` (R2, the "reply board" scene after the flip) on branch `video/ca-trailers-15-01`, 27 Nov 2026. Plan only; nothing built, nothing played, no test run. Pointers below were opened for this review unless listed under "Not verified".

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `RUN` = `public/break_escape/js/minigames/episode-runner/episode-runner-minigame.js`; `VAL` = `scripts/validate_social/awareness.rb`; `S` = `scenarios/ca16_insider_risk/scenario.json.erb`; `SD` = `scenarios/ca16_insider_risk_defend/scenario.json.erb`; `INK` = `scenarios/ca16_insider_risk/ink/anjali_rao.ink`; `TS` = `docs/video/scripts/ca16_trailer_script_r2.md`.

Counts: **0 Blocker, 3 Major, 11 minor.**

## Verdict

The scene is the right one and the plan now meets the owner's direction: the learner sits in the sender's seat, then reports the same offer twice and refuses a login in person, and every "authorised exercise" line is listed for rewording (all seven places confirmed by grep). The four CA0 rulings are followed, with one wording slip on the clock. Three things would bite a builder. The new stage has no launch panel, so the kiosk would show "Episode finished" straight after the flip. The saved recap that "you were number N" depends on does not hold the beat id the plan wants to read. And the report beat is told from a view the sender does not have, which blurs the one thing the scene is there to show.

## The two points left open last time

**Does the existing state stop a replay on reopen? Yes, by reading; not run.** There is no function called `advance`; the path is `readState` and `completeStage`.
- `completeStage` appends the stage id to `done` when `stagesFor(episode)` includes it (`EM:627-630`) and sets `stage` to the next stage not done (`EM:656`, `nextStage` at `EM:248-251`).
- `readState` rebuilds `done` from the saved list, keeping ids the episode runs (`EM:575-578` region), and recomputes `stage` the same way (`EM:617`).
- `stagesFor` drops any id not in `STAGE_IDS` (`EM:233`). So the claim holds only once `play` is in `STAGE_IDS` (`EM:36`); without it the stage is dropped and `completeStage` would not record it.
- A scene closed part-way never reaches `_completeWhileAway` (`RUN:1465-1467`), so the stage stays current and the launch panel shows again. That matches the choice stage (`RUN:1279-1286`).
- The plan cites `EM:74` for the `stage` and `done` keys. That line is the list of names a step-away beat's `pickedKey` may not shadow. It is not where the keys are held. See m4.

**The shape of the `sandbox` recap (`RUN:1285`).** `sandboxRecap` returns one entry per unsafe pick: `{ situation, chosen, right, reason }` (`EM:392-409`). All four are display strings. There is no beat id and no option id, and `cleanRecapList` rebuilds each entry from those four keys only, so anything extra is stripped on every read and write (`EM:352-361`, `EM:601`, `EM:645`). With no unsafe picks the key is deleted, not saved empty (`EM:645`). See M2.

## Major

**M1. The `play` stage has no launch panel, so the kiosk would show "Episode finished" after the flip.** The runner draws a stage that opens another tool only when `STAGE_COPY[stage]` exists; anything else falls to `_renderFinished()` (`RUN:501-502`). `STAGE_COPY` (`RUN:103-112`) has no `play`, and the plan's engine list never mentions it. The per-episode override `strings.stages.<id>` cannot rescue it, because `_stageCopy` returns early when there is no base copy (`RUN:885-887`). The plan's framing line ("That offer came from someone. Take their seat...") also has nowhere to appear; this panel is its home.
Fix: the shared stage adds a neutral `STAGE_COPY.play`; ca16 sets `strings.stages.play` (heading, text, button). The ca08 plan says launch copy is "read from the block" (`ca08_PLAN.md:138`), which is a different route to the same panel. One route has to be chosen for the batch; that is a CA0 call.

**M2. "You were number N" cannot be read from the recap as the plan says.** The plan's one runner input is "whether the player's unsafe picks included `outside_offer`", sourced from the `sandbox` key. The recap holds labels, not ids (above). Matching on the `situation` string would work today (`EM:402` copies it from the beat) and would silently give the wrong ending after any copy edit to that beat for a player with a saved state.
Fix: add the beat id to each recap entry, in both `sandboxRecap` (`EM:401-406`) and `cleanRecapList` (`EM:354-359`). The `play` branch passes every scene `unsafeBeats`, the list of those ids; the reply board compares it with its own configured beat. An absent `sandbox` key means every choice was safe. Entries saved before the build have no id: pass `null` and show the last card without the personal sentence. The offer beat has exactly two options, `engage` and `report` (`S:491-505`), so the two endings cover every player. State cost: at most five short strings, written once at the end of the choice stage.

**M3. The report beat is shown from a seat the sender is not in.** Step 5 turns all eight rows to "Warned" and gives the times of number 7's screenshot and the staff warning. The sender sees none of that; from their seat the replies stop and they do not know why. Showing the firm's view on the sender's board muddles whose eyes the player has (rubric O2), and the last card's "that ended it for all eight" overstates what a warning does: it tells people, it stops nobody replying (A1; the episode itself only says "warned", `S:254`, `S:668`).
Fix: two beats. First, from the seat: the board goes quiet and the player cannot tell why. Then a card that says plainly it is what the sender could not see: number 7, the screenshot, the warning. The last card says nobody on the list wrote back after that.

## Minor

**m1. The last card counts nine people.** "Six people did nothing... Two replied... One sent it on" adds to nine. The board is three with nothing, three "Read", two replies, and number 7 is one of the six. It should be five, two and one.

**m2. Ruling (d): one phrase and one timer too many.** "You have time for two more messages" reads as time pressure in a scene that must have none. The five-second settle is the only timer and brings an injected scheduler with it (`authenticator/authenticator-minigame.js:44-50` confirmed as the model). Show the board on the Send press and say "You get two more messages." The model then has no timer and the tests have nothing to step.

**m3. `VAL:580` does not "pick up the id from the lists".** `FACILITATOR_KEYS` is its own literal (`VAL:580`). The `stepLabels` check does read `STAGES` (`VAL:573`), so that one is automatic. `play` has to be added to `FACILITATOR_KEYS` by hand.

**m4. Wrong pointer for the reopen claim.** `EM:74` is `RESERVED_STATE_KEYS`. Cite `EM:627-630`, `EM:656` and `EM:617`.

**m5. Do not add `play` to `ATTACK_ARTEFACT_STAGES`** (`VAL:44`, used at `VAL:155`). That list makes an episode need an `attack` block, and a choice-stage episode must not have one (`VAL:751`). The plan is silent; a builder copying the `guess` pattern would trip it.

**m6. The sign-off "variants" have nothing to vary on.** `INK:42-48` are three existing lines chosen by how the login request went. "Two sign-off variants that mention the report" names no condition, and editing those lines would re-voice cached audio. One new line after `INK:50` does the job. Voiced total: two, not three.

**m7. Two learner-facing summaries of the episode omit the new scene.** `mission.json:3` ("you first make this week's ordinary calls, then see where each led. Then you sort...") and the kiosk's observation text (`S:1124`). The description is where a learner first reads what they will do, and the attacker's seat is the selling point. `INK:60` also lists the steps without it; that line is cached audio and not false, so it can stay.

**m8. The ask only matters for one row.** For number 3 and for silence the three asks lead to the same text, and a player who chases two silent rows never sees what any ask was for. Give number 3's answer the same "what this ask was for" line, and have the last card list the three for a player who got no reply.

**m9. Messaging the same person twice is not specified.** Allow it, and give number 5 a second, different question and number 3 no second answer.

**m10. The "distinct from" paragraph describes two siblings as they used to be.** ca03 is now a live voiced call with answers looked up while the other person holds (`ca03_PLAN.md:35`); its prompt beat is a second, smaller beat (`:51`). ca17 is a desktop to explore with no order and no score (`ca17_PLAN.md:21`). ca08 is one move at a time against an in-story clock (`ca08_PLAN.md:41`). The reply board still overlaps none of them.

**m11. Schema pointers.** The plan says only "`play` under the awareness episode". The places are the `stages` enum (`scripts/scenario-schema.json:3135`) and a new block definition beside `guess` and `mistake` (`:3409-3410`); the blocks there set `additionalProperties: false`.

Checked and left alone: "audit" at `INK:48`, `SD:465` and the twin's ink line 28 means the access log inside the story, not a framing of the course. `INK:5` is a code comment. The twin's `mission.json:3` has no "authorised exercise".

## Owner direction and CA0 rulings

| | Result | Evidence |
|---|---|---|
| Play the attacker | Met | Sends the offer, reads the replies, chases two |
| And the defender | Met | Concern form (`S:552-616`), six scored inbox rows, Niamh's unprompted ask (`S:1013`) |
| No authorised-exercise or audit framing | Met | `S:5`, `S:444`, `S:629`, `SD:5`, `SD:423`, `SD:438`, `mission.json:3`: the full set a grep finds |
| (a) stage id `play` | Met | |
| (b) own order in the whitelist | Met | `brief mistake flip play defend debrief`; whitelist at `VAL:39`, `VAL:266-277`, text at `VAL:249` |
| (c) `landedGlobal` optional after `flip` | Met | The plan leaves it out and says the shared check must allow that |
| (d) one distinct mechanic, untimed | Met but for m2 | |

## Trailer

Spot-checked `TS:36-50` and `TS:243` against the plan's table: rows 1 to 15 match. No take changes. The two differences a player will find (a scene between "A week later" and "Raise a concern"; one more step in the strip) are stated correctly.

## Rubric (projected from the plan text; no play evidence)

| | Plan's claim | This review | Evidence |
|---|---|---|---|
| F1 hook | 2 | 2 | Opens on the brief, then choices (`S:445-451`); first action is quick, nothing odd to wonder about |
| F2 challenge | 2 | 2 | The five choices are plain right or wrong pairs (`S:453-542`); the board and form need thought |
| F3 agency | 2 | 2 | Who to chase changes the reply; the ask changes it for one row only (m8); last card answers the earlier pick, once M2 is fixed |
| F4 characters | 2 | 2 | Niamh in person; the board is numbers by design |
| F5 pace | 2 | 2 | 17 minutes projected, unmeasured |
| F6 replay | 2 | 2 | Not observed; two messages leave most of the board untried |
| O1 goal and method | 3 | 3 | Player sends the lure and follows up on replies |
| O2 reasoning | 3 | 2 | Why a reply is a foothold is clear; the report beat mixes the sender's view with the firm's (M3) |
| O3 transfer | 3 | 3 | "Don't reply, screenshot, send it on" (`S:649`) tied to a cue the player has now sent themselves |
| O4 tone | 3 | 3 | Nobody named or blamed; "you were number 5" needs a dialogue read |
| A1 accuracy | 2 | 2 | Warn-not-block is right; "ended it for all eight" and the count are not (M3, m1); practitioner read still owed |
| A2 safe takeaway | 3 | 3 | Asks and purposes only, nobody complies |
| P1 practice | 3 | 3 | Offer reported twice afterwards; Niamh's ask unprompted, both outcomes in the debrief (`S:656-664`) |
| Total | 32 | 31 | Above the 26 bar; A1 is not yet 3 |

With the three Majors fixed the projection is 32 (O2 back to 3). A1 stays 2 until a practitioner has read the scene.

Rubric usefulness, for the log:
- F3 was useful: its "same line" anchor is what exposes m8.
- O2 was useful: "why it worked" forces the question of whose view the board shows (M3).
- F6, F5 and F4 cannot be scored from a plan; they are placeholders until a playtest.

## Not verified

- Nothing was run: no validator, no unit test, no browser.
- `minigames/index.js:197-283` as a range (only the registrations at `:214` and `:221` were seen); `step-strip.js:57`; the `log-filter` pointers; trailer script lines other than `TS:36-50` and `TS:243`.
- The sibling plans were checked by search for their mechanic and `play` lines, not read in full.
- Whether a `strings.stages.play` key passes the validator's Ruby string checks as they stand. The schema takes any stage key there (`scripts/scenario-schema.json:3357-3363`).
