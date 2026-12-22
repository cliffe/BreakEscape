require 'test_helper'
require 'tmpdir'
require 'fileutils'
require_relative '../../scripts/validate_scenario'

# check_target_knots_exist: a timedConversation or eventMapping targetKnot must name a knot in the NPC's
# compiled ink, or the chat it opens is empty and closes itself ("Conversation ended.").
class ValidateTargetKnotsTest < ActiveSupport::TestCase
  # inklecate output for: start (with a labelled gather 'top_label'), and hub with a stitch 'part'.
  STORY = '{"inkVersion":21,"root":[[{"->":"start"},["done",{"#n":"g-0"}],null],"done",' \
          '{"start":[["^Hi.","\n",["^Gathered.","\n",{"->":"hub"},{"#n":"top_label"}],null],null],' \
          '"hub":["^Hub.","\n","done",{"part":["^Part.","\n","done",null]}]}],"listDefs":{}}'.freeze
  OTHER = '{"inkVersion":21,"root":[[{"->":"later"},null],"done",{"later":["^Later.","\n","done",null]}],' \
          '"listDefs":{}}'.freeze

  setup do
    @root = Dir.mktmpdir('target_knots')
    FileUtils.mkdir_p(File.join(@root, 'scenarios/s/ink'))
    File.write(File.join(@root, 'scenarios/s/ink/a.json'), STORY)
    File.write(File.join(@root, 'scenarios/s/ink/b.json'), OTHER)
  end

  teardown { FileUtils.remove_entry(@root) }

  def scenario(npc, key: :room)
    npc = { 'id' => 'n1', 'npcType' => 'person', 'storyPath' => 'scenarios/s/ink/a.json' }.merge(npc)
    return { 'rooms' => {}, key.to_s => [npc] } unless key == :room

    { 'rooms' => { 'r' => { 'npcs' => [npc] } } }
  end

  def mapping(extra = {})
    { 'eventPattern' => 'objective_aim_completed:x', 'conversationMode' => 'person-chat' }.merge(extra)
  end

  def found(data)
    check_target_knots_exist(data, @root)
  end

  test 'a mapping whose knot is missing is a warning naming the knot, the path and the compiled file' do
    out = found(scenario('eventMappings' => [mapping('targetKnot' => 'flags_done')]))
    assert_equal 1, out.size
    assert_match(%r{WARNING: 'rooms/r/npcs\[0\]/eventMappings\[0\]' targetKnot 'flags_done' is not a knot in 'scenarios/s/ink/a.json'}, out.first)
  end

  test 'a mapping whose knot exists is accepted' do
    assert_empty found(scenario('eventMappings' => [mapping('targetKnot' => 'hub')]))
  end

  test 'a .ink storyPath is read through its sibling compiled .json' do
    data = scenario('storyPath' => 'scenarios/s/ink/a.ink', 'eventMappings' => [mapping('targetKnot' => 'nope')])
    assert_match(/'nope' is not a knot in 'scenarios\/s\/ink\/a.json'/, found(data).first)
    data['rooms']['r']['npcs'][0]['eventMappings'][0]['targetKnot'] = 'start'
    assert_empty found(data)
  end

  test 'knot.stitch needs the stitch; a labelled gather also counts; deeper paths need the knot only' do
    assert_empty found(scenario('eventMappings' => [mapping('targetKnot' => 'hub.part')]))
    assert_empty found(scenario('eventMappings' => [mapping('targetKnot' => 'start.top_label')]))
    assert_empty found(scenario('eventMappings' => [mapping('targetKnot' => 'hub.part.deeper')]))
    out = found(scenario('eventMappings' => [mapping('targetKnot' => 'hub.missing')]))
    assert_equal 1, out.size
    assert_match(/knot 'hub' in 'scenarios\/s\/ink\/a.json' has no stitch or label 'missing'/, out.first)
    out = found(scenario('eventMappings' => [mapping('targetKnot' => 'gone.part')]))
    assert_match(/'gone.part' is not a knot/, out.first)
  end

  test 'a missing compiled JSON is one warning per storyPath, and its knots are not checked' do
    data = scenario('storyPath' => 'scenarios/s/ink/absent.json',
                    'timedConversation' => { 'targetKnot' => 'x', 'delay' => 0 },
                    'eventMappings' => [mapping('targetKnot' => 'y'), mapping('targetKnot' => 'z')])
    out = found(data)
    assert_equal 1, out.size
    assert_match(%r{WARNING: 'rooms/r/npcs\[0\]/timedConversation' storyPath 'scenarios/s/ink/absent.json': the compiled ink 'scenarios/s/ink/absent.json' is missing}, out.first)
  end

  test 'an unparsable compiled JSON is treated as missing' do
    File.write(File.join(@root, 'scenarios/s/ink/bad.json'), '{not json')
    out = found(scenario('storyPath' => 'scenarios/s/ink/bad.json', 'eventMappings' => [mapping('targetKnot' => 'a')]))
    assert_equal 1, out.size
    assert_match(/is missing or is not a compiled ink story/, out.first)
  end

  test 'changeStoryPath: the knot is checked against the new story, not the old one' do
    assert_empty found(scenario('eventMappings' => [mapping('changeStoryPath' => 'scenarios/s/ink/b.json',
                                                            'targetKnot' => 'later')]))
    out = found(scenario('eventMappings' => [mapping('changeStoryPath' => 'scenarios/s/ink/b.json',
                                                     'targetKnot' => 'hub')]))
    assert_equal 1, out.size
    assert_match(/'hub' is not a knot in 'scenarios\/s\/ink\/b.json'/, out.first)
  end

  test 'timedConversation targetKnot is checked' do
    assert_empty found(scenario('timedConversation' => { 'targetKnot' => 'start', 'delay' => 0 }))
    out = found(scenario('timedConversation' => { 'targetKnot' => 'group_meeting', 'delay' => 0 }))
    assert_equal 1, out.size
    assert_match(%r{'rooms/r/npcs\[0\]/timedConversation' targetKnot 'group_meeting' is not a knot}, out.first)
  end

  test 'phone NPCs and top-level npcs are covered, and Hash-form eventMappings too' do
    phone = scenario({ 'npcType' => 'phone', 'eventMappings' => [mapping('targetKnot' => 'nope')] }, key: :phoneNPCs)
    assert_match(%r{'phoneNPCs\[0\]/eventMappings\[0\]' targetKnot 'nope'}, found(phone).first)
    top = scenario({ 'eventMappings' => [mapping('targetKnot' => 'nope')] }, key: :npcs)
    assert_match(%r{'npcs\[0\]/eventMappings\[0\]'}, found(top).first)
    hashed = scenario('eventMappings' => { 'item_picked_up:x' => { 'targetKnot' => 'hub' },
                                           'item_picked_up:y' => { 'targetKnot' => 'nope' } })
    out = found(hashed)
    assert_equal 1, out.size
    assert_match(%r{eventMappings\[1\]' targetKnot 'nope'}, out.first)
  end

  test 'no storyPath, no targetKnot, or ERB still in a value: nothing is said' do
    assert_empty found(scenario('storyPath' => nil, 'eventMappings' => [mapping('targetKnot' => 'nope')]))
    assert_empty found(scenario('eventMappings' => [mapping]))
    assert_empty found(scenario('eventMappings' => [mapping('targetKnot' => '<%= knot %>')]))
    assert_empty found(scenario('eventMappings' => [mapping('targetKnot' => 'k_#{n}')]))
  end

  # The six labs whose objective_aim_completed:complete_vm_lab mapping pointed at a knot that did not exist.
  LABS = {
    'lab_encoding_encryption' => 'crypto_instructor',
    'lab_exploitation' => 'exploitation_specialist',
    'lab_feeling_blu' => 'ctf_challenge_coordinator',
    'lab_post_exploitation' => 'advanced_tactics_instructor',
    'lab_scanning' => 'reconnaissance_specialist',
    'lab_vulnerability_analysis' => 'vulnerability_assessment_specialist'
  }.freeze

  test 'each of the six labs: the complete_vm_lab mapping targets a knot in its compiled ink' do
    repo = File.expand_path('../..', __dir__)
    LABS.each do |lab, npc_id|
      data = render_erb_to_json(File.join(repo, 'scenarios', lab, 'scenario.json.erb'))
      npc = data['rooms'].values.flat_map { |r| Array(r['npcs']) }.find { |n| n['id'] == npc_id }
      assert npc, "#{lab}: NPC #{npc_id} not found"
      m = Array(npc['eventMappings']).find { |e| e['eventPattern'] == 'objective_aim_completed:complete_vm_lab' }
      assert m, "#{lab}: no complete_vm_lab mapping"
      assert_equal 'flags_completed_congrats', m['targetKnot'], lab
      knots = compiled_ink_knots(File.join(repo, npc['storyPath'].sub(/\.ink\z/, '.json')), {})
      assert knots&.key?(m['targetKnot']), "#{lab}: '#{m['targetKnot']}' is not in #{npc['storyPath']}"
      assert_empty check_target_knots_exist(data, repo), lab
    end
  end
end
