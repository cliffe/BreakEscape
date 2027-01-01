require 'test_helper'

module BreakEscape
  # The one ERB binding every renderer uses (plan step 5). The server's behaviour is the truth:
  # vm_flags_json returns a Hash, '{}' when a context names no flags for the VM, and the fallback
  # array only with no context at all. json(value) makes any authored value safe to paste into
  # JSON text. Mission::ScenarioBinding is an alias of this class, so the old readers keep working.
  class ScenarioBindingTest < ActiveSupport::TestCase
    def test_mission_alias_is_the_lib_class
      assert_same BreakEscape::ScenarioBinding, BreakEscape::Mission::ScenarioBinding
    end

    def test_vm_object_standalone_uses_fallback
      b = ScenarioBinding.new({})
      assert_equal({ 'id' => 1, 'title' => 'kali', 'ip' => '10.0.0.1' },
                   JSON.parse(b.vm_object('kali', { 'id' => 1, 'title' => 'kali', 'ip' => '10.0.0.1' })))
    end

    def test_vm_object_overrides_ip_from_vm_ips
      b = ScenarioBinding.new('vm_ips' => { 'kali' => '192.168.5.9' })
      assert_equal '192.168.5.9', JSON.parse(b.vm_object('kali', { 'ip' => '10.0.0.1' }))['ip']
    end

    def test_vm_object_hacktivity_mode_returns_vm
      b = ScenarioBinding.new('hacktivity_mode' => true,
                              'vms' => [{ 'title' => 'kali', 'ip' => '172.16.0.4' }])
      assert_equal({ 'title' => 'kali', 'ip' => '172.16.0.4' }, JSON.parse(b.vm_object('kali', {})))
    end

    def test_flags_for_vm
      assert_equal ['f1', 'f2'], JSON.parse(ScenarioBinding.new({}).flags_for_vm('desktop', ['f1', 'f2']))
      withctx = ScenarioBinding.new('flags_by_vm' => { 'desktop' => ['real1'] })
      assert_equal ['real1'], JSON.parse(withctx.flags_for_vm('desktop', ['f1']))
    end

    def test_flags_for_vm_slice
      b = ScenarioBinding.new('flags_by_vm' => { 'desktop' => %w[a b c d] })
      assert_equal %w[a b c], JSON.parse(b.flags_for_vm_slice('desktop', 0, 3, []))
      assert_equal %w[d], JSON.parse(b.flags_for_vm_slice('desktop', 3, 1, []))
      # No context: the fallback.
      assert_equal %w[x], JSON.parse(ScenarioBinding.new({}).flags_for_vm_slice('desktop', 0, 1, %w[x]))
    end

    def test_vm_flags_json_without_context_uses_fallback_as_hash
      b = ScenarioBinding.new({})
      assert_equal({ 'flag_1' => 'f1', 'flag_2' => 'f2' }, JSON.parse(b.vm_flags_json('lab', ['f1', 'f2'])))
    end

    def test_vm_flags_json_with_context
      b = ScenarioBinding.new('flags_by_vm' => { 'lab' => %w[real1 real2] })
      assert_equal({ 'flag_1' => 'real1', 'flag_2' => 'real2' }, JSON.parse(b.vm_flags_json('lab', ['x'])))
    end

    def test_vm_flags_json_context_without_this_vm_is_empty_object
      # A context present but naming no flags for this VM returns '{}', not the static fallback,
      # so a wrong VM key surfaces as empty rather than validating against placeholders.
      b = ScenarioBinding.new('flags_by_vm' => { 'other' => ['x'] })
      assert_equal '{}', b.vm_flags_json('lab', ['f1'])
    end

    def test_json_helper_escapes
      b = ScenarioBinding.new({})
      assert_equal '"he said \"hi\""', b.json('he said "hi"')
      assert_equal '"a\\\\b"', b.json('a\\b')
      assert_equal '"café"', b.json('café')
      assert_equal '"line1\nline2"', b.json("line1\nline2")
      assert_equal '42', b.json(42)
      assert_equal 'null', b.json(nil)
    end

    def test_render_returns_rendered_string
      out = ScenarioBinding.render('{ "x": <%= json("a") %>, "n": <%= 1 + 1 %> }')
      assert_equal({ 'x' => 'a', 'n' => 2 }, JSON.parse(out))
    end

    def test_render_builds_binding_after_a_caller_seed
      # The binding is built inside render, so a seed set immediately before is honoured for the
      # pin draw. Same seed, same pin; the password and code come from SecureRandom (unseeded).
      srand(1234)
      first = JSON.parse(ScenarioBinding.render('{ "pin": <%= json(random_pin) %> }'))['pin']
      srand(1234)
      second = JSON.parse(ScenarioBinding.render('{ "pin": <%= json(random_pin) %> }'))['pin']
      assert_equal first, second
    end

    # unused_in_mission: a dealt code that is no other number in the mission's text.
    def drawing(text, values)
      left = values.dup
      b = ScenarioBinding.new({})
      b.reading(text, 'test_mission')
      b.define_singleton_method(:next_value) { left.size > 1 ? left.shift : left.first }
      b
    end

    def test_unused_in_mission_draws_again_while_the_value_is_in_the_text
      b = drawing('"delay": 1234, "colour": "#ab5678", "ms": "9012ms"', %w[1234 5678 9012 3456])
      assert_equal '3456', b.unused_in_mission { b.next_value }
    end

    def test_unused_in_mission_ignores_part_of_a_longer_number
      b = drawing('"at": 912345', %w[1234 9999])
      assert_equal '1234', b.unused_in_mission { b.next_value }
    end

    def test_unused_in_mission_works_from_a_rendered_template
      text = '<% n = (1..3).map { |i| i * 11 }; v = unused_in_mission { n.shift } %>{ "a": 11, "b": "22", "code": <%= v %> }'
      assert_equal 33, JSON.parse(ScenarioBinding.render(text))['code']
    end

    def test_unused_in_mission_stops_at_its_limit
      assert_equal ScenarioBinding::UNUSED_DRAWS, count_draws('1') { '1' }
    end

    def test_unused_in_mission_gives_up_safely_and_never_logs_the_value
      logged = StringIO.new
      old = Rails.logger
      Rails.logger = Logger.new(logged)
      b = drawing('7777', %w[7777])
      assert_equal '7777', b.unused_in_mission { b.next_value }
      assert_includes logged.string, 'test_mission'
      assert_equal 1, logged.string.lines.size
      assert_not_includes logged.string, '7777'
    ensure
      Rails.logger = old
    end

    def count_draws(text, &block)
      b = drawing(text, ['x'])
      draws = 0
      old = Rails.logger
      Rails.logger = Logger.new(IO::NULL)
      b.unused_in_mission do
        draws += 1
        block.call
      end
      draws
    ensure
      Rails.logger = old
    end

    def test_unused_in_mission_without_a_template_draws_once
      draws = 0
      assert_equal 1234, ScenarioBinding.new({}).unused_in_mission { draws += 1; 1234 }
      assert_equal 1, draws
    end

    # A template that never calls it renders byte for byte as plain ERB over the same binding.
    def test_a_template_that_does_not_call_it_is_unchanged
      text = %({ "pin": <%= json(random_pin) %>, "n": <%= rand(10**9) %>, "flags": <%= flags_for_vm('a', ['f']) %> }\n)
      srand(99)
      plain = ERB.new(text).result(ScenarioBinding.new({}).get_binding)
      srand(99)
      assert_equal plain, ScenarioBinding.render(text, {}, 'test_mission')
    end
  end
end
