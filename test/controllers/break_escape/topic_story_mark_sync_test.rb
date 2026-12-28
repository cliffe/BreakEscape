require 'test_helper'
require_relative '../../lib/break_escape/topic_clues_test'

# LIVEFIX3 a: noting a person's case-pack post (a story mark, not a cell) opens their "About your post..." line at once.
# The noting tap's sync carries se_intel_<fact>; the server decides tc_mark_<s> from the scenario's own post and the
# sync's answer carries the new value, through the real sync_state route on the narrow row.
module BreakEscape
  class TopicStoryMarkSyncTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario
      s = TopicCluesTest.config.deep_dup
      facts = s['social']['intelFacts']
      facts['s5_mark'] = { 'subject' => 's5', 'text' => 'Posted about the slipway.', 'source' => 's5_post' }
      facts['s1_note'] = { 'subject' => 's1', 'text' => 'Posted about lunch.', 'source' => 's1_post' }
      # s2's mark is carried by a post on s1's profile: someone else's post
      facts['s2_mark'] = { 'subject' => 's2', 'text' => 'Someone posted about s2.', 'source' => 's1_about_s2' }
      s['social']['deduction']['topicClues']['storyMarks'] = { 's5' => 's5_mark', 's2' => 's2_mark', 's3' => 's3_mark' }
      s['social']['osint'] = { 'sites' => [
        { 'id' => 'club', 'type' => 'social', 'name' => 'Club', 'profiles' => [
          { 'person' => 's1', 'name' => 'S1', 'blocks' => [
            { 'id' => 's1_post', 'kind' => 'post', 'text' => 'Lunch.', 'fact' => 's1_note' },
            { 'id' => 's1_about_s2', 'kind' => 'post', 'text' => 'Saw s2.', 'fact' => 's2_mark' }
          ], 'posts' => [] },
          { 'person' => 's5', 'name' => 'S5', 'blocks' => [
            { 'id' => 's5_post', 'kind' => 'post', 'text' => 'The slipway, after dark.', 'fact' => 's5_mark' }
          ], 'posts' => [] }
        ] }
      ] }
      s['startRoom'] = 'lobby'
      s['rooms'] = { 'lobby' => { 'type' => 'room_office', 'connections' => {}, 'objects' => [], 'npcs' => [] } }
      s
    end

    def make_game
      ps = { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [], 'inventory' => [],
             'encounteredNPCs' => [], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
             'objectivesState' => { 'tasks' => {}, 'aims' => {} } }
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: scenario,
                          player_state: ps)
      game.deal_topic_clues!(seed: 7)
      game.player_state['deduction'] ||= { 'v' => 1, 'earned' => [] }
      game.refresh_topic_clue_globals!
      game.save!
      assert_equal false, game.reload.player_state.dig('globalVariables', 'tc_mark_s5'), 'unmarked at the start'
      game
    end

    def sync(game, globals, ts: nil)
      body = { globalVariables: globals }
      body[:clientTs] = ts if ts
      put sync_state_game_url(game), params: body, as: :json
      assert_response :success
      response.parsed_body
    end

    def stored(game, name)
      Game.find(game.id).player_state.dig('globalVariables', name)
    end

    test 'noting the post opens the line at once: the sync answer carries tc_mark, and it is stored' do
      game = make_game
      answer = sync(game, { 'se_intel_s5_mark' => true }, ts: 1000)
      assert_equal true, answer.dig('serverGlobals', 'tc_mark_s5'), "the answer carries it: #{answer['serverGlobals'].inspect}"
      assert_equal true, stored(game, 'tc_mark_s5')
      refute answer.fetch('serverGlobals', {}).key?('tc_mark_s1'), 'nobody else is marked'
    end

    test 'a replayed noting request changes nothing and answers no new value' do
      game = make_game
      sync(game, { 'se_intel_s5_mark' => true }, ts: 1000)
      before = Game.find(game.id).player_state['globalVariables'].select { |k, _| k.start_with?('tc_') }
      again = sync(game, { 'se_intel_s5_mark' => true }, ts: 1000)
      refute again.fetch('serverGlobals', {}).key?('tc_mark_s5'), 'no repeat write'
      later = sync(game, { 'se_intel_s5_mark' => true }, ts: 2000)
      refute later.fetch('serverGlobals', {}).key?('tc_mark_s5'), 'no repeat write on a fresh resend either'
      after = Game.find(game.id).player_state['globalVariables'].select { |k, _| k.start_with?('tc_') }
      assert_equal before, after, 'the tc_ values are unchanged'
      assert_equal true, after['tc_mark_s5']
    end

    test 'someone else\'s post, or a fact no case-pack post carries, marks nobody' do
      game = make_game
      answer = sync(game, { 'se_intel_s1_note' => true, 'se_intel_s2_mark' => true, 'se_intel_s3_mark' => true }, ts: 1000)
      marks = answer.fetch('serverGlobals', {}).select { |k, _| k.start_with?('tc_mark_') }
      assert_empty marks, 'no mark written'
      %w[s1 s2 s3 s5].each { |s| assert_equal false, stored(game, "tc_mark_#{s}"), s }
    end

    test 'the client cannot write tc_mark itself' do
      game = make_game
      sync(game, { 'tc_mark_s5' => true }, ts: 1000)
      assert_equal false, stored(game, 'tc_mark_s5')
    end
  end
end
