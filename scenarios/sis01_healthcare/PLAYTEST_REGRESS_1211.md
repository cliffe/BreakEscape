# sis01_healthcare blind regression run, 11 Dec (PARTIAL)

- HEAD: ce6f6000fb (worktree sis-regress, branch sis-regress-1211)
- Game id: 21570, keyless server port 3410, headless, sprite female_office_worker_v2
- Status: PARTIAL. Stopped at about 80 tool calls, mid-conversation with Dr Fiona Hartley. No blocker so far. Ending, debrief, credits and stored score NOT reached.

## Timing
- Ward 7 and Ravi: about 4 min (done by 17:00)
- IT office (SIEM, VPN, Ravi sign-off, network map): to about 17:02, about 6 min in
- Incident room (David, Helen, Hartley, drug library): in progress at stop

## Stage notes
Stage 1, Ward 7: opening narration, Mission Brief. Sarah Mitchell gives a Visitor Access Card: "Before you go up, look at Bed 4's monitor and come back to me." Bed 4 overlay: HR 47 [LOW], SpO2 91%, BP 88/52, "CENTRAL STATION: OFFLINE", last obs 06:30. The card opens the RFID door to the IT office with no extra step.

Stage 2, IT office:
- SIEM has a 4:00 timer. I escalated FINWKS-047, DC01, FILE-SRV-03, SMB-AUDIT, RDP-MON and dismissed the rest. It completed on its own and set siem_escalated and ravi_siem_briefed.
- VPN log is a filter builder. MFA=NO shows w.price (UK) and m.blake (RO, 185.220.101.47). Investigate account shows Marcus Blake, NetSol contractor, "IMPOSSIBLE TRAVEL, 30 min, 2100 km". IP lookup shows Tor Exit Node, "KNOWN BAD: YES". Flag Login has a clear confirm step ("The X goes back without flagging").
- Ravi sign-off: "SIEM and VPN, both done. That's enough for me. Here's the change form, signed. It's in your notes. Now David Osei... Get his sign-off, then confirm both at the network map." New tasks appear: review_network_rules, david_safety_case, helen_ico_advisory, authorise_isolation_panel.
- Network map: on opening it says "SEVER is locked until you have reviewed the risk paths. Click an orange dashed line, or its ! marker." After all 3 paths: "Both signed forms, Ravi Anand's and David Osei's, should be in hand before you cut." This fixes the earlier undiscoverable-Sever problem.

Stage 3, incident room:
- David: HC-001 claim ("it doesn't hold, there were already exception rules") is answerable from what the map showed. HC-003 leads to the drug library check. Clinical sign-off NOT yet asked.
- Drug library terminal: integrity check flags MORPHINE hash b174f431. Diff: DOSE_MIN 20 vs 0.5, DOSE_MAX 40 vs 4, RATE_MAX 40 vs 4 (10x, modified Mon 18:47). Needs two sources. Binder read (0.5 / 4.0 / 4.0). MAR charts not collected ("Return to Ward 7 nursing station"). RESTORE FROM BACKUP pending.
- Helen: ICO decision is evidence-gated. "the law allows a provisional report" gets "'Sure' won't move me. Show me where it says so, or ask Fiona Hartley." After reading the IG briefing (Art. 33(4)) a new option appears and works. Good design. ICO countdown (aware Mon 22:38, 63 of 72 h left) sits top-right. RPO and RTO taught. Ransom: chose "Don't pay"; her reply ties restore to the Board at nine. NCSC: chose "Ask them now".
- Hartley: opens with "Helen's sent the ICO report before the isolation. Good." Isolation worry (print allergy and drug lists, pharmacy checks by phone) is accepted with an hour's print run and held discharges. Patient notification: chose "Now. Write to them and say what we know." Reply: "I agree. It's Article 34, and it's honest. If the records leak, they'll have heard it from us first." Then her hub: what data are we responsible for / what do we tell the ICO, and when / "I'll let you get on."

## Drag and confusion
- SIEM list prepends new alerts, so a click at a fixed position can hit a different row (I escalated a false-positive PKI alert once). Players click visible rows, so the hazard is real but small.
- SIEM completes with no score screen visible through the harness. Unclear whether a player sees a summary.
- Ravi's hub drops "Why not isolate" and "What's stopping you" after the first pick (later hubs bring options back).
- Choosing "Not yet" on the NAS scan: to be assessed at the backup choice (not reached).
- Binder shows "Note 4 of 4" while Notepad counts differ (note numbering oddity).
- Notes read in the world move into the Notepad and the object vanishes. Fine, but a retry of the interaction then errors.

## Meaningful choices
Which alerts to escalate (timed), claim vs evidence with Helen, ransom (don't pay), NCSC now, notification timing, how to handle the isolation worry. Several are gated on evidence the player has to have gathered, which works well.

## What a new player learns (in their words)
Triage alerts under time pressure; one VPN login with impossible travel from a Tor node is the foothold; do not trust a claim without evidence; the ICO has 72 hours and provisional phased reports are allowed; RPO and RTO; patients must be told when risk is high; isolating a network has clinical costs that need planning; a tampered drug library is a patient-safety problem.

## Scores (provisional, game incomplete)
Fun 4, Pacing 4, Goal clarity 4 (SEVER hint fixes the earlier problem), Teaching 5.

## Findings
1. MINOR, new since 3 Dec? unknown: SIEM list shift causes mis-clicks.
2. MINOR, unknown: no visible SIEM completion summary through the harness; check a human sees one.
3. MINOR, unknown: Ravi hub loses options after first pick.
4. MINOR, unknown: note numbering inconsistencies (binder "Note 4 of 4").
5. No BLOCKER or MAJOR so far. SEVER discoverability is FIXED vs 3 Dec.

## 4xx
None. tmp/keyless-3410.log contains no 4xx or 5xx Completed lines as of the stop (log scanned at HEAD ce6f6000fb). Rescan at the end of the run.

## Ending, debrief, credits, stored score
NOT reached.

## Screenshots
/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/sis01/regress_1211/shots/: 01_vpn_filter.png, 02_vpn_row.png, 03_flag.png, 04_netmap.png

## HANDOVER
- Game id 21570, server port 3410 (still running), worktree /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/sis-regress. Drive with `tools/playtest/cmd.sh 21570 '<json>'`. Session log tools/playtest/sis01-regress-session.jsonl.
- Stopped in major_incident_room in conversation with Dr Fiona Hartley, at her hub (options: What data are we responsible for / What do we have to tell the ICO / I'll let you get on). Task list: initiate_backup, verify_drug_library, notify_ncsc, advise_helen_ransom, tell_hartley_disclosure, warn_sarah (opts).
- To do: finish Hartley; David clinical sign-off; collect MAR charts at the Ward 7 nursing station and return to the drug library terminal to run RESTORE FROM BACKUP (binder already read); backup console and backup choice (RPO/RTO, NAS scan); authorise isolation panel at the network map (SEVER) with both forms; optional warn_sarah, Bed 4 estimate; debrief, credits, stored score; rescan the log for 4xx with request-id pairing.
- Cleanup when finished: `tools/playtest/session-stop.sh 21570`, `tools/playtest/stop-keyless-server.sh 3410`, `tools/playtest/restore-sprite.sh 21570`.
