# frozen_string_literal: true

require_relative 'mythos_clue_scenario'

# The Mythos mail fixture (tmp/handover/hack1/ACCOUNTS_CONTRACT.md): MythosClueScenario plus a mail client.
#
# Machines side: `bea_pc`, a lobby sign-in PC with a mail terminal inside listing the given account bea_work (mailbox
# `bea`, Bea Lane's), and `plain_pc`, a sign-in PC with no mail device and `mythosReads: 'bea'`. SESSION holds both.
# People side: found accounts on a lobby mail terminal (cal_found), one in the locked office (dee_found), one in a
# locked safe (eve_found) and one in a mail app on the held laptop (fay_found, which has no person).
# Cells: c_b_mail1 (motive) and c_b_mail2 (means) have a mail route, and c_b_feed1 gains one, so a feed and a mail
# can name the same cell. Each right clue id and label is as long as the wrong one the WRONG draw picks.
module MythosReadsScenario
  HOST = 'bea_pc'
  BOX_PC = 'plain_pc'
  NPC = 'bea_npc'
  SESSION = { HOST => { 'id' => NPC, 'via' => 'password' }, BOX_PC => { 'id' => NPC, 'via' => 'password' } }.freeze
  FOUND = %w[cal dee eve fay].freeze
  MAIL1 = 'c_b_mail1'
  MAIL2 = 'c_b_mail2'

  module_function

  def message(id, box, grants = [], extra = {})
    highlights = grants.each_with_index.map { |cell, i| { 'id' => "#{id}_h#{i}", 'text' => 'words', 'grants' => cell } }
    { 'id' => id, 'mailbox' => box, 'subject' => "Subject of #{id}", 'body' => "Private words of #{id}.",
      'unread' => true, 'highlights' => highlights }.merge(extra)
  end

  def messages
    [
      message('m_bea_sent', 'bea', [MAIL1], 'folder' => 'sent'),
      message('m_bea_clue', 'bea', [MAIL1]),
      message('m_bea_plain', 'bea'),
      message('m_bea_seen', 'bea', [MAIL1]).except('unread'),
      message('m_bea_later', 'bea', [MAIL2], 'deliverAt' => { 'global' => 'later_mail' }),
      message('m_bea_two', 'bea', [MAIL1, MAIL2]),
      message('m_bea_feed', 'bea', ['c_b_feed1']),
      message('m_cal_clue', 'cal', [MAIL1]),
      message('m_cal_plain', 'cal'),
      message('m_dee', 'dee'),
      message('m_eve', 'eve'),
      message('m_fay', 'fay', [MAIL2])
    ]
  end

  def terminal(id, accounts)
    { 'type' => 'mail_terminal', 'id' => id, 'name' => 'Mail', 'minigameData' => { 'accountIds' => accounts } }
  end

  def pc(id, extra = {})
    { 'type' => 'pc', 'id' => id, 'name' => 'Desk PC', 'lockType' => 'login' }.merge(extra)
  end

  def mail_app
    { 'id' => 'my_mail', 'type' => 'notes', 'name' => 'Mail', 'laptopApp' => { 'kind' => 'mail' },
      'minigameData' => { 'accountIds' => ['fay_found'] } }
  end

  def held_laptop
    MythosClueScenario.laptop('my_laptop', [MythosClueScenario.osint_app('my_osint', 'club'), mail_app])
  end

  def scenario(people: true)
    data = MythosClueScenario.scenario(people: people)
    add_cells!(data['social'])
    data['social']['people'] << { 'id' => 'p_cal', 'name' => 'Cal Moss' }
    data['social']['mailClient'] = mail_client
    data['globalVariables'] = { 'later_mail' => false }.merge(FOUND.to_h { |n| ["acct_#{n}", true] })
    add_rooms!(data['rooms'])
    data['startItemsInInventory'] = [held_laptop]
    data
  end

  def add_cells!(social)
    clues = social['deduction']['clues']
    clues['clue_mailed_a'] = { 'slot' => 'motive', 'label' => 'had motive 9', 'count' => 1 }
    clues['clue_mailm_a'] = { 'slot' => 'means', 'label' => 'had means 9', 'count' => 1 }
    facts = social['intelFacts']
    facts[MAIL1] = DeductionCaseScenario.cell('ded_b', 'mailed_a', [{ 'via' => 'mail' }])
    facts[MAIL2] = DeductionCaseScenario.cell('ded_b', 'mailm_a', [{ 'via' => 'mail' }])
    facts['c_b_feed1']['deduction']['routes'] << { 'via' => 'mail' }
  end

  def mail_client
    found = FOUND.map do |n|
      { 'id' => "#{n}_found", 'address' => "#{n}@x.example", 'kind' => 'found', 'unlockedBy' => "acct_#{n}", 'mailbox' => n }
    end
    found[0]['person'] = 'p_cal'
    found[3]['displayName'] = 'Fay at Work'
    bea = { 'id' => 'bea_work', 'address' => 'bea@x.example', 'kind' => 'given', 'mailbox' => 'bea', 'person' => 'ded_b' }
    { 'accounts' => [bea] + found, 'mailboxes' => (['bea'] + FOUND).map { |id| { 'id' => id } }, 'seededMessages' => messages }
  end

  def add_rooms!(rooms)
    lobby = rooms['lobby']
    lobby['npcs'] << { 'id' => NPC, 'displayName' => 'Bea', 'npcType' => 'person',
                       'creds' => { 'username' => 'bea', 'password' => 'x-fixture' } }
    lobby['objects'] << pc(HOST, 'contents' => [terminal('bea_mail', ['bea_work'])])
    lobby['objects'] << pc(BOX_PC, 'mythosReads' => 'bea')
    lobby['objects'] << terminal('lobby_mail', ['cal_found'])
    lobby['objects'] << { 'id' => 'mail_safe', 'type' => 'safe', 'name' => 'Safe', 'locked' => true, 'lockType' => 'key',
                          'contents' => [terminal('boxed_mail', ['eve_found'])] }
    rooms['office']['objects'] << terminal('far_mail', ['dee_found'])
  end

  def create(mission, player, state: {}, scenario: self.scenario)
    BreakEscape::Game.create!(mission: mission, player: player, scenario_data: scenario,
                              player_state: DeductionCaseScenario.player_state(
                                { 'inventory' => [held_laptop], 'sessions' => SESSION.deep_dup }.merge(state)
                              ))
  end
end
