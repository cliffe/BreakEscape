# frozen_string_literal: true

# Is this opened-state scan log nothing but the Ruby 2.7.0 crash inside ActiveRecord's rollback?
# Exit 0 if so, 1 for anything else. Used by train-check.sh (run_opened_scan), which then runs the scan again.
#
# The crash: undefined method `value', raised at activemodel's attribute_set.rb:46 (fetch_value), with gem frames
# only until the scan's own test file. It hits a different test each time and says nothing about the PR. Matched
# narrowly: no failures, every counted error is this one, and no frame of ours above the test. It prints nothing,
# because the log can hold scenario values.
module OpenedScanCrash
  TEST_FILE = 'payload_scan_opened_state_test.rb'
  MESSAGE = /\A\s*NoMethodError: undefined method [`']value' for /.freeze
  FIRST_FRAME = /activemodel.*attribute_set\.rb:46:in [`'](?:[\w:]+#)?fetch_value'/.freeze
  FRAME = /\.rb:\d+(?::in |\s*\z)/.freeze
  # A path inside a gem, or the cleaned form "activemodel (7.0.8) lib/..."; Ruby's own library counts too
  GEM_FRAME = %r{/gems/|\A\s*(?:from )?[a-z][\w-]* \(\d[\w.]*\) |/lib/ruby/}.freeze

  module_function

  def only_crash?(text)
    lines = text.lines.map(&:chomp)
    counts = lines.reverse.find { |l| l =~ /\A\d+ runs, / }
    failures, errors = counts.to_s.match(/, (\d+) failures, (\d+) errors, /)&.captures&.map(&:to_i)
    return false unless failures&.zero? && errors.positive?

    starts = lines.each_index.select { |i| lines[i].strip == 'Error:' }
    return false unless starts.size == errors && lines.none? { |l| l.strip == 'Failure:' }

    starts.each_with_index.all? { |from, n| crash_block?(lines[(from + 1)...(starts[n + 1] || lines.size)]) }
  end

  def crash_block?(block)
    at = block.index { |l| l =~ /\A\s*[A-Z][\w:]*(?:Error|Exception)\b.*:/ }
    return false unless at && block[at] =~ MESSAGE

    frames = block[(at + 1)..-1].select { |l| l =~ FRAME && l !~ %r{\A\s*(?:bin/)?rails test } }
    ours = frames.index { |l| l !~ GEM_FRAME }
    return false unless ours&.positive?

    frames.first =~ FIRST_FRAME && frames[ours].include?(TEST_FILE) ? true : false
  end
end

if $PROGRAM_NAME == __FILE__
  text = begin
    File.binread(ARGV.fetch(0)).force_encoding('UTF-8').scrub
  rescue StandardError
    ''
  end
  exit(OpenedScanCrash.only_crash?(text) ? 0 : 1)
end
