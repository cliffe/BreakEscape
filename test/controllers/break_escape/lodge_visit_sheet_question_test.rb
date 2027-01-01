# frozen_string_literal: true

require 'test_helper'

# EH1 lodge, bar PC (FIX3 item 1): the notebook question on the door controller's jobs service
# (techniqueDeductions lodge_maint_job) opens for the player who signs in at the bar PC and reads the
# visit sheet there, without taking a copy. Every step is a real request, as the browser makes it:
# the sign-in (POST login), then the sheet's read (its onRead global, saved by the soon sync), then the
# Notebook's ask (GET technique_deductions). The password is read into a variable and never printed.
module BreakEscape
  class LodgeVisitSheetQuestionTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/eh_lodge/scenario.json.erb', __dir__)
    QUESTION = 'lodge_maint_job'
    PC = 'lodge_bar_pc'
    SHEET = 'lodge_saltgate_visit_sheet'

    def build_game
      data = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      @game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                           scenario_data: data)
      assert_equal :ok, @game.choose_player_role!('technician')[:status]
      @game.player_state['unlockedRooms'] = %w[lodge_quay lodge_foyer lodge_hall lodge_bar]
      @game.player_state['currentRoom'] = 'lodge_bar'
      @game.save!
      @data = data
    end

    def game_path(suffix)
      "/break_escape/games/#{@game.id}/#{suffix}"
    end

    def open_ids
      get game_path('technique_deductions'), as: :json
      assert_response :success, response.body
      response.parsed_body['deductions'].reject { |d| d['solved'] }.map { |d| d['id'] }
    end

    # The sheet as the scenario puts it on the bar PC's desktop
    def sheet
      pc = @data['rooms'].values.flat_map { |r| Array(r['objects']) }.find { |o| o['id'] == PC }
      assert pc, 'the bar PC is in a room'
      Array(pc['contents']).find { |o| o['id'] == SHEET }.tap { |s| assert s, 'the visit sheet is on the bar PC' }
    end

    def kwame
      @game.send(:account_npcs).find { |n| n['id'] == 'ded_l_barman' }.tap { |n| assert n, 'Kwame holds an account' }
    end

    setup do
      player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name = 'TestAgent'
      end
      build_game
    end

    test 'signed in at the bar PC and the sheet read there (no copy taken): the jobs question opens' do
      refute_includes open_ids, QUESTION, 'not before anything is done'

      password = kwame['creds']['password']
      post game_path('login'), params: { pc_id: PC, username: kwame['creds']['username'], password: password }, as: :json
      assert_response :success
      assert_equal true, response.parsed_body['success']
      refute_includes open_ids, QUESTION, 'signed in, sheet not read yet'

      # Reading the sheet at the PC writes its onRead globals; the soon sync saves them as they are
      read = sheet['onRead']&.dig('setVariable')
      assert read.is_a?(Hash) && read.any?, 'the sheet carries an onRead setVariable'
      put game_path('sync_state'), params: { globalVariables: read }, as: :json
      assert_response :success, response.body

      assert_includes open_ids, QUESTION, 'the question opens once the read is saved'
      held = Array(@game.reload.player_state['inventory']).map { |i| i['id'] }
      refute_includes held, SHEET, 'the sheet was never taken'
    end

    test 'the sheet read without a sign-in there does not open it' do
      put game_path('sync_state'), params: { globalVariables: sheet['onRead']['setVariable'] }, as: :json
      assert_response :success, response.body
      refute_includes open_ids, QUESTION
    end
  end
end
