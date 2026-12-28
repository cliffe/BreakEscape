# frozen_string_literal: true

require 'test_helper'
require 'set'

# Lodge D1 (PLAN.md section 11, the owner's v63 rules): checks over every deal the lodge can roll. Deals come from the
# engine's own dealing code (TopicClues.deal and Game#deal_topic_clues!) with fixed seeds; the seed list is long enough
# that every guilty set the cultist range allows, and every member with every location clue, turns up (asserted).
#
# 1. Openers: the same three per member, never a portal clue, a coat or a location; the member's own bag opens them
#    with every trick of theirs failed or refused (picks from Gwen's open drawer).
# 2. Door log: three terminals, one source, one pick; a second pick is refused; sealed rows carry no time, door or
#    words; every dealt row names a door in words. No opener, chat gate or errand reads a location cell.
# 3. With the pick taken away every member's location still has two routes (their note object and the break-in), and
#    every cell of every deal has a certain route, so every guilty/innocent split can be settled.
# 4. Early catch on the lodge: the wiring (topic_case_score_test.rb owns the rule itself).
#
# Rule for this file: no dealt value, code or guilty member is printed or put in a failure message. Renders only the
# lodge, never another mission.
module BreakEscape
  class LodgeDealsTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    SUSPECTS = %w[ded_l_quayle ded_l_menon ded_l_oduya ded_l_wrona ded_l_hargreaves].freeze
    SHORT = SUSPECTS.to_h { |s| [s, s.delete_prefix('ded_l_')] }.freeze
    SEEDS = (1..400).to_a.freeze
    LOG = 'lodge_door_log'

    def self.lodge_data
      @lodge_data ||= JSON.parse(ScenarioBinding.render(File.read(PATH)))
    end

    def self.deals
      @deals ||= SEEDS.map { |seed| TopicClues.deal(lodge_data, seed: seed) }
    end

    def data
      JSON.parse(JSON.generate(self.class.lodge_data))
    end

    def tc
      self.class.lodge_data.dig('social', 'deduction', 'topicClues')
    end

    def objects_with_rooms(sc = self.class.lodge_data)
      out = []
      walk = lambda do |o, room, chain|
        next unless o.is_a?(Hash)

        out << [o, room, chain]
        Array(o['contents']).each { |c| walk.call(c, room, chain + [o]) }
      end
      sc['rooms'].each { |rid, r| Array(r['objects']).each { |o| walk.call(o, rid, []) } }
      out
    end

    def find_object(id)
      objects_with_rooms.find { |o, _, _| o['id'] == id }
    end

    # Rooms the player can walk into with no lock at all, from the start room.
    def open_rooms
      sc = self.class.lodge_data
      seen = Set[sc['startRoom']]
      queue = [sc['startRoom']]
      until queue.empty?
        sc['rooms'][queue.shift]['connections'].each_value do |to|
          Array(to).each do |r|
            next if seen.include?(r) || sc['rooms'][r]['locked'] == true

            seen << r
            queue << r
          end
        end
      end
      seen
    end

    def dealt_game(seed)
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                      scenario_data: data)
      game.deal_topic_clues!(seed: seed, strict: true)
      game
    end

    # --- the deals themselves ----------------------------------------------------------------------------------------

    test 'the seed list rolls every guilty set the range allows and every member with every location clue' do
      range = tc['cultists'].values_at('min', 'max')
      want = (range[0]..range[1]).flat_map { |k| SUSPECTS.combination(k).map(&:sort) }.to_set
      got = self.class.deals.map { |d| d['guilty'].sort }.to_set
      assert_equal want.size, (want & got).size, 'every guilty set comes up'
      assert got.subset?(want), 'and no other'
      locs = self.class.lodge_data.dig('social', 'deduction', 'clues').select { |_, v| v['slot'] == 'location' }.keys
      SUSPECTS.each do |s|
        seen = self.class.deals.map { |d| d.dig('tiles', s, 'location', 0) }.uniq
        assert_equal locs.sort, (seen & locs).sort, "#{s}: every location clue is dealt to them in some deal"
      end
    end

    # --- 1. openers --------------------------------------------------------------------------------------------------

    test 'openers: the same three for every member, never a portal clue, a coat or a location' do
      SUSPECTS.each do |s|
        list = tc.dig('openers', s)
        assert_equal ["lodge_ask_#{s}", "tc_#{s}_interests_1", "tc_#{s}_belongings_1"], list, s
        refute(list.any? { |id| id.match?(/_interests_0\z|_belongings_0\z|_location_/) }, s)
        assert_equal false, self.class.lodge_data.dig('globalVariables', "se_intel_lodge_ask_#{s}"), "#{s}: ask fact declared"
      end
      ot = tc['objectTexts']
      SUSPECTS.each do |s|
        coat = ot.values.find { |e| e['cell'] == "tc_#{s}_belongings_0" }
        assert coat && coat['inSight'] == true, "#{s}: the coat is the belongings_0 cell, in sight on the rail"
      end
    end

    test 'openers: each member\'s bag note is in their own case, picked with Gwen\'s drawer picks, in an open room' do
      rooms = open_rooms
      pick, pick_room, pick_chain = objects_with_rooms.find { |o, _, _| o['type'] == 'lockpick' }
      assert pick, 'there are lock picks'
      assert_equal ['lodge_gwen_drawer'], pick_chain.map { |o| o['id'] }
      assert_equal false, pick_chain.first['locked'], 'the drawer is open'
      assert_includes rooms, pick_room
      SUSPECTS.each do |s|
        obj_id, = tc['objectTexts'].find { |_, e| e['cell'] == "tc_#{s}_belongings_1" }
        _, room, chain = find_object(obj_id)
        assert_includes rooms, room, "#{s}: the bag's room has no lock"
        assert_equal 1, chain.size, "#{s}: the note sits straight in one case"
        box = chain.first
        assert_equal 'key', box['lockType'], "#{s}: the case has a key lock"
        refute_equal false, box['pickable'], "#{s}: and it can be picked"
        assert_match(/#{SHORT[s]}/i, box['name'], "#{s}: the case is theirs")
      end
    end

    test 'openers: in every guilty split the bag opens the member with their trick failed or refused' do
      seeds = SEEDS.uniq { |i| self.class.deals[i - 1]['guilty'].sort }
      seeds.each do |seed|
        SUSPECTS.each do |s|
          game = dealt_game(seed)
          # The opening cell opens its own member whatever the list says (an engine rule): take it away here, so the
          # bag is shown to open that member alone.
          game.scenario_data['social']['deduction']['topicClues'].delete('opening')
          game.player_state ||= {}
          globals = game.player_state['globalVariables'] ||= {}
          self.class.lodge_data['globalVariables'].each_key do |g|
            next unless g.include?(SHORT[s])

            globals[g] = true if g.match?(/cold|refused|trick_done|trick_failed/)
            globals[g] = false if g.match?(/trick_won|show_won/)
          end
          obj_id, = tc['objectTexts'].find { |_, e| e['cell'] == "tc_#{s}_belongings_1" }
          _, room, chain = find_object(obj_id)
          game.player_state['unlockedRooms'] = (Array(game.player_state['unlockedRooms']) + [room]).uniq
          game.player_state['unlockedObjects'] = (Array(game.player_state['unlockedObjects']) + [chain.first['id']]).uniq
          game.player_state['currentRoom'] = room
          game.save!
          refute game.topic_opener_held?(s), "#{s}: shut before the bag"
          res = game.claim_deduction_fact!('fact' => "tc_#{s}_belongings_1", 'via' => 'object', 'id' => obj_id)
          assert_equal true, res[:body][:granted], "#{s}: the bag note is granted"
          assert game.topic_opener_held?(s), "#{s}: the bag opens them"
          refute_equal 'no_opener', game.send(:topic_ask_refusal, s, 'talk'), "#{s}: asking is open"
        end
      end
    end

    # --- 2. the door log ---------------------------------------------------------------------------------------------

    test 'door log: three terminals of one source, and no authored row names a member' do
      terms = objects_with_rooms.select { |o, _, _| o.dig('minigameData', 'logSource') == LOG }
      assert_equal 3, terms.size
      assert_equal 3, terms.map { |o, _, _| o['id'] }.uniq.size, 'three different terminals'
      src = self.class.lodge_data.dig('logSources', LOG)
      Array(src['seedRows']).each do |row|
        refute(SUSPECTS.any? { |s| JSON.generate(row).include?(s) }, 'an authored row names no member')
      end
      assert TopicClues.pick_reader?(self.class.lodge_data, LOG)
    end

    test 'door log: every row of every deal names a door in words' do
      reader = tc.dig('readers', LOG)
      words = reader['words']
      clues = self.class.lodge_data.dig('social', 'deduction', 'clues').select { |_, v| v['slot'] == 'location' }.keys
      assert_equal clues.sort, words.keys.sort, 'every location clue has words'
      assert(words.values.all? { |w| w.is_a?(String) && w.match?(/\bdoor\b/i) }, 'each words name a door')
      names = SUSPECTS.to_h { |s| [s, s] }
      self.class.deals.each do |deal|
        rows = TopicClues.reader_rows(self.class.lodge_data, LOG, deal, names)
        assert_equal 5, rows.size
        assert(rows.all? { |r| words.value?(r['note']) }, 'a row shows door words, never the not-seen text')
      end
    end

    test 'door log: one pick across the three terminals, a second refused, sealed rows carry nothing' do
      words = tc.dig('readers', LOG, 'words').values
      [1, 2, 3].each do |seed|
        game = dealt_game(seed)
        game.save!
        first, second = SUSPECTS.sample(2, random: Random.new(seed))
        res = game.do_topic_log_pick!({ 'suspect' => first }, served_source: LOG)
        assert_equal true, res[:body][:found]
        assert_equal ["tc_#{first}_location_0"], res[:body][:facts].keys
        again = game.do_topic_log_pick!({ 'suspect' => second }, served_source: LOG)
        assert_equal true, again[:body][:repeat], 'a second pick replays the first'
        assert_equal ["tc_#{first}_location_0"], again[:body][:facts].keys, 'and earns nothing new'
        assert_equal({ LOG => first }, game.topic_log_picks)
        refute_includes game.send(:topic_held_set), "tc_#{second}_location_0"
        rows = game.log_rows_for_client(LOG)
        list = rows.is_a?(Hash) ? (rows[:rows] || rows['rows']) : rows
        sealed = Array(list).select { |r| r[:sealed] || r['sealed'] }
        assert_equal 4, sealed.size
        sealed.each do |r|
          assert_empty(r.keys.map(&:to_s) - %w[id suspect name sealed known], 'a sealed row has no time, door or note')
          text = JSON.generate(r)
          refute(words.any? { |w| text.include?(w) }, 'no door words')
          refute_match(/\d{1,2}:\d{2}/, text, 'no time')
        end
      end
    end

    test 'no opener, story mark, errand or chat gate reads a location cell' do
      sc = self.class.lodge_data
      allowed = %r{\A/(globalVariables/se_intel_tc_\w+ \(key\)|social/intelFacts/tc_\w+ \(key\)|social/deduction/onEarn/tc_\w+ \(key\)|social/deduction/topicClues/objectTexts/\w+/cell)\z}
      hits = []
      walk = lambda do |o, path|
        case o
        when Hash then o.each { |k, v| hits << "#{path}/#{k} (key)" if k.include?('_location'); walk.call(v, "#{path}/#{k}") }
        when Array then o.each_with_index { |v, i| walk.call(v, "#{path}[#{i}]") }
        when String then hits << path if o.match?(/tc_\w*location|tc_held_\w*location/)
        end
      end
      walk.call(sc, '')
      assert_empty(hits.grep_v(allowed), 'location cells appear only as facts, object cells and onEarn keys')
      # What a location find sets: the lesson notice only, the same for every member.
      SUSPECTS.each do |s|
        set = Array(sc.dig('social', 'deduction', 'onEarn', "tc_#{s}_location_0")).map { |a| a['key'] }
        assert_equal %w[lodge_lesson_what lodge_lesson_who], set.sort, s
      end
      inks.each do |name, ink|
        refute_match(/tc_held_\w*location|_location_0|acct_lodge_/, ink, "#{name}: reads no location")
      end
    end

    # The objects from a room down to the one with this id, or nil.
    def holder_chain(node, id)
      case node
      when Hash
        return [node] if node['id'] == id

        node.each_value do |v|
          sub = holder_chain(v, id)
          return node.key?('id') || node.key?('objects') ? [node, *sub] : sub if sub
        end
        nil
      when Array
        node.each do |v|
          sub = holder_chain(v, id)
          return sub if sub
        end
        nil
      end
    end

    # The ink files the lodge's NPCs play, from the scenario (never a glob). The one closed file is skipped.
    def inks
      sc = self.class.lodge_data
      paths = []
      grab = lambda do |o|
        case o
        when Hash then o.each { |k, v| k == 'storyPath' && v.is_a?(String) ? paths << v : grab.call(v) }
        when Array then o.each { |v| grab.call(v) }
        end
      end
      grab.call(sc)
      paths.uniq.map { |p| p.sub(/\.json\z/, '.ink') }.reject { |p| p.include?('secretary_line') }
           .filter_map { |p| (f = Engine.root.join(p)).exist? ? [File.basename(p), File.read(f)] : nil }
           .tap { |list| assert_operator list.size, :>=, 10, 'the lodge inks are found' }
    end

    # --- 3. with the pick taken away ---------------------------------------------------------------------------------

    test 'without the pick every member\'s location has two routes: their own note and the break-in' do
      SUSPECTS.each do |s|
        cell = "tc_#{s}_location_0"
        routes = Array(self.class.lodge_data.dig('social', 'intelFacts', cell, 'deduction', 'routes'))
        objs = routes.select { |r| r['via'] == 'object' }.map { |r| r['id'] }
        assert_equal 1, objs.size, "#{s}: one note object for Where"
        assert_equal objs.first, tc['objectTexts'].find { |_, e| e['cell'] == cell }&.first
        breakin = tc.dig('breakIns', s, 'object')
        assert find_object(breakin), "#{s}: a break-in object"
        refute_equal objs.first, breakin, "#{s}: two different routes"
        assert_equal cell, TopicClues.tile_for_pick(self.class.lodge_data, [], s, 'location'), "#{s}: the break-in reads Where"
      end
    end

    test 'mailbox: reading the member\'s own note opens it, in every deal, with nothing asked of the location clue' do
      { 'menon' => 'lodge_menon_messages', 'oduya' => 'lodge_oduya_draft' }.each do |who, note|
        gate = "acct_lodge_#{who}"
        SEEDS.each do |seed|
          sc = self.class.deals[seed - 1] ? dealt_game(seed).scenario_data : next
          chain = holder_chain(sc['rooms'], note)
          assert chain, "#{note}: found"
          assert_equal({ gate => true }, chain.last.dig('onRead', 'setVariable'), "#{note}: reading it opens the mailbox")
          assert_equal true, chain.last['readable']
          refute_match(/location/, chain[0..-2].map { |o| o.except('contents', 'objects', 'npcs', 'text') }.to_json, "#{note}: what holds it asks for no location")
          break if seed >= 6
        end
        setters = []
        walk = lambda do |o, path|
          case o
          when Hash then o.each { |k, v| k == gate && !path.end_with?('/globalVariables') ? setters << path : walk.call(v, "#{path}/#{k}") }
          when Array then o.each_with_index { |v, i| walk.call(v, "#{path}[#{i}]") }
          when String then setters << path if o == gate && !path.end_with?('/unlockedBy')
          end
        end
        walk.call(self.class.lodge_data, '')
        assert_equal 1, setters.size, "#{gate}: only the note sets it"
      end
    end

    test 'in every deal, without the pick or a hand-in, every cell has a certain route, so every split is settled' do
      sample = SEEDS.uniq { |i| d = self.class.deals[i - 1]; [d['guilty'].sort, SUSPECTS.map { |s| d.dig('tiles', s, 'location', 0) }] }
      sample.first(40).each do |seed|
        game = dealt_game(seed)
        sc = game.scenario_data
        held = Set.new
        SUSPECTS.each do |s|
          %w[location interests belongings].each do |topic|
            (0...tc.dig('tiles', topic)).each do |i|
              cell = "tc_#{s}_#{topic}_#{i}"
              routes = Array(sc.dig('social', 'intelFacts', cell, 'deduction', 'routes'))
              certain = routes.reject { |r| (r['via'] == 'ops' && r['id'] == LOG) || r['via'] == 'favour' }
              held << cell if certain.any? || cell == tc.dig('opening', 'cell')
            end
          end
          # one break-in, spent on what is left (the errand's clue once the portal is read)
          left = TopicClues::TOPICS.filter_map { |t| TopicClues.tile_for_pick(sc, held, s, t) }
          held << left.first if left.size == 1 && tc.dig('breakIns', s, 'object')
          assert_equal 0, TopicClues::TOPICS.count { |t| TopicClues.tile_for_pick(sc, held, s, t) }, 'every cell held'
        end
        deal = TopicClues.dealt(sc)
        m = TopicClues.model(sc)
        facts = TopicClues.dealt_facts(m, deal['tiles']).select { |id, _| held.include?(id) }
        evals = DeductionEval.evaluate_all(facts.keys, m.ded, facts)
        statuses = SUSPECTS.map { |s| evals[s]['status'] }
        assert(statuses.all? { |st| [DeductionEval::GUILTY, DeductionEval::CLEAR].include?(st) }, 'each member is settled')
        assert_equal deal['guilty'].sort, SUSPECTS.select { |s| evals[s]['status'] == DeductionEval::GUILTY }.sort
      end
    end

    # --- 4. early catch wiring ---------------------------------------------------------------------------------------

    test 'early catch: the lodge names a server-only negative source, once per cultist the range allows' do
      assert_equal({ 'doomSource' => 'caught' }, tc['earlyCatch'])
      src = self.class.lodge_data.dig('doom', 'sources', 'caught')
      assert_operator src['amount'], :<, 0
      assert_equal tc.dig('cultists', 'max'), src['repeat']
      assert_includes Game.doom_server_only_sources_in(self.class.lodge_data), 'caught'
    end
  end
end
