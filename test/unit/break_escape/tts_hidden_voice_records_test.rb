require 'test_helper'
require 'tmpdir'

module BreakEscape
  # ca03 caepfix: hidden voice-only person records (behavior.initiallyHidden, no story) whose
  # lines are authored as `speaker_id: text` in a scene host's ink, as m09's raid team is. The
  # batch lists each line once under its speaker; the endpoint serves it for that speaker and
  # refuses it for anyone else; and the chatter pools are not generated for a hidden record that
  # nothing reveals (one the scenario reveals, as m05's cleaner, does chatter).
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

    # m05's evening cleaner: starts hidden, is revealed by her own mapping, has her own pool.
    CLEANER_VOICE = { 'name' => 'Callirrhoe', 'style' => 'Tired.', 'language' => 'en-GB' }.freeze
    CLEANER_LINE = 'One cup, then I am back on the hoover.'.freeze

    def key_for(svc, text, voice)
      svc.cache_key_for(text, voice['name'], voice['style'], voice['language'])
    end

    def cleaner(extra = {})
      { 'id' => 'cleaner', 'displayName' => 'Bernie', 'npcType' => 'person', 'voice' => CLEANER_VOICE,
        'behavior' => { 'initiallyHidden' => true },
        'chatter' => { 'coffee' => [CLEANER_LINE] } }.merge(extra)
    end

    test 'keys count the own and shared chatter of a hidden NPC its own mapping reveals' do
      Dir.mktmpdir do |dir|
        [{ 'setVisible' => true }, { 'setVisible' => 'true' }, { 'walkIn' => { 'from' => 'door' } }].each do |reveal|
          data = scenario(dir)
          data['rooms']['r']['npcs'] << cleaner('eventMappings' => [{ 'eventPattern' => 'global_changed:x' }.merge(reveal)])
          svc = TtsService.new
          keys = TtsLineExtractor.new('hidden_revealed', data, chatter: false).keys
          assert_includes keys, key_for(svc, CLEANER_LINE, CLEANER_VOICE), "own pool, #{reveal.inspect}"
          assert_includes keys, key_for(svc, 'Mind the step.', CLEANER_VOICE), "shared pool, #{reveal.inspect}"
        end
      end
    end

    test 'a setVisible false mapping is a hide, not a reveal' do
      Dir.mktmpdir do |dir|
        data = scenario(dir)
        data['rooms']['r']['npcs'] << cleaner('eventMappings' => [{ 'setVisible' => false }])
        keys = TtsLineExtractor.new('hidden_hide', data, chatter: false).keys
        assert_not_includes keys, key_for(TtsService.new, CLEANER_LINE, CLEANER_VOICE)
      end
    end

    test 'a reveal_hostiles action elsewhere in the scenario reveals a hidden NPC' do
      Dir.mktmpdir do |dir|
        data = scenario(dir)
        data['rooms']['r']['npcs'] << cleaner
        data['rooms']['r']['npcs'][0]['eventMappings'] = [{ 'actions' => [{ 'type' => 'reveal_hostiles', 'npcs' => ['cleaner'] }] }]
        keys = TtsLineExtractor.new('hidden_hostiles', data, chatter: false).keys
        assert_includes keys, key_for(TtsService.new, CLEANER_LINE, CLEANER_VOICE)
      end
    end

    test 'a never-revealed hidden NPC keeps its own and shared chatter out of keys' do
      Dir.mktmpdir do |dir|
        data = scenario(dir)
        data['rooms']['r']['npcs'] << cleaner
        svc = TtsService.new
        keys = TtsLineExtractor.new('hidden_voice_only', data, chatter: false).keys
        assert_not_includes keys, key_for(svc, CLEANER_LINE, CLEANER_VOICE)
        assert_not_includes keys, key_for(svc, 'Mind the step.', CLEANER_VOICE)
      end
    end

    test 'ttsChatter overrides detection either way' do
      Dir.mktmpdir do |dir|
        svc = TtsService.new
        forced = scenario(dir)
        forced['rooms']['r']['npcs'] << cleaner('ttsChatter' => true)
        assert_includes TtsLineExtractor.new('hidden_forced', forced, chatter: false).keys, key_for(svc, CLEANER_LINE, CLEANER_VOICE)
        barred = scenario(dir)
        barred['rooms']['r']['npcs'] << cleaner('ttsChatter' => false, 'eventMappings' => [{ 'setVisible' => true }])
        assert_not_includes TtsLineExtractor.new('hidden_barred', barred, chatter: false).keys, key_for(svc, CLEANER_LINE, CLEANER_VOICE)
      end
    end

    test 'object-form and legacy singular eventMapping reveals count, walkIn false does not' do
      Dir.mktmpdir do |dir|
        svc = TtsService.new
        want = key_for(svc, CLEANER_LINE, CLEANER_VOICE)
        hash_form = scenario(dir)
        hash_form['rooms']['r']['npcs'] << cleaner('eventMappings' => { 'global_variable_changed:shift' => { 'walkIn' => { 'from' => 'door' } } })
        assert_includes TtsLineExtractor.new('hidden_hash', hash_form, chatter: false).keys, want
        singular = scenario(dir)
        singular['rooms']['r']['npcs'] << cleaner('eventMapping' => [{ 'setVisible' => 'true' }])
        assert_includes TtsLineExtractor.new('hidden_singular', singular, chatter: false).keys, want
        no_walk = scenario(dir)
        no_walk['rooms']['r']['npcs'] << cleaner('eventMappings' => [{ 'walkIn' => false }])
        assert_not_includes TtsLineExtractor.new('hidden_nowalk', no_walk, chatter: false).keys, want
      end
    end

    test 'the batch lists a revealed hidden NPC chatter when chatter is opted in' do
      Dir.mktmpdir do |dir|
        data = scenario(dir)
        data['rooms']['r']['npcs'] << cleaner('eventMappings' => [{ 'setVisible' => true }])
        paths = TtsLineExtractor.new('hidden_batch', data, chatter: true).entries.select { |e| e.npc_id == 'cleaner' }.map(&:path)
        assert_includes paths, 'npc.chatter'
        assert_includes paths, 'scenario.chatter'
      end
    end
  end
end
