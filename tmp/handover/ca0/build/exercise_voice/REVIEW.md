# Exercise-voice dialogue review (changed lines only, 3 Dec)

Method: npc-dialog-review, new lines only, read in context against the next sentence the speaker says.

| Mission | Speaker | New line | Verdict |
|---|---|---|---|
| ca01 | Adaeze Okafor | Welcome to Brightwell's training day. Start at the kiosk: ... | OK. Possessive reads naturally, same length. |
| ca02 | Fatima Begum | Welcome to Tarrowby's training day. Start at the kiosk: ... | OK |
| ca04 | Thandiwe Moyo | Welcome to the Merrin & Sallow training day. Start at the kiosk: ... | OK. "the Merrin & Sallow" kept, as the firm name is already a two-name noun phrase. |
| ca05 | Niamh Doherty | Welcome to Quayholt's training day. Start at the kiosk: ... | OK |
| ca06 | Chidi Okeke | Welcome to Tarrowby's training day. Start at the kiosk: ... | OK |
| ca09 | Nilesh Solanki | Welcome to Tarrowby's training day. Most passwords aren't cracked. ... | OK. Next sentence stands alone. |
| ca10 | Niamh Doherty | Welcome back to Quayholt's training day. Last time it was sign-in pages, ... | OK. "Welcome back" still matches the ca05 meeting. |
| ca12 | Lorna Easton | Welcome to the Merrin & Sallow training day. Jo's set the attacker's scope. I'll see you right. | OK. |
| ca14 | Julian Sallow | Welcome to the Merrin & Sallow training day. Everyone here is made up, and nothing you do leaves this room. | OK. "made up" is plainer than "fictional" and fits Julian's casual register. |
| ca14 defend | Julian Sallow | You're on a training day. Some posts in the feed give too much away, ... | OK. Reads a touch curt but matches the other brief lines ("You're on a training day: ..." in the annual shell). |
| ca18 | Ama Owusu | Welcome to the Merrin & Sallow training day. I look after security for the practice. | OK |

Checks: UK English, no banned vocabulary, no "exercise", "fictional firm", "red team" or "Break Escape" in any changed line. No choice text changed, so no route semantics change.

Findings: none needing a fix.

Out of scope, noticed but not changed (not on the brief): ca20 zainab_hussain.ink line 79 and e20 source, plus ca20_defend scenario.json.erb, still say "Tarrowby exercise" / "training exercise". The ca18 ink header comment says "training exercise" (comment, not shown to learners). tools/video/takes/*.mjs hold the old text in take scripts.
