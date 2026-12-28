# frozen_string_literal: true

require 'test_helper'

# The lodge's topic-clue deal must not reach the browser before it is earned. Two games with different deals must give an
# identical whole bootstrap, and no dealt clue text, role (cultist or innocent) or solution may appear in it, the free
# opening clue apart.
module BreakEscape
  class LodgeBootstrapDealTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')

    def authored
      JSON.parse(ScenarioBinding.render(File.read(PATH)))
    end

    # The bootstrap and the case, with the one free clue taken out: the opening cell is earned at game creation, so its
    # own sentence rightly ships (checked here), and only that field
    def bootstrap_for(rendered, seed)
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario_data: rendered.deep_dup)
      assert game.deal_topic_clues!(seed: seed), "seed #{seed}: eh_lodge is dealt"
      game.save(validate: false)
      ded = game.scenario_data.dig('social', 'deduction')
      tc = ded['topicClues']
      cell = tc.dig('opening', 'cell')
      suspect, topic, index = TopicObjectTexts.parse_cell(cell)
      clue = tc.dig('dealt', 'tiles', suspect, topic, index)
      boot = JSON.parse(JSON.generate(game.filtered_scenario_for_bootstrap))
      opened = boot.dig('social', 'intelFacts', cell)
      assert opened && opened.delete('text') == tc.dig('clues', clue, 'text'), "seed #{seed}: the opening clue is not the dealt one"
      [boot, ded]
    end

    test 'two different deals give the same whole bootstrap' do
      rendered = authored
      first, ded = bootstrap_for(rendered, 1)
      other = nil
      (2..200).each do |seed|
        boot, d = bootstrap_for(rendered, seed)
        next if d['solution'] == ded['solution'] || d['topicClues']['dealt']['tiles'] == ded['topicClues']['dealt']['tiles']

        other = boot
        break
      end
      assert other, 'a second deal with a different solution and different clues exists'
      assert first == other, 'the bootstrap differs between deals'
    end

    test 'the bootstrap holds no dealt clue text, role or solution' do
      rendered = authored
      tc = rendered.dig('social', 'deduction', 'topicClues')
      texts = tc['clues'].values.map { |c| c['text'] }
      (tc['objectTexts'].values + tc['postTexts'].values).each { |e| texts.concat((e['texts'] || e['words']).values) }
      assert_operator texts.size, :>, 100
      (1..40).each do |seed|
        boot, = bootstrap_for(rendered, seed)
        json = JSON.generate(boot)
        held = texts.uniq.count { |v| json.include?(JSON.generate(v)[1..-2]) }
        assert_equal 0, held, "seed #{seed}: dealt clue texts are in the bootstrap (count)"
        ded = boot.dig('social', 'deduction') || {}
        assert_empty ded.keys & %w[solution roleSets], "seed #{seed}: a server-only key is in the bootstrap"
        assert_empty (ded['topicClues'] || {}).keys & %w[dealt clues readers places objectTexts postTexts],
                     "seed #{seed}: a server-only topicClues key is in the bootstrap"
        # `tiles` is the authored board layout, never the dealt clues
        assert ded.dig('topicClues', 'tiles') == tc['tiles'], "seed #{seed}: the public tiles are not the authored ones"
      end
    end
  end
end
