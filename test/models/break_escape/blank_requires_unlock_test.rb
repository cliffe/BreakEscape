require 'test_helper'

module BreakEscape
  # A pin/password lock whose `requires` is blank must never validate, so a lock meant to be
  # opened only by a scripted unlock cannot be opened by a hand-made empty-attempt request.
  class BlankRequiresUnlockTest < ActiveSupport::TestCase
    BLANKS = [nil, '', '  '].freeze

    setup do
      rooms = {
        'hall' => {
          'type' => 'room_office', 'connections' => { 'north' => 'vault' },
          'npcs' => [{ 'id' => 'handler', 'npcType' => 'phone',
                       'eventMappings' => [{ 'eventPattern' => 'x', 'unlockDoor' => 'vault' }] }],
          'objects' => [{ 'id' => 'good_safe', 'type' => 'safe', 'locked' => true, 'lockType' => 'pin', 'requires' => '4821' },
                      { 'id' => 'open_blank_pin', 'type' => 'safe', 'locked' => false, 'lockType' => 'pin', 'requires' => '' },
                      { 'id' => 'nolocked_blank_pw', 'type' => 'safe', 'lockType' => 'password' }]
        },
        'open_door' => { 'type' => 'room_office', 'locked' => false, 'lockType' => 'pin', 'requires' => '' },
        'opened_door' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'pin', 'requires' => '' },
        'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'pin', 'requires' => nil },
        'pwroom' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'password', 'requires' => 'Sesame1' }
      }
      BLANKS.each_with_index do |blank, i|
        rooms['hall']['objects'] << { 'id' => "pin_obj#{i}", 'type' => 'safe', 'locked' => true, 'lockType' => 'pin', 'requires' => blank }
        rooms['hall']['objects'] << { 'id' => "pw_obj#{i}", 'type' => 'safe', 'locked' => true, 'lockType' => 'password', 'requires' => blank }
        rooms["door#{i}"] = { 'type' => 'room_office', 'locked' => true, 'lockType' => 'pin', 'requires' => blank }
        rooms["pwdoor#{i}"] = { 'type' => 'room_office', 'locked' => true, 'lockType' => 'password', 'requires' => blank }
      end
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: { 'startRoom' => 'hall', 'rooms' => rooms },
        player_state: { 'currentRoom' => 'hall', 'unlockedRooms' => %w[hall opened_door], 'inventory' => [], 'encounteredNPCs' => ['handler'] }
      )
    end

    test 'secret_matches? is false for a blank secret and true only for an exact match' do
      BLANKS.each do |blank|
        [nil, '', ' '].each { |attempt| assert_not Game.secret_matches?(blank, attempt) }
      end
      assert Game.secret_matches?('4821', '4821')
      assert Game.secret_matches?(4821, '4821')
      assert_not Game.secret_matches?('4821', '4822')
      assert_not Game.secret_matches?('4821', nil)
    end

    test 'blank requires refuses empty and nil attempts on doors' do
      BLANKS.each_index do |i|
        %w[pin password].each do |method|
          [nil, '', ' '].each do |attempt|
            assert_equal false, @game.validate_unlock('door', "door#{i}", attempt, 'pin'), "door#{i}"
            assert_equal false, @game.validate_unlock('door', "pwdoor#{i}", attempt, 'password'), "pwdoor#{i}"
            assert_equal false, @game.validate_unlock('door', 'vault', attempt, method)
          end
        end
      end
    end

    test 'blank requires refuses empty and nil attempts on objects' do
      BLANKS.each_index do |i|
        [nil, '', ' '].each do |attempt|
          assert_equal false, @game.validate_unlock('item', "pin_obj#{i}", attempt, 'pin'), "pin_obj#{i}"
          assert_equal false, @game.validate_unlock('item', "pw_obj#{i}", attempt, 'password'), "pw_obj#{i}"
        end
      end
    end

    test 'an object or door that is not locked opens despite a blank requires' do
      assert_equal true, @game.validate_unlock('item', 'open_blank_pin', '', 'pin')
      assert_equal true, @game.validate_unlock('item', 'nolocked_blank_pw', nil, 'password')
      assert_equal true, @game.validate_unlock('door', 'open_door', '', 'pin')
      assert_equal true, @game.validate_unlock('door', 'opened_door', '', 'pin')
    end

    test 'a locked object or door with blank requires is still refused' do
      assert_equal false, @game.validate_unlock('item', 'pin_obj0', '', 'pin')
      assert_equal false, @game.validate_unlock('door', 'vault', '', 'pin')
    end

    test 'correct value still opens and a wrong value is refused' do
      assert_equal true, @game.validate_unlock('item', 'good_safe', '4821', 'pin')
      assert_equal false, @game.validate_unlock('item', 'good_safe', '0000', 'pin')
      assert_equal false, @game.validate_unlock('item', 'good_safe', '', 'pin')
      assert_equal true, @game.validate_unlock('door', 'pwroom', 'Sesame1', 'password')
      assert_equal false, @game.validate_unlock('door', 'pwroom', 'sesame1', 'password')
    end

    test 'a scripted unlock_door through an NPC mapping still opens the blank-requires door' do
      assert_equal true, @game.validate_unlock('door', 'vault', 'handler', 'npc')
    end

    test 'unlock validation logs never contain a secret or an attempt' do
      io = StringIO.new
      old = Rails.logger
      Rails.logger = ActiveSupport::Logger.new(io)
      Rails.logger.level = Logger::DEBUG
      begin
        @game.validate_unlock('item', 'good_safe', 'ATTEMPT9', 'pin')
        @game.validate_unlock('door', 'pwroom', 'ATTEMPT9', 'password')
      ensure
        Rails.logger = old
      end
      assert_no_match(/4821|Sesame1|ATTEMPT9/, io.string)
    end
  end
end
