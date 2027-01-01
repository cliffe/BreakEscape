# frozen_string_literal: true

require 'test_helper'
require 'set'

# EH start screens, step 5: what The Hacker's PIN cracker reaches in the lodge. For each of 120 deals (seeds as in
# lodge_deals_test.rb), what sits behind each PIN lock (directly, and behind locks opened by keys or cards found
# there), and how much of the proof the PIN locks alone give: the clue cells whose routes run through a PIN lock,
# and how many members those cells (plus the opening cell) settle.
#
# Rule for this file: no code, PIN, guilty member or dealt value is printed or put in a failure message. Only lock
# ids, object ids, item names and counts. Run with LODGE_PIN_STUDY=1 to print the summary.
module BreakEscape
  class LodgePinCrackerStudyTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    SUSPECTS = %w[ded_l_quayle ded_l_menon ded_l_oduya ded_l_wrona ded_l_hargreaves].freeze
    SEEDS = (1..120).to_a.freeze
    PIN_LOCKS = %w[lodge_key_safe lodge_av_cupboard lodge_till wrona_tablet lodge_oduya_phone lodge_hargreaves_phone
                   lodge_robing_chest].freeze

    def self.lodge_data
      @lodge_data ||= JSON.parse(ScenarioBinding.render(File.read(PATH)))
    end

    def dealt(seed)
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                      scenario_data: JSON.parse(JSON.generate(self.class.lodge_data)))
      game.deal_topic_clues!(seed: seed, strict: true)
      game.scenario_data
    end

    # { id => { room:, npc:, chain: [outermost .. itself] } }, rooms, room objects and NPC-held items.
    def places(sc)
      out = {}
      walk = lambda do |o, room, chain, npc|
        next unless o.is_a?(Hash)

        out[o['id']] ||= { room: room, npc: npc, chain: chain + [o] } if o['id']
        Array(o['contents']).each { |c| walk.call(c, room, chain + [o], npc) }
        Array(o['itemsHeld']).each { |c| walk.call(c, room, chain + [o], npc) } if npc.nil? && o['itemsHeld']
      end
      sc['rooms'].each do |rid, r|
        Array(r['objects']).each { |o| walk.call(o, rid, [], nil) }
        Array(r['npcs']).each { |n| Array(n['itemsHeld']).each { |i| walk.call(i, rid, [], n['id']) } }
      end
      out
    end

    def lock_nodes(sc, pl)
      rooms = sc['rooms'].select { |_, r| r['locked'] == true }.to_h { |rid, r| [rid, r.merge('id' => rid)] }
      objs = pl.values.map { |p| p[:chain].last }.select { |o| o['locked'] == true }.to_h { |o| [o['id'], o] }
      rooms.merge(objs)
    end

    # The keys and cards held inside a container (any depth) and the locks they open, one hop.
    def unlocked_by_contents(lock_id, pl, locks)
      inside = pl.values.select { |p| p[:chain][0...-1].any? { |n| n['id'] == lock_id } }.map { |p| p[:chain].last }
      opened = Set.new
      inside.each do |item|
        locks.each do |lid, node|
          next if PIN_LOCKS.include?(lid)

          case node['lockType']
          when 'key' then opened << lid if item['type'] == 'key' && item['opens_lock'].to_s == node['requires'].to_s && !item['opens_lock'].to_s.empty?
          when 'rfid' then opened << lid if item['card_id'] && item['card_id'] == node['requires']
          end
        end
      end
      [inside, opened]
    end

    def behind?(route, pl, lock_ids)
      return false unless route['via'] == 'object'

      p = pl[route['id']]
      return false unless p

      p[:chain].any? { |n| lock_ids.include?(n['id']) } || lock_ids.include?(p[:room])
    end

    test 'PIN cracker study: what each PIN lock holds over 120 deals, and how much proof the PIN locks alone give' do
      tc = self.class.lodge_data.dig('social', 'deduction', 'topicClues')
      per_lock = PIN_LOCKS.to_h { |l| [l, { items: Set.new, opens: Set.new, cells: Hash.new(0), deals_with_cells: 0 }] }
      totals = []
      settled_counts = []
      settled_direct = []
      cells_total = nil
      SEEDS.each do |seed|
        sc = dealt(seed)
        pl = places(sc)
        locks = lock_nodes(sc, pl)
        PIN_LOCKS.each { |l| assert locks.key?(l), "#{l} is a locked node in the lodge" }
        facts = sc.dig('social', 'intelFacts')
        cells = SUSPECTS.flat_map { |s| TopicClues::TOPICS.flat_map { |t| (0...tc.dig('tiles', t)).map { |i| "tc_#{s}_#{t}_#{i}" } } }
        cells_total ||= cells.size
        all_ids = Set.new(PIN_LOCKS)
        direct_ids = Set.new(PIN_LOCKS)
        PIN_LOCKS.each do |l|
          inside, opened = unlocked_by_contents(l, pl, locks)
          per_lock[l][:items].merge(inside.map { |i| "#{i['id']} (#{i['name'].to_s.gsub(/\d/, '#')})" })
          per_lock[l][:opens].merge(opened)
          all_ids.merge(opened)
          got = cells.select { |c| Array(facts.dig(c, 'deduction', 'routes')).any? { |r| behind?(r, pl, Set[l] | opened) } }
          got.each { |c| per_lock[l][:cells][c.split('_')[4]] += 1 }
          per_lock[l][:deals_with_cells] += 1 if got.any?
        end
        via_pin = cells.select { |c| Array(facts.dig(c, 'deduction', 'routes')).any? { |r| behind?(r, pl, all_ids) } }
        direct = cells.select { |c| Array(facts.dig(c, 'deduction', 'routes')).any? { |r| behind?(r, pl, direct_ids) } }
        totals << via_pin.size
        opening = tc.dig('opening', 'cell')
        deal = TopicClues.dealt(sc)
        m = TopicClues.model(sc)
        all = TopicClues.dealt_facts(m, deal['tiles'])
        [[via_pin, settled_counts], [direct, settled_direct]].each do |held, sink|
          have = (held + [opening]).compact.uniq
          evals = DeductionEval.evaluate_all(have, m.ded, all)
          sink << SUSPECTS.count { |s| [DeductionEval::GUILTY, DeductionEval::CLEAR].include?(evals[s]['status']) }
        end
      end
      assert_equal SEEDS.size, totals.size
      assert (settled_counts + settled_direct).all?(&:zero?), 'PIN locks alone must settle no member'
      next unless ENV['LODGE_PIN_STUDY'] == '1'

      dist = ->(a) { "min #{a.min}, median #{a.sort[a.size / 2]}, max #{a.max}" }
      puts "\nPIN cracker study, #{SEEDS.size} deals, #{cells_total} clue cells per deal"
      PIN_LOCKS.each do |l|
        e = per_lock[l]
        puts "#{l}: holds #{e[:items].to_a.sort.join('; ').then { |s| s.empty? ? 'nothing with an id' : s }}"
        puts "  its keys/cards open: #{e[:opens].to_a.sort.join(', ').then { |s| s.empty? ? 'nothing' : s }}"
        puts "  clue cells behind it (incl. those locks), summed over deals by topic: #{e[:cells].sort.to_h}; deals with any: #{e[:deals_with_cells]}"
      end
      puts "cells through any PIN lock (incl. one hop of keys): #{dist.call(totals)}"
      puts "members settled by PIN locks alone + opening cell: one hop #{dist.call(settled_counts)}; direct only #{dist.call(settled_direct)}"
      puts "deals where one hop settles everyone: #{settled_counts.count(SUSPECTS.size)}; where it settles anyone: #{settled_counts.count(&:positive?)}"
    end
  end
end
