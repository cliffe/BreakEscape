# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require 'tmpdir'
require_relative '../../support/keyring_login_scenario'
require_relative '../../support/helpdesk_answer_shapes'

module BreakEscape
  # A desk's optional `onFailGlobal`: the server sets it true when a wrong answer uses up the desk's
  # tries; a client sync cannot clear it, and the burned desk refuses every later request.
  class HelpdeskOnFailGlobalTest < ActiveSupport::TestCase
    include HelpdeskAnswerShapes

    KS = KeyringLoginScenario
    T0 = Time.zone.at(1_800_000_000)
    BURN = 'it_desk_burned'
    EVENTS = %w[helpdesk_request account_password_reset account_mfa_reenrolled signin_fail signin_lockout].freeze
    RIGHT_SAM = { 'staff_no' => 'A-1042', 'manager' => 'Dana Pryce' }.freeze
    WRONG = { 'staff_no' => 'nope', 'manager' => 'nobody' }.freeze

    LINE = "One more wrong answer and I'll have to flag this account."

    def build(with_field: true, warning: nil)
      data = KS.scenario
      data['logSources'] = { 'desk' => { 'title' => 'Desk', 'events' => EVENTS } }
      desk = { 'npc' => 'ria', 'verify' => 'questions', 'questions' => %w[staff_no manager], 'minCorrect' => 2,
               'maxTries' => 2, 'resets' => %w[password],
               'questionLabels' => { 'staff_no' => 'Staff number', 'manager' => 'Line manager' } }
      desk['onFailGlobal'] = BURN if with_field
      desk['lastTryWarning'] = warning if warning
      data['helpdesks'] = { 'it_desk' => desk }
      data['globalVariables'] = (data['globalVariables'] || {}).merge(BURN => false)
      npcs = data['rooms']['lobby']['npcs']
      npcs << { 'id' => 'ria', 'displayName' => 'Ria Desk', 'npcType' => 'person', 'position' => { 'x' => 6, 'y' => 2 } }
      npcs.find { |n| n['id'] == 'sam' }['creds'].merge!('resetPassword' => 'Tern-Harbour-41', 'recovery' => RIGHT_SAM.dup)
      create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                         scenario: data,
                         player_state: { 'currentRoom' => 'lobby', 'encounteredNPCs' => %w[ria sam lena] })
    end

    setup do
      travel_to T0
      @game = build
    end

    teardown { travel_back }

    def ask(answers, game: @game)
      game.request_helpdesk!('it_desk', 'sokafor', 'password', answers, nil)
    end

    def burned?(game = @game)
      game.player_state.dig('globalVariables', BURN) == true
    end

    test 'the last wrong answer sets the global, tells the browser and records the write' do
      first = ask(WRONG)
      assert_equal 1, first[:body][:triesLeft]
      assert_not burned?
      assert_nil first[:body][:globals]

      last = ask(WRONG)
      assert_equal 0, last[:body][:triesLeft]
      assert burned?
      assert_equal({ BURN => true }, last[:body][:globals])
      assert_includes @game.server_write_record[:globals], BURN
    end

    test 'a success and a wrong answer short of the limit do not set it' do
      ask(WRONG)
      res = ask(RIGHT_SAM)
      assert_equal :ok, res[:status]
      assert_not burned?
    end

    test 'an unavailable or unknown-desk answer never uses a try or burns; only wrong answers do' do
      tries = -> { @game.send(:helpdesk_tries_view).values.sum { |e| e['n'].to_i } }
      3.times do
        # a reset this desk does not offer, and a desk that does not exist: refused before any try is judged
        assert_equal 'unavailable', @game.request_helpdesk!('it_desk', 'sokafor', 'email', WRONG, nil)[:body][:reason]
        assert_equal 'not_found', @game.request_helpdesk!('no_such_desk', 'sokafor', 'password', WRONG, nil)[:body][:reason]
      end
      assert_equal 0, tries.call
      assert_not burned?

      # a desk already burned answers unavailable and its count stays where it was
      2.times { ask(WRONG) }
      assert burned?
      before = tries.call
      3.times { assert_equal 'unavailable', ask(WRONG)[:body][:reason] }
      assert_equal before, tries.call
    end

    test 'a desk with no onFailGlobal is unchanged when its tries run out' do
      game = build(with_field: false)
      2.times { ask(WRONG, game: game) }
      last = ask(WRONG, game: game)
      assert_equal :unprocessable_entity, last[:status]
      assert_equal 'blocked', last[:body][:reason]
      assert_not burned?(game)
      assert_empty game.send(:server_helpdesk_burn_global_names)
    end

    test 'the desk keeps refusing after the burn, even with right answers and after the stop lapses' do
      2.times { ask(WRONG) }
      assert burned?
      assert_equal [:unprocessable_entity, { reason: 'unavailable' }], ask(RIGHT_SAM).values_at(:status, :body)
      travel_to T0 + (HelpdeskModel::DESK_STOP_SECONDS * 3)
      assert_equal [:unprocessable_entity, { reason: 'unavailable' }], ask(RIGHT_SAM).values_at(:status, :body)
      assert_not @game.account_reset?('sam', 'password')
    end

    test 'the field is a server-owned global' do
      assert @game.server_owned_global_name?(BURN)
    end

    # --- the five-minute lapse -------------------------------------------------------------------

    test 'a desk with onFailGlobal keeps its count past the lapse, so waiting cannot dodge the burn' do
      assert_equal 1, ask(WRONG)[:body][:triesLeft]
      travel_to T0 + (HelpdeskModel::DESK_STOP_SECONDS * 4)
      assert_equal 1, @game.send(:helpdesk_tries_view).values.sum { |e| e['n'].to_i }, 'the count is still there'
      last = ask(WRONG)
      assert_equal 0, last[:body][:triesLeft], 'the second wrong answer is the last one, however long the wait'
      assert burned?
    end

    test 'another name asking after the lapse does not sweep away a lifetime desk\'s spent count (the keep rule)' do
      @game.request_helpdesk!('it_desk', 'sokafor', 'password', WRONG, nil)
      travel_to T0 + (HelpdeskModel::DESK_STOP_SECONDS * 2)
      other = @game.request_helpdesk!('it_desk', 'quayle', 'password', WRONG, nil)
      assert_equal 1, other[:body][:triesLeft]
      counts = @game.send(:helpdesk_tries_view).select { |k, _| k.start_with?('it_desk|') }.transform_values { |e| e['n'].to_i }
      assert_equal 2, counts.size, 'both names are still on the table'
      assert_equal [1, 1], counts.values, "the first name's count is intact"
      # and it is still live: its next wrong answer is the last one
      last = @game.request_helpdesk!('it_desk', 'sokafor', 'password', WRONG, nil)
      assert_equal 0, last[:body][:triesLeft]
      assert burned?
    end

    test 'a desk without onFailGlobal still lifts its count after the lapse' do
      game = build(with_field: false)
      assert_equal 1, ask(WRONG, game: game)[:body][:triesLeft]
      travel_to T0 + HelpdeskModel::DESK_STOP_SECONDS
      assert_equal 1, ask(WRONG, game: game)[:body][:triesLeft], 'the count went back to 0 and this is try one again'
      assert_not burned?(game)
    end

    test 'a wrong answer that leaves one try carries the desk line; the first and the burning ones do not' do
      game = build(warning: LINE)
      three = ask(WRONG, game: game)
      assert_equal 1, three[:body][:triesLeft]
      assert_equal LINE, three[:body][:warning]
      last = ask(WRONG, game: game)
      assert_equal 0, last[:body][:triesLeft]
      assert_nil last[:body][:warning]
    end

    test 'a desk with no lastTryWarning sends no warning, and a warning on a desk without onFailGlobal is dropped' do
      assert_nil ask(WRONG)[:body][:warning]
      game = build(with_field: false, warning: LINE)
      res = ask(WRONG, game: game)
      assert_equal 1, res[:body][:triesLeft]
      assert_nil res[:body][:warning]
    end

    test 'the warning is plain text: control characters dropped, 200 characters at most' do
      game = build(warning: "Careful\u0007 now\n" + ('x' * 400))
      warning = ask(WRONG, game: game)[:body][:warning]
      assert_operator warning.length, :<=, 200
      assert_no_match(/[[:cntrl:]]/, warning)
      assert warning.start_with?('Careful  now')
    end

    test 'the TTS endpoint accepts the desk line for the desk NPC and nothing else for that NPC' do
      game = build(warning: LINE)
      data = game.scenario_data
      npc = data['rooms']['lobby']['npcs'].find { |n| n['id'] == 'ria' }
      npc['voice'] = { 'name' => 'Kore', 'style' => 'dry' }
      resolver = TtsLineResolver.new(scenario_name: nil, scenario_data: data, compile: false, story_file: ->(_) { nil })
      assert_equal LINE, resolver.resolve('ria', npc, LINE).line
      assert_nil resolver.resolve('ria', npc, 'Anything else at all.').line
      other = data['rooms']['lobby']['npcs'].find { |n| n['id'] == 'sam' }
      other['voice'] = { 'name' => 'Puck' }
      assert_nil resolver.resolve('sam', other, LINE).line, 'only the desk NPC may voice it'
      assert_includes ScenarioBarkValidator.helpdesk_warning_texts(data, 'ria'), LINE
      barks = []
      TtsLineExtractor.new('x', data, tts_service: nil).each_bark_line { |id, text, path| barks << [id, text, path] }
      assert_includes barks, ['ria', LINE, 'helpdesk.lastTryWarning']
    end

    test 'the TTS endpoint accepts the desk line for a desk NPC that has its own story' do
      game = build(warning: LINE)
      data = game.scenario_data
      npc = data['rooms']['lobby']['npcs'].find { |n| n['id'] == 'ria' }
      Dir.mktmpdir do |dir|
        path = File.join(dir, 'ria.json')
        File.write(path, { 'inkVersion' => 21, 'root' => [['^Ria Desk: Helpdesk, Ria speaking.', "\n", 'done'], 'done', nil] }.to_json)
        npc.merge!('voice' => { 'name' => 'Kore', 'style' => 'dry' }, 'storyPath' => path)
        resolver = TtsLineResolver.new(scenario_name: nil, scenario_data: data, compile: false, story_file: ->(p) { p })
        assert_equal LINE, resolver.resolve('ria', npc, LINE).line, 'a desk NPC with a story still voices the desk line'
        result = resolver.resolve('ria', npc, 'Anything else at all.')
        assert_nil result.line
        assert_equal :forbidden, result.status
      end
    end

    # --- hostile input ---------------------------------------------------------------------

    test 'a client sync cannot clear, delete or pre-set the global' do
      @game.merge_global_variables!(BURN => true) # a forged burn is ignored too
      assert_not burned?

      2.times { ask(WRONG) }
      assert burned?
      @game.merge_global_variables!(BURN => false)
      assert burned?
      @game.merge_global_variables!(BURN => nil)
      assert burned?
    end

    test 'replaying a request after a client tries to clear the burn is still refused' do
      2.times { ask(WRONG) }
      @game.merge_global_variables!(BURN => false)
      res = ask(RIGHT_SAM)
      assert_equal 'unavailable', res[:body][:reason]
      assert_not @game.account_reset?('sam', 'password')
    end
  end
end
