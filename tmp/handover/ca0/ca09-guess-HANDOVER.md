# ca09 guess-list fixes, burst 1 (CA0)

Branch ca/ca09-guess-list, worktree .claude/worktrees/b-ca09-guess, head 027e24d20f (one commit on main da867e6f51). Source: tmp/handover/ca0/ca09-pt-r1206/REPORT.md.

## Per finding

- M1 guess list vs Q1 (fixed). `scenarios/ca09_passwords/scenario.json.erb` guess.strings.patternsIntro (~line 623) now says the patterns miss on Colin because his password is not one of them, and that a word plus number/symbol would be opened. reuseStep.note (~612) says variants (number, symbol, longer) are tried next and open the account just as fast, so a variant of a reused password is still the reused password. Q1 reportReply (:398) adds "(It missed on the guess list because Colin did not use it; for anyone who does, it opens the account.)". Same text in fragments `awareness/e9/full_only.json` and `e9/defend.json`, and `ca09_passwords_defend/scenario.json.erb:270`. d003037910 had already done the "why tried" rows and Fuelr variant line; not repeated.
- m1 ladder stalls (already fixed by d003037910, no change). passphraseIntro and strings.trying ("still running: years to go, so the attacker gives up") are in place; the report was from main 4b082ca19f. The row still sits in "trying" until Switch off by design (engine, no timer); left as is. Burst 2 should confirm the new status text shows.
- m2 button vs text (fixed). strings.stepAway (erb :661) now "Go and see Chidi at his desk for a minute and read what is on his screen. He may ask you something about it. Your place on the kiosk is saved."; stepAwayGo "Go to Chidi's desk" (was "Read the screen"). Objective title "Read the screen on Chidi's PC" unchanged. Proof script tools/playtest/ca-r5-c7c-ca09-proof.mjs:95 regex accepts the new button.
- m5 (part fixed). Sign-in ladder note (erb :481, defend erb :353, defend.json:218) was "any of these beats a password on its own" then scored the app 50; now "all three beat a password on its own, so pick the one that is hardest to trick." Left: the Q1 two-option wording giving the answer away (the options differ in plain content; reworking needs a design call, and the guesser already teaches it).
- Left, not asked: m3 "Someone's in the way." toast (engine/timing), m4 objective tick timing, n1-n3.

## Spoken lines
None changed (no ink, no bark fields; all edits are on-screen strings). No voicing needed.

## Checks (all run after commit)
- Defend twin: gen_e8_e17_shells.py --repo <worktree> into scratch (/tmp/claude-1000/s/405334575243/scratchpad/regen/new); diff against committed ca09_passwords_defend/scenario.json.erb empty.
- validator --strict-social --no-graph --skip-ink: ca09_passwords 0 errors / 8 warnings; ca09_passwords_defend 0 errors / 10 warnings.
- node --test: parity + step-away copy + triage-choice + password-guesser: 110/110. social-ca09-*, office-kit, episode-beats, validator-social-*: 924/924.
- grep test/ and test/js for edited strings: only a fixture in social-triage-choice.test.mjs (own text, unaffected).
- No ink, no eventMappings change, so no ink routes or mapping-drift run needed. Dungeon graphs not regenerated (no structure change).

## Burst 2 live proof (port 3832, keyless server, BE_SPRITE=female_office_worker_v2)
1. From the worktree, start the keyless server on :3832 (record its PID; kill by PID). New game row of your own for ca09_passwords.
2. Run tools/playtest/ca-r5-c7c-ca09-proof.mjs against 3832 (or drive by hand): research notes, open guesser, step all rows.
3. Check: patterns intro and the Pennington1994/Bramble!/Tarrowby1994 row notes read together; reuse row note shows the variant line; the random-words row reads "still running: years to go..."; Q1 reply after Report shows the parenthesis; sign-in ladder note; kiosk step-away shows "Go to Chidi's desk" and the new text, and the objective follows.
4. Also open ca09_passwords_defend and check Q1 and the ladder note.
5. Close browser and server by PID.
