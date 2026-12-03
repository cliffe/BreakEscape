# SC4 "The Vigil": review round 1

Reviewer: a fresh, read-only reviewer, 2026-12-02. Scope: `scenarios/showcase_deduction_tamper/` (data and ink),
checked against `cases/SC4_CASE_SHEET.md`, `SHOWCASE_PLAN.md` §0 and §5, and the handovers `SC4-data.md` and
`SC4-ink.md`. Paths below are under `scenarios/showcase_deduction_tamper/` unless they name another folder.

## Proof run

- Validator `--strict-social --no-graph`: **0 errors, 6 warnings, no DL finding.** The six warnings:
  - two `facts` schema warnings on the stakes tampers (a known schema gap that fixture D shares);
  - HaX's 2000 ms `timedConversation`;
  - the lockpick has no `puzzle_graph_unlocks`;
  - `remove_world_item` names a non-droppable object (the handover's check 3 shows that this works);
  - `sc4_ringer_thanked` is missing from `syncedVars` (m4).

  Ink files are valid. Door alignment is OK.
- dialoguelint on the folder: "Totals by rule: none".
- inkcheck and loopcheck: `start` and `hub` are clean in all six stories. The ringer gives 11 of 11 paths clean, and
  every story runs 200 steps under 6 strategies with no error.
- All six committed `.json` files match a fresh `bin/inklecate` compile of their `.ink`.

## Tamper design: walked

- **Two-cell fades, each list led by its target.** Bell 1 runs A `[treasurer_meeting, scholar_meeting]` then B
  `[scholar_meeting, treasurer_meeting]` (`scenario.json.erb:546-577`); bell 2 runs the same pattern on `fund`
  (`:579-610`). B has no `emptyText`, so it stays silent once both cells are held or faded. Because A leads with
  Hale's cell, Hale's cell fades first. Holds.
- **Bells against verdict-changing cells.** Bell 1 burns Hale's `meeting` and bell 2 burns Hale's `fund`. Both are
  verdict-changing, and the evaluator leaves Hale undetermined until the recovery (data handover, evaluator sets
  b and c). The innocent's cells in those lists (Vale's `absent`, Oakes's `not_paid`) are not verdict-changing,
  because each of them is already cleared by `no_key`; that satisfies P-h. Bell 3, the restore, the report and the
  accusation lists each reach a guilty cell when the earlier ones are held. Holds.
- **The tamper on `sc4_ringer_reported`** (`:643-662`). `report()` runs the `reports` threshold's effects, which
  write the global through `writeGlobal` with an emitted event (`systems/social-influence.js:714-737`, `:358-372`).
  A natural crossing to −60 does the same. Both paths therefore reach one `once` trigger, and
  `t_sc4_pip_pressed` keeps S18's `npc_reported` `where.character` (`:664-677`). It fires the same way whatever
  the truth. Holds.
- **The accusation tamper.** The same action sits in `onRightGuilty` and `onWrongGuilty`, with `at: "verdict"`
  and the same text, so every call, word or bell, right or wrong, shows the same toast. Holds.
- **The recoveries are always open.**
  - `t_sc4_shred` and `t_sc4_backup` carry no condition and no `closedBy`.
  - The shredder is behind the lockpick or the key ring.
  - The console grants on either source, because `backup_restore_initiated` is written before anything else
    (`minigames/backup-recovery/backup-recovery-minigame.js:343-345`).
  - A tamper only ever fades a cell that is neither held nor faded (`systems/deduction-runtime.js:987-1006`), so
    after a recovery nothing can burn those cells again.

  Holds. (One edge: a reload in the 30 s after an unisolated stick restore drops the `setTimeout` at `:425-434`,
  so no reinfection follows. This favours the player and is harmless.)
- **The wiped-twin chalice.**
  - `remove_world_item` (`:287-300`) destroys the sprite and posts the removal (`systems/apply-actions.js:532-558`).
  - The twin's `revealOnGlobal` hides it until the fade, and on a reload it shows at once
    (`core/rooms.js:3164-3171`, `:3084-3097`).
  - The fade global persists, and the server keeps `objects_removed`.

  Holds across a reload. The twin sits at (7, 3), one tile off the sheet's "same tile" (m3).
- **`cancelOnGlobal` on the timers.** Bells 1 and 2 and their warnings cancel on `deduction_closed`. Bell 3 and its
  warning cancel on `sc4_last_bell` (`:679-752`). The close is reachable only once `sc4_last_bell` is true (HaX's
  gate, `ink/sc4_hax.ink:49`), so bell 3 never outlives the close. Timers persist across a reload
  (`ui/scenario-timer-dispatcher.js:55-120`). Holds.
- **Warnings.** Each bell has a hint before it: 20 s before bell 1 (130 s, bell at 150 s), 20 s before bell 2
  (280 s, bell at 300 s) and 30 s before bell 3 (420 s, bell at 450 s). No hint names a member. Holds. Note that the
  game clock never pauses (`systems/game-clock.js`), so the brief and HaX's nine-line first call use up part of
  the 2:30 before bell 1. That is fine for the design ("you can beat bell 1 if you go to the vestry first").
- **Play orders.** I walked four orders by hand:
  - Pip and the chalice first, then both bells (job 2);
  - both bells, then Pip and the chalice (2b);
  - the network share before the minutes (3);
  - an early rope (3d).

  Each matches the sheet's §12 fade table. Bell 3 is empty in the usual order once the shredder is done.

## Engine facts

- **`where` keys** match the real payloads:
  - `fingerprint_*`: `objectId` and `identified` (`systems/biometrics.js:90-97`);
  - `npc_reported`: `character` (`social-influence.js:736`);
  - `item_picked_up`: `itemId`;
  - every global change: `value`.
- **X18.** Every global-change trigger route declares `room`. The chalice and the register are placed through
  `where.objectId` and `where.itemId`. Pip's routes are `npc` routes.
- **DL25.** No locked object grants from `triggerOnInteract`. Only the rope and the hub use it, and they grant
  nothing.
- **EQ16.** There is no needs carry, so it does not apply.
- **The board.** `sc4_case_file` has `minigameData.mode: "deduction"` and no top-level `mode` (`:1086-1098`).
- **E6 and E14.** Each bell has its own `activatedVar`, which is written after its actions
  (`esd-pushbutton-minigame.js:280-285`). `confirmTitle` and `confirmButtonText` are read at `:106-109`.
  `authVar` `sc4_bells_live` disarms the bells at `onClose`. Holds (see m1 for a member already named by word).
- **DL32.** The minutes and ledger variants name members by initials and role only. The "Dr" was dropped from
  "L. V." (data deviation 2), and the letter variant keeps "Dr L. V.". Names appear only in `text`, the shredder
  `content`, the bells' minigame data and the ink.

## Parity (P-a to P-l)

**P-a, P-b, P-d, P-f, P-h, P-i, P-j, P-k (records) and P-l hold** as the sheet's §14 says:
- the four member stories are one template;
- there is one post-it for both laptops, and the four bells are identical;
- every list holds an innocent's cell;
- P-l: the brief, HaX's first call, each bell's `confirmDesc`, each `accuse_warn` and `stakesCostly` all give the
  warning.

**P-c and P-k (witness lines): broken in substance by Pip's hearsay** (M1). Each clue topic names all four
members, as P-c asks. But the "neutral" lines are not neutral: they carry slot information about exactly the cells
the bells burn.

**P-g holds.** Crane and Vale share the "I do not account for my evenings to …" construction. All four reactions
open with "My name, then.", a script shared across all four members, not only the guilty.

**Blind read** (a fresh Sonnet reader, given only the six `.ink` files and the brief, not told the truth):
- **Tone:** Crane guilty at 60 %, Vale guilty at 60 %, Oakes innocent at 65 %, Hale innocent at 50 %. That puts two
  of four wrong, so tone does not decide the case. Good.
- **From Pip alone:**
  - "rule out Oakes (no fund) and Vale (no meeting)";
  - Hale is "my best candidate at about 65 %", with his meeting attendance "probable" (the laugh) and his fund
    "probable" ("pays himself");
  - Crane's key part "leaning no" (the choir-loft line).

The reader also flagged that Pip relays Oakes's own words as exonerating, which breaks SO-S12 ("a suspect's own
word never clears them"; M1), and that "watched him go through with the key" is not a signature (m2).

## Findings

### M1 (major): Pip's hearsay hands over the cells the bells burn, which undercuts the "aha" and P-k

`ink/sc4_ringer.ink:74-75`, `:89-90`, `:103`, `:63-65`. The sheet's §11.1 specifies these lines, so the fault is
in the contract as well as the build.

**The lines.**
- The meeting topic says she heard "Mr Hale's laugh" in the closed meeting and that "Dr Vale wasn't with them".
- The fund topic says "Mr Hale pays himself" and that Crane's stipend "goes through him", and relays Oakes:
  "wouldn't take a penny".
- The key topic relays Oakes: he "never takes that key".

**Why it matters.**
- **It pre-solves the cells the bells target.** Those are exactly bell 1's cells (Hale's and Vale's meeting) and
  bell 2's cells (Hale's and Oakes's fund). Her grant branches stay live after the bells, because they grant
  Oakes's meeting and Vale's fund and neither is in a bell list. So she keeps speaking burnt facts aloud.
- **It breaks the spirit of P-k.** P-k says a faded cell's witness line must grant nothing *and* show nothing.
- **It undercuts the lesson.** The showcase's lesson is "the board can't name Hale until you recover the
  records". A player who listens to Pip can name Hale on hearsay, and the blind reader did (65 % before any
  record). That makes the shredder and the backup optional for an attentive player.
- **It breaks SO-S12.** Relaying Oakes's own denials clears him by his own word.

**It is not a guilt tell as such.** The hearsay is true of innocents too. The problem is that it leaks the
verdict-changing evidence.

**Fix.** Rewrite the neutral lines so that each still names its member (P-c) but carries no slot information:
- **Meeting:** "The door shut on me before I saw who else sat down. Miss Crane, Mr Hale, Dr Vale: you'll want the
  minutes for them."
- **Fund:** "The rest of the fund is Mr Hale's business, his and the ledger's. I only carry the scholar's
  envelope. Miss Crane and Mr Oakes I couldn't tell you."
- **Key:** drop "never takes that key" and the loft line (see m2). For example: "Miss Crane, Mr Oakes, Dr Vale? I
  only saw who I rang down. The register has the rest."

Then update §11.1 of the case sheet to match, and re-run the blind read: "from Pip alone" should leave Hale's
meeting and fund cells unknown.

### m1 (minor): a member named by word keeps a live stall bell

`scenario.json.erb:1130-1250`. When a member is accused in their own story, their bell still arms. Pressing it
then plays "The bell rings out over the nave.", the runtime refuses the second verdict without a word
(`systems/deduction-runtime.js:347`), and the bell latches as tolled. This is harmless, but it is confusing.

**Fix.** In each member's `accuse` knot, add `#set_global:sc4_bell_<role>_tolled:true` on the verdict line, so
the bell reopens showing `alreadyActiveText` ("Tolled. The wardens have been called to this stall."). Declare the
four globals in that story.

### m2 (minor): two of Pip's key-topic lines mislead

- **The grant line** (`ink/sc4_ringer.ink:62`, `:141`). It grants `crypt_key` ("signed out the crypt key"), but
  Pip says she watched Hale "go through with the key", which is not a signature. **Fix:** "I held the lamp while
  Mr Hale signed for the crypt key at twenty to eleven, then rang him down to the door."
- **The choir-loft line** (`:63`). "Miss Crane was up in the choir loft when I came by" backs Crane's own guarded
  alibi (`ink/sc4_choir.ink:29`). It is a person-sourced alibi for the guilty member against the register, and it
  steered the blind reader to "key: leaning no". **Fix:** replace it as in M1.

### m3 (minor): the chalice twin is one tile off the contract

`scenario.json.erb:1122` puts the twin at (7, 3) where the sheet's §2 says (8, 3). The change avoids the
validator's 0 px warning. The side effect is that the chalice visibly "moves" when it fades. That is acceptable,
and arguably reads as "someone moved it". **Fix:** record this in the sheet's §15. Otherwise, move it back and
accept the warning.

### m4 (minor): `sc4_ringer_thanked` is missing from Pip's `syncedVars`

`scenario.json.erb:1767` (validator warning 22). **Fix:** add it to the list, which also quiets the warning.

### m5 (minor): the bell pull uses a bakelite panel sprite

`scenario.json.erb:796`: `m10_bakelite_panel1` reads as 1950s electrics, not a rope in a ringing chamber, which
weakens the eerie vigil. **Fix:** at room dressing, use a rope or pull sprite (or a hanging-cord prop). This is
not a blocker for the bridge.

## Fun and scope

- **Mood.** The vigil reads well:
  - the clock "whirs" before each strike;
  - "A page of the minutes curls in the vestry grate." / "Then another.";
  - the rope's "whoever is still upstairs will tidy as it rings";
  - Pip's grate "like a bell with a cold".
- **Length.** The critical path is 18 steps, and 25 with both recoveries (§13.0). 25 is at the §0.5 ceiling, and
  the shredder's 8 strips are its longest step. With a first-time player, who will almost certainly lose bells 1
  and 2, the 9-minute target is plausible, and bell 3 does not end play. Nothing may be added to the recovery
  path.
- **The "aha".** It is earned on the board: Crane is decided, Hale is open, and the recovery is the rescue. It is
  not yet earned in the player's head, because Pip has already told them (M1). With M1 fixed, the shredder and
  the backup become the only way to see Hale's lines again.
- **The backup choice.** The trade-off between the share and the stick, with the second tamper as the price, is
  the best teaching beat in the showcase.

## Counts

| Severity | Count | Ids |
|---|---|---|
| Blocker | 0 | — |
| Major | 1 | M1 |
| Minor | 5 | m1, m2, m3, m4, m5 |

## Round 1 outcomes

All six findings fixed; ids stable (no knot, global, object or fact id changed).

- **M1:** Pip's neutral lines now name members but carry no slot information (`ink/sc4_ringer.ink` ask_key, ask_meeting, ask_fund; the ask_cup neutral line was also neutralised). Oakes's relayed denials, Hale's laugh, "Hale pays himself" and the "Vale wasn't there" lines are gone. Case sheet §11.1 updated. Blind read (fresh Sonnet, not told the truth, Pip's file only): no member ruled out or ranked, about 25 % each, low confidence. Residual: "the rest of the fund is Mr Hale's business" reads as flavour (administrator, not payee).
- **m1:** each member's `accuse` knot also sets `sc4_bell_<role>_tolled` true (`#set_global`), so their stall bell shows `alreadyActiveText` once they are named by word. Sheet §11.2 updated.
- **m2:** key grant now reads "I held the lamp while Mr Hale signed for the crypt key at twenty to eleven, then rang him down to the door" (topic and press). The choir-loft line is gone.
- **m3:** the wiped chalice moved to (8, 3), sharing the chalice's tile; the validator's 0 px warning is accepted (only one is visible at a time). Sheet §2 and §15 item 29 updated.
- **m4:** `sc4_ringer_thanked` added to Pip's `syncedVars`.
- **m5:** the bell pull uses `aes_hose_reel1` (a coiled reel; no rope sprite exists in `assets/objects`).

Proof: validator `--strict-social --no-graph` 0 errors, 4 warnings (the 0 px chalice pair included); dialoguelint "Totals by rule: none"; inkcheck and loopcheck clean on all six stories; ink recompiled.

For the bridge writer: Pip's key, meeting, fund and cup lines changed as above (any clip or assertion quoting the old hearsay or "go through with the key" needs updating); the wiped chalice position is now (8, 3); the bell pull sprite is `aes_hose_reel1`; accusing a member by word now closes their bell (`sc4_bell_<role>_tolled` true).

## Round 2 (delta)

Reviewer: a fresh, read-only reviewer, 2026-12-02. Scope: fix commit `8f8e2c366` against the R1 findings, plus one
blind read of the whole cast.

### Proof run

- Validator `--strict-social --no-graph`: **0 errors, 4 warnings.** They are the timedConversation delay, the
  lockpick's `puzzle_graph_unlocks`, the non-droppable `remove_world_item`, and the accepted 0 px chalice pair. No DL
  finding.
- inkcheck and loopcheck on `start` and `hub` are clean in all six stories. The ringer gives 11 of 11 paths clean.
  Every story runs 200 steps under 6 strategies with no error.
- dialoguelint: "Totals by rule: none".
- All six committed `.json` files match a fresh `bin/inklecate` compile.

### R1 findings

| Id | Status | Note |
|---|---|---|
| M1 | **Fixed** | See below. |
| m1 | **Fixed** | See below. |
| m2 | **Fixed** | The key grant now names a signature, at `ink/sc4_ringer.ink:62` and `:137`. The choir-loft line is gone. |
| m3 | **Fixed** | The twin is at (8, 3) (`scenario.json.erb:1123`). Sheet §2 records it, and the 0 px warning is accepted. |
| m4 | **Fixed** | `sc4_ringer_thanked` is in `syncedVars` (`scenario.json.erb:1772`), and the warning is gone. |
| m5 | **Fixed as asked, but the sprite is a poor fit** | See n2. |

**M1: verified.**
- Pip's four grants now fall on cells that no bell burns:
  - Hale's `key`;
  - Oakes's `meeting`;
  - Vale's `fund`;
  - Crane's `meeting` (through the cup).
- Bells 1 and 2 burn Hale's and Vale's meeting cells, and Hale's and Oakes's fund cells (`scenario.json.erb:546-610`).
  None of Pip's spoken lines touch those four cells.
- Every neutral line names the other members and defers to a record. No relayed denial remains, so SO-S12 holds.
- The aha now depends on the threatened records. From Pip and the members alone, the blind reader had Hale's
  meeting and fund as "unknown". Pip ranked nobody: 35 % each. Tone gave Crane 30, Vale 30, Oakes 25 and Hale 20,
  so tone points away from one of the guilty pair.
- The ledger and minutes (or the shredder and the backup) are the only way to see that Hale fits.

**The residual "the rest of the fund is Mr Hale's business": flavour, with a slight asymmetry.**
- The reader took it as Hale administering the fund, not as Hale being paid from it.
- The reader also noted that Hale gets a named role while Crane and Oakes get "I couldn't tell you". That gave a
  faint lean of "Hale is the payer, so less likely a payee", which the reader said "cuts both ways".
- It does not leak the cell, and the lean points away from the truth. So it is not a payee hint, and it is not a
  blocker. See n1 for an optional reword.

**m1: verified. No parity gap and no unfair skip.**
- **Identical across members.** All four `accuse` knots carry the same tag pair on the verdict line, each with its
  own role name (for example `ink/sc4_choir.ink:44`). The template is the same whether the member is guilty or clear.
- **Nothing reacts to the flag.** No trigger, condition or observation listens on `sc4_bell_*_tolled`. The globals
  are only declared at `scenario.json.erb:235-238` and used as `activatedVar` at `:1143-1233`. Setting one has no
  visible effect beyond the bell's `alreadyActiveText`.
- **The accusation tamper is unchanged.** It still fires through `onRightGuilty` and `onWrongGuilty`, the same for
  word and bell.
- **The accuse choice is guarded both ways.** It is gated on `deduction_verdict_sc4_<role> == ""` and not closed.
  - A word verdict closes that member's bell.
  - A bell verdict hides that member's word option.
  - Either way, one verdict per member.
- **Where the tag can only ever help the player.** If the server refuses the verdict (for example a pending verdict,
  `systems/deduction-runtime.js:335-349`), the bell is still set tolled. The ink option stays open, though, because
  the verdict global is still `""`. So the member can still be named by word. That is not a skip.
- **No skip in the other direction.** No path sets `tolled` without also sending a verdict, so a bell cannot be
  silenced for free.
- **One deviation from the R1 fix text.** The four member stories do not `VAR`-declare their `tolled` global.
  This is harmless: no ink reads it, and `pushSetGlobalsToStory` skips undeclared names
  (`minigames/helpers/chat-helpers.js:897-915`). The tag still writes `gameState` and emits the change. No action
  is needed.

### New findings

#### n1 (minor): Pip's fund neutral line singles Hale out

`ink/sc4_ringer.ink:86`. Hale is the only member whose fund status gets a phrase of its own. The others get "I
couldn't tell you". This is harmless as built, because the lean points away from the truth. But it is the one
neutral line that is not the same in shape for every member.

**Optional fix:** "The rest is in Mr Hale's ledger. I only carry the scholar's envelope. Miss Crane, Mr Hale, Mr
Oakes: I couldn't tell you."

#### n2 (minor): `aes_hose_reel1` reads as a modern fire-hose reel

`scenario.json.erb:796`. The sprite is a red, modern fire-hose reel. In the tower it looks like 20th-century
safety kit, which is worse than the bakelite panel for a Victorian vigil.

**Fix:** use `aes_cable_drum1` instead. It is a wooden drum with a dark coiled rope, the closest thing in
`assets/objects` to a wound bell rope. I checked the other candidates:
- no rope, chain, lever, pull or cord sprite exists;
- `cable` is a red wire;
- `cable_tangle1` is grey wire;
- the hook sprites are hi-vis gear.

A purpose-made hanging rope and sally can come at room dressing. This is not a blocker for the bridge.

### Counts (round 2)

| Severity | Count | Ids |
|---|---|---|
| Blocker | 0 | — |
| Major | 0 | — |
| Minor | 2 | n1, n2 |
| R1 fixed | 6 of 6 | M1, m1, m2, m3, m4, m5 (m5 superseded by n2) |
Round 2 outcomes: n1 and n2 fixed; loop closed after round 2 (0B/0M).
