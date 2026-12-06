# Line and object patterns: the owner's-eye pass

Fourteen questions to ask of every line, document, object and interaction. They come from an owner playtest of a mission that had already passed its coherence read and five review rounds, so they are the things that process misses: small faults of knowledge, plausibility and wording that a person playing notices at once.

Run them over the **whole mission**, second half and endings included, before the owner playtests. Reviewers tend to cover the opening well and thin out later. Split the pass by act or by ink file so no reviewer has to cover everything, and require each to list what it did not reach.

Cite these as L1 to L14. (The S, A, P and D rules in `docs/agents/STORY_COHERENCE_REVIEW_RULES.md` judge structure; these judge single lines and objects.)

| # | Question | What to do about it |
|---|---|---|
| L1 | **Who knows what.** Would this character, or this document's author, know this name or fact at this point? | Check `STORY_FACTS.md` section 4. Staff of the victim organisation do not know the agency's or the adversary's names unless the player sees them learn it. |
| L2 | **Contradiction within reach.** Does the line contradict or repeat something said or done a beat earlier, in this conversation or the last few minutes of play? | Time words ("an hour ago", "all night") must match what the player just saw. Also check the line that plays before and after it on every route, not only the line itself. |
| L3 | **Does the antagonist's speech serve the antagonist's aim?** | State the aim in one sentence. A line where they sound as if they want the player to win, or the victim to improve, is wrong. Menace, not lecture. |
| L4 | **Would a practitioner wince?** Costs, effort, what a tool does, who is to blame. | Make money and technical claims plausible, and keep a sympathetic character competent. |
| L5 | **Why does this object exist in the world?** | Every device, terminal and note needs a reason a member of staff could give. If the only reason is "the puzzle needs it", give it an ordinary second purpose. Same for who guards it. |
| L6 | **Lecture, aphorism, tease.** Does the line explain a theme, repeat a document the player can read, tease ("You'll work it out"), or philosophise? | Cut it. Exit lines are one line. |
| L7 | **Understood on first read?** | One plain term per thing, used everywhere. No undefined jargon in notes and screens. |
| L8 | **Hints that hand over the answer, or are redundant.** | A note that says where the answer is, beside the thing that holds it, goes. Clue documents belong to a named character. |
| L9 | **Values that differ per deployment.** IPs, hostnames, anything set per VM. | They come from game data, never typed into text. |
| L10 | **Mechanics that take a detour.** Does a lock open by doing something at a different device? | Ask whether it should open directly. Prefer a shape an earlier mission already taught. |
| L11 | **Consistency with earlier missions and the engine's look.** | The same sprite for the same thing across missions; labels in a sensible order (A, B, C). |
| L12 | **Odd or literary wording.** | Stage directions and narration use plain wording. |
| L13 | **Interactions that fail or do nothing.** | Every interactable does what it offers and shows the effect. NPCs stay where they belong. |
| L14 | **Familiar-looking values.** | Codes and names that look reused from another mission are checked and varied. |

Two more checks belong in the same pass:

- **An action the story has not made available is not offered.** If pulling a cable only matters once the crisis has started, the option does not appear before then; a button that answers "not yet" is worse than no button. Hide the option on the story state (a description panel can stay). Also ask of each early action: can doing this now skip a set piece later?
- **Costs are stated on the choice and shown in the building.** The choice text or the screen beside it says what the option costs; afterwards a character, a ward, a board or a room shows it. Debrief text alone does not count.

## Output

One findings file per reviewer, each finding with an id, the pattern number, severity, the quoted text with `file:knot`, and the replacement text. Tag each CLEAR (the fix follows from a rule; the orchestrator applies it) or OWNER (a real choice between options; it goes on the decision form). Count voiced lines changed, because each is a recording.
