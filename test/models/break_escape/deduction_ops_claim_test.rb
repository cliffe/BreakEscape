# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/deduction_case_scenario'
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

    test 'other vias behave as before' do
      g = game
      assert ok?(g, 'c_b_timer', 'timer', 'tm1')
      assert_not ok?(g, 'c_a_said', 'npc', 'witness')
      assert_not ok?(g, 'c_a_said', 'bogus', 'witness')
    end

    # The validator side (DL30): an ops route resolves only when its id names a real host.service.weakness.
    Net = Struct.new(:json) do
      def memo
        @memo ||= {}
      end
    end

    def net
      Net.new('networks' => { 'lodge' => {} },
              'hosts' => { 'booking_srv' => { 'network' => 'lodge', 'services' => [
                { 'name' => 'web', 'weaknesses' => [{ 'id' => 'default_creds' }], 'decoys' => [{ 'id' => 'old_banner' }] }
              ] } })
    end

    test 'the validator resolves an ops route only to a real weakness' do
      dl = ValidateSocial::Deduction
      assert dl.route_resolves?(net, 'f', { 'via' => 'ops', 'id' => 'booking_srv.web.default_creds' }, [])
      assert_not dl.route_resolves?(net, 'f', { 'via' => 'ops', 'id' => 'booking_srv.web.old_banner' }, [])
      assert_not dl.route_resolves?(net, 'f', { 'via' => 'ops', 'id' => 'ghost.web.default_creds' }, [])
    end
  end
end
