# Showcase scenarios for the deduction board (packet P10b-SC): plan

Status: **draft, plan only** (2026-12-02). No game files are written by this packet's planning step.
Author: P10b-SC planner (Opus). Builders: Opus writes each case sheet and the ink's voice, Sonnet builds data,
ink and bridge, Haiku 5.5 playtests (plan §10.4 packet row).

Sources read for this plan:
- plan §10.4 (the showcase paragraph and the 10b packet table), §9.5 (feature coverage, the checklist),
  §3.3 to §3.6, §3.11 (framings), §3.12 (minigames in a case and patterns P1 to P12), §4.1 (key names),
  §4.9 (fixture B's block, the house style for a case);
- the 10b commits: E3 `46ab12c0c`, E4 `a6b776757`, E5 `c1e29b62a` + `29a3dd952`, E6 `aacca178a` + `89aa5bc59`,
  E7 `78c76e8d4`, E10 `7783aa2e5`, E11 `82c898502`, E12 `66defc04a` (E8 skipped);
- the fixtures `scenarios/test_social_deduction_{a,b,c,d}/` and the reviews `reviews/KA_R1.md` to `KD_R1.md`;
- `SIGNOFF_ANSWERS_2026-12-02.md` (S4, S5, S12, S16, S20 above all);
- `README_scenario_design.md` "Deduction cases" (`:4579` to `:4655`).
- Orchestrator addendum (2026-12-02): cover a `trust` verdict and verdict nouns that name a next step
  ("Refer to HR" / "No further action"); both are "no fixture yet" in the README and the showcases supply
  the worked example.

## 0. What a showcase is, and the rules all five follow

A showcase is a **short, playable, fun teaching demo** that is also a test. Each one:

- lives in `scenarios/showcase_deduction_<topic>/` (collection `testing`), with `scenario.json.erb`,
  `mission.json` and `ink/`, is validator-clean with `--strict-social`, and has a bridge script
  (`tools/playtest/se/bridge-showcase-<topic>*.jsonl`, wired in `tools/playtest/se/run-suite.sh`) and a
  Haiku playtest;
- takes **5 to 10 minutes** for a player who knows the controls: 4 suspects, 3 to 5 rooms, one witness or
  two, one handler;
- has **one framing** (§3.11, signoff S6): murder mystery, Eldritch Hacker (find the cultists) or the new
  SAFETYNET game (find the ENTROPY agents). Five showcases over three framings: murder mystery 1, Eldritch
  Hacker 2, SAFETYNET 2;
- uses **placeholder, original names** only (people, places, societies, firms). Nothing here is a real
  person or organisation. The Eldritch society names are placeholders until the universe-bible pass (S13);
- follows the house rules for briefs and endings (the brief states the profiles and `briefText` verbatim,
  DL9(d), DL10; the neutral conclusion header; credits `headerText` on every entry);
- states its lesson in **one line** the debrief or handler can say (§3.12 pattern style).

### 0.1 Standing rules from the signoff

- **S12 truth only.** Every granted clue is true. A suspect's own word never clears them; alibis and
  denials come from a record or another person. An NPC who might lie grants nothing on that line.
- **S3 behind the lock.** The clue comes from what the lock hides (a pickup, a read), never the unlock
  event. The one showcase that listens to an unlock event (SC5, E5's `method`) uses it for a *consequence*
  (a forced-entry note), never a clue.
- **S4 favours reward.** Every favour names its reward in the ask and pays it whatever the guilt.
- **S5 stakes feed the end game.** SC2 makes the outcome globals drive a real end game.
- **S16 shared handles.** SC3 gives the drop handle to an innocent too, so one match is never proof.
- **S20 the main loop.** Every suspect has clues to uncover, from their phone or PC, their social media,
  other NPCs, themselves (never clearing), and things in the game space.

### 0.2 Parity is mechanics, not just tone (the K-review lessons)

The fixture reviews found that tone parity was not enough: the *mechanics* told. Every showcase case sheet
carries this checklist, and its review re-checks it with a blind read (truth withheld, numbers recorded):

| # | Rule | Lesson from |
|---|---|---|
| P-a | Every suspect has the **same NPC mechanics**: all carry the witness influence block or none do; the same charged / free topic counts; the same wary refusal words; the same kind-word value. | KC N1 (the one contact with no influence was the guilty one) |
| P-b | **Own topics grant evenly**: either every suspect's own topic adds a clue (a true `Narrator:` line) or none does. "Asked and nothing was noted" must not mean guilty. | KD-R2-2 |
| P-c | **Witnesses cover every suspect equally**: each witness topic list mentions each suspect the same number of times (± a neutral non-granting mention). | KD-R2-2, KD-R3-1 |
| P-d | **Locks are not tells**: if a guilty suspect has a locked container, a clear suspect has one too, opened by the same means. | KD-R2-3 |
| P-e | **Help and favours do not track guilt**: favour askers and volunteers are split guilty / clear, and every extra choice opens on **one neutral event** shared by both (a room entered, one batch grant), never on per-suspect cells found at different times. | KA-R2-3, KA-R3-1, KA-R4-2 |
| P-f | **Records verify both ways**: an object that confirms a clear suspect's story has a twin that confirms (or plainly says something of) a guilty one's. | KD-R3-2 |
| P-g | **Voice**: each suspect has one guarded line and one warm line; the guarded lines have different shapes, and at least one clear suspect shares a construction with a guilty one. No shared script among the guilty. Post-verdict and accusation lines keep one shape but each in its own voice. | KD-R2-1, KA-R2-6 |
| P-h | **Tamper lists mix**: every pre-disclosure tamper list holds an innocent's cell (DL32(e)). | §3.6, KD |
| P-i | **Hidden foes by role**, never by suspect; cell ids by suspect and slot, never the clue word; no shipped one-suspect outcome condition (DL32). | KA, DL32 |
| P-j | **After the close**: favour asks and verdict choices read `deduction_closed`. | KA-R2-5 |
| P-k | **Faded objects look faded**: every tampered object has `observationVariants` / `textVariants`. | KD-R1-5, KD-R2-5 |
| P-l | **Warn every call**, including a knockout, in the brief and once in play before it can happen. | KD-R1-1, KD-R2-4 |

The bridge for each showcase includes one step that checks P-a to P-d mechanically where it can (the
same topic count per suspect story, the same `social.characters` shape), and the review adds the blind
read for P-g.

## 1. The five showcases at a glance

| Id | Directory | Framing | Group of features | Title (player-facing) |
|---|---|---|---|---|
| SC1 | `showcase_deduction_board` | Murder mystery | The board, counts and the nudge | "The Last Course" |
| SC2 | `showcase_deduction_verdicts` | Eldritch Hacker | Verdict routes and stakes, end-game gate on the outcome counts | "Lamplight" |
| SC3 | `showcase_deduction_favours` | SAFETYNET (ENTROPY) | Favours with a reward | "Hot Desk" |
| SC4 | `showcase_deduction_tamper` | Eldritch Hacker | Tampering and recovery | "The Vigil" |
| SC5 | `showcase_deduction_kit` | SAFETYNET (ENTROPY), next-step nouns | The physical kit and minigames as clue sources and verdict channels; every 10b hook | "Access Review" |

Play time target: SC1 6 min, SC2 10 min, SC3 7 min, SC4 9 min, SC5 10 min.

