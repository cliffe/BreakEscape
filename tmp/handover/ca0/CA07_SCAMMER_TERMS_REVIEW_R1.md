# ca07 "Cloned voices" — scammer-terms text pass, content review R1

Reviewer: CA07 scammer-terms review (R1). Date: 2026-11-28.
Commits reviewed: `0b93d27bc`, `b52301c3b` (branch `video/ca-trailers-15-01`).
Files read in context: `scenarios/ca07_voice_ceo/scenario.json.erb`,
`scenarios/ca07_voice_ceo/mission.json`,
`scenarios/ca07_voice_ceo_defend/scenario.json.erb`,
`scenarios/ca07_voice_ceo_defend/mission.json`.
Request source: "Episode text changes requested" table,
`docs/video/scripts/ca07_trailer_script_r10.md` (~line 362).

## Verdict

All six requested rows are done, in plain scammer-side wording, and they read
well where the player sees them. The reassurance that the company is fictional
and nothing real is used/sent is kept everywhere it was before, in natural
wording, with no red-team jargon in any player-facing string. Attack and defend
scenarios are consistent, the defend seat still reads as the finance clerk (not
the scammer), and the primary seat word ("scammer") matches the trailer's red
card / v21. No changed text sits in a `voice` field or ink, so nothing changed
is voiced.

Counts: **0 Blocker, 0 Major, 3 minor.** All three minors are optional
housekeeping on non-player-facing metadata or cosmetic detail; none blocks the
pass.

## Requested rows — all done

| # | Where | Now | Status |
|---|-------|-----|--------|
| 1a | att `scenario_brief` (:5) | "Your target is Brightwell Foods, a fictional food manufacturer. First you play the scammer" | Done |
| 1b | `ca07_voice_ceo/mission.json` (:3) | "At Brightwell Foods, a fictional company, you first play the scammer" | Done |
| 2 | att `scopeNote` (:361); def `scopeNote` (:288) | "Brightwell Foods is a fictional company. … No real person's voice is used" — "Authorised exercise"/"In scope" dropped, "a fictional company" and "No real person's voice is used" kept | Done |
| 3 | att step `brief` (:392); def step `brief` (:301) | att "Your target is Brightwell Foods… First you play the scammer"; def "At Brightwell Foods, a fictional company, you're covering the finance office's phone…" | Done |
| 4 | att mail account `displayName` (:566) | "Your account" | Done |
| 5 | att seeded email (:596–602) | sender "The crew"; subject "The Brightwell job"; body "Work from this inbox and the people on it" (no "In scope"); sign-off "The crew"; and address moved to `crew@brightwell-job.example` (commit b52301c3b) | Done |
| 6 | att kiosk `observations` (:1187) | "first the scammer's brief and research" | Done |

## Leftover-jargon grep (player-facing files)

`grep -niE 'red.?team|authoris|in scope|exercise|pentest'` across both
scenario erbs and both mission.json files returns only one hit:
`red_team_aim` (att :27) — an internal `aimId`, not shown to the player. Its
`title`/`description` carry no red-team wording. Clean. (See m1.)

The defender-side lesson text (att :415/:419/:424) uses "a real attacker" /
"the attacker" as teaching language about the threat. That is defender framing,
not the authorised-exercise framing the pass targeted, and was not in the
request. Leave it.

## Voicing check

Changed fields are all unvoiced: `scenario_brief`, mission `description`,
`scopeNote`, `strings.brief`, mail `displayName`, `seededMessages`, kiosk
`observations`. The only `voice` fields in the file are the voicemail scripts
(Ravinder/Lindiwe etc., :1206+), which are unchanged. No ink files exist for
either scenario. **Nothing changed is voiced — no re-voice needed.**

## Consistency

- Attack vs defend: shared strings (flip, noBlame, scopeNote shape) match the
  planning fragments `e7/attack.json` / `e7/defend.json`; the defend-only brief
  and scopeNote in `ca07_voice_ceo_defend/scenario.json.erb` match the
  `_defendOnly` block in `e7/defend.json`. Consistent.
- Defend seat reads correctly: def brief/scopeNote and
  `ca07_voice_ceo_defend/mission.json` describe only the finance-clerk seat,
  with no scammer framing. Correct.
- Trailer: red card / v21 say "scammer"; the fixed line says "attacker" (owner
  Q2 keeps both). Scenario now says "scammer" as the primary word — matches.
- UK English throughout ("authorised" removed, no US spellings introduced);
  no "Cyber Security"/"Break Escape" strings; no real case named; no filler.

## Minor findings (optional — all non-player-facing or cosmetic)

### m1 — internal `aimId` still named `red_team_aim`
- **Location:** `scenarios/ca07_voice_ceo/scenario.json.erb:27`.
- **Current:** `"aimId": "red_team_aim"`.
- **Why minor:** an internal id, never rendered to the player; its visible
  `title`/`description` are already jargon-free.
- **Replacement (only if a safe rename is wanted):** `"scammer_aim"` — but the
  id is referenced by the objective wiring, so a rename must update every
  `red_team_aim` reference (globals, tasks, any `concludeRequires`/engine
  mapping) in one pass. Given the project's "rename ids" and "load-bearing
  oddities" rules, **recommend leaving it** unless a full-tree rename is done.
- **No concrete action required.**

### m2 — developer notes in planning fragments still say "red-team"
- **Location:** `planning_notes/phishing_and_social_engineering/awareness/e7/attack.json:2` (`_note`), `e7/defend.json:206` (`_attack`).
- **Current:** `_note` "The learner, a junior red-teamer on an authorised Brightwell exercise…"; `_attack` "the red-team beat is writing the email…".
- **Why minor:** both are underscore-prefixed metadata/dev comments, not copied
  into any scenario erb (confirmed: the erbs contain no "red-team"/"red team").
  Not player-facing, so outside the request's scope.
- **Replacement (tidy-up only):** reword to the scammer framing, e.g. `_note`
  "The learner plays the scammer preparing the fictional script for a
  cloned-voice call…", and in `_attack` replace "the red-team beat" with "the
  scammer beat". Low priority; purely keeps the dev notes consistent with the
  shipped wording.

### m3 — learner account address local-part still "analyst"
- **Location:** `scenarios/ca07_voice_ceo/scenario.json.erb:565` (and the `to`
  copy at :600), mail account `id`/`mailbox` "analyst".
- **Current:** `"address": "analyst@brightwellfoods.example"` for the seat now
  labelled "Your account".
- **Why minor:** the player sees the `displayName` ("Your account"), so the
  change already lands. The address is a mild leftover from the "red-team
  analyst" framing and the on-company-domain address sits a little oddly now
  the seat is "the scammer", but it is only visible in the mail header and
  reads as neutral.
- **Replacement (only if wanted):** change the address local-part to something
  seat-neutral, e.g. `"address": "you@brightwellfoods.example"`. **Do not
  change** the account `id`, `mailbox`, or `spoofsFrom` wiring (mailbox id
  "analyst" and the spoof flag are load-bearing). If the owner would rather the
  scammer not appear to sit on the company's own domain, a crew-domain address
  (mirroring `crew@brightwell-job.example`) is an option, but that is a design
  call, not a text fix — flag to the user rather than change unilaterally.

## Nothing else

No blockers or majors. The pass satisfies the request and the course's
attacker-in-attacker-terms USP without losing the fictional/no-real-use
reassurance. The three minors are optional and two of them (m1, m3) touch
load-bearing ids/wiring, so they should not be changed without the owner's call.
