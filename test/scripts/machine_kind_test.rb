# frozen_string_literal: true

require 'json'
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

    attr_accessor :off, :data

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
      data || { 'networks' => { 'lan' => {} } }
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

  def check(objects: [], hosts: {}, warnings: [])
    errors = []
    network_ops_check_machine_kinds({ 'hosts' => hosts, 'rooms' => { 'r' => { 'objects' => objects } } },
                                    ->(msg) { errors << msg }, ->(msg) { warnings << msg })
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

  def test_the_validator_warns_of_a_linux_only_kind_on_a_windows_named_row
    %w[name label type host].each do |field|
      warnings = []
      row = { field => 'Windows_till', 'machineKind' => 'till' }
      assert_empty check(objects: [ pc(row) ], hosts: { 'cam1' => entry(row) }, warnings: warnings)
      assert_equal 2, warnings.size, field
      warnings.each do |msg|
        assert_match(/`machineKind` 'till' is a Linux machine .*says Windows; the console will open it as Linux/, msg)
      end
    end
  end

  def test_the_validator_does_not_warn_of_office_pc_or_of_other_names
    warnings = []
    check(objects: [ pc('name' => 'Windows office PC', 'machineKind' => 'office_pc'),
                     pc('machineKind' => 'till') ], warnings: warnings)
    assert_empty warnings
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

  def check_systems(*objects)
    errors = []
    network_ops_check_systems({ 'rooms' => { 'r' => { 'objects' => objects } } }, ->(msg) { errors << msg })
    errors
  end

  def check_look(extra, family, look)
    errors = []
    network_ops_check_look_system(pc(extra), family, look, 'w', ->(msg) { errors << msg })
    errors
  end

  def test_a_row_carries_a_good_system_and_no_other_value
    plain = Rows.new.pc(pc).to_a
    BreakEscape::NetworkModel::SYSTEMS.each do |system|
      assert_equal plain.to_h.merge('system' => system), Rows.new.pc(pc('system' => system))
    end
    [ 'mac', 'Linux', '', nil, 1, [ 'linux' ], { 'linux' => true } ].each do |value|
      assert_equal plain, Rows.new.pc(pc('system' => value)).to_a, value.inspect
    end
  end

  def test_the_validator_checks_system_on_sign_in_pcs_only
    assert_empty check_systems(pc('system' => 'linux'), pc('system' => 'windows'), pc,
                               { 'type' => 'notes', 'system' => 'takeover' })
    [ 'mac', '', nil ].each { |value| assert_match(/is not one of linux, windows/, check_systems(pc('system' => value)).join) }
    assert_match(/'till' is a Linux machine/, check_systems(pc('system' => 'windows', 'machineKind' => 'till')).join)
    assert_empty check_systems(pc('system' => 'windows', 'machineKind' => 'office_pc'))
  end

  def test_the_validator_wants_the_system_a_mistake_needs
    linux = /set `system: "linux"`/
    assert_match linux, check_look({}, 'sudo_rule', {}).join
    assert_match linux, check_look({}, 'root_job', { 'file' => '/etc/cron.d/x' }).join
    assert_match(/set `system: "windows"`/, check_look({ 'system' => 'linux' }, 'service_perms', {}).join)
    assert_empty check_look({ 'system' => 'linux' }, 'sudo_rule', {})
    assert_empty check_look({ 'machineKind' => 'till' }, 'root_job', { 'file' => '/etc/cron.d/x' })
    assert_empty check_look({ 'system' => 'windows' }, 'service_perms', { 'path' => 'C:\\Services\\x.exe' })
    # Left out, the console guesses (a Linux name or ssh makes it Linux), so a system-bound mistake needs it set
    guess = /opens the PC as a system it guesses from the name and a scan; set `system: "windows"`/
    assert_match guess, check_look({}, 'service_perms', { 'path' => 'C:\\Services\\x.exe' }).join
    assert_match(/set `system: "linux"`/, check_look({}, 'root_job', { 'file' => '/etc/cron.d/x' }).join)
    assert_empty check_look({}, 'settings_file', nil)
  end

  # A sign-in PC with a local service carrying these weaknesses (`[foundBy, family or nil, look]`).
  def local_pc(id, system, weaknesses)
    list = weaknesses.each_with_index.map do |(found_by, family, look), i|
      { 'id' => "w#{i}", 'foundBy' => found_by, 'look' => look }.merge(family ? { 'family' => family } : {})
    end
    pc('id' => id, 'system' => system, 'services' => [ { 'name' => 'this_machine', 'local' => true, 'weaknesses' => list } ])
  end

  SUDO = [ 'sudo', 'sudo_rule', { 'rule' => '(root) NOPASSWD: /opt/deskbook/bin/dbctl *', 'help' => [ 'Usage: dbctl' ] } ].freeze
  JOB = [ 'cron', 'root_job', { 'file' => '/etc/cron.d/rota', 'job' => '*/5 * * * * root /opt/rota/sync.sh',
                                'script' => '/opt/rota/sync.sh', 'mode' => '-rwxrwxrwx root root' } ].freeze
  SERVICE = [ 'perms', 'service_perms', { 'service' => 'BookingSync', 'path' => 'C:\\Deskbook\\Sync.exe',
                                          'acl' => 'BUILTIN\\Users:(M)' } ].freeze
  SETTINGS = [ 'config', nil, { 'file' => '/etc/deskbook/deskbook.conf' } ].freeze

  def mission(*objects)
    { 'networks' => { 'lan' => {} }, 'rooms' => { 'r' => { 'network' => 'lan', 'objects' => objects } } }
  end

  def rows_of(data)
    rows = Rows.new
    rows.data = data
    data['rooms']['r']['objects'].map { |obj| rows.pc(obj) }
  end

  def test_every_sign_in_row_carries_the_same_look_paths
    data = mission(local_pc('a', 'linux', [ SUDO, SETTINGS ]), local_pc('b', 'windows', [ SERVICE ]),
                   local_pc('c', 'linux', [ JOB ]), pc('id' => 'd', 'system' => 'linux'))
    rows = rows_of(data)
    want = { 'linux' => { 'jobs' => [ { 'script' => '/opt/rota/sync.sh', 'file' => '/etc/cron.d/rota' } ],
                          'settings' => [ '/etc/deskbook/deskbook.conf' ], 'tools' => [ '/opt/deskbook/bin/dbctl' ] },
             'windows' => { 'services' => [ { 'path' => 'C:\\Deskbook\\Sync.exe', 'service' => 'BookingSync' } ] } }
    rows.each { |row| assert_equal want, row['lookPaths'], row['id'] }
    assert_equal 1, rows.map { |row| JSON.generate(row['lookPaths']) }.uniq.size
    # Paths and service names only: no rule, job line, rights, access line, help or password
    text = JSON.generate(rows.first['lookPaths'])
    [ 'NOPASSWD', '*/5', 'rwx', 'Users:', 'Usage', 'fd_desk', 'password' ].each do |word|
      refute_includes text, word
    end
  end

  def test_a_service_name_is_sent_only_when_usable_and_without_its_note
    model = BreakEscape::NetworkModel
    assert_equal({ 'path' => '/a', 'service' => 'Sync' }, model.look_service('/a', 'Sync (runs as root)'))
    [ nil, '', 7, [ 'x' ], 'x' * 201 ].each { |name| assert_equal({ 'path' => '/a' }, model.look_service('/a', name), name.inspect) }
  end

  def test_look_paths_keep_one_order_whatever_the_authored_order
    one = rows_of(mission(local_pc('a', 'linux', [ SUDO ]), local_pc('c', 'linux', [ SETTINGS, JOB ])))
    two = rows_of(mission(local_pc('c', 'linux', [ JOB, SETTINGS ]), local_pc('a', 'linux', [ SUDO ])))
    assert_equal JSON.generate(one.first['lookPaths']), JSON.generate(two.first['lookPaths'])
  end

  def test_look_paths_take_full_paths_only_and_stop_at_the_most_a_console_reads
    model = BreakEscape::NetworkModel
    [ 'C:/Acme/run.cmd', 'opt/acme/run.sh', 'Acme\\run.cmd', '', nil, 7, '/' + ('x' * 200) ].each do |path|
      assert_nil model.look_path_system(path), path.inspect
    end
    many = (1..30).map { |n| [ 'config', nil, { 'file' => format('/etc/acme/part-%02d.conf', n) } ] }
    data = mission(*many.each_slice(4).with_index.map { |set, n| local_pc("pc#{n}", 'linux', set) })
    sent = rows_of(data).first['lookPaths']['linux']['settings']
    assert_equal model::LOOK_PATHS_MAX, sent.size
    assert_equal 30, model.look_paths(data, limit: nil)['linux']['settings'].size
    js = File.read(File.expand_path('../../public/break_escape/js/minigames/network-view/cli-gen/local-look.js', __dir__))
    assert_includes js, "const MAX_PATHS = #{model::LOOK_PATHS_MAX};"
  end

  def test_a_mission_with_no_planted_look_has_no_look_paths
    plain = pc('id' => 'a', 'system' => 'linux')
    before = Rows.new.pc(plain)
    [ mission(plain), mission(plain, local_pc('b', 'linux', [])),
      mission(plain, local_pc('b', 'linux', [ [ 'sudo', 'root_job', { 'script' => '/opt/x' } ] ])) ].each do |data|
      row = rows_of(data).first
      refute row.key?('lookPaths'), data.inspect
      assert_equal before, row
    end
  end

  def system_warnings(*objects)
    warnings = []
    network_ops_check_systems({ 'rooms' => { 'r' => { 'objects' => objects } } }, ->(msg) { flunk(msg) }, ->(msg) { warnings << msg })
    warnings
  end

  def test_the_validator_warns_when_only_some_sign_in_pcs_set_system
    assert_empty system_warnings(pc('id' => 'a'), pc('id' => 'b'))
    assert_empty system_warnings(pc('id' => 'a', 'system' => 'linux'), pc('id' => 'b', 'system' => 'windows'))
    out = system_warnings(pc('id' => 'a', 'system' => 'linux'), pc('id' => 'b'), { 'id' => 'n', 'type' => 'notes' })
    assert_equal 1, out.size
    assert_match(/'b' has no `system` but other sign-in PCs do/, out.first)
  end

  def job_warnings(mode)
    warnings = []
    network_ops_check_job_mode({ 'mode' => mode }, 'w', ->(msg) { warnings << msg })
    warnings
  end

  def test_the_validator_warns_of_a_job_script_the_account_cannot_change
    assert_match(/make it -rwxrwxrwx/, job_warnings('-rwxrwxr-x root frontdesk').join)
    assert_match(/make it -rwxrwxrwx/, job_warnings('-rwxr-xr-x root root').join)
    assert_empty job_warnings('-rwxrwxrwx root root')
    assert_empty job_warnings('')
  end
end
