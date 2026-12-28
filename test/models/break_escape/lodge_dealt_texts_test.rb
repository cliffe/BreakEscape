# frozen_string_literal: true

require 'test_helper'

# The lodge's dealt texts (topicClues.objectTexts on room objects, topicClues.postTexts on the members' portal) each state
# the one clue dealt to their cell. The profile cards and bylines stay neutral in every deal.
module BreakEscape
  class LodgeDealtTextsTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    NEUTRAL_PROFILES = %w[lodge_item_30 lodge_item_31 lodge_item_32 lodge_item_33 lodge_item_34].freeze
    BYLINES = %w[lodge_item_60 lodge_item_61].freeze
    SUSPECTS = %w[ded_l_quayle ded_l_menon ded_l_oduya ded_l_wrona ded_l_hargreaves].freeze

    def authored
      JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
    end

    def game_for(data, seed)
      game = Game.new(scenario_data: data, player_state: {})
      assert game.deal_topic_clues!(seed: seed), "seed #{seed}: eh_lodge is dealt"
      game
    end

    # Any object with this id that has a text, a portal profile's cards included
    def find(node, id)
      case node
      when Hash
        return node if node['id'] == id && node.key?('text')

        node.each_value { |v| (hit = find(v, id)) and return hit }
      when Array
        node.each { |v| (hit = find(v, id)) and return hit }
      end
      nil
    end

    def topic(data)
      data.dig('social', 'deduction', 'topicClues')
    end

    def dealt_clue(data, cell)
      suspect, name, index = TopicObjectTexts.parse_cell(cell)
      topic(data).dig('dealt', 'tiles', suspect, name, index)
    end

    test 'the authored profile and byline texts are neutral and no deal touches them' do
      data = authored
      tc = topic(data)
      NEUTRAL_PROFILES.each { |id| assert_equal 'not shown on the profile', find(data, id)['text'][/Forum name: (.*)\./, 1], id }
      BYLINES.each do |id|
        assert_not find(data, id)['text'].match?(/Quayle|Menon|Oduya|Wrona|Hargreaves/), "#{id}: the forum printout names a member"
      end
      fixed = NEUTRAL_PROFILES + BYLINES
      assert_empty fixed & tc['objectTexts'].keys, 'a neutral text is also a dealt one'
      before = fixed.to_h { |id| [id, find(data, id)['text']] }
      (1..10).each do |seed|
        dealt = game_for(authored, seed).scenario_data
        fixed.each { |id| assert find(dealt, id)['text'] == before[id], "seed #{seed} #{id} moved with the deal" }
      end
    end

    # The society is the Athenaeum now: no old name is left in anything the lodge can show, in either deal kind.
    # Lower-case "society" describing the Athenaeum is right. Failures list ids only, never the text.
    OLD_NAMES = Regexp.union(/\bSociety\b|\bSOCIETY\b/, /r'?lyeh[ -]?(society|forum)|forum\.rlyeh|harbour[ -]trust/i)

    def old_name_paths(node, path = [], out = [])
      case node
      when Hash then node.each { |k, v| old_name_paths(v, path + [k], out) unless k.to_s.start_with?('_') }
      when Array then node.each_with_index { |v, i| old_name_paths(v, path + [(v.is_a?(Hash) && v['id']) || i], out) }
      when String then out << path.join('/') if node.match?(OLD_NAMES)
      end
      out
    end

    test 'no old society name is left in the dealt lodge, with one cultist or two' do
      counts = []
      (1..20).each do |seed|
        game = game_for(authored, seed)
        data = game.scenario_data
        guilty = game.send(:deduction_suspects).count { |who| game.send(:deduction_guilty?, who) }
        counts << guilty
        assert_includes [1, 2], guilty, "seed #{seed}: cultists outside the range"
        assert_equal [], old_name_paths(data), "seed #{seed}"
        posts = TopicPostTexts.render(data, topic(data)['dealt'])
        assert_equal [], old_name_paths(posts), "seed #{seed} posts"
      end
      assert_equal [1, 2], counts.uniq.sort, 'both cultist counts turn up'
    end

    test 'no old society name is left in the lodge ink' do
      files = Dir[Engine.root.join('scenarios/eh_lodge/ink/*.json').to_s]
      assert_operator files.size, :>, 10
      files.each { |f| assert_equal [], old_name_paths(JSON.parse(File.read(f, encoding: 'bom|utf-8')), [File.basename(f)]) }
    end

    test 'a text whose target is missing fails closed' do
      data = authored
      texts = topic(data)['objectTexts']
      texts['no_such_object'] = texts.fetch('lodge_coat_quayle').deep_dup
      kept = find(data, 'lodge_coat_quayle')['text']
      game = Game.new(scenario_data: data, player_state: {})
      assert_nil game.deal_topic_clues!(seed: 1)
      assert_nil topic(game.scenario_data)['dealt']
      assert find(game.scenario_data, 'lodge_coat_quayle')['text'] == kept, 'a text was written before the refusal'
      assert_raises(TopicClues::BadConfig) { game.deal_topic_clues!(seed: 1, strict: true) }
    end

    test 'every deal writes each object and portal text from the dealt clue' do
      base = authored
      objects = topic(base)['objectTexts']
      posts = topic(base)['postTexts']
      assert_equal SUSPECTS.size, posts.size, 'one portal post a member'
      objects.each do |id, entry|
        neutral = find(base, id)[entry['field'] || 'text']
        assert_not entry['texts'].value?(neutral), "#{id}: the authored text already states a clue"
      end
      (1..120).each do |seed|
        data = game_for(base.deep_dup, seed).scenario_data
        objects.each do |id, entry|
          text = entry['texts'][dealt_clue(data, entry['cell'])]
          assert text && find(data, id)[entry['field'] || 'text'] == text, "seed #{seed} #{id}: not the dealt clue's text"
        end
        rendered = TopicPostTexts.render(data, topic(data)['dealt'])
        posts.each do |id, entry|
          text = entry['texts'][dealt_clue(data, rendered.fetch(id)['cell'])]
          assert text && rendered[id]['text'] == text, "seed #{seed} #{id}: not the dealt clue's post"
        end
      end
    end
  end
end
