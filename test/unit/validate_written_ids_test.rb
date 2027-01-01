# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_network_ops'

# `realism` links give written advisory ids: a service has them on all its findings or on none.
class ValidateWrittenIdsTest < ActiveSupport::TestCase
  def warnings(weakness, decoy)
    out = []
    host = { 'services' => [{ 'name' => 'web', 'weaknesses' => [weakness], 'decoys' => [decoy] }] }
    network_ops_check_written_ids('host', host, ->(m) { out << m })
    out
  end

  test 'a link on one finding of a service and not the other warns' do
    assert_equal 1, warnings({ 'realism' => 'a' }, {}).length
  end

  test 'a link on all or none is quiet' do
    assert_empty warnings({ 'realism' => 'a' }, { 'realism' => 'b' })
    assert_empty warnings({}, {})
  end
end
