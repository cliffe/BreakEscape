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

    # A voiced phone contact speaking inside an unvoiced person NPC's scene (eh_lodge's
    # ded_l_manifest_fed, where the Handler cuts in): person-chat asks for the line in the
    # contact's own voice, so the batch lists it and the endpoint accepts it, for that
    # contact only. The contact's own text thread stays unvoiced.
    CONTROL = { 'name' => 'Puck', 'style' => 'Wry.', 'language' => 'en-US' }.freeze
    FED = "It's fed. Get out before the sea comes up."

    def keeper
      { 'id' => 'keeper', 'displayName' => 'Keeper', 'npcType' => 'person',
        'storyPath' => DIR.join('scene.json').to_s }
    end

    def contact
      { 'id' => 'line_contact', 'displayName' => 'Control', 'npcType' => 'phone', 'voice' => CONTROL,
        'storyPath' => DIR.join('contact.json').to_s }
    end

    def scene_resolver(flag: true)
      TtsLineResolver.new(scenario_name: 'narrate_scene_test',
                          scenario_data: data(keeper, contact, handler, flag: flag))
    end

    test "a phone contact's line in an unvoiced host's scene is listed in the contact's voice" do
      e = entries(keeper, contact, handler).select { |x| x.npc_id == 'line_contact' }
      assert_equal [FED, 'Go now.', 'Not the front door.'].sort, e.map(&:text).sort
      assert_equal [CONTROL], e.map(&:voice).uniq
      assert_equal 'low and fast', e.find { |x| x.text == 'Not the front door.' }.delivery
    end

    test "endpoint: a phone contact's line in an unvoiced host's scene is accepted for that contact" do
      r = scene_resolver.resolve('line_contact', contact, FED)
      assert_equal FED, r.line
      assert_equal 'Go now.', scene_resolver.resolve('line_contact', contact, 'Go now.').line
      assert_equal 'Not the front door.', scene_resolver.resolve('line_contact', contact, 'Not the front door.').line
    end

    test "endpoint: text that is in no story is refused for the contact" do
      r = scene_resolver.resolve('line_contact', contact, 'Get out before the tide turns.')
      assert_nil r.line
      assert_equal :forbidden, r.status
    end

    test "endpoint: another speaker's line asked for as the contact, and the contact's line as the host, are refused" do
      ['It is done, then.', 'Check the cellar.', 'The water reached the top step.'].each do |text|
        r = scene_resolver.resolve('line_contact', contact, text)
        assert_nil r.line, text
        assert_equal :forbidden, r.status
      end
      r = scene_resolver.resolve('keeper', keeper, FED)
      assert_nil r.line
      assert_equal :forbidden, r.status
    end

    test "endpoint: the contact's own text-thread line stays refused" do
      r = scene_resolver.resolve('line_contact', contact, 'Your move, when you are ready.')
      assert_nil r.line
      assert_equal :forbidden, r.status
      refute_includes entries(keeper, contact, handler).map(&:text), 'Your move, when you are ready.'
    end

    test 'nothing wider: the host, the player and a voiced person co-speaker gain no line from the scene' do
      e = entries(keeper, contact, handler)
      refute_includes e.map(&:text), 'It is done, then.'
      refute_includes e.map(&:text), 'Check the cellar.'
      refute(e.any? { |x| x.npc_id == 'keeper' })
      assert_nil scene_resolver.resolve('handler', handler, 'Check the cellar.').line
    end

    test 'without the flag the scene gives nothing and the contact line is refused' do
      assert_empty entries(keeper, contact, flag: false)
      assert_nil scene_resolver(flag: false).resolve('line_contact', contact, FED).line
    end
  end
end
