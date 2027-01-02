# frozen_string_literal: true

require 'test_helper'
require 'tmpdir'
require_relative '../../scripts/validate_social'
require_relative '../../scripts/validate_social/deduction'

# Influence, favours and quests (scripts/validate_social/influence.rb): one failing example per error and warning,
# one clean case, and old cases that must not change. Small hashes; ink goes in a temporary folder.
class ValidateInfluenceTest < ActiveSupport::TestCase
  DED = ValidateSocial::Deduction
  INF = ValidateSocial::Influence
  Ctx = Struct.new(:json, :own_globals, :repo_root, :scenario_dir, :all_globals, :import_names)

  setup do
    @dir = Dir.mktmpdir('influence')
    offer_ink('ann', 'con')
    offer_ink('bo', 'rap')
    offer_ink('cy', 'con')
  end

  teardown { FileUtils.remove_entry(@dir) }

  def ink(id, text)
    File.write(File.join(@dir, "#{id}.ink"), text)
  end

  # the gated con or rapport choice the clean case's events need
  def offer_ink(suspect, prefix)
    ink(suspect, "{#{prefix}_#{suspect}: Go on. #moment:#{prefix}_#{suspect}}\n")
  end

  def quest(suspect)
    { 'kind' => 'quest', 'steps' => [{ 'kind' => 'global', 'id' => 'g' }, { 'kind' => 'held', 'id' => 'thing' }],
      'reward' => [{ 'type' => 'set_global', 'key' => "#{suspect}_thanks", 'value' => true }],
      'onReveal' => [{ 'type' => 'quest_reveal', 'npc' => suspect }] }
  end

  def favour(gift)
    { 'kind' => 'favour', 'title' => 'A small job', 'want' => 'Fetch it and I will lend you a torch.', 'item' => 'thing',
      'reward' => [{ 'type' => 'set_global', 'key' => gift, 'value' => true }] }
  end

  def clean
    suspects = %w[ann bo cy]
    tasks = suspects.map { |s| { 'taskId' => "q_#{s}", 'kind' => 'quest', 'suspect' => s } } +
            %w[ann bo].map { |s| { 'taskId' => "f_#{s}", 'kind' => 'favour', 'suspect' => s } }
    events = suspects.to_h { |s| [s, [{ 'id' => "warm_#{s}", 'kind' => 'moment', 'by' => 1, 'when' => { 'talk' => true } }]] }
    offered = lambda do |s, kind, prefix|
      events[s] << { 'id' => "#{prefix}_#{s}", 'kind' => kind, 'by' => 1, 'when' => { 'talk' => true } }
    end
    offered.call('ann', 'con', 'con')
    offered.call('bo', 'rapport', 'rap')
    offered.call('cy', 'con', 'con')
    events['bo'].last['posts'] = ['p_bo']
    npcs = suspects.map do |s|
      { 'id' => s, 'storyPath' => "#{s}.ink", 'feed' => { 'posts' => [{ 'id' => "post_#{s}", 'fact' => "p_#{s}" }] } }
    end
    {
      'playerRoles' => [{ 'id' => 'local' }],
      'rooms' => { 'hall' => { 'npcs' => npcs } },
      'objectives' => [{ 'tasks' => tasks + [{ 'taskId' => 'errand', 'kind' => 'favour' }] }],
      'social' => {
        'intelFacts' => { 'f1' => { 'deduction' => { 'suspect' => 'ann', 'routes' => [{ 'via' => 'object', 'id' => 'o' }] } } },
        'deduction' => {
          'suspects' => suspects,
          'topicClues' => { 'influence' => { 'start' => 1, 'startByRole' => { 'local' => 2 },
                                             'cost' => { 'other' => 1, 'self' => 2 }, 'find' => 1, 'favour' => 2,
                                             'falseAccusation' => -1, 'con' => { 'roles' => ['local'], 'level' => 2 },
                                             'events' => events } },
          'quests' => suspects.to_h { |s| [s, quest(s)] },
          'favours' => { 'ann' => favour('torch'), 'bo' => favour('map') }
        }
      }
    }
  end

  def data(json)
    DED::Data.new(Ctx.new(json, { 'g' => false }, @dir, nil, Set.new, []), json['social']['deduction'])
  end

  def run_check(json = clean)
    yield json, json['social']['deduction'], json['social']['deduction']['topicClues'] if block_given?
    INF.check(data(json))
  end

  def assert_issue(pattern, level: '❌', &change)
    issues = run_check(&change)
    hit = issues.find { |i| i.match?(pattern) }
    assert hit, "no issue matching #{pattern.inspect} in:\n#{issues.join("\n")}"
    assert_includes hit, level
  end

  def influence(json)
    json['social']['deduction']['topicClues']['influence']
  end

  def task(json, id)
    json['objectives'][0]['tasks'].find { |t| t['taskId'] == id }
  end

  test 'a clean case reports nothing' do
    assert_equal [], run_check
  end

  # ---- the block --------------------------------------------------------------------------------------------------

  test 'the block and its numbers' do
    assert_issue(/influence is an object/) { |_, _, tc| tc['influence'] = 3 }
    assert_issue(/unknown keys: strat/) { |j| influence(j)['strat'] = 1 }
    assert_issue(/influence\.start is a whole number/) { |j| influence(j)['start'] = '1' }
    assert_issue(/influence\.find is 0 or more/) { |j| influence(j)['find'] = -1 }
    assert_issue(/falseAccusation is 0 or less/) { |j| influence(j)['falseAccusation'] = 1 }
    assert_issue(/influence\.cost is/) { |j| influence(j)['cost'] = { 'other' => -1 } }
    assert_issue(/startByRole is an object/) { |j| influence(j)['startByRole'] = { 'local' => 'two' } }
    assert_issue(/'visitor', not a role/) { |j| influence(j)['startByRole'] = { 'visitor' => 1 } }
  end

  # ---- events -----------------------------------------------------------------------------------------------------

  test 'events' do
    first = ->(j) { influence(j)['events']['ann'][0] }
    assert_issue(/events is an object/) { |j| influence(j)['events'] = [] }
    assert_issue(/'zed', which is not a suspect/) { |j| influence(j)['events']['zed'] = [] }
    assert_issue(/'ann' is a list/) { |j| influence(j)['events']['ann'] = {} }
    assert_issue(/entries are objects/) { |j| influence(j)['events']['ann'] << 'x' }
    assert_issue(/has no "id"/) { |j| first.call(j).delete('id') }
    assert_issue(/listed twice/) { |j| first.call(j)['id'] = 'warm_bo' }
    assert_issue(/has kind 'smile'/) { |j| first.call(j)['kind'] = 'smile' }
    assert_issue(/whole number above 0/) { |j| first.call(j)['by'] = -1 }
    assert_issue(/whole number below 0/) { |j| first.call(j)['kind'] = 'lapse' }
    assert_issue(/needs one "when"/) { |j| first.call(j)['when'] = { 'talk' => true, 'global' => 'g' } }
    assert_issue(/"talk" is true/) { |j| first.call(j)['when'] = { 'talk' => false } }
    assert_issue(/fact 'nope'/) { |j| first.call(j)['when'] = { 'fact' => 'nope' } }
    assert_issue(/'nope', which is not declared/) { |j| first.call(j)['when'] = { 'global' => 'nope' } }
    assert_issue(/'cy' has no "moment"/, level: '⚠️') { |j| influence(j)['events'].delete('cy') }
  end

  # ---- quests -----------------------------------------------------------------------------------------------------

  test 'quests' do
    ann = ->(d) { d['quests']['ann'] }
    assert_issue(/'cy' has no quest/) { |_, d| d['quests'].delete('cy') }
    assert_issue(/'ann' is an object/) { |_, d| d['quests']['ann'] = 'x' }
    assert_issue(/'zed' is not a suspect/) { |_, d| d['quests']['zed'] = quest('zed') }
    assert_issue(/needs "kind": "quest"/) { |_, d| ann.call(d).delete('kind') }
    assert_issue(/has "relic"/) { |_, d| ann.call(d)['relic'] = true }
    assert_issue(/one or two "steps"/) { |_, d| ann.call(d)['steps'] = [] }
    assert_issue(/each step is an object/) { |_, d| ann.call(d)['steps'] = ['x'] }
    assert_issue(/step kind 'dance'/) { |_, d| ann.call(d)['steps'] = [{ 'kind' => 'dance' }] }
    assert_issue(/"global" step names a variable/) { |_, d| ann.call(d)['steps'] = [{ 'kind' => 'global', 'id' => 'nope' }] }
    assert_issue(/no ending for a guilty ann/) { |_, d| ann.call(d)['onReveal'] = [] }
    assert_issue(/no thank-you ending/) { |_, d| ann.call(d).delete('reward') }
    assert_equal [], run_check { |_, d| ann.call(d)['reward'] = [] }
  end

  test 'a quest whose every step is only a browser variable is warned about, never refused' do
    ann = ->(d) { d['quests']['ann'] }
    flag = { 'kind' => 'global', 'id' => 'g' }
    [[flag], [flag, { 'kind' => 'talked', 'id' => 'g' }],
     [{ 'kind' => 'held', 'id' => 'thing', 'or' => flag }]].each do |steps|
      issues = run_check { |_, d| ann.call(d)['steps'] = steps }.grep(/only the browser/)
      assert_equal 1, issues.size, issues.join("\n")
      assert_match(/INF4: quests 'ann': every step can be ticked/, issues.first)
      refute_includes issues.first, '❌'
    end
    [[flag, { 'kind' => 'held', 'id' => 'thing' }], [{ 'kind' => 'unlocked', 'id' => 'o' }],
     [{ 'kind' => 'global', 'id' => 'deduction_solved' }]].each do |steps|
      assert_empty run_check { |_, d| ann.call(d)['steps'] = steps }.grep(/only the browser/), steps.inspect
    end
  end

  test 'a step "or" is one object, as the server reads it, and what is inside is checked' do
    ann = ->(d) { d['quests']['ann'] }
    held = { 'kind' => 'held', 'id' => 'thing' }
    good = run_check { |_, d| ann.call(d)['steps'] = [held.merge('or' => { 'kind' => 'unlocked', 'id' => 'o' })] }
    assert_empty good.grep(/quests 'ann'/), good.join("\n")
    assert_issue(/step kind 'dance' is unknown/) { |_, d| ann.call(d)['steps'] = [held.merge('or' => { 'kind' => 'dance' })] }
    assert_issue(/"global" step names a variable/) do |_, d|
      ann.call(d)['steps'] = [held.merge('or' => { 'kind' => 'global', 'id' => 'nope' })]
    end
    [[held], 'held'].each do |bad|
      assert_issue(/"or" is one object/) { |_, d| ann.call(d)['steps'] = [held.merge('or' => bad)] }
    end
  end

  test 'the older checks: a "global" in a step "or" needs influence too' do
    json = clean
    json['social']['deduction']['topicClues'].delete('influence')
    step = { 'kind' => 'held', 'id' => 'thing', 'or' => { 'kind' => 'global', 'id' => 'g' } }
    json['social']['deduction']['quests'] = { 'ann' => { 'steps' => [step, step] } }
    assert_match(/DL62: quest 'ann' has a "global" step/, DED.dl62(data(json)).join)
  end

  test 'a rapport post whose fact another feed also posts is an error; another fact there is not' do
    other = ->(json, fact) { json['rooms']['hall']['npcs'][0]['feed']['posts'] << { 'id' => 'copy', 'fact' => fact } }
    assert_issue(/'p_bo' is also posted by 'ann'; rapport would open from their post/) { |json| other.call(json, 'p_bo') }
    assert_issue(/also posted by 'ann'/) { |json| other.call(json, 'se_intel_p_bo') }
    assert_empty run_check { |json| other.call(json, 'p_else') }.grep(/also posted/)
  end

  test 'a rapport post on the suspect\'s profile page counts; one on somebody else\'s page does not' do
    page = lambda do |json, person, block, type = 'social'|
      profile = { 'person' => person, 'posts' => [{ 'id' => 'b1' }.merge(block)] }
      json['social']['osint'] = { 'sites' => [{ 'type' => type, 'profiles' => [profile] }] }
      influence(json)['events']['bo'][1]['posts'] = ['prof']
    end
    wrong = /'prof' is not the "fact" of a post on bo's own feed or profile page/
    assert_empty run_check { |j| page.call(j, 'bo', { 'fact' => 'prof' }) }
    assert_empty run_check { |j| page.call(j, 'bo', { 'fact' => 'se_intel_prof' }) }
    assert_empty run_check { |j| page.call(j, 'ann', { 'fact' => 'prof', 'author' => 'bo' }) }
    assert_issue(wrong) { |j| page.call(j, 'ann', { 'fact' => 'prof' }) }
    assert_issue(wrong) { |j| page.call(j, 'bo', { 'fact' => 'prof', 'author' => 'ann' }) }
    # never tappable: not a social site, no person, no block id, page furniture
    assert_issue(wrong) { |j| page.call(j, 'bo', { 'fact' => 'prof' }, 'company-site') }
    assert_issue(wrong) { |j| page.call(j, nil, { 'fact' => 'prof', 'author' => 'bo' }) }
    assert_issue(wrong) { |j| page.call(j, 'bo', { 'fact' => 'prof', 'id' => nil }) }
    %w[h heading link image list].each do |kind|
      assert_issue(wrong) { |j| page.call(j, 'bo', { 'fact' => 'prof', 'kind' => kind }) }
    end
  end

  test 'a con artist with no startByRole or con roles is warned once for each' do
    with_role = lambda do |j|
      j['playerRoles'] << { 'id' => 'con_artist' }
      influence(j)['startByRole']['con_artist'] = 2
      influence(j)['con']['roles'] = %w[con_artist]
    end
    assert_empty run_check { |j| with_role.call(j) }.grep(/INF10/)
    assert_issue(/startByRole has no 'con_artist'/, level: '⚠️') do |j|
      with_role.call(j)
      influence(j)['startByRole'] = {}
    end
    assert_issue(/con\.roles does not list it/, level: '⚠️') do |j|
      with_role.call(j)
      influence(j)['con']['roles'] = []
    end
    assert_issue(/startByRole has no/, level: '⚠️') do |j|
      with_role.call(j)
      influence(j).delete('startByRole')
    end
    assert_issue(/con\.roles does not list it/, level: '⚠️') do |j|
      with_role.call(j)
      influence(j).delete('con')
    end
    both = run_check do |j|
      with_role.call(j)
      influence(j).delete('startByRole')
      influence(j)['con'].delete('roles')
    end
    assert_equal 2, both.grep(/INF10/).size, both.join("\n")

    no_artist = run_check { |j| influence(j).delete('startByRole') && influence(j).delete('con') }
    assert_empty no_artist.grep(/INF10/)
    assert_empty run_check { |j| j.delete('playerRoles') && influence(j).delete('startByRole') && influence(j).delete('con') }.grep(/INF10/)
  end

  # ---- favours ----------------------------------------------------------------------------------------------------

  test 'one key, two shapes' do
    assert_issue(/mixes entries/) { |_, d| d['favours']['cy'] = { 'room' => 'hall' } }
    assert_issue(/have no "kind"/) { |_, d| d['favours'] = { 'ann' => { 'room' => 'hall' } } }
    assert_issue(/no topicClues\.influence block/) { |_, _, tc| tc.delete('influence') }
  end

  test 'favours' do
    ann = ->(d) { d['favours']['ann'] }
    assert_issue(/'zed' is not a suspect/) { |_, d| d['favours']['zed'] = favour('rope') }
    assert_issue(/has kind 'chore'/) { |_, d| ann.call(d)['kind'] = 'chore' }
    assert_issue(/has "onReveal"/) { |_, d| ann.call(d)['onReveal'] = [] }
    assert_issue(/has "onBackfire"/) { |_, d| ann.call(d)['onBackfire'] = [] }
    assert_issue(/has "unlockFact"/) { |_, d| ann.call(d)['unlockFact'] = 'f1' }
    assert_issue(/has "clue"/) { |_, d| ann.call(d)['clue'] = 'f1' }
    assert_issue(/reward has doom_add/) { |_, d| ann.call(d)['reward'] << { 'type' => 'doom_add' } }
    assert_issue(/reward has set_global se_intel_f1/) do |_, d|
      ann.call(d)['reward'] << { 'type' => 'set_global', 'key' => 'se_intel_f1', 'value' => true }
    end
    assert_issue(/no way to finish/) { |_, d| ann.call(d).delete('item') }
    assert_issue(/one or two "steps"/) do |_, d|
      ann.call(d).delete('item')
      ann.call(d)['steps'] = []
    end
    assert_issue(/same variable 'torch'/) { |_, d| d['favours']['bo'] = favour('torch') }
    assert_issue(/1 favours; two or three/, level: '⚠️') { |_, d| d['favours'].delete('bo') }
    assert_issue(/has a "favour" route/) do |j|
      j['social']['intelFacts']['f1']['deduction']['routes'] << { 'via' => 'favour', 'id' => 'ann' }
    end
  end

  # ---- tasks ------------------------------------------------------------------------------------------------------

  test 'tasks' do
    assert_issue(/quests 'ann' has no task/) { |j| j['objectives'][0]['tasks'].delete(task(j, 'q_ann')) }
    assert_issue(/favours 'bo' has no task/) { |j| task(j, 'f_bo')['kind'] = 'quest' }
    assert_issue(/'ann' but has no "kind"/) { |j| task(j, 'q_ann').delete('kind') }
    assert_issue(/has kind 'job'/) { |j| task(j, 'q_ann')['kind'] = 'job' }
    assert_issue(/quest task with no "suspect"/) { |j| task(j, 'q_ann').delete('suspect') }
    assert_issue(/'zed', which is not a suspect/) { |j| task(j, 'q_ann')['suspect'] = 'zed' }
    assert_issue(/for 'cy', who has no favour/) { |j| task(j, 'f_ann')['suspect'] = 'cy' }
  end

  # ---- ink and left-overs -----------------------------------------------------------------------------------------

  test 'ink tags name real things' do
    ink('ann', "{con_ann: Go. #moment:con_ann}\nHello. #moment:warm_ann\nPlease. #favour_ask\nThanks. #favour:bo\n")
    assert_equal [], run_check

    ink('ann', "Hello. #moment:nope\n")
    assert_issue(/#moment:nope names no event/)

    ink('ann', "Please. #favour_ask:cy\n")
    assert_issue(/#favour_ask is for 'cy'/)

    offer_ink('ann', 'con')
    ink('cy', "{con_cy: Go. #moment:con_cy}\nDone. #favour\n")
    assert_issue(/#favour is for 'cy'/)
  end

  test 'settings influence replaces' do
    assert_issue(/askCap is ignored/, level: '⚠️') { |_, _, tc| tc['askCap'] = {} }
    assert_issue(/askCost is ignored/, level: '⚠️') { |_, _, tc| tc['askCost'] = 1 }
    assert_issue(/openers is ignored/, level: '⚠️') { |_, _, tc| tc['openers'] = {} }

    ink('ann', "{tc_open_ann: Yes.}\n{con_ann: Go. #moment:con_ann}\n")
    assert_equal [], run_check { |_, _, tc| tc['openers'] = {} }
  end

  # ---- con and rapport (§12) --------------------------------------------------------------------------------------

  test 'con settings' do
    assert_issue(/influence\.con is \{/) { |j| influence(j)['con'] = [] }
    assert_issue(/con\.level is a whole number of 1 or more/) { |j| influence(j)['con'] = { 'level' => 0 } }
    assert_issue(/con\.roles is a list/) { |j| influence(j)['con'] = { 'roles' => 'local' } }
    assert_issue(/'spy', not a role/) { |j| influence(j)['con'] = { 'roles' => ['spy'] } }
  end

  test 'con and rapport events' do
    con = ->(j) { influence(j)['events']['ann'][1] }
    rapport = ->(j) { influence(j)['events']['bo'][1] }
    assert_issue(/'cy' has neither/, level: '⚠️') { |j| influence(j)['events']['cy'].pop }
    assert_issue(/rapport event 'rap_bo' needs "posts"/) { |j| rapport.call(j).delete('posts') }
    assert_issue(/'gone' is not the "fact" of a post on bo's/) { |j| rapport.call(j)['posts'] = ['gone'] }
    assert_issue(/'p_cy' is not the "fact" of a post on bo's/) { |j| rapport.call(j)['posts'] = ['p_cy'] }
    assert_issue(/con event 'con_ann' waits for a fact/) { |j| con.call(j)['when'] = { 'fact' => 'f1' } }
    assert_issue(/rapport event 'rap_bo' waits for a fact/) { |j| rapport.call(j)['when'] = { 'fact' => 'f1' } }

    ink('ann', "{con_ann: Trust me.}\n")
    assert_issue(/no ink sends #moment:con_ann/, level: '⚠️')
    ink('ann', "VAR con_ann = false\nTrust me. #moment:con_ann\n")
    assert_issue(/no ink reads con_ann/, level: '⚠️')
  end

  # ---- the older checks -------------------------------------------------------------------------------------------

  test 'the older checks: one step and a global step need influence' do
    quests = { 'ann' => { 'steps' => [{ 'kind' => 'global', 'id' => 'g' }] } }
    json = { 'social' => { 'deduction' => { 'quests' => quests } } }
    messages = DED.dl62(data(json)).join("\n")
    assert_match(/"global" step, which needs topicClues\.influence/, messages)
    assert_match(/quest 'ann' has one step/, messages)
    assert_equal [], DED.dl62(data(clean))
  end

  test 'the older checks: a kind favour is no route to a cell, and its reward may hand over an item' do
    d = data(clean)
    assert_equal ['object'], d.routes_of('f1').map { |r| r['via'] }
    assert DED.favour_reward?(d, 'favours.ann.reward')
    assert_not DED.favour_reward?(d, 'favours.ann.onBackfire')
    names = DED.server_owned_names(clean).first
    assert_includes names, 'inf_cy'
    assert_includes names, 'fav_ann_done'
    assert_not_includes names, 'deduction_favour_ann_wants'
  end

  test 'the older checks: a favour reward may really give an item; a stake list still may not' do
    gift = [{ 'type' => 'give_item', 'item' => { 'type' => 'torch', 'name' => 'Torch' } }]
    d = data(clean)
    assert_no_match(/give_item/, DED.dl14_list(d, 'favours.ann.reward', gift).join)
    assert_match(/holds give_item/, DED.dl14_list(d, 'stakes.onWrong', gift).join)
  end

  test 'the older checks: #quest_ask sets pq_<s>_taken with influence, and not without' do
    json = clean
    json['globalVariables'] = { 'pq_ann_taken' => false }
    quests = { 'ann' => { 'relic' => true } }
    ink('ann', "Well? #quest_ask\n")
    assert_equal [], DED.quest_taken(data(json), quests)
    assert_match(/does not set pq_ann_taken/, DED.quest_taken(data(json), { 'ann' => {} }).join)
    json['social']['deduction']['topicClues'].delete('influence')
    assert_match(/does not set pq_ann_taken/, DED.quest_taken(data(json), quests).join)
  end

  test 'a quest for somebody who is not a suspect, with no kind, is left to the older rules' do
    issues = run_check do |_, ded|
      ded['quests']['steward'] = { 'title' => 'The keys', 'want' => 'Bring them back.', 'item' => 'keys' }
    end
    # the clean case already has a "favour" task with no suspect, the one such a quest takes
    assert_empty issues.grep(/steward|INF4|INF6/)
  end

  test 'a "kind": "quest" entry for somebody who is not a suspect is an error, and asks for no quest task' do
    issues = run_check { |_, ded| ded['quests']['steward'] = quest('steward') }
    assert_equal 1, issues.grep(/steward/).size, issues.join("\n")
    assert_match(/INF4: quests 'steward' is not a suspect/, issues.grep(/steward/).first)
  end

  # ann's moment waits for a plain fact that her own ink grants
  def waits_for_plain_fact
    ink('ann', "Yes. #grant_fact:p1\n{con_ann: Go on. #moment:con_ann}\n")
    run_check do |json, ded, tc|
      json['social']['intelFacts']['p1'] = { 'label' => 'A plain fact' }
      ded['topicClues']['influence']['events']['ann'][0]['when'] = { 'fact' => 'p1' }
      yield json, tc if block_given?
    end.grep(/'p1'/)
  end

  test 'an event waiting for a plain fact that only talk gives is an error unless it is an opener or story mark' do
    assert_match(/INF3: event 'warm_ann' waits for fact 'p1', which the player can never earn/, waits_for_plain_fact.join)
  end

  test 'a listed plain fact, or one with a source the server always counts, can be waited for' do
    assert_empty(waits_for_plain_fact { |_, tc| tc['openers'] = { 'ann' => ['p1'] } })
    assert_empty(waits_for_plain_fact { |_, tc| tc['storyMarks'] = { 'ann' => 'p1' } })
    assert_empty(waits_for_plain_fact { |json, _| json['rooms']['hall']['objects'] = [{ 'revealsFacts' => ['p1'] }] })
    assert_empty(waits_for_plain_fact do |json, _|
      json['rooms']['hall']['objects'] = [{ 'flagRewards' => [{ 'type' => 'grant_fact', 'fact' => 'p1' }] }]
    end)
  end

  test '#quest_ask on a quest that is not a keepsake quest is an error' do
    ink('ann', "Well? #quest_ask\n{con_ann: Go on. #moment:con_ann}\n")
    assert_issue(/INF7: ann\.ink:1 #quest_ask is only for a keepsake.*pq_ann_taken/)
    ink('bo', "Ask Ann. #quest_ask:ann\n{rap_bo: Go on. #moment:rap_bo}\n")
    assert_issue(/INF7: bo\.ink:1 #quest_ask.*'ann'/)
  end

  test '#quest_ask on a keepsake quest, or a quest set by its variable, is not flagged' do
    ink('ann', "Well? #quest_ask\n")
    issues = run_check { |_, ded| ded['quests']['ann']['relic'] = true }
    assert_empty issues.grep(/#quest_ask/)
    ink('ann', "Well? #set_global:pq_ann_taken:true\n")
    assert_empty run_check.grep(/#quest_ask/)
  end

  # ---- old cases, unchanged ---------------------------------------------------------------------------------------

  test 'an old evidence case is untouched' do
    json = clean
    ded = json['social']['deduction']
    ded['topicClues'] = { 'askCost' => 1 }
    ded['favours'] = { 'ann' => { 'unlockFact' => 'f1', 'room' => 'hall' } }
    ded.delete('quests')
    d = data(json)
    assert_equal [], INF.check(d)
    assert_equal %w[object favour], d.routes_of('f1').map { |r| r['via'] }
    names = DED.server_owned_names(json).first
    assert_includes names, 'deduction_favour_ann'
    assert_not_includes names, 'inf_ann'
    assert_not DED.favour_reward?(d, 'favours.ann.reward')
  end

  def relic_case
    ink('ann', "VAR pq_ann_wants = \"\"\nWell? #quest_ask\n{ pq_ann_wants == \"i1\": The bell. }\n")
    {
      'startRoom' => 'hall',
      'rooms' => { 'hall' => { 'npcs' => [{ 'id' => 'ann', 'storyPath' => 'ann.ink' }],
                               'objects' => [{ 'id' => 'bell', 'type' => 'relic_bell', 'takeable' => true }] } },
      'social' => {
        'intelFacts' => { 'tc_ann_interests_1' => { 'deduction' => { 'suspect' => 'ann', 'topic' => 'interests',
                                                                     'routes' => [{ 'via' => 'favour', 'id' => 'ann' }] } } },
        'deduction' => {
          'suspects' => ['ann'], 'clues' => { 'i1' => { 'slot' => 'interests' } },
          'topicClues' => { 'relics' => { 'i1' => { 'name' => 'The bell', 'items' => ['bell'] } }, 'relicIndex' => 1 },
          'quests' => { 'ann' => { 'relic' => true } }
        }
      }
    }
  end

  def relic_issues(json)
    ValidateSocial::Relics.check(Ctx.new(json, {}, @dir, nil, Set.new, []))
  end

  test 'an old relic quest is untouched' do
    assert_equal [], relic_issues(relic_case).grep(/❌/) # placement warnings only
  end

  test 'a keepsake favour takes the relic rules, with its own tag and variable, and no clue route' do
    json = relic_case
    ded = json['social']['deduction']
    ded['topicClues']['influence'] = {}
    ded['quests'] = {}
    ded['favours'] = { 'ann' => { 'kind' => 'favour', 'relic' => true } }
    json['social']['intelFacts']['tc_ann_interests_1']['deduction']['routes'] = [{ 'via' => 'object', 'id' => 'bell' }]
    missing = relic_issues(json).join("\n")
    assert_match(/no #favour_ask tag/, missing)
    assert_match(/VAR fav_ann_wants/, missing)

    ink('ann', "VAR fav_ann_wants = \"\"\nWell? #favour_ask\n{ fav_ann_wants == \"i1\": The bell. }\n")
    assert_equal [], relic_issues(json).grep(/❌/) # placement warnings only
  end
end
