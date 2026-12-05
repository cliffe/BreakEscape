# L9 (TTS) plan for the lodge, `eh_lodge`

Status: AUDIT AND PLAN ONLY. No audio generated, no scenario or ink edited. Written 2026-12-03 from the tree at
`build/deduction` (6fed71f4). Method: the `tts-audio` skill (standing rules 1 to 11). Dialogue is not frozen
(rule 1: audio last), so every number below is a snapshot; re-run section 6 after the freeze.

How the numbers were made: a scratch script (`bin/rails runner`, read-only) rendered the scenario, put a
placeholder voice on every person and phone NPC in memory only, and ran `TtsLineExtractor` (the same walker the
batch uses). That is "the lines that would need audio". Nothing was written to the scenario or to `tts_cache/`.

## 1. Current state: nothing is voiced

- `scenario.json.erb` has **no `voice` block on any NPC and no top-level `narrator`** (grep: no `"voice"` and no
  `"narrator"` key). `tts_cache/` has **no `eh_lodge` folder** (0 tracked clips). So every line below is
  unvoiced, and the extractor's real batch today would list 0 lines.
- **No lodge character has a voice defined.** The only voice direction anywhere is the owner's d12 for the
  handler: "deep, deadpan, Patrick Warburton-like" (EH_LODGE_OWNER_ANSWERS_2026-12-02.md:18; plan row d12,
  EH_LODGE_PLAN.md:43). The style string must describe qualities and name no real actor (plan :163).
- O3 (the TTS run, a new deep deadpan handler voice) was answered **yes** on 2026-12-03
  (OWNER_ANSWERS_2026-12-03.md:22). The cost confirmation in rule 8 is therefore on record for the handler; ask
  again for the rest of the cast when the dialogue freezes (section 7, decision 3).

## 2. Voiced speakers and the lines that would need audio

Counts are distinct lines (one clip each) with every branch expanded, `#delivery:` lines counted once.
"Barks" are event barks (always voiced for a `person` NPC with a voice, rule "Barks"). Characters = text length.

| NPC id | Speaker | Type | Clips | of which barks | of which tagged | Characters |
|---|---|---|---|---|---|---|
| `ded_l_steward` | Gwen Pryce | person | 22 | 0 | 2 | 1,780 |
| `ded_l_barman` | Kwame Mensah | person | 32 | 0 | 5 | 2,363 |
| `ded_l_secretary` | Siobhan Doyle | person | 12 | 2 | 1 | 866 |
| `ded_l_quayle` | Prof. Harriet Quayle | person | 41 | 3 | 13 | 2,856 |
| `ded_l_menon` | Ravi Menon | person | 40 | 3 | 10 | 2,656 |
| `ded_l_oduya` | Delphine Oduya | person | 42 | 4 | 12 | 2,832 |
| `ded_l_wrona` | Tomasz Wrona | person | 40 | 3 | 11 | 2,476 |
| `ded_l_hargreaves` | Mei Lin Hargreaves | person | 41 | 4 | 11 | 2,552 |
| `ded_l_handler` | Handler | phone (text thread) | 51 | 0 | 1 | 3,483 |
| `ded_l_secretary_line` | Siobhan's desk line | phone (pretext call) | 12 | 0 | 1 | 718 |
| **Core cast total** | | | **333** | **19** | **67** | **22,582** |
| `ded_l_robed_doorman_1/_2`, `_figure_1/_2`, `_backfire_a/_b`, `ded_l_manifest_*` (ink `ded_l_foes`) | hostiles | person | 7 distinct texts (20 records, same text per role) | 0 | 0 | about 260 |

Notes on the table:

- Two phone contacts are **not voiced by the engine as configured.** `ded_l_handler` and `ded_l_secretary_line`
  are `npcType: "phone"` with no `voiced`, `ring`, `call` or `timedConversation` (scenario.json.erb:217-222,
  297-303), so `TtsLineExtractor.voiced_call?` is false and they list 0 lines today. The 51 + 12 above assume a
  `voiced: true` was added (that is how I forced them in the dry run). See decisions 1 and 2 in section 7.
- The handler's 51 include the whole thread (start, hub, tips, the five `tool_*_text` knots, name menus, the
  five `report_*` knots, sigil, close). With `voiced: true` the extractor also reached the hub, but the skill says
  a voiced call stops at the contact's home knot and never its hub, so re-check the count after the chosen
  config is in (section 6, step 3).
- Handler `eventMappings[].sendTimedMessage.message` texts (7 of them, scenario.json.erb about 226-290) are
  phone-thread texts, not barks, and are not voiced unless the thread is. They duplicate the first line of the
  target knot only in intent, not in text, so they would be 7 further clips if the handler is voiced as a thread.
  The extractor did not list them separately, so they are **not in the 51**: add up to 7 clips, about 560 chars.
- Barks with the same text but a different speaker are different clips (key holds the voice). "Scanned. Fingers
  crossed for that first edition." is on five NPCs, so it is five clips; "That's my phone. Please leave it be."
  is two (Menon, Hargreaves). The 19 bark clips already include those repeats.
- Several 2.5 lodge clips cannot exist: it is a new mission, so there is no 2.5 fallback tier. Every line is a
  paid 3.8 clip.

### Lines that will NOT be voiced (by design, no action unless the owner wants them)

- **Narrator lines.** There is no top-level `narrator`, so `Narrator:` lines have no voice and the extractor
  reports them as "no voice config for narrator". The extractor lists 10 (Menon 6, Oduya 4, at
  `ded_l_menon.ink:83,110,126,131,147,156` and `ded_l_oduya.ink:88,115,131,136,152,161`); a grep finds six
  `Narrator` lines in each of the quayle, hargreaves, menon, wrona and oduya inks (30), so recheck which others
  are reachable. They are action text and confirm prompts ("You hand him the cable.", "Vouch for Ravi? If
  you're wrong, he walks into the circle."). Recommendation: leave unvoiced (rule 7 puts actions on a Narrator
  line precisely so they are not spoken by the character). Voicing them needs a narrator voice and about 30
  more clips.
- **The Dreamer** (`ded_l_manifest_*`): "...too few...", "...who is awake...", "...here...", "...I am here." Four
  one-to-four-word lines with leading ellipses. Not worth a clip unless the owner wants a whisper; see section 4.
- **Player lines, choice labels, `You:` lines**: never voiced.

## 3. Proposed voices and styles

Standing rules applied: the style goes in the `voice.style` field of the NPC, never in the text (rule: 3.8 speaks
its input); every character states one accent as "consistent ... accent throughout — do not shift to any other
accent" (the house pattern used for m01 to m10); `language` is `en-GB` for all (the house setting, including
Irish and Australian voices); no Agent HaX wording applies (rule 3 is HaX only, and the Handler is a new
character); one distinct Gemini voice per speaker so the cast cannot be confused by ear. Siobhan and her desk
line use the identical block so their identical sentences share clips.

Voice names are **proposals to be chosen by ear** (skill, "Change a voice or style": 2 or 3 variants of one
line, the user picks). The alternates are the second candidate to sample. Voice names already used in other
missions are fine (the key includes the style), but I avoided reusing a voice already on a lodge speaker.

| Character | Voice (alternate) | Style string (proposed) |
|---|---|---|
| Handler (d12) | Alnilam (Rasalgethi) | A SAFETYNET handler in his fifties, heard over a phone line. Consistent standard American accent throughout — do not shift to any other accent. Deep, low pitch; slow, dry, deadpan. Completely unimpressed by cults, tides and the uncanny; he has seen worse and says so flatly. Never excited, never hurried. |
| Gwen Pryce | Sulafat (Achird) | A warm Welsh woman of sixty-three on the foyer desk. Consistent Welsh accent throughout — do not shift to any other accent. Mid-range, motherly pitch; chatty and kind, easily flustered by the night's oddness. |
| Kwame Mensah | Iapetus (Orus) | A Ghanaian British barman of forty-one, unhurried and dry. Consistent London Ghanaian British accent throughout — do not shift to any other accent. Low-to-mid pitch; relaxed, wry, good at listening. |
| Siobhan Doyle (and her desk line) | Callirrhoe (Achernar) | An Irish secretary of thirty-six in a headset, brisk and watchful. Consistent Irish (Dublin) accent throughout — do not shift to any other accent. Mid-range pitch; efficient and guarded, polite until pushed. |
| Prof. Harriet Quayle | Gacrux (Schedar) | A formidable English professor of sixty-eight, chair of the Society. Consistent British Received Pronunciation accent throughout — do not shift to any other accent. Measured, slightly low pitch; precise, dry, never rushed. |
| Ravi Menon | Puck (Zubenelgenubi) | A British Indian volunteer webmaster of thirty-four. Consistent British (Midlands) accent throughout — do not shift to any other accent. Mid-range, upbeat pitch; friendly, quick, a little geeky and over-helpful. |
| Delphine Oduya | Despina (Autonoe) | A British Nigerian antiquarian book dealer of forty-seven. Consistent London British Nigerian accent throughout — do not shift to any other accent. Smooth, mid-low pitch; unhurried, amused, a shrewd saleswoman. |
| Tomasz Wrona | Orus (Rasalgethi) | A Polish harbour pilot of fifty-six, bearded and weathered. Consistent Polish-accented English throughout — do not shift to any other accent. Low, gravelly pitch; slow, plain-spoken, used to shouting over wind. |
| Mei Lin Hargreaves | Leda (Erinome) | A British Chinese folklore PhD student of twenty-four, new to the Society. Consistent British (Home Counties) accent throughout — do not shift to any other accent. Bright, higher pitch; eager and chatty, a little nervous. |
| Hostiles (optional) | Handler's voice family, or none | If voiced: the robed doorman and figures in one flat, hushed male voice (Umbriel), "Soft, level, chanting, unhurried"; the Dreamer unvoiced or whispered. Decide in section 7. |

**Decided (owner, 3 Dec, `lodge_handler_accent` a): the handler is standard American, as in the table row above.** (The text below is the earlier open question, kept for the record.) Handler accent was the one open question in this table: "Warburton-like" suggests a deep American baritone, but
the game and the other handler (HaX) are British. Sample both ("consistent standard American" and "consistent
British Received Pronunciation") before choosing. The style string describes qualities only and names no real
person.

Existing per-line `#delivery:` notes (67) stay as they are; each note is part of its line's key, so adding or
editing any means a new clip. The longest note is 35 characters (limit 200).

## 4. Lines that break the voicing rules

Checked by `dialoguelint.mjs scenarios/eh_lodge/` (run with Node 22): **no rule fires** (`Totals by rule: none`:
no `inline-direction`, no `delivery-unread`, no `delivery-note`). Longest voiced line is 130 characters (Menon),
so nothing is long. Findings the lint does not make:

1. **Printed variable (rule 2), Handler hub.** `ded_l_handler.ink:87-93`: "One member is still unnamed." /
   `{last_unnamed} members are still unnamed.` prints a count (and `unnamed_count()` is a function call). The
   extractor refuses to voice it (it reports "variable last_unnamed is game state" and "expression
   {f():unnamed_count}"), so those lines would play **silent** under a voiced handler, the one place a voiced
   thread goes quiet. Fix, if the thread is voiced: fixed words per case (a 4-way `{last_unnamed: - 1: ... - 2:
   ...}` with the number spelled out in each branch is still a variable print; use "Some members are still
   unnamed." and "Every member is named."). Show the owner the before/after before changing it.
2. **Narrator lines are not stage directions** but they are text that never plays (section 2). Nothing to fix.
3. **Odd punctuation, harmless:** leading and trailing ellipses in the four Dreamer lines
   (`ded_l_foes.ink`, knots `dim`, `waking`, `risen`, `stands`); digits in "The key-safe code is 3917"
   (`ded_l_secretary_line.ink`, `give_code`) and "in 2009" (`ded_l_menon.ink`, `menon_show`). Gemini reads
   digits fine; spell "3917" as "three nine one seven" only if the first take mispronounces it (that would
   re-key the clip, so listen first). Normalising strips punctuation, so the ellipses are free, but the voice
   may read "...too few..." as a long pause.
4. **A secret in audio.** The desk line speaks the key-safe PIN. It is gated on the pretext passing, so this is
   by design; just note the clip is a committed MP3 containing the code.
5. **Stale artefacts, not part of this plan:** eight untracked `ded_l_*.ink.json` files (02:25) sit beside the
   current `ded_l_*.json` (10:27). `storyPath` uses the `.json` ones, so the stale ones are inert, but a batch
   or lint that globbed `*.json` might read both. Do not `rm` them (brief); mention to the ink owner.
6. **Dialogue is not frozen:** `ded_l_handler.ink` (04:58) and `ded_l_foes.ink` (04:55) were edited after the
   rest (02:37 to 02:44), the scenario file has other agents' work, and no `npc-dialog-review` concision
   sign-off (rule 1, 2l) is recorded for the lodge. Each rewrite orphans its clip.

## 5. Estimate

Measured on 3,427 committed 3.8 clips (m01 to m03, sis01 to sis03): average **45 KB per clip**, 77 characters per
clip, about 586 bytes per character.

| Scope | Clips | Characters | Size (MP3) | Generation time (about 10 s per line) | Cost (about $0.80 per audio hour until 31 Dec 2026) |
|---|---|---|---|---|---|
| Core cast, handler and desk line voiced | 333 | 22,582 | 13 to 15 MB | about 55 min | about $0.30 to $0.40 (roughly 25 min of audio) |
| Plus handler's 7 timed-message texts | about 340 | about 23,100 | about 15 MB | about 57 min | about $0.40 |
| Plus hostiles (7) | about 347 | about 23,400 | about 16 MB | about 58 min | about $0.40 |
| Plus narrator lines if voiced (not recommended) | about 377 | about 24,300 | about 17 MB | about 63 min | about $0.45 |
| Persons only (handler and desk line left as text) | 270 | 18,381 | 12 MB | 45 min | about $0.30 |

Sidecars add about 0.5 KB per clip (under 0.2 MB). From 1 Jan 2027 the cost doubles, so run before then.

**Disk warning:** `/data` is at 94% with **1.8 GB free**, under the brief's 2 GB "stop and report" line. The
audio itself is small (about 16 MB) but a commit adds the same again to `.git`, and `/` is nearly full. Check
`df -h / /data` and get the owner's go before the run.

## 6. Exact commands, to run once the dialogue is frozen

All from `/data/be-deduction` (branch `build/deduction`), with `TMPDIR=/data/tmp`, Node 22 on PATH, never `rm`,
never `git add .`, no stash, no checkout. Do not run any of this before the freeze.

```bash
cd /data/be-deduction
export TMPDIR=/data/tmp
export PATH=/home/deploy/.local/node-v22.11.0-linux-x64/bin:$PATH
df -h / /data                                   # stop and report below 2 GB free on /data
```

**Step 0, preconditions** (all must be true): the owner has signed off the lodge dialogue and the
`npc-dialog-review` concision check; nobody else is editing `scenarios/eh_lodge/ink/`; decisions 1 to 5 in
section 7 are answered; `GEMINI_API_KEY` is set (it is, in this shell).

**Step 1, prep text** (rule 2, 7). Fix the two handler "unnamed" lines if the handler is voiced; show before and
after to the user. Then:

```bash
node scripts/ink_runtime_check/dialoguelint.mjs scenarios/eh_lodge/        # expect: Totals by rule: none
scripts/compile-ink.sh eh_lodge                                            # recompile; ink must be newer than .json
grep -nE '\{player_name|player_name\(\)' scenarios/eh_lodge/ink/*.ink      # expect: no hits
```

**Step 2, voice samples, then the voices** (a "voice changes and its clips in one commit" rule, rule 5). Sample
two or three variants of one representative line per character into `tmp/tts_comparison/eh_lodge_samples/`
with a scratch script that builds the Interactions API call as `TtsService#call_gemini_tts` does (about a dozen
short clips, about $0.01), let the user pick by ear, then add to `scenario.json.erb` a block on each NPC record
and the handler/desk-line voiced flag:

```json
"voice": { "name": "<chosen>", "style": "<chosen style from section 3>", "language": "en-GB" }
```

plus `"voiced": true` on `ded_l_secretary_line` (the desk call) and, for the handler, whatever decision 1 picks
(`voiced: true` on the record, or a `call` entry). Commit this edit **together with the clips**, never before
(rule 5), but get the scenario edit in the tree first so the batch reads it. Then confirm the extractor sees the
expected list without spending anything:

```bash
bin/rails "app:break_escape:tts:office_lines[eh_lodge]" 2>&1 | grep -v warning: | tail -5   # lists all lines UNCACHED; counts only
bin/rails "app:break_escape:tts:wasted[eh_lodge]" 2>&1 | grep -v warning: | head -3         # header: N of M, E lines expected
```

Check E is about 333 (plus whatever decisions add). If E is far from the section 2 numbers, stop and
investigate extraction before paying.

**Step 3, generate** (background, about an hour; a daily-limit 429 stops the run, report it):

```bash
bin/rails "app:break_escape:tts:batch_generate[eh_lodge]" > /data/tmp/scratch/ded-l9/tts-eh_lodge.log 2>&1 &
```

(Make `/data/tmp/scratch/ded-l9/` first; keep the log out of the worktree.) A rerun only fills gaps. Because the
lodge has 67 `#delivery:` lines, this batch must finish **before any keyed server runs the mission** (rule 7),
or the first player to reach each tagged line pays a live call.

**Step 4, coverage and waste:**

```bash
bin/rails "app:break_escape:tts:wasted[eh_lodge]" 2>&1 | grep -v warning:   # done when N is 0 and clips = E
bin/rails "app:break_escape:tts:office_lines[eh_lodge]" 2>&1 | grep -v warning: | tail -2   # "0 uncached"
```

An orphan listed by `wasted` is removed with `tools/safe-rm.sh` (never `rm`), together with its sidecar.

**Step 5, verify the audio:**

```bash
for f in tts_cache/eh_lodge/*.mp3; do ffprobe -v error -show_entries format=duration -of csv=p=0 "$f" | awk -v f="$f" '$1<0.8||$1>60{print f, $1}'; done
ls -a tts_cache/eh_lodge | grep -E '^\.|\.pcm$|\.tmp$'                    # expect nothing
```

Then transcribe the five most style-heavy clips (the handler's, Wrona's and one `#delivery:` line each) with
`gemini-3.8-flash` `generateContent` and inline audio, and confirm the text matches and the style was not
spoken. Make `tmp/tts_comparison/eh_lodge_new/` with readable symlinks (`NNN_<npc>_<first-words>.mp3`, ordered
by mtime) and point the owner at it; list any clip where the transcript differed. **A listening check of the
handler is the plan's L9 proof** (EH_LODGE_PLAN.md:1869).

**Step 6, commit** (own paths only; the brief's rule). Other agents have staged and untracked work in this tree
(`git status` showed deleted `tmp/delete/...` files and untracked ink json), so:

```bash
git reset -q                                     # index only; working tree untouched
git add -A tts_cache/eh_lodge scenarios/eh_lodge/scenario.json.erb   # plus any ink file *you* changed, by name
git diff --cached --name-only                    # must list ONLY tts_cache/eh_lodge/... and your scenario/ink paths
git diff --cached --stat | tail -3
git commit -m "L9: eh_lodge voices and TTS clips" -- tts_cache/eh_lodge scenarios/eh_lodge/scenario.json.erb
```

If `scenario.json.erb` has other agents' unstaged hunks, build your hunk with the brief's index-only patch
(`git hash-object -w`, `git update-index --cacheinfo`, plain `git commit` with no pathspec) instead of the
pathspec form. No attribution lines; do not push (the orchestrator does). After any temporary-index commit run
`git reset -q HEAD -- <paths>`.

**Baked FX (rule 11):** none of the lodge speakers is in `tools/voice_fx/targets.json`, so no bake. (If the owner
wants the Dreamer or a robed voice masked, that is one line in `targets.json` plus a bake and a `clean/` commit.)

**After any later dialogue edit:** `wasted[eh_lodge]` to see the orphans, then `batch_generate[eh_lodge]` to fill
gaps, then steps 4 to 6; list every touched spoken line first (each costs a clip).

## 7. Decisions needed before the run

1. **Voice the handler's text thread?** It is a phone text thread (no ring, no call), and the engine voices a
   phone contact only as a call. Options: (a) `voiced: true` on the record, so each thread line is spoken as it
   appears (verify in a playtest that the hub lines play; the dry run listed hub knots, the skill says a call
   stops at the hub); (b) turn the handler into a ringing `call` contact for the brief and the close, leaving
   the hub as text; (c) leave the handler unvoiced, which makes d12 (and the O3 yes for his voice) moot. I
   recommend (a) after a one-knot playtest on :3001. This is an engine/scenario decision for the owner, not for
   L9 to make.
2. **Voice the desk-line pretext call?** 12 clips in Siobhan's voice, same block as her person record. Recommended
   yes (it is a call the player makes).
3. **Cost and scope:** about 340 clips, about 16 MB, about $0.40 (about $0.80 after 1 Jan). The handler is
   approved (O3); confirm the other nine voices.
4. **Handler accent: DECIDED a, standard American** (owner, 3 Dec, `lodge_handler_accent`). The Alnilam style string in section 3 already says it; no `voice` block was written yet, so no config change and no audio to redo. The sampling of both accents is no longer needed.
5. **Hostiles, Dreamer and narrator:** leave unvoiced (recommended; 7 plus about 30 clips saved), or voice the
   hostiles and the Dreamer.
6. **The handler's variable lines** (section 4, item 1): approve fixed wording.
7. **Disk:** `/data` has 1.8 GB free; get a go or free space first.

## 8. Not done, on purpose

No `voice` blocks added, no ink changed, no clips, no samples, no cache folder created, no live TTS call. The
only file written is this plan.
