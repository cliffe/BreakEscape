## 7. Ink and authoring conventions

Fixture ink lives in `scenarios/test_social_deduction_<x>/ink/`. Compile into the packet's scratch folder
first and check it there (inkcheck, loopcheck, dialoguelint); then compile into the fixture's own `ink/`
folder, which the packet owns, so the `.json` the NPC `storyPath` loads sits beside its `.ink`. Both
files are committed, as for the other test fixtures (`scenarios/test_social_slice/ink/` tracks both). All
rules in `README_ink_best_practices.md` and `README_scenario_design.md` apply.

The samples show tags and structure only. When copying them, follow `README_ink_best_practices.md`:
prefix person-NPC lines with the NPC's `displayName` exactly, and give every fixture NPC a `displayName`
equal to its `social.people` name; a phone ink has no self-prefix, and narration in it uses `Narrator:`
(every other unprefixed line is the contact speaking); choices are what the player says; leave with a
spoken line plus `#exit_conversation` back to the hub, never `-> END`.

In person chat an unprefixed line is the NPC speaking (shown and voiced as them), so the player's actions
are `Narrator:` lines, and a tag on a `Narrator:` line still runs.

Every handler contact is a **text thread** (phone-chat, no `voiced`, no `ring`). Write its ink as texts:
short messages, with no "call", "ring", "picked up" or "on the line" (the dialogue lint's
`call-in-text-thread` warns on those). Say "message Nair" or "text HaX", not "call". The opening contact is
a `timedConversation` that opens the thread (no `ring`). A fixture that wants a ringing call uses `ring` on
the `timedConversation` (`README_scenario_design.md` "The ringer"), with the call knot separate from the
hub and marked `// lint: call-knot`; only the call's own knots are voiced, never the hub.

### 7.1 Granting clues from ink

```ink
VAR se_intel_b_okoro_grievance = false
=== ask_unhappy ===
Tomás Rivera: Okoro lost her appeal on the shift pattern. She took it badly. #grant_fact:b_okoro_grievance
-> topics
```

- Declare `VAR se_intel_<fact> = false` for every fact the story reads; the scenario declares the same
  global (`00` §5).
- Put the tag on the line that says the clue, so the "Noted" toast lands with it.
- A choice gated on the fact, or on a verdict or outcome global, must come at least one line after the
  tag (§5.3 timing note).
- A suspect's own word never clears them. A suspect may show what the player can see ("show me your
  kit"); alibis and denials come from someone else or from a record.
- A suspect's small-talk topic (every suspect has one, so talking is not itself a tell) gives character,
  not a lead. It must not point at an event, object or person that is not on the board; if it does, the
  case resolves it somewhere (a fact, an object's text or the debrief).
- Guilty and clear suspects get the same register. Every suspect has one odd or guarded line and one warm
  one, and no line hints at tonight's plan, a payer or a threat. The board decides guilt; the voice never
  does. P10-K-* reviewers read each suspect's ink with the truth hidden and check they cannot tell.

### 7.2 Witness topics and influence costs

A witness hub offers at least three topics (one per choice, and per group where the cast is big). **One
order everywhere: the answer first, then the cost.** The first question is free; each later one costs 15
influence after its answer. With the default thresholds (`wary` −20, `refuses` −40, `reports` −60) the
third question's cost takes the witness to −30, past `wary`, so the fourth question gets the vague answer
unless the player first wins influence back. The kind word works once (a guard global, declared so it
persists), so pushing stays a real choice. `ded_<case>_<w>_questions` and `ded_<case>_<w>_kind_given` are
declared in `globalVariables` so they persist (DL13), and every witness's `syncedVars` lists both (A's,
C's and D's witnesses too): they are declared globals that start with the character id, so the existing
characters lint warns on any one the list leaves out (`validate_social.rb:445-450`). Pattern:

```ink
EXTERNAL se_influence(delta, reason)
VAR ded_b_tomas_influence = 0
VAR ded_b_tomas_questions = 0
VAR ded_b_tomas_wary = false
VAR ded_b_tomas_kind_given = false
=== topics ===
+ {not se_intel_b_okoro_grievance} [Who's been unhappy on nights?] -> ask_unhappy
+ {not ded_b_tomas_kind_given} [Thanks for the coffee, Tomás. It's a long night.] -> kind_word
+ [I'll let you get on.] -> leave

=== ask_unhappy ===
{ ded_b_tomas_wary:
    Narrator: He's stopped meeting your eye.
    Tomás Rivera: I'd rather not talk about people behind their backs. Ask me nicely and I might remember more.
    -> topics
}
Tomás Rivera: Okoro lost her appeal on the shift pattern. She took it badly. #grant_fact:b_okoro_grievance
-> charge

=== charge ===
~ ded_b_tomas_questions += 1
{ ded_b_tomas_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ ded_b_tomas_wary:
    Narrator: Tomás glances at the clock.
}
-> topics

=== kind_word ===
~ ded_b_tomas_kind_given = true
~ se_influence(20, "kind_word")
Tomás Rivera: Thanks. It's a long night.
-> topics

=== leave ===
Tomás Rivera: Mind how you go. #exit_conversation
-> topics

=== function se_influence(delta, reason) ===
~ return 0
```

The influence change goes through the external `se_influence` (bound in every social chat by P10-I1; in
a pretext call by `attachPretext`) with its ink fallback (`00` §12 S1,
validator fallback lint), not a tag inside a conditional, because a tag must sit on a line of content. A
vague answer charges nothing.

- `wary` gives a vaguer answer that grants nothing and leaves the topic open, which holds only for a `+`
  choice. A witness's wary reply hints that kindness helps, and is the same line every time. The `charge`
  step that takes a witness past `wary` gives a tell in the witness's voice or a `Narrator:` line ("Tomás
  glances at the clock."; "Ask me much more and I'll start to wonder why."), and the wary branch opens with
  a matching line ("Narrator: He's stopped meeting your eye.") before the vague answer. No meter.
  A **progress topic** (one that grants no clue but sets a global something else needs, such as
  B's alarm topic) has no wary branch and is a `+ {not <global>}` choice, so wariness can never use it up;
  say in the fixture whether it is charged. `refuses` ends the
  conversation (the threshold's `endConversation` effect). `reports` sets a band flag, and a trigger on
  that flag may run one `deduction_tamper` (§7.6). A witness with no `reports` threshold is a lint warning
  (DL12).
- A topic disappears once its clue is held (`not se_intel_...`), so the player never pays for something
  they know.
- Budget: a witness who holds more clue topics than they answer before `wary` must offer a recovery (the
  kind word, a favour). DL6 warns otherwise (in a strict case a clue could be lost to wariness).

### 7.3 Favours

```ink
=== marsh_hub ===
+ {se_intel_a_marsh_sigil_ring and not deduction_favour_ded_a_marsh and not marsh_asked} [Ask what she needs]
    ~ marsh_asked = true
    Imogen Marsh: My phone is in the cloakroom and the attendant has gone home. Could you fetch it?
    -> marsh_hub
+ {marsh_asked and not deduction_favour_ded_a_marsh and has_marsh_phone} [Give Marsh her phone]
    Narrator: You hand the phone over. #deduction_favour
    -> favour_done
```

- The ask is gated on the fact in `favours.<s>.unlockFact`, which may be any cell of that suspect (this
  amends design 12's first-"want" rule, §13.6). Pick a clue the player has to work for, so the source that
  grants it matters.
- The favour is a real errand. The item sits somewhere the player has to reach (fixture A: the locked
  cloakroom), and the hand-over choice is gated on holding it (`has_marsh_phone`, set by the item's
  `onPickup.setVariable`). The hand-over line carries `#deduction_favour`, and the runtime takes the
  item named in `favours.<s>.item` out of the inventory with the existing `remove_item` action
  (`{ "type": "remove_item", "item": "<id>" }`, §5.5).
- `#deduction_favour` grants every clue on the suspect and, if they are guilty, runs the favour's
  `onBackfire`. The ink plays out what happened in neutral words; the cost and its debrief line come
  from the data, so the truth is stated once.
- `favours.<s>.room` names the errand's room for DL8.
- A favour stays on offer after a verdict on its suspect other than a KO (accused, reported, acted on,
  vouched for). A knocked-out suspect can't be talked to, so a KO ends it. The gate needs no
  `deduction_verdict_<s>` term.
- The brief, or the handler early on, says once: "Don't do favours for anyone you haven't cleared."

### 7.4 Accusations and reports

```ink
=== accuse ===
+ {deduction_verdict_ded_a_okafor == ""} [Accuse Okafor. There is no taking this back.]
    Narrator: You tell Okafor what you know about the key. #verdict:accuse
    -> accused
=== accused ===
{ deduction_outcome_ded_a_okafor == "right_guilty": Dr Okafor: How did you... | Dr Okafor: You're making a mistake. }
Dr Okafor: We're done here. #exit_conversation
-> hub
```

(`Dr Okafor` stands for her `displayName`, whatever fixture A sets.)

- `#verdict:accuse` names the conversation's NPC. From any other conversation, name the suspect:
  `#verdict:accuse:ded_a_okafor`, `#verdict:report:ded_b_okoro`.
- After the tag, read `deduction_verdict_<s>` and, when the case reveals now, `deduction_outcome_<s>` on
  the next line or knot (the next `Continue()`) in person chat, or behind a player choice in phone chat
  (§5.3 timing note), for the reaction.
- Offer an accusation only once per suspect (`deduction_verdict_<s> == ""`), and say in the choice text
  that it cannot be undone.
- With the nudge on, a case may warn before a guess: a per-suspect fixed line, gated on `not
  deduction_decidable_<s>`, before "This can't be taken back" ("You've still got blanks on Okoro. Name her
  anyway?"). Write one line per suspect; never interpolate a name into a voiced line.
- Tags go on a content line after the choice, not on the choice line itself.
- **A device as a verdict** (§13.1 Q12, §3.8): a seal lever, a network isolation map or a door the player
  locks on someone may record an `act` verdict with no conversation, after a warned confirm. On a plain
  object, use `triggerOnInteract: [{ "type": "confirm_action", "text": "<what this does to them, and that
  it can't be undone>", "confirmLabel": "<the act>", "cancelLabel": "Not yet", "onConfirm": [<the device's
  effect>, { "type": "verdict", "kind": "act", "suspect": "<s>" }] }]`, written in the same register as a
  spoken accusation. On a minigame whose own commit step warns (it asks before it acts), put the `verdict`
  in its completion actions or in a trigger on its completion event or global. Either way it needs
  `when: "anytime"` and `act` in `allowed`, and it does not close the case (DL12 ⚠️ for a device verdict on
  a plain object with no `confirm_action` around it).

### 7.5 Closing the case: warn first

The house rule (`README_scenario_design.md` "The ending convention", rule 1): the choice that ends things first gets a line in the
speaker's own voice saying this closes it, with "Not yet". A report may name any number of suspects, and
nothing in it may suggest how many are guilty. For a case:

```ink
=== report_hub ===
Name anyone the evidence supports.
+ {deduction_verdict_ded_b_okoro == ""} [Name Okoro. This can't be taken back.] -> name_okoro
+ {deduction_verdict_ded_b_lindqvist == ""} [Name Lindqvist. This can't be taken back.] -> name_lindqvist
+ {deduction_verdict_ded_b_haddad == ""} [Name Haddad. This can't be taken back.] -> name_haddad
+ {deduction_verdict_ded_b_morgan == ""} [Name Morgan. This can't be taken back.] -> name_morgan
+ [That's everyone I'm naming] -> close_check
+ [Not yet, I want to check something] -> hub
=== name_okoro ===
Narrator: You give Nair a name: Ngozi Okoro.
Noted. #verdict:report:ded_b_okoro
+ [Go on] -> report_hub
=== close_check ===
Anyone you haven't named is cleared, the shift report goes up tonight, and that ends the exercise. Sure?
+ [Yes, send it] -> send
+ [Not yet, I want to check something] -> hub
=== send ===
Done. I'll take it from here. #verdict_close #exit_conversation
-> hub
```

- **Phone chat** applies tags as each line is read (F16) or, before F16, per batch; in both a player
  choice is the safe beat, and slow tags run on a chain after the fast ones (§5.3 timing note): the "Go
  on" choice after each name lets the tag run before `report_hub` evaluates its guards again, so a named
  suspect's choice is gone. Nair's reply in
  `send` cannot read the outcome globals (they are written by `close()` after this batch), and under
  `reveal: "end"` it should not: the debrief carries the outcome.
- A **training episode**'s close warning also says that finishing ends the exercise
  (`README_scenario_design.md` "The ending convention", the training-episode list), as Nair's does; a story's says it closes the case.
- **The engine's ending warning** (`README_scenario_design.md` "The engine's ending warning", DR-1). The
  case's own "Not yet" is about the case; the engine's question is about open optional objectives. A
  deduction case does not need `#ending_check` on its close line: closing the case opens the debrief,
  which can be reopened, and the mission's ending waits for the debrief's Finish, which asks the engine's
  question itself (§5.5 "Endings" step 0). An author may still put it on the close line, to ask before the
  case closes: put `#ending_check` inside the brackets of the confirm choice
  (`+ [Yes, send it #ending_check] -> send`), in phone and person chat alike (`README_scenario_design.md`
  "Endings and calls", "The engine's ending warning"). Never the line form. DL12 ⚠️ on `#ending_check` on a
  line that also carries `#verdict_close`. An object's or the final call's close needs
  nothing extra, since Finish asks. `mission.json` `"endingCheck": false` turns both off. The validator's
  ending lint counts a scenario with `social.deduction` as warned (P10-C1, §5.10).

- `#verdict_close` sits in a knot reached only through a choice whose sibling starts "Not yet" (DL12
  checks the sibling). Mention anything obvious left undone.
- `#verdict_close` is the last action tag on its line: put `#unlock_door`, `#set_global` and the rest
  before it, so they run while the chat still holds its NPC context (DL12 ⚠️). `#exit_conversation` may
  follow it, since the chat reads that tag after the line, not in the tag loop.
- An object that closes the case uses `confirm_action` with the warning as its text, `cancelLabel: "Not
  yet"` and `verdict_close` in `onConfirm`; cancelling is the "Not yet".
- The debrief opens after the conversation or confirm closes. The mission's own ending comes after the
  debrief's Finish (§5.5 "Endings"). Do not end the scene with `#complete_task` for the conclusion in the
  same knot: Finish does it.

### 7.6 Tampering

Three ways to author a tampering beat, all ending in a `deduction_tamper` action:

- **A timer:** a `timers[]` entry with `startOnGlobal`, `delayMs` of at least 120000 (two minutes of game
  time) and `actions: [{ "type": "deduction_tamper", "facts": [...] }]`
  (`ui/scenario-timer-dispatcher.js`). Show a countdown only if the mission wants pressure, and give a
  warning beat before it fires ("The train is slowing").
- **A witness report:** the witness's `reports` threshold sets a band flag; a trigger on
  `global_variable_changed:<flag>` with `"where": { "value": true }` runs the tamper.
- **A stake:** a `deduction_tamper` in `onWrongGuilty` or `onMissedGuilty`.

For each fadable fact, gate the route it closes on `deduction_faded_<fact>` (trigger `condition` or ink
condition), set `closedBy` on that route, and provide a second route without `closedBy`. The `facts` list
is in the order the opposition would go for them; the first not yet held is faded.

A fade gates only the grant; the source object stays in the world and can still be picked up and read.
So a fadable source's **own text must not state the clue** (the `grant_fact`'s fact text carries it): a
luggage label reads "Reserved: S. Sato" and the archive pass is in the fact, not on the label. Otherwise
the player reads the clue the board calls "Evidence destroyed". The alternative is a plain
`triggerOnInteract` object (not a notes pickup) whose gated trigger grants, with a second, ungated trigger
on the same event that shows a hint ("The label has been torn off.") when the fact is faded. The same
holds for any route gated on a `cost: true` global: its source's text must not show what it no longer
grants (a `textVariants` entry keyed on the global).

### 7.7 Fingerprint sources

`fingerprint_identified:<owner>` fires once per owner for the whole game: samples merge per owner and the
event fires only on the first identification (`systems/biometrics.js:90-97`,
`systems/biometric-samples.js:110-119`). So give each owner's prints to one dusted object in a deduction
case, or key the trigger on `fingerprint_collected:<owner>` with `"where": { "objectId": "<object>",
"identified": true }`. DL18 warns when an owner's prints are on more than one object and a trigger uses
`fingerprint_identified`.

### 7.8 The unique item

When a one-of-a-kind clue first arrives through a **sighting** (a camera, a witness, an item seen; never
the KO drop, which is already a verdict), offer the choice from the handler.

A handler's call that opens on an event is an `eventMappings` entry with `"conversationMode":
"phone-chat"`, `"targetKnot": "<knot>"`, `"onceOnly": true` and the case's `condition`. Without
`conversationMode` a `targetKnot` is only a bark, and the validator marks it ❌ INVALID. A mapping meant
as a short message uses `bark`, with `barkDelay` to delay only the bark (it runs after the mapping's actions
have run, and is dropped if the mapping's condition lapses); use `delayMs` when the whole mapping must wait
for an open minigame to close. A `phone-chat`
mapping with no delay ends whatever minigame is open (`endMinigame(false)`) and opens the phone 500 ms
later (the conversation branches of `_handleEventMapping` in `npc-manager.js`), which would cut off the chat the verdict came from, or close the board,
and lose the reply lines and `#exit_conversation`. So **every handler-call mapping that a verdict, a grant
or a global write can fire carries `"delayMs": 600`** (500 to 800): a delayed mapping waits for the open
minigame to close and re-checks its condition then (`_scheduleDelayedMapping` in `npc-manager.js`). A pending delay is lost on
a reload; the hub re-offer below covers that. The close's debrief waits while a delayed mapping is pending
and for 1 s of idle after it (§5.5 "The debrief, once"), but a handler call keyed on `deduction_closed` or
a `deduction_outcome_<s>` would still fire as the debrief opens and end it, so key end-of-case calls on a
global `onClose` sets at Finish instead (DL12 ⚠️). The player can close
the call before choosing, and a `onceOnly` call is spent once it closes, so the handler's hub offers the
same choice again: `+ {se_intel_a_okafor_brass_key and deduction_verdict_ded_a_okafor == "" and
a_key_choice == ""} [About Okafor's key] -> key_seen`, and for each forced warned close `+ {a_thrown_out
and not deduction_closed} [They're onto me. Get me out.] -> thrown_out` (C: the same for `c_pull_out`).

A mission's first handler message is a `timedConversation` on the phone NPC: `{ "delay": 1500,
"targetKnot": "start", "waitForEvent": "game_loaded", "skipIfGlobal": "<x>_briefed", "setGlobalOnStart":
"<x>_briefed" }` (`<x>_briefed` declared false), so it opens once and never on a reload. The `start` knot
says the brief's lines and goes to the hub. Never a `game_loaded` phone `eventMappings` entry.

The choice itself, in the handler's phone ink:

```ink
=== key_seen ===
{ deduction_verdict_ded_a_okafor != "": -> hub }
Only one of those keys exists, and Okafor has it. What do you want to do?
+ [Confront her now. This can't be taken back.]
    ~ a_key_choice = "confront"
    Narrator: You go straight to Okafor. #verdict:accuse:ded_a_okafor
    ++ [Go on] -> key_after
+ [Leave her be and watch where she goes]
    ~ a_key_choice = "follow"
    Fine. Watching her doesn't stop her tonight. She still needs naming.
    -> hub
+ [Have it taken off her at the door tonight. This can't be taken back.]
    ~ a_key_choice = "seize"
    I'll have a team take it off her at the door. #verdict:act:ded_a_okafor
    ++ [Go on] -> key_after

=== key_after ===
{ deduction_outcome_ded_a_okafor == "right_guilty": That's one key the ritual won't have. | That didn't land the way I hoped. }
-> hub
```

Phone ink puts no prefix on the contact's own lines (`Narrator:` is fine). In phone chat a line that
reads a verdict or outcome global sits behind a player choice after the tag (§5.3). Every knot returns to
the hub. Every option sets the global the credits read.

- The choice is offered only while the owner has no verdict, and each verdict names the suspect, because
  the conversation is with HaX.
- Every option that deals with the owner is a verdict ("confront" is `accuse`, "seize" is `act`, so the
  case must allow both); an option that only defers says that the suspect still needs naming. An option
  the handler agrees to must never be graded as a miss.
- Each branch changes something later (a line, a door, the credits), as moral choices do elsewhere in
  the series.

### 7.9 Briefs

- State every profile's `text` and the `briefText` (when disclosed) verbatim (DL9, DL10).
- Do not say or imply how many suspects are guilty (§3.1). DL10 warns on "exactly/only <n> of
  them/you/these/the suspects", "exactly/only <n> people/suspects/<noun>s", "one of them/you/these
  is/was", "<n> of them/you/these", "the one who", and "the <guilty noun>", "the real <guilty noun>" and
  "Not the <guilty noun>" in the brief, `briefText`, `verdictNoun`, the board `title`,
  `closeHint`, `debrief.closingLine`, the objectives' aim and task titles and the `mission.json`
  `display_name` and `description` (a title such as "The sleeper" or "Identify the insider" says there is
  one; fixture C is named "Safe house" for this reason).
- Write about the opposition without number ("anyone here who serves the lodge"), including reactions
  that can fire for several suspects ("You let them walk", not "one of us"). DL10 catches only its
  patterns, so the dialogue review checks this by reading.
- Say the favour rule once if the case has favours (§7.3).
- When a profile uses `markedAtLeast`, the brief says in one sentence, in the mission's fiction, what
  makes a clue marked and how the board shows it (the marked icon and the `markedLabel`).
- Gloss jargon in clue text the first time it appears (Codex, sigil, burner, RFID cloner, sleeper).
- An Incident Simulations case says once, in a character's voice, that a profile match justifies a
  referral and an interview, not a finding (`deduction/sidecar/LEARNING_DESIGN.md` R1); with the action
  nouns the board says the same.
- Profile clauses and clues describe access, actions and operational items, never personal traits
  (ethnicity, faith, age, health, union or political membership). Eldritch Hacker cult markers stay
  operational (a sigil ring, a burner SIM, a post wanted in the Archive).
- An Incident Simulations brief says what the investigator may read (B: the badge log, the HR summary,
  the network device list).
- Vary who is guilty by background. Real missions must; a fixture recast is optional (both Igbo-surnamed
  suspects, Okoro in B and Okafor in A, are guilty).

### 7.10 Credits and endings

Story missions end in credits from a music event (`README_scenario_design.md` "The ending convention", rule 3); training episodes
end on the success screen (`README_scenario_design.md` "The ending convention", the training-episode list). For a deduction case:

- Finish runs `onClose` last (§5.5): its tasks first, then its ending global (`a_ending`). For a story, the
  music event with `credits` and `closingCard` keys on `global_variable_changed:a_ending`. For a training
  episode, the closing task completes the conclusion aim with `conclusionScreen: { "type": "success" }`,
  whose title and body stay neutral ("Case closed"), because they cannot change with the outcome
  (`ui/success-screen.js:52-60`); the debrief carries the outcome.
- **A loss must never say "MISSION COMPLETE" anywhere** (user Q4, 2026-10-22: the mission still concludes;
  the skipped solved task lowers the score only under `tasks` scoring, §3.9). A strict case has two music entries on the ending trigger: one with `"condition":
  "!globalVars.mission_failed"` (the victory playlist, `headerText: "CASE CLOSED"`), one with
  `"condition": "globalVars.mission_failed"` (a non-victory playlist, `headerText: "MISSION FAILED"`, a
  credits title line such as "THE RITUAL COMPLETED", and its own closing card)
  (`music/scenario-music-events.js:98-161`). Every strict or costly case (one music entry or two) also sets
  the conclusion screen `{ "type": "bond_visualiser", "bondVisualiserOpts": { "headerText": "CASE CLOSED" } }`
  and a scenario-level `"creditsOverlay": { "ticker": ["CASE CLOSED", "<mission name>"] }`, or sets
  `"creditsTheme": "cyber"` (the README's pick for anything outside the SAFETYNET campaign), because the conclusion screen opens before the music entry and again on reload, and the
  default ticker reads "MISSION COMPLETE … WELL PLAYED, AGENT" (§5.4). DL9(h) makes each missing piece an
  error, and DL9(e) rejects a strict case with a `success` conclusion screen.
- Outcomes reach the ending through conditional lines (`music/closing-sequence.js:11-38`):
  `{ "text": "Marsh walked free.", "condition": "globalVars.deduction_outcome_ded_a_marsh === 'missed_guilty'" }`
  (Okafor's missed line is her key line, §9.2).
- Where something must happen between the debrief and the credits (fixture A's sanctum), `onClose` does not
  set the ending global; a later warned beat does (§9.2).

### 7.11 Minigames as sources, gates and verdicts

The rules behind the patterns of §3.12. The lint id follows a rule where one checks it; the rest are for
the K packets and the reviewers.

- **Grants on objects.** `triggerOnInteract` runs before the lock, the container, a pickup and the
  minigame. A grant goes on an unlocked, non-takeable plain object, or on a trigger keyed on the scene's
  event or the item's `item_picked_up` (DL25 for a locked object, DL26 for a container, a takeable item or a
  minigame object). Locked evidence sits in `contents`.
- **Log filters (P3).** The single flaggable anomaly is a **non-suspect** row (a staff badge used twice at
  once), so completing the log singles out no suspect; the K packet's review checks it, as no lint can read
  who a row names. One completion grants every row, so a log holds where-facts only, never a carry or want
  fact, until E7's per-record writes. No relabelled VPN log as a door log in a shipped Eldritch Hacker
  mission until E8 (Q11); the fixtures may keep it. An Eldritch Hacker door log uses the `ops-log`
  `door_controller` source (server-held rows, needs a `gameClock`); a relabelled VPN `log-filter` is for
  fixtures only. The ops-log's one anomaly flag follows the same non-suspect rule.
- **Pretext calls (P10).** One pressure meter per topic: a topic is either asked in a pretext call (its
  suspicion meter, granting through `pretext_ask`) or in a witness hub that charges influence (§7.2), never
  both.
- **Case displays (P11).** command-board `timeline` and `statusRows` conditions, and alarm-panel lamps, read
  only `se_intel_*`, `deduction_faded_*` and the case's own public globals (stops, stakes), never
  `deduction_outcome_*`, `deduction_decidable_*`, `deduction_verdict_*` or the runtime's own state globals
  (`deduction_case`, `ded_v:*`, `ded_mark:*` and the other `ded_*:` keys) (DL27 errors on
  the outcome and decidable families, which carry the grade and the nudge). Event time goes in the entry's
  text; the board stamps discovery time. Give the board its own `timeline` (without `extendBuiltIn`, the
  sis01 entries stay out).
- **Dusting (P4).** Every dusting clue has a second route that a lost lift opens (a trigger on
  `fingerprint_collected:<owner>` with `where: { objectId, identified: false }` setting a global that opens a
  witness's fallback topic, as §9.2 and §9.4 do) or a second surface (DL28).
- **Money trails (P7).** Until E10, a mixer-match trace grants every depositor at once: include at least one
  innocent depositor among the traced senders, and keep the trace to the want slot, so one trace cannot
  decide two guilty suspects together.
- **Report forms (P8).** No single "Who did it?" radio group: one section per suspect, or the concern
  form's multi-pick (after E3). A coverage form's triggers stay `once` (it reopens blank and re-runs its
  actions until E11).
- **Device verdicts (P9, Q12).** A device records `act` only after a warned confirm that names the one
  suspect, with `when: "anytime"` and `act` allowed (§7.4). Its `authVar` is set from a call or an earned
  global, never from `deduction_decidable_*`, and no trigger on a `deduction_decidable_*` global runs a
  `verdict` (DL29). Author a `set_global` of the esd-pushbutton's `activatedVar` in its `completionActions`
  until E6.
- **Lockouts (P12).** A `password_failed:<id>` trigger with `where: { attemptsRemaining: 0 }` that runs
  `deduction_tamper` makes the file's facts fadable, so DL7 already requires the second, ungated route (a
  witness who knows the password's meaning, or the post-it).
- **Gates that signal only.** inbox-triage is a round gate, never a per-message clue source; a concern form
  can open a step on `<prefix>done` but cannot be the `report` channel until E3.
- **Backups (P6).** One restore per game (fixed global names); declare `network_isolated: true` (§5.13); a
  compromised pick costs a tamper or a closed route, never the case.
- **Handles (P1).** A forum handle names an account, not a hand: never let one handle map one-to-one to a
  guilty suspect; give it to an innocent too, or make it one marked clue of several.

## 8. Validator rules (deduction lints DL1 to DL30)

The ids are lint ids ("deduction lint"), not design-12 work items; design 12 has none.
`scripts/validate_social/deduction.rb` (`module ValidateSocial::Deduction`, `def self.check(ctx)`, the
area pattern of `scripts/validate_social/board.rb`) runs DL20 first, whatever `social.deduction` holds,
and returns after it when the block is missing; then DL1 to DL15, DL17, DL18, DL21 to DL24 and DL27 to DL30. **DL5, DL6,
DL8 and DL21 are skipped once DL1 to DL4 report any error**: their input (the cells, the rules, the truth)
cannot be evaluated, and the Ruby evaluator returns `nil` on a rule that fails `validate_rule` (§5.1). The
other rules still run. (`Deduction` is a separate hook called beside `Exercises.check` and `DmApp.check`,
before `ValidateSocial.check`'s `return issues unless json['social'].is_a?(Hash)`, so DL20 also fires on a
scenario with a deduction board and no `social` key at all; §5.10, DR-10. Confirmation review M1+M2 replaced
an older note here that said such a scenario never reached the area.) `scripts/validate_social/triggers.rb`
runs DL16 for every scenario with a `triggers` key, and DL25 and DL26 over every scenario's objects.

**Which lints run where** (the rule is §4.10, invariant 8). Every hook returns an empty list at once when
its key is absent. DL25 and DL26 are the only lints that run on every scenario, with or without the new
keys; both are ⚠️ (they never change the exit code), and the corpus run shows no hit. DL20 and DL24 run
only when a deduction board is named somewhere (a `case-file` with `mode: "deduction"`, a
`#trigger_minigame:case-file` tag or an `openMinigame`). DL16 runs only when the scenario has `triggers`.
DL1 to DL15, DL17, DL18, DL21 to DL23 and DL27 to DL30 run only when `social.deduction` is present (DL29
also reads a trigger that holds a `verdict`). A scenario with none of the new keys therefore gets the same
validator output as before, line for line, with and without `--strict-social`.

**Exit status and labels.** Every `❌` from `Triggers.check` and `Deduction.check` fails the run, with or
without `--strict-social` (the flag no longer changes the exit code; every unlisted `❌` exits 1), and they
run under `report.run_check('social', …)`, so they carry the stage `social` for the known-failures list. No
lint here adds an entry to `scripts/validator_known_failures.json`: the corpus gains no `❌`, and the four
`test_social_deduction_*` fixtures exit 0. Errors read `❌ ERROR: <AREA>:` and warnings `⚠️ <AREA>:`.

**Action key checks.** The deduction lints key-check the `social.deduction` action lists themselves
(`onRightGuilty`, `onWrongGuilty`, `onMissedGuilty`, `onRightClear`, `onClose`, `escalation[].actions`,
per-suspect lists, `favours.<s>.onBackfire`, and any `confirm_action.onConfirm` among them): each action's
type must be in `scripts/action_key_table.json`, and its keys must be that type's table keys plus `at` and
`cost`. `at` and `cost` are legal only in these lists; `triggers[].actions` is an ordinary action list
where they are not used. The engine-wide `check_action_keys` and its always-allowed set are unchanged, and
these lists are not added to `ACTION_LIST_KEY_NAMES`. DL14 and DL16 read the known action types from the
table (parsed from `scripts/action_key_table.json` inside the social files, which load without
`validate_scenario.rb` in the in-process tests), not from a hand-kept list.

**Where the scenario is.** DL9(g) reads `mission.json`, and DL10 reads `mission.json`'s `display_name` and `description` and a
brief given as an ink file; both resolve against `ctx.scenario_dir`. P10-C1 adds a `scenario_dir:` keyword
(default `nil`: scoring then counts as `tasks`, and the ink brief and description are not read, with a
⚠️ "scenario folder unknown", which `Deduction` emits, only when `social.deduction` exists) to
`ValidateSocial.check` and its `Context`, and passes
`File.dirname(erb_path)` from `validate_scenario.rb` at the `social_issues = ValidateSocial.check(` call (merge
main into the branch first; `validate_scenario.rb` is a busy file). The in-process tests pass `scenario_dir:` to their temp copy, which holds a
`mission.json`. Every small fixture (`final_call/`, `layout/`, `after_wrong/`, `opening/`, `strict/`,
`favour/`, `trust/`) holds its own `mission.json`, a copy of `good/`'s (`strict/`'s with `"scoring":
"tasks"`).

**Who builds what.** P10-C2a builds the simple sets (*cells*, *routes of a fact*, *fadable facts*, *ink
text*, which DL10 and DL15 (C2a) and C2b's *code given freely* read, and *the
ending*, which DL22 (C2a) and DL12 (C2b) both read) that DL3, DL13, DL14 and DL22 need. P10-C2b builds the
rest (room of a route, reachable facts, after a wrong call, opening rooms, gate readers, recovery choice,
close knot) and the rules that use them, including DL14's favour-room warning. Four C2a clauses are tested
only on C2b's small fixtures (DL10's marked-brief and `closeRoute` checks on `trust/`, DL14's `trust`
value-kind on `trust/`, DL14's `unlockable` on `opening/`), so **C2b may fix a fault those cases find in
C2a's section** of `deduction.rb`, the one exception to "its own section", and lists each such fix in its
report. Every deduction message starts `deduction: DL<n>: ` inside the existing `Mail.err` /
`Mail.warn_` helpers (`def self.err` and `def self.warn_` in `validate_social/mail.rb`), so it reads `❌ ERROR: SOCIAL: deduction: DL6: …` or
`⚠️ SOCIAL: deduction: DL8: …`; every trigger message starts `❌ ERROR: TRIGGERS: DL16: ` / `⚠️ TRIGGERS: DL16: `.
The message columns below give the text after that prefix. Tests take the rule from `/: DL(\d+): /`. The
prefix carries only the number, so a co-fire named by sub-clause or as a second message of one rule
(DL9(a) beside DL9(b), DL14's `initiallyHidden` beside another DL14 message) is matched by its message
text (a fixed substring of the message column). The evaluator calls go through the Ruby port (§5.8). Schema shape (DL19) is checked by the schema, not by these
modules.

**Fixtures and tests.**

- `test/js/fixtures/social_deduction/good/`: `scenario.json` (fixture B's data, §4.9, with its rooms and
  NPC records), `mission.json` (`display_name`, a `description` ending "Not a mission." as in §4.9's DL10
  check, `difficulty_level`, and `"scoring": "completion"`), and `ink/`, a **stub set**: each story holds
  only what DL6, DL7, DL8, DL10, DL12, DL18, *room of a route* and the existing social lints read, and no
  other dialogue. That is: the knots, choices, conditions and tags; `VAR` lines for every character
  influence global and synced variable (`VAR ded_b_tomas_influence = 0`, `ded_b_tomas_wary`,
  `ded_b_tomas_questions`, `ded_b_tomas_kind_given`, `b_heard_alarm`, the `se_intel_*` it reads; every
  `ded_b_tomas_*` VAR but the influence global is in §4.9's `syncedVars`); `EXTERNAL se_influence` with its
  fallback function; the `~ se_influence(n, …)` cost and recovery lines; Nair's ungated opening line with the
  cabinet code 7310 and her report-hub lines (DL8 and DL10 read them); Lindqvist's `#give_item` and his
  alarm-gated code choice with 4417. It declares no `ded_b_tomas_latched` VAR. It also carries B's
  Lindqvist `debrief.notes` entry (§9.1), so DL14's note cases mutate it. The clean fixture gives no issue
  of any kind (no error, no warning, from any lint). Every NPC `storyPath` in it
  points into the fixture itself (`test/js/fixtures/social_deduction/good/ink/<story>.json`), and the test
  copies the folder to that same relative path under the temp root, as the pretext model does; P10-K-B
  rewrites the `scenarios/test_social_deduction_b/` prefix when it mirrors B's records (the same holds for
  `final_call/` and `layout/`). P10-K-B mirrors into it, and into `final_call/` and `layout/`, any change
  to B's data or to the lines above (data and tag placement), not other dialogue. The tests copy the folder into a
  temp `repo_root`, as `test/js/validator-social-pretext.test.mjs:48-68` does, and call
  `ValidateSocial.check` in-process (`test/js/validator-social-options.test.mjs:28-35`) with
  **`valid_item_types: nil`**, as the options test does. Do not copy the pretext test's
  `valid_item_types: Set.new([...])`: without `case-file` in it, `social_object_sprites` errors on B's
  case-file board and the clean fixture fails. Each "Bad case" is
  a **one-change mutation of fixture B** unless the column names its own small fixture. A test passes when
  the output **includes the expected message and no message from any other DL rule, except the co-firing
  rules the column lists**. A listed co-fire **must** appear, except one marked "(may)". **Staged
  co-fires:** P10-C2a's cases assert only the co-fires from rules already built when C2a lands (its own,
  P10-B's and the existing social lints); a listed co-fire from a C2b rule (DL5–DL9, DL12, DL18) is written
  into the case marked "after C2b" and not asserted, and the "no other DL rule" check ignores those rules
  until then. The cases this covers today: DL1 → DL12 (Nair's report tag), DL11 → DL12 (no delivery route
  for `ko`), DL14 `remove_item b_cabinet_key` → DL9, and §11.5's DL14 `reveal_hostiles` cases → DL9(a).
  P10-C2b turns those assertions on, as an exception to "its own cases" in the test file (beside the
  C2a-section exception in "Who builds what"), and lists each one in its report. Fixture B's
  expected statuses for every DL6, DL7 and DL8 mutation are in `conformance.json`, so the derived-set lints
  are checked against data, not hand arithmetic (DL7's: Okoro guilty by the pigeonhole step; Lindqvist,
  Haddad and Morgan clear).
- `test/js/fixtures/social_triggers/good/`: `scenario.json.erb`, a scenario with `triggers` and no
  `social`, and `mission.json` with `display_name`, `description` and `difficulty_level` (the CLI's
  directory check exits 1 before any lint without them, `check_scenario_directory_structure` in
  `validate_scenario.rb`). The CLI exit-status test follows `test/js/validator-social-framework.test.mjs` (it
  runs the CLI on the temp copy's `scenario.json.erb` path with `--no-graph --skip-ink`); the bad case
  mutates that temp copy.
- Schema cases (closed shapes, enums, DL19) are added to `test/js/validator-social-schema.test.mjs`, on
  `test/js/fixtures/social_schema/base.json`, which gains a small `deduction` block, one fact with a
  `deduction` field and one trigger.

**Derived sets used below.**

- *Cells*: the clue facts (intel facts with `deduction`).
- *Routes of a fact*: its authored `routes`, plus a `favour` route for every cell of a suspect with a
  `favours` entry.
- *Fadable facts*: every fact named in any `deduction_tamper` action anywhere (stakes, favours, triggers,
  timers, `triggerOnInteract`).
- *Room of a route*: `room` if given. `npc` → the room whose `npcs` holds it. `object` → the room whose
  `objects` holds it. `favour` → the favour's `room`. `trigger` → inferred from the event and `where`:
  an `objectId` or `itemId` naming a room object, or an item in a room object's `contents`, gives that
  room; an `itemId` in an NPC's `itemsHeld` gives that NPC's room when some `#give_item` in that NPC's ink
  would hand **that item** over (a gift or trade), judged per item as `giveItem` does
  (`npc-game-bridge.js:209-245`): the first `itemsHeld` entry matching the tag's type and, if given, its
  selector (id, `opens_lock`, `key_id` or name), or the first entry for a bare `#give_item`; else **none**
  (getting it needs a KO, which is itself a verdict); `card_cloned` or `card_emulated` with `cardName`
  gives the room of the NPC whose `itemsHeld` or `rfidCard` has a card of that name (the clone takes its name
  from `rfidCard`, `chat-helpers.js` `clone_keycard`);
  `connectedRoom` and `room_entered:<r>` give that room; `global_variable_changed:<g>` gives the room of the
  object whose completion writes `g`: a log filter's `completionActions`, an object's `triggerOnInteract`
  `set_global` (B's badge log), a shredded document's `stateWrites`, a `forensic_data_platform` object's
  `minigameData.reviewedVar` or `confirmedVar` (B's device list, stage M2; when a key is absent the
  minigame writes `fdp_reviewed` or `forensic_chain_verified`, so read those defaults too), or, for the fixed globals the backup recovery minigame writes (`backup_restore_initiated`,
  `backup_recovery_source`, `recovery_eta_hours`, `backup_reinfected`,
  `minigames/backup-recovery/backup-recovery-minigame.js:336-342`), the room of the scenario's
  `backup_recovery` object. `timer`, `osint`, `mail` and anything not inferred → unknown, with a
  ⚠️ "route room unknown; set `room`".
- *Reachable facts*: every cell with at least one route that has no `closedBy` (or whose `closedBy`
  fact is not fadable), whose room is not **none** (a KO drop; it counts only when attacks are on, and then
  only for DL6's warning), and whose room is not *beyond the close* (a room whose
  only unlock is an `#unlock_door` beside a `#verdict_close`, or an `unlock_door` beside a `verdict_close`
  action). (Worst case: every tamper fires before the final verdict, and nothing that needs a KO counts.)
- *After a wrong call*: the reachable facts again, with every global that any wrong-guilty list sets (with
  or without `cost`) set true, every `lose_ally` in those lists applied (its `global` set; the NPC's routes
  dropped when `leave` is true) and every `remove_item` applied. Gate conditions are evaluated with those
  values: a route whose gate then fails is closed, and a line, `#give_item`, `#unlock_door` or code whose
  only gate then holds counts as given freely (HaX's office code after `c_keycard_revoked`), except an
  `#unlock_door` or `#give_item` from the NPC wrongly accused. A door needing a removed item closes unless
  another way opens it.
- *Opening rooms*: `startRoom`, plus every room reachable from it through doors that are **open from the
  start**, breadth-first over `rooms.<id>.connections`. A door is open from the start when its destination
  has no `locked: true`, or when the player can open it at once: its key, keycard or RFID card is in
  `startItemsInInventory`; or its key or card **lies loose** in an opening room; or it is given by an
  opening-room NPC's `#give_item`; or the door is opened by an opening-room NPC's `#unlock_door`, which
  counts only when that NPC lists the room in its `unlockable` (the server refuses an NPC's unlock
  otherwise, `validate_npc_unlock` in `app/models/break_escape/game.rb`; without it, a DL8 ⚠️ "NPC '<n>' unlocks
  '<r>' but its unlockable does not list it", beside DL14's error); or, for a
  PIN or password door, its code is **given freely** in an opening room (written on a loose object's text,
  or said in an opening-room NPC's ink; *a code given freely*, below).
- *A door only an NPC may open* is never a key lock (or a default lock) in a fixture whose player carries a
  lockpick: a lockpick opens every key lock. Use an RFID door whose `requires` names a card that exists
  nowhere in the scenario (§9.2's sanctum, §9.3's comms door).
- *One rule for locked containers* (keys, cards, codes and facts alike): a locked container in an opening
  room is **open from the start** on the same terms as a door (its code given freely, its key loose or
  given). Anything inside a container that is not open from the start is **not in an opening room**, whatever
  room the container stands in, until the container's own lock is opened: its facts are not opening facts,
  and a key, card or code inside it opens nothing from the start. "Loose" means a room object, or an item
  in a container that is unlocked or open from the start. "Freely" means the line or `#give_item`/`#unlock_door`
  tag is reachable with no choice condition and no conditional block around it; a gated one (after the
  player has done something elsewhere) counts as closed. A line that follows a knot-level conditional
  divert (`{ x: -> elsewhere }`) is still free: only a condition on the line's own choice, or a conditional
  block containing the line, makes it gated. Doors that need a puzzle with no free answer
  (lockpicking, a PIN whose code is found elsewhere) count as closed: the puzzle is the work. Doors opened
  by an NPC's `eventMappings` (fixture D's guard) count as closed.
- *A code given freely* (DL8; a `pin` or `password` lock on a door or a container): the code is the
  lock's `requires` as a string (`requires.to_s`; the PIN check in `validate_scenario.rb` accepts a string
  or an integer). It counts as given when it **appears** (a) in the `text` or `observations` of a loose
  object in an opening room (a `textVariants` value is conditional and does not count; an item inside a
  container counts only when that container is open from the start), or (b) in the *ink text* (below) of
  an opening-room NPC, on a **free** line. An opening-room NPC is one in an opening room's `npcs`, phone
  NPCs listed there included (B's Nair); a top-level `phoneNPCs` entry is not read. A free line is the
  "Freely" rule above, applied per source line: no condition on its own choice or on any choice it is
  nested under (`++` under a conditioned `+`), and no multi-line conditional block or inline conditional
  around it; a knot-level conditional divert before it does not gate it. A condition on the NPC's own
  influence, questions or wary variables gates a code too (unlike an `npc` route's grant under *Opening
  facts*): codes follow the same rule as `#give_item` and `#unlock_door`, which the fixtures' hand checks
  assume (A's Venn gives the archive code on a choice gated on `se_intel_a_venn_ward_charm`, so the
  archive stays closed, §9.2). Any knot of the story counts; the line is not traced from the story's
  start, since the validator reads source lines as the pretext and mail lints do (`Pretext.scan_story`,
  `Mail.parse_email_story`). **Appears** is a whole-token match: the code with no letter or digit
  directly before or after it (`(?<![[:alnum:]])<code>(?![[:alnum:]])`, case-sensitive for a password),
  so "7310" matches "HR's cabinet code is 7310 if you need the files" but not "17310", "7-3-1-0" or
  "seven three one zero". A code held only in a `VAR`, a `~` line, a tag or a comment, or printed from a
  variable (`{b_code}`), does not count. A missed spelling counts the lock as closed, which can only make
  DL8 quieter, so fixtures and missions write the code as digits on the line that gives it. The *after a
  wrong call* view re-reads the same lines with that view's globals (C's office code from HaX, gated on
  `c_keycard_revoked`).
- *Opening facts*: cells with a route whose room is an opening room and whose source is not inside a
  container that is closed at the start (such a container is a closed place of its own for DL8's warning).
  Unknown and none do not count. An `npc` route's grant counts as opening only when its `#grant_fact` is
  reachable through choices whose conditions name nothing but that fact's own `se_intel_*`, the witness's
  own influence, questions or wary variables, or `not` of those; a choice or block reading any other global
  is gated. A `favour` route counts as opening only when its favour's `unlockFact` is itself an opening
  fact, worked out first **without** favour routes (the ask needs that fact held, §3.4), so a favour whose
  errand room is an opening room but whose `unlockFact` lies behind a closed door adds nothing to the
  opening set. In DL8's one-closed-room warning the same test uses the opening facts plus that room's
  other facts (A's favour, in the cloakroom and unlocked by the hall's glass, counts there, as §9.2's hand
  check has it; `deduction/sim/r8_favour.js`). Only A has a favour, so A, C and D's DL8 results do not move.
- *Progress topic* of a witness: a choice whose *topic flow* charges influence and sets a global that has
  a *gate reader*, and grants no clue (Tomás's alarm topic, which sets `b_heard_alarm` in its body and
  charges through `-> charge`, §7.2). The *topic flow* of a choice is its body plus every knot reached from
  it by divert, followed in order and transitively, never through a choice, and stopping at the knot that
  holds the choice (the hub). Both DL6 clauses that read a progress topic (its charge and its wary test)
  read this flow, so a charge reached only by divert still makes the topic a progress topic.
  A *clue topic* of a witness is a choice whose topic flow holds a `#grant_fact` of a cell (§7.2's
  `[Who's been unhappy on nights?]`, whose grant sits in `ask_unhappy`, the knot it diverts to).
- *Gate readers* of a global `g`: a trigger or timer `condition`, an `eventMappings` `condition`, an aim
  `unlockCondition`, or an ink choice condition (`{...}` on a `+`/`*` line) or conditional block in a
  story the scenario loads, that names `g`. Credits, closing-card lines and plain ink text do not count.
- *Recovery choice* of a witness: a choice in that witness's story whose body raises influence (calls
  `se_influence` with a positive number, or carries `#influence_gained` or `#influence:<n>` with a higher
  value).
- *The ending* of a case: the global a credits music entry keys on, or, for a success-screen case, the
  conclusion aim's tasks **other than `stakes.solvedTask`** (which the runtime settles at close, completed or
  skipped), whichever the scenario uses. For B that is `b_case_closed`.
- *A close knot*: `#verdict_close` counts as warned when it sits in the body of a choice, or in a knot
  reached only through choices, whose sibling choice set includes one whose text starts "Not yet". For a
  knot, the sibling set is that of the choice whose body diverts **directly** to the knot holding
  `#verdict_close` (B: `close_check`'s choices, not Nair's report hub).
- *Ink text* of a story (what DL10 and DL15 scan, and where *a code given freely* looks): the words the
  player can see, read from the `.ink` sources, never the compiled `.json`. The files are the story's root
  source (`ValidateSocial.ink_source_path` on the NPC's `storyPath`) and its `INCLUDE`s
  (`ValidateSocial.ink_files`). A story DL10 or DL15 must read that has no source gives one ⚠️ "no ink
  source for '<storyPath>'; its text was not checked", as the pretext lint does for a missing story (B and
  the small fixtures carry their sources, so the clean fixture stays quiet). Line by line, after removing
  comment lines (`ValidateSocial.ink_lines`), inline `//` comments (`Pretext.strip_comment`), `/* … */`
  comments (across lines) and `TODO:` lines:
  - Skipped whole: blank lines; knot, stitch and function headers (`=`); logic lines (`~`, so `~ return`,
    assignments and `se_influence` calls); `VAR`, `CONST`, `LIST`, `EXTERNAL` and `INCLUDE` lines;
    tag-only lines (`#`); divert- or thread-only lines (`->`, `<-`); a lone `}`; and a bare conditional or
    branch head with nothing after its colon (`{ ded_b_tomas_wary:`, `- else:`). This is the meta set of
    `check_ink_dialogue_hazards` in `validate_scenario.rb`, except that text inside conditionals is kept
    (below).
  - A choice line (`+`, `*`, nested `++`) keeps its text: the bracketed part and any text before or after
    it, with the markers, a `(label)`, its leading `{condition}`s and a trailing divert removed. A gather
    (`-` outside an open `{` block) keeps the text after its marker and label; inside an open `{` block a
    `- <cond>:` line is a branch head, and only the text after its first colon is kept.
  - From what is left, removed: every tag (from an unescaped `#` to the end of the line, so
    `#grant_fact:a_okafor_brass_token` and `#verdict:report:ded_b_okoro` are never text); every divert
    and its target (`-> charge`, `-> DONE`, `-> END`); glue (`<>`); and a variable print (`{name}`, a
    lone identifier or dotted name in braces). An inline conditional or sequence (`{cond: a | b}`,
    `{a|b}`, `{&a|b}`, `{~a|b}`, `{!a|b}`) keeps each branch's text and drops its head (the text before
    the first top-level colon, when there is one).
  - A leading speaker prefix is removed when its name is `Narrator` (or `Narrator[<id>]`), the player, or
    an NPC's `id` or `displayName`, case-insensitive, built as `check_ink_files` in `validate_scenario.rb`
    builds its local `valid_speakers` set (every NPC's `id` and `displayName`, the player's `id` and
    `displayName`).
    Any other `Word:` stays as text (a label such as "Profile: …" is shown to the player).
  What remains, whitespace-normalised, is the line's ink text. DL15's term checks and DL10's number
  patterns test each line on its own; DL10's brief check ("appears verbatim") tests the story's lines
  joined in file order with single spaces, so a profile sentence split over two lines still matches.
  Knot names, variable names, ids in tags and comments therefore never trip DL15, and a speaker's name is
  never read as something said.

| Id | Condition (error unless marked ⚠️) | Message | Bad case |
|---|---|---|---|
| DL1 | Shape: required keys; `suspects` 1–6, unique; each suspect is an NPC in some room's `npcs` (a top-level `phoneNPCs` entry does not count) and a `social.people` id with a non-empty `name` | "suspect '<id>' is not an NPC in any room" / "has no social.people name" | `ded_b_morgan` typed as `ded_b_morgen` in `suspects` (Morgan, not Lindqvist, whose `debrief.notes` entry would add DL14's note message; co-fires: DL1's people-name message, DL3 "fact names suspect … which is not a suspect", DL12 for Nair's `#verdict:report:` tag that still names the original id, DL13 for the typo's verdict and outcome globals; DL5, DL6, DL8 and DL21 are skipped after DL1's error) |
| DL2 | `slots` ids unique, `perSuspect` valid; every clue's `slot` exists; clue ids match `^[a-z][a-z0-9_]*$`; `count` ≥ 1 | "clue '<c>' names slot '<y>', which is not declared" | the `no_grievance` clue given `slot: "carry"` (grievance cells are all opening facts, so no other count reasoning moves; co-fires: DL3, one cell short in that slot; DL5, DL6, DL8, DL21 skipped) |
| DL3 | Every cell's `suspect` is a suspect and `clue` a clue; `subject` equals `suspect`; for each clue, cells equal `count`; each suspect has exactly one cell in each `exactlyOne` slot and at least one in each `oneOrMore` slot; no two cells of one suspect hold the same clue (§4.1) | "clue '<c>' has count 2 but 3 facts hold it" / "suspect '<s>' holds clue '<c>' twice" | a third `grievance` fact, declared (`se_intel_<f>`) and routed through `t_b_hr_summary` (whose `grant_facts` gains it), so only DL3 fires (DL5, DL6, DL8, DL21 skipped) |
| DL4 | Profiles: ids unique, `text` and `label` non-empty; every rule passes `validate_rule`. ⚠️ when a profile is unsatisfiable on static grounds (`profile_satisfiable?` in the Ruby port, the export `profileSatisfiable(profile, deduction, intelFacts)` in `social-deduction.js` (§5.1), the conformance key `satisfiable` with one unsatisfiable case per clause and one satisfiable case, §11.1): a `has c` of a clue with count 0; a `markedAtLeast n` with `n` above the total count of marked clues, or above the largest number of cells any one suspect has in slots that hold marked clues; an `all` that needs two different clues in the same `exactlyOne` slot, or both `has c` and `not has c`. Fixture A's Courier (matched by nobody in the truth, by design) is satisfiable and gives no warning | "profile '<p>' rule: unknown key 'hasnt'" / "⚠️ profile '<p>' can be true for nobody: markedAtLeast 4 but only 3 marked clues exist" | `{ "hasnt": "grievance" }` (co-fires: the schema error for the same key (CLI only: the in-process test sees no schema errors); DL5, DL6, DL8 and DL21 are skipped after DL4's error) |
| DL5 | `solution` covers every suspect and only those, and equals the truth; zero guilty is ⚠️ | "solution says '<s>' is '<x>' but the clues make them '<y>'" | swap the `clue` of `b_okoro_grievance` and `b_haddad_grievance` (the truth then has zero guilty: co-fires DL5's own zero-guilty ⚠️; DL21 quiet: equal cells in every slot) |
| DL6 | Every suspect is decided, the same way as the truth, with only the reachable facts held (an error otherwise). When attacks are on and a suspect is undecided only until the KO-drop routes (room **none**) are added, that is a ⚠️ instead of the error; with `disableAttacks: true` KO-drop routes never count. ⚠️ when a witness (an `npc` route) holds more charged topics (*clue topics* plus *progress topics*, both read over the *topic flow*) than the questions they answer before `wary` (first free, then 15 a question against the `wary` threshold) and their ink offers no *recovery choice*; a recovery counts only if it lifts influence to at least `wary.at + rearmMargin` and the wary flag has `clearOnRearm: true`; a suspect's own `npc` route is not budgeted, nor is an NPC with no `social.characters` entry. ⚠️ "progress topic '<choice>' in '<n>' is a once-only choice or has a wary branch; wariness can close '<global>' for good" when a progress topic is a `*` choice, or a test of `ded_<n>_wary` can skip its answer or its global write: a conditional block or conditional divert on the wary global placed before the `set_global` (`~` or `#set_global`) in the choice's *topic flow* (*Progress topic*, below). A wary test after the global write does not count (B's `charge` knot gives its tell "Tomás glances at the clock." after the alarm's `#set_global`, so clean B is quiet). ⚠️ when, with the facts reachable *after a wrong call*, some innocent other than the one wrongly accused can no longer be decided ("after one wrong call, '<s>' can only be decided by ..."). ⚠️ when attacks are on and an `npc` route of a non-suspect, non-`koImmune` NPC is the only route still open to a fact some suspect needs (a KO of that witness would strand the suspect; set `koImmune: true` on clue-holding witnesses). ⚠️ when an ink line or action runs `#remove_npc` / `lose_ally` on an NPC whose `itemsHeld` or `rfidCard` holds the only key, card or code to a room that holds routes, with no `#give_item` of it before the removal. The `<facts>` list comes from `deciders()` (§5.1); when only a pair or more decides, the message names `settlingFacts()` instead | "'<s>' cannot be decided once every tampering has happened: needs one of <facts>" / "⚠️ '<s>' can only be decided by knocking someone out" / "⚠️ witness '<n>' holds 4 clue topics but answers 3 before turning wary, with no way to win them back" / "⚠️ knocking out '<n>' would leave '<s>' undecidable" | make `b_lindqvist_device` and `b_haddad_device` reachable only as KO drops: `b_haddad_phone` (`type: "phone"`) and `b_haddad_laptop` (`type: "laptop"`) in Haddad's `itemsHeld` (her ink has no `#give_item`, so no per-item gift matches); triggers `t_b_ko_1` and `t_b_ko_2` on `item_picked_up:<type>` with `where.itemId`, each granting one fact, places "Haddad's bag"; the two facts' routes swapped to those triggers, and the two facts taken out of `t_b_device_list`'s `grant_facts`. One `personal_device` copy is unseen against two hidden device cells, so Lindqvist is undetermined (access and grievance T, device U); Haddad is still clear on access. B has attacks off, so the result is the error for Lindqvist, needing one of those two facts (co-fires: none). P10-A computes the statuses in `conformance.json` from this exact mutation |
| DL7 | Every fadable fact: (a) declares `deduction_faded_<f>` (bool, false); (b) has at least one route with `closedBy: "deduction_faded_<f>"` and at least one without; (c) each `closedBy` route is gated: a `trigger` route's `condition` names `deduction_faded_<f>`; an `npc` route's ink names it in a condition; an `object` route is ⚠️ (cannot be traced; gate it with a trigger); (d) each route without `closedBy` is a different `via`/`id` pair from every `closedBy` route. On any cell, a `closedBy` naming another global (§4.2, e.g. A's `a_lodge_suspicious`) needs that global declared as a bool, and the route gated on it as in (c) (its trigger's `condition` or the NPC's ink names it; an `object` route ⚠️) | "fact '<f>' can be destroyed but has no other route" / "route trigger 't_y' of fact '<f>' is closedBy 'a_lodge_suspicious' but its condition does not name it" | add a `deduction_tamper` of `b_okoro_access` to a timer (co-fires: DL13 for the undeclared `deduction_faded_b_okoro_access`; not DL6: the badge-log route has no `closedBy`, so the fact stays reachable) |
| DL8 | No early collapse: with the opening facts held, (a) at most `earlyCollapse.maxGuilty` (default 0) suspects are guilty, and (b) at least `ceil(minOpen × suspects)` (default 0.5) are undetermined. Suspects in `allowEarly` are left out of both counts; `allowEarly` without `_why` is an error. ⚠️ when at least two rooms are closed at the start (hold routes and are not opening rooms; a container in an opening room that is not open from the start, and holds routes, counts as a closed place of its own, both in that count and as "any one of them") and the opening facts plus those of any **one** of them decide every suspect (the rest of the map would not matter). A case with one closed room never gets this warning | "the opening rooms decide 3 of 4 suspects; the case collapses early" / "⚠️ the opening rooms and 'a_cloakroom' decide every suspect" | move the device list terminal `b_device_list` into the office (its trigger route's room follows the `reviewedVar`'s object) |
| DL9 | Rigidity, wrong-call costs, retry and endings. *Play-changing* effects: `fail_mission`, `remove_item`, `lose_ally`, `reveal_hostiles`, `deduction_tamper`, and a `set_global` with `cost: true` whose global has a gate reader. (a) Derived rigidity: `strict` if any `fail_mission` is in `onWrongGuilty`, `onMissedGuilty`, `escalation` or a per-suspect list; else `costly` if any of those lists holds a play-changing effect; else `light`. It must equal `stakes.rigidity`. (b) A `cost: true` global with no gate reader is an error. (c) ⚠️ when `when` is `anytime`, `accuse`, `act` or `ko` is allowed, and some innocent's wrong-guilty lists (global, per-suspect, and any `escalation`) hold no play-changing effect. (d) `disclosure: "brief"` needs a non-empty `briefText` that appears verbatim in the brief; `disclosure: "hidden"` needs a non-empty `twistNote` and no `briefText`. (e) A strict case needs `when: "final"`, `stakes.solvedTask`, an ending in credits (not a `success` conclusion screen), and two music entries on its ending trigger, one conditioned on `!globalVars.mission_failed` and one on `globalVars.mission_failed`, the second with a non-victory playlist and its own `headerText` or credits title (§7.10); each missing piece is an error. (f) `retry: 1` needs `when: "final"` and `final` in `allowed`. (j) `reveal: "now"` with `when: "final"` is an error (nothing is graded before the close, so "now" has no meaning); escalation under `when: "final"` is allowed and runs at Finish, `wrongCount` being set at close (§5.5). (i) ⚠️ when `reveal` is `end` and a `cost: true` global, or an escalation step meant to change play, has no `"at": "verdict"`: it would run only at Finish, after the case has closed, so it gates nothing. (g) Scoring (read from `mission.json` in `ctx.scenario_dir`, default `tasks`; §8 "Where the scenario is"): `stakes.scoreLine: true` needs `solvedTask` and scoring `tasks`; ⚠️ when `briefText` mentions the score (`\bscore\b`) under any other mode. A skipped `solvedTask` never counts as a play-changing effect, so under `completion` or `partial_then_complete` a `costly` case still needs one from the list above. (h) A case whose **declared** `stakes.rigidity` is `strict` or `costly` (a mismatch with the derived one is (a)'s message, not (h)'s) needs, all three (§5.4; the ticker clause only when the case can end in credits): its conclusion screen, when `bond_visualiser`, has `bondVisualiserOpts.headerText` with neither "COMPLETE" nor "SUCCESS"; every music entry with `credits` or `closingCard` (on any trigger the case's ending can fire) has a `headerText` with neither word; and the scenario has a `creditsOverlay.ticker` whose lines have none of "COMPLETE", "SUCCESS", "WELL PLAYED", or uses `creditsTheme: "cyber"` (its fixed STATUS "COMPLETE" is accepted, §5.4) | "stakes.rigidity is 'light' but onWrongGuilty holds fail_mission, which is 'strict'" / "cost global 'a_lodge_suspicious' is read by no gate" / "strict case: no music entry for a loss (condition on mission_failed)" | change B's rigidity to `costly` |
| DL10 | The brief: every profile `text`, and each `parts.items` entry of a profile that has `parts` (the board shows those in its place, §6.3), appears verbatim (whitespace-normalised) in `scenario_brief` (`brief.source: "scenario_brief"`) or in the named `.ink` file's *ink text* (§8 derived sets, the lines joined) (`"ink"`). ⚠️ when a case with a `markedAtLeast` rule has a brief that says "marked" (or the `markedLabel`) nowhere outside the profile text ("the brief never says what makes a clue marked", §7.9). ⚠️ when the brief, `briefText`, `verdictNoun`, `title`, `closeHint`, `closeRoute`, `debrief.closingLine`, `debrief.notes[].text`, the objectives' aim and task titles, the `mission.json` `display_name` and `description` (read through `ctx.scenario_dir`), or the *ink text* of any NPC whose story carries a `#verdict*` tag or the favour warning implies a number of guilty: case-insensitive `\b(exactly\|only)\s+(one\|two\|three\|\d)\s+(of (them\|you\|these\|the suspects)\|people\|persons?\|suspects?\|<guilty noun>s?)\b` (so a clue count such as "There is only one" in a profile does not match), `\bone of (them\|you\|these)\s+(is\|was)\b`, `\b(two\|three\|\d) of (them\|you\|these)\b`, `\bthe one who\b`, and `\bthe (real \|actual )?<guilty noun>\b` or `\bnot the <guilty noun>\b` with the case's own noun | "profile '<p>' text is not in the brief" / "⚠️ 'Not the insider' implies there is one insider" | set B's clear noun back to "Not the insider" |
| DL11 | KO: `ko` in `allowed` with `disableAttacks: true` is an error; attacks on and `ko` not in `allowed` is an error (a KO always counts, §5.11); a suspect with `koImmune: true` is ⚠️ | "verdict kind 'ko' is allowed but disableAttacks is true: nobody can be knocked out" / "attacks are on, so a knockout counts as a verdict: add 'ko' to verdicts.allowed" | add `ko` to B's `allowed` (first message; co-fires: DL12, no delivery route for `ko`) |
| DL12 | Verdict and close wiring. Each allowed kind has a delivery route (`accuse`: an ink `#verdict:accuse` in a suspect's own story or `#verdict:accuse:<s>` anywhere; `report`: `#verdict:report:<s>`; `act`: a `verdict` action with value `guilty` (the default) or `#verdict:act:<s>`; `trust`: an ink `#verdict:trust` in a suspect's own story, `#verdict:trust:<s>` anywhere, or a `verdict` action with `value: "clear"`; `final`: a `case-file` with `mode: "deduction"` and `allowSubmit: true`; `ko`: attacks on). Every `#verdict:<kind>` without a suspect is in a suspect's own story; every `#verdict:<kind>:<s>` names a suspect and an allowed kind; with `when: "final"`, `accuse`, `act` and `trust` tags are errors, and so are `accuse`, `act` or `trust` in `allowed` and any `verdict` action (§4.1); `final` in `allowed` without `when: "final"` is an error. There is at least one close route (`#verdict_close`, a `verdict_close` action, or the final call). Each `#verdict_close` is in a *close knot* (§8, derived sets: in a choice body, or a knot reached only through choices, with a sibling choice starting "Not yet"); each `verdict_close` action is inside a `confirm_action`'s `onConfirm`. `when: "anytime"` needs a non-empty `closeHint`; ⚠️ when `when` is `anytime`, `allowed` has no `trust` and the case has no `closeRoute` ("nothing tells the player how this case closes or that anyone left unnamed is cleared: set closeRoute"). ⚠️ when ink reads `deduction_decidable_<s>` in a case with `nudge: false` (the runtime never writes it, §4.4). ⚠️ when a close route cannot reach *the ending*: after each close route, the ending must be set by `onClose`, by a trigger whose `on` is a global `onClose` sets (its condition may narrow it), or by an object in a room that the same close route unlocks ("close route in knot 'pull_out' leaves no way to the ending"). A witness (an `npc` route that is not a suspect) that is not a `social.characters` entry with a `reports` threshold is ⚠️. ⚠️ when a tag other than `#exit_conversation` follows `#verdict_close` on the same ink line ("tag '#unlock_door:a_sanctum' follows #verdict_close in knot 'go_in': put it first"; §7.5). ⚠️ when a line holding `#verdict_close` also holds `#ending_check` ("#ending_check on the close line in knot 'send': put it inside the brackets of the confirm choice"; §7.5, DR-1). `act` may come from a **device** with no conversation (§13.1 Q12): a `verdict` action inside a `confirm_action`'s `onConfirm`, in a minigame's completion actions, or in a trigger, is a valid `act` route; ⚠️ when a `verdict` action sits directly in a plain object's `triggerOnInteract`, with no `confirm_action` around it ("device verdict on 'a_seal_lever' has no warned confirm: wrap it in confirm_action"; §7.4). ⚠️ when an NPC's `eventMappings` entry with a `conversationMode` (`person-chat`, `video-call` or `phone-chat`) is keyed on `global_variable_changed:deduction_closed` or `global_variable_changed:deduction_outcome_<s>` (any suspect): each of those branches of `_handleEventMapping` ends whatever minigame is open before it launches, delayed or not (`npc-manager.js`, the person-chat branch's "Close any currently running minigame" step and the phone branch of `_handleEventMapping`), so the call can end the debrief the close is opening ("conversation on 'deduction_closed' for '<n>' can end the debrief: key it on a global onClose sets at Finish"; §5.5 "The debrief, once") | "#verdict_close in knot 'send' has no 'Not yet' choice beside it" | drop `close_check`'s "Not yet" choice from Nair's ink (§7.5; co-fires: none) |
| DL13 | Declared globals, not imported: `deduction_closed` (false), `deduction_verdict_<s>` and `deduction_outcome_<s>` (`""`) for every suspect, `deduction_favour_<s>` (false) for every favour, `deduction_faded_<f>` (false) for every fadable fact, `se_intel_<f>` (false) for every cell, `deduction_decidable_<s>` (false) for every suspect when `nudge` is on (§4.4), `mission_failed` (`""`) when any `fail_mission` exists. The runtime's own state globals (`deduction_case`, `ded_v:<s>`, `ded_mark:<s>`, `ded_fav:<s>`, `ded_nudged:<s>`, `ded_kow:<s>`, `ded_seen:<f>`, `ded_faded:<f>`, `ded_saved:<f>`, `ded_ran:<token>`) and the triggers module's `trig_fired:<triggerId>` are not declared: the runtime writes them and reads a missing one as its default | "global 'deduction_outcome_ded_b_morgan' is not declared" | delete one declaration |
| DL14 | References resolve: `verdict.suspect` is a suspect; `deduction_tamper.facts` are cells; `remove_item.item` (a string or an array) and every `favours.<s>.item` name an item in the scenario that is neither `type: "key"` (keys live on the key ring) nor a notes type (`/^notes\d*$/`, which goes to the notepad), since `remove_item` can remove neither; every NPC in `reveal_hostiles.npcs` is an NPC of some room with `behavior.initiallyHidden: true` and a `behavior.hostile` block with `startHostile: true` (the engine turns such an NPC hostile on its first reveal, §5.7); `lose_ally.npc` is an NPC and its `global` is declared; `favours` keys are suspects, `unlockFact` a cell of that suspect, `room` a room, `item` an item in that room or in a container there; ⚠️ (built by P10-C2b, which owns *room of a route*) when the favour's room also holds a route, other than the favour itself, to one of that suspect's cells; `stakes.solvedTask` and every `complete_task` name tasks; no list holds `skip_task` (not an action; `solvedTask` covers it); no deduction list and no `triggers[].actions` list holds `give_item` (the server strips a `give_item`'s item from the bootstrap and accepts the grant only on its listed paths, which these lists are not on: "stakes list 'onRightGuilty' holds give_item; give the item from ink or a `triggerOnInteract`"); `stakes.solvedTask` is completed only by the runtime, so no ink `#complete_task`, mapping `completeTask`, `taskOnKO` or `complete_task` action names it (a skipped task can still be completed later, which would undo the stake); every action in `stakes`, `escalation`, per-suspect and favour lists, and recursively in any `confirm_action.onConfirm` among them, has a type in the action key table and only that type's keys plus `at` and `cost`, with the table's required keys present ("stakes list 'onWrongGuilty' action type 'reveal_hostile' is unknown"); `verdict.value` is `guilty` or `clear`, and `kind: "trust"` with `value: "guilty"`, or `value: "clear"` with a kind other than `trust`, is an error ("verdict action on '<s>' is clear but kind 'act'"); the kind is one of `allowed` (the Ruby known-kinds list holds `accuse`, `report`, `ko`, `act`, `trust`, `final`); `debrief.notes[].suspect` is a suspect, every `globalVars.<g>` its `condition` names is declared in `globalVariables`, and the condition parses in the strict action-condition grammar (`evaluateActionCondition` in `utils/global-condition.js`, checked by `action_condition_problem`: `globalVars.x`, `!`, `=== !== >= <= > <` against a literal, `&&`, `||`, no parentheses; a malformed condition is false at run time); every `#unlock_door:<r>` in an NPC's ink has `<r>` in that NPC's `unlockable` ("NPC '<n>' unlocks '<r>' in its ink but its unlockable does not list it": the server refuses the unlock, `validate_npc_unlock`) | "remove_item names 'b_cabinet_key', a key: keys cannot be removed" / "debrief note for '<s>' reads 'c_released_x', which is not declared" | add `{ "type": "remove_item", "item": "b_cabinet_key" }` to B's `onWrongGuilty`, with a `type: "key"` item of that id in the office (co-fires: DL9, the derived rigidity becomes `costly`) |
| DL15 | Banned terms (§3.11) in player-facing strings: `title`, `verdictNoun`, slot and clue labels, clue `clause`, `countLine`, profile `label`, `text` and `parts.items`, `briefText`, `tamperText`, `closeHint`, `closeRoute`, `markedLabel`, `debrief.*` (`notes[].text` included), favour `debriefLine`, every action `text`, route `place`, the facts' `text` and `label` for cells, and `scenario_brief`; and the *ink text* (§8 derived sets) of every suspect, every `npc`-route witness and every story carrying `#verdict*`, `#grant_fact` or `#deduction_favour`. Errors for the banned list, ⚠️ for the warned words (`quest`, `arkham`, and `herald`, `zealot`, `chosen` as profile labels). In ink, `token` and `tokens` are ⚠️ only (a "session token" is ordinary Cyber Security dialogue), the rest stay errors. `_allowTerms: [...]` on the deduction block exempts a listed word, with a `_why` note | "player-facing text uses 'token' (clue 'brass_key' label)" | a clue label "the brass token" |
| DL16 | Triggers (any scenario): ids unique and non-empty; `on` non-empty; `actions` a non-empty array whose types are all in the action key table (`scripts/action_key_table.json`, which holds every `apply-actions.js` case including the new ones of §5.4; the one source, read by `triggers.rb` and reused by `deduction.rb` for stakes lists) and whose keys are that type's table keys (no `at` or `cost` here); `where` an object of scalars; `condition` parses in the strict action-condition grammar (as DL14's note conditions). Type checks recurse into `confirm_action.onConfirm`. No state global is declared for the module: it writes one boolean `trig_fired:<triggerId>` per fired trigger. ⚠️ when a trigger with `once: false` either has an action that can emit its own `on` event (a `set_global` of the global its `on` names, or any `set_global` under `global_variable_changed:*`) or has an `on` that is an `item_picked_up` event. ⚠️ when a trigger listens for `door_unlocked` on a room some NPC's ink opens with `#unlock_door` (that path emits `door_unlocked_by_npc`, §5.2): "trigger '<t>' listens for door_unlocked on '<r>', which NPC '<n>' opens: also listen for door_unlocked_by_npc". ⚠️ when one event grants the same fact from both an event mapping's `actions` and a trigger (the grant is harmless twice, but one route is dead weight and the two can drift apart) | "trigger 't_x' action type 'grant_fact_all' is unknown" | misspell an action type (`grant_fact_all`; never `grant_facts`, which is known) |
| DL17 | Final call config: `finalCall` only with `final` allowed; `requireGlobal` declared when set | "finalCall.requireGlobal 'b_ready' is not declared" | its own small fixture `social_deduction/final_call/`: B's data and stub ink with `allowed: ["final"]`, `when: "final"`, a submit board with `allowSubmit: true`, `finalCall.requireGlobal: "b_ready"` left undeclared, and Nair's four `#verdict:report:` name choices removed from her stub ink (her `#verdict_close` step stays, so DL12 is quiet; Tomás's ink stays, so DL18 is quiet). B itself has no `finalCall`, and adding one under `allowed: ["report"]` would trip DL17's other clause |
| DL18 | Every cell has at least one route, counting the implicit favour routes (a cell whose only route is its suspect's favour authors `"routes": []`, §4.2); every `trigger`/`object`/`timer`/`npc` route id exists; the route really grants the fact (`trigger`/`timer`/`object`: a `grant_fact` naming it, or a `grant_facts` whose `facts` lists it, also inside `confirm_action.onConfirm`; `npc`: the NPC's `.ink` contains `grant_fact:<f>`); every `object`, `trigger` and `timer` route has a non-empty `place`, and every `npc` route without one names an NPC that is a `social.people` entry with a `name` (§4.2); a grant found anywhere (a `grant_fact`, an entry of a `grant_facts` list, or an ink `grant_fact:<f>`) but not listed in `routes` is ⚠️; ⚠️ when a trigger uses `fingerprint_identified:<owner>` and that owner's prints are on more than one object (§7.7) | "fact '<f>' lists route trigger 't_y', which grants nothing of the kind" / "route trigger 't_y' of fact '<f>' has no place" | point `b_haddad_grievance`'s route at `t_b_badge_log` (its cell leaves the opening facts, but both `grievance` copies are still seen at the opening, so Haddad clears by count and DL8 stays quiet; DL18's own ⚠️ for the now-unlisted grant in `t_b_hr_summary` co-fires) |
| DL19 | Enums and closed shapes, among them: `verdicts.allowed` items from `accuse`, `report`, `ko`, `act`, `trust`, `final`; `voice` `plain` or `pulp`; the optional keys `markedLabel`, `closeRoute` (strings), `profiles[].parts` (closed: `join` `any` or `all`, `items` a non-empty string array) and `debrief.notes` (at most 12 items, each closed with `suspect`, `condition` and `text`, all required strings; `debrief` stays closed); the `verdict` action's `value` (`guilty` or `clear`) where the schema shape-checks it; and `deduction_tamper`'s optional `emptyText` (string). The runtime's state globals (`deduction_case`, `ded_*:<id>`) are written by the runtime, not authored, and are not schema-checked | schema message (`validator-social-schema.test.mjs`) | `reveal: "later"`; `"voice": "noir"` |
| DL20 | A deduction board by any route requires `social.deduction`: a `case-file` object with `mode: "deduction"`, a `#trigger_minigame:case-file` tag with `mode=deduction` in any ink, or an `openMinigame` with `type: "case-file"` and `minigameData.mode: "deduction"` (S24); `allowSubmit: true` (on an object) requires `final` in `allowed` | "case-file '<id>' is a deduction board but the scenario has no social.deduction" / "#trigger_minigame:case-file mode=deduction in '<story>' but the scenario has no social.deduction" | a deduction board with no block; an `openMinigame` deduction board with no block |
| DL24 | `allowSubmit` on a launch route is an error: in a `#trigger_minigame:case-file` tag's parameters (any form `parseMinigameTag` accepts: `key=value` pairs split by spaces or `\|`, or the escaped JSON object; DL20 reads `mode` the same way), or in an `openMinigame` `minigameData` (S24, §5.12). The starter ignores it there, so the author would get a board with no final call | "allowSubmit on #trigger_minigame:case-file in '<story>' is ignored: the final call lives only on a placed case-file object" / "openMinigame on '<npc>' sets allowSubmit: put the final call on a case-file object" | B's Nair ink gains `#trigger_minigame:case-file\|mode=deduction\|allowSubmit=true` (co-fires: none) |
| DL25 | ⚠️ (`triggers.rb`, any scenario, S25): an object with `locked: true` whose `triggerOnInteract` holds `grant_fact` or `grant_facts`: it runs before the lock check (`systems/interactions.js`), so the clue is granted on the first touch | "triggerOnInteract on locked '<id>' grants '<f>' before the lock: put the evidence in contents" | B's locked container that holds the HR summary given a `grant_fact` on `triggerOnInteract` (co-fires: none; the notes item inside keeps its pickup route, so DL18 stays quiet). P10-C1 lands before B's fixture exists, so its own case is the same change on `social_triggers/good/` (which gains a locked container holding a notes item with an `id`, clean as written); P10-C2a adds this B mutation to `validator-social-deduction.test.mjs` |
| DL21 | ⚠️ Cell layout gives guilt away: in some slot, every guilty suspect has more cells than every innocent (or fewer). "Guilty" is read from `solution`; the rule is skipped when `solution` names no guilty suspect or no innocent | "every guilty suspect has more 'carry' cells than every innocent; the board shows it before any clue" | its own small fixture `social_deduction/layout/`: B's data with the `device` slot made `oneOrMore` and Okoro given a second device cell (a third `personal_device` copy, count 3), so the only guilty suspect has more device cells than every innocent (co-fires: none) |
| DL22 | **Error** when a conclusion aim's `concludeRequires.tasksCompleted` (or an `unlockCondition` that needs the task completed) names the `solvedTask`, or `concludeRequires.globals` (or such an `unlockCondition`) names a global set **only** in outcome-conditional lists (`onRightGuilty`, `onWrongGuilty`, `onMissedGuilty`, `onRightClear`, `escalation`, per-suspect lists, `onBackfire`): a lost case skips the solved task (a skipped task never satisfies `tasksCompleted`, `def skip_task!`) and never sets those globals, so `concludeMission()` is refused on every attempt and a lost mission can never reach its credits, against §13.1 Q4. Also an **error** when the conclusion screen is the success screen (or no credits entry keys on the ending global) and the gate names a global that `onClose` sets only indirectly, through anything other than one of its own `set_global` actions (a trigger on an `emit_event` or on a global `onClose` sets): the runtime runs only `onClose`'s gate-named `set_global`s before the conclusion aim's tasks (§5.5 step 3), and a success-screen ending never asks the server again ("aim 'b_conclusion' waits on 'b_filed', which onClose sets only after the conclusion call; a success-screen ending never asks the server again"). Also an **error** when the conclusion screen is the success screen and a global the gate names is also the global a credits music entry keys on: the two endings would race, and the credits' `concludeMission()` would start while Finish still holds movement ("gate global 'x' also rolls the credits: pick one ending"). ⚠️ when it names an `onClose` task or a global an `onClose` `set_global` sets: allowed (under a success-screen ending Finish sets those globals and syncs immediately before the conclusion aim's tasks, after every other task has been called, so an `onClose` task in another aim is already saved; under a credits ending they are set in step 4, which Finish reaches because a credits ending has no step-3 gate check and the credits' `concludeMission()` syncs before its `/conclude`, `music/scenario-music-events.js:190-201`; either way every task runs before the ending global, §5.5), but check the order by hand; under a credits ending the indirect case is this ⚠️ too, since the credits call the server again | "aim 'b_conclusion' waits on solved task 'b_case_solved', which a lost case skips: the mission could never conclude" / "⚠️ aim 'b_conclusion' waits on 'b_case_closed', which the case completes at Finish" | error: add `concludeRequires: { "tasksCompleted": ["b_case_solved"] }` to B's conclusion aim; error (indirect): B's `onClose` gains `{ "type": "emit_event", "event_name": "b_filed_evt" }`, a trigger on `b_filed_evt` sets `b_filed` (declared false), and the conclusion aim gains `concludeRequires: { "globals": ["b_filed"] }`; warning: the `tasksCompleted` form with `b_case_closed` (no co-fires in any of the three) |
| DL23 | ⚠️ A profile's words do not name its clues: its `text` (and, with `parts`, the joined `parts.items`) does not contain, case-insensitively and whitespace-normalised, the `label` or the `clause` of each clue its rule names (a clue the board shows under a label the player never read in the profile) | "⚠️ profile 'courier' text does not name clue 'archive_pass' ('In the Archive')" | give B's `personal_device` clue the label "unregistered phone" (co-fires: none) |
| DL26 | ⚠️ (`triggers.rb`, any scenario, stage M2): an object that is not `locked: true` (DL25 covers those) whose `triggerOnInteract` holds `grant_fact` or `grant_facts` and that has `contents`, a `minigameData` block or `takeable: true`: `triggerOnInteract` runs and returns before the container opens, the scene launches or the item is picked up (`systems/interactions.js`), so the player gets the clue and never sees the evidence | "triggerOnInteract on '<id>' grants '<f>' and returns before its contents, minigame or pickup: grant from a trigger on the scene's event" | B's device list terminal `b_device_list` gains `triggerOnInteract: [{ "type": "grant_fact", "fact": "b_okoro_device" }]` (co-fires: DL18's ⚠️ for a grant not listed in `routes`, marked "(may)"). P10-C1 lands before B's fixture exists, so its own cases are on `social_triggers/good/` (which gains a `forensic_data_platform` object and a takeable notes item, both clean as written; the bad cases give each a `grant_fact` on `triggerOnInteract`); P10-C2a adds this B mutation to `validator-social-deduction.test.mjs` |
| DL27 | Error (stage M2): in a scenario with `social.deduction`, a `command_board` object's `commandBoard.timeline[].condition` or `.watch`, or a `statusRows[].states[].condition`, names a `deduction_outcome_<s>` or `deduction_decidable_<s>` global: a case display shows held facts and public globals, never the grade or the nudge (§7.11). Each condition's globals are read with the same per-term regex as DL16 | "command board '<id>' reads 'deduction_outcome_ded_b_okoro': a case display must not show the grade" | B gains a plain `command_board` object `b_shift_log` in `b_office` whose one `timeline` entry has `condition: "globalVars.deduction_outcome_ded_b_okoro === 'right_guilty'"` (co-fires: none) |
| DL28 | ⚠️ (stage M2): a cell whose every authored route is a `trigger` on `fingerprint_identified:<owner>` or `fingerprint_collected:<owner>` (the implicit favour route does not count, since a favour may need the very fact, as A's does): a lost lift ends that surface and nothing grants the clue (§7.7, §7.11) | "fact '<f>' comes only from dusting: add a fallback route that a lost lift (identified: false) opens, or a second surface" | B gains a plain object `b_mug` in `b_server` with `hasFingerprint: true`, `fingerprintOwner: "ded_b_haddad"` and a trigger `t_b_mug` on `fingerprint_identified:ded_b_haddad` (`where: { objectId: "b_mug" }`, `place` "the mug in the server room") granting `b_haddad_device`, which leaves `t_b_device_list`'s `facts` and whose `routes` become `[ { "via": "trigger", "id": "t_b_mug" } ]` (co-fires: none) |
| DL29 | Error (stage M2): a verdict armed by the nudge: a trigger whose actions (or a `confirm_action.onConfirm` among them) hold a `verdict` and whose `on` or `condition` names a `deduction_decidable_<s>` global; or an object whose `authVar` (top level or in `minigameData`) is a `deduction_decidable_<s>` global. The device would act on the evaluator's answer, and with `nudge: false` it never arms (§7.11) | "trigger 't_b_auto' runs a verdict on 'deduction_decidable_ded_b_okoro': arm a verdict from a call or an earned global, never the nudge" / "object '<id>' arms on 'deduction_decidable_<s>'" | B gains `t_b_auto` on `global_variable_changed:deduction_decidable_ded_b_okoro` with `{ "type": "verdict", "kind": "report", "suspect": "ded_b_okoro" }` (co-fires: DL12, a `verdict` action under `when: "final"`) |
| DL30 | Error (§4.10, answer key): a fact with a `deduction` field (a cell) is named by any item's `revealsFacts`, any `flagRewards` `grant_fact`, or any feed post's `fact`. The server withholds such a fact from the bootstrap until the player earns it (`withhold_unearned_facts!`, `withhold_feed_facts!`), so the client's cell table would lack it and the evaluator would count too few hidden cells and could call a guilty suspect clear. Grade nothing in the server; grant the cell in the browser | "fact '<f>' is a board cell but item '<i>' lists it in revealsFacts: the server withholds it until earned, so the board loses the cell; grant it from a trigger on item_picked_up or a #grant_fact" / "… but flagRewards '<flag>' grants it" / "… but feed post '<p>' awards it" | B's notes item `b_hr_summary` gains `revealsFacts: ["b_okoro_grievance"]` with the fact's routes otherwise unchanged (co-fires: none) |

Tests: `test/js/validator-social-deduction.test.mjs` (every DL except DL16 and DL19; DL25 and DL26 only as
the B mutations above, added by P10-C2a) and
`test/js/validator-social-triggers.test.mjs` (DL16, DL25 and DL26 on `social_triggers/good/`, plus the exit status on a
triggers-only scenario: exit 1 with and without `--strict-social` on a `TRIGGERS` error, exit 0 when clean,
and a `Result: <n> errors` line, run through the CLI with `--no-graph --skip-ink` on a temp copy). The corpus
run compares the exit code and the `Result:` line for every scenario, not only those with `social`.
Each starts with the clean fixture passing with no issue of any kind (the one rule of "Fixtures and
tests" above).

