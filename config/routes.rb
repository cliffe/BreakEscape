BreakEscape::Engine.routes.draw do
  # Static files - caught by routes and served by lightweight controller
  # This ensures files are served from the engine's public directory
  # Constraint { path: /.*/ } ensures we capture the full path including filename with extension
  get '/css/*path',    to: 'static_files#serve', constraints: { path: /.*/ }
  get '/js/*path',     to: 'static_files#serve', constraints: { path: /.*/ }
  get '/assets/*path', to: 'static_files#serve', constraints: { path: /.*/ }
  get '/stylesheets/*path', to: 'static_files#serve', constraints: { path: /.*/ }
  get '/:filename.html', to: 'static_files#serve', constraints: { filename: /test-.*|index/ }

  # Mission selection
  resources :missions, only: [:index, :show]

  # Player configuration
  get 'configuration', to: 'player_preferences#show', as: :configuration
  patch 'configuration', to: 'player_preferences#update'

  # Game management
  resources :games, only: [:new, :show, :create] do
    member do
      # Scenario and NPC data
      get 'scenario'          # Returns the bootstrap scenario: rooms stripped to navigation fields, plus characterSprites
      get 'scenario_map'      # Returns minimal layout metadata for navigation
      get 'ink'               # Returns NPC script (JIT compiled)
      post 'tts'              # Generate TTS audio for NPC dialogue
      get 'room/:room_id', to: 'games#room', as: 'room'            # Returns room data for lazy-loading
      get 'container/:container_id', to: 'games#container'  # Returns locked container contents

      # Game state and actions
      post 'reset'        # Reset game to initial state
      post 'new_session'  # Create a new game for the same mission
      put 'sync_state'    # Periodic state sync
      post 'update_room'  # Update dynamic room state (items, NPCs, object states)
      post 'unlock'       # Validate unlock attempt
      post 'inventory'    # Update inventory

      # Access model: sign-in PCs and card copies (docs/achitechture/ACCESS_MODEL_PLAN.md section 6)
      get  'mfa/device',     to: 'games#mfa_device', as: 'mfa_device'   # What a held code device shows (S8a)
      post 'mfa/verify',     to: 'games#mfa_verify', as: 'mfa_verify'   # The code for a pending second step (S8a)
      post 'mfa/prompt',     to: 'games#mfa_prompt', as: 'mfa_prompt'   # Ask the owner to approve a push (S8a)
      get  'mfa/phone',      to: 'games#mfa_phone', as: 'mfa_phone'     # Requests waiting on a held phone (S8a)
      post 'mfa/approve',    to: 'games#mfa_approve', as: 'mfa_approve' # Approve or deny from a held phone (S8a)
      post 'deduction/fact', to: 'games#deduction_fact', as: 'deduction_fact' # Earn a deduction cell (P10-S1, deduction plan §5.14)
      post 'deduction/ask', to: 'games#deduction_ask', as: 'deduction_ask' # Ask one person about another on a topic (clue rules, plan B 3.2)
      post 'deduction/breakin', to: 'games#deduction_breakin', as: 'deduction_breakin' # Search a suspect's bag, locker or PC on a topic (clue rules, plan B 3.3)
      post 'deduction/log_pick', to: 'games#deduction_log_pick', as: 'deduction_log_pick' # Open one person's row of a location log (clue rules v63, section 1)
      post 'deduction/records_pick', to: 'games#deduction_records_pick', as: 'deduction_records_pick' # Copy one guest record at a staff desk (H7b R1)
      post 'deduction/verdict', to: 'games#deduction_verdict', as: 'deduction_verdict' # Record a verdict (P10-S2, §5.14)
      post 'deduction/close', to: 'games#deduction_close', as: 'deduction_close'       # Close the case (P10-S2, §5.14)
      post 'deduction/retry', to: 'games#deduction_retry', as: 'deduction_retry'       # Retry or decline (P10-S2, §5.14)
      post 'deduction/favour', to: 'games#deduction_favour', as: 'deduction_favour'    # A suspect's favour (P10-S2, §5.14)
      post 'deduction/moment', to: 'games#deduction_moment', as: 'deduction_moment'  # Influence: a moment or lapse in conversation
      post 'deduction/favour_ask', to: 'games#deduction_favour_ask', as: 'deduction_favour_ask'  # Influence: a favour is asked
      post 'deduction/quest_ask', to: 'games#deduction_quest_ask', as: 'deduction_quest_ask' # A relic quest's request (relic quests)
      post 'deduction/quest', to: 'games#deduction_quest', as: 'deduction_quest'      # A personal quest's hand-in (PQ S4)
      post 'deduction/accuse', to: 'games#deduction_accuse', as: 'deduction_accuse'    # Accuse a member to their face (PQ S5)
      post 'deduction/settle', to: 'games#deduction_settle', as: 'deduction_settle'    # Settle a fight's outcome (PQ S5)
      post 'deduction/shot', to: 'games#deduction_shot', as: 'deduction_shot'          # One revolver round (EH1, T4 4.4)
      post 'deduction/go_below', to: 'games#deduction_go_below', as: 'deduction_go_below' # Go below: the finale stamp (PQ S5)
      post 'deduction/report_in', to: 'games#deduction_report_in', as: 'deduction_report_in' # Report in: the player's opt-in (PQ S7a)
      post 'deduction/rite', to: 'games#deduction_rite', as: 'deduction_rite' # The rite screen's tide causes (PQ S6c, read-only)
      post 'deduction/quest_steps', to: 'games#deduction_quest_steps', as: 'deduction_quest_steps' # Step ticks for the casebook's Quests page (PQ S6b, read-only)
      post 'deduction/reach', to: 'games#deduction_reach', as: 'deduction_reach' # Quiet cells for the casebook (EH1, read-only)
      post 'deduction/finish', to: 'games#deduction_finish', as: 'deduction_finish'    # The debrief's Finish (P10-S3, §5.14)
      get  'role', to: 'games#role_page', as: 'role_page'     # EH1: "What do you bring?" (read-only once chosen)
      post 'role', to: 'games#choose_role', as: 'choose_role' # EH1: pick the game's role, once, before any progress
      get  'difficulty', to: 'games#difficulty_page', as: 'difficulty_page'      # EH start screens: Easy, Normal, Tough
      post 'difficulty', to: 'games#choose_difficulty', as: 'choose_difficulty' # EH start screens: save it, before any progress
      get  'writable_cards', to: 'games#writable_cards', as: 'writable_cards' # EH1: the blank card's member list
      post 'writable_cards', to: 'games#make_writable_card', as: 'make_writable_card' # EH1: write or print a member's card
      get  'technique_deductions', to: 'games#technique_deductions', as: 'technique_deductions' # EH1: open questions
      post 'technique_deduction', to: 'games#answer_technique_deduction', as: 'answer_technique_deduction' # EH1: answer one
      get  'technique_hints', to: 'games#technique_hints', as: 'technique_hints' # EH1: the "Show techniques that fit" switch
      post 'technique_hints', to: 'games#set_technique_hints', as: 'set_technique_hints' # EH1: set it
      post 'doom/add',  to: 'games#doom_add',  as: 'doom_add'   # Apply a doom source (doom bar, design §3.6)
      post 'doom/tick', to: 'games#doom_tick', as: 'doom_tick'  # Drift tick on the narrow row (design §3.3)
      post 'mythos/hint', to: 'games#mythos_hint', as: 'mythos_hint' # Mythos hint on a locked door or object (MythosHints)
      post 'mythos/clue', to: 'games#mythos_clue', as: 'mythos_clue' # Mythos people run: a case post read as hearsay (MythosClues)
      post 'mythos/read', to: 'games#mythos_read', as: 'mythos_read' # Mythos reads mail it broke into (MythosReads)
      # S8b unit 13: helpdesk recovery
      post 'helpdesk/request', to: 'games#helpdesk_request', as: 'helpdesk_request' # A desk resets a password or second step (S8b)
      post 'login'           # Sign in at a sign-in PC (password, or claim the owner's open session)
      post 'logout'          # End the session at a sign-in PC
      post 'lock_session'    # Lock a held session (UI slice 6): stays held, needs the password again
      get 'login_accounts'   # Account tiles for a sign-in PC's loginPicker
      post 'clone_card'      # Record a card copy the card copier saved
      post 'pin_dust'        # Dust a PIN pad with the fingerprint kit: the PIN's distinct digits, once per lock
      post 'wear'            # Put a held wearable item on or take it off (docs/achitechture/WEARABLE_BUILD_LOG.md)
      post 'dispense'        # Take a coffee, a glass of water or fridge food from a dispenser (DispenserUse)
      post 'npc_frustration' # Slice 9.2: an NPC's failed and met uses (ACCESS_MODEL_SLICE_9_2_PLAN.md 9.1)
      post 'npc_workaround'  # Slice 9.2: a workaround performed or dropped (plan 6)
      post 'feed_post'       # Slice 9.2 C: an NPC's next social media post (plan 8.3)
      post 'friendface_phone' # q35: open a Friendface phone the player holds

      # Networks (docs/achitechture/ACCESS_MODEL_SLICE_9_3_PLAN.md section 5)
      get  'network',         to: 'games#network',         as: 'network'          # The view for each held foothold
      post 'network/plant',   to: 'games#network_plant',   as: 'network_plant'    # Plant a rogue device in a jack
      post 'network/unplug',  to: 'games#network_unplug',  as: 'network_unplug'   # Take it back
      post 'network/implant', to: 'games#network_implant', as: 'network_implant' # Foothold from a device in a PC (9.3b I)
      post 'network/join',    to: 'games#network_join',    as: 'network_join'     # Join an in-game Wi-Fi network (slice 9.3b W)
      post 'network/scan',    to: 'games#network_scan',    as: 'network_scan'     # Sweep a network or scan a host (ops core S1)
      post 'network/check',   to: 'games#network_check',   as: 'network_check'    # Check a scanned service for findings (ops core S2)
      post 'network/confirm', to: 'games#network_confirm', as: 'network_confirm'  # Confirm a finding (ops core S2)
      post 'network/technique', to: 'games#network_technique', as: 'network_technique' # Use a technique card on a finding (ops core S3)
      post 'network/look', to: 'games#network_look', as: 'network_look' # Look round a PC from a session there (H7b L1)

      # Objectives system
      get 'objectives'                                      # Get current objective state
      get 'capture_secrets'   # SE: authored secret for each earned credential capture (stripped from the bootstrap)
      get 'captured_passwords' # The Captured passwords list for a Wi-Fi, sign-in, password or PIN screen, and its hint (read-only)
      post 'log_read'         # Personal quests (slice 2): records a served log source in logsRead, after repeating log_rows' checks
      post 'log_row'          # Ops log event rows (PLAN_V): writes one authored eventRow of a declared source, once
      get 'log_rows'          # Ops log reader (OPS_LOG_ROWS_PLAN.md section 6): the rows of an ops_log_terminal's source
      get 'osint_texts'       # Clue rules: the dealt text of postTexts posts, for a reached osint workstation (stripped from the bootstrap)
      get 'found_mail'        # SE: seeded mail of a found account, served once the account is found (stripped from the bootstrap)
      get 'keyring'           # Credential keyring (CREDENTIAL_KEYRING_PLAN.md K1): the player's earned credentials, computed server-side
      post 'crack', to: 'games#crack', as: 'crack' # Offline cracking of a hash record (ops S7): one run, the server decides
      post 'harvest_credentials', to: 'games#harvest_credentials', as: 'harvest_credentials' # Collect a sign-in PC's cached accounts (ops S5b): an admin session decides
      post 'se/landing_page', to: 'games#se_landing_page', as: 'se_landing_page' # SE: record a landing-page build server-side (phish evidence plan, Route 1)
      post 'se/phish_send',   to: 'games#se_phish_send',   as: 'se_phish_send'   # SE: record a phish send server-side (phish evidence plan, Route 2)
      post 'se/lure_send',    to: 'games#se_lure_send',    as: 'se_lure_send'    # SE: a server-judged lure send (LURE_JUDGE_PORT, LJ-B)
      post 'objectives/tasks/:task_id', to: 'games#complete_task', as: 'complete_task'
      post 'objectives/tasks/:task_id/skip', to: 'games#skip_task', as: 'skip_task'  # Story closed a task off: shown skipped, not counted
      put 'objectives/tasks/:task_id', to: 'games#update_task_progress', as: 'update_task_progress'
      post 'objectives/unlock', to: 'games#unlock_objective', as: 'unlock_objective'  # Persist an ink/eventMapping aim or task unlock

      post 'conclude', to: 'games#conclude_mission'  # Client reports the story ended; server gates on concludeRequires
      get 'end_choices'       # endChoices: Play again / Next mission after the credits, only once the run has concluded
      get 'case_outcome'      # topicClues.score: the end-of-case list and score, only once the run has concluded

      # VM/Flag integration
      post 'flags', to: 'games#submit_flag'  # Submit CTF flag for validation

      # Hacktivity VM panel endpoints (vm_set_panel body added in Phase 4.4.3)
      get 'vm_panel'
      get 'vm_set_panel'
      # Called by the vm-launcher minigame when it opens in Hacktivity mode, to set the
      # reached VM's console to its default (attack VMs on, "*server*" targets stay locked).
      post 'unlock_vm_console'

      # Play companion (lib/break_escape/companion.rb): drawn only in development with
      # BREAK_ESCAPE_COMPANION=1; the controller then answers 404 to anyone but the owner.
      if BreakEscape::Companion.routes_enabled?
        post 'companion/feedback', to: 'companion#feedback', as: 'companion_feedback'
        get  'companion/status',   to: 'companion#status',   as: 'companion_status'
        get  'companion/claim',    to: 'companion#claim',    as: 'companion_claim'
        post 'companion/say',      to: 'companion#say',      as: 'companion_say'
        get  'companion/outbox',   to: 'companion#outbox',   as: 'companion_outbox'
        post 'companion/beat',     to: 'companion#beat',     as: 'companion_beat'
        post 'companion/setting',  to: 'companion#setting',  as: 'companion_setting'
        post 'companion/control',  to: 'companion#control',  as: 'companion_control'
      end
    end
  end

  root to: 'missions#index'
end
