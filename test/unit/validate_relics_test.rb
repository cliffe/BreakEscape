# frozen_string_literal: true

require 'test_helper'
require 'tmpdir'
require_relative '../../scripts/validate_scenario'
require_relative '../../scripts/validate_social'

# Relic quests, validator rules RQ1 to RQ5 (scripts/validate_social/relics.rb). A tiny fixture built here: two suspects,
# three interests clues, one relic each. Ink files go in a temporary folder used as the repo root.
class ValidateRelicsTest < ActiveSupport::TestCase
  ASH_INK = <<~INK
    VAR pq_ash_wants = ""
    === ask ===
    #quest_ask
    {
    - pq_ash_wants == "key_bells": I want the drowned bell.
    - pq_ash_wants == "int_fishing": Find me a good rod.
    - pq_ash_wants == "int_choir": The old hymnal, if you see it.
    }
    -> DONE
  INK

  def setup
    @dir = Dir.mktmpdir('relics')
    FileUtils.mkdir_p(File.join(@dir, 'ink'))
    @inks = { 'ash' => ASH_INK.dup, 'bram' => ASH_INK.gsub('ash', 'bram') }
  end

  def teardown
    FileUtils.remove_entry(@dir) if @dir && File.directory?(@dir)
  end

  def scenario
    {
      'startRoom' => 'hall',
      'rooms' => {
        'hall' => {
          'connections' => { 'north' => 'museum' },
          'npcs' => [{ 'id' => 'ash', 'storyPath' => 'ink/ash.json' }, { 'id' => 'bram', 'storyPath' => 'ink/bram.json' }],
          'objects' => [
            { 'id' => 'bell_case', 'type' => 'safe', 'locked' => true, 'lockType' => 'pin', 'requires' => '1234',
              'contents' => [{ 'id' => 'relic_bell', 'type' => 'relic_bell', 'takeable' => true }] },
            { 'id' => 'rod_crate', 'type' => 'crate', 'locked' => true, 'lockType' => 'password', 'requires' => 'tide',
              'contents' => [{ 'id' => 'relic_rod', 'type' => 'relic_helmet', 'takeable' => true }] }
          ]
        },
        'museum' => {
          'connections' => { 'south' => 'hall' },
          'objects' => [
            { 'id' => 'display', 'type' => 'cabinet', 'contents' => [{ 'id' => 'relic_hymnal', 'type' => 'relic_concertina', 'takeable' => true }] },
            { 'id' => 'ash_locker', 'type' => 'locker', 'contents' => [] }
          ]
        }
      },
      'social' => {
        'people' => [{ 'id' => 'ash', 'name' => 'Ash' }, { 'id' => 'bram', 'name' => 'Bram' }],
        'intelFacts' => {
          'tc_ash_interests_1' => { 'subject' => 'ash', 'deduction' => { 'suspect' => 'ash', 'topic' => 'interests', 'routes' => [{ 'via' => 'favour', 'id' => 'ash' }] } },
          'tc_bram_interests_1' => { 'subject' => 'bram', 'deduction' => { 'suspect' => 'bram', 'topic' => 'interests', 'routes' => [{ 'via' => 'favour', 'id' => 'bram' }] } }
        },
        'deduction' => {
          'suspects' => %w[ash bram],
          'clues' => {
            'key_bells' => { 'slot' => 'interests', 'label' => 'The drowned bells', 'count' => 1 },
            'int_fishing' => { 'slot' => 'interests', 'label' => 'Fishing' },
            'int_choir' => { 'slot' => 'interests', 'label' => 'The choir' }
          },
          'quests' => { 'ash' => { 'relic' => true }, 'bram' => { 'relic' => true } },
          'topicClues' => {
            'tiles' => { 'location' => 1, 'interests' => 2, 'belongings' => 2 },
            'breakIns' => { 'ash' => { 'object' => 'ash_locker', 'name' => "Ash's locker" } },
            'relics' => {
              'key_bells' => { 'name' => 'the drowned bell', 'items' => ['relic_bell'] },
              'int_fishing' => { 'name' => 'the old rod', 'items' => ['relic_rod'] },
              'int_choir' => { 'name' => 'the hymnal', 'items' => ['relic_hymnal'] }
            }
          }
        }
      }
    }
  end

  def run_check(json)
    @inks.each { |id, text| File.write(File.join(@dir, 'ink', "#{id}.ink"), text) }
    ValidateSocial::Relics.check(ValidateSocial::Context.new(json: json, repo_root: @dir, social: json['social']))
  end

  def ded(json)
    json['social']['deduction']
  end

  def errors(out)
    out.select { |i| ValidateSocial.error?(i) }
  end

  def assert_issue(out, *parts)
    assert(out.any? { |m| parts.all? { |p| m.include?(p) } }, "expected #{parts.inspect} in:\n#{out.join("\n")}")
  end

  # The museum display becomes a key-locked crate holding the hymnal; ash's reward is a lockpick
  def pick_crate(json, key_elsewhere: false)
    museum = json['rooms']['museum']['objects']
    museum[0] = { 'id' => 'pick_crate', 'type' => 'crate', 'locked' => true, 'lockType' => 'key', 'requires' => 'crate_key',
                  'contents' => [{ 'id' => 'relic_hymnal', 'type' => 'relic_concertina', 'takeable' => true }] }
    museum << { 'id' => 'crate_key', 'type' => 'key', 'key_id' => 'crate_key', 'takeable' => true } if key_elsewhere
    give_after_hand_in(json, 'ash', { 'id' => 'ash_pick', 'type' => 'lockpick', 'name' => 'Lockpick' })
  end

  # The README shape: the tool in the giver's itemsHeld behind pq_<q>_handed, given in the ink after #quest
  def give_after_hand_in(json, q, item)
    npc = json['rooms']['hall']['npcs'].find { |n| n['id'] == q }
    npc['itemsHeld'] = [item.merge('takeable' => true, 'giveRequires' => { 'serverGlobal' => "pq_#{q}_handed" })]
    @inks[q] = "#{@inks[q]}=== thanks ===\n#quest:#{q}\n{pq_#{q}_handed:\n    Take this. #give_item:#{item['type']}\n}\n-> DONE\n"
    json
  end

  test 'the clean fixture passes with nothing to say' do
    assert_empty run_check(scenario)
  end

  test 'a scenario without relic keys is silent' do
    json = scenario
    ded(json)['quests'] = { 'ash' => {} }
    ded(json)['topicClues'].delete('relics')
    assert_empty run_check(json)
  end

  # Which relic an errand asks for is dealt, never authored: the one way a file can have two relic errands ask for the
  # same one is an id under two interests clues. RQ1 says so once; TC20 adds nothing.
  test 'two relic errands on the same relic: one error, from RQ1 and none from TC20' do
    json = scenario
    ded(json)['topicClues']['relics']['int_fishing']['items'] = ['relic_bell']
    d = Struct.new(:ded).new(ded(json))
    ctx = Struct.new(:d, :tc) do
      def hash(key)
        tc[key].is_a?(Hash) ? tc[key] : {}
      end
    end.new(d, ded(json)['topicClues'])
    found = errors(run_check(json) + ValidateSocial::TopicClues.tc20(ctx)).grep(/'relic_bell'/)
    assert_equal 1, found.size, found.join("\n")
    assert_includes found.first, 'RQ1'
    assert_includes found.first, 'relic ids must be unique'
  end

  test 'RQ1: a relic quest with an item, not a suspect, or not true is refused' do
    json = scenario
    ded(json)['quests']['ash']['item'] = 'relic_bell'
    ded(json)['quests']['cara'] = { 'relic' => true }
    ded(json)['quests']['bram']['relic'] = 'yes'
    out = run_check(json)
    assert_issue(out, "quest 'ash'", 'has no `item`')
    assert_issue(out, "quest 'cara'", 'not in social.deduction.suspects')
    assert_issue(out, "quest 'bram'", 'relic must be true')
  end

  test 'RQ1: relic quests need topicClues' do
    json = scenario
    ded(json).delete('topicClues')
    assert_issue(run_check(json), 'RQ1', 'needs social.deduction.topicClues')
  end

  test 'RQ1: relics keys must be exactly the interests clues' do
    json = scenario
    relics = ded(json)['topicClues']['relics']
    relics.delete('int_choir')
    relics['loc_inn'] = { 'name' => 'a mug', 'items' => ['relic_mug'] }
    out = run_check(json)
    assert_issue(out, "no entry for the interests clue 'int_choir'")
    assert_issue(out, "'loc_inn' is not an interests clue")
  end

  test 'RQ1: name length, empty items, duplicate ids and extra copies' do
    json = scenario
    relics = ded(json)['topicClues']['relics']
    relics['key_bells']['name'] = 'x' * 61
    relics['int_fishing']['items'] = []
    relics['int_choir']['items'] = %w[relic_bell]
    out = run_check(json)
    assert_issue(out, "'key_bells'", 'keep it to 60')
    assert_issue(out, "'int_fishing'", 'items must be a list')
    assert_issue(out, "'relic_bell' is also the relic of 'key_bells'")

    json = scenario
    ded(json)['topicClues']['relics']['int_choir']['items'] = %w[relic_hymnal relic_hymnal_b]
    assert_issue(run_check(json), "'int_choir'", 'one relic per interest')
  end

  test 'RQ1: relicIndex must name an interests cell' do
    json = scenario
    ded(json)['topicClues']['relicIndex'] = 2
    assert_issue(run_check(json), 'relicIndex 2 is past the last interests cell')
  end

  test 'RQ2: a relic held by an NPC, placed twice, a start item or given is refused' do
    json = scenario
    json['rooms']['hall']['npcs'][1]['itemsHeld'] = [{ 'id' => 'relic_rod', 'type' => 'notes' }]
    json['rooms']['museum']['objects'] << { 'id' => 'relic_bell', 'type' => 'relic_bell', 'takeable' => true }
    json['startItemsInInventory'] = [{ 'id' => 'relic_hymnal', 'type' => 'notes' }]
    ded(json)['quests']['bram']['reward'] = [{ 'type' => 'give_item', 'item' => { 'id' => 'relic_hymnal', 'type' => 'notes' } }]
    out = run_check(json)
    assert_issue(out, "relic 'relic_rod'", "NPC 'bram' itemsHeld")
    assert_issue(out, "relic 'relic_bell' is placed 2 times")
    assert_issue(out, "relic 'relic_hymnal' is a start item")
    assert_issue(out, "relic 'relic_hymnal' is handed out by a give_item action")
  end

  test 'RQ2: a relic inside a break-in object, a key, a step, an item or removed is refused' do
    json = scenario
    display = json['rooms']['museum']['objects'][0]
    json['rooms']['museum']['objects'][1]['contents'] = display['contents']
    display['contents'] = []
    json['rooms']['hall']['objects'] << { 'id' => 'door_box', 'type' => 'safe', 'locked' => true, 'lockType' => 'key', 'requires' => 'relic_bell', 'contents' => [] }
    ded(json)['quests']['vic'] = { 'item' => 'relic_rod', 'steps' => [{ 'kind' => 'held', 'id' => 'relic_rod' }, { 'kind' => 'talked', 'id' => 'vic' }],
                                   'reward' => [{ 'type' => 'remove_item', 'item' => 'relic_rod' }] }
    out = run_check(json)
    assert_issue(out, "relic 'relic_hymnal' sits inside the break-in object 'ash_locker'")
    assert_issue(out, "relic 'relic_bell' opens a lock")
    assert_issue(out, "relic 'relic_rod' is a quest step's evidence")
    assert_issue(out, "relic 'relic_rod' is a quest's `item`")
    assert_issue(out, "relic 'relic_rod' is removed by a remove_item action")
  end

  test 'RQ2: a loose relic and fewer than two laptop routes warn' do
    json = scenario
    rod = json['rooms']['hall']['objects'].pop['contents'][0]
    json['rooms']['museum']['objects'] << rod
    out = run_check(json)
    assert_empty errors(out)
    assert_issue(out, "relic 'relic_rod' sits loose in room 'museum'")
    assert_issue(out, '1 relic sits behind a PIN or password lock')
  end

  test 'RQ2: a relic typed as a note or a consumable warns' do
    [{ 'type' => 'notes' }, { 'type' => 'notes2' }, { 'type' => 'coffee' }, { 'consumable' => true }, { 'healAmount' => 10 }].each do |bad|
      json = scenario
      json['rooms']['hall']['objects'][0]['contents'][0].merge!(bad)
      out = run_check(json)
      assert_empty errors(out), bad.to_s
      assert_issue(out, "relic 'relic_bell' is filed away or used up")
    end
  end

  test 'RQ3: the giver ink needs #quest_ask, the VAR and every clue id; the cell needs the favour route' do
    json = scenario
    @inks['ash'] = "-> DONE\n"
    @inks['bram'] = ASH_INK.gsub('ash', 'bram').sub('int_choir', 'something_else')
    json['social']['intelFacts']['tc_bram_interests_1']['deduction']['routes'] = [{ 'via' => 'osint', 'id' => 'p' }]
    out = run_check(json)
    assert_issue(out, "relic quest 'ash'", 'no #quest_ask tag')
    assert_issue(out, "relic quest 'ash'", 'VAR pq_ash_wants')
    assert_issue(out, "relic quest 'bram'", "naming 'int_choir'")
    assert_issue(out, "relic quest 'bram'", "'tc_bram_interests_1' needs the route")
  end

  test 'RQ3: a #quest_ask naming another suspect does not count' do
    @inks['ash'] = ASH_INK.sub('#quest_ask', '#quest_ask:bram')
    assert_issue(run_check(scenario), "relic quest 'ash'", 'no #quest_ask tag')
  end

  test 'RQ4: the lockpick giver whose relic sits in a pick-only crate is refused' do
    out = run_check(pick_crate(scenario))
    assert_issue(out, "RQ4: quest 'ash' needs what it gives", "the relic 'relic_hymnal'", "ink #give_item 'ash_pick'")
    refute(out.any? { |m| m.include?("quest 'bram' needs what it gives") }, out.join("\n"))
  end

  test 'RQ4: the same crate passes with its key found elsewhere' do
    out = run_check(pick_crate(scenario, key_elsewhere: true))
    assert_empty errors(out), out.join("\n")
  end

  test 'RQ4: a lockpick the giver hands over freely on first meeting is not a quest gift' do
    json = pick_crate(scenario)
    json['rooms']['hall']['npcs'][0]['itemsHeld'] = [{ 'id' => 'ash_pick', 'type' => 'lockpick', 'name' => 'Lockpick' }]
    @inks['ash'] = "#{ASH_INK}=== hello ===\nTake this. #give_item:lockpick\n-> DONE\n"
    refute(run_check(json).any? { |m| m.include?('needs what it gives') }, run_check(json).join("\n"))
  end

  test 'RQ4: a lockpick gated on pq_ash_handed is the quest gift' do
    json = pick_crate(scenario)
    json['rooms']['hall']['npcs'][0]['itemsHeld'] = [{ 'id' => 'ash_pick', 'type' => 'lockpick', 'name' => 'Lockpick',
                                                       'giveRequires' => { 'serverGlobal' => 'pq_ash_handed' } }]
    @inks['ash'] = "#{ASH_INK}=== thanks ===\n{pq_ash_handed:\n    Take this. #give_item:lockpick\n}\n-> DONE\n"
    assert_issue(run_check(json), "quest 'ash' needs what it gives", "ink #give_item 'ash_pick'")
  end

  test 'RQ4: the {name} and list forms of serverGlobal gate the gift; equals false does not' do
    gated = [{ 'name' => 'pq_ash_handed' }, { 'name' => 'pq_ash_handed', 'equals' => true }, [{ 'name' => 'pq_ash_handed' }]]
    gated.each do |spec|
      json = pick_crate(scenario)
      json['rooms']['hall']['npcs'][0]['itemsHeld'][0]['giveRequires'] = { 'serverGlobal' => spec }
      ded(json)['quests']['ash']['reward'] = [{ 'type' => 'give_item', 'item' => { 'id' => 'ash_pick', 'type' => 'lockpick', 'name' => 'Lockpick' } }]
      out = run_check(json)
      refute out.any? { |m| m.include?('can be taken before the hand-in') }, "#{spec}: #{out.join("\n")}"
    end
    json = pick_crate(scenario)
    json['rooms']['hall']['npcs'][0]['itemsHeld'][0]['giveRequires'] = { 'serverGlobal' => { 'name' => 'pq_ash_handed', 'equals' => false } }
    ded(json)['quests']['ash']['reward'] = [{ 'type' => 'give_item', 'item' => { 'id' => 'ash_pick', 'type' => 'lockpick', 'name' => 'Lockpick' } }]
    assert_issue(run_check(json), "'ash_pick' can be taken before the hand-in")
  end

  test 'RQ4: an ink #unlock_door is gated only when it sits inside the handed block' do
    lock = lambda do |ink|
      json = scenario
      json['rooms']['museum'].merge!('locked' => true, 'lockType' => 'key', 'requires' => 'no_such_key', 'pickable' => false)
      @inks['ash'] = "#{ASH_INK}=== hello ===\n#{ink}\n-> DONE\n"
      run_check(json).any? { |m| m.include?('needs what it gives') }
    end
    refute lock.call("{pq_ash_handed: Thanks.}\n{met_ash:\n    Go in. #unlock_door:museum\n}"), 'a closed handed block before a free unlock'
    refute lock.call("{pq_ash_handed:\n    Thanks.\n- else:\n    Go in. #unlock_door:museum\n}"), 'the else branch is free'
    assert lock.call("{pq_ash_handed == true:\n    Go in. #unlock_door:museum\n}"), '== true'
    assert lock.call("{pq_ash_handed:\n    {met_ash:\n        Go in. #unlock_door:museum\n    }\n}"), 'nested'
  end

  test 'RQ4: a reward give_item also in the giver itemsHeld is held back until the hand-in' do
    json = pick_crate(scenario)
    json['rooms']['hall']['npcs'][0]['itemsHeld'] = [{ 'id' => 'ash_pick', 'type' => 'lockpick', 'name' => 'Lockpick' }]
    ded(json)['quests']['ash']['reward'] = [{ 'type' => 'give_item', 'item' => { 'id' => 'ash_pick', 'type' => 'lockpick', 'name' => 'Lockpick' } }]
    out = run_check(json)
    assert_issue(out, "quest 'ash' needs what it gives")
    assert_issue(out, "quest 'ash'", "'ash_pick' can be taken before the hand-in")
  end

  test 'RQ4: an onReveal give_item counts as the quest gift (a cultist hand-in)' do
    json = pick_crate(scenario)
    ded(json)['quests']['ash']['onReveal'] = [{ 'type' => 'give_item', 'item' => { 'id' => 'ash_pick', 'type' => 'lockpick', 'name' => 'Lockpick' } }]
    assert_issue(run_check(json), "quest 'ash' needs what it gives", "onReveal give_item 'ash_pick'")
  end

  test 'RQ4: a bare reward give_item the server would refuse is an error; the gated itemsHeld shape passes' do
    json = scenario
    ded(json)['quests']['bram']['reward'] = [{ 'type' => 'give_item', 'item' => { 'id' => 'bram_rope', 'type' => 'rope', 'name' => 'Rope' } }]
    assert_issue(run_check(json), "quest 'bram'", "reward give_item 'bram_rope'", "server refuses")
    json = give_after_hand_in(scenario, 'bram', { 'id' => 'bram_rope', 'type' => 'rope', 'name' => 'Rope' })
    assert_empty errors(run_check(json)), run_check(json).join("\n")
  end

  test 'RQ4: a keepsake favour reward may give an item held by nobody; a quest beside it may not' do
    rope = { 'type' => 'give_item', 'item' => { 'id' => 'bram_rope', 'type' => 'rope', 'name' => 'Rope' } }
    json = scenario
    ded(json)['topicClues']['influence'] = {}
    ded(json)['quests'].delete('bram')
    ded(json)['favours'] = { 'bram' => { 'kind' => 'favour', 'relic' => true, 'reward' => [rope] } }
    assert_empty run_check(json).grep(/bram_rope/)

    ded(json)['quests']['ash']['reward'] = [{ 'type' => 'give_item', 'item' => { 'id' => 'ash_rope', 'type' => 'rope', 'name' => 'Rope' } }]
    assert_issue(run_check(json), "quest 'ash'", "reward give_item 'ash_rope'", 'server refuses')
  end

  test 'RQ4: an ink #unlock_door counts as the gift only when gated on the hand-in' do
    json = scenario
    json['rooms']['hall']['connections']['north'] = 'museum'
    json['rooms']['museum'].merge!('locked' => true, 'lockType' => 'key', 'requires' => 'no_such_key', 'pickable' => false)
    @inks['ash'] = "#{ASH_INK}=== hello ===\nGo on in. #unlock_door:museum\n-> DONE\n"
    refute(run_check(json).any? { |m| m.include?('needs what it gives') }, run_check(json).join("\n"))
    @inks['ash'] = "#{ASH_INK}=== thanks ===\n{pq_ash_handed:\n    Go on in. #unlock_door:museum\n}\n-> DONE\n"
    assert_issue(run_check(json), "quest 'ash' needs what it gives", 'ink #unlock_door:museum')
  end

  test 'RQ4: a lock gated by the quest tool global is its own gift' do
    json = scenario
    json['rooms']['museum']['objects'][0].merge!('locked' => true, 'lockType' => 'pin', 'requires' => '1111', 'minigameData' => { 'requiresGlobal' => 'pq_ash_tool' })
    ded(json)['quests']['ash']['reward'] = [{ 'type' => 'set_global', 'key' => 'pq_ash_tool', 'value' => true }]
    assert_issue(run_check(json), "quest 'ash' needs what it gives", "set_global 'pq_ash_tool'")
  end

  test 'RQ4: an unlock_object reward that is the only way in is refused' do
    json = scenario
    json['rooms']['museum']['objects'][0].merge!('locked' => true, 'lockType' => 'key', 'requires' => 'no_such_key', 'pickable' => false)
    ded(json)['quests']['bram']['reward'] = [{ 'type' => 'unlock_object', 'objectId' => 'display' }]
    assert_issue(run_check(json), "quest 'bram' needs what it gives", "unlock_object 'display'")
  end

  test 'RQ4: a giver in a room only their own quest opens can never be asked' do
    json = scenario
    ash = json['rooms']['hall']['npcs'].shift
    json['rooms']['hall']['connections']['east'] = 'study'
    json['rooms']['study'] = { 'connections' => { 'west' => 'hall' }, 'npcs' => [ash], 'locked' => true, 'lockType' => 'key',
                               'requires' => 'no_such_key', 'pickable' => false }
    ded(json)['quests']['ash']['reward'] = [{ 'type' => 'unlock_door', 'roomId' => 'study' }]
    assert_issue(run_check(json), "quest 'ash' needs what it gives", "the giver's room 'study'")
  end

  test 'RQ4: a relic nothing can reach is named' do
    json = scenario
    json['rooms']['museum']['objects'][0].merge!('locked' => true, 'lockType' => 'key', 'requires' => 'no_such_key', 'pickable' => false)
    assert_issue(run_check(json), "RQ4: the relic 'relic_hymnal' is never reached")
  end

  test 'RQ4: a PIN written only in the giver ink warns' do
    json = scenario
    json['rooms']['hall']['objects'][0]['requires'] = '4711'
    @inks['ash'] = "#{ASH_INK}=== thanks ===\nThe case code is 4711.\n-> DONE\n"
    assert_issue(run_check(json), "code for 'bell_case'", "quest 'ash''s gift")
    json['rooms']['hall']['objects'] << { 'id' => 'note', 'type' => 'notes', 'text' => 'Bell case: 4711' }
    refute(run_check(json).any? { |m| m.include?("code for 'bell_case'") })
  end

  test 'RQ1: a hidden interests clue with two copies and only the relic cell out of sight is refused' do
    json = scenario
    ded(json)['clues']['key_bells']['count'] = 2
    ded(json)['topicClues']['clues'] = { 'key_bells' => { 'hidden' => true } }
    ded(json)['topicClues']['readers'] = { 'board' => { 'topic' => 'interests', 'index' => 0 } }
    assert_issue(run_check(json), "hidden interests clue 'key_bells' has 2 copies")
    ded(json)['clues']['key_bells']['count'] = 1
    refute(run_check(json).any? { |m| m.include?('hidden interests clue') })
  end
  # ---- RQ5 ----

  test 'RQ5: fewer than relics - quests + 1 open relics is refused' do
    json = pick_crate(scenario)
    json['rooms']['hall']['objects'][0].merge!('minigameData' => { 'requiresGlobal' => 'pq_bram_tool' })
    ded(json)['quests']['bram']['reward'] = [{ 'type' => 'set_global', 'key' => 'pq_bram_tool', 'value' => true }]
    assert_issue(run_check(json), 'RQ5: 1 of 3 relics are reached', 'at least 2')
  end

  test 'RQ5: relics - quests + 1 open relics is enough' do
    refute(run_check(pick_crate(scenario)).any? { |m| m.include?('RQ5') })
  end
end
