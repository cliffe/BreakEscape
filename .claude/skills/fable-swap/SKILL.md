---
name: fable-swap
description: Switches the Opus-routed tasks in AGENTS.md between the opus55 and fable52L agent types. `/fable-swap` turns the swap on (fable52L in place of Opus); `/fable-swap reset` turns it off (back to Opus as AGENTS.md describes). Trigger when the user types /fable-swap, or asks to "use fable52L instead of opus", "swap opus for fable", "go back to opus", "stop using fable52L".
argument-hint: "[reset]"
---

# fable-swap

Sets one standing routing rule for this session and records it in memory so later sessions agree. It does nothing else: no agents are launched, no files in the repo change.

Arguments: `$ARGUMENTS`

## No argument (or `on`): swap on

Adopt this rule from now on:

> Follow AGENTS.md to choose the most efficient model for each task -- but until noted otherwise, use fable52L in place of opus.

In practice: wherever AGENTS.md routes a task to Opus (opus55 plans, design reviews, first-round build reviews), launch the `fable52L` agent type instead, with no model or effort override. Haiku, Sonnet, opus48, grok and sonnet-cvp routing is unchanged.

## `reset` (or `off`): swap off

Adopt this rule from now on:

> Follow AGENTS.md to choose the most efficient model for each task, as described -- stop using fable52L in place of opus.

Opus-routed tasks go back to `opus55`. Agents already running on fable52L finish where they are; only new launches change.

## Both modes: keep memory in step

The auto-memory note `fable52l-in-place-of-opus` is loaded every session, so it must say the same thing as the rule just set.

1. Rewrite that note's body and `description` to the current state (on or off), with today's date. Keep the same file and slug in both states, so there is one note to flip.
2. Update its line in `MEMORY.md` to match, and collapse any duplicate lines for it into one.
3. If the session relays standing rules to subagents or peer sessions (post-compaction routing notes, handover notes in progress), use the new rule in the next one written. Do not go back and edit old handovers.

## Reply

One line: which state is now set, and that memory was updated. No summary of AGENTS.md.
