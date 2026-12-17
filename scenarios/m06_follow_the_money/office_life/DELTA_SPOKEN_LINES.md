# m06 office life delta: spoken lines

Built from `DELTA_PLAN.md` at branch `feat/m06-office-delta`. Not voiced yet: dialogue review first, then voicing. `sc` is `scenarios/m06_follow_the_money/scenario.json.erb`, `phone` is `ink/m06_phone_agent_0x99.ink`. Line numbers are at the build commit.

## New voiced lines (four clips; none exist yet)

| # | Speaker | File:line | Text | Re-voice an existing clip? |
|---|---|---|---|---|
| 1 | Lerato Dlamini | `ink/m06_npc_lerato.ink:27` (knot `upset`) | Stay back. I saw what you did. | No, new clip |
| 2 | Tomasz Wisniewski | `ink/m06_npc_tomasz.ink:26` (knot `upset`) | Please keep away from me. | No, new clip |
| 3 | Agent HaX | `phone:364` (knot `hub`, executive badge recap, third branch) | The spare executive badge was signed out to Volkova. She won't talk to you now. Ask me for a copy. | No, new clip (the `irina_ko` and `irina_taken` branches around it are unchanged text) |
| 4 | Agent HaX | `phone:591` (knot `exec_reader_help`, new `found_architects_fund` branch) | Volkova still has the spare on her. She won't talk to you now. Ask me for a copy. | No, new clip |

Both upset openings play only after a hit on someone on the floor (`floor_staff_upset`). Lerato's plays after a hit on Dani, Tomasz or Irina; Tomasz's after a hit on Dani, Lerato or Irina.

## Changed gates, same text (no re-voice)

| Speaker | File:line | Text | Change |
|---|---|---|---|
| Agent HaX | `phone:319` | Volkova kept a wordlist of what people here pick. Ask and I'll send a copy. | Now also plays for `irina_struck` (gate `irina_ko or irina_struck`) |
| Agent HaX | `phone:189`, `:211`, `:213` | menu choices, unchanged | Gates read `irina_struck` as well; no text change |
| Agent HaX | `phone:227` | How do I play Volkova? (choice) | Gate gains `and not irina_struck`; no text change |
| Dani, Lerato, Tomasz | `sc` pools (`coffee`, `grumble`, `phone`, `phone_message`) | all eight pools, lines word for word | Object form with `requireGlobal: { floor_staff_upset: false }`; TTS cache keys unchanged |
| Lerato, Tomasz | `sc` exchanges (four) | `ex_floor_after_irina`, `ex_floor_after_seizure`, `ex_floor_after_satoshi`, `ex_dani_tomasz_late_shift` | `floor_staff_upset: false` added; `ex_floor_after_satoshi` also needs `irina_taken: true`. No line changes |

## HaX texts (written, not voiced)

All `sendTimedMessage` rows appended to HaX's `eventMappings` (the last twelve; `sc` around `:1960` to `:1995`).

| Trigger | Text |
|---|---|
| `staff_struck` true | Leave HashChain's staff alone. They're not part of this. |
| `irina_struck`, fate open, money not settled | You hit Volkova. She won't talk to you now. If you need her badge or wordlist, ask me for a copy. Her fate is still open. |
| `irina_struck`, fate open, money settled (R2 m3) | You hit Volkova. She won't talk to you now. If you need her badge or wordlist, ask me for a copy. Knocking her out settles her fate. |
| `irina_struck`, fate settled | You hit Volkova. She won't talk to you now. Her fate is already settled. If you need her badge or wordlist, ask me for a copy. |
| `assets_decided`, Irina struck and undecided (R2 m1) | That's the money settled. Nobody has decided what happens to Volkova, and she won't talk while she's hostile. Knocking her out settles it. |

The Irina texts carry `skipIfGlobal: irina_ko`; the nag twin carries `skipIfGlobal: irina_fate_decided`. The base nag ("That's the money settled. Volkova is still on the trading floor ...") gains `irina_struck !== true` and its text is unchanged.

## Credits lines (written, not voiced)

| `sc` line | Text | Condition |
|---|---|---|
| `:272` | DR. IRINA VOLKOVA: Hit, though not knocked down | `irina_struck && !irina_ko` |
| `:283` | DANI OKONKWO (TRADER): Struck; had done nothing wrong | `trader_struck && !trader_ko` |
| `:286` | LERATO DLAMINI (FLOOR COORDINATOR): Struck; had done nothing wrong | `lerato_struck && !lerato_ko` |
| `:288` | TOMASZ WISNIEWSKI (APP SUPPORT): Struck; had done nothing wrong | `tomasz_struck && !tomasz_ko` |
| `:292` | PRIYA RAGHAVAN (ANALYST): Struck; had done nothing wrong | `analyst_struck && !analyst_ko` |

Dani's two and Priya's two "left alone" lines gain `&& !*_struck` (text unchanged). Credits text goes through the credits sequence, not NPC voices; no TTS clip is expected unless the credits narration voices personnel lines.

## Barks

None added.
