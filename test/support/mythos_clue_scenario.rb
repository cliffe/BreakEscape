# frozen_string_literal: true

require_relative 'deduction_case_scenario'

# The Mythos clue fixture (tmp/handover/hack1/HEARSAY_CONTRACT.md): DeductionCaseScenario plus one person whose
# profile on an osint site holds two case-cell posts and a plain post, a workstation in the lobby and one in the
# locked office, a laptop with an osint-browser app that the player holds, one left in the office, and
# networkView.assistant.people on. Every clue of a slot has a label of the same length, so a right and a wrong
# answer have the same byte count. The profile's person is the cells' suspect, as on a people feed.
#
# topic_scenario: the relic topic case (TopicCluesTest#relic_data, the pendant hidden in belongings) with a people
# feed: FEED_PEOPLE each have a post on their own second belongings cell, with a postTexts text for every belongings
# clue (the pendant's too, which the dealer and the draw must both ignore). The camera stills read belongings 0, so the
# pendant can only land in the one suspect without a feed.
module MythosClueScenario
  PERSON = 'ded_b'
  TOPIC_SUSPECTS = %w[s1 s2 s3 s4 s5].freeze
  FEED_PEOPLE = %w[s1 s2 s3 s4].freeze
  POSTS = { 'c_b_feed1' => 'bea_post_1', 'c_b_feed2' => 'bea_post_2' }.freeze
  PLAIN_POST = 'bea_post_plain'

  module_function

  def osint_app(id, site)
    { 'id' => id, 'type' => 'notes', 'name' => 'OSINT', 'laptopApp' => { 'kind' => 'osint-browser' },
      'minigameData' => { 'siteIds' => [site] } }
  end

  def laptop(id, apps)
    { 'type' => 'laptop', 'id' => id, 'name' => 'Laptop', 'laptopDesktop' => true, 'takeable' => true, 'contents' => apps }
  end

  def feed_cell(clue, extra_route = {})
    DeductionCaseScenario.cell('ded_b', clue, [{ 'via' => 'osint' }.merge(extra_route)]).tap do |c|
      c['deduction']['clue'] = clue
    end
  end

  def scenario(people: true)
    data = DeductionCaseScenario.scenario
    clues = data['social']['deduction']['clues']
    { 'clue_motive' => 'motive', 'clue_feed_a' => 'motive', 'clue_motive_x' => 'motive', 'clue_motive_y' => 'motive' }
      .each_with_index { |(id, slot), i| clues[id] = { 'slot' => slot, 'label' => "had motive #{i}", 'count' => 1 } }
    { 'clue_means' => 'means', 'clue_means_f' => 'means', 'clue_means_x' => 'means' }
      .each_with_index { |(id, slot), i| clues[id] = { 'slot' => slot, 'label' => "had means #{i}", 'count' => 1 } }
    facts = data['social']['intelFacts']
    facts['c_b_feed1'] = feed_cell('clue_feed_a')
    facts['c_b_feed2'] = feed_cell('clue_means_f', 'closedBy' => 'feed_gone')
    data['social']['people'] = [{ 'id' => PERSON, 'name' => 'Bea Lane', 'forms' => { 'full' => 'Bea Lane' } }]
    data['social']['osint'] = { 'sites' => [
      { 'id' => 'club', 'type' => 'social', 'name' => 'Club', 'profiles' => [
        { 'id' => 'prof_bea', 'person' => PERSON, 'name' => 'Bea Lane', 'posts' => [
          { 'id' => POSTS['c_b_feed1'], 'text' => 'Post one words.', 'fact' => 'c_b_feed1' },
          { 'id' => POSTS['c_b_feed2'], 'text' => 'Post two words.', 'fact' => 'c_b_feed2' },
          { 'id' => PLAIN_POST, 'text' => 'Plain post words.' }
        ] }
      ] },
      { 'id' => 'other', 'type' => 'social', 'name' => 'Other', 'profiles' => [] }
    ] }
    data['networkView'] = { 'assistant' => { 'people' => people } }
    data['rooms']['lobby']['objects'] << { 'id' => 'ws', 'type' => 'osint-workstation', 'name' => 'PC',
                                           'minigameData' => { 'siteIds' => ['club'] } }
    data['rooms']['lobby']['objects'] << { 'id' => 'ws_other', 'type' => 'osint-workstation', 'name' => 'Other PC',
                                           'minigameData' => { 'siteIds' => ['other'] } }
    data['rooms']['office']['objects'] << { 'id' => 'ws_far', 'type' => 'osint-workstation', 'name' => 'Far PC' }
    data['rooms']['office']['objects'] << laptop('desk_laptop', [osint_app('desk_osint', 'club')])
    data['startItemsInInventory'] = [laptop('my_laptop', [osint_app('my_osint', 'club')])]
    data
  end

  def topic_post(suspect)
    "#{suspect}_feed"
  end

  def topic_cell(suspect)
    "tc_#{suspect}_belongings_1"
  end

  def topic_post_text(clue)
    "Out again today with the #{clue}."
  end

  # `relic` is TopicCluesTest.new(...).relic_data, made an early-catch case: quests, accusation, early catch and doom.
  # No osint feed. people: false leaves Mythos off.
  def topic_case(relic, people: true)
    ded = relic['social']['deduction']
    tc = ded['topicClues']
    tc['cultists'] = { 'min' => 2, 'max' => 2 }
    opening = tc['opening']['cell']
    ded['quests'] = TOPIC_SUSPECTS.to_h do |s|
      [s, { 'title' => "Errand for #{s}", 'want' => "#{s} wants a thing.", 'unlockFact' => opening,
            'steps' => [{ 'kind' => 'cell', 'id' => opening }] * 2, 'reward' => [], 'onReveal' => [] }]
    end
    ded['accusation'] = { 'minFightMs' => 0, 'grades' => [{ 'id' => 'clean', 'max' => 0 }, { 'id' => 'rough', 'max' => 9 }] }
    tc['earlyCatch'] = { 'doomSource' => 'caught' }
    sc = ::DeductionCaseScenario.scenario.merge('social' => relic['social'], 'logSources' => relic['logSources'])
    sc['doom'] = { 'label' => 'The Tide', 'max' => 100, 'start' => 50, 'style' => 'tide',
                   'sources' => { 'caught' => { 'amount' => -10, 'reason' => 'Stopped early', 'repeat' => 3 } },
                   'thresholds' => [] }
    sc['globalVariables'] = { 'doom_level' => 50 }
    sc['networkView'] = { 'assistant' => { 'people' => true } } if people
    sc
  end

  # topic_case plus the people feed.
  def topic_scenario(relic, people: true)
    add_topic_feed!(topic_case(relic, people: people))
  end

  def add_topic_feed!(sc)
    social = sc['social']
    belongings = social['deduction']['clues'].select { |_, c| c['slot'] == 'belongings' }.keys
    social['people'] = TOPIC_SUSPECTS.map { |s| { 'id' => s, 'name' => "Person #{s.upcase}" } }
    social['osint'] = { 'sites' => [
      { 'id' => 'club', 'type' => 'social', 'name' => 'Club', 'profiles' => FEED_PEOPLE.map do |s|
        { 'id' => "prof_#{s}", 'person' => s, 'name' => "Person #{s.upcase}",
          'posts' => [{ 'id' => topic_post(s), 'kind' => 'post', 'text' => '', 'fact' => topic_cell(s) }] }
      end }
    ] }
    FEED_PEOPLE.each do |s|
      social['intelFacts'][topic_cell(s)]['deduction']['routes'] << { 'via' => 'osint', 'place' => 'The club feed' }
    end
    social['deduction']['topicClues']['postTexts'] = FEED_PEOPLE.to_h do |s|
      [topic_post(s), { 'texts' => belongings.to_h { |c| [c, topic_post_text(c)] } }]
    end
    sc['rooms']['lobby']['objects'] << { 'id' => 'ws', 'type' => 'osint-workstation', 'name' => 'PC',
                                         'minigameData' => { 'siteIds' => ['club'] } }
    sc
  end

  def held_laptop
    laptop('my_laptop', [osint_app('my_osint', 'club')])
  end

  def create(mission, player, state: {}, people: true, inventory: [held_laptop])
    BreakEscape::Game.create!(mission: mission, player: player, scenario_data: scenario(people: people),
                              player_state: DeductionCaseScenario.player_state({ 'inventory' => inventory }.merge(state)))
  end

  # A stand-in for MythosClues.rng: rand -> `float`, rand(n) -> `index` (clamped to n - 1).
  class FixedRng
    def initialize(float, index = 0)
      @float = float
      @index = index
    end

    def rand(n = nil)
      n ? [@index, n - 1].min : @float
    end
  end

  RIGHT = FixedRng.new(0.0)
  WRONG = FixedRng.new(0.99, 1) # the second wrong clue: the same id length as the right one
end
