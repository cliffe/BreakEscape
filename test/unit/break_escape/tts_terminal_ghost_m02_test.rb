require 'test_helper'

module BreakEscape
  # m02's real Ghost (terminal-look phone contact with the voice-distortion fx): the server accepts
  # the lines the terminal thread speaks, as the /tts endpoint's own chain reads them
  # (TtsLineResolver, as tts_line_resolver_test.rb), and refuses its `>` system lines. No game or
  # mission row is created: the scenario is built in memory as tts_mission_lines_test.rb builds it.
  # The client twin is test/js/phone-terminal-voice.test.mjs.
  class TtsTerminalGhostM02Test < ActiveSupport::TestCase
    MISSION = 'm02_ransomed_trust'.freeze

    def scenario_data
      @scenario_data ||= begin
        game = Game.new(mission: Mission.new(name: MISSION), player_state: {})
        game.send(:generate_scenario_data)
        game.scenario_data
      end
    end

    def ghost
      TtsLineResolver.find_npc(scenario_data, 'ghost')
    end

    def resolve(text)
      TtsLineResolver.new(scenario_name: MISSION, scenario_data: scenario_data, compile: false)
                     .resolve('ghost', ghost, text)
    end

    test "Ghost is a terminal phone contact with the distortion voice" do
      assert_equal 'phone', ghost['npcType']
      assert_equal 'terminal', ghost['phoneTheme']
      assert_equal 'voice-distortion', ghost.dig('voice', 'fx')
      assert TtsLineExtractor.terminal_voiced?(ghost)
    end

    test "the opening lines resolve as voiced, as their own text" do
      ['You found it.',
       'You call yourself an incident responder, but I know SAFETYNET, and I\'ve been watching since you arrived.',
       'It went on this network six weeks ago, during a fire drill. It\'s been listening ever since.'].each do |text|
        result = resolve(text)
        assert_nil result.error, "#{text}: #{result.error}"
        assert_equal text, result.line
      end
    end

    test "a mid-thread line, in a knot reached after a choice, resolves as voiced" do
      result = resolve('Forty feet. That\'s a very precise number for someone who\'s telling me numbers are the problem.')
      assert_nil result.error
      assert_match(/\AForty feet\./, result.line)
      result = resolve("Gary Whitlock's email, May 17th: \"ProFTPD vulnerability, critical severity, immediate patching required.\"")
      assert_nil result.error
      assert_match(/\AGary Whitlock/, result.line)
    end

    test "a > system line is not voiced" do
      ['> DEVICE ACTIVE', "> NETWORK BRIDGE: ST. CATHERINE'S LAN -- [REDACTED]", '> CONTACT: GHOST'].each do |text|
        assert_nil resolve(text).line, "#{text} must not resolve"
      end
    end

    test "text that is not Ghost's is refused" do
      assert_nil resolve('Open the pod bay doors.').line
    end
  end
end
