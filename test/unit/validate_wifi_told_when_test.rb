# frozen_string_literal: true

require 'test_helper'
require 'tmpdir'
require_relative '../../scripts/validate_scenario'

# Found Wi-Fi keys: networks.<id>.wifi.toldWhen must name a declared global, starting false, that
# the scenario can set (an action, a #set_global tag or an ink assignment).
class ValidateWifiToldWhenTest < ActiveSupport::TestCase
  def data
    { 'globalVariables' => { 'told' => false, 'starts_true' => true, 'unset' => false },
      'rooms' => { 'r' => { 'objects' => [{ 'onRead' => { 'setVariable' => { 'told' => true, 'starts_true' => true } } }] } } }
  end

  def issues(wifi, scenario_dir = nil, scenario = data)
    wifi_told_when_issues(scenario, scenario_dir, 'n', { 'ssid' => 'S', 'psk' => 'Key-12345' }.merge(wifi))
  end

  test 'no toldWhen, no issue' do
    assert_empty issues({})
  end

  test 'a declared global set by an action is fine' do
    assert_empty issues('toldWhen' => 'told', 'toldBy' => 'Priya')
  end

  test 'undeclared, badly named, never set and starting true are flagged' do
    assert_equal [:err], issues('toldWhen' => 'nope').map(&:first)
    assert_equal [:err], issues('toldWhen' => 'two words').map(&:first)
    assert_match(/never set/, issues('toldWhen' => 'unset').sole.last)
    assert_match(/starts true/, issues('toldWhen' => 'starts_true').sole.last)
  end

  test 'a set_global action or an ink tag counts as a writer' do
    action = data.merge('rooms' => { 'r' => { 'objects' => [{ 'do' => [{ 'type' => 'set_global', 'key' => 'unset', 'value' => true }] }] } })
    assert_empty issues({ 'toldWhen' => 'unset' }, nil, action)
    Dir.mktmpdir do |dir|
      FileUtils.mkdir_p(File.join(dir, 'ink'))
      File.write(File.join(dir, 'ink', 'priya.ink'), "Key is on the card. #set_global:unset:true\n")
      assert_empty issues({ 'toldWhen' => 'unset' }, dir)
    end
  end

  test 'toldBy without toldWhen is a warning' do
    assert_equal [:warn], wifi_told_when_issues(data, nil, 'n', { 'ssid' => 'S', 'toldBy' => 'Priya' }).map(&:first)
  end
end
