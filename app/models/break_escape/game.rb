module BreakEscape
  class Game < ApplicationRecord
    self.table_name = 'break_escape_games'

    include OpsLog # first, so a sibling concern's own constants (NpcFrustration::EVENTS) keep their lookup
    include CarryOver
    include ScoreBreakdown
    include NetworkAccess
    include NetworkOps
    include CaptureProofs
    include CredentialKeyring
    include EarnedFacts
    include QuestEvidence
    include FoundMail # found-account mailboxes: withheld until the account is found
    include TopicPostServe # clue rules: osint posts showing a dealt clue, served by GET /osint_texts (no-op without postTexts)
    include FoundWifiKeys # found Wi-Fi keys: GET /capture_secrets wifiKeys, wifiCardsSeen merge
    include FoundCodes # codeFoundIn: a lock's code, listed once its named source is found
    include CapturedPasswords # GET /captured_passwords: the Captured passwords list and its hint
    include DeductionCase # P10-S1: the deduction case's public view, withholding and cells
    include DeductionOrigins # clue rules 4.1: how and where each clue was first earned (written by the earn points)
    include TopicClueGlobals # clue rules 5.7: engine-set ink values of a topic-clue case (no-op without topicClues)
    include TopicAsk # clue rules: POST deduction/ask, the heard list (no-op without topicClues)
    include TopicInfluence # influence per suspect, spent on clues (no-op without topicClues.influence)
    include RelicQuests # relic quests: POST deduction/quest_ask and the relic hand-in (no-op without topicClues.relics)
    include TopicBreakin # clue rules: POST deduction/breakin, one search per suspect (no-op without topicClues)
    include TopicLogPick # clue rules v63: POST deduction/log_pick, one person per location log (no-op without topicClues)
    include TopicRecordsPick # H7b R1: POST deduction/records_pick, one guest record per staff desk (no-op without staffRecords)
    include DeductionQuests # personal quests slice 4: deduction/quest hand-ins (no-op without social.deduction.quests)
    include DeductionAccusation # personal quests slice 5: accuse, settle, go below (no-op without social.deduction.quests)
    include TopicCaseScore # v63: end-of-case scoring and the early catch (no-op without topicClues.score / earlyCatch)
    include EndChoices # endChoices: Play again / Next mission after a case's credits (no-op without the setting)
    include DeductionDeal # personal quests slice 3: a roleSets case is dealt once at creation (no-op without roleSets)
    include Doom # doom bar: the server-owned meter, its record and routes (a no-op without a doom block)
    include TideEvents # T5: tide events dealt per game and released by the tide (a no-op without a tideEvents block)
    include MythosHints # POST mythos/hint: the assistant's line on a locked door or object (no-op without networkView.assistant)
    include MythosClues # POST mythos/clue: a people-run read of a case post, as hearsay (HEARSAY_CONTRACT.md)
    include MythosReads # POST mythos/read: Mythos reads the mail of a machine or account already broken into (ACCOUNTS_CONTRACT.md)
    include OpsCracking
    include CachedCredentials # S5b
    include CredentialLogin
    include NpcFrustration
    include SocialFeed
    include LureSends # server-judged lure sends (se/lure_send, LJ-B)
    include MfaAccess
    include MfaSignIn
    # Second step on any lock (S8c): rule stubs, filled in by later units
    include LockSecondStep
    include LockStepGate
    include LockStepReach
    include LockStepDoors
    include HelpdeskAccess
    include Wearables
    include PinDust
    include DispenserUse # coffee, water and fridge dispensers (lib/break_escape/dispensers.rb)
    include SaveList # the resume screen's save list: Game.save_list_for, one query, no player_state
    include PlayerRoles # EH1: a role picked once per game adds its kit (no-op without playerRoles)
    include StartScreens # EH start screens: You, Difficulty, role before a new game (no-op without startScreens)
    include TechniqueHints # EH1: the player's matching switch (no-op without techniqueHints)
    include WritableCards # EH1: blank cards written with a member's name (no-op without writableCards)
    include HeldItemGlobals # EH1: server-written "is it held" flags (no-op without heldItemGlobals)
    include CarriedRecord # EH1 9A: techniques, knack counts, upgrades and role a finished run carries (no-op without carriedRecord)
    include TechniqueDeductions # EH1: a technique worked out from evidence (no-op without techniqueDeductions)

    # Associations
    belongs_to :player, polymorphic: true
    belongs_to :mission, class_name: 'BreakEscape::Mission'

    # GameSlot association (Hacktivity only) — guard prevents LoadError in standalone mode
    if defined?(::GameSlot)
      belongs_to :game_slot, class_name: '::GameSlot', optional: true, inverse_of: :games
    end

    # Validations
    validates :player, presence: true
    validates :mission, presence: true
    validates :status, inclusion: { in: %w[in_progress completed abandoned] }

    # Scopes
    scope :active, -> { where(status: 'in_progress') }
    scope :completed, -> { where(status: 'completed') }

    # Callbacks
    before_create :sync_vm_set_id_column
    before_create :generate_scenario_data
    before_create :stamp_format_version # Step 7: stamp the current format on data with no formatVersion
    before_create :resolve_imported_globals # CarryOver: earlier missions' choices, before player_state is built
    before_create :initialize_player_state
    before_create :set_started_at
    before_create :set_scoring_totals
    before_save :record_avatar_unlocks, if: :avatar_unlocks_changed?
    # One declaration: Rails dedupes callbacks by method symbol, so three
    # declarations with different conditions leave only the last one standing.
    after_commit :fire_completion_callback, if: :completion_callback_due?

    # Returns true if the game has meaningful progress beyond the initial state
    # (SaveList::STARTED_SQL is this rule in SQL: keep the two the same. Anything else in
    # those keys counts as empty, so an odd row cannot raise.)
    def has_progress?
      return false unless player_state.is_a?(Hash)
      unlocked = player_state['unlockedRooms']
      met = player_state['encounteredNPCs']
      anyone_met = (met.is_a?(Array) || met.is_a?(Hash)) && !met.empty? # a hash in old saves
      (unlocked.is_a?(Array) && unlocked.length > 1) || anyone_met ||
        player_state['objectivesState'].present?
    end

    # Check if mission is completed
    def mission_completed?
      status == 'completed' || mission_concluded_at.present?
    end

    # Can the player carry on with this game? A run restarted after a conclusion keeps
    # status 'completed'; Hacktivity's Finish sets that status without a conclusion.
    def being_played?
      status != 'abandoned' && (run_restarted? || (status == 'in_progress' && !run_concluded?))
    end

    # Server-only boolean in player_state: true while a run restarted after a
    # conclusion is open, false once that run (or the first one) has concluded.
    # Never sent to a client, never read from a request. See
    # tmp/handover/be0/plans/RESTART_AFTER_CONCLUSION_PLAN.md section 7.
    RUN_RESTARTED_KEY = 'restartedAfterConclusion'

    # Server-written run id in player_state: 16 lower-case hex characters, set by a Restart from
    # a page that sends it back (reset_player_state! run_ids:), absent otherwise. The bootstrap
    # ships it; no sync merge writes it. RUN_ID_FORMAT is what a request may name.
    RUN_ID_KEY = 'runId'
    RUN_ID_FORMAT = /\A[0-9a-f]{16}\z/

    # The current run id, or nil (never restarted by a page that knows run ids, or a value
    # that is not one the server writes).
    def run_id
      id = player_state.is_a?(Hash) ? player_state[RUN_ID_KEY] : nil
      id.is_a?(String) && id.match?(RUN_ID_FORMAT) ? id : nil
    end

    # True when a request's run id names another run of this game. named: the request has the
    # runId key at all; sent: its value. A request with no key is taken (code from before run ids
    # sends none, and refusing it would lose that page's progress). With the key: null is taken
    # only while the game has no run id; a malformed value or another run's id is refused, and so
    # is any id while the game has none (an older-code Restart cleared it, so the page that holds
    # one plays the run before that Restart). This only refuses: a request that passes still meets
    # every other check.
    def other_run?(sent, named:)
      return false unless named

      current = run_id
      return !current.nil? if sent.nil?
      return true unless sent.is_a?(String) && sent.match?(RUN_ID_FORMAT) && current

      !ActiveSupport::SecurityUtils.secure_compare(sent, current)
    end

    # True while a restarted run is open. Reads no column.
    def run_restarted?
      player_state.is_a?(Hash) && player_state[RUN_RESTARTED_KEY] == true
    end

    # Is the run on screen a concluded one? mission_concluded_at is the host's
    # completion record and survives a reset; this follows the run. A stored
    # key decides; a row concluded before the key existed (or stamped by the host
    # rake) is read by the legacy rule. Safe on a narrow sync row.
    def run_concluded?
      return player_state[RUN_RESTARTED_KEY] != true if player_state.is_a?(Hash) && player_state.key?(RUN_RESTARTED_KEY)

      ensure_scenario_data_loaded!
      return false if mission_concluded_at.nil?

      legacy_run_concluded?
    end

    # Calculate task-based score (task completion scoring method), shaped by the
    # mission's scoring mode (mission.json "scoring"; see Mission#scoring_mode).
    # "Concluded" means mission_concluded_at is set, not status == 'completed':
    # Hacktivity's Finish button sets that status without a conclusion.
    def calculate_task_score
      concluded = mission_concluded_at.present?
      cap = BreakEscape::ScoreBreakdown::PRE_CONCLUSION_CAP
      case mission&.scoring_mode
      when 'completion'            then concluded ? 100.0 : 0.0
      when 'partial_then_complete' then concluded ? 100.0 : [raw_task_score, cap].min
      else                              conclusion_gated? ? [raw_task_score, cap].min : raw_task_score
      end
    end

    # 70 × tasks/total + 30 × aims/total. The default ("tasks") score.
    def raw_task_score
      self.class.raw_score(tasks_completed, total_tasks, objectives_completed, total_aims)
    end

    # True when a host (Hacktivity) owns this game's score: its GameScoringJob
    # writes games.score from the listing's policy, so the engine's own number
    # may differ and must not be shown to the player as the mission score.
    # That holds for a game with a slot, and for any game run inside Hacktivity
    # (not standalone) even without one: an unlinked game there (admin-created,
    # legacy, or a "New session" after the event closed) is not counted by the host.
    def host_owns_score?
      slot = respond_to?(:game_slot) ? game_slot : nil
      slot.present? || !BreakEscape.standalone_mode?
    end

    # The score the client may display, or nil when a host owns scoring.
    def score_for_client
      host_owns_score? ? nil : score
    end

    # The counts behind the shown score, for the line under it at the end. Numbers only.
    # Nil when no score is shown, or when the counts don't produce it (completion-mode
    # 100, the pre-conclusion cap, a stored score the counts have since moved past),
    # so the line can never disagree with the score.
    def score_counts_for_client
      shown = score_for_client
      return nil if shown.nil? || total_tasks.to_i.zero?
      return nil unless raw_task_score.round == shown && calculate_task_score.round == shown

      { tasksDone: tasks_completed.to_i, tasksTotal: total_tasks,
        aimsDone: objectives_completed.to_i, aimsTotal: total_aims.to_i }
    end

    # Get score based on game_slot scoring method (if available)
    def calculate_score
      # Try to get scoring method from game_slot if available
      scoring_method = game_slot&.scoring_method

      case scoring_method
      when 'flags'
        # Use VM set score directly
        vm_set&.score || 0.0
      when 'task_completion', nil
        # Default to task-based scoring
        calculate_task_score
      else
        # Fallback for unknown methods
        Rails.logger.warn "Unknown scoring_method: #{scoring_method}"
        calculate_task_score
      end
    end

    # Resets player_state to initial values, preserving mission context (VM/flags)
    # run_ids: the Restart came from a page that sends the run id on its saves and task
    # completions (session-restart-confirm.js). The new run then gets a fresh RUN_ID_KEY, and
    # sync_state and complete_task refuse a request naming any other run (other_run?), so the
    # old page's last save cannot write the finished run into the new one. A request with no
    # runId key is still taken. Without it (a page on older code) the key is dropped with the
    # rest, as before.
    #
    # new_case: the "New mystery" choice on a deduction case (new_case_offered?). The mission is
    # rendered afresh with a new deal, as game creation does, inside this same game row, under the
    # row lock, and saved in the same write as the cleared progress. Default off: Hacktivity's Reset
    # and every older caller keep the case they were playing. Raises NewCaseRefused on a game that
    # may not re-deal, and NewCaseRenderFailed (game untouched) when the render fails.
    def reset_player_state!(run_ids: false, new_case: false)
      return reset_with_new_case! if new_case

      clear_run_state!(run_ids: run_ids)
    end

    # The finished or abandoned game that new_session is making this one from. Set before save.
    attr_accessor :played_again_from

    # player_state key: the id of that game, so a second press finds this one instead of making another.
    PLAYED_AGAIN_FROM_KEY = 'playedAgainFrom'

    # The player asked for a new case on a game that may not have one.
    class NewCaseRefused < StandardError; end
    # The fresh render for a new case failed; nothing was changed.
    class NewCaseRenderFailed < StandardError; end

    # May Start over deal a new case here? Only a mission with role sets (DeductionDealer.role_sets?) or clues by topic,
    # and never a finished game whose score a host owns (the /reset refusal, which Hacktivity's
    # Reset also keeps). The page asks this to offer the choice; the reset asks it again.
    def new_case_offered?
      return false if host_owns_score? && mission_completed?

      # A topic-clue case offers it dealt or not (review R2, minor 1): a new deal that fails keeps the old game, so for a
      # case whose deal failed at creation it costs nothing and is the only way out short of leaving.
      BreakEscape::DeductionDealer.role_sets?(scenario_data) || BreakEscape::TopicClues.on?(scenario_data)
    end

    # player_state.runId is always renewed here: the page that asked is one that sends run ids, and
    # its saves from the old case must never reach the new one.
    def reset_with_new_case!
      self.class.transaction do
        # The row lock (taken again if /reset holds it already). reload, not lock!: it never raises on
        # an in-memory change, and the new case must be built from what is stored.
        reload(lock: true)
        raise NewCaseRefused, 'This mission has one case only.' unless new_case_offered?

        rerender_for_new_case!
        # The role's kit was written into the old copy (PlayerRoles#apply_player_role!), so the role
        # goes with it: a kept role would mean no kit and no pick. The role page asks again.
        player_state.delete(PlayerRoles::ROLE_STATE_KEY)
        clear_run_state!(run_ids: true)
      end
    end

    # Render the mission afresh, exactly as creation does (generate_scenario_data: render, player
    # preferences, a new deal, stable ids; then the format stamp and carried-over imports), never a
    # second deal over the dealt copy. Carried from the old copy: the tooling markers (a pinned test
    # sprite, ttsScenario) and the imported choices, so a restart never changes the player's history.
    # Any failure puts the old scenario and totals back and raises NewCaseRenderFailed.
    def rerender_for_new_case!
      old_data = scenario_data
      old_totals = [total_tasks, total_aims]
      carry = { 'pinnedSprite' => self.class.pinned_sprite_in(old_data),
                'ttsScenario' => old_data.is_a?(Hash) ? old_data['ttsScenario'] : nil }
      begin
        forget_scenario_memos! # the fresh copy's preparation must not read the old one's memos
        self.scenario_data = nil
        generate_scenario_data(carry: carry, strict_deal: true, avoid: DeductionDeal.mystery_signature(old_data))
        stamp_format_version
        resolve_imported_globals
        keep_imported_globals!(old_data)
        set_scoring_totals
        raise 'render produced no scenario' unless scenario_data.is_a?(Hash) && scenario_data.present?

        forget_scenario_memos!
      rescue StandardError => e
        self.scenario_data = old_data
        self.total_tasks, self.total_aims = old_totals
        forget_scenario_memos!
        Rails.logger.error "[BreakEscape] new case render failed for game #{id}: #{e.class}: #{e.message}"
        raise NewCaseRenderFailed, 'The new case could not be set up. Your game has not changed.'
      end
    end

    # The old copy's imported values and records win for every import both copies declare; an import
    # only the fresh copy declares keeps the value resolve_imported_globals just looked up.
    def keep_imported_globals!(old_data)
      old_record = old_data.is_a?(Hash) ? old_data['importedGlobals'] : nil
      record = scenario_data['importedGlobals']
      return unless old_record.is_a?(Hash) && record.is_a?(Hash)

      old_globals = old_data['globalVariables'].is_a?(Hash) ? old_data['globalVariables'] : {}
      globals = scenario_data['globalVariables'] ||= {}
      record.each_key do |name|
        next unless old_record.key?(name) && old_globals.key?(name)

        globals[name] = old_globals[name]
        record[name] = old_record[name]
      end
    end

    # Per-object memos read from scenario_data (the solution among them). A new case replaces
    # scenario_data on this same object, so none may answer from the old copy.
    SCENARIO_MEMO_IVARS = %i[
      @account_only_ids_memo @authored_capture_secrets @carriable_object_index @carried_step_chains
      @carried_step_ids @collect_reads_cache @declared_grants @deduction_truth @hard_access_capture_values
      @held_item_global_sources @key_pins_index @lock_referenced_object_ids @needs_npc_ids
      @npc_story_delta_rules @npc_story_scenario @reach_cache @scenario_room_ids @second_step_ids
      @secret_sources @step_object_homes @usb_habit_stick_ids @wifi_psks @wifi_text_sources
    ].freeze

    def forget_scenario_memos!
      SCENARIO_MEMO_IVARS.each { |iv| remove_instance_variable(iv) if instance_variable_defined?(iv) }
    end
    private :reset_with_new_case!, :rerender_for_new_case!, :keep_imported_globals!, :forget_scenario_memos!

    # Today's Start over: clear the run, keep the case.
    def clear_run_state!(run_ids:)
      # unlockedAvatars: a reset must not take back avatars a completed run earned.
      # storySnapshot: the last finished run's choices, which later missions
      # import (CarryOver). A concluded game from before snapshots existed gets
      # one now, from the globals about to be wiped.
      write_story_snapshot if mission_concluded_at.present? && !player_state.key?(CarryOver::SNAPSHOT_KEY)
      preserved_keys = %w[vm_set_id vm_ips flags_by_vm standalone_flags] +
                       [AvatarUnlocks::STATE_KEY, CarryOver::SNAPSHOT_KEY, PlayerRoles::ROLE_STATE_KEY,
                        TechniqueHints::CHOICE_KEY, TechniqueHints::HISTORY_KEY, StartScreens::DIFFICULTY_KEY]
      new_state = player_state.slice(*preserved_keys)
      # The column survives the reset, the run does not: mark the restart.
      new_state[RUN_RESTARTED_KEY] = true if mission_concluded_at.present?
      new_state[RUN_ID_KEY] = SecureRandom.hex(8) if run_ids
      self.player_state = new_state
      initialize_player_state
      self.tasks_completed = 0
      self.objectives_completed = 0
      # 0 in the default mode, as before (the counts were just zeroed). In the
      # partial_then_complete and completion modes a concluded game keeps 100,
      # because a Restart never clears mission_concluded_at.
      self.score = calculate_task_score.round
      save!
    end
    private :clear_run_state!

    # Room management
    def unlock_room!(room_id)
      player_state['unlockedRooms'] ||= []
      player_state['unlockedRooms'] << room_id unless player_state['unlockedRooms'].include?(room_id)
      # Second step (S8c): an open door no longer waits on an NPC's step grant
      clear_npc_step_grant!(room_id)
      save!
    end

    def room_unlocked?(room_id)
      player_state['unlockedRooms']&.include?(room_id) || start_room?(room_id)
    end

    def start_room?(room_id)
      scenario_data['startRoom'] == room_id
    end

    # The room an awareness episode is played in (social.awarenessEpisode.world.room).
    # The episode runner moves the learner there with window.loadRoom, so the room
    # endpoint must serve it without a key. Only that one declared room qualifies;
    # no other room or scenario is affected.
    def awareness_world_room?(room_id)
      return false if room_id.blank?
      social = scenario_data.is_a?(Hash) ? scenario_data['social'] : nil
      episode = social.is_a?(Hash) ? social['awarenessEpisode'] : nil
      world = episode.is_a?(Hash) ? episode['world'] : nil
      world.is_a?(Hash) && world['room'].is_a?(String) && world['room'] == room_id
    end

    # Gated-door tailgating (GATED_DOOR_SERVER_CHECK_PLAN.md §3). A room an NPC route
    # opened for the player's slip-in but which the player has not yet earned. Kept apart
    # from unlockedRooms: the player may stand in a route room, but its contents stay gated
    # (§3.6) until the pass is earned. Server-written only; never part of the client sync
    # payload (SYNC SIZE §9). Defaults to [] on first read.
    def npc_route_rooms
      list = player_state.is_a?(Hash) ? player_state['npcRouteRooms'] : nil
      list.is_a?(Array) ? list : []
    end

    def in_npc_route_room?(room_id)
      return false if room_id.blank?
      npc_route_rooms.include?(room_id)
    end

    # Record a route room for the player's slip-in, keeping it out of unlockedRooms.
    def record_npc_route_room!(room_id)
      return if room_id.blank?
      player_state['npcRouteRooms'] ||= []
      player_state['npcRouteRooms'] << room_id unless player_state['npcRouteRooms'].include?(room_id)
      save!
    end

    # True when `name` is a global a client sync_state cannot write: a worn-costume global,
    # an imported global, a server-credit global (creditOnPass, §3.4), or a named server-owned
    # global. The same union the viaPass check uses (§3.3a).
    def server_owned_global_name?(name)
      return false if name.blank?
      client_unwritable_global_names.include?(name.to_s)
    end

    # The one list of globals a client cannot write: used by merge_global_variables! (sync), the
    # S6 setGlobal guard and server_owned_global_name? (viaPass), so they cannot drift. Public so the
    # validator drift test (test/unit/server_evidence_drift_test.rb) compares the validator's
    # scenario_server_owned_globals with this real set.
    def client_unwritable_global_names
      imported_global_names + wearable_read_only_globals + # worn globals and pp_disguise
        server_credit_global_names +
        server_deduction_global_names + # P10-S2: the case's server-written globals (deduction plan §4.4)
        server_doom_global_names + # doom bar: the level, its thresholds' globals and set_global keys ([] without it)
        server_lure_global_names + # LJ-B: a serverJudge lure's landed global (readable by the client, writable only by the server)
        deduction_earned_fade_global_names + # P10-S: an earned cell cannot be faded; [] without a case
        server_helpdesk_burn_global_names + # a desk's onFailGlobal: set by the server when its tries are used up; [] without one
        server_reset_mail_global_names + # personal quests (slice 2): a desk reset's found-mailbox global; [] without one
        held_item_global_names + # EH1: heldItemGlobals, written only from the server's inventory
        carried_record_global_names + # EH1 9A: carriedRecord, written only before a story snapshot
        server_role_global_names + # EH1 roles: player_role, set only by the role pick; [] without playerRoles
        server_tide_global_names + # T5: every tide event's due and cost, dealt or not; [] without tide events
        self.class::SERVER_OWNED_GLOBAL_NAMES
    end

    # --- Server writes the client has not seen (tailgate sync) ---
    #
    # A server-side credit inside sync_state or the door unlock (creditOnPass, a task's
    # onComplete.setGlobal on a server completion) writes globals and completes tasks that the
    # client would otherwise learn only on a reload. Each write is noted here and the answer to
    # that same request carries it back (serverGlobals / serverCompletedTasks). The record is an
    # instance variable on this in-memory row: never stored in player_state, so it never grows or
    # rides a later sync, and the next request's fresh load starts with it empty.
    def server_write_record
      @server_write_record ||= { globals: [], tasks: [], skipped: [], concluded: nil }
    end

    def record_server_global_writes(names)
      list = server_write_record[:globals]
      names.each { |name| list << name.to_s unless list.include?(name.to_s) }
    end

    def record_server_completed_task(task_id)
      list = server_write_record[:tasks]
      list << task_id.to_s unless list.include?(task_id.to_s)
    end

    # Tasks a server completion closed through skipsOnComplete (E-A1): the answer carries them beside
    # serverCompletedTasks, so the browser marks them skipped before it runs the completion.
    def record_server_skipped_tasks(ids)
      list = server_write_record[:skipped] ||= []
      Array(ids).each { |id| list << id.to_s unless list.include?(id.to_s) }
    end

    # The task that concluded the mission during this request, if one did
    def record_server_mission_concluded(task_id)
      server_write_record[:concluded] ||= task_id.to_s
    end

    # The rule the bootstrap uses for savedGlobalVariables (games_controller show): every stored
    # global goes to the client except a server-owned one (se_captures, shipped as `captures`).
    #
    # Deliberately NOT the wider server_owned_global_name? (worn, imported and credit globals as
    # well). That one means "the client may not write this"; this one means "the client may not
    # see this". Credit globals such as kp_badge_tailgated are server-written but the client must
    # read them, so tightening this filter to server_owned_global_name? silently breaks every
    # credit (the client never learns it, on a reload or on the sync answer).
    def client_visible_global?(name)
      !self.class::SERVER_OWNED_GLOBAL_NAMES.include?(name.to_s)
    end

    def client_visible_globals(globals)
      return {} unless globals.is_a?(Hash)
      globals.select { |name, _| client_visible_global?(name) }
    end

    # Add this request's server writes to an answer body. Values are read back from
    # player_state, so a name written twice reports its final value and a name the request later
    # deleted is left out. Nothing is added when the server wrote nothing.
    def add_server_writes_to_answer!(body)
      stored = client_visible_globals(player_state.is_a?(Hash) ? player_state['globalVariables'] : nil)
      names = server_write_record[:globals].select { |name| stored.key?(name) }
      body[:serverGlobals] = names.to_h { |name| [name, stored[name]] } if names.any?
      tasks = server_write_record[:tasks]
      body[:serverCompletedTasks] = tasks.dup if tasks.any?
      skipped = server_write_record[:skipped]
      body[:serverSkippedTasks] = skipped.dup if skipped&.any?
      # A credit that concluded the mission: the client runs the ending as it would for its own
      # completion (the task id names the aim whose conclusion screen to show)
      concluded = server_write_record[:concluded]
      body[:serverMissionConcluded] = concluded if concluded
      add_doom_to_answer!(body) # doom bar: the view and effects when this request moved the level
      body
    end

    # True when the scenario defines any rfid_cloner object (presence is enough; §3.1). The
    # runtime split predicate does not trace whether a specific card is reachable from it;
    # the validator (§11) owns the sharper check.
    # Room objects only (BreakEscape::ServerEvidence holds the shared rule).
    def scenario_has_rfid_cloner?
      return false unless scenario_data.is_a?(Hash)

      BreakEscape::ServerEvidence.scenario_has_rfid_cloner?(scenario_data)
    end

    # A gate splits (its NPC route unlock records the room in npcRouteRooms rather than
    # unlockedRooms) only when a provable path into it exists (§3.1). The runtime test is the
    # simplest safe one: the gate's playerMayPassIf is a server-owned global, or the scenario
    # contains an rfid_cloner object at all. It may over-split, but an over-split gate credits
    # nothing it should not (§3.1).
    # A gate splits (its NPC route records the room in npcRouteRooms, not unlockedRooms) when a
    # provable path exists: a server-owned pass global, or an rfid_cloner anywhere in the scenario
    # (no condition on the target room's requires). This is the single source of truth for the
    # split predicate; scripts/validate_scenario.rb (check_gated_door_credit) and
    # scripts/generate_dungeon_graph.rb mirror it exactly (R3 minor 3). Change all three together.
    def gate_splits?(gate)
      BreakEscape::ServerEvidence.gate_splits?(scenario_data, gate, ->(name) { server_owned_global_name?(name) })
    end

    # True when a door into room_id has an ownRoom gate. The server refuses every NPC unlock of such
    # a room (dialogue, event mapping, needs trip or a console forge alike) and records nothing: a
    # forged request cannot be told from a real one. The player earns it by its own lock only.
    def own_room?(room_id)
      return false if room_id.blank? || !scenario_data.is_a?(Hash)

      BreakEscape::ServerEvidence.own_room?(scenario_data, room_id)
    end

    # The gate (with openFor) on the door whose connectedRoom is `room_id`, or nil. Doors live
    # per-room, so the door into a room sits in the adjacent room's doors array.
    # The first matching door wins (BreakEscape::ServerEvidence holds the shared rule).
    def gate_for_connected_room(room_id)
      return nil if room_id.blank? || !scenario_data.is_a?(Hash)

      BreakEscape::ServerEvidence.gate_for_connected_room(scenario_data, room_id)
    end

    # NPC-keyed (§3.1): true when a door into room_id has a gate.openFor naming npc_id and the
    # split condition holds. Selects the method: npc route branch of the unlock action (§3.5).
    def gated_route_room?(npc_id, room_id)
      return false if npc_id.blank? || room_id.blank?
      gate = gate_for_connected_room(room_id)
      return false unless gate
      return false unless Array(gate['openFor']).map(&:to_s).include?(npc_id.to_s)
      gate_splits?(gate)
    end

    # Door-keyed, attempt-independent (§3.1): true when the room's door has a gate.openFor and
    # the split condition holds. Selects the credential branch (§3.3b, Chunk B), where the
    # method: rfid unlock carries attempt: null and the NPC-keyed helper would never match.
    def split_gated_door?(room_id)
      gate = gate_for_connected_room(room_id)
      gate ? gate_splits?(gate) : false
    end

    # The object-action gate predicate (§3.6): true when `target_id` resolves to an object
    # whose room is a served-but-unearned route room (in npcRouteRooms, not in unlockedRooms).
    # An object added at runtime resolves to room_id: nil and is not gated (§3.2, permissive).
    def object_in_unpromoted_route_room?(target_id)
      room_id = login_scope_of(target_id)&.[](:room_id)
      return false if room_id.blank?
      in_npc_route_room?(room_id) &&
        !Array(player_state['unlockedRooms']).include?(room_id)
    end

    # True when `target_id` names an object authored in a locked room the player has not opened
    # (room_reached_durably? is false: not in unlockedRooms, not the start room, not a route room
    # they slipped into, not an awareness world room). /unlock, GET /container and POST /inventory
    # add refuse such an object as they do an invented id, with no PIN pips, letter-case hint,
    # uid_only reason, room name or "not takeable", so a hand-built request cannot probe for
    # hidden objects. Reach is the notion step_room_unreached? uses. Not counted as unreached: a
    # door (callers key on target_type), an object under a sign-in PC, profile or resource (a
    # session judges it: unlock_scope_refused?), an object not found in a room (runtime or
    # NPC-held), and a takeable object the player holds by id, or has dropped in an open room, at
    # or above the target (a give_item copy of a world object authored in another room).
    #
    # TODO(S11): only `locked: true` rooms are covered here. In a mission where
    # `serverChecks.doorReach` (S11) is on, widen this guard to "room not reached" whatever the
    # room's `locked` flag, through room_reached_durably?, so an unlocked room behind a locked one
    # is covered too. Do not widen it globally when S11 merges: with doorReach off, an unlocked
    # room the player has not walked into is still open to an honest remote take or unlock, and
    # guarding it would break that route.
    def object_room_unreached?(target_id)
      info = login_scope_of(target_id)
      return false unless info && info[:scope].nil? && info[:room_id].present?

      objects_in_unreached_room?(info[:room_id], Array(info[:path]) + [info[:object]])
    end

    # True when `room_id` is a locked room the player has not reached and nothing in `chain` (an
    # object and the containers above it, outermost first) is held or dropped within reach. The
    # room half of object_room_unreached?, for a caller that already knows the room (POST
    # /inventory add names the room its lookup found the item in).
    def objects_in_unreached_room?(room_id, chain)
      return false if room_id.blank?

      room = room_data(room_id)
      return false unless room.is_a?(Hash) && room['locked']
      return false if room_reached_durably?(room_id)

      Array(chain).none? { |o| object_held_or_dropped_in_reach?(o) }
    end

    # The player holds this scenario object (an unforged inventory copy of the same type and id),
    # or a dropped copy of it lies in a room they have opened. Only a takeable object can be held
    # or dropped, and only an id match counts: ItemIdentity.held_in? falls back to type and name,
    # which would let a held "Work Phone" stand for a different, id-less "Work Phone" in a room
    # the player has not opened.
    def object_held_or_dropped_in_reach?(obj)
      return false unless obj.is_a?(Hash) && obj['takeable'] == true

      id = obj['id']
      return false unless id.is_a?(String) && !id.empty?

      held = Array(player_state['inventory']).any? do |i|
        i.is_a?(Hash) && !BreakEscape::ItemIdentity.client_forged?(i) && i['type'] == obj['type'] && i['id'] == id
      end
      return true if held

      (player_state['room_states'] || {}).any? do |room_id, rs|
        next false unless rs.is_a?(Hash) && room_unlocked?(room_id)

        Array(rs['objects_added']).any? do |o|
          o.is_a?(Hash) && o['id'] == id && !BreakEscape::ItemIdentity.client_forged?(o)
        end
      end
    end

    # True when this object, or anything nested in its contents, is an rfid_cloner.
    def object_subtree_rfid_cloner?(obj)
      BreakEscape::ServerEvidence.object_subtree_rfid_cloner?(obj)
    end

    # --- Gated-door credit, server-owned (GATED_DOOR_SERVER_CHECK_PLAN.md §3.3, §3.4) ---

    # The distinct global names any gate credits through creditOnPass.*.setGlobal (§3.4). Derived
    # once from the scenario and memoised in player_state, as worn_global_names does, so the read
    # path never saves. sync_state loads the narrow row without scenario_data, so that is read on
    # its own there. Unioned into the read-only list in merge_global_variables! and into
    # server_owned_global_name?, so a client sync_state can never write one.
    def server_credit_global_names
      return [] unless player_state.is_a?(Hash)

      names = player_state['serverCreditGlobals']
      return names.grep(String) if names.is_a?(Array)

      # Memo absent. Derive only when scenario_data is already loaded in-request (game creation,
      # show, the credit paths that call ensure_scenario_data_loaded! first); never read it here.
      # An ordinary sync runs on the narrow SYNC_STATE_COLUMNS row, so reading scenario_data would
      # reload the whole blob on every sync (the sync-deltas / SYNC SIZE rule forbids it). The memo
      # is seeded at creation (initialize_player_state), so a game created by this code always has
      # it. An absent memo therefore means a game stored before this change, whose scenario snapshot
      # predates creditOnPass and so credits no global at all; [] is correct and the safe direction
      # (a client cannot write a credit global that does not exist for this game).
      return [] unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash)
      player_state['serverCreditGlobals'] = self.class.credit_global_names_in(scenario_data)
    end

    # Walk every door gate's creditOnPass block and collect the setGlobal names, sorted/unique.
    def self.credit_global_names_in(data)
      return [] unless data.is_a?(Hash)
      rooms = data['rooms']
      return [] unless rooms.is_a?(Hash)

      names = []
      rooms.each_value do |room|
        next unless room.is_a?(Hash) && room['doors'].is_a?(Array)
        room['doors'].each do |door|
          credit = door.is_a?(Hash) && door['gate'].is_a?(Hash) ? door['gate']['creditOnPass'] : nil
          next unless credit.is_a?(Hash)
          credit.each_value do |block|
            set = block.is_a?(Hash) ? block['setGlobal'] : nil
            names.concat(set.keys.map(&:to_s)) if set.is_a?(Hash)
          end
        end
      end
      names.uniq.sort
    end

    # The task ids any gate credits through creditOnPass.*.completeTask (§7). A task in this set
    # is server-completed only: complete_task! refuses it unless called with trusted: true, and
    # skip_task! refuses it outright, so a tampered client cannot forge the objective tick that
    # the server-checked passage is meant to earn. Derived once and memoised in player_state as
    # server_credit_global_names does, so the read path never saves; sync_state loads the narrow
    # row without scenario_data, so that is read on its own there.
    def server_completed_only_task_ids
      return [] unless player_state.is_a?(Hash)

      ids = player_state['serverCompletedOnly']
      return ids.grep(String) if ids.is_a?(Array)

      # Same rule as server_credit_global_names: derive only when scenario_data is already loaded,
      # never read it on the narrow sync row. Seeded at creation; an absent memo is a pre-change
      # game whose snapshot predates creditOnPass, so no task is server-completed-only and [] is the
      # safe default (complete_task!/skip_task! then impose no extra server-completed-only guard,
      # matching that game's scenario, which has no such tasks).
      return [] unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash)
      player_state['serverCompletedOnly'] = self.class.completed_only_task_ids_in(scenario_data)
    end

    # Walk every door gate's creditOnPass block and collect the completeTask ids, sorted/unique.
    def self.completed_only_task_ids_in(data)
      return [] unless data.is_a?(Hash)
      rooms = data['rooms']
      return [] unless rooms.is_a?(Hash)

      ids = []
      rooms.each_value do |room|
        next unless room.is_a?(Hash) && room['doors'].is_a?(Array)
        room['doors'].each do |door|
          credit = door.is_a?(Hash) && door['gate'].is_a?(Hash) ? door['gate']['creditOnPass'] : nil
          next unless credit.is_a?(Hash)
          credit.each_value do |block|
            task = block.is_a?(Hash) ? block['completeTask'] : nil
            ids << task.to_s if task.present?
          end
        end
      end
      # P10-S2: a case's solved task and deduction complete_task targets (deduction plan §5.14)
      ids.concat(deduction_task_ids_in(data))
      ids.concat(doom_task_ids_in(data)) # doom bar: a threshold's complete_task targets ([] without it)
      ids.uniq.sort
    end

    # Make the record whole for a credit about to fire on the sync path, which loads the narrow
    # SYNC_STATE_COLUMNS (§3.3a). The viaPass credit runs the whole complete_task! tree, which
    # reads scenario_data and reads/writes the stat columns (tasks_completed, score,
    # mission_concluded_at) and whose save! validates mission and status, none of which are on the
    # narrow row. Load every column the row is missing except player_state (the in-flight sync
    # merge, which a reload would clobber) in one query, set each on the record and clear its dirty
    # state, so the follow-up save! writes only the columns the credit genuinely changed
    # (player_state and the stats) and never rewrites the large, unchanged scenario_data column.
    # A no-op on a full load (the unlock/credential path), where nothing is missing.
    def ensure_scenario_data_loaded!
      missing = self.class.column_names.reject { |c| c == 'player_state' || has_attribute?(c) }
      return if missing.empty?

      values = self.class.where(id: id).pick(*missing)
      values = [values] if missing.size == 1
      missing.each_with_index do |col, i|
        write_attribute(col, values[i])
        clear_attribute_change(col)
      end
      nil
    end

    # Apply a gate's creditOnPass block for the path that passed (§3.4): set its globals through
    # write_server_globals! (bypassing the sync read-only check, the teeth) and complete its task.
    # Returns true when a block existed and was applied.
    def apply_credit_on_pass!(room_id, path_key)
      gate = gate_for_connected_room(room_id)
      return false unless gate.is_a?(Hash)
      credit = gate['creditOnPass']
      return false unless credit.is_a?(Hash)
      block = credit[path_key.to_s]
      return false unless block.is_a?(Hash)

      set_globals = block['setGlobal']
      write_server_globals!(set_globals) if set_globals.is_a?(Hash) && set_globals.any?

      task_id = block['completeTask']
      # trusted: the server itself is crediting a server-completed-only task (§7); the
      # complete_task! guard would otherwise refuse it as a client forge.
      complete_task!(task_id, trusted: true) if task_id.present?
      true
    end

    # Promote a route room to earned (§3.3): unlock it, remove it from npcRouteRooms (keep the two
    # lists disjoint, or "in npcRouteRooms means unearned" misfires after promotion), and apply the
    # path's creditOnPass. Callers gate on !room_unlocked?, so a room earned by one path is never
    # re-credited by the other. Saves (unlock_room! and complete_task! each save; the final save!
    # here covers a credit block that sets a global but completes no task).
    def promote_route_room!(room_id, path_key)
      unlock_room!(room_id)
      remove_npc_route_room!(room_id)
      apply_credit_on_pass!(room_id, path_key)
      save! if changed?
      true
    end

    def remove_npc_route_room!(room_id)
      list = player_state['npcRouteRooms']
      return unless list.is_a?(Array) && list.include?(room_id)
      list.delete(room_id)
    end

    # viaPass credit on the currentRoom sync (§3.3a). The cheap player_state gate runs first, so a
    # sync whose currentRoom is not a served-but-unearned route room reads no scenario. Only once
    # that holds is scenario_data loaded (dirty cleared, so no scenario_data write) to read the
    # gate: promote only when the gate's playerMayPassIf is a server-owned global and true. On a
    # fail (the honest no-vest slip-in) nothing is credited and the room stays a route room.
    def credit_via_pass_on_sync!(room_id)
      return false if room_id.blank?
      # Cheap player_state gate first (no scenario read, so the common sync pays nothing): a route
      # room is never the start room, so unlockedRooms membership is the only "already earned" test
      # needed here, and room_unlocked? -> start_room? would raise on the narrow sync row.
      return false unless in_npc_route_room?(room_id) &&
                          !Array(player_state['unlockedRooms']).include?(room_id)

      ensure_scenario_data_loaded!
      gate = gate_for_connected_room(room_id)
      return false unless gate.is_a?(Hash)

      pass_global = gate['playerMayPassIf']
      return false unless pass_global.present? && server_owned_global_name?(pass_global)
      # Truthy as the client counts it: a server-written count of 0 (deduction_wrong_calls) is no pass
      return false if [nil, false, 0, ''].include?(global_variable_value(pass_global))

      promote_route_room!(room_id, 'viaPass')
    end

    # viaCredential credit in the unlock door branch (§3.3b). Credited only when the server
    # possession check passes: a held keycard or a live clone whose id is in the door's requires
    # (rfid), or a held key (key). validate_unlock already refused a non-holder, so this re-asserts
    # the same server result at the credit site, never a client-sent boolean. Callers pass the room
    # unlocked by serve_opened_room and gate on it not having been unlocked before; this removes it
    # from npcRouteRooms (closing the Chunk A dual-list interim) and applies the viaCredential block.
    def credit_via_credential!(room_id, method, card_ids)
      return false if room_id.blank?

      lock = room_data(room_id)
      return false unless lock.is_a?(Hash)

      passes = case method.to_s
      when 'rfid' then rfid_lock_passes?(lock, card_ids)
      when 'key'  then lock['requires'].present? && has_key_in_inventory?(lock['requires'])
      else false
      end
      return false unless passes

      remove_npc_route_room!(room_id)
      applied = apply_credit_on_pass!(room_id, 'viaCredential')
      save! if changed?
      applied
    end

    # True when the server's durable record shows the player has legitimately
    # reached this room (plan section 8). A room becomes a member of one of these
    # lists only through a server-checked route the avatar cannot skip, so the
    # union passes every player who honestly entered and refuses only a forge:
    # - unlockedRooms (via room_unlocked?): added by a server-checked door unlock
    #   before the avatar can cross, and monotonic (never shrinks on leaving).
    # - startRoom (via room_unlocked?) and an awareness world room: open from the
    #   start.
    # - npcRouteRooms: a room an NPC route opened for a legitimate slip-in. The
    #   list is server-written only.
    # - currentRoom (last synced): a soft, defensive disjunct. The sync guard only
    #   ever sets the saved currentRoom to a room already in one of the durable
    #   lists, so it adds no coverage of its own; the durable terms carry the check.
    # Room entry is low-stakes control flow, so this is a server sanity check, not
    # a hard secret gate (cheat policy).
    def player_reached_room?(room_id)
      return false if room_id.blank?
      return true if room_reached_durably?(room_id)
      player_state['currentRoom'] == room_id
    end

    # The durable half of player_reached_room?: unlockedRooms, the start room, an awareness world
    # room and an NPC route room, all written by the server only. Object reach (the S4b
    # unreached-room guard, step_room_unreached?) uses this rather than player_reached_room?
    # because currentRoom is written by sync_state; the sync guard keeps it inside these same
    # lists, so leaving it out loses no honest player, and one notion of reach keeps the three
    # checks from drifting. clone_source_keycard keeps its own rule (an open room, or an unlocked
    # one): a route room's objects stay gated there by the §3.6 refusal, which this would bypass.
    def room_reached_durably?(room_id)
      return false if room_id.blank?

      room_unlocked?(room_id) || awareness_world_room?(room_id) || in_npc_route_room?(room_id)
    end

    # The player has earned this room: unlocked (room_unlocked? also covers the start room) or the
    # awareness world room. npcRouteRooms are excluded: a route room is served so an NPC can walk
    # through it, and object actions there are refused until it is promoted (GATED_DOOR §3.6).
    def room_earned?(room_id)
      return false if room_id.blank?

      room_unlocked?(room_id) || awareness_world_room?(room_id)
    end

    # The rooms on the other side of room_id's doors: every room it names in its connections and
    # every room that names it (a connection may be declared on one side only).
    def neighbour_room_ids(room_id)
      rooms = scenario_data.is_a?(Hash) ? scenario_data['rooms'] : nil
      return [] unless rooms.is_a?(Hash) && room_id.present?

      exits = ->(room) { room.is_a?(Hash) && room['connections'].is_a?(Hash) ? room['connections'].values.flat_map { |v| Array(v) }.map(&:to_s) : [] }
      named = exits.call(rooms[room_id])
      naming = rooms.select { |id, room| id != room_id && exits.call(room).include?(room_id) }.keys
      (named + naming).uniq - [room_id]
    end

    # Room preload (docs: ROOM_PRELOAD_PLAN 3.1, R3 M1 and m6). True when a read-only preview of
    # this room may be served: the scenario opted in (`roomPreload: true`, or `override` for a
    # non-production ?preload=1 proof, passed by the controller), the room exists, has no
    # secondStep (unless already reached), and a walk reaches a room the player has reached durably. Pure and derived on
    # every call; nothing is stored. A room already reached is previewable (a preload must not
    # record encounters, which the normal GET would).
    #
    # The walk steps from a room Y to a neighbour X only when the edge X -> Y is a preview edge,
    # meaning Y is open, has no secondStep, and no gate on the door from X toward Y secures Y.
    # Starting at the target and stepping outward, this asks "could a reached room preview this
    # one?". A gate on a door of either room of the edge blocks it, so in the lodge neither the
    # porch from the foyer nor the foyer from the porch previews.
    def previewable_room?(room_id, override: false)
      return false unless room_preload_enabled?(override)
      return false unless room_id.is_a?(String) && room_data(room_id).is_a?(Hash)
      return true if room_reached_durably?(room_id)
      return false if room_second_step?(room_id)

      seen = Set[room_id]
      queue = [room_id]
      until queue.empty?
        current = queue.shift
        neighbour_room_ids(current).each do |other|
          next if seen.include?(other)
          next unless room_data(other).is_a?(Hash)
          # The edge other -> current: `current` must be open, without a second step, and not
          # secured by a gate on the door from `other` into it.
          next unless preview_edge?(other, current)

          return true if room_reached_durably?(other)

          seen << other
          queue << other
        end
      end
      false
    end

    # Outdoor doorways (outdoorLoadAhead): the area behind a plain doorway between two outdoor rooms
    # may be previewed from the side the player has reached. One doorway only, never through a lock,
    # second step, gate, or (until unlocked) a person or story condition. Pure, like the walk above.
    def outdoor_doorway_previewable?(room_id)
      return false unless scenario_data.is_a?(Hash) && scenario_data['outdoorLoadAhead'] == true
      return false unless room_id.is_a?(String) && outdoor_room?(room_id)
      return false if room_second_step?(room_id)

      unless room_unlocked?(room_id)
        room = room_data(room_id)
        return false if room['locked'] || room.key?('npcUnlockRequires') || room.key?('access')
      end
      return true if room_reached_durably?(room_id)

      neighbour_room_ids(room_id).any? do |near|
        room_reached_durably?(near) && outdoor_room?(near) &&
          !edge_door_gated?(near, room_id) && !edge_door_gated?(room_id, near)
      end
    end

    # True for a room with at least one open side (systems/outdoor-rooms.js openSidesOf).
    def outdoor_room?(room_id)
      room = room_data(room_id)
      outdoor = room.is_a?(Hash) ? room['outdoor'] : nil
      sides = outdoor.is_a?(Hash) ? outdoor['openSides'] : nil
      sides.is_a?(Array) && (sides & %w[north south east west]).any?
    end

    def room_preload_enabled?(override = false)
      return true if override && !Rails.env.production?

      scenario_data.is_a?(Hash) && scenario_data['roomPreload'] == true
    end

    # A preview edge from `from_id` to `to_id`: `to_id` is open and has no second step, and no gate
    # object on a door of `from_id` leading into `to_id` secures it.
    def preview_edge?(from_id, to_id)
      to = room_data(to_id)
      return false unless to.is_a?(Hash)
      return false if room_second_step?(to_id)
      return false if to['locked'] && !room_unlocked?(to_id) && !awareness_world_room?(to_id) && !in_npc_route_room?(to_id)

      # A gate declared on either room's door of the edge blocks it (the gate may sit on the far
      # room's door: eh_lodge's foyer door to the porch).
      !edge_door_gated?(from_id, to_id) && !edge_door_gated?(to_id, from_id)
    end

    # True when a door of `room_id` leading to `other_id` carries a gate object. Any gate object
    # counts, even one with an empty openFor (gate_for_connected_room would skip it).
    def edge_door_gated?(room_id, other_id)
      room = room_data(room_id)
      doors = room.is_a?(Hash) && room['doors'].is_a?(Array) ? room['doors'] : []
      doors.any? do |door|
        door.is_a?(Hash) && door['connectedRoom'] == other_id && door['gate'].is_a?(Hash)
      end
    end

    def room_second_step?(room_id)
      room_data(room_id)&.[]('secondStep').present?
    end

    # Lockless door reach (gap D, the door half for a room with no lock). validate_unlock grants a
    # door whose room has no lock whatever the method, and serving it adds the room to unlockedRooms
    # and marks its NPCs met, so one hand-built POST used to open any such room on the map. True when
    # a POST /unlock for this door must be refused: the room has no lock, the player has not reached
    # it, no room next to it is reached (room_reached_durably?: unlockedRooms, the start room, an NPC
    # route room, the awareness world room), and the request is not an NPC opening it under its own
    # permission (an unlockDoor mapping or `unlockable`, the same check a locked door makes).
    #
    # Honest play is never refused: the client sends this POST only for a door sprite, and a door
    # sprite exists only in a loaded room. GET /room serves only a reached room, so the room the
    # player (or an NPC opening a doorway, openRoomForNpc) stands in is reached on the server. A
    # locked door keeps its own checks (S11 in SERVER_TRUST_FIX_PLAN.md would add reach there too).
    def lockless_door_unreachable?(room_id, method, attempt)
      room = room_data(room_id)
      return false unless room.is_a?(Hash) && !room['locked']
      return false if room_reached_durably?(room_id)
      return false if method.to_s == 'npc' && attempt.is_a?(String) &&
                      (npc_mapping_unlocks_door?(attempt, room_id) || validate_npc_unlock(attempt, room_id))

      neighbour_room_ids(room_id).none? { |id| room_reached_durably?(id) }
    end

    # True when a sync_state request may set the saved currentRoom to this room. The acceptance set
    # mirrors player_reached_room? minus its own circular currentRoom disjunct: the player
    # legitimately occupies the room, so saving it is not a forge. A room outside this set is a
    # forge and the sync refuses it (GATED_DOOR §3.3a). The three cheap player_state checks come
    # first, so an ordinary sync into an unlocked room (the start room included, since unlockedRooms
    # is seeded with it) reads no scenario. The scenario is loaded only when they all miss, to admit
    # the awareness world room, which enterWorld (public/.../utils/world-play.js) places the player
    # in without a door unlock, so it is never in unlockedRooms; before this method existed that was
    # a genuine room the player stood in yet the guard would have 403'd once currentRoom began to
    # sync. Runs on the narrow sync row (SYNC_STATE_COLUMNS), so it loads scenario_data lazily.
    def may_sync_current_room?(room_id)
      return false if room_id.blank?
      return true if Array(player_state['unlockedRooms']).include?(room_id)
      return true if in_npc_route_room?(room_id)
      ensure_scenario_data_loaded!
      return true if start_room?(room_id)
      awareness_world_room?(room_id)
    end

    # Stored-game soft-lock migration (GATED_DOOR_SERVER_CHECK_PLAN.md §10). A game saved before this
    # work may have a split gate's room already in unlockedRooms (Len's route ran) but no credit set,
    # because the player had not yet worn the hi-vis or cloned a badge when the client still wrote the
    # credit. After deploy the client credit writers are gone and promotion runs only for a room in
    # npcRouteRooms, so such a room would be stuck unlocked-but-uncredited and its credited task
    # (tailgate_in) could never complete. One-shot fix: move each soft-locked split room back into
    # npcRouteRooms so the earn check re-runs on the next entry (viaPass on the currentRoom sync, or
    # viaCredential on an rfid unlock). A room whose credit is already earned stays in unlockedRooms,
    # untouched. Runs only on a full load (scenario_data present), pinned to the game show action (§10),
    # never the narrow sync row, and before any auto-unlock that reads unlockedRooms.
    #
    # show is a read-only action that must not routinely pay a row lock. So this scans lock-free first
    # (any_soft_locked_route_room?) and returns without a write for every game with nothing stuck (the
    # common case). Only when a genuinely soft-locked stored game is found does it take its own row lock,
    # re-check under it (a concurrent earn may have promoted the room meanwhile), demote and stamp
    # routeRoomsMigrated once. The flag short-circuits later loads of a game that was migrated.
    def migrate_soft_locked_route_rooms!
      return unless player_state.is_a?(Hash)
      return if player_state['routeRoomsMigrated']
      return unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash)
      return unless any_soft_locked_route_room?

      # The lock-free scan derives and memoises serverCreditGlobals into player_state as a read-path
      # side effect (as worn_global_names does); with_lock refuses a record with unpersisted changes,
      # so discard that transient dirty state. with_lock reloads the row under the lock and re-derives
      # it, so nothing is lost. show has no other pending player_state write at this point.
      clear_attribute_change('player_state')

      with_lock do
        # next, not return: leave the block normally on the concurrent-migrate race (R3
        # observation) so the lock/transaction closes cleanly rather than unwinding through a
        # non-local return. No mutation has happened yet, so the empty transaction is a no-op.
        next if player_state['routeRoomsMigrated']

        unlocked = player_state['unlockedRooms']
        unlocked = [] unless unlocked.is_a?(Array)

        split_gated_room_ids.each do |room_id|
          next unless unlocked.include?(room_id)
          gate = gate_for_connected_room(room_id)
          next unless gate.is_a?(Hash)
          credit = gate['creditOnPass']
          next unless credit.is_a?(Hash)
          next unless route_room_soft_locked?(credit)

          unlocked.delete(room_id)
          player_state['npcRouteRooms'] ||= []
          player_state['npcRouteRooms'] << room_id unless player_state['npcRouteRooms'].include?(room_id)
        end

        player_state['unlockedRooms'] = unlocked
        player_state['routeRoomsMigrated'] = true
        save!
      end
    end

    # Read-only (no lock, no write): true when a split gated room is in unlockedRooms and still
    # soft-locked, so the migration has demotion work to do. The gate that keeps show lock-free.
    def any_soft_locked_route_room?
      unlocked = Array(player_state['unlockedRooms'])
      split_gated_room_ids.any? do |room_id|
        next false unless unlocked.include?(room_id)
        gate = gate_for_connected_room(room_id)
        credit = gate.is_a?(Hash) ? gate['creditOnPass'] : nil
        credit.is_a?(Hash) && route_room_soft_locked?(credit)
      end
    end

    # The connectedRoom id of every door whose gate has an openFor and splits (§3.1). Doors live in the
    # adjacent room's doors array, so this walks all rooms. Used by the soft-lock migration (§10).
    def split_gated_room_ids
      return [] unless scenario_data.is_a?(Hash)
      rooms = scenario_data['rooms']
      return [] unless rooms.is_a?(Hash)

      ids = []
      rooms.each_value do |room|
        next unless room.is_a?(Hash) && room['doors'].is_a?(Array)
        room['doors'].each do |door|
          next unless door.is_a?(Hash)
          gate = door['gate']
          next unless gate.is_a?(Hash) && gate['openFor'].present?
          room_id = door['connectedRoom']
          next if room_id.blank?
          ids << room_id if gate_splits?(gate)
        end
      end
      ids.uniq
    end

    # True when a split gated room is soft-locked: every creditOnPass global is still false/unset and
    # every credited task is still incomplete, so the player had not earned the pass when the room was
    # unlocked (§10). A single truthy credit global or completed credited task means the pass was earned,
    # so the room is left in unlockedRooms.
    def route_room_soft_locked?(credit)
      globals = player_state['globalVariables']
      globals = {} unless globals.is_a?(Hash)

      credit.each_value do |block|
        next unless block.is_a?(Hash)
        set = block['setGlobal']
        if set.is_a?(Hash)
          set.each_key { |name| return false if globals[name.to_s] }
        end
        task_id = block['completeTask']
        return false if task_id.present? && task_status(task_id) == 'completed'
      end
      true
    end

    # Object management
    def unlock_object!(object_id)
      # Second step (S8c): only record_step_open! writes a gated object's id
      if second_step_ids.include?(object_id.to_s)
        Rails.logger.warn "[BreakEscape] unlock_object! refused for gated object #{object_id}: only record_step_open! writes it"
        return
      end
      player_state['unlockedObjects'] ||= []
      player_state['unlockedObjects'] << object_id unless player_state['unlockedObjects'].include?(object_id)
      save!
    end

    def object_unlocked?(object_id)
      player_state['unlockedObjects']&.include?(object_id)
    end

    # Inventory management
    # True when the player already holds this item (by id, or by type and name
    # when either side has no id). The match add_inventory_item! dedupes on.
    def inventory_includes?(item)
      return false if item.blank?

      (player_state['inventory'] || []).any? do |existing_item|
        next false unless existing_item.is_a?(Hash)
        # Opt-in (scenario data): any held item of this type counts, whatever its id
        next true if item['onePerType'] == true && existing_item['type'] == item['type']

        # Match by ID if both have IDs
        if item['id'].present? && existing_item['id'].present?
          existing_item['id'] == item['id']
        else
          # Match by type and name as fallback
          same_type_and_name?(existing_item, item)
        end
      end
    end

    # The type-and-name rule shared by inventory_includes? and remove_inventory_item!.
    def same_type_and_name?(held, requested)
      held['type'] == requested['type'] && held['name'] == requested['name']
    end
    private :same_type_and_name?

    # True when any held item is a notepad, whatever name or id an old client-built copy carries.
    def notepad_held?
      Array(player_state['inventory']).any? { |i| i.is_a?(Hash) && i['type'] == BreakEscape::DeclaredGrants::NOTEPAD_TYPE }
    end

    def add_inventory_item!(item, fact_source: false)
      player_state['inventory'] ||= []

      # `credential` is a forgeable field (stripped from every client contribution and
      # by both client filters), so a stored take never carries it. Re-stamp it here
      # from the scenario's own definition, matched by type and id, so the keyring's
      # `held` proof can match. A client-supplied value is never trusted (K1 live fix).
      restamp_item_credential!(item)

      # Check if item already exists in inventory (by id or combination of type and name)
      item_exists = inventory_includes?(item)

      unless item_exists
        player_state['inventory'] << item
        # Collect tasks: remember the take in the server-only list, before the save below (no extra write).
        # A take never creates objectivesState (the has_progress? and give-adds-no-key rules); the item
        # is recorded when it leaves the inventory instead, see remove_inventory_item!
        record_collected_item!(item, create_state: false)
        # S7: facts the stored copy reveals (a take or a server-given item), before the save below
        stamp_item_facts!(item) if fact_source
        # q35: an NPC's Friendface phone reaching the inventory is taken for good (review R1 m2)
        note_friendface_phone_taken!(item)
        sync_held_item_globals!
        save!
      else
        Rails.logger.info "[BreakEscape] Item already in inventory, skipping: #{item['type']} / #{item['name']}"
      end
    end

    # Re-stamp a stored inventory item's `credential` from the scenario's own definition
    # (CredentialModel.item_definition, matched by type and id), never from the client.
    # `credential` is forgeable, so any client-supplied value is dropped first; the
    # authored value is restored only when the definition is the scenario's own item of
    # the same type. Stamps onto the same level the keyring `held` proof reads
    # (`inv['scenarioData'] || inv`). Without this, both client filters strip `credential`
    # on the way out and the client posts the item back without it, so the `held` proof
    # could never match through the real request path (K1 live fix).
    def restamp_item_credential!(item)
      return unless item.is_a?(Hash)

      data = item['scenarioData'].is_a?(Hash) ? item['scenarioData'] : item
      # Drop any client-supplied value up front (forgeable field). K4: the display-only `connect`
      # marker is recomputed on every serve, so a stored copy never keeps one.
      data.delete('credential')
      data.delete('connect')

      # The notepad and decor cups are client-built (no scenario lookup), so their id is
      # client-chosen: never stamp a credential on them (R3 m1; the validator also errors).
      return if BreakEscape::DeclaredGrants::ALWAYS_ALLOWED.include?(data['type'].to_s)
      return if BreakEscape::DeclaredGrants::DECOR_CUPS.include?(data['type'].to_s)
      # An object added to a room with no server-known source is a bare client hash (its id is
      # server-made, but nothing about it is the scenario's): never stamped either.
      return if BreakEscape::ItemIdentity.client_forged?(item) || BreakEscape::ItemIdentity.client_forged?(data)

      # Look up by id, exactly as the `held` proof matches (def_id == data['id']).
      item_id = data['id'].to_s
      return if item_id.empty?

      definition = BreakEscape::CredentialModel.item_definition(scenario_data, item_id)
      return unless definition.is_a?(Hash)
      return unless definition['type'].to_s == data['type'].to_s
      return unless definition['id'].to_s == item_id

      credential = definition['credential']
      data['credential'] = credential if BreakEscape::CredentialModel.present_string?(credential)
    end

    # A deep copy of a stored inventory item without saved_cards, for any item an
    # answer carries (SYNC_DELTAS_PLAN 2.3). The cloner's saved_cards list can be up
    # to 64 KB, so it must never ride an inventory echo, even when the cloner is
    # itself a touched item. Every item an answer returns goes through this. It is
    # also filtered through the same answer-stripping as client_inventory (unlock
    # gaps R2 M2), so a delta's `added` item never carries a lock answer, PIN,
    # generator-only key, declared-grant contents or capture secret.
    def item_for_answer(item)
      return item unless item.is_a?(Hash)

      copy = item.deep_dup
      copy.delete('saved_cards')
      filter_inventory_for_client!(copy)
      withhold_case_ties!(copy) # P10-S1: no unearned cell id on an answer item (deduction plan §4.1)
      # Step 2b (plan item 3): author notes never ship. One item handed over; Node of an item.
      AuthorNotes.strip_notes!(copy, ScenarioSchema.at('#/definitions/item'))
      copy
    end

    # Read-only bootstrap guard (SYNC_DELTAS_PLAN 2.4). GET /scenario is not under a
    # row lock, so any save! from the loaded copy would overwrite a PUT /sync_state
    # that committed after the load. This decides from the loaded copy whether any
    # bootstrap repair is needed; each predicate reads only the loaded copy and
    # writes nothing. When none holds, it returns without a lock. Otherwise it takes
    # the row lock (reloading the row), repeats each check, runs the writers (most do not
    # save; the deduction settle writer saves inside, harmless under the lock) and saves once. Steps 4 (P1 repair_saved_cards!) and 6a (R2
    # migrate_legacy_captures!, record_shared_logins!, stamp_proven_captures!) add
    # their predicates and writers here; until then nothing needs a write.
    def prepare_bootstrap_state!
      return unless bootstrap_state_needs_write?

      with_lock do
        next unless bootstrap_state_needs_write?

        changed = run_bootstrap_writers!
        save! if changed
      end
    end

    # Remember that an NPC has handed an item to the player. The scenario's
    # itemsHeld is restored on every room load, so without this record a reload
    # gives the item back to the NPC and a later KO drops a duplicate.
    def record_npc_gift!(npc_id, item)
      return if npc_id.blank? || item.blank?

      given = (player_state['npc_given_items'] ||= {})
      entries = (given[npc_id.to_s] ||= [])
      entry = {
        'type' => item['type'],
        'id' => BreakEscape::ItemIdentity.identity_candidates(item).first,
        'name' => item['name']
      }.compact
      return if entries.any? { |e| e == entry }

      entries << entry
      # m4 (slice C delivery hook): a carried object taken from the NPC's hand ends the
      # carry, so apply_npc_carry! stops re-serving it held even without an inventory entry.
      clear_npc_carry_on_delivery!(npc_id, entry['id'])
      save!
    end

    # Clear a carry when its object is delivered to the player (review R1 m4).
    def clear_npc_carry_on_delivery!(npc_id, item_id)
      carry = player_state['npcCarry']
      return unless carry.is_a?(Hash) && item_id.present?

      entry = carry[npc_id.to_s]
      carry.delete(npc_id.to_s) if entry.is_a?(Hash) && entry['itemId'] == item_id
    end

    # Remove a held item by id. A request with no id must name a type; it removes at most one entry,
    # matched on type and name as inventory_includes? matches, and never the notepad unless the request names the
    # notepad type. Old rows may hold nil or non-Hash entries; those are skipped, never raised on.
    def remove_inventory_item!(item_id, requested = nil)
      held = player_state['inventory']
      if held.is_a?(Array)
        if item_id.present?
          # Collect tasks: an item held before the list existed still counts once it is gone (idempotent, no extra write)
          held.each { |item| record_collected_item!(item, create_state: true) if item.is_a?(Hash) && item['id'] == item_id }
          held.reject! { |item| item.is_a?(Hash) && item['id'] == item_id }
        elsif requested.is_a?(Hash) && requested['type'].present?
          notepad_ok = requested['type'] == BreakEscape::DeclaredGrants::NOTEPAD_TYPE
          idx = held.index do |item|
            item.is_a?(Hash) &&
              (notepad_ok || item['type'] != BreakEscape::DeclaredGrants::NOTEPAD_TYPE) &&
              same_type_and_name?(item, requested)
          end
          if idx
            record_collected_item!(held[idx], create_state: true)
            held.delete_at(idx)
          end
        end
      end
      # A worn item that leaves the inventory comes off (Wearables)
      release_worn_unless_held!
      sync_held_item_globals!
      save!
    end

    # Client-bound copies only: a cutless key takes the pins of the lock it opens (seeded pins that
    # fit nothing when it opens none) and a pin-less key lock gets seeded pins. Run before `requires` is stripped.
    # Never call it on a copy that is stored (player_state) or on scenario_data itself.
    def derive_key_pins_for_client!(obj)
      @key_pins_index = nil unless @key_pins_index_source.equal?(scenario_data)
      @key_pins_index_source = scenario_data
      @key_pins_index ||= BreakEscape::KeyPinsForClient.lock_pins_index(scenario_data, id)
      BreakEscape::KeyPinsForClient.apply!(obj, @key_pins_index, id)
    end

    # Check if player has a specific key in inventory
    def has_key_in_inventory?(key_id)
      inventory = player_state['inventory'] || []

      Rails.logger.info "[BreakEscape] Checking for key #{key_id} in inventory (#{inventory.length} items)"

      # A key names the lock it opens in opens_lock. Match on that first; an
      # item's own id is accepted too, because scenarios predating the
      # opens_lock/id split used one field for both jobs.
      found = inventory.any? do |item|
        next false unless item.is_a?(Hash)

        # A notepad or a room-map cup is built by the client, with no scenario
        # copy to check its id against, so it never counts as a key (M6).
        next false if item['type'] == BreakEscape::DeclaredGrants::NOTEPAD_TYPE || item['decor'] == true
        # A dispensed coffee, water or fridge item is minted by the server and opens nothing
        next false if item['dispensed'] == true
        # An object added to a room with no server-known source is a bare client
        # hash: its id (which the key check accepts as a lock reference for
        # pre-rename scenarios) must never pass for a key (R1 B1).
        next false if BreakEscape::ItemIdentity.client_forged?(item)

        data = item['scenarioData'] || item
        candidates = BreakEscape::ItemIdentity.identity_candidates(data)
        candidates |= BreakEscape::ItemIdentity.identity_candidates(item)
        is_match = candidates.include?(key_id.to_s)

        item_key_id = BreakEscape::ItemIdentity.lock_ref(data) || BreakEscape::ItemIdentity.lock_ref(item)
        item_name = item['scenarioData']&.dig('name') || item['name']
        Rails.logger.debug "[BreakEscape] Inventory item: name=#{item_name}, key_id=#{item_key_id}, is_match=#{is_match}"
        is_match
      end

      Rails.logger.info "[BreakEscape] Key #{key_id} found in inventory: #{found}"
      found
    end

    # Check if player has a lockpick in inventory
    def has_lockpick_in_inventory?
      inventory = player_state['inventory'] || []

      Rails.logger.info "[BreakEscape] Checking for lockpick in inventory (#{inventory.length} items)"

      # Check for lockpick item in scenarioData or at top level
      found = inventory.any? do |item|
        next false if BreakEscape::ItemIdentity.client_forged?(item)

        is_lockpick = item['scenarioData']&.dig('type') == 'lockpick' ||
                      item['type'] == 'lockpick'
        Rails.logger.debug "[BreakEscape] Inventory item: type=#{item['type']}, scenarioData.type=#{item['scenarioData']&.dig('type')}, is_lockpick=#{is_lockpick}"
        is_lockpick
      end

      Rails.logger.info "[BreakEscape] Lockpick found in inventory: #{found}"
      found
    end

    # NPC tracking
    def encounter_npc!(npc_id)
      player_state['encounteredNPCs'] ||= []
      unless player_state['encounteredNPCs'].include?(npc_id)
        player_state['encounteredNPCs'] << npc_id

        # Try to get NPC display name from scenario for better logging
        npc_display_name = npc_id
        if scenario_data && scenario_data['rooms']
          scenario_data['rooms'].each do |_room_id, room_data|
            npc_data = room_data['npcs']&.find { |npc| npc['id'] == npc_id }
            if npc_data && npc_data['displayName']
              npc_display_name = npc_data['displayName']
              break
            end
          end
        end

        Rails.logger.info "[BreakEscape] 🎭 NPC ENCOUNTERED (via encounter_npc!): #{npc_display_name} (#{npc_id})"
        save!
      end
    end

    # A pure read: is this NPC due an encounter record at conversation start (GET /ink)? True only
    # when it is a String id, not yet met, and the scenario places it (npc_scenario_room_ids: minus
    # npcs_removed, plus npcs_added, never an account-only NPC) in a room the player has reached:
    # unlocked, the start room (room_unlocked? counts it) or the awareness world room. A route room
    # (npcRouteRooms) does NOT count: it is served so an NPC can walk through, not because the
    # player got there. The room comes from the scenario and server-written player_state, never the
    # request. A needs walker keeps her home roomId, so she counts only once her home is earned.
    # A live probe (21 Dec, an open previewed home room) found that is always so in honest play:
    # a previewed room stays dormant and its walker stands still until the player opens a door
    # into it, and that door's POST /unlock earns the room. The one way round it is an NPC with
    # runWhilePreviewed, which no scenario uses; see docs/IDEAS_BACKLOG.md ("roomId fix") before
    # adding one. npc_met_or_record! reuses this rule unchanged.
    def npc_talk_encounter_due?(npc_id)
      return false unless npc_id.is_a?(String) && npc_id.present?
      return false if Array(player_state['encounteredNPCs']).include?(npc_id)

      npc_scenario_room_ids(npc_id).any? { |room_id| room_earned?(room_id) }
    end

    # Record the encounter when npc_talk_encounter_due?. Adds one id to the existing list (deduped)
    # and its metAt, with one save; nothing is sent back. The caller holds the game lock and has
    # re-read the row, so the check is repeated here. Answers true when it wrote.
    def encounter_npc_at_talk!(npc_id)
      return false unless npc_talk_encounter_due?(npc_id)

      player_state['encounteredNPCs'] = [] unless player_state['encounteredNPCs'].is_a?(Array)
      player_state['encounteredNPCs'] << npc_id
      Rails.logger.info "[BreakEscape] 🎭 NPC ENCOUNTERED (at talk): #{npc_id}"
      begin
        note_npcs_met!([npc_id]) # metAt, as the room GET does; its own rescue so the record stands
      rescue StandardError => e
        Rails.logger.error "[BreakEscape] note_npcs_met! failed: #{e.message}"
      end
      save!
      true
    end

    # Gap B repair: true when the NPC is met already, or is due (npc_talk_encounter_due?, the
    # unchanged rule) and has just been recorded. The write is exactly the one GET /ink?npc=<id>
    # makes today, so it adds nothing a client could not already ask for; it only saves the NPC
    # being refused as "NPC not encountered" when the room GET's own write was dropped. Never
    # writes under sync_state's narrow load (no scenario_data), and the caller holds the game lock.
    def npc_met_or_record!(npc_id)
      return false unless npc_id.is_a?(String) && npc_id.present?
      return true if Array(player_state['encounteredNPCs']).include?(npc_id)
      return false unless has_attribute?(:scenario_data)

      encounter_npc_at_talk!(npc_id)
    end

    # Merge the client's global variables. A null value deletes the key: the
    # client sends null for a global that no longer exists (the SIEM minigame
    # deletes its state key). Does not save!; the caller does.
    # Imported globals (CarryOver) are read-only: a client write to one, delete
    # included, is dropped.
    # One bad key never costs the rest of the sync (bl1 bad value): a key whose name or value jsonb
    # cannot store (a NUL character, a number past Postgres's numeric range, a non-finite float) is
    # skipped. Its stored value stays as it was, its name goes in #skipped_global_keys for the
    # answer, and only the name is logged. The check runs first, the same for every name, so the
    # answer says nothing about which names the server owns or refuses. An error raised by the merge
    # itself is an engine or database fault, not a bad value: it still fails the whole sync, so it is
    # reported and the client resends.
    def merge_global_variables!(variables)
      @skipped_global_keys = []
      @skipped_global_log_lines = 0
      globals = player_state['globalVariables'] ||= {}
      influence_waiting = influence_watch_names.reject { |name| globals[name] == true }
      variables = variables.reject do |key, value|
        next false if jsonb_storable_key?(key) && jsonb_storable_value?(value)

        skip_global_key!(key)
        true
      end
      # Server-owned globals (sync deltas R2, 6a) are never stored here: se_captures is recorded
      # through record_capture! in the sync_state capture step, so the client's write (an old
      # tab's whole map, or a stray key) is dropped whenever it appears.
      variables = variables.reject { |key, _| SERVER_OWNED_GLOBAL_NAMES.include?(key.to_s) }
      # Imported globals, the worn globals with pp_disguise (Wearables: only POST wear writes
      # them), and the gated-door credit globals (GATED_DOOR §3.4: only the server's creditOnPass
      # write sets them, so a tampered client cannot forge a tailgate/clone finding).
      read_only = client_unwritable_global_names
      # P10-S2: mission_failed is sticky once the server has written it (player_state only: sync row)
      mission_failed_sticky = player_state.dig('deduction', 'missionFailed') == true || doom_mission_failed?
      quest_closed_by = deduction_quest_closed_by_names
      # Hearsay deal: the stance ink VARs are engine-set from GET /ink and never stored, so the bootstrap never ships one.
      hearsay_vars = hearsay_stance_var_names
      variables = variables.reject { |key, _| hearsay_vars.include?(key.to_s) } unless hearsay_vars.empty?
      variables.each do |key, value|
        next if mission_failed_sticky && key.to_s == 'mission_failed'
        if key.to_s == REVOKED_CARDS_GLOBAL
          # Grow-only union (the left-card consequence, apply-actions.js revoke_card, only ever
          # adds ids). A client that drops or clears the key on a later sync cannot un-revoke a
          # card the server has already recorded, so a cancelled card stays cancelled. Bounded:
          # the set is the unique cancelled card ids, never a per-sync growth.
          incoming = value.is_a?(Array) ? value.map(&:to_s).reject(&:empty?) : []
          current = globals[REVOKED_CARDS_GLOBAL].is_a?(Array) ? globals[REVOKED_CARDS_GLOBAL].map(&:to_s) : []
          merged = (current + incoming).uniq
          globals[REVOKED_CARDS_GLOBAL] = merged unless merged == current
          next
        end
        # MCI J2 (R1 M1): a fade global the server holds as true is sticky against a client write: a sync may set it, never
        # clear it. Nothing in the engine or server clears the fade of an unearned cell (the client's one clear, in
        # reconcileEarned, is for an earned cell, already read-only above), so a forged true can no longer be probed and
        # taken back to read which route objects a cell closes.
        if BreakEscape::DeductionCase::FADE_GLOBAL_PREFIXES.any? { |pre| key.to_s.start_with?(pre) } &&
           globals[key.to_s] == true && value != true
          next
        end
        # A personal quest's closedBy global is sticky-true the same way (vish R1 m1): once the server holds it as true,
        # a sync cannot clear it and then hand the quest in. A sync may still set it.
        next if quest_closed_by.include?(key.to_s) && globals[key.to_s] == true && value != true
        if read_only.include?(key.to_s)
          # The first sync after a load resends every global, imports included
          # and unchanged; only a changed value is worth a warning. A fresh game has no
          # stored value yet while the client sends the scenario's false or empty default.
          stored = globals[key.to_s]
          unless stored == value || (stored.nil? && [nil, false, ''].include?(value))
            Rails.logger.warn "[BreakEscape] Ignored a client write to read-only global '#{key}'"
          end
          next
        end
        if key.to_s == SCENE_RECORD_GLOBAL
          # A clear (null) is always taken, also once the mission is concluded
          value = scene_record_value(value, globals[SCENE_RECORD_GLOBAL]) unless value.nil?
          next if value == :refused
        end
        if value.nil?
          globals.delete(key)
        else
          globals[key] = value
        end
      end
      log_skipped_global_overflow
      refresh_influence_after_sync!(influence_waiting)
    end

    # Names of the globals the last merge_global_variables! skipped as unstorable
    def skipped_global_keys
      @skipped_global_keys || []
    end

    # The closing scene record (npc-manager.js resumeForcedScene): { npcId, eventPattern, handlerIndex, at }
    SCENE_RECORD_GLOBAL = '__scene_open'
    SCENE_RECORD_KEYS = %w[npcId eventPattern handlerIndex at].freeze

    # The record to store, or :refused (logged, skipped; the rest of the sync goes on). It must name a mapping of
    # this game's scenario that qualifies for the resume (scene_resume_mapping?), and once the mission is concluded
    # only a resend of the stored record is taken.
    def scene_record_value(value, stored)
      refuse = lambda do |why|
        Rails.logger.warn "[BreakEscape] Ignored a #{SCENE_RECORD_GLOBAL} write: #{why}"
        :refused
      end
      return refuse.call('not a record') unless value.is_a?(Hash)

      rec = value.to_h.transform_keys(&:to_s)
      return refuse.call('wrong keys') unless rec.keys.sort == SCENE_RECORD_KEYS.sort
      return refuse.call('bad npcId') unless rec['npcId'].is_a?(String) && rec['npcId'].length.between?(1, 64)
      return refuse.call('bad eventPattern') unless rec['eventPattern'].is_a?(String) && rec['eventPattern'].length.between?(1, 200)
      return refuse.call('bad handlerIndex') unless rec['handlerIndex'].is_a?(Integer) && rec['handlerIndex'].between?(0, 9999)
      return refuse.call('bad at') unless rec['at'].is_a?(Integer)
      return rec if stored.is_a?(Hash) && stored.transform_keys(&:to_s) == rec
      # sync_state's narrow row has neither mission_concluded_at nor scenario_data. Only a new record gets here
      # (one per closing scene), so an ordinary sync still loads nothing.
      # This run, not the column: a Restart keeps mission_concluded_at, and the client goes by the run too (show.html.erb).
      ensure_scenario_data_loaded!
      return refuse.call('the mission is concluded') if run_concluded?
      return refuse.call('no qualifying mapping') unless scene_resume_mapping?(rec['npcId'], rec['eventPattern'], rec['handlerIndex'])

      rec
    end

    # Mirrors npc-manager.js _sceneResumeQualifies: the NPC is a person, the mapping at index opens a person-chat with
    # disableClose and endingCheck, and no mapping on the NPC opens a conversation repeatably.
    def scene_resume_mapping?(npc_id, pattern, index)
      npc = find_npc_in_scenario(npc_id)
      return false unless npc.is_a?(Hash) && npc['npcType'] == 'person'

      mappings = normalised_event_mappings(npc['eventMappings'])
      mapping = mappings[index]
      return false unless mapping.is_a?(Hash) && mapping['eventPattern'] == pattern
      return false unless mapping['conversationMode'] == 'person-chat' && mapping['disableClose'] == true && mapping['endingCheck'] == true

      mappings.none? do |m|
        m.is_a?(Hash) && m['conversationMode'].is_a?(String) && !(m['onceOnly'] || m['once']) && m['maxTriggers'] != 1
      end
    end

    # eventMappings as a list, as npc-manager.js _normalizeEventMappings reads it (array, or a { pattern => config } hash)
    def normalised_event_mappings(mappings)
      case mappings
      when Array then mappings
      when Hash
        mappings.map do |pattern, config|
          extra = config.is_a?(String) ? { 'targetKnot' => config } : config
          { 'eventPattern' => pattern.to_s }.merge(extra.is_a?(Hash) ? extra : {})
        end
      else []
      end
    end
    private :scene_record_value, :scene_resume_mapping?, :normalised_event_mappings

    # Postgres numeric holds up to 131072 digits before the decimal point; a jsonb number past it fails the save
    JSONB_MAX_INTEGER_DIGITS = 131_072
    # Below this many bits an integer has fewer than 131072 digits, so its digits need not be counted
    JSONB_SAFE_INTEGER_BITS = 435_000
    # The JSON parser refuses nesting past 100 before the action runs; this bound only keeps the walk off the stack limit
    JSONB_WALK_MAX_DEPTH = 1000
    # The log names at most this many skipped keys per sync, each cut to this many characters
    SKIPPED_GLOBAL_LOG_LINES = 5
    SKIPPED_GLOBAL_LOG_NAME_CHARS = 80

    # A jsonb object key: valid UTF-8 with no NUL (Postgres refuses \u0000 in jsonb text)
    def jsonb_storable_key?(key)
      jsonb_storable_string?(key.to_s)
    end

    def jsonb_storable_string?(str)
      str.valid_encoding? && !str.include?("\u0000")
    end

    # A value the jsonb column can store as sent. Strings and keys at every depth: valid UTF-8 with no NUL;
    # integers within Postgres numeric; floats finite (a non-finite float would be saved as null). Any other
    # type is left to the merge as today.
    def jsonb_storable_value?(value, depth = 0)
      return false if depth > JSONB_WALK_MAX_DEPTH

      case value
      when String then jsonb_storable_string?(value)
      when Integer
        value.bit_length < JSONB_SAFE_INTEGER_BITS || value.abs.to_s.length <= JSONB_MAX_INTEGER_DIGITS
      when Float then value.finite?
      when Hash then value.all? { |k, v| jsonb_storable_key?(k) && jsonb_storable_value?(v, depth + 1) }
      when Array then value.all? { |v| jsonb_storable_value?(v, depth + 1) }
      else true
      end
    end

    # Record a skipped global and log its name (never its value).
    # The name is the client's: unprintable characters become '?', it is cut short, and a sync logs a few at most.
    def skip_global_key!(key)
      @skipped_global_keys << key.to_s
      return if @skipped_global_log_lines >= SKIPPED_GLOBAL_LOG_LINES

      @skipped_global_log_lines += 1
      Rails.logger.warn "[BreakEscape] Skipped global '#{loggable_global_name(key)}' in a sync: a value the database cannot store"
    end

    def log_skipped_global_overflow
      extra = @skipped_global_keys.size - @skipped_global_log_lines
      Rails.logger.warn "[BreakEscape] Skipped #{extra} more globals in the same sync" if extra.positive?
    end

    def loggable_global_name(key)
      name = key.to_s.scrub('?').gsub(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/, '?')
      name.length > SKIPPED_GLOBAL_LOG_NAME_CHARS ? "#{name[0, SKIPPED_GLOBAL_LOG_NAME_CHARS]}..." : name
    end
    private :jsonb_storable_key?, :jsonb_storable_string?, :jsonb_storable_value?, :skip_global_key!,
            :log_skipped_global_overflow, :loggable_global_name

    # The current value of a scenario global for a server-side gate: the player's own value if
    # the key is set, else the scenario's declared default in globalVariables, else nil. Read
    # from server state alone, never a request parameter, so the server decides. This is the one
    # shared globals reader for outages: NetworkAccess reads it through frustration_globals (5.2).
    # NPC frustration and the reactive feed (9.2 C2) read the same key-presence merge through
    # NpcFrustration#frustration_globals and AccessWork.
    def global_variable_value(name)
      globals = player_state['globalVariables']
      return globals[name] if globals.is_a?(Hash) && globals.key?(name)

      defaults = scenario_data['globalVariables']
      defaults.is_a?(Hash) ? defaults[name] : nil
    end

    # Minigame state
    BIOMETRIC_SAMPLE_KEYS = %w[
      id type owner ownerId ownerName quality rating pattern identified
      sourceObjectId sourceRoomId sourceName surface collectedAt
    ].freeze
    MAX_BIOMETRIC_SAMPLES = 50

    def add_biometric_sample!(sample)
      merge_biometric_samples!([sample])
      save!
    end

    # Merge client fingerprint samples into player_state['biometricSamples'].
    # Keeps only the known keys, clamps quality to 0..1, merges by owner (the
    # higher quality wins, `identified` is ORed, the earliest collectedAt is
    # kept), caps the list at 50, and drops any sample whose owner is not a
    # fingerprintOwner somewhere in scenario_data, so a hand-made request can't
    # invent a print the mission doesn't contain. Does not save!; the caller does.
    # sync_state loads the game without scenario_data and passes it in.
    def merge_biometric_samples!(incoming, scenario: nil)
      return unless incoming.is_a?(Array)

      known_owners = []
      # Step 2b: AuthorNotes.each_live skips "_" notes (so a fingerprintOwner an author parked in
      # a note is not a known owner for a synced sample) and visits free data in full.
      AuthorNotes.each_live(scenario || scenario_data, ScenarioSchema.root) do |node, _snode, _keys|
        known_owners << node['fingerprintOwner'] if node.is_a?(Hash) && node['fingerprintOwner'].is_a?(String)
      end

      merged = Array(player_state['biometricSamples']).select { |s| s.is_a?(Hash) }.map { |s| s.slice(*BIOMETRIC_SAMPLE_KEYS) }
      incoming.each do |raw|
        raw = raw.to_unsafe_h if raw.respond_to?(:to_unsafe_h)
        next unless raw.is_a?(Hash)

        sample = raw.stringify_keys.slice(*BIOMETRIC_SAMPLE_KEYS)
        owner = sample['owner']
        next unless owner.is_a?(String) && known_owners.include?(owner)

        # R3 MINOR 1: quality counts only as a number or a numeric string (true, an array or a hash
        # would raise on to_f); anything else, or a non-finite number, drops the whole sample.
        quality = biometric_quality_number(sample['quality'])
        next if quality.nil?

        sample['quality'] = quality.clamp(0.0, 1.0)
        # collectedAt is an ISO string; any other type is dropped (a mixed-type pair would raise in the sort below).
        sample.delete('collectedAt') unless sample['collectedAt'].nil? || sample['collectedAt'].is_a?(String)
        sample['identified'] = sample['identified'] == true
        # Keep scalars only (a nested hash or array is dropped), strings capped, so an entry stays small.
        # Numbers: finite floats, or integers within +/-2**53 (a 20,000-digit integer is dropped).
        sample.select! do |_k, v|
          v.nil? || v == true || v == false || v.is_a?(String) ||
            (v.is_a?(Integer) && v.abs <= MAX_BIOMETRIC_INTEGER) ||
            (v.is_a?(Float) && v.finite?)
        end
        sample.each { |k, v| sample[k] = v[0, 200] if v.is_a?(String) }
        sample['owner'] = owner

        idx = merged.index { |m| m['owner'] == owner }
        if idx.nil?
          merged << sample
        else
          existing = merged[idx]
          # biometric_quality_number: a hand-edited non-numeric stored quality cannot raise here.
          existing_quality = biometric_quality_number(existing['quality']) || 0.0
          best = sample['quality'] > existing_quality ? sample : existing
          best = best.dup
          best['identified'] = existing['identified'] == true || sample['identified'] == true
          # sort_by(&:to_s): a bad value stored before the type check cannot raise here.
          dates = [existing['collectedAt'], sample['collectedAt']].compact.sort_by(&:to_s)
          best['collectedAt'] = dates.first if dates.any?
          merged[idx] = best
        end
      end

      player_state['biometricSamples'] = merged.first(MAX_BIOMETRIC_SAMPLES)
    end

    # A finite Float from a Numeric or a numeric String, else nil.
    def biometric_quality_number(value)
      number =
        case value
        when Numeric then value.to_f
        when String then Float(value.strip, exception: false)
        end
      number if number&.finite?
    end

    # Server trust S10 (SERVER_TRUST_FIX_PLAN.md): the reader's default minimum lift quality. Mirrors
    # DEFAULT_BIOMETRIC_THRESHOLD in public/break_escape/js/systems/biometric-lock.js
    # (test/models/break_escape/biometric_requires_sample_test.rb keeps the two equal).
    DEFAULT_BIOMETRIC_THRESHOLD = 0.4
    MAX_BIOMETRIC_INTEGER = 2**53
    # The client accepts on quality + 1e-9 >= needed, so a lift at exactly the threshold
    # (m09's 0.5) must not fail here on float noise.
    BIOMETRIC_QUALITY_EPSILON = 1e-9

    # The minimum quality a lift needs for this lock, by resolveBiometricThreshold's rule: the
    # lock's biometricMatchThreshold written 0..1 or as a percent (85 means 0.85), capped at 1;
    # missing, negative or not a number falls back to 0.4.
    def self.biometric_threshold(lock)
      value = lock.is_a?(Hash) ? lock['biometricMatchThreshold'] : nil
      n = case value
      when Numeric then value.to_f
      when String then value.strip.empty? ? nil : Float(value, exception: false)
      end
      return DEFAULT_BIOMETRIC_THRESHOLD if n.nil? || !n.finite? || n.negative?

      [n > 1 ? n / 100.0 : n, 1.0].min
    end

    # Server trust S10: a biometric lock with requiresSample: true opens only when the server's
    # own record holds a print of one of its `requires` owners, lifted well enough, whose source
    # (the node with that fingerprintOwner, by its authored room) sits in a room the player has
    # reached. The sample and its quality are client claims the merge bounds (known owner,
    # 0..1), so this is a presence floor, not a proof. A lock without the key passes as before.
    def biometric_sample_passes?(lock)
      return true unless lock.is_a?(Hash) && lock['requiresSample'] == true

      owners = Array(lock['requires']).select { |o| o.is_a?(String) }
      threshold = self.class.biometric_threshold(lock)
      ok = Array(player_state['biometricSamples']).any? do |s|
        s.is_a?(Hash) && owners.include?(s['owner']) &&
          (biometric_quality_number(s['quality']) || 0.0) + BIOMETRIC_QUALITY_EPSILON >= threshold &&
          fingerprint_source_reached?(s['owner'])
      end
      Rails.logger.info "[BreakEscape] requiresSample: no reached, matching sample for #{owners.inspect}" unless ok
      ok
    end

    # True when some node naming this fingerprintOwner sits in a room the player has reached.
    # The room is the node's authored room, never the sample's client-sent sourceRoomId. A node
    # held by a room NPC counts in that NPC's room; one held by a top-level NPC, in the NPC's
    # roomId; one in startItemsInInventory is carried from the start.
    def fingerprint_source_reached?(owner)
      fingerprint_source_rooms(owner).any? { |room_id| room_id == :carried || player_reached_room?(room_id) }
    end

    def fingerprint_source_rooms(owner)
      rooms = []
      return rooms unless owner.is_a?(String) && scenario_data.is_a?(Hash)

      AuthorNotes.each_live(scenario_data, ScenarioSchema.root) do |node, _snode, keys|
        next unless node.is_a?(Hash) && node['fingerprintOwner'] == owner

        room = fingerprint_node_room(keys)
        rooms << room if room
      end
      rooms.uniq
    end

    def fingerprint_node_room(keys)
      case keys.first
      when 'rooms' then keys[1]&.to_s
      when 'startItemsInInventory' then :carried
      when 'npcs'
        npc = Array(scenario_data['npcs'])[keys[1].to_i] if keys[1].is_a?(Integer)
        npc.is_a?(Hash) && npc['roomId'].is_a?(String) ? npc['roomId'] : nil
      end
    end

    def add_bluetooth_device!(device)
      player_state['bluetoothDevices'] ||= []
      unless player_state['bluetoothDevices'].any? { |d| d['mac'] == device['mac'] }
        player_state['bluetoothDevices'] << device
      end
      save!
    end

    def add_note!(note)
      player_state['notes'] ||= []
      player_state['notes'] << note
      save!
    end

    # ==========================================
    # Dynamic Room State Management
    # ==========================================

    # Add an item to a room (e.g., NPC drops item)
    def add_item_to_room!(room_id, item, source_data = {})
      player_state['room_states'] ||= {}
      player_state['room_states'][room_id] ||= { 'objects_added' => [], 'objects_removed' => [], 'object_states' => {}, 'npc_states' => {} }

      # Validate item has required fields
      unless item.is_a?(Hash) && item['type'].present?
        Rails.logger.error "[BreakEscape] Invalid item for add_item_to_room: #{item.inspect}"
        return false
      end

      # Validate source if provided
      if source_data['npc_id'].present?
        # Verify NPC exists in scenario and is in this room
        # A defeated NPC may fall in any room: hostile NPCs follow the player through doors,
        # so the drop lands in the room it was KO'd in, not its scenario room.
        npc_in_room = npc_in_room?(source_data['npc_id'], room_id) ||
                      (source_data['source_type'] == 'npc_defeated' && npc_defeated?(source_data['npc_id']))
        unless npc_in_room
          Rails.logger.warn "[BreakEscape] NPC #{source_data['npc_id']} not in room #{room_id}, rejecting item add"
          return false
        end

        # SECURITY: Verify the item matches an item the NPC actually holds
        npc_data = find_npc_in_scenario(source_data['npc_id'])
        held_item = npc_data && find_npc_held_item(npc_data, item)
        unless held_item
          Rails.logger.warn "[BreakEscape] NPC #{source_data['npc_id']} does not have item type=#{item['type']}, id=#{item['id']}, rejecting item add"
          return false
        end

        # Friendface phone review R3 m2: a KO drop must not hang on the KO sync before it. A drop
        # sent as `npc_defeated` from an NPC in this room records the KO itself, as the client's
        # update_npc_state would (the same trust: the server takes isKO from the browser there
        # too). A koImmune NPC cannot be knocked out, so it records nothing.
        ko_recorded = false
        if source_data['source_type'] == 'npc_defeated' && !npc_defeated?(source_data['npc_id']) &&
           npc_ko_claimable?(source_data['npc_id']) && npc_in_room?(source_data['npc_id'], room_id)
          ko_recorded = true
          player_state['room_states'][room_id]['npc_states'] ||= {}
          player_state['room_states'][room_id]['npc_states'][source_data['npc_id']] ||= {}
          player_state['room_states'][room_id]['npc_states'][source_data['npc_id']].merge!('isKO' => true, 'currentHP' => 0)
        end

        # Review R3 m2: the client retries a drop whose answer it never saw, and re-sends a drop
        # after a reload when one never landed, so an item already dropped, picked up or held is
        # not added twice: nothing to do, and the same answer as the first time
        if npc_held_item_delivered?(npc_held_item_server_id(npc_data, held_item))
          save! if ko_recorded
          return true
        end

        # Friendface phone review R2 M1: a stored NPC drop is later picked up as a room item,
        # which skips every NPC check, so the drop itself must be one the NPC can make: a KO
        # drop (the NPC's KO is recorded), or an item its story or record offers, from an NPC
        # the player has met (the same rule as a give). The only client route is the KO drop
        # (npc-hostile.js dropNPCItems, sent after the KO sync).
        unless npc_room_drop_allowed?(source_data['npc_id'], held_item)
          Rails.logger.warn "[BreakEscape] NPC #{source_data['npc_id']} is not KO'd and does not offer #{held_item['type']}, rejecting item add"
          return false
        end

        # Persist the FULL scenario definition of the held item (mode, flags, onLaunch,
        # keyPins, etc.), not just the client-supplied subset, so a dropped object
        # restored after a reload behaves exactly like the original. Only identity and
        # placement come from the client.
        # The persisted object keeps the held item's ORIGINAL scenario id (flag-station
        # ownership, collect tasks and lock matching all key on it). A held item with no id
        # (a save from before stamp_scenario_object_ids! named them) gets the id a fresh game
        # stamps, `<npcId>_held_<n>`, never the client's: find_npc_held_item matches an id-less
        # item by name, so a client id could borrow another scenario item's id and its
        # `credential` stamp on pick-up (restamp_item_credential!).
        # No client texture: a reload draws the object from its sprite or type (rooms.js).
        item = held_item.deep_dup.except('texture').merge(
          item.slice('x', 'y', 'position')
        ).except('giveRequires', 'koDrop', 'textWithheld', 'withholdTextUntilGiven').merge('id' => npc_held_item_server_id(npc_data, held_item)).merge('takeable' => true, 'interactable' => true, 'active' => true, 'visible' => true)
      end

      # A player drop (item-drop.js): the item must be one the player holds and it must
      # be flagged droppable. Persist the held (already validated) copy, never the client's
      # fields, so a client cannot invent an object. Only placement comes from the client.
      if source_data['source_type'] == 'player_drop'
        # A dropped dispensed food stands under its own id ("<held id>__drop_<token>"), looked up
        # by the held id it was made from (Dispensers::DROP_ID_SEPARATOR).
        client_drop_id = item['id']
        held_id = BreakEscape::Dispensers.minted_id_for(client_drop_id) || client_drop_id
        held = (player_state['inventory'] || []).find do |inv|
          data = inv['scenarioData'] || inv
          held_id.present? && data['id'] == held_id
        end
        held_data = held && (held['scenarioData'] || held)
        unless held_data && held_data['droppable'] == true
          Rails.logger.warn "[BreakEscape] player_drop rejected: #{item['id'].inspect} is not a held droppable item"
          return false
        end
        # A dispensed food drops only under a "__drop_<token>" id: the bare held id would put the
        # room copy under the held item's own id. A token already used by a stored drop is a
        # refusal, never a silent replace (the client picks the token; a server-minted one would
        # change the sprite's id after the sprite is in use).
        if held_data['dispensed'] == true &&
           (!BreakEscape::Dispensers.drop_copy_id?(client_drop_id) ||
            Array(player_state['droppedItems']).include?(client_drop_id) ||
            player_state['room_states'].values.any? { |rs| Array(rs['objects_added']).any? { |o| o['id'] == client_drop_id } })
          Rails.logger.warn "[BreakEscape] player_drop rejected: #{client_drop_id.inspect} is not a fresh drop id for a dispensed item"
          return false
        end
        # No client texture: a reload draws the object from its sprite or type (rooms.js).
        item = held_data.deep_dup.except('texture').merge(
          item.slice('x', 'y', 'position')
        ).merge('takeable' => true, 'interactable' => true, 'active' => true, 'visible' => true)
        # Dispensed food stays where it is put: not takeable again (a pickup would be refused,
        # the dispensed ids never enter by an add), so only NPCs eat it. The copy keeps the
        # unique id the client chose, validated above by its held id.
        if held_data['dispensed'] == true
          item['takeable'] = false
          item['id'] = client_drop_id
          # The held item leaves the inventory in this request (as a worn one does below), so a
          # client that sends no inventory remove cannot drop the same food again and again.
          # The client's later remove finds nothing and does nothing.
          Array(player_state['inventory']).reject! { |inv| inv.is_a?(Hash) && (inv['scenarioData'].is_a?(Hash) ? inv['scenarioData'] : inv)['id'] == held_id }
        end
        # The worn item leaves the inventory here and comes off (Wearables), so a client that
        # sends no inventory remove after the drop cannot keep the costume
        release_dropped_worn_item!(held_data['id'])
        # The same id may sit in objects_removed (a scenario object the player once
        # picked up). Keep it there so the scenario copy stays filtered; the added
        # copy below is the one that appears.
        player_state['room_states'][room_id]['objects_added'].reject! { |obj| obj['id'] == item['id'] }
        # The dropped proof (section 6) and slice 9.3b's implant check read this list.
        player_state['droppedItems'] ||= []
        player_state['droppedItems'] << item['id'] unless player_state['droppedItems'].include?(item['id'])
      end

      # q35 review R1 m1: a Friendface phone enters a room only as an NPC's drop or a player's
      # drop, never from client fields, so no client can mint one
      if MfaModel::OWNER_BOUND_TYPES.include?(item['type']) && source_data['npc_id'].blank? && source_data['source_type'] != 'player_drop'
        Rails.logger.warn "[BreakEscape] add_object of a Friendface phone with no source rejected"
        return false
      end

      # SECURITY: an add with no server-known source (not an NPC drop, not a player
      # drop of a held item) must never carry lock-relevant fields from the client.
      # The two source branches above rebuilt the item from the server's own copy;
      # anything else is a bare client hash, and find_accessible_item treats a stored
      # added object as already validated. A forged opens_lock / key_id / keyPins would
      # otherwise be picked up as a working key for any key lock (and card_id, requires,
      # lockType and the authored-behaviour flags are stripped for the same reason).
      unless source_data['npc_id'].present? || source_data['source_type'] == 'player_drop'
        item = strip_forgeable_lock_fields(item)
        # Even with the lock fields gone, a client-chosen id (or scenarioData.id)
        # equal to a lock's `requires` value, or to a real scenario item id, would
        # let the forged object pass for that key or item: has_key_in_inventory?
        # and the other matchers accept an item's own id as a lock reference for
        # pre-rename scenarios (code review R1, B1). Force a fresh server id the
        # client cannot have chosen, drop any scenarioData.id, and mark the object
        # client-added so no credential check ever treats it as a key, lockpick,
        # card or cracker.
        item['id'] = "#{room_id}_cadd_#{SecureRandom.hex(8)}"
        item['scenarioData'].delete('id') if item['scenarioData'].is_a?(Hash)
        item[BreakEscape::ItemIdentity::CLIENT_ADDED_MARKER] = true
      end

      # Generate unique ID if not provided
      item['id'] ||= "#{room_id}_added_#{SecureRandom.hex(4)}"

      # Add to room state
      player_state['room_states'][room_id]['objects_added'] << item
      evict_old_dispensed_drops!(room_id) if BreakEscape::Dispensers.drop_copy_id?(item['id'])
      save!

      Rails.logger.info "[BreakEscape] Added item #{item['type']} (#{item['id']}) to room #{room_id}"
      true
    end

    # Lock-relevant and authored-behaviour fields a client must never set on an item.
    # Stripped from an unsourced add_object (add_item_to_room!), top level and inside
    # scenarioData, so a tampered client cannot mint a key, keycard or lock from thin
    # air. A legitimate dropped object carries these from the server's own scenario
    # copy, not from here. The list lives in ItemIdentity::FORGEABLE_ITEM_FIELDS.
    FORGEABLE_LOCK_FIELDS = BreakEscape::ItemIdentity::FORGEABLE_ITEM_FIELDS

    def strip_forgeable_lock_fields(item)
      return item unless item.is_a?(Hash)

      cleaned = item.except(*FORGEABLE_LOCK_FIELDS)
      if cleaned['scenarioData'].is_a?(Hash)
        cleaned = cleaned.merge('scenarioData' => cleaned['scenarioData'].except(*FORGEABLE_LOCK_FIELDS))
      end
      cleaned
    end

    # Remove an item from a room (e.g., player picks up)
    # Keep at most Dispensers::MAX_DROP_COPIES_PER_ROOM dropped dispensed copies in a room; the
    # oldest go first. The client mirrors this (item-drop.js evictOldDrops), so a reload agrees.
    def evict_old_dispensed_drops!(room_id)
      drops = player_state['room_states'][room_id]['objects_added'].select { |o| BreakEscape::Dispensers.drop_copy_id?(o['id']) }
      drops.first([drops.size - BreakEscape::Dispensers::MAX_DROP_COPIES_PER_ROOM, 0].max).each do |o|
        forget_dispensed_drop!(room_id, o['id'])
      end
    end

    # Drop a dispensed copy's stored traces: the room copy, the droppedItems id, the servings global.
    def forget_dispensed_drop!(room_id, id)
      player_state['room_states'][room_id]['objects_added'].reject! { |o| o['id'] == id }
      Array(player_state['droppedItems']).delete(id)
      globals = player_state['globalVariables']
      globals.delete("#{id}_servings") if globals.is_a?(Hash)
    end

    def remove_item_from_room!(room_id, item_id)
      player_state['room_states'] ||= {}
      player_state['room_states'][room_id] ||= { 'objects_added' => [], 'objects_removed' => [], 'object_states' => {}, 'npc_states' => {} }

      # Already removed: succeed without writing. A readable takeable note is removed
      # twice (on pickup and when read into the notebook), so the second request is a
      # normal repeat, not an error.
      if player_state['room_states'][room_id]['objects_removed'].include?(item_id)
        # A dropped copy of a scenario object (same id) lives in objects_added: picking
        # it up again removes that copy and leaves the id in objects_removed.
        added = player_state['room_states'][room_id]['objects_added']
        if added.any? { |obj| obj['id'] == item_id }
          added.reject! { |obj| obj['id'] == item_id }
          save!
        end
        return true
      end

      # A dropped dispensed copy was never a scenario object: forget it whole (no objects_removed
      # entry, which would grow with every finished drop), with its droppedItems id and servings.
      if BreakEscape::Dispensers.drop_copy_id?(item_id)
        # Only a copy in THIS room is forgotten: naming a live drop id with another room must not
        # reset its servings global (the magnet would serve again).
        found = player_state['room_states'][room_id]['objects_added'].any? { |obj| obj['id'] == item_id }
        return false unless found

        forget_dispensed_drop!(room_id, item_id)
        save!
        return true
      end

      # Check if item exists in room (scenario or added)
      item_exists = item_in_room?(room_id, item_id)
      unless item_exists
        Rails.logger.warn "[BreakEscape] Item #{item_id} not found in room #{room_id}"
        return false
      end

      # If item was previously added (in objects_added), remove it from there
      player_state['room_states'][room_id]['objects_added'].reject! { |obj| obj['id'] == item_id }

      # Otherwise, add to objects_removed list
      unless player_state['room_states'][room_id]['objects_removed'].include?(item_id)
        player_state['room_states'][room_id]['objects_removed'] << item_id
      end

      save!
      Rails.logger.info "[BreakEscape] Removed item #{item_id} from room #{room_id}"
      true
    end

    # ========================================================================
    # NPC carried items (docs/achitechture/NPC_CARRIED_ITEMS_PLAN.md)
    #
    # A carried object becomes a held item of the carrying NPC, tracked by the
    # per-NPC npcCarry delta. Its served location follows the NPC: it leaves its
    # origin room (objects_removed at pick-up) and is served in the NPC's
    # itemsHeld; a put-down lands it in the target room; a consume leaves it gone.
    # Keys, credentials, locked content and forged items can never enter this path
    # (carriable_object_index is the allowlist; put-down and the served held item
    # are built from the scenario definition, never client fields).
    # ========================================================================

    # Stored carry positions: generous bounds that only reject tampering. Scenario
    # elevations run 18..40; tile x/y are room-relative, 0 up to the room size (the
    # largest authored room is 20 tiles wide), so 0..64 is three times that.
    CARRY_TILE_BOUND = 64
    CARRY_ELEVATION_RANGE = [0, 256].freeze

    # Object types that may never be carried even with a needsTag: keys and the
    # credential family. The structural lock-field checks below catch the rest.
    # Tool types the player needs to open locks and read cards are in the same class:
    # a needs NPC carrying one away is a soft-lock, not a cheat (review M3).
    CARRY_DISQUALIFYING_TYPES = %w[
      key keycard credential password badge smartcard rfid_card key_ring
      lockpick rfid_cloner fingerprint_kit pin-cracker bluetooth_scanner ble_scanner
    ].freeze

    # { item_id => { 'room' => room_id, 'object' => scenario_def } } for every
    # scenario object the needs system may carry: one that carries a needsTag and
    # is ordinary dressing (not a key, credential, locked, or holding contents).
    # Memoised per instance; reads scenario_data (loaded for every carry action and
    # every room serve, never the narrow sync load).
    def carriable_object_index
      @carriable_object_index ||= begin
        index = {}
        room_object_ids = Set.new
        rooms = scenario_data.is_a?(Hash) ? scenario_data['rooms'] : nil
        if rooms.is_a?(Hash)
          rooms.each do |room_id, room|
            next unless room.is_a?(Hash) && room['objects'].is_a?(Array)

            room['objects'].each do |obj|
              next unless obj.is_a?(Hash)

              id = obj['id']
              # Every top-level room object id is recorded, indexed or not (review M1): a
              # locked, content-bearing or key-type object that was rejected below must
              # not be replaced in the index by a world-held definition that reuses its id.
              room_object_ids << id if id.is_a?(String)
              next unless id.is_a?(String) && obj['needsTag'].present? && carriable_object?(obj)
              # Cross-reference (review R1 m1): an object whose id is a de facto key,
              # named as a requirement by any lock, terminal or objective elsewhere, is
              # never carriable even without a disqualifying field on its own definition.
              next if lock_referenced_object_ids.include?(id)

              index[id] = { 'room' => room_id, 'object' => obj }
            end
          end
        end
        # An item that reaches the world another way (an NPC's itemsHeld, a start item,
        # a container's contents, a flag station's itemsHeld, a declared grant) and is
        # dropped by the player is a world object the needs system may carry, though it
        # is in no room's objects list: without this the carry is refused (422) and the
        # client undoes its pick-up (ca15_shadow_it). It passes the same checks. An id is
        # indexed from these sources only when it is unambiguous (review M1): not a room
        # object id, and defined by exactly one such source, so one definition cannot
        # stand in for another.
        held_definitions = Hash.new { |hash, key| hash[key] = [] }
        # An account-only NPC's held ids still count as a definition (review M1 follow-up):
        # an id held by a normal NPC and by an account never indexes, though the account's
        # copy is never indexed itself.
        each_held_source_item(include_account_only: true) do |obj, account_only|
          held_definitions[obj['id']] << (account_only ? nil : obj) if obj['id'].is_a?(String)
        end
        held_definitions.each do |id, defs|
          next if defs.size != 1 || room_object_ids.include?(id) || index.key?(id)

          obj = defs.first
          next if obj.nil? # the one definition is an account-only NPC's: counted, never indexed
          next unless obj['needsTag'].present? && carriable_object?(obj)
          next if lock_referenced_object_ids.include?(id)

          index[id] = { 'room' => nil, 'object' => obj }
        end
        index
      end
    end

    # Yield every item definition that enters the world other than as a top-level room
    # object: NPC itemsHeld (room NPCs and headless records), the start inventory,
    # the contents and itemsHeld of room objects, and declared give_item grants, each
    # with its nested contents and itemsHeld.
    # With include_account_only, an account-only NPC's items are yielded too, the block
    # receiving a second argument true for them so the caller can count but not index them.
    def each_held_source_item(include_account_only: false, &block)
      from_account = false
      visit = lambda do |item|
        next unless item.is_a?(Hash)

        block.call(item, from_account)
        Array(item['contents']).each { |inner| visit.call(inner) }
        Array(item['itemsHeld']).each { |inner| visit.call(inner) }
      end
      scenario_npc_records.each do |npc|
        from_account = AccessIdentities.account_only?(npc) # S5c: an account holds no carriable items
        next if from_account && !include_account_only

        Array(npc['itemsHeld']).each { |item| visit.call(item) }
      end
      from_account = false
      Array(scenario_data['startItemsInInventory']).each { |item| visit.call(item) }
      rooms = scenario_data['rooms']
      if rooms.is_a?(Hash)
        rooms.each_value do |room|
          next unless room.is_a?(Hash) && room['objects'].is_a?(Array)

          room['objects'].each do |obj|
            next unless obj.is_a?(Hash)

            Array(obj['contents']).each { |inner| visit.call(inner) }
            Array(obj['itemsHeld']).each { |inner| visit.call(inner) }
          end
        end
      end
      declared_grants.each { |grant| visit.call(grant['item']) }
      # EH1 blank cards: a written card is dropped and picked up like any other held item
      writable_card_entries.each { |card| visit.call(card['item']) }
    end

    # Object-reference fields that name another object/key by id: a lock the door or
    # object needs, a key/card identity, or an objective/terminal requirement. A
    # carriable candidate whose own id appears as one of these values is a de facto
    # key for something and must not be carriable (review R1 m1).
    LOCK_REFERENCE_KEYS = %w[
      requires required requiredItem requiredItems requiredObject requiredObjects
      key_id keyId card_id cardId opens_lock opensLock unlocks target
      requiresItem targetObject targetId objectId unlockedBy
      targetItemIds targetItems itemId
    ].freeze

    # Every object id referenced as a requirement anywhere in the scenario (locks,
    # terminals, objectives). Memoised; reads scenario_data (loaded for every carry
    # action and room serve). Bounded by the scenario.
    def lock_referenced_object_ids
      @lock_referenced_object_ids ||= begin
        refs = Set.new
        if scenario_data.is_a?(Hash)
          # EQ16: a top-level trigger's `where` (itemId and the like) names what the trigger watches,
          # not a lock's key, so it is not a lock reference; the rest of each trigger still is
          collect_lock_references(scenario_data.except('triggers'), refs)
          Array(scenario_data['triggers']).each do |trigger|
            collect_lock_references(trigger.is_a?(Hash) ? trigger.except('where') : trigger, refs)
          end
        end
        refs
      end
    end

    # Walk the scenario tree collecting the values of LOCK_REFERENCE_KEYS (strings or
    # arrays of strings). Only these named keys are read, so an ordinary field that
    # happens to hold a carriable id (a needs mapping, an affordance) is never
    # collected, and legitimate office dressing stays carriable.
    def collect_lock_references(node, refs)
      case node
      when Hash
        node.each do |key, value|
          if LOCK_REFERENCE_KEYS.include?(key)
            if value.is_a?(String)
              refs << value
            elsif value.is_a?(Array)
              value.each { |v| refs << v if v.is_a?(String) }
            end
          end
          collect_lock_references(value, refs) if value.is_a?(Hash) || value.is_a?(Array)
        end
      when Array
        node.each { |v| collect_lock_references(v, refs) if v.is_a?(Hash) || v.is_a?(Array) }
      end
    end

    # True when a scenario object is ordinary office dressing a needs NPC may carry:
    # not a key/credential type, not locked, carrying no lock reference and no
    # contents. Rejects anything that could pass for a key or hold locked loot.
    def carriable_object?(obj)
      return false if CARRY_DISQUALIFYING_TYPES.include?(obj['type'])
      return false if obj['locked'] || obj['requires'].present? || obj['opens_lock'].present? ||
                      obj['keyPins'].present? || obj['key_id'].present? || obj['card_id'].present? ||
                      obj['lockType'].present? || obj['opensLock'].present? || obj['keyId'].present? ||
                      obj['cardId'].present? || obj['unlocks'].present?
      return false if obj['contents'].is_a?(Array) && obj['contents'].any?
      # A reveal slot (a copier output and the like: npc-needs.js isSlot) keeps its
      # own client-only place-then-file flow, so it is not a server-tracked carry.
      return false if obj['outputOf'].present? || obj.key?('revealOnGlobal') || obj.key?('hiddenWith') || obj.key?('leftBehindChance')

      true
    end

    # The ids of the scenario NPCs the needs system drives (a needs or needsHome
    # block), the only NPCs that may carry. A stranger NPC or another game's id is
    # not in the set. Memoised per instance.
    def needs_npc_ids
      @needs_npc_ids ||= scenario_npc_records.each_with_object(Set.new) do |npc, set|
        next unless npc.is_a?(Hash) && npc['id'].is_a?(String)

        set << npc['id'] if npc.key?('needs') || npc.key?('needsHome')
      end
    end

    # Pick up: the NPC carries the object. The object must be carriable, the NPC a
    # needs NPC, and the object really in from_room now (the controller has already
    # checked from_room is unlocked, or previewable under roomPreload). Writes the npcCarry entry and removes the
    # object from its origin room, so it leaves that room and is served in the NPC's
    # itemsHeld. Idempotent: a repeat for the same npc/item is a no-op success; a
    # second item while already carrying is refused.
    def carry_object!(from_room, npc_id, item_id)
      return false unless from_room.is_a?(String) && npc_id.is_a?(String) && item_id.is_a?(String)
      return false unless needs_npc_ids.include?(npc_id)
      # A knocked-out NPC is out of play: it cannot pick anything up, else the object
      # leaves the world in the hand of an NPC that can never put it down.
      return false if npc_defeated?(npc_id)

      info = carriable_object_index[item_id]
      return false unless info
      # The object may be in any room now, not only its scenario room: a player drop,
      # a put-down or a KO drop lands it elsewhere, and the needs system picks it up
      # from there. The pick-up room must be one the NPC can reach (its own room or
      # one adjacent to it): the server tracks only an NPC's scenario placement, and
      # a needs walk only ever crosses into a neighbouring room.
      return false unless npc_can_reach_room?(npc_id, from_room)

      carry = player_state['npcCarry'] ||= {}
      existing = carry[npc_id]
      return true if existing.is_a?(Hash) && existing['itemId'] == item_id
      return false if existing.is_a?(Hash) && existing['itemId'].present?
      return false unless item_in_room?(from_room, item_id)

      # Write the carry entry first so it rides remove_item_from_room!'s save!: a
      # second save! after that one would not see the nested jsonb mutation as dirty.
      player_state_will_change!
      entry = { 'itemId' => item_id, 'fromRoom' => from_room }
      # slice C C1: remember where the object was lying, so a reload mid-carry puts it
      # back there, not at its scenario spot. The position is read from the server's own
      # stored copy (objects_added) before remove_item_from_room! deletes it, never from
      # the request. Only a placed copy (a player drop or a put-down) has one; an object
      # picked up from its scenario spot has none, and end_stranded_carries! keeps the
      # scenario position for it.
      from_pos = sanitised_carry_position(from_room, item_id)
      entry['fromPos'] = from_pos if from_pos
      carry[npc_id] = entry
      remove_item_from_room!(from_room, item_id)
      true
    end

    # The pick-up position of a placed copy, read from the room's objects_added record
    # (the drop and put-down paths write it there). Keep only the coordinate keys those
    # paths write (x, y, px, py, elevation), each a valid coordinate; drop every other
    # key, so no client-supplied field rides into the stored carry. Coordinates are kept
    # only as complete valid pairs (x with y, px with py), and elevation only alongside a
    # kept pair, so a half pair never rebuilds the object half at its pick-up spot and half
    # at random. nil when the object has no stored placement or no pair survives.
    def sanitised_carry_position(room_id, item_id)
      added = player_state.dig('room_states', room_id, 'objects_added')
      return nil unless added.is_a?(Array)

      stored = added.find { |o| o.is_a?(Hash) && o['id'] == item_id }
      pos = stored && stored['position']
      return nil unless pos.is_a?(Hash)

      cleaned = {}
      [%w[x y], %w[px py]].each do |pair|
        next unless pair.all? { |k| valid_ko_coord?(pos[k]) }
        # Tile coordinates are room-relative, so bound them to 0..CARRY_TILE_BOUND (no room geometry here).
        next if pair == %w[x y] && pair.any? { |k| !pos[k].between?(0, CARRY_TILE_BOUND) }

        pair.each { |k| cleaned[k] = pos[k] }
      end
      elevation = pos['elevation']
      if cleaned.any? && valid_ko_coord?(elevation) && elevation.between?(*CARRY_ELEVATION_RANGE)
        cleaned['elevation'] = elevation
      end
      cleaned.presence
    end

    # Put down: the NPC sets the carried object down in to_room at position. Confirms
    # the NPC really carries item_id, builds the object from the scenario definition
    # (the client supplies only position), adds it to to_room, and clears the carry
    # entry. The controller has checked to_room is unlocked, or previewable under roomPreload; reachability from the
    # pick-up room is checked here. Idempotent: a repeat does not add the item twice.
    def put_down_carried!(to_room, npc_id, item_id, position = nil)
      return false unless to_room.is_a?(String) && npc_id.is_a?(String) && item_id.is_a?(String)

      carry = player_state['npcCarry']
      entry = carry.is_a?(Hash) ? carry[npc_id] : nil
      return false unless entry.is_a?(Hash) && entry['itemId'] == item_id
      # The player has already taken this object into their inventory, so a put-down
      # would duplicate it onto the floor. Mirror the serve-path guard and refuse.
      return false if carried_item_in_inventory?(item_id)
      return false unless scenario_room_ids.include?(to_room)
      return false unless put_down_room_reachable?(entry['fromRoom'], to_room)

      info = carriable_object_index[item_id]
      return false unless info.is_a?(Hash) && info['object'].is_a?(Hash)

      item = info['object'].deep_dup.except('texture')
             .merge('takeable' => true, 'interactable' => true, 'active' => true, 'visible' => true)
      item = apply_carry_position(item, position)

      player_state_will_change!
      player_state['room_states'] ||= {}
      player_state['room_states'][to_room] ||= { 'objects_added' => [], 'objects_removed' => [], 'object_states' => {}, 'npc_states' => {} }
      player_state['room_states'][to_room]['objects_added'].reject! { |o| o['id'] == item_id }
      player_state['room_states'][to_room]['objects_added'] << item
      carry.delete(npc_id)
      save!
      true
    end

    # Consume: the carried object is used up. Confirms the carry entry and clears it;
    # the origin room's objects_removed stays (written at pick-up), so the object is
    # gone for good. No room is named by the client, so there is no wrong-room 422.
    def consume_carried!(npc_id, item_id)
      return false unless npc_id.is_a?(String) && item_id.is_a?(String)

      carry = player_state['npcCarry']
      entry = carry.is_a?(Hash) ? carry[npc_id] : nil
      return false unless entry.is_a?(Hash) && entry['itemId'] == item_id

      player_state_will_change!
      carry.delete(npc_id)
      save!
      true
    end

    # KO while carrying (slice C): the carrying NPC is knocked out, so the carried
    # object drops to the KO room floor and the carry ends. The drop room must be the
    # NPC's room or one adjacent to it (a needs NPC is at most a doorway from where it
    # is placed), and the server trusts the KO itself, exactly as add_item_to_room!'s
    # npc_defeated branch: the NPC must be defeated (its KO recorded) or KO-claimable,
    # and if claimable but not yet recorded, this drop records the KO. Clears the carry
    # so the object is served exactly once, on the floor, never also in the hand.
    def ko_drop_carried!(room_id, npc_id, item_id, position = nil)
      return false unless room_id.is_a?(String) && npc_id.is_a?(String) && item_id.is_a?(String)
      return false unless scenario_room_ids.include?(room_id)

      carry = player_state['npcCarry']
      entry = carry.is_a?(Hash) ? carry[npc_id] : nil
      return false unless entry.is_a?(Hash) && entry['itemId'] == item_id
      # The player has already taken this object, so a KO drop would duplicate it
      # onto the floor. Mirror the serve-path guard and refuse.
      return false if carried_item_in_inventory?(item_id)

      info = carriable_object_index[item_id]
      return false unless info.is_a?(Hash) && info['object'].is_a?(Hash)

      defeated = npc_defeated?(npc_id)
      claimable = npc_ko_claimable?(npc_id)
      return false unless defeated || claimable
      # Bound the drop to the room the NPC is in or an adjacent one. The carrying NPC
      # is always a needs NPC (only needs NPCs carry), so it is at most a doorway from
      # its placed room; refuse a drop into a far room the client names. Known limit:
      # the bound is measured from the scenario placement, not the live position, so a
      # carrier made hostile and chased two or more rooms from home would have its KO
      # drop refused; a reload then returns the object to the pick-up room. No shipped
      # scenario does this.
      return false unless npc_can_reach_room?(npc_id, room_id)

      player_state_will_change!
      player_state['room_states'] ||= {}
      player_state['room_states'][room_id] ||= { 'objects_added' => [], 'objects_removed' => [], 'object_states' => {}, 'npc_states' => {} }

      # Record the KO when claimable but not yet recorded: the same trust as the gift
      # KO drop (the server takes isKO from the browser). Match add_item_to_room! and
      # update_npc_state! (review R2 m1): only write the KO record for an NPC actually
      # in the named room, so a client cannot mark an unfought NPC KO'd in a room it
      # was never in. The drop into room_id has already been bounded reachable above.
      if !defeated && claimable && npc_in_room?(npc_id, room_id)
        player_state['room_states'][room_id]['npc_states'] ||= {}
        player_state['room_states'][room_id]['npc_states'][npc_id] ||= {}
        player_state['room_states'][room_id]['npc_states'][npc_id].merge!('isKO' => true, 'currentHP' => 0)
      end

      item = info['object'].deep_dup.except('texture')
             .merge('takeable' => true, 'interactable' => true, 'active' => true, 'visible' => true)
      item = apply_carry_position(item, position)
      player_state['room_states'][room_id]['objects_added'].reject! { |o| o['id'] == item_id }
      player_state['room_states'][room_id]['objects_added'] << item
      carry.delete(npc_id)
      save!
      true
    end

    # True when the object is recorded removed from the room (objects_removed). The
    # carry action writes this at pick-up, so it is the authoritative marker that a
    # carry really happened (review R1 M2).
    def object_removed_from_room?(room_id, item_id)
      return false unless room_id.is_a?(String) && item_id.is_a?(String)

      removed = player_state.dig('room_states', room_id, 'objects_removed')
      removed.is_a?(Array) && removed.include?(item_id)
    end

    # A carried object is set down in the room it was picked up from or a room
    # adjacent to it (the needs system only walks it to a neighbouring room). The
    # controller has already required to_room unlocked, or previewable under roomPreload. The object is server-built
    # from the scenario definition and is ordinary dressing, so this bound only
    # stops a client naming a far room.
    def put_down_room_reachable?(from_room, to_room)
      return true if from_room == to_room

      from_room.is_a?(String) && rooms_connected?(from_room, to_room)
    end

    # Merge the client position onto a put-down item: only finite world pixels are
    # kept, nothing else; otherwise the scenario definition's own position stays.
    def apply_carry_position(item, position)
      return item unless position.is_a?(Hash)

      px = position['px'] || position['x']
      py = position['py'] || position['y']
      return item unless valid_ko_coord?(px) && valid_ko_coord?(py)

      item.merge('position' => { 'px' => px, 'py' => py })
    end

    # Carried items are written only by the four update_room carry actions, never by
    # a client sync, so there is no npcCarry sync merge: an incoming npcCarry delta in
    # sync_state is ignored (the controller drops it), which cannot mint, change or
    # end a carry. The carry action owns the authoritative write (it records the object
    # removed from its origin room), and the serve path (apply_npc_carry!) re-validates
    # every stored carry against the allowlist under full scenario_data, so a stored
    # entry that is not carriable is inert: never served, put down or consumed.

    # Serve a carried object in the carrying NPC's itemsHeld, so it shows in the hand
    # and can be taken. Driven by the npcCarry delta; the object left its origin room
    # via objects_removed at pick-up. A carried item the player has already taken
    # (delivered) is not re-served. Runs under full scenario_data, so this is the
    # authoritative re-validation of every stored carry against the allowlist.
    def apply_npc_carry!(room, _room_id)
      carry = player_state['npcCarry']
      return unless carry.is_a?(Hash) && carry.any? && room['npcs'].is_a?(Array)

      room['npcs'] = room['npcs'].map do |npc|
        next npc unless npc.is_a?(Hash)

        entry = carry[npc['id'].to_s]
        next npc unless entry.is_a?(Hash)

        info = carriable_object_index[entry['itemId']]
        next npc unless info.is_a?(Hash)
        # Serve held only when the carry invariant holds: the object has actually left
        # its origin room (review R1 M2). A stored entry without the matching removal
        # (a forged sync that slipped through) is inert: never served in a hand.
        next npc unless object_removed_from_room?(entry['fromRoom'], entry['itemId'])
        # The carried id sits in the origin room's objects_removed, so delivered_item_ids
        # would wrongly suppress it. Suppress only when the player has actually taken it
        # into their inventory.
        next npc if carried_item_in_inventory?(entry['itemId'])

        existing = npc['itemsHeld'].is_a?(Array) ? npc['itemsHeld'] : []
        next npc if existing.any? { |i| i.is_a?(Hash) && i['id'] == entry['itemId'] }

        held = info['object'].deep_dup.except('texture').merge('takeable' => true)
        npc.merge('itemsHeld' => existing + [held])
      end
    end

    # True when the player holds the carried object in their inventory (they took it
    # from the NPC's hand). Matches the item's scenario id, however the inventory
    # entry wraps it.
    def carried_item_in_inventory?(item_id)
      Array(player_state['inventory']).any? do |inv|
        data = inv.is_a?(Hash) ? (inv['scenarioData'] || inv) : nil
        data.is_a?(Hash) && (data['id'] == item_id || inv['id'] == item_id)
      end
    end

    # Update object state (e.g., container opened, light switched on)
    def update_object_state!(room_id, object_id, state_changes)
      player_state['room_states'] ||= {}
      player_state['room_states'][room_id] ||= { 'objects_added' => [], 'objects_removed' => [], 'object_states' => {}, 'npc_states' => {} }

      # Validate object exists
      unless item_in_room?(room_id, object_id)
        Rails.logger.warn "[BreakEscape] Object #{object_id} not found in room #{room_id}"
        return false
      end

      # Merge state changes
      player_state['room_states'][room_id]['object_states'][object_id] ||= {}
      player_state['room_states'][room_id]['object_states'][object_id].merge!(state_changes)

      save!
      Rails.logger.info "[BreakEscape] Updated object #{object_id} state in room #{room_id}: #{state_changes.inspect}"
      true
    end

    # Update NPC state (e.g., defeated/KO, health changes)
    def update_npc_state!(room_id, npc_id, state_changes)
      player_state['room_states'] ||= {}
      player_state['room_states'][room_id] ||= { 'objects_added' => [], 'objects_removed' => [], 'object_states' => {}, 'npc_states' => {} }

      # Ensure npc_states key exists (for backwards compatibility with existing data)
      player_state['room_states'][room_id]['npc_states'] ||= {}

      # Validate NPC exists in room
      unless npc_in_room?(npc_id, room_id)
        Rails.logger.warn "[BreakEscape] NPC #{npc_id} not found in room #{room_id}"
        return false
      end

      # The game only ever sends true or false. Anything else ("true", 1) would miss the KO check below
      # yet read as a KO in the browser after a reload.
      ko_values = state_changes.respond_to?(:to_h) ? state_changes.to_h.stringify_keys.slice('isKO').values : []
      unless ko_values.all? { |v| [true, false].include?(v) }
        Rails.logger.warn "[BreakEscape] KO state of #{npc_id} refused: not true or false"
        return false
      end

      # Review R4 M1 and m2: a KO only for an NPC the player can have knocked out
      ko_claim = state_changes.respond_to?(:[]) && (state_changes['isKO'] == true || state_changes[:isKO] == true)
      # Gap B: a dropped room-GET met write must not turn the player's own KO away
      # (after the koImmune / phone check, so a refused KO writes nothing)
      npc_met_or_record!(npc_id) if ko_claim && ko_claimable_room_npc_ids.include?(npc_id)
      if ko_claim && !npc_ko_claimable?(npc_id)
        Rails.logger.warn "[BreakEscape] KO of #{npc_id} refused: not met, not a room NPC, or koImmune"
        return false
      end

      # Merge state changes
      player_state['room_states'][room_id]['npc_states'][npc_id] ||= {}
      player_state['room_states'][room_id]['npc_states'][npc_id].merge!(state_changes)

      save!
      Rails.logger.info "[BreakEscape] Updated NPC #{npc_id} state in room #{room_id}: #{state_changes.inspect}"
      true
    end

    # Remove NPC from scene permanently (arrested, surrendered, escorted away)
    def remove_npc_from_scene!(room_id, npc_id)
      player_state['room_states'] ||= {}
      player_state['room_states'][room_id] ||= { 'objects_added' => [], 'objects_removed' => [], 'object_states' => {}, 'npc_states' => {} }
      player_state['room_states'][room_id]['npcs_removed'] ||= []

      unless npc_in_room?(npc_id, room_id)
        Rails.logger.warn "[BreakEscape] NPC #{npc_id} not found in room #{room_id}, cannot remove from scene"
        return false
      end

      unless player_state['room_states'][room_id]['npcs_removed'].include?(npc_id)
        player_state['room_states'][room_id]['npcs_removed'] << npc_id
      end

      save!
      Rails.logger.info "[BreakEscape] NPC #{npc_id} removed from scene in room #{room_id}"
      true
    end

    # Move NPC between rooms. Server and test use only: no route takes it from a client
    # (code review R5 M1), since the room an NPC is served in is what records it as met.
    def move_npc_to_room!(npc_id, from_room_id, to_room_id)
      player_state['room_states'] ||= {}

      # Validate rooms exist and are connected (or NPC is phone-type that can teleport)
      unless rooms_connected?(from_room_id, to_room_id)
        # Check if NPC is phone-type (can be anywhere)
        npc_data = find_npc_in_scenario(npc_id)
        if npc_data && npc_data['npcType'] == 'phone'
          # Phone NPCs can "move" freely (they're not physical)
          Rails.logger.info "[BreakEscape] Phone NPC #{npc_id} can move freely"
        else
          Rails.logger.warn "[BreakEscape] Rooms #{from_room_id} and #{to_room_id} not connected, rejecting NPC move"
          return false
        end
      end

      # Remove NPC from source room
      player_state['room_states'][from_room_id] ||= { 'objects_added' => [], 'objects_removed' => [], 'object_states' => {}, 'npcs_removed' => [] }
      player_state['room_states'][from_room_id]['npcs_removed'] ||= []
      player_state['room_states'][from_room_id]['npcs_removed'] << npc_id unless player_state['room_states'][from_room_id]['npcs_removed'].include?(npc_id)

      # Add NPC to target room
      player_state['room_states'][to_room_id] ||= { 'objects_added' => [], 'objects_removed' => [], 'object_states' => {}, 'npcs_added' => [] }
      player_state['room_states'][to_room_id]['npcs_added'] ||= []

      # Store full NPC data in target room
      npc_data = find_npc_in_scenario(npc_id)
      if npc_data
        # One copy per NPC per room, so repeated moves cannot grow player_state
        added = player_state['room_states'][to_room_id]['npcs_added']
        added.reject! { |npc| npc.is_a?(Hash) && npc['id'] == npc_id }
        added << npc_data.merge('roomId' => to_room_id)
      end

      save!
      Rails.logger.info "[BreakEscape] Moved NPC #{npc_id} from #{from_room_id} to #{to_room_id}"
      true
    end

    # The player's inventory as any response may send it (code review R2 M2): a filtered
    # copy, never the stored array. Start items and picked-up items are stored filtered
    # already; this also covers games created before that, and an item stored any other
    # way. Strips lock answers (requires on answer locks, combination, cryptexConfig.answer),
    # the PIN, generator-only keys, declared grant contents and capture secrets. Keeps
    # contents and everything else the client reads, as the bootstrap always did.
    def client_inventory
      inventory = player_state.is_a?(Hash) ? player_state['inventory'] : nil
      return inventory unless inventory.is_a?(Array)

      inventory.deep_dup.tap do |items|
        filter_inventory_for_client!(items)
        withhold_case_ties!(items) # P10-S1: no unearned cell id in an inventory echo (deduction plan §4.1)
        # Step 2b (plan item 3): author notes never ship. A list of items; Node of a contents list.
        AuthorNotes.strip_notes!(items, ScenarioSchema.at('#/definitions/item/properties/contents'))
      end
    end

    # The stored scenario column, read one way for every capture-recording path (review
    # 6a-server N1): the sync step (apply_capture_sync_step and the biometric merge both run
    # under the narrow sync_state load that has no scenario_data accessor) and the bootstrap
    # writers (run_bootstrap_writers!) both read it here, so the two paths cannot drift to
    # different scenario sources.
    def stored_scenario_data
      # On a full load (GET /scenario, GET /capture_secrets) the scenario_data column is already
      # in memory, so read it and save the extra query (review N1 follow-up). The sync_state row
      # lock loads a narrow column set without it (SYNC_STATE_COLUMNS), so there the attribute is
      # not present and it is fetched. with_lock reloads every column, so the bootstrap path also
      # reads the freshly locked value: one source either way.
      return read_attribute(:scenario_data) if has_attribute?('scenario_data')

      self.class.where(id: id).pick(:scenario_data)
    end

    private

    # True when prepare_bootstrap_state! must take the lock and write. Each check
    # reads only the loaded copy and writes nothing (SYNC_DELTAS_PLAN 2.4). Steps 4
    # and 6a OR in cards_need_repair?, legacy_captures?, unrecorded_shared_logins?
    # and stampable_captures?; until then no bootstrap write is ever needed.
    def bootstrap_state_needs_write?
      cards_need_repair? || legacy_cloned_cards? || legacy_captures? || legacy_phish_evidence? ||
        unrecorded_shared_logins? || stampable_captures? || stranded_npc_carries? ||
        credential_end_globals_stale? || ops_log_clock_stale? || deduction_settle_due? ||
        feed_read_legacy_unstamped? || feed_cells_read_unearned.any?
    end

    # True for a game saved before earned facts waited for the read: no `feedReadLegacy` key yet.
    def feed_read_legacy_unstamped?
      !player_state.key?(EarnedFacts::FEED_READ_LEGACY_KEY)
    end

    # Keeps the facts of every post already served, once. The reader's own fallback (no key, every
    # served fact counts) covers the gap until this runs.
    def stamp_feed_read_legacy!
      return false unless feed_read_legacy_unstamped?

      player_state[EarnedFacts::FEED_READ_LEGACY_KEY] = served_feed_fact_ids.uniq.sort
      true
    end

    # True when the ops log clock key exists and was set ten seconds ago or more, so a reload loop is
    # not a save loop (13.4). A game without the key (no logSources) never answers true.
    def ops_log_clock_stale?
      at = player_state['opsLogClockAt']
      at.is_a?(Numeric) && OpsLog.clock - at.to_i >= OPS_LOG_CLOCK_REFRESH_MS
    end

    # Page load: the client resumes from the saved elapsedMs, so it is true now.
    def refresh_ops_log_clock!
      return false unless ops_log_clock_stale?

      player_state['opsLogClockAt'] = OpsLog.clock
      true
    end

    # True when a carry is still stored at load time. A reload lands on the bootstrap
    # before any room fetch, so a carry that outlived a reload is ended here.
    def stranded_npc_carries?
      carry = player_state['npcCarry']
      carry.is_a?(Hash) && carry.any?
    end

    # Run the bootstrap writers inside the lock (none of which saves) and return
    # whether anything changed. Steps 4 and 6a add repair_saved_cards!,
    # migrate_legacy_captures!, record_shared_logins! and stamp_proven_captures!.
    def run_bootstrap_writers!
      # Each writer reports whether it changed anything, so a lock taken for one does not force a
      # needless save when another was the reason. migrate first, so a legacy heard-share entry
      # exists before the backfill looks for a gap.
      scenario = stored_scenario_data
      # Branch review R1 case F: reconcile a legacy copy (listed, no serverClones) before the repair,
      # so a confirmable one has its record in place and an unconfirmable one is already dropped.
      changed = backfill_legacy_cloned_cards!
      changed = repair_saved_cards! || changed
      changed = migrate_legacy_captures!(scenario: scenario) || changed
      changed = record_shared_logins!(scenario: scenario) || changed
      # Legacy phish evidence (plan sections 9, 9.1): import the client-global build and send facts
      # into the two server stores once, before the stamp, so a returning legacy save is migrated
      # and stamped in one locked pass.
      changed = migrate_legacy_phish_evidence!(scenario: scenario) || changed
      # 6b: an unproven entry whose page evidence now holds is stamped proven: true on the
      # bootstrap, so a secret earned across a reload is served without a fresh sync.
      changed = stamp_proven_captures!(scenario: scenario) || changed
      # End any carry that outlived a reload: the client's needs state is fresh and
      # cannot resume an in-flight carry, so put each carried object back on the floor
      # and free the NPC.
      changed = end_stranded_carries! || changed
      # Keyring K2 (plan 7.1): cache the end-global map for the sync merge and end any invite whose
      # global is already true.
      changed = record_credential_end_globals!(scenario: scenario) || changed
      changed = refresh_ops_log_clock! || changed
      # Personal quests S5: a settle call lost on the network still lands, as pending effects the bootstrap sends
      changed = deduction_settle_due! || changed
      changed = stamp_feed_read_legacy! || changed
      # Deduction §5.14: a feed cell read just before a reload, whose sync never earned it
      changed = earn_read_feed_cells!.any? || changed
      changed
    end

    # End every stored carry by putting its object back where it was picked up
    # (fromRoom, at fromPos when the entry has one, else the scenario position) and
    # dropping the entry. The client then sees the object on the floor and the NPC is
    # free to carry again. Mirrors put_down_carried! (add to objects_added, keep the
    # origin objects_removed), so nothing duplicates. An object the player has already
    # taken into their inventory gets no floor copy (the same guard the carry actions
    # use), so a stranded delivery entry drops without duplicating the item. Returns
    # whether it changed anything.
    def end_stranded_carries!
      carry = player_state['npcCarry']
      return false unless carry.is_a?(Hash) && carry.any?

      player_state_will_change!
      player_state['room_states'] ||= {}
      carry.keys.each do |npc_id|
        entry = carry[npc_id]
        if entry.is_a?(Hash)
          item_id = entry['itemId']
          from_room = entry['fromRoom']
          info = item_id.is_a?(String) ? carriable_object_index[item_id] : nil
          if info.is_a?(Hash) && info['object'].is_a?(Hash) && from_room.is_a?(String) &&
             !carried_item_in_inventory?(item_id)
            room_state = (player_state['room_states'][from_room] ||=
              { 'objects_added' => [], 'objects_removed' => [], 'object_states' => {}, 'npc_states' => {} })
            item = info['object'].deep_dup.except('texture')
                       .merge('takeable' => true, 'interactable' => true, 'active' => true, 'visible' => true)
            # slice C C1: a placed copy goes back to the spot it was lying on, not its
            # scenario position. fromPos is the sanitised server record from pick-up.
            from_pos = entry['fromPos']
            item['position'] = from_pos if from_pos.is_a?(Hash) && from_pos.any?
            room_state['objects_added'].reject! { |o| o['id'] == item_id }
            room_state['objects_added'] << item
          end
        end
        carry.delete(npc_id)
      end
      true
    end

    # Keyring K4 (plan 9 Client): `connect: true` on a served item whose authored credential is a
    # saved connection, set from the scenario's registry before the credential id is stripped.
    # Display only (the sign-in still proves `held` server-side); any other `connect` is dropped.
    def mark_saved_connection!(obj)
      obj.delete('connect')
      id = obj['credential']
      return unless id.is_a?(String)

      entry = CredentialModel.registry(scenario_data)[id]
      obj['connect'] = true if entry.is_a?(Hash) && entry['kind'] == 'saved_connection'
    end

    def filter_inventory_for_client!(obj)
      derive_key_pins_for_client!(obj)
      filter_inventory_walk!(obj)
    end

    def filter_inventory_walk!(obj)
      case obj
      when Hash
        lock_type = obj['lockType']
        self.class.set_pin_length!(obj)
        self.class.strip_lock_answers!(obj)
        self.class.strip_puzzle_graph_keys!(obj)
        BreakEscape::DeclaredGrants.strip_grant_contents!(obj)
        strip_capture_secrets!(obj)
        # The item-level `credential` is a server-only field (CREDENTIAL_KEYRING_PLAN.md section 15):
        # the `held` proof reads it from the stored inventory, the client never needs it (K3 draws
        # Connect from GET /keyring), so it never rides a client inventory copy or echo (R1 m1).
        # K4 (plan 9 Client): a saved connection carries display-only `connect: true` instead, so
        # the file's dialog can offer Connect; never the credential id.
        mark_saved_connection!(obj)
        obj.delete('credential')
        obj.delete('requires') if lock_type && !CARD_REFERENCE_LOCK_TYPES.include?(lock_type)
        obj.each_value { |value| filter_inventory_walk!(value) }
      when Array
        obj.each { |item| filter_inventory_walk!(item) }
      end
    end

    # True when the set is the player's own, or their team's. An unknown shape counts as not
    # held, so a released game fails closed.
    def vm_set_held_by_player?(record)
      return false unless record.respond_to?(:user_id)

      # The host's account class is User; the standalone demo account is DemoUser.
      return false unless player_type.to_s.split('::').last.to_s.end_with?('User')
      return true if record.user_id.present? && record.user_id == player_id

      team = record.respond_to?(:team) ? record.team : nil
      return false unless team.respond_to?(:users)

      team.users.exists?(player_id)
    end

    def sync_vm_set_id_column
      state = player_state.is_a?(String) ? JSON.parse(player_state) : player_state
      self.vm_set_id ||= state&.dig('vm_set_id')&.to_i
    rescue JSON::ParserError
      nil
    end

    # Recorded on completion, and again when a completed game meets more NPCs.
    # Partial loads (sync_state selects a few columns and never changes these)
    # are skipped, because reading a column that wasn't loaded raises.
    def avatar_unlocks_changed?
      return false unless %w[status mission_concluded_at scenario_data player_state].all? { |a| has_attribute?(a) }
      return false unless mission_completed? && player_state.is_a?(Hash)

      new_record? || will_save_change_to_player_state? || will_save_change_to_status? ||
        will_save_change_to_mission_concluded_at?
    end

    # Grow-only: what a completed run unlocked stays unlocked.
    def record_avatar_unlocks
      key = AvatarUnlocks::STATE_KEY
      existing = Array(player_state[key]).select { |e| e.is_a?(Hash) }
      merged = (existing + AvatarUnlocks.for_game(self)).uniq { |e| e['sprite'] }
      player_state[key] = merged unless merged == player_state[key]
    end

    def status_previously_changed_to_completed?
      saved_change_to_status?(to: 'completed')
    end

    def mission_conclusion_previously_changed?
      # Read via saved_changes.key? so this works before the mission_concluded_at
      # migration has been applied. completion_callback_due? ORs this with the
      # status predicate, so a save carrying both still fires once.
      saved_changes.key?('mission_concluded_at') && mission_concluded_at.present?
    end

    # One callback, so a save fires the host hook at most once however many of
    # these conditions it meets: a completion (status) or a conclusion stamp.
    # Task progress is not one of them: on_task_complete owns that.
    def completion_callback_due?
      status_previously_changed_to_completed? ||
        mission_conclusion_previously_changed?
    end

    def fire_completion_callback
      return unless BreakEscape.configuration&.on_game_complete
      BreakEscape.configuration.on_game_complete.call(self)
    rescue => e
      Rails.logger.error "[BreakEscape] on_game_complete hook raised: #{e.class}: #{e.message}"
    end

    # True when the NPC exists in the scenario and its KO was recorded (in whichever
    # room it was reported from: the client reports a KO against the NPC's home room),
    # or its hostility record says KO (review R3 m2)
    # Review R4 M1: either record counts only for an NPC the player could have knocked out
    # (npc_ko_claimable?), so a forged record, or one saved before the rule, opens nothing.
    def npc_defeated?(npc_id)
      return false unless npc_ko_record_present?(npc_id)

      npc_ko_claimable?(npc_id)
    end
    public :npc_defeated?

    # Every NPC id with a KO record that counts (npc_defeated?), for the page to restore from.
    def knocked_out_npc_ids
      recorded = (player_state['room_states'] || {}).values.flat_map do |rs|
        rs.is_a?(Hash) ? (rs['npc_states'] || {}).keys : []
      end
      ids = recorded | (player_state['npcHostility'] || {}).keys
      return [] if ids.empty?

      # npc_defeated? for each, with the scenario walk done once for the whole list
      claimable = ko_claimable_room_npc_ids & Array(player_state['encounteredNPCs'])
      ids.select { |id| !id.empty? && claimable.include?(id) && npc_ko_record_present?(id) }
    end
    public :knocked_out_npc_ids

    # Either KO record exists for the NPC, before any check: cheap (no scenario walk), so the
    # room payload asks it first (review R4 n3)
    def npc_ko_record_present?(npc_id)
      return true if npc_ko_recorded_by_hostility?(npc_id)

      (player_state['room_states'] || {}).values.any? do |rs|
        rs.is_a?(Hash) && rs.dig('npc_states', npc_id, 'isKO') == true
      end
    end

    # Review R3 m2: the KO the client keeps in its hostility record (sync_state, flushed on
    # pagehide) counts too, so a drop is accepted when either KO record has arrived
    def npc_ko_recorded_by_hostility?(npc_id)
      player_state.dig('npcHostility', npc_id, 'ko') == true
    end

    # Review R4 M1 and m2: a KO is a client claim (combat runs in the browser), so the server
    # takes it only for an NPC the player can have fought: one standing in a scenario room (no
    # headless record, and not npcType "phone": a phone NPC listed in a room, such as m03's
    # handler holding a keycard, has no sprite to fight), met (its room was served to the player: track_npc_encounters,
    # which only runs for a room the player may enter), and not koImmune. A hostile NPC follows
    # the player through doors, but it is met first, in its own room. Used by every KO record
    # (update_npc_state!, merge_npc_hostility!, an in-room KO drop) and by every reader.
    def npc_ko_claimable?(npc_id)
      return false unless npc_id.is_a?(String) && !npc_id.empty?
      return false unless Array(player_state['encounteredNPCs']).include?(npc_id)

      ko_claimable_room_npc_ids.include?(npc_id)
    end
    public :npc_ko_claimable?

    # Ids of the scenario's room NPCs that are not koImmune, not nonCombatant (never a punch target) and not phone NPCs. Reads scenario_data when it is
    # loaded; sync_state's narrow load leaves it out, so there the room NPC stubs are read (narrow_room_npc_stubs),
    # as scenario_npc_ids does. Bounded by the scenario.
    def ko_claimable_room_npc_ids
      if has_attribute?(:scenario_data)
        rooms = scenario_data.is_a?(Hash) ? scenario_data['rooms'] : nil
        return Set.new unless rooms.is_a?(Hash)

        ids = Set.new
        rooms.each_value do |room|
          next unless room.is_a?(Hash) && room['npcs'].is_a?(Array)

          room['npcs'].each do |npc|
            next unless npc.is_a?(Hash) && npc['id'].is_a?(String) && npc['koImmune'] != true && npc['nonCombatant'] != true && npc['npcType'] != 'phone'
            next if AccessIdentities.account_only?(npc) # S5c: no person to knock out

            ids << npc['id']
          end
        end
        return ids
      end

      narrow_room_npc_stubs.each_with_object(Set.new) do |npc, ids|
        next unless npc['id'].is_a?(String) && npc['koImmune'] != true && npc['nonCombatant'] != true && npc['npcType'] != 'phone'
        next if AccessIdentities.account_only?(npc) # S5c: no person to knock out

        ids << npc['id']
      end
    end

    # Ids of the scenario's room NPCs with nonCombatant exactly true (a string "true" does not count).
    # Same two read paths as ko_claimable_room_npc_ids. Such an NPC is never hostile.
    def non_combatant_room_npc_ids
      if has_attribute?(:scenario_data)
        rooms = scenario_data.is_a?(Hash) ? scenario_data['rooms'] : nil
        return Set.new unless rooms.is_a?(Hash)

        ids = Set.new
        rooms.each_value do |room|
          next unless room.is_a?(Hash) && room['npcs'].is_a?(Array)

          room['npcs'].each do |npc|
            ids << npc['id'] if npc.is_a?(Hash) && npc['id'].is_a?(String) && npc['nonCombatant'] == true
          end
        end
        return ids
      end

      narrow_room_npc_stubs.each_with_object(Set.new) do |npc, ids|
        ids << npc['id'] if npc['id'].is_a?(String) && npc['nonCombatant'] == true
      end
    end

    # Ids of the scenario's room NPCs whose behavior.hostile sets keepDamageOnRespawn exactly false:
    # a Respawn refills their HP on the client (npc-hostile.js), so a raised HP is legitimate for
    # them. Same two read paths as non_combatant_room_npc_ids.
    def damage_refill_room_npc_ids
      if has_attribute?(:scenario_data)
        rooms = scenario_data.is_a?(Hash) ? scenario_data['rooms'] : nil
        return Set.new unless rooms.is_a?(Hash)

        return rooms.each_value.with_object(Set.new) do |room, ids|
          next unless room.is_a?(Hash) && room['npcs'].is_a?(Array)

          room['npcs'].each do |npc|
            next unless npc.is_a?(Hash) && npc['id'].is_a?(String)

            hostile = npc['behavior'].is_a?(Hash) ? npc['behavior']['hostile'] : nil
            ids << npc['id'] if hostile.is_a?(Hash) && hostile['keepDamageOnRespawn'] == false
          end
        end
      end

      narrow_room_npc_stubs.each_with_object(Set.new) do |npc, ids|
        ids << npc['id'] if npc['id'].is_a?(String) && npc['keepDamageOnRespawn'] == false
      end
    end

    # The saved hostility records for the client (savedNpcHostility): a nonCombatant NPC is
    # always calm and never knocked out, whatever an older or forged record says (nonCombatant
    # review m1, delta t4): hostile and ko are cleared, and the saved fall spot and pose go.
    def npc_hostility_for_client
      saved = player_state['npcHostility']
      return saved unless saved.is_a?(Hash) && saved.any?

      calm = non_combatant_room_npc_ids
      return saved if calm.empty?

      saved.to_h do |npc_id, rec|
        next [npc_id, rec] unless calm.include?(npc_id) && rec.is_a?(Hash)

        [npc_id, rec.except('facing', 'koRoom', 'koX', 'koY').merge('hostile' => false, 'ko' => false)]
      end
    end
    public :npc_hostility_for_client

    # The scenario's room NPCs as { 'id', 'koImmune', 'nonCombatant', 'accountOnly', 'npcType' } stubs, read without loading
    # scenario_data (sync_state's narrow load). jsonb_each / jsonb_array_elements /
    # jsonb_build_object only, so it runs on PostgreSQL 9.5 (jsonpath needs 12). Bounded by the scenario.
    NARROW_ROOM_NPC_STUBS_SQL = <<~SQL.squish
      SELECT jsonb_build_object('id', n.npc -> 'id', 'koImmune', n.npc -> 'koImmune', 'nonCombatant', n.npc -> 'nonCombatant', 'accountOnly', n.npc -> 'accountOnly', 'npcType', n.npc -> 'npcType', 'keepDamageOnRespawn', n.npc #> '{behavior,hostile,keepDamageOnRespawn}')
      FROM break_escape_games g
      CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(g.scenario_data -> 'rooms') = 'object'
                                         THEN g.scenario_data -> 'rooms' ELSE '{}'::jsonb END) AS r(room_id, room)
      CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r.room) = 'object' AND jsonb_typeof(r.room -> 'npcs') = 'array'
                                                   THEN r.room -> 'npcs' ELSE '[]'::jsonb END) AS n(npc)
      WHERE g.id = ? AND jsonb_typeof(n.npc) = 'object'
    SQL

    def narrow_room_npc_stubs
      sql = self.class.sanitize_sql_array([NARROW_ROOM_NPC_STUBS_SQL, id])
      self.class.connection.select_values(sql).map { |v| v.is_a?(String) ? JSON.parse(v) : v }
    end

    # Review R3 m2: a held item (by id) that has already left the NPC: dropped into any room
    # (objects_added), picked up from one (objects_removed), or in the inventory
    def npc_held_item_delivered?(item_id)
      return false if item_id.blank?

      delivered_item_ids.include?(item_id)
    end

    # Every item id that has left an NPC or the scenario: dropped into a room (objects_added),
    # picked up from one (objects_removed), or in the inventory. One walk of the player state.
    def delivered_item_ids
      ids = Set.new
      (player_state['room_states'] || {}).each_value do |rs|
        next unless rs.is_a?(Hash)

        Array(rs['objects_added']).each { |o| ids << o['id'] if o.is_a?(Hash) && o['id'].is_a?(String) }
        Array(rs['objects_removed']).each { |id| ids << id if id.is_a?(String) }
      end
      ids.merge(handed_in_item_ids)
      Array(player_state['inventory']).each do |i|
        next unless i.is_a?(Hash)

        ids << i['id'] if i['id'].is_a?(String)
        sid = i.dig('scenarioData', 'id')
        ids << sid if sid.is_a?(String)
      end
      ids
    end

    # S8 tail: drop already-delivered item ids from the itemsHeld of each KO'd NPC in the room payload.
    # Copies the NPC hash (NPCs from npcs_added are shared with player_state). A live NPC is untouched.
    def strip_delivered_from_ko_npcs!(room)
      return unless room['npcs'].is_a?(Array)

      delivered = nil
      room['npcs'] = room['npcs'].map do |npc|
        next npc unless npc.is_a?(Hash) && npc['itemsHeld'].is_a?(Array) && !npc['itemsHeld'].empty?
        next npc unless npc['id'].is_a?(String) && npc_defeated?(npc['id'])

        delivered ||= delivered_item_ids
        kept = npc['itemsHeld'].reject { |i| i.is_a?(Hash) && i['id'].is_a?(String) && delivered.include?(i['id']) }
        kept.size == npc['itemsHeld'].size ? npc : npc.merge('itemsHeld' => kept)
      end
    end

    # Review R3 m2: the ids of a KO'd NPC's held items that never reached a room or the player,
    # for the room payload (`koDropPending`), so the client drops them again after a reload.
    # Bounded by the NPC's itemsHeld (every room NPC's held item has an id from game creation,
    # review R4 m1; one with none, in a game made before that, is left out).
    # Review R4 n3: an NPC with no KO record (nearly all of them) costs two hash lookups and a
    # walk of the room states; the claim check and the delivered walk run only for a KO'd NPC,
    # and the caller may pass the delivered set so one room load walks the state once.
    def npc_ko_drop_pending_ids(npc, delivered = nil)
      return [] unless npc.is_a?(Hash) && npc['id'].is_a?(String) && npc['koImmune'] != true && npc['nonCombatant'] != true
      return [] unless npc['itemsHeld'].is_a?(Array) && !npc['itemsHeld'].empty?
      return [] unless npc_ko_record_present?(npc['id']) && npc_ko_claimable?(npc['id'])

      delivered ||= delivered_item_ids
      npc['itemsHeld'].filter_map do |i|
        id = i.is_a?(Hash) ? i['id'] : nil
        i = scenario_held_entry(npc['id'], i)
        # Server trust S8: a gated entry is not owed while its giveRequires is unmet (unless koDrop)
        id if id.is_a?(String) && !id.empty? && !delivered.include?(id) && npc_held_item_ko_droppable?(i)
      end
    end

    # The client copy of a gated entry carries `giveRequires: true`, not the spec (review R2 m5); the
    # gate is read from the scenario's own entry for that NPC.
    def scenario_held_entry(npc_id, entry)
      return entry unless entry.is_a?(Hash) && entry['giveRequires'] == true

      record = find_npc_in_scenario(npc_id)
      (record && Array(record['itemsHeld']).find { |h| h.is_a?(Hash) && h['id'] == entry['id'] }) || entry
    end

    # Review R2 m3: right after a KO is recorded, the ids of this NPC's gated entries (no koDrop)
    # whose gate is already met and that have not been delivered. The KO sync answer carries them
    # so the client drops them without a room reload.
    def npc_ko_gate_released_ids(npc_id)
      npc = find_npc_in_scenario(npc_id)
      return [] unless npc.is_a?(Hash) && npc_ko_record_present?(npc_id) && npc_ko_claimable?(npc_id)

      delivered = delivered_item_ids
      Array(npc['itemsHeld']).filter_map do |i|
        next unless i.is_a?(Hash) && i.key?('giveRequires') && i['koDrop'] != true && i['id'].is_a?(String)

        i['id'] if !delivered.include?(i['id']) && npc_give_requires_met?(i)
      end
    end
    public :npc_ko_gate_released_ids

    # Review R3 m2: the released ids of npc_ko_gate_released_ids with the text fields each one has
    # (a note's text, a file's content), keyed by id. The gate is met, so this shows the player
    # nothing the entry will not show on the next room load. Built as every item answer is: from a
    # filtered copy, through item_for_answer. Ids with no text field are left out.
    def npc_ko_gate_released_fields(npc_id, ids = npc_ko_gate_released_ids(npc_id))
      npc = find_npc_in_scenario(npc_id)
      return {} unless npc.is_a?(Hash)

      Array(npc['itemsHeld']).each_with_object({}) do |i, fields|
        next unless i.is_a?(Hash) && ids.include?(i['id'])

        copy = i.deep_dup
        filter_requires_and_contents_recursive(copy)
        found = self.class.released_text_fields(item_for_answer(copy))
        fields[i['id']] = found if found
      end
    end
    public :npc_ko_gate_released_fields

    # Server trust S8 (SERVER_TRUST_FIX_PLAN.md S8, Personal Quests E-GH): an itemsHeld entry's
    # `giveRequires` is a ServerEvidence spec that must be met before the NPC hands the item over
    # (a give or a pickpocket, the npc branch of GamesController#validate_item_collectible). An
    # entry without the key is ungated. Reads records only.
    def npc_give_requires_met?(held_item)
      return true unless held_item.is_a?(Hash) && held_item.key?('giveRequires')

      BreakEscape::ServerEvidence.met?(self, held_item['giveRequires'])
    end
    public :npc_give_requires_met?

    # A KO releases a gated entry only once its gate is met, or when the entry says koDrop: true.
    def npc_held_item_ko_droppable?(held_item)
      return true unless held_item.is_a?(Hash) && held_item.key?('giveRequires')

      held_item['koDrop'] == true || npc_give_requires_met?(held_item)
    end
    public :npc_held_item_ko_droppable?

    # The room NPC list with `koDropPending` on each KO'd NPC that still owes items (copies).
    # `only` limits it to those ids: the room action and a door unlock call it again for the NPCs
    # the same load has just recorded as met (code review R5 m1), so an old save whose KO'd NPC
    # had no met record re-drops on the first load, not the second.
    def with_ko_drop_pending(npcs, only: nil)
      delivered = nil
      npcs.map do |npc|
        next npc if only && !(npc.is_a?(Hash) && only.include?(npc['id']))

        # One delivered walk per room load, and only once a KO'd NPC needs it (review R4 n3)
        if delivered.nil? && npc.is_a?(Hash) && npc['id'].is_a?(String) && npc_ko_record_present?(npc['id'])
          delivered = delivered_item_ids
        end
        pending = npc_ko_drop_pending_ids(npc, delivered)
        pending.empty? ? npc : npc.merge('koDropPending' => pending)
      end
    end
    public :with_ko_drop_pending

    # Review R2 M1 (FRIENDFACE_PHONE_ITEM_CODE_REVIEW_R2.md): an NPC-sourced room add is a KO drop,
    # or an item the NPC offers, from an NPC the player has met. Also asked of a stored drop
    # when it is picked up, for a save made before the rule.
    # Server trust S8: an entry with an unmet giveRequires is refused either way, unless koDrop lets a KO
    # release it.
    def npc_room_drop_allowed?(npc_id, held_item)
      return npc_held_item_ko_droppable?(held_item) if npc_defeated?(npc_id)

      Array(player_state['encounteredNPCs']).include?(npc_id) &&
        held_item.is_a?(Hash) && npc_offers_item?(npc_id, held_item['type']) && npc_give_requires_met?(held_item)
    end
    public :npc_room_drop_allowed?

    # Check if NPC exists in a room (scenario or moved)
    def npc_in_room?(npc_id, room_id)
      # Check scenario data
      room = scenario_data.dig('rooms', room_id)
      return false unless room

      scenario_has_npc = room['npcs']&.any? { |npc| npc['id'] == npc_id && !AccessIdentities.account_only?(npc) } # S5c

      # Check if NPC was removed from this room
      removed = player_state.dig('room_states', room_id, 'npcs_removed')&.include?(npc_id)

      # Check if NPC was added to this room
      added = player_state.dig('room_states', room_id, 'npcs_added')&.any? { |npc| npc['id'] == npc_id }

      (scenario_has_npc && !removed) || added
    end

    # The ids of the rooms an NPC is placed in by the scenario (minus a permanent
    # removal, plus a permanent add). Bounded by the scenario.
    def npc_scenario_room_ids(npc_id)
      ids = Set.new
      rooms = scenario_data.is_a?(Hash) ? scenario_data['rooms'] : nil
      return ids unless rooms.is_a?(Hash)

      rooms.each_key do |room_id|
        ids << room_id if npc_in_room?(npc_id, room_id)
      end
      ids
    end

    # True when an NPC can reach a room for a carry action: it is placed in that
    # room, or in a room adjacent to it. The server cannot see a needs NPC's live
    # simulated position, only its scenario placement. Same-or-adjacent is a server
    # bound, not what the client does: an unleashed needs walker searches every loaded
    # room for a source and can cross several doors (needsKnownRooms trips too), so a
    # far legitimate walk is refused here. It does refuse a client that names a far,
    # unreachable room. Backlog: docs/IDEAS_BACKLOG.md ("roomId fix").
    def npc_can_reach_room?(npc_id, room_id)
      return false unless npc_id.is_a?(String) && room_id.is_a?(String)
      return true if npc_in_room?(npc_id, room_id)

      npc_scenario_room_ids(npc_id).any? { |placed| rooms_connected?(placed, room_id) }
    end

    # Check if item exists in a room
    def item_in_room?(room_id, item_id)
      room = scenario_data.dig('rooms', room_id)
      return false unless room

      # IDs are always stamped at game creation by stamp_scenario_object_ids!
      scenario_has_item = room['objects']&.any? { |obj| obj['id'] == item_id }

      # Check added objects
      added = player_state.dig('room_states', room_id, 'objects_added')&.any? { |obj| obj['id'] == item_id }

      # Check if removed
      removed = player_state.dig('room_states', room_id, 'objects_removed')&.include?(item_id)

      (scenario_has_item && !removed) || added
    end

    # Check if two rooms are connected
    def rooms_connected?(room1_id, room2_id)
      room1 = scenario_data.dig('rooms', room1_id)
      room2 = scenario_data.dig('rooms', room2_id)

      return false unless room1 && room2

      # An exit may name one room or a list of rooms (several doors on one wall)
      room1_connections = (room1['connections']&.values || []).flat_map { |v| Array(v) }
      room2_connections = (room2['connections']&.values || []).flat_map { |v| Array(v) }

      room1_connections.include?(room2_id) || room2_connections.include?(room1_id)
    end

    # Tooling-only pin of the player character (scenario_data['player']['pinnedSprite']).
    # tools/playtest/new-game.rb stamps it on a take or playtest game so the game wears that
    # avatar whatever the account's saved choice is, and the shared demo account never has to
    # be swapped. Nothing a client sends can write it (proved in
    # test/controllers/break_escape/pinned_sprite_client_paths_test.rb), and creating a game
    # strips any marker the template output carries, so only tooling writes it afterwards. Returns the key when it is a real sprite in
    # the avatar catalogue (the one the preference menu validates against), else nil, so a
    # missing or bogus marker means today's behaviour, redirect included.
    def pinned_sprite
      self.class.pinned_sprite_in(scenario_data)
    end

    def self.pinned_sprite_in(sd)
      key = sd.is_a?(Hash) && sd['player'].is_a?(Hash) ? sd['player']['pinnedSprite'] : nil
      return nil unless key.is_a?(String) && key.match?(/\A[a-z0-9_-]+\z/)

      # A mission may also offer an avatar no NPC wears (an exact validSprites key, such as the
      # noir starters): the preference menu lists it, the catalogue doesn't.
      return key if AvatarUnlocks.catalogue.key?(key) || AvatarUnlocks.listed_avatars(sd).key?(key)

      nil
    end

    # A doorStyle value as the browser may see it: a style id string, or a Hash cut to the two
    # documented keys (style, tint; systems/door-styles.js). Anything else becomes nil.
    def self.slice_door_style(spec)
      return spec if spec.is_a?(String)
      return spec.slice('style', 'tint') if spec.is_a?(Hash)

      nil
    end

    # A wallTop value as the browser may see it (systems/wall-tops.js): a material string, or a Hash
    # cut to material and tint, each kept only when it is a String. Anything else becomes nil.
    def self.slice_wall_top(spec)
      return spec if spec.is_a?(String)
      return spec.slice('material', 'tint').select { |_, v| v.is_a?(String) } if spec.is_a?(Hash)

      nil
    end

    # Removes the tooling-only marker from scenario data (template output, bootstrap JSON).
    def self.strip_pinned_sprite!(sd)
      sd['player'].delete('pinnedSprite') if sd.is_a?(Hash) && sd['player'].is_a?(Hash)
      sd
    end

    # Removes the other tooling-only marker, ttsScenario (TtsService.scenario_folder): only
    # tools/playtest/swap-scenario-game.rb sets it, after rendering. Template output never carries it.
    def self.strip_tts_scenario!(sd)
      sd.delete('ttsScenario') if sd.is_a?(Hash)
      sd
    end

    # Why games#show must send the player to the configuration screen before this game: nil when it
    # need not (a pinned game wears its pin whatever the saved choice is), else :not_selected or
    # :invalid. games#show and tools/playtest/lib/avatar_swap.rb both ask this one method.
    def sprite_choice_problem(preference)
      return nil if pinned_sprite
      return :not_selected unless preference.sprite_selected?

      :invalid unless preference.sprite_valid_for_scenario?(scenario_data)
    end

    # Server-side copy of the old game's pin (a restart keeps the tooling-pinned avatar).
    def carry_pinned_sprite_from(old_game)
      pin = old_game.pinned_sprite
      return unless pin

      sd = scenario_data.deep_dup
      sd['player'] = (sd['player'].is_a?(Hash) ? sd['player'] : {}).merge('pinnedSprite' => pin, 'spriteSheet' => pin)
      update_column(:scenario_data, sd)
    end

    def sprite_choice_needed?(preference)
      !sprite_choice_problem(preference).nil?
    end

    # The sprite the game page puts in breakEscapeConfig.playerSprite: the pin, else the
    # player's saved choice for this mission.
    def player_sprite_for(preference)
      pinned_sprite || preference&.sprite_for_scenario(scenario_data)
    end

    public :pinned_sprite, :player_sprite_for, :sprite_choice_problem, :sprite_choice_needed?, :carry_pinned_sprite_from

    # A topic case's people whom the player has met carry their picture's source (`face`), since rooms' NPCs are
    # stripped above and a reload would leave the casebook grey until each room loads. Someone not met gets none.
    def add_met_faces!(filtered)
      return unless BreakEscape::TopicClues.on?(scenario_data)

      people = filtered.dig('social', 'people')
      Array(people).each do |person|
        next unless person.is_a?(Hash)

        id = person['npcId'] || person['npc'] || person['id']
        npc = npc_encountered?(id) && find_npc_in_scenario(id)
        next unless npc

        person['face'] = npc.slice('spriteSheet', 'spriteTalk', 'avatar')
      end
    end

    # Sprite sheet keys for every NPC with a world sprite (npcType person or both,
    # defaulting to 'hacker' as npc-sprites.js does) plus the scenario's player sprite.
    def character_sprite_keys
      (scenario_data['rooms'] || {}).values
        .select { |room| room.is_a?(Hash) }
        .flat_map { |room| room['npcs'].is_a?(Array) ? room['npcs'] : [] }
        .select { |npc| npc.is_a?(Hash) && %w[person both].include?(npc['npcType']) && !AccessIdentities.account_only?(npc) } # S5c
        .map { |npc| npc['spriteSheet'].presence || 'hacker' }
        .push(scenario_data.dig('player', 'spriteSheet').presence)
        .compact
        .uniq
    end

    # find_npc_in_scenario is defined once, in the public section below, on top of
    # scenario_npc_records (this file used to define it twice; Ruby kept the later one).

    # Check if an item is already in the player's inventory (see ItemIdentity.held_in?)
    def item_in_inventory?(item, inventory)
      BreakEscape::ItemIdentity.held_in?(item, inventory)
    end

    # Check if an NPC has a specific item in their itemsHeld array
    # Used for security validation when adding items to rooms
    def npc_has_item?(npc_data, item)
      !find_npc_held_item(npc_data, item).nil?
    end

    # The server's id for one of an NPC's itemsHeld entries: its authored or stamped id, or for
    # a held item with none (a save from before stamp_scenario_object_ids! named them) the id
    # a fresh game stamps, `<npcId>_held_<n>`. Never a client value. `held_item` is the entry
    # find_npc_held_item returned, so it is found by identity.
    def npc_held_item_server_id(npc_data, held_item)
      return held_item['id'] if held_item['id'].present?

      index = Array(npc_data['itemsHeld']).index { |h| h.equal?(held_item) }
      index && "#{npc_data['id']}_held_#{index}"
    end

    # Return the itemsHeld entry (scenario definition) matching the given item, or nil.
    def find_npc_held_item(npc_data, item)
      return nil unless npc_data['itemsHeld'].present?

      item_type = item['type']
      item_id = BreakEscape::ItemIdentity.identity_candidates(item).first
      item_name = item['name']

      # The exact id wins: two held items may share a type and a name (EH1's blank raffle cards),
      # and the name match below would answer with the first of them.
      exact = item_id.present? && npc_data['itemsHeld'].find do |held_item|
        held_item.is_a?(Hash) && held_item['type'] == item_type &&
          BreakEscape::ItemIdentity.identity_candidates(held_item).first.to_s == item_id.to_s
      end
      return exact if exact

      npc_data['itemsHeld'].find do |held_item|
        held_type = held_item['type']
        held_id = BreakEscape::ItemIdentity.identity_candidates(held_item).first
        held_name = held_item['name']

        # Must match type
        next false unless held_type == item_type

        # If both have IDs, match by ID
        if item_id.present? && held_id.present?
          return held_item if held_id.to_s == item_id.to_s
        end

        # If both have names, match by name
        if item_name.present? && held_name.present?
          return held_item if held_name.to_s == item_name.to_s
        end

        # If no ID or name, match by type only
        if item_id.blank? && item_name.blank?
          return held_item
        end

        false
      end
    end

    public

    # Health management
    def update_health!(value)
      player_state['health'] = value.clamp(0, 100)
      save!
    end

    # Scenario data access
    def room_data(room_id)
      scenario_data.dig('rooms', room_id)
    end

    # Resolve a flag reference ("vm_name:flag_n") to its actual value from the
    # top-level "flags" section of the scenario.  Returns nil if unresolvable.
    def resolve_flag_ref(ref)
      return nil unless ref.is_a?(String) && ref.include?(':')
      vm_name, flag_key = ref.split(':', 2)
      scenario_data.dig('flags', vm_name, flag_key)
    end

    # Run the access model loader, then stamp object ids (ACCESS_MODEL_PLAN.md,
    # step 1), then expand NPC awareness and habits (slice 9.1, 5.2), last so it sees
    # the ids the server's own owner lookup sees. generate_scenario_data calls it once
    # at creation; a test that hand-writes scenario_data calls it through
    # create_access_game, because generate_scenario_data returns at once when
    # scenario_data is already set. All three steps are idempotent.
    def prepare_scenario_data!
      return unless scenario_data.is_a?(Hash)

      normalise_access_model!
      stamp_scenario_object_ids!
      BreakEscape::NpcHabits.expand!(scenario_data)
    end

    # Step 7. Stamp the current format number onto data that carries none, at creation. A caller
    # that supplied scenario_data with formatVersion: 0 (an upgrader test wanting an old game)
    # keeps 0, because 0 is truthy in Ruby. Generated data (no formatVersion) is stamped with
    # current, but only once current is non-zero (a rename step has landed). At current 0 (step 7)
    # the whole subsystem is inert: version_of reads a missing key as 0, so stamping 0 would only
    # mutate otherwise-untouched hand-set scenario_data for no behavioural gain. So nothing is
    # written at current 0 and a game created without a formatVersion keeps its data byte for byte.
    def stamp_format_version
      return unless scenario_data.is_a?(Hash)

      cur = BreakEscape::FormatUpgrade.current
      return if cur.zero?

      scenario_data['formatVersion'] ||= cur
    end

    # Step 7. Bring a stored game up to the current format at load time, under the row lock. Called
    # from set_game and from every other path that reads scenario_data without set_game. A game
    # already at current costs one integer comparison and takes no lock. A game stored above current
    # (or with an unreadable formatVersion) is never loaded: version_of raises Unreadable and the
    # too-new guard raises TooNew, which the caller turns into the refusal. prepare_scenario_data!
    # runs again only when a step actually changed scenario_data, so an unprepared game stays
    # unprepared and a prepared one keeps the ids and fills it was played with.
    def ensure_current_format!
      stored = BreakEscape::FormatUpgrade.version_of(scenario_data)
      cur = BreakEscape::FormatUpgrade.current
      raise BreakEscape::FormatUpgrade::TooNew.new(stored, cur) if stored > cur
      if stored == cur
        memoise_lure_globals!
        memoise_reset_mail_globals!
        memoise_helpdesk_burn_globals!
        memoise_quest_closed_by_globals!
        memoise_hearsay_stance_vars!
        memoise_record_global_names!
        return
      end

      with_lock do
        reload
        cur = BreakEscape::FormatUpgrade.current
        stored = BreakEscape::FormatUpgrade.version_of(scenario_data)
        raise BreakEscape::FormatUpgrade::TooNew.new(stored, cur) if stored > cur
        next if stored == cur

        result = BreakEscape::FormatUpgrade.upgrade!(scenario_data, player_state)
        prepare_scenario_data! if result[:scenario_changed]
        seed_lure_globals!(scenario_data) # L2: an upgrade may have added or renamed a lure target
        seed_reset_mail_globals!(scenario_data)
        seed_helpdesk_burn_globals!(scenario_data)
        seed_quest_closed_by_globals!(scenario_data)
        seed_hearsay_stance_vars!(scenario_data)
        seed_record_global_memos!
        save!
      end
    end

    # An NPC has an account when creds.username is a non-empty string (section 3).
    def self.account_holder?(npc)
      return false unless npc.is_a?(Hash)

      creds = npc['creds']
      creds.is_a?(Hash) && creds['username'].is_a?(String) && !creds['username'].strip.empty?
    end

    # The card an NPC carries: creds.card, or rfidCard for scenario data that
    # predates the loader (section 3).
    def self.npc_card(npc)
      return nil unless npc.is_a?(Hash)

      card = npc['creds'].is_a?(Hash) ? npc['creds']['card'] : nil
      card = npc['rfidCard'] unless card.is_a?(Hash)
      card.is_a?(Hash) ? card : nil
    end

    # The ids of room objects (contents included) that something else in the full scenario names
    # (see ReferencedObjects). Memoised per scenario content and ink mtimes across requests.
    def referenced_object_ids
      BreakEscape::ReferencedObjects.ids(scenario_data)
    end

    # Marks each object in a room copy (contents included) whose id is named elsewhere with
    # `referenced: true`. The client keeps a scenario object with no text or action of its own live
    # when it is referenced (card 20b). Runs after the filtering, so a stripped container's
    # contents are not marked and no id from a room not yet served leaves the server.
    def mark_referenced_objects!(room)
      return unless room.is_a?(Hash)

      referenced = referenced_object_ids
      mark = lambda do |list|
        Array(list).each do |obj|
          next unless obj.is_a?(Hash)

          obj['referenced'] = true if obj['id'].is_a?(String) && referenced.include?(obj['id'])
          mark.call(obj['contents'])
        end
      end
      mark.call(room['objects'])
    end

    FIGHT_DIFFICULTIES = %w[story standard hard].freeze

    # The fight difficulty the scenario itself calls for, decided over the whole scenario (every room's
    # NPCs, which the bootstrap strips): an explicit combat.fightDifficulty wins, else "standard" when any
    # NPC authors a behavior.hostile block (bystander: true aside), else "story". The browser adds only the player's Story toggle
    # on top (hostile-config.js resolveFightDifficulty). One word from a fixed set: it says nothing about
    # which room holds a hostile. Mirrors scenarioAuthorsHostiles in systems/hostile-config.js.
    # The client learns one bit from it: whether any NPC is hostile-capable. Account-only NPCs (no person
    # behind them) are skipped.
    def resolved_fight_difficulty
      combat = scenario_data['combat']
      dial = combat.is_a?(Hash) ? combat['fightDifficulty'] : nil
      return dial if FIGHT_DIFFICULTIES.include?(dial)

      lists = [scenario_data['npcs']]
      rooms = scenario_data['rooms']
      lists.concat(rooms.values.map { |room| room.is_a?(Hash) ? room['npcs'] : nil }) if rooms.is_a?(Hash)
      authors = lists.any? do |list|
        list.is_a?(Array) && list.any? { |n| n.is_a?(Hash) && !AccessIdentities.account_only?(n) && authored_fighter?(n) }
      end
      authors ? 'standard' : 'story'
    end

    # Mirrors isAuthoredFighter in systems/hostile-config.js: a behavior.hostile block makes its NPC a fighter,
    # unless it says bystander: true (an untrained NPC who only takes a chase leash).
    def authored_fighter?(npc)
      hostile = npc['behavior'].is_a?(Hash) ? npc['behavior']['hostile'] : nil
      hostile.is_a?(Hash) && hostile['bystander'] != true
    end

    # The debrief freeze's one question about the whole scenario (systems/ending-check.js): does any event mapping,
    # room NPCs' included, carry endingCheck: true? The bootstrap drops room NPCs, so the browser cannot see it.
    # true or false, or nil where no other debrief route could apply (no concluding aim and no disableClose
    # mapping anywhere), which the client reads as unknown (its safe state). Sent only as
    # window.breakEscapeConfig.hasEndingMapping (games/show.html.erb), worked out on every page load, so a game
    # already in progress gets it on its next load; the scenario bootstrap is unchanged. Nothing else about the
    # mappings is sent.
    def ending_mapping_answer
      marked = false
      forced = false
      stack = [scenario_data]
      until stack.empty? || (marked && forced)
        node = stack.pop
        if node.is_a?(Hash)
          event_mapping_configs(node).each do |m|
            marked ||= m['endingCheck'] == true
            forced ||= m['disableClose'] == true
          end
          stack.concat(node.values)
        elsif node.is_a?(Array)
          stack.concat(node)
        end
      end
      return true if marked

      forced || conclusion_aim_or_nil ? false : nil
    end

    # One node's event mapping configs as npc-manager.js reads them: eventMappings, or the singular eventMapping when
    # eventMappings is absent (registerNPC), each as an array or a { pattern => config } object
    # (_normalizeEventMappings; a string config is a bare target knot).
    def event_mapping_configs(node)
      list = node['eventMappings']
      list = node['eventMapping'] if [nil, false, '', 0].include?(list) # what the browser's !npc.eventMappings covers
      list = list.values if list.is_a?(Hash)
      list.is_a?(Array) ? list.grep(Hash) : []
    end
    private :event_mapping_configs

    def filtered_scenario_for_bootstrap
      # Returns scenario data without room contents for lazy-loading
      # This significantly reduces initial payload by only sending metadata
      filtered = scenario_data.deep_dup
      self.class.strip_pinned_sprite!(filtered) # tooling state, not for the browser
      # The debrief answer goes in the page config only (ending_mapping_answer); an authored one never reaches the
      # browser. No scenario authors it, so the bootstrap is what it was.
      filtered.delete('hasEndingMapping')
      filtered['doorStyle'] = self.class.slice_door_style(filtered['doorStyle']) if filtered.key?('doorStyle')
      filtered['wallTop'] = self.class.slice_wall_top(filtered['wallTop']) if filtered.key?('wallTop')
      # endChoices.nextMission never reaches the browser: GET /end_choices answers with what this player may open
      filtered['endChoices'] = EndChoices.slice_for_client(filtered['endChoices']) if filtered.key?('endChoices')

      # The fight difficulty over the whole scenario (the NPCs are stripped below, so the browser
      # cannot work it out from rooms it has not loaded). A plain word, never in player_state.
      # Sent only when it is not "story": the client's own fallback (no hostile authored, or the explicit
      # combat.fightDifficulty already in this hash) also gives "story", so a scenario with no hostiles
      # keeps a byte-identical bootstrap (the ops goldens compare it).
      resolved = resolved_fight_difficulty
      unless resolved == 'story'
        filtered['combat'] = (filtered['combat'].is_a?(Hash) ? filtered['combat'] : {}).merge('resolvedFightDifficulty' => resolved)
      end

      # Character atlases the client should preload. NPCs are stripped below, so
      # send only their sprite keys (see public/break_escape/js/systems/character-textures.js).
      filtered['characterSprites'] = character_sprite_keys

      # Remove all room contents - they'll be lazy-loaded via /room/:room_id endpoint
      unlocked_rooms = player_state['unlockedRooms'] || []
      if filtered['rooms'].present?
        filtered['rooms'].each do |room_id, room_data|
          # Keep only essential fields for navigation and metadata
          # keyPins MUST be included: Door locks need pin configuration at interaction time,
          # before the connected room is lazy-loaded. Without keyPins here, lockpicking uses random pins.
          kept_fields = {}
          # maxAttempts..showKeyboard are the password/PIN pad options (not secret): door pads read them from here.
          # chatBackground: person-chat falls back to the room's image before the room is lazy-loaded.
          # lighting: the room's lighting block (mode, ambient, emitters, variants) — not secret.
          # The client's door-spill needs it to know whether a still-unloaded room is lit, so
          # light leaks under a closed door into a lit room (but not into a dark motion room).
          # lockedHint: the door's "how to get the key" line (not secret); unlock-system.js
          # appends it to the locked toast, so it must survive the bootstrap filter (lab R3 F1).
          # pinLength: digits on a PIN door's pad (not secret); the controller fills it from
          # `requires` when it strips the PIN, so a 5-digit door gets a 5-digit pad.
          # lockoutSeconds: a password lock's opt-in lockout length (a number, not secret), so a
          # password door's pad can lock out before its room loads.
          # access, acceptsUIDOnly: an rfid door's role list and whether a UID-only copy opens it
          # (access model 4.1). They name roles and NPC ids, nothing secret.
          # dustable, dustHint: a PIN door's opt-in to fingerprint-kit dusting and its hint line
          # (neither is secret), so a door pad that opens before its room loads sees them (pin dust R1 M1).
          # requiresSample (and, only when it is true, biometricMatchThreshold): a biometric door's S10
          # flag and its match threshold (neither is secret), so the reader's refusal path and its
          # threshold match the server's. Non-opted doors keep the client default threshold.
          # wrongPinHint: a PIN door's opt-in line after a wrong PIN (not secret, never the code), so a door pad that opens before its room loads shows it.
          # outdoor: an outdoor room's open sides, backdrop key and feather width (systems/outdoor-rooms.js; not secret), so
          # a room's open joins are known before its neighbour loads. Present only on rooms that opt in.
          # cryptexConfig: a cryptex door's wheels (wheelCount, alphabets, hintStrip, wornRings,
          # maxAttempts), so its pad shows the right wheels before the room loads (unlock gaps
          # R1 M2). Its old `answer` field is stripped here and again by the controller filter.
          # doorStyle: a room's door style and tint (not secret), so the doorway drawn from a loaded
          # neighbour already shows the owner room's tint (door-styles.js, S2).
          # wallTop: the room's wall-top material and tint (not secret); wall-tops.js paints the room's sheet
          # when the tileset is bound, which can come before the room's own data has loaded.
          %w[type connections locked lockType requires difficulty door_sign keyPins lockedHint pickable wardedMessage ambientSound ambientVolume
             maxAttempts lockoutSeconds passwordHint showHint postitNote showPostit showKeyboard pinLength chatBackground lighting doorStyle
             access acceptsUIDOnly cryptexConfig dustable dustHint requiresSample wrongPinHint].each do |field|
            kept_fields[field] = room_data[field] if room_data.key?(field)
          end
          # doorStyle travels as a style id or { style, tint } only; anything else nested in it stays server-side
          kept_fields['doorStyle'] = self.class.slice_door_style(room_data['doorStyle']) if room_data.key?('doorStyle')
          # wallTop travels as a material string or { material, tint } only, and only when the room sets it
          kept_fields['wallTop'] = self.class.slice_wall_top(room_data['wallTop']) if room_data.key?('wallTop')
          # doorStyles: the doors[] entries that carry a doorStyle, as { connectedRoom, direction, doorStyle }
          # only (the bootstrap drops `doors`, which may hold locks), so both sides of a doorway resolve the
          # same style before either room loads.
          if room_data['doors'].is_a?(Array)
            styled = room_data['doors'].select { |d| d.is_a?(Hash) && !d['doorStyle'].nil? }
                                       .map { |d| d.slice('connectedRoom', 'direction').merge('doorStyle' => self.class.slice_door_style(d['doorStyle'])) }
            kept_fields['doorStyles'] = styled unless styled.empty?
            # doorTiles: the doors[] entries that pin a north or south door to a wall tile (doors.js pinnedDoorX),
            # cut to these three keys. Both rooms must know the tile before either room loads.
            pinned = room_data['doors'].select { |d| d.is_a?(Hash) && d['tile'].is_a?(Integer) && d['connectedRoom'].is_a?(String) && %w[north south].include?(d['direction']) }
                                       .map { |d| d.slice('connectedRoom', 'direction', 'tile') }
            kept_fields['doorTiles'] = pinned unless pinned.empty?
          end
          # Only the three documented keys (an authoring `_comment` or anything else stays server-side)
          kept_fields['outdoor'] = room_data['outdoor'].slice('openSides', 'backdrop', 'joinFeatherPx') if room_data['outdoor'].is_a?(Hash)
          # The threshold travels only with an opted-in lock; every other biometric door keeps the
          # client's 0.4 default exactly as before S10 (R2 MINOR 1).
          if room_data['requiresSample'] == true && room_data.key?('biometricMatchThreshold')
            kept_fields['biometricMatchThreshold'] = room_data['biometricMatchThreshold']
          end
          # combatOpen: this room's door lock may open with a hostile on the player (unlock-system.js
          # refuseForFight; not secret). Kept only when exactly true, so nothing else travels under the name.
          kept_fields['combatOpen'] = true if room_data['combatOpen'] == true
          strip_account_only_people!(kept_fields)
          # Second step (S8c): kind and owner only, as authored; and who opened a gated door.
          step = room_data['secondStep']
          kept_fields['secondStep'] = step.slice('kind', 'owner') if step.is_a?(Hash)
          unless unlocked_rooms.include?(room_id)
            opener = npc_step_opener_for(room_id)
            kept_fields['npcStepOpener'] = opener unless opener.nil?
          end
          self.class.strip_lock_answers!(kept_fields)
          # A pad lock's answer never leaves this method: fill the PIN pad length first, then drop
          # `requires` unless it names a card, as GamesController#filter_requires_recursive does
          # again on the way out. Doing it here too means the client-bound bootstrap is safe on
          # every path that calls this method, not only the one the controller wraps.
          self.class.set_pin_length!(kept_fields)
          # A key door with no authored keyPins gets the seeded set its key carries (derived, never stored)
          derive_key_pins_for_client!(kept_fields)
          lock_type = kept_fields['lockType']
          if lock_type.is_a?(String) && !CARD_REFERENCE_LOCK_TYPES.include?(lock_type)
            kept_fields.delete('requires')
          end

          # A motion-sensor room is lit only when someone's actually in it. NPCs are stripped
          # from the lazy payload, so expose just whether a present (non-phone, non-hidden) NPC
          # occupies the room, for the door-spill's before-loaded fallback.
          npcs = room_data['npcs']
          if npcs.is_a?(Array)
            kept_fields['hasPresentNpc'] = npcs.any? do |n|
              n.is_a?(Hash) && n['npcType'] != 'phone' && !AccessIdentities.account_only?(n) && !(n['behavior'].is_a?(Hash) && n['behavior']['initiallyHidden'])
            end
          end

          # If the player has already unlocked this room, mark it as unlocked so the
          # client renders the door as passable on session restore.
          kept_fields['locked'] = false if unlocked_rooms.include?(room_id)

          # Replace room data with filtered version
          filtered['rooms'][room_id] = kept_fields
        end
      end

      # Strip targetFlags from objectives — these are the expected flag answers and
      # must never be sent to the client (they would trivially allow completion bypass).
      filtered['objectives'] = filter_target_flags(filtered['objectives']) if filtered['objectives'].present?

      # Strip top-level flag values — client must never see actual flag answers.
      filtered.delete('flags')

      # Step 3: acknowledgedClues is an authoring record (each reason is a spoiler, though not a
      # secret). No client code reads it; it never ships.
      filtered.delete('acknowledgedClues')

      # Account profiles (access model 5.1) are served only by GET /container against a
      # sign-in session, never in the bootstrap. policies and defaultPolicy hold no
      # secrets and ship as authored (5.5).
      filtered.delete('accountProfiles')

      # The top-level roles (slice 9.1, 5.2; slice 9.2 adds its own keys): default
      # awareness levels by role. Nothing in the browser reads it.
      filtered.delete('roles')

      # EH1 player roles: the role page reads them through Game#role_public_view; the game page
      # needs none of them, and another role's items never reach the browser. Where the assistant
      # works on people, the page gets what the player's own role may use it on, and no more.
      filtered.delete('playerRoles')
      own_role = player_role_assistant_view
      filtered['playerRoles'] = [own_role] if own_role

      # EH1 blank cards: the unplaced cards, their members and the page flaws stay on the server;
      # GET /writable_cards names only the members the player knows.
      filtered.delete('techniqueDeductions') # EH1: answers and cards; GET /technique_deductions lists open ones
      # captureRecheck: the client sends a repeat capture again, so a second card can be looked at
      filtered['captureRecheck'] = true if filtered.delete('writableCards')

      # Credential keyring (CREDENTIAL_KEYRING_PLAN.md section 6): the top-level `credentials`
      # registry is server-only. No answer sends it whole; the keyring reaches the client only
      # through GET /keyring, one proven entry at a time.
      filtered.delete('credentials')

      # Networks (slice 9.3a, section 6): a network's name and what it exposes reach the
      # browser only through GET /network and GET /container, for a foothold or session
      # the server holds.
      withhold_network_keys!(filtered)

      # Slice 9.2 C (8.3): a feed post's fact travels with its post, never in the bootstrap
      withhold_feed_facts!(filtered)
      # S7 review R1-S1: and an item's or a flag reward's fact until it is earned
      withhold_unearned_facts!(filtered)
      # A found account's seeded mail ships only once the account is found (GET /found_mail otherwise)
      withhold_found_mail!(filtered)
      # A postTexts post ships empty and marked; GET /osint_texts fills it at a reached workstation
      withhold_topic_post_texts!(filtered)
      # P10-S1 (deduction plan §4.1): social.deduction ships only as its public view, unearned cells
      # and every tie to one are withheld. Returns at once without a case.
      apply_deduction_public_view!(filtered)
      # Mythos clues: the hearsay entries the people run has noted so far (after the public view, which would drop them)
      inject_mythos_clue_entries!(filtered)
      # Topic cases: the casebook's portraits don't wait for a room to load
      add_met_faces!(filtered)
      # Doom bar (design section 3.7): `doom` ships as its public view only. Nothing without the block.
      apply_doom_public_view!(filtered)
      # T5 tide events: the whole block stays on the server (the deal, the marks, the pool). The browser learns an
      # event only when the server writes its due global.
      filtered.delete('tideEvents')

      # Strip every authored capture secret from the bootstrap: a landing page's capture (the
      # phished portal password), an NPC's usePayload, a mapping's addCapture and an
      # add_capture action's capture, wherever they sit (top-level npcs, phoneNPCs, timers).
      # The browser must not hold one until the capture is earned. The real secret is served
      # by GET /capture_secrets once the server's own se_captures record shows the capture
      # was made (see capture_secrets_for_client). The capture's address, host, note and the
      # revealSecret flag are not secret and stay.
      strip_capture_secrets!(filtered)
      # Attachment foothold: which person's computer a landed attachment takes stays on the server.
      withhold_phish_foothold_hosts!(filtered)

      # S8c R1: a headless record (social.characters.*.emailRecord, a mail contact's emailRecord)
      # keeps only the shipped habits, as a room NPC does: approvesPrompts and promptPatience
      # decide whether a lock's owner approves a prompt and never reach the browser.
      withhold_headless_habits!(filtered)

      # A declared grant's contents (a timer's give_item, a triggerOnInteract reward) are
      # served from the held item, never shipped. GamesController#filter_requires_recursive
      # strips them again as a second line of defence.
      BreakEscape::DeclaredGrants.strip_all_grant_contents!(filtered)

      forms = helpdesk_forms_for_client
      filtered['helpdeskForms'] = forms unless forms.nil?

      # Keys served outside a room (top-level NPC itemsHeld, email records, timer grants, start items)
      # get their pins too. Room requires are gone by now, so the rooms above are left as they are.
      derive_key_pins_for_client!(filtered)

      filtered
    end

    # social.captures.revealSecret is true: the only switch under which a captured secret is
    # served (GET /capture_secrets) or stored in a capture's note (a heard share, sub-slice H)
    def reveal_capture_secret?
      social = scenario_data['social']
      captures_cfg = social.is_a?(Hash) ? social['captures'] : nil
      captures_cfg.is_a?(Hash) && captures_cfg['revealSecret'] == true
    end

    # { target_id => secret } for every SE credential capture the server's own persisted
    # se_captures record shows was earned, with the secret read from the authored
    # (unfiltered) scenario_data. Empty unless social.captures.revealSecret is true, so an
    # awareness lab reusing the minigame never serves it. This trusts the server's persisted
    # record of the client-computed verdict (se_captures is written only when a phish lands
    # and is synced to the server), not a bare request claim: a fresh game, whose persisted
    # se_captures is empty, gets nothing.
    # The server-owned capture record (sync deltas R2, 6a). Entries live in
    # player_state['seCaptures'], written only by the server's own capture steps
    # (CaptureProofs#record_capture! and the heard-share composition). An old save whose
    # captures still sit in the legacy globalVariables.se_captures global is read in place until
    # the bootstrap migrates it, so main's serving path and its tests see the same entries either
    # way. The reader never writes.
    def se_captures_record
      record = player_state['seCaptures']
      return record if record.is_a?(Hash)

      legacy = player_state.dig('globalVariables', 'se_captures')
      return {} unless legacy.is_a?(Hash)

      # A legacy globalVariables.se_captures is a pre-deploy save, earned under the old rules, so
      # every kept entry is grandfathered revealable (the bootstrap migration stamps proven: true
      # the same way). Marked in a copy so capture_revealable? serves it; nothing is written, and
      # the migration replaces this fallback on the first bootstrap.
      legacy.each_with_object({}) do |(target_id, entry), out|
        out[target_id] = entry.is_a?(Hash) ? entry.merge('proven' => true) : entry
      end
    end

    def capture_secrets_for_client
      return {} unless reveal_capture_secret?

      social = scenario_data['social']

      earned = se_captures_record
      return {} unless earned.is_a?(Hash) && earned.any?

      # The authored secrets, by the capture address they were authored beside.
      by_address = {}
      only_secret = nil
      secret_count = 0
      pages = social['landingPages']
      (pages.is_a?(Array) ? pages : []).each do |page|
        cap = page.is_a?(Hash) ? page['capture'] : nil
        next unless cap.is_a?(Hash)

        secret = cap['secret']
        next unless secret.is_a?(String) && !secret.empty?

        addr = cap['address']
        by_address[addr] = secret if addr.is_a?(String) && !addr.empty?
        only_secret = secret
        secret_count += 1
      end

      # Account holders with a capture route (access model 5.6), by normalised username.
      # A scenario with no landing-page secret still gets this pass.
      by_username = account_capture_passwords
      # An entry whose target id no capture route declares cannot have been earned (engine
      # plan section 6), so it is skipped, and the single-secret fallback answers only for a
      # declared one.
      declared = declared_capture_target_ids
      phish_targets = CaptureModel.phish_target_ids(scenario_data).to_set
      authored = authored_capture_secrets

      out = {}
      earned.each do |target_id, entry|
        next unless entry.is_a?(Hash)
        next if entry['kind'] && entry['kind'] != 'credential'
        next unless declared.include?(target_id.to_s)
        # 6b: a capture recorded on a client claim alone is not served until its evidence holds.
        # Entries recorded under 6a are stamped proven: true and stay revealable.
        next unless capture_revealable?(entry, scenario: scenario_data)

        address = entry['address']
        secret = by_address[address]
        secret ||= by_username[self.class.normalise_username(address)] if address.is_a?(String)
        # The single-secret fallback counts landing-page captures only: a phish target's.
        secret ||= only_secret if secret_count == 1 && phish_targets.include?(target_id.to_s)
        secret ||= authored_capture_secret(authored[target_id.to_s], proven: entry['proven'] == true)
        out[target_id] = secret if secret
      end
      out
    end

    # The authored secret of a capture that is not an account password: a usePayload.secret, a
    # mapping's addCapture.secret or an add_capture action's capture.secret (a PIN read over a
    # shoulder at a keypad, a code copied off a desk), found by its target id (a usePayload
    # by usepayload_captures). Never an account's: a writer on an account
    # holder, or whose address is an account's username, is served by the account pass with
    # its capture proofs. A writer with a `proof` is served only once that proof holds. A
    # secret that is a hard-access value (a password or PIN lock code, a Wi-Fi PSK, an RFID or
    # biometric requires, or a flag) with no proof is never served on the capture record alone,
    # as the account gate withholds a password that opens something (account_capture_served?).
    #
    # Rogue WiFi latch: a proof on a retrievable device (latched_proof?) stays held for an entry
    # already stored proven, so taking the device back never takes back a past capture.
    def authored_capture_secret(entry, proven: false)
      return nil unless entry

      proof = entry[:proof]
      if proof.is_a?(Hash)
        return entry[:secret] if proven && latched_proof?(proof)

        return capture_proof_holds?(proof) ? entry[:secret] : nil
      end
      # A hard-access value is withheld whether or not the scenario declares proofs. A secret
      # that opens nothing (an event-gated PIN for a badge-only door) still serves: the cheat
      # policy keeps that best-effort (q78), it only saves the player time.
      return nil if hard_access_capture_value?(entry[:secret])

      entry[:secret]
    end

    # Whether a capture secret is a value that grants hard access if known: the code of a
    # password or PIN lock, the requires of an RFID or biometric lock, a Wi-Fi PSK, or a flag.
    # Memoised per request (the set is read from the authored scenario, which does not change).
    def hard_access_capture_value?(secret)
      return false unless secret.is_a?(String) && !secret.empty?

      CaptureModel.lock_answer?(@hard_access_capture_values ||= CaptureModel.hard_access_values(scenario_data), secret)
    end

    # { target_id => { secret:, address:, proof: } } for every non-account capture writer with
    # an authored secret, first writer per target id. Read from the authored scenario_data.
    # Memoised per request: the scenario is fixed, so this is recomputed only once a poll.
    def authored_capture_secrets
      @authored_capture_secrets ||= build_authored_capture_secrets
    end

    def build_authored_capture_secrets
      holders = self.class.scenario_room_npcs(scenario_data).select { |npc| self.class.account_holder?(npc) }
      usernames = holders.map { |npc| self.class.normalise_username(npc['creds']['username']) }.to_set
      out = {}
      add = lambda do |id, capture|
        secret = capture['secret']
        next unless id.is_a?(String) && !id.empty? && secret.is_a?(String) && !secret.empty?
        next if capture['address'].is_a?(String) && usernames.include?(self.class.normalise_username(capture['address']))

        out[id] ||= { secret: secret, address: capture['address'], proof: capture['proof'] }
      end
      CaptureModel.each_capture_writer(scenario_data) do |capture, _kind, _path, owner|
        next if owner && holders.any? { |npc| npc.equal?(owner) }

        add.call(capture['targetId'], capture)
      end
      self.class.scenario_room_npcs(scenario_data).each do |npc|
        payload = npc['usePayload']
        next unless payload.is_a?(Hash) && !self.class.account_holder?(npc)

        usepayload_captures(npc, payload).each { |id, capture| add.call(id, capture) }
      end
      out
    end

    # The captures a usePayload fills, as [target_id, capture] pairs. With its own targetId the
    # payload fills that one. Otherwise it fills each addCapture mapping on the same NPC, and the
    # server reads each mapping's own gate: npc-manager.js overlays the payload onto the mapping's
    # addCapture (the mapping is the base, the payload overrides), so the mapping's proof and
    # address hold unless the payload carries its own (review R1 minor 1). The secret comes from
    # the payload; the mapping has none of its own on a usePayload NPC.
    def usepayload_captures(npc, payload)
      own = payload['targetId']
      return [[own, payload]] if own.is_a?(String) && !own.empty?

      Array(npc['eventMappings']).filter_map do |mapping|
        add_capture = mapping.is_a?(Hash) ? mapping['addCapture'] : nil
        next nil unless add_capture.is_a?(Hash)

        id = add_capture['targetId']
        next nil unless id.is_a?(String) && !id.empty?

        [id, add_capture.merge(payload)]
      end
    end

    # { normalised username => password } for each room NPC with an account and a
    # capture route: an eventMappings[].addCapture on that NPC, or a usePayload (which
    # the loader fills from creds). No other account's password is ever served. In a
    # scenario that declares capture proofs, an account whose password opens something
    # is left out until one of its proofs holds (CaptureProofs#account_capture_served?).
    def account_capture_passwords
      out = {}
      self.class.scenario_room_npcs(scenario_data).each do |npc|
        next unless self.class.account_holder?(npc)

        password = npc['creds']['password']
        next unless password.is_a?(String) && !password.empty?

        # Slice 9.2 sub-slice H (9.1): an account the player heard shared counts as a capture
        # route whose proof holds; the proof is the server's own record of a heard "done"
        shared = Array(player_state['sharedLogins']).include?(npc['id'])
        next unless shared || self.class.capture_route?(npc)
        # Capture proofs (engine plan section 6): both readers of this map, the account pass
        # of capture_secrets_for_client and NetworkAccess#account_capture_usernames, inherit it.
        next unless shared || account_capture_served?(npc)

        out[self.class.normalise_username(npc['creds']['username'])] = password
      end
      out
    end

    def self.capture_route?(npc)
      return true if npc['usePayload'].is_a?(Hash)

      mappings = npc['eventMappings']
      mappings.is_a?(Array) && mappings.any? { |m| m.is_a?(Hash) && m['addCapture'].is_a?(Hash) }
    end

    # Usernames compare trimmed and case-insensitively (section 3), at most 64 characters (section 6).
    def self.normalise_username(value)
      value.to_s.strip.downcase[0, 64]
    end

    # Every NPC listed under rooms.<id>.npcs, the only records allowed role and creds.
    def self.scenario_room_npcs(data)
      rooms = data.is_a?(Hash) ? data['rooms'] : nil
      return [] unless rooms.is_a?(Hash)

      rooms.values.flat_map do |room|
        room.is_a?(Hash) && room['npcs'].is_a?(Array) ? room['npcs'].select { |npc| npc.is_a?(Hash) } : []
      end
    end

    def filtered_room_data(room_id)
      room = room_data(room_id)&.deep_dup
      return nil unless room

      # The authored objects before the player's changes, so the slots of those taken can be held
      authored = room['objects'].is_a?(Array) ? room['objects'].dup : []

      # Apply dynamic room state changes (delta overlay)
      apply_room_state_changes!(room, room_id)
      gone = authored_objects_gone(authored, room, room_id)

      # S5c: an account with no person behind it is never a room NPC in any answer.
      room['npcs'].reject! { |npc| AccessIdentities.account_only?(npc) } if room['npcs'].is_a?(Array)

      # PQ S7a: rite figures, altar objects and the boss and wave scaling exist only after the stamp
      apply_finale_payload!(room)
      slot_gaps = room_slot_gaps(authored, gone, room)

      # Remove ONLY the 'requires' field (the solution) and locked 'contents'
      # Keep lockType, locked, observations visible to client. The work plans built on the way
      # share one object index (review R1 M1).
      # Cutless keys take their lock's pins and pin-less key locks get seeded ones, first, while
      # `requires` is still there to match on.
      derive_key_pins_for_client!(room)
      BreakEscape::AccessWork.with_index(scenario_data) { filter_requires_and_contents_recursive(room) }

      # Phone-call config from the current scenario (Mission#current_call_configs):
      # a game started before a contact gained its `call`/`callLabel` keeps the old
      # snapshot, yet the ink is served live, so the matching #place_call has no entry
      # to dial and an ending that dials to close soft-locks. Overlay the live config
      # onto the NPC so an in-progress game can still place the call. Narrow — call
      # config only, nothing the player has changed. Reads scenario_data on every
      # request, so it works for games already in progress.
      apply_current_call_config!(room)

      # Account tiles on each sign-in PC (access model 5.3).
      attach_login_accounts!(room['objects'])

      # Networks (slice 9.3a, section 6): no network membership ships; a jack says
      # whether a device is planted in it.
      room.delete('network')
      attach_network_state!(room['objects'])

      # Step 2b (plan item 3): author notes never ship. Strip them from the room copy (already a
      # deep_dup), after this method's own filtering, with the Node of a room. Covers GET /room/:id,
      # the door answer's roomData from POST /unlock (serve_opened_room) and POST /npc_workaround.
      BreakEscape::AuthorNotes.strip_notes!(room, BreakEscape::ScenarioSchema.at('#/definitions/room'))

      # wallTop travels as a material string or { material, tint } only, as in the bootstrap
      room['wallTop'] = self.class.slice_wall_top(room['wallTop']) if room.key?('wallTop')

      # P10-S1 (deduction plan §4.1): in a case, no item, object or hook in the room ties to a cell
      withhold_case_ties!(room)

      # Card 20b: which objects something else in the scenario names (rooms.js keeps those live)
      mark_referenced_objects!(room)

      # Map slots the player's taken objects held (rooms.js holds them empty): set last, so no filter above sees it
      room['slotGaps'] = slot_gaps if slot_gaps.any?

      room
    end

    # The authored objects that apply_room_state_changes! took out of the room: taken, collected, planted,
    # carried by an NPC or removed by a story action. An object matching a start item is left out unless it
    # was recorded removed, since the inventory filter hid it from the first load and it never held a slot.
    def authored_objects_gone(authored, room, room_id)
      return [] if authored.empty?

      kept = served_object_set(room)
      removed_ids = Array(player_state.dig('room_states', room_id, 'objects_removed'))
      start_items = Array(scenario_data['startItemsInInventory'])
      authored.select do |obj|
        next false if !obj.is_a?(Hash) || kept.include?(obj)
        # No slot of its own: a patch-panel jack, a hiddenWith overlay, a table (its items are never taken out)
        next false if obj['panelOf'] || obj['hiddenWith'] || obj.key?('tableItems')

        removed_ids.include?(obj['id']) || start_items.empty? || !item_in_inventory?(obj, start_items)
      end
    end

    # The room's served objects as an identity set (apply_room_state_changes! filters in place)
    def served_object_set(room)
      Set.new.compare_by_identity.merge(Array(room['objects']))
    end

    # The slot list rooms.js reads (slotGaps): for each object gone, only what matches it to a map slot (its
    # type, a string sprite, an "as-type:" position) and `at`, the index in the served list it stood before.
    # `at` counts served objects only, so an object withheld from this answer leaves no gap in the numbers, and
    # an object the finale filter withholds (apply_finale_payload!) is never listed. Nothing is stored.
    def room_slot_gaps(authored, gone, room)
      return [] if gone.empty?

      # The finale filter, run on the gone objects alone: one it would withhold is not listed
      probe = { 'objects' => gone.dup }
      apply_finale_payload!(probe)
      listable = Set.new.compare_by_identity.merge(probe['objects'])
      served = served_object_set(room)
      at = 0
      authored.each_with_object([]) do |obj, gaps|
        if served.include?(obj)
          at += 1
        elsif listable.include?(obj)
          gaps << slot_gap_entry(obj, at)
        end
      end
    end

    def slot_gap_entry(obj, at)
      entry = { 'type' => obj['type'].to_s }
      entry['sprite'] = obj['sprite'] if obj['sprite'].is_a?(String)
      position = obj['position']
      entry['position'] = position if position.is_a?(String) && position.start_with?('as-type:')
      entry['at'] = at
      entry
    end

    # The finale payload (PQ S7a, plan 2.5). Before the stamp every rite NPC and altar object is removed, the same in every
    # deal. After it, rite figures stay for the standing members, altar objects for the altar members, each boss's HP is
    # scaled by the wrong KOs, and every wave NPC's HP by the waves over three. Reads only the stamped record.
    def apply_finale_payload!(room)
      return unless respond_to?(:deduction_quests_case?) && deduction_quests_case?

      cfg = deduction_accusation_config
      rite = cfg['riteMembers'].is_a?(Hash) ? cfg['riteMembers'] : {}
      altar = cfg['altarObjects'].is_a?(Hash) ? cfg['altarObjects'] : {}
      bosses = Array(cfg['finaleBoss'])
      waves = Array(cfg['waveNpcs'])
      return if rite.empty? && altar.empty? && bosses.empty? && waves.empty?

      finale = deduction_finale? ? deduction_record['finale'] : nil
      keep_figures = finale ? rite.select { |m, _| Array(finale['standing']).include?(m) }.values : []
      keep_altar = finale ? altar.select { |m, _| Array(finale['altar']).include?(m) }.values : []
      room['npcs'].reject! { |n| n.is_a?(Hash) && rite.value?(n['id']) && !keep_figures.include?(n['id']) } if room['npcs'].is_a?(Array)
      room['objects'].reject! { |o| o.is_a?(Hash) && altar.value?(o['id']) && !keep_altar.include?(o['id']) } if room['objects'].is_a?(Array)
      return unless finale && room['npcs'].is_a?(Array)

      # A figure still standing is a fair target for the revolver once hostile (deduction_rite_figure_standing?)
      room['npcs'].each { |n| n['riteFigure'] = true if n.is_a?(Hash) && keep_figures.include?(n['id']) }

      boss_mult = 1 + (cfg['bossPerWrongKo'] || 0.2).to_f * Array(finale['wronged']).length
      tier_waves = [finale['tierIndex'].to_i, 3].min
      over = [tier_waves + Array(finale['altar']).length - 3, 0].max
      wave_mult = 1 + (cfg['waveOverflowHp'] || 0.25).to_f * over
      room['npcs'].each do |n|
        next unless n.is_a?(Hash) && n['behavior'].is_a?(Hash) && n['behavior']['hostile'].is_a?(Hash)

        mult = bosses.include?(n['id']) ? boss_mult : (waves.include?(n['id']) ? wave_mult : 1)
        next if mult == 1

        h = n['behavior']['hostile']
        %w[maxHP startHP].each { |k| h[k] = (h[k] * mult).round if h[k].is_a?(Numeric) }
      end
    end

    # Overlay the current scenario's phone-call config onto a room's NPCs, so a game
    # whose snapshot predates a contact's `call`/`callLabel` can still place the call
    # the live ink's #place_call asks for (see the call site in filtered_room_data and
    # Mission#current_call_configs). Only `call` and `callLabel` are touched, and only
    # when the current scenario defines them; everything else in the snapshot stands.
    def apply_current_call_config!(room)
      return unless room['npcs'].is_a?(Array)

      configs = mission&.current_call_configs
      return if configs.blank?

      room['npcs'].each do |npc|
        next unless npc.is_a?(Hash)

        cfg = configs[npc['id']]
        next unless cfg

        npc['call'] = cfg['call'] if cfg.key?('call')
        npc['callLabel'] = cfg['callLabel'] if cfg.key?('callLabel')
      end
    end

    # Place knocked-out NPCs where they fell (D5). Driven by the KO position stored on
    # each npcHostility record (merge_ko_position!). A same-room KO moves the native
    # NPC to its fall spot; a cross-room KO strips the NPC from its home room here and,
    # when this is the room it fell in, injects a copy of its scenario def at that spot.
    def apply_ko_positions!(room, room_id)
      positions = ko_positions
      return if positions.empty?

      if room['npcs'].is_a?(Array)
        room['npcs'] = room['npcs'].filter_map do |npc|
          pos = npc.is_a?(Hash) ? positions[npc['id']] : nil
          next npc unless pos

          ko_room, kx, ky = pos
          # Serve the fall spot in the form the client reads: createNPCSprite places
          # the sprite via calculateNPCWorldPosition(npc.position), so a top-level x,y
          # is ignored. px,py are absolute world pixels and land the body centre there
          # (createNPCSprite in npc-sprites.js), which is the frame koX,koY was captured in.
          ko_room == room_id ? npc.merge('position' => { 'px' => kx, 'py' => ky }) : nil
        end
      end

      delivered = nil
      positions.each do |npc_id, (ko_room, kx, ky)|
        next unless ko_room == room_id
        next if room['npcs'].is_a?(Array) && room['npcs'].any? { |n| n.is_a?(Hash) && n['id'] == npc_id }

        npc_def = find_npc_in_scenario(npc_id)
        next unless npc_def.is_a?(Hash)

        injected = npc_def.deep_dup.merge(
          # Absolute world pixels the client reads (see the same-room branch above);
          # overwrites the scenario def's tile position so the body lands where it fell.
          'position' => { 'px' => kx, 'py' => ky }, 'isKO' => true, 'currentHP' => 0
        )
        # Strip held items a real KO already dropped to the floor (objects_added) or that
        # reached the player: the scenario def still lists them, but on a
        # cross-room injection they must not be resurrected on the summoned body. Matches
        # the delivered-item suppression a native room NPC gets in filtered_room_data.
        if injected['itemsHeld'].is_a?(Array) && !injected['itemsHeld'].empty?
          delivered ||= delivered_item_ids
          injected['itemsHeld'] = injected['itemsHeld'].reject do |i|
            i.is_a?(Hash) && i['id'].is_a?(String) && delivered.include?(i['id'])
          end
        end

        room['npcs'] ||= []
        room['npcs'] << injected
      end
    end

    # { npc_id => [koRoom, koX, koY] } for every KO'd NPC whose hostility record holds
    # a stored fall position. The values were validated at store time (ko_position_from).
    # This serve path trusts the write-time reachability gate (ko_room_reachable?): it does
    # not re-check koRoom against unlockedRooms, so if that set ever becomes shrinkable, the
    # serve path must re-check reachability here.
    def ko_positions
      hostility = player_state['npcHostility']
      return {} unless hostility.is_a?(Hash)

      calm = nil
      hostility.each_with_object({}) do |(npc_id, entry), out|
        next unless npc_id.is_a?(String) && entry.is_a?(Hash) && entry['ko'] == true
        # A nonCombatant NPC is never knocked out: a stale saved fall spot must not move it
        next if (calm ||= non_combatant_room_npc_ids).include?(npc_id)

        room_id = entry['koRoom']
        kx = entry['koX']
        ky = entry['koY']
        next unless room_id.is_a?(String) && kx.is_a?(Numeric) && ky.is_a?(Numeric)
        # Re-check the room against the live scenario: a scenario edited
        # mid-game could drop koRoom, and an entry pointing at a gone room would strip the
        # NPC from its home room (apply_ko_positions!) without ever being re-injected. Skip
        # it instead, so the NPC is served at home, still KO'd, rather than lost.
        next unless scenario_room_ids.include?(room_id)

        out[npc_id] = [room_id, kx, ky]
      end
    end

    # Apply room_states delta to room data
    def apply_room_state_changes!(room, room_id)
      # Apply room_states delta (removals, additions, state changes) if an entry exists.
      if player_state['room_states']&.key?(room_id)
        room_state = player_state['room_states'][room_id]

        # Apply object removals
        if room_state['objects_removed'].present?
          removed_ids = room_state['objects_removed']
          room['objects']&.reject! { |obj| removed_ids.include?(obj['id']) }
        end

        # Apply object additions
        if room_state['objects_added'].present?
          room['objects'] ||= []
          # Copies, as for npcs_added below: the filters after this (planted devices,
          # withheld fields, object states) edit room data in place, and these records
          # belong to player_state, which a later save would persist.
          room['objects'].concat(room_state['objects_added'].deep_dup)
        end

        # Apply object state changes
        if room_state['object_states'].present?
          room['objects']&.each do |obj|
            if room_state['object_states'][obj['id']]
              obj.merge!(room_state['object_states'][obj['id']])
            end
          end
        end

        # Apply NPC removals
        if room_state['npcs_removed'].present?
          room['npcs']&.reject! { |npc| room_state['npcs_removed'].include?(npc['id']) }
        end

        # Apply NPC additions
        if room_state['npcs_added'].present?
          room['npcs'] ||= []
          # Copies: the filter withholds NPC fields in place (access model 5.6), and
          # these records belong to player_state, which a later save would persist.
          room['npcs'].concat(room_state['npcs_added'].deep_dup)
        end

        # Apply NPC state changes
        if room_state['npc_states'].present?
          room['npcs']&.each do |npc|
            if room_state['npc_states'][npc['id']]
              npc.merge!(room_state['npc_states'][npc['id']])
            end
          end
        end
      end

      # Place knocked-out NPCs where they fell (D5), always, regardless of a
      # room_states entry: a same-room KO moves the NPC to koX,koY; a cross-room KO
      # takes the NPC out of its home room and injects it into the room it fell in.
      apply_ko_positions!(room, room_id)

      # These filters always run regardless of whether a room_states entry exists,
      # so that items/notes already collected in a previous session are suppressed
      # even when objects_removed was never written (e.g. StateSync beat removeItemFromRoom).

      # Filter out items that are already in player's inventory
      if player_state['inventory'].present? && room['objects'].present?
        room['objects'].reject! { |obj| item_in_inventory?(obj, player_state['inventory']) }
      end

      # A device planted in a jack is in no room (slice 9.3a, 4.1)
      hide_planted_devices!(room)

      # Filter out takeable notes whose content the player has already collected.
      # Only filter takeable notes (non-takeable notes, e.g. fixed signs, always appear).
      # Match on name+text together because note titles are not guaranteed unique.
      if player_state['notes'].present? && room['objects'].present?
        saved_notes = player_state['notes']
        room['objects'].reject! do |obj|
          next false unless obj['type'] == 'notes' && obj['takeable']
          obj_name = obj['name'].to_s
          obj_text = obj['text'].to_s
          saved_notes.any? do |n|
            n['title'].to_s == obj_name &&
              (obj_text.empty? || n['text'].to_s.start_with?(obj_text))
          end
        end
      end

      # An NPC's itemsHeld comes from the scenario every time, so drop what that NPC
      # has already given the player. Only the give record is used (not the
      # inventory), so an item the player never received from this NPC stays.
      given_items = player_state['npc_given_items']
      if given_items.present? && room['npcs'].present?
        room['npcs'] = room['npcs'].map do |npc|
          given = given_items[npc['id'].to_s]
          next npc if given.blank? || npc['itemsHeld'].blank?

          # Copy rather than mutate: NPCs from npcs_added are shared with player_state
          npc.merge('itemsHeld' => npc['itemsHeld'].reject do |held|
            given.any? { |g| BreakEscape::ItemIdentity.addressed_by?(held, g['type'], g['id'], g['name']) }
          end)
        end
      end

      # An item handed in for a favour or quest is in nobody's hands, however the player got it
      handed_in = handed_in_item_ids
      if handed_in.any? && room['npcs'].is_a?(Array)
        room['npcs'] = room['npcs'].map do |npc|
          next npc unless npc.is_a?(Hash) && npc['itemsHeld'].is_a?(Array)

          npc.merge('itemsHeld' => npc['itemsHeld'].reject { |i| i.is_a?(Hash) && handed_in.include?(i['id']) })
        end
      end

      # q35: an NPC whose Friendface phone the player has taken starts the client as
      # "phone": false (FRIENDFACE_PHONE_ITEM_PLAN.md section 3), and no longer holds that phone.
      # Review R2 m1: a KO pickup leaves no gift record, so the filter above keeps the phone;
      # drop it here by its owner (copy, as above).
      if room['npcs'].is_a?(Array)
        room['npcs'] = room['npcs'].map do |npc|
          next npc unless npc.is_a?(Hash) && friendface_phone_taken?(npc['id'])

          out = npc.merge('phone' => false)
          if npc['itemsHeld'].is_a?(Array)
            out['itemsHeld'] = npc['itemsHeld'].reject do |i|
              i.is_a?(Hash) && i['type'] == SocialFeed::FRIENDFACE_PHONE && i['owner'] == npc['id']
            end
          end
          out
        end
      end

      # Review R3 m2: a KO'd NPC whose drop never landed (every KO sync and drop request failed,
      # then a reload) lists the held items still owed, and the client drops them again
      # (npc-sprites.js, npc-hostile.js redropPending). Copy, as above.
      room['npcs'] = with_ko_drop_pending(room['npcs']) if room['npcs'].is_a?(Array)

      # S8 tail: a KO drop writes the item to objects_added, not to the give record above, so a KO'd
      # native NPC would still list it in itemsHeld after a reload, beside the floor copy. Strip the ids
      # that already left the NPC (as the cross-room injected body does). Runs after koDropPending, which
      # already excludes delivered ids. Only removes entries; nothing is added to the payload or the state.
      strip_delivered_from_ko_npcs!(room)

      # Serve a carried object in the carrying NPC's itemsHeld (NPC carried items).
      apply_npc_carry!(room, room_id)

      # Mark previously-unlocked objects as locked=false so the client skips the
      # lock minigame and opens them directly on interaction.
      if player_state['unlockedObjects'].present? && room['objects'].present?
        unlocked_ids = player_state['unlockedObjects']
        room['objects'].each_with_index do |obj, index|
          # An object with an id (every object in a game made since stamp_scenario_object_ids!) is
          # never matched by its place: this list has lost the items already taken, so the place of
          # an unsolved lock can spell the stamped id of a solved one of the same type.
          place_id = "#{room_id}_#{obj['type']}_#{index}" if obj['id'].blank?
          if unlocked_ids.include?(obj['id']) ||
             unlocked_ids.include?(obj['name']) ||
             (place_id && unlocked_ids.include?(place_id))
            obj['locked'] = false
          end
        end
      end
    end

    # ==========================================
    # Access model: sign-in, sessions, scopes and ACLs
    # (docs/achitechture/ACCESS_MODEL_PLAN.md, sections 4 to 6, step 3)
    # ==========================================

    # The player_state keys the access model adds (5.3). None is on reset_player_state!'s
    # preserved_keys, so a reset drops them all and initialize_player_state refills them.
    ACCESS_STATE_DEFAULTS = {
      'sessions' => {}, 'signedInPcs' => [], 'loginFailures' => {}, 'loginLockouts' => [],
      # Multi-factor sign-in (S8a): pending second steps, prompt counts and per-account tallies.
      # Server-owned: no sync body writes them, and none is sent to the browser.
      'mfaPending' => {}, 'mfaPrompts' => {}, 'mfaAccounts' => {},
      'copiedItems' => [], 'serverClones' => {},
      # Networks (slice 9.3a, NetworkAccess): footholds held now, and every jack one was gained from
      'footholds' => {}, 'gainedFootholds' => [],
      # Capture proofs (engine plan section 6): devices the server saw planted at a named
      # object, and items it accepted as player drops. droppedItems only grows; a take-back
      # (hideable.retrievable) removes its plantedItems record and notes it in takenBackPlants.
      'plantedItems' => [], 'droppedItems' => [],
      # Phish evidence (docs/achitechture/PHISH_EVIDENCE_SERVER_PLAN.md section 3.1): two
      # server-written-only stores that record the landing-page build and the landed send the
      # server verified itself, so a tampered client cannot forge the evidence that gates a
      # phished secret. seLandingPages = { pageId => entry }, sePhishSends = { sendKey => entry }.
      # Never read from a sync body and never serialised to the client (section 7); bounded by
      # scenario authorship (section 8), so they never grow per sync.
      'seLandingPages' => {}, 'sePhishSends' => {},
      # Slice 9.2 (ACCESS_MODEL_SLICE_9_2_PLAN.md 9.4): frustration per room NPC, held on the server
      'npcFrustration' => {},
      # Slice 9.2 sub-slice H (9.4): who last left a borrowed session at each PC, and the
      # accounts the player heard shared out loud
      'guestSessions' => {}, 'sharedLogins' => [],
      # Review R1 m1: the server time each guest record was written, for the server's own lock
      'guestSessionsAt' => {},
      # Sub-slice C (9.4): how many of each NPC's feed posts are out, and when the last came out
      'feedRevealed' => {},
      # The served feed facts a game already had before earned facts waited for the read (stamped once at
      # the bootstrap; [] for a new or reset game). Server-written only, never in a sync body or an answer.
      'feedReadLegacy' => [],
      # Keyring K2 (CREDENTIAL_KEYRING_PLAN.md 7.1): invites the NPC has ended (grow-only, at most 64)
      # and the cached { global => [credId] } map the sync merge reads in place of scenario_data.
      # Server-written only, never read from a sync body and never sent to the client.
      'endedCredentials' => [], 'credentialEndGlobals' => {},
      # Keyring K5 (plan 10): { tokenCredId => server time its clock started }. Grow-only, at most
      # 64 entries, server-written only, never read from a sync body and never sent.
      'credentialClock' => {},
      # Keyring K3d R1 (CREDENTIAL_KEYRING_PLAN.md 8.7): { registryId => server ms } the first time
      # GET /keyring listed each registry entry, so the Sign-ins order survives a reload.
      # Server-written only, at most 128 keys, never sent to the client except as an entry's gainedAt.
      'keyringGained' => {},
      # Fingerprint-kit dusting of PIN pads (PinDust): { lockKey => the PIN's distinct digits }.
      # Server-written only, one short string per PIN lock, never in a sync body or the bootstrap.
      'pinDusted' => {},
      # Network ops S1 (OPS_CORE_PLAN.md 8): { networks: [id], hosts: [id] } the player has swept or
      # scanned. Server-written only, never in a sync body, the bootstrap or any answer whole.
      'opsDiscovered' => {},
      # Network ops S2 (OPS_CORE_PLAN.md 8): { findingId => "<u|c|f><n>" }, the findings the player
      # holds (status letter and alias number). Server-written only, never in a sync body, the
      # bootstrap or any answer whole; findings ride on host rows.
      'opsFindings' => {},
      # Network ops S3 (OPS_CORE_PLAN.md 8): [findingId], the findings a technique card was used on
      # (a credential grant, once each). Server-written only, never in a sync body or any answer.
      'opsUsed' => [],
      # Second step on any lock (S8c): { "object:<id>" | "door:<roomId>" => record } and
      # { "door:<roomId>" => npcId }. Server-written only, never in a sync body, the bootstrap or any answer.
      'lockSteps' => {}, 'npcStepGrants' => {},
      # Offline cracking S7 (S7_BUILD_BRIEF.md 4): earnedFacts [factId] (at most 64), crackRuns and
      # crackStarted { hashId => ... }, crackedAccounts [npcId]. Server-written only, never in a sync
      # body, the bootstrap or any answer whole, at most 64 entries each.
      'earnedFacts' => [], 'crackRuns' => {}, 'crackStarted' => {}, 'crackedAccounts' => [],
      # S5b (S5BC_BUILD_BRIEF 4.2): "<pcId>|<npcId>" pairs. cachedAt: borrowers cached at a PC;
      # harvestedAccounts: accounts an admin session collected. Grow-only, server-written only.
      'cachedAt' => [],
      'harvestedAccounts' => []
    }.freeze

    # Globals the server owns (sync deltas R2, 6a): the client never stores them. se_captures
    # is intercepted out of every PUT /sync_state and recorded through record_capture!, migrated
    # out of an old save on the bootstrap, and refused as a carry-over import. The server's copy
    # of the client's SERVER_OWNED_GLOBALS. scripts/validate_scenario.rb hardcodes the same list
    # for the carry-over import guard (it cannot load this constant); carry_over_server_owned_globals_test
    # asserts the two stay in sync, so add a second server-owned global in both places.
    SERVER_OWNED_GLOBAL_NAMES = %w[se_captures].freeze

    # The global that lists cancelled access cards (the left-card consequence, §3.3b). Not a
    # SERVER_OWNED_GLOBAL_NAME (it still round-trips to the client for the UI filter), but merged
    # grow-only in merge_global_variables! so a cancelled card can never be un-revoked by a client
    # that drops the key. Read by the rfid unlock checks below; see revoked_card_ids.
    REVOKED_CARDS_GLOBAL = 'revoked_card_ids'

    # loginFailures and loginLockouts keep at most this many entries for usernames that
    # are not accounts; entries for real accounts are never dropped (section 6).
    MAX_NON_ACCOUNT_LOGIN_ENTRIES = 200

    LOGIN_INCORRECT = 'Incorrect username or password'.freeze
    LOGIN_LOCKED_OUT = 'This account is locked on this PC'.freeze
    LOGIN_NOT_PERMITTED = "This account can't sign in on this PC".freeze
    LOGIN_CLAIM_REFUSED = 'Sign in required'.freeze

    # person-chat's legacy talk portraits (person-chat-portraits.js _resolveTalkImageSrc).
    LEGACY_TALK_PORTRAITS = {
      'hacker' => 'assets/characters/hacker-talk.png',
      'hacker-red' => 'assets/characters/hacker-red-talk.png'
    }.freeze

    def self.login_pc?(obj)
      obj.is_a?(Hash) && obj['lockType'] == 'login'
    end

    # An NPC identity's roles: its authored role (a string or an array) plus the implicit
    # `staff` of every NPC with creds (or, for scenario data from before the loader, an
    # rfidCard), unless it says "staff": false (section 3).
    def self.identity_roles(npc)
      return [] unless npc.is_a?(Hash)

      roles = Array(npc['role']).select { |role| role.is_a?(String) && !role.empty? }
      has_creds = npc['creds'].is_a?(Hash) || npc_card(npc)
      roles += ['staff'] if has_creds && npc['staff'] != false
      roles.uniq
    end

    # Does an access list ({ roles, people }) admit this NPC's identity (section 4)?
    def self.acl_admits?(acl, npc)
      return false unless acl.is_a?(Hash) && npc.is_a?(Hash)

      people = Array(acl['people']).map(&:to_s)
      return true if npc['id'].present? && people.include?(npc['id'].to_s)

      (Array(acl['roles']).map(&:to_s) & identity_roles(npc)).any?
    end

    # The needs system's register rule (npc-needs.js normaliseNeed, normaliseInterest and
    # register): at least one need with decayPerMin and urgentAt above 0, or one interest
    # that is a number above 0 or an object whose weight is above 0 (section 6).
    def self.needs_tracked?(npc)
      return false unless npc.is_a?(Hash)

      needs = npc['needs']
      if needs.is_a?(Hash) && needs.values.any? { |n| n.is_a?(Hash) && positive_number?(n['decayPerMin']) && positive_number?(n['urgentAt']) }
        return true
      end

      interests = npc['interests']
      interests.is_a?(Hash) && interests.values.any? do |interest|
        interest.is_a?(Hash) ? positive_number?(interest['weight']) : (interest.is_a?(Numeric) && interest.positive?)
      end
    end

    # JavaScript's Number(x) > 0 for the values a scenario can hold (AccessIdentities.js_positive?:
    # a number, a string that reads as one, true, or a one-element array of such a value)
    def self.positive_number?(value)
      BreakEscape::AccessIdentities.js_positive?(value)
    end

    # The talk portrait person-chat would use for an NPC: spriteTalk, else the path
    # derived from its spriteSheet (person-chat-portraits.js:375-387).
    def self.npc_talk_portrait(npc)
      talk = npc['spriteTalk']
      return talk if talk.is_a?(String) && !talk.empty?

      sprite = npc['spriteSheet']
      return nil unless sprite.is_a?(String) && !sprite.empty?

      LEGACY_TALK_PORTRAITS[sprite] || "assets/characters/#{sprite}_talk.png"
    end

    def account_profiles
      profiles = scenario_data.is_a?(Hash) ? scenario_data['accountProfiles'] : nil
      profiles.is_a?(Hash) ? profiles.select { |_id, profile| profile.is_a?(Hash) } : {}
    end

    def scenario_room_npc(npc_id)
      return nil if npc_id.blank?

      npc = self.class.scenario_room_npcs(scenario_data).find { |n| n['id'] == npc_id.to_s }
      # q35: an NPC whose Friendface phone the player has taken has no phone for the rest of
      # the run (docs/achitechture/FRIENDFACE_PHONE_ITEM_PLAN.md section 3)
      npc && friendface_phone_taken?(npc['id']) ? npc.merge('phone' => false) : npc
    end

    def account_npcs
      self.class.scenario_room_npcs(scenario_data).select { |npc| self.class.account_holder?(npc) }
    end

    # The account whose username matches a normalised username, or nil.
    def account_for_username(normalised)
      return nil if normalised.blank?

      account_npcs.find { |npc| self.class.normalise_username(npc['creds']['username']) == normalised }
    end

    # Where an object sits (section 5.1): { object:, room_id:, scope:, path: }, or nil.
    # scope is nil, { type: 'login_pc', id: } for anything under a sign-in PC, or
    # { type: 'profile', id: } for anything in an account profile. path lists the
    # containers between the room, sign-in PC or profile and the object (the sign-in PC
    # itself is never on it). Matched on id, name or (top level) the client's generated
    # id, in the order find_scenario_object searches, so both find the same object.
    def login_scope_of(object_id)
      return nil if object_id.blank? || !scenario_data.is_a?(Hash)

      target = object_id.to_s
      scenario_data['rooms']&.each do |room_id, room|
        next unless room.is_a?(Hash) && room['objects'].is_a?(Array)

        room['objects'].each_with_index do |obj, index|
          next unless obj.is_a?(Hash)

          found = locate_object_in(obj, target, nil, [], "#{room_id}_#{obj['type']}_#{index}")
          return found.merge(room_id: room_id) if found
        end
      end
      account_profiles.each do |profile_id, profile|
        Array(profile['contents']).each do |item|
          found = locate_object_in(item, target, { type: 'profile', id: profile_id }, [])
          return found.merge(room_id: nil) if found
        end
      end
      # Resources (slice 9.3a, 4.5): the record and what is in it, both with the resource scope
      resource_scope_of(target)
    end

    # The sign-in PC with this id (a room object, not inside a profile or another PC):
    # login_scope_of's answer, or nil.
    def find_login_pc(pc_id)
      info = login_scope_of(pc_id)
      return nil unless info && info[:scope].nil? && info[:room_id] && self.class.login_pc?(info[:object])

      info
    end

    # Whether the scenario declares at least one sign-in PC (UI slice 6, R1 minor 2): the Lock
    # capability is offered only then, so it never surfaces in a mission with no sign-in PC.
    def scenario_has_login_pc?
      return false unless scenario_data.is_a?(Hash)

      Array(scenario_data['rooms']).any? do |_room_id, room|
        room.is_a?(Hash) && Array(room['objects']).any? { |obj| self.class.login_pc?(obj) }
      end
    end

    # "PC reachable" (section 6): its room is unlocked or never locked, and nothing it
    # sits in is still locked.
    def login_pc_reachable?(info)
      object_reachable?(info)
    end

    def access_sessions
      sessions = player_state['sessions']
      sessions.is_a?(Hash) ? sessions : {}
    end

    # The NPC actively signed in at a sign-in PC right now, or nil. UI slice 6: a locked
    # session admits nothing until the password is entered again, so it has no live identity
    # here. This is the one shared predicate every read path (the desktop, a desktop folder,
    # a profile, a share mapped on the desktop, a copy, the remote/foothold desktop) runs
    # through, so a locked PC is refused exactly as a signed-out one and future routes inherit
    # the gate. The session record itself stays held (session_for_client still reads it raw,
    # so a reload keeps `locked`).
    def session_identity(pc_id)
      session = access_sessions[pc_id.to_s]
      return nil unless session.is_a?(Hash)
      return nil if session_locked?(session)

      scenario_room_npc(session['id'])
    end

    # The level of the session held at a PC, 'user' or 'admin', or nil when it holds nothing
    # right now (OPS_PRIVILEGE_ACCOUNTS_PLAN S5a). Worked out on every read and never stored,
    # except that a technique record carries the `access` the core's step up wrote. The steps
    # run in this order: a relay record is `via: "credential"`, so step 5 comes before step 7.
    # S5 ruling B: a relayed session has exactly the rights of the account relayed, so a relay
    # record is read like any credential record (its account, at this PC's access list). Only a
    # claim is always `user`. A relay still never feeds a step up (ops_need_session refuses it)
    # and is never a keyboard admin.
    def session_access(pc_id)
      session = access_sessions[pc_id.to_s]
      return nil unless session.is_a?(Hash)
      return nil if credential_session_expired?(session)

      npc = session_identity(pc_id)
      return nil unless npc
      return nil unless session_route_up?(pc_id)
      return 'user' if session['via'] == 'claim'

      case session['via']
      when 'technique'
        session['access'] == 'admin' ? 'admin' : 'user'
      when 'password', 'credential'
        pc = find_login_pc(pc_id)&.dig(:object)
        pc && account_admin_at?(npc, pc) ? 'admin' : 'user'
      else
        'user'
      end
    end

    # The account is marked `creds.admin: true` (the literal true, nothing truthy) and the PC's
    # access list admits it.
    def account_admin_at?(npc, pc)
      creds = npc.is_a?(Hash) ? npc['creds'] : nil
      creds.is_a?(Hash) && creds['admin'] == true && pc_admits_account?(pc, npc)
    end

    def session_admin?(pc_id)
      session_access(pc_id) == 'admin'
    end

    # An admin session at this PC's own keyboard: no foothold, not a relay or `from` session.
    def keyboard_admin?(pc_id)
      # session_admin? true means the record is a Hash, so the reads below are nil-safe (S5a R1 F1)
      return false unless session_admin?(pc_id)

      session = access_sessions[pc_id.to_s]
      session['foothold'].blank? && !remote_route_session?(session)
    end

    # Whether the held session at a PC is locked (UI slice 6), read from the server's own
    # record. Used by the admit predicates that test for a held session Hash directly rather
    # than through session_identity (the login_pc scope, a mapped share).
    def session_locked_at?(pc_id)
      session_locked?(access_sessions[pc_id.to_s])
    end

    # section 5.1: a sign-in PC scope needs a current session there; a profile scope a
    # current session (at any PC) whose identity the profile's `for` admits. No scope: true.
    def session_admits?(scope)
      !session_admitting(scope).nil?
    end

    # Ops log L3: what admits a scope, from the one rule session_admits? is built on. Answers nil
    # when nothing admits it, else a truthy value: the PC id (a String) of the session that does
    # (a sign-in PC scope: that PC; a profile or a share: the first admitting session in sign-in-list order),
    # :foothold for a share only a held foothold admits, :unscoped for no scope. A caller that
    # names an account takes it only from a String.
    def session_admitting(scope)
      return :unscoped if scope.nil?

      case scope[:type]
      when 'login_pc'
        # Slice 9.3b O (5.2): a scoped request under a remote session whose route is no longer
        # reached is refused, read from the server's own session record (session_route_up?).
        # UI slice 6: a locked session admits nothing until re-auth.
        pc_id = scope[:id].to_s
        pc_id if access_sessions[pc_id].is_a?(Hash) && !session_locked_at?(scope[:id]) && session_route_up?(scope[:id])
      when 'profile'
        profile = account_profiles[scope[:id]]
        return nil unless profile

        sessions_oldest_first.map(&:first).find do |pc_id|
          npc = session_identity(pc_id)
          (npc && self.class.acl_admits?(profile['for'], npc) && session_route_up?(pc_id)) ||
            admin_session_opens_profile?(pc_id, scope[:id])
        end
      when 'resource'
        # Slice 9.3a, 4.5: a held foothold or session reaches it and is allowed
        resource_admitting(NetworkModel.resources(scenario_data)[scope[:id].to_s])
      end
    end

    # The held sessions as [pc_id, session] pairs, the one signed in first first. The stored state
    # keeps no key order, so the order is that of signedInPcs (a grow-only list, in the order a PC
    # was first signed in at); a session at a PC it does not list (a relay or token sign-in) follows
    # in key order. Adds no state: a share row must not change what a sign-in writes.
    def sessions_oldest_first
      order = signed_in_pcs
      access_sessions.to_a.each_with_index.sort_by { |(pc, _s), i| [order.index(pc) || order.size, i] }.map(&:first)
    end

    # Ops log L3: the `as` of a share row: { account: } of the session session_admitting names (the
    # first admitting session in sign-in-list order), nil when only a foothold admits it or the session is a guest.
    def ops_share_as(scope)
      pc_id = session_admitting(scope)
      session = pc_id.is_a?(String) ? access_sessions[pc_id] : nil
      session.is_a?(Hash) ? ops_account_as(session['id']) : nil
    end

    # The same, but only through the session at one PC (an inventory add from a sign-in
    # desktop, section 6): the scope is that PC, or a profile its signed-in identity may use.
    def scope_admitted_by_session?(scope, pc_id)
      npc = session_identity(pc_id)
      return false unless npc
      # Slice 9.3b O (5.2): a remote session whose route is down no longer admits its scoped
      # requests (an inventory add, an unlock), judged from the server's own session record.
      return false unless session_route_up?(pc_id)

      case scope && scope[:type]
      when 'login_pc'
        scope[:id].to_s == pc_id.to_s
      when 'profile'
        profile = account_profiles[scope[:id]]
        return false unless profile

        self.class.acl_admits?(profile['for'], npc) || admin_session_opens_profile?(pc_id, scope[:id])
      when 'resource'
        # A share mapped on this PC's desktop (slice 9.3a, 4.5)
        share_mapped_at?(scope[:id], pc_id)
      else
        false
      end
    end

    # Every container on the path that the scenario marks locked has been unlocked.
    def path_unlocked?(path)
      unlocked = Array(player_state['unlockedObjects'])
      Array(path).all? { |container| !container['locked'] || unlocked.include?(container['id']) }
    end

    # The account profiles whose `for` admits this identity: role profiles first, then
    # personal ones, each in declaration order (section 5.1). A profile without `for`
    # admits nobody.
    def admitted_profiles(npc)
      roles = self.class.identity_roles(npc)
      by_role = []
      by_person = []
      account_profiles.each do |profile_id, profile|
        acl = profile['for']
        next unless self.class.acl_admits?(acl, npc)

        if (Array(acl['roles']).map(&:to_s) & roles).any?
          by_role << [profile_id, profile]
        else
          by_person << [profile_id, profile]
        end
      end
      by_role + by_person
    end

    # The profiles an admin session at this PC opens besides its own: those whose `for` admits
    # an account that uses the PC, as [profile_id, profile] pairs in `accountProfiles` order.
    # Under S5a that is the PC's owner alone; empty when it has none.
    def admin_profiles_at(pc)
      present = admin_present_accounts(pc)
      return [] if present.empty?

      account_profiles.select do |_profile_id, profile|
        present.any? { |npc| self.class.acl_admits?(profile['for'], npc) }
      end.to_a
    end

    # Does the admin session at this PC open this profile (never another PC's owner's)?
    def admin_session_opens_profile?(pc_id, profile_id)
      return false unless session_admin?(pc_id)

      pc = find_login_pc(pc_id)&.dig(:object)
      pc ? admin_profiles_at(pc).any? { |id, _profile| id == profile_id } : false
    end

    # For the log row of an admin read of a profile: nil when some live session's own identity
    # is admitted by the profile (an ordinary read), else { pc_id:, npc: } for the first PC, in
    # session order, whose admin session opens it; nil when none does.
    def admin_profile_reader(profile_id)
      profile = account_profiles[profile_id]
      return nil unless profile

      own = access_sessions.keys.any? do |pc_id|
        npc = session_identity(pc_id)
        npc && self.class.acl_admits?(profile['for'], npc) && session_route_up?(pc_id)
      end
      return nil if own

      pc_id = sessions_oldest_first.map(&:first).find { |id| admin_session_opens_profile?(id, profile_id) }
      pc_id ? { pc_id: pc_id, npc: session_identity(pc_id) } : nil
    end

    # What a session at a sign-in PC shows (section 5.3): the PC's own contents, then each
    # admitted profile's. Unfiltered scenario items; the controller filters them.
    def login_desktop_contents(pc, npc)
      contents = Array(pc['contents']).select { |item| item.is_a?(Hash) }
      admitted = admitted_profiles(npc)
      admitted.each do |_profile_id, profile|
        contents += Array(profile['contents']).select { |item| item.is_a?(Hash) }
      end
      # An admin session also opens the profiles of the accounts that use this PC (S5a), once each
      if session_admin?(pc['id'])
        admitted_ids = admitted.map(&:first)
        admin_profiles_at(pc).each do |profile_id, profile|
          next if admitted_ids.include?(profile_id)

          contents += Array(profile['contents']).select { |item| item.is_a?(Hash) }
        end
      end
      # Then a folder for each share mapped for this session (slice 9.3a, 4.5)
      contents + mapped_share_stubs(pc, npc)
    end

    # A takeable item the player adds from a sign-in desktop: searched in that PC's own
    # contents, then in every profile. { object:, scope:, path: } or nil.
    def find_login_item(pc, &match)
      found = find_in_tree(pc['contents'], { type: 'login_pc', id: pc['id'] }, [], &match)
      return found if found

      account_profiles.each do |profile_id, profile|
        found = find_in_tree(profile['contents'], { type: 'profile', id: profile_id }, [], &match)
        return found if found
      end
      # Then the shares mapped for this PC's session (slice 9.3a, 4.5)
      find_mapped_share_item(pc, &match)
    end

    def effective_policy(pc)
      policies = scenario_data['policies']
      return {} unless policies.is_a?(Hash)

      name = pc['policy'].presence || scenario_data['defaultPolicy']
      policy = name.is_a?(String) ? policies[name] : nil
      policy.is_a?(Hash) ? policy : {}
    end

    # The mission-wide setting: no lock counts tries against the player unless it sets its own.
    def unlimited_tries?
      scenario_data['unlimitedTries'] == true
    end

    # The policy's maxAttempts as a positive whole number, or nil for no limit.
    # The PC's own maxAttempts of 0 also means no limit.
    def login_max_attempts(pc)
      return nil if pc['maxAttempts'] == 0

      max = effective_policy(pc)['maxAttempts']
      max.is_a?(Numeric) && max.positive? ? max.to_i : nil
    end

    # A PC's access list admits the account; no access list admits every account (5.2).
    # S5c: one definition, CredentialModel's (the kind first, then the access list); proved equal
    # on every shipped scenario by pc_admits_account_test.rb before this delegated.
    def pc_admits_account?(pc, npc)
      CredentialModel.pc_admits_account?(pc, npc)
    end

    # S5c: the kind ('local' or 'domain') of an account that the PC's KIND refuses, else nil. The
    # kind detail of a signin_refused row is written only when the kind did the refusing.
    def refusing_account_kind(pc, npc)
      return nil if AccessIdentities.account_kind_admits?(pc, npc)

      kind = npc['creds']['accountKind']
      %w[local domain].include?(kind) ? kind : nil
    end

    # The accounts present on a PC for an admin session's profile reach: its owner, then (S5b) the
    # accounts cached at the PC now, each once. Reads only `owner` and the declared cached list.
    def admin_present_accounts(pc)
      owner = login_pc_owner(pc)
      present = owner ? [owner] : []
      cached_accounts_at(pc).each { |npc| present << npc unless present.any? { |p| p['id'] == npc['id'] } }
      present
    end

    # The PC's owner (its explicit owner, a single NPC id), or nil, as ownerOf does on the
    # client (workstation-state.js). needsHome no longer sets an owner.
    def login_pc_owner(pc)
      owner_id = pc['owner']
      return scenario_room_npc(owner_id) if owner_id.is_a?(String) && !owner_id.empty?

      nil
    end

    # A screen that locks on every leave, in decideLocked's order without the policy: the
    # PC's lockChance, else its locksScreenOnLeave, else the owner's habits.screen, authored or
    # filled by a locksScreen habit (slice 9.1, 5.2).
    def pc_always_locks?(pc, owner = login_pc_owner(pc))
      BreakEscape::AccessIdentities.screen_always_locks?(pc, owner)
    end

    # A habit from the saved, expanded scenario data (slice 9.1, 5.2), or nil. Every server
    # read of a habit goes through here.
    def npc_habit(npc, name)
      habits = npc.is_a?(Hash) ? npc['habits'] : nil
      habits.is_a?(Hash) ? habits[name] : nil
    end

    # Is this person's password on a note (slice 9.1, 5.3)? The writesDown habit, or (slice
    # 9.2, 6.1) a writes_down workaround of theirs that is done.
    def written_down?(npc)
      return true if npc_habit(npc, 'writesDown') == true

      npc.is_a?(Hash) && npc['id'].is_a?(String) && workaround_done_kind?(npc['id'], 'writes_down')
    end

    # The sticky note on a sign-in PC (slice 9.1, 5.3): "<username> / <password>" from the
    # owner's creds when the owner has an account and written_down?, and the PC authors no
    # postitNote of its own and does not set showPostit: false; else nil. Served only by
    # GET /login_accounts for a PC the player can reach, never on a remote sign-in screen.
    def login_postit_for(pc)
      return nil unless pc.is_a?(Hash) && self.class.login_pc?(pc)
      return nil if pc['postitNote'].is_a?(String) && !pc['postitNote'].strip.empty?
      return nil if pc['showPostit'] == false

      owner = login_pc_owner(pc)
      return nil unless owner && self.class.account_holder?(owner) && written_down?(owner)

      password = owner['creds']['password']
      return nil unless password.is_a?(String) && !password.empty?

      "#{owner['creds']['username']} / #{password}"
    end

    # Whether any desk reset is held. The helpdesk accessors write an empty `accountResets` into
    # player_state when it is missing, which would change every saved game that has no desk; a
    # sign-in reads them only once the key exists as a non-empty Hash.
    def resets_held?
      player_state['accountResets'].is_a?(Hash) && !player_state['accountResets'].empty?
    end

    # POST /login with a username and password (section 6). Returns { status:, body: }.
    # A wrong password and an unknown username answer exactly alike, counted per PC and
    # normalised username; no letter-case hint.
    #
    # With foothold (slice 9.3a, section 5): the host must be reachable through that
    # foothold and its policy must allow remote sign-in; the room is not consulted.
    # Without: a headless host is refused as an unreachable PC is.
    #
    # Keyring K4 (plan 9): with from (the raw param; from_given true when the request named one),
    # the sign-in is judged by the `from` route, not the keyboard: refused generically, uncounted,
    # outside a scenario that declares credentials, for a malformed param, with a foothold too,
    # or for a relay source, the target itself or a target on the source's chain; 403 for a
    # source not held, locked, off or out of reach. Nothing is counted on a route refusal.
    def attempt_login!(pc_id, username, password, foothold: nil, from: nil, from_given: false)
      info = find_login_pc(pc_id)
      return { status: :not_found, body: { success: false, message: 'Sign-in PC not found' } } unless info

      foothold = foothold.presence&.to_s
      refusal = typed_route_refusal(info, foothold: foothold, from: from, from_given: from_given)
      return refusal if refusal

      pc = info[:object]
      normalised = self.class.normalise_username(username)
      key = AccessIdentities.lockout_key(pc['id'], username)
      if login_lockouts.include?(key)
        # Ops log L1b: a refusal that saves nothing else, so it saves only when the row stored
        r = write_log_row!('signin_refused', as: { typed: username.to_s }, where: { kind: 'pc', id: pc['id'].to_s },
                                              result: 'blocked', save_limit: true, own: true)
        save! if r&.stored?
        return login_locked_out_answer
      end

      npc = account_for_username(normalised)
      secret = npc && (resets_held? ? effective_password(npc) : npc['creds']['password'])
      if secret.is_a?(String) && !secret.empty? && password.to_s == secret
        unless pc_admits_account?(pc, npc)
          # Ops log L1b: a right password the PC does not admit; saves only when the row stored
          kind = refusing_account_kind(pc, npc) # S5c
          r = write_log_row!('signin_refused', as: { account: npc['creds']['username'] },
                                                where: { kind: 'pc', id: pc['id'].to_s }, result: 'denied',
                                                detail: kind ? { 'kind' => kind } : nil,
                                                save_limit: true, own: true)
          save! if r&.stored?
          return { status: :unprocessable_entity,
                   body: { success: false, message: LOGIN_NOT_PERMITTED, notPermitted: true } }
        end

        # Multi-factor sign-in (S8a): a right password owes a second step when the policy asks for one
        step = mfa_step_for(pc, npc)
        unless step == 'none'
          return issue_mfa_challenge!(pc, npc, step, foothold: foothold, from: from, from_given: from_given)
        end

        login_failures.delete(key)
        from = from_given ? from : nil
        note_typed_sign_in!(npc['id']) if resets_held?
        ended = start_login_session!(pc['id'], npc, 'password', foothold: foothold, from: from)
        save!
        answer = login_session_answer(npc, 'password', pc_id: pc['id'], foothold: foothold, from: from)
        return { status: :ok, body: with_ended_pc_ids({ success: true }.merge(answer), ended) }
      end

      record_login_failure!(pc, key, account: !npc.nil?)
    end

    # The route half of attempt_login!: the refusal Hash a typed sign-in meets before any
    # credential is read, or nil when the route is open (same answers, same order).
    def typed_route_refusal(info, foothold:, from:, from_given:)
      unreachable = { status: :forbidden, body: { success: false, message: 'PC not reachable' } }
      # S4b R4 m1: a route that could never be honest (an undeclared foothold, a from= that is no
      # sign-in PC) at a PC the player cannot reach answers as an invented id
      dishonest = if from_given && from.is_a?(String) then !route_could_be_honest?({ from: from })
      elsif foothold && !from_given then !route_could_be_honest?({ foothold: foothold })
      else false
      end
      if dishonest && !login_pc_reachable?(info)
        return { status: :not_found, body: { success: false, message: 'Sign-in PC not found' } }
      end

      if from_given
        return credential_login_refusal if foothold || !credentials_declared?

        case from_route_refusal(from, info[:object])
        when :generic then return credential_login_refusal
        when :unreachable then return unreachable
        end
        if host_service_off?(info[:object])
          return { status: :forbidden, body: { success: false, message: NetworkAccess::PC_NOT_RESPONDING_MESSAGE, reason: 'not_responding' } }
        end
        if remote_blocked?(info[:object])
          return { status: :unprocessable_entity,
                   body: { success: false, message: NetworkAccess::REMOTE_BLOCKED, remoteBlocked: true } }
        end
      elsif foothold
        return unreachable unless host_reachable_through?(foothold, info[:object])
        # A host whose own service is off does not answer over the network (9.3b plan 5.2)
        if host_service_off?(info[:object])
          return { status: :forbidden, body: { success: false, message: NetworkAccess::PC_NOT_RESPONDING_MESSAGE, reason: 'not_responding' } }
        end
        if remote_blocked?(info[:object])
          return { status: :unprocessable_entity,
                   body: { success: false, message: NetworkAccess::REMOTE_BLOCKED, remoteBlocked: true } }
        end
      elsif !login_pc_reachable?(info)
        # S4b R2 N2: at the keyboard, a PC the player cannot reach answers as an invented id
        return { status: :not_found, body: { success: false, message: 'Sign-in PC not found' } }
      elsif NetworkModel.headless?(info[:object])
        return unreachable
      elsif host_service_off?(info[:object])
        # Off is off at its own keyboard too (q72): nothing is read, nothing counted
        return pc_off_answer
      end

      nil
    end

    # A storyPath's text for OwnerClaim: the compiled story GamesController#ink serves (not
    # compiled here) and its .ink source, so an edit not yet compiled still counts. nil when
    # neither can be read.
    def owner_claim_story_text(story_path)
      base = InkStoryFile.confined(story_path, InkStoryFile.allowed_roots)
      return nil unless base

      json = InkStoryFile.find(story_path, compile: false)
      ink = InkStoryFile.ink_source(base)
      texts = [json && InkStoryFile.read(json), ink && InkStoryFile.read(ink)].compact
      texts.empty? ? nil : texts.join("\n")
    end

    # 403 for a sign-in or claim at the keyboard of a PC whose own service is off (q72)
    def pc_off_answer
      { status: :forbidden, body: { success: false, message: NetworkAccess::PC_OFF_MESSAGE, reason: 'off' } }
    end

    # POST /login with claim: "owner" (section 6, claim checks 1 to 10). Every refusal
    # answers "Sign in required"; the client then shows the sign-in screen. The one exception
    # is a switched-off PC (q72): 403 off, "This PC is off." The
    # workstation globals the client sends are logged, not trusted.
    def claim_login_session!(pc_id, globals = nil, foothold: nil)
      refusal = lambda do |reason|
        Rails.logger.info "[BreakEscape] login claim refused at #{pc_id}: #{reason}"
        { status: :unprocessable_entity, body: { success: false, message: LOGIN_CLAIM_REFUSED } }
      end

      # An unlocked screen is a physical thing (slice 9.3a, section 5)
      return refusal.call('a claim through a foothold') if foothold.present?

      info = find_login_pc(pc_id)
      return refusal.call('no such sign-in PC') unless info
      return refusal.call('a headless host') if NetworkModel.headless?(info[:object])
      return refusal.call('PC not reachable') unless login_pc_reachable?(info)
      # A switched-off PC has no screen to claim (q72): said plainly, as the sign-in is
      return pc_off_answer if host_service_off?(info[:object])

      pc = info[:object]
      # A session already held here (a password sign-in) is never replaced by a claim. A relay
      # session is not held at the keyboard (keyring K2, plan 3.8): a claim replaces it.
      return refusal.call('a session is already held at this PC') if session_held_at_keyboard?(pc['id'])

      owner = login_pc_owner(pc)
      return refusal.call('no owner') unless owner
      return refusal.call('owner not tracked by the needs system') unless self.class.needs_tracked?(owner)
      return refusal.call('owner has no account') unless self.class.account_holder?(owner)
      return refusal.call('access list does not admit the owner') unless pc_admits_account?(pc, owner)
      return refusal.call('the screen always locks') if pc_always_locks?(pc, owner)
      # Slice 9.2 sub-slice L (6.6, plan 9.1): a person who cannot sign in at this PC cannot
      # leave a session open there, whatever the client says about the screen
      return refusal.call('the owner is locked out at this PC') if account_locked_out_at?(pc['id'], owner)

      auto_lock = effective_policy(pc)['autoLockMin']
      return refusal.call('policy autoLockMin is 0') if auto_lock.is_a?(Numeric) && auto_lock.zero?
      # Owner claim q78: refused only when the owner has no movement source at all
      # (OwnerClaim.leave_route: no precise route, and nothing the cautious layer counts). Every
      # object in any room counts. The owner's ink story is read as GamesController#ink finds it,
      # and a story that cannot be read allows the claim.
      if BreakEscape::OwnerClaim.never_leaves?(scenario_data, owner, pc, story: method(:owner_claim_story_text))
        return refusal.call('the owner never leaves the post')
      end

      Rails.logger.info "[BreakEscape] login claim at #{pc['id']} for #{owner['id']}; client globals: #{globals.inspect}"
      ended = start_login_session!(pc['id'], owner, 'claim')
      save!
      # H7b L1: a claim names no PC to the answer builder, so the look fields are added here
      answer = login_session_answer(owner, 'claim').merge(ops_local_session_fields(pc['id']))
      { status: :ok, body: with_ended_pc_ids({ success: true }.merge(answer), ended) }
    end

    # Slice 9.2 sub-slice L (6.6): whether loginLockouts holds this NPC's normalised username at
    # this PC, the key attempt_login! builds. Read only (login_lockouts would write a default).
    def account_locked_out_at?(pc_id, npc)
      creds = npc.is_a?(Hash) ? npc['creds'] : nil
      return false unless creds.is_a?(Hash) && creds['username'].present?

      Array(player_state['loginLockouts']).include?(AccessIdentities.lockout_key(pc_id, creds['username']))
    end

    # Sub-slice L review R1 M1 (orchestrator decision): the sign-in PCs where the server holds a
    # lockout, for GET /scenario. PC ids only, never a username: the player caused and was shown
    # each one, so a reload can seed the client's "lockout seen" mark (6.6) without telling the
    # browser anything new. Reads loginLockouts without writing a default.
    def lockout_pcs_for_client
      list = player_state['loginLockouts']
      return [] unless list.is_a?(Array)

      list.filter_map { |k| AccessIdentities.lockout_key_parts(k)&.first }
          .uniq.select { |pc| find_login_pc(pc) }
    end

    # POST /login with claim: "guest" (slice 9.2 sub-slice H, plan 9.1): the session an NPC left
    # open at a borrowed PC. Every refusal answers "Sign in required", as an owner claim's does.
    def claim_guest_session!(pc_id, foothold: nil)
      refusal = lambda do |reason|
        Rails.logger.info "[BreakEscape] guest claim refused at #{pc_id}: #{reason}"
        { status: :unprocessable_entity, body: { success: false, message: LOGIN_CLAIM_REFUSED } }
      end

      # 1. reachable, not headless, no foothold
      return refusal.call('a claim through a foothold') if foothold.present?

      info = find_login_pc(pc_id)
      return refusal.call('no such sign-in PC') unless info
      return refusal.call('a headless host') if NetworkModel.headless?(info[:object])
      return refusal.call('PC not reachable') unless login_pc_reachable?(info)
      # A switched-off PC has no screen to claim (q72)
      return pc_off_answer if host_service_off?(info[:object])

      pc = info[:object]
      # 2. no session held here (a relay session does not count: keyring K2, plan 3.8)
      return refusal.call('a session is already held at this PC') if session_held_at_keyboard?(pc['id'])

      # 3. a guest record
      guests = player_state['guestSessions']
      guest_id = guests.is_a?(Hash) ? guests[pc['id'].to_s] : nil
      guest = guest_id.is_a?(String) ? scenario_room_npc(guest_id) : nil
      return refusal.call('no guest session') unless guest
      # 4. to 7.
      return refusal.call('guest has no account') unless self.class.account_holder?(guest)
      return refusal.call('access list does not admit the guest') unless pc_admits_account?(pc, guest)

      auto_lock = effective_policy(pc)['autoLockMin']
      # Review R1 minor 2: a policy that locks outright never opens a guest session, so purge any
      # stale record before refusing, as the locked-out and timed-out branches below do. Only
      # reachable if a record predates a flip to autoLockMin 0, which static policies cannot do
      # today; it keeps the three outright-refusal branches consistent if runtime policy ever lands.
      if auto_lock.is_a?(Numeric) && auto_lock.zero?
        end_guest_session_at!(pc['id'])
        save!
        return refusal.call('policy autoLockMin is 0')
      end
      return refusal.call('a careful guest') if careful_guest?(guest)
      # Sub-slice L review R1 m1 (6.6): a guest who cannot sign in here left no session open.
      # Review R2 n2: the record goes too, as for a timed-out session, since it can never be claimed
      if account_locked_out_at?(pc['id'], guest)
        end_guest_session_at!(pc['id'])
        save!
        return refusal.call('the guest is locked out at this PC')
      end
      # Review R1 m1: the server times the guest session out itself, from the "done"
      # Review R2 n3: the timed-out record goes too, so verify-run and a later "done" read no
      # stale guest (POST /login runs under the game lock)
      if guest_session_timed_out?(pc)
        end_guest_session_at!(pc['id'])
        save!
        return refusal.call('the guest session has timed out')
      end

      ended = start_login_session!(pc['id'], guest, 'claim')
      save!
      answer = login_session_answer(guest, 'claim').merge(ops_local_session_fields(pc['id']))
      { status: :ok, body: with_ended_pc_ids({ success: true }.merge(answer), ended) }
    end

    # POST /logout: no checks (section 6). The PC is named as /login names it (id or
    # name, through find_login_pc) and the session is stored under its id.
    def logout_session!(pc_id)
      info = find_login_pc(pc_id)
      key = info ? info[:object]['id'].to_s : pc_id.to_s
      player_state['sessions'] = access_sessions
      ended = player_state['sessions'].delete(key)
      # Ops log L1b: an explicit sign-out of a session that was held; a forged one writes nothing
      if info && ended.is_a?(Hash)
        write_log_row!('session_end', as: ops_account_as(ended['id']), where: { kind: 'pc', id: key })
      end
      # Signing out of a claimed guest session ends it (review R1 M1), so the next click is the
      # sign-in screen. Only the guest's own claim: a displaced session's /logout can land after
      # the borrow's "done" has recorded a new guest, and that record must stay. That case is
      # already safe because the "done" deletes the displaced session, so `ended` is nil; the
      # guest id check is defensive only (review R2 n1).
      if ended.is_a?(Hash) && ended['via'] == 'claim' && guest_sessions[key] == ended['id']
        end_guest_session_at!(key)
      end
      # Ending a session can break a pivot; end every onward session whose route is now gone
      # (networks slice 9.3b, 5.1). Returns the ended ids for pc-sessions.js.
      pruned = prune_unreachable_sessions!
      save!
      pruned
    end

    # A reload ends every claimed session (5.3): the workstation state restarts with every
    # owner at the desk. Called by the scenario action after it has answered the sessions,
    # so the client still sees each claim and reports its end, without the end depending
    # on the client's POST /logout arriving.
    #
    # The scenario action is not under with_game_lock (it is a read for every other game),
    # so the write takes the row lock itself: with_lock reloads the row first, so a locked
    # write that committed after this record was loaded (a pagehide PUT /sync_state, say)
    # is kept rather than overwritten with the stale player_state.
    def end_claimed_sessions!
      return if reload_ended_session_ids.empty?

      with_lock do
        claimed = reload_ended_session_ids
        next if claimed.empty?

        player_state['sessions'] = access_sessions.except(*claimed)
        # An onward session whose only route was a claimed pivot ends too (networks slice
        # 9.3b, 5.1), so no orphaned onward desktop survives a reload.
        prune_unreachable_sessions!
        save!
      end
    end

    def claimed_session_ids
      access_sessions.select { |_pc_id, session| session.is_a?(Hash) && session['via'] == 'claim' }.keys
    end

    # The sessions a reload ends (keyring K2, plan 3.8): every claim, and every relay session
    # (the shared screen closes on reload; the invite itself is still held).
    def reload_ended_session_ids
      access_sessions.select do |_pc_id, session|
        session.is_a?(Hash) && (session['via'] == 'claim' || relay_session?(session))
      end.keys
    end

    # A session the holder's keyboard sees as held: any session but a relay (keyring K2, 3.8).
    # An expired token session counts as not held either (K5, plan 10): a claim or sign-in there
    # replaces it in the one slot.
    def session_held_at_keyboard?(pc_id)
      session = access_sessions[pc_id.to_s]
      session.is_a?(Hash) && !relay_session?(session) && !credential_session_expired?(session)
    end

    # A sign-in answer gains endedPcIds when the sign-in replaced a session and the prune that
    # followed ended any onward ones (keyring K2, plan 3.8). Absent otherwise, so the common
    # answer is unchanged.
    #
    # Keyring K5 (plan 10): when that prune ended an expired token session, the answer also
    # carries tokenExpiredPcIds (a subset of endedPcIds).
    def with_ended_pc_ids(body, ended)
      ended = Array(ended)
      ended.empty? ? body : with_token_expired_pc_ids(body.merge(endedPcIds: ended))
    end

    # { pcId => { npcId, username, displayName, via } } for the scenario response (5.3).
    def sessions_for_client
      reload_ended = reload_ended_session_ids.map(&:to_s)
      survivors = sessions_surviving_reload(reload_ended)
      access_sessions.each_with_object({}) do |(pc_id, session), out|
        next unless session.is_a?(Hash)
        # Nor a session the reload's prune ends through a claimed pivot (keyring K4 R1 m1)
        next if survivors && !reload_ended.include?(pc_id.to_s) && !survivors.include?(pc_id.to_s)
        # The bootstrap ends relay sessions in the same request (end_claimed_sessions!), so
        # it never hands one to the client (keyring K2, plan 3.8)
        next if relay_session?(session)
        # Keyring K4 (plan R10 m5): nor a `from` session whose source chain hits a session the
        # same request ends (the prune that follows ends it), nor one whose chain repeats
        if session.key?('from')
          chain = from_chain(pc_id)
          next if chain.nil? || (chain & reload_ended).any?
        end

        answer = session_for_client(pc_id)
        out[pc_id] = answer if answer
      end
    end

    # The ids of the sessions left once end_claimed_sessions! has run, or nil when it ends
    # nothing. A dry run of the same prune on the in-memory sessions (restored afterwards, never
    # saved), so the bootstrap hands out no session the same request then ends, whichever
    # pivot or source it hung from (keyring K4 R1 m1; it covers foothold sessions too).
    def sessions_surviving_reload(reload_ended)
      return nil if reload_ended.empty?

      original = player_state['sessions']
      begin
        player_state['sessions'] = access_sessions.except(*reload_ended)
        prune_unreachable_sessions!
        access_sessions.keys.map(&:to_s)
      ensure
        player_state['sessions'] = original
      end
    end

    # One PC's entry of sessions_for_client, or nil. A locked session (UI slice 6) carries
    # `locked` so a reload keeps the lock; an unlocked one carries nothing (the absent key is
    # "false"), so the answer never grows for the common case.
    def session_for_client(pc_id)
      session = access_sessions[pc_id.to_s]
      # Keyring K5 (plan 10): an expired token session is never handed to the client
      return nil if credential_session_expired?(session)

      npc = session.is_a?(Hash) ? scenario_room_npc(session['id']) : nil
      return nil unless npc && self.class.account_holder?(npc)

      answer = login_session_answer(npc, session['via'], pc_id: pc_id.to_s, foothold: session['foothold'],
                                                         relay: relay_session?(session), credential: session['credential'],
                                                         from: session['from'])
      answer['locked'] = true if session_locked?(session)
      answer
    end

    # A held session can be locked (UI slice 6): it stays held and signed in, but the player
    # must re-enter the account's password (an ordinary POST /login, counted the same way) to
    # use it again. The boolean lives on the existing session record, one per sign-in PC, so
    # the synced state never grows past the number of sign-in PCs. One predicate and one
    # setter serve every session kind (password, claim, a future keyring grant), so the same
    # function locks and unlocks them all.
    def session_locked?(session)
      session.is_a?(Hash) && session['locked'] == true
    end

    # Lock or unlock a session record in place. Unlock (locked false) is reached only through
    # a fresh sign-in, which start_login_session! builds with no `locked`; it is written here
    # so a granted session can be reopened through the same function with no separate store.
    def set_session_locked!(session, locked)
      return unless session.is_a?(Hash)

      if locked
        session['locked'] = true
      else
        # No caller passes false yet: unlock happens by start_login_session! rebuilding a
        # fresh record. Kept for a future keyring grant that reopens a session in place.
        session.delete('locked')
      end
    end

    # Whether a held session may be locked. A password sign-in (UI slice 6) unlocks with the
    # password. Keyring K-lock (plan 8.6): a `via: "credential"` session the player opened as
    # the account over a foothold or `from` route (a token session carries its proof foothold)
    # unlocks with the account's password or a fresh sign-in with the same credential, which
    # start_login_session! rebuilds without `locked`. A claim or guest session has no way back
    # in, and a relay is the holder's own screen (Disconnect only): neither is lockable.
    def session_lockable?(session)
      return false unless session.is_a?(Hash)
      return true if session['via'] == 'password'
      return false unless session['via'] == 'credential' && !relay_session?(session)

      session['foothold'].present? || session['from'].present?
    end

    # Lock the held session at a sign-in PC (UI slice 6). Only the session's holder can lock
    # it: a PC with no held session is refused (:unprocessable_entity), which also covers a
    # forged request for a PC the player does not hold. The session stays held and signedInPcs
    # is untouched; the answer is the delta { pcId, locked }, never the whole sessions map.
    def lock_session!(pc_id)
      info = find_login_pc(pc_id)
      key = info ? info[:object]['id'].to_s : pc_id.to_s
      session = access_sessions[key]
      unless session.is_a?(Hash)
        return { status: :unprocessable_entity, body: { success: false, message: 'No session is held at this PC' } }
      end
      # An expired token session is not held (keyring K5): refused as an unheld PC. This does not
      # prune or save: the record is cleared by the next write's prune, not by the lock route.
      if credential_session_expired?(session)
        return { status: :unprocessable_entity, body: { success: false, message: 'No session is held at this PC' } }
      end
      # Only a session with a way back in can be locked (owner decision, UI slice 6; widened by
      # keyring K-lock, plan 8.6): see session_lockable?. Refused with the same 422 as before.
      unless session_lockable?(session)
        return { status: :unprocessable_entity, body: { success: false, message: 'Only a signed-in session can be locked' } }
      end

      player_state['sessions'] = access_sessions
      set_session_locked!(player_state['sessions'][key], true)
      # Ops log L1b: past every refusal; the save below stores it
      if info
        write_log_row!('session_lock', as: ops_account_as(session['id']), where: { kind: 'pc', id: key })
      end
      save!
      { status: :ok, body: { success: true, pcId: key, locked: true } }
    end

    def signed_in_pcs
      list = player_state['signedInPcs']
      list.is_a?(Array) ? list : []
    end

    # The account tiles for a sign-in PC's loginPicker (5.3): every admitted account,
    # only those whose NPC the player has met ("known"), or none (false). Each tile is
    # { username, displayName, portrait, avatar } and nothing else.
    #
    # An account-only account (S5c) gets no tile, except the one the PC's own `sharedTile` names
    # (a shared account such as a ship's crew login): that tile is { username, displayName } and
    # nothing else, last in the list. `loginPicker: false` hides it; "known" shows it, as an account
    # with no person behind it can never be met.
    def login_account_tiles(pc)
      picker = pc.key?('loginPicker') ? pc['loginPicker'] : 'accounts'
      return [] if picker == false

      encountered = Array(player_state['encounteredNPCs'])
      tiles = account_npcs.select do |npc|
        !AccessIdentities.account_only?(npc) && # S5c: no tile for an account with no person behind it
          pc_admits_account?(pc, npc) && (picker != 'known' || encountered.include?(npc['id']))
      end.map do |npc|
        {
          'username' => npc['creds']['username'],
          'displayName' => npc['displayName'] || npc['id'],
          'portrait' => self.class.npc_talk_portrait(npc),
          'avatar' => npc['avatar'].is_a?(String) ? npc['avatar'] : nil
        }
      end
      shared = shared_tile_account(pc)
      if shared
        # Never the id in place of a missing name: it is the server's secret. The username is on the tile already.
        name = shared['displayName']
        user = shared['creds']['username']
        tiles << { 'username' => user, 'displayName' => name.is_a?(String) && !name.strip.empty? ? name : user }
      end
      tiles
    end

    # The account-only account a sign-in PC's `sharedTile` names, when that PC admits it; else nil.
    # A person's account, an unknown id or one the PC refuses gives nil (the validator calls each an
    # error). Being in the PC's access list alone never gives a tile.
    def shared_tile_account(pc)
      self.class.shared_tile_account(scenario_data, pc)
    end

    def self.shared_tile_account(scenario, pc)
      id = pc.is_a?(Hash) ? pc['sharedTile'] : nil
      return nil unless id.is_a?(String) && !id.empty?

      npc = scenario_room_npcs(scenario).find { |n| n['id'] == id && account_holder?(n) }
      npc && AccessIdentities.account_only?(npc) && CredentialModel.pc_admits_account?(pc, npc) ? npc : nil
    end

    # Every keycard the scenario defines with a card_id: room objects and their contents,
    # NPC itemsHeld, starting items and profile contents.
    def scenario_keycard_definitions
      found = []
      collect = lambda do |items|
        Array(items).each do |item|
          next unless item.is_a?(Hash)

          found << item if item['type'] == 'keycard' && item['card_id'].present?
          collect.call(item['contents'])
          collect.call(item['itemsHeld'])
        end
      end
      scenario_data['rooms']&.each_value do |room|
        next unless room.is_a?(Hash)

        collect.call(room['objects'])
        Array(room['npcs']).each { |npc| collect.call(npc['itemsHeld']) if npc.is_a?(Hash) }
      end
      collect.call(scenario_data['startItemsInInventory'])
      account_profiles.each_value { |profile| collect.call(profile['contents']) }
      found
    end

    def rfid_cloner_held?
      (player_state['inventory'] || []).any? do |item|
        next false if BreakEscape::ItemIdentity.client_forged?(item)

        item.is_a?(Hash) && (item['type'] || item.dig('scenarioData', 'type')) == 'rfid_cloner'
      end
    end

    def server_clones
      clones = player_state['serverClones']
      clones.is_a?(Hash) ? clones : {}
    end

    # The card_ids carried by keycard items in the inventory. The inventory stores the
    # server's own copy of every keycard (GamesController#canonical_inventory_item), so
    # these are server-written, never a client's field.
    def held_keycard_ids
      Array(player_state['inventory']).filter_map do |item|
        next if BreakEscape::ItemIdentity.client_forged?(item)
        next unless item.is_a?(Hash) && (item['type'] || item.dig('scenarioData', 'type')) == 'keycard'

        card_id = item['card_id'].presence || item.dig('scenarioData', 'card_id').presence
        card_id&.to_s
      end.uniq
    end

    # Cancelled access card ids (the left-card consequence, §3.3b), read from server state.
    # Stored grow-only under the revoked_card_ids global (merge_global_variables!), so the server
    # decides: a revoked id opens no rfid lock, of any kind, and a saved clone of a revoked card
    # is dead too. Honest play reports the cancellation through an ordinary global sync; a client
    # that drops the key cannot un-revoke it.
    def revoked_card_ids
      ids = player_state.dig('globalVariables', REVOKED_CARDS_GLOBAL)
      ids.is_a?(Array) ? ids.map(&:to_s) : []
    end

    # The cards the server knows the player holds: { card_id => uid_only }. A card_id is
    # the real card when a keycard in the inventory carries it and the scenario defines a
    # keycard with it (decided by card_id, never by name: two badges sharing a name are
    # still two cards); a recorded copy counts only while an rfid_cloner is held (4.2),
    # and is UID-only when recorded so. A revoked card (and a clone of one) is excluded, so
    # a cancelled card passes no access-list lock.
    def held_rfid_cards
      carried = held_keycard_ids
      revoked = revoked_card_ids
      held = {}
      scenario_keycard_definitions.each do |card|
        cid = card['card_id'].to_s
        held[cid] = false if carried.include?(cid) && !revoked.include?(cid)
      end
      if rfid_cloner_held?
        server_clones.each do |card_id, record|
          cid = card_id.to_s
          next if held.key?(cid) || revoked.include?(cid)

          held[cid] = record.is_a?(Hash) && record['uidOnly'] == true
        end
      end
      held
    end

    # A copy of this card definition is UID-only (a DESFire card): only a lock with acceptsUIDOnly
    # takes it. record_card_clone!, the clone backfill and the Mythos hint's copy route read this.
    def self.card_copy_uid_only?(definition)
      definition.is_a?(Hash) && definition['rfid_protocol'] == 'MIFARE_DESFire'
    end

    def self.acl_lock?(lock)
      lock.is_a?(Hash) && lock['access'].is_a?(Hash)
    end

    # card_ids from the request as a list of strings, or nil when none were sent.
    def self.normalise_card_ids(card_ids)
      return nil if card_ids.nil?

      Array(card_ids).map(&:to_s).reject(&:empty?).uniq
    end

    # The lock admits this card's id: it is in requires, or it is the card of any NPC
    # whose identity the lock's access list admits (a shared card carries every holder).
    def rfid_identity_passes?(lock, card_id)
      return true if Array(lock['requires']).map(&:to_s).include?(card_id)

      self.class.scenario_room_npcs(scenario_data).any? do |npc|
        card = self.class.npc_card(npc)
        card && card['card_id'].to_s == card_id && self.class.acl_admits?(lock['access'], npc)
      end
    end

    # An rfid lock (section 6, /unlock check 2). Without access: the player must provably hold
    # a card or clone whose id is named in `requires` (rfid_requires_held?), so a POST with no
    # card can no longer open it. With access and card_ids: the first held card that passes
    # opens it. With access and no card_ids (a mixed lock opened by its requires card, which the
    # client sends with no card_ids): the same requires-held check.
    def rfid_lock_passes?(lock, card_ids)
      return rfid_requires_held?(lock) unless self.class.acl_lock?(lock)

      ids = self.class.normalise_card_ids(card_ids)
      return rfid_requires_held?(lock) if ids.nil?

      !rfid_passing_card_id(lock, ids).nil?
    end

    # True when the player provably holds, in server state, a non-revoked card whose id is named
    # in the lock's `requires`. A keycard in the inventory counts when its card_id OR its
    # opens_lock/key_id (ItemIdentity.lock_ref) is a required id, mirroring the client's
    # getCardId; a recorded clone (serverClones) counts while an rfid_cloner is held. A UID-only
    # clone counts only at a lock with acceptsUIDOnly (the rule rfid_passing_card_id applies to
    # the access-list path). A revoked id never counts (the left-card consequence, 3.3b), so a
    # cancelled card or a clone of one is refused. Honest play always holds the required keycard
    # or a recorded clone of it; a card the server cannot see would be refused, but no scenario
    # reaches a requires-only lock that way (phantom ids are opened by an NPC unlockDoor mapping).
    def rfid_requires_held?(lock)
      !rfid_requires_card(lock).nil?
    end

    # The card id rfid_requires_held? matched at a requires-only lock (the first live keycard
    # named in `requires`, else the first usable clone), or nil. Ops log L1b reads it to name
    # the card a badge row records.
    def rfid_requires_card(lock)
      req = Array(lock['requires']).map(&:to_s).reject(&:empty?)
      return nil if req.empty?

      revoked = revoked_card_ids
      # A physical keycard is never UID-only, so a live one in requires always passes.
      live = (req & held_keycard_ref_ids) - revoked
      return live.first if live.any?

      return nil unless rfid_cloner_held?

      accepts_uid = lock['acceptsUIDOnly'] == true
      match = server_clones.find do |card_id, record|
        cid = card_id.to_s
        next false unless req.include?(cid) && !revoked.include?(cid)

        uid_only = record.is_a?(Hash) && record['uidOnly'] == true
        !uid_only || accepts_uid
      end
      match&.first&.to_s
    end

    # Inventory keycard ids resolved as the client resolves a card's id (card_id, else
    # opens_lock/key_id via ItemIdentity.lock_ref), so a requires lock whose keycard carries only
    # opens_lock and no card_id (m01, m02, m05, sis02) is matched the same way client-side.
    # held_keycard_ids is kept card_id-only because the access list resolves an NPC's identity by
    # card_id; only the requires path needs the lock_ref fallback.
    def held_keycard_ref_ids
      Array(player_state['inventory']).filter_map do |item|
        next if BreakEscape::ItemIdentity.client_forged?(item)

        data = item['scenarioData'] || item
        next unless (item['type'] || data['type']) == 'keycard'

        cid = item['card_id'].presence || data['card_id'].presence
        cid ||= BreakEscape::ItemIdentity.lock_ref(data) || BreakEscape::ItemIdentity.lock_ref(item)
        cid&.to_s
      end.uniq
    end

    # The first of these held card ids that opens an access-list rfid lock, or nil.
    def rfid_passing_card_id(lock, ids)
      held = held_rfid_cards
      Array(ids).find do |card_id|
        next false unless held.key?(card_id)
        next false if held[card_id] && lock['acceptsUIDOnly'] != true

        rfid_identity_passes?(lock, card_id)
      end
    end

    # After an access-list rfid unlock: which held card opened it, for the client's toast.
    # The client sends every held card id at once, so naming a copied card would tell the
    # player whose identity the list admits (an NPC's withheld role, or that a person is
    # on a people list). Only the player's own keycard is named: { cardId: id }. A copy
    # answers { viaCopy: true } with no id. nil for a lock with no access list or no
    # card_ids.
    def rfid_unlock_card_answer(target_type, target_id, card_ids)
      lock = target_type == 'door' ? room_data(target_id) : find_scenario_object(target_id)
      return nil unless lock.is_a?(Hash) && lock['lockType'] == 'rfid' && self.class.acl_lock?(lock)

      ids = self.class.normalise_card_ids(card_ids)
      return nil if ids.blank?

      card_id = rfid_passing_card_id(lock, ids)
      return nil if card_id.nil?

      held_keycard_ids.include?(card_id) ? { cardId: card_id } : { viaCopy: true }
    end

    # --- Ops log L1b: badge rows (OPS_LOG_ROWS_PLAN.md 5.1, 13.8) ---

    # The rfid lock a /unlock request would be judged by, or nil: a door or object whose lock is
    # an rfid lock in force and not already open. Server data only, never the request's method.
    def ops_rfid_lock_in_force(target_type, target_id)
      return nil if OpsLog.sources_for(scenario_data).empty? # no logSources: nothing to judge

      if target_type == 'door'
        lock = room_data(target_id)
        return nil unless lock.is_a?(Hash) && lock['locked'] && lock['lockType'] == 'rfid'
        return nil if room_unlocked?(target_id)
      else
        lock = find_scenario_object(target_id)
        return nil unless lock.is_a?(Hash) && lock['locked'] && lock['lockType'] == 'rfid'
        return nil if object_unlocked?(target_id)
      end
      lock
    end

    # The id the badge row names as its place: a door is its room id, an object its own id.
    def ops_badge_where(target_type, lock, target_id)
      return { kind: 'door', id: target_id.to_s } if target_type == 'door'

      id = lock['id'].to_s
      id.empty? ? nil : { kind: 'object', id: id }
    end

    # True when the player could be standing at this lock: a door into a room next to an
    # unlocked room; an object in an unlocked room outside an unpromoted route room, under no
    # sign-in scope that refuses it.
    def ops_rfid_in_reach?(target_type, target_id)
      if target_type == 'door'
        rooms = scenario_data['rooms']
        return false unless rooms.is_a?(Hash)

        return rooms.keys.any? { |room_id| room_unlocked?(room_id) && rooms_connected?(room_id, target_id) }
      end

      room_id = login_scope_of(target_id)&.[](:room_id)
      return false if room_id.blank? || !room_unlocked?(room_id)
      return false if unlock_scope_refused?(target_id) || object_in_unpromoted_route_room?(target_id)

      true
    end

    # badge_swipe ok, written inside the unlock's transaction before the unlock saves (the
    # caller proved: rfid lock in force, not open, validate_unlock passed with method rfid).
    def write_badge_swipe_ok!(target_type, target_id, card_ids)
      lock = ops_rfid_lock_in_force(target_type, target_id)
      # A forged swipe at a place the player has not reached writes nothing (13.8)
      return nil unless lock && ops_rfid_in_reach?(target_type, target_id)

      where = ops_badge_where(target_type, lock, target_id)
      return nil unless where

      ids = self.class.normalise_card_ids(card_ids)
      card_id = self.class.acl_lock?(lock) && !ids.nil? ? rfid_passing_card_id(lock, ids) : rfid_requires_card(lock)
      as = ops_badge_as(card_id, ids)
      # The identity is there only because a source sets showCardHolder: mark it so the reader hides it elsewhere
      detail = as && ops_badge_flag_only?(card_id, ids) ? { 'flagged' => 1 } : nil
      write_log_row!('badge_swipe', as: as, where: where, result: 'ok', detail: detail)
    end

    # badge_swipe denied: a refused method rfid request at an rfid lock in force, in reach, by a
    # player holding an rfid card or clone. Saves nothing itself; the caller saves when stored.
    def write_badge_swipe_denied!(target_type, target_id)
      lock = ops_rfid_lock_in_force(target_type, target_id)
      return nil unless lock && ops_rfid_in_reach?(target_type, target_id) && held_rfid_cards.any?

      where = ops_badge_where(target_type, lock, target_id)
      return nil unless where

      write_log_row!('badge_swipe', as: nil, where: where, result: 'denied', save_limit: true)
    end

    # Who a granted swipe is recorded as (13.8). The holder's own keycard names its holder; a
    # copy names the holder only when the request carried one card or a source sets
    # showCardHolder; a card with no single holder is named by the card.
    def ops_badge_as(card_id, ids)
      return nil if card_id.blank?

      card_id = card_id.to_s
      return nil unless ops_badge_holder_natural?(card_id, ids) || ops_badge_flag_set?

      holders = self.class.scenario_room_npcs(scenario_data).select do |npc|
        self.class.npc_card(npc)&.[]('card_id').to_s == card_id
      end
      if holders.size == 1 && OpsLog.kinds['npc'][:name].call(self, holders.first['id'].to_s)
        return { npc: holders.first['id'].to_s }
      end

      OpsLog.kinds['card'][:name].call(self, card_id) ? { card: card_id } : nil
    end

    # The holder is named without any source's flag: the holder's own keycard, or one card sent.
    def ops_badge_holder_natural?(card_id, ids)
      held_keycard_ref_ids.include?(card_id.to_s) || ids.nil? || ids.size <= 1
    end

    def ops_badge_flag_set?
      OpsLog.sources_for(scenario_data).any? { |_id, source, _cap| source['showCardHolder'] == true }
    end

    # True when the identity is kept by showCardHolder alone (a source without it must not show it).
    def ops_badge_flag_only?(card_id, ids)
      !ops_badge_holder_natural?(card_id, ids) && ops_badge_flag_set?
    end

    # True when a refused rfid unlock with card_ids would have passed but for a UID-only
    # copy at a lock without acceptsUIDOnly: the controller answers reason "uid_only".
    def uid_only_refusal?(target_type, target_id, card_ids)
      return false if target_type != 'door' && unlock_scope_refused?(target_id)
      # Served-but-unearned route room (§3.6): leak no uid_only reason for its objects.
      return false if target_type != 'door' && object_in_unpromoted_route_room?(target_id)
      # A locked room not yet opened: no uid_only reason, as for an invented id
      return false if target_type != 'door' && object_room_unreached?(target_id)

      lock = target_type == 'door' ? room_data(target_id) : find_scenario_object(target_id)
      return false unless lock.is_a?(Hash) && lock['lockType'] == 'rfid' && self.class.acl_lock?(lock)
      return false if lock['acceptsUIDOnly'] == true

      ids = self.class.normalise_card_ids(card_ids)
      return false if ids.blank?

      held = held_rfid_cards
      ids.any? { |card_id| held[card_id] == true && rfid_identity_passes?(lock, card_id) }
    end

    # POST /clone_card (section 6): record a copy the card copier made, only of the
    # source's own card. Returns { status:, body: }.
    def record_card_clone!(card_id:, npc_id: nil, object_id: nil, held_card: false, card: nil)
      refuse = ->(message) { { status: :forbidden, body: { success: false, message: message } } }
      return refuse.call('No card copier') unless rfid_cloner_held?

      if npc_id.present?
        npc = scenario_room_npc(npc_id)
        definition = self.class.npc_card(npc)
        return refuse.call('No card to copy') unless definition && definition['card_id'].present?
        return refuse.call('NPC not encountered') unless npc_met_or_record!(npc['id'])
        return refuse.call('This card cannot be copied') if npc['cloneable'] == false

        source = { 'npc' => npc['id'] }
      elsif object_id.present?
        definition = clone_source_keycard(object_id)
        return refuse.call('Keycard not within reach') unless definition

        source = { 'object' => definition['id'] || object_id.to_s }
      elsif held_card
        # A held keycard with no id (an NPC's itemsHeld badge): the source is the held
        # card that carries this card_id, as held_rfid_cards decides "held".
        definition = held_clone_source_keycard(card_id)
        return refuse.call('Keycard not held') unless definition

        source = { 'held' => definition['card_id'].to_s }
      else
        return { status: :bad_request, body: { success: false, message: 'Missing npc_id, object_id or held_card' } }
      end

      return { status: :ok, body: { success: true, recorded: false } } unless definition['card_id'].to_s == card_id.to_s

      stored_card_id = definition['card_id'].to_s
      player_state['serverClones'] = server_clones
      # Overwriting the record drops any `listed: false` mark (remove_saved_card!), so a
      # fresh copy of a removed card is listed again by the bootstrap repair (SYNC_DELTAS_PLAN 5.2).
      player_state['serverClones'][stored_card_id] = {
        'source' => source,
        'uidOnly' => self.class.card_copy_uid_only?(definition)
      }

      # Only a recorded copy stores a display card, and only its name/protocol/authored
      # fields come from the server definition; the client supplies attack progress alone (5.2).
      saved = add_saved_card!(definition, card) if card.is_a?(Hash)
      save!

      body = { success: true, recorded: true }
      unless card.nil?
        body[:saved] = saved == :saved
        body[:reason] = saved.to_s unless saved == :saved
      end
      { status: :ok, body: body }
    end

    # The scenario keycard a held-card copy may be taken from: one the scenario defines
    # with this card_id, a keycard in the inventory carries it, and neither the definition
    # nor the held item is "cloneable": false. nil otherwise.
    def held_clone_source_keycard(card_id)
      card_id = card_id.to_s
      return nil if card_id.empty? || !held_keycard_ids.include?(card_id)

      held_item = Array(player_state['inventory']).find do |item|
        item.is_a?(Hash) && item['type'] == 'keycard' && item['card_id'].to_s == card_id
      end
      return nil if held_item && held_item['cloneable'] == false

      scenario_keycard_definitions.find { |k| k['card_id'].to_s == card_id && k['cloneable'] != false }
    end

    # The keycard object a copy may be taken from: a keycard with a card_id, not
    # "cloneable": false, that the inventory holds or that sits in a reachable room with
    # every container above it unlocked. nil otherwise.
    def clone_source_keycard(object_id)
      info = login_scope_of(object_id)
      located = info && info[:object]['type'] == 'keycard' ? info[:object] : nil
      card = located || scenario_keycard_definitions.find { |k| k['id'] == object_id.to_s }
      return nil unless card && card['type'] == 'keycard' && card['card_id'].present? && card['cloneable'] != false

      # Held: the definition is in the inventory and the held item carries its card_id
      # (a name match alone would let one badge stand for another with the same name).
      return card if held_keycard_ids.include?(card['card_id'].to_s) &&
                     BreakEscape::ItemIdentity.held_in?(card, player_state['inventory'] || [])

      in_reach = located.equal?(card) && info[:scope].nil? && info[:room_id] &&
                 (!room_data(info[:room_id])['locked'] || room_unlocked?(info[:room_id])) &&
                 path_unlocked?(info[:path])
      in_reach ? card : nil
    end

    # /unlock check 1 (section 6): true for a sign-in PC, and for an object under a
    # sign-in PC or in a profile unless a session admits its scope and every container
    # above it is unlocked. The keypad feedback helpers ask it too, so a refused target
    # gets no PIN pips or letter-case hint.
    def unlock_scope_refused?(target_id)
      located = login_scope_of(target_id)
      return false unless located
      return true if self.class.login_pc?(located[:object])

      !located[:scope].nil? && !(session_admits?(located[:scope]) && path_unlocked?(located[:path]))
    end

    # Why an unlock under a sign-in PC or a profile is refused for its scope rather than its
    # code (review R3 m1), or nil. Only where the player already knows the object is there: they
    # hold the session that showed it, and that session is refused because its PC is off
    # ('off' at the keyboard, 'not_responding' remotely) or its route is down ('unreachable').
    # A share path, an object under no held session, a wrong code and a locked container above
    # all give nil, so they still answer exactly as an invented id. Only an object with every
    # folder above it already unlocked gets a reason. The lock screen counts no attempt.
    UNLOCK_REFUSAL_MESSAGES = { 'off' => NetworkAccess::PC_OFF_MESSAGE, 'not_responding' => 'This PC is not responding.',
                                'unreachable' => "This PC can't be reached.",
                                # Keyring K5 (plan 10): %{label} is the token's label
                                'expired' => '%{label} has expired.' }.freeze

    def unlock_session_refusal(target_type, target_id)
      return nil if target_type.to_s == 'door' || !unlock_scope_refused?(target_id)

      # Review R4 m1: an object behind a container still locked has never been shown, so it
      # answers as an invented id; a reason here would confirm a guessed id exists
      located = login_scope_of(target_id)
      return nil unless located && path_unlocked?(located[:path])

      scope = located[:scope]
      pcs =
        case scope && scope[:type]
        when 'login_pc'
          access_sessions[scope[:id].to_s].is_a?(Hash) ? [scope[:id].to_s] : []
        when 'profile'
          profile = account_profiles[scope[:id]]
          held = profile ? access_sessions.keys.map(&:to_s) : []
          held.select { |pc_id| (npc = session_identity(pc_id)) && self.class.acl_admits?(profile['for'], npc) }
        else
          []
        end
      # A session that would admit it means the refusal is a locked container above, not the PC
      return nil if pcs.empty? || pcs.any? { |pc_id| session_route_up?(pc_id) }

      pc_id = pcs.first
      # Keyring K5 (plan 10): a session token that has run out
      expired = access_sessions[pc_id]
      if credential_session_expired?(expired)
        label = credential_label(token_entry(expired['credential']))
        label = 'The session token' if label.blank?
        return { reason: 'expired', message: format(UNLOCK_REFUSAL_MESSAGES['expired'], label: label) }
      end

      info = find_login_pc(pc_id)
      reason =
        if info && host_service_off?(info[:object])
          # Any remote route field (foothold, from, relay) means the PC is not at hand (K2, 3.8)
          s = access_sessions[pc_id]
          s['foothold'].present? || remote_route_session?(s) ? 'not_responding' : 'off'
        else
          'unreachable'
        end
      { reason: reason, message: UNLOCK_REFUSAL_MESSAGES[reason] }
    end

    def record_copied_item!(item_id)
      return if item_id.blank?

      player_state['copiedItems'] = Array(player_state['copiedItems'])
      player_state['copiedItems'] << item_id.to_s unless player_state['copiedItems'].include?(item_id.to_s)
      save!
    end

    def copied_item_ids
      Array(player_state['copiedItems'])
    end

    private

    def locate_object_in(obj, target, scope, path, client_id = nil)
      return nil unless obj.is_a?(Hash)
      if obj['id'] == target || obj['name'] == target || (client_id && client_id == target)
        return { object: obj, scope: scope, path: path }
      end

      contents = obj['contents']
      return nil unless contents.is_a?(Array)

      child_scope, child_path =
        if scope.nil? && self.class.login_pc?(obj)
          [{ type: 'login_pc', id: obj['id'] }, []]
        else
          [scope, path + [obj]]
        end
      contents.each do |child|
        found = locate_object_in(child, target, child_scope, child_path)
        return found if found
      end
      nil
    end

    def find_in_tree(items, scope, path, &match)
      Array(items).each do |obj|
        next unless obj.is_a?(Hash)
        return { object: obj, scope: scope, path: path } if match.call(obj)
        next unless obj['contents'].is_a?(Array)

        found = find_in_tree(obj['contents'], scope, path + [obj], &match)
        return found if found
      end
      nil
    end

    def login_failures
      player_state['loginFailures'] = {} unless player_state['loginFailures'].is_a?(Hash)
      player_state['loginFailures']
    end

    def login_lockouts
      player_state['loginLockouts'] = [] unless player_state['loginLockouts'].is_a?(Array)
      player_state['loginLockouts']
    end

    def login_locked_out_answer
      { status: :unprocessable_entity,
        body: { success: false, message: LOGIN_LOCKED_OUT, lockedOut: true, attemptsLeft: 0 } }
    end

    # A failure key ("pcId|username") belongs to a real account.
    def account_login_key?(key, account_usernames)
      account_usernames.include?(AccessIdentities.lockout_key_parts(key)&.last)
    end

    def account_usernames
      account_npcs.map { |npc| self.class.normalise_username(npc['creds']['username']) }
    end

    # Count a failed sign-in for this PC and normalised username (section 6). A new entry
    # gets seq one above the largest; a non-account entry past the 200th drops the one
    # with the smallest seq. At the policy's maxAttempts the username is locked out.
    def record_login_failure!(pc, key, account:)
      failures = login_failures
      entry = failures[key]
      if entry.is_a?(Hash)
        entry['n'] = entry['n'].to_i + 1
      else
        seq = failures.values.map { |e| e.is_a?(Hash) ? e['seq'].to_i : 0 }.max.to_i + 1
        failures[key] = { 'n' => 1, 'seq' => seq }
        trim_non_account_failures!(failures) unless account
      end

      count = failures[key]['n']
      max = login_max_attempts(pc)
      # Ops log L1b: the typed username as the key holds it (normalised); this method saves
      write_log_row!('signin_fail', as: { typed: AccessIdentities.lockout_key_parts(key)&.last.to_s },
                                    where: { kind: 'pc', id: pc['id'].to_s }, result: 'fail', own: true)
      if max && count >= max
        add_login_lockout!(key, account: account)
        save!
        return login_locked_out_answer
      end

      save!
      { status: :unprocessable_entity,
        body: { success: false, message: LOGIN_INCORRECT, attemptsLeft: max ? max - count : nil } }
    end

    # Ops log L1b: { account: } for the account NPC with this id, or nil (a guest or any
    # session that is not an account).
    def ops_account_as(npc_id)
      npc = account_npcs.find { |n| n['id'].to_s == npc_id.to_s }
      npc ? { account: npc['creds']['username'] } : nil
    end

    def trim_non_account_failures!(failures)
      usernames = account_usernames
      non_account = failures.reject { |key, _| account_login_key?(key, usernames) }
      return if non_account.size <= MAX_NON_ACCOUNT_LOGIN_ENTRIES

      oldest = non_account.min_by { |_key, e| e.is_a?(Hash) ? e['seq'].to_i : 0 }&.first
      failures.delete(oldest) if oldest
    end

    def add_login_lockout!(key, account:)
      lockouts = login_lockouts
      return if lockouts.include?(key)

      # Ops log L1b: one per lockout; record_login_failure! saves
      pc_part, typed_part = AccessIdentities.lockout_key_parts(key)
      write_log_row!('signin_lockout', as: { typed: typed_part.to_s }, where: { kind: 'pc', id: pc_part.to_s }, own: true)

      unless account
        usernames = account_usernames
        non_account = lockouts.reject { |k| account_login_key?(k, usernames) }
        if non_account.size >= MAX_NON_ACCOUNT_LOGIN_ENTRIES
          lockouts.delete_at(lockouts.index(non_account.first))
        end
      end
      lockouts << key
    end

    # Writes the one session slot at a PC and returns the ids of the onward sessions that
    # ended because this sign-in replaced a session there (keyring K2, plan 3.8: the prune runs
    # after the write, so a relay replacing a pivot ends the sessions beyond it). [] when the
    # slot was empty. The caller saves and answers the ids as endedPcIds.
    #
    # Keyring K2: credential: (a registry id) with via 'credential', and the route: foothold:
    # or relay: true (K4 adds from:). A relay sign-in is not recorded in signedInPcs, so it
    # never proves a `session` credential or completes a sign-in task.
    def start_login_session!(pc_id, npc, via, foothold: nil, credential: nil, relay: false, from: nil, access: nil, technique: nil)
      # A password (or remote) sign-in at a PC ends a guest session there (review R1 M1): one
      # screen holds one session. A claim is the guest's own session, or an owner's at an owned PC.
      # A relay sign-in keeps that rule (one screen, one session; plan 7.2).
      end_guest_session_at!(pc_id) unless via == 'claim'
      player_state['sessions'] = access_sessions
      previous = player_state['sessions'][pc_id.to_s]
      replaced = previous.is_a?(Hash)
      # Keyring K4 R1 m2: a different account signing in at a source PC (Switch user) ends the
      # `from` sessions opened from it, as losing a pivot does; the prune below then ends any
      # chained beyond them. The same account signing in again keeps them.
      switched = replaced && previous['id'].to_s != npc['id'].to_s ? from_sessions_of(pc_id) : []
      record = { 'id' => npc['id'], 'via' => via }
      record['credential'] = credential.to_s if credential.present?
      # A session opened over the network records its foothold (slice 9.3a, 4.1)
      record['foothold'] = foothold if foothold.present?
      # Keyring K4: a sign-in from a desktop records its source PC (plan 3.8)
      record['from'] = from.to_s if from.present?
      record['relay'] = true if relay
      # Network ops S3 (plan 5.4): a technique session records its level and the finding that granted it
      record['access'] = access.to_s if access.present?
      record['technique'] = technique.to_s if technique.present?
      player_state['sessions'][pc_id.to_s] = record
      # own: true on every sign-in row: only the player's own request reaches this method or the
      # login failure path, so a log with markOwnRows can say the row is theirs.
      # Ops log L1b: a typed password or a credential; a claim, and S3's technique, write no
      # sign-in row here. Both callers save.
      if %w[password credential].include?(via)
        route = if relay then 'relay' elsif from.present? then 'from' elsif foothold.present? then 'foothold' else 'keyboard' end
        write_log_row!('signin_ok', as: ops_account_as(npc['id']), where: { kind: 'pc', id: pc_id.to_s },
                                    detail: { 'method' => via, 'route' => route }, own: true)
      end
      # Neither a relay nor a token sign-in is a lasting sign-in (K2, K5 plan 10): signedInPcs is
      # grow-only and proves `session` credentials and sign-in tasks for good
      unless relay || (credential.present? && token_entry(credential))
        player_state['signedInPcs'] = signed_in_pcs
        player_state['signedInPcs'] << pc_id.to_s unless player_state['signedInPcs'].include?(pc_id.to_s)
      end
      return [] unless replaced

      player_state['sessions'] = player_state['sessions'].except(*switched) if switched.any?
      switched + prune_unreachable_sessions!
    end

    # The ids of the sessions opened `from` the given PC (direct onward sessions only).
    def from_sessions_of(pc_id)
      access_sessions.select { |_id, session| session.is_a?(Hash) && session['from'].to_s == pc_id.to_s }.keys
    end

    # A remote session (slice 9.3a, 4.4) adds remote, footholdId and host, the PC's label,
    # because its room may never have loaded. A local session's answer is unchanged.
    #
    # Keyring K2 (plan 3.8): a credential session adds its kind and label; a relay session adds
    # relay: true and the host (remote stays absent: the mirror reads it as remote: false).
    #
    # Keyring K4: a `from` session adds remote: true, fromPcId, the host and the source's label
    # (fromHost, for the "Remote sign-in from ..." header), and no footholdId.
    #
    # H7b L1 (CONTRACT_LOOK.md 2): an answer for a named PC gains what looking round it reads (`look`,
    # `looked`, `localFindings`), each only when it has something, so a PC with no local service and
    # no look answers as before.
    def login_session_answer(npc, via, pc_id: nil, foothold: nil, relay: false, credential: nil, from: nil)
      answer = login_session_answer_fields(npc, via, pc_id: pc_id, foothold: foothold, relay: relay,
                                                     credential: credential, from: from)
      # a relay session can never look round, so its answer carries none of the look fields
      pc_id.present? && !relay ? answer.merge(ops_local_session_fields(pc_id)) : answer
    end

    def login_session_answer_fields(npc, via, pc_id: nil, foothold: nil, relay: false, credential: nil, from: nil)
      answer = {
        'npcId' => npc['id'],
        'username' => npc['creds']['username'],
        'displayName' => npc['displayName'] || npc['id'],
        'via' => via
      }
      # The account's picture source, so the desktop's taskbar shows its headshot even when the
      # NPC's room never loaded (UI PC 2 fix round 1, M2). Computed here, never stored, and sent
      # only with a sign-in answer or the scenario's `sessions` on load; nothing in player_state.
      portrait = self.class.npc_talk_portrait(npc)
      answer['portrait'] = portrait if portrait
      answer['avatar'] = npc['avatar'] if npc['avatar'].is_a?(String) && !npc['avatar'].empty?
      answer.merge!(credential_session_fields(credential)) if credential.present?
      answer['access'] = 'admin' if pc_id.present? && client_access_level(pc_id) == 'admin'
      if relay
        pc = find_login_pc(pc_id)&.dig(:object)
        return answer.merge('relay' => true, 'host' => pc ? host_label(pc) : pc_id.to_s)
      end
      if from.present?
        pc = find_login_pc(pc_id)&.dig(:object)
        source = find_login_pc(from)&.dig(:object)
        return answer.merge('remote' => true, 'fromPcId' => from.to_s, 'host' => pc ? host_label(pc) : pc_id.to_s,
                            'fromHost' => source ? host_label(source) : from.to_s)
      end
      return answer unless foothold.present?

      pc = find_login_pc(pc_id)&.dig(:object)
      answer.merge('remote' => true, 'footholdId' => foothold, 'host' => pc ? host_label(pc) : pc_id.to_s)
    end

    # The level the client is told for a session at a PC (OPS_CORE_PLAN.md 0): 'admin', 'user',
    # or nil when the session holds nothing now. Callers only ever test for 'admin'.
    def client_access_level(pc_id)
      session_access(pc_id)
    end

    # Each sign-in PC in a filtered room carries its account tiles (5.3), read from the
    # scenario's own definition of the PC.
    def attach_login_accounts!(objects)
      Array(objects).each do |obj|
        next unless obj.is_a?(Hash)

        # A headless host (slice 9.3a, 3.4) shows no account tiles: it has no screen.
        if self.class.login_pc?(obj) && !BreakEscape::NetworkModel.headless?(obj)
          pc = find_login_pc(obj['id'])&.dig(:object) || obj
          obj['loginAccounts'] = login_account_tiles(pc)
          # A written-down password (slice 9.1, 5.3): room data says only that a note is
          # there; its text is served by GET /login_accounts.
          obj['hasPostit'] = true if login_postit_for(pc)
        end
        attach_login_accounts!(obj['contents']) if obj['contents'].is_a?(Array)
      end
    end

    public

    # The unlock methods each lockType accepts. The client names the method it
    # used, so a method that doesn't belong to the lock is refused before any
    # other check: otherwise claiming 'key' or 'rfid' would open a PIN safe.
    # A key lock also takes a lockpick. A missing lockType means key, as on the
    # client (unlock-system.js getLockRequirementsForItem). Lock types not listed
    # here (ransomware_display, and the type-dispatched minigames) never unlock
    # through a client-named method. 'npc', 'unlocked' and 'flag_reward' are
    # checked separately, against the NPC, the scenario and the claimed flag.
    UNLOCK_METHODS_BY_LOCK_TYPE = {
      'key' => %w[key lockpick],
      'pin' => %w[pin],
      'password' => %w[password],
      'flag' => %w[flag],
      'biometric' => %w[biometric],
      'bluetooth' => %w[bluetooth],
      'ble' => %w[ble],
      'rfid' => %w[rfid],
      'combination' => %w[combination],
      'cryptex' => %w[cryptex],
      # SK1: a door the story keeps shut takes no method at all. Only the story opens it, through
      # an NPC with permission ('npc' above) or unlock_room! (a flag reward, a deduction effect).
      # A type missing here is refused the same way; this entry keeps that from being an accident.
      'story' => []
    }.freeze

    def unlock_method_matches_lock?(lock_type, method)
      allowed = UNLOCK_METHODS_BY_LOCK_TYPE[lock_type.presence || 'key']
      allowed.present? && allowed.include?(method.to_s)
    end

    # A pin/password attempt matches the lock's secret. A blank or nil secret never
    # matches, so a lock opened only by a scripted unlock cannot be opened by an empty
    # attempt (nil.to_s == "" would otherwise pass). loose: the lock opted in to ignoring
    # capitals and spaces (CaptureModel.loose_password_lock?).
    def self.secret_matches?(required, attempt, loose: false)
      return false if required.to_s.strip.empty?
      return true if required.to_s == attempt.to_s
      return false unless loose

      want = CaptureModel.loose_password(required)
      !want.nil? && want == CaptureModel.loose_password(attempt)
    end

    # Whether an answer opens a combination padlock or a cryptex (unlock gaps build,
    # 2026-11-12). The secret is the lock's `requires`, which never reaches the client.
    # A combination is compared as its numbers in order, so "12-30-5" from the dials
    # matches `requires` written "12-30-05", "12 30 5" or [12, 30, 5]. A cryptex word
    # is compared ignoring case and outer spaces: its wheels show fixed letters, so case
    # can only differ by an authoring slip. A blank secret or answer never opens.
    def self.lock_answer_matches?(lock_type, secret, attempt)
      case lock_type
      when 'combination', 'cryptex'
        # The normalisation lives in one place, CaptureModel.answer_key, so the comparator and
        # the two answer sets agree on what equal means. A blank, nil or malformed secret or
        # attempt gives nil, which never equals a real key, so nothing opens.
        want = CaptureModel.answer_key(lock_type, secret)
        got = CaptureModel.answer_key(lock_type, attempt)
        !want.nil? && want == got
      else
        false
      end
    end

    # The authored answers the combination and cryptex minigames once read on the client.
    # `requires` is the server's secret; these copies leave every payload so an author who
    # also wrote the answer there does not ship it (unlock gaps build).
    def self.strip_lock_answers!(obj)
      return unless obj.is_a?(Hash)

      obj.delete('combination') if obj['lockType'] == 'combination'
      obj['cryptexConfig'].delete('answer') if obj['cryptexConfig'].is_a?(Hash)
    end

    # A flag-station reward of type unlock_object opens its object on the client,
    # which then reports method 'flag_reward'. Accept that only when the object is
    # the target of such a reward and the player has claimed the flag that pays it
    # (process_flag_rewards records the flag before the client applies rewards).
    def flag_reward_unlocks_object?(object)
      claimed = Array(player_state['flag_rewards_claimed']).map { |f| f.to_s.downcase }
      return false if claimed.empty?

      object_refs = [object['id'], object['name']].compact.map(&:to_s)
      resolve = lambda do |ref|
        next nil unless ref.is_a?(String)
        ref.match?(/\A[^:]+:flag_\d+\z/) ? resolve_flag_ref(ref) : ref
      end
      targets_object = ->(reward) { reward.is_a?(Hash) && reward['type'] == 'unlock_object' && object_refs.include?(reward['objectId'].to_s) }

      stations = []
      scenario_data['rooms']&.each_value do |room|
        room['objects']&.each { |o| stations << o if o['flagRewards'] }
        room['npcs']&.each { |n| n['itemsHeld']&.each { |i| stations << i if i['flagRewards'] } }
      end

      stations.any? do |station|
        rewards = station['flagRewards']
        paying_flags =
          if rewards.is_a?(Hash)
            rewards.select { |_flag, reward| targets_object.(reward) }.keys
          elsif rewards.is_a?(Array) && station['requires']
            rewards.any?(&targets_object) ? [resolve.(station['requires'])] : []
          elsif rewards.is_a?(Array)
            rewards.each_index.select { |i| targets_object.(rewards[i]) }.map { |i| resolve.(Array(station['flags'])[i]) }
          else
            []
          end
        paying_flags.compact.any? { |flag| claimed.include?(flag.to_s.downcase) }
      end
    end

    # Flag stations (objects, or items NPCs hold) with an unlock_object reward
    # for this object, whichever flag pays it.
    def flag_reward_stations_targeting(object)
      object_refs = [object['id'], object['name']].compact.map(&:to_s)
      return [] if object_refs.empty?

      targets_object = ->(reward) { reward.is_a?(Hash) && reward['type'] == 'unlock_object' && object_refs.include?(reward['objectId'].to_s) }
      stations = []
      scenario_data['rooms']&.each_value do |room|
        room['objects']&.each { |o| stations << o if o['flagRewards'] }
        room['npcs']&.each { |n| n['itemsHeld']&.each { |i| stations << i if i['flagRewards'] } }
      end
      stations.select do |station|
        rewards = station['flagRewards']
        (rewards.is_a?(Hash) ? rewards.values : Array(rewards)).any?(&targets_object)
      end
    end

    # E-NP: a key lock authored `pickable: false` (a "warded" lock) refuses a lockpick; only
    # its key opens it. A key lock is lockType 'key' or a locked entry with no lockType. Other
    # lock types never take a lockpick, so the flag means nothing there.
    WARDED_REFUSAL_MESSAGE = 'This lock is too fine to pick.'.freeze

    def warded_key_lock?(lock)
      return false unless lock.is_a?(Hash) && lock['pickable'] == false && lock['locked']

      lock['lockType'].blank? || lock['lockType'] == 'key'
    end

    # The refusal to send when a lockpick unlock is refused because the lock is warded, else nil.
    # Judged on the scenario's own data, and only for a lock in force, so an invented id still
    # answers as any other bad attempt.
    def warded_lockpick_refusal(target_type, target_id, method)
      return nil unless method.to_s == 'lockpick'

      lock = target_type.to_s == 'door' ? room_data(target_id) : find_scenario_object(target_id)
      return nil unless warded_key_lock?(lock)
      # Review R4 m1 (as pin_cracker_feedback): an object never shown to the player (under a sign-in
      # PC or profile with no session, behind a locked container, in an unpromoted route room)
      # answers as an invented id, or a reason here would confirm a guessed id exists
      if target_type.to_s != 'door'
        return nil if unlock_scope_refused?(target_id) || object_in_unpromoted_route_room?(target_id)

        located = login_scope_of(target_id)
        return nil if located && !path_unlocked?(located[:path])

        # R2-m1: nor one in an ordinary locked room the player has not opened (never served)
        room = located&.[](:room_id)
        return nil if room.present? && room_data(room).is_a?(Hash) && room_data(room)['locked'] && !room_unlocked?(room)
      end

      { reason: 'not_pickable', message: lock['wardedMessage'].presence || WARDED_REFUSAL_MESSAGE }
    end

    # Unlock validation
    # card_ids: every card id the client holds, sent for an rfid lock with an access list
    # (access model 4.1); nil when the client sent none.
    def validate_unlock(target_type, target_id, attempt, method, card_ids: nil, resolved: nil)
      Rails.logger.info "[BreakEscape] validate_unlock: type=#{target_type}, id=#{target_id}, method=#{method}"

      if target_type == 'door'
        # Check if already unlocked in player state (grants access regardless of method)
        if room_unlocked?(target_id)
          Rails.logger.info "[BreakEscape] Door already unlocked in player state, granting access"
          return true
        end

        room = room_data(target_id)
        return false unless room

        Rails.logger.debug "[BreakEscape] Room data: locked=#{room['locked']}, lockType=#{room['lockType']}"

        # If room is LOCKED, it requires validation
        if room['locked']
          Rails.logger.info "[BreakEscape] Room is LOCKED, method must be valid: #{method}"

          # Handle method='unlocked' - REJECT for locked doors
          if method == 'unlocked'
            Rails.logger.warn "[BreakEscape] SECURITY VIOLATION: Client sent method='unlocked' for LOCKED door: #{target_id}"
            return false
          end

          # NPC unlock: the NPC must have been met and hold permission for this door (an unlockDoor
          # mapping or `unlockable`). A room's npcUnlockRequires (a ServerEvidence spec) is the hard
          # check on top, read for every NPC that can open it (SERVER_TRUST_FIX_PLAN.md S4).
          if method == 'npc'
            npc_id = attempt  # NPC id is passed as 'attempt'
            # Own rooms: no NPC ever opens one for the player (the controller refuses first; this
            # is the model's own guard for any other caller)
            return false if own_room?(target_id)
            return false unless npc_mapping_unlocks_door?(npc_id, target_id) || validate_npc_unlock(npc_id, target_id)

            # A present key is always read: `null` is malformed and fails closed.
            return true unless room.key?('npcUnlockRequires')

            spec = room['npcUnlockRequires']
            return true if BreakEscape::ServerEvidence.met?(self, spec)

            Rails.logger.info "[BreakEscape] npcUnlockRequires unmet for #{target_id}: #{BreakEscape::ServerEvidence.unmet(self, spec).join(', ')}"
            return false
          end

          unless unlock_method_matches_lock?(room['lockType'], method)
            Rails.logger.warn "[BreakEscape] SECURITY VIOLATION: method='#{method}' does not match lockType='#{room['lockType']}' for door: #{target_id}"
            return false
          end

          result = case method
          when 'key'
            # Server validates player has the correct key in inventory
            is_valid = room['requires'].present? && has_key_in_inventory?(room['requires'])
            Rails.logger.info "[BreakEscape] Key validation result: #{is_valid}"
            is_valid
          when 'lockpick'
            # Server validates player has lockpick in inventory
            # Lockpick can bypass any key-based lock (the lockType check above
            # has already confirmed this is a key lock)
            # E-NP: a warded key lock (pickable: false) takes only its key
            is_valid = !warded_key_lock?(room) && has_lockpick_in_inventory?
            Rails.logger.info "[BreakEscape] Lockpick validation result: #{is_valid}"
            is_valid
          when 'rfid'
            # Never client-trusted: without an access list the player must hold, in the server's
            # inventory, an unforged keycard (or recorded clone) named in `requires`; with one, the
            # held cards are checked against the list (access model 4.1, section 6). A card taken
            # from a container reaches that inventory through /inventory add (F-084).
            is_valid = rfid_lock_passes?(room, card_ids)
            Rails.logger.info "[BreakEscape] rfid validation result: #{is_valid}"
            is_valid
          when 'biometric'
            # The reader decided the match on the client; a room with requiresSample also needs
            # a reached, matching sample on the server (server trust S10)
            is_valid = biometric_sample_passes?(room)
            Rails.logger.info "[BreakEscape] biometric validation result: #{is_valid}"
            is_valid
          when 'bluetooth', 'ble'
            # Client validated these - trust it, now that the method is known to
            # match the door's lockType (player had the bluetooth device)
            Rails.logger.info "[BreakEscape] #{method} validation passed (trusted client)"
            true
          when 'pin', 'password'
            # Server validates password/PIN attempts
            is_valid = self.class.secret_matches?(room['requires'], attempt, loose: CaptureModel.loose_password_lock?(room))
            Rails.logger.info "[BreakEscape] #{method} validation result: #{is_valid}"
            is_valid
          when 'combination', 'cryptex'
            is_valid = self.class.lock_answer_matches?(method, room['requires'], attempt)
            Rails.logger.info "[BreakEscape] #{method} validation result: #{is_valid}"
            is_valid
          else
            Rails.logger.warn "[BreakEscape] SECURITY VIOLATION: No valid unlock method for LOCKED door: #{target_id}, method=#{method}"
            false
          end

          Rails.logger.info "[BreakEscape] validate_unlock returning: #{result}"
          result
        else
          # Room is unlocked
          if method == 'unlocked'
            Rails.logger.info "[BreakEscape] Door is unlocked in scenario data, granting access"
            true
          else
            Rails.logger.warn "[BreakEscape] Client sent method='#{method}' for UNLOCKED door: #{target_id}, but room has no lock"
            true # Still allow access since room is unlocked
          end
        end
      else
        # Access model, /unlock check 1, before any other (section 6): a sign-in PC is
        # opened by a session, never here, whatever the method; an object under a sign-in
        # PC or in a profile needs a session that admits it and every container above it
        # unlocked.
        if unlock_scope_refused?(target_id)
          Rails.logger.warn "[BreakEscape] Refused unlock of #{target_id} (method=#{method}): a sign-in PC, or no session admits it"
          return false
        end

        # Second step (S8c): a target the caller already resolved is used as given, and is
        # refused as an invented id would be when it sits behind a closed gated container or
        # is a carried gated object that has left the player.
        resolved_object = resolved.is_a?(Hash) ? resolved[:object] : nil
        if resolved_object
          resolved_path = resolved[:path]
          if behind_closed_step?(resolved_path) || !carried_step_reachable?(resolved_object, resolved_path) ||
             step_room_unreached?(resolved_object, resolved_path)
            Rails.logger.warn "[BreakEscape] Refused unlock of #{target_id}: behind a closed step, out of reach or in an unopened room"
            return false
          end
        end
        step_gated_closed = resolved_object && second_step_ids.include?(resolved_object['id'].to_s) &&
                            !step_object_open?(resolved_object)

        # Check if already unlocked in player state (grants access regardless of method);
        # off for a gated object whose step is not open
        if !step_gated_closed && object_unlocked?(target_id)
          Rails.logger.info "[BreakEscape] Object already unlocked in player state, granting access"
          return true
        end

        # An object in a locked room the player has not opened is refused as an invented id is
        # (no feedback either: see the controller). A flag-station reward and an NPC unlock open
        # objects remotely, each under its own server check, so they are not asked (the
        # flag_reward branch below asks it itself, for an object with no lock in force).
        if !%w[npc flag_reward].include?(method) && object_room_unreached?(target_id)
          Rails.logger.warn "[BreakEscape] Refused unlock of #{target_id} (method=#{method}): its room is not open"
          return false
        end

        # Find object in all rooms - check id, name, or generated client ID, and recurse into
        # nested container contents (a locked archive sitting inside a pc/desktop container).
        object = resolved_object || find_scenario_object(target_id)

        if object
          Rails.logger.info "[BreakEscape] Found object: id=#{object['id']}, name=#{object['name']}, locked=#{object['locked']}"

          # Handle method='unlocked' - verify against scenario data
          if method == 'unlocked'
            if !object['locked']
              Rails.logger.info "[BreakEscape] Object is unlocked in scenario data, granting access"
              return true
            else
              Rails.logger.warn "[BreakEscape] SECURITY VIOLATION: Client sent method='unlocked' for LOCKED object: #{target_id}"
              return false
            end
          end

          # NPC unlock: Validate NPC has been encountered and has permission to unlock this object
          if method == 'npc'
            npc_id = attempt  # NPC id is passed as 'attempt'
            return validate_npc_unlock(npc_id, target_id)
          end

          # Only an object marked locked is checked. One with locked: false or no
          # 'locked' field keeps the old behaviour whatever its lockType, matching
          # the 'unlocked' path above, which already opens such an object.
          lock_in_force = object['locked'] ? true : false

          # Flag-station reward: unlocks remotely, whatever the object's lockType
          # (in practice a flag lock with no requires), so it is checked against
          # the reward and the claimed flag rather than the lockType.
          if method == 'flag_reward'
            # S4b R1 B1: an unlocked object in a locked room the player has not opened is opened
            # only by a reward that really targets it; otherwise this answered with its contents
            # and wrote unlockedObjects for any id named (the remote reward in m07 still passes)
            reward = flag_reward_unlocks_object?(object)
            result = object_room_unreached?(target_id) ? reward : (!lock_in_force || reward)
            Rails.logger.info "[BreakEscape] Flag reward unlock validation: result=#{result}"
            return result
          end

          if lock_in_force && !unlock_method_matches_lock?(object['lockType'], method)
            Rails.logger.warn "[BreakEscape] SECURITY VIOLATION: method='#{method}' does not match lockType='#{object['lockType'] || 'key (default)'}' for object: #{target_id}"
            return false
          end

          case method
          when 'key'
            return true unless lock_in_force
            result = object['requires'].present? && has_key_in_inventory?(object['requires'])
            Rails.logger.info "[BreakEscape] Object key validation result: #{result}"
            return result
          when 'lockpick'
            return true unless lock_in_force
            # E-NP: a warded key lock (pickable: false) takes only its key
            result = !warded_key_lock?(object) && has_lockpick_in_inventory?
            Rails.logger.info "[BreakEscape] Object lockpick validation result: #{result}"
            return result
          when 'rfid'
            return true unless lock_in_force
            return rfid_lock_passes?(object, card_ids)
          when 'biometric'
            # As the door branch: requiresSample needs a reached, matching sample (server trust S10)
            return true unless lock_in_force
            return biometric_sample_passes?(object)
          when 'bluetooth', 'ble'
            # Client validated the unlock - trust it, now that the method is
            # known to match the object's lockType
            return true
          when 'flag'
            # Resolve the flag reference and validate — client never sees the correct value
            actual_flag = resolve_flag_ref(object['requires'])
            result = actual_flag.present? && actual_flag.downcase == attempt.to_s.downcase
            Rails.logger.info "[BreakEscape] Flag lock validation: result=#{result}"
            return result
          when 'pin', 'password'
            # An open object with no secret has nothing to check; a blank secret only
            # refuses while the lock is in force. An open one with a secret still compares.
            return true if !lock_in_force && object['requires'].to_s.strip.empty?

            result = self.class.secret_matches?(object['requires'], attempt, loose: CaptureModel.loose_password_lock?(object))
            Rails.logger.info "[BreakEscape] Password validation result: #{result}"
            return result
          when 'combination', 'cryptex'
            # An unlocked one opens as the other methods do; a locked one needs its answer
            return true unless lock_in_force
            result = self.class.lock_answer_matches?(method, object['requires'], attempt)
            Rails.logger.info "[BreakEscape] #{method} validation result: #{result}"
            return result
          end
        end
        Rails.logger.warn "[BreakEscape] Object not found: #{target_id}"
        false
      end
    end

    # PIN cracker feedback for a wrong PIN: how many digits are right and in the
    # right place, and how many are right but in the wrong place (Mastermind
    # scoring, each digit of the PIN matched at most once).
    #
    # The real PIN never reaches the client, so the pips have to be worked out
    # here. Working them out on the client against a missing PIN made the pad
    # light four green pips for 1234 on every lock (m02 boardroom, PIN 0417).
    # Returns nil unless the target is a PIN lock and the player is carrying a
    # PIN cracker, so the leak only exists when the device does.
    def pin_cracker_feedback(target_type, target_id, attempt)
      return nil unless has_pin_cracker_in_inventory?
      return nil if target_type != 'door' && unlock_scope_refused?(target_id)
      # Served-but-unearned route room (§3.6): leak no pin pips for its objects.
      return nil if target_type != 'door' && object_in_unpromoted_route_room?(target_id)
      # A locked room not yet opened: no pips, as for an invented id
      return nil if target_type != 'door' && object_room_unreached?(target_id)

      lock = target_type == 'door' ? room_data(target_id) : find_scenario_object(target_id)
      return nil unless lock && lock['lockType'] == 'pin' && lock['requires'].present?

      self.class.mastermind_feedback(lock['requires'].to_s, attempt.to_s)
    end

    # A wrong password that matches the real one ignoring case. The keypad then says
    # passwords are case-sensitive (m07 E4: cascadewindow19 for CascadeWindow19).
    # It tells the player only that their own entry was right apart from case.
    def password_case_mismatch?(target_type, target_id, attempt)
      return false if target_type != 'door' && unlock_scope_refused?(target_id)
      # Served-but-unearned route room (§3.6): leak no case hint for its objects.
      return false if target_type != 'door' && object_in_unpromoted_route_room?(target_id)
      # A locked room not yet opened: no case hint, as for an invented id
      return false if target_type != 'door' && object_room_unreached?(target_id)

      lock = target_type == 'door' ? room_data(target_id) : find_scenario_object(target_id)
      return false unless lock && lock['lockType'] == 'password'

      secret = lock['requires'].to_s
      guess = attempt.to_s
      secret.present? && guess != secret && guess.casecmp?(secret)
    end

    # Tell the client how many digits a PIN lock takes, since `requires` (the PIN)
    # is stripped before it gets there. The PIN pad defaults to 4 without this, so
    # a 5-digit PIN could never be typed. Call before deleting `requires`.
    def self.set_pin_length!(lock)
      return unless lock.is_a?(Hash) && lock['lockType'] == 'pin' && lock['requires'].present?

      lock['pinLength'] = lock['requires'].to_s.length
    end

    def self.mastermind_feedback(secret, guess)
      secret_digits = secret.chars
      guess_digits = guess.chars
      right_place = 0
      spare_secret = []
      spare_guess = []
      guess_digits.each_with_index do |digit, i|
        if digit == secret_digits[i]
          right_place += 1
        else
          spare_guess << digit
          spare_secret << secret_digits[i] if i < secret_digits.length
        end
      end
      spare_secret.concat(secret_digits[guess_digits.length..] || [])
      right_number = 0
      spare_guess.each do |digit|
        idx = spare_secret.index(digit)
        next unless idx

        right_number += 1
        spare_secret.delete_at(idx)
      end
      { rightPlace: right_place, rightNumber: right_number }
    end

    def has_pin_cracker_in_inventory?
      (player_state['inventory'] || []).any? do |item|
        next false if BreakEscape::ItemIdentity.client_forged?(item)

        item['scenarioData']&.dig('type') == 'pin-cracker' || item['type'] == 'pin-cracker'
      end
    end

    # The scenario object an unlock targets: matched on id, name or the client's
    # generated id (roomId_type_index), as validate_unlock does. Recurses into nested
    # container `contents` so a locked archive inside a pc/desktop container resolves.
    def find_scenario_object(target_id)
      # Second step (S8c): with gated objects in the scenario, the lookup goes through
      # resolve_unlock_target (the first match by id, name or generated id, as the plain walk
      # below), which also judges what sits below a closed gated container
      return resolve_unlock_target(target_id)&.dig(:object) unless second_step_ids.empty?

      scenario_data['rooms']&.each do |room_id, room|
        room['objects']&.each_with_index do |obj, index|
          found = find_object_in_contents(obj, target_id, "#{room_id}_#{obj['type']}_#{index}")
          return found if found
        end
      end
      # An account profile's items (access model 5.1); /unlock check 1 has already
      # required a session that admits them.
      account_profiles.each_value do |profile|
        Array(profile['contents']).each do |item|
          found = item.is_a?(Hash) && find_object_in_contents(item, target_id)
          return found if found
        end
      end
      # A resource's items (slice 9.3a, 4.5); /unlock check 1 has already required a
      # foothold or session that the share admits.
      found = find_resource_item(target_id)
      return found if found
      # Not in a room: a declared grant the player holds (a Remote Session opener and
      # its nested archive), which exists for the server only while it is held.
      held_grant_items.each do |grant_item|
        found = find_object_in_contents(grant_item, target_id)
        return found if found
      end
      # A habit NPC's USB stick the player holds (2026-11-12), with its files
      held_usb_sticks.each do |stick|
        found = find_object_in_contents(stick, target_id)
        return found if found
      end
      # A container an NPC carried (a bag, a folder, a laptop) that a give or a knock-out
      # has released (unlock gaps build, 2026-11-12)
      released_npc_containers.each do |container|
        found = find_object_in_contents(container, target_id)
        return found if found
      end
      # A locked start item the player begins with (hardening item 4, 2026-11-13). Its answer
      # is read from the authored scenario copy, which keeps `requires`, not the stored
      # inventory copy that initialize_player_state strips. The bootstrap and sync payloads
      # strip the answer (filter_requires_recursive / filter_requires_and_contents_recursive),
      # so it is found here server-side only and never reaches the client. Without this source
      # a locked start item could be found nowhere with its answer, so its /unlock never passed.
      Array(scenario_data['startItemsInInventory']).each do |start_item|
        next unless start_item.is_a?(Hash)

        found = find_object_in_contents(start_item, target_id)
        return found if found
      end
      nil
    end

    # ── a container an NPC carries (unlock gaps build, 2026-11-12) ──────

    # Item types the client opens as a container (interactions.js), besides any item with
    # contents. A locked held item is counted too, since opening it calls /unlock.
    NPC_CONTAINER_TYPES = %w[suitcase briefcase bag1 bin1].freeze

    def self.npc_container_item?(item)
      item.is_a?(Hash) && item['id'].is_a?(String) && !item['id'].empty? &&
        (item['contents'].is_a?(Array) || item['locked'] == true || NPC_CONTAINER_TYPES.include?(item['type']))
    end

    # Whether a held container has left its NPC, by the server's own records: the give record
    # (record_npc_gift!, written only after the give was validated) addresses it, or the NPC's
    # knock-out is recorded (a KO drops everything it holds). Never from the browser's word.
    def npc_container_released?(npc, item)
      return false unless npc.is_a?(Hash) && npc['id'].is_a?(String)

      given = player_state.is_a?(Hash) ? player_state.dig('npc_given_items', npc['id']) : nil
      Array(given).any? { |g| g.is_a?(Hash) && BreakEscape::ItemIdentity.addressed_by?(item, g['type'], g['id'], g['name']) } ||
        (npc_defeated?(npc['id']) && npc_held_item_ko_droppable?(item))
    end

    # The scenario copy of every NPC-held container the player can have got: the NPC holds it
    # in the scenario and a give or KO record releases it. A dropped copy in objects_added or
    # the inventory copy is never read, so an id the browser invents, or a container still in
    # its NPC's hands, resolves to nothing. Habit sticks have their own path (held_usb_sticks).
    # Bounded by the scenario's NPC-held items; not memoised, as the records change per request.
    def released_npc_containers
      return [] unless scenario_data.is_a?(Hash) && player_state.is_a?(Hash)

      npcs = []
      scenario_data['rooms']&.each_value do |room|
        npcs.concat(room['npcs'].select { |n| n.is_a?(Hash) }) if room.is_a?(Hash) && room['npcs'].is_a?(Array)
      end
      npcs.concat(self.class.headless_npc_records(scenario_data))
      stick_ids = usb_habit_stick_ids
      npcs.flat_map do |npc|
        Array(npc['itemsHeld']).select do |item|
          self.class.npc_container_item?(item) && !stick_ids.include?(item['id']) && npc_container_released?(npc, item)
        end
      end
    end

    # The scenario's declared grants (DeclaredGrants.for), walked once per instance:
    # scenario_data is the game's snapshot and does not change within a request.
    def declared_grants
      @declared_grants ||= BreakEscape::DeclaredGrants.for(scenario_data)
    end

    # Declared grant items the player holds right now (ItemIdentity.held_in?). Not
    # memoised: the inventory changes per request and the container action reloads.
    def held_grant_items
      inventory = player_state.is_a?(Hash) ? (player_state['inventory'] || []) : []
      # A declared grant serves its server-side contents to whoever holds the grant item.
      # held_in? can match by name alone (when the grant item carries no id), so a forged
      # clientAdded item with a matching name must not stand in for it (code review R2, B1
      # sweep).
      inventory = inventory.reject { |item| BreakEscape::ItemIdentity.client_forged?(item) }
      return [] if inventory.empty?

      declared_grants.map { |grant| grant['item'] }
                     .select { |item| BreakEscape::ItemIdentity.held_in?(item, inventory) }
    end

    # ── the USB habit's stick (USB_HABIT_BUILD_LOG.md, 2026-11-12) ──────

    # Whether a habit NPC's stick has left it, by the server's own records: the give record
    # (an NPC give or a pickpocket, record_npc_gift!) addresses it, or the NPC was knocked out
    # (a KO drops everything it holds). Never from the browser's word.
    def usb_stick_taken?(npc)
      stick = BreakEscape::AccessWork.usb_stick(npc)
      return false unless stick && npc['id'].is_a?(String)

      given = player_state.is_a?(Hash) ? player_state.dig('npc_given_items', npc['id']) : nil
      Array(given).any? { |g| g.is_a?(Hash) && BreakEscape::ItemIdentity.addressed_by?(stick, g['type'], g['id'], g['name']) } ||
        npc_defeated?(npc['id'])
    end

    # The habit still copies: the NPC has a stick and it has not left it. With no stick there is
    # nothing to copy, so a use is a plain use (the user's decision, 2026-11-12).
    def usb_stick_with_npc?(npc)
      !BreakEscape::AccessWork.usb_stick(npc).nil? && !usb_stick_taken?(npc)
    end

    # The ids of every habit stick in the scenario (memoised: the snapshot is fixed per request)
    def usb_habit_stick_ids
      @usb_habit_stick_ids ||= BreakEscape::AccessWork.usb_habit_sticks(scenario_data).map { |_npc, stick| stick['id'] }
    end

    # The habit sticks the player holds right now, each with its files resolved (its contents,
    # or the default work_file.txt). Held means the server's inventory has it, from no
    # client-added entry, and the server's give or take record says it left its NPC; a stick the
    # browser only claims opens nothing. Not memoised: the inventory changes per request.
    def held_usb_sticks
      inventory = player_state.is_a?(Hash) ? Array(player_state['inventory']) : []
      inventory = inventory.reject { |i| BreakEscape::ItemIdentity.client_forged?(i) }
      return [] if inventory.empty?

      BreakEscape::AccessWork.usb_habit_sticks(scenario_data).filter_map do |npc, stick|
        next nil unless usb_stick_taken?(npc) && BreakEscape::ItemIdentity.held_in?(stick, inventory)

        stick.deep_dup.merge('contents' => BreakEscape::AccessWork.usb_stick_files(stick).map(&:deep_dup))
      end
    end

    # Match this object (by id/name, or the given client id at the top level) or any object nested
    # in its `contents`. Nested objects carry explicit ids, so no client id is tried for them.
    def find_object_in_contents(obj, target_id, client_generated_id = nil)
      return obj if obj['id'] == target_id || obj['name'] == target_id ||
                    (client_generated_id && client_generated_id == target_id)
      if obj['contents'].is_a?(Array)
        obj['contents'].each do |child|
          found = find_object_in_contents(child, target_id)
          return found if found
        end
      end
      nil
    end

    # F19: an NPC eventMapping with `unlockDoor: "<room_id>"` (or a list) lets that
    # NPC open the door through the 'npc' unlock path when the mapping fires. Three
    # layers (SERVER_TRUST_FIX_PLAN.md S4): the mapping is the permission; the
    # encounter (the NPC's room was served to the player, or a headless email record,
    # as validate_npc_unlock asks) is the sanity check; the room's npcUnlockRequires,
    # read in validate_unlock, is the hard check. Every mapping stays: the server
    # keys mappings by index, and a never-firing one is still the permission.
    def npc_mapping_unlocks_door?(npc_id, room_id)
      npc = find_npc_in_scenario(npc_id)
      return false unless npc
      return false unless player_state['encounteredNPCs']&.include?(npc_id) || headless_email_npc?(npc_id)

      Array(npc['eventMappings']).any? do |mapping|
        mapping.is_a?(Hash) && Array(mapping['unlockDoor']).include?(room_id)
      end
    end

    # Validate NPC unlock permission
    def validate_npc_unlock(npc_id, target_id)
      Rails.logger.info "[BreakEscape] Validating NPC unlock: npc=#{npc_id}, target=#{target_id}"

      # Find NPC in scenario data
      npc = find_npc_in_scenario(npc_id)
      unless npc
        Rails.logger.warn "[BreakEscape] NPC not found: #{npc_id}"
        return false
      end

      # Check if player has encountered this NPC. A headless email record has no room to be
      # met in: its emails are the encounter, as for give_item (games_controller headless_email_record?).
      unless player_state['encounteredNPCs']&.include?(npc_id) || headless_email_npc?(npc_id)
        Rails.logger.warn "[BreakEscape] Player has not encountered NPC: #{npc_id}"
        return false
      end

      # Check if NPC has permission to unlock this target
      unlockable = npc['unlockable']
      unless unlockable.is_a?(Array) && unlockable.include?(target_id)
        Rails.logger.warn "[BreakEscape] NPC #{npc_id} does not have permission to unlock #{target_id}"
        return false
      end

      Rails.logger.info "[BreakEscape] NPC unlock validated: #{npc_id} can unlock #{target_id}"
      true
    end

    # True when the id is a headless email record (a character's or an ink contact's
    # emailRecord) and no room NPC holds the same id.
    def headless_email_npc?(npc_id)
      return false unless npc_id.is_a?(String) && !npc_id.empty?

      rooms = scenario_data['rooms']
      in_a_room = rooms.is_a?(Hash) && rooms.each_value.any? do |room|
        room.is_a?(Hash) && room['npcs'].is_a?(Array) && room['npcs'].any? { |n| n.is_a?(Hash) && n['id'] == npc_id }
      end
      !in_a_room && self.class.headless_npc_records(scenario_data).any? { |record| record['id'] == npc_id }
    end

    SPEAKER_ROSTER_FIELDS = %w[id displayName spriteSheet spriteTalk spriteVisemes spriteGestures].freeze

    # Entries for the speakers a host NPC's ink names, sent with that host's ink response (never in the
    # bootstrap, never in player_state or a delta: an NPC is only named once the player opens a chat
    # that voices them). Each is { id, displayName, the header art keys person-chat draws, voiced }.
    # `voiced` is true when the NPC has a voice, so the client asks TTS under that id; no voice data
    # leaves the server. No npcType on purpose: person-chat does not read it for the header. An
    # account-only NPC, the host itself and a record with no name are left out.
    def speaker_roster_entries(speaker_ids, host_id = nil)
      wanted = Array(speaker_ids).map(&:to_s)
      return [] if wanted.empty?

      seen = Set.new
      scenario_npc_records.filter_map do |npc|
        next unless npc.is_a?(Hash) && npc['id'].is_a?(String) && wanted.include?(npc['id'])
        next if npc['id'] == host_id || !npc['displayName'].is_a?(String) || npc['displayName'].strip.empty?
        next if AccessIdentities.account_only?(npc) || !seen.add?(npc['id'])

        entry = npc.slice(*SPEAKER_ROSTER_FIELDS).select { |_key, value| value.is_a?(String) && value.present? }
        entry['voiced'] = true if npc['voice'].is_a?(Hash)
        entry
      end
    end

    # Find an NPC record in the scenario: a room NPC, or a headless record
    # (scenario_npc_records). The first room NPC with the id wins, as before.
    def find_npc_in_scenario(npc_id)
      scenario_npc_records.find { |npc| npc['id'] == npc_id }
    end

    # Every NPC record the scenario defines: each room's npcs (in room order), then
    # the headless records (data contract 00 S8). A scenario with no `social` key
    # gives exactly the room NPCs.
    def scenario_npc_records
      self.class.scenario_npc_records(scenario_data)
    end

    # BreakEscape::NpcRecords holds the list (plain Ruby, shared with ServerEvidence.npc_entries).
    def self.scenario_npc_records(data)
      BreakEscape::NpcRecords.scenario_npc_records(data)
    end

    # Headless NPC records: one per social.characters entry with an emailRecord, then the
    # mailClient contacts with an npc id and an emailRecord (BreakEscape::NpcRecords).
    HEADLESS_PHONE_ID = BreakEscape::NpcRecords::HEADLESS_PHONE_ID

    def self.headless_npc_records(data)
      BreakEscape::NpcRecords.headless_npc_records(data)
    end

    # ==========================================
    # Objectives System
    # ==========================================

    # Initialize objectives state structure
    def initialize_objectives
      # Every writer of task state comes through here and saves: the first one on a row reset
      # before the restart key existed stamps it (plan change 6).
      adopt_legacy_restart!
      return unless scenario_data['objectives'].present?

      player_state['objectivesState'] ||= {
        'aims' => {},      # { aimId: { status, completedAt } }
        'tasks' => {},     # { taskId: { status, progress, completedAt } }
        'itemCounts' => {} # { itemType: count } for collect objectives
      }
    end

    # Complete a task with server-side validation
    def complete_task!(task_id, validation_data = {}, trusted: false)
      initialize_objectives

      task = find_task_in_scenario(task_id)
      return { success: false, error: 'Task not found' } unless task

      # Check if already completed
      if player_state.dig('objectivesState', 'tasks', task_id, 'status') == 'completed'
        # Idempotent re-post. The task is done, but a concludeRequires global can
        # reach the server only after the first completion raced ahead of its state
        # sync (the conclude race). Re-evaluate the gate so a client retry, after
        # flushing the globals, still concludes the mission instead of leaving it
        # stranded with "Already completed". No-op once the mission has concluded.
        column_was_nil = mission_concluded_at.nil?
        was_restarted = run_restarted?
        recheck_pending_mission_conclusions!
        save! if changed?
        mission_just_concluded = (column_was_nil && mission_concluded_at.present?) ||
                                 (was_restarted && !run_restarted?)
        response = { success: true, taskId: task_id, message: 'Already completed',
                     missionConcluded: mission_just_concluded }
        unless run_concluded?
          aim = scenario_data['objectives']&.find { |a| a['aimId'] == task['aimId'] }
          if aim && aim['missionConclusion'] && unmet_conclude_requirements(aim).any?
            response[:warning] = 'Complete required objectives first to conclude the mission.'
          end
        end
        stored_skips = stored_skips_on_complete(task)
        response[:skippedTasks] = stored_skips if stored_skips.any?
        response[:missionConcludedAt] = mission_concluded_at.iso8601 if run_concluded? && mission_concluded_at.present?
        return response
      end

      # Server-completed-only guard (§7, R3 minor 1): a task credited by a gate's creditOnPass
      # completes only through the server-checked passage (apply_credit_on_pass! passes
      # trusted: true). Every client route (POST /complete_task, and the ink/eventMapping/NPC
      # completeTask mappings that drive it) lands here with trusted false, so a direct forge of
      # the objective tick is refused. trusted is a real keyword, never read from validation_data,
      # so a client cannot smuggle { "trusted": true } through the request body. The guard sits
      # after the already-completed branch so an honest re-post of a task the server has already
      # credited gets the idempotent "Already completed" rather than a hard block; a forge targets
      # a not-yet-completed task, so it never enters that branch and still hits the guard here.
      if !trusted && (server_completed_only_task_ids.include?(task_id.to_s) || topic_score_task?(task_id))
        return { success: false, error: 'Task is server-completed only' }
      end

      # Cult penalty plan E-A1 (opt-in task keys): the task needs a server-written global true, and
      # it is closed while another one is. Neither key present: nothing changes.
      key_refusal = task_global_key_refusal(task, skipping: false)
      return { success: false, error: key_refusal } if key_refusal

      # Validate based on task type
      case task['type']
      when 'collect_items'
        refusal = collect_refusal(task, validation_data)
        return refusal if refusal
      when 'unlock_room'
        unless room_unlocked?(task['targetRoom'])
          return { success: false, error: 'Room not unlocked' }
        end
      when 'unlock_object'
        # A sign-in PC is never unlocked: the task is met once the player has signed
        # in there (access model 5.3).
        target_pc = find_login_pc(task['targetObject'])
        # A jack (slice 9.3a, 3.5): met once a foothold has ever been gained from it.
        # Judged on the object whatever its network, so a jack on a network the scenario
        # does not define is never met through unlockedObjects instead (review R1, m5).
        target_jack = network_room_object(task['targetObject'])
        target_jack = nil unless target_jack && NetworkModel.jack?(target_jack[:object])
        # A Wi-Fi access point (slice 9.3b, 5.3): met once the player has joined there,
        # a second access point of a joined network included (record_gained_ap!).
        target_ap = target_jack ? nil : find_wifi_ap(task['targetObject'])
        if target_ap
          unless gained_footholds.include?(target_ap[:object]['id'].to_s)
            return { success: false, error: 'Not joined here' }
          end
        elsif target_jack
          unless gained_footholds.include?(target_jack[:object]['id'].to_s)
            return { success: false, error: 'No device planted here' }
          end
        elsif target_pc
          unless signed_in_pcs.include?(target_pc[:object]['id'])
            return { success: false, error: 'Not signed in to this PC' }
          end
        elsif !object_unlocked?(task['targetObject'])
          return { success: false, error: 'Object not unlocked' }
        end
      when 'npc_conversation'
        target_npc = task['targetNPC'] || task['targetNpc']
        # Gap B: an untrusted completion repairs a dropped met write; a trusted server-side credit
        # (complete_task!(trusted: true)) never writes one
        unless npc_encountered?(target_npc) || (!trusted && npc_met_or_record!(target_npc))
          return { success: false, error: 'NPC not encountered' }
        end
      when 'enter_room'
        # Server sanity check (plan section 8): the player must have reached the
        # target room per the server's durable record (player_reached_room?). The
        # refusal is retryable so an honest ordering gap self-heals on the client's
        # re-sync and re-post rather than stranding the task; a true forge (never
        # unlocked the door, never slipped in on a route, never synced currentRoom
        # there) is refused. Room entry is low-stakes control flow, so this is a
        # sanity check, not a hard secret gate.
        unless player_reached_room?(task['targetRoom'])
          return { success: false, error: 'Room not reached', retryable: true }
        end
      when 'submit_flags'
        # The client's submittedFlags list is ignored: the decision rests on the flags this
        # game's own /flags endpoint accepted (see server_satisfied_target_flags).
        unless validate_flag_submission(task)
          return { success: false, error: 'Not all required flags submitted' }
        end
      when 'custom'
        # Custom tasks are completed via ink tags - no validation needed
      end

      # Server trust S7 (completeRequires, opt-in per task): a client completion waits until a
      # server record honest play leaves behind is in place (BreakEscape::ServerEvidence). The
      # refusal is retryable: the client queues the task and re-posts it once the record lands
      # (the client half). Trusted completions (creditOnPass, deduction, the server's own
      # credits) bypass. A malformed spec is never met (fail closed; the validator ERRORs it).
      # Nothing about which record is missing goes back, so the answer is no map for a forger.
      return evidence_refusal(task_id) if !trusted && task.is_a?(Hash) && task.key?('completeRequires') &&
                                          !BreakEscape::ServerEvidence.met?(self, task['completeRequires'])

      # Capture before any completion side-effects so we can report whether this
      # save is the one that first triggers mission conclusion.
      column_was_nil = mission_concluded_at.nil?
      was_restarted = run_restarted?

      # Mark task complete
      prior_entry = player_state['objectivesState']['tasks'][task_id]
      prior_skipped_at = prior_entry.is_a?(Hash) ? prior_entry['skippedAt'] : nil
      completed_entry = {
        'status' => 'completed',
        'completedAt' => Time.current.iso8601
      }
      # Keep an earlier skip time: the legacy concluded-run rule reads every stamp, so dropping
      # it would let an old row's evidence move forwards in time.
      completed_entry['skippedAt'] = prior_skipped_at if prior_skipped_at
      player_state['objectivesState']['tasks'][task_id] = completed_entry

      # Process onComplete actions
      process_task_completion(task, trusted: trusted)

      # skipsOnComplete: the story closes these tasks as this one completes (trusted skips, from
      # scenario_data only). Before the aim check, so the aim can complete with the gaps.
      skipped_ids = skip_tasks_on_complete!(task)

      # Check if aim is now complete (may set mission_concluded_at)
      # Returns false when a missionConclusion aim's concludeRequires gate is unmet
      conclusion_result = check_aim_completion(task['aimId'])

      # This task may be a concludeRequires gate task for a *different*
      # missionConclusion aim that already finished its own tasks earlier
      # and was blocked pending this one — re-check those too.
      recheck_pending_mission_conclusions!

      # Update statistics (scored: false keeps a task out of the count, as set_scoring_totals leaves it out of the total)
      self.tasks_completed = (self.tasks_completed || 0) + 1 unless task_unscored?(task)
      self.score = calculate_task_score.round

      save!
      # A server-side completion (a creditOnPass credit) is one the client did not ask for, so
      # the sync_state or door answer reports it (add_server_writes_to_answer!)
      if trusted
        record_server_completed_task(task_id)
        record_server_skipped_tasks(skipped_ids)
      end

      mission_just_concluded = (column_was_nil && mission_concluded_at.present?) ||
                               (was_restarted && !run_restarted?)
      record_server_mission_concluded(task_id) if trusted && mission_just_concluded
      response = { success: true, taskId: task_id, missionConcluded: mission_just_concluded }
      response[:skippedTasks] = skipped_ids if skipped_ids.any?
      response[:warning] = 'Complete required objectives first to conclude the mission.' if conclusion_result == false
      response
    end

    # Mark a task skipped: the story closed it off, so it can no longer be
    # done (sis01: a SEVER without sign-offs). A skipped task:
    #  - never counts in tasks_completed, so the task share of the score is lost;
    #  - no longer blocks its aim, which completes with a gap (and earns the aim
    #    share, since the aim's goal was reached another way);
    #  - never satisfies concludeRequires.tasksCompleted.
    # A completed task is left alone, and complete_task! can still complete a
    # skipped one later. Mirrors ObjectivesManager#skipTask.
    # trusted: the server's own skip (P10-S2, deduction plan §5.14: the solved task of a lost case);
    # it bypasses the server-completed-only guard only. The /skip_task route never passes it.
    def skip_task!(task_id, trusted: false)
      initialize_objectives

      task = find_task_in_scenario(task_id)
      return { success: false, error: 'Task not found' } unless task

      current = player_state.dig('objectivesState', 'tasks', task_id, 'status')
      return { success: true, taskId: task_id, status: current, message: "Already #{current}" } if %w[completed skipped].include?(current)

      # Server-completed-only guard (§7, R3 minor 1): skip_task! runs check_aim_completion for any
      # task id the client names, so a tampered skip_task of a credited task would otherwise reach
      # its aim without the server-checked passage. A credited task is never legitimately skipped,
      # so this refuses a client skip outright (a trusted caller still bypasses it;
      # skip_tasks_on_complete! leaves a credited id alone itself). The guard sits after the
      # already-completed/skipped branch so an honest re-post of a credited task already completed by the server gets
      # the idempotent "Already completed"; a forge targets a not-yet-settled task and still hits
      # the guard here.
      if !trusted && (server_completed_only_task_ids.include?(task_id.to_s) || topic_score_task?(task_id))
        return { success: false, error: 'Task is server-completed only' }
      end

      # refuseWhenServerGlobal: an untrusted skip of a task closed by a server global is refused
      # (a trusted skip, such as the story's own LOST skip, still runs). requireServerGlobal does not
      # apply to a skip, and nor does completeRequires (server trust S7): scenarios skip on honest
      # routes (skipTask mappings), and a forged skip earns only its aim's share, inside S2's cap,
      # never the task's own count. An aim with no concludeRequires.evidence can still be concluded by it;
      # only a missionConclusion aim that declares concludeRequires.evidence has the conclusion checked separately.
      unless trusted
        key_refusal = task_global_key_refusal(task, skipping: true)
        return { success: false, error: key_refusal } if key_refusal
      end

      column_was_nil = mission_concluded_at.nil?
      was_restarted = run_restarted?

      entry = player_state['objectivesState']['tasks'][task_id] ||= {}
      entry['status'] = 'skipped'
      entry['skippedAt'] = Time.current.iso8601
      entry.delete('collected')

      conclusion_result = check_aim_completion(task['aimId'])
      recheck_pending_mission_conclusions!
      self.score = calculate_task_score.round

      save!

      mission_just_concluded = (column_was_nil && mission_concluded_at.present?) ||
                               (was_restarted && !run_restarted?)
      response = { success: true, taskId: task_id, status: 'skipped', missionConcluded: mission_just_concluded }
      response[:warning] = 'Complete required objectives first to conclude the mission.' if conclusion_result == false
      response
    end

    # Update task progress (for collect_items tasks; submit_flags progress is server-written).
    #
    # Only tasks the scenario defines are accepted, and progress is capped, so a client cannot
    # grow player_state (it ships back on bootstrap) with made-up task ids or large values.
    # Tasks of any other type are refused: submit_flags completion is decided from the
    # server-only flag_task_matches record (process_flag_task_completions!).
    def update_task_progress!(task_id, progress)
      initialize_objectives

      task = find_task_in_scenario(task_id.to_s)
      return { success: false, error: 'Unknown task' } unless task
      # Only collect_items progress comes from the client; every other type is server-written.
      return { success: false, error: 'Unknown task' } unless task['type'] == 'collect_items'

      progress = [progress.to_i, 0].max
      cap = task['maxProgress'] || task['targetCount']
      progress = [progress, cap].min if cap.to_i.positive?

      # A progress POST can arrive after the completion POST (the client fires both
      # without waiting: the last-but-one pickup's "2 of 3" sync lands after the
      # third pickup completed the task). Writing it then left a completed task
      # showing progress 2 of 3 (m06 read_transaction_server_files). A completed
      # task keeps its record; the stale count is dropped.
      if player_state.dig('objectivesState', 'tasks', task['taskId'], 'status') == 'completed'
        return { success: true, taskId: task['taskId'], progress: progress, ignored: 'already completed' }
      end

      player_state['objectivesState']['tasks'][task['taskId']] ||= {}
      player_state['objectivesState']['tasks'][task['taskId']]['progress'] = progress

      save!

      { success: true, taskId: task['taskId'], progress: progress }
    end

    # Get current objectives state
    def objectives_state
      state = objectives_state_for_client
      {
        'objectives' => overlay_live_status(
          strip_objective_notes(filter_target_flags(scenario_data['objectives']&.map(&:deep_dup))), state
        ),
        'state' => state
      }
    end

    # The scenario's authored aim and task status ("active" for every always-open aim) is the
    # starting status. GET /objectives used to ship it unchanged beside the live state, so a
    # finished aim still read "active" in the objectives list (ca20 and every episode whose aims
    # are authored active). Copy the live status over each aim and task the state has settled.
    def overlay_live_status(objectives, state)
      return objectives unless objectives.is_a?(Array) && state.is_a?(Hash)

      aim_states = state['aims'].is_a?(Hash) ? state['aims'] : {}
      task_states = state['tasks'].is_a?(Hash) ? state['tasks'] : {}
      objectives.each do |aim|
        next unless aim.is_a?(Hash)

        live = aim_states.dig(aim['aimId'], 'status')
        aim['status'] = live if live.present?
        Array(aim['tasks']).each do |task|
          next unless task.is_a?(Hash)

          t_live = task_states.dig(task['taskId'], 'status')
          task['status'] = t_live if t_live.present?
        end
      end
    end

    # Step 2b review R1 (B1): GET /objectives deep_dups each objective straight out of scenario_data,
    # so an author "_" note on an objective (open-with-properties -> undeclared -> note) would ship.
    # Strip each duped objective on the copy this method owns, after filter_target_flags.
    def strip_objective_notes(objectives)
      return objectives unless objectives.is_a?(Array)

      node = BreakEscape::ScenarioSchema.at('#/definitions/objective')
      objectives.each { |aim| BreakEscape::AuthorNotes.strip_notes!(aim, node) if aim.is_a?(Hash) }
    end

    # The saved objectivesState plus the aim reveals the client makes but never
    # reports, so a reload shows the aims the player saw before it. Without
    # this, every aim opened by unlockCondition came back locked with its
    # tasks hidden. Derived on read rather than written, so games saved before
    # this change are fixed too. Mirrors objectives-manager.js:
    #  - aimCompleted / aimsCompleted met -> active (checkAimCompletion)
    #  - one of its tasks completed, made progress or was unlocked -> active,
    #    even if the unlockCondition is unmet, so the player sees progress
    #    (revealAimForTask). Marked revealedEarly when the condition is unmet,
    #    so the client still runs unlockAim's first-task step once it is met.
    #    A story gate (globalVariable condition, unmet) keeps the aim hidden.
    #  - story gate (globalVariable condition) met by the saved globals ->
    #    active, with its first task opened as unlockAim does. Every mission
    #    sets such a global in the same beat as its #unlock_aim / unlockAim
    #    mapping, so this only repeats an unlock whose fire-and-forget POST
    #    (persistUnlock) may have been lost to the reload; an unmet gate still
    #    keeps the aim hidden (m03 perfect_stealth until the debrief).
    def objectives_state_for_client
      state = (player_state['objectivesState'] || {}).deep_dup
      # The server-only list of taken items never leaves the server, and waitFor is response-only
      # (never stored, so a stored one is dropped). Everything derived below reads the stored state
      # on player_state, not this copy.
      if state['tasks'].is_a?(Hash)
        state['tasks'].each_value { |entry| entry.except!('collected', 'waitFor') if entry.is_a?(Hash) }
      end
      return state unless scenario_data['objectives'].is_a?(Array)

      aims  = state['aims']  ||= {}
      state['tasks'] = {} unless state['tasks'].is_a?(Hash)
      tasks = state['tasks']

      # Collect progress is the server's own count (plan 3.6). A task open to the player is derived
      # before the aim loop (so its progress reveals an aim as stored progress did); a task still
      # locked is derived after it, so holding one of its items early reveals nothing.
      collect = collect_tasks_with_state(tasks)
      collect.each { |task, open| derive_collect_progress!(task, tasks) if open }

      scenario_data['objectives'].each do |aim|
        aim_id = aim['aimId']
        next unless aim['status'] == 'locked'
        next if aims.dig(aim_id, 'status').present?

        cond = aim['unlockCondition']
        cond_met = unlock_condition_met?(cond, aims)
        opened_by_aims = cond.is_a?(Hash) && (cond['aimCompleted'].present? || cond['aimsCompleted'].is_a?(Array)) &&
                         cond_met
        opened_by_story = story_gate?(cond) && cond_met
        revealed_by_task = Array(aim['tasks']).any? { |t| task_moved?(t, tasks[t['taskId']]) } &&
                           !story_gated?(cond, aims)

        if opened_by_aims || opened_by_story || (revealed_by_task && cond_met)
          aims[aim_id] = { 'status' => 'active' }
          open_first_task_for_client(aim, state) if opened_by_story
        elsif revealed_by_task
          aims[aim_id] = { 'status' => 'active', 'revealedEarly' => true }
        end
      end

      collect.each { |task, open| derive_collect_progress!(task, tasks) unless open }
      collect.each do |task, open|
        # A task the story opened in this copy (open_first_task_for_client) is active now, so it waits too
        next unless open || tasks.dig(task['taskId'], 'status') == 'active'

        wait_for = collect_wait_for(task, tasks)
        (tasks[task['taskId']] ||= {})['waitFor'] = wait_for if wait_for.any?
      end

      state
    end

    # Has the player done anything towards this task? Completed it, made
    # partial progress (collect_items / submit_flags), or had it unlocked by
    # an ink tag or onComplete while it was authored locked.
    def task_moved?(task, saved)
      return false unless saved.is_a?(Hash)

      saved['status'] == 'completed' ||
        saved['progress'].to_i.positive? ||
        Array(saved['submittedFlags']).any? ||
        (task['status'] == 'locked' && saved['status'] == 'active')
    end

    # Same answer as ObjectivesManager#isStoryGated: an unmet globalVariable
    # condition holds the aim back until the player has worked something out.
    def story_gated?(cond, aims)
      story_gate?(cond) && !unlock_condition_met?(cond, aims)
    end

    # A globalVariable unlockCondition (the story opens the aim, not another
    # aim). unlock_condition_met? checks aimCompleted / aimsCompleted first,
    # so a condition carrying one of those is not a story gate.
    def story_gate?(cond)
      cond.is_a?(Hash) && cond['globalVariable'].present? &&
        cond['aimCompleted'].blank? && !cond['aimsCompleted'].is_a?(Array)
    end

    # An aim opened on reload by its met story gate gets what the client's
    # unlockAim would have given it: its first task, if authored locked and
    # not yet moved, shows as active. Only touches the copy sent to the client.
    def open_first_task_for_client(aim, state)
      first = Array(aim['tasks']).first
      return unless first.is_a?(Hash) && first['status'] == 'locked'

      tasks = state['tasks'] ||= {}
      entry = tasks[first['taskId']] ||= {}
      entry['status'] = 'active' if entry['status'].blank?
    end

    # Same answers as ObjectivesManager#isUnlockConditionMet: no condition, or
    # one it doesn't recognise, counts as met.
    def unlock_condition_met?(cond, aims)
      return true unless cond.is_a?(Hash)

      completed = ->(aim_id) { aims.dig(aim_id, 'status') == 'completed' }
      if cond['aimCompleted'].present?
        completed.call(cond['aimCompleted'])
      elsif cond['aimsCompleted'].is_a?(Array)
        cond['aimsCompleted'].all? { |id| completed.call(id) }
      elsif cond['globalVariable'].present?
        expected = cond.key?('equals') ? cond['equals'] : true
        actual = player_state.dig('globalVariables', cond['globalVariable'])
        expected == true ? !!actual : actual == expected
      else
        true
      end
    end

    # Record an aim or task the client unlocked outside onComplete (an ink
    # #unlock_aim / #unlock_task tag or an eventMapping), so it is still
    # unlocked after a reload. Only ever moves locked -> active; a completed
    # entry is left alone. Returns false for an id the scenario doesn't have.
    def unlock_objective!(kind, id)
      initialize_objectives
      return false unless player_state['objectivesState']

      case kind
      when 'aim'
        return false unless scenario_data['objectives']&.any? { |a| a['aimId'] == id }
        bucket = player_state['objectivesState']['aims'] ||= {}
      when 'task'
        return false unless find_task_in_scenario(id)
        bucket = player_state['objectivesState']['tasks'] ||= {}
      else
        return false
      end

      entry = bucket[id] ||= {}
      return true if %w[active completed skipped].include?(entry['status'])

      entry['status'] = 'active'
      save!
      true
    end

    MAX_SAVED_CARDS = 50
    MAX_SAVED_CARDS_BYTES = 64.kilobytes
    MAX_SAVED_CARD_BYTES = 4.kilobytes
    # The fields a stored display card carries. card_id, name, rfid_protocol and the authored
    # rfid_* fields come from the server's definition; rfid_data (attack progress) from the
    # client, to a closed key set (SYNC_DELTAS_PLAN 5.2).
    SAVED_CARD_KEYS = %w[card_id name rfid_protocol rfid_hex rfid_facility rfid_card_number rfid_data timestamp].freeze
    SAVED_CARD_AUTHORED_KEYS = %w[rfid_hex rfid_facility rfid_card_number].freeze
    SAVED_CARD_DATA_KEYS = %w[cardId hex facility cardNumber uid sectors masterKeyKnown].freeze

    # The real RFID cloner in the inventory (never a forged clientAdded one, so a real
    # cloner is found when both are present), or nil.
    def real_cloner
      Array(player_state['inventory']).find do |item|
        next false if BreakEscape::ItemIdentity.client_forged?(item)

        item.is_a?(Hash) && (item['type'] || item.dig('scenarioData', 'type')) == 'rfid_cloner'
      end
    end

    # Build the stored display card for a recorded copy: identity and name from the server's
    # definition, attack progress (rfid_data) from the client picked to SAVED_CARD_DATA_KEYS,
    # timestamp from the server. No save (the caller saves). Returns :saved, :full, :too_big
    # or :no_cloner. A card with the same card_id is replaced in place; otherwise it is added
    # unless 50 are held or a byte cap would be passed (SYNC_DELTAS_PLAN 5.2).
    def add_saved_card!(definition, client_card)
      cloner = real_cloner
      return :no_cloner unless cloner

      card_id = definition['card_id'].to_s
      stored = { 'card_id' => card_id }
      stored['name'] = definition['name'] if definition['name'].present?
      stored['rfid_protocol'] = definition['rfid_protocol'] if definition['rfid_protocol'].present?
      SAVED_CARD_AUTHORED_KEYS.each { |k| stored[k] = definition[k] if definition[k].present? }
      if client_card.is_a?(Hash) && client_card['rfid_data'].is_a?(Hash)
        data = client_card['rfid_data'].slice(*SAVED_CARD_DATA_KEYS)
        stored['rfid_data'] = data unless data.empty?
      end
      stored['timestamp'] = (Time.now.to_f * 1000).round
      return :too_big if stored.to_json.bytesize > MAX_SAVED_CARD_BYTES

      list = cloner['saved_cards'].is_a?(Array) ? cloner['saved_cards'] : []
      idx = list.index { |c| c.is_a?(Hash) && c['card_id'].to_s == card_id }
      new_list = list.dup
      if idx
        new_list[idx] = stored
      else
        return :full if list.length >= MAX_SAVED_CARDS

        new_list << stored
      end
      return :too_big if new_list.to_json.bytesize > MAX_SAVED_CARDS_BYTES

      cloner['saved_cards'] = new_list
      :saved
    end

    # Remove one display card from the cloner's list and mark its serverClones record
    # listed:false, so the bootstrap repair does not put it back. The copy itself stands;
    # a later copy of the same card clears the mark (SYNC_DELTAS_PLAN 5.2). Saves.
    def remove_saved_card!(card_id)
      card_id = card_id.to_s
      # Branch review R1 n1: save and return true only when something changed. POST /inventory
      # remove_saved_card is reachable by any client, so a loop of junk ids (no held cloner, no
      # serverClones record) must not force an unconditional player_state write each time.
      changed = false
      cloner = real_cloner
      list = cloner && cloner['saved_cards'].is_a?(Array) ? cloner['saved_cards'] : nil
      if list
        trimmed = list.reject { |c| c.is_a?(Hash) && c['card_id'].to_s == card_id }
        if trimmed.length != list.length
          cloner['saved_cards'] = trimmed
          changed = true
        end
      end
      clone = server_clones[card_id]
      if clone.is_a?(Hash) && clone['listed'] != false
        player_state['serverClones'] = server_clones
        player_state['serverClones'][card_id]['listed'] = false
        changed = true
      end
      return false unless changed

      save!
      true
    end

    # A serverClones card id whose copy should be listed but is not: it has a recorded
    # copy, no listed:false mark, and no stored display card, while a real cloner is held.
    def saved_card_ids_to_repair
      return [] unless real_cloner

      cloner = real_cloner
      stored_ids = Array(cloner['saved_cards']).filter_map { |c| c['card_id'].to_s if c.is_a?(Hash) }
      server_clones.filter_map do |cid, record|
        next unless record.is_a?(Hash) && record['listed'] != false
        next if stored_ids.include?(cid.to_s)

        cid.to_s
      end
    end

    # Whether the bootstrap repair would add any card (the unlocked predicate, no write).
    def cards_need_repair?
      saved_card_ids_to_repair.any?
    end

    # A listed display card with no serverClones record, while a real cloner is held: a copy an old
    # tab made on pre-branch code (update_saved_cards with no clone record) and then reloaded onto
    # the branch (SYNC_DELTAS branch review R1, case F). Cheap predicate (no write).
    def legacy_cloned_cards?
      cloner = real_cloner
      return false unless cloner

      list = cloner['saved_cards']
      list.is_a?(Array) && list.any? do |c|
        c.is_a?(Hash) && c['card_id'].present? && !server_clones.key?(c['card_id'].to_s)
      end
    end

    # Reconcile a legacy copy (listed, no serverClones) the server can still confirm the player
    # could have cloned: branch review R1 case F. Access is validated against held_rfid_cards, which
    # counts a copy only through serverClones, so without a record the old copy would be listed but
    # refused, a regression for a game in progress at the deploy. Cheat policy q78: access honest
    # play reached must not be refused; access honest play could never reach must be refused. So a
    # copy the server can confirm now (a cloner held and the card's holder NPC encountered, or its
    # keycard object still within reach) is backfilled a serverClones record and keeps its access;
    # one the server cannot confirm is dropped from the list, so the player re-clones it honestly.
    # The branch's own copies (a serverClones key already) are untouched. Returns whether it wrote.
    def backfill_legacy_cloned_cards!
      cloner = real_cloner
      return false unless cloner

      list = cloner['saved_cards']
      return false unless list.is_a?(Array) && list.any?

      changed = false
      kept = []
      list.each do |card|
        card_id = card.is_a?(Hash) ? card['card_id'].to_s : ''
        if card_id.empty? || server_clones.key?(card_id)
          kept << card
          next
        end

        source, definition = confirmable_clone_source(card_id)
        if source
          # uidOnly must come from the definition confirmable_clone_source actually confirmed,
          # not a fresh card_id lookup: a keycard object and an NPC card can share a card_id but
          # differ in rfid_protocol, and the lookup preferred the object, so an NPC-sourced copy
          # could have been minted a full clone where the honest NPC clone would be UID-only.
          player_state['serverClones'] = server_clones
          player_state['serverClones'][card_id] = {
            'source' => source,
            'uidOnly' => self.class.card_copy_uid_only?(definition),
            'backfilled' => true
          }
          kept << card
        end
        changed = true
      end

      cloner['saved_cards'] = kept if changed
      changed
    end

    # A clone source the server can confirm now for a legacy copy's card_id (branch review R1 case
    # F): an encountered, cloneable NPC whose card carries it, or a cloneable keycard object still
    # within reach (clone_source_keycard). Returns [source, definition], the source hash and the
    # resolved card definition it confirmed (so the caller computes uidOnly from the same card the
    # honest clone would, not a card_id lookup that may pick a different definition). nil when the
    # server cannot confirm the player could have cloned it, so the copy is dropped rather than
    # granted access honest play may never have reached.
    def confirmable_clone_source(card_id)
      card_id = card_id.to_s
      self.class.scenario_room_npcs(scenario_data).each do |npc|
        card = self.class.npc_card(npc)
        next unless card && card['card_id'].to_s == card_id && npc['cloneable'] != false
        return [{ 'npc' => npc['id'] }, card] if Array(player_state['encounteredNPCs']).include?(npc['id'])
      end

      scenario_keycard_definitions.each do |k|
        next unless k['card_id'].to_s == card_id && k['id'].present?

        definition = clone_source_keycard(k['id'])
        return [{ 'object' => (definition['id'] || k['id']).to_s }, definition] if definition
      end
      nil
    end

    # Put back a recorded copy missing from the list, built from the scenario definition
    # alone (no sectors), so a save whose card request was lost, or an old tab, still lists
    # it after a reload. No save (the locked bootstrap step saves). Returns whether it wrote.
    def repair_saved_cards!
      wrote = false
      saved_card_ids_to_repair.each do |card_id|
        definition = scenario_keycard_definitions.find { |k| k['card_id'].to_s == card_id } ||
                     npc_card_definition_for(card_id)
        next unless definition

        wrote = true if add_saved_card!(definition, nil) == :saved
      end
      wrote
    end

    # The scenario card definition for a card_id carried by an NPC (its creds/rfidCard card).
    def npc_card_definition_for(card_id)
      card_id = card_id.to_s
      self.class.scenario_room_npcs(scenario_data).each do |npc|
        card = self.class.npc_card(npc)
        return card if card && card['card_id'].to_s == card_id
      end
      nil
    end

    # Store the RFID cloner's saved cards on its inventory entry (kept for one release while
    # old tabs still send update_saved_cards, SYNC_DELTAS_PLAN 5.4). A filtered merge now:
    # stored cards stay; an incoming card is added or replaced only when its card_id names a
    # serverClones key (through add_saved_card!), never removing anything. Returns false when
    # there is no cloner or the data is bad.
    def update_cloner_saved_cards!(cards)
      return false unless cards.is_a?(Array) && cards.length <= MAX_SAVED_CARDS
      return false unless cards.all? { |c| c.is_a?(Hash) }
      return false if cards.to_json.bytesize > MAX_SAVED_CARDS_BYTES

      cloner = real_cloner
      return false unless cloner

      recorded = server_clones
      cards.each do |card|
        card_id = card['card_id'].to_s
        next if card_id.empty? || !recorded.key?(card_id)

        definition = scenario_keycard_definitions.find { |k| k['card_id'].to_s == card_id } ||
                     npc_card_definition_for(card_id) || { 'card_id' => card_id }
        add_saved_card!(definition, card)
      end
      save!
      true
    end

    MAX_TRIGGERED_EVENTS = 2000
    MAX_TRIGGERED_EVENT_KEY_LENGTH = 300

    # Merge the client's fired onceOnly / maxTriggers eventMapping handlers
    # ({ "npcId:eventPattern:handlerIndex" => count }). Held only in memory
    # before, so a reload replayed one-shot cutscenes, barks and messages.
    # Counts only grow (the larger one is kept). Does not save!; the caller does.
    def merge_triggered_events!(incoming)
      return unless incoming.is_a?(Hash)

      merged = (player_state['triggeredEvents'] || {}).dup
      incoming.each do |key, count|
        next unless key.is_a?(String) && key.length <= MAX_TRIGGERED_EVENT_KEY_LENGTH
        next unless count.is_a?(Integer) && count.positive?

        merged[key] = [merged[key].to_i, count].max
      end

      if merged.size > MAX_TRIGGERED_EVENTS
        Rails.logger.warn "[BreakEscape] triggeredEvents over #{MAX_TRIGGERED_EVENTS} keys; update not saved"
        return
      end

      player_state['triggeredEvents'] = merged
    end

    MAX_SCENARIO_CLOCK_ELAPSED_MS = 7.days.in_milliseconds
    OPS_LOG_CLOCK_REFRESH_MS = 10_000
    MAX_SCENARIO_TIMERS = 200
    MAX_CLOCK_KEY_LENGTH = 200
    MAX_CLOCK_ANCHORS = 50

    # Merge the client's game clock: elapsed game time and the scenario timers' state
    # (fired / cancelled ids, and how long each started startOnGlobal timer has run).
    # Without it a reload restarted every timer from zero, so a deadline could be reset
    # by reloading (D14). Elapsed time and run times only grow and fired / cancelled ids
    # are kept, so a delayed older sync can't wind the clock back. Does not save!; the
    # caller does.
    def merge_scenario_clock!(incoming)
      return unless incoming.is_a?(Hash)

      saved = (player_state['scenarioClock'] || {}).deep_dup

      elapsed = incoming['elapsedMs']
      if elapsed.is_a?(Numeric) && elapsed >= 0
        saved['elapsedMs'] = [saved['elapsedMs'].to_i, elapsed.to_i.clamp(0, MAX_SCENARIO_CLOCK_ELAPSED_MS)].max
        # Ops log clock stamp (OPS_LOG_ROWS_PLAN 13.4): the server time at which the saved elapsedMs was
        # true. Gated on the key, never on scenario_data (a sync loads none): only a log game has it.
        player_state['opsLogClockAt'] = OpsLog.clock if player_state.key?('opsLogClockAt')
      end

      timers = incoming['timers']
      if timers.is_a?(Hash)
        saved_timers = saved['timers'].is_a?(Hash) ? saved['timers'] : {}
        ids = ->(list) { Array(list).select { |id| id.is_a?(String) && id.length <= MAX_CLOCK_KEY_LENGTH } }
        fired = (ids.call(saved_timers['fired']) | ids.call(timers['fired'])).first(MAX_SCENARIO_TIMERS)
        cancelled = (ids.call(saved_timers['cancelled']) | ids.call(timers['cancelled'])).first(MAX_SCENARIO_TIMERS)
        started = (saved_timers['started'].is_a?(Hash) ? saved_timers['started'] : {}).dup
        if timers['started'].is_a?(Hash)
          timers['started'].each do |id, ran|
            next unless id.is_a?(String) && id.length <= MAX_CLOCK_KEY_LENGTH && ran.is_a?(Numeric) && ran >= 0

            started[id] = [started[id].to_i, ran.to_i.clamp(0, MAX_SCENARIO_CLOCK_ELAPSED_MS)].max
          end
        end
        done = fired | cancelled
        started = started.reject { |id, _| done.include?(id) }.first(MAX_SCENARIO_TIMERS).to_h
        timers_elapsed = saved_timers['elapsedMs'].to_i
        if timers['elapsedMs'].is_a?(Numeric) && timers['elapsedMs'] >= 0
          timers_elapsed = [timers_elapsed, timers['elapsedMs'].to_i.clamp(0, MAX_SCENARIO_CLOCK_ELAPSED_MS)].max
        end
        saved['timers'] = { 'elapsedMs' => timers_elapsed, 'fired' => fired, 'cancelled' => cancelled, 'started' => started }
      end

      # gameClock.anchors reached ({ index => { atMs, gameSec } }): the first record of
      # an anchor wins, so a reload keeps the time each message was shown at
      anchors = incoming['anchors']
      if anchors.is_a?(Hash)
        saved_anchors = saved['anchors'].is_a?(Hash) ? saved['anchors'].dup : {}
        anchors.each do |idx, rec|
          key = idx.to_s
          next unless key.match?(/\A\d{1,3}\z/) && rec.is_a?(Hash) && !saved_anchors.key?(key)
          at_ms = rec['atMs']
          game_sec = rec['gameSec']
          next unless at_ms.is_a?(Numeric) && game_sec.is_a?(Numeric)
          next if saved_anchors.size >= MAX_CLOCK_ANCHORS

          saved_anchors[key] = { 'atMs' => at_ms.to_i.clamp(0, MAX_SCENARIO_CLOCK_ELAPSED_MS),
                                 'gameSec' => game_sec.to_i.clamp(0, 7 * 86_400 * 52) }
        end
        saved['anchors'] = saved_anchors
      end

      player_state['scenarioClock'] = saved
    end

    MAX_COMMAND_BOARD_ENTRIES = 200

    # Merge the command board's recorded entries ([{ id, t }]: which entry, and the game
    # time it happened). The earliest time for an id wins, so a reload keeps the stamp.
    # Does not save!; the caller does.
    def merge_command_board_log!(incoming)
      return unless incoming.is_a?(Array)

      merged = {}
      (Array(player_state['commandBoardLog']) + incoming).each do |e|
        next unless e.is_a?(Hash) && e['id'].is_a?(String) && e['id'].length <= MAX_CLOCK_KEY_LENGTH
        # t = -1: an entry judged and settled as not happening (never shown)
        next unless e['t'].is_a?(Numeric) && e['t'] >= -1

        t = e['t'].to_i.clamp(-1, MAX_SCENARIO_CLOCK_ELAPSED_MS)
        merged[e['id']] = merged.key?(e['id']) ? [merged[e['id']], t].min : t
      end
      return if merged.size > MAX_COMMAND_BOARD_ENTRIES

      player_state['commandBoardLog'] = merged.map { |id, t| { 'id' => id, 't' => t } }.sort_by { |e| e['t'] }
    end

    # The command board object's commandBoard config ({} when it has none), or nil
    # when the scenario has no command board. Sent with the bootstrap scenario (rooms
    # are stripped there) so the client can record board entries from game start.
    def command_board_config
      (scenario_data['rooms'] || {}).each_value do |room|
        Array(room['objects']).each do |obj|
          next unless obj.is_a?(Hash) && obj['type'] == 'command_board'

          config = obj['commandBoard'] || obj.dig('scenarioData', 'commandBoard')
          return {} unless config.is_a?(Hash)

          # Step 2b (plan item 3): author notes never ship. The schema does not declare commandBoard,
          # so every "_" key in it is a note; strip a deep_dup (never the stored scenario_data).
          return BreakEscape::AuthorNotes.strip_notes!(config.deep_dup, nil)
        end
      end
      nil
    end

    MAX_NPC_VISIBILITY = 500

    # Merge NPC visibility set by setVisible ({ npcId => true/false }). The room-state
    # path (update_npc_state) only works once the NPC's room is unlocked, and a onceOnly
    # reveal doesn't replay on a reload, so revealed NPCs vanished (N2). Latest wins.
    # Does not save!; the caller does.
    def merge_npc_visibility!(incoming)
      return unless incoming.is_a?(Hash)

      merged = (player_state['npcVisibility'] || {}).dup
      incoming.each do |npc_id, visible|
        next unless npc_id.is_a?(String) && npc_id.length <= 100
        next unless visible == true || visible == false

        merged[npc_id] = visible
      end
      return if merged.size > MAX_NPC_VISIBILITY

      player_state['npcVisibility'] = merged
    end

    MAX_NPC_HP = 100_000
    # Directions a knocked-out NPC can have fallen facing (its death animation's suffix)
    NPC_FACINGS = %w[down up left right down-left down-right up-left up-right].freeze

    # Merge NPC hostility and KO sent by the client ({ npcId => { hostile, ko } },
    # with hp and maxHP for a hurt NPC and facing for a KO'd one; npc-hostile.js exportHostility), so an NPC that turned on the player is
    # still hostile after a reload (E-B). Only NPCs the scenario has are kept.
    # A KO is never undone: once down, an NPC stays down. Does not save!; the
    # caller does.
    def merge_npc_hostility!(incoming)
      return unless incoming.is_a?(Hash)

      known = scenario_npc_ids
      encountered = Array(player_state['encounteredNPCs'])
      claimable = ko_claimable_room_npc_ids.select { |npc_id| encountered.include?(npc_id) }.to_set
      non_combatant = non_combatant_room_npc_ids
      refill = nil
      merged = (player_state['npcHostility'] || {}).dup
      incoming.each do |npc_id, entry|
        next unless npc_id.is_a?(String) && known.include?(npc_id)
        next unless entry.is_a?(Hash)

        hostile = entry['hostile']
        ko = entry['ko']
        next unless [true, false].include?(hostile) && [true, false].include?(ko)

        # A saved entry that is not a Hash (a corrupt row) counts as no saved entry, so it can't
        # raise on dig and fail the whole sync
        saved = merged[npc_id].is_a?(Hash) ? merged[npc_id] : {}
        ko ||= saved['ko'] == true
        # Review R4 M1 and m2: the KO is kept only for an NPC the player can have knocked out;
        # the hostile flag stays as sent
        ko = false if ko && !claimable.include?(npc_id)
        # A nonCombatant NPC is never hostile, so a saved hostile flag is dropped for it
        hostile = false if hostile && non_combatant.include?(npc_id)
        record = { 'hostile' => hostile, 'ko' => ko }
        # A hurt NPC's HP (7.1g), so a reload doesn't restore it at full health
        hp = entry['hp']
        max_hp = entry['maxHP']
        # R1 M1: hp below maxHP only (the client exports hp only when hurt). A full hp/maxHP pair
        # would read as unhurt on reload and restore the scenario's full HP.
        valid_hp = hurt_hp_pair?(hp, max_hp)
        # Backlog: an NPC's HP only goes down. A hurt NPC's saved HP is a ceiling, so a forged
        # record can neither raise it nor drop it (the client then restores full HP). Exempt:
        # an NPC that refills on Respawn (keepDamageOnRespawn: false) and a nonCombatant one.
        # A saved pair that fails the same rule (a corrupt record) is no ceiling.
        saved_hp = saved['hp'] if saved['ko'] != true && hurt_hp_pair?(saved['hp'], saved['maxHP'])
        if !ko && saved_hp.is_a?(Numeric) && !non_combatant.include?(npc_id) &&
           !(refill ||= damage_refill_room_npc_ids).include?(npc_id)
          if valid_hp
            record['hp'] = [hp, saved_hp].min
            record['maxHP'] = max_hp
          else
            record['hp'] = saved_hp
            record['maxHP'] = saved['maxHP']
          end
        elsif !ko && valid_hp
          record['hp'] = hp
          record['maxHP'] = max_hp
        end
        # The way a KO'd NPC fell, so a reload lays it in the same pose (m08 R4).
        # The first fall's facing is kept.
        if ko
          facing = saved['facing']
          facing = entry['facing'] unless NPC_FACINGS.include?(facing)
          record['facing'] = facing if NPC_FACINGS.include?(facing)

          # Where it fell (room id and world x,y), so a reload lays it in the spot it
          # dropped, in the room it was knocked out in even when that is not its home
          # room (D5). Untrusted client input: only a real room of this scenario and
          # finite numbers in range are kept, nothing else; the first fall wins.
          merge_ko_position!(record, saved, entry)
        end
        merged[npc_id] = record
      end
      return if merged.size > MAX_NPC_VISIBILITY

      player_state['npcHostility'] = merged
    end

    # A hurt NPC's hp/maxHP pair: numbers, hp above 0 and below maxHP, maxHP within range.
    # The client exports hp only when hurt; a full pair would read as unhurt on reload.
    def hurt_hp_pair?(hp, max_hp)
      hp.is_a?(Numeric) && max_hp.is_a?(Numeric) && hp.positive? && hp < max_hp && max_hp <= MAX_NPC_HP
    end

    # The largest KO coordinate magnitude the server will store: generous enough for
    # any map, small enough to reject a huge forged number (D5). World coordinates are
    # legitimately negative for rooms laid out left of or above the origin (e.g. the
    # kitchen in test_needs_sims sits at x <= -260), so the bound is symmetric.
    MAX_KO_COORD = 100_000

    # Validate and store a KO's fall position (room id + world x,y) on the hostility
    # record. First fall wins: a stored valid position is kept over an incoming one.
    # The room id must be a real room of this scenario; x,y must be finite numbers in
    # range. Anything else is dropped (the KO is still kept, just unplaced).
    def merge_ko_position!(record, stored, entry)
      room_id, kx, ky = ko_position_from(stored)
      room_id, kx, ky = ko_position_from(entry) if room_id.nil?
      return if room_id.nil?

      record['koRoom'] = room_id
      record['koX'] = kx
      record['koY'] = ky
    end

    # Pull a valid (room_id, x, y) from a hostility-record-shaped hash, or nils.
    def ko_position_from(source)
      return [nil, nil, nil] unless source.is_a?(Hash)

      room_id = source['koRoom']
      kx = source['koX']
      ky = source['koY']
      return [nil, nil, nil] unless room_id.is_a?(String) && scenario_room_ids.include?(room_id)
      return [nil, nil, nil] unless ko_room_reachable?(room_id)
      return [nil, nil, nil] unless valid_ko_coord?(kx) && valid_ko_coord?(ky)

      [room_id, kx, ky]
    end

    # A KO only ever happens in a room the player is standing in, so a stored fall
    # position is kept only for a room the player has actually reached.
    # Without this bound a forged sync could claim a met-but-unfought NPC was knocked
    # out in any scenario room and have the server relocate it, with its full scenario
    # definition, into a never-entered room. unlockedRooms is seeded with the start
    # room at game creation and grows on every room access, so it is the same "the
    # player has been here" notion GET /room gates on (games_controller.rb ~554), and
    # it needs no scenario_data, which the narrow sync load leaves out. A forged
    # position is dropped; the KO itself is still kept.
    def ko_room_reachable?(room_id)
      # Match the set GET /room serves (games_controller.rb ~554: start, unlocked,
      # world, route). unlockedRooms already covers the start room (seeded at creation)
      # and an awareness world room (auto-promoted into unlockedRooms on first fetch),
      # so only a gated NPC route room needs adding: a player may legitimately stand and
      # fight in one, but it is kept out of unlockedRooms by design. npcRouteRooms is read
      # from player_state alone, so this stays correct under the narrow sync load that has
      # no scenario_data.
      Array(player_state['unlockedRooms']).include?(room_id) || in_npc_route_room?(room_id)
    end

    def valid_ko_coord?(value)
      return false unless value.is_a?(Numeric)
      return false if value.respond_to?(:nan?) && value.nan?
      return false if value.respond_to?(:infinite?) && value.infinite?

      value >= -MAX_KO_COORD && value <= MAX_KO_COORD
    end

    # The ids of every room in this scenario. Reads scenario_data when it is loaded;
    # sync_state's narrow load leaves it out, so a jsonb query reads just the keys
    # (as ko_claimable_room_npc_ids does). Memoised per instance for the sync pass.
    def scenario_room_ids
      @scenario_room_ids ||=
        if has_attribute?(:scenario_data)
          rooms = scenario_data.is_a?(Hash) ? scenario_data['rooms'] : nil
          rooms.is_a?(Hash) ? rooms.keys.select { |k| k.is_a?(String) }.to_set : Set.new
        else
          keys = self.class.where(id: id).pick(
            # jsonb_object_keys, not jsonb_path_query_array: the latter needs
            # PostgreSQL 12 and the dev and test databases run 9.5.
            Arel.sql(
              "(SELECT COALESCE(json_agg(k), '[]'::json) FROM jsonb_object_keys(" \
              "CASE WHEN jsonb_typeof(scenario_data -> 'rooms') = 'object' " \
              "THEN scenario_data -> 'rooms' ELSE '{}'::jsonb END) AS k)"
            )
          )
          keys = JSON.parse(keys) if keys.is_a?(String)
          Set.new(Array(keys).select { |k| k.is_a?(String) })
        end
    end

    MAX_PLAYER_HP = 100_000

    # Save the player's HP sent by the client ({ hp, maxHP }; player-health.js
    # exportPlayerHealth), so a reload mid-fight isn't a free full heal (m05 E6).
    # 0 HP (a knockout) is kept as sent; the scenario endpoint doesn't send it
    # back, so the player wakes at full health. Does not save!; the caller does.
    def merge_player_health!(incoming)
      return unless incoming.is_a?(Hash)

      hp = incoming['hp']
      max_hp = incoming['maxHP']
      return unless hp.is_a?(Numeric) && max_hp.is_a?(Numeric)
      return unless max_hp.positive? && max_hp <= MAX_PLAYER_HP && hp >= 0 && hp <= max_hp

      player_state['playerHealth'] = { 'hp' => hp, 'maxHP' => max_hp }
    end

    # Every NPC id the game can have in a room: the scenario's, plus any added
    # to a room during play.
    def scenario_npc_ids
      ids = Set.new
      if has_attribute?(:scenario_data)
        scenario_npc_records.each do |npc|
          ids << npc['id'] if npc['id'].is_a?(String) && !AccessIdentities.account_only?(npc)
        end
      else
        # sync_state's narrow load leaves scenario_data out; read just the ids:
        # room NPCs, and the headless records' ids (social.characters.*.channels.email
        # where the character has an emailRecord; see headless_npc_records)
        # (9.5-safe: no jsonpath; see narrow_room_npc_stubs)
        narrow_room_npc_stubs.each do |npc|
          ids << npc['id'] if npc['id'].is_a?(String) && !npc['id'].empty? && !AccessIdentities.account_only?(npc)
        end
        social = self.class.where(id: id).pick(Arel.sql("scenario_data -> 'social'"))
        social = JSON.parse(social) if social.is_a?(String)
        self.class.headless_npc_records('social' => social).each do |rec|
          ids << rec['id'] if rec['id'].is_a?(String) && !rec['id'].empty?
        end
      end
      (player_state['room_states'] || {}).each_value do |state|
        next unless state.is_a?(Hash)

        Array(state['npcs_added']).each { |npc| ids << npc['id'] if npc.is_a?(Hash) && npc['id'].is_a?(String) }
      end
      ids
    end

    MAX_NPC_INK_VARIABLES_BYTES = 128.kilobytes
    # Longest NPC id or ink variable name kept by merge_npc_ink_variables!, in code points.
    MAX_NPC_INK_NAME_CHARS = 100

    # Merge NPC-local ink variables (the ones that aren't scenario globals)
    # sent by the client, one entry per NPC. These are what the client's
    # conversation-state manager keeps in memory between conversations; with
    # them saved, a reload restarts each NPC at its start knot with its own
    # flags (met_x, first_meeting, ...) intact, the same as re-talking in one
    # session. Only scalar values are kept. Does not save!; the caller does.
    def merge_npc_ink_variables!(incoming)
      return unless incoming.is_a?(Hash)

      merged = (player_state['npcInkVariables'] || {}).dup
      incoming.each do |npc_id, vars|
        next unless npc_id.is_a?(String) && npc_id.length <= MAX_NPC_INK_NAME_CHARS && vars.is_a?(Hash)

        merged[npc_id] = vars.select do |k, v|
          k.is_a?(String) && k.length <= MAX_NPC_INK_NAME_CHARS &&
            (v.is_a?(String) || v.is_a?(Numeric) || v == true || v == false || v.nil?)
        end
      end

      if merged.to_json.bytesize > MAX_NPC_INK_VARIABLES_BYTES
        Rails.logger.warn "[BreakEscape] npcInkVariables over #{MAX_NPC_INK_VARIABLES_BYTES} bytes; update not saved"
        return
      end

      player_state['npcInkVariables'] = merged
    end

    # Per-NPC person-chat ink state (player_state['npcStoryStates']): one entry per NPC id,
    # { s, h, k?, c?, x?, d? }. s is the ink save (Story.state.ToJson()), h the hash of the compiled
    # story it came from, k / c the knots, x "closed by exit", d the shared-global click delta
    # { name => [before, after] } the client replays on a reload. The caps count the whole entry as
    # ActiveSupport::JSON.encode writes it; the client mirrors that (storedJsonBytes) before it sends.
    MAX_NPC_STORY_STATES = 100
    MAX_NPC_STORY_STATE_BYTES = 24.kilobytes     # per entry: the whole entry, as encoded JSON
    MAX_NPC_STORY_STATES_BYTES = 256.kilobytes   # the sum of the encoded entries
    MAX_NPC_STORY_REFUSED = 100                  # refused ids listed in one answer
    MAX_NPC_STORY_DELTA_NAMES = 50
    MAX_NPC_STORY_DELTA_STRING_BYTES = 200
    MAX_NPC_STORY_SAFE_INTEGER = (2**53) - 1     # JavaScript's Number.MAX_SAFE_INTEGER
    NPC_STORY_ID = /\A[A-Za-z0-9_.-]{1,100}\z/.freeze
    NPC_STORY_HASH = /\A[0-9a-f]{14}\z/.freeze
    NPC_STORY_KNOT = /\A[A-Za-z0-9_.]{1,200}\z/.freeze
    NPC_STORY_DELTA_NAME = /\A[A-Za-z_][A-Za-z0-9_]{0,99}\z/.freeze
    NPC_STORY_DELTA_BANNED_NAMES = %w[__proto__ constructor prototype].freeze

    # Merge the client's per-NPC story entries. Returns the ids it refused (ids that passed the id
    # check, at most MAX_NPC_STORY_REFUSED, sorted), for the sync answer's npcStoryRefused. A refusal
    # is per entry: nothing of that entry is written and the rest of the batch still lands. A key the
    # payload leaves out keeps its stored entry; nil deletes one (unlike merge_npc_ink_variables!,
    # which ignores nil).
    # Only ids the scenario lists as NPCs are kept (npc_story_npc_ids): an id that is not one is
    # refused, and a stored entry whose NPC the scenario no longer lists is dropped, so an orphan can
    # never count against the caps. Deletes and orphan drops run before the caps. Over the count or
    # total cap the oldest entries by `at` go first, as in the client's exporter
    # (NPCConversationStateManager#exportNpcStoryStates): entries with no `at` first, ties by id.
    # A dropped entry this request sent is refused; a dropped stored one goes quietly, as the
    # exporter leaves its own oldest out.
    # Does not save!; the caller does.
    def merge_npc_story_states!(incoming)
      return [] unless incoming.is_a?(Hash) && incoming.any?

      @npc_story_delta_rules = nil
      @npc_story_scenario = nil
      npc_ids = npc_story_npc_ids
      stored = player_state['npcStoryStates']
      merged = stored.is_a?(Hash) ? stored.select { |id, _| npc_ids.include?(id) } : {}
      sent = incoming.select { |id, _| npc_story_id?(id) }
      sent.each { |id, value| merged.delete(id) if value.nil? }

      refused = []
      sent.each do |id, value|
        next if value.nil?

        clean = npc_ids.include?(id) ? clean_npc_story_entry(value) : nil
        if clean.nil?
          refused << id
        else
          merged[id] = clean
        end
      end
      refused.concat(evict_npc_story_states!(merged) & sent.keys)

      if merged.empty?
        player_state.delete('npcStoryStates')
      else
        player_state['npcStoryStates'] = merged
      end
      refused.sort.first(MAX_NPC_STORY_REFUSED)
    end

    # Drop entries from `merged`, oldest by `at` first (no `at` before any, ties by id), until it is
    # within MAX_NPC_STORY_STATES and MAX_NPC_STORY_STATES_BYTES. Returns the dropped ids.
    def evict_npc_story_states!(merged)
      total = merged.values.sum { |entry| npc_story_weight(entry) }
      return [] if merged.size <= MAX_NPC_STORY_STATES && total <= MAX_NPC_STORY_STATES_BYTES

      order = merged.keys.sort_by do |id|
        at = merged[id].is_a?(Hash) ? merged[id]['at'] : nil
        npc_story_number?(at) ? [1, at, id] : [0, 0, id]
      end
      order.each_with_object([]) do |id, dropped|
        break dropped if merged.size <= MAX_NPC_STORY_STATES && total <= MAX_NPC_STORY_STATES_BYTES

        total -= npc_story_weight(merged.delete(id))
        dropped << id
      end
    end

    # The ids a story entry may be kept under: every NPC record in the scenario's top-level `npcs`
    # and each room's `npcs`, of any npcType (transition_to_person_chat opens person-chat on a
    # phone NPC too). Read once per merge.
    def npc_story_npc_ids
      scenario = npc_story_scenario
      return Set.new unless scenario.is_a?(Hash)

      lists = [scenario['npcs']]
      rooms = scenario['rooms']
      lists.concat(rooms.values.map { |room| room.is_a?(Hash) ? room['npcs'] : nil }) if rooms.is_a?(Hash)
      lists.each_with_object(Set.new) do |list, ids|
        next unless list.is_a?(Array)

        list.each do |npc|
          next unless npc.is_a?(Hash) && npc['id'].is_a?(String)
          next if AccessIdentities.account_only?(npc) # no person to talk to: dropped like an invented id

          ids << npc['id']
        end
      end
    end

    # The scenario, read once per merge: the sync_state load has no scenario_data, so this is the
    # one extra read, through stored_scenario_data.
    def npc_story_scenario
      @npc_story_scenario ||= stored_scenario_data
    end

    # A String with valid encoding: the regexes and byte counts below raise on a broken one.
    def npc_story_text?(value)
      value.is_a?(String) && value.valid_encoding?
    end

    def npc_story_id?(id)
      npc_story_text?(id) && id.match?(NPC_STORY_ID)
    end

    # The bytes an entry counts against the caps: the whole entry (s, h, k, c, x, d, at) as
    # ActiveSupport encodes it for storage and the sync answer, so <, > and & count as the six
    # bytes they become.
    def npc_story_weight(entry)
      return 0 unless entry.is_a?(Hash)

      ActiveSupport::JSON.encode(entry).bytesize
    end

    # The stored form of one entry, or nil to refuse it. Keys other than s, h, k, c, x, d, at are
    # dropped; k / c only on a knot match; x only when it is exactly true; d only when it has names;
    # at (the client's settle time, the cap order) only when it is a safe number, and a bad at drops
    # just that key. A NUL in s refuses the entry (Postgres jsonb cannot store it).
    def clean_npc_story_entry(value)
      return unless value.is_a?(Hash)

      s = value['s']
      h = value['h']
      return unless npc_story_text?(s) && s.bytesize <= MAX_NPC_STORY_STATE_BYTES && !s.include?("\u0000")
      return unless npc_story_text?(h) && h.match?(NPC_STORY_HASH)
      return unless npc_story_ink_save?(s)

      delta = clean_npc_story_delta(value['d'])
      return if delta.nil?

      clean = { 's' => s, 'h' => h }
      %w[k c].each do |key|
        clean[key] = value[key] if npc_story_text?(value[key]) && value[key].match?(NPC_STORY_KNOT)
      end
      clean['x'] = true if value['x'] == true
      clean['d'] = delta unless delta.empty?
      clean['at'] = value['at'] if npc_story_number?(value['at'])
      npc_story_weight(clean) > MAX_NPC_STORY_STATE_BYTES ? nil : clean
    end

    # True when s parses as an ink save: an object with an Integer inkSaveVersion and a flows
    # object or a callstackThreads array. NestingError is a ParserError, so a deep s lands here too.
    def npc_story_ink_save?(save)
      doc = JSON.parse(save)
      doc.is_a?(Hash) && doc['inkSaveVersion'].is_a?(Integer) &&
        (doc['flows'].is_a?(Hash) || doc['callstackThreads'].is_a?(Array))
    rescue JSON::ParserError
      false
    end

    # The click delta: nil (absent) or { name => [before, after] } becomes a clean Hash, anything
    # else nil. A name has to be a global this scenario declares that a client could write through
    # a sync anyway, so d gives the client no new power. One bad name or value refuses all of d.
    def clean_npc_story_delta(delta)
      return {} if delta.nil?
      return unless delta.is_a?(Hash) && delta.size <= MAX_NPC_STORY_DELTA_NAMES

      rules = nil
      delta.each_with_object({}) do |(name, pair), clean|
        return nil unless npc_story_text?(name) && name.match?(NPC_STORY_DELTA_NAME)
        return nil if NPC_STORY_DELTA_BANNED_NAMES.include?(name)

        rules ||= npc_story_delta_rules
        return nil unless rules[:declared].include?(name) && !rules[:blocked].include?(name)
        return nil unless pair.is_a?(Array) && pair.size == 2 && pair.all? { |v| npc_story_scalar?(v) }

        clean[name] = pair.dup
      end
    end

    # The names d may carry: those the scenario declares, minus the ones a client sync cannot
    # write. Built once per merge, and only when an entry has a d.
    def npc_story_delta_rules
      @npc_story_delta_rules ||= begin
        scenario = npc_story_scenario
        declared = scenario.is_a?(Hash) ? scenario['globalVariables'] : nil
        { declared: declared.is_a?(Hash) ? declared.keys : [], blocked: client_unwritable_global_names }
      end
    end

    def npc_story_scalar?(value)
      case value
      when true, false then true
      when Integer, Float then npc_story_number?(value)
      when String then value.valid_encoding? && value.bytesize <= MAX_NPC_STORY_DELTA_STRING_BYTES && !value.include?("\u0000")
      else false
      end
    end

    # A number the client reads back exactly: finite and within JavaScript's safe-integer range.
    # A bigger Integer would lose precision in JSON.parse, or become Infinity, which the client's
    # isDeltaScalar refuses, so the two sides would disagree about the entry.
    def npc_story_number?(value)
      (value.is_a?(Integer) || (value.is_a?(Float) && value.finite?)) && value.abs <= MAX_NPC_STORY_SAFE_INTEGER
    end

    MAX_TIMED_MESSAGES = 200
    MAX_TIMED_MESSAGE_TEXT = 4000
    MAX_TIMED_MESSAGE_DELAY_MS = 24.hours.in_milliseconds

    # Replace the client's timed-text snapshot: texts already counting down
    # ("pending", with the time left) and the ids of NPC-level timed texts already
    # delivered. Without it a reload between a mapping's event and its delayed
    # text lost the text, since the onceOnly handler was already saved as fired.
    # The client sends its whole current set of pending and delivered, so those are replaced rather
    # than merged; `held` is replaced only when the body carries it.
    # Does not save!; the caller does.
    def replace_timed_messages!(incoming)
      return unless incoming.is_a?(Hash)

      pending = Array(incoming['pending']).first(MAX_TIMED_MESSAGES).filter_map do |msg|
        next unless msg.is_a?(Hash)
        next unless msg['npcId'].is_a?(String) && msg['npcId'].length <= 100
        next unless msg['text'].is_a?(String) && msg['text'].present?

        {
          'id' => msg['id'].is_a?(String) ? msg['id'][0, 300] : nil,
          'npcId' => msg['npcId'],
          'text' => msg['text'][0, MAX_TIMED_MESSAGE_TEXT],
          'remainingMs' => msg['remainingMs'].to_i.clamp(0, MAX_TIMED_MESSAGE_DELAY_MS),
          'phoneId' => msg['phoneId'].is_a?(String) ? msg['phoneId'][0, 100] : nil,
          'targetKnot' => msg['targetKnot'].is_a?(String) ? msg['targetKnot'][0, 200] : nil,
          'skipIfGlobal' => msg['skipIfGlobal'].is_a?(String) ? msg['skipIfGlobal'][0, 200] : nil,
          'holdWhileGlobal' => msg['holdWhileGlobal'].is_a?(String) ? msg['holdWhileGlobal'][0, 200] : nil,
          # sendTimedMessage.waitUntilIdle / maxWaitMs: kept so a reload does not turn a held text into an on-time one
          'deliverWhileTalking' => (true if msg['deliverWhileTalking'] == true),
          'waitUntilIdle' => (true if msg['waitUntilIdle'] == true),
          'maxWaitMs' => (msg['maxWaitMs'].to_i.clamp(1, MAX_TIMED_MESSAGE_DELAY_MS) if msg['waitUntilIdle'] == true && msg['maxWaitMs'].is_a?(Numeric))
        }.compact
      end

      delivered = Array(incoming['delivered'])
                    .select { |id| id.is_a?(String) && id.length <= 300 }
                    .uniq.first(MAX_TIMED_MESSAGES)

      # The client sends `held` only when it changed (state-sync.js timedHeldKeyOf): a body without it
      # keeps the stored rows, and an empty list clears them.
      stored = player_state['timedMessages']
      kept = stored.is_a?(Hash) && stored['held'].is_a?(Array) ? stored['held'] : []
      held = incoming.key?('held') ? sanitise_held_mappings(incoming['held']) : kept
      conversations = sanitise_pending_conversations(incoming['conversations'])
      player_state['timedMessages'] = { 'pending' => pending, 'delivered' => delivered }
      player_state['timedMessages']['held'] = held if held.any?
      player_state['timedMessages']['conversations'] = conversations if conversations.any?
    end

    # Timed conversations whose event has fired but which have not opened yet (npc-manager.js
    # exportTimedMessages): only an id and the time left. The client matches the id against the
    # conversations its scenario schedules, so nothing else from the save is trusted.
    def sanitise_pending_conversations(raw)
      return [] unless raw.is_a?(Array)

      raw.first(MAX_TIMED_MESSAGES).filter_map do |c|
        next unless c.is_a?(Hash)
        next unless c['id'].is_a?(String) && c['id'].present? && c['id'].length <= 300
        next unless c['remainingMs'].is_a?(Numeric) && c['remainingMs'].to_f.finite?

        { 'id' => c['id'], 'remainingMs' => c['remainingMs'].to_i.clamp(0, MAX_TIMED_MESSAGE_DELAY_MS) }
      end.uniq { |c| c['id'] }
    end

    MAX_HELD_MAPPINGS = 50
    MAX_HELD_EVENT_DATA_KEYS = 20
    MAX_HELD_AT_ELAPSED_MS = 7 * 24.hours.in_milliseconds
    HELD_GLOBAL_FORMAT = /\A[A-Za-z0-9_]{1,100}\z/

    # Event mappings held by holdWhileGlobal (npc-manager.js _holdForGlobal), so a reload while the
    # global is on keeps them. Each names its NPC's mapping by index; the client rebuilds the config
    # from the scenario and checks the pattern and global still match. eventData keeps flat scalars only.
    def sanitise_held_mappings(raw)
      return [] unless raw.is_a?(Array)

      raw.first(MAX_HELD_MAPPINGS).filter_map do |h|
        next unless h.is_a?(Hash)
        next unless h['npcId'].is_a?(String) && h['npcId'].present? && h['npcId'].length <= 100
        next unless h['eventPattern'].is_a?(String) && h['eventPattern'].present? && h['eventPattern'].length <= 200
        next unless h['handlerIndex'].is_a?(Integer) && h['handlerIndex'].between?(0, 10_000)
        next unless h['global'].is_a?(String) && h['global'].match?(HELD_GLOBAL_FORMAT)
        next unless h['heldAtElapsedMs'].is_a?(Numeric) && h['heldAtElapsedMs'].to_f.finite?

        {
          'npcId' => h['npcId'],
          'eventPattern' => h['eventPattern'],
          'handlerIndex' => h['handlerIndex'],
          'global' => h['global'],
          'heldAtElapsedMs' => h['heldAtElapsedMs'].to_i.clamp(0, MAX_HELD_AT_ELAPSED_MS),
          'eventData' => sanitise_held_event_data(h['eventData'])
        }
      end
    end

    def sanitise_held_event_data(raw)
      return {} unless raw.is_a?(Hash)

      raw.each_with_object({}) do |(k, v), out|
        break out if out.size >= MAX_HELD_EVENT_DATA_KEYS
        # Keys starting with "_" are engine flags (_endingConfirmed, ...): never kept from a client
        next unless k.is_a?(String) && k.present? && k.length <= 100 && !k.start_with?('_')

        ok = (v.is_a?(String) && v.length <= 200) || v == true || v == false ||
             (v.is_a?(Numeric) && v.to_f.finite?)
        out[k] = v if ok
      end
    end
    private :sanitise_held_mappings, :sanitise_held_event_data

    MAX_PHONE_STATE_BYTES = 512.kilobytes
    MAX_PHONE_HISTORY_MESSAGES = 150
    MAX_PHONE_MESSAGE_TEXT = 4000
    MAX_PHONE_STORY_STATE_BYTES = 60.kilobytes
    PHONE_MESSAGE_KEYS = %w[type text timestamp gameTime read isBark timed preloaded deliveryTags callEvent callKnot callAttempt].freeze
    # callKnot: the call knot a call-recorded row came from (a replay finds its earlier copy). Knot-name characters only
    PHONE_CALL_KNOT_FORMAT = /\A[A-Za-z0-9_.]{1,64}\z/
    # callAttempt: the ringer's id of the call that wrote the row (call-12), so a replay replaces only that attempt's rows
    PHONE_CALL_ATTEMPT_FORMAT = /\A[A-Za-z0-9_-]{1,32}\z/
    # A saved callback's `attempts`: the ids of the cut calls a replay replaces (the ringer keeps 8, ATTEMPTS_KEPT)
    MAX_PHONE_CALL_ATTEMPTS = 8
    # A slot's `cutAttempts`: per knot, the ids of calls cut short that an authored Call replays (the ringer's CUT_KNOTS_MAX)
    MAX_PHONE_CUT_KNOTS = 4
    PHONE_DELIVERY_TAG_MAX = 300
    PHONE_DELIVERY_TAGS_MAX = 5

    # Calls in the phone state (phone calls plan 4.1, slice A4). Row texts are fixed by the engine,
    # so a `type: "call"` row is kept only when its text has this plain shape.
    PHONE_CALL_EVENTS = %w[missed incoming outgoing no_answer voicemail].freeze
    PHONE_CALL_ROW_TEXT = /\A[A-Za-z0-9 ,:]{1,60}\z/
    PHONE_CALL_STATES = %w[queued ringing held connected missed].freeze
    PHONE_CALL_ON_MISSED = %w[callback voicemail].freeze
    PHONE_CALL_KNOT = /\A[A-Za-z0-9_.]{1,200}\z/
    PHONE_CALL_LABEL_MAX = 100
    PHONE_CALL_BOOLEANS = %w[disableClose resume withheld untilAnswered opening once fresh].freeze
    MAX_PHONE_QUEUED_ONCE = 8
    MAX_PHONE_CALLBACK_MORE = 7
    PHONE_CALL_GLOBAL_NAME = /\A[A-Za-z0-9_]{1,100}\z/
    PHONE_CALL_CONTROL = /[\u0000-\u001F\u007F]/
    MAX_PHONE_FORCED_CALLS = 10
    MAX_PHONE_VOICEMAILS = 10
    MAX_PHONE_CALL_GLOBALS = 10
    # ringCondition: the ring's `ringWhile` string, kept as text for the client's safe condition evaluator.
    # It is never rendered, so the display-string rule against angle brackets does not apply and the comparison
    # grammar (< > <= >=) is allowed. No backslash or control character. Keep in step with RING_CONDITION_FORMAT
    # and RING_CONDITION_MAX in phone-ringer.js, which refuses to save a longer or odder condition as queued.
    PHONE_CALL_CONDITION_MAX = 400
    PHONE_CALL_CONDITION_FORMAT = /\A[A-Za-z0-9_$.!&|=<>'" ()-]+\z/
    MAX_PHONE_ANSWER_SECONDS = 3600
    # Per-field caps inside sanitize_phone_state_entry, in code points.
    MAX_PHONE_TYPE_CHARS = 20
    MAX_PHONE_STORY_PATH_CHARS = 300
    MAX_PHONE_KNOT_CHARS = 200
    MAX_PHONE_DEFERRED_TAG_CHARS = 300
    MAX_PHONE_DEFERRED_TAGS = 100
    MAX_PHONE_SCALAR_KEY_CHARS = 100

    MAX_PHONE_CONTACTS = 64
    MAX_PHONE_SEQ = 1_000_000
    PHONE_FIELD_KEYS = %w[storyState storyPath currentKnot lastEnteredKnot preloadedKnot
                          deferredTags deferredGlobals deferredGlobalsBase pendingCall].freeze

    # Merge the client's phone threads, one entry per phone contact. An entry with a
    # `history` key is the whole form and replaces the saved one: the texts (with read
    # state), the ink story position, and a preload's deferred tags/globals. An entry with
    # an Integer `seq` and no `history` is a delta: the rows appended since the cursor the
    # server last stated, read marks and the fields that changed (PHONE_STATE_DELTA_SYNC
    # plan 3.4). A delta that does not fit changes nothing for its contact and is listed
    # for a resync. Held only in memory before, so a reload emptied every thread, dropped
    # contacts listed only by their thread, and replayed intros. Does not save!; the
    # caller does.
    #
    # Returns true (saved), false (over the size cap; the caller reports notSaved) or nil
    # (not a Hash). The cursors to state and the contacts to resync are left in
    # phone_sync_result.
    def merge_phone_state!(incoming)
      @phone_sync_result = { seq: {}, resync: [] }
      @phone_refused = []
      return unless incoming.is_a?(Hash)

      merged = (player_state['phoneState'] || {}).dup
      cursors = {}
      resync = []
      incoming.first(MAX_PHONE_CONTACTS).each do |npc_id, entry|
        next unless npc_id.is_a?(String) && npc_id.length <= 100 && entry.is_a?(Hash)

        room = merged.key?(npc_id) || merged.size < MAX_PHONE_CONTACTS
        if entry.key?('history')
          clean = sanitize_phone_state_entry(entry)
          if clean
            unless room
              log_phone_contact_refused(npc_id)
              next
            end

            merged[npc_id] = clean
            cursors[npc_id] = clean['history'].length
          elsif entry.key?('pendingCall') && entry['pendingCall'].nil?
            # A contact with no thread or story whose call slot was cleared: the client has
            # no entry left to send, so it sends this marker and the saved slot goes (A4 R1 m2)
            merged.delete(npc_id)
          end
        elsif entry['seq'].is_a?(Integer)
          outcome = merge_phone_delta_entry(npc_id, merged[npc_id], entry, room)
          if outcome.nil?
            resync << npc_id
          elsif outcome[0]
            merged[npc_id] = outcome[0]
            cursors[npc_id] = outcome[1]
          else
            merged.delete(npc_id)
          end
        end
      end

      log_phone_contacts_refused
      if merged.to_json.bytesize > MAX_PHONE_STATE_BYTES
        Rails.logger.warn "[BreakEscape] phoneState over #{MAX_PHONE_STATE_BYTES} bytes; update not saved"
        return false # the caller reports it as notSaved, so the client resends
      end

      # The server-only cursor map: written only where it differs from what phone_seq_for gives
      # for the stored entry, and cut to the stored contacts, so it never grows past one integer
      # per contact and a pure duplicate never dirties player_state.
      old_map = player_state['phoneSeq'].is_a?(Hash) ? player_state['phoneSeq'] : {}
      new_map = old_map.select { |id, value| merged.key?(id) && value.is_a?(Integer) }
      cursors.each do |id, cursor|
        new_map[id] = cursor if cursor != phone_seq_for(id, merged[id])
      end
      player_state['phoneState'] = merged
      if new_map != old_map
        new_map.empty? ? player_state.delete('phoneSeq') : player_state['phoneSeq'] = new_map
      end
      @phone_sync_result = { seq: cursors, resync: resync }
      true
    end

    # What the last merge_phone_state! call accepted and refused: { seq: { id => cursor }, resync: [id] }.
    # Empty when the method was not called in this request, was given a non-Hash or went over the cap.
    def phone_sync_result
      @phone_sync_result || { seq: {}, resync: [] }
    end

    # The cursor of one stored phone contact: rows the server has consumed for it. The stored
    # value when it is an Integer no smaller than the stored history length, otherwise the history
    # length (so every save made before cursors existed, and a value an older build left behind,
    # read as "the whole stored thread").
    def phone_seq_for(id, entry)
      length = entry.is_a?(Hash) && entry['history'].is_a?(Array) ? entry['history'].length : 0
      map = player_state['phoneSeq']
      value = map.is_a?(Hash) ? map[id] : nil
      value.is_a?(Integer) && value >= length ? value : length
    end

    # { contactId => cursor } for every stored phone contact, as the bootstrap states it.
    def phone_seq_map
      phone = player_state['phoneState']
      return {} unless phone.is_a?(Hash)

      phone.each_with_object({}) do |(id, entry), out|
        out[id] = phone_seq_for(id, entry) if entry.is_a?(Hash)
      end
    end

    # One delta entry applied to a stored thread (nil when the contact is not stored).
    # Returns nil to refuse (nothing changes for the contact), otherwise [clean_entry_or_nil,
    # cursor]; a nil entry means the rebuilt thread is empty and the contact goes.
    def merge_phone_delta_entry(npc_id, stored, delta, room)
      seq = delta['seq']
      return nil if seq.negative? || seq > MAX_PHONE_SEQ

      stored = nil unless stored.is_a?(Hash) # corrupt stored state counts as not stored

      add = delta.key?('add') ? delta['add'] : []
      return nil unless add.is_a?(Array) && add.length <= MAX_PHONE_HISTORY_MESSAGES
      if stored.nil? && !room
        log_phone_contact_refused(npc_id)
        return nil
      end

      history = stored && stored['history'].is_a?(Array) ? stored['history'] : []
      cursor = stored ? phone_seq_for(npc_id, stored) : 0
      return nil if seq > cursor # a gap: the server is missing rows the page believes it has

      skip = cursor - seq
      return nil if skip > add.length # the server holds rows this page never sent

      first_pos = cursor - history.length # position of history[0] (tail alignment)
      if seq.positive? && seq - 1 >= first_pos
        return nil unless phone_fingerprint_matches?(delta['after'], history[seq - 1 - first_pos])
      end

      read_overlap = []
      skip.times do |i|
        idx = seq + i - first_pos
        next if idx.negative?

        row = add[i]
        return nil unless row.is_a?(Hash) && phone_overlap_row_matches?(row, history[idx])

        read_overlap << idx if row['read'] == true
      end

      rebuilt = stored ? stored.except('history').deep_dup : {}
      rows = rebuilt['history'] = history.deep_dup
      read_overlap.each { |idx| rows[idx]['read'] = true if rows[idx].is_a?(Hash) }
      if delta['read'].is_a?(Array)
        delta['read'].first(MAX_PHONE_HISTORY_MESSAGES).each do |pos|
          next unless pos.is_a?(Integer)

          idx = pos - first_pos
          rows[idx]['read'] = true if idx >= 0 && idx < rows.length && rows[idx].is_a?(Hash)
        end
      end
      rows.concat(add.drop(skip))
      PHONE_FIELD_KEYS.each do |key|
        next unless delta.key?(key)

        if delta[key].nil?
          rebuilt.delete(key)
        else
          rebuilt[key] = delta[key]
        end
      end

      [sanitize_phone_state_entry(rebuilt), seq + add.length]
    end
    private :merge_phone_delta_entry

    # The 65th contact is ignored, not an error. The loop notes each refusal and the request
    # writes one counted line afterwards, so a forged body cannot write 64 lines per sync.
    def log_phone_contact_refused(npc_id)
      @phone_refused << npc_id
    end
    private :log_phone_contact_refused

    # The first refused id is cut to 40 characters and dumped (ASCII only), never echoed raw.
    def log_phone_contacts_refused
      return if @phone_refused.blank?

      Rails.logger.warn "[BreakEscape] phoneState: over #{MAX_PHONE_CONTACTS} contacts; " \
                        "#{@phone_refused.length} new contacts ignored, first #{@phone_refused.first[0, 40].dump}"
    end
    private :log_phone_contacts_refused

    # `after` is [type, timestamp, text length] of the stored row just before the cursor. The
    # timestamp is always a number: 0 when the row has none (a JSON null would be stripped from
    # the array by the request parser, leaving two elements).
    def phone_fingerprint_matches?(after, row)
      return false unless row.is_a?(Hash) && after.is_a?(Array) && after.length == 3
      return false unless after[0].is_a?(String) && after[1].is_a?(Numeric) && after[2].is_a?(Integer)

      row['type'] == after[0] && (row['timestamp'] || 0) == after[1] && row['text'].to_s.length == after[2]
    end
    private :phone_fingerprint_matches?

    # An overlap row the page resends must be the row the server holds at that position.
    def phone_overlap_row_matches?(incoming, row)
      return false unless row.is_a?(Hash) && incoming['text'].is_a?(String)

      stamp = incoming['timestamp'].is_a?(Numeric) ? incoming['timestamp'] : nil
      incoming['type'] == row['type'] && incoming['text'][0, MAX_PHONE_MESSAGE_TEXT] == row['text'] && stamp == row['timestamp']
    end
    private :phone_overlap_row_matches?

    # A preloaded call opening's #delivery: tags, kept so the first open speaks the
    # line with its note after a reload. Untrusted text: plain strings only, capped,
    # no control characters. Never rendered; it only reaches the TTS prompt, which
    # TtsService cleans again.
    def clean_phone_delivery_tags(value)
      return nil unless value.is_a?(Array)

      tags = value.select do |t|
        t.is_a?(String) && t.length <= PHONE_DELIVERY_TAG_MAX && !t.match?(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/)
      end.first(PHONE_DELIVERY_TAGS_MAX)
      tags.empty? ? nil : tags
    end

    def sanitize_phone_state_entry(entry)
      history = Array(entry['history']).last(MAX_PHONE_HISTORY_MESSAGES).filter_map do |msg|
        next unless msg.is_a?(Hash) && msg['type'].is_a?(String) && msg['text'].is_a?(String)
        next if msg['text'].empty?
        next if msg['type'].length > MAX_PHONE_TYPE_CHARS # a typeless line would not draw
        # Call rows are fixed engine text: plain shape only
        next if msg['type'] == 'call' && !msg['text'].match?(PHONE_CALL_ROW_TEXT)

        kept = msg.to_h.slice(*PHONE_MESSAGE_KEYS).select do |key, value|
          case key
          when 'deliveryTags' then false # cleaned below
          when 'type' then value.length <= MAX_PHONE_TYPE_CHARS # always true: the `next` above already refused a longer type (A4 R1 n1)
          when 'callEvent' then value.is_a?(String) && PHONE_CALL_EVENTS.include?(value)
          when 'callKnot' then value.is_a?(String) && value.match?(PHONE_CALL_KNOT_FORMAT)
          when 'callAttempt' then value.is_a?(String) && value.match?(PHONE_CALL_ATTEMPT_FORMAT)
          when 'text' then true
          # gameTime: elapsed game ms when the text arrived (the time its bubble shows)
          when 'timestamp', 'gameTime' then value.is_a?(Numeric)
          else value == true || value == false
          end
        end.merge('text' => msg['text'][0, MAX_PHONE_MESSAGE_TEXT])
        delivery_tags = clean_phone_delivery_tags(msg['deliveryTags'])
        delivery_tags ? kept.merge('deliveryTags' => delivery_tags) : kept
      end

      clean = { 'history' => history }
      # Round-2 pick 13: the thread lost its oldest rows to the 150-row cap (now, or an earlier
      # save that a delta appends to). The phone shows one line for it. Only `true` is kept.
      clean['pruned'] = true if history.any? && (entry['pruned'] == true || Array(entry['history']).length > MAX_PHONE_HISTORY_MESSAGES)
      pending_call = clean_phone_pending_call(entry['pendingCall'])
      clean['pendingCall'] = pending_call if pending_call
      story_state = entry['storyState']
      if story_state.is_a?(String) && story_state.bytesize <= MAX_PHONE_STORY_STATE_BYTES
        clean['storyState'] = story_state
        clean['storyPath'] = entry['storyPath'] if entry['storyPath'].is_a?(String) && entry['storyPath'].length <= MAX_PHONE_STORY_PATH_CHARS
      end
      %w[currentKnot lastEnteredKnot preloadedKnot].each do |key|
        clean[key] = entry[key] if entry[key].is_a?(String) && entry[key].length <= MAX_PHONE_KNOT_CHARS
      end
      tags = Array(entry['deferredTags']).select { |t| t.is_a?(String) && t.length <= MAX_PHONE_DEFERRED_TAG_CHARS }.first(MAX_PHONE_DEFERRED_TAGS)
      clean['deferredTags'] = tags if tags.any?
      scalar_map = lambda do |hash|
        hash.to_h.select do |k, v|
          k.is_a?(String) && k.length <= MAX_PHONE_SCALAR_KEY_CHARS &&
            (v.is_a?(String) || v.is_a?(Numeric) || v == true || v == false || v.nil?)
        end
      end
      if entry['deferredGlobals'].is_a?(Hash)
        globals = scalar_map.call(entry['deferredGlobals'])
        clean['deferredGlobals'] = globals if globals.any?
        # Each deferred global's value at preload time: the client applies the
        # deferred value on first open only if the global still holds it
        if globals.any? && entry['deferredGlobalsBase'].is_a?(Hash)
          base = scalar_map.call(entry['deferredGlobalsBase']).select { |k, _| globals.key?(k) }
          clean['deferredGlobalsBase'] = base if base.any?
        end
      end

      return nil if history.empty? && !clean.key?('storyState') && !clean.key?('pendingCall')

      clean
    end

    # The saved call slot of one contact: { forced: [record], live: record, voicemails: [{ knot, withheld }], callback: record } (A2a notes), or the
    # older single record. Untrusted: Hashes, plain strings, small numbers, nothing else.
    def clean_phone_pending_call(value)
      return nil unless value.is_a?(Hash)

      unless %w[forced live voicemails callback queuedOnce callbackMore cutAttempts].any? { |k| value.key?(k) }
        return clean_phone_call_record(value)
      end

      out = {}
      if value['forced'].is_a?(Array)
        forced = value['forced'].first(MAX_PHONE_FORCED_CALLS * 4).filter_map { |r| clean_phone_call_record(r) }.first(MAX_PHONE_FORCED_CALLS)
        out['forced'] = forced if forced.any?
      end
      live = clean_phone_call_record(value['live'])
      out['live'] = live if live
      # Held voicemails, in arrival order (A6 R2 M1), and a callback kept beside a live record or a voicemail
      if value['voicemails'].is_a?(Array)
        vms = value['voicemails'].first(MAX_PHONE_VOICEMAILS * 4).filter_map { |r| clean_phone_voicemail(r) }.first(MAX_PHONE_VOICEMAILS)
        out['voicemails'] = vms if vms.any?
      end
      callback = clean_phone_call_record(value['callback'])
      out['callback'] = callback if callback
      # Other once or never-rung offers waiting behind the live one, and the later once callbacks (R3/R4)
      if value['queuedOnce'].is_a?(Array)
        queued = value['queuedOnce'].first(MAX_PHONE_QUEUED_ONCE * 4).filter_map { |r| clean_phone_call_record(r) }.first(MAX_PHONE_QUEUED_ONCE)
        out['queuedOnce'] = queued if queued.any?
      end
      if value['callbackMore'].is_a?(Array)
        more = value['callbackMore'].first(MAX_PHONE_CALLBACK_MORE * 4).filter_map { |r| clean_phone_call_record(r) }
                                    .first(MAX_PHONE_CALLBACK_MORE)
        out['callbackMore'] = more if more.any?
      end
      if value['cutAttempts'].is_a?(Array)
        cuts = value['cutAttempts'].first(MAX_PHONE_CUT_KNOTS * 4).filter_map { |r| clean_phone_cut_attempts(r) }
                                   .uniq { |r| r['knot'] }.first(MAX_PHONE_CUT_KNOTS)
        out['cutAttempts'] = cuts if cuts.any?
      end
      out.empty? ? nil : out
    end

    # One knot's cut attempts: { knot, attempts }. Nothing else is kept; no ids, no entry.
    def clean_phone_cut_attempts(rec)
      return nil unless rec.is_a?(Hash) && rec['attempts'].is_a?(Array)

      knot = rec['knot']
      return nil unless knot.is_a?(String) && knot.match?(PHONE_CALL_KNOT)

      attempts = clean_phone_attempt_ids(rec['attempts'])
      attempts.any? ? { 'knot' => knot, 'attempts' => attempts } : nil
    end

    # Call ids (call-<nonce>-<n>): strings of the id shape, each once, the latest MAX_PHONE_CALL_ATTEMPTS
    def clean_phone_attempt_ids(list)
      list.first(MAX_PHONE_CALL_ATTEMPTS * 4)
          .select { |a| a.is_a?(String) && a.match?(PHONE_CALL_ATTEMPT_FORMAT) }.uniq.last(MAX_PHONE_CALL_ATTEMPTS)
    end

    # One held voicemail: { knot, withheld }. Nothing else is kept.
    def clean_phone_voicemail(rec)
      return nil unless rec.is_a?(Hash)

      knot = rec['knot']
      return nil unless knot.is_a?(String) && knot.match?(PHONE_CALL_KNOT)

      out = { 'knot' => knot }
      out['withheld'] = rec['withheld'] if rec['withheld'] == true || rec['withheld'] == false
      out
    end

    def clean_phone_call_record(rec)
      return nil unless rec.is_a?(Hash)

      knot = rec['knot']
      return nil unless knot.is_a?(String) && knot.match?(PHONE_CALL_KNOT)

      out = { 'knot' => knot }
      vm = rec['voicemailKnot']
      out['voicemailKnot'] = vm if vm.is_a?(String) && vm.match?(PHONE_CALL_KNOT)
      out['state'] = rec['state'] if PHONE_CALL_STATES.include?(rec['state'])
      out['onMissed'] = rec['onMissed'] if PHONE_CALL_ON_MISSED.include?(rec['onMissed'])
      PHONE_CALL_BOOLEANS.each { |k| out[k] = rec[k] if rec[k] == true || rec[k] == false }
      if rec['answerSeconds'].is_a?(Numeric) && rec['answerSeconds'].finite?
        out['answerSeconds'] = rec['answerSeconds'].to_i.clamp(0, MAX_PHONE_ANSWER_SECONDS)
      end
      if rec['attempts'].is_a?(Array)
        attempts = clean_phone_attempt_ids(rec['attempts'])
        out['attempts'] = attempts if attempts.any?
      end
      label = rec['callLabel']
      # The engine draws it as text, but nothing markup-like belongs in a caption
      if label.is_a?(String) && !label.empty? && label.length <= PHONE_CALL_LABEL_MAX &&
         !label.match?(PHONE_CALL_CONTROL) && !label.match?(/[<>]/)
        out['callLabel'] = label
      end
      globals = rec['setGlobalOnStart']
      if globals.is_a?(Hash)
        kept = globals.first(MAX_PHONE_CALL_GLOBALS * 4).select do |k, v|
          k.is_a?(String) && k.match?(PHONE_CALL_GLOBAL_NAME) &&
            (v == true || v == false || v.is_a?(Numeric) ||
             (v.is_a?(String) && v.length <= 200 && !v.match?(PHONE_CALL_CONTROL) && !v.match?(/[<>]/)))
        end.first(MAX_PHONE_CALL_GLOBALS).to_h
        out['setGlobalOnStart'] = kept if kept.any?
      end
      cond = rec['ringCondition']
      if cond.is_a?(String) && cond.length.between?(1, PHONE_CALL_CONDITION_MAX) && cond.match?(PHONE_CALL_CONDITION_FORMAT)
        out['ringCondition'] = cond
      end
      restore = clean_phone_ring_restore(rec['ringSetGlobalRestore'])
      out['ringSetGlobalRestore'] = restore if restore
      out
    end

    # { name: { wrote, prev } }: the globals a ring wrote, put back if it is dropped quietly after a reload
    def clean_phone_ring_restore(map)
      return nil unless map.is_a?(Hash)

      scalar = lambda do |v|
        v == true || v == false || v.is_a?(Numeric) ||
          (v.is_a?(String) && v.length <= 200 && !v.match?(PHONE_CALL_CONTROL) && !v.match?(/[<>]/))
      end
      kept = {}
      map.first(MAX_PHONE_CALL_GLOBALS * 4).each do |k, v|
        next unless k.is_a?(String) && k.match?(PHONE_CALL_GLOBAL_NAME) && v.is_a?(Hash)
        next unless scalar.call(v['wrote']) && (v['prev'].nil? || scalar.call(v['prev']))

        kept[k] = { 'wrote' => v['wrote'], 'prev' => v['prev'] }
        break if kept.length >= MAX_PHONE_CALL_GLOBALS
      end
      kept.empty? ? nil : kept
    end

    # mailState: the social-engineering mail client's saved state (00 §10a,
    # 01 "Persisted mail"). Its own caps, not the phone's.
    MAX_MAIL_STATE_BYTES = 1.megabyte
    MAX_MAIL_MESSAGES_PER_MAILBOX = 200
    MAX_MAIL_BODY_CHARS = 4000
    MAX_MAIL_JOBS = 50
    MAX_MAIL_MAILBOXES = 20
    MAX_MAIL_THREADS = 200
    MAX_MAIL_DRAFTS = 20
    MAX_MAIL_METRICS = 200
    MAX_MAIL_THREAD_POSITION_BYTES = 60.kilobytes
    MAX_MAIL_STRING = 1000
    MAX_MAIL_ID_LENGTH = 300
    MAX_MAIL_JSON_DEPTH = 6
    MAX_MAIL_JSON_ENTRIES = 200
    MAIL_STATE_KEYS = %w[mailboxes jobs threads drafts metrics].freeze
    MAIL_MESSAGE_KEYS = %w[
      id thread mailbox folder fromAccount from to targetId subject templates slots body
      attachment link landed tells time gameTime read kind seeded links attachments highlights
      pendingMessage hiddenText hiddenTextLabel forwardOf
    ].freeze
    MAIL_JOB_KINDS = %w[ink text seed].freeze
    MAIL_JOB_STRING_KEYS = %w[character npcId accountId msgId knot targetId messageId mailbox global outcomeGlobal thread inReplyTo].freeze
    # Ink-email jobs (plain: true) and their restart flags; without these a job restored
    # after a reload would lose its thread key and where it resumes.
    MAIL_JOB_BOOL_KEYS = %w[plain afterSend chaser loadPosition].freeze
    MAIL_DRAFT_KEYS = %w[to subject templates slots attachment link targetId headerFrom contactId freeText].freeze
    MAIL_METRIC_COUNTS = %w[sent failed landed].freeze
    # Per-field caps and value sets inside the mail sanitisers, in code points
    # except the key/mode lists. Named so the client mirror and the constants
    # test read the same values (SYNC_DELTAS_PLAN 2.1).
    MAIL_BODY_KEYS = %w[body hiddenText hiddenTextLabel].freeze
    MAIL_FOLDERS = %w[inbox sent].freeze
    MAX_MAIL_TELL_CHARS = 100
    MAX_MAIL_TELLS = 50
    MAX_MAIL_JSON_KEY_CHARS = 100
    MAX_MAIL_BOX_ID_CHARS = 100
    MAX_MAIL_THREAD_KEY_CHARS = 200
    MAX_MAIL_THREAD_CHOICES = 20
    MAIL_EXPECT_MODES = %w[choices compose waiting].freeze
    MAX_MAIL_EXPECT_TARGET_CHARS = 100
    MAX_MAIL_EXPECT_OPTIONS = 10
    MAX_MAIL_DRAFT_ACCOUNT_CHARS = 100

    # Merge the mail client's keyed section (00 §10a "Persistence"). Keys:
    #   mailboxes.<box>.<msgId>  one message, upserted by id into the mailbox
    #                            (appended when new); null removes it. A seeded
    #                            message comes as a stub { id, seeded, read, gameTime }.
    #   threads.<key>            one thread's position; null removes it.
    #   jobs, drafts, metrics    replaced whole; null removes it.
    # Mailbox ids hold no dot (validator), so the key splits on the first dot
    # after the prefix; a message id may hold dots. A whole mailbox or a whole
    # threads key is not accepted. A mailbox over its message cap, or the section
    # over MAX_MAIL_STATE_BYTES, is trimmed: oldest read replies, then oldest
    # sent records. Seeded stubs, unread mail and pending jobs are never dropped:
    # if trimming is not enough, or a count cap is passed, the update is not
    # saved and the previous state stands (a reply and the job that produced it
    # change together, so one is never kept without the other). Returns true
    # when saved, false when refused (the caller reports it as notSaved), nil
    # when nothing usable came. Does not save!; the caller does.
    #
    # When a save does trim read mail to fit the byte cap, the dropped message
    # keys are left in #mail_trimmed_keys so the controller can report them
    # (P1-D): the client still holds that mail as confirmed, so without the
    # report it would vanish on the next reload without the client knowing.
    def merge_mail_state!(incoming)
      @mail_trimmed_keys = []
      return nil unless incoming.is_a?(Hash)

      updates = mail_state_updates(incoming)
      return nil if updates.empty?

      merged = (player_state['mailState'] || {}).deep_dup
      updates.each do |path, value|
        if path.is_a?(Array) && path[0] == 'mailboxes'
          _, box_id, msg_id = path
          boxes = merged['mailboxes'] ||= {}
          box = boxes[box_id] ||= { 'messages' => [] }
          box['messages'] = Array(box['messages'])
          index = box['messages'].index { |m| m.is_a?(Hash) && m['id'] == msg_id }
          if value.nil?
            box['messages'].delete_at(index) if index
          elsif index
            box['messages'][index] = value
          else
            box['messages'] << value
          end
          boxes.delete(box_id) if box['messages'].empty?
        elsif path.is_a?(Array) # ['threads', key]
          threads = merged['threads'] ||= {}
          if value.nil?
            threads.delete(path[1])
          else
            threads[path[1]] = value
          end
          merged.delete('threads') if threads.empty?
        elsif value.nil?
          merged.delete(path)
        else
          merged[path] = value
        end
      end
      merged.delete('mailboxes') if merged['mailboxes'] == {}

      dropped = []
      refusal = mail_state_refusal(merged, updates, dropped)
      if refusal
        Rails.logger.warn "[BreakEscape] mailState #{refusal}; update not saved"
        return false
      end

      player_state['mailState'] = merged
      @mail_trimmed_keys = dropped
      true
    end

    # Message keys (mailboxes.<box>.<msgId>) the last merge_mail_state! trimmed
    # to fit the caps while still saving (P1-D). Empty after a refusal (nothing
    # was saved) or when nothing was trimmed.
    def mail_trimmed_keys
      @mail_trimmed_keys || []
    end

    private

    # Incoming keys sanitised, as { 'jobs' => [...], ['mailboxes', box, msgId] => {...},
    # ['threads', key] => {...}, ... }. A key whose value cannot be sanitised is
    # left out (the saved one stands).
    def mail_state_updates(incoming)
      updates = {}
      incoming.each do |key, value|
        key = key.to_s
        if key.start_with?('mailboxes.')
          box_id, msg_id = key.delete_prefix('mailboxes.').split('.', 2)
          next unless mail_box_id?(box_id) && mail_id?(msg_id)

          if value.nil?
            updates[['mailboxes', box_id, msg_id]] = nil
          else
            clean = sanitize_mail_message(value.is_a?(Hash) ? value.merge('id' => msg_id) : value)
            updates[['mailboxes', box_id, msg_id]] = clean if clean
          end
        elsif key.start_with?('threads.')
          thread_key = key.delete_prefix('threads.')
          next unless thread_key.present? && thread_key.length <= MAX_MAIL_THREAD_KEY_CHARS

          if value.nil?
            updates[['threads', thread_key]] = nil
          else
            clean = sanitize_mail_threads(thread_key => value)&.dig(thread_key)
            updates[['threads', thread_key]] = clean if clean
          end
        elsif %w[jobs drafts metrics].include?(key)
          if value.nil?
            updates[key] = nil
          else
            clean = send("sanitize_mail_#{key}", value)
            updates[key] = clean unless clean.nil?
          end
        end
      end
      updates
    end

    # Why the merged section cannot be saved, or nil. Trims messages first,
    # recording the keys it drops in `dropped` (mailboxes.<box>.<msgId>) so the
    # caller can tell the client what a successful save shed (P1-D). On a
    # refusal nothing is saved, so the caller ignores anything collected here.
    def mail_state_refusal(merged, updates, dropped)
      boxes = merged['mailboxes'] || {}
      return "has #{boxes.size} mailboxes (cap #{MAX_MAIL_MAILBOXES})" if boxes.size > MAX_MAIL_MAILBOXES
      return "has #{merged['jobs'].size} jobs (cap #{MAX_MAIL_JOBS})" if Array(merged['jobs']).size > MAX_MAIL_JOBS
      return "has #{merged['threads'].size} threads (cap #{MAX_MAIL_THREADS})" if merged['threads'].to_h.size > MAX_MAIL_THREADS
      return "has #{merged['drafts'].size} drafts (cap #{MAX_MAIL_DRAFTS})" if merged['drafts'].to_h.size > MAX_MAIL_DRAFTS
      return "has #{merged['metrics'].size} metrics (cap #{MAX_MAIL_METRICS})" if merged['metrics'].to_h.size > MAX_MAIL_METRICS

      updates.each_key.filter_map { |path| path[1] if path.is_a?(Array) && path[0] == 'mailboxes' }.uniq.each do |box_id|
        box = boxes[box_id]
        next unless box

        trim_mail_messages!([[box_id, box]], dropped) { box['messages'].size <= MAX_MAIL_MESSAGES_PER_MAILBOX }
        if box['messages'].size > MAX_MAIL_MESSAGES_PER_MAILBOX
          return "mailbox #{box_id} holds more than #{MAX_MAIL_MESSAGES_PER_MAILBOX} unread or seeded messages"
        end
      end

      bytes = merged.to_json.bytesize
      if bytes > MAX_MAIL_STATE_BYTES
        trim_mail_messages!(boxes.to_a, dropped) do |msg|
          bytes -= msg.to_json.bytesize + 1 if msg
          bytes <= MAX_MAIL_STATE_BYTES
        end
        bytes = merged.to_json.bytesize
        return "over #{MAX_MAIL_STATE_BYTES} bytes after trimming" if bytes > MAX_MAIL_STATE_BYTES
      end
      nil
    end

    # Drop messages from the given mailboxes, in trim order, until the block
    # (called with the message just dropped, or nil before the first) is true.
    # `box_pairs` is [[box_id, box], ...]; each dropped message's key
    # (mailboxes.<box_id>.<msgId>) is pushed onto `dropped`. Order: read inbox
    # replies, then sent records; oldest first within each (gameTime, then
    # position). Seeded stubs and unread inbox mail are kept: a dropped stub
    # would bring its message back unread on reload, and a stub is about 60 bytes.
    def trim_mail_messages!(box_pairs, dropped)
      return if yield(nil)

      candidates = []
      box_pairs.each_with_index do |(box_id, box), box_index|
        box['messages'].each_with_index do |msg, index|
          next if msg['seeded'] == true

          tier = if msg['folder'] == 'sent' then 1
          elsif msg['read'] != true then next
          else 0
          end
          time = msg['gameTime'].is_a?(Numeric) ? msg['gameTime'] : -1
          candidates << [[tier, time, box_index, index], box_id, box, msg]
        end
      end

      candidates.sort_by(&:first).each do |_, box_id, box, msg|
        box['messages'].delete_at(box['messages'].index { |m| m.equal?(msg) })
        if msg['id']
          dropped << "mailboxes.#{box_id}.#{msg['id']}"
        else
          # Every saved record carries an id (sanitize_mail_message requires one,
          # and the client keys by it), so this should not happen. If it does, the
          # drop has no key to report, and the client would hold the message as
          # confirmed and lose it on the next reload. Log it rather than drop it
          # in silence (P1-D reporting; IMPL_REVIEW_MECHANICS minor 2).
          Rails.logger.warn "[BreakEscape] trimmed a mail message with no id in mailbox #{box_id}; drop not reported to the client"
        end
        break if yield(msg)
      end
    end

    def sanitize_mail_message(msg)
      return nil unless msg.is_a?(Hash) && mail_id?(msg['id'])

      MAIL_MESSAGE_KEYS.each_with_object({}) do |key, clean|
        next unless msg.key?(key)

        value = msg[key]
        case key
        when *MAIL_BODY_KEYS
          clean[key] = value[0, MAX_MAIL_BODY_CHARS] if value.is_a?(String)
        when 'folder'
          clean[key] = value if MAIL_FOLDERS.include?(value)
        when 'gameTime'
          clean[key] = value if value.is_a?(Numeric)
        when 'read', 'seeded'
          clean[key] = value if [true, false].include?(value)
        when 'landed'
          clean[key] = value if [true, false, nil].include?(value)
        when 'tells'
          clean[key] = value.select { |t| t.is_a?(String) && t.length <= MAX_MAIL_TELL_CHARS }.first(MAX_MAIL_TELLS) if value.is_a?(Array)
        else
          clean[key] = sanitize_mail_json(value)
        end
      end
    end

    def sanitize_mail_jobs(value)
      return nil unless value.is_a?(Array)

      value.filter_map do |job|
        next unless job.is_a?(Hash) && mail_id?(job['jobId']) && MAIL_JOB_KINDS.include?(job['kind'])

        clean = { 'jobId' => job['jobId'], 'kind' => job['kind'] }
        MAIL_JOB_STRING_KEYS.each do |key|
          clean[key] = job[key] if job[key].is_a?(String) && job[key].length <= MAX_MAIL_ID_LENGTH
        end
        MAIL_JOB_BOOL_KEYS.each { |key| clean[key] = job[key] if [true, false].include?(job[key]) }
        clean['outcomeGlobal'] = nil if job.key?('outcomeGlobal') && job['outcomeGlobal'].nil?
        clean['remainingMs'] = job['remainingMs'].to_i.clamp(0, MAX_TIMED_MESSAGE_DELAY_MS) if job['remainingMs'].is_a?(Numeric)
        clean['choice'] = job['choice'].to_i if job['choice'].is_a?(Numeric)
        clean['text'] = job['text'][0, MAX_MAIL_BODY_CHARS] if job['text'].is_a?(String)
        clean['vars'] = sanitize_mail_json(job['vars']) if job['vars'].is_a?(Hash)
        clean
      end
    end

    def sanitize_mail_threads(value)
      return nil unless value.is_a?(Hash)

      value.each_with_object({}) do |(key, thread), clean|
        next unless key.is_a?(String) && key.length <= MAX_MAIL_THREAD_KEY_CHARS && thread.is_a?(Hash)

        entry = {}
        position = thread['position']
        if (position.is_a?(String) || position.is_a?(Hash)) &&
           (position.is_a?(String) ? position.bytesize : position.to_json.bytesize) <= MAX_MAIL_THREAD_POSITION_BYTES
          entry['position'] = position.is_a?(Hash) ? position.to_h : position
        end
        entry['choices'] = sanitize_mail_json(thread['choices'].first(MAX_MAIL_THREAD_CHOICES)) if thread['choices'].is_a?(Array)
        expects = thread['expects']
        if expects.is_a?(Hash) && MAIL_EXPECT_MODES.include?(expects['mode'])
          entry['expects'] = { 'mode' => expects['mode'] }
          entry['expects']['targetId'] = expects['targetId'] if expects['targetId'].is_a?(String) && expects['targetId'].length <= MAX_MAIL_EXPECT_TARGET_CHARS
          # The "Choose a reply" option texts (01 N8): kept so the follow-up control
          # survives a reload before the player picks. Bounded in count and length.
          if expects['options'].is_a?(Array)
            opts = expects['options'].select { |o| o.is_a?(String) }.first(MAX_MAIL_EXPECT_OPTIONS).map { |o| o[0, MAX_MAIL_STRING] }
            entry['expects']['options'] = opts unless opts.empty?
          end
        end
        clean[key] = entry
      end
    end

    def sanitize_mail_drafts(value)
      return nil unless value.is_a?(Hash)

      value.each_with_object({}) do |(account_id, draft), clean|
        next unless account_id.is_a?(String) && account_id.length <= MAX_MAIL_DRAFT_ACCOUNT_CHARS && draft.is_a?(Hash)

        clean[account_id] = draft.slice(*MAIL_DRAFT_KEYS).to_h.transform_values { |v| sanitize_mail_json(v) }
      end
    end

    def sanitize_mail_metrics(value)
      return nil unless value.is_a?(Hash)

      value.each_with_object({}) do |(target_id, metric), clean|
        next unless target_id.is_a?(String) && target_id.length <= 100 && metric.is_a?(Hash)

        entry = {}
        MAIL_METRIC_COUNTS.each do |key|
          entry[key] = metric[key].to_i.clamp(0, 100_000) if metric[key].is_a?(Numeric)
        end
        entry['firstTryLanded'] = metric['firstTryLanded'] if [true, false].include?(metric['firstTryLanded'])
        clean[target_id] = entry
      end
    end

    def mail_id?(value)
      value.is_a?(String) && value.present? && value.length <= MAX_MAIL_ID_LENGTH
    end

    def mail_box_id?(value)
      value.is_a?(String) && value.present? && value.length <= MAX_MAIL_BOX_ID_CHARS
    end

    # Plain JSON only: string-keyed hashes, arrays, short strings, finite
    # numbers, booleans and null, nested at most MAX_MAIL_JSON_DEPTH deep.
    def sanitize_mail_json(value, depth = 0)
      case value
      when String then value[0, MAX_MAIL_STRING]
      when Integer, true, false, nil then value
      when Float then value.finite? ? value : nil
      when Hash
        return {} if depth >= MAX_MAIL_JSON_DEPTH

        value.first(MAX_MAIL_JSON_ENTRIES).each_with_object({}) do |(k, v), out|
          out[k.to_s] = sanitize_mail_json(v, depth + 1) if k.to_s.length <= MAX_MAIL_JSON_KEY_CHARS
        end
      when Array
        return [] if depth >= MAX_MAIL_JSON_DEPTH

        value.first(MAX_MAIL_JSON_ENTRIES).map { |v| sanitize_mail_json(v, depth + 1) }
      end
    end

    public

    # Aim/Task status helpers
    def aim_status(aim_id)
      player_state.dig('objectivesState', 'aims', aim_id, 'status') || 'active'
    end

    def task_status(task_id)
      player_state.dig('objectivesState', 'tasks', task_id, 'status') || 'active'
    end

    def task_progress(task_id)
      player_state.dig('objectivesState', 'tasks', task_id, 'progress') || 0
    end

    # Server-side task completion driven by flag submission.
    # Called from submit_flag after a flag is validated and recorded.
    #
    # flag_ids is the set of identifiers this one submission can satisfy — the
    # station-qualified form and the legacy unqualified form (a bare String is
    # still accepted). A submit_flags task matches if its targetFlags contains
    # ANY of them.
    #
    # What gets recorded in submittedFlags is the matched targetFlags ENTRY, not
    # the identifier that matched it. For an unqualified target the two strings
    # are identical, so this is a no-op for every already-cached scenario_data —
    # and it keeps the all-submitted check working against progress a live game
    # persisted before this change, so a half-finished multi-flag task still
    # completes when its remaining flag arrives.
    #
    # Returns { completed_tasks: [...taskIds], updated_tasks: [...taskIds] }
    def process_flag_task_completions!(flag_ids, prior_flag_ids: [])
      initialize_objectives
      candidate_ids   = Array(flag_ids)
      completed_tasks = []
      updated_tasks   = []

      scenario_data['objectives']&.each do |aim|
        aim_id = aim['aimId']

        aim['tasks']&.each do |task|
          next unless task['type'] == 'submit_flags'

          # Which of this task's targetFlags does this submission satisfy?
          matched = Array(task['targetFlags']) & candidate_ids
          next if matched.empty?

          task_id = task['taskId']

          # Skip already-completed tasks
          next if player_state.dig('objectivesState', 'tasks', task_id, 'status') == 'completed'

          # Server-only record of the matches. task_state['submittedFlags'] is client-visible
          # and was once client-writable, so completion is decided from this record alone.
          # prior_flag_ids are rebuilt by the caller from player_state['submitted_flags'], which holds
          # only values submit_flag validated, so games part-way through a multi-flag task (labs)
          # keep their earlier flags. A client-written list is never read.
          player_state['flag_task_matches'] ||= {}
          recorded = (player_state['flag_task_matches'][task_id] ||= [])
          (matched | (Array(task['targetFlags']) & Array(prior_flag_ids))).each do |entry|
            recorded << entry unless recorded.include?(entry)
          end

          # Mirror the record into submittedFlags for the client's progress display. This
          # replaces whatever was stored, so a forged list left by an older build is wiped.
          player_state['objectivesState']['tasks'][task_id] ||= {}
          task_state = player_state['objectivesState']['tasks'][task_id]
          task_state['submittedFlags'] = recorded.dup

          # Check if all targetFlags are now submitted (server record only)
          all_submitted = Array(task['targetFlags']).all? { |tf| recorded.include?(tf) }

          if all_submitted
            # Mark complete (merge-style — preserves submittedFlags)
            task_state['status']      = 'completed'
            task_state['completedAt'] = Time.current.iso8601
            # process_task_completion expects aimId on the task hash
            process_task_completion(task.merge('aimId' => aim_id), trusted: true)
            check_aim_completion(aim_id)
            self.tasks_completed = (self.tasks_completed || 0) + 1 unless task_unscored?(task)
            completed_tasks << task_id
          else
            updated_tasks << task_id
          end
        end
      end

      recheck_pending_mission_conclusions! if completed_tasks.any?

      save! if completed_tasks.any? || updated_tasks.any?
      { completed_tasks: completed_tasks, updated_tasks: updated_tasks }
    end

    private

    # NOTE: targetFlags must be authored in the DISPLAY form the controller
    # generates ("hospital_backup_server-flag1"), not the scenario reference
    # form ("hospital_backup_server:flag_1"). The comparison above is a plain
    # string match, so a reference-form entry silently never completes its task.
    # Normalising here was tried and reverted: m01 is deployed and mixes both
    # forms, so normalisation would newly complete its submit_ssh_flag task and
    # unlock decrypt_entropy_intel earlier than live players see it.
    #
    # Two authored forms now work, and only these two:
    #   "hospital_backup_server-flag1"                        any station (legacy)
    #   "flag_station_dropsite:hospital_backup_server-flag1"  that station only
    # The second is a station key (id, or name when the station has no id)
    # prefixed to the display form. Do not confuse it with the scenario
    # reference form "hospital_backup_server:flag_1", which still never matches.

    # The first aim with a truthy missionConclusion, or nil: the safe lookup that
    # replays_credits? and the legacy rule share (any scenario shape, never raises).
    def conclusion_aim_or_nil
      return nil unless scenario_data.is_a?(Hash)

      objectives = scenario_data['objectives']
      objectives.is_a?(Array) ? objectives.find { |a| a.is_a?(Hash) && a['missionConclusion'] } : nil
    end

    # Legacy rule for a row with the column set and no key (plan section 6),
    # first match wins. Reads only the scenario's conclusion aim, objectivesState
    # and the column. True means the run on screen is the concluded one.
    def legacy_run_concluded?
      aim = conclusion_aim_or_nil
      return true if aim.nil? # 1: no conclusion aim (or malformed scenario data)

      state = player_state.is_a?(Hash) ? player_state['objectivesState'] : nil
      return false if state.nil? # 3: nothing recorded
      return true unless state.is_a?(Hash) # malformed: 5

      aims = state['aims']
      tasks = state['tasks']
      return true unless [aims, tasks].all? { |h| h.nil? || h.is_a?(Hash) }

      entries = (aims || {}).values + (tasks || {}).values
      return true unless entries.all?(Hash) # malformed entry: 5

      return true if aims && aims.dig(aim['aimId'], 'status') == 'completed' # 2

      settled = (aims || {}).values.any? { |e| e['status'] == 'completed' } ||
                (tasks || {}).values.any? { |e| %w[completed skipped].include?(e['status']) }
      return false unless settled # 3

      !legacy_entries_all_after_conclusion?(entries) # 4, else 5
    end

    # Rule 4: every completedAt / skippedAt present parses and is strictly later
    # than the column, and every completed or skipped entry carries its time.
    def legacy_entries_all_after_conclusion?(entries)
      entries.all? do |entry|
        stamps = %w[completedAt skippedAt].select { |k| entry.key?(k) }.map { |k| entry[k] }
        next false if stamps.empty? && %w[completed skipped].include?(entry['status'])

        stamps.all? do |value|
          value.is_a?(String) && Time.iso8601(value) > mission_concluded_at
        rescue ArgumentError
          false
        end
      end
    end

    # Key absent, column set, legacy rule says "in play": a row that was reset
    # before the key existed.
    def legacy_restart_adoptable?
      return false unless player_state.is_a?(Hash) && !player_state.key?(RUN_RESTARTED_KEY)

      ensure_scenario_data_loaded!
      mission_concluded_at.present? && !legacy_run_concluded?
    end

    # Stamp the key on an adoptable old row. No save of its own: the caller
    # is already inside a request that saves the row.
    def adopt_legacy_restart!
      player_state[RUN_RESTARTED_KEY] = true if legacy_restart_adoptable?
    end

    # Set mission_concluded_at when a missionConclusion aim completes, and
    # transition the game to completed status so Hacktivity shows it as done
    # and GameCompletionScoringJob can record completed_flags_date.
    # Called from check_aim_completion — does NOT call save! (caller is responsible).
    # Also acts as a backstop for paths that bypass complete_task! (e.g. process_flag_task_completions!).
    def check_mission_conclusion(aim)
      return unless aim['missionConclusion']
      # The column is the host's record and survives a reset; only a restarted run may conclude again.
      return if mission_concluded_at.present? && !run_restarted?

      # accusation.searchBody: a settle running for an ending (below) may complete a task and land here again; the outer
      # call concludes once every member is settled
      return false if deduction_settling_before_end?
      # topicClues.score: the finish's own ticks complete tasks and land here again; the outer call concludes
      return false if topic_case_scoring?

      # The ending is withheld only for the technical work the scenario declares
      # in concludeRequires (the mandatory flag nodes from its dungeon graph).
      # Story tasks cost score when unfinished but never the ending: gating on a
      # story-task list once stranded a finished m02 run in in_progress forever,
      # because one gate task had a single completion route. A scenario that
      # declares no concludeRequires is trusted outright.
      return false if unmet_conclude_requirements(aim).any?  # gate blocked

      # accusation.searchBody: the gate has passed, so the ending stands; a downed member nobody searched settles now,
      # before anything is counted. The gate is not read again: a settle can skip or complete tasks, and neither may
      # decide whether the mission ends.
      deduction_settle_before_end!
      # topicClues.score: the verdict and ending ticks, once, now that every call is settled
      score_topic_case!

      player_state[RUN_RESTARTED_KEY] = false
      if mission_concluded_at.nil?
        now = Time.current
        self.mission_concluded_at = now
        self.status               = 'completed'
        self.completed_at         = now
      end
      write_story_snapshot # CarryOver; the credits' /conclude refreshes it after the debrief
      true  # concluded
    end

    # Re-evaluate any missionConclusion aims whose own tasks are already
    # complete but whose concludeRequires gate wasn't satisfied at the time
    # they first tried to conclude. A gate task can belong to a *different*
    # aim and complete afterward — check_aim_completion only re-runs
    # check_mission_conclusion for the aim owning the task that just
    # completed, so without this, that later gate task never re-triggers
    # conclusion for the aim that was blocked on it.
    def recheck_pending_mission_conclusions!
      return if mission_concluded_at.present? && !run_restarted?

      scenario_data['objectives']&.each do |aim|
        next unless aim['missionConclusion']
        next unless player_state.dig('objectivesState', 'aims', aim['aimId'], 'status') == 'completed'

        break if check_mission_conclusion(aim)
      end
    end

    # Find a task in scenario objectives by taskId
    def find_task_in_scenario(task_id)
      scenario_data['objectives']&.each do |aim|
        task = aim['tasks']&.find { |t| t['taskId'] == task_id }
        return task.merge('aimId' => aim['aimId']) if task
      end
      nil
    end

    # Validate collection tasks: a boolean, kept for callers that only need yes or no.
    def validate_collection(task, validation_data = {})
      collect_refusal(task, validation_data).nil?
    end

    # The server counts a collect task for itself (plan 3.3 to 3.5). nil when the task may complete,
    # else the refusal answer. A client's currentCount is a claim, never a count: it can only move
    # a task that counts reads in place (items the server never sees added), and elsewhere it earns
    # the evidence refusal, which the client retries once its pickup's add has landed.
    def collect_refusal(task, validation_data = {})
      target = collect_target_count(task)
      return nil if server_collect_count(task) >= target

      claimed = collect_claimed_count(validation_data)
      if claimed >= target
        return nil if collect_task_counts_reads?(task)

        return evidence_refusal(task['taskId'])
      end

      { success: false, error: 'Insufficient items collected' }
    end

    def collect_target_count(task)
      n = task['targetCount']
      n.is_a?(Integer) && n.positive? ? n : 1
    end

    # The claim in validation_data, read under either key form, counted only when an Integer
    def collect_claimed_count(validation_data)
      return 0 unless validation_data.is_a?(Hash)

      claimed = validation_data[:currentCount]
      claimed = validation_data['currentCount'] if claimed.nil?
      claimed.is_a?(Integer) ? claimed : 0
    end

    # Does this inventory entry count towards the task? One rule for the count and the recorder.
    # Type-based (targetItems), id-based (targetItemIds: id, opens_lock, key_id or name, since ids
    # are stamped at creation and a task may name a lock ref or name) or, with targetGroup, the
    # item's collection_group. A notepad, a decor cup, a dispensed item and a client-forged item
    # never match (the same exclusions as the key check).
    def collect_item_match?(task, item)
      return false unless item.is_a?(Hash)
      return false if item['type'] == BreakEscape::DeclaredGrants::NOTEPAD_TYPE || item['decor'] == true
      return false if item['dispensed'] == true || BreakEscape::ItemIdentity.client_forged?(item)

      data = item['scenarioData'].is_a?(Hash) ? item['scenarioData'] : nil
      group = task['targetGroup']
      if group.is_a?(String) && !group.empty?
        return [item['collection_group'], data && data['collection_group']].include?(group)
      end

      item_type = item['type'] || data&.dig('type')
      identifiers = [item, data].flat_map do |h|
        h.is_a?(Hash) ? [h['id'], h['opens_lock'], h['key_id'], h['name']] : []
      end.select { |v| v.is_a?(String) && !v.empty? }
      target_items = Array(task['targetItems'])
      target_ids = Array(task['targetItemIds'])

      matches = false
      matches = target_items.include?(item_type) if target_items.any?
      matches = (identifiers & target_ids).any? if target_ids.any?
      matches = target_items.include?(item_type) || (identifiers & target_ids).any? if target_items.any? && target_ids.any?
      matches
    end

    # The item's id (item or scenarioData), else its name, as a string cut to 80 characters; nil if neither
    def collect_item_key(item)
      return nil unless item.is_a?(Hash)

      data = item['scenarioData'].is_a?(Hash) ? item['scenarioData'] : {}
      [item['id'], data['id'], item['name'], data['name']].each do |v|
        return v.to_s[0, 80] if v.is_a?(String) && !v.empty?
      end
      nil
    end

    # Keys recorded when matching items were taken (so an item used up still counts), plus the keys
    # of matching items held now; a matching item with no key counts once by itself.
    def server_collect_count(task)
      entry = player_state.dig('objectivesState', 'tasks', task['taskId'])
      keys = entry.is_a?(Hash) && entry['collected'].is_a?(Array) ? entry['collected'].grep(String) : []
      keys = keys.to_set
      keyless = 0
      Array(player_state['inventory']).each do |item|
        next unless collect_item_match?(task, item)

        key = collect_item_key(item)
        key ? keys << key : keyless += 1
      end
      keys.size + keyless
    end

    # A task counts reads when some matching scenario item is non-takeable, sits inside an object's
    # contents and carries an onRead or onPickup setVariable: the client counts those with no add,
    # so the server has no record and trusts the claim (plan 3.4). Memoised per task for this load.
    def collect_task_counts_reads?(task)
      @collect_reads_cache ||= {}
      id = task['taskId']
      return @collect_reads_cache[id] if @collect_reads_cache.key?(id)

      found = false
      walk = lambda do |objects|
        Array(objects).each do |obj|
          next unless obj.is_a?(Hash)

          Array(obj['contents']).each do |child|
            next unless child.is_a?(Hash)

            found ||= child['takeable'] != true && collect_item_match?(task, child) &&
                      %w[onRead onPickup].any? { |k| child[k].is_a?(Hash) && child[k]['setVariable'].present? }
            walk.call([child])
          end
        end
      end
      rooms = scenario_data['rooms']
      rooms.each_value { |room| walk.call(room['objects']) if room.is_a?(Hash) } if rooms.is_a?(Hash)
      @collect_reads_cache[id] = found
    end

    # Called as an item is stored: append its key to every unfinished matching collect task's
    # server-only list (at most targetCount keys of 80 characters per task). objectivesState is
    # created only once a task matches and only when create_state is true (a take passes false), so a
    # pickup or a give never adds a player_state key; the remove paths pass true so a dropped item still counts.
    def record_collected_item!(item, create_state: true)
      key = collect_item_key(item)
      return unless key

      each_collect_task do |task|
        next unless collect_item_match?(task, item)

        status = player_state.dig('objectivesState', 'tasks', task['taskId'], 'status')
        next if %w[completed skipped].include?(status)

        # A take on a row with no objectivesState records nothing (it is held, so it counts as held);
        # the item is recorded when it leaves, which does create the state
        return if !create_state && !player_state['objectivesState'].is_a?(Hash)

        initialize_objectives
        return unless player_state['objectivesState'].is_a?(Hash)

        entry = (player_state['objectivesState']['tasks'] ||= {})[task['taskId']] ||= {}
        list = entry['collected'].is_a?(Array) ? entry['collected'] : (entry['collected'] = [])
        list << key unless list.include?(key) || list.size >= collect_target_count(task)
      end
    end

    def each_collect_task
      Array(scenario_data['objectives']).each do |aim|
        next unless aim.is_a?(Hash)

        Array(aim['tasks']).each { |t| yield t if t.is_a?(Hash) && t['type'] == 'collect_items' && t['taskId'].present? }
      end
    end

    # [[task, open]] for each unfinished collect task. open: not authored locked, or recorded active.
    def collect_tasks_with_state(tasks)
      out = []
      each_collect_task do |task|
        entry = tasks[task['taskId']]
        next if entry.is_a?(Hash) && %w[completed skipped].include?(entry['status'])

        open = task['status'] != 'locked' || (entry.is_a?(Hash) && entry['status'] == 'active')
        out << [task, open]
      end
      out
    end

    # Writes the server's own progress into the client copy (never the stored state). A task that
    # counts reads keeps the larger of the stored and counted numbers, since reads are unseen.
    def derive_collect_progress!(task, tasks)
      id = task['taskId']
      target = collect_target_count(task)
      n = [server_collect_count(task), target].min
      entry = tasks[id]
      stored = entry.is_a?(Hash) ? entry['progress'].to_i : 0
      n = [stored, n].max if stored > n && collect_task_counts_reads?(task)
      n = [n, target].min
      return if n.zero? && !entry.is_a?(Hash)

      (tasks[id] = entry.is_a?(Hash) ? entry : {})['progress'] = n
    end

    # Ids of NPCs the client must wait for before completing an open task at target: an NPC declared
    # in a room, in a room the player has durably reached, not defeated, with an eventMapping whose
    # pattern is exactly objective_task_completed:<taskId>. Headless records are never listed.
    def collect_wait_for(task, tasks)
      id = task['taskId']
      return [] unless tasks.dig(id, 'progress').to_i >= collect_target_count(task)

      pattern = "objective_task_completed:#{id}"
      BreakEscape::NpcRecords.entries(scenario_data).filter_map do |entry|
        npc = entry[:npc]
        next unless entry[:room] && npc['id'].is_a?(String)
        next unless collect_mapping_patterns(npc).include?(pattern)
        next unless room_reached_durably?(entry[:room]) && !npc_defeated?(npc['id'])
        next if player_state.dig('room_states', entry[:room], 'npcs_removed')&.include?(npc['id'])

        npc['id']
      end.uniq
    end

    # Event patterns an NPC listens for: eventMappings (or the singular eventMapping) as an array of
    # { eventPattern } or as a { pattern => config } hash
    def collect_mapping_patterns(npc)
      mappings = npc['eventMappings'] || npc['eventMapping']
      case mappings
      when Array
        mappings.flat_map { |m| m.is_a?(Hash) ? Array(m['eventPattern']) : [] }.grep(String)
      when Hash
        mappings.keys.map(&:to_s)
      else
        []
      end
    end

    # Validate submit_flags tasks from the server's own record only. The request body is
    # never consulted: a crafted submittedFlags list must not complete the task.
    def validate_flag_submission(task)
      return false unless task['targetFlags'].is_a?(Array)
      return false if task['targetFlags'].empty?

      satisfied = server_satisfied_target_flags(task)
      task['targetFlags'].all? { |target_flag| satisfied.include?(target_flag) }
    end

    # The task's targetFlags entries this game has really satisfied, from server state:
    #   - entries process_flag_task_completions! recorded when /flags accepted a flag at
    #     the matching station (player_state['flag_task_matches']); and
    #   - entries written as a flag reference ("vm:flag_N") whose value is in the
    #     player_state['submitted_flags'] list that submit_flag fills.
    # Nothing here reads the client-writable task submittedFlags.
    def server_satisfied_target_flags(task)
      recorded = Array(player_state.dig('flag_task_matches', task['taskId']))
      submitted = Array(player_state['submitted_flags']).map { |f| f.to_s.downcase }

      from_refs = Array(task['targetFlags']).select do |target|
        next false unless target.is_a?(String) && target.match?(/\A[^:]+:flag_\d+\z/)

        value = resolve_flag_ref(target)
        value.present? && submitted.include?(value.to_s.downcase)
      end

      recorded + from_refs
    end

    # Check if NPC was encountered
    def npc_encountered?(npc_id)
      player_state['encounteredNPCs']&.include?(npc_id)
    end

    # Process task.onComplete actions
    # trusted: is required so every caller states it. A completion that came from a client POST
    # is untrusted and may not write a server-owned global (S6); server paths pass true.
    def process_task_completion(task, trusted:)
      return unless task['onComplete']

      if task['onComplete']['unlockTask']
        unlock_objective_task!(task['onComplete']['unlockTask'])
      end

      if task['onComplete']['unlockAim']
        unlock_objective_aim!(task['onComplete']['unlockAim'])
      end

      apply_task_set_globals!(task, trusted: trusted)
      apply_task_add_globals!(task, trusted: trusted)
    end

    # task.onComplete.setGlobal, applied here as well as on the client
    # (objectives-manager.js), so the global reaches the server even if the
    # client's sync is lost (E3). The values come from the scenario, never the
    # request, and only for globals the scenario declares in globalVariables.
    # The caller saves.
    def apply_task_set_globals!(task, trusted:)
      set_global = task.dig('onComplete', 'setGlobal')
      return unless set_global.is_a?(Hash)

      declared = scenario_data['globalVariables']
      declared = {} unless declared.is_a?(Hash)
      player_state['globalVariables'] ||= {}

      set_global.each do |name, value|
        name = name.to_s
        if imported_global?(name)
          Rails.logger.warn "[BreakEscape] Task #{task['taskId']} onComplete.setGlobal '#{name}' is an imported (read-only) global; not applied"
          next
        end
        if !trusted && server_owned_global_name?(name)
          Rails.logger.warn "[BreakEscape] Task #{task['taskId']} onComplete.setGlobal '#{name}' is server-owned; not applied on an untrusted completion"
          next
        end
        unless declared.key?(name)
          Rails.logger.warn "[BreakEscape] Task #{task['taskId']} onComplete.setGlobal '#{name}' is not declared in globalVariables; not applied server-side"
          next
        end
        unless value.nil? || value.is_a?(String) || value.is_a?(Numeric) || value == true || value == false
          Rails.logger.warn "[BreakEscape] Task #{task['taskId']} onComplete.setGlobal '#{name}' has a non-scalar value; not applied server-side"
          next
        end
        player_state['globalVariables'][name] = value
        record_server_global_writes([name])
      end
    end

    # task.onComplete.addGlobal: add a number to a declared global. Same guards as setGlobal.
    # Deliberately not recorded as a server write: the client adds the amount itself
    # (objectives-manager.js) to a total that may be newer than this one (tokens spent since the
    # last sync), and its next sync brings this copy into line. The caller saves.
    def apply_task_add_globals!(task, trusted:)
      add_declared_globals!(task.dig('onComplete', 'addGlobal'), trusted: trusted)
    end

    # Add each amount to its declared global (task onComplete.addGlobal and an item's
    # onPickup/onRead addGlobal). The amounts come from the scenario, never a request. Returns
    # the amounts applied, name -> number. The caller saves.
    def add_declared_globals!(add_global, trusted:)
      return {} unless add_global.is_a?(Hash)

      declared = scenario_data['globalVariables']
      declared = {} unless declared.is_a?(Hash)
      player_state['globalVariables'] ||= {}

      add_global.each_with_object({}) do |(name, amount), applied|
        name = name.to_s
        next unless declared.key?(name) && amount.is_a?(Numeric)
        next if imported_global?(name) || (!trusted && server_owned_global_name?(name))

        held = player_state['globalVariables'].fetch(name) { declared[name] }
        player_state['globalVariables'][name] = (held.is_a?(Numeric) ? held : 0) + amount
        applied[name] = amount
      end
    end

    # An item's addGlobal (under onPickup or onRead, onPickup first), counted once per game for
    # that item id when it first reaches the inventory: a re-take after a drop, a reload or a
    # second device finds the id in itemGlobalsCredited and counts nothing more. Untrusted, like a
    # client task completion: a server-owned global is never added. Saves when it counts.
    # Returns what the add answer carries (item_credit_answer).
    # An object a browser added to a room with no server-known source (clientAdded) is never counted:
    # its fields, addGlobal among them, are the browser's.
    def credit_item_add_globals!(item)
      return {} unless item.is_a?(Hash)
      return {} if BreakEscape::ItemIdentity.client_forged?(item)

      item_id = item['id'].to_s
      return {} if item_id.empty?

      credited = (player_state['itemGlobalsCredited'] ||= [])
      unless credited.include?(item_id)
        add_global = %w[onPickup onRead].map { |k| item.dig(k, 'addGlobal') }.find { |v| v.is_a?(Hash) }
        return {} if add_global.nil?

        (player_state['itemGlobalsAmounts'] ||= {})[item_id] = add_declared_globals!(add_global, trusted: false)
        credited << item_id
        save!
      end
      item_credit_answer(item_id)
    end

    # The credit already counted for this item id, sent with every add answer for it, so a page
    # whose first answer was lost still gets it: { addedGlobals: amounts, creditId: id }, or {}.
    # The page applies each creditId once.
    def item_credit_answer(item_id)
      amounts = player_state.dig('itemGlobalsAmounts', item_id.to_s)
      amounts.present? ? { addedGlobals: amounts, creditId: item_id.to_s } : {}
    end
    public :credit_item_add_globals!, :item_credit_answer # the inventory add calls them

    # Unlock a task (change status to active). A skipped task stays skipped, as on the client. A completed task stays completed: setting it back
    # to active let a second complete_task! count it again in tasks_completed, which raw_score
    # does not cap (server trust plan section 7, folded into S7). The client's unlockTask moves
    # only a locked task, so it never reopens a completed one either.
    def unlock_objective_task!(task_id)
      entry = player_state['objectivesState']['tasks'][task_id] ||= {}
      return if %w[completed skipped].include?(entry['status'])

      entry['status'] = 'active'
    end

    # Unlock an aim (change status to active). A completed aim stays completed: reopening it let
    # check_aim_completion complete it a second time and add another objectives_completed, which
    # raw_score does not cap (server trust S7 review R1). The client's unlockAim moves only a locked aim.
    def unlock_objective_aim!(aim_id)
      entry = player_state['objectivesState']['aims'][aim_id] ||= {}
      return if entry['status'] == 'completed'

      entry['status'] = 'active'
    end

    # E-A1 task keys (cult penalty plan section 7), all opt-in and read from scenario_data only.
    #
    # requireServerGlobal: <name>  complete_task! refuses unless the global is server-owned at run
    #                              time and true (a forged client write never counts).
    # refuseWhenServerGlobal: <n>  while that server-owned global is true, complete_task! and an
    #                              untrusted skip_task! refuse the task. A trusted skip still runs.
    # skipsOnComplete: [ids]       trusted skips after this task completes.
    # scored: false                the task is out of total_tasks and tasks_completed.
    # conclusionCredit: false      once completed, its aim never adds to objectives_completed.
    # endingCheck: false           client only (the ending warning); nothing to do here.
    #
    # And one aim key, opt-in and read from scenario_data only (m07 feeders bonus):
    # scored: false (on the aim)   the aim is out of total_aims and objectives_completed (and out of the
    #                              breakdown's aims). Its tasks need their own scored: false to leave the task counts.
    def task_global_key_refusal(task, skipping:)
      unless skipping
        required = task['requireServerGlobal']
        if required.present? && !(server_owned_global_name?(required) &&
                                  player_state.dig('globalVariables', required.to_s) == true)
          return 'Not available yet'
        end
      end
      closed = task['refuseWhenServerGlobal']
      if closed.present? && server_owned_global_name?(closed) &&
         player_state.dig('globalVariables', closed.to_s) == true
        return 'Closed off'
      end
      nil
    end

    # The complete_task! answer while a task's completeRequires is unmet (server trust S7).
    def evidence_refusal(task_id)
      Rails.logger.info "[BreakEscape] completeRequires unmet for task #{task_id}"
      { success: false, error: 'Not yet', reason: 'evidence', retryable: true }
    end

    def task_unscored?(task)
      task.is_a?(Hash) && task['scored'] == false
    end

    def aim_unscored?(aim)
      aim.is_a?(Hash) && aim['scored'] == false
    end

    # The ids a completed task closes through skipsOnComplete: only tasks the scenario defines, only
    # ones not yet settled, each skipped as the server's own (trusted) skip. Returns the ids skipped.
    def skip_tasks_on_complete!(task)
      ids = Array(task['skipsOnComplete']).map(&:to_s)
      return [] if ids.empty?

      skipped = []
      ids.each do |id|
        next if id == task['taskId'].to_s
        # a credited (server-completed-only) task is never skipped, trusted or not (skip_task! says so)
        next if server_completed_only_task_ids.include?(id) || topic_score_task?(id)

        result = skip_task!(id, trusted: true)
        skipped << id if result[:success] && result[:status] == 'skipped' && !result.key?(:message)
      end
      skipped
    end

    # The tasks this task's skipsOnComplete names that the stored state holds as skipped. Read-only:
    # the idempotent "Already completed" answer reports them so a client whose first answer was lost
    # can mirror them. Never skips anything.
    def stored_skips_on_complete(task)
      Array(task['skipsOnComplete']).map(&:to_s).uniq
                                    .reject { |id| id == task['taskId'].to_s }
                                    .select { |id| task_status(id) == 'skipped' }
    end

    # conclusionCredit: false on a completed task of the aim: the aim's completion adds nothing to
    # objectives_completed, whichever path completes it (skip, later completion).
    def aim_withholds_conclusion_credit?(aim)
      Array(aim['tasks']).any? do |t|
        t['conclusionCredit'] == false && task_status(t['taskId']) == 'completed'
      end
    end

    # Check if all tasks in an aim are complete
    def check_aim_completion(aim_id)
      aim = scenario_data['objectives']&.find { |a| a['aimId'] == aim_id }
      return unless aim

      # Already counted — without this guard, completing a later optional
      # task in an aim that's already 'completed' would re-run the block
      # below and double-increment objectives_completed, pushing score
      # past 100%.
      return if player_state.dig('objectivesState', 'aims', aim_id, 'status') == 'completed'

      # Optional tasks don't hold the aim open, unless every task is optional:
      # then it completes only once each one is settled, not on the first
      # (m07 U5). Mirrors checkAimCompletion in objectives-manager.js.
      tasks = aim['tasks'] || []
      has_required = tasks.any? { |task| task['optional'] != true }
      all_complete = tasks.all? do |task|
        # skipped: closed off by the story (skip_task!); the aim completes with a gap
        (has_required && task['optional'] == true) || %w[completed skipped].include?(task_status(task['taskId']))
      end

      if all_complete
        player_state['objectivesState']['aims'][aim_id] = {
          'status' => 'completed',
          'completedAt' => Time.current.iso8601
        }
        # scored: false on the aim: it is out of total_aims, so its completion adds nothing either
        unless aim_withholds_conclusion_credit?(aim) || aim_unscored?(aim)
          self.objectives_completed = (self.objectives_completed || 0) + 1
        end
        check_mission_conclusion(aim)  # returns true (concluded), false (gate blocked), nil (not a conclusion aim)
      end
    end

    # ==========================================
    # End Objectives System
    # ==========================================

    # Strip targetFlags from every task in an objectives array.
    # targetFlags are the expected flag answers used server-side for validation;
    # they must never reach the client.
    def filter_target_flags(objectives)
      return objectives unless objectives.is_a?(Array)

      objectives.map do |aim|
        aim = aim.dup
        aim['tasks'] = aim['tasks']&.map do |task|
          task = task.dup
          task.delete('targetFlags')
          task
        end
        aim
      end
    end

    # Authoring-only fields for the puzzle-graph generator
    # (scripts/validate_scenario.rb). They name solutions and describe the
    # puzzle chain, so the client never gets them. The exceptions are the
    # two fields the client reads: puzzle_graph_role and puzzle_graph_unlocks
    # (public/break_escape/js/systems/consumables.js, hasScenarioRole).
    PUZZLE_GRAPH_CLIENT_KEYS = %w[puzzle_graph_role puzzle_graph_unlocks].freeze

    # Also codeFoundIn (FoundCodes): it names the text that holds a lock's code, so it never ships.
    def self.strip_puzzle_graph_keys!(hash)
      hash.delete_if do |k, _|
        k.is_a?(String) &&
          ((k.start_with?('puzzle_graph_') && !PUZZLE_GRAPH_CLIENT_KEYS.include?(k)) || k == FoundCodes::CODE_FOUND_IN_KEY)
      end
    end

    # The keys whose hash value is a capture descriptor carrying an authored secret: a landing
    # page's or an add_capture action's capture, an NPC mapping's addCapture, an NPC's usePayload.
    CAPTURE_SECRET_KEYS = %w[capture addCapture usePayload].freeze

    # Delete the 'secret' field from every capture descriptor anywhere in the given tree
    # ({ "capture" | "addCapture" | "usePayload": { "secret": ... } }), for every NPC, with or
    # without an account. Walks the whole subtree so a descriptor nested under any key is
    # covered; everything else in it (address, host, note, targetId) is left intact.
    def strip_capture_secrets!(node)
      case node
      when Hash
        CAPTURE_SECRET_KEYS.each { |key| node[key].delete('secret') if node[key].is_a?(Hash) }
        node.each_value { |v| strip_capture_secrets!(v) }
      when Array
        node.each { |v| strip_capture_secrets!(v) }
      end
      node
    end

    # Ids of the scenario's account-only NPCs, built once per scenario copy (the filter below runs
    # for every object of every answer).
    def account_only_npc_ids
      data = has_attribute?(:scenario_data) ? scenario_data : nil
      return Set.new unless data.is_a?(Hash)

      @account_only_ids_memo = nil unless @account_only_ids_memo && @account_only_ids_memo[0].equal?(data)
      @account_only_ids_memo ||= [data, self.class.scenario_npc_records(data)
                                          .select { |npc| AccessIdentities.account_only?(npc) }
                                          .filter_map { |npc| npc['id'].to_s if npc['id'].is_a?(String) }.to_set]
      @account_only_ids_memo[1]
    end

    # S5c: an access list that reaches the browser (an object's, a room's, an item's) never names an
    # account with no person behind it. The `people` key stays; only those ids go.
    def strip_account_only_people!(obj)
      access = obj['access']
      return unless access.is_a?(Hash) && access['people'].is_a?(Array)

      hidden = account_only_npc_ids
      return if hidden.empty?

      access['people'] = access['people'].reject { |person| person.is_a?(String) && hidden.include?(person) }
    end

    # Second step (S8c): a gated object whose step has not opened
    def step_closed_gated?(obj)
      obj.is_a?(Hash) && obj['id'].present? && second_step_ids.include?(obj['id'].to_s) && !step_object_open?(obj)
    end

    # Server trust S8 (review R2 m2): every key a client reader shows as an item's content (a note's
    # text, a file's content, their variants). One list drives the strip below, the add answer's
    # `released` fields and the validator's warning (BreakEscape::ServerEvidence::GATED_TEXT_KEYS).
    GATED_TEXT_KEYS = BreakEscape::ServerEvidence::GATED_TEXT_KEYS

    # The released fields of a stored copy of a gated item (review R2 M1), or nil when it has none.
    def self.released_text_fields(stored_item)
      return nil unless stored_item.is_a?(Hash)

      fields = stored_item.slice(*GATED_TEXT_KEYS)
      fields.empty? ? nil : fields
    end

    # Server trust S8 (review R1 m6): an NPC itemsHeld note whose giveRequires is unmet ships without
    # its text, or a forged client reads what the gate withholds. koDrop entries ship as authored (a
    # KO releases them, on a holder that can be knocked out). The text comes with the entry once the evidence is on record and the room or
    # NPC is served again. Copies only: this runs on the filtered client copy.
    # Review R2 m5: the spec itself never ships; the client copy carries `giveRequires: true` (a
    # filtered copy is filtered again harmlessly: true is left as it is).
    # Review R4 m1: koDrop releases an entry only when its holder can be knocked out. A phone NPC, a
    # koImmune NPC or a headless record never is, so a koDrop flag on one of their entries counts for
    # nothing here: the client copy loses the flag and the entry is withheld as any gated entry is.
    def npc_can_be_knocked_out?(holder)
      holder.is_a?(Hash) && holder['npcType'] != 'phone' && holder['koImmune'] != true && holder['nonCombatant'] != true
    end

    def ignore_ko_drop_unless_ko_able!(item, ko_able:)
      item.delete('koDrop') if !ko_able && item.is_a?(Hash) && item.key?('giveRequires')
    end

    # `withholdTextUntilGiven: true` (an NPC itemsHeld entry) withholds the text the same way with no
    # evidence to meet: the NPC copy never carries it, and the give's answer (`released`) and the stored
    # inventory copy do. It proves nothing about how the give came about; giveRequires, when the entry
    # has it too, still decides whether the give is allowed. The flag itself never ships.
    def strip_gated_item_text!(obj)
      withhold = obj.delete('withholdTextUntilGiven') == true
      gated = obj.key?('giveRequires') && obj['giveRequires'] != true
      return unless gated || withhold

      unmet = gated && obj['koDrop'] != true && !npc_give_requires_met?(obj)
      withheld = unmet || withhold ? GATED_TEXT_KEYS.select { |k| obj.key?(k) } : []
      withheld.each { |k| obj.delete(k) }
      obj['textWithheld'] = true unless withheld.empty?
      return unless gated

      # Review R3 m1: a gated container's contents carry their own text, so they stay home too. The
      # honest open is GET /container (npc_container_released?), once the give has been recorded.
      if unmet && obj.key?('contents')
        obj.delete('contents')
        obj['hasContents'] = true
      end
      obj['giveRequires'] = true
    end

    def filter_requires_and_contents_recursive(obj)
      case obj
      when Hash
        strip_account_only_people!(obj)
        self.class.strip_puzzle_graph_keys!(obj)
        # A declared grant's contents are served from the held item, never shipped.
        # Deep, because this filter descends only into objects, npcs, contents and the
        # like, not into an object's triggerOnInteract or onInteract actions.
        BreakEscape::DeclaredGrants.strip_all_grant_contents!(obj)
        # Every authored capture secret, at any depth (an object's triggerOnInteract, an NPC's
        # usePayload and eventMappings, a held item's actions): served by GET /capture_secrets
        strip_capture_secrets!(obj)
        strip_gated_item_text!(obj)

        # Remove 'requires' for exploitable lock types (key/pin/password)
        # Keep it for biometric/bluetooth/rfid since they reference collectible items, not answers
        # - biometric: requires fingerprint owner name (e.g., "Mrs Moo")
        # - bluetooth: requires device MAC/name (e.g., "00:11:22:33:44:55")
        # - rfid: requires card IDs (e.g., ["master_keycard"])
        lock_type = obj['lockType']

        # A flag lock with no 'requires' can't take a flag where it stands: a
        # flag-station reward opens it. Tell the client so it can say where,
        # instead of a prompt that rejects every flag. Must run before 'requires'
        # is stripped below.
        if lock_type == 'flag' && obj['locked'] && obj['requires'].blank?
          obj['flagUnlockedRemotely'] = true
          station = flag_reward_stations_targeting(obj).first
          obj['flagUnlockedAt'] = station['name'] if station && station['name'].present?
        end

        self.class.set_pin_length!(obj)
        self.class.strip_lock_answers!(obj)
        if lock_type && !CARD_REFERENCE_LOCK_TYPES.include?(lock_type)
          obj.delete('requires')
        end
        # Which mailbox Mythos reads from a machine (MythosReads) is read by the server only.
        obj.delete('mythosReads')

        # A sign-in PC's contents are served only by GET /container against a
        # session (access model 5.3), so they leave every room response whether
        # or not it is locked. hasContents routes it as a container on the client.
        # It also stays locked: the session, not the object, opens it (5.2), so an
        # unlockedObjects entry sharing its name or an object state can never mark it open.
        if lock_type == 'login'
          obj.delete('contents')
          obj['hasContents'] = true
          obj['locked'] = true
        end

        # A habit NPC's USB stick (2026-11-12): its files are served only by GET /container to
        # a player who holds it (Game#held_usb_sticks), so they leave every room, NPC and
        # inventory copy. hasContents opens it as a container; one with no authored contents
        # holds the default work_file.txt, so it is marked too. A stick is never locked (the
        # validator errors on one), and the client reads a missing `locked` as a key lock.
        if obj['type'] == 'usb' && obj['id'].is_a?(String) && usb_habit_stick_ids.include?(obj['id'])
          obj.delete('contents')
          obj['hasContents'] = true
          obj['locked'] = false
        end

        # Remove 'contents' if locked (lazy-loaded via separate endpoint), but
        # mark it so the client still treats it as a container once unlocked
        # (e.g. remotely, by a flag reward) and fetches the contents
        # Second step (S8c): a gated object counts as locked until its step is open.
        if (obj['locked'] || step_closed_gated?(obj)) && obj.key?('contents')
          obj.delete('contents')
          obj['hasContents'] = true
        end

        # Strip flag values from flag-stations / launch-devices. The top-level
        # 'flags' block is deleted in filtered_scenario_for_bootstrap, but each
        # station carries its OWN ordered 'flags' array, which rode along in the
        # lazy-loaded room payload and handed the player every answer.
        #
        # The client never needs the values: submission is validated server-side
        # (POST /games/:id/flags) and the only client use was `.length`, so send
        # the count instead. Entries may be references ("vm:flag_n") or literal
        # values; strip either way rather than trying to tell them apart.
        if obj['flags'].is_a?(Array)
          obj['flagCount'] = obj['flags'].length
          obj.delete('flags')
        end
        # hintOnlyFlags is a Hash of flag-ref => hint message. It is consumed
        # entirely server-side (find_hint_only_message); the client never reads
        # it, so remove it outright rather than keeping a count.
        obj.delete('hintOnlyFlags')

        # The item-level `credential` is a server-only field (CREDENTIAL_KEYRING_PLAN.md section 15):
        # a credential item left loose in a room, on a desktop or in a share is served through this
        # filter, so strip the field here too (R1 m1). The `held` proof reads it only from the
        # stored inventory, never from a client payload. K4: a saved connection carries
        # display-only `connect: true` instead (plan 9 Client), so a desktop can offer Connect.
        mark_saved_connection!(obj)
        obj.delete('credential')

        # Networks (slice 9.3a, section 6): membership never ships, and a jack's link
        # name and holder arrive on the link item instead.
        BreakEscape::NetworkAccess::WITHHELD_OBJECT_FIELDS.each { |field| obj.delete(field) }

        # Keep lockType - client needs it to show correct UI
        # Keep locked - client needs it to show lock status

        # A room's `doors` array reaches the client through this room payload (the bootstrap
        # drops `doors`). This filter descends into objects/npcs/contents but not `doors`, and
        # it strips `requires` only from a hash carrying its OWN secret lockType, so a door
        # entry's `requires` rode along untouched: a bare entry (no own lockType) resolving to
        # a pad lock shipped the room code. Strip it here too, resolving the entry's lock type
        # the client's way. Defence in depth behind the validator's door-entry leak guard; the
        # client never needs a pad lock's `requires` (unlock-system.js validates server-side),
        # only the card-reference kinds do (rfid/biometric/bluetooth name a collectible card
        # or device, not a secret answer).
        strip_door_entry_requires!(obj)

        # Recursively filter nested objects, NPCs, tableItems and NPC-held items.
        # itemsHeld matters: an NPC can carry a flag-station or launch-device
        # (see find_flag_station_for_flag), so skipping it leaves a leak.
        obj['objects']&.each { |o| filter_requires_and_contents_recursive(o) }
        obj['npcs']&.each do |n|
          compile_npc_plan!(n)
          withhold_npc_secrets!(n)
          filter_requires_and_contents_recursive(n)
        end
        obj['tableItems']&.each { |t| filter_requires_and_contents_recursive(t) }
        obj['itemsHeld']&.each do |i|
          ignore_ko_drop_unless_ko_able!(i, ko_able: npc_can_be_knocked_out?(obj))
          filter_requires_and_contents_recursive(i)
        end
        # Unlocked containers keep their contents in the room payload.
        obj['contents'].each { |c| filter_requires_and_contents_recursive(c) } if obj['contents'].is_a?(Array)

      when Array
        obj.each { |item| filter_requires_and_contents_recursive(item) }
      end
    end

    # Strip a room door entry's own `requires` unless the entry's resolved lock type is a
    # card-reference kind (rfid/biometric/bluetooth). The resolved type is the entry's own
    # `lockType`, else the connected room's (the client's rule, doors.js). For any other type
    # (pin/password/combination/cryptex/key, or none) the answer never reaches the client and a
    # `requires` on the entry would ship the code, so it is removed. An entry no doorway reads
    # (NpcHabits.doorway_problem flags it) is never resolved by the client, so it is left alone.
    # Mirrors CaptureModel.each_lock_answer's resolution and the validator's door_entry_issues.
    CARD_REFERENCE_LOCK_TYPES = %w[biometric bluetooth rfid].freeze
    def strip_door_entry_requires!(room)
      doors = room['doors']
      return unless doors.is_a?(Array)

      rooms = scenario_data.is_a?(Hash) ? scenario_data['rooms'] : nil
      doors.each_with_index do |entry, i|
        next unless entry.is_a?(Hash) && entry.key?('requires')
        next unless BreakEscape::NpcHabits.doorway_problem(room, i).nil?

        lock_type = entry['lockType']
        if lock_type.nil? && rooms.is_a?(Hash)
          connected = rooms[entry['connectedRoom']]
          lock_type = connected['lockType'] if connected.is_a?(Hash)
        end
        next if lock_type.is_a?(String) && CARD_REFERENCE_LOCK_TYPES.include?(lock_type)

        entry.delete('requires')
      end
    end

    # Access model 5.6: what an NPC record never takes to the browser. Sign-in details,
    # role and (later slices) awareness, habits and workarounds go; so do usePayload.secret
    # and every addCapture.secret in its eventMappings, for every NPC, so an npc_used event
    # carries the address and host only. The card is not secret
    # (copying it is the game): rfidCard is set from creds.card, as authored, so
    # clone_keycard and the RFID minigame keep working; an NPC with no creds.card
    # keeps any rfidCard it already has.
    WITHHELD_NPC_KEYS = %w[creds awareness role workarounds].freeze
    # Slice 9.2 (ACCESS_MODEL_SLICE_9_2_PLAN.md 9.2): work needs, frustration settings and the
    # feed never ship; the NPC's resolved plan goes instead, as `work` (compile_npc_plan!).
    # The USB habit (q39) ships inside that plan as `work.usb` (now habits.usb; filtered below).
    WITHHELD_WORK_NPC_KEYS = %w[workNeeds frustration feed].freeze
    # Step 8c: habits fold into one block. The office-life habits `screen` and `print` ship (the
    # client reads npc.habits.screen/print); everything else in `habits` is server-only. The
    # filter keeps an allow list of these two keys and deletes the rest of `habits` (the awareness
    # habits locksScreen, writesDown, password, passwordPattern, holdsDoors, the USB habit `usb`,
    # and any key added later), never a deny list, so a habit that hints at a password never
    # ships. `usb` ships only inside the resolved plan as `work.usb` (compile_npc_plan! runs
    # first). A `habits` that is not an object is dropped, as the old whole-block delete did.
    SHIPPED_HABIT_KEYS = %w[screen print].freeze

    # Slice 9.2 (5.2): a room NPC with a `work` plan (a work need and a non-empty resolved work
    # list) gains `work`: resource ids, kinds, `admitted`, `offWhen` values, `object`, `routes`
    # (with networks) and `breakDrain`, never a display name or a network. Runs before
    # withhold_npc_secrets!, which deletes the role it reads.
    # The plan is built from the scenario's own record of the NPC, never the room copy (which
    # carries the npc_states overlay), so it always matches what the server decides on (R1 n2).
    def compile_npc_plan!(npc)
      return unless npc.is_a?(Hash) && npc['id'].is_a?(String)

      record = scenario_room_npc(npc['id'])
      return unless record

      plan = BreakEscape::AccessWork.plan(scenario_data, record)
      if plan
        npc['work'] = plan
      else
        npc.delete('work')
      end
      # Sub-slice C (9.1): the browser asks for posts only for an NPC that has some
      if BreakEscape::AccessWork.feeds?(record)
        npc['hasFeed'] = true
      else
        npc.delete('hasFeed')
      end
    end

    # Every emailRecord under social (characters and mail contacts) is cut to SHIPPED_HABIT_KEYS, the
    # same allow-list withhold_npc_secrets! applies to a room NPC. Edits the Hash it is given.
    def withhold_headless_habits!(data)
      social = data['social']
      return unless social.is_a?(Hash)

      records = []
      social['characters'].each_value { |c| records << c['emailRecord'] if c.is_a?(Hash) } if social['characters'].is_a?(Hash)
      mail = social['mailClient']
      contacts = mail.is_a?(Hash) ? mail['contacts'] : nil
      contacts.each { |c| records << c['emailRecord'] if c.is_a?(Hash) } if contacts.is_a?(Array)
      records.each do |record|
        next unless record.is_a?(Hash)

        # `awareness` picks the preset prompt habit when none is authored (MfaModel.prompt_habit)
        record.delete('awareness')
        # S8 review R3 M1: a held entry ships as a room NPC's does (gate spec out, withheld text
        # out, lock answers out), by the same filter.
        if record['itemsHeld'].is_a?(Array)
          record['itemsHeld'].each do |i|
            ignore_ko_drop_unless_ko_able!(i, ko_able: false) # a headless record has no body to knock out
            filter_requires_and_contents_recursive(i)
          end
        end
        next unless record.key?('habits')

        habits = record['habits']
        kept = habits.is_a?(Hash) ? habits.slice(*SHIPPED_HABIT_KEYS) : {}
        kept.empty? ? record.delete('habits') : record['habits'] = kept
      end
    end

    def withhold_npc_secrets!(npc)
      return unless npc.is_a?(Hash)

      card = npc['creds'].is_a?(Hash) ? npc['creds']['card'] : nil
      WITHHELD_NPC_KEYS.each { |key| npc.delete(key) }
      WITHHELD_WORK_NPC_KEYS.each { |key| npc.delete(key) }
      npc['rfidCard'] = card if card.is_a?(Hash)

      # Step 8c: keep only the allow-listed habits (screen, print); drop the rest of the block.
      habits = npc['habits']
      if habits.is_a?(Hash)
        kept = habits.slice(*SHIPPED_HABIT_KEYS)
        kept.empty? ? npc.delete('habits') : npc['habits'] = kept
      else
        npc.delete('habits')
      end

      # Every NPC, account or not (an account's secret is its password; another's is a PIN
      # read at a keypad or any code a capture records): GET /capture_secrets serves it once
      # earned. filter_requires_and_contents_recursive also strips these at any depth.
      npc['usePayload'].delete('secret') if npc['usePayload'].is_a?(Hash)
      mappings = npc['eventMappings']
      return unless mappings.is_a?(Array)

      mappings.each do |mapping|
        next unless mapping.is_a?(Hash) && mapping['addCapture'].is_a?(Hash)

        mapping['addCapture'].delete('secret')
      end
    end

    # carry: only from rerender_for_new_case! (tooling markers of the copy it replaces).
    # strict_deal: a topic-clue deal that fails raises instead of leaving the case undealt (a new case keeps the old game).
    # avoid: the last mystery's signature (Play again). A game made by new_session (played_again_from) sets both.
    def generate_scenario_data(carry: nil, strict_deal: false, avoid: nil)
      # Only generate scenario data if it's not already set (e.g., in tests)
      return if self.scenario_data.present?

      # Build VM context only if mission requires VMs and we're in Hacktivity mode
      vm_context = if mission&.requires_vms? && BreakEscape::Mission.hacktivity_mode?
                     build_vm_context
      else
                     {}
      end

      # Add flags_by_vm and vm_ips from player_state for standalone mode. A context built from a
      # VmSet (Hacktivity) already holds the real flags and addresses, and the player's own
      # values never replace them. vm_ips is re-checked here as well as on POST /games, because
      # new_session and reset carry player_state forward from games created before that check.
      state = player_state.is_a?(Hash) ? player_state : {}
      unless vm_context['hacktivity_mode']
        if state['flags_by_vm'].present?
          vm_context['flags_by_vm'] = state['flags_by_vm']
        end
        vm_ips = VmIps.sanitise(state['vm_ips'], logger: Rails.logger)
        vm_context['vm_ips'] = vm_ips if vm_ips.present?
      end

      # Generate with VM context (or empty context for non-VM missions)
      self.scenario_data = mission.generate_scenario_data(vm_context)

      # player.pinnedSprite is tooling-only (see pinned_sprite): template output never carries it,
      # whatever was interpolated into the template. tools/playtest stamps it after create.
      self.class.strip_pinned_sprite!(scenario_data)
      self.class.strip_tts_scenario!(scenario_data)
      # A new case on Start over (rerender_for_new_case!) puts back the markers tooling stamped on
      # the old copy, before the preferences below read the pin.
      if carry&.dig('pinnedSprite')
        scenario_data['player'] = {} unless scenario_data['player'].is_a?(Hash)
        scenario_data['player']['pinnedSprite'] = carry['pinnedSprite']
      end
      scenario_data['ttsScenario'] = carry['ttsScenario'] if carry&.dig('ttsScenario')

      # Inject player preferences into scenario
      inject_player_preferences(self.scenario_data)

      # Personal quests (plan 3.4): a case with social.deduction.roleSets draws its cultists now, on the server, and
      # rewrites its cells, hearsay, documents and solution. Clues by topic (ENGINE_PLAN_A.md 2.5) are dealt after it.
      # Each returns at once without its block.
      if played_again_from
        strict_deal = true # never start a game with no mystery
        avoid = DeductionDeal.mystery_signature(played_again_from.scenario_data)
      end
      deal_new_mystery!(avoid: avoid, strict: strict_deal)
      # T5 tide events: their own seed, drawn after the case's, so case deals are unchanged. No-op without the block.
      deal_tide_events!(seed: DeductionDeal.new_seed)

      # Normalise the access model fields and stamp stable object IDs into
      # scenario_data now, once, so every downstream code path (item_in_room?,
      # apply_room_state_changes!, client fetch) reads the same data without ever
      # re-deriving it.
      prepare_scenario_data!
    end

    # Access model loader (docs/achitechture/ACCESS_MODEL_PLAN.md, section 3 and
    # step 1). For each room NPC: an existing rfidCard becomes creds.card when
    # creds.card is absent, and for an NPC with an account (creds.username) an
    # authored usePayload takes its address and secret from creds, so the password
    # has one home. A usePayload is never created: the author's usePayload is what
    # makes a capture route (section 5.6). Idempotent.
    def normalise_access_model!
      self.class.scenario_room_npcs(scenario_data).each { |npc| normalise_npc_access!(npc) }
    end

    def normalise_npc_access!(npc)
      card = npc['rfidCard']
      if card.is_a?(Hash) && (npc['creds'].nil? || npc['creds'].is_a?(Hash))
        npc['creds'] ||= {}
        npc['creds']['card'] = card.deep_dup unless npc['creds']['card'].is_a?(Hash)
      end

      return unless self.class.account_holder?(npc)

      payload = npc['usePayload']
      return unless payload.is_a?(Hash)

      creds = npc['creds']
      payload['address'] = creds['username']
      payload['secret'] = creds['password'] if creds['password'].is_a?(String)
    end

    # Write a stable 'id' field onto every scenario object and container item that
    # lacks one. Top-level objects mirror rooms.js: `${roomId}_${type}_${index}`.
    # Nested contents encode their full path: `${parent_id}_content_${index}`.
    # Called once at game creation so every ID is persisted to the DB and both
    # the server and client always read the same value without reconstruction.
    def stamp_scenario_object_ids!
      scenario_data['rooms']&.each do |room_id, room|
        room['objects']&.each_with_index do |obj, i|
          obj['id'] ||= "#{room_id}_#{obj['type']}_#{i}"
          stamp_contents_ids!(obj)
        end

        # Review R4 m1: a room NPC's held item with no id gets `<npcId>_held_<n>`, so a KO
        # drop has a stable identity: a retried drop is not stored twice, and one that never
        # landed is listed in koDropPending after a reload (npc_held_item_delivered?)
        room['npcs']&.each do |npc|
          next unless npc.is_a?(Hash) && npc['id'].is_a?(String) && npc['itemsHeld'].is_a?(Array)

          npc['itemsHeld'].each_with_index do |held, i|
            next unless held.is_a?(Hash)

            held['id'] ||= "#{npc['id']}_held_#{i}"
            stamp_contents_ids!(held)
          end
        end
      end

      # Resources' contents (slice 9.3a): `<resourceId>_content_<n>`.
      stamp_resource_content_ids!

      # Account profiles (access model 5.1): `<profile>_content_<n>`, nested as above.
      profiles = scenario_data['accountProfiles']
      return unless profiles.is_a?(Hash)

      profiles.each do |profile_id, profile|
        next unless profile.is_a?(Hash) && profile['contents'].is_a?(Array)

        profile['contents'].each_with_index do |item, i|
          next unless item.is_a?(Hash)

          item['id'] ||= "#{profile_id}_content_#{i}"
          stamp_contents_ids!(item)
        end
      end
    end

    # Recursively stamp IDs on items nested inside a container's 'contents' array.
    def stamp_contents_ids!(parent_obj)
      parent_obj['contents']&.each_with_index do |item, i|
        item['id'] ||= "#{parent_obj['id']}_content_#{i}"
        stamp_contents_ids!(item) # recurse for sub-containers
      end
    end

    def initialize_player_state
      # Ensure player_state is always a hash
      self.player_state = {} unless self.player_state.is_a?(Hash)

      self.player_state['currentRoom'] ||= scenario_data['startRoom']
      self.player_state['unlockedRooms'] ||= [scenario_data['startRoom']]
      self.player_state['unlockedObjects'] ||= []

      # Ensure inventory is always an array, even if it was corrupted
      unless self.player_state['inventory'].is_a?(Array)
        self.player_state['inventory'] = []
      end

      fill_start_inventory!

      self.player_state['encounteredNPCs'] ||= []
      self.player_state['globalVariables'] ||= {}
      self.player_state['biometricSamples'] ||= []
      self.player_state['biometricUnlocks'] ||= []
      self.player_state['bluetoothDevices'] ||= []
      self.player_state['notes'] ||= []
      self.player_state['health'] ||= 100

      # VM/Flag tracking fields
      self.player_state['submitted_flags'] ||= []       # Array of submitted flag strings
      self.player_state['flag_rewards_claimed'] ||= []  # Track claimed rewards
      self.player_state['pending_events'] ||= []        # Events to emit on next sync

      # Dynamic room state tracking (delta overlay on scenario_data)
      self.player_state['room_states'] ||= {}           # Hash of room modifications
      self.player_state['npc_given_items'] ||= {}       # npc_id => items that NPC has handed to the player

      # Access model (5.3): sessions, sign-in failures and lockouts, copied files and
      # recorded card copies. Not preserved by a reset.
      ACCESS_STATE_DEFAULTS.each { |key, empty| self.player_state[key] ||= empty.dup }

      # Ops log clock stamp (OPS_LOG_ROWS_PLAN 13.4): seeded only for a scenario with logSources, and the
      # key is the opt-in marker for the sync and bootstrap refreshes from then on.
      if scenario_data.is_a?(Hash) && scenario_data['logSources'].is_a?(Hash)
        self.player_state['opsLogClockAt'] ||= OpsLog.clock
      end

      # Imported globals (CarryOver): their values and the read-only list.
      apply_imported_globals_to_state

      # Worn globals (Wearables): read-only to sync_state from the start
      refresh_wearable_globals!

      # Gated-door credit (GATED_DOOR §3.4, §7): derive the server-owned credit globals and the
      # server-completed-only task ids once, from scenario_data (loaded here at creation), and
      # memoise them into player_state. sync_state then reads them from the narrow player_state
      # load and never reloads scenario_data (the sync-deltas / SYNC SIZE rule). Both are bounded,
      # server-written only, and never grow per sync. A game created without this code (before this
      # change) has no memo; its sync-path readers fall back to [] safely (its scenario predates
      # creditOnPass, so it credits nothing).
      if scenario_data.is_a?(Hash)
        self.player_state['serverCreditGlobals'] = self.class.credit_global_names_in(scenario_data)
        self.player_state['serverCompletedOnly'] = self.class.completed_only_task_ids_in(scenario_data)
        # P10-S2 (deduction plan §4.4): only a case seeds the memo
        if scenario_data.dig('social', 'deduction').is_a?(Hash)
          self.player_state['serverDeductionGlobals'] = self.class.deduction_global_names_in(scenario_data)
        end
        seed_doom_state!(scenario_data) # doom bar: the record and memos, only for a doom scenario
        seed_topic_opening! # clues by topic: the free first clue, only with topicClues and a deal
        seed_tide_events_state!(scenario_data) # T5: the run state from the saved deal, only with tideEvents and the bar
        seed_lure_globals!(scenario_data) # LJ-B: the landed globals of serverJudge lures, only when there are any
        seed_reset_mail_globals!(scenario_data) # personal quests slice 2: the reset-opened mailbox globals, only when there are any
        seed_helpdesk_burn_globals!(scenario_data) # a desk's onFailGlobal, only when a desk names one
        seed_quest_closed_by_globals!(scenario_data) # a personal quest's closedBy (sticky-true on sync), only when one names it
        seed_influence_watch!(scenario_data) # influence: the globals a sync must act on, only with influence
        seed_hearsay_stance_vars!(scenario_data) # hearsay deal: the engine-set stance ink VARs a sync must refuse
        seed_record_global_memos! # EH1: held-item and carried-record global names, only when declared
        seed_shot_rounds! # EH1 revolver: the full rounds count, only with social.deduction.shot (both Start overs land here)
      end
      # influence: seed inf_* now, so the role baseline below includes them
      refresh_topic_clue_globals! if scenario_data.is_a?(Hash) && influence_on?
      # EH1 roles, last so the baseline sees every global seeded above (no-op without playerRoles)
      seed_player_role_state!
    end

    # The start items into an empty inventory (initialize_player_state; the role pick calls it
    # again after emptying the inventory, so a role's kit joins the shared one).
    def fill_start_inventory!
      # Initialize starting items from scenario (only if inventory is empty)
      # This prevents duplicates if initialize_player_state is called multiple times
      if scenario_data && scenario_data['startItemsInInventory'] && self.player_state['inventory'].empty?
        start_items = scenario_data['startItemsInInventory']
        if start_items.is_a?(Array)
          # Stored already filtered, as a picked-up item is (canonical_inventory_item): a
          # locked start item's answer (requires, combination, cryptexConfig.answer) never
          # enters player_state, so no inventory echo can ship it (code review R2 M2). No
          # server check reads a lock answer or locked contents from this copy (keys match
          # on key_id and opens_lock, which the filter keeps).
          start_items.each do |item|
            if item.is_a?(Hash)
              copy = item.deep_dup
              filter_requires_and_contents_recursive(copy)
              # The filter strips `credential` (forgeable); restore it from the scenario's
              # own definition so a credential start item still proves `held` (K1 live fix).
              restamp_item_credential!(copy)
              self.player_state['inventory'] << copy
            else
              self.player_state['inventory'] << item
            end
          end
        else
          Rails.logger.warn "[BreakEscape] startItemsInInventory is not an Array: #{start_items.class}"
        end
      end
      sync_held_item_globals! # EH1: a start or role kit item counts as held
    end

    def set_started_at
      self.started_at ||= Time.current
    end

    def set_scoring_totals
      return unless scenario_data.present?

      objectives = scenario_data['objectives'] || []

      self.total_tasks = objectives.sum { |aim| (aim['tasks'] || []).count { |task| !task_unscored?(task) } }
      self.total_aims = objectives.count { |aim| !aim_unscored?(aim) }

      Rails.logger.info "Game #{id}: Set total_tasks=#{total_tasks}, total_aims=#{total_aims}"
    end

    # Build VM context from player_state vm_set_id (Hacktivity mode only)
    def build_vm_context
      # CRITICAL: player_state may still be a JSON string during callbacks
      # Ensure it's a hash before attempting to access it
      state = player_state.is_a?(Hash) ? player_state : {}
      vm_set_id = state['vm_set_id']

      return {} unless vm_set_id && BreakEscape::Mission.hacktivity_mode?

      vm_set = ::VmSet.find_by(id: vm_set_id)
      return {} unless vm_set

      # Eager-load associations to avoid N+1 queries
      sec_gen_batch = vm_set.sec_gen_batch

      # Build context hash for ERB template
      {
        'vm_set_id' => vm_set.id,
        'vms' => vm_set.vms.map do |vm|
          {
            'id' => vm.id,
            'title' => vm.title,
            'ip' => vm.ip_address,
            'enable_console' => vm.respond_to?(:enable_console) ? vm.enable_console : false,
            # event_id and sec_gen_batch_id come from the vm_set's batch, not the VM itself
            'event_id' => sec_gen_batch.event_id,
            'sec_gen_batch_id' => sec_gen_batch.id
          }
        end,
        # flags_by_vm is a hash of vm_title => [flag_key, ...] used by flags_for_vm() in ERB templates
        'flags_by_vm' => extract_flags_by_vm(vm_set),
        'hacktivity_mode' => true
      }
    end

    # Build a hash of vm_title => [flag_key, ...] for use in ERB scenario templates.
    # In Hacktivity, flags belong to individual VMs (not to SecGenBatch).
    def extract_flags_by_vm(vm_set)
      vm_set.vms.each_with_object({}) do |vm, hash|
        flags = vm.flags.to_a
        ordered =
          if flags.any? && flags.all? { |f| f.respond_to?(:position) && !f.position.nil? }
            # Stable: order by the flag's document position in SecGen's flag_hints.xml
            # (recorded at ingest by ReadSecgenFlagsJob). This makes flag_1..flag_N match
            # SecGen document order, i.e. the order the scenario task/reward texts and
            # standalone mode (Mission.parse_flag_hints_xml) both use. No reversal.
            flags.sort_by(&:position)
          else
            # Legacy sets whose flag positions were never recorded (ingested before the
            # document-order fix and not yet backfilled): fall back to the historical
            # id-order-reversed behaviour so they are no worse than before. Backfill with
            # Hacktivity's backfill_flag_positions rake task to make these stable too.
            flags.sort_by(&:id).reverse
          end
        hash[vm.title] = ordered.map(&:flag_key)
      end
    end

    # Inject player preferences into scenario data
    def inject_player_preferences(scenario_data)
      player_pref = if player.respond_to?(:break_escape_preference)
                      player.break_escape_preference
      elsif player.respond_to?(:preference)
                      player.preference
      end

      return unless player_pref

      pinned = self.class.pinned_sprite_in(scenario_data)
      return unless player_pref.selected_sprite || pinned # Safety: don't inject if nil

      # Map simplified sprite name to actual filename. A saved starter sprite the
      # mission no longer offers becomes the mission's first character.
      sprite_filename = PlayerPreference.sprite_filename(pinned || player_pref.sprite_for_scenario(scenario_data))

      scenario_data['player'] ||= {}
      scenario_data['player']['spriteSheet'] = sprite_filename
      scenario_data['player']['displayName'] = player_pref.in_game_name
    end

    public

    # ==========================================
    # Flag Submission System
    # ==========================================

    # ==========================================
    # VM set state (D144)
    # ==========================================

    # The sentence a player sees when a released session refuses a new flag. Fixed text:
    # nothing a user or organisation supplies is ever put into it.
    VM_RELEASED_MESSAGE = "This session's VMs have been released, so new flags can't be scored here. " \
                          "Start the mission again to get fresh VMs."

    # The sentence a player sees when New Session is refused on a released game.
    VM_RELEASED_NEW_SESSION_MESSAGE = "This session's VMs have been released. Start the mission from the " \
                                      "mission page to get fresh VMs."

    # Build states that never count as a set the player holds. 'pending' is not in the list:
    # a set still building is the player's and is not released. This is wider than
    # Hacktivity's GameSlot#active_game_for, which still treats deleted (VMs archived),
    # removed (gone from the cluster) and build_stopped as active: those VMs cannot be used,
    # so the launcher must not offer them and new flags must not score. Hacktivity also tests
    # failed_to_revert by substring, so it is matched the same way (see below).
    VM_SET_RELEASED_BUILD_STATUSES = %w[error relinquished deleted removed build_stopped marked_broken
                                        failed_to_revert].freeze

    # The one place the host's VmSet is looked up for the state check, so tests can stub it
    # (the dummy app must keep ::VmSet undefined).
    def self.find_vm_set_record(id)
      return nil unless defined?(::VmSet)

      ::VmSet.find_by(id: id)
    end

    # The one source for this game's VM set id: the column first, then player_state. 0 = none.
    def vm_set_id_for_state
      raw_id = self[:vm_set_id].presence
      raw_id ||= player_state['vm_set_id'] if player_state.is_a?(Hash)
      raw_id.to_i
    end

    # Where this game stands with its VM set, worked out from the host's VmSet row on each
    # call (no column, no migration):
    #   :none     standalone mode, a VM-free mission, or no VM set on the game. Unchanged.
    #   :live     the set exists, belongs to the player (or their team) and is not released.
    #   :released anything else: relinquished, errored, gone, or held by someone else.
    def vm_set_state
      return :none unless BreakEscape::Mission.hacktivity_mode?

      id = vm_set_id_for_state
      return :none unless id.positive?

      record = self.class.find_vm_set_record(id)
      return :released unless record
      return :released if record.respond_to?(:relinquished) && record.relinquished
      status = record.try(:build_status).to_s
      return :released if VM_SET_RELEASED_BUILD_STATUSES.include?(status) || status.include?('failed_to_revert')
      return :released unless vm_set_held_by_player?(record)

      :live
    end

    # What a released session says to a new flag, or nil when the flag may go on (any state
    # other than :released; a flag this game already holds; a flag already solved on its old
    # set, which creates no new score).
    def released_flag_refusal(flag_key)
      return nil unless vm_set_state == :released
      return nil if flag_submitted?(flag_key)
      return nil if hacktivity_flag_solved?(flag_key)

      { success: false, message: VM_RELEASED_MESSAGE, reason: 'vm_released' }
    end

    # Submit a CTF flag
    def submit_flag(flag_key)
      # Check if already submitted
      if flag_submitted?(flag_key)
        # Backward compat: a flag previously consumed by the wrong station (under old
        # buggy code where find_flag_station_for_flag missed launch-device room objects)
        # may already be solved in the Hacktivity DB. Check the DB directly — if the
        # flag is solved there, allow game-side processing (task completions, rewards)
        # to proceed. The caller skips re-calling FlagService in this case.
        if BreakEscape::Mission.hacktivity_mode? && hacktivity_flag_solved?(flag_key)
          return { success: true, message: 'Flag accepted!', already_in_hacktivity: true }
        end
        return { success: false, message: 'Flag already submitted', reason: 'already_submitted' }
      end

      # Validate flag exists in scenario
      valid_flags = extract_valid_flags_from_scenario
      unless valid_flags.any? { |f| f.downcase == flag_key.downcase }
        return { success: false, message: 'Invalid flag', reason: 'invalid' }
      end

      # A released set: a flag already solved on it is recorded here with no new score
      # (the caller skips the host's scoring); any other flag is refused (D144).
      if vm_set_state == :released
        refusal = released_flag_refusal(flag_key)
        return refusal if refusal

        player_state['submitted_flags'] ||= []
        player_state['submitted_flags'] << flag_key
        save!
        return { success: true, message: 'Flag accepted!', already_in_hacktivity: true }
      end

      # Submit to Hacktivity if in Hacktivity mode
      if BreakEscape::Mission.hacktivity_mode? && player_state['vm_set_id'].present?
        result = submit_to_hacktivity(flag_key)
        return result unless result[:success]
      end

      # Track submission
      player_state['submitted_flags'] ||= []
      player_state['submitted_flags'] << flag_key
      save!

      { success: true, message: 'Flag accepted!' }
    end

    # Conclude the mission because the client says the story has ended.
    #
    # The division of trust: the CLIENT decides when the story is over (it owns
    # the debrief conversation, the credits, the narrative), and the SERVER
    # decides whether the technical work that the story is not allowed to skip
    # was actually done. The scenario declares that work on its
    # missionConclusion aim as `concludeRequires`; when a scenario declares
    # nothing, the client is trusted outright and reaching the end of the story
    # is the whole condition.
    #
    # It deliberately does NOT gate on story progress. Gating conclusion on a
    # story-task list once stranded a finished m02 run in `in_progress` forever
    # because a single gate task had only one completion route. Story tasks feed
    # the score (calculate_task_score is
    # proportional, so unfinished work already costs marks); they do not decide
    # whether the player is allowed to have reached the end.
    #
    # Returns { concluded:, already:, missing: } — `missing` lists the unmet
    # requirements so the client can tell the player what is outstanding
    # instead of showing credits that do not count.
    def conclude_mission!
      aim = scenario_data['objectives']&.find { |a| a['missionConclusion'] }
      return { concluded: false, already: false, missing: ['no missionConclusion aim in scenario'] } if aim.nil?

      adopt_legacy_restart!
      if mission_concluded_at.present?
        # The credits of a game that had already concluded (the aim's tasks got
        # there first, or a Restart replay): refresh the story snapshot later
        # missions import, so it holds the debrief's final choices. Only when the
        # story globals the ending needs are set again, so a half-finished replay
        # can't overwrite a full run. Never refuses the credits, and touches only
        # player_state: no score, completed_at or completion hook.
        if conclude_story_globals_met?(aim)
          write_story_snapshot
          save!
        end
        close_restarted_run!(aim)
        return { concluded: true, already: true, missing: [] }
      end

      missing = unmet_conclude_requirements(aim)
      return { concluded: false, already: false, missing: missing } if missing.any?

      # accusation.searchBody: only once the gate has passed (a refused conclude settles nobody), and before the score
      # is counted. The gate is not read again: the settle alone never decides the ending.
      deduction_settle_before_end!
      score_topic_case! # topicClues.score: before the score is counted

      now = Time.current
      self.mission_concluded_at = now
      self.status               = 'completed'
      self.completed_at         = now
      self.score                = calculate_task_score.round
      player_state[RUN_RESTARTED_KEY] = false
      write_story_snapshot # CarryOver
      save!

      { concluded: true, already: false, missing: [] }
    end

    # Close a restarted run that reached its credits: the key goes false and the row
    # saves. The column, status and score are the host record and stay as they are.
    def close_restarted_run!(aim)
      return unless run_restarted? && restarted_run_may_reconclude?(aim)

      player_state[RUN_RESTARTED_KEY] = false
      save!
    end

    # D1 (plan section 7): the credits route stays lenient on a restarted run, as it
    # is for any game whose column is set. Returning `unmet_conclude_requirements(aim).empty?`
    # here is the one-line change that open question 5 option (b) would make.
    def restarted_run_may_reconclude?(_aim)
      true
    end

    # Evaluate a missionConclusion aim's `concludeRequires` block. An absent or
    # empty block means the scenario trusts the client and nothing is unmet.
    #
    #   "concludeRequires": {
    #     "tasksCompleted": ["submit_ssh_flag", ...],   # server-validated flag tasks
    #     "globals":        ["backdoor_fully_exploited"] # scenario globals
    #   }
    #
    # tasksCompleted is the server-authoritative form: those task records are
    # written only after validate_flag_submission has checked the flag against
    # the scenario's targetFlags. globals are client-reported and so are the
    # weaker form — use them for story state, not for gating technical work.
    def unmet_conclude_requirements(aim)
      requires = aim['concludeRequires']
      return [] if requires.blank?

      missing = []

      Array(requires['tasksCompleted']).each do |task_id|
        status = player_state.dig('objectivesState', 'tasks', task_id, 'status')
        missing << "task:#{task_id}" unless status == 'completed'
      end

      Array(requires['globals']).each do |var|
        missing << "global:#{var}" unless player_state.dig('globalVariables', var) == true
      end

      # Server trust S1: records only the server writes (rooms, flags, sign-ins, server-credited
      # tasks). Opt-in per scenario; ServerEvidence fails closed on a malformed spec.
      if requires.key?('evidence')
        missing.concat(BreakEscape::ServerEvidence.unmet(self, requires['evidence']).map { |m| "evidence:#{m}" })
      end

      missing
    end

    # The concludeRequires.evidence of the scenario's missionConclusion aim, or nil (server trust S1).
    def conclusion_evidence_spec
      self.class.conclusion_evidence_spec_in(scenario_data.is_a?(Hash) ? scenario_data['objectives'] : nil)
    end

    # From an aim list (the bulk score path plucks only scenario_data->'objectives').
    def self.conclusion_evidence_spec_in(objectives)
      aim = Array(objectives).find { |a| a.is_a?(Hash) && a['missionConclusion'] }
      requires = aim.is_a?(Hash) ? aim['concludeRequires'] : nil
      return nil unless requires.is_a?(Hash) && requires.key?('evidence')

      # Any key present gates the score, even a blank or malformed value: unmet_conclude_requirements
      # refuses such a spec for good (ServerEvidence fails closed), so the cap must hold as well.
      spec = requires['evidence']
      spec.nil? ? {} : spec
    end

    # Will a reload of this game replay the credits? True only for a concluded game whose conclusion aim (the
    # first aim with a truthy missionConclusion) has a conclusionScreen of type bond_visualiser. The client twin
    # is willReplayCredits (public/break_escape/js/ui/load-gates.js). Safe on any scenario shape.
    def replays_credits?
      return false unless run_concluded? && scenario_data.is_a?(Hash)

      objectives = scenario_data['objectives']
      aim = objectives.is_a?(Array) ? objectives.find { |a| a.is_a?(Hash) && a['missionConclusion'] } : nil
      screen = aim.is_a?(Hash) ? aim['conclusionScreen'] : nil
      screen.is_a?(Hash) && screen['type'] == 'bond_visualiser'
    end

    # Server trust S2: true while the scenario declares concludeRequires.evidence and the server
    # has not accepted the conclusion. The score is then held at ScoreBreakdown::PRE_CONCLUSION_CAP.
    # Runs inside complete_task!, which the viaPass credit reaches from sync_state's narrow row
    # (no scenario_data column), so the record is made whole first; never read the attribute bare.
    def conclusion_gated?
      ensure_scenario_data_loaded!
      return false if mission_concluded_at.present?

      !conclusion_evidence_spec.nil?
    end

    # Check if flag was already submitted
    def flag_submitted?(flag_key)
      player_state['submitted_flags']&.any? { |f| f.downcase == flag_key.downcase }
    end

    private

    # Extract valid flags from scenario data (flag-station objects)
    def extract_valid_flags_from_scenario
      flags = []

      # Check standalone flags first (flat list for backward compatibility)
      if player_state['standalone_flags'].present?
        flags.concat(player_state['standalone_flags'])
      end

      # Check flags_by_vm (new XML-based format)
      if player_state['flags_by_vm'].present?
        player_state['flags_by_vm'].each_value do |vm_flags|
          flags.concat(vm_flags) if vm_flags.is_a?(Array)
        end
      end

      # Extract from top-level flags section (reference-based system — primary source)
      if scenario_data['flags'].is_a?(Hash)
        scenario_data['flags'].each_value do |vm_flags|
          flags.concat(vm_flags.values.compact) if vm_flags.is_a?(Hash)
        end
      end

      # Extract from flag-station and launch-device objects in scenario (backward compat: literal values only)
      scenario_data['rooms']&.each do |_room_id, room|
        room['objects']&.each do |obj|
          next unless obj['type'] == 'flag-station' || obj['type'] == 'launch-device'
          obj['flags']&.each { |f| flags << f unless f.include?(':') }
        end
      end

      flags.uniq
    end

    # Check whether this flag is already solved in the Hacktivity Flag DB.
    # Used for backward compat when a flag was previously consumed by the wrong
    # station but already counted in Hacktivity.
    def hacktivity_flag_solved?(flag_key)
      return false unless defined?(::Flag) && vm_set_id_for_state.positive?

      vm_set = self.class.find_vm_set_record(vm_set_id_for_state)
      return false unless vm_set

      ::Flag.joins(:vm)
            .where('vms.vm_set_id': vm_set.id)
            .where('lower(flags.flag_key) = ?', flag_key.downcase)
            .where(solved: true)
            .exists?
    end

    # Submit flag to Hacktivity's FlagService
    def submit_to_hacktivity(flag_key)
      return { success: false, message: 'FlagService not available' } unless defined?(::FlagService)
      return { success: false, message: 'No VM set associated' } unless vm_set_id_for_state.positive?

      vm_set = ::VmSet.find_by(id: vm_set_id_for_state)
      return { success: false, message: 'VM set not found' } unless vm_set

      # Find the specific VM that owns this flag — FlagService.process_flag takes a VM, not a user
      target_vm = vm_set.vms.find do |vm|
        vm.flags.any? { |f| f.flag_key.downcase == flag_key.downcase }
      end
      return { success: false, message: 'Flag not found in VM set' } unless target_vm

      begin
        # FlagService.process_flag(vm, submitted_flag, user, flash)
        mock_flash = {}
        ::FlagService.process_flag(target_vm, flag_key, vm_set.user || player, mock_flash)
        { success: true, message: mock_flash[:notice] || 'Flag submitted to Hacktivity' }
      rescue StandardError => e
        Rails.logger.error "[BreakEscape] FlagService error: #{e.message}"
        { success: false, message: 'Error submitting flag to Hacktivity', retryable: true }
      end
    end
  end
end
