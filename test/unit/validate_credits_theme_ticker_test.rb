# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'
require_relative '../../scripts/validate_social'

# DL9(h): a strict or costly case's credits need a creditsOverlay.ticker without victory words, unless
# its credits theme shows no ticker ('cyber', and 'eldritch', whose credits roll over a night sea).
class ValidateCreditsThemeTickerTest < ActiveSupport::TestCase
  D = Struct.new(:json)
  TICKER_MSG = /DL9: the credits need a creditsOverlay\.ticker/

  def json(theme: nil, ticker: nil)
    j = { 'music' => { 'events' => [{ 'trigger' => 'mission_end', 'credits' => [{ 'text' => 'THE END' }],
                                      'headerText' => 'CASE CLOSED' }] } }
    j['creditsTheme'] = theme if theme
    j['creditsOverlay'] = { 'ticker' => ticker } if ticker
    j
  end

  def ticker_issues(**kw)
    ValidateSocial::Deduction.dl9_headers(D.new(json(**kw))).grep(TICKER_MSG)
  end

  test 'the campaign theme without a ticker is refused' do
    assert_equal 1, ticker_issues.size
    assert_equal 1, ticker_issues(theme: 'safetynet').size
  end

  test 'a ticker with victory words is refused' do
    assert_equal 1, ticker_issues(ticker: ['WELL PLAYED, AGENT']).size
  end

  test 'cyber and eldritch show no ticker, so need none' do
    assert_empty ticker_issues(theme: 'cyber')
    assert_empty ticker_issues(theme: 'eldritch')
    assert_empty ticker_issues(theme: 'eldritch', ticker: ['WELL PLAYED, AGENT'])
  end

  test 'an unknown theme still needs the ticker' do
    assert_equal 1, ticker_issues(theme: 'bogus').size
    assert_equal 1, ticker_issues(theme: 'Eldritch').size
  end

  test 'the message names both exempt themes' do
    assert_match(/creditsTheme 'cyber' or 'eldritch'/, ticker_issues.first)
  end
end
