# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require 'tmpdir'
require_relative '../../scripts/validate_scenario'
require_relative '../../scripts/validate_social'
require_relative '../../scripts/validate_social/deduction'

# TC1 to TC24 (scripts/validate_social/topic_clues.rb), run from ValidateSocial::Deduction.check after DL61. The fixture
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
    lockers.first['contents'] = [{ 'type' => 'notes', 'id' => 'ash_reply', 'name' => 'A reply', 'revealsFacts' => ['ash_mark'] }]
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

  # A block of the wrong shape must give findings, not a crash. These are the places a shape fuzz found.
  test 'a malformed block gives a result, not a crash' do
    paths = [%w[social], %w[social intelFacts], %w[social deduction accusation], %w[social deduction topicClues tiles],
             %w[social deduction topicClues askCap], %w[social deduction topicClues opening],
             ['social', 'deduction', 'slots', 0], ['social', 'deduction', 'slots', 0, 'id']]
    paths.each do |path|
      ['oops', 7, [1], true, { 'x' => 'y' }].each do |bad|
        json = example
        tc(json)['objectTexts'] = { 'x' => { 'cell' => 'tc_ash_belongings_0' } }
        parent = path[0..-2].reduce(json) { |node, key| node[key] }
        parent[path.last] = bad
        out = begin
          ValidateSocial.check(json, repo_root: ROOT)
        rescue StandardError => e
          flunk "#{path.join('.')} = #{bad.inspect}: #{e.class} #{e.message} at #{e.backtrace.first}"
        end
        assert_kind_of Array, out
      end
    end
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

  test 'TC2: relics and relicIndex are known keys' do
    j = example
    ints = j['social']['deduction']['clues'].select { |_, d| d['slot'] == 'interests' }.keys
    tc(j)['relicIndex'] = 1
    tc(j)['relics'] = ints.to_h { |c| [c, { 'name' => "the #{c} relic", 'items' => ["r_#{c}"] }] }
    assert_empty errors(j, 'TC2')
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

  # ---- a listed plain opener or story mark must have a route the server sees ----

  PLAIN = 'ash_trusts_you'

  def with_plain(key = 'openers', fact = PLAIN)
    j = example
    j['social']['intelFacts'][fact] = { 'subject' => 'ash', 'label' => 'Trusts you', 'text' => 'Trusted.' }
    key == 'openers' ? tc(j)['openers']['ash'] += [fact] : (tc(j)['storyMarks'] ||= {})['ash'] = fact
    j
  end

  def ash(json)
    json['rooms']['harbour_office']['npcs'].find { |n| n['id'] == 'ash' }
  end

  def plain_errors(json)
    errors(json, 'TC9').select { |m| m.include?(PLAIN) || m.include?('dara_trusts_you') }
  end

  test 'TC9: a plain opener or mark granted by nothing is an error' do
    %w[openers storyMarks].each do |key|
      found = plain_errors(with_plain(key))
      assert_equal 1, found.size, found.inspect
      assert_match(/granted by nothing/, found.first)
      assert_match(/ink #grant_fact.*flag reward.*revealsFacts/, found.first)
    end
  end

  test 'TC9: a server-run list, a flag reward or an item revealsFacts counts as a source' do
    grant = { 'type' => 'grant_fact', 'fact' => PLAIN }
    [->(j) { (j['social']['deduction']['onEarn'] ||= {})['tc_ash_interests_0'] = [grant] },
     ->(j) { j['doom'] = { 'thresholds' => [{ 'actions' => [{ 'type' => 'grant_facts', 'facts' => [PLAIN] }] }] } },
     ->(j) { j['rooms']['harbour_office']['objects'].first['flagRewards'] = [grant] },
     ->(j) { j['rooms']['harbour_office']['objects'] << { 'type' => 'notes', 'id' => 'note', 'revealsFacts' => [PLAIN] } }].each do |add|
      j = with_plain
      assert_equal 1, plain_errors(j).size
      add.call(j)
      assert_empty plain_errors(j)
    end
  end

  test 'TC9: an NPC whose ink grants it counts as a source' do
    j = with_plain('openers', 'dara_trusts_you')
    assert_equal 1, plain_errors(j).size
    ash(j)['storyPath'] = 'scenarios/test_topic_clues/ink/tc_dara.json'
    assert_empty plain_errors(j)
  end

  test 'TC9: a grant only a browser trigger runs is an error that says so and names what works' do
    grant = [{ 'type' => 'grant_fact', 'fact' => PLAIN }]
    [->(j) { ash(j)['eventMappings'] = [{ 'eventPattern' => 'room_entered:x', 'actions' => grant }] },
     ->(j) { j['timers'] = [{ 'id' => 't', 'actions' => grant }] },
     ->(j) { j['rooms']['harbour_office']['objects'].first['minigameData'] = { 'onSuccess' => grant } }].each do |add|
      %w[openers storyMarks].each do |key|
        j = with_plain(key)
        add.call(j)
        found = plain_errors(j)
        assert_equal 1, found.size, found.inspect
        assert_match(/only by a browser trigger.*cannot check.*ink #grant_fact.*flag reward.*revealsFacts/, found.first)
      end
    end
  end

  # The server counts a post only on somebody's phone feed (AccessWork.feeds?), never one on a website profile.
  test 'TC9: a post on a phone feed counts as a source; the same post on a website profile does not open anything' do
    post = { 'id' => 'post_plain', 'text' => 'A post.', 'fact' => PLAIN }
    site = with_plain('openers')
    ((site['social']['osint'] ||= {})['sites'] ||= []) << { 'id' => 'plain_site', 'profiles' => [{ 'id' => 'pp', 'person' => 'ash', 'posts' => [post] }] }
    assert_equal 1, plain_errors(site).size
    [post, post.merge('fact' => "se_intel_#{PLAIN}")].each do |fed|
      feed = with_plain('openers')
      ash(feed).merge!('needs' => { 'social_media' => { 'decayPerMin' => 1 } }, 'feed' => { 'posts' => [fed] })
      assert_empty plain_errors(feed)
      ash(feed)['needs'] = {}
      assert_equal 1, plain_errors(feed).size, 'a feed with no need to post never posts'
    end
  end

  test 'TC9: a story mark in the owner case-pack post counts; someone else post or an opener does not' do
    site = lambda do |j, who|
      j['social']['osint'] = { 'sites' => [{ 'id' => 's', 'profiles' => [{ 'person' => who, 'blocks' => [{ 'fact' => PLAIN }] }] }] }
      j
    end
    assert_empty plain_errors(site.call(with_plain('storyMarks'), 'ash'))
    assert_equal 1, plain_errors(site.call(with_plain('storyMarks'), 'bram')).size
    assert_equal 1, plain_errors(site.call(with_plain('openers'), 'ash')).size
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

  test 'TC13: a note that fills past what the log shows' do
    j = example
    reader = tc(j)['readers']['door_log']
    longest = [*reader['words'].values, reader['notSeen']].compact.max_by(&:length)
    reader['row']['note'] = "#{'x' * (40 - longest.length)}{words}"
    assert_empty errors(j, 'TC13'), 'exactly 40 fits'
    reader['row']['note'] = "x#{reader['row']['note']}"
    assert_includes errors(j, 'TC13').join, 'can fill to 41 characters'
  end

  # Live fault 5: a row the server's seed-row reader drops (no result, unknown event, a bad time) leaves the log empty
  test 'TC13: a reader row the log would drop' do
    j = example
    row = tc(j)['readers']['door_log']['row']
    assert_empty errors(j, 'TC13')
    row.delete('result')
    assert_includes errors(j, 'TC13').join, 'row needs "result"'
    row['result'] = 'maybe'
    assert_includes errors(j, 'TC13').join, 'row needs "result"'
    row['result'] = 'ok'
    row['at'] = 'Monday {time}'
    assert_includes errors(j, 'TC13').join, 'not a time like'
    row['at'] = 'Mon {time}'
    row['event'] = 'door_swipe'
    assert_includes errors(j, 'TC13').join, 'not a registered log event'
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

  test 'TC27: a topic-clue case without the open-book casebook is a warning' do
    j = example
    j['social']['deduction'].delete('casebook')
    assert_equal 1, warnings(j, 'TC27').size
    assert_empty errors(j, 'TC27')
    j['social']['deduction']['casebook'] = 'book'
    assert_empty warnings(j, 'TC27')
  end

  test 'TC19: a frame without {x}' do
    j = example
    tc(j)['chat']['frames']['dara']['interests']['self'] = ['I like the sea.']
    assert_rule(j, 'TC19')
  end

  test 'the OSINT award check shares the break-in cell rule: a suspect id with a hyphen counts' do
    j = example
    tc(j)['breakIns']['jo-ann'] = tc(j)['breakIns']['dara']
    ctx = Ctx.new(j, {}, ROOT, nil, Set.new, [])
    ctx.define_singleton_method(:social) { j['social'] }
    assert ValidateSocial::Osint.deduction_routed?(ctx, 'tc_jo-ann_belongings_1', {})
    refute ValidateSocial::Osint.deduction_routed?(ctx, 'tc_nobody_belongings_1', {})
  end

  test 'DL18: an object route to the break-in object of a break-in cell says no route is needed' do
    j = example
    suspect, breakin = tc(j)['breakIns'].first
    cell = "tc_#{suspect}_belongings_1"
    fact = j['social']['intelFacts'].fetch(cell)
    fact['deduction']['routes'] = [{ 'via' => 'object', 'id' => breakin['object'], 'place' => 'the locker' }]
    assert errors(j, 'DL18').any? { |e| e.include?('needs no route to its break-in object') }, check(j).grep(/DL18/).join("\n")
  end

  # objects showing, for each suspect, every belongings cell (indices), each an object of its own
  def shelves(extra = {}, indices: nil)
    j = example
    indices ||= (0...tc(j)['tiles']['belongings']).to_a
    tc(j)['objectTexts'] = SUSPECTS.product(indices).to_h { |s, i| ["#{s}_shelf_#{i}", { 'cell' => "tc_#{s}_belongings_#{i}" }] }
    tc(j)['objectTexts'].each_key { |id| j['rooms']['harbour_office']['objects'] << { 'type' => 'notes', 'id' => id }.merge(extra) }
    j
  end

  test 'TC18: open objects showing every hidden-capable cell of every suspect are a warning' do
    assert warnings(shelves, 'TC18').any? { |w| w.include?('for every suspect') }, check(shelves).grep(/TC18/).join("\n")
    assert_empty warnings(shelves('locked' => true), 'TC18').grep(/for every suspect/)
    one_short = shelves
    tc(one_short)['objectTexts'].delete('dara_shelf_1')
    assert_empty warnings(one_short, 'TC18').grep(/for every suspect/), 'one cell left unshown: a look settles it only by chance'
  end

  test 'TC18 (review R2, minor 7): one shown cell per suspect, of several out of sight, is no warning' do
    j = shelves(indices: [1])
    tc(j)['tiles']['belongings'] = 3 # index 0 is read, so 1 and 2 are out of sight
    assert_empty warnings(j, 'TC18').grep(/for every suspect/), check(j).grep(/TC18/).join("\n")
    both = shelves(indices: [1, 2])
    tc(both)['tiles']['belongings'] = 3
    assert warnings(both, 'TC18').any? { |w| w.include?('for every suspect') }, check(both).grep(/TC18/).join("\n")
  end

  test 'TC18: inSight cells count as in sight, as the dealer counts them' do
    j = shelves
    tc(j)['objectTexts'].each_value { |e| e['inSight'] = true }
    SUSPECTS.each do |s|
      (0..3).each { |i| tc(j)['objectTexts']["#{s}_#{i}"] = { 'cell' => "tc_#{s}_belongings_#{i}", 'inSight' => true } }
    end
    assert_rule(j, 'TC18')
  end

  # Errands for ash and bram (social.deduction.quests); `items` maps each giver to its quest's extra keys.
  def errands(items)
    j = example
    j['social']['deduction']['quests'] = items.transform_values do |extra|
      { 'title' => 'An errand', 'want' => 'Wants something.', 'steps' => [], 'reward' => [] }.merge(extra)
    end
    j
  end

  test 'TC20 (review R3, major 1): two people\'s errands on one item are an error naming both and the item' do
    found = errors(errands('ash' => { 'item' => 'notebook' }, 'bram' => { 'item' => 'notebook' }), 'TC20')
    assert_equal 1, found.size, found.join("\n")
    assert_includes found.first, "'ash'"
    assert_includes found.first, "'bram'"
    assert_includes found.first, "'notebook'"
    assert_empty errors(errands('ash' => { 'item' => 'notebook' }, 'bram' => { 'item' => 'ledger' }), 'TC20')
    assert_empty errors(errands('ash' => { 'item' => 'notebook' }, 'bram' => {}), 'TC20'), 'a talk errand wants no item'
  end

  test 'TC20: a relic errand clashes with a plain errand on one of its relic ids, never with another relic errand' do
    relics = { 'bells' => { 'name' => 'a bell', 'items' => %w[bell_a bell_b] } }
    j = errands('ash' => { 'relic' => true }, 'bram' => { 'item' => 'bell_b' })
    tc(j)['relics'] = relics
    assert errors(j, 'TC20').any? { |e| e.include?("'ash'") && e.include?("'bram'") && e.include?("'bell_b'") }, check(j).grep(/TC20/).join("\n")
    k = errands('ash' => { 'relic' => true }, 'bram' => { 'relic' => true })
    tc(k)['relics'] = relics
    assert_empty errors(k, 'TC20'), 'relic errands are dealt different relics'
  end

  def add_route(json, cell, route = { 'via' => 'favour', 'id' => 'ash', 'place' => 'A favour' })
    json['social']['intelFacts'].fetch(cell)['deduction']['routes'] << route
  end

  test 'TC16: a location cell earned only by the pick, with no break-in, is an error' do
    j = example
    tc(j)['breakIns'].delete('eve')
    assert errors(j, 'TC16').any? { |e| e.include?('tc_eve_location_0') && e.include?('one pick') }
    add_route(j, 'tc_eve_location_0')
    assert_empty errors(j, 'TC16').grep(/_location_/), 'another route makes up for the missing break-in'
    assert_empty errors(example, 'TC16'), 'a break-in counts as the other route'
  end

  test 'TC21: a location reader with no words for a location clue' do
    assert_empty errors(example, 'TC21')
    j = example
    tc(j)['readers']['door_log']['words']['loc_hall'] = nil
    assert errors(j, 'TC21').any? { |e| e.include?("'loc_hall'") }
    j = example
    tc(j)['readers']['camera_stills']['words']['bel_coin'] = nil
    assert_empty errors(j, 'TC21'), 'a reader on another topic may miss a clue'
  end

  test 'TC22: openers that are only pick cells' do
    j = example
    tc(j)['openers']['ash'] = %w[tc_ash_location_0 tc_ash_interests_0]
    assert_empty errors(j, 'TC22'), 'another opener will do'
    tc(j)['openers']['ash'] = %w[tc_ash_location_0]
    assert errors(j, 'TC22').any? { |e| e.include?("'ash'") }
    add_route(j, 'tc_ash_location_0')
    assert_empty errors(j, 'TC22'), 'a cell with another route is not the pick alone'
  end

  test 'TC22: a scenario condition on a cell only the pick earns' do
    j = example
    j['rooms']['harbour_office']['objects'] << { 'type' => 'notes', 'id' => 'memo', 'showIf' => 'tc_held_bram_interests > 0' }
    assert_empty errors(j, 'TC22')
    j['rooms']['harbour_office']['objects'].last['showIf'] = 'tc_held_bram_location > 0'
    assert errors(j, 'TC22').any? { |e| e.include?('tc_held_bram_location') }
    j['rooms']['harbour_office']['objects'].last['showIf'] = 'se_intel_tc_bram_location_0'
    assert errors(j, 'TC22').any? { |e| e.include?('se_intel_tc_bram_location_0') }
    add_route(j, 'tc_bram_location_0')
    assert_empty errors(j, 'TC22')
  end

  test 'TC22: an errand step, unlockFact or technique deduction that waits on a cell only the pick earns' do
    j = example
    ded = j['social']['deduction']
    pick = { 'kind' => 'cell', 'id' => 'tc_bram_location_0' }
    other = { 'kind' => 'cell', 'id' => 'tc_bram_interests_0' }
    found = ->(where) { errors(j, 'TC22').any? { |e| e.include?(where) && e.include?('tc_bram_location_0') } }

    ded['quests'] = { 'bram' => { 'steps' => [pick.merge('or' => other), other.merge('or' => pick)] } }
    assert_empty errors(j, 'TC22'), 'the other piece of evidence ticks the step'
    ded['quests']['bram']['steps'] = [pick]
    assert found.call("quests 'bram' steps[0]")
    ded['quests']['bram'] = { 'unlockFact' => pick['id'] }
    assert found.call("quests 'bram' unlockFact")
    ded.delete('quests')
    ded['favours'] = { 'bram' => { 'unlockFact' => pick['id'] } }
    assert found.call("favours 'bram' unlockFact")
    ded.delete('favours')
    j['techniqueDeductions'] = [{ 'id' => 'q1', 'evidence' => [other, pick] }]
    assert found.call("techniqueDeductions 'q1' evidence")
  end

  test 'TC22: ink that waits on a location only the pick earns' do
    Dir.mktmpdir do |dir|
      j = example
      j['rooms']['harbour_office']['npcs'].first['storyPath'] = 'story.json'
      check_ink = lambda do |line|
        File.write(File.join(dir, 'story.ink'), "VAR tc_held_cole_location = 0\n// tc_held_cole_location\n#{line}\n")
        DED.check(Ctx.new(j, {}, dir, nil, Set.new, [])).grep(/TC22:/)
      end
      assert_empty check_ink.call('{ tc_held_cole: hello }')
      assert check_ink.call('+ {tc_held_cole_location > 0} [Ask]').any? { |e| e.include?('story.ink') }
    end
  end

  test 'TC23: an authored row in a location log that names a suspect' do
    j = example
    j['logSources']['door_log']['seedRows'] = [{ 'at' => 'Mon 20:00', 'event' => 'badge_swipe', 'note' => 'Doors locked' }]
    j['logSources']['camera_stills']['seedRows'] = [{ 'as' => 'dara', 'note' => 'Quay' }]
    assert_empty errors(j, 'TC23')
    j['logSources']['door_log']['eventRows'] = [{ 'id' => 'e1', 'as' => 'dara', 'note' => 'Roof hatch' }]
    assert errors(j, 'TC23').any? { |e| e.include?("'door_log' eventRows[0]") }
  end

  test 'TC23: a word from a name, or a suspect id inside a sentence, passes' do
    j = example
    j['rooms']['harbour_office']['npcs'].find { |n| n['id'] == 'ash' }['displayName'] = 'Ash Hall'
    row = { 'id' => 'e1', 'note' => 'Hall lights off. The ash bin is full; dara nothing.' }
    j['logSources']['door_log']['eventRows'] = [row]
    assert_empty errors(j, 'TC23')
    ['Seen: ash hall at the gate', 'dara'].each do |note|
      row['note'] = note
      assert errors(j, 'TC23').any?, note
    end
  end

  test 'TC24: a clue that settles a person alone is named in no other profile' do
    assert_empty errors(example, 'TC24')
    j = example
    j['social']['deduction']['profiles'][2]['rule']['atLeast']['of'] << 'key_pendant'
    assert errors(j, 'TC24').any? { |e| e.include?("'key_pendant'") && e.include?("'line1'") && e.include?("'line3'") }
    j = example
    j['social']['deduction']['profiles'][0]['rule'] = { 'any' => [{ 'has' => 'key_tattoo' }, { 'has' => 'key_pendant' }] }
    assert errors(j, 'TC24').any? { |e| e.include?("'key_tattoo'") }, 'one copy, and holding it always meets the line'
  end

  test 'DL50: a topic-clue errand whose giver never sets pq_<id>_taken is an error; a relic errand is not asked for one' do
    j = errands('ash' => { 'item' => 'notebook' }, 'bram' => { 'relic' => true })
    found = errors(j, 'DL50').join("\n")
    assert_includes found, 'pq_ash_taken'
    assert_not_includes found, 'pq_bram_taken'

    Dir.mktmpdir do |dir|
      File.write(File.join(dir, 'ash.ink'), "I lost my notebook. #set_global:pq_ash_taken:true\n-> END\n")
      j['globalVariables'] = (j['globalVariables'] || {}).merge('pq_ash_taken' => false)
      j['rooms']['harbour_office']['npcs'].find { |n| n['id'] == 'ash' }['storyPath'] = 'ash.ink'
      out = DED.check(Ctx.new(j, {}, dir, nil, Set.new, []))
      assert_empty out.grep(/DL50:/), out.grep(/DL50:/).join("\n")
    end
  end

  test 'TC26: a tag that waits for the server must end a spoken line' do
    Dir.mktmpdir do |dir|
      j = example
      j['rooms']['harbour_office']['npcs'].find { |n| n['id'] == 'ash' }['storyPath'] = 'ash.ink'
      run = lambda do |ink|
        File.write(File.join(dir, 'ash.ink'), "#{ink}\n-> END\n")
        DED.check(Ctx.new(j, {}, dir, nil, Set.new, [])).grep(/TC26:/)
      end
      ['#report_in:', '  # quest:ash', '#quest_ask', '#verdict:accuse'].each do |tag|
        assert_equal 1, run.call("#{tag}\nLogged.").size, tag
        assert_empty run.call("One moment. #{tag}\nLogged."), tag
      end
      assert_empty run.call("#verdict_close\nDone."), 'another tag'
    end
  end

  # A scored case: the five verdict tasks in an unscored aim, the two aim tasks each alone in a scored aim.
  def scored_case
    j = errands(SUSPECTS.to_h { |s| [s, { 'steps' => [{ 'kind' => 'fact', 'id' => 'a' }, { 'kind' => 'fact', 'id' => 'b' }] }] })
    task = ->(id, extra = {}) { { 'taskId' => id, 'title' => id, 'type' => 'manual' }.merge(extra) }
    j['objectives'] = [
      { 'aimId' => 'verdicts', 'scored' => false, 'tasks' => SUSPECTS.map { |s| task.call("v_#{s}") } },
      { 'aimId' => 'aim_all', 'tasks' => [task.call('t_all', 'scored' => false)] },
      { 'aimId' => 'aim_win', 'tasks' => [task.call('t_win', 'scored' => false)] },
      { 'aimId' => 'side', 'scored' => false, 'tasks' => [task.call('t_side', 'scored' => false)] }
    ]
    tc(j)['score'] = { 'verdicts' => SUSPECTS.to_h { |s| [s, "v_#{s}"] }, 'allCultists' => 't_all', 'ending' => 't_win' }
    j['doom']['sources']['caught'] = { 'amount' => -10, 'repeat' => 3, 'reason' => 'Stopped early.' }
    tc(j)['earlyCatch'] = { 'doomSource' => 'caught' }
    j
  end

  def assert_tc25(message_part, &change)
    j = scored_case
    change.call(j)
    found = errors(j, 'TC25')
    assert found.any? { |e| e.include?(message_part) }, "expected a TC25 error with #{message_part.inspect}, got:\n#{found.join("\n")}"
  end

  test 'TC25: a complete score and earlyCatch block passes' do
    out = check(scored_case)
    assert_empty out.grep(/TC25:/), out.grep(/TC25:/).join("\n")
    assert_empty errors(scored_case, 'TC2')
    j = scored_case
    j['social']['deduction']['accusation'] = { 'grades' => [{ 'max' => 3, 'id' => 'clean' }] }
    tc(j)['score']['wonGrades'] = ['clean']
    assert_empty errors(j, 'TC25')
  end

  test 'TC25: a score task has no other way to be ticked' do
    assert_tc25("stakes.solvedTask names 't_all'") { |j| (j['social']['deduction']['stakes'] ||= {})['solvedTask'] = 't_all' }
    assert_tc25("task 'v_ash' is named by topicClues.score") { |j| j['objectives'][0]['tasks'][0]['targetFlags'] = ['flag1'] }
  end

  test 'TC25: the score block, its ids and its suspects' do
    assert_tc25('unknown key') { |j| tc(j)['score']['points'] = 3 }
    assert_tc25('social.deduction.quests') { |j| j['social']['deduction'].delete('quests') }
    assert_tc25('five suspects') { |j| tc(j)['score']['verdicts'].delete('eve') }
    assert_tc25('allCultists must be') { |j| tc(j)['score'].delete('allCultists') }
    assert_tc25('twice') { |j| tc(j)['score']['ending'] = 't_all' }
    assert_tc25("'nope', which is not in objectives") { |j| tc(j)['score']['ending'] = 'nope' }
    assert_tc25('wonGrades') { |j| tc(j)['score']['wonGrades'] = ['nope'] }
  end

  test 'TC25: exactly five scored tasks and two scored aims' do
    assert_tc25("verdict task 'v_ash' must be scored") { |j| j['objectives'][0]['tasks'][0]['scored'] = false }
    assert_tc25("task 't_side' must be") { |j| j['objectives'][3]['tasks'][0].delete('scored') }
    assert_tc25("task 't_all' must be") { |j| j['objectives'][1]['tasks'][0].delete('scored') }
    assert_tc25("aim 'aim_all' must be scored") { |j| j['objectives'][1]['scored'] = false }
    assert_tc25("aim 'side' must be") { |j| j['objectives'][3].delete('scored') }
    assert_tc25('must hold only') { |j| j['objectives'][1]['tasks'] << { 'taskId' => 't_x', 'scored' => false } }
  end

  test 'TC25: nothing authored completes or skips a scored task' do
    assert_tc25('completeTask') { |j| j['rooms']['harbour_office']['npcs'][0]['eventMappings'] = [{ 'completeTask' => 'v_ash' }] }
    assert_tc25('completesTask') { |j| j['rooms']['harbour_office']['objects'][0]['completesTask'] = 't_win' }
    assert_tc25('taskOnKO') { |j| j['rooms']['harbour_office']['npcs'][0]['taskOnKO'] = 'v_bram' }
    assert_tc25('skipsOnComplete') { |j| j['objectives'][3]['tasks'][0]['skipsOnComplete'] = ['t_all'] }
    assert_tc25('skip_task action') { |j| j['timers'] = [{ 'actions' => [{ 'type' => 'skip_task', 'taskId' => 'v_eve' }] }] }

    Dir.mktmpdir do |dir|
      j = scored_case
      j['rooms']['harbour_office']['npcs'].find { |n| n['id'] == 'ash' }['storyPath'] = 'ash.ink'
      run = -> { DED.check(Ctx.new(j, {}, dir, nil, Set.new, [])).grep(/TC25:/) }
      File.write(File.join(dir, 'ash.ink'), "Fine. #complete_task:t_side\n-> END\n")
      assert_empty run.call
      File.write(File.join(dir, 'ash.ink'), "Fine. #complete_task:v_ash\n-> END\n")
      assert run.call.any? { |e| e.include?('ink ash.ink #complete_task') }, run.call.join("\n")
    end
  end

  test 'TC25: the early catch needs an existing, negative doom source and quests' do
    assert_tc25('must be { doomSource }') { |j| tc(j)['earlyCatch'] = {} }
    assert_tc25("'nope' is not in doom.sources") { |j| tc(j)['earlyCatch']['doomSource'] = 'nope' }
    assert_tc25('negative') { |j| j['doom']['sources']['caught']['amount'] = 10 }
    assert_tc25('social.deduction.quests') { |j| j['social']['deduction'].delete('quests') }
    j = scored_case
    j['doom']['sources']['caught'] = [-10, 1, 'Stopped early.']
    tc(j)['cultists'] = { 'min' => 1, 'max' => 2 }
    assert_empty errors(j, 'TC25')
    assert warnings(j, 'TC25').any? { |w| w.include?('repeats 1') }
  end

  test 'DL62: an errand needs two steps, except a relic errand with none' do
    two = [{ 'kind' => 'fact', 'id' => 'a' }] * 2
    assert_empty errors(errands('ash' => { 'steps' => two }, 'bram' => { 'relic' => true }), 'DL62')
    [{ 'steps' => [] }, { 'steps' => two.first(1) }, { 'relic' => true, 'steps' => two.first(1) }].each do |extra|
      assert_equal 1, errors(errands('ash' => extra), 'DL62').size, extra.inspect
    end
  end

  # TC28: staff desks. `desk` and `desk2` are sign-in PCs owned by a receptionist who is no suspect.
  def staffed(entry = {})
    json = example
    room = json['rooms']['harbour_office']
    %w[desk desk2 desk3].each do |id|
      room['objects'] << { 'type' => 'pc', 'id' => id, 'name' => id, 'lockType' => 'login', 'locked' => true,
                           'owner' => 'mo', 'contents' => [] }
    end
    room['npcs'] << { 'id' => 'mo', 'displayName' => 'Mo', 'npcType' => 'person', 'accountOnly' => true,
                      'creds' => { 'username' => 'mo', 'password' => 'Mo-1' } }
    tc(json)['staffRecords'] = [{ 'pc' => 'desk', 'name' => 'the desk records' }.merge(entry)]
    json
  end

  def assert_tc28(part, json)
    found = errors(json, 'TC28')
    assert found.any? { |e| e.include?(part) }, "expected TC28 '#{part}', got:\n#{found.join("\n")}"
  end

  test 'TC28: one desk, or two, with every optional field is accepted' do
    assert_empty errors(staffed, 'TC28')
    json = staffed('topics' => %w[location], 'lines' => { 'done' => "Logged. You've been noted.", 'again' => 'No.', 'empty' => 'None.' })
    tc(json)['staffRecords'] << { 'pc' => 'desk2', 'name' => 'the back records' }
    assert_empty errors(json, 'TC28')
  end

  test 'TC28: the shape of the list and of an entry' do
    ['x', {}, []].each do |bad|
      json = staffed
      tc(json)['staffRecords'] = bad
      assert_tc28('must be a list', json)
    end
    json = staffed
    tc(json)['staffRecords'] = ['desk']
    assert_tc28('must be { pc, name }', json)
    assert_tc28('name must be non-empty', staffed('name' => ''))
    assert_tc28('name must be non-empty', staffed('name' => 'x' * 61))
    ['<b>x</b>', "a\nb", "a\u0007b"].each { |bad| assert_tc28('name must be non-empty plain text', staffed('name' => bad)) }
    assert_tc28('topics must be', staffed('topics' => []))
    assert_tc28('topics must be', staffed('topics' => %w[motive]))
    assert_tc28('topics must be', staffed('topics' => %w[location location]))
    assert_tc28('lines must be {', staffed('lines' => 'x'))
    assert_tc28("unknown key 'colour'", staffed('colour' => 'red'))
    assert_tc28("lines has an unknown key 'extra'", staffed('lines' => { 'extra' => 'x' }))
  end

  test 'TC28: lines are plain text of a sensible length' do
    ['', 'x' * 161, '<b>x</b>', 'a > b', "a\nb", "a\tb", "a\u0007b", 5].each do |bad|
      %w[done again empty].each { |k| assert_tc28("lines.#{k} must be plain text", staffed('lines' => { k => bad })) }
    end
  end

  test 'TC28: a pc id longer than the route takes' do
    long = 'd' * 65
    json = staffed('pc' => long)
    json['rooms']['harbour_office']['objects'] << { 'type' => 'pc', 'id' => long, 'name' => 'long', 'lockType' => 'login',
                                                     'locked' => true, 'owner' => 'mo', 'contents' => [] }
    assert_tc28('pc id is longer than 64 characters', json)
  end

  test 'TC28: at most two desks, each a sign-in PC listed once' do
    json = staffed
    tc(json)['staffRecords'] += [{ 'pc' => 'desk2', 'name' => 'b' }, { 'pc' => 'desk3', 'name' => 'c' }]
    assert_tc28('at most 2', json)
    json = staffed
    tc(json)['staffRecords'] << { 'pc' => 'desk', 'name' => 'again' }
    assert_tc28('is listed twice', json)
    assert_tc28('is not a sign-in PC', staffed('pc' => 'ash_locker'))
    assert_tc28('is not a sign-in PC', staffed('pc' => 'nowhere'))
    assert_equal 1, errors(staffed('pc' => 'nowhere'), 'TC28').size, 'reported once, not by both checks'
  end

  test 'TC28: no suspect may own a staff desk (reported once)' do
    json = staffed
    json['rooms']['harbour_office']['objects'].find { |o| o['id'] == 'desk' }['owner'] = 'ash'
    found = errors(json, 'TC28').grep(/owns/)
    assert_equal 1, found.size, errors(json, 'TC28').join("\n")
    assert_includes found.first, "suspect 'ash' owns staff machine 'desk'"
  end

  test 'TC28: no suspect may sign in to a staff desk; an access list keeps them out' do
    json = staffed
    json['rooms']['harbour_office']['npcs'].find { |n| n['id'] == 'ash' }['creds'] = { 'username' => 'ash', 'password' => 'Ash-1' }
    assert_tc28("suspect 'ash' can sign in to staff machine 'desk'", json)
    json['rooms']['harbour_office']['objects'].find { |o| o['id'] == 'desk' }['access'] = { 'people' => ['mo'] }
    assert_empty errors(json, 'TC28')
  end

  test 'TC28: doomSource names a source of the mission doom block' do
    assert_tc28('must be a doom.sources id', staffed('doomSource' => 5))
    assert_tc28("'nope' is not in doom.sources", staffed('doomSource' => 'nope').tap { |j| j['doom'] = { 'sources' => { 'export' => [5, 1, 'x'] } } })
    assert_tc28('needs the mission\'s doom block', staffed('doomSource' => 'export').tap { |j| j.delete('doom') })
    assert_empty errors(staffed('doomSource' => 'export').tap { |j| j['doom'] = { 'sources' => { 'export' => [5, 1, 'x'] } } }, 'TC28')
  end

  test 'TC28: a mission without staffRecords gives the same output as with the rule switched off' do
    json = example
    with = check(json)
    without = TCV.stub(:tc28, []) { check(json) }
    assert_equal without, with
    ValidateAdminReach.stub(:staff_errors, ->(*) { flunk 'no staffRecords, no reach check' }) { check(json) }
  end
end
