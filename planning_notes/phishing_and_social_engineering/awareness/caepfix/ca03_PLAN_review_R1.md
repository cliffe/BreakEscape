# ca03 "Help-desk reset" plan: review R1

Reviewed: `ca03_PLAN.md` as committed in bed0014e2 (first draft). Adversarial read against the owner's brief (teach, a short fun attacker moment, a prevention the player carries out, general audience, no audit framing), the current `scenarios/ca*`, the sibling plans `ca11_PLAN.md`, `ca16_PLAN.md`, `ca17_PLAN.md`, and the engine.

Counts: 1 blocker, 5 major, 7 minor.

Paths below are relative to the repo root; `M/` stands for `public/break_escape/js/minigames/`.

## Engine questions checked in code

**Can a phone call open the research pages as a child and resume? Not today.** What exists and what does not:

- `launchChild` belongs to `SocialOverlayScene` (`M/framework/social-overlay.js:164-176`). The phone is not one: `PhoneChatMinigame extends MinigameScene` (`M/phone-chat/phone-chat-minigame.js:38`). It has no `launchChild`, `saveDraft` or `returnParams`.
- The manager treats a running scene as a paused parent only when `params.suspended === true` (`M/framework/minigame-manager.js:69-76`). Otherwise starting another scene ends the call as a failure, which runs its `onComplete` and the ringer's end hook (`:543-548`, `:586-590`).
- The call is not the runner's child. The prep card starts it with a plain `startMinigame` (`M/pretext-prep/pretext-prep-minigame.js:350-356`, scene chosen at `pretext-card.js:287-304`), and the runner comes back by polling: `watchCall` waits for the global `pretext_<callId>_outcome` to change and for no overlay to be open, then reopens the runner (`M/episode-runner/episode-runner-minigame.js:1610-1655`, key at `episode-model.js:832`).
- The research pages have no answer mode. A click on a fact collects it (`grantFact`) and the scene stays open (`M/osint-browser/osint-browser-minigame.js:1-8`). `returnTo` at `:18` covers the browser being opened as a child, which is the only half the plan cited.
- What helps: the phone already saves and restores a story mid-conversation. The notes round trip reopens the phone without `startKnot` so nothing re-runs (`phone-chat-minigame.js:2247-2277`), and a re-ring of an unfinished call restores the saved story (`M/phone-chat/phone-ringer-dom.js:452-455`). The prep card opening research as a child of a child is a working precedent (`pretext-prep-minigame.js:343-347`).

So it can be built, but it is new suspend-and-resume behaviour in a 2,300-line scene every mission uses, a new mode in the research pages, and a new launch path in the runner. The plan called it "an ink tag on a choice".

**Can triage open a dial screen after a verdict? There is no such screen.** `phone-dial.js` is three timing constants and the ring-back tone (`M/phone-chat/phone-dial.js:13-35`). The dialling view is part of the phone and rings one contact through the ringer (`phone-chat-minigame.js:1543-1546`, `:1562-1583`). Nothing lists numbers to choose from. On the triage side: Ring back is already a verdict (`M/inbox-triage/triage-kinds.js:162`), calls are text transcripts with no audio (no voice code in `inbox-triage-minigame.js`; data at `scenarios/ca03_helpdesk_reset/scenario.json.erb:277-330`), and triage has no `saveDraft`/`returnParams`. It resumes only from per-verdict progress the runner hands back (`inbox-triage-minigame.js:313-321`, `:1009`). A child phone call from triage would need two new phone contacts, a ringer entry each, and a triage reopen path. The tone itself is easy to reuse: `phone-dial.js` has no imports (`:10`).

**Must a full episode keep `flip`? Yes** (`scripts/validate_social/awareness.rb:246-250`, `:262-277`). The plan's order `brief write mfa flip defend debrief` is already legal: research may be dropped and `mfa` may follow `write` (`:262-275`).

**"Every combination lands" in the prompt beat: confirmed** (`M/authenticator/authenticator-minigame.js:12-17`; options at `scenario.json.erb:214-262`).

Plan pointers that hold: stages `:194-202`; `mfa.choice` `:212-262`; impostor call `:277-330`, `reportReply` at `:329`; `childLaunch` call case at `episode-model.js:741-742`.

## Blocker

**B1. The open-book call rests on an engine path that does not exist, and the plan sizes it as a tag (buildable, section 7).** See the first checked question. As written, a builder would start the research pages from the call, the manager would end the call as failed, and the runner's watcher would be left waiting on an outcome that never arrives. The mechanic is worth keeping; it is the best idea in the plan. The plan needs the real change list (phone suspend and resume, an answer mode for the pages, a direct call launch from the runner, who writes the call outcome), a short proof-first step, and a named fallback if the proof fails.

## Major

**M1. The prompt outcomes teach something false.** "Working hours, or a flood of thirty at any time, fails." Floods at night are the documented version of this attack: the people who did it described ringing a target a hundred times at one in the morning until they accepted, and the well-known 2022 cases combined an hour of prompts with a message claiming to be IT. A learner told that thirty prompts always fail has been told the wrong thing. What is true and teachable: daytime prompts to an alert person get denied and reported; a late flood often gets the tap but is remembered, so it is reported in the morning and the access is short-lived; a few at a tired hour is the quiet win. Three kinds of result, not pass or fail.

**M2. The ring-back as a child phone call is the expensive way to do it.** See the second checked question. The same beat fits inside the triage card: after the Ring back verdict, two labelled numbers, the ring-back tone, then the answer. No child scene, no phone contacts, no reopen path. Voice is the open point: the phone's voice player is a class in `M/phone-chat/phone-call-voice.js:158` and whether it can be driven from triage needs checking at build.

**M3. "A player who rings the wrong number still scores as having checked."** Then the scored record says the learner verified when they rang the number the caller handed them, which is the exact failure the episode exists to teach. Keeping the score formula fixed for comparability is defensible. Hiding the difference is not: the result card must say which number was rung, and the host's closing line should differ.

**M4. Four engine changes across five shared scenes for one episode (cost).** Phone, research pages, runner, authenticator, triage, plus schema and validator for each. They are not equal: the results table is small, the in-card ring-back is medium, the open-book call is large and risky. The plan should order them so the cheap two can ship without the third, and say what the episode looks like at each cut.

**M5. Casting is under-counted.** The queue has three callers named Gordon: the impostor (`e3_call_gordon_impostor`), the real Gordon whose password expired (`e3_call_gordon_real`, `:333-335`), and whoever answers each number. "The same smooth voice answers" has nothing to be the same as, because triage calls are text. The beat needs two voices: Gordon, and the caller who is not Gordon. Heard back to back, the difference between them is the payoff. That is two casting decisions for the owner, not one.

## Minor

- m1. Section 9 says ca12 "also uses a pretext call" and that the two "share the phone". ca12's approach is face to face at the front door (`scenarios/ca12_visitor_tailgater/scenario.json.erb:660-680`, `:960-963`). ca03 is the only episode where the player places a phone call, which makes the mechanic more distinct than the plan claims.
- m2. Audit wording outside the listed strings: `scenario_brief` `:5`, end goal `:6` ("vishing"), objective title `:28`, observations `:1211` and `:1215`. The task id `place_vishing_call` (`:34`, `:954`) is internal and can stay.
- m3. Hold music is a new audio asset unless one exists; not checked. Either name the file or list it for the owner.
- m4. Three missed answers end the call and the player rings again. The voiced greeting and first check then replay in full. Restart at the question that was missed, with one short line.
- m5. "Brief 0.5 min" does not fit a four-line voiced hub with Darren. Call it one minute; the total is 12 to 13.
- m6. The twin's "6 ring-back lines again in its own cache folder" assumes audio is cached per scenario. Likely, given `tts_cache/ca03_helpdesk_reset*`, but confirm before quoting a clip count to the owner.
- m7. F3 is scored 2 with "the call has one route". The excuse for dodging the ring-back could have two workable versions with different replies at no engine cost.

## The six questions

- **Fun?** Yes. Looking up the answer on the company's own site while someone holds is funny and tense without a timer. The stop-start is the risk; a playtest decides.
- **Accurate?** The call is. The prompt outcomes are not (M1).
- **Different mechanic?** Yes. No other episode, current or planned, has a live call with look-up, and ca03 keeps the course's only prompt beat. ca11's plan ends its attacker moment with a short call to Payroll, which is a single line, not a look-up.
- **Buildable?** The prompt table and an in-card ring-back, yes. The open-book call only after the engine section is rewritten (B1).
- **Too long?** No: 12 to 13 minutes against 15 to 17 today.
- **Cost against value?** Good for the ring-back (it fixes the twin's weakest score). Good for the prompt table. The open-book call is the costly part and needs the proof-first step.

## Rubric, scoring the first draft as written

| | Draft's own | This review | Evidence |
|---|---|---|---|
| F1 hook | 3 | 3 | Phone ringing in the first minute |
| F2 challenge | 3 | 2 | Look-up is good; the prompt puzzle's answers are wrong (M1) |
| F3 agency | 2 | 2 | Prompt picks and the dialled number change outcomes |
| F4 world | 3 | 3 | Leila, two voices on two numbers |
| F5 pace | 2 | 2 | 12 to 13 minutes |
| F6 replay | 2 | 2 | Unproven |
| O1 method | 3 | 3 | Look up, answer, dodge, time the prompts |
| O2 reasoning | 3 | 3 | Why the answers passed |
| O3 transfer | 3 | 3 | "Ring back on the number I hold" |
| O4 tone | 3 | 3 | Leila does her job well |
| A1 correct | 2 | 1 | M1 |
| A2 safe | 2 | 2 | Pattern level |
| P1 practice | 3 | 2 | Good and bad path shown, but the wrong number scores as a check (M3) |

Total: draft claims 34; this review gives 31 of 39. Above the 26 bar; A1 must reach 3 before release.
