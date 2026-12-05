# Fixture B review, round 1 (P10-R1 after P10-K-B)

Reviewer: fresh read-only reviewer. Scope: `scenarios/test_social_deduction_b/`, handovers `P10-K-B-data.md`, `P10-K-B-ink.md`, commits `git log --grep='P10-K-B'`. Spec: plan §9.1, §4.9, §7, §8.

## Findings

Proof run by the reviewer (scratch `ded-KBR1/`): validator `--strict-social --skip-ink --no-graph` exit 1
(1 error, 1 warning, no DL or SOCIAL finding); inklecate recompile of all six stories is byte-identical
(parsed JSON) to the committed `.json`; dialoguelint "Totals by rule: none"; inkcheck from `start` on Tomás,
Nair and Lindqvist: 0 failing, 0 runaway. Emit sites checked: `item_picked_up:<type>` carries `itemId`
(`systems/interactions.js:2181`, container viewer route via `handleObjectInteraction`,
`systems/npc-game-bridge.js:67`); `global_variable_changed:<name>` carries `value`
(`chat-helpers.js:637`, `forensic-data-platform` `_setGlobalAndNotify`, `apply-actions.js` `set_global` via
`writeGlobal` with `emitAlways`). Tag handlers: `give_item` `chat-helpers.js:130`, `set_global` `:590`
(broadcasts to every loaded story, so Tomás's own `{not b_heard_alarm}` guard and Lindqvist's gate both see
it), `grant_fact` `:735`, `verdict` `:757` (`report:<s>` splits to kind and suspect), `verdict_close` `:777`.
Server-held solution: `solution`, `debrief.closingLine` and `debrief.notes` are not in `PUBLIC_KEYS` /
`PUBLIC_DEBRIEF_KEYS` (`app/models/break_escape/deduction_case.rb:25-29`), so they never ship. Every
§9.1 verbatim string (cabinet code line, alarm line, Lindqvist's two lines, wary line, tell, kind word,
close warning, after-close line, item texts, device-list rows, conclusion screen) matches.

### F1 — blocker — validator exits 1 on the clean fixture; the train check will be RED
`scenarios/test_social_deduction_b/scenario.json.erb:149-161` (`t_b_complaint_copy`) with `:267-272`
(`hr_summary.revealsFacts`) trips `scripts/validate_cracking.rb:257-266` (R2-4): "fact
`b_lindqvist_grievance` is awarded by an item or flag reward and also by a grant_fact action". §4.9 says the
clean fixture gives no errors and no warnings, and `train-check.sh` counts an untagged validator ERROR as
"unknown" (RED). At runtime it is a false positive: deduction cells are withheld and claimed by route
(`deduction_case.rb:919-938` `deduction_claim_ok?`, `withhold_ties_walk` `:978-990` rewrites cell grants into
claims), so the gift route is live. **Fix (validator owner, not the fixture):** in
`validate_cracking.rb` R2-4 skip a fact whose `social.intelFacts[fid].deduction` is a Hash when
`social.deduction` is present (the handover's one-liner), with a fixture-B case; it should also stop
treating `grant_facts` differently from `grant_fact`. Do not change the data: §9.1 needs the gift route.

### F2 — minor — the `timedConversation delay 1500` warning contradicts "no warnings"
`scenario.json.erb:227-233`. §7.8/§9.1 name 1500, the validator warns for any non-zero delay. **Fix:** the
validator owner exempts a phone-chat opener (`npcType: "phone"`, no `ring`/`voiced`), or the plan owner
records the warning as accepted in §4.9's hand check.

### F3 — major — Okoro's guarded line promises a follow-up that does not exist
`ink/ded_b_okoro.ink:21` "…Ask me about it again when I've had a coffee." There is no later topic, no coffee
gate and no change on re-entry, so a careful player fetches coffee from Tomás's pot or re-asks and gets the
same line: a dead end in the opening room, and on the guilty suspect only (the other guarded lines,
`ded_b_haddad.ink:21`, `ded_b_morgan.ink:21`, invite nothing). **Fix:** end the line without an invitation
(keep "The rota's a sore point, mind." and add a closed remark in the same register, e.g. one about three
years on nights), then re-run the blind tone-parity check.

### F4 — minor — Haddad's and Morgan's guarded lines hang in the air
`ink/ded_b_haddad.ink:21` ("I'd rather not go into what it was.") opens a mystery nothing in the case
answers; `ink/ded_b_morgan.ink:21` (the shift book) answers a question the player never asked. Both read as
hooks for a clue that is not there. **Fix:** tie each to its own topic (Haddad: what kind of ticket, without
detail, e.g. a hardware swap; Morgan: the shift book as where her checks are written), keeping one guarded
beat each for §7.1 parity.

### F5 — minor — nothing points the player towards Tomás before the locked server door
The only way into `b_server` (`scenario.json.erb:341-346`) is Tomás's alarm topic (`ded_b_tomas.ink:41`)
then Lindqvist (`ded_b_lindqvist.ink:23`). Nair's opening (`ded_b_security_manager.ink:23-27`) and the brief
(`scenario.json.erb:6`) name the badge log and device list but not how to reach them. A student who reaches
the PIN pad has no pointer. **Fix:** one ungated line that names the cleaner without the code (Nair: "The
cleaner, Tomás, hears everything on nights."), which keeps the door closed for DL8.

### F6 — minor — the opening message lands on four "Name … This can't be taken back." buttons
`ded_b_security_manager.ink:28` sends the first-ever message straight into `report_hub.names`, so at minute
zero the phone shows the full report list with "That's everyone." A first-time player is invited to act
before reading anything. Warned, so not unfair. **Fix:** end the opening with one choice (e.g. "On it.")
that replies and exits into `report_hub.names`; `start > 1` already routes a reopen to the hub.

### F7 — minor — no `closeRoute`: the board never says how the case is reported
`scenario.json.erb:732-871` sets no `closeRoute` (optional, §4.1 l.896-898), so the board, where students
look, does not say the report goes to Nair. Only her first message does. **Fix (plan owner first, §4.9 is
word for word):** add `"closeRoute": "How this case closes: message Priya Nair with your report. Anyone you
don't name is cleared."` to §4.9 and the fixture, and mirror into `good/`.

### F8 — minor — the badge log, the case's key record, is a toast that fades
`scenario.json.erb:357-367`: the log is a `hint` (`apply-actions.js:370-381`, about 7 s for 23 words) and
lands with the "Noted: 4 clues" toast. Okoro's claim (`ded_b_okoro.ink:20`) is only shown false by its
02:10 row, which the player cannot re-read except by walking back. The facts do reach the notepad, so it is
not unfair. **Fix (plan owner; §9.1 fixes the shape):** give the terminal a `readable` notes printout or
accept and record it; at least say in the debrief or notes that the access facts are in the notepad.

### F9 — minor — Tomás's influence system is invisible on the natural route
`ded_b_tomas.ink:39,42` hide the grievance topics once the cells are held. Nair hands out the cabinet code
in the first message and the cabinet is in the start room, so most players take `hr_summary` first; Tomás
then has only gadgets and the alarm (two questions, −15), never turns wary, and the tell, wary line and kind
word never play. B's "Proves" line (influence costs and `wary`) then rests only on the bridge order. Not a
defect for a test fixture. **Fix (optional, plan owner):** move the cabinet code to Tomás or Morgan, or
accept and record that only `bridge-deduction-b*.jsonl` exercises the pressure loop.

### F10 — minor — "ENTROPY has people on the night shift" leans plural
`scenario.json.erb:6` (verbatim from §9.1 `scenario_brief`). DL10 is quiet, but "people" nudges a player to
name more than one, and only one is guilty. **Fix (plan owner):** "SAFETYNET believes ENTROPY is working
inside the night shift", count-neutral; then the fixture.

### F11 — minor — the close warning does not mention anything left undone
`ded_b_security_manager.ink:74`. §7.5 says "Mention anything obvious left undone". **Fix (optional):** a
line gated on all four `deduction_verdict_*` being `""` ("Nobody is on the report yet.") before the warning;
it states a fact, not a count. Skip it if the plan owner reads it as a hint at guilt.

### F12 — minor — dialoguelint labels Haddad's story `[phone]`
Lint output for `ink/ded_b_haddad.ink`. The npcType lookup (`scripts/ink_runtime_check/dialoguelint.mjs:1092-1096`,
the nearest `npcType` before or after the `storyPath`) picks Nair's `phone` record (`scenario.json.erb:221-222`),
which follows Haddad's. Her lines get the 25-word phone cap and phone-only rules. Not a fixture bug.
**Fix (lint owner):** bound the search to the NPC object that holds the `storyPath`.

### Open, not findings
- The tell `ded_b_tomas.ink:88-90` relies on `se_influence` setting `ded_b_tomas_wary` in the same tick;
  the browser check is still owed (T0-B), as both handovers say.
- The gift route (F1) and the container take of `hr_summary` emitting `itemId` are traced in code, not run
  live; `bridge-deduction-b.jsonl` B2 and B3 prove them.

## Counts

| Severity | Count | Findings |
|---|---|---|
| blocker | 1 | F1 (validator owner) |
| major | 1 | F3 |
| minor | 10 | F2, F4, F5, F6, F7, F8, F9, F10, F11, F12 |

## Round 1 outcomes

Proof after fixes: validator `--strict-social --no-graph` 0 errors, 1 warning (the 1500 ms delay); dialoguelint "Totals by rule: none" (max 23 words phone, 22 face to face); inkcheck and loopcheck clean on all six; ink recompiled. Blind tone-parity read (fresh sonnet, not told who is guilty): Haddad 50, Okoro 20, Lindqvist 15, Morgan 15. The guilty suspect (Okoro) is not the pick; Haddad's "Dull one, mind." was read as a deflection, so it was removed again.

- F1: handled elsewhere (validator owner; the validator now reports 0 errors on the fixture).
- F2: withdrawn; 1500 kept per §7.8.
- F3, F4: fixed by "none of them invite a follow-up": `ink/ded_b_okoro.ink:21` ("I'll say no more than that."), `ded_b_haddad.ink:21` (invitation removed), `ded_b_morgan.ink:21` (the shift book as where her checks are signed off). Tone parity kept; no new grants.
- F5: `ded_b_security_manager.ink:25` names Tomás as the person with the HR cabinet code and who hears everything on nights; no server code mentioned.
- F6: `ded_b_security_manager.ink:28-33`: opening ends on one choice "On it." (new knot `on_it`, replies and exits into `report_hub.names`).
- F7: `scenario.json.erb:868` closeRoute added (plan deviation).
- F8: `scenario.json.erb` b_server, new readable `notes` object `b_badge_printout` carrying the log text; no revealsFacts (no second route) (plan deviation).
- F9: the cabinet code moved from Nair to Tomás's greeting (`ded_b_tomas.ink:27`), so the natural route goes through his topics and the pressure loop (plan deviation).
- F10: `scenario.json.erb:6` count-neutral (plan deviation).
- F11: `ded_b_security_manager.ink:75-77`: "Nobody is on the report yet." when all four verdicts are empty; states a fact, no count.
- F12: deferred (lint owner, lints_extra X9).

### Round 1 addendum: cabinet code always recoverable
F9 softlock closed: Tomás gains a free topic "What was the HR cabinet code again?" (`ink/ded_b_tomas.ink` knot `ask_code`; no charge, no influence, no grant, always offered). The code stays plain text in ink, so DL8's opening set is unchanged: validator `--strict-social --no-graph` 0 errors, 1 warning (1500 ms); dialoguelint none; inkcheck clean. Blind tone re-read after Haddad's line was removed: Lindqvist 35, Haddad 25, Okoro (guilty) 25, Morgan 15; flat enough, no single tell on Okoro.

## Round 2

Reviewer: fresh read-only reviewer. Scope: fixes `4f4d872d5` (P10-K-B: review R1 fixes) and `baf39606a` (cabinet code
always recoverable), the deviations in `handovers/P10-K-B-ink.md` ("Round 1 review fixes"), the fixture as committed.

Proof (scratch `ded-KBR2/`): validator `--strict-social --no-graph` exit 0, "0 errors (0 known), 1 warnings" (the 1500 ms
delay only; no DL or SOCIAL line). bin/inklecate recompile of all six: parsed JSON identical to the committed `.json`, no
compiler warnings. dialoguelint "Totals by rule: none" (Nair max 23, Haddad max 24, still labelled `[phone]`). inkcheck
from `start` on all six, plus Tomás `ded_b_tomas_wary=true`, Nair `deduction_closed=true` and `report_hub`: 0 failing,
0 runaway. loopcheck (200 steps x 6 strategies, no runtime errors): Tomás `start`, `hub`, `hub` wary, `ask_code`; Nair
`start`, `on_it`, `close_check`, `report_hub` closed; each suspect `hub`; Lindqvist `hub` with `b_heard_alarm=true`.
DL8 probe (the validator's own `opening` / `opening_facts` / `evaluate_all` on this fixture): opening rooms `b_office`,
`b_kitchen`; `hr_cabinet` counted open (7310 on Tomás's free `start` line); opening facts = four grievances +
`b_okoro_device`; Okoro and Lindqvist undetermined, Haddad and Morgan clear, 0 guilty. Same set as before the move (Nair's
line used to open the cabinet), so DL8's opening set decides no suspect guilty and leaves 2 of 4 open.

### R1 findings, status

| R1 | Status | Check |
|---|---|---|
| F1 | fixed (validator owner) | `validate_cracking.rb:257-266` skips declared deduction routes (`357db20bc`); fixture reports 0 errors. |
| F2 | withdrawn, holds | the 1500 ms warning is still the only warning; §7.8 keeps 1500. |
| F3 | fixed | `ded_b_okoro.ink:21` invites nothing; no dead end. |
| F4 | fixed | `ded_b_haddad.ink:21` and `ded_b_morgan.ink:21` no longer hang; Haddad keeps her guarded beat at :22. |
| F5 | fixed | `ded_b_security_manager.ink:24` names Tomás; no server code anywhere in Nair's story. |
| F6 | fixed | `:28-32` one choice "On it." -> `on_it` replies, `#exit_conversation`, parks at `report_hub.names` like `still_looking` (:54-56); a reopen then lands on the names list, and `start > 1` (:20) still routes a restart to `report_hub`. Browser reopen check still owed (T0-B). |
| F7 | fixed (deviation) | `scenario.json.erb:868`; matches the close warning (`ded_b_security_manager.ink:81`); validator quiet. Plan and `good/` not updated (R2-2). |
| F8 | fixed (deviation) | `b_badge_printout` `:371-378`: text byte-identical to the terminal hint (`:361`); `takeable: false`, no `revealsFacts`, no `onRead`, so `interactions.js:2159-2196` opens the notes page and files a Notepad copy but emits no `item_picked_up` and sets no global: it grants nothing and opens no second route. It says nothing the terminal does not. Note: a player who reads only the printout holds no access cells; grading reads verdicts, not held facts (`solution` / `stakes` `:824-866`), and the terminal sits beside it, so not a finding. |
| F9 | fixed (deviation) | code on Tomás's greeting (`ded_b_tomas.ink:27`) and the free `ask_code` (:44, :76-80: no charge, no `se_influence`, no grant, offered when wary too). Natural route: Nair points at Tomás, his first line gives the code, and the player is already in his hub with the clue topics, so the pressure loop (0, -15, -30 + tell) plays before the cabinet hides the grievance topics. A player who leaves at once and takes `hr_summary` first still loses the two grievance topics (as in R1), but that is now the less likely order. Fair: the code is always recoverable. Nair (security manager, `scenario.json.erb:462`) asking her cleaner to pass it on fits Lindqvist's "Nair said you'd be coming". |
| F10 | fixed (deviation) | `scenario.json.erb:6` count-neutral. |
| F11 | fixed | `ded_b_security_manager.ink:78-80`: states that the list is empty, no count, no guilt hint. |
| F12 | deferred, holds | lint still labels Haddad `[phone]`; tracked as `lints_extra.md` X9. |

Tone parity: the fixes touch one guarded line per suspect and no grants. Each suspect still has one warm opener, one
guarded beat and one light topic. Okoro's "I'll say no more than that." (`ded_b_okoro.ink:21`) is the only explicit
withholding phrase in the set, but it pairs with Lindqvist's "there's nothing to add" (`ded_b_lindqvist.ink:33`), and the
R1 blind re-read put Okoro third (25 against Lindqvist 35). Holds; not a finding.

### New findings

#### R2-1 — minor — two place claims the layout does not guarantee
`ded_b_tomas.ink:78` says the cabinet is "in the office, by the board", but `hr_cabinet` (`scenario.json.erb:253`) has no
`position`, while `b_board` sits at (2, 7) (`:239`). Likewise `b_badge_printout` "pinned beside the terminal" (`:376`), and
neither it nor `badge_log_terminal` (`:353`) has a position. A player told "by the board" who finds the cabinet across the
room is misled in the opening room. **Fix:** give `hr_cabinet` a position next to the board (e.g. `{"x": 3, "y": 7}`, clear
of the start square (5, 7)), and give the terminal and the printout adjacent positions, then run door alignment. Or drop the
words: "It's 7310. HR's cabinet, in the office." and "A printout of the badge log."

#### R2-2 — minor — the plan, `good/` and the sim still describe the pre-fix data
The fixture header (`scenario.json.erb:2-3`) still says "The social block is §4.9 word for word", but F7 to F10 are
recorded only as handover deviations: §4.9 has no `closeRoute`, and plan l.4187 and l.4308 still put 7310 in Nair's
opening. The `good/` mirror keeps the old brief (`test/js/fixtures/social_deduction/good/scenario.json:3`), no
`closeRoute`, and Nair's code line (`good/ink/ded_b_security_manager.ink:8`); `sim/fixtures.js:66` still says
"PIN 7310 given freely in Nair's opening call". Nothing breaks now (no test reads fixture B; DL8's opening set is the same
either way), but the next reader of §4.9 or §9.1 rebuilds the old fixture. **Fix:** the plan owner folds the four
deviations into §4.9 and §9.1 (and the §8 note at l.4187), then mirror `closeRoute` and the brief into `good/` and fix the
`fixtures.js:66` comment. The `good/` Nair stub may keep the code, since DL8 counts the cabinet open either way.

#### R2-3 — minor — the draft B bridge asserts the old opening
`sidecar/drafts/B/bridges/bridge-deduction-b.jsonl:47` checks Nair's opening for "cabinet code is 7310" (now false:
`ded_b_security_manager.ink:24`), and `:48` picks "call you back", a choice no story has (the opening now offers only
"On it."). `:54` also takes "HR Summary: Night Shift" (the item is named "HR summary", `scenario.json.erb:264`). The
handover lists the bridge impact, but B3 will fail as written. **Fix (T0-B bridge owner):** assert 7310 on Tomás's greeting
(or `ask_code`), choose "On it." in Nair's thread, and take "HR summary".

### Round 2 counts

| Severity | Count | Findings |
|---|---|---|
| blocker | 0 | |
| major | 0 | |
| minor | 3 | R2-1, R2-2 (plan owner), R2-3 (bridge owner) |

R1 status: 9 fixed (F1 by the validator owner; F7 to F10 as recorded deviations), 1 withdrawn (F2), 1 deferred (F12 to
X9), F6's reopen still owed in the browser (T0-B). No regressions in the ink, the validator or DL8.
R2-1 fixed in 7e643971a; loop closed after round 2 (0B/0M).
