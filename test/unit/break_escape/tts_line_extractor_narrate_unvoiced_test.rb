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
      key = TtsService.new.cache_key_for('She had not been in the bar.', NARRATOR['name'], NARRATOR['style'], NARRATOR['language'])
      assert_includes ex.keys, key
    end

    test 'a story loaded by a voiced host is walked once, there' do
      twin = suspect('id' => 'twin', 'storyPath' => DIR.join('handler.json').to_s)
      e = entries(handler, twin)
      assert_equal 1, e.count { |x| x.text == 'The line crackled.' }
    end
  end
end
