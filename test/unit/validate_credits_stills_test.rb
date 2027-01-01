# frozen_string_literal: true

require 'test_helper'
require 'tmpdir'
require_relative '../../scripts/validate_scenario'

# creditsStills: 1 to 6 PNGs of 480x270 under public/break_escape/assets, over the eldritch credits.
class ValidateCreditsStillsTest < ActiveSupport::TestCase
  def png(width, height)
    "\x89PNG\r\n\x1A\n".b + [13].pack('N') + 'IHDR'.b + [width, height].pack('NN')
  end

  def issues(list, theme: 'eldritch')
    Dir.mktmpdir do |root|
      dir = File.join(root, 'public/break_escape/assets/credits')
      FileUtils.mkdir_p(dir)
      File.binwrite(File.join(dir, 'good.png'), png(480, 270))
      File.binwrite(File.join(dir, 'big.png'), png(960, 540))
      check_credits_stills({ 'creditsTheme' => theme, 'creditsStills' => list }, root)
    end
  end

  test 'no list and a good list are clean' do
    assert_empty check_credits_stills({})
    assert_empty issues(['credits/good.png'])
    assert_empty issues(['credits/good.png'] * 6)
  end

  test 'missing file, wrong size and too many' do
    assert_match(/was not found/, issues(['credits/none.png']).join)
    assert_match(/wrong size \(960x540\)/, issues(['credits/big.png']).join)
    assert_match(/too many pictures \(7\)/, issues(['credits/good.png'] * 7).join)
  end

  test 'not a list, or empty' do
    [[], 'credits/good.png', nil].each { |v| assert_match(/must be a list/, issues(v).join) }
  end

  test 'unsafe names' do
    ['../good.png', '/etc/x.png', 'http://e.example/x.png', '<b>.png', 'x.jpg', 'a\\b.png', '%2e%2e/x.png', 7].each do |name|
      assert_match(/not a safe file name/, issues([name]).join, name.inspect)
    end
  end

  test 'another theme is warned' do
    assert_match(/WARNING.*eldritch/, issues(['credits/good.png'], theme: 'cyber').join)
  end
end
