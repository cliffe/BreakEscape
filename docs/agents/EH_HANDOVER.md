# Eldritch Hacker (eh_lodge) and deduction: handover

Written 8 Dec 2026 by the VM session (hacktivity-b4, formerly hacktivity-87) for the new session on the owner's workstation. The workstation has agy, PixelLab and TTS. The VM session stops new work when this note lands.

Read this file first, then `docs/agents/eh_handover/` (the folder next to it on this branch). It holds every file that existed only on the VM.

## 1. Goals

- **Deduction** is the social-deduction engine in Break Escape:
  - a server-checked case per scenario: suspects, clues as "tiles", lines of tiles, verdicts and outcomes;
  - an intel board the player marks;
  - the Deduced stamp, which is earned when the count settles a call;
  - warded locks (`pickable:false` key locks refuse a lockpick);
  - gated NPC gives (BE0's S8 `giveRequires`, on main);
  - the opt-in `wrongPinHint` on PIN locks.
- **eh_lodge**, the Eldritch Hacker lodge, is the flagship deduction scenario:
  - Members' Night at a seaside lodge in a British harbour town: flat calm, fog on the water, no rain;
  - five suspects, two of them cultists (Quayle and Oduya; this is a spoiler, so keep it out of player-facing text);
  - a tide that rises with every mistake;
  - a finale in the undercroft with Dagon;
  - the sigil is a star sinking UNDER three wavy lines (waves on top).
- **The aim:** a fun, fair and voiced mission where the player deduces and the game never does it for them.

## 2. Where everything is (all pushed to origin)

| Branch | Hash | State |
|---|---|---|
| vm/deduction-train-lodge-c4 | a448f2abcb | **Sent to BE0 for a train** (the dialogue cycle 4 batch on main T707). See §4. |
| vm/deduction-build | a448f2abcb | The same as above: the VM's integration branch (local name build/deduction). |
| vm/deduction-lodge-voice | 8198ba32ed | Charon voice (02710f6a3a) and the narrator rewrite (8198ba32ed). Not reviewed, not voiced. Based on 86f3afa8ab: merge main before training it. |
| vm/deduction-art-briefs | c777a0b487 | Docs only: art briefs (§7). Not for a train. |
| vm/deduction-icon48 | 3367c30cc9 | 48px icon-board code, reviewed and approved. Lands only together with the 48px art (§7). |
| vm/deduction-form-shots | 67f0844e23 | Screenshots for an old owner form. Reference only. |
| vm/deduction-plan-quests | ce3d66fdb1 | PERSONAL_QUESTS_PLAN.md rev 5.1, reviewed five rounds. Final. |
| vm/deduction-plan-t1 | 830992830a | missions/LODGE_T1_PLAN.md rev 4 (LOG.md records 4.1 minors). Final. |
| vm/deduction-plan-stamp, -plan-combat, -plan-lodge, -plan-iconboard, -plan-cultpenalty, -plan-voicecast, -plan-handoff | various | Earlier plans. All landed or reference. |
| vm/deduction-lodge-dlg2/-dlg4/-dress/-light/-persona, vm/deduction-minors, vm/deduction-t0-minors | various | Already merged into main through trains 583, 586 and (dlg4) c4. History only. |
| vm/deduction-train-tier-git | 32611ceddd | Landed. History. |

**Trains landed this period:**
- 573: E-NP, the stamp, the T0 finish, dialogue cycle 1.
- 583: lodge dressing, dialogue cycles 2–3, blind-playtest fixes, board minors.
- 586: lighting, persona fixes, opt-in wrongPinHint, the Deduced tips made true.

## 3. Stage status (counts from the round reports)

```
Deduction engine
E-OPS / DL33        closed
V-PK (DL46)         closed; m-B (per-row fact cap) is an optional design call
E-NP warded locks   closed (no lodge lock is warded until PQ/T1 need one)
Deduced stamp §11.8 closed; tips are true (T586); r2-m6 (deducedFirst only under reveal:now) is a design call
Board popover       closed
PIN wrongPinHint    closed (opt-in field, landed T586)
Icon board 48px     code approved; waits on the 48px art

eh_lodge
T0 redress build    closed; proofs lodge-t0-proof 27/27, lodge-t0-sea-proof 5/5
Dialogue            cycles 1-4 closed (c4 is in the c4 train); cycle 5 not started
Room dressing       closed; 1 minor: make the sodden robe on the sea steps larger
Lighting            closed (landed T586); 2 minors left by design: near-black water, a faint cyan cast on the fog
Playtests           blind R1 and persona R1 done and fixed; P7 closed (expected view cone). A fresh blind run is due.
POV backgrounds     not started: needs agy + PixelLab (brief ready)
Voicing (TTS)       voice chosen (Charon); narrator rewrite in progress; no audio yet
T1 plan             final; build waits on owner answers
Personal Quests     plan final (1 major M1 for the build: lore texts); build waits on owner answers
Combat              P0 baseline WIP; waits on owner answers
```

## 4. The c4 train (a448f2abcb)

- **Scope:** scenarios/eh_lodge (ink, json, erb) plus test/js/lodge-{blind-r1,cult-penalty,tide-sim}.test.mjs, 24 files against main.
- **Content:**
  - voicing-friendly wording: nine-thirteen, 3-9-1-7, Leaf two-thirteen, Professor;
  - "signs" and "warnings" instead of "marks";
  - trimmed repeats;
  - a gender-neutral desk-phone con;
  - LOST credits retitled;
  - the dead print_row knot removed.
- **Gate:** run on 86f3afa8ab (T705 plus the batch).
  - Green: Rails 8033/0, rubocop clean, ink-routes 763/0, mapdrift 0, dialogue-lint 0.
  - Red on two items outside our diff, both believed to come from the VM environment or main:
    - JS access-relay-desktop.test.mjs, tests 14 and 15.
    - kit test test_office_kit. Cause: the VM's python3 is older than 3.9, and it fails on dict `|`.
- **Not run:** the live lodge proofs on this exact hash. Re-run them: `node tools/playtest/lodge-t0-proof.mjs` and `lodge-t0-sea-proof.mjs`, reading their headers for arguments; expect 27/27 and 5/5.
- **BE0 has the hash.** If it bounces, the fix belongs to the new session.

## 5. Narrator rewrite and voice (vm/deduction-lodge-voice), in progress

**Owner decisions (8 Dec, via BE0):**
- The handler is American.
- The handler AND the narrator are both voiced by Gemini voice **Charon**, sharing it on purpose.
- The narrator IS the handler, telling the story afterwards: past tense, a Lovecraftian horror register.
- The narrator has hindsight, so use it for short, deadpan, comic asides about things the characters don't know yet.
  - Asides must never reveal a puzzle answer, a code, a clue's location, or a suspect's guilt before the player decides.
  - The rule that the player deduces stands.
- Voice style text describes qualities only. Never name or imitate a real actor or author in a TTS prompt.

**State on the branch:**
- An earlier commit Americanised the handler's lines: thermos of coffee, "paying a visit", favor, the lost and found, bartenders, "Took you long enough".
- It also changed "favour" to "favor" in Narrator lines. The British NPCs (Gwen, Siobhan and the others) were left as they are.
- **02710f6a3a:** both voices switched to Charon.
  - The narrator's style prefix is "The handler, recounting it later."
  - The handler keeps "Intelligence handler on a secure line." The live call stays in the present tense.
- **8198ba32ed:** 97 Narrator lines rewritten into the past tense: 19 for each of the five suspects, plus the opening of the fed scene and the desk-line no-answer line.
  - Clue-granting and verdict lines changed tense only, not content.
  - 15 asides were added. These are three shared-template asides, appearing once for each suspect: "The fog, for its part, stayed put.", "...which, to be fair, was mutual.", and "I have lost a perfect night or two myself."
  - Each aside plays only after a result has been shown, and each has a spoiler check.
- **The suspects' shared lines must stay identical apart from name, pronoun and item.** The parity test enforces this: per-suspect wording could hint at guilt.
- **Pins updated:** lodge-delta-r1 and lodge-cult-penalty (the favor warning, the parity phrases, and the fed opening).
- **Left for you:** the fed scene's 17 verbless cause fragments ("X, named for nothing."). They already read as past, and changing them means re-pinning the all-combinations fed test.
- **Checks:** compile 12/0, dialoguelint clean, longest line 29 words, loopcheck clean, mapdrift 0. lodge-tide-sim "X12 by hand" failed only because the sparse checkout lacked room_lodge_quay.json.
- Full detail is in `eh_handover/narrator_rewrite_status.md`.

**Next steps:**
1. Finish the narrator rewrite.
2. Run an Opus R1 review (npc-dialog-review: fairness, aside spoiler check, tense, word caps), then Sonnet deltas.
3. Voice about 110 clips with Charon under the tts-audio rules.
4. Train it.

Audition clips of Algenib, Charon and Orus are in `eh_handover/decision_page/voice/`. They were made with `eh_handover/gen_voice.py`, which uses the same call as TtsService#call_gemini_tts (model gemini-3.8-flash-tts).

## 6. Owner decision page: 23 calls pending

- **Published:** https://claude.ai/artifact/6qw9RcYYm6XJoMzU8SPtPX ("Lodge build decisions", owner-private).
- **Source:** `eh_handover/decision_page/index.html`, with `voice/*.mp3`.
- **Section write-ups:** `eh_handover/decisions/{pq,t1,combat}.md`; page rules are in `eh_handover/decisions/PAGE_RULES.md`.
- **Answered:** voice-lodge → Charon (above).
- **Pending:**
  - PQ: 9 calls (pq-cap … pq-expiry);
  - T1: 9 calls (t1-cast … t1-kitchen);
  - combat: 5 calls (combat-c1 … c5).
- **My recommendations:** (a) on all of them except t1-cast (b), combat-c4 (c) and combat-c5 (c).
- **Owner feedback:** the page lacks pick checkboxes. **Republish it** with a radio per option for each call, persisted in localStorage under stable keys like `pick:pq-cap`, with the answer sheet built live from the picks plus a Copy button. Do this BEFORE the owner answers.
  - The page is owner-private on the owner's account. Republish to the same slug (2f52c330-3542-4c71-98e5-355bfdc3a3e6) if your tools can reach it; otherwise publish a new one and tell BE0.

**Notes inside the write-ups:**
- PQ M1: three lore texts still state clues whose grants were removed: Oduya's insurer note (Leaf 213), the vestry robe "H. QUAYLE", and the notice-board photo of Wrona's wave tattoo. The PQ build must fix them.
- The PQ engine parts (warded locks, giveRequires) are already on main, which makes PQ-E smaller.
- T1 has no screenshots because its rooms aren't built yet.
- Combat: the plan is planning_notes/combat/COMBAT_PLAN.md. The baseline fixture test/fixtures/combat_probe_baseline.json is still `measured: null`, and the probe tool is tools/playtest/combat-baseline.mjs.

## 7. Art briefs (owner deciding who makes the art)

Both briefs are on vm/deduction-art-briefs, `docs/agents/art_briefs/`:
- **EH_LODGE_POV_BACKGROUNDS.md:** 400x400 chat backgrounds for lodge_cloakroom, lodge_vestry and lodge_sea_steps.
  - No lodge room has a background yet. Do the vestry first and get its concept signed off.
  - Output: eh_lodge_<room>{_nonpixelart,,_blended}.png plus chatBackground lines.
- **DEDUCTION_ICON48_ART.md:** 52 placeholder 32px glyphs → 48x48 art, same file names, style-locked on key, book, sigil and wave-tattoo.
  - Also a new Deduced stamp, assets/icons/deduced.png, with the DEDUCED_ART constant repointed.
  - Check sigil.png against the three-waves-on-top spec.
  - Landing check: tools/check-icon-art.mjs and `MERGE_BATCH=1 node test/js/icon-art-landing.test.mjs`.
  - Budget: about 150 generations. Base: vm/deduction-icon48.

## 8. Next work, in order

1. See the c4 train through (§4).
2. Republish the decision page with persistent picks (§6), then act on the owner's answers.
3. Finish, review and voice the narrator rewrite (§5).
4. Run a fresh **blind playtest** of eh_lodge with all fixes in.
   - Use the playtest-scenario skill's blind mode, with student materials only and no answers in the script.
   - Use a curious first-timer persona, then a struggling persona.
   - Do NOT use `converse explore:true` on suspect hubs: it walks the accusation choices.
   - Check the Deduced stamp gets earned and understood, the signposts (desk line "Front desk. Call any time.", the Tidings date notes, the key-safe wrongPinHint) and the time to the first correct call (about 28 minutes last time).
5. **Dialogue cycle 5**, the last planned cycle. Suggested lens: the narrator's new voice end to end, plus the endings after voicing.
6. Art, once the owner decides (§7).
7. After the owner's answers: the PQ build (including M1), the T1 build in the same train as PQ-D0/D2/D3, and combat P0.5 → P1/P2.

**Open owner design calls** (not on the page yet; add them):
- Should examined errand items be picked up automatically? (37 items in one blind run.)
- Should the ~10 flavour-only props carry clues?
- V-PK m-B (a per-row fact cap) and stamp r2-m6 (deducedFirst) are optional engine calls.

## 9. Lost data

On about 7 Dec the VM's auto-cleaner (disk-clean.sh, scratch category) deleted /data/tmp/scratch. Gone:
- every review findings file (lodge_dialog_*, lodge_dress_*, lodge_light_*, lodge_blind_*, lodge_persona_*, pq_r*, t1_r*, combat_r*, vpk_*, stamp_*, enp_*);
- the handover/ folder (restart notes, combat-p0-baseline.md);
- the live-run wrapper scripts;
- **the combat probe-run 1 and 2 numbers**, which aren't recorded anywhere else.

The round counts in §3 come from round reports the session kept, not from the files. Code and plans are safe on the branches.

## 10. Gotchas

- **eventMappings:** only APPEND to an NPC's list, never insert. The server keys mappings by index, and Train 583 bounced on this. Check with `ruby tools/check_mapping_index_drift.rb origin/main`.
- **Gate:** `MAPDRIFT_BASE=origin/main tools/playtest/train-check.sh <tree> <outdir> <port>`, after `git fetch`. A stale local `main` hid drift once.
- **Live runs from a sparse worktree** can quietly serve another checkout's code. Grep the server log's "Sent file" paths.
- **eh_lodge has no Mission row.** Make games with `bin/rails runner tools/playtest/swap-scenario-game.rb test_seating eh_lodge [--start-room <room>] [--unlock-all]`. `window.__test.enterRoom` needs a doorway from the current room, so to show a room, start the game in it.
- **The test bridge's pickLock** now reports `caught-in-view` when an NPC's person-chat opens instead of the lockpick.
- **Word caps:** 30 words face to face, 25 on the phone and in timed texts; dialoguelint enforces them. Any edit to a voiced line re-keys its TTS clip.
- **Voiced numbers:** spell them for speech (nine-thirteen, 3-9-1-7). Written board text keeps 21:13.
- **Truth rule:** hints and tips must be literally true against the engine. The Deduced tips went through three fixes: board marks don't count, only held tiles do, and you name the one row that can still hold the missing sign.

## 11. VM-only things now copied here

`eh_handover/` holds:
- `VM_AGENT_RULES.md`: the agent rules used on the VM, with paths that are VM-specific;
- `decisions/`;
- `decision_page/` (HTML and MP3s);
- `gen_voice.py`;
- `narrator_rewrite_status.md`.

Nothing else of value exists only on the VM. /data/be-deduction holds only pushed branches. The proof scripts (tools/playtest/lodge-t0-proof.mjs, lodge-t0-sea-proof.mjs) are in the repo.
