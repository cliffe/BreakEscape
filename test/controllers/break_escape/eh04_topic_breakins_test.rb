# frozen_string_literal: true

require 'test_helper'

# R'lyeh: each suspect's break-in (topicClues.breakIns) is refused while its object is shut; once open, a picked topic
# gives one clue, once. Before that, the page, the scenario data and the room's data carry neither that clue nor the
# object's code. The four story-mark notes grant their mark only once taken. Values are read from the rendered game;
# failure messages name ids only, never a value.
module BreakEscape
  class Eh04TopicBreakinsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = Engine.root.join('scenarios/eh04_rlyeh/scenario.json.erb')
    SECRET_KEYS = %w[dealt guilty undealt seed lie lies solution].freeze
    # The account each sign-in break-in's session belongs to (its lock's grant).
    SESSIONS = { 'bell_laptop' => 'bell', 'ito_tablet' => 'ito_tablet_svc' }.freeze
    # suspect => [note id, the object it sits in]
    MARK_NOTES = { 'solheim' => %w[solheim_session_list bridge_pc], 'brooks' => %w[brooks_mail_reply bridge_pc],
                   'bell' => %w[bell_sent_folder bell_laptop], 'ito' => %w[ito_handset spares_drawer] }.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      @data = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
    end

    def new_game
      state = { 'currentRoom' => 'bridge', 'unlockedRooms' => @data['rooms'].keys, 'unlockedObjects' => [],
                'encounteredNPCs' => [], 'globalVariables' => {},
                'inventory' => Array(@data['startItemsInInventory']).map(&:deep_dup) }
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: @data.deep_dup,
                          player_state: state)
      game.reload.deal_topic_clues!(seed: 1)
      game.save!
      game
    end

    def tc
      @data.dig('social', 'deduction', 'topicClues')
    end

    # [room id, object] for an object anywhere, inside containers too.
    def placed(id)
      @data['rooms'].each do |room_id, room|
        queue = Array(room['objects']).dup
        until queue.empty?
          obj = queue.shift
          return [room_id, obj] if obj['id'] == id

          queue.concat(Array(obj['contents']))
        end
      end
      flunk("no object #{id}")
    end

    def npc(id)
      Game.scenario_room_npcs(@data).find { |n| n['id'] == id } || flunk("no npc #{id}")
    end

    def earned(game)
      Array(game.reload.player_state.dig('deduction', 'earned'))
    end

    def strings_in(node, out = [])
      case node
      when Hash then node.each { |k, v| out << k.to_s; strings_in(v, out) }
      when Array then node.each { |v| strings_in(v, out) }
      else out << node.to_s
      end
      out
    end

    # Every string the browser is sent with the page, the scenario data and the object's room.
    def sent_texts(game, room_id)
      [game_url(game), scenario_game_url(game), room_game_url(game, room_id: room_id)].flat_map do |url|
        get url
        follow_redirect! if response.redirect?
        assert_equal 200, response.status, "#{url.split('/').last}: request failed"
        response.media_type == 'application/json' ? strings_in(response.parsed_body) : [response.body]
      end
    end

    # The secrets a break-in object holds: its PIN, or the password of the account that signs in at it.
    def codes_of(obj)
      case obj['lockType']
      when 'pin' then [obj['requires']]
      when 'login'
        people = Array(obj.dig('access', 'people')).map { |p| npc(p).dig('creds', 'password') }
        roles = Array(obj.dig('access', 'roles'))
        accounts = Game.scenario_room_npcs(@data).select { |n| roles.include?(n['role']) }
        people + accounts.map { |n| n.dig('creds', 'password') || n['password'] }
      else []
      end.compact.map(&:to_s).reject(&:empty?)
    end

    def carries?(texts, value)
      return texts.any? { |t| t.match?(/(?<![0-9])#{value}(?![0-9])/) } if value.match?(/\A\d+\z/)

      texts.any? { |t| t.include?(value) }
    end

    def breakin(game, suspect, topic)
      post deduction_breakin_game_url(game), params: { suspect: suspect, topic: topic }, as: :json
      assert_response :success
      assert_empty strings_in(response.parsed_body) & SECRET_KEYS, "#{suspect}: a secret key in the reply"
      response.parsed_body
    end

    def open!(game, obj)
      game.reload
      if SESSIONS.key?(obj['id'])
        game.player_state['sessions'] = (game.player_state['sessions'] || {})
                                        .merge(obj['id'] => { 'id' => SESSIONS[obj['id']], 'via' => 'claim' })
      else
        game.player_state['unlockedObjects'] = Array(game.player_state['unlockedObjects']) | [obj['id']]
      end
      game.save!
    end

    test 'every suspect has a break-in object, locked, that holds no relic and no code' do
      relics = tc['relics'].values.flat_map { |r| r['items'] }
      assert_equal @data.dig('social', 'deduction', 'suspects').sort, tc['breakIns'].keys.sort
      tc['breakIns'].each do |s, entry|
        _, obj = placed(entry['object'])
        assert_equal true, obj['locked'], "#{entry['object']}: not locked"
        inside = Array(obj['contents']).map { |c| c['id'] }
        assert_empty inside & relics, "#{entry['object']}: holds a relic"
        assert_empty inside - [MARK_NOTES.dig(s, 0)].compact, "#{entry['object']}: holds more than its mark note"
      end
    end

    test 'each break-in is refused while shut; once open a picked topic gives one clue, once, never sent before' do
      tc['breakIns'].each do |s, entry|
        game = new_game
        room_id, obj = placed(entry['object'])
        topic = 'belongings'
        cell = TopicClues.tile_for_pick(game.scenario_data, Set.new(game.deduction_earned_cells), s, topic)
        assert cell, "#{s}: nothing to pick"
        clue = game.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt', 'tiles', s, topic, cell[/\d+\z/].to_i)
        clue_text = tc.dig('clues', clue, 'text')
        before = earned(game)

        body = breakin(game, s, topic)
        assert_equal({ 'found' => false, 'reason' => 'not_open' }, body.slice('found', 'reason'), "#{s}: while shut")
        assert_equal before, earned(game), "#{s}: shut, yet something was earned"

        texts = sent_texts(game, room_id)
        # The cell id is authored and public; what it holds is the deal, and no deal key may be sent.
        # ("guilty" is also the authored verdictNoun key, so the deal's own keys are checked here.)
        assert_empty texts & %w[dealt undealt seed lies], "#{s}: a deal key sent before the break-in"
        assert_not game.reload.player_state.dig('deduction', 'origins', cell), "#{s}: #{cell} has an origin before the break-in"
        codes_of(obj).each { |c| assert_not carries?(texts, c), "#{entry['object']}: its code is sent while shut" }

        open!(game, obj)
        body = breakin(game, s, topic)
        assert_equal true, body['found'], "#{s}: nothing found once open"
        assert_equal [cell], body['facts'].keys, "#{s}: not the picked topic's clue"
        assert_includes earned(game), cell
        assert_equal 1, earned(game).count(cell)
        assert_equal entry['name'], game.deduction_origin(cell)&.dig('place'), "#{s}: origin place"
        assert clue_text.present?, "#{s}: the dealt clue has no text"

        again = breakin(game, s, 'location')
        assert again['repeat'], "#{s}: a second break-in was not a replay"
        assert_equal [cell], again['facts'].keys, "#{s}: the replay gave another clue"
        assert_equal before.size + 1, earned(game).size, "#{s}: the replay earned more"
      end
    end

    test 'the four mark notes are takeable, carry their mark, and hold no code, relic or role' do
      relic_names = tc['relics'].values.map { |r| r['name'] }
      roles = @data['playerRoles'].map { |r| r['name'] }
      MARK_NOTES.each do |s, (id, holder)|
        _, note = placed(id)
        _, box = placed(holder)
        assert Array(box['contents']).any? { |c| c['id'] == id }, "#{id}: not in #{holder}"
        assert_equal true, note['takeable'], "#{id}: not takeable"
        assert_equal ["r_#{s}_mark"], note['revealsFacts'], "#{id}: wrong mark"
        assert_no_match(/\d{3,}/, note['text'].to_s, "#{id}: carries a number")
        (relic_names + roles).each { |w| assert_not note['text'].to_s.downcase.include?(w.downcase), "#{id}: names #{w}" }
      end
      awarded = Game.scenario_room_npcs(@data).flat_map { |n| Array(n['itemsHeld']) } +
                @data['rooms'].values.flat_map { |r| Array(r['objects']) }
      queue = awarded.dup
      count = Hash.new(0)
      until queue.empty?
        item = queue.shift
        Array(item['revealsFacts']).each { |f| count[f] += 1 }
        queue.concat(Array(item['contents']))
      end
      # R1: the camp's mast logger shows one of the marks as well as its note does.
      paths = Hash.new(1).merge('ito' => 2)
      MARK_NOTES.each_key { |s| assert_equal paths[s], count["r_#{s}_mark"], "r_#{s}_mark: unexpected number of award paths" }
    end

    test 'a mark is not granted before its note is taken, and is once it is' do
      MARK_NOTES.each do |s, (id, holder)|
        game = new_game
        room_id, note = placed(id)
        _, box = placed(holder)
        mark = "tc_mark_#{s}"
        assert_not game.reload.player_state.dig('globalVariables', mark), "#{mark}: granted at the start"
        open!(game, box)
        game.reload.update!(player_state: game.player_state.merge('currentRoom' => room_id))
        assert_not game.reload.player_state.dig('globalVariables', mark), "#{mark}: granted by opening #{holder}"

        params = { action_type: 'add', item: note.slice('type', 'id', 'name') }
        params[:source_pc_id] = holder if SESSIONS.key?(holder) || box['lockType'] == 'login'
        if params[:source_pc_id] && !SESSIONS.key?(holder)
          game.reload
          game.player_state['sessions'] = (game.player_state['sessions'] || {})
                                          .merge(holder => { 'id' => 'solheim', 'via' => 'claim' })
          game.save!
        end
        post inventory_game_url(game), params: params, as: :json
        assert_equal 200, response.status, "#{id}: the take was refused"
        assert_equal true, game.reload.player_state.dig('globalVariables', mark), "#{mark}: not granted once #{id} was taken"
        others = (MARK_NOTES.keys - [s]).select { |o| game.player_state.dig('globalVariables', "tc_mark_#{o}") }
        assert_empty others, "#{id} granted another mark"
      end
    end
  end
end
