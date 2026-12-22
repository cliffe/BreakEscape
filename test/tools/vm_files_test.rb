# frozen_string_literal: true

require 'minitest/autorun'
require 'stringio'
require 'tmpdir'
require 'fileutils'
require_relative '../../tools/vm_files'

# Run with: ruby -Itest test/tools/vm_files_test.rb
# Fixtures hold fake values only, in a fake SecGen tree. `set` only ever touches
# copies in a temp folder.
class VmFilesTest < Minitest::Test
  PW = 'FakePw_Q7x'
  SHIFT = 'FakeKey_Z9w'
  JSON_PW = 'FakeJson_M3k'
  OPTIONS = %w[FakeOptA_b1c FakeOptB_d2e].freeze
  STORED = 'FakeStore_K2j'
  SECRETS = [PW, SHIFT, JSON_PW, STORED, *OPTIONS].freeze
  BOX = 'box/acct:alice'
  FTP = 'box/proftpd_133c_backdoor'

  def self.rot(str, shift)
    str.gsub(/[A-Za-z]/) { |c| (((c.ord - (c.ord < 97 ? 65 : 97) + shift) % 26) + (c.ord < 97 ? 65 : 97)).chr }
  end

  def self.disguises
    [PW, PW.upcase, PW.reverse, [PW].pack('m0'), ["a#{PW}"].pack('m0'), ["ab#{PW}"].pack('m0'),
     PW.unpack1('H*'), rot(PW, 13), rot(PW, 7), PW.chars.join(' '), PW.chars.join('-')]
  end

  def setup
    @dir = Dir.mktmpdir('vm_files')
    write('modules/vulnerabilities/unix/ftp/proftpd_133c_backdoor/secgen_metadata.xml', <<~X)
      <?xml version="1.0"?>
      <vulnerability xmlns="http://www.github/cliffe/SecGen/vulnerability">
        <default_input into="pre_leaked_filenames"><value>note</value></default_input>
        <default_input into="leaked_filenames"><generator type="filename_generator"/></default_input>
      </vulnerability>
    X
    @xml = write('scenarios/break_escape/safetynet/m02_fixture.xml', fixture)
  end

  def teardown
    FileUtils.remove_entry(@dir)
  end

  def write(name, body)
    path = File.join(@dir, name)
    FileUtils.mkdir_p(File.dirname(path))
    File.binwrite(path, body)
    path
  end

  def fixture
    disguised = self.class.disguises.map { |d| "<value>note #{d} end</value>" }.join("\n")
    <<~X
      <?xml version="1.0"?>
      <scenario xmlns="http://www.github/cliffe/SecGen/scenario">
        <name>Fixture</name>
        <system>
          <system_name>box</system_name>
          <input into_datastore="accounts_ds">
            <generator type="account">
              <input into="username"><value>alice</value></input>
              <input into="password"><value>#{PW}</value></input>
              <input into="super_user"><value>false</value></input>
              <input into="leaked_filenames"><value>diary</value><value>list_#{PW}</value></input>
              <input into="strings_to_leak">
                <!-- setup note: #{PW} -->
                <encoder module_path="modules/encoders/selector/concatenate">
                  <input into="strings_to_encode">
                    <value>Dear diary, meet at 07:45 code 481516</value>
                    <generator type="flag_generator"/>
                  </input>
                </encoder>
                <encoder type="^(ascii|alpha)_reversible$">
                  <input into="strings_to_encode"><value>backup of alice</value></input>
                  <input into="shift_key"><value>#{SHIFT}</value></input>
                </encoder>
              </input>
            </generator>
          </input>
          <input into_datastore="store_a"><value>#{STORED}</value></input>
          <input into_datastore="store_b"><datastore>store_a</datastore></input>
          <input into_datastore="plain_ds"><value>10.0.0.5</value></input>
          <input into_datastore="spare_pass">
            <generator type="strong_password_generator"/>
          </input>
          <utility module_path=".*/parameterised_accounts">
            <input into="accounts">
              <value>{"username":"bob","password":"#{JSON_PW}","strings_to_leak":["hi #{JSON_PW}"]}</value>
              <value>{broken "password": "#{JSON_PW}"</value>
              <datastore>accounts_ds</datastore>
            </input>
          </utility>
          <vulnerability module_path=".*/proftpd_133c_backdoor">
            <input into="welcome_msg"><value>Welcome #{PW}</value></input>
            <input into="leaked_filenames"><value>ops_log</value></input>
            <input into="strings_to_leak">
              #{disguised.lines.first(1).join}
              <encoder module_path="modules/encoders/selector/concatenate">
                <input into="strings_to_encode"><value>Second report
      root hash $6$saltsalt$abcdefabcdefabcdef
      wallet 1A2b3C4d5E6f7G8h9J0k
      -----BEGIN KEY-----
      zzzz
      -----END KEY-----
      flag{not_a_real_one}
      the password is Spring</value></input>
              </encoder>
            </input>
            <input into="strings_to_pre_leak">#{disguised}</input>
            <input into="base64_file"><value>Opaque thing</value></input>
          </vulnerability>
          <vulnerability module_path=".*/ssh_root_login">
            <input into="root_password"><datastore>store_b</datastore></input>
            <input into="known_password">
              <generator type="string_selector">
                <input into="strings_to_encode">
                  <value>#{OPTIONS[0]}</value>
                  <value>#{OPTIONS[1]}</value>
                </input>
              </generator>
            </input>
            <input into="port"><generator module_path=".*/random_number"/></input>
          </vulnerability>
          <network type="private_network">
            <input into="IP_address"><datastore access="0">plain_ds</datastore></input>
          </network>
          <build type="cleanup">
            <input into="root_password"><datastore>spare_pass</datastore></input>
          </build>
        </system>
      </scenario>
    X
  end

  def vm(*args, input: '')
    out = StringIO.new
    err = StringIO.new
    status = VmFiles.run(args, out: out, err: err, input: StringIO.new(input))
    [status, out.string, err.string]
  end

  def list(*extra, file: @xml)
    vm('list', file, *extra)[1]
  end

  def show(id, *extra, file: @xml)
    vm('show', file, id, *extra)[1]
  end

  def set(id, text, file: @xml)
    vm('set', file, id, '--from', '-', input: text)
  end

  def ids(file: @xml)
    VmFiles::Scenario.new(file).items.map(&:id)
  end

  def item(id, file: @xml)
    VmFiles::Scenario.new(file).items.find { |i| i.id == id }
  end

  def squash(text)
    text.downcase.gsub(/[^a-z0-9]/, '')
  end

  def assert_no_secret(text)
    haystack = squash(text)
    SECRETS.each do |secret|
      forms = [secret, secret.reverse, secret.unpack1('H*'), [secret].pack('m0').delete('=')]
      forms += (1..25).map { |n| self.class.rot(secret, n) }
      forms.each { |f| refute_includes haystack, squash(f), 'a fake secret reached the output' }
    end
  end

  def test_ids_stay_stable_when_text_above_grows
    before = ids
    grown = write('scenarios/break_escape/safetynet/m02_grown.xml',
                  fixture.sub('<system>', "#{"<!-- pad -->\n" * 10}<system>"))
    assert_equal before, ids(file: grown)
    assert_includes before, "#{BOX}/strings_to_leak[1]"
    assert_includes before, "#{FTP}/strings_to_pre_leak[0]"
    assert_equal before, before.uniq
  end

  def test_pairing_default_filename_and_unclear_order
    assert_equal '/home/alice/diary', item("#{BOX}/strings_to_leak[0]").path
    assert_equal '/home/ftp/note', item("#{FTP}/strings_to_pre_leak[0]").path
    # One bare value and one encoder under the same input: order is unclear.
    assert_equal 'cannot tell (pairing)', item("#{FTP}/strings_to_leak[0]").path
    assert_match(/strings_to_leak\[0\] \(\+leaked_filenames\[0\]\)/, list)
  end

  def test_path_only_inputs_show_in_the_path
    add = <<~X
      <vulnerability module_path=".*/nfs_overshare">
        <input into="storage_directory"><value>/srv/share_#{PW}</value></input>
        <input into="leaked_filenames"><value>a.txt</value></input>
        <input into="strings_to_leak"><value>x</value></input>
      </vulnerability>
    X
    file = write('scenarios/break_escape/safetynet/m02_nfs.xml', fixture.sub('</system>', "#{add}</system>"))
    path = item('box/nfs_overshare/strings_to_leak[0]', file: file).path
    assert_equal '/srv/share_[SECRET]/a.txt', path
    assert_includes show('box/nfs_overshare/storage_directory[0]', file: file), '[HIDDEN'
  end

  def test_generators_print_as_types
    assert_includes show("#{BOX}/strings_to_leak[0]"), '[FLAG]'
    out = list
    assert_includes out, '[GEN:strong_password_generator]'
    assert_includes out, '[RANDOM:random_number]'
  end

  def test_secret_named_inputs_json_keys_and_selector_options
    assert_includes show("#{BOX}/password[0]"), '[SECRET:password]'
    json = show('box/parameterised_accounts/accounts[0]')
    assert_includes json, '"password": "[SECRET:password]"'
    assert_includes json, '"username": "bob"'
    selector = show('box/ssh_root_login/known_password[0]')
    assert_equal 2, selector.scan('[SECRET:known_password]').size
    assert_no_secret json + selector
  end

  def test_taint_follows_datastores
    assert_includes show('box/ssh_root_login/root_password[0]'), '[DS:store_b]'
    scenario = VmFiles::Scenario.new(@xml)
    assert_equal '[SECRET]', scenario.masker.mask(STORED)
    assert_includes show('box/datastore/store_a[0]'), '[SECRET:store_a]'
    assert_includes show('box/network/IP_address[0]'), '[DS:plain_ds[0]]'
    assert_includes show('box/datastore/plain_ds[0]'), '10.0.0.5'
  end

  def test_account_documents_are_not_secrets
    text = show("#{BOX}/strings_to_leak[0]")
    assert_includes text, 'Dear diary'
  end

  def test_disguised_repeats_are_masked
    self.class.disguises.each_index do |n|
      text = show("#{FTP}/strings_to_pre_leak[#{n}]")
      assert_match(/note \[(M\d+|SECRET)\]\S{0,3} end/, text, "disguise #{n}")
      assert_no_secret text
    end
  end

  def test_pattern_masks
    text = show("#{FTP}/strings_to_leak[1]")
    ['$6$', '1A2b3C4d', 'zzzz', 'not_a_real_one', 'Spring'].each { |s| refute_includes text, s }
    assert_includes text, 'Second report'
    diary = show("#{BOX}/strings_to_leak[0]")
    refute_includes diary, '07:45'
    refute_includes diary, '481516'
  end

  def test_prose_stub_and_short_secret_warning
    assert_includes show("#{FTP}/strings_to_leak[1]"), 'the password is [M'
    short = write('scenarios/break_escape/safetynet/m02_short.xml', fixture.sub(">#{PW}<", '>q1<'))
    assert_includes show("#{BOX}/strings_to_leak[0]", file: short), 'under 3 characters'
  end

  def test_unclassified_comments_and_unparsed_json_are_hidden
    assert_includes show("#{FTP}/base64_file[0]"), '[HIDDEN: unclassified input base64_file]'
    assert_includes show("#{BOX}/strings_to_leak[0]"), '<!-- [comment, 3 words] -->'
    assert_includes show('box/parameterised_accounts/accounts[1]'), '[HIDDEN: unparsed JSON]'
  end

  def test_no_command_prints_a_fake_secret
    outputs = [vm('list', @xml)]
    ids.each do |id|
      outputs << vm('show', @xml, id) << vm('show', @xml, id, '--body') << set(id, 'replacement')
      outputs << vm('set-path', @xml, id, 'renamed')
    end
    outputs << vm('show', @xml, 'box/nothing[0]') << vm('list', @xml, '--kind', 'web')
    outputs.each { |_, out, err| assert_no_secret out + err }
  end

  def test_malformed_xml_gives_a_generic_error
    broken = write('scenarios/break_escape/safetynet/m02_broken.xml', fixture.sub('</system>', "<oops #{PW}"))
    status, out, err = vm('list', broken)
    assert_equal 3, status
    assert_empty out
    assert_no_secret err
    refute_includes err, 'Dear'
  end

  def test_grep_matches_masked_text_only
    assert_equal 1, vm('list', @xml, '--grep', PW)[0]
    assert_equal 1, vm('show', @xml, "#{BOX}/password[0]", '--grep', PW)[0]
    assert_equal 0, vm('list', @xml, '--grep', 'Dear diary')[0]
    assert_equal 2, vm('list', @xml, '--grep', '(')[0]
  end

  def test_edit_allowlist
    id = "#{BOX}/strings_to_leak[1]"
    assert_equal 0, set(id, 'New text')[0]
    %w[m01 m04 m05 m07].each do |m|
      other = write("scenarios/break_escape/safetynet/#{m}_fixture.xml", fixture)
      assert_equal 4, set(id, 'New text', file: other)[0], m
      assert_equal fixture, File.binread(other)
    end
    outside = write('elsewhere/m02_fixture.xml', fixture)
    assert_equal 4, set(id, 'New text', file: outside)[0]
    assert_equal 2, vm('set', outside, id, '--from', '-', '--owner-approved', 'please')[0]
    assert_equal fixture, File.binread(outside)
  end

  def test_secret_generator_datastore_and_json_edits_are_refused
    ["#{BOX}/password[0]", 'box/datastore/spare_pass[0]', 'box/network/IP_address[0]',
     'box/parameterised_accounts/accounts[0]', 'box/datastore/store_a[0]', "#{FTP}/base64_file[0]"].each do |id|
      assert_equal 3, set(id, 'x')[0], id
    end
    assert_equal fixture, File.binread(@xml)
  end

  def test_placeholders_round_trip
    id = "#{BOX}/strings_to_leak[0]"
    body = show(id, '--body')
    assert_equal 'Dear diary, meet at [M1] code [M2]', body
    assert_equal 0, set(id, "Changed: #{body}\n")[0]
    assert_equal fixture.sub('Dear diary', 'Changed: Dear diary'), File.binread(@xml)
    ['meet [M1]', 'meet [M1] [M1] [M2]', 'meet [M1] [M2] [M3]', 'meet [M1] [M2] [Mx'].each do |bad|
      assert_equal 3, set(id, bad)[0], bad
    end
  end

  def variant(name, from, to)
    write("scenarios/break_escape/safetynet/m02_#{name}.xml", fixture.sub(from, to))
  end

  def test_set_reports_only_counts
    status, out, = vm('set-path', @xml, "#{BOX}/leaked_filenames[0]", 'journal')
    assert_equal 0, status
    assert_equal "changed #{BOX}/leaked_filenames[0] value 0: 1 -> 1 words\n", out
    assert_equal fixture.sub('<value>diary<', '<value>journal<'), File.binread(@xml)
    status, out, err = set("#{BOX}/strings_to_leak[1]", "now #{PW}")
    assert_equal 0, status
    assert_equal "changed #{BOX}/strings_to_leak[1] value 0: 3 -> 2 words\n", out
    assert_empty err
  end

  def test_set_refuses_to_move_a_hidden_span_out_of_its_mask
    file = variant('move', 'backup of alice', 'the password is Zebracorn at 12:30')
    before = File.binread(file)
    id = "#{BOX}/strings_to_leak[1]"
    assert_equal 'the password is [M1] at [M2]', show(id, '--body', file: file)
    ['use [M1] to log in at [M2]', 'the password is [M1] door 1[M2]', 'x[M1] at [M2]',
     '{"a": "the password is [M1] at [M2]"}'].each do |text|
      status, out, err = set(id, text, file: file)
      assert_equal 3, status, text
      refute_includes out + err, 'Zebracorn'
      assert_equal before, File.binread(file)
    end
    assert_equal 0, set(id, 'at [M2] the password was [M1]', file: file)[0]
    refute_includes show(id, file: file) + list(file: file), 'Zebracorn'
  end

  def test_a_secret_with_a_slash_is_masked_in_paths
    slashed = 'FakeSl/ash_P4t'
    body = fixture.sub(SHIFT, slashed).sub("list_#{PW}", "notes_#{slashed}")
    file = write('scenarios/break_escape/safetynet/m02_slash.xml', body)
    out = list(file: file) + ids(file: file).map { |id| show(id, file: file) }.join
    assert_includes out, '/home/alice/notes_[SECRET]'
    refute_match(/fakesl|ash_p4t/i, out)
  end

  def test_prose_passwords_are_masked
    masker = VmFiles::Masker.new
    ['password was Zq', 'pw: Zq', 'pw Zq', 'passwd Zq', 'Login gary / Zq', 'login a / Zq', 'password: gary / Zq',
     'the password for gary is Zq', 'creds gary:Zq', 'credentials = Zq'].each do |line|
      refute_includes masker.mask(line), 'Zq', line
    end
    refute_includes masker.mask('PIN 123'), '123'
    assert_equal '/home/pw/notes', masker.mask('/home/pw/notes', path: true)
  end

  def test_set_path_refuses_absolute_and_parent_names
    ['/etc/cron.d/evil', '~/evil', '../evil', 'a/../../evil'].each do |name|
      assert_equal 3, vm('set-path', @xml, "#{BOX}/leaked_filenames[0]", name)[0], name
    end
    assert_equal 3, set("#{BOX}/leaked_filenames[0]", '/etc/evil')[0]
    assert_equal fixture, File.binread(@xml)
  end

  def test_datastore_values_are_read_only
    add = '<input into_datastore="greeting"><value>Hello there</value></input>' \
          '<utility module_path=".*/after_login_message">' \
          '<input into="strings_to_leak"><datastore>greeting</datastore></input></utility>'
    file = variant('store', '</system>', "#{add}</system>")
    before = File.binread(file)
    assert_includes show('box/datastore/greeting[0]', file: file), 'read-only'
    assert_equal 3, set('box/datastore/greeting[0]', 'Changed', file: file)[0]
    assert_equal before, File.binread(file)
  end

  def test_bytes_outside_the_value_are_unchanged
    base = <<~X.chomp
      <?xml version="1.0"?>
      <scenario xmlns="http://www.github/cliffe/SecGen/scenario">
        <system><system_name>s</system_name>
          <utility module_path=".*/after_login_message">
            <input into="strings_to_leak">
              <value>one &amp; two
      three</value>
              <value><![CDATA[a < b
      c]]></value>
            </input>
          </utility>
        </system>
      </scenario>
    X
    crlf = base.gsub("\n", "\r\n")
    file = write('scenarios/break_escape/safetynet/m03_bytes.xml', crlf)
    File.chmod(0o640, file)
    first = 's/after_login_message/strings_to_leak[0]'
    second = 's/after_login_message/strings_to_leak[1]'

    assert_equal 0, set(first, "four < five\nsix", file: file)[0]
    expected = crlf.sub("one &amp; two\r\nthree", "four &lt; five\r\nsix")
    assert_equal expected, File.binread(file)
    assert_equal 0o640, File.stat(file).mode & 0o777

    assert_equal 0, set(second, "d > e\nf", file: file)[0]
    assert_equal expected.sub("a < b\r\nc", "d > e\r\nf"), File.binread(file)
    assert_equal 3, set(second, 'x ]]> y', file: file)[0]
  end

  def test_failed_check_restores_the_file
    original = VmFiles::Editor.instance_method(:encode)
    VmFiles::Editor.send(:define_method, :encode) { |text, _| "#{text}</value><value>extra" }
    assert_equal 5, set("#{BOX}/strings_to_leak[1]", 'changed')[0]
    assert_equal fixture, File.binread(@xml)
  ensure
    VmFiles::Editor.send(:define_method, :encode, original)
    VmFiles::Editor.send(:private, :encode)
  end

  def test_read_only_target_is_refused
    File.chmod(0o444, @xml)
    skip 'running as root' if File.writable?(@xml)
    assert_equal 4, set("#{BOX}/strings_to_leak[1]", 'changed')[0]
  end

  def test_real_safetynet_files_show_no_literal_secret
    root = ENV.fetch('SECGEN_DIR', '/home/cliffe/Files/Projects/Code/SecGen-vl1-read')
    files = Dir.glob(File.join(root, 'scenarios/break_escape/safetynet/*.xml'))
    skip 'no SecGen checkout' if files.empty?

    files.each do |file|
      status, out, = vm('list', file)
      shown = VmFiles::Scenario.new(file)
      view = VmFiles::View.new(shown)
      out += shown.items.map { |i| view.show(i) }.join("\n")
      text = out.downcase.gsub(/\[[^\]\n]*\]/, ' ')
      leaks = literal_secrets(file).count { |s| text.match?(/(?<![a-z0-9])#{Regexp.escape(s.downcase)}(?![a-z0-9])/) }
      # Counts only: a failure must not print file contents.
      assert(status.zero? && leaks.zero?, "#{File.basename(file)}: status #{status}, #{leaks} literal secret(s) shown")
    end
  end

  # Literal values of password-like inputs and JSON keys, collected without the tool.
  def literal_secrets(file)
    found = []
    walk = lambda do |element, secret|
      secret ||= element.name == 'input' && element.attributes['into'].to_s.match?(/password|_key|flag|secret/i)
      found << element.text.to_s.strip if secret && element.name == 'value'
      if element.name == 'value' && element.text.to_s.strip.start_with?('{')
        element.text.scan(/"[a-z_]*password"\s*:\s*"([^"]+)"/i) { |m| found << m[0] }
      end
      element.elements.each { |child| walk.call(child, secret) }
    end
    walk.call(REXML::Document.new(File.read(file, encoding: 'UTF-8')).root, false)
    found.select { |s| s.length >= 4 }.uniq
  end
end
