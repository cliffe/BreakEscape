# frozen_string_literal: true

require 'test_helper'
require 'json'
require 'tmpdir'
require 'open3'
require 'fileutils'

# ca16 E1: an item whose type is its own id (no handler) names its picture in `sprite`. The validator
# accepts that, and still refuses a typo'd type, a sprite that is not a picture, and a type that is not
# the item's own id.
class ValidateCustomItemTypeTest < ActiveSupport::TestCase
  ROOT = File.expand_path('../..', __dir__)
  FIXTURE = File.join(ROOT, 'scenarios/test_receptacle_drop/scenario.json.erb')

  def validate(mutate = nil)
    data = JSON.parse(File.read(FIXTURE))
    mutate&.call(data['rooms']['tr_room']['objects'])
    Dir.mktmpdir do |dir|
      FileUtils.cp(File.join(File.dirname(FIXTURE), 'mission.json'), File.join(dir, 'mission.json'))
      path = File.join(dir, 'scenario.json.erb')
      File.write(path, JSON.generate(data))
      out, = Open3.capture2e('ruby', File.join(ROOT, 'scripts/validate_scenario.rb'), path, '--skip-ink', '--no-graph', chdir: ROOT)
      out
    end
  end

  test 'own-type items with a sprite pass' do
    assert_no_match(/has type 'tr_/, validate)
  end

  test 'a sprite that is not a picture still fails' do
    out = validate { |objs| objs.find { |o| o['id'] == 'tr_item_a' }['sprite'] = 'no_such_picture' }
    assert_match(/'rooms\/tr_room\/objects\[\d+\]' has type 'tr_item_a'/, out)
  end

  test 'a type that is not the item id still fails' do
    out = validate { |objs| objs.find { |o| o['id'] == 'tr_item_a' }['type'] = 'tr_typo' }
    assert_match(/has type 'tr_typo'/, out)
  end

  test 'no sprite still fails' do
    out = validate { |objs| objs.find { |o| o['id'] == 'tr_item_a' }.delete('sprite') }
    assert_match(/has type 'tr_item_a'/, out)
  end
end
