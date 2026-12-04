# X1/R1 live proof (4 Dec, :3466 keyless, slot e, BE_SPRITE=female_office_worker_v2)

Seeding is test setup: `new-game.sh --complete-task`, plus `--set` for the defend-complete globals and the episode state global
(`episode_<id>_state={"done":[...stages up to defend]}`). A global-only seed is not enough: the kiosk then shows its "finished" line and the runner never
opens (run 3, `a_keep_run3_failed_global_only_seed.log`, game 15984, was that). The proof script then completes the conclusion task, so the success screen is pending.

## (a) ca04_exec_whaling, "Keep looking around" path (game 16015): PASS
Log `a_keep.log`. The script's "warning is up with CA copy" step printed FAIL only because its regex was case-sensitive and the overlay's innerText is upper-case
(EPISODE COMPLETE ... text "Look around and talk to anyone you like before you go..."). The screenshot shows the right copy. The regex is now case-insensitive (script fixed, not re-run).
- keep_01_concluded: mission concluded, no success screen. PASS
- keep_02_debrief: kiosk debrief. PASS
- keep_04_warning: "Episode complete" with Keep looking around / End the episode. PASS (by screenshot)
- keep_05_looking_around: warning gone, no success screen, panel button "End the episode". PASS
- keep_06_thandiwe: chat with Thandiwe opens, still no success screen. PASS
- keep_07_after_end: panel "End the episode" then the success screen, "EXECUTIVE WHALING: FINISHED", button "Return to episodes". PASS
No page errors.

## (b) ca17_acceptable_use_defend, Finish path (game 16032): PASS
Log `ca17_finish.log`. ca17_finish_03_finished_card: "That's the episode done. Close this screen to look around, or end the episode when you're ready." Then ca17_finish_04_warning:
"Episode complete", then End the episode, then ca17_finish_07_after_end: success screen, button "Return to episodes". No page errors.

## (c) ca01_invoice_fraud (game 16057): PASS
Log `c_ca01.log`, shots `ca01_finish_*`. Same sequence (finished card, warning, End the episode, "INVOICE FRAUD" end screen). Button reads "Return to episodes". No page errors.

Not covered: ca01_invoice_fraud_defend (defendOnly) was not run live.
