# frozen_string_literal: true

require 'test_helper'
require 'open3'

# The Cyber Aware training-room tool (apply_training_room.py: refresh and kit merge into the episode
# shells, with a key ledger) has a Python unittest file that no other tier ran. This runs it, so a
# change that breaks the tool, or a hand edit that leaves a ledger out of step, fails the train.
# It reads the shells and ink under scenarios/, so ink-only and scenario-only trains must run it too:
# tools/playtest/scenario-tests.rb picks a test that says "scenarios" and names no scenario id.
module BreakEscape
  class TrainingRoomKitPythonTest < ActiveSupport::TestCase
    REPO_AWARENESS = BreakEscape::Engine.root.join('planning_notes', 'phishing_and_social_engineering', 'awareness')

    def python3
      ENV['PATH'].to_s.split(File::PATH_SEPARATOR).map { |d| File.join(d, 'python3') }.find { |p| File.executable?(p) }
    end

    test 'apply_training_room unittest file passes' do
      py = python3
      skip 'python3 is not installed' unless py
      dir = REPO_AWARENESS
      assert dir.join('test_apply_training_room.py').file?, "missing #{dir}/test_apply_training_room.py"
      out, status = Open3.capture2e({ 'PYTHONDONTWRITEBYTECODE' => '1' }, py, '-W', 'ignore', '-m', 'unittest',
                                    'test_apply_training_room', chdir: dir.to_s)
      assert status.success?, "test_apply_training_room.py failed:\n#{out.lines.last(40).join}"
    end
  end
end
