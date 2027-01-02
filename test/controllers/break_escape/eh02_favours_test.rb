require 'test_helper'

module BreakEscape
  # Innsmouth's favours (FB2 PART C3). The real mission render and the real server paths: each keepsake opens its gift, a
  # favour reads the same whoever was guilty, Samira's Wi-Fi box (the Hacker's own device id) never collides with the
  # Hacker's, and Rhys pays in Mythos tokens. Which item each role is offered lives in the ink (see eh02_routes).
  class Eh02FavoursTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = BreakEscape::Engine.root.join('scenarios/eh02_low_season/scenario.json.erb')
    PEOPLE = %w[v_samira v_rhys v_grace v_colin v_lorna].freeze
    ROLES = %w[examiner technician con_artist private_eye].freeze
    SPOT = 'lobby_plant'.freeze

    setup do
      @raw = ScenarioBinding.render(File.read(PATH))
      @data = JSON.parse(@raw)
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

    # What each person's ink gives this role: the stand-in where the role already starts with the tool
    def offered(suspect, role)
      case suspect
      when 'v_colin' then %w[examiner con_artist].include?(role) ? %w[drink_can_flask] : %w[v_reward_pick]
      when 'v_grace' then %w[examiner private_eye].include?(role) ? %w[v_reward_first_aid] : %w[v_reward_prints]
      when 'v_samira' then role == 'technician' ? %w[v_reward_cake] : %w[kit_rogue_ap v_reward_capture_log]
      when 'v_lorna' then role == 'examiner' ? %w[v_reward_supper] : %w[v_reward_pin_cracker]
      when 'v_rhys' then %w[v_reward_mythos]
      end
    end

    def gift(suspect, id)
      gifts(suspect).find { |i| i['id'] == id } || flunk("#{suspect} holds no #{id}")
    end

    def build(role, seed: 1)
      @game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                           scenario_data: @data.deep_dup)
      assert_equal :ok, @game.choose_player_role!(role)[:status]
      @game.reload.deal_topic_clues!(seed: seed)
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

    def bag
      Array(@game.reload.player_state['inventory']).map { |i| i['scenarioData'] || i }
    end

    def held(id)
      bag.count { |i| i['id'] == id }
    end

    def take(suspect, item)
      stand_in(npc(suspect).first)
      post inventory_game_url(@game), params: { action_type: 'add', source_npc_id: suspect,
                                                item: item.except('giveRequires', 'koDrop') }, as: :json
      response.successful?
    end

    # Ask, carry the keepsake in, hand it over
    def favour(suspect)
      stand_in(npc(suspect).first)
      asked = @game.do_relic_quest_ask!('suspect' => suspect)
      assert_equal true, asked[:body][:asked], "#{suspect}: #{asked[:body]}"
      relic = @game.relic_wanted_items(suspect).first
      patch_state { |state| (state['inventory'] ||= []) << { 'type' => 'notes', 'id' => relic, 'name' => 'Keepsake' } }
      result = @game.do_deduction_quest!('suspect' => suspect)
      assert_equal :ok, result[:status]
      assert_equal true, @game.reload.player_state.dig('globalVariables', "pq_#{suspect}_handed"),
                   "#{suspect}: #{result[:body].except(:case)}"
    end

    # A proof in the mission that names the Wi-Fi box
    def catch_proof(node = @data)
      case node
      when Hash
        return node if node['planted'] == 'kit_rogue_ap'

        node.values.filter_map { |v| catch_proof(v) }.first
      when Array
        node.filter_map { |v| catch_proof(v) }.first
      end
    end

    ROLES.each do |role|
      test "#{role}: every gift is refused before the hand-in and given after" do
        PEOPLE.each do |suspect|
          build(role)
          items = offered(suspect, role).map { |id| gift(suspect, id) }
          items.each { |item| assert_not take(suspect, item), "#{suspect}: #{item['id']} refused before the favour" }

          favour(suspect)
          items.each do |item|
            assert_equal true, item['koDrop'], "#{item['id']} drops if its holder is knocked out"
            assert take(suspect, item), "#{suspect}: #{item['id']} #{response.body}"
            assert_equal 1, held(item['id'])
          end
          assert_operator bag.count { |i| i['type'] == 'capture_log' }, :<=, 1, 'never two capture logs in one bag'
        end
      end
    end

    test 'request, warning, reward and doing are the same whoever was guilty' do
      covered = []
      quests = rewards = nil
      (1..60).each do |seed|
        break if covered.size == PEOPLE.size

        build('private_eye', seed: seed)
        guilty = PEOPLE.select { |s| @game.send(:deduction_truth).dig(s, 'status') == DeductionEval::GUILTY }
        next if (guilty - covered).empty?

        covered |= guilty
        seen = @game.send(:deduction_client_case)['quests'].as_json
        quests ||= seen
        assert_equal quests, seen, "seed #{seed}: the quest words and hand-over warning"

        given = PEOPLE.to_h do |s|
          build('private_eye', seed: seed)
          favour(s)
          [s, offered(s, 'private_eye').select { |id| take(s, gift(s, id)) }]
        end
        rewards ||= given
        assert_equal rewards, given, "seed #{seed}: the same rewards"
        given.each_value { |names| assert_not_empty names }
      end
      assert_equal PEOPLE.sort, covered.sort, 'each of the five was guilty in some seed'
    end

    test 'the Hacker hides their own box while the same-id gift is still unopened, and takes it back' do
      build('technician')
      assert_equal 1, held('kit_rogue_ap')
      # A direct request for the shut gift never makes a second box
      take('v_samira', gift('v_samira', 'kit_rogue_ap'))
      assert_equal 1, held('kit_rogue_ap')
      stand_in('lobby')
      hidden = @game.hide_device!('kit_rogue_ap', SPOT)
      assert_equal true, hidden[:ok], hidden.inspect
      assert_equal 0, held('kit_rogue_ap')
      back = @game.retrieve_device!('kit_rogue_ap')
      assert_equal true, back[:ok], back.inspect
      assert_equal 1, held('kit_rogue_ap')
    end

    # F8: the gated box drops where Samira falls, and the Hacker's own is then in a plant, not in the bag
    test 'a Hacker whose box is tucked away gets no second one from Samira knocked out' do
      build('technician')
      stand_in('lobby')
      assert_equal true, @game.hide_device!('kit_rogue_ap', SPOT)[:ok]
      box = gift('v_samira', 'kit_rogue_ap')
      assert_not take('v_samira', box), 'before the hand-in the drop stays gated'
      favour('v_samira')
      take('v_samira', box)
      assert_equal 0, held('kit_rogue_ap'), "second box: #{response.body}"
    end

    test 'another role is refused the box before the hand-in, gets it after, and can use it' do
      proof = catch_proof
      assert proof, 'the mission has a catch that names the box'
      build('private_eye')
      box = gift('v_samira', 'kit_rogue_ap')
      assert_not take('v_samira', box), 'refused before the favour'

      favour('v_samira')
      assert take('v_samira', box), response.body
      assert_equal 1, held('kit_rogue_ap')

      stand_in(proof['inRoom'])
      hidden = @game.hide_device!('kit_rogue_ap', SPOT)
      assert_equal true, hidden[:ok], hidden.inspect
      patch_state { |state| (state['globalVariables'] ||= {}).merge!(proof['whileGlobals'].to_h) }
      assert @game.capture_proof_holds?(proof), "a catch made with the gift holds: #{proof.keys}"
    end

    test "Samira's gift gives the Hacker the stand-in and no second box" do
      build('technician')
      favour('v_samira')
      assert take('v_samira', gift('v_samira', 'v_reward_cake')), response.body
      assert_equal 1, held('v_reward_cake')
      assert_equal 1, held('kit_rogue_ap')
      assert_equal 1, bag.count { |i| i['type'] == 'capture_log' }
    end

    test 'Mythos tokens: the assistant reads them, and only the Hacker starts with more' do
      assert_equal({ 'tokensGlobal' => 'mythos_tokens', 'name' => 'Mythos', 'topUps' => true, 'people' => true }, @data.dig('networkView', 'assistant'))
      assert_equal 'You can learn more attacks in the Back Office and the Laundry.', @data.dig('networkView', 'learnHint')
      assert_equal 3200, @data.dig('globalVariables', 'mythos_tokens')
      assert_equal 3, @raw.scan(/"mythos_tokens"\s*:/).size, 'declared once, the Hacker start, and the gift'
      ROLES.each do |role|
        build(role)
        expected = role == 'technician' ? 6400 : 3200
        start = @game.player_state.dig('globalVariables', 'mythos_tokens') || @data.dig('globalVariables', 'mythos_tokens')
        assert_equal expected, start, role
      end
      assert_equal 1400, gift('v_rhys', 'v_reward_mythos').dig('onPickup', 'addGlobal', 'mythos_tokens')
    end

    def favours_aim
      @data['objectives'].last
    end

    # Every value stored under this key, wherever it sits in the mission
    def values_of(key, node)
      case node
      when Hash then (node.key?(key) ? [node[key]] : []) + node.values.flat_map { |v| values_of(key, v) }
      when Array then node.flat_map { |v| values_of(key, v) }
      else []
      end
    end

    test 'every favour is a task that names its reward, closes on a no or a knock-out, and is tagged in its ink' do
      assert_equal 'v_favours', favours_aim['aimId']
      assert_equal PEOPLE.map { |p| p.sub('v_', 'v_favour_') }.sort, favours_aim['tasks'].map { |t| t['taskId'] }.sort
      favours_aim['tasks'].each do |task|
        id = task['taskId']
        who = id.sub('v_favour_', '')
        assert_operator task['title'].length, :<=, 40, id
        assert_operator task['reward'].length, :<=, 60, id
        assert_equal "v_#{who}", task['lostWhenKO']
        assert_equal [["v_sq_#{who}_no", 'You said no'], ["pq_v_#{who}_lost", 'Too late'], ['pq_finale', 'Too late']],
                     task['lostWhenGlobal'].to_a, id
        assert @data['globalVariables'].key?("v_sq_#{who}_no"), "#{id}: the no global is declared"
        assert @data['globalVariables'].key?("pq_v_#{who}_lost"), "#{id}: the lost global is declared"
        ready = values_of('eventPattern', @data).count("global_variable_changed:pq_v_#{who}_ready")
        guarded = values_of('condition', @data).grep(/v_sq_#{who}_lost !== true/).size
        assert_operator ready, :>, 0, id
        assert_equal ready, guarded, "#{id}: no ready hint after a lost fight"
        # DL51: the guest's own rows read a copy of the loss, set by the Handler
        assert_includes values_of('eventPattern', @data), "global_variable_changed:pq_v_#{who}_lost", id
        assert_includes values_of('setGlobal', @data), { "v_sq_#{who}_lost" => true }, id

        ink = File.read(PATH.dirname.join("ink/v_#{who}.ink"))
        ticked = ink.lines.grep(/#complete_task:#{id}\b/)
        assert_not_empty ticked, "#{id}: ticked somewhere"
        # A hand-in can come without the task ever opened (asked, said no, brought it anyway), so each tick opens it first
        ticked.each { |line| assert_match(/#unlock_task:#{id}\b.*#complete_task:#{id}\b/, line, id) }
        assert_equal 2 + ticked.size, ink.scan(/#unlock_task:#{id}\b/).size, "#{id}: also opens on the yes and on a no taken back"
      end
    end

    test 'the favours add nothing to the score and never hold the ending' do
      assert_equal true, favours_aim['optional']
      [favours_aim, *favours_aim['tasks']].each { |o| assert_equal false, o['scored'], o.to_json }
      favours_aim['tasks'].each { |t| assert_equal [true, false], t.values_at('optional', 'endingCheck'), t['taskId'] }
      scores = values_of('score', @data)
      assert scores.any? { |s| s.to_json.include?('v_') }, 'the mission names the aims it scores'
      assert_no_match(/v_favour/, scores.to_json)
    end

    test 'tries are unlimited across the mission' do
      assert_equal true, @data['unlimitedTries']
    end

    test 'all five suspects say where to look, in the same words' do
      answers = PEOPLE.to_h do |who|
        json = File.read(PATH.dirname.join("ink/#{who}.json"), encoding: 'bom|utf-8')
        assert_includes json, 'Where should I look for it?', who
        [who, json.scan(/Try (?:the|my) [^."]+\. That's where I last saw it\./).map { |line| line.sub('Try my ', 'Try the ') }.uniq.sort]
      end
      assert_equal 4, answers.values.first.size, 'one sentence for each place'
      assert_equal 1, answers.values.uniq.size, answers.inspect
    end
  end
end
