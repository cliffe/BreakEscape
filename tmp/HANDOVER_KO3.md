# KO3 handover (body search, accusation.searchBody)

Brief: /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/eh1/laptopkey/briefs/KO3-prompt.md
(continues KO1/KO2 rules). Tree eh-deduce, branch eh1/lodge-laptop. Stopped at the 150k context mark.

## Done
- f4765a3e88 Step 1. test/controllers/break_escape/deduction_body_search_end_test.rb (5 tests): conclude and
  last-task endings settle an unsearched VALE (beaten, 4 cells) and ROSS (wronged, no cells), tide 23-12+25; option
  off leaves both open; a second conclude applies nothing. Mutation (scratch worktree, not this tree): without the
  check_mission_conclusion hook the last_task test fails; without the conclude_mission! hook the conclude test fails;
  with deduction_settle_down_at_go_below! replaced by [] in do_deduction_go_below! the existing go-below test fails.
  deduction_body_search_test.rb: + 'two members down and a reload' (both fighting/open, settle_due? false, each
  search settles only its own). Rails: 15 runs, 100 assertions, 0 failures. Rubocop clean.
- 5d185613bf Step 2, ALONE: lodge accusation.searchBody true (after wrongKoTriggersFinale) and
  deduction.strings.searchNothing "Nothing on <name> about the cult." (first key of strings). Validator --no-graph:
  0 errors. Mapping drift vs HEAD and main: 0 failures, no MAPDRIFT lines. Lodge JS tests naming accusation/knock:
  10 files pass; eh-lodge-early-deep-b (test 16) and lodge-opening-lesson (handler mapping order) fail the same at
  the parent commit (pre-existing, from handler mappings appended by another builder).
- bea0baaf97 Step 3: scenarios/test_body_search (copy of test_pq_quests, shared ink). Option on, searchNothing set,
  no creds/PIN/login/key pins (laptop and PIN note removed, case and tablet unlocked, Vale steps log_read
  pq_door_log + held pq_slides, Nkem step 2 held pq_trace, Ross's key now a notes booking slip), archive rfid-locked
  with a card nobody has (only go below opens it; one intended validator warning), Nkem itemsHeld bs_raffle_ticket.
  Validator --no-graph: 0 errors, 5 warnings (4 as test_pq_quests).

## Lodge text the opt-in makes slightly untrue (voiced handler lines, not changed)
- ded_l_handler.ink:154 "Beating them weakens the rite. The water drops, and Dagon weakens." and :155 "Fight an
  honest member and the tide comes in fast." The tide moves at the search now, not the beating.
- ded_l_handler.ink:389-390 same timing ("knocking out an honest member, pushes it up hard"; "Beating a cultist
  brings it down"). Nothing tells the player to search the body except the spot's own label.
- JSON strings checked by reading: accusation block 7932-8068, onBeaten/onWronged (Quayle 7493-7519), strings
  8321-8340: no claim about timing. Other suspects' onBeaten/onWronged not read line by line.
- deduction-runtime.js:1563 shows searchNothing whenever found === 0 on a non-auto search: a cultist whose four cells
  were all already held would also get "Nothing on <name> about the cult." Not changed; reviewer should decide.

## Open
- Mission row for test_body_search (not created). Seeds read scenarios/*/mission.json (db/seeds.rb:61).
- Shared ink still talks about Ada's laptop sign-in and the PINs (quest flavour only).
- Live proof (separate agent), see the report for head starts.
- No processes left running; scratch worktrees removed.
