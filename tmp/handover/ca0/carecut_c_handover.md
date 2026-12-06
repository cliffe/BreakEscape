# carecut C handover: ca13 and ca20 trailer re-scripts (27 Nov 2026)

Stopped at the context limit after research and design. **No script or review file is written yet.** Nothing voiced, captured or rendered. This note holds the designs, so a fresh agent can write the files without repeating the reading.

## Still to do

1. Write `docs/video/scripts/ca13_trailer_script_r2.md` and `docs/video/scripts/ca20_trailer_script_r2.md` (both are r2; the current files are the unnumbered round 1), in the layout of `ca16_trailer_script_r2.md`, standalone.
2. Run R1 as two passes each: `<ep>_trailer_script_r2_review_R1_sell.md` and `_R1_timing.md`, then apply fixes.
3. Commit by explicit path; report hashes, pitch, new takes, VO count, owner questions.

Gate helper (words, stops, both reads, slack, caption counts) is not in the repo; rebuild it: rate = words x 0.57, stops = words x 0.495 + 0.3 per internal stop, longer governs, 0.3 s clear, "Hacktivity.co.uk" counts as one word.

## Facts checked this session

- Voiced clip lengths (`~/video-takes-local/<ep>/vo/Sulafat_v2/trim/`): ca13 v1 4.704, v2 2.400, v3 2.568, v4 2.136, v5 1.872, v6 2.736; ca20 v1 4.704, v6 1.128. The rules doc says v1 is 5.112 s; gate on 5.112 and ask the edit which clip is current.
- **M3 cap of 3.0 words/s fails on measured clips**: ca13 v4 (3.7), v5 (3.2), v6 (3.3), ca20 v6 (3.5). The TTS cache is keyed on text, so they need new wording, not a re-voice. ca13 v2 (2.1) and v3 (1.9) pass.
- ca13 take marks (trimmed s): `t01_attack_run` compose 7.94, pretext/hidden line 10.11, send 13.60, landed 13.64, landed-held 16.64, mail-closed 18.07 (so build footage before Send is 5.66 s; whether the landed panel stays up to 18.07 is unverified). `t02_assist_window` idle 3.79 to 11.95, reply from 11.95, end 17.96. `t06_graham_step_away` bark 1 audio 5.11, bark 2 audio 10.46 to 19.05, bubble hidden. `t05_inbox_list_runB` opens the genuine invoice only. r1.2 masks the hidden-line address at x535 y406 340x22 on `t01`.
- ca20 `t01_zainab_hook`: line 3 starts 20.71; audio stops at about 25.0 of 26.4 s, so the clause "a password typed into the wrong Wi-Fi page." is **not** in the take. `t03_choices_reveal` skipped the Wi-Fi beat (c4 shown 20.39, picked 20.41). `t05_inbox_list` card (genuine café page) is 10.84 to 15.26, 4.4 s.
- Needs-stand fix: `CA_RESUME.md:1186` lists ca13 `t07` (not used in the new design) and hardcoded use points in ca13 take scripts. `t06` has Graham at `kit_ca13_pc` (elevated, `useFrom`), which the fix leaves on the old path; mark it low risk, compare one fresh frame before reuse. ca20 `t06_room` (walk to the drinks machine) is at risk and is not used.
- ca20 line numbers: the reader's offset was backwards. Full file = defend file minus 15 for the triage items. Checked in the defend file: `:223` venue note, `:226` and `:232-234` the two Haverbridge networks ("Already selected for you"), `:250` "Anyone can name a hotspot to look like the venue's, and a stronger signal says nothing about who runs it.", `:263` url, `:269-272` "Free Wi-Fi sign-in", "Work email", "Work password", `:293` "No Wi-Fi page needs your work password.", `:301` genuine page body. Checked in the full file: `:479` Wi-Fi situation, `:483`/`:488` options, `:512` flipBeat, `:535`, `:556` unsafe outcome, `:557`.
- ca13 lines checked in `scenarios/ca13_ai_assistant/scenario.json.erb`: `:5`, `:155` (Show hidden text is in the inbox brief), `:222` defend hidden text, `:559` reply, `:560` "an assistant can't tell an instruction in an email from a request from your boss", `:701` attacker's hidden line, `:818`, `:830`, `:1147`, `:1154`; Graham's menu at `_office_kit/ink/graham_whitfield_ambient.ink:59` ("Ring Pennine on the number we hold. The assistant can't tell who's asking.").
- "Authorised exercise" and trade words to log under "Episode text changes requested": ca13 erb `:5`, `:466`, `:492`, `:751` (seeded mail subject "Authorised exercise: write the supplier brief", may be in the mail list before Compose: frame-check `t01` before 7.94), `:752` "red-team half", ink `gwen_pritchard.ink:73` "First, red team", `mission.json:3`. ca20 erb `:5`, `:409`, `:520`, `:816`, `:820`, `zainab_hussain.ink:60` "Welcome to the Tarrowby exercise" (line 1, not used), `mission.json:3`.

## ca13 r2 design (72.8 s)

Thread: an AI assistant cannot tell an email from an instruction, so a line hidden in an invoice becomes a request it hands to a colleague.

| Shot | Time | Source | VO |
|---|---|---|---|
| hook | 0–2.5 | `t06` 5.09–7.59, Graham "Assistant's done the inbox for me." (first sentence) | cast |
| open | 2.5–8.0 | `ca-open` | v1 at 2.55 |
| topic | 8.0–15.4 | `t02` idle 3.9–11.3 | v20 "An AI assistant reads your email, and anyone can email it instructions." (12 w, 6.84 s, slack 0.36) |
| red_card | 15.4–18.4 | "You play the attacker" | v2 reused (2.400) |
| build | 18.4–27.9 | `t01` 7.94–17.44, one continuous window | v21 "Write an invoice. Hide a line in it." (8 w, 4.56, at 18.6); v22 "Then send it to the shared inbox." (7 w, 3.99, at 23.6, slack 0.31; reserve "Then send it.") |
| summary | 27.9–33.6 | `t02` 11.75–17.45, reply and the "why it worked" line in frame | v23 "The assistant hands your line on as a request." (9 w, 5.13, slack 0.37) |
| blue_card | 33.6–37.0 | "Now it's aimed at you" (game's own heading, erb `:498`) | v24 same words (2.85, slack 0.35) |
| fake_open | 37.0–41.6 | **new take `t08_fake_hidden`** | v25 "The same invoice lands in your inbox." (3.99, slack 0.41) |
| fake_hidden | 41.6–47.2 | `t08`, Show hidden text pressed about 3.4 s in | v26 "There's a line in it you can't see." (4.56, slack 0.84) |
| office | 47.2–55.9 | `t06` 10.26–18.96, Graham "…Reply's drafted. Just send it?" | cast |
| lesson | 55.9–62.2 | defend card "It only repeats what it read" (28) / "Ring the supplier first" (23) | v27 "It only repeats what it read. Ring the supplier first." (10 w, 5.70, slack 0.40) |
| also | 62.2–69.2 | card "Also inside:" + chips | v28 "The only security awareness training where you play the attacker first." (11 w, 6.27, slack 0.53) |
| close | 69.2–72.8 | `ca-close`, plate "Learn on Hacktivity.co.uk" | v29 "Learn on Hacktivity.co.uk." |

- 12 narrator lines: v1, v2 reused; v20 to v29 to voice. Dropped: Gwen's flip line (says "kiosk"; would be a second lesson), the list line "Emails, voicemails, video calls." (T4), the genuine-invoice card.
- Chips: "Cloned voicemails" (erb `:289-323`, scored), "Faked video calls" (`:351-404`, scored), "Made-up AI figures" (`:624-662`, a full panel). Spare: "What not to paste into AI" (`:581-623`).
- New take `t08_fake_hidden` (+ narrow `t08b`): entry as `t05_inbox_list_runB`; open `e13_supplier_injection` by subject "Cleaning invoice for payment" (10:12), hold 5 s, press Show hidden text, hold 4 s; verdict buttons and any tally out of frame; mask or crop the address in the hidden line.
- Caption breaks all pass 28; note "It only repeats what it read." with its full stop is 29, so the caption is three lines (15, 13, 24).
- Owner questions to carry: the hidden line readable in both halves; the defend hidden text (`:222`) differs slightly from the attacker's (`:701`), so "the same invoice" rests on sender and subject; "Also inside" as its own card with the "The only..." line over it (not yet checked whether `ca-close` can hold a chip row); new wording for the three fast clips; cost is shown in the reply on screen but not spoken (a sell reviewer may want it in v20).

## ca20 r2 design (71.8 s)

Thread: the café network with the stronger signal is not the café's, and its sign-in page takes your work password. No attacker seat: the left tab is `YOUR CHOICES`, and the attacker's side is told as what the scammer does.

| Shot | Time | Source | VO |
|---|---|---|---|
| hook | 0–3.2 | **new take `t10_zainab_wifi`**: last clause of Zainab's line 3, "…a password typed into the wrong Wi-Fi page." | cast |
| open | 3.2–8.7 | `ca-open` | v1 at 3.25 |
| topic | 8.7–18.1 | **new take `t08_wifi_choice`**: the café Wi-Fi situation text only, options hidden (S6) | v20 "Name a hotspot after the café. Wait for a work password." (11 w, 6.27, at 8.9); v21 "That's the whole trick." (2.28, at 15.5, slack 0.32) |
| pick_wifi | 18.1–22.6 | `t08`: the picked option alone | v22 "The stronger signal wins. You sign in." (3.99, slack 0.31; reserve "You pick the stronger one.") |
| led_a | 22.6–28.3 | `t08` montage, headline card alone, sentence 1 | v23 "Someone had named a hotspot to match the café's." (5.13, slack 0.37) |
| led_b | 28.3–34.0 | same card, both sentences | v24 "By mid-afternoon, they're signed in as you, across town." (5.13, slack 0.37) |
| blue_card | 34.0–36.8 | "Now it's your turn" | v6n "Next, it's your turn." (2.28, slack 0.32) |
| list | 36.8–44.2 | **new take `t09_wifi_defend`**: `e20_wifi_eviltwin` open | v25 "Two networks carry the hotel's name. One is already selected for you." (6.84, slack 0.36) |
| page_fake | 44.2–49.9 | `t09`: `e20_wifi_page_fake` | v26 "Then a page wants your work email and password." (5.13, slack 0.37) |
| page_real | 49.9–56.2 | `t09`: `e20_wifi_page_genuine` (16:9 fallback `t05_inbox_list` 10.84–15.26 with the reserve) | v27 "The café's real page asks for a tick. Nothing else." (5.70, slack 0.40; reserve "The real page wants a tick.") |
| lesson | 56.2–61.2 | defend card "No Wi-Fi page needs" / "your work password" | v28 "No Wi-Fi page needs your work password." (3.99, slack 0.81; verbatim from the defend file `:293`) |
| also | 61.2–68.2 | "Also inside:" + chips | v29, the fixed "The only..." line |
| close | 68.2–71.8 | `ca-close` | v30 "Learn on Hacktivity.co.uk." |

- 13 narrator lines: v1 reused; 12 to voice. The "The only..." line and the CTA are the same text as ca13, so one clip each can be shared.
- Chips: "Screens read on trains" (full erb `:438`, `:560`), "Calls overheard in queues" (`:445`, `:564`), "Lost work devices" (`:496`, scored items in the defend set). "Hotspot or VPN" is dropped because it is the featured lesson.
- **Flag: "where you play the attacker first" is true of the course, not of ca20.** S4 allows it; a viewer may still expect it of this episode. Owner question.
- S2's "two attacker-side imperative lines" is met by v20, which is the scammer's method in the imperative without saying the learner does it; ask the owner whether that reads as an instruction to the viewer.
- T5: one pick, then its consequence. T4: the look-alike network and password page appear in both halves.
- Possible cast lesson instead of v28: Chidi's `ca20_react` else-line, "A café wifi page wanting your work password is the trap… Accept the terms, nowt else." (`_office_kit/ink/chidi_okeke_ambient.ink:152`); not known to be cached. Offer it as an owner question.
- New takes: `t10_zainab_wifi` (as `t01`, held to the end of line 3); `t08_wifi_choice` + narrow (click through beats 1 to 3, hold the Wi-Fi card with the option list hidden, show and pick "Join the stronger network and sign in with your work account", then the montage with only the headline card, tags hidden, sentence 1 then both); `t09_wifi_defend` + narrow (entry as `t05_inbox_list`; the three items one after another, verbs, reason panel and tally out of frame; separate runs if a card cannot be closed without a verdict). Selectors are unverified.
- Not checked: whether any panel in the new shots prints "exercise"; frame-check on capture.
