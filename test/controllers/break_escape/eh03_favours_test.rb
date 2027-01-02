require 'test_helper'

module BreakEscape
  # The ship's favours (FB3). The real mission render and the real server paths: each role can take its gift or stand-in
  # only after the hand-in, Conor's Wi-Fi box (the Hacker's own device id) can be hidden by either side without the two
  # colliding, and the Mythos token settings are in place.
  #
  # Nothing here prints a dealt value or a code.
  class Eh03FavoursTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = BreakEscape::Engine.root.join('scenarios/eh03_dead_reckoning/scenario.json.erb')
    PEOPLE = %w[dev joan conor luis beatrix].freeze
    BOX = 'kit_rogue_ap'.freeze
    SPOT = 'galley_counter'.freeze

    # What each person's ink hands each role, in the order of PEOPLE.
    GIFTS = {
      'examiner' => %w[drink_can_flask gift_logger_joan kit_rogue_ap gift_mythos_luis gift_pizza_beatrix],
      'technician' => %w[gift_pin_cracker_dev gift_first_aid_joan gift_prints gift_mythos_luis gift_pick],
      'con_artist' => %w[gift_pin_cracker_dev gift_logger_joan gift_prints gift_mythos_luis gift_pick],
      'private_eye' => %w[gift_pin_cracker_dev gift_logger_joan kit_rogue_ap gift_mythos_luis gift_pick]
    }.freeze

    setup do
      @source = File.read(PATH)
      @data = JSON.parse(ScenarioBinding.render(@source))
    end

    def npc(id)
      @data['rooms'].each do |room_id, room|
        found = Array(room['npcs']).find { |n| n['id'] == id }
        return [room_id, found] if found
      end
      flunk "no NPC #{id}"
    end

    def gifts(id)
      Array(npc(id).last['itemsHeld']).select { |i| i.dig('giveRequires', 'serverGlobal') == "pq_#{id}_handed" }
    end

    def gift(person, id)
      gifts(person).find { |i| i['id'] == id } || flunk("#{person} holds no #{id}")
    end

    def build(role)
      @game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                           scenario_data: @data.deep_dup)
      assert_equal :ok, @game.choose_player_role!(role)[:status]
      @game.reload.deal_topic_clues!(seed: 1)
      @game.save!
      patch_state do |state|
        state['unlockedRooms'] = @data['rooms'].keys
        state['encounteredNPCs'] = Array(state['encounteredNPCs']) | PEOPLE
      end
    end

    def patch_state
      state = @game.reload.player_state.deep_dup
      yield state
      @game.update!(player_state: state)
      @game.reload
    end

    def stand_in(room_id)
      patch_state { |state| state['currentRoom'] = room_id }
    end

    def held(id)
      Array(@game.reload.player_state['inventory']).count { |i| (i['scenarioData'] || i)['id'] == id }
    end

    def take(person, item)
      stand_in(npc(person).first)
      post inventory_game_url(@game), params: { action_type: 'add', source_npc_id: person,
                                                item: item.except('giveRequires', 'koDrop') }, as: :json
      response.successful?
    end

    # Ask, carry the keepsake in, hand it over.
    def favour(person)
      stand_in(npc(person).first)
      asked = @game.do_relic_quest_ask!('suspect' => person)
      assert_equal true, asked[:body][:asked], "#{person}: the favour is asked for"
      relic = @game.relic_wanted_items(person).first
      patch_state { |state| (state['inventory'] ||= []) << { 'type' => 'notes', 'id' => relic, 'name' => 'Keepsake' } }
      assert_equal :ok, @game.do_deduction_quest!('suspect' => person)[:status]
      assert_equal true, @game.reload.player_state.dig('globalVariables', "pq_#{person}_handed"), "#{person}: handed in"
    end

    def hide_and_check_catches
      stand_in('mess')
      hidden = @game.hide_device!(BOX, SPOT)
      assert_equal true, hidden[:ok], hidden.inspect
      assert_equal 0, held(BOX)
      proofs = box_proofs
      assert_not_empty proofs, 'the mission has catches made with the box'
      proofs.each do |proof|
        patch_state { |state| (state['globalVariables'] ||= {}).merge!(proof['whileGlobals'] || {}) }
        assert @game.capture_proof_holds?(proof), 'a catch made with the box holds'
      end
    end

    def box_proofs(node = @data, found = [])
      case node
      when Hash
        found << node if node['planted'] == BOX
        node.each_value { |v| box_proofs(v, found) }
      when Array
        node.each { |v| box_proofs(v, found) }
      end
      found.uniq
    end

    GIFTS.each do |role, ids|
      test "#{role}: each person's gift or stand-in is refused before the hand-in and given after it" do
        PEOPLE.zip(ids).each do |person, id|
          build(role)
          item = gift(person, id)
          before = held(id)
          assert_not take(person, item), "#{person}: refused before the favour"
          assert_equal before, held(id)
          favour(person)
          assert take(person, item), "#{person}: #{response.body}"
          assert_equal before + 1, held(id), "#{person}: #{id} is in the bag"
        end
      end
    end

    test 'the Hacker hides their own box while the same-id gift is still unopened, and takes it back' do
      build('technician')
      assert_equal 1, held(BOX)
      gift('conor', BOX) # Conor's gated entry is there, unopened
      hide_and_check_catches
      back = @game.retrieve_device!(BOX)
      assert_equal true, back[:ok], back.inspect
      assert_equal 1, held(BOX)
    end

    test "the Hacker gets Conor's stand-in and never a second box" do
      build('technician')
      favour('conor')
      assert take('conor', gift('conor', 'gift_prints')), response.body
      assert_equal 1, held(BOX)

      # Every gift drops on a knock-out, so the box can reach the floor: picking it up (no giver named) adds nothing
      loose = gift('conor', BOX).except('giveRequires', 'koDrop')
      post inventory_game_url(@game), params: { action_type: 'add', item: loose }, as: :json
      assert_equal 1, held(BOX)

      stand_in('mess')
      assert_equal true, @game.hide_device!(BOX, SPOT)[:ok]
      post inventory_game_url(@game), params: { action_type: 'add', item: loose }, as: :json
      assert_equal 0, held(BOX), 'nor while their own is tucked away'
    end

    test 'another role gets the box after the hand-in, hides it, and a catch made with it holds' do
      build('examiner')
      assert_equal 0, held(BOX)
      favour('conor')
      assert take('conor', gift('conor', BOX)), response.body
      assert_equal 1, held(BOX)
      hide_and_check_catches
    end

    test 'every gift drops on a knock-out, and the flask has its own picture' do
      rewards = PEOPLE.flat_map { |p| gifts(p) }
      assert_equal 10, rewards.size
      assert_equal ['gift_cake_luis'], rewards.reject { |i| i['koDrop'] == true }.map { |i| i['id'] },
                   'only the reward the flag leaves unused stays put'
      flask = gift('dev', 'drink_can_flask')
      assert_equal ['drink_can_flask', 'eh_hip_flask', 20], flask.values_at('type', 'sprite', 'healAmount')
    end

    test 'Luis pays Mythos tokens and the assistant reads the count' do
      assert_equal true, @data.dig('globalVariables', 's_favour_mythos')
      assert_equal 'mythos_tokens', @data.dig('networkView', 'assistant', 'tokensGlobal')
      assert_equal 3200, @data.dig('globalVariables', 'mythos_tokens')
      assert_equal 1, @source.scan(/^\s*"mythos_tokens":/).size, 'declared once'

      extra = @data['playerRoles'].filter_map { |r| [r['id'], r['startGlobals']['mythos_tokens']] if r['startGlobals'].key?('mythos_tokens') }
      assert_equal [['technician', 6400], ['con_artist', 6400]], extra

      tokens = gift('luis', 'gift_mythos_luis')
      assert_equal({ 'mythos_tokens' => 1400 }, tokens.dig('onPickup', 'addGlobal'))
      assert_equal true, tokens['takeable']
    end

    def confirms(node = @data, found = [])
      case node
      when Hash
        found << node if node['type'] == 'confirm_action'
        node.each_value { |v| confirms(v, found) }
      when Array
        node.each { |v| confirms(v, found) }
      end
      found
    end

    test "each favour's doing is offered only after a yes, and not once it is too late" do
      PEOPLE.each do |person|
        doing = confirms.select { |a| Array(a['onConfirm']).any? { |c| c['key'] == "s_fav_#{person}_done" } }
        assert_equal 1, doing.size, person
        terms = doing.first['condition'].split('&&').map(&:strip)
        assert_includes terms, "globalVars.s_fav_#{person}_agreed === true", person
        %W[s_fav_#{person}_refused s_fav_#{person}_done pq_#{person}_handed pq_#{person}_lost].each do |key|
          assert terms.any? { |t| ["!globalVars.#{key}", "globalVars.#{key} !== true"].include?(t) }, "#{person}: off on #{key}"
        end
      end
    end

    # Interests clue => [relic item, room id, the words for the room].
    WHERE = {
      'key_bells' => ['relic_bell', 'captain_cabin', "Try the glass case in the captain's cabin."],
      'key_towns' => ['relic_village', 'captain_cabin', "Try the bookcase in the captain's cabin."],
      'int_diving' => ['relic_helmet', 'open_deck', 'Try the gear chest on the open deck.'],
      'int_finds' => ['relic_amphora', 'radio_room', 'Try the spares locker in the radio room.'],
      'int_songs' => ['relic_concertina', 'mess', "Try the bosun's locker in the mess."],
      'int_bottles' => ['relic_bottle_ship', 'captain_cabin', "Try the glass case in the captain's cabin."],
      'int_lighthouses' => ['relic_lighthouse', 'radio_room', 'Try the spares locker in the radio room.'],
      'int_charts' => ['relic_chart', 'bridge', 'Try the chart drawer on the bridge.']
    }.freeze

    def strings(node, found = [])
      case node
      when String then found << node
      when Hash then node.each_value { |v| strings(v, found) }
      when Array then node.each { |v| strings(v, found) }
      end
      found
    end

    test 'all five say the same sentence for where each keepsake is' do
      expected = WHERE.values.map { |_, _, words| "#{words} That's where I last saw it." }.sort
      PEOPLE.each do |person|
        compiled = JSON.parse(File.read(PATH.dirname.join("ink/s_#{person}.json"), encoding: 'bom|utf-8'))
        said = strings(compiled)
        assert_includes said, '^Where should I look for it?', person
        answers = said.grep(/That's where I last saw it\./).map { |line| line.sub(/\A\^[^:]+: /, '') }
        assert_equal expected, answers.sort, person

        ink = File.read(PATH.dirname.join("ink/s_#{person}.ink"))
        WHERE.each do |clue, (_, _, words)|
          assert_match(/pq_#{person}_wants == "#{clue}": [^:\n]+: #{Regexp.escape(words)} That's where/, ink, person)
        end
      end
      WHERE.each_value do |item, room, _|
        assert_includes @data['rooms'].fetch(room).to_json, %("id":"#{item}"), "#{item} is in #{room}"
      end
    end

    # FR: one aim per person, opened by their yes; the job row (old id, with the reward) and the keepsake row.
    def favour_aims
      @data['objectives'].last(PEOPLE.size)
    end

    def trigger(id)
      @data['triggers'].find { |t| t['id'] == id } || flunk("no trigger #{id}")
    end

    test 'each favour is its own optional unscored aim, opened by the yes, and closes on a knock-out or a no' do
      assert_not(@data['objectives'].any? { |a| a['aimId'] == 's_favours' }, 'the old shared aim is gone')
      assert_equal PEOPLE.map { |p| "s_fav_#{p}" }, favour_aims.map { |a| a['aimId'] }
      PEOPLE.zip(favour_aims).each do |person, aim|
        assert_equal ['locked', true, false], aim.values_at('status', 'optional', 'scored'), person
        assert_equal({ 'globalVariable' => "s_fav_#{person}_agreed" }, aim['unlockCondition'], person)
        task, item = aim['tasks']
        assert_equal ["s_favour_#{person}", "s_favitem_#{person}"], [task['taskId'], item['taskId']], person
        assert_nil item['reward'], "#{person}: the reward sits on the job row"
        [task, item].each do |row|
          assert_equal ['manual', 'active', true, false, false],
                       row.values_at('type', 'status', 'optional', 'scored', 'endingCheck'), person
          assert_operator row['title'].length, :<=, 40, person
          assert_equal person, row['lostWhenKO'], person
          assert_equal({ "s_fav_#{person}_refused" => 'You said no', "pq_#{person}_lost" => 'Too late',
                         "s_lost_fav_told_#{person}" => 'Too late', 'pq_finale' => 'Too late' },
                       row['lostWhenGlobal'], person)
        end
        assert_operator task['reward'].length, :<=, 60, person

        # The job ticks on the doing; the keepsake on held or handed, but only after the yes (else the aim would show early)
        assert_equal [{ 'type' => 'complete_task', 'taskId' => task['taskId'] }], trigger("t_fav_job_#{person}")['actions']
        %W[t_fav_item_#{person} t_fav_item_handed_#{person}].each do |id|
          assert_equal "globalVars.s_fav_#{person}_agreed === true", trigger(id)['condition'], id
          assert_equal [item['taskId']], trigger(id)['actions'].map { |a| a['taskId'] }, id
        end
        assert_equal [item['taskId'], task['taskId']], trigger("t_fav_yes_#{person}")['actions'].map { |a| a['taskId'] }

        ink = File.read(PATH.dirname.join("ink/s_#{person}.ink"))
        unlock = "#unlock_task:#{task['taskId']}"
        ticks, opens = ink.lines.grep(/#(un)?lock_task:|#complete_task:/).partition { |l| l.include?('#complete_task:') }
        assert_equal 1, opens.count { |line| line.include?(unlock) }, "#{person}: opened by the yes"
        gives = ink.lines.grep(/#give_item:/).grep_v(/conor_toolbox_key/)
        assert(gives.all? { |line| line.include?("#complete_task:#{task['taskId']}") }, "#{person}: every gift ticks it")
        # A job done before the yes still ticks: the task is opened on the same line, just before the tick
        assert(ticks.all? { |line| line.match?(/#{unlock}\s+#complete_task:#{task['taskId']}/) }, "#{person}: opened, then ticked")
        refute_includes ink, '#unlock_aim', person
      end
    end

    def pc_triggers(node = @data, found = [])
      case node
      when Hash
        found.concat(Array(node['contents']).select { |i| i.key?('triggerOnInteract') }) if node['type'] == 'pc'
        node.each_value { |v| pc_triggers(v, found) }
      when Array
        node.each { |v| pc_triggers(v, found) }
      end
      found
    end

    test 'the mission allows unlimited tries' do
      assert_equal true, @data['unlimitedTries']
    end

    test "every tappable trigger on a PC's desktop is a text file" do
      items = pc_triggers
      assert_not_empty items, 'the mission has triggers inside a PC'
      assert_equal [], items.reject { |i| i['type'] == 'text_file' }.map { |i| i['id'] || i['name'] }
    end

    test 'the favour tasks do not change the possible score' do
      totals = [@data, @data.merge('objectives' => @data['objectives'][0...-PEOPLE.size])].map do |data|
        game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                            scenario_data: data.deep_dup)
        [game.total_tasks, game.total_aims]
      end
      assert_equal totals.last, totals.first
    end
  end
end
