# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../support/mission_render_stub'

module BreakEscape
  # PLAYB 3: after the night's log is signed (pq_last_bell), the objectives say so. Display only: the scored tasks keep
  # their ids, status and count and read "(log signed, scored at the end)"; the two "before you sign" tasks read struck
  # through with "Log signed" (lostWhenGlobal). Before sign-off every title is as it was. Read from the real path: a game
  # made from the rendered mission, signed through PUT sync_state, then GET /scenario and GET /objectives as the browser
  # gets them (jsonb key order), reloaded.
  #
  # Rule for this file: no dealt value or guilty member is printed or put in a failure message.
  class Eh03SignedObjectivesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include ::MissionRenderStub
    render_stub :eh03_signed_objectives_render

    PATH = File.expand_path('../../scenarios/eh03_dead_reckoning/scenario.json.erb', __dir__)
    CREW = %w[dev joan conor luis beatrix].freeze
    SCORED = (CREW.map { |s| "s_call_#{s}" } + %w[s_all_stopped s_rite_held]).freeze
    BEFORE_SIGN = %w[s_talk_captain s_find_changer].freeze
    SIGNED = ' (log signed, scored at the end)'

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      @sc = JSON.parse(ScenarioBinding.render(File.read(PATH)))
      Thread.current[:eh03_signed_objectives_render] = @sc
      mission = Mission.find_or_create_by!(name: 'test_simple_success') do |m|
        m.display_name = 'Simple'
        m.published = true
        m.difficulty_level = 1
      end
      @game = DeductionDeal.stub(:new_seed, 7) { Game.create!(mission: mission, player: @player) }
    end

    def tasks_from(objectives)
      objectives.flat_map { |aim| aim['tasks'] || [] }.index_by { |t| t['taskId'] }
    end

    def served
      get scenario_game_url(@game)
      assert_response :success
      body = response.parsed_body
      [tasks_from(body['objectives']), body['savedGlobalVariables'] || {}]
    end

    # objectives-panel.js _taskTitle: the first truthy global of titleWhenGlobal, in the order served, else the title.
    def shown_title(task, globals)
      (task['titleWhenGlobal'] || {}).each { |name, title| return title if globals[name] && title.is_a?(String) && !title.empty? }
      task['title']
    end

    # aim-closed-by-skip.js taskLostPhrase, for an active optional task.
    def lost_phrase(task, globals)
      return '' unless task['status'] == 'active' && task['optional'] == true

      (task['lostWhenGlobal'] || {}).each { |name, phrase| return phrase.to_s.strip.presence || 'Too late' if globals[name] }
      ''
    end

    def sign
      put sync_state_game_url(@game), params: { globalVariables: { 'pq_last_bell' => true } }, as: :json
      assert_response :success, response.body
      assert_equal true, @game.reload.player_state.dig('globalVariables', 'pq_last_bell'), 'the sync kept the signature'
    end

    test 'before sign-off every title reads as it always did, and nothing is struck through' do
      tasks, globals = served
      authored = tasks_from(@sc['objectives'])
      (SCORED + BEFORE_SIGN).each do |id|
        assert tasks[id], id
        assert_equal authored[id]['title'], shown_title(tasks[id], globals), id
        assert_equal '', lost_phrase(tasks[id], globals), id
      end
    end

    test 'once signed the scored tasks say so, the same words for everyone, and the two before-you-sign tasks are struck' do
      sign
      2.times do |load|
        tasks, globals = served
        authored = tasks_from(@sc['objectives'])
        SCORED.each do |id|
          assert_equal "#{authored[id]['title']}#{SIGNED}", shown_title(tasks[id], globals), "#{id}, load #{load}"
          assert_equal 'active', tasks[id]['status'], "#{id}: not ticked by signing"
        end
        BEFORE_SIGN.each { |id| assert_equal 'Log signed', lost_phrase(tasks[id], globals), "#{id}, load #{load}" }
      end
    end

    test 'the signed wording reads the same whoever was knocked out or beaten (no hint of who was guilty)' do
      sign
      tasks, globals = served
      plain = SCORED.map { |id| shown_title(tasks[id], globals) }
      CREW.each do |s|
        %w[beaten wronged helped lost handed revealed].each do |k|
          g = globals.merge("pq_#{s}_#{k}" => true)
          assert_equal plain, SCORED.map { |id| shown_title(tasks[id], g) }, "#{s} #{k}"
          BEFORE_SIGN.each { |id| assert_equal 'Log signed', lost_phrase(tasks[id], g), "#{id}: #{s} #{k}" }
        end
      end
      # the only global any of these titles or marks reads is the signature
      (SCORED + BEFORE_SIGN).each do |id|
        keys = (tasks[id]['titleWhenGlobal'] || {}).keys + (tasks[id]['lostWhenGlobal'] || {}).keys
        assert_equal ['pq_last_bell'], keys, id
      end
    end

    test 'a task done before signing keeps its tick, and the scored task list and its counts are unchanged' do
      tasks, = served
      BEFORE_SIGN.each do |id|
        done = tasks[id].merge('status' => 'completed')
        assert_equal '', lost_phrase(done, { 'pq_last_bell' => true }), "#{id}: a tick wins"
      end
      ids = Game.topic_score_task_ids_in(@sc.dig('social', 'deduction', 'topicClues', 'score'))
      assert_equal CREW.size + 2, ids.size
      ids.each { |id| assert_includes SCORED, id }
      @sc['objectives'].each do |aim|
        (aim['tasks'] || []).each do |t|
          next unless t['lostWhenGlobal'] && BEFORE_SIGN.include?(t['taskId'])

          assert_equal true, t['optional'], "#{t['taskId']}: lostWhenGlobal only on an optional task"
        end
      end
    end
  end
end
