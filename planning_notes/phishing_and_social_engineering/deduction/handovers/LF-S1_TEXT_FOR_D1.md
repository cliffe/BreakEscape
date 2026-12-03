# LF-S1: text for D1 (LODGE_FIX_PLAN rev 3, wave 1)

S1 (opus55) writes these lines; D1 owns `scenarios/eh_lodge/scenario.json.erb` and wires them. Every set is
alike for all five members (parity, DL32(c)). The conditions are suggestions in the server grammar; D1 checks
them against the rows it already has. No line plays before a verdict: credits run at the ending, the
circle hints at `onClose` after Finish.

## P11: who is below (five stage hints, `fb_staged`, one row per suspect, in suspect order)

Title for all five: `The circle`. Condition: `globalVars.deduction_outcome_<id> === 'missed_guilty'`.

| Suspect | `message` |
|---|---|
| `ded_l_quayle` | Prof. Harriet Quayle's voice is in the chant. |
| `ded_l_menon` | Ravi Menon's voice is in the chant. |
| `ded_l_oduya` | Delphine Oduya's voice is in the chant. |
| `ded_l_wrona` | Tomasz Wrona's voice is in the chant. |
| `ded_l_hargreaves` | Mei Lin Hargreaves's voice is in the chant. |

Two missed show two lines, Quayle's first by suspect order; the wording needs no "and" between them.

## P9: the two close hints together (R1 m6)

With no cultist missed but an innocent wrongly named, "The chant is thin and ragged. There are gaps in the
circle." then "Something below is waking." read as one beat in that order (a thin circle, and a warned
Dreamer). No joined wording needed; keep the row order (gaps row first).

## P9 / F-025: credits for good calls

**A right vouch, one per member** (`style: "entry"`, condition `globalVars.deduction_outcome_<id> ===
'right_clear'`). Place them after the walked-free and thrown-out blocks, in suspect order. The cultists'
rows never match; they exist for parity.

| Suspect | `text` |
|---|---|
| `ded_l_quayle` | You stood up for Prof. Harriet Quayle, and you were right to. |
| `ded_l_menon` | You stood up for Ravi Menon, and you were right to. |
| `ded_l_oduya` | You stood up for Delphine Oduya, and you were right to. |
| `ded_l_wrona` | You stood up for Tomasz Wrona, and you were right to. |
| `ded_l_hargreaves` | You stood up for Mei Lin Hargreaves, and you were right to. |

**Optional, a right name, one per member** (only if D1 wants naming credited too; `style: "entry"`,
condition `=== 'right_guilty'`, and **not** for Quayle when `lodge_sigil_confront` or `lodge_sigil_taken`
is true, since those two rows already credit her: add `&& globalVars.lodge_sigil_confront !== true &&
globalVars.lodge_sigil_taken !== true` to her row only):

| Suspect | `text` |
|---|---|
| `ded_l_quayle` | You named Prof. Harriet Quayle, and the circle lost a voice. |
| `ded_l_menon` | You named Ravi Menon, and the circle lost a voice. |
| `ded_l_oduya` | You named Delphine Oduya, and the circle lost a voice. |
| `ded_l_wrona` | You named Tomasz Wrona, and the circle lost a voice. |
| `ded_l_hargreaves` | You named Mei Lin Hargreaves, and the circle lost a voice. |

**The favour backfires** (`style: "warning"`):

| Condition | `text` |
|---|---|
| `globalVars.eh_end_a === true` | You fetched Harriet Quayle's cane, and the rite had its focus back. |
| `globalVars.eh_end_b === true` | You fetched Delphine Oduya's umbrella, and the buyer's money paid for one more voice. |

**The two help rewards** (`style: "entry"`):

| Condition | `text` |
|---|---|
| `globalVars.eh_sea_door_known === true` | Tomasz Wrona showed you the sea door, and you knew the way in from the water. |
| `globalVars.eh_player_warded === true` | Mei Lin Hargreaves's charm went down the stair with you. |

## For the `EH_LODGE_PLAN.md` owner

Plan §6.2 (about :886) quotes Kwame's old glasses line. The ink now reads (`ded_l_barman.ink`, `kwame_glasses`):
"Glasses. Nobody's cleared the professor's sherry glass, Ravi's cup or Siobhan's mug all night." and
(`kwame_tattoo`) "Saw it when she reached for her sherry. Didn't say a word. Neither did she."
