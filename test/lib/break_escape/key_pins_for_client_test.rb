# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'

# BreakEscape::KeyPinsForClient: a cutless key takes the pins of the lock it opens, a key that
# opens nothing gets pins that fit no lock, and a pin-less key lock and its key share seeded pins.
module BreakEscape
  class KeyPinsForClientTest < ActiveSupport::TestCase
    K = KeyPinsForClient
    PINS_A = [30, 40, 50, 35].freeze
    PINS_B = [55, 28, 44, 60].freeze

    def scenario(extra_objects = [])
      { 'rooms' => { 'hall' => { 'objects' => [
        { 'id' => 'case_a', 'lockType' => 'key', 'requires' => 'lock_a', 'keyPins' => PINS_A.dup },
        { 'id' => 'case_b', 'lockType' => 'key', 'requires' => 'lock_b', 'keyPins' => PINS_B.dup }
      ] + extra_objects } } }
    end

    def index_for(data, game_id = 1)
      K.lock_pins_index(data, game_id)
    end

    test 'a cutless key gets the pins of the lock it opens' do
      key = { 'type' => 'key', 'opens_lock' => 'lock_a' }
      K.apply!(key, index_for(scenario), 1)
      assert_equal PINS_A, key['keyPins']
      assert_not key.key?('noFit')
    end

    test 'matching on id alone works, as has_key_in_inventory? does' do
      key = { 'type' => 'key', 'id' => 'lock_b' }
      K.apply!(key, index_for(scenario), 1)
      assert_equal PINS_B, key['keyPins']
    end

    test 'a key wrapped in scenarioData is matched through the wrapper' do
      item = { 'type' => 'key', 'scenarioData' => { 'type' => 'key', 'opens_lock' => 'lock_b' } }
      K.apply!(item, index_for(scenario), 1)
      assert_equal PINS_B, item['scenarioData']['keyPins']
    end

    test 'a key that matches nothing gets seeded pins of its own that equal no lock' do
      key = { 'type' => 'key', 'id' => 'decoy' }
      index = index_for(scenario)
      K.apply!(key, index, 1)
      assert_not key.key?('noFit')
      assert_equal 4, key['keyPins'].length
      assert(key['keyPins'].all? { |p| p.between?(25, 65) })
      assert_not_includes index.values.flatten(1), key['keyPins']
      again = { 'type' => 'key', 'id' => 'decoy' }
      K.apply!(again, index, 1)
      assert_equal key['keyPins'], again['keyPins'], 'stable for the game'
    end

    test 'a decoy whose seed would equal a lock is re-seeded with a counter' do
      first = K.seeded_pins(1, 'nofit:decoy')
      data = scenario([{ 'id' => 'case_x', 'lockType' => 'key', 'requires' => 'lock_x', 'keyPins' => first.dup }])
      key = { 'type' => 'key', 'id' => 'decoy' }
      K.apply!(key, index_for(data), 1)
      assert_not_equal first, key['keyPins']
      assert_equal K.seeded_pins(1, 'nofit:decoy:1'), key['keyPins']
    end

    test 'seeds are keyed on the app secret, not just the game id and reference' do
      plain = Digest::SHA256.digest('1:ref').bytes.first(4).map { |b| 25 + (b % 41) }
      assert_not_equal plain, K.seeded_pins(1, 'ref')
    end

    test 'a wrapper with opens_lock on the outer hash gives the inner scenarioData the same pins' do
      item = { 'type' => 'key', 'opens_lock' => 'lock_b', 'scenarioData' => { 'type' => 'key', 'name' => 'Spare' } }
      K.apply!(item, index_for(scenario), 1)
      assert_equal PINS_B, item['keyPins']
      assert_equal PINS_B, item['scenarioData']['keyPins']
    end

    test 'a pin-less lock takes the authored pins of its key' do
      data = scenario([{ 'id' => 'box', 'lockType' => 'key', 'requires' => 'box_key' },
                       { 'id' => 'k', 'type' => 'key', 'opens_lock' => 'box_key', 'keyPins' => [44, 33, 55, 29] }])
      lock = data['rooms']['hall']['objects'].find { |o| o['id'] == 'box' }.deep_dup
      key = { 'type' => 'key', 'opens_lock' => 'box_key' }
      K.apply!([lock, key], index_for(data), 1)
      assert_equal [44, 33, 55, 29], lock['keyPins']
      assert_equal [44, 33, 55, 29], key['keyPins']
    end

    test 'a pin-less lock with array requires: a key for any of its references fits' do
      data = scenario([{ 'id' => 'box', 'lockType' => 'key', 'requires' => %w[ref_one ref_two] }])
      lock = data['rooms']['hall']['objects'].last.deep_dup
      keys = %w[ref_one ref_two].map { |r| { 'type' => 'key', 'opens_lock' => r } }
      K.apply!([lock, *keys], index_for(data), 1)
      assert_equal lock['keyPins'], keys[0]['keyPins']
      assert_equal lock['keyPins'], keys[1]['keyPins']
    end

    test 'a client-forged key is never matched to a lock, so it cannot confirm a reference' do
      key = { 'type' => 'key', 'id' => 'lock_a', 'clientAdded' => true }
      K.apply!(key, index_for(scenario), 1)
      assert_not_equal PINS_A, key['keyPins']
      assert_equal 4, key['keyPins'].length
    end

    test 'authored pins or cuts are never overwritten' do
      pinned = { 'type' => 'key', 'opens_lock' => 'lock_a', 'keyPins' => PINS_B.dup }
      cut = { 'type' => 'key', 'opens_lock' => 'lock_a', 'cuts' => [1, 2, 3, 4] }
      wrapped = { 'type' => 'key', 'scenarioData' => { 'type' => 'key', 'opens_lock' => 'lock_a', 'keyPins' => PINS_B.dup } }
      [pinned, cut, wrapped].each { |k| K.apply!(k, index_for(scenario), 1) }
      assert_equal PINS_B, pinned['keyPins']
      assert_not cut.key?('keyPins')
      assert_not cut.key?('noFit')
      assert_not wrapped.key?('noFit')
      assert_equal PINS_B, wrapped['scenarioData']['keyPins']
    end

    test 'an authored lock keeps its pins' do
      data = scenario
      copy = data.deep_dup
      K.apply!(copy, index_for(data), 1)
      assert_equal data, copy
    end

    test 'a pin-less lock and its key share seeded pins, stable per game and different between games' do
      data = scenario([{ 'id' => 'box', 'lockType' => 'key', 'requires' => 'box_key' }])
      lock_and_key = lambda do |game_id|
        copy = [data['rooms']['hall']['objects'].last.deep_dup, { 'type' => 'key', 'opens_lock' => 'box_key' }]
        K.apply!(copy, index_for(data, game_id), game_id)
        copy
      end
      lock, key = lock_and_key.call(7)
      assert_equal 4, lock['keyPins'].length
      assert(lock['keyPins'].all? { |p| p.between?(25, 65) })
      assert_equal lock['keyPins'], key['keyPins']
      assert_equal lock_and_key.call(7).first['keyPins'], lock['keyPins']
      assert_not_equal lock['keyPins'], lock_and_key.call(8).first['keyPins']
    end

    test 'the scenario itself is never changed by building or applying the index' do
      data = scenario([{ 'id' => 'box', 'lockType' => 'key', 'requires' => 'box_key' }])
      before = data.deep_dup
      K.apply!(data.deep_dup, index_for(data), 1)
      assert_equal before, data
    end

    test 'a key ring entry is handled in allKeys' do
      ring = { 'type' => 'key_ring', 'allKeys' => [{ 'opens_lock' => 'lock_a', 'type' => 'key' }, { 'id' => 'nothing', 'type' => 'key' }] }
      K.apply!(ring, index_for(scenario), 1)
      assert_equal PINS_A, ring['allKeys'][0]['keyPins']
      assert_equal 4, ring['allKeys'][1]['keyPins'].length
      assert_not_includes index_for(scenario).values.flatten(1), ring['allKeys'][1]['keyPins']
    end

    test 'keys in nested contents and NPC itemsHeld are reached' do
      data = scenario
      payload = { 'objects' => [{ 'contents' => [{ 'type' => 'key', 'opens_lock' => 'lock_a' }] }],
                  'npcs' => [{ 'itemsHeld' => [{ 'type' => 'key', 'opens_lock' => 'lock_b' }] }] }
      K.apply!(payload, index_for(data), 1)
      assert_equal PINS_A, payload['objects'][0]['contents'][0]['keyPins']
      assert_equal PINS_B, payload['npcs'][0]['itemsHeld'][0]['keyPins']
    end

    test 'locks that share a reference with different pins give the key the first set' do
      data = scenario([{ 'id' => 'case_c', 'lockType' => 'key', 'requires' => 'lock_a', 'keyPins' => PINS_B.dup }])
      assert_equal [PINS_A, PINS_B], index_for(data)['lock_a']
    end

    test 'a pin-less lock whose keys have differing authored pins is seeded, not given the first' do
      data = scenario([{ 'id' => 'box', 'lockType' => 'key', 'requires' => %w[r_one r_two] },
                       { 'id' => 'k1', 'type' => 'key', 'opens_lock' => 'r_one', 'keyPins' => [44, 33, 55, 29] },
                       { 'id' => 'k2', 'type' => 'key', 'opens_lock' => 'r_two', 'keyPins' => [31, 52, 27, 61] }])
      lock = data['rooms']['hall']['objects'].find { |o| o['id'] == 'box' }.deep_dup
      K.apply!(lock, index_for(data), 1)
      assert_equal K.seeded_pins(1, 'r_one|r_two'), lock['keyPins']
    end

    test 'a pin-less lock whose keys agree takes their pins' do
      data = scenario([{ 'id' => 'box', 'lockType' => 'key', 'requires' => %w[r_one r_two] },
                       { 'id' => 'k1', 'type' => 'key', 'opens_lock' => 'r_one', 'keyPins' => [44, 33, 55, 29] },
                       { 'id' => 'k2', 'type' => 'key', 'opens_lock' => 'r_two', 'keyPins' => [44, 33, 55, 29] }])
      lock = data['rooms']['hall']['objects'].find { |o| o['id'] == 'box' }.deep_dup
      K.apply!(lock, index_for(data), 1)
      assert_equal [44, 33, 55, 29], lock['keyPins']
    end

    test 'a pin-less lock mixing an authored ref and an open ref agrees with the key for the open ref' do
      data = scenario([{ 'id' => 'box', 'lockType' => 'key', 'requires' => %w[lock_a open_ref] }])
      lock = data['rooms']['hall']['objects'].find { |o| o['id'] == 'box' }.deep_dup
      key = { 'type' => 'key', 'opens_lock' => 'open_ref' }
      K.apply!([lock, key], index_for(data), 1)
      assert_equal lock['keyPins'], key['keyPins']
    end

    test 'a missing secret_key_base falls back instead of raising' do
      expected = nil
      Rails.application.stub(:secret_key_base, -> { raise 'no secret' }) do
        expected = K.seeded_pins(1, 'ref')
      end
      assert_equal 4, expected.length
      Rails.application.stub(:secret_key_base, nil) do
        assert_equal expected, K.seeded_pins(1, 'ref')
      end
    end

    test 'outer-only cuts or pins are copied down to a bare inner scenarioData' do
      item = { 'type' => 'key', 'cuts' => [10, 20, 30, 15], 'scenarioData' => { 'type' => 'key', 'name' => 'Spare' } }
      K.apply!(item, index_for(scenario), 1)
      assert_equal [10, 20, 30, 15], item['scenarioData']['cuts']
      assert_not item.key?('keyPins')
      assert_not item['scenarioData'].key?('keyPins')
    end
  end
end
