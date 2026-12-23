# frozen_string_literal: true

require 'test_helper'
require 'json'
require_relative '../../scripts/validate_scenario'
require_relative '../../scripts/validate_social'
require_relative '../../scripts/validate_social/deduction'

# EH B1 (timing-04): showMarked "key" stars the casebook legend and the column-head supply icons, never a found tile
# until the case closes. The schema allows it; DL14 accepts it when at least one clue is marked; DL45 refuses it outside
# the icon view, where nothing would draw the star.
class ValidateShowMarkedKeyTest < ActiveSupport::TestCase
  DED = ValidateSocial::Deduction
  Ctx = Struct.new(:json, :all_globals, :repo_root)

  def data(show_marked, marked: true, view: 'icons')
    ded = { 'boardView' => view, 'showMarked' => show_marked,
            'clues' => { 'sign' => { 'slot' => 'W', 'marked' => marked }, 'fact' => { 'slot' => 'W' } } }
    ded.delete('boardView') if view.nil?
    DED::Data.new(Ctx.new({ 'social' => { 'deduction' => ded } }, { 'seen' => false }, nil), ded)
  end

  def errors(list)
    list.select { |i| ValidateSocial.error?(i) }
  end

  test 'the schema describes the "key" value and still takes a boolean or a string' do
    schema = JSON.parse(File.read(File.expand_path('../../scripts/scenario-schema.json', __dir__)))
    found = nil
    walk = lambda do |node|
      case node
      when Hash
        found ||= node['showMarked'] if node['showMarked'].is_a?(Hash)
        node.each_value { |v| walk.call(v) }
      when Array then node.each { |v| walk.call(v) }
      end
    end
    walk.call(schema)
    assert found, 'showMarked is in the schema'
    assert_equal [{ 'type' => 'boolean' }, { 'type' => 'string' }], found['oneOf']
    assert_includes found['description'], '"key"'
  end

  test 'DL14: "key" with a marked clue is fine' do
    assert_empty DED.dl14_show_marked(data('key'))
  end

  test 'DL14: "key" with no marked clue is an error' do
    out = errors(DED.dl14_show_marked(data('key', marked: false)))
    assert_equal 1, out.size, out.inspect
    assert_includes out.first, 'DL14'
    assert_includes out.first, 'no clue is marked'
  end

  test 'DL14: booleans, conditions and bad values keep their old answers' do
    assert_empty DED.dl14_show_marked(data(true))
    assert_empty DED.dl14_show_marked(data(false))
    assert_empty DED.dl14_show_marked(data('globalVars.seen === true'))
    assert(errors(DED.dl14_show_marked(data('globalVars.nope === true'))).any? { |e| e.include?("reads 'nope'") })
    %w[sometimes Key keys].each do |v|
      assert(errors(DED.dl14_show_marked(data(v))).any? { |e| e.include?('must be true, false, "key" or a condition') }, v)
    end
  end

  test 'DL45: "key" outside the icon view is an error; inside it, or any other value, is not' do
    assert_empty DED.dl45_key_view(data('key'))
    out = errors(DED.dl45_key_view(data('key', view: 'text')))
    assert_equal 1, out.size
    assert_includes out.first, 'boardView is not "icons"'
    assert_equal 1, errors(DED.dl45_key_view(data('key', view: nil))).size
    assert_empty DED.dl45_key_view(data(false, view: 'text'))
    assert_empty DED.dl45_key_view(data(true, view: nil))
  end
end
