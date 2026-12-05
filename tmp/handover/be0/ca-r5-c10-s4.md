# ca18 CA R5 C10 session 4 (R2 fixes)

Branch fix/ca-r5-c10, worktree .claude/worktrees/b-ca-r5-c10.

## Done
- Merged fix/ca-r5-c11 (f9fc7500ce). One conflict file (test/js/social-awareness-office-kit.test.mjs, three hunks): took C11's side, folded C10's `barkNoDone` into `followThroughNoDone` for ca18, dropped the `kit_ca18_out` regex hack in barkGateOk. The name-exemption filter merged without conflict.
- barkGateOk: a row on the choice event whose condition holds `value === 'words'` (ca18's good-path Ama bark) is gated positively (reads out, no !done, no kit_quiet). Every other row on the choice must read out, `value !== right` and the live `globalVars.kit_ca18_reset_choice !== 'words'`.
- M1: bad-path Ama bark now ends `&& globalVars.kit_ca18_reset_choice !== 'words'` (kit source merrin_sallow.json chg_ca18_reset_choice and scenario.json.erb). onceOnly kept. Good-path bark untouched.
- minor 1: the kit_ca18_moved row drops `!done` and takes the same live guard (C11 ca05 shape). W56 pairing test now exercises ca18 under followThroughNoDone.
- Regenerated with `apply_training_room.py --repo <worktree> --kit <outdir>`; only those two rows changed; copied ca18 scenario.json.erb and kit_ledger.json (office_kits/ledger/ca18_credential_attacks_at_scale.json). The defend twin has no kit_ca18 choice mechanic, unchanged.
- Driver tools/playtest/ca-r5-c10-lorna-proof.mjs gained PRE_HOLD_MS (sits on the open choice before picking, so the done backstop flips it under the chat).

## Live proof (keyless server :3466 from the worktree, stopped by PID)
- Game 16861, 'words', PRE_HOLD_MS=100000: choice stayed 'asked' to 70 s, flipped to 'silent' with done=true by 75 s under the open chat, then picked "three words". Result: choice 'words', Ama good bark ("...attackers' guesses are worthless now.") played, NO bad-path bubble, moved stayed false for the whole run. Console errors: none.
- Game 16874, 'silent': bad bark played ("Lorna, this morning's attackers have already guessed your new password." then "Turn down sign-in prompts you didn't start."), moved true.
- Evidence: tmp/handover/be0/ca-r5-c10-s4/ (shots + ca18_lorna_words.txt, ca18_lorna_silent.txt).
- Not run live: the t_tail (45 s, choice '') path; the driver sets 'asked' as soon as the options show, and t_tail needs choice === '', so it is covered by the same live guard and the W56 test only.

## Spoken lines
No new or changed NPC lines.
