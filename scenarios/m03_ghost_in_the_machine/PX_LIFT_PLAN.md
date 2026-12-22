# m03 Ghost in the Machine: PX lift plan (row 11), revision 2

Stream MI2. Branch design/m03-lift. Plan only: this file changes no scenario, ink or test file. All `erb:` numbers are `scenarios/m03_ghost_in_the_machine/scenario.json.erb` as on this branch; `ink:` numbers are in `scenarios/m03_ghost_in_the_machine/ink/`. Re-read each anchor before editing; the line numbers move as soon as the first edit lands, so edit from the bottom of each file upwards.

The plan stands alone. Revision 2 folds in the R1 review and the owner's calls on it; the table below says what moved.

## 0. What changed from revision 1

| Finding | What changed |
|---|---|
| F1 blocker: row 11 stayed at 3 on the left route and was thin when the sale lands before Danny is met | Added two on-site beats (C4 Danny's opener, C6 Sterling's confrontation) and let C7 play in two places. One route stays at 3 on purpose (section 2.2, row 4). |
| F2 C1 never fired (`debrief_played` etc. are not resolvable terms) | Every term in both C1 conditions carries `globalVars.`. |
| F3 "sale's still live" and "just been sold" arrive together | `skipIfGlobal` on both M5 rows (C1b). New live leg L7. |
| F4 "02:14" and "06:00" contradict the phone clock and settled six o'clocks | No timestamp, no six o'clock. "Tonight" only. |
| F5 sender | "From: V. Sterling". Old O3 is closed. |
| F6 four lines retold the sale | Final lines are in section 2.3. C1 reuses the KO twin's text. No new line says "sold". |
| F7 C3 repeated on every re-talk | Once only, and only while the sites are unnamed (ink-local VAR). |
| F8 Inbox name, takeable, header sentence | File is named "Inbox", `takeable: false`, header keeps "Click a file to read it." Mail names no hospital. |
| F9 sync step | Nothing to sync. Declare `VAR next_site_sold = false` in the two inks. |
| F10 C4 reachable on a narrow slice | C7 plays in `night_on_call` and in the idle not-alerted line, once in total. |
| F11 O1 harder to hold | O1 stays open for the owner, with the review's context (section 6). Nothing built for it. |
| F12 HaX order on the exposed route | Proof run records the order (L2). |
| Old O2 (HUD "SOLD") | Closed: no change. |
| New in this revision | Route table (2.2), line table (2.3), duplicate-fact check (2.4), VM_INTEGRATION.md refresh (section 5). The left twin also excludes `danny_ko` (the review said a left Danny cannot be knocked out; erb:1906-1911 shows a left plus KO state exists). |

## 1. Where it stands

About 1 s after the sale clock ends (erb:3124-3135, timer `next_site_sale`, 20 min from `flag_ftp_submitted`, cancelled by `danny_named_sites`, sets `next_site_sold`), HaX texts and the countdown leaves the HUD. The Market Board in the keycard-locked server room turns SOLD (erb:2419-2422, red emitter erb:2396). Danny's workstation does not change and nobody in the building reacts. Nothing else on site shows the sale.

HaX's sold text (erb:1510-1518) promises "The ZD-S-214 site list can still get it patched" on every non-KO route. On the left route Danny has walked out (erb:3073-3081) and is hidden (erb:3082-3087), so the promise is false. Most players meet the sale only as that text, because the clock usually runs out before Danny is met.

Debrief (`m03_closing_debrief.ink` 321-367) and credits (erb:221-224) already split sold, sold and named, sold and KO, exposed or left and not sold. They stay as they are.

Timer facts a builder needs: the timer holds while the player is in a chat, call, notes screen or VM session (`waitUntilIdle`, erb:3132; `scenario-timer-dispatcher.js` in `public/break_escape/js/ui/`) and fires on the first idle frame after it closes. So the sale never lands in the middle of a line of ink. ink globals that the scenario declares are synced into a story at every chat open (`npc-conversation-state.js:975-1029`), so an ink VAR named `next_site_sold` is current whenever Danny's or Sterling's ink reads it.

## 2. Changes

Build order: C1 and C1b, then C2 and C3 (data), then C4 to C7 (ink, one voicing pass after `npc-dialog-review`). Voiced means a new TTS line is needed (the Narrator speaks narrator lines; see `tts-audio`).

### C1. HaX on the left route: stop promising a list (erb, no voicing)
Anchors: erb:1510-1518 (HaX mapping `global_variable_changed:next_site_sold`); erb:1624-1632 (its KO twin); last HaX mapping row ends at erb:1918, list closes at erb:1919.
1. Edit in place, erb:1512. Condition becomes `value === true && globalVars.debrief_played !== true && globalVars.danny_ko !== true && globalVars.danny_fate !== 'left'`. The eventPattern, onceOnly, delay and message are unchanged. Add a sentence to its `_comment` naming the left twin.
2. Append one mapping after erb:1918 (add the comma after that `}`): `eventPattern` `global_variable_changed:next_site_sold`; `condition` `value === true && globalVars.debrief_played !== true && globalVars.danny_ko !== true && globalVars.danny_fate === 'left'`; `onceOnly` true; `sendTimedMessage` `{ "delay": 1000, "message": "Too late. The next hospital's just been sold." }`. This is the same text as the KO twin (erb:1630).
3. The three sale rows (erb:1512, the new row, erb:1626) are disjoint on `danny_ko` and `danny_fate` and each is onceOnly, so one text per route. Left plus KO falls to the KO twin.
- Conditions use `value`, `name`, `data.*`, `globalVars.*` and `&&` only (`npc-manager.js:42-51`, unsupported term at `:113` returns false for the whole chain). Appended last, so no index drift for existing rows; the new row's index is the current length of HaX's `eventMappings` (the s2 test's `M('agent_0x99', n)` helper).
- Voiced: no (phone text). Globals: none new. Routes that see it: left, not KO, not after the debrief.

### C1b. HaX: drop "That sale's still live" when the sale has already run (erb, no voicing)
Anchors: erb:1686-1699, the two M5 rows. Exposed row sendTimedMessage is at erb:1691, left row at erb:1698.
- Add `"skipIfGlobal": "next_site_sold"` inside each `sendTimedMessage` object, giving `{ "delay": 6000, "message": "He's not giving us the list tonight. That sale's still live.", "skipIfGlobal": "next_site_sold" }`. The engine checks it at delivery, not at the event (`npc-manager.js:2978`, `:4603`).
- Why: Danny's leave or expose chat sets `danny_fate` inside the chat. If the sale clock is due during that chat, both HaX texts are held until the chat closes and then arrive close together ("still live", then "just been sold").
- Unverified: whether `next_site_sold` is already set at the delivery tick that releases the held text, or lands a tick later (the dispatcher and the text queue run separately on close). Live leg L7 decides. If L7 still shows both texts, stop and report; do not invent a second mechanism.
- Voiced: no. Routes: exposed and left, sale due during Danny's chat.

### C2. Danny's workstation shows the request (data, no voicing)
Anchors: erb:3006-3033, the pc "Danny's Workstation"; header observation at erb:3013; the last file ("Personal notes (unsent)") ends at erb:3031, the contents list closes at erb:3032.
1. Add `observationVariants` after the pc's `observations` at erb:3013: `[ { "condition": "globalVars.next_site_sold === true", "value": "Danny's computer, unlocked. Open on his own files, with the inbox flagged. Click a file to read it." } ]`. The base text stays "Danny's computer, unlocked. Open on his own files. Click a file to read it."
2. Add a third item after erb:3031 (comma after that `}`): `type` `text_file`; `name` `Inbox` (file names have no variants, so the name is static); `takeable` false (a copy taken before the sale would hold the old text); `readable` true; `text` `No new messages.`; `textVariants` `[ { "condition": "globalVars.next_site_sold === true", "value": "From: V. Sterling\nThe client wants your network notes for the next hospital. Send them tonight." } ]`; `observations` `Danny's mail.`
- The mail names no hospital: the never-named debrief says "we don't know which" (debrief.ink:353-355) and the credit says "somewhere on the 214-site survey" (erb:223). "client" is the cover story she gave Danny (danny_choice.ink:61, 74). It carries no time (the phone clock stamps HaX in game time; a fixed time would sit in the future).
- Engine: `resolveObjectField` (`public/break_escape/js/utils/conditional-text.js:128-141`) is used for the file's `text` and `observations` (`minigames/container/container-minigame.js:433, 468-469, 2620`) and for the header (`:1080-1082`). All are read when the screen opens: a player with the screen open at the sale sees the old text until they close and reopen; a reload shows the new text.
- Drop-Site Terminal: unchanged (it is a VM flag station near erb:2491-2545).
- Voiced: no. Globals: none. Routes: any route with the sale and a reachable office; most useful where C4 or C5 points at it.

### C3. Declare the sale in the two inks (no player text)
- `ink/m03_danny_choice.ink`, after the VARs at line 15 (`rest_quiet`): `VAR next_site_sold = false // Synced scenario global, read only` and `VAR danny_inbox_told = false // ink-local: the unanswered message has been mentioned once (opener or re-talk)`.
- `ink/m03_npc_victoria.ink`, after the VARs ending at line 92: `VAR next_site_sold = false // Synced scenario global, read only` and `VAR sterling_sale_call_heard = false // ink-local: the sale call has played once (night_on_call or idle)`.
- `next_site_sold` is already a scenario global (erb:3278, default false; written by the timer, erb:3134), so it syncs with no list to edit. Neither ink writes it, so the read-only import guard does not apply. The two ink-local names must not be added to the scenario's globals. Recompile both inks (the committed `.json` beside each `.ink`).

### C4. Danny's opener: the message waits (ink, voiced: Narrator)
Anchor: `m03_danny_choice.ink` knot `start`, after line 36 (the "On the screen, a folder is still open" line), before the sitting-in-the-dark line at 37.
```
{ next_site_sold:
    ~ danny_inbox_told = true
    Narrator: Over the folder, a new message from Sterling sits unanswered.
}
```
- Routes: first meeting only, when the sale has already run (sold before Danny is met). A KO'd Danny has no chat, so the KO route never reaches it. The opener plays once (re-entry guard at lines 27-29; a reload resumes at `the_question`, line 32). A close before the first choice replays the whole opener, line included; that is the scene replaying, not a second telling.
- Sets `danny_inbox_told` so C5 stays quiet afterwards (one telling of "the message is unanswered").

### C5. Danny, exposed, re-talk: what he has not done (ink, voiced: Danny)
Anchor: `m03_danny_choice.ink` knot `after_choice`, the exposed greeting at lines 183-185.
```
{ danny_fate == "exposed":
    { next_site_sold and not danny_named_sites and not danny_inbox_told:
        ~ danny_inbox_told = true
        Danny Foster: She's asked for my network notes. I haven't sent them.
    - else:
        Danny Foster: Still here. Was there something else?
    }
}
```
- Plays on the first re-talk after the sale, once, only while the sites are unnamed. After it, or after C4, or once the list is out, the old greeting returns. The list choice (line 193) stays open and still leads to `next_job` and the "rung after the sale" debrief (debrief.ink:343).
- The re-talk path: `expose_done` sets `rest_quiet` and `#exit_conversation` then diverts to `after_choice` (lines 152-160), which consumes `rest_quiet` in that pass; the next talk reaches the greeting. r105 must confirm the line shows on the first re-talk.
- Routes: exposed only. Left (Danny hidden), protected (never sells), KO (no chat) never reach it.

### C6. Sterling's confrontation: the buyer has paid (ink, voiced: Narrator)
Anchor: `m03_npc_victoria.ink` knot `nighttime_confrontation`, after the closing `}` of the alerted/not-alerted opener at line 697, before "You came back after hours" at 698.
```
{ next_site_sold:
    Narrator: Her phone lies face up on the table. The buyer has paid.
}
```
- Source check done: the scene is the conference room, and it has a table (victoria.ink:140). Nothing between 685 and 832 mentions or denies a sale, a phone or a buyer in this scene; the neighbouring "I said I'd do it myself" callback (828-829) is a thing she did off screen and stays true. Same line on the alerted and not-alerted openers.
- Routes: every route where the sale lands before her fate is set, left included (the antagonist owns the act in person). A replay of the opener repeats it with the rest of the scene.

### C7. Sterling on her call after the sale (ink, voiced: Sterling)
Anchors: `m03_npc_victoria.ink` knot `night_on_call` (916-932), the not-alerted branch at 925-929; knot `idle` (959-1001), the not-alerted line at 991-992.
1. `night_on_call` not-alerted (replace line 927, keep 926 and 928):
```
Narrator: Sterling is on the phone by the window, her back to the door, voice low.
{ next_site_sold and not sterling_sale_call_heard:
    ~ sterling_sale_call_heard = true
    Victoria Sterling: Tell them they'll have the notes tonight. I'll sign it off myself.
- else:
    Victoria Sterling: No. Not tonight. I said I'd deal with it myself.
}
Narrator: She doesn't seem to have heard you come in. You ease back out before she turns round.
```
2. `idle` not-alerted (line 992):
```
{ next_site_sold and not sterling_sale_call_heard:
    ~ sterling_sale_call_heard = true
    Narrator: Sterling's still on the phone, her back to the door.
    Victoria Sterling: Tell them they'll have the notes tonight. I'll sign it off myself.
- else:
    Narrator: Sterling's still on the phone, her back to the door.
}
```
- The alerted branches (922-924 and 990) are unchanged. Once in total across the two places; afterwards the existing lines return. The idle knot has no `#speaker` tag; the Sterling line carries its name prefix, as line 995 does.
- Reach, traced: `start` sends a night look-in to `night_on_call` only while `night_confrontation_ready` is false, her fate is "" and she has not gone (lines 105-133). After the first look-in `sterling_on_call_seen` is true and `idle` stops re-entering `start` (965-967), so a later look-in prints the idle line. Hence the second place. If the fourth flag was the last (the confrontation is armed as the clock starts), C7 never plays; C6 covers that case.

### 2.1 Not changed
Debrief, credits, Market Board text and emitter, the Drop-Site Terminal, the walk-out (already on main, erb:3065-3081), the HUD countdown (old O2, closed). No office-life, lock or revoke_card additions: Ffion and Terry have no reason to know of the sale, `lock_screen` on Danny's PC would hide C2, and a card revoke adds late friction.

### 2.2 Routes: who or what on site shows the sale
HaX text is the phone; "on site" is what the player can stand next to. Debrief and credit lines are from `m03_closing_debrief.ink` (`architect_investigation`) and erb:221-224, unchanged.

| Route | HaX text | On site, who or what shows it | Debrief line, credit |
|---|---|---|---|
| Sold before Danny is met (fate "") | erb:1512 row: "...just been sold. The ZD-S-214 site list can still get it patched before they use it." (true: Danny is reachable) | C4 Danny's opener (every first meeting). Inbox mail (C2). Board (server room). Sterling: C7 on a look-in, C6 at the confrontation, if her fate is not yet set | Never named: debrief.ink:353 (Danny's) or 355 (Danny Foster's); credit erb:223. Named later: 343 (341 recruited); credit erb:222 |
| Exposed, then sold | erb:1512 row (same text; earlier "He's not giving us the list tonight. That sale's still live." is dropped only if the sale was already due, C1b) | C5 Danny's re-talk (first, once). Inbox mail. Board. Sterling C7 / C6 if her fate is not set | Never named 353 or 355; named after the sale 343 (341 recruited). Credits erb:223 / erb:222 |
| Left, then sold, before Sterling's confrontation | New left twin: "Too late. The next hospital's just been sold." | Danny gone (his chair is empty, ink:186-188). Inbox mail (nothing points at it). Board. **Sterling: C6 at the confrontation, C7 on a look-in.** This is the route C6 and C7 exist for | 353 or 355; credit erb:223. Credit erb:216 also reads "LEFT TO CHOOSE, phone off, whereabouts unknown" |
| Left, then sold, after Sterling's fate is set | Left twin | Inbox mail and Board only. No Sterling beat (fate set, `after_choice`), Danny gone. **Stays at 3. Accepted by the owner: only the debrief is left to play.** | 353 or 355; credit erb:223 |
| Danny KO (before or after his decision) | KO twin (erb:1626): same text as the left twin | Danny is on the floor, no chat. Inbox mail readable. Board. Sterling C7 / C6 if her fate is not set | 347 or 349 ("...the slow way."); credit erb:223 |
| Protected or named (no sale) | None. Timer condition or cancel stops it (erb:3130-3131) | Board reads LOT WITHDRAWN once named (erb:2421). No sale to show | Named, not sold: 337 (335 recruited); credit erb:221 |
| Debrief before the sale (exposed or left) | None | None | Exposed 358, left 360 ("The sale was still open when we pulled you out..."); unmet 363 or 365; credit erb:224 |
| Recruited Sterling | As the Danny route above | Sale before her fate: C7 and C6 play, then she is recruited. Sale after her fate: as the "after her fate" row | Recruited variants 335 / 341 when named. Never named: the shared 353 / 355 (open call O1, section 6). Credits as above |

### 2.3 Every new or changed player-facing line
| # | Where | Speaker | Text | Voiced | Condition |
|---|---|---|---|---|---|
| T1 | HaX, new row appended after erb:1918 | Agent HaX | "Too late. The next hospital's just been sold." | no | sale ran, not after the debrief, not KO, `danny_fate === 'left'` |
| T1b | HaX erb:1512 | Agent HaX | unchanged text; condition now excludes left | no | as C1 step 1 |
| T2 | pc header, erb:3013 `observationVariants` | observation | "Danny's computer, unlocked. Open on his own files, with the inbox flagged. Click a file to read it." | no | `globalVars.next_site_sold === true` |
| T3 | Inbox `text`, new item after erb:3031 | file | before: "No new messages." After: "From: V. Sterling\nThe client wants your network notes for the next hospital. Send them tonight." | no | after = `globalVars.next_site_sold === true` |
| T4 | danny_choice.ink `start`, after 36 | Narrator | "Over the folder, a new message from Sterling sits unanswered." | yes | `next_site_sold`; sets `danny_inbox_told` |
| T5 | danny_choice.ink `after_choice`, 183-185 | Danny Foster | "She's asked for my network notes. I haven't sent them." | yes | exposed, `next_site_sold and not danny_named_sites and not danny_inbox_told` |
| T6 | victoria.ink `nighttime_confrontation`, after 697 | Narrator | "Her phone lies face up on the table. The buyer has paid." | yes | `next_site_sold` |
| T7 | victoria.ink `night_on_call` 927 and `idle` 992 | Victoria Sterling | "Tell them they'll have the notes tonight. I'll sign it off myself." | yes | not alerted, `next_site_sold and not sterling_sale_call_heard`; once in total |

No other line changes. Two voiced narrator lines, two voiced character lines (the idle copy of T7 is the same recording as the `night_on_call` copy: voice the text once, both knots pick up the cache).

### 2.4 One telling per fact
Each fact, and the lines that carry it:
- "The next hospital has sold": HaX text (the phone) and the Market Board (SOLD, erb:2420). This is the existing pair: the phone tells it, the board shows it where a player can stand. T1 is the same sentence as the KO twin; no new line says "sold" or "sale". The board is only seen in the server room, so most players meet the fact once. Kept as is.
- "The buyer has paid": T6 only. The board says delivery is in progress, a different step. The debrief's "the buyer paid for a hole that's already shut" (343) comes after the closing and is a different fact (the hole is patched).
- "The message waits, unanswered": T4 (opener), or T5 on a re-talk. T4 sets the VAR T5 tests, so a player who heard T4 never hears T5. T2 is a pointer to the Inbox, not a retelling.
- "Sterling wants his notes": T3 (written), T5 (Danny's side, only when T4 did not play) and T7 (her side, on the phone). Three witnesses, different speakers, same plot fact. This is the one overlap I could not remove inside the owner's wording; see open question Q1. On any single route a player meets at most two of them (T5 and T7, or T3 and T7), since T4 and T5 exclude each other.
- "She will sign it off herself": T7 only.
- HaX's earlier "He's not giving us the list tonight" (erb:1691, 1698) and its "can still get it patched" (erb:1516) are old text and untouched; the proof run records their order (L2, F12).

## 3. Tests and route files

Run before and after: `bin/test-js` or plain `node` per file (never `node --test`); `tools/run-ink-routes.sh`; `ruby tools/check_mapping_index_drift.rb`; `bin/rubocop` is not needed (no Ruby touched). Recompile both inks first. Grep `test/`, `scripts/` and `tools/video` for the edited ids and text before hashing (found today: `scripts/ink_runtime_check/m03_routes/r55_s3_sterling_gone_call.json` names `night_on_call` and the "voice low" line, which must still pass; `tools/video/takes/m03/t16d_desktop.mjs` and the two m03 trailer edit lists open Danny's desktop, so check they do not pick a file by position).

Edit these existing tests (all in `test/js/`):
- `m03-phase2-s2-mappings.test.mjs`. The test at line 133 reads HaX row 69 (erb:1512) and still passes (an unset `danny_fate` is not 'left'). The test at line 750-763 reads row 80 (erb:1626, KO twin). Add: (a) the new left twin, its eventPattern, delay 1000, onceOnly, message; (b) a disjointness check over `danny_ko` x `danny_fate` (`''`, `exposed`, `left`, `protected`) x `debrief_played` for the three sale rows: exactly one fires when the sale ran and the debrief has not played, except protected (the timer never ran); (c) both M5 rows carry `skipIfGlobal: 'next_site_sold'` (find them by `eventPattern` `global_variable_changed:danny_fate` and their message); (d) a rig chain beside the one at line 739: `r.set('danny_fate','left'); r.ftp(); r.tick(30*MIN)` gives one text matching `/Too late\. The next hospital's just been sold\.$/` and none matching `/can still get it patched/`.
- `m03-phase2-s1-data.test.mjs`. Add: the pc contents have a third item named "Inbox", `takeable === false`, base text "No new messages.", and `textVariants` resolve to the mail only when `next_site_sold` is true; the mail contains no hospital name, no digit and no "sold"; the pc `observationVariants` resolve and still contain "Click a file to read it." The board tests (line 124-145) stay as they are.
- `m03-phase2-s4-credits.test.mjs` and `m03-phase2-s0-probes.test.mjs`: unchanged; run them.
- Also run every `test/js/m03-*.test.mjs` (the reload-replay test touches ink variables) and `test/js/run-ink-routes.test.mjs`.

Add ink routes in `scripts/ink_runtime_check/m03_routes/` (r104 is the highest today; r105 onward are free). Format as r55 and r65: `set`, `talk` with `knot` and `picks`, `said` and `notSaid`, `reload`.
- `r105_px_exposed_sale_retalk.json`: sale false, Danny exposed; first re-talk says "Still here. Was there something else?". Set `next_site_sold` true; first re-talk says T5 and not "Still here"; second re-talk says "Still here" and not T5; the list choice is present and its pick plays `next_job`. Repeat with `danny_named_sites` true: T5 never plays. Fail-first on the old ink.
- `r106_px_sale_before_danny_met.json`: fate "" and sale true: the opener says T4 once, between the screen line and the dark-office line; pick the expose path; the first re-talk says "Still here" and not T5 (T4 set the VAR). With sale false the opener has no T4 line. A KO'd Danny (`danny_fate` "ko") never reaches it.
- `r107_px_sterling_call_after_sale.json`: not alerted, `clone_call_done`, sale true, `sterling_on_call_seen` false: `night_on_call` says T7 and not "I said I'd deal with it myself"; a second look-in (knot `idle`) prints the old idle line, not T7. Alerted: the old lines both times. Sale false: the old line.
- `r108_px_sterling_idle_after_sale.json`: `sterling_on_call_seen` true (first look-in was before the sale), sale true, not alerted: knot `idle` says the narrator line then T7, once; the next idle says the old line only. Alerted: old line. `night_confrontation_ready` true: no call line at all.
- `r109_px_sterling_confrontation_sale.json`: `night_confrontation_ready` true, sale true, alerted and not alerted: T6 sits between the opener narration and "You came back after hours"; sale false: no T6. Also fate "recruited" later in the same route (T6 then the recruit lines run unchanged).
- r58, r59, r60 and r65 already name the sale in the debrief; run them. Add `r110_px_debrief_sale_routes.json` only if r60 does not already quote 343, 353 and 358/360 for the left and exposed fates.
- Quoting from route files: assertions use substrings, never full codes; none of these routes carries a flag, PIN or code.

## 4. Live proof

Port 3997 from this worktree, seeded with `new-game --set`, a test copy and never a game row (no `db:*` tasks, no :3002). One browser session at a time. To make the sale fire without waiting, rewind `_timerStartTimes.next_site_sale` after setting `flag_ftp_submitted`. A real tap-to-walk talk to Danny is part of L2 and L3 (not only `openChat`). For each leg record, in order, the globals that were set, every HaX text with its order, the on-site line, the debrief line quoted and the credit quoted.

| Leg | Set up and do | Must see | Debrief line and credit to quote |
|---|---|---|---|
| L1 left, then sale, never named | fate left (chat closes, Danny walks out), rewind, sale fires; open the Inbox; reload and open it again | One HaX text: "Too late. The next hospital's just been sold." (no list promise); Danny absent; Inbox mail; no "still live" after it | debrief.ink:353 or 355; credit erb:223 and erb:216 |
| L2 exposed, then sale, then named | fate exposed, rewind, sale fires; re-talk; take the list choice | T5 once, then "Still here" on a second re-talk; HaX order of "He's not giving us the list tonight. That sale's still live." and "...can still get it patched..." recorded (F12) | debrief.ink:343 (341 recruited); credit erb:222 |
| L3 sale before Danny is met | fate "", rewind, sale fires, then walk in and talk | T4 in the opener; HaX text with the list promise; after expose no T5 | not named: 353 or 355, credit erb:223 |
| L4 workstation open at the flip | open the PC, leave it open, let the sale fire | Old text until closed and reopened; reload shows the new text | none |
| L5 Sterling first look-in | not alerted, clone call done, flags incomplete, sale true | T7 in `night_on_call`; second look-in shows the old idle line. Second leg with `sterling_on_call_seen` true: T7 in idle once; alerted keeps the old lines | none |
| L6 Sterling confrontation | left route, sale before her fate, then confront (alerted and not) | T6 between the opener and "You came back after hours" | the final debrief line for the chosen fate; credit erb:223 |
| L7 clock due during Danny's chat | start the chat at about 19 min from the FTP flag, leave Danny to decide (and a second leg: expose), close | One HaX text only. If both "still live" and "just been sold" appear, record the order and stop (C1b caveat) | left: 353 or 355; exposed: per the next leg |
| L8 KO | knock out Danny before the sale | KO twin text; Inbox readable; no T4 or T5 | 347 or 349; credit erb:223 |
| L9 protected or named | protected, or named the list in Danny's scene | Timer never fires; board LOT WITHDRAWN once named | 337 (335 recruited); credit erb:221 |
| L10 debrief before the sale | left, then exposed, then unmet; pull the player out before the clock | No sale text on site or on the phone | 360; 358; 363 or 365; credit erb:224 |
| L11 the route that stays at 3 | left, Sterling's fate set first, sale after | Board and Inbox only; HaX left twin; confirm no beat on site | 353 or 355; credit erb:223 |
| L12 recruited, sale, never named | sale before her fate, recruit her | T7 and T6 play, then the shared 353 or 355 plays ("we don't know which"): record this for O1 | 353 or 355; credit erb:223 |

Debrief and credit lines to quote verbatim are the ones listed in section 2.2. Every leg also confirms: no `console.error` about an unsupported condition term, and the HUD countdown leaves as before.

## 5. Other build items

- Refresh the drifted line references in `scenarios/m03_ghost_in_the_machine/VM_INTEGRATION.md` (item M4 of `tmp/handover/vl1/REVIEW_m03.md` in the main checkout). Checked against this branch's erb:

| md line | Now says | Should say |
|---|---|---|
| 25 | `vm_flags_json` (line 108) | unchanged |
| 26 | `flags_for_vm` (line 2160) | line 2531 |
| 27 | `acceptsVms` and `acceptsVmLabels` (lines 2157-2158) | lines 2528-2529 |
| 28 | `vm_launcher_zero_day` (line 2121), `vm_object` (line 2128) | lines 2491 and 2498 |
| 51 | the four tasks (lines 327-369) | lines 327-370 |
| 52 | `flagRewards` (line 2169) | line 2540 |
| 53 | all-four checks (lines 1274-1300) | lines 1313-1336 |
| 54 | `concludeRequires` (lines 511-517) | lines 517-524 |
| 57, 72 | `operational_log_content` (scenario line 80) | unchanged |
| 72 | "The code comment at line 2208 calls the text verbatim" | the comment is not found in erb now (the transaction log item is erb:2579-2585 and uses `operational_log_content`); reword to name the item, not a comment line |
| 13 | `mission.json` line 6 | unchanged |
  The md also quotes SecGen file lines (`m03_ghost_in_the_machine.xml:320`, `:281-296`): those belong to the SecGen mirror refresh (M1) and are not touched here. The erb Ruby header comment at erb:75 (M4's second bullet) is out of scope: do not read or edit it.
- Commit the test, route, erb, ink and compiled-ink changes as one landing after the full run; stage by explicit path.

## 6. Owner calls

- **O1 (open, goes to the owner through BE0; nothing built).** After the sale, Sterling's recruited route plays "One hospital on Danny's survey was sold last night, and we don't know which." (debrief.ink:351-356, no recruited split). With T3, T6 and T7 the player has watched Sterling sign off the sale and then turned her, so "we don't know which" from the handler reads false. Options: (a) no change (recommended before the lift: settled outcomes, 0 lines); (b) one recruited twin of line 353 and 355, about one voiced line, for example "Sterling knows which one sold. We'll let her tell us when it won't burn her." (owner wording needed), plus a credit split at erb:223 if wanted.
- Closed: O2 (HUD "SOLD": no change), O3 (sender is "V. Sterling").

## 7. Left open

- Q1 (owner): "Sterling wants his notes" appears in T3, T5 and T7 (section 2.4). The calls fixed all three lines. If the owner wants one fewer, the cheapest cut is T5 to "I haven't answered her."
- C1b depends on the order of two engine ticks on chat close (the live leg L7).
- Not traced line by line: whether the opener line T4 reads cleanly when the screen line at 36 is already past. r106 plays it.
- The F11 contradiction is the only route where the story says two things; O1 decides.
