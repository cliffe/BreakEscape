# ca16 Insider risk: episode plan

Scope: `scenarios/ca16_insider_risk/` (full) and `scenarios/ca16_insider_risk_defend/` (twin). Plan only; nothing is built.

Constraint: a trailer for this episode is approved and in production from the present content (`docs/video/scripts/ca16_trailer_script_r2.md`). Section 7 lists every beat it shows and what this plan does to each.

## 1. The lesson

One sentence the player should be able to say afterwards: "My login is my name on the record. I keep it to myself, I report an offer without replying, and I pass on what I saw, not who I think did it."

The episode has one object at its centre, the Quayholt client list, and one question: how could it leave the building?

- Borrowed: a colleague uses your login.
- Carried: a leaver asks you to email it home.
- Bought: someone outside offers money for access.

Then two responses to the same week: the office's (a rumour about the wrong person) and the fair one (facts to the right person).

## 2. Why the present episode needs a new shape

It runs five unrelated beats (`scenario.json.erb:453-542`), names two different people borrowing a login (Reuben at `:458`, Niamh in the room), and discusses three colleagues the player never meets. Nothing tells the player these belong to one story. The brief promises "a couple of calls" and "sign-in prompts" (`:146`) that the inbox does not contain. There is no attacker to play.

The fix is a spine, not new content: the client list, three ways out, two responses.

## 3. The attacker moment: "Whose name goes on it?"

Framing shown to the player: "Someone outside wants the client list. See why they want your login and not their own way in." No audit or test wording; the present `scopeNote` (`:444`) opens "Authorised exercise" and should be reworded for this stage.

Mechanic: **access log** (the existing `log-filter` minigame, which no Cyber Aware episode uses). The player is the outside contact who sends the offers. They hold three Quayholt logins, each got a different way (one borrowed for an afternoon, one from a reply to the offer, one from a note left on a desk). The screen shows last week's client-system log: eight rows of who opened and exported what.

The player picks the login to use for the export by reading the log:

- The account manager who exports the client list every Friday. An export under that name looks like any other week. This is the one that works.
- The claims handler who opens single records and has never exported. It works, and it stands out in the log at once.
- The facilities login with no client access. Nothing to take.

Then the log redraws with the new row in it, under that person's name. Closing line: "The record says they did it. You were never there."

Why it is fun. It is a short read-the-pattern puzzle with a twist ending: the player does the theft and watches someone else get the blame. One screen, one decision, about 90 seconds. The right pick is not the obvious one; most people reach for the login with the most access, not the one whose normal week hides them.

What it teaches. A login is a name as well as a key. It also sets up why a rumour is dangerous: the record and the gossip can both point at the wrong person.

## 4. The player's week, then the prevention moment

After the attacker moment the same three ways out come to the player as a member of staff (existing `mistake` stage, cut from five beats to four):

- `shared_login` (Reuben), `leaver_favour` (Ross), `outside_offer`: kept word for word.
- `rumour` (Craig's theory about Samira): kept, because the concern form's opening text depends on it.
- `samira` (confront or be kind): removed as a beat. Its content stays in the debrief card "Seen, said, true".

Each kept beat gets one heading line that ties it to the spine ("Borrowed", "Carried", "Bought", "What the office said"). The flip montage is unchanged.

Prevention is two actions:

1. **Raise a concern** (existing concern form, unchanged config). The form already makes the player separate what they saw from a verdict.
2. **Keep your login** (in the room, existing beat). Niamh's screen locks and she asks to borrow the player's login. It is the same request as Reuben's card, now from someone standing in front of you, and nothing prompts the answer. It stays after the kiosk. The debrief cards (`:656-664`) gain one sentence each that says so: "Reuben on Monday was a card. Niamh just now was real."

The scored inbox stays as six rows in the present order.

Tidy-ups that remove the muddle without touching a trailer beat:

- Brief (`:146` and the twin's `:86`): "a couple of calls" and "some sign-in prompts" become "one call and one sign-in prompt", which is what the set holds.
- Full brief `:6` "Play out the week" becomes a line that names the client list and the three ways out.
- Debrief: a new first card, "Three ways out, one record", replaces nothing and is placed before "What insider risk means".

## 5. Cast and rooms reused

- Room: `training_room`, type `room_aw_quayholt`. Niamh's PC, the cooler and the binders stay.
- Anjali Rao (host), Niamh Doherty and Darren Price (kit ambient). Existing sprites and voices.
- Text-only names: Reuben, Ross, Samira, Craig, Hana, "Opportunities". No change.

## 6. Changes, with file pointers

Engine:

- **Generic scene stage.** `public/break_escape/js/minigames/episode-runner/episode-model.js:36` fixes the stage list. Add a stage id `scene` whose block names a registered scene and params; `childLaunch` (`:692-721`) returns it; done on the scene's complete event.
- **Log filter, pick mode.** `public/break_escape/js/minigames/log-filter/log-filter-minigame.js` flags one anomaly row today. Add a mode in which the player picks one of several marked logins, sees an authored outcome per pick, and the table redraws with an appended row. Config additions: `mode: "pick"`, `picks[{id,label,rows[],outcome,appendRow}]`, `strings`. A new `logType` skin for a plain office system (present types are `vpn` and `ics_rdp`). Unit tests, a test scenario and a live proof are part of the build.

Scenario:

- `scenarios/ca16_insider_risk/scenario.json.erb:445-451`: stages `brief, scene, mistake, flip, defend, debrief`.
- `:453-542`: delete the `samira` beat (`:525-538`); add heading strings to the four kept beats. `flipBeat` stays `outside_offer`.
- `:666-687`: delete the `samira` montage entry only.
- `:146`, `:6`, `:444`, `:638-665`: the text changes in section 4.
- `scenarios/ca16_insider_risk_defend/scenario.json.erb:86`: the brief fix. The twin gets no attacker scene.
- No change to the concern form (`:552-616`), the inbox (`:141-430`), Niamh's mappings (`:831-838`, `:967-1030`) or the timers.

Ink:

- `scenarios/ca16_insider_risk/ink/anjali_rao.ink:33-68`: the welcome names the client list and the three ways out; one new line after the attacker scene.
- `scenarios/_office_kit/ink/darren_price_ambient`: one new `ca16` variant about the Friday export, through the kit generator.
- Niamh's ink: no change.

## 7. Trailer-visible beats

| Trailer shot | Source | This plan |
|---|---|---|
| Niamh: "Hang on, my screen's thrown me out." | `erb:971` | Unchanged |
| Define card text | `erb:5`, `:629`, `:641`, ink `:58` | Unchanged; the welcome rewrite must leave ink line 58's sentence as it is |
| Reuben card and "Let him use your login while you sit beside him" | `erb:458`, `:463-465` | Unchanged |
| "Reuben clicked the wrong shortcut..." | `erb:672` | Unchanged |
| Ross card and "Export the accounts to his personal email as asked" | `erb:509`, `:519` | Unchanged |
| "The client list sat in a personal inbox outside the firm." | `erb:680` | Unchanged |
| Offer card and "Reply to find out who's really behind it" | `erb:492`, `:496` | Unchanged |
| "A reply drew more pressure..." | `erb:668` | Unchanged |
| Raise a concern launch panel | `erb:604-606` | Unchanged, including the sentence naming Samira and Craig |
| "Facts, not a verdict" card | `erb:649` | Unchanged |
| Concern form, What and Where groups | `erb:559`, `:569` | Unchanged |
| Inbox list, six rows in order | `erb:233-402` | Unchanged |
| Niamh asks to borrow the login | ink `:67`, `erb:1014` | Unchanged |

**One thing the trailer may show does change.** If the choice cards display a position counter, it will read "of 4" where a take recorded today reads "of 5". The card takes are not yet recorded; record them after this change, or keep five beats and accept the extra one. The new heading line on each card ("Borrowed", "Carried", "Bought") also changes how those cards look in a take. If the takes must match the present cards exactly, drop the headings and carry the spine in Anjali's welcome only.

## 8. New spoken lines (estimate 9)

- Anjali, 6: rewritten welcome (3, one of them the kept definition sentence), after the attacker scene (1), sign-off (2).
- Darren, 2: one new variant.
- Niamh, 1: optional closing line after the debrief.

Sample: Anjali, "One client list. Three ways it nearly left this week. Start with the person who wanted it."

## 9. Risks

- "Three logins held by an outsider" could read as colleagues selling access. The text gives each a blameless origin and names no one.
- `log-filter` is styled for technical missions. It needs a plain skin or it will look like a different game.
- The attacker scene sits before the player's week, so first-time players meet the log before they know anyone. Anjali's line has to carry the set-up in one sentence.
- Rewording the welcome risks touching the definition sentence the trailer quotes.
- Nine lines to voice; Anjali's cached welcome changes.

## 10. Rubric scores (projected, out of 3)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | A theft to plan in the first two minutes |
| F2 challenge | 2 | The log is a real read; the four beats are still easy |
| F3 agency | 2 | Beats feed the flip; Niamh's answer changes the debrief |
| F4 characters | 2 | Niamh asks in person; others stay text |
| F5 pace | 3 | One beat shorter, one scene longer: about 15 minutes |
| F6 replay | 2 | |
| O1 goal and method | 3 | |
| O2 reasoning | 3 | Why a login, why that login |
| O3 transfer | 3 | Refuse the login, screenshot the offer, facts in the form |
| O4 tone | 3 | |
| A1 accuracy | 2 | Needs a practitioner read of the log scene |
| A2 safe takeaway | 3 | |
| P1 practice | 3 | Niamh's ask is unprompted and both outcomes are shown |
| Total | 34 / 39 | |
