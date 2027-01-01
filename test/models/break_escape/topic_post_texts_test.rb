# frozen_string_literal: true

require 'test_helper'
require_relative '../../lib/break_escape/topic_clues_test'

# topicClues.postTexts: a post in the OSINT browser shows the clue dealt for its cell. The bootstrap ships the post empty
# and marked; GET /osint_texts (Game#topic_post_texts_for) fills it for a reached osint workstation that shows the site,
# on a page whose showIf holds. A hidden clue is never dealt to a post's cell. Unsaved games: no database rows.
module BreakEscape
  class TopicPostTextsTest < ActiveSupport::TestCase
    PT = TopicPostTexts
    CELL = 'tc_s2_interests_1'
    INTERESTS = (%w[key_book key_hymns] + %w[a b c d e f g h].map { |x| "int_#{x}" }).freeze

    def post_text(clue)
      "Spent the whole evening on #{clue.tr('_', ' ')} again."
    end

    def base
      d = TopicCluesTest.new('pt').data
      d['startRoom'] = 'hall'
      d['rooms'] = {
        'hall' => { 'type' => 'room_office', 'objects' => [
          { 'id' => 'laptop', 'type' => 'osint-workstation', 'name' => 'Laptop', 'minigameData' => { 'siteIds' => ['club'] } },
          { 'id' => 'news_pc', 'type' => 'osint-workstation', 'name' => 'News PC', 'minigameData' => { 'siteIds' => ['news'] } },
          { 'id' => 'mug', 'type' => 'notes', 'name' => 'Mug', 'text' => 'A mug.' }
        ] },
        'vault' => { 'type' => 'room_office', 'locked' => true, 'objects' => [
          { 'id' => 'vault_pc', 'type' => 'osint-workstation', 'name' => 'Vault PC' }
        ] }
      }
      d['social']['intelFacts'][CELL]['deduction']['routes'] = [{ 'via' => 'osint', 'place' => 'The club page' }]
      d['social']['osint'] = { 'sites' => [
        { 'id' => 'club', 'type' => 'social', 'name' => 'Club', 'profiles' => [
          { 'person' => 's2', 'name' => 'S Two', 'blocks' => [
            { 'id' => 's2_post', 'kind' => 'post', 'text' => 'AUTHORED PLACEHOLDER', 'fact' => CELL }
          ] }
        ] },
        { 'id' => 'news', 'type' => 'social', 'name' => 'News', 'profiles' => [] }
      ] }
      d['social']['deduction']['topicClues']['postTexts'] = {
        's2_post' => { 'texts' => INTERESTS.to_h { |c| [c, post_text(c)] } }
      }
      d
    end

    def game(data = base, seed: 7, state: {})
      g = Game.new(scenario_data: data, player_state: { 'currentRoom' => 'hall' }.merge(state))
      assert g.deal_topic_clues!(seed: seed), 'dealt'
      g
    end

    def dealt_clue(g)
      g.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt', 'tiles', 's2', 'interests', 1)
    end

    test 'the post shows the dealt clue in its own words, every clue over 300 seeds' do
      seen = Hash.new(0)
      (1..300).each do |seed|
        g = game(base, seed: seed)
        clue = dealt_clue(g)
        res = g.topic_post_texts_for('laptop')
        assert_equal :ok, res[:status]
        assert_equal({ 's2_post' => post_text(clue) }, res[:body][:texts], "seed #{seed}")
        seen[clue] += 1
      end
      assert_operator seen.size, :>=, 8, "most interests come up: #{seen}"
    end

    test 'the bootstrap ships the post empty and marked, with no text, table or clue of the deal' do
      g = game
      boot = g.filtered_scenario_for_bootstrap
      block = boot.dig('social', 'osint', 'sites', 0, 'profiles', 0, 'blocks', 0)
      assert_equal '', block['text']
      assert_equal true, block['dealtText']
      json = JSON.generate(boot)
      refute_includes json, 'postTexts'
      refute_includes json, 'AUTHORED PLACEHOLDER'
      refute_includes json, 'Spent the whole evening', 'no post text, dealt or not'
      refute_includes json, '"texts"', 'no table'
    end

    test 'before the deal the bootstrap still withholds and the endpoint answers nothing' do
      g = Game.new(scenario_data: base, player_state: { 'currentRoom' => 'hall' })
      refute_includes JSON.generate(g.filtered_scenario_for_bootstrap), 'Spent the whole evening'
      assert_equal({}, g.topic_post_texts_for('laptop')[:body][:texts])
    end

    test 'hostile and wrong launchers get nothing' do
      g = game
      [nil, '', 7, ['laptop'], { 'id' => 'laptop' }, 'x' * 101].each do |bad|
        res = g.topic_post_texts_for(bad)
        assert_equal :forbidden, res[:status], bad.inspect
        assert_equal({ error: 'not available' }, res[:body], 'one refusal body for every reason')
      end
      %w[nope mug s2_post ../laptop laptop%00 club].each do |bad|
        res = g.topic_post_texts_for(bad)
        assert_equal :forbidden, res[:status], bad
        refute_includes JSON.generate(res[:body]), 'Spent'
      end
      vault = g.topic_post_texts_for('vault_pc')
      assert_equal :forbidden, vault[:status], 'a workstation in a room not reached'
      g.player_state['currentRoom'] = 'vault'
      assert_equal :forbidden, g.topic_post_texts_for('vault_pc')[:status], 'currentRoom alone (client-synced) is not reach'
      g.player_state['unlockedRooms'] = ['vault']
      assert_equal({ 's2_post' => post_text(dealt_clue(g)) }, g.topic_post_texts_for('vault_pc')[:body][:texts], 'no siteIds: every site')
    end

    test 'a workstation that does not show the site gets nothing' do
      assert_equal({}, game.topic_post_texts_for('news_pc')[:body][:texts])
    end

    test 'a page behind showIf is filled only once the server holds the global truthy, as the browser reads it' do
      d = base
      d['social']['osint']['sites'][0]['profiles'][0]['showIf'] = 'club_found'
      g = game(d)
      assert_equal({}, g.topic_post_texts_for('laptop')[:body][:texts])
      [0, '', false].each do |falsy|
        g.player_state['globalVariables'] = { 'club_found' => falsy }
        assert_equal({}, g.topic_post_texts_for('laptop')[:body][:texts], falsy.inspect)
      end
      g.player_state['globalVariables'] = { 'club_found' => 'yes' }
      assert_equal({ 's2_post' => post_text(dealt_clue(g)) }, g.topic_post_texts_for('laptop')[:body][:texts], 'a truthy string')
      g.player_state['globalVariables'] = { 'club_found' => true }
      assert_equal({ 's2_post' => post_text(dealt_clue(g)) }, g.topic_post_texts_for('laptop')[:body][:texts])
    end

    test 'a re-deal (Start over, New mystery) serves the new deal' do
      g = game(base, seed: 1)
      first = dealt_clue(g)
      seed = (2..200).find do |s|
        g.deal_topic_clues!(seed: s)
        dealt_clue(g) != first
      end
      assert seed, 'some seed deals another clue'
      assert_equal({ 's2_post' => post_text(dealt_clue(g)) }, g.topic_post_texts_for('laptop')[:body][:texts])
    end

    test 'words fill {words} in the authored post' do
      d = base
      d['social']['osint']['sites'][0]['profiles'][0]['blocks'][0]['text'] = 'Out again tonight for {words}.'
      d['social']['deduction']['topicClues']['postTexts']['s2_post'] = { 'words' => INTERESTS.to_h { |c| [c, c.tr('_', ' ')] } }
      assert_empty PT.static_issues(d)
      g = game(d)
      assert_equal "Out again tonight for #{dealt_clue(g).tr('_', ' ')}.", g.topic_post_texts_for('laptop')[:body][:texts]['s2_post']
      refute_includes JSON.generate(g.filtered_scenario_for_bootstrap), 'Out again tonight'
    end

    test 'a bad entry falls back to not dealt' do
      d = base
      d['social']['deduction']['topicClues']['postTexts']['s2_post']['texts'] = { 'key_book' => post_text('key_book') }
      g = Game.new(scenario_data: d, player_state: {})
      assert_nil g.deal_topic_clues!(seed: 7)
      assert_equal({}, g.topic_post_texts_for('laptop')[:body][:texts])
    end

    test 'a hidden clue is never dealt to a post cell, over 300 seeds of the relic set' do
      d = TopicCluesTest.new('pt').relic_data
      post_cell = 'tc_s2_belongings_1'
      d['social']['intelFacts'][post_cell]['deduction']['routes'] = [{ 'via' => 'osint' }]
      d['social']['osint'] = { 'sites' => [{ 'id' => 'club', 'type' => 'social', 'profiles' => [
        { 'person' => 's2', 'blocks' => [{ 'id' => 'p', 'kind' => 'post', 'text' => '', 'fact' => post_cell }] }
      ] }] }
      belongings = d['social']['deduction']['clues'].select { |_, c| c['slot'] == 'belongings' }.keys - ['pendant']
      d['social']['deduction']['topicClues']['postTexts'] = { 'p' => { 'texts' => belongings.to_h { |c| [c, "Showed off my #{c} today."] } } }
      (1..300).each do |seed|
        deal = TopicClues.deal(d, seed: seed)
        refute_equal 'pendant', deal['tiles']['s2']['belongings'][1], "seed #{seed}"
        assert_equal 1, TopicCluesTest::SUSPECTS.count { |s| deal['tiles'][s]['belongings'].include?('pendant') }
      end
    end

    test 'validator rules TP1 to TP6' do
      assert_empty PT.static_issues(base)

      d = base
      e = d['social']['deduction']['topicClues']['postTexts']['s2_post']
      e['texts'].delete('int_h')
      e['texts']['loc_a'] = post_text('loc_a')
      e['texts']['int_a'] = 'Spent the whole evening on s3 again, with s3 and a far longer text than any other.'
      issues = PT.static_issues(d).join("\n")
      assert_match(/TP4 .*no text for int_h/, issues)
      assert_match(/TP4 .*outside interests: loc_a/, issues)
      assert_match(/TP5 .*differ in length/, issues)
      assert_match(/TP6 .*names a suspect \(s3\)/, issues)

      d = base
      d['social']['deduction']['topicClues']['postTexts'] = {
        'ghost' => { 'texts' => {} },
        's2_post' => { 'texts' => {}, 'words' => {} }
      }
      issues = PT.static_issues(d).join("\n")
      assert_match(/TP2 .*ghost.* names no block/, issues)
      assert_match(/TP1 .*exactly one of texts or words/, issues)

      d = base
      d['social']['osint']['sites'][0]['profiles'][0]['blocks'][0].delete('fact')
      assert_match(/TP3 .*the block has no cell/, PT.static_issues(d).join("\n"))

      d = base
      d['social']['intelFacts'][CELL]['deduction']['routes'] = []
      assert_match(/TP3 .*no osint route/, PT.static_issues(d).join("\n"))

      d = base
      d['social']['osint']['sites'][1]['profiles'] = [{ 'person' => 's3', 'blocks' => [{ 'id' => 's2_post', 'text' => 'x' }] }]
      assert_match(/TP2 .*2 osint blocks have that id/, PT.static_issues(d).join("\n"))

      d = base
      d['social']['osint']['sites'][0]['profiles'][0]['blocks'][0]['text'] = 'No placeholder here.'
      d['social']['deduction']['topicClues']['postTexts']['s2_post'] = { 'words' => INTERESTS.to_h { |c| [c, c] } }
      assert_match(/TP1 .*\{words\} exactly once/, PT.static_issues(d).join("\n"))
    end

    test 'validator: a text for a hidden clue is an error, and the hidden clue needs no text' do
      d = TopicCluesTest.new('pt').relic_data
      post_cell = 'tc_s2_belongings_1'
      d['social']['intelFacts'][post_cell]['deduction']['routes'] = [{ 'via' => 'osint' }]
      d['social']['osint'] = { 'sites' => [{ 'id' => 'club', 'type' => 'social', 'profiles' => [
        { 'person' => 's2', 'blocks' => [{ 'id' => 'p', 'kind' => 'post', 'text' => '', 'fact' => post_cell }] }
      ] }] }
      d['rooms'] = { 'hall' => { 'type' => 'room_office', 'objects' => [{ 'id' => 'club_pc', 'type' => 'osint-workstation', 'name' => 'PC' }] } }
      belongings = d['social']['deduction']['clues'].select { |_, c| c['slot'] == 'belongings' }.keys - ['pendant']
      texts = belongings.to_h { |c| [c, "Showed off my #{c.ljust(8, '-')} today."] }
      d['social']['deduction']['topicClues']['postTexts'] = { 'p' => { 'texts' => texts } }
      assert_empty PT.static_issues(d)
      texts['pendant'] = 'Showed off my pendant. today.'
      assert_match(/TP4 .*hidden clue pendant: a hidden clue is never dealt to a post/, PT.static_issues(d).join("\n"))
    end

    test 'validator TP2: a post on a block kind the player cannot select is an error' do
      %w[h heading link image list].each do |kind|
        d = base
        d['social']['osint']['sites'][0]['profiles'][0]['blocks'][0]['kind'] = kind
        assert_match(/TP2 .*is a #{kind}, which the player cannot select/, PT.static_issues(d).join("\n"), kind)
      end
      assert_empty PT.static_issues(base)
    end

    test 'a hideIf the server holds truthy empties the post, even when the showIf holds' do
      d = base
      d['social']['osint']['sites'][0]['profiles'][0].merge!('showIf' => 'club_found', 'hideIf' => 'club_private')
      g = game(d)
      g.player_state['globalVariables'] = { 'club_found' => true, 'club_private' => false }
      assert_equal({ 's2_post' => post_text(dealt_clue(g)) }, g.topic_post_texts_for('laptop')[:body][:texts])
      g.player_state['globalVariables'] = { 'club_found' => true, 'club_private' => true }
      assert_equal({}, g.topic_post_texts_for('laptop')[:body][:texts])
    end

    test 'a hideIf list empties the post only when every name is truthy' do
      d = base
      d['social']['osint']['sites'][0]['profiles'][0]['blocks'][0]['hideIf'] = %w[noted private]
      g = game(d)
      shown = { 's2_post' => post_text(dealt_clue(g)) }
      [{}, { 'noted' => true }, { 'private' => true }].each do |globals|
        g.player_state['globalVariables'] = globals
        assert_equal(shown, g.topic_post_texts_for('laptop')[:body][:texts], globals.inspect)
      end
      g.player_state['globalVariables'] = { 'noted' => true, 'private' => true }
      assert_equal({}, g.topic_post_texts_for('laptop')[:body][:texts])
    end

    test 'validator TP8: a showIf the browser can write is an error, one on a server-owned global is not' do
      d = base
      d['social']['osint']['sites'][0]['profiles'][0]['showIf'] = 'club_found'
      assert_match(/❌ TP8 .*showIf 'club_found', which the browser can write.*global the server owns/, PT.static_issues(d).join("\n"))
      assert_match(/TP8/, PT.static_issues(d) { %w[other] }.join("\n"))
      assert_empty PT.static_issues(d) { %w[club_found] }
    end

    test 'validator TP7: a post on a site no launcher shows is a warning' do
      d = base
      d['rooms']['hall']['objects'].reject! { |o| o['id'] == 'laptop' }
      d['rooms'].delete('vault') # its PC shows every site
      assert_match(/⚠️ TP7 .*'s2_post'\] is on site club, which no osint-workstation/, PT.static_issues(d).join("\n"))
      app = { 'id' => 'a', 'type' => 'notes', 'laptopApp' => { 'kind' => 'osint-browser', 'showWhen' => { 'hasContent' => true } },
              'minigameData' => { 'siteIds' => ['club'] } }
      d['startItemsInInventory'] = [{ 'id' => 'lap', 'type' => 'laptop', 'laptopDesktop' => true, 'contents' => [app] }]
      assert_match(/TP7/, PT.static_issues(d).join("\n"), 'an app the server cannot check does not count')
      [[], { 'hasContent' => true, 'global' => 'g' }].each do |when_|
        app['laptopApp']['showWhen'] = when_
        assert_match(/TP7/, PT.static_issues(d).join("\n"), when_.inspect)
      end
      app['laptopApp']['showWhen'] = { 'global' => 'g' }
      assert_empty PT.static_issues(d), 'an osint app on a laptop counts'
    end

    test 'validator TP6: a text that names another clue of the topic is an error' do
      d = base
      other = (INTERESTS - ['key_book']).first
      label = d['social']['deduction']['clues'][other]['label'] || other
      d['social']['deduction']['topicClues']['postTexts']['s2_post']['texts']['key_book'] = "Read about #{label} all evening again."
      assert_match(/TP6 .*\['key_book'\] names another clue of interests \(#{Regexp.escape(label)}\)/, PT.static_issues(d).join("\n"))
    end
  end
end
