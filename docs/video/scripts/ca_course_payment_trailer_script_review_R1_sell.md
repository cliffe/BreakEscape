# Payment fraud course trailer, script r1: review R1 (sell and truth)

Reviewed 12 Dec 2026 against `docs/video/scripts/ca_course_payment_trailer_script.md`, `tools/video/edits/ca_course_payment_r1.json`, the ca01/ca04/ca07 scenarios and `Hacktivity/db/seeds/awareness_event.rb`. Read only.

## Sell

**M1. Half the film is cards.** Shots 2, 3, 7, 11, 12 and 13 are 4.5 + 3 + 2.5 + 5 + 6 + 9.5 = 30.5 s of 60 s. The owner rule is short chapter titles, then points said over footage. Shot 11 (three lines of text) and shot 12 (six lines) are bullet slides in all but name.
Fix: keep the chapter cards (3, 7) and the end card (13). Put k1 over footage of the finance check's first question (`ca_pre_finance_ab`; record a 3 s take if none exists) with a one-word chip FINANCE CHECK. Put h1 over footage of the Verify choice in the ca07 or ca01 inbox (the ring-back is the habit in action). That frees about 6 s for footage (see M2).

**M2. No payoff on either side, so the fun is not shown.** Each attack shot is 4 s of a composer panel being filled in. The viewer never sees the scam land, and never sees the defender catch one. The episodes have both: the landed reaction (`ca01_invoice_fraud/scenario.json.erb:419` "Derek's name was on it, the invoice number was real") and the caught line (`scenarios/_office_kit/ink/gwen_pritchard_ambient.ink:28` "Good spot on that bank-details email. That one would've sailed straight through.").
Fix: spend the time freed in M1 on one landed beat at the end of the attack block (ca01 flip text or the ca04 "flipLandedNoTells" screen, `ca04_exec_whaling/scenario.json.erb:404`), about 3 s, and one caught beat at the end of the defend block (Gwen's line at :28, about 3.5 s, voiced, no narrator).

**M3. Open line does not hook a stranger.** Gwen's "Heard you've been through the inbox. Some real traps in there lately." (`gwen_pritchard_ambient.ink:30`) is true but says nothing about payments or money; a cold viewer cannot tell what the course is about until 4.5 s in.
Fix (pick one, both voiced in-world lines): open on the cloned voicemail's money line, "The Leeds site: the agent needs the deposit, eighteen thousand four hundred, before five today" (`ca07_voice_ceo/scenario.json.erb:245`), and keep the "borrowed phone" line for shot 10; or open on Gwen's ca01 caught line (`:28`) if a take exists. If Gwen's :30 line stays, move it to after c1.

**M4. a3 is cryptic.** "Back up the cloned call." assumes the viewer knows a cloned call is coming. The ca07 attack is writing the email that goes with a cloned-voice call (`ca07_voice_ceo/scenario.json.erb:5`, `:29`), and the cloned voice is the newest, most curious thing in the course.
Fix: "Back a cloned voice with email." (6 words, 3.42 s, fits the 3.8 s window).

**m1. Open card "Three episodes" is filler.** True (the course is core_00, a start check, ca01/ca04/ca07, a final check: `awareness_event.rb:124-125`, `:168`) but it sells nothing.
Fix: "Three scams. You run each one first." or leave blank and let c1 carry it.

**m2. k1 sells nothing to a buyer.** "Answer a few questions before, and after." tells the learner a chore. The seed's reason is the selling point: "to measure what changes" (`awareness_event.rb:82`).
Fix: "A short check before and after shows what changed." (9 words, about 5.1 s; give it the shot 11 time) or "A check before and after measures the change." (8 words, 4.6 s).

**m3. a2's "her" has no antecedent.** "Email her assistant as the boss." reads oddly cold.
Fix: "Email the boss's assistant, as the boss." (7 words, 3.99 s; uses the c1 reserve slack, or trim to "Write to her PA as the boss." if a2 runs long).

## Truth

**m4. a1 says "fake invoice"; the learner fakes a bank change.** The ca01 attack is an email in the supplier's name about a real invoice, asking to change the payee (`ca01_invoice_fraud/scenario.json.erb:546-549`, target subjects `:729-741`). No invoice is forged. The seed pitch uses the same phrase (`awareness_event.rb:165`), so it is house copy, but the footage shows a bank change.
Fix: "Fake the supplier's bank change." (5 words), which also mirrors d1 ("Spot the fake bank change.") and makes the attack-then-defend link plain.

**m5. Chip EXECUTIVE FRAUD does not match the episode title** "Executive impersonation" (`ca04_exec_whaling/mission.json:2`), which is what the course page lists.
Fix: chip EXEC IMPERSONATION (shots 5 and 9).

**m6. Close card "The only security awareness training where you play the attacker first."** An absolute claim nobody in this repo can check. If the batch clip was owner-approved, leave it; otherwise use "Security awareness training where you play the attacker first."

Checked and true: Gwen's open line (`gwen_pritchard_ambient.ink:30`); c1; a2 (Catherine to her PA Tomás, `ca04_exec_whaling/scenario.json.erb:385`); d1 (bank-change emails in the ca01 inbox, `ca01_invoice_fraud/scenario.json.erb:186`, `:352`); d2 (`ca04_exec_whaling/scenario.json.erb:177` "About to board: need this paid before I land", voicemails `:210`, `:245`); shot 10 line and chip (`ca07_voice_ceo/scenario.json.erb:227-241`, learner does not clone the voice, so no line claims it); "Finance check" (`ca_pre_finance_ab` / `ca_post_finance_ab`, `awareness_event.rb:73-74`); the habit quote and h1 (`awareness_event.rb:162-163`); leaving "no pass mark" off (only core_00 says nothing is scored, `:84`).

## Drafter's questions

1. **4 s per snippet vs 12 s.** Four seconds is enough for a 5-word line over a panel, not for a scam to land. Keep 4 s for the build shots, add the landed and caught beats from M2 instead of stretching each to 12 s. Attack block then defend block is fine.
2. **Habit card 26 words in 6 s.** Too fast (4.3 words/s for the reader). Show the first sentence only, exactly as quoted, over footage (M1), 4 s. The second sentence ("however senior it sounds") is already shown by d2 and shot 10.
3. **"Three episodes".** Replace or blank (m1).
4. **No magnified insets.** Fine for 16:9 at zoom 2. In narrow, insets are not needed once the ca01 retakes exist; do not add them in place of retakes.
5. **ca01 narrow retakes.** Agree. Shots 4 and 8 at 9:16 zoom 0.5625 and 1:1 zoom 1 are unreadable, so the 9:16 and 1:1 cuts cannot ship until they are retaken in the narrow layout. Treat it as a blocker for the narrow renders only, not for 16:9 review. Check shot 9 (`t04n_pa_inbox.B`) at the same time.

B 0 / M 4 / m 6
