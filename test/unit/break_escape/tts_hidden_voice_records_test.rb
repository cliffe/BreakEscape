require 'test_helper'
require 'tmpdir'

module BreakEscape
  # ca03 caepfix: hidden voice-only person records (behavior.initiallyHidden, no story) whose
  # lines are authored as `speaker_id: text` in a scene host's ink, as m09's raid team is. The
  # batch lists each line once under its speaker; the endpoint serves it for that speaker and
  # refuses it for anyone else; and the shared chatter pool is not generated for a hidden record.
  class TtsHiddenVoiceRecordsTest < ActiveSupport::TestCase
    HOST_VOICE = { 'name' => 'Orus', 'style' => 'Dry.', 'language' => 'en-GB' }.freeze
    GORDON_VOICE = { 'name' => 'Charon', 'style' => 'Put out.', 'language' => 'en-GB' }.freeze
    CALLER_VOICE = { 'name' => 'Puck', 'style' => 'Smooth.', 'language' => 'en-GB' }.freeze
    GORDON_LINE = 'Gordon here, and no, I have not rung the desk.'.freeze
    CALLER_LINE = 'Yes, that is me, everything you have is right.'.freeze

    STORY = { 'inkVersion' => 21, 'listDefs' => {},
              'root' => [[['done', { '#n' => 'g-0' }], nil], 'done',
                         { 'start' => ['^Host Hal: Welcome.', "\n",
                                       "^ring_gordon: #{GORDON_LINE}", "\n",
                                       "^ring_caller: #{CALLER_LINE}", "\n", 'end', nil] }] }.freeze

    def scenario(dir, extra = {})
      File.write(File.join(dir, 'host.json'), STORY.to_json)
      { 'chatter' => { 'pool' => ['Mind the step.'] },
        'rooms' => { 'r' => { 'npcs' => [
          { 'id' => 'host_hal', 'displayName' => 'Host Hal', 'npcType' => 'person', 'voice' => HOST_VOICE,
            'storyPath' => File.join(dir, 'host.json') },
          { 'id' => 'ring_gordon', 'displayName' => 'Gordon McLeish', 'npcType' => 'person', 'voice' => GORDON_VOICE,
            'behavior' => { 'initiallyHidden' => true }, 'koImmune' => true },
          { 'id' => 'ring_caller', 'displayName' => 'The caller', 'npcType' => 'person', 'voice' => CALLER_VOICE,
            'behavior' => { 'initiallyHidden' => true }, 'koImmune' => true }
        ] } } }.merge(extra)
    end

    def line(data, npc_id, text)
      r = TtsLineResolver.new(scenario_name: "hidden_voice_#{data.hash}", scenario_data: data, story_file: ->(path) { path })
      r.resolve(npc_id, TtsLineResolver.find_npc(data, npc_id), text).line
    end

    test 'the batch lists each prefixed line once, under its hidden speaker' do
      Dir.mktmpdir do |dir|
        entries = TtsLineExtractor.new('hidden_voice', scenario(dir), chatter: false).entries
        by_text = entries.group_by(&:text)
        assert_equal ['ring_gordon'], by_text.fetch(GORDON_LINE).map(&:npc_id)
        assert_equal ['ring_caller'], by_text.fetch(CALLER_LINE).map(&:npc_id)
        assert_equal [GORDON_VOICE], by_text[GORDON_LINE].map(&:voice)
        assert_equal ['host_hal'], by_text.fetch('Welcome.').map(&:npc_id)
      end
    end

    test 'the endpoint serves a line for its speaker and refuses it for any other' do
      Dir.mktmpdir do |dir|
        data = scenario(dir)
        assert_equal GORDON_LINE, line(data, 'ring_gordon', GORDON_LINE)
        assert_equal CALLER_LINE, line(data, 'ring_caller', CALLER_LINE)
        assert_nil line(data, 'ring_caller', GORDON_LINE)
        assert_nil line(data, 'ring_gordon', CALLER_LINE)
        assert_nil line(data, 'host_hal', GORDON_LINE)
        assert_nil line(data, 'ring_gordon', 'Something that is in no story.')
      end
    end

    test 'a hidden record gets no shared chatter clips, a visible one still does' do
      Dir.mktmpdir do |dir|
        data = scenario(dir, 'ttsPregenerateChatter' => true)
        data['rooms']['r']['npcs'] << { 'id' => 'visible', 'displayName' => 'Vi', 'npcType' => 'person',
                                       'voice' => { 'name' => 'Kore', 'style' => 'Bright.', 'language' => 'en-GB' } }
        chatter = TtsLineExtractor.new('hidden_voice_chatter', data).entries.select { |e| e.path == 'scenario.chatter' }
        assert_equal %w[host_hal visible], chatter.map(&:npc_id).sort
      end
    end

    test 'keys leave out the chatter clips of a hidden record' do
      Dir.mktmpdir do |dir|
        data = scenario(dir)
        svc = TtsService.new
        ex = TtsLineExtractor.new('hidden_voice_keys', data, chatter: false)
        hidden = svc.cache_key_for('Mind the step.', GORDON_VOICE['name'], GORDON_VOICE['style'], GORDON_VOICE['language'])
        host = svc.cache_key_for('Mind the step.', HOST_VOICE['name'], HOST_VOICE['style'], HOST_VOICE['language'])
        assert_not_includes ex.keys, hidden
        assert_includes ex.keys, host
      end
    end
  end
end
