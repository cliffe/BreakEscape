require 'test_helper'
require 'tmpdir'

module BreakEscape
  # `"ttsNarrateUnvoicedStories": true`: person-chat voices a Narrator: line in any
  # conversation (person-chat-minigame.js sends it as 'narrator' whatever the NPC's
  # voice), and the endpoint accepts it from any story (TtsLineResolver
  # narrator_line_in_stories). With the flag the batch walks unvoiced person NPCs'
  # stories for those narrator lines only, so they are made ahead of play
  # (eh_lodge). Without it nothing changes.
  class TtsLineExtractorNarrateUnvoicedTest < ActiveSupport::TestCase
    DIR = BreakEscape::Engine.root.join('test/fixtures/narrate_unvoiced')
    NARRATOR = { 'name' => 'Charon', 'style' => 'Dry.', 'language' => 'en-US' }.freeze
    HANDLER = { 'name' => 'Charon', 'style' => 'Calm.', 'language' => 'en-US' }.freeze

    def suspect(extra = {})
      { 'id' => 'mira', 'displayName' => 'Mira', 'npcType' => 'person',
        'storyPath' => DIR.join('suspect.json').to_s }.merge(extra)
    end

    def handler
      { 'id' => 'handler', 'displayName' => 'Handler', 'npcType' => 'person',
        'voice' => HANDLER, 'storyPath' => DIR.join('handler.json').to_s }
    end

    def data(*npcs, flag: true)
      d = { 'narrator' => { 'id' => 'narrator', 'skipTextValidation' => true, 'voice' => NARRATOR },
            'rooms' => { 'r' => { 'npcs' => npcs } } }
      d['ttsNarrateUnvoicedStories'] = true if flag
      d
    end

    def entries(*npcs, flag: true)
      TtsLineExtractor.new('narrate_test', data(*npcs, flag: flag), chatter: false).entries
    end

    test 'with the flag, an unvoiced story gives its narrator lines only, in the narrator voice' do
      e = entries(suspect, handler).select { |x| x.npc_id == 'narrator' }
      assert_includes e.map(&:text), 'She looked at the door before she answered.'
      assert_includes e.map(&:text), 'She had not been in the bar.'
      assert_equal [NARRATOR], e.map(&:voice).uniq
    end

    test "the unvoiced NPC's own lines are never listed" do
      texts = entries(suspect, handler).map(&:text)
      refute_includes texts, 'I was in the bar all night.'
      refute_includes texts, 'I never left.'
      refute(entries(suspect, handler).any? { |x| x.npc_id == 'mira' })
    end

    test 'voiced hosts are unchanged by the flag' do
      on = entries(suspect, handler).reject { |x| x.npc_id == 'narrator' && x.text.start_with?('She') }
      off = entries(suspect, handler, flag: false)
      assert_equal off.map(&:key).sort, on.map(&:key).sort
      assert_includes off.map(&:text), 'Check the vestry.'
    end

    test 'without the flag an unvoiced story gives nothing' do
      assert_empty entries(suspect, flag: false)
    end

    test 'a phone contact with no voice is not walked' do
      assert_empty entries(suspect('npcType' => 'phone'))
    end

    test 'keys include the narration clips, so tts:wasted keeps them' do
      ex = TtsLineExtractor.new('narrate_test', data(suspect), chatter: false)
      key = TtsService.new.cache_key_for('She looked at the door before she answered.', NARRATOR['name'], NARRATOR['style'], NARRATOR['language'])
      assert_includes ex.keys, key
      key = TtsService.new.cache_key_for('She had not been in the bar.', NARRATOR['name'], NARRATOR['style'], NARRATOR['language'],
                                         'flatly, a beat late')
      assert_includes ex.keys, key
    end

    test 'a story loaded by a voiced host is walked once, there' do
      twin = suspect('id' => 'twin', 'storyPath' => DIR.join('handler.json').to_s)
      e = entries(handler, twin)
      assert_equal 1, e.count { |x| x.text == 'The line crackled.' }
    end

    # The endpoint path (review R1 minor 1): TtsLineResolver reads the cached extractor index.
    def resolver(flag:)
      TtsLineResolver.new(scenario_name: 'narrate_test', scenario_data: data(suspect, handler, flag: flag))
    end

    # The extractor reads only a Narrator: prefix as the narrator; a bare #speaker:narrator tag
    # is not one (speaker_from_tags), so the flag adds no tag-only lines to the endpoint.
    test 'endpoint: a tag-only #speaker:narrator line is not walked or accepted, flag or not' do
      narrator = data(flag: true)['narrator']
      [true, false].each do |flag|
        r = resolver(flag: flag).resolve('narrator', narrator, 'The rain had not stopped all evening.')
        assert_nil r.line
        assert_equal :forbidden, r.status
      end
      refute_includes entries(suspect).map(&:text), 'The rain had not stopped all evening.'
    end

    test 'endpoint: a Narrator: line is accepted either way (narrator_line_in_stories); the flag adds its delivery note' do
      narrator = data(flag: true)['narrator']
      [true, false].each do |flag|
        assert_equal 'She had not been in the bar.',
                     resolver(flag: flag).resolve('narrator', narrator, 'She had not been in the bar.').line
      end
      on = TtsLineExtractor.cached('narrate_test', data(suspect, handler, flag: true))
      assert_equal 'flatly, a beat late', on.delivery_for('narrator', 'She had not been in the bar.', 'flatly, a beat late')
      off = TtsLineExtractor.cached('narrate_test', data(suspect, handler, flag: false))
      assert_nil off.delivery_for('narrator', 'She had not been in the bar.', 'flatly, a beat late')
    end

    test "endpoint: the unvoiced NPC's own line is still not accepted as the narrator" do
      narrator = data(flag: true)['narrator']
      assert_nil resolver(flag: true).resolve('narrator', narrator, 'I was in the bar all night.').line
    end

    test 'the batch keys a narrator delivery note as person-chat sends it' do
      e = entries(suspect).find { |x| x.text == 'She had not been in the bar.' }
      assert_equal 'flatly, a beat late', e.delivery
    end

    # Review R1 minor 2: a voiced phone host walks only its call knots, so a story it shares
    # with an unvoiced person NPC is still walked for that NPC's narration.
    test 'a story shared with a voiced phone host is still walked for narration' do
      phone = { 'id' => 'line', 'displayName' => 'Line', 'npcType' => 'phone', 'voice' => HANDLER,
                'storyPath' => DIR.join('suspect.json').to_s, 'call' => [{ 'knot' => 'nowhere' }] }
      e = entries(phone, suspect)
      assert_includes e.map(&:text), 'She looked at the door before she answered.'
    end

    # Review R1 minor 3: start-room objects with a story and no voice are walked too.
    test 'a start-room object with a story and no voice is walked for narration' do
      d = data(flag: true)
      d['startRoomObjects'] = [{ 'id' => 'statue', 'storyPath' => DIR.join('suspect.json').to_s }]
      e = TtsLineExtractor.new('narrate_test', d, chatter: false).entries
      assert_includes e.map(&:text), 'She looked at the door before she answered.'
    end

    # Review R1 minor 4: V6 (TtsOfficeLines) reads each_host_story_line and the person-chat keys.
    test 'office lines: narration of an unvoiced story outside office knots is not office life' do
      Dir.mktmpdir do |dir|
        r = TtsOfficeLines.new('narrate_test', data(suspect, handler), cache_dir: dir).report
        assert_empty r.voices.flat_map(&:clips)
      end
    end

    test "office lines: an exchange knot in an unvoiced story counts its narrator lines as exchange" do
      Dir.mktmpdir do |dir|
        talker = suspect('exchanges' => [{ 'knot' => 'start', 'with' => 'handler' }])
        clips = TtsOfficeLines.new('narrate_test', data(talker, handler), cache_dir: dir).report.voices.flat_map(&:clips)
        mine = clips.select { |c| c.npc_id == 'narrator' }
        assert_includes mine.map(&:text), 'She looked at the door before she answered.'
        assert_equal ['exchange'], mine.map(&:kind).uniq
        refute(mine.any?(&:shared), 'an exchange knot is office life, not the person-chat batch')
        refute(mine.any?(&:cached))
      end
    end
  end
end
