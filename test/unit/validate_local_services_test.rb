require 'test_helper'
require 'erb'
require 'json'
require_relative '../../scripts/validate_scenario'
require_relative '../support/network_ops_scenario'

# Looking round a machine, validator side: `local: true` services. The base is scenarios/test_ops_local_step,
# which must pass clean; each test breaks one thing and reads the line it raises.
class ValidateLocalServicesTest < ActiveSupport::TestCase
  PATH = File.expand_path('../../scenarios/test_ops_local_step/scenario.json.erb', __dir__)

  def data
    JSON.parse(ERB.new(File.read(PATH)).result)
  end

  def object(scenario, id)
    scenario['rooms']['front_office']['objects'].find { |o| o['id'] == id }
  end

  def pc(scenario)
    object(scenario, 'fd_desk_01')
  end
  def service(scenario)
    pc(scenario)['services'].first
  end
  def rule(scenario)
    service(scenario)['weaknesses'][0]
  end
  def settings(scenario)
    service(scenario)['weaknesses'][1]
  end
  def admin(scenario)
    scenario['rooms']['front_office']['npcs'].find { |n| n['id'] == 'desk_admin' }
  end

  def assert_issue(text, level = 'ERROR')
    s = data
    yield s
    out = check_network_ops(s)
    assert(out.any? { |line| line.include?(level) && line.include?(text) },
           "expected #{level} #{text.inspect}, got:\n#{out.join("\n")}")
  end

  # A third and later PC with the same two mistakes would need its own admin and credential, so the
  # warning's copies carry the sudo rule only.
  def add_way_up(scenario, id)
    copy = JSON.parse(JSON.generate(pc(scenario))).merge('id' => id, 'host' => id.upcase.tr('_', '-'))
    copy['services'].first['weaknesses'] = copy['services'].first['weaknesses'].first(1)
    scenario['rooms']['front_office']['objects'] << copy
    admin(scenario)['creds']['localTo'] << id
  end

  test 'the fixture has no errors or warnings' do
    assert_equal [], check_network_ops(data).grep(/ERROR|WARNING/)
  end

  test 'the fixture passes the schema' do
    schema = File.expand_path('../../scripts/scenario-schema.json', __dir__)
    assert_equal [], JSON::Validator.fully_validate(schema, data)
  end

  test 'the schema takes only true for local and the four ways of looking' do
    schema = File.expand_path('../../scripts/scenario-schema.json', __dir__)
    [
      ->(s) { service(s)['local'] = false },
      ->(s) { rule(s)['foundBy'] = 'guess' },
      ->(s) { rule(s)['look']['extra'] = 'x' },
      ->(s) { rule(s)['look']['rule'] = 'x' * 121 },
      ->(s) { rule(s)['look']['help'] = [] }
    ].each do |change|
      s = data
      change.call(s)
      refute_equal [], JSON::Validator.fully_validate(schema, s)
    end
  end

  test 'local must be true' do
    ['yes', false, nil].each { |bad| assert_issue('`local` must be true') { |s| service(s)['local'] = bad } }
  end

  test 'local is only for a sign-in PC' do
    assert_issue('`local` is only for a sign-in PC') do |s|
      s['hosts'] = { 'box' => { 'name' => 'Box', 'network' => 'office_lan', 'services' => [{ 'name' => 'this_machine', 'local' => true }] } }
    end
  end

  test 'a PC inside a container takes no local service' do
    assert_issue('a PC inside a container takes no `local` service') do |s|
      desk = pc(s)
      objects = s['rooms']['front_office']['objects']
      objects.delete(desk)
      objects << { 'id' => 'desk_drawer', 'type' => 'safe', 'name' => 'Drawer', 'contents' => [desk] }
    end
  end

  test 'a file server takes no local service' do
    [{ 'host' => 'FD-DESK-01' }, { 'object' => 'fd_desk_01' }].each do |where|
      assert_issue('a file server takes no `local` service') do |s|
        s['resources'] = { 'team_share' => { 'kind' => 'file_share' }.merge(where) }
      end
    end
  end

  test 'a PC with a local service needs a network' do
    assert_issue('needs a network') { |s| s['rooms']['front_office'].delete('network') }
  end

  test 'a local service has no port, product, version, command line or decoys' do
    { 'port' => 22, 'product' => 'x', 'version' => '1', 'cli' => 'x' }.each do |key, value|
      assert_issue("a `local` service has no `#{key}`") { |s| service(s)[key] = value }
    end
    assert_issue('takes no decoys') { |s| service(s)['decoys'] = [] }
  end

  test 'at most one local service on a PC' do
    assert_issue('at most one `local` service') { |s| pc(s)['services'] << { 'name' => 'again', 'local' => true } }
  end

  test 'a network service still needs port, product and version, and takes no local fields' do
    %w[port product version].each do |key|
      assert_issue("needs `#{key}`") do |s|
        pc(s)['services'] << { 'name' => 'web', 'port' => 80, 'product' => 'x', 'version' => '1' }.except(key)
      end
    end
    { 'foundBy' => 'sudo', 'look' => {} }.each do |key, value|
      assert_issue("`#{key}` is only for a `local` service") do |s|
        pc(s)['services'] << { 'name' => 'web', 'port' => 80, 'product' => 'x', 'version' => '1',
                               'weaknesses' => [{ 'id' => 'w', key => value }] }
      end
    end
  end

  test 'family, foundBy and class of a local weakness' do
    assert_issue('has family sudo_rule, root_job or service_perms') { |s| rule(s)['family'] = 'shared' }
    assert_issue('`foundBy` must be sudo for sudo_rule') { |s| rule(s)['foundBy'] = 'cron' }
    assert_issue('`foundBy` must be config for a weakness with no family') { |s| settings(s)['foundBy'] = 'perms' }
    assert_issue('is of class "misconfig"') { |s| rule(s)['class'] = 'default_credentials' }
  end

  test 'a family weakness needs a user session and grants admin' do
    assert_issue('needs `needs.session: "user"`') { |s| rule(s).delete('needs') }
    assert_issue('needs `grants.session` with access "admin"') { |s| rule(s)['grants']['session']['access'] = 'user' }
    assert_issue('needs `grants.session` with access "admin"') { |s| rule(s).delete('grants') }
  end

  test 'the account reached is an account-only administrator of this PC' do
    text = 'must be an accountOnly administrator whose creds.localTo lists this PC'
    assert_issue(text) { |s| rule(s)['grants']['session']['account'] = 'receptionist' }
    assert_issue(text) { |s| admin(s)['creds'].delete('admin') }
    assert_issue(text) { |s| admin(s)['creds']['localTo'] = ['fd_desk_02'] }
    assert_issue(text) { |s| admin(s).delete('accountOnly') }
    assert_issue("credential account 'receptionist' #{text}") do |s|
      s['credentials']['desk_admin_password']['account'] = 'receptionist'
    end
  end

  test 'a password in a settings file takes no needs and grants a password credential' do
    assert_issue('takes no `needs`') { |s| settings(s)['needs'] = { 'session' => 'user' } }
    assert_issue('naming a credential of kind password') { |s| settings(s).delete('grants') }
    assert_issue('naming a credential of kind password') { |s| s['credentials']['desk_admin_password']['kind'] = 'hash' }
  end

  test 'look has exactly the keys of its shape, within their limits' do
    assert_issue('needs `look` with rule, help') { |s| rule(s).delete('look') }
    assert_issue('`look` takes only file, lines, not mode') { |s| settings(s)['look']['mode'] = 'x' }
    assert_issue('`look.rule` must be a string') { |s| rule(s)['look']['rule'] = ' ' }
    assert_issue('`look.rule` must be a string') { |s| rule(s)['look']['rule'] = 'x' * 121 }
    [[], ['x'] * 9, ['x' * 121], 'x', [1]].each do |bad|
      assert_issue('`look.help` must be a list') { |s| rule(s)['look']['help'] = bad }
    end
  end

  test 'the root_job and service_perms shapes pass' do
    {
      'root_job' => ['cron', { 'file' => '/etc/cron.d/x', 'job' => '* * * * * root /opt/x', 'script' => '/opt/x', 'mode' => '-rwxrwxrwx' }],
      'service_perms' => ['perms', { 'service' => 'deskbook', 'path' => 'C:\\Acme\\x.exe', 'acl' => 'Everyone: full' }]
    }.each do |family, (found_by, look)|
      s = data
      rule(s).merge!('family' => family, 'foundBy' => found_by, 'look' => look)
      if family == 'service_perms'
        pc(s)['system'] = 'windows'
        settings(s)['look']['file'] = 'C:\\Acme\\acme.ini'
      end
      assert_equal [], check_network_ops(s).grep(/ERROR|WARNING/), family
    end
  end

  test 'a planted path must be a full one for its own system' do
    job = { 'file' => '/etc/cron.d/x', 'job' => '* * * * * root /opt/x', 'script' => '/opt/x', 'mode' => '-rwxrwxrwx' }
    ['C:/Acme/x.cmd', 'opt/x'].each do |script|
      assert_issue('`look.script` must be a full path') do |s|
        rule(s).merge!('family' => 'root_job', 'foundBy' => 'cron', 'look' => job.merge('script' => script))
      end
    end
    assert_issue('`look.file` must be a full path') do |s|
      rule(s).merge!('family' => 'root_job', 'foundBy' => 'cron', 'look' => job.merge('file' => 'etc/cron.d/x'))
    end
    assert_issue('`look.file` must be a full path') { |s| settings(s)['look']['file'] = 'C:/Acme/acme.ini' }
  end

  test 'a Windows job has no job file, so what its file says is not checked' do
    s = data
    rule(s).merge!('family' => 'root_job', 'foundBy' => 'cron',
                   'look' => { 'file' => 'unused', 'job' => 'Daily 02:00', 'script' => 'C:\\Acme\\x.cmd', 'mode' => '-rwxrwxrwx' })
    pc(s)['system'] = 'windows'
    service(s)['weaknesses'] = service(s)['weaknesses'].first(1)
    assert_equal([], check_network_ops(s).select { |line| line.include?('`look.') })
  end

  test 'tabs, line breaks and hidden characters in a look are refused' do
    ["a\tb", "a\nb", "a\u00a0b", "a\u200bb"].each do |text|
      assert_issue('`look.rule` has a tab, a line break or a hidden character') { |s| rule(s)['look']['rule'] = text }
      assert_issue('`look.lines` has a tab, a line break or a hidden character') { |s| settings(s)['look']['lines'] = [text] }
    end
  end

  test 'more planted paths of a kind than a console copies is an error' do
    assert_issue('at most 24') do |s|
      one = settings(s)
      (1..7).each do |n|
        copy = JSON.parse(JSON.generate(pc(s))).merge('id' => "spare_#{n}", 'host' => "SPARE-#{n}")
        copy['services'].first['weaknesses'] = (1..4).map do |w|
          one.merge('id' => "conf_#{w}", 'look' => one['look'].merge('file' => "/etc/acme/p#{n}#{w}.conf"))
        end
        s['rooms']['front_office']['objects'] << copy
      end
    end
  end

  test 'a third PC with a way up is a warning, two are not' do
    s = data
    # The fixture has two already (the front desk and the back office)
    assert_equal [], check_network_ops(s).grep(/ERROR|WARNING/)
    add_way_up(s, 'fd_desk_04')
    assert(check_network_ops(s).any? { |line| line.include?('WARNING') && line.include?('3 PCs have a local way up') })
  end

  test 'a scenario without the setting raises nothing about it' do
    out = check_network_ops(NetworkOpsScenario.techniques_scenario)
    assert_equal [], out.grep(/`local`|foundBy|`look|local way up|needs `(port|product|version)`/)
  end
end
