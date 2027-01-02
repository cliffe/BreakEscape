# Ink Story Writing Best Practices for Break Escape

> **Canonical location.** This root `README_ink_best_practices.md` is the authoritative guide for writing NPC dialogue and interactive-story ink in Break Escape. Pair it with the `npc-dialog-review` skill (dialogue-quality review) and `README_scenario_design.md` + the `scenario-design-review` skill (structure/solvability review).

> **Writing style.** This file covers ink mechanics. For what characters say and how (line jobs, information first, subtext, choices, line lengths, AI tells), see the [dialogue style guide](story_design/universe_bible/09_scenario_design/dialogue_style.md). For how each recurring character sounds, see the [voice bible](story_design/universe_bible/04_characters/voice_bible.md).

## Dialogue Attribution: Inline Prefixes (Primary Method)

The primary way to attribute dialogue in Break Escape Ink is the **inline `Character Name: text` prefix format**. The engine parses the character name, looks it up in the character registry, and displays the correct portrait and label automatically. No `# speaker:` tag needed.

```ink
=== start ===
Maya Chen: Oh! You startled me. You're the IT contractor, right?

=== hub ===
Sarah O'Brien: Kevin should be in the IT room on the east side.
Agent HaX: Get inside and find out what ENTROPY is planning.
```

This is the approach used throughout Mission 1: First Contact and is the recommended style for all new NPC conversations.

### How the Engine Resolves Speakers

The engine uses `parseDialogueLine()` (in `person-chat-minigame.js`) to check each line for a `Character Name:` prefix and match it against the character registry. Processing priority is:

1. **Inline prefix** — `Character Name: dialogue text` — matched against the character registry
2. **`# speaker:` tag** — fallback used when a line has no inline prefix (see below)
3. **Default** — lines with no prefix and no tag attribute to the main NPC

### ⚠️ The prefix must match `id` or `displayName` EXACTLY

This is the single most common silent bug in Break Escape dialogue, and it does not fail at compile time.

`normalizeSpeakerId()` matches the text before the colon (case-insensitively) against each character's **`id`** or **`displayName`**, plus the special cases `player`, `npc`, `you` and `Narrator`. **Nothing else resolves.** A shortened name does not resolve. A role word does not resolve.

When a prefix fails to resolve, ink still compiles, the validator's old checks still pass, and the engine treats the whole line as *unprefixed* — so it appends the raw text, colon and all, to **whoever spoke last**. The player sees the other character's speech bubble containing `Marcus: I told them six months ago`.

❌ **WRONG** — NPC `displayName` is `"Marcus Webb"`, so `Marcus:` does not resolve:
```ink
Marcus: I told them six months ago.
```

✅ **RIGHT**:
```ink
Marcus Webb: I told them six months ago.
```

The same trap catches `Nurse:` (displayName `Sister Doyle`), `Guard:` (displayName `Val Okonkwo`), `Dr. Kim:` (displayName `Dr. Sarah Kim`), and `Supervisor:` (displayName `Graham Reeves`).

If you want a shorter label on screen, **change the `displayName` in the scenario** — do not shorten the prefix in the ink.

`ruby scripts/validate_scenario.rb <scenario>` now checks this. A prefix used five or more times in a file that matches no NPC is reported as ❌ ERROR; a one-off is reported as 💡 SUGGESTION, because prose labels (`Command: nmap -sV ...`, `Reasoning: ...`) look identical to a naive check and render harmlessly.

**`You:` is safe** — the engine aliases it to the player character. `Player:` works too.

### Narration and Stage Directions

Use the `Narrator:` inline prefix for stage directions. These display as italicised text rather than dialogue:

```ink
=== derek_office ===
Narrator: The room is dark. Files are scattered across the desk.
Maya Chen: Is it safe to talk? #delivery: low and wary
```

For narration associated with a specific character portrait, use `Narrator[character_id]:`:

```ink
Narrator[maya_chen]: Maya shifts uncomfortably and lowers her voice.
Maya Chen: I've seen the target lists. People will die.
```

A plain `Narrator:` line keeps whatever portrait is showing. For a scene with nobody in frame, use `Narrator[none]:`. A `Background[path]:` line also clears the frame: the new background shows on its own until the next speaker line (or `Narrator[character_id]:`) brings a portrait back.

```ink
Background[assets/backgrounds/miskatonic_campus.png]:
Narrator: Miskatonic University. Freshers' week.
Narrator[player]: You join them. Nobody looks at you twice.
```

**One background for a whole ink file.** A tag above the file's first content, `# chat_background: assets/backgrounds/rooms/<name>_blended.png`, sets the background for every person-chat in that file, whichever knot it opens at, without clearing the frame. It wins over the scenario's `background` and `chatBackground`; a `Background[...]` line still replaces it, and `Background[room]:` returns to it. Prefer the room's `chatBackground` in the scenario; use the tag when one character always needs their own view.

**Making a background.** Backgrounds are 400×400 pixel art (older ones are 320×320). Paint a 1024×1024 concept (Gemini), keep it as `assets/backgrounds/<name>_nonpixelart.png`, then convert it with `python3 tools/pixelate_background.py <concept> <out_dir> "pixel art, <scene>"` (PixelLab pixflux, init strength 500 by default; try 600 if signs or labels must stay legible). The person-chat canvas is 16:9: with nobody in frame it shows almost the full width but only the middle ~55% of the height (the top and bottom ~22% are always cut off), and with a portrait on screen it draws at the portrait's pixel scale, showing only about the central 57% × 32%. Keep anything the scene needs (signs, a door, a key object) in the middle band.

### Voiced lines hold only spoken words: delivery goes in a `#delivery:` tag

Every NPC line is voiced by text-to-speech, and the voice gets exactly the words on the line. An inline stage direction such as `*quietly*` or `*after a while*` is not speech, and the voice may act it, read it or do something odd with it; it also shows on screen. So (user decision, 2026-11-10):

**1. A line that describes what is *happening* is a `Narrator:` line.** Physical actions, scene changes and plot beats ("Derek sets down the launch device", "SAFETYNET backup arrives and restrains him") are narration, not a character's dialogue.

**2. How a line is spoken goes in a `#delivery:` tag on that line.** The note is sent to the voice as a performance note for that line only, and the player never sees it.

```ink
Derek Lawson: You really don't understand what we're building. #delivery: smiling, patient
# delivery: after a long pause, quietly
Maya Chen: I suppose it doesn't matter now.
```

- Write it at the end of the line, or on its own line directly above (ink attaches a tag line to the line after it). If a line has two, the last wins.
- The line-above form works in these cases only:
  - the spoken line comes next in the same knot (logic lines in between are fine);
  - a plain `-> knot` divert or a `-> knot ->` tunnel comes next, and that knot's first line is a spoken line. The server follows a knot that opens with another divert or tunnel, and a knot with only stitches into its first stitch. In a tunnel, the note goes on the tunnel's first line and never on the line after the tunnel returns (`->->`);
  - a thread (`<- knot`) comes next and that knot's first line is a spoken line: the note goes on that line, never on the line after the thread;
  - the line that follows is a one-line conditional with no else (`{flag: Gary: Yes.}`): the note goes on that line, or on the line after it when the condition is false. If a divert, tunnel or thread comes straight after the conditional, the note is not followed across it, so put the note on the line after the divert instead.

  Everywhere else the line plays untagged: above a choice, at the end of a knot, above `-> END`, into a tunnel or knot that starts with a choice, a thread or a tunnel return (`->->`), and onto or into a multi-line conditional (`{flag:` on its own line) or a conditional divert (`{flag: -> knot}`). A note that meets another `#delivery:` note on the way (in the knot it diverts to, or on a line that may print nothing) gives way to that one. dialoguelint warns (`delivery-unread`) for every case named in this paragraph that it can see in the ink source; it reads one file at a time and follows diverts only a few knots deep, so a shape it cannot resolve (a divert to another file, a long chain) gets no warning. When in doubt, put the note at the end of the spoken line itself.
- The server has to find the note in the ink to use it. It cannot on a glued line (`<>`, on the line or the line before it) or on a line that prints a variable or expression (`{count}`, `{name()}`), so those lines play untagged. Put the note on a plain spoken line.
- Keep the note under 200 characters, in plain ASCII words, with no `{braces}`. A note that prints anything (a variable `#delivery: {mood}`, a conditional `#delivery: {flag: loud|soft}` or a sequence `#delivery: {~one|two}`, with or without plain words before it) cannot be read by the server: the line plays untagged, and any note before it on the line or carried to it is dropped too. The same goes for a tag whose name is printed (`#{t}`), which may turn out to be a `#delivery:` note; to show a `#` in a spoken line, write `\#`. A longer note, or one with no letter or digit (`...`), is dropped and the line plays untagged.
- Keep it short and about the voice: pace, volume, mood, a laugh or sigh in the voice (`quietly, almost to herself`, `flatly`, `with a tired laugh`, `slowly, choosing each word`). Things the character *does* are narration, or cut.
- A note changes that line's audio, so adding, changing or removing one regenerates the clip. Untagged lines keep their existing clips.
- Person-chat lines and voiced phone calls (the call's knots and what they reach) both send the note. A voicemail's `voice:` lines take none, and a text thread is not spoken.

❌ **WRONG**: an inline cue, and a line starting with `*`, which the compiler parses as a player choice:
```ink
Derek Lawson: *smiles* You really don't understand what we're building.
*laughs*
```

✅ **RIGHT**:
```ink
Derek Lawson: You really don't understand what we're building. #delivery: smiling
Narrator: Derek sets down the launch device.
Derek Lawson: Take it. Stop the launch. I won't resist.
```

`scripts/ink_runtime_check/dialoguelint.mjs` warns (`inline-direction`) on an asterisk cue in a voiced person-chat line. It skips choices, the player's lines, narration and one-word emphasis (`I *never* said that`, `It was *yours*.`, `*Never* again.`), but it still flags a stage word (`*sighs*`), a cue of more than one word, and a lower-case cue at the start of the line (`*quietly* Keep down`). It can still mistake emphasis at a sentence's edge for a direction, so read each hit before you move it into a tag. It also warns `delivery-unread` when a note cannot be read for its line (the cases above) and `delivery-note` when the note itself is too long, has braces or has no letter or digit.

#### Don't turn every cue into narration: each `Narrator:` line costs the player a click

Every `Narrator:` beat becomes its own dialogue block the player must advance past, so converting every gaze and gesture makes conversations feel like wading.

| `#delivery:` note (how the voice says it) | `Narrator:` line (an event in the scene) |
|---|---|
| `quietly`, `flatly`, `sharply`, `very evenly` | Handing something over, reaching for a radio |
| `with a sigh`, `with a tired laugh`, `almost laughing` | Crossing the room, stepping between the player and a door |
| `after a pause`, `slowly` (pacing) | Looking up for the first time, where it marks the scene turning |
| `not looking up`, `without turning round` (manner of delivery) | Having to look away because they're overcome |

The test: **would losing this line cost the scene a beat, or just a bit of colour?** Beats get their own Narrator line. Colour goes in the `#delivery:` note, or is cut if the words already carry it.

### Dialogue must be supported by the scenario

Ink can assert anything. The engine only renders what the scenario actually defines, and the mismatch is invisible until playtest. Before signing off a conversation, check the ink against the scenario JSON:

- **Movement vs `behavior`.** An NPC with no `behavior.patrol` never moves. Stage directions like *"without stopping"*, *"takes you down the row"*, or *"comes back with"* describe a character the player will never see. Either give the NPC a patrol, or make the stillness the characterisation — a ward sister who cannot leave the one bed that will kill someone in four minutes is more interesting than one who paces.
- **Props.** Anything the dialogue draws attention to should exist as an object in that room, or the player will hunt for it. If it must not be takeable (because it would bypass a puzzle), add it as a `takeable: false` object rather than leaving it as narration.
- **Handovers.** "Take it, it's yours" needs a `#give_item` tag *and* a matching entry in the speaking NPC's `itemsHeld`. The validator cross-references this — but only for the tag, not for the promise. A line that offers something and doesn't tag it fails silently. Put the tag on its own line **directly above the line of text it goes with**: a tag on its own line attaches to the next line of text below it, so `Mara: Recon's done.` / `#give_item:key:soc_key` / `Mara: Here's the key.` gives the key with the second line, which is fine. Don't leave the tag after the last line of text with only a divert, choice, gather or `}` below it: it then fires on whatever line prints next, often the hub's, or with no line at all, and the validator warns.
- **Geography.** Directions in dialogue ("east of reception", "down the south corridor") go stale the moment the layout changes. Re-read every direction after any connection edit.
- **Sprites vs narration.** If a knot says a character has been taken away, hide them — `setVisible: false` on an event mapping — or the player walks back in and finds them standing there.
- **Off-screen intentions.** A stationary NPC saying "I go into that meeting in five minutes" will still be standing there two hours later. Phrase intentions so they stay true for an unbounded night ("they keep moving the call").

Legitimate exceptions: events genuinely off the map (other wards, the world outside), and post-mission debriefs describing what happened afterwards.

### Multi-Character Scenes

Use inline prefixes for each character. The engine matches each name against the character registry, so all named speakers get correct portraits automatically:

```ink
=== meeting ===
Alex: Have you met my colleague?
Jordan: Nice to meet you. I manage the backend systems.
Alex: We work great together!
```

No `# speaker:` tags required.

---

## `# speaker:` Tags — Fallback Only

`# speaker:` tags are a fallback mechanism for lines that have **no inline character prefix**. You should rarely need them in practice.

| Tag Format | Usage |
|-----------|-------|
| `# speaker:npc` | Attribute the following tag-less line to the main NPC |
| `# speaker:player` | Attribute the following tag-less line to the player |
| `# speaker:npc:character_id` | Attribute to a specific character by ID |

For how a line is *spoken* (not who speaks it), use `# delivery:` (see "Voiced lines hold only spoken words" above).

**When you might use them:**

- A line of dialogue with no natural character prefix (e.g., atmospheric one-liners)
- Explicitly marking player-spoken lines that have no prefix

**When you do NOT need them:**

- Any line written as `Character Name: text` — the prefix handles it
- Narration written as `Narrator: text` — the prefix handles it
- Single-NPC conversations — lines without any prefix already default to the main NPC

### Technical Implementation

**Code location**: `js/minigames/person-chat/person-chat-minigame.js` → `parseDialogueLine()` and `createDialogueBlocks()`

---

## Recommended NPC Structure (REQUIRED)

All Break Escape NPC conversations **must** follow this standard structure:

1. **`=== start ===` knot** - Initial greeting when conversation opens
2. **`=== hub ===` knot** - Central loop that always repeats after interactions
3. **Hub must have at least one repeating exit choice** - Include `+ [Exit/Leave choice] #exit_conversation` with `+` (sticky choice)
4. **Hub loops back to itself** - Use `-> hub` to return from topic knots
5. **Player choices in brackets** - All `*` and `+` choices wrapped in `[...]` written as short dialogue

### Choice Types: `*` (once) by default, `+` (sticky) for a few

**The rule:** review all dialogue for its use of `*` and `+`, so that most choices disappear once selected and only a small number stay.

- **Default to `*`.** A topic asked once goes once.
- **A hub keeps one unconditional `+` exit, and normally at most two other `+` choices.** The `sticky-topic` lint reports a block with more than two sticky choices besides the exit.

**`*` (once only)**
- Use for: topics, questions, one-off moments
- Example: `* [Tell me about your background]`
- Used `*` choices stay used when the chat is reopened and after a reload (see [State Saving Strategy](#state-saving-strategy))

**`+` (sticky)**
- Use for: the exit, and things worth repeating (a hint, a code read again, a shop, a retryable request)
- Example: `+ [Leave conversation] #exit_conversation`

**Do not retire these:**
- a choice that can fail or be refused and is needed to finish
- a choice that repeats information the player must be able to look up again, unless it is in the notes
- anything on the critical path whose effect might not have landed

**At least one unconditional `+` choice must be present in *every knot that can be
entered more than once*** — not just the knot literally named `hub`. If all of a
re-enterable knot's choices are `*`, or are `+` but every one is behind a `{condition}`,
then a later visit can find the choice list empty; ink then falls off the end of the
knot and raises `RUNTIME ERROR: ran out of content`. This compiles cleanly and only
fails at runtime. See "The starved knot" under [Anti-Patterns](#anti-patterns-avoid-these).

A useful way to think about it: `*` does not mean "one-time question", it means
"permanently retire this option" — including on the visit where it was the last option
standing. The unconditional `+` exit is what makes `*` safe for the topics around it.

Use the variable form, `+ {not asked_x}`, only when something else needs to know the
topic was asked, or when two choices retire together.

### Player Choice Formatting

**Critical**: Every player choice must be written as dialogue in square brackets `[]`, not as menu options or stage directions summarising what the player is about to say.

❌ **WRONG** - Technical menu language / third-person stage direction:
```ink
* [Ask about security]
* [Sympathize with Marcus]
* [Express readiness]
* [Offer to protect Marcus from scapegoating]
```

✅ **RIGHT** - Dialogue as the player would actually speak, first person:
```ink
* [Can you tell me about security?]
* [How do I create a strong password?]
* [I've heard about phishing attacks...]
* [I'm ready. What's the mission?]
* [I'll make sure the evidence shows you warned them. You won't be scapegoated.]
```

The text in brackets appears as the player's spoken dialogue to the NPC. Make it conversational and in-character — it's what the player says out loud, not a label describing their intent.

#### Don't echo the choice in a separate `You:` line

A common mistake is writing a short menu-style bracket and then repeating the actual spoken line as a separate `You:` line right after it:

❌ **WRONG** - Bracket is a label, the real line is duplicated below it:
```ink
* [Sympathize with Marcus]
    You: Budget cuts are common. You did your job by warning them.
    ~ marcus_influence += 15
    -> sympathize_response
```

✅ **RIGHT** - The bracket *is* the spoken line; there's nothing left to echo:
```ink
* [Budget cuts are common. You did your job by warning them.]
    ~ marcus_influence += 15
    -> sympathize_response
```

The engine displays the selected choice text as the player's dialogue when the choice is made — a following `You:` line is redundant at best and, since it silently duplicates what the player just "said", reads as a script error. Fold the intended spoken content into the bracket and delete the echo. This is the consistent pattern in `m01_first_contact` — no NPC ink file there follows a choice with a `You:` line.

A short non-verbal choice (staying silent, walking away without a word) is the one legitimate exception — e.g. `* [Say nothing, let her process]` or `* [Stay silent]` followed by `You: ...` to represent the silence itself. That's an action, not a stage-direction label standing in for dialogue.

#### Decision-terminal / computer menus

For `#speaker:computer` interactions (a terminal decision UI, not a person conversation), the same rule applies: phrase the option as the player's decision in the moment, not a UI action label.

❌ **WRONG:**
```ink
+ [Confirm — upload everything]
+ [Go back]
```

✅ **RIGHT:**
```ink
+ [Confirmed. Send it all.]
+ [Wait -- let me reconsider.]
```

### Choice kind icons: `#kind:`

A long menu is easier to scan when each choice says what kind of move it is. Put one `#kind:<name>` tag **inside the brackets** and the chat (face to face and phone) shows a small icon with one word beside it, left of the choice text. The word is always on screen, so touch players see it too:

```ink
+ [Where were you last night? #kind:ask]
+ [I'm from the gas board. #kind:trick]
+ [Let me carry that box for you. #kind:help]
+ [Look at this receipt I found. #kind:show]
+ [You took the ledger. #kind:accuse]
+ [I'll check your badge reader. #kind:tech]
+ [How's your day? #kind:say]
+ [I'll be off. #kind:leave]
```

| Tag | Word shown | Use it for |
|---|---|---|
| `ask` | Ask | a question |
| `trick` | Trick | a bluff or pretence |
| `help` | Help | offering or giving help there and then |
| `show` | Show | showing or handing over something found |
| `accuse` | Accuse | accusing someone |
| `tech` | Device | using a device or tool |
| `quest` | Quest | being told about, or finishing, a quest |
| `favour` | Favour | agreeing to do a favour, or telling them it is done |
| `con` | Con | a con that raises their influence; shows "+1 influence" |
| `rapport` | Rapport | bringing up something they posted; shows "From their post: +1 influence" |
| `say` | Say | plain talk and small replies ("Nice weather.") |
| `leave` | Leave | ending the conversation |

Tag every choice in a menu or none of them. A gap in a tagged menu keeps an empty column so the text lines up, and it tells the player that choice matters less. Use `say` for plain talk so it doesn't get that gap. A menu with no tagged choice looks as it always did.

Use `con` and `rapport` only on a choice shown by `con_<suspect>` or `rap_<suspect>`, with the event's `#moment:<id>` tag: the badge promises influence, so it must be paid. `trick` stays the kind for any other bluff. Say what a favour gives before the player agrees.

Give each choice one kind. If two fit, pick what the player is mainly doing. The kind describes the move, never the outcome: don't pick one to hint that a choice is right, risky or leads to a clue. A tag after the bracket is not on the choice, and dialoguelint (run by the validator) reports unknown kinds and misplaced tags. Icons don't make a long menu short: keep about six choices or fewer on show at once, retiring spent topics with `*` or conditions. `scenarios/test_choice_kinds` shows every kind.

### Choice gates: `#needs:`

Put `#needs:<global>` **inside the brackets** to show a choice greyed until that global is true. `#needs_reason:<key>` picks the line shown on the greyed choice; without it the player reads "Not yet. Find what this needs first."

```ink
+ [Ask about the locked ledger #needs:found_ledger #needs_reason:needs_ledger]
```

```json
"social": { "deduction": { "strings": { "needs_ledger": "You need to have seen the ledger." } } }
```

The global is an ink `VAR` or a `globalVariables` key. The key is either one of your own, starting `needs_` and defined in `social.deduction.strings` (plain text, cut at 120 characters), or an engine string key from `deduction-strings.js`. The validator errors on an unknown key and warns on an undeclared global.

### Showing an item: `#show_item:`

`#show_item:<item>` on a line shows that item's icon at the top of the conversation for about two seconds, then it fades. It sits clear of the words and the choices, and with reduced motion it only fades in and out. Person chats only (not phone chats, voicemail or email).

```ink
Handler: Write it in your casebook. #show_item:casebook
```

`<item>` is matched against the player's held items by id, then type, then sprite name, so the icon is the one in their bag. Anything else is read as the name of an object image the game loads at start (`this.load.image('casebook', ...)` in `js/core/game.js`), so `#show_item:casebook` always shows a picture. An item id the player doesn't hold yet shows nothing: use it only for something they carry, and use the image name otherwise. It changes nothing in the game. The validator errors on a tag with no name or no picture the browser can load, and warns when the item may not be held yet. `scenarios/test_show_item` shows it.

### Hub Structure Pattern

```ink
=== start ===
Maya Chen: Initial greeting here.
-> hub

=== hub ===
* [Player dialogue choice 1]
    -> topic_1

* [Player dialogue choice 2]
    -> topic_2

+ [Exit/Leave]
    #exit_conversation
    Maya Chen: Farewell response.

-> hub
```

**Key points:**
- **Hub always repeats** - Every topic knot must `-> hub` to keep conversation flowing
- **At least one `+` choice required** - Typically the exit option, ensures player can always leave
- `*` choices disappear once used, and stay gone after the chat is reopened or the game reloaded
- A face-to-face goodbye diverts back to the hub, never to END or DONE, so the chat has choices to show next time
- `+` choices appear every time the hub is reached
- Hub always loops with `-> hub` after handling topics
- Exit choice has `#exit_conversation` tag to close minigame
- Exit choice still gets NPC response before closing

**Important**: end a goodbye in a hub that uses `*` with `#exit_conversation` and a divert back to the hub, never with `-> END` or `-> DONE`. See [State Saving Strategy](#state-saving-strategy).

---

## Making Choices Matter: Consequence Design

A hub that loops and lets the player exit is the *mechanical* baseline. It is not enough. The most common quality problem in Break Escape dialogue is **flat choices** — options that read as meaningful but deliver the same result no matter which one the player picks. An interactive story earns its "interactive" only when choices change something the player can perceive.

### The flat-choice anti-pattern

A choice is flat when every branch converges on the same information or the same state with no observable difference. The player quickly learns their input is cosmetic and stops reading.

❌ **WRONG** — three "different" openings that all deliver the identical briefing:
```ink
=== start ===
* [You mean Derek. Social Fabric.]
    -> debrief_facts
* [Say that plainly. Who's behind this?]
    -> debrief_facts
* [Just tell me what it cost.]
    -> debrief_facts

=== debrief_facts ===
Agent HaX: Here is the complete rundown, identical regardless of what you just said.
-> hub
```

The tell: multiple choices diverting to the same knot with no variable set in between. If removing the choices entirely would lose nothing, they are decoration.

**Exposing different information is itself a valid consequence — just a lightweight one.** A choice where each branch teaches the player something *different* (asking the handler about the timeline vs. the patient risk vs. the adversary) is not flat: the player's curiosity changed what they know, and that is a real, perceivable result. This is common and entirely appropriate in **briefings and info-gathering conversations**, where letting the player pull on the threads they care about is the whole point. The spectrum runs from *identical content* (flat — fix it) → *different information* (fine, especially for briefings) → *different state that the story pays back later* (best, and what most in-mission and debrief choices should aim for). Tend toward the consequence end of that spectrum wherever a choice plausibly *could* change something later; reserve pure information-differentiation for moments (like a briefing) where the player is simply deciding what to learn.

✅ **RIGHT** — each choice records a stance the story reads later, *and* routes through a hub so no content is skipped:
```ink
=== start ===
* [You mean Derek. Social Fabric.]
    ~ player_cold = true
    -> debrief_hub
* [Say that plainly. Who's really behind this?]
    ~ player_shaken = true
    -> debrief_hub
```
```ink
// ...much later, the debrief pays the stance back:
{player_cold: Agent HaX: You saw the pattern before I named it. That's the job.}
{player_shaken: Agent HaX: You wanted it said plainly. Fine. It was Derek's playbook, run by someone new.}
```

### Convergent choices *are* correct — for stance, not outcome

Not every choice must fork the plot. When the player faces an **immovable** character — an ideological antagonist who cannot be talked out of their position — offering choices that all reach the same next beat is legitimate, because the player is choosing *how they stand*, not *what happens*. Ghost (the ransomware operative) and a committed inside asset are written this way on purpose: their monologue is going to land regardless, and the choices let the player pick their posture toward it.

The distinction that keeps this honest:

- **Legitimate convergence**: the *outcome* is fixed by character (a fanatic won't budge), but the *player's expressed stance* differs and, ideally, is remembered.
- **Flat choice**: the outcome is fixed by *laziness* — the writer routed everything to one knot to save effort, and nothing records that the choice happened.

If you find yourself writing convergent choices, ask: *is this immovable for a story reason, or did I just not build the branch?* If it is immovable, still set a stance variable so the convergence feels authored, not accidental.

### Wire consequences end-to-end with `#set_global`

The highest-value choices reach beyond the current conversation. A decision made talking to one NPC should be visible when the player talks to another, or in the closing debrief. This is done with **cross-file global state**, and it has three mandatory parts — miss any one and the payoff silently never fires:

1. **Set it** where the choice is made, with a `#set_global:<name>:<value>` tag:
   ```ink
   + [Pay the ransom. Save who you can save tonight.]
       #set_global:advised_board_pay:true
       #set_global:advised_board_refuse:false
       Dr. Kim: Then that's what I'll argue. If they ask who advised it, my name goes on it. Not yours.
       -> hub
   ```
2. **Declare it** in the scenario's `globalVariables` block (`scenario.json.erb`) so the engine knows it exists:
   ```json
   "advised_board_pay": false,
   "advised_board_refuse": false,
   ```
3. **Sync-and-read it** in whichever ink file pays it off, by declaring a matching `VAR` (the engine populates it at conversation open):
   ```ink
   VAR advised_board_pay = false
   VAR advised_board_refuse = false
   ```

Then the payoff can reckon the choice against what actually happened. The reward for wiring it fully is a moment that feels like the game *remembered*:
```ink
{advised_board_refuse and paid_ransom:
    Agent HaX: You told Kim to hold the line, and she spent her credibility stalling the board -- on your word. Then someone paid anyway. People remember that.
}
{advised_board_refuse and not paid_ransom:
    Agent HaX: And you kept your word to Kim. You said you'd get the keys without paying, and you did. That's rarer than it should be.
}
```

**Checklist for every `#set_global` you write:** is it declared in `globalVariables`? Is it `VAR`-declared in every ink file that reads it? Does *something* actually branch on it later? A global that is set but never read is a promise the game breaks.

### Consequences must not gate the critical path

Making a choice matter is not licence to soft-lock the player. If a "wrong" or merely *cold* choice withholds something the mission genuinely requires, you have built a trap, not a consequence. The rule: **consequence choices may change flavour, richness, tone, and side rewards freely — but anything on the critical path needs a redundant source.**

Worked example — the ward nurse rewards empathy by handing over a safe's override code directly; a purely transactional player gets sent to dig it out instead:
```ink
{showed_empathy:
    Nurse: The override's never changed in all my years -- it's the hospital's founding year. Take it and go.
- else:
    Nurse: There's a PIN safe on it. Old institutional code -- written down in half a dozen places if you actually look. I've patients to watch.
}
```
This is safe *only because* the code is independently discoverable (a desk note, a plaque, and a brute-force fallback device all exist). The cold player loses a shortcut, not the mission. Before gating anything behind a choice, confirm at least one other path to the same progress — or keep the gate purely cosmetic.

### Reward curiosity with real advantage

The inverse of punishing "wrong" choices: give the *engaged* player something worth engaging for. An optional question that yields genuine foreknowledge — a breadcrumb toward a later mystery, an early warning, a name — makes exploration pay without ever blocking the player who skips it. A receptionist who, only if asked, mentions the plainclothes stranger who never signs the visitor log hands the curious player a head start on unmasking that character later. It sets no puzzle flags and gates nothing; its whole value is that the choice *meant* something.

### Prefer a question-hub over lossy opening choices

A frequent debrief/briefing mistake: front-load the scene with a few big choices that each divert straight into a different slice of content — so picking one **skips** the others. The player makes one pick and never sees the rest. Instead, use a **question-hub**: stance/opening choices set state and funnel into a hub that offers each topic as its own repeatable option, then routes into the shared consequence spine. Nobody misses content; the choices colour it rather than truncating it. (This is the pattern the m02 closing debrief uses: two stance choices → `debrief_hub` → topic questions → the full mission-summary spine.)

### Continuity callbacks make a world feel authored

Choices resonate more when the story visibly remembers events beyond the current scene — prior missions, named characters, established canon. Referencing an earlier operation by name, tying a new antagonist's methods explicitly to an old one, or letting the player *ask* the question that surfaces the link all make the player's attention feel rewarded. Keep such references phrased for whatever state actually carries between missions: if an earlier outcome is not persisted, phrase the callback so it holds true either way ("whatever happened to him at Viral Dynamics") rather than asserting a result the player may not have produced.

### NPC-dialogue robustness: survive a knockout

Because knockout is permanent and the player can attack any NPC, a conversation that is the *only* way to complete a required task or hand over a gating item is a latent soft-lock. On the scenario side this is handled with `taskOnKO` (complete the stranded task on KO) and `globalVarOnKO` (let the debrief acknowledge the KO instead of contradicting it). When you write a conversation that gates progress, make sure its NPC has that safety net. The full treatment lives in the `scenario-design-review` skill (§2h) and `README_scenario_design.md`; flag it here so dialogue authors design with it in mind rather than discovering it in review.

---

## Core Design Pattern: Hub-Based Conversations

Break Escape conversations follow a **hub-based loop** pattern where NPCs provide repeatable interactions without hard endings.

### Why Hub-Based?

1. **State Persistence** - Variables (favour, items earned, flags) accumulate naturally across multiple interactions
2. **Dynamic Content** - Use Ink conditionals to show different options based on player progress
3. **Continuous Evolution** - NPCs can "remember" conversations and respond differently
4. **Educational Flow** - Mirrors real learning where concepts build on each other

## Standard Ink Structure

### Template

```ink
VAR npc_name = "Maya Chen"
VAR favour = 0
VAR has_learned_about_passwords = false

=== start ===
~ favour += 1
Maya Chen: Hello! What would you like to know?
-> hub

=== hub ===
* [Can you teach me about passwords?]
  ~ has_learned_about_passwords = true
  ~ favour += 1
  -> ask_passwords
* [Tell me something interesting]
  -> small_talk
+ [I should get going]
    #exit_conversation
    Maya Chen: See you around!
    -> hub

=== ask_passwords ===
Maya Chen: Passwords should be...
-> hub

=== small_talk ===
Maya Chen: Nice weather we're having.
-> hub
```

### Key Points

1. **Hub Section**: Central "choice point" that always loops back
2. **Exit Choice**: Use `+ [Player dialogue] #exit_conversation` (sticky choice)
3. **Variables**: Increment favour/flags on meaningful choices
4. **No Hard END**: Avoid `-> END` for loop-based conversations
5. **Player Dialogue**: Every choice written as spoken dialogue in brackets

## Exit Strategy: `#exit_conversation` Tag

### What It Does

When a player selects a choice tagged with `#exit_conversation`:
1. The dialogue plays normally
2. After the NPC response, the minigame closes automatically
3. All conversation state (variables, progress) is saved
4. Player returns to the game world

### Tag Placement

**Important**: The `#exit_conversation` tag must be placed on its own line **after** the choice, not inline with the choice text. This ensures the tag appears in the game engine's output where it will be detected.

✅ **CORRECT** - Tag on separate line:
```ink
+ [I need to go]
    #exit_conversation
    {npc_name}: Okay, come back anytime!
    -> hub
```

❌ **INCORRECT** - Tag inline with choice:
```ink
+ [I need to go] #exit_conversation
  {npc_name}: Okay, come back anytime!
  -> hub
```

### Usage

```ink
+ [I need to go]
    #exit_conversation
    {npc_name}: Okay, come back anytime!
    -> hub
```

### Important

- The NPC still responds to the choice
- Variables continue to accumulate
- Story state is saved with all progression
- On next conversation, story picks up from where it left off

### What a reopen does (face-to-face chats)

A player who closes a chat with X, or reloads the page, comes back to the choices they left, with the ink call stack intact. The knot's text does not run again from `start`, so a guard that only `start` (or another entry knot) tests is skipped: test it again in the knot that holds the choices, and route later scenes from the hub as well as from `start`. After `#exit_conversation` the next visit re-enters the knot that owns the choices, except inside a tunnel (`-> knot ->`), where the choices are kept as they were and their conditions are not checked again. Avoid conditional or world-dependent choices inside a tunnel. To check a scenario: `node scripts/ink_runtime_check/reopenwalk.mjs scenarios/<dir> [--all]`.

## Writing call and voicemail knots

This extends "Remote conversations: write for the mode" (which modes there are, and writing a text as a text). It covers the calls that ring (`ring`) and the contacts the player can ring (`call`); the scenario side is in `README_scenario_design.md` "Voiced phone calls".

### A call knot

A call lives in its own knot, apart from the contact's home knot. The home knot is the text thread (`start`, or whatever the scenario's `currentKnot` says). The call knot is what rings or what the Call button dials. Mark the first knot of every call `// lint: call-knot` on the line under its heading, so `dialoguelint` stops flagging call wording ("on the line", "you picked up") in it. The mark spreads along diverts to the rest of the call and stops at the home knot, so one mark per call is enough.

```ink
VAR call_answer_seconds = 0
VAR call_is_callback = false

=== start ===
Message me if you need anything.
+ [I'm done here. Bring me in.]
    #place_call:extract_call
    -> DONE

=== first_call ===
// lint: call-knot
Root flag's in, and you need to hear what's on it.
+ [Go on.]
    The ledger names three people. One of them is yours.
    #exit_conversation
    -> DONE

=== extract_call ===
// lint: call-knot
Meet me at the east door.
#exit_conversation
-> DONE
```

Here `first_call` rings (a `ring` mapping's `targetKnot`) and `extract_call` is dialled by the hub choice (a `call` entry).

Rules for a call knot:

- **Write speech.** Short turns, one thought per line, about ten NPC lines for the whole call. No links, lists, emoji, "sent you" or "see above". Voiced lines can't print variables, and they carry no inline stage directions: delivery goes in a `#delivery:` tag on its own line, never inside an inline conditional (`{flag: Line. #delivery: x}` breaks the TTS walker). `Narrator:` lines are shown muted and not spoken, so use them rarely.
- **End with `#exit_conversation`, then `-> DONE`.** On the last line or the last choice. A call whose story ends without the tag hangs up 2 s after its last line. The engine then moves the story to the home knot, so the thread afterwards reads as the thread.
- **Never divert to the home knot, a hub, or any knot the text thread also uses.** After `#exit_conversation` the phone keeps running the story until it reaches choices. A `-> hub` there types the hub's lines, unvoiced, inside the call, and the call's voicing then reaches into the hub. The validator warns on a call that reaches the home knot, and on a home knot that reaches a call. Only a contact with contact-level `voiced: true` (the lab's Dev) diverts home.
- **The home knot never routes into a call knot.** A thread opened by hand must not replay the call as silent texts. The call is delivered by the ring or the button.
- **The thread comes back on the home knot after every call.** Write the home knot so it reads right after a call as well as before one. If the thread already shows the home knot's lines, the engine settles on its choices without typing them again, so a hub line is not shown twice.
- **A contact who is only rung still needs a home knot that rests.** If it prints nothing and ends (`-> DONE`), the story is over: opening the thread by hand shows a "Conversation ended" notice and no choices, beside the Missed call row and its Call back button. Give it one choice whose whole text is in parentheses, looping home:

  ```ink
  === start ===
  + [(Close.)]
      #exit_conversation
      -> start
  ```

  On the phone, a choice whose whole text is one pair of parentheses (`(Close.)`, `(Hang up.)`) is taken without a player bubble or the sent sound, and is not kept in the thread. That holds inside a call too, so put a real reply in parentheses only when the player saying nothing is the point.
- **Where a call has several beats, give each its own knot** and list each in `call` (or ring it from its own mapping). Ringing again reruns the knot from the top, so the ink decides what a repeat says with visit counts or a `{once}` block.
- **Two records, one name.** Where two characters or records share a display name (HaX on the phone and in the room), prefix the co-speaker line with the record's exact id (`agent_0x99: …`, `hax_voice: …`), not the display name. The id match is case-insensitive, never matches `narrator` or `player`, and the bubble and subtitle show the display name. With an id prefix, scenario order doesn't decide who speaks.

### "Call me" means a call

A text, a hub line or a bark that tells the player to call or ring a contact appears only where that contact can be called for that beat: a `call` entry, a pending callback, or a hub choice carrying `#place_call`. Everywhere else, write "message me", "text me" or "tell me". The validator warns on a "call me", "ring me", "phone me", "call anytime", "call when" or "call back" for a contact with no `call` entry and no `ring`. It checks the contact, not the beat, so the rule is yours to keep: if HaX is callable only at the bring-in, her other texts say "message me".

The opposite also holds. Don't write an ink choice that fakes a call ("[Ring back.]" then "The number rings out."): once the contact has a `call` entry with `unavailable: "no_answer"`, the engine rings out for you.

### A hub choice that places a call

When a hub topic becomes a call, keep the choice and let it dial. The player picks the choice they know, and the lab sheet step that quotes it stays true.

```ink
+ {attack_prevented and not mission_complete} [I'm done here. Bring me in.]
    #place_call:extract_call
    -> DONE
```

The tag goes on its own line in the choice's body, then `-> DONE`. Three things go wrong otherwise:

- A tag inside or after the brackets (`[Bring me in.] #place_call`) never runs. The validator errors.
- A divert to the hub after the tag (`-> hub`) carries the hub's first line with it, and the phone would type that line just before dialling. The validator warns when the next line isn't `-> DONE`.
- The choice prints no NPC line; the call's knot speaks first. Don't add a "Sure, calling now" line above the tag.

`<knot>` must be one of the contact's `call` entries (mark a beat that only this choice dials `"button": false`). A bare `#place_call` dials what the Call button would. If the call rings out, the thread comes back on the home knot and shows the hub again.

### How the call came about: `call_answer_seconds` and `call_is_callback`

The engine writes two variables into a call's story, if the ink declares them. A story that doesn't declare them is untouched.

```ink
VAR call_answer_seconds = 0
VAR call_is_callback = false
```

| Variable | Value |
|---|---|
| `call_answer_seconds` | On an incoming call, the whole seconds the phone rang before the player answered. An auto-answer counts (it comes at 6 s at most), and so does ringing from an offer that a newer one replaced. Time queued behind something, time paused and time on hold don't count. Outgoing calls and callbacks: 0. |
| `call_is_callback` | `true` when the call is a callback connecting (the Call back button, the missed row's button, or `#place_call` (bare, or naming the callback's knot) dialling a pending callback). `false` on every other call. |

Both are set fresh on every load and never saved, so they are right even after a reload. Choose between whole lines with a conditional, and never print the number (voiced lines can't print variables):

```ink
=== first_call ===
// lint: call-knot
{
- call_is_callback: Thanks for ringing back.
- call_answer_seconds > 10: There you are. I was about to give up.
- else: Good, you're there.
}
```

- A call rings out at 20 s unless it has `untilAnswered`, so an ordinary call's slow-answer line must suit any wait from 11 to 19 s, and name no number. A call with `untilAnswered` can wait much longer.
- Each branch is its own spoken line and its own audio clip. Keep to two or three.
- Give a handler call that can be rung back a `call_is_callback` line, and a call that the player may leave ringing (`untilAnswered`, or any call where a wait means something) a `call_answer_seconds > 10` line. Callers who wouldn't care get neither: a stressed engineer who picks up on the first ring has no answer-delay line; a character who never thanks anyone for ringing back has no callback line.
- Declare the variables only in a contact that has a `ring` or a `call` entry, or the validator warns that they are always 0 or false.

### A voicemail knot

A missed call with `onMissed: "voicemail"` runs `ring.voicemailKnot` silently into the thread, so the player finds a message. Write it as one speaker with no replies.

```ink
VAR heard_vm = false

=== ring_vm ===
~ heard_vm = true
voice: You did not pick up. That is fine.
voice: Leave this with me. I will ring again.
-> DONE
```

- A line that starts `voice:` becomes a voice message with a play button, and is spoken in the contact's voice. The prefix is stripped. A line without it is an ordinary text in the thread, silent.
- It runs only when nothing of that contact is open (its thread, or a call with it). If the player declined with the thread open, the knot, and anything it sets, waits until they leave, and it may run after the contact's next call. Write it so it reads right then: set only flags that no later call depends on having been set first, or give the later call a branch for both orders. Don't make a hub choice in the same thread depend on a voicemail global at once.
- No choices, no `#exit_conversation`. The knot runs to its end and the thread is left on the home knot. Variables the knot sets (`heard_vm`) persist, so the home knot can read them on the next open.
- The knot is not part of the call, so it doesn't widen what the call voices. The voiced-line rules (no printed variables, no inline stage directions) apply to it as to a call. If `dialoguelint` flags call wording in a text line of it, mark the knot `// lint: call-knot`.
- A withheld caller (`withheld: true`) must have a voicemail knot: it is the only way back to what they had to say.

### A bring-in hand-off

When a call ends by starting a scene (HaX's "Bring me in." and the in-person debrief), the call still says its last line and ends `#exit_conversation`. The scene waits for the call, opens when it ends, and the phone does not reopen on top of it.

```ink
=== bring_in ===
// lint: call-knot
Forensics are ten minutes out. Anything you want, take it now.
+ [Bring me in.]
    #complete_task:call_in
    Loading dock. The van with no livery.
    -> bring_in_confirm
+ [Not yet. I'm still looking.]
    Fine. The site will keep.
    #exit_conversation
    -> DONE

=== bring_in_confirm ===
// lint: call-knot
+ [On my way. #ending_check]
    #set_global:debrief_go:true
    Stay sharp in there, and say nothing you don't have to.
    #exit_conversation
    -> DONE
```

- **The call-in task completes on the "[Bring me in.]" reply**, before the confirm choice. The ending check lists every optional objective still open, so a task that waited for the confirm would always be listed as unfinished.
- **`#ending_check` goes inside the confirm choice's brackets.** The engine asks before the choice is taken. "End the mission now" takes it. "Keep going" takes nothing: the call hangs up and the phone closes, so the player is back in the room, and the debrief global is never set. The hub's sticky choice rings the call again next time. Never put `#ending_check` on a line or after the brackets in a call. "Keep going" would then drop every line and tag of the reply, and the call would hang up 2 s later with nothing said.

**One-warning variant (m05).** The two-step confirm above costs the player a second "are you sure". m05 uses one warning instead: the task completes when the extract call opens (`extract_call` runs `#complete_task:call_in_after_sweep` after its all-flags guard), and the single "[Bring me in. #ending_check]" choice carries the ending check, with no confirm knot. Its reply sets `mission_complete`, says the hand-off lines and ends `#exit_conversation`. This works because the call only opens once every flag is held, so the list of open optional objectives is already final when the choice is shown. Use the two-step form when the task must wait for the player to commit.

Put the hand-off line after the choice, so the player hears it before the scene opens. A bring-in is two to four NPC lines, then the hand-off. It never reviews the mission ("Let's go over what happened" belongs to the debrief). Each mission's bring-in has its own opening, its own reply to "[Bring me in.]", its own "Not yet" reply and its own last line, tied to that mission's story.

### Openings that don't all sound the same

A handler who rings a dozen times a game, and several missions that each have a bring-in, can sound like one call heard again and again. For every call you write:

- **Open on the beat, not on a greeting.** The first line says why she rang or picked up, in words tied to this mission: "Sixty-one. You were right not to trust their screens." or "Root flag's in, and you need to hear what's on it." No "Agent, it's HaX" unless the moment calls for formality.
- **Use the two variables differently in each mission.** HaX dry and patient in one ("Took your time. Fine, nothing's on fire yet."), clipped in another when something is at risk ("There you are. That dial won't wait."), relieved after a long ring in a third. A callback can be thanked, teased, or skip straight to business.
- **No line twice across missions.** Every HaX phone record has the same voice block, and a TTS clip is keyed by text plus voice, style and language. The same sentence in two missions' call knots is one clip played twice. This covers the opening line, the last NPC line of every call, and every line of a bring-in. Before you use a line, grep the other missions' call knots for it.
- **Vary the shape within a mission.** No more than one handler call opens with the same kind of line (status report, question, reaction to a find). Read the openings of every call in the mission side by side.
- **Fixed strings only.** Choose between whole lines with conditionals; never `{call_answer_seconds} seconds`.
- **Other callers use the variables only where they fit the person.** One who enjoys keeping the player waiting can comment on the wait. One who never thanks anyone doesn't thank them for ringing back.

## Handling Repeated Interactions

Break Escape uses Ink's built-in features to manage menu options across multiple conversations.

### Understanding Choice Types: `*` vs `+`

Before diving into patterns, understand the fundamental choice types:

**`*` (non-sticky choice), the default**
- Appears only once, then disappears from the menu
- Still gone when the chat is reopened and after a reload
- Use for: topics and one-off moments

**`+` (sticky choice)**
- Appears every time the hub is reached
- Use for: the exit, and the few things worth repeating

**Critical**: Every hub MUST have at least one `+` choice (typically the exit option) to ensure players can always leave the conversation.

### Pattern 1: Remove a Choice After It Is Used

`*` does this on its own:

```ink
=== hub ===
* [Who are you?]
    -> introduction
+ [Goodbye.]
    #exit_conversation
    -> hub
```

### Pattern 2: Change the Choice on Repeat

Offer the question once, then a sticky reminder. `asked_question` is needed because the second choice depends on it.

```ink
VAR asked_question = false

=== hub ===
* [Where is the server room?]
    -> question
+ {asked_question} [Where was the server room again?]
    -> question_reminder
+ [Goodbye.]
    #exit_conversation
    -> hub
```

### Pattern 3: Show Choices Based on Progress

Put the condition before the bracket. Use `{not x}` when something else sets `x`, or two choices retire together:

```ink
VAR favour = 0
VAR door_open = false

=== hub ===
* {favour < 5} [Could you open the door, please?]
    -> polite_ask
* {favour >= 5} [Open the door for a friend?]
    -> friend_ask
+ {not door_open} [What would it take to get that door open?]
    -> door_hint
+ [Goodbye.]
    #exit_conversation
    -> hub
```

### How Variables Persist

Variables are automatically saved and restored:

```ink
VAR conversation_count = 0

=== start ===
~ conversation_count += 1
NPC: This is conversation #{conversation_count}
-> hub
```

**Session 1:** conversation_count = 1  
**Session 2:** conversation_count = 2 (starts at 1, increments to 2)  
**Session 3:** conversation_count = 3  

The variable keeps incrementing across all conversations!

## State Saving Strategy

### Automatic Saving

- State saves **immediately after each choice** is made
- Variables persist across multiple conversations
- No manual save required

### What Gets Saved

```javascript
{
  storyState: "...",          // Full Ink state (for resuming mid-conversation)
  variables: { favour: 5 },   // Extracted variables (used when restarting)
  timestamp: 1699207400000    // When it was saved
}
```

### Resumption Behavior

Reopening a chat, or reloading the game, restores the full story state, including which `*` choices have been used. That holds after `-> DONE` too. But a face-to-face story that has run to END or DONE has no choices waiting: a person set to `restartOnRetalk: false` then shows only the end message. So every face-to-face goodbye takes `#exit_conversation` and diverts back to the hub.

After a reload, a new version of the ink (or a phone story too large to save) also starts the story afresh. Anything that must never be offered twice needs a variable.

1. **Mid-Conversation Resume** (has `storyState`)
   - Story picks up exactly where it left off
   - Full narrative context preserved
   
2. **After END or DONE**
   - The story has nowhere to resume, so the chat restarts at a knot
   - Variables are kept
   - Used `*` choices stay used
   - With `restartOnRetalk: false`, the person shows the end message and no choices

## Advanced Patterns

### Favour/Reputation System

```ink
VAR favour = 0

=== hub ===
{favour >= 5:
  + [You seem to like me...]
    ~ favour += 1
    -> compliment_response
}
+ [What's up?]
    ~ favour += 1
    -> greeting
+ [Leave]
    #exit_conversation
    -> hub
```

### Unlocking Questlines

```ink
VAR has_quest = false
VAR quest_complete = false

=== hub ===
{not has_quest:
  + [Do you need help?]
    ~ has_quest = true
    -> offer_quest
}
{has_quest and not quest_complete:
  + [Is the quest done?]
    -> check_quest
}
+ [Leave]
    #exit_conversation
    -> hub
```

### Dialogue That Changes Based on Progress

```ink
=== greet ===
{conversation_count == 1:
  {npc_name}: Oh, a new face! I'm {npc_name}.
}
{conversation_count == 2:
  {npc_name}: Oh, you're back! Nice to see you again.
}
{conversation_count > 2:
  {npc_name}: Welcome back, my friend! How are you doing?
}
-> hub
```

## Story goals

Every mission's dialogue is judged against these:

- **Agency.** The player makes real choices that change what happens, not just how a line is worded (see "Making Choices Matter").
- **Each interaction tells the next part of the story.** After every conversation the player knows something new, has a new lead or lever, or sees the situation get worse. They should want to keep going and feel the story moving.
- **Stakes are high and felt.** Characters act as if the clock is running. Remind the player of the stakes through what people say and do, not by restating figures.
- **Natural people.** Urgency, briskness, and casual or formal speech come from who the character is and what is happening to them right now. A night nurse in a crisis talks differently from a director in a briefing room.
- **Good pace.** No conversation stalls the story. Background characters get to the point.
- **Short or deep, the player's choice.** The player can leave any conversation after a few lines and still have what they need to move on, or stay and dig deeper. Put the essential lines first and the optional depth in the hub.
- **Every NPC has a purpose the player can see.** An NPC who is not on the plot path gives a task, a lever, a clue or colour that pays off, and makes that clear quickly. A player who has talked to everyone in a room should know what they are meant to be doing.

## Concision

Conversations should be quick, entertain, immerse and tell the story, then get out of the way. Most lines are fine; the failure is a line that speaks a lot and says little. Write each line tight the first time, so review has little to cut (the `npc-dialog-review` skill, check 2l, applies these as P1 to P14).

- **One thought, one sentence.** Three short sentences saying one thing become one. Not "So. Here we are. You've heard my reasoning. You've seen the evidence." but "You've heard my reasoning. Your call."
- **One well-made sentence, not stubs.** Don't break one instruction or list into fragments with full stops ("A different password for every account. Kept in a manager. And deny anything you didn't start."). Write it as one sentence a person would say. Short sentences are fine when each makes a different point. Read it aloud: if you wouldn't pause at a full stop, join the sentences.
- **Don't announce.** Skip "It comes down to three habits." and "do the same thing every time:". Say the habits.
- **No tails.** Don't end on a softener, a sum-up or directions the screen already gives ("so have a read before you go").
- **Speech punctuation.** No semicolons, dashes or list colons in spoken lines; use a full stop, a comma or "and".
- **Say it plainly, no riddles.** People don't talk in teasers. Each line carries its own meaning: no line whose point only arrives later ("That's the easy half, and it's the half everyone plans for"), no metaphor in place of an instruction ("it's a confession if anyone sees you do it" means "if staff see you pick a lock, your cover's gone"), and no quotable button on the end of every line. Voice comes from word choice and attitude, not withheld meaning.
- **Start at the point.** No "Look, here's the thing", "Wait. I want to be sure I've read this right." before a plain statement.
- **Do not retell.** Before writing a fact, check whether the player already has it (briefing, objective, item, another NPC, an earlier knot). If so, give a nod ("the projections") or say nothing. Tell each fact once, in the best place.
- **Stop when it lands.** Do not explain a joke, a clue or a feeling, and do not close with a moral ("Not every agent would have cared").
- **Cut padding.** No empty intensifiers ("this is the part where your choices matter most"), no list of three where one item carries it, no "it's not X, it's Y".
- **Four NPC lines in a row without a choice need a reason.** Each carries a new fact, a turn or character. Otherwise cut, or give the player a choice.
- **Mannerisms are allowed, on purpose.** A rambling or verbose character is fine when written that way; say so in the character's notes so reviewers leave it alone.
- **Teaching content keeps its length, facts stay.** Do not pad the lesson, and do not cut a line a puzzle or global depends on.

## Anti-Patterns (Avoid These)

❌ **The starved knot: a re-enterable knot where every choice is once-only (`*`)**

This is the single most common way a Break Escape conversation breaks at runtime, and
it compiles perfectly.

```ink
=== chen_provides_access ===
Robert Chen: Here's a Level 1 keycard.

* [Thanks. I'll start with the records]     // all three are once-only
    -> end_professional
* [I appreciate your cooperation]
    -> end_grateful
* {discussed_optigrid} [About those contractors...]
    -> optigrid_details
```

*Problem: the knot has four inbound diverts. On the second arrival the first two
choices are spent and the third is gated off, so the choice list is **empty**. Ink
falls off the end of the knot and raises `RUNTIME ERROR: ran out of content`. In
m04 this exact shape accounted for the great majority of ~1,700 failing paths across
seven knots.*

*Better: keep the once-only topics and add one always-available exit. A hub must never
be able to run dry.*
```ink
=== chen_provides_access ===
{not chen_provided_keycard:
    Robert Chen: Here's a Level 1 keycard.
    ~ chen_provided_keycard = true
}

* [Thanks. I'll start with the records]
    -> end_professional

* {discussed_optigrid} [About those contractors...]
    -> optigrid_details

+ [That's everything for now.]               // always available: the safety net
    #exit_conversation
    -> chen_provides_access
```

**The rule:** *any knot that can be entered more than once needs at least one `+`
choice that is never conditional.* Usually that is the exit. The other choices can be
`*`, apart from the ones listed under "Do not retire" in
[Choice Types](#recommended-npc-structure-required).

**Where it bites hardest:** a knot named as an NPC's `currentKnot`, any `hub`, and any
knot that a "one more thing…" / "anything else?" option loops back to. The engine
re-navigates to the current knot every time a conversation re-opens
(`phone-chat-minigame.js:478-482`), so entry knots are re-entered constantly.

**How to catch it:** a depth-first walk of the choice tree does *not* reliably find
this — it caps out before revisiting a hub enough times to starve it. Drive the
conversation for a few hundred steps under several choice strategies and assert the
choice list never empties. See `scripts/ink_runtime_check/loopcheck.js`.

❌ **Hard Endings Without Hub**
```ink
=== conversation ===
{npc_name}: That's all I have to say.
-> END
```
*Problem: Player can't interact again, variables become stuck*

❌ **Showing Same Option Repeatedly**
```ink
=== hub ===
+ [Learn about X] -> learn_x
+ [Learn about X] -> learn_x  // This appears EVERY time!
```
*Better: use `*` for a topic asked once*

❌ **Forgetting to Mark Topics as Visited**
```ink
=== hub ===
+ [Ask about passwords]
    -> ask_passwords

=== ask_passwords ===
NPC: Passwords should be strong...
-> hub
```
*Problem: Player sees "Ask about passwords" every time*

*Better: make it once-only*
```ink
=== hub ===
* [Ask about passwords]
    -> ask_passwords
+ [That's all for now.]
    #exit_conversation
    -> hub
```

❌ **Mixing Exit and END — in a hub conversation**
```ink
=== hub ===
+ [Leave] #exit_conversation
  -> END
```
*Problem: Confused state logic, and the NPC can never be talked to again. In a
looping conversation use `#exit_conversation` and return to the hub.*

✅ **…but a linear cutscene should end.** Opening briefings and closing debriefs are
not hubs: they play once and stop. There, `#exit_conversation` followed by `-> END` is
the correct pattern, and returning to `start` instead is a bug — `start`'s once-only
choices are already spent, so it runs out of content.
```ink
=== mission_departure ===
Agent HaX: Good luck. Go.

#exit_conversation

-> END
```
*Reference: `m01_opening_briefing.ink:224-225` and `m01_closing_debrief.ink:913-914`
(gold standard); `m02_opening_briefing.ink:227-229` and `m02_closing_debrief.ink:809-811`
follow the same pattern. Note `scripts/compile-ink.sh` warns on every `END` it sees; that
heuristic cannot tell a cutscene from a hub, and m01 itself trips it.*

❌ **Conditional Without Variable**
```ink
=== hub ===
+ {talked_before: [Remind me]}  // 'talked_before' undefined!
    -> reminder
```
*Better: Define the variable first*
```ink
VAR talked_before = false

=== ask_something ===
~ talked_before = true
-> hub
```

## Remote conversations: write for the mode

A conversation is shown in one of five ways, and its ink has to read right in the way it is shown. The phone calls audit (November 2026) found ink written as a call but configured as a text thread, and text threads that promised a ring.

| Mode | How it is configured | How it should read |
|---|---|---|
| Text thread | phone-chat contact, no `voiced` | short texts; history stays on screen; nothing spoken |
| Voiced phone call | `voiced: true` on the phone-chat mapping or its `timedConversation`; a `ring` (a call that rings, answer or decline) or a `call` entry (a contact the player can ring); contact-level `voiced` only through a pretext `callLaunch`. See "Writing call and voicemail knots" | speech: short turns, one thought per line; only the call's own knots are voiced, never the contact's home knot or hub |
| Video call | `conversationMode: "video-call"` or `timedConversation.videoCall` | person-chat framed as a call: speech, and the caller can see the player |
| In person | person-chat | speech in the room; narration for actions |
| Voicemail or recording | `type: "phone"` object with `voice` and `ttsVoice`; or a missed `ring` with `onMissed: "voicemail"` and `voicemailKnot` (its `voice:` lines). See "A voicemail knot" | one speaker, no replies |

**Write a text as a text.** A text thread never says "Pick up", "I'm ringing you", "Take it when it rings", "on the line" or "Call me" unless a real call follows from that thread. If the call opens at once (a forced call), the text before it says nothing about ringing. The same rule covers what surrounds the thread: an objective titled "Call Marcus Webb", an object description that mentions "speed dial", or a lab sheet telling students to "phone three people" are all wrong when those contacts are text threads (sis02, sis03, lab_physical_pentest). Write "Message", "text" or "contact".

**Write a call as a call.** Spoken, short, no links or lists. A call beat runs to about ten NPC lines and ends `#exit_conversation` then `-> DONE`. Before finishing a mission's calls, list the opening and closing line of every call in it, and of the same handler's calls in other missions, and change any that repeat a shape or a sentence. A handler who rings the same way every time stops sounding like a person.

**Debriefs.** The end-of-mission debrief is an in-person scene by default, because that carries the weight (user, 2026-11-12). Vary it where the story puts the speaker elsewhere: m07's Netherton on the secure link, m04's Vance on the line.

**Same character, two records.** A character who appears both in the room and on the phone (HaX in m09 and m10: `hax_voice`/`hax_post` in person, `agent_0x99` on the phone) has two NPC records with one `displayName`. A `Agent HaX:` prefix resolves to whichever record was registered first, which is the wrong one in some scenes. So:
- Name a co-speaker line in someone else's story by id (`agent_0x99: …`), never by the shared display name.
- Give each record the voice style for where she is: m01's in-person briefing or debrief style in the room, the phone style on the phone (user, 2026-11-12).
- Give the phone record the in-person record's `spriteTalk`, `spriteVisemes` and `spriteConfig`, so an id-prefixed line draws her portrait and lip sync instead of the default sprite. Never `spriteSheet`: the validator forbids it on a phone record.

### Texts that carry progress

When a handler's update arrives as a text with a toast (`sendTimedMessage` with `targetKnot`, the m09 HaX read-outs), the knot plays when the player taps the toast. Opening the thread by hand re-runs the hub instead. If the read-out sets a global another beat waits on, or gives an item, a player who ignores the toast misses it. The m09 pattern that fixed this, in `m09_phone_agent0x99.ink`:

- **Route pending read-outs from the top of the hub knot**, not only from `start`: a reopened thread re-runs the hub, while `start` runs only on a fresh story. Order the guards; a pending voiced scene goes first and holds the read-outs back.
- **Two levels per read-out:** finished goes to the hub; started but not finished goes to an `ask` stitch that offers the read-out's remaining choices. Without the second level, a player who closes the thread at the first choice and reopens after any global changes lands on the hub and skips the rest (m09 flag 1 lost its Tomb Beta line this way).
- **Make each read-out knot idempotent:** its first line diverts to the hub if it has already been heard, so a toast tap after a hand-opened read-out plays nothing twice and gives no second item.
- **Use an ink-local shadow flag** set on the knot's first line for these guards. A `#set_global` tag takes effect only after the next choice list is built, so a guard that reads the global in the same session still sees the old value.
- **Stop texts that are no longer needed** with `skipIfGlobal` on the timed message (it is checked at delivery and on the toast).
- **Survive a reload:** a per-text latch global plus a `game_loaded` backstop that resends only while the latch is unset. Space texts from one event at least 4 s apart (the validator warns otherwise).

## Common ink bugs (pass 4)

These came up in more than one mission during the pass-4 dialogue reviews and playtests (October 2026). Most are caught by `node scripts/ink_runtime_check/dialoguelint.mjs scenarios/<mission>/` (rule name in brackets); the rest are for the reviewer. `README_scenario_design.md` ("Common bugs and how to avoid them") has the scenario-file side.

**0. A line that starts with a stage cue becomes a choice** (`emote-as-choice`, error). In ink a line beginning `*` is a choice, so `*leans in* Fine.` on its own line is not an emote. It hides behind a speaker prefix (`Ghost: *leans in* Fine.` is safe) and appears when the prefix is stripped, as happened in m02's phone ink. Move it to a `#delivery:` tag if it says how the line is spoken, make it a `Narrator:` line if it is an action, or cut it (see "Voiced lines hold only spoken words").

**0b. Reopened chats resume at the hub, not at `start`.** The engine reopens a person-chat at the knot the player left (usually the hub). Lines placed in `start` only play on a first meeting or after a page reload. Put "something changed since last time" reactions in the hub's re-entry line, keyed on a variable. Ink variables survive a page reload (the engine saves `npcInkVariables`); visit counts and the story position don't.

**1. A first meeting that falls into the return visit** (`choice-fallthrough`). Ink doesn't stop at choices: it keeps running to the end of the flow and gathers every choice it passes. So a block that offers choices and is followed by more content prints that content as well, and merges both sets of choices. In m06, Dani, Priya and Satoshi greeted a first-time visitor with "Hi again":
```ink
// ❌ first block flips the flag, so the second block runs too
{first_meeting:
    ~ first_meeting = false
    Dani: You're the regulator, yeah?
    + [Mostly?] -> hub
}
{not first_meeting:
    Dani: Hi again. What's up?
    -> hub
}
// ✅ one block, with - else:
{first_meeting:
    ~ first_meeting = false
    Dani: You're the regulator, yeah?
    + [Mostly?] -> hub
- else:
    Dani: Hi again. What's up?
    -> hub
}
```

**2. A resting knot that prints nothing** (`blank-reentry`, person-chat). After `#exit_conversation` the story is saved where it diverts to, and a re-talk re-enters that knot (person-chat re-navigates to the knot, not the stitch, that owns the saved choices). If the knot opens straight on its choices, the player gets the buttons with no fresh line; playtesters read it as a blank screen (m03 receptionist and Victoria, m04 Vance, m08 Netherton). The engine may fall back to re-showing the last line, but a re-entry line gives better context. Add one, and skip it once after a goodbye so the farewell batch doesn't end on a greeting. Vary it, or it repeats after every topic (m06 Irina's "I'm still here, and still yours" after each answer):
```ink
=== hub ===
{hub_quiet:
    ~ hub_quiet = false          // set to true on every exit choice
- else:
    Receptionist: {&What else can I help with?|Anything else?|Ask away.}
}
+ [...]
```
Phone inks are the exception: the thread shows the history, and a phone resting knot should hold choices only (the pass-3 re-navigation rule).

**3. An influence tag that lands on narration** (`tag-on-narrator`). A tag on its own line attaches to the next line of text. Before a divert, that's the first line of the next knot; if that line is `Narrator:`, the "+ Influence" popup shows over the narration (m06 Irina's evidence scene). Put the tag directly above a line the NPC speaks.

**4. The contact's own name in a phone ink** (`phone-self-prefix`). Phone lines take no `Name:` prefix for the contact (m01's phone ink has none); keep a prefix only when someone else speaks. `Narrator:` lines render as narration in both chats; use them sparingly on the phone.

**5. A spoken goodbye with no answer** (`exit-no-reply`). The engine shows the chosen text as the player's own bubble. If the choice then goes straight to `#exit_conversation` (or `END`), the chat closes on the player's words, waiting for a click (m08 "[I'll leave you to it.]", "[Understood, Director.]"; m03 "[She is. Goodnight.]"). Give the NPC a one-line reply. Put the tag on its own line after the reply, or above it, never ahead of a divert that leaves the reply behind:
```ink
+ [I'll leave you to it.]
    Off-Duty Agent: Shut the door on your way.
    #exit_conversation
    -> hub
```

**6. Asterisk cues** (`stage-cue-in-info`, `stage-cue-density`). `*a beat*` shows on screen as written and steers the voice. m01 uses about one per 37 spoken lines. Never put one on a line carrying a number or a code ("\*reading\* Two hundred and forty." in m07): the player has to read past it to get the information.

**7. "Not X. Y."** (`not-x-but-y`). The two-sentence form ("Not doubt. Irritation."), the pronoun form ("She is not startled. She has been waiting.") and "like X, and not Y" are the same AI tell as "it's not X, it's Y", in narration as much as in dialogue. A villain may keep one per scene.

**8. A timed text repeated as the first line** (validator). A bark or `sendTimedMessage` text appears before the chat opens. If the knot then opens on the same words, the player reads them twice (m07 Architect, "Agent 0x00. Don't look for the trace."). Make the bark a teaser.

**9. Variables nobody sets** (validator). A `VAR` read in a condition, never assigned with `~`, and with no scenario global of the same name to sync in, is fixed at its default (m06 `recruitment_accepted`). A `#set_global` name missing from `globalVariables` is usually a typo.

**10. A hub with too many choices** (`crowded-hub`, check). A knot whose choice block can offer more than ten choices at once (sticky, once-only and conditional all count) buries the topic that matters now; the m02 phone hub reached 20 buttons in a playtest. Order by relevance: topics that arrive later in the mission go first in the ink, so the newest, most relevant choices sit at the top (see m01's handler hub, `m01_phone_agent0x99.ink`, knot `support_hub`), and retire spent topics with `*` (or a `not topic_given` guard where something else needs to know). Fold related offers into one button with a choices-only follow-up knot (m02 `field_guides`). The rule skips a hub where nearly every conditional choice carries a `not` guard and the unconditional ones sit last, which is the m01 shape.
```ink
// m01 support_hub: late-mission topics first, each retired once used, fixed choices last
+ {entropy_reveal_read and (player_aborted_attack or player_launched_attack)} [Operation Shatter resolved — I'm ready for debrief]
+ {derek_office_locked_seen and not derek_office_entered} [Derek's office is locked — how do I get in?]
+ {server_room_entered and not ssh_flag_submitted and not ssh_hint_given} [SSH brute force help]
+ [Got any general advice?]
+ [I'm good for now]
```

**11. For the reviewer** (no lint):
- `#speaker:` tags don't choose the speaker. Person-chat acts only on `#speaker:player` and `#speaker:npc[:id]`; a two-part tag like `#speaker:analyst` is ignored and the `Name:` prefix decides (m06). Write the prefix.
- Status answers ("Where do I stand?", "Remind me where we are", "What's the clock?") must branch on the globals that change, down to the step the player is on. Four missions had a recap that went stale halfway through.
- A choice can only quote or answer what the player has heard on this route. Check every choice against each way into its knot (m03 "[…I signed myself in.]" after a KO route; m04 Relay answering a reply nobody gave).
- Don't say the same fact twice in a row, across a choice and its reply, or across two speakers (m04 gate guard, Vance's phone opener, the debrief's "Voltage is out through the dock").
- Don't put a `#delivery:` tag inside an inline conditional (`{flag: Line. #delivery: quietly}`). Inklecate emits an unbalanced tag pair, and the server's line walker fails on it, which can take down voicing for the whole mission. Put the conditional around whole lines instead.

## Debugging

### Check Saved State

```javascript
// In browser console
window.npcConversationStateManager.getNPCState('npc_id')
```

### Clear State (Testing)

```javascript
window.npcConversationStateManager.clearNPCState('npc_id')
```

### View All NPCs with Saved State

```javascript
window.npcConversationStateManager.getSavedNPCs()
```

## Testing Your Ink Story

1. **First Interaction**: Variables should start at defaults
2. **Make a Choice**: Favour/flags should increment
3. **Exit**: Should save all variables
4. **Return**: Should have same favour, new options may appear
5. **END or DONE (if used)**: Variables and used `*` choices are kept and the chat restarts at a knot; check it still has a choice to offer

## Real-World Example: Security Expert NPC

Here's a complete example showing all techniques combined:

```ink
VAR expert_name = "Security Expert"
VAR favour = 0

VAR learned_passwords = false
VAR learned_phishing = false
VAR learned_mfa = false

VAR task_given = false
VAR task_complete = false

=== start ===
~ favour += 1
{expert_name}: Welcome back! Good to see you again.
-> hub

=== hub ===
// Once only
* [I'd like to learn about cybersecurity]
    -> introduction

// Asked once, then a follow-up asked once
* [How do I create strong passwords?]
    -> learn_passwords
* {learned_passwords} [Tell me more about password security]
    -> passwords_advanced

// Unlocked by earlier topics
* {learned_passwords} [What about phishing attacks?]
    -> learn_phishing
* {learned_phishing} [Any new phishing threats?]
    -> phishing_update
* {learned_passwords and learned_phishing} [I've heard about multi-factor authentication...]
    -> learn_mfa
* {learned_mfa} [More about multi-factor authentication?]
    -> mfa_advanced

// Tasks
* {learned_passwords and learned_phishing} [Do you have any tasks for me?]
    ~ task_given = true
    -> task_offer
* {task_given} [I completed that task]
    ~ task_complete = true
    ~ favour += 5
    -> task_complete_response
* {favour >= 8} [You seem to trust me now...]
    ~ favour += 2
    -> friendship_response

+ [Leave]
    #exit_conversation
    {expert_name}: Great work! Keep learning.
    -> hub

=== introduction ===
{expert_name}: Cybersecurity is all about protecting data and systems.
{expert_name}: I can teach you the fundamentals, starting with passwords.
-> hub

=== learn_passwords ===
~ learned_passwords = true
~ favour += 1
{expert_name}: Strong passwords are your first line of defense.
{expert_name}: Use at least 12 characters, mixed case, numbers, and symbols.
-> hub

=== passwords_advanced ===
{expert_name}: Consider using a password manager like Bitwarden or 1Password.
{expert_name}: This way you don't have to remember complex passwords.
-> hub

=== learn_phishing ===
~ learned_phishing = true
~ favour += 1
{expert_name}: Phishing emails trick people into revealing sensitive data.
{expert_name}: Always verify sender email addresses and never click suspicious links.
-> hub

=== phishing_update ===
{expert_name}: New phishing techniques are emerging every day.
{expert_name}: Stay vigilant and report suspicious emails to your IT team.
-> hub

=== learn_mfa ===
~ learned_mfa = true
~ favour += 1
{expert_name}: Multi-factor authentication adds an extra security layer.
{expert_name}: Even if someone has your password, they can't log in without the second factor.
-> hub

=== mfa_advanced ===
{expert_name}: The most secure setup uses a hardware security key like YubiKey.
{expert_name}: SMS codes work too, but authenticator apps are better.
-> hub

=== task_offer ===
{expert_name}: I need you to audit our password policies.
{expert_name}: Can you check if our employees are following best practices?
-> hub

=== task_complete_response ===
{expert_name}: Excellent work! Your audit found several issues we need to fix.
{expert_name}: You're becoming quite the security expert yourself!
-> hub

=== friendship_response ===
{expert_name}: You've learned so much, and I can see your dedication.
{expert_name}: I'd like to bring you into our security team permanently.
-> hub
```

**Key Features Demonstrated:**
- ✅ `*` for topics asked once
- ✅ One sticky `+` exit
- ✅ Conditionals for unlocking content
- ✅ Variable tracking (learned_X, favour)
- ✅ Task progression system
- ✅ Friendship levels based on favour
- ✅ Proper hub structure

---

## NPC Influence System

### Overview

Every NPC can track an **influence** variable representing your relationship with them. When influence changes, Break Escape displays visual feedback to the player.

**Use an influence variable wherever it plausibly fits.** Any NPC the player can build rapport with — allies, gatekeepers, witnesses, suspects — should track influence so the player gets visible feedback that their approach is landing. Reserve "no influence var" for NPCs where rapport is genuinely meaningless (pure ambient one-liners, in-bed patients, a text terminal, or a cutscene handler gated on knowledge flags rather than relationship).

**Name it `influence`, or `<name>_influence` for a per-NPC scalar** (`marcus_influence`, `kim_influence` are good — they read clearly and the tags still apply). **Do not invent parallel rapport scalars** like `trust_level`, `relationship_score`, or `friendliness` — collapse them into the one influence variable. A derived *boolean threshold* flag (e.g. `marcus_trusts_player = marcus_influence >= 20`) is fine; a second competing numeric rapport track is not.

**CRITICAL REQUIREMENT**: You MUST include `# influence_increased` after every `influence +=` statement and `# influence_decreased` after every `influence -=` statement. These tags are required for the game to display visual feedback to players. This applies regardless of the variable name used (e.g., `influence`, `marcus_influence`, `rapport`, `favour`). A `+= 0` no-op needs no tag (nothing changed).

> **Social-engineering characters are different.** The rule above is for ordinary NPCs. A character with a `social.characters` entry (the mail/pretext influence system — see `README_scenario_design.md`, "Influence") uses a separate tag family, `#influence_gained[:N]` / `#influence_lost[:N]` / `#influence:N`, that **moves the value itself**. For those characters, move the value exactly one way (a direct `~ char_influence += N`, or one of those tags, or `se_influence()`) and do not add a second. `#influence_increased` / `#influence_decreased` on a social character are popup-only (they never change the value), so do not pair them with a `+=` to "show" it — use `#influence_gained` / `#influence_lost`, which move the value and show the toast together.

### Implementation

#### 1. Declare the Influence Variable

```ink
VAR npc_name = "Agent Carter"
VAR influence = 0
VAR relationship = "stranger"
```

#### 2. Increase Influence (Positive Actions)

When the player does something helpful or builds rapport:

```ink
=== help_npc ===
Agent Carter: Thanks for your help! I really appreciate it.
~ influence += 1
#influence_increased
-> hub
```

**Result**: Displays green popup: **"+ Influence: Agent Carter"**

**CRITICAL**: You MUST include `#influence_increased` immediately after every `influence +=` statement. Without this tag, the game will not display the visual feedback to the player.

#### 3. Decrease Influence (Negative Actions)

When the player is rude or makes poor choices:

```ink
=== be_rude ===
Agent Carter: That was uncalled for. I expected better.
~ influence -= 1
#influence_decreased
-> hub
```

**Result**: Displays red popup: **"- Influence: Agent Carter"**

**CRITICAL**: You MUST include `#influence_decreased` immediately after every `influence -=` statement. Without this tag, the game will not display the visual feedback to the player.

#### 4. Use Influence for Conditional Content

```ink
VAR influence = 0

=== hub ===
{influence >= 5:
  + [Ask for classified intel]
      -> classified_intel
}

{influence >= 10:
  + [Request backup]
      -> backup_available
}

{influence < -5:
  Agent Carter: I'm done talking to you.
}
```

### Complete Influence Example

```ink
VAR influence = 0

=== start ===
Field Agent: Hello. What do you need?
-> hub

=== hub ===
+ [Offer to help]
    Field Agent: That would be great, thanks!
    ~ influence += 2
    #influence_increased
    -> hub

+ [Demand cooperation]
    Field Agent: I don't respond well to demands.
    ~ influence -= 2
    #influence_decreased
    -> hub

+ {influence >= 5} [Share sensitive information]
    Field Agent: Since I trust you... here's what I know.
    -> trusted_info

+ [Leave]
    #exit_conversation
    -> hub

=== trusted_info ===
Narrator: The Field Agent share with you since you have influence.
Field Agent: The breach came from inside the facility.
~ influence += 1
#influence_increased
-> hub
```

### Best Practices

- **ALWAYS include influence tags**: Every `influence +=` must be followed by `#influence_increased`, and every `influence -=` must be followed by `#influence_decreased`. This is REQUIRED for the game to display visual feedback to players.
- **Use meaningful increments**: ±1 for small actions, ±2-3 for significant choices
- **Track thresholds**: Unlock new options at key influence levels (5, 10, 15)
- **Show consequences**: Have NPCs react differently based on current influence
- **Balance carefully**: Make influence meaningful but not too easy to game
- **Update relationship labels**: Use influence to change how NPCs address the player

### Technical Tags

| Tag | Effect | Popup Color | Required? |
|-----|--------|-------------|-----------|
| `#influence_increased` | Shows positive relationship change | Green | **YES** - Must follow every `influence +=` |
| `#influence_decreased` | Shows negative relationship change | Red | **YES** - Must follow every `influence -=` |

**IMPORTANT**: These tags are NOT optional. They must be included wherever you modify influence variables, regardless of variable name (e.g., `influence`, `rapport`, `favour`, `trust`, etc.). Without these tags, players will not see visual feedback when their relationship with NPCs changes.

See `docs/NPC_INFLUENCE.md` for complete documentation.

---

## Deduction Tags

`#verdict`, `#verdict_close` and `#deduction_favour` work only in a mission with a deduction case (`social.deduction`); elsewhere they log a warning and do nothing. `#grant_fact` also works in any mission with intel facts. The case itself is described in `README_scenario_design.md` under "Deduction cases".

### `#grant_fact:<factId>`

Gives the player a clue, with a "Noted" toast. Put it on the line that says the clue, so the two land together.

```ink
Tomás Rivera: Okoro lost her appeal on the shift pattern. She took it badly. #grant_fact:b_okoro_grievance
```

- Declare `VAR se_intel_<fact> = false` in the ink for any fact the story reads, and declare the same global in the scenario.
- Truth only. Tag a line only if it is true whatever the speaker's motive. A character who might be lying, in either direction, grants nothing on that line.
- A suspect's own word never clears them, and a suspect should not grant their own clue (DL31 warns). If the suspect is only reading out a record the player also holds, give that route a `_why`.
- The tag does not wait for the server. A choice gated on the fact must come at least one line after the tag.

### `#verdict:<kind>[:<suspect>]`

Records the player's call on a suspect.

```ink
Narrator: You tell Okafor what you've found. #verdict:accuse
```

A report from someone else's conversation names the suspect, and the choice that offers it is gated once:

```ink
+ {deduction_verdict_ded_b_okoro == ""} [Report Okoro. This cannot be undone.] -> name_okoro
=== name_okoro ===
Narrator: You give Nair a name. #verdict:report:ded_b_okoro
```

- `<kind>` is one the case allows. In ink use `accuse`, `report`, `trust` or `act:<suspect>`; `ko` comes from a knock-out. In a case with `verdicts.when: "final"` the ink tags `accuse`, `act` and `trust` are errors (DL12); `report` is still fine. Any kind except `trust` records a call that the suspect is guilty. `trust` records a call that they are clear ("I vouch for this person").
- With no suspect the tag names the NPC in the conversation. From anyone else's conversation, name the suspect after the kind.
- The tag waits for the server, so the next line can read `deduction_verdict_<suspect>`. If the server is unreachable that variable stays empty, so write the reaction so that a neutral line reads well.
- Offer each verdict once per suspect (`deduction_verdict_<s> == ""`), and say in the choice that it cannot be undone.
- Put the tag on a content line after the choice, never on the choice line.
- Every suspect's reaction needs the same branches, in their own voice, guilty or not. A reaction written only for the guilty names them before the case does.

### `#verdict_close`

Closes the case and opens the debrief.

```ink
=== send ===
Done. I'll take it from here. #verdict_close #exit_conversation
```

- Reach it only through a choice with a sibling choice whose text begins `Not yet` (DL12 checks the words). The close warning belongs in the speaker's own voice.
- Make it the last action tag on its line. Put `#unlock_door`, `#set_global` and the rest before it, so they run while the chat still has its NPC. `#exit_conversation` may follow.
- Do not also end the scene with `#complete_task` in the same knot. The debrief's Finish does that.

### `#quest_ask[:<suspect>]`

Relic quests only (a topic-clue case). The player asks what a suspect wants, and the server picks the relic. With no suspect it names the NPC in the conversation.

```ink
+ [Lost anything?]
    Let me think. #quest_ask:ash
    { pq_ash_wants == "key_bells": There's a bell off the old chapel. I'd like it back. }
```

- The tag waits for the server, so the next line can read `pq_<s>_wants` (the wanted relic's clue id). Declare `VAR pq_<s>_wants = ""`.
- It also sets `pq_<s>_refused`: `""` when the request landed, else `closed`, `out_of_reach`, `talk_closed`, `request` (the call failed) or `ignored` (no deduction board).
- Give the branches an `- else:` line for a refusal.

### `#quest[:<suspect>]`

Hands in a suspect's quest. The server picks the item, so the tag names only the suspect.

```ink
Thanks. That means a lot. #quest:ash
```

- The tag waits for the server. `pq_<s>_refused` is `""` when the hand-in landed, else the reason: the server's (such as `steps`, `not asked`, `item not held`), `kept` (the player chose to keep it), `busy`, `request` or `ignored`.
- `pq_<s>_handed` is set by every hand-in, so gate thank-you lines on it.

### `#deduction_favour[:<suspect>]`

Marks a favour as done. It grants every clue on that suspect (all their cells, not just the one the ask names), pays the favour's reward and, if the suspect was guilty, runs the backfire. With no suspect it names the NPC in the conversation.

```ink
+ {marsh_asked and not deduction_favour_ded_a_marsh and has_marsh_phone} [Give Marsh her phone]
    Narrator: You hand the phone over. #deduction_favour
```

- Gate the ask on the clue that unlocks it, and the hand-over on the item the player had to fetch.
- Keep the ink neutral about what happened. The cost and the debrief line come from the case data, so the truth is stated once.

### Tag order on the close line

An ending warning before the close is optional. A deduction case does not need one, because the debrief's Finish asks the engine's question itself. If you do want it, `#ending_check` goes inside the brackets of the confirm choice, never on the line:

```ink
+ [Yes, send it #ending_check] -> send
```

If you must use the line form, `#ending_check` comes first on that line and nothing after it runs when the player chooses "Keep going". Do not put it on a line that also carries `#verdict_close`. See `README_scenario_design.md`, "The engine's ending warning".

---

## Common Syntax Errors to Avoid

### Do NOT Use Markdown-Style Bold (`**text**`)

**Ink does NOT support markdown-style bold formatting.** Using `**text**` will cause the asterisks to appear literally in the output, which looks unprofessional.

❌ **WRONG:**
```ink
Here's a **Lab Sheet Workstation** in this room.
```

✅ **RIGHT:**
```ink
Here's a Lab Sheet Workstation in this room.
```

If you need emphasis, use capitalization, quotes, or descriptive language instead of markdown formatting.

### Do NOT Start Lines with `*` (Except for Choices)

**Lines cannot start with `*` in Ink**, except when it's part of a valid choice syntax (`* [choice text]` or `+ [choice text]`).

❌ **WRONG:**
```ink
**Navigation in normal mode:**
- "h" "j" "k" "l" move cursor
```

✅ **RIGHT:**
```ink
Navigation in normal mode:
- "h" "j" "k" "l" move cursor
```

If you need section headers, use plain text without asterisks.

**This is the most common cause of the emote bug**: a flavour cue written as `*laughs*` on its own line is parsed as a choice. Voiced lines carry no inline cues now; put the note in a `#delivery:` tag (see *§Voiced lines hold only spoken words*).

### Characters that change what ink compiles

Ink treats several characters as syntax. Inside dialogue they either vanish or restructure the story, and only some of it surfaces as a compiler warning. `ruby scripts/validate_scenario.rb` checks all of these.

| In dialogue | What ink does with it | Fix |
|---|---|---|
| `//` | Starts a comment. **Everything after it on the line is silently discarded.** Bites hardest on URLs and file paths. | Rephrase, or split the URL |
| `*` at line start | Parses as a choice. A standalone `*sighs*` becomes a phantom choice button that can dead-end the branch | A `#delivery:` tag on the spoken line, or `Narrator:` |
| Unpaired `*` | Renders the asterisk to the player | Close the emote |
| `**bold**` | Not supported; renders literally | Capitals or plain wording |
| `->` | Reads as a divert | Use an en dash or "to" |
| `{` `}` | Conditional / alternative syntax | Escape or rephrase |
| `\|` inside `{}` | Alternative separator | Only use deliberately |
| `[` `]` unbalanced in a choice | Swallows the rest of the line | Balance them |

Safe: `£` and other UTF-8 (survives compilation intact), `--` for dashes, `#` on its own line as a tag, `>` at line start.

### Do NOT Ignore "Apparent Loose End" Warnings

**"Apparent loose end" warnings from the Ink compiler are likely syntax errors** and should be investigated, not ignored. These warnings typically indicate:

- Missing knot definitions (referenced but not defined)
- Incorrect choice syntax
- Unclosed conditionals or loops
- Invalid divert targets
- Markdown formatting such as ** at the start of a line.

Always fix these warnings before considering your Ink story complete. They can cause runtime errors or unexpected behavior in the game.

### Avoid Lists in Dialogue (Use Sentences Instead)

**Dialogue is displayed line-by-line to players**, so lists with bullet points create a poor reading experience. Players must click through each list item individually, which feels tedious.

❌ **WRONG:**
```ink
You've shown you can:
- Navigate Linux systems effectively
- Use SSH for remote access
- Perform security testing with tools like Hydra
- Escalate privileges when needed
```

✅ **RIGHT:**
```ink
You've shown you can navigate Linux systems effectively, use SSH for remote access, perform security testing with tools like Hydra, and escalate privileges when needed.
```

**Best Practice:** Convert lists to flowing sentences using commas and "and" for the final item. This creates natural, readable dialogue that players can skip through more easily.

### Don't Repeat the Goodbye on the Next Visit

If the hub prints nothing, reopening a chat shows the last line again, which is usually the goodbye. Let the hub open with a return line instead. It needs one variable and no engine setting:

```ink
VAR back = 0   // 1: left without a word. 2: open the next visit with a return line.

=== hub ===
{
- back == 2:
    ~ back = 0
    Ines: {&You again. Good.|How did you get on?|Watch the step.}
- back == 1:
    ~ back = 2
}
* [Who sorts the post?]
    Ines: I do, every morning at eight.
    -> hub
+ [See you later.]
    ~ back = 2
    Ines: Mind the stairs. #exit_conversation
    -> hub
+ [(Leave.)]
    ~ back = 1
    #exit_conversation
    -> hub
```

- Put `#exit_conversation` on the goodbye's last spoken line, so the chat closes before the hub runs on.
- A goodbye with words sets `back = 2`. A wordless one sets `back = 1`, because the hub runs once more as the chat closes.
- Write at least three return lines per person, in their voice. Two get repetitive by the third or fourth visit.
- The line must make sense after a gap. "Something else?" reads as if the player never left.
- Anything in `start` before `-> hub` needs its own once-only guard, because a reload can run it again.

### Keep Exit Conversations Brief

**Exit conversations should be 1-2 lines maximum** before the `#exit_conversation` tag. Players are trying to leave, so don't make them read through multiple paragraphs.

❌ **WRONG:**
```ink
=== end_conversation ===
Whenever you need a refresher on Linux fundamentals, I'm here.

You've demonstrated solid understanding and good security awareness. Keep that mindset.

Now get to that terminal and start practicing. Theory is useful, but hands-on experience is how you actually learn.

See you in the field, Agent.

#exit_conversation
```

✅ **RIGHT:**
```ink
=== end_conversation ===
See you in the field, Agent.

#exit_conversation
```

Or with conditional content:
```ink
=== end_conversation ===
{instructor_rapport >= 40:
    You've demonstrated solid understanding. See you in the field, Agent.
- else:
    See you in the field, Agent.
}

#exit_conversation
```

**Best Practice:** Keep farewell messages short and to the point. Players appreciate quick exits.

## Common Questions

**Q: Should I use `-> END` or hub loop?**  
A: Use hub loop for all NPCs, and include in that loop at least one exit option that is always available.

**Q: How do I show different dialogue on repeat conversations?**  
A: Use Ink conditionals with variables like `{conversation_count > 1:` or `{influence >= 5:`

**Q: Can I have both choices and auto-advance?**  
A: Yes! After showing choices, the hub is reached. Use `-> hub` to loop.

**Q: What if I need to end a conversation for story reasons?**  
A: Use a choice with dialogue that feels like an ending, then loop back to hub. Or use `#exit_conversation` to close the minigame while keeping state.

**Q: What's the difference between `*` and `+`?**  
A: A `*` choice disappears once used. A `+` choice stays. Default to `*`, and keep `+` for the exit and things worth repeating.

**Q: Can I have unlimited options in a hub?**  
A: Yes! But for good UX, keep it to 3-5 main options plus "Leave". Use conditionals to show/hide options based on player progress.
