# frozen_string_literal: true

require 'minitest/autorun'
require 'active_support/concern'
require 'active_support/core_ext/object/blank'
require_relative '../../scripts/validate_network_ops'
require_relative '../../app/models/break_escape/network_access' unless defined?(BreakEscape::NetworkAccess)
require_relative '../../app/models/break_escape/network_ops' unless defined?(BreakEscape::NetworkOps)

# `machineKind` on a sign-in PC or a `hosts` entry: both row builders and the validator.
# No Rails, no database: ruby -Itest test/scripts/machine_kind_test.rb
class MachineKindTest < Minitest::Test
  # The row builders with everything they ask of the game answered "nothing held, nothing found"
  class Rows
    include BreakEscape::NetworkAccess
    include BreakEscape::NetworkOps

    attr_accessor :off

    def pc(object)
      host_row(object)
    end

    def device(entry)
      ops_device_row({ id: 'cam1', object: entry, network: 'lan', services: [] })
    end

    private

    def player_state
      {}
    end

    def scenario_data
      { 'networks' => { 'lan' => {} } }
    end

    def access_sessions
      {}
    end

    def remote_blocked?(_pc)
      false
    end

    def host_service_off?(_host)
      off == true
    end

    def object_network(_pc)
      'lan'
    end

    def technique_session_through?(_session, _foothold)
      false
    end
  end

  BAD = [ 'toaster', 'unknown', 'Till', 7, { 'till' => true }, [ 'till' ], nil ].freeze

  def pc(extra = {})
    { 'id' => 'pc1', 'name' => 'Front till 2', 'lockType' => 'login' }.merge(extra)
  end

  def entry(extra = {})
    { 'name' => 'Door camera', 'network' => 'lan' }.merge(extra)
  end

  def test_a_row_carries_a_good_value
    assert_equal 'till', Rows.new.pc(pc('machineKind' => 'till'))['machineKind']
    assert_equal 'camera', Rows.new.device(entry('machineKind' => 'camera'))['machineKind']
  end

  def test_a_row_with_no_value_or_a_bad_one_is_as_it_was
    pc_row = { 'id' => 'pc1', 'kind' => 'pc', 'name' => 'Front till 2', 'host' => 'Front till 2',
               'sprite' => 'pc_desktop', 'headless' => false, 'remoteSignIn' => true }
    device_row = { 'id' => 'cam1', 'kind' => 'device', 'name' => 'Door camera' }
    assert_equal pc_row.to_a, Rows.new.pc(pc).to_a
    assert_equal device_row.to_a, Rows.new.device(entry).to_a
    BAD.each do |value|
      assert_equal pc_row.to_a, Rows.new.pc(pc('machineKind' => value)).to_a, value.inspect
      assert_equal device_row.to_a, Rows.new.device(entry('machineKind' => value)).to_a, value.inspect
    end
  end

  def test_a_pc_whose_service_is_off_still_carries_it
    rows = Rows.new
    rows.off = true
    row = rows.pc(pc('machineKind' => 'till'))
    assert_equal [ 'till', false ], row.values_at('machineKind', 'responding')
  end

  def check(objects: [], hosts: {})
    errors = []
    network_ops_check_machine_kinds({ 'hosts' => hosts, 'rooms' => { 'r' => { 'objects' => objects } } },
                                    ->(msg) { errors << msg })
    errors
  end

  def test_the_validator_passes_every_listed_value_on_a_sign_in_pc_and_a_hosts_entry
    BreakEscape::NetworkModel::MACHINE_KINDS.each do |kind|
      assert_empty check(objects: [ pc('machineKind' => kind) ], hosts: { 'cam1' => entry('machineKind' => kind) })
    end
    assert_empty check(objects: [ pc ], hosts: { 'cam1' => entry })
  end

  def test_the_validator_refuses_a_value_not_in_the_list
    BAD.each do |value|
      out = check(objects: [ pc('machineKind' => value) ], hosts: { 'cam1' => entry('machineKind' => value) })
      assert_equal 2, out.size, value.inspect
      out.each { |msg| assert_match(/`machineKind`.*is not one of printer, /, msg) }
    end
  end

  def test_the_validator_refuses_the_field_anywhere_else
    out = check(objects: [ { 'type' => 'pc', 'id' => 'desk', 'machineKind' => 'till' },
                           pc('contents' => [ { 'type' => 'notes', 'machineKind' => 'till' } ]) ])
    assert_equal 2, out.size
    out.each { |msg| assert_match(/not a sign-in object/, msg) }
  end

  def test_the_validator_entry_point_runs_the_check
    out = check_network_ops({ 'rooms' => { 'r' => { 'objects' => [ { 'machineKind' => 'till' } ] } } })
    assert(out.any? { |msg| msg.include?('`machineKind`') }, out.inspect)
  end
end
