# sis01 rooms and opening goldens re-recorded (DEDUCTION_T5_WRITE=1, deduction_room_data_test and deduction_bootstrap_test -n /sis01_healthcare/), 2 Jan 2027, on be0/sis-minors: the credits tally label, the restore objective, the backup laptop's name and lines, and the ICO tablet's text and textVariants. Diff checked by key path.
# m01 rooms and opening goldens re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 2 Jan 2027, on be0/doors-m01-m02 (#1512): adds doorStyle fields and manager_office's per-doorway finish (doorStyles in the opening, doors in the rooms golden). Diff checked by path: those only.
# m01 rooms and opening goldens re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 28 Dec 2026, on be0/atmosphere-m01-m02: the atmosphere pass (three server light states, two music cues and one condition, soft shadows, server room grade, archive dust, one room tone key). Diff checked by path: those only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 27 Dec 2026, on story/m01-conf-objects: three look-only objects appended in conference_room. Diff checked by path: that list only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 27 Dec 2026, on story/m01-card-pointer: the observations line of the first object in derek_office. Diff checked by path: that only.
# m01 rooms and opening goldens re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 27 Dec 2026, on story/m01-new-rooms: ten room types and the two roomToneTypes keys that name them. Diff checked by path: those only.
# m01 opening golden re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 25 Dec 2026, on fix/m01-touch-words after merging main c8793afd64: two new objectivesFocus rules (the archive, the server work). Diff checked by path: those only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 25 Dec 2026, on fix/m01-touch-words: the two HaX opening-text rows (declined, missed) need knot first_ring and m01_tour_sent unset. Diff checked: those two conditions only.
# sis01 rooms and opening goldens re-recorded (DEDUCTION_T5_WRITE=1, deduction_room_data_test and deduction_bootstrap_test -n /sis01_healthcare/), 24 Dec 2026, on fix/sis-end-text after merging main with #1067: the two signed forms gain a textVariants entry each and one form's text has the full job title (5 rooms paths); five credits texts (safety case, three patient lines, Board), failedWhenGlobal on the restore task, conclusionScreen on the ending aim, two globals (itsec_signed_after_cut, clinical_signed_after_cut) (10 opening paths). Checked by key path: only those.
# sis01 rooms and opening goldens re-recorded (DEDUCTION_T5_WRITE=1, deduction_room_data_test and deduction_bootstrap_test -n /sis01_healthcare/), 24 Dec 2026, on fix/sis01-bed4-curtain: two new globals (bed4_alert_shown, bed4_board_line_shown) set by the two held lines, and the curtain id (now its type, so the server marks it referenced). Diff checked by key path: only those.
# sis01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, deduction_room_data_test -n /sis01_healthcare/), 24 Dec 2026, on fix/sis01-bed4-curtain: Sarah's Bed 4 alert (text, applyOnShow), the Board line's barkDelay and applyOnShow, Mr Ahmed's setVisible, and the new curtain object. Diff checked by key path: those 14 paths only.
# m01 opening and rooms goldens re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 24 Dec 2026, on vl1/m01-launch: the MISSION PASSED credits row shows only when the attack was not launched (both endings' lists), and the two HaX "archive unread" texts drop "Finish that, then call me." Diff checked: those only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 23 Dec 2026, on vl1/m01-four: six reworded HaX texts, the two conditions of the arrest and abort archive-read rows, and one appended row. Diff checked by key path: those only.
# m01 rooms and opening goldens re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 23 Dec 2026, on vl1/m01-six (ceba8e04cf): the PC password hint fields, the global m01_report_asked_after_abort, three reworded phone texts and two HaX rows (one condition, one setGlobal). Diff checked by key path: those only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 22 Dec 2026, on story/m01-it-desk-surrender: the IT monitoring PC gains a position. Diff checked: that only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 22 Dec 2026, on story/m01-talk-trims: one HaX row's condition also needs launch_code_submitted (no second device text after a surrender). Diff checked: that condition only.
# m01 rooms and opening goldens re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 22 Dec 2026, on story/m01-arrest-minors (387222fbcc): Derek's arrest walk row retired ("false"), the two HaX "dealt with" rows gain final_choice !== 'arrest', two "in custody" rows appended, and the opening golden gains objectivesFocus. Diff checked: those only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 22 Dec 2026, on story/m01-px-followups: the art print and brass lamp objects in Derek's office, and the door-log wipe rows (m01_door_log_wiped; one more room_entered row sets m01_derek_walk_done). Diff checked: those only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 22 Dec 2026, on fix/m01-derek-reopen (b62045273a): the launch device launchedText loses its opening "Launch confirmed." (it misread after a timeout). Diff checked: that string only.
# m01 rooms and opening goldens re-recorded (DEDUCTION_T5_WRITE=1, m01 only; rooms from deduction_room_data_test, opening from deduction_bootstrap_test), 22 Dec 2026, on story/m01-launch-bar (ac51a6a6e1): the launch device keys and screen text, Derek barks and HaX rows for the launch bar and countdown, launch_timed_out conditions and skips, the Office Bookshelf observation; opening gains the two timers, four globals, the launch_timed_out export and the launch aim description. Diff checked: those only.
# m01 rooms and opening goldens re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 22 Dec 2026, on story/m01-derek-text-fixes (6759c95df6): derek_lawson loses both walk-out barks, the two game_loaded rows stop clearing m01_derek_walk_heard, and the opening golden gains m01_audit_offered (also m01_derek_summoned and m01_derek_talk_started, in the erb already but missing from the golden). Diff checked: those only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, deduction_room_data_test -n /m01_first_contact/), 22 Dec 2026, on story/m01-derek-text after merging fix/m01-doc-places (a515ca12cf): the IT Incident Log and Maya's research notes gain a desk position. Diff checked: those two positions only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, deduction_room_data_test -n /m01_first_contact/), 22 Dec 2026, on story/m01-derek-text
# (lift 2 C2): reception_area gains derek_lawson_phone (two summons rows). Also picks up slice E (E24), not re-recorded then: the walk-on
# reload row no longer sets m01_derek_walk_done and HaX gains the row that does. Diff checked: those only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 22 Dec 2026, on story/m01-lift-2 (R1 fix, reload during the walk): the m01_derek_walk_done setGlobal leaves two rows and one game_loaded row sets it instead. Diff checked: those rows only.
# m01 rooms and opening goldens re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 22 Dec 2026, on story/m01-lift-2 after merging main (E16, E18, E22, E-M rows): HaX timed text removed, HaX rows 27/66 retired, 70 on revealed_informant, three rows appended, four new globals plus revealed_informant and the informant task title, chalkboard/safe/bookcase x and two observations, Fatima walk-out and Kevin/walk-on rows. Diff checked: this branch's changes only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, deduction_room_data_test -n /m01_first_contact/), 22 Dec 2026, on story/m01-lift-2 (C1 + E12, C3): Kevin's wipe row and HaX's archive-read knock-out row retired ("false"), two rows appended for each. Diff checked: those rows only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 22 Dec 2026, on fix/timed-text-hold-w: two HaX texts (the locked door, start in the manager's office) gain skipIfGlobal. Diff checked: those two keys only.
# m01 goldens re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 22 Dec 2026, on feat/m01-room-switch: four m01 room types,
# their lighting blocks, roomToneTypes, Graham's post, the cooler, two board names and two observations. Diff checked: those only.
# m01 goldens hand-edited (2 values), 22 Dec 2026, on design/m01-door-log-fix: derek_lawson_walkon walkIn.to x 7 -> 6, and
# the opening golden gains the global m01_reported_after_device.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 22 Dec 2026, on design/m01-door-log (PX lift S1-S4): door log variants on the IT station, the Derek walk-on twin moved to it_room, the Kevin and HaX wipe rows. Diff checked: those only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 22 Dec 2026, on design/m01-lift (PX lift P1): the Derek-is-stalling HaX row waits for server_room_entered, not found_casualty_projections. Diff checked: that condition only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, deduction_room_data_test -n /m01_first_contact/), 21 Dec 2026, on fix/m01-px-briefcase-pick: patricia_briefcase keyPins [35, 40, 30] and difficulty easy (PX lockpick tuning). Diff checked: those two fields only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, deduction_room_data_test -n /m01_first_contact/), 21 Dec 2026, on fix/m01-derek-lost-fight-bark: derek_lawson gains spentBarks (the lost-fight line, #459). Diff checked: that key only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, deduction_room_data_test -n /T5/, m01 only), 21 Dec 2026, on fix/m01-derek-spent-lines (#437): derek_lawson gains spentBark and behavior.hostile.keptDamageLine. Diff checked: those two keys only.
# m01 opening golden re-recorded (DEDUCTION_T5_WRITE=1), 21 Dec 2026, on fix/m01-polish-followup (PX t3): the two credits rows say "42 to 85" (was "42-85"). Diff checked: those strings only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, deduction_room_data_test -n /T5/), 21 Dec 2026, on fix/m01-polish (R1 m3): the HaX archive-read text now ends "Report in before you go after Derek." (was "Call me before..."; the report is a text-thread choice). Diff checked: that string only.
# m01 opening golden re-recorded (DEDUCTION_T5_WRITE=1), 21 Dec 2026, on fix/m01-polish: the aim title "Deactivate the Launch" -> "Decide on the Launch" (the task keeps its title). Diff checked: that string only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, deduction_room_data_test -n /T5/), 21 Dec 2026, on fix/m01-polish: the HaX archive-read text now ends "Call me before you go after Derek." and drops its opener; the launch-device pickup text also skips once launch_code_submitted. Diff checked: those two only.
# m01_first_contact, sis01_healthcare and test_simple_success opening goldens re-recorded (DEDUCTION_T5_WRITE=1, those three only), 21 Dec 2026, on eh1/feed-fact-read: the new player_state key feedReadLegacy [] (empty = a new game, not legacy). Diff checked: that key only.
# m01 opening and rooms goldens re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 21 Dec 2026, on fix/m01-launch-credits-live (owner: launch is an in-world failure, mission passed): one MISSION COMPLETE title for both endings, outcome active on the OPERATION SHATTER: EXECUTED row, MISSION PASSED and NEXT rows, launch headerText MISSION COMPLETE; rooms: the two HaX device-used messages gain "The Architect is real, and Derek was one node." Diff checked: those changes only.
# m01 opening golden re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 21 Dec 2026, on fix/m01-credits-headline (R7): the credits row "OPERATION SHATTER: ABORTED" and statusText "SHATTER ABORTED" (were "NEUTRALISED"). Diff checked: those three strings only.
# m01 opening golden re-recorded again, 21 Dec 2026, same branch: the launch ending's headerText "MISSION FAILED // AUDIO INTEL" and end-playlist track, the abort ending's explicit headerText, and a top-level creditsOverlay. Diff checked: those fields only.
# m01 opening and rooms goldens re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 20 Dec 2026, on fix/m01-r6-walkon (R6 fix round 3): the m01_derek_walk_heard global, one appended npc_arrived row that sets it, and the walk-in beat condition no longer reading m01_floor_cleared. Diff checked: those only.
# m01 rooms golden re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 20 Dec 2026, on fix/m01-r6-walkon: one appended derek_lawson_walkon row (generic room_entered, hides the walk-on when the player leaves the main office before his walk has ended). Diff checked: that row only.
# m01 opening and rooms goldens re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 20 Dec 2026, on fix/m01-r5 (R5 round 2): the Derek "Neutralised" and "Arrested" credits conditions follow final_choice, and the npc_ko -> fight_outcome row also needs final_choice fight. Diff checked: those conditions only.
# m01 rooms and opening goldens re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 21 Dec 2026, on fix/m01-launch-credits-live: HaX entropy_reveal_read rows (two conditions gated on the launch device not yet used, two appended rows for launch and abort); opening: mutuallyExclusiveGlobals. Diff checked: those changes only.
# m01 rooms golden re-recorded again, 21 Dec 2026, same branch: the two appended HaX device-used messages now read "That's the full picture. Call me for the debrief." Diff checked: those two strings only.
# m01 rooms and opening goldens re-recorded (DEDUCTION_T5_WRITE=1, m01 only), 20 Dec 2026, on fix/m01-r4-minors: Sarah and Kevin presence latches (two conditions, four rows), the launch device dismissBarksFrom (two keys), the walk-on walkOut and its re-entry hide row; opening: the two latch globals and closedToastOnSkip. Diff checked: those changes only. Rooms re-recorded again at 8ee12d6925 (R1 fixes): walkOut to hallway_east, the npc_left walk-done row, the abort-code skipIfGlobal.
# m01 rooms golden hand-edited (4 values, not re-recorded), 20 Dec 2026, on fix/m01-r3-minors: derek_lawson_walkon walkIn.from -> "hallway_east", its hide delayMs 6500 -> 5400, and the two HaX derek_confronted "dealt with" delays 1000 -> 6000.
# m01 rooms golden hand-edited (1 string, not re-recorded), 20 Dec 2026, on fix/m01-r3-hax: retired derek_surrendered HaX row condition "false && value === true" -> "false".
# Re-recorded (DEDUCTION_T5_WRITE=1), 12 Dec 2026, on sis-postdeploy-1212: the two sis01 credits lines now read "All four attack alerts escalated" (was "Critical alerts escalated"); those two strings only.
# Provenance: the two sis01_healthcare goldens were re-recorded (DEDUCTION_T5_WRITE=1) at 3792eed43 after main
# commits 042f077cb, 7612444d3 (verdictToast), 296ec6138, fc1a2d7a1 (task split, lockedClickMessage) and
# 4771290ba (timeline note) changed sis01's own scenario; differences traced to main only (no deduction commit
# touched scenarios/sis01_healthcare).
# Re-recorded again (DEDUCTION_T5_WRITE=1) on sis01-predeploy-fixes, 3 Dec 2026, after 686e6e117 (NAS toast,
# incident_timeline_read, commandBoard preseed, weekday dates, ICO note, Ward 7 row, pump text); sis01 only.
# Re-recorded again (DEDUCTION_T5_WRITE=1, DEDUCTION_W2_WRITE=1), 7 Dec 2026, after Game#mark_referenced_objects! began adding
# `referenced: true` to room objects named elsewhere in the scenario (card 20b); that key is the only change.
# Re-recorded (DEDUCTION_T5_WRITE=1), 10 Dec 2026, after combat Step 0 Slice 1 added `combat: {fightDifficulty: "story"}` to m01; m01 opening golden only (3 lines added).
# m01 rooms golden hand-edited (4 numbers, not re-recorded), 11 Dec 2026, on fix/predeploy-m01: maya_chen position and needsHome (2,4) -> (1.4,3) in maya_office.
# T5 / §11.9 goldens (P10-S1): what a scenario without `social.deduction` gets from the server, saved
# before the deduction public view existed, so the change is proved byte-identical for it (§4.10
# invariant 6). One game per scenario: the bootstrap and the new game's `player_state`, then, with every
# room and object unlocked, every `GET /room/:id` and every `GET /container/:id` answer.
#
# Volatile fields, masked before saving and comparing: the game id (in URLs and `gameId`-style values)
# and the wall-clock stamps the game row and its state carry (`startedAt`/`started_at` style keys, any
# ISO-8601 time string). Write mode: DEDUCTION_T5_WRITE=1.
module DeductionT5
  SCENARIOS = %w[test_simple_success m01_first_contact sis01_healthcare].freeze
  DIR = File.expand_path('../fixtures/deduction_t5', __dir__)
  TIME_RE = /\A\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})\z/.freeze
  VOLATILE_KEYS = /\A(started_?at|created_?at|updated_?at|startTime|serverTime|now)\z/i.freeze

  module_function

  def mission(name)
    BreakEscape::Mission.find_or_create_by!(name: name) do |m|
      m.display_name = name
      m.published = true
      m.difficulty_level = 1
    end
  end

  def new_game(name, player)
    srand(1)
    BreakEscape::Game.create!(mission: mission(name), player: player)
  end

  def mask(value, game_id)
    case value
    when Hash then value.each_with_object({}) { |(k, v), h| h[k] = VOLATILE_KEYS.match?(k.to_s) ? '{time}' : mask(v, game_id) }
    when Array then value.map { |v| mask(v, game_id) }
    when String
      return '{time}' if TIME_RE.match?(value)

      value.gsub(%r{/games/#{game_id}(?=\b)}, '/games/{game}')
    else value
    end
  end

  def every_object(scenario)
    out = []
    walk = lambda do |node|
      case node
      when Hash
        out << node['id'] if node['id'].is_a?(String) && (node.key?('contents') || node['type'].to_s.match?(/pc|computer|desktop/))
        node.each_value { |v| walk.call(v) }
      when Array then node.each { |v| walk.call(v) }
      end
    end
    walk.call(scenario['rooms'])
    out.uniq
  end

  # The opening answers: the bootstrap and player_state of a fresh game.
  def opening(test, name, player)
    game = new_game(name, player)
    test.get test.scenario_game_url(game)
    { 'status' => test.response.status, 'bootstrap' => mask(test.response.parsed_body, game.id),
      'playerState' => mask(game.reload.player_state, game.id) }
  end

  # Every room and container answer with every room and object unlocked.
  def room_answers(test, name, player)
    game = new_game(name, player)
    rooms = game.scenario_data['rooms'].keys
    objects = every_object(game.scenario_data)
    state = game.player_state.merge('unlockedRooms' => rooms, 'unlockedObjects' => objects)
    game.update_columns(player_state: state)
    out = { 'rooms' => {}, 'containers' => {} }
    rooms.sort.each do |rid|
      test.get test.room_game_url(game, room_id: rid)
      out['rooms'][rid] = { 'status' => test.response.status, 'body' => mask(test.response.parsed_body, game.id) }
    end
    objects.sort.each do |oid|
      test.get "/break_escape/games/#{game.id}/container/#{oid}"
      out['containers'][oid] = { 'status' => test.response.status, 'body' => mask(test.response.parsed_body, game.id) }
    end
    out
  end

  def path(name, kind)
    File.join(DIR, "#{name}.#{kind}.json")
  end

  def write?
    ENV['DEDUCTION_T5_WRITE'] == '1'
  end

  # Saves in write mode, else loads the golden; the caller compares the two as JSON text.
  def golden(name, kind, live)
    text = JSON.pretty_generate(live)
    if write?
      FileUtils.mkdir_p(DIR)
      File.write(path(name, kind), "#{text}\n")
    end
    File.read(path(name, kind)).chomp
  end

  # W2 server review R1 m2: goldens for the no-case sync_state answer, the unlock and npc_workaround room
  # data and the inventory echo, recorded at 1853ca55c (before P10-S1's first app edit) from a
  # `git archive` extract. Write mode: DEDUCTION_W2_WRITE=1.
  W2_DIR = File.expand_path('../fixtures/deduction_w2', __dir__)

  def w2_golden(name, body, game)
    live = JSON.pretty_generate(mask(body, game.id))
    path = File.join(W2_DIR, "#{name}.json")
    if ENV['DEDUCTION_W2_WRITE'] == '1'
      FileUtils.mkdir_p(W2_DIR)
      File.write(path, "#{live}\n")
    end
    [File.read(path).chomp, live]
  end
end
