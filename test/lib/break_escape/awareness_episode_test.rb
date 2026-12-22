# frozen_string_literal: true

require 'test_helper'

module BreakEscape
  # AwarenessEpisode.attack_half? decides whether the Cyber Aware loading screen shows the
  # ATTACKER / DEFENDER tabs. The rule reads the episode's own data; the lists below pin what it
  # gives for the episodes in the repo, so a changed stage list is noticed.
  class AwarenessEpisodeTest < ActiveSupport::TestCase
    # Full episodes in which the learner only makes everyday choices.
    NO_ATTACKER = %w[ca16_insider_risk ca19_malware_and_updates].freeze
    # Named like a defend twin, but a full episode with an attacker seat (the shared desk).
    ATTACKER_DESPITE_NAME = %w[ca17_acceptable_use_defend].freeze

    def half(episode)
      AwarenessEpisode.attack_half?({ 'social' => { 'awarenessEpisode' => episode } })
    end

    test 'nil without an awareness episode' do
      [nil, 'x', [], {}, { 'social' => nil }, { 'social' => [] }, { 'social' => { 'awarenessEpisode' => 'x' } }].each do |data|
        assert_nil AwarenessEpisode.attack_half?(data), data.inspect
      end
    end

    test 'an attacker stage, a play that can land, or an attack beat makes an attack half' do
      AwarenessEpisode::ATTACKER_STAGES.each do |stage|
        assert half({ 'stages' => ['brief', stage, 'flip', 'defend', 'debrief'] }), stage
      end
      choices = %w[brief mistake flip defend debrief]
      assert half({ 'stages' => %w[brief play flip defend], 'play' => { 'landedGlobal' => 'landed' } })
      assert half({ 'stages' => choices, 'stepAways' => [{ 'after' => 'mistake', 'role' => 'attack' }] })
      assert half({ 'variant' => 'full' }), 'the default stage list has an attack'
    end

    test 'everyday choices, a play that cannot land and practice beats do not' do
      choices = %w[brief mistake flip defend debrief]
      assert_equal false, half({ 'stages' => choices })
      assert_equal false, half({ 'stages' => choices, 'stepAways' => [{ 'after' => 'defend' }, { 'role' => 'scene' }, 'x'] })
      assert_equal false, half({ 'stages' => %w[brief mistake flip play defend], 'play' => { 'scene' => 'reply-board' } })
      assert_equal false, half({ 'stages' => choices, 'play' => { 'landedGlobal' => 'landed' } }), 'play is not a stage here'
    end

    test 'a defend twin, a brief and a check have none, whatever else is authored' do
      %w[defendOnly brief].each do |variant|
        assert_equal false, half({ 'variant' => variant, 'stages' => %w[brief osint write defend] }), variant
      end
      assert_equal false, half({ 'variant' => 'full', 'stages' => %w[check] })
    end

    test 'the stage lists together are the attack stages of the episode runner' do
      js = File.read(Engine.root.join('public/break_escape/js/minigames/episode-runner/episode-model.js'))
      listed = js[/export const ATTACK_STAGES = Object\.freeze\(\[(.*?)\]\)/m, 1].scan(/'(\w+)'/).flatten
      assert_equal listed.sort, (AwarenessEpisode::ATTACKER_STAGES + AwarenessEpisode::SHARED_STAGES).sort
    end

    test 'every Cyber Aware scenario in the repo reads as expected' do
      dirs = Dir[Engine.root.join('scenarios/ca[0-9_]*/scenario.json.erb')]
      assert_operator dirs.size, :>=, 60
      dirs.each do |path|
        name = File.basename(File.dirname(path))
        data = JSON.parse(ScenarioBinding.render(File.read(path), {}))
        expected = ATTACKER_DESPITE_NAME.include?(name) ||
                   (name.match?(/\Aca(?!00)\d\d_/) && !name.end_with?('_defend') && NO_ATTACKER.exclude?(name))
        assert_equal expected, AwarenessEpisode.attack_half?(data), name
      end
    end
  end
end
