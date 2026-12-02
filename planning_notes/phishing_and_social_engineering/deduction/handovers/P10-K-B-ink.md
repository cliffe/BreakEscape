# P10-K-B ink: fixture B, "Night shift" (ink checkpoint)

Commits `d75400092`, `4fdf41775`, `a6c8473dc` (only `scenarios/test_social_deduction_b/ink/*.ink` and the
compiled `*.json` beside them). Starts from `P10-K-B-data.md`.

## What was written

- `ded_b_tomas.ink`: `start` greets → `hub.topics`. The re-entry line is in knot `hub`, and the goodbye parks
  at `hub.topics` (dialoguelint blank-reentry). Four topics as §9.1 has them, plus the kind word (`+20`, once,
  `ded_b_tomas_kind_given`) and "Leave it there.". The grants are at :50, :58 and :71, the alarm progress topic
  at :63 (no wary branch, charged). The wary branch (:75) uses §7.2's words. Each answer line is followed by one
  more line before the hub (§7.1 timing). `charge` (:80) plays the tell only on the charge that crosses `wary`
  (`temp was_wary`), so asking about the alarm while already wary gives no second tell. No `ded_b_tomas_latched`.
- `ded_b_lindqvist.ink`: pay gives the copy once (`#give_item:notes` :32, `complaint_given` local VAR; a
  re-ask gets a short line). There is a light topic (the building). The `{b_heard_alarm}` choice gives §9.1's
  two lines word for word (:45-46, code 4417 in plain text) and a short reminder on a repeat (:42). No grants.
- `ded_b_okoro.ink`, `ded_b_haddad.ink`, `ded_b_morgan.ink`: §9.1's topic plus one light topic each, so every
  suspect has the same shape. Each has a warm line at `start`, one guarded line, and no tags.
- `ded_b_security_manager.ink` (phone, no self-prefix). `start` checks `{deduction_closed}` first, then
  `{start > 1}` so a reopen never replays the opening. The opening has the cabinet code (:24), the profile,
  "refer, not a finding" and "Name anyone the evidence supports.". `report_hub` and `close_check` also check
  `deduction_closed` at the top, because a reopen resumes at the last choice knot. There are four name choices
  guarded `deduction_verdict_<s> == ""` (:38-41). Each tag is on Nair's reply (:55-67), followed by a lone
  "Go on". There are also "Remind me of the profile.", "That's everyone." and "Not yet. I'm still looking." (:44,
  an exit). `close_check` (:74) uses §9.1's warning with "Yes, send it" / "Not yet" (:76). `send` (:83) has
  `Sent. #verdict_close #exit_conversation` and then the after-close line. After close, only "The report has
  gone up. Thanks for tonight." is shown, with a "Goodnight, Priya." exit. No line implies a count (DL10).

## Proof

- Compile: inklecate, all six, no warnings.
- `validate_scenario.rb … --strict-social`: exit 1. The only ❌ is the known `validate_cracking.rb` R2-4 on
  `b_lindqvist_grievance`. There are **no DL findings at all** (DL8 re-run quiet, as in the data handover). Other
  findings are unchanged from the data checkpoint: the `timedConversation delay 1500` ⚠ (kept, §9.1/§7.8) and
  generic suggestions. One mid-run 💡 ("Noted:" read as a speaker prefix) was fixed.
- dialoguelint: `Totals by rule: none`. Longest lines: person 23 words, phone 24 (Haddad) and 23 (Nair).
- inkcheck from `start` on all six (plus `b_heard_alarm=true`, `deduction_closed=true`, `report_hub`): 0
  failing, 0 runaway. loopcheck on Tomás `hub`/`start` (and wary), Nair `start`/`report_hub`/`after_close`, and
  each suspect `hub`: no runtime errors over 200 steps × 6 strategies.
- Influence sim (scratch, the external bound to move influence and set wary at −20). Order unhappy, gadgets,
  alarm, pay: 0, −15, −30 with the tell once, then pay gives the vague line at no cost. The kind word gives −10.
  Order unhappy, gadgets, pay, alarm: wary after pay, the alarm still answers, −45.
- Tone parity: a blind Sonnet reviewer, given the four suspect inks only. Round 1 guessed Okoro 40, Lindqvist
  25, Haddad 20, Morgan 15, because Okoro's rota line was the only sharp one. Fixed: softer rota line, a light
  topic per suspect, an even guarded line and warm line each, and Morgan's and Lindqvist's defensive phrasing
  softened. Round 2 guessed Haddad 60, Okoro 55, Lindqvist 50, Morgan 40: "nothing is clearly separated", and
  no line hints at a plan, payer or threat. Round 2's left-over notes are §9.1-fixed content: Haddad naming
  her ticket and laptop, and Lindqvist's alibi and code lines.

## Open

- dialoguelint labels `ded_b_haddad.ink` `[phone]` although Haddad is a person NPC. This looks like a
  channel lookup slip in the lint. The line is within both caps anyway (24 words).
- `Tomás Rivera:` lines were linted (14 counted), so the §11.8 non-ASCII skip did not hide them here.
- The browser checks are still owed (T0-B): that `se_influence` sets `ded_b_tomas_wary` in the same tick (the
  tell relies on it), and the phone reopen behaviour after `still_looking` and after close.
- No change to `conformance.json`, `atoms.js` or `good/`, `final_call/`, `layout/`. Nothing to mirror from the
  ink: the stubs in `good/` still carry every tag and knot the lints need.

## Round 1 review fixes: plan deviations (P10-R1, KB_R1.md)

- F7 closeRoute (§4.9): old none; new "How this case closes: message Priya Nair with your report. Anyone you don't name is cleared."
- F8 badge log (§9.1): old hint toast only; new also a readable `notes` printout `b_badge_printout` in b_server with the same text.
- F9 cabinet code (§9.1 Nair opening): old Nair "HR's cabinet code is 7310 if you need the files."; new Nair "The cleaner, Tomás, has the HR cabinet code, and he hears everything on nights." and Tomás start: "Evening. Mind the wet floor. Coffee's in the pot. Nair asked me to pass on the HR cabinet code: 7310." (the start knot plays once).
- F10 scenario_brief: old "ENTROPY has people on the night shift"; new "ENTROPY is working inside the night shift".
- Also: Nair opening gains choice "On it." -> new knot `on_it` (F6); close_check gains a gated line (F11).
- Bridge impact: new knot `on_it`, new choice text "On it."; Nair's first message no longer contains 7310; it is in Tomás's start line; new object id `b_badge_printout`. No renamed knots, tags, cell ids or globals.
