# frozen_string_literal: true

require_relative 'deduction_case_scenario'

# The Mythos clue fixture (tmp/handover/hack1/HEARSAY_CONTRACT.md): DeductionCaseScenario plus one person whose
# profile on an osint site holds two case-cell posts and a plain post, a workstation in the lobby and one in the
# locked office, a laptop with an osint-browser app that the player holds, one left in the office, and
# networkView.assistant.people on. Every clue of a slot has a label of the same length, so a right and a wrong
# answer have the same byte count.
module MythosClueScenario
  PERSON = 'p_bea'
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
