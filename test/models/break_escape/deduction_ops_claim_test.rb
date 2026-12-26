# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/deduction_case_scenario'
require_relative '../../support/network_ops_scenario'
require_relative '../../../scripts/validate_social'
require_relative '../../../scripts/validate_social/deduction'

# E-OPS: the `ops` claim via. A route's id is the full finding id host.service.weakness, and the claim holds
# only while the server-owned opsUsed (written by use_technique!) lists it. Other vias keep their behaviour.
module BreakEscape
  class DeductionOpsClaimTest < ActiveSupport::TestCase
    REAL  = 'booking_srv.web.default_creds'
    DECOY = 'cctv_nvr.web.old_banner'

    setup do
      @player = break_escape_demo_users(:test_user)
    end

    def game(ops_used = nil)
      sc = DeductionCaseScenario.scenario.deep_dup
      sc['social']['intelFacts']['c_ops'] =
        DeductionCaseScenario.cell('ded_a', 'ops', [{ 'via' => 'ops', 'id' => REAL }])
      state = ops_used.nil? ? {} : { 'opsUsed' => ops_used }
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: state, scenario: sc)
    end

    def ok?(game, fact, via, id)
      game.send(:deduction_claim_ok?, fact, via, id)
    end

    test 'ops is a claim via' do
      assert_includes DeductionCase::CLAIM_VIAS, 'ops'
    end

    test 'an ops route is accepted once its finding is in opsUsed' do
      assert ok?(game([REAL]), 'c_ops', 'ops', REAL)
    end

    test 'an ops route is refused before the technique is used' do
      assert_not ok?(game, 'c_ops', 'ops', REAL)
      assert_not ok?(game([]), 'c_ops', 'ops', REAL)
    end

    test 'an ops route is refused when opsUsed names only a decoy host finding' do
      assert_not ok?(game([DECOY]), 'c_ops', 'ops', REAL)
    end

    test 'an ops claim with an undeclared id is refused even if used' do
      assert_not ok?(game([DECOY]), 'c_ops', 'ops', DECOY)
    end

    test 'a claim id that differs from the declared route id is refused though opsUsed holds the route id' do
      assert_not ok?(game([REAL]), 'c_ops', 'ops', DECOY)
      assert_not ok?(game([REAL]), 'c_ops', 'ops', '')
    end

    test 'a malformed opsUsed refuses' do
      ['booking_srv.web.default_creds', { REAL => true }, nil, [nil, 7, {}], [REAL.upcase]].each do |bad|
        g = game
        g.player_state['opsUsed'] = bad
        assert_not ok?(g, 'c_ops', 'ops', REAL), bad.inspect
      end
    end

    test 'closedBy on an ops route refuses while the global is true' do
      g = game([REAL])
      route = g.scenario_data['social']['intelFacts']['c_ops']['deduction']['routes'].first
      route['closedBy'] = 'gate_closed'
      assert ok?(g, 'c_ops', 'ops', REAL)
      g.player_state['globalVariables'] = { 'gate_closed' => true }
      assert_not ok?(g, 'c_ops', 'ops', REAL)
    end

    test 'a list closedBy refuses on either global; a string closedBy still works' do
      g = game([REAL])
      route = g.scenario_data['social']['intelFacts']['c_ops']['deduction']['routes'].first
      route['closedBy'] = %w[gate_cold gate_refused]
      assert ok?(g, 'c_ops', 'ops', REAL)
      g.player_state['globalVariables'] = { 'gate_cold' => true }
      assert_not ok?(g, 'c_ops', 'ops', REAL)
      g.player_state['globalVariables'] = { 'gate_refused' => true }
      assert_not ok?(g, 'c_ops', 'ops', REAL)
      g.player_state['globalVariables'] = { 'gate_cold' => false, 'gate_refused' => false }
      assert ok?(g, 'c_ops', 'ops', REAL)
      route['closedBy'] = 'gate_cold'
      g.player_state['globalVariables'] = { 'gate_cold' => true }
      assert_not ok?(g, 'c_ops', 'ops', REAL)
    end

    test 'a non-Hash stakes block reads as empty instead of raising' do
      g = game([REAL])
      g.scenario_data['social']['deduction']['stakes'] = 'oops'
      assert_equal({}, g.send(:deduction_stakes))
      assert_nothing_raised { g.send(:wrong_name_closes_talk?) }
      assert_equal [], Game.deduction_task_ids_in(g.scenario_data)
    end

    test 'claim_deduction_fact! grants and earns an ops cell with its fact, and refuses without fact' do
      g = game([REAL])
      body = g.claim_deduction_fact!('fact' => 'c_ops', 'via' => 'ops', 'id' => REAL)[:body]
      assert body[:granted]
      assert_includes g.reload.player_state.dig('deduction', 'earned'), 'c_ops'
      other = game([REAL])
      assert_not other.claim_deduction_fact!('via' => 'ops', 'id' => REAL)[:body][:granted]
      assert_empty Array(other.reload.player_state.dig('deduction', 'earned'))
      unused = game
      assert_not unused.claim_deduction_fact!('fact' => 'c_ops', 'via' => 'ops', 'id' => REAL)[:body][:granted]
    end

    test 'other vias behave as before' do
      g = game
      assert ok?(g, 'c_b_timer', 'timer', 'tm1')
      assert_not ok?(g, 'c_a_said', 'npc', 'witness')
      assert_not ok?(g, 'c_a_said', 'bogus', 'witness')
    end

    # The validator side (DL30), on a pc sign-in host as the lodge booking server is.
    Ctx = Struct.new(:json) do
      def repo_root
        Rails.root.to_s
      end
    end

    def lodge(grants: { 'session' => { 'account' => 'rhys', 'access' => 'user' } }, host: 'pc', decoy_only: false)
      weakness = { 'id' => 'default_creds', 'class' => 'default_creds', 'severity' => 'high' }
      weakness['grants'] = grants if grants
      svc = { 'name' => 'web', 'port' => 80, 'weaknesses' => decoy_only ? [] : [weakness], 'decoys' => [{ 'id' => 'old_banner' }] }
      json = { 'networks' => { 'lodge' => {} },
               'rooms' => { 'av' => { 'npcs' => [{ 'id' => 'rhys', 'creds' => { 'username' => 'rhys.it' } }],
                                      'objects' => pc_objects(host, svc) } },
               'hosts' => host == 'device' ? { 'booking_srv' => { 'network' => 'lodge', 'services' => [svc] } } : {},
               'credentials' => { 'ring' => { 'kind' => 'password' } },
               'social' => { 'intelFacts' => { 'f' => { 'deduction' => { 'suspect' => 's', 'clue' => 'c',
                                                                         'routes' => [{ 'via' => 'ops', 'id' => REAL }] } } } } }
      ValidateSocial::Deduction::Data.new(Ctx.new(json), {})
    end

    def pc_objects(host, svc)
      return [] unless host == 'pc'

      [{ 'id' => 'booking_srv', 'type' => 'pc', 'headless' => true, 'lockType' => 'login', 'network' => 'lodge', 'services' => [svc] }]
    end

    def dl30(data)
      ValidateSocial::Deduction.dl30(data).map(&:to_s)
    end

    test 'DL30 passes an ops route naming a pc host weakness with a usable session grant' do
      assert_empty dl30(lodge)
    end

    test 'DL30 passes a credential grant naming a registry entry' do
      assert_empty dl30(lodge(grants: { 'credential' => 'ring' }))
    end

    test 'DL30 refuses an ops route whose weakness can never write opsUsed' do
      [lodge(grants: nil), lodge(grants: { 'credential' => 'nope' }), lodge(host: 'device'),
       lodge(grants: { 'session' => { 'account' => 'ghost', 'access' => 'user' } }),
       lodge(grants: { 'session' => { 'account' => 'rhys', 'access' => 'root' } }), lodge(decoy_only: true)].each do |bad|
        issues = dl30(bad)
        assert(issues.any? { |m| m.include?("DL30: cell 'f'") }, issues.inspect)
      end
    end

    test 'DL30 refuses an ops route naming a decoy or an unknown host' do
      data = lodge
      data.json['social']['intelFacts']['f']['deduction']['routes'][0]['id'] = 'booking_srv.web.old_banner'
      assert dl30(data).any? { |m| m.include?("DL30: cell 'f'") }
    end

    test 'DL30 takes a remotePc only on a trigger or object route, naming a sign-in PC in the route\'s room' do
      check = lambda do |route|
        ValidateSocial::Deduction.remote_pc_issues(lodge, 'f', route).map(&:to_s)
      end
      room = lodge.json['rooms'].keys.first
      good = { 'via' => 'trigger', 'id' => 't', 'room' => room, 'remotePc' => 'booking_srv' }
      assert_empty check.call(good)
      assert_empty check.call(good.except('remotePc'))
      assert_match(/only trigger and object/, check.call(good.merge('via' => 'npc')).first)
      assert_match(/not a sign-in PC/, check.call(good.merge('remotePc' => 'nope')).first)
      assert_match(/not in the route's room/, check.call(good.merge('room' => 'elsewhere')).first)
    end

    # The real use_technique! writes opsUsed, then the claim is accepted: pins the id format end to end.
    class Integration < ActionDispatch::IntegrationTest
      include Engine.routes.url_helpers
      include NetworkOpsRequests

      FINDING = 'sam_pc.web.factory_login'

      test 'a real technique use earns the ops cell, and a decoy finding never does' do
        data = NetworkOpsScenario.techniques_scenario
        social = DeductionCaseScenario.scenario['social'].deep_dup
        route = ->(id) { { 'via' => 'ops', 'id' => id } }
        social['intelFacts']['c_ops'] = DeductionCaseScenario.cell('ded_a', 'ops', [route.call(FINDING)])
        social['intelFacts']['c_decoy'] = DeductionCaseScenario.cell('ded_a', 'decoy', [route.call('sam_pc.web.old_banner')])
        data['social'] = social
        techniques_game(data: data)
        claim = lambda do |fact, id|
          post game_path('deduction/fact'), params: { fact: fact, via: 'ops', id: id }, as: :json
          response.parsed_body['granted']
        end
        assert_not claim.call('c_ops', FINDING)
        ops_technique(NetworkOpsScenario::OFFICE, FINDING, 'card_factory')
        assert_response :success, response.body
        assert_includes ops_state['opsUsed'], FINDING
        assert claim.call('c_ops', FINDING)
        assert_not claim.call('c_decoy', 'sam_pc.web.old_banner')
      end
    end
  end
end
