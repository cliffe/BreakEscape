module BreakEscape
  # POST deduction/ask (ENGINE_PLAN_B.md 3.2, BE0's rulings of 27 Dec): the player asks one person of a topic-clue case
  # what they know of another (or of themselves) on one topic. The server answers from the stored deal through
  # TopicClues.answer (innocents truthfully, a cultist about a cultist with a clue nobody holds), stores the answer in
  # the case record's `heard` list and replays it for ever. Hearsay never becomes a held cell.
  #
  # Record keys (player_state['deduction'], server-written only):
  #   asked  { "speaker/about/topic" => n }   one entry per answer given
  #   heard  [ { n, about, topic, clue, text, line, how: "heard", from, channel, place? } ]   n counts from 1
  #
  # A refusal for cap, closed case, email (not_open: not built yet), missing opener, reach or closed talk is
  # 200 { asked: false, reason } and spends
  # nothing (out_of_reach also covers a speaker knocked out, departed or accused; talk_closed a wrong-name close or
  # the scenario's talkClosed scene); 422 is for malformed input only. The question, cap and cost count per NEW answer; a replay costs nothing.
  # With topicClues.influence (TopicInfluence) the opener, cap and askCost give way to a price in influence.
  # Nothing in any answer says whether it was true: truth and lie answers carry the same keys.
  module TopicAsk
    extend ActiveSupport::Concern

    ASK_CHANNELS = %w[person phone email].freeze
    ASK_PARAM_MAX = 64

    # The pure line composer (BE0's "Voices" ruling): with chat.frames for the speaker and topic, one frame (chosen by
    # the stored seed and the question alone, never by whether the answer is true) filled with the clue's `x` and the
    # subject's name and pronouns; else the clue's `said` (or `saidSelf` about oneself). `subject` is
    # { 'name' =>, 'pronouns' => [she, her, his] }.
    def self.compose_line(data, deal, speaker:, about:, topic:, clue:, subject:)
      tc = TopicClues.config(data) || {}
      self_answer = speaker == about
      entry = tc.dig('clues', clue)
      entry = {} unless entry.is_a?(Hash)
      frames = tc.dig('chat', 'frames', speaker, topic)
      list = frames.is_a?(Hash) ? frames[self_answer ? 'self' : 'other'] : nil
      list = list.is_a?(Array) ? list.select { |f| f.is_a?(String) && f.include?('{x}') } : []
      x = entry['x']
      return TopicClues.said_line(data, clue, self_answer: self_answer) if list.empty? || !x.is_a?(String) || x.empty?

      rng = Random.new(Zlib.crc32("#{deal['seed']}/frame/#{speaker}/#{about}/#{topic}"))
      frame = list[rng.rand(list.size)]
      she, her, his = self_answer ? %w[I me my] : subject['pronouns']
      # The frame's own {her} is the object form ("I saw {her}"); a {her} inside the thing is possessive ("on {her} wrist")
      line = fill_pronouns(frame.gsub('{x}', "\u0000"), she, her, subject['name'])
      thing = fill_pronouns(x, she, his, subject['name'])
      line = line.sub("\u0000", thing).delete("\u0000")
      line.empty? ? line : line[0].upcase + line[1..]
    end

    def self.fill_pronouns(text, she, her, name)
      text.gsub('{she}', she).gsub('{She}', she.capitalize).gsub('{her}', her).gsub('{Her}', her.capitalize)
          .gsub('{his}', her).gsub('{His}', her.capitalize).gsub('{name}', name.to_s)
    end

    # The answers already given ({} without any).
    def topic_asked
      rec = deduction_record
      rec.is_a?(Hash) && rec['asked'].is_a?(Hash) ? rec['asked'] : {}
    end

    # Real questions answered, per speaker (askCap). A relic request adds a heard entry of another kind (`how`).
    def topic_ask_counts
      topic_heard.each_with_object(Hash.new(0)) { |e, acc| acc[e['from']] += 1 if e['how'] == 'heard' }
    end

    # The heard list, in order ([] without any).
    def topic_heard
      rec = deduction_record
      rec.is_a?(Hash) && rec['heard'].is_a?(Array) ? rec['heard'].select { |e| e.is_a?(Hash) } : []
    end

    # POST deduction/ask { speaker, about, topic, channel }. Returns { status:, body: }; saves on a new answer.
    def do_topic_ask!(params)
      return deduction_no_case unless deduction_case? && TopicClues.on?(scenario_data)

      deal = TopicClues.dealt(scenario_data)
      return { status: :conflict, body: { error: 'not_dealt' } } unless deal

      speaker, about, topic, channel = %w[speaker about topic channel].map { |k| params[k] }
      return { status: :unprocessable_entity, body: { error: 'bad request' } } unless topic_ask_params_ok?(speaker, about, topic, channel)

      key = "#{speaker}/#{about}/#{topic}"
      replay = topic_ask_replay(key)
      if replay
        with_influence_case(replay[:body])
        return replay
      end

      reason = topic_ask_refusal(speaker, channel)
      return { status: :ok, body: { asked: false, reason: reason } } if reason

      begin
        answer = TopicClues.answer(scenario_data, speaker: speaker, about: about, topic: topic, held: topic_certain_cells)
      rescue TopicClues::BadConfig
        return { status: :conflict, body: { error: 'not_dealt' } } # a deal that cannot answer (no dealt list, no lie)
      end
      # nothing left to tell: no entry, no cost, and nothing about any cell the player does not have
      return { status: :ok, body: { asked: false, reason: 'known' } } unless answer

      # after `known`, so "nothing left to tell" never looks like a lack of influence
      cost = influence_on? ? influence_cost(speaker == about ? 'self' : 'other') : nil
      if cost && cost > influence_of(speaker)
        return { status: :ok, body: { asked: false, reason: 'influence', need: cost, have: influence_of(speaker) } }
      end

      clue = answer['clue'] # the only part of the answer that leaves this method
      entry = topic_heard_entry(deal, speaker, about, topic, channel, clue)
      rec = deduction_record!
      rec['heard'] = topic_heard + [entry]
      rec['asked'] = topic_asked.merge(key => entry['n'])
      if cost
        influence_spend!(speaker, key, cost) # saved with the answer, so a reload cannot refund it
      else
        topic_ask_charge!
      end
      refresh_topic_clue_globals!
      save!
      body = { asked: true, heard: [entry.deep_dup], line: entry['line'] }
      body[:influence] = { speaker: speaker, have: influence_of(speaker), spent: cost } if cost
      { status: :ok, body: with_influence_case(body) }
    end

    # The cells the player has for certain: earned, and not only on someone's word (TOLD_HOWS).
    def topic_certain_cells
      deduction_earned_cells.reject { |id| BreakEscape::DeductionOrigins::TOLD_HOWS.include?(deduction_origin(id)&.dig('how')) }
    end

    # "about/topic" for every person and topic whose dealt cells are all certain: nobody can be asked for these. Built
    # from the player's own cells and the public tile counts only.
    def topic_known_keys
      tc = TopicClues.config(scenario_data)
      return [] unless tc && tc['tiles'].is_a?(Hash)

      certain = Set.new(topic_certain_cells)
      deduction_suspects.product(TopicClues::TOPICS).filter_map do |about, topic|
        n = tc['tiles'][topic]
        next unless n.is_a?(Integer) && n.positive?

        "#{about}/#{topic}" if (0...n).all? { |i| certain.include?(TopicClues.cell_id(about, topic, i)) }
      end
    end

    private

    def topic_ask_params_ok?(speaker, about, topic, channel)
      vals = [speaker, about, topic, channel]
      return false unless vals.all? { |v| v.is_a?(String) && !v.empty? && v.length <= ASK_PARAM_MAX }

      suspects = deduction_suspects
      suspects.include?(speaker) && suspects.include?(about) && TopicClues::TOPICS.include?(topic) &&
        ASK_CHANNELS.include?(channel)
    end

    # A stored answer: the same entry and line, nothing spent, whatever has happened since.
    def topic_ask_replay(key)
      n = topic_asked[key]
      return nil unless n

      entry = topic_heard.find { |e| e['n'] == n }
      return nil unless entry

      { status: :ok, body: { asked: true, repeat: true, heard: [entry.deep_dup], line: entry['line'] } }
    end

    # The first check a new question fails (plan B 3.2 rows 4 to 8), or nil.
    def topic_ask_refusal(speaker, channel)
      rec = deduction_record || {}
      return 'closed' if rec['closed'] == true || deduction_finale?
      return 'not_open' if channel == 'email' # asking by email is not built yet (review A minor 1)
      return 'no_opener' unless influence_on? || topic_opener_held?(speaker)
      return 'out_of_reach' if topic_speaker_gone?(speaker) || !topic_ask_reachable?(speaker, channel)
      return 'talk_closed' if npc_talk_closed?(speaker) || topic_talk_closed_by_scene?(speaker, channel)

      cap = TopicClues.config(scenario_data).dig('askCap', 'perSpeaker')
      return 'cap_reached' if !influence_on? && cap.is_a?(Integer) && topic_ask_counts[speaker] >= cap

      nil
    end

    # BE0's ruling: someone knocked out, gone (an errand's departure) or caught (accused) answers nobody, on any channel.
    def topic_speaker_gone?(speaker)
      npc_defeated?(speaker) || deduction_accusations.key?(speaker) || deduction_quest_departed_npcs.key?(speaker)
    end

    # The scenario's `talkClosed` block (talk-closed.js, read from the server's own globals): while `whenGlobal` is
    # true and `untilGlobal` (when named) is not, nobody talks in person, and by phone only its `phoneMembers` refuse.
    def topic_talk_closed_by_scene?(speaker, channel)
      cfg = scenario_data['talkClosed']
      return false unless cfg.is_a?(Hash) && cfg['whenGlobal'].is_a?(String) && !cfg['whenGlobal'].empty?
      return false unless global_true?(cfg['whenGlobal'])

      until_g = cfg['untilGlobal']
      return false if until_g.is_a?(String) && !until_g.empty? && global_true?(until_g)
      return true unless channel == 'phone'

      members = cfg['phoneMembers']
      contact = TopicClues.config(scenario_data).dig('contacts', speaker)
      phone = contact.is_a?(Hash) ? contact['phone'] : nil
      members.is_a?(Array) && (members.include?(speaker) || (phone.is_a?(String) && members.include?(phone)))
    end

    # In person: met, and the player stands in a room the speaker is in now (client-reported currentRoom; the scenario
    # placement with npcs_added and npcs_removed applied, npc_in_room?). A needs walker may be anywhere next door, so
    # for one a room adjacent to its placement counts too, the carry rule's bound (npc_can_reach_room?). By phone: the
    # case lists a phone contact and that contact or the speaker has been met.
    def topic_ask_reachable?(speaker, channel)
      contact = TopicClues.config(scenario_data).dig('contacts', speaker)
      contact = {} unless contact.is_a?(Hash)
      case channel
      when 'person'
        room = player_state['currentRoom']
        npc_encountered?(speaker) && room.is_a?(String) &&
          (npc_in_room?(speaker, room) || (needs_npc_ids.include?(speaker) && npc_can_reach_room?(speaker, room)))
      when 'phone'
        phone = contact['phone']
        phone.is_a?(String) && !phone.empty? && (npc_encountered?(phone) || npc_encountered?(speaker))
      else false # email is refused as not_open before this
      end
    end

    def topic_heard_entry(deal, speaker, about, topic, channel, clue)
      origin = talk_origin(speaker, how: 'heard', channel: channel)
      entry = { 'n' => topic_heard.size + 1, 'about' => about, 'topic' => topic, 'clue' => clue,
                'text' => TopicClues.config(scenario_data).dig('clues', clue, 'text').to_s,
                'line' => TopicAsk.compose_line(scenario_data, deal, speaker: speaker, about: about, topic: topic,
                                                                     clue: clue, subject: topic_subject(about)).to_s,
                'how' => 'heard', 'from' => speaker, 'channel' => channel }
      entry['place'] = origin['place'] if origin['place']
      entry
    end

    # The subject's display name and pronouns ([she, her, his]): the NPC's `gender`, else a male_/female_ sprite
    # sheet, else they (the rule of combat-input.js pastTalkingMessage).
    def topic_subject(about)
      npc = find_npc_in_scenario(about)
      npc = {} unless npc.is_a?(Hash)
      name = npc['displayName'] || npc['name'] || about
      gender = npc['gender'].to_s.downcase
      sheet = npc['spriteSheet'].to_s
      pronouns =
        if gender == 'female' || gender == 'f' || (gender.empty? && sheet.start_with?('female_')) then %w[she her her]
        elsif gender == 'male' || gender == 'm' || (gender.empty? && sheet.start_with?('male_')) then %w[he him his]
        else %w[they them their]
        end
      { 'name' => name.to_s, 'pronouns' => pronouns }
    end

    # askCost: the authored doom source, once per new answer. A missing doom record never blocks the answer.
    def topic_ask_charge!
      src = TopicClues.config(scenario_data).dig('askCost', 'doomSource')
      return unless src.is_a?(String) && !src.empty?

      res = apply_doom_source!(src, server: true)
      Rails.logger.info("[deduction] ask cost #{src} not applied: #{res[:reason]} (game #{id})") unless res[:applied]
    end
  end
end
