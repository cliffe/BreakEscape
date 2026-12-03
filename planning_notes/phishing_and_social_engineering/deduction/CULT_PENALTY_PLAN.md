# Cult penalty plan (owner answer sc3_favour_pull, 3 Dec 2026)

**Plan only.** Owner (`OWNER_ANSWERS_2026-12-03b.md`): "Rather than a cost of innocent favours, a more punishing penalty
for helping cultists. If they just guess incorrectly for every NPC, it should be practically impossible to win ... while an
action oriented player is free to skip some of this by guessing." And the tide note: "Getting calls wrong and seeing the
doom/tide progress should provide useful feedback." Read at `c2f87a630`. `erb` = `scenarios/eh_lodge/scenario.json.erb`,
`sc3` = `scenarios/showcase_deduction_favours/scenario.json.erb`. Packets re-read every cited line before editing.

**Story wording:** this plan's new lodge strings (the fed stage's name, the brief and `briefText` sentence, `doom.description`, the mark labels, the way-out prompt, the cause lines, the LOST and tide-band credits, the suspects' mark beats, the rite confirm) take their final wording from `missions/DAGON_STORY_PLAN.md` §2.9 (Dagon, not the Dreamer).

## 1. Why the worst case is winnable today

- Lodge: 2 cultists (Quayle, Oduya), 3 innocents (Menon, Wrona, Hargreaves). All-wrong (both vouched, three named) hits
  the cap at the third mistake and meets the **stands** tier: 2 doormen, 2 figures, 2 backfire figures if favoured, and a
  160 HP Dreamer. The sim's own ceiling (`lodge-tide-sim.test.mjs:1032`) is "at most one KO" (126.5 HP all-hit).
- KO'd foes stay down after a Respawn (vestry, full HP). Only the Dreamer resets, and only on a KO. RECKLESS_1 won the
  worst case on the third go; HASTY_2 won by hit-and-run, because the Dreamer does not heal while you rest in the vestry
  (regen to 80 %, `fb_regen`), and it chases at 110 while the player walks at 150, so it can be kited in its room.
- So no HP number alone makes it hard: any fight is winnable by retrying. The penalty must close the **retry loops**
  (vestry rest, kiting) for the worst tier only, then size that tier so that one life cannot beat it.
- SC3 (FP-3, `7a17f4b34`) charges **every** favour the day pass. The owner reverses that: innocent favours cost nothing.

## 2. The design: what costs what

A **mistake** is a wrong name on an innocent (`deduction_wrong_calls`), a cultist not named (`deduction_missed`: vouched
or left unnamed at the close), or a favour done for a cultist (`eh_end_a`, `eh_end_b`). Let M be their total (0 to 7).

| Act | Upstairs (felt at once) | Below (the finale) |
|---|---|---|
| Favour for an innocent | **nothing** (reward only; lodge unchanged, SC3 loses the FP-3 price) | nothing |
| Wrong name on an innocent | tide +27 (1.35 ft), ally lost (their favour and tip gone) | counts 1 toward M |
| Vouch for a cultist | tide **+30** (was 27; 1.5 ft) | a named robed figure, counts 1 |
| Cultist left unnamed at the close | none | a robed figure, counts 1 |
| Favour for a cultist | **no tide** (a rise would show guilt at the hand-over) | a backfire figure, **now 50 HP / 4** (was 40 / 3), counts 1: a favour weighs as much as a wrong name |
| M >= 5 | the rite confirm warns (section 5) | the **fed Dreamer** replaces the stands tier |

The vouch rises 3 more than a wrong name, because "vouch" is the direct help the owner names, and a favour weighs a whole
mistake below. Every wrong guess on every NPC is M = 5 whatever else is done, so the all-wrong guesser always meets the
fed tier. A random guesser averages 2.5 verdict mistakes: risen or stands, fought and won.

**The fed Dreamer** (`ded_l_manifest_fed`, a fifth pre-placed variant, same post and wake as the others): maxHP **400**,
attackDamage **8**, chaseSpeed **190** (faster than the player, so it cannot be kited into a 5 s regen gap), the ring at
radius 2, wind-up 2000, damage 15, **2 rings**, cooldown 7000, `blockedBy: lodge_ward_up`, and the new opt-in
`recoverOnLeash: true` (E-CP1): when the player leaves the undercroft it walks back to its post at full health. Every
ring stays dodgeable: the cost is the race, never unavoidable damage. Lower tiers keep today's numbers and today's vestry
rest, so a guesser with up to 4 mistakes keeps every way to win.

## 3. Worst-case maths (the sim's model)

Model (`lodge-tide-sim.test.mjs:1015-1030`): player 100 HP; a press throws jab 10, jab 10, cross 25; one press a second,
70 % landing; every foe swings once per 2 s; a wave per (cooldown + wind-up); foes down stay down; a KO resets the
Dreamer, so **the Dreamer must be beaten in one life of 100 HP**. "Perfect" = 100 % landing.

**Tide** (start 23, drift's own rise at most 12, `word_out` 3; rises first): one mistake at most 23 + 30 + 1 + 12 + 3 =
**69**, still under the robes (70); two mistakes **77 to 98**, never the rite; three verdict mistakes **always** reach the
rite (2 vouched + 1 wrong, falls first, is 23 - 6 + 87 = 104; the old 98 "rite never offered" row goes).

| M | Typical run | Tide marks | Below | Dreamer, one life: dodged / all hit | Verdict |
|---|---|---|---|---|---|
| 0 | careful, solved | none | dim, 30 HP | 10.7 / 20.7 | a short show fight |
| 1 | one wrong name, or one favour to the circle | stirs (or none) | waking 80 HP, 0 or 1 figure | 25.7 / 37.7 | comfortable |
| 2 | wrong + vouch (HASTY_2) | stirs, robes | risen 140 HP, doormen, figures | 42.9 / 66.9 | fair, no KO if dodging |
| 3 | three verdicts wrong | all three | stands 160 HP + crowd | 51.4 / 81.4 | hard, about one KO |
| 4 | four wrong, or three + a favour | all three | stands + crowd + 1 or 2 backfire (34.3 a pair) | 51.4 / 81.4 | hard, winnable with retries and rests |
| **5+** | **every NPC wrong**, or 4 + a cultist favour, or 3 + both | all three | **fed, 400 HP** + everything | **154.3 / 304.3** (27 presses, 38.6 s, 5 waves x 2 rings) | **practically impossible** |

"Practically impossible" means: even a perfect presser who dodges every ring takes 27 s x 4 HP/s = **108 HP** in one life,
over the bar; a realistic player takes 154 (1.5 bars); every retry starts the Dreamer at 400 again (KO or step out), and
it cannot be out-walked. The only margin is knockback interrupting its swings, which is why it is "practically", not
"never". The crowd before it (doormen 12.9, figures 12.9, backfires 34.3) stays beatable and stays down.

## 4. Data changes

**Lodge (`erb`).**
- New ERB switches beside `fb_*` (`:43-57`): `cp_fed_at = 5`, `cp_fed = { hp: 400, damage: 8, speed: 190, rings: 2 }`
  (`nil` drops the tier: today's behaviour), `cp_vouched = 30`, `cp_backfire_hp = 50`; `fb_backfire_damage` 3 -> **4**.
- `doom.sources.vouched.amount` (`:5048`) reads `cp_vouched`; `reason`: "You vouched for one of the circle".
- Backfire figures (`:3108`, `:3118`): `maxHP` `cp_backfire_hp`.
- `ded_l_manifest_fed` after `ded_l_manifest_stands` (`:3178-3195`), as section 2, `displayName` "The Dreamer, fed",
  `globalVarOnKO: lodge_dreamer_down`, hidden.
- `onClose` (`:4469`), before the Dreamer rows: ERB-generated `set_global lodge_fed true` rows, one per minimal way to
  M >= 5 (8 rows: w3 m2; w3 m1 + a or b; w2 m2 + a or b; w3 m0, w2 m1, w1 m2 + a and b), e.g. `globalVars.deduction_wrong_calls
  >= 2 && globalVars.deduction_missed >= 2 && globalVars.eh_end_a === true` (no parentheses; the server reads globals
  afresh per action). The stands row gains `&& globalVars.lodge_fed !== true`; a new row reveals `ded_l_manifest_fed` on
  `globalVars.lodge_fed === true` (M >= 5 implies the rite now). Declare `lodge_fed`, `lodge_fed_ko`, `lodge_lost`: false.
- Way out (no trap): trigger on `player_ko`, condition `lodge_fed === true && !lodge_dreamer_down`, sets `lodge_fed_ko`.
  Trigger on `room_entered:lodge_vestry`, condition `lodge_fed_ko && !lodge_ending && !lodge_lost` (not once-only):
  `confirm_action` "It has fed on every mistake tonight. It won't tire, and it won't let you rest. Go again, or pull out
  and let the sea take the lodge?" `confirmLabel` "Pull out" (sets `lodge_lost`), `cancelLabel` "Go again". A music
  event on `lodge_lost` rolls the credits with `statusText` "LOST" and a line "The rite was finished. The sea took the lodge
  and everything in it." (the existing per-member lines stay, so the cause is named).
- Finale cause lines (hints on reveal of the fed tier, from `onClose`, ERB rows per suspect in board order, shown only
  with `lodge_fed`): "It has fed on every mistake tonight:" then one line per mistake: "Tomasz Wrona, named for nothing."
  (`deduction_outcome_<s> === 'wrong_guilty'`), "Delphine Oduya, vouched for." (`missed_guilty` with a verdict), "Prof.
  Harriet Quayle, never named.", "Prof. Harriet Quayle's cane, fetched." (`eh_end_a`), "Delphine Oduya's umbrella, fetched."
  The stands, risen and waking hints are unchanged; the backfire hint (`:6635`) becomes "More robes step out of the dark.
  A favour you did tonight sent them, and each one weighs on the circle like a wrong name."
- Credits: the favour lines (`:3324-3325`) stay; add `lodge_fed` "It fed on every mistake." in the tide band.

**SC3 (`sc3`).** One guilty asker (Pike), one innocent (Wren). SC3 grades every name at one final call, so a guess-all-
wrong player has already lost; the change is the favour price only.
- Wren's `reward` (`:1566`): drop `set_global sc3_pass_off` and `revoke_card sc3_it_card`. Her `onBackfire` (never runs)
  gains `set_global sc3_pass_off` so both askers still name the same server globals (R4-m1 parity).
- Pike: the same two actions move from `reward` (`:1604`) to the **front of `onBackfire`**. His sting is now the pass
  (cupboard and admin console), two torn pages and the walk-out. The van timer is unchanged.
- HaX's three `sc3_pass_off` mappings (`:659-677`): one message, after the backfire only (the text owner: "Building IT
  have cancelled your day pass: you came in on Pike's say-so."). The door line (`:603`) loses "IT will cancel the pass".
- Inks (`sc3_manager.ink`, `sc3_developer.ink`): the price line in `ask_favour` and the confirm's price clause go; the
  confirm keeps "If <Name> is the Collector, this helps the drop." Wren's two debrief notes (`:1640-1651` area) drop the
  pass sentence; the closing line drops "and its price".

## 5. Player-facing: fair, foreshadowed, no guilt leaked

**Before the choice (same words for every member).** Briefing and `stakes.briefText`: add "Vouch for one of the circle,
or do one of them a favour, and they will be stronger below. Get every call wrong and you may not stop what rises."
Each favour ask (five inks, `:133`, every ask, not once): "Think before you fetch it. A favour for one of the circle
weighs below as much as a wrong name." The vouch confirm keeps "it's final" and adds "the tide comes in harder than for a
wrong name." The rite confirm, unjudged variant, adds "Every mistake tonight is down there with it."

**At each call (owner tide note).** The ink beat (`verdictBeat: "ink"`, `ded_l_<s>.ink:186-231`) gives one line naming the
person, the move and the mark, and the gauge's delta pill shows the amount at the same moment (quiet sources still emit
`doom_changed`, `doom-bar.js:264`):
- `right_clear`: "<Name> is not one of the circle. The water draws back a little." (-0.15 ft)
- `right_guilty`: "<Name> is one of the circle. One fewer voice at the rite." (+0.05 ft)
- `wrong_guilty`: "<Name> was never one of them. The circle has heard, and the tide jumps over a foot." (+1.35 ft)
- `missed_guilty`: "<Name> is one of the circle, and you've vouched her down to it. The tide jumps a foot and a half."
- then, on the first latch only: stirs "It's past the wave on the gauge: whatever waits below wakes stronger.";
  robes "Past the eye: there are robes on the stair below now."; rite "At the skull: the rite has begun."
  (each ink declares the three `doom_threshold_*` VARs and a `seen` VAR per mark).
- Favours move no tide (a rise would tell guilt at the hand-over); their cost is named at the finale and in the debrief.

**The gauge legend** (HASTY_2: ticks never explained). Data only: mark labels carry the consequence, which the card and
tooltip show (`doom-bar-ui.js:235, 266`): "Wave, 2.5 ft: the circle stirs (it wakes stronger)", "Eye, 3.5 ft: robes on the
stair", "Skull, 5.0 ft: the rite begins". `doom.description`: "Wrong names and vouching for the circle bring the tide in;
clearing an innocent draws it back. Each mark makes what waits below stronger. Click the gauge for the marks." The
handler's briefing gains one line naming the three glyphs, and the first rise's beat adds "Click the tide gauge to see
the marks." No engine change unless the live proof (L5) finds the delta pill hidden under the chat (then E-CP2 below).

**At the finale.** The fed tier's cause lines (section 4), the KO card "Knocked out by The Dreamer, fed", the way-out
prompt, and the debrief's existing per-member lines. Every extra enemy and every lost life has a stated cause.

## 6. Engine (opt-in only)

- **E-CP1** `behavior.hostile.recoverOnLeash: true`: when a leashed hostile gives up the chase because the player left
  its room (`npc-behavior.js:1210`, `npc-chase-leash.js`), its HP returns to `maxHP` and the health bar refreshes; the hp
  saved for reload (`npc-hostile.js:36`) follows. Copy the key in `parseConfig` (`:744-765`; it rebuilds `hostile` from a
  fixed list). Absent means today. Schema entry, README line, validator range check.
- **E-CP2** (only if L5 fails) `doom.deltaHold: "conversation"`: hold the delta pill until the chat closes, then show it
  for 4 s. Absent means today.

## 7. Tests, live proofs, packets

**Sim (`lodge-tide-sim.test.mjs`).** Vouched 30 in every row; the EH_LODGE_PLAN 10.1 table re-printed (the table test
reads it); one mistake <= 69 and never the robes; three verdict mistakes always reach the rite. New: (a) the `lodge_fed`
rows equal a brute force over all (w, m, a, b) with w + m + a + b >= 5, and no row fires at 4; (b) every all-wrong run
(each order, with 0, 1, 2 cultist favours) reveals exactly the fed Dreamer; (c) `dreamerCost(fed, dodge, land 1.0) > 100`
and `> 150` at 70 %; (d) M <= 4: the Dreamer one-life cost dodged < 100 and the worst stage under two bars (today's
ceiling kept); (e) fed chaseSpeed > the player's walk; `recoverOnLeash` only on the fed tier; (f) no favour `reward` in the
lodge or SC3 holds a cost (no `doom_add`, `revoke_card`, `sc3_pass_off`); (g) `cp_fed = nil` renders today's data.
**Engine:** E-CP1 JS test: recover on leaving the room, none without the key, none while the player stays in the room,
restored hp after reload. **Validator** 0 errors on both scenarios; ink compile, dialoguelint (counts equal across the
five suspects), inkcheck/loopcheck.

**Live (Haiku, one game at a time, the brief's port).** L1 all-wrong bot, perfect presses with step-in, three lives: fed
never below 25 % HP; the cause lines name all five; "Pull out" rolls the LOST credits. L2 vestry rest against the fed tier:
back at 400. L3 four mistakes (HASTY_2 plus Quayle's favour): won within two KOs. L4 careful run unchanged (dim). L5 each
call shows its beat line and the delta pill while the chat is open; the card shows the legend. L6 SC3 bridges:
`-checked` and `-late` (Wren: the pass still opens the cupboard), `-backfire` (Pike: pass dead, pages torn), `-declined`.

| Packet | Model | Owns | Depends |
|---|---|---|---|
| CP-T text | opus55 | `handovers/CP-T_lines.md` (every line above, both missions) | none |
| CP-E1 engine | Sonnet | `npc-behavior.js`, `npc-hostile.js`, schema, README block, tests | none |
| CP-D lodge data and inks | Sonnet | `erb`, the six lodge inks and `.json` | CP-T, CP-E1 |
| CP-S sim and plan table | Sonnet | `lodge-tide-sim.test.mjs`, EH_LODGE_PLAN 10.1/10.2 | CP-D |
| CP-3 SC3 | Sonnet | `sc3`, SC3 inks, SC3 bridges, case sheet §19 note | CP-T |
| CP-L live | Haiku | scratch logs | all |
| CP-R review | opus55 | `reviews/CULT_PENALTY_R1.md` | CP-L |

Afterwards, top up TTS for the new Narrator and handler lines (tts-audio skill).

## 8. Owner questions

1. **Where the fed tier starts.** (a) M >= 5: every-NPC-wrong always, four wrong only with a cultist favour. (b) M >= 4:
   harsher; a hasty player with four wrong names meets it too. **Recommend (a):** it matches "guess incorrectly for every
   NPC", and leaves the action player room to guess.
2. **The way out.** (a) After a KO by the fed Dreamer, the vestry offers "Pull out" to a LOST ending; "Go again" stays
   open. (b) No lost ending: retry forever. **Recommend (a):** a practically unwinnable fight with no exit is a trap, and
   the lost credits name every mistake, which is the lesson.
