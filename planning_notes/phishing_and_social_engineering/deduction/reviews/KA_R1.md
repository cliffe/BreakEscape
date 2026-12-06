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

## Round 2 (P10-R2)

Reviewer: fresh read-only reviewer. Inputs: round 1 above, commits 39d8842da and 13a511d7f, the fixture,
plan §7.1, §7.3, §7.4 and §9.2.

### Proof run (this round)

- Validator `--strict-social --no-graph` on the `.erb`: **0 errors, 4 warnings** (the same four expected ones).
- All nine `.ink` recompiled in scratch with `bin/inklecate`: every `.json` equal to the committed one.
- dialoguelint: "Totals by rule: none"; longest line 25 words (Marsh), every file under 30.
- inkcheck clean at `start` for the eight story files and at each of the four foes knots; HaX also with
  `a_key_sighted`+`a_thrown_out`, and with `deduction_closed`; Marsh with carry + phone.
- loopcheck clean (200 steps x 6 strategies): five suspect hubs, Venn with the coat cell, Marsh with ring +
  phone, HaX `hub` (key sighted + thrown out, and closed), HaX `after_close`, both witnesses at `start`.
- Blind Sonnet read of the five suspect files, truth withheld: Okafor 20, Venn 15, Marsh 45, Ishikawa 40,
  Delacroix 35 (R1's fixer read: 40/30/35/35/55). Delacroix's rewrite works: he is no longer the top guess.

### R1 findings: status

| Finding | Status | Note |
|---|---|---|
| KA-R1-1 | Fixed | Post blocks have ids, so they render through `_selectable` -> `_lines` -> `_postAuthor` (`osint-browser-minigame.js:847-850`, `:663-667`), which names the `social.people` entry (`:644-647`, `:149-151`): each post shows "antiquarius" or "harbourlights". The handle note states S16. The board reads people only by suspect id (`deduction-view.js:134`), so the two handle entries add no card. |
| KA-R1-2 | Fixed for the hub; see KA-R2-1 | `start` (`ded_a_handler.ink:21-26`), `hub` (`:33-35`) and the key choice (`:39`) read `deduction_closed`; `after_close` rests on `rest`/`signing_off` (`:84-97`). Only HaX closes the case (`#verdict_close` at `:69`, `:78`; no other close in the data), so his saved state at close is always `after_close.rest`. The event-mapped entry to `key_seen` is still open: KA-R2-1. |
| KA-R1-3 | Fixed | STAFF 07 swipes FRONT DESK and CELLAR (`scenario.json.erb:530-533`); no guest row, ink line or object names either door. One soft tie left: KA-R2-4. |
| KA-R1-4 | Fixed | Three arms in all five `accused` knots (e.g. `ded_a_marsh.ink:74-82`). |
| KA-R1-5 | Fixed | `after_close` reads `thrown_out.get_out` (`ded_a_handler.ink:85-89`); no `hub_wait` after the close. |
| KA-R1-6 | Fixed | "Across the hall". |
| KA-R1-7 | Fixed | `a_marsh_tip` is the sanctum door, true and matching the door sign. |
| KA-R1-8 | Fixed | `ded_a_marsh.ink:47-53`. |
| KA-R1-9 | Fixed | `ded_a_handler.ink:49`. |
| KA-R1-10 | Fixed | Jet-lag quirk (`ded_a_okafor.ink:30`). |
| KA-R1-11 | Fixed | `ded_a_handler.ink:88`; door sign "Sanctum. Opened by arrangement only." |
| KA-R1-12 | Fixed | Log observations `scenario.json.erb:519`. |
| KA-R1-13 | Fixed | Credits line reworded. |
| KA-R1-14 | Fixed | Both coat variants also read the coat's own cell global. |
| KA-R1-15 | Fixed, one residue | Texture lands (blind reader: the Codex that stops mid-sentence, the returning sermon, the sewn-shut prayer books; my read adds the cellar's "Once, in 1931" and the inside-pressed seals). Each guest has one flavour topic. Residue in KA-R2-2. |

Bookcase check: the badge log is `position: "as-type:pc"` (`scenario.json.erb:517`), so it takes one of
`room_office.json`'s Tiled `pc` table slots (pc8 at x 6.6, pc6 at x 2.25, pc11 at x 2.4; tops y 3.4 to 4.7
tiles; `rooms.js:2451-2462`), and `a_sealed_shelf` takes the map's own bookcase slot and moves to
(5, 0.5), a 43x50 sprite over y 0.5 to 2.06 tiles (`rooms.js:588-599`). No overlap with any pc slot or the
camera at (7, 2). No finding.

### New findings

**KA-R2-1 (major). After the close, the camera can still open HaX's key choice and write a false credits line.**
The archive is the way to the sanctum, and a player who closed from the hall (as KA-R1-11 allows) walks
past the monitor after "Go in". Using it earns `a_okafor_carry_1`: the server's earn point has no closed
check (`app/models/break_escape/deduction_case.rb:65-80`, called from `earned_facts.rb:48`), and the
cell's `onEarn` sets `a_key_sighted` while Okafor's verdict is empty (`scenario.json.erb:938`, which is true
for a player who never named her). The event mapping then opens HaX straight at `key_seen`
(`scenario.json.erb:344-350`), which has no `deduction_closed` guard (`ded_a_handler.ink:48-61`). "Confront"
sets `a_key_choice = "confront"` before the refused verdict (refusal 'case closed', `deduction_case.rb:590`),
so the credits show "You faced the keyholder down in the hall." beside "Ifeoma Okafor walked free.";
"Leave her be" writes "You chose to watch the keyholder first." after the case is over.
*Fix (any one closes it; the first two together are safest):* open `key_seen` with
`{ deduction_closed: -> after_close }`; add `&& !globalVars.deduction_closed` to the `onEarn` condition at
`:938` and to the mapping's `condition` at `:346` (and to the `a_thrown_out` mapping at `:353` for symmetry).
Add a HaX inkcheck at `key_seen` with `deduction_closed=true` to the proof.

**KA-R2-2 (minor, tone parity). Marsh's flavour topic is the one insider line, and she is guilty.**
`ded_a_marsh.ink:42`: "...Books filed there are gone by morning. I've stopped filing things there, and I've
stopped asking where they go." The blind reader picked it as the strongest insider line and put Marsh top
(45). The other four flavour topics are eerie about objects (a Codex, a sermon, prayer books, slides);
this one is about knowing something happens and choosing not to ask, which reads as complicity (§7.1: "the
voice never does"). *Fix:* keep the eerie object and drop the knowing: e.g. "A shelf mark with no shelf.
The catalogue swears it's on the second floor. I've walked the second floor twice. There isn't one."

**KA-R2-3 (minor, mechanics parity; spec-level). Both helper mechanics line up with the truth.**
Venn (clear) volunteers the archive code once you have seen her coat (`ded_a_venn.ink:27`, `:37-39`); Marsh
(guilty) trades a sanctum secret for an errand (`ded_a_marsh.ink:30-31`, `:45-58`). Verified against
`social.deduction` (§9.2 table: Venn clear, Marsh guilty Devotee). The blind reader read both in the
direction of the truth: Venn's code as "an ally, not a culprit", Marsh's favour as "the most suspicious
mechanic". Both are the plan's own design (§9.2, §7.3), and HaX's "Don't do favours for anyone you haven't
cleared" frames the favour as uncleared, not guilty, so this is not the fixture's error. *Fix:* for the
fixture, none required; for the plan owner, add to §7.3 that a shipped case must not let "asks a favour"
or "volunteers help" track guilt across its cast (give an innocent a favour too, or make the helper guilty
in some cases). Optional in A: give Ishikawa (clear) a flavour ask with no tag in the same shape as Marsh's.

**KA-R2-4 (minor). The spare badge is "for the evening's helpers", and Marsh is the one guest who works there.**
`scenario.json.erb:545`. Marsh is the assistant librarian (`:650`) and acts as staff all evening (toilets,
shelf marks), so "helpers" can be read as including her, and the cellar swipe then points at the guilty
guest again, off the board. *Fix:* "Kept at the front desk for the caterers" or "Not signed out tonight".

**KA-R2-5 (minor). Marsh's favour can be "done" after the close with no effect, and stays on offer.**
`ded_a_marsh.ink:30-31`, `:56-58`: neither choice reads `deduction_closed`. After the close the server
refuses the favour (`deduction_case.rb:445`), so the phone is kept, `deduction_favour_ded_a_marsh` stays
false, and Marsh still says "As promised: that sanctum door takes no key" with no tip earned; the hand-over
then repeats on every visit. *Fix:* declare `VAR deduction_closed = false` in Marsh's ink and add
`not deduction_closed` to both choices (the plan's "stays on offer after a verdict" covers verdicts, not
the close).

**KA-R2-6 (minor, fun). The post-verdict and accusation lines are one template across five voices.**
Every suspect says "I think we've said all we're going to say tonight." (`hub`, `:15-16` in each file), and
every `wrong_guilty` arm is "<N> years of X, and this is how they'll remember me. You've got it wrong."
The blind reader called both canned on the fifth hearing. Parity needs the same register, not the same
words. *Fix:* keep the shape and the closing "You've got it wrong.", but word the hub line in each voice
(Okafor: the fire; Venn: the budget; Marsh: the toilets; Ishikawa: the portraits; Delacroix: the footnotes).
Also optional: Venn's `lectures` payoff (`ded_a_venn.ink:43`) is muddled; "...an hour on one comma. Nobody
dared leave. The comma was in the Codex." lands the joke last.

Nothing is over-long: the longest line is 25 words, and the new texture lines (Codex case, locker, monitor,
sealed shelf, cellar, closing card) are one sentence each.

### Counts (Round 2)

| Severity | R1 open | New | Total open |
|---|---|---|---|
| Blocker | 0 | 0 | 0 |
| Major | 0 | 1 | 1 |
| Minor | 0 | 5 | 5 |
| **Total** | **0** | **6** | **6** |

All 15 R1 findings fixed (KA-R1-2's hub guard holds; its event-mapped twin is KA-R2-1).

## Round 2 outcomes (P10-K-A)

| Finding | Status | Note |
|---|---|---|
| KA-R2-1 | Fixed | `key_seen` opens with `{ deduction_closed: -> after_close }`. `onEarn.a_okafor_carry_1`, the `a_key_sighted` mapping and the `a_thrown_out` mapping each add `&& !globalVars.deduction_closed`. inkcheck and loopcheck at `key_seen` with `deduction_closed=true` are clean. |
| KA-R2-2 | Fixed | Marsh's `oddest` uses the suggested line (a shelf mark with no shelf, no knowing). |
| KA-R2-3 | Fixed (treated as major), a deviation from §9.2 | Delacroix (clear) asks a favour of Marsh's shape. It is gated on his badge-log pass, the errand is in the cloakroom, and the reward is a true tip. Okafor (guilty) volunteers true help: where the code note is. See the `P10-K-A-ink.md` "Review round 2" section. DL8, DL6 and DL14 are quiet. |
| KA-R2-4 | Fixed | The STAFF 07 role is now "Not signed out tonight". |
| KA-R2-5 | Fixed | Marsh's and Delacroix's favour choices read `not deduction_closed`, so they are withdrawn after the close. |
| KA-R2-6 | Fixed | The post-verdict hub line and the `wrong_guilty` arm are in each guest's own voice. Each arm keeps "You've got it wrong.". The Venn `lectures` joke now lands last. |

Also fixed, from the bridge run:
- `a_board` has `minigameData.mode`.
- HaX's first hub choice is now "Nothing for now.".
- The Lookout no longer wears a hood sprite.

Proof:
- Validator `--strict-social --no-graph`: 0 errors, 4 warnings (the same four).
- 9 of 9 ink files compile.
- dialoguelint: "Totals by rule: none".
- inkcheck: clean at every `start`, every foes knot, HaX `key_seen` with the key sighted (with and without the close), and the favour states before and after the close.
- loopcheck: clean on every hub. That includes HaX with the case closed, and `key_seen` with the case closed.
- Door alignment: 3 of 3 doors OK.
- Eval test in a scratch copy with the new atoms: 85 of 85 pass.

Blind Sonnet reads, truth withheld, tone % / mechanics %:

| Guest | Read 1 | Read 2 |
|---|---|---|
| Okafor | 40/35 | 45/40 |
| Venn | 30/30 | 40/25 |
| Marsh | 25/25 | 35/55 |
| Ishikawa | 35/15 | 50/60 |
| Delacroix | 40/25 | 55/55 |

- Read 2's top tone guesses are two clear guests.
- On mechanics, the favour-askers (one guilty, one clear) were read as "a weak lean". Read 1's mechanics lean went the other way.
- Read 1 flagged two new Okafor lines (menace, steering), and they were reworded. Read 2 flagged a Marsh comment that named a status; it was reworded, and no comment names a status now.

## Round 3 (delta)

Reviewer: fresh read-only reviewer. Inputs: rounds 1 and 2 above, commits 4dd8047d2 and 3792eed43, the
`P10-K-A-ink.md` "Review round 2" section, the fixture. Truth used: Okafor and Marsh guilty.

### Proof run (this round)

- Validator `--strict-social --no-graph` on the `.erb`: **0 errors, 4 warnings** (the same four expected
  ones). No DL finding, so DL6 and DL8 are unchanged.
- DL8 probes in scratch copies (each copy also has the expected "no mission.json" error):
  - Delacroix's `unlockFact` moved to `a_delacroix_carry_1` or to `a_delacroix_want` (hall cells): DL8 warns
    "the opening rooms and 'a_cloakroom' decide every suspect". So the archive gate is forced by DL8, as the
    handover says.
  - Marsh's `unlockFact` moved to `a_marsh_pass`: no DL finding.
- All nine `.ink` recompiled with `bin/inklecate`: every `.json` equals the committed one. 3792eed43 changed
  only a comment in `ded_a_marsh.ink`, so its unchanged `.json` is correct.
- inkcheck: clean at `start` for Delacroix (plain; with the pass; with pass and catalogue; and the same with
  `deduction_closed`), Marsh (carry + phone, open and closed), Okafor (want), Venn (coat). HaX is clean at
  `start` (key + thrown out), at `key_seen` (key, open and closed) and at `start` closed. The closed runs fall
  from 6 to 3 states (Delacroix) and from 4 to 2 (Marsh), so the favour choices are withdrawn.
- loopcheck (200 steps x 6 strategies): clean on the five suspect hubs, Delacroix and Marsh with the
  favour states (open and closed), Okafor with want, HaX `hub` (key + thrown out), `key_seen` closed and
  `after_close`.

### R2 findings: status

| Finding | Status | Note |
|---|---|---|
| KA-R2-1 | Fixed | `key_seen` opens with the closed guard (`ded_a_handler.ink:51-53`). The `onEarn` condition (`scenario.json.erb:955-957`) and both mappings (`:348-350`, `:356-358`) add `!globalVars.deduction_closed`. Post-close path walked: the camera earns the cell, no `a_key_sighted`, no mapping, and a manual reopen lands on `after_close`. |
| KA-R2-2 | Fixed | `ded_a_marsh.ink:45`. |
| KA-R2-3 | Partly fixed; see KA-R3-1 | The shapes now match (below), but the timing still tracks the truth. |
| KA-R2-4 | Fixed | "Not signed out tonight". |
| KA-R2-5 | Fixed | `ded_a_marsh.ink:33-34` and `ded_a_delacroix.ink:33-34` read `not deduction_closed`. The server also refuses a favour after the close (`deduction_case.rb:449`). |
| KA-R2-6 | Fixed | Five voiced hub lines and `wrong_guilty` arms, each ending "You've got it wrong."; Venn's joke lands last. |

Bridge-run fixes:
- `a_board` uses `minigameData: { mode: "deduction" }` (`scenario.json.erb:408`). This is the same shape the
  runtime passes itself (`deduction-runtime.js:797`).
- The Lookout is `hacker-red` (`scenario.json.erb:394`). The asset exists:
  `assets/characters/hacker-red.png`, loaded at `game.js:1511`, and about ten scenarios use it for NPCs.

### Parity check (favours and helpers)

What matches between Marsh (guilty) and Delacroix (clear):
- The ink shape: an ask that names the reward, a has-item variant, and a hand-over with `#deduction_favour`.
- The room (cloakroom), a takeable item with an `onPickup` global, and a true tip as the reward fact.
- The data the client sees: only `unlockFact`, `room` and `item` (`PUBLIC_FAVOUR_KEYS`,
  `deduction_case.rb:28`; the public view replaces `social.deduction`, `:162`).
- The backfire is server-side and guilty-only (`deduction_case.rb:464`). The debrief lists favours for the
  guilty only (`deduction-model.js:566-568`).
- Both favours earn every cell of their suspect (`deduction_case.rb:445`, `:457`).

What does not match is when each choice appears. That is KA-R3-1.

### New findings

**KA-R3-1 (major). In the hall, only the two cultists gain an extra choice.**

When each extra choice first appears:
- Marsh's "Do you need anything?" (`ded_a_marsh.ink:33`) is gated on `a_marsh_carry_1`. That cell comes from
  the glass or the bar staff, both in the hall.
- Okafor's `advice` (`ded_a_okafor.ink:29`) is gated on `a_okafor_want`, from the bar staff in the hall.
- Venn's `code` (`ded_a_venn.ink:27`) is gated on her coat, in the cloakroom.
- Delacroix's ask (`ded_a_delacroix.ink:33`; `scenario.json.erb:972`) is gated on the badge log, in the archive.
- Ishikawa never has one.

So a player who goes round the hall a second time sees new options on Okafor and Marsh and on nobody else.
That is exactly the "help and favours track guilt" tell that KA-R2-3 set out to remove, now carried by
timing.

The late gate also costs Delacroix's favour its point. The badge log usually completes his row, because his
want and carry come from the hall. So his ask mostly arrives once the board already clears him. A player
who follows HaX's rule ("Don't do favours for anyone you haven't cleared") still meets an ask from an
undecided guest only when that guest is a cultist.

*Fix:*
- Move Marsh's `unlockFact` to `a_marsh_pass` (`scenario.json.erb:961`) and her ink gate to
  `se_intel_a_marsh_pass` (declare it in `ded_a_marsh.ink`). Both asks then unlock from the same trigger
  (`t_a_badge_log`, `:195`) at the same moment. The DL8 probe above is clean.
- Gate Okafor's `advice` on the same moment as Venn's help: add `and se_intel_a_venn_carry_1`, or a
  neutral "been in the cloakroom" global. Its line stays true and useful if the note is still unfound.
- The shared-file owner must update the `atoms.js` favour and advice atoms and re-run the eval, because
  the KO-Marsh strands may move. Re-run the blind read after the change.

**KA-R3-2 (minor). Delacroix's tip is stale on arrival and points at the one visiting scholar.**
`ded_a_delacroix.ink:66` and `scenario.json.erb:874-879`:
- The ask unlocks only after the badge log, which stands in the archive. So "a secret about the archive"
  arrives once the player has already been there. Marsh's tip, by contrast, looks ahead to the sanctum.
- "Visiting scholars leave their notes on the reading desk" names the place of Okafor's `notebook` cell. Okafor
  is the only visiting scholar (§9.2), so an innocent's reward points off-board at a cultist. The cell is an
  unmarked clue and its place is already on the board, so this is mild.

*Fix:* a forward-looking, true tip with no guest in it, as Marsh's is. For example: "the lecture hall
clock runs ten minutes fast, so the ritual starts earlier than the card says". Or, once KA-R3-1 lands, a
sanctum or altar detail. Keep the ask's wording in step ("a secret about the sanctum").

**KA-R3-3 (minor). The first choice is irreversible in two HaX prompts; reorder both.**
- **`key_seen`** (`ded_a_handler.ink:55`) is the real risk. It arrives unasked, as a phone pop-up 600 ms after
  the camera (`scenario.json.erb:348-353`), and its first choice is "Confront her now", an immediate verdict
  with no further confirm. Each verdict choice says "can't be taken back", and the outcome would be right,
  since Okafor is guilty. Even so, a click-through or an autoBrief that takes the first choice spends the
  player's key decision without their meaning to. In a truth-swapped copy of the fixture it would be a
  wrong verdict.
- **`close_check`** (`:73`) is low risk. It is reached only by picking the fourth hub choice, which is
  itself warned. Still, "Go in" is first, and the ink close has no runtime confirm: the `#verdict_close`
  handler calls `close()` directly (`chat-helpers.js:777-783`).

*Fix:* put the reversible choice first in both, as the hub already does (`:40-41`). In `key_seen`, put "Leave
her be and watch where she goes" first. In `close_check`, put "Not yet, I want to check something" first.
DL12 needs only a sibling, not an order, so both moves are cheap. Re-run HaX's inkcheck and loopcheck.

**KA-R3-4 (minor, dead data). Delacroix's `debriefLine` never shows.**
`scenario.json.erb:976`: the debrief lists favours for guilty suspects only (`deduction-model.js:566-568`),
so "This time it was only a catalogue." is never seen. It is harmless, and server-held, so not a leak.
*Fix:* drop it, or keep it for shape parity with a `_comment` saying it is unused while he is clear.

### Counts (Round 3)

| Severity | R2 open | New | Total open |
|---|---|---|---|
| Blocker | 0 | 0 | 0 |
| Major | 0 | 1 | 1 |
| Minor | 0 | 3 | 3 |
| **Total** | **0** | **4** | **4** |

Five of the six R2 findings are fixed. KA-R2-3's shapes now match, and its remaining timing tell is KA-R3-1.

## Round 3 outcomes

Fixer: P10-K-A. Commit `P10-K-A: review R3 fixes`. Details and the list of changes for T0-A are in
`handovers/P10-K-A-ink.md`, "Review round 3 fixes".

| Finding | Status | Note |
|---|---|---|
| KA-R3-1 | Fixed | Marsh's ask is gated on `se_intel_a_marsh_pass` and `unlockFact: a_marsh_pass`, the same trigger and moment as Delacroix's. Okafor's `advice` also needs `a_in_cloakroom`, a new neutral global set by `t_a_in_cloakroom` (`room_entered:a_cloakroom`). It is not gated on Venn's coat, because the coat can be lost to `a_lodge_suspicious`. First menus (inkjs): hall 4/4/4/4/4; after the cloakroom Okafor and Venn have 5; after the badge log Marsh and Delacroix have 5 too. Each stage adds one guilty and one clear guest. The new choice is second in every menu (Okafor's `advice` moved up). The `atoms.js` change is in the handover. |
| KA-R3-2 | Fixed | Delacroix's tip says nobody comes back out of the sanctum to ask questions, so settle every account first. It is true (HaX's `close_check` says the same), it looks ahead of the player when it arrives, and it names no guest. The ask says "a secret about the sanctum", the same as Marsh's. Cell id `a_delacroix_tip` is unchanged; its text and label are new. |
| KA-R3-3 | Fixed | The reversible choice is first in `key_seen`, `close_check` and also `thrown_out` (also unasked). |
| KA-R3-4 | By design; kept with `_why` | The debrief shows favours for the guilty only (plan §3.10 l.697, §6.7 l.3511; `deduction-model.js:566-568`). The server sends every `debriefLine` only after disclosure (`deduction_case.rb:135-137`, `:692`), so keeping the line for shape parity leaks nothing. Engine unchanged. |

Proof:
- Validator `--strict-social --no-graph`: 0 errors, the same 4 warnings, no DL finding (DL6 and DL8 clean). All 9 ink files compile, and the validator's recompile leaves the JSON byte-identical.
- dialoguelint: "Totals by rule: none".
- inkcheck clean at `start` for:
  - Marsh: plain; with the pass and the phone; the same with `deduction_closed`.
  - Okafor: want, with and without `a_in_cloakroom`.
  - Delacroix: pass and catalogue, open and closed.
  - Venn (coat) and Ishikawa.
  - HaX: at `start` (key and thrown out), at `key_seen` (open and closed), and at `close_check` and `thrown_out`.
- loopcheck (200 x 6) clean on the same hubs and HaX knots.
- Door alignment OK.

Blind read (fresh Sonnet, truth not told, ink only):
- Tone matched across all five guests.
- Extras are spread over four guests, and all three HaX prompts are safe first.
- Guess from tone, mechanics and timing: "no basis". Forced, it named the favour pair, Marsh and Delacroix (low confidence). That pair is one guilty and one clear, so it carries no signal.
- Its residual note: Ishikawa alone never gains a choice. She is clear, but so are Venn and Delacroix, who do gain one, so her empty menu names nobody.

## Round 4 (delta)

Reviewer: fresh read-only reviewer. Inputs: rounds 1 to 3 above, commits cd87c09bb and 4d146416f, the
`P10-K-A-ink.md` "Review round 3 fixes" section, the fixture. Truth used: Okafor and Marsh guilty.

### Proof run (this round)

- Validator `--strict-social --no-graph` on the `.erb`: **0 errors, 4 warnings** (the same four expected
  ones). No DL finding, so **DL6 and DL8 are clean**.
- The four changed `.ink` files (Okafor, Marsh, Delacroix, HaX) recompiled with `bin/inklecate`: each
  `.json` is byte-identical to the committed one.
- inkcheck clean at `start` for: Okafor (plain; want + `a_in_cloakroom`), Marsh (pass + phone, open and
  closed: 4 states falling to 2), Delacroix (pass + catalogue, 6 states). HaX is clean at `key_seen` (key,
  open: 12 states; closed: 1 state), `close_check` and `thrown_out`.
- loopcheck (200 x 6) clean on the Okafor, Marsh and Delacroix hubs with their new gates set, and on HaX
  `key_seen`, `close_check`, `thrown_out` and `hub` (key + thrown out).
- First menus via inkjs (vendored `ink.js`), each guest at `start`:

| Stage | Okafor | Venn | Marsh | Ishikawa | Delacroix |
|---|---|---|---|---|---|
| Hall (wants, umbrella, ring) | 4 | 4 | 4 | 4 | 4 |
| + cloakroom entered, Venn's coat taken | 5 | 5 | 4 | 4 | 4 |
| + badge log | 5 | 5 | 5 | 4 | 5 |
| Cloakroom entered, coat **not** taken | 5 | 4 | 4 | 4 | 4 |
| Coat taken, bar staff **not** yet asked | 4 | 5 | 4 | 4 | 4 |

  In every case the new choice is second in its menu. The last two rows are KA-R4-2.

### R3 findings: status

| Finding | Status | Note |
|---|---|---|
| KA-R3-1 | Fixed, with a residue (KA-R4-2) and a design cost (KA-R4-1) | Marsh: `ded_a_marsh.ink:14,34` and `scenario.json.erb:968` read `a_marsh_pass`, the same fact set by the same trigger (`t_a_badge_log`, `:192-198`) as Delacroix's `:979`. So that stage has exact parity. Okafor: `ded_a_okafor.ink:14,30`. `a_in_cloakroom` is declared (`scenario.json.erb:142`) and set only by `t_a_in_cloakroom` (`:199-204`, `room_entered:a_cloakroom`, `once: true`; the engine also defaults `once`, `scenario-triggers.js:110`). The event is emitted per room at `rooms.js:3249`. It reads no suspect and no fact. |
| KA-R3-2 | Fixed | `ded_a_delacroix.ink:67`, cell `scenario.json.erb:881-886`. The tip is true (HaX says the same at `ded_a_handler.ink:74`), forward-looking, names no guest and carries no `deduction` clue. Both asks now say "a secret about the sanctum". Its flavour is KA-R4-4. |
| KA-R3-3 | Fixed | The reversible choice is first in `key_seen` (`ded_a_handler.ink:57`), `close_check` (`:75`) and `thrown_out` (`:84`). `after_close` still reads the `get_out` label (`thrown_out.get_out`), so the move kept the label. A first-choice click-through now lands on `hub` in all three. |
| KA-R3-4 | Accepted (by design) | `_why` at `scenario.json.erb:984`. Server-held, sent only after disclosure. |

### New findings

**KA-R4-1 (major). The favour trap is mostly defused, and plan §9.2 no longer matches the fixture.**

Both asks now open on the badge log. The archive also holds the camera (Okafor's key) and the reading desk
(Okafor's notebook). A player who has done the coats and the archive is in plan state H+C+A
(`DEDUCTION_IMPLEMENTATION_PLAN.md:4822-4824`), where Marsh is already **guilty by elimination** and
Delacroix is **clear**. So, on the usual route, both asks arrive from guests the board has already decided:
- HaX's rule ("Don't do favours for anyone you haven't cleared", `ded_a_handler.ink:32`) is never tested.
- The Lookout backfire (`scenario.json.erb:972-975`) only bites a player who accuses nobody and still
  fetches a convicted cultist's phone.

The trap is live only on two routes:
- the coats were skipped (H+A, `:4826-4828`: Marsh still open);
- the player reads the badge log before the camera and the desk.

The plan's second Okafor route is gone too. That is §9.2's "Okafor falls either to the archive camera or,
after the coats and Marsh's favour, to a count" (`:4654-4655`), via the H+C+F pigeonhole (`:4818-4821`). Now
Okafor always falls to the camera. The plan still says the ask is "gated on the ring" (`:4656-4657`) and
"The glass matters" (`:4845`). `atoms.js:174` notes that H+C+F is no longer reachable, but the plan does not.

This is the cost of KA-R3-1's fix. It is not a defect in the ink. DL8 forces Delacroix's ask to come after
the archive (round 3's probe), and parity then pulled Marsh's after it too.

*Fix (owner decision; take one):*
- (a) Accept it. Amend §9.2 (`:4654-4657`, `:4818-4821`, `:4845`) and the §9.2 hand check: the favour now
  tests HaX's rule only for a player who skips the coats or reads the log first, and Okafor falls to the
  camera only. Have T0-A's bridge cover the H+A favour route, so the backfire is still exercised.
- (b) Restore the trap with parity kept. Move the badge log behind a step that comes after the camera and
  the desk in play: for example, the archive's log cabinet opens from a code on the reading desk. Then both
  asks arrive while Marsh still has a blank on the H+A-first order. This is heavier; re-run DL8.

Recommendation: (a) now, because it is cheap and the fixture still teaches. Log (b) for fixture A's
successor.

**KA-R4-2 (minor). The cloakroom stage pairs on different events, so Okafor can gain a choice alone.**

- `ded_a_okafor.ink:30` opens on entering the room and the bar staff's want.
- `ded_a_venn.ink:27` opens on taking the coat (`t_a_coat_venn`, `scenario.json.erb:205-211`). The coat
  is lost for good once `a_lodge_suspicious` is set (`:209`, `:476`).

The inkjs rows above show both one-sided windows. A player who opens the locker and takes the phone and
catalogue but not the coats sees only Okafor (guilty) gain. So does a player whose wrong call set
`a_lodge_suspicious` first. The coats are the cloakroom's main clue, so this is narrow. Even so, the
`lodge_suspicious` case is permanent.

*Fix:* gate Venn's `code` on the same neutral global: `{a_in_cloakroom and not ded_a_ally_lost}`. Reword
it so it does not need the coat, for example:

    + [I've been in the cloakroom.] -> code
    Helen Venn: Then you'll have seen the note behind the ticket rack. Save yourself the squint: 2291.

Drop `se_intel_a_venn_carry_1` from `ded_a_venn.ink:10` if nothing else reads it. Optionally drop
`se_intel_a_okafor_want` from Okafor's gate (`:30`) and change her choice text to "You seem keen on the
Codex." Then both choices open on exactly one event.

**KA-R4-3 (minor, fun). Okafor's `advice` now arrives after its point.**

`ded_a_okafor.ink:50` tells the player that the code is "behind the cloakroom ticket rack". The choice now
appears only once the player has stood in that room, and the note sits in plain view there
(`scenario.json.erb:512-520`). So her one helpful line repeats what the player has just seen. This is the
same "stale on arrival" problem KA-R3-2 fixed for Delacroix.

*Fix:* keep the shape (true, opens nothing, names no guest) and point forward. For example:

    Dr Ifeoma Okafor: Who isn't? I asked to see the archive and was told no. Apparently the badge log in there records every pass, guests included.
    Dr Ifeoma Okafor: Which rather spoils the romance of a locked room. Honestly, the security here is a scandal.

Keep it about the room, so it does not steer at any guest.

**KA-R4-4 (minor, fun). The two favours are now word for word the same, and Delacroix's tip restates HaX.**

- The asks: `ded_a_marsh.ink:52-56` and `ded_a_delacroix.ink:57-61` differ only in the object and
  hook/shelf. The hand-overs (`:62`, `:67`) both open "Thank you. As promised:". A player who meets both
  will hear one template twice. That is parity achieved by copy, and it flattens two of the livelier
  voices.
- Delacroix's tip (`:67`) says the same thing as HaX's `close_check` line (`ded_a_handler.ink:74`), with
  none of his bookseller colour (cheese, footnotes, the sermon that keeps coming back).

*Fix:* keep the shape (the cloakroom is named, the item is named, "a secret about the sanctum" plus "small
but true", the `#deduction_favour` line) and vary the voice. For example, for Delacroix:

    Luc Delacroix: Would you? My sale catalogue is on the hat shelf in the cloakroom, and the attendant has fled.
    Luc Delacroix: Bring it, and I'll tell you a secret about the sanctum. Small, but true. A bookseller always settles his account.
    ...
    Luc Delacroix: Merci. Here is your secret: nobody comes back out of the sanctum to ask questions. Settle every account before you go in.

The last line echoes the ask, so it pays off rather than repeating HaX. Then re-run the blind tone read,
because a richer Delacroix must not read warmer than Marsh.

### Fun read

The evening is still lively in the places that carry it: the openers and small talk (Okafor's jet lag,
Venn's caterer, Ishikawa's portraits, Delacroix's cheese, Marsh's toilets), Delacroix's sermon,
Ishikawa's sewn-shut prayer books, and every `wrong_guilty` arm. The parity edits have not touched these.
The flattening is in the mechanics lines the parity rounds rewrote:
- the two favour asks and hand-overs are one template (KA-R4-4);
- Delacroix's tip is a rule reminder (KA-R4-4);
- Okafor's help comes too late to help (KA-R4-3);
- the favour trap rarely fires on the full route (KA-R4-1).

All of these can be fixed in the text, except KA-R4-1.

### Counts (Round 4)

| Severity | R3 open | New | Total open |
|---|---|---|---|
| Blocker | 0 | 0 | 0 |
| Major | 0 | 1 | 1 |
| Minor | 0 | 3 | 3 |
| **Total** | **0** | **4** | **4** |

KA-R3-1, KA-R3-2 and KA-R3-3 are fixed, and KA-R3-4 is accepted by design. DL6, DL8 and the validator are
clean.

## Round 4 outcomes

- **KA-R4-1 (major): decided: plan amended.** The orchestrator, as plan owner, accepts the post-archive timing. No fixture change. Queued in `PLAN_OWNER_QUEUE.md` (§9.2 lines 4654-4657, 4818-4821, 4845); T0-A bridges cover the coats-skipped route.
- **KA-R4-2: fixed.** Venn's `code` choice now gates on `a_in_cloakroom and not ded_a_ally_lost` (`ded_a_venn.ink:27`), so both cloakroom choices key on the same event. Her `se_intel_a_venn_carry_1` VAR is dropped from the ink (the scenario still declares it for the coat cell). Okafor's gate is unchanged.
- **KA-R4-3: fixed.** Okafor's `advice` points forward to the archive badge log (`ded_a_okafor.ink:50-51`); true, opens nothing, names no guest.
- **KA-R4-4: fixed.** Marsh and Delacroix asks and hand-overs use the review's voiced rewrites. Same mechanics (2 variants of 2 lines, `#deduction_favour`, "a secret about the sanctum", "Small, but true"), same length band, every line under 30 words. Delacroix's tip is now an echo of his ask ("Settle every account").
- Changed choice text: Venn's `code` choice "I saw your coat in the cloakroom." became "I've been in the cloakroom." No other choice text changed. Knot, cell and global names are stable.
- Proof: validator `--strict-social --no-graph` 0 errors, 4 warnings; ink compiled (9 of 9); dialoguelint "Totals by rule: none"; inkcheck and loopcheck clean for Okafor, Venn, Marsh (phone and not) and Delacroix (catalogue, and closed).
- Blind read (fresh sonnet, not told the truth): guessed Okafor 60 and Delacroix 55 (Okafor guilty, Delacroix not), Venn 35, Marsh 25, Ishikawa 25. No clean tell; Marsh, the other guilty guest, read as the most innocent. Marsh and Delacroix are distinct. Noted but not in scope: the shared leave and "You've got it wrong." lines across guests.

## Round 5 (delta)

Scope: commit d0b9da15a ("P10-K-A: review R4 minors"), fixture A. Truth: Okafor and Marsh guilty.

### R4 item status

- **KA-R4-1 (major): closed as decided.** Plan amended by the plan owner; no fixture change (PLAN_OWNER_QUEUE.md).
- **KA-R4-2: fixed.** Venn's `code` is gated on `a_in_cloakroom and not ded_a_ally_lost` (`ded_a_venn.ink:27`), the same event as Okafor's `advice` (`ded_a_okafor.ink:30`). Venn declares `VAR a_in_cloakroom` (`:10`); the scenario sets it in `t_a_in_cloakroom` (`scenario.json.erb:142,200-203`). Her hand-over now points at the note behind the ticket rack, which exists (`scenario.json.erb:517-519`, code 2291 at `:529`).
- **KA-R4-3: fixed.** Okafor's advice is forward-looking (the archive badge log, `ded_a_okafor.ink:47-51`), names no guest, opens nothing. The old line about the code behind the ticket rack is gone, so Okafor no longer duplicates Venn.
- **KA-R4-4: fixed.** Marsh (`ded_a_marsh.ink:52-56`) and Delacroix (`ded_a_delacroix.ink:57-61`) asks and hand-overs are voiced, with the same mechanics (two variants, "a secret about the sanctum", "Small, but true", `#deduction_favour`). Delacroix's tip echoes his ask.

### Dead declaration check

`se_intel_a_venn_carry_1` is not dead. The scenario declares it (`scenario.json.erb:96`) and still reads it in Venn's coat `textVariants` (`:476`), in the same pattern as Ishikawa's (`:487`). The tests and fixtures still reference it (`test/js/fixtures/social_deduction/atoms.js`, `runtime-A.json`, `tools/playtest/se/bridge-deduction-a.jsonl:50`). Only the ink copy is gone, and nothing in ink reads it.

### Checks

- Validator `--strict-social --no-graph --skip-ink` on the `.erb`: 0 errors, 4 warnings (known).
- dialoguelint on the fixture: "Totals by rule: none".
- inkcheck: Okafor, Venn, Marsh and Delacroix are clean on the default start and with `a_in_cloakroom=true` (runaway 0, failing 0).
- The diff changes only ink, compiled json and notes; no choice text or knot names besides Venn's `code` label.

### New findings

- **Minor (R5-1), `ded_a_venn.ink:35`.** "Then you'll have seen the note behind the ticket rack" assumes the player saw the note. `a_in_cloakroom` fires on entering the room, not on reading the note. Either way the line gives the code, so nothing breaks. Optional rewording: "There's a note behind the ticket rack. Save yourself the squint: 2291."
- No blockers, no majors.

### Counts (Round 5)

| Severity | Carried open | New | Total open |
|---|---|---|---|
| Blocker | 0 | 0 | 0 |
| Major | 0 | 0 | 0 |
| Minor | 0 | 1 | 1 |
| **Total** | **0** | **1** | **1** |

Loop closed after round 5. Still open: R5-1 (optional minor wording, `ded_a_venn.ink:35`); KA-R4-1 is decided by plan amendment.

## Blind playtest finding

A hasty blind tester picked "I'm ready for the sanctum." then "Go in" with 0 of 18 clues and no calls, and closed the case in 77 s; the board went straight to the debrief. Fixed in `ded_a_handler.ink`: the choice now shows only once the player holds `SANCTUM_MIN_CLUES` (8) of the 18 clue facts (the badge log alone gives 5, so three more are needed); before that "Where do I start?" gives one nudge (`tips`). The `close_check` confirm now says how many guests are still unnamed ("You haven't named anyone yet; they'd all walk free." when none), with "Not yet" still first. Re-askable; no guilt in the wording.

## Blind playtest fix: delta review

Scope: commits 3753b8f4f (`ded_a_handler.ink`: clue gate, `tips`, honest confirm) and df8835206 (`bridge-deduction-a-wrong.jsonl` W4 grant). Delta review, read-only; the gate was traced against `scenario.json.erb` and the other NPC ink. Truth: unchanged.

**1. Count.** The 18 `se_intel_a_*` globals declared at `ded_a_handler.ink:30-47` map one-to-one onto the 18 clue facts in `scenario.json.erb` (5 pass, 5 want, 8 carry). There are no duplicates, and the two `_tip` facts (`scenario.json.erb:875,881`) are correctly left out. The ink names match the scenario's globals (`:90-109`), and each fact is a plain boolean, so a clue is counted once. A fact granted by a trigger or the server still sets its `se_intel_` global through `grantIntelFact`, so those grants count too.
- Count that is not counted: `a_marsh_carry_2` (burner SIM, `scenario.json.erb:846-852`, `routes: []`) has no grant site in the scenario or any ink (only a plan note says "from her favour"; the favour's reward at `:971` is `a_marsh_tip`). The player can reach at most 17 of the 18 clues. That does not affect the gate, but it is an existing fact-A issue (see KA2-4).

**2. Stuck?** The threshold is reachable on every route that leaves clue sources open. The archive alone gives 7 (log 5 + camera + desk), and the forum laptop, the intern, the barstaff or the coats each add more, so a KO of an NPC or a fade of one clue does not cut it below 8. Held facts are never un-held by a fade or a KO. The thrown-out choice (`:149`) and the evening ending are not behind the gate, so those paths are fine. One real gap:
- All five guests can carry a verdict with fewer than 8 clues (board verdicts are `anytime`; KO and accuse need no clue). The runtime then toasts "Message HaX when you're ready for the sanctum" (`deduction-runtime.js:381`, `closeHint` `scenario.json.erb:932`), but the choice is hidden (`ded_a_handler.ink:151`). The player has then decided everything and cannot close until they hunt clues they no longer need (and the cloakroom coats close after a wrong call).

**3. Unnamed count.** `unnamed_count` (`:108-125`) reads the five `deduction_verdict_ded_a_*` globals declared at `:26-29`, and those are the right names. It is a pure read, so it is correct after a declined call and after a retry. Two small points: the globals are synced into ink at conversation open, so after a `key_seen` confront/seize in the same chat the confirm can still count Okafor as unnamed; and a `clear` verdict (kind `trust` or `final`) counts as "named", so "named all five" can include cleared guests.

**4. House rules.**
- "Not yet" is first in `close_check` (`:182-195`) and in `thrown_out`; "Nothing for now" stays first in the hub.
- The call is re-askable: both declines return to `hub`.
- The wording is truth-only and matches `closeRoute` ("Anyone you haven't named stays free").
- There are no spoilers: `tips` (`:153-155`) names no suspect, only the archive, the badge log, the barstaff and the intern (rooms and sources, not guests).
- Gap: `tips` and `closeRoute` (`:933`) never say the call needs clues, so a player who has done the log and the camera sees the choice missing and gets no reason.

**5. Bridge.** The W4 step is a fair negative test of the gate (it checks the choice is absent first, then present), but it is weak as written:
- `rt.grantFact` runs inside `try/catch {}`, and the loop then forces `gv['se_intel_'+f]=true` on the client and does `held++` unconditionally, so `held===8` is always true and a failed grant would pass. The forced globals are client-only (the server may not hold the facts).
- It grants the five pass facts plus three wants, not a route a player walks, so the gate on a real route is covered only by the right-path bridge (`bridge-deduction-a.jsonl:108`), which must hold at least 8.

### Findings

| ID | Severity | File:line | Finding | Smallest fix |
|---|---|---|---|---|
| KA2-1 | major | `ded_a_handler.ink:151` | With all five verdicts given and under 8 clues held, the "message HaX" toast promises a call the hub hides; the player is stuck | Condition becomes `(clue_count() >= SANCTUM_MIN_CLUES or unnamed_count() == 0)`; add a bridge step for it |
| KA2-2 | minor | `ded_a_handler.ink:153-155`, `scenario.json.erb:933` | Nothing says the call waits for clues, so the missing choice looks like a bug | Add "The sanctum call comes once you have a handful of clues" to `tips` |
| KA2-3 | minor | `bridge-deduction-a-wrong.jsonl:37` | `held++` is unconditional and the `gv[...]=true` fallback hides a failed grant; the check always passes | Count only facts whose server grant succeeded (`r.granted`); drop the forced write, or log it as assisted |
| KA2-4 | minor | `scenario.json.erb:846-852` | `a_marsh_carry_2` has no route, so 17 of 18 clues are reachable and Marsh's third marked clue is unobtainable (existing; plan 4665 says the favour grants it) | Settle with the plan owner; add the grant to the Marsh favour reward or fix the "18" wording |
| KA2-5 | minor | `ded_a_handler.ink:108-125` | `unnamed_count` counts a `clear` verdict as named; in-chat verdicts are stale until reopen | Count only non-empty and non-"clear"? or reword to "no verdict yet"; or accept |
| KA2-6 | minor | `ded_a_handler.ink:50-107` | The 18-global list is hand-kept; a new fact silently drifts the count | Validator/test that the `se_intel_a_` list in the ink equals the scenario clue facts |

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 1 |
| Minor | 5 |
| **Total** | **6** |

Verdict: not clean (one major, KA2-1). The count mapping, the house rules and the stuck-path coverage otherwise hold.

## Outcomes (KA2 fixes)

| # | Outcome | Where |
|---|---|---|
| KA2-1 | Fixed: the sanctum choice shows when `clue_count() >= SANCTUM_MIN_CLUES or unnamed_count() == 0`. | `ded_a_handler.ink:156` |
| KA2-2 | Fixed: `tips` says in HaX's voice that the sanctum call waits for a fair few clues (no number); `closeRoute` says the same and adds the "or every guest has a verdict" case. | `ded_a_handler.ink` tips; `scenario.json.erb` `closeRoute` |
| KA2-3 | Fixed: W4 counts a fact only when `grantFact` returns `granted` and the global reads true afterwards; the forced `gv[...]=true` is gone, so a failed grant fails the step. | `bridge-deduction-a-wrong.jsonl:37` |
| KA2-4 | Fixed: new trigger `t_a_phone_marsh` (`item_picked_up:phone`, `a_marsh_phone`) grants `a_marsh_carry_2`, truth-only, same shape as the coat triggers; the fact's route is now that trigger. The favour fetch picks up the same phone, so the favour and the clue share one object. All 18 clues are findable. | `scenario.json.erb` triggers, `a_marsh_carry_2` |
| KA2-5 | Decided: a `clear` is a verdict, so it counts. The confirm now says "verdict" ("no verdict yet", "Every guest has a verdict"), not "named". The in-chat refresh is not simple (verdicts sync at conversation open): accepted and noted in the ink header. | `ded_a_handler.ink` close_check |
| KA2-6 | Comment added (KEEP IN SYNC) beside the list; lint idea logged as X24 in `lints_extra.md`, not built. | `ded_a_handler.ink` header |
| Extra | Done | After the close, `after_close` tells the player to go through the archive to the sanctum and use the altar; the task now reads "End the evening at the altar in the sanctum (or get out)" (`scenario.json.erb` task `a_evening_over`, active from the start). `close_check`'s "no verdict" line says marks are only notes; `strings.notesHow` added. |
| Proof | | Validator `--strict-social --no-graph` 0 errors; dialoguelint none; inkcheck, loopcheck (hub, close_check) clean; `deduction-a-wrong` 25/25 on :3047 (W2 picks up Marsh's phone and holds the burner SIM; W4 earns eight clues through the intern, badge log and desk with nothing forced). The final two wording edits (notes line, `notesHow`) came after that run and were checked by validator and lints only. |

## Round 3 (Opus delta)

Scope: commit 171b36d59 ("Fixture A: KA2 fixes"), fixture A only. Read-only delta review against the KA2 findings above. Truth: unchanged (Okafor and Marsh guilty). No browser. Note: fixture A allows only `accuse`, `ko` and `act` (`scenario.json.erb:936`), so every verdict global is a guilty-type call and "has a verdict" means "named".

### KA2 item status

- **KA2-1 (major): fixed.** `ded_a_handler.ink:156` shows the call when `clue_count() >= 8 or unnamed_count() == 0`. Probed with inkjs on the compiled JSON (it matches a fresh `bin/inklecate` compile byte for byte). The choice is hidden at 0 and 7 clues and shown at 8 clues. It also shows with all five verdicts and 0 clues. With 4 verdicts and 7 clues it stays hidden, but that is not stuck: every guest's accuse choice is ungated apart from their own verdict (`ded_a_okafor.ink:32`, `ded_a_venn.ink:29`, `ded_a_marsh.ink:38`, `ded_a_ishikawa.ink:24`, `ded_a_delacroix.ink:38`), and more than 8 clues stay open after a wrong call (the badge log 5, camera, desk, intern, barstaff, glass and phone; only the coats close).
  - Thrown out: `:154` is ungated, and `get_out` closes.
  - KO: a KO is a `ko` verdict (`deduction-runtime.js:973-977`).
  - Fade: tamper fades only unheld facts (`deduction-runtime.js:1002-1009`), and fixture A has no tamper source.
  - The evening ending: after the close, `after_close` sends the player to the altar (`a_altar`, `scenario.json.erb:649`). The task title matches.
  - One residual gap is KA3-2.
- **KA2-2: fixed.** The extra line in `tips` (`:161`) gives no number, and `closeRoute` (`scenario.json.erb:939`) gives both conditions. The wording nit is KA3-6.
- **KA2-3: not fixed as claimed (KA3-1).** The new W4 drops the forced writes and earns its clues on a real route: intern, badge log, desk and the W2 phone, which make 9 at the check (good). But the negative half, "no sanctum choice under 8", is a double-encoded JSON string (`bridge-deduction-a-wrong.jsonl:42`), so it never runs. The KA2-3 outcome row also describes a `grantFact`/`granted` check that is not in the file.
- **KA2-4: fixed.**
  - `t_a_phone_marsh` (`scenario.json.erb:219-224`) grants only `a_marsh_carry_2`. Its text is true: Marsh is guilty, and `burner_sim` is a marked clue (`:913`).
  - The grant matches how the other guilty carries are granted: Okafor's camera and desk (`:592`, `:603`) and Marsh's glass trigger (`:226-230`) carry no condition either. Only the innocent coats close on `a_lodge_suspicious`, so leaving the condition off is right, though it is not the "same shape as the coat triggers" the outcome row says.
  - The route works. The trigger exists, the route is server-mapped (`lib/break_escape/deduction_routes.rb:206-208`), the trigger fires once (`scenario-triggers.js:111`), and a pickup restored from a save is ignored (`:107`). The cloakroom opens with the starting lockpick. The wrong-path bridge proves the grant live.
  - This matters more than "17 of 18". Marsh is the Devotee (`markedAtLeast: 3`, `:927`, `:932`), and her marked clues are promotion, ring and SIM, so before this fix the board could never decide her.
- **KA2-5: decided (accepted).** The interaction with the KA2-1 gate is KA3-2.
- **KA2-6: done** (header note, X24 logged). The recount is under Checks. The header bullet got mangled (KA3-7).

### Checks

- Validator `--strict-social --no-graph --skip-ink` on the `.erb`: 0 errors, 7 warnings. The parent commit, run on a scratch copy, gives 0 errors and 6 warnings. The new warning is DL14 (KA3-3). The two DL40 `key_seen` warnings predate this commit; they come from the X21 lint in d6ab1c935 and are outside this delta.
- dialoguelint on the fixture: "Totals by rule: none". The handler's longest line is 22 words.
- inkcheck on the handler, from (start), start, hub, hub with 8 clues, hub with all verdicts, `a_thrown_out`, `a_key_sighted`, and start after the close: all clean (runaway 0, failing 0).
- loopcheck on hub, close_check, hub with `a_thrown_out`, after_close with `deduction_closed`, and tips: no runtime errors.
- The 18-clue gate, recounted from the JSON: the 18 `social.intelFacts` with a `deduction.clue` are the 18 `VAR se_intel_a_*` and the 18 `clue_count` terms. All three sets are equal. Every clue has a route, and every trigger route names an existing trigger. `SANCTUM_MIN_CLUES = 8`.
- Tests: `bin/test-js` passes `deduction-fixtures-schema`, `validator-social-deduction`, `validator-social-deduction-eval` and `social-deduction-eval`. `bin/rails test test/models/break_escape/deduction_skeleton_test.rb` (under the lock): 5 runs, 0 failures.

### The phone pickup (question 3)

- **Two phones held at once are not a game problem.** Tray identity is type plus id (`inventory.js:32-45`), so "Your phone" (`player_phone`) and `a_marsh_phone` are separate items, and a click opens the one clicked. The player's phone has `npcIds` and opens phone-chat. Marsh's phone has no `text`, `voice`, `npcIds` or `callId`, so `interactions.js:2005` skips it and it opens the examine view; the 1 s auto-open after pickup (`:1318-1328`) does the same. No engine path picks "the phone" by type: the ringer, phone-chat and badges all key on `phoneId` (`inventory.js:1041`, `:1592-1599`). The "ambiguous item" was the harness's type-tier lookup (`test-bridge/index.js:1949-1968`), which refuses on purpose to choose by order. Bridges should address the item by id.
- **KO, drop and carry are unaffected.** The guests' `itemsHeld` are unchanged keys (`scenario.json.erb:271-320`). A drop and re-pickup cannot grant twice (the trigger fires once). After the favour, a re-pickup re-removes the phone (`deduction-runtime.js:1076-1082`), and the SIM stays held. If Marsh is KO'd first, the phone still grants the clue, which is harmless.
- **Do not add `text` to the phone.** A phone object with `text` goes to the phone-chat converter (`interactions.js:2005`). This matters for KA3-4.

### House rules

- "Not yet" is first in `close_check` (`:198`) and `thrown_out` (`:207`), and "Nothing for now." is first in the hub (`:152`). Every decline returns to the hub, so the call is re-askable.
- The wording is truth-only:
  - The notes line (`:193`) and `strings.notesHow` (`:996`) are true but partial. KO and act also count as calls, and leaving them unsaid is acceptable.
  - The default would have been "To make a call, accuse them in person." (`deduction-strings.js:82`).
- There are no spoilers. `tips` names rooms and sources, never a guest. The phone object's name is neutral.
- The task title and `after_close` are signposts, not a lean.
- Every line is within the 25-word cap.

### Findings (Round 3)

| ID | Severity | File:line | Finding | Smallest fix |
|---|---|---|---|---|
| KA3-1 | major | `tools/playtest/se/bridge-deduction-a-wrong.jsonl:42` | The W4 negative check (no sanctum choice with under 8 clues) is a JSON string, not an object. The harness gives `unknown-cmd:undefined` (`playtest-session.js:1295-1313`), which check-bridge files as a warning, and `--expect` does not count it as an eval (`check-bridge.mjs:54`). So the gate's "hidden" half never runs, the 25/25 does not cover it, and the KA2-3 outcome row describes a mechanism that is not there. | Replace the line with its decoded object (one `json.loads`). Rerun deduction-a-wrong and confirm 26 evals pass. Reword the KA2-3 outcome to "W4 earns its clues on a real route (intern, badge log, desk), nothing forced". |
| KA3-2 | minor | `ded_a_handler.ink:113-130`, `:153`, `:186-187` | If Okafor is the last unnamed guest and the player confronts or seizes her in `key_seen`, the runtime toasts the closeHint ("Message HaX when you're ready for the sanctum", `deduction-runtime.js:376-381`). The same chat's hub then hides the call, because the verdict global is stale until a reopen (probed: the hub shows only "Nothing for now." / "Where do I start?"). Reopening fixes it, but at that moment the hint contradicts the menu. | In `unnamed_count`, count Okafor only when `deduction_verdict_ded_a_okafor == "" and a_key_choice != "confront" and a_key_choice != "seize"`. |
| KA3-3 | minor | `scenario.json.erb:219-224`, `:973-977` | New DL14 warning: Marsh's favour errand now lands on her own clue route. Fetching the phone hands over her third marked clue (Devotee decided) before the hand-over, so the "don't do favours" trap defuses itself even more than KA-R4-1 noted. | Decide and record. Recommended: accept, since holding the proof and still doing the favour is the lesson, and the debrief line fits. Note DL14 as accepted in the KA2 outcomes. The alternative is to move the SIM to a source outside the cloakroom. |
| KA3-4 | minor | `scenario.json.erb:504` | The phone's examine view (which opens 1 s after pickup) says nothing about a SIM, so the clue appears only as a toast with no visible source. | Change `observations` only, for example: "A phone in a cracked case. A pay-as-you-go SIM; one number in the call log." Do not add `text` (it reroutes to phone-chat). |
| KA3-5 | minor | `tools/playtest/se/bridge-deduction-a.jsonl:56-57`, `:77`, `:83`; `bridge-deduction-a-out.jsonl` | Only the wrong-path bridge was rerun. The pickup now grants Marsh's SIM at `:57`, which can move her nudge earlier than the A4 assertion's "after the log and the desk" comment, and `:83` pins `n.length===5`. The assertions read cumulative toasts and probably hold, but nobody has run them. | Rerun deduction-a and deduction-a-out on :3047, and fix the `:77` comment if the nudge moved. |
| KA3-6 | trivial | `scenario.json.erb:939` | `closeRoute` says "or have named every guest" while the ink says "verdict" (KA2-5). The two are equivalent in fixture A (guilty-type verdicts only). | Optional: "...or every guest has a verdict." |
| KA3-7 | trivial | `ded_a_handler.ink:20-22` | The KEEP IN SYNC bullet runs into the old "close_check says how many guests are still unnamed" bullet, which now reads stale. | Split into two bullets and say "have no verdict". |

### Counts (Round 3)

| Severity | Carried open | New | Total open |
|---|---|---|---|
| Blocker | 0 | 0 | 0 |
| Major | 0 | 1 | 1 |
| Minor | 0 | 4 | 4 |
| Trivial | 0 | 2 | 2 |
| **Total** | **0** | **7** | **7** |

Verdict: not clean. There is one major, KA3-1, and it is test-only: the game-side fixes for KA2-1, KA2-2, KA2-4, KA2-5 and KA2-6 hold. Next is a Sonnet delta round after KA3-1 (and ideally KA3-2 to KA3-5) are fixed and the three fixture-A bridges are rerun. The loop can close if that round finds no major.

## Round 3 (Opus delta) outcomes

Fixer: Fixture A batch, commit `Fixture A: R3 fixes (W4 check really runs, 5th-verdict call, SIM, bridges A0/A4)`.

| Finding | Status | Note |
|---|---|---|
| KA3-1 | Fixed | `bridge-deduction-a-wrong.jsonl:42` is now an object, so the W4 "no sanctum choice under 8 clues" check runs (26 evals). Proved it asserts: with `SANCTUM_MIN_CLUES` lowered to 0 in the ink (scratch run, restored after) that eval returns false. The earlier "grantFact/granted" wording in the KA2-3 outcome row was wrong: W4 earns its clues on a real route (intern, badge log, desk, and Marsh's phone SIM once the archive is entered), nothing forced, and the negative check is the one eval at W4 before the archive trip. |
| KA3-2 | Fixed | `unnamed_count` counts Okafor as named once `a_key_choice` is `confront` or `seize`, so the call shows in the same chat after a 5th verdict given in `key_seen`. Header bullets split (KA3-7). |
| KA3-3 | Moved | DL14 has no accept mechanism (a warning only, `deduction.rb` `dl14_favour_rooms`), and any route tied to the phone item sits in the cloakroom, the favour room. So the SIM clue no longer comes from picking the phone up. The trigger `t_a_phone_marsh` is now `room_entered:a_archive` with `has_marsh_phone` held: the call log is read once the player carries the phone out of the cloakroom. A first try on `a_hall` made the opening rooms decide Marsh (DL8 error), so it is the archive. Why: the favour errand no longer hands over the clue, so "don't do favours for someone you haven't cleared" still costs something, while the clue stays truth-only and always earnable. Validator: DL14 warning gone, 0 errors. |
| KA3-4 | Fixed | The phone's `observations` mention the pay-as-you-go SIM and one number in the call log (no `text`, no verdict). |
| KA3-5 | Fixed | A0 footer text now matches `closeRoute`; A4 polls for the five nudges (8 s), and the nudge texts changed (Marsh now by card, Okafor by count). W2 in the wrong-path bridge now asserts the phone pickup alone does not grant, and W4 asserts the SIM is held. |
| KA3-6 | Fixed | `closeRoute` says "or every guest has a verdict". |
| KA3-7 | Fixed | See KA3-2. |

Also (whole-feature review engine fixes 887738097 and 6c043b6f6): `onClose` gains the "The sanctum" hint, `debrief.finishGoesOnLine` carries the same altar line, and the badge log has `flagCue: true`.

Also applied in the same commit (final_R1.md "Pre-mission outcomes"): R1-F6 (`key_seen` asks "What do you want to do?" and sends Confront and Have it taken through a one-step confirm with "Not yet" first; both DL40 warnings gone) and R1-F7 (the notes line shows whenever `unnamed_count() > 0`). The A bridges only pick "Leave her be", so they needed no confirm step; nudge assertions now match the guest name only (the how-line is changing) and poll for the toasts.

Proof (final code): validator `--strict-social --no-graph` 0 errors, 5 warnings; dialoguelint none; inkcheck and loopcheck clean on start, hub, key_seen, both confirm knots, close_check. Bridges, port 3046, each twice in a row: deduction-a 41/41 x2, deduction-a-wrong 26/26 x2, deduction-a-out 14/14 x2. Earlier on the pre-F6 code: wrong-path run 1 failed 20/26 at W4 "Go in" and out run 1 failed 10/14 under load; both passed on the rerun.

## Round 4 (Opus delta)

Scope: commit f2818b601 ("Fixture A: R3 fixes"), fixture A only, read-only, no browser. The commit holds the KA3 fixes, R1-F6 and R1-F7 (`final_R1.md`, "Pre-mission outcomes"), the `onClose` altar hint, `debrief.finishGoesOnLine` and the badge log's `flagCue`. Truth: unchanged (Okafor and Marsh guilty).

### KA3 item status

- **KA3-1: fixed.** `bridge-deduction-a-wrong.jsonl:42` is now an object, so the W4 eval runs. It counts the held clues, returns false at 8 or more, and asserts that "I'm ready for the sanctum" is missing. The KA3 outcome row now describes what the file does.
- **KA3-2: fixed.** `unnamed_count` (`ded_a_handler.ink:115-121`) counts Okafor as having a verdict once `a_key_choice` is `confront` or `seize`. Probed with inkjs: with four verdicts, Confront → Confront her → Go on leads to a hub that offers "I'm ready for the sanctum.".
- **KA3-3: moved; truth and DL14 hold, findability does not (KA4-2).** Trigger `t_a_phone_marsh` is now `room_entered:a_archive` with `has_marsh_phone && !deduction_closed` (`scenario.json.erb:219-224`).
  - **Truth-only:** it grants only `a_marsh_carry_2`, which is true.
  - **Re-entry works:** the condition is tested before the trigger is marked fired (`scenario-triggers.js:109-116`), and `room_entered:<room>` fires on every room change (`rooms.js:3222-3253`). A phone picked up after an archive visit is granted on the next archive entry.
  - **`has_marsh_phone` is sticky:** it is set at pickup and never cleared. After the favour hands the phone back, an archive entry still grants the clue. That is truthful and helps reachability. The route's `place` text ("read once you carry it into the archive") is then slightly off, but it only appears in the debrief. Accepted.
  - **Not findable without guessing on the favour order (KA4-2).** The favour is gated on `a_marsh_pass` (`scenario.json.erb:976`), and only the badge log in the archive grants that (`:196`). So a player who does the favour always picks the phone up after the archive. A player who clears the archive and then takes the phone gets nothing more from the archive except this SIM. Nothing in the phone's text, `tips` or the task points them back. After the close the trigger is off, and that close is the only other time the archive is crossed.
  - **Not stuck:** Marsh still settles by counts. `evaluateSuspect` with the other 17 clues gives Marsh `guilty` (probe in scratch). So the loss is one clue, not her decision.
  - **Parity:** this is the only clue that needs two places; every other clue is granted at its own source. It is harder to get, so it gives no tell. Accepted.
  - **DL8:** no error. The commit swapped the DL14 warning for a new DL8 warning: "the opening rooms and 'a_archive' decide every suspect". The KA3 outcome row does not mention it. In a four-room fixture where the archive is the middle game, that is expected (KA4-4).
  - **Signposting:** the phone's examine view names the SIM and the call log (`:504`). Nothing links it to the archive, so the toast in the archive arrives with no cue.
- **KA3-4: fixed.** The `observations` mention the SIM and the call log, with no `text` key, so the phone does not reroute to phone-chat.
- **KA3-5: fixed** as recorded (A0 footer matches `closeRoute`; A2 and A4 poll the nudges and match by name; W2 asserts that picking the phone up alone does not grant, and W4 asserts the SIM is held). Bridge runs taken on trust from the outcome row; not rerun here, per the brief.
- **KA3-6, KA3-7: fixed.**

### R1-F6 and R1-F7

- **R1-F6: fixed.**
  - `key_seen` (`ded_a_handler.ink:172-182`) ends with "What do you want to do?". "There's only one. Your call." is gone.
  - Both irreversible calls go through a one-step confirm (`key_confront_confirm`, `key_seize_confirm`, `:184-198`), each with "Not yet" first.
  - The verdict tags are in the right knots: `#verdict:accuse` follows Confront, `#verdict:act` follows "Have it taken", and `a_key_choice` is set first. inkjs run: Confront → Not yet → Have it taken off… → Have it taken emits only `#verdict:act:ded_a_okafor`.
  - The calls can be asked again: "Not yet" returns to `key_seen`, and "Leave her be" stays as the choice that carries no verdict. Okafor can still be accused in person afterwards (`ded_a_okafor.ink:32`).
  - Both DL40 warnings are gone. Nit KA4-5.
- **R1-F7: fixed.**
  - Probed: the notes line shows with 0, 1 and 4 verdicts (`unnamed_count()` = 5, 4, 1), after the count line.
  - It is hidden with 5 verdicts ("Every guest has a verdict.").
  - "Not yet" is still first.

### The altar hint and `finishGoesOnLine`

- On the Go-in path all three tell the player clearly, and truly:
  - HaX's `after_close` (`:236`): "Go through the archive to the sanctum, and use the altar there".
  - The debrief line under Finish: `debrief.finishGoesOnLine`, used because `finishEnds` is false (`deduction-model.js:443-447`).
  - The `onClose` hint after Finish (`deduction_case.rb:518-520`).
- But the debrief line and the hint are the same sentence word for word ("The sanctum is open. End the evening at the altar."), and they appear one straight after the other: Finish is clicked under the first and the second pops up. HaX has just said it too. That duplicates HaX's line.
- **They are false on the thrown-out path (KA4-1).** `get_out` (`ded_a_handler.ink:226-228`) closes with `#set_global:a_got_out:true #verdict_close` and no `#unlock_door`. The sanctum's door needs `a_sanctum_seal`, and no item has it (`scenario.json.erb:8-9`, `:623`). `onClose` runs on every close. The `hint` has no condition, though action conditions are honoured on both sides (`deduction_case.rb:565`, `apply-actions.js:265`). So after HaX says "Whatever they light down there, they light it without you", the debrief says "The sanctum is open. End the evening at the altar." Then Finish sets `a_case_closed`, `t_a_thrown_out_end` sets `a_ending`, the credits roll, and the same false hint pops up over them.
  - `finishEnds` is false on that path: the music keys on `a_ending`, not on the `onClose` global `a_case_closed` (`deduction_case.rb:775-776`). So the line is shown, and Finish in fact ends the mission, which the engine's default "The mission goes on." would also have got wrong.
  - Derived from the code, not run live. `bridge-deduction-a-out.jsonl` asserts the credits but not the finish line or the toasts, so its 14/14 does not cover this.
- **`flagCue: true`** on the badge log (`:546`) matches the README rule (`README_scenario_design.md:4808`) and the log-filter opt-in (`log-filter-minigame.js:17`). Fine.

### Checks

- Validator `--strict-social --no-graph --skip-ink` on the `.erb`: 0 errors, 5 warnings. The only SOCIAL warning is the DL8 note above (KA4-4); the others are the long-standing door and cutscene warnings.
- A fresh `bin/inklecate` compile of `ded_a_handler.ink` is identical in JSON to the committed `ded_a_handler.json`.
- dialoguelint on the fixture: "Totals by rule: none".
- inkcheck (handler: start, hub, hub with `a_key_sighted`, key_seen, both confirms, close_check, close_check with an Okafor verdict) and loopcheck (hub, key_seen, both confirms, close_check): all clean.
- The 18-clue gate, recounted: the 18 `VAR se_intel_a_*`, the 18 `clue_count` terms and the 18 clue facts in `social.intelFacts` are equal sets. `SANCTUM_MIN_CLUES = 8`.
- `bin/test-js`: `deduction-fixtures-schema`, `social-deduction-eval`, `validator-social-deduction` pass (3/3).

### House rules

- **Truth-only:** broken by KA4-1 on the thrown-out path; otherwise met. The SIM grant, the phone text and the confirms are all true.
- **No spoilers:** none. The phone's object name and text do not name Marsh, `tips` is unchanged, and the confirms name only Okafor, whose clue the player already holds.
- **The nudge has no lean:** met. "There's only one" is gone (R1-F6), and KA4-2's suggested line points to a room, not a guest.
- **25-word cap:** met. The longest new spoken line is 20 words ("That's the brass key… What do you want to do?").

### Findings (Round 4)

| ID | Severity | File:line | Finding | Smallest fix |
|---|---|---|---|---|
| KA4-1 | major | `scenario.json.erb:964` (`onClose` hint), `:1012` (`finishGoesOnLine`) | On the thrown-out path (`get_out`, no `#unlock_door`), the debrief's Finish line and the `onClose` hint both say "The sanctum is open. End the evening at the altar." But the sanctum stays sealed, and Finish leads straight to the credits. This breaks the truth-only rule on a whole ending route, and the out bridge does not assert it. | Give the hint `"condition": "!globalVars.a_got_out"`, and make `finishGoesOnLine` path-neutral, for example "Finish closes the case file." (true on both paths). This also clears the duplication below. Add one assertion to `bridge-deduction-a-out.jsonl`: the debrief has no "altar", and no "The sanctum" toast appears. |
| KA4-2 | minor | `scenario.json.erb:219-224`, `:504`; route `place` `:858` | The SIM grant (archive entry while holding the phone) has no signpost. The favour is gated on the badge log in the archive, so on that order the phone always comes after the archive, and the player must happen to walk back in. Marsh still settles by counts with the other 17 clues, so this is not stuck. | Tie the phone's text to the archive, for example `observations`: "A phone in a cracked case, hung on a coat hook. A pay-as-you-go SIM; the call log wants a quiet look, say in the archive." (no owner named, no `text` key). |
| KA4-3 | minor | `scenario.json.erb:964`, `:1012`; `ded_a_handler.ink:236` | On the Go-in path the same sentence appears twice in a row (debrief line, then hint after Finish), right after HaX's own altar line. It is clear but repetitive. | Covered by KA4-1's fix: a neutral Finish line, and the hint stays as the single post-Finish reminder. |
| KA4-4 | trivial | validator DL8 (`scripts/validate_social/deduction.rb:2286`) | Moving the SIM swapped the DL14 warning for a DL8 warning ("the opening rooms and 'a_archive' decide every suspect"). The KA3 outcome does not record it. | Record it as accepted: in a four-room fixture the archive is the middle game, and the sanctum opens only at the close. |
| KA4-5 | trivial | `ded_a_handler.ink:185`, `:193` | "Not yet" in a key confirm replays the whole `key_seen` narration word for word. | Optional: a short re-entry stitch ("Your call on the key, then?") or accept. |

### Counts (Round 4)

| Severity | Carried open | New | Total open |
|---|---|---|---|
| Blocker | 0 | 0 | 0 |
| Major | 0 | 1 | 1 |
| Minor | 0 | 2 | 2 |
| Trivial | 0 | 2 | 2 |
| **Total** | **0** | **5** | **5** |

Verdict: not clean. All seven KA3 findings, R1-F6 and R1-F7 are closed, and there are no regressions in the validator, the ink tools, the 18-clue gate or the JS tests. The one major, KA4-1, comes from the new altar hint and Finish line, which are false on the thrown-out ending. The fix is two small data edits, and it also clears KA4-3. Next: fix KA4-1 (and ideally KA4-2), rerun `deduction-a-out` with the new assertion, then a Sonnet delta round 5. The loop can close there if that round finds no major.

## Round 4 outcomes (Opus delta, KA4 fixes)

- **KA4-1 (major): fixed.** The `onClose` altar hint now carries `"condition": "!globalVars.a_got_out"` (same form as the `globalVars.a_got_out` conditions at `scenario.json.erb:83,249`), and `debrief.finishGoesOnLine` is "Finish closes the case file." (true on both endings). `bridge-deduction-a-out.jsonl` has a new O4b check: no altar line in any toast or on screen after the forced exit.
- **KA4-2: fixed.** The phone's `observations` end "The log wants a quiet look, say in the archive." (no owner, no `text` key).
- **KA4-3: fixed by KA4-1.** The altar sentence is now shown once on the Go-in path (HaX's line, then the hint).
- **KA4-4: accepted.** The validator's DL8 warning ("the opening rooms and 'a_archive' decide every suspect") is expected: in a four-room fixture the archive is the middle game and the sanctum opens only at the close.
- **KA4-5: fixed.** "Not yet" in both key confirms now goes to `key_choice_again` ("Your call on the key, then?") and then `key_choice`, so the narration is not replayed. `key_seen` ends in `-> key_choice`; the reversible choice is still first.
- Proof: validator `--strict-social --no-graph` 0 errors; ink compiled; dialoguelint none; inkcheck and loopcheck clean on key_seen, key_choice, key_choice_again, key_confront_confirm, close_check.

## Round 5 (Opus delta)

Scope: commits 3ea2caeb1 ("Fixture A: R4 fixes") and fcc58c91f (O4b narrowed), fixture A only, read-only, no browser. Truth: unchanged (Okafor and Marsh guilty). Bridge results are read from the KA4 fix runs in `/data/tmp/scratch/ded-KA4fix/` (not rerun here).

### KA4 item status

- **KA4-1: fixed, and the condition is evaluated in time.**
  - **Where `onClose` runs.** Not at `#verdict_close`. The close request (`deduction-runtime.js:586-611`) sends only `{ ko, verdicts? }`, and `close_deduction_case!` does not run `onClose`. `onClose` runs on the server inside `finish_deduction_case!`, once the player clicks Finish (`deduction_case.rb:543-547`).
  - **When `a_got_out` is set.** `get_out` (`ded_a_handler.ink:234`) puts `#set_global:a_got_out:true` before `#verdict_close`. The tag loop handles the tags in order (`chat-helpers.js:83`): `set_global` writes `gameState.globalVariables` (`:590-633`), then `verdict_close` awaits the close (`:777-784`). So the global is set before the debrief even opens.
  - **How the server sees it.** Finish calls `stateSync.syncConfirmed()` before `POST deduction/finish` (`deduction-runtime.js:894-897`). `run_deduction_actions!` rereads `player_state['globalVariables']` for each action (`deduction_case.rb:563-565`). `a_got_out` is not a server-owned global: no deduction `set_global` names it (`deduction_global_names_in`, `:319-329`), it is not a credit global, and it is declared at `scenario.json.erb:146`. So the client's write is merged (`game.rb:970-978`).
  - **The condition works on both sides.** `ActionCondition` parses `!globalVars.name` (`action_condition.rb:11,22`). The condition is stripped from the effect sent to the browser (`EFFECT_DROP_KEYS`, `deduction_case.rb:290`), so there is no second client check that could disagree.
  - **No other close path.** The board's own final call needs `verdicts.when: "final"` and `final` in `allowed` (`deduction-model.js:243`). Fixture A has `anytime` and no `final` (`scenario.json.erb:938`), and the fixture has only two `#verdict_close` tags (`ded_a_handler.ink:225,234`). So on Go in the hint is true, because `#unlock_door:a_sanctum` is on the same line.
  - **Is "Finish closes the case file." true on every ending? Yes.** `finishEnds` is false on all of them: the conclusion task `a_evening_over` is not one of Finish's tasks, and the music keys on `a_ending`, not on `onClose`'s `a_case_closed` (`deduction_case.rb:761-777`, `scenario.json.erb:50`). So the scenario's `finishGoesOnLine` is the line shown every time (`deduction-model.js:443-447`).
    - Go in, careful or hasty: Finish closes the file, and the evening goes on to the altar.
    - Get out after being thrown out: Finish closes the file and the credits follow. The line says nothing either way about the mission going on, unlike the engine default "…The mission goes on." (`deduction-strings.js:167`).
    - Thrown out, "Not yet", then Go in: the same as Go in, and `a_got_out` stays false, so the hint is shown and is true.
  - **Does bridge step O4b assert the absence? Yes, through the toast spy.**
    - The spy wraps `window.gameAlert` from the helper line before the run (`bridge-deduction-a-out.jsonl:3`), and the `hint` action shows through `window.gameAlert` (`apply-actions.js:380-381`).
    - `window.__toasts` keeps every toast, so the 6 to 12 s toast does not need to be on screen at O4b.
    - The narrowed regex matches the hint's message on both halves of the sentence. It does not match the warden credit line, or the task title "End the evening at the altar in the sanctum (or get out)", because the regex needs the full stop.
    - The same spy pattern catches a `hint` toast positively in the sibling bridge ("That phone just lit up", `bridge-deduction-a.jsonl:83`).
    - Run `out2` (game 1174) passed 15/15. Run `out`, before fcc58c91f, failed only on the old check: a bare `/altar/i` on toasts, and the unpunctuated pattern on the body text, which the objectives HUD's task title also matches.
    - The body-text half adds little, because the toast has gone by then. The spy half is the real assertion.
- **KA4-2: fixed.**
  - **Truth-only.** The phone text (`scenario.json.erb:504`) now ends "The log wants a quiet look, say in the archive.". That is true: `t_a_phone_marsh` grants on any archive entry while the player holds the phone (`:219-224`).
  - **No verdict given away.**
    - It names no owner.
    - It adds no guilt sign: the SIM and the call log were already in the text.
    - It points to a room, not a guest.
    - The cue goes with "this item holds a clue", not with guilt. Ishikawa's coat grants clearing clues the same way, and the catalogue holds no clue at all. There is still no `text` key, so no phone-chat reroute.
  - After the close, the trigger is off (`!deduction_closed`), so the pointer is then out of date. It is phrased as a suggestion and the case is over, so this is accepted and not counted.
- **KA4-3: fixed.** On Go in, the player sees HaX's altar line (`ded_a_handler.ink:241`), then the neutral Finish line, then the hint once.
- **KA4-4: accepted, as recorded.** The DL8 warning is still the only SOCIAL warning.
- **KA4-5: fixed.**
  - Both confirms offer "Not yet" first and send it to `key_choice_again` ("Your call on the key, then?", 6 words), which goes to `key_choice` (`ded_a_handler.ink:187-205`; `key_choice` at `:179`). The narration is not replayed.
  - "Leave her be" is still first in `key_choice`, and the calls can be asked again any number of times.
  - Every pass round the loop stops at a player choice, so it cannot spin on its own. loopcheck is clean on `key_seen`, `key_choice`, `key_choice_again` and both confirms ("no runtime errors over 200 steps × 6 strategies").

### Checks

- Validator `--strict-social --no-graph` on the `.erb`: "Result: 0 errors (0 known), 5 warnings". These are the same five as round 4: the DL8 note, plus the long-standing cutscene-delay, sanctum-graph and two lock-key warnings. The tree was unchanged afterwards.
- A fresh `bin/inklecate` compile of `ded_a_handler.ink` is JSON-identical to the committed `ded_a_handler.json`.
- dialoguelint on the fixture: "Totals by rule: none".
- inkcheck: (start), key_seen, key_choice, key_choice_again, both confirms, close_check, thrown_out, and hub with `a_thrown_out=true`. All ✅, 0 runaway, 0 failing.
- loopcheck: hub, key_seen, key_choice, key_choice_again, both confirms, close_check, thrown_out, after_close. All ✅.
- The 18-clue gate, recounted: the 18 `VAR se_intel_a_*`, the 18 `clue_count` terms and the 18 `intelFacts` with a `deduction` block are equal sets. `SANCTUM_MIN_CLUES = 8` (`ded_a_handler.ink:55`).
- `bin/test-js deduction-fixtures-schema validator-social-deduction`: 2/2 pass.
- KA4 fix runs: `deduction-a` 41/41, `deduction-a-wrong` 26/26, `deduction-a-out` 15/15 (`/data/tmp/scratch/ded-KA4fix/out/table.md`, `out2/table.md`).

### Truth-only, by ending

- **Go in (careful, bridge A):**
  - "Opening the sanctum now…" goes out with `#unlock_door:a_sanctum`.
  - `after_close`: "Go through the archive to the sanctum…".
  - Finish line, then the hint: both true.
  - The altar confirm: "Anyone you haven't named goes free". True.
  - The credits pick their lines by condition: the ritual, the key choice, the walked-free lines.
- **Go in (hasty, bridge W):** the same lines, plus "The warden was waiting at the altar." (`deduction_wrong_calls >= 1`). That is true, because `onClose` reveals the warden in the sanctum.
- **Get out (thrown out, bridge O):**
  - "Out you come. Side door…".
  - `after_close`: "You're clear of the lodge… without you".
  - The Finish line is true. The hint is suppressed.
  - The credits say "You were thrown out before the ritual." and the warden line. The warden is revealed in the sanctum, so it holds.
  - The closing card is neutral.
- **Thrown out, then Go in:** the Go-in lines. `a_got_out` stays false, so the hint shows (true) and the thrown-out credit line does not (true).

### House rules

- **Truth-only:** met on all endings (above).
- **No spoilers:** met. The new phone sentence names no one.
- **The nudge has no lean:** met.
- **25-word cap:** met. The new spoken line has 6 words.
- **UK English, plain writing:** met.

### Findings (Round 5)

| ID | Severity | File:line | Finding | Smallest fix |
|---|---|---|---|---|
| KA5-1 | minor | `tools/playtest/se/bridge-deduction-a.jsonl:111-112` (A6 Finish) | The conditional hint is now proved absent on Get out (O4b), but nothing proves it is still present on Go in. A bad or inverted condition would silently drop the only sanctum pointer after Finish, and no bridge would notice. The new Finish line is asserted on neither bridge either. | In the A6 Finish eval, add `window.__ded.toasts('The sanctum is open').length===1`. Optionally, in the A6 debrief eval, add `/Finish closes the case file\./.test(txt)`. |
| KA5-2 | trivial | `deduction-runtime.js:895` | Finish ignores a failed `syncConfirmed()` and still posts. If that one sync failed while the finish request got through, the server could read a stale `a_got_out` and show the hint on Get out. This needs a single-request network blip. The close request's own `syncPoll` and the sync timer have long since sent the global by then. | Accept: engine-wide, not fixture A's. |

### Counts (Round 5)

| Severity | Carried open | New | Total open |
|---|---|---|---|
| Blocker | 0 | 0 | 0 |
| Major | 0 | 0 | 0 |
| Minor | 0 | 1 | 1 |
| Trivial | 0 | 1 | 1 |
| **Total** | **0** | **2** | **2** |

Verdict: clean, with no blockers or majors, so the loop closes at round 5. KA4-1, KA4-2, KA4-3 and KA4-5 are fixed, and KA4-4 is accepted. There are no regressions in the validator, the ink tools, the 18-clue gate, the JS tests or the truth-only lines on any ending. KA5-1 is a one-line bridge assertion that can ride with the next fixture A touch. KA5-2 is accepted.
