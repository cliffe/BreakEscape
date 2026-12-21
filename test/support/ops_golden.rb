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
# would rewrite the golden. Capture renders each case twice; a field is a draw only when
# those two fresh renders disagree. reuse_stored_render_values decides each draw field on
# its own, so an authored edit elsewhere in the scenario no longer re-rolls the draws:
# a number, boolean or nil takes the stored value when it has the same class; a string
# takes the stored one only when it matches the fresh string outside the drawn span (an
# authored edit inside the same string wins and its draw re-rolls). A field that matches
# in both fresh renders is never a draw and keeps the fresh value. If two draws happen to
# land on the same value, a third render is taken so that field still counts as a draw.
# keep_existing_capture? then keeps the existing file when the replayed answers and state
# still match and the script is otherwise unchanged.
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

  # Put the stored value back on each field that is a per-render draw, so a recapture
  # plays the same script the golden already holds. A draw is a field where +fresh+ and
  # +redraw+ (a second fresh render) disagree; the rule per field is in copy_draw_values!.
  # Authored edits stay as rendered, draws elsewhere are still kept. Mutates and returns
  # +fresh+.
  def reuse_stored_render_values(fresh, stored, redraw)
    return fresh unless stored.is_a?(Hash) && fresh.is_a?(Hash) && redraw.is_a?(Hash)

    copy_draw_values!(fresh, redraw, stored)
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

  # Walk +fresh+ against a second fresh render and decide each differing field on its own:
  #   - a string takes the stored string only when the stored one matches +fresh+ outside
  #     the drawn span (the text that differs between the two renders, found by common
  #     prefix and suffix). If the stored string differs elsewhere, an authored edit sits
  #     in the same string: +fresh+ is kept and its draw re-rolls.
  #   - any other scalar takes the stored value when it has the same class as +fresh+
  #     (true and false count as one class), else +fresh+ is kept.
  # Recurses through hashes and through arrays of equal size; arrays of different sizes
  # are skipped.
  def copy_draw_values!(fresh, redraw, stored)
    case fresh
    when Hash
      return unless redraw.is_a?(Hash) && stored.is_a?(Hash)

      fresh.each_key do |key|
        next unless redraw.key?(key) && stored.key?(key)

        fresh[key] = draw_value(fresh[key], redraw[key], stored[key])
      end
    when Array
      return unless redraw.is_a?(Array) && stored.is_a?(Array)
      return unless fresh.size == redraw.size && fresh.size == stored.size

      fresh.each_index { |i| fresh[i] = draw_value(fresh[i], redraw[i], stored[i]) }
    end
  end

  def draw_value(fresh, redraw, stored)
    if draw_container?(fresh, redraw)
      copy_draw_values!(fresh, redraw, stored)
      fresh
    elsif fresh == redraw
      fresh
    elsif fresh.is_a?(String) && redraw.is_a?(String)
      stored.is_a?(String) && same_outside_draw?(fresh, redraw, stored) ? stored.dup : fresh
    elsif same_scalar_class?(fresh, stored)
      deep_copy(stored)
    else
      fresh
    end
  end

  def same_scalar_class?(left, right)
    return true if [true, false].include?(left) && [true, false].include?(right)

    !left.is_a?(String) && left.class == right.class && !draw_container?(left, right)
  end

  # True when +stored+ has the same text as +fresh+ before the first and after the last
  # character where +fresh+ and +redraw+ differ.
  def same_outside_draw?(fresh, redraw, stored)
    limit = [fresh.length, redraw.length].min
    prefix = 0
    prefix += 1 while prefix < limit && fresh[prefix] == redraw[prefix]
    suffix = 0
    suffix += 1 while suffix < limit - prefix && fresh[-1 - suffix] == redraw[-1 - suffix]
    return false if stored.length < prefix + suffix

    stored[0, prefix] == fresh[0, prefix] && (suffix.zero? || stored[-suffix, suffix] == fresh[-suffix, suffix])
  end

  def draw_container?(left, right)
    (left.is_a?(Hash) && right.is_a?(Hash)) || (left.is_a?(Array) && right.is_a?(Array))
  end

  def deep_copy(value)
    Marshal.load(Marshal.dump(value))
  end

  # A stand-in second render that disagrees with +first+ wherever any later render does.
  # Used when two draws collide: a third render shows the field still varies.
  def redraw_with_any_disagreement(first, *others)
    return deep_copy(first) if others.empty?

    merged = deep_copy(others.first)
    others.drop(1).each { |other| merge_disagreement!(merged, first, other) }
    merged
  end

  def merge_disagreement!(merged, first, other)
    case first
    when Hash
      return unless merged.is_a?(Hash) && other.is_a?(Hash)

      first.each_key do |key|
        next unless merged.key?(key) && other.key?(key)

        if draw_container?(first[key], other[key]) && draw_container?(first[key], merged[key])
          merge_disagreement!(merged[key], first[key], other[key])
        elsif first[key] == merged[key] && first[key] != other[key]
          merged[key] = deep_copy(other[key])
        end
      end
    when Array
      return unless merged.is_a?(Array) && other.is_a?(Array)
      return unless first.size == merged.size && first.size == other.size

      first.each_index do |i|
        if draw_container?(first[i], other[i]) && draw_container?(first[i], merged[i])
          merge_disagreement!(merged[i], first[i], other[i])
        elsif first[i] == merged[i] && first[i] != other[i]
          merged[i] = deep_copy(other[i])
        end
      end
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
