# frozen_string_literal: true

require 'test_helper'

# Live fault 14: `#give_item:<x>` whose first part is not a TYPE the NPC holds thanks the player and gives nothing.
# The validator's own functions, lifted from its source so the script does not run.
class ValidateGiveItemFormTest < ActiveSupport::TestCase
  SRC = File.read(File.expand_path('../../scripts/validate_scenario.rb', __dir__))
  HARNESS = Module.new do
    %w[ink_has_item_branches give_item_guarded_by_has_branch? give_item_specs give_item_held_issues
       give_item_selects?].each do |name|
      module_eval(SRC[/^def #{Regexp.escape(name)}\(.*?^end$/m])
    end
    const_set(:GIVE_ITEM_PLAYER_SYNCED_HAS_VARS, %w[keycard rfid_cloner])
    extend self
  end
  HELD = [{ 'type' => 'lockpick', 'id' => 'cole_pick', 'name' => 'Lock pick' }].freeze

  def issues(line, topic: true)
    HARNESS.give_item_held_issues([line], 'x.ink', 'cole', HELD, topic)
  end

  test 'the right form passes, on its own line or after text' do
    ['#give_item:lockpick', '#give_item:lockpick:cole_pick', 'Take these. #give_item:lockpick:cole_pick',
     'Take these. # give_item:lockpick|Lock pick # done', '// #give_item:cole_pick'].each do |line|
      assert_empty issues(line), line
    end
  end

  test 'an id alone is an error naming the right form' do
    out = issues('Take these. #give_item:cole_pick')
    assert_equal 1, out.size
    assert_match(/ERROR.*no item with type 'cole_pick'.*#give_item:<type>:<id>, here #give_item:lockpick:cole_pick/, out[0])
  end

  test 'an unknown type is an error in a topic-clue case and a warning elsewhere' do
    assert_match(/ERROR.*no item with type 'flask'.*#give_item:<type>:<id>/, issues('Here. #give_item:flask').first)
    assert_match(/WARNING.*no item with type 'flask'/, issues('Here. #give_item:flask', topic: false).first)
    assert_match(/ERROR/, issues('#give_item:flask', topic: false).first)
  end
end
