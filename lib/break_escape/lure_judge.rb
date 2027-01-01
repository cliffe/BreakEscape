# frozen_string_literal: true

module BreakEscape
  # The server's lure judge (docs: planning_notes/.../missions/LURE_JUDGE_PORT.md, rev 2; packet LJ-A).
  #
  # A deliberately narrow port of the browser judge (public/break_escape/js/systems/phish-rules.js,
  # evaluateMessage). It judges ONE target shape only: trusts exactly ["*"], requiredFactors exactly
  # ["pretextRelevant"], no `factors` array, no outcome.byChoice, no expectedLink / expectedAttachment,
  # no runsExecutable. For that shape the open check always passes (a trusted sender "*" opens at once)
  # and `landed` is judgePretext (phish-rules.js:340-351). Any other shape is `shape_errors` (the
  # validator turns those into errors on a `serverJudge: true` target) and is never judged here.
  #
  # The one thing the browser judge cannot do is know what the player really holds, so the server judge
  # adds `server_holds?` (LJ-01): a fact is held when it is in earned_fact_ids, OR a pickup trigger that
  # grants it names an item in the server inventory, OR a reached mailbox holds a seeded highlight that
  # grants it. The intel gate and every counted distinctive slot value go through it.
  #
  # Pure functions over string-keyed hashes (scenario_data is string-keyed); `game` is only duck-typed
  # (earned_fact_ids, scenario_data, player_state, found_mail_gates, found_mailbox_reached?).
  module LureJudge
    module_function

    DEFAULT_MIN_DISTINCT = 1

    # Why a target is not the judged shape; [] when it is. Used by the validator and by `judgeable?`.
    def shape_errors(target)
      return ['target is not an object'] unless target.is_a?(Hash)

      errs = []
      p = target['primedFor'].is_a?(Hash) ? target['primedFor'] : {}
      errs << 'primedFor.trusts must be exactly ["*"]' unless p['trusts'] == ['*']
      errs << 'requiredFactors must be exactly ["pretextRelevant"]' unless target['requiredFactors'] == ['pretextRelevant']
      errs << 'a `factors` array is not supported' if target.key?('factors')
      errs << 'outcome.byChoice is not supported' if target['outcome'].is_a?(Hash) && target['outcome'].key?('byChoice')
      errs << 'primedFor.expectedLink is not supported' if p.key?('expectedLink') || target.key?('expectedLink')
      errs << 'primedFor.expectedAttachment is not supported' if p.key?('expectedAttachment') || target.key?('expectedAttachment')
      errs << 'runsExecutable is not supported' if target.key?('runsExecutable')
      errs << 'primedFor.distinctiveValues must be a list of strings' unless Array(p['distinctiveValues']).any? && Array(p['distinctiveValues']).all?(String)
      errs
    end

    def judgeable?(target)
      shape_errors(target).empty?
    end

    # True when the subject id is one of the target's authored subjects. The subject is bounded, never
    # judged (requiresTemplate is not enforced: the client does not judge it either).
    def known_subject?(target, subject)
      Array(target['subjects']).any? { |s| s.is_a?(Hash) && s['id'] == subject }
    end

    # The value ids picked in the slots of a template (free text never appears), as judgePretext reads them.
    def slot_values(tpl, message)
      slots = message['slots'].is_a?(Hash) ? message['slots'] : {}
      Array(tpl.is_a?(Hash) ? tpl['slots'] : nil).filter_map do |s|
        v = s.is_a?(Hash) ? slots[s['id']] : nil
        v if v.is_a?(String) && !v.empty?
      end
    end

    # judgePretext. `held_values` (a Set/Array of value ids the player holds, from held_values(game)) is
    # nil for the pure parity form; given, a slot value that is not held does not count (an `implies`
    # value comes from the template itself, so it always counts).
    def judge_pretext(target, message, templates, held_values: nil)
      p = target['primedFor'].is_a?(Hash) ? target['primedFor'] : {}
      pick = message['templates'].is_a?(Hash) ? message['templates']['pretext'] : nil
      tpl = pick.is_a?(String) && templates.is_a?(Hash) ? templates[pick] : nil
      slot = slot_values(tpl, message)
      slot &= held_values.to_a unless held_values.nil?
      chosen = slot.dup
      Array(tpl.is_a?(Hash) ? tpl['implies'] : nil).each do |imp|
        chosen << imp['value'] if imp.is_a?(Hash) && imp['value'].is_a?(String) && !imp['value'].empty?
      end
      distinctive = Array(p['distinctiveValues'])
      n = chosen.uniq.count { |v| distinctive.include?(v) }
      need = p['minDistinct'].is_a?(Integer) && p['minDistinct'].positive? ? p['minDistinct'] : DEFAULT_MIN_DISTINCT
      n >= need
    end

    # The parity form: landed for the narrow shape, with no held checks. A message carrying a link, or an
    # attachment where attachments are not judged, is outside the shape (the browser judges those as
    # factors) and is not judged: nil. `attachments` says whether this scenario judges attachments (see
    # attachments_judged?); by default only a target whose own foothold names a network host does.
    # An ask that names an attachment (needsAttachment) with none attached is a miss, as in the browser.
    def landed?(target, message, templates, attachments: nil)
      return nil unless judgeable?(target)
      return nil if message['link'].is_a?(String) && !message['link'].empty?

      attachments = !foothold_host(target).nil? if attachments.nil?
      return nil if attachment?(message) && !attachments
      return false if attachment_missing?(message, templates)

      judge_pretext(target, message, templates)
    end

    # ---- what the player really holds (LJ-01) ---------------------------------------------------------

    # Is `fact` held, by any of the three server-known routes.
    def server_holds?(game, fact)
      fact = fact.to_s
      return false if fact.empty?
      return true if game.earned_fact_ids.include?(fact)
      return true if pickup_holds?(game, fact)

      mail_holds?(game, fact)
    end

    # Every fact id the scenario can grant that the player holds (cheap: the scenario's own fact table).
    def held_fact_ids(game)
      facts = game.scenario_data.is_a?(Hash) ? game.scenario_data.dig('social', 'intelFacts') : nil
      return [] unless facts.is_a?(Hash)

      facts.keys.select { |f| server_holds?(game, f) }
    end

    # The value ids offered by held facts' `provides` (the only source of a counted slot value).
    def held_values(game)
      facts = game.scenario_data.dig('social', 'intelFacts')
      return [] unless facts.is_a?(Hash)

      held_fact_ids(game).flat_map do |f|
        Array(facts[f].is_a?(Hash) ? facts[f]['provides'] : nil).filter_map { |pv| pv['value'] if pv.is_a?(Hash) && pv['value'].is_a?(String) }
      end.uniq
    end

    # True when every requiresIntelToAttempt fact of the target is held.
    def intel_held?(game, target)
      Array(target['requiresIntelToAttempt']).all? { |f| server_holds?(game, f) }
    end

    # The full server verdict: { ok:, landed:, reason: } (plus attachment: true when it landed with an
    # attachment that passed). `ok` false means the send is refused (not a miss).
    def verdict(game, target, message)
      return { ok: false, landed: false, reason: 'unsupported_target' } unless judgeable?(target)

      attachments = attachments_judged?(game.scenario_data)
      return { ok: false, landed: false, reason: 'unsupported_message' } if landed?(target, message, {}, attachments: attachments).nil?
      return { ok: false, landed: false, reason: 'bad_subject' } unless known_subject?(target, message['subject'])
      # M1: the pick must be one of THIS target's offered pretexts. The validator counts `implies` only from the
      # target's own templateSets.pretext, so another target's pretext (whose implies could name this target's
      # distinctive value) must never be judged here.
      return { ok: false, landed: false, reason: 'bad_pretext' } unless own_pretext?(target, message)
      # The ask, when one is named, must be one this target offers too: its needsAttachment gates the send.
      return { ok: false, landed: false, reason: 'bad_pretext' } unless own_ask?(target, message, game.scenario_data.dig('social', 'templates'))
      return { ok: false, landed: false, reason: 'intel_not_held' } unless intel_held?(game, target)

      templates = game.scenario_data.dig('social', 'templates') || {}
      landed = judge_pretext(target, message, templates, held_values: held_values(game))
      # An ask that names an attachment, sent with none, is a miss (the browser's attachmentPlausible).
      landed &&= !attachment_missing?(message, templates)
      attached = attachment?(message)
      landed &&= attachment_passes?(game.scenario_data, message, templates) if attached
      result = { ok: true, landed: landed, reason: landed ? 'landed' : 'missed' }
      result[:attachment] = true if attached && landed
      result
    end

    # ---- the attachment foothold (a landed attachment takes the person's computer) -------------------

    # The sign-in PC id a target's authored `foothold.networkHost` names, or nil (the opt-in).
    def foothold_host(target)
      fh = target.is_a?(Hash) ? target['foothold'] : nil
      host = fh.is_a?(Hash) ? fh['networkHost'] : nil
      host.is_a?(String) && !host.empty? ? host : nil
    end

    # True when any serverJudge target of the scenario names a network host. Then every serverJudge
    # target judges an attachment the same way, so the answer never tells which people have the setting;
    # a scenario with none refuses attachments as before.
    def attachments_judged?(scenario)
      targets = scenario.is_a?(Hash) ? scenario.dig('social', 'phishTargets') : nil
      list = targets.is_a?(Hash) ? targets.values : Array(targets)
      list.any? { |t| t.is_a?(Hash) && t['serverJudge'] == true && foothold_host(t) }
    end

    # The attachment kind the chosen ask template names (`needsAttachment`), or nil.
    def needed_attachment_kind(message, templates)
      ask = message['templates'].is_a?(Hash) ? message['templates']['ask'] : nil
      tpl = ask.is_a?(String) && templates.is_a?(Hash) ? templates[ask] : nil
      needed = tpl.is_a?(Hash) ? tpl['needsAttachment'] : nil
      needed.is_a?(String) && !needed.empty? ? needed : nil
    end

    # The ask names an attachment and the message carries none (the browser's 'missing').
    def attachment_missing?(message, templates)
      !attachment?(message) && !needed_attachment_kind(message, templates).nil?
    end

    def attachment?(message)
      message['attachment'].is_a?(String) && !message['attachment'].empty?
    end

    # Kinds a narrow target never opens: an executable needs a runsExecutable block (outside the
    # shape) and a link is not a file.
    REFUSED_ATTACHMENT_KINDS = %w[executable link].freeze

    # The attachment kind of an authored payload-kit item, from the kit only (never the body's own
    # attachmentKind claim), or nil.
    def attachment_kind(scenario, kit_id)
      kits = scenario.is_a?(Hash) ? scenario.dig('social', 'mailClient', 'payloadKit') : nil
      kit = Array(kits).find { |k| k.is_a?(Hash) && k['id'] == kit_id }
      kit.is_a?(Hash) && kit['kind'].is_a?(String) ? kit['kind'] : nil
    end

    # The browser's attachmentPlausible for this target shape (phish-rules.js judgeAttachment and
    # modeFor): an authored kit item, not an executable or a link, and the kind a chosen ask
    # template's `needsAttachment` names, when it names one.
    def attachment_passes?(scenario, message, templates)
      kits = scenario.is_a?(Hash) ? scenario.dig('social', 'mailClient', 'payloadKit') : nil
      return false unless Array(kits).any? { |k| k.is_a?(Hash) && k['id'] == message['attachment'] }

      kind = attachment_kind(scenario, message['attachment'])
      return false if REFUSED_ATTACHMENT_KINDS.include?(kind)

      needed = needed_attachment_kind(message, templates)
      needed ? kind == needed : true
    end

    def own_pretext?(target, message)
      pick = message['templates'].is_a?(Hash) ? message['templates']['pretext'] : nil
      pick.is_a?(String) && Array(target.dig('templateSets', 'pretext')).include?(pick)
    end

    # An ask, when the message names one, must be in the target's own templateSets.ask (a forged ask
    # from another target could drop the needsAttachment this target's asks carry). A message with no
    # ask is refused where one of the target's asks needs an attachment, for the same reason (the
    # composer always fills the ask in).
    def own_ask?(target, message, templates = {})
      offered = Array(target.dig('templateSets', 'ask'))
      pick = message['templates'].is_a?(Hash) ? message['templates']['ask'] : nil
      return pick.is_a?(String) && offered.include?(pick) unless pick.nil?

      offered.none? { |id| needed_attachment_kind({ 'templates' => { 'ask' => id } }, templates) }
    end

    def pickup_holds?(game, fact)
      item_ids = inventory_ids(game)
      return false if item_ids.empty?

      Array(game.scenario_data['triggers']).any? do |t|
        next false unless t.is_a?(Hash) && t['on'].to_s.start_with?('item_picked_up')

        id = t.dig('where', 'itemId')
        id.is_a?(String) && item_ids.include?(id) &&
          Array(t['actions']).any? { |a| a.is_a?(Hash) && a['type'] == 'grant_fact' && a['fact'] == fact }
      end
    end

    def inventory_ids(game)
      Array(game.player_state['inventory']).flat_map do |i|
        next [] unless i.is_a?(Hash)

        [i['id'], i.dig('scenarioData', 'id')].select { |x| x.is_a?(String) && !x.empty? }
      end
    end

    # The positive half of found_mail_claim_ok?: some seeded message whose highlight grants `fact` sits in
    # a reached mailbox. (found_mail_claim_ok? itself returns true when no seed grants the fact.)
    def mail_holds?(game, fact)
      mail = game.scenario_data.dig('social', 'mailClient')
      return false unless mail.is_a?(Hash)

      gates = game.found_mail_gates
      Array(mail['seededMessages']).any? do |m|
        m.is_a?(Hash) && Array(m['highlights']).any? { |h| h.is_a?(Hash) && h['grants'] == fact } &&
          game.found_mailbox_reached?(m['mailbox'], gates)
      end
    end
  end
end
