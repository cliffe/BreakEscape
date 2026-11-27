# CA trailer re-script, batch B (ca07, ca10, ca12): handover

27 Nov 2026. Worktree `.claude/worktrees/b-ca-trailers-next`, branch `video/ca-trailers-15-01`. Stopped at the 150k context limit. Nothing voiced, captured or rendered.

## Done

- `docs/video/scripts/ca07_trailer_script_r2.md`: first draft, 70.3 s, 13 beats, 11 VO lines (9 to voice, v1 and v4 reused).
- `docs/video/scripts/ca10_trailer_script_r2.md`: first draft, 71.6 s, 13 beats, 12 VO lines (6 to voice for the episode, v1/v4/v4b/v5 reused, v28/v29 shared batch clips).
- Both: caption, chip and card lines counted by script, all 28 or under. Gates computed at 0.57 s a word; two sub-0.3 s gates found while writing (ca07 v1, ca10 v4) are fixed in the notes under each VO table.

## Not done

1. **R1 reviews for ca07 and ca10.** No review files exist. Each script's status line says so. Write `<ep>_trailer_script_r2_review_R1_sell.md` and `_timing.md`, then apply fixes.
2. **ca12 in full.** No r4 script written.

## Things an R1 reviewer should look at first

ca07:
- v20 says "rings finance" over a list of voicemails; check the picture carries it (owner question 6 has a fallback).
- T6: the hook ("Ravinder's on the line, from his mobile.") only hints at the topic.
- `t02_attack_run` build window: the seeded inbox row "Authorised exercise: Brightwell Foods (finale)" from "Red team lead" (att `:593`–`:599`) may be in frame. Not frame-checked.
- `lands` out-point (45.69) is 0.08 s after `flip-up` (45.610): pull it earlier.
- Windows for `t04_finance_line.listonly` and the `t01` speech ends come from marks in a reader's digest, not from frames.
- The rules table's "Also inside" pointers were wrong for ca07: att `:421` is body text under "What the call bought", att `:253` is a name line. The script cites def `:84`, `:251`, `:265`, `:105`–`:131`; `:84`, `:265` were grepped, the others are from the digest.
- Lesson card has a body line; M8 allows a title plus the definition only. The ca16 model does the same, so it was followed.

ca10:
- Darren's D2 line has never been recorded and may have no cached audio; the office beat (7.6 s) is a budget.
- `t06_fake_check_page`: the row to open is id `e10_fake_check`. The script says "09:15 or whichever row": the time is a guess, fix it from the scenario.
- `t05_pages_list_runB` leaves 0.27 s of take after the real_check out-point.
- v29's row says "see ca07 r2 note"; make it standalone.
- Blue card title is 27 characters, broken over two lines.
- Showing the three keystroke steps is a judgement under S7 (owner question 2).

## ca12 notes gathered (not yet used)

- Current script `ca12_trailer_script_r3.md` (two cuts; ca12b tailgate leads). Edit lists stop at `ca12_trailer_r4b.json`, which has no music.
- S2 removals owed: "A booked test, signed off", "Scope: the desk and the door", the AUTHORISATION inset, "red team", and Jo's "red-team" framing. The brief (att `:5`, `:693`), the letter item (att `:1966`–`:1976`), the kit confirm (att `:2025`) and Lorna's "Jo's set the red-team scope." (att `ink/lorna_easton.ink:59`) carry the words in game.
- Lobby was re-dressed (no street window; north corners clear). r3's `watch` beat has the learner walk "to the street window": that staging no longer exists. Only `t02_two_rooms` shows the lobby map among existing takes; r3's planned `t18`, `t19`, `t20` lobby takes were never recorded and must be specified against the new lobby.
- **VID2 uses a ca12 r3 Delphine take.** The Delphine takes are `t06r_the_call` (D1 "Go on then. Studio's through the side door on your left.", `delphine_reception.ink:107`) and `t06w_the_call`. Both are person-chat views on a chat background, not the lobby map, so the re-dress does not force a retake; say explicitly in r4 whether each is kept.
- Verified lines: tailgating definition att `:259` "Tailgating (following someone through a badged door)"; att `:295`; flip line att `:700` "The door held, so nobody had to say yes."; Jun att `:1882`; Jo att `:1922` "Nobody checked. A uniform and a held door beat both."; hi-vis confirm att `:2002`; Monday card att `:734` / def `:573`; def `:579`; no-badge colleague def `:453`, `:466`; fire inspector att `:428`, `:431`; unlocked screen def `:100`.
- No coffee machine or water cooler in ca12 (sofa only), so the needs-stand fix does not touch it.
- Suggested thread: a stranger in a hi-vis follows a member of staff through the door, so nobody had to say yes; the defence is to ask "Can I help you find someone?" and walk them to reception.

## ca12 r4 written (27 Nov, second agent)

- `docs/video/scripts/ca12_trailer_script_r4.md`: first draft, one cut (tailgate only), 70.4 s, 16 beats, 12 VO lines (v1, v2, v7 reused; v20 to v26 to voice; v28, v29 shared batch). Captions, cards and chips counted by script, largest 28. All gates 0.30 s or more on the 0.57 rule. **R1 not run.**
- Neither Delphine take (`t06r`, `t06w`) is in the cut; both stay on disk for VID2. Windows are in the script's Takes section.
- New takes named with entry states: `t22_door_holds`, `t23_tailgate` (lobby, after a real `walked_away` desk conversation in `setup()`), `t17r_kit_bag`, `t21r_flip_tailgated`, `t12r_tailgater_card`, `t11r_colleague_card`.
- Not checked, for R1: cuts are on a 0.1 s grid, not yet snapped to the beat grid; the hero beat leaves 0.03 s between its out and Jo's earpiece bark; whether `t21_flip_r3_tailgated` shows the old lobby behind the panel (one frame grab settles it); v7's clip was not re-measured; `lorna_easton.ink:49` and `:59` were cited from r3 and the earlier notes, not re-opened; the waiting tile in the re-dressed lobby is unpicked; Jun's loop repeating is assumed.

## Commits

See the orchestrator report for the hash; the two scripts and this note are in one commit.
