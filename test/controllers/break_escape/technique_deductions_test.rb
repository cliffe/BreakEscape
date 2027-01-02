# frozen_string_literal: true

require 'test_helper'
require 'timeout'
require_relative '../../support/deduce_scenario'
require_relative '../../support/network_ops_scenario'

# EH1 techniqueDeductions: the server decides when a question is open and whether a pick is right.
# Evidence is earned through real requests unless a test says otherwise.
module BreakEscape
  module DeductionRequests
    CARD = 'card_shared_accounts'

    def build(player_state = {}, scenario = DeduceScenario.data)
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: scenario,
        player_state: { 'currentRoom' => 'front_room', 'unlockedRooms' => %w[front_room] }.merge(player_state)
      )
    end

    def path(suffix)
      "/break_escape/games/#{@game.id}/#{suffix}"
    end

    def state
      Game.uncached { Game.find(@game.id).player_state } # the race test writes from other connections
    end

    def held
      state['inventory'].map { |i| i['id'] }
    end

    def take_rota
      post path('inventory'), params: { action_type: 'add', item: { type: 'notes', id: 'staff_rota', name: 'Staff rota' } },
                              as: :json
      assert_response :success, response.body
      assert_includes held, 'staff_rota'
    end

    def read_list
      post path('log_read'), params: { object_id: 'signin_terminal' }, as: :json
      assert_response :success, response.body
      assert_includes state['logsRead'], 'signin_list'
    end

    def open_up
      take_rota
      read_list
    end

    def list
      get path('technique_deductions'), as: :json
      response.parsed_body
    end

    def answer(pick = 'shared', id = 'one_login')
      post path('technique_deduction'), params: { id: id, pick: pick }, as: :json
      response.parsed_body
    end

    def refused(reason, *args)
      before = state
      body = answer(*args)
      assert_response :unprocessable_entity, response.body
      assert_equal false, body['success']
      assert_equal reason, body['reason']
      assert_equal before, state, 'a refusal changes nothing'
      body
    end
  end

  class TechniqueDeductionsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include DeductionRequests

    setup { build }

    test 'nothing is listed or answerable until every piece of evidence is met' do
      assert_equal [], list['deductions']
      assert_equal 'You have not read enough to answer that yet.', refused('not_yet')['error']
      take_rota
      assert_equal [], list['deductions'], 'one of two is not enough'
      refused('not_yet')
      assert_not_includes held, CARD
    end

    test 'the bootstrap and the answers carry no answer and no card before it is earned' do
      get path('scenario'), as: :json
      assert_response :success
      assert_not response.parsed_body.key?('techniqueDeductions')
      refute_match(/techniqueDeductions|card_shared_accounts|What does this show|Two people use one account/, response.body)

      list
      refute_match(/card_shared_accounts|Two people use one account|What does this show/, response.body)

      open_up
      row = list['deductions'].first
      assert_equal %w[id options prompt solved], row.keys.sort
      assert_equal %w[late shared weak], row['options'].map { |o| o['id'] }
      assert_equal false, row['solved']
      refute_match(/card_shared_accounts|"answer"|"item"|evidence/, response.body)
      get path('scenario'), as: :json
      refute_match(/techniqueDeductions|card_shared_accounts/, response.body)
    end

    test 'a browser cannot add the card itself' do
      post path('inventory'), params: { action_type: 'add', item: { type: 'technique_card', id: CARD, name: 'x',
                                                                    technique_card: 'shared_accounts' } }, as: :json
      assert_response :unprocessable_entity
      assert_match(/Item not found/, response.parsed_body['message'])
      assert_not_includes held, CARD
    end

    test 'a wrong pick adds nothing and can be tried again' do
      open_up
      body = refused('wrong_pick', 'late')
      assert_equal %w[error lookAgain reason reply success], body.keys.sort
      assert_equal look_again, body['lookAgain']
      assert_equal "That doesn't fit what you've read.", body['error']
      assert_equal replies['late'], body['reply'], 'the reply of the option picked, and only that one'
      answer
      assert_response :success, response.body
    end

    def replies
      DeduceScenario.data['techniqueDeductions'].first['options'].to_h { |o| [o['id'], o['reply']] }
    end

    def look_again
      DeduceScenario.data['techniqueDeductions'].first['lookAgain']
    end

    test 'lookAgain goes only with the refusal of a wrong pick on an open question' do
      assert_not refused('not_yet', 'late').key?('lookAgain'), 'evidence missing'
      take_rota
      assert_not refused('not_yet', 'late').key?('lookAgain'), 'some evidence missing'
      build
      open_up
      list
      assert_not_includes response.body, look_again
      assert_not_includes response.body, 'lookAgain'
      get path('scenario'), as: :json
      assert_not_includes response.body, look_again
      assert_equal look_again, refused('wrong_pick', 'weak')['lookAgain']
      assert_not answer.key?('lookAgain'), 'right pick'
      assert_not answer('late').key?('lookAgain'), 'already known'
    end

    test 'a lookAgain that is not a short non-blank string is not sent' do
      ['', '   ', 'x' * 240, 7, ['text'], nil].each do |bad|
        data = DeduceScenario.data
        data['techniqueDeductions'].first['lookAgain'] = bad
        build({}, data)
        open_up
        assert_not refused('wrong_pick', 'late').key?('lookAgain'), bad.inspect
      end
      data = DeduceScenario.data
      data['techniqueDeductions'].first['lookAgain'] = 'x' * 239
      build({}, data)
      open_up
      assert_equal 'x' * 239, refused('wrong_pick', 'late')['lookAgain']
    end

    def assert_no_reply_text(allowed = nil)
      (replies.values - [allowed]).each { |text| assert_not_includes response.body, text }
      assert_not_includes response.body, '"reply"' unless allowed
    end

    test 'reply text reaches the browser only in the answer to a pick of that option' do
      assert_equal 3, replies.values.compact.uniq.size
      quiet = lambda do
        %w[scenario room/front_room technique_deductions].each do |route|
          get path(route), as: :json
          assert_response :success, "#{route}: #{response.body}"
          assert_no_reply_text
        end
      end
      quiet.call
      answer('late') # not open yet
      assert_no_reply_text
      open_up
      quiet.call
      answer('nope')
      assert_no_reply_text
      %w[late weak].each do |pick|
        assert_equal replies[pick], answer(pick)['reply']
        assert_no_reply_text(replies[pick])
      end
      assert_equal replies['shared'], answer('shared')['reply']
      assert_no_reply_text(replies['shared'])
      quiet.call
      answer('shared') # already known: nothing more to say
      assert_no_reply_text
    end

    test 'an option with no reply answers as before' do
      data = DeduceScenario.data
      data['techniqueDeductions'].first['options'].each { |o| o.delete('reply') }
      data['techniqueDeductions'].first.delete('lookAgain')
      build({}, data)
      open_up
      assert_equal %w[error reason success], refused('wrong_pick', 'late').keys.sort
      assert_equal %w[added known success], answer.keys.sort
    end

    test 'the right pick gives the card once' do
      open_up
      body = answer
      assert_response :success, response.body
      assert_equal false, body['known']
      assert_equal [CARD], body['added'].map { |i| i['id'] }
      assert_equal 1, held.count(CARD)
      assert_equal 'shared_accounts', Game.find(@game.id).send(:ops_card_technique, CARD), 'usable as a technique'
      assert_equal true, list['deductions'].first['solved']

      %w[shared late].each do |pick|
        again = answer(pick)
        assert_response :success
        assert_equal true, again['known']
        assert_equal 'You knew this one', again['message']
        assert_equal [], again['added']
      end
      assert_equal 1, held.count(CARD)
    end

    test 'hostile ids and picks are refused and change nothing' do
      open_up
      ['', 'a' * 5000, '<script>x</script>', ['shared'], { 'a' => 'b' }, nil, 7, "shared\u0000"].each do |bad|
        refused('wrong_pick', bad)
        refused('not_yet', 'shared', bad)
      end
      assert_not_includes held, CARD
      post path('technique_deduction'), params: {}, as: :json
      assert_response :unprocessable_entity
    end

    test 'another player can neither read nor answer' do
      open_up
      @game.update!(player: break_escape_demo_users(:other_user))
      before = state
      get path('technique_deductions'), as: :json
      assert_includes [403, 404], response.status
      refute_match(/Two people use one account/, response.body)
      answer
      assert_includes [403, 404], response.status
      assert_equal before, state
    end

    test 'Start over forgets the evidence, the answer and the card' do
      open_up
      answer
      post path('reset'), as: :json
      assert_response :success, response.body
      assert_nil state['techniqueDeductionsSolved']
      assert_not_includes held, CARD
      assert_equal [], list['deductions']
    end

    test 'a mission without the block answers not_available' do
      build({}, DeduceScenario.data.except('techniqueDeductions'))
      list
      assert_response :success
      assert_equal [true, false, []], response.parsed_body.values_at('success', 'available', 'deductions')
      answer
      assert_response :not_found
    end
  end

  # Two posts at once: the game lock gives one card. Needs real commits, so no test transaction.
  class TechniqueDeductionRaceTest < ActionDispatch::IntegrationTest
    # Holds each request inside the answer long enough that, without the lock, both pass the solved check.
    module SlowOpen
      private

      def technique_deduction_open?(entry)
        sleep 0.3 if Thread.current[:slow_deduction]
        super
      end
    end
    Game.prepend(SlowOpen)

    include Engine.routes.url_helpers
    include DeductionRequests

    self.use_transactional_tests = false
    setup { @made = [] }
    teardown { Game.where(id: @made).delete_all }

    test 'two answers at once give one card' do
      build('logsRead' => %w[signin_list])
      @made << @game.id
      take_rota
      results = Array.new(2) do
        session = open_session
        Thread.new(session) do |s|
          Thread.current[:slow_deduction] = true
          ActiveRecord::Base.connection_pool.with_connection do
            s.post path('technique_deduction'), params: { id: 'one_login', pick: 'shared' }, as: :json
            [s.response.status, s.response.parsed_body]
          end
        end
      end
      answers = Timeout.timeout(30) { results.map(&:value) }
      assert_equal [200, 200], answers.map(&:first), answers.inspect
      assert_equal [false, true], answers.map { |_, body| body['known'] }.sort_by(&:to_s)
      assert_equal 1, held.count(CARD)
    end
  end
end
