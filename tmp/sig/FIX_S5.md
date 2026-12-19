# Fix round S5 (Wrona) after R1

Commits on eh/sig-wrona (base 5cd41d41d8):
- M1 dbaeba3996: Gwen's harbour branch moved above Cold/wary (below Burned and cascade), once-only; sets gwen_cool_noted and lodge_nar_cool when wary or influence <= -20 so the generic "pushed too hard" narrator never blames the player. Fixtures steward_harbour_warning_wary, steward_harbour_warning_cold.
- M2 48e01b0ac7: failure path runs the stage beat, then "He puts his glass down and goes to find Gwen. #exit_conversation". This commit also holds the Wrona-side ink of m1 (hub gate `and not wrona_trick_won`), m4 (name) and m5 (voice), as one file. Fixture wrona_trick_failure now asserts the chat closes.
- m1 c3605362b3: Quayle and Hargreaves trick options gated on quayle_trick_won / hargreaves_trick_won; fixture wrona_trick_option_gone_after_win.
- m3 4797b9ed1d: pending.json note reworded (tablet keeps lamp and sea door payoff; no Quayle/Hargreaves precedent).
- m4 26e41f3e04: "Ellen Marsh" -> "Morwenna Treloar" (board erb lines, Wrona ink, test; no match for Treloar or Morwenna in scenarios/, test/js or app).
- m5: "I would not cross them." (ink in 48e01b0ac7, tests in 26e41f3e04 and the following test fix).
- m2 (reload loses queued walk): not fixed, by instruction.
- Ops golden recapture: last commit.

Changed lines verbatim:
- Tomasz Wrona: The harbour office checks my tide log every season. I would not cross them.
- Tomasz Wrona: Morwenna Treloar signs everything herself. Who are you? 
- Narrator: He puts his glass down and goes to find Gwen. #exit_conversation
- Option: [Morwenna Treloar at the harbour office asked me to check your log for tonight.]
- Board: "Harbour office: tide notices to Morwenna Treloar, harbourmaster."

Gates: ink-routes 0 failed of 1388; node tests 90/90; validator 0 errors, 111 warnings; mapping drift 1 scenario 0 failures; ops capture 1 run 0 failures.
