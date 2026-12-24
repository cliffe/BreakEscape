# frozen_string_literal: true

require 'test_helper'
require 'open3'

# The Cyber Aware office kit (office_kit.py) and its key ledger have five Python unittest files that no
# other tier ran. This runs each one, so a change that breaks the kit fails the train. The last test
# fails when a new test_*.py is added to the folder without a Ruby test that runs it.
# It reads the shells and ink under scenarios/, so ink-only and scenario-only trains must run it too:
# tools/playtest/scenario-tests.rb picks a test that says "scenarios" and names no scenario id.
module BreakEscape
  class AwarenessOfficeKitPythonTest < ActiveSupport::TestCase
    REPO_AWARENESS = BreakEscape::Engine.root.join('planning_notes', 'phishing_and_social_engineering', 'awareness')
    MODULES = %w[
      test_kit_ledger
      test_office_kit
      test_office_kit_caught_verdicts
      test_office_kit_row_message_globals
      test_office_kit_visit_heard
    ].freeze
    # Run by awareness_proof5_python_test.rb and training_room_kit_python_test.rb.
    RUN_ELSEWHERE = %w[test_apply_training_room test_proof5].freeze

    def python3
      ENV['PATH'].to_s.split(File::PATH_SEPARATOR).map { |d| File.join(d, 'python3') }.find { |p| File.executable?(p) }
    end

    MODULES.each do |mod|
      test "#{mod} unittest file passes" do
        py = python3
        skip 'python3 is not installed' unless py
        dir = REPO_AWARENESS
        assert dir.join("#{mod}.py").file?, "missing #{dir}/#{mod}.py"
        out, status = Open3.capture2e({ 'PYTHONDONTWRITEBYTECODE' => '1', 'PYTHONUNBUFFERED' => '1' }, py, '-W', 'ignore', '-m', 'unittest',
                                      mod, chdir: dir.to_s)
        assert status.success?, "#{mod}.py failed:\n#{out.lines.last(40).join}"
        # An empty file, or one whose tests were renamed away, also exits 0 on older Pythons.
        assert_match(/^Ran [1-9]\d* tests?/, out, "#{mod}.py ran no tests")
      end
    end

    test 'every awareness test_*.py is run by a Ruby test' do
      found = Dir.children(REPO_AWARENESS).grep(/\Atest_.*\.py\z/).map { |f| File.basename(f, '.py') }
      assert_equal (MODULES + RUN_ELSEWHERE).sort, found.sort
    end
  end
end
