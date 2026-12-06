require 'test_helper'

module BreakEscape
  # The collect sweep (OBJECTIVE_COLLECT_COUNT_PLAN section 4.2, slice 1a-i), run against unchanged
  # application code. For every scenario with a collect_items task it builds a game the way creation
  # does (a Mission row in the test database named after the scenario directory, then Game.create!,
  # so the real render, id stamping and format stamp run), then takes EVERY item that matches each
  # collect task through POST /inventory with the source parameter that item's source needs, and
  # checks what the server stored.
  #
  #   A1  every takeable target's add answers success
  #   A2  the stored copy keeps the scenario item's type, id, name and collection_group, and still
  #       matches its task by the same rules the client and the server's validate_collection use
  #   A3  POST complete with no currentCount answers 200 (the four group tasks are in
  #       PENDING_SERVER_COUNT: today's refusal is asserted instead)
  #   A4  search_derek_computer reads in place: nothing is held, it completes with the client's
  #       count and is refused without one
  #   A5  at least 10 scenarios and 29 collect tasks were swept
  #
  # Sources (set up with the model's own methods, never by writing the inventory): a room object
  # (its room unlocked), a container child (its room and every locked container above it
  # unlocked), an NPC-held item (the NPC encountered, and for a KO-gated item the NPC knocked out
  # through update_npc_state!), a start item or a declared grant (nothing to set up). No target in
  # today's scenarios is a sign-in PC child, a network share file, a flag reward or an ink grant;
  # a guard fails the sweep if a matching item turns up anywhere it does not classify, so a new one
  # cannot be skipped silently. No flags are used or opened.
  class CollectSweepTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_ROOT = Engine.root.join('scenarios')

    # Group tasks: the server has no targetGroup branch, so it counts 0 for them and completes them
    # only on the client's currentCount (plan 2.2). Until slice 1a-ii adds the server's own count,
    # this list asserts today's refusal for each. Slice 1a-ii empties it (and deletes the inverted
    # branch in sweep_complete); a listed task that starts answering 200 fails with "remove it".
    PENDING_SERVER_COUNT = {
      'm01_first_contact' => { 'search_derek_computer' => 'group task; reads in place (non-takeable files)' },
      'm06_follow_the_money' => { 'read_transaction_server_files' => 'group task (transaction_server_files)' },
      'sis01_healthcare' => { 'collect_mar_charts' => 'group task (mar_charts)' },
      'sis02_energy' => { 'find_workshop_key' => 'group task (workshop_key_group)' }
    }.freeze

    # A real defect the sweep finds goes here with today's behaviour, never fixed in this slice.
    # Task id => the failure the sweep sees today. Empty: the sweep found none.
    KNOWN_DEFECTS = {}.freeze

    TODAY_REFUSAL = 'Insufficient items collected'.freeze

    COLLECT_TYPE_RE = /"type"\s*:\s*"collect_items"/.freeze

    # scenario directory => collect tasks the template text declares (a floor the rendered count must meet)
    SCENARIOS = Dir[SCENARIO_ROOT.join('*/scenario.json.erb')].sort.each_with_object({}) do |file, found|
      n = File.read(file).scan(COLLECT_TYPE_RE).size
      found[File.basename(File.dirname(file))] = n if n.positive?
    end.freeze

    test 'A5 the scan found at least 10 scenarios and 29 collect tasks' do
      assert_operator SCENARIOS.size, :>=, 10, "scenarios with collect tasks: #{SCENARIOS.keys.inspect}"
      assert_operator SCENARIOS.values.sum, :>=, 29, 'collect tasks declared in the templates'
    end

    test 'pending and known lists name real tasks' do
      PENDING_SERVER_COUNT.each do |scenario, tasks|
        assert SCENARIOS.key?(scenario), "PENDING_SERVER_COUNT names #{scenario}, which has no collect task"
        assert_operator tasks.size, :>, 0
      end
      assert_equal 4, PENDING_SERVER_COUNT.values.sum(&:size), 'the plan lists four group tasks'
    end

    SCENARIOS.each do |scenario, declared|
      define_method("test_sweep_#{scenario}") { sweep(scenario, declared) }
    end

    private

    def sweep(scenario, declared)
      mission = Mission.create!(name: scenario, display_name: scenario, published: true, difficulty_level: 1)
      @game = Game.create!(mission: mission, player: break_escape_demo_users(:test_user)).reload
      @rows = []
      tasks = collect_tasks
      assert_equal declared, tasks.size, "#{scenario}: the template declares #{declared} collect tasks, the render has #{tasks.size}"
      assert_operator tasks.size, :>=, 1

      # Plain items first; KO-gated NPC gives last, so a knocked-out NPC cannot affect another take.
      classified = tasks.map { |task, aim| [task, aim, candidates_for(task)] }
      classified.each { |task, _aim, cands| assert_operator cands.size, :>=, 1, "#{scenario}/#{task['taskId']}: no item matches" }
      classified.each { |task, aim, cands| sweep_task(scenario, task, aim, cands.reject { |c| c[:ko_gate] }) }
      classified.each { |task, aim, cands| sweep_task(scenario, task, aim, cands.select { |c| c[:ko_gate] }) }
      classified.each { |task, aim, cands| sweep_complete(scenario, task, aim, cands) }
      write_table(scenario)
    end

    def collect_tasks
      Array(@game.scenario_data['objectives']).flat_map do |aim|
        Array(aim['tasks']).select { |t| t['type'] == 'collect_items' }.map { |t| [t, aim] }
      end
    end

    # ---- finding every item that matches a task, and where it lives ----

    def matches?(task, item)
      return false unless item.is_a?(Hash) && item['type'].is_a?(String)
      return item['collection_group'] == task['targetGroup'] if task['targetGroup']

      types = Array(task['targetItems'])
      ids = Array(task['targetItemIds'])
      identifiers = [item['id'], item['opens_lock'], item['key_id'], item['name']].select { |v| v.is_a?(String) && !v.empty? }
      hit = types.any? && types.include?(item['type'])
      hit = (identifiers & ids).any? if ids.any? && types.empty?
      hit = hit || (identifiers & ids).any? if ids.any? && types.any?
      hit
    end

    # Every item matching the task in the places an item can live, with its source. Anything that
    # matches elsewhere in the scenario fails the sweep: a source this test does not classify.
    def candidates_for(task)
      found = []
      data = @game.scenario_data
      Array(data['startItemsInInventory']).each do |item|
        found << { item: item, source: 'start item', npc: nil, room: nil, chain: [] } if matches?(task, item)
      end
      data['rooms'].each do |room_id, room|
        Array(room['objects']).each { |obj| walk_object(task, found, room_id, room, obj, []) }
        Array(room['npcs']).each do |npc|
          Array(npc['itemsHeld']).each do |held|
            next unless matches?(task, held)

            found << { item: held, source: 'NPC held', npc: npc, room: room_id, room_data: room, chain: [],
                       ko_gate: ko_gate(held) }
          end
        end
      end
      BreakEscape::Game.headless_npc_records(data).each do |npc|
        Array(npc['itemsHeld']).each do |held|
          found << { item: held, source: 'NPC held (headless)', npc: npc, room: nil, chain: [], ko_gate: ko_gate(held) } if matches?(task, held)
        end
      end
      @game.declared_grants.each do |grant|
        found << { item: grant['item'], source: 'declared grant', npc: nil, room: nil, chain: [] } if matches?(task, grant['item'])
      end
      assert_nothing_unclassified(task, found)
      found
    end

    def walk_object(task, found, room_id, room, obj, chain)
      return unless obj.is_a?(Hash)

      if matches?(task, obj) && chain.empty?
        found << { item: obj, source: 'room object', npc: nil, room: room_id, room_data: room, chain: [] }
      end
      # A sign-in PC's contents are reached only through its session, never as container children
      sign_in = BreakEscape::Game.login_pc?(obj)
      Array(obj['contents']).each do |child|
        if matches?(task, child)
          found << { item: child, source: sign_in ? 'sign-in PC child' : 'container child', npc: nil, room: room_id,
                     room_data: room, chain: chain + [obj] }
        end
        walk_object(task, found, room_id, room, child, chain + [obj]) if child.is_a?(Hash) && child['contents']
      end
      Array(obj['itemsHeld']).each do |held|
        found << { item: held, source: 'flag-station reward', npc: nil, room: room_id, room_data: room, chain: [obj] } if matches?(task, held)
      end
    end

    def ko_gate(held)
      req = held['giveRequires']
      req.is_a?(Hash) && req['npcKo'] ? req['npcKo'] : nil
    end

    # Fails when a hash that matches the task sits somewhere the classifier above did not look
    def assert_nothing_unclassified(task, found)
      known = found.map { |c| c[:item].object_id }
      stray = []
      scan = lambda do |o, path|
        case o
        when Hash
          stray << path.join('/') if path.first != 'objectives' && matches?(task, o) && !known.include?(o.object_id)
          o.each { |k, v| scan.call(v, path + [k]) }
        when Array
          o.each_with_index { |v, i| scan.call(v, path + [i]) }
        end
      end
      scan.call(@game.scenario_data, [])
      stray.reject! { |p| p.start_with?('player_state') }
      assert_empty stray, "#{task['taskId']}: matching items at sources the sweep does not classify"
    end

    # ---- taking ----

    # Opens the way to the candidate with the model's own methods, as the plan's table describes
    def open_the_way(cand)
      room_id = cand[:room]
      if room_id && cand[:room_data] && cand[:room_data]['locked']
        @game.unlock_room!(room_id)
      end
      cand[:chain].each do |container|
        next unless container['id'].present?

        # The client records even an unlocked container (POST /unlock, method "unlocked") before it opens,
        # and the add refuses a container that is not in unlockedObjects
        refute_includes @game.second_step_ids, container['id'].to_s, "#{container['id']} is behind a lock step: set-up needs its real route"
        @game.unlock_object!(container['id'])
      end
      return unless cand[:npc]

      @game.encounter_npc!(cand[:npc]['id'])
      open_the_gate(cand)
      return unless cand[:ko_gate]

      ko_id = cand[:ko_gate]
      @game.encounter_npc!(ko_id)
      ko_room = @game.scenario_data['rooms'].find { |_id, r| Array(r['npcs']).any? { |n| n['id'] == ko_id } }&.first
      assert ko_room, "KO-gated item names #{ko_id}, which stands in no room"
      assert @game.update_npc_state!(ko_room, ko_id, { 'isKO' => true }), "knocking out #{ko_id}"
    end

    # The other giveRequires the targets use: npcMet (the NPC encountered) and holding (the named
    # item taken first, through the same add route). npcKo is the ko_gate below.
    def open_the_gate(cand)
      req = cand[:item]['giveRequires']
      return unless req.is_a?(Hash)

      @game.encounter_npc!(req['npcMet']) if req['npcMet']
      return unless req['holding']

      assert_kind_of String, req['holding'], 'a holding gate this sweep cannot read'
      needed = candidates_for({ 'targetItemIds' => [req['holding']] }).first
      assert needed, "giveRequires holding #{req['holding']}: no such item in the scenario"
      open_the_way(needed)
      status, body = add_item(needed)
      assert_equal 200, status, "taking #{req['holding']} first (a giveRequires): #{body.inspect}"
    end

    def add_item(cand)
      item = cand[:item]
      body = { action_type: 'add', item: { type: item['type'], id: item['id'], name: item['name'] } }
      body[:source_npc_id] = cand[:npc]['id'] if cand[:npc]
      post inventory_game_url(@game), params: body, as: :json
      [response.status, response.parsed_body]
    end

    def stored_copy(id)
      Array(@game.reload.player_state['inventory']).find { |i| i.is_a?(Hash) && i['id'] == id }
    end

    def sweep_task(scenario, task, _aim, cands)
      cands.each do |cand|
        item = cand[:item]
        label = "#{scenario}/#{task['taskId']}/#{item['id']}"
        unless item['takeable'] == true
          # No add exists for a non-takeable item. Only a read with a setVariable can count (plan 3.4);
          # the one task the plan names does, and no other task may match such an item.
          reads = %w[onRead onPickup].any? { |k| item.dig(k, 'setVariable').present? }
          assert_equal reads, task['taskId'] == 'search_derek_computer', "#{label}: counts-reads set-up differs from the plan (2.6)"
          note_row(task, cand, reads ? 'read in place, no add' : 'not takeable, no add and no counted read')
          next
        end
        open_the_way(cand)
        status, body = add_item(cand)
        assert_equal 200, status, "A1 #{label}: add refused with #{body.inspect}"
        assert_equal true, body['success'], "A1 #{label}: #{body.inspect}"

        copy = stored_copy(item['id'])
        assert copy, "A2 #{label}: no stored copy"
        %w[type id name collection_group].each do |field|
          if item[field].nil?
            assert_nil copy[field], "A2 #{label}: stored copy gained #{field}"
          else
            assert_equal item[field], copy[field], "A2 #{label}: stored copy lost or changed #{field}"
          end
        end
        assert matches?(task, copy), "A2 #{label}: the stored copy no longer matches #{task['taskId']}"
        note_row(task, cand, 'added, copy intact')
      end
    end

    def sweep_complete(scenario, task, aim, cands)
      id = task['taskId']
      @game.unlock_objective!('aim', aim['aimId'])
      @game.unlock_objective!('task', id)
      held = Array(@game.reload.player_state['inventory']).count { |i| matches?(task, i) }
      pending = PENDING_SERVER_COUNT.dig(scenario, id)
      reads = cands.any? { |c| c[:item]['takeable'] != true && %w[onRead onPickup].any? { |k| c[:item].dig(k, 'setVariable').present? } }
      target = task['targetCount'] || 1

      if reads
        assert_equal 'search_derek_computer', id
        assert_equal 0, held, 'A4: nothing is held for a task that reads in place'
        post complete_task_game_url(@game, task_id: id), as: :json
        assert_response :unprocessable_entity, 'A4: refused without the client count'
        assert_equal TODAY_REFUSAL, response.parsed_body['error']
        post complete_task_game_url(@game, task_id: id), params: { currentCount: target }, as: :json
        assert_response :success, "A4: completes with the client's count: #{response.body}"
        mark(id, 'A4 refused without a count, completes with the client count')
        return
      end

      assert_operator held, :>=, target, "#{scenario}/#{id}: held #{held} matching copies, the task wants #{target}"
      post complete_task_game_url(@game, task_id: id), as: :json
      if pending
        assert_response :unprocessable_entity, "#{scenario}/#{id} now completes with no client count: remove it from PENDING_SERVER_COUNT"
        assert_equal TODAY_REFUSAL, response.parsed_body['error']
        # The shortcut still completes it, so the rest of the game can move on
        post complete_task_game_url(@game, task_id: id), params: { currentCount: target }, as: :json
        assert_response :success, "#{scenario}/#{id}: #{response.body}"
        mark(id, 'PENDING: refused without a count today (group task), completes with the client count')
      else
        assert_response :success, "A3 #{scenario}/#{id}: #{response.body}"
        mark(id, 'A3 completes with no client count')
      end
    end

    # ---- table for the hand-over (SWEEP_TABLE=/path writes it; the suite prints nothing) ----

    def note_row(task, cand, result)
      item = cand[:item]
      chain = cand[:chain].map { |c| c['lockType'] ? "#{c['id']}(#{c['lockType']})" : c['id'] }
      room = cand[:room_data] && cand[:room_data]['locked'] ? 'locked room' : nil
      gate = cand[:item]['giveRequires'] ? 'giveRequires' : nil
      @rows << { task: task['taskId'], item: item['id'], source: [cand[:source], room, gate].compact.join(', '),
                 chain: chain.join('>'), optional: task['optional'] ? 'optional' : 'required', result: result }
    end

    def mark(task_id, text)
      @rows.each { |r| r[:completion] = text if r[:task] == task_id }
    end

    def write_table(scenario)
      path = ENV['SWEEP_TABLE']
      return unless path

      lines = @rows.map do |r|
        "| #{scenario} | #{r[:task]} | #{r[:item]} | #{r[:source]} | #{r[:chain]} | #{r[:optional]} | #{r[:result]}; #{r[:completion]} |"
      end
      File.write(path, "#{lines.join("\n")}\n", mode: 'a')
    end
  end
end
