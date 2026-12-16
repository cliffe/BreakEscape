# m04 friction trim: delta review R2 (16 Dec)

Reviewed: 9bc57b4283 (R1 fixes) on branch feat/m04-office-delta. Review only: no scenario, ink or test file was changed.

Counts: **B 0, M 0, m 3**. All R1 findings (M1-M3, m1-m11) are fixed; the accepted skips (m12, two mild m11 items) were not reopened.

## Gates (re-run by the reviewer)

| Gate | Result |
|---|---|
| `compile-ink.sh m04_critical_failure` | 14 compiled, 0 failed, no diff |
| validator | 0 errors, 47 warnings (none in the changed lines) |
| dialoguelint | 0 ERROR; briefing max 30 words (excluding speaker); only the two old blank-reentry CHECKs |
| `check_mapping_index_drift.rb main` | 0 failures |
| `node --test test/js/m04*.test.mjs` | 152/152 |

## R1 findings, one by one

| R1 | Result |
|---|---|
| M1 | Fixed. briefing :151 is both the cue and the order (27 words with speaker), so "That's the order." and "Lives first. Intelligence second." both answer something said. |
| M2 | Fixed. :974 and :981 now read "Only Vance can sound the evacuation, from the ops-desk klaxon." No warning against the klaxon remains. |
| M3 | Fixed. Three lights texts end "Nightshade says Bank B alarms at zero." (29, 29 and 27 words), so the clock's meaning is stated and Nightshade's briefing promise (:33) has a payoff. `skipIfGlobal: attack_prevented` unchanged. |
| m1 | Fixed (:139, 26 words with speaker). |
| m2 | Fixed. The "talk him round / costed them" line is back at :90; the doubled operative list is gone. |
| m3 | Fixed. The hub label is "Is this part of something bigger?" and the first line answers it. Route files r36-r40 and the node test were updated to match; nothing else names the old label. |
| m4 | Fixed in meaning (cloner now introduced as "in your kit"), but the line is now too long: see m1 below. |
| m5 | Fixed. `promised_voltage_alive` is declared in the phone ink (:16) and in scenario globalVariables (:3593). `voltage_priority_update` branches before the re-ask; the compile and the route runner see a valid divert. A player who promised alive skips the stance choice and the +10 handler confidence (no other effect). |
| m6 | Fixed for the Erlang-first order (second mapping, index unchanged, `skipIfGlobal: flag_privesc_submitted`, declared). The deviation is accepted. One order is still stale: see m2 below. |
| m7 | Fixed ("their way back in", :1172). |
| m8 | Fixed. :1449 carries "Their route in, proven..." (2.5 s, `skipIfGlobal: anomaly_detected`, declared), sent only with the dial unread and Voltage up. The other two route-proven mappings stay silent. It lands at 2.5 s, before the lights text (10 s) and the dial text (12 s), so the last text still points at the dial. |
| m9 | Fixed (:1057, `skipIfGlobal: operative_relay_defeated`, declared, 16 words). Relay's clone line (:154) makes her hostile, so the text matches the ink. |
| m10 | Fixed (:1584 and :1585, 25 words). The alerted text (:1583) is unchanged and does not need the point, Relay is named there. |
| m11 | Both strong items done (P10 line cut, "routine audit" cut). "Regulator" still appears at :137 and :170, but the second is now a short imperative, which is acceptable. |

## New problems from the fix

None are blockers or majors. No text now fires in the wrong order or twice, no skipIfGlobal names an undeclared global, no new VAR is missing from globalVariables, there are no em dashes or semicolons in the changed speech, and no new riddle talk or answer given away.

## m (minor)

### m1. Briefing :94 is over 30 words with the speaker
m04_opening_briefing.ink:94 is 30 words without the speaker and 32 with it (the old line was 28). The R1 fix text was 29. Fix:
> Agent HaX: You don't have to fight them all. Your cover and the cloner in your kit will get you further. If they make you, you're cleared to.

(28 words with speaker; unvoiced new line, so no TTS cost beyond the line already marked new.)

### m2. FTP text still points at an override already submitted when flag 3 came first
scenario.json.erb:1185. The merged text skips only on `flag_erlang_rce_submitted`. A player who submitted the privesc flag first (it comes from the same root shell) is still told "pull the charge-ceiling override from /root". The R1 fix covered only the Erlang-first order. Fix, no new mapping and no index change: reword so the stale clause is harmless, with the port pointer first:
> The job card names the high port their Erlang/OTP SSH daemon listens on. Guide on request. That backdoor shell is root: the /root override is a flag too.

(28 words.) If the owner wants it exact instead, the only route is a condition split, which would lose the Erlang pointer in the privesc-first case.

### m3. Stale comment on a now-silent mapping
scenario.json.erb:1456-1459. The comment says "This names the clock and what zero does. Nightshade's briefing line pays off", but the mapping below it (:1460-1464) sends nothing now; the lights texts carry the clock. Fix (comment only): replace the comment with "Silent since the friction trim: the lights texts (attack_mechanism_known) name the clock and what zero does."
