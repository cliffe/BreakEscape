require 'test_helper'

# Every engine page names its language, so screen readers don't guess (backlog line 73).
class PageLangTest < ActiveSupport::TestCase
  ROOT = File.expand_path('../..', __dir__)

  test 'every engine page sets lang on its html element' do
    pages = Dir.glob(File.join(ROOT, 'app/views/**/*.html.erb'))
    with_html = pages.select { |p| File.read(p) =~ /<html[\s>]/ }
    assert with_html.size >= 4, 'found the engine pages'
    with_html.each do |p|
      tag = File.read(p)[/<html\b[^>]*>/m]
      assert_match(/\blang="en-GB"/, tag, "#{p.delete_prefix("#{ROOT}/")}: #{tag}")
    end
  end
end
