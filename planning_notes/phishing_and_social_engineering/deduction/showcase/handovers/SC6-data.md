# SC6 "Referral": data and ink stubs handover

Built from `cases/SC6_CASE_SHEET.md` into `scenarios/showcase_deduction_channels/`: `scenario.json.erb`,
`mission.json` (collection `testing`, scoring `completion`), `ink/sc6_*.ink` and compiled `.json` (six stories: hr,
handler, designer, intern, lead, admin). The simulation is as the sheet sets it: RoE text word for word (ink
`roe_text` and the `sc6_roe_copy` note), the one contact hidden by `revealedBy: sc6_roe_signed`, `.example`
addresses only, no landing page, link kit, `foothold` or capture, and the measure is a visit to the pack page
(`outcome.setGlobal sc6_pack_visited`). Generator is scratch, not committed.

## Proof

- `RBENV_VERSION=2.7.8 ruby scripts/validate_scenario.rb scenarios/showcase_deduction_channels/scenario.json.erb --strict-social --no-graph`:
  **0 errors, 5 warnings, no DL finding, no mail note.** Warnings: four `grant_facts` `facts`/`place` "unknown
  field" (the validator's generic action schema lacks them, as in SC1; schema owner to add), plus the 1500 ms
  `timedConversation` delay note.
- DL8 (read through `Deduction.opening` / `opening_facts`): opening rooms `sc6_lobby, sc6_design_office`; no
  opened containers; **opening facts: none**; 0 decided, 4 open, 0 guilty, as sheet section 12. DL6 silent.
- **The two possible checker objections did not fire.** The new mail slot type `project` and the non-clue fact
  `sc6_sim_brief` (with `provides`) in a deduction scenario both pass `--strict-social`. No change made.
- Ink: all six compile (`bin/inklecate`); `inkcheck.js` clean on each; `loopcheck.js` clean on `start` and `hub`
  of each; validator ink check "All ink files valid"; dialoguelint no findings.
- Door alignment: `check_door_alignment.py` OK on all three joins; `predict_door_sides.py` gives a single LEFT
  door per side, chain lobby (south end) to IT room (north end).

## Deviations

1. **Speaker prefixes are the displayNames**, not the sheet's short names: `Dr Priya Hale-Okoro:`, `Joss Amari:`,
   `Ollie Baird:`, `Fern Whitlock:`, `Callum Reyes:` (the validator errors on unmatched prefixes, as in SC1).
   Ink agent: keep the full prefix; lines may still say "Callum" in words.
2. **Two placements moved** (static check of `public/break_escape/assets/rooms/*.json` furniture rectangles;
   no browser render): Ollie Baird `sc6_admin` from 3,5 (inside the two desk footprints) to **3,3**; the team
   noticeboard `sc6_noticeboard` from 8,3 (under a wall unit at x 7.8 to 8.6) to **8,4**. Both stay in the
   design office, off the x 6 to 7 walking route. Every other listed tile is clear of furniture rectangles.
   Room type unchanged: the design office's north door tile (x 1) is not blocked by the wall furniture
   rectangles; `room_zds_office` fallback not used. To eyeball in the first screenshot: the three HR-office
   row-3 objects (contract board 1,3; status screen 7,3; outbox 8,3) sit just above the desk tops (0.1 to 0.2
   tile of overlap), and the HR office's centre aisle (x 4 to 5) is the way to them.
3. Stub ink is near final text: HR (RoE lines, stop-rule loop, signing block with `#give_item:key`,
   `#give_item:notes`, `#grant_fact:sc6_sim_brief`), HaX (all knots, four `#verdict:report:<s>` tags, `ref_done`
   confirm in the stitch `ref_done.none_referred`), members (three-choice hub, warm and guarded lines). The ink
   agent should still polish voice. The validator's word cap passes.
4. `sc6_review_form` global is `{}` (an object), per sheet section 7.
5. Sprites confirmed present: `m10_wall_screen1`, `info_screen1`, `pc10`, `pc11`, `pc12`, `notice_board1`,
   `hq_console1`, and the five character sheets plus `agent_hax_headshot.png`.
6. `mission_failed` is not declared (the sheet declares none; the case has no failure ending).

## Knots by story (all present in the stubs)

`sc6_hr`: start, hub, hub.topics, roe, roe_text, stop_q, wrong_finish, wrong_handle, signed, inquiry, leave.
`sc6_handler`: start, first_call, hub, hub.topics, roe_signed, results_in, concern_reply, referrals, ref_designer,
ref_intern, ref_lead, ref_admin, ref_done (+ none_referred), ref_close, board, nudge, bye, after_close.
Members: start, hub, hub.topics, ask_week, ask_own, leave.
Tags used: `#set_global:sc6_roe_signed:true`, `#give_item:key`, `#give_item:notes`, `#grant_fact:sc6_sim_brief`,
`#set_global:sc6_referred_<s>:true`, `#verdict:report:<s>`, `#trigger_minigame:case-file\|mode=deduction`,
`#exit_conversation`.
