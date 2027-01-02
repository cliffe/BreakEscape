require 'test_helper'

# scenarios/test_influence played through the real endpoints: buying clues, every way of raising influence, both
# quests and a reload.
module BreakEscape
  class DeductionInfluenceDemoTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    DEMO = Engine.root.join('scenarios/test_influence/scenario.json.erb')
    PAIR = %w[nell gil].freeze
    QUEST_ITEMS = { 'nell' => 'inf_hymn_book', 'gil' => 'inf_tide_table' }.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      data = JSON.parse(ScenarioBinding.render(File.read(DEMO)))
      ps = { 'currentRoom' => 'inf_hall', 'unlockedRooms' => ['inf_hall'], 'unlockedObjects' => [], 'inventory' => [],
             'encounteredNPCs' => PAIR.dup, 'globalVariables' => {}, 'notes' => [], 'health' => 100,
             'objectivesState' => { 'tasks' => {}, 'aims' => {} } }
      @game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data,
                           player_state: ps)
      @game.deal_topic_clues!(seed: 7)
      @game.player_state['deduction'] = { 'v' => 1, 'earned' => [] }
      @game.save!
    end

    def post_for(url, body)
      post url, params: body, as: :json
      assert_response :success, response.body
      response.parsed_body
    end

    def sync_global(name)
      put sync_state_game_url(@game), params: { globalVariables: { name => true } }, as: :json
      assert_response :success
    end

    def ask(speaker, about, topic)
      post_for(deduction_ask_game_url(@game), { speaker: speaker, about: about, topic: topic, channel: 'person' })
    end

    def moment(id)
      post_for(deduction_moment_game_url(@game), { id: id })
    end

    def global(name)
      @game.reload.player_state.dig('globalVariables', name)
    end

    def have(suspect)
      @game.reload.influence_of(suspect)
    end

    def tide
      @game.reload.doom_level
    end

    # The item as the scenario writes it, in a container or held by somebody.
    def demo_item(id, node = @game.scenario_data)
      case node
      when Hash
        return node if node['id'] == id && node['type'].is_a?(String) && node.key?('takeable')

        node.values.lazy.filter_map { |v| demo_item(id, v) }.first
      when Array
        node.lazy.filter_map { |v| demo_item(id, v) }.first
      end
    end

    # As the game does on first opening a container that has no lock.
    def open_container(id)
      post_for(unlock_game_url(@game), { targetType: 'object', targetId: id, method: 'unlocked' })
    end

    def take(item)
      added = post_for(inventory_game_url(@game), { action_type: 'add', item: item })
      assert_equal true, added['success'], added.inspect
    end

    def bag
      @game.reload.player_state['inventory'].map { |i| i['id'] || i.dig('scenarioData', 'id') }
    end

    def snapshot
      @game.reload
      { view: @game.influence_public_view, rows: @game.influence_rows.map(&:dup), tide: @game.doom_level,
        earned: @game.player_state.dig('deduction', 'earned').sort, bag: bag.sort,
        offers: PAIR.flat_map { |s| ["inf_#{s}", "con_#{s}", "rap_#{s}"].map { |g| [g, global(g)] } } }
    end

    def reload_game
      get scenario_game_url(@game)
      assert_response :success
      get game_url(@game)
      assert_response :success
    end

    test 'the demo: buy, favour, con, both rapports, both quests, then a reload that counts nothing twice' do
      assert_equal [1, 1], PAIR.map { |s| have(s) }

      bought = ask('nell', 'gil', 'location')
      assert_equal true, bought['asked'], bought.inspect
      assert_equal 0, have('nell')
      assert_equal({ 'asked' => false, 'reason' => 'influence', 'need' => 1, 'have' => 0 },
                   ask('nell', 'gil', 'belongings'))

      assert_equal true, post_for(deduction_favour_ask_game_url(@game), { suspect: 'nell' })['asked']
      wanted = TopicClues.relic_for(@game.reload.scenario_data, global('fav_nell_wants'))['items'].first
      open_container('inf_cabinet')
      take(demo_item(wanted))
      done = post_for(deduction_favour_game_url(@game), { suspect: 'nell' })
      gift = done['effects'].flat_map { |e| e['actions'] }.find { |a| a['type'] == 'give_item' }
      assert gift, done.inspect
      assert_equal 2, have('nell')
      take(gift['item'])
      sync_global('demo_kettle_asked')
      assert_includes bag, 'inf_seed_cake'

      about_self = ask('nell', 'nell', 'location')
      assert_equal true, about_self['asked'], about_self.inspect
      assert_equal 0, have('nell')

      assert_equal true, global('con_nell'), 'the con opens once 2 has ever been reached'
      assert_equal true, moment('nell_con')['counted']
      assert_equal 1, have('nell')

      assert_equal false, moment('nell_rapport')['counted'], 'not before the post is read'
      assert post_for(feed_post_game_url(@game), { npc_id: 'nell' })['post']
      sync_global('se_feed_read_nell_cat')
      assert_equal true, global('rap_nell')
      assert_equal true, moment('nell_rapport')['counted']
      assert_equal 2, have('nell')

      # Gil's post is on Gil's profile page, so only a tap notes it
      assert_equal false, moment('gil_rapport')['counted'], 'not before the post is tapped'
      sync_global('se_feed_read_gil_boat')
      assert_not global('rap_gil'), 'a profile post counts only when tapped'
      sync_global('se_intel_gil_boat')
      assert_equal true, global('rap_gil')
      assert_equal 1, have('gil')
      assert_equal true, moment('gil_rapport')['counted']
      assert_equal 2, have('gil')
      assert_not global('rap_gil')
      assert_equal false, moment('gil_rapport')['counted'], 'it pays once'
      assert_equal 2, have('gil')

      guilty, honest = PAIR.partition { |s| @game.reload.send(:deduction_guilty?, s) }.map(&:first)
      assert guilty && honest, 'one of the two is dealt guilty'
      open_container('inf_crate')
      { guilty => 20, honest => -8 }.each do |suspect, change|
        take(demo_item(QUEST_ITEMS.fetch(suspect)))
        sync_global("pq_#{suspect}_taken")
        before = tide
        handed = post_for(deduction_quest_game_url(@game), { suspect: suspect })
        cells = @game.reload.deduction_suspect_cells(suspect)
        assert_equal 5, cells.size
        assert_empty cells - handed.dig('case', 'earned')
        assert_equal change, tide - before
      end

      before = snapshot
      reload_game
      assert_equal before, snapshot

      assert_equal true, ask('nell', 'gil', 'location')['repeat']
      assert_equal true, ask('nell', 'nell', 'location')['repeat']
      post_for(deduction_favour_game_url(@game), { suspect: 'nell' })
      assert_equal false, moment('nell_con')['counted']
      assert_equal false, moment('nell_rapport')['counted']
      assert_equal false, moment('gil_rapport')['counted']
      sync_global('se_feed_read_nell_cat')
      sync_global('se_intel_gil_boat')
      PAIR.each { |s| post_for(deduction_quest_game_url(@game), { suspect: s }) }
      assert_equal before, snapshot
    end
  end
end
