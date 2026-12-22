# m03 Ghost in the Machine: PX lift plan (row 11, show the sale on site)

Stream MI2. Branch design/m03-lift. Plan only: this file changes no scenario, ink or test file. All `erb:` numbers are `scenarios/m03_ghost_in_the_machine/scenario.json.erb` as on this branch before any lift edit; `ink:` numbers are in `scenarios/m03_ghost_in_the_machine/ink/`. Re-read each anchor before editing. Edit each file from the bottom upwards, because the line numbers move as soon as the first edit lands.

## 1. Where it stands

About 1 s after the sale clock ends (erb:3124-3135, timer `next_site_sale`, 20 min from `flag_ftp_submitted`, cancelled by `danny_named_sites`, sets `next_site_sold`), HaX texts and the countdown leaves the HUD. The Market Board in the keycard-locked server room turns SOLD (erb:2419-2422, red emitter erb:2396). Danny's workstation does not change and nobody in the building reacts. Nothing else on site shows the sale.

HaX's sold text (erb:1510-1518) promises "The ZD-S-214 site list can still get it patched" on every non-KO route. On the left route Danny has walked out (erb:3073-3081) and is hidden (erb:3082-3087), so the promise is false. Most players meet the sale only as that text, because the clock usually runs out before Danny is met.

Debrief (`m03_closing_debrief.ink` 321-367) and credits (erb:221-224) already split sold, sold and named, sold and KO, exposed or left and not sold. They stay as they are.

Timer facts a builder needs: the timer holds while the player is in a chat, call, notes screen or VM session (`waitUntilIdle`, erb:3132; `scenario-timer-dispatcher.js` in `public/break_escape/js/ui/`) and fires on the first idle frame after it closes. So the sale never lands in the middle of a line of ink. Ink variables whose names match a scenario global are synced into the story at every chat open (`npc-conversation-state.js:975-1029`), so an ink VAR named `next_site_sold` is current whenever Danny's or Sterling's ink reads it. Ink-local VARs (names that are not scenario globals) are saved and restored per NPC, including across a reload (R3 N1: the state manager restores them). The comment at `m03_npc_victoria.ink:91`, which said ink locals are not restored after a reload, is corrected in the build.

## 2. Changes

Build order: C1 and C1b, then C2 and C3 (data), then C4 to C8 (ink, one voicing pass after `npc-dialog-review`). Voiced means a new TTS line is needed (the Narrator speaks narrator lines; see `tts-audio`). The dialogue lint bans variables inside voiced lines, and none of the new lines has one.

### C1. HaX on the left route: stop promising a list (erb, no voicing)
Anchors: erb:1510-1518 (HaX mapping `global_variable_changed:next_site_sold`); erb:1624-1632 (its KO twin); last HaX mapping row ends at erb:1918, list closes at erb:1919.
1. Edit in place, erb:1512. Condition becomes `value === true && globalVars.debrief_played !== true && globalVars.danny_ko !== true && globalVars.danny_fate !== 'left'`. The eventPattern, onceOnly, delay and message are unchanged. Add a sentence to its `_comment` naming the left twin.
2. Append one mapping after erb:1918 (add the comma after that `}`): `eventPattern` `global_variable_changed:next_site_sold`; `condition` `value === true && globalVars.debrief_played !== true && globalVars.danny_ko !== true && globalVars.danny_fate === 'left'`; `onceOnly` true; `sendTimedMessage` `{ "delay": 1000, "message": "Too late. The next hospital's just been sold." }`. This is the same text as the KO twin (erb:1630).
3. The three sale rows (erb:1512, the new row, erb:1626) are disjoint on `danny_ko` and `danny_fate` and each is onceOnly, so one text per route. The new row needs its own `danny_ko !== true` because a left Danny can also be knocked out (erb:1906-1911 shows a left plus KO state); that state falls to the KO twin.
- Conditions use `value`, `name`, `data.*`, `globalVars.*` and `&&` only (`npc-manager.js:42-51`; any other term makes the whole chain false, `:113`). Appended last, so no index drift for existing rows; the new row's index is the current length of HaX's `eventMappings` (the s2 test's `M('agent_0x99', n)` helper).
- Voiced: no (phone text). Globals: none new. Routes that see it: left, not KO, not after the debrief.

### C1b. HaX: drop "That sale's still live" when the sale has already run (erb, no voicing)
Anchors: erb:1686-1699, the two M5 rows. Exposed row sendTimedMessage is at erb:1691, left row at erb:1698.
- Add `"skipIfGlobal": "next_site_sold"` inside each `sendTimedMessage` object, giving `{ "delay": 6000, "message": "He's not giving us the list tonight. That sale's still live.", "skipIfGlobal": "next_site_sold" }`. The engine checks it at delivery, not at the event (`npc-manager.js:2978`, `:4603`, and at held release `:2447`, `:2475`).
- Why: Danny's leave or expose chat sets `danny_fate` inside the chat. If the sale clock is due during that chat, both HaX texts are held until the chat closes and then arrive close together ("still live", then "just been sold").
- Unverified: whether `next_site_sold` is already set at the delivery tick that releases the held text, or lands a tick later (the dispatcher and the text queue run separately on close). Live leg L7 decides. If L7 still shows both texts, stop and report; do not invent a second mechanism.
- Voiced: no. Routes: exposed and left, sale due during Danny's chat.

### C2. Danny's workstation shows the request (data, no voicing)
Anchors: erb:3006-3033, the pc "Danny's Workstation"; header observation at erb:3013; the last file ("Personal notes (unsent)") ends at erb:3031, the contents list closes at erb:3032.
1. Add `observationVariants` after the pc's `observations` at erb:3013: `[ { "condition": "globalVars.next_site_sold === true", "value": "Danny's computer, unlocked. Open on his own files, with the inbox flagged. Click a file to read it." } ]`. The base text stays "Danny's computer, unlocked. Open on his own files. Click a file to read it."
2. Add a third item after erb:3031 (comma after that `}`): `type` `text_file`; `name` `Inbox` (file names have no variants, so the name is static); `takeable` false (a copy taken before the sale would hold the old text); `readable` true; `text` `No new messages.`; `textVariants` `[ { "condition": "globalVars.next_site_sold === true", "value": "From: V. Sterling\nThe client wants your network notes for the next site. Send them tonight." } ]`; `observations` `Danny's mail.`
- The mail names no hospital: the never-named debrief says "we don't know which" (debrief.ink:353-355) and the credit says "somewhere on the 214-site survey" (erb:223). "Client" is the cover story she gave Danny (danny_choice.ink:61, 74) and "site" is how a boss keeping a cover in writing would say it. It carries no time (the phone clock stamps HaX in game time; a fixed time would sit in the future).
- Engine: `resolveObjectField` (`public/break_escape/js/utils/conditional-text.js:128-141`) is used for the file's `text` and `observations` (`minigames/container/container-minigame.js:433, 468-469, 2620`) and for the header (`:1080-1082`). All are read when the screen opens: a player with the screen open at the sale sees the old text until they close and reopen; a reload shows the new text.
- Drop-Site Terminal: unchanged (it is a VM flag station near erb:2491-2545).
- Voiced: no. Globals: none. Routes: any route with the sale and a reachable office; most useful where C4 or C5 points at it.

### C3. Declare the new ink variables (no player text)
- `ink/m03_danny_choice.ink`, after the VARs at line 15 (`rest_quiet`): `VAR next_site_sold = false // Synced scenario global, read only` and `VAR danny_inbox_told = false // ink-local: the unanswered message has been mentioned once (opener or re-talk)`.
- `ink/m03_npc_victoria.ink`, after the VARs ending at line 92: `VAR next_site_sold = false // Synced scenario global, read only`; `VAR sterling_sale_call_heard = false // ink-local: the sale line has played once (night_on_call or idle)`; `VAR sterling_refusal_heard = false // ink-local: line 927 "I said I'd deal with it myself" has played (C8)`.
- `next_site_sold` is already a scenario global (erb:3278, default false; written by the timer, erb:3134), so it syncs with no list to edit. Neither ink writes it, so the read-only import guard does not apply. The three ink-local names (`danny_inbox_told`, `sterling_sale_call_heard`, `sterling_refusal_heard`) are not scenario globals (searched the erb and every ink: no hit) and must not be added to the scenario's globals. Recompile both inks (the committed `.json` beside each `.ink`).

### C4. Danny's opener: the message waits (ink, voiced: Narrator)
Anchor: `m03_danny_choice.ink` knot `start`, after line 36 (the "On the screen, a folder is still open" line), before the sitting-in-the-dark line at 37.
```
{ next_site_sold:
    ~ danny_inbox_told = true
    Narrator: Over the folder, a new message from Sterling sits unanswered.
}
```
- Routes: first meeting only, when the sale has already run (sold before Danny is met). A KO'd Danny has no chat (`interaction-reach.js:689` skips KO sprites), so the KO route never reaches it. The opener plays once (re-entry guard at lines 27-29; a reload resumes at `the_question`, line 32). A close before the first choice replays the whole opener, line included; that is the scene replaying, not a second telling.
- Sets `danny_inbox_told` so C5 stays quiet afterwards (one telling of "the message is unanswered").

### C5. Danny, exposed, re-talk: Sterling has written (ink, voiced: Danny)
Anchor: `m03_danny_choice.ink` knot `after_choice`, the exposed greeting at lines 183-185.
```
{ danny_fate == "exposed":
    { next_site_sold and not danny_named_sites and not danny_inbox_told:
        ~ danny_inbox_told = true
        Danny Foster: Sterling's messaged me. I haven't answered.
    - else:
        Danny Foster: Still here. Was there something else?
    }
}
```
- Plays on the first re-talk after the sale, once, only while the sites are unnamed. It names the act ("messaged me") so the player is not left guessing, and leaves the content to the Inbox. After it, or after C4, or once the list is out, the old greeting returns. The list choice (line 193) stays open and still leads to `next_job` and the "rung after the sale" debrief (debrief.ink:343).
- The re-talk path: `expose_done` sets `rest_quiet` and `#exit_conversation` then diverts to `after_choice` (lines 152-160), which consumes `rest_quiet` in that pass; the next talk reaches the greeting. r105 must confirm the line shows on the first re-talk.
- Routes: exposed only. Left (Danny hidden), protected (never sells), KO (no chat) never reach it.

### C6. Sterling's confrontation: the phone shows the payment (ink, voiced: Narrator)
Anchor: `m03_npc_victoria.ink` knot `nighttime_confrontation`, after the closing `}` of the alerted/not-alerted opener at line 697, before "You came back after hours" at 698.
```
{ next_site_sold:
    Narrator: Her phone lies on the table, lit with a payment notice.
}
```
- Source check: the scene is the conference room, and it has a table (victoria.ink:140). Nothing between 685 and 832 mentions or denies a sale, a phone or a payment. Both branches get the line.
- Fit: on the alerted branch she already has her car keys in her hand (694), so the phone is still on the table while she packs up. No fact about where the table stands is needed.
- Routes: every route where the sale lands before her fate is set, left included. It is skipped when the player backs out of the final choice with "Not yet" (`confront_held`, 688-690) and on a reload (`victoria_night_opened`, :125); a replay of the opener repeats it with the rest of the scene.

### C7. Sterling on her call after the sale (ink, voiced: Sterling)
Anchors: `m03_npc_victoria.ink` knot `night_on_call` (916-932), the not-alerted branch at 925-929; knot `idle` (959-1001), the not-alerted line at 991-992. The new line is the same recording in both places.
1. `night_on_call` not-alerted. Line 927 stays in every not-alerted first look-in; after the sale the new line follows it. Also set `sterling_refusal_heard` here (C8):
```
Narrator: Sterling is on the phone by the window, her back to the door, voice low.
Victoria Sterling: No. Not tonight. I said I'd deal with it myself.
~ sterling_refusal_heard = true
{ next_site_sold and not sterling_sale_call_heard:
    ~ sterling_sale_call_heard = true
    Victoria Sterling: The buyer gets the notes. If Danny won't send them, I will.
}
Narrator: She doesn't seem to have heard you come in. You ease back out before she turns round.
```
2. `idle` not-alerted (line 992). The existing narrator line stays; after the sale the new sentence follows it alone, once in total:
```
Narrator: Sterling's still on the phone, her back to the door.
{ next_site_sold and not sterling_sale_call_heard:
    ~ sterling_sale_call_heard = true
    Victoria Sterling: The buyer gets the notes. If Danny won't send them, I will.
}
```
- The alerted branches (922-924 and 990) are unchanged. The idle knot has no `#speaker` tag; the Sterling line carries its name prefix, as line 995 does.
- Reach, traced: `start` sends a night look-in to `night_on_call` only while `night_confrontation_ready` is false, her fate is "" and she has not gone (lines 105-133). After the first look-in `sterling_on_call_seen` is true and `idle` stops re-entering `start` (965-967), so a later look-in prints the idle line. Hence the second place. If the fourth flag was the last (the confrontation is armed as the clock starts), C7 never plays; C6 covers that case.

### C8. The reckoning's callback needs the refusal to have been heard (ink, no new text)
Anchor: `m03_npc_victoria.ink` knot `the_reckoning_close`, lines 827-830:
```
{ sterling_on_call_seen:
    Victoria Sterling: One more thing. You stood in my doorway earlier. At night that window's a mirror.
    { sterling_refusal_heard:
        Victoria Sterling: My associates offered to deal with you. I said I'd do it myself. I still might.
    }
}
```
- Line 828 keeps its present gate (`sterling_on_call_seen`). Line 829 alone is gated on `sterling_refusal_heard`, which only the not-alerted `night_on_call` sets, where line 927 plays.
- Gap on main this fixes: an alerted first look-in (922-924) also sets `sterling_on_call_seen`, so line 829 plays at the reckoning although the player never heard "I said I'd deal with it myself". After this change that callback is skipped on the alerted route.
- Save games: a game saved before this change has `sterling_refusal_heard` false in the saved story, so a player who had already heard 927 loses the line 829 callback at the reckoning. Accepted; line 828 still plays.
- Voiced: no new text (both lines are already voiced). Routes: every route that reaches the reckoning after a night look-in.

### C9. Danny's list line knows the sale has happened (ink, voiced: Danny)
Anchor: `m03_danny_choice.ink` knot `next_job`, line 134 ("Take them. Get them patched before she sells the next one.").
```
{ next_site_sold:
    Danny Foster: Take them. And get them patched.
- else:
    Danny Foster: Take them. Get them patched before she sells the next one.
}
```
- Why: with C4 the player has just seen, in the same scene, that the sale has gone through. The old line speaks as if it had not, and it still reads right when no sale has happened, so it stays for that case. The new line does not say "sold" (R3 N7: the text is "Take them. And get them patched.", replacing "Get them patched before anyone uses them").
- Ink comment (R3 N2): "Of course there's a next one" (`next_job`, line 133) means the job after this one, not a further sale of this site; no text change, a one-line comment above it says so.
- Voiced: yes (the old line keeps its cached audio). Routes: any route where the sale ran before the list choice (sold before Danny is met; exposed, then sold, then the list choice).

### 2.0 R3 calls built with the plan
N1 (comment fix, r107 reload, L5 reload step), N2 (ink comment in `next_job`), N5 (L12 night look-in), N6 (L3 split into L3a and L3b), N7 (T8 text). N3: no declared global records that the player read the Inbox mail (the Inbox is a new file with no `onRead`), so T4 and T5 are not gated on it and none was added.

### 2.1 Not changed
Debrief, credits, Market Board text and emitter, the Drop-Site Terminal, the walk-out (already on main, erb:3065-3081), and the HUD countdown (it leaves as now; no "SOLD" label is added). No office-life, lock or revoke_card additions: Ffion and Terry have no reason to know of the sale, `lock_screen` on Danny's PC would hide C2, and a card revoke adds late friction.

### 2.2 Routes: who or what on site shows the sale
HaX text is the phone; "on site" is what the player can stand next to. Debrief and credit lines are from `m03_closing_debrief.ink` (`architect_investigation`) and erb:221-224, unchanged.

| Route | HaX text | On site, who or what shows it | Debrief line, credit |
|---|---|---|---|
| Sold before Danny is met (fate "") | erb:1512 row: "...just been sold. The ZD-S-214 site list can still get it patched before they use it." (true: Danny is reachable) | C4 Danny's opener (every first meeting); C9 if he names the sites. Inbox mail (C2). Board (server room). Sterling: C7 on a look-in, C6 at the confrontation, if her fate is not yet set | Never named: debrief.ink:353 (Danny's) or 355 (Danny Foster's); credit erb:223. Named later: 343 (341 recruited); credit erb:222 |
| Exposed, then sold | erb:1512 row (same text; the earlier "He's not giving us the list tonight. That sale's still live." is dropped only if the sale was already due, C1b) | C5 Danny's re-talk (first, once); C9 if he names the sites. Inbox mail. Board. Sterling C7 / C6 if her fate is not set | Never named 353 or 355; named after the sale 343 (341 recruited). Credits erb:223 / erb:222 |
| Left, then sold, before Sterling's confrontation | New left twin: "Too late. The next hospital's just been sold." | Danny gone (his chair is empty, ink:186-188). Inbox mail (nothing points at it). Board. **Sterling: C6 at the confrontation, C7 on a look-in.** This is the route C6 and C7 exist for | 353 or 355; credit erb:223. Credit erb:216 also reads "LEFT TO CHOOSE, phone off, whereabouts unknown" |
| Left, then sold, after Sterling's fate is set | Left twin | Inbox mail and Board only. No Sterling beat (fate set, `after_choice`), Danny gone. **Stays at 3. Accepted by the owner: only the debrief is left to play.** | 353 or 355; credit erb:223 |
| Danny KO (before or after his decision) | KO twin (erb:1626): same text as the left twin | Danny is on the floor, no chat. Inbox mail readable. Board. Sterling C7 / C6 if her fate is not set | 347 or 349 ("...the slow way."); credit erb:223 |
| Protected or named (no sale) | None. Timer condition or cancel stops it (erb:3130-3131) | Board reads LOT WITHDRAWN once named (erb:2421). No sale to show | Named, not sold: 337 (335 recruited); credit erb:221 |
| Debrief before the sale (exposed or left) | None | None | Exposed 358, left 360 ("The sale was still open when we pulled you out..."); unmet 363 or 365; credit erb:224 |
| Recruited Sterling | As the Danny route above | Sale before her fate: C7 and C6 play, then she is recruited. Sale after her fate: as the "after her fate" row | Recruited variants 335 / 341 when named. Never named: the shared 353 / 355 (open call O1, section 6). Credits as above |

At the reckoning, the callback "I said I'd do it myself" (line 829) plays only on a route whose first night look-in was not alerted (C8); line 828 plays on both.

### 2.3 Every new or changed player-facing line
| # | Where | Speaker | Text | Voiced | Condition |
|---|---|---|---|---|---|
| T1 | HaX, new row appended after erb:1918 | Agent HaX | "Too late. The next hospital's just been sold." | no | sale ran, not after the debrief, not KO, `danny_fate === 'left'` |
| T1b | HaX erb:1512 | Agent HaX | unchanged text; condition now excludes left | no | as C1 step 1 |
| T2 | pc header, erb:3013 `observationVariants` | observation | "Danny's computer, unlocked. Open on his own files, with the inbox flagged. Click a file to read it." | no | `globalVars.next_site_sold === true` |
| T3 | Inbox `text`, new item after erb:3031 | file | before: "No new messages." After: "From: V. Sterling\nThe client wants your network notes for the next site. Send them tonight." | no | after = `globalVars.next_site_sold === true` |
| T4 | danny_choice.ink `start`, after 36 | Narrator | "Over the folder, a new message from Sterling sits unanswered." | yes | `next_site_sold`; sets `danny_inbox_told` |
| T5 | danny_choice.ink `after_choice`, 183-185 | Danny Foster | "Sterling's messaged me. I haven't answered." | yes | exposed, `next_site_sold and not danny_named_sites and not danny_inbox_told` |
| T6 | victoria.ink `nighttime_confrontation`, after 697 | Narrator | "Her phone lies on the table, lit with a payment notice." | yes | `next_site_sold`; both branches |
| T7 | victoria.ink `night_on_call` after 927 and `idle` after 992 | Victoria Sterling | "The buyer gets the notes. If Danny won't send them, I will." | yes | not alerted, `next_site_sold and not sterling_sale_call_heard`; once in total |
| T8 | danny_choice.ink `next_job`, line 134 | Danny Foster | "Take them. And get them patched." (old line "Take them. Get them patched before she sells the next one." stays when there is no sale) | yes | `next_site_sold` |

No other line changes. Voiced lines: five (T4 to T8): two Narrator (T4, T6), three character (T5 and T8 Danny, T7 Sterling). T7 is one recording used in two knots. Line 927 and the reckoning lines 828-829 keep their text and their audio.

### 2.4 One telling per fact
Each fact, and the lines that carry it:
- "The next hospital has sold": HaX text (the phone) and the Market Board (SOLD, erb:2420). This is the existing pair: the phone tells it, the board shows it where a player can stand. T1 is the same sentence as the KO twin; no new line says "sold" or "sale". The board is only seen in the server room, so most players meet the fact once. Kept as is.
- "The payment has arrived": T6 only (the phone's notice). The board says delivery is in progress, a different step. The debrief's "the buyer paid for a hole that's already shut" (343) comes after the closing and is a different fact (the hole is patched).
- "Sterling has written to Danny and he has not answered": T4 (opener), or T5 on a re-talk. T4 sets the VAR T5 tests, so a player who heard T4 never hears T5. T2 is a pointer to the Inbox, not a retelling.
- "Sterling wants his notes": T3 (written, in the Inbox). T4 and T5 say only that she has written and he has not answered, and do not say what for.
- "Sterling will see the buyer gets them herself": T7 only. It adds a fact T3 lacks (she will do it if he will not). A player can meet both T3 and T7: the mail makes the demand, the call shows she has a fallback.
- "Get the sites patched": T8 on a sale route replaces the old line; no route gets both. HaX's "can still get it patched" (erb:1516) is a phone text from a different speaker earlier in the route and is untouched.
- HaX's earlier "He's not giving us the list tonight" (erb:1691, 1698) and its "can still get it patched" (erb:1516) are old text and untouched; the proof run records their order (L2).
- No line says the same thing twice in one scene: C4, C5 and C9 are in Danny's chat and each says a different thing (the message exists; he has not answered; take the sites and get them patched). C6 and C7 are Sterling's: the payment shows on the phone, the call is about the notes.

## 3. Tests and route files

Run before and after: `bin/test-js` or plain `node` per file (never `node --test`); `tools/run-ink-routes.sh`; `ruby tools/check_mapping_index_drift.rb`; `bin/rubocop` is not needed (no Ruby touched). Recompile both inks first. Grep `test/`, `scripts/` and `tools/video` for the edited ids and text before hashing (found today: `scripts/ink_runtime_check/m03_routes/r55_s3_sterling_gone_call.json` names `night_on_call` and the "voice low" line, which must still pass; `tools/video/takes/m03/t16d_desktop.mjs` and the two m03 trailer edit lists open Danny's desktop, so check they do not pick a file by position).

Edit these existing tests (all in `test/js/`):
- `m03-phase2-s2-mappings.test.mjs`. The test at line 133 reads HaX row 69 (erb:1512) and still passes (an unset `danny_fate` is not 'left'). The test at line 750-763 reads row 80 (erb:1626, KO twin). Add: (a) the new left twin, its eventPattern, delay 1000, onceOnly, message; (b) a disjointness check over `danny_ko` x `danny_fate` (`''`, `exposed`, `left`, `protected`) x `debrief_played` for the three sale rows: exactly one fires when the sale ran and the debrief has not played, except protected (the timer never ran); (c) both M5 rows carry `skipIfGlobal: 'next_site_sold'` (find them by `eventPattern` `global_variable_changed:danny_fate` and their message); (d) a rig chain beside the one at line 739: `r.set('danny_fate','left'); r.ftp(); r.tick(30*MIN)` gives one text matching `/Too late\. The next hospital's just been sold\.$/` and none matching `/can still get it patched/`.
- `m03-phase2-s1-data.test.mjs`. Add: the pc contents have a third item named "Inbox", `takeable === false`, base text "No new messages.", and `textVariants` resolve to the mail only when `next_site_sold` is true; the mail contains no hospital name, no digit and no "sold"; the pc `observationVariants` resolve and still contain "Click a file to read it." The board tests (line 124-145) stay as they are.
- `m03-phase2-s4-credits.test.mjs` and `m03-phase2-s0-probes.test.mjs`: unchanged; run them.
- Also run every `test/js/m03-*.test.mjs` (the reload-replay test touches ink variables) and `test/js/run-ink-routes.test.mjs`.

Add ink routes in `scripts/ink_runtime_check/m03_routes/` (r104 is the highest today; r105 onward are free). Format as r55 and r65: `set`, `talk` with `knot` and `picks`, `said` and `notSaid`, `reload`.
- `r105_px_exposed_sale_retalk.json`: sale false, Danny exposed; first re-talk says "Still here. Was there something else?". Set `next_site_sold` true; first re-talk says "Sterling's messaged me. I haven't answered." and not "Still here"; second re-talk says "Still here" and not that line; the list choice is present and its pick plays `next_job`, which says "And get them patched." and not "before she sells the next one". Repeat with `danny_named_sites` true: T5 never plays. Fail-first on the old ink.
- `r106_px_sale_before_danny_met.json`: fate "" and sale true: the opener says T4 once, between the screen line and the dark-office line; pick `next_job` (the list choice): it says T8 ("Take them. And get them patched.") and not the old line; the first re-talk after an expose pick says "Still here" and not T5 (T4 set the VAR). With sale false the opener has no T4 line. A KO'd Danny (`danny_fate` "ko") never reaches it.
- `r107_px_sterling_call_after_sale.json` (R3 N1: the runner has `"reload": "page"`, which restores ink locals; r107 replays `night_on_call` after a page reload and T7 does not repeat): not alerted, `clone_call_done`, sale true, `sterling_on_call_seen` false: `night_on_call` says "I said I'd deal with it myself" and then "The buyer gets the notes. If Danny won't send them, I will." in that order; a second look-in (knot `idle`) prints the old idle line, not T7. Alerted: the old lines both times and no T7. Sale false: the old line only.
- `r108_px_sterling_idle_after_sale.json`: `sterling_on_call_seen` true (first look-in was before the sale), sale true, not alerted: knot `idle` says the narrator line then T7 once; the next idle says the old line only. Alerted: old line. `night_confrontation_ready` true: no call line at all.
- `r109_px_sterling_confrontation_sale.json`: `night_confrontation_ready` true, sale true, alerted and not alerted: "Her phone lies on the table, lit with a payment notice." sits between the opener narration and "You came back after hours"; sale false: no such line. Also fate "recruited" later in the same route (T6 then the recruit lines run unchanged).
- `r110_px_reckoning_callback.json` (C8). Each leg plays the first look-in, then the reckoning (knot `the_reckoning_close`):
  - alerted first look-in (sale false, then sale true): line 828 ("You stood in my doorway earlier") plays and line 829 ("I said I'd do it myself") does not;
  - not alerted, sale false: the look-in says line 927, the reckoning plays both 828 and 829;
  - not alerted, sale true: the look-in says 927 and then T7, the reckoning plays both 828 and 829;
  - `sterling_on_call_seen` seeded true with no look-in played (as a game saved before this change): 828 plays, 829 does not.
- `r111_px_next_job_no_sale.json`: Danny exposed or unmet, sale false: the list choice plays the old "before she sells the next one" and not T8.
- r58, r59, r60 and r65 already name the sale in the debrief; run them. Add `r112_px_debrief_sale_routes.json` only if r60 does not already quote 343, 353 and 358/360 for the left and exposed fates.
- Quoting from route files: assertions use substrings, never full codes; none of these routes carries a flag, PIN or code.

After the erb edits land (C1, C1b, C2), refresh `VM_INTEGRATION.md` (section 5) and prove it. C1's new row after erb:1918 moves every erb line below it, including the VM keys at 2491-2545, so the numbers in section 5's table are today's, not final. The proof: for each key the md names (`vm_flags_json`, `flags_for_vm`, `acceptsVms` and `acceptsVmLabels`, `vm_launcher_zero_day`, `vm_object`, the four task ids, `flagRewards`, the all-four checks, `concludeRequires`, `operational_log_content`), find it in the erb with `ruby tools/scenario_grep.rb` (or read the line range; never the Ruby header) and confirm the md's number matches that line. Do not copy any flag text into the md or the log.

## 4. Live proof

Port 3997 from this worktree, seeded with `new-game --set`, a test copy and never a game row (no `db:*` tasks, no :3002). One browser session at a time. To make the sale fire without waiting, rewind `_timerStartTimes.next_site_sale` after setting `flag_ftp_submitted`. A real tap-to-walk talk to Danny is part of L2 and L3 (not only `openChat`). For each leg record, in order, the globals that were set, every HaX text with its order, the on-site line, the debrief line quoted and the credit quoted.

| Leg | Set up and do | Must see | Debrief line and credit to quote |
|---|---|---|---|
| L1 left, then sale, never named | fate left (chat closes, Danny walks out), rewind, sale fires; open the Inbox; reload and open it again | One HaX text: "Too late. The next hospital's just been sold." (no list promise); Danny absent; Inbox mail; no "still live" after it | debrief.ink:353 or 355; credit erb:223 and erb:216 |
| L2 exposed, then sale, then named | fate exposed, rewind, sale fires; re-talk; take the list choice | "Sterling's messaged me. I haven't answered." once, then "Still here" on a second re-talk; the list choice says "And get them patched."; the order of HaX's "He's not giving us the list tonight. That sale's still live." and "...can still get it patched..." recorded | debrief.ink:343 (341 recruited); credit erb:222 |
| L3a sale before Danny is met, sites named later | fate "", rewind, sale fires, then walk in and talk, take the list choice (game 1: the debrief names the buyer's site) | The opener line "Over the folder, a new message from Sterling sits unanswered."; HaX text with the list promise; the list choice says "And get them patched."; after expose no T5 | named: 343, credit erb:222 |
| L3b sale before Danny is met, sites never named | as L3a, but take no list choice (game 2: the debrief does not name the buyer's site) | The opener line; HaX text with the list promise; after expose no T5 | not named: 353 or 355, credit erb:223 |
| L4 workstation open at the flip | open the PC, leave it open, let the sale fire | Old text until closed and reopened; reload shows the new text | none |
| L5 Sterling first look-in, then the reckoning | not alerted, clone call done, flags incomplete, sale true; later play the confrontation to the reckoning | Line 927 then T7 ("The buyer gets the notes. If Danny won't send them, I will.") in `night_on_call`; second look-in shows the old idle line. Second leg with `sterling_on_call_seen` true: T7 in idle once. After T7, reload and look in again: T7 does not replay (R3 N1). Alerted leg: old lines at the look-in, and at the reckoning line 828 plays and line 829 does not; not-alerted: both play | none |
| L6 Sterling confrontation | left route, sale before her fate, then confront (alerted and not) | "Her phone lies on the table, lit with a payment notice." between the opener and "You came back after hours" | the final debrief line for the chosen fate; credit erb:223 |
| L7 clock due during Danny's chat | start the chat at about 19 min from the FTP flag, leave Danny to decide (and a second leg: expose), close | One HaX text only. If both "still live" and "just been sold" appear, record the order and stop (C1b caveat) | left: 353 or 355; exposed: per the next leg |
| L8 KO | knock out Danny before the sale | KO twin text; Inbox readable; no T4 or T5 | 347 or 349; credit erb:223 |
| L9 protected or named | protected, or named the list in Danny's scene | Timer never fires; board LOT WITHDRAWN once named | 337 (335 recruited); credit erb:221 |
| L10 debrief before the sale | left, then exposed, then unmet; pull the player out before the clock | No sale text on site or on the phone | 360; 358; 363 or 365; credit erb:224 |
| L11 the route that stays at 3 | left, Sterling's fate set first, sale after | Board and Inbox only; HaX left twin; confirm no beat on site | 353 or 355; credit erb:223 |
| L12 recruited, sale, never named | night look-in before Sterling is alerted (so T7 can play), then the sale, then recruit her | The phone line (C6) and T7 play, then the shared 353 or 355 plays ("we don't know which"): record this for O1 | 353 or 355; credit erb:223 |

Debrief and credit lines to quote verbatim are the ones listed in section 2.2. Every leg also confirms: no `console.error` about an unsupported condition term, and the HUD countdown leaves as before.

## 5. Other build items

- Refresh the drifted line references in `scenarios/m03_ghost_in_the_machine/VM_INTEGRATION.md` (item M4 of `tmp/handover/vl1/REVIEW_m03.md` in the main checkout). Run it after the erb edits land, then prove it as the last paragraph of section 3 says. These numbers are checked against this branch before any lift edit; every number after erb:1918 grows by the length of C1's new row, so recompute them from the erb at that point:

| md line | Now says | Should say today |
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
  The md also quotes SecGen file lines (`m03_ghost_in_the_machine.xml:320`, `:281-296`): those belong to the SecGen mirror refresh and are not touched here. The erb Ruby header comment at erb:75 is out of scope: do not read or edit it.
- Update `scenarios/m03_ghost_in_the_machine/STORY_FACTS.md` for the three new facts (Sterling mails Danny for his network notes after the sale; on the phone she says the buyer gets them and she will send them herself if Danny will not; the buyer's payment shows on her phone):
  - the order-of-play step 7 summary (`:56`): add what Danny's scene, workstation and Sterling now show once the sale has run;
  - the Danny entry (`:103`): he has had a message from Sterling asking for his network notes (only if the sale has run) and has not answered; after the sale he says "Take them. And get them patched." instead of "before she sells the next one";
  - the Victoria Sterling entry (section 4, `:94-100`): her night call after the sale (the buyer gets the notes, she will send them herself) and the payment notice on her phone at the confrontation; her "I said I'd do it myself" callback plays only after the not-alerted look-in;
  - the `next_site_sold` row (`:247`): add "Danny's inbox, Sterling's call and confrontation" to its readers.
  Proof: a grep of the file for "notes" in the build review shows the three entries and no stale statement that the sale shows only on HaX and the board.
- Commit the test, route, erb, ink, compiled-ink and facts changes as one landing after the full run; stage by explicit path.

## 6. Owner calls

- **O1 (open, goes to the owner through BE0; nothing is built for it).** After the sale, Sterling's recruited route plays "One hospital on Danny's survey was sold last night, and we don't know which." (debrief.ink:351-356, no recruited split). With T3, T6 and T7 the player has watched Sterling take the payment and promise the notes, and then turned her, so "we don't know which" from the handler reads false. Options: (a) no change (recommended before the lift: settled outcomes, 0 lines); (b) one recruited twin of line 353 and 355, about one voiced line, for example "Sterling knows which one sold. We'll let her tell us when it won't burn her." (owner wording needed), plus a credit split at erb:223 if wanted.

## 7. Left open

- C1b depends on the order of two engine ticks on chat close (live leg L7).
- Not traced line by line: whether the opener line T4 reads cleanly when the screen line at 36 is already past. r106 plays it.
- The recruited route where the debrief says "we don't know which" is the only route where the story says two things; O1 decides.
