require 'test_helper'

module BreakEscape
  # SERVER_TRUST_FIX_PLAN.md S9: the m03-m06 HaX relay items carry giveRequires (npcKo / npcMet), loaded
  # from the real scenarios. Per relayed item: a hostile add before the evidence is refused with the same
  # 422 body as an item that is not in the scenario; after the evidence the add lands; a second add is
  # idempotent. Modelled on npc_give_requires_test.rb (S8).
  class RelayGiveRequiresTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIOS = %w[m03_ghost_in_the_machine m04_critical_failure m05_insider_trading m06_follow_the_money].freeze
    EXPECTED = {
      'm03_ghost_in_the_machine' => { 'agent_0x99' => { 'relayed_executive_keycard' => { 'npcKo' => 'victoria_sterling' } } },
      'm04_critical_failure' => { 'agent_0x99' => { 'relayed_workshop_keycard' => { 'npcKo' => 'operative_relay' } } },
      'm05_insider_trading' => { 'agent_0x99_handler' => {
        'relayed_server_badge' => { 'npcKo' => 'owen_gallagher' }, 'relayed_server_password_note' => { 'npcKo' => 'owen_gallagher' },
        'relayed_door_log' => { 'npcKo' => 'owen_gallagher' }, 'relayed_torres_office_card' => { 'npcKo' => 'owen_gallagher' },
        'relayed_contractor_pass' => { 'npcKo' => 'patricia_morgan' }
      } },
      'm06_follow_the_money' => { 'agent_0x99_handler' => {
        'relayed_cto_badge' => { 'npcMet' => 'irina_volkova' }, 'relayed_executive_badge' => { 'npcMet' => 'irina_volkova' },
        'relayed_password_dictionary' => { 'npcMet' => 'irina_volkova' }
      } }
    }.freeze

    def self.load_scenario(name)
      @loaded ||= {}
      @loaded[name] ||= JSON.parse(BreakEscape::ScenarioBinding.render(
                                     File.read(BreakEscape::Engine.root.join("scenarios/#{name}/scenario.json.erb")), {}
                                   ))
    end

    def self.npcs(scenario)
      list = Array(scenario['npcs'])
      scenario['rooms'].each_value { |r| list += Array(r['npcs']) }
      list
    end

    # [scenario name, npc id, item hash, gate] for every gated entry in the four scenarios
    def self.gated_entries
      SCENARIOS.flat_map do |name|
        npcs(load_scenario(name)).flat_map do |npc|
          Array(npc['itemsHeld']).select { |i| i['giveRequires'] }.map { |i| [name, npc['id'], i, i['giveRequires']] }
        end
      end
    end

    test 'the shipped scenarios gate exactly the relayed items, with the agreed evidence' do
      found = Hash.new { |h, k| h[k] = Hash.new { |hh, kk| hh[kk] = {} } }
      self.class.gated_entries.each { |name, npc, item, gate| found[name][npc][item['id']] = gate }
      assert_equal EXPECTED, found.transform_values { |v| v.transform_values(&:to_h) }.to_h
    end

    def build(name)
      @name = name
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: self.class.load_scenario(name),
        player_state: {}
      )
    end

    # The live client posts the whole scenario item, gate included (inventory.js), so the test does too.
    def add(item, npc_id)
      post inventory_game_url(@game), params: { action_type: 'add', item: item, source_npc_id: npc_id }, as: :json
      response
    end

    def inventory_ids
      Array(@game.reload.player_state['inventory']).map { |i| i['id'] }
    end

    def unknown_body(npc_id)
      post inventory_game_url(@game), params: { action_type: 'add', item: { 'type' => 'keycard', 'id' => 'no_such_card', 'name' => 'Nothing' },
                                                source_npc_id: npc_id }, as: :json
      assert_response :unprocessable_entity
      response.parsed_body
    end

    def meet(npc_id)
      state = @game.reload.player_state.deep_dup
      state['encounteredNPCs'] = (Array(state['encounteredNPCs']) + [npc_id]).uniq
      @game.update!(player_state: state)
    end

    def ko(npc_id)
      put sync_state_game_url(@game), params: { npcHostility: { npc_id => { hostile: true, ko: true } } }, as: :json
      assert_response :success
    end

    def give_evidence(gate)
      if gate['npcKo']
        ko(gate['npcKo'])
      else
        meet(gate['npcMet'])
      end
    end

    gated_entries.each do |name, npc_id, item, gate|
      test "#{name} #{item['id']}: refused before #{gate.keys.first}, added after, idempotent" do
        build(name)
        meet(npc_id) # the holder is HaX, met from the first call; only the gate's own evidence is missing
        base = inventory_ids # the scenario's starting kit
        body = add(item, npc_id).parsed_body
        assert_response :unprocessable_entity
        assert_equal "Item not found in scenario: #{item['type']}", body['message']
        assert_equal unknown_body(npc_id).except('message'), body.except('message'), 'same shape as an item that is not there'
        assert_equal base, inventory_ids
        assert_nil @game.reload.player_state['npc_given_items']&.dig(npc_id), 'no gift recorded'
        assert_equal 422, add(item, nil).status, 'the pickpocket path is refused the same way'

        if gate['npcKo']
          # Review m2: the realistic forgery. The player has met the KO target (walked into the room) but not
          # knocked them out, so a bare POST is still refused.
          meet(gate['npcKo'])
          assert_equal 422, add(item, npc_id).status, 'met is not enough: the KO record is the evidence'
          assert_equal base, inventory_ids
        end

        give_evidence(gate)
        assert_equal 200, add(item, npc_id).status, response.body
        assert_includes inventory_ids, item['id']
        2.times { assert_equal 200, add(item, npc_id).status, response.body }
        assert_equal 1, inventory_ids.count(item['id']), 'a second add is idempotent'
        given = Array(@game.reload.player_state.dig('npc_given_items', npc_id)).select { |g| g['id'] == item['id'] }
        assert_equal 1, given.size
      end
    end

    # Review R5 m1: the bootstrap ships the relayed item without its text (giveRequires: true,
    # textWithheld: true), and the client posts that stripped copy. The add must answer with the
    # released text and store it. The copy is built with the server's own key list. Text is checked by
    # presence and length only, never by value (the password note carries a password).
    WITHHELD_CASES = [
      ['m05_insider_trading', 'agent_0x99_handler', 'relayed_server_password_note', { 'npcKo' => 'owen_gallagher' }],
      ['m05_insider_trading', 'agent_0x99_handler', 'relayed_door_log', { 'npcKo' => 'owen_gallagher' }],
      ['m06_follow_the_money', 'agent_0x99_handler', 'relayed_password_dictionary', { 'npcMet' => 'irina_volkova' }]
    ].freeze

    WITHHELD_CASES.each do |name, npc_id, item_id, gate|
      test "#{name} #{item_id}: the stripped client copy is answered with released text and stored with it" do
        build(name)
        meet(npc_id)
        authored = self.class.npcs(self.class.load_scenario(name)).flat_map { |n| Array(n['itemsHeld']) }.find { |i| i['id'] == item_id }
        text_keys = BreakEscape::Game::GATED_TEXT_KEYS.select { |k| authored[k].to_s.length > 20 }
        assert_not_empty text_keys, 'the authored item carries text under a gated key'

        shipped = authored.except(*BreakEscape::Game::GATED_TEXT_KEYS).merge('giveRequires' => true, 'textWithheld' => true)
        text_keys.each { |k| assert_not shipped.key?(k), "the shipped copy has no #{k}" }

        meet(gate['npcKo']) if gate['npcKo'] # the KO target was met before being knocked out
        give_evidence(gate)
        assert_equal 200, add(shipped, npc_id).status, response.body

        released = response.parsed_body['released']
        assert_kind_of Hash, released, 'the add answers with released fields'
        text_keys.each { |k| assert_operator released[k].to_s.length, :>, 20, "released #{k} is present" }

        stored = @game.reload.player_state['inventory'].find { |i| i['id'] == item_id }
        assert_not_nil stored
        text_keys.each { |k| assert_operator stored[k].to_s.length, :>, 20, "stored copy has its #{k}" }
      end
    end
  end
end
