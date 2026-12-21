require 'test_helper'
require_relative '../support/ops_unchanged_cases'

# Not a test of anything: the capture step of `rake ops:unchanged:capture`
# (lib/tasks/ops_unchanged.rake). It plays each case from OpsUnchangedCases on the code as it
# stands and writes test/fixtures/files/ops_unchanged/<name>.json. It does nothing unless
# OPS_UNCHANGED_CAPTURE is set, so a normal test run never rewrites a fixture.
# An unchanged scenario keeps the existing file: each case is rendered twice, and each field
# that differs between those renders takes the stored value (a string only when it matches
# outside the drawn span, a scalar only when the class is the same), so an authored edit
# changes its own lines and leaves the draws alone. The file is left alone when replay would
# still match. A third render is used only when two draws collide.
module BreakEscape
  class OpsUnchangedCaptureTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    test 'capture the ops_unchanged fixtures' do
      skip 'set OPS_UNCHANGED_CAPTURE=1 (rake ops:unchanged:capture does)' unless ENV['OPS_UNCHANGED_CAPTURE'].present?
      assert Rails.env.test?, 'capture runs only in the test environment'
      only = ENV['OPS_UNCHANGED_ONLY'].to_s.split(',').map(&:strip).reject(&:empty?)
      cases = OpsUnchangedCases.all
      redraws = OpsUnchangedCases.all
      cases.each do |name, fixture|
        next if only.any? && !only.include?(name)

        path = File.join(OpsGolden::DIR, "#{name}.json")
        stored = File.file?(path) ? OpsGolden.load_fixture(path) : nil
        if stored
          redraw = redraws[name]
          OpsGolden.reuse_stored_render_values(fixture, stored, redraw)
          # Two independent draws can land on the same value. A third render separates
          # that collision from an authored field that stays put.
          unless OpsGolden.script_equal?(fixture, stored)
            third = OpsUnchangedCases.all[name]
            redraw = OpsGolden.redraw_with_any_disagreement(fixture, redraw, third)
            OpsGolden.reuse_stored_render_values(fixture, stored, redraw)
          end
        end
        fixture['expected'] = OpsGolden.play(self, fixture, mission: break_escape_missions(:ceo_exfil),
                                                            player: break_escape_demo_users(:test_user))
        next if stored && OpsGolden.keep_existing_capture?(stored, fixture, defaults: Game::ACCESS_STATE_DEFAULTS)

        File.write(path, OpsGolden.dump(fixture))
      end
    end
  end
end
