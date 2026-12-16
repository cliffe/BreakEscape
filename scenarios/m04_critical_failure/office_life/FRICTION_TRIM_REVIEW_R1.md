# m04 friction trim: build review R1 (16 Dec)

Build reviewed: 8176283b31, 93e03da314, 4c4c11b351, 16e975ff22, f6a18a20c6 on top of the plan 3e6748df6f (branch feat/m04-office-delta). Review only: no scenario, ink or test file was changed.

Counts: **B 0, M 3, m 12**.

## Gates (re-run by the reviewer)

| Gate | Result |
|---|---|
| `compile-ink.sh m04_critical_failure` | 14 compiled, 0 failed, no diff to the committed JSON |
| validator | 0 errors, 48 warnings (none in the changed lines) |
| dialoguelint | 0 ERROR; briefing max 30 words; the only CHECK is the old `voltage_escape_success` blank-reentry |
| tagdiff `--old` against the snapshot in tmp/handover/missions/m04_office_delta/friction_trim/ | matches the builder's note: `blackout_named` moved to `site_explanation`, `promised_voltage_alive` moved to `orders`, `#exit_conversation` unchanged. The phone ink is unchanged from its snapshot |
| loopcheck / inkcheck, briefing `start` (and `m03_victoria_fate=recruited`) | 6/6 clean ends; 16 paths, 0 failing |
| `node --test test/js/m04*.test.mjs` | 152/152 |
| `check_mapping_index_drift.rb main` | 0 failures (every dropped text kept its mapping and globals) |

run-ink-routes was not re-run (the builder reports 1185 routes, 0 failed).

## Against the plan

- Briefing: at most 5 choice screens (hub of three once-only topics, orders, required stance), 2 at minimum. Done as planned. The orders always play, and so does the stance choice.
- HaX texts: 14 dropped, 3 merged, skips added. No dropped text carried a `targetKnot`, an item or a global that another beat waits on (2k clean). Three of the cuts and merges lost something the player needs: M2, M3 and m9 below.
- "Gate first" `skipIfGlobal: guard_admitted`: correct. The toast is re-tested on release (`stillValid`, npc-manager.js 3331), so a toast held behind the guard chat is dropped. See m12 for the guard-down case.
- `endingCheck: false` on `call_in_after_sweep`: correct on every route. All bring-in routes go through `extract_offer_text` (phone ink 586), which names the unread bench log and the go-bag before the `#ending_check` confirm, so the warning before the ending survives.
- Stance payoff (2d): `promised_voltage_alive` is read by the debrief in both the captured branch (m04_closing_debrief.ink 301) and the escaped branch (309). The stance is now required, so the payoff reaches everyone who promised. OK.

## M (major)

### M1. The "alive" stance answers an order HaX never gives
m04_opening_briefing.ink:152-157. The trim dropped "Whatever force it takes to stop that trigger. But I want Voltage breathing. He knows things." The player is now offered "Stop the trigger, and bring Voltage in alive if I can." straight after "The shutdown only holds once he's dealt with", and HaX replies "That's the order." No such order was given, and "Lives first. Intelligence second." on the other branch also leans on that missing line (2i: a choice answering what wasn't said).
Fix (line 152, the cue and the order in one line):
> Agent HaX: Voltage has his hand on the trigger, and the shutdown only holds once he's dealt with. I want him breathing. He knows things.

(24 words. Two of the three sentences are old voiced lines, so only the joined line needs a new clip.)

### M2. The merged crew hint now reads as a warning against the klaxon
scenario.json.erb:974 and :981. Old meaning across two texts: only Vance can sound the evacuation, the alarm is the ops-desk klaxon, and the call points run through the BMS panel ENTROPY own (so don't pull one yourself). The merged text says "Only Vance can sound the klaxon, and their BMS panel would see it." That tells the player the klaxon tips off ENTROPY, which is the opposite of the old advice and puts off the one action that saves nine lives. It also drops where the klaxon is.
Fix (both mappings):
> Vance's night crew are behind the Hall 2 inverter wall. If those racks go, so do they. Only Vance can sound the evacuation, from the ops-desk klaxon.

(27 words. The call-point caveat can go; Vance's own ink already gives the klaxon as the route.)

### M3. The clock no longer says what zero means, and Nightshade's briefing promise has no payoff
scenario.json.erb:1567, :1568, :1576 (lights texts), dropped text at :1454-1458. The cut Nightshade text was the Blind run A M3 fix: "Nightshade's run the numbers off that box. Bank B won't last till eight. The clock on your screen is when its hydrogen alarm goes." The lights texts now end "Bank B won't last till eight: watch the clock." That brings back the M3 confusion (a countdown with no stated meaning). It also orphans Nightshade's opening line "Get me a real reading off that floor, and I'll tell you how much time we actually have." (briefing :33), which nothing now pays off.
Fix (alerted text, :1567; the other two follow the same pattern):
> Lights are gone in both halls. Voltage saw you, and he's in the plant room with the trigger. Relay's hunting you. Nightshade says Bank B alarms at zero.

(28 words. Not alerted, :1568: "...Nobody's hunting you yet. Nightshade says Bank B alarms at zero." Relay down, :1576: "...Relay's down, nobody's hunting you. Nightshade says Bank B alarms at zero.")

## m (minor)

### m1. The orders never say why to find Vance
m04_opening_briefing.ink:141. The trim dropped "Vance can help once he trusts you. He knows the systems." The briefing still names who to find first (Vance, after the gate) but not why, so "read him before you tell him anything" is the only reason given.
> Agent HaX: Find Robert Vance. He runs the site and knows its systems, but he doesn't know about ENTROPY. Read him before you tell him anything.

(24 words.)

### m2. The briefing lost the villain's cost in lives; the site topic names the operatives twice
m04_opening_briefing.ink:92 and :94. Line 92 ("Three operatives on site: Cipher, Relay and Static. And Voltage.") is repeated in full by line 94, which also places them (P2). The dropped "Don't go in hoping to talk him round. He knows exactly what happens to the night crew. He's costed them." was the briefing's one line that shows Voltage as a villain and the only mention of the night crew before the mid-mission text. Fix: cut line 92 and put the old line back after line 90 (no net line, and the old clip is in the TTS cache):
> Agent HaX: Don't go in hoping to talk him round. He knows exactly what happens to the night crew. He's costed them.

### m3. The directive topic's label assumes the player played m03
m04_opening_briefing.ink:70. Before the trim the player said this after HaX had quoted the directive. Now it is a hub label asked cold, and a player on r40 (m03 never played) has never heard of a "Zero Day directive" (2i).
> + {not asked_directive} [Is this part of something bigger?]

### m4. "That cloner" comes before the kit line introduces it
m04_opening_briefing.ink:96. The site topic plays before `mission_departure` (:167), which is where the cloner is first named.
> Agent HaX: You don't have to fight all of them. Your cover and the cloner in your kit will get you further than your fists. If they make you, you're cleared to.

(29 words.)

### m5. Phone HaX asks for the Voltage stance a second time
m04_phone_agent0x99.ink:950, :959, :961-983. Every player now picks the stance in the briefing. Even so, the "I've got their attack mechanism mapped" and "I've put one of their people down" branches still run `voltage_priority_update` ("Listen. Voltage is worth more to us in a cell...") and offer the same pick again. Fix: in `voltage_priority_update`, branch on `promised_voltage_alive` (declare the VAR in the phone ink). When it is true, skip the re-ask and go to `capture_attempt_acknowledged` after one line:
> You said alive. Hold to it if he lets you.

### m6. The merged FTP text has one skip guarding two different pointers
scenario.json.erb:1184. The merged text points at both the privesc override (flag 3) and the Erlang port (flag 4), but it skips only on `flag_erlang_rce_submitted`. A player who submitted the Erlang flag first never gets the flag 3 pointer. One who submitted flag 3 first is told to pull it "too". Fix: give the now-silent second FTP mapping at :1189-1193 (index unchanged) `"condition": "globalVars.flag_erlang_rce_submitted === true"` and a text with `"skipIfGlobal": "flag_privesc_submitted"`:
> That backdoor shell is already root: pull the charge-ceiling override from /root too.

On the first mapping, add `&& globalVars.flag_privesc_submitted !== true` to its condition.

### m7. "Back door" clashes with "backdoor shell"
scenario.json.erb:1171 and :1184. In the workshop text "back door" is flag 4 (the Erlang daemon). In the FTP text "backdoor shell" is the FTP root shell (flags 2 and 3). The old wording, "their way back in", kept the two apart.
> Terminal's on the OT network: scan the BMS jump server. Four flags: status page, FTP drop, root override, their way back in. Open their OptiGrid case too. Guides on request.

(29 words.)

### m8. The VM flags' meaning is never said at the moment they land
scenario.json.erb:1440-1466 and :1210 (dropped "route proven" texts x3 and the privesc payoff). With those gone, nothing in play tells the player what the four flags proved: the charge-ceiling override pushed from the jump server, with the screens kept green. Only the drop-site reward label and the debrief (:384) say it. Fix: keep one of the three "route proven" mappings silent and give the other (:1440, Voltage up, dial unread) back a shorter text:
> Their route in, proven: they pushed the charge-ceiling override from that box, and the screens stayed green.

### m9. Relay's clone reaction lost its tactical hint
scenario.json.erb:1056. After a clone Relay goes hostile ("That was my card. Run, then.", Relay ink :156). The dropped text was the only nudge on how to cross Hall 2 without a fight. Fix: restore a shorter text on the same mapping, `skipIfGlobal: operative_relay_defeated`:
> Card's yours, and she knows. She won't chase far: cross Hall 2 when she's at the far end.

### m10. The Static text is skipped, and with it "he'll follow you to the button"
scenario.json.erb:1556. The plant-door warnings (:1577-1579) give "Hold Q to block" but not the blind-run point that a hostile Static follows the player to the ESD. Fix: keep the skip, and change the third plant-door text (Relay down, :1579) and the second (:1578) so the point is carried:
> Static's inside with Voltage, and he'll follow you to the button if he turns. Hold Q to block. There's a first aid kit in the workshop.

(27 words.)

### m11. Concision in the new briefing (2l)
Strong:
- :39 P10 (announces what :41 and :43 say). Cut "Agent HaX: A grid battery site, and ENTROPY are inside it."; that leaves 5 HaX lines before the hub, down from 6.
- :171 P2 with :139 (the early regulator twice in one sitting). Proposed: "Agent HaX: The site's twenty minutes out. Show the gate your regulator badge."

Mild: 2 (:143/:145 "Then... Then..." P9; :169 "Call me" around a text thread (2j), which could read "Message me").
Counts: P2 x3 (:92, :171, phone m5), P9 x1, P10 x1, 2j x1. Monologues of four or more lines: `start` (10 lines with no choice), `orders` (7), `mission_departure` (5). Each line in `orders` carries a fact, so those 7 stand. `start` loses one line with the :39 cut. Mannerism speakers: none skipped (HaX is brisk by design, Netherton and Nightshade get one or two lines each).

### m12. "Gate first" still fires when the guard is down or hostile
scenario.json.erb:901. A timed message takes one skip name, so a guard hit in the first 3 s still gets "Regulator badge, routine audit". This is rare. If it matters, add a `security_guard_ko` / `guard_hostile` skip by moving the text to an appended `conversation_closed:opening_briefing_cutscene` eventMapping with those conditions. Otherwise accept it.

## OK (checked, no finding)

- 2b: every new choice is first-person speech; no `You:` echoes.
- 2c / 2c-bis: the hub has a sticky exit (`+ [I've got what I need...]`), and loopcheck is clean.
- 2d: hub topics expose different information (a valid briefing choice). The stance is required and pays off in the debrief.
- 2k: no dropped or merged text carried a read-out, `targetKnot` or item. The guide-offer globals are still set, so the phone hub guide options still appear on request.
- Voltage KO text skipped on `esd_authorized`: the ESD text (1.2 to 2.5 s) carries the next step first. Correct.
- `all_flags_in` dial text at 12 s lands after the 10 s lights text. When the dial is unread, the last text the player sees points at the dial, which is the true next step.
