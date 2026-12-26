# frozen_string_literal: true

# Social lints for the awareness episodes (Phase 7, P7-D): the shell around an episode, per
# 11_awareness_product_episodes.md S5.1 and S5.2 (N16 validator half, N3 and N9 lints) and
# PHASE7_PACKETS.md S2.1. The block is `social.awarenessEpisode`; its shape is the
# `socialAwarenessEpisode` definition in scenario-schema.json. The kiosk's `{ episodeId }` is in
# minigame-data-schemas.json.
#
# Three kinds of shell share the block:
#   full       stages brief, osint, write, flip, defend, debrief
#   defendOnly stages brief, defend, debrief; the id ends in `_defend`; the attack block is not read
#   check      stages ["check"] and defend.stage "pre" or "post" (the spot-the-phish pair, S5.2)
#   brief      stages ["brief"] only (ENG-10, the core_00 first-play brief): no attack, no defend set,
#              a doneGlobal the objective concludes on
#
# The triage set's own rules (message shapes, tells, scoring) stay in triage.rb. This file lints
# what binds the set to the episode: ids, counts, the done global, the host NPC and the carry-over.
require_relative '../../lib/break_escape/scenario_schema' unless defined?(BreakEscape::ScenarioSchema)
require_relative '../../lib/break_escape/author_notes' unless defined?(BreakEscape::AuthorNotes)
require_relative '../../lib/break_escape/wearable_model' unless defined?(BreakEscape::WearableModel)

module ValidateSocial
  module Awareness
    STAGES = %w[brief osint build write flip defend debrief check mfa mistake guess play].freeze
    STAGES_BY_VARIANT = {
      'full' => %w[brief osint write flip defend debrief],
      'defendOnly' => %w[brief defend debrief],
      'brief' => %w[brief]
    }.freeze
    # Wave 3 (E3): the push-stream beat, an unscored attack demonstration. It sits straight after
    # `write` or straight after `flip`, never in a defendOnly or check shell.
    MFA_AFTER = %w[write flip].freeze
    # E5: the landing-page builder, straight after `osint` and before `write`. It needs
    # attack.landingPageId and is never in a defendOnly or check shell.
    BUILD_AFTER = 'osint'
    # ENG-04 (E11, E15, E16, E19, E20): a consequence-flip episode. No attacker and no target: the
    # learner makes everyday choices in a sandbox (`mistake`, with awarenessEpisode.mistake), then the
    # flip runs as a montage (flip.mode "montage"). No `osint`, `build`, `write`, `mfa` or `guess`.
    MISTAKE_ORDER = %w[brief mistake flip defend debrief].freeze
    # ENG-02 (E9, and E18 through ENG-02b): the attack half ends in the password guesser, with no `write`.
    # `guess` sits after `osint` and before `flip`.
    GUESS_ORDER = %w[brief osint guess flip defend debrief].freeze
    # The shared `play` stage (caepfix: ca08, ca11, ca16, ca17): a registered scene the learner plays as the
    # attacker. Before the flip it feeds the flip (landedGlobal); after the flip (ca16) it is a coda.
    # It is not an attack-artefact stage, so an episode whose only attack stage is `play` needs no attack block.
    PLAY_ORDER = %w[brief play flip defend debrief].freeze
    PLAY_AFTER_FLIP_ORDER = %w[brief mistake flip play defend debrief].freeze
    # The test scene stays registered in production; only test_* scenarios may name it.
    PLAY_TEST_SCENE = 'play-stage-test'
    REPLY_BOARD_SCENE = 'reply-board'
    PLAY_SCENE_INDEX = File.expand_path('../../public/break_escape/js/minigames/index.js', __dir__)
    # The stages that make something the attack half's checks read (the attack block).
    ATTACK_ARTEFACT_STAGES = %w[osint build write mfa guess].freeze
    FLIP_MODES = %w[montage].freeze
    CHECK_STAGES = %w[pre post].freeze
    EPISODE_MESSAGES = (4..8) # 4 since the E3 timing trim (TIMING_TRIM_PLAN Cut D)
    CHECK_MESSAGES = 10
    REPLY_DELAY = (5..8)
    PRE_NAMES = %w[triage_pre_percent triage_pre_reportRate triage_pre_complete].freeze
    PRE_COMPLETED = 'pre_check_completed'

    def self.check(ctx)
      return [] unless ctx.social.is_a?(Hash)

      ep = ctx.social['awarenessEpisode']
      kiosks = kiosk_objects(ctx)
      return orphan_kiosk(kiosks) if ep.nil?
      return [err('social.awarenessEpisode must be an object')] unless ep.is_a?(Hash)

      issues = []
      id = ep['id']
      if Mail.blank?(id)
        return [err('social.awarenessEpisode.id is empty or missing; the kiosk, the state global and the done global are all named from it')]
      end

      issues.concat(kiosk_checks(kiosks, id))
      issues.concat(stage_checks(ep))
      issues.concat(kit_free_checks(ctx, ep))
      issues.concat(id_suffix_checks(ep))
      issues.concat(attack_checks(ctx, ep)) if full?(ep) && attack_artefact_stage?(ep)
      issues.concat(mistake_checks(ep))
      issues.concat(world_beat_checks(ctx, ep))
      issues.concat(play_checks(ctx, ep))
      issues.concat(practice_checks(ctx, ep))
      issues.concat(guess_checks(ctx, ep))
      issues.concat(string_checks(ctx, ep))
      issues.concat(text_budget_checks(ctx, ep))
      issues.concat(end_after_checks(ctx, ep)) if ep.key?('endAfter')
      issues.concat(flip_aftermath_checks(ep)) if ep.key?('flipAftermath')
      issues.concat(flip_haul_checks(ctx, ep)) if ep.key?('flipHaul')
      issues.concat(step_label_checks(ep)) if ep.key?('stepLabels')
      issues.concat(done_global_checks(ctx, ep))
      issues.concat(settings_checks(ctx, ep))
      issues.concat(mfa_checks(ep))
      issues.concat(sort_drill_checks(ep)) if ep.key?('sortDrill')
      if brief?(ep)
        # ENG-10: a brief-only episode has no defend set, so the whole defend-set group is skipped
        # (defend_set, set_checks, call_checks, result_global_checks, player_sent_auth_checks and the
        # set's done global). Its own lints: no defend/attack block, and the doneGlobal.
        issues.concat(brief_checks(ctx, ep))
        issues.concat(state_global_checks(ctx, id))
        return issues
      end
      issues.concat(concern_form_checks(ep, ctx)) if ep.key?('concernForm')
      issues.concat(privacy_panel_checks(ctx, ep)) if ep.key?('privacyPanel')
      issues.concat(world_checks(ctx, ep)) if ep.key?('world')
      issues.concat(assistant_checks(ctx, ep))
      set = defend_set(ctx, ep, issues)
      done = nil
      if set
        issues.concat(set_checks(ep, set))
        issues.concat(global_token_checks(ctx, set))
        issues.concat(call_checks(ctx, ep, set))
        done = done_global(ep, set)
        issues.concat(result_global_checks(ctx, ep, set))
        issues.concat(player_sent_auth_checks(ctx, ep, set)) if full?(ep)
        issues.concat(desk_mode_checks(ctx, ep, set))
      end
      issues.concat(conclusion_checks(ctx, ep, done)) if done
      issues.concat(state_global_checks(ctx, id))
      issues.concat(check_mission_checks(ctx, ep, set)) if check_mission?(ep) && set
      issues.concat(carry_over_checks(ctx, ep, set)) if check_mission?(ep) && set
      issues
    end

    # ---- helpers ---------------------------------------------------------------

    # The scene configs (sortDrill, concernForm, privacyPanel, assistant, guess) are linted from two
    # places: an awareness episode and a social.exercises entry or an exercise-station's inline
    # config (validate_social/exercises.rb). `with_scope` swaps the message prefix for the second.
    def self.scope
      Thread.current[:awareness_lint_scope]
    end

    def self.with_scope(prefix)
      before = Thread.current[:awareness_lint_scope]
      Thread.current[:awareness_lint_scope] = prefix
      yield
    ensure
      Thread.current[:awareness_lint_scope] = before
    end

    def self.err(msg)
      Mail.err("#{scope || 'awarenessEpisode'}: #{msg}")
    end

    def self.warn_(msg)
      Mail.warn_("#{scope || 'awarenessEpisode'}: #{msg}")
    end

    def self.check_mission?(ep)
      defend = ep['defend']
      (defend.is_a?(Hash) && CHECK_STAGES.include?(defend['stage'])) || ep['stages'] == ['check']
    end

    # ENG-10: the brief-only episode (variant "brief", stages ["brief"]).
    def self.brief?(ep)
      ep['variant'] == 'brief' && !check_mission?(ep)
    end

    def self.full?(ep)
      ep['variant'] == 'full' && !check_mission?(ep)
    end

    # Whether the stage list has an attack-artefact stage (osint, build, write, mfa, guess). A
    # consequence episode (ENG-04) has none, so it has no attack block to lint. With no usable stage
    # list the stage lint reports it and the attack block is linted as before.
    def self.attack_artefact_stage?(ep)
      stages = ep['stages']
      return true unless stages.is_a?(Array)

      stages.any? { |s| ATTACK_ARTEFACT_STAGES.include?(s) }
    end

    def self.kiosk_objects(ctx)
      list = []
      Mail.each_object(ctx.json) { |obj, path| list << [obj, path] if obj['type'] == 'kiosk' }
      list
    end

    def self.orphan_kiosk(kiosks)
      kiosks.map do |_, path|
        err("'#{path}' is a kiosk but social.awarenessEpisode is missing; the episode runner would find no episode to start")
      end
    end

    # ---- the kiosk -------------------------------------------------------------

    def self.kiosk_checks(kiosks, id)
      return [err("no kiosk object; the learner has nothing to open the episode '#{id}' with")] if kiosks.empty?

      issues = []
      if kiosks.length > 1
        issues << err("#{kiosks.length} kiosk objects (#{kiosks.map { |_, p| p }.join(', ')}); a shell has exactly one, " \
                      'so a second one could start a second runner on the same state')
      end
      kiosks.each do |obj, path|
        md = obj['minigameData']
        eid = md.is_a?(Hash) ? md['episodeId'] : nil
        if eid != id
          issues << err("'#{path}' kiosk minigameData.episodeId is #{eid.inspect} but social.awarenessEpisode.id is '#{id}'; " \
                        'the runner shows an alert and does not start when the two differ')
        end
      end
      issues
    end

    # ---- office kit: check and annual shells carry none --------------------------

    KIT_KEYS = %w[officePresets npcThoughts stepAway stepAways].freeze
    ANNUAL_ID = /(^|_)annual(_|$)/.freeze
    KIT_NAME = /(?<![A-Za-z0-9])kit_[A-Za-z0-9]/.freeze

    # LIVING_OFFICE_PLAN.md 12: the office kit never reaches a check shell (stages ["check"]) or the
    # annual shell, because their scores are compared across learners and over time. A kit_ name
    # (as a key or inside any string), officePresets, npcThoughts or stepAway anywhere in the
    # scenario is an error there.
    def self.kit_free_checks(ctx, ep)
      kind = if check_mission?(ep) then 'a check shell'
      elsif ep['id'].to_s.match?(ANNUAL_ID) then 'the annual shell'
      end
      return [] unless kind

      found = []
      kit_walk(ctx.json, '', found)
      found.uniq.map do |what, path|
        err("#{path} carries #{what}, which #{kind} must not have: the office kit is never added to check or annual shells")
      end
    end

    def self.kit_walk(node, path, found)
      case node
      when Hash
        node.each do |k, v|
          here = path.empty? ? k.to_s : "#{path}.#{k}"
          found << ["the key '#{k}'", here] if KIT_KEYS.include?(k.to_s)
          found << ["the kit_ name '#{k}'", here] if k.to_s.match?(KIT_NAME)
          kit_walk(v, here, found)
        end
      when Array
        node.each_with_index { |v, i| kit_walk(v, "#{path}[#{i}]", found) }
      when String
        found << ["a kit_ name (#{node[KIT_NAME] && node[/kit_[A-Za-z0-9_]*/]})", path] if node.match?(KIT_NAME)
      end
    end

    # ---- stages and ids ----------------------------------------------------------

    def self.stage_checks(ep)
      stages = ep['stages']
      unless stages.is_a?(Array) && !stages.empty?
        return [err('stages is missing or empty')]
      end

      issues = []
      stages.each do |s|
        issues << err("stages lists '#{s}', which is not one of #{STAGES.join(', ')}") unless STAGES.include?(s)
      end
      if check_mission?(ep)
        issues << err("a check mission (defend.stage pre or post) has stages #{stages.inspect}; it must be [\"check\"]") unless stages == ['check']
        stage = ep.dig('defend', 'stage')
        issues << err("stages is [\"check\"] but defend.stage is #{stage.inspect}; a check names its stage, pre or post") unless CHECK_STAGES.include?(stage)
      elsif STAGES_BY_VARIANT.key?(ep['variant'])
        want = STAGES_BY_VARIANT[ep['variant']]
        unless stage_orders(ep['variant'], want).include?(stages)
          extra = ep['variant'] == 'full' ? " (or the same with 'build' straight after 'osint', and/or 'mfa' straight after 'write' or straight after 'flip'; or a consequence episode, #{MISTAKE_ORDER.inspect}; or a password-guessing episode, #{GUESS_ORDER.inspect}; or a play episode, #{PLAY_ORDER.inspect} or #{PLAY_AFTER_FLIP_ORDER.inspect})" : ''
          issues << err("variant '#{ep['variant']}' has stages #{stages.inspect}; it must be #{want.inspect}#{extra}")
        end
      elsif !ep.key?('variant')
        issues << err("variant is missing; it is full, defendOnly or brief (only a check mission, stages [\"check\"], may leave it out)")
      else
        issues << err("variant '#{ep['variant']}' must be full, defendOnly or brief")
      end
      issues
    end

    # The stage lists a variant may author: its own order, and for a full episode that order with
    # `build` inserted after `osint` and/or `mfa` inserted after `write` or after `flip`, and the
    # same order with `osint` dropped (E13: a mail-write attack that needs no recon, giving
    # `brief write flip defend debrief`; `build` applies only to the osint base, as it inserts
    # after `osint`).
    def self.stage_orders(variant, want)
      return [want] unless variant == 'full'

      without_osint = want.reject { |s| s == 'osint' }
      bases = [want, want.dup.insert(want.index(BUILD_AFTER) + 1, 'build')]
      bases << without_osint unless without_osint == want
      bases.flat_map do |base|
        [base] + MFA_AFTER.map do |after|
          i = base.index(after)
          base[0..i] + ['mfa'] + base[(i + 1)..]
        end
      end + [MISTAKE_ORDER, GUESS_ORDER, PLAY_ORDER, PLAY_AFTER_FLIP_ORDER]
    end

    # The one full episode whose id keeps the `_defend` suffix: ca17 gained an attacker half (the shared
    # `play` stage) but kept its id so saved state and result globals survive. A named exception, not a rule.
    FULL_DEFEND_ID_EXCEPTIONS = %w[e17_acceptable_use_defend].freeze

    def self.id_suffix_checks(ep)
      id = ep['id']
      if ep['variant'] == 'defendOnly' && !id.end_with?('_defend')
        [err("a defendOnly episode's id '#{id}' must end in '_defend' (the full episode's id plus the suffix), so the two never share state")]
      elsif ep['variant'] == 'full' && id.end_with?('_defend') && !check_mission?(ep) && !FULL_DEFEND_ID_EXCEPTIONS.include?(id)
        [err("the full episode's id '#{id}' ends in '_defend', which is the defendOnly suffix")]
      else
        []
      end
    end

    # ---- the attack block (full episodes) ----------------------------------------

    def self.attack_checks(ctx, ep)
      atk = ep['attack']
      return [err('a full episode needs an attack block (target, siteIds, accountIds)')] unless atk.is_a?(Hash)

      issues = []
      # A call attack (E3) places a pretext call, not a mail send: no mail account, no send cap.
      by_call = atk.key?('callId')
      # ENG-02: an episode with no `write` stage (the guesser is the attack artefact) sends no mail, so
      # it needs no mail account, no send cap and no mail target, exactly as a call attack does not.
      no_mail = by_call || !Array(ep['stages']).include?('write')
      unless no_mail
        issues << err("attack.maxMessages is #{atk['maxMessages'].inspect}; it must be 1 (one send, then the flip)") unless atk['maxMessages'] == 1
      end
      # Unscored always: the attack beat is a demonstration or a checklist (E7's cloned-voice script
      # is modelled as an unscored mail write). Nothing here reads a mail score, so an unscored
      # attack needs no relaxation.
      issues << err("attack.scored is #{atk['scored'].inspect}; it must be false (the write stage is never scored)") unless atk['scored'] == false
      issues.concat(call_and_page_checks(ctx, ep, atk))

      target = atk['target']
      targets = Mail.hash_list(ctx.social['phishTargets'])
      found = targets.find { |t| t['id'] == target }
      if no_mail && !atk.key?('target')
        found = nil
      elsif Mail.blank?(target) || found.nil?
        issues << err("attack.target '#{target}' is not a social.phishTargets id")
      else
        delay = found['emailReplyDelay']
        unless delay.is_a?(Numeric) && REPLY_DELAY.cover?(delay)
          issues << warn_("target '#{target}' emailReplyDelay is #{delay.inspect}; an episode wants #{REPLY_DELAY.first} to #{REPLY_DELAY.last} seconds " \
                          '(the default is 20, too long to wait in an episode of about 15 minutes)')
        end
      end

      site_ids = Array(ctx.social.dig('osint', 'sites')).filter_map { |s| s['id'] if s.is_a?(Hash) }
      Array(atk['siteIds']).each do |sid|
        issues << err("attack.siteIds '#{sid}' is not a social.osint.sites id") unless site_ids.include?(sid)
      end
      # siteIds feed the OSINT stage; an osint-optional mail-write attack (E13: no recon, so
      # 'osint' is not in stages) legitimately has none. Require them only when osint runs.
      if Array(ep['stages']).include?('osint') && Array(atk['siteIds']).empty?
        issues << err('attack.siteIds is empty; the OSINT stage would show nothing')
      end

      account_ids = Mail.hash_list(ctx.social.dig('mailClient', 'accounts')).filter_map { |a| a['id'] }
      Array(atk['accountIds']).each do |aid|
        issues << err("attack.accountIds '#{aid}' is not a social.mailClient.accounts id") unless account_ids.include?(aid)
      end
      issues << err('attack.accountIds is empty; the mail client would open with no account') if Array(atk['accountIds']).empty? && !no_mail
      if atk.key?('defaultAccount') && !Array(atk['accountIds']).include?(atk['defaultAccount'])
        issues << err("attack.defaultAccount '#{atk['defaultAccount']}' is not in attack.accountIds")
      end
      issues
    end

    # attack.callId (a call attack) and attack.landingPageId with the `build` stage (a page attack).
    def self.call_and_page_checks(ctx, ep, atk)
      issues = []
      stages = Array(ep['stages'])
      if atk.key?('callId')
        call_id = atk['callId']
        ids = Mail.hash_list(ctx.social['pretextNpcs']).filter_map { |n| n['callId'] }
        if Mail.blank?(call_id) || !ids.include?(call_id)
          issues << err("attack.callId '#{call_id}' is not a callId in social.pretextNpcs")
        end
      end

      # ca03 Part C: attack.callMode "openBook" skips the prep card and needs a call to ring.
      if atk.key?('callMode')
        if atk['callMode'] != 'openBook'
          issues << err("attack.callMode '#{atk['callMode']}' is not a known mode; the only one is \"openBook\"")
        elsif !atk.key?('callId')
          issues << err('attack.callMode "openBook" needs attack.callId; there is no call to open without the prep card')
        end
      end

      page_id = atk['landingPageId']
      if stages.include?('build') && !atk.key?('landingPageId')
        issues << err("stages lists 'build' but attack.landingPageId is missing; the builder would open on no page")
      end
      if atk.key?('landingPageId')
        issues << warn_("attack.landingPageId is set but stages has no 'build'; the page is never built") unless stages.include?('build')
        pages = Mail.hash_list(ctx.social['landingPages'])
        page = pages.find { |pg| pg['id'] == page_id }
        if Mail.blank?(page_id) || page.nil?
          issues << err("attack.landingPageId '#{page_id}' is not a social.landingPages id")
        elsif atk.key?('target') && !(page['targets'].is_a?(Hash) && page['targets'].key?(atk['target']))
          issues << err("attack.landingPageId '#{page_id}' has no targets entry for attack.target '#{atk['target']}'; the builder could not aim the page at them")
        end
      end
      issues
    end

    # ---- deployment settings (social.awareness: aw1, aw4, aw6) ------------------------

    REPORT_ROUTE_SLOT = 'slot:customer_report_route'
    SETTING_MAX = 600

    def self.settings_checks(ctx, ep)
      issues = []
      debrief = ep['debrief']
      if debrief.is_a?(Hash) && debrief.key?('mondayCard') && debrief['mondayCard'] != REPORT_ROUTE_SLOT
        issues << warn_("debrief.mondayCard is '#{debrief['mondayCard']}'; only '#{REPORT_ROUTE_SLOT}' is read (it asks for the 'How to report here' box)")
      end
      aw = ctx.social['awareness']
      return issues if aw.nil?
      return issues << Mail.err('social.awareness must be an object { reportRoute, ruleOfThumb, teamSize, checkedFirstWording }') unless aw.is_a?(Hash)

      { 'reportRoute' => 'the generic "find out how to report" line shows instead',
        'ruleOfThumb' => 'nothing is shown' }.each do |key, fallback|
        next unless aw.key?(key)

        v = aw[key]
        text = v.is_a?(Hash) ? v['text'] : v
        if !text.is_a?(String) || text.strip.empty?
          issues << Mail.warn_("social.awareness.#{key} has no text; #{fallback}")
        elsif text.strip.length > SETTING_MAX
          issues << Mail.warn_("social.awareness.#{key} is #{text.strip.length} characters; the debrief shows the first #{SETTING_MAX}")
        end
      end
      if aw.key?('teamSize') && !(aw['teamSize'].is_a?(Integer) && aw['teamSize'] >= 2)
        issues << Mail.err("social.awareness.teamSize is #{aw['teamSize'].inspect}; it must be a whole number of people, 2 or more (the team line drops it otherwise)")
      end
      if aw.key?('checkedFirstWording') && ![true, false].include?(aw['checkedFirstWording'])
        issues << Mail.err("social.awareness.checkedFirstWording is #{aw['checkedFirstWording'].inspect}; it must be true or false (true reads 'checked first' in place of 'checked by another route')")
      end
      if aw.key?('plainTeamLine') && ![true, false].include?(aw['plainTeamLine'])
        issues << Mail.err("social.awareness.plainTeamLine is #{aw['plainTeamLine'].inspect}; it must be true or false (true corrects the debrief team line and the team badge so neither claims a report kept phish from the team)")
      end
      if aw.key?('insteadOfActingLine') && ![true, false].include?(aw['insteadOfActingLine'])
        issues << Mail.err("social.awareness.insteadOfActingLine is #{aw['insteadOfActingLine'].inspect}; it must be true or false (true gives the checks' own debrief line)")
      end
      issues
    end

    # ---- world-play modifier (ENG-05a, ENG-05b) -------------------------------------

    # `world` moves the learner into another room for a call attack and dresses them in a costume.
    # It only means something on a full episode whose write stage is a call, and its two rooms must
    # exist: the hand-back returns the learner to the room the scenario starts in, so a reload and
    # a failed call both land them at the kiosk.
    def self.world_checks(ctx, ep)
      world = ep['world']
      return [err('world must be an object { room, startRoom, costume?, spawn? }')] unless world.is_a?(Hash)

      if ep['variant'] == 'defendOnly'
        return [err('a defendOnly episode has an awarenessEpisode.world block; the shell drops the attack it modifies, so remove it')]
      end

      issues = []
      atk = ep['attack']
      unless Array(ep['stages']).include?('write') && atk.is_a?(Hash) && atk.key?('callId')
        issues << err('world modifies a call attack, but this episode has no write stage with attack.callId; the learner would never be moved')
      end

      rooms = ctx.json['rooms'].is_a?(Hash) ? ctx.json['rooms'] : {}
      %w[room startRoom].each do |k|
        v = world[k]
        if Mail.blank?(v)
          issues << err("world.#{k} is empty or missing")
        elsif !rooms.key?(v)
          issues << err("world.#{k} '#{v}' is not a room in this scenario (#{rooms.keys.join(', ')})")
        end
      end
      if !Mail.blank?(world['room']) && world['room'] == world['startRoom']
        issues << err("world.room and world.startRoom are both '#{world['room']}'; the learner would never move")
      end
      top = ctx.json['startRoom']
      if !Mail.blank?(world['startRoom']) && world['startRoom'] != top
        issues << err("world.startRoom '#{world['startRoom']}' is not the scenario startRoom '#{top}'; a reload would leave the learner away from the kiosk")
      end

      if world.key?('costume')
        c = world['costume']
        if !c.is_a?(Hash) || Mail.blank?(c['sprite'])
          issues << err('world.costume must name a sprite (assets/characters/<sprite>.png)')
        elsif Mail.blank?(c['talk'])
          issues << warn_("world.costume.talk is missing; the talk portrait is derived as assets/characters/#{c['sprite']}_talk.png, which must exist")
        end
        if BreakEscape::WearableModel.wearable_items(ctx.json).any?
          issues << warn_('world.costume is set and the scenario has a wearable item; removeCostume restores the chosen avatar, not the wearable, so the sprite and the worn global can disagree. Use the wearable instead of a world costume')
        end
      end
      issues.concat(world_hold_checks(ctx, world))
      issues
    end

    # E2 (the hold): holdUntil (a global) with a positive holdMaxMs keeps the learner in `room`
    # after the call. worldFor drops holdUntil when the cap is not a positive finite number, so a
    # mis-authored hold silently runs as no hold and leaves the beat's mappings armed.
    HOLD_CAP_WARN_MS = 90_000

    def self.world_hold_checks(ctx, world)
      issues = []
      has_until = world.key?('holdUntil')
      has_cap = world.key?('holdMaxMs')
      cap = world['holdMaxMs']
      cap_ok = cap.is_a?(Numeric) && cap.positive?
      if has_until
        name = world['holdUntil']
        if !name.is_a?(String) || name.strip.empty?
          issues << err('awarenessEpisode.world.holdUntil must be a global name (string)')
        else
          unless ctx.all_globals.key?(name)
            issues << err("awarenessEpisode.world.holdUntil \"#{name}\" is not a declared global")
          end
          if server_owned_globals(ctx).include?(name)
            issues << err("awarenessEpisode.world.holdUntil \"#{name}\" is a server-owned global (worn, imported or credit); the client write of it would be refused on sync")
          end
        end
        unless cap_ok
          issues << err('awarenessEpisode.world.holdUntil needs a positive world.holdMaxMs (a hold with no cap could strand the learner)')
        end
      elsif has_cap
        issues << warn_('awarenessEpisode.world.holdMaxMs has no effect without world.holdUntil')
      end
      if cap_ok && cap > HOLD_CAP_WARN_MS
        issues << warn_('awarenessEpisode.world.holdMaxMs exceeds 90 s (rubric F2: no wait past 90 s without a prompt)')
      end
      issues
    end

    # Globals a client sync cannot write (mirrors Game#server_owned_global_name?): worn-costume
    # globals, imported globals, the creditOnPass credit globals and se_captures.
    def self.server_owned_globals(ctx)
      names = BreakEscape::WearableModel.worn_globals(ctx.json).map(&:to_s)
      names.concat(ctx.import_names.to_a)
      names << 'se_captures'
      rooms = ctx.json['rooms'].is_a?(Hash) ? ctx.json['rooms'] : {}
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
      names.to_set
    end

    # ---- flipAftermath and stepLabels (ENG-01) ---------------------------------------

    AFTERMATH_KINDS = %w[email sms voicemail qr page call push].freeze

    def self.flip_aftermath_checks(ep)
      block = ep['flipAftermath']
      return [err('flipAftermath must be an object { heading?, victimName?, intro?, items: [...], line? }')] unless block.is_a?(Hash)

      issues = []
      if !full?(ep) || !Array(ep['stages']).include?('flip')
        issues << warn_("flipAftermath is set but this episode runs no flip stage (variant '#{ep['variant']}'); it would never show")
      end
      items = block['items']
      unless items.is_a?(Array) && !items.empty?
        return issues << err('flipAftermath.items must be a non-empty list; without a valid item the aftermath is not drawn')
      end

      seen = {}
      items.each_with_index do |it, i|
        w = "flipAftermath.items[#{i}]"
        unless it.is_a?(Hash)
          issues << err("#{w} must be an object")
          next
        end
        if Mail.blank?(it['id'])
          issues << err("#{w}.id is empty or missing; an item without an id is not drawn")
        elsif seen[it['id']]
          issues << err("#{w}.id '#{it['id']}' repeats flipAftermath.items[#{seen[it['id']]}]")
        else
          seen[it['id']] = i
        end
        kind = it['kind']
        unless AFTERMATH_KINDS.include?(kind)
          issues << err("#{w}.kind is #{kind.inspect}; it must be one of #{AFTERMATH_KINDS.join(', ')}")
          next
        end
        issues << err("#{w}: an email row needs a to or a subject; it would be blank") if kind == 'email' && Mail.blank?(it['to']) && Mail.blank?(it['subject'])
        issues << err("#{w}.push.app is missing; the prompt would not say which app is asking") if kind == 'push' && (!it['push'].is_a?(Hash) || Mail.blank?(it['push']['app']))
        issues << err("#{w}.page.url is missing; the address bar would be blank") if kind == 'page' && (!it['page'].is_a?(Hash) || Mail.blank?(it['page']['url']))
        issues << err("#{w}.qr.destination is missing") if kind == 'qr' && (!it['qr'].is_a?(Hash) || Mail.blank?(it['qr']['destination']))
        issues << err("#{w}.body is empty; the text bubble would be blank") if kind == 'sms' && Mail.blank?(it['body'])
      end
      issues
    end

    # CA R5: episode.flipHaul, [{ condition?, label, value, next? }]. A row without a label and a value is
    # not drawn, so that is an error; a condition gets the engine's grammar check and must name declared globals.
    def self.flip_haul_checks(ctx, ep)
      list = ep['flipHaul']
      return [err('flipHaul must be a non-empty list of { condition?, label, value, next? } objects')] unless list.is_a?(Array) && !list.empty?

      issues = []
      if !full?(ep) || !Array(ep['stages']).include?('flip')
        issues << warn_("flipHaul is set but this episode runs no flip stage (variant '#{ep['variant']}'); it would never show")
      end
      list.each_with_index do |e, i|
        at = "flipHaul[#{i}]"
        unless e.is_a?(Hash)
          issues << err("#{at} must be an object { condition?, label, value, next? }")
          next
        end
        issues.concat(ValidateSocial::Triage.copy_condition_checks(ctx, at, e['condition'])) if e.key?('condition')
        %w[label value next].each do |key|
          next if key == 'next' && !e.key?(key)

          v = e[key]
          if v.is_a?(Array)
            issues.concat(copy_array_checks(ctx, "#{at}.#{key}", v))
          elsif !v.is_a?(String) || v.strip.empty?
            issues << err("#{at}.#{key} is empty or missing; the row would not be drawn")
          end
        end
      end
      issues
    end

    def self.step_label_checks(ep)
      labels = ep['stepLabels']
      return [err('stepLabels must be an object { <stageId>: string }')] unless labels.is_a?(Hash)

      labels_node = BreakEscape::ScenarioSchema.at('#/definitions/socialAwarenessEpisode/properties/stepLabels')
      labels.each_with_object([]) do |(k, v), out|
        # stepLabels is an id map keyed by stage id: a "_" key is a stage id, not a note.
        next if BreakEscape::AuthorNotes.note?(labels_node, k.to_s)

        out << err("stepLabels.#{k} is not a stage id (#{STAGES.join(', ')})") unless STAGES.include?(k)
        out << err("stepLabels.#{k} is empty; the step would show no name") if Mail.blank?(v)
      end
    end

    # ---- strings ---------------------------------------------------------------------

    FACILITATOR_KEYS = %w[brief osint build write mfa mistake guess play flip defend debrief check pause].freeze
    # Wording that claims the learner did something a write-stage episode does not guarantee (task 4, ca debrief).
    CONCEPT_YOU_DID_RE = /\byou (?:sent|handed|asked|typed|enabled|postponed)\b/i.freeze

    # CA R5 E2b: episode.endAfter, a list of { global, line }. While a listed global is false, the
    # "Episode complete" question names that line (a closing beat still to play). End stays allowed.
    def self.end_after_checks(ctx, ep)
      list = ep['endAfter']
      return [err('endAfter must be a non-empty list of { global, line } objects')] unless list.is_a?(Array) && !list.empty?

      issues = []
      list.each_with_index do |e, i|
        at = "endAfter[#{i}]"
        unless e.is_a?(Hash)
          issues << err("#{at} must be an object { global, line }")
          next
        end
        issues << err("#{at}.line is empty or missing; the question would name nothing") if !e['line'].is_a?(String) || e['line'].strip.empty?
        g = e['global']
        if !g.is_a?(String) || !g.match?(/\A\w+\z/)
          issues << err("#{at}.global must be a global variable name")
        elsif !ctx.all_globals.key?(g)
          issues << warn_("#{at}.global '#{g}' is not declared in globalVariables; nothing is known to set it, so the line would always show")
        elsif !g.start_with?('episode_') && !server_owned_globals(ctx).include?(g) && !ValidateSocial::Pretext.sets_global?(ctx, g)
          issues << warn_("#{at}.global '#{g}' is declared but nothing sets it (no setGlobal, set_global action, ink tag or ink assignment); the line would always show")
        end
      end
      issues
    end

    # ---- B1: text budgets (WARN only) -------------------------------------------
    # Word budgets for the feedback and debrief copy of the combined shells and their twins, from
    # the CA-wide plan (Part 2). They sit just above the measured spread, so they flag outliers.
    # Never an error. PINNED shells (ca_pre_*, ca_post_*, ca_annual_*, room_aw_*) are not checked.
    # tools/ca_text_budget.mjs measures the rendered panels and prints a ranking per shell.
    TEXT_BUDGETS = {
      'ifTrusted' => 40, 'ifDeleted' => 40, 'reportReply' => 45, 'redFlag' => 25, 'kindLine' => 35, 'verifyLine' => 45,
      'deleteLine' => 35, 'headerNote' => 40, 'noBlameLine' => 50, 'mondayCard' => 90,
      'flipDefenderLine' => 60, 'teamLine' => 35, 'habitLine' => 35, 'endCardHabit' => 20,
      'endCardResearch' => 22, 'endCardNext' => 20
    }.freeze
    # Keys whose value is an object of strings: each value is counted on its own.
    TEXT_BUDGET_MAPS = { 'whyFine' => 50, 'flipDefenderLineByChoice' => 60 }.freeze
    # The key message's ifTrusted (the message mapped to kit_key_caught) takes this lower budget once
    # the shell has a slip beat, because the slip scene then carries the cost.
    KEY_IF_TRUSTED_BUDGET = 30
    PINNED_SHELL_RE = /\A(ca_pre_|ca_post_|ca_annual_|room_aw_)/

    def self.pinned_shell?(ctx, ep)
      names = [ep['id'].to_s]
      names << File.basename(ctx.scenario_dir.to_s) if ctx.respond_to?(:scenario_dir) && ctx.scenario_dir
      names.any? { |n| n.match?(PINNED_SHELL_RE) }
    end

    # Words as ca_budget_measure.py counts them: ERB tags and {placeholders} count as one word.
    def self.budget_words(text)
      text.gsub(/<%.*?%>/m, 'X').gsub(/\{[a-z_]+\}/, 'X').split.length
    end

    def self.key_message_ids(ctx)
      Mail.hash_list(ctx.social['triageSets']).flat_map do |set|
        map = set.dig('outcome', 'messageGlobals')
        map.is_a?(Hash) ? map.select { |_, g| g == 'kit_key_caught' }.keys : []
      end
    end

    def self.slip_beat?(ep)
      Array(ep['stepAways']).any? { |b| b.is_a?(Hash) && b['slipGlobal'].is_a?(String) }
    end

    def self.text_budget_checks(ctx, ep)
      return [] if pinned_shell?(ctx, ep)

      key_ids = slip_beat?(ep) ? key_message_ids(ctx) : []
      issues = []
      budget_walk(ctx.social, 'social', nil, key_ids, issues)
      issues.concat(end_card_next_checks(ctx, ep))
      issues
    end

    # Slice E: a combined shell (variant full, in a ca<NN>_ folder that is not a _defend twin; ca00 is
    # exempt) should carry strings.endCardNext, the end card's last line. WARN only. The 20-word budget
    # for the line is TEXT_BUDGETS above.
    COMBINED_DIR_RE = /\Aca(?!00_)\d\d_(?!.*_defend\z)/

    def self.combined_shell?(ctx, ep)
      dir = ctx.respond_to?(:scenario_dir) && ctx.scenario_dir ? File.basename(ctx.scenario_dir.to_s) : ''
      full?(ep) && dir.match?(COMBINED_DIR_RE)
    end

    def self.end_card_next_checks(ctx, ep)
      return [] unless combined_shell?(ctx, ep)

      line = ep.dig('strings', 'endCardNext')
      return [] if line.is_a?(String) && !line.strip.empty?

      [warn_('strings.endCardNext is missing; the end card would give no reason to play on (one line, 20 words or fewer, from the attacker side, back to the course list)')]
    end

    def self.budget_walk(node, path, msg_id, key_ids, issues)
      case node
      when Hash
        msg_id = node['id'] if node['id'].is_a?(String) && node['id'].match?(/\Ae\d+_/)
        node.each do |k, v|
          here = "#{path}.#{k}"
          if v.is_a?(String) && TEXT_BUDGETS.key?(k)
            budget = k == 'ifTrusted' && key_ids.include?(msg_id) ? KEY_IF_TRUSTED_BUDGET : TEXT_BUDGETS[k]
            budget_one(k, here, v, budget, issues)
          elsif v.is_a?(Hash) && TEXT_BUDGET_MAPS.key?(k)
            v.each { |kk, vv| budget_one(k, "#{here}.#{kk}", vv, TEXT_BUDGET_MAPS[k], issues) if vv.is_a?(String) }
          else
            budget_walk(v, here, msg_id, key_ids, issues)
          end
        end
      when Array
        node.each_with_index { |v, i| budget_walk(v, "#{path}[#{i}]", msg_id, key_ids, issues) }
      end
    end

    def self.budget_one(key, path, text, budget, issues)
      return if text.start_with?('slot:')

      n = budget_words(text)
      issues << warn_("text budget: #{key} at #{path} is #{n} words; budget #{budget}") if n > budget
    end

    def self.string_checks(ctx, ep)
      strings = ep['strings']
      return [] unless strings.is_a?(Hash)

      issues = []
      if strings.key?('brief') && (!strings['brief'].is_a?(String) || strings['brief'].strip.empty?)
        issues << err('strings.brief is empty; the brief stage would open on a blank panel')
      end
      issues.concat(flip_by_choice_checks(ctx, strings['flipDefenderLineByChoice'])) if strings.key?('flipDefenderLineByChoice')
      issues.concat(flip_by_global_checks(ctx, strings['flipDefenderLineByGlobal'])) if strings.key?('flipDefenderLineByGlobal')
      issues.concat(brief_card_checks(strings))
      issues.concat(copy_array_checks(ctx, 'strings.defendIntro', strings['defendIntro'])) if strings['defendIntro'].is_a?(Array)
      issues.concat(conditional_copy_key_checks(ctx, strings))
      issues.concat(world_beat_key_checks(ep, strings))
      if strings.key?('teamLine')
        t = strings['teamLine']
        if !t.is_a?(String) || t.strip.empty?
          issues << err('strings.teamLine must be a non-empty string; drop the key to keep the default team line')
        elsif !t.include?('{n}')
          issues << warn_('strings.teamLine has no {n}; the line would not show the count')
        end
      end
      # batch-8: the weakest-skill line overrides carry the skill name and the catch count through
      # {names} and {counts}; a non-empty string with neither would drop both.
      %w[weakestTell weakestTells weakestUnnamed weakestUnnameds].each do |key|
        next unless strings.key?(key)

        t = strings[key]
        if !t.is_a?(String) || t.strip.empty?
          issues << err("strings.#{key} must be a non-empty string; drop the key to keep the default line")
        elsif !t.include?('{names}')
          issues << warn_("strings.#{key} has no {names}; the line would not show the skill")
        end
      end
      %w[conceptPanel voicePanel].each do |key|
        next unless strings.key?(key)

        v = strings[key]
        if key == 'conceptPanel' && v.is_a?(Array)
          # ENG-09b: several concept panels, drawn in order; each needs text.
          issues << err('strings.conceptPanel is an empty list; the debrief would show no panel') if v.empty?
          pick_map = concept_pick_map(ep)
          v.each_with_index do |entry, i|
            concept_lines_checks(entry, i, ep, pick_map, ctx, issues)
            t = entry.is_a?(Hash) ? entry['text'] : nil
            issues << err("strings.conceptPanel entry #{i + 1} has no text; the debrief would show an empty panel") if !t.is_a?(String) || t.strip.empty?
            # An unconditioned panel in a shell with a write stage is read by every learner, including
            # one who never sent anything or took a different route: "you sent ..." would be false
            # for them. Word it in the third person, or gate it on what the learner did.
            if entry.is_a?(Hash) && !entry.key?('condition') && t.is_a?(String) && Array(ep['stages']).include?('write') &&
               (m = t.match(CONCEPT_YOU_DID_RE))
              issues << warn_("strings.conceptPanel entry #{i + 1} has no condition but says \"#{m[0]}\"; in a shell with a write stage a learner who did not do that still reads it " \
                              '(use third person wording, or add a condition on what they did)')
            end
            next unless entry.is_a?(Hash) && entry.key?('condition')

            cond = entry['condition']
            if respond_to?(:action_condition_problem, true) && (problem = send(:action_condition_problem, cond))
              issues << err("strings.conceptPanel entry #{i + 1} condition #{problem}; the debrief reads the global-condition grammar " \
                            "(globalVars.x, !globalVars.x, globalVars.x === literal, joined by && or ||, no parentheses) and hides an entry it cannot read")
            end
            if cond.is_a?(String)
              cond.scan(/globalVars\.(\w+)/).flatten.uniq.each do |g|
                issues << warn_("strings.conceptPanel entry #{i + 1} condition reads globalVars.#{g}, which is not declared in globalVariables; nothing is known to set it (a negated term would hold)") unless ctx.all_globals.key?(g)
              end
            end
          end
          if v.any? && v.all? { |e| e.is_a?(Hash) && e.key?('condition') }
            issues << warn_('every strings.conceptPanel entry has a condition; a learner for whom none holds would get no concept panel')
          end
          next
        end
        text = v.is_a?(Hash) ? v['text'] : v
        issues << err("strings.#{key} has no text; the debrief would show an empty panel") if !text.is_a?(String) || text.strip.empty?
      end
      if strings.key?('facilitator')
        f = strings['facilitator']
        if f.is_a?(Hash)
          f.each_key do |k|
            next if FACILITATOR_KEYS.include?(k) || k.to_s.start_with?('_')

            issues << err("strings.facilitator.#{k} is not a stage id or 'pause' (#{FACILITATOR_KEYS.join(', ')})")
          end
          stages = Array(ep['stages'])
          (stages & FACILITATOR_KEYS).each do |st|
            issues << warn_("strings.facilitator has no line for stage '#{st}'; a facilitated run would show nothing for it") unless f.key?(st)
          end if ep['facilitated'] == true
        else
          issues << err('strings.facilitator must be an object { <stageId>: string, pause: string }')
        end
      end
      issues
    end

    WORLD_BEAT_SUFFIXES = %w[Heading Waiting ReadyWait Go Skip Back Tag Time Step SkipConfirm SkipConfirmHeading Slip SlipHeading SlipGo Saving].freeze

    # E3: a strings key that starts worldBeat<Capital> is a beat's copy: <prefix> or <prefix> plus one
    # of WORLD_BEAT_SUFFIXES, where <prefix> is "worldBeat" or a beat's own `strings` prefix.
    # The schema pattern takes any worldBeat[A-Z]... as a prefix, so a misspelt suffix
    # (worldBeatCornerHeadng) would pass and never be read. Anything else is an error.
    # A key belongs to its LONGEST declared prefix: with both worldBeat and worldBeatCorner declared,
    # worldBeatCornerHeading is worldBeatCorner + Heading, never worldBeat + the unknown "CornerHeading".
    def self.world_beat_key_checks(ep, strings)
      prefixes = ['worldBeat']
      Array(ep['stepAways']).each { |b| prefixes << b['strings'] if b.is_a?(Hash) && b['strings'].is_a?(String) }
      prefixes = prefixes.uniq
      strings.keys.select { |k| k.to_s.match?(/\AworldBeat[A-Z]/) }.filter_map do |k|
        key = k.to_s
        owner = world_beat_owner(prefixes, key)
        next if owner && (key == owner || WORLD_BEAT_SUFFIXES.include?(key.delete_prefix(owner)))

        err("strings.#{k} is not read: a world-beat copy key is <prefix> or <prefix> + #{WORLD_BEAT_SUFFIXES.join('/')}, " \
            "where <prefix> is worldBeat or a stepAways beat's `strings` (#{prefixes.join(', ')}); check the spelling")
      end
    end

    # The longest declared prefix a strings key starts with, or nil.
    def self.world_beat_owner(prefixes, key)
      prefixes.select { |pre| key.start_with?(pre) }.max_by(&:length)
    end

    # E5: strings.flipDefenderLineByGlobal, an ordered list of { global, line, heading? }; the first
    # entry whose global is truthy wins. An undeclared global is never set; a {var} placeholder is
    # not filled in for these lines; a repeated global leaves the later entry unreachable.
    def self.flip_by_global_checks(ctx, list)
      unless list.is_a?(Array) && list.all? { |e| e.is_a?(Hash) }
        return [err('strings.flipDefenderLineByGlobal must be a list of { global, line, heading? } objects')]
      end

      issues = []
      seen = {}
      list.each_with_index do |e, i|
        at = "strings.flipDefenderLineByGlobal[#{i}]"
        g = e['global']
        if !g.is_a?(String) || g.strip.empty?
          issues << err("#{at}.global must be a global name (string)")
        else
          issues << err("#{at}.global '#{g}' is not declared in globalVariables; nothing sets it, so the line would never show") unless ctx.all_globals.key?(g)
          issues << warn_("#{at}.global '#{g}' repeats an earlier entry; the first entry for a global wins, so this one can never show") if seen[g]
          seen[g] = true
        end
        %w[line heading].each do |k|
          next if k == 'heading' && !e.key?(k)

          v = e[k]
          if !v.is_a?(String) || v.strip.empty?
            issues << err("#{at}.#{k} is empty or not a string")
          elsif v.match?(/\{\w+\}/)
            issues << err("#{at}.#{k} has a {placeholder}; these lines are shown as written, so the braces would appear on screen")
          end
        end
      end
      issues
    end

    # aw2: the choice-aware flip defender line (strings.flipDefenderLineByChoice). Keyed by the
    # template id the learner picked (state.sent.templateId, which is always a pretext). A key that
    # is not a template id, or a template that is not a pretext, would never be shown; warn on it.
    def self.flip_by_choice_checks(ctx, by)
      return [err('strings.flipDefenderLineByChoice must be an object { <pretext templateId>: string }')] unless by.is_a?(Hash)

      templates = ctx.social['templates']
      template_ids = templates.is_a?(Hash) ? templates.keys : []
      pretext_ids = templates.is_a?(Hash) ? templates.select { |_, t| t.is_a?(Hash) && t['part'] == 'pretext' }.keys : []
      issues = []
      by_node = BreakEscape::ScenarioSchema.at('#/definitions/socialAwarenessEpisode/properties/strings/properties/flipDefenderLineByChoice')
      by.each do |key, val|
        # flipDefenderLineByChoice is an id map keyed by template id: a "_" key is a template id.
        next if BreakEscape::AuthorNotes.note?(by_node, key.to_s)

        if !val.is_a?(String) || val.strip.empty?
          issues << err("strings.flipDefenderLineByChoice.#{key} has no text; drop the key and the branch falls back to flipDefenderLine")
          next
        end
        if !template_ids.include?(key)
          issues << warn_("strings.flipDefenderLineByChoice.#{key} is not a social.templates id; the flip keys this map on the pretext the learner chose (state.sent.templateId), so this line would never be shown")
        elsif !pretext_ids.include?(key)
          issues << warn_("strings.flipDefenderLineByChoice.#{key} is the template '#{key}', which is not a 'pretext'; only the chosen pretext is recorded as the flip's templateId, so this line would never be shown")
        end
      end
      issues
    end

    # ---- the shared play stage (caepfix) ------------------------------------------------

    # Scene types registered in minigames/index.js, read by regex so the validator needs no browser.
    def self.registered_scenes
      @registered_scenes ||= File.exist?(PLAY_SCENE_INDEX) ? File.read(PLAY_SCENE_INDEX).scan(/registerScene\(\s*'([^']+)'/).flatten : []
    end

    def self.play_checks(ctx, ep)
      stages = Array(ep['stages'])
      has_stage = stages.include?('play')
      has_block = ep.key?('play')
      return [] unless has_stage || has_block

      if ep['variant'] == 'defendOnly'
        return has_block ? [err('a defendOnly episode has an awarenessEpisode.play block; the shell drops the play stage, so remove it')] : []
      end
      return [err("stages lists 'play' but there is no awarenessEpisode.play block; the stage would open on nothing")] if has_stage && !has_block
      return [warn_("awarenessEpisode.play is set but stages has no 'play'; the scene is never played")] unless has_stage

      play = ep['play']
      return [err('awarenessEpisode.play must be an object { scene, params, landedGlobal }')] unless play.is_a?(Hash)

      issues = []
      play_scene_checks(ctx, play, issues)
      reply_board_checks(ep, play['params'], issues) if play['scene'] == REPLY_BOARD_SCENE
      before_flip = stages.index('play') < (stages.index('flip') || stages.length)
      strings = ep['strings'].is_a?(Hash) ? ep['strings'] : {}
      copy = strings.dig('stages', 'play')
      if copy.is_a?(Hash)
        %w[heading text button].each do |k|
          issues << err("strings.stages.play.#{k} is empty or missing; the launch panel would show a blank #{k}") if Mail.blank?(copy[k])
        end
      end
      if before_flip
        play_before_flip_checks(ctx, ep, play, strings, issues)
      else
        name = play['landedGlobal']
        play_landed_global_checks(ctx, name, issues) unless name.nil?
      end
      if (stages & ATTACK_ARTEFACT_STAGES).empty? && ep.key?('attack')
        issues << warn_("the only attack stage is 'play', so the attack block is never read; remove it")
      end
      issues
    end

    def self.play_scene_checks(ctx, play, issues)
      scene = play['scene']
      if Mail.blank?(scene) || !scene.is_a?(String)
        issues << err('awarenessEpisode.play.scene is empty or missing; the stage has no scene to launch')
        return
      end
      issues << err("awarenessEpisode.play.scene '#{scene}' is not registered in minigames/index.js (registerScene)") unless registered_scenes.include?(scene)
      test_id = ctx.json['scenario_id'].to_s.start_with?('test_')
      issues << err("awarenessEpisode.play.scene '#{PLAY_TEST_SCENE}' is the test stand-in; only a test_* scenario may use it") if scene == PLAY_TEST_SCENE && !test_id
      issues << err('awarenessEpisode.play.params must be an object') if play.key?('params') && !play['params'].is_a?(Hash)
      takeover_clock_param_checks(ctx, play, issues) if scene == 'takeover-clock' && play['params'].is_a?(Hash)
      shared_desk_look_checks(ctx.json.dig('social', 'awarenessEpisode'), play['params'], issues) if scene == SHARED_DESK_SCENE
    end

    TAKEOVER_ACTIONS = %w[read rule reply reset phone copy send].freeze
    TAKEOVER_SIGNED = %w[reply reset phone send].freeze
    TAKEOVER_LEFT = %w[rule phone payment system contacts clients search].freeze
    TAKEOVER_MODES = %w[tell password let].freeze
    TAKEOVER_WORDS = %w[minutes done cutOff struck again locked tooLong pips backLog hanaSees].freeze
    TAKEOVER_OPTIONAL_WORDS = %w[lockedRead hiddenByRule].freeze
    TAKEOVER_COUNT = %w[minutes messages systems records waysBack rangAt never].freeze
    TAKEOVER_END = %w[ranLength cutShort realCases again take].freeze
    TAKEOVER_TALLY = %w[minutes actions left search firstOut deskKnew never yes no].freeze
    TAKEOVER_REPLAY = %w[heading prompt fixedLine hanaLabel anchorPip anchorNoPip continue].freeze
    TAKEOVER_REPLAY_LINES = %w[ring signout drop back still].freeze

    # The takeover-clock scene takes every word from play.params (ca08). The model fixes the seven action
    # ids, the six things left behind and the three responses; the scenario supplies the wording for each.
    def self.takeover_clock_param_checks(ctx, play, issues)
      params = play['params']
      response = params.fetch('responseGlobal', 'kit_ca08_response')
      if !response.is_a?(String) || Mail.blank?(response)
        issues << err('awarenessEpisode.play.params.responseGlobal must be a string naming a declared global')
      elsif !ctx.all_globals.key?(response)
        issues << err("awarenessEpisode.play.params.responseGlobal '#{response}' is not declared in globalVariables; the scene writes the first response there and an undeclared name is not saved")
      end
      tc = lambda do |path, keys, value = nil|
        node = value.nil? ? params.dig(*path) : value
        label = "awarenessEpisode.play.params.#{path.join('.')}"
        unless node.is_a?(Hash)
          issues << err("#{label} must be an object (takeover-clock draws every word from it)")
          next
        end
        keys.each { |k| issues << err("#{label}.#{k} is empty or missing; the scene would show a blank") if Mail.blank?(node[k]) }
      end
      tc.call(%w[hana], %w[name initials openingLine])
      tc.call(%w[hana status], %w[meeting back rang])
      takeover_avatar_check(ctx, params.dig('hana', 'avatar'), issues) if params['hana'].is_a?(Hash) && params['hana'].key?('avatar')
      tc.call(%w[hana lines], %w[meeting quiet back oneSign ring])
      tc.call(%w[words], TAKEOVER_WORDS)
      if params['words'].is_a?(Hash)
        TAKEOVER_OPTIONAL_WORDS.each do |k|
          next unless params['words'].key?(k)

          v = params['words'][k]
          issues << err("awarenessEpisode.play.params.words.#{k} must be a non-blank string, or left out") if !v.is_a?(String) || Mail.blank?(v)
        end
      end
      tc.call(%w[end], TAKEOVER_END)
      tc.call(%w[count], TAKEOVER_COUNT)
      tc.call(%w[replay], TAKEOVER_REPLAY)
      tc.call(%w[replay buttons], TAKEOVER_MODES)
      tc.call(%w[replay summaries], TAKEOVER_MODES)
      tc.call(%w[replay lines], TAKEOVER_REPLAY_LINES)
      tc.call(%w[replay tallyLabels], TAKEOVER_TALLY)
      actions = params['actions']
      if actions.is_a?(Hash)
        TAKEOVER_ACTIONS.each do |id|
          a = actions[id]
          unless a.is_a?(Hash)
            issues << err("awarenessEpisode.play.params.actions.#{id} must be an object { label, log#{TAKEOVER_SIGNED.include?(id) ? ', sign' : ''} }")
            next
          end
          need = %w[label log] + (TAKEOVER_SIGNED.include?(id) ? %w[sign] : [])
          need.each { |k| issues << err("awarenessEpisode.play.params.actions.#{id}.#{k} is empty or missing") if Mail.blank?(a[k]) }
        end
        (actions.keys - TAKEOVER_ACTIONS).each { |k| issues << warn_("awarenessEpisode.play.params.actions.#{k} is not one of the seven action ids and is never shown") }
      else
        issues << err('awarenessEpisode.play.params.actions must be an object with the seven action ids (read rule reply reset phone copy send)')
      end
      left = params.dig('replay', 'leftBehind')
      if left.is_a?(Hash)
        TAKEOVER_LEFT.each do |id|
          tc.call(['replay', 'leftBehind', id], %w[stamp still], left[id])
        end
      else
        issues << err('awarenessEpisode.play.params.replay.leftBehind must be an object with the six left-behind ids and search, each { stamp, still }')
      end
      return unless params.key?('revealMs') && !(params['revealMs'].is_a?(Numeric) && params['revealMs'] >= 0)

      issues << err('awarenessEpisode.play.params.revealMs must be a number of milliseconds, 0 or more')
    end

    # hana.avatar is optional: an assets/ image path the scene shows in the badge (initials stay as the fallback).
    def self.takeover_avatar_check(ctx, avatar, issues)
      label = 'awarenessEpisode.play.params.hana.avatar'
      if !avatar.is_a?(String) || Mail.blank?(avatar)
        issues << err("#{label} must be a non-blank asset path such as assets/characters/<key>_headshot.png, or left out")
      elsif !avatar.match?(%r{\Aassets/[A-Za-z0-9_\-/]+\.png\z})
        issues << err("#{label} #{avatar.inspect} must be a plain assets/....png path (the scene ignores anything else)")
      elsif !File.exist?(File.join(ctx.repo_root.to_s, 'public/break_escape', avatar))
        issues << err("#{label} #{avatar.inspect} is not a file under public/break_escape/")
      end
    end

    # ---- the reply-board scene's params (caepfix, ca16) ------------------------------------------

    RB_BOARD_KEYS = %w[offer rows asks messages outcomes quiet report last youWere asksHeading asksScope].freeze
    RB_STRING_KEYS = %w[title sendHeading sendButton boardHeading rowsLegend asksLegend numberLabel nothing onList pips
                        submit pickHint quietHeading seeButton revealHeading revealNote continueButton lastHeading
                        finishButton close].freeze
    RB_ROW_COUNT = 8

    def self.reply_board_checks(ep, params, issues)
      w = 'awarenessEpisode.play.params'
      board = params.is_a?(Hash) ? params['board'] : nil
      return issues << err("#{w}.board is missing or not an object; the reply board has nothing to show") unless board.is_a?(Hash)

      (board.keys - RB_BOARD_KEYS).reject { |k| k.start_with?('_') }.each { |k| issues << err("#{w}.board.#{k} is not a known key (#{RB_BOARD_KEYS.join(', ')})") }
      issues << err("#{w}.board.offer is empty or missing; the send screen shows no message") if Mail.blank?(board['offer'])
      rb_row_checks(board, w, issues)
      rb_ask_checks(board, w, issues)
      if board.key?('messages') && !(board['messages'].is_a?(Integer) && board['messages'].between?(1, 5))
        issues << err("#{w}.board.messages must be a whole number from 1 to 5 (the follow-up budget; default 2)")
      end
      rb_outcome_checks(board, w, issues)
      %w[quiet].each { |k| issues << err("#{w}.board.#{k} is empty or missing; the quiet screen has no line") if Mail.blank?(board[k]) }
      rb_report_checks(board, w, issues)
      rb_last_checks(ep, board, w, issues)
      own = params['strings']
      return unless params.key?('strings')

      return issues << err("#{w}.strings must be an object") unless own.is_a?(Hash)

      (own.keys - RB_STRING_KEYS).reject { |k| k.start_with?('_') }.each { |k| issues << err("#{w}.strings.#{k} is not a known line (#{RB_STRING_KEYS.join(', ')})") }
      own.each { |k, v| issues << err("#{w}.strings.#{k} is empty or not a string") if RB_STRING_KEYS.include?(k) && k != 'revealNote' && (!v.is_a?(String) || Mail.blank?(v)) }
    end

    def self.rb_row_checks(board, w, issues)
      rows = board['rows']
      return issues << err("#{w}.board.rows must be an array of #{RB_ROW_COUNT} rows { slot, state, kind, text }") unless rows.is_a?(Array)

      slots = rows.map { |r| r.is_a?(Hash) ? r['slot'] : nil }
      issues << err("#{w}.board.rows must have slots 1..#{RB_ROW_COUNT}, each once (got #{slots.inspect})") unless slots.sort_by(&:to_s) == (1..RB_ROW_COUNT).to_a.sort_by(&:to_s) && slots.all?(Integer)
      kinds = []
      rows.each_with_index do |r, i|
        next issues << err("#{w}.board.rows[#{i}] must be an object") unless r.is_a?(Hash)

        issues << err("#{w}.board.rows[#{i}].state is #{r['state'].inspect}; use none, read or reply") unless %w[none read reply].include?(r['state'])
        next unless r['state'] == 'reply'

        kinds << r['kind']
        issues << err("#{w}.board.rows[#{i}].kind is #{r['kind'].inspect}; a reply row is refused or curious") unless %w[refused curious].include?(r['kind'])
        issues << err("#{w}.board.rows[#{i}].text is empty; a reply row shows the reply on the board") if Mail.blank?(r['text'])
      end
      %w[refused curious].each do |k|
        issues << err("#{w}.board.rows needs exactly one '#{k}' reply row (got #{kinds.count(k)})") unless kinds.count(k) == 1
      end
    end

    def self.rb_ask_checks(board, w, issues)
      asks = board['asks']
      return issues << err("#{w}.board.asks must be a non-empty array of { id, label, purpose }") unless asks.is_a?(Array) && !asks.empty?

      ids = asks.map { |a| a.is_a?(Hash) ? a['id'] : nil }
      issues << err("#{w}.board.asks ids must be unique non-empty strings (got #{ids.inspect})") unless ids.all? { |i| i.is_a?(String) && !Mail.blank?(i) } && ids.uniq.length == ids.length
      asks.each_with_index do |a, i|
        next issues << err("#{w}.board.asks[#{i}] must be an object") unless a.is_a?(Hash)

        issues << err("#{w}.board.asks[#{i}].label is empty or missing; the question has no text") if Mail.blank?(a['label'])
        issues << err("#{w}.board.asks[#{i}].purpose is empty or missing; the last card explains each question's purpose") if Mail.blank?(a['purpose'])
      end
    end

    def self.rb_outcome_checks(board, w, issues)
      out = board['outcomes']
      return issues << err("#{w}.board.outcomes must be an object { silent, refused, curious }") unless out.is_a?(Hash)

      issues << err("#{w}.board.outcomes.silent is empty or missing; a message to a silent number shows no result") if Mail.blank?(out['silent'])
      refused = out['refused'].is_a?(Hash) ? out['refused'] : {}
      %w[reply note again].each do |k|
        issues << err("#{w}.board.outcomes.refused.#{k} is empty or missing") if Mail.blank?(refused[k])
      end
      replies = out.dig('curious', 'replies')
      return if replies.is_a?(Array) && !replies.empty? && replies.none? { |t| Mail.blank?(t) }

      issues << err("#{w}.board.outcomes.curious.replies must be a non-empty array of lines (the curious row answers in turn)")
    end

    def self.rb_report_checks(board, w, issues)
      report = board['report']
      return issues << err("#{w}.board.report must be an object { slot, heading, lines }") unless report.is_a?(Hash)

      row = Array(board['rows']).find { |r| r.is_a?(Hash) && r['slot'] == report['slot'] }
      if row.nil? || row['state'] == 'reply'
        issues << err("#{w}.board.report.slot #{report['slot'].inspect} must be a row that stayed silent (state none or read), the one that reported you")
      end
      issues << err("#{w}.board.report.heading is empty or missing") if Mail.blank?(report['heading'])
      lines = report['lines']
      issues << err("#{w}.board.report.lines must be a non-empty array of lines") unless lines.is_a?(Array) && !lines.empty? && lines.none? { |t| Mail.blank?(t) }
    end

    def self.rb_last_checks(ep, board, w, issues)
      last = board['last']
      return issues << err("#{w}.board.last must be an object { text, safe, unsafe }") unless last.is_a?(Hash)

      %w[text safe unsafe].each { |k| issues << err("#{w}.board.last.#{k} is empty or missing; the last card has a blank paragraph") if Mail.blank?(last[k]) }
      beat = board.dig('youWere', 'beat')
      return issues << err("#{w}.board.youWere.beat is missing; the last card could not pick safe or unsafe") if Mail.blank?(beat)

      ids = ep['mistake'].is_a?(Hash) ? Array(ep['mistake']['beats']).map { |b| b.is_a?(Hash) ? b['id'] : nil } : []
      issues << err("#{w}.board.youWere.beat '#{beat}' is not a mistake beat id (#{ids.compact.join(', ')}); the ending would never be unsafe") unless ids.include?(beat)
      issues << err("#{w}.board.asksHeading is empty or missing; the unexplained questions have no heading") if Mail.blank?(board['asksHeading'])
    end

    def self.play_before_flip_checks(ctx, ep, play, strings, issues)
      name = play['landedGlobal']
      if Mail.blank?(name)
        issues << err('awarenessEpisode.play.landedGlobal is missing; with play before the flip the flip could not tell whether it landed')
      else
        play_landed_global_checks(ctx, name, issues)
      end
      play_caller_globals_checks(ctx, play, issues)
      issues << err('awarenessEpisode.flip.mode is set on an episode that plays before the flip; the play flip has no montage') if ep['flip'].is_a?(Hash) && ep['flip'].key?('mode')
      fp = strings['flipPlay']
      %w[landed missed].each do |k|
        issues << err("strings.flipPlay.#{k} is missing; the flip after the play stage needs both leads") unless fp.is_a?(Hash) && !Mail.blank?(fp[k])
      end
      issues << warn_("strings.flipHeading is missing; the flip heading would default to 'Your message, from the other side'") if Mail.blank?(strings['flipHeading'])
    end

    # sheet-marker params.callerGlobals { <column|name|first>: globalName }: each target must be a declared
    # string global, or the value is not saved and the later {global:name|fallback} token always falls back.
    def self.play_caller_globals_checks(ctx, play, issues)
      map = play.is_a?(Hash) && play['params'].is_a?(Hash) ? play['params']['callerGlobals'] : nil
      return if map.nil?
      return issues << err('awarenessEpisode.play.params.callerGlobals must be an object { column: globalName }') unless map.is_a?(Hash)

      cols = caller_sheet_columns(play['params'])
      map.each do |key, gname|
        if cols && !(%w[name first].include?(key) || cols.include?(key))
          issues << err("awarenessEpisode.play.params.callerGlobals.#{key} is not 'name', 'first' or a sheet column key (#{cols.join(', ')}); the value would be empty and never saved")
        end
        if !gname.is_a?(String) || !ctx.all_globals.key?(gname)
          issues << err("awarenessEpisode.play.params.callerGlobals.#{key} '#{gname}' is not a declared global; an undeclared name is not saved (declare it \"\")")
        elsif !ctx.all_globals[gname].is_a?(String)
          issues << err("awarenessEpisode.play.params.callerGlobals.#{key} '#{gname}' must be declared as a string (\"\"), not #{ctx.all_globals[gname].inspect}")
        end
      end
    end

    SHEET_DEFAULTS_JS = File.expand_path('../../public/break_escape/js/minigames/sheet-marker/sheet-marker-defaults.js', __dir__)

    # The column keys a callerGlobals key may name: the play block's own sheet.columns, else the keys
    # in the sheet-marker default sheet. nil when neither can be read (the check is then skipped).
    def self.caller_sheet_columns(params)
      own = params.is_a?(Hash) && params['sheet'].is_a?(Hash) ? params['sheet']['columns'] : nil
      return Mail.hash_list(own).filter_map { |c| c['key'] } if own.is_a?(Array)

      return nil unless File.file?(SHEET_DEFAULTS_JS)

      block = File.read(SHEET_DEFAULTS_JS)[/columns:\s*\[(.*?)\]/m, 1]
      keys = block.to_s.scan(/key:\s*'(\w+)'/).flatten
      keys.empty? ? nil : keys
    end

    GLOBAL_TOKEN = /\{global:(\w+)(\|[^}]*)?\}/

    # `{global:name|fallback}` is filled in a message's body only (the subject is filled in the list and
    # reader but not in the result and debrief titles, so keep tokens out of it). Every other string in
    # the message (preview, from, attachments, truth text) would show the token raw. An undeclared global with
    # no fallback would show it raw too.
    def self.global_token_checks(ctx, set)
      issues = []
      written = caller_global_targets(ctx)
      Mail.hash_list(set['messages']).each do |m|
        walk_strings(m) do |path, text|
          text.scan(GLOBAL_TOKEN) do |gname, fallback|
            where = "defend set '#{set['id']}' message '#{m['id']}' #{path}"
            if path == 'body'
              issues << err("#{where}: {global:#{gname}} names a global that is not declared in globalVariables and has no |fallback; it would show as written") if fallback.nil? && !ctx.all_globals.key?(gname)
              if fallback.nil? && ctx.all_globals[gname] == '' && written && !written.include?(gname)
                issues << err("#{where}: {global:#{gname}} is declared empty, no callerGlobals value in the scenario writes it and it has no |fallback; it would show as written")
              end
            else
              issues << warn_("#{where}: {global:#{gname}} is only filled in body, so it would show as written here")
            end
          end
        end
      end
      issues
    end

    # Every global named by a callerGlobals value anywhere in the scenario; nil when the scenario is not available.
    def self.caller_global_targets(ctx)
      return nil unless ctx.respond_to?(:json) && ctx.json.is_a?(Hash)

      found = []
      stack = [ctx.json]
      until stack.empty?
        node = stack.pop
        case node
        when Hash
          found.concat(node['callerGlobals'].values.grep(String)) if node['callerGlobals'].is_a?(Hash)
          stack.concat(node.values)
        when Array then stack.concat(node)
        end
      end
      found
    end

    def self.walk_strings(node, path = nil, &blk)
      case node
      when String then blk.call(path.to_s, node)
      when Hash then node.each { |k, v| walk_strings(v, path ? "#{path}.#{k}" : k.to_s, &blk) }
      when Array then node.each_with_index { |v, i| walk_strings(v, "#{path}[#{i}]", &blk) }
      end
    end

    def self.play_landed_global_checks(ctx, name, issues)
      if !name.is_a?(String)
        issues << err('awarenessEpisode.play.landedGlobal must be a string naming a declared global')
      elsif !ctx.all_globals.key?(name)
        issues << err("awarenessEpisode.play.landedGlobal '#{name}' is not declared in globalVariables; an undeclared name is not saved (declare it false)")
      elsif ctx.all_globals[name] != false
        issues << err("awarenessEpisode.play.landedGlobal '#{name}' must be declared false (it starts not landed), not #{ctx.all_globals[name].inspect}")
      end
    end

    # ---- the shared practice slot, defend.practice (caepfix: ca11, ca17) ---------------

    PRACTICE_KEYS = %w[scene params strings].freeze
    PRACTICE_STRING_KEYS = %w[launchHeading launchText launchButton].freeze

    # `defend.practice { scene, params, strings }` runs first in the defend stage (twins included).
    def self.practice_checks(ctx, ep)
      defend = ep['defend']
      return [] unless defend.is_a?(Hash) && defend.key?('practice')

      practice = defend['practice']
      return [err('awarenessEpisode.defend.practice must be an object { scene, params, strings }')] unless practice.is_a?(Hash)

      issues = []
      unless Array(ep['stages']).include?('defend')
        issues << err("awarenessEpisode.defend.practice is set but stages has no 'defend'; the practice would never run")
      end
      (practice.keys - PRACTICE_KEYS).reject { |k| k.start_with?('_') }.each do |k|
        issues << err("awarenessEpisode.defend.practice.#{k} is not a known key (scene, params, strings)")
      end
      practice_scene_checks(ctx, practice, issues)
      issues << err('awarenessEpisode.defend.practice.params must be an object') if practice.key?('params') && !practice['params'].is_a?(Hash)
      practice_strings_checks(practice, issues)
      issues
    end

    def self.practice_scene_checks(ctx, practice, issues)
      scene = practice['scene']
      if !scene.is_a?(String) || Mail.blank?(scene)
        issues << err('awarenessEpisode.defend.practice.scene is empty or missing; the practice step has no scene to launch')
        return
      end
      issues << err("awarenessEpisode.defend.practice.scene '#{scene}' is not registered in minigames/index.js (registerScene)") unless registered_scenes.include?(scene)
      shared_desk_week_checks(practice['params'], issues, ctx) if scene == SHARED_DESK_SCENE && practice['params'].is_a?(Hash)
      return unless scene == PLAY_TEST_SCENE && !ctx.json['scenario_id'].to_s.start_with?('test_')

      issues << err("awarenessEpisode.defend.practice.scene '#{PLAY_TEST_SCENE}' is the test stand-in; only a test_* scenario may use it")
    end

    def self.practice_strings_checks(practice, issues)
      return unless practice.key?('strings')

      own = practice['strings']
      return issues << err('awarenessEpisode.defend.practice.strings must be an object { launchHeading, launchText, launchButton }') unless own.is_a?(Hash)

      PRACTICE_STRING_KEYS.each do |k|
        if !own.key?(k)
          issues << warn_("awarenessEpisode.defend.practice.strings.#{k} is missing; the launch panel shows the engine's generic line")
        elsif !own[k].is_a?(String) || Mail.blank?(own[k])
          issues << err("awarenessEpisode.defend.practice.strings.#{k} is empty or not a string; the launch panel would show a blank line")
        end
      end
      (own.keys - PRACTICE_STRING_KEYS).reject { |k| k.start_with?('_') }.each do |k|
        issues << err("awarenessEpisode.defend.practice.strings.#{k} is not a known line (launchHeading, launchText, launchButton)")
      end
    end

    # ---- the shared-desk scene's config (caepfix ca17: look-round in play, week in defend.practice) ----

    SHARED_DESK_SCENE = 'shared-desk'
    # B3: { globalName => [option ids] } for the week's pickGlobals, or {} when the episode has none.
    def self.concept_pick_map(ep)
      params = ep.is_a?(Hash) ? ep.dig('defend', 'practice', 'params') : nil
      return {} unless params.is_a?(Hash) && params['pickGlobals'].is_a?(Hash) && params['week'].is_a?(Array)

      params['pickGlobals'].each_with_object({}) do |(call_id, name), out|
        call = params['week'].find { |c| c.is_a?(Hash) && c['id'] == call_id }
        next unless call && name.is_a?(String)

        out[name] = Array(call['options']).select { |o| o.is_a?(Hash) }.map { |o| o['id'] }
      end
    end

    # B3: a conceptPanel entry's `lines: [{ condition?, text }]`. Each line needs text and a readable condition
    # over declared globals. A comparison of a pick global to a string that is not one of that call's option ids
    # is a WARN (it can never hold), as is a line that reads an e17_pick_-style global the week does not write.
    def self.concept_lines_checks(entry, idx, ep, pick_map, ctx, issues)
      return unless entry.is_a?(Hash) && entry.key?('lines')

      label = "strings.conceptPanel entry #{idx + 1} lines"
      lines = entry['lines']
      return issues << err("#{label} must be a non-empty array of { condition?, text }") unless lines.is_a?(Array) && !lines.empty?

      lines.each_with_index do |line, j|
        l = "#{label}[#{j}]"
        next issues << err("#{l} must be an object") unless line.is_a?(Hash)

        issues << err("#{l} has no text; the panel would draw an empty paragraph") unless sd_str?(line['text'])
        next unless line.key?('condition')

        cond = line['condition']
        if respond_to?(:action_condition_problem, true) && (problem = send(:action_condition_problem, cond))
          issues << err("#{l} condition #{problem}; the debrief reads the global-condition grammar " \
                        '(globalVars.x, !globalVars.x, globalVars.x === literal, joined by && or ||, no parentheses) and hides a line it cannot read')
        end
        next unless cond.is_a?(String)

        cond.scan(/globalVars\.(\w+)/).flatten.uniq.each do |g|
          issues << warn_("#{l} condition reads globalVars.#{g}, which is not declared in globalVariables; nothing is known to set it") unless ctx.all_globals.key?(g)
          issues << warn_("#{l} condition reads globalVars.#{g}, which looks like a pick global but is not a value of the week's pickGlobals; nothing writes it") if g =~ /\Ae\d+_pick_/ && !pick_map.key?(g)
        end
        cond.scan(/globalVars\.(\w+)\s*([!=])==\s*(?:'([^']*)'|"([^"]*)")/).each do |g, op, single, double|
          val = single || double
          next unless pick_map.key?(g) && !pick_map[g].include?(val)

          effect = op == '=' ? 'it can never hold' : 'it always holds'
          issues << warn_("#{l} condition compares globalVars.#{g} #{op}== '#{val}', which is not an option id of that call (#{pick_map[g].join(', ')}); #{effect}")
        end
      end
    end

    SD_FIND_KINDS = %w[oneSlip bothStopped visitThrough].freeze
    SD_TEXT_KEYS = %w[heading intro unsetLabel stripLabel runLabel runHint carryLabel carryHint repliesLabel visitsLabel findsLabel
                      pointsLabel stillLabel earliestLabel stateOpen stateStopped statePassed rerunLabel findShownLabel findNotShownLabel chipSetLabel chipUnsetLabel replyHeldTag replySlipTag].freeze
    SD_WEEK_KEYS = (%w[mode week visits finds minRuns points pickGlobals] + SD_TEXT_KEYS).freeze
    SD_MAX_CALLS = 10

    SD_MAX_SHORT = 6
    SD_FIND_PLACEHOLDERS = %w[held slips].freeze

    # A find's near / none text: a plain string, or { zero?, one?, many } with many present. Any {word} must be
    # {held} or {slips}: a typo such as {slipz} would show its braces to the learner.
    def self.sd_count_text_checks(value, label, issues)
      if value.is_a?(Hash)
        unknown = value.keys - %w[zero one many]
        issues << err("#{label} has unknown keys #{unknown.inspect}; use zero, one and many") unless unknown.empty?
        issues << err("#{label}.many is empty or missing; it is the wording for any other count") unless sd_str?(value['many'])
        value.each do |k, v|
          next unless %w[zero one many].include?(k)

          issues << err("#{label}.#{k} is empty or not a string") unless sd_str?(v)
          sd_placeholder_check(issues, "#{label}.#{k}", v, SD_FIND_PLACEHOLDERS) if v.is_a?(String)
        end
      elsif !sd_str?(value)
        issues << err("#{label} is empty or not a string (or a { zero?, one?, many } object)")
      else
        sd_placeholder_check(issues, label, value, SD_FIND_PLACEHOLDERS)
      end
    end

    # Reports a {word} that is not in `allowed`, or a stray brace. Returns true when clean.
    def self.sd_placeholder_check(issues, label, text, allowed)
      return true unless text.is_a?(String)

      bad = text.scan(/\{[^{}]*\}/).reject { |t| allowed.include?(t[1..-2]) }
      bad << '{' if text.gsub(/\{[^{}]*\}/, '').match?(/[{}]/)
      return true if bad.empty?

      issues << err("#{label} has #{bad.map { |b| "'#{b}'" }.join(', ')}; the only placeholders are #{allowed.empty? ? 'none (no braces here)' : allowed.map { |a| "{#{a}}" }.join(' and ')}")
      false
    end

    def self.sd_str?(value)
      value.is_a?(String) && !Mail.blank?(value)
    end

    # The week's layers (call.layer, default the call id), or nil when the episode has no week.
    def self.sd_week_layers(ep)
      params = ep.is_a?(Hash) ? ep.dig('defend', 'practice', 'params') : nil
      return nil unless params.is_a?(Hash) && params['mode'] == 'week' && params['week'].is_a?(Array)

      params['week'].select { |c| c.is_a?(Hash) }.map { |c| c['layer'] || c['id'] }.select { |l| l.is_a?(String) }
    end

    # Look-round (the play stage): prizes name real items, one lands and one does not, `relies` entries are layers the week has.
    def self.shared_desk_look_checks(ep, params, issues)
      return unless params.is_a?(Hash) && params['mode'] != 'week'

      w = 'awarenessEpisode.play.params'
      items = params['items'].is_a?(Array) ? params['items'].select { |i| i.is_a?(Hash) }.map { |i| i['id'] } : []
      prizes = params['prizes']
      return issues << err("#{w}.prizes must be a non-empty array of { item, lands, relies, summary }") unless prizes.is_a?(Array) && !prizes.empty?

      known = sd_week_layers(ep) || (params['layers'].is_a?(Array) ? params['layers'].select { |l| l.is_a?(Hash) }.map { |l| l['id'] } : nil)
      prizes.each_with_index do |pr, i|
        next issues << err("#{w}.prizes[#{i}] must be an object") unless pr.is_a?(Hash)

        issues << err("#{w}.prizes[#{i}].item #{pr['item'].inspect} is not an item id in #{w}.items") unless items.include?(pr['item'])
        sd_relies_checks(pr, "#{w}.prizes[#{i}]", known, issues)
      end
      lands = prizes.select { |pr| pr.is_a?(Hash) }.partition { |pr| pr['lands'] == true }
      issues << err("#{w}.prizes: at least one prize must land (lands: true); the player would have no way to get a file out") if lands[0].empty?
      issues << err("#{w}.prizes: at least one prize must not land; every pick would be the right one") if lands[1].empty?
    end

    def self.sd_relies_checks(prize, label, known, issues)
      return unless prize.key?('relies')

      relies = prize['relies']
      return issues << err("#{label}.relies must be an array of layer ids") unless relies.is_a?(Array) && relies.all? { |r| r.is_a?(String) }
      return if known.nil?

      relies.reject { |r| known.include?(r) }.each do |r|
        issues << err("#{label}.relies names '#{r}', which is not a layer the week has (#{known.join(', ')})")
      end
    end

    # Week (defend.practice): schema, then the design invariants over every set of held calls.
    def self.shared_desk_week_checks(params, issues, ctx = nil)
      w = 'awarenessEpisode.defend.practice.params'
      return issues << err("#{w}.mode must be 'week'; the practice step runs the week, not the look-round") unless params['mode'] == 'week'

      (params.keys - SD_WEEK_KEYS).reject { |k| k.start_with?('_') }.each { |k| issues << err("#{w}.#{k} is not a known key") }
      SD_TEXT_KEYS.each { |k| issues << err("#{w}.#{k} is empty or not a string") if params.key?(k) && !sd_str?(params[k]) }
      issues << err("#{w}.minRuns must be a whole number of 1 or more") if params.key?('minRuns') && !(params['minRuns'].is_a?(Integer) && params['minRuns'] >= 1)
      if params.key?('points') && !(params['points'].is_a?(Array) && params['points'].all? { |pt| sd_str?(pt) })
        issues << err("#{w}.points must be an array of non-empty strings")
      end
      calls = sd_calls_checks(params['week'], w, issues)
      return if calls.nil?

      sd_pick_globals_checks(params['pickGlobals'], calls, w, issues, ctx) if params.key?('pickGlobals')

      layers = calls.map { |c| c['layer'] || c['id'] }
      visits = sd_visits_checks(params['visits'], layers, w, issues)
      return if visits.nil?

      sd_invariants(visits, layers, w, issues)
      sd_finds_checks(params['finds'], visits, layers, w, issues)
    end

    # B3: params.pickGlobals { callId => globalName }. The week scene writes the first Run's pick of each call to
    # its global on Carry on, so each key is a call id, and each value a declared string global that is not a
    # kit_ global (the kit splice replaces every kit_ key).
    def self.sd_pick_globals_checks(map, calls, w, issues, ctx)
      return issues << err("#{w}.pickGlobals must be an object of { callId: globalName }") unless map.is_a?(Hash)

      ids = calls.map { |c| c['id'] }
      map.values.select { |n| sd_str?(n) }.tally.each do |name, n|
        issues << err("#{w}.pickGlobals maps #{n} calls to '#{name}'; each call needs its own global or a later pick overwrites an earlier one") if n > 1
      end
      map.each do |call_id, name|
        issues << err("#{w}.pickGlobals.#{call_id} is not a call id in #{w}.week (#{ids.join(', ')})") unless ids.include?(call_id)
        next issues << err("#{w}.pickGlobals.#{call_id} must be a global name") unless sd_str?(name)

        issues << err("#{w}.pickGlobals.#{call_id} names '#{name}', which starts with kit_; the kit splice replaces every kit_ global") if name.start_with?('kit_')
        next if ctx.nil?

        if !ctx.all_globals.key?(name)
          issues << err("#{w}.pickGlobals.#{call_id} names '#{name}', which is not declared in globalVariables")
        elsif !ctx.all_globals[name].is_a?(String)
          issues << err("#{w}.pickGlobals.#{call_id} names '#{name}', whose default must be a string (an option id)")
        end
      end
    end

    # Record an error and return false, so callers can write `ok = sd_bad(issues, msg)`.
    def self.sd_bad(issues, message)
      issues << err(message)
      false
    end

    def self.sd_calls_checks(calls, w, issues)
      unless calls.is_a?(Array) && !calls.empty?
        sd_bad(issues, "#{w}.week must be an array of the week's calls")
        return nil
      end
      if calls.size > SD_MAX_CALLS
        sd_bad(issues, "#{w}.week has #{calls.size} calls; the strip tries every held/slipped set, so at most #{SD_MAX_CALLS}")
        return nil
      end

      ok = true
      calls.each_with_index do |c, i|
        label = "#{w}.week[#{i}]"
        next ok = sd_bad(issues, "#{label} must be an object") unless c.is_a?(Hash)

        %w[id day prompt].each { |k| ok = sd_bad(issues, "#{label}.#{k} is empty or missing") unless sd_str?(c[k]) }
        ok = false unless sd_options_checks(c['options'], label, issues)
      end
      return nil unless ok

      ids = calls.map { |c| c['layer'] || c['id'] }
      return calls if ids.uniq.size == ids.size && ids.all? { |l| sd_str?(l) }

      sd_bad(issues, "#{w}.week layers must be unique non-empty strings (got #{ids.inspect})")
      nil
    end

    def self.sd_options_checks(options, label, issues)
      return sd_bad(issues, "#{label}.options must be an array of { id, label, holds, reply?, result? }") unless options.is_a?(Array)

      ok = true
      options.each_with_index do |o, j|
        ol = "#{label}.options[#{j}]"
        next ok = sd_bad(issues, "#{ol} must be an object") unless o.is_a?(Hash)

        %w[id label].each { |k| ok = sd_bad(issues, "#{ol}.#{k} is empty or missing") unless sd_str?(o[k]) }
        ok = sd_bad(issues, "#{ol}.holds must be true or false") unless [true, false].include?(o['holds'])
        ok = sd_bad(issues, "#{ol}.result is empty or not a plain string") if o.key?('result') && !sd_str?(o['result'])
        ok = sd_bad(issues, "#{ol}.short is empty, not a plain string or longer than #{SD_MAX_SHORT} characters (it sits on a day chip)") if o.key?('short') && !(sd_str?(o['short']) && o['short'].length <= SD_MAX_SHORT)
        ok = sd_placeholder_check(issues, "#{ol}.result", o['result'], []) && ok if o['result'].is_a?(String)
        next unless o.key?('reply')

        ok = sd_bad(issues, "#{ol}.reply is empty or not a plain string") unless sd_str?(o['reply'])
        ok = sd_bad(issues, "#{ol}.reply is on an option that slips; the desk only answers a call held by asking") unless o['holds'] == true
      end
      return false unless ok

      ids = options.map { |o| o['id'] }
      ok = sd_bad(issues, "#{label}.options ids must be unique") unless ids.uniq.size == ids.size
      ok = sd_bad(issues, "#{label} needs at least one option that holds and one that slips") unless options.any? { |o| o['holds'] } && options.any? { |o| !o['holds'] }
      ok
    end

    def self.sd_visits_checks(visits, layers, w, issues)
      unless visits.is_a?(Array) && !visits.empty?
        sd_bad(issues, "#{w}.visits must be a non-empty array of { id, title, through, needs, lines }")
        return nil
      end

      ok = true
      visits.each_with_index do |v, i|
        label = "#{w}.visits[#{i}]"
        next ok = sd_bad(issues, "#{label} must be an object") unless v.is_a?(Hash)

        %w[id title through].each { |k| ok = sd_bad(issues, "#{label}.#{k} is empty or missing") unless sd_str?(v[k]) }
        ok = false unless sd_needs_checks(v, layers, label, issues)
        ok = false unless sd_lines_checks(v, layers, label, issues)
      end
      return nil unless ok

      ids = visits.map { |v| v['id'] }
      return nil unless ids.uniq.size == ids.size || sd_bad(issues, "#{w}.visits ids must be unique")

      (layers - visits.flat_map { |v| v['needs'].flatten }).each { |l| issues << err("#{w}: layer '#{l}' is needed by no visit; its call would change nothing") }
      visits
    end

    def self.sd_needs_checks(visit, layers, label, issues)
      needs = visit['needs']
      groups = needs.is_a?(Array) ? needs.select { |n| n.is_a?(Array) } : []
      shape = needs.is_a?(Array) && !needs.empty? && groups.size <= 1 &&
              needs.all? { |n| n.is_a?(String) || (n.is_a?(Array) && n.size >= 2 && n.all?(String)) }
      return sd_bad(issues, "#{label}.needs must be a list of layer ids with at most one either-or group (an array of two or more)") unless shape

      unknown = needs.flatten - layers
      unknown.empty? || sd_bad(issues, "#{label}.needs names '#{unknown.first}', which is not a layer the week has (#{layers.join(', ')})")
    end

    def self.sd_lines_checks(visit, layers, label, issues)
      lines = visit['lines']
      return sd_bad(issues, "#{label}.lines must be a non-empty array of { layer, open, stopped, passed?, still? }") unless lines.is_a?(Array) && !lines.empty?

      ok = true
      group = visit['needs'].is_a?(Array) ? (visit['needs'].find { |n| n.is_a?(Array) } || []) : []
      lines.each_with_index do |l, j|
        ll = "#{label}.lines[#{j}]"
        next ok = sd_bad(issues, "#{ll} must be an object") unless l.is_a?(Hash)

        ok = sd_bad(issues, "#{ll}.layer #{l['layer'].inspect} is not a layer the week has") unless layers.include?(l['layer'])
        %w[open stopped].each { |k| ok = sd_bad(issues, "#{ll}.#{k} is empty or missing") unless sd_str?(l[k]) }
        ok = sd_bad(issues, "#{ll}.passed is empty or missing; a sign-in or file line can be held and passed") if group.include?(l['layer']) && !sd_str?(l['passed'])
        ok = sd_bad(issues, "#{ll}.passed is empty or not a string") if l.key?('passed') && !sd_str?(l['passed'])
        ok = false unless sd_still_checks(l, layers, ll, issues)
      end
      return false unless ok

      missing = visit['needs'].flatten - lines.map { |l| l['layer'] }
      missing.empty? || sd_bad(issues, "#{label}.lines has no line for needed layer '#{missing.first}'")
    end

    def self.sd_still_checks(line, layers, label, issues)
      return true unless line.key?('still')

      still = line['still']
      still.is_a?(Array) && still.all? { |s| s.is_a?(Hash) && layers.include?(s['layer']) && sd_str?(s['text']) } ||
        sd_bad(issues, "#{label}.still must be an array of { layer, text } naming layers the week has")
    end

    def self.sd_through?(visit, slipped)
      visit['needs'].all? { |n| n.is_a?(Array) ? n.any? { |l| slipped.include?(l) } : slipped.include?(n) }
    end

    # Every set of held layers (2^n) as arrays.
    def self.sd_held_sets(layers)
      (0...(1 << layers.size)).map { |m| layers.each_index.select { |i| m[i] == 1 }.map { |i| layers[i] } }
    end

    def self.sd_invariants(visits, layers, w, issues)
      stops_all = ->(held) { visits.none? { |v| sd_through?(v, layers - held) } }
      layers.each do |l|
        issues << err("#{w}: holding only '#{l}' stops every visit; no single held call may do that") if stops_all.call([l])
        visits.select { |v| sd_through?(v, [l]) }.each do |v|
          issues << err("#{w}: slipping only '#{l}' completes visit '#{v['id']}'; no single slip may let a visit through")
        end
      end
      issues << err("#{w}: no set of held calls stops every visit; the week has no safe strip") unless sd_held_sets(layers).any? { |h| stops_all.call(h) }
    end

    def self.sd_finds_checks(finds, visits, layers, w, issues)
      return issues << err("#{w}.finds must be an array of { id, ask, shown, near?, test }") unless finds.is_a?(Array)

      visit_ids = visits.map { |v| v['id'] }
      finds.each_with_index do |f, i|
        label = "#{w}.finds[#{i}]"
        next issues << err("#{label} must be an object") unless f.is_a?(Hash)

        %w[id ask shown].each { |k| issues << err("#{label}.#{k} is empty or missing") unless sd_str?(f[k]) }
        %w[near none].each { |k| sd_count_text_checks(f[k], "#{label}.#{k}", issues) if f.key?(k) }
        sd_placeholder_check(issues, "#{label}.shown", f['shown'], []) if f['shown'].is_a?(String)
        test = f['test']
        next issues << err("#{label}.test must be one of { kind: #{SD_FIND_KINDS.join(' | ')} }") unless test.is_a?(Hash) && SD_FIND_KINDS.include?(test['kind'])
        next issues << err("#{label}.test.visit #{test['visit'].inspect} is not a visit id (#{visit_ids.join(', ')})") if test['kind'] == 'visitThrough' && !visit_ids.include?(test['visit'])
        next issues << err("#{label}.test needs a whole number #{test['kind'] == 'bothStopped' ? 'held' : 'slips'}") unless sd_find_count(test)

        fits = sd_held_sets(layers).count { |h| sd_find_fits?(test, visits, layers, h) }
        issues << err("#{label} is satisfied by #{fits} set(s) of held calls; it needs at least two, counted by held calls") if fits < 2
      end
    end

    def self.sd_find_count(test)
      case test['kind']
      when 'bothStopped' then test['held'].is_a?(Integer) && test['held'] >= 0
      when 'visitThrough' then test['slips'].is_a?(Integer) && test['slips'] >= 0
      else true
      end
    end

    def self.sd_find_fits?(test, visits, layers, held)
      slipped = layers - held
      case test['kind']
      when 'oneSlip' then slipped.size == 1
      when 'bothStopped' then visits.none? { |v| sd_through?(v, slipped) } && held.size == test['held']
      else visits.any? { |v| v['id'] == test['visit'] && sd_through?(v, slipped) } && slipped.size == test['slips']
      end
    end

    # ---- the consequence stage (ENG-04) ----------------------------------------------

    def self.mistake_checks(ep)
      stages = Array(ep['stages'])
      has_stage = stages.include?('mistake')
      has_block = ep.key?('mistake')
      has_mode = ep['flip'].is_a?(Hash) && ep['flip'].key?('mode')
      montage_lines = ep['strings'].is_a?(Hash) && ep['strings'].key?('flipMontageByChoice')
      issues = []
      if ep['variant'] == 'defendOnly'
        issues << err('a defendOnly episode has an awarenessEpisode.mistake block; the shell drops the mistake stage, so remove it') if has_block
        issues << err('a defendOnly episode has an awarenessEpisode.flip block; the shell drops the flip, so remove it') if ep.key?('flip')
        issues << warn_('a defendOnly episode has strings.flipMontageByChoice; its shell has no flip, so the line is never shown') if montage_lines
        return issues
      end
      if has_stage
        issues << err("stages lists 'mistake' but there is no awarenessEpisode.mistake block (beats and flipBeat); the sandbox would open on nothing") unless has_block
        issues << err('a mistake episode has an attack block; it has no attacker and no target, so remove it') if ep.key?('attack')
        unless has_mode && ep['flip']['mode'] == 'montage'
          issues << err('stages lists \'mistake\' but awarenessEpisode.flip.mode is not "montage"; the flip would look for a sent message and find none')
        end
      elsif has_block
        issues << warn_("awarenessEpisode.mistake is set but stages has no 'mistake'; the sandbox is never played")
      end
      if ep.key?('flip')
        flip = ep['flip']
        if !flip.is_a?(Hash)
          issues << err('awarenessEpisode.flip must be an object { mode }')
        elsif has_mode && !FLIP_MODES.include?(flip['mode'])
          issues << err("awarenessEpisode.flip.mode is #{flip['mode'].inspect}; the only mode is \"montage\"")
        elsif flip['mode'] == 'montage' && !has_block
          issues << err('awarenessEpisode.flip.mode is "montage" but there is no awarenessEpisode.mistake block to replay')
        end
      end
      return issues unless has_block

      mistake = ep['mistake']
      return issues << err('awarenessEpisode.mistake must be an object { scored, beats, flipBeat }') unless mistake.is_a?(Hash)

      issues << err("awarenessEpisode.mistake.scored is #{mistake['scored'].inspect}; it must be false (the sandbox is never scored)") if mistake.key?('scored') && mistake['scored'] != false
      reveal = mistake['reveal']
      issues << err("awarenessEpisode.mistake.reveal is #{reveal.inspect}; the only value is \"perBeat\"") if mistake.key?('reveal') && reveal != 'perBeat'
      reveal = reveal == 'perBeat'
      any_partly = false
      longest_approved = 0
      beats = mistake['beats']
      if !beats.is_a?(Array) || beats.empty?
        issues << err('awarenessEpisode.mistake.beats must be a non-empty array; the sandbox has nothing to ask')
        beats = []
      end
      beat_ids = []
      option_ids = {}
      beats.each_with_index do |beat, i|
        w = "awarenessEpisode.mistake.beats[#{i}]"
        unless beat.is_a?(Hash)
          issues << err("#{w} must be an object { id, situation, options }")
          next
        end
        bid = beat['id']
        if Mail.blank?(bid)
          issues << err("#{w}.id is empty or missing; the montage and the state key on it")
        elsif beat_ids.include?(bid)
          issues << err("#{w}.id '#{bid}' is used by an earlier beat; beat ids are unique")
        else
          beat_ids << bid
        end
        w = "awarenessEpisode.mistake.beats[#{bid || i}]"
        issues << err("#{w}.situation is empty or missing; the learner sees nothing to decide") if Mail.blank?(beat['situation'])
        options = beat['options']
        unless options.is_a?(Array) && options.length >= 2
          issues << err("#{w}.options must list at least two options; one choice is not a choice")
          next
        end
        ids = []
        labels = []
        safe = 0
        approved = 0
        options.each_with_index do |opt, j|
          ow = "#{w}.options[#{j}]"
          unless opt.is_a?(Hash)
            issues << err("#{ow} must be an object { id, label, safe }")
            next
          end
          if Mail.blank?(opt['id'])
            issues << err("#{ow}.id is empty or missing")
          elsif ids.include?(opt['id'])
            issues << err("#{ow}.id '#{opt['id']}' is used by an earlier option of this beat")
          else
            ids << opt['id']
          end
          issues << err("#{ow}.label is empty or missing; the learner sees a blank option") if Mail.blank?(opt['label'])
          issues << err("#{ow}.safe is #{opt['safe'].inspect}; it must be true or false") unless [true, false].include?(opt['safe'])
          safe += 1 if opt['safe'] == true
          if reveal
            issues << err("#{ow}.mark is #{opt['mark'].inspect}; with reveal it must be shut, partly or open") unless %w[shut partly open].include?(opt['mark'])
            issues << err("#{ow}.why is empty or missing; with reveal the learner reads it after the check") if Mail.blank?(opt['why'])
            issues << err("#{ow} has safe: #{opt['safe']} but mark: #{opt['mark'].inspect}; safe is true if and only if the mark is shut") if %w[shut partly open].include?(opt['mark']) && (opt['safe'] == true) != (opt['mark'] == 'shut')
            any_partly = true if opt['mark'] == 'partly'
            labels << opt['label'] if opt['label'].is_a?(String)
          end
          next unless opt['approvedRoute'] == true

          approved += 1
          issues << err("#{ow} is marked approvedRoute but is not safe; the approved route is the safe option") unless opt['safe'] == true
        end
        if reveal
          issues << err("#{w} has no option with safe: true; with reveal at least one option must be a shut door") if safe < 1
          issues << err("#{w} has #{approved} options marked approvedRoute; with reveal exactly one is the modelled best move") unless approved == 1
          issues << err("#{w} repeats an option label; the recap matches picks by label") unless labels.uniq.length == labels.length
          appr = options.find { |o| o.is_a?(Hash) && o['approvedRoute'] == true }
          if appr && appr['label'].is_a?(String) && labels.max_by(&:length) == appr['label'] && labels.count { |l| l.length == appr['label'].length } == 1
            longest_approved += 1
          end
        else
          issues << err("#{w} has #{safe} options with safe: true; it must have exactly one (the approved route)") unless safe == 1
          issues << err("#{w} has #{approved} options marked approvedRoute; at most one is the modelled best move") if approved > 1
        end
        option_ids[bid] = ids if bid.is_a?(String)
      end

      if reveal
        issues << err('awarenessEpisode.mistake.reveal is perBeat but no option has mark: partly; the half-shut mark teaches the difference between a mistake and a bad one') unless any_partly
        issues << warn_("the approved option has the longest label in #{longest_approved} of #{beats.length} beats; the learner can pick it by length alone") if longest_approved * 2 > beats.length
      end
      flip_beat = mistake['flipBeat']
      if Mail.blank?(flip_beat)
        issues << err('awarenessEpisode.mistake.flipBeat is missing; the montage needs the one consequential choice to lead with')
      elsif !beat_ids.include?(flip_beat)
        issues << err("awarenessEpisode.mistake.flipBeat '#{flip_beat}' is not a beat id (#{beat_ids.join(', ')})")
      end
      issues.concat(montage_line_checks(ep, option_ids))
      issues
    end

    # strings.flipMontageByChoice: { <beatId>: { <optionId>: line } }. Every key is real, every line has
    # text. A beat with no lines at all shows only its situation in the montage.
    def self.montage_line_checks(ep, option_ids)
      strings = ep['strings']
      by = strings.is_a?(Hash) ? strings['flipMontageByChoice'] : nil
      if by.nil?
        return [err('a mistake episode needs strings.flipMontageByChoice; the montage has no lines to show')] if Array(ep['stages']).include?('mistake')

        return []
      end
      return [err('strings.flipMontageByChoice must be an object { <beatId>: { <optionId>: string } }')] unless by.is_a?(Hash)

      issues = []
      montage_node = BreakEscape::ScenarioSchema.at('#/definitions/socialAwarenessEpisode/properties/strings/properties/flipMontageByChoice')
      beat_node = BreakEscape::ScenarioSchema.child(montage_node, 'beat')
      by.each do |bid, lines|
        # flipMontageByChoice is an id map keyed by beat id; its values are id maps keyed by option id.
        # A "_" key at either level is an id, not a note.
        next if BreakEscape::AuthorNotes.note?(montage_node, bid.to_s)

        unless option_ids.key?(bid)
          issues << err("strings.flipMontageByChoice.#{bid} is not a beat id of awarenessEpisode.mistake (#{option_ids.keys.join(', ')})")
          next
        end
        unless lines.is_a?(Hash)
          issues << err("strings.flipMontageByChoice.#{bid} must be an object { <optionId>: string }")
          next
        end
        lines.each do |oid, line|
          next if BreakEscape::AuthorNotes.note?(beat_node, oid.to_s)

          if !option_ids[bid].include?(oid)
            issues << err("strings.flipMontageByChoice.#{bid}.#{oid} is not an option of beat '#{bid}' (#{option_ids[bid].join(', ')})")
          elsif !line.is_a?(String) || line.strip.empty?
            issues << err("strings.flipMontageByChoice.#{bid}.#{oid} has no text; the montage would show a blank line")
          end
        end
      end
      option_ids.each_key do |bid|
        issues << warn_("strings.flipMontageByChoice has no lines for beat '#{bid}'; the montage would show only its situation") unless by.key?(bid)
      end
      issues
    end

    # ENG-10: strings.briefCards is a non-empty array of { heading?, text } with real text;
    # briefDone and alreadySeen are non-empty strings. Read only by the brief stage, but linted wherever
    # authored, so a typo does not ship as a blank card.
    def self.brief_card_checks(strings)
      issues = []
      if strings.key?('briefCards')
        cards = strings['briefCards']
        if !cards.is_a?(Array) || cards.empty?
          issues << err('strings.briefCards must be a non-empty array of { heading?, text }; an empty list would leave the brief with no card')
        else
          cards.each_with_index do |card, i|
            if !card.is_a?(Hash) || !card['text'].is_a?(String) || card['text'].strip.empty?
              issues << err("strings.briefCards[#{i}] has no text; the card would be blank")
            elsif card.key?('heading') && (!card['heading'].is_a?(String) || card['heading'].strip.empty?)
              issues << err("strings.briefCards[#{i}].heading is empty; drop the key or give it text")
            end
          end
        end
      end
      %w[briefDone alreadySeen].each do |key|
        next unless strings.key?(key)

        issues << err("strings.#{key} is empty; drop the key and the runner's own line stands") if !strings[key].is_a?(String) || strings[key].strip.empty?
      end
      issues
    end

    # ENG-10: lints for a brief-only episode. No defend set exists, so the done global comes from
    # doneGlobal, and the conclusion aim has to wait on it.
    def self.brief_checks(ctx, ep)
      issues = []
      %w[defend attack].each do |key|
        issues << err("a brief episode has a #{key} block; it runs the brief stage only and never reads it") if ep.key?(key)
      end
      strings = ep['strings']
      if !strings.is_a?(Hash) || (!strings.key?('briefCards') && Mail.blank?(strings['brief']))
        issues << err('a brief episode has neither strings.briefCards nor strings.brief; the learner would see an empty brief')
      end
      done = ep['doneGlobal']
      if Mail.blank?(done)
        issues << err('a brief episode needs doneGlobal; without it nothing is written when the brief ends and the objective cannot conclude')
        return issues
      end
      issues.concat(conclusion_checks(ctx, ep, done))
      issues
    end

    # doneGlobal (any episode that authors it) starts false once declared; an undeclared name is
    # reported by conclusion_checks for a brief episode and here for any other. oncePerLearner reads
    # the global, so it needs one.
    def self.done_global_checks(ctx, ep)
      issues = []
      done = ep['doneGlobal']
      if ep.key?('doneGlobal')
        if !done.is_a?(String) || done.strip.empty?
          issues << err('doneGlobal is empty; name the global the runner sets true when the last stage ends')
        elsif ctx.all_globals.key?(done)
          issues << err("doneGlobal '#{done}' is declared as #{ctx.all_globals[done].inspect}; it must start false") unless ctx.all_globals[done] == false
        elsif !brief?(ep)
          issues << err("doneGlobal '#{done}' is not declared in globalVariables; an undeclared name is not saved")
        end
      end
      if ep.key?('oncePerLearner')
        if ep['oncePerLearner'] != true && ep['oncePerLearner'] != false
          issues << err('oncePerLearner must be true or false')
        elsif ep['oncePerLearner'] == true && Mail.blank?(done)
          issues << err('oncePerLearner is true but there is no doneGlobal; the runner has nothing to read to know the learner has seen it')
        end
      end
      issues.concat(step_away_checks(ep))
      issues.concat(step_aways_global_checks(ctx, ep))
      issues.concat(step_away_look_up_checks(ctx, ep))
      issues.concat(step_away_cue_checks(ctx, ep))
      issues
    end

    # EC1 (living office): stepAway is a boolean, and only a full or defendOnly (twin) episode takes
    # the panel. In a check mission or a brief episode the runner ignores it, so authoring it there
    # is a mistake.
    def self.step_away_checks(ep)
      return step_aways_checks(ep) if ep.key?('stepAways')
      return [] unless ep.key?('stepAway')
      v = ep['stepAway']
      return [err('stepAway must be true or false')] unless v == true || v == false
      return [] unless v == true
      return [err('stepAway is true in a check mission; only a full episode takes the step-away panel')] if check_mission?(ep)
      return [err("stepAway is true on a #{ep['variant'].inspect} episode; only a full or defendOnly episode takes the step-away panel")] unless %w[full defendOnly].include?(ep['variant'])
      []
    end

    PICKED_KEYS_RESERVED = %w[v variant stage done sent defend mistakeChoices drill concern privacy sandbox assistant defendProgress debriefSeen].freeze

    # E3: stepAways is a list of beats (max 6), exclusive with stepAway. The engine (stepAwayBeats)
    # drops, silently, any beat that breaks rules 2, 3, 5 or 6 below, so this is where the author sees it.
    def self.step_aways_checks(ep)
      list = ep['stepAways']
      return [err('stepAways must be a list of beat objects { id, after, ... }')] unless list.is_a?(Array) && list.all? { |b| b.is_a?(Hash) }

      issues = []
      issues << err('stepAway and stepAways are both set; use one (stepAways wins, so stepAway would be ignored)') if ep.key?('stepAway')
      issues << err('stepAways has more than 6 beats') if list.size > 6
      if check_mission?(ep)
        return issues << err('stepAways is set in a check mission; only a full episode takes the step-away panel')
      end
      unless %w[full defendOnly].include?(ep['variant'])
        return issues << err("stepAways is set on a #{ep['variant'].inspect} episode; only a full or defendOnly episode takes the step-away panel")
      end
      stages = Array(ep['stages'])
      ids = {}
      afters = {}
      keys = {}
      list.each_with_index do |b, i|
        at = "stepAways[#{i}]"
        id = b['id']
        after = b['after']
        issues << err("#{at}.id must be a non-empty string") if !id.is_a?(String) || id.strip.empty?
        issues << err("#{at}.id '#{id}' repeats an earlier beat") if id.is_a?(String) && ids[id]
        ids[id] = true if id.is_a?(String)
        pos = after.is_a?(String) ? stages.index(after) : nil
        defend = after == 'defend'
        if pos.nil?
          issues << err("#{at}.after #{after.inspect} is not a stage of this episode (#{stages.join(', ')})")
        elsif pos == stages.size - 1
          issues << err("#{at}.after '#{after}' is the last stage; nothing follows it, so the beat would never show")
        elsif defend && !(stages.index('debrief') && stages.index('debrief') > pos)
          issues << err("#{at}.after is 'defend' but the debrief does not follow it; the beat after defend needs the debrief")
        end
        issues << err("#{at}.after '#{after}' already has a beat; each stage takes one") if after.is_a?(String) && afters[after]
        afters[after] = true if after.is_a?(String)
        pk = b['pickedKey'] || (defend ? 'stepAwayPicked' : 'worldBeatPicked')
        if !pk.is_a?(String) || !pk.match?(/\A[A-Za-z][A-Za-z0-9]{0,39}\z/)
          issues << err("#{at}.pickedKey #{pk.inspect} must be 1-40 letters and digits, starting with a letter")
        elsif PICKED_KEYS_RESERVED.include?(pk) || pk.end_with?('Via')
          issues << err("#{at}.pickedKey '#{pk}' is an episode-state key or ends in 'Via'; pick another name")
        elsif keys[pk]
          issues << err("#{at}.pickedKey '#{pk}' repeats an earlier beat; give each beat its own pickedKey")
        end
        keys[pk] = true
        ev = b['event']
        issues << err("#{at}.event is episode_step_away on a beat that is not after defend; only the post-defend beat may emit it") if ev == 'episode_step_away' && !defend
        issues << err("#{at}.resumeOnDone is true with no doneGlobal; there is nothing to wait for") if b['resumeOnDone'] == true && Mail.blank?(b['doneGlobal'])
        # E1b: a per-beat return grace and a hold-until global; both only act on a resumeOnDone beat
        if b.key?('resumeGraceMs')
          g = b['resumeGraceMs']
          if !g.is_a?(Integer) || g < 2000 || g > 20_000
            issues << err("#{at}.resumeGraceMs #{g.inspect} must be a whole number of milliseconds from 2000 to 20000")
          end
          issues << warn_("#{at}.resumeGraceMs is set but resumeOnDone is not true; nothing returns the learner, so it has no effect") unless b['resumeOnDone'] == true
        end
        if b.key?('resumeAfterGlobal')
          issues << err("#{at}.resumeAfterGlobal must be the name of a declared global") if !b['resumeAfterGlobal'].is_a?(String) || b['resumeAfterGlobal'].strip.empty?
          issues << warn_("#{at}.resumeAfterGlobal is set but resumeOnDone is not true; nothing returns the learner, so it has no effect") unless b['resumeOnDone'] == true
        end
        if b.key?('outcomeGlobal')
          og = b['outcomeGlobal']
          issues << err("#{at}.outcomeGlobal must be the name of a declared global") if !og.is_a?(String) || og.strip.empty?
          issues << warn_("#{at}.outcomeGlobal is set but resumeOnDone is not true; the waiting card only shows on a resumeOnDone beat, so it has no effect") unless b['resumeOnDone'] == true
        end
        if b.key?('holdDebrief')
          issues << err("#{at}.holdDebrief must be true or false") unless [true, false].include?(b['holdDebrief'])
          issues << warn_("#{at}.holdDebrief is set but #{defend ? 'resumeOnDone is not true' : 'the beat is not after defend'}; the debrief hold only applies to a post-defend resumeOnDone beat, so it has no effect") if b['holdDebrief'] == true && !(defend && b['resumeOnDone'] == true)
        end
        if b.key?('required')
          issues << err("#{at}.required must be true or false") unless [true, false].include?(b['required'])
          issues << warn_("#{at}.required is set on a beat that is not after defend; only the post-defend card has a Skip button to remove, so it has no effect") if b['required'] == true && !defend
        end
        pre = b['strings'] || (defend ? 'stepAway' : 'worldBeat')
        strings = ep['strings'].is_a?(Hash) ? ep['strings'] : {}
        issues.concat(slip_beat_checks(at, b, pre, strings, defend))
        # the post-defend beat has built-in copy (STEP_AWAY_COPY), so only the other beats warn
        issues << warn_("#{at}: strings.#{pre} has no text; the engine falls back to its generic step-away copy") unless defend || (strings[pre].is_a?(String) && !strings[pre].strip.empty?)
        issues.concat(attack_beat_checks(at, b, pre, strings, defend))
        og = b['outcomeGlobal']
        if og.is_a?(String) && !og.strip.empty? && !(strings["#{pre}WaitingOutcome"].is_a?(String) && !strings["#{pre}WaitingOutcome"].strip.empty?)
          issues << warn_("#{at}.outcomeGlobal is set but strings.#{pre}WaitingOutcome is missing; the engine ignores the outcome and watches only doneGlobal, so the option does nothing")
        end
        issues << warn_("#{at}: the episode is facilitated and this beat has facilitated: false; its done global is never written in a facilitated run") if ep['facilitated'] == true && b['facilitated'] == false
      end
      issues
    end

    # A1: a slip-gated beat (slipGlobal, slipOnly). Only the beat after defend may carry them; the card decides
    # from the saved result, so the beat needs readyGlobal, a doneGlobal and resumeOnDone (the held debrief's way out).
    def self.slip_beat_checks(at, beat, prefix, strings, defend)
      issues = []
      slip = beat['slipGlobal']
      if beat.key?('slipOnly') && ![true, false].include?(beat['slipOnly'])
        issues << err("#{at}.slipOnly must be true or false")
      end
      if beat['slipOnly'] == true && Mail.blank?(slip)
        issues << err("#{at}.slipOnly is true with no slipGlobal; there is nothing to tell a slip from a clean run")
      end
      return issues unless beat.key?('slipGlobal')

      if !slip.is_a?(String) || slip.strip.empty?
        issues << err("#{at}.slipGlobal must be the name of a declared global")
        return issues
      end
      issues << err("#{at}.slipGlobal is on a beat that is not after defend; only the post-defend beat takes it, so the engine ignores it") unless defend
      issues << err("#{at}.slipGlobal needs a readyGlobal (the save landing), so the card never decides before the result is saved") if Mail.blank?(beat['readyGlobal'])
      issues << err("#{at}.slipGlobal needs a doneGlobal (the scene ending)") if Mail.blank?(beat['doneGlobal'])
      issues << err("#{at}.slipGlobal needs resumeOnDone: true, so the kiosk brings the learner back when the scene ends") unless beat['resumeOnDone'] == true
      line = strings["#{prefix}Slip"]
      issues << warn_("#{at}: strings.#{prefix}Slip is missing; the slip card falls back to the normal card line") unless line.is_a?(String) && !line.strip.empty?
      issues
    end

    # A1: the declared-global and timer checks for a slip-gated beat (needs the scenario).
    def self.slip_beat_global_checks(ctx, list)
      issues = []
      timers = ctx.json['timers'].is_a?(Array) ? ctx.json['timers'].select { |t| t.is_a?(Hash) } : []
      list.each_with_index do |b, i|
        next unless b.is_a?(Hash) && b['slipGlobal'].is_a?(String) && !b['slipGlobal'].strip.empty?

        issues << err("stepAways[#{i}].slipGlobal '#{b['slipGlobal']}' is not declared in globalVariables; an undeclared name is never true, so every run would read as a slip") unless ctx.all_globals.key?(b['slipGlobal'])
        done = b['doneGlobal']
        next unless done.is_a?(String) && !done.strip.empty?

        setters = timers.select { |t| t['setGlobal'].is_a?(Hash) && t['setGlobal'].key?(done) }
        if setters.empty?
          issues << err("stepAways[#{i}]: no timer sets doneGlobal '#{done}'; a slip beat needs a backstop timer so the held debrief always opens")
        elsif setters.all? { |t| t['delayMs'].is_a?(Numeric) && t['delayMs'] < 30_000 }
          issues << warn_("stepAways[#{i}]: every timer that sets doneGlobal '#{done}' fires in under 30 s; the scene cannot play out before the done global lands")
        end
      end
      issues
    end

    # The attacker's-side beat (role "attack"): it must be able to return the learner and say when
    # it is over, must follow a stage other than defend, and should name its own Go label.
    def self.attack_beat_checks(at, beat, prefix, strings, defend)
      return [] unless beat['role'] == 'attack'

      issues = []
      issues << err("#{at}.role is 'attack' after defend; the attacker's side belongs before the defend round, so the post-defend beat takes 'practice'") if defend
      issues << err("#{at}.role is 'attack' with no resumeOnDone: true; the learner would not be brought back from the room") unless beat['resumeOnDone'] == true
      issues << err("#{at}.role is 'attack' with no doneGlobal; the engine cannot tell when the attacker's side is over") if Mail.blank?(beat['doneGlobal'])
      go = strings["#{prefix}Go"]
      issues << warn_("#{at}: an 'attack' beat should name its own Go label in strings.#{prefix}Go (for example 'Plant the box')") unless go.is_a?(String) && !go.strip.empty?
      issues
    end

    # ca20 E3: a mistake beat played in the world names the global its chosen option id is written
    # to (beat.world.optionGlobal). It must be a declared global, so the write is saved.
    def self.world_beat_checks(ctx, ep)
      mistake = ep['mistake']
      return [] unless mistake.is_a?(Hash) && mistake['beats'].is_a?(Array)

      issues = []
      mistake['beats'].each_with_index do |beat, i|
        next unless beat.is_a?(Hash) && beat.key?('world')

        w = "awarenessEpisode.mistake.beats[#{i}].world"
        name = beat['world'].is_a?(Hash) ? beat['world']['optionGlobal'] : nil
        if !name.is_a?(String) || name.empty?
          issues << err("#{w}.optionGlobal must be a string naming a declared global; the option the learner chooses in the world is written there")
        elsif !ctx.all_globals.key?(name)
          issues << err("#{w}.optionGlobal '#{name}' is not declared in globalVariables; an undeclared name is not saved")
        end
      end
      issues
    end

    # Declared-global checks for stepAways need the scenario, so they live here.
    def self.step_aways_global_checks(ctx, ep)
      list = ep['stepAways']
      return [] unless list.is_a?(Array)

      issues = slip_beat_global_checks(ctx, list)
      list.each_with_index do |b, i|
        next unless b.is_a?(Hash)

        %w[readyGlobal doneGlobal].each do |k|
          v = b[k]
          next if v.nil?

          issues << err("stepAways[#{i}].#{k} '#{v}' is not declared in globalVariables; an undeclared name is not saved") unless v.is_a?(String) && ctx.all_globals.key?(v)
        end
        done = b['doneGlobal']
        if done.is_a?(String) && server_owned_globals(ctx).include?(done)
          issues << err("stepAways[#{i}].doneGlobal '#{done}' is a server-owned global (worn, imported or credit); the client write of it would be refused on sync")
        end
        og = b['outcomeGlobal']
        issues << err("stepAways[#{i}].outcomeGlobal '#{og}' is not declared in globalVariables; an undeclared name is never true") if og.is_a?(String) && !og.strip.empty? && !ctx.all_globals.key?(og)
        after = b['resumeAfterGlobal']
        issues << err("stepAways[#{i}].resumeAfterGlobal '#{after}' is not declared in globalVariables; an undeclared name is never true") if after.is_a?(String) && !after.strip.empty? && !ctx.all_globals.key?(after)
        if after.is_a?(String) && ctx.all_globals.key?(after) && !after.start_with?('episode_') && !server_owned_globals(ctx).include?(after) && !ValidateSocial::Pretext.sets_global?(ctx, after)
          issues << warn_("stepAways[#{i}].resumeAfterGlobal '#{after}' is declared but nothing sets it (no setGlobal, set_global action or ink tag); the kiosk would hold the learner out for up to four hours")
        end
      end
      issues
    end

    # E1 (CA R5): the step-away cue must tell the learner where to go and give the objective list
    # something to show. WARN per beat when (1) the beat's copy (strings.<prefix> and its Go label)
    # names no room (name, door_sign or id) and no NPC displayName (any word of three letters or more),
    # or (2) no eventMapping on the beat's event has an unlockTask, or the task it unlocks is never
    # completed by an eventMapping. The recipe is ca06 (9df016e9d8): an optional manual task, unlocked
    # on the beat's event (unlockTask) and completed on global_variable_changed:<doneGlobal> (completeTask).
    STEP_AWAY_NAME_STOP = %w[the and mr mrs ms dr miss mx sir].freeze

    def self.step_away_beats_for_cue(ep)
      return [] if check_mission?(ep) || ep['variant'] == 'brief'

      if ep['stepAways'].is_a?(Array)
        ep['stepAways'].select { |b| b.is_a?(Hash) }.map do |b|
          defend = b['after'] == 'defend'
          { id: b['id'], event: b['event'] || (defend ? 'episode_step_away' : 'episode_world_beat'),
            prefix: b['strings'] || (defend ? 'stepAway' : 'worldBeat'), done: b['doneGlobal'] }
        end
      elsif ep['stepAway'] == true && %w[full defendOnly].include?(ep['variant'])
        [{ id: 'found_stick', event: 'episode_step_away', prefix: 'stepAway', done: nil }]
      else
        []
      end
    end

    def self.step_away_place_names(ctx)
      names = []
      ValidateSocial.rooms(ctx.json).each do |id, room|
        names << id.to_s.tr('_', ' ')
        %w[name door_sign roomName].each { |k| names << room[k] if room[k].is_a?(String) }
      end
      names.map { |n| n.downcase.strip }.reject { |n| n.length < 3 }.uniq
    end

    def self.step_away_person_words(ctx)
      words = []
      ValidateSocial.npc_records(ctx.json).each do |n|
        [n['displayName'], n['name']].each do |full|
          next unless full.is_a?(String)

          full.downcase.scan(/[[:alpha:]][[:alpha:]'-]+/).each { |w| words << w if w.length >= 3 && !STEP_AWAY_NAME_STOP.include?(w) }
        end
      end
      words.uniq
    end

    # Lower-case and strip accents, so "cafe" in a room id matches "Café" in the copy.
    def self.cue_fold(text)
      text.to_s.downcase.unicode_normalize(:nfd).gsub(/\p{Mn}/, '')
    end

    def self.cue_word_in?(copy, name)
      copy.match?(/(?<![[:alnum:]])#{Regexp.escape(name)}(?![[:alnum:]])/)
    end

    # Task ids of an unlockTask / completeTask, which the engine accepts as a string or a list.
    def self.cue_task_ids(value)
      Array(value).select { |t| t.is_a?(String) && !t.strip.empty? }
    end

    def self.cue_global_of(map)
      map['eventPattern'].to_s[/\Aglobal_variable_changed:(.+)\z/, 1]
    end

    # Does this mapping act for this beat? A condition naming data.beatId === '<x>' limits it to those
    # beats; with no beatId condition it fires for every beat on the event.
    def self.cue_mapping_for_beat?(map, beat)
      return false unless map['eventPattern'] == beat[:event]

      ids = map['condition'].to_s.scan(/data\.beatId\s*===?\s*['"]([^'"]+)['"]/).flatten
      ids.empty? || ids.include?(beat[:id].to_s)
    end

    # Globals already true before the step-away begins: the defend-complete globals, kit_defend_done and
    # any beat's readyGlobal. A task completed on one of these never ticks while the learner is out.
    def self.cue_pre_beat_global?(name, ep)
      return true if name == 'kit_defend_done' || name.match?(/\Aepisode_.+_defend_complete\z/)

      Array(ep['stepAways']).any? { |b| b.is_a?(Hash) && b['readyGlobal'] == name }
    end

    def self.step_away_cue_checks(ctx, ep)
      beats = step_away_beats_for_cue(ep)
      return [] if beats.empty?

      strings = ep['strings'].is_a?(Hash) ? ep['strings'] : {}
      places = step_away_place_names(ctx).map { |n| cue_fold(n) }
      people = step_away_person_words(ctx).map { |n| cue_fold(n) }
      maps = []
      walk = lambda do |node|
        case node
        when Hash
          maps << node if node['eventPattern'].is_a?(String)
          node.each_value { |v| walk.call(v) }
        when Array
          node.each { |v| walk.call(v) }
        end
      end
      walk.call(ctx.json['rooms'])
      %w[npcs phoneNPCs].each { |k| walk.call(ctx.json[k]) if ctx.json[k].is_a?(Array) }

      issues = []
      beats.each_with_index do |b, i|
        at = "stepAway beat '#{b[:id] || i}'"
        keys = [b[:prefix], "#{b[:prefix]}Go", "#{b[:prefix]}Waiting"]
        copy = cue_fold(keys.map { |k| strings[k] }.select { |t| t.is_a?(String) }.join(' '))
        named = (places + people).any? { |n| cue_word_in?(copy, n) }
        issues << warn_("#{at}: strings.#{b[:prefix]} names no room and no NPC from this scenario; the learner is not told where to go (the engine's generic copy would show if it is missing)") unless named
        # unlockAim opens its aim's first task itself (objectives-manager unlockAim), so an unlockAim counts too
        first_task = lambda do |aim_id|
          aim = Array(ctx.json['objectives']).find { |a| a.is_a?(Hash) && a['aimId'] == aim_id }
          Array(aim && aim['tasks']).first&.dig('taskId')
        end
        tasks = maps.select { |m| cue_mapping_for_beat?(m, b) }.flat_map { |m| cue_task_ids(m['unlockTask']) + cue_task_ids(m['unlockAim']).map { |a| first_task.call(a) }.compact }.uniq
        if tasks.empty?
          issues << warn_("#{at}: no eventMapping on #{b[:event]} has an unlockTask; the objective list stays empty while the learner is out in the room (recipe: ca06 read_parking_notice)")
          next
        end
        # a completeTask on any event counts; only a completion on a global already true before the
        # step-away is wrong (it never ticks while the learner is out)
        open_tasks = []
        stale = []
        tasks.each do |t|
          completers = maps.select { |m| cue_task_ids(m['completeTask']).include?(t) }
          if completers.empty?
            open_tasks << t
          elsif completers.all? { |m| (g = cue_global_of(m)) && cue_pre_beat_global?(g, ep) }
            stale << "#{t} (on #{completers.map { |m| cue_global_of(m) }.uniq.join(', ')})"
          end
        end
        issues << warn_("#{at}: the task #{open_tasks.join(', ')} unlocked on #{b[:event]} is never completed by an eventMapping (completeTask)") unless open_tasks.empty?
        issues << warn_("#{at}: the task #{stale.join(', ')} unlocked on #{b[:event]} completes on a global that is already true before the step-away; it would never tick while the learner is out") unless stale.empty?
      end
      issues
    end

    # Living office: the panel's Look up button reads kit_defend_done, which only a host eventMapping can
    # set (setGlobal on the defend-complete event). A kit shell (one that declares a kit_ global) with
    # stepAway true and no such mapping would leave Look up disabled for ever. Shells with no kit_ globals
    # are left alone: without the kit the panel has nothing to look up.
    def self.step_away_look_up_checks(ctx, ep)
      post = ep['stepAways'].is_a?(Array) ? ep['stepAways'].find { |b| b.is_a?(Hash) && b['after'] == 'defend' } : nil
      return [] unless (ep['stepAway'] == true && !ep.key?('stepAways')) || post&.dig('readyGlobal') == 'kit_defend_done'
      gv = ctx.json['globalVariables']
      return [] unless gv.is_a?(Hash) && gv.keys.any? { |k| k.to_s.start_with?('kit_') }

      sets = []
      events = []   # eventPatterns of mappings that set any kit_ global, named in the warning
      walk = lambda do |node|
        case node
        when Hash
          if node['eventPattern'] && node['setGlobal'].is_a?(Hash)
            sets << node['setGlobal']
            events << node['eventPattern'] if node['setGlobal'].keys.any? { |k| k.to_s.start_with?('kit_') }
          end
          node.each_value { |v| walk.call(v) }
        when Array
          node.each { |v| walk.call(v) }
        end
      end
      walk.call(ctx.json['rooms'])
      return [] if sets.any? { |h| h.key?('kit_defend_done') }

      found = events.uniq.empty? ? 'none' : events.uniq.join(', ')
      [warn_("the step-away beat after defend waits on kit_defend_done but no eventMapping sets it; the panel's Look up button would stay disabled (events that set other kit_ globals: #{found})")]
    end

    # ---- the defend set ----------------------------------------------------------

    def self.defend_set(ctx, ep, issues)
      defend = ep['defend']
      unless defend.is_a?(Hash) && !Mail.blank?(defend['setId'])
        issues << err('defend.setId is missing')
        return nil
      end
      set = Mail.hash_list(ctx.social['triageSets']).find { |s| s['id'] == defend['setId'] }
      issues << err("defend.setId '#{defend['setId']}' is not a social.triageSets id") unless set
      set
    end

    def self.set_checks(ep, set)
      where = "defend set '#{set['id']}'"
      issues = []
      profile = Triage.profile(set)
      issues << err("#{where} has scoringProfile '#{profile}'; an episode's set uses awareness") unless profile == 'awareness'
      pass = set.dig('outcome', 'passPercent')
      issues << err("#{where} has passPercent #{pass.inspect}; it must be 0, so the done global does not trip the pass-mark warning and the round is never a 'try again'") unless pass == 0

      calls = ep.dig('defend', 'calls')
      count = Array(set['messages']).length + (calls.is_a?(Array) ? calls.length : 0)
      with_calls = calls.is_a?(Array) && !calls.empty? ? ' including defend.calls' : ''
      if check_mission?(ep)
        issues << err("#{where} has #{count} message(s)#{with_calls}; a check form has #{CHECK_MESSAGES}") unless count == CHECK_MESSAGES
      else
        unless EPISODE_MESSAGES.cover?(count)
          issues << err("#{where} has #{count} message(s)#{with_calls}; an episode's defend set has #{EPISODE_MESSAGES.first} to #{EPISODE_MESSAGES.last}")
        end
        want = "episode_#{ep['id']}_defend_"
        prefix = set.dig('outcome', 'setGlobalPrefix')
        if prefix != want
          extra = ep['variant'] == 'defendOnly' ? " (a defendOnly id already ends in '_defend', so the prefix reads '_defend_defend_'; the runner's defendPrefix() builds it the same way)" : ''
          issues << err("#{where} outcome.setGlobalPrefix is #{prefix.inspect}; it must be '#{want}', so its done global is '#{want}complete'#{extra}")
        end
      end
      issues
    end

    # The done global the set writes for the stage this episode launches.
    def self.done_global(ep, set)
      prefix = set.dig('outcome', 'setGlobalPrefix')
      return nil if Mail.blank?(prefix)

      stage = ep.dig('defend', 'stage')
      return nil if prefix.include?('{stage}') && Mail.blank?(stage)

      "#{prefix.gsub('{stage}', stage.to_s)}complete"
    end

    # The shell reads percent, reportRate and complete from the set's prefix. `complete` is an error in
    # conclusion_checks; the other two are a warning here. (Awareness sets have passPercent 0, so no
    # `pass` global is written since the 2026-10-31 rename.)
    def self.result_global_checks(ctx, ep, set)
      prefix = set.dig('outcome', 'setGlobalPrefix')
      return [] if Mail.blank?(prefix)

      stage = ep.dig('defend', 'stage')
      return [] if prefix.include?('{stage}') && Mail.blank?(stage)

      base = prefix.gsub('{stage}', stage.to_s)
      %w[percent reportRate].filter_map do |suffix|
        name = "#{base}#{suffix}"
        next if ctx.all_globals.key?(name)

        warn_("the result global '#{name}' is not declared in globalVariables; the shell declares percent, reportRate and complete")
      end
    end

    # A full mail episode: the flip replays the learner's send through the defend set, and that needs a
    # playerSentAuth row for the sending account. Without it the flip falls back silently.
    def self.player_sent_auth_checks(ctx, ep, set)
      atk = ep['attack']
      return [] unless atk.is_a?(Hash) && !atk.key?('callId')

      accounts = Array(atk['accountIds'])
      accounts = [atk['defaultAccount']] if accounts.empty? && !Mail.blank?(atk['defaultAccount'])
      rows = set.dig('playerSentAuth', 'accounts')
      accounts.filter_map do |aid|
        next if rows.is_a?(Hash) && rows.key?(aid)

        warn_("defend set '#{set['id']}' has no playerSentAuth.accounts.#{aid} row; the flip cannot replay a send from the attack account '#{aid}'")
      end
    end

    # ---- the conclusion: one aim, a host NPC ---------------------------------------

    def self.conclusion_checks(ctx, ep, done)
      issues = []
      # standalone: false makes the episode one beat in a bigger mission, so the mission owns its
      # conclusion: only the done global has to exist.
      if ep['standalone'] == false
        issues << err("the done global '#{done}' is not declared in globalVariables") unless ctx.all_globals.key?(done)
        return issues
      end
      aims = Array(ctx.json['objectives']).select { |a| a.is_a?(Hash) && a['missionConclusion'] == true }
      aim = aims.first
      if aims.empty?
        issues << err('no aim has missionConclusion: true; without a concluded run the shell has no result to count or export')
      elsif aims.length > 1
        issues << err("#{aims.length} aims have missionConclusion: true; a shell has one")
      end
      if aim
        globals = aim.dig('concludeRequires', 'globals')
        unless globals.is_a?(Array) && globals.include?(done)
          issues << err("aim '#{aim['aimId']}' concludeRequires.globals #{globals.inspect} must list '#{done}'; " \
                        'it gates the ending on a finished round, not on the declared defaults')
        end
      end

      task_id = ep['conclusionTaskId']
      if Mail.blank?(task_id)
        issues << err('conclusionTaskId is missing; the starter cannot re-emit the done event on a reopen without it')
      else
        if aim && Array(aim['tasks']).none? { |t| t.is_a?(Hash) && t['taskId'] == task_id }
          issues << err("conclusionTaskId '#{task_id}' is not a task of the conclusion aim '#{aim['aimId']}'")
        end
        pattern = "global_variable_changed:#{done}"
        mapped = ValidateSocial.npc_records(ctx.json).any? do |npc|
          Array(npc['eventMappings']).any? do |m|
            m.is_a?(Hash) && m['eventPattern'] == pattern && m['completeTask'] == task_id
          end
        end
        unless mapped
          issues << err("no NPC has an eventMappings entry for '#{pattern}' with completeTask '#{task_id}'; " \
                        'a global cannot complete a task by itself, so the host NPC carries the mapping')
        end
      end
      unless ctx.all_globals.key?(done)
        issues << err("the done global '#{done}' is not declared in globalVariables")
      end
      issues
    end

    # ---- the mfa stage and its push stream (11 N11, P7-M) ----------------------------------

    TIME_RE = /\A(\d{1,2}):(\d{2})\z/.freeze

    # Minutes since midnight for an authored time ("HH:MM" or a number), or nil when it is neither.
    def self.time_key(t)
      return t if t.is_a?(Numeric) && t.to_f.finite?

      m = t.is_a?(String) ? TIME_RE.match(t.strip) : nil
      return nil unless m && m[1].to_i < 24 && m[2].to_i < 60

      (m[1].to_i * 60) + m[2].to_i
    end

    # ENG-06 (E13): the authored AI-assistant overlay. Every reply is authored data and there is
    # no runtime language model, so the block must carry no model/free-text/network field and
    # every `reply` must be a literal string (no object or array standing in for a generated one).
    ASSISTANT_FORBIDDEN_KEYS = %w[
      model apiKey api_key endpoint apiUrl api_url systemPrompt system_prompt
      temperature maxTokens max_tokens stream freeText free_text completion
    ].freeze

    def self.assistant_checks(ctx, ep)
      return [] unless ep.key?('assistant')

      assistant_config_checks(ep['assistant'], ctx)
    end

    # The assistant's own rules, shared by an episode and a social.exercises entry.
    def self.assistant_config_checks(a, ctx = nil)
      return [err('awarenessEpisode.assistant must be an object (the authored assistant config; ENG-06)')] unless a.is_a?(Hash)

      issues = []
      assistant_walk(a, 'assistant', issues)
      assistant_approval_checks(a, issues)
      assistant_guard_checks(a, ctx, issues)
      issues
    end

    # ca13: the approval card. At least one decision must be a right one (or the learner has no way
    # to get it right), and the card must say what the assistant wants to do. A branch with an
    # approval but no flat fallback leaves an unmatched sent template without a card.
    def self.assistant_approval_checks(a, issues)
      sum = a['summarise']
      return unless sum.is_a?(Hash)

      cards = []
      cards << ['summarise.approval', sum['approval']] if sum.key?('approval')
      by = sum['byChoice']
      if by.is_a?(Hash)
        by.each { |id, br| cards << ["summarise.byChoice.#{id}.approval", br['approval']] if br.is_a?(Hash) && br.key?('approval') }
      end
      cards.each do |path, ap|
        next issues << err("awarenessEpisode.assistant.#{path} must be an object (an approval card)") unless ap.is_a?(Hash)

        issues << err("awarenessEpisode.assistant.#{path}.action is empty; the card must say what the assistant wants to do") if Mail.blank?(ap['action'])
        ch = ap['choices']
        right = ch.is_a?(Hash) && %w[approve reject].any? { |k| ch[k].is_a?(Hash) && ch[k]['right'] == true }
        issues << err("awarenessEpisode.assistant.#{path}.choices has no choice with right: true; the learner cannot get it right") unless right
      end
      return unless by.is_a?(Hash) && !sum.key?('approval') && by.values.any? { |br| br.is_a?(Hash) && br.key?('approval') }

      issues << warn_('awarenessEpisode.assistant.summarise has an approval on a byChoice entry but none on the flat summarise; an unmatched sent template would get no card')
    end

    # ca13: closeGuard needs the draft it guards (with a missed verdict and a Check source to
    # resolve it), and each outcomeGlobals name must be a declared global with a String default.
    def self.assistant_guard_checks(a, ctx, issues)
      guard = a['closeGuard']
      if guard.is_a?(Hash)
        draft = a['draft']
        has_draft = draft.is_a?(Hash) && draft['checkSource'].is_a?(Hash) && draft.dig('feedback', 'missed').is_a?(String) && !draft.dig('feedback', 'missed').empty?
        issues << err('awarenessEpisode.assistant.closeGuard needs a draft block with checkSource and feedback.missed; there would be no way to resolve it') unless has_draft
        issues << err('awarenessEpisode.assistant.closeGuard.notice is empty; the learner would not be told why the window stays open') if Mail.blank?(guard['notice'])
      end
      og = a['outcomeGlobals']
      return unless og.is_a?(Hash) && ctx

      og.each do |kind, name|
        next unless name.is_a?(String)

        if !ctx.all_globals.key?(name)
          issues << err("awarenessEpisode.assistant.outcomeGlobals.#{kind} '#{name}' is not declared in globalVariables; an undeclared name is not saved")
        elsif !ctx.all_globals[name].is_a?(String)
          issues << err("awarenessEpisode.assistant.outcomeGlobals.#{kind} '#{name}' must be declared with a string default (the window writes a string)")
        end
      end
    end

    # Walk the assistant config: reject any model/free-text key and any non-string `reply`.
    def self.assistant_walk(node, path, issues)
      if node.is_a?(Hash)
        node.each do |k, v|
          if ASSISTANT_FORBIDDEN_KEYS.include?(k)
            issues << err("awarenessEpisode.#{path}.#{k} is not allowed: the assistant's replies are authored data, with no runtime language model (ENG-06)")
          end
          if k == 'reply' && !v.is_a?(String)
            issues << err("awarenessEpisode.#{path}.reply must be a literal string (authored reply), not #{v.class} (ENG-06)")
          end
          assistant_walk(v, "#{path}.#{k}", issues)
        end
      elsif node.is_a?(Array)
        node.each_with_index { |v, i| assistant_walk(v, "#{path}[#{i}]", issues) }
      end
    end

    def self.mfa_checks(ep)
      stages = Array(ep['stages'])
      has_stage = stages.include?('mfa')
      has_data = ep.key?('mfa')
      issues = []
      if has_stage && !has_data
        return [err("stages lists 'mfa' but there is no awarenessEpisode.mfa (pushes and approvesAt); the authenticator would open on an empty phone")]
      end
      if has_data && !has_stage
        issues << warn_("awarenessEpisode.mfa is set but stages has no 'mfa'; the push stream is never played")
      end
      return issues unless has_data

      mfa = ep['mfa']
      return issues << err('awarenessEpisode.mfa must be an object: { pushes, approvesAt } (scripted) or { choice, pushTemplate, defenderNote } (a learner decision)') unless mfa.is_a?(Hash)

      issues << err("awarenessEpisode.mfa.mode is #{mfa['mode'].inspect}; the only mode is \"attacker\"") if mfa.key?('mode') && mfa['mode'] != 'attacker'

      # Decision mode (E3-11): the learner chooses when and how many, so there are no authored
      # `pushes`/`approvesAt`; the burst and the approval are built at runtime from the choice.
      return issues + decision_checks(mfa) if mfa.key?('choice')

      pushes = mfa['pushes']
      keys = []
      if !pushes.is_a?(Array) || pushes.empty?
        issues << err('awarenessEpisode.mfa.pushes must be a non-empty array; the stream has nothing to play')
      else
        issues << warn_('awarenessEpisode.mfa.pushes has one push; MFA fatigue is a run of prompts, so two or more show it') if pushes.length == 1
        ids = []
        formats = []
        pushes.each_with_index do |p, i|
          w = "awarenessEpisode.mfa.pushes[#{i}]"
          unless p.is_a?(Hash)
            issues << err("#{w} must be an object { at, app, account?, location?, device? }")
            next
          end
          issues << err("#{w}.app is missing; the prompt would not say which app is asking") if Mail.blank?(p['app'])
          k = time_key(p['at'])
          if k.nil?
            issues << err("#{w}.at is #{p['at'].inspect}; give a time as \"HH:MM\" (00:00 to 23:59) or a number")
          else
            keys << k
            formats << (p['at'].is_a?(String) ? :string : :number)
          end
          ids << p['id'] if p['id'].is_a?(String) && !p['id'].empty?
        end
        dupes = ids.select { |x| ids.count(x) > 1 }.uniq
        issues << err("awarenessEpisode.mfa.pushes repeats the id #{dupes.map(&:inspect).join(', ')}") unless dupes.empty?
        if formats.uniq.length > 1 || (formats.uniq == [:string] && mfa['approvesAt'].is_a?(Numeric)) || (formats.uniq == [:number] && mfa['approvesAt'].is_a?(String))
          issues << warn_('awarenessEpisode.mfa mixes "HH:MM" strings and plain numbers; the timeline orders them together, which is rarely what you mean')
        end
      end

      if !mfa.key?('approvesAt')
        issues << err('awarenessEpisode.mfa.approvesAt is missing; the demonstration ends with the target tapping approve')
      else
        ak = time_key(mfa['approvesAt'])
        if ak.nil?
          issues << err("awarenessEpisode.mfa.approvesAt is #{mfa['approvesAt'].inspect}; give a time as \"HH:MM\" (00:00 to 23:59) or a number")
        elsif !keys.empty? && ak < keys.min
          issues << err("awarenessEpisode.mfa.approvesAt (#{mfa['approvesAt']}) is before the first push; the target cannot approve a prompt that has not arrived")
        end
      end
      issues
    end

    # The learner-decision shape (E3-11): mfa.choice { timing, count }, mfa.pushTemplate, defenderNote.
    # Every combination must land (the scene always plays an approval), so the checks are about the
    # decision being real (two or more options each side) and every option carrying its teaching copy.
    def self.decision_checks(mfa)
      issues = []
      %w[pushes approvesAt].each do |k|
        issues << err("awarenessEpisode.mfa has both 'choice' and '#{k}'; a decision builds its own stream, so drop '#{k}'") if mfa.key?(k)
      end

      choice = mfa['choice']
      return issues << err('awarenessEpisode.mfa.choice must be an object { timing, count }') unless choice.is_a?(Hash)

      has_results = choice.key?('results')
      issues.concat(choice_group_checks(choice['timing'], 'timing', has_results ? %w[at] : %w[at outcome]))
      issues.concat(choice_group_checks(choice['count'], 'count', %w[n note]))
      issues.concat(results_table_checks(choice)) if has_results

      tmpl = mfa['pushTemplate']
      if !tmpl.is_a?(Hash)
        issues << err('awarenessEpisode.mfa.pushTemplate must be an object { app, account?, location?, device? }; the prompt cards need something to show')
      elsif Mail.blank?(tmpl['app'])
        issues << err('awarenessEpisode.mfa.pushTemplate.app is missing; the prompt would not say which app is asking')
      end

      issues << err('awarenessEpisode.mfa.defenderNote is missing; a decision must name the defender\'s control (number matching, report, rate limit)') if Mail.blank?(mfa['defenderNote'])
      issues
    end

    RESULT_KINDS = %w[approve approve_reported deny deny_report none].freeze
    APPROVE_RESULT_KINDS = %w[approve approve_reported].freeze

    # ca03: choice.results is a timing id -> count id -> result kind table. Every timing x count
    # cell needs a known kind, at least one cell must end in an approval (or the stage cannot be
    # won), and choice.outcomes must carry text for every kind the table uses.
    def self.results_table_checks(choice)
      w = 'awarenessEpisode.mfa.choice.results'
      table = choice['results']
      return [err("#{w} must be an object { timingId: { countId: kind } }")] unless table.is_a?(Hash)

      issues = []
      ids = lambda do |group|
        opts = group.is_a?(Hash) ? group['options'] : nil
        opts.is_a?(Array) ? opts.filter_map { |o| o['id'] if o.is_a?(Hash) && o['id'].is_a?(String) } : []
      end
      timings = ids.call(choice['timing'])
      counts = ids.call(choice['count'])
      used = []
      timings.each do |t|
        row = table[t]
        unless row.is_a?(Hash)
          issues << err("#{w}.#{t} is missing; give a result for every count under this timing")
          next
        end
        counts.each do |c|
          kind = row[c]
          if kind.nil?
            issues << err("#{w}.#{t}.#{c} is missing")
          elsif !RESULT_KINDS.include?(kind)
            issues << err("#{w}.#{t}.#{c} is #{kind.inspect}; use one of #{RESULT_KINDS.join(', ')}")
          else
            used << kind
          end
        end
      end
      (table.keys - timings).each { |k| issues << err("#{w}.#{k} is not a timing id") }
      issues << err("#{w} has no cell that ends in an approval (#{APPROVE_RESULT_KINDS.join(' or ')}); the stage could not be won") if (used & APPROVE_RESULT_KINDS).empty? && issues.empty?
      outcomes = choice['outcomes']
      if !outcomes.is_a?(Hash)
        issues << err('awarenessEpisode.mfa.choice.outcomes must be an object { kind: text } when results is set')
      else
        used.uniq.each do |k|
          issues << err("awarenessEpisode.mfa.choice.outcomes.#{k} is missing; the scene needs text for every result the table can give") if Mail.blank?(outcomes[k])
        end
      end
      issues
    end

    # One side of the decision (timing or count): a legend-and-options object whose options each carry
    # an id, a label and the fields that make the outcome teach (`extra`). Needs two or more options,
    # or the learner is not really choosing.
    def self.choice_group_checks(group, name, extra)
      w = "awarenessEpisode.mfa.choice.#{name}"
      return [err("#{w} must be an object { legend?, options }")] unless group.is_a?(Hash)

      opts = group['options']
      return [err("#{w}.options must be a non-empty array")] unless opts.is_a?(Array) && !opts.empty?

      issues = []
      issues << err("#{w}.options has one option; a decision needs two or more to choose between") if opts.length == 1
      ids = []
      opts.each_with_index do |o, i|
        at = "#{w}.options[#{i}]"
        unless o.is_a?(Hash)
          issues << err("#{at} must be an object")
          next
        end
        issues << err("#{at}.id is missing") if Mail.blank?(o['id'])
        issues << err("#{at}.label is missing") if Mail.blank?(o['label'])
        ids << o['id'] if o['id'].is_a?(String) && !o['id'].empty?
        if name == 'count'
          n = o['n']
          issues << err("#{at}.n must be a whole number of prompts (1 or more)") unless n.is_a?(Integer) && n >= 1
          issues << err("#{at}.note is missing; it explains what this volume leans on") if Mail.blank?(o['note'])
        else
          issues << err("#{at}.at is #{o['at'].inspect}; give a time as \"HH:MM\" (00:00 to 23:59) or a number") if time_key(o['at']).nil?
          issues << err("#{at}.outcome is missing; it explains why this timing made the target approve") if extra.include?('outcome') && Mail.blank?(o['outcome'])
        end
      end
      dupes = ids.select { |x| ids.count(x) > 1 }.uniq
      issues << err("#{w}.options repeats the id #{dupes.map(&:inspect).join(', ')}") unless dupes.empty?
      issues
    end

    # ---- the role swap's calls (11 N15, P7-P) ------------------------------------------------

    def self.call_checks(ctx, ep, set)
      defend = ep['defend']
      return [] unless defend.is_a?(Hash) && defend.key?('calls')

      calls = defend['calls']
      return [err('defend.calls must be an array of { id, genuine, callerId, claims, tells, transcript, notes }')] unless calls.is_a?(Array)
      return [err("defend.calls is empty; leave it out, or give the learner calls to take")] if calls.empty?

      issues = []
      where = "defend set '#{set['id']}'"
      unless Triage.profile(set) == 'awareness' && set['verifyVerdict'] == true
        issues << err("defend.calls become call messages, which belong in an awareness set with verifyVerdict: true; #{where} is not one")
      end
      universe = Triage.flag_universe(set, where, [])
      knows = knows_for(ctx, defend, issues)
      # A defendOnly shell has no attack, so it may carry no pretextNpcs for the claims to resolve
      # against. Then each claim says what it shows (claim.label) and callsFrom is not read.
      labels_only = knows.nil?
      labels = labels_only ? {} : value_labels(ctx)
      taken = Mail.hash_list(set['messages']).filter_map { |m| m['id'] }
      seen = []
      calls.each_with_index do |c, i|
        w = "defend.calls[#{i}]#{c.is_a?(Hash) && c['id'].is_a?(String) ? " (#{c['id']})" : ''}"
        unless c.is_a?(Hash)
          issues << err("#{w} must be an object")
          next
        end
        id = c['id']
        if Mail.blank?(id)
          issues << err("#{w}.id is missing")
        elsif seen.include?(id)
          issues << err("#{w}.id '#{id}' is used by an earlier call")
        elsif taken.include?(id)
          issues << err("#{w}.id '#{id}' is also a message id in #{where}; the merged set would hold the id twice")
        end
        seen << id
        unless [true, false].include?(c['genuine'])
          issues << err("#{w}.genuine must be true or false")
          next
        end
        issues.concat(claim_checks(c, w, knows, labels))
        issues.concat(call_message_checks(c, w, universe))
        issues.concat(callback_line_checks(ctx, c, w))
      end
      issues << err('defend.calls has no genuine call; refusing every caller would win. Include a genuine (ideally awkward) caller') if calls.all? { |c| c.is_a?(Hash) && c['genuine'] == false }
      issues << err('defend.calls has no impostor call; the learner would have nothing to catch') if calls.all? { |c| c.is_a?(Hash) && c['genuine'] == true }
      issues
    end

    REPO_ROOT = File.expand_path('../..', __dir__)

    # ca03: a ring-back answer with a speaker is voiced from the scene host's ink, as a line
    # `<speaker id>: <text>` (the clip is keyed on the text, and the server only knows the line from
    # the ink). The validator has no ink walker, so it reads the .ink source next to each room NPC's
    # compiled story. The speaker must also be a voiced room NPC.
    def self.callback_line_checks(ctx, call, where)
      cb = call['callback']
      return [] unless cb.is_a?(Hash) && cb['options'].is_a?(Array)

      answers = cb['options'].each_with_index.filter_map do |o, i|
        a = o.is_a?(Hash) ? o['answer'] : nil
        [a, "#{where}.callback.options[#{i}].answer"] if a.is_a?(Hash) && !Mail.blank?(a['speaker'])
      end
      return [] if answers.empty?

      npcs = ValidateSocial.rooms(ctx.json).values.flat_map { |room| Mail.hash_list(room['npcs']) }
      ink = npcs.filter_map { |n| n['storyPath'] }.uniq.filter_map do |sp|
        path = File.expand_path(sp.sub(/\.json\z/, '.ink'), REPO_ROOT)
        File.read(path) if File.exist?(path)
      end.join("\n")
      issues = []
      answers.each do |a, at|
        speaker = a['speaker']
        rec = npcs.find { |n| n['id'] == speaker }
        issues << err("#{at}.speaker '#{speaker}' is not a room NPC; add a hidden voice record with that id") if rec.nil?
        issues << err("#{at}.speaker '#{speaker}' has no voice; the line could not be voiced") if rec && !rec['voice'].is_a?(Hash)
        want = "#{speaker}: #{a['text']}"
        next if ink.lines.any? { |l| l.strip == want }

        issues << err("#{at}.text is not in the scene host's ink as a line `#{speaker}: <text>` word for word; " \
                      'the server only voices a line it finds there')
      end
      issues
    end

    def self.hash_of(v)
      v.is_a?(Hash) ? v : {}
    end

    # intelFacts provides { value => label }, the way role-swap.js reads it (object keyed by id, or array).
    def self.value_labels(ctx)
      raw = ctx.social['intelFacts']
      facts = raw.is_a?(Hash) ? raw.values : Array(raw)
      facts.each_with_object({}) do |f, out|
        Array(f.is_a?(Hash) ? f['provides'] : nil).each do |p|
          out[p['value']] ||= p['label'] if p.is_a?(Hash) && p['value'].is_a?(String) && p['label'].is_a?(String)
        end
      end
    end

    # The knows hash claims resolve against: the named pretext call's, or every pretext call's.
    # nil when a defendOnly shell has no pretextNpcs: the claims then carry their own labels.
    def self.knows_for(ctx, defend, issues)
      npcs = Mail.hash_list(ctx.social['pretextNpcs'])
      return nil if npcs.empty? && ctx.social.dig('awarenessEpisode', 'variant') == 'defendOnly'

      if defend.key?('callsFrom')
        found = npcs.find { |n| n['callId'] == defend['callsFrom'] }
        if found.nil?
          issues << err("defend.callsFrom '#{defend['callsFrom']}' is not a callId in social.pretextNpcs")
          return {}
        end
        return hash_of(found['knows'])
      end
      npcs.each_with_object({}) { |n, all| all.merge!(hash_of(n['knows'])) { |_, a, _| a } }
    end

    def self.claim_checks(c, w, knows, labels = {})
      claims = c['claims']
      return [] if claims.nil?
      return [err("#{w}.claims must be an array of { fact, value }")] unless claims.is_a?(Array)

      claims.each_with_index.flat_map do |cl, i|
        cw = "#{w}.claims[#{i}]"
        next [err("#{cw} must be an object { fact, value }")] unless cl.is_a?(Hash)

        out = []
        fact = cl['fact']
        out << err("#{cw}.value is missing; say what the caller claims") if Mail.blank?(cl['value'])
        out << err("#{cw}.label must be a non-empty string") if cl.key?('label') && Mail.blank?(cl['label'])
        if knows.nil?
          out << err("#{cw}.fact is missing") if Mail.blank?(fact)
          out << err("#{cw}.label is missing; this shell has no social.pretextNpcs, so nothing else tells the card what '#{cl['value']}' reads as") if Mail.blank?(cl['label'])
          next out
        end
        if Mail.blank?(cl['label']) && !Mail.blank?(cl['value']) && !labels.key?(cl['value'].to_s)
          out << warn_("#{cw}: value '#{cl['value']}' has no label (no claim.label, and no social.intelFacts provides carries it); the card would show the raw id")
        end
        if Mail.blank?(fact)
          out << err("#{cw}.fact is missing")
        elsif !knows.key?(fact)
          out << err("#{cw}.fact '#{fact}' is not a knows id of the pretext call the learner attacked (social.pretextNpcs); " \
                     'the facts the learner exploited are the ones they now check')
        elsif c['genuine'] == true && cl['value'].is_a?(String)
          k = knows[fact]
          good = k.is_a?(Hash) ? [k['value']] + Array(k['accept']) : []
          out << warn_("#{cw}: a genuine caller claims '#{cl['value']}' for '#{fact}', which is not the value the record holds (#{good.compact.join(', ')})") unless good.include?(cl['value'])
        end
        out
      end
    end

    # The call as the call message it becomes, run through the triage set's own message rules.
    def self.call_message_checks(c, w, universe)
      tells = c['tells']
      issues = []
      issues << err("#{w}.tells must be an array of channel tell ids") unless tells.nil? || tells.is_a?(Array)
      notes = c['notes'].is_a?(Hash) ? c['notes'] : {}
      # ca03: an optional explicit truth block (the ca12 pattern) overlays the notes, for fields the
      # notes schema does not hold (e.g. reportReplyByVerdict); isPhish and flags still come from
      # genuine and tells. Mirrors callToMessage in role-swap.js.
      extra = c['truth'].is_a?(Hash) ? c['truth'] : {}
      truth = notes.merge(extra).merge('isPhish' => !c['genuine'], 'flags' => tells.is_a?(Array) ? tells : [])
      m = { 'kind' => 'call', 'callerId' => c['callerId'], 'transcript' => c['transcript'], 'truth' => truth }
      issues.concat(Triage.kind_field_checks(m, 'call', w))
      issues.concat(Triage.truth_checks(m, universe, w))
      issues
    end

    # The state global is an object that starts empty. The records global is written as an array by
    # the store and older shells declare it as an object, so it may start as [] or {}.
    def self.state_global_checks(ctx, id)
      ["episode_#{id}_state", 'se_awareness_records'].filter_map do |name|
        v = ctx.all_globals[name]
        empty_ok = (v.is_a?(Hash) && v.empty?) || (name == 'se_awareness_records' && v.is_a?(Array) && v.empty?)
        next if empty_ok

        want = name == 'se_awareness_records' ? '[] (or {}, which the reader also takes)' : '{}'
        if ctx.all_globals.key?(name)
          err("global '#{name}' is declared as #{v.inspect}; it must be #{want} (it starts empty)")
        else
          err("global '#{name}' is not declared in globalVariables; declare it as #{want} (an undeclared name is not saved)")
        end
      end
    end

    # ---- the password guesser (ENG-02) -------------------------------------------------

    # `guess.mode` picks the guesser's builder, and the lints below follow it: guess_target_checks for
    # 'target' (E9, which authors no mode), guess_spray_checks for 'spray' and guess_stuff_checks for 'stuff'
    # (ENG-02b, E18's organisation-scale console).
    GUESS_MODES = %w[target spray stuff].freeze
    # Caps for the organisation-scale sub-blocks: short authored data, never a pasted list.
    GUESS_ROSTER_MAX = 10
    GUESS_SLOTS_MAX = 8
    GUESS_SEASON_MAX = 4
    GUESS_PASSES_MAX = 6
    GUESS_STUFF_MAX = 8
    GUESS_LABEL_MAX = 48
    # The guesser is a made-up model, never a password list: a short common list, patterns from collected
    # facts, one reuse step. These caps keep a pasted list out of the data.
    GUESS_COMMON_MAX = 8
    GUESS_WORD_MAX = 24
    # Keys that name a credential. `passphraseDemo` (three game words that never land) does not match.
    CREDENTIAL_KEY = /password|passwd|pwd|secret|credential|hash/i

    # `guess` is the stage's authored guesser. Opt-in: a `guess` stage needs the block, and the block
    # needs the stage. Everything in it is authored data, so the lints check that every fact it reads is
    # a declared one, that it can land, and that it holds nothing that looks like a credential.
    def self.guess_checks(ctx, ep)
      stages = Array(ep['stages'])
      has_stage = stages.include?('guess')
      has_block = ep.key?('guess')
      return [] unless has_stage || has_block
      if ep['variant'] == 'defendOnly'
        return has_block ? [err('a defendOnly episode has an awarenessEpisode.guess block; the shell drops the guess stage, so remove it')] : []
      end
      return [err("stages lists 'guess' but there is no awarenessEpisode.guess block; the guesser would open on nothing")] if has_stage && !has_block
      return [warn_("awarenessEpisode.guess is set but stages has no 'guess'; the guesser is never played")] unless has_stage

      guess_config_checks(ctx, ep['guess'])
    end

    # The guesser's own rules, shared by an episode and a social.exercises entry.
    def self.guess_config_checks(ctx, g)
      return [err('awarenessEpisode.guess must be an object { commonList, patternSlots, reuseStep, passphraseDemo, landedGlobal }')] unless g.is_a?(Hash)

      issues = []
      mode = g.fetch('mode', 'target')
      if GUESS_MODES.include?(mode)
        issues.concat(case mode
        when 'spray' then guess_spray_checks(ctx, g)
        when 'stuff' then guess_stuff_checks(g)
        else guess_target_checks(ctx, g)
        end)
      else
        issues << err("awarenessEpisode.guess.mode is #{mode.inspect}; it must be one of #{GUESS_MODES.join(', ')}")
      end
      issues.concat(guess_common_checks(g))
      name = g['landedGlobal']
      if Mail.blank?(name)
        issues << err('awarenessEpisode.guess.landedGlobal is missing; the flip could not tell whether the guesser landed')
      elsif !ctx.all_globals.key?(name)
        issues << err("awarenessEpisode.guess.landedGlobal '#{name}' is not declared in globalVariables; an undeclared name is not saved (declare it false)")
      elsif ctx.all_globals[name] != false
        issues << err("awarenessEpisode.guess.landedGlobal '#{name}' must be declared false (it starts not landed), not #{ctx.all_globals[name].inspect}")
      end
      sprayed = g['sprayedGlobal']
      unless sprayed.nil?
        if Mail.blank?(sprayed) || !sprayed.is_a?(String)
          issues << err('awarenessEpisode.guess.sprayedGlobal must be a non-empty string naming a declared global')
        elsif !ctx.all_globals.key?(sprayed)
          issues << err("awarenessEpisode.guess.sprayedGlobal '#{sprayed}' is not declared in globalVariables; an undeclared name is not saved (declare it false)")
        elsif ctx.all_globals[sprayed] != false
          issues << err("awarenessEpisode.guess.sprayedGlobal '#{sprayed}' must be declared false, not #{ctx.all_globals[sprayed].inspect}")
        end
      end
      issues.concat(guess_credential_checks(g, 'awarenessEpisode.guess'))
      issues
    end

    # Every mode: the common list is short, the fixed lines are strings.
    def self.guess_common_checks(g)
      issues = []
      if g.key?('commonList')
        list = g['commonList']
        if !list.is_a?(Array)
          issues << err('awarenessEpisode.guess.commonList must be a list of short made-up strings')
        else
          issues << err("awarenessEpisode.guess.commonList has #{list.length} entries; keep it to #{GUESS_COMMON_MAX} (it is the starting point of the demonstration, not a list of passwords)") if list.length > GUESS_COMMON_MAX
          list.each_with_index do |entry, i|
            w = "awarenessEpisode.guess.commonList[#{i}]"
            # An entry is a short string, or { text, note }: the text keeps the same cap, the note is plain copy.
            if entry.is_a?(Hash)
              text = entry['text']
              issues << err("#{w}.text must be a short string (#{GUESS_WORD_MAX} characters at most)") if !text.is_a?(String) || text.strip.empty? || text.length > GUESS_WORD_MAX
              issues << err("#{w}.note must be a non-empty string") if entry.key?('note') && (!entry['note'].is_a?(String) || entry['note'].strip.empty?)
              odd = entry.keys - %w[text note]
              issues << err("#{w} has #{odd.map { |k| "'#{k}'" }.join(', ')}; an entry is { text, note }") unless odd.reject { |k| k.to_s.start_with?('_') }.empty?
            elsif !entry.is_a?(String) || entry.strip.empty? || entry.length > GUESS_WORD_MAX
              issues << err("#{w} must be a short string (#{GUESS_WORD_MAX} characters at most) or { text, note }")
            end
          end
        end
      end
      if g.key?('strings')
        st = g['strings']
        issues << err('awarenessEpisode.guess.strings must be an object of strings keyed by line') if !st.is_a?(Hash) || st.any? { |_, v| !v.is_a?(String) }
      end
      issues
    end

    # mode "target" (E9): pattern slots read one fact each, the reuse step reads one, the passphrase never lands.
    def self.guess_target_checks(ctx, g)
      issues = []
      facts = Mail.facts(ctx).keys
      people = Mail.people_ids(ctx)
      if g.key?('target') && (Mail.blank?(g['target']) || !people.include?(g['target']))
        issues << warn_("awarenessEpisode.guess.target '#{g['target']}' is not a social.people id; it is shown as the colleague the guesser runs against")
      end
      if g.key?('targetFactId') && (Mail.blank?(g['targetFactId']) || !facts.include?(g['targetFactId']))
        issues << err("awarenessEpisode.guess.targetFactId '#{g['targetFactId']}' is not a social.intelFacts id; the role is added to the target line only once that fact is held")
      end
      if g.key?('targetLabel') && (!g['targetLabel'].is_a?(String) || g['targetLabel'].strip.empty?)
        issues << err('awarenessEpisode.guess.targetLabel must be a non-empty string')
      end
      issues << warn_('awarenessEpisode.guess.targetLabel is set without targetFactId, so it is never shown') if g.key?('targetLabel') && !g.key?('targetFactId')
      issues << warn_('awarenessEpisode.guess.targetFactId is set without targetLabel, so it adds nothing to the target line') if g.key?('targetFactId') && !g.key?('targetLabel')
      slots = g['patternSlots']
      if g.key?('patternSlots') && !slots.is_a?(Array)
        issues << err('awarenessEpisode.guess.patternSlots must be a list of { id, factId or factIds, word, template }')
        slots = nil
      end
      ids = []
      Array(slots).each_with_index do |slot, i|
        w = "awarenessEpisode.guess.patternSlots[#{i}]"
        unless slot.is_a?(Hash)
          issues << err("#{w} must be an object { id, factId, word, template }")
          next
        end
        sid = slot['id']
        if Mail.blank?(sid)
          issues << err("#{w}.id is missing; it names the one token the template may use")
        else
          issues << err("#{w}.id '#{sid}' is used by an earlier slot") if ids.include?(sid)
          ids << sid
        end
        has_one = slot.key?('factId')
        has_many = slot.key?('factIds')
        if has_one == has_many
          issues << err("#{w} needs exactly one of factId and factIds (#{has_one ? 'it has both' : 'it has neither'}); the guess is built only from facts the learner collected")
        elsif has_one
          issues << err("#{w}.factId '#{slot['factId']}' is not a social.intelFacts id; the guess is built only from a fact the learner collected") if Mail.blank?(slot['factId']) || !facts.include?(slot['factId'])
        elsif !slot['factIds'].is_a?(Array) || slot['factIds'].empty?
          issues << err("#{w}.factIds must be a non-empty list of social.intelFacts ids")
        else
          slot['factIds'].each do |fid|
            issues << err("#{w}.factIds entry '#{fid}' is not a social.intelFacts id; the guess is built only from facts the learner collected") if Mail.blank?(fid) || !facts.include?(fid)
          end
        end
        %w[sourceLabel label note].each do |k|
          issues << err("#{w}.#{k} must be a non-empty string") if slot.key?(k) && (!slot[k].is_a?(String) || slot[k].strip.empty?)
        end
        issues << err("#{w}.word is missing; it is the made-up word the fact stands for, put in the template's {#{sid}} token") if Mail.blank?(slot['word'])
        tpl = slot['template']
        if Mail.blank?(tpl)
          issues << err("#{w}.template is missing")
        else
          tokens = tpl.scan(/\{([^}]*)\}/).flatten.uniq
          issues << err("#{w}.template uses #{tokens.map { |t| "{#{t}}" }.join(', ')}; a slot's template may use only its own {#{sid}} (tokens never cross slots)") unless (tokens - [sid]).empty?
          issues << warn_("#{w}.template has no {#{sid}} token, so the fact does not change the guess") unless tokens.include?(sid)
          issues.concat(guess_unlisted_fact_warnings(ctx, slot, w, tpl))
          issues << err("#{w}.template is longer than #{GUESS_WORD_MAX * 2} characters; a guess is a short made-up string") if tpl.length > GUESS_WORD_MAX * 2
        end
      end
      reuse = g['reuseStep']
      if g.key?('reuseStep')
        if !reuse.is_a?(Hash)
          issues << err('awarenessEpisode.guess.reuseStep must be an object { site, domain, factId, landsOn, note }')
        else
          issues << err("awarenessEpisode.guess.reuseStep.factId '#{reuse['factId']}' is not a social.intelFacts id; the reused password opens the account only if the learner found where it was reused") if Mail.blank?(reuse['factId']) || !facts.include?(reuse['factId'])
          issues << err('awarenessEpisode.guess.reuseStep.site is missing; the step has to name the other site the password came from') if Mail.blank?(reuse['site'])
          %w[label sourceLabel note].each do |k|
            issues << err("awarenessEpisode.guess.reuseStep.#{k} must be a non-empty string") if reuse.key?(k) && (!reuse[k].is_a?(String) || reuse[k].strip.empty?)
          end
        end
      else
        # An exercise-station has no flip to show, so a guesser that cannot land is fine there
        issues << warn_('awarenessEpisode.guess has no reuseStep; nothing in it can land, so the flip always shows the did-not-land view') if scope.nil?
      end
      issues.concat(guess_passphrase_checks(g))
      issues
    end

    # A slot's template that spells out another fact's value (a year, a word) without listing that fact in
    # factIds builds a guess from something the learner may not hold. Cheap string check: a fact is compared
    # only when it carries a `value` (or provides[].value) of three or more characters.
    def self.guess_unlisted_fact_warnings(ctx, slot, where, tpl)
      listed = slot.key?('factIds') && slot['factIds'].is_a?(Array) ? slot['factIds'] : [slot['factId']]
      Mail.facts(ctx).each_with_object([]) do |(fid, fact), out|
        next if listed.include?(fid) || !fact.is_a?(Hash)

        vals = [fact['value'], *Array(fact['provides']).map { |p| p.is_a?(Hash) ? p['value'] : nil }].select { |v| v.is_a?(String) && v.length >= 3 }
        hit = vals.find { |v| tpl.include?(v) }
        out << warn_("#{where}.template spells out '#{hit}', which is the value of fact '#{fid}', but the slot does not list it in factIds; the row would build without that fact") if hit
      end
    end

    # The passphrase hold-out (target and spray): game words that are still being tried when the rig stops.
    def self.guess_passphrase_checks(g)
      return [] unless g.key?('passphraseDemo')

      demo = g['passphraseDemo']
      return [err('awarenessEpisode.guess.passphraseDemo must be an object { words, neverLands: true }')] unless demo.is_a?(Hash)

      issues = []
      issues << err('awarenessEpisode.guess.passphraseDemo.neverLands must be true; the passphrase is still being tried when the rig is switched off') unless demo['neverLands'] == true
      words = demo['words']
      issues << err('awarenessEpisode.guess.passphraseDemo.words must be a list of game words') if !words.is_a?(Array) || words.empty? || words.any? { |x| Mail.blank?(x) }
      issues
    end

    # mode "spray" (ENG-02b, E18): a roster from two collected facts, a word list from the practice's own
    # facts, spray passes of one candidate each, and optionally a masked stuffing panel and the passphrase.
    # The target-only keys have no place here, so a copied E9 block is caught.
    def self.guess_spray_checks(ctx, g)
      issues = []
      facts = Mail.facts(ctx).keys
      %w[patternSlots reuseStep commonList target].each do |k|
        issues << err("awarenessEpisode.guess.#{k} belongs to mode \"target\"; a mode \"spray\" block reads roster, wordList, spray, stuff and passphraseDemo") if g.key?(k)
      end
      %w[roster wordList spray].each do |k|
        issues << err("awarenessEpisode.guess.mode is \"spray\" but there is no awarenessEpisode.guess.#{k} block") unless g.key?(k)
      end
      roster = g['roster']
      sample = []
      if g.key?('roster')
        if !roster.is_a?(Hash)
          issues << err('awarenessEpisode.guess.roster must be an object { namesFactId, patternFactId, domain, sample, note }')
        else
          %w[namesFactId patternFactId].each do |k|
            issues << err("awarenessEpisode.guess.roster.#{k} '#{roster[k]}' is not a social.intelFacts id; the roster is built only from facts the learner collected") if Mail.blank?(roster[k]) || !facts.include?(roster[k])
          end
          if roster['namesFactId'] && roster['namesFactId'] == roster['patternFactId']
            issues << warn_('awarenessEpisode.guess.roster names and address pattern read the same fact; they are meant to be two (the team page, the address shape)')
          end
          issue = Osint::HostLint.field_issue(roster['domain'], 'awarenessEpisode.guess.roster.domain')
          issues << err(issue) if issue
          sample = roster['sample']
          if !sample.is_a?(Array) || sample.empty?
            issues << err('awarenessEpisode.guess.roster.sample must be a list of made-up staff names')
            sample = []
          else
            issues << err("awarenessEpisode.guess.roster.sample has #{sample.length} names; keep it to #{GUESS_ROSTER_MAX}") if sample.length > GUESS_ROSTER_MAX
            sample.each_with_index do |n, i|
              issues << err("awarenessEpisode.guess.roster.sample[#{i}] must be a short made-up name (#{GUESS_WORD_MAX + 8} characters at most, no address)") if !n.is_a?(String) || n.strip.empty? || n.length > GUESS_WORD_MAX + 8 || n.include?('@')
            end
          end
        end
      end
      slot_ids = guess_wordlist_checks(g, facts, issues)
      guess_spray_pass_checks(g, slot_ids, sample, issues)
      issues.concat(guess_stuff_checks(g, required: false)) if g.key?('stuff')
      issues.concat(guess_passphrase_checks(g))
      issues
    end

    # The word list: one fact per slot, the template uses only its own token (as a target pattern slot does).
    def self.guess_wordlist_checks(g, facts, issues)
      return [] unless g.key?('wordList')

      list = g['wordList']
      unless list.is_a?(Hash)
        issues << err('awarenessEpisode.guess.wordList must be an object { slots, seasonYear, note }')
        return []
      end
      slots = list['slots']
      if !slots.is_a?(Array) || slots.empty?
        issues << err('awarenessEpisode.guess.wordList.slots must be a list of { id, factId, word, template }')
        slots = []
      end
      issues << err("awarenessEpisode.guess.wordList.slots has #{slots.length} entries; keep it to #{GUESS_SLOTS_MAX}") if slots.length > GUESS_SLOTS_MAX
      ids = []
      slots.each_with_index do |slot, i|
        w = "awarenessEpisode.guess.wordList.slots[#{i}]"
        unless slot.is_a?(Hash)
          issues << err("#{w} must be an object { id, factId, word, template }")
          next
        end
        sid = slot['id']
        if Mail.blank?(sid)
          issues << err("#{w}.id is missing; it names the one token the template may use")
        else
          issues << err("#{w}.id '#{sid}' is used by an earlier slot") if ids.include?(sid)
          ids << sid
        end
        issues << err("#{w}.factId '#{slot['factId']}' is not a social.intelFacts id; a word is built only from a fact the learner collected") if Mail.blank?(slot['factId']) || !facts.include?(slot['factId'])
        issues << err("#{w}.word is missing; it is the made-up word the fact stands for, put in the template's {#{sid}} token") if Mail.blank?(slot['word'])
        issues << err("#{w}.word is longer than #{GUESS_WORD_MAX} characters; a word is a short made-up string") if slot['word'].is_a?(String) && slot['word'].length > GUESS_WORD_MAX
        tpl = slot['template']
        if Mail.blank?(tpl)
          issues << err("#{w}.template is missing")
        else
          tokens = tpl.scan(/\{([^}]*)\}/).flatten.uniq
          issues << err("#{w}.template uses #{tokens.map { |t| "{#{t}}" }.join(', ')}; a slot's template may use only its own {#{sid}} (tokens never cross slots)") unless (tokens - [sid]).empty?
          issues << warn_("#{w}.template has no {#{sid}} token, so the fact does not change the word") unless tokens.include?(sid)
          issues << err("#{w}.template is longer than #{GUESS_WORD_MAX * 2} characters; a word is a short made-up string") if tpl.length > GUESS_WORD_MAX * 2
        end
      end
      if list.key?('seasonYear')
        sy = list['seasonYear']
        if !sy.is_a?(Array)
          issues << err('awarenessEpisode.guess.wordList.seasonYear must be a list of short made-up strings')
        else
          issues << err("awarenessEpisode.guess.wordList.seasonYear has #{sy.length} entries; keep it to #{GUESS_SEASON_MAX}") if sy.length > GUESS_SEASON_MAX
          sy.each_with_index do |w, i|
            issues << err("awarenessEpisode.guess.wordList.seasonYear[#{i}] must be a short string (#{GUESS_WORD_MAX} characters at most)") if !w.is_a?(String) || w.strip.empty? || w.length > GUESS_WORD_MAX
          end
        end
      end
      ids
    end

    # Spray passes: exactly one of fromSlot (a real word-list slot) or literal, and an opensCount a roster can hold.
    def self.guess_spray_pass_checks(g, slot_ids, sample, issues)
      return unless g.key?('spray')

      spray = g['spray']
      unless spray.is_a?(Hash)
        issues << err('awarenessEpisode.guess.spray must be an object { passes, opensCount, note }')
        return
      end
      passes = spray['passes']
      if !passes.is_a?(Array) || passes.empty?
        issues << err('awarenessEpisode.guess.spray.passes must be a list of { id, fromSlot | literal }')
        passes = []
      end
      issues << err("awarenessEpisode.guess.spray.passes has #{passes.length} entries; keep it to #{GUESS_PASSES_MAX}") if passes.length > GUESS_PASSES_MAX
      seen = []
      passes.each_with_index do |pass, i|
        w = "awarenessEpisode.guess.spray.passes[#{i}]"
        unless pass.is_a?(Hash)
          issues << err("#{w} must be an object { id, fromSlot | literal }")
          next
        end
        issues << err("#{w}.id is missing") if Mail.blank?(pass['id'])
        issues << err("#{w}.id '#{pass['id']}' is used by an earlier pass") if pass['id'] && seen.include?(pass['id'])
        seen << pass['id']
        from = pass.key?('fromSlot')
        lit = pass.key?('literal')
        if from == lit
          issues << err("#{w} must have exactly one of fromSlot (a wordList slot) or literal (an authored string), not #{from ? 'both' : 'neither'}")
        elsif from
          issues << err("#{w}.fromSlot '#{pass['fromSlot']}' is not a wordList.slots id") if Mail.blank?(pass['fromSlot']) || !slot_ids.include?(pass['fromSlot'])
        elsif !pass['literal'].is_a?(String) || pass['literal'].strip.empty? || pass['literal'].length > GUESS_WORD_MAX
          issues << err("#{w}.literal must be a short made-up string (#{GUESS_WORD_MAX} characters at most)")
        end
      end
      count = spray['opensCount']
      if !count.is_a?(Integer) || count.negative?
        issues << err('awarenessEpisode.guess.spray.opensCount must be a whole number, 0 or more (how many accounts open; shown as a count, never named)')
      elsif !sample.empty? && count > sample.length
        issues << err("awarenessEpisode.guess.spray.opensCount is #{count} but the roster sample has #{sample.length} accounts")
      end
    end

    # mode "stuff" (and the stuff panel of "spray"): masked rows of { label, opens } and nothing else. A
    # row never carries an address or a password: the label is a generic account name.
    def self.guess_stuff_checks(g, required: true)
      issues = []
      if required
        %w[patternSlots reuseStep commonList target].each do |k|
          issues << err("awarenessEpisode.guess.#{k} belongs to mode \"target\"; a mode \"stuff\" block reads only stuff") if g.key?(k)
        end
        issues << err('awarenessEpisode.guess.mode is "stuff" but there is no awarenessEpisode.guess.stuff block') unless g.key?('stuff')
      end
      return issues unless g.key?('stuff')

      stuff = g['stuff']
      return issues + [err('awarenessEpisode.guess.stuff must be an object { rows, note }')] unless stuff.is_a?(Hash)

      rows = stuff['rows']
      if !rows.is_a?(Array) || rows.empty?
        issues << err('awarenessEpisode.guess.stuff.rows must be a list of { label, opens }')
        rows = []
      end
      issues << err("awarenessEpisode.guess.stuff.rows has #{rows.length} entries; keep it to #{GUESS_STUFF_MAX}") if rows.length > GUESS_STUFF_MAX
      rows.each_with_index do |row, i|
        w = "awarenessEpisode.guess.stuff.rows[#{i}]"
        unless row.is_a?(Hash)
          issues << err("#{w} must be an object { label, opens }")
          next
        end
        extra = (row.keys - %w[label opens]).reject { |k| k.to_s.start_with?('_') }
        issues << err("#{w} carries #{extra.join(', ')}; a stuffing row is only { label, opens }, with no value of any kind") unless extra.empty?
        label = row['label']
        if !label.is_a?(String) || label.strip.empty? || label.length > GUESS_LABEL_MAX
          issues << err("#{w}.label must be a short generic account name (#{GUESS_LABEL_MAX} characters at most)")
        elsif label.match?(/[@:=]/)
          issues << err("#{w}.label #{label.inspect} looks like an address or an address-and-password pair; use a generic account name such as 'Supplier portal login'")
        end
        issues << err("#{w}.opens must be true or false") unless [true, false].include?(row['opens'])
      end
      issues << warn_('awarenessEpisode.guess.stuff has no row that opens; nothing in the stuffing panel shows a reused password') if !rows.empty? && rows.none? { |r| r.is_a?(Hash) && r['opens'] == true }
      issues
    end

    # No key in the block names a credential: the guesser holds authored guesses, never a password field.
    # Carries the resolver Node down the recursion so a credential-named key is flagged unless it is a
    # genuine author note; a credential-named "_" key that is an id or sits in free data is still caught.
    def self.guess_credential_checks(node, path, snode = :root)
      snode = BreakEscape::ScenarioSchema.at('#/definitions/socialAwarenessEpisode/properties/guess') if snode == :root
      case node
      when Hash
        node.flat_map do |k, v|
          here = "#{path}.#{k}"
          named = k.to_s.match?(CREDENTIAL_KEY) && !BreakEscape::AuthorNotes.note?(snode, k.to_s)
          (named ? [err("#{here} looks like a credential field; the guesser holds authored guesses only, never a password, secret or hash")] : []) +
            guess_credential_checks(v, here, BreakEscape::ScenarioSchema.child(snode, k.to_s))
        end
      when Array
        inode = BreakEscape::ScenarioSchema.item(snode)
        node.each_with_index.flat_map { |v, i| guess_credential_checks(v, "#{path}[#{i}]", inode) }
      else
        []
      end
    end

    # ---- the sort drill (ENG-11) ---------------------------------------------------

    SORT_DRILL_BINS = (2..4)

    # `sortDrill` runs first inside the defend stage. Its bins, cards and scoring are data; the lints
    # keep every card answerable (an answer naming a real bin) and a scored drill tied to a key.
    def self.sort_drill_checks(ep)
      d = ep['sortDrill']
      return [err('sortDrill must be an object { bins, cards, scored?, ... }')] unless d.is_a?(Hash)

      issues = []
      stages = ep['stages']
      if check_mission?(ep) || !(stages.is_a?(Array) && stages.include?('defend'))
        issues << err("sortDrill runs inside the defend stage; this episode's stages #{stages.inspect} have none to host it")
      end
      issues.concat(sort_drill_config_checks(d))
    end

    # The drill's own rules, shared by an episode and a social.exercises entry.
    def self.sort_drill_config_checks(d)
      return [err('sortDrill must be an object { bins, cards, scored?, ... }')] unless d.is_a?(Hash)

      issues = []
      bins = d['bins']
      ids = []
      if bins.is_a?(Array) && SORT_DRILL_BINS.cover?(bins.length)
        bins.each_with_index do |b, i|
          unless b.is_a?(Hash) && !Mail.blank?(b['id']) && !Mail.blank?(b['label'])
            issues << err("sortDrill.bins[#{i}] needs a non-empty id and label")
            next
          end
          issues << err("sortDrill.bins: id '#{b['id']}' is used more than once") if ids.include?(b['id'])
          ids << b['id']
        end
      else
        issues << err("sortDrill.bins must hold #{SORT_DRILL_BINS.first} to #{SORT_DRILL_BINS.last} bins (a sort needs a choice, and more than four will not fit a row)")
      end
      scored = d['scored']
      issues << err('sortDrill.scored must be true or false') unless [true, false].include?(scored)
      if scored == true
        issues << err("sortDrill is scored but names no answerKeyProfile; say which answer key the cards' answers come from") if Mail.blank?(d['answerKeyProfile'])
      elsif scored == false
        %w[answerKeyProfile alwaysScoresBin].each do |k|
          issues << warn_("sortDrill.#{k} is set on an unscored drill; it is never read") if d.key?(k)
        end
      end
      if d.key?('alwaysScoresBin') && !ids.include?(d['alwaysScoresBin'])
        issues << err("sortDrill.alwaysScoresBin '#{d['alwaysScoresBin']}' is not one of the bins (#{ids.join(', ')})")
      end
      if d.key?('acceptable')
        acc = d['acceptable']
        if !acc.is_a?(Array) || acc.empty?
          issues << err('sortDrill.acceptable must be a non-empty array of bin ids')
        else
          acc.each { |a| issues << err("sortDrill.acceptable '#{a}' is not one of the bins (#{ids.join(', ')})") unless ids.include?(a) }
        end
        issues << warn_('sortDrill.acceptable is set on an unscored drill; it is never read') if scored == false
      end
      if d.key?('retryWrong') && ![true, false].include?(d['retryWrong'])
        issues << err('sortDrill.retryWrong must be true or false')
      end
      issues.concat(sort_drill_card_checks(d, ids))
      issues
    end

    def self.sort_drill_card_checks(d, ids)
      cards = d['cards']
      return [err('sortDrill.cards must be a non-empty array')] unless cards.is_a?(Array) && !cards.empty?

      issues = []
      seen = []
      answered = []
      drawable = 0
      cards.each_with_index do |c, i|
        unless c.is_a?(Hash)
          issues << err("sortDrill.cards[#{i}] must be an object")
          next
        end
        cw = "sortDrill.cards[#{c['id'] || i}]"
        issues << err("#{cw} has no id") if Mail.blank?(c['id'])
        issues << err("sortDrill.cards: id '#{c['id']}' is used more than once") if !Mail.blank?(c['id']) && seen.include?(c['id'])
        seen << c['id']
        issues << err("#{cw}.situation is empty or missing; the card would show nothing") if Mail.blank?(c['situation'])
        issues << err("#{cw}.reason is empty or missing; every drop shows its reason") if Mail.blank?(c['reason'])
        answers = Array(c['answer'])
        if answers.empty?
          issues << err("#{cw}.answer is missing; name a bin id (or a list of bin ids)")
        else
          answers.each { |a| issues << err("#{cw}.answer '#{a}' is not one of the bins (#{ids.join(', ')})") unless ids.include?(a) }
          issues << err("#{cw}.answer lists the same bin twice") if answers.uniq.length != answers.length
          answered << answers.first
        end
        if c.key?('acceptable')
          accept = c['acceptable']
          if !accept.is_a?(Array)
            # An empty array is allowed: it switches the drill-level acceptable off for this card.
            issues << err("#{cw}.acceptable must be an array of bin ids (an empty array switches off the drill default)")
          else
            accept.each do |a|
              issues << err("#{cw}.acceptable '#{a}' is not one of the bins (#{ids.join(', ')})") unless ids.include?(a)
              issues << warn_("#{cw}.acceptable '#{a}' is already an answer, so it is simply right, not cautious") if answers.include?(a)
            end
          end
          issues << warn_("#{cw}.acceptable is set on an unscored drill; it is never read") if d['scored'] == false
        end
        issues.concat(sort_drill_wrong_reason_checks(d, c, cw, ids, answers)) if c.key?('wrongReasons')
        if c['locked'] == true
          issues << err("#{cw} is locked but has more than one accepted answer; a locked card has one fixed answer") if answers.length > 1
          issues << err("#{cw} is locked and confirmed: false; a locked card is always drawn") if c['confirmed'] == false
        end
        drawable += 1 if c['locked'] == true || c['confirmed'] != false
      end
      issues << err('sortDrill has no confirmed card to draw') if drawable.zero?
      rules = d['drawRules']
      count = d['drawCount']
      if count && !(count.is_a?(Integer) && count >= 1)
        issues << err('sortDrill.drawCount must be a whole number of cards, 1 or more')
      elsif count && rules.is_a?(Hash) && rules['oneOfEachAnswer'] == true && count < answered.uniq.length
        issues << err("sortDrill.drawCount #{count} is below the #{answered.uniq.length} bins the cards answer, so oneOfEachAnswer cannot hold")
      end
      issues
    end

    # A card's wrongReasons (retryWrong drills): one line per wrong bin, never for an answer bin, and
    # never naming an answer bin's label (the retry must not give the answer away).
    def self.sort_drill_wrong_reason_checks(drill, card, where, ids, answers)
      wr = card['wrongReasons']
      return [err("#{where}.wrongReasons must be an object { <binId>: line }")] unless wr.is_a?(Hash)

      issues = []
      issues << warn_("#{where}.wrongReasons is set but the drill has no retryWrong: true; it is never shown") unless drill['retryWrong'] == true
      labels = Array(drill['bins']).select { |b| b.is_a?(Hash) && answers.include?(b['id']) }.map { |b| b['label'].to_s }
      # Bins that settle the card without being an answer (scored drills only; see settles() in the model).
      cautious = drill['scored'] == true ? Array(card.key?('acceptable') ? card['acceptable'] : drill['acceptable']) + [drill['alwaysScoresBin']] : []
      wr.each do |bin, line|
        issues << err("#{where}.wrongReasons '#{bin}' is not one of the bins (#{ids.join(', ')})") unless ids.include?(bin)
        issues << warn_("#{where}.wrongReasons '#{bin}' is an answer bin; it is never shown") if answers.include?(bin)
        issues << warn_("#{where}.wrongReasons '#{bin}' is a bin that settles the card (acceptable or alwaysScoresBin); it is never shown") if !answers.include?(bin) && cautious.include?(bin)
        issues << err("#{where}.wrongReasons '#{bin}' must be a non-empty line") if Mail.blank?(line)
        next unless line.is_a?(String)

        # Whole words only: a bin called "AAA" or "Post" is not given away by "AAAA" or "postpone".
        named = labels.find { |l| !l.empty? && line.match?(/(?<![[:alnum:]])#{Regexp.escape(l)}(?![[:alnum:]])/i) }
        issues << warn_("#{where}.wrongReasons '#{bin}' names the right bin (#{named}); say why this bin does not fit instead") if named
      end
      issues
    end

    # ---- the concern form (ENG-12) -------------------------------------------------

    CONCERN_KINDS = %w[what when where who].freeze

    # `concernForm` runs inside the defend stage (after any sortDrill, before the triage set). The lints
    # keep every fact chip usable (a known kind, a unique id) and the minimum reachable.
    def self.concern_form_checks(ep, ctx = nil)
      f = ep['concernForm']
      return [err('concernForm must be an object { factChips, conclusionChips?, guidance?, minFacts? }')] unless f.is_a?(Hash)

      issues = []
      stages = ep['stages']
      if check_mission?(ep) || !(stages.is_a?(Array) && stages.include?('defend'))
        issues << err("concernForm runs inside the defend stage; this episode's stages #{stages.inspect} have none to host it")
      end
      issues.concat(concern_form_config_checks(f, ctx))
    end

    # CA R5 E2: the debrief and flip copy keys that may be a conditional array of { condition?, text }
    # (utils/global-condition.js resolveCopyStrings). Optional lines (habitLine, voicePanel) may hide
    # when no entry holds; every other key falls back to its default, so a missing fallback only warns.
    CONDITIONAL_COPY_KEYS = %w[flipHeading flipIntro flipDefenderLine flipDefenderLineNoSpray flipNoSend noBlameLine noBlameLineCritical
                               mondayCard habitLine defendOnly allRight allPhishRight flipMissed flipLandedNoTells flipMissedHeading
                               flipPageIntro flipPageHeading flipCallIntro flipGuessIntro flipGuessIntroNoSpray flipMontageIntro flipHaulHeading voicePanel].freeze
    HIDEABLE_COPY_KEYS = %w[habitLine voicePanel].freeze

    def self.conditional_copy_key_checks(ctx, strings)
      issues = []
      CONDITIONAL_COPY_KEYS.each do |key|
        list = strings[key]
        next unless list.is_a?(Array)

        label = "strings.#{key}"
        issues.concat(copy_array_checks(ctx, label, list).reject { |i| HIDEABLE_COPY_KEYS.include?(key) && i.to_s.include?('would see no line') })
        next unless HIDEABLE_COPY_KEYS.include?(key)

        issues.concat(list.each_with_index.filter_map do |e, i|
          warn_("#{label}[#{i}].heading must be a string") if e.is_a?(Hash) && e.key?('heading') && !e['heading'].is_a?(String)
        end)
      end
      issues
    end

    # m-14: strings.defendIntro and concernForm.strings.launchText may be an array of { condition?, text };
    # the first entry whose condition holds is shown. Each condition gets the engine's grammar check.
    def self.copy_array_checks(ctx, label, list)
      issues = []
      issues << err("#{label} is an empty list; the line would show nothing") if list.empty?
      list.each_with_index do |entry, i|
        ew = "#{label}[#{i}]"
        unless entry.is_a?(Hash)
          issues << err("#{ew} must be an object { condition?, text }")
          next
        end
        issues << err("#{ew}.text is empty or missing") if !entry['text'].is_a?(String) || entry['text'].strip.empty?
        issues.concat(ValidateSocial::Triage.copy_condition_checks(ctx, ew, entry['condition'])) if entry.key?('condition')
      end
      if list.any? && list.all? { |e| e.is_a?(Hash) && e.key?('condition') }
        issues << warn_("every #{label} entry has a condition; a learner for whom none holds would see no line")
      end
      issues
    end

    # The form's own rules, shared by an episode and a social.exercises entry. `kinds` (a list of ids
    # or { id, label }) replaces the default four; a chip's kind must be one of them.
    #
    # `declared:` is the scenario's declared globals (a Hash keyed by name), passed by the exercise
    # lint, which has the scenario. With it, a chip's `showIf` must name a declared global. The episode
    # caller passes none and skips that one check; the showIf shape and `feedback` are checked either way.
    def self.concern_form_config_checks(f, ctx = nil, declared: nil)
      return [err('concernForm must be an object { factChips, conclusionChips?, guidance?, minFacts? }')] unless f.is_a?(Hash)

      issues = []
      lt = f.dig('strings', 'launchText') if f['strings'].is_a?(Hash)
      issues.concat(copy_array_checks(ctx, 'concernForm.strings.launchText', lt)) if lt.is_a?(Array)
      kinds = CONCERN_KINDS
      if f.key?('kinds')
        listed = f['kinds']
        if !listed.is_a?(Array) || listed.empty?
          issues << err('concernForm.kinds must be a non-empty array of kind ids (or { id, label }); leave it out for what, when, where, who')
        else
          kinds = []
          listed.each_with_index do |k, i|
            id = k.is_a?(Hash) ? k['id'] : k
            if !id.is_a?(String) || !id.match?(/\A[a-z][a-z0-9_]*\z/)
              issues << err("concernForm.kinds[#{i}] needs a lower-case id (letters, digits, underscore)")
              next
            end
            issues << err("concernForm.kinds: id '#{id}' is used more than once") if kinds.include?(id)
            kinds << id
          end
        end
      end
      chips = f['factChips']
      ids = []
      if chips.is_a?(Array) && !chips.empty?
        chips.each_with_index do |c, i|
          unless c.is_a?(Hash) && !Mail.blank?(c['id']) && !Mail.blank?(c['label'])
            issues << err("concernForm.factChips[#{i}] needs a non-empty id and label")
            next
          end
          cw = "concernForm.factChips[#{c['id']}]"
          issues << err("#{cw}.kind '#{c['kind']}' is not one of #{kinds.join(', ')}") unless kinds.include?(c['kind'])
          issues << err("concernForm.factChips: id '#{c['id']}' is used more than once") if ids.include?(c['id'])
          ids << c['id']
          issues.concat(concern_chip_extras_checks(c, cw, declared))
        end
      else
        issues << err('concernForm.factChips must be a non-empty array; the learner builds the report from facts')
      end
      conclusions = f['conclusionChips']
      unless conclusions.nil? || conclusions.is_a?(Array)
        issues << err('concernForm.conclusionChips must be an array')
        conclusions = nil
      end
      (conclusions || []).each_with_index do |c, i|
        unless c.is_a?(Hash) && !Mail.blank?(c['id']) && !Mail.blank?(c['label'])
          issues << err("concernForm.conclusionChips[#{i}] needs a non-empty id and label")
          next
        end
        issues << err("concernForm.conclusionChips: id '#{c['id']}' is also used by another chip") if ids.include?(c['id'])
        ids << c['id']
        issues.concat(concern_chip_extras_checks(c, "concernForm.conclusionChips[#{c['id']}]", declared))
      end
      prefilled = (conclusions || []).select { |c| c.is_a?(Hash) && c['prefilled'] == true }
      if prefilled.length > 1
        issues << err("concernForm.conclusionChips: only one conclusion chip may be prefilled (a form keeps one); found #{prefilled.map { |c| "'#{c['id']}'" }.join(', ')}")
      end
      if f.key?('minFacts')
        min = f['minFacts']
        fact_count = chips.is_a?(Array) ? chips.length : 0
        if !(min.is_a?(Integer) && min >= 1)
          issues << err('concernForm.minFacts must be a whole number, 1 or more')
        elsif min > fact_count
          issues << err("concernForm.minFacts #{min} is more than the #{fact_count} fact chips, so no report could be complete")
        end
      end
      issues
    end

    # A chip's opt-in `showIf` (a global's name, or a { name: value } object) and `feedback` (a
    # non-empty string). A showIf name must be a declared global when the caller knows them.
    def self.concern_chip_extras_checks(c, where, declared)
      issues = []
      if c.key?('showIf')
        si = c['showIf']
        names = nil
        names = [si] if si.is_a?(String) && !Mail.blank?(si)
        names = si.keys if si.is_a?(Hash) && !si.empty? && si.keys.all? { |k| k.is_a?(String) && !Mail.blank?(k) }
        if names.nil?
          issues << err("#{where}.showIf must be a global's name or a { name: value } object")
        elsif declared.is_a?(Hash)
          names.each do |name|
            issues << err("#{where}.showIf names '#{name}', which is not declared in globalVariables; the chip would never show") unless declared.key?(name)
          end
        end
      end
      issues << err("#{where}.feedback must be a non-empty string") if c.key?('feedback') && (!c['feedback'].is_a?(String) || Mail.blank?(c['feedback']))
      issues << err("#{where}.prefilled must be true or false") if c.key?('prefilled') && ![true, false].include?(c['prefilled'])
      issues
    end

    # ---- the privacy-settings panel (ENG-13) ---------------------------------------

    PRIVACY_STATES = %w[open tight].freeze
    PRIVACY_SECRET_KEY = /pass(word)?|secret|credential|token/i.freeze

    # ---- the reception desk (ca12 walk-in, E1c) ------------------------------------

    DESK_ITEM_KEYS = %w[verdict flags done].freeze
    DESK_COMPANIONS = %w[practice sortDrill concernForm privacyPanel].freeze

    # D1: a full episode runs the desk too when its stages list defend and then debrief (the desk
    # finish opens the debrief in place). Mirrors deskModeOf in episode-model.js.
    def self.desk_variant_ok?(ep)
      return true if ep['variant'] == 'defendOnly'
      return false unless ep['variant'].nil? || ep['variant'] == 'full'

      stages = ep['stages'].is_a?(Array) ? ep['stages'] : []
      at = stages.index('defend')
      !at.nil? && stages.index('debrief').to_i > at && stages.include?('debrief')
    end

    # `defend.deskMode` { startGlobal, items: { <messageId>: { verdict, flags, done } } } makes the defend
    # stage a status panel: the learner's calls happen in the scenario's own conversations, which write
    # the named globals. The runner scores and saves the round when every `done` global is true. It
    # means nothing outside a defendOnly episode or a full one with defend then debrief, and every name it reads must be a declared global
    # (an undeclared name is not saved, so the round would never finish).
    def self.desk_mode_checks(ctx, ep, set)
      desk = ep.dig('defend', 'deskMode')
      return [] if desk.nil?
      return [err('defend.deskMode must be an object { startGlobal, items }')] unless desk.is_a?(Hash)

      issues = []
      unless desk_variant_ok?(ep)
        issues << err("defend.deskMode needs a defendOnly episode (variant 'defendOnly'), or a full episode whose stages list defend followed by debrief; this episode's defend stage opens the triage round")
      end
      desk_start = desk['startGlobal']
      if Mail.blank?(desk_start)
        issues << err('defend.deskMode.startGlobal is empty or missing; it is the global the runner writes when the desk opens (it starts the first visitor)')
      elsif !ctx.all_globals.key?(desk_start)
        issues << err("defend.deskMode.startGlobal '#{desk_start}' is not declared in globalVariables; an undeclared name is not saved (declare it false)")
      end
      items = desk['items']
      unless items.is_a?(Hash) && !items.empty?
        issues << err('defend.deskMode.items must be an object { <messageId>: { verdict, flags, done } } with at least one item')
        return issues
      end

      ids = Array(set['messages']).filter_map { |m| m['id'] if m.is_a?(Hash) } +
            Array(ep.dig('defend', 'calls')).filter_map { |c| c['id'] if c.is_a?(Hash) }
      seen = {}
      items.each do |mid, item|
        at = "defend.deskMode.items.#{mid}"
        issues << err("#{at} is not a message id of the defend set (#{ids.join(', ')})") unless ids.include?(mid)
        unless item.is_a?(Hash)
          issues << err("#{at} must be an object { verdict, flags, done }")
          next
        end
        DESK_ITEM_KEYS.each do |key|
          name = item[key]
          if Mail.blank?(name)
            issues << err("#{at}.#{key} is empty or missing; name the global the desk writes (#{key})")
            next
          end
          issues << err("#{at}.#{key} '#{name}' is not declared in globalVariables; an undeclared name is not saved") unless ctx.all_globals.key?(name)
          issues << err("#{at}.#{key} '#{name}' is also used by #{seen[name]}; each desk global belongs to one item and one role") if seen.key?(name)
          seen[name] = "#{at}.#{key}"
          default = ctx.all_globals[name]
          if key == 'done' && ctx.all_globals.key?(name) && default != false
            issues << warn_("#{at}.done '#{name}' is declared #{default.inspect}; the desk counts an item done when it is true, so declare it false")
          elsif key != 'done' && ctx.all_globals.key?(name) && default != ''
            issues << warn_("#{at}.#{key} '#{name}' is declared #{default.inspect}; the desk reads text here, so declare it \"\"")
          end
        end
      end
      issues << err("defend.deskMode.startGlobal '#{desk_start}' is also a desk item global (#{seen[desk_start]})") if seen.key?(desk_start)
      missing = ids - items.keys
      issues << warn_("defend.deskMode has no item for #{missing.join(', ')}; the desk never answers #{missing.length == 1 ? 'it' : 'them'}, so the round scores #{missing.length == 1 ? 'it' : 'them'} as unanswered") unless missing.empty?
      DESK_COMPANIONS.each do |key|
        has = key == 'practice' ? ep.dig('defend', 'practice') : ep[key]
        issues << warn_("defend.deskMode is set with #{key}; a desk-mode episode opens no triage round, so #{key} never runs") unless has.nil?
      end
      issues << warn_('defend.deskMode is set with facilitated: true; the desk finish does not pause for the group, so the facilitator pause never shows') if ep['facilitated'] == true
      post_defend = ep['stepAway'] == true ||
                    (ep['stepAways'].is_a?(Array) && ep['stepAways'].any? { |b| b.is_a?(Hash) && b['after'] == 'defend' })
      issues << warn_('defend.deskMode is set with a step-away beat after defend; the desk finish does not open it, so the beat panel never shows') if post_defend && ep['variant'] == 'defendOnly'
      issues
    end

    # `privacyPanel` runs in the defend stage and closes found facts in its own view (unscored,
    # view-only). Each setting must name facts the scenario declares, so it can never close a fact
    # the board does not know. A fact id may carry the `se_intel_` prefix or not.
    def self.privacy_panel_checks(ctx, ep)
      p = ep['privacyPanel']
      return [err('privacyPanel must be an object { settings, note? }')] unless p.is_a?(Hash)

      issues = []
      stages = ep['stages']
      if check_mission?(ep) || !(stages.is_a?(Array) && stages.include?('defend'))
        issues << err("privacyPanel runs inside the defend stage; this episode's stages #{stages.inspect} have none to host it")
      end
      issues.concat(privacy_panel_config_checks(ctx, p))
    end

    # The panel's own rules, shared by an episode and a social.exercises entry. A fact is declared in
    # social.intelFacts or in the panel's own `facts`.
    def self.privacy_panel_config_checks(ctx, p)
      return [err('privacyPanel must be an object { settings, note? }')] unless p.is_a?(Hash)

      issues = []
      social = ctx.json['social'].is_a?(Hash) ? ctx.json['social'] : {}
      declared = social['intelFacts'].is_a?(Hash) ? social['intelFacts'].keys : []
      if p.key?('facts')
        if p['facts'].is_a?(Hash)
          p['facts'].each do |fid, fact|
            issues << err("privacyPanel.facts['#{fid}'] needs a non-empty text") unless fact.is_a?(Hash) && !Mail.blank?(fact['text'])
            declared << fid.to_s.sub(/\Ase_intel_/, '')
          end
        else
          issues << err('privacyPanel.facts must be an object { <fact id>: { text, reduceNote? } }')
        end
      end
      settings = p['settings']
      return issues << err('privacyPanel.settings must be a non-empty array') unless settings.is_a?(Array) && !settings.empty?

      seen = []
      settings.each_with_index do |s, i|
        unless s.is_a?(Hash)
          issues << err("privacyPanel.settings[#{i}] must be an object")
          next
        end
        w = "privacyPanel.settings[#{s['id'] || i}]"
        issues << err("#{w} needs a non-empty id") if Mail.blank?(s['id'])
        issues << err("privacyPanel.settings: id '#{s['id']}' is used more than once") if !Mail.blank?(s['id']) && seen.include?(s['id'])
        seen << s['id']
        issues << err("#{w}.label is empty or missing") if Mail.blank?(s['label'])
        if s.key?('default') && !PRIVACY_STATES.include?(s['default'])
          issues << err("#{w}.default #{s['default'].inspect} must be 'open' or 'tight'")
        end
        s.each_key do |k|
          issues << err("#{w}.#{k} looks like a credential field; the panel is a teaching view and never holds one") if k.to_s.match?(PRIVACY_SECRET_KEY)
        end
        closes = s['closesFacts']
        unless closes.is_a?(Array) && !closes.empty?
          issues << err("#{w}.closesFacts must be a non-empty array of se_intel_* fact ids")
          next
        end
        closes.each do |f|
          id = f.is_a?(String) ? f.sub(/\Ase_intel_/, '') : nil
          if id.nil? || id.empty?
            issues << err("#{w}.closesFacts holds an entry that is not a fact id")
          elsif !declared.include?(id)
            issues << err("#{w}.closesFacts: '#{f}' is not a declared social.intelFacts id or privacyPanel.facts id (#{declared.empty? ? 'none are declared' : declared.join(', ')}); the panel would close nothing")
          end
        end
        dup = closes.select { |f| f.is_a?(String) }.map { |f| f.sub(/\Ase_intel_/, '') }
        issues << warn_("#{w}.closesFacts names the same fact more than once") if dup.uniq.length != dup.length
      end
      issues
    end

    # ---- check missions: the set binds to defend.stage (S5.2) ----------------------

    def self.check_mission_checks(ctx, ep, set)
      issues = []
      stage = ep.dig('defend', 'stage')
      if set.key?('stage') && CHECK_STAGES.include?(stage) && set['stage'] != stage
        issues << err("defend set '#{set['id']}' has stage #{set['stage'].inspect} but defend.stage is #{stage.inspect}; a check mission runs its set at the one stage it names")
      end
      if set.key?('pairedWith')
        partner = Mail.hash_list(ctx.social['triageSets']).find { |t| t['id'] == set['pairedWith'] }
        if partner
          issues << err("defend set '#{set['id']}' has pairedWith '#{set['pairedWith']}', which is in the same game; a check mission holds one form, and its partner form is a separate mission")
        end
      end
      issues.concat(pre_redeclared(ctx)) if stage == 'post'
      issues
    end

    # A pre export the post check imports must not also be declared in its own globalVariables
    # (carry-over rejects the collision; this names the cause). Reads the original declaration from
    # ctx.raw, because prepare_carry_over_globals has already merged the imports into globalVariables.
    def self.pre_redeclared(ctx)
      return [] if ctx.raw.nil?

      declared = begin
        g = JSON.parse(ctx.raw)['globalVariables']
        g.is_a?(Hash) ? g.keys : []
      rescue JSON::ParserError
        []
      end
      imported = Array(ctx.imports || ctx.json['importGlobals']).select { |e| e.is_a?(Hash) }.filter_map { |e| ValidateSocial.import_name(e) }
      (declared & imported).map do |n|
        err("the post check declares '#{n}' in globalVariables and also imports it; the import declares it, so leave the declaration out")
      end
    end

    # ---- check missions: carry-over (S5.2) -----------------------------------------

    def self.carry_over_checks(ctx, ep, set)
      stage = ep.dig('defend', 'stage')
      case stage
      when 'pre' then pre_exports(ctx, set)
      when 'post' then post_imports(ctx)
      else []
      end
    end

    def self.pre_exports(ctx, set)
      prefix = set.dig('outcome', 'setGlobalPrefix').to_s.gsub('{stage}', 'pre')
      names = %w[percent reportRate complete].map { |s| "#{prefix}#{s}" }
      exports = Array(ctx.json['exportGlobals'])
      names.reject { |n| exports.include?(n) }.map do |n|
        err("the pre check does not list '#{n}' in exportGlobals; the post check could not import its baseline")
      end
    end

    def self.post_imports(ctx)
      imports = Array(ctx.imports || ctx.json['importGlobals']).select { |e| e.is_a?(Hash) }
      issues = []
      froms = []
      PRE_NAMES.each do |name|
        entry = imports.find { |e| e['var'] == name || e['as'] == name }
        if entry.nil?
          issues << err("the post check does not import '#{name}'; it needs the pre check's baseline for the comparison panel")
          next
        end
        froms << entry['from']
        issues << err("the import of '#{name}' has as: #{entry['as'].inspect}; it must be '#{name}' so the comparison reader finds it") unless entry['as'] == name
        issues << err("the import of '#{name}' has no from (the pre mission)") if Mail.blank?(entry['from'])
      end
      completed = imports.find { |e| e['completed'] == PRE_COMPLETED }
      if completed.nil?
        issues << err("the post check has no import with completed: \"#{PRE_COMPLETED}\"; the no-baseline gate could not tell a missing pre check from a failed one")
      else
        froms << completed['from']
        issues << err("the \"#{PRE_COMPLETED}\" import has no from (the pre mission)") if Mail.blank?(completed['from'])
      end
      froms = froms.compact.uniq
      issues << err("the post check imports from more than one mission (#{froms.join(', ')}); the baseline comes from one pre mission") if froms.length > 1
      issues
    end
  end
end
