# frozen_string_literal: true

require 'test_helper'

# EH1 lodge favours: each guest's thank-you tool, the extra blank cards, the lasting effects of a favour and what the
# browser is told at the start. Runs on the real eh_lodge scenario, read through each test's own game.
#
# Rule for this file: no dealt value, code or guilty member is printed or put in a failure message. Assert with a
# boolean and a fixed message, so Minitest never dumps scenario data.
module BreakEscape
  module LodgeFavours
    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    ROLES = %w[examiner technician con_artist private_eye].freeze
    GUESTS = %w[menon quayle wrona hargreaves oduya].freeze

    def self.by_role(usual, other, others)
      ROLES.to_h { |role| [role, others.include?(role) ? other : usual] }
    end

    # Guest => role => the tool ids that role is given (side-quests/CONTRACT_V4.md).
    TOOLS = {
      'menon' => by_role(%w[lodge_copier_menon], %w[lodge_blank_menon_a lodge_blank_menon_b], %w[con_artist])
                   .merge('examiner' => %w[lodge_mythos_menon]),
      'quayle' => by_role(%w[lodge_blank_quayle_a lodge_blank_quayle_b],
                          %w[lodge_blank_quayle_a lodge_blank_quayle_b lodge_blank_quayle_c lodge_blank_quayle_d],
                          %w[con_artist]),
      'wrona' => by_role(%w[lodge_picks_wrona], %w[lodge_flask_wrona], %w[examiner]),
      'hargreaves' => by_role(%w[lodge_cracker_hargreaves], %w[lodge_brandy_hargreaves], %w[examiner]),
      'oduya' => by_role(%w[lodge_prints_oduya], %w[lodge_firstaid_oduya], %w[examiner private_eye technician])
    }.freeze
    TYPES = { 'lodge_mythos_menon' => 'text_file', 'lodge_copier_menon' => 'rfid_cloner', 'lodge_picks_wrona' => 'lockpick',
              'lodge_cracker_hargreaves' => 'pin-cracker', 'lodge_prints_oduya' => 'fingerprint_kit' }.freeze

    FAVOUR_GLOBALS = (GUESTS.product(%w[yes no done tool forfeit]).map { |s, k| "lodge_fav_#{s}_#{k}" } +
                      %w[door_open alarm_off kwame_wet kwame_lied pump_off till_pw mail_open mail_left]
                        .map { |k| "lodge_fav_#{k}" }).freeze
    LASTING = %w[door_open alarm_off kwame_wet pump_off mail_open].map { |k| "lodge_fav_#{k}" }.freeze

    def self.rendered
      @rendered ||= ScenarioBinding.render(File.read(PATH)).to_s
    end

    def tool_ids(guest)
      TOOLS.fetch(guest).values.flatten.uniq
    end

    def new_game(role: 'examiner', seed: 1)
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                      scenario_data: JSON.parse(LodgeFavours.rendered))
      game.deal_topic_clues!(seed: seed, strict: true)
      game.save!
      assert game.choose_player_role!(role)[:status] == :ok, "#{role}: the role is taken"
      game
    end

    def npc_and_room(game, npc_id)
      game.scenario_data['rooms'].each do |room_id, room|
        npc = Array(room['npcs']).find { |n| n['id'] == npc_id }
        return [npc, room_id] if npc
      end
      flunk "#{npc_id}: not in any room"
    end

    def guest_npc(game, guest)
      npc_and_room(game, "ded_l_#{guest}").first
    end

    def held_entry(game, guest, id)
      Array(guest_npc(game, guest)['itemsHeld']).find { |i| i['id'] == id }
    end
  end

  # FIX7: two rows under each guest favour aim. The piece row ticks at the hand-in after a yes or a no; the errand row
  # opens on a yes only, ticks when the errand is done first, and is skipped quietly if the piece is handed in first.
  class LodgeFavourRowsTest < ActiveSupport::TestCase
    ROW_GUESTS = {
      'menon' => ['Ravi Menon', 'Take it to the terrace rail and hold it up for his photo', 'His gift, when you hand it over'],
      'quayle' => ['Prof. Quayle', 'Go to the library lectern and read the old words aloud', 'Raffle cards, at the hand-in'],
      'wrona' => ['Tomasz Wrona', 'Go to the sea steps door and free the storm bar', 'What he promised, at the hand-in'],
      'hargreaves' => ['Mei Lin Hargreaves', 'Go to the bar and ask Kwame to fetch her field notebook',
                       'What she promised, at the hand-in'],
      'oduya' => ['Delphine Oduya', 'Go to the Great Hall and silence the flood alarm', 'What she promised, at the hand-in']
    }.freeze

    PIECE_REWARDS = {
      'menon' => 'His thanks (his gift needs the job done too)',
      'quayle' => 'Her thanks (the raffle cards need the job done too)',
      'wrona' => 'His thanks (his gift needs the job done too)',
      'hargreaves' => 'Her thanks (her gift needs the job done too)',
      'oduya' => 'Her thanks (her gift needs the job done too)'
    }.freeze

    def data
      @data ||= JSON.parse(LodgeFavours.rendered)
    end

    def aim(guest)
      data['objectives'].find { |a| a['aimId'] == "lodge_fav_#{guest}_aim" }
    end

    def trigger(id)
      data['triggers'].find { |t| t['id'] == id }
    end

    def handler_mappings
      data['rooms'].each_value do |room|
        npc = Array(room['npcs']).find { |n| n['id'] == 'ded_l_handler' }
        return npc['eventMappings'] if npc
      end
      flunk 'ded_l_handler: not in any room'
    end

    # The favour rows close their block; rows about other things (the ringing text) may follow it.
    private def handler_mappings_to_last_favour
      last = handler_mappings.rindex { |m| m.to_json.include?('lodge_fav_') }
      assert last, 'the handler has favour rows'
      handler_mappings[0..last]
    end

    test 'each favour aim opens on an answer and says the tool comes at the hand-in' do
      ROW_GUESTS.each do |guest, (name, _errand, _reward)|
        a = aim(guest)
        assert a['title'] == "#{name}'s favour", "#{guest}: aim title"
        assert a['unlockCondition'] == { 'globalVariable' => "lodge_fav_#{guest}_asked" }, "#{guest}: aim opens on _asked"
        assert a['description'].include?('when you hand the piece over'), "#{guest}: aim says when the tool comes"
        assert data['globalVariables']["lodge_fav_#{guest}_asked"] == false, "#{guest}: _asked declared false"
      end
    end

    test 'the piece row comes first, is required, and reads take-it-back once held or handed' do
      ROW_GUESTS.each do |guest, (name, _errand, _reward)|
        piece = aim(guest)['tasks'].first
        assert piece['taskId'] == "lodge_fav_#{guest}_task", "#{guest}: piece row first"
        assert piece['title'] == "Find #{name}'s keepsake", "#{guest}: piece row title"
        assert !piece['optional'], "#{guest}: piece row not optional"
        assert piece['reward'] == PIECE_REWARDS[guest], "#{guest}: piece row reward"
        assert piece['lostWhenKO'] == "ded_l_#{guest}", "#{guest}: piece row lost on KO"
        twg = piece['titleWhenGlobal']
        take = "Take what you found to #{name}"
        assert twg["pq_ded_l_#{guest}_ready"] == take && twg["pq_ded_l_#{guest}_handed"] == take, "#{guest}: take rows"
        w_keys = twg.keys.select { |k| k.start_with?("lodge_fav_#{guest}_w_") }
        assert w_keys.any?, "#{guest}: piece rows kept"
        shortest_w = w_keys.map(&:length).min
        assert ["pq_ded_l_#{guest}_ready", "pq_ded_l_#{guest}_handed"].all? { |k| k.length < shortest_w },
               "#{guest}: take keys sort first in jsonb"
      end
    end

    test 'the errand row is locked, optional, carries the tool and skips as not done' do
      ROW_GUESTS.each do |guest, (_name, errand, reward)|
        job = aim(guest)['tasks'][1]
        assert job['taskId'] == "lodge_fav_#{guest}_job", "#{guest}: errand row second"
        assert job['title'] == errand, "#{guest}: errand title"
        assert job['status'] == 'locked' && job['optional'] == true, "#{guest}: errand locked and optional"
        assert job['reward'] == reward, "#{guest}: errand reward words"
        assert [job['title'], job['reward']].all? { |s| s.length <= 60 }, "#{guest}: errand words fit"
        assert job['skippedLabel'] == 'not done', "#{guest}: skipped label"
        assert job['lostWhenKO'] == "ded_l_#{guest}", "#{guest}: errand lost on KO"
        lost = ["lodge_fav_#{guest}_off"] + %w[beaten seen wronged].map { |k| "pq_ded_l_#{guest}_#{k}" }
        assert job['lostWhenGlobal'].keys.sort == lost, "#{guest}: errand lost globals"
        assert aim(guest)['tasks'].first['lostWhenGlobal'].keys.sort == lost, "#{guest}: piece lost globals"
      end
    end

    test 'a fight closes each job where it is started, and leaves putting things back open' do
      objects = data['rooms'].values.flat_map { |r| Array(r['objects']) }.to_h { |o| [o['id'], o] }
      starts = { 'menon' => ['lodge_terrace_rail', 'Take the photo'], 'quayle' => ['lodge_lectern_kept_page', 'Read it aloud'],
                 'wrona' => ['lodge_sea_door_bar', 'Free the bar'], 'oduya' => ['lodge_flood_alarm', 'Silence alarm'] }
      starts.each do |guest, (id, label)|
        gate = "!globalVars.lodge_fav_#{guest}_off"
        rows = Array(objects.fetch(id)['triggerOnInteract']).select { |r| r['confirmLabel'] == label }
        assert rows.any? && rows.all? { |r| r['condition'].to_s.split(' && ').include?(gate) }, "#{guest}: job start gated"
      end
      page = objects.fetch('lodge_lectern_kept_page')['triggerOnInteractWhen']
      assert page.split(' && ').include?('!globalVars.lodge_fav_quayle_off'), 'quayle: the page reads as usual after a fight'
      { 'lodge_sea_door_bar' => 'Bar the door', 'lodge_flood_alarm' => 'Switch it on' }.each do |id, label|
        row = Array(objects.fetch(id)['triggerOnInteract']).find { |r| r['confirmLabel'] == label }
        assert row && !row['condition'].include?('_off &&') && !row['condition'].include?('lodge_fav_wrona_off') &&
               !row['condition'].include?('lodge_fav_oduya_off'), "#{id}: putting it back is not gated on a fight"
      end
      ink = File.read(Engine.root.join('scenarios/eh_lodge/ink/ded_l_barman.ink'))
      live = ink[/=== function kwame_errand_live\(\) ===\s*\n\s*~ return ([^\n]*)/, 1].to_s
      assert live.split(' and ').include?('not lodge_fav_hargreaves_off'), 'hargreaves: Kwame\'s errand gated'
    end

    # Object conditions are plain globalVars logic (!, &&, ||), which reads the same in Ruby.
    def holds?(condition, on)
      expr = condition.to_s.gsub(/globalVars\.(\w+)/) { on.include?(Regexp.last_match(1)) ? 'true' : 'false' }
      assert expr.match?(/\A(true|false|[!&| ()])+\z/), 'a plain condition'
      eval(expr) # rubocop:disable Security/Eval
    end

    test 'a knocked-out or fought guest\'s job is not offered at any of the five job places' do
      objects = data['rooms'].values.flat_map { |r| Array(r['objects']) }.to_h { |o| [o['id'], o] }
      npcs = data['rooms'].values.flat_map { |r| Array(r['npcs']) }.to_h { |n| [n['id'], n] }
      places = { 'menon' => 'lodge_terrace_rail', 'quayle' => 'lodge_lectern_kept_page', 'wrona' => 'lodge_sea_door_bar',
                 'oduya' => 'lodge_flood_alarm' }
      offers = ['Take the photo', 'Read it aloud', 'Free the bar', 'Silence alarm']
      bring = 'Menon wants the piece in the photo. Bring it here first.'
      assert ROW_GUESTS.size == 5, 'five guests'
      ROW_GUESTS.each_key do |guest|
        down = "ded_l_#{guest}_down"
        assert npcs.fetch("ded_l_#{guest}")['globalVarOnKO'] == down, "#{guest}: a knock-out sets _down"
        next unless places.key?(guest)

        object = objects.fetch(places[guest])
        yes = ["lodge_fav_#{guest}_yes"]
        [[], ["pq_ded_l_#{guest}_ready"]].each do |held|
          [down, "lodge_fav_#{guest}_off"].each do |gone|
            rows = Array(object['triggerOnInteract']).select { |r| holds?(r['condition'], yes + held + [gone]) }
            assert rows.none? { |r| offers.include?(r['confirmLabel']) || r['message'] == bring }, "#{guest}: no job (#{gone})"
            assert rows.size == (guest == 'quayle' ? 0 : 1), "#{guest}: only the plain look (#{gone})"
          end
        end
        live = Array(object['triggerOnInteract']).select { |r| holds?(r['condition'], yes + ["pq_ded_l_#{guest}_ready"]) }
        assert live.any? { |r| offers.include?(r['confirmLabel']) }, "#{guest}: the job is offered while they are up"
      end
      page = objects.fetch('lodge_lectern_kept_page')['triggerOnInteractWhen']
      assert !holds?(page, %w[lodge_fav_quayle_yes ded_l_quayle_down]), 'quayle: the page reads as usual'
      { 'lodge_sea_door_bar' => ['Bar the door', %w[lodge_fav_door_open ded_l_wrona_down lodge_fav_wrona_off]],
        'lodge_flood_alarm' => ['Switch it on', %w[lodge_fav_alarm_off ded_l_oduya_down lodge_fav_oduya_off]] }
        .each do |id, (label, on)|
        rows = Array(objects.fetch(id)['triggerOnInteract']).select { |r| holds?(r['condition'], on) }
        assert rows.any? { |r| r['confirmLabel'] == label }, "#{id}: putting it back still works"
      end
      ink = File.read(Engine.root.join('scenarios/eh_lodge/ink/ded_l_barman.ink'))
      live = ink[/=== function kwame_errand_live\(\) ===\s*\n\s*~ return ([^\n]*)/, 1].to_s
      assert live.split(' and ').include?('not ded_l_hargreaves_down'), 'hargreaves: Kwame\'s errand gated'
      assert data['globalVariables']['ded_l_hargreaves_down'] == false, 'hargreaves: _down declared for the ink'
    end

    test 'triggers set _asked, tick the errand before the hand-in and tick the piece at the hand-in' do
      ROW_GUESTS.each_key do |guest|
        %w[yes no].each do |answer|
          t = trigger("t_lodge_fav_#{guest}_asked_#{answer}")
          assert t && t['on'] == "global_variable_changed:lodge_fav_#{guest}_#{answer}", "#{guest}: asked on #{answer}"
          assert t['actions'] == [{ 'type' => 'set_global', 'key' => "lodge_fav_#{guest}_asked", 'value' => true }],
                 "#{guest}: asked action"
        end
        { "t_lodge_fav_#{guest}_job_done" => 'done', "t_lodge_fav_#{guest}_job_done_yes" => 'yes' }.each do |id, on|
          t = trigger(id)
          assert t && t['on'] == "global_variable_changed:lodge_fav_#{guest}_#{on}", "#{guest}: #{id} event"
          assert t['condition'].include?("globalVars.pq_ded_l_#{guest}_handed !== true"), "#{guest}: #{id} before hand-in"
          assert t['actions'] == [{ 'type' => 'complete_task', 'taskId' => "lodge_fav_#{guest}_job" }], "#{guest}: #{id}"
        end
        paid = trigger("t_lodge_fav_#{guest}_paid")
        assert paid['on'] == "global_variable_changed:pq_ded_l_#{guest}_handed", "#{guest}: paid on hand-in"
        assert paid['condition'] == "globalVars.lodge_fav_#{guest}_yes === true || globalVars.lodge_fav_#{guest}_no === true",
               "#{guest}: paid after yes or no"
        assert paid['actions'] == [{ 'type' => 'complete_task', 'taskId' => "lodge_fav_#{guest}_task" }], "#{guest}: paid"
      end
    end

    test 'the handler opens the errand on a yes and skips it at a hand-in with the errand undone, last in its list' do
      rows = handler_mappings_to_last_favour.last((7 * ROW_GUESTS.size) + 2)
      { 'gwen' => %w[steward lodge_fav_gwen_tool], 'kwame' => %w[barman pq_ded_l_barman_tool] }.each do |s, (pq, tool)|
        reload = rows.find { |m| m['completeTask'] == "lodge_fav_#{s}_task" }
        assert reload && reload['eventPattern'] == 'game_loaded' &&
               reload['condition'] == "globalVars.pq_ded_l_#{pq}_taken === true && globalVars.#{tool} === true",
               "#{s}: a reload ticks a task whose tool came first"
        t = trigger("t_lodge_fav_#{s}_paid_taken")
        assert t && t['on'] == "global_variable_changed:pq_ded_l_#{pq}_taken" && t['condition'] == "globalVars.#{tool} === true",
               "#{s}: _taken twin of the paid trigger"
      end
      ROW_GUESTS.each_key do |guest|
        job = "lodge_fav_#{guest}_job"
        opens = rows.select { |m| m['unlockTask'] == job }
        skips = rows.select { |m| m['skipTask'] == job }
        assert opens.map { |m| m['eventPattern'] }.sort == ["game_loaded", "global_variable_changed:lodge_fav_#{guest}_yes"],
               "#{guest}: errand opens on yes and on load"
        assert skips.map { |m| m['eventPattern'] }.sort == ["game_loaded", "global_variable_changed:pq_ded_l_#{guest}_handed"],
               "#{guest}: errand skips on hand-in and on load"
        assert skips.all? { |m| m['condition'].include?("globalVars.lodge_fav_#{guest}_done !== true") },
               "#{guest}: skip only with the errand undone"
        assert !data['triggers'].any? { |t| Array(t['actions']).any? { |a| a['type'] == 'skip_task' } }, 'no skip_task'
      end
    end

    test 'a hand-in with the errand undone forfeits the tool, and the errand row cannot tick after it' do
      ROW_GUESTS.each_key do |guest|
        flag = "lodge_fav_#{guest}_forfeit"
        assert data['globalVariables'][flag] == false, "#{guest}: forfeit declared false"
        t = trigger("t_lodge_fav_#{guest}_forfeit")
        assert t && t['on'] == "global_variable_changed:pq_ded_l_#{guest}_handed", "#{guest}: forfeit on hand-in"
        assert t['condition'] == "globalVars.lodge_fav_#{guest}_done !== true", "#{guest}: only with the errand undone"
        assert t['actions'] == [{ 'type' => 'set_global', 'key' => flag, 'value' => true }], "#{guest}: forfeit action"
      end
    end

    test 'a reload ticks the errand and piece rows a trigger missed, in the last mappings' do
      rows = handler_mappings_to_last_favour.last(3 * ROW_GUESTS.size)
      assert rows.all? { |m| m['eventPattern'] == 'game_loaded' && !m['condition'].include?('||') }, 'plain load mappings'
      ROW_GUESTS.each_key do |guest|
        fav = "globalVars.lodge_fav_#{guest}_"
        handed = "globalVars.pq_ded_l_#{guest}_handed === true"
        job = rows.select { |m| m['completeTask'] == "lodge_fav_#{guest}_job" }.map { |m| m['condition'] }
        assert job == ["#{fav}yes === true && #{fav}done === true && #{fav}forfeit !== true"], "#{guest}: errand row"
        piece = rows.select { |m| m['completeTask'] == "lodge_fav_#{guest}_task" }.map { |m| m['condition'] }
        assert piece == ["#{handed} && #{fav}yes === true", "#{handed} && #{fav}no === true"], "#{guest}: piece row"
      end
    end
  end

  class LodgeFavoursTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include LodgeFavours

    # Every room open and every guest met, so a refusal can only come from the item's own gate.
    def open_up!(game)
      game.reload
      game.player_state['unlockedRooms'] = game.scenario_data['rooms'].keys
      game.player_state['encounteredNPCs'] = (Array(game.player_state['encounteredNPCs']) +
                                              GUESTS.map { |s| "ded_l_#{s}" }).uniq
      game.save!
      game
    end

    def hand_in!(game, guest)
      game.reload
      (game.player_state['globalVariables'] ||= {})["pq_ded_l_#{guest}_handed"] = true
      game.save!
    end

    def take(game, guest, id)
      game.reload
      game.player_state['currentRoom'] = npc_and_room(game, "ded_l_#{guest}").last
      game.save!
      entry = held_entry(game, guest, id)
      post "/break_escape/games/#{game.id}/inventory",
           params: { action_type: 'add', item: entry.slice('id', 'type', 'name'), source_npc_id: "ded_l_#{guest}" },
           as: :json
      response.status
    end

    def copies(game, id)
      Array(game.reload.player_state['inventory']).count { |i| (i['scenarioData'] || i)['id'] == id || i['id'] == id }
    end

    test 'each tool is held by its giver, gated on that hand-in, with koDrop' do
      game = new_game
      GUESTS.each do |s|
        tool_ids(s).each do |id|
          entry = held_entry(game, s, id)
          assert !entry.nil?, "#{id}: held by #{s}"
          gate = entry['giveRequires']
          name = gate.is_a?(Hash) && gate.keys == ['serverGlobal'] ? gate['serverGlobal'] : nil
          name = name['name'] if name.is_a?(Hash)
          assert name == "pq_ded_l_#{s}_handed", "#{id}: gated on #{s}'s hand-in"
          assert entry['koDrop'] == true, "#{id}: koDrop"
          assert entry['type'] == TYPES.fetch(id, entry['type']), "#{id}: its type"
          assert entry['type'] == 'blank_card', "#{id}: a blank card" if id.include?('_blank_')
        end
      end
    end

    # One game per role: refused before the hand-in, given after it, never twice.
    LodgeFavours::ROLES.each do |role|
      test "#{role}: every giver's tool is refused before the hand-in, given after it, and not given twice" do
        game = open_up!(new_game(role: role))
        GUESTS.each do |s|
          ids = TOOLS.fetch(s).fetch(role)
          assert ids.any?, "#{role}: a tool from #{s}"
          ids.each do |id|
            assert take(game, s, id) == 422, "#{role} #{id}: refused before the hand-in"
            assert copies(game, id).zero?, "#{role} #{id}: nothing added"
          end
          hand_in!(game, s)
          ids.each do |id|
            status = take(game, s, id)
            assert status == 200, "#{role} #{id}: given after the hand-in (status #{status})"
            assert copies(game, id) == 1, "#{role} #{id}: in the inventory"
            take(game, s, id)
            assert copies(game, id) == 1, "#{role} #{id}: a second ask adds no second copy"
          end
        end
      end
    end

    # A card written on is used up: the server must not hand the same blank out again.
    test 'a used blank card is refused a second time' do
      game = open_up!(new_game(role: 'con_artist'))
      %w[menon quayle].each do |s|
        hand_in!(game, s)
        TOOLS.fetch(s).fetch('con_artist').each do |id|
          assert take(game, s, id) == 200, "#{id}: given"
          post "/break_escape/games/#{game.id}/inventory", params: { action_type: 'remove', item: { id: id } }, as: :json
          assert copies(game, id).zero?, "#{id}: used up"
          assert take(game, s, id) == 422, "#{id}: refused the second time"
        end
      end
    end

    # The role branch itself lives in the ink; this checks that the giver's compiled story has a give tag that
    # resolves, as NPCGameBridge.giveItem resolves it, to every tool in the table.
    test 'each giver\'s story has a give tag for every one of its tools' do
      game = new_game
      GUESTS.each do |s|
        npc = guest_npc(game, s)
        story = File.read(Engine.root.join(npc.fetch('storyPath')))
        tags = story.scan(/give_item:([\w-]+)(?:[|:]([\w ]+))?/).map { |type, sel| [type, sel&.strip&.downcase] }
        # Two tags on one line hand out two items, so the same tag twice resolves to the next match.
        reached = tags.flat_map do |type, selector|
          Array(npc['itemsHeld']).select do |i|
            i['type'] == type && (selector.nil? || [i['id'], i['opens_lock'], i['key_id'], i['name']]
                                                     .compact.map { |v| v.to_s.downcase }.include?(selector))
          end.map { |i| i['id'] }
        end
        missing = tool_ids(s) - reached
        assert missing.empty?, "#{s}: no give tag reaches #{missing.join(', ')}"
      end
    end

    test 'writableCards.extraBlanks lists exactly the blank cards the givers hold' do
      game = new_game
      main = game.writable_blank_id
      held = GUESTS.flat_map { |s| Array(guest_npc(game, s)['itemsHeld']) }
                   .select { |i| i['type'] == 'blank_card' && i['id'] != main }.map { |i| i['id'] }
      listed = game.scenario_data.dig('writableCards', 'extraBlanks')
      table = GUESTS.flat_map { |s| tool_ids(s) }.grep(/_blank_/)
      assert listed.is_a?(Array), 'extraBlanks is a list'
      assert listed.sort == held.sort, 'extraBlanks matches the blanks the givers hold'
      assert listed.sort == table.sort, 'and the contract table'
    end

    def sync!(game, globals)
      put "/break_escape/games/#{game.id}/sync_state",
          params: { currentRoom: game.scenario_data['startRoom'], globalVariables: globals }, as: :json
      assert response.successful?, "sync answers #{response.status}"
    end

    # Everything the server holds but the globals, plus the rooms' own lock flags.
    def world(game)
      game.reload
      { state: game.player_state.except('globalVariables'),
        tide: game.tide_events_state,
        tide_globals: game.player_state.fetch('globalVariables', {}).slice(*game.server_tide_global_names),
        locks: game.scenario_data['rooms'].transform_values { |r| r['locked'] } }
    end

    test 'the lasting effects of a favour leave the tide and the room locks as they were' do
      game = new_game
      config = JSON.generate(game.scenario_data.values_at('doom', 'tideEvents', 'tide'))
      freeze_time do
        sync!(game, {})
        LASTING.each do |name|
          assert !config.include?(name), "#{name}: no tide or doom setting reads it"
          before = world(game)
          sync!(game, { name => true })
          assert game.reload.player_state.dig('globalVariables', name) == true, "#{name}: the server took it"
          after = world(game)
          changed = before.keys.reject { |k| before[k] == after[k] }
          changed += before[:state].keys.reject { |k| before[:state][k] == after[:state][k] }
          assert changed.empty?, "#{name}: changed #{changed.join(', ')}"
        end
      end
    end

    test 'the favour globals are declared, all false' do
      declared = new_game.scenario_data['globalVariables']
      FAVOUR_GLOBALS.each do |name|
        assert declared.key?(name), "#{name}: declared"
        assert declared[name] == false, "#{name}: starts false"
      end
    end

    # Every (path => value) in the start data whose key belongs to this guest's favour.
    def favour_keys(game, guest)
      pattern = /lodge_fav_#{guest}(_|\z)|pq_ded_l_#{guest}(_|\z)/
      out = {}
      walk = lambda do |node, path|
        case node
        when Hash
          node.each do |k, v|
            here = "#{path}/#{k}"
            out[here] = v if k.to_s.match?(pattern)
            walk.call(v, here)
          end
        when Array then node.each_with_index { |v, i| walk.call(v, "#{path}[#{i}]") }
        end
      end
      walk.call(JSON.parse(JSON.generate(game.filtered_scenario_for_bootstrap)), 'bootstrap')
      walk.call(game.player_state, 'state')
      out
    end

    test 'what the browser is sent at the start about a favour does not differ by guilt' do
      GUESTS.each do |s|
        found = {}
        (1..60).each do |seed|
          game = new_game(seed: seed)
          guilty = TopicClues.dealt(game.scenario_data)['guilty'].include?("ded_l_#{s}")
          found[guilty] ||= favour_keys(game, s)
          break if found.size == 2
        end
        assert found.size == 2, "#{s}: a deal each way"
        with, without = found.values_at(true, false)
        assert with.any?, "#{s}: there are favour keys to compare"
        differing = (with.keys | without.keys).reject { |k| with.key?(k) && without.key?(k) && with[k] == without[k] }
        assert differing.empty?, "differs by guilt: #{differing.join(', ')}"
      end
    end

    # NEXT_ROWS item 16. The toast would double the fight tip.
    test 'at every fight difficulty no boss area attack has a hit message' do
      data = new_game.scenario_data
      blocks = []
      walk = lambda do |node|
        case node
        when Hash
          blocks << node if node['areaAttack'].is_a?(Hash)
          node.each_value { |v| walk.call(v) }
        when Array then node.each { |v| walk.call(v) }
        end
      end
      walk.call(data['rooms'])
      assert blocks.any?, 'there are boss area attacks'
      failed = %w[story standard hard].select do |dial|
        blocks.any? do |base|
          patches = Array(base['phases']).map { |p| p.dig('set', 'areaAttack') } + [base.dig('byDifficulty', dial, 'areaAttack')]
          patches.compact.inject(base['areaAttack']) { |acc, patch| acc.merge(patch) }['hitMessage'].to_s.strip != ''
        end
      end
      assert failed.empty?, "hit message at difficulty: #{failed.join(', ')}"
    end

    # Favour aims: one locked, optional, unscored aim per favour, a task with a reward, closed on the person's knock-out
    # (not Gwen or Kwame, who can't be knocked out), and a trigger that completes the task when the thank-you is given.
    test 'every favour has an unscored aim, a reward task and a trigger' do
      data = JSON.parse(LodgeFavours.rendered)
      favours = GUESTS.to_h { |s| [s, "ded_l_#{s}"] }.merge('gwen' => nil, 'kwame' => nil)
      aims = Array(data['objectives']).to_h { |a| [a['aimId'], a] }
      triggers = Array(data['triggers'])
      favours.each do |s, ko_npc|
        aim = aims["lodge_fav_#{s}_aim"]
        assert !aim.nil?, "#{s}: has a favour aim"
        assert aim['scored'] == false && aim['optional'] == true && aim['status'] == 'locked', "#{s}: aim locked, optional, unscored"
        task = Array(aim['tasks']).find { |t| t['taskId'] == "lodge_fav_#{s}_task" }
        assert !task.nil?, "#{s}: has a favour task"
        # FIX7: a guest's piece row is required (the aim completes at the hand-in); the errand row is the optional one.
        row_guest = LodgeFavourRowsTest::ROW_GUESTS.key?(s)
        assert task['scored'] == false && (row_guest || task['optional'] == true), "#{s}: task optional, unscored"
        assert task['reward'].is_a?(String) && !task['reward'].strip.empty?, "#{s}: task names a reward"
        assert task['lostWhenKO'] == ko_npc, "#{s}: lostWhenKO"
        if ko_npc
          seen = "pq_#{ko_npc}_seen"
          lost = task['lostWhenGlobal'].to_h
          # Not `_revealed`: that lands before the thank-you tool, so a given favour would first read as lost.
          assert lost.key?(seen) && !lost.key?("pq_#{ko_npc}_revealed"), "#{s}: lost once the reveal chat is over"
          assert data['globalVariables'].to_h.key?(seen), "#{s}: the reveal-seen global is declared"
        end
        fires = triggers.any? do |t|
          Array(t['actions']).any? { |a| a['type'] == 'complete_task' && a['taskId'] == task['taskId'] }
        end
        assert fires, "#{s}: a trigger completes the task"
      end
      scored = Array(data['objectives']).select { |a| a['aimId'].to_s.start_with?('lodge_fav_') && a['scored'] != false }
      assert scored.empty?, 'no favour aim is scored'
    end

    test 'a finished fight closes that guest\'s unpaid favour, asked or not, worded alike for all five' do
      game = new_game
      shapes = GUESTS.map do |s|
        id = "ded_l_#{s}"
        row = Array(guest_npc(game, s)['eventMappings']).last
        assert row['eventPattern'] == 'npc_hostile_state_changed', "#{s}: the last mapping waits for the fight to end"
        terms = row['condition'].split('&&').map(&:strip)
        assert terms == ["data.npcId === \"#{id}\"", 'data.isHostile === false', "!globalVars.pq_#{id}_handed"],
               "#{s}: own calm, not handed in"
        assert row['setGlobal'] == { "lodge_fav_#{s}_off" => true }, "#{s}: closes its own favour"
        assert row['onceOnly'] == false && row['cooldown'] == 0, "#{s}: every fight counts"
        row.except('condition', 'setGlobal')
      end
      assert shapes.uniq.length == 1, 'the five mappings differ only by guest'
    end

    # Closing a favour nobody asked for stays silent only while its aim can't be opened without the offer.
    test 'a guest\'s favour aim opens only once the favour has been asked for' do
      data = JSON.parse(LodgeFavours.rendered)
      GUESTS.each do |s|
        ref = /"lodge_fav_#{s}_(aim|task)"/
        gates = []
        walk = lambda do |node, gate|
          case node
          when Hash
            gate = node if node.key?('eventPattern') || node.key?('condition') || node.key?('trigger')
            own = node.reject { |_, v| v.is_a?(Hash) || (v.is_a?(Array) && v.any?(Hash)) }.to_json
            gates << gate.to_json if own.match?(/unlock/i) && own.match?(ref)
            node.each_value { |v| walk.call(v, gate) }
          when Array then node.each { |v| walk.call(v, gate) }
          end
        end
        walk.call(data, nil)
        # With no unlock at all, the aim opens only when its task moves, which is the hand-in itself.
        assert gates.all? { |g| g.match?(/pq_ded_l_#{s}_wants|lodge_fav_#{s}_yes/) }, "#{s}: every unlock waits for the ask"
        task = Array(data['objectives']).flat_map { |a| Array(a['tasks']) }.find { |t| t['taskId'] == "lodge_fav_#{s}_task" }
        assert !task['type'].to_s.start_with?('collect'), "#{s}: holding the piece alone moves no favour task"
        aim = Array(data['objectives']).find { |a| a['aimId'] == "lodge_fav_#{s}_aim" }
        gate = aim.dig('unlockCondition', 'globalVariable').to_s
        assert gate == "lodge_fav_#{s}_asked",
               "#{s}: the aim's own condition waits for the ask"
        compiled = File.read(Engine.root.join("scenarios/eh_lodge/ink/ded_l_#{s}.json"))
        assert !compiled.match?(/unlock_(aim|task):lodge_fav_/), "#{s}: the chat opens no favour aim itself"
      end
    end

    # The row names the piece and place: a global per guest and piece, picked by titleWhenGlobal and set by the
    # guest's ink on the yes.
    test 'each guest\'s task row has a title for all eight pieces, declared and set by the shared ink' do
      data = JSON.parse(LodgeFavours.rendered)
      tasks = Array(data['objectives']).flat_map { |a| Array(a['tasks']) }
      shared = File.read(Engine.root.join('scenarios/eh_lodge/ink/lodge_favours_shared.ink'))
      GUESTS.each do |s|
        titles = tasks.find { |t| t['taskId'] == "lodge_fav_#{s}_task" }['titleWhenGlobal'].to_h
        titles = titles.select { |k, _| k.start_with?("lodge_fav_#{s}_w_") } # FIX7 adds the take-it-back rows
        assert titles.size == 8, "#{s}: a title for each piece"
        assert titles.values.all? { |v| v.start_with?('Find the ') && v.include?(':') }, "#{s}: piece and place"
        rooms = ['Great Hall', 'foyer', 'vestry', 'cloakroom', 'office']
        vague = titles.values.count { |v| !rooms.include?(v.split(': ').last) }
        assert vague.zero?, "#{s}: #{vague} titles name more than the room"
        assert titles.values.uniq.size == 8, "#{s}: each piece reads differently"
        assert titles.keys.all? { |k| data['globalVariables'][k] == false }, "#{s}: globals declared false"
        assert titles.keys.all? { |k| shared.include?("set_global:#{k}:true") }, "#{s}: the shared ink sets each"
      end
    end

    # Mythos: the assistant keeps its count in mythos_tokens, 3200 at the start, 6400 for The Hacker (machines) and
    # the Con Artist (people), and the licence file on the library desk adds 1400 once.
    test 'Mythos tokens: the global, The Hacker\'s start and the licence file' do
      data = JSON.parse(LodgeFavours.rendered)
      assert data.dig('networkView', 'assistant', 'tokensGlobal') == 'mythos_tokens', 'networkView.assistant.tokensGlobal'
      assert data.dig('globalVariables', 'mythos_tokens') == 3200, 'mythos_tokens starts at 3200'
      roles = Array(data['playerRoles']).to_h { |r| [r['id'], r] }
      { 'technician' => 'machines', 'con_artist' => 'people' }.each do |id, use|
        assert roles.dig(id, 'startGlobals', 'mythos_tokens') == 6400, "#{id} starts with 6400"
        assert roles.dig(id, 'assistantUses') == [use], "#{id} uses Mythos on #{use} only"
      end
      others = roles.except('technician', 'con_artist').values
      assert others.all? { |r| r.dig('startGlobals', 'mythos_tokens').nil? }, 'every other role keeps the 3200'
      assert others.none? { |r| r.key?('assistantUses') }, 'every other role uses Mythos on both'
      file = Array(data.dig('rooms', 'lodge_library', 'objects')).find { |o| o['id'] == 'lodge_mythos_licence' }
      assert !file.nil?, 'the licence file is in the library'
      assert file['takeable'] == true, 'the licence file is takeable'
      assert file.dig('onPickup', 'addGlobal') == { 'mythos_tokens' => 1400 }, 'the licence file adds 1400'
    end
  end
end
