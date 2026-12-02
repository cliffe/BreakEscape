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
