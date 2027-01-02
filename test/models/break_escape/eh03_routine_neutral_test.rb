# frozen_string_literal: true

require 'test_helper'
require 'set'
require 'digest'

# eh03_dead_reckoning office life: nobody's routine may hint who is guilty. The mission is rendered once, then dealt
# on an unsaved game for 120 seeds. For each NPC the routine fields, and for each object the use fields, hash the same
# in every deal, and no routine mapping's condition reads a global the deal changes, a role, or a member reveal.
#
# Rule for this file: never print a dealt value or any mission content. Failure messages are ids and field names only,
# so use `assert x, message` (assert_equal and friends print the values they compare).
module BreakEscape
  class Eh03RoutineNeutralTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh03_dead_reckoning/scenario.json.erb')
    SUSPECTS = %w[dev joan conor luis beatrix].freeze
    # The two who go online, in every game whoever is guilty: they keep to named rooms for it.
    ONLINE_SUSPECTS = %w[luis beatrix].freeze
    SEEDS = (1..120).to_a.freeze
    NPC_FIELDS = %w[needs needsRooms needsAvoidRooms needsKnownRooms needsHome needsMinHomeS needsDeferMin needsSpeed
                    habits phone socialUse onUse position interests seat chatter exchanges awayTiming menders
                    nonCombatant].freeze
    ROUTINE_MAPPING_KEYS = %w[needs walkIn walkOut patrolOverride bark].freeze
    OBJECT_FIELDS = %w[type affordance breakable offWhen capacity position takeable].freeze
    ROOM_FIELDS = %w[needsPrivateTo connections].freeze
    SCENARIO_FIELDS = %w[officePresets chatter needsDepartLimit].freeze
    SUSPECT_KEYS = %w[needs needsAvoidRooms needsHome needsMinHomeS position].freeze
    # Follows from where a person starts (those outside the mess are told it has tea), so it may differ between people.
    BY_STATION = %w[needsKnownRooms].freeze
    # A trait of the person, so it may differ between people; the deal test still holds it the same in every deal.
    BY_PERSON = %w[habits].freeze
    # A fixed trait of one named person, the same in every game whoever is guilty: Beatrix warns before she sits back
    # down, because she leaves the mess PC signed in when she gets up (S3). Nobody else carries it.
    ONE_PERSON = { 'awayTiming' => %w[beatrix] }.freeze
    # Never readable by a routine condition, whether or not a deal in these seeds happens to change it.
    FORBIDDEN_READS = /pq_\w+_revealed|pq_finale|\btc_\w+|deduction_|guilty|\brole/i

    def self.mission
      @mission ||= begin
        JSON.parse(ScenarioBinding.render(File.read(PATH)))
      rescue StandardError, ScriptError => e
        raise "eh03 does not render (#{e.class})" # the original message can quote the mission
      end
    end

    def fresh
      JSON.parse(JSON.generate(self.class.mission))
    end

    def npcs(data)
      data['rooms'].values.flat_map { |r| r['npcs'] || [] }.index_by { |n| n['id'] }
    end

    def routine_mappings(npc)
      (npc['eventMappings'] || []).select { |m| m.is_a?(Hash) && ROUTINE_MAPPING_KEYS.any? { |k| m.key?(k) } }
    end

    def digest(value)
      Digest::SHA256.hexdigest(JSON.generate(value))
    end

    # { "npc <id> <field>" => digest, ... }, so a difference names the person and the field and nothing else
    def routine_digests(data)
      out = {}
      SCENARIO_FIELDS.each { |f| out["mission #{f}"] = digest(data[f]) }
      data['rooms'].each do |room_id, room|
        ROOM_FIELDS.each { |f| out["room #{room_id} #{f}"] = digest(room[f]) }
        (room['npcs'] || []).each do |n|
          NPC_FIELDS.each { |f| out["npc #{n['id']} #{f}"] = digest(n[f]) }
          out["npc #{n['id']} room"] = digest(room_id)
          out["npc #{n['id']} routine eventMappings"] = digest(routine_mappings(n))
        end
        (room['objects'] || []).each_with_index do |o, i|
          name = o['id'] || "#{room_id}##{i}"
          OBJECT_FIELDS.each { |f| out["object #{name} #{f}"] = digest(o[f]) }
          out["object #{name} room"] = digest(room_id)
        end
      end
      out
    end

    def differences(base, other)
      (base.keys | other.keys).reject { |k| base[k] == other[k] }
    end

    # Ids of NPCs with a routine condition that reads one of the dealt globals or a forbidden name
    def telling_conditions(data, dealt_globals)
      npcs(data).values.select do |n|
        routine_mappings(n).any? do |m|
          condition = m['condition'].to_s
          condition.match?(FORBIDDEN_READS) || dealt_globals.any? { |g| condition.match?(/\b#{Regexp.escape(g)}\b/) }
        end
      end.map { |n| n['id'] }
    end

    # Whichever dealers the mission uses; at least one has to deal something
    def dealt(seed)
      game = Game.new(scenario_data: fresh)
      by_case = game.deal_deduction_case!(seed: seed)
      by_topic = game.deal_topic_clues!(seed: seed, strict: true)
      assert by_case || by_topic, "seed #{seed}: nothing was dealt"
      game.scenario_data
    end

    def all_deals
      @all_deals ||= SEEDS.map { |seed| [seed, dealt(seed)] }
    end

    def dealt_globals
      base = self.class.mission['globalVariables'] || {}
      all_deals.each_with_object(Set.new) do |(_, data), changed|
        (data['globalVariables'] || {}).each { |k, v| changed << k unless base.key?(k) && base[k] == v }
      end
    end

    test 'every routine field and object use field is the same in every deal' do
      base = routine_digests(self.class.mission)
      assert all_deals.map { |_, data| digest(data) }.uniq.size > 10, 'the seeds give too few different deals to prove anything'
      all_deals.each do |seed, data|
        diff = differences(base, routine_digests(data))
        assert diff.empty?, "seed #{seed}: differs between deals: #{diff.first(12).join(', ')}"
      end
    end

    test 'no routine condition reads a dealt global, a role, a member reveal or the finale' do
      telling = telling_conditions(self.class.mission, dealt_globals)
      assert telling.empty?, "a routine condition reads something dealt: #{telling.join(', ')}"
    end

    test 'the five suspects carry the same routine keys' do
      people = npcs(self.class.mission)
      SUSPECTS.each do |id|
        missing = SUSPECT_KEYS.reject { |k| people[id]&.key?(k) }
        assert missing.empty?, "#{id} lacks #{missing.join(', ')}"
      end
      roomed = SUSPECTS.select { |id| people[id].key?('needsRooms') }
      assert roomed.sort == ONLINE_SUSPECTS.sort, "needsRooms is carried by #{roomed.join(', ')}"
      ONE_PERSON.each do |field, who|
        carriers = SUSPECTS.select { |id| people[id].key?(field) }
        assert carriers.sort == who.sort, "#{field} is carried by #{carriers.join(', ')}"
      end
      keys = SUSPECTS.map { |id| (people[id].keys & (NPC_FIELDS - BY_STATION - BY_PERSON - ONE_PERSON.keys - %w[needsRooms])).sort }
      odd = SUSPECTS.zip(keys).reject { |_, k| k == keys.first }
      assert odd.empty?, "routine keys differ from #{SUSPECTS.first}'s: " +
                         odd.map { |id, k| "#{id} (#{((k - keys.first) | (keys.first - k)).join(', ')})" }.join(', ')
    end

    test 'the checks above can fail: a tampered copy is caught' do
      data = fresh
      npcs(data)['joan']['needsMinHomeS'] = 31
      assert differences(routine_digests(self.class.mission), routine_digests(data)) == ['npc joan needsMinHomeS'],
             'a changed routine field goes unnoticed'
      row = routine_mappings(npcs(data)['conor']).first
      row['condition'] = "#{row['condition']} && globalVars.test_dealt === true"
      assert telling_conditions(data, Set['test_dealt']).include?('conor'), 'a condition reading a dealt global goes unnoticed'
    end
  end
end
