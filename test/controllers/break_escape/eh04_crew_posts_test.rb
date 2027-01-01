require 'test_helper'

# R'lyeh: the crew pages' post lines are clues. None may reach the browser with the page, the scenario data or any room's
# data; the laptop's web search fetches them. The free first clue is Ingrid's: the game starts holding it, opening their
# page claims it again without a second copy, and it stays after a reload. Lines are read from the dealt game and compared here; messages name only ids.
module BreakEscape
  class Eh04CrewPostsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/eh04_rlyeh/scenario.json.erb', __dir__)
    CREW = %w[solheim brooks bell ito karimi].freeze
    FIRST_CLUE = 'tc_solheim_interests_0'.freeze

    setup do
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      )
      rooms = @game.scenario_data['rooms'].keys
      @game.update!(player_state: @game.player_state.merge('currentRoom' => 'bridge', 'unlockedRooms' => rooms))
      # A game made from ready scenario data skips the deal, so deal and seed the opening as a new game does.
      @game.deal_topic_clues!(seed: 1, strict: true)
      @game.seed_topic_opening!
      @game.save!
    end

    # post id => the line dealt to that page.
    def dealt_lines
      tc = @game.scenario_data.dig('social', 'deduction', 'topicClues')
      CREW.to_h do |s|
        clue = tc.dig('dealt', 'tiles', s, 'interests', 0)
        line = tc.dig('postTexts', "post_#{s}", 'texts', clue)
        assert line.to_s.length > 10, "post_#{s}: no line dealt"
        ["post_#{s}", line]
      end
    end

    def strings_in(node, out = [])
      case node
      when Hash then node.each_value { |v| strings_in(v, out) }
      when Array then node.each { |v| strings_in(v, out) }
      else out << node.to_s
      end
      out
    end

    # "<post id> in <where>" for each wanted line found in the page, the scenario data or any room's data.
    def loaded_leaks(wanted)
      urls = [game_url(@game), scenario_game_url(@game)] +
             @game.scenario_data['rooms'].keys.map { |r| room_game_url(@game, room_id: r) }
      urls.flat_map do |url|
        get url
        follow_redirect! if response.redirect?
        assert_equal 200, response.status, 'a page or data request failed'
        assert_not request.path.end_with?('/role'), 'landed on the role page, not the game'
        texts = response.media_type == 'application/json' ? strings_in(response.parsed_body) : [CGI.unescapeHTML(response.body)]
        where = request.path.split("/games/#{@game.id}").last.presence || 'the page'
        wanted.select { |_, line| texts.any? { |t| t.include?(line) } }.keys.map { |id| "#{id} in #{where}" }
      end
    end

    def claim_first_clue
      post deduction_fact_game_url(@game), params: { fact: FIRST_CLUE, via: 'osint', id: 'post_solheim' }, as: :json
      assert_equal 200, response.status, 'the first clue claim failed'
      response.parsed_body
    end

    def earned
      Array(@game.reload.player_state.dig('deduction', 'earned'))
    end

    test 'no post line reaches the page, a room or the scenario data before a crew page is opened' do
      lines = dealt_lines
      assert_equal [], loaded_leaks(lines)
      assert_equal 1, earned.count(FIRST_CLUE), 'the free first clue is not held at the start'
    end

    test "with Ingrid's page opened the first clue is held once, and it survives a reload" do
      lines = dealt_lines
      get osint_texts_game_url(@game), params: { launcher: 'laptop_app_app_osint' }, as: :json
      assert_equal 200, response.status, 'the web search app got no answer'
      assert response.parsed_body.dig('texts', 'post_solheim') == lines['post_solheim'], "post_solheim: not the dealt line"

      first = claim_first_clue
      assert first['granted'], 'the first clue was not granted'
      assert first['facts'].keys.include?(FIRST_CLUE), 'the claim answered another fact'
      again = claim_first_clue
      assert_equal first['facts'].keys, again['facts'].keys
      assert_equal 1, earned.count(FIRST_CLUE)

      @game = Game.find(@game.id)
      assert_equal 1, earned.count(FIRST_CLUE), 'the first clue did not survive a reload'
      others = lines.except('post_solheim')
      assert_equal [], loaded_leaks(others)
      assert claim_first_clue['granted'], 'the first clue was refused after a reload'
      assert_equal 1, earned.count(FIRST_CLUE)
    end
  end
end
