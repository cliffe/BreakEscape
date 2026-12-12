# Decision form checklist

The owner answers story calls on an artifact page, not in chat (SKILL.md rule 10 says who publishes and who asks). m02's form was `tmp/handover/m02_dialogue/artifacts/decisions_r2/index.html` in the main checkout (15 decisions; listed in `artifacts/INDEX.md`; gitignored, so it may be absent).

## Before building

- [ ] Read the artifact server's guide (pages and design topics) before the first publish of the session. AGENTS.md "Asking the user for input" (review page) sets the shape: embedded images, radio cards, a suggested option marked, Copy picks, localStorage.
- [ ] Each decision comes from the plan's "Settled decisions" section or the coherence notes' owner calls. Nothing goes on the form that the plan or the rules already settle (AGENTS.md "Making judgements without asking").
- [ ] Order: decisions that change the story's shape first, wording approvals last.

## What goes on the form

Only truly open calls (owner, 6 Dec). When one option is clearly better, take it and list it under "Taken, with reason" (one line each, overrulable, see below). m02's triage sorted 72 calls into 44 taken and 26 owner calls, all VM-side; m03's into 23 taken and none blocking.

## Each decision card

- [ ] A title that names the question in plain words ("Can Mrs Hargreaves die?").
- [ ] A status tag where it helps: "new", "redesigned", "reworded".
- [ ] Context in two to four sentences: what happens today, what the playtester or review found, which rule it breaks.
- [ ] Evidence: a screenshot, a small diagram, or the exact ink or JSON snippet. Proposed lines are shown as quotes with their speaker. A full rewrite (m02's briefing) goes in a preformatted block.
- [ ] Two or three options. Each has a one-line label and a sentence on what it adds, removes or costs (lines to voice, tests, engine work, endings lost).
- [ ] The recommended option is tagged "suggested" (AGENTS.md wording). m02's form also pre-selected it so Copy picks came back complete; keep that, and add "none of these, rethink" as a last option where the choices are open.
- [ ] A notes box.
- [ ] FYIs (no choice needed) go in their own cards, marked FYI.

## The page

- [ ] One calm column of cards; a short intro saying what the playtester found and that the recommendation is pre-selected.
- [ ] Every input saved to localStorage as it changes, under a key named for the mission and round (m02: `m02-decisions-r2`), and restored on load. A republish reloads the open page and wipes anything held only in the DOM.
- [ ] A version value (`_ver`). When a republish redesigns decisions, bump it and reset only those decisions' answers.
- [ ] A sticky footer with a count of answered decisions, "Reset to recommendations" and "Copy picks".
- [ ] Copy picks follows AGENTS.md: one line per decision, `key (question title): choice - note`, so the pasted text makes sense alone. Add `[rec]` or `[CHANGED]` after the choice and put a long note on the next line. Fall back to a selectable textarea if the clipboard is refused.
- [ ] Escape every string inserted into the page.
- [ ] Pixel-art UI rules apply if the page imitates game UI; a plain document style is fine otherwise.

- [ ] Batch republishes; each one interrupts an owner who is part-way through.

## Calls the orchestrator made

Small calls the plan's intent already settles are made by the orchestrator so the build is not held up (AGENTS.md "Making judgements without asking"). The owner still sees them:

- [ ] Keep a running list in `RESUME.md` of each such call: what was chosen, the alternative, where it shows in the game.
- [ ] After the build, add them to the page as a "Decided, overrulable" section: one card each with the line or screenshot, the choice made, and an "overrule" box with notes. Departures from an owner pick go at the top.
- [ ] VM-side doubts go in their own "For the owner: VM-side" list; agents do not investigate them.

## After publishing

- [ ] Keep the source and update `artifacts/INDEX.md` (slug, link, live version, date, round, localStorage key), so the page can be republished from another account.
- [ ] Record the link and live version in `RESUME.md`.
- [ ] When the picks come back, save them verbatim in `OWNER_PICKS.md`. A note that reopens a decision starts a redesign sub-loop (SKILL.md Phase 1); republish with the redesigned cards reset.
