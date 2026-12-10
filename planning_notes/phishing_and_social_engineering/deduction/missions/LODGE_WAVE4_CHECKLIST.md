# Lodge wave 4 checklist: the minors sweep (P15)

Prepared 3 Dec 2026 on `build/deduction` at 85d2650c7. Read-only research against `scenarios/eh_lodge/scenario.json.erb`, its ink and `git log`;
nothing in the scenario was changed. Sources: `LODGE_FIX_PLAN.md` P15, `LODGE_FINDINGS_LEDGER.md`, `EH_LODGE_WALKTHROUGH.md`, and every
`reviews/LODGE_*` file (BLIND_1, DESIGN_R1, DIALOGUE_R1, FIX_PLAN_R1, PERSONA_CAREFUL_1, WAVE1_R1, WAVE2_R1) plus `EH_LODGE_R1` and `EH_LODGE_R7_R1`
(plan-level; their data rows were re-derived, the rest are closed with the plan rewrite).

**Excluded (another agent is fixing them now):** the Quayle debrief profile mismatch, the vestry log Location column, the ring damage cue, the
favour foreshadow line (85d2650c7 looks like the last one).

**Line numbers drift.** `scenario.json.erb` and `ded_l_handler.ink` are being edited by other agents. Every item quotes its current text: find
it with `grep -n` and do not trust the number. Numbers are at 85d2650c7.

**Ids.** `F-nnn` are the ledger's. The plan's own §0 list reuses F-083 to F-096 for other findings; here F-083 to F-087 mean the ledger's nits.
`W1-` and `W2-` are `LODGE_WAVE1_R1` and `LODGE_WAVE2_R1` minors. `PC-` is `LODGE_PERSONA_CAREFUL_1`.

## Counts

| | Done | Open: this sweep | Open: not this sweep | Obsolete | Total |
|---|---|---|---|---|---|
| Ledger minors and nits (F-021 to F-087) | 24 | 17 | 24 | 2 | 67 |
| New minors in the wave 1 and 2 reviews and the persona run | 11 | 5 | 1 | 2 | 19 |
| **All** | **35** | **22** | **25** | **4** | **86** |

"Open: not this sweep" is owner, engine or live-measurement work that no wave 4 writer can do (listed at the end, one line each). The
ledger's majors and blocker were not re-derived here.

## Rules for the builder (AGENT_RULES.md)

- Repo `/data/be-deduction`, branch `build/deduction`. `git reset -q`, `git add <explicit paths>`, commit. Never `git add -A`, never push, never `rm`.
- Node 22 on PATH: `export PATH=/home/deploy/.local/node-v22.11.0-linux-x64/bin:$PATH`.
- One writer per file (plan §1, wave 4): D4 the erb and `EH_LODGE_PLAN.md`; H4 `ded_l_handler.ink`; S4 the five suspect inks; W4 steward, barman, secretary;
  X4 `ded_l_secretary_line.ink`. A text item in the erb (barks, credits, closeRoute) goes to D4 with the wording from the dialogue writer.
- After any ink edit: `scripts/compile-ink.sh eh_lodge` and commit the `.json` with its `.ink`. Never commit the `*.ink.json` files.
- Proof set per commit: `ruby scripts/validate_scenario.rb scenarios/eh_lodge/scenario.json.erb --no-graph` (0 errors; 72 warnings today),
  `node scripts/ink_runtime_check/dialoguelint.mjs` (no findings), `inkcheck.js` and `loopcheck.js` on each edited ink, and
  `bin/test-js test/js/lodge-tide-sim.test.mjs` (66 of 66).
- Parity: after any suspect-ink edit the five files must keep equal counts (45 speaker lines, 8 Narrator lines, 22 knots each, per wave 2 review).

---

## A. Dialogue items (go to the dialogue writer; the builder applies the approved text)

Format: id, file, current text, new text, verify. The writer may reword; keep length close and keep the voice.

- [x] **F-039** `ded_l_handler.ink`, knot `circle_warned`. The toast says "Word's got round that someone's asking questions" and the knot then repeats it. Done 267c12394: "So they'll start tidying up after themselves. Mind how you go."
  - Current: `Word's out. The circle knows someone's asking. Mind how you go.`
  - New: `Expect them to be tidier from here. Mind how you go.`
  - Verify: compile, inkcheck from `circle_warned` with `wrong_said` false; the wrong-name branch above it is untouched.
- [x] **F-045 (data half)** `scenario.json.erb`, two strings. The handler's own close warning was fixed in 6f123cade (now "Any of the circle you haven't named will be down there"); these two still say the untrue version. Only an unnamed cultist stands in the circle. Done 267c12394 (both erb strings). EH_LODGE_PLAN.md's four hits left to D4 (its file).
  - Current (~4104, `closeRoute`): `How this case closes: message your handler when you're ready to go below. Anyone you haven't named stays in the circle.`
  - New: `How this case closes: message your handler when you're ready to go below. Any of the circle you haven't named will be standing in it.`
  - Current (~4653, the tide offer): `The water's in the undercroft. Go down now? Anyone you haven't named stands in the circle.`
  - New: `The water's in the undercroft. Go down now? Any of the circle you haven't named will be standing in it.`
  - Also change the same sentence in `EH_LODGE_PLAN.md` (`grep -n "haven't named"`: four hits near :289, :1052, :1140, :1249). Verify: `grep -n "haven't named" scenarios/eh_lodge/scenario.json.erb` returns nothing; sim test passes.
- [x] **F-043** `scenario.json.erb`, raffle-scan `bark` and phone `bark`. Same words in five mouths. Keep each the same length. Check the raffle prize named on the drum before Menon's line (reviewer wrote it from "the projector"). Done 267c12394. The drum prize is a signed first edition, not the projector: Menon "Scanned. I'd have preferred a decent HDMI cable.", Oduya (the bookseller) "Scanned. I'll be checking it's a true first edition.", Hargreaves "Scanned! A signed first edition, imagine!"; Wrona, Quayle and the phone as proposed. `Fingers crossed` count is now 0.
  - Current, all five (~806 Menon, ~1285 Oduya, ~1400 Wrona, ~1814 Quayle, ~1943 Hargreaves): `Scanned. Fingers crossed for that first edition.`
  - New: Menon `Scanned. If I win the projector, I'm giving it back.` Oduya unchanged. Wrona `Scanned. I never win anything ashore.` Quayle `Scanned. The committee will say I fixed it.` Hargreaves `Scanned! I never win anything!`
  - Current, Hargreaves's phone (~1902): `That's my phone. Please leave it be.` New: `Um, that's my phone. Could you not?` (Oduya's phone bark at ~1244 keeps the current line.)
  - Verify: `grep -c "Fingers crossed" scenario.json.erb` is 1; the validator stays at 0 errors.
- [x] **F-044** `ded_l_handler.ink`, three spoken lines still have semicolons (TTS strips them, which orphans a clip if fixed after the freeze). All other ink is clean. Done 267c12394.
  - Current: `- Start by talking. Ask members about themselves first; once they're chatting, they'll tell you about each other.` New: `- Start by talking. Ask members about themselves first. Once they're chatting, they'll tell you about each other.`
  - Current: `Read the profiles on the board closely. Some signs are shared; check exactly what each profile asks for.` New: `Read the profiles on the board closely. Some signs are shared, so check exactly what each profile asks for.`
  - Current: `People do tell callers things. Contractors leave their names on everything; try the notice board.` New: `People do tell callers things. Contractors leave their names on everything. Try the notice board.`
  - Leave the player choice in `ded_l_secretary_line.ink` (`[My engineer's at the panel; he needs the spare card to test the loop.]`): it is not spoken and the sim test anchors on its condition.
  - Verify: `grep -n ';' ded_l_*.ink` outside `//` comments, `~` lines and choice brackets returns nothing.
- [x] **W2-m4** `ded_l_handler.ink`, twice (the call `brief_call` and the text `start`). "their rite" has no antecedent: "the circle" is named only a line earlier as "a cultist of the circle". Done 267c12394.
  - Current: `The tide's coming in slowly on its own, and their rite rides it. Every wrong name brings it in fast.`
  - New: `The tide's coming in slowly on its own, and the circle's rite rides it. Every wrong name brings it in fast.`
  - Verify: both spots changed (`grep -c "circle's rite"` is 2); the brief stays six fact lines; sim test (it quotes the brief) passes.
- [x] **F-047** `ded_l_wrona.ink`. His Polish voice is marked in one line only. Use one marker (a fronted time phrase, fewer contractions) in three lines in all. Done 267c12394. Kwame's bar line now opens "As for tonight, they are drinking like the sea is coming for them." (replaced, not added).
  - Current: `Tomasz Wrona: Thirty years. The rocks have not moved. The captains still argue.` New: `Tomasz Wrona: Thirty years I do this. The rocks have not moved. The captains still argue.`
  - Current and new for the worry line: see F-048 (it carries the second marker). The third marked line is the existing `Thirty years I keep this harbour safe.`
  - Kwame is the least marked voice in the cast: the writer may add one line of his own idiom in the barman's `kwame_talk_bar`. No text is proposed here; skip if nothing fits. Verify: dialoguelint line counts per file unchanged (replace, do not add).
- [x] **F-048** off-screen intentions that an unbounded night never delivers. Done 267c12394 as proposed.
  - `ded_l_oduya.ink` current: `A buyer of mine is coming by later. He's nervous about paperwork, and about me.` New: `A buyer of mine may come by. He's nervous about paperwork, and about me.`
  - `ded_l_wrona.ink` current: `The harbour office may ring to check on me. On call, you understand. They worry I've had a drink.` New: `The harbour office might ring to check on me. Tonight I am on call, you understand. They worry I have had a drink.`
  - `ded_l_quayle.ink` current: `Since you ask. I'm standing down as chair, after the vote of thanks tonight. Don't spread it about, or Gwen will bake.` New: `Since you ask. I'm standing down as chair at the end of the night. Don't spread it about, or Gwen will bake.`
  - Verify: parity counts unchanged; inkcheck on each worry knot.
- [x] **F-083 (Gwen)** `ded_l_steward.ink`, `start`. "love" is in the first and third spoken lines. Done 267c12394.
  - Current: `Gwen Pryce: And I keep everyone's lost property, love. Folk come for their own things.` New: `Gwen Pryce: And I keep everyone's lost property. Folk come for their own things.`
  - Verify: compile; her warned greeting keeps its own "love" (it is a different line).
- [x] **F-083 (Siobhan, optional)** `ded_l_secretary.ink:17`. The loo directions echo a test fixture. Done 267c12394: no loo on the map, so "ask Gwen in the foyer. She'll point you." (Gwen already points Mei Lin to it).
  - Current: `Secretary's office. If you're after the loo, it's back through the foyer and second left.` New (writer to confirm against the map): `Secretary's office. If you're after the loo, it's back through the foyer, and Gwen will point you.`
  - Skip if the map makes a better direction obvious.
- [x] **W1-nit** `scenario.json.erb` (~2899), the credits line for the cane. Every other Quayle line says "Prof.". Done 267c12394.
  - Current: `You fetched Harriet Quayle's cane, and the rite had its focus back.` New: `You fetched Prof. Harriet Quayle's cane, and the rite had its focus back.`
  - Verify: `grep -n "Harriet Quayle's cane"` shows the new text; validator 0 errors.

## B. Data items (the erb)

- [x] **F-023** (done db3acfaf9) erb, room `lodge_vestry` (~2489). The player's biometric lock reuses the NPC-only doors' wording ("inner circle only"), which reads as another dead end.
  - Current: `"door_sign": "Members of the inner circle only"` New: `"door_sign": "Vestry. Enrolled members only."`
  - Leave "inner circle" on the two doors that are truly shut (`lodge_sea_steps` `lockedHint`, `lodge_undercroft`).
  - Verify: validator 0 errors; `grep -n "inner circle only" scenario.json.erb` no longer matches the vestry.
- [x] **F-024** (done db3acfaf9) erb, item `lodge_item_09` "Officer's robe" (~2570). The robe grants "carries the sigil" but never describes it; the handbag ring does.
  - Current: `A folded robe, a name tape sewn in (H. QUAYLE) and a star stitched under the collar.`
  - New: `A folded robe, a name tape sewn in (H. QUAYLE) and a star sinking under three wavy lines stitched under the collar.`
  - Leave the fact text `lodge_quayle_have_2` ("Prof. Quayle carries the Drowned Star sigil.") as it is; the profile clause matches it.
  - Verify: validator 0 errors; DL8 line unchanged; `grep -c "three wavy lines" scenario.json.erb` is 2 (ring and robe).
- [x] **F-026** (done db3acfaf9 + 1b60f31bb (doc; live 3-try check NOT RUN)) erb, `lodge_oduya_phone` (`"requires": "0906"`, ~1546) and `lodge_hargreaves_phone` (`"requires": "1403"`, ~2062). The plan (EH_LODGE_PLAN §6.2, `maxAttempts: 3`) asks for a cap that was never added. Key safe stays uncapped (P4's decision: the dusted four digits are a fair second route).
  - Change: add `"maxAttempts": 3,` after each phone's `"requires"`. The cap counts per opening of the pad and there is no lockout, so nothing can strand.
  - Doc: add one sentence to `EH_LODGE_PLAN.md` §6.2: the key safe is uncapped by choice, because the print kit shows four digits and the pretext call is one route among two.
  - Verify: validator 0 errors; a live game: three wrong PINs close the pad, reopening it restores three tries (as m01 does, `m01_first_contact/scenario.json.erb:2061`).
- [x] **F-029** (done db3acfaf9 (validator 72 to 69, not 68: the three prints are one AND lock, so the vestry now warns "3 items same target"; the safe holds the card unlock because nested contents are not scanned)) erb, `puzzle_graph_unlocks` (four validator warnings: office, vestry, sea steps, undercroft). Cosmetic, but the dungeon graph is how later reviewers check reachability.
  - `lodge_spare_card` (~432): add `"puzzle_graph_unlocks": "lodge_office"`.
  - The three print sources (`fingerprintOwner` lodge_print_b ~838, lodge_print_a ~1418, lodge_print_c ~2244): add `"puzzle_graph_unlocks": "lodge_vestry"` to each.
  - `lodge_fav_tin` (~2453): `"puzzle_graph_unlocks": "lodge_sea_steps"`. `lodge_board` (~346): `"puzzle_graph_unlocks": "lodge_undercroft"` (the Finish row opens it).
  - Verify: validator drops from 72 to 68 warnings, 0 errors; the `break-escape-dungeon-graph` skill still draws.
- [x] **F-066** (done db3acfaf9 (live fight-leash check NOT RUN)) erb, the five suspects' `behavior.hostile` (`"hostile": { "chaseSpeed": 90, "attackDamage": 4, "pauseToAttack": true }` at ~684, ~1169, ~1300, ~1715, ~1829). Only the undercroft hostiles have `leash: true`; a suspect you fight follows you through doors.
  - Change: add `"leash": true` to all five (same edit for all, parity). Decide with the owner only if a roaming fight was wanted; the ledger and L6 live run say it was not.
  - Verify: validator 0 errors; live: start a fight with Hargreaves, leave by a door, she does not follow (npc-chase-leash.js). Re-run the sim.
- [x] **F-086** (done db3acfaf9) erb, same five hostile blocks as F-066: add `"maxHP": 100` (the engine default, so no behaviour change). Verify: validator 0 errors.
- [x] **F-087** (done db3acfaf9) erb, `completionActions` (~2829): `{ "type": "lighting_dip", "level": 0.2, "ms": 6000 }` is clamped to 4000 by the engine. New: `"ms": 4000`. Verify: validator 0 errors. (Leave the other dips; the lighting block is P14.)
- [x] **W2-m5** (done 1b60f31bb (plan note)) erb. A drop on the far side of an unlisted doorway is still silent (Menon's item on the library or bar side of the hall doors; bar owners' items on the terrace side). Either opt in to `itemDrop.doorwayNotice` (E2's 289560ba0, see the schema) with one lodge sentence, or note in `EH_LODGE_PLAN.md` that the lodge relies on the spoken rule ("not in a doorway", Gwen and the handler). Default: the plan note. Verify: if opted in, a drop in the hall doorway shows the line; m01 is unchanged.

## C. Docs and hygiene

- [x] **W2-m6** (done 1b60f31bb) `EH_LODGE_PLAN.md` and `LODGE_FIX_PLAN.md` P7 text: the band name "Brinesong" (the AV laptop password) is on the office booking sheet (erb ~2343: "the lodge's own band, Brinesong (R. Menon's, so no fee)"), not on an AV desk set list in the hall as P7 first said. Build was the better choice. Update both docs to match. Verify: `grep -n -i brinesong` in both shows the office.
- [x] **F-035** (done 1b60f31bb) `EH_LODGE_PLAN.md`: the validator reports DL12 for Siobhan and Gwen (no `reports` threshold). Gwen's is by design. Default: accept both by name in the plan (one sentence). Verify: the warning count does not change; the plan names them.
- [x] **F-082** (done 7a0df69b5 (narrow ignore rule for scenarios/eh_lodge/ink/*.ink.json; nothing deleted)) `scenarios/eh_lodge/ink/*.ink.json` (ten files) are untracked output of a bare `bin/inklecate x.ink`; the committed ones are `*.json`. Do not commit them. Either leave them, or move them to `/data/tmp/scratch/delete-approved/` and run `tools/safe-rm.sh` (never `rm`). Verify: `git status --short scenarios/eh_lodge` is clean after a compile.

## D. Check only (no edit expected)

- [ ] **F-065** (NOT RUN live: needs a full case run to a right_clear call on a dedicated server; too costly this pass) erb ~4632 `right_clear` reason reads `You cleared a member: the water draws back a little`. The finding is that the live run never captured the toast. In wave 4's live pass, screenshot it once. No edit.
- [ ] **PC-1** (checked by reading only, NOT RUN live: the call has `skipIfGlobal: eh_briefing_done`, brief_call sets it, and `start` falls to `hub` once it is set, so no replay is possible after the first answer; the persona double answer was a harness `converse` artifact) (persona run, harness-reported): answering the handler's ringing call twice (a `converse` that closes the call and leaves it ringing) left the handler thread holding the brief twice. Check in the live pass that a real double answer cannot replay `brief_call` (it should fall to `hub` once `eh_briefing_done` is set). Fix only if it reproduces.

---

## Done (nothing to do; ledger updated)

F-021 73f0a6d33; F-022 73f0a6d33; F-025 9645623a2; F-028 631cacff4; F-030 6f123cade; F-031 dd50f1ec3; F-033 631cacff4; F-034 dd50f1ec3; F-036 e6a4c4daf; F-037 e6a4c4daf; F-038 0d017e04d; F-040 0d017e04d; F-041 0d017e04d; F-042 0d017e04d; F-046 0d017e04d; F-049 fb0d185f1; F-052 c8466723f; F-054 6d5295dcd; F-061 73f0a6d33; F-079 10e0d422e; F-085 (all five roll rows carry "private address on file", erb:2268). Already marked fixed with proof owed: F-050, F-051, F-076.
W1-m1 to m7 (E1, 502112227, 6d5295dcd, 6f123cade, 450715219, db0ccd279); W2-m1 desk-line credit (67f49a36b); W2-m2 Kwame `_3` bag triggers (67f49a36b); W2-m3 Siobhan's aside (67f49a36b); W2-m7 (the validator no longer warns).

## Obsolete

- **F-032** door log s6: the plan keeps s6 unnamed (R1 m5 moot); the reader line landed in dd50f1ec3.
- **F-084** charm item type `key-ring`: a keepsake sprite choice (no charm type exists; ids unchanged since 15ab060c3). Not a defect.
- **W1-m9** old-save task ticks: dev saves only.
- **W2-m8** Hargreaves's tip is a charm: the accepted cost of parity.

## Open, but not for this sweep (owner, engine or live measurement)

F-027 solved finale is two punches (owner; P12). F-053 refused show-me stays on the menu (engine/owner). F-055 `code_in?` case-sensitive (validator). F-056 found-mailbox claim via:mail unchecked (BE0). F-057 lever dwell 6 s vs 4 (now 10 s on all five: re-measure live). F-058 Menon's raffle carry unmeasured. F-059 plan conditions 12 and 13 text. F-060 sim: falls-first runs. F-062 five notices on one crossing call. F-063 plan tide numbers stale (47 now 50). F-064 lone-mistake stir on a drift tick. F-067 passive fight time. F-068 gate minigame Escape path. F-069 stands tier reveal. F-070 stands ring HP drops. F-071 "The tide came in early" credit not reached live. F-072 isNPCHostile after KO. F-073 nearby-NPC list drops a far Dreamer. F-074 doorway squeeze checks. F-075 worst case too gentle (G-FINALE). F-077 L7_LIVE_RUN.md:249 doc error. F-078 plan wording "met alone if fought in order". F-080 area-attack wave re-armed by reload. F-081 lighting plan details (P14, wave 3, not yet landed). W1-m8 validator check for a `reward` favour that grants a cell. Not re-derived this pass: F-053 to F-060, F-062 to F-064, F-067 to F-075, F-077, F-078, F-080.

> Note (9 Dec 2026): `lodge_board` is now `lodge_casebook`, a carried start item (see the casebook plan); it is no longer a foyer wall object.
