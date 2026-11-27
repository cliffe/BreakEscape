# ca17 Acceptable use: episode plan

Scope: a new full variant `scenarios/ca17_acceptable_use/` and the existing twin `scenarios/ca17_acceptable_use_defend/`. Plan only; nothing is built.

## 1. The lesson

One sentence the player should be able to say afterwards: "The rules are layers. Somebody getting in needs several of them bent at once, so each one I keep is a door that stays shut, and when I'm not sure I ask before I do it."

Supporting points:

1. Most "not allowed" rules look fussy alone. Each one blocks a step somebody outside needs.
2. Nobody has to be perfect. One layer holding is enough to break the run.
3. "Ask first" is a real answer with a real person behind it, and the answer is often yes.

## 2. Why the present episode needs a new shape

It exists only as a defend twin. Its sort drill (`scenario.json.erb:448-644`) tells the player the five rules in the intro (`:475`) and then shows cards that restate them ("Tell a colleague your password to watch your inbox while you're off"). Nobody gets one wrong. There is no attacker side at all.

## 3. The attacker moment: "Three bends make a way in"

Framing shown to the player: "Someone outside wants Tarrowby's customer file. See how they use an ordinary week at the depot." No audit or test wording.

Mechanic: **chain builder** (new, section 6). The player sees seven cards, each a small thing a Tarrowby employee did this week, written without judgement:

- Chidi turned the antivirus off because it slowed the route planner.
- Fatima plugged in the USB stick a supplier gave her at the trade fair.
- Colin installed a free PDF converter he found online.
- Shauna gave Colin her password so he could watch her inbox on leave.
- Someone forwarded a client file to their home email to finish it.
- Chidi streamed the football at lunch.
- Fatima checked her bank on the work laptop.

Three empty slots sit above them: **Get in**, **Stay unnoticed**, **Reach the customer file**. The player drags one card to each slot and presses Run. The run plays link by link with one line each ("The stick runs. Nothing stops it, because the antivirus is off. Colin's laptop is signed in as Shauna, who can open the customer file.").

- Several combinations work (USB or PDF converter to get in; antivirus off to stay unnoticed; shared password or the home-email copy to reach the file).
- The football and the bank check fit nowhere. Dropping them in a slot gives "That gets you nothing. It's allowed for a reason."
- A broken link says which layer stopped it.

Why it is fun. It is a small lock-picking puzzle made of office life: more than one answer, immediate feedback, and the decoys are the two things people expect to be forbidden. Target length two minutes.

What it teaches. Why each rule exists, in the attacker's terms, and which "naughty" things are fine.

## 4. The flip and the prevention moment

Flip: "Same week. You work here. Take one card back." The built chain stays on screen; the player picks any one card to undo. The run replays and stops at that link, whichever they chose. A line lands the point: "Any one of them would have done."

Prevention then moves to things the player decides for themselves:

1. **Ask first, for real** (in the room, ink). The player walks to Nilesh Solanki with three live questions and chooses which to ask and in what order: "Can I put the route planner on my own tablet?", "Can I use the free converter if I only do public leaflets?", "Can I take the laptop to my sister's in Spain?". Nilesh's answers are not the ones the player expects: yes to one with a condition, "we already have one, here's where" to the second, "yes, tell me the dates" to the third. Asking costs thirty seconds each and the player sees that.
2. **Close calls** (sort drill, existing engine, new cards, scored). Twelve cards in six pairs. Each pair is the same act with one detail changed, so the answer turns on reading, not on knowing a rule: the converter from the company store / from a search result; the depot photo with the yard behind / with the whiteboard behind; guest Wi-Fi / staff Wi-Fi for a personal phone; out-of-office to colleagues / to everyone outside with dates; laptop on holiday in the UK / abroad; a colleague's inbox by delegated access / by their password. The intro no longer lists the rules. Draw eight of twelve, never both halves of a pair in a row.
3. **Inbox** (existing triage set, six items, scored). Unchanged apart from one line each where the item now refers back to a chain card.

Outcome shown: after the debrief Fatima's room reaction depends on which card the player took back in the flip.

## 5. Cast and rooms reused

- Room: `training_room`, type `room_aw_tarrowby`, with its existing chat background.
- Nilesh Solanki (host), Fatima Begum and Chidi Okeke (kit ambient), all with existing sprites and voices.
- Text-only names already in the inbox: Colin Mather, Shauna Lofthouse.
- No new art, no new NPC.

## 6. Changes, with file pointers

Engine:

- **Generic scene stage.** `public/break_escape/js/minigames/episode-runner/episode-model.js:36` fixes the stage list. Add a stage id `scene` whose block names a registered scene and params; `childLaunch` (`:692-721`) returns it; the stage is done on the scene's complete event.
- **Chain builder minigame.** New directory `public/break_escape/js/minigames/chain-builder/`, model and view, modelled on `sort-drill/sort-drill-model.js:139-227` (cards, bins, reasons). Config: `cards[{id,label,fits[],runLine,decoyLine}]`, `slots[{id,label}]`, `links[{from,to,line}]`, `mode: "build" | "undo"`, `strings`. It writes the chosen cards and the undone card to episode state as bounded scalars. Register in `minigames/index.js:198-283`; add to the JS test harness copy lists; unit tests, a test scenario and a live proof are part of the build.
- Fallback with no new minigame: `shredded-document` (`shredded-document-minigame.js:50-64`, `strips[]`) used as "the attacker's notes, out of order"; the player rebuilds the order of six steps. It loses the multiple answers and the undo.

Scenario:

- New folder `scenarios/ca17_acceptable_use/` copied from the twin, `variant: "full"`, stages `brief, scene (build), flip, scene (undo), defend, debrief`; new `mission.json`; a mission row and seed are needed and must be asked for.
- `scenarios/ca17_acceptable_use_defend/scenario.json.erb:404`: stages `brief, scene (undo, chain pre-built), defend, debrief`.
- Both: replace the sort-drill card list (`:485-644` in the twin) with the six pairs; rewrite the drill intro (`:475`); set `drawCount` 8 and a pair-spacing draw rule (`sort-drill-model.js` `drawRules`).
- Both: Nilesh's event mapping for the ask-first hub, appended last.

Ink:

- `scenarios/ca17_acceptable_use*/ink/nilesh_solanki.ink`: welcome, the three-question hub, sign-off.
- `scenarios/_office_kit/ink/fatima_begum_ambient.ink` `ca17_react`: three variants keyed on the undone card, through the kit generator.

## 7. New spoken lines (estimate 24)

- Nilesh, 15: welcome (2), flip hand-over (1), three answers of about three lines each (9), a line if the player asks none (1), sign-off (2).
- Fatima, 6: three reaction variants of two lines.
- Chidi, 3: one reaction, two chatter lines.

Sample: Nilesh, "Spain's fine. Tell me the dates and I'll set the laptop up for it." Fatima, "So it was my free stick that did it. It had the supplier's logo on and everything."

## 8. Risks

- A new scenario folder means a new mission row, check-form wiring and course listing. That is an owner decision.
- The chain must be believable without being a recipe. It stays at "a stick that runs something" and "a tool that asks for too much"; no tool names, no steps.
- Named colleagues on the cards could read as blame. Each card gives the ordinary reason they did it, and the run line blames the missing layer.
- The pair cards depend on Tarrowby's policy being stated somewhere the player can see. The "ask" bin stays always-acceptable (`alwaysScoresBin: ask`) so nobody fails for caution.
- Twenty-four lines to voice; the twin's cached lines for Nilesh change.

## 9. Rubric scores (projected, out of 3)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | A goal and seven cards in the first minute |
| F2 challenge | 3 | Chain, pairs and inbox each need thought |
| F3 agency | 3 | Several chains, any card undone, three questions in any order |
| F4 characters | 2 | Staff appear on the cards and react |
| F5 pace | 2 | About 16 minutes; the drill may drag |
| F6 replay | 2 | Other chains invite a second go |
| O1 goal and method | 3 | |
| O2 reasoning | 3 | Each link names the layer |
| O3 transfer | 2 | "Ask first" is concrete; the cue is weaker |
| O4 tone | 2 | Named staff on cards need care |
| A1 accuracy | 2 | Needs a practitioner read of the chain |
| A2 safe takeaway | 3 | |
| P1 practice | 2 | Asks in the room and sees answers; no bad path shown |
| Total | 32 / 39 | |
