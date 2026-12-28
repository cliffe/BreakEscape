# frozen_string_literal: true

# Plain Ruby: ruby test/lib/break_escape/heard_techniques_test.rb
require 'minitest/autorun'
require_relative '../../../lib/break_escape/network_model'

class HeardTechniquesTest < Minitest::Test
  NM = BreakEscape::NetworkModel
  DATA = {
    'techniques' => {
      'tailgate' => { 'name' => 'Tailgating', 'summary' => 'Secret text.', 'heldBy' => 'sam',
                      'worksOn' => { 'class' => 'talk', 'product' => 'Door', 'families' => ['shared'] } },
      'defaults' => { 'name' => 'Factory accounts', 'worksOn' => { 'class' => 'default_creds' } },
      'nameless' => { 'worksOn' => { 'class' => 'talk' } },
      'classless' => { 'name' => 'No class' },
      '_note' => { 'name' => 'Note', 'worksOn' => { 'class' => 'talk' } },
      'Bad-Id' => { 'name' => 'Bad', 'worksOn' => { 'class' => 'talk' } }
    }
  }.freeze
  TAILGATE = { 'name' => 'Tailgating', 'worksOn' => { 'class' => 'talk' } }.freeze

  def test_known_ids_give_the_name_and_class_only
    out = NM.heard_techniques(DATA, 'tailgate,defaults,tailgate')
    assert_equal({ 'tailgate' => TAILGATE,
                   'defaults' => { 'name' => 'Factory accounts', 'worksOn' => { 'class' => 'default_creds' } } }, out)
  end

  def test_unknown_malformed_and_hostile_input_is_ignored
    ['', 'nope', '_note,nameless,classless,Bad-Id', '<script>,../x, tailgate', "tailgate\nx", 'a' * 65,
     "\xff,tailgate".dup.force_encoding('UTF-8'), nil, ['tailgate'], { 'tailgate' => '1' }, 7].each do |input|
      assert_equal({}, NM.heard_techniques(DATA, input), input.inspect)
    end
    assert_equal({ 'tailgate' => TAILGATE }, NM.heard_techniques(DATA, '<b>,tailgate,nope'))
    assert_equal({}, NM.heard_techniques(nil, 'tailgate'))
    assert_equal({}, NM.heard_techniques({ 'techniques' => [] }, 'tailgate'))
  end

  def test_only_the_first_32_ids_are_looked_at
    filler = (1..5000).map { |i| "x#{i}" }
    assert_equal({}, NM.heard_techniques(DATA, (filler + ['tailgate']).join(',')))
    assert_equal(['tailgate'], NM.heard_techniques(DATA, (filler.first(31) + ['tailgate']).join(',')).keys)
  end
end
