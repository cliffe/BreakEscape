require 'test_helper'

# pc-return fix 7 R2: a note lying in a folder inside a PC folder is found breadth-first (a takeable
# copy at depth 1 always beats a deeper one), and every container above it must be open, whatever
# gate it carries. Refusals name the folder the note lies in, never an ancestor.
module BreakEscape
  class InventoryNestedPickupTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @owner   = break_escape_demo_users(:test_user)
    end

    def add(game, item)
      post inventory_game_url(game), params: { action_type: 'add', item: item }, as: :json
    end

    def note(id, name = id)
      { 'type' => 'notes', 'id' => id, 'name' => name, 'takeable' => true }
    end

    def folder(id, contents, extra = {})
      { 'type' => 'folder', 'id' => id, 'name' => id.to_s, 'contents' => contents }.merge(extra).compact
    end

    def desk_pc(contents, extra = {})
      { 'type' => 'pc', 'id' => 'desk_pc', 'name' => 'Desk PC', 'locked' => false, 'contents' => contents }.merge(extra)
    end

    def make_game(objects, unlocked, player: @owner)
      state = {
        'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => unlocked, 'inventory' => [],
        'encounteredNPCs' => [], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
        'objectivesState' => { 'tasks' => {}, 'aims' => {} }
      }
      scenario = { 'startRoom' => 'lobby',
                   'rooms' => { 'lobby' => { 'type' => 'room_office', 'locked' => false, 'connections' => {}, 'objects' => objects } } }
      Game.create!(mission: @mission, player: player, scenario_data: scenario, player_state: state)
    end

    def stored_ids(game)
      game.reload.player_state['inventory'].map { |i| i['id'] }
    end

    def three_levels(mid_extra = {})
      [desk_pc([folder('mid', [folder('inner', [note('deep')], 'locked' => false)], { 'locked' => true }.merge(mid_extra))])]
    end

    test 'the same id at two depths: the takeable depth-1 copy wins over a nested one under a locked folder' do
      objects = [desk_pc([folder('archive', [note('dup', 'Deep copy')], 'locked' => true, 'lockType' => 'pin', 'requires' => '1'),
                          note('dup', 'Shallow copy')])]
      game = make_game(objects, ['desk_pc'])
      add(game, { 'type' => 'notes', 'id' => 'dup' })
      assert_response :success, response.body
      assert_equal ['Shallow copy'], game.reload.player_state['inventory'].map { |i| i['name'] }
    end

    test 'a depth-1 copy on a later object still beats a nested copy on an earlier one' do
      objects = [desk_pc([folder('archive', [note('dup', 'Deep copy')], 'locked' => true)]),
                 { 'type' => 'safe', 'id' => 'box', 'name' => 'Box', 'locked' => false, 'contents' => [note('dup', 'Shallow copy')] }]
      game = make_game(objects, ['box'])
      add(game, { 'type' => 'notes', 'id' => 'dup' })
      assert_response :success, response.body
      assert_equal ['Shallow copy'], game.reload.player_state['inventory'].map { |i| i['name'] }
    end

    test 'three levels with a locked middle folder: refused until the middle folder is unlocked' do
      game = make_game(three_levels, %w[desk_pc inner])
      add(game, { 'type' => 'notes', 'id' => 'deep' })
      assert_response :unprocessable_entity
      assert_not_includes stored_ids(game), 'deep'

      game.player_state['unlockedObjects'] << 'mid'
      game.save!
      add(game, { 'type' => 'notes', 'id' => 'deep' })
      assert_response :success, response.body
      assert_includes stored_ids(game), 'deep'
    end

    test 'a keyed ancestor refuses the note until the key has opened it' do
      game = make_game(three_levels('lockType' => 'key', 'requires' => 'mid_key'), %w[desk_pc inner])
      add(game, { 'type' => 'notes', 'id' => 'deep' })
      assert_response :unprocessable_entity

      game.player_state['unlockedObjects'] << 'mid'
      game.save!
      add(game, { 'type' => 'notes', 'id' => 'deep' })
      assert_response :success, response.body
    end

    test 'an ancestor with no id is judged by its name: refused, then taken once the name is unlocked' do
      objects = [desk_pc([{ 'type' => 'folder', 'name' => 'Mid', 'locked' => true,
                            'contents' => [folder('inner', [note('deep')], 'locked' => false)] }])]
      game = make_game(objects, %w[desk_pc inner])
      add(game, { 'type' => 'notes', 'id' => 'deep' })
      assert_response :unprocessable_entity

      game.player_state['unlockedObjects'] << 'Mid'
      game.save!
      add(game, { 'type' => 'notes', 'id' => 'deep' })
      assert_response :success, response.body
    end

    test 'a note inside a nested sign-in PC is never found' do
      objects = [desk_pc([folder('inner_pc', [note('deep')], 'lockType' => 'login', 'locked' => false)])]
      game = make_game(objects, %w[desk_pc inner_pc])
      add(game, { 'type' => 'notes', 'id' => 'deep' })
      assert_response :unprocessable_entity
      assert_not_includes stored_ids(game), 'deep'
    end

    # The inventory action already hides a take below a closed step as an invented item
    # (lock_step_take_refused?), so this holds with the new ancestor guard removed too: the guard
    # in validate_item_collectible is defence in depth and cannot be reached over HTTP alone.
    test 'an ancestor behind a closed second step refuses the note without naming the ancestor' do
      objects = [desk_pc([folder('mid', [folder('inner', [note('deep')], 'locked' => false)],
                                 'locked' => false, 'secondStep' => { 'kind' => 'push', 'owner' => 'amy' })])]
      game = make_game(objects, %w[desk_pc inner])
      add(game, { 'type' => 'notes', 'id' => 'deep' })
      assert_response :unprocessable_entity
      assert_not_includes response.body, 'mid'
      assert_not_includes stored_ids(game), 'deep'
    end

    test 'a locked ancestor refusal names the folder the note lies in, not the ancestor' do
      game = make_game(three_levels, %w[desk_pc inner])
      add(game, { 'type' => 'notes', 'id' => 'deep' })
      assert_response :unprocessable_entity
      assert_not_includes response.body, 'mid'
    end

    test "another game of the same player that unlocked the ancestor does not count" do
      opened = make_game(three_levels, %w[desk_pc inner mid])
      closed = make_game(three_levels, %w[desk_pc inner])
      add(closed, { 'type' => 'notes', 'id' => 'deep' })
      assert_response :unprocessable_entity
      assert_not_includes stored_ids(closed), 'deep'
      add(opened, { 'type' => 'notes', 'id' => 'deep' })
      assert_response :success, response.body
    end

    test "a request on another player's game is refused and changes nothing" do
      game = make_game(three_levels, %w[desk_pc inner mid])
      add(game, { 'type' => 'notes', 'id' => 'deep' }) # owner's own game works
      assert_response :success, response.body
      other = make_game(three_levels, %w[desk_pc inner mid], player: break_escape_demo_users(:other_user))
      add(other, { 'type' => 'notes', 'id' => 'deep' })
      assert_response :forbidden
      assert_not_includes stored_ids(other), 'deep'
    end
  end
end
