# frozen_string_literal: true

require 'test_helper'

# BreakEscape::KeyPinsForClient: a cutless key takes the pins of the lock it opens, a key that
# opens nothing is noFit, and a pin-less key lock and its key share seeded pins.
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

    test 'a key that matches nothing is marked noFit and gets no pins' do
      key = { 'type' => 'key', 'id' => 'decoy' }
      K.apply!(key, index_for(scenario), 1)
      assert_equal true, key['noFit']
      assert_not key.key?('keyPins')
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
      assert_equal true, ring['allKeys'][1]['noFit']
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
  end
end
