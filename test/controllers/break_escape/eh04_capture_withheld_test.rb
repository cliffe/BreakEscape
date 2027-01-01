require 'test_helper'

# R'lyeh: five texts hold a sign-in or a code the player has to earn: the keylogger capture on the bridge PC (a declared
# grant, the ship's mess_pc_capture shape) and four notes people hand over (withholdTextUntilGiven). None may reach the
# browser with the page, any room's data, the scenario data or a reload before it is earned; once earned, the player can
# still read it after a reload. Values are read from the rendered game and compared here; messages name only item ids.
module BreakEscape
  class Eh04CaptureWithheldTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/eh04_rlyeh/scenario.json.erb', __dir__)

    # [NPC id, item id] for each note a person hands over.
    GIVEN_NOTES = [%w[captain bridge_login_note], %w[captain safe_pin_note], %w[bell bell_password_note],
                   %w[clerk hut_box_code_note]].freeze

    setup do
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      )
      rooms = @game.scenario_data['rooms'].keys
      @game.update!(player_state: @game.player_state.merge('currentRoom' => 'bridge', 'unlockedRooms' => rooms))
      capture = object('bridge_pc_capture')
      give = Array(capture['triggerOnInteract']).find { |a| a['type'] == 'give_item' }
      assert give, 'bridge_pc_capture: no declared grant (the capture text sits on the object)'
      @grant = give['item']
      @note = Array(@grant['contents']).sole
    end

    def object(id)
      @game.scenario_data['rooms'].each_value do |room|
        found = Array(room['objects']).find { |o| o['id'] == id }
        return found if found
      end
      flunk("no object #{id}")
    end

    def npc_entry(id)
      @game.scenario_data['rooms'].each do |room_id, room|
        found = Array(room['npcs']).find { |n| n['id'] == id }
        return [room_id, found] if found
      end
      flunk("no npc #{id}")
    end

    def held_item(npc_id, item_id)
      npc_entry(npc_id).last['itemsHeld'].to_a.find { |i| i['id'] == item_id } || flunk("#{npc_id} holds no #{item_id}")
    end

    # The value a text carries: what follows the last colon on its last line.
    def value_of(text)
      text.to_s.lines.last.to_s.split(':', 2).last.to_s.strip
    end

    # item id => value, for all five.
    def secrets
      out = GIVEN_NOTES.to_h { |npc, id| [id, value_of(held_item(npc, id)['text'])] }
      out['bridge_pc_capture'] = value_of(@note['text'])
      out.each { |id, v| assert v.length >= 4, "#{id}: no usable value to look for" }
      out
    end

    # Positions, sizes and times: a number in one of these can hold the same four digits as a code by chance.
    PLAIN_NUMBERS = %w[x y w h delay delayMs gapMs ms dwellTime durationMs barkDelay].freeze

    # Every text, and every whole number outside PLAIN_NUMBERS, with a short number's leading noughts put back. The
    # digits after a decimal point are never a code.
    def strings_in(node, out = [], key = nil)
      case node
      when Hash then node.each { |k, v| strings_in(v, out, k.to_s) }
      when Array then node.each { |v| strings_in(v, out, key) }
      when Numeric then out << node.to_i.to_s.rjust(4, '0') if node == node.to_i && PLAIN_NUMBERS.exclude?(key)
      else out << node.to_s
      end
      out
    end

    # A number must stand on its own (not inside a longer number). JSON is read as strings, so an escape hides nothing.
    def carries?(value)
      found_in?(response.media_type == 'application/json' ? strings_in(response.parsed_body) : [response.body], value)
    end

    def found_in?(texts, value)
      return texts.any? { |t| t.match?(/(?<![0-9])#{value}(?![0-9])/) } if value.match?(/\A\d+\z/)

      texts.any? { |t| t.include?(value) }
    end

    def fetch(url)
      get url
      follow_redirect! if response.redirect?
      assert_equal 200, response.status, 'a page or data request failed'
      assert_not request.path.end_with?('/role'), 'landed on the role page, not the game'
    end

    # "<item id> in <where>" for each wanted value found in the page, the scenario data or any room's data.
    def loaded_leaks(wanted)
      urls = [game_url(@game), scenario_game_url(@game)] +
             @game.scenario_data['rooms'].keys.map { |r| room_game_url(@game, room_id: r) }
      urls.flat_map do |url|
        fetch(url)
        where = request.path.split("/games/#{@game.id}").last.presence || 'the page'
        wanted.select { |_, v| carries?(v) }.keys.map { |id| "#{id} in #{where}" }
      end
    end

    def assert_withheld(wanted, stage)
      found = loaded_leaks(wanted)
      assert found.empty?, "#{stage}: #{found.join('; ')}"
    end

    def give(npc_id, item_id)
      item = held_item(npc_id, item_id)
      room, = npc_entry(npc_id)
      state = @game.reload.player_state
      @game.update!(player_state: state.merge('currentRoom' => room, 'encounteredNPCs' => state['encounteredNPCs'].to_a | [npc_id]))
      post inventory_game_url(@game), params: { action_type: 'add', source_npc_id: npc_id,
                                                item: { type: item['type'], id: item_id, name: item['name'] } }, as: :json
      assert_equal 200, response.status, "#{item_id}: the give was refused"
    end

    def take_capture
      post inventory_game_url(@game), params: { action_type: 'add', item: { type: @grant['type'], id: @grant['id'], name: @grant['name'] } },
                                      as: :json
      assert_equal 200, response.status, "#{@grant['id']}: the capture was refused"
    end

    def open_capture
      post unlock_game_url(@game), params: { targetType: 'object', targetId: @grant['id'], method: 'unlocked' }, as: :json
      get "/break_escape/games/#{@game.id}/container/#{@grant['id']}"
      assert_equal 200, response.status, "#{@grant['id']}: the held capture would not open"
    end

    test 'the capture is a declared grant whose note is read inside it' do
      assert_not object('bridge_pc_capture').key?('text'), 'bridge_pc_capture: the object carries text'
      assert_equal true, @grant['takeable']
      assert_equal false, @note['takeable']
      assert_equal true, @note['readable']
    end

    test 'the four given notes are withheld until given' do
      GIVEN_NOTES.each { |npc, id| assert_equal true, held_item(npc, id)['withholdTextUntilGiven'], id }
    end

    test 'a made-up code is found as text or as a number, but not in a position, a size or a time' do
      seen = ->(data, code = '7294') { found_in?(strings_in({ 'objects' => [data] }), code) }
      assert seen.call({ 'text' => 'Box: 7294' }), 'missed in text'
      assert seen.call({ 'requires' => 7294 }), 'missed as a number'
      assert seen.call({ 'position' => { 'x' => 1, 'code' => 7294.0 } }), 'missed as a number beside a position'
      assert seen.call({ 'requires' => 294 }, '0294'), 'missed as a number that lost its leading nought'
      assert_not seen.call({ 'position' => { 'x' => 3.7294, 'y' => 7294 }, 'delayMs' => 7294, 'gapMs' => [7294, 7294] })
      assert_not seen.call({ 'alpha' => 0.7294, 'count' => 17_294 })
    end

    test 'none of the five reaches the page, a room, the scenario data or a reload before it is earned' do
      all = secrets
      assert_withheld(all, 'at the start')
      @game = Game.find(@game.id)
      assert_withheld(all, 'after a reload')

      post unlock_game_url(@game), params: { targetType: 'object', targetId: @grant['id'], method: 'unlocked' }, as: :json
      assert_not_equal 200, response.status, 'the capture unlocked before it was given'
      assert_not carries?(all['bridge_pc_capture']), 'the unlock refusal carries the capture'
    end

    test 'nobody\'s conversation script carries any of the five' do
      all = secrets
      everyone = @game.scenario_data['rooms'].values.flat_map { |room| room['npcs'] || [] } + Array(@game.scenario_data['npcs'])
      npcs = everyone.select { |n| n['storyPath'] }
      assert npcs.size >= 8, 'too few conversations were found to check'
      told = npcs.flat_map do |n|
        fetch(ink_game_url(@game, npc: n['id']))
        all.select { |_, v| carries?(v) }.keys.map { |id| "#{id} in #{n['id']}'s script" }
      end
      assert_empty told
    end

    test 'each of the five can be read once earned, and again after a reload' do
      all = secrets
      # The capture first: the captain's login note carries the same sign-in, so it would show in the bag once given.
      take_capture
      open_capture
      assert carries?(all['bridge_pc_capture']), 'bridge_pc_capture: the held capture does not show what it caught'
      @game = Game.find(@game.id)
      assert_withheld(all, 'with the capture held')
      open_capture
      assert carries?(all['bridge_pc_capture']), 'bridge_pc_capture: the held capture is empty after a reload'

      GIVEN_NOTES.each do |npc, id|
        give(npc, id)
        assert carries?(all[id]), "#{id}: the give brought no words"
      end
      @game = Game.find(@game.id)
      fetch(scenario_game_url(@game))
      bag = response.parsed_body['playerInventory'].to_a
      GIVEN_NOTES.each do |_npc, id|
        item = bag.find { |i| i['id'] == id }
        assert item, "#{id}: not in the bag after a reload"
        assert strings_in(item).any? { |t| t.include?(all[id]) }, "#{id}: no words after a reload"
      end
      assert bag.any? { |i| i['id'] == @grant['id'] }, "#{@grant['id']}: not in the bag after a reload"
    end
  end
end
