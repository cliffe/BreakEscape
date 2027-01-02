require 'test_helper'

module BreakEscape
  # R'lyeh's favours (FB4 PART D). The real mission render and the real server paths: a favour reads the same whoever was
  # guilty, and Ingrid's Wi-Fi box (the Hacker's own device id) can be hidden by either role without the two colliding.
  class Eh04FavoursTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = BreakEscape::Engine.root.join('scenarios/eh04_rlyeh/scenario.json.erb')
    PEOPLE = %w[solheim brooks bell ito karimi].freeze
    SPOT = 'mess_heater'.freeze
    PROOF = { 'planted' => 'kit_rogue_ap', 'inRoom' => 'mess',
              'whileGlobals' => { 'r_ap_clone_crew' => true, 'r_ap_portal_signin' => true } }.freeze

    setup { @data = JSON.parse(ScenarioBinding.render(File.read(PATH))) }

    def npc(id)
      @data['rooms'].each do |room_id, room|
        found = Array(room['npcs']).find { |n| n['id'] == id }
        return [room_id, found] if found
      end
      flunk "no NPC #{id}"
    end

    def gifts(id)
      Array(npc(id).last['itemsHeld']).select { |i| i.dig('giveRequires', 'serverGlobal') == "pq_#{id}_handed" }
    end

    def build(role, seed: 1)
      @game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                           scenario_data: @data.deep_dup)
      assert_equal :ok, @game.choose_player_role!(role)[:status]
      @game.reload.deal_topic_clues!(seed: seed)
      @game.save!
      patch_state do |state|
        state['unlockedRooms'] = @data['rooms'].keys
        state['encounteredNPCs'] = Array(state['encounteredNPCs']) | PEOPLE
      end
    end

    def patch_state
      state = @game.reload.player_state.deep_dup
      yield state
      @game.update!(player_state: state)
      @game.reload
    end

    def stand_in(room_id)
      patch_state { |state| state['currentRoom'] = room_id }
    end

    def held(id)
      Array(@game.reload.player_state['inventory']).count { |i| (i['scenarioData'] || i)['id'] == id }
    end

    def take(suspect, item)
      stand_in(npc(suspect).first)
      post inventory_game_url(@game), params: { action_type: 'add', source_npc_id: suspect,
                                                item: item.except('giveRequires', 'koDrop') }, as: :json
      response.successful?
    end

    # Ask, carry the keepsake in, hand it over. Returns the keepsake's id.
    def favour(suspect)
      stand_in(npc(suspect).first)
      asked = @game.do_relic_quest_ask!('suspect' => suspect)
      assert_equal true, asked[:body][:asked], "#{suspect}: #{asked[:body]}"
      relic = @game.relic_wanted_items(suspect).first
      patch_state { |state| (state['inventory'] ||= []) << { 'type' => 'notes', 'id' => relic, 'name' => 'Keepsake' } }
      result = @game.do_deduction_quest!('suspect' => suspect)
      assert_equal :ok, result[:status]
      assert_equal true, @game.reload.player_state.dig('globalVariables', "pq_#{suspect}_handed"),
                   "#{suspect}: #{result[:body].except(:case)}"
      # The bag itself is emptied by the client, which applies this effect
      removal = result[:body][:effects].as_json.flat_map { |e| e['actions'] }.find { |a| a['type'] == 'remove_item' }
      assert_equal relic, removal && removal['item'], "#{suspect}: the keepsake leaves the bag #{result[:body][:effects]}"
      relic
    end

    test 'request, warning, reward and doing are the same whoever was guilty' do
      covered = []
      quests = rewards = nil
      (1..60).each do |seed|
        break if covered.size == PEOPLE.size

        build('examiner', seed: seed)
        guilty = PEOPLE.select { |s| @game.send(:deduction_truth).dig(s, 'status') == DeductionEval::GUILTY }
        next if (guilty - covered).empty?

        covered |= guilty
        seen = @game.send(:deduction_client_case)['quests'].as_json
        quests ||= seen
        assert_equal quests, seen, "seed #{seed}: the quest words and hand-over warning"

        given = PEOPLE.to_h do |s|
          build('examiner', seed: seed)
          favour(s)
          names = gifts(s).select { |g| take(s, g) }.map { |g| g['id'] }
          assert_not_empty names, "#{s}: a reward is handed over"
          [s, names]
        end
        rewards ||= given
        assert_equal rewards, given, "seed #{seed}: the same rewards"
      end
      assert_equal PEOPLE.sort, covered.sort, 'each of the five was guilty in some seed'
    end

    test 'the Hacker hides their own box while the same-id gift is still unopened, and takes it back' do
      build('technician')
      assert_equal 1, held('kit_rogue_ap')
      stand_in('mess')
      hidden = @game.hide_device!('kit_rogue_ap', SPOT)
      assert_equal true, hidden[:ok], hidden.inspect
      assert_equal 0, held('kit_rogue_ap')
      back = @game.retrieve_device!('kit_rogue_ap')
      assert_equal true, back[:ok], back.inspect
      assert_equal 1, held('kit_rogue_ap')
    end

    test 'another role is refused the box before the hand-in, gets it after, and can use it' do
      build('examiner')
      box = gifts('solheim').find { |i| i['id'] == 'kit_rogue_ap' }
      assert_not take('solheim', box), 'refused before the favour'
      assert_equal 0, held('kit_rogue_ap')

      favour('solheim')
      assert take('solheim', box), response.body
      assert_equal 1, held('kit_rogue_ap')

      stand_in('mess')
      hidden = @game.hide_device!('kit_rogue_ap', SPOT)
      assert_equal true, hidden[:ok], hidden.inspect
      patch_state { |state| (state['globalVariables'] ||= {}).merge!(PROOF['whileGlobals']) }
      assert @game.capture_proof_holds?(PROOF), 'a catch made with the gift holds'
    end

    test "Ingrid's gift gives the Hacker the stand-in and no second box" do
      build('technician')
      favour('solheim')
      stand_in('mess')
      standin = gifts('solheim').find { |i| i['id'] == 'solheim_thermos' }
      assert take('solheim', standin), response.body
      assert_equal 1, held('solheim_thermos')
      assert_equal 1, held('kit_rogue_ap')
    end

    test "Jun's reward is his keylogger or a first-aid kit, refused before the hand-in" do
      build('examiner')
      offered = gifts('ito')
      assert_empty %w[ito_first_aid ito_keylogger] - offered.map { |i| i['id'] }, offered.map { |i| i['id'] }.inspect
      assert_not_includes offered.map { |i| i['type'] }, 'cake1', 'the cake is a find in the spares drawer now'
      logger = offered.find { |i| i['id'] == 'ito_keylogger' }
      assert_equal 'keylogger', logger['type']
      assert_equal true, logger['koDrop']
      kit = offered.find { |i| i['id'] == 'ito_first_aid' }
      assert_equal ['first_aid_kit1', 40, true], kit.values_at('type', 'healAmount', 'koDrop')

      assert_not take('ito', logger), 'refused before the favour'
      assert_equal 0, held('ito_keylogger')
      favour('ito')
      assert take('ito', logger), response.body
      assert_equal 1, held('ito_keylogger')
    end

    # "Where should I look for it?": every one of the five offers it, and all five give the same answer for each
    # keepsake (the answer names the room only, so it gives nothing away about who asked).
    test 'where to look: all five have the choice and the same eight sentences' do
      answers = PEOPLE.to_h do |s|
        compiled = File.read(PATH.dirname.join('ink', "r_#{s}.json"))
        assert_includes compiled, 'Where should I look for it?', "#{s}: the choice is in the compiled ink"
        [s, compiled.scan(/(?:Try|Look) [^"\\]+?\. That's where I last saw it\./).sort]
      end
      # One sentence per keepsake: eight, two of them in the captain's cabin, so seven different sentences.
      assert_equal 8, answers['solheim'].size, answers['solheim'].inspect
      assert_equal 7, answers['solheim'].uniq.size, answers['solheim'].inspect
      PEOPLE.each { |s| assert_equal answers['solheim'], answers[s], "#{s}: the same sentence for each keepsake" }
    end

    def favours_aim
      @data['objectives'].find { |a| a['aimId'] == 'r_favours' }
    end

    test 'each favour is a task with what it earns and when it is lost, the same for all five' do
      assert_equal favours_aim, @data['objectives'].last
      assert_equal true, favours_aim['optional']
      tasks = favours_aim['tasks']
      assert_equal PEOPLE.map { |s| "r_favour_#{s}" }, tasks.map { |t| t['taskId'] }

      PEOPLE.zip(tasks).each do |s, task|
        assert_equal %w[manual locked], task.values_at('type', 'status'), s
        assert_equal true, task['optional'], s
        assert_operator task['title'].length, :<=, 40, task['title']
        assert_operator task['reward'].to_s.length, :<=, 60, task['reward']
        assert_not_empty task['reward'].to_s, s
        assert_equal s, task['lostWhenKO']
        assert_equal({ "#{s}_doing_no" => 'You said no', "pq_#{s}_lost" => 'Too late', 'pq_finale' => 'Too late' },
                     task['lostWhenGlobal'])
        # The job half done: the row names only the keepsake. Handed over, it reads as it did at first.
        # Shorter flag first, as the saved game's key order has it.
        titles = task['titleWhenGlobal']
        assert_equal [ "pq_#{s}_handed", "#{s}_doing_done" ], titles.keys.sort_by { |k| [ k.length, k ] }
        assert_equal task['title'], titles["pq_#{s}_handed"]
        assert_match(/, now the keepsake\z/, titles["#{s}_doing_done"])
        assert_operator titles["#{s}_doing_done"].length, :<=, 40
        assert_equal false, task['endingCheck'], "#{s}: an open favour never holds the ending"

        ink = File.read(PATH.dirname.join('ink', "r_#{s}.ink"))
        assert_includes ink, "#unlock_task:r_favour_#{s}"
        assert_includes ink, "#complete_task:r_favour_#{s}"
        assert_not_includes ink, '#unlock_aim:r_favours' # it would open the first person's task too
      end
    end

    test 'a wrong code never locks a lock for good' do
      assert_equal true, @data['unlimitedTries']
    end

    test 'a lost favour gives no ready-to-hand-in hint' do
      PEOPLE.each do |s|
        timer = @data['timers'].find { |t| t['id'] == "fb4_ready_#{s}" }
        assert timer, "#{s}: ready timer"
        assert_includes timer['condition'], "globalVars.pq_#{s}_lost !== true", s
      end
    end

    test 'the favours add nothing to the possible score' do
      without = @data.deep_dup
      without['objectives'].reject! { |a| a['aimId'] == 'r_favours' }
      totals = [@data, without].map do |data|
        game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                            scenario_data: data.deep_dup)
        [game.total_aims, game.total_tasks]
      end
      assert_equal totals.last, totals.first
    end
  end
end
