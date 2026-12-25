require 'test_helper'

module BreakEscape
  # ignoreCaseAndSpaces: an opt-in on password locks (rooms and objects). Off, or on any other
  # lock, the answer stays exact.
  class LoosePasswordLockTest < ActiveSupport::TestCase
    ANSWER = 'Meet At Dawn'.freeze
    VARIANTS = ['meet at dawn', 'MEETATDAWN', ' Meet  At Dawn ', "meet\u00A0at\tdawn"].freeze
    WRONG = ['meet at dusk', 'meet at daw', 'meet-at-dawn', 'dawn', '', ' ', nil, "meet at dawn\xFF", %w[meet at dawn]].freeze

    def lock(extra = {})
      { 'locked' => true, 'lockType' => 'password', 'requires' => ANSWER }.merge(extra)
    end

    setup do
      on = { 'ignoreCaseAndSpaces' => true }
      locks = {
        'loose' => lock(on), 'exact' => lock, 'off' => lock('ignoreCaseAndSpaces' => false),
        'stringy' => lock('ignoreCaseAndSpaces' => 'true'), 'pin' => lock(on.merge('lockType' => 'pin')),
        'blank' => lock(on.merge('requires' => ' '))
      }
      rooms = locks.to_h { |id, l| ["door_#{id}", { 'type' => 'room_office' }.merge(l)] }
      rooms['hall'] = { 'type' => 'room_office', 'connections' => { 'north' => rooms.keys },
                        'objects' => locks.map { |id, l| { 'id' => "box_#{id}", 'type' => 'safe', 'name' => 'Box' }.merge(l) } }
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario_data: { 'startRoom' => 'hall', 'rooms' => rooms },
        player_state: { 'currentRoom' => 'hall', 'unlockedRooms' => %w[hall], 'inventory' => [], 'encounteredNPCs' => [] }
      )
    end

    def opens?(id, attempt, method = 'password')
      results = [@game.validate_unlock('door', "door_#{id}", attempt, method), @game.validate_unlock('item', "box_#{id}", attempt, method)]
      assert_equal 1, results.uniq.size, "door and object differ for #{id} #{attempt.inspect}"
      results.first
    end

    test 'a lock with the setting opens whatever the capitals and spaces' do
      [ANSWER, *VARIANTS].each { |a| assert_equal true, opens?('loose', a), a.inspect }
    end

    test 'a lock with the setting still refuses a wrong answer' do
      WRONG.each { |a| assert_equal false, opens?('loose', a), a.inspect }
    end

    test 'a lock without the setting, or with anything but true, stays exact' do
      %w[exact off stringy].each do |id|
        assert_equal true, opens?(id, ANSWER)
        (VARIANTS + WRONG).each { |a| assert_equal false, opens?(id, a), "#{id} #{a.inspect}" }
      end
    end

    test 'a PIN lock ignores the setting' do
      assert_equal true, opens?('pin', ANSWER, 'pin')
      VARIANTS.each { |a| assert_equal false, opens?('pin', a, 'pin') }
    end

    test 'a blank password never opens, with the setting or not' do
      [nil, '', ' ', "\u00A0"].each { |a| assert_equal false, opens?('blank', a) }
    end

    test 'an answer that is only odd white space never opens' do
      assert_not Game.secret_matches?("\u00A0", ' ', loose: true)
      assert_not Game.secret_matches?("\u00A0", nil, loose: true)
    end

    test 'the setting never sends the answer to the page' do
      [@game.filtered_scenario_for_bootstrap, @game.filtered_room_data('hall')].each do |payload|
        json = payload.to_json
        assert_no_match(/meet\s*at\s*dawn/i, json)
        assert_no_match(/"requires"/, json)
      end
    end

    test 'a secret that opens the lock through the setting counts as an answer' do
      loose = { 'rooms' => { 'a' => lock('ignoreCaseAndSpaces' => true) } }
      exact = { 'rooms' => { 'a' => lock } }
      door = { 'rooms' => { 'a' => lock('ignoreCaseAndSpaces' => true), 'b' => { 'connections' => { 'north' => 'a' }, 'doors' => [{ 'connectedRoom' => 'a', 'direction' => 'north' }] } } }
      %i[lock_answer_keys hard_access_values].each do |set|
        [loose, door].each { |data| assert CaptureModel.lock_answer?(CaptureModel.public_send(set, data), 'meetatdawn') }
        assert_not CaptureModel.lock_answer?(CaptureModel.public_send(set, loose), 'meet at dusk')
        assert_not CaptureModel.lock_answer?(CaptureModel.public_send(set, exact), 'meetatdawn')
        assert CaptureModel.lock_answer?(CaptureModel.public_send(set, exact), ANSWER)
      end
    end
  end
end
