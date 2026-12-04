require 'test_helper'
require 'json'

module BreakEscape
  # A terminal-look phone contact (phoneTheme "terminal") with a `voice` config speaks every line it
  # types (client: phone-call-voice.js threadSpeaks), so the extractor lists all its knots and skips
  # its `>` system lines. Without a voice, or on another theme, it is not voiced. The client twin is
  # test/js/phone-terminal-voice.test.mjs.
  class TtsLineExtractorTerminalTest < ActiveSupport::TestCase
    STORY = BreakEscape::Engine.root.join('scenarios/test-terminal-voice/ghost.json').to_s
    VOICE = { 'name' => 'Iapetus', 'style' => 'Unhurried.', 'language' => 'en-GB', 'fx' => 'voice-distortion' }.freeze

    def npc(extra = {})
      { 'id' => 'ghost', 'displayName' => 'Ghost', 'npcType' => 'phone', 'phoneTheme' => 'terminal',
        'currentKnot' => 'start', 'voice' => VOICE, 'storyPath' => STORY }.merge(extra)
    end

    def texts_for(npc_hash)
      data = { 'rooms' => { 'r' => { 'npcs' => [npc_hash] } } }
      TtsLineExtractor.new('terminal_test', data).entries.map(&:text)
    end

    test "a terminal contact with a voice is a voiced call" do
      assert TtsLineExtractor.voiced_call?(npc)
      assert TtsLineExtractor.terminal_voiced?(npc)
    end

    test "every knot is walked, hub and exit branches included" do
      texts = texts_for(npc)
      assert_includes texts, 'You found the channel.'
      assert_includes texts, 'Someone who reached a conclusion months ago.'
      assert_includes texts, 'A clear view of what is happening here.'
      assert_includes texts, 'That is all anyone asks.'
    end

    test "> system lines are not voiced" do
      texts = texts_for(npc)
      refute(texts.any? { |t| t.start_with?('>') || t.include?('DEVICE ACTIVE') || t.include?('SIGNAL STRENGTH') })
      assert TtsLineExtractor.terminal_system_line?('> DEVICE ACTIVE')
      assert TtsLineExtractor.terminal_system_line?("  >handshake")
      refute TtsLineExtractor.terminal_system_line?('Not > a prompt')
    end

    test "a terminal contact without a voice is not voiced" do
      no_voice = npc.except('voice')
      refute TtsLineExtractor.terminal_voiced?(no_voice)
      refute TtsLineExtractor.voiced_call?(no_voice)
      assert_equal [], texts_for(no_voice)
      refute TtsLineExtractor.terminal_voiced?(npc('voice' => 'Iapetus'))
    end

    test "the same contact on another theme, or not a phone, is not voiced" do
      refute TtsLineExtractor.terminal_voiced?(npc('phoneTheme' => nil))
      assert_equal [], texts_for(npc('phoneTheme' => nil))
      refute TtsLineExtractor.terminal_voiced?(npc('npcType' => 'person'))
      refute TtsLineExtractor.terminal_voiced?(nil)
    end
  end
end
