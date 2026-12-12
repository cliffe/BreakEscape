# CPD_DELTA_R1: delta review of the cult penalty lodge packet (CP-D)

3 Dec 2026, `build/deduction`. Scope: 6e272f0ce (validator: `set_global` `syncSoon` in the action key table; DL14 lets `reveal_hostiles` show a hidden NPC with no hostile block), e7836132f (eh_lodge ERB and the seven inks), 05f9f7080 (lodge tests, EH_LODGE_PLAN 10.1/10.2). Read against CULT_PENALTY_PLAN final 24435d3fe and the timing correction (`lodge_fed_chat_open`, a 90 s backstop with `cancelOnGlobal: lodge_lost`).

## Verdicts

| Commit | Verdict |
|---|---|
| 6e272f0ce validator | PASS (one test gap, fixed in 3cc339f4a) |
| e7836132f ERB and inks | PASS, 4 informational notes (N-1 to N-4) |
| 05f9f7080 tests and plan tables | PASS |

No blocking finding. Validator on eh_lodge: 0 errors (78 warnings, none new). `tools/check_mapping_index_drift.rb`: 0 failures. All seven recompiled ink JSONs are byte-identical to a fresh `bin/inklecate` compile. dialoguelint on `ded_l_foes.ink`: no findings.

## Checks

1. **Eight onClose `lodge_fed` rows against M >= 5.** The ERB loop emits exactly the eight minimal rows (w3 m2; w3 m1 + a or b; w2 m2 + a or b; w3 m0, w2 m1, w1 m2 + a and b). Independent brute force (not the builder's): every verdict per member (trust, accuse, leave: 3^5 = 243) x favours a, b (4) x the four latch states ([], stirs, stirs+robes, stirs+robes+rite; a solved case never latches), run through the real `onClose` list and `evaluateActionCondition`, for `fb_doormen` 2 and 1: 7584 runs, 1384 fed. `lodge_fed` is set exactly when M >= 5 in every run; a fed run reveals nothing at Finish; an unfed run reveals exactly one Dagon tier. 0 mismatches. The rows read only the server-written counts and `eh_end_a/b`, and sit before the first tier row.
2. **Finale rows and triggers gated.** Every tier, "Below" hint, doorman, figure, backfire, stair, sea and ward row in `onClose`, and every `t_lodge_stair_wake`, `t_lodge_stage_*`, `t_lodge_sea_hint`, `t_lodge_go_down` ward/behind-the-circle row carries `lodge_fed !== true` (the `fedgate` lambda splits on `||` correctly, the grammar having no parentheses). `fb_doormen` 1 now writes a condition on `t_lodge_stage_door_1`. Listing every trigger that listens on the undercroft or sea steps shows only `t_lodge_by_sea` (sets `eh_by_sea`, harmless), `t_lodge_go_down` (gate tip still completes, as planned), `t_lodge_gate_found`, `t_lodge_dreamer_down` (needs a KO, unreachable fed) and the new fed pair beyond the gated ones. Undercroft NPCs: ten hidden hostiles, none revealable when fed, plus the non-hostile fed NPC. The gate stays NOT ARMED (`lodge_dreamer_down` is written only by the four tiers' `globalVarOnKO`).
3. **DL14 does not let a hostile through.** The new rule is `calm = room_npcs.key?(n) && !b.key?('hostile')`, accepted only with `initiallyHidden: true`. A `hostile` key of any shape (`{startHostile: false}`, `{maxHP: 40}`, `false`) still errors, as do a visible NPC and an unknown NPC. The merge had no test for the new allowance; added one (3cc339f4a, six cases, runs and passes). Runtime: `setNPCVisible` only flips `_startHostileOnReveal` when it was set, so a calm NPC stays calm; `npc_became_hostile` is emitted for it but has no listener beyond mappings (none here).
4. **Every path ends in `lodge_lost`.** Read against the real dispatcher: `lodge_fed_below` (syncSoon) starts all three timers. Chat never opens: 45 s timer (chat_open not true) sets LOST, backstop cancelled by the emitted `lodge_lost`. Normal: the knot's tags-only last step sets LOST; the 45 s timer sees `chat_open` and is consumed without effect; the backstop is cancelled. Slow (60 s): not cut at 45 s, LOST at the end, backstop cancelled. Stuck chat: 90 s backstop, once. Reload mid-chat (`chat_open` synced): `rise` already satisfied, 45 s consumed, backstop resumes from its saved run time, LOST 90 s after the descent; the onceOnly chat does not replay. Reload before chat opened: 45 s fallback. Reload before `lodge_fed_below` reached the server: the scene replays on the next descent. All are covered by `lodge-cult-penalty.test.mjs` on the real `ScenarioTimerDispatcher`. The timers have no `showCountdown`, so no HUD countdown appears.
5. **Win and LOST exclusive.** Win: `lodge_ending === true && lodge_lost !== true`. LOST: `lodge_lost === true && lodge_fed === true && lodge_ending !== true`. In either order of the two globals only the first event can pass its condition, so exactly one ending plays. The gate cannot be pressed honestly when fed (`authVar` stays unset; `lodge_close_gate` is `refuseWhenServerGlobal`); a forged `lodge_ending` while fed cannot beat a LOST that has already fired, and the reverse costs the forger only their own ending.
6. **Tide numbers.** Vouch +30 (repeat 2), wrong +27 (repeat 3), `right_clear` -3, `right_call` removed, start 23, drift at most +12, `word_out` +3. T=0: at most 38. T=1: at most 68 (23+30+12+3), under the robes at 70. T=2: 74 to 98 (74 = three innocents cleared first then two vouches, or 23-6+27+30 and 23-3+54), always robes, never the rite. T=3: 104 or more on the rises, so every order crosses 100 (a rise-first run clamps then falls to 94 with the rite latched). Matches the plan and the sim rows (38/68/98/74). The sim's `reach` stands worst case (doormen, both figures, one backfire; M = 4: 1 wrong, 2 cultists missed, one favour) is the correct maximum: the stands tier needs T=3, and M <= 4 with T=3 allows at most two missed cultists and one favour. Backfire stage 34.3 HP < 35, others < 30.
7. **Suspect-line parity.** The favour warning, the vouch confirm, the accuse confirm and the wrong/missed beats are word-for-word identical across the five inks (diffed, only the name and pronoun differ). The fed knot lists the same line shapes for all five, in board order, and tells wrong, vouched and unnamed apart by `deduction_outcome` and `deduction_verdict`, never by who the cultists are; a named cultist or cleared innocent produces no line. `lodge-cult-penalty.test.mjs` walks every combination.
8. **Guilt leak at every ask: fair.** The warning is the same sentence for all five, at every ask (the old first-ask-only form was weaker and easy to miss), and carries no information about the asker: it is true for any asker's favour and says nothing of which. It does make favours feel risky for all five, which costs the innocent favours' small rewards in practice. That is the owner's intent ("a more punishing penalty for helping cultists") and the cost falls on the greedy, not the careful. No change. Known and accepted gap: `eh_end_a/b` reach the client (devtools only).

## Builder's flagged deviations

- **Tiers at `tier_post`, fed NPC at `dagon_post`.** Accepted. The 10x10 centre is within the four tiers' wake of the font, hooks and gate, so moving them now would change the fights; the redress T0 moves all five. The sim and the ERB comment both record it.
- **Mark-label wording.** "Wave: the circle stirs (Dagon wakes stronger)" etc. drops the plan's "2.5 ft", "3.5 ft", "5.0 ft". Accepted: the gauge shows the level itself, and the handler toasts and brief name the glyphs. Info only (N-3).
- **LOST via `#set_global` on the tags-only step after the handler line.** Accepted. This is the exact pattern the person-chat code documents (`_flushTrailingTags`, "line / #set_global / #exit_conversation / -> DONE"); the last line is shown first.
- **Reload mid-chat leads to the 90 s backstop.** Accepted, and the player misses the rest of the cause lines (N-2).
- **`fireOnlyWhenLoaded` on the fed mapping.** Acceptable but mislabelled in intent: the key is only a validator opt-out ("missing the event is acceptable"). The room is loaded because the scene fires on `room_entered:lodge_undercroft`; if the player leaves the room within the 6 s rise the chat still opens (person-chat is not room-bound), and either way the clocks end LOST. No change (N-4).
- **Stands worst-case changes.** Accepted, see check 6.
- **Added rite toast.** Matches plan section 5 ("rite ... The skull: the rite has begun"). It lands with the rite's confirm dialog; both are short.

## Informational notes

- **N-1.** The fed NPC is a talkable person with no hostile block: a player who reaches it before the rise timer can press E and get the same `fed` knot early. It ends at the same LOST, and the later onceOnly mapping then finds `lodge_lost` already set. No change.
- **N-2.** After a reload at any point after the rise, the cutscene's cause lines are not replayed (the mapping is onceOnly and `lodge_fed_speaks` is already true), so that player gets Dagon on screen and then LOST at 45 s or 90 s without the list of mistakes. The debrief and credits still name them (the LOST credits reuse `member_credits`). A second, reopen-on-reload writer would fix it; left for the live run L-A1 to judge.
- **N-3.** The mark labels and `doom.description` ("Each mark makes Dagon stronger") are slightly loose for the eye mark (robes, not strength). Wording only.
- **N-4.** Untracked `scenarios/eh_lodge/dungeon_graph.*` files are validator output, not committed.

## Run

- `ruby scripts/validate_scenario.rb scenarios/eh_lodge/scenario.json.erb`: 0 errors.
- `bin/test-js test/js/lodge-*.test.mjs test/js/validator-*.test.mjs test/js/action-key-table.test.mjs` (Node 22): 143 files, 0 failures (includes the new DL14 test).
- `flock ... bin/rails test` lodge_office_card, lodge_p10_profiles, lodge_bootstrap_fixture, task_keys: 19 runs, 0 failures.
- `bin/rubocop scripts/validate_social/deduction.rb`: no offenses.

## Fixes

- 3cc339f4a Test: DL14 `reveal_hostiles` accepts a hidden NPC with no hostile block; a hostile block without `startHostile`, a visible NPC and an unknown NPC still error.
