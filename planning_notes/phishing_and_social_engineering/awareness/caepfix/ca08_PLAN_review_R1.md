# ca08 "After the click" plan: review R1

Reviewed: `ca08_PLAN.md` as committed in bed0014e2 (first draft). Adversarial read against the owner's brief (teach, a short fun attacker moment, a prevention the player carries out, general audience, no audit framing), the current `scenarios/ca*`, the sibling plans `ca11_PLAN.md`, `ca16_PLAN.md`, `ca17_PLAN.md`, and the engine.

Counts: 1 blocker, 5 major, 6 minor.

Paths below are relative to the repo root; `M/` stands for `public/break_escape/js/minigames/`.

## Engine questions checked in code

**Must a full episode keep a `flip` stage? Yes, today.** The validator accepts a closed set of stage orders for `variant: full`, and every one contains `flip`: the base order `brief osint write flip defend debrief` (`scripts/validate_social/awareness.rb:25-27`), the variants built from it (`:262-277`), and the two fixed orders `MISTAKE_ORDER` and `GUESS_ORDER` (`:39`, `:42`). Anything else is an error (`:246-250`). The runner itself does not need `flip`: `childLaunch` returns null for it and the runner draws the page (`M/episode-runner/episode-model.js:696`, `:652`). So keeping a short flip is the cheap route; dropping it is a validator change.

**Can one episode hold two world beats? Yes.** `stepAwayBeats` keeps one beat per `after` stage (`episode-model.js:105`), the beat after defend is the only one that may emit `episode_step_away` (`:107`), and a beat with `resumeOnDone` needs a `doneGlobal` (`:109`). ca15 ships two (`scenarios/ca15_shadow_it/scenario.json.erb:776-797`).

**Is a new stage id as small as the plan says? No.** `takeover` is absent from `STAGE_IDS` (`episode-model.js:36`) and from the validator's `STAGES` (`awareness.rb:24`), the order lint is a closed list (above), and a full episode must carry an `attack` block unless it is one of the exempt shapes (`awareness.rb:287` onward). The plan lists "stage-order lint" in one clause; it is three separate validator changes plus the schema.

Plan pointers that hold: `STAGE_IDS`/`ATTACK_STAGES` at `episode-model.js:36-37`; reserved state keys at `:73-74`; `childLaunch` at `:698-756`; `STAGE_COPY` at `M/episode-runner/episode-runner-minigame.js:103-112`; `_launch` at `:1222`; `flipAftermath` at `scenarios/ca08_after_the_click/scenario.json.erb:456-483`; stages at `:425-432`.

## Blocker

**B1. Being quiet buys nothing, so the puzzle has no puzzle (fun, section 3).** Cards are marked quiet or loud and the rule card makes later cards quiet. But when Ayaan sees a trace the strip only changes to "He has noticed something. He has not told anyone" and "the clock keeps running". A player who plays every loud card in any order ends with the same haul as one who hides first. The "discovery" the plan leans on for F2 is a label with no effect, and the best strategy is "play the most valuable 60 minutes of cards". It also undercuts the lesson: the plan's own sentence is that the only thing that ends the hour is the victim speaking up, yet nothing the player does can make him speak. Fix: traces must be able to end the run. One deterministic rule is enough (he reports once he has seen two odd things), which makes hiding first worth its five minutes and sets up the prevention beat: reporting at the first odd thing, not the second.

## Major

**M1. The stage id collides with the sibling plans and the validator work is under-scoped.** ca11, ca16 and ca17 each propose one generic `scene` stage whose block names a registered scene (`ca11_PLAN.md:57`, `ca16_PLAN.md:76`, `ca17_PLAN.md:66`). This plan adds its own `takeover` id, a `childLaunch` case and a `STAGE_COPY` entry. Four plans, two conventions, and the owner is asked for stage ids twice. Use the shared `scene` stage, and list the validator work honestly (see the checked question above).

**M2. Three accuracy points a practitioner would raise.**
- "Lock the shared drive and leave a note" inside one hour, from a mailbox sign-in alone, is not how these go. A stolen sign-in does reach cloud files, and theft followed by a demand is common, but encrypting a team drive in the first hour is a stretch and it is the one catastrophic card in a set that is otherwise everyday. Drop it.
- The single hour is a compression. Real mailbox intruders often read for days before they touch a payment thread. Say so in one line on the tally or in the debrief, or the learner leaves thinking an hour of silence is the whole window.
- "Report now: every card after notice-time plus three minutes is struck out" and the tally "shrinks". Sent messages cannot be unsent. What reporting buys is that the recipients are warned and the payment is stopped. The replay should mark those as "warned in time", not delete them. "Three minutes" should read as Quayholt's desk on a good day.
The password-only claim (the rule and the added sign-in method outlive a password change, and nobody is warned) is sound and is the best fact in the episode.

**M3. The mechanic sits close to ca17's proposed chain builder.** ca17 has the player put everyday cards into slots named Get in, Stay unnoticed, Reach the customer file, then run it (`ca17_PLAN.md:33`). ca08 has a hand of action cards, one of which is "stay unnoticed", then a tally. Both are "arrange the attacker's cards". The difference worth keeping is the clock. Present ca08 as an hour you spend on a timeline, with Ayaan's day running alongside, and stop calling the actions a hand of cards. Against the current scenarios the mechanic is new: eight episodes use research plus one written message (ca01, 02, 04, 05, 06, 07, 10, 14), and nothing has a time budget.

**M4. The report is decided twice, and the episode walks twice.** 4a asks the player to pick "Report it now" on a screen; 4b then sends them across the room to report to Anjali, with 13 new voiced lines. Later the existing Darren set piece is a second walk. The in-room report is the stronger of the two (it is the P1 moment), but the plan pays for both in full. Trim Anjali's conversation, and make the post-defend walk plainly optional in the copy.

**M5. Cost against value: this is the most expensive scene in the batch and the twin gets nothing from it.** A new scene with a rules model, a replay under three responses, pixel-art UI, schema, validator and tests serves four minutes of one episode. The scored part (six-message triage) and the whole defend twin are unchanged, so the twin's P1 stays at 1. The plan should either give the twin the Ayaan choice over an authored hour (cheap once the scene exists) or say plainly that the twin is out of scope and why.

## Minor

- m1. "The same osint + mail pair drives eleven other episodes" (section 2). It is eight others. ca03 and ca12 use a call, ca13 has no research, ca09 and ca18 use the guess list.
- m2. The removal list misses audit wording elsewhere in the file: the in-world email from "Red team lead" with subject "Authorised exercise" (`scenario.json.erb:724-730`), task text at `:1236` and `:1240`, `scenario_brief` at `:5`, and `:56`. The twin also has `:5`.
- m3. Ayaan is a status strip. For F4 he needs a face and two or three lines of his own on the strip ("Back from the meeting. Forty unread."), text only.
- m4. `kit_ca08_response` is read by Anjali's ink, so something must write a global from the scene's result. Name the writer (the runner on scene complete) and keep the stored state fixed-size, as the plan says.
- m5. The one-screen flip keeps the authored `flipAftermath` items (`fa_sent`, `fa_push`), which may not match what the player did in their hour. Either word the flip as "what Ayaan could see on a day like this" or drop the items the run did not produce.
- m6. Rubric estimates are generous. F5's anchor for 3 is 15 to 20 minutes; a 12-minute episode is a 2 until a player says it flew by. A2 cannot be a 2 with the shared-drive card in.

## The six questions

- **Fun?** Not as drafted (B1). With traces that can end the run it is a tidy three-minute planning puzzle with a real discovery.
- **Accurate?** Mostly. Three fixes in M2.
- **Different mechanic?** Yes against today's scenarios; too near ca17's plan unless it leans on the clock (M3).
- **Buildable?** Yes. The world beat and the second beat are supported. The stage and validator work is larger than stated (M1).
- **Too long?** No, about 12 minutes, if the Anjali conversation is trimmed (M4).
- **Cost against value?** The weakest point (M5). Worth it only if the stage is shared and the twin gains something, or the owner accepts a one-episode scene.

## Rubric, scoring the first draft as written

| | Draft's own | This review | Evidence |
|---|---|---|---|
| F1 hook | 3 | 3 | First action inside two minutes |
| F2 challenge | 3 | 1 | No strategy beats any other (B1) |
| F3 agency | 3 | 2 | Responses replay differently; card order does not matter |
| F4 world | 2 | 2 | Anjali acts; Ayaan is a strip (m3) |
| F5 pace | 3 | 2 | 12 minutes, two walks (M4, m6) |
| F6 replay | 2 | 1 | Nothing to do better on a second go |
| O1 method | 3 | 3 | Read, hide, spend |
| O2 reasoning | 3 | 2 | "Why hide" is stated but has no effect in play |
| O3 transfer | 3 | 3 | Report at the first odd thing |
| O4 tone | 3 | 2 | Shared-drive lock is the catastrophic note |
| A1 correct | 2 | 2 | M2 |
| A2 safe | 2 | 2 | Pattern level; wording needs sign-off |
| P1 practice | 3 | 3 | Report in the room, outcome shown, fresh inbox |

Total: draft claims 35; this review gives 28 of 39. Above the 26 bar, with F2 and F6 the items to lift.
