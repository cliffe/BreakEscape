require 'open3'

module BreakEscape
  class GamesController < ApplicationController
    # S8b unit 13 (helpdesk): the request route lives in the concern. Included before the
    # set_format_header re-prepend below so that callback stays first.
    include BreakEscape::HelpdeskActions
    include BreakEscape::WritableCardActions # EH1 blank cards
    include BreakEscape::TechniqueDeductionActions # EH1: a technique worked out from evidence
    include BreakEscape::TechniqueHintActions # EH1: "Show techniques that fit"

    helper PlayerPreferencesHelper
    helper CompanionHelper

    # --- S8c unit 14: second step on any lock (one block; helpers in lock_step_requests.rb) ---
    include BreakEscape::LockStepRequests
    # --- end S8c unit 14 ---

    # Phaser.js creates blob-URL web workers (physics, audio) and uses eval
    # internally. Fonts are loaded via direct <link> tags (no JS loader) so
    # no CDN script allowlist is needed beyond self/https.
    #
    # unsafe-inline is included as a fallback for standalone mode (no nonce
    # generator configured). When the host app (e.g. Hacktivity) provides a
    # nonce, modern browsers see 'nonce-xxx' in the header and automatically
    # ignore unsafe-inline — so there is no security regression in mounted mode.
    content_security_policy do |policy|
      policy.default_src :self, :https
      policy.font_src    :self, :https, :data
      policy.img_src     :self, :https, :data, :blob
      policy.object_src  :none
      policy.script_src  :self, :https, :unsafe_eval, :unsafe_inline, :blob
      policy.style_src   :self, :https, :unsafe_inline
      policy.connect_src :self, :https, "wss:"
      policy.media_src   :self, :https, :data, :blob
      policy.worker_src  :self, :blob
    end

    before_action :set_game, only: [:show, :scenario, :scenario_map, :ink, :room, :container, :update_room, :unlock, :inventory, :objectives, :capture_secrets, :captured_passwords, :found_mail, :osint_texts, :case_outcome, :end_choices, :keyring, :complete_task, :skip_task, :update_task_progress, :unlock_objective, :submit_flag, :tts, :reset, :new_session, :vm_panel, :vm_set_panel, :unlock_vm_console, :conclude_mission,
                                        :login, :mfa_device, :mfa_verify, :mfa_prompt, :mfa_phone, :mfa_approve, :logout, :lock_session, :login_accounts, :clone_card, :network, :network_plant, :network_unplug, :network_implant, :network_join, :network_scan, :network_check, :network_confirm, :network_technique, :network_look,
                                        :log_rows, :log_read, :log_row, :crack, :harvest_credentials,
                                        :npc_frustration, :npc_workaround, :feed_post, :friendface_phone, :wear, :pin_dust, :dispense, :se_landing_page, :se_phish_send, :se_lure_send,
                                        :helpdesk_request, # S8b unit 13
                                        :deduction_fact, :deduction_ask, :deduction_breakin, :deduction_log_pick, :deduction_records_pick, :deduction_quest_ask, :deduction_moment, :deduction_favour_ask, # P10-S1; ask, breakin: clue rules plan B 3.2, 3.3
                                        :deduction_verdict, :deduction_close, :deduction_retry, :deduction_favour, :deduction_quest, :deduction_quest_steps, :deduction_reach, # P10-S2; quest: personal quests S4; quest_steps: S6b read-only
                                        :deduction_finish, # P10-S3
                                        :deduction_accuse, :deduction_settle, :deduction_go_below, :deduction_report_in, :deduction_rite, # personal quests S5; rite: S6c read-only
                                        :deduction_shot, # EH1: the revolver's shot (T4 4.4)
                                        :doom_add, # doom bar (doom_tick takes the narrow row, below)
                                        :mythos_hint, # Mythos hints on locked doors and objects (MythosHints)
                                        :mythos_clue, # Mythos people run: case posts as hearsay (MythosClues)
                                        :mythos_read, # Mythos reads mail it broke into (MythosReads)
                                        :role_page, :choose_role, # EH1: choose a role
                                        :difficulty_page, :choose_difficulty, # EH start screens
                                        :writable_cards, :make_writable_card, # EH1: blank cards
                                        :technique_deductions, :answer_technique_deduction, # EH1: worked out
                                        :technique_hints, :set_technique_hints] # EH1: the player's matching switch
    # A host may also route the game page under its own address (Hacktivity: /hacktivities/:event_id/play/mission/:id,
    # inside a Game event's web app scope). The game must belong to that event: any other pair is a 404.
    # set_game runs that check (require_game_in_host_event) before it authorises.
    # Review R2 n1: runs before set_game, whose params[:id] parses the whole JSON body, so the
    # cap limits parse cost as well as report cost. Reads only the Content-Length header.
    prepend_before_action :refuse_oversized_body, only: [:npc_frustration, :clone_card, :inventory]
    # Step 7: re-prepend the format header after the prepend above, so it is restored to the front
    # of this controller's callback chain (a later prepend goes in front). A Rails test asserts
    # set_format_header is the first before callback of every engine controller except the static one.
    prepend_before_action :set_format_header


    # Actions that read-modify-write @game.player_state and then save! need a
    # row lock, or two concurrent requests for the same game (e.g. a single
    # client event that fires several completeTask calls without awaiting
    # each other) can race: both load the same pre-update player_state, and
    # whichever save! commits last silently overwrites the other's change.
    #
    # FUTURE IMPROVEMENT (not yet needed — no evidence of lock contention):
    # complete_task and submit_flag are the only two of these actions whose
    # writes depend on reading *multiple* player_state keys to decide what to
    # write (check_aim_completion / check_mission_conclusion evaluate every
    # task in an aim, and gate tasks that can belong to a different aim, before
    # deciding whether to flip a status or bump objectives_completed/score).
    # That's exactly the kind of compound, conditional read-then-write that
    # can't be expressed as a single atomic per-path SQL update — Postgres's
    # own row-level MVCC can't help you if the *decision* of what to write
    # requires Ruby-side business logic across several keys.
    #
    # The other actions here (container, sync_state, update_room, unlock,
    # update_task_progress, reset, new_session) only set or append to a single
    # independent JSON path each time (currentRoom, a note, an unlocked room
    # id, a task's progress counter, etc.) — two concurrent writers touching
    # *different* paths don't need to be serialized at all. If this lock ever
    # shows up as real contention, those actions are the candidates to move to
    # atomic per-path writes (e.g. Postgres jsonb_set in a single UPDATE) and
    # drop from this list, narrowing the locked surface down to just
    # complete_task/submit_flag. Doing so means bypassing/reimplementing the
    # ActiveRecord callbacks these actions currently get for free via a normal
    # save! (e.g. after_commit :fire_completion_callback relies on
    # previous_changes, which raw update_all doesn't populate), and writing
    # parallel SQL for the SQLite test adapter (no jsonb_set there) — so treat
    # this as a scoped, deliberate optimization to reach for if lock
    # contention is actually observed, not a default to prefer today.
    # inventory and room are on this list because they were found off it, the
    # expensive way. One ink line can fire #complete_task, #complete_task and
    # #give_item together, which the client sends as three parallel POSTs. The
    # two task writes took the lock; the unlocked inventory add read
    # player_state before them and saved after, discarding both. Game 1022 lost
    # seven tasks that way -- including talk_to_gary, an ending gate at the
    # time, so the mission could never conclude -- while every request
    # returned 200.
    #
    # The signature is a game whose tasks_completed counter exceeds the number
    # of entries in objectivesState.tasks: the counter is its own column and
    # survives the partial write, the JSON blob does not. Note this is not the
    # SQLite BusyException that was blamed for the same symptom earlier. Moving
    # to Postgres removed the error, not the race: the losing writer now
    # succeeds silently, so a client-side retry never fires.
    #
    # room is here for the same reason -- track_npc_encounters appends to
    # encounteredNPCs and saves, and npc_conversation tasks validate against
    # that list, so losing an entry rejects a legitimate completion.
    #
    # login, logout and clone_card write sessions, sign-in failures and card copies
    # (access model, section 6), so they take the lock like unlock. network_plant and
    # network_unplug write footholds, the inventory and sessions (slice 9.3a, section 5).
    # se_landing_page (phish evidence Route 1) records the build into seLandingPages and
    # save!s the whole player_state. The client fires its POST right after the attach sync,
    # so the two race: the unlocked POST read player_state before the sync committed, added
    # its own key and saved its stale copy back, reverting the sync's globalVariables
    # se_landing_pages.built to false (observed on the branch; main has no such route). It
    # takes the lock so it reloads under it, like the others.
    # dispense reads the inventory to keep one item of each kind held, then saves the whole
    # player_state: unlocked, two parallel dispenses both passed the hold check, and a
    # dispense saved over an inventory POST or sync_state that committed after set_game.
    around_action :unmask_rollback_failure_around, only: [:sync_state, :doom_tick]
    around_action :with_game_lock, only: [:container, :update_room, :unlock, :complete_task, :skip_task, :update_task_progress, :unlock_objective, :submit_flag, :reset, :new_session, :inventory, :room,
                                          :login, :logout, :lock_session, :clone_card, :network_plant, :network_unplug, :network_implant, :network_join, :network_scan, :network_check, :network_confirm, :network_technique, :network_look,
                                          :npc_frustration, :npc_workaround, :feed_post, :wear, :pin_dust, :se_landing_page, :se_phish_send, :se_lure_send, :dispense,
                                          :deduction_fact, :deduction_ask, :deduction_breakin, :deduction_log_pick, :deduction_records_pick, :deduction_quest_ask, :deduction_moment, :deduction_favour_ask, :deduction_verdict, :deduction_close, :deduction_retry, :deduction_favour, :deduction_quest,
                                          :deduction_finish, :deduction_accuse, :deduction_settle, :deduction_go_below, :deduction_report_in, :log_read,
                                          :deduction_shot,
                                          :choose_role, :choose_difficulty]

    # GET /games/new?mission_id=:id
    # Show VM set selection page for VM-required missions
    def new
      @mission = Mission.find(params[:mission_id])
      authorize @mission, :create_game? if defined?(Pundit)

      if @mission.requires_vms?
        @available_vm_sets = @mission.valid_vm_sets_for_user(current_player)
        @existing_games = Game.where(player: current_player, mission: @mission)
      end
    end

    # POST /games
    # Create a new game instance for a mission
    def create
      @mission = Mission.find(params[:mission_id])
      authorize @mission, :create_game? if defined?(Pundit)

      # Build initial player_state with VM/flag context
      initial_player_state = {}

      # Hacktivity mode with VM set
      if params[:vm_set_id].present? && defined?(::VmSet)
        vm_set = ::VmSet.find_by(id: params[:vm_set_id])
        return render json: { error: 'VM set not found' }, status: :not_found unless vm_set

        # Validate VM set belongs to user and matches mission
        if BreakEscape::Mission.hacktivity_mode?
          unless @mission.valid_vm_sets_for_user(current_user).include?(vm_set)
            return render json: { error: 'Invalid VM set for this mission' }, status: :forbidden
          end
          initial_player_state['vm_set_id'] = vm_set.id
        else
          # Standalone mode - vm_set_id shouldn't be used
          Rails.logger.warn "[BreakEscape] vm_set_id provided but not in Hacktivity mode, ignoring"
        end
      end

      # Standalone lab configuration (VM IPs, flag hints) comes from the player's own form, so it
      # is accepted only in standalone mode. In Hacktivity mode the VmSet supplies the addresses
      # and flags, and a client value would override them (vm_context, Game#generate_scenario_data).
      standalone_config = !BreakEscape::Mission.hacktivity_mode?
      if !standalone_config && (params[:vm_ips_json].present? || params[:flag_hints_xml].present? ||
                                params[:standalone_flags].present?)
        Rails.logger.warn '[BreakEscape] standalone VM/flag config sent in Hacktivity mode, ignoring'
      end

      # Standalone mode with VM IPs JSON: safe VM names and plain IP addresses only (VmIps).
      if standalone_config && params[:vm_ips_json].present?
        vm_ips = VmIps.parse(params[:vm_ips_json], logger: Rails.logger)
        initial_player_state['vm_ips'] = vm_ips if vm_ips.present?
      end

      # Standalone mode with XML flag hints (Hacktivity mode: flags come from the VmSet)
      if standalone_config && params[:flag_hints_xml].present?
        flags_by_vm = Mission.parse_flag_hints_xml(params[:flag_hints_xml])
        initial_player_state['flags_by_vm'] = flags_by_vm
        # Also store flat list for backward compatibility
        initial_player_state['standalone_flags'] = flags_by_vm.values.flatten.uniq
      # Legacy: comma-separated flags (backward compatibility)
      elsif standalone_config && params[:standalone_flags].present?
        flags = if params[:standalone_flags].is_a?(Array)
                  params[:standalone_flags]
        else
                  params[:standalone_flags].split(',').map(&:strip).reject(&:blank?)
        end
        initial_player_state['standalone_flags'] = flags
      end

      # CRITICAL: Set player_state BEFORE save! so callbacks can read vm_set_id
      # Callback order is:
      # 1. before_create :generate_scenario_data_with_context (reads player_state['vm_set_id'])
      # 2. before_create :initialize_player_state (adds default fields)
      @game = Game.new(
        player: current_player,
        mission: @mission
      )
      @game.player_state = initial_player_state
      @game.save!

      # Check if player's sprite is valid for this scenario
      player_pref = current_player_preference || create_default_preference

      if !player_pref.sprite_selected?
        # No sprite selected - MUST configure
        flash[:alert] = 'Please select your character before starting.'
        redirect_to configuration_path(game_id: @game.id)
      elsif !player_pref.sprite_valid_for_scenario?(@game.scenario_data)
        # Sprite selected but invalid for this scenario
        flash[:alert] = 'Your selected character is not available for this mission. Please choose another.'
        redirect_to configuration_path(game_id: @game.id)
      else
        # All good - start game
        redirect_to game_page_path_for(@game)
      end
    end

    def show
      authorize @game if defined?(Pundit)
      @mission = @game.mission

      # Stored-game soft-lock migration (GATED_DOOR_SERVER_CHECK_PLAN.md §10). show is room-agnostic
      # and holds the full row, so this sees every split gated room in one pass before any room GET or
      # currentRoom sync, and before this request's auto-unlock. It is read-only (no lock) for every
      # game with nothing stuck, and takes its own row lock only for the one-time demotion of a stored
      # soft-locked game, so show keeps its lock-free read-only cost in the common case.
      @game.migrate_soft_locked_route_rooms!

      # Load player preference data for the in-game modal
      @player_preference = current_player_preference || create_default_preference
      @player_preference.scenario_context = @game.scenario_data
      @avatar_menu = @player_preference.avatar_menu

      # Guard: player must have selected a valid sprite before entering the game. A game carrying
      # the tooling-only pinned-sprite marker wears that sprite whatever the saved choice is
      # (Game#sprite_choice_problem returns nil for it); a missing or bogus marker is ignored.
      case @game.sprite_choice_problem(@player_preference)
      when :not_selected
        flash[:alert] = 'Please select your character before starting.'
        redirect_to configuration_path(game_id: @game.id) and return
      when :invalid
        flash[:alert] = 'Your selected character is not available for this mission. Please choose another.'
        redirect_to configuration_path(game_id: @game.id) and return
      end

      # EH1: a mission with playerRoles asks "What do you bring?" once, after the character and
      # before any play. Only a pick the server would take sends the player there (no loop).
      # Anyone, not only the player: a viewer's page would sync, and that would cost the player the pick.
      # EH start screens (startScreens: true): You, then Difficulty, before the role. The configuration
      # page's Save goes on to the Difficulty page (PlayerPreferencesController#update). Never for a
      # game under way (Game#start_screens_open?).
      # Anyone else (staff, observer) goes to the read-only Difficulty page: the configuration page
      # would save THEIR avatar and send them back here, round and round.
      if @game.difficulty_choice_needed?
        redirect_to(@game.player == current_player ? configuration_path(game_id: @game.id) : difficulty_page_game_path(@game))
        return
      end

      redirect_to role_page_game_path(@game) and return if @game.role_choice_needed?

      @shell_links = shell_links_for(@game)

      # Captured passwords button: which screens draw it (page config, names no value)
      @captured_passwords = @game.captured_passwords_flags

      # The resume screen's save list: this player's saves for this mission only, numbered by
      # creation order, with no player_state or scenario_data loaded (Game::SaveList). Hacktivity has
      # no resume screen, so there it is only the count (hasSiblings).
      hosted = BreakEscape::Mission.hacktivity_mode?
      @save_list = hosted ? Game.save_count_for(current_player, @mission) : Game.save_list_for(current_player, @mission, open: @game)

      # Debug logging
      Rails.logger.info "[BreakEscape] Loading game#show for player: #{current_player.class.name}##{current_player.id}"
      Rails.logger.info "[BreakEscape] Player preference: #{@player_preference.inspect}"
      Rails.logger.info "[BreakEscape] Selected sprite: #{@player_preference.selected_sprite.inspect}"
    end

    # POST /games/:id/reset
    # Resets the game session to the initial state, preserving mission context
    #
    # Wrapped in with_game_lock (see around_action above): reset_player_state!
    # overwrites player_state wholesale, so it must not race with any other
    # in-flight write to the same game. It doesn't read multiple keys to
    # decide what to write, so it's a candidate to drop the lock if this ever
    # moves to atomic per-path writes — see the FUTURE IMPROVEMENT note above.
    def reset
      authorize @game if defined?(Pundit)
      # Round-2 pick 10: a concluded game that a host owns keeps its completion and score, so a
      # hand-made POST cannot zero the score (and drop it off the leaderboard). No UI reaches
      # this; the host's own Restart says the same. Standalone games still restart.
      if @game.host_owns_score? && @game.mission_completed?
        return render json: { success: false, reason: 'concluded', error: 'Completed missions cannot be restarted.' },
                      status: :unprocessable_entity
      end

      # runIds: true only from a page that sends the run id back (session-restart-confirm.js);
      # anything else restarts as before, with no run id. It picks between those two only.
      # newCase: true only from the confirm's "New mystery" (deduction cases): the model decides
      # whether this game may re-deal and refuses otherwise. The reply never describes the deal.
      # A hosted player restarts from the host's own button, which keeps the case, so a hand-made
      # newCase is refused there too (the page never offers it: show.html.erb newCaseOffered).
      new_case = params[:newCase] == true
      raise Game::NewCaseRefused if new_case && BreakEscape::Mission.hacktivity_mode?

      @game.reset_player_state!(run_ids: params[:runIds] == true, new_case: new_case)
      render json: { success: true }
    rescue Pundit::NotAuthorizedError
      raise
    rescue Game::NewCaseRefused
      render json: { success: false, reason: 'one_case', error: 'This mission has one case only. Nothing was changed.' },
             status: :unprocessable_entity
    rescue Game::NewCaseRenderFailed => e
      render json: { success: false, reason: 'new_case_failed', error: e.message }, status: :internal_server_error
    rescue => e
      Rails.logger.error "[BreakEscape] reset error: #{e.message}"
      render json: { success: false, error: e.message }, status: :internal_server_error
    end

    # POST /games/:id/new_session
    # Creates a fresh game record for the same mission, preserving VM context
    #
    # Wrapped in with_game_lock (see around_action above): the abandon-the-old-
    # game update below must not race with another write still in flight
    # against @game. It's a single status field flip, not a cross-key
    # decision, so it's a candidate to drop the lock if this ever moves to
    # atomic per-path writes — see the FUTURE IMPROVEMENT note above. (The new
    # Game record created afterward needs no locking — it doesn't exist yet.)
    def new_session
      # new_session? asks the host's can_play_game too: a game the player may no longer play (an
      # unreleased mission whose playtest access ended) is refused here, before anything is
      # abandoned or created. Past this point the host has said yes, so a slot that
      # can_continue_in_slot refuses (an event that has ended) still gets an unlinked practice game.
      authorize @game if defined?(Pundit)

      # Play again pressed twice (the first answer lost or slow): the game just made from this finished one.
      # with_game_lock holds @game, so a second request waits for the first. Only on endChoices cases, and without
      # skip_resume, so the Resume/Start over screen is not skipped.
      if @game.status == 'completed' && @game.scenario_data['endChoices'] && (made = game_made_from(@game))
        return render json: { success: true, redirect_url: game_page_path_for(made) }
      end

      preserved_keys = %w[vm_set_id vm_ips flags_by_vm standalone_flags]
      initial_state = @game.player_state.is_a?(Hash) ? @game.player_state.slice(*preserved_keys) : {}

      # D144: a released set is never carried forward. A VM mission with no live set has
      # nothing to bind, so the player is sent back to start it again for fresh VMs. A VM-free
      # mission and standalone mode (state :none) copy exactly as before.
      if @game.vm_set_state == :released
        return render json: { success: false, reason: 'vm_released', error: Game::VM_RELEASED_NEW_SESSION_MESSAGE },
                      status: :unprocessable_entity
      end

      # A deal that fails makes no game and leaves this one as it was, so both writes share a savepoint.
      new_game = nil
      Game.transaction(requires_new: true) do
        # Abandon the current game before creating a new one.
        # The unique partial index allows only one in_progress game per player+mission.
        @game.update!(status: 'abandoned') if @game.status == 'in_progress'

        callback = BreakEscape.configuration&.can_continue_in_slot
        slot = @game.game_slot if @game.respond_to?(:game_slot)
        inherit_slot = slot && callback && callback.call(current_player, slot)

        new_game = Game.new(player: current_player, mission: @game.mission)
        new_game.player_state = initial_state.merge(Game::PLAYED_AGAIN_FROM_KEY => @game.id)
        new_game.game_slot = slot if inherit_slot && new_game.respond_to?(:game_slot=)
        new_game.played_again_from = @game
        new_game.save!
      end

      # A restart keeps a tooling-pinned avatar (server-side copy; the client sends nothing).
      new_game.carry_pinned_sprite_from(@game)

      render json: { success: true, redirect_url: game_page_path_for(new_game, skip_resume: 1) }
    rescue Pundit::NotAuthorizedError
      raise
    rescue BreakEscape::TopicClues::DealFailed, BreakEscape::TopicClues::BadConfig,
           BreakEscape::DeductionDealer::BadRoleSets => e
      Rails.logger.error "[BreakEscape] new_session: case not dealt (#{e.class.name.demodulize})"
      render json: { success: false, reason: 'new_case_failed', error: 'The new case could not be set up. Your game has not changed.' },
             status: :internal_server_error
    rescue => e
      Rails.logger.error "[BreakEscape] new_session error: #{e.message}"
      render json: { success: false, error: e.message }, status: :internal_server_error
    end

    # GET /games/:id/scenario
    # Returns filtered scenario JSON for this game instance
    # Uses filtered_scenario_for_bootstrap for lazy-loading support
    def scenario
      authorize @game if defined?(Pundit)

      # One locked, read-only-when-idle bootstrap step before any saved* block is
      # read, so the client sees the repaired inventory and migrated record
      # (SYNC_DELTAS_PLAN 2.4). It takes no lock unless a repair is actually due.
      @game.prepare_bootstrap_state!

      begin
        # Use filtered bootstrap scenario and remove 'requires' fields for security
        filtered = @game.filtered_scenario_for_bootstrap

        # Remove 'requires' fields recursively for security
        filter_requires_recursive(filtered)

        # Step 2b (plan item 3): author notes ("_"-prefixed properties) never ship. Strip them from
        # the bootstrap copy here, after this route's own filtering and before any player-state key
        # (objectivesState, savedGlobalVariables, captures, savedCurrentRoom, ...) is attached, so a
        # "_"-prefixed saved global is kept. Free data (object/array globals, minigameData) holds no
        # notes and ships as authored. The secret-keeping filters above still visit notes.
        BreakEscape::AuthorNotes.strip_notes!(filtered, BreakEscape::ScenarioSchema.root)

        # Step 7: the tab learns its format here. set_game already ran ensure_current_format!, so the
        # stored data is at current; read it as an Integer (never data['formatVersion'] directly).
        filtered['formatVersion'] = BreakEscape::FormatUpgrade.version_of(@game.scenario_data)
        # The run this page plays (Game#run_id). Left out when there is none: the page then names
        # its run as null on its saves and task completions (state-sync.js seedFromBootstrap).
        run_id = @game.run_id
        filtered['runId'] = run_id if run_id

        # Include objectives state for page reload recovery
        # This allows the client to restore completed/progress state
        # Aims the client opened by unlockCondition are derived here, since
        # the server never recorded them (see Game#objectives_state_for_client).
        # The copy carries the server's own collect progress, so an old save whose progress PUT never
        # landed still gets its count: attach when state is stored or the derivation produced tasks.
        derived_objectives = @game.objectives_state_for_client
        if @game.player_state['objectivesState'].present? || derived_objectives['tasks'].present?
          filtered['objectivesState'] = derived_objectives
        end

        # show_scenario_brief "once": the brief has been shown, don't reopen it
        brief_shown = @game.player_state.dig('scenarioBriefShown') == true
        filtered['scenarioBriefShown'] = true if brief_shown

        # Include submitted flags for flag station minigame
        if @game.player_state['submitted_flags'].present?
          filtered['submittedFlags'] = @game.player_state['submitted_flags']
        end

        # Item ids whose addGlobal is already in savedGlobalVariables below (both read from this
        # one row), so the page never adds them again. Only items this player has picked up.
        if @game.player_state['itemGlobalsCredited'].present?
          filtered['itemGlobalsCredited'] = @game.player_state['itemGlobalsCredited']
        end

        # The worn item (Wearables), so the tray frame comes back after a reload
        filtered['wornItem'] = @game.worn_record if @game.worn_record

        # Include saved global variables so the client can restore them on session resume.
        # These are merged over the scenario defaults in game.js, allowing flags like
        # `briefing_played` to persist across page reloads.
        if @game.player_state['globalVariables'].present?
          filtered['savedGlobalVariables'] = @game.client_visible_globals(@game.player_state['globalVariables'])
          # A cultist's reveal that did not finish (reload mid-chat) must replay: the browser skips an effect whose
          # ded_ran mark it holds, so the mark is not sent back until the chat has finished (personal quests S4).
          @game.deduction_quest_unseen_reveals.each { |s| filtered['savedGlobalVariables'].delete("ded_ran:q:#{s}") }
        end

        # The server-owned capture record (sync deltas R2, 6a): shipped as `captures`. The client
        # (core/game.js) mirrors it into its se_captures global for the readers; it no longer rides
        # savedGlobalVariables. The entries carry no secret: GET /capture_secrets serves those once
        # earned (main's authored path).
        captures = @game.captures_for_client
        filtered['captures'] = captures if captures.any?

        # The saved current room, so the first sync after a load does not resend
        # currentRoom unless the page starts the player somewhere else (R1,
        # SYNC_DELTAS_PLAN 3.2). One short string; the old client ignores it.
        if @game.player_state['currentRoom'].is_a?(String)
          filtered['savedCurrentRoom'] = @game.player_state['currentRoom']
        end

        # Who is knocked out (ids only), so a lost favour reads closed before that NPC's room loads.
        knocked_out = @game.knocked_out_npc_ids
        filtered['knockedOutNpcs'] = knocked_out if knocked_out.any?

        # Include saved notes (with player observations) for session resume.
        if @game.player_state['notes'].present?
          filtered['savedNotes'] = @game.player_state['notes']
        end

        # Fixed Wi-Fi cards the server recorded as looked at (ids only, never the key), so the
        # first sync after a load does not resend them.
        if @game.player_state['wifiCardsSeen'].present?
          filtered['savedWifiCardsSeen'] = @game.player_state['wifiCardsSeen']
        end

        # Found Wi-Fi keys (review R1 M1): only a game with a keyed network gets this block, and
        # only then does the page ask GET /capture_secrets after a find to badge the capture log.
        wifi_keyed = @game.wifi_keyed_for_bootstrap
        filtered['wifiKeyed'] = wifi_keyed if wifi_keyed

        # Lifted fingerprints (best quality per owner) so the reader still has
        # them after a reload.
        if @game.player_state['biometricSamples'].present?
          filtered['savedBiometricSamples'] = @game.player_state['biometricSamples']
        end

        # NPC-local ink variables (met_x, first_meeting, ...) so intros and
        # one-shot lines don't replay after a reload.
        if @game.player_state['npcInkVariables'].present?
          filtered['savedNpcInkVariables'] = @game.player_state['npcInkVariables']
        end

        # Each person-chat NPC's whole ink state (npcStoryStates, MI2), so a reload resumes where
        # the conversation was settled instead of from the start knot.
        if @game.player_state['npcStoryStates'].present?
          filtered['savedNpcStoryStates'] = @game.player_state['npcStoryStates']
        end

        # onceOnly / maxTriggers eventMapping handlers that already fired, so
        # one-shot cutscenes and messages don't replay after a reload.
        if @game.player_state['triggeredEvents'].present?
          filtered['savedTriggeredEvents'] = @game.player_state['triggeredEvents']
        end

        # Timed texts still counting down at the last sync, and NPC-level timed
        # texts already delivered, so a reload neither loses nor repeats them.
        if @game.player_state['timedMessages'].present?
          filtered['savedTimedMessages'] = @game.player_state['timedMessages']
        end

        # Game clock and scenario timers, so a reload resumes them (D14).
        if @game.player_state['scenarioClock'].present?
          filtered['savedScenarioClock'] = @game.player_state['scenarioClock']
        end

        # Command board: its config (rooms are stripped above) so the client records its
        # entries from game start, and the entries recorded so far ([{ id, t }]).
        board_config = @game.command_board_config
        unless board_config.nil?
          filtered['commandBoard'] = board_config
          filtered['savedCommandBoardLog'] = @game.player_state['commandBoardLog'] if @game.player_state['commandBoardLog'].present?
        end

        # NPCs shown or hidden by setVisible, so a reveal survives a reload (N2).
        # A cultist whose reveal was seen stays gone (personal quests S4): the server's record wins over the
        # browser's synced visibility, so a reload never brings the member back to their room.
        visibility = (@game.player_state['npcVisibility'] || {}).merge(@game.deduction_quest_departed_npcs)
        filtered['savedNpcVisibility'] = visibility if visibility.present?

        # NPCs turned hostile or knocked out, so they stay that way after a reload (E-B).
        if @game.player_state['npcHostility'].present?
          filtered['savedNpcHostility'] = @game.npc_hostility_for_client
        end

        # The player's HP, so a reload mid-fight isn't a free full heal (m05 E6).
        # A save at 0 HP (a knockout) isn't sent: the player wakes at full.
        saved_hp = @game.player_state['playerHealth']
        if saved_hp.is_a?(Hash) && saved_hp['hp'].is_a?(Numeric) && saved_hp['hp'].positive?
          filtered['savedPlayerHealth'] = saved_hp
        end

        # Phone threads (texts, read state, story position) per phone contact.
        if @game.player_state['phoneState'].present?
          filtered['savedPhoneState'] = @game.player_state['phoneState']
        end
        # The server-stated cursor of each stored contact: the page sends a per-contact delta only
        # for a contact it holds one for (PHONE_STATE_DELTA_SYNC plan 3.6).
        if PHONE_DELTA_ANSWERS && @game.player_state['phoneState'].present?
          filtered['savedPhoneSeq'] = @game.phone_seq_map
        end

        # Mail client state (mailboxes, pending reply jobs, threads, drafts,
        # metrics; 00 §10a). Absent for a mission that never used mail.
        if @game.player_state['mailState'].present?
          filtered['savedMailState'] = @game.player_state['mailState']
        end

        # Include current inventory from player_state for page reload recovery
        # This allows the client to restore inventory state on reload
        # Sign-in sessions and the PCs signed in to (access model 5.3), so a password
        # session survives a reload and pc-sessions.js can report the end of any claimed
        # one. The server ends the claimed ones itself, here, so the end does not rest on
        # the client's POST /logout.
        filtered['sessions'] = @game.sessions_for_client
        filtered['signedInPcs'] = @game.signed_in_pcs
        # UI slice 6: the server supports locking a held session, so the UI may show the Lock
        # button, but only when the scenario has at least one sign-in PC (R1 minor 2). A
        # capability flag, not per-session state; the client never sends it back.
        filtered['sessionLockingSupported'] = @game.scenario_has_login_pc?
        # Keyring K3a (8.1): the scenario declares credentials, so the sign-in screens fetch
        # GET /keyring. The bootstrap drops the credentials registry itself; this static
        # capability flag is all the client learns, and it is never part of player_state.
        creds = @game.scenario_data['credentials']
        filtered['credentialsDeclared'] = creds.is_a?(Hash) && creds.any?
        # Footholds held and every jack one was gained from (slice 9.3a, section 6)
        filtered['footholds'] = @game.footholds_for_client
        filtered['gainedFootholds'] = @game.gained_footholds
        # Hiding a device in a plant (plant-hiding plan, section 7): the static definitions of
        # hideable items and where each hidden one sits. Scenario data and a derived read of the
        # server's record; neither is player_state and neither is sent back.
        hideables = @game.hideables_for_client
        if hideables.any?
          filtered['hideables'] = hideables
          filtered['hiddenDevices'] = @game.hidden_devices_for_client
          if filtered['startItemsInInventory'].is_a?(Array)
            hidden_ids = filtered['hiddenDevices'].map { |h| h['item'] }
            filtered['startItemsInInventory'] = filtered['startItemsInInventory'].reject do |i|
              i.is_a?(Hash) && hidden_ids.include?(i['id'])
            end
          end
        end
        # Keylogger take-back: fitted items on takeBack objects, from the server's record
        take_back = @game.take_back_fitted_for_client
        filtered['takeBackFitted'] = take_back if take_back.any?
        # Frustration per NPC (slice 9.2, 5.4): level, tell, settled and each need's hold
        filtered['npcFrustration'] = @game.npc_frustration_for_client
        # Feed posts revealed so far, with their facts (slice 9.2 C, 9.4)
        filtered['feedPosts'] = @game.feed_posts_for_client
        # Sub-slice L review R1 M1: the sign-in PCs where the player caused a lockout (ids only),
        # so a reload keeps the client's "lockout seen" mark (6.6)
        filtered['lockoutPcs'] = @game.lockout_pcs_for_client
        @game.end_claimed_sessions!
        # Sub-slice H (9.4): a reload ends every guest session too
        @game.end_guest_sessions!

        if @game.player_state['inventory'].present? && @game.player_state['inventory'].is_a?(Array)
          filtered['playerInventory'] = client_inventory

          # Remove startItemsInInventory from scenario to prevent duplicates
          # Since we're sending the actual inventory, we don't need the starting items
          filtered.delete('startItemsInInventory')
        end

        # P10-S1 (deduction plan §4.1): the case's client view, its pending effects and, once
        # disclosed, the reveal. Nothing is added without social.deduction.
        filtered.merge!(@game.deduction_bootstrap_keys)
        # Doom bar: the saved level, crossings and pending effects. Nothing without a doom record.
        filtered.merge!(@game.doom_bootstrap_keys)

        render json: filtered
      rescue => e
        Rails.logger.error "[BreakEscape] scenario error: #{e.message}\n#{e.backtrace.first(5).join("\n")}"
        render_error("Failed to generate scenario: #{e.message}", :internal_server_error)
      end
    end

    # GET /games/:id/scenario_map
    # Returns minimal scenario metadata for navigation (no room contents)
    def scenario_map
      authorize @game if defined?(Pundit)

      begin
        # Check if scenario_data exists
        unless @game.scenario_data.present?
          Rails.logger.error "[BreakEscape] scenario_map: Game #{@game.id} has no scenario_data"
          return render_error('Scenario data not available', :internal_server_error)
        end

        # Return minimal room/connection metadata without contents
        layout = {}
        rooms = @game.scenario_data['rooms'] || {}

        Rails.logger.debug "[BreakEscape] scenario_map: Processing #{rooms.keys.length rescue 0} rooms"

        rooms.each do |room_id, room_data|
          next unless room_data.is_a?(Hash)

          begin
            layout[room_id] = {
              type: room_data['type'],
              connections: room_data['connections'] || {},
              locked: room_data['locked'] || false,
              lockType: room_data['lockType'],
              hasNPCs: Array(room_data['npcs']).any? { |n| !AccessIdentities.account_only?(n) }, # S5c: an account with no person is no NPC
              accessible: @game.room_unlocked?(room_id)
            }
          rescue => e
            Rails.logger.error "[BreakEscape] Error processing room #{room_id}: #{e.message}"
            # Skip this room and continue
            next
          end
        end

        render json: {
          startRoom: @game.scenario_data['startRoom'],
          currentRoom: @game.player_state['currentRoom'],
          rooms: layout
        }
      rescue => e
        Rails.logger.error "[BreakEscape] scenario_map error: #{e.message}\n#{e.backtrace.first(5).join("\n")}"
        render_error("Failed to generate scenario map: #{e.message}", :internal_server_error)
      end
    end

    # GET /games/:id/room/:room_id
    # Returns room data for a specific room (lazy-loading support)
    def room
      authorize @game if defined?(Pundit)

      begin
        room_id = params[:room_id]
        return render_error('Missing room_id parameter', :bad_request) unless room_id.present?

        # Check if scenario_data exists
        unless @game.scenario_data.present?
          Rails.logger.error "[BreakEscape] room: Game #{@game.id} has no scenario_data"
          return render_error('Scenario data not available', :internal_server_error)
        end

        # Check if room exists in scenario FIRST (before accessibility check)
        unless @game.scenario_data['rooms']&.key?(room_id)
          return render_error("Room not found: #{room_id}", :not_found)
        end

        # Check if room is accessible (starting room OR in unlockedRooms)
        is_start_room = @game.scenario_data['startRoom'] == room_id
        is_unlocked = @game.player_state['unlockedRooms']&.include?(room_id)

        # An awareness episode's world room (social.awarenessEpisode.world.room) is
        # open from the start; works for games already in progress, as it is read
        # from scenario_data on every request.
        is_world_room = @game.awareness_world_room?(room_id)

        # A gated route room the player is slipping into (GATED_DOOR §3.2): served so the
        # avatar and NPCs load, but not promoted to unlockedRooms, so its contents stay gated.
        is_route_room = @game.in_npc_route_room?(room_id)

        # Room preload (ROOM_PRELOAD_PLAN 3.2): a read-only answer for a room an opted-in scenario
        # lets a player preview. Branches before the access check; writes nothing (no auto-unlock,
        # no save!, no encounter tracking), so updated_at and has_progress? cannot move.
        if params[:preview].to_s == '1'
          # Not previewable (opted out, a locked or secondStep room, no reached neighbour, or the
          # production override; outdoorLoadAhead adds only the next outdoor area through a plain doorway): refuse here, never fall through to the writing GET below (R1 M1).
          unless @game.previewable_room?(room_id, override: preload_override?) ||
                 @game.outdoor_doorway_previewable?(room_id)
            return render_error("Room not accessible: #{room_id}", :forbidden)
          end

          room_data = @game.filtered_room_data(room_id)
          return render_error("Room not found: #{room_id}", :not_found) unless room_data

          annotate_station_submission_status!(room_data, room_id)
          answer = { room_id: room_id, room: room_data, preview: true, promoted: @game.room_unlocked?(room_id) }
          answer[:routeRoom] = true if is_route_room && !is_unlocked
          return render json: answer
        end

        unless is_start_room || is_unlocked || is_world_room || is_route_room
          return render_error("Room not accessible: #{room_id}", :forbidden)
        end

        # Auto-add room to unlockedRooms when accessed
        # This ensures items in the room can be collected
        # A route room is deliberately NOT auto-unlocked (§3.2): promotion is earned, not a GET.
        if !is_unlocked && !is_route_room
          @game.player_state['unlockedRooms'] ||= []
          @game.player_state['unlockedRooms'] << room_id unless @game.player_state['unlockedRooms'].include?(room_id)
          @game.save!
          Rails.logger.info "[BreakEscape] Auto-unlocked room #{room_id} on access"
        end

        # Get and filter room data
        room_data = @game.filtered_room_data(room_id)
        return render_error("Room not found: #{room_id}", :not_found) unless room_data

        # Annotate flag-stations and launch-devices with whether all their flags are submitted
        annotate_station_submission_status!(room_data, room_id)

        # Track NPC encounters BEFORE sending response
        npc_count = Array(room_data['npcs']).count { |n| !AccessIdentities.account_only?(n) } # S5c
        Rails.logger.info "[BreakEscape] 📦 Loading room: #{room_id} (NPCs: #{npc_count})"
        track_npc_encounters(room_id, room_data)

        Rails.logger.debug "[BreakEscape] Serving room data for: #{room_id}"

        answer = { room_id: room_id, room: room_data }
        # K1 (ops hardening U4): a non-secret mark while the room is served but not earned, the
        # predicate of object_in_unpromoted_route_room?. Never in the both-lists interim.
        answer[:routeRoom] = true if is_route_room && !is_unlocked
        render json: answer
      rescue => e
        Rails.logger.error "[BreakEscape] room error: #{e.message}\n#{e.backtrace.first(10).join("\n")}"
        render_error("Failed to load room: #{e.message}", :internal_server_error)
      end
    end

    # GET /games/:id/container/:container_id
    # Returns container contents after unlock (lazy-loaded)
    #
    # Wrapped in with_game_lock (see around_action above), and it MUST STAY LOCKED:
    # this action writes player_state. A sign-in desktop served at the keyboard
    # (no foothold parameter) clears its session's foothold (networks slice 9.3a,
    # 4.4), and that write must not interleave with an unplug of the same foothold,
    # which deletes the sessions it carried. The lock is also a read barrier: without
    # it, this request could race a concurrent unlock or inventory write and serve a
    # stale "not unlocked yet" response from before that write committed.
    def container
      authorize @game if defined?(Pundit)

      # Reload game to get latest player_state (in case inventory was updated)
      @game.reload

      container_id = params[:container_id]
      return render_error('Missing container_id parameter', :bad_request) unless container_id.present?

      # Access model (section 6): a sign-in PC is opened by a session, never by
      # unlockedObjects, and a folder under a sign-in PC or in a profile needs a session
      # that admits it, with it and every container above it unlocked.
      # S8c unit 14: below a closed step, or a gated object not open, is refused as an invented id
      return render_error("Container not found: #{echo_cut(container_id)}", :not_found) if lock_step_container_refused?(container_id)
      # S4b R1 M1: a container in a locked room the player has not reached answers as an invented
      # id, not "not unlocked". One already in unlockedObjects keeps its answer, as on /unlock: only
      # a server-checked unlock (a remote NPC or flag reward among them) writes that list. A sign-in
      # PC keeps its own answer (render_login_desktop judges its reach), as /unlock leaves it to
      # unlock_scope_refused?.
      if @game.object_room_unreached?(container_id) && !@game.object_unlocked?(container_id) &&
         !@game.find_login_pc(container_id)
        return render_error("Container not found: #{echo_cut(container_id)}", :not_found)
      end

      located = @game.login_scope_of(container_id)
      refusal = container_reach_refusal(located)
      return render_container_refusal(refusal, container_id, located) if refusal

      # S8c R1-SERVER1: judge the object about to be served, not the one the id string resolved to
      if located && lock_step_served_refused?(located[:object])
        return render_error("Container not found: #{echo_cut(container_id)}", :not_found)
      end

      if located && located[:scope] && located[:scope][:type] == 'resource'
        log_share_folder_opened(located)
        return render json: { container_id: container_id, contents: filter_container_contents(located[:object]) }
      elsif located && BreakEscape::Game.login_pc?(located[:object])
        return render_login_desktop(container_id)
      elsif located && located[:scope]
        # S5a R1 F3: the row is written only in the scoped branch (a sign-in PC object authored in a profile never reaches it)
        record_admin_profile_read(located)
        return render json: { container_id: container_id, contents: filter_container_contents(located[:object]) }
      end

      # Find container in scenario data
      empty_breakin = @game.empty_breakin_object(container_id)
      container_data = find_container_in_scenario(container_id) || empty_breakin
      return render_error("Container not found: #{echo_cut(container_id)}", :not_found) unless container_data
      return render_error("Container not found: #{echo_cut(container_id)}", :not_found) if lock_step_served_refused?(container_data)

      # Check if container is unlocked (check multiple possible identifiers)
      is_unlocked = check_container_unlocked(container_id, container_data)

      # Fix 10: a folder under a locked or closed ancestor answers as an invented id; a container
      # the player can see in the room (nothing closed above it) keeps "not unlocked".
      if container_under_closed_ancestor?(container_data)
        return render_error("Container not found: #{echo_cut(container_id)}", :not_found)
      end

      # An empty break-in object needs no unlock of its own when it was never locked: there is nothing to give
      unless is_unlocked || (empty_breakin && container_data['contents'].blank? && !container_data['locked'])
        return render_error("Container not unlocked: #{echo_cut(container_id)}", :forbidden)
      end

      # Return filtered contents
      contents = filter_container_contents(container_data)

      Rails.logger.info "[BreakEscape] Serving container contents for: #{container_id} - returning #{contents.length} items"
      Rails.logger.debug "[BreakEscape] Container contents: #{contents.map { |c| "#{c['type']}/#{c['id']}/#{c['name']}" }.join(', ')}"

      render json: {
        container_id: container_id,
        contents: contents
      }
    end

    # GET /games/:id/ink?npc=helper1
    # Returns NPC script (JIT compiled if needed)
    def ink
      authorize @game if defined?(Pundit)

      npc_id = params[:npc]
      return render_error('Missing npc parameter', :bad_request) unless npc_id.present?

      Rails.logger.debug "[BreakEscape] Loading ink for NPC: #{npc_id}"

      # Find NPC in scenario data
      npc = find_npc_in_scenario(npc_id)
      return render_error("NPC not found in scenario: #{npc_id}", :not_found) unless npc

      Rails.logger.debug "[BreakEscape] Found NPC: #{npc['id']} with storyPath: #{npc['storyPath']}"

      # Check if storyPath is set
      unless npc['storyPath'].present?
        Rails.logger.warn "[BreakEscape] NPC #{npc['id']} has no storyPath defined"
        return render_error("NPC #{npc['id']} has no storyPath defined", :bad_request)
      end

      # Resolve ink file path and compile if needed
      ink_json_path = resolve_and_compile_ink(npc['storyPath'])
      unless ink_json_path && File.exist?(ink_json_path)
        Rails.logger.error "[BreakEscape] Ink file not found for #{npc['storyPath']} (resolved to #{ink_json_path})"
        return render_error("Ink script not found for #{npc['storyPath']}", :not_found)
      end

      Rails.logger.debug "[BreakEscape] Serving ink from: #{ink_json_path}"

      # Serve compiled JSON, read without following a symlink swapped in since the lookup
      text = InkStoryFile.read(ink_json_path)
      return render_error("Ink script not found for #{npc['storyPath']}", :not_found) unless text

      story = JSON.parse(text)
      record_talk_encounter(npc['id'])
      # The speakers this story names that the client may not have loaded yet (their rooms are
      # still stripped): their names and header art keys only, and only for this host's story.
      roster = ink_speaker_roster(npc)
      story['speakerRoster'] = roster if story.is_a?(Hash) && roster.any?
      # Hearsay deal: this NPC's own dealt stances (ink VAR => mark?), only once met; the client sets them before the
      # first line (hearsay-stances.js). Before the encounter, a flag that tells the client to fetch again at talk time.
      stances = @game.hearsay_stances_for(npc)
      if story.is_a?(Hash) && stances == :pending
        story['hearsayPending'] = true
      elsif story.is_a?(Hash) && stances.is_a?(Hash)
        story['hearsayStances'] = stances
      end
      render json: story
    rescue JSON::ParserError
      render_error('Invalid JSON in compiled ink', :internal_server_error)
    end

    # POST /games/:id/tts
    # Generate TTS audio for NPC dialogue line
    def tts
      authorize @game if defined?(Pundit)

      npc_id = params[:npc_id]
      text = params[:text]

      return render_error('Missing npc_id or text', :bad_request) unless npc_id.present? && text.present?
      return render_error('Text must be a string', :bad_request) unless text.is_a?(String) && npc_id.is_a?(String)
      return render_error('Text too long', :bad_request) if text.length > 1000

      # Find NPC in scenario
      npc = find_npc_in_scenario(npc_id)
      return render_error("NPC not found: #{npc_id}", :not_found) unless npc

      # Get voice config — NPCs use 'voice' (Hash), room objects use 'ttsVoice'
      voice_config = npc['voice'].is_a?(Hash) ? npc['voice'] : npc['ttsVoice']
      return render_error("No voice configured for NPC: #{npc_id}", :bad_request) unless voice_config

      # The request only chooses a line of the scenario (anti-abuse): `line` is
      # that line's own text, and it alone is voiced, keyed, recorded and looked
      # up from here on, so characters the key ignores (lookalike letters,
      # zero-width or bidi marks) can't add words to a clip or replace the clip
      # every player hears. An NPC voices only its own lines (TtsLineResolver).
      resolved = TtsLineResolver.new(
        scenario_name: tts_scenario_name,
        scenario_data: tts_scenario_data,
        story_file: method(:resolve_and_compile_ink),
        player_name: tts_player_name
      ).resolve(npc_id, npc, text)
      return render_error(resolved.error, resolved.status) unless resolved.line

      text = resolved.line

      # The line's #delivery: note (person-chat sends one when the line's tags carry
      # it). The client's note only chooses: the note keyed, voiced and recorded is
      # the one the scenario's ink gives this line for this speaker. With no such
      # note the line is voiced untagged, never refused (TtsLineExtractor#delivery_for).
      delivery = ink_delivery_note(npc_id, text, params[:delivery])

      # Voice from the scenario as it is now, so games started before a voice was
      # restyled still hit the regenerated cache. The snapshot is the fallback.
      snapshot_voice = voice_config
      # A swapped test game (tts_swapped?) has no template of its own: the game's own voices stand.
      voice_config = (tts_swapped? ? nil : @game.mission&.current_voice_configs&.dig(npc_id)) || snapshot_voice
      scenario_name = tts_scenario_name

      # A clip on the current model, else one from the previous model (missions
      # not yet regenerated), else generate. Old clips are served before
      # generating so an un-migrated mission plays as it did, with no delay.
      # A line with a delivery note has its own clip (the note is in its key).
      # Previous-model clips never had notes, so for a tagged line they, and the
      # untagged clip, are a stand-in: served at once on a server that can't
      # generate, and after a failed generation (quota, error) on one that can.
      tts_service = TtsService.new
      key_args = [text, voice_config['name'], voice_config['style'], voice_config['language']]
      current_clip = tts_service.cache_path(tts_service.cache_key_for(*key_args, *[delivery].compact), scenario_name)
      mp3_path = current_clip if File.exist?(current_clip)
      stand_in = lambda do
        # For an untagged line the current clip is the plain clip, already checked
        plain_clip = delivery && tts_service.cache_path(tts_service.cache_key_for(*key_args), scenario_name)
        plain_clip && File.exist?(plain_clip) ? plain_clip : legacy_tts_clip(tts_service, text, [voice_config, snapshot_voice], scenario_name)
      end
      mp3_path ||= stand_in.call unless delivery && tts_service.enabled?
      return send_tts_clip(mp3_path) if mp3_path

      # A cap on cache misses (paid generations) per game; cache hits above are
      # not counted. A server without a key counts its misses too: it answers
      # them with no audio either way.
      unless TtsGenerationLimit.allow?(@game.id)
        Rails.logger.warn "[TTS] Generation limit reached for game #{@game.id} (#{npc_id})"
        fallback = delivery && stand_in.call
        return send_tts_clip(fallback) if fallback

        response.set_header('Retry-After', TtsGenerationLimit.retry_after(@game.id).to_s)
        return render json: { error: 'Too many voice clips generated for this game; audio is unavailable for now' },
                      status: :too_many_requests
      end

      begin
        generate_options = { scenario_name: scenario_name, npc_id: npc_id }
        generate_options[:delivery] = delivery if delivery
        mp3_path = tts_service.generate(
          text,
          voice_config['name'],
          voice_config['style'],
          voice_config['language'],
          **generate_options
        )
      rescue TtsService::QuotaExhaustedError => e
        # Out of quota is a temporary condition, not a server fault. 429 tells the
        # client to back off; it already treats any non-OK TTS reply as "no audio".
        # A tagged line plays its untagged clip instead, if there is one.
        Rails.logger.warn "[TTS] Quota exhausted for #{npc_id}: #{e.message}"
        fallback = delivery && stand_in.call
        return send_tts_clip(fallback) if fallback

        response.set_header('Retry-After', e.retry_after.to_s) if e.retry_after
        return render json: {
          error: 'Text-to-speech quota exhausted; audio is unavailable for now',
          retry_after: e.retry_after
        }.compact, status: :too_many_requests
      end
      unless mp3_path && File.exist?(mp3_path)
        fallback = delivery && tts_service.enabled? && stand_in.call
        return send_tts_clip(fallback) if fallback

        if tts_service.enabled?
          return render_error('TTS generation failed', :internal_server_error)
        else
          return render_error('TTS not configured (missing GEMINI_API_KEY) and no cached audio available', :service_unavailable)
        end
      end

      send_tts_clip(mp3_path)
    end

    # PUT /games/:id/sync_state
    # Periodic state sync from the client (state-sync.js), sending only what
    # changed since the last sync the server confirmed.
    #
    # Not on set_game / with_game_lock: those load the whole row twice,
    # scenario_data (60-150 KB) included, for every sync. This takes the same
    # row lock with one narrow load (SYNC_STATE_COLUMNS) and saves at most
    # once, and only when a merge changed something.
    #
    # Ordering: each request carries clientTs, which only increases within a
    # page. A request no newer than the stored lastSyncClientTs is stale (e.g.
    # the old page's unload flush landing after the new page has synced): only
    # the merges that can only grow and are safe to repeat are applied, and
    # the answer is { stale: true } so the client sends the rest again.
    # Requests without clientTs (clients from before this change) are applied
    # as before.
    def sync_state
      stale = false
      refusal = nil
      format_refusal = nil
      other_run = false
      # Sections a merge refused over a cap (the saved copy stands). Reported
      # as notSaved so the client does not mark them confirmed and resends them.
      @not_saved = []
      Game.transaction do
        @game = Game.lock.select(*sync_state_columns).find(params[:id])
        authorize @game if defined?(Pundit)

        # Step 7: refuse a game stored above current (or with an unreadable formatVersion) before any
        # merge, under the same row lock, so a tab on newer code than its server writes nothing to
        # player_state. sync_state never upgrades: a version below current is synced as today and
        # upgraded on the next load. The narrow sync load has no scenario_data, so pluck the version.
        format_refusal = sync_format_refusal
        if format_refusal
          raise ActiveRecord::Rollback
        end

        # A save from another run of this game (the page that pressed Restart, its closing save,
        # a second tab): nothing is merged, grow-only sections included. A save with no runId key
        # is taken (Game#other_run?). Checked under the row
        # lock the reset also takes, so a save waiting on the lock is judged against the new run.
        other_run = @game.other_run?(request_run_id, named: request_names_run?)
        raise ActiveRecord::Rollback if other_run

        # The request's own clientTs, kept for the ring entry's ts. A request
        # without a numeric clientTs (a client from before the sync-ordering
        # change) records nothing, so the ring stays keyed entirely by real
        # stamps.
        @sync_client_ts = params[:clientTs].is_a?(Numeric) ? params[:clientTs].to_i : nil
        stale = stale_sync_request?
        @route_held_before = stale ? nil : route_held_before_sync
        @route_faded_before = stale ? nil : route_faded_before_sync
        # Snapshot the last-write-wins sections before the merge so the ring can
        # record only the keys a merge actually changed (a no-op resend then
        # records nothing and forces no save). Taken only on the path that merges
        # them.
        ring_before = nil
        if !stale
          ring_before = ring_before_snapshot
          refusal = merge_last_write_wins_sections
        elsif @stale_recent
          # Stale but recent, and the ring holds every newer write (the
          # completeness guard): merge the last-write-wins sections key by key,
          # skipping only the keys a newer recorded request already wrote. The
          # stamp is not moved (stale_sync_request? did not store it), so this
          # applies only unclaimed keys and can never put an older value over a
          # newer one. currentRoom is stripped until chunk 3.
          ring_before = ring_before_snapshot
          refusal = merge_last_write_wins_sections(skip: ring_skip_set(@sync_client_ts))
        end
        raise ActiveRecord::Rollback if refusal
        record_ring_write!(ring_before) if ring_before

        merge_grow_only_sections
        # Server-owned capture record (sync deltas R2, 6a). Runs on a stale request too (a
        # capture is grow-only and safe to repeat): it intercepts the current client's
        # se_captures global and records params[:captures], taking every field from the
        # scenario, so the client never owns the record.
        apply_capture_sync_step(stale: stale)
        # Keyring K2 (CREDENTIAL_KEYRING_PLAN.md 7.1): end each invite whose cached end global is now
        # true. Reads only credentialEndGlobals (written on the bootstrap), never scenario_data; with
        # no cache yet it does nothing and the next bootstrap ends the invite.
        @ended_relay_pc_ids = @game.apply_credential_end_globals!
        # Deduction §5.14: a feed cell is earned on the read. A sync carrying a read global (a tap's se_intel_,
        # the read tracker's se_feed_read_) earns every served, read, unfaded cell; onEarn globals ride on the
        # answer (add_server_writes_to_answer!). Every other sync pays nothing.
        if sync_carries_feed_read_global?
          @game.earn_read_feed_cells_on_sync!
          # Clues by topic (BE0, 27 Dec): a newly read feed fact (a story mark, an opener) updates the engine-set ink
          # values at once, and they ride this sync's answer. earn_read_feed_cells_on_sync! loaded scenario_data when
          # there was anything to earn. A noted case-pack post (a story mark, not a cell) earns nothing there, so a game
          # whose stored globals show a topic-clue case loads scenario_data here too (LIVEFIX3 a: Eve's post line).
          @game.ensure_scenario_data_loaded! if !@game.has_attribute?(:scenario_data) && @game.topic_clue_globals_stored?
          @game.refresh_topic_clue_globals! if @game.has_attribute?(:scenario_data)
        end
        # validate: false because the validations here are player and mission
        # presence (twice each: belongs_to is required and validates :player /
        # :mission repeat it), which load both rows on every save, and the
        # status inclusion. This update can't change player, mission or status
        # (mission_id and status aren't even loaded), so none of them can turn
        # false. Saved only if a merge changed something: jsonb dirty tracking
        # compares parsed values, so a merge that rebuilds equal data is not a
        # change.
        @game.save!(validate: false) if @game.changed?
        @route_held_new = route_held_after_sync unless stale || refusal
        @route_faded_new = route_faded_after_sync unless stale || refusal
      end

      if other_run
        render_other_run
      elsif format_refusal
        current = BreakEscape::FormatUpgrade.current
        message =
          if format_refusal.is_a?(BreakEscape::FormatUpgrade::TooNew)
            "This game was saved by a newer version of Break Escape (format #{format_refusal.stored}; this server reads up to #{current})"
          else
            "This game's saved format cannot be read"
          end
        render json: { error: 'format', message: message, current: current }, status: :conflict
      elsif refusal
        render json: { success: false, message: refusal }, status: :forbidden
      elsif stale
        body = { success: true, stale: true }
        # A stale-but-recent request now merges its pre-filtered last-write-wins
        # sections (chunk 2 and 3), so it can refuse a section the same way a fresh
        # request does: a forged currentRoom, a capped phone or mail update. Surface
        # notSaved and mailTrimmed on the stale answer too, so the answer reports what
        # the server refused or trimmed. The client today returns early on any stale
        # answer (state-sync.js) and reads neither field: it resends, and the next
        # fresh answer carries the same notSaved and mailTrimmed. A refused room does
        # not loop and trimmed mail reconciles then. A fully-stale whole-skip merges
        # nothing, so neither is set.
        body[:notSaved] = @not_saved if @not_saved.any?
        add_skipped_globals_answer_field(body)
        body[:mailTrimmed] = @mail_trimmed if @mail_trimmed.present?
        add_phone_delta_answer_fields(body)
        add_npc_story_answer_fields(body)
        add_capture_answer_fields(body)
        body[:endedRelayPcIds] = @ended_relay_pc_ids if @ended_relay_pc_ids.present?
        # Globals and tasks a server credit wrote during this sync (a viaPass tailgate)
        @game.add_server_writes_to_answer!(body)
        @game.add_influence_to_sync_answer!(body)
        render json: body
      else
        body = { success: true }
        # MCI J (B): route objects this sync completed, in this answer only (never stored, never re-sent)
        body[:routeHeld] = @route_held_new if @route_held_new.present?
        # MCI J2: route objects a tamper in this sync just destroyed, in this answer only
        body[:routeFaded] = @route_faded_new if @route_faded_new.present?
        body[:notSaved] = @not_saved if @not_saved.any?
        add_skipped_globals_answer_field(body)
        body[:mailTrimmed] = @mail_trimmed if @mail_trimmed.present?
        add_phone_delta_answer_fields(body)
        add_npc_story_answer_fields(body)
        add_capture_answer_fields(body)
        body[:endedRelayPcIds] = @ended_relay_pc_ids if @ended_relay_pc_ids.present?
        # Globals and tasks a server credit wrote during this sync (a viaPass tailgate)
        @game.add_server_writes_to_answer!(body)
        @game.add_influence_to_sync_answer!(body)
        render json: body
      end
    end

    # bl1 bad value: the globals this sync skipped because the database cannot store their value,
    # by name only and only names this request sent. The rest of the sync is saved and the section is not in
    # notSaved, so the client confirms its delta as before and does not resend a skipped value until it changes; an
    # older client that ignores the field does the same. A name that cannot be encoded as JSON is left out.
    SKIPPED_GLOBALS_ANSWER_MAX = 100
    def add_skipped_globals_answer_field(body)
      names = @game.skipped_global_keys.select(&:valid_encoding?).uniq.first(SKIPPED_GLOBALS_ANSWER_MAX)
      body[:skippedGlobals] = names if names.any?
    end

    # MCI J (finding B): a non-cell intel fact reaches the server as an `se_intel_` global through this sync, so a
    # route object it completes would stay on its normal text until a reload. When the request carries such a global
    # (true), the held route objects are read before and after the merge, on a full load (the narrow sync row has no
    # scenario_data), and the answer lists the ones this sync newly completed. Every other sync pays nothing.
    def route_held_before_sync
      return nil unless sync_carries_intel_global?

      route_row_before.route_held_object_ids
    end

    def route_held_after_sync
      return nil unless @route_held_before

      (route_row_after.route_held_object_ids - @route_held_before).sort
    end

    # MCI J2 (J R1 m4): the same before/after read for a sync that carries a tamper's `deduction_faded_` global (true), so
    # a route object whose last open cell it destroyed shows its faded line with no reload.
    def route_faded_before_sync
      return nil unless sync_carries_fade_global?

      route_row_before.route_faded_object_ids
    end

    def route_faded_after_sync
      return nil unless @route_faded_before

      (route_row_after.route_faded_object_ids - @route_faded_before).sort
    end

    # One full row read before the merge and one after the save, shared by the held and faded reads (J2 R1 m3): a sync
    # carrying both kinds of global loads scenario_data twice, not four times.
    def route_row_before
      @route_row_before ||= Game.find(@game.id)
    end

    def route_row_after
      @route_row_after ||= Game.find(@game.id)
    end

    def sync_carries_fade_global?
      globals = params[:globalVariables]
      return false unless globals.respond_to?(:to_unsafe_h)

      globals.to_unsafe_h.any? { |k, v| k.to_s.start_with?(BreakEscape::DeductionCase::FADE_PREFIX) && v == true }
    end

    def sync_carries_intel_global?
      globals = params[:globalVariables]
      return false unless globals.respond_to?(:to_unsafe_h)

      globals.to_unsafe_h.any? { |k, v| k.to_s.start_with?(BreakEscape::DeductionCase::CELL_GLOBAL_PREFIX) && v == true }
    end

    # A true se_intel_ (a tap) or se_feed_read_ (the read tracker) global: the reads that earn a feed cell
    def sync_carries_feed_read_global?
      globals = params[:globalVariables]
      return false unless globals.respond_to?(:to_unsafe_h)

      prefixes = [BreakEscape::EarnedFacts::FEED_FACT_PREFIX, BreakEscape::EarnedFacts::FEED_READ_PREFIX]
      globals.to_unsafe_h.any? { |k, v| v == true && prefixes.any? { |pre| k.to_s.start_with?(pre) } }
    end

    # The se_captures interception and record (sync deltas R2, 6a), inside the sync_state row
    # lock. The incoming entries are params[:captures] plus the values of the current client's
    # params[:globalVariables]['se_captures'] (which merge_global_variables! drops, so it is
    # never stored as a global). Each is recorded through record_capture!, which takes every
    # stored field from the scenario. Loads the scenario only when there is something to record
    # or a legacy global to migrate (the narrow sync_state load has no scenario_data).
    def apply_capture_sync_step(stale: false)
      incoming = incoming_capture_entries
      @capture_answers = {}
      @capture_refused = {}
      @capture_incoming_any = incoming.any?
      # Chunk C (plan section 6): a sync_state request can no longer advance the phish evidence.
      # The gate reads only the two server-owned stores (seLandingPages, sePhishSends), written by
      # the two gated routes, each of which re-stamps the capture itself. So the sync step runs only
      # when it has a capture to record or a legacy se_captures global to migrate; it no longer
      # fingerprints the mailbox or forwards the request's own sent messages.
      return if incoming.empty? && !@game.legacy_captures?

      scenario = @game.stored_scenario_data
      @game.migrate_legacy_captures!(scenario: scenario) if @game.legacy_captures?

      incoming.first(BreakEscape::CaptureProofs::MAX_CAPTURES_PER_SYNC).each do |entry|
        target_id = entry.is_a?(Hash) ? entry['targetId'] : nil
        result = @game.record_capture!(entry, scenario: scenario)
        @game.mark_cards_scanned!(target_id, scenario: scenario) unless result[:result] == :refused
        case result[:result]
        when :recorded, :already
          stored = result[:entry]
          tid = (stored && stored['targetId']) || target_id
          @capture_answers[tid] = client_capture_entry(stored) if tid
        when :refused
          @capture_refused[target_id] = result[:reason] if target_id
        end
      end
      # Entries beyond the per-sync cap are refused, unless the same target id was already
      # recorded or answered within the cap (review 6a-server N2): a duplicate id is stored
      # first-wins, so answering and refusing the one id would send both a captures entry and a
      # capturesRefused entry for it. Skip the refusal when the id already has an answer.
      incoming.drop(BreakEscape::CaptureProofs::MAX_CAPTURES_PER_SYNC).each do |entry|
        target_id = entry.is_a?(Hash) ? entry['targetId'] : nil
        next unless target_id
        next if @capture_answers.key?(target_id)

        @capture_refused[target_id] = 'invalid'
      end

      # Stamp proven: true on any unproven entry whose evidence now holds (reading the server
      # stores; a capture recorded here is served the instant its route-written evidence is there).
      # Non-stale only: a stale request records but does not stamp. The answers rebuild below from
      # the stamped record.
      @capture_flawed = @capture_answers.keys.filter_map do |target_id|
        line = @game.capture_flaw_line(target_id, scenario: scenario)
        [target_id, line] if line
      end.to_h
      return if stale

      @game.stamp_proven_captures!(scenario: scenario)
    end

    # params[:captures] (an array) plus each value of the old tab's
    # params[:globalVariables]['se_captures'] map, as plain hashes.
    def incoming_capture_entries
      entries = []
      caps = params[:captures]
      Array(caps).each do |cap|
        entries << (cap.respond_to?(:to_unsafe_h) ? cap.to_unsafe_h : cap) if cap.is_a?(ActionController::Parameters) || cap.is_a?(Hash)
      end

      globals = params[:globalVariables]
      globals = globals.to_unsafe_h if globals.respond_to?(:to_unsafe_h)
      legacy = globals.is_a?(Hash) ? globals['se_captures'] : nil
      legacy.each_value { |entry| entries << entry if entry.is_a?(Hash) } if legacy.is_a?(Hash)
      entries
    end

    # One stored entry as the client reads it: the safe fields only, never proven or a secret.
    def client_capture_entry(entry)
      return nil unless entry.is_a?(Hash)

      out = { 'targetId' => entry['targetId'], 'kind' => entry['kind'] || 'credential' }
      %w[roleLabel address host note at].each { |k| out[k] = entry[k] if entry.key?(k) && !entry[k].nil? }
      out
    end

    # Add captures / capturesRefused to a sync answer, only when the body carried captures.
    def add_capture_answer_fields(body)
      return unless @capture_incoming_any

      body[:captures] = @capture_answers if @capture_answers.present?
      body[:capturesRefused] = @capture_refused if @capture_refused.present?
      body[:capturesFlawed] = @capture_flawed if @capture_flawed.present?
    end

    # POST /games/:id/update_room
    # Update dynamic room state (items added/removed, NPCs moved, object state changes)
    #
    # Wrapped in with_game_lock (see around_action above): writes are scoped
    # to a single room_id's entry under player_state['room_states'], an
    # independent path rather than a cross-key decision, so it's a candidate
    # to drop the lock if this ever moves to atomic per-path writes — see the
    # FUTURE IMPROVEMENT note above.
    def update_room
      authorize @game if defined?(Pundit)

      room_id = params[:roomId]
      action_type = params[:actionType]  # Renamed from 'action' to avoid Rails conflict
      data = params[:data]

      unless room_id.present? && action_type.present?
        return render json: { success: false, message: 'Missing roomId or actionType' }, status: :bad_request
      end

      # Validate room is accessible. consume_carried acts only on the server-verified
      # npcCarry entry and names no room to change, so its client room is not trusted as
      # a gate (review R1 m3). Every other action acts on room_id and keeps the gate; the
      # KO room of a ko_drop is always a room the player reached, so it passes here and
      # the KO itself is re-verified in the model.
      # Room preload (3.5): a carry pick-up or put-down is also admitted for a previewable room.
      # Both are bound in the model (needs NPC, carriable item, NPC reach, adjacency), not by
      # client fields; every other action keeps the unlocked gate. room_unlocked? is asked first,
      # so the previewable walk only runs for a room that is not already open (R1 m5).
      unless action_type == 'consume_carried' || @game.room_unlocked?(room_id) ||
             preview_carry_admitted?(action_type, room_id)
        return render json: { success: false, message: 'Room not accessible' }, status: :forbidden
      end

      success = case action_type
      when 'add_object'
        # Validate item data (data is ActionController::Parameters)
        unless data.present? && (data[:type].present? || data['type'].present?)
          return render json: { success: false, message: 'Invalid item data' }, status: :bad_request
        end

        source_data = {
          'npc_id' => params[:sourceNpcId],
          'source_type' => params[:sourceType]
        }.compact

        # Use strong parameters instead of to_unsafe_h
        @game.add_item_to_room!(room_id, item_add_params, source_data)

      when 'remove_object'
        item_id = data[:id] || data['id'] || data[:itemId] || data['itemId']
        unless item_id.present?
          return render json: { success: false, message: 'Missing item id' }, status: :bad_request
        end

        @game.remove_item_from_room!(room_id, item_id)

      when 'update_object_state'
        object_id = data[:objectId] || data['objectId']
        state_changes = data[:stateChanges] || data['stateChanges']

        unless object_id.present? && state_changes.present?
          return render json: { success: false, message: 'Invalid object state data' }, status: :bad_request
        end

        # Use strong parameters instead of to_unsafe_h
        @game.update_object_state!(room_id, object_id, object_state_params)

      when 'update_npc_state'
        npc_id = data[:npcId] || data['npcId']
        state_changes = data[:stateChanges] || data['stateChanges']

        unless npc_id.present? && state_changes.present?
          return render json: { success: false, message: 'Invalid NPC state data' }, status: :bad_request
        end

        # Use strong parameters instead of to_unsafe_h
        # Server trust S8 (review R2 m3): a KO also frees a gated entry whose gate is already met,
        # which the client cannot tell from an unmet one; name those ids so it drops them now.
        npc_updated = @game.update_npc_state!(room_id, npc_id, npc_state_params)
        if npc_updated && (state_changes['isKO'] == true || state_changes[:isKO] == true)
          ko_released = @game.npc_ko_gate_released_ids(npc_id)
          ko_released_fields = @game.npc_ko_gate_released_fields(npc_id, ko_released) if ko_released.present?
        end
        npc_updated

      # NPC carried items (NPC_CARRIED_ITEMS_PLAN.md): the server tracks a carried
      # object as a held item of the carrying NPC. roomId is the origin room for a
      # pick-up (unlocked, or previewable under roomPreload, checked above) and the target room for a put-down; for a
      # consume it is the NPC's room, used only by the unlocked gate above.
      when 'carry_object'
        npc_id = data && (data[:npcId] || data['npcId'])
        item_id = data && (data[:itemId] || data['itemId'])
        unless npc_id.present? && item_id.present?
          return render json: { success: false, message: 'Missing npcId or itemId' }, status: :bad_request
        end

        @game.carry_object!(room_id, npc_id, item_id)

      when 'put_down_object'
        npc_id = data && (data[:npcId] || data['npcId'])
        item_id = data && (data[:itemId] || data['itemId'])
        unless npc_id.present? && item_id.present?
          return render json: { success: false, message: 'Missing npcId or itemId' }, status: :bad_request
        end

        raw_pos = data[:position] || data['position']
        position = raw_pos.respond_to?(:to_unsafe_h) ? raw_pos.to_unsafe_h : raw_pos
        @game.put_down_carried!(room_id, npc_id, item_id, position)

      when 'consume_carried'
        npc_id = data && (data[:npcId] || data['npcId'])
        item_id = data && (data[:itemId] || data['itemId'])
        unless npc_id.present? && item_id.present?
          return render json: { success: false, message: 'Missing npcId or itemId' }, status: :bad_request
        end

        @game.consume_carried!(npc_id, item_id)

      when 'ko_drop_carried'
        npc_id = data && (data[:npcId] || data['npcId'])
        item_id = data && (data[:itemId] || data['itemId'])
        unless npc_id.present? && item_id.present?
          return render json: { success: false, message: 'Missing npcId or itemId' }, status: :bad_request
        end

        raw_pos = data[:position] || data['position']
        position = raw_pos.respond_to?(:to_unsafe_h) ? raw_pos.to_unsafe_h : raw_pos
        @game.ko_drop_carried!(room_id, npc_id, item_id, position)

      # No 'move_npc' action: nothing in the game called it, and a client could name any NPC
      # and any room next to an unlocked one, so the NPC was served there and recorded as met
      # (friendface phone code review round 5, M1). An unknown action answers 400 below.
      when 'remove_npc_from_scene'
        npc_id = data[:npcId] || data['npcId']

        unless npc_id.present?
          return render json: { success: false, message: 'Missing npcId' }, status: :bad_request
        end

        @game.remove_npc_from_scene!(room_id, npc_id)

      else
        return render json: { success: false, message: "Unknown action: #{action_type}" }, status: :bad_request
      end

      if success
        answer = { success: true }
        answer[:koReleased] = ko_released if ko_released.present?
        answer[:koReleasedFields] = ko_released_fields if ko_released_fields.present?
        render json: answer
      else
        render json: { success: false, message: 'Failed to update room state' }, status: :unprocessable_entity
      end
    end

    # POST /games/:id/unlock
    # Validate unlock attempt
    #
    # Wrapped in with_game_lock (see around_action above): a successful unlock
    # appends to unlockedRooms/unlockedObjects, an independent path rather
    # than a cross-key decision, so it's a candidate to drop the lock if this
    # ever moves to atomic per-path writes — see the FUTURE IMPROVEMENT note
    # above.
    def unlock
      authorize @game if defined?(Pundit)

      target_type = params[:targetType]
      target_id = params[:targetId]
      attempt = params[:attempt]
      method = params[:method]
      # Every card id the client holds, for an rfid lock with an access list (4.1).
      card_ids = params.key?(:card_ids) ? Array(params[:card_ids]).map(&:to_s) : nil
      # Own rooms: every NPC unlock of an ownRoom door is refused before anything is read or written.
      # No unlockedRooms, no npcRouteRooms, no room data; the guests go in offstage on the client.
      if target_type == 'door' && target_id.is_a?(String) && (method == 'npc' || params[:opener].to_s == 'npc') &&
         @game.own_room?(target_id)
        return render json: { success: false, reason: 'own_room' }, status: :forbidden
      end
      # Room preload (3.3): an NPC opening a lockless door into a room the player may preview gets
      # the room as a read-only preview. Downgrade only: nothing is unlocked, no encounter is
      # recorded, nothing is written. A forged opener never promotes; anything outside
      # previewable_room? (and a gated route room) falls through to today's path unchanged.
      if target_type == 'door' && target_id.is_a?(String) && params[:opener].to_s == 'npc' &&
         method == 'unlocked' && !@game.room_data(target_id)&.[]('locked') && !@game.in_npc_route_room?(target_id) &&
         @game.previewable_room?(target_id, override: preload_override?)
        Rails.logger.info "[BreakEscape] preview open of #{target_id} by NPC #{params[:npcId].to_s.first(64).inspect}"
        room_data = @game.filtered_room_data(target_id)
        if room_data
          annotate_station_submission_status!(room_data, target_id)
          return render json: { success: true, type: 'door', roomData: room_data, preview: true,
                                promoted: @game.room_unlocked?(target_id) }
        end
      end
      # Lockless door reach: a door with no lock opens only from a room the player has reached on
      # one side of it (Game#lockless_door_unreachable?). First, so a refusal writes nothing.
      if target_type == 'door' && target_id.is_a?(String) && @game.lockless_door_unreachable?(target_id, method, attempt)
        return render json: { success: false, reason: 'not_reachable' }, status: :unprocessable_entity
      end
      # Server trust S10: the print the reader accepted rides this POST, merged before
      # validate_unlock because sync_state can lag it; the merge stands if the unlock is refused
      # (a lockless-door refusal above returns before it, so that one merges nothing)
      merge_unlock_biometric_samples!
      # Open before this request: validate_unlock grants it whatever is sent, so the answer
      # must not say which of the sent cards the list admits, or a request per copy would
      # sort the player's copies after the first yes (UX slice 3b R1 m1)
      # Ops log L1b: every rfid request answers it, a card list or not
      # S8c unit 14: resolved once when any object carries a step; a gated target is open by Rule B
      resolved = lock_step_resolve(target_type, target_id)
      already_open = method == 'rfid' && lock_step_already_open?(target_type, target_id, resolved)
      # Ops log L1b: an rfid lock in force and not open, judged before the unlock changes it
      rfid_in_force = method == 'rfid' && !already_open && !@game.ops_rfid_lock_in_force(target_type, target_id).nil?

      is_valid = resolved ? @game.validate_unlock(target_type, target_id, attempt, method, card_ids: card_ids, resolved: resolved)
                          : @game.validate_unlock(target_type, target_id, attempt, method, card_ids: card_ids)

      unless is_valid
        # S8c unit 14: Rule C or D refuses as an invented id does, before any row or feedback
        return render_lock_step_refusal if lock_step_scope_refused?(resolved)
        # An object in a locked room not yet opened answers as an invented id: no badge row,
        # session reason or keypad feedback
        return render_lock_step_refusal if target_type != 'door' && @game.object_room_unreached?(target_id)

        # Ops log L1b: a refused rfid post at an rfid lock in force; saves only when the row stored
        if rfid_in_force
          badge = @game.write_badge_swipe_denied!(target_type, target_id)
          @game.save! if badge&.stored?
        end
        # E-NP: a lockpick at a warded lock (pickable: false) is refused with a line the client shows
        warded = @game.warded_lockpick_refusal(target_type, target_id, method)
        if warded
          return render json: { success: false, reason: warded[:reason], message: warded[:message] }, status: :forbidden
        end

        # Under a session the player holds at a PC that is off, or over a route that is down
        # (review R3 m1): say why, so the pad counts no attempt. Nil where that would tell the
        # player something new; those answer as any wrong code.
        refusal = @game.unlock_session_refusal(target_type, target_id)
        if refusal
          return render json: { success: false, reason: refusal[:reason], message: refusal[:message] }, status: :forbidden
        end

        body = { success: false, message: 'Invalid attempt' }
        # A carried PIN cracker reads the keypad's response: send its pips,
        # worked out against the real PIN, which the client never holds.
        if method == 'pin'
          feedback = @game.pin_cracker_feedback(target_type, target_id, attempt)
          body[:feedback] = feedback if feedback
        end
        # Right apart from letter case: the keypad says passwords are case-sensitive
        if method == 'password' && @game.password_case_mismatch?(target_type, target_id, attempt)
          body[:caseMismatch] = true
        end
        # A held card that would pass but for being a UID-only copy (access model 4.2)
        if method == 'rfid' && card_ids && @game.uid_only_refusal?(target_type, target_id, card_ids)
          body[:reason] = 'uid_only'
        end
        return render json: body, status: :unprocessable_entity
      end

      # D144: a flag-lock on a game whose VM set was released opens only for a flag already
      # solved on that set; otherwise it is refused here, before anything is unlocked.
      if method == 'flag' && attempt.present?
        released = @game.released_flag_refusal(attempt)
        return render json: released, status: :unprocessable_entity if released
      end

      # An access-list rfid unlock says which held card passed: the player's own keycard by
      # id, a copy only as viaCopy (UX devices R1)
      rfid_card_answer = method == 'rfid' && card_ids && !already_open ? @game.rfid_unlock_card_answer(target_type, target_id, card_ids) : nil

      # Object-action gate (GATED_DOOR §3.6): an object in a served-but-unearned route room is
      # refused before any write, so a locked container, its contents and its unlock credit stay
      # gated until the room is promoted. The refusal is retryable: an honest player who just
      # earned the pass (viaPass) may be one sync behind, so the client flushes a sync and re-posts
      # (the object-path retry in unlock-system.js). It surfaces only if the room never promotes.
      # Keyed on target_type so no door is ever gated here (a door into a route room is the split
      # itself, §3.5). Placed before the transaction so the refusal writes nothing.
      if target_type != 'door' && @game.object_in_unpromoted_route_room?(target_id)
        return render json: { success: false, reason: 'room_not_reachable', retryable: true },
                      status: :forbidden
      end

      # S8c unit 14: the gate, before the transaction (nothing is written for a refusal)
      return if lock_step_gate_rendered?(target_type, target_id, method, resolved)

      # E-Gate R2 M2: an NPC's door unlock says whether the run already holds the room (unlocked, or
      # recorded as a route room), judged before this call writes. The needs client stays quiet on a
      # repeat after a reload from this, so it survives a second device and Start over (which wipes
      # player_state). Read from state the game already keeps; nothing new is stored.
      # Asked for, never volunteered: only the needs client sends reportRepeat, so every other NPC
      # door unlock (event mappings, lock-step gates, the ops goldens) answers exactly as before.
      report_repeat = method == 'npc' && target_type == 'door' && target_id.is_a?(String) &&
                      ActiveModel::Type::Boolean.new.cast(params[:reportRepeat]) == true
      npc_repeat_unlock = report_repeat &&
                          (@game.room_unlocked?(target_id) || @game.in_npc_route_room?(target_id))

      # Use transaction to ensure atomic update
      flag_not_recorded = false
      route_room_unpromoted = false
      ActiveRecord::Base.transaction(requires_new: true) do
        if target_type == 'door'
          if @game.gated_route_room?(attempt, target_id) && !@game.room_unlocked?(target_id)
            # Gated route-room split (§3.5): the NPC route opened the door for the player's
            # slip-in, but the room is not yet earned. Record it in npcRouteRooms rather than
            # unlockedRooms and serve it without unlock_room!, so its contents stay gated (§3.6).
            # Still compose filtered_room_data and track_npc_encounters, or route-room NPCs go
            # untracked until promotion.
            @game.record_npc_route_room!(target_id)
            route_room_unpromoted = true
            room_data = @game.filtered_room_data(target_id)
            annotate_station_submission_status!(room_data, target_id) if room_data
            track_npc_encounters(target_id, room_data)
          else
            # Ops log L1b: the granted swipe, only for a real unlock (not the route-room record
            # above, which opens nothing), before serve_opened_room's unlock_room! saves it
            @game.write_badge_swipe_ok!(target_type, target_id, card_ids) if rfid_in_force
            # Credential path (GATED_DOOR §3.3b): capture "not yet earned" before serve_opened_room's
            # unlock_room! adds the room, then credit viaCredential on the server possession result
            # (never a client boolean). This also deletes the room from npcRouteRooms, closing the
            # Chunk A interim where a credential unlock left the room in both lists.
            lock_step_clear_door_record(target_id) # S8c unit 14: a gated door's record goes with the open
            credit_credential = @game.split_gated_door?(target_id) && !@game.room_unlocked?(target_id)
            room_data = serve_opened_room(target_id)
            @game.credit_via_credential!(target_id, method, card_ids) if credit_credential
          end

          door_answer = {
            success: true,
            type: 'door',
            roomData: room_data
          }
          door_answer.merge!(lock_step_open_echo(target_type, target_id, resolved)) # S8c: names a gated lock
          door_answer.merge!(rfid_card_answer) if rfid_card_answer
          door_answer[:routeRoom] = true if route_room_unpromoted # K1: served, not earned
          # Open before this request: say so, and name no card (R2 m2)
          door_answer[:alreadyOpen] = true if already_open
          door_answer[:alreadyUnlocked] = npc_repeat_unlock if report_repeat
          # Globals and tasks a viaCredential credit wrote during this unlock
          @game.add_server_writes_to_answer!(door_answer)
          render json: door_answer
        else
          # Object/container unlock
          # Ops log L1b: the granted swipe, before unlock_object! saves it
          @game.write_badge_swipe_ok!(target_type, target_id, card_ids) if rfid_in_force
          lock_step_open_object!(resolved, method, target_id) # S8c unit 14: record_step_open! for a gated object

          # Find the unlocked object and return its contents if it's a container
          object_data = resolved ? resolved[:object] : find_object_in_scenario(target_id)
          response = {
            success: true,
            type: 'object'
          }
          response.merge!(lock_step_open_echo(target_type, target_id, resolved)) # S8c: names a gated lock
          response.merge!(rfid_card_answer) if rfid_card_answer
          response[:alreadyOpen] = true if already_open

          # If object has contents, include them in response, filtered as
          # GET /container filters them (M7): a nested lock's requires and a
          # nested locked container's contents never leave the server.
          if object_data && object_data['contents'].present?
            response[:hasContents] = true
            response[:contents] = filter_container_contents(object_data)
          end

          # If this was a flag-unlock: submit to Hacktivity, process rewards, complete linked task
          if method == 'flag' && attempt.present?
            # Submit flag to Hacktivity and mark in submitted_flags (ignore if already submitted)
            submit_result = @game.submit_flag(attempt)
            if !submit_result[:success] && submit_result[:reason].nil?
              if submit_result[:retryable]
                # A transient Hacktivity error (FlagService raised). Undo the unlock so the
                # player sees a refusal and can try again, rather than opening the object with
                # its task silently left incomplete. already_submitted is not an error.
                flag_not_recorded = true
                raise ActiveRecord::Rollback
              end
              # Permanent (no VM set, flag not in the set, FlagService missing): retrying
              # cannot help, so keep the long-standing behaviour and open the object.
              Rails.logger.warn "[BreakEscape] Flag-lock unlock without Hacktivity record: #{submit_result[:message]}"
            end

            rewards = find_flag_rewards(attempt)
            unless rewards.empty?
              reward_results = process_flag_rewards(attempt, rewards)
              response[:rewards] = reward_results
            end

            # Complete any task declared on the flag-locked object
            completed_tasks = []
            if object_data && (task_id = object_data['completesTask'])
              # Use the flag ref directly ("vm:flag_N") as the submitted identifier —
              # avoids collision with station-position-based flag_ids ("vm-flagN").
              flag_ref    = object_data['requires'] || ''
              # trusted: false (a client-driven completion); the explicit keyword also keeps the
              # positional validation_data hash unambiguous under Ruby 2.7 keyword separation.
              task_result = @game.complete_task!(task_id, { submittedFlags: [flag_ref] }, trusted: false)
              completed_tasks << task_id if task_result[:success]
            end
            response[:completedTasks] = completed_tasks
            response[:updatedTasks]   = []
          end

          @game.add_server_writes_to_answer!(response) if @game.deduction_case? # P10-S2: onEarn globals (§5.14)
          render json: response
        end
      end

      if flag_not_recorded
        render json: { success: false, reason: 'flag_not_recorded',
                       message: 'The flag could not be recorded. Try again.' },
               status: :unprocessable_entity
      end
    rescue ActiveRecord::RecordInvalid => e
      render json: {
        success: false,
        message: "Failed to save unlock: #{e.message}"
      }, status: :internal_server_error
    end

    # POST /games/:id/inventory
    # Update inventory
    def inventory
      authorize @game if defined?(Pundit)

      action_type = params[:action_type] || params[:actionType]
      item = params[:item]

      Rails.logger.info "[BreakEscape] inventory endpoint: action=#{log_safe(action_type)}, #{loggable_item_summary(item)}"

      begin
        # An add or a remove names an item as an object; a missing item, a string or an array
        # is a malformed request, answered with fixed text (never an exception message).
        if %w[add remove].include?(action_type) && !item.is_a?(ActionController::Parameters)
          return render json: { success: false, message: 'Invalid item' }, status: :bad_request
        end

        case action_type
        when 'add'
          # Validate item exists and is collectible
          source_npc_id = (params[:source_npc_id] || params[:sourceNpcId]).presence&.to_s
          # An add from a sign-in desktop names its PC and Copy or Move (access model 5.1)
          source_pc_id = (params[:source_pc_id] || params[:sourcePcId]).presence&.to_s
          # An add from a share opened in the network view names the share (slice 9.3a, section 5)
          source_resource_id = (params[:source_resource_id] || params[:sourceResourceId]).presence&.to_s
          transfer = params[:transfer].presence&.to_s
          # A device planted in a jack is in no room and no home (slice 9.3a, 4.1). Checked
          # here only for an add that names an id or a name: identity matches a bare type
          # against any item of that type. The item the add resolves to is checked below.
          client_item = item.to_unsafe_h
          # A blank card enters only by the server's start fill, never through this endpoint
          return render_blank_card_refused(item) if @game.writable_blank_id && client_item['id'] == @game.writable_blank_id
          # The Notepad: the client's hash only says "add it". The server stores its own fixed
          # copy, at most one per game; a repeat is a quiet success.
          if client_item['type'] == BreakEscape::DeclaredGrants::NOTEPAD_TYPE
            return render json: { success: true, already: true } if @game.notepad_held?

            @game.add_inventory_item!(NOTEPAD_ITEM.deep_dup)
            return render json: { success: true }
          end
          if (client_item['id'].present? || client_item['name'].present?) && @game.planted_device?(client_item)
            return render json: { success: false, message: BreakEscape::NetworkAccess::DEVICE_IN_USE },
                         status: :unprocessable_entity
          end
          # Already held and no giver named: nothing to add, so nothing to validate.
          # A reload used to re-send every held item like this, and re-validating an
          # NPC gift with no source NPC took the first NPC copy holding it in room
          # order, one the player may not have met (m10 F3: "NPC not encountered:
          # nightshade_lock"). A give that names its NPC still validates, so the
          # gift record for that NPC is kept.
          if source_npc_id.blank? && source_pc_id.blank? && source_resource_id.blank? && @game.inventory_includes?(item.to_unsafe_h)
            Rails.logger.info "[BreakEscape] Item already in inventory, accepted without revalidation: #{log_safe(item['type'])} / #{log_safe(item['name'])}"
            # R1-S1: a fact earned by a give_item reward arrives here as a held item; its entry is
            # served for the ids the player has earned (the ids come from the client's item; earned_fact_entries answers only earned ones)
            # P10-S1: in a deduction case the client's copy carries no unearned cell id, so the ids
            # come from the matching stored copy (deduction plan §4.1)
            held_source = @game.deduction_case? ? held_inventory_copy(item.to_unsafe_h) : item.to_unsafe_h
            held_entries = @game.earned_fact_entries(stored_item_fact_ids(held_source))
            answer = { success: true, already: true }
            answer[:facts] = held_entries unless held_entries.empty?
            # A side-quest credit already counted goes again, in case its first answer never arrived
            held = held_inventory_copy(item.to_unsafe_h)
            answer.merge!(@game.item_credit_answer(held['id'] || held.dig('scenarioData', 'id')))
            return render json: answer
          end
          # A dispensed coffee, water or fridge item comes only from POST dispense, which builds it
          if BreakEscape::Dispensers.dispensed_id?(client_item['id'])
            return render json: { success: false, message: "Item not found in scenario: #{echo_cut(item['type'])}" },
                          status: :unprocessable_entity
          end
          validation_error = validate_item_collectible(item, source_npc_id, source_pc_id: source_pc_id, transfer: transfer,
                                                                          source_resource_id: source_resource_id)
          # S8c unit 14: an item below a closed step, or out of reach, reads as an invented item.
          # S4b R1 M1: so does a refused take from a locked room not yet reached (no room name,
          # no "not takeable", no "Container not unlocked")
          if lock_step_take_refused?(@collectible_item) || lock_step_take_error_hidden?(validation_error) ||
             take_error_in_unreached_room?(validation_error)
            validation_error = "Item not found in scenario: #{echo_cut(item['type'])}"
          end
          # The same for a claim that names the blank by type and name only
          if @game.writable_blank_id && @collectible_item.is_a?(Hash) && @collectible_item['id'] == @game.writable_blank_id
            return render_blank_card_refused(item)
          end
          if validation_error
            Rails.logger.warn "[BreakEscape] inventory validation failed: #{log_safe(validation_error, 160)}"
            return render json: { success: false, message: validation_error },
                         status: :unprocessable_entity
          end
          # EH1: an extra blank card (writableCards.extraBlanks) comes once, from its holder
          blank_claim = @game.extra_blank_claim!(@collectible_item, @collectible_location, source_npc_id)
          return render_extra_blank_claim(blank_claim, item) if %i[already refused].include?(blank_claim)
          if @collectible_item.is_a?(Hash) && @game.planted_device?(@collectible_item)
            return render json: { success: false, message: BreakEscape::NetworkAccess::DEVICE_IN_USE },
                         status: :unprocessable_entity
          end
          # Hidden in a room: the player still has this one. Only a take-back returns it.
          if @game.device_hidden?((@collectible_item.is_a?(Hash) && @collectible_item['id']) || client_item['id'])
            return render json: { success: false, message: 'Already in inventory' }, status: :unprocessable_entity
          end

          # Handed in for a favour or quest: a stale page cannot take it again (a copy still held is left alone)
          if @collectible_item.is_a?(Hash) && @game.handed_in_item_ids.include?(@collectible_item['id']) &&
             !@game.inventory_includes?(@collectible_item)
            return render json: { success: false, message: "Item not found in scenario: #{echo_cut(item['type'])}" },
                          status: :unprocessable_entity
          end

          Rails.logger.info "[BreakEscape] Adding item to inventory: #{log_safe(item['type'])} / #{log_safe(item['name'])}"
          # Store the server's copy, never the client's fields (M6): the key and
          # lockpick checks read opens_lock, scenarioData and type from it.
          # S7: a take or an NPC give stamps the facts the stored copy reveals; a declared grant does not
          stored_item = canonical_inventory_item(item.to_unsafe_h)
          @game.add_inventory_item!(stored_item,
                                    fact_source: !(@collectible_location.is_a?(Hash) && @collectible_location[:type] == 'grant'))
          # Remember what an NPC has handed over, so a reload does not restore it
          # to that NPC's itemsHeld (a later KO would drop a duplicate).
          if @collectible_location && @collectible_location[:type] == 'npc'
            @game.record_npc_gift!(@collectible_location[:npc_id], item.to_unsafe_h)
          end
          # Copy: the file stays on the PC and in its profile (access model 5.1)
          @game.record_copied_item!(@collectible_item['id']) if (source_pc_id || source_resource_id) && @collectible_transfer == 'copy'
          # A side-quest find: the item's addGlobal (Mythos tokens), once per game for this item
          item_credit = @game.credit_item_add_globals!(@collectible_item)
          Rails.logger.info "[BreakEscape] Item added successfully. Current inventory size: #{@game.player_state['inventory']&.length}"
          # No client reads the inventory echo from this answer (sync deltas P2); the
          # tray is reconciled by PUT /sync_state and the network delta answers.
          # R1-S1: the entries of the facts this take earned (the bootstrap withholds an unearned
          # fact's entry); nothing is added when the item reveals none.
          earned_entries = @game.earned_fact_entries(stored_item_fact_ids(stored_item))
          answer = earned_entries.empty? ? { success: true } : { success: true, facts: earned_entries }
          answer.merge!(item_credit)
          # Server trust S8 (review R2 M1): the room copy of a gated NPC item ships without its text
          # until the gate is met. The gate has just passed, so the stored copy's content fields go back
          # in the answer, and the client merges them into the item it holds.
          client_withheld = item['textWithheld'] == true || (item['scenarioData'].respond_to?(:[]) && item['scenarioData']['textWithheld'] == true)
          if @collectible_item.is_a?(Hash) &&
             ((@collectible_location.is_a?(Hash) && @collectible_location[:type] == 'npc' &&
               (@collectible_item.key?('giveRequires') || @collectible_item['withholdTextUntilGiven'] == true)) ||
              client_withheld)
            released = BreakEscape::Game.released_text_fields(@game.item_for_answer(stored_item))
            answer[:released] = released if released
          end
          @game.add_server_writes_to_answer!(answer) if @game.deduction_case? # P10-S2: onEarn globals (§5.14)
          render json: answer

        when 'remove'
          # A plant (engine plan section 6): the client names the object the device was used
          # on, and the server records it when that object takes the item, before removing.
          used_on = params[:used_on] || params[:usedOn]
          # A lapsed admin override (token expired, foothold unplugged, route dropped) refuses
          # the plant before anything is removed or recorded; the item stays in the tray (S5a).
          if used_on.present?
            usb_line = @game.plant_policy_refusal(item['id'], used_on)
            if usb_line
              return render json: { success: false, reason: 'usb_refused', error: usb_line },
                            status: :unprocessable_entity
            end
          end
          @game.record_planted_item!(item['id'], used_on) if used_on.present?
          @game.remove_inventory_item!(item['id'], item.to_unsafe_h)
          answer = { success: true }
          # EH1: held-item flags; a takeBack fit's clearGlobal set true (serverGlobals)
          @game.add_server_writes_to_answer!(answer) if @game.deduction_case? || @game.server_write_record[:globals].any?
          render json: answer

        when 'hide'
          # Hide a device in a plant (plant-hiding plan, section 7): its own branch, because a
          # refused hide must leave the device in the tray.
          spot = params[:hidden_in] || params[:hiddenIn]
          result = @game.hide_device!((item.is_a?(Hash) || item.is_a?(ActionController::Parameters)) ? item['id'] : nil, spot)
          if result[:ok]
            answer = { success: true, hidden: result[:hidden] }
            @game.add_server_writes_to_answer!(answer) if @game.deduction_case? # EH1: held-item flags
            render json: answer
          else
            body = { success: false, reason: result[:reason], message: result[:message] }
            body[:hidden] = result[:hidden] if result[:hidden]
            # Say why in the log: a retired hide is a deliberate 403, and the request line alone does not show it
            Rails.logger.info "[BreakEscape] inventory hide refused: #{log_safe(result[:reason])} (item #{log_safe(item.respond_to?(:[]) ? item['id'] : nil)})"
            render json: body, status: result[:reason] == 'retired' ? :forbidden : :unprocessable_entity
          end

        when 'retrieve'
          # Take a hidden device back (rogue WiFi; Game#retrieve_device!). Under with_game_lock,
          # so two take-backs at once give one item.
          item_id = (item.is_a?(Hash) || item.is_a?(ActionController::Parameters)) ? item['id'] : params[:item_id]
          # used_on (keylogger take-back): the object the item was fitted to
          result = @game.retrieve_device!(item_id, on: params[:used_on] || params[:usedOn])
          if result[:ok]
            # item: the held entry the hide kept, for the tray (plant-hiding.js showServerItem)
            answer = { success: true, retrieved: result[:retrieved], item: @game.item_for_answer(result[:item]) }
            # takeBack.clearGlobal went false on the server: the answer carries it (serverGlobals)
            @game.add_server_writes_to_answer!(answer) if @game.deduction_case? || result[:cleared_global]
            render json: answer
          else
            Rails.logger.info "[BreakEscape] inventory retrieve refused: #{log_safe(result[:reason])} (item #{log_safe(item_id)})"
            body = { success: false, reason: result[:reason], message: result[:message] }
            # not_hidden / not_fitted with the item already held: the retry of a take-back whose answer was lost
            body[:item] = @game.item_for_answer(result[:item]) if result[:item]
            render json: body, status: :unprocessable_entity
          end

        when 'update_saved_cards'
          # The RFID cloner's saved cards (kept for one release while old tabs still send
          # it; SYNC_DELTAS_PLAN 5.4). A filtered merge now: only a recorded card is kept.
          cards = Array(params[:saved_cards]).map { |c| c.respond_to?(:to_unsafe_h) ? c.to_unsafe_h : c }
          if @game.update_cloner_saved_cards!(cards)
            render json: { success: true }
          else
            render json: { success: false, message: 'No RFID cloner in inventory, or invalid card data' },
                   status: :unprocessable_entity
          end

        when 'remove_saved_card'
          # Remove one display card from the cloner's list (SYNC_DELTAS_PLAN P1). The copy
          # itself stands; the list is a display convenience.
          @game.remove_saved_card!(params[:card_id].to_s)
          render json: { success: true }

        else
          render json: { success: false, message: 'Invalid action' }, status: :bad_request
        end
      rescue NoServerCopy => e
        Rails.logger.error "[BreakEscape] Inventory add refused, no server copy: #{e.message}"
        render json: { success: false, message: 'Item not found in scenario' },
               status: :unprocessable_entity
      rescue ActiveRecord::RecordInvalid => e
        Rails.logger.error "[BreakEscape] Inventory save failed: #{e.message}"
        render json: { success: false, message: 'Failed to save inventory' },
               status: :unprocessable_entity
      rescue => e
        Rails.logger.error "[BreakEscape] Inventory error: #{e.class} - #{e.message}"
        Rails.logger.error e.backtrace.join("\n")
        render json: { success: false, message: 'Inventory error' },
               status: :internal_server_error
      end
    end

    # ==========================================
    # Access model: sign-in, sessions and card copies (ACCESS_MODEL_PLAN.md section 6)
    # ==========================================

    # POST /games/:id/login
    # Sign in at a sign-in PC with a username and password (pc_id, username, password),
    # or claim the owner's unlocked session (pc_id, claim: "owner", and the workstation
    # globals, which are only logged). The checks and answers are Game#attempt_login! and
    # Game#claim_login_session!.
    def login
      authorize @game if defined?(Pundit)

      pc_id = params[:pc_id].to_s
      return render json: { success: false, message: 'Missing pc_id' }, status: :bad_request if pc_id.empty?

      # A remote sign-in names the foothold it goes through (networks slice 9.3a, section 5)
      foothold = params[:foothold].presence&.to_s
      result =
        if params.key?(:claim)
          # The model refuses a claim that carries a foothold (an unlocked screen is
          # physical), so it is passed on rather than checked here: one place of truth.
          if params.key?(:credential) || from_param_given?
            # Keyring K2 (plan 7): claim stays first; claim with credential is the claim refusal.
            # K4: a claim is physical, so a claim that names a `from` source is refused too.
            { status: :unprocessable_entity, body: { success: false, message: BreakEscape::Game::LOGIN_CLAIM_REFUSED } }
          elsif params[:claim].to_s == 'owner'
            @game.claim_login_session!(pc_id, claim_globals, foothold: foothold)
          elsif params[:claim].to_s == 'guest'
            # Slice 9.2 sub-slice H: a session an NPC left open at a borrowed PC
            @game.claim_guest_session!(pc_id, foothold: foothold)
          else
            { status: :unprocessable_entity, body: { success: false, message: BreakEscape::Game::LOGIN_CLAIM_REFUSED } }
          end
        elsif params.key?(:credential)
          # Keyring K2 (plan 7): a credential body that also types a username or password gets
          # the generic refusal, uncounted; else the credential branch
          if params.key?(:username) || params.key?(:password)
            @game.credential_login_refusal
          else
            @game.attempt_credential_login!(pc_id, params[:credential].is_a?(String) ? params[:credential] : nil,
                                            login_route_params)
          end
        elsif params.key?(:relay)
          # A relay is never a typed sign-in (plan 3.8): the generic refusal, uncounted
          @game.credential_login_refusal
        else
          # K4: a typed password on the `from` sign-in screen is judged by the route (plan 9)
          @game.attempt_login!(pc_id, params[:username], params[:password], foothold: foothold,
                               from: params[:from], from_given: from_param_given?)
        end
      render json: result[:body], status: result[:status]
    end

    # GET /games/:id/mfa/device?item_id=  or  ?npc_id=
    # What a held code device shows (S8a unit 16): the only place a code reaches the browser. 404
    # for an unknown device, 403 unless the player holds it. With `npc_id` (S8b): the own phone of
    # an account a desk has re-enrolled, 403 for any other account. Reads only: no save.
    def mfa_device
      authorize @game if defined?(Pundit)

      response.headers['Cache-Control'] = 'no-store'
      item_id = params[:item_id]
      # S8b unit 18: `npc_id` (and no item_id) reads the own phone of an account a desk has
      # re-enrolled; both given, or neither, is the 404
      npc_id = params[:npc_id]
      answer = :not_found
      if item_id.is_a?(String) && !item_id.empty? && !params.key?(:npc_id)
        answer = @game.mfa_device_answer(item_id)
      elsif npc_id.is_a?(String) && !npc_id.empty? && !params.key?(:item_id)
        answer = @game.mfa_own_device_answer(npc_id)
      end
      case answer
      when :not_found then render json: { success: false, error: 'not found' }, status: :not_found
      when :no_device then render json: { success: false, error: 'no such device' }, status: :forbidden
      else render json: answer
      end
    end

    # POST /games/:id/mfa/verify
    # The six digits for a pending second step at a sign-in PC (pc_id, code). A request with no
    # pc_id, or one that names a target_type, gets the generic refusal. The checks and answers are
    # Game#verify_sign_in_code!.
    def mfa_verify
      authorize @game if defined?(Pundit)

      response.headers['Cache-Control'] = 'no-store'
      # S8c unit 14: the lock form (target_type and target_id) is dispatched here
      form = mfa_form
      return mfa_lock_verify if form == :lock
      return render_mfa_generic unless form == :pc

      pc_id = params[:pc_id]

      result = with_game_lock { @game.verify_sign_in_code!(pc_id, params[:code].is_a?(String) ? params[:code] : '') }
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/mfa/prompt
    # Ask the owner to approve a pending push second step at a sign-in PC (pc_id). A request with
    # no pc_id, or one that names a target_type, gets the generic refusal. The answers are
    # Game#prompt_sign_in! (S8a unit 20).
    def mfa_prompt
      authorize @game if defined?(Pundit)

      response.headers['Cache-Control'] = 'no-store'
      # S8c unit 14: the lock form (target_type and target_id) is dispatched here
      form = mfa_form
      return mfa_lock_prompt if form == :lock
      return render_mfa_generic unless form == :pc

      pc_id = params[:pc_id]

      result = with_game_lock { @game.prompt_sign_in!(pc_id) }
      render json: result[:body], status: result[:status]
    end

    # GET /games/:id/mfa/phone?npc_id=
    # The push requests waiting on a phone the player holds: the only place the three number
    # choices reach the browser. 403 unless that NPC's phone is held. `own=1` with no npc_id (S8b
    # unit 18) lists the waiting requests of every re-enrolled account, 403 when none is; both
    # given is the 403. Reads only: no save.
    def mfa_phone
      authorize @game if defined?(Pundit)

      response.headers['Cache-Control'] = 'no-store'
      return mfa_lock_phone if mfa_lock_phone_named? # S8c unit 14

      npc_id = params[:npc_id]
      answer = :no_phone
      if params.key?(:own)
        answer = @game.mfa_own_phone_answer if %w[1 true].include?(params[:own].to_s) && !params.key?(:npc_id)
      elsif npc_id.is_a?(String) && !npc_id.empty?
        answer = @game.mfa_phone_answer(npc_id)
      end
      if answer == :no_phone
        render json: { success: false, error: 'no such phone' }, status: :forbidden
      else
        render json: answer
      end
    end

    # POST /games/:id/mfa/approve
    # Approve (number for number matching) or deny a pending push from a held phone (pc_id,
    # number, deny, own). No held phone is 403. `own=1` names the own-phone form: a re-enrolled
    # account is approved only so (S8b unit 18); an old phone's approval for it is the 403 "no such
    # phone". The answers are Game#approve_sign_in!.
    def mfa_approve
      authorize @game if defined?(Pundit)

      response.headers['Cache-Control'] = 'no-store'
      # S8c unit 14: the lock form (target_type and target_id) is dispatched here
      form = mfa_form
      return mfa_lock_approve if form == :lock
      return render_mfa_generic unless form == :pc

      pc_id = params[:pc_id]

      number = params[:number]
      number = Integer(number, 10) if number.is_a?(String) && number.match?(/\A\d{1,3}\z/)
      number = nil unless number.is_a?(Integer)
      result = with_game_lock { @game.approve_sign_in!(pc_id, number: number, deny: params[:deny] == true || params[:deny] == 'true',
                                                       own: params[:own] == true || %w[1 true].include?(params[:own].to_s)) }
      if result == :no_phone
        render json: { success: false, error: 'no such phone' }, status: :forbidden
      else
        render json: result[:body], status: result[:status]
      end
    end

    # POST /games/:id/logout
    # End the session at a sign-in PC (pc_id). No checks.
    def logout
      authorize @game if defined?(Pundit)

      pc_id = params[:pc_id].to_s
      return render json: { success: false, message: 'Missing pc_id' }, status: :bad_request if pc_id.empty?

      # Ending a session can break a pivot; the model ends the onward sessions and returns
      # their ids (networks slice 9.3b, 5.1) for pc-sessions.js.
      ended = @game.logout_session!(pc_id)
      # Keyring K5 (plan 10): tokenExpiredPcIds names the expired token sessions the prune ended
      render json: @game.with_token_expired_pc_ids({ success: true, endedPcIds: Array(ended) })
    end

    # POST /games/:id/lock_session
    # Lock the held session at a sign-in PC (pc_id): it stays held, but the player must sign
    # in again (POST /login, the same password check, no unlock route) to use it. Only the
    # holder can lock; a PC with no held session is refused 422. The answer is the delta
    # { success, pcId, locked }, so the sessions map is never re-sent whole.
    def lock_session
      authorize @game if defined?(Pundit)

      pc_id = params[:pc_id].to_s
      return render json: { success: false, message: 'Missing pc_id' }, status: :bad_request if pc_id.empty?

      result = @game.lock_session!(pc_id)
      render json: result[:body], status: result[:status]
    end

    # GET /games/:id/login_accounts?pc_id=
    # The account tiles for a reachable sign-in PC's loginPicker (5.3), refreshed each
    # time the sign-in screen opens.
    def login_accounts
      authorize @game if defined?(Pundit)
      # The answer can carry a written-down password (slice 9.1, 5.3): never cached.
      response.headers['Cache-Control'] = 'no-store'

      info = @game.find_login_pc(params[:pc_id].to_s)
      return render_error("Sign-in PC not found: #{params[:pc_id]}", :not_found) unless info

      # A request that carries a foothold is the remote sign-in screen (credential keyring K0,
      # section 5.1): judged by reach through the foothold, never at the keyboard, and never
      # given a post-it. A malformed foothold is refused here (400), never falling through to
      # the keyboard branch. "Carries a foothold" means any non-empty string (a whitespace-only
      # scalar such as foothold=%09 is not present? but still a foothold request, so it must not
      # win the keyboard answer), or a structured value (array or hash/Parameters). Only a
      # missing or truly empty foothold= stays on the keyboard path below.
      # Keyring K4 (plan 9): a request that names a `from` source is the remote sign-in screen
      # reached from a held desktop. Malformed (with a foothold too, or in a scenario that
      # declares no credentials) is 400; every source failure is 403 in the model.
      if from_param_given?
        if params.key?(:foothold) || !@game.credentials_declared?
          return render json: { error: 'Invalid from' }, status: :bad_request
        end

        # S4b R4 m1: a from= that is no sign-in PC cannot be honest: an unreached PC answers as an
        # invented id, as the keyboard screen does
        if params[:from].is_a?(String) && !@game.route_could_be_honest?({ from: params[:from] }) &&
           !@game.login_pc_reachable?(info)
          return render_error("Sign-in PC not found: #{params[:pc_id]}", :not_found)
        end

        result = @game.from_login_accounts(info, params[:from])
        return render json: result[:body], status: result[:status]
      end

      foothold = params[:foothold]
      foothold_request =
        case foothold
        when String then !foothold.empty?
        when Array, Hash, ActionController::Parameters then true
        else false
        end
      if foothold_request
        # S4b R4 m1: a foothold the scenario never declares cannot be honest (see from= above)
        if foothold.is_a?(String) && !@game.route_could_be_honest?({ foothold: foothold }) &&
           !@game.login_pc_reachable?(info)
          return render_error("Sign-in PC not found: #{params[:pc_id]}", :not_found)
        end

        result = @game.remote_login_accounts(info, foothold.to_s)
        return render json: result[:body], status: result[:status]
      end

      # S4b R3 m2: a PC the keyboard cannot reach answers as an invented id; a headless host in a
      # reachable room keeps its 403
      return render_error("Sign-in PC not found: #{params[:pc_id]}", :not_found) unless @game.login_pc_reachable?(info)

      # A headless host has no screen and no tiles (networks slice 9.3a, section 5)
      if BreakEscape::NetworkModel.headless?(info[:object])
        return render_error("PC not reachable: #{params[:pc_id]}", :forbidden)
      end
      # The sign-in screen at a switched-off PC's keyboard is not shown (q72). This keyboard
      # off-branch runs only for a request with no foothold: a foothold request is intercepted
      # above and judged by reach (K0 section 5.1), never here. The PC is physically reachable,
      # so saying it is off tells nothing new.
      if @game.host_service_off?(info[:object])
        return render json: { error: BreakEscape::NetworkAccess::PC_OFF_MESSAGE, reason: 'off' }, status: :forbidden
      end

      answer = { pc_id: info[:object]['id'], loginAccounts: @game.login_account_tiles(info[:object]) }
      # A written-down note is seen at the PC's own keyboard only. A foothold request never
      # reaches here (the remote branch above handles it), so this keyboard answer carries the note.
      note = @game.login_postit_for(info[:object])
      answer[:postitNote] = note if note
      render json: answer
    end

    # POST /games/:id/clone_card
    # Record a copy the card copier saved (npc_id or object_id, and card_id): only the
    # source's own card, and only while an rfid_cloner is held (4.2).
    def clone_card
      authorize @game if defined?(Pundit)

      # The display card the copy saves to the cloner's list (SYNC_DELTAS_PLAN P1): stored
      # only for a copy the server records, and only its rfid_data is read from the client.
      # Capped at 8 KB before parsing (refuse_oversized_body, clone_card).
      card = params[:card].respond_to?(:to_unsafe_h) ? params[:card].to_unsafe_h : nil
      result = @game.record_card_clone!(
        card_id: params[:card_id].to_s,
        npc_id: params[:npc_id].presence&.to_s,
        object_id: params[:object_id].presence&.to_s,
        held_card: ActiveModel::Type::Boolean.new.cast(params[:held_card]) == true,
        card: card
      )
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/npc_frustration (slice 9.2, ACCESS_MODEL_SLICE_9_2_PLAN.md 9.1):
    # { reports: [{ npc_id, event, need, object_id, missing, rearmed }] }, one answer each
    # An honest batch (20 reports, a few causes each) is a few kilobytes; a larger body is
    # refused before the body is parsed (review R1 M1, R2 n1: refuse_oversized_npc_frustration).
    NPC_FRUSTRATION_MAX_BYTES = 64 * 1024

    def npc_frustration
      authorize @game if defined?(Pundit)
      raw = params[:reports]
      reports = raw.is_a?(Array) ? raw.map { |r| r.respond_to?(:to_unsafe_h) ? r.to_unsafe_h : r } : raw
      result = @game.report_npc_uses!(reports)
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/npc_workaround (slice 9.2, ACCESS_MODEL_SLICE_9_2_PLAN.md 6 and 9.1):
    # { npc_id, index, hand, dropped, cut } from the workaround runner. 403 for a hand-over the server
    # never made (or already spent other than as done), 425 before the dwell.
    def npc_workaround
      authorize @game if defined?(Pundit)
      # Review R2 N3: only true (or "true") is a drop; {} or [1] is not
      dropped = [true, 'true'].include?(params[:dropped])
      ActiveRecord::Base.transaction do
        # Sub-slice H: a share_login reports `heard` (true or "true" only) and the room it was heard in
        heard = [true, 'true'].include?(params[:heard])
        room_id = params[:room_id].is_a?(String) ? params[:room_id] : nil
        # q43 review R1 M1: a borrow cut short after the sit (true or "true" only)
        cut = [true, 'true'].include?(params[:cut])
        result = @game.complete_npc_workaround!(npc_id: params[:npc_id], index: params[:index], hand: params[:hand],
                                                dropped: dropped, heard: heard, room_id: room_id, cut: cut)
        body = result[:body]
        # An own room is never propped open for the player (no NPC opens it; the validator errors too)
        if result[:status] == :ok && result[:open_room] && !@game.own_room?(result[:open_room])
          body = body.merge('roomData' => serve_opened_room(result[:open_room]))
        end
        render json: body, status: result[:status]
      end
    end

    # POST /games/:id/feed_post (slice 9.2 C, ACCESS_MODEL_SLICE_9_2_PLAN.md 8.3 and 9.1):
    # { npc_id, object_id }, sent after a met social media use; object_id is where the use was,
    # null for the NPC's phone (user decision q33). The NPC's next post and its fact, or
    # { post: null, done } when none is left, it is too soon or the source is refused.
    def feed_post
      authorize @game if defined?(Pundit)
      source = params[:object_id]
      source = false unless source.nil? || source.is_a?(String) # any other shape is refused
      result = @game.reveal_feed_post!(params[:npc_id].is_a?(String) ? params[:npc_id] : nil, source)
      @game.add_server_writes_to_answer!(result[:body]) if @game.deduction_case? # P10-S2: onEarn globals (§5.14)
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/friendface_phone: open a Friendface phone the player holds (q35,
    # FRIENDFACE_PHONE_ITEM_PLAN.md section 4). npc_id a string: that NPC's phone; null: the
    # player's own. Read only; refused unless the server's inventory holds that phone.
    def friendface_phone
      authorize @game if defined?(Pundit)
      npc_id = params[:npc_id]
      npc_id = false unless npc_id.nil? || npc_id.is_a?(String) # any other shape is refused
      # Review R3 n5: the revealed posts come back only when asked for (tests); the game never reads them
      result = @game.open_friendface_phone(npc_id, with_posts: params[:posts].to_s == '1')
      render json: result[:body], status: result[:status]
    end

    # ==========================================
    # Objectives System
    # ==========================================

    # GET /games/:id/objectives
    # Returns current objectives and their state
    def objectives
      authorize @game if defined?(Pundit)

      render json: @game.objectives_state
    end

    # ==========================================
    # Networks (docs/achitechture/ACCESS_MODEL_SLICE_9_3_PLAN.md, section 5). The checks
    # and answers are in Game's NetworkAccess concern.
    # ==========================================

    # GET /games/:id/network?foothold=&hint=
    # The network view for every held foothold, or the one named. `hint` is a finding id: in an
    # "ask" scenario that finding's row then lists the held cards that fit it.
    def network
      authorize @game if defined?(Pundit)

      result = @game.network_view(params[:foothold].presence&.to_s, hint: params[:hint].presence&.to_s)
      # Names of techniques the player has heard of (ids from the browser; anything else is ignored).
      if params.key?(:heard) && result[:status] == :ok && result[:body].is_a?(Hash)
        heard = BreakEscape::NetworkModel.heard_techniques(@game.scenario_data, params[:heard])
        result[:body][:heardTechniques] = heard if heard.any?
      end
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/network/plant (jack_id, optional device_id)
    def network_plant
      authorize @game if defined?(Pundit)

      jack_id = params[:jack_id].to_s
      return render json: { success: false, error: 'Missing jack_id' }, status: :bad_request if jack_id.empty?

      result = @game.plant_device!(jack_id, params[:device_id].presence&.to_s, delta: inventory_delta_opt_in?)
      add_held_writes_to_result!(result) # EH1: held-item flags
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/wear (item_id, worn) -- put a held wearable item on or take it off
    # (docs/achitechture/WEARABLE_BUILD_LOG.md). The server checks the item is held and
    # wearable, keeps one item worn at a time and writes the worn global itself; sync_state
    # cannot. worn defaults to true; worn false with no item_id takes off whatever is worn.
    def wear
      authorize @game if defined?(Pundit)

      worn = params.key?(:worn) ? ActiveModel::Type::Boolean.new.cast(params[:worn]) : true
      item_id = params[:item_id].presence&.to_s
      if worn && item_id.nil?
        return render json: { success: false, message: 'Missing item_id' }, status: :bad_request
      end

      result = @game.wear!(item_id, worn)
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/dispense { dispenser_id } -- take a coffee, a glass of water or something
    # from the fridge (DispenserUse). The server resolves the id to a dispenser in a room the
    # player has reached, keeps one item of each kind held and builds the item itself; the
    # answer's added list is the inventory delta. A fridge's cake or pizza is picked here.
    # Under :with_game_lock (around_action above): with_lock reloads the row, so the hold check
    # and the save see every write that committed first.
    def dispense
      authorize @game if defined?(Pundit)

      dispenser_id = params[:dispenser_id]
      dispenser_id = nil unless dispenser_id.is_a?(String)
      result = @game.dispense!(dispenser_id)
      render json: result[:body], status: result[:status]
    end

    # GET /games/:id/role -- "What do you bring?" (EH1, ROLES_PLAN "Picking the role"). Shows the
    # game's roles from its own copy of the mission. Writes nothing: loading it is no progress.
    # With a role set (or the game started) it shows the role read-only and links to the game.
    def role_page
      authorize @game, :show? if defined?(Pundit)
      return redirect_to(game_page_path_for(@game)) unless @game.player_roles?

      @mission = @game.mission
      @roles = @game.player_roles.map { |role| @game.role_public_view(role) }
      @chosen_role = @game.player_role && @game.role_public_view(@game.player_role)
      @choice_pending = @game.role_choice_needed?
      @can_choose = @choice_pending && @game.player == current_player
      @game_url = game_page_path_for(@game)
      # EH start screens: technique rows, Back to Difficulty and the last pick preselected
      if @game.start_screens?
        @start_screens = true
        @role_techniques = @game.player_roles.to_h { |role| [role['id'], @game.role_technique_view(role)] }
        @role_prefill = @game.role_prefill if @can_choose
        @back_url = difficulty_page_game_path(@game) if @can_choose
        viewer_way_back if @choice_pending && !@can_choose
      end
      render :role, layout: false
    end

    # POST /games/:id/role { roleId } -- pick this game's role, once, before any progress. The
    # browser sends only the id; the server owns the kit, the settings and player_role.
    def choose_role
      authorize @game, :show? if defined?(Pundit)
      unless @game.player == current_player
        return render json: { success: false, reason: 'not_your_game', error: 'Only the player can choose their role.' },
                      status: :forbidden
      end

      result = @game.choose_player_role!(params[:roleId])
      body = result[:body]
      body = body.merge(redirect_url: game_page_path_for(@game)) if result[:status] == :ok
      render json: body, status: result[:status]
    end

    # GET /games/:id/difficulty -- EH start screens: Easy, Normal or Tough, three big cards, with Back
    # to You. Read-only once the game is under way (shows the saved word, or nothing).
    def difficulty_page
      authorize @game, :show? if defined?(Pundit)
      return redirect_to(game_page_path_for(@game)) unless @game.start_screens?

      @mission = @game.mission
      @can_choose = @game.start_screens_open? && @game.player == current_player
      @difficulty = @game.difficulty_prefill
      @back_url = configuration_path(game_id: @game.id)
      @game_url = game_page_path_for(@game)
      @waiting = @game.difficulty_choice_needed? && !@can_choose
      viewer_way_back if @waiting
      render :difficulty, layout: false
    end

    # POST /games/:id/difficulty { difficulty } -- one of three words, only before the game starts,
    # under the game lock (around_action). A second submit before then replaces the first (Back).
    def choose_difficulty
      authorize @game, :show? if defined?(Pundit)
      unless @game.player == current_player
        return render json: { success: false, reason: 'not_your_game', error: 'Only the player can choose the difficulty.' },
                      status: :forbidden
      end

      result = @game.choose_difficulty!(params[:difficulty])
      body = result[:body]
      if result[:status] == :ok
        next_url = @game.role_choice_needed? ? role_page_game_path(@game) : game_page_path_for(@game)
        body = body.merge(redirect_url: next_url)
      end
      render json: body, status: result[:status]
    end

    # EH start screens: where someone who isn't the player goes back to from a start screen of a
    # game that hasn't started ("Go to the game" would only bring them here again): the host's
    # return page, else the mission list.
    def viewer_way_back
      links = shell_links_for(@game)
      @viewer_back_url = links[:return_url].presence || root_path
      @viewer_back_label = links[:return_label].presence || 'Back'
    end
    private :viewer_way_back

    # POST /games/:id/pin_dust { targetType, targetId, apply }
    # Dust a PIN pad with the fingerprint kit: answers the distinct digits of the PIN (sorted,
    # never their order) once per lock, and only while the server's inventory holds a real kit.
    # apply false asks what the pad already learnt (so a reload keeps it greyed).
    def pin_dust
      authorize @game if defined?(Pundit)

      # Only a real true (JSON true, or the string 'true') applies; anything else is a read-only peek
      apply = params[:apply] == true || params[:apply].to_s == 'true'
      result = @game.pin_dust!(params[:targetType].to_s, params[:targetId].to_s, apply: apply)
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/network/join (ap_id, optional key) -- join an in-game Wi-Fi network
    # through an access point (slice 9.3b sub-slice W, 5.3). The key is compared on the
    # server; an open network sends no key.
    # POST /games/:id/deduction/fact { fact?, via, id, n? } (P10-S1, deduction plan §5.14 "Earning a
    # cell"): earns one cell, or with no `fact` the cells of grant `n` of that source. 404 without a case.
    def deduction_fact
      # The player's own game, as show (no policy method of its own, so GamePolicy stays unchanged)
      authorize @game, :show? if defined?(Pundit)

      # The body's `id` names the route's source; params[:id] is the game, so read the body itself
      result = @game.claim_deduction_fact!(request.request_parameters.slice('fact', 'via', 'id', 'n'))
      body = result[:body]
      @game.add_server_writes_to_answer!(body) if result[:status] == :ok
      render json: body, status: result[:status]
    end

    # POST /games/:id/deduction/verdict { suspect, value, kind, source, profile } (P10-S2, deduction plan §5.14)
    def deduction_verdict
      deduction_answer(:record_deduction_verdict!, %w[suspect value kind source profile])
    end

    # POST /games/:id/deduction/close { verdicts?, ko? } (P10-S2)
    def deduction_close
      deduction_answer(:close_deduction_case!, %w[verdicts ko])
    end

    # POST /games/:id/deduction/retry { choice } (P10-S2)
    def deduction_retry
      deduction_answer(:retry_deduction_case!, %w[choice])
    end

    # POST /games/:id/deduction/favour { suspect } (P10-S2)
    def deduction_favour
      deduction_answer(:do_deduction_favour!, %w[suspect])
    end

    # POST /games/:id/deduction/ask { speaker, about, topic, channel } (clue rules, plan B 3.2): one person's answer about
    # another on a topic, stored and replayed (TopicAsk). Refusals are 200 with a reason; 422 is malformed input.
    def deduction_ask
      deduction_answer(:do_topic_ask!, %w[speaker about topic channel])
    end

    # POST /games/:id/deduction/breakin { suspect, topic } (clue rules, plan B 3.3): one search of a suspect's break-in
    # object, earning the lowest unheld cell of the topic (TopicBreakin). Refusals are 200 with a reason; 422 is malformed.
    def deduction_breakin
      deduction_answer(:do_topic_breakin!, %w[suspect topic])
    end

    # POST /games/:id/deduction/records_pick { pc, suspect, topic } (H7b R1, CONTRACT_PICK.md): an admin session at a staff
    # desk copies one guest record, once per desk (TopicRecordsPick). Refusals are 200 with a reason; 422 is malformed.
    def deduction_records_pick
      deduction_answer(:do_topic_records_pick!, %w[pc suspect topic])
    end

    # POST /games/:id/deduction/log_pick { reader, suspect } (clue rules v63, section 1): open one person's row of a
    # location log, once per log (TopicLogPick). `reader` is the terminal's object id; it passes log_rows' reach checks
    # or the pick is refused as not served. Refusals are 200 with a reason; 422 (400 for a malformed reader id) is bad input.
    def deduction_log_pick
      authorize @game, :show? if defined?(Pundit)

      response.headers['Cache-Control'] = 'no-store'
      body = request.request_parameters
      source_id, answer = log_reader_answer(body['reader'])
      return render_log_reader_refusal(:invalid) if source_id == :invalid

      begin
        result = @game.do_topic_log_pick!(body.slice('suspect'), served_source: answer ? source_id : nil)
      rescue BreakEscape::DeductionCase::InvalidCase => e
        Rails.logger.error("[deduction] game #{@game.id}: #{e.message}")
        return render json: { error: 'case invalid' }, status: :unprocessable_entity
      end
      reply = result[:body]
      @game.add_server_writes_to_answer!(reply) if result[:status] == :ok || result[:status] == :unprocessable_entity
      render json: reply, status: result[:status]
    end

    # POST /games/:id/deduction/moment { id } (influence): a moment or lapse the conversation reports, counted once.
    def deduction_moment
      deduction_answer(:do_influence_moment!, %w[id])
    end

    # POST /games/:id/deduction/favour_ask { suspect } (#favour_ask): a personal favour is now on.
    def deduction_favour_ask
      deduction_answer(:do_topic_favour_ask!, %w[suspect])
    end

    # POST /games/:id/deduction/quest_ask { suspect } (relic quests): the suspect names the relic they want; stored and
    # replayed (RelicQuests). Refusals are 200 with a reason; 422 is malformed input.
    def deduction_quest_ask
      deduction_answer(:do_relic_quest_ask!, %w[suspect])
    end

    # POST /games/:id/deduction/quest { suspect, show?, keep? } (personal quests S4): the hand-in of a `quests` case;
    # `show: true` (topic clues) earns the errand clue before the vouching popup and hands nothing over; `keep: true`
    # answers ok and does nothing (shows claim nothing since review R2, major 5)
    def deduction_quest
      deduction_answer(:do_deduction_quest!, %w[suspect show keep])
    end

    # POST /games/:id/deduction/accuse { suspect } (personal quests S5): the fight-start record. The answer is
    # `{ ok: true }` for every member in every deal, so it is rendered as it is, with no server writes added.
    def deduction_accuse
      authorize @game, :show? if defined?(Pundit)
      result = @game.do_deduction_accuse!(request.request_parameters.slice('suspect'))
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/deduction/shot { target, members, shotId } (EH1, T4 4.4): one revolver round, under the game lock.
    # Accepted: `{ ok: true, rounds: n }` for every deal, with no server writes added (nothing role-dependent rides it).
    # A failed topic deal that left members out of a fighter shot adds `members: false` (nothing about their roles).
    # Refused: `{ ok: false, reason }` with empty, bad_target, finale_calm, busy, not_here or not_dealt, and nothing spent. A scenario without
    # social.deduction.shot answers 404 with no body, as if the route did not exist.
    def deduction_shot
      authorize @game, :show? if defined?(Pundit)
      # Under with_game_lock: a shot fired before a Start over spends nothing in the new run.
      return render_other_run if @game.other_run?(request_run_id, named: request_names_run?)

      result = @game.do_deduction_shot!(request.request_parameters.slice('target', 'members', 'shotId'))
      return head :not_found if result[:status] == :not_found

      body = result[:body]
      if result[:status] == :ok
        # As doom_add: the rounds, and whatever the noise moved (tide, a crossed threshold's effects)
        @game.add_server_writes_to_answer!(body)
        body[:doom][:applied] = @game.doom_client_applied if body[:doom]
      end
      render json: body, status: result[:status]
    end

    # POST /games/:id/deduction/settle { suspect, lost?, search?, auto? } (personal quests S5): the fight's outcome.
    # `search` is the body search a searchBody case needs; `auto` marks one the browser made for the player.
    def deduction_settle
      deduction_answer(:do_deduction_settle!, %w[suspect lost search auto])
    end

    # POST /games/:id/deduction/go_below (personal quests S5): the one-way finale stamp
    def deduction_go_below
      deduction_answer(:do_deduction_go_below!, [])
    end

    # POST /games/:id/deduction/report_in (PQ S7a): the player's opt-in report; the body is `{ ok: true }` in every deal
    def deduction_report_in
      deduction_answer(:do_deduction_report_in!, [])
    end

    # POST /games/:id/deduction/rite (PQ S6c): read-only, the tide and its causes for the rite screen.
    def deduction_rite
      deduction_answer(:do_deduction_rite!, [])
    end

    # POST /games/:id/deduction/quest_steps (PQ S6b): read-only, the two step ticks of every quest, for the Quests page.
    # Evidence is role-free, so the answer is the same for a cultist's quest and an innocent's.
    def deduction_quest_steps
      deduction_answer(:do_deduction_quest_steps!, [])
    end

    # POST /games/:id/deduction/reach (EH1): read-only, the cells that have "gone quiet", ids only, for the casebook.
    def deduction_reach
      deduction_answer(:do_deduction_reach!, [])
    end

    # POST /games/:id/deduction/finish { endingConfirmed } (P10-S3, deduction plan §5.14 "Finish"): every
    # close-time action and task; answers { case, settled, effects, skippedTasks? } with the server writes.
    def deduction_finish
      deduction_answer(:finish_deduction_case!, %w[endingConfirmed])
    end

    # POST /games/:id/doom/add { source, n } (doom design section 3.6): one client-run rise by a named
    # source. The amount is the server's; `n` is the browser's send count, the replay guard. 404 without a bar.
    def doom_add
      authorize @game, :show? if defined?(Pundit)

      result = with_game_lock { @game.doom_add!(request.request_parameters.slice('source', 'n')) }
      body = result[:body]
      if result[:status] == :ok
        @game.add_server_writes_to_answer!(body)
        body[:doom][:applied] = @game.doom_client_applied if body[:doom]
      end
      render json: body, status: result[:status]
    end

    # POST /games/:id/mythos/hint { kind: 'door'|'object', id, buy } (MythosHints): the assistant's one line about a
    # locked door or object. Without networkView.assistant it answers 404 with no body, as an unknown route would.
    def mythos_hint
      authorize @game, :show? if defined?(Pundit)

      result = with_game_lock do
        next { status: :not_found } unless @game.mythos_hints_enabled?
        next { status: :conflict } if @game.other_run?(request_run_id, named: request_names_run?)

        @game.mythos_hint!(request.request_parameters.slice('kind', 'id', 'buy'))
      end
      return head :not_found if result[:status] == :not_found
      return render_other_run if result[:status] == :conflict

      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/mythos/clue { person, post, launcher? } (MythosClues, tmp/handover/hack1/HEARSAY_CONTRACT.md): the
    # people run's read of a post that carries an unearned case cell, as a hearsay item. 404 with a body unless the
    # mission has people on and a case; that depends on the mission alone. Never cached: a replay must come from here.
    def mythos_clue
      authorize @game, :show? if defined?(Pundit)

      result = with_game_lock do
        next { status: :not_found, body: { error: 'not found' } } unless @game.mythos_people_enabled?
        next { status: :conflict } if @game.other_run?(request_run_id, named: request_names_run?)

        @game.mythos_clue!(request.request_parameters.slice('person', 'post', 'launcher'))
      end
      return render_other_run if result[:status] == :conflict

      response.headers['Cache-Control'] = 'no-store'
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/mythos/read { host | account, message? } (MythosReads, tmp/handover/hack1/ACCOUNTS_CONTRACT.md):
    # a quote, or one message read, from a machine or account the player has broken into. 404 as mythos/clue.
    def mythos_read
      authorize @game, :show? if defined?(Pundit)

      result = with_game_lock do
        next { status: :not_found, body: { error: 'not found' } } unless @game.mythos_people_enabled?
        next { status: :conflict } if @game.other_run?(request_run_id, named: request_names_run?)

        @game.mythos_read!(request.request_parameters.slice('host', 'account', 'message'))
      end
      return render_other_run if result[:status] == :conflict

      response.headers['Cache-Control'] = 'no-store'
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/doom/tick {} (design section 3.3): drift, on the narrow locked row like sync_state.
    # 204 unless the level or a crossing changed.
    def doom_tick
      body = nil
      status = :no_content
      format_refusal = nil
      Game.transaction do
        @game = Game.lock.select(*sync_state_columns).find(params[:id])
        authorize @game, :show? if defined?(Pundit)
        format_refusal = sync_format_refusal
        raise ActiveRecord::Rollback if format_refusal

        if @game.doom_on?
          changed = @game.doom_tick!(BreakEscape::OpsLog.clock, resume: request.request_parameters['resume'] == true,
                                                                chat: BreakEscape::TideEvents.tick_chat_param(request.request_parameters['chat']))
          @game.save!(validate: false) if @game.changed?
          if changed
            body = @game.add_server_writes_to_answer!({ ok: true })
            status = :ok
          end
        else
          body = { error: 'no doom' }
          status = :not_found
        end
      end
      return render_format_refusal(format_refusal) if format_refusal

      body ? render(json: body, status: status) : head(:no_content)
    end

    def network_join
      authorize @game if defined?(Pundit)

      ap_id = params[:ap_id].to_s
      return render json: { success: false, error: 'Missing ap_id' }, status: :bad_request if ap_id.empty?

      result = @game.join_network!(ap_id, params[:key].presence&.to_s, delta: inventory_delta_opt_in?)
      add_held_writes_to_result!(result) # EH1: held-item flags
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/network/scan (foothold, and one of network_id or host_id): a sweep of a
    # discovery network, or a scan of a host's services (OPS_CORE_PLAN.md section 6). A request
    # that is not well formed is one 400 that depends on no id.
    def network_scan
      authorize @game if defined?(Pundit)

      scan = %i[network_id host_id].select { |key| params.key?(key) }
      ids = ([:foothold] + scan).map { |key| params[key] }
      unless scan.size == 1 && ids.all? { |value| value.is_a?(String) && !value.empty? && value.length <= 200 }
        return render json: { success: false, reason: 'bad_request' }, status: :bad_request
      end

      result = scan.first == :network_id ? @game.scan_network!(params[:foothold], params[:network_id]) : @game.scan_host!(params[:foothold], params[:host_id])
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/network/check (foothold, host_id, service): checks a scanned service for
    # findings (OPS_CORE_PLAN.md section 6). One 400 for any parameter that is missing, not a string,
    # empty or over 200 characters; it depends on no id.
    def network_check
      authorize @game if defined?(Pundit)

      ids = %i[foothold host_id service].map { |key| params[key] }
      return render json: { success: false, reason: 'bad_request' }, status: :bad_request unless ops_ids_well_formed?(ids)

      result = @game.check_service!(*ids)
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/network/confirm (foothold or pc, finding_id): settles a finding the player holds.
    # H7b L1: `pc` in place of `foothold` reaches a local finding through a session at that PC; exactly
    # one of the two, else the one 400.
    def network_confirm
      authorize @game if defined?(Pundit)

      route = ops_route_param
      ids = [route&.last, params[:finding_id]]
      return render json: { success: false, reason: 'bad_request' }, status: :bad_request unless route && ops_ids_well_formed?(ids)

      result = route.first == :pc ? @game.confirm_finding!(nil, params[:finding_id], pc: route.last) : @game.confirm_finding!(*ids)
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/network/technique (foothold, finding_id, item_id): uses a technique card on a
    # finding (OPS_CORE_PLAN.md sections 5.4 and 6). One 400 for any parameter that is missing, not a
    # string, empty or over 200 characters; it depends on no id.
    def network_technique
      authorize @game if defined?(Pundit)

      route = ops_route_param
      ids = [route&.last, params[:finding_id], params[:item_id]]
      return render json: { success: false, reason: 'bad_request' }, status: :bad_request unless route && ops_ids_well_formed?(ids)

      pc = route.last if route.first == :pc
      foothold = route.last unless pc
      result = @game.use_technique!(foothold, params[:finding_id], params[:item_id], pc: pc)
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/network/look (pc, via, hint?): looks round a sign-in PC from a session held there
    # (H7b L1, CONTRACT_LOOK.md 3). `via` is one look or a list of 1 to 4 different ones. One 400 for a
    # `pc` or `via` that is not well formed; it depends on no id. A `hint` that is not a well-formed id is
    # read as none.
    def network_look
      authorize @game if defined?(Pundit)

      pc = params[:pc]
      vias = ops_look_vias(params[:via])
      return render json: { success: false, reason: 'bad_request' }, status: :bad_request unless ops_ids_well_formed?([pc]) && vias

      hint = params[:hint]
      hint = nil unless ops_ids_well_formed?([hint])
      result = @game.look_round!(pc, vias, hint: hint)
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/network/unplug (jack_id)
    def network_unplug
      authorize @game if defined?(Pundit)

      jack_id = params[:jack_id].to_s
      return render json: { success: false, error: 'Missing jack_id' }, status: :bad_request if jack_id.empty?

      result = @game.unplug_device!(jack_id, delta: inventory_delta_opt_in?)
      add_held_writes_to_result!(result) # EH1: held-item flags
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/network/implant (pc_id, shape = 'dropped' | 'session', optional path)
    # A device in a PC (not a jack) grants a foothold: a dropped device an NPC uses, or a
    # BadUSB the player plugs into a PC they hold a session on (slice 9.3b sub-slice I, 5.5).
    def network_implant
      authorize @game if defined?(Pundit)

      pc_id = params[:pc_id].to_s
      return render json: { success: false, error: 'Missing pc_id' }, status: :bad_request if pc_id.empty?

      shape = params[:shape].presence&.to_s
      return render json: { success: false, error: 'Missing shape' }, status: :bad_request unless %w[dropped session].include?(shape)

      result = @game.implant_foothold!(pc_id, shape, params[:path].presence&.to_s, delta: inventory_delta_opt_in?)
      add_held_writes_to_result!(result) # EH1: held-item flags
      render json: result[:body], status: result[:status]
    end

    # GET /games/:id/capture_secrets
    # The authored secret for each SE credential capture the server sees was earned.
    # filtered_scenario_for_bootstrap strips the secret from the bootstrap, so the browser
    # holds it only once the capture has landed (the captures view fetches it then). Gated
    # on the server's own persisted se_captures record and on social.captures.revealSecret;
    # see Game#capture_secrets_for_client.
    def capture_secrets
      authorize @game if defined?(Pundit)

      body = { secrets: @game.capture_secrets_for_client }
      # The usernames on captures of account holders, for the remote sign-in screen's
      # Captured sign-ins list (networks slice 9.3a, 4.4). That screen exists only in a
      # scenario with networks, so a scenario without them gets the first slice's answer.
      body[:accounts] = @game.account_capture_usernames if @game.network_scenario?
      # Found Wi-Fi keys (FoundWifiKeys): only in a scenario with a keyed Wi-Fi network. Never logged.
      body[:wifiKeys] = @game.found_wifi_keys_for_client(secrets: body[:secrets]) if @game.wifi_keys_possible?
      render json: body
    end

    # GET /games/:id/captured_passwords?screen=&target=&type=&foothold=&from=&relay=&pinLength=&hints=1&account=
    # The Captured passwords list (Game#captured_passwords_for_client): every password the player
    # holds that this kind of screen can take, and with hints=1 whether one opens `target`. A pure
    # read: no write, no attempt, no game lock. Takes no password from the client; account is the
    # username chosen on a sign-in screen, narrowing the hint to it. screen must be one
    # of wifi, signin, password, pin (else 400); from is checked as GET /keyring checks it.
    def captured_passwords
      authorize @game if defined?(Pundit)

      screen = params[:screen]
      unless screen.is_a?(String) && BreakEscape::CapturedPasswords::SCREENS.include?(screen)
        return render json: { error: 'Invalid screen' }, status: :bad_request
      end
      if from_param_given? && !(@game.credentials_declared? && @game.valid_from_param?(params[:from]))
        return render json: { error: 'Invalid from' }, status: :bad_request
      end

      route =
        if params[:relay].present? then { relay: true }
        elsif from_param_given? then { from: params[:from] }
        elsif params[:foothold].is_a?(String) && params[:foothold].present? then { foothold: params[:foothold] }
        end
      target = params[:target].is_a?(String) ? params[:target] : nil
      type = params[:type].is_a?(String) ? params[:type] : nil
      pin_length = params[:pinLength].to_s.match?(/\A\d{1,2}\z/) ? params[:pinLength].to_i : nil
      hints = %w[1 true].include?(params[:hints].to_s)
      account = params[:account].is_a?(String) ? params[:account] : nil

      answer = @game.captured_passwords_for_client(screen: screen, target: target, type: type, route: route,
                                                   hints: hints, pin_length: pin_length, account: account)
      response.headers['Cache-Control'] = 'no-store'
      render json: answer
    end

    # GET /games/:id/osint_texts?launcher=<object id> -- the dealt text of each topicClues.postTexts post the browser
    # opened at that osint workstation may show now (Game#topic_post_texts_for decides; the bootstrap ships them empty).
    def osint_texts
      authorize @game if defined?(Pundit)

      result = @game.topic_post_texts_for(params[:launcher])
      render json: result[:body], status: result[:status]
    end

    # GET /games/:id/case_outcome -- a topic-clue case's end-of-case list (who was in the group, each call right or
    # missed, and why) with the score, as the end screen shows them. The list names the members, so it is served only
    # for a concluded, scored run (Game#topic_case_outcome_for_client); before that, and for any other mission, the
    # answer is { available: false } and nothing else. Takes no parameter.
    def case_outcome
      authorize @game if defined?(Pundit)

      rows = @game.topic_case_outcome_for_client
      return render(json: { available: false }) unless rows

      render json: { available: true, rows: rows, aims: @game.topic_case_outcome_aims,
                     score: @game.score_for_client, # nil when a host (Hacktivity) owns scoring
                     scoreCounts: @game.score_counts_for_client }
    end

    # GET /games/:id/end_choices -- the choices after a case's credits (scenario endChoices, Game::EndChoices):
    # { available: false } until the run has concluded; a next mission only when this player may open it.
    def end_choices
      authorize @game if defined?(Pundit)

      render json: @game.end_choices_for_client(current_player)
    end

    # GET /games/:id/found_mail -- the seeded messages of found-account mailboxes the player has reached
    # (the bootstrap withholds them, Game#withhold_found_mail!). Takes no parameter: the server decides
    # from its own copy of each account's unlockedBy global.
    def found_mail
      authorize @game if defined?(Pundit)

      messages = @game.found_mail_for_client
      filter_requires_recursive(messages) # as the bootstrap copy is (notes are stripped in the model)
      render json: { messages: messages }
    end

    # GET /games/:id/keyring?pc_id=&foothold=&from=&relay=&rev=
    # Credential keyring (CREDENTIAL_KEYRING_PLAN.md section 6.2): the player's earned credentials,
    # computed server-side from state the game already keeps. A read apart from stamping a gained
    # time on each newly listed registry entry (keyringGained), which takes the game lock only when
    # an entry is missing one. The registry never reaches the browser; a password value is served
    # only where GET /capture_secrets already serves it. foothold/from/relay name the screen the client
    # is drawing; they never assert reach.
    def keyring
      authorize @game if defined?(Pundit)

      # K4: a `from` param is answered only in a scenario that declares credentials, and only
      # as a short PC id (plan 9 "Scope"); anything else is 400.
      if from_param_given? && !(@game.credentials_declared? && @game.valid_from_param?(params[:from]))
        return render json: { error: 'Invalid from' }, status: :bad_request
      end

      route =
        if params[:relay].present? then { relay: true }
        elsif from_param_given? then { from: params[:from] }
        elsif params[:foothold].present? then { foothold: params[:foothold].to_s }
        end
      # The one write: stamp newly listed registry entries (under the lock, only when there are any)
      answer = @game.keyring_for_client(pc_id: params[:pc_id].presence, route: route, stamp: true)

      response.headers['Cache-Control'] = 'no-store'
      if params[:rev].present? && params[:rev].to_s == answer[:rev]
        unchanged = { rev: answer[:rev], unchanged: true }
        # Keyring K5 (plan 10): expiresInS sits outside the digest, so it rides on unchanged too
        live = @game.keyring_live_expires(answer[:entries])
        unchanged[:expiresInS] = live if live.any?
        # S7: a running crack wait sits outside the digest too, so it rides on unchanged
        waits = @game.keyring_live_crack_waits(answer[:entries])
        unchanged[:readyInSeconds] = waits if waits.any?
        render json: unchanged
      else
        render json: answer
      end
    end

    # POST /games/:id/crack { hash_id, facts } (S7 brief section 4). One offline crack run on a hash
    # record. The server decides every outcome; the answer never carries the password or the recipe.
    # Refusals, in order: bad_request 400, not_found 404 (one body for an unknown, non-hash or
    # unheld id), no_recipe 422, fact_not_held 422. An account already held answers cracked first.
    def crack
      authorize @game if defined?(Pundit)
      response.headers['Cache-Control'] = 'no-store'

      hash_id = params[:hash_id]
      facts = params[:facts]
      facts = [] if facts.nil?
      unless hash_id.is_a?(String) && !hash_id.empty? && hash_id.length <= 200 &&
             facts.is_a?(Array) && facts.length <= 4 &&
             facts.all? { |f| f.is_a?(String) && f.length.between?(1, 64) }
        return render json: { success: false, reason: 'bad_request' }, status: :bad_request
      end

      refusal = nil
      result = nil
      @game.with_lock do
        refusal = @game.crack_refusal(hash_id, facts)
        result = @game.run_crack!(hash_id, facts) unless refusal
      end

      case refusal
      when :not_found then render json: { success: false, reason: 'not_found' }, status: :not_found
      when :no_recipe, :fact_not_held then render json: { success: false, reason: refusal.to_s }, status: :unprocessable_entity
      else render json: { success: true }.merge(result)
      end
    end

    # S5b unit 12: POST /games/:id/harvest_credentials { pc_id [, relay | from | foothold] } (S5BC brief 4.3).
    # An admin session at a sign-in PC collects the accounts that PC remembers. Each arrives as a row
    # (never a password); the hash itself reaches the keyring on the next GET /keyring. Refusals in
    # order, nothing written on any: 400 bad_request, 404 (the invented-id body of GET /container, for
    # an unknown PC and a real one with no session alike), 403 not_reachable (route), 422 locked,
    # 403 not_reachable (no level), 422 not_admin.
    def harvest_credentials
      authorize @game if defined?(Pundit)
      response.headers['Cache-Control'] = 'no-store'

      pc_id = params[:pc_id]
      unless pc_id.is_a?(String) && !pc_id.empty? && pc_id.length <= 40
        return render json: { success: false, reason: 'bad_request' }, status: :bad_request
      end

      answer = nil
      refusal = nil
      @game.with_lock do
        info = @game.find_login_pc(pc_id)
        if info.nil? || !@game.access_sessions[pc_id].is_a?(Hash)
          refusal = :not_found
        else
          route = desktop_route_params
          if route == :conflict || @game.desktop_refusal(info, route)
            refusal = :not_reachable
          elsif @game.session_locked_at?(pc_id)
            refusal = :locked
          else
            level = @game.session_access(pc_id)
            if level.nil? then refusal = :not_reachable
            elsif level == 'user' then refusal = :not_admin
            else
              result = @game.harvest_cached_credentials!(pc_id)
              if result.nil?
                refusal = :not_reachable
              else
                answer = { success: true, pcId: pc_id,
                           harvested: @game.harvested_rows(pc_id, result[:added]),
                           held: @game.harvested_rows(pc_id, result[:held]),
                           keyringRev: @game.keyring_for_client(stamp: true)[:rev] }
              end
            end
          end
        end
      end

      case refusal
      when :not_found then render json: { error: "Container not found: #{echo_cut(pc_id)}" }, status: :not_found
      when :not_reachable then render json: { success: false, reason: 'not_reachable' }, status: :forbidden
      when :locked, :not_admin then render json: { success: false, reason: refusal.to_s }, status: :unprocessable_entity
      else render json: answer
      end
    end

    # GET /games/:id/log_rows?object_id=&rev=[&foothold= or &from=] (OPS_LOG_ROWS_PLAN.md section 6)
    # The rows of an ops_log_terminal's source, for a reader the player has reached. Reads only: no
    # lock, no save, no row. Every refusal after the id check is the same 404, so the route does
    # not tell a locked reader from an invented one.
    def log_rows
      authorize @game if defined?(Pundit)

      response.headers['Cache-Control'] = 'no-store'
      source_id, answer = log_reader_answer(params[:object_id])
      return render_log_reader_refusal(source_id) unless answer

      if params[:rev].present? && params[:rev].to_s == answer[:rev]
        render json: { rev: answer[:rev], unchanged: true }
      else
        render json: answer
      end
    end

    # POST /games/:id/log_read { object_id } (personal quests plan 1.3, slice 2)
    # Records that the player has been served a declared log source's rows: `logsRead`, the evidence
    # a `log_read` quest step is ticked from. It repeats every check GET /log_rows makes (valid id,
    # reader found, reader reached, source declared) and only then adds the source id, so a refused
    # reader writes nothing and answers exactly as log_rows refuses. A source already held costs no
    # save. Runs under the game lock (a read-modify-write of player_state). The answer never names
    # the source or the list.
    def log_read
      authorize @game if defined?(Pundit)

      response.headers['Cache-Control'] = 'no-store'
      # A scenario that does not track log reads (one without social.trackLogReads) writes nothing, takes no lock work.
      return render json: { success: true } unless @game.quest_log_tracking?

      # log_read is in the around_action lock list, so the row is locked already (no second with_lock here)
      body = log_read_reply
      return render_log_reader_refusal(body.first) if body.is_a?(Array)

      render json: body
    end

    # The served read's reply Hash, or [refusal] when the reader is not served.
    def log_read_reply
      source_id, answer = log_reader_answer(params[:object_id])
      return [source_id] unless answer

      @game.record_log_read!(source_id)
      # Clues by topic (plan A 1.3): a reader's clues are earned here, on the read the server served
      earned = @game.earn_topic_reader!(source_id)
      reply = { success: true }
      if earned
        reply.merge!(earned)
        @game.add_server_writes_to_answer!(reply)
      end
      reply
    end
    private :log_read_reply

    # POST /games/:id/log_row { log_source, row } (PLAN_V section 2.2): writes one authored event row
    # of a declared source, once. The body carries two ids and nothing else; every value in the row
    # comes from the scenario. Extra body keys are ignored (Hacktivity wraps JSON bodies under
    # `game`), and the query string is never read. 400 for a malformed request (including a seed
    # id), one 404 for anything unknown, 422 when the declared row cannot be written. The shape
    # check comes first, so a 400 takes no lock and makes no save.
    def log_row
      response.set_header('Cache-Control', 'no-store')
      authorize @game if defined?(Pundit)

      source, row = request.request_parameters.slice('log_source', 'row').values_at('log_source', 'row')
      unless source.is_a?(String) && row.is_a?(String) &&
             BreakEscape::OpsLog::SOURCE_ID.match?(source) && BreakEscape::OpsLog::EVENT_ID.match?(row)
        return render json: { success: false, reason: 'invalid' }, status: :bad_request
      end

      fired = with_game_lock do
        result = begin
          @game.fire_event_row!(source, row)
        rescue BreakEscape::OpsLog::Malformed, BreakEscape::OpsLog::SecretInRow
          # Test and development raise on a bad authored row; production answers nil. Same 422 either way.
          # Source and row ids only, never row text.
          Rails.logger.warn("ops log: a declared event row was refused (source #{source}, row #{row})")
          nil
        end
        @game.save! if result == :stored
        result
      end
      return render json: { success: true, stored: fired == :stored } if fired

      if BreakEscape::OpsLog.sources_for(@game.scenario_data).any? { |id, s, _cap| id == source && @game.ops_log_event_rows(s).any? { |r| r['id'] == row } }
        Rails.logger.warn("ops log: a declared event row could not be written (source #{source}, row #{row})")
        render json: { success: false, reason: 'not_written' }, status: :unprocessable_entity
      else
        render json: { success: false, reason: 'not_found' }, status: :not_found
      end
    end

    # The shared reach checks of GET /log_rows and POST /log_read. Returns [source_id, answer] for a
    # reached, declared reader, [:invalid, nil] for a malformed id, [nil, nil] for any other refusal.
    # Reads only.
    def log_reader_answer(object_id)
      unless object_id.is_a?(String) && !object_id.empty? && object_id.length <= 64
        return [:invalid, nil]
      end

      located = @game.login_scope_of(object_id)
      reader = located && located[:object]
      source_id = reader.is_a?(Hash) && reader.dig('minigameData', 'logSource')
      unless reader.is_a?(Hash) && reader['type'] == 'ops_log_terminal' && reader['id'].to_s == object_id &&
             source_id.is_a?(String) && BreakEscape::OpsLog.sources_for(@game.scenario_data).any? { |id, _s, _cap| id == source_id } &&
             log_reader_reached?(located) && (answer = @game.log_rows_for_client(source_id))
        return [nil, nil]
      end

      [source_id, answer]
    end

    def render_log_reader_refusal(kind)
      if kind == :invalid
        render json: { success: false, reason: 'invalid_object' }, status: :bad_request
      else
        render json: { success: false, reason: 'not_found' }, status: :not_found
      end
    end

    # POST /games/:id/se/landing_page
    # Record a landing-page build server-side (phish evidence plan, Route 1). Body:
    # { pageId, targetId, choices }. The server validates choices against the page's authored
    # menus and recomputes the verdict itself (BreakEscape::PhishScore); the body carries no
    # score. Nothing reads the store for the gate yet (plan build order, chunk 3). The raw
    # params are passed through so the model's own type and menu checks bite a hostile body.
    def se_landing_page
      authorize @game if defined?(Pundit)

      choices = params[:choices]
      choices = choices.to_unsafe_h if choices.respond_to?(:to_unsafe_h)
      # A+B R2 minor 1: the reload re-drive marks its body redrive:true so the model refuses to
      # replace a recorded meetsThreshold build with a weaker one. Passed only as a trusted boolean.
      input = { 'pageId' => params[:pageId], 'targetId' => params[:targetId], 'choices' => choices,
                'redrive' => params[:redrive] == true }

      result = @game.build_landing_page!(input)
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/se/phish_send
    # Record a phish send server-side (phish evidence plan, Route 2). Body: the composed message
    # the client bounds to PENDING_MESSAGE_KEYS plus { targetId, kitId }. The server validates the
    # target and kit against the authored sets and the message fields against the authored accounts
    # and payload kits (hostile-input hygiene), then computes `landed` from its own seLandingPages
    # store (the kit's page is server-built and server-convincing); the body's `landed` is ignored.
    # Under :with_game_lock (around_action above) because it saves the whole player_state and
    # re-stamps captures, so an unlocked write would race performSend's mailState sync on the same
    # row. The raw params pass through so the model's own type and menu checks bite a hostile body.
    def se_phish_send
      authorize @game if defined?(Pundit)

      raw = params.respond_to?(:to_unsafe_h) ? params.to_unsafe_h : params
      input = raw.is_a?(Hash) ? raw.each_with_object({}) { |(k, v), h| h[k.to_s] = v } : {}

      result = @game.send_phish!(input)
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/se/lure_send
    # A server-judged lure send (LJ-B; LureSends, LureJudge). Only a phishTarget with serverJudge: true
    # answers; any other id is a 404. The body is bounded to the composed-message keys; free-text keys
    # are length-capped by the model. Under :with_game_lock (around_action above).
    def se_lure_send
      authorize @game if defined?(Pundit)

      permitted = params.permit(:targetId, :fromAccount, :to, :headerFrom, :subject, :link, :attachment, :linkText,
                                :attachmentKind, :inReplyTo, headerFrom: {}, linkInfo: {}, slots: {}, templates: {})
      result = @game.send_lure!(permitted.to_h)
      render json: result[:body], status: result[:status]
    end

    # POST /games/:id/objectives/unlock
    # Record an aim or task the client unlocked from an ink tag or an
    # eventMapping (params: kind = 'aim' | 'task', objective_id). Only reveals; never
    # completes anything, so it needs no validation beyond the id existing.
    def unlock_objective
      authorize @game if defined?(Pundit)

      if @game.unlock_objective!(params[:kind].to_s, params[:objective_id].to_s)
        render json: { success: true }
      else
        render json: { success: false, error: 'Unknown objective' }, status: :unprocessable_entity
      end
    end

    # POST /games/:id/objectives/tasks/:task_id
    # Complete a specific task
    #
    # Wrapped in with_game_lock (see around_action above) and MUST STAY LOCKED
    # even if the other actions in that list are ever narrowed to atomic
    # per-path writes: complete_task! calls check_aim_completion /
    # check_mission_conclusion, which read every task in an aim (and gate
    # tasks that can belong to a *different* aim) before deciding whether to
    # flip an aim's status or bump objectives_completed/score. That's a
    # cross-key decision, not an independent field write, and it's exactly
    # the logic that produced both the >100% score bug and the mission stuck
    # in 'abandoned' with all real objectives complete — see the FUTURE
    # IMPROVEMENT note above for why this can't become a single atomic SQL
    # statement without moving that decision logic into the database.
    def complete_task
      authorize @game if defined?(Pundit)
      # Under with_game_lock: a completion from another run of this game writes nothing.
      return render_other_run if @game.other_run?(request_run_id, named: request_names_run?)

      task_id = params[:task_id]

      unless task_id.present?
        return render json: { success: false, error: 'Missing task_id' }, status: :bad_request
      end

      # A fresh plain Hash, never the request's own parameters: nothing the client sends under
      # validation_data reaches the validators. submittedFlags is read as before. currentCount is
      # only a claim (the server counts collect tasks itself, Game#collect_refusal) and is passed
      # only when it is an Integer or a string of one to six digits; a Float, array, hash or other
      # string leaves the key absent.
      validation_data = {}
      if params[:submittedFlags].present?
        validation_data[:submittedFlags] = params[:submittedFlags]
      end
      claimed = params[:currentCount]
      if claimed.is_a?(Integer) || (claimed.is_a?(String) && claimed.match?(/\A\d{1,6}\z/))
        validation_data[:currentCount] = claimed.to_i
      end

      # trusted: false — this is the client route; a server-completed-only task (a gate's
      # creditOnPass completeTask) is refused here and completes only through the server's own
      # credit path. The explicit keyword also keeps validation_data unambiguously positional
      # under Ruby 2.7 keyword separation.
      result = @game.complete_task!(task_id, validation_data, trusted: false)

      if result[:success]
        Rails.logger.info "[BreakEscape] Task completed: #{task_id}"
        # Fire the host rescore hook only on a real first completion, not on
        # the idempotent "Already completed" re-post (which the conclude-race
        # fallback makes on the same beat). skip_task below guards the hook the
        # same way: the already-settled branch is the only success path that
        # sets :message.
        if !result.key?(:message) && (cb = BreakEscape.configuration&.on_task_complete)
          begin
            cb.call(@game)
          rescue => e
            Rails.logger.error "[BreakEscape] on_task_complete hook raised: #{e.class}: #{e.message}"
          end
        end
        render json: result
      else
        Rails.logger.warn "[BreakEscape] Task completion failed: #{task_id} - #{result[:error]}"
        render json: result, status: :unprocessable_entity
      end
    end

    # POST /games/:id/objectives/tasks/:task_id/skip
    # Mark a task skipped (a scenario skipTask eventMapping or #skip_task ink
    # tag): the story closed it off. Not counted as completed. Locked like
    # complete_task, because it can complete the task's aim (see skip_task!).
    def skip_task
      authorize @game if defined?(Pundit)

      task_id = params[:task_id]
      return render json: { success: false, error: 'Missing task_id' }, status: :bad_request unless task_id.present?

      result = @game.skip_task!(task_id)
      if result[:success]
        Rails.logger.info "[BreakEscape] Task skipped: #{task_id}"
        # A new skip can complete the aim (and change the score), so the host
        # rescores as it does after a completion
        if !result.key?(:message) && (cb = BreakEscape.configuration&.on_task_complete)
          begin
            cb.call(@game)
          rescue => e
            Rails.logger.error "[BreakEscape] on_task_complete hook raised: #{e.class}: #{e.message}"
          end
        end
        render json: result
      else
        render json: result, status: :unprocessable_entity
      end
    end

    # PUT /games/:id/objectives/tasks/:task_id
    # Update task progress (collect_items tasks only; other types are refused)
    #
    # Wrapped in with_game_lock (see around_action above): unlike complete_task
    # right above it, update_task_progress! only writes this one task's own
    # progress — it never calls check_aim_completion, so it's a
    # candidate to drop the lock if this ever moves to atomic per-path writes
    # — see the FUTURE IMPROVEMENT note above. Don't confuse this with
    # complete_task's lock requirement; they look similar but touch very
    # different logic.
    def update_task_progress
      authorize @game if defined?(Pundit)

      task_id = params[:task_id]
      progress = params[:progress].to_i

      unless task_id.present?
        return render json: { success: false, error: 'Missing task_id' }, status: :bad_request
      end

      result = @game.update_task_progress!(task_id, progress)

      Rails.logger.debug "[BreakEscape] Task progress updated: #{task_id} = #{progress}"
      render json: result, status: result[:success] ? :ok : :not_found
    end

    # ==========================================
    # VM/Flag Integration
    # ==========================================

    # POST /games/:id/flags
    # Submit a CTF flag for validation
    #
    # Wrapped in with_game_lock (see around_action above) and MUST STAY LOCKED
    # even if the other actions in that list are ever narrowed to atomic
    # per-path writes: this calls @game.process_flag_task_completions!, which
    # — like complete_task! above — calls check_aim_completion for every
    # matching task and can trigger check_mission_conclusion. Same cross-key
    # aggregation logic, same reasoning as complete_task; see the FUTURE
    # IMPROVEMENT note above.
    # The client has reached the end of the story and wants the credits.
    #
    # The client is the authority on the narrative being over; the server is the
    # authority on whether the scenario's declared technical work was done. See
    # Game#conclude_mission!. A refusal is not an error — it is the answer
    # "not yet", with the outstanding requirements named so the client can tell
    # the player what is left rather than rolling credits that do not count.
    def conclude_mission
      authorize @game if defined?(Pundit)

      result = with_game_lock { @game.conclude_mission! }

      render json: {
        success: result[:concluded],
        alreadyConcluded: result[:already],
        missing: result[:missing],
        missionConcludedAt: @game.mission_concluded_at,
        status: @game.status,
        score: @game.score_for_client, # nil when a host (Hacktivity) owns scoring
        scoreCounts: @game.score_counts_for_client
      }
    end

    def submit_flag
      authorize @game if defined?(Pundit)

      flag_key = params[:flag]
      station_id = params[:stationId]

      unless flag_key.present?
        return render json: { success: false, message: 'No flag provided' }, status: :bad_request
      end

      # Development-only convenience: allow test:flag:1, test:flag:2, ... as
      # stand-ins for this station's real flags, so one playtest trace runs
      # unchanged in BOTH environments — a standalone game whose flags came from
      # flag-hint XML, and a Hacktivity game whose flags come from the real VM
      # build. In neither case does the client ever see the flag values (see
      # Game#filter_requires_and_contents_recursive).
      #
      # This is an ALIAS, not a bypass. It resolves to the real flag value and then
      # every downstream check runs untouched: station-ownership, already-submitted,
      # scenario validation, Hacktivity scoring, rewards and task completion. Real
      # flags continue to work exactly as before, in every environment.
      resolved_key, alias_used = resolve_test_flag_alias(flag_key, station_id)
      flag_key = resolved_key

      # hintOnlyFlags: flags listed on a station that should be validated but NOT submitted —
      # used when a flag is "used elsewhere" (e.g. archive key or launch code) and the station
      # just wants to tell the player that without consuming the flag or scoring it in Hacktivity.
      if station_id.present?
        hint_message = find_hint_only_message(flag_key, station_id)
        if hint_message
          valid_flags = @game.send(:extract_valid_flags_from_scenario)
          if valid_flags.any? { |f| f.downcase == flag_key.downcase }
            return render json: {
              success: true,
              hint: true,
              message: 'Flag recognised',
              flag: flag_key,
              flagId: nil,
              vmId: nil,
              rewards: [{ 'type' => 'hint', 'message' => hint_message }],
              completedTasks: [],
              updatedTasks: []
            }
          end
        end
      end

      # If the client reports which station the player is at, ensure the submitted flag
      # belongs to that station. This prevents a flag valid for one station being accepted
      # by a different station (e.g. the launch device accepting drop-site flags).
      # Strategy: find which station actually owns this flag value, then verify it matches
      # the station the player is interacting with.
      if station_id.present?
        owning_station = find_flag_station_for_flag(flag_key)
        owning_id = owning_station ? (owning_station['id'] || owning_station['name']) : nil
        Rails.logger.info "[FlagDebug] station_id=#{station_id.inspect} flag=#{flag_key.inspect} owning_id=#{owning_id.inspect} owning_type=#{owning_station&.dig('type').inspect}"
        if owning_station
          unless owning_id == station_id
            Rails.logger.info "[FlagDebug] REJECTED: owning #{owning_id.inspect} != submitted #{station_id.inspect}"
            # R9: say which station takes it, but only one the player has already
            # found (its room is unlocked), so a refusal never leaks a device
            # they haven't met yet.
            return render json: {
              success: false,
              message: 'Incorrect flag',
              reason: 'wrong_station',
              ownerStationName: discovered_station_name(owning_station),
              debug: { owning_id: owning_id, station_id: station_id }
            }, status: :unprocessable_entity
          end
        else
          Rails.logger.info "[FlagDebug] No owning station found for flag — will proceed to submit_flag validation"
        end
      end

      result = @game.submit_flag(flag_key)

      if result[:success]
        # Find flag-station and generate flag identifier
        flag_station = find_flag_station_for_flag(flag_key)
        flag_id = generate_flag_identifier(flag_key, flag_station)
        flag_ids = generate_flag_identifiers(flag_key, flag_station)
        vm_id = flag_station&.dig('acceptsVms', 0)

        # Find rewards for this flag in scenario
        rewards = find_flag_rewards(flag_key)

        # Process rewards (must run before task completions to minimise partial-state window)
        reward_results = process_flag_rewards(flag_key, rewards)

        # Server-side task/aim completion — runs after rewards so the final save!
        # captures all accumulated in-memory state changes
        # prior_flag_ids: flags this game already had validated (submit_flags tasks part-way
        # through when this record was introduced still complete).
        prior_flag_ids = Array(@game.player_state['submitted_flags']).flat_map do |value|
          generate_flag_identifiers(value, find_flag_station_for_flag(value))
        end
        task_outcomes = flag_ids.any? \
          ? @game.process_flag_task_completions!(flag_ids, prior_flag_ids: prior_flag_ids)
          : { completed_tasks: [], updated_tasks: [] }

        # Notify the host app so it can route this through its own flag-scoring pipeline
        # (e.g. FlagService in Hacktivity). Runs after task state is saved so the host
        # sees a consistent game state. Errors are logged and swallowed — a scoring
        # failure must not roll back the player's flag submission.
        # Skip when the flag was already counted in Hacktivity (backward compat for
        # flags previously consumed by the wrong station under the old buggy code).
        if (cb = BreakEscape.configuration&.on_flag_submit) && !result[:already_in_hacktivity]
          begin
            cb.call(@game, flag_key, vm_id)
          rescue => e
            Rails.logger.error "[BreakEscape] on_flag_submit callback error: #{e.class} #{e.message}"
          end
        end

        Rails.logger.info "[BreakEscape] Flag submitted: #{flag_key}, flagId: #{flag_id}, " \
                          "completedTasks: #{task_outcomes[:completed_tasks]}, rewards: #{reward_results.length}"

        flag_answer = {
          success:        true,
          message:        result[:message],
          # Surfaced so a playtest report can never silently claim a VM step was
          # completed with a real flag when a dev stand-in was used.
          testFlagAlias:  alias_used,
          flag:           flag_key,
          flagId:         flag_id,
          vmId:           vm_id,
          rewards:        reward_results,
          completedTasks: task_outcomes[:completed_tasks],
          updatedTasks:   task_outcomes[:updated_tasks]
        }
        @game.add_server_writes_to_answer!(flag_answer) if @game.deduction_case? # P10-S2: onEarn globals (§5.14)
        render json: flag_answer
      else
        # No reason means Hacktivity could not record a flag the scenario accepts: not a wrong flag.
        render json: result.merge(reason: result[:reason] || 'flag_not_recorded'), status: :unprocessable_entity
      end
    end

    # GET /games/:id/vm_panel?vm_title=:title
    # Redirects to the Hacktivity individual VM show page for the named VM in this game's VmSet,
    # with ?embedded=1 so Hacktivity's application layout hides navigation and footer.
    def vm_panel
      Rails.logger.info "[BreakEscape] vm_panel: player=#{current_player.class}##{current_player&.id} " \
                        "game_player=#{@game.player_type}##{@game.player_id} " \
                        "status=#{@game.status} vm_set_id=#{@game.vm_set_id}"
      authorize @game if defined?(Pundit)
      return head :not_found unless BreakEscape::Mission.hacktivity_mode? && @game.vm_set_id

      vm_set = defined?(::VmSet) ? ::VmSet.find_by(id: @game.vm_set_id) : nil
      return head :not_found unless vm_set

      # Nil-guard sec_gen_batch in case it was deleted by an admin after assignment.
      return head :not_found unless vm_set.sec_gen_batch
      batch = vm_set.sec_gen_batch
      event = batch.event
      # Nil-guard event — Event may have been hard-deleted by an admin.
      return head :not_found unless event

      vm = params[:vm_title].present? ? vm_set.vms.find_by(title: params[:vm_title])
                                      : vm_set.vms.first
      return head :not_found unless vm

      # Race guard: only unlock console if the game is still in_progress, and (D144) only
      # while the set is still the player's.
      return head :not_found unless @game.reload.status == 'in_progress'
      return head :not_found unless @game.vm_set_state == :live

      # Gate: verify the player has reached the room containing this terminal in-game.
      # Admins and account managers bypass this check.
      unless current_player.admin? || current_player.account_manager?
        launcher_room_id = find_vm_launcher_room(@game.scenario_data, vm.title)
        if launcher_room_id && !@game.room_unlocked?(launcher_room_id)
          Rails.logger.warn "[BreakEscape] vm_panel blocked: #{current_player.id} " \
                            "attempted VM #{vm.title} without unlocking #{launcher_room_id}"
          return head :forbidden
        end
      end

      # Player has reached this VM terminal legitimately in-game. Set the console to its
      # canonical default: attack/player VMs get a console, "*server*" targets stay locked
      # (so this never turns a server VM's console on). Idempotent.
      vm.apply_default_console!

      redirect_to Rails.application.routes.url_helpers.event_sec_gen_batch_vm_set_vm_path(
        event,
        batch,
        vm_set,
        vm,
        embedded: 1
      )
    end

    # GET /games/:id/vm_set_panel
    # Redirects to the Hacktivity VmSet#show page for this game's assigned VM set,
    # with ?embedded=1 so Hacktivity hides navigation and footer.
    def vm_set_panel
      authorize @game if defined?(Pundit)
      return head :not_found unless BreakEscape::Mission.hacktivity_mode? && @game.vm_set_id

      vm_set = defined?(::VmSet) ? ::VmSet.find_by(id: @game.vm_set_id) : nil
      return head :not_found unless vm_set&.sec_gen_batch&.event

      return head :not_found unless @game.reload.status == 'in_progress'
      return head :not_found unless @game.vm_set_state == :live

      batch = vm_set.sec_gen_batch
      event = batch.event

      redirect_to Rails.application.routes.url_helpers.event_sec_gen_batch_vm_set_path(
        event,
        batch,
        vm_set,
        embedded: 1
      )
    end

    # POST /games/:id/unlock_vm_console?vm_title=:title
    # The vm-launcher minigame calls this when it opens in Hacktivity mode, before it needs
    # the console token. For the VM behind the launcher the player has reached in-game, set
    # enable_console to its canonical default (::Vm.default_enable_console): attack/player VMs
    # get a console, target "*server*" VMs stay locked. Idempotent and side-effect-free when
    # the value already matches, so it is safe to call on every launcher open. Standalone mode
    # (no VMs) answers 404 and the engine's client treats it as a no-op.
    def unlock_vm_console
      authorize @game if defined?(Pundit)
      return head :not_found unless BreakEscape::Mission.hacktivity_mode? && @game.vm_set_id

      # Race guard: only act while the game is still in_progress (a finished game's set may be
      # relinquished and reverted; re-locking is the start/restart flow's job, not this one).
      return head :not_found unless @game.reload.status == 'in_progress'
      return head :not_found unless @game.vm_set_state == :live

      vm_set = defined?(::VmSet) ? ::VmSet.find_by(id: @game.vm_set_id) : nil
      return head :not_found unless vm_set&.sec_gen_batch&.event

      # Only a VM of THIS game's set is reachable here (another game's VM is simply not found),
      # so a player cannot touch a VM outside their own assignment.
      vm = params[:vm_title].present? ? vm_set.vms.find_by(title: params[:vm_title])
                                      : vm_set.vms.first
      return head :not_found unless vm

      # Gate: the player must have reached the room that holds this VM's launcher in-game,
      # verified server-side from player_state (the same check vm_panel uses). Admins and
      # account managers bypass it. A scenario with no matching launcher object degrades to
      # allowing the set's console default, as vm_panel does.
      unless staff_player?
        launcher_room_id = find_vm_launcher_room(@game.scenario_data, vm.title)
        if launcher_room_id && !@game.room_unlocked?(launcher_room_id)
          Rails.logger.warn "[BreakEscape] unlock_vm_console blocked: player #{current_player&.id} " \
                            "attempted VM #{vm.title} without unlocking #{launcher_room_id}"
          return head :forbidden
        end
      end

      enable_console = vm.apply_default_console!
      render json: { ok: true, title: vm.title, enable_console: enable_console }
    end

    private

    # The unfinished game new_session already made from this one, or nil.
    # Made from `game` in the last 2 minutes and not played since: no save after creation, no progress.
    def game_made_from(game)
      made = Game.where(player: current_player, mission: game.mission, status: 'in_progress')
                 .where('player_state ->> ? = ?', Game::PLAYED_AGAIN_FROM_KEY, game.id.to_s)
                 .where('created_at > ?', 2.minutes.ago).order(:id).last
      made if made && made.updated_at - made.created_at < 2 && !made.has_progress?
    end

    # The four P10-S2 deduction routes: the player's own game (as show, so GamePolicy is unchanged), the
    # body read itself (params[:id] is the game), and the request's server writes on a 2xx answer.
    def deduction_answer(method, keys)
      authorize @game, :show? if defined?(Pundit)

      begin
        result = @game.public_send(method, request.request_parameters.slice(*keys))
      rescue BreakEscape::DeductionCase::InvalidCase => e
        Rails.logger.error("[deduction] game #{@game.id}: #{e.message}")
        return render json: { error: 'case invalid' }, status: :unprocessable_entity
      end
      body = result[:body]
      @game.add_server_writes_to_answer!(body) if result[:status] == :ok || result[:status] == :unprocessable_entity
      render json: body, status: result[:status]
    end

    # Every id of an ops request is a non-empty String of at most 200 characters.
    def ops_ids_well_formed?(ids)
      ids.all? { |value| value.is_a?(String) && !value.empty? && value.length <= 200 }
    end

    # H7b L1: [:foothold, id] or [:pc, id], when the request names exactly one of the two; else nil.
    # The values are checked with the other ids.
    def ops_route_param
      given = %i[foothold pc].select { |key| params.key?(key) }
      given.one? ? [given.first, params[given.first]] : nil
    end

    # H7b L1: `via` as a list of 1 to 4 different looks, or nil when it is anything else.
    def ops_look_vias(value)
      list = value.is_a?(String) ? [value] : value
      return nil unless list.is_a?(Array) && list.length.between?(1, 4)
      return nil unless list.all? { |via| via.is_a?(String) && BreakEscape::NetworkOps::LOOK_VIAS.include?(via) }

      list.uniq.length == list.length ? list : nil
    end

    # A player who may see any game's VM console regardless of in-game progress (admins and
    # managing account managers). Mirrors the bypass in vm_panel.
    def staff_player?
      current_player.respond_to?(:admin?) &&
        (current_player.admin? || (current_player.respond_to?(:account_manager?) && current_player.account_manager?))
    end

    # A network route answers the `added`/`removed` inventory delta (sync deltas P2) only when
    # the request opts in with `delta: true`; an old open tab that still reads the whole-inventory
    # echo gets the old shape until the next release removes it (4.4).
    def inventory_delta_opt_in?
      ActiveModel::Type::Boolean.new.cast(params[:delta]) == true
    end

    # Pre-parse body caps per action, read from Content-Length alone so an oversized
    # body is refused before it is parsed (SYNC_DELTAS_PLAN 2.5). npc_frustration
    # keeps its limit; clone_card gets 8 KB (a saved card is at most 4 KB,
    # Game::MAX_SAVED_CARD_BYTES). PUT /sync_state keeps its own after-parse caps.
    CLONE_CARD_MAX_BODY_BYTES = 8 * 1024
    # POST /inventory: one item per add or remove. No client sends more than one item today; the cap
    # keeps headroom for the owner's constraint (round-2 pick 6: a player can hold over 100 items, so
    # the size gate must clear a realistic 150-item body). Largest takeable item in any scenario: 5,311 bytes (sis03 coverage_decision_form); a
    # typical text item is about 2.4 KB (m10 notes), so 150 of them are about 360 KB, and the widest
    # fixed body is update_saved_cards (64 KB, Game::MAX_SAVED_CARDS_BYTES). 512 KB clears 150 typical
    # items with margin and is half of nginx's 1 MB default (production sets no client_max_body_size),
    # so the game answers 413 before nginx would. inventory_body_nginx_test pins both sides.
    INVENTORY_MAX_BODY_BYTES = 512 * 1024
    OVERSIZED_BODY_LIMITS = {
      'npc_frustration' => NPC_FRUSTRATION_MAX_BYTES,
      'clone_card' => CLONE_CARD_MAX_BODY_BYTES,
      'inventory' => INVENTORY_MAX_BODY_BYTES
    }.freeze
    # A value echoed back in a response or error is cut to this many characters.
    ECHO_MAX_CHARS = BreakEscape::NetworkAccess::ECHO_MAX_CHARS

    def echo_cut(value)
      BreakEscape::NetworkAccess.echo_cut(value)
    end

    def refuse_oversized_body
      limit = OVERSIZED_BODY_LIMITS[action_name]
      return unless limit && request.content_length.to_i > limit

      render json: { success: false, error: 'request too large', message: 'Request too large' }, status: :payload_too_large
    end

    def find_vm_launcher_room(scenario_data, vm_title)
      # Returns the room_id containing a vm-launcher object for vm_title, or nil if not found.
      # If nil is returned (non-standard scenario structure), the gate is skipped.
      (scenario_data['rooms'] || {}).each do |room_id, room_data|
        (room_data['objects'] || []).each do |obj|
          return room_id if obj['type'] == 'vm-launcher' && obj.dig('vm', 'title') == vm_title
        end
      end
      nil
    end

    def set_game
      @game = Game.find(params[:id])
      # The host's alias route names an event: a game outside it is a 404 for every caller, as an
      # unknown game id is, so it runs before the authorise below (whose refusal is a redirect) and
      # before the format upgrade. The order it had before set_game authorised (5de5503c1a); it
      # grants nothing: a game in the event still goes through show? here and show's own authorise.
      # Every action: a route with no :event_id segment (all the engine's own) returns at once, so
      # an action a host aliases under its event later gets the check too.
      require_game_in_host_event
      # Refuse a caller who may not see this game (GamePolicy#show?, which asks the host's
      # can_play_game) before the format upgrade below can write to it. Every predicate an action
      # under set_game authorises with is show? or show? and more, except new_session?, which is
      # owner and the hook; an owner the hook allows passes show? too. So this refuses nobody the
      # action would have let in; the policy (and the hook's answer) is cached for its authorize.
      authorize @game, :show? if defined?(Pundit)
      # Step 7: bring the stored game up to the current format at load, under its row lock. A game
      # stored above current, or with an unreadable formatVersion, is refused before any other work.
      @game.ensure_current_format!
    rescue BreakEscape::FormatUpgrade::TooNew, BreakEscape::FormatUpgrade::Unreadable => e
      render_format_refusal(e)
    end

    # Step 7. One body for every format refusal. show (the only HTML route through set_game) renders
    # a styled page; every JSON route answers 409 with { error: "format", message, current }.
    def render_format_refusal(error)
      current = BreakEscape::FormatUpgrade.current
      message =
        if error.is_a?(BreakEscape::FormatUpgrade::TooNew)
          "This game was saved by a newer version of Break Escape (format #{error.stored}; this server reads up to #{current})"
        else
          "This game's saved format cannot be read"
        end

      if action_name == 'show'
        @format_message = message
        render template: 'break_escape/games/format_refusal', status: :conflict, layout: false
      else
        render json: { error: 'format', message: message, current: current }, status: :conflict
      end
    end

    # Only when the route names an event (the host's alias route): the game's mission listing must be in it.
    # The leading digits are compared as text: "7-break-escape" is event 7, "07" is not (a 404, intended:
    # the host never builds a leading zero, and one canonical address per game is simpler to reason about).
    def require_game_in_host_event
      # the route's own segment, never a query string (/break_escape/games/37?event_id=1 is the old address)
      event_id = request.path_parameters[:event_id]
      return if event_id.blank?

      slot = @game.try(:game_slot)
      # the host's event param may carry a slug after the id (1-break-escape)
      return if slot && slot.event_id.to_s == event_id.to_s[/\A\d+/]

      raise ActiveRecord::RecordNotFound, "Game #{@game.id} is not in event #{event_id}"
    end

    # What sync_state (and doom_tick) reads or writes. scenario_data is left out
    # (60-150 KB; fetched only for the rare paths that need it). Reading an
    # attribute not listed here raises ActiveModel::MissingAttributeError;
    # reload_persistence_test saves every section on this load to catch that.
    # player_type / player_id are for the policy, updated_at for the save. The
    # after_commit completion checks read saved_changes only, and nothing here
    # changes their columns. mission_id, status and the host's game_slot_id
    # (sync_state_columns adds it when the column exists) are small keys for the
    # host's can_play_game hook, so it can read game.mission, game.game_slot and
    # game.status on the narrow row.
    SYNC_STATE_COLUMNS = %i[id player_type player_id mission_id status player_state updated_at].freeze

    def sync_state_columns
      @sync_state_columns ||=
        Game.column_names.include?('game_slot_id') ? SYNC_STATE_COLUMNS + [:game_slot_id] : SYNC_STATE_COLUMNS
    end

    # Off switch for the per-contact phone delta (PHONE_STATE_DELTA_SYNC plan 3.6). While true the
    # bootstrap states a cursor per stored contact (savedPhoneSeq) and sync answers list the
    # cursors they wrote (phoneSeq). With it false no page is ever given a cursor, so every page
    # sends whole forms; the server still accepts both forms.
    PHONE_DELTA_ANSWERS = true

    # phoneSeq: the cursor of each contact this request wrote or matched. phoneResync: contacts whose
    # delta was refused (their ids passed the id check; at most 64). Each key is omitted when empty.
    def add_phone_delta_answer_fields(body)
      body[:phoneSeq] = @phone_seq if PHONE_DELTA_ANSWERS && @phone_seq.present?
      body[:phoneResync] = @phone_resync if @phone_resync.present?
    end

    # npcStoryRefused: the ids of npcStoryStates entries this request refused (each passed the id
    # check; at most 100): a bad entry, an id that is no scenario NPC, or one the caps dropped as the
    # oldest. Nothing of such an entry is kept. Omitted when empty.
    def add_npc_story_answer_fields(body)
      body[:npcStoryRefused] = @npc_story_refused if @npc_story_refused.present?
    end

    # A stale clientTs this much older than the stored one is accepted and
    # resets it. Wall-clock time is enough because a reload happens on one
    # machine, but a clock set back during a reload would otherwise make every
    # sync from the new page stale until it passed the old value.
    SYNC_STALE_RESET_MS = 10.minutes.in_milliseconds

    # The stale-but-recent write ring (SYNC_STALE_RING_PLAN). A short, bounded
    # record of the last few accepted last-write-wins writes, by clientTs and the
    # keys (never values) each wrote, so a stale-but-recent request can be merged
    # key by key, skipping only what a newer recorded request already wrote. It
    # lives in player_state under 'syncWrites', is read and written only inside
    # sync_state, and is never serialised to the client (like lastSyncClientTs).
    SYNC_RING_MAX = 8                    # newest entries kept
    SYNC_RING_WINDOW_MS = 60_000         # entries this far below the newest ts are dropped
    SYNC_RING_KEYS_PER_ENTRY = 32        # recorded keys across all sections in one entry

    # Last-write-wins sections the ring records per key (the string is the claim
    # key). mailState and notes are keyed too but derive their claim key
    # specially, so they are handled on their own below.
    RING_KEYED_SECTIONS = %w[globalVariables npcInkVariables npcVisibility npcHostility phoneState npcStoryStates].freeze
    # Sections the server replaces whole (replace_timed_messages!,
    # merge_player_health!): recorded as a whole-section claim ("true"), never per
    # key, so a stale-but-recent request is skipped for them rather than handed a
    # partial hash that would wipe a kept key.
    RING_WHOLE_SECTIONS = %w[playerHealth timedMessages].freeze

    # Step 7. Judge the stored formatVersion under the sync row lock. Returns a FormatUpgrade::TooNew
    # (stored above current) or Unreadable (a bad value) to refuse the sync, or nil to proceed.
    #
    # At current 0 (step 7) the subsystem is inert and this returns at once, reading no scenario_data:
    # with no format steps, a real game's stored version is only ever 0 (nothing is stamped), so none
    # can be too-new, and a hand-crafted too-new or unreadable game is already refused at load time by
    # set_game (ensure_current_format!), so its client never reaches a sync. This also keeps a plain
    # sync off scenario_data entirely (the sync-deltas rule: the narrow sync load carries no
    # scenario_data), which capture_proofs_test's query counter pins.
    #
    # Once current is non-zero the value is read with jsonb_typeof plus ->> rather than the whole
    # column (one scalar, not the materialised scenario_data). This rebuilds the Ruby value exactly as
    # set_game sees it once the adapter decodes the full jsonb column, no matter how a given adapter
    # maps a bare jsonb expression. A JSON string scalar (for example "1") stays a Ruby String here,
    # so version_of refuses it as Unreadable on this path just as set_game does; a JSON integer
    # becomes an Integer, a fractional number a Float (Unreadable), JSON null or a missing key is 0.
    def sync_format_refusal
      current = BreakEscape::FormatUpgrade.current
      return nil if current.zero?

      type, text = Game.where(id: @game.id).pick(
        Arel.sql("jsonb_typeof(scenario_data -> 'formatVersion')"),
        Arel.sql("scenario_data ->> 'formatVersion'")
      )
      value =
        case type
        when 'number' then text =~ /\A-?\d+\z/ ? text.to_i : Float(text)
        when 'string' then text
        when 'true' then true
        when 'false' then false
        when 'null', nil then nil
        else type # object / array: a non-Integer, so version_of raises Unreadable
        end
      stored = BreakEscape::FormatUpgrade.version_of({ 'formatVersion' => value })
      return BreakEscape::FormatUpgrade::TooNew.new(stored, current) if stored > current

      nil
    rescue BreakEscape::FormatUpgrade::Unreadable => e
      e
    end

    # True when the request carries a clientTs no newer than the newest one
    # accepted. Otherwise records it (so every accepted request with clientTs
    # is a write, which under the change-only client means a request that has
    # something to save anyway).
    def stale_sync_request?
      @stale_recent = false
      client_ts = params[:clientTs]
      return false unless client_ts.is_a?(Numeric)

      client_ts = client_ts.to_i
      stored = @game.player_state['lastSyncClientTs']
      if stored.is_a?(Numeric) && client_ts <= stored
        if stored - client_ts <= SYNC_STALE_RESET_MS
          # Stale but recent. Do not move the stamp. @stale_recent decides whether
          # the key-by-key merge may run (the completeness guard) or the request
          # falls back to today's whole-skip.
          @stale_recent = stale_recent_guard_holds?(client_ts)
          return true
        end
        # The ten-minute reset (a clock set back more than ten minutes between a
        # reload's old and new page). Treat as fresh on the new, lower timeline,
        # and clear the ring so its lingering pre-reset high-ts entries do not keep
        # the completeness guard failing for the rest of the session (section 5,
        # "Clearing the ring on a reset"). The same write that lowers the stamp.
        @game.player_state['syncWrites'] = [] if @game.player_state['syncWrites'].present?
      end

      @game.player_state['lastSyncClientTs'] = client_ts
      false
    end

    # The completeness guard (section 5): the key-by-key merge is correct only if
    # the ring holds every accepted write with ts >= the request's ts. The ring
    # keeps the newest entries within a 60 s window, so the guard holds when the
    # request's ts is at or above the oldest retained entry's ts.
    #
    # An absent or empty ring is a guard failure (fall back to today's whole-skip),
    # not a merge. This method runs only from stale_sync_request?'s stale-but-recent
    # branch, which is reached only when lastSyncClientTs is already set, so an empty
    # ring here never means a brand-new game: it means a game whose stamp predates
    # the ring (an existing game on its first sync after this deploys), a ring that
    # has fully expired, or a ring the ten-minute reset cleared. In each of those a
    # newer last-write-wins write may sit behind the stamp with no ring entry to skip
    # it, so merging key by key could put an older value over that newer one (build
    # review R2, Major 1). Falling back whole-skips every last-write-wins section, so
    # no older value lands. The only recovery this forgoes is gap 1 for the very
    # first reduced body before any last-write-wins ring entry exists; it self-heals
    # on the first recorded last-write-wins write.
    def stale_recent_guard_holds?(ts)
      ring = @game.player_state['syncWrites']
      return false unless ring.is_a?(Array) && ring.any?

      ts >= ring.map { |entry| entry['ts'] }.min
    end

    # A deep copy of the last-write-wins sections before the merge, so
    # record_ring_write! can tell what the merge actually changed. Only the
    # sections the ring records are snapshotted; currentRoom is a plain string.
    def ring_before_snapshot
      ps = @game.player_state
      snap = {}
      (RING_KEYED_SECTIONS - %w[npcStoryStates] + RING_WHOLE_SECTIONS + %w[notes]).each do |section|
        snap[section] = ps[section].deep_dup
      end
      # npcStoryStates holds up to 256 KB of ink saves. merge_npc_story_states! builds a new
      # section Hash and replaces each entry whole, never editing a stored entry in place, so a
      # shallow copy keeps every before-value intact and changed_hash_keys still sees each
      # replaced, deleted, orphan-dropped or cap-dropped id. Unchanged entries compare by identity.
      snap['npcStoryStates'] = ps['npcStoryStates'].dup
      # mailState is capped at 1 MB, so a whole-section deep_dup here is the most
      # expensive part of the snapshot (about 5.7 ms at the cap on Ruby 2.7.8). The
      # mail diff (changed_mail_keys) only reads the request's own incoming claim
      # keys, so snapshot just those before-values rather than the whole mailbox
      # (build review R2, Minor 1). Deletion and changed-key detection stay exact:
      # changed_mail_keys already inspects only incoming keys, so no mail change
      # outside the incoming set was ever recorded.
      snap['mailState'] = mail_before_snapshot(ps['mailState'])
      snap['currentRoom'] = ps['currentRoom']
      snap
    end

    # The before-values for just this request's incoming mailState claim keys, deep
    # copied so the merge cannot mutate them, keyed by the dotted claim key.
    # changed_mail_keys reads it by key rather than by navigating a mailState, so it
    # holds only the few values this request touches, never the whole 1 MB section.
    def mail_before_snapshot(mail)
      incoming = params[:mailState]
      snap = {}
      return snap unless incoming.respond_to?(:keys)

      incoming.keys.each do |k|
        ks = k.to_s
        snap[ks] = mail_value_at(mail, ks).deep_dup
      end
      snap
    end

    # Append this request's ring entry: the sections and keys its merge actually
    # changed (after server-owned drops, notSaved refusals, cap rejections and a
    # refused currentRoom), then normalise the ring to its fixed bound. A request
    # with no numeric clientTs, or one whose merge changed nothing, records
    # nothing, so a no-op resend neither grows the ring nor forces a save.
    def record_ring_write!(before)
      return if @sync_client_ts.nil?

      w = ring_write_map(before)
      return if w.empty?

      ring = @game.player_state['syncWrites']
      ring = [] unless ring.is_a?(Array)
      @game.player_state['syncWrites'] = BreakEscape::SyncRing.normalise(
        ring + [{ 'ts' => @sync_client_ts, 'w' => w }],
        max: SYNC_RING_MAX, window_ms: SYNC_RING_WINDOW_MS, keys_per_entry: SYNC_RING_KEYS_PER_ENTRY
      )
    end

    # The 'w' map for this request: section name to the array of claim keys it
    # changed, or true for a whole-section claim. Only changed values are
    # recorded (see ring_before_snapshot).
    def ring_write_map(before)
      ps = @game.player_state
      w = {}
      RING_KEYED_SECTIONS.each do |section|
        keys = changed_hash_keys(before[section], ps[section])
        w[section] = keys unless keys.empty?
      end
      notes = changed_note_ids(before['notes'], ps['notes'])
      w['notes'] = notes unless notes.empty?
      mail = changed_mail_keys(before['mailState'], ps['mailState'])
      w['mailState'] = mail unless mail.empty?
      RING_WHOLE_SECTIONS.each do |section|
        w[section] = true if before[section] != ps[section]
      end
      w['currentRoom'] = true if before['currentRoom'] != ps['currentRoom']
      w
    end

    # The keys whose value differs between two per-key section hashes (a deleted
    # key is a change too, so a tombstone is recorded by its name). Keys are
    # stringified to match the params keys the pre-filter compares against.
    def changed_hash_keys(old, new)
      old = old.is_a?(Hash) ? old : {}
      new = new.is_a?(Hash) ? new : {}
      (old.keys | new.keys).select { |k| old[k] != new[k] }.map(&:to_s)
    end

    # The note ids whose stored record changed (notes merge by id in the
    # controller).
    def changed_note_ids(old, new)
      old_by = note_index(old)
      new_by = note_index(new)
      (old_by.keys | new_by.keys).select { |id| old_by[id] != new_by[id] }
    end

    def note_index(notes)
      idx = {}
      Array(notes).each { |n| idx[n['id'].to_s] = n if n.is_a?(Hash) && n.key?('id') }
      idx
    end

    # The mailState claim keys this request changed. `before` is the dotted before-
    # value map from mail_before_snapshot (keyed by the dotted claim key); `after` is
    # the live mailState. The claim key is the dotted string the client sent as a
    # top-level params key (mailboxes.<box>.<msgId>, threads.<key>, jobs/drafts/
    # metrics), which is also the string the pre-filter compares, so the map is
    # identity on the dotted form. A key is recorded only when its stored value
    # actually changed, so a notSaved (refused) or no-op mailState records nothing.
    def changed_mail_keys(before, after)
      incoming = params[:mailState]
      return [] unless incoming.respond_to?(:keys)

      before = before.is_a?(Hash) ? before : {}
      incoming.keys.map(&:to_s).select { |k| before[k] != mail_value_at(after, k) }
    end

    # The stored value a dotted mailState claim key points at, so before and
    # after can be compared. Mirrors mail_state_updates' parse (split on the first
    # dot after the prefix), so a box or message id containing a dot round-trips.
    def mail_value_at(mail, dotted_key)
      return nil unless mail.is_a?(Hash)

      if dotted_key.start_with?('mailboxes.')
        box_id, msg_id = dotted_key.delete_prefix('mailboxes.').split('.', 2)
        box = mail.dig('mailboxes', box_id)
        return nil unless box.is_a?(Hash)

        Array(box['messages']).find { |m| m.is_a?(Hash) && m['id'] == msg_id }
      elsif dotted_key.start_with?('threads.')
        mail.dig('threads', dotted_key.delete_prefix('threads.'))
      else
        mail[dotted_key]
      end
    end

    # The skip set for a stale-but-recent request at `ts`, built from the stored
    # ring by BreakEscape::SyncRing.skip_set.
    def ring_skip_set(ts)
      BreakEscape::SyncRing.skip_set(@game.player_state['syncWrites'], ts)
    end

    # The incoming section hash narrowed for a stale-but-recent request: the
    # claimed keys (keys a newer recorded request already wrote) removed. Returns
    # the narrowed hash, or nil to skip the merge entirely (a wholly-claimed
    # section, or nothing left after filtering). With no skip set (a fresh
    # request) the hash is returned unchanged. The existing merge methods then run
    # unchanged on the narrowed input, so their own guards still apply, and a key
    # left in is one no newer accepted request wrote, so last-write-wins is
    # correct for it.
    def ring_filter_section(section, hash, skip)
      return hash if skip.nil?

      claim = skip[section]
      return hash if claim.nil?
      return nil if claim == :whole

      kept = hash.reject { |k, _| claim.include?(k.to_s) }
      kept.empty? ? nil : kept
    end

    # A whole-replace section (playerHealth, timedMessages) a newer entry claimed:
    # skip its merge entirely rather than hand it a partial hash.
    def ring_whole_claimed?(section, skip)
      !skip.nil? && skip[section] == :whole
    end

    # Sections where the last write wins: a stale request would put older
    # values over newer ones, so they are skipped for it. npcVisibility and
    # phoneState are here too: visibility is latest-wins per NPC (it can be
    # set back to hidden), and a phone entry replaces the saved one whole, so
    # an older thread would drop newer texts. npcHostility and playerHealth
    # likewise. Returns a refusal message, or nil.
    #
    # On a stale-but-recent request `skip` is the ring skip set (section 5): each
    # section is pre-filtered to drop the keys a newer recorded request already
    # wrote. currentRoom is handled inline rather than by a merge_*! call, and is
    # recorded as a whole-section claim, so it is skipped only when a newer ring
    # entry claimed it (`ring_whole_claimed?`); an unclaimed room on a
    # stale-but-recent request goes through the normal acceptance below, exactly as
    # a fresh room does (skip nil makes `ring_whole_claimed?` false). Chunk 3.
    def merge_last_write_wins_sections(skip: nil)
      if params[:currentRoom] && !ring_whole_claimed?('currentRoom', skip)
        room = params[:currentRoom]
        # Accept currentRoom for a gated route room the player is slipping into (GATED_DOOR
        # §3.3a), so the avatar and the saved room agree (no snap-back) and the no-vest slip-in
        # works. Acceptance is never promotion: the viaPass credit below runs only when the
        # gate's server-owned playerMayPassIf is true.
        # Acceptance mirrors player_reached_room? (Game#may_sync_current_room?): unlockedRooms, a
        # route room, the start room, or the awareness world room. The last admits an awareness
        # episode's world room (e.g. ca12's "lobby"), which enterWorld places the player in without a
        # door unlock so it is never in unlockedRooms; without it, enabling the currentRoom sync
        # would refuse every sync while the learner stood in that room.
        if @game.may_sync_current_room?(room)
          @game.player_state['currentRoom'] = room
          # viaPass credit (GATED_DOOR §3.3a): if this room is a served-but-unearned route room and
          # the gate's server-owned pass global is true, promote it and apply the viaPass credit. A
          # no-op (and no scenario read) on an ordinary room; the honest no-vest slip-in fails the
          # pass check and stays a route room. Runs inside the sync_state row-lock transaction.
          @game.credit_via_pass_on_sync!(room)
        else
          # R4 MINOR 1: a room outside the acceptance set is a forge (or a future bespoke placement
          # the room-load invariant does not cover). Skip ONLY the currentRoom update and its viaPass
          # credit -- never save or credit a refused room -- and report it in notSaved so the rest of
          # this batch (globalVariables, notes, captures, health and the rest) still commits. The old
          # behaviour returned a refusal, which rolled the whole batch back and 403'd it; with
          # currentRoom now a live sync field, a persistent refusal would re-send the whole batch on
          # every sync forever (SYNC SIZE) and never advance any saved section. The client confirms
          # currentRoom on a notSaved (so it does not re-send the same refused room) and sends a room
          # again only when it changes. Globals and every other section keep their own guards.
          @not_saved << 'currentRoom'
        end
      end

      if params[:globalVariables].respond_to?(:to_unsafe_h)
        gv = ring_filter_section('globalVariables', params[:globalVariables].to_unsafe_h, skip)
        @game.merge_global_variables!(gv) if gv
      end

      if params[:npcInkVariables].respond_to?(:to_unsafe_h)
        ink = ring_filter_section('npcInkVariables', params[:npcInkVariables].to_unsafe_h, skip)
        @game.merge_npc_ink_variables!(ink) if ink
      end

      if params[:npcStoryStates].respond_to?(:to_unsafe_h)
        story = ring_filter_section('npcStoryStates', params[:npcStoryStates].to_unsafe_h, skip)
        @npc_story_refused = @game.merge_npc_story_states!(story) if story
      end

      if params[:timedMessages].respond_to?(:to_unsafe_h) && !ring_whole_claimed?('timedMessages', skip)
        @game.replace_timed_messages!(params[:timedMessages].to_unsafe_h)
      end

      if params[:phoneState].respond_to?(:to_unsafe_h)
        phone = ring_filter_section('phoneState', params[:phoneState].to_unsafe_h, skip)
        if phone
          @not_saved << 'phoneState' if @game.merge_phone_state!(phone) == false
          result = @game.phone_sync_result
          @phone_seq = result[:seq]
          @phone_resync = result[:resync]
        end
      end

      # mailState: each key replaces the saved message, thread or list whole, so
      # an older copy would undo a read mark or bring back a delivered job (00 §10a)
      if params[:mailState].respond_to?(:to_unsafe_h)
        mail = ring_filter_section('mailState', params[:mailState].to_unsafe_h, skip)
        if mail
          if @game.merge_mail_state!(mail) == false
            @not_saved << 'mailState'
          elsif @game.mail_trimmed_keys.any?
            # A successful save still trimmed read mail to fit the 1 MB cap: report
            # the dropped keys so the client drops them too, instead of holding
            # them as confirmed and losing them silently on reload (P1-D).
            @mail_trimmed = @game.mail_trimmed_keys
          end
        end
      end

      if params[:npcVisibility].respond_to?(:to_unsafe_h)
        vis = ring_filter_section('npcVisibility', params[:npcVisibility].to_unsafe_h, skip)
        @game.merge_npc_visibility!(vis) if vis
      end

      # Hostility is latest-wins per NPC (a KO is kept by the merge itself)
      if params[:npcHostility].respond_to?(:to_unsafe_h)
        host = ring_filter_section('npcHostility', params[:npcHostility].to_unsafe_h, skip)
        @game.merge_npc_hostility!(host) if host
      end

      # Carried items are written only by the four update_room carry actions and never
      # synced by the client, so an incoming npcCarry delta is ignored: the carry
      # actions own the authoritative writes and the serve path re-validates every
      # stored carry. (No sync merge: a forged npcCarry in sync_state writes nothing.)

      # The player's HP (m05 E6): latest wins, so a stale flush can't undo a hit
      if params[:playerHealth].respond_to?(:to_unsafe_h) && !ring_whole_claimed?('playerHealth', skip)
        @game.merge_player_health!(params[:playerHealth].to_unsafe_h)
      end

      # Notes merge by id, so an edit overwrites the saved copy and a new note
      # is added
      if params[:notes].present?
        notes_claim = skip && skip['notes']
        unless notes_claim == :whole
          existing = @game.player_state['notes'] ||= []
          params[:notes].map(&:to_unsafe_h).each do |note|
            next if notes_claim && notes_claim.include?(note['id'].to_s)

            idx = existing.index { |n| n['id'].to_s == note['id'].to_s }
            if idx
              existing[idx] = note
            else
              existing << note
            end
          end
        end
      end
      nil
    end

    # Merges that only grow and are safe to repeat, so a stale request still
    # applies them: fired-handler counts keep the larger, the clock keeps the
    # later time and the union of fired / cancelled timers, the command board
    # keeps each entry's earliest time, fingerprints keep the better sample
    # per owner, and scenarioBriefShown is only ever set.
    def merge_grow_only_sections
      # show_scenario_brief "once": the client showed the Mission Brief popup.
      # Only ever set, never cleared (a reset starts a fresh player_state).
      if ActiveModel::Type::Boolean.new.cast(params[:scenarioBriefShown]) == true
        @game.player_state['scenarioBriefShown'] = true
      end

      if params[:triggeredEvents].respond_to?(:to_unsafe_h)
        @game.merge_triggered_events!(params[:triggeredEvents].to_unsafe_h)
      end

      if params[:scenarioClock].respond_to?(:to_unsafe_h)
        @game.merge_scenario_clock!(params[:scenarioClock].to_unsafe_h)
      end

      if params[:commandBoardLog].is_a?(Array)
        @game.merge_command_board_log!(params[:commandBoardLog].map { |e| e.respond_to?(:to_unsafe_h) ? e.to_unsafe_h : e })
      end

      if params[:biometricSamples].is_a?(Array)
        scenario = @game.stored_scenario_data
        @game.merge_biometric_samples!(params[:biometricSamples], scenario: scenario)
      end

      # Found Wi-Fi keys: the fixed cards holding a key the player has looked at ({ id => true },
      # a delta). Kept only for such a card in a room the server served (Game#merge_wifi_cards_seen!).
      if params[:wifiCardsSeen].respond_to?(:to_unsafe_h)
        @game.merge_wifi_cards_seen!(params[:wifiCardsSeen].to_unsafe_h, scenario: @game.stored_scenario_data)
      end
    end

    # Server trust S10: POST /unlock may carry the fingerprint sample the reader accepted
    # (biometricSamples: [sample]). It goes through the sync path's sanitiser and cap
    # (merge_biometric_samples!: known owners only, quality clamped, merged by owner, no growth)
    # and is saved at once, so it stands whether or not the unlock then passes. Runs under
    # with_game_lock (the unlock action's around_action).
    def merge_unlock_biometric_samples!
      samples = params[:biometricSamples]
      return unless samples.is_a?(Array)

      before = Array(@game.player_state['biometricSamples']).deep_dup
      @game.merge_biometric_samples!(samples.first(Game::MAX_BIOMETRIC_SAMPLES), scenario: @game.stored_scenario_data)
      @game.save! if @game.player_state['biometricSamples'] != before
    end

    # The run id a save or task completion names: a String, or nil when absent or null. Any
    # other type is passed on as is, and Game#other_run? refuses it. Never written anywhere.
    def request_run_id
      params.key?(:runId) ? params[:runId] : nil
    end

    # True when the request has the runId key (null included). A request without it is taken
    # (Game#other_run?); one log line with fixed wording notes it once the game has a run id.
    def request_names_run?
      named = params.key?(:runId)
      Rails.logger.info('[BreakEscape] save with no runId on a game with a run id') if !named && @game.run_id
      named
    end

    # 410 for a request from another run. The body names no id.
    def render_other_run
      render json: { success: false, error: 'restarted' }, status: :gone
    end

    # Serializes all player_state read-modify-write actions for a single game
    # behind a row lock (SELECT ... FOR UPDATE on Postgres; whole-DB write
    # lock on SQLite). A second concurrent request blocks here until the
    # first transaction commits, then with_lock reloads @game's attributes
    # so it operates on the post-commit state instead of a stale copy.
    def with_game_lock
      unmask_rollback_failure { @game.with_lock { yield } }
    end

    # A request that raises inside its transaction is rolled back, and the rollback restores each saved
    # record's attributes (restore_transaction_record_state). When that restore itself raises (live run 1:
    # "undefined method `value' for {}:Hash" on a game finished 0.2 s after a sync_state), Rails lets the
    # restore error replace the real one: the log showed only the restore error. Ruby keeps the real error
    # as its #cause, so log it and raise it, and the 500 and its log name the real fault.
    def unmask_rollback_failure
      yield
    rescue NoMethodError => e
      original = e.cause
      raise unless original && e.backtrace.to_a.first(15).any? { |line| line.include?('restore_transaction_record_state') }

      Rails.logger.error("[BreakEscape] rollback failed (#{e.class}: #{e.message.lines.first.to_s.strip}) " \
                         "and masked #{original.class}: #{original.message.to_s[0, 500]}")
      Rails.logger.error(Array(original.backtrace).first(25).join("\n"))
      raise original
    end

    # sync_state and doom_tick open their own narrow-row transaction, so they get the same unmasking.
    def unmask_rollback_failure_around(&block)
      unmask_rollback_failure(&block)
    end

    # The inventory as the browser may see it: a filtered deep copy, so a held lock (a start
    # item such as a padlocked case or a cryptex) never ships its answer (unlock gaps R1 m3).
    # One filter for every inventory echo (code review R2 M2): Game#client_inventory, which
    # the network routes use too.
    def client_inventory
      @game.client_inventory
    end

    def filter_requires_recursive(obj)
      case obj
      when Hash
        # Remove 'requires' for exploitable lock types (key/pin/password)
        # Keep it for biometric/bluetooth/rfid since they reference collectible items, not answers
        # - biometric: requires fingerprint owner name (e.g., "Mrs Moo")
        # - bluetooth: requires device MAC/name (e.g., "00:11:22:33:44:55")
        # - rfid: requires card IDs (e.g., ["master_keycard"])
        lock_type = obj['lockType']
        BreakEscape::Game.set_pin_length!(obj) # PIN pad length, before the PIN goes
        BreakEscape::Game.strip_lock_answers!(obj) # combination and cryptex answers
        BreakEscape::Game.strip_puzzle_graph_keys!(obj) # generator-only authoring fields
        # A declared grant's contents are served from the held item, never shipped
        BreakEscape::DeclaredGrants.strip_grant_contents!(obj)
        if lock_type && !BreakEscape::Game::CARD_REFERENCE_LOCK_TYPES.include?(lock_type)
          obj.delete('requires')
        end

        # Recursively filter nested structures
        obj.each_value { |value| filter_requires_recursive(value) }
      when Array
        obj.each { |item| filter_requires_recursive(item) }
      end
    end

    # The non-production ?preload=1 proof override (ROOM_PRELOAD_R3 M1). Never honoured in production.
    def preload_override?
      !Rails.env.production? && params[:preload].to_s == '1'
    end

    # Room preload (3.5): may update_room carry or put down in a room that is not unlocked? Only a
    # previewable room, and never an unearned route room (served but gated, GATED_DOOR 3.6).
    def preview_carry_admitted?(action_type, room_id)
      return false unless %w[carry_object put_down_object].include?(action_type)
      return false if @game.in_npc_route_room?(room_id)

      @game.previewable_room?(room_id, override: preload_override?)
    end

    # The tail of a door unlock (slice 9.2, 9.1): unlock the room, compose its filtered data and
    # record its NPCs as encountered, so NPCs in a room a workaround propped open are known at
    # once. Called by the door unlock and by a done prop_door.
    def serve_opened_room(room_id)
      @game.unlock_room!(room_id)
      room_data = @game.filtered_room_data(room_id)
      # The client caches this copy and builds the room from it, so a flag station in it
      # needs the same submitted-flags annotation as GET /room (else its list reads empty
      # after a reload until the player submits again).
      annotate_station_submission_status!(room_data, room_id) if room_data
      # Track NPC encounters when unlocking a door (room data is cached by client)
      # This ensures NPCs are tracked even if loadRoom() uses cached data
      track_npc_encounters(room_id, room_data)
      room_data
    end

    # GET /ink is what a conversation start fetches. The room GET records the encounter too, but a
    # form POST made straight after a talk can beat it (a race under load), so a helpdesk saw the desk
    # NPC as never met. Record it here, only when the player has reached the NPC's scenario room
    # (unlocked, the start room or the awareness world room; never a route room) and the NPC is not
    # yet met (Game#npc_talk_encounter_due?). GET /ink is not in with_game_lock (it is hit often by
    # barks, chatter and mail polling), so the whole eligibility check, a pure read, runs before the
    # lock and the lock is taken only when a write is due; with_lock reloads the row and the check
    # is repeated under it. Never stops the story loading.
    def record_talk_encounter(npc_id)
      return unless @game.npc_talk_encounter_due?(npc_id)

      unmask_rollback_failure { @game.with_lock { @game.encounter_npc_at_talk!(npc_id) } }
    rescue StandardError => e
      Rails.logger.error "[BreakEscape] talk encounter not recorded for #{npc_id}: #{e.message}"
    end

    def track_npc_encounters(room_id, room_data)
      return unless room_data['npcs'].present?

      begin
        npc_ids = room_data['npcs'].map { |npc| npc['id'] }

        # Ensure player_state is a hash
        unless @game.player_state.is_a?(Hash)
          Rails.logger.error "[BreakEscape] player_state is not a Hash: #{@game.player_state.class}"
          @game.player_state = {}
        end

        # Ensure encounteredNPCs is an array
        @game.player_state['encounteredNPCs'] ||= []

        # Handle case where encounteredNPCs might not be an array (legacy data)
        unless @game.player_state['encounteredNPCs'].is_a?(Array)
          Rails.logger.warn "[BreakEscape] encounteredNPCs is not an Array: #{@game.player_state['encounteredNPCs'].class}, resetting"
          @game.player_state['encounteredNPCs'] = []
        end

        new_npcs = npc_ids - @game.player_state['encounteredNPCs']
        return if new_npcs.empty?

        # Log detailed information about each new NPC encountered
        new_npcs.each do |npc_id|
          npc_data = room_data['npcs'].find { |npc| npc['id'] == npc_id }
          if npc_data
            display_name = npc_data['displayName'] || npc_id
            npc_type = npc_data['npcType'] || 'unknown'
            Rails.logger.info "[BreakEscape] 🎭 NPC ENCOUNTERED: #{display_name} (#{npc_id}) - Type: #{npc_type} - Room: #{room_id}"
          else
            Rails.logger.info "[BreakEscape] 🎭 NPC ENCOUNTERED: #{npc_id} - Room: #{room_id}"
          end
        end

        previous = @game.player_state['encounteredNPCs']
        previous_frustration = @game.player_state['npcFrustration'].deep_dup
        @game.player_state['encounteredNPCs'] = (previous + new_npcs).uniq
        # slice 9.2: metAt for an NPC that can fail. Its own rescue, so a resolver fault never
        # costs the encounter record (review R1 m4).
        begin
          @game.note_npcs_met!(new_npcs)
        rescue => e
          Rails.logger.error "[BreakEscape] note_npcs_met! failed: #{e.message}"
        end
        # Gap B (R1 m4): a savepoint, so a real Postgres error in this write cannot abort the
        # room GET's transaction (the response, the auto-unlock). A failed write is logged with
        # the NPCs left unrecorded; the give, conversation, KO, clone and hand-over paths repair it.
        begin
          ActiveRecord::Base.transaction(requires_new: true) { @game.save! }
        rescue StandardError => e
          @game.player_state['encounteredNPCs'] = previous
          # the metAt noted above goes too, so a later save in this request cannot persist it for NPCs left unrecorded
          if previous_frustration.nil?
            @game.player_state.delete('npcFrustration')
          else
            @game.player_state['npcFrustration'] = previous_frustration
          end
          Rails.logger.error "[BreakEscape] encounter write failed, left unrecorded: #{new_npcs.join(', ')} (#{e.class}: #{e.message})"
          return
        end
        # Code review R5 m1: the payload was composed before these NPCs were met, so a KO'd one
        # (an old save with a KO and no met record) is listed now, on this load
        room_data['npcs'] = @game.with_ko_drop_pending(room_data['npcs'], only: new_npcs)

        total_encountered = @game.player_state['encounteredNPCs'].length
        Rails.logger.info "[BreakEscape] ✅ Tracked #{new_npcs.length} new NPC encounter(s) in room #{room_id}. Total NPCs encountered: #{total_encountered}"
      rescue => e
        Rails.logger.error "[BreakEscape] Error tracking NPC encounters: #{e.message}\n#{e.backtrace.first(5).join("\n")}"
        # Continue without tracking to avoid breaking room loading
      end
    end

    def find_container_in_scenario(container_id)
      @game.scenario_data['rooms'].each do |room_id, room_data|
        # Search objects for container
        container = find_container_recursive(room_data['objects'], container_id)
        return container if container

        # Search nested contents (never under a sign-in PC: see find_container_recursive)
        room_data['objects']&.each do |obj|
          next if BreakEscape::Game.login_pc?(obj)

          container = search_nested_contents(obj['contents'], container_id)
          return container if container
        end
      end
      # A declared grant the player holds (Game#held_grant_items), after the rooms so a
      # game whose snapshot still has the old twin answers from it as before.
      find_container_recursive(@game.held_grant_items, container_id) ||
        # A habit NPC's USB stick the player holds (2026-11-12): taken from itemsHeld, so in no
        # room; its files come from the scenario (or the default), never from the browser
        find_container_recursive(@game.held_usb_sticks, container_id) ||
        # A container an NPC carried, released by a give or KO record (unlock gaps build)
        find_container_recursive(@game.released_npc_containers, container_id) ||
        # A locked start item the player begins with (hardening item 4): its contents are
        # served filtered from the authored scenario copy, as held grants and sticks are
        find_container_recursive(Array(@game.scenario_data['startItemsInInventory']), container_id)
    end

    # Is a locked container, or one behind a closed second step, above this room container?
    def container_under_closed_ancestor?(container_data)
      above = nil
      @game.scenario_data['rooms'].each_value do |room_data|
        above = ancestors_above(room_data['objects'], container_data, [])
        break if above
      end
      return false if above.blank?

      unlocked = Array(@game.player_state['unlockedObjects'])
      above.any? { |c| c['locked'] && !unlocked.include?(c['id'] || c['name']) } || @game.behind_closed_step?(above)
    end

    # The containers above `target` in an object tree, outermost first, or nil when it is not in it.
    def ancestors_above(objects, target, above)
      Array(objects).each do |obj|
        next unless obj.is_a?(Hash)
        return above if obj.equal?(target) || (target['id'].present? && obj['id'] == target['id'])

        nested = ancestors_above(obj['contents'], target, above + [obj])
        return nested if nested
      end
      nil
    end

    def find_container_recursive(objects, container_id)
      return nil unless objects

      objects.each do |obj|
        # A sign-in PC and everything under it are served only through the scope branch
        # of the container action (a session decides), never here: a name shared with an
        # unscoped object would otherwise reach them through unlockedObjects.
        next if BreakEscape::Game.login_pc?(obj)

        # Check if this object matches
        if obj['id'] == container_id || (obj['name'] && obj['name'] == container_id)
          return obj if obj['contents'].present?
        end

        # Recursively search nested contents
        nested = find_container_recursive(obj['contents'], container_id)
        return nested if nested
      end
      nil
    end

    def find_object_in_scenario(object_id)
      # Search all rooms for the object, recursing into nested container contents so a locked
      # archive inside a pc/desktop container resolves and its contents are returned on unlock.
      @game.scenario_data['rooms'].each do |_room_id, room_data|
        (room_data['objects'] || []).each do |obj|
          found = find_object_in_object(obj, object_id)
          return found if found
        end
      end
      # Then account profiles (access model 5.1); callers check the session first
      # (/unlock check 1, the container action's scope branch).
      @game.account_profiles.each_value do |profile|
        Array(profile['contents']).each do |item|
          found = item.is_a?(Hash) && find_object_in_object(item, object_id)
          return found if found
        end
      end
      # Then a resource's items (networks slice 9.3a, 4.5); /unlock check 1 has already
      # required a foothold or session the share admits.
      found = @game.find_resource_item(object_id)
      return found if found
      # Then a declared grant the player holds, as find_container_in_scenario.
      @game.held_grant_items.each do |grant_item|
        found = find_object_in_object(grant_item, object_id)
        return found if found
      end
      # Then a habit NPC's USB stick the player holds, as find_container_in_scenario.
      @game.held_usb_sticks.each do |stick|
        found = find_object_in_object(stick, object_id)
        return found if found
      end
      # Then a container an NPC carried that a give or KO released, as Game#find_scenario_object.
      @game.released_npc_containers.each do |container|
        found = find_object_in_object(container, object_id)
        return found if found
      end
      # Then a locked start item the player begins with (hardening item 4), as
      # Game#find_scenario_object, so an opened start item serves its contents.
      Array(@game.scenario_data['startItemsInInventory']).each do |start_item|
        next unless start_item.is_a?(Hash)

        found = find_object_in_object(start_item, object_id)
        return found if found
      end
      nil
    end

    def find_object_in_object(obj, object_id)
      return obj if obj['id'] == object_id || obj['name'] == object_id
      if obj['contents'].is_a?(Array)
        obj['contents'].each do |child|
          found = find_object_in_object(child, object_id)
          return found if found
        end
      end
      nil
    end

    def search_nested_contents(contents, container_id)
      return nil unless contents

      contents.each do |item|
        next if BreakEscape::Game.login_pc?(item)

        return item if (item['id'] == container_id || item['name'] == container_id) && item['contents'].present?
        nested = search_nested_contents(item['contents'], container_id)
        return nested if nested
      end
      nil
    end

    # Ops log L3: one `share_folder_opened` row per folder and account for an admitted share open
    # (never a file: the reader opens files in the browser with no request of its own). The row
    # names the account of the first admitting session in sign-in-list order, none when only a
    # foothold does. This route saves nothing else, so it saves only when the row was stored.
    def log_share_folder_opened(located)
      return if BreakEscape::OpsLog.sources_for(@game.scenario_data).empty?

      scope = located[:scope]
      # The share itself opened: no folder key. A folder (an object with `contents`): its own id.
      # A file, or a folder with no id, writes nothing (a file is never named, and a nameless
      # folder must not borrow the share's once key).
      share = BreakEscape::NetworkModel.resources(@game.scenario_data)[scope[:id].to_s]
      object = located[:object]
      folder_id = object['id'].to_s
      if object.equal?(share)
        detail = nil
      elsif object['contents'].is_a?(Array) && !folder_id.empty?
        detail = { 'folder' => folder_id }
      else
        return
      end
      as = @game.ops_share_as(scope)
      row = @game.write_log_row!('share_folder_opened', as: as, where: { kind: 'share', id: scope[:id].to_s },
                                                        detail: detail, once: true)
      @game.save! if row&.stored?
    end

    # The scoped branches of GET /container (access model section 6), as a pure check shared with
    # GET /log_rows: nil when the object is not refused, else :not_found, :unreachable or :locked.
    # Writes nothing and renders nothing. A sign-in PC's own desktop (a login_pc object outside a
    # share) is judged by render_login_desktop, so it answers nil here.
    def container_reach_refusal(located)
      return nil unless located && located[:scope]

      if located[:scope][:type] == 'resource'
        # A share, or a folder in one (networks slice 9.3a, 4.5): refused exactly as an
        # invented id is, so a browser with no foothold or session cannot tell it exists.
        # Judged before the sign-in branch, so a sign-in object an author put in a share
        # is refused as an invented id too, not as an unreachable PC.
        return :not_found unless @game.session_admits?(located[:scope])
        # Past that, such an object is still no desktop: only a room's sign-in PC is one
        return :unreachable if BreakEscape::Game.login_pc?(located[:object])
        return :not_found unless @game.path_unlocked?(located[:path])
        return :locked unless @game.path_unlocked?([located[:object]])

        return nil
      end
      return nil if BreakEscape::Game.login_pc?(located[:object])

      # S4b R2 N2 / R3 M1: a folder under a sign-in PC where the player holds no session at all and
      # names no route is refused as an invented id is (as /unlock does through
      # unlock_scope_refused?), so the id does not show it exists. A held session keeps its answers
      # (a locked screen, a route that is down, a locked folder above), and so does a request that
      # names any route (foothold, from, relay): the client reads its 403 no_session to drop a
      # session that has ended, and an unplugged foothold is no longer held, so a dead foothold
      # cannot be told from an invented one.
      if located[:scope][:type] == 'login_pc' && @game.access_sessions[located[:scope][:id].to_s].blank? &&
         !honest_route_named?
        return :not_found
      end

      # Fix 10: another account's profile folder, and a folder under a closed ancestor, are refused
      # as an invented id; only the folder's own lock keeps its "not unlocked".
      return :not_found if located[:scope][:type] == 'profile' && !@game.session_admits?(located[:scope])
      return :not_found unless @game.path_unlocked?(located[:path])
      return :locked unless @game.session_admits?(located[:scope]) && @game.path_unlocked?([located[:object]])
      # Keyring K3c (K2 m4): a folder under a sign-in PC is judged by the route the request
      # names, as its desktop is. A named route must pass desktop_request_allowed?; a no-route
      # request at a relay session is refused (the holder's keyboard never reaches the shared
      # screen). A no-route folder open under a foothold session keeps the session_admits? rule.
      return :unreachable if located[:scope][:type] == 'login_pc' && !folder_route_allowed?(located[:scope][:id])

      nil
    end

    # S5a: an admin session reading a folder inside another account's profile leaves one
    # admin_profile_read row (per PC, profile and account). Called only after the reach check
    # has passed, never from GET /log_rows. Saves only when the row was stored (`once` answers
    # nil for a repeat), so a repeating client causes no further saves. The row holds an
    # account name, a PC id and a profile id: no secret.
    def record_admin_profile_read(located)
      scope = located && located[:scope]
      return unless scope.is_a?(Hash) && scope[:type] == 'profile'
      # A profile id a row cannot store (over 40 characters) leaves no row: the helper would
      # raise in test and development, and the read itself must not fail for it.
      return unless scope[:id].to_s.match?(BreakEscape::OpsLogEvents::ID_PATTERN)

      reader = @game.admin_profile_reader(scope[:id])
      return unless reader

      username = reader[:npc].is_a?(Hash) ? reader[:npc].dig('creds', 'username') : nil
      row = @game.write_log_row!('admin_profile_read',
                                 as: username.present? ? { account: username } : nil,
                                 where: { kind: 'pc', id: reader[:pc_id].to_s },
                                 detail: { 'profile' => scope[:id].to_s }, once: true)
      @game.save! if row&.stored?
    end

    # GET /container's three refusals, rendered as they always were.
    def render_container_refusal(refusal, container_id, located)
      case refusal
      when :not_found
        render_error("Container not found: #{echo_cut(container_id)}", :not_found)
      when :unreachable
        pc_id = located[:scope][:type] == 'resource' ? container_id : located[:scope][:id]
        render json: { error: "PC not reachable: #{echo_cut(pc_id)}", reason: 'unreachable' }, status: :forbidden
      else
        render_error("Container not unlocked: #{echo_cut(container_id)}", :forbidden)
      end
    end

    # Whether the player has reached a log reader (section 6): a scoped reader by the shared
    # container check, an unscoped one by its room and its own and its containers' locks.
    def log_reader_reached?(located)
      return false if BreakEscape::Game.login_pc?(located[:object]) # a reader is never a desktop

      return container_reach_refusal(located).nil? if located[:scope]

      @game.room_unlocked?(located[:room_id]) && @game.path_unlocked?(located[:path] + [located[:object]])
    end

    def check_container_unlocked(container_id, container_data)
      unlocked_list = @game.player_state['unlockedObjects'] || []

      # Only match by ID — never by name or type, which are non-unique and could
      # grant access to all containers sharing a type/name string.
      unlocked_list.include?(container_id) ||
      unlocked_list.include?(container_data['id'])
    end

    # GET /container for a sign-in PC (section 6): a session is held (403 no_session),
    # and the request is allowed for how the player is getting there (403 unreachable):
    # through the foothold it names, or at the keyboard (networks slice 9.3a, 4.4, judged
    # by Game#desktop_request_allowed?). The answer is its own contents, then each profile
    # admitted for the session's identity, then the mapped shares, through
    # filter_container_contents. Served at the keyboard, the session's foothold is cleared.
    # The answer carries the session as GET /scenario gives it (remote, footholdId and
    # host only on a remote one), so the client learns at once that a keyboard fetch made
    # a remote session local (review R1, m3).
    def render_login_desktop(container_id)
      # Keyring K4 R1 m3: a bare ?from (Rack reads it as nil) is malformed, never the keyboard rule
      return render json: { error: 'Malformed from', reason: 'malformed' }, status: :bad_request if params.key?(:from) && params[:from].nil?

      info = @game.find_login_pc(container_id)
      return render json: { error: "PC not reachable: #{echo_cut(container_id)}", reason: 'unreachable' }, status: :forbidden unless info

      pc = info[:object]
      npc = @game.session_identity(pc['id'])
      unless npc
        # S4b R2 N2: with no session and no route named, a sign-in PC the player cannot reach (a
        # locked room, or a locked container around it) is refused as an invented id is. A named
        # route (foothold, from, relay) keeps its answer: a remote sign-in there is honest, and a
        # foothold dropped by an unplug looks the same as a made-up one (R3 m1, left as is).
        unless honest_route_named? || @game.login_pc_reachable?(info)
          return render_error("Container not found: #{echo_cut(container_id)}", :not_found)
        end

        return render json: { error: "Not signed in: #{echo_cut(container_id)}", reason: 'no_session' }, status: :forbidden
      end

      # Keyring K2 (plan 3.8): the route the request names, judged against the server's record
      route = desktop_route_params
      refusal = route == :conflict ? 'unreachable' : @game.desktop_refusal(info, route)
      if refusal == 'off'
        # At the keyboard of a switched-off PC (q72): the session is kept, the desktop refused
        return render json: { error: BreakEscape::NetworkAccess::PC_OFF_MESSAGE, reason: 'off' }, status: :forbidden
      elsif refusal == 'not_responding'
        return render json: { error: BreakEscape::NetworkAccess::PC_NOT_RESPONDING_MESSAGE, reason: 'not_responding' }, status: :forbidden
      elsif refusal == 'expired'
        # Keyring K5 (plan 10): a session token that has run out; the client says "{label} has expired."
        return render json: { error: 'Session token expired', reason: 'expired' }, status: :forbidden
      elsif refusal == 'no_session'
        return render json: { error: "PC not reachable: #{echo_cut(container_id)}", reason: 'no_session' }, status: :forbidden
      elsif refusal
        return render json: { error: "PC not reachable: #{echo_cut(container_id)}", reason: 'unreachable' }, status: :forbidden
      end

      @game.settle_session_at_keyboard!(pc['id']) if route.nil?

      contents = filter_container_contents('contents' => @game.login_desktop_contents(pc, npc))
      answer = { container_id: container_id, contents: contents, session: @game.session_for_client(pc['id']) }
      # H7b R1: the Guest records desk, for an admin session at a staff desk only (CONTRACT_PICK.md section 2)
      records = @game.topic_records_desktop(pc['id'])
      answer[:records] = records if records
      render json: answer
    end

    # The route a credential POST /login names (keyring K2, plan 7): foothold, from and relay as
    # sent, for the model to judge (more than one, or none, is refused there).
    def login_route_params
      {
        foothold: params[:foothold].presence&.to_s,
        # K4: the raw value, so an array or hash fails valid_from_param? (the generic refusal)
        from: from_param_given? ? params[:from] : nil,
        relay: ActiveModel::Type::Boolean.new.cast(params[:relay]) == true ? true : nil
      }.compact
    end

    # Keyring K3c (K2 m4): may a folder under the sign-in PC pc_id open by the route this
    # request names? A named route (relay=1, foothold=, from=) is judged as the desktop is; two
    # routes conflict; no route is refused only at a relay session.
    def folder_route_allowed?(pc_id)
      route = desktop_route_params
      return false if route == :conflict

      info = @game.find_login_pc(pc_id)
      return false unless info

      if route.nil?
        session = @game.access_sessions[pc_id.to_s]
        # Network ops S3 (plan 5.4): a technique session's folders open only where the keyboard desktop would
        return @game.desktop_request_allowed?(info, nil) if session.is_a?(Hash) && session['via'] == 'technique'

        return !@game.relay_session?(session)
      end
      @game.desktop_request_allowed?(info, route)
    end

    # The route a desktop request names (keyring K2, plan 3.8): { relay: true } for relay=1,
    # { from: } for from= (K4), { foothold: } for foothold=, nil for none (the keyboard), and
    # :conflict when more than one is named.
    # S4b R4 m1: a route a request names that could be honest (see route_could_be_honest?).
    # A foothold the scenario never declares, or a from= that is no sign-in PC, counts as none.
    def honest_route_named?
      route = desktop_route_params
      route.present? && (route == :conflict || @game.route_could_be_honest?(route))
    end

    def desktop_route_params
      relay = params[:relay].present? && ActiveModel::Type::Boolean.new.cast(params[:relay]) == true
      # K4: any non-empty from= is a `from` request (a whitespace one is refused by the model,
      # never the keyboard); a structured value is refused outright
      from = from_param_given? ? params[:from] : nil
      return :conflict if from_param_given? && !from.is_a?(String)

      foothold = params[:foothold].presence&.to_s
      named = [relay, !from.nil?, foothold.present?].count(&:itself)
      return :conflict if named > 1 || (params[:relay].present? && !relay)
      return { relay: true } if relay
      return { from: from } if from
      return { foothold: foothold } if foothold

      nil
    end

    # Keyring K4 (plan 9): the request names a `from` source. Any value counts except a missing
    # or truly empty from=, so a whitespace or structured value is judged (and refused), never
    # treated as the keyboard.
    def from_param_given?
      params.key?(:from) && !(params[:from].is_a?(String) && params[:from].empty?)
    end

    # The workstation globals a claim carries (<id>_screen_locked, <id>_owner_away),
    # for the log only.
    def claim_globals
      raw = params[:globals]
      return raw.to_unsafe_h if raw.respond_to?(:to_unsafe_h)

      { 'screen_locked' => params[:screen_locked], 'owner_away' => params[:owner_away] }.compact
    end

    def filter_container_contents(container_data)
      contents = container_data['contents']&.map do |item|
        item_copy = item.deep_dup
        @game.derive_key_pins_for_client!(item_copy)
        @game.send(:filter_requires_and_contents_recursive, item_copy)
        @game.withhold_case_ties!(item_copy) # P10-S1: no cell tie in a container answer (deduction plan §4.1)
        mark_opened_nested_item!(item_copy)
        item_copy
      end || []

      # Filter out items that are already in the player's inventory
      inventory = @game.player_state['inventory'] || []
      Rails.logger.debug "[BreakEscape] Filtering container contents. Inventory has #{inventory.length} items"
      Rails.logger.debug "[BreakEscape] Container has #{contents.length} items before filtering"

      # A file copied from a sign-in desktop stays listed while held (access model 5.1)
      copied = @game.copied_item_ids
      handed_in = @game.handed_in_item_ids
      filtered_contents = contents.reject do |item|
        # Handed in for a favour or quest: gone for good, a desktop file too
        next true if handed_in.include?(item['id'])
        # A device planted in a jack is not in its crate (slice 9.3a, 4.1)
        next true if @game.planted_device?(item)
        next false if item['id'].present? && copied.include?(item['id'].to_s)

        in_inventory = item_in_inventory?(item, inventory)
        if in_inventory
          Rails.logger.debug "[BreakEscape] Filtering out item: #{item['type']} / #{item['id']} / #{item['name']} (already in inventory)"
        end
        in_inventory
      end

      Rails.logger.debug "[BreakEscape] Container has #{filtered_contents.length} items after filtering"

      # Step 2b (plan item 3): author notes never ship. Strip them from the returned contents copy
      # (each item is already a deep_dup), with the Node of a contents list.
      BreakEscape::AuthorNotes.strip_notes!(
        filtered_contents, BreakEscape::ScenarioSchema.at('#/definitions/item/properties/contents')
      )
      filtered_contents
    end

    # A locked folder or archive listed on a desktop (or in a folder) that the player has already
    # opened is served open: the copy comes from the scenario, which says locked, so a reopened
    # desktop asked for the PIN or password again (pc-return D2). Only a server-checked unlock
    # writes unlockedObjects (a gated object only once its step is open), and a sign-in PC stays
    # locked (its session opens it). Its contents were already withheld by the filter, so it
    # stays marked hasContents and the client fetches them when it is opened.
    def mark_opened_nested_item!(item_copy)
      return unless item_copy.is_a?(Hash) && item_copy['locked'] == true
      return if item_copy['lockType'] == 'login'
      return unless item_copy['id'].present? && @game.object_unlocked?(item_copy['id'])

      item_copy['locked'] = false
    end

    # Check if an item is already in the player's inventory (see ItemIdentity.held_in?)
    def item_in_inventory?(item, inventory)
      BreakEscape::ItemIdentity.held_in?(item, inventory)
    end

    # Raised when an add passed validation but there is no server copy to store. The action
    # answers it as an invented item; nothing is stored.
    class NoServerCopy < StandardError; end

    # The one stored Notepad entry. The notepad is not a scenario item: the client asks for it
    # (sendNotepadAddIfMissing) and the server stores this fixed copy, never the client's
    # fields. Same fields as the client's notepadItemData(); nothing else is kept, so no lock
    # reference, flag list, scenarioData or client text can ride in on it.
    NOTEPAD_ITEM = {
      'type' => BreakEscape::DeclaredGrants::NOTEPAD_TYPE,
      'name' => 'Notepad',
      'sprite' => 'notes5',
      'takeable' => true,
      'readable' => true,
      'text' => 'Use this notepad to review your collected notes and observations.',
      'observations' => 'A handy notepad for keeping track of important information.'
    }.freeze

    # Cups of coffee or tea standing in a room are Tiled map decor, not scenario
    # objects, so they are never "found in the scenario". The client picks one up
    # with decor: true and its map object id, to drink later from the inventory
    # (consumables.js DRINKABLE_CUPS: keep the two lists in step).
    DECOR_CUP_TYPES = %w[
      office-misc-cup office-misc-cup2 office-misc-cup3 office-misc-cup4
      office-misc-cup5 coffee_cups1 mugs_tray1
    ].freeze

    # The hover name of each decor cup, by cup image: the same table as consumables.js
    # DRINKABLE_CUPS (test/js/consumables.test.mjs keeps them in step). The server stores
    # a decor cup from this, never from the name the client sent.
    DECOR_CUP_NAMES = {
      'office-misc-cup' => 'Cup of coffee', 'office-misc-cup2' => 'Mug of coffee',
      'office-misc-cup3' => 'Mug of coffee', 'office-misc-cup4' => 'Glass of tea',
      'office-misc-cup5' => 'Iced coffees', 'coffee_cups1' => 'Takeaway coffees',
      'mugs_tray1' => 'Tray of coffee'
    }.freeze

    # The revealsFacts ids of an item's stored copy (the same level the stamp reads).
    # The stored inventory copy an already-held add matches (Game#inventory_includes?'s rule), or the
    # client's hash when none matches.
    def held_inventory_copy(item)
      Array(@game.player_state['inventory']).find do |held|
        next false unless held.is_a?(Hash)

        if item['id'].present? && held['id'].present?
          held['id'] == item['id']
        else
          held['type'] == item['type'] && held['name'] == item['name']
        end
      end || item
    end

    # A client-supplied value as the log may show it: cut to 40 characters and inspected, so a
    # newline cannot start a forged log line and a long value cannot flood the log.
    # Strings are dumped (not inspected) so every non-ASCII character, including U+0085 and U+202E, is escaped.
    def log_safe(value, limit = 40)
      value.to_s[0, limit].dump
    end

    # What the log may say about a client's item: type and name, cut short. Never the whole item.
    def loggable_item_summary(item)
      return 'item=none' unless item.is_a?(ActionController::Parameters)

      "item type=#{log_safe(item['type'])} name=#{log_safe(item['name'])}"
    end

    def stored_item_fact_ids(item)
      return [] unless item.is_a?(Hash)

      data = item['scenarioData'].is_a?(Hash) ? item['scenarioData'] : item
      Array(data['revealsFacts']).grep(String)
    end

    # What the inventory stores for an add that validate_item_collectible passed.
    # A scenario item is stored as the server's own copy, filtered exactly as the
    # client received it, so nothing in the client's hash can add a lock
    # reference, a lockpick type or a flag list. A held container the player
    # has unlocked is stored unlocked, as the client would have sent it.
    def canonical_inventory_item(client_item)
      return decor_cup_item(client_item) if @decor_cup

      source = @collectible_item
      # No server copy means no add: the client's own hash is never stored.
      raise NoServerCopy, "no server copy for #{log_safe(client_item['type'])}" unless source.is_a?(Hash)

      copy = source.deep_dup
      # A declared grant's contents stay on the server, served from the held grant
      # (an unlocked grant would otherwise keep them through the filter below).
      if @collectible_location.is_a?(Hash) && @collectible_location[:type] == 'grant' && copy.key?('contents')
        copy.delete('contents')
        copy['hasContents'] = true
      end
      if copy['locked'] && copy['id'].present? && @game.object_unlocked?(copy['id'])
        copy['locked'] = false
      end
      # S8 gate keys are read from the scenario, never from the stored copy (review R1 nit), and
      # they go before the filter so a gate that reads unmet later cannot strip the stored text
      # (review R2 m4). The add answer's `released` fields come from this copy.
      copy.delete('giveRequires')
      copy.delete('koDrop')
      copy.delete('textWithheld')
      copy.delete('withholdTextUntilGiven')
      @game.send(:filter_requires_and_contents_recursive, copy)
      copy
    end

    # The stored copy of a verified map decor cup, built from the verified id and type and the
    # scenario, with nothing else from the client: the client builds exactly these fields
    # (core/rooms.js, the decor cup block) and re-reads them on reload (inventory.js
    # playerInventory). The name comes from DECOR_CUP_NAMES and the observation line is the
    # client's own wording, picked by the scenario's disableAttacks, so no client string is kept
    # (no fingerprint, lock, key, evidence, scenarioData or nested field can ride in on a cup).
    def decor_cup_item(client_item)
      name = DECOR_CUP_NAMES.fetch(client_item['type'])
      quiet = @game.scenario_data['disableAttacks'] == true
      observations = "#{name}, still warm. " +
                     (quiet ? 'Take it with you and drink it whenever you like.' : 'Take it with you; drinking it gives back a little health.')
      { 'id' => client_item['id'], 'type' => client_item['type'], 'name' => name,
        'decor' => true, 'takeable' => true, 'observations' => observations }
    end

    # Server trust S8: an NPC-held entry's gate is met, or it says koDrop and the NPC is KO'd
    # An owner-bound item (the phone) is handed over only when the scenario offers that give or the
    # NPC is KO'd; shared by the give's met repair (which must not write for a refused give).
    def owner_bound_give_refused?(found_item, npc_id)
      BreakEscape::MfaModel::OWNER_BOUND_TYPES.include?(found_item['type']) && !@game.npc_offers_item?(npc_id, found_item['type']) &&
        !@game.npc_defeated?(npc_id)
    end

    def npc_gate_open?(found_item, npc_id)
      @game.npc_give_requires_met?(found_item) || (found_item['koDrop'] == true && @game.npc_defeated?(npc_id))
    end

    # S4b R1 M1: true when a take was refused and the item's lookup found it in a locked room the
    # player has not reached, directly or in a container there (Game#objects_in_unreached_room?,
    # the /unlock guard's notion and exemptions). A runtime room add, an NPC's held item, a grant,
    # a start item and a container the player carries are not in an unreached room, so their
    # answers are unchanged. Reads only.
    def take_error_in_unreached_room?(error)
      location = @collectible_location
      return false if error.blank? || !location.is_a?(Hash) || location[:added]

      case location[:type]
      when 'room'
        @collectible_item.is_a?(Hash) && @game.objects_in_unreached_room?(location[:room_id], [@collectible_item])
      when 'container'
        location[:container_id].present? && @game.object_room_unreached?(location[:container_id])
      when 'npc'
        # S4b R2 N2 / R3 m3: an NPC not yet met, in a room not reached, reads as an invented item
        # (the refusal would otherwise name the NPC). A met NPC passes encounteredNPCs first and
        # keeps its give, so an earned give is untouched.
        error.start_with?('NPC not encountered') && !@game.room_reached_durably?(location[:room_id])
      else false
      end
    end

    def validate_item_collectible(item, source_npc_id = nil, source_pc_id: nil, transfer: nil, source_resource_id: nil)
      @collectible_location = nil
      @collectible_item = nil
      @collectible_transfer = nil
      @decor_cup = false
      item_type = item['type']
      # A key is addressed by the lock it opens; everything else by its id.
      item_id = BreakEscape::ItemIdentity.identity_candidates(item).first
      item_name = item['name']
      # EH1: an extra blank card is found by its id alone. They share a name with each other and with
      # the main blank, and a match by name would answer with the wrong card.
      extra_blank = @game.writable_extra_blank_ids.include?(item_id)
      item_name = nil if extra_blank

      Rails.logger.info "[BreakEscape] validate_item_collectible: type=#{log_safe(item_type)}, id=#{log_safe(item_id)}, name=#{log_safe(item_name)}"

      # From a sign-in desktop: only that PC's session decides (access model, section 6)
      return validate_login_item_collectible(item_type, item_id, item_name, source_pc_id, transfer) if source_pc_id.present?

      # From a share opened in the network view: only the rule of 4.5 decides (networks
      # slice 9.3a, section 5); a refusal reads as an invented item
      if source_resource_id.present?
        found = @game.resource_item_for_add(source_resource_id, item_type, item_id, item_name, transfer)
        return found[:error] if found[:error]

        @collectible_location = found[:location]
        @collectible_item = found[:item]
        @collectible_transfer = found[:transfer]
        return nil
      end

      # The notepad never reaches here: the add action stores its fixed copy first.

      # A room-map cup picked up as decor has no scenario entry to check, so the map is the check:
      # the id must be a cup the client draws in a scenario room (Dispensers.decor_cup_room), and
      # that room must be reached as the dispense endpoint reads it (player_reached_room?). An id
      # naming an authored object, an invented id, or a cup in an unreached room falls through to
      # the checks below and is refused as an item the scenario does not hold. A scenario with
      # ambientConsumables false has no such cups either.
      if item['decor'] == true
        cup_room = BreakEscape::Dispensers.decor_cup_room(@game.scenario_data, item['id'], item_type, DECOR_CUP_TYPES)
        if cup_room && @game.player_reached_room?(cup_room)
          Rails.logger.info "[BreakEscape] Item is a room-map decor cup: #{log_safe(item_type)} / #{log_safe(item['id'])}"
          @decor_cup = true
          return nil
        end
      end

      # Check if this is a starting item first (if so, skip all other checks)
      starting_item = @game.scenario_data['startItemsInInventory']&.find do |start_item|
        start_item['type'] == item_type &&
          (start_item['id'] == item_id || (!extra_blank && start_item['name'] == item_name))
      end

      if starting_item
        @collectible_item = starting_item
        Rails.logger.info "[BreakEscape] Item is a starting item, skipping room/container checks"
        return nil # Starting items are always valid
      end

      # A declared grant (DeclaredGrants: an identified give_item the scenario runs
      # from a timer or an interaction). The scenario declaring it is the permission:
      # the reward is in no room, so no room, container or takeable check applies.
      # Decided here on the full identity rule, so a name-only claim for a granted
      # item never falls through to another object. An NPC give keeps the NPC rule.
      # NOTE: no trigger check; a declared grant can be claimed at any time (plan §1.4).
      if source_npc_id.blank?
        grant = @game.declared_grants.find do |g|
          BreakEscape::ItemIdentity.addressed_by?(g['item'], item_type, item_id, item_name)
        end
        if grant
          @collectible_location = { type: 'grant', path: grant['path'] }
          @collectible_item = grant['item']
          Rails.logger.info "[BreakEscape] Item is a declared grant: #{log_safe(item_type)} at #{grant['path']}"
          return nil
        end
      end

      # Search for item, prioritizing accessible locations (not locked containers/rooms)
      found_item_info = find_accessible_item(item_type, item_id, item_name, source_npc_id)

      unless found_item_info
        error_msg = "Item not found in scenario: #{echo_cut(item_type)}"
        Rails.logger.warn "[BreakEscape] #{log_safe(error_msg, 160)}"
        return error_msg
      end

      found_item = found_item_info[:item]
      location = found_item_info[:location]
      @collectible_location = location
      @collectible_item = found_item

      # An item inside a container answers every refusal as an invented id (fix 9 R1): a closed
      # ancestor, the container's own lock and a not-takeable item all read "Item not found", so a
      # hand-built request cannot confirm that a hidden item exists or learn its name or folder.
      in_container = location[:type] == 'container'
      invented_msg = "Item not found in scenario: #{echo_cut(item_type)}"
      if in_container
        # A folder inside a locked folder: every locked container above it must be open too, so a
        # note is never taken out of a lock its own folder does not show (fix 6 R2). Each ancestor
        # must also be clear of a closed second step (fix 7 R2). Asked first, before the takeable
        # check (fix 9 R1), and answered as for an invented id (fix 8 R2).
        above_closed = Array(location[:ancestors]).any? do |above|
          above_id = above['id'] || above['name']
          above['locked'] && !@game.player_state['unlockedObjects'].include?(above_id)
        end
        if above_closed || @game.behind_closed_step?(location[:ancestors]) ||
           !@game.player_state['unlockedObjects'].include?(location[:container_id])
          Rails.logger.warn "[BreakEscape] #{invented_msg}"
          return invented_msg
        end
      end

      # Check if item is takeable
      unless found_item['takeable']
        error_msg = in_container ? invented_msg : "Item is not takeable: #{echo_cut(found_item['name'])}"
        Rails.logger.warn "[BreakEscape] #{error_msg}"
        return error_msg
      end

      # Check access based on location type
      if location[:type] == 'container'
        container_id = location[:container_id]
        # L1: a gated container in a room the player has not opened is refused as an invented id is, as the
        # unlock path refuses it (step_room_unreached?); an unlockedObjects entry alone does not reach it.
        resolved = @game.resolve_unlock_target(container_id)
        if resolved && @game.step_room_unreached?(resolved[:object], resolved[:path])
          error_msg = "Container not reached: #{echo_cut(container_id)}"
          Rails.logger.warn "[BreakEscape] #{error_msg}"
          return error_msg
        end
      elsif location[:type] == 'room'
        room_id = location[:room_id]
        room_info = @game.scenario_data['rooms'][room_id]
        if room_info && room_info['locked'] && !@game.player_state['unlockedRooms'].include?(room_id)
          error_msg = "Room not unlocked: #{echo_cut(room_id)}"
          Rails.logger.warn "[BreakEscape] #{error_msg}"
          return error_msg
        end
        # Review R2 M1: an NPC's Friendface phone lies in a room only as a stored NPC drop. A save
        # made before add_item_to_room! checked the drop can hold one taken from a live NPC that
        # never offered it, so the pickup asks the same question
        owner = found_item['owner']
        # S8a unit 16: the same for every owner-bound item (the code device too), but only for a
        # stored NPC drop (a room add), and not for an item the player dropped and picks up again
        if location[:added] && BreakEscape::MfaModel::OWNER_BOUND_TYPES.include?(found_item['type']) && owner.is_a?(String) &&
           !Array(@game.player_state['droppedItems']).include?(found_item['id']) &&
           !@game.npc_room_drop_allowed?(owner, found_item)
          error_msg = "NPC does not give this item: #{echo_cut(owner)}"
          Rails.logger.warn "[BreakEscape] #{error_msg}"
          return error_msg
        end
      elsif location[:type] == 'npc'
        npc_id = location[:npc_id]
        unless @game.player_state['encounteredNPCs']&.include?(npc_id)
          # A headless email record (00 S8) is never in a room, so walking in never
          # marks it encountered. A give from it only fires from its own on_email ink,
          # which the mail runner (P1-J) runs on delivery, so that delivery IS first
          # contact: encounter it here (the runner records the same on the client).
          if headless_email_record?(npc_id)
            # Review R2 n1: a gated give that the gate would refuse writes nothing (no encounter record)
            return "Item not found in scenario: #{echo_cut(item_type)}" unless npc_gate_open?(found_item, npc_id)

            @game.encounter_npc!(npc_id)
          elsif !npc_gate_open?(found_item, npc_id) || owner_bound_give_refused?(found_item, npc_id) || !@game.npc_met_or_record!(npc_id)
            # Gap B: a dropped room-GET write is repaired here, but only after the gate and the
            # owner-bound check (a refused give writes nothing) and only by the unchanged due rule,
            # so an NPC in an unreached room is still refused (and masked by take_error_in_unreached_room?)
            error_msg = "NPC not encountered: #{echo_cut(npc_id)}"
            Rails.logger.warn "[BreakEscape] #{error_msg}"
            return error_msg
          end
        end
        # q35 review R1 M1: an NPC's Friendface phone changes what the server decides for that
        # NPC, so it is handed over only when the scenario offers that give (a KO drop is a room
        # location and stays allowed). Specific to this item; other held items keep the old rule.
        # Code review R5 n2: an NPC the server holds as KO'd (npc_defeated?, the claim rule) gives
        # its phone too, so a KO drop the server refused (its KO sync had not landed) can still be
        # picked up from the local sprite once the KO has reached the server.
        if owner_bound_give_refused?(found_item, npc_id)
          error_msg = "NPC does not give this item: #{echo_cut(npc_id)}"
          Rails.logger.warn "[BreakEscape] #{error_msg}"
          return error_msg
        end
        # Server trust S8 (Personal Quests E-GH): a held entry with giveRequires is handed over (a give or
        # a pickpocket, from the named giver or any NPC) only once its evidence is on record; a koDrop
        # entry also once the NPC is KO'd. Refused with the answer an item that is not there gets (no oracle).
        unless npc_gate_open?(found_item, npc_id)
          Rails.logger.warn "[BreakEscape] giveRequires unmet for #{npc_id}'s #{found_item['id']}"
          return "Item not found in scenario: #{echo_cut(item_type)}"
        end
      elsif location[:type] == 'flag_station'
        # A flag station's item is its reward for a flag: collectible only once
        # one of the flags whose give_item reward hands over this item has been
        # submitted. (Submitting the flag adds it server-side already; this
        # path is a re-collect, e.g. after the item was used up or removed.)
        flag_station_id = location[:flag_station_id]
        unless flag_station_item_earned?(location[:station], found_item)
          error_msg = "Flag not submitted for this reward: #{echo_cut(flag_station_id)}"
          Rails.logger.warn "[BreakEscape] #{error_msg}"
          return error_msg
        end
      end

      Rails.logger.info "[BreakEscape] Item collection valid: #{log_safe(item_type)}"
      nil # No error
    end

    # An inventory add from a sign-in desktop (section 6, POST /inventory with
    # source_pc_id): 1. the PC is a sign-in PC with a session; 2. the item is in its own
    # contents or a profile; 3. that session admits the item's scope; 4. every container
    # above it is unlocked; 5. it is takeable; 6. its transfer allows Copy or Move.
    def validate_login_item_collectible(item_type, item_id, item_name, source_pc_id, transfer)
      info = @game.find_login_pc(source_pc_id)
      return "Not a sign-in PC: #{echo_cut(source_pc_id)}" unless info

      pc = info[:object]
      return "Not signed in: #{echo_cut(source_pc_id)}" unless @game.session_identity(pc['id'])

      found = @game.find_login_item(pc) { |obj| BreakEscape::ItemIdentity.addressed_by?(obj, item_type, item_id, item_name) }
      invented_msg = "Item not found on this PC: #{echo_cut(item_type)}"
      return invented_msg unless found

      # Fix 10: another account's item and an item in a closed folder answer as an invented id.
      scope = found[:scope]
      return invented_msg unless @game.scope_admitted_by_session?(scope, pc['id'])

      locked = found[:path].find { |container| container['locked'] && !@game.object_unlocked?(container['id']) }
      return invented_msg if locked

      file = found[:object]
      return "Item is not takeable: #{echo_cut(file['name'])}" unless file['takeable']

      choice = transfer.presence || 'move'
      return "Invalid transfer: #{echo_cut(choice)}" unless %w[copy move].include?(choice)

      allowed = file['transfer'].presence || 'both'
      return "This file can only be #{allowed == 'copy' ? 'copied' : 'moved'}" unless allowed == 'both' || allowed == choice

      path_ids = found[:path].map { |container| container['id'] }
      @collectible_location =
        if scope[:type] == 'login_pc'
          { type: 'login_pc', pc_id: pc['id'], path: path_ids }
        elsif scope[:type] == 'resource'
          # A share mapped on this desktop (networks slice 9.3a, 4.5)
          { type: 'resource', resource_id: scope[:id], pc_id: pc['id'], path: path_ids }
        else
          { type: 'profile', profile_id: scope[:id], path: path_ids }
        end
      @collectible_item = file
      @collectible_transfer = choice
      nil
    end

    # Has the player submitted a flag whose give_item reward on this station hands
    # over held_item? Rewards are paired with flags as find_flag_rewards pairs
    # them (hash keyed by flag; array with the station's single `requires`; array
    # indexed by `flags`), and the reward names its item as process_item_reward
    # resolves it. Flags compare without regard to case, as submission does.
    def flag_station_item_earned?(station, held_item)
      return false unless station.is_a?(Hash) && held_item.is_a?(Hash)

      rewards = station['flagRewards']
      pairs = case rewards
      when Hash
                rewards.map { |flag, reward| [flag, reward] }
      when Array
                if station['requires']
                  rewards.map { |reward| [station['requires'], reward] }
                else
                  flags = Array(station['flags'])
                  rewards.each_with_index.map { |reward, i| [flags[i], reward] }
                end
      else
                []
      end

      earned = (Array(@game.player_state['flag_rewards_claimed']) + Array(@game.player_state['submitted_flags']))
               .map { |f| f.to_s.downcase }.reject(&:empty?)
      return false if earned.empty?

      held = Array(station['itemsHeld'])
      pairs.any? do |flag_ref, reward|
        next false unless reward.is_a?(Hash) && reward['type'] == 'give_item'

        given = held.find { |i| i['type'] == reward['item_type'] || i['name'] == reward['item_name'] }
        next false unless given == held_item

        value = resolve_flag_value(flag_ref)
        value.present? && earned.include?(value.downcase)
      end
    end

    # A headless email record (social.characters.*.emailRecord, 00 S8): a scenario
    # NPC with no room. A room NPC with the same id wins, so it is not treated as
    # headless (Game.scenario_npc_records drops the clashing record the same way).
    def headless_email_record?(npc_id)
      return false unless npc_id.present?
      return false unless BreakEscape::Game.headless_npc_records(@game.scenario_data).any? { |record| record['id'] == npc_id }
      # A room NPC with the same id wins and is encountered the ordinary way.
      rooms = @game.scenario_data['rooms']
      in_a_room = rooms.is_a?(Hash) && rooms.each_value.any? do |room|
        room.is_a?(Hash) && room['npcs'].is_a?(Array) && room['npcs'].any? { |n| n.is_a?(Hash) && n['id'] == npc_id }
      end
      !in_a_room
    end

    # Locate the scenario definition of an item the client wants to add.
    #
    # Matching is by id first (id, or the lock a key opens); the name is only
    # consulted for scenario items that carry no identity of their own. Two items
    # that share a name but have different ids are different items (E18).
    #
    # source_npc_id is set when the add is an NPC give. That NPC's itemsHeld is
    # searched before any container or room object, so a give is never resolved to
    # a same-named copy in a locked cabinet.
    def find_accessible_item(item_type, item_id, item_name, source_npc_id = nil)
      matches = ->(obj) { BreakEscape::ItemIdentity.addressed_by?(obj, item_type, item_id, item_name) }
      npc_location = lambda do |npc, room_id, held_item|
        { item: held_item, location: { type: 'npc', npc_id: npc['id'], room_id: room_id } }
      end

      # Priority 0: Dynamically-added items (e.g., dropped by defeated NPCs).
      # These were already security-validated by add_item_to_room! so they are always allowed.
      @game.player_state['room_states']&.each do |room_id, room_state|
        room_state['objects_added']&.each do |added_obj|
          next unless added_obj['type'] == item_type
          next unless added_obj['opens_lock'] == item_id || added_obj['key_id'] == item_id || added_obj['id'] == item_id ||
                      added_obj['name'] == item_name || added_obj['name'] == item_id ||
                      item_id.nil?
          return { item: added_obj, location: { type: 'room', room_id: room_id, added: true } }
        end
      end

      # Priority 0.5: the NPC the item is being given by, when the client says so.
      if source_npc_id.present?
        @game.scenario_data['rooms'].each do |room_id, room_data|
          room_data['npcs']&.each do |npc|
            next unless npc['id'] == source_npc_id

            npc['itemsHeld']&.each do |held_item|
              return npc_location.call(npc, room_id, held_item) if matches.call(held_item)
            end
          end
        end

        # A headless record (00 S8) gives from no room. A room NPC with the same id
        # wins, as in Game.scenario_npc_records.
        in_a_room = @game.scenario_data['rooms'].each_value.any? do |room_data|
          room_data['npcs']&.any? { |npc| npc['id'] == source_npc_id }
        end
        unless in_a_room
          headless = BreakEscape::Game.headless_npc_records(@game.scenario_data).find { |npc| npc['id'] == source_npc_id }
          headless&.dig('itemsHeld')&.each do |held_item|
            return npc_location.call(headless, nil, held_item) if matches.call(held_item)
          end
        end
      end

      # Priority 1: Items in unlocked rooms (most accessible)
      @game.scenario_data['rooms'].each do |room_id, room_data|
        if room_data['locked'] == false || @game.player_state['unlockedRooms'].include?(room_id)
          room_data['objects']&.each do |obj|
            if matches.call(obj)
              return { item: obj, location: { type: 'room', room_id: room_id } }
            end
          end
        end
      end

      # Priority 2: Items in any room (including locked ones - will validate in main method)
      @game.scenario_data['rooms'].each do |room_id, room_data|
        room_data['objects']&.each do |obj|
          if matches.call(obj)
            return { item: obj, location: { type: 'room', room_id: room_id } }
          end

          # Search the contents of room objects (one level here, as ever). A sign-in PC's contents
          # are reached only through its session (source_pc_id above), never here. Folders inside
          # a container are searched after everything at this level, in the deep pass below.
          unless BreakEscape::Game.login_pc?(obj)
            nested = find_in_nested_contents(obj, matches, [], max_level: 1)
            return nested if nested
          end

          # Search flag-station itemsHeld (flag reward items)
          if obj['type'] == 'flag-station' && obj['itemsHeld'].present?
            obj['itemsHeld'].each do |held_item|
              if matches.call(held_item)
                return { item: held_item, location: { type: 'flag_station', flag_station_id: obj['id'] || obj['name'], room_id: room_id, station: obj } }
              end
            end
          end
        end

        # Priority 3: Items held by NPCs in this room
        room_data['npcs']&.each do |npc|
          next unless npc['itemsHeld'].present?

          npc['itemsHeld'].each do |held_item|
            return npc_location.call(npc, room_id, held_item) if matches.call(held_item)
          end
        end
      end

      # An item inside a container an NPC carried, once a give or KO released the container
      # (unlock gaps build): taken as from any container, so the container must be unlocked.
      @game.released_npc_containers.each do |container|
        Array(container['contents']).each do |content|
          next unless content.is_a?(Hash)
          return { item: content, location: { type: 'container', container_id: container['id'] } } if matches.call(content)
        end
      end

      # Last: a note in a folder inside a PC folder (a locked archive on a desk PC). The location
      # names the folder it lies in, and the folders above it ride along as :ancestors so the main
      # method can ask that each one is open (fix 6 R2). Breadth-first, and only after every
      # level-1 place has been tried, so a takeable copy at depth 1 always wins (fix 7 R2). Depth is
      # the outer loop and the room objects the inner one, so a depth-2 copy under a later object
      # beats a depth-3 copy under an earlier one (fix 8 R3).
      deep_objects = @game.scenario_data['rooms'].each_value.flat_map { |room_data| Array(room_data['objects']) }
      deep_objects = deep_objects.select { |obj| obj.is_a?(Hash) && !BreakEscape::Game.login_pc?(obj) }
      depth = 2
      loop do
        deeper = false
        deep_objects.each do |obj|
          nested = find_in_nested_contents(obj, matches, [], min_level: depth, max_level: depth)
          return nested if nested

          deeper ||= nested_folders_at?(obj, depth)
        end
        break unless deeper

        depth += 1
      end

      nil
    end

    # True when a folder lies `steps` folders below the container (steps 1 = a folder directly in it),
    # so the next depth has contents to read. A sign-in PC is never entered.
    def nested_folders_at?(container, steps)
      level = [container]
      steps.times do
        level = level.flat_map do |folder|
          Array(folder['contents']).select do |content|
            content.is_a?(Hash) && content['contents'].is_a?(Array) && !BreakEscape::Game.login_pc?(content)
          end
        end
      end
      level.any?
    end

    # Breadth-first search of a container's contents: each level is read in full before the next
    # is entered, so a takeable item directly in the container always beats a copy deeper down.
    # Returns a container location for the first match: container_id is the folder the item lies
    # in; ancestors are the containers above it, the room object that started the search first.
    # Level 1 is the container's own contents; only levels min_level..max_level are matched
    # (nil max = no limit). A sign-in PC met on the way down is never entered (its contents are
    # reached only through its session).
    def find_in_nested_contents(container, matches, ancestors, min_level: 1, max_level: nil)
      level = [[container, ancestors]]
      depth = 1
      until level.empty?
        following = []
        level.each do |folder, above|
          Array(folder['contents']).each do |content|
            next unless content.is_a?(Hash)

            if depth >= min_level && matches.call(content)
              return { item: content,
                       location: { type: 'container', container_id: folder['id'] || folder['name'], ancestors: above } }
            end

            next unless content['contents'].is_a?(Array)
            next if BreakEscape::Game.login_pc?(content)

            following << [content, above + [folder]]
          end
        end
        break if max_level && depth >= max_level

        level = following
        depth += 1
      end
      nil
    end

    def find_item_in_scenario(item_type, item_id, item_name = nil)
      # First check startItemsInInventory (items the player begins with)
      @game.scenario_data['startItemsInInventory']&.each do |item|
        if item['type'] == item_type && (item['opens_lock'] == item_id || item['key_id'] == item_id || item['id'] == item_id || item['name'] == item_name || item['name'] == item_id)
          return item
        end
      end

      # Then search room objects
      @game.scenario_data['rooms'].each do |room_id, room_data|
        # Search room objects
        room_data['objects']&.each do |obj|
          if obj['type'] == item_type && (obj['opens_lock'] == item_id || obj['key_id'] == item_id || obj['id'] == item_id || obj['name'] == item_name || obj['name'] == item_id)
            return obj
          end

          # Search nested contents
          obj['contents']&.each do |content|
            if content['type'] == item_type && (content['opens_lock'] == item_id || content['key_id'] == item_id || content['id'] == item_id || content['name'] == item_name || content['name'] == item_id)
              return content
            end
          end
        end
      end
      nil
    end

    def find_item_container(item_type, item_id)
      @game.scenario_data['rooms'].each do |room_id, room_data|
        room_data['objects']&.each do |obj|
          obj['contents']&.each do |content|
            if content['type'] == item_type && (content['id'] == item_id || content['name'] == item_id)
              return { id: obj['id'] || obj['name'], locked: obj['locked'] }
            end
          end
        end
      end
      nil
    end

    def find_item_room(item_type, item_id)
      @game.scenario_data['rooms'].each do |room_id, room_data|
        room_data['objects']&.each do |obj|
          if obj['type'] == item_type && (obj['id'] == item_id || obj['name'] == item_id)
            return { id: room_id, locked: room_data['locked'] }
          end
        end
      end
      nil
    end

    def find_npc_holding_item(item_type, item_id)
      @game.scenario_data['rooms'].each do |room_id, room_data|
        room_data['npcs']&.each do |npc|
          next unless npc['itemsHeld'].present?

          # itemsHeld is array of full item objects (same structure as room objects)
          npc['itemsHeld'].each do |held_item|
            # Match by type (required) and optionally by id/name
            if held_item['type'] == item_type
              # If item_id provided, verify it matches
              if item_id.present?
                item_matches = (held_item['id'] == item_id) ||
                              (held_item['name'] == item_id) ||
                              (item_id == item_type) # Fallback if no id field
                next unless item_matches
              end

              return {
                id: npc['id'],
                npc: npc,
                item: held_item,
                type: 'npc'
              }
            end
          end
        end
      end
      nil
    end

    # A clip from the previous TTS model, tried under the current voice and then
    # under the voice the game started with.
    # Serve a voice clip. A clip with a voice FX baked in (tools/voice_fx/bake.py)
    # says so in X-Voice-FX-Baked, so the client skips that speaker's run-time FX
    # for it; clean clips (new lines, stand-ins) still get the run-time FX.
    def send_tts_clip(path)
      baked = TtsService.baked_voice_fx(path)
      response.set_header('X-Voice-FX-Baked', baked) if baked
      send_file(path, type: 'audio/mpeg', disposition: 'inline')
    end

    def legacy_tts_clip(tts_service, text, voice_configs, scenario_name)
      voice_configs.uniq.each do |config|
        path = tts_service.legacy_cached_path(text, config['name'], config['style'], config['language'],
                                              scenario_name: scenario_name)
        if path
          Rails.logger.info "[TTS] Serving previous-model clip for: #{text.truncate(60)}"
          return path
        end
      end
      nil
    end

    def find_npc_in_scenario(npc_id)
      npc = TtsLineResolver.find_npc(@game.scenario_data, npc_id)
      # S5c: an account with no person behind it answers as an id the scenario does not have.
      npc = nil if AccessIdentities.account_only?(npc)
      return npc if npc

      available_npcs = []
      @game.scenario_data['rooms']&.each do |room_id, room_data|
        room_data['npcs']&.each { |n| available_npcs << "#{n['id']} (#{room_id})" }
      end

      # Log available NPCs for debugging
      if available_npcs.any?
        Rails.logger.debug "[BreakEscape] Available NPCs: #{available_npcs.join(', ')}"
      else
        Rails.logger.warn "[BreakEscape] No NPCs found in scenario data"
      end

      nil
    end

    # The game's scenario for the /tts line checks: rooms in the template's order,
    # which the jsonb column does not keep (TtsLineResolver.in_template_order).
    # speakerRoster for GET /ink: entries for the other NPCs the host's story names. Never lets a
    # failure here stop the story loading.
    def ink_speaker_roster(host_npc)
      extractor = TtsLineExtractor.cached(tts_scenario_name, tts_scenario_data)
      ids = extractor.named_speaker_ids(host_npc['storyPath'], host_npc['id'])
      @game.speaker_roster_entries(ids, host_npc['id'])
    rescue StandardError => e
      Rails.logger.warn "[BreakEscape] speaker roster skipped for #{host_npc['id']}: #{e.class}"
      []
    end

    def tts_scenario_data
      @tts_scenario_data ||= TtsLineResolver.in_template_order(@game.scenario_data, tts_swapped? ? nil : @game.mission&.template_room_order)
    end

    # The folder name clips are cached under: the mission's, or for a swapped test game
    # the swapped scenario's (TtsService.scenario_folder checks the stored value).
    # Memoised: one answer per request, whatever the filesystem does meanwhile.
    def tts_scenario_name
      return @tts_scenario_name if defined?(@tts_scenario_name)

      @tts_scenario_name = TtsService.scenario_folder(@game.mission&.name, @game.scenario_data)
    end

    def tts_swapped?
      tts_scenario_name != @game.mission&.name
    end

    # The player name the server holds for this game: the only value a
    # player_name() line is voiced with (TtsService::PLAYER_NAME_DEFAULT says
    # why it is the client's fallback today).
    def tts_player_name
      TtsService::PLAYER_NAME_DEFAULT
    end

    # The #delivery: note the scenario's ink gives the line npc_id speaks as text,
    # chosen by the note the client sent (TtsLineExtractor#delivery_for), or nil.
    # The client's string itself never reaches the voice prompt, the key or the
    # sidecar. A note the ink doesn't give the line (a tag the server's walker
    # can't place: README_ink_best_practices.md, "Voiced lines hold only spoken words") is dropped,
    # so the line plays untagged rather than not at all.
    def ink_delivery_note(npc_id, text, client_note)
      return nil if client_note.blank?
      # Bigger than any note the client can send (deliveryFromTags caps at 200)
      return nil unless client_note.is_a?(String) && client_note.length <= 1000

      wanted = TtsService.clean_delivery(client_note)
      scenario_name = tts_scenario_name
      return nil unless wanted && scenario_name

      note = TtsLineExtractor.cached(scenario_name, tts_scenario_data).delivery_for(npc_id, text, wanted)
      Rails.logger.warn "[TTS] Delivery note not in the ink for #{npc_id}, voicing untagged: #{text.truncate(60)}" unless note
      note
    rescue StandardError => e
      Rails.logger.warn "[TTS] Delivery check failed for #{npc_id}: #{e.class}: #{e.message}"
      nil
    end

    # The compiled story for a storyPath, compiling a newer .ink first
    # (InkStoryFile, the lookup TtsLineResolver uses too)
    def resolve_and_compile_ink(story_path)
      InkStoryFile.find(story_path)
    end

    def render_error(message, status)
      render json: { error: message }, status: status
    end

    # Strong parameters for room state sync (SECURITY)
    #
    # Only identity and placement come from the client. The lock-relevant fields
    # (opens_lock, key_id, keyPins and the like) are NOT permitted: a legitimate
    # drop (NPC or player_drop) rebuilds the item from the server's own scenario
    # copy in Game#add_item_to_room!, and an unsourced add has its lock fields
    # stripped there (Game#strip_forgeable_lock_fields). Permitting them here would
    # let a tampered client forge a key for any key lock.
    def item_add_params
      params.require(:data).permit(
        :id, :type, :name, :texture, :x, :y, :takeable, :interactable,
        position: [:x, :y],
        scenarioData: [
          :type, :name, :takeable, :id, :observations, :active, :visible, :interactable
        ]
      ).to_h
    end

    def object_state_params
      # Only allow safe state changes (not 'locked' which bypasses puzzles)
      params.require(:data).require(:stateChanges).permit(
        :opened, :on, :brightness, :screen_state
      ).to_h
    end

    def npc_state_params
      # Only allow KO status, HP and visibility changes (validated further in model).
      # isVisible was sent by setNPCVisible but dropped here, so the update was rejected.
      params.require(:data).require(:stateChanges).permit(
        :isKO, :currentHP, :isVisible
      ).to_h
    end

    # ==========================================
    # Flag Reward Helpers
    # ==========================================

    def find_flag_rewards(flag_key)
      rewards = []

      # Reuse find_flag_station_for_flag so the fallback path (flags_by_vm) is handled
      # consistently and flagRewards are always resolved from the correct scenario station.
      obj = find_flag_station_for_flag(flag_key)
      return rewards unless obj

      return rewards unless obj['flagRewards']

      flag_station_id = obj['id'] || obj['name']

      # Find the room_id for this station (used by unlock_door rewards as fallback)
      room_id = nil
      @game.scenario_data['rooms']&.each do |rid, room|
        if room['objects']&.any? { |o| (o['id'] || o['name']) == flag_station_id && o['type'] == 'flag-station' }
          room_id = rid
          break
        end
      end

      # Support both hash structure (preferred) and array structure (legacy)
      if obj['flagRewards'].is_a?(Hash)
        # Hash structure: { "flag{key}": { "type": "unlock_door", ... } }
        reward_key = obj['flagRewards'].keys.find { |k| k.downcase == flag_key.downcase }
        reward = obj['flagRewards'][reward_key] if reward_key
        if reward
          rewards << reward.merge('flag_station_id' => flag_station_id, 'room_id' => reward['room_id'] || room_id)
        end
      elsif obj['flagRewards'].is_a?(Array)
        if obj['requires']
          # Flag-locked object (safe/container with lockType: 'flag' and a single requires flag).
          # All rewards apply when the lock flag matches — no index lookup needed.
          obj['flagRewards'].each do |r|
            rewards << r.merge('flag_station_id' => flag_station_id, 'room_id' => r['room_id'] || room_id)
          end
        else
          # Array structure: rewards[i] corresponds to flags[i]
          flag_index = obj['flags']&.find_index { |ref| resolve_flag_value(ref)&.downcase == flag_key.downcase }
          if flag_index && obj['flagRewards'][flag_index]
            rewards << obj['flagRewards'][flag_index].merge(
              'flag_station_id' => flag_station_id,
              'room_id' => obj['flagRewards'][flag_index]['room_id'] || room_id
            )
          end
        end
      end

      rewards
    end

    def process_flag_rewards(flag_key, rewards)
      results = []

      rewards.each do |reward|
        # Skip if already claimed
        if @game.player_state['flag_rewards_claimed']&.include?(flag_key)
          results << { type: 'skipped', reason: 'Already claimed' }
          next
        end

        # Process each reward type
        case reward['type']
        when 'give_item'
          results << process_item_reward(reward, flag_key)

        when 'unlock_door'
          results << process_door_unlock_reward(reward, flag_key)

        when 'emit_event'
          results << process_event_reward(reward, flag_key)

        when 'grant_fact'
          # S7: the server has just accepted the flag, so the fact is earned. Stamped in memory;
          # the save below writes it. The reward is forwarded as set_global is.
          @game.stamp_earned_facts!([reward['fact']], origin: { 'how' => 'flag' })
          # R1-S1: the bootstrap withholds the fact's entry until it is earned, so it rides here
          entry = @game.earned_fact_entries([reward['fact']])[reward['fact']]
          results << (entry ? reward.merge('entry' => entry) : reward)

        when 'grant_facts'
          # EQ13 (deduction plan §4.1, §5.14): in a case a flag reward may list several facts. The server's
          # stored copy is the route (no claim): each id is stamped as a grant_fact's is, a cell through
          # earn_cells! (fade check, onEarn). Only the ids now earned ride on, with their entries. A game
          # without a case keeps the old answer (`unknown`, nothing awarded; §4.10 invariant 6).
          if @game.deduction_case?
            ids = Array(reward['facts']).grep(String).uniq
            @game.stamp_earned_facts!(ids, origin: { 'how' => 'flag' })
            entries = @game.earned_fact_entries(ids)
            results << reward.merge('facts' => ids.select { |f| entries.key?(f) }, 'entries' => entries)
          else
            results << { type: 'unknown', data: reward }
          end

        when 'set_global', 'unlock_object', 'hint'
          # Client-side-only rewards — forward as-is so processRewardEvents() can handle them
          results << reward

        else
          results << { type: 'unknown', data: reward }
        end

        # R1: an optional in-world `label` the station shows instead of the
        # generic "Event triggered" / "Door unlocked: <room id>" line. Forwarded
        # rewards above already carry it.
        last = results.last
        if reward['label'].present? && last.is_a?(Hash) && !last.key?('label') && !last.key?(:label)
          results[-1] = last.merge(label: reward['label'])
        end
      end

      # Mark rewards as claimed
      @game.player_state['flag_rewards_claimed'] ||= []
      @game.player_state['flag_rewards_claimed'] << flag_key
      @game.save!

      results
    end

    def process_item_reward(reward, flag_key)
      # Find the flag-station object to pull item from its itemsHeld
      flag_station = find_flag_station_by_id(reward['flag_station_id'])

      return { type: 'error', message: 'Flag station not found' } unless flag_station

      # Get item from itemsHeld (similar to NPC item giving)
      item = flag_station['itemsHeld']&.find { |i| i['type'] == reward['item_type'] || i['name'] == reward['item_name'] }

      return { type: 'error', message: 'Item not found in flag station' } unless item

      # Add to player inventory
      @game.add_inventory_item!(item, fact_source: true)

      # The answer copy: key pins derived, requires and author notes stripped, unearned cell ids withheld
      result = { type: 'give_item', item: @game.item_for_answer(item), success: true }
      # R1-S1: entries of the facts the item earned (the bootstrap withholds them until earned)
      earned_entries = @game.earned_fact_entries(stored_item_fact_ids(item))
      result[:facts] = earned_entries unless earned_entries.empty?
      result
    end

    def process_door_unlock_reward(reward, flag_key)
      # The reward's own target wins; room_id falls back to the station's room only
      # when the reward names none (find_flag_rewards). F18: the station's room used
      # to overwrite the target, so the reward opened the wrong room.
      room_id = reward['target_room'] || reward['room_id']

      return { type: 'error', message: 'No room_id specified' } unless room_id

      # Unlock the door (same as NPC door unlock)
      @game.unlock_room!(room_id)

      { type: 'unlock_door', room_id: room_id, success: true }
    end

    def process_event_reward(reward, flag_key)
      # Emit event (NPC can listen and trigger conversations)
      event_name = reward['event_name'] || "flag_submitted:#{flag_key}"

      # Store event in player_state for client to emit
      @game.player_state['pending_events'] ||= []
      @game.player_state['pending_events'] << {
        'name' => event_name,
        'data' => { 'flag' => flag_key, 'timestamp' => Time.current.to_i }
      }
      @game.save!

      { type: 'emit_event', event_name: event_name, success: true }
    end

    # Annotate flag-station and launch-device objects in room data with `flagsAllSubmitted`,
    # derived from the server's submitted_flags list. Mutates room_data in place.
    def annotate_station_submission_status!(room_data, room_id = nil)
      submitted_list = @game.player_state['submitted_flags'] || []
      submitted = Set.new(submitted_list.map(&:downcase))
      # Submitted flags as the player typed them, keyed by lower-case value
      submitted_as_typed = submitted_list.each_with_object({}) { |f, h| h[f.downcase] ||= f }
      station_types = %w[flag-station launch-device]

      # The client copy has its flag lists stripped to a count (see
      # filter_requires_and_contents_recursive), so a station's own flags are read
      # from the unfiltered room. Keyed by station id so each annotation below
      # lists only THAT station's flags (the link panel's "Submitted Flags" showed
      # every machine's: m09 Tomb Beta listed the catalogue server's).
      raw_flags_by_station = {}
      collect = lambda do |obj|
        return unless obj.is_a?(Hash) && station_types.include?(obj['type'])
        raw_flags_by_station[(obj['id'] || obj['name']).to_s] = Array(obj['flags'])
      end
      raw_room = room_id ? @game.room_data(room_id) : nil
      if raw_room
        raw_room['objects']&.each { |obj| collect.call(obj) }
        raw_room['npcs']&.each { |npc| npc['itemsHeld']&.each { |item| collect.call(item) } }
      end

      annotate = lambda do |obj|
        return unless obj.is_a?(Hash) && station_types.include?(obj['type'])
        flags = Array(obj['flags'])
        obj['flagsAllSubmitted'] = flags.any? && flags.all? do |ref|
          resolved = resolve_flag_value(ref)&.downcase
          resolved && submitted.include?(resolved)
        end
        # Only this station's flags, in the order it lists them
        own = raw_flags_by_station[(obj['id'] || obj['name']).to_s]
        if own
          obj['submittedFlags'] = own.filter_map do |ref|
            resolved = resolve_flag_value(ref)&.downcase
            resolved && submitted_as_typed[resolved]
          end
        end
      end

      room_data['objects']&.each { |obj| annotate.call(obj) }
      room_data['npcs']&.each do |npc|
        npc['itemsHeld']&.each { |item| annotate.call(item) }
      end
    end

    def find_flag_station_by_id(flag_station_id)
      flag_station_types = %w[flag-station launch-device]
      @game.scenario_data['rooms']&.each do |_room_id, room|
        room['objects']&.each do |obj|
          return obj if (obj['id'] || obj['name']) == flag_station_id && flag_station_types.include?(obj['type'])
        end

        # Also search items held by NPCs (e.g. launch-device carried by an NPC)
        room['npcs']&.each do |npc|
          npc['itemsHeld']&.each do |item|
            return item if (item['id'] || item['name']) == flag_station_id && flag_station_types.include?(item['type'])
          end
        end
      end

      # Also search player inventory (takeable flag-stations/launch-devices end up here).
      # A forged clientAdded item typed flag-station/launch-device must never stand in for
      # a real station, even on a name match (code review R2, B1 sweep).
      @game.player_state['inventory']&.each do |item|
        next if BreakEscape::ItemIdentity.client_forged?(item)

        return item if (item['id'] || item['name']) == flag_station_id && flag_station_types.include?(item['type'])
      end

      nil
    end

    # Find the flag-station that contains the submitted flag.
    #
    # Primary: searches flag-station objects embedded in scenario rooms (exact flag match).
    #
    # Fallback: when flags live in player_state['flags_by_vm'] rather than the scenario
    # objects (happens when the ERB rendered with fallback values because the VM title in
    # flags_by_vm didn't match the identifier used in flags_for_vm()), we:
    #   1. Find which VM owns the flag.
    #   2. Look for a scenario flag-station whose acceptsVms includes that VM name.
    #   3. If no exact acceptsVms match, use the first available flag-station
    #      (unambiguous for single-station scenarios).
    #   4. Return the scenario station with 'flags' overlaid with the real values so
    #      generate_flag_identifier and find_flag_rewards both use the correct station
    #      metadata (acceptsVms, flagRewards) and the correct flag index.
    # Resolve a flag value that may be a reference ("vm_name:flag_n") or a literal.
    # Delegates to game.resolve_flag_ref for references; returns the string as-is otherwise.
    # Is the flag{N} testing alias available? Never in production — this is the
    # single gate, so keep it a plain environment check with no override.
    def test_flag_aliases_enabled?
      !Rails.env.production?
    end

    # Translate a flag{N} stand-in into the real flag value for the station being
    # submitted to. Returns [flag_key, alias_used].
    #
    # N is 1-based and indexes the station's own ordered `flags` array, so
    # flag{1} is "the first flag this station expects" — which is how the
    # walkthroughs number them. Falls back to the scenario's overall flag order
    # when the client did not say which station it is at.
    #
    # Anything that is not exactly flag{<digits>} is returned untouched, so real
    # flag values (including any genuinely named flag{...}) are unaffected.
    def resolve_test_flag_alias(flag_key, station_id)
      return [flag_key, false] unless test_flag_aliases_enabled?

      # Deliberately NOT flag{N}: SecGen flag-hint XML routinely uses flag{1},
      # flag{2}, ... as the ACTUAL flag values, so a positional reading of that
      # form would hijack real flags and silently submit the wrong one.
      # `test:flag:N` cannot collide with any real flag.
      match = flag_key.to_s.strip.match(/\Atest:flag:(\d+)\z/i)
      return [flag_key, false] unless match

      # Belt and braces: if this somehow IS a real flag value, it is itself.
      real_flags = @game.send(:extract_valid_flags_from_scenario)
      if real_flags.any? { |f| f.to_s.casecmp?(flag_key.to_s.strip) }
        return [flag_key, false]
      end

      index = match[1].to_i
      return [flag_key, false] if index < 1

      candidates = test_flag_candidates(station_id)
      real = candidates[index - 1]

      if real.blank?
        Rails.logger.warn "[BreakEscape][TestFlag] #{flag_key} has no match " \
                          "(station=#{station_id.inspect}, #{candidates.length} flag(s) available)"
        return [flag_key, false]
      end

      Rails.logger.warn "[BreakEscape][TestFlag] DEV ALIAS: #{flag_key} -> real flag " \
                        "##{index} for station=#{station_id.inspect}. Not available in production."
      [real, true]
    end

    # Ordered, resolved flag values a flag{N} alias can refer to.
    def test_flag_candidates(station_id)
      station = station_id.present? ? find_flag_station_by_id(station_id) : nil
      refs = station && station['flags'].is_a?(Array) ? station['flags'] : nil

      values =
        if refs
          refs.map { |ref| resolve_flag_value(ref) }
        else
          # No station context: fall back to every flag the scenario knows, in
          # declaration order.
          @game.send(:extract_valid_flags_from_scenario)
        end

      values.compact.reject(&:blank?)
    end

    def resolve_flag_value(ref_or_value)
      return nil unless ref_or_value.is_a?(String)
      return @game.resolve_flag_ref(ref_or_value) if ref_or_value.match?(/\A[^:]+:flag_\d+\z/)
      ref_or_value
    end

    # Check whether a flag matches a hintOnlyFlags entry on the station identified by station_id.
    # Returns the hint message string if matched, nil otherwise.
    # The owning station's name for a wrong-station refusal, or nil when the
    # player hasn't found it yet. "Found" means the room it stands in (or the
    # room of the NPC carrying it) is unlocked; a station whose room can't be
    # located is not named.
    def discovered_station_name(station)
      return nil unless station.is_a?(Hash)

      name = station['name'].presence
      return nil unless name

      station_id = station['id'] || station['name']
      @game.scenario_data['rooms']&.each do |room_id, room|
        in_room = room['objects']&.any? { |o| (o['id'] || o['name']) == station_id } ||
                  room['npcs']&.any? { |npc| npc['itemsHeld']&.any? { |i| (i['id'] || i['name']) == station_id } }
        next unless in_room

        return @game.room_unlocked?(room_id) ? name : nil
      end
      nil
    end

    def find_hint_only_message(flag_key, station_id)
      @game.scenario_data['rooms']&.each do |_room_id, room|
        room['objects']&.each do |obj|
          next unless obj['type'] == 'flag-station'
          next unless (obj['id'] || obj['name']) == station_id
          next unless obj['hintOnlyFlags'].is_a?(Hash)

          obj['hintOnlyFlags'].each do |flag_ref, hint_message|
            resolved = resolve_flag_value(flag_ref)
            return hint_message if resolved&.downcase == flag_key.downcase
          end
        end
      end
      nil
    end

    def find_flag_station_for_flag(flag_key)
      # Primary: flag-station objects, NPC-held flag devices, and flag-locked objects.
      # Flags arrays may contain references ("vm:flag_n") or literal values — resolve both.
      @game.scenario_data['rooms']&.each do |_room_id, room|
        room['objects']&.each do |obj|
          next unless obj['type'] == 'flag-station' || obj['type'] == 'launch-device'
          next unless obj['flags']&.any? { |ref| resolve_flag_value(ref)&.downcase == flag_key.downcase }

          return obj
        end

        # Also search flag-locked containers (e.g. saes with lockType: 'flag').
        # These "own" their required flag so it can't be submitted elsewhere.
        room['objects']&.each do |obj|
          next unless obj['lockType'] == 'flag' && obj['requires']
          next unless resolve_flag_value(obj['requires'])&.downcase == flag_key.downcase

          return obj
        end

        # Also search flag-station/launch-device items held by NPCs
        room['npcs']&.each do |npc|
          npc['itemsHeld']&.each do |held_item|
            next unless held_item['type'] == 'flag-station' || held_item['type'] == 'launch-device'
            next unless held_item['flags']&.any? { |ref| resolve_flag_value(ref)&.downcase == flag_key.downcase }

            return held_item
          end
        end
      end

      # Fallback: flag lives in player_state flags_by_vm (resolve_flag_value returned nil,
      # meaning scenario_data['flags'] is not populated for this game).
      # Use the flag's index in flags_by_vm to determine which station references flag_N,
      # so that multiple stations accepting the same VM are distinguished correctly.
      flags_by_vm = @game.player_state['flags_by_vm']
      return nil unless flags_by_vm.is_a?(Hash)

      flag_station_types = %w[flag-station launch-device]

      flags_by_vm.each do |vm_name, vm_flags|
        next unless vm_flags.is_a?(Array)
        flag_index = vm_flags.find_index { |f| f.downcase == flag_key.downcase }
        next unless flag_index

        # Determine the reference string this flag would appear as in a station's flags array
        flag_ref = "#{vm_name}:flag_#{flag_index + 1}"

        # Search all station-type objects (room objects + NPC itemsHeld) for one that
        # explicitly references this flag_N
        @game.scenario_data['rooms']&.each do |_room_id, room|
          room['objects']&.each do |obj|
            next unless flag_station_types.include?(obj['type'])
            next unless Array(obj['acceptsVms']).include?(vm_name)
            return obj.merge('flags' => vm_flags) if Array(obj['flags']).include?(flag_ref)
          end

          room['npcs']&.each do |npc|
            npc['itemsHeld']&.each do |item|
              next unless flag_station_types.include?(item['type'])
              next unless Array(item['acceptsVms']).include?(vm_name)
              return item.merge('flags' => vm_flags) if Array(item['flags']).include?(flag_ref)
            end
          end
        end

        # No explicit reference match — fall back to first station accepting this VM
        @game.scenario_data['rooms']&.each do |_room_id, room|
          room['objects']&.each do |obj|
            next unless obj['type'] == 'flag-station' || obj['type'] == 'launch-device'
            return obj.merge('flags' => vm_flags) if Array(obj['acceptsVms']).include?(vm_name)
          end
        end

        # No flag-station in scenario at all — minimal synthetic fallback
        return { 'acceptsVms' => [vm_name], 'flags' => vm_flags }
      end

      nil
    end

    # Generate a flag identifier in the format: {vmId}-flag{index}
    # Example: "desktop-flag1", "kali-flag2"
    #
    # This is the LEGACY, unqualified form. It numbers flags from 1 within the
    # station's own flags array, so two stations accepting the same VM collide
    # (m01's launch device and drop site both produce "shatter_server-flag1").
    # Kept as-is because it is what every cached scenario_data already holds and
    # what the client shows; see generate_flag_identifiers for the qualified form.
    def generate_flag_identifier(flag_key, flag_station)
      return nil unless flag_station

      # Find flag index in flags array (0-based); entries may be references or literals
      flag_index = flag_station['flags']&.find_index { |ref| resolve_flag_value(ref)&.downcase == flag_key.downcase }
      return nil unless flag_index

      # Get VM ID (use first VM if multiple)
      vm_id = flag_station['acceptsVms']&.first
      return nil unless vm_id

      # Generate identifier: "desktop-flag1" (1-indexed for display)
      "#{vm_id}-flag#{flag_index + 1}"
    end

    # The candidate identifiers a submission at this station can satisfy, most
    # specific first:
    #
    #   "flag_station_dropsite:hospital_backup_server-flag1"  station-qualified
    #   "hospital_backup_server-flag1"                        legacy, unqualified
    #
    # A submit_flags task matches on EITHER. A qualified target can only be
    # produced by its own station, so a scenario that opts in gets strict
    # station binding; one that does not opt in behaves exactly as before.
    #
    # station_key is the station id, falling back to its name when it has no id
    # (m01's ENTROPY Launch Device is name-only).
    def generate_flag_identifiers(flag_key, flag_station)
      legacy = generate_flag_identifier(flag_key, flag_station)
      return [] unless legacy

      station_key = flag_station['id'].presence || flag_station['name'].presence
      station_key ? ["#{station_key}:#{legacy}", legacy] : [legacy]
    end

    # Get current player's preference record
    def current_player_preference
      if current_player.respond_to?(:break_escape_preference)
        current_player.break_escape_preference
      elsif current_player.respond_to?(:preference)
        # Reload association to ensure fresh data
        current_player.reload.preference
      end
    end

    # Create default preference for player
    def create_default_preference
      if current_player.respond_to?(:ensure_break_escape_preference!)
        current_player.ensure_break_escape_preference!
        current_player.break_escape_preference
      elsif current_player.respond_to?(:ensure_preference!)
        current_player.ensure_preference!
        current_player.preference
      else
        # Fallback: find-or-create so repeated calls and race conditions are safe
        begin
          PlayerPreference.find_or_create_by!(player: current_player)
        rescue ActiveRecord::RecordNotUnique
          PlayerPreference.find_by!(player: current_player)
        end
      end
    end
  end
end
