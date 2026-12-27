# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../scripts/validate_scenario'
require_relative '../../scripts/validate_social'
require_relative '../../scripts/validate_social/deduction'

# TC1 to TC19 (scripts/validate_social/topic_clues.rb), run from ValidateSocial::Deduction.check after DL61. The fixture
# is the README's "Topic clues" example, parsed from README_scenario_design.md itself, so the example stays valid and
# dealable. It adds the rooms, NPCs and lockers the README leaves as today's shape.
class ValidateTopicCluesTest < ActiveSupport::TestCase
  DED = ValidateSocial::Deduction
  TCV = ValidateSocial::TopicClues
  Ctx = Struct.new(:json, :own_globals, :repo_root, :scenario_dir, :all_globals, :import_names)
  ROOT = File.expand_path('../..', __dir__)
  SUSPECTS = %w[ash bram cole dara eve].freeze
  # Rules that read the cells or routes, which a topic-clue case must not trip with the README example
  MODE_RULES = %w[DL2 DL3 DL4 DL5 DL8 DL18 DL30 DL46].freeze

  def self.readme_example
    md = File.read(File.join(ROOT, 'README_scenario_design.md'))
    section = md[md.index('### Topic clues (`social.deduction.topicClues`)')..]
    block = section[/```erb\n(.*?)\n```/m, 1]
    JSON.parse("{#{block.gsub(/<%#.*?%>/m, '')}}")
  end

  EXAMPLE = readme_example.freeze

  def example
    json = Marshal.load(Marshal.dump(EXAMPLE))
    npcs = SUSPECTS.map { |s| { 'id' => s, 'displayName' => s.capitalize, 'npcType' => 'person' } }
    npcs << { 'id' => 'bram_phone', 'displayName' => 'Bram', 'npcType' => 'phone' }
    lockers = SUSPECTS.map { |s| { 'type' => 'safe', 'id' => "#{s}_locker", 'name' => "#{s.capitalize}'s locker", 'locked' => false } }
    json['startRoom'] = 'harbour_office'
    json['rooms'] = { 'harbour_office' => { 'type' => 'room_office', 'objects' => lockers, 'npcs' => npcs } }
    json
  end

  def tc(json)
    json['social']['deduction']['topicClues']
  end

  def check(json)
    DED.check(Ctx.new(json, {}, ROOT, nil, Set.new, []))
  end

  def errors(json, rule)
    check(json).select { |i| ValidateSocial.error?(i) && i.include?("#{rule}:") }
  end

  def warnings(json, rule)
    check(json).select { |i| !ValidateSocial.error?(i) && i.include?("#{rule}:") }
  end

  def assert_rule(json, rule)
    found = errors(json, rule)
    assert found.any?, "expected a #{rule} error, got:\n#{check(json).grep(/TC|DL/).join("\n")}"
  end

  test 'the README example parses, deals and gives no TC error or mode-rule error' do
    out = check(example)
    tc_errors = out.select { |i| ValidateSocial.error?(i) && i.match?(/TC\d+:/) }
    assert_empty tc_errors
    MODE_RULES.each { |r| assert_empty out.select { |i| ValidateSocial.error?(i) && i.include?("#{r}:") }, r }
    assert_empty out.grep(/TC\d+:/), 'the README example should give no TC warning either'
  end

  test 'the README example deals every cultist count from 1 to 3' do
    seen = Set.new
    200.times { |seed| seen << BreakEscape::TopicClues.deal(example, seed: seed)['k'] }
    assert_equal [1, 2, 3], seen.to_a.sort
  end

  test 'a case without topicClues gives the same findings with the topic-clue code switched off' do
    json = example
    json['social']['deduction'].delete('topicClues')
    with = check(json)
    without = TCV.stub(:on?, false) do
      TCV.stub(:engine_route?, false) do
        TCV.stub(:breakin_cell?, false) { TCV.stub(:check, []) { check(json) } }
      end
    end
    assert_equal without, with
    assert_empty with.grep(/TC\d+:/)
  end

  test 'TC1: roleSets or guiltyCount beside topicClues, or cultists in both places' do
    j = example
    j['social']['deduction']['roleSets'] = {}
    assert_rule(j, 'TC1')
    j = example
    j['social']['deduction']['guiltyCount'] = 2
    assert_rule(j, 'TC1')
    j = example
    j['social']['deduction']['cultists'] = { 'min' => 1, 'max' => 2 }
    assert_rule(j, 'TC1')
    j = example
    tc(j)['cultists'] = { 'min' => 2, 'max' => 9 }
    assert_rule(j, 'TC1')
  end

  test 'TC2: an authored dealt block or an unknown key' do
    j = example
    tc(j)['dealt'] = {}
    assert_rule(j, 'TC2')
    j = example
    tc(j)['tile'] = {}
    assert_rule(j, 'TC2')
  end

  test 'TC3: the three slots' do
    j = example
    j['social']['deduction']['slots'][0]['id'] = 'where'
    assert_rule(j, 'TC3')
  end

  test 'TC4 and DL3: a cell that authors its clue' do
    j = example
    j['social']['intelFacts']['tc_ash_location_0']['deduction']['clue'] = 'key_tide'
    assert_rule(j, 'TC4')
    assert_rule(j, 'DL3')
  end

  test 'TC4: a missing cell' do
    j = example
    j['social']['intelFacts'].delete('tc_eve_belongings_1')
    assert_rule(j, 'TC4')
  end

  test 'TC5: a clue with no text' do
    j = example
    tc(j)['clues']['bel_coin'].delete('text')
    assert_rule(j, 'TC5')
  end

  test 'TC6: a topic with too few ordinary clues' do
    j = example
    %w[int_songs int_finds int_bottles int_lighthouses int_charts].each do |id|
      j['social']['deduction']['clues'].delete(id)
      tc(j)['clues'].delete(id)
    end
    assert_rule(j, 'TC6')
  end

  test 'TC8: an opening cell that is not a cell' do
    j = example
    tc(j)['opening']['cell'] = 'tc_zed_interests_0'
    assert_rule(j, 'TC8')
  end

  test 'TC9: a suspect who is no NPC, and a phone contact that is no phone' do
    j = example
    j['rooms']['harbour_office']['npcs'].reject! { |n| n['id'] == 'eve' }
    assert_rule(j, 'TC9')
    j = example
    tc(j)['contacts']['bram']['phone'] = 'ash'
    assert_rule(j, 'TC9')
  end

  test 'TC10: a cultist count the profiles can never reach fails the deal, and the message names no suspect' do
    j = example
    tc(j)['cultists'] = { 'min' => 4, 'max' => 4 }
    found = errors(j, 'TC10')
    assert found.any?, "four cultists is out of reach of this key:\n#{check(j).grep(/TC/).join("\n")}"
    found.each { |m| SUSPECTS.each { |s| refute_match(/\b#{s}\b/, m) } }
  end

  test 'TC11: no askCost or askCap, and a doom source that repeats too few times' do
    j = example
    tc(j).delete('askCost')
    tc(j).delete('askCap')
    assert_rule(j, 'TC11')
    j = example
    j['doom']['sources']['tc_ask']['repeat'] = 4
    assert warnings(j, 'TC11').any? { |w| w.include?('tc_ask') && w.include?('15') }
  end

  test 'TC12: a cell route with no place' do
    j = example
    j['social']['intelFacts']['tc_ash_interests_1']['deduction']['routes'][0].delete('place')
    assert_rule(j, 'TC12')
  end

  test 'TC13: {words} outside note, or no note' do
    j = example
    row = tc(j)['readers']['door_log']['row']
    row.delete('note')
    row['detail'] = { 'door' => '{words}' }
    found = errors(j, 'TC13').join("\n")
    assert_includes found, 'must put {words} in "note"'
    assert_includes found, 'outside "note"'
  end

  test 'TC14: a reader cell without the reader as an ops route' do
    j = example
    j['social']['intelFacts']['tc_ash_location_0']['deduction']['routes'] = [{ 'via' => 'favour', 'id' => 'ash', 'place' => 'A favour' }]
    assert_rule(j, 'TC14')
  end

  test 'TC15: reader words that name a suspect' do
    j = example
    tc(j)['readers']['door_log']['words']['loc_hall'] = "Bram's door"
    assert_rule(j, 'TC15')
  end

  test 'TC16: a cell that can only be earned by talking' do
    j = example
    tc(j)['breakIns'].delete('eve')
    j['social']['intelFacts']['tc_eve_belongings_1']['deduction']['routes'] = [{ 'via' => 'npc', 'id' => 'ash', 'place' => 'Ash' }]
    assert_rule(j, 'TC16')
  end

  test 'TC17: a suspect with no break-in is a warning' do
    j = example
    tc(j)['breakIns'].delete('dara')
    assert warnings(j, 'TC17').any?
    assert_empty errors(j, 'TC17')
  end

  test 'TC18: a hidden clue with no cell out of sight' do
    j = example
    tc(j)['readers']['camera_stills_1'] = Marshal.load(Marshal.dump(tc(j)['readers']['camera_stills'])).merge('index' => 1)
    assert_rule(j, 'TC18')
  end

  test 'TC19: a frame without {x}' do
    j = example
    tc(j)['chat']['frames']['dara']['interests']['self'] = ['I like the sea.']
    assert_rule(j, 'TC19')
  end
end
