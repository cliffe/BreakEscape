# frozen_string_literal: true

require 'test_helper'

# EH1 lodge: Mythos on the five guests. The guests look alike; Quayle checks with Gwen, so Quayle's mail never lands.
#
# Rule for this file: no dealt value, code or guilty member is printed or put in a failure message. Assert with a
# boolean and a fixed message, so Minitest never dumps scenario data.
module BreakEscape
  class LodgeMythosPeopleTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    GUESTS = %w[quayle menon oduya wrona hargreaves].freeze
    PERSUADED = (GUESTS - %w[quayle]).freeze
    OLD_CONTACTS = %w[lodge_c_webmaster lodge_c_oduya].freeze
    SHAPE = %w[subjects interests emailReplyDelay redFlagMeter requiredFactors advisoryFactors templateSets].freeze

    def self.rendered
      @rendered ||= ScenarioBinding.render(File.read(PATH)).to_s
    end

    def data
      @data ||= JSON.parse(self.class.rendered)
    end

    def each_hash(node, &block)
      case node
      when Hash
        yield node
        node.each_value { |v| each_hash(v, &block) }
      when Array then node.each { |v| each_hash(v, &block) }
      end
    end

    def find_key(key)
      each_hash(data) { |h| return h[key] if h.key?(key) }
      nil
    end

    def hashes_where
      found = []
      each_hash(data) { |h| found << h if yield(h) }
      found
    end

    def profiles
      hashes_where { |h| h.key?('handle') && (h.key?('posts') || h.key?('blocks')) }
    end

    def posts_of(profile)
      Array(profile['posts']) + Array(profile['blocks']).select { |b| b['kind'] == 'post' }
    end

    def tidings(guest)
      profiles.select { |p| p['npc'] == "ded_l_#{guest}" }
    end

    def intel_facts
      list = find_key('intelFacts')
      list.is_a?(Hash) ? list : Array(list).to_h { |f| [f['id'], f] }
    end

    def targets
      data.dig('social', 'phishTargets').to_h { |t| [t['id'], t] }
    end

    def target(guest)
      targets.fetch("lodge_mythos_#{guest}")
    end

    def mail
      find_key('mailClient')
    end

    def template(id)
      found = hashes_where { |h| h['id'] == id && (h.key?('text') || h.key?('slots') || h.key?('part')) }
      found += hashes_where { |h| h[id].is_a?(Hash) }.map { |h| h[id] }
      assert found.size == 1, "#{id}: one template (#{found.size} found)"
      found.first
    end

    def seen_by(account_id)
      mail['contacts'].select { |c| Array(c['accountIds']).empty? || c['accountIds'].include?(account_id) }
    end

    test 'each guest has one Tidings profile, at least three posts and exactly one Gwen fact' do
      GUESTS.each do |s|
        found = tidings(s)
        assert found.size == 1, "#{s}: one Tidings profile"
        posts = posts_of(found.first)
        assert posts.size >= 3, "#{s}: at least three posts"
        assert posts.count { |p| p['fact'] == "lodge_gwen_#{s}" } == 1, "#{s}: one Gwen post"
        assert posts.all? { |p| p['fact'].nil? || intel_facts.key?(p['fact']) }, "#{s}: every post fact is authored"
      end
      portal = profiles.select { |p| posts_of(p).any? { |b| b['id'].to_s.start_with?('lodge_portal_') } }
      assert portal.size >= GUESTS.size && portal.none? { |p| p.key?('npc') }, 'no portal profile is a Mythos feed'
    end

    test 'the guests post about the same amount' do
      lengths = GUESTS.to_h { |s| [s, posts_of(tidings(s).first).sum { |p| p['text'].length }] }
      mean = lengths.values.sum / lengths.size
      lengths.each { |s, n| assert((n - mean).abs <= 40, "#{s}: #{n} characters of posts, the mean is #{mean}") }
    end

    test 'only Quayle\'s post says they ring to check' do
      GUESTS.each do |s|
        rings = posts_of(tidings(s).first).any? { |p| p['text'].include?('ring her to check') }
        assert rings == (s == 'quayle'), "#{s}: the checking habit is Quayle's alone"
      end
    end

    test 'the Gwen facts carry what a draft is built from and are not deduction cells' do
      GUESTS.each do |s|
        values = Array(intel_facts.fetch("lodge_gwen_#{s}")['provides']).map { |p| p['value'] }
        assert (%W[doc_#{s} ded_l_steward_full ded_l_steward_address ded_l_#{s}_first] - values).empty?,
               "#{s}: document, sender and first name come from the post"
      end
      assert !JSON.generate(data['deduction'] || {}).include?('lodge_gwen_'), 'no Gwen fact is in the deduction'
    end

    test 'the five targets have the same shape and four differ only in names and the wording of a yes' do
      GUESTS.each do |s|
        SHAPE.each { |key| assert target(s)[key] == target('menon')[key], "#{s}: same #{key}" }
        assert target(s).dig('primedFor', 'trusts') == ['ded_l_steward'], "#{s}: trusts Gwen"
        assert target(s).dig('outcome', 'setGlobal') == { "lodge_mythos_#{s}_landed" => true }, "#{s}: one landed global"
        assert data.dig('globalVariables', "lodge_mythos_#{s}_landed") == false, "#{s}: landed starts false"
      end
      PERSUADED.each do |s|
        assert target(s).dig('replies', 'missed') == target('menon').dig('replies', 'missed'), "#{s}: same refusal"
        landed = target(s).dig('replies', 'landed').to_s
        assert landed.include?('Gwen') && landed.match?(/\bcome\b|\bover\b/), "#{s}: the reply thanks Gwen and says to come over"
        assert target(s).dig('primedFor', 'distinctiveValues') == ["doc_#{s}"], "#{s}: wants the posted document"
        assert target(s).dig('primedFor', 'minDistinct') == 1, "#{s}: one detail is enough"
      end
      landed = PERSUADED.map { |s| target(s).dig('replies', 'landed') }
      assert landed.uniq.size == PERSUADED.size, 'each guest answers in their own words'
    end

    # judgePretext (phish-rules.js) counts the distinct values in the pretext's slots and its `implies`.
    test 'no mail can meet Quayle\'s pretext, and every other guest\'s can be met' do
      reach = target('quayle').dig('templateSets', 'pretext').map do |id|
        tpl = template(id)
        Array(tpl['slots']).size + Array(tpl['implies']).size
      end
      assert reach.max == 1, 'a pretext carries at most one detail'
      assert target('quayle').dig('primedFor', 'minDistinct') > reach.max, 'Quayle needs more than a mail can carry'
      PERSUADED.each { |s| assert target(s).dig('primedFor', 'minDistinct') <= reach.max, "#{s}: can be met" }
    end

    test 'Quayle\'s refusal is plain and nothing reads it' do
      assert target('quayle').dig('replies', 'missed') == "I rang Gwen, and she didn't send this. Please don't write to me again.",
             'the refusal says why'
      assert target('quayle')['outcome'].keys == ['setGlobal'], 'no other outcome'
      assert self.class.rendered.scan('lodge_mythos_quayle_landed').size == 2, 'only the declaration and the outcome'
    end

    test 'the targets are the same whatever is dealt' do
      seen = [1, 2, 3, 4, 5, 6].map do |seed|
        game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                        scenario_data: JSON.parse(self.class.rendered))
        game.deal_topic_clues!(seed: seed, strict: true)
        game.scenario_data.dig('social', 'phishTargets').select { |t| t['id'].start_with?('lodge_mythos_') }
      end
      assert seen.uniq.size == 1, 'the deal never changes who can be persuaded'
    end

    test 'one contact each, no guest twice in a To list, and the two old contacts stay where they were' do
      GUESTS.each do |s|
        found = mail['contacts'].select { |c| c['person'] == "ded_l_#{s}" }
        assert found.size == 1, "#{s}: one Mythos contact"
        assert found.first['targetId'] == "lodge_mythos_#{s}", "#{s}: points at the target"
        assert found.first['accountIds'] == ['lodge_player'], "#{s}: in the player's mail only"
      end
      mail['accounts'].each do |account|
        addresses = seen_by(account['id']).flat_map { |c| Array(c['addresses']) }
        assert addresses.uniq.size == addresses.size, "#{account['id']}: nobody listed twice"
      end
      old = mail['contacts'].select { |c| OLD_CONTACTS.include?(c['id']) }
      assert old.size == 2, 'both old contacts are there'
      assert old.all? { |c| c['targetId'] && !c.key?('person') }, 'old contacts keep their shape'
      assert old.all? { |c| c['accountIds'] == %w[lodge_guest lodge_gwen_mail lodge_menon_mail lodge_oduya_mail lodge_quayle_mail] },
             'old contacts show on the old accounts'
    end

    test 'the player\'s laptop mail app opens their own account' do
      account = mail['accounts'].find { |a| a['id'] == 'lodge_player' }
      assert account && account['spoofsFrom'] == true && account['mailbox'] == 'lodge_player', 'the account can spoof a sender'
      apps = hashes_where { |h| h['id'] == 'lodge_lap_mail' }
      assert apps.size == 1, 'one mail app'
      assert apps.first.dig('minigameData', 'accountIds') == ['lodge_player'], 'the app shows the player account only'
    end

    test 'no top-level trigger tries to grant an opener' do
      opens = Array(data['triggers']).select { |t| t['on'].to_s.match?(/:lodge_mythos_\w+_landed\z/) }
      assert opens.empty?, 'a trigger cannot grant a talk fact, so there is none'
    end

    test 'the guest who checks first has no Gwen choice' do
      story = Engine.root.join('scenarios/eh_lodge/ink/ded_l_quayle.ink').read
      assert !story.include?('Did Gwen mention me?'), 'no choice for the guest who sees through the mail'
    end

    test 'the four guests who can be persuaded each have the Gwen choice and its grant tag' do
      PERSUADED.each do |s|
        story = Engine.root.join("scenarios/eh_lodge/ink/ded_l_#{s}.ink").read
        assert story.include?('[Did Gwen mention me? #kind:ask]'), "#{s}: holds the choice"
        assert story.include?("#grant_fact:lodge_ask_ded_l_#{s}"), "#{s}: holds the grant tag"
        assert story.include?("VAR lodge_mythos_#{s}_landed = false"), "#{s}: reads the landed global"
      end
    end

    test 'an opener claimed the way a conversation does is held, where the story grants it' do
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                          scenario_data: JSON.parse(self.class.rendered))
      game.deal_topic_clues!(seed: 1, strict: true)
      PERSUADED.each do |s|
        npc = "ded_l_#{s}"
        game.player_state['encounteredNPCs'] = Array(game.player_state['encounteredNPCs']) | [npc]
        game.save!
        assert !game.topic_opener_held?(npc), "#{s}: not open before"
        res = game.claim_deduction_fact!('via' => 'npc', 'id' => npc, 'fact' => "lodge_ask_ded_l_#{s}")
        assert res[:body][:granted] == true, "#{s}: granted from the guest's own story"
        assert game.topic_opener_held?(npc), "#{s}: open after"
        assert game.send(:topic_ask_refusal, npc, 'talk') != 'no_opener', "#{s}: a question is not refused for an opener"
      end
    end

    test 'the refusal line is the guest\'s own, the same for the four' do
      lines = GUESTS.to_h { |s| [s, target(s)['factorStrings']] }
      lines.each { |s, f| assert f.is_a?(Hash) && f.keys == ['pretextRelevant'] && f['pretextRelevant'].keys == ['fail'], "#{s}: one reason line" }
      PERSUADED.each { |s| assert lines[s] == lines['menon'], "#{s}: the same line" }
      assert lines['quayle'] != lines['menon'], 'quayle names the checking habit'
    end

    test 'Mythos works on people, and every top-up adds 1400' do
      block = self.class.rendered[/"assistant"\s*:\s*\{[^{}]*\}/].to_s
      %w[name tokens tokensGlobal people].each do |key|
        assert block.scan(/"#{key}"\s*:/).size == 1, "assistant.#{key} is written once"
      end
      assert data.dig('networkView', 'assistant', 'people') == true, 'Mythos casts at people'
      assert data.dig('networkView', 'assistant', 'tokens') == 3200, 'the usual count'
      tops = hashes_where { |h| h.dig('onPickup', 'addGlobal', 'mythos_tokens') }
      assert tops.any?, 'there are top-ups'
      tops.each { |h| assert h.dig('onPickup', 'addGlobal', 'mythos_tokens') == 1400, "#{h['id']}: adds 1400" }
    end
  end
end
