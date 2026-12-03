# ca16 "What those asks were for" live proof (fix/ca16-pt-tom)

Result: PASS for the asks card. The card lists only the two asks the player sent, and "Just tap Approve" does not appear.

- Worktree: `.claude/worktrees/b-ca16-pt-fixes`, code at HEAD `6108f98e4` (fix commit `3d5b02196`).
- Server: keyless, port 3400, started and stopped by this run (pid 3488401, stopped; port freed).
- Game: id 15492, mission `ca16_insider_risk`, `BE_SPRITE=female_office_worker_v2`, headless browser, `throttleFps(20)`.
- Head start (new-game `--set`): `episode_e16_insider_risk_state={"done":["brief","mistake","flip"]}`, `ca16_w1_seen`, `ca16_w2_seen`, `ca16_craig_choice=route`, `ca16_samira_asked`, `ca16_craig_asked` all set to the values in the earlier run. The kiosk then opened on "Their seat" as expected (`training_kiosk`).
- Browser lock: `ca0_browser_a.lock`, released after the session closed. Session closed cleanly (`session-closed`, 121 commands). Log: `scratchpad/ca16pt/session.jsonl` (not committed).

## Steps and on-screen text

1. Kiosk stage list: "Their seat" / "That offer came from someone. Take their seat for a minute and see what they were waiting for." Button "Take the seat".
2. Send stage: "Send to all eight". Board title "The replies", "Messages left: 2".
3. Message 1: picked Number 1 ("Nothing yet") and "Lend me your login for an hour". Reply: "You can't tell whether they missed it, ignored it or passed it on. Silence gives you nothing to work with."
4. Message 2: picked Number 4 ("Nothing yet") and "Email me the client list". Board then reads "The board goes quiet", "Messages left" gone. Note text: "You can't tell whether they missed it, ignored it or passed it on. Silence gives you nothing to work with." / "Nothing more comes back. Not from number 5, not from anyone. From this seat you can't see why."
5. "What you couldn't see" (see shot `what-you-couldnt-see.png`): "This is the firm's side. None of it reached your seat." Rows 1 to 8 show "Warned", except number 7 "Reported".
6. "What you got" last card (shot `asks-card-what-those-asks-were-for.png`):
   - Paragraph: "Five people did nothing, and that was fine. Two replied, and a reply was what you were waiting for. One passed it on without a word back, and after that nobody on the list wrote to you again."
   - Heading: "What those asks were for"
   - Item: "Lend me your login for an hour" / "An hour as them. Whatever you did would be on the record under their name."
   - Item: "Email me the client list" / "The data walks out by email. No break-in to explain."
   - Absent: "Just tap Approve when your phone asks" and its purpose text "Only worth asking once you hold their password...".
   - Closing: "Earlier this week you sent that offer to security. From this seat, you were number 7." Button "Finish".

## Report-builder intro (shots `report-builder-intro.png`, `report-builder-form.png`)

- Stage "Raise a concern" intro: "This week an unknown contact offered you money for access. ... Build a short report of what you actually saw, as facts, not a verdict on anyone." Button "Open the form".
- Form opening (after "Open the form"): "Write it as facts you saw yourself, not a verdict on anyone. Pick the facts to put in the report." then one paragraph on where to raise things ("Put anything offered to you, like an approach for access, in the report; a worry about a colleague's wellbeing is not something for a security report..."). The "anything offered to you" advice now appears once on this screen. It was given twice before the fix. PASS for dedupe.

## Not reached

- "Risky messages stopped" label and the new Monday line. These need the sort and debrief, which this run did not play (optional in the brief).

## Observation for CA0 (not a fail for this check)

- The first paragraph of "What you got" is fixed copy in the scenario (`last.text`). It says "Two replied" even when the player got no replies, as here (both sent asks went to silent rows). The asks card is correct, but the summary paragraph does not follow the board. Possible follow-up: derive the reply count from the log, or word it so it does not claim replies.
