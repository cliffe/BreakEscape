# frozen_string_literal: true

require 'test_helper'
require_relative '../../lib/break_escape/topic_clues_test'

module BreakEscape
  # GET /games/:id/osint_texts through the controller. Its main use: the OSINT browser opened as an app on the laptop
  # the player carries from the start (launcher=laptop_app_<app id>). The server finds the app in the scenario, checks
  # its own record that the player holds that laptop, and answers only that app's sites under the same showIf rules.
  # Also covers a workstation launcher, hostile ids, another player's game and a game with no dealt posts.
  class OsintTextsRouteTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    CELL = 'tc_s2_interests_1'
    INTERESTS = (%w[key_book key_hymns] + %w[a b c d e f g h].map { |x| "int_#{x}" }).freeze

    def self.post_text(clue)
      "Spent the whole evening on #{clue.tr('_', ' ')} again."
    end

    def osint_app(id, site, extra = {})
      { 'id' => id, 'type' => 'notes', 'name' => 'OSINT', 'laptopApp' => { 'kind' => 'osint-browser' },
        'minigameData' => { 'siteIds' => [site] } }.merge(extra)
    end

    def laptop(id, apps, extra = {})
      { 'type' => 'laptop', 'id' => id, 'name' => 'Laptop', 'laptopDesktop' => true, 'takeable' => true,
        'contents' => apps }.merge(extra)
    end

    def scenario(post_texts: true)
      d = TopicCluesTest.new('route').data
      d['startRoom'] = 'hall'
      d['startItemsInInventory'] = [
        laptop('my_laptop', [osint_app('my_osint', 'club'), osint_app('news_osint', 'news'),
                             { 'id' => 'my_notes', 'type' => 'notes', 'name' => 'Notes', 'laptopApp' => { 'kind' => 'notebook' } },
                             osint_app('locked_osint', 'club', 'locked' => true),
                             osint_app('when_global', 'club', 'laptopApp' => { 'kind' => 'osint-browser', 'showWhen' => { 'global' => 'app_on' } }),
                             osint_app('when_value', 'club', 'laptopApp' => { 'kind' => 'osint-browser', 'showWhen' => { 'global' => 'stage', 'value' => 2 } }),
                             osint_app('when_item', 'club', 'laptopApp' => { 'kind' => 'osint-browser', 'showWhen' => { 'item' => 'badge' } }),
                             osint_app('when_type', 'club', 'laptopApp' => { 'kind' => 'osint-browser', 'showWhen' => { 'itemType' => 'keycard' } }),
                             osint_app('when_content', 'club', 'laptopApp' => { 'kind' => 'osint-browser', 'showWhen' => { 'hasContent' => true } }),
                             osint_app('when_arrived', 'club', 'laptopApp' => { 'kind' => 'osint-browser', 'showWhen' => { 'arrived' => 'mail' } }),
                             osint_app('when_null', 'club', 'laptopApp' => { 'kind' => 'osint-browser', 'showWhen' => { 'global' => 'never_set', 'value' => nil } }),
                             osint_app('when_array', 'club', 'laptopApp' => { 'kind' => 'osint-browser', 'showWhen' => [] }),
                             osint_app('when_both', 'club', 'laptopApp' => { 'kind' => 'osint-browser', 'showWhen' => { 'hasContent' => true, 'global' => 'app_on' } })]),
        laptop('locked_laptop', [osint_app('shut_osint', 'club')], 'locked' => true)
      ]
      d['rooms'] = {
        'hall' => { 'type' => 'room_office', 'objects' => [
          { 'id' => 'ws', 'type' => 'osint-workstation', 'name' => 'Workstation', 'minigameData' => { 'siteIds' => ['club'] } },
          { 'id' => 'ws_locked', 'type' => 'osint-workstation', 'name' => 'Locked PC', 'locked' => true,
            'minigameData' => { 'siteIds' => ['club'] } },
          { 'id' => 'ws_docs', 'type' => 'osint-workstation', 'name' => 'Docs PC', 'minigameData' => { 'siteIds' => ['files'] } },
          laptop('desk_laptop', [osint_app('desk_osint', 'club')])
        ] },
        'vault' => { 'type' => 'room_office', 'locked' => true, 'objects' => [
          laptop('vault_laptop', [osint_app('vault_osint', 'club')])
        ] },
        'back' => { 'type' => 'room_office', 'locked' => true, 'objects' => [
          { 'id' => 'ws_route', 'type' => 'osint-workstation', 'name' => 'Back PC', 'minigameData' => { 'siteIds' => ['club'] } }
        ] }
      }
      d['social']['intelFacts'][CELL]['deduction']['routes'] = [{ 'via' => 'osint', 'place' => 'The club page' }]
      d['social']['osint'] = { 'sites' => [
        { 'id' => 'club', 'type' => 'social', 'name' => 'Club', 'profiles' => [
          { 'person' => 's2', 'name' => 'S Two', 'blocks' => [
            { 'id' => 's2_post', 'kind' => 'post', 'text' => 'AUTHORED PLACEHOLDER', 'fact' => CELL },
            { 'id' => 's2_late', 'kind' => 'post', 'text' => 'LATE PLACEHOLDER', 'fact' => CELL, 'showIf' => 'late_open' }
          ] }
        ] },
        { 'id' => 'news', 'type' => 'social', 'name' => 'News', 'profiles' => [] },
        { 'id' => 'files', 'type' => 'document', 'name' => 'notes.docx', 'blocks' => [
          { 'id' => 's2_doc', 'kind' => 'p', 'text' => 'DOC PLACEHOLDER', 'fact' => CELL }
        ] }
      ] }
      if post_texts
        texts = { 'texts' => INTERESTS.to_h { |c| [c, self.class.post_text(c)] } }
        d['social']['deduction']['topicClues']['postTexts'] = { 's2_post' => texts, 's2_late' => texts, 's2_doc' => texts }
      end
      d
    end

    def build(player: break_escape_demo_users(:test_user), data: scenario, state: {}, deal: true)
      g = create_access_game(mission: break_escape_missions(:ceo_exfil), player: player, scenario: data,
                             player_state: { 'currentRoom' => 'hall', 'unlockedRooms' => ['hall'] }.merge(state))
      g.reload
      g.deal_topic_clues!(seed: 7) if deal && !g.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt')
      g.scenario_data['social']['deduction']['topicClues'].delete('dealt') unless deal
      g.save!
      g
    end

    def dealt_text(g)
      clue = g.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt', 'tiles', 's2', 'interests', 1)
      self.class.post_text(clue)
    end

    def ask(g, launcher)
      get osint_texts_game_url(g), params: { launcher: launcher }, as: :json
      response.parsed_body
    end

    test 'the app on the start laptop gets the dealt text of its own site, and the bootstrap holds none' do
      g = build
      assert(Array(g.player_state['inventory']).any? { |i| i['id'] == 'my_laptop' }, 'the start laptop is held')
      body = ask(g, 'laptop_app_my_osint')
      assert_response :success
      assert_equal({ 's2_post' => dealt_text(g) }, body['texts'])

      get scenario_game_url(g), as: :json
      refute_includes response.body, dealt_text(g)
      refute_includes response.body, 'AUTHORED PLACEHOLDER'
    end

    test 'a showIf on the way to the post is read from the server globals' do
      g = build(state: { 'globalVariables' => { 'late_open' => true } })
      assert_equal %w[s2_late s2_post], ask(g, 'laptop_app_my_osint')['texts'].keys.sort
    end

    test 'an app limited to another site gets nothing from this one' do
      g = build
      assert_equal({}, ask(g, 'laptop_app_news_osint')['texts'])
      assert_response :success
    end

    test 'a laptop picked up later counts once it is held; not before' do
      g = build
      ask(g, 'laptop_app_desk_osint')
      assert_response :forbidden

      g.player_state['inventory'] << { 'type' => 'laptop', 'id' => 'desk_laptop', 'name' => 'Laptop', 'takeable' => true }
      g.save!
      assert_equal({ 's2_post' => dealt_text(g) }, ask(g, 'laptop_app_desk_osint')['texts'])
    end

    test 'refusals: a laptop not held, a locked laptop, a locked app, the wrong app kind, an unknown app' do
      g = build
      %w[laptop_app_vault_osint laptop_app_shut_osint laptop_app_locked_osint laptop_app_my_notes
         laptop_app_nope laptop_app_].each do |id|
        body = ask(g, id)
        assert_response :forbidden, id
        refute body.key?('texts'), id
      end
    end

    test 'an unlocked app or laptop opens' do
      g = build(state: { 'unlockedObjects' => %w[locked_osint locked_laptop] })
      ask(g, 'laptop_app_locked_osint')
      assert_response :success
      ask(g, 'laptop_app_shut_osint')
      assert_response :success
    end

    test 'a forged inventory copy of a laptop does not count' do
      g = build
      g.player_state['inventory'] << { 'type' => 'laptop', 'id' => 'vault_laptop', 'name' => 'Laptop',
                                       'takeable' => true, BreakEscape::ItemIdentity::CLIENT_ADDED_MARKER => true }
      g.save!
      assert BreakEscape::ItemIdentity.client_forged?(g.player_state['inventory'].last)
      ask(g, 'laptop_app_vault_osint')
      assert_response :forbidden
    end

    test 'hostile launcher ids are refused without texts' do
      g = build
      ['', 'x' * 101, "laptop_app_my_osint' OR 1=1", 'laptop_app_../my_osint', 'LAPTOP_APP_my_osint',
       'laptop_app_my_laptop', 'my_laptop', 's2_post'].each do |id|
        body = ask(g, id)
        assert_includes [400, 403], response.status, id.inspect
        refute body.key?('texts'), id.inspect
      end
      get osint_texts_game_url(g), params: { launcher: ['laptop_app_my_osint'] }, as: :json
      assert_response :forbidden
    end

    test 'every refusal is the same 403 body, whatever the reason' do
      g = build
      bodies = ['', 'x' * 101, 'nope', 'my_laptop', 'ws_locked', 'ws_route', 'laptop_app_vault_osint',
                'laptop_app_when_global', 'laptop_app_nope'].map do |id|
        body = ask(g, id)
        assert_response :forbidden, id.inspect
        body
      end
      assert_equal [{ 'error' => 'not available' }], bodies.uniq
    end

    test "the app's showWhen is read from the server's own state, as the laptop desktop reads it" do
      g = build
      %w[when_global when_value when_item when_type when_content when_arrived].each do |id|
        ask(g, "laptop_app_#{id}")
        assert_response :forbidden, id
      end
      g = build(state: { 'globalVariables' => { 'app_on' => 'yes', 'stage' => 2 },
                         'inventory' => [{ 'id' => 'badge', 'type' => 'id_badge', 'name' => 'Badge' },
                                         { 'id' => 'card1', 'type' => 'keycard', 'name' => 'Card' }] })
      g.player_state['inventory'] |= [{ 'type' => 'laptop', 'id' => 'my_laptop', 'name' => 'Laptop', 'takeable' => true }]
      g.save!
      %w[when_global when_value when_item when_type].each do |id|
        assert_equal({ 's2_post' => dealt_text(g) }, ask(g, "laptop_app_#{id}")['texts'], id)
      end
      %w[when_content when_arrived].each do |id|
        ask(g, "laptop_app_#{id}")
        assert_response :forbidden, "#{id}: a showWhen the server cannot check is refused"
      end
    end

    test 'showWhen forms the browser hides are refused: null against an unset global, an array, hasContent with a global' do
      g = build(state: { 'globalVariables' => { 'app_on' => true } })
      g.player_state['inventory'] |= [{ 'type' => 'laptop', 'id' => 'my_laptop', 'name' => 'Laptop', 'takeable' => true }]
      g.save!
      %w[when_null when_array when_both].each do |id|
        ask(g, "laptop_app_#{id}")
        assert_response :forbidden, id
      end
      g.player_state['globalVariables']['never_set'] = nil
      g.save!
      assert_equal({ 's2_post' => dealt_text(g) }, ask(g, 'laptop_app_when_null')['texts'], 'set to null matches null')
    end

    test 'showWhen value is matched exactly; a forged item does not count' do
      g = build(state: { 'globalVariables' => { 'stage' => '2' },
                         'inventory' => [{ 'id' => 'badge', 'type' => 'id_badge', 'name' => 'Badge',
                                           BreakEscape::ItemIdentity::CLIENT_ADDED_MARKER => true }] })
      g.player_state['inventory'] |= [{ 'type' => 'laptop', 'id' => 'my_laptop', 'name' => 'Laptop', 'takeable' => true }]
      g.save!
      %w[when_value when_item].each do |id|
        ask(g, "laptop_app_#{id}")
        assert_response :forbidden, id
      end
    end

    test 'a locked workstation is refused until it is unlocked' do
      g = build
      ask(g, 'ws_locked')
      assert_response :forbidden
      g = build(state: { 'unlockedObjects' => ['ws_locked'] })
      assert_equal({ 's2_post' => dealt_text(g) }, ask(g, 'ws_locked')['texts'])
    end

    test 'a workstation in an NPC route room the player has not earned is refused' do
      g = build(state: { 'npcRouteRooms' => ['back'] })
      assert g.room_reached_durably?('back'), 'the route room counts as reached'
      ask(g, 'ws_route')
      assert_response :forbidden
      g = build(state: { 'unlockedRooms' => %w[hall back] })
      assert_equal({ 's2_post' => dealt_text(g) }, ask(g, 'ws_route')['texts'])
    end

    test 'a showIf global is read as the browser reads it: any truthy value shows the post' do
      [['yes', true], [2, true], [0, false], ['', false], [false, false]].each do |value, shown|
        g = build(state: { 'globalVariables' => { 'late_open' => value } })
        keys = ask(g, 'laptop_app_my_osint')['texts'].keys
        assert_equal shown, keys.include?('s2_late'), value.inspect
      end
    end

    test 'a document site answers, except under the awareness profile, which the browser never shows it in' do
      g = build
      assert_equal({ 's2_doc' => dealt_text(g) }, ask(g, 'ws_docs')['texts'])
      data = scenario
      data['social']['osint']['profile'] = 'awareness'
      g = build(data: data)
      assert_equal({}, ask(g, 'ws_docs')['texts'])
    end

    test 'an undealt case says so, so the browser need not call it a failure' do
      g = build(deal: false)
      refute g.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt')
      body = ask(g, 'laptop_app_my_osint')
      assert_response :success
      assert_equal({ 'texts' => {}, 'notDealt' => true }, body)
    end

    test "another player's game is refused" do
      g = build(player: break_escape_demo_users(:other_user))
      get osint_texts_game_url(g), params: { launcher: 'laptop_app_my_osint' }, as: :json
      assert_response :forbidden
      refute_includes response.body, dealt_text(g)
    end

    test 'a game with no dealt posts answers an empty map' do
      g = build(data: scenario(post_texts: false))
      assert_equal({}, ask(g, 'laptop_app_my_osint')['texts'])
      assert_response :success
    end

    test 'the workstation launcher still answers as before' do
      g = build
      assert_equal({ 's2_post' => dealt_text(g) }, ask(g, 'ws')['texts'])
    end
  end
end
