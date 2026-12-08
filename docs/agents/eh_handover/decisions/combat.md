# Combat: decisions for the owner (eh_lodge finale and m01-m10)

Written 8 Dec 2026 from the repo (build/deduction at 86f3afa8ab). The scratch notes and the agent's
handover note (/data/tmp/scratch/handover/combat-p0-baseline.md) are gone, so this is rebuilt from the
plan, the commits and the code. Gaps are marked **GAP**.

Sources: planning_notes/combat/COMBAT_PLAN.md; HANDOFF_2026-12-03.md (Combat baseline row);
OWNER_ANSWERS_2026-12-03b/c.md; test/fixtures/combat_probe_baseline.json; tools/playtest/combat-baseline.mjs;
public/break_escape/js/systems/test-bridge/combat.js (commits fa3cceb707, 522a49f79b);
scenarios/eh_lodge/scenario.json.erb (lines 43-73 and 3195-3370).

## 1. Overview

- **Today:** you punch (F: jab, jab, cross) and can hold block (Q). Enemies show a "!" before they swing.
  Some bosses, Dagon among them, also make a ring on the floor that you step out of.
- **It is easy and a bit dull.** One punch knocks an enemy back out of reach, so its swing is called off.
  Mashing punch wins most fights without taking a hit. Most enemies hit for 2-6 out of your 100 HP, and
  they are all slower than you. The "!" circle is about twice the real reach, so it misleads you.
- **In the lodge:** playtesters said Dagon "came down in a few punches", "no readable HP", and
  "stand and trade 24 punches, a bit grim". The real danger was two robed figures chasing at once.
- **The plan changes this:** enemies keep swinging when hit (they have poise), the warning circle shows the
  true reach, and heavy attacks show "!!". You get a parry (block just as the "!" ends) and a boss
  health bar. A difficulty setting is added, with a Story toggle for stuck players.
- **Why it matters for fun:** fights become a short read-and-react test, not mashing. Fighting stays a
  fair route but costs something. It should never be cheaper than solving the social puzzle.
- **What stays the same:** every new behaviour is switched on per scenario. If a scenario sets nothing,
  play is as today. The one exception is how the warning circle looks.

## 2. Phases

```
P0  measure today ──> P0.5 lock the settings list ──┬─> P1 readability + difficulty ─┐
    (built; baseline                                 └─> P2 poise + parry ───────────┴─> P4 lunge ─> P6 m01-m10 ─> P7 lodge finale
     numbers NOT yet saved)
```

| Phase | What it delivers | What the player sees |
|---|---|---|
| P0 | Engine refactor (no behaviour change), a file of every enemy's numbers, the test arena, and the **fight probe** (a bot that fights each enemy 4 ways and counts hits). | Nothing. It records today's fights so we can tell if we break them later. |
| P0.5 | The new settings are added to the scenario format and the validator, with safe ranges (poise 0-3, attackers 1-4 and so on). | Nothing. |
| P1 | Difficulty presets (story / standard / hard). A Story toggle in display settings, linked from the knock-out card. A boss health bar. A true-size warning circle, with "!!" for heavy attacks. Bosses can stay hurt after you retry. Wider phone Punch/Block buttons. | A boss bar with a name, fair warnings, and a way out for a stuck player. |
| P2 | Poise (an enemy shrugs off its first hit or two). Committed swings (punching mid-swing no longer cancels the swing). Parry, with a one-time tutorial prompt. A cap on how many enemies attack at once. | Mashing stops working. Blocking, timing and stepping away start to matter. |
| (later) P4, P6, P7 | Lunge attack; m01-m10 rebalance; the eh_lodge Dagon fight tuned (section 4). | |

P3 is retired: dodge was dropped on 3 Dec ("would require a new animation for every character").

## 3. Open calls

### C1. `combat_probe`: what the "block-punish" probe means (needs your sign-off)

**What it is.** The fight probe plays each test enemy with 4 fixed styles: stand still, mash punch,
mash while walking in, and block-then-punish. The results are saved as the baseline. After P1 and P2 we
re-run it with the new options off; if a fight's numbers move out of the saved range, we broke something.
The **original description** (commit fa3cceb707) and the version being run (WIP 522a49f79b) differ:

```
- 'block-punish'  Q is held through each swing; once the swing is over, two punches, then Q again
+ 'block-punish'  the player walks next to the NPC first, then Q is held through each swing; ...
```

Under the original, the bot stood where it spawned and never reached the enemy, so the style measured
nothing: zero hits each way. The agent changed it to walk in first, like the mash style. That changes what
P1-P4 are compared against, so it was held for you.

| Option | Effort | Risk | Effect on fun and difficulty |
|---|---|---|---|
| **a. Accept "walk in first"** (the version being run) | S: finish run 3 and write the file | Low. Runs 1 and 2 agreed within about 1 hit | None directly. Gives a real "careful player" number. Later checks ("a blocker takes full damage on at most a quarter of swings") need this |
| b. Keep the original description | S: revert 2 lines | Medium. That probe is always zero, so it cannot catch a block or parry bug | None directly. Blocking goes unmeasured |
| c. Keep both, as two named styles | S+: one more style, about 12 more fights | Low | As a. Keeps the old meaning, but the old meaning measures nothing |

**Recommendation: a.** The original style never touched the enemy, so it has nothing worth keeping.

### C2. Sign off the baseline itself

**What it is.** The baseline records 4 test enemies (brawler, guarded, slugger, cower) x 4 styles x 3
runs. It keeps the lowest and highest counts, not exact numbers, and rejects any run under 50 fps. P1 does
not start until the file holds real numbers. It still reads `"measured": null`. Run 3 stopped at
slugger / block-punish, and the numbers from runs 1 and 2 were in the lost scratch notes (**GAP**).

| Option | Effort | Risk | Fun / difficulty |
|---|---|---|---|
| **a. Re-run in the test arena** (3 runs, about 49 fresh games) and sign off on ranges | S (about an hour of machine time) | Low. The arena exists (d1d0b9847b), and games can be made without a new mission row | None. It is a safety net |
| b. Use the fallback: a fresh m01 game against Derek, Kevin and Maya | S | Medium. Real story enemies, but it ties the baseline to m01, which P6 later retunes | None |
| c. Skip the baseline and rely on the numbers file and unit tests | none | High. Nothing checks whole fights. The stun-lock is a timing effect only a live fight shows | Risks quiet changes to m01-m10 fights before the playtest |

**Recommendation: a.** **GAP:** whether BE0 gave its "yes" to the arena. The plan says "pending BE0
yes", and the arena was committed anyway. Agent rules forbid adding Mission rows, so arena games must be
made with swap-scenario-game.rb.

### C3. The new warning-circle look, on in every mission (found in the plan, no answer recorded)

**What it is.** The plan's one always-on change. The "!" circle shrinks from 60 px to the true reach
(32 px, or 48 px once the swing starts), stops pulsing in size, and heavy attacks show "!!". Your
3 Dec answers cover parry, difficulty and bystanders, but not this.

| Option | Effort | Risk | Fun / difficulty |
|---|---|---|---|
| **a. On everywhere** (as planned) | M, inside P1 | Low. The look changes in m01-m10 just before their playtest | Fairer: what you see is what hits you. Slightly harder to spot at a glance |
| b. Opt-in per scenario | M+ | Low | m01-m10 keep a misleading tell |
| c. Smaller ring, but keep the size pulse | S | Low | The pulse makes the zone look bigger than it is, which is the original problem |

**Recommendation: a.**

### C4. The Dagon fight in eh_lodge (P7): how hard?

**What it is.** The Dagon you face depends on the tide. These numbers are from the scenario file today:

| Form (when) | HP | Punch | Ring | Hits to KO you if you stand still (100 HP) |
|---|---|---|---|---|
| Shadow of Dagon (case solved) | 45, starts at 30 | 5 | 10, once | about 20 (a victory lap; the plan exempts it) |
| Dagon (waking) | 80 | 6 | 12 every 9 s | about 17 |
| Dagon of the Deep (robes mark) | 140 | 6 | 12 every 7 s | about 17 |
| Father Dagon (rite mark) | 160 | 6 | 15 every 7 s | about 15 |
| Father Dagon in full flood (5 mistakes) | no fight: a cutscene, then LOST | | | |

In the lodge you also regain 2 HP a second after 5 s out of combat, up to 80% (fb_regen). P7 aims for
**4-10 hits** to knock out a player who stands still, so you feel the boss's weight. It also adds a boss
bar, poise, "stays hurt after a retry", and at most 2 attackers at once.

| Option | Effort | Risk | Fun / difficulty |
|---|---|---|---|
| **a. Plan as written:** raise each form's punch (about 12-20) to meet 4-10 hits; add boss bar, poise 2, keep damage, 2 attackers | M | Medium. Live re-tuning was needed in 3 earlier rounds. Hardest at high tide, which is when the player is already losing | A real boss with a readable bar. A losing player feels the tide's cost. "Stays hurt" softens retries |
| b. Readability only: boss bar, poise and 2 attackers, damage unchanged | S | Low | Clearer, still easy. Matches "Easy, not dramatic" |
| c. Scale with the tide: waking at about 10 hits, rite at about 5 | M | Medium | The strongest link between your calls and the fight. Needs one more tuning pass |

**Recommendation: c**, built as a with per-form numbers. It is the plan's target range, placed on purpose.
**Plan correction (no decision needed):** P7 says "the fed Dreamer (400 HP)". Your cp_route answer (a)
made the full-flood form a cutscene with no fight, as the file shows. P7 should drop the 400 HP fight.

### C5. Eldritch Hacker firearms and spells (P8): still "TBC"

**What it is.** Section 5 of the plan: cultists with pistols and a laser-line warning, slow spell bolts, and
Dagon summoning hidden figures. You would find gear such as a flare pistol or a banishing sign. The rule
is that a gun or spell ends a fight, never a case.
**Options:** a. yes, after P4 and the lodge redress (L, new projectile system, new art); b. spells only, using
the existing ring and ward (M); c. not now (none).
**Recommendation: c for now**, then decide after a human playtest of P7. Guns would change the lodge's tone
more than any other item in the plan.

### Already answered (3 Dec), recorded for completeness
Parry only, no dodge. Difficulty is set by the scenario (`standard`), plus the Story toggle. Bystanders
keep 10 damage at speed 145. Chasers stay at speed 145 or below, so a phone player can always walk away.

## 4. What happens after you decide

| Step | Size | Notes |
|---|---|---|
| 1. Finish P0: re-run the probe with your C1 choice, write the baseline, rerun the gates | S | The rest of P0 is built and in gate 13; the partial review leaned "pass with minors" |
| 2. P0.5: schema and validator for the new settings | S-M | Can start now; it does not need the numbers |
| 3. P1 and P2, in parallel (no shared files) | P1 L, P2 L | P2 is the riskiest: the core swing logic. Both re-run the baseline with the options off. The icon board's F1 waits for P1 |
| 4. P4 lunge | M | |
| 5. P6 m01-m10 rebalance (one agent per mission) | L | Only new games get it, so playtesters must start fresh |
| 6. P7 lodge finale with your C4 choice | M | After the lodge redress |
| 7. P8, only if C5 is yes | L | |

Rough total to a playable lodge finale: about 6-8 packets, each with tests, one live proof and a review.

## Gaps

- The review rounds: commits show plan revisions 1-6, all on 3 Dec. The file header still says
  "revision 4", and the rev 5 and 6 commits came before the "rev 4: dodge dropped" commit. No review
  files for the combat plan are committed. I cannot confirm that 4 review rounds happened or what they found.
- The numbers from probe runs 1 and 2 were lost with the scratch notes.
- BE0's answer on the arena mission row.
