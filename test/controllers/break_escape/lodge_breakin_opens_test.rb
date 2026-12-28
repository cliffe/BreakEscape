require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# Searching a member's own bag (Menon's is a laptop) opens "Ask about..." for that member and nobody else, whichever
# kind of clue the player looked for. Found missing in a live game: the engine rule is in deduction_breakin_test.rb,
# this pins it on the real lodge.
module BreakEscape
  class LodgeBreakinOpensTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')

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

    # Every room reached and every lock opened; a sign-in PC also needs a session.
    def game_for(data, seed)
      game = Game.new(scenario_data: data.deep_dup)
      assert game.deal_topic_clues!(seed: seed)
      data = game.scenario_data
      objects = data['rooms'].values.flat_map { |r| ids_in(r['objects']) }
      sessions = objects.to_h { |id| [id, { 'id' => id, 'via' => 'claim' }] }
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: data,
                                   state: { 'encounteredNPCs' => data.dig('social', 'deduction', 'quests').keys,
                                            'unlockedRooms' => data['rooms'].keys, 'unlockedObjects' => objects,
                                            'sessions' => sessions })
    end

    def open_to_questions(game)
      game = Game.find(game.id)
      people = game.send(:deduction_suspects)
      server = people.select { |s| game.topic_opener_held?(s) }
      assert_equal server, people.select { |s| game.topic_clues_public_view['openers'][s] }, 'the page and the server agree'
      server
    end

    test "each member's own bag opens that member alone, whichever clue it gave" do
      data = JSON.parse(ScenarioBinding.render(File.read(PATH)))
      clues = data.dig('social', 'deduction', 'topicClues')
      # The clue handed out in the briefing opens its own person from the start: left out, so every bag is on trial
      assert clues.delete('opening')
      people = clues['breakIns'].keys
      assert_equal 5, people.size
      people.product(TopicClues::TOPICS).each do |suspect, topic|
        game = game_for(data, 7)
        assert_empty open_to_questions(game)
        post "#{game_url(game)}/deduction/breakin", params: { suspect: suspect, topic: topic }, as: :json
        assert_equal 200, response.status, "#{suspect} #{topic}"
        assert response.parsed_body['found'], "#{suspect} #{topic}: #{response.parsed_body['reason']}"
        assert_equal [suspect], open_to_questions(game), "#{suspect} #{topic}"
      end
    end
  end
end
