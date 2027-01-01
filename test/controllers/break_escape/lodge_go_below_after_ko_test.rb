require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# Going below straight after a knockout, before that knockout's own settle request has succeeded (it is refused for the
# first seconds of a fight): go_below settles the fight itself. BE_KO_DEALS sets how many deals are tried (default 3).
# A failure names the exception class and our first line in the trace, never its message or any game data.
module BreakEscape
  class LodgeGoBelowAfterKoTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    DEALS = Integer(ENV.fetch('BE_KO_DEALS', '3'))
    OUR_CODE = %r{\A#{Regexp.escape(Engine.root.to_s)}/(app|lib)/}.freeze

    # plain: accuse and knock out. proved: the member's clues are found before the accusation (the early catch).
    # mark: the tide stands one short of a mark when the player goes below.
    VARIANTS = %i[plain proved mark].freeze

    class Broken < StandardError; end

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def ids_in(list, out = [])
      Array(list).each { |o| (out << o['id'] if o['id']; ids_in(o['contents'], out)) if o.is_a?(Hash) }
      out
    end

    def game_for(seed)
      game = Game.new(scenario_data: JSON.parse(ScenarioBinding.render(File.read(PATH))))
      assert game.deal_topic_clues!(seed: seed), "seed #{seed}: no deal"
      data = game.scenario_data
      suspects = data.dig('social', 'deduction', 'quests').keys
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: data,
                                   state: { 'encounteredNPCs' => suspects, 'unlockedRooms' => data['rooms'].keys,
                                            'unlockedObjects' => data['rooms'].values.flat_map { |r| ids_in(r['objects']) } })
    end

    def where(error)
      line = Array(error.backtrace).find { |l| l.match?(OUR_CODE) }
      "#{error.class} at #{line ? line.delete_prefix("#{Engine.root}/").sub(/:in .*/, '') : 'no line of ours'}"
    end

    # One browser request. Raises Broken, carrying only class and line, when the action raised.
    def send_json(verb, path, params)
      raised = nil
      watch = ->(*, payload) { raised ||= payload[:exception_object] }
      ActiveSupport::Notifications.subscribed(watch, 'process_action.action_controller') do
        public_send(verb, path, params: params, as: :json)
      end
      raise Broken, where(raised) if raised

      [response.status, response.parsed_body]
    end

    def record_of(game, who)
      game.reload.player_state.dig('deduction', 'accusations', who) || {}
    end

    # Leaves the tide one short of one of its marks (a different one from deal to deal)
    def stand_short_of_a_mark(game, seed)
      config = game.send(:doom_model_config)
      marks = Game.doom_thresholds_in(Game.doom_config_in(game.scenario_data) || {}).filter_map { |t| t['at'] }.sort
      assert config && marks.any?, 'the mission has tide marks'
      rec = game.send(:doom_record!)
      rec['added'] += marks[seed % marks.length] - 1 - DoomModel.level_of(config, rec)
      game.save!
    end

    def crossed(game)
      Array(game.reload.player_state.dig('doom', 'crossed')).length
    end

    # Returns [the accusation opened on proof, going below crossed a mark]
    def go_below_after_ko(seed, guilty, variant)
      game = game_for(seed)
      members = game.send(:deduction_suspects).select { |s| game.send(:deduction_guilty?, s) == guilty }
      assert members.any?, "seed #{seed}: no member of that kind"
      who = members[seed % members.length]
      room = game.scenario_data['rooms'].find { |_, r| Array(r['npcs']).any? { |n| n['id'] == who } }.first
      game.player_state['currentRoom'] = room
      if variant == :proved
        cells = game.send(:deduction_suspect_cells, who)
        game.earn_cells!(cells, fade_check: false, origin: { 'how' => 'search', 'from' => who })
      end
      game.save!

      status, body = send_json(:post, deduction_accuse_game_url(game), { suspect: who })
      assert status == 200 && body['ok'] == true, "accuse answered #{status}"

      # The knockout, as the browser saves it: the NPC state at once, then the synced hostility record
      status, body = send_json(:post, update_room_game_url(game),
                               { roomId: room, actionType: 'update_npc_state',
                                 data: { npcId: who, stateChanges: { isKO: true, currentHP: 0 } } })
      assert status == 200 && body['success'] == true, "the knockout answered #{status}"
      status, = send_json(:put, sync_state_game_url(game),
                          { npcHostility: { who => { hostile: true, ko: true } },
                            globalVariables: { pq_seal: true, pq_last_bell: true },
                            clientTs: (Time.now.to_f * 1000).to_i })
      assert status == 200, "sync_state answered #{status}"

      # The way below is open, whether or not the sync is allowed to say so
      game.reload
      game.player_state['globalVariables'].merge!('pq_seal' => true, 'pq_last_bell' => true)
      stand_short_of_a_mark(game, seed) if variant == :mark
      game.save!

      record = record_of(game, who)
      assert record['state'] == 'open', 'the fight record was already closed before go_below'
      assert game.send(:npc_defeated?, who), 'the server does not hold the knockout'

      before = crossed(game)
      status, = send_json(:post, deduction_go_below_game_url(game), {})
      assert status == 200, "go_below answered #{status}"
      assert game.reload.player_state.dig('deduction', 'finale').is_a?(Hash), 'no finale record'
      assert record_of(game, who)['state'] == 'settled', 'go_below did not settle the fight'
      [record['proved'] == true, crossed(game) > before]
    end

    test 'going below straight after a knockout settles the fight and stamps the finale' do
      failures = []
      proved = 0
      marked = 0
      (1..DEALS).each do |seed|
        [true, false].each do |guilty|
          VARIANTS.each do |variant|
            tag = "seed #{seed} kind #{guilty ? 'A' : 'B'} #{variant}"
            begin
              opened_on_proof, crossed_a_mark = go_below_after_ko(seed, guilty, variant)
              proved += 1 if opened_on_proof && guilty && variant == :proved
              marked += 1 if crossed_a_mark && variant == :mark
            rescue Broken => e
              failures << "#{tag}: #{e.message}"
            rescue Minitest::Assertion => e
              failures << "#{tag}: #{e.message.lines.first.strip}"
            rescue StandardError => e
              failures << "#{tag}: #{where(e)}"
            end
          end
        end
      end
      puts "go below after KO: #{DEALS} deals, #{failures.length} failures, #{proved} early catches, #{marked} marks crossed" if ENV['BE_KO_DEALS']
      assert failures.empty?, "#{failures.length} failed:\n#{failures.first(60).join("\n")}"
      assert proved.positive?, 'no deal reached the early catch'
      assert marked.positive?, 'no deal crossed a mark on the way below'
    end
  end
end
