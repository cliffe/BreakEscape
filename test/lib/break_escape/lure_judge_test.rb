# frozen_string_literal: true

require 'test_helper'
require 'json'
require 'ostruct'

# BreakEscape::LureJudge (lib/break_escape/lure_judge.rb, packet LJ-A): the narrow server lure judge.
# Parity cases come from test/fixtures/files/lure_parity/cases.json, which test/js/lure-judge-parity.test.mjs
# also reads against the browser judge. The held-intel cases use a duck-typed game (no database).
module BreakEscape
  class LureJudgeTest < ActiveSupport::TestCase
    FX = JSON.parse(File.read(File.expand_path('../../fixtures/files/lure_parity/cases.json', __dir__))).freeze

    FX['cases'].each do |kase|
      test "matches the recorded verdict: #{kase['name']}" do
        got = LureJudge.landed?(FX['targets'][kase['target']], kase['message'], FX['templates'])
        kase['landed'].nil? ? assert_nil(got) : assert_equal(kase['landed'], got)
      end
    end

    FX['shapes'].each do |s|
      test "shape: #{s['name']}" do
        assert_equal s['ok'], LureJudge.judgeable?(s['target']), LureJudge.shape_errors(s['target']).join('; ')
        assert_empty LureJudge.shape_errors(s['target']) if s['ok']
        assert_not_empty LureJudge.shape_errors(s['target']) unless s['ok']
      end
    end

    test 'a non-object target is not judgeable' do
      assert_not LureJudge.judgeable?(nil)
    end

    test 'known_subject? bounds the subject to the authored ids' do
      t = FX['targets']['forum']
      assert LureJudge.known_subject?(t, 'subj_note')
      assert_not LureJudge.known_subject?(t, 'subj_made_up')
      assert_not LureJudge.known_subject?(t, nil)
    end

    # ---- server_holds? and the verdict -------------------------------------------------------------

    FakeGame = Struct.new(:earned, :scenario_data, :player_state, :reached) do
      def earned_fact_ids
        earned
      end

      def found_mail_gates
        { 'locked_box' => ['acct_x'] }
      end

      def found_mailbox_reached?(box, _gates = nil)
        reached.include?(box) || box == 'guest_box'
      end
    end

    # A real Game, not the stub: a served feed fact the player has not read is not held; the read makes it held.
    test 'server_holds? needs the read of a served feed fact' do
      npc = { 'id' => 'lena', 'needs' => { 'social_media' => { 'decayPerMin' => 1 } },
              'feed' => { 'site' => 'f', 'person' => 'Lena', 'posts' => [{ 'id' => 'p1', 'text' => 'hi', 'fact' => 'birthday' }] } }
      data = { 'startRoom' => 'office', 'rooms' => { 'office' => { 'objects' => [], 'npcs' => [npc] } },
               'social' => { 'intelFacts' => { 'birthday' => { 'label' => 'Birthday' } } } }
      state = { 'inventory' => [], 'feedReadLegacy' => [], 'feedRevealed' => { 'lena' => { 'shown' => %w[p1], 'at' => 1 } } }
      game = Game.new(scenario_data: data, player_state: state)
      assert_not LureJudge.server_holds?(game, 'birthday')
      game.player_state['globalVariables'] = { 'se_feed_read_birthday' => true }
      assert LureJudge.server_holds?(game, 'birthday')
    end

    def scenario
      {
        'social' => {
          'intelFacts' => {
            'host_fact' => { 'provides' => [{ 'type' => 'project', 'value' => 'forum_hosting' }] },
            'roll_fact' => {},
            'locked_fact' => {}
          },
          'templates' => FX['templates'],
          'mailClient' => { 'seededMessages' => [
            { 'id' => 'm1', 'mailbox' => 'guest_box', 'highlights' => [{ 'id' => 'h1', 'grants' => 'host_fact' }] },
            { 'id' => 'm2', 'mailbox' => 'locked_box', 'highlights' => [{ 'id' => 'h2', 'grants' => 'locked_fact' }] }
          ] }
        },
        'triggers' => [
          { 'id' => 't1', 'on' => 'item_picked_up:notes', 'where' => { 'itemId' => 'roll_item' },
            'actions' => [{ 'type' => 'grant_fact', 'fact' => 'roll_fact' }] }
        ]
      }
    end

    def game(earned: [], inventory: [], reached: [])
      FakeGame.new(earned, scenario, { 'inventory' => inventory }, reached)
    end

    test 'a fact in earned_fact_ids is held' do
      assert LureJudge.server_holds?(game(earned: ['roll_fact']), 'roll_fact')
    end

    test 'a fact is held when its pickup trigger item is in the server inventory' do
      assert LureJudge.server_holds?(game(inventory: [{ 'id' => 'roll_item' }]), 'roll_fact')
      assert LureJudge.server_holds?(game(inventory: [{ 'scenarioData' => { 'id' => 'roll_item' } }]), 'roll_fact')
    end

    test 'a trigger item that is not in the inventory does not hold the fact' do
      assert_not LureJudge.server_holds?(game(inventory: [{ 'id' => 'other_item' }]), 'roll_fact')
      assert_not LureJudge.server_holds?(game, 'roll_fact')
    end

    test 'a fact is held when a reached mailbox holds the highlight that grants it' do
      assert LureJudge.server_holds?(game, 'host_fact')
    end

    test 'a highlight in an unreached gated mailbox does not hold the fact' do
      assert_not LureJudge.server_holds?(game, 'locked_fact')
      assert LureJudge.server_holds?(game(reached: ['locked_box']), 'locked_fact')
    end

    test 'a fact nothing grants is not held (found_mail_claim_ok? would say true; this must not)' do
      assert_not LureJudge.server_holds?(game, 'no_such_fact')
      assert_not LureJudge.server_holds?(game, '')
    end

    test 'held_values reads the provides of held facts only' do
      assert_equal ['forum_hosting'], LureJudge.held_values(game)
    end

    # The shared parity targets carry no templateSets (the browser judge does not read them); the server verdict
    # refuses a pick the target does not offer (M1), so the verdict tests offer every template of the fixture.
    def forum_target
      FX['targets']['forum'].merge('templateSets' => { 'pretext' => FX['templates'].keys, 'ask' => FX['templates'].keys })
    end

    test 'verdict: a pretext the target does not offer is bad_pretext, whatever the template implies' do
      m = FX['cases'][0]['message']
      t = FX['targets']['forum'].merge('templateSets' => { 'pretext' => ['not_this_one'] })
      assert_equal({ ok: false, landed: false, reason: 'bad_pretext' }, LureJudge.verdict(game, t, m))
      assert_equal 'bad_pretext', LureJudge.verdict(game, forum_target, m.merge('templates' => {}))[:reason]
      assert_equal 'bad_pretext', LureJudge.verdict(game, FX['targets']['forum'], m)[:reason], 'no templateSets at all'
    end

    test 'verdict: a held distinctive value lands' do
      m = FX['cases'][0]['message']
      v = LureJudge.verdict(game, forum_target, m)
      assert_equal({ ok: true, landed: true, reason: 'landed' }, v)
    end

    test 'verdict: a distinctive value the player does not hold does not count' do
      g = FakeGame.new([], scenario.tap { |s| s['social']['mailClient']['seededMessages'][0]['mailbox'] = 'locked_box' },
                       { 'inventory' => [] }, [])
      v = LureJudge.verdict(g, forum_target, FX['cases'][0]['message'])
      assert_equal({ ok: true, landed: false, reason: 'missed' }, v)
    end

    test 'verdict: the intel gate refuses an attempt without the fact' do
      t = forum_target.merge('requiresIntelToAttempt' => ['roll_fact'])
      assert_equal 'intel_not_held', LureJudge.verdict(game, t, FX['cases'][0]['message'])[:reason]
      assert LureJudge.verdict(game(inventory: [{ 'id' => 'roll_item' }]), t, FX['cases'][0]['message'])[:ok]
    end

    test 'verdict: an unknown subject, a link and an unsupported target are refused, not missed' do
      t = forum_target
      m = FX['cases'][0]['message']
      assert_equal 'bad_subject', LureJudge.verdict(game, t, m.merge('subject' => 'made_up'))[:reason]
      assert_equal 'unsupported_message', LureJudge.verdict(game, t, m.merge('link' => 'http://x.example'))[:reason]
      other = t.merge('requiredFactors' => %w[pretextRelevant linkCredible])
      assert_equal 'unsupported_target', LureJudge.verdict(game, other, m)[:reason]
    end
  end
end
