require 'test_helper'
require_relative '../../scripts/validate_scenario'

# #set_global / #set_variable tags must parse the way chat-helpers.js reads them, or they set nothing
# useful (m01 phone guides used #set_variable:name:true).
class ValidateInkSetTagsTest < ActiveSupport::TestCase
  def issues(*lines)
    check_ink_set_tags(lines.map { |l| "#{l}\n" }, 'x.ink')
  end

  test 'the handler forms are clean' do
    assert_empty issues('Hi. #set_global:met_kevin:true',
                        '#set_global:route:{route}',
                        '#set_variable:guide_requested=true',
                        '#set_variable:guide_requested',
                        '#set_variable:count = 3 #set_global:a:b',
                        '// #set_variable:old:true in a comment')
  end

  test 'set_variable with a colon value is an error' do
    out = issues('#set_variable:guide_requested:true')
    assert_equal 1, out.size
    assert_match(/ERROR.*line 1.*uses a colon/, out.first)
  end

  test 'set_global with = or extra parts is an error' do
    assert_match(/no ':value' part/, issues('#set_global:flag=true').first)
    assert_match(/more than one ':'/, issues('#set_global:a:b:c').first)
    assert_match(/empty value/, issues('#set_global:a:').first)
    assert_match(/no name or value/, issues('#set_global').first)
  end

  test 'every scenario ink file in the repo is clean' do
    root = File.expand_path('../..', __dir__)
    bad = Dir.glob(File.join(root, 'scenarios/**/*.ink')).flat_map do |f|
      check_ink_set_tags(File.readlines(f, encoding: 'UTF-8'), f.delete_prefix("#{root}/"))
    end
    assert_empty bad, bad.join("\n")
  end
end
