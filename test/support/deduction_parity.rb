# T10's scans over what the browser receives (plan §4.10, §3.9, DL32(a) and (c)): the outcome-parity scan
# over a bootstrap payload and over a served compiled ink file, and the word check of a cell id against its
# own clue. The scans read strings, so they hold wherever an authored condition sits.
module DeductionParity
  NEUTRAL_PAIRS = [%w[right_guilty right_clear], %w[wrong_guilty missed_guilty]].freeze
  VALUE = %w[right_guilty wrong_guilty missed_guilty right_clear].freeze
  VAR = /deduction_outcome_([A-Za-z0-9_]+)/.freeze
  QUOTED = /['"](#{VALUE.join('|')})['"]/.freeze
  # A condition string: the variable beside a quoted outcome value, either way round
  TEST_RE = /#{VAR}\s*[!=]==?\s*#{QUOTED}|#{QUOTED}\s*[!=]==?\s*(?:globalVars\.)?#{VAR}/.freeze
  # Compiled ink: the variable, then the value as a string literal, then a comparison
  INK_RE = /\{"VAR\?":"deduction_outcome_([A-Za-z0-9_]+)"\},"str","\^(#{VALUE.join('|')})","\/str","[!=]="/.freeze

  module_function

  # { suspect => Set of values } the payload's condition strings test, with the places they were found.
  def bootstrap_tests(payload)
    found = []
    walk(payload, []) { |path, text| found.concat(tests_in(text).map { |s, vals| [s, vals, path.join('.')] }) }
    found
  end

  def tests_in(text)
    by_suspect = Hash.new { |h, k| h[k] = [] }
    text.scan(TEST_RE) do |a, b, c, d|
      suspect = a || d
      by_suspect[suspect] << (b || c)
    end
    by_suspect
  end

  def ink_tests(json_text)
    found = []
    json_text.scan(INK_RE) { |suspect, value| found << [suspect, [value], 'ink'] }
    found
  end

  # The suspects whose set of tested values differs from the others'. A condition that tests both values of a
  # truth-neutral pair for one suspect reveals nothing and is left out.
  def parity_violations(found, suspects)
    sets = suspects.to_h { |s| [s, []] }
    found.each do |suspect, values, _where|
      next unless sets.key?(suspect)
      next if NEUTRAL_PAIRS.any? { |pair| (pair - values.uniq).empty? }

      sets[suspect].concat(values)
    end
    sets = sets.transform_values(&:uniq).transform_values(&:sort)
    union = sets.values.flatten.uniq.sort
    sets.reject { |_s, vals| vals == union }.keys
  end

  # DL32(a): words of the cell id (split on _) that are also words of its clue id, once the clue's slot ids,
  # parts of suspect ids, numbers and words under three letters are dropped from the clue's words.
  def clue_name_words(cell_id, clue_id, slot_ids, suspect_ids)
    skip = slot_ids.flat_map { |s| s.split('_') } + suspect_ids.flat_map { |s| s.split('_') }
    clue_words = clue_id.split('_').reject { |w| skip.include?(w) || w =~ /\A\d+\z/ || w.length < 3 }
    clue_words & cell_id.split('_')
  end

  def walk(node, path, &block)
    case node
    when Hash then node.each { |k, v| walk(v, path + [k.to_s], &block) }
    when Array then node.each_with_index { |v, i| walk(v, path + [i.to_s], &block) }
    when String then yield(path, node)
    end
  end
end
