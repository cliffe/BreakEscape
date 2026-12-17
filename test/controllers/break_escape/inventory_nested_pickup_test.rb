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
    # (lock_step_take_refused?), so this holds with the ancestor guard removed too. The guard
    # itself is proved by the duplicate-id test below.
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

    # fix 8 R2: a refusal caused by a locked or closed ancestor is the answer to an invented id,
    # byte for byte: same status, same text. Nothing names the inner folder or confirms the note.
    test 'a locked ancestor refuses exactly as an invented id does' do
      game = make_game(three_levels, %w[desk_pc inner])
      add(game, { 'type' => 'notes', 'id' => 'no_such_note' })
      invented_status = response.status
      invented_body = response.body
      assert_equal 422, invented_status

      add(game, { 'type' => 'notes', 'id' => 'deep' })
      assert_equal invented_status, response.status
      assert_equal invented_body, response.body
      assert_not_includes response.body, 'inner'
      assert_not_includes response.body, 'mid'
      assert_not_includes stored_ids(game), 'deep'
    end

    test 'a keyed ancestor refuses exactly as an invented id does, even when the inner folder is shut too' do
      objects = [desk_pc([folder('mid', [folder('inner', [note('deep')], 'locked' => true)],
                                 'locked' => true, 'lockType' => 'key', 'requires' => 'mid_key')])]
      game = make_game(objects, %w[desk_pc])
      add(game, { 'type' => 'notes', 'id' => 'no_such_note' })
      invented_body = response.body
      add(game, { 'type' => 'notes', 'id' => 'deep' })
      assert_equal 422, response.status
      assert_equal invented_body, response.body
    end

    # fix 8 R3: depth is the outer loop. A depth-2 copy under a later object beats a depth-3 copy
    # under an earlier one, so a takeable copy is never lost to a locked deeper one.
    test 'a depth-2 copy on a later object beats a depth-3 copy on an earlier one' do
      objects = [desk_pc([folder('mid_a', [folder('inner_a', [note('dup', 'Depth three')], 'locked' => true)], 'locked' => false)]),
                 { 'type' => 'pc', 'id' => 'second_pc', 'name' => 'Second PC', 'locked' => false,
                   'contents' => [folder('mid_b', [note('dup', 'Depth two')], 'locked' => false)] }]
      game = make_game(objects, %w[desk_pc second_pc mid_a mid_b])
      add(game, { 'type' => 'notes', 'id' => 'dup' })
      assert_response :success, response.body
      assert_equal ['Depth two'], game.reload.player_state['inventory'].map { |i| i['name'] }
    end

    test 'a depth-4 copy is still found when nothing shallower matches' do
      objects = [desk_pc([folder('a', [folder('b', [folder('c', [note('far')], 'locked' => false)], 'locked' => false)], 'locked' => false)])]
      game = make_game(objects, %w[desk_pc a b c])
      add(game, { 'type' => 'notes', 'id' => 'far' })
      assert_response :success, response.body
      assert_includes stored_ids(game), 'far'
    end

    # The ancestor second-step guard (behind_closed_step? on the ancestors, in validate_item_collectible)
    # is reached when the id resolves to a different copy than the one the search found: the take
    # check (lock_step_take_refused?) judges the copy the id resolves to, so a plain copy elsewhere
    # lets the request through to the guard. Here the search picks the depth-2 copy under a pc behind
    # a closed step; the id resolves to the open depth-3 copy on the earlier pc.
    test 'the ancestor second-step guard refuses a copy behind a closed step when the id resolves to another copy' do
      objects = [desk_pc([folder('open_a', [folder('open_b', [note('dup', 'Open copy')], 'locked' => false)], 'locked' => false)]),
                 { 'type' => 'pc', 'id' => 'gated_pc', 'name' => 'Gated PC', 'locked' => false,
                   'secondStep' => { 'kind' => 'push', 'owner' => 'amy' },
                   'contents' => [folder('shelf', [note('dup', 'Gated copy')], 'locked' => false)] }]
      game = make_game(objects, %w[desk_pc open_a open_b shelf]) # gated_pc is not open
      add(game, { 'type' => 'notes', 'id' => 'no_such_note' })
      invented_body = response.body
      add(game, { 'type' => 'notes', 'id' => 'dup' })
      assert_response :unprocessable_entity, response.body
      assert_equal invented_body, response.body # fix 9 m3: the refusal reads as an invented id
      assert_not_includes game.reload.player_state['inventory'].map { |i| i['name'] }, 'Gated copy'
    end

    # fix 9 R1 (review8 M1): a refusal for an item inside a container is the answer to an invented
    # id, byte for byte, for every cause: the container's own lock, a not-takeable item behind a
    # closed ancestor, and a not-takeable item in an open container.
    def assert_refused_as_invented(game, id)
      add(game, { 'type' => 'notes', 'id' => 'no_such_note' })
      invented_status = response.status
      invented_body = response.body
      assert_equal 422, invented_status
      add(game, { 'type' => 'notes', 'id' => id })
      assert_equal invented_status, response.status
      assert_equal invented_body, response.body
      assert_not_includes stored_ids(game), id
    end

    test 'a note in a plain locked container refuses exactly as an invented id does' do
      objects = [{ 'type' => 'safe', 'id' => 'wall_safe', 'name' => 'Wall safe', 'locked' => true, 'lockType' => 'pin',
                   'requires' => '1234', 'contents' => [note('safe_note')] }]
      assert_refused_as_invented(make_game(objects, []), 'safe_note')
    end

    test 'a non-takeable note under a locked ancestor refuses exactly as an invented id does' do
      objects = [desk_pc([folder('mid', [folder('inner', [note('deep').merge('takeable' => false)], 'locked' => false)],
                                 'locked' => true)])]
      game = make_game(objects, %w[desk_pc inner])
      assert_refused_as_invented(game, 'deep')
      assert_not_includes response.body, 'not takeable'
    end

    test 'a non-takeable note in an open container refuses exactly as an invented id does' do
      objects = [{ 'type' => 'safe', 'id' => 'open_safe', 'name' => 'Open safe', 'locked' => false,
                   'contents' => [note('fixed_note', 'Fixed note').merge('takeable' => false)] }]
      game = make_game(objects, %w[open_safe])
      assert_refused_as_invented(game, 'fixed_note')
    end

    # fix 10b: the "Container not reached" branch in validate_item_collectible is found (the lookup
    # reaches the vault) but its text never leaves the server: lock_step_take_error_hidden? (a gated,
    # shut container) and take_error_in_unreached_room? (a container in an unreached room) both
    # rewrite the refusal to the invented-id answer, and the unlock path cannot open the step in an
    # unreached room, so no request gets the named text. This pins what the server really answers.
    test 'a take from an unlocked gated container in an unopened room answers exactly as an invented id does' do
      vault = { 'type' => 'room_office', 'locked' => false, 'connections' => {},
                'objects' => [{ 'type' => 'safe', 'id' => 'vault_safe', 'name' => 'Vault safe', 'locked' => false,
                                'secondStep' => { 'kind' => 'push', 'owner' => 'amy' },
                                'contents' => [note('vault_note')] }] }
      game = make_game([], %w[vault_safe])
      scenario = game.scenario_data.deep_dup
      scenario['rooms']['vault'] = vault
      game.update!(scenario_data: scenario)
      add(game, { 'type' => 'notes', 'id' => 'no_such_note' })
      invented_body = response.body
      assert_equal 422, response.status
      add(game, { 'type' => 'notes', 'id' => 'vault_note' })
      assert_equal 422, response.status
      assert_equal invented_body, response.body
      assert_not_includes response.body, 'vault'
      assert_not_includes response.body, 'reached'
      assert_not_includes stored_ids(game), 'vault_note'
    end

    # fix 10 (review9 m1): GET /container answers a folder under a closed ancestor as an invented id;
    # a container the player can see in the room keeps its own "not unlocked".
    def get_container(game, id)
      get "/break_escape/games/#{game.id}/container/#{id}", as: :json
      [response.status, response.body]
    end

    test 'GET container for a folder under a locked ancestor answers exactly as an invented id' do
      game = make_game(three_levels, %w[desk_pc inner])
      invented = get_container(game, 'no_such_folder')
      assert_equal 404, invented.first
      got = get_container(game, 'inner')
      assert_equal invented.first, got.first
      assert_equal invented.last.sub('no_such_folder', 'X'), got.last.sub('inner', 'X')
      # once the ancestor is open the folder is served
      opened = make_game(three_levels, %w[desk_pc inner mid])
      assert_equal 200, get_container(opened, 'inner').first
    end

    test 'GET container for a locked container in the room keeps its not unlocked answer' do
      objects = [{ 'type' => 'safe', 'id' => 'wall_safe', 'name' => 'Wall safe', 'locked' => true, 'lockType' => 'pin',
                   'requires' => '1234', 'contents' => [note('safe_note')] }]
      status, body = get_container(make_game(objects, []), 'wall_safe')
      assert_equal 403, status
      assert_equal 'Container not unlocked: wall_safe', JSON.parse(body)['error']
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
