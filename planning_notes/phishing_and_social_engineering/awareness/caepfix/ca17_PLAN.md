# ca17 Acceptable use: episode plan (R1)

Scope: `scenarios/ca17_acceptable_use_defend/`, the episode's only shell. Plan only; nothing is built.

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `SD` = `public/break_escape/js/minigames/sort-drill/sort-drill-model.js`; `AW` = `planning_notes/phishing_and_social_engineering/awareness`.

## 0. Owner question first

ca17 is recorded as a single defend-only shell by the owner's decision (`AW/e17/defend.json:2`), used in both seeded courses. Giving it an attacker moment can be done two ways:

- **A (this plan's default): keep one shell.** The attacker moment runs inside the existing shell as its first step. No new folder, mission row, check form or course listing.
- **B: add a full shell `ca17_acceptable_use`.** Costs a mission row, course listing, check-form wiring, title art, kit ledger entry and a second voicing pass.

The rest of this plan describes A. B changes section 6 only.

## 1. The lesson

What the player should be able to say afterwards: "Each rule is a layer. Getting in takes several of them missing at once on the same machine. I can decide most things from the one-page rules; for the rest I ask before I do it, and the answer is often yes."

## 2. Why the present episode needs a new shape

The sort drill's intro lists the five rules (`scenario.json.erb:475`) and the cards restate them (`:485-644`), so nobody gets one wrong. There is no attacker side.

## 3. The attacker moment: "One PC, three gaps"

Framing on screen: "Someone outside wants Tarrowby's customer file. See how an ordinary week on one shared PC gets them there." Never a test or audit; the brief's "authorised exercise" wording goes.

Mechanic: **chain builder** (new, section 6). Everything happens on the dispatch-desk PC that the whole shift shares. The player sees eight unnamed cards, each something that happened on that PC this week, with the ordinary reason:

- A supplier's free USB stick was plugged in to copy a price list.
- A free PDF converter from a search result was installed.
- The antivirus was switched off because it slowed the route planner.
- The PC runs under an admin sign-in so installs never ask.
- It stays signed in all day as the accounts supervisor, whose password the shift shares.
- The customer file was saved to the desktop to save time.
- Someone watched the match at lunch on the broadcaster's own site.
- Someone checked their bank at lunch.

Three slots: **Something gets onto the PC**, **Nothing checks it**, **It can open the customer file**. The player drags a card to each and presses Run; the run plays a line per link. Several answers work, and two cards fit more than one slot (the admin sign-in is both "nothing checks it" and a way to the file), so the labels do not solve it. The lunch cards give: "Nothing for you here. A known site in a browser, nothing installed."

Then the turn, in the same scene: "Same week. You work this desk. Take one card back." The run replays and stops at that link. "That run stopped here." If the week still holds another route (two ways on, say), the screen shows it and lets the player take a second card back. The honest point: one layer stops one run, and the more that hold, the fewer runs there are.

Why it is fun. A small break-in made of office life, with more than one answer and a second half where the player closes it. About three minutes.

Why a new minigame. The sort drill puts cards in bins with one right answer each. This needs slots that depend on each other, a run, and an undo. The choice-and-montage stage cannot play a multi-link run either.

## 4. The prevention moment

1. **Take a card back** (above). The player's own move, with the result shown.
2. **Close calls** (sort drill, existing engine, eight new cards, scored). Four pairs, each the same act with one detail changed: a PDF converter from the company store / from a search result; your phone on guest Wi-Fi / on staff Wi-Fi; a colleague's inbox by delegated access / with their password; a public report in the company assistant / a customer complaint in a free chatbot. Cards are authored in interleaved order and all eight are drawn (`SD:216`; `drawRules` has no pair rule, `SD:152`). The launch panel carries Tarrowby's one-page rules, which the player can reopen, so nothing is scored that was not shown. "Ask first" always scores (`alwaysScoresBin`); disputed cards list a second acceptable bin (`SD:111-116`).
3. **Inbox** (existing six items, scored). Unchanged.
4. **One question for Nilesh** (in the room, after the kiosk, optional). Nilesh is leaving for the yard and has time for one question. The player picks one of three: whether lunch-time football is all right, whether a password can be shared for cover, whether the free converter is fine for public leaflets. The first two are on the one-page rules; the third is the grey one worth his minute. He answers whichever is asked, and for the first two adds where it was written. For the converter: "We already have one. It's on the store page."

## 5. Cast and rooms reused

- Room `training_room`, type `room_aw_tarrowby`.
- Nilesh Solanki (host), Fatima Begum and Chidi Okeke (ambient). No staff are named on cards.
- No new art, no new NPC.

## 6. Changes, with file pointers

Source of truth. The shell is generated: `AW/gen_e8_e17_shells.py:596-599, 987` builds it from `AW/e17/defend.json` and `AW/e17/full_only.json` (which holds the drill). Every scenario change below goes into those fragments and the generator, then the shell is regenerated. Editing the `.erb` alone would be undone.

Engine:

1. **Practice step in defend.** A generic scene that runs before the drill and triage, in the slot the sort drill and concern form use (`EM:279-311`, `EM:412-446`). It is not an attack stage, so a defend-only shell runs it (`EM:234`).
2. **Chain builder minigame.** New directory `public/break_escape/js/minigames/chain-builder/`, model and view. Config: `cards[{id,label,fits[],lines{}}]`, `slots[]`, `routes[]`, `strings`. One scene runs build, then undo. It writes one bounded scalar (the card taken back). Register in `minigames/index.js:198-283`; add to the JS test harness copy lists.

Both ship with unit tests, a focused test scenario and a live browser proof.

Scenario (via the fragments):

- Add the practice block; replace the drill cards and intro; `drawCount` 8.
- Brief and scope note (`scenario.json.erb:5`, `:402`): reword "authorised exercise".
- `mission.json`: duration 12 becomes 15.
- Nilesh's event mapping for the one-question hub, appended last, opened on `kit_defend_done`.

Ink:

- `scenarios/ca17_acceptable_use_defend/ink/nilesh_solanki.ink`: welcome, the one-question hub, sign-off.
- `scenarios/_office_kit/ink/fatima_begum_ambient.ink:101-107` (`ca17_react`): two variants that name the layer, not a person. This is a hand edit, a recompile and an update to the kit tests (`test/js/social-awareness-office-kit.test.mjs`) and `AW/office_kits/tarrowby_logistics.json`.

Option B adds: the `play` attack stage in `EM:36-37`, a new shell path in the generator, and the listing work in section 0.

## 7. New spoken lines (estimate 14)

- Nilesh, 10: welcome (2), hand-over (1), three answers of two lines (6), sign-off (1).
- Fatima, 4: two variants of two lines.

Sample: Nilesh, "Football's on the sheet, second line. Ask me the one that isn't."

On-screen text to write: 8 cards, about 14 run and stop lines, 8 drill cards with reasons, the one-page rules.

## 8. Risks

- The chain must read as plausible and stay a pattern: "a stick that runs something", no tools or steps. A security practitioner should read the eight cards and every run line before build.
- "Antivirus off" is a missing check, not invisibility. The slot label says so.
- Three card-shaped tasks sit in one episode (chain, drill, inbox). The chain has a different verb and the drill is cut to eight; if it still drags, the drill goes.
- The one-question hub is optional and after the score, so it cannot gate completion or change the debrief.
- Paired cards can be argued. The one-page rules and second acceptable bins are the guard.
- Fourteen lines to voice; Fatima's present reaction lines are replaced.

## 9. Rubric scores (projected, out of 3)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | A goal and eight cards in the first minute |
| F2 challenge | 2 | The chain and pairs need reading |
| F3 agency | 2 | Several chains, any card back, one question of three |
| F4 characters | 1 | Staff are off the cards; Nilesh gets one exchange |
| F5 pace | 2 | About 15 minutes |
| F6 replay | 2 | Other chains |
| O1 goal and method | 3 | |
| O2 reasoning | 3 | Each link names the missing layer |
| O3 transfer | 2 | Concrete, but the cue is "check the sheet, else ask" |
| O4 tone | 3 | No one named or blamed |
| A1 accuracy | 2 | Pending a practitioner read |
| A2 safe takeaway | 3 | |
| P1 practice | 2 | Takes a card back and sees the run stop |
| Total | 30 / 39 | |
