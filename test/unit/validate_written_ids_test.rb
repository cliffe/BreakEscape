# frozen_string_literal: true

require 'test_helper'
require 'json'
require 'tmpdir'
require_relative '../../scripts/validate_network_ops'

# `realism` links give written advisory ids: a service has them on all its findings or on none.
class ValidateWrittenIdsTest < ActiveSupport::TestCase
  def warnings(weakness, decoy)
    out = []
    host = { 'services' => [{ 'name' => 'web', 'weaknesses' => [weakness], 'decoys' => [decoy] }] }
    network_ops_check_written_ids('host', host, ->(m) { out << m })
    out
  end

  test 'a link on one finding of a service and not the other warns' do
    assert_equal 1, warnings({ 'realism' => 'a' }, {}).length
  end

  test 'a link on all or none is quiet' do
    assert_empty warnings({ 'realism' => 'a' }, { 'realism' => 'b' })
    assert_empty warnings({}, {})
  end
end

# The game makes advisory numbers itself: an id typed among a linked entry's or a served card's words is warned
# about. An id written in the scenario is validate_realism_skin.rb's error, and gets no second message. Ids here
# are made up.
class ValidateTypedIdsTest < ActiveSupport::TestCase
  ID = 'CVE-0000-12345'

  def warnings(finding, cli: nil, kind: 'weaknesses')
    out = []
    host = { 'services' => [{ 'name' => 'web', kind => [finding] }] }
    Dir.mktmpdir do |dir|
      File.write(File.join(dir, 'entries.json'), JSON.generate('entries' => { 'typed_entry' => cli })) if cli
      BreakEscape::RealismCatalog.with_folder(dir) do
        network_ops_check_typed_ids("host 'box'", host, ->(m) { out << m })
      end
    end
    out
  end

  def linked(cli, kind: 'weaknesses')
    warnings({ 'id' => 'w_one', 'realism' => 'typed_entry' }, cli: cli, kind: kind)
  end

  def card_warnings(served, written: {}, has_services: true)
    out = []
    network_ops_check_card_typed_ids({ 'card' => served }, { 'card' => written }, has_services, ->(m) { out << m })
    out
  end

  test 'each cli field of a linked entry warns once, naming machine, finding and field' do
    %w[title module script].each do |field|
      out = linked({ field => "x #{ID}" }, kind: 'decoys')
      assert_equal 1, out.length, field
      ["host 'box'", "finding 'w_one'", "`cli.#{field}`", 'the game makes the number itself'].each { |s| assert_includes out[0], s }
    end
    out = linked({ 'output' => ['clean', ID, ID] })
    assert_equal 1, out.length
    assert_includes out[0], '`cli.output`'
  end

  test 'any case and underscores match' do
    ['cve-0000-12345', 'Cve_0000_12345', 'x_cve_0000_1'].each do |id|
      assert_equal 1, linked({ 'title' => id }).length, id
    end
  end

  test 'cli.advisories is quiet' do
    assert_empty linked({ 'title' => 'Out of date', 'advisories' => [ID] })
  end

  test 'card words from the attack catalog warn and other fields do not' do
    out = card_warnings({ 'name' => ID, 'summary' => ID.downcase, 'sentence' => ID, 'defence' => ID, 'picture' => ID })
    assert_equal 4, out.length
    assert(out.all? { |m| m.include?("entry 'card'") })
  end

  test 'a place that has the skin error gets no second message' do
    finding = { 'id' => 'w_one', 'summary' => ID, 'unconfirmed' => ID, 'falseBecause' => ID, 'cli' => { 'title' => ID } }
    assert_empty warnings(finding)
    assert_empty card_warnings({ 'name' => ID, 'summary' => ID }, written: { 'name' => ID, 'summary' => ID })
  end

  test 'a card in a scenario with no services, which the skin error never reads, warns' do
    assert_equal 1, card_warnings({ 'name' => ID }, written: { 'name' => ID }, has_services: false).length
  end

  test 'odd types do not crash' do
    assert_empty warnings({ 'realism' => 9 })
    assert_empty warnings({ 'realism' => 'no_such_entry' })
    assert_empty linked({ 'title' => nil, 'output' => [3, nil, {}] })
    assert_empty card_warnings({ 'name' => 7, 'summary' => [ID] })
    out = []
    host = { 'services' => ['x', { 'weaknesses' => 'y', 'decoys' => [1] }] }
    network_ops_check_typed_ids('h', host, ->(m) { out << m })
    assert_empty out
  end
end
