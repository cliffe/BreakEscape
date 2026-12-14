# frozen_string_literal: true

require 'minitest/autorun'
require 'tempfile'
require_relative '../../tools/pq_lodge_diff'

# The pure parts of tools/pq_lodge_diff.rb: expected-entry matching and the bootstrap invariants.
class PqLodgeDiffTest < Minitest::Test
  C = PqLodgeDiff::Change # plain Minitest: no Rails, no database, so no test lock

  def entry(source, path, change, extra = {})
    { 'source' => source, 'path' => path, 'change' => change, 'reason' => 'r', 'slice' => '7b' }.merge(extra)
  end

  define_method("test_#{'an unexpected change fails and an expected one passes'.tr(' ', '_')}") do
    changes = [C.new(source: 'rooms', path: 'rooms.x.lighting', change: 'modify'),
               C.new(source: 'combat_golden', path: 'lodge_new_npc', change: 'add')]
    unmatched, used, bad = PqLodgeDiff.evaluate(changes, [entry('combat_golden', 'lodge_*', 'add')])
    assert_equal ['rooms.x.lighting'], unmatched.map(&:path)
    assert_equal [0], used.to_a
    assert_empty bad
  end

  define_method("test_#{'a change of the wrong kind or source does not match an entry'.tr(' ', '_')}") do
    c = C.new(source: 'lock_key', path: 'locks: a', change: 'remove')
    refute PqLodgeDiff.matches?(entry('lock_key', 'locks: *', 'add'), c)
    refute PqLodgeDiff.matches?(entry('rooms', 'locks: *', 'remove'), c)
    assert PqLodgeDiff.matches?(entry('lock_key', 'locks: *', 'remove'), c)
  end

  define_method("test_#{'a role-bearing bootstrap name fails unless the entry says role_name_ok'.tr(' ', '_')}") do
    c = C.new(source: 'bootstrap', path: 'social.deduction.cultists.min', change: 'add', note: 'role-bearing name')
    _u, _used, bad = PqLodgeDiff.evaluate([c], [entry('bootstrap', 'social.deduction.cultists.*', 'add')])
    assert_equal [c], bad
    _u, _used, bad = PqLodgeDiff.evaluate([c], [entry('bootstrap', 'social.deduction.cultists.*', 'add', 'role_name_ok' => true)])
    assert_empty bad
  end

  define_method("test_#{'a bootstrap path that differs between fixtures always fails'.tr(' ', '_')}") do
    c = C.new(source: 'bootstrap', path: 'social.deduction.gate', change: 'add', note: 'absent in fixture C')
    _u, _used, bad = PqLodgeDiff.evaluate([c], [entry('bootstrap', 'social.deduction.gate', 'add', 'role_name_ok' => true)])
    assert_equal [c], bad
  end

  define_method("test_#{'key_paths drops array indexes and collapses id maps'.tr(' ', '_')}") do
    paths = PqLodgeDiff.key_paths('rooms' => { 'a' => { 'type' => 1, 'npcs' => [{ 'id' => 'x' }, { 'id' => 'y' }] } })
    assert_equal ['rooms.*.npcs.id', 'rooms.*.type'].sort, paths.uniq.sort
  end

  define_method("test_#{'load_expected rejects an entry without a reason'.tr(' ', '_')}") do
    f = Tempfile.new(%w[exp .yml])
    f.write([{ 'source' => 'rooms', 'path' => 'x', 'change' => 'add', 'slice' => '7b' }].to_yaml)
    f.close
    assert_raises(RuntimeError) { PqLodgeDiff.load_expected(f.path) }
  end
end
