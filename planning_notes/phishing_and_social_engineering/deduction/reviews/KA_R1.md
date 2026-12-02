# Fixture A review R1 (P10-R1)

Reviewer: fresh read-only reviewer. Scope: `scenarios/test_social_deduction_a/`, handovers P10-K-A-data.md / P10-K-A-ink.md, commits `--grep='P10-K-A'`.

## Findings

Taken as given (orchestrator): Dr Ifeoma Okafor; "Velloran Codex" and "Cornish coast"; the coat bark on the
neutral `onEarn` globals `a_coatcheck_1/2`; the credits naming the role, not a suspect, in place of §9.2 A7.

### Proof run (this review)

- Validator `--strict-social --no-graph` on the `.erb`: **0 errors, 4 warnings** (timedConversation delay;
  `a_sanctum` no `puzzle_graph_unlocks`; no item opens `a_cloakroom_lock` / `a_sanctum_seal`, both expected
  and commented in the ERB). The osint.rb X8 "granted by nothing" errors no longer appear. No files written
  in the scenario folder.
- Lints are live: a probe copy with the cloakroom unlocked gave two DL8 errors (2 guilty, 5 of 5 decided).
- Recompiled all nine `.ink` in scratch: every `.json` equal to the committed one. inkcheck at `start`:
  all clean (witnesses 9/9 paths; HaX also with `a_key_sighted`, `a_thrown_out`). dialoguelint: none.
- Event payloads against every `where` key: `item_picked_up:*` carries `itemId` (`inventory.js:661`, `:1103`,
  `:1235` for keys; `interactions.js:2181`); `fingerprint_collected/identified` carry `objectId` and
  `identified` (`biometrics.js:90-97`); `global_variable_changed` carries `value` (`interactions.js:2172`).
  Mapping conditions `value === true && globalVars.x` are supported (`npc-manager.js:25-80`); the per-action
  `condition` on `onClose.reveal_hostiles` is read (`apply-actions.js:265`); `hint.title` is used (`:378`).
- Tags (`chat-helpers.js`): `#unlock_door` fire-and-forget (`:99`), `#set_global` sync, `#verdict` and
  `#verdict_close` awaited (`:757`, `:777`), `#deduction_favour` not awaited (`:788`); HaX's tag orders hold.
- Server-held: `debrief.closingLine` (names Marsh) is only in the reveal (`deduction_case.rb:139`; public
  debrief keys are `heading` only, `:29`). The ink-shipped ties (`key_seen`, the bar staff's glass line) are
  the plan's own choices (§9.2, §13.8).
- Spec rows checked and matching §9.2: strings (11), slots, clue counts/labels/clauses, profiles and Courier
  `parts`, solution, every route and `closedBy`, `onEarn`, the favour (gate, room, item, reward, backfire,
  debriefLine), verdicts/closeHint/closeRoute, costly stakes, Venn's `lose_ally`, escalation 2 and 3,
  `onClose` (warden on `deduction_wrong_calls >= 1`, `a_case_closed`), the altar confirm, `t_a_thrown_out_end`
  on `a_got_out`, the credits (10 parity lines, 4 role key lines, warden, got-out, ritual), conclusion
  header, ticker, closingLine verbatim, witnesses' budget (3 answered, wary at -30, kind word to -10 for the
  fourth), KO-immune witnesses, hidden foes.

### Blockers

None.

### Major

**KA-R1-1 (major). The forum posts show no handle, so S16 is not experienced.**
`scenario.json.erb:682`, `:684`, `:686` give each `kind: "post"` a `name` ("antiquarius", "harbourlights").
The osint browser never reads `name` on a post: it shows a poster only from `author`, a `social.people` id
(`osint-browser-minigame.js:663-667`, `:832`, `:861`). So the page shows three unattributed posts, a note
about "antiquarius", and two "Signed" fields; nothing ties the Codex post or the bindings post to the shared
handle, and the "one handle, two people" point (sign-off S16, the forum post A) is lost. The validator does
not flag the dead field either.
*Fix:* make the handle visible on each post, e.g. a `field` block per post "Posted by: antiquarius" (no
fact), or prefix the post text with the handle; keep the grant on `post_codex_sig`. Optionally report
`name` on a `post` block as an unknown field to the osint lint owner.

**KA-R1-2 (major). HaX's hub still offers the key choice after the case is closed, and it can write a false
credits line.** `ink/ded_a_handler.ink:27` gates `[About the key]` on `a_key_sighted`, an empty Okafor verdict
and an empty `a_key_choice`, but not on `not deduction_closed`. After "Go in", the story runs
`after_close -> hub_wait -> hub` (`:58`, `:72-74`, `:32-34`), and a reopen restores at those hub choices
(`phone-chat-minigame.js:687-700`, `:1199-1204`). Path: the camera fires the key message, the player closes
the thread without choosing, later closes through "Go in", reopens HaX: "About the key" -> "Confront her now"
sets `a_key_choice = "confront"` (a declared global) while the verdict lands after the close; the credits
then show "You faced the keyholder down in the hall." next to "Ifeoma Okafor walked free.".
*Fix:* open `hub` with `{ deduction_closed: -> after_close }` (fixture B's handler does this at every resting
knot, `ded_b_security_manager.ink:16-21`), make `after_close` a resting knot with its own line and
`#exit_conversation` that diverts to itself rather than to `hub_wait`, and add `not deduction_closed` to the
key choice. Add a `{ start > 1: -> hub }` guard to `start` as B does.

**KA-R1-3 (major). The badge log's "non-suspect" anomaly points at Marsh.** `scenario.json.erb:522-541`:
STAFF 07 swipes the ARCHIVE and the GARDEN in the same minute, and `threatIntel` is about the GARDEN door.
Marsh is the only guest in the garden (`:520`) and the only guest who is staff (assistant librarian,
`:634`), so "a staff badge used at the garden" is an off-board lead to a guilty suspect, shipped at load in
`minigameData`. §9.2 asks for an anomaly that completes the log "without singling out a guest", and §7.1
says the board decides guilt. (It also reads oddly that a member of staff has a row in a visitor log.)
*Fix:* put both STAFF 07 swipes on doors no guest used (for example KITCHEN and FRONT DESK) and move
`threatIntel` to one of them; optionally retitle the log "badge log" so Marsh's row is not odd.

### Minor

**KA-R1-4 (minor). A failed verdict call gives a guilty suspect the wrong-call line.** Every `accused` knot is
`{ outcome == "right_guilty": ... - else: <wrong arm> }` (`ded_a_okafor.ink:46-50`; same in venn `:60-64`,
marsh `:65-69`, ishikawa `:45-49`, delacroix `:46-50`). If the server is unreachable the outcome stays `""`
and Okafor or Marsh says "You've got it wrong." `README_ink_best_practices.md` "Deduction Tags" asks for a
reaction that reads well with an empty variable. *Fix:* three arms: `right_guilty`, `wrong_guilty`, and a
neutral `else` (the shared "We're done here." alone).

**KA-R1-5 (minor). After "Get out", HaX tells the player to go and end the evening, then to keep a drink in
hand.** `ded_a_handler.ink:66-67` -> `after_close` (`:73`) "Finish it, then go and end the evening." ->
`hub_wait` (`:33`) "Stay sharp, and keep your drink in your hand..." The thrown-out ending is automatic
(`t_a_thrown_out_end`), and the drink line also follows "Go in". *Fix:* with KA-R1-2's terminal
`after_close`, one closing line that fits both exits (e.g. read `a_got_out` for the exit wording, a neutral
global), and no `hub_wait` after the close.

**KA-R1-6 (minor). The backfire hint reuses the glass hint's title.** `scenario.json.erb:931` titles "That phone
just lit up. Who did she message?" "A word at the bar", the same as `t_a_glass_smudged` (`:221`). Nothing
about it happens at the bar. *Fix:* its own title in the lodge's voice, e.g. "Across the hall".

**KA-R1-7 (minor). Marsh's reward promises a thing that is not there.** "the bar staff keep a spare
cloakroom ticket under the till" (`scenario.json.erb:839`, `ded_a_marsh.ink:48`) reads as an object or a new
route; there is no till object and the player has already been in the cloakroom. A student may go looking.
*Fix:* a tip that is plainly flavour or already true and checkable (e.g. that the intern set up the badge
reader himself, or that the sanctum opens only for the host's guests), still with no clue fact.

**KA-R1-8 (minor). Marsh asks for her phone when the player already holds it.** In the H+F order (phone
first, then the glass) `ask_favour` says "My phone is on a hook in the cloakroom" (`ded_a_marsh.ink:42-43`).
*Fix:* `{ has_marsh_phone: Imogen Marsh: Is that my phone? ... | ... }` variant, same reward wording.

**KA-R1-9 (minor). "the brass key on the archive feed".** `ded_a_handler.ink:37`: the monitor stands in the
archive but shows the lecture hall (`scenario.json.erb:557`; §9.2 "places her nowhere else"). *Fix:* "on
the lecture hall feed".

**KA-R1-10 (minor, tone parity).** Okafor's guarded small-talk line is the only one that hides something
("Don't ask what I'm writing, though.", `ded_a_okafor.ink:29`); the other four guarded lines are quirks
(draught, shelf marks, the last bus, colds). The guilty guest gets the most secretive line. Her notebook is
on the board, so §7.1's "resolve it" rule holds; this is register only. *Fix:* give her a quirk of the same
weight, or give one innocent a matching "don't ask" line.

**KA-R1-11 (minor, flow).** After "Go in" nothing says where the altar is, and a player who closes from the
hall before the cloakroom must still find the archive code (`after_close`, `ded_a_handler.ink:73`). The
sanctum sign "ask your host" (`scenario.json.erb:578`) is ambiguous: HaX is not the host, and the intern
reads as one. *Fix:* `after_close`: "The sanctum is through the archive. The altar ends it."; sign along the
lines of "Sanctum. Opened by arrangement only."

**KA-R1-12 (minor, flow).** The badge log only grants the passes once the anomaly is flagged, but nothing in
the room says so; a player who reads the rows sees the doors yet the board stays hidden
(`scenario.json.erb:511`). *Fix:* observations along the lines of "Tonight's door swipes. One of them doesn't
add up."

**KA-R1-13 (minor, credits).** "You watched the keyholder before you moved." (`scenario.json.erb:70`) shows
after "Leave her be" even if the player never named anyone, beside "Ifeoma Okafor walked free.". *Fix:*
"You chose to watch the keyholder first." (still the role, still read only from `a_key_choice`).

**KA-R1-14 (minor, verify).** The coats' `textVariants` (`scenario.json.erb:457-459`, `:468-470`) read only
`a_lodge_suspicious`; if a coat taken before a wrong call is re-read from the inventory after it, it would
say the pockets were turned out while its cell is on the board. I did not confirm whether a held note
re-resolves `textVariants`. *Fix if so:* `globalVars.a_lodge_suspicious && !globalVars.se_intel_a_venn_carry_1`
(and the Ishikawa equivalent); both globals are neutral.

**KA-R1-15 (minor, fun and flavour).** The evening reads as cosy comedy (sherry, canapés, cheese, toilets)
until the four foe lines and the altar; the cosmic-horror half is thin where the player spends most time.
The five suspect hubs are also identical in shape (one small-talk topic, then accuse), so after two guests a
student learns suspects are never worth talking to. *Fix:* one eerie beat per witness tell or room
observation (the portraits, the Codex case, the garden at night), and a second flavour topic per guest,
the same for all five as Venn's `lectures` is for her (parity: give each guest one).

### Walks (hand check, not re-simulated)

- Careful (as the brief advises, no favour): hall (witnesses, glass, laptop) 0 decided; cloakroom by lockpick,
  coats clear Venn and Ishikawa, "Count what's left."; archive by the note; log, desk, camera: Delacroix clear,
  Okafor guilty (key choice), Marsh guilty by the last carry cell (the nudge's "Check the counts."). Sound.
- Careful with the favour: the pigeonhole on Okafor before the archive; the lookout as the cost. Sound.
- Hasty, stop at the first guilty: Marsh at two marked looks likeliest in the hall; "reveal now" says Right,
  and closing then meets the acolyte; the debrief's closingLine explains it. As §9.2 intends.
- Lost lift: the hint names the bar staff; the wary line says "Ask me nicely"; the kind word funds the fourth
  topic. Sound.

## Counts

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 3 |
| Minor | 12 |
| **Total** | **15** |

## Round 1 outcomes (P10-K-A)

All 15 fixed, in `P10-K-A: review R1 fixes` (two commits). Knot names, tags, cell ids and global names unchanged;
new knots/stitches only: `ded_a_handler` `hub.choices`, `after_close.rest`, `signing_off`, label `thrown_out.get_out`;
suspects `okafor.codex`, `delacroix.strange_sale`, `marsh.oddest`, `ishikawa.thesis`.

- **KA-R1-1** Posts carry `author` (new `social.people` ids `a_handle_antiquarius`, `a_handle_harbourlights`, shown by
  `osint-browser-minigame.js:663-667`); the handle note now says a post is only as sure as its signature (S16).
- **KA-R1-2** `hub` opens with a `deduction_closed` guard, the key choice also reads `not deduction_closed`, `start`
  has `{ start > 1: -> hub }`, and `after_close` is a resting knot (`rest` -> "Signing off." -> `signing_off`, back to
  `after_close.rest`) with no outcome-changing choice.
- **KA-R1-3** STAFF 07 now swipes FRONT DESK and CELLAR (no guest is tied to either); `threatIntel` on the cellar door;
  log title "BADGE LOG".
- **KA-R1-4** Every `accused` has three arms: `right_guilty`, `wrong_guilty`, and the neutral else (only "We're done here.").
- **KA-R1-5** `after_close` reads `thrown_out.get_out` (ink visit label, so no race with `#set_global`) for the exit
  wording; no `hub_wait` after the close.
- **KA-R1-6** Backfire hint titled "Across the hall". **KA-R1-7** Marsh's reward (`a_marsh_tip`) is now true and
  checkable: the sanctum door takes no key, it opens by arrangement; label "Marsh: a tip about the sanctum".
- **KA-R1-8** `ask_favour` has a `has_marsh_phone` variant. **KA-R1-9** "lecture hall feed". **KA-R1-10** Okafor's guarded
  line is a jet-lag quirk. **KA-R1-11** `after_close` names the archive and the altar; sign "Sanctum. Opened by
  arrangement only." **KA-R1-12** Log observations "One of them doesn't add up: flag it."
- **KA-R1-13** Credits "You chose to watch the keyholder first." **KA-R1-14** Confirmed: text resolves at read time
  (`resolveObjectField`), so the coat variants now also read `!globalVars.se_intel_a_{venn,ishikawa}_carry_1`.
- **KA-R1-15** Texture: Codex case in the hall and a sealed shelf in the archive (flavour bookcases, no grants), locker,
  camera, witness tells, HaX's sign-off, closing card. Each guest has one flavour topic (Venn's `lectures` was the
  model); two of them (Okafor, guilty; Delacroix, innocent) have a two-choice follow-up, so shape does not track guilt.
  Helper mechanics are the plan's: Venn (innocent) gives the code, Marsh (guilty) asks a favour.

Proof: validator `--strict-social --no-graph` 0 errors, the same 4 expected warnings; dialoguelint "Totals by rule: none";
inkcheck clean at `start` for all 8 stories (HaX also with key sighted + thrown out, and closed; Marsh with carry + phone);
loopcheck clean on every hub, HaX `after_close`, witnesses wary; door alignment OK. Blind Sonnet read (no truth):
guesses Okafor 40, Venn 30, Marsh 35, Ishikawa 35, Delacroix 55; it flagged two Delacroix follow-up lines as
sinister (innocent read as guilty) and they were rewritten as comedy; no line over 30 words.
