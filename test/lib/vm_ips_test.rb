# frozen_string_literal: true

require 'test_helper'

# Player-supplied VM addresses (vm_ips_json on POST /games) and the templates that print them.
# A value that breaks out of its JSON string could add or replace scenario keys after
# JSON.parse (the last duplicate key wins), so VmIps drops anything that is not a plain address
# and the templates escape the value with json_text as well.
module BreakEscape
  class VmIpsTest < ActiveSupport::TestCase
    # Closes the JSON string, adds a key, and reopens a string for the template's closing quote.
    HOSTILE = '1.2.3.4", "INJECTED_KEY": "pwned", "objectives": [], "x": "'

    # Each template that prints a vm_ips address inside a JSON string, and the VM titles it reads.
    TEMPLATES = {
      'm02_ransomed_trust' => %w[hospital_backup_server],
      'm04_critical_failure' => %w[bms_jump_server],
      'm09_digital_archaeology' => %w[catalogue_server tomb_beta_server],
      'm10_full_disclosure' => %w[bunker_monitor release_host core_host]
    }.freeze

    def render(mission, vm_context)
      template = File.read(Engine.root.join('scenarios', mission, 'scenario.json.erb'))
      ScenarioBinding.render(template, vm_context)
    end

    def keys_anywhere(node, acc = Set.new)
      case node
      when Hash then node.each { |k, v| acc << k; keys_anywhere(v, acc) }
      when Array then node.each { |v| keys_anywhere(v, acc) }
      end
      acc
    end

    test 'sanitise keeps safe names with plain IPv4 and IPv6 addresses' do
      clean = VmIps.sanitise({ 'kali' => '10.0.0.5', 'bms_jump_server' => ' 192.168.100.10 ',
                               'desktop-2' => 'fe80::1', 'mapped' => '::ffff:1.2.3.4' })
      assert_equal({ 'kali' => '10.0.0.5', 'bms_jump_server' => '192.168.100.10',
                     'desktop-2' => 'fe80::1', 'mapped' => '::ffff:1.2.3.4' }, clean)
    end

    test 'sanitise drops quote-breaking, malformed and non-string values' do
      clean = VmIps.sanitise({ 'kali' => HOSTILE, 'short' => '10.0.0', 'cidr' => '10.0.0.0/8',
                               'zone' => 'fe80::1%eth0', 'host' => 'example.com', 'num' => 5,
                               'obj' => { 'a' => 1 }, 'arr' => ['1.1.1.1'], 'nil' => nil,
                               'bad name!' => '1.1.1.1', 'a"b' => '1.1.1.1', ('x' * 65) => '1.1.1.1',
                               'ok' => '10.0.0.6' })
      assert_equal({ 'ok' => '10.0.0.6' }, clean)
    end

    test 'sanitise caps the number of entries and accepts a non-Hash as empty' do
      big = (1..100).to_h { |i| ["vm#{i}", "10.0.0.#{i}"] }
      assert_equal VmIps::MAX_ENTRIES, VmIps.sanitise(big).size
      assert_equal({}, VmIps.sanitise(nil))
      assert_equal({}, VmIps.sanitise(['10.0.0.1']))
      assert_equal({}, VmIps.sanitise('10.0.0.1'))
    end

    test 'parse returns nil for text that is not a JSON object' do
      assert_nil VmIps.parse('not json')
      assert_nil VmIps.parse('["10.0.0.1"]')
      assert_equal({ 'kali' => '10.0.0.5' }, VmIps.parse('{"kali":"10.0.0.5","bad":"1\\"2"}'))
    end

    test 'json_text escapes a value for the middle of a JSON string' do
      binding_obj = ScenarioBinding.new
      assert_equal '10.0.0.5', binding_obj.json_text('10.0.0.5')
      assert_equal JSON.parse(%("a#{binding_obj.json_text(HOSTILE)}b")), "a#{HOSTILE}b"
    end

    # The template's own escaping, with VmIps bypassed: the hostile text lands in the rendered
    # string as text and adds no key anywhere in the scenario.
    TEMPLATES.each do |mission, titles|
      test "#{mission}: a quote-breaking vm_ips value adds no key and stays text" do
        clean = JSON.parse(render(mission, {}))
        hostile_ctx = { 'vm_ips' => titles.to_h { |t| [t, HOSTILE] } }
        out = JSON.parse(render(mission, hostile_ctx))

        assert_not keys_anywhere(out).include?('INJECTED_KEY')
        assert_equal keys_anywhere(clean), keys_anywhere(out), 'hostile value changed the key set'
        assert_equal clean['objectives'], out['objectives']
        assert_equal clean['player'], out['player'] if clean.key?('player')
        assert_includes JSON.generate(out), JSON.generate(HOSTILE)[1...-1],
                        'the hostile text should appear as escaped string text'
      end

      test "#{mission}: a valid vm_ips address is printed where the template uses it" do
        out = render(mission, { 'vm_ips' => titles.to_h { |t| [t, '10.9.8.7'] } })
        JSON.parse(out)
        assert_includes out, '10.9.8.7'
      end
    end

    # Playtest 2 F13: m02's three texts that name the backup server (Gary's access notes, the
    # network diagram, the drop-site manifest) print the VM set's address, or wording, never the
    # old hard-coded default.
    def m02_backup_texts(vm_context)
      out = JSON.parse(render('m02_ransomed_trust', vm_context))
      texts = []
      walk = lambda do |node|
        case node
        when Hash then node.each_value { |v| walk.call(v) }
        when Array then node.each { |v| walk.call(v) }
        when String then texts << node if node.include?('BACKUP SERVER -- ACCESS NOTES') ||
                                          node.include?('HOSPITAL NETWORK DIAGRAM') ||
                                          node.include?('VERIFIED RESTORE MANIFEST')
        end
      end
      walk.call(out)
      texts
    end

    test 'm02: the backup server notes print the VM set address and never 172.16.0.3' do
      texts = m02_backup_texts({ 'vm_ips' => { 'hospital_backup_server' => '10.9.8.7' } })
      assert_equal 3, texts.size
      texts.each do |t|
        assert_includes t, '10.9.8.7'
        assert_not_includes t, '172.16.0.3'
      end
      hv = m02_backup_texts({ 'hacktivity_mode' => true,
                              'vms' => [{ 'title' => 'hospital_backup_server', 'ip' => '10.20.30.40' }] })
      assert(hv.all? { |t| t.include?('10.20.30.40') && !t.include?('172.16.0.3') })
    end

    test 'm02: with no VM address the backup server notes use the fallback wording' do
      texts = m02_backup_texts({})
      assert_equal 3, texts.size
      texts.each do |t|
        assert_includes t, 'backup01.stcatherines.local'
        assert_not_includes t, 'VM list'
        assert_not_includes t, '172.16.0.3'
      end
    end
  end
end
