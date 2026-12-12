require 'test_helper'

# BreakEscape.configuration.can_play_game: the host narrows who may still play an existing game
# (Hacktivity: an unreleased mission whose playtest access has ended). Every public predicate on
# GamePolicy is checked, so a predicate added later that skips show? fails here.
module BreakEscape
  class GamePolicyCanPlayGameTest < ActiveSupport::TestCase
    PREDICATES = GamePolicy.public_instance_methods(false).grep(/\?\z/).sort.freeze
    OWNER_ONLY = %i[new_session?].freeze

    setup do
      @saved = BreakEscape.configuration.can_play_game
      @owner = break_escape_demo_users(:test_user)
      @other = break_escape_demo_users(:other_user)
      @admin = DemoUser.create!(handle: 'cpg_admin', role: 'admin')
      # DemoUser has no org_id, so an account manager manages every player (managing_account_manager?)
      @manager = DemoUser.create!(handle: 'cpg_manager', role: 'account_manager')
      @game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @owner,
                           scenario_data: { 'startRoom' => 'lobby', 'rooms' => {} },
                           player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'] })
      @calls = []
    end

    teardown do
      BreakEscape.configuration.can_play_game = @saved
    end

    def hook(answer)
      BreakEscape.configuration.can_play_game = lambda do |user, game|
        @calls << [user, game]
        answer
      end
    end

    def allowed(user)
      policy = GamePolicy.new(user, @game)
      PREDICATES.select { |p| policy.public_send(p) }
    end

    # What the engine's own rule allows each role (the hook can only narrow it)
    def engine_rule(role)
      case role
      when :owner then PREDICATES
      when :admin, :manager then PREDICATES - OWNER_ONLY
      else []
      end
    end

    def users
      { owner: @owner, admin: @admin, manager: @manager, other: @other, signed_out: nil }
    end

    test 'the predicate list covers the game routes' do
      %i[show? scenario? bootstrap? sync_state? unlock? inventory? room? new_session? vm_panel?
         submit_flag? helpdesk_request?].each { |p| assert_includes PREDICATES, p }
    end

    test 'no hook: every role keeps the engine rule' do
      BreakEscape.configuration.can_play_game = nil
      users.each do |role, user|
        assert_equal engine_rule(role), allowed(user), "role #{role} without a hook"
      end
    end

    test 'a hook that allows: every role keeps the engine rule' do
      hook(true)
      users.each do |role, user|
        assert_equal engine_rule(role), allowed(user), "role #{role} with an allowing hook"
      end
    end

    test 'a hook that refuses: every predicate is refused for every role' do
      hook(false)
      users.each do |role, user|
        assert_empty allowed(user), "role #{role} with a refusing hook"
      end
    end

    test 'the hook receives the user and the game' do
      hook(true)
      %i[owner admin manager].each do |role|
        @calls.clear
        assert GamePolicy.new(users[role], @game).show?
        assert_equal [[users[role], @game]], @calls, "role #{role}"
      end
    end

    test 'the hook is not asked for a stranger or a signed-out user' do
      hook(true)
      assert_not GamePolicy.new(@other, @game).show?
      assert_not GamePolicy.new(nil, @game).show?
      assert_not GamePolicy.new(@other, @game).new_session?
      assert_empty @calls
    end

    test 'the hook decides per user: the owner refused, an admin let through' do
      BreakEscape.configuration.can_play_game = ->(user, _game) { user.admin? }
      assert_empty allowed(@owner)
      assert_equal engine_rule(:admin), allowed(@admin)
      assert_empty allowed(@manager)
    end

    test 'a truthy answer allows; nil refuses' do
      hook('yes')
      assert GamePolicy.new(@owner, @game).show?
      hook(nil)
      assert_not GamePolicy.new(@owner, @game).show?
    end

    test 'a hook that raises refuses' do
      BreakEscape.configuration.can_play_game = ->(_user, _game) { raise 'host down' }
      PREDICATES.each do |p|
        assert_not GamePolicy.new(@owner, @game).public_send(p), "#{p} with a raising hook"
      end
    end

    test 'one policy asks the hook once' do
      hook(true)
      policy = GamePolicy.new(@owner, @game)
      policy.show?
      policy.vm_panel?
      policy.new_session?
      assert_equal 1, @calls.size
    end
  end
end
