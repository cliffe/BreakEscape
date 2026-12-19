# The shared "unchanged scenario" golden mechanism (docs/achitechture/OPS_LOG_ROWS_PLAN.md
# sections 10 and 12, build item 1). Every ops plan that must leave existing behaviour alone
# adds a fixture to test/fixtures/files/ops_unchanged/ and uses this; there is no second one.
#
# A fixture is JSON: a fixed script played through the real routes, and the answers and
# server state main gave when it was captured.
#
#   {
#     "name": "log_unlock_refusals", "description": "...",
#     "clock": "2026-01-15T12:00:00Z",          # frozen for the whole play (server times, token clocks)
#     "scenario": { ... },                      # scenario_data, built as the controller tests build it
#     "playerState": { ... },                   # seeded straight into the game (inventory, unlocked rooms)
#     "steps": [ { "id": "vault_wrong", "method": "POST", "path": "unlock", "params": { ... } } ],
#     "expected": { "answers": [ { "id": ..., "status": 422, "body": { ... } } ], "state": { ... } }
#   }
#
# "path" is relative to /break_escape/games/<id>/ ; the game id is replaced by "{game}" everywhere
# in the answers and the state, so two runs compare. See lib/tasks/ops_unchanged.rake for how to
# add a fixture and capture or replay it.
#
# Three normalisations (plan 12, build item 1), all applied when comparing:
#   1. every Game::ACCESS_STATE_DEFAULTS key that is empty in the live state and absent from the
#      fixture's state is dropped from the live state, so a new empty key needs no registration;
#   2. the clock is frozen (OpsGolden.play runs under travel_to), so server times and token
#      clocks are the same on every run;
#   3. the `referenced: true` mark Game#mark_referenced_objects! adds to a room object that something
#      else in the scenario names (card 20b, a client-only hint) is dropped from both sides' answers, as the
#      fixtures were captured before it existed.
#
# Capture is stable on an unchanged scenario: some templates draw per-render values
# (lodge_ask_* / lodge_push_* rolls, ScenarioBinding PINs and passwords). Replay uses the
# stored fixture, so those draws are compared there, but a fresh render redraws them and
# would rewrite the golden. reuse_stored_render_values copies the stored draws onto the
# fresh case; keep_existing_capture? then keeps the existing file when the replayed
# answers and state still match and the script is otherwise unchanged.
require 'json'

module OpsGolden
  DIR = File.expand_path('../fixtures/files/ops_unchanged', __dir__)
  GAME_TOKEN = '{game}'.freeze
  DEFAULT_CLOCK = '2026-01-15T12:00:00Z'.freeze

  module_function

  def fixture_paths
    Dir[File.join(DIR, '*.json')].sort
  end

  def load_fixture(path)
    JSON.parse(File.read(path))
  end

  def dump(data)
    "#{JSON.pretty_generate(data)}\n"
  end

  SCRIPT_KEYS = %w[name clock description scenario playerState steps].freeze
  RENDER_ROLL_KEY = /\A(?:lodge_ask_|lodge_push_)/
  GENERATED_TOKEN = /\A(?:[A-Za-z0-9]{8}|\d{4})\z/

  # Copy per-render random values from +stored+ onto +fresh+ so a recapture of an
  # unchanged scenario plays the same script the golden already holds. Mutates +fresh+.
  # If the live scenario has changed beyond those draws, +fresh+ is left as rendered.
  def reuse_stored_render_values(fresh, stored)
    return fresh unless stored.is_a?(Hash) && fresh.is_a?(Hash)

    original = Marshal.load(Marshal.dump(fresh))
    copy_render_rolls!(fresh['scenario'], stored['scenario'])
    mapping = generated_token_mapping(stored['scenario'], fresh['scenario'])
    apply_token_mapping!(fresh, mapping) if mapping
    return fresh if script_equal?(fresh, stored)

    fresh.replace(original)
    fresh
  end

  # True when a fresh capture can keep the existing file: the script matches and the
  # answers and state compare as replay does. Does not ignore any field replay checks.
  def keep_existing_capture?(stored, fresh, defaults:)
    return false unless stored.is_a?(Hash) && fresh.is_a?(Hash)
    return false unless script_equal?(stored, fresh)

    compare(stored['expected'] || {}, fresh['expected'] || {}, defaults: defaults).empty?
  end

  def script_equal?(left, right)
    SCRIPT_KEYS.all? { |key| left[key] == right[key] }
  end

  def copy_render_rolls!(fresh, stored)
    case fresh
    when Hash
      return unless stored.is_a?(Hash)

      fresh.each do |key, value|
        if RENDER_ROLL_KEY.match?(key.to_s) && stored.key?(key)
          fresh[key] = stored[key]
        else
          copy_render_rolls!(value, stored[key])
        end
      end
    when Array
      return unless stored.is_a?(Array)

      fresh.each_index { |i| copy_render_rolls!(fresh[i], stored[i]) }
    end
  end

  # fresh generated token => stored token, or nil if the trees are not the same shape.
  def generated_token_mapping(stored, fresh, mapping = {})
    if stored.is_a?(Hash) && fresh.is_a?(Hash)
      return nil unless stored.keys.sort == fresh.keys.sort

      stored.each_key do |key|
        return nil unless generated_token_mapping(stored[key], fresh[key], mapping)
      end
      mapping
    elsif stored.is_a?(Array) && fresh.is_a?(Array)
      return nil unless stored.size == fresh.size

      stored.each_index do |i|
        return nil unless generated_token_mapping(stored[i], fresh[i], mapping)
      end
      mapping
    elsif stored.is_a?(String) && fresh.is_a?(String)
      if stored != fresh && generated_token?(stored) && generated_token?(fresh)
        return nil if mapping.key?(fresh) && mapping[fresh] != stored

        mapping[fresh] = stored
      end
      mapping
    elsif stored == fresh
      mapping
    else
      stored.is_a?(String) || fresh.is_a?(String) ? mapping : nil
    end
  end

  def generated_token?(value)
    value.is_a?(String) && GENERATED_TOKEN.match?(value)
  end

  def apply_token_mapping!(value, mapping)
    return value if mapping.nil? || mapping.empty?

    case value
    when Hash
      value.each { |key, child| value[key] = apply_token_mapping!(child, mapping) }
      value
    when Array
      value.map! { |child| apply_token_mapping!(child, mapping) }
    when String
      mapping.keys.sort_by { |token| -token.length }.reduce(value) do |text, token|
        text.gsub(token, mapping[token])
      end
    else
      value
    end
  end

  # Plays the script on a game built from the fixture. +test+ is an ActionDispatch::IntegrationTest
  # (it supplies get/post, create_access_game and the time helpers); +mission+ and +player+ are the
  # test fixtures records the other controller tests use. Returns { 'answers' => [...], 'state' => {...} }.
  def play(test, fixture, mission:, player:)
    result = nil
    test.travel_to(Time.iso8601(fixture['clock'] || DEFAULT_CLOCK)) do
      game = test.create_access_game(mission: mission, player: player, scenario: fixture['scenario'],
                                     player_state: fixture['playerState'] || {})
      answers = fixture['steps'].map { |step| answer_for(test, game, step) }
      state = game.reload.player_state
      result = scrub({ 'answers' => answers, 'state' => state }, game.id)
    end
    result
  end

  def answer_for(test, game, step)
    url = "/break_escape/games/#{game.id}/#{step['path']}"
    params = step['params']
    case (step['method'] || 'GET').upcase
    when 'GET' then test.get(url, params: params, as: :json)
    when 'POST' then test.post(url, params: params || {}, as: :json)
    when 'PUT' then test.put(url, params: params || {}, as: :json)
    when 'PATCH' then test.patch(url, params: params || {}, as: :json)
    else raise ArgumentError, "unsupported method #{step['method']}"
    end
    response = test.response
    body = begin
      JSON.parse(response.body)
    rescue JSON::ParserError
      response.body
    end
    { 'id' => step['id'], 'status' => response.status, 'body' => body }
  end

  # The game id differs on every run: replace it in strings and in a "gameId" or "game_id" value.
  def scrub(value, game_id, key = nil)
    case value
    when Hash then value.to_h { |k, v| [k, scrub(v, game_id, k)] }
    when Array then value.map { |v| scrub(v, game_id) }
    when String then value.gsub(%r{/games/#{game_id}\b}, "/games/#{GAME_TOKEN}")
    when Integer then %w[gameId game_id].include?(key) && value == game_id ? GAME_TOKEN : value
    else value
    end
  end

  # Normalisation 1: drop each ACCESS_STATE_DEFAULTS key that is empty in +actual+ state and absent
  # from +expected+ state. +defaults+ is Game::ACCESS_STATE_DEFAULTS.
  def strip_empty_defaults(actual_state, expected_state, defaults)
    actual_state.reject do |key, value|
      defaults.key?(key) && !expected_state.key?(key) && empty?(value)
    end
  end

  # Normalisation 3: remove `referenced: true` from every hash in +value+ (a list of answers).
  def strip_referenced_marks(value)
    case value
    when Hash then value.reject { |k, v| k == 'referenced' && v == true }.transform_values { |v| strip_referenced_marks(v) }
    when Array then value.map { |v| strip_referenced_marks(v) }
    else value
    end
  end

  def empty?(value)
    value.nil? || (value.respond_to?(:empty?) && value.empty?)
  end

  # The differences between a fixture's expected result and a live +actual+, as readable lines;
  # an empty list is a match. Answer bodies and statuses compare for equality, and so does state
  # once normalised.
  def compare(expected, actual, defaults:)
    actual = actual.merge('state' => strip_empty_defaults(actual['state'] || {}, expected['state'] || {}, defaults))
    actual = actual.merge('answers' => strip_referenced_marks(actual['answers'])) if actual['answers']
    expected = expected.merge('answers' => strip_referenced_marks(expected['answers'])) if expected['answers']
    diffs = []
    exp_answers = expected['answers'] || []
    act_answers = actual['answers'] || []
    diffs << "answer count: expected #{exp_answers.size}, got #{act_answers.size}" if exp_answers.size != act_answers.size
    exp_answers.zip(act_answers).each do |exp, act|
      next unless act

      diffs.concat(diff(exp['status'], act['status'], "answers[#{exp['id']}].status"))
      diffs.concat(diff(exp['body'], act['body'], "answers[#{exp['id']}].body"))
    end
    diffs.concat(diff(expected['state'], actual['state'], 'state'))
    diffs
  end

  def diff(expected, actual, path)
    if expected.is_a?(Hash) && actual.is_a?(Hash)
      (expected.keys | actual.keys).flat_map do |k|
        if !expected.key?(k) then ["#{path}.#{k}: unexpected, got #{actual[k].inspect}"]
        elsif !actual.key?(k) then ["#{path}.#{k}: missing, expected #{expected[k].inspect}"]
        else diff(expected[k], actual[k], "#{path}.#{k}")
        end
      end
    elsif expected.is_a?(Array) && actual.is_a?(Array) && expected.size == actual.size
      expected.each_index.flat_map { |i| diff(expected[i], actual[i], "#{path}[#{i}]") }
    elsif expected == actual
      []
    else
      ["#{path}: expected #{expected.inspect}, got #{actual.inspect}"]
    end
  end
end
