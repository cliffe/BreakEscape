# frozen_string_literal: true

require 'test_helper'
require 'json'

module BreakEscape
  # The mission index labels a collection by titleizing its key, so the
  # lodge's key must read "Eldritch Hacker" with no label map to update.
  class EldritchCollectionTest < ActiveSupport::TestCase
    test 'eh_lodge sits in the eldritch_hacker collection, labelled Eldritch Hacker' do
      path = BreakEscape::Engine.root.join('scenarios', 'eh_lodge', 'mission.json')
      collection = JSON.parse(File.read(path))['collection']
      assert_equal 'eldritch_hacker', collection
      assert_equal 'Eldritch Hacker', collection.titleize
    end
  end
end
