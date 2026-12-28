# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/mission_render_stub'

# The text a new lodge game sends the page (bootstrap and every room), checked three ways:
#   a) no string gated on a global holds a lock code, an account password or recovery answer, or a dealt clue;
#   b) between cultist deals of one render, only the opening clue and the in-sight object clues differ;
#   c) no starting global value differs between those deals.
#
# Rule for this file: failure messages hold paths, ids, field names and counts only. Never a value, and never
# assert_equal on one.
#
# One story file is closed to this test. The server reads every NPC's story while building a payload, so
# InkStoryFile is told that story does not exist (see setup).
module BreakEscape
  class LodgeServedLeakTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include ::MissionRenderStub

    render_stub :lodge_served_leak_render

    SCENARIO = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    CLOSED_STORY = 'secretary_line'
    GAMES = [[1, 3], [2, 7], [3, 11]].freeze # [render seed, deal seed]
    DIFF_DEALS = [3, 7, 11, 5].freeze        # deal seeds over render 1

    GATE_KEYS = %w[condition whenGlobal showIf revealOnGlobal hiddenIf when].freeze
    # Fields that name things for the engine; the player does not read them
    STRUCTURE_KEYS = (GATE_KEYS + %w[eventPattern targetKnot conversationMode completeTask skipTask unlockTask npc npcs
                                     global startOnGlobal cancelOnGlobal holdWhileGlobal on id type sprite texture
                                     sound music track key icon voice style spriteSheet untilGlobal]).freeze

    setup do
      @closed = %i[confined compiled_json ink_source].to_h do |name|
        original = InkStoryFile.method(name)
        InkStoryFile.define_singleton_method(name) do |path, *args|
          path.to_s.include?(CLOSED_STORY) ? nil : original.call(path, *args)
        end
        [name, original]
      end
    end

    teardown do
      @closed.each { |name, original| InkStoryFile.define_singleton_method(name, original) }
    end

    test 'no global-gated served string holds a sign-in, a code or a dealt clue' do
      quietly do
        faults = []
        GAMES.each do |render_seed, deal_seed|
          game = build(render_seed, deal_seed)
          answers = answer_patterns(game.scenario_data)
          clues = clue_texts(game.scenario_data)
          assert answers.any?, "render #{render_seed}: no answers found"
          assert clues.any?, "render #{render_seed}: no dealt clue texts found"

          strings = payloads(game).flat_map { |where, body| gated_strings(body, "#{where}:") }
          assert strings.any?, "render #{render_seed}: no global-gated string is served"
          strings.each do |path, text|
            answers.each { |id, pattern| faults << "#{path} holds #{id}" if pattern.match?(text) }
            held = clues.any? { |clue| text.include?(clue) || (text.size >= 12 && clue.include?(text)) }
            faults << "#{path} holds a dealt clue" if held
          end
        end
        assert faults.empty?, faults.uniq.first(30).join("\n")
      end
    end

    test 'between cultist deals only the opening clue and in-sight object clues differ' do
      quietly do
        games = DIFF_DEALS.map { |deal_seed| build(1, deal_seed) }
        suspects = games.first.scenario_data.dig('social', 'deduction', 'suspects').to_a
        ids = suspects.map { |s| s.is_a?(Hash) ? s['id'] : s }
        ids = games.first.scenario_data['rooms'].values.flat_map { |r| r['npcs'].to_a.map { |n| n['id'] } } if ids.empty?
        roles = games.map { |game| ids.select { |id| game.send(:deduction_guilty?, id) } }
        assert roles.uniq.size > 1, 'every deal seed gave the same roles, so the comparison checks nothing'

        opening = games.flat_map { |game| game.send(:deduction_earned_cells) }.uniq
        in_sight = TopicObjectTexts.entries(games.first.scenario_data).select { |_id, entry| entry['inSight'] == true }
        served = games.map do |game|
          payloads(game).flat_map { |where, body| leaves(body, "#{where}:").to_a }.to_h
        end
        allowed = lambda do |path|
          next opening.any? { |cell| path.include?("intelFacts.#{cell}.") } if path.start_with?('bootstrap:')

          in_sight.any? do |id, entry|
            field = entry['field'].is_a?(String) ? entry['field'] : TopicObjectTexts::DEFAULT_FIELD
            path.end_with?("[#{id}].#{field}")
          end
        end
        differing = served.map(&:keys).reduce(:|).reject { |path| served.map { |game| game[path] }.uniq.size == 1 }
        # Each game has its own database row, so its own id and times
        differing.reject! { |path| path.match?(/[.:](gameId|game_id|createdAt|updatedAt|startedAt)\z/) }
        faults = differing.reject { |path| allowed.call(path) }
        assert faults.empty?, "#{faults.size} served paths vary by deal:\n#{faults.first(30).join("\n")}"
      end
    end

    test 'no starting global value differs between cultist deals' do
      quietly do
        globals = DIFF_DEALS.map { |deal_seed| fetch(build(1, deal_seed), 'scenario').fetch('globalVariables') }
        assert globals.first.any?, 'the bootstrap has no globalVariables'
        moved = globals.map(&:keys).reduce(:|).reject { |name| globals.map { |g| g[name] }.uniq.size == 1 }
        assert moved.empty?, "globals that vary by deal: #{moved.join(', ')}"
      end
    end

    private

    # An exception message can quote the scenario, so only its class and line are passed on
    def quietly
      Rails.logger.silence(::Logger::UNKNOWN) { yield }
    rescue StandardError => e
      here = e.backtrace.to_a.find { |line| line.include?('lodge_served_leak_test') }.to_s[/:\d+/]
      raise "#{e.class} at line #{here} (message withheld)", cause: nil
    end

    def render(seed)
      previous = srand(seed)
      JSON.parse(ScenarioBinding.render(File.read(SCENARIO)))
    ensure
      srand(previous)
    end

    def build(render_seed, deal_seed)
      Thread.current[:lodge_served_leak_render] = render(render_seed)
      mission = Mission.find_by(name: 'eh_lodge') ||
                Mission.create!(name: 'eh_lodge', display_name: 'The Lodge', difficulty_level: 1)
      DeductionDeal.stub(:new_seed, deal_seed) do
        Game.create!(mission: mission, player: break_escape_demo_users(:test_user))
      end
    end

    def fetch(game, suffix)
      get "/break_escape/games/#{game.id}/#{suffix}", as: :json
      assert response.status == 200, "GET #{suffix} answered #{response.status}"
      response.parsed_body
    end

    # { "bootstrap" or "room/<id>" => body }, with every room unlocked
    def payloads(game)
      out = { 'bootstrap' => fetch(game, 'scenario') }
      rooms = game.reload.scenario_data['rooms'].keys
      game.player_state['unlockedRooms'] = rooms
      game.save!(validate: false)
      rooms.each { |room| out["room/#{room}"] = fetch(game, "room/#{room}") }
      out
    end

    def each_hash(node, path, &block)
      case node
      when Hash
        block.call(path, node)
        node.each { |key, value| each_hash(value, "#{path}.#{key}", &block) }
      when Array
        node.each_with_index { |value, i| each_hash(value, "#{path}[#{name_of(value, i)}]", &block) }
      end
    end

    def name_of(value, index)
      value.is_a?(Hash) && value['id'].is_a?(String) ? value['id'] : index
    end

    def leaves(node, path, out = {})
      case node
      when Hash then node.each { |key, value| leaves(value, path.end_with?(':') ? "#{path}#{key}" : "#{path}.#{key}", out) }
      when Array then node.each_with_index { |value, i| leaves(value, "#{path}[#{name_of(value, i)}]", out) }
      else out[path] = node
      end
      out
    end

    # Gated by a condition of its own or by the global event that fires it. Not by any key ending "Globals": the
    # bootstrap root has exportGlobals, which would gate the whole bootstrap.
    def gated?(hash)
      (hash.keys & GATE_KEYS).any? || hash['eventPattern'].to_s.start_with?('global_variable_changed') ||
        hash['on'].to_s.start_with?('global')
    end

    # [[path, text]] for every player-readable string under a gated hash
    def gated_strings(body, prefix)
      out = []
      each_hash(body, prefix) { |path, hash| readable_strings(hash, path, out) if gated?(hash) }
      out.uniq
    end

    def readable_strings(node, path, out)
      case node
      when Hash
        node.each { |key, value| readable_strings(value, "#{path}.#{key}", out) unless STRUCTURE_KEYS.include?(key) }
      when Array then node.each_with_index { |value, i| readable_strings(value, "#{path}[#{name_of(value, i)}]", out) }
      when String then out << [path, node]
      end
    end

    # { answer id => bounded pattern }. Answers under three characters match by chance and are left out.
    def answer_patterns(data)
      answers = {}
      each_hash(data, '') do |_path, hash|
        if %w[pin password].include?(hash['lockType']) && hash['requires'].is_a?(String)
          answers["lock:#{hash['id']}.requires"] = hash['requires']
        end
        creds = hash['creds']
        next unless creds.is_a?(Hash)

        answers["account:#{hash['id']}.password"] = creds['password'].to_s
        creds['recovery'].to_h.each { |question, value| answers["account:#{hash['id']}.recovery.#{question}"] = value.to_s }
      end
      answers.reject { |_id, value| value.strip.size < 3 }
             .transform_values { |value| /(?<![[:alnum:]])#{Regexp.escape(value)}(?![[:alnum:]])/i }
    end

    def clue_texts(data)
      deduction = data.dig('social', 'deduction').to_h
      topic = deduction['topicClues'].to_h
      texts = topic['objectTexts'].to_h.values.flat_map { |e| e['texts'].to_h.values }
      texts += topic['postTexts'].to_h.values.flat_map { |e| e['texts'].to_h.values + e['words'].to_h.values }
      roles = deduction['roleSets'].to_h
      texts += roles['texts'].to_a.flat_map { |t| [t['mark'], *t['clean'].to_h.values] }
      texts += roles['hearsay'].to_a.flat_map { |h| h['said'].to_h.values }
      texts += data.dig('social', 'intelFacts').to_h.filter_map { |id, f| f['text'] if id.start_with?('tc_') }
      texts.grep(String).select { |text| text.size >= 12 }.uniq
    end
  end
end
