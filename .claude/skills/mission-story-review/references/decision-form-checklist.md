# Decision form checklist

The owner answers story calls on an artifact page, not in chat. A side session builds the page and sends its link to the main orchestrator, which adds it to its decisions list. m02's form: `tmp/handover/m02_dialogue/artifacts/decisions_r2/index.html` (15 decisions; listed in `artifacts/INDEX.md`).

## Before building

- [ ] Read the artifact server's guide (pages and design topics) before the first publish of the session. AGENTS.md "Asking the user for input" (review page) sets the shape: embedded images, radio cards, a suggested option marked, Copy picks, localStorage.
- [ ] Each decision comes from the plan's "Settled decisions" section or the coherence notes' owner calls. Nothing goes on the form that the plan or the rules already settle (AGENTS.md "Making judgements without asking").
- [ ] Order: decisions that change the story's shape first, wording approvals last.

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
- [ ] Inputs saved to localStorage under a key named for the mission and round (m02: `m02-decisions-r2`) and restored on load. A republish reloads the page, and answers kept only in the DOM are lost.
- [ ] A version value (`_ver`). When a republish redesigns decisions, bump it and reset only those decisions' answers.
- [ ] A sticky footer with a count of answered decisions, "Reset to recommendations" and "Copy picks".
- [ ] Copy picks follows AGENTS.md: one line per decision, `key (question title): choice - note`, so the pasted text makes sense alone. Add `[rec]` or `[CHANGED]` after the choice and put a long note on the next line. Fall back to a selectable textarea if the clipboard is refused.
- [ ] Escape every string inserted into the page.
- [ ] Pixel-art UI rules apply if the page imitates game UI; a plain document style is fine otherwise.

## After publishing

- [ ] Keep the source and update `artifacts/INDEX.md` (slug, link, live version, date, round, localStorage key), so the page can be republished from another account.
- [ ] Record the link and live version in `RESUME.md`.
- [ ] When the picks come back, save them verbatim in `OWNER_PICKS.md`. A note that reopens a decision starts a redesign sub-loop (SKILL.md Phase 1); republish with the redesigned cards reset.
