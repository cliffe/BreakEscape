# frozen_string_literal: true

require_relative 'pq_deal_scan'

# The hearsay-stance tests' case: scenarios/test_pq_deal, changed in memory only. Each of its six dealt hearsay cards
# gains a `saysGlobal` (the ink VAR the stance is sent as), a `said` for each side and, where it has none, an intel fact; its three members get a story
# from test/fixtures/hearsay_stance that holds their own two cards' #grant_fact tags; one of them stands in the locked
# archive, so a source NPC sits in a room not opened. The handler keeps its real story and says no card.
module HearsayStanceScenario
  START = 'pq_hall'
  FAR_ROOM = 'pq_archive'
  SOURCES = {
    'ded_pq_vale' => 'vale',
    'ded_pq_ross' => 'ross',
    'ded_pq_nkem' => 'nkem'
  }.freeze
  FAR_NPC = 'ded_pq_nkem'

  def self.scenario
    data = PqDealScan.scenario
    data['social']['deduction']['roleSets']['hearsay'].each do |card|
      card['saysGlobal'] = "hs_says_#{card['id']}"
      card['said'] = { 'mark' => "Said yes (#{card['id']})", 'clean' => "Said no (#{card['id']})" }
      data['social']['intelFacts'][card['id']] ||= intel_fact(card)
    end

    hall = data.dig('rooms', START, 'npcs')
    hall.each { |n| n['storyPath'] = "test/fixtures/hearsay_stance/#{SOURCES[n['id']]}.json" if SOURCES.key?(n['id']) }
    far = hall.find { |n| n['id'] == FAR_NPC }
    hall.delete(far)
    (data['rooms'][FAR_ROOM]['npcs'] ||= []) << far
    data
  end

  # The mission authors an intel fact for one card only; the others get the same shape. The deal rewrites it.
  def self.intel_fact(card)
    subject, slot = card['dealFrom'].values_at('subject', 'slot')
    { 'text' => "Undealt (#{card['id']})", 'label' => "Undealt (#{card['id']})", 'subject' => subject,
      'source' => 'ded_pq_handler', 'hearsay' => { 'suspect' => subject, 'slot' => slot, 'source' => 'ded_pq_handler' } }
  end
end
