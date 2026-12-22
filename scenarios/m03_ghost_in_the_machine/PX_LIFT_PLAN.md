# m03 Ghost in the Machine: PX lift plan (row 11)

Stream MI2. Branch design/m03-lift, base 5e6364b731 (main). Plan only: no scenario, ink or test file changes here.

## 1. Where it stands

PX on main a4145355c5: about 2 s after the sale clock ends, HaX texts and the countdown leaves the HUD. The Market Board in the keycard-locked server room turns SOLD. Danny's workstation and the Drop-Site Terminal do not change and nobody in the building reacts. After the leave choice Danny is hidden for the rest of the watch.

Today's pieces (scenario.json.erb body, lines found by content):
- Timer `next_site_sale` (erb:3124-3135): 20 min from `flag_ftp_submitted`, cancelled by `danny_named_sites`, sets `next_site_sold`.
- HaX on `next_site_sold` (erb:1510-1518), not KO: "Too late. The next hospital's just been sold. The ZD-S-214 site list can still get it patched before they use it." KO twin (erb:1624-1631): "Too late. The next hospital's just been sold."
- Market Board textVariants (erb:2419-2422) and the red emitter (erb:2396).
- Debrief (m03_closing_debrief.ink architect_investigation, 321-367) and credits (erb:221-224) already split sold, sold and named, sold and KO, exposed or left not sold.

The gap: HaX's sold text promises a site list on every non-KO route. On the left route Danny has walked out and is hidden, so the promise is false and nothing on the map gives the list. No one on site shows the sale.

One telling: HaX keeps the sale fact. In-room content below carries only new facts (who asked for delivery, Danny has not answered, Sterling signing it off) and never restates "sold".

## 2. Changes

### C1. HaX sale text split by route (row 11: the open option must be true)
- Player sees: on the left route, "Too late. The next hospital's just been sold. Danny's gone, so there's no list tonight. We'll trace it the slow way." Other non-KO routes keep today's text.
- Friction: none. Removes a false lead.
- Anchors: erb:1510-1518 (add `&& danny_fate !== 'left'` to the condition); new twin mapping appended last in eventMappings: `global_variable_changed:next_site_sold`, condition `value === true && debrief_played !== true && danny_ko !== true && danny_fate === 'left'`, delay 1000, onceOnly.
- Left-then-sale order only matters one way: the sale is the state change and HaX texts from anywhere, so no `room_entered` twin is needed.
- New globals: none. Mappings: 1 new (last).
- Voiced: 0 (texts are not voiced). Text lines: 1 new, 0 changed.

### C2. Danny's workstation shows the delivery request (row 11: seen where the player can stand)
- Player sees: after the sale, the workstation header reads "Danny's computer, unlocked. A new message sits on top of his files." A third file "Inbox: 1 new message" reads "No new messages." before the sale and, after it: "From: V. 02:14. The healthcare lot has gone. The buyer wants your network notes for the site. Reply by 06:00." On the left route it sits unread on an empty desk, which is the cost shown. On exposed it gives the player a reason to go back to Danny.
- Mechanism: observationVariants on the pc (resolved by container-minigame.js:1080) and textVariants on the new text_file (container-minigame.js:433/468/2620 via resolveObjectField). Both are read at open time: a player with the screen open at the flip sees the old text until they close and reopen; a reload shows the new text; a player who never opens it loses nothing (HaX already told them).
- Friction: none; optional read, no lock.
- Anchors: erb:3006-3033 (pc "Danny's Workstation", contents list). Add the file after "Personal notes (unsent)".
- Check before build: the sender "V." and "network notes" against STORY_FACTS (is Sterling the seller who would message Danny directly?). If not, drop the sender (Owner call O3).
- Globals: none new. Mappings: none. Voiced: 0. Text: 1 new file, 1 observation variant.
- Drop-Site Terminal: left unchanged. It is a VM flag station (near erb:2501-2525) and a text change there risks the flag path for little gain.

### C3. Exposed Danny says what he has not done (row 11: one person says it plainly)
- Player sees: re-talking to Danny on the exposed route after the sale gives "Her message came in. It's sold. I haven't answered her." in place of "Still here. Was there something else?". The list choice in after_choice stays open, so naming the sites still leads to the "rung after the sale" debrief.
- Anchors: ink/m03_danny_choice.ink after_choice (173-213), the exposed re-talk line. Add `{next_site_sold: ... | ...}` conditional; declare `VAR next_site_sold = false` if the file lacks it and add the global to the NPC's globals sync list in the erb if needed.
- Routes: left (Danny hidden, not met), protected (never sells), KO (no talk) are unaffected. Unseen Danny: the line is in after_choice only, so it never fires before a decision.
- Voiced: 1 new (Danny). Changed: 0. Retired: 0.

### C4. Sterling on her call after the sale (row 11: the threat acts on site)
- Player sees: looking in on Sterling after the sale and before her fate, night_on_call gives "It's done. Delivery by six. No, I'll sign it off myself." (not alerted) instead of "No. Not tonight. I said I'd deal with it myself." The alerted line stays.
- Anchors: ink/m03_npc_victoria.ink night_on_call (916-932). Same VAR and sync note as C3.
- If Sterling has gone (sterling_gone) or is KO'd, the start routes skip night_on_call, so nothing fires.
- Voiced: 1 new (Sterling).

### Route outcomes (debrief and credits unchanged)
| Route | At sale | Debrief line (today) | Credit (today) |
|---|---|---|---|
| Stopped in time (protected or named) | timer cancelled | "were all rung before breakfast..." | "NINE MORE HOSPITALS... patched before the next job" |
| Exposed, then names | C2 mail, C3 line | "Danny's nine hospitals were rung after the sale..." | "SOLD LAST NIGHT, patched before use once Foster named the sites" |
| Exposed, never names | C2, C3 | "One hospital on Danny's survey was sold last night, and we don't know which..." | "SOLD LAST NIGHT, still unpatched..." |
| Left | C1 text, C2 unread mail | same sold line | same |
| KO | KO text | "With Danny out cold, we're finding it the slow way." | same |
| Debrief before sale (exposed or left) | none | "The sale was still open when we pulled you out..." | "somewhere on the 214-site survey..." |
| Recruited Sterling | as above | recruited variants | as above |

These already match C1 to C4. No debrief or credit edit is proposed.

### LIFT_LIST "Danny packs up and walks past the player"
Already on main: walkOut to executive_wing_hallway on chat close for protected and left (erb:3065, 3074), then hidden. No duplicate proposed.

### Cheap 4-to-5 changes
None beyond C1 to C4. A HUD "SOLD" hint (sterling_gone precedent, erb:1550-1561) would retell HaX's text, so it fails the one-telling rule.

## 3. Tests and routes
- grep (test/, test/js, --exclude-dir=log) for next_site_sold, "just been sold", market_board_screen, "Danny's Workstation": test/js/m03-phase2-s0-probes, -s1-data, -s2-mappings, -s4-credits. C1 adds a mapping and may shift mapping counts or index assertions in s2; C2 adds a content item that s1 may count. Builder re-runs these and check_mapping_index_drift.
- Ink routes: r58_s4_debrief_guard, r59_s4_debrief_escaped, r60_s4_debrief_sale, r65_m5_sale_still_live name the sale. Add r105 (exposed then sale then re-talk: C3 line, list choice present) and r106 (Sterling night_on_call after sale). Run tools/run-ink-routes.sh before hashing.

## 4. Size, risk, slices
| Change | Size | Risk |
|---|---|---|
| C1 | 1 condition edit, 1 mapping | low; mapping index drift |
| C2 | 1 file item, 2 variants | low; STORY_FACTS sender check |
| C3 | 1 ink line, VAR | low; voiced line |
| C4 | 1 ink line, VAR | low; voiced line |

Slice order: C1, then C2, then C3 with C4 (one voicing pass, npc-dialog-review first).

Live proof on :3002 with a test copy, never a game row: set flag_ftp_submitted, set danny_fate per leg via window.__test, rewind `_timerStartTimes.next_site_sale` to fire the sale.
- L1 left then sale: C1 text, no list promise; Danny absent; workstation shows C2 on open.
- L2 exposed then sale: C3 line, list choice present, naming gives the "rung after the sale" debrief.
- L3 workstation open at the flip: old text until reopen; reload shows new.
- L4 Sterling look-in after sale: C4 line; alerted keeps the old line.
- L5 KO: KO text only. L6 protected: timer never fires.

## 5. New features considered
- Office life: Ffion and Terry could react, but neither has a reason to know about the sale; adding one would invent knowledge. Not used.
- Physical security devices: `lock_screen` on Danny's PC at the sale (Sterling locking him out) was weighed; it would hide C2 and block an optional read. Not used.
- Threat that acts: C2 and C4 are the threat acting (delivery request, sign-off). `revoke_card` on the keycard clone at the sale would add friction late in the mission; not proposed.

## 6. Owner calls
- O1. Recruited Sterling after the sale names the sold hospital. Options: (a) no change (recommended: keeps settled outcomes, 0 lines); (b) one new confrontation_recruit line and a credit split, about 3 voiced lines and a new credit row.
- O2. HUD countdown holds "SOLD" for a few seconds instead of vanishing. Engine change in scenario-timer.js (no option exists). Options: (a) skip (recommended: HaX already tells it); (b) small engine flag, needs an Opus pass and unit test.
- O3. Sender of the C2 message: "V." (ties Sterling to the sale on screen) or unsigned. Recommend "V." if STORY_FACTS has Sterling as the seller; otherwise unsigned.

Taken myself as clearly better: C1 (removes a false promise).

## 7. Left open
- The Drop-Site Terminal object fields were not read (VM flag station; left unchanged).
- Whether after_choice's exposed re-talk is reachable after the debrief guard was not traced line by line; the builder checks with r105.
- Sync of next_site_sold into the Danny and Sterling ink globals not checked in the erb header (scenario_grep needed).
