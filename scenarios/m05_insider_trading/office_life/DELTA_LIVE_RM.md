# DELTA LIVE RM: Owen's at-post mug (run record)

Status: partial. Measurements and shots are recorded. The judging step (Sonnet reads the pictures) has not run, and this record gives no visual verdict. One crop was not made (see Problems).

## Setup

- Worktree `.claude/worktrees/m05-office`, branch `feat/m05-office-delta`, head `c979bacb5c`.
- Static check: `scripts/validate_scenario.rb scenarios/m05_insider_trading/scenario.json.erb --office-summary` gave 0 errors, 59 warnings.
- Keyless server on port 3886 (the recipe's 3872 was not used, per the brief). Boot log showed the GEMINI_API_KEY warning. Puma PID 1211725, stopped at the end.
- One game: `24545`, created with `--unlock open_office_area`. Recorded in `games.txt` at once.
- Scenario check: `document.title` only reads "Break escape", so it does not name m05. The check used instead: room `open_office_area` is loaded, `owen_mug` is in `roomContents`, and Owen has a thirst need (the delta's needs block).
- Route: reception, main corridor, open office. The briefing and the tutorial prompt were cleared before driving.
- `window.__test.throttleFps(20)` set (fixed steps on).

## Numbers

| Item | Value |
|---|---|
| Owen spawn, world px | (191.996, -256.004) |
| Owen spawn, room px | (192, 128) (world y plus 384) |
| Approach cell (home), world px | (196, -252), `provisional: false` |
| Approach cell, room px | (196, 132) |
| Home to body-centre distance | 5.66 px (HOME_EPS 12) |
| `owen_mug` object position, room px | top-left (184, 141), sprite 15x14 |
| Mug sprite centre, room px | (191.5, 148) |
| Mug centre minus Owen body centre | dx -0.5, dy +20.0, distance 20.0 px |
| Max drift from spawn over 10 position reads | 0.079 px (reads at 0.023 to 0.079 px) |
| Pose key during sip | `npc-owen_gallagher-pose_drink-down` (read at 908.8 s and 909.2 s) |
| Mode and phase during sips | `mode: job`, `phase: using`; `atPost: true` throughout |
| Owen's sprite at rest | `npc-owen_gallagher-idle-down` |

Notes on the numbers:
- The mug's sprite centre is taken from the room-object record (top-left plus half the sprite size). It was not read from the rendered sprite.
- Desk extent (room 120 to 198, 139 to 178) is from DELTA_MEASURE_R1 and was not re-measured here.

## Sips

| Sip | Forced (thirst 5) | First read `using` | Later reads | Shots |
|---|---|---|---|---|
| A | 799.506 s | 800.477 s | 803.561 s `using`; 803.976 s `returning`, thirst 34.97, job cleared | `rm_sip_1` between 803.561 and 803.976 |
| B | 861.239 s | 861.865 s | 862.082 s and 862.299 s `using` | `rm_sip_2` between 861.865 and 862.082; `rm_sip_3` between 862.082 and 862.299 |
| C | 908.174 s | 908.799 s, pose `drink` | 909.221 s `using`, pose `drink` | `rm_sip_4` between 908.799 and 909.221 |

- Sip A's shot falls in the last part of the sip. The sip ended by 803.976 s.
- Sip B's first read sits 0.6 s after the force. The sip did not end before 862.3 s.
- A natural sip ran between 804 s and 849 s. My poll missed it. Thirst at 849.5 s was 62.2, so the sip is recorded as a miss, not a sample.

## Shots

All in `tmp/handover/missions/m05_office_delta/runRM/` (main checkout). Full frames are 1400x1000. Zooms are the full frame cropped to 240x260 at offset +360+200, then upscaled 300% with a point filter (no smoothing).

| File | Taken | What it was meant to show |
|---|---|---|
| `rm_idle_full.png` | between 793.6 s and 799.5 s (idle, `job` null, read at 793.6 s) | Owen at his post, idle, the mug on the desk beside him. Full frame. |
| `rm_idle_zoom.png` | same as above | Same, zoomed on the desk. |
| `rm_wide.png` | same instant as `rm_idle_full.png` | Uncropped room shot: whole open office, desk and empty floor visible. |
| `rm_sip_1_full.png` | between 803.561 s and 803.976 s (sip A, `using`) | Mid-sip shot, the first sip. Full frame. |
| `rm_sip_1_zoom.png` | same | Zoom on the desk for the same frame. |
| `rm_sip_2_full.png` | between 861.865 s and 862.082 s (sip B, `using`) | Mid-sip shot, second sip. Full frame. |
| `rm_sip_2_zoom.png` | same | Zoom for the same frame. |
| `rm_sip_3_full.png` | between 862.082 s and 862.299 s (sip B, `using`) | Second frame in the same sip, about 0.2 s after `rm_sip_2`. Full frame. |
| `rm_sip_3_zoom.png` | same | Zoom for the same frame. |
| `rm_sip_4_full.png` | between 908.799 s and 909.221 s (sip C, pose `drink`) | Mid-sip shot with the pose key confirmed by read on both sides. Full frame. |

Shot `rm_sip_4_zoom.png` was not made (see Problems).

Other files in the folder:
- `rm_log.txt`: every state read (JSON, with `t` in ms), with the forces and the screenshot calls.
- `session_24545.jsonl`: the driver's own log.
- `games.txt`: game ids (only `24545`).
- `state.json`, `force.json`, `anim.json`, `poskey.json`: the eval payloads used.
- `server-3886.log`: server boot log (not read for content).

Moved, not deleted: an earlier `rm_sip_2_full.png` was a mislabelled idle frame (the sip was missed). It went to `tmp/delete/m05_office_delta_runRM/`. The current `rm_sip_2_full.png` is the real sip B frame.

## Problems and deviations

1. **Crop denied.** The shell command that would have made `rm_sip_4_zoom.png` was stopped by the auto-mode classifier. The same command also ran `cat` on `games.txt`, which the rules forbid. That was my mistake. I stopped the line of work and did not retry it. The full frame `rm_sip_4_full.png` exists.
2. **Sip A shot late in the sip.** `rm_sip_1` falls near the end of sip A, not the middle. Sip B has two frames inside one sip, and sip C has one.
3. **Pose check uses a private field.** The pose key was read from `window.npcNeedsSystem.world.getNpc('owen_gallagher')._sprite.anims.currentAnim.key`. The state reads (`job.pose`) were null.
4. **Idle shot bracket.** No state read came straight after `rm_idle_full.png`. It is bracketed by an idle read at 793.6 s and a forced-sip read at 800.5 s. No sip could have started between those.
5. **Validator side effect.** The validator rewrote `scenarios/m05_insider_trading/dungeon_graph.{html,json,md}` in the worktree. Check `git status` before committing.
6. **Recipe deviations, per the brief.** Port 3886 (recipe says 3872). Output in `tmp/handover/missions/m05_office_delta/runRM/` (recipe says `m05_office`).
7. **Not done.** No drift run beyond the sip windows, no RFID or talk steps, and no Sonnet judging pass.

## Cleanup

- Session 24545 closed (`session-closed`, 527 commands). Driver PID 1215584. Its pid file `tools/playtest/24545.pid` is gone (checked).
- Server launcher shell PID 1211723 (exited). Puma PID 1211725 killed by PID. Port 3886 shows no listener.
- `ps` still lists two `playtest-session.js` drivers on port 3870 (PIDs 1347039 and 1347048). They belong to another run and were not touched.

Assumption: the recipe's `m05_office` output folder and port 3872 are stale, so I followed the brief.
Assumption: the document title and the loaded room list are enough to show the game is m05, since `open_office_area` and `owen_mug` exist only in this mission.

## Sonnet judging

Judged by reading the images (no browser). For the mug I also made a 800% nearest-neighbour crop of the desk end from `rm_idle_full` and `rm_sip_1_full` (scratch only, not in the shot folder). Recipe letters: (a) idle, mug on the desk beside Owen; (b) mid-sip, pose drink, mug on the desk within a body width, plainly at his desk; (c) the mug reads as Owen's, standing on his desk.

| Shot | Verdict | Reason |
|---|---|---|
| `rm_idle_full` / `rm_idle_zoom` | FAIL on (a)/(c) | Owen stands facing down on open floor just north (behind) the desk, about one body width right of the monitor. The only thing at the desk's right end is a tangled grey-white pile (cups with brown stains, overlapping the phone). No single mug reads as Owen's. The zoom shows nothing on the desk surface that is distinct from the accepted `dirty_mugs1` cluster. |
| `rm_wide` | PASS | Same frame as idle. The room reads normally: desks, chairs, empty floor, no stray floating sprite, no z-order glitch against the monitor. |
| `rm_sip_1` (full + zoom) | MINOR / FAIL on (c) | Pose is right: eyes closed, forearm raised, white mug at his mouth, facing down at the desk, at his post. But the desk-end pile is pixel-identical to the idle shot. Nothing left the desk. |
| `rm_sip_2`, `rm_sip_3` (full + zoom) | MINOR / FAIL on (c) | Frame-for-frame the same as `rm_sip_1` (the drink pose is a held pose, so expected). Same issue: a mug in his hand and an unchanged pile on the desk reads as a duplicate, or the desk mug was never visible. |
| `rm_sip_4_full` | MINOR / FAIL on (c) | Same pose from the full frame: facing down, at his post, drinking. Desk end unchanged. |

Overall: **FAIL** (picture), although all numbers pass. The drinking pose, facing and position are good. The failure is the mug itself: `owen_mug` (15x14 at room 184,141) lands inside the `dirty_mugs1` pile at the desk's right end, on top of the phone, so it cannot be told apart from the pile. Because the pile does not change during a sip, the viewer cannot tell whether Owen's mug left the desk or whether he has a second one. Hidden by the pile, not by the desk or by Owen's body, and not floating or mis-scaled. No monitor overlap.

Suggested fix (build agent, then re-run RM):
1. Move `owen_mug` onto a clear stretch of desk top, at least 20 px clear of the phone and the mug pile. The nearest clear desk top is the span between the keyboard and the photo frame, or the desk's left end by the monitor (desk is room x 120 to 198; try x about 128 to 140, y about 144, depth above the desk art, elevation 32). Keep it within about one body width of where Owen stands (he stands at room 192,128), or move Owen's `needsHome` along with it.
2. Alternatively or as well, move `dirty_mugs1` off the desk's right end (or onto another desk) so the right end is clear, and let `owen_mug` keep its spot beside the phone.
3. The mug must be visible as a single clean cup on the desk in the idle shot, and vanish (or swap to an empty-desk look) while he holds it in the sip. If the object cannot hide during `using`, add that hide on `npc_use_started:owen_mug`.
Fallback in recipe step 4 (drop 2.1) applies only if the re-run still fails.

Assumption: the white mug in the pile at the desk's right end is the best candidate for `owen_mug`, from the recorded position (184,141) and the identical idle and sip crops; I could not isolate it.
Assumption: the identical sip frames are a held drink pose, not a frozen sprite, going by the log's two pose reads 0.4 s apart.

## RM rerun 3 (16 Dec, head 2160329249, game 24568; Haiku drove, Sonnet judged)

Records: tmp/handover/missions/m05_office_delta/rm3/RESULT.md and JUDGE.md (crops in rm3/judge/).

- Static gate 0 errors, 58 warnings (the recipe's 59 predated the `consumable` schema entry; recipe fixed in 81fedff2ed).
- Mug on the desk surface: PASS (about 2 px handle overhang, nothing covered). Owen to mug centre about 20.8 px; reads as his: PASS.
- Held cup while sipping vs the desk mug: UNSURE, leaning natural (his is plain white, the desk mug has a handle and dark coffee). Verdict: keep.
- Owen drift at the sips under 0.2 px. Thirst forced to 5, first `using` at 4.97.
- No-pickup check: PASS. Examine text only, inventory 5 before and after, HP 100 before and after, mug still in place.
- Follow-up: the art shows a full cup and the text said "half full"; text now "Owen's mug, full to the brim. It stays on his desk." (d1b46a0f08).
- Not settled: no native desk zoom, no mid-sip frame for the second shot, drink pose key unread.
