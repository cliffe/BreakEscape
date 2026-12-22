require 'test_helper'

# lab_exploitation and lab_post_exploitation have one flag station for two machines. The station takes the flags
# of the student's own machines (post-exploitation's Linux machine has four, the others one each), and the aim completes when all of them are in, in any order.
module BreakEscape
  class LabTwoMachineFlagsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    LABS = {
      'lab_exploitation' => { 'windows_server' => %w[own-w1], 'linux_server' => %w[own-l1] },
      'lab_post_exploitation' => { 'windows_server' => %w[own-w1], 'linux_server' => %w[own-l1 own-l2 own-l3 own-l4] }
    }.freeze

    def build_game(lab, flags_by_vm)
      text = File.read(Engine.root.join('scenarios', lab, 'scenario.json.erb'))
      data = JSON.parse(ScenarioBinding.render(text, { 'flags_by_vm' => flags_by_vm }))
      Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                   scenario_data: data)
    end

    def submit(game, flag)
      post flags_game_url(game), params: { flag: flag, stationId: 'flag_station_lab' }, as: :json
      response.parsed_body
    end

    def status(game)
      game.reload.player_state.dig('objectivesState', 'tasks', 'submit_all_flags', 'status')
    end

    LABS.each do |lab, flags|
      test "#{lab}: the student's own flags finish the aim, in any order" do
        game = build_game(lab, flags)
        all = flags.values.flatten.reverse
        all[0..-2].each do |flag|
          assert_equal true, submit(game, flag)['success']
          assert_not_equal 'completed', status(game)
        end
        assert_includes submit(game, all.last)['completedTasks'], 'submit_all_flags'
        assert_equal 'completed', status(game)
      end

      test "#{lab}: a flag from neither machine is refused" do
        game = build_game(lab, flags)
        assert_not_equal true, submit(game, 'someone-elses')['success']
        assert_not_equal 'completed', status(game)
      end
    end
  end
end
