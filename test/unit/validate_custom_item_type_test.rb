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

  def validate(&mutate)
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

  test 'a custom type nested in contents passes and a bad nested sprite fails' do
    nest = lambda do |sprite|
      lambda do |objs|
        objs.find { |o| o['id'] == 'tr_box' }['contents'] = [{ 'type' => 'tr_nested', 'id' => 'tr_nested', 'name' => 'Nested', 'sprite' => sprite, 'takeable' => true }]
      end
    end
    assert_no_match(/has type 'tr_nested'/, validate(&nest.call('picture3')))
    assert_match(%r{contents\[0\]' has type 'tr_nested'}, validate(&nest.call('no_such_picture')))
  end

  test 'a custom type carrying text without readable warns' do
    out = validate { |objs| objs.find { |o| o['id'] == 'tr_item_a' }['text'] = 'Dear diary' }
    assert_match(/custom type \('tr_item_a' is its own id\) but carries text without readable/, out)
    assert_no_match(/custom type/, validate)
  end

  test 'a custom type with readable text, contents or a lock does not warn' do
    out = validate do |objs|
      o = objs.find { |x| x['id'] == 'tr_item_a' }
      o['text'] = 'Dear diary'
      o['readable'] = true
      o['contents'] = []
      o['lockType'] = 'key'
    end
    assert_no_match(/custom type \('tr_item_a'/, out)
  end
end
