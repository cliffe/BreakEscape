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
# those two fresh renders disagree. reuse_stored_render_values builds one map of fresh
# draw value -> stored draw value, then each drawn number or drawn span of a string takes
# its mapped value, so an authored edit elsewhere no longer re-rolls the draws. Authored
# text is never taken from the stored file, and a string draw whose shape changed (a
# longer PIN) stays as rendered. A field that matches in both fresh renders is never a
# draw. If the script still differs from the stored one afterwards, a third render is
# taken so that two draws that landed on the same value are still found.
# keep_existing_capture? then keeps the existing file when the replayed answers and state
# still match and the script is otherwise unchanged.
require 'json'

module OpsGolden
  DIR = File.expand_path('../fixtures/files/ops_unchanged', __dir__)
  GAME_TOKEN = '{game}'.freeze
  DEFAULT_CLOCK = '2026-01-15T12:00:00Z'.freeze

  module_function

  # The attack cards' display text was reworded on purpose after main's capture, so these three
  # fields under `techniques` are left out of a comparison, on both sides. Nothing else is.
  REWORDED_CARD_FIELDS = %w[name summary defence].freeze

  def without_card_text(node)
    case node
    when Array then node.map { |v| without_card_text(v) }
    when Hash
      node.to_h do |key, value|
        next [key, without_card_text(value)] unless key == 'techniques' && value.is_a?(Hash)

        [key, value.transform_values { |card| card.is_a?(Hash) ? card.except(*REWORDED_CARD_FIELDS) : card }]
      end
    else node
    end
  end

  # The bootstrap also lists who is knocked out (ids) since the favour rewards work, after main's
  # capture. It is left out only where the captured body has no such key.
  def without_later_keys(expected, actual)
    if actual.is_a?(Array) && expected.is_a?(Array)
      return actual.each_with_index.map { |value, i| without_later_keys(expected[i], value) }
    end
    return actual unless actual.is_a?(Hash) && expected.is_a?(Hash)

    actual.each_with_object({}) do |(key, value), kept|
      next if key == 'knockedOutNpcs' && !expected.key?(key)

      kept[key] = without_later_keys(expected[key], value)
    end
  end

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

  # Put the stored draws back onto +fresh+, so a recapture plays the same script the golden
  # already holds. A draw is a field where +fresh+ and +redraw+ (a second fresh render)
  # disagree. Authored text is never taken from +stored+: a string keeps its fresh text and
  # only its drawn spans change. Two passes (see draw_map and apply_draws):
  #   1. build one map, fresh draw value -> stored draw value, from every draw field whose
  #      stored counterpart has the same shape (a number: same class, since a dice draw
  #      varies in width; a string: same length and same kind of character at each
  #      position) and, for a string, the same text outside the drawn spans. A value
  #      that maps to two stored values is dropped.
  #   2. every drawn number or span takes its mapped value, so one draw reads the same in
  #      text, requires and step keys. A dropped value takes the stored value at its own
  #      field (and span position); a value with no match stays as rendered.
  # Mutates and returns +fresh+.
  def reuse_stored_render_values(fresh, stored, redraw)
    return fresh unless stored.is_a?(Hash) && fresh.is_a?(Hash) && redraw.is_a?(Hash)

    map = draw_map(fresh, redraw, stored)
    walk_draws(fresh, redraw, stored) { |f, r, s| apply_draws(map, f, r, s) }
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

  # Pass 1: fresh draw value -> stored draw value, dropping any value with two answers.
  def draw_map(fresh, redraw, stored)
    candidates = Hash.new { |hash, key| hash[key] = [] }
    walk_draws(fresh, redraw, stored) do |f, r, s|
      record_draws(candidates, f, r, s)
      f
    end
    candidates.transform_values(&:uniq).select { |_key, values| values.size == 1 }.transform_values(&:first)
  end

  # Walks +fresh+ and +redraw+ together (+stored+ alongside, nil where it has no counterpart)
  # and yields every leaf that differs between the two renders; the block's result replaces
  # the leaf in +fresh+. Hashes pair by key. Arrays pair by "id" (else "name") when every
  # element of all three has one, otherwise by position when fresh and redraw are the same
  # size; stored joins by position only when it is the same size too.
  def walk_draws(fresh, redraw, stored, &block)
    if fresh.is_a?(Hash) && redraw.is_a?(Hash)
      fresh.each_key do |key|
        next unless redraw.key?(key)

        fresh[key] = walk_draws(fresh[key], redraw[key], stored.is_a?(Hash) ? stored[key] : nil, &block)
      end
      fresh
    elsif fresh.is_a?(Array) && redraw.is_a?(Array)
      pair_elements(fresh, redraw, stored).each do |i, r, s|
        fresh[i] = walk_draws(fresh[i], r, s, &block)
      end
      fresh
    elsif fresh == redraw
      fresh
    else
      yield fresh, redraw, stored
    end
  end

  # [index in fresh, redraw element, stored element or nil] for each fresh element that can
  # be paired with a redraw element.
  def pair_elements(fresh, redraw, stored)
    key = %w[id name].find { |k| [fresh, redraw, stored].all? { |list| keyed_by?(list, k) } }
    if key
      fresh.each_index.filter_map do |i|
        r = redraw.find { |e| e[key] == fresh[i][key] }
        [i, r, stored.find { |e| e[key] == fresh[i][key] }] if r
      end
    elsif fresh.size == redraw.size
      same_size = stored.is_a?(Array) && stored.size == fresh.size
      fresh.each_index.map { |i| [i, redraw[i], same_size ? stored[i] : nil] }
    else
      []
    end
  end

  def keyed_by?(list, key)
    list.is_a?(Array) && list.all? { |e| e.is_a?(Hash) && e.key?(key) } && list.map { |e| e[key] }.uniq.size == list.size
  end

  # [span, fresh draw value, stored draw value] for each draw in one field whose stored
  # counterpart has the same shape (span is nil for a number); empty when it does not.
  def draw_pairs(fresh, redraw, stored)
    if fresh.is_a?(Integer) || fresh.is_a?(Float)
      stored.class == fresh.class ? [[nil, fresh, stored]] : []
    elsif fresh.is_a?(String) && redraw.is_a?(String) && stored.is_a?(String)
      spans = draw_spans(fresh, redraw)
      stored_spans = stored_counterparts(fresh, redraw, stored, spans)
      return [] unless stored_spans && spans.zip(stored_spans).all? { |f, s| same_shape?(fresh[f], stored[s]) }

      spans.zip(stored_spans).map { |f, s| [f, fresh[f], stored[s]] }
    else
      []
    end
  end

  # The spans of +stored+ that line up with +spans+ of +fresh+, or nil when stored has other
  # text outside them. Same-length renders compare character by character; renders of
  # different lengths compare token by token (see draw_spans).
  def stored_counterparts(fresh, redraw, stored, spans)
    return nil if spans.empty?

    if fresh.length == redraw.length
      spans if stored.length == fresh.length && outside_spans_equal?(fresh, stored, spans)
    elsif same_token_layout?(fresh, stored)
      fresh_tokens = token_ranges(fresh)
      stored_tokens = token_ranges(stored)
      drawn = differing_tokens(fresh, redraw)
      return nil unless fresh_tokens.each_index.all? { |i| drawn.include?(i) || fresh[fresh_tokens[i]] == stored[stored_tokens[i]] }

      stored_tokens.values_at(*drawn)
    end
  end

  def record_draws(candidates, fresh, redraw, stored)
    draw_pairs(fresh, redraw, stored).each { |_span, key, value| candidates[key] << value }
  end

  # Pass 2: a number or each drawn span of a string takes its mapped value. A value the map
  # dropped (two places drew it and had different stored values) takes the stored value at
  # its own field and span position, so a conflict never crosses fields or spans.
  def apply_draws(map, fresh, redraw, stored)
    own = draw_pairs(fresh, redraw, stored).to_h { |span, _key, value| [span, value] }
    if fresh.is_a?(Integer) || fresh.is_a?(Float)
      map.fetch(fresh) { own.fetch(nil, fresh) }
    elsif fresh.is_a?(String) && redraw.is_a?(String)
      out = +''
      at = 0
      draw_spans(fresh, redraw).each do |span|
        out << fresh[at...span.begin] << map.fetch(fresh[span]) { own.fetch(span, fresh[span]) }
        at = span.end
      end
      out << fresh[at..]
    else
      fresh
    end
  end

  # The drawn spans of +fresh+ as ranges. Equal lengths: each maximal run of characters
  # that differ, grown over the letters and digits touching it so a whole drawn token is
  # the span even when the two renders share a character inside it; touching spans merge.
  # Different lengths: the renders must split into the same tokens (letter and digit runs)
  # with identical separators, and each token that differs is a span; any other layout has
  # no spans, so the string is kept as rendered.
  def draw_spans(fresh, redraw)
    if fresh.length == redraw.length
      runs = fresh.length.times.chunk_while { |a, b| (fresh[a] != redraw[a]) == (fresh[b] != redraw[b]) }
                  .select { |run| fresh[run.first] != redraw[run.first] }.map { |run| run.first...(run.last + 1) }
      merge_touching(runs.map { |run| grow_over_word(fresh, run) })
    elsif same_token_layout?(fresh, redraw)
      token_ranges(fresh).values_at(*differing_tokens(fresh, redraw))
    else
      []
    end
  end

  WORD = /\p{Alnum}+/.freeze

  def token_ranges(text)
    text.enum_for(:scan, WORD).map { Regexp.last_match.then { |m| m.begin(0)...m.end(0) } }
  end

  def same_token_layout?(left, right)
    left.split(WORD, -1) == right.split(WORD, -1)
  end

  # Indexes of the tokens that differ between two renders with the same layout.
  def differing_tokens(fresh, redraw)
    pairs = token_ranges(fresh).zip(token_ranges(redraw))
    pairs.each_index.reject { |i| fresh[pairs[i][0]] == redraw[pairs[i][1]] }
  end

  def grow_over_word(text, span)
    from = span.begin
    to = span.end
    from -= 1 while from.positive? && text[from - 1].match?(WORD)
    to += 1 while to < text.length && text[to].match?(WORD)
    from...to
  end

  def merge_touching(spans)
    spans.each_with_object([]) do |span, out|
      if out.any? && span.begin <= out.last.end
        out[-1] = out.last.begin...[out.last.end, span.end].max
      else
        out << span
      end
    end
  end

  def outside_spans_equal?(fresh, stored, spans)
    inside = spans.flat_map(&:to_a)
    fresh.length.times.all? { |i| inside.include?(i) || fresh[i] == stored[i] }
  end

  def same_shape?(left, right)
    left.length == right.length && left.chars.zip(right.chars).all? { |a, b| char_kind(a) == char_kind(b) }
  end

  def char_kind(char)
    case char
    when /\d/ then :digit
    when /[[:upper:]]/ then :upper
    when /[[:lower:]]/ then :lower
    else :other
    end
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
