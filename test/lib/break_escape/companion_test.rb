require 'test_helper'
require 'minitest/mock'
require 'tmpdir'
require 'fileutils'

# Play companion, slice 1 (lib/break_escape/companion.rb, companion/masker.rb): the gate table, owner
# parsing, the owner token, path safety, locked appends, picture checks and the masker. All secrets
# below are invented for this file; none comes from a scenario.
module BreakEscape
  module CompanionFakes
    # A Hacktivity-style account: only its class name ("User") and id matter to the gate.
    class User
      attr_reader :id

      def initialize(id)
        @id = id
      end
    end
  end

  class CompanionTest < ActiveSupport::TestCase
    C = BreakEscape::Companion
    FakeRequest = Struct.new(:local) do
      def local?
        local
      end
    end
    # cookies.signed[...] as the controller sees it.
    FakeCookies = Struct.new(:signed)
    FakeGame = Struct.new(:id, :player)
    TOKEN = ('a1B2_c3D-' * 5).freeze

    PNG = "\x89PNG\r\n\x1A\n".b + ("\x00" * 16).b + "IEND\xAEB`\x82".b
    JPEG = "\xFF\xD8\xFF\xE0".b + ("\x00" * 16).b + "\xFF\xD9".b

    setup do
      @root = Pathname.new(Dir.mktmpdir('companion-unit'))
      @env = ENV.to_h.slice('BREAK_ESCAPE_COMPANION', 'BREAK_ESCAPE_COMPANION_OWNER')
      ENV.delete('BREAK_ESCAPE_COMPANION')
      ENV.delete('BREAK_ESCAPE_COMPANION_OWNER')
      C.reset_rate!
    end

    teardown do
      %w[BREAK_ESCAPE_COMPANION BREAK_ESCAPE_COMPANION_OWNER].each { |k| @env.key?(k) ? ENV[k] = @env[k] : ENV.delete(k) }
      FileUtils.remove_entry(@root.to_s) if @root && File.directory?(@root.to_s)
      C.reset_rate!
    end

    def with_root(&block)
      C.stub(:root_base, @root, &block)
    end

    def enabled(owner, &block)
      ENV['BREAK_ESCAPE_COMPANION'] = '1'
      ENV['BREAK_ESCAPE_COMPANION_OWNER'] = owner
      C.stub(:dev_env?, true) { with_root(&block) }
    end

    def write_token(token = TOKEN, mode: 0o600)
      dir = @root.join('tmp/handover/companion')
      FileUtils.mkdir_p(dir.to_s)
      path = dir.join('owner.token').to_s
      File.write(path, "#{token}\n")
      File.chmod(mode, path)
      path
    end

    def good_cookies
      FakeCookies.new({ C::COOKIE => C.token_digest(TOKEN) })
    end

    def demo
      @demo ||= DemoUser.first
    end

    # --- gate 1 and 2: development and the switch ---

    test 'routes_enabled? needs development and BREAK_ESCAPE_COMPANION=1 exactly' do
      ENV['BREAK_ESCAPE_COMPANION'] = '1'
      assert_not C.routes_enabled?, 'test env is not development'
      C.stub(:dev_env?, true) do
        assert C.routes_enabled?
        ['0', 'true', '1 ', ' 1', 'yes', ''].each do |v|
          ENV['BREAK_ESCAPE_COMPANION'] = v
          assert_not C.routes_enabled?, "switch #{v.inspect} must not enable"
        end
        ENV.delete('BREAK_ESCAPE_COMPANION')
        assert_not C.routes_enabled?, 'switch unset'
      end
    end

    test 'production mode is closed whatever the variables say' do
      ENV['BREAK_ESCAPE_COMPANION'] = '1'
      ENV['BREAK_ESCAPE_COMPANION_OWNER'] = "DemoUser:#{demo.id}"
      Rails.stub(:env, ActiveSupport::EnvironmentInquirer.new('production')) do
        assert_not C.dev_env?
        assert_not C.routes_enabled?
        assert_not C.allowed?(demo, FakeRequest.new(true), good_cookies, claim: true)
      end
    end

    test 'an error in the switch check fails closed' do
      ENV['BREAK_ESCAPE_COMPANION'] = '1'
      C.stub(:dev_env?, -> { raise 'boom' }) { assert_not C.routes_enabled? }
    end

    # --- owner parsing ---

    test 'owner parses User and DemoUser with a decimal id only' do
      assert_equal({ kind: 'User', id: 12 }, C.owner('User:12'))
      assert_equal({ kind: 'DemoUser', id: 3 }, C.owner('DemoUser:3'))
      [nil, '', 'User', 'User:', 'DemoUser:', 'user:1', 'USER:1', 'Admin:1', ' User:1', 'User:1 ', "User:1\n",
       'User:1;DemoUser:2', 'User:-1', 'User:1.0', 'User:abc', 'User:0x1', 'BreakEscape::DemoUser:1',
       "User:#{'9' * 19}"].each do |v|
        assert_nil C.owner(v), "#{v.inspect} must give no owner"
      end
    end

    # --- gate 3: the player ---

    test 'a User owner passes on identity alone, any other User does not' do
      enabled('User:41') do
        remote = FakeRequest.new(false)
        assert C.allowed?(CompanionFakes::User.new(41), remote, nil), 'User identity follows the class, not loopback'
        assert_not C.allowed?(CompanionFakes::User.new(42), remote, nil), 'another User'
        assert_not C.allowed?(nil, remote, nil), 'no player'
      end
    end

    test 'the owner kind must match the player class as well as the id' do
      enabled("User:#{demo.id}") do
        write_token
        assert_not C.allowed?(demo, FakeRequest.new(true), good_cookies), 'DemoUser with a User owner'
      end
      enabled("DemoUser:#{demo.id}") do
        assert_not C.allowed?(CompanionFakes::User.new(demo.id), FakeRequest.new(true), good_cookies),
                   'User with a DemoUser owner'
      end
    end

    test 'no owner, or an unparsable one, closes the gate' do
      enabled('') { assert_not C.allowed?(CompanionFakes::User.new(1), FakeRequest.new(true), nil) }
      enabled('User:1 ') { assert_not C.allowed?(CompanionFakes::User.new(1), FakeRequest.new(true), nil) }
    end

    test 'a DemoUser owner needs loopback and the owner cookie' do
      enabled("DemoUser:#{demo.id}") do
        write_token
        assert C.allowed?(demo, FakeRequest.new(true), good_cookies), 'loopback and cookie'
        assert_not C.allowed?(demo, FakeRequest.new(false), good_cookies), 'cookie from a LAN address'
        assert_not C.allowed?(demo, FakeRequest.new(true), FakeCookies.new({})), 'no cookie'
        assert_not C.allowed?(demo, FakeRequest.new(true), nil), 'no cookie jar'
        assert_not C.allowed?(demo, FakeRequest.new(true), FakeCookies.new({ C::COOKIE => C.token_digest('x' * 40) })),
                   'cookie for another token'
        assert_not C.allowed?(demo, FakeRequest.new(true), FakeCookies.new({ C::COOKIE => TOKEN })),
                   'the raw token is not the cookie value'
        assert C.allowed?(demo, FakeRequest.new(true), nil, claim: true), 'claim skips the cookie only'
        assert_not C.allowed?(demo, FakeRequest.new(false), nil, claim: true), 'claim still needs loopback'
        assert_not C.allowed?(demo, nil, good_cookies), 'no request'
      end
    end

    test 'a DemoUser cookie stops working once the token file goes' do
      enabled("DemoUser:#{demo.id}") do
        path = write_token
        assert C.allowed?(demo, FakeRequest.new(true), good_cookies)
        File.rename(path, "#{path}.gone")
        assert_not C.allowed?(demo, FakeRequest.new(true), good_cookies)
      end
    end

    test 'an error while checking the request fails closed' do
      enabled("DemoUser:#{demo.id}") do
        write_token
        broken = Object.new
        def broken.local?
          raise 'boom'
        end
        assert_not C.allowed?(demo, broken, good_cookies)
      end
    end

    # --- owner token ---

    test 'owner_token reads a private regular file of the right shape only' do
      with_root do
        assert_nil C.owner_token, 'no file'
        path = write_token
        assert_equal TOKEN, C.owner_token
        File.chmod(0o640, path)
        assert_nil C.owner_token, 'group-readable token refused'
        File.chmod(0o600, path)
        File.write(path, 'short')
        assert_nil C.owner_token, 'too short'
        File.write(path, "#{'a' * 31}!")
        assert_nil C.owner_token, 'bad characters'
      end
    end

    test 'owner_token refuses a symlink' do
      with_root do
        real = @root.join('elsewhere.token').to_s
        File.write(real, TOKEN)
        File.chmod(0o600, real)
        FileUtils.mkdir_p(@root.join('tmp/handover/companion').to_s)
        File.symlink(real, @root.join('tmp/handover/companion/owner.token').to_s)
        assert_nil C.owner_token
      end
    end

    test 'claim_valid? matches the exact token only' do
      with_root do
        assert_not C.claim_valid?(TOKEN), 'no token file'
        write_token
        assert C.claim_valid?(TOKEN)
        assert_not C.claim_valid?(TOKEN.swapcase)
        assert_not C.claim_valid?("#{TOKEN}x")
        assert_not C.claim_valid?(nil)
        assert_not C.claim_valid?([TOKEN])
      end
    end

    # --- paths ---

    test 'session_dir is built from an integer game id only' do
      with_root do
        dir = C.session_dir(FakeGame.new(7, nil))
        assert_equal @root.join('tmp/handover/companion/sessions/7').to_s, dir.to_s
        assert File.directory?(dir.to_s)
        assert_equal 0o700, File.stat(dir.to_s).mode & 0o777
        ['7', '../7', 0, -3, nil, 7.0].each do |bad|
          assert_raises(C::Refused, "id #{bad.inspect}") { C.session_dir(FakeGame.new(bad, nil)) }
        end
      end
    end

    test 'a session folder made first by watch.sh is accepted, with its own files left alone' do
      with_root do
        pre = @root.join('tmp/handover/companion/sessions/15')
        FileUtils.mkdir_p(pre.to_s, mode: 0o700)
        File.chmod(0o700, pre.parent.to_s)
        File.write(pre.join('watch.lock').to_s, '')
        game = FakeGame.new(15, nil)
        assert_equal pre.to_s, C.session_dir(game).to_s
        C.save_item(game, kind: 'idea', text: 'hello', ctx: {}, picture: nil)
        assert File.exist?(pre.join('watch.lock').to_s), 'unknown files are kept'
        assert File.exist?(pre.join('items/1.json').to_s)
      end
    end

    test 'a session folder writable by others is refused' do
      with_root do
        pre = @root.join('tmp/handover/companion/sessions/16')
        FileUtils.mkdir_p(pre.to_s)
        File.chmod(0o700, pre.parent.to_s)
        File.chmod(0o777, pre.to_s)
        assert_raises(C::Refused) { C.session_dir(FakeGame.new(16, nil)) }
        assert_nil C.existing_session_dir(FakeGame.new(16, nil))
        File.chmod(0o700, pre.to_s)
        File.chmod(0o770, pre.parent.to_s)
        assert_raises(C::Refused, 'group-writable sessions folder') { C.session_dir(FakeGame.new(16, nil)) }
        assert_nil C.existing_session_dir(FakeGame.new(16, nil))
      end
    end

    test 'a folder owned by another user is refused' do
      with_root do
        C.session_dir(FakeGame.new(17, nil))
        Process.stub(:euid, Process.euid + 1) do
          assert_raises(C::Refused) { C.session_dir(FakeGame.new(17, nil)) }
          assert_nil C.existing_session_dir(FakeGame.new(17, nil))
        end
      end
    end

    test 'a symlinked folder anywhere on the path is refused' do
      with_root do
        outside = Dir.mktmpdir('companion-outside')
        FileUtils.mkdir_p(@root.join('tmp/handover/companion').to_s)
        File.symlink(outside, @root.join('tmp/handover/companion/sessions').to_s)
        assert_raises(C::Refused) { C.session_dir(FakeGame.new(7, nil)) }
        assert_nil C.existing_session_dir(FakeGame.new(7, nil))
        assert_empty Dir.children(outside), 'nothing written through the link'
      ensure
        FileUtils.remove_entry(outside) if outside
      end
    end

    test 'a symlinked inbox file is refused and its target untouched' do
      with_root do
        dir = C.session_dir(FakeGame.new(8, nil))
        target = @root.join('target.txt').to_s
        File.write(target, 'keep')
        File.symlink(target, dir.join('inbox.jsonl').to_s)
        assert_raises(C::Refused) { C.with_lock(dir) { C.append_jsonl(dir.join('inbox.jsonl'), 'x' => 1) } }
        assert_equal 'keep', File.read(target)
      end
    end

    test 'a symlink planted at the next item picture name is refused' do
      with_root do
        game = FakeGame.new(9, nil)
        dir = C.session_dir(game)
        FileUtils.mkdir_p(dir.join('items').to_s, mode: 0o700)
        target = @root.join('target.txt').to_s
        File.write(target, 'keep')
        File.symlink(target, dir.join('items/1.png').to_s)
        # Force the planted number: the count would otherwise step over it
        C.stub(:next_item_number, 1) do
          assert_raises(C::Refused) { C.save_item(game, kind: 'bug', text: 'hi', ctx: nil, picture: [PNG, 'png']) }
        end
        assert_equal 'keep', File.read(target)
        assert_not File.exist?(dir.join('items/1.json').to_s), 'no item without its picture'
        assert_equal 2, C.save_item(game, kind: 'bug', text: 'hi', ctx: nil, picture: [PNG, 'png'])[:n]
        assert_equal 'keep', File.read(target)
      end
    end

    # --- heartbeat ---

    test 'listening? follows the age of guide.alive, 35 seconds at most' do
      with_root do
        game = FakeGame.new(18, nil)
        assert_not C.listening?(game), 'no folder'
        dir = C.session_dir(game)
        assert_not C.listening?(game), 'no heartbeat file'
        alive = dir.join('guide.alive').to_s
        File.write(alive, '')
        now = Time.now
        File.utime(now - 30, now - 30, alive)
        assert C.listening?(game, now: now), '30 s old'
        File.utime(now - 40, now - 40, alive)
        assert_not C.listening?(game, now: now), '40 s old'
        File.delete(alive)
        File.symlink(@root.to_s, alive)
        assert_not C.listening?(game, now: now), 'a symlink is not a heartbeat'
      end
    end

    test 'guide_age is whole seconds since the heartbeat, nil without one' do
      with_root do
        game = FakeGame.new(19, nil)
        assert_nil C.guide_age(game), 'no folder'
        dir = C.session_dir(game)
        assert_nil C.guide_age(game), 'no heartbeat file'
        alive = dir.join('guide.alive').to_s
        File.write(alive, '')
        now = Time.now
        File.utime(now - 42.6, now - 42.6, alive)
        assert_equal 42, C.guide_age(game, now: now)
        File.utime(now + 30, now + 30, alive)
        assert_equal 0, C.guide_age(game, now: now), 'a heartbeat from the future counts as now'
        File.delete(alive)
        Dir.mkdir(alive)
        assert_nil C.guide_age(game, now: now), 'a folder is not a heartbeat'
      end
    end

    # --- the guide outbox (slice 2b) ---

    def outbox_game(id = 21)
      game = FakeGame.new(id, nil)
      [game, C.session_dir(game).join('outbox.jsonl').to_s]
    end

    def outbox_write(path, lines, tail: '')
      File.write(path, lines.map { |l| l.is_a?(String) ? l : JSON.generate(l) }.join("\n") + "\n" + tail)
    end

    test 'outbox_lines keeps allowed kinds after the given seq, oldest first, cut to their fields' do
      with_root do
        game, path = outbox_game
        outbox_write(path, [
          { seq: 1, t: '2026-12-22T10:00:00Z', kind: 'say', text: 'Try the noticeboard.', html: '<b>x</b>' },
          { seq: 2, kind: 'cmd', epoch: 0, steps: [{ op: 'interact', id: 'door' }] },
          { seq: 3, kind: 'eval', text: 'not a kind' },
          { seq: 4, kind: 'ask', text: 'Did that drag?', beat: 'conversation_end:dana' },
          { seq: 5, kind: 'sections', items: [{ id: 'aim:reach_lab', label: 'Reach the lab' }, { id: '../x', label: 'bad' }] },
          { seq: 6, kind: 'handback', epoch: 2, why: 'Over to you.' },
          { seq: 7, kind: 'say', text: '' },
          { seq: '8', kind: 'say', text: 'string seq' },
          '{"seq":9,"kind":"say","text":"unterminated',
          { seq: 10, kind: 'say', text: 'x' * 2001 }
        ])
        lines, last = C.outbox_lines(game, after: 0)
        assert_equal [1, 4, 5, 6], lines.map { |l| l['seq'] }
        assert_equal 10, last, 'last_seq counts every line that parses'
        assert_equal({ 'seq' => 1, 'kind' => 'say', 't' => '2026-12-22T10:00:00Z', 'text' => 'Try the noticeboard.' }, lines[0])
        assert_equal 'conversation_end:dana', lines[1]['beat']
        assert_equal [{ 'id' => 'aim:reach_lab', 'label' => 'Reach the lab' }], lines[2]['items']
        assert_equal({ 'seq' => 6, 'kind' => 'handback', 'why' => 'Over to you.', 'epoch' => 2 }, lines[3])
        assert_equal [5, 6], C.outbox_lines(game, after: 4)[0].map { |l| l['seq'] }
        assert_empty C.outbox_lines(game, after: 10)[0]
        assert_equal 10, C.outbox_seq(game)
      end
    end

    test 'outbox lines over 4096 bytes (newline not counted) are skipped; 4096 exactly is kept' do
      with_root do
        game, path = outbox_game
        base = { seq: 1, kind: 'say', text: '' }
        fill = 4096 - JSON.generate(base).bytesize
        # Three-byte characters keep it under the 2,000-character text cap
        exact = JSON.generate(base.merge(text: ("\u20ac" * (fill / 3)) + ('a' * (fill % 3))))
        assert_equal 4096, exact.bytesize
        # Multibyte text: 1,400 characters, over 4 KB in bytes
        over = JSON.generate({ seq: 2, kind: 'say', text: "\u00e9" * 1400 + 'b' * 1300 })
        assert_operator over.bytesize, :>, 4096
        outbox_write(path, [exact, over, { seq: 3, kind: 'say', text: 'short' }])
        assert_equal [1, 3], C.outbox_lines(game, after: 0)[0].map { |l| l['seq'] }
      end
    end

    test 'an unfinished last line waits; a repeated seq is served once' do
      with_root do
        game, path = outbox_game
        outbox_write(path, [{ seq: 1, kind: 'say', text: 'one' }, { seq: 1, kind: 'say', text: 'again' }],
                     tail: '{"seq":2,"kind":"say","text":"half')
        lines, last = C.outbox_lines(game, after: 0)
        assert_equal [['one', 1]], lines.map { |l| [l['text'], l['seq']] }
        assert_equal 1, last
        File.open(path, 'a') { |f| f.write("\"}\n") }
        assert_equal ['half'], C.outbox_lines(game, after: 1)[0].map { |l| l['text'] }
      end
    end

    test 'at most 50 lines a time, and only the end of a large outbox is read' do
      with_root do
        game, path = outbox_game
        outbox_write(path, (1..60).map { |i| { seq: i, kind: 'say', text: "line #{i}" } })
        lines, last = C.outbox_lines(game, after: 0)
        assert_equal (1..50).to_a, lines.map { |l| l['seq'] }
        assert_equal 60, last
        assert_equal (51..60).to_a, C.outbox_lines(game, after: 50)[0].map { |l| l['seq'] }

        stub_const_read_max(512) do
          lines, = C.outbox_lines(game, after: 0)
          assert_operator lines.size, :<, 20, 'only the tail is read'
          assert_equal 60, lines.last['seq']
          assert lines.all? { |l| l['text'] == "line #{l['seq']}" }, 'the cut first line is dropped, not half-parsed'
        end
      end
    end

    test 'lines that fail the check do not use up the batch' do
      with_root do
        game, path = outbox_game
        outbox_write(path, (1..60).map { |i| { seq: i, kind: 'say', text: '' } } + [{ seq: 61, kind: 'say', text: 'served' }])
        lines, last = C.outbox_lines(game, after: 0)
        assert_equal [61], lines.map { |l| l['seq'] }
        assert_equal 61, last
      end
    end

    test 'lines at or below after are not parsed, and the top seq is that of a line that parses' do
      with_root do
        game, path = outbox_game
        outbox_write(path, [{ seq: 1, kind: 'say', text: 'one' }, { seq: 2, kind: 'say', text: 'two' },
                            '{"seq":99,"kind":"say"', '{"kind":"say","text":"seq last","seq":3}'])
        # A line that is not UTF-8 neither counts nor stops the read
        File.binwrite(path, File.binread(path) + "{\"seq\":98,\"text\":\"\xff\"}\n".b)
        assert_equal 3, C.outbox_seq(game)
        [0, 3, 50, 99].each { |after| assert_equal 3, C.outbox_lines(game, after: after)[1], "after #{after}" }

        outbox_write(path, (1..30).map { |i| { seq: i, kind: 'say', text: "line #{i}" } })
        parsed = 0
        real = C.method(:parse_outbox_line)
        C.stub(:parse_outbox_line, ->(raw) { parsed += 1; real.call(raw) }) do
          assert_equal [[], 30], C.outbox_lines(game, after: 30)
        end
        assert_equal 1, parsed
      end
    end

    def stub_const_read_max(value)
      old = C::OUTBOX_READ_MAX
      C.send(:remove_const, :OUTBOX_READ_MAX)
      C.const_set(:OUTBOX_READ_MAX, value)
      yield
    ensure
      C.send(:remove_const, :OUTBOX_READ_MAX)
      C.const_set(:OUTBOX_READ_MAX, old)
    end

    test 'a symlinked outbox, a symlinked session folder or a FIFO is never read' do
      with_root do
        game, path = outbox_game
        elsewhere = @root.join('elsewhere.jsonl').to_s
        outbox_write(elsewhere, [{ seq: 1, kind: 'say', text: 'planted' }])
        File.symlink(elsewhere, path)
        assert_equal [[], 0], C.outbox_lines(game, after: 0)

        File.delete(path)
        File.mkfifo(path)
        assert_equal [[], 0], C.outbox_lines(game, after: 0), 'a FIFO neither blocks nor counts'

        game2 = FakeGame.new(22, nil)
        sessions = C.session_dir(game).parent
        real = @root.join('real22')
        Dir.mkdir(real.to_s, 0o700)
        outbox_write(real.join('outbox.jsonl').to_s, [{ seq: 1, kind: 'say', text: 'planted' }])
        File.symlink(real.to_s, sessions.join('22').to_s)
        assert_equal [[], 0], C.outbox_lines(game2, after: 0)
      end
    end

    test 'questions have their own rate bucket of 30 a minute' do
      now = Time.now.to_f
      30.times { assert C.rate_ok?(7, now: now, bucket: :say, limit: C::SAY_PER_MINUTE) }
      assert_not C.rate_ok?(7, now: now, bucket: :say, limit: C::SAY_PER_MINUTE)
      assert C.rate_ok?(7, now: now), 'feedback is a separate bucket'
    end

    test 'a question is saved as an item marked via say, with a "say" inbox line' do
      with_root do
        game = FakeGame.new(23, nil)
        r = C.save_item(game, kind: nil, text: 'where now?', ctx: { 'room' => 'lobby' }, picture: nil, via: 'say')
        dir = C.session_dir(game)
        item = JSON.parse(File.read(dir.join("items/#{r[:n]}.json").to_s))
        assert_equal 'say', item['via']
        inbox = JSON.parse(File.read(dir.join('inbox.jsonl').to_s))
        assert_equal 'say', inbox['kind']
        assert_equal 'where now?', inbox['text']
        assert_equal 'lobby', inbox['room']
      end
    end

    # --- appends ---

    test 'ten threads appending get unique seqs and whole lines' do
      with_root do
        dir = C.session_dir(FakeGame.new(10, nil))
        inbox = dir.join('inbox.jsonl')
        seqs = Queue.new
        threads = Array.new(10) do |t|
          Thread.new do
            5.times { |i| seqs << C.with_lock(dir) { C.append_jsonl(inbox, 'text' => "t#{t}-#{i}#{'x' * 300}") } }
          end
        end
        threads.each(&:join)
        got = Array.new(seqs.size) { seqs.pop }
        assert_equal (1..50).to_a, got.sort, 'each seq once'
        lines = File.read(inbox.to_s).split("\n")
        assert_equal 50, lines.size
        assert_equal (1..50).to_a, lines.map { |l| JSON.parse(l)['seq'] }.sort
        assert_equal 0o600, File.stat(inbox.to_s).mode & 0o777
      end
    end

    test 'the folder lock really excludes: a writer waits while the lock is held' do
      with_root do
        dir = C.session_dir(FakeGame.new(19, nil))
        inbox = dir.join('inbox.jsonl')
        holder = File.open(dir.join('.lock').to_s, File::RDWR | File::CREAT, 0o600)
        holder.flock(File::LOCK_EX)
        writer = Thread.new { C.with_lock(dir) { C.append_jsonl(inbox, 'x' => 1) } }
        sleep 0.2
        assert_not File.exist?(inbox.to_s), 'no write while the lock is held'
        holder.flock(File::LOCK_UN)
        assert_equal 1, writer.value
      ensure
        holder&.close
      end
    end

    test 'ten threads saving items get unique item numbers' do
      with_root do
        game = FakeGame.new(11, nil)
        results = Queue.new
        Array.new(10) { |i| Thread.new { results << C.save_item(game, kind: 'idea', text: "n#{i}", ctx: {}, picture: nil) } }
             .each(&:join)
        got = Array.new(results.size) { results.pop }
        assert_equal (1..10).to_a, got.map { |r| r[:n] }.sort
        assert_equal (1..10).to_a, got.map { |r| r[:seq] }.sort
        items = Dir.children(C.session_dir(game).join('items').to_s).grep(/\.json\z/)
        assert_equal 10, items.size
        assert_equal 10, C.last_seq(game)
      end
    end

    test 'the seq continues from the file, not from memory' do
      with_root do
        dir = C.session_dir(FakeGame.new(12, nil))
        File.write(dir.join('inbox.jsonl').to_s, "#{JSON.generate('seq' => 41)}\n")
        assert_equal 42, C.with_lock(dir) { C.append_jsonl(dir.join('inbox.jsonl'), {}) }
      end
    end

    test 'json_line escapes U+2028 and U+2029 so a line stays one line' do
      line = C.json_line('text' => "a\u2028b\u2029c\nd")
      assert_not_includes line, "\u2028"
      assert_not_includes line, "\u2029"
      assert_not_includes line, "\n"
      assert_equal "a\u2028b\u2029c\nd", JSON.parse(line)['text']
    end

    test 'a picture left without its JSON does not have its number used again' do
      with_root do
        game = FakeGame.new(15, nil)
        C.save_item(game, kind: 'bug', text: 'one', ctx: nil, picture: [PNG, 'png'])
        File.delete(C.session_dir(game).join('items/1.json').to_s)
        assert_equal 2, C.save_item(game, kind: 'bug', text: 'two', ctx: nil, picture: [PNG, 'png'])[:n]
      end
    end

    test 'the inbox line stays under 1 KB whatever the text' do
      ctx = { 'room' => 'r' * 500, 'minigame' => { 'id' => 'i' * 500, 'text' => 'x' * 500 } }
      line = C.inbox_line(1, 'bug', 'w' * 2000, ctx, 'owner')
      assert_operator C.json_line(line.merge('seq' => 99_999, 't' => Time.now.utc.iso8601)).bytesize, :<=, C::INBOX_LINE_MAX
      assert_not line['minigame'].key?('text'), 'minigame text stays in the item only'
    end

    test 'the inbox line stays under 1 KB when every field is control characters' do
      ctl = "\u0001" * 500
      ctx = { 'room' => ctl, 'minigame' => { 'id' => ctl, 'title' => ctl } }
      line = C.inbox_line(1, 'looks_wrong', "\u0002" * 2000, ctx, 'owner')
      assert_operator C.json_line(line.merge('seq' => 99_999, 't' => Time.now.utc.iso8601)).bytesize, :<=, C::INBOX_LINE_MAX
      assert_nil line['room']
      assert_nil line['minigame']
    end

    test 'a torn or foreign last line does not restart the seq' do
      with_root do
        path = C.session_dir(FakeGame.new(16, nil)).join('inbox.jsonl')
        File.binwrite(path.to_s, "#{JSON.generate('seq' => 4)}\n7\nnot json\n{\"seq\":5,\"t\":\"\xC3".b)
        assert_equal 4, C.last_seq_in(path)
        assert_equal 5, C.append_jsonl(path, {})
        assert_equal 6, C.append_jsonl(path, {})
      end
    end

    test 'the owner token expires 7 days after it was written' do
      with_root do
        dir = @root.join('tmp/handover/companion')
        FileUtils.mkdir_p(dir.to_s)
        path = dir.join('owner.token').to_s
        File.write(path, 'a' * 40)
        File.chmod(0o600, path)
        File.utime(Time.now, Time.now - C::TOKEN_MAX_AGE + 60, path)
        assert C.owner_token
        File.utime(Time.now, Time.now - C::TOKEN_MAX_AGE - 60, path)
        assert_nil C.owner_token
        assert_not C.claim_valid?('a' * 40)
      end
    end

    # --- caps ---

    test 'a full session folder or a full sessions tree refuses the item' do
      with_root do
        game = FakeGame.new(13, nil)
        C.stub(:tree_size, C::FOLDER_MAX) do
          assert_raises(C::Full) { C.save_item(game, kind: 'bug', text: 'x', ctx: {}, picture: nil) }
        end
        sizes = ->(dir) { dir.basename.to_s == 'sessions' ? C::ALL_SESSIONS_MAX : 0 }
        C.stub(:tree_size, sizes) do
          assert_raises(C::Full) { C.save_item(game, kind: 'bug', text: 'x', ctx: {}, picture: nil) }
        end
        assert_not File.exist?(C.session_dir(game).join('items').to_s), 'nothing saved'
      end
    end

    test 'twenty items a minute per game, then a refusal, then room again' do
      now = 1_000.0
      20.times { assert C.rate_ok?(5, now: now) }
      assert_not C.rate_ok?(5, now: now + 1)
      assert C.rate_ok?(6, now: now + 1), 'other games have their own bucket'
      assert C.rate_ok?(5, now: now + 61)
    end

    # --- pictures ---

    test 'decode_picture accepts whole PNG and JPEG only, matching the declared type' do
      png64 = Base64.strict_encode64(PNG)
      jpg64 = Base64.strict_encode64(JPEG)
      assert_equal 'png', C.decode_picture("data:image/png;base64,#{png64}")[1]
      assert_equal 'png', C.decode_picture(png64)[1]
      assert_equal 'jpg', C.decode_picture("data:image/jpeg;base64,#{jpg64}")[1]
      assert_nil C.decode_picture("data:image/jpeg;base64,#{png64}"), 'declared type disagrees'
      assert_nil C.decode_picture("data:image/gif;base64,#{png64}"), 'other type'
      assert_nil C.decode_picture(Base64.strict_encode64(PNG[0..-3])), 'PNG without its tail'
      assert_nil C.decode_picture(Base64.strict_encode64(JPEG[0..-2])), 'JPEG without its tail'
      assert_nil C.decode_picture(Base64.strict_encode64("GIF89a#{'x' * 20}")), 'GIF bytes'
      assert_nil C.decode_picture('not base64!!'), 'bad base64'
      assert_nil C.decode_picture(''), 'empty'
      assert_nil C.decode_picture(nil)
      assert_nil C.decode_picture({ 'x' => 1 })
    end

    # --- beats and the proactive setting (slice 3) ---

    test 'clean_beat takes each known event with its ids, and nothing else' do
      C::BEATS.each do |event, (required, optional)|
        full = (required + optional).to_h { |k| [k, "#{k}_1"] }.merge('event' => event)
        least = required.to_h { |k| [k, "#{k}_1"] }.merge('event' => event)
        extra = event == 'room_entered' ? { 'first' => true } : {}
        assert_equal full.merge(extra), C.clean_beat(full), event
        assert_equal least.merge(extra), C.clean_beat(least), event
        assert_nil C.clean_beat(full.merge('text' => 'x')), "#{event} extra key"
        required.each { |k| assert_nil C.clean_beat(full.except(k)), "#{event} without #{k}" }
      end
      assert C.clean_beat({ 'event' => 'room_entered', 'room' => 'a' * 64 })
      ['a' * 65, '../x', 'a/b', '.a', '-a', '<script>', "a\u2028", "a\n", 'a b', '', 7, nil, ['a'], { 'a' => 1 }].each do |id|
        assert_nil C.clean_beat({ 'event' => 'room_entered', 'room' => id }), id.inspect
      end
      [nil, [], 'room_entered', {}, { 'event' => 'script' }, { 'event' => 3 }].each do |body|
        assert_nil C.clean_beat(body), body.inspect
      end
    end

    test 'the setting is on until saved, and off writes no beat' do
      with_root do
        game = FakeGame.new(31, nil)
        assert_equal 'on', C.proactive(game)
        assert_not File.exist?(@root.join('tmp').to_s), 'reading creates nothing'
        assert_equal 1, C.save_proactive(game, 'off')
        assert_equal 'off', C.proactive(game)
        line = { 'event' => 'mission_end' }
        assert_nil C.save_beat(game, line)
        assert_equal 1, C.last_seq(game)
        C.save_proactive(game, 'quiet')
        assert_equal 3, C.save_beat(game, line)
        assert_raises(ArgumentError) { C.save_proactive(game, 'loud') }
        assert_equal 'quiet', C.proactive(game)
      end
    end

    test 'a beat is refused when the session folder is full' do
      with_root do
        game = FakeGame.new(32, nil)
        C.stub(:tree_size, C::FOLDER_MAX) do
          assert_raises(C::Full) { C.save_beat(game, { 'event' => 'mission_end' }) }
        end
      end
    end

    # --- meta ---

    test 'the first item writes meta.json once' do
      with_root do
        game = FakeGame.new(14, nil)
        C.save_item(game, kind: nil, text: 'first', ctx: nil, picture: nil)
        meta_path = C.session_dir(game).join('meta.json').to_s
        meta = JSON.parse(File.read(meta_path))
        assert_equal 14, meta['game_id']
        assert meta.key?('commit') && meta.key?('dirty')
        File.write(meta_path, '{"kept":true}')
        C.save_item(game, kind: nil, text: 'second', ctx: nil, picture: nil)
        assert_equal({ 'kept' => true }, JSON.parse(File.read(meta_path)))
      end
    end
  end

  # Review G9: the import map on every game page never names a js/companion/ file, so an ordinary
  # player's page holds no trace of it. The file list is stubbed so this holds whether or not the panel's
  # files are present in the checkout.
  class CompanionImportMapTest < ActiveSupport::TestCase
    test 'break_escape_import_map skips js/companion/ and keeps the rest' do
      js_dir = BreakEscape::Engine.root.join('public', 'break_escape', 'js').to_s
      files = ["#{js_dir}/core/game.js", "#{js_dir}/companion/index.js", "#{js_dir}/companion/panel.js",
               "#{js_dir}/companionship.js"]
      view = Object.new.extend(ActionView::Helpers::TagHelper, BreakEscape::ApplicationHelper)
      def view.content_security_policy_nonce
        nil
      end
      html = Dir.stub(:glob, files) { view.break_escape_import_map }
      imports = JSON.parse(html[%r{<script[^>]*>(.*)</script>}m, 1])['imports']
      assert_equal ['/break_escape/js/companionship.js', '/break_escape/js/core/game.js'], imports.keys.sort
    end
  end

  # The masker, on invented values: a PIN, a password, a 3-character code (too short to mask), a key
  # lock's key id (not a secret), and flags in player_state.
  class CompanionMaskerTest < ActiveSupport::TestCase
    M = BreakEscape::Companion::Masker
    PIN = '4826'.freeze
    PASSWORD = 'Larkspur-77'.freeze
    SHORT = 'q7z'.freeze
    VM_FLAG = 'flag{invented_vm_value}'.freeze
    BARE_FLAG = 'otter-lantern-91'.freeze
    ANSWER = 'Bramblewick'.freeze

    FakeGame = Struct.new(:scenario_data, :player_state)

    def game
      FakeGame.new(
        {
          'rooms' => {
            'office' => {
              'lockType' => 'pin', 'requires' => PIN,
              'objects' => [
                { 'type' => 'pc', 'lockType' => 'password', 'requires' => PASSWORD },
                { 'type' => 'safe', 'lockType' => 'key', 'requires' => 'desk_drawer_key' },
                { 'type' => 'notes', 'text' => 'nothing secret', 'extra' => { 'deep' => [{ 'passcode' => SHORT }] } },
                { 'type' => 'terminal', 'riddle' => { 'answer' => ANSWER } }
              ]
            }
          }
        },
        { 'flags_by_vm' => { 'vm_a' => [VM_FLAG] }, 'standalone_flags' => [BARE_FLAG] }
      )
    end

    def masker
      M.for_game(game)
    end

    test "the demo scenario's PIN is collected from its rendered data" do
      template = BreakEscape::Engine.root.join('scenarios/test_play_companion/scenario.json.erb')
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(template.to_s)))
      pin = data.dig('rooms', 'store_room', 'requires').to_s
      # Messages never hold the PIN
      assert pin.length >= M::MIN_SECRET, 'the demo store room has no PIN to mask'
      out = M.for_game(FakeGame.new(data, nil)).mask("code #{pin} then")
      assert out == 'code [masked] then', 'the demo PIN is not masked'
    end

    test 'PIN, password, answer and flags are masked in text' do
      text = "tried #{PIN} then #{PASSWORD.downcase}, got #{BARE_FLAG} and #{VM_FLAG}; riddle #{ANSWER}"
      out = masker.mask(text)
      [PIN, PASSWORD.downcase, BARE_FLAG, VM_FLAG, ANSWER].each { |s| assert_not_includes out.downcase, s.downcase }
      assert_equal 5, out.scan('[masked]').size
    end

    test 'any flag{...} shape is masked even when the game does not know it' do
      assert_equal 'saw [masked] here', masker.mask('saw FLAG{made_up_elsewhere} here')
    end

    test 'values under 4 characters and key ids are left alone' do
      out = masker.mask("code #{SHORT} and desk_drawer_key")
      assert_includes out, SHORT
      assert_includes out, 'desk_drawer_key'
    end

    test 'only whole tokens are masked' do
      assert_equal "#{PIN}1 and 9#{PIN}", masker.mask("#{PIN}1 and 9#{PIN}")
      assert_equal 'pin [masked].', masker.mask("pin #{PIN}.")
    end

    test 'nested context is masked in values and keys, and the input is not changed' do
      ctx = { 'minigame' => { 'id' => 'notes', 'text' => "PIN is #{PIN}" },
              'dialogue' => { 'lines' => [{ 'text' => "password #{PASSWORD}" }] },
              PIN => 'key named after the secret', 'n' => 3, 'ok' => true, 'none' => nil }
      before = Marshal.load(Marshal.dump(ctx))
      out = masker.mask(ctx)
      json = JSON.generate(out)
      assert_not_includes json, PIN
      assert_not_includes json, PASSWORD
      assert_equal 3, out['n']
      assert_equal true, out['ok']
      assert out.key?('none')
      assert_equal before, ctx, 'input untouched'
    end

    test 'the marker never gives a length' do
      short = masker.mask(PIN)
      long = masker.mask(PASSWORD)
      assert_equal '[masked]', short
      assert_equal short, long
    end

    test 'a game with no secrets still masks flag shapes and nothing else' do
      plain = M.for_game(FakeGame.new({}, nil))
      assert_equal 'hello 4826 [masked]', plain.mask('hello 4826 flag{x}')
    end

    # --- slice 4: the shared cmd fixture (Ruby half of the parity test) ---

    test 'server and send.rb agree with every line of the shared cmd fixture' do
      require BreakEscape::Engine.root.join('tools/companion/send.rb').to_s unless defined?(CompanionSend)
      c = BreakEscape::Companion
      lines = JSON.parse(File.read(BreakEscape::Engine.root.join('test/fixtures/companion_cmd_lines.json').to_s))
      assert_operator lines.size, :>, 10
      rules = c.rules
      assert rules, 'rules.json loads'
      lines.each do |entry|
        line = entry['line']
        assert_equal entry['accept'], c.cmd_shape_ok?(line, rules), "server: #{entry['name']}"
        control = { 'holder' => 'guide', 'epoch' => line['epoch'], 'handover' => line['handover'] }
        assert_equal entry['accept'], !c.clean_cmd(line.merge('seq' => 1), control).nil?, "served: #{entry['name']}"
        send_ok = begin
          CompanionSend.validate(line)
          true
        rescue CompanionSend::Refused
          false
        end
        want = entry['accept'] && !Array(entry['refuse_in']).include?('send')
        assert_equal want, send_ok, "send.rb: #{entry['name']}"
      end
    end
  end

  # Slice 4: control.json under the lock, and send.rb's cmd refusals.
  class CompanionControlTest < ActiveSupport::TestCase
    CTAB = '0f8fad5b-d9cb-469f-a165-70867728950e'.freeze
    C = BreakEscape::Companion
    FakeGame = CompanionTest::FakeGame

    def with_root(&block)
      Dir.mktmpdir('companion-s4') do |dir|
        @root = Pathname.new(dir)
        C.stub(:root_base, @root, &block)
      end
    end

    test 'two hand-overs at once, or a hand-over racing a take-back, leave exactly one holder' do
      with_root do
        20.times do |i|
          game = FakeGame.new(300 + i, nil)
          over = { 'action' => 'hand_over', 'epoch' => 0, 'tab' => CTAB, 'goal' => { 'type' => 'next_conversation' }, 'pace' => 'watch' }
          other = i.even? ? over : { 'action' => 'take_back', 'why' => 'key', 'epoch' => nil }
          results = [over, other].map { |req| Thread.new { C.control!(game, req) } }.map(&:value)
          state = JSON.parse(File.read(C.session_dir(game).join('control.json').to_s))
          if i.even?
            assert_equal %i[ok stale], results.map(&:first).sort
            assert_equal %w[guide 1], [state['holder'], state['epoch'].to_s]
          else
            assert_includes [%w[guide 1], %w[owner 2]], [state['holder'], state['epoch'].to_s]
          end
        end
      end
    end

    test 'a take_back that overtakes its hand_over makes the hand_over stale' do
      with_root do
        game = FakeGame.new(78, nil)
        back = ->(epoch) { C.control!(game, { 'action' => 'take_back', 'why' => 'pagehide', 'epoch' => epoch })[1] }
        over = ->(epoch) { C.control!(game, { 'action' => 'hand_over', 'epoch' => epoch, 'tab' => CTAB, 'goal' => { 'type' => 'next_conversation' }, 'pace' => 'watch' }) }

        # No folder yet: an unknown epoch still creates nothing
        assert_equal 0, back.call(nil)['epoch']
        assert_equal 0, back.call(5)['epoch']
        assert_nil C.existing_session_dir(game)

        assert_equal 1, back.call(0)['epoch']
        result, state = over.call(0)
        assert_equal [:stale, 'owner', 1], [result, state['holder'], state['epoch']]

        # Repeats, other epochs and a missing one change nothing
        [0, nil, 2, 99].each { |e| assert_equal 1, back.call(e)['epoch'] }

        # The normal order still works: hand over, take back once, repeat
        assert_equal 2, over.call(1)[1]['epoch']
        assert_equal 3, back.call(2)['epoch']
        assert_equal 3, back.call(2)['epoch']

        # The same race with a folder in place
        assert_equal 4, back.call(3)['epoch']
        assert_equal :stale, over.call(3).first
        assert_equal :ok, over.call(4).first
      end
    end

    test 'take_backs while the owner holds move the epoch on without adding inbox lines' do
      with_root do
        game = FakeGame.new(79, nil)
        back = ->(epoch) { C.control!(game, { 'action' => 'take_back', 'why' => 'key', 'epoch' => epoch })[1] }
        C.control!(game, { 'action' => 'hand_over', 'epoch' => 0, 'tab' => CTAB, 'goal' => { 'type' => 'next_conversation' }, 'pace' => 'watch' })
        back.call(1)
        inbox = C.existing_session_dir(game).join('inbox.jsonl')
        lines = File.readlines(inbox.to_s)
        assert_equal %w[guide owner], lines.map { |l| JSON.parse(l)['holder'] }

        epoch = 2
        50.times { epoch = back.call(epoch)['epoch'] }
        assert_equal 52, epoch
        assert_equal 52, C.control_state(game)['epoch']
        assert_equal lines, File.readlines(inbox.to_s)
      end
    end

    test 'a take_back with an epoch of the wrong kind creates no session folder' do
      with_root do
        game = FakeGame.new(80, nil)
        ['0', -1, 0.0, 10**19].each do |epoch|
          req = C.clean_control({ 'action' => 'take_back', 'why' => 'key', 'epoch' => epoch })
          assert_equal 0, C.control!(game, req)[1]['epoch'], epoch.inspect
          assert_nil C.existing_session_dir(game), epoch.inspect
        end
      end
    end

    test 'pagehide is an allowed take_back reason' do
      req = C.clean_control({ 'action' => 'take_back', 'why' => 'pagehide', 'epoch' => 3 })
      assert_equal 'pagehide', req['why']
    end

    test 'a take_back reason that is not on the list is logged as unknown, never as sent' do
      ["pagehide\nforged log line", 'PAGEHIDE', 'x' * 5000, ['pagehide'], { 'why' => 'pagehide' }, 1, nil].each do |why|
        req = C.clean_control({ 'action' => 'take_back', 'why' => why, 'epoch' => 3 })
        assert_equal 'unknown', req['why']
      end
    end

    test 'send.rb refuses a cmd while the owner holds, at a stale epoch, with a bad step, or with no watcher' do
      require BreakEscape::Engine.root.join('tools/companion/send.rb').to_s unless defined?(CompanionSend)
      with_root do
        game = FakeGame.new(77, nil)
        dir = C.session_dir(game)
        run = lambda do |msg|
          err = StringIO.new
          code = CompanionSend.run(['77'], input: StringIO.new(JSON.generate(msg)), out: StringIO.new, err: err, root: @root.to_s)
          [code, err.string]
        end
        step = [{ 'op' => 'moveToNear', 'id' => 'safe1' }]
        File.open(dir.join('watch.lock').to_s, File::RDWR | File::CREAT, 0o600) do |watch|
          watch.flock(File::LOCK_EX)
          code, err = run.call({ 'kind' => 'cmd', 'epoch' => 0, 'handover' => '0123456789abcdef', 'steps' => step })
          assert_equal [1, true], [code, err.include?('owner holds')]
          req = { 'action' => 'hand_over', 'epoch' => 0, 'tab' => CTAB, 'goal' => { 'type' => 'next_conversation' }, 'pace' => 'watch' }
          handover = C.control!(game, req)[1]['handover']
          good = { 'kind' => 'cmd', 'epoch' => 1, 'handover' => handover, 'steps' => step }
          assert_match(/stale/, run.call(good.merge('epoch' => 0))[1])
          assert_match(/stale/, run.call(good.merge('handover' => 'f' * 16))[1])
          assert_match(/unknown op/, run.call(good.merge('steps' => [{ 'op' => 'eval' }]))[1])
          assert_match(/steps must be/, run.call(good.merge('steps' => step * 13))[1])
          assert_match(/flag shape/, run.call(good.merge('note' => 'flag{x}'))[1])
          assert_equal 0, run.call(good).first
          C.control!(game, { 'action' => 'take_back', 'why' => 'key', 'epoch' => nil })
          assert_match(/owner holds/, run.call(good)[1])
          C.control!(game, req.merge('epoch' => 2))
        end
        state = JSON.parse(File.read(dir.join('control.json').to_s))
        code, err = run.call({ 'kind' => 'cmd', 'epoch' => 3, 'handover' => state['handover'], 'steps' => step })
        assert_equal [1, true], [code, err.include?('no guide is watching')]
        assert_equal 1, File.readlines(dir.join('outbox.jsonl').to_s).size
      end
    end
  end
end
