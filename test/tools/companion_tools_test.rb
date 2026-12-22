require 'test_helper'
require 'tmpdir'
require 'fileutils'
require 'open3'
require 'minitest/mock'
require BreakEscape::Engine.root.join('tools/companion/claim').to_s
require BreakEscape::Engine.root.join('tools/companion/feedback_md').to_s

# Play companion tools: claim.rb (the owner token and the one claim link) and feedback_md.rb (items to
# FEEDBACK.md). Both run against a temporary root, never the checkout's own tmp/handover.
module BreakEscape
  class CompanionClaimToolTest < ActiveSupport::TestCase
    T = CompanionClaim

    setup { @root = Dir.mktmpdir('companion-claim') }
    teardown { FileUtils.remove_entry(@root) if File.directory?(@root) }

    def token_path
      File.join(@root, 'tmp/handover/companion/owner.token')
    end

    test 'prints the one link form and writes a private token that the server accepts' do
      status, out, err = T.run(%w[42], root: @root)
      assert_equal 0, status, err
      m = out.match(%r{\Ahttp://127\.0\.0\.1:3010/break_escape/games/42/companion/claim\?token=([A-Za-z0-9_-]+)\n\z})
      assert m, out
      token = m[1]
      assert_match BreakEscape::Companion::TOKEN_FORMAT, token
      assert_equal 0o600, File.stat(token_path).mode & 0o777
      assert_equal token, File.read(token_path).strip
      BreakEscape::Companion.stub(:root_base, Pathname.new(@root)) do
        assert_equal token, BreakEscape::Companion.owner_token
        assert BreakEscape::Companion.claim_valid?(token)
      end
      assert_empty err, 'nothing about the token on stderr'
    end

    test 'the token file is private even under a loose umask' do
      old = File.umask(0o000)
      T.run(%w[1], root: @root)
      assert_equal 0o600, File.stat(token_path).mode & 0o777
    ensure
      File.umask(old)
    end

    test 'reuses a valid token, --new replaces it, --port changes the link' do
      first = T.run(%w[5], root: @root)[1][/token=(.*)$/, 1]
      again = T.run(%w[5 --port 3002], root: @root)[1]
      assert_includes again, "http://127.0.0.1:3002/break_escape/games/5/companion/claim?token=#{first}"
      fresh = T.run(%w[5 --new], root: @root)[1][/token=(.*)$/, 1]
      assert_not_equal first, fresh
      assert_equal fresh, File.read(token_path).strip
    end

    test 'a token is reused for a day, then replaced' do
      assert_operator BreakEscape::Companion::TOKEN_MAX_AGE - CompanionClaim::REUSE_MAX_AGE, :>=, 6 * 24 * 60 * 60
      token_of = -> { CompanionClaim.run(['5'], root: @root)[1][/token=(\S+)/, 1] }
      first = token_of.call
      path = File.join(@root, 'tmp/handover/companion/owner.token')
      File.utime(Time.now, Time.now - CompanionClaim::REUSE_MAX_AGE + 60, path)
      assert token_of.call == first, 'a token under a day old was replaced'
      File.utime(Time.now, Time.now - CompanionClaim::REUSE_MAX_AGE - 60, path)
      assert_not token_of.call == first, 'a token over a day old was reused'
    end

    test 'bad arguments print usage and write nothing' do
      [[], %w[abc], %w[0], %w[012], %w[5 6], %w[5 --port 80], %w[5 --port x]].each do |argv|
        status, out, = T.run(argv, root: @root)
        assert_equal 2, status, argv.inspect
        assert_empty out
      end
      assert_not File.exist?(token_path)
    end

    test 'a symlinked token file or folder, or a readable token, is refused and left alone' do
      FileUtils.mkdir_p(File.dirname(token_path))
      target = File.join(@root, 'elsewhere')
      File.write(target, 'keep')
      File.symlink(target, token_path)
      [%w[1], %w[1 --new]].each do |argv|
        status, out, err = T.run(argv, root: @root)
        assert_equal 1, status
        assert_empty out
        assert_match(/refused/, err)
      end
      assert_equal 'keep', File.read(target)
      assert File.symlink?(token_path)

      File.delete(token_path)
      File.write(token_path, 'x' * 40)
      File.chmod(0o644, token_path)
      assert_equal 1, T.run(%w[1], root: @root)[0], 'world-readable token'

      root2 = Dir.mktmpdir('companion-claim2')
      FileUtils.mkdir_p(File.join(root2, 'tmp/handover'))
      File.symlink(Dir.mktmpdir('companion-out'), File.join(root2, 'tmp/handover/companion'))
      assert_equal 1, T.run(%w[1], root: root2)[0], 'symlinked folder'
    ensure
      FileUtils.remove_entry(root2) if root2
    end

    test 'the checkout ignores the token file' do
      out, st = Open3.capture2('git', '-C', BreakEscape::Engine.root.to_s, 'check-ignore', '-q',
                               'tmp/handover/companion/owner.token')
      assert st.success?, "owner.token must be gitignored #{out}"
    end
  end

  class CompanionFeedbackMdToolTest < ActiveSupport::TestCase
    T = CompanionFeedbackMd

    setup do
      @root = Dir.mktmpdir('companion-md')
      @dir = File.join(@root, 'tmp/handover/companion/sessions/9')
      FileUtils.mkdir_p(File.join(@dir, 'items'))
    end
    teardown { FileUtils.remove_entry(@root) if File.directory?(@root) }

    def item(n, data)
      File.write(File.join(@dir, "items/#{n}.json"), "#{JSON.generate({ 'n' => n }.merge(data))}\n")
    end

    test 'writes FEEDBACK.md with items in number order, where they were and their pictures' do
      File.write(File.join(@dir, 'meta.json'), JSON.generate('scenario' => 'test_play_companion', 'commit' => 'abc123',
                                                              'dirty' => true, 'started_at' => '2026-12-22T10:00:00Z'))
      item(2, 'kind' => 'idea', 'text' => 'second', 'driver' => 'owner', 'ctx' => { 'room' => 'office' })
      item(10, 'kind' => 'bug', 'text' => 'tenth', 'driver' => 'owner', 'picture' => 'items/10.png',
               'ctx' => { 'room' => 'lobby', 'position' => { 'x' => 10.4, 'y' => 20.6 },
                          'minigame' => { 'id' => 'notes', 'title' => 'Sticky note' } })
      item(1, 'kind' => 'looks_wrong', 'text' => 'first', 'driver' => 'owner')
      status, out, err = T.run(%w[9], root: @root)
      assert_equal 0, status, err
      assert_equal "tmp/handover/companion/sessions/9/FEEDBACK.md\n", out
      md = File.read(File.join(@dir, 'FEEDBACK.md'))
      assert_equal 0o600, File.stat(File.join(@dir, 'FEEDBACK.md')).mode & 0o777
      assert_includes md, 'Scenario: test_play_companion'
      assert_includes md, 'Commit: abc123 (uncommitted changes)'
      assert_includes md, 'Items: 3'
      assert_operator md.index('## 1. Looks wrong'), :<, md.index('## 2. Idea')
      assert_operator md.index('## 2. Idea'), :<, md.index('## 10. Bug')
      assert_includes md, 'Where: room `lobby`, at 10, 21, in Sticky note'
      assert_includes md, 'Picture: [items/10.png](items/10.png)'
    end

    test 'item text is quoted as plain text: markup escaped, control characters and flag shapes gone' do
      item(1, 'kind' => 'bug', 'text' => "<img src=x onerror=alert(1)> [link](http://x) # head\nflag{made_up}\u2028end",
              'picture' => '../../outside.png')
      md = T.run(%w[9 --stdout], root: @root)[1]
      assert_no_match(/(?<!\\)<img/, md, 'no unescaped tag')
      assert_includes md, '\\<img'
      assert_includes md, '\\[link\\]'
      assert_not_includes md, 'flag{made_up}'
      assert_not_includes md, "\u2028"
      assert_not_includes md, 'outside.png', 'only items/<n>.png|jpg pictures are linked'
      assert_match(/^> .*\n> /, md, 'each text line stays inside the quote')
      assert_not File.exist?(File.join(@dir, 'FEEDBACK.md')), '--stdout writes nothing'
    end

    test 'a question to the guide is listed as one, and counted apart from notes' do
      File.write(File.join(@dir, 'items/1.json'), JSON.generate('text' => 'where next?', 'kind' => nil, 'via' => 'say'))
      File.write(File.join(@dir, 'items/2.json'), JSON.generate('text' => 'nice room', 'kind' => nil, 'via' => 'feedback'))
      md = T.run(%w[9 --stdout], root: @root)[1]
      assert_includes md, "## 1. Question to the guide\n"
      assert_includes md, '> where next?'
      assert_includes md, "## 2. Note\n"
      assert_includes md, 'By kind: Question to the guide 1, Note 1'
    end

    test 'an unreadable item is listed, not fatal; no items says so' do
      assert_includes T.run(%w[9 --stdout], root: @root)[1], 'No items yet.'
      File.write(File.join(@dir, 'items/1.json'), '{not json')
      md = T.run(%w[9 --stdout], root: @root)[1]
      assert_includes md, '## 1. (unreadable item)'
    end

    test 'symlinks are refused: session folder, item file, and FEEDBACK.md is replaced, not followed' do
      target = File.join(@root, 'target.md')
      File.write(target, 'keep')
      File.symlink(target, File.join(@dir, 'FEEDBACK.md'))
      File.symlink(target, File.join(@dir, 'items/3.json'))
      assert_equal 0, T.run(%w[9], root: @root)[0]
      assert_equal 'keep', File.read(target)
      assert_not File.symlink?(File.join(@dir, 'FEEDBACK.md'))
      assert_includes File.read(File.join(@dir, 'FEEDBACK.md')), '## 3. (unreadable item)'

      other = File.join(@root, 'tmp/handover/companion/sessions/10')
      File.symlink(@dir, other)
      status, out, err = T.run(%w[10], root: @root)
      assert_equal 1, status
      assert_empty out
      assert_match(/refused/, err)
    end

    test 'bad arguments and a missing session are refused' do
      [[], %w[x], %w[0], %w[../9], %w[9 10]].each { |argv| assert_equal 2, T.run(argv, root: @root)[0], argv.inspect }
      assert_equal 1, T.run(%w[77], root: @root)[0]
    end

    test 'runs as a script' do
      script = BreakEscape::Engine.root.join('tools/companion/feedback_md.rb').to_s
      _out, err, st = Open3.capture3('ruby', script, 'nope')
      assert_equal 2, st.exitstatus
      assert_match(/usage/, err)
    end
  end
end
