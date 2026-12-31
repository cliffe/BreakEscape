# frozen_string_literal: true

require 'test_helper'
require 'set'
require 'digest'

# EH1 office life (PLAN.md section 6, "never a tell"): nobody's evening routine depends on the deal. The lodge is
# rendered once, then dealt on an unsaved game for many seeds (deal_deduction_case!, which leaves the lodge alone,
# then deal_topic_clues!, the lodge's own dealer). For each NPC the routine fields, and for each object the use
# fields, hash the same in every deal. No routine mapping's condition reads a global the deal changes; the five
# suspects carry the same routine keys; need rates sit inside PLAN section 1's values.
#
# Rule for this file: no dealt value or guilty member is printed or put in a failure message (ids and field names
# only). Renders only the lodge, never another mission.
module BreakEscape
  class EhLodgeRoutineNeutralTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    SUSPECTS = %w[ded_l_quayle ded_l_menon ded_l_oduya ded_l_wrona ded_l_hargreaves].freeze
    SEEDS = (1..120).to_a.freeze
    NPC_FIELDS = %w[needs needsRooms needsKnownRooms needsHome needsMinHomeS needsDeferMin habits phone socialUse onUse position interests
                    seat chatter exchanges awayTiming menders].freeze
    ROUTINE_MAPPING_KEYS = %w[needs walkIn walkOut patrolOverride bark].freeze
    OBJECT_FIELDS = %w[affordance breakable offWhen capacity position].freeze
    # The keys every suspect must carry. needsKnownRooms, seat, chatter, exchanges and menders are per person (a room
    # someone knows without seeing it), so they may differ; their values are still checked deal by deal above.
    SUSPECT_KEYS = %w[needs needsRooms needsHome needsMinHomeS position interests awayTiming].freeze

    def self.lodge_data
      @lodge_data ||= JSON.parse(ScenarioBinding.render(File.read(PATH)))
    end

    def fresh
      JSON.parse(JSON.generate(self.class.lodge_data))
    end

    def routine_mappings(npc)
      (npc['eventMappings'] || []).select { |m| m.is_a?(Hash) && ROUTINE_MAPPING_KEYS.any? { |k| m.key?(k) } }
    end

    # { "npc:<id>" => digest, "object:<id>" => digest }
    def routine_digests(data)
      out = {}
      (data['rooms'] || {}).each do |room_id, room|
        (room['npcs'] || []).each do |n|
          fields = n.slice(*NPC_FIELDS).merge('room' => room_id, 'mappings' => routine_mappings(n))
          out["npc:#{n['id']}"] = Digest::SHA256.hexdigest(JSON.generate(fields))
        end
        (room['objects'] || []).each do |o|
          next unless o['id']

          out["object:#{o['id']}"] = Digest::SHA256.hexdigest(JSON.generate(o.slice(*OBJECT_FIELDS).merge('room' => room_id)))
        end
      end
      out
    end

    def dealt(seed)
      game = Game.new(scenario_data: fresh)
      assert_nil game.deal_deduction_case!(seed: seed), 'the lodge is dealt by topic clues, not roleSets'
      refute_nil game.deal_topic_clues!(seed: seed, strict: true), "seed #{seed} deals"
      game.scenario_data
    end

    test 'every routine field and object use field hashes the same in every deal' do
      base = routine_digests(self.class.lodge_data)
      changed_globals = Set.new
      base_globals = self.class.lodge_data['globalVariables'] || {}
      deal_ids = Set.new
      SEEDS.each do |seed|
        data = dealt(seed)
        deal_ids << Digest::SHA256.hexdigest(JSON.generate(data.dig('social', 'deduction', 'topicClues', 'dealt')))
        digests = routine_digests(data)
        assert_equal base.keys.sort, digests.keys.sort, "seed #{seed}: the same NPCs and objects"
        diff = base.keys.reject { |k| base[k] == digests[k] }
        assert_empty diff, "seed #{seed}: routine fields differ for #{diff.join(', ')}"
        # needsDepartLimit holds people at their posts by timing alone; the deal never changes it
        assert_equal self.class.lodge_data['needsDepartLimit'], data['needsDepartLimit'], "seed #{seed}: needsDepartLimit differs"
        # Only the five suspects can be dealt the role; nobody else ever is. The message names nobody.
        guilty = Array(data.dig('social', 'deduction', 'topicClues', 'dealt', 'guilty'))
        refute_empty guilty, "seed #{seed}: the deal gives the role to someone"
        assert_empty guilty - SUSPECTS, "seed #{seed}: someone outside the five suspects was dealt the role"
        (data['globalVariables'] || {}).each { |k, v| changed_globals << k unless base_globals.key?(k) && base_globals[k] == v }
      end
      assert_operator deal_ids.size, :>, 10, 'the seeds give many different deals'

      self.class.lodge_data['rooms'].each_value do |room|
        (room['npcs'] || []).each do |n|
          routine_mappings(n).each do |m|
            named = changed_globals.select { |g| m['condition'].to_s.include?(g) }
            assert_empty named, "#{n['id']}: a routine mapping's condition reads a dealt global"
          end
        end
      end
    end

    # The list above must be the case's own suspect list, so a suspect added later is never skipped. Names nobody.
    test 'the suspects here are the case\'s deduction suspects' do
      listed = Array(self.class.lodge_data.dig('social', 'deduction', 'suspects')).grep(String).uniq
      assert listed.sort == SUSPECTS.sort, 'the hard-coded suspect list differs from social.deduction.suspects'
    end

    test 'no routine mapping condition reads a member reveal' do
      self.class.lodge_data['rooms'].each_value do |room|
        (room['npcs'] || []).each do |n|
          routine_mappings(n).each do |m|
            refute_match(/pq_\w+_revealed/, m['condition'].to_s, "#{n['id']}: routine mapping condition")
          end
        end
      end
    end

    test 'the five suspects carry the same routine keys, and need rates sit inside PLAN section 1' do
      npcs = self.class.lodge_data['rooms'].values.flat_map { |r| r['npcs'] || [] }.index_by { |n| n['id'] }
      SUSPECTS.each do |id|
        missing = SUSPECT_KEYS - npcs.fetch(id).keys
        assert_empty missing, "#{id} lacks routine fields #{missing.join(', ')}"
      end
      npcs.each_value do |n|
        next unless n['needs'].is_a?(Hash)

        n['needs'].each do |need, v|
          next unless v.is_a?(Hash) && v['decayPerMin']

          assert_includes 3..20, v['decayPerMin'], "#{n['id']} #{need} decayPerMin"
          assert_includes 35..45, v['urgentAt'], "#{n['id']} #{need} urgentAt"
          assert_includes [0, 12], v['jitterPct'], "#{n['id']} #{need} jitterPct"
        end
        first = n['needs'].values.first
        # Everybody with needs: the first need starts at the same level in every seed
        assert_equal 0, first['jitterPct'], 'an NPC\'s first need has jitterPct 0' if first.is_a?(Hash)
      end
    end

    # The condition this file holds: all five suspects are treated exactly alike. The same rules and the same limits
    # apply to each of them, nothing in anyone's routine is keyed to the role the deal hands out (the deal test above),
    # and nobody outside the five can be dealt that role (also above). Failure messages name nobody.
    test 'the five suspects share one rule set: the same social media rates, home hold and away timing' do
      npcs = self.class.lodge_data['rooms'].values.flat_map { |r| r['npcs'] || [] }.index_by { |n| n['id'] }
      five = SUSPECTS.map { |id| npcs.fetch(id) }
      assert_equal 1, five.map { |n| n.dig('needs', 'social_media')&.slice('decayPerMin', 'urgentAt', 'jitterPct') }.uniq.size,
                   'the five suspects have the same social media rates'
      assert_equal 1, five.map { |n| n['needsMinHomeS'] }.uniq.size, 'the five suspects have the same home hold'
      assert_equal 1, five.map { |n| n['awayTiming'] }.uniq.size, 'the five suspects have the same away timing'
    end
  end
end
