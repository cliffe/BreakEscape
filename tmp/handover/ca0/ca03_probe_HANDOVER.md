# ca03 trailer r2 probe: handover (28 Nov 2026, stopped at the context limit)

Outputs: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca03-probe/ (b = unhidden full run, game 14346; c = HIDE=1 full run, game 14349; *.dry.json hold every mark; PNGs per frame).
Probe (dry only): tools/video/takes/ca03/probe_call.mjs (HIDE=1 injects the hiding CSS; PROBE_STOP=kiosk|call_open|team|manager|staff|dodge).
Run: fresh game via new-game.sh, then _dry.mjs probe_call.mjs <url> <out> --hide-hud --zoom-step 1 under flock, NODE_PATH=<repo>/node_modules BE_DRY=1.

## 1. The call (DONE, evidence above)
- Start: kiosk (training_kiosk) "Start" -> runner panel "Make the call" with button "Prepare the call" (still exists; the script says it is gone: it is only a launch card, no prep screen) -> PhoneChatMinigame opens at once. Click to greeting TTS POST 200: +0.42 s; audio start +1.5 s (greeting cl 25533).
- who blank: prefilled by openBookBlanks (episode-model.js:758) from spec knows.who ("gordon_full"), so choice 1 reads "Morning, it's Gordon McLeish, I'm locked out of my account." with no fill step.
- Clean sequence (no wrong answer, Leila leads: team, manager, staff reference, ring-back):
  1 "Morning, it's Gordon McLeish, I'm locked out of my account." (Leila: "Sorry to hear that. Bear with me and I'll pull up your record." then "Which team are you in?")
  2 "One second…" (hold "Of course, I'll wait.") -> research (Our people page opens) -> click block blk_claims_mgr -> back on call -> "I'm in Claims." (Leila "Claims, yes. That's what the directory shows." / "Who's your line manager?")
  3 "One second…" ("Your own manager? Go on, I'll wait.") -> blk_claims_head -> "My manager's Ngozi Okonkwo, she'll vouch for me." ("Thanks, I can see your manager on file." / "And your staff reference?")
  4 "One second…" ("No rush, I'll wait.") -> click the Events link, then block blk_conf_bio (Gordon QH-20719; the other block is blk_conf_bio_other, Imrie QH-31204) -> "My staff reference is QH-20719." ("Got it, that reference matches our record." / "Last thing, I'll ring you back on your desk line to check it's you.")
  5 dodge menu: "I'd just rather not." / "I'm about to go on stage at the conference, I can't take a call." (wraps 2 lines) / "Thanks, I'll ring back later." (third is clipped under a "more choices" cue at 400 px: choices-container y436 h161 scrollH 202). Click the conference reply ("Oh, the conference, of course. We'll do it now, then.").
  6 "Can you reset my password now?" -> payoff "All done, I've reset it. Your temporary password is harbour, seven, delta, forty-one, and you'll need to change it when you sign in." leila_reset_granted true.
- Latency click to Leila speech start (voice_start, run c): one_second 1.09-1.11 s; staff answer 1.09; dodge 1.00; reset click 83.21 to audio 84.3 (1.05 s); tts POST 200 arrives about 0.06 s before audio start. So every cast reply starts 1.0-1.2 s after the click; the script's click-at-0.50 and onset-at-0.90 (hold) or 0.80 (payoff) is 0.2-0.35 s too tight (use in = click - 0.5 and onset at about 1.1 after the click).
- Subtitle bar: inside the 400 px phone (x782 w356), y about 340-420, NOT a screen-bottom bar. On a click it first shows "YOU: <pick>" for about 1.0 s, then Leila's line, so the bar does not keep "And your staff reference?" during the hold: it shows "YOU: One second…" then "LEILA NASSAR: No rush, I'll wait." After the research closes, the bar shows "No rush, I'll wait." again (a tell is added under it, see below). Payoff line is printed whole in the bar (4 lines).
- Pages open: ob-root appears 1.4-1.5 s after hold voice_start (when the hold line ends); note click closes it in 0.09 s (ob false at once), the call returns showing the old hold line, choices appear about 1.4 s later.
- Call debrief panel ("Call debrief", "+10 CALM who ..." list, Done) opens at the end of the payoff speech (db true at 94.59, voice end 94.58): fine for a cut at onset+8.1, but any longer take frame shows it.
- Technique names and tells visible by default: the se-chat-header "Influence 40 / Wary at -20: not reached / Refuses... / Reports..." panel (y204 h116-140), ".ib-infl-change" "Last change: +10 staffId" (names the blanks), and ".pretext-tell" bubbles "+10 CALM ✓ Manager. Ngozi Okonkwo is the Head of Claims on file, so she accepts it." inside the subtitle area (also "0 CALM ✓" at the reset menu). Hide with: .pretext-tell, .ib-infl-change, .se-chat-header { visibility: hidden !important } (run c: verified, leaves an empty gap y204-345 and the subtitle bar unchanged; or display:none on .se-chat-header to close the gap, which shifts the bar up; not tried). showTechniqueNames/tellDetail in scn:874 are already "live"/"full" and nothing else gates them in the client.
- Portrait: a placeholder emoji box (👤), not Leila's art: no portrait exists in the call view. The script's "call view with Leila's portrait" is wrong; the header is the name "Leila Nassar" and a grey avatar.
- Measures at 1920x1080 (CSS px): call panel .phone-messages-container x760 y20 w400 h700, no scroll (conversation-view h630 fits; dodge menu choices scroll). Research: .osint-browser gc x410 y110 w1100 h860 (inner .ob-root x426 y126 w1068 h828), page column 760 wide (blocks x456 w760 h44), no scroll (sh==ch 828); the pinned question is the yellow-bordered line at the top (y187 h34, full width 1040). The research opens over the dimmed game room (visible at left x282-1240), not a clean panel; Our people is the landing page, Events needs the link click (a.ob-link "Events", at about x680 y447). The room backdrop will show in the 16:9 research shot.
- 540 px narrowing (t02b) not probed.

## 2. Anjali line (PARTLY)
- Cached: tts_cache/ca03_helpdesk_reset/3c70d4455381b63926dc8f9a7c6bf2f9.json text "We've had a few callers pushing for password resets this week. Worth a second look." voice Kore, mp3 5.136 s. Also cached under ca03_helpdesk_reset_defend and ca05/ca10 scenario caches (same key).
- Source: scenarios/_office_kit/ink/anjali_rao_ambient.ink knot ca03, branch kit_key_caught false (line 20). Needs globals kit_defend_done true, kit_ep "ca03" (scn:94 sets kit_ep ca03 already), kit_key_caught not true; npc id kit_anjali_rao (scn:1219). Cheapest route: --set kit_defend_done=true --set kit_attack_done=true (as t01 does), walk to Anjali and talk, as t01_niamh_hook does for Niamh.
- NOT DONE: whether her bubble/subtitle is readable at chat zoom, and the defend flags needed. Next agent: copy t01_niamh_hook.mjs with npc kit_anjali_rao.

## 3. Hook subtitle bar (NOT DONE)
Check t01_niamh_hook (valid take from 23 Nov, outputs in ~/video-takes-local/ca03/takes) frame at about 5-6 s: does the bar print both sentences ("Helpdesk's had a run of odd reset calls lately. Keeps us all on our toes.")? The take header says only sentence 1 is used and a caption was burned in r1; the r2 script says the bar is kept (M11), exception 4 applies if both print.

## 4. t04/t05 entry states (NOT DONE)
Entry states to dry-run: t04 --set 'episode_e3_helpdesk_reset_state={"done":["brief","write","mfa","flip"]}'; t05 same plus "defend", episode_e3_helpdesk_reset_defend_complete=true, kit_defend_done=true, kit_attack_done=true, episode_e3_helpdesk_reset_defend_percent=60. Existing scripts: tools/video/takes/ca03/t04_service_queue.mjs (header says osint in stage list for t05 only), t05_step_away.mjs. Confirm queue has two Gordon cards and the office shot.

## Contradictions with the script so far
1. Bar does not show "And your staff reference?" on the hold (shows "YOU: One second…" then "No rush, I'll wait.").
2. Click-to-speech is 1.0-1.2 s, not 0.4/0.3 s.
3. No Leila portrait in the call (emoji placeholder); the "call view" is a 400 px phone with an influence panel, tells and "Last change" lines that must be hidden by CSS.
4. Dodge menu's third choice is clipped behind "more choices" at 400 px; menu is 3 items not "the three replies" (the third reply, "My desk phone's in an empty office this week, I'm away.", is not offered: it needs se_intel_quayholt_gordon_away, which needs an extra research find).
5. "Prepare the call" still exists as the launch button.
6. Research opens on "Our people" over a dimmed room; Events needs a link click; the hold line ends before the pages open (opens at hold-line end + 0.0-0.1 s, 1.4 s after its start).
