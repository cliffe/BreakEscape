require 'test_helper'
require 'minitest/mock'
require 'tmpdir'
require 'fileutils'

# Play companion, slice 1, over HTTP (recipe X1 in the plan review): the routes exist only when development
# and the switch are on; the gate answers 404 to everyone but the owner on their own game, ahead of the CSRF
# check; feedback is validated, capped, masked and stored as escaped JSON; the game page carries no trace of
# the companion unless the gate passes. Secrets here are invented.
module BreakEscape
  class CompanionIntegrationTest < ActionDispatch::IntegrationTest
    C = BreakEscape::Companion
    TOKEN = ('Zx9_q-Lm' * 5).freeze
    PIN = '7391'.freeze
    PNG = "\x89PNG\r\n\x1A\n".b + ("\x00" * 16).b + "IEND\xAEB`\x82".b
    LAN = { 'REMOTE_ADDR' => '192.168.1.20' }.freeze

    setup do
      @root = Pathname.new(Dir.mktmpdir('companion-int'))
      @env = ENV.to_h.slice('BREAK_ESCAPE_COMPANION', 'BREAK_ESCAPE_COMPANION_OWNER')
      ENV.delete('BREAK_ESCAPE_COMPANION')
      ENV.delete('BREAK_ESCAPE_COMPANION_OWNER')
      C.reset_rate!
      @mission = break_escape_missions(:ceo_exfil)
      @owner = DemoUser.first # current_player in standalone mode
      @other = DemoUser.where.not(id: @owner.id).first
      [@owner, @other].each do |p|
        PlayerPreference.find_or_create_by!(player: p) do |pref|
          pref.selected_sprite = 'female_hacker_hood_v2'
          pref.in_game_name = 'TestAgent'
        end
      end
      @game = make_game(@owner)
    end

    teardown do
      %w[BREAK_ESCAPE_COMPANION BREAK_ESCAPE_COMPANION_OWNER].each { |k| @env.key?(k) ? ENV[k] = @env[k] : ENV.delete(k) }
      Rails.application.reload_routes!
      FileUtils.remove_entry(@root.to_s) if @root && File.directory?(@root.to_s)
      C.reset_rate!
    end

    def scenario
      {
        'scenario_brief' => 'brief', 'startRoom' => 'lobby',
        'rooms' => { 'lobby' => { 'type' => 'room_office', 'locked' => false, 'connections' => {},
                                  'objects' => [{ 'type' => 'safe', 'id' => 'safe1', 'locked' => true,
                                                  'lockType' => 'pin', 'requires' => PIN }],
                                  'npcs' => [] } },
        'globalVariables' => {}
      }
    end

    def make_game(player)
      Game.create!(mission: @mission, player: player, scenario_data: scenario,
                   player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'] })
    end

    def base(game = @game)
      "/break_escape/games/#{game.id}/companion"
    end

    # Development on, switch on, owner set, routes redrawn; the session folder lives in a tmpdir.
    def companion_on(owner: "DemoUser:#{@owner.id}", switch: '1', &block)
      ENV['BREAK_ESCAPE_COMPANION'] = switch
      if owner
        ENV['BREAK_ESCAPE_COMPANION_OWNER'] = owner
      else
        ENV.delete('BREAK_ESCAPE_COMPANION_OWNER')
      end
      @dev = true
      C.stub(:dev_env?, -> { @dev }) do
        C.stub(:root_base, @root) do
          Rails.application.reload_routes!
          block.call
        end
      end
    ensure
      ENV.delete('BREAK_ESCAPE_COMPANION')
      ENV.delete('BREAK_ESCAPE_COMPANION_OWNER')
      Rails.application.reload_routes!
    end

    def write_token
      dir = @root.join('tmp/handover/companion')
      FileUtils.mkdir_p(dir.to_s)
      File.write(dir.join('owner.token').to_s, TOKEN)
      File.chmod(0o600, dir.join('owner.token').to_s)
    end

    def claim!
      write_token
      get "#{base}/claim", params: { token: TOKEN }
      assert_response :redirect
    end

    def post_feedback(body, headers: {}, env: {})
      post_raw(body.to_json, headers: headers, env: env)
    end

    def post_raw(raw, type: 'application/x-be-companion', headers: {}, env: {})
      post "#{base}/feedback", params: raw, headers: { 'CONTENT_TYPE' => type }.merge(headers), env: env
    end

    # Everything the app, its controllers and models log while the block runs.
    def captured_log
      io = StringIO.new
      logger = ActiveSupport::TaggedLogging.new(ActiveSupport::Logger.new(io))
      owners = [Rails, ActionController::Base, ActiveRecord::Base]
      old = owners.map(&:logger)
      old_env = Rails.application.env_config['action_dispatch.logger']
      owners.each { |o| o.logger = logger }
      Rails.application.env_config['action_dispatch.logger'] = logger
      yield
      io.string
    ensure
      owners&.zip(old)&.each { |o, l| o.logger = l }
      Rails.application.env_config['action_dispatch.logger'] = old_env if owners
    end

    # The JSON body, after checking the status: an error page is HTML, and its text can satisfy a
    # look-up on parsed_body.
    def json_ok!(status = :ok)
      assert_response status
      assert_equal 'application/json', response.media_type
      response.parsed_body
    end

    def session_files
      dir = @root.join("tmp/handover/companion/sessions/#{@game.id}")
      File.directory?(dir.to_s) ? Dir.glob("#{dir}/**/*", File::FNM_DOTMATCH).select { |f| File.file?(f) } : []
    end

    # A git commit hash can hold the PIN's digits by chance, so the commit value in meta.json is
    # left out, and only when it is a plain hash. Everything else in every file is still checked.
    def assert_pin_not_saved(files = session_files)
      files.each do |f|
        raw = File.binread(f)
        raw = raw.sub(/("commit":\s*")\h{7,40}(?=")/, '\1') if File.basename(f) == 'meta.json'
        assert_not_includes raw, PIN, File.basename(f)
      end
    end

    def companion_routes
      BreakEscape::Engine.routes.routes.map { |r| r.path.spec.to_s }.grep(/companion/)
    end

    # Set on the engine's own controller: once another test has set the flag there, a change on
    # ActionController::Base is no longer inherited.
    def with_csrf
      old = BreakEscape::ApplicationController.allow_forgery_protection
      BreakEscape::ApplicationController.allow_forgery_protection = true
      yield
    ensure
      BreakEscape::ApplicationController.allow_forgery_protection = old
    end

    # --- routes ---

    test 'no companion routes by default, nor with the switch but not development' do
      assert_empty companion_routes
      post_feedback({ text: 'x' })
      assert_response :not_found
      ENV['BREAK_ESCAPE_COMPANION'] = '1'
      ENV['BREAK_ESCAPE_COMPANION_OWNER'] = "DemoUser:#{@owner.id}"
      Rails.stub(:env, ActiveSupport::EnvironmentInquirer.new('production')) { Rails.application.reload_routes! }
      assert_empty companion_routes, 'production mode draws nothing'
    end

    test 'development without the switch draws nothing' do
      companion_on(switch: '0') { assert_empty companion_routes }
      companion_on(switch: 'true') { assert_empty companion_routes }
    end

    test 'routes drawn, then the process is not development: every request is 404' do
      companion_on do
        claim!
        assert_equal 8, companion_routes.size
        @dev = false
        get "#{base}/status"
        assert_response :not_found
        post_feedback({ text: 'hello' })
        assert_response :not_found
        assert_empty session_files
      end
    end

    # --- the owner ---

    test 'the owner claims, then saves feedback and reads status' do
      companion_on do
        claim!
        assert_redirected_to "/break_escape/games/#{@game.id}"
        assert_match(/samesite=strict/i, response.headers['Set-Cookie'].to_s)
        assert_match(/httponly/i, response.headers['Set-Cookie'].to_s)
        assert_not_includes response.headers['Set-Cookie'].to_s, TOKEN, 'the cookie never holds the token'

        get "#{base}/status"
        assert_equal({ 'listening' => false, 'epoch' => 0, 'holder' => 'owner', 'handover' => nil, 'goal' => nil,
                       'last_seq' => 0, 'guide_age' => nil, 'outbox_seq' => 0, 'proactive' => 'on' }, json_ok!)
        assert_not File.exist?(@root.join("tmp/handover/companion/sessions/#{@game.id}/control.json").to_s), 'reading creates nothing'

        post_feedback({ kind: 'bug', text: 'door did nothing', context: { room: 'lobby' },
                        picture: "data:image/png;base64,#{Base64.strict_encode64(PNG)}" })
        assert_response :created
        assert_equal({ 'ok' => true, 'n' => 1, 'seq' => 1 }, response.parsed_body)
        dir = @root.join("tmp/handover/companion/sessions/#{@game.id}")
        item = JSON.parse(File.read(dir.join('items/1.json').to_s))
        assert_equal 'door did nothing', item['text']
        assert_equal 'items/1.png', item['picture']
        assert_equal PNG, File.binread(dir.join('items/1.png').to_s)
        assert File.exist?(dir.join('meta.json').to_s)

        get "#{base}/status"
        assert_equal 1, json_ok!['last_seq']
        File.write(dir.join('guide.alive').to_s, '')
        get "#{base}/status"
        assert_equal true, json_ok!['listening']
      end
    end

    test 'claim with a wrong, missing or file-less token is 404 and sets no cookie' do
      companion_on do
        get "#{base}/claim", params: { token: TOKEN }
        assert_response :not_found, 'no token file'
        write_token
        get "#{base}/claim", params: { token: TOKEN.reverse }
        assert_response :not_found
        get "#{base}/claim"
        assert_response :not_found
        assert_nil response.headers['Set-Cookie']
        get "#{base}/status"
        assert_response :not_found
      end
    end

    # --- everyone else ---

    test 'the gate is closed without an owner, to another owner, and to a User owner of the same id' do
      [nil, "DemoUser:#{@other.id}", "User:#{@owner.id}", 'DemoUser:', 'nonsense'].each do |owner|
        companion_on(owner: owner) do
          write_token
          get "#{base}/claim", params: { token: TOKEN }
          assert_response :not_found, "claim with owner #{owner.inspect}"
          get "#{base}/status"
          assert_response :not_found, "status with owner #{owner.inspect}"
          post_feedback({ text: 'hello' })
          assert_response :not_found, "feedback with owner #{owner.inspect}"
          assert_equal '', response.body
        end
      end
      assert_empty session_files
    end

    test 'the owner without the cookie gets 404' do
      companion_on do
        write_token
        get "#{base}/status"
        assert_response :not_found
        post_feedback({ text: 'hello' })
        assert_response :not_found
      end
    end

    test 'a LAN address is refused, with or without a forged X-Forwarded-For' do
      companion_on do
        write_token
        get "#{base}/claim", params: { token: TOKEN }, env: LAN
        assert_response :not_found, 'claim from the LAN'
        claim!
        get "#{base}/status", env: LAN
        assert_response :not_found, 'cookie from the LAN'
        get "#{base}/status", env: LAN, headers: { 'X-Forwarded-For' => '127.0.0.1' }
        assert_response :not_found, 'forged X-Forwarded-For'
        post_feedback({ text: 'hello' }, env: LAN, headers: { 'X-Forwarded-For' => '127.0.0.1' })
        assert_response :not_found
        assert_empty session_files
      end
    end

    test "another player's game and malformed ids are 404" do
      other_game = make_game(@other)
      companion_on do
        claim!
        get "#{base(other_game)}/status"
        assert_response :not_found
        %w[12abc 0 012 -1].each do |id|
          get "/break_escape/games/#{id}/companion/status"
          assert_response :not_found, "id #{id}"
        end
        get "/break_escape/games/#{@game.id}abc/companion/status"
        assert_response :not_found
      end
    end

    # --- gate before CSRF (G4) ---

    test 'a tokenless POST is 404 for a non-owner and 422 for the owner' do
      with_csrf do
        companion_on(owner: "DemoUser:#{@other.id}") do
          post_feedback({ text: 'hello' })
          assert_response :not_found, 'the gate answers before the CSRF check'
        end
        companion_on do
          claim!
          post_feedback({ text: 'hello' })
          assert_response :unprocessable_entity, 'the owner reaches the CSRF check'
          assert_empty session_files.grep(/items/), 'nothing saved without the token'
        end
      end
    end

    # --- feedback input ---

    test 'bad input is refused with a 422 code and nothing saved' do
      companion_on do
        claim!
        cases = [
          [{ kind: 'nope', text: 'x' }, 'bad_kind'],
          [{ text: 5 }, 'bad_text'],
          [{ text: 'x' * (C::TEXT_MAX + 1) }, 'text_too_long'],
          [{ text: '   ' }, 'empty'],
          [{ text: 'x', context: [1, 2] }, 'bad_context'],
          [{ text: 'x', picture: Base64.strict_encode64('GIF89a not a png') }, 'bad_picture'],
          [{ text: 'x', picture: 'data:image/png;base64,!!!' }, 'bad_picture']
        ]
        cases.each do |body, code|
          post_feedback(body)
          assert_response :unprocessable_entity, code
          assert_equal({ 'ok' => false, 'error' => code }, response.parsed_body)
        end
        assert_empty session_files.grep(/items/)
        post_feedback({ kind: 'great' })
        assert_response :created, 'a kind alone is enough'
      end
    end

    test 'size caps: context, picture and declared body length' do
      companion_on do
        claim!
        post_feedback({ text: 'x', context: { blob: 'y' * (C::CONTEXT_MAX + 1) } })
        assert_response :payload_too_large
        assert_equal 'context_too_large', response.parsed_body['error']

        big = PNG[0, 8] + ("\x00".b * (C::PICTURE_MAX + 10)) + PNG[-8..]
        post_feedback({ text: 'x', picture: Base64.strict_encode64(big) })
        assert_response :payload_too_large
        assert_equal 'picture_too_large', response.parsed_body['error']

        post_feedback({ text: 'x' }, env: { 'CONTENT_LENGTH' => (C::BODY_MAX + 1).to_s })
        assert_response :payload_too_large
        assert_equal 'too_large', response.parsed_body['error']

        post_feedback({ text: 'x' }, env: { 'CONTENT_LENGTH' => 'abc' })
        assert_response :length_required
        assert_empty session_files.grep(/items/)
      end
    end

    test 'twenty items a minute, then 429' do
      companion_on do
        claim!
        20.times { post_feedback({ kind: 'idea' }); assert_response :created }
        post_feedback({ kind: 'idea' })
        assert_response :too_many_requests
      end
    end

    test 'a full folder answers 507' do
      companion_on do
        claim!
        C.stub(:tree_size, C::FOLDER_MAX) { post_feedback({ text: 'x' }) }
        assert_response :insufficient_storage
      end
    end

    test 'markup, newlines and U+2028 are stored as escaped JSON on one line' do
      text = "<script>alert(1)</script>\nline two\u2028three"
      companion_on do
        claim!
        post_feedback({ text: text })
        assert_response :created
        dir = @root.join("tmp/handover/companion/sessions/#{@game.id}")
        [dir.join('items/1.json'), dir.join('inbox.jsonl')].each do |path|
          raw = File.read(path.to_s)
          assert_equal 1, raw.count("\n"), "#{path.basename} is one line"
          assert_not_includes raw, "\u2028"
          assert_equal text, JSON.parse(raw)['text']
        end
      end
    end

    test 'the PIN typed into feedback is masked in every saved file' do
      companion_on do
        claim!
        post_feedback({ text: "the safe opened with #{PIN}", context: { minigame: { id: 'notes', text: "PIN #{PIN}" } } })
        assert_response :created
        files = session_files
        assert_not_empty files
        assert_pin_not_saved(files)
        assert_includes File.read(files.grep(%r{items/1\.json}).first), '[masked]'
      end
    end

    # --- the body and the log (review L-a, G-a) ---

    test 'the log never holds the text, context or picture' do
      picture = Base64.strict_encode64(PNG)
      log = nil
      companion_on do
        claim!
        log = captured_log do
          post_feedback({ kind: 'bug', text: "marker-in-text #{PIN}", context: { room: 'marker-in-context' },
                          picture: "data:image/png;base64,#{picture}" })
          assert_response :created
        end
      end
      assert_includes log, 'CompanionController#feedback', 'the capture sees the request log'
      ['marker-in-text', PIN + '"', 'marker-in-context', picture, 'iVBORw0KGgo'].each do |needle|
        assert_not log.include?(needle), 'the body reached the log'
      end
    end

    test 'bad JSON is 400 for the owner and 404 for anyone else, as is any body' do
      bodies = [['{"text":', 'application/x-be-companion'], ['{"text":', 'application/json'],
                ['[1]', 'application/x-be-companion'], ['{"text":"x"}', 'text/plain']]
      companion_on(owner: "DemoUser:#{@other.id}") do
        bodies.each do |raw, type|
          post_raw(raw, type: type)
          assert_response :not_found, "#{type} #{raw}"
          assert_equal '', response.body
        end
      end
      companion_on do
        claim!
        ['{"text":', '[1]', '"x"', '', "{\"text\":\"\xff\"}".b, "{\"context\":#{'[' * 40}#{']' * 40}}"].each do |raw|
          post_raw(raw)
          assert_response :bad_request
          assert_equal({ 'ok' => false, 'error' => 'bad_json' }, response.parsed_body)
        end
        post_raw('{"text":"x"}', type: 'application/json')
        assert_response :unsupported_media_type
        assert_empty session_files.grep(/items/)
        post_raw('{"text":"cut \ud83d","context":{"room":"\udc00"}}')
        assert_response :created, 'a lone surrogate is replaced, not an error'
        item = session_files.grep(%r{items/1\.json\z}).first
        assert_equal 'cut ?', JSON.parse(File.read(item.to_s))['text']
        post_raw('{"text":"pair \\ud83d\\ude00, literal \\\\ud83d"}')
        assert_response :created
        item = session_files.grep(%r{items/2\.json\z}).first
        assert_equal "pair \u{1F600}, literal \\ud83d", JSON.parse(File.read(item.to_s))['text']
      end
    end

    test 'the CSRF token in the header is still accepted' do
      with_csrf do
        companion_on do
          claim!
          get "/break_escape/games/#{@game.id}"
          token = response.body[/<meta name="csrf-token" content="([^"]+)"/, 1]
          assert token, 'the page carries a CSRF token'
          post_feedback({ text: 'hello' }, headers: { 'X-CSRF-Token' => token })
          assert_response :created
        end
      end
    end

    # --- a folder the server will not write to (review F-a) ---

    test 'a refused folder answers 409, not 404, and only to the owner' do
      sessions = @root.join('tmp/handover/companion/sessions')
      FileUtils.mkdir_p(sessions.join(@game.id.to_s).to_s)
      File.chmod(0o775, sessions.join(@game.id.to_s).to_s) # what mkdir -p gives under umask 002
      companion_on do
        claim!
        post_feedback({ text: 'x' })
        assert_response :conflict
        assert_equal({ 'ok' => false, 'error' => 'folder_refused' }, response.parsed_body)
        assert_empty session_files
      end
      companion_on(owner: "DemoUser:#{@other.id}") do
        post_feedback({ text: 'x' })
        assert_response :not_found
      end
    end

    test 'an error in the gate is the same empty 404, with only its class logged' do
      companion_on do
        claim!
        log = captured_log do
          Game.stub(:find_by, ->(*) { raise ArgumentError, 'marker-in-message' }) { get "#{base}/status" }
        end
        assert_response :not_found
        assert_empty response.body
        assert_includes log, '[companion] gate error: ArgumentError'
        assert_not_includes log, 'marker-in-message'
      end
    end

    # --- slice 2b: the guide's outbox and the owner's questions ---

    def session_dir
      C.session_dir(@game)
    end

    def write_outbox(lines)
      File.write(session_dir.join('outbox.jsonl').to_s, lines.map { |l| l.is_a?(String) ? l : JSON.generate(l) }.join("\n") + "\n")
    end

    def post_say(body, type: 'application/x-be-companion', env: {})
      post "#{base}/say", params: body.is_a?(String) ? body : body.to_json, headers: { 'CONTENT_TYPE' => type }, env: env
    end

    test 'outbox and say are 404 with an empty body to everyone but the owner on their own game' do
      other_game = make_game(@other)
      companion_on do
        write_outbox([{ seq: 1, kind: 'say', text: 'hello' }])
        get "#{base}/outbox", params: { after: 0 }
        assert_response :not_found, 'no cookie'
        assert_empty response.body
        claim!
        get "#{base(other_game)}/outbox", params: { after: 0 }
        assert_response :not_found, "another player's game"
        assert_empty response.body
        get "#{base}/outbox", params: { after: 0 }, env: LAN
        assert_response :not_found, 'from the LAN'
        assert_empty response.body
        post_say({ text: 'hi' }, env: LAN)
        assert_response :not_found
        assert_empty response.body
        @dev = false
        get "#{base}/outbox", params: { after: 0 }
        assert_response :not_found, 'not development'
        post_say({ text: 'hi' })
        assert_response :not_found
      end
      companion_on(owner: "DemoUser:#{@other.id}") do
        get "#{base}/outbox", params: { after: 0 }
        assert_response :not_found, 'another owner'
        assert_empty response.body
      end
      assert_equal 0, File.read(session_dir_path.join('inbox.jsonl').to_s).to_s.count("\n") if File.exist?(session_dir_path.join('inbox.jsonl').to_s)
    end

    def session_dir_path
      @root.join("tmp/handover/companion/sessions/#{@game.id}")
    end

    test 'the outbox serves only allowed kinds after the given seq, never cmd, and 204 when nothing is new' do
      companion_on do
        claim!
        write_outbox([
          { seq: 1, kind: 'say', text: 'Look by the lift.' },
          { seq: 2, kind: 'cmd', epoch: 0, steps: [{ op: 'interact', id: 'safe1' }] },
          { seq: 3, kind: 'script', text: 'x' },
          'not json at all',
          JSON.generate({ seq: 4, kind: 'say', text: 'y' * 2000, pad: 'z' * 3000 }),
          { seq: 5, kind: 'ask', text: 'Did that read clearly?', onclick: 'x' }
        ])
        get "#{base}/outbox", params: { after: 0 }
        body = json_ok!
        assert_equal 'no-store', response.headers['Cache-Control']
        assert_equal '5', response.headers['X-Be-Outbox-Seq']
        assert_equal [1, 5], body['lines'].map { |l| l['seq'] }
        assert_equal 5, body['last_seq']
        assert_not_includes response.body, 'cmd'
        assert_not_includes response.body, 'onclick'
        get "#{base}/outbox", params: { after: 1 }
        assert_equal [5], json_ok!['lines'].map { |l| l['seq'] }
        [5, 57].each do |after|
          get "#{base}/outbox", params: { after: after }
          assert_response :no_content
          assert_empty response.body
          assert_equal '5', response.headers['X-Be-Outbox-Seq'], "after #{after}"
        end
        get "#{base}/status"
        assert_equal 5, json_ok!['outbox_seq']
      end
    end

    test 'no outbox yet is 204; a hostile after is 400' do
      companion_on do
        claim!
        get "#{base}/outbox", params: { after: 0 }
        assert_response :no_content
        assert_equal '0', response.headers['X-Be-Outbox-Seq']
        ['-1', 'abc', '1e3', '01', '1.5', '../1', '9' * 19, ''].each do |after|
          get "#{base}/outbox", params: { after: after }
          assert_response :bad_request, after.inspect
          assert_equal({ 'ok' => false, 'error' => 'bad_after' }, response.parsed_body)
        end
        get "#{base}/outbox?after[]=1"
        assert_response :bad_request
        get "#{base}/outbox"
        assert_response :no_content, 'no after means from the start'
      end
    end

    test 'a symlinked outbox is not followed' do
      companion_on do
        claim!
        planted = @root.join('planted.jsonl').to_s
        File.write(planted, "#{JSON.generate({ seq: 1, kind: 'say', text: 'planted' })}\n")
        File.symlink(planted, session_dir.join('outbox.jsonl').to_s)
        get "#{base}/outbox", params: { after: 0 }
        assert_response :no_content
        assert_equal '0', response.headers['X-Be-Outbox-Seq']
        get "#{base}/status"
        assert_equal 0, json_ok!['outbox_seq']
      end
    end

    test 'guide lines that name a game secret or a flag shape are masked on the way out' do
      companion_on do
        claim!
        write_outbox([{ seq: 1, kind: 'say', text: "The safe code is #{PIN}" }, { seq: 2, kind: 'say', text: 'flag{abc}' }])
        get "#{base}/outbox", params: { after: 0 }
        assert_not_includes response.body, PIN
        assert_not_includes response.body, 'flag{abc}'
        assert_equal 2, json_ok!['lines'].size
      end
    end

    test 'status and the outbox header report the heartbeat age' do
      companion_on do
        claim!
        get "#{base}/outbox", params: { after: 0 }
        assert_equal 'none', response.headers['X-Be-Guide-Age']
        alive = session_dir.join('guide.alive').to_s
        File.write(alive, '')
        File.utime(Time.now - 50, Time.now - 50, alive)
        get "#{base}/status"
        body = json_ok!
        assert_equal false, body['listening']
        assert_includes 50..52, body['guide_age']
        get "#{base}/outbox", params: { after: 0 }
        assert_includes %w[50 51 52], response.headers['X-Be-Guide-Age']
        File.utime(Time.now, Time.now, alive)
        get "#{base}/status"
        assert_equal true, json_ok!['listening']
      end
    end

    test 'say saves a masked question with context and an inbox line under 1 KB' do
      companion_on do
        claim!
        post_say({ text: "is #{PIN} the code? <script>x</script>\u2028" + ('long ' * 300), context: { room: 'lobby', minigame: { id: 'notes', text: "PIN #{PIN}" } } })
        body = json_ok!(:created)
        said = body.delete('text')
        assert_equal({ 'ok' => true, 'n' => 1, 'seq' => 1, 'listening' => false }, body)
        assert_includes said, '[masked]'
        assert_not_includes said, PIN
        assert_equal JSON.parse(File.read(session_dir_path.join('items/1.json').to_s))['text'], said, 'the text as saved'
        assert_pin_not_saved
        inbox = File.read(session_dir_path.join('inbox.jsonl').to_s)
        assert_operator inbox.bytesize, :<=, 1024
        assert_equal 1, inbox.count("\n")
        line = JSON.parse(inbox)
        assert_equal 'say', line['kind']
        assert_equal 'lobby', line['room']
        item = JSON.parse(File.read(session_dir_path.join('items/1.json').to_s))
        assert_equal 'say', item['via']
        assert_includes item['text'], '<script>x</script>'
        assert_equal 'notes', item['ctx']['minigame']['id']

        File.write(session_dir_path.join('guide.alive').to_s, '')
        post_say({ text: 'and now?' })
        assert_equal true, json_ok!(:created)['listening']
      end
    end

    test 'say refuses bad input with nothing saved' do
      companion_on do
        claim!
        [[{}, 422, 'bad_text'], [{ text: 5 }, 422, 'bad_text'], [{ text: '   ' }, 422, 'empty'],
         [{ text: 'x' * 2001 }, 422, 'text_too_long'], [{ text: 'hi', context: [1] }, 422, 'bad_context'],
         [{ text: 'hi', context: { big: 'x' * 70_000 } }, 413, 'context_too_large'],
         ['[1,2]', 400, 'bad_json'], ['{"text":', 400, 'bad_json']].each do |body, code, error|
          post_say(body)
          assert_response code, body.inspect[0, 60]
          assert_equal error, response.parsed_body['error']
        end
        post_say({ text: 'hi' }, type: 'application/json')
        assert_response :unsupported_media_type
        assert_empty session_files.grep(/items|inbox/)
      end
    end

    test 'thirty questions a minute, then 429; feedback keeps its own bucket' do
      companion_on do
        claim!
        30.times { post_say({ text: 'q' }); assert_response :created }
        post_say({ text: 'q' })
        assert_response :too_many_requests
        post_feedback({ kind: 'idea' })
        assert_response :created
      end
    end

    # --- slice 3: story beats and the guide's questions setting ---

    def post_companion(route, body, type: 'application/x-be-companion', headers: {}, env: {})
      post "#{base}/#{route}", params: body.is_a?(String) ? body : body.to_json,
                               headers: { 'CONTENT_TYPE' => type }.merge(headers), env: env
    end

    def post_beat(body, **opts)
      post_companion('beat', body, **opts)
    end

    def post_setting(body, **opts)
      post_companion('setting', body, **opts)
    end

    def inbox_lines
      path = session_dir_path.join('inbox.jsonl').to_s
      File.exist?(path) ? File.readlines(path).map { |l| JSON.parse(l) } : []
    end

    BEAT = { event: 'room_entered', room: 'lobby' }.freeze
    SETTING = { proactive: 'quiet' }.freeze

    # empty: false for an unrouted path, which Rails answers with its own error page.
    def assert_both_404(label, empty: true, **opts)
      { 'beat' => BEAT, 'setting' => SETTING }.each do |route, body|
        post_companion(route, body, **opts)
        assert_response :not_found, "#{route}: #{label}"
        assert_empty response.body, "#{route}: #{label}" if empty
      end
    end

    test 'beat and setting are not routed with the companion off' do
      assert_both_404('switch off', empty: false)
      companion_on(switch: '0') { assert_both_404('switch 0', empty: false) }
      assert_empty session_files
    end

    test 'beat and setting are an empty 404 to everyone but the owner on their own game' do
      other_game = make_game(@other)
      companion_on do
        write_token
        assert_both_404('no cookie')
        claim!
        assert_both_404('from the LAN', env: LAN)
        assert_both_404('forged forwarding', env: LAN, headers: { 'X-Forwarded-For' => '127.0.0.1' })
        [other_game.id, "#{@game.id}abc", '0', '-1'].each do |id|
          { 'beat' => BEAT, 'setting' => SETTING }.each do |route, body|
            post "/break_escape/games/#{id}/companion/#{route}", params: body.to_json,
                                                                 headers: { 'CONTENT_TYPE' => BreakEscape::CompanionController::BODY_TYPE }
            assert_response :not_found, "#{route} on game #{id}"
          end
        end
        @dev = false
        assert_both_404('not development')
      end
      [nil, "DemoUser:#{@other.id}", "User:#{@owner.id}", 'nonsense'].each do |owner|
        companion_on(owner: owner) { assert_both_404("owner #{owner.inspect}") }
      end
      assert_empty session_files
      assert_not File.exist?(@root.join("tmp/handover/companion/sessions/#{other_game.id}").to_s)
    end

    test 'a tokenless beat or setting is 404 for a non-owner and 422 for the owner, and the token is accepted' do
      with_csrf do
        companion_on(owner: "DemoUser:#{@other.id}") { assert_both_404('gate before CSRF') }
        companion_on do
          claim!
          post_beat(BEAT)
          assert_response :unprocessable_entity
          post_setting(SETTING)
          assert_response :unprocessable_entity
          assert_empty session_files
          get "/break_escape/games/#{@game.id}"
          token = response.body[/<meta name="csrf-token" content="([^"]+)"/, 1]
          post_beat(BEAT, headers: { 'X-CSRF-Token' => token })
          assert_response :created
          post_setting(SETTING, headers: { 'X-CSRF-Token' => token })
          assert_response :created
        end
      end
    end

    test 'a beat is one inbox line of ids; room_entered is marked first' do
      companion_on do
        claim!
        post_beat(BEAT)
        assert_equal({ 'ok' => true, 'seq' => 1 }, json_ok!(:created))
        post_beat({ event: 'task_complete', task: 'open_safe', aim: 'get_in', room: 'lobby' })
        post_beat({ event: 'mission_end' })
        assert_response :created
        lines = inbox_lines.map { |l| l.except('t') }
        assert_equal({ 'seq' => 1, 'kind' => 'event', 'driver' => 'owner', 'event' => 'room_entered', 'room' => 'lobby',
                       'first' => true }, lines[0])
        assert_equal({ 'seq' => 2, 'kind' => 'event', 'driver' => 'owner', 'event' => 'task_complete',
                       'task' => 'open_safe', 'aim' => 'get_in', 'room' => 'lobby' }, lines[1])
        assert_equal 'mission_end', lines[2]['event']
        assert File.exist?(session_dir_path.join('meta.json').to_s)
      end
    end

    test 'hostile beats are refused with nothing written' do
      companion_on do
        claim!
        bad = [
          {}, { event: 'script', room: 'lobby' }, { event: ['room_entered'], room: 'lobby' }, { event: nil },
          { event: 'room_entered' }, { event: 'room_entered', room: 'lobby', text: 'x' },
          { event: 'room_entered', room: 'lobby', first: false }, { event: 'room_entered', room: 'lobby', kind: 'say' },
          { event: 'room_entered', room: 'lobby', seq: 99 }, { event: 'room_entered', npc: 'dana' },
          { event: 'room_entered', room: 7 }, { event: 'room_entered', room: nil }, { event: 'room_entered', room: true },
          { event: 'room_entered', room: ['lobby'] }, { event: 'room_entered', room: { id: 'lobby' } },
          { event: 'room_entered', room: '' }, { event: 'room_entered', room: 'a' * 65 },
          { event: 'room_entered', room: '../x' }, { event: 'room_entered', room: 'a/b' },
          { event: 'room_entered', room: '..' }, { event: 'room_entered', room: '<script>alert(1)</script>' },
          { event: 'room_entered', room: "lobby\n" }, { event: 'room_entered', room: "lobby\nevil" },
          { event: 'room_entered', room: "lobby\u2028x" }, { event: 'room_entered', room: "lobby\u0000" },
          { event: 'room_entered', room: 'two words' }, { event: 'mission_end', npc: 'dana' }
        ]
        bad.each do |body|
          post_beat(body)
          assert_response :unprocessable_entity, body.inspect
          assert_equal({ 'ok' => false, 'error' => 'bad_beat' }, response.parsed_body)
        end
        ['[1]', '"room_entered"', '{"event":', '', "{\"event\":#{'[' * 40}#{']' * 40}}"].each do |raw|
          post_beat(raw)
          assert_response :bad_request, raw[0, 30]
        end
        post_beat(BEAT, type: 'application/json')
        assert_response :unsupported_media_type
        post_beat({ event: 'room_entered', room: 'x' * 2000 })
        assert_response :payload_too_large
        post_beat(BEAT, env: { 'CONTENT_LENGTH' => (C::BEAT_BODY_MAX + 1).to_s })
        assert_response :payload_too_large
        post_beat(BEAT, env: { 'CONTENT_LENGTH' => 'abc' })
        assert_response :length_required
        assert_empty session_files
      end
    end

    test 'a beat id that is a game secret is masked, and keys are never masked' do
      companion_on do
        claim!
        post_beat({ event: 'room_entered', room: PIN })
        assert_response :created
        assert_equal '[masked]', inbox_lines.last['room']
        assert_pin_not_saved
        C::Masker.stub(:for_game, ->(_) { C::Masker.new(%w[room room_entered first]) }) { post_beat(BEAT) }
        assert_response :created
        line = inbox_lines.last
        assert_equal %w[room_entered lobby], line.values_at('event', 'room')
        assert_equal true, line['first']
      end
    end

    test 'sixty beats a minute, then 429; refused beats do not count' do
      companion_on do
        claim!
        post_beat({ event: 'nope' })
        C::BEAT_PER_MINUTE.times { post_beat(BEAT); assert_response :created }
        post_beat(BEAT)
        assert_response :too_many_requests
        assert_equal C::BEAT_PER_MINUTE, inbox_lines.size
        post_setting(SETTING)
        assert_response :created, 'settings have their own bucket'
      end
    end

    test 'the setting persists, status shows it, and Off writes no beats' do
      companion_on do
        claim!
        post_setting({ proactive: 'off' })
        assert_equal({ 'ok' => true, 'seq' => 1, 'proactive' => 'off' }, json_ok!(:created))
        get "#{base}/status"
        assert_equal 'off', json_ok!['proactive']
        assert_equal({ 'proactive' => 'off' }, JSON.parse(File.read(session_dir_path.join('settings.json').to_s)))
        assert_equal %w[setting owner off], inbox_lines.last.values_at('kind', 'driver', 'proactive')
        3.times do
          post_beat(BEAT)
          assert_response :no_content
          assert_empty response.body
        end
        assert_equal 1, inbox_lines.size, 'Off writes no beats'
        %w[quiet on].each do |value|
          post_setting({ proactive: value })
          assert_response :created
          get "#{base}/status"
          assert_equal value, json_ok!['proactive']
          post_beat(BEAT)
          assert_response :created, value
        end
        assert_empty session_files.grep(/\.new\z/)
      end
    end

    test 'hostile settings are refused with nothing written' do
      companion_on do
        claim!
        [{}, { proactive: 'loud' }, { proactive: 'OFF' }, { proactive: 'off ' }, { proactive: "off\n" },
         { proactive: nil }, { proactive: true }, { proactive: 0 }, { proactive: ['off'] },
         { proactive: { value: 'off' } }, { proactive: '<b>on</b>' }, { proactive: '../on' },
         { proactive: 'off', extra: 1 }, { setting: 'off' }].each do |body|
          post_setting(body)
          assert_response :unprocessable_entity, body.inspect
          assert_equal({ 'ok' => false, 'error' => 'bad_setting' }, response.parsed_body)
        end
        ['["off"]', '"off"', '{"proactive":', ''].each do |raw|
          post_setting(raw)
          assert_response :bad_request, raw
        end
        post_setting(SETTING, type: 'text/plain')
        assert_response :unsupported_media_type
        post_setting({ proactive: 'x' * 2000 })
        assert_response :payload_too_large
        assert_empty session_files
      end
    end

    test 'twenty setting changes a minute, then 429' do
      companion_on do
        claim!
        C::SETTING_PER_MINUTE.times { post_setting(SETTING); assert_response :created }
        post_setting({ proactive: 'off' })
        assert_response :too_many_requests
        get "#{base}/status"
        assert_equal 'quiet', json_ok!['proactive']
      end
    end

    test 'a symlinked or non-file settings.json is not followed: status says on and saving is 409' do
      companion_on do
        claim!
        planted = @root.join('planted.json').to_s
        File.write(planted, '{"proactive":"off"}')
        path = session_dir.join('settings.json').to_s
        [-> { File.symlink(planted, path) }, -> { File.symlink(@root.join('nowhere').to_s, path) },
         -> { Dir.mkdir(path) }].each_with_index do |plant, i|
          plant.call
          get "#{base}/status"
          assert_equal 'on', json_ok!['proactive'], "case #{i}"
          post_setting({ proactive: 'quiet' })
          assert_response :conflict, "case #{i}"
          assert_equal 'folder_refused', response.parsed_body['error']
          File.rename(path, "#{path}.#{i}")
        end
        assert_equal '{"proactive":"off"}', File.read(planted)
        assert_not File.exist?(@root.join('nowhere').to_s)
        assert_empty inbox_lines
      end
    end

    test 'a garbled settings.json reads as on' do
      companion_on do
        claim!
        ['', 'off', '"off"', '[1]', 'null', '{"proactive":"loud"}', "\xff\xfe".b].each do |raw|
          File.binwrite(session_dir.join('settings.json').to_s, raw)
          get "#{base}/status"
          assert_equal 'on', json_ok!['proactive'], raw.inspect
        end
      end
    end

    # --- slice 4: control (S1_CONTRACT.md "Slice 4: control") ---

    TAB = '0f8fad5b-d9cb-469f-a165-70867728950e'.freeze
    TAB2 = '1f8fad5b-d9cb-469f-a165-70867728950e'.freeze
    GOAL = { 'type' => 'next_conversation' }.freeze

    def post_control(body, **opts)
      post_companion('control', body, **opts)
    end

    def control_file
      session_dir_path.join('control.json').to_s
    end

    def control_json
      JSON.parse(File.read(control_file))
    end

    def edit_control
      state = control_json
      yield state
      File.write(control_file, JSON.generate(state))
    end

    def hand_over(epoch: 0, tab: TAB)
      post_control({ action: 'hand_over', epoch: epoch, tab: tab, goal: GOAL, pace: 'watch' })
      json_ok!
    end

    def control_lines
      inbox_lines.select { |l| %w[control goal step].include?(l['kind']) }
    end

    def cmd_line(seq, epoch, handover, steps: [{ op: 'moveToNear', id: 'safe1' }], **extra)
      { seq: seq, kind: 'cmd', epoch: epoch, handover: handover, steps: steps }.merge(extra)
    end

    def take_back_body
      { action: 'take_back', why: 'button' }
    end

    test 'control is not routed with the companion off, and is an empty 404 to everyone but the owner' do
      post_control(take_back_body)
      assert_response :not_found
      other_game = make_game(@other)
      companion_on do
        write_token
        post_control(take_back_body)
        assert_response :not_found, 'no cookie'
        assert_empty response.body
        claim!
        post_control(take_back_body, env: LAN)
        assert_response :not_found, 'LAN'
        assert_empty response.body
        post_control(take_back_body, env: LAN, headers: { 'X-Forwarded-For' => '127.0.0.1' })
        assert_response :not_found, 'forged forwarding'
        post "#{base(other_game)}/control", params: take_back_body.to_json, headers: { 'CONTENT_TYPE' => 'application/x-be-companion' }
        assert_response :not_found, "another player's game"
        assert_empty response.body
        @dev = false
        post_control({ action: 'hand_over', epoch: 0, tab: TAB, goal: GOAL, pace: 'watch' })
        assert_response :not_found, 'not development'
        assert_empty response.body
      end
      [nil, "DemoUser:#{@other.id}", "User:#{@owner.id}"].each do |owner|
        companion_on(owner: owner) do
          post_control(take_back_body)
          assert_response :not_found, owner.inspect
          assert_empty response.body
        end
      end
      assert_empty session_files
    end

    test 'a tokenless control post is 404 for a non-owner and 422 for the owner; type and size are checked' do
      with_csrf do
        companion_on(owner: "DemoUser:#{@other.id}") do
          post_control(take_back_body)
          assert_response :not_found
          assert_empty response.body
        end
        companion_on do
          claim!
          post_control(take_back_body)
          assert_response :unprocessable_entity
        end
      end
      companion_on do
        claim!
        post_control(take_back_body, type: 'application/json')
        assert_equal({ 'ok' => false, 'error' => 'bad_content_type' }, json_ok!(:unsupported_media_type))
        post_control({ action: 'take_back', why: 'x' * 5000 })
        assert_equal({ 'ok' => false, 'error' => 'too_large' }, json_ok!(:payload_too_large))
        post_control('{"action":"take_back"')
        assert_equal 'bad_json', json_ok!(:bad_request)['error']
        assert_not File.exist?(control_file)
      end
    end

    test 'hand over: the guide holds at epoch 1; a second or stale hand-over is 409; status and inbox say so' do
      companion_on do
        claim!
        body = hand_over
        assert_equal 'guide', body['holder']
        assert_equal 1, body['epoch']
        assert_match(/\A[0-9a-f]{16}\z/, body['handover'])
        assert_equal 0o600, File.stat(control_file).mode & 0o777
        state = control_json
        assert_equal [TAB, GOAL, 'watch', nil], state.values_at('tab', 'goal', 'pace', 'reason')
        assert_equal({ 'kind' => 'control', 'holder' => 'guide', 'epoch' => 1, 'handover' => body['handover'], 'goal' => GOAL,
                       'pace' => 'watch' }, control_lines.last.except('seq', 't'))
        get "#{base}/status", params: { tab: TAB }
        status = json_ok!
        assert_equal ['guide', 1, body['handover'], GOAL], status.values_at('holder', 'epoch', 'handover', 'goal')

        post_control({ action: 'hand_over', epoch: 1, tab: TAB2, goal: GOAL, pace: 'watch' })
        assert_equal({ 'ok' => false, 'error' => 'stale', 'epoch' => 1 }, json_ok!(:conflict), 'the guide already holds')
        post_control({ action: 'hand_over', epoch: 0, tab: TAB2, goal: GOAL, pace: 'watch' })
        assert_response :conflict
        assert_equal body['handover'], control_json['handover'], 'unchanged'
        assert_equal 1, control_lines.size
      end
    end

    test 'thirty hand-overs a minute, then 429; take_back is never rate limited' do
      companion_on do
        claim!
        30.times do
          post_control({ action: 'hand_over', epoch: 99, tab: TAB, goal: GOAL, pace: 'watch' })
          assert_response :conflict
        end
        post_control({ action: 'hand_over', epoch: 0, tab: TAB, goal: GOAL, pace: 'watch' })
        assert_equal({ 'ok' => false, 'error' => 'rate' }, json_ok!(:too_many_requests))
        40.times do
          post_control({ action: 'take_back', why: 'key' })
          assert_response :ok
        end
        post_feedback({ text: 'still saves' })
        assert_response :created, 'feedback keeps its own bucket'
      end
    end

    test 'take_back wins whatever its epoch, tab or why; while the owner holds it changes nothing' do
      companion_on do
        claim!
        post_control(take_back_body)
        assert_equal({ 'ok' => true, 'holder' => 'owner', 'epoch' => 0, 'handover' => nil }, json_ok!)
        assert_not File.exist?(control_file), 'a no-op writes nothing'
        assert_empty control_lines

        hand_over
        post_control({ action: 'take_back', epoch: -5, tab: '../x', why: 'nonsense' })
        assert_equal({ 'ok' => true, 'holder' => 'owner', 'epoch' => 2, 'handover' => nil }, json_ok!)
        assert_equal({ 'kind' => 'control', 'holder' => 'owner', 'epoch' => 2, 'why' => 'unknown' }, control_lines.last.except('seq', 't'))
        assert_equal 'unknown', control_json['reason']
        post_control({ action: 'take_back', why: 'key' })
        assert_equal 2, json_ok!['epoch'], 'no-op while the owner holds'
        assert_equal 2, control_lines.size

        hand_over(epoch: 2)
        [{ epoch: 1.5 }, { epoch: '01' }, { epoch: 10**19 }, { tab: 'é' * 36 }, { why: ['key'] }, { why: nil }, {}].each_with_index do |extra, i|
          post_control({ action: 'take_back' }.merge(extra))
          assert_equal 'owner', json_ok!['holder'], extra.inspect
          hand_over(epoch: 4 + (2 * i))
        end
        post_control({ action: 'take_back', why: 'other-tab' })
        assert_equal 'other-tab', control_lines.last['why']
      end
    end

    test 'a reload take_back leaves a freshly seen holder alone; a quiet one has lapsed' do
      companion_on do
        claim!
        handover = hand_over['handover']
        post_control({ action: 'take_back', why: 'reload', tab: TAB2 })
        assert_equal({ 'ok' => true, 'holder' => 'guide', 'epoch' => 1, 'handover' => handover }, json_ok!)
        edit_control { |s| s['seen'] = Time.now.to_f - 6 }
        post_control({ action: 'take_back', why: 'reload' })
        body = json_ok!
        assert_equal ['owner', 2], body.values_at('holder', 'epoch')
        assert_equal [['control', 'owner', 2, 'lapse']], control_lines.drop(1).map { |l| l.values_at('kind', 'holder', 'epoch', 'why') }
      end
    end

    test 'hand_back only from the holding tab and hand-over; a step reason is masked' do
      companion_on do
        claim!
        handover = hand_over['handover']
        good = { action: 'hand_back', epoch: 1, tab: TAB, handover: handover, why: 'goal' }
        [{ tab: TAB2 }, { handover: 'f' * 16 }, { epoch: 0 }, { epoch: 2 }].each do |bad|
          post_control(good.merge(bad))
          assert_equal({ 'ok' => false, 'error' => 'stale', 'epoch' => 1 }, json_ok!(:conflict), bad.inspect)
        end
        post_control(good.merge(step: { op: 'interact', ok: false, reason: "PIN pad wants #{PIN}" }, why: 'step-failed'))
        assert_equal({ 'ok' => true, 'holder' => 'owner', 'epoch' => 2, 'handover' => nil }, json_ok!)
        line = control_lines.last
        assert_equal ['step', false, 'interact', 'step-failed', 2], line.values_at('kind', 'ok', 'op', 'why', 'epoch')
        assert_includes line['reason'], '[masked]'
        assert_not_includes File.read(session_dir_path.join('inbox.jsonl').to_s), PIN
        post_control(good.merge(epoch: 2))
        assert_response :conflict, 'the owner holds now'

        handover = hand_over(epoch: 2)['handover']
        post_control(good.merge(epoch: 3, handover: handover))
        json_ok!
        assert_equal({ 'kind' => 'goal', 'why' => 'goal', 'epoch' => 4 }, control_lines.last.except('seq', 't'))
      end
    end

    test 'a guide unseen for 5 s lapses; only the holding tab keeps it alive' do
      companion_on do
        claim!
        hand_over
        edit_control { |s| s['seen'] = Time.now.to_f - 4 }
        get "#{base}/status", params: { tab: TAB }
        assert_equal 'guide', json_ok!['holder']
        assert_operator control_json['seen'], :>, Time.now.to_f - 2, 'the holding tab refreshed seen'

        edit_control { |s| s['seen'] = Time.now.to_f - 4 }
        get "#{base}/status", params: { tab: TAB2 }
        assert_equal 'guide', json_ok!['holder']
        assert_operator control_json['seen'], :<, Time.now.to_f - 3, 'another tab does not refresh seen'
        edit_control { |s| s['seen'] = Time.now.to_f - 6 }
        get "#{base}/status", params: { tab: TAB2 }
        assert_equal ['owner', 2, nil, nil], json_ok!.values_at('holder', 'epoch', 'handover', 'goal')
        assert_equal 'lapse', control_json['reason']

        hand_over(epoch: 2)
        edit_control { |s| s['seen'] = Time.now.to_f - 6 }
        get "#{base}/status", params: { tab: TAB }
        assert_equal ['owner', 4], json_ok!.values_at('holder', 'epoch'), 'the holding tab after silence finds it lapsed'

        hand_over(epoch: 4)
        edit_control { |s| s['seen'] = Time.now.to_f - 6 }
        get "#{base}/outbox", params: { after: 0 }
        assert_equal %w[owner 6], [response.headers['X-Be-Holder'], response.headers['X-Be-Epoch']], 'outbox runs the lapse too'
        assert_equal(%w[lapse lapse lapse], control_lines.select { |l| l['holder'] == 'owner' }.map { |l| l['why'] })
      end
    end

    test 'bad control fields are 422 for hand_over and hand_back' do
      companion_on do
        claim!
        hand = { action: 'hand_over', epoch: 0, tab: TAB, goal: GOAL, pace: 'watch' }
        bad = [{ action: 'eval' }, { action: nil }, { goal: { type: 'next_room' } }, { goal: 'next_conversation' },
               { goal: { type: 'next_conversation', id: 'aim:x' } }, { pace: 'fast' }, { pace: nil },
               { tab: '../0f8fad5b-d9cb-469f-a165-7086772895' }, { tab: "#{TAB}0" }, { tab: 'é' * 36 }, { tab: TAB.upcase },
               { epoch: -1 }, { epoch: 1e3 }, { epoch: '01' }, { epoch: '0' }, { epoch: 10**18 }, { epoch: nil }]
        bad.each do |b|
          post_control(hand.merge(b))
          assert_equal({ 'ok' => false, 'error' => 'bad_control' }, json_ok!(:unprocessable_entity), b.inspect)
        end
        post_control(hand.except(:goal))
        assert_response :unprocessable_entity
        post_control(hand.to_json.sub('"epoch":0', '"epoch":01'))
        assert_response :bad_request, 'a leading zero is not JSON'

        handover = hand_over['handover']
        back = { action: 'hand_back', epoch: 1, tab: TAB, handover: handover, why: 'goal' }
        [{ why: 'bored' }, { why: nil }, { handover: handover.upcase }, { handover: 'abc' }, { epoch: -1 }, { epoch: 1.0 },
         { tab: TAB2.sub('1', 'g') }, { step: { op: 'eval', ok: false, reason: 'x' } }, { step: { op: 'interact', ok: 'no', reason: 'x' } },
         { step: { op: 'interact', ok: false, reason: 'x' * 201 } }, { step: { op: 'interact', ok: false } },
         { step: { op: 'interact', ok: false, reason: 'x', extra: 1 } }].each do |b|
          post_control(back.merge(b))
          assert_equal({ 'ok' => false, 'error' => 'bad_control' }, json_ok!(:unprocessable_entity), b.inspect)
        end
        assert_equal 'guide', control_json['holder'], 'nothing changed'
      end
    end

    test 'a garbled control.json is 409 except to take_back, which replaces it; a symlink or folder is always refused' do
      companion_on do
        claim!
        session_dir
        File.write(control_file, '{"holder":"guide","epoch":41,"handover":"nothex"')
        get "#{base}/status"
        assert_equal 'folder_refused', json_ok!(:conflict)['error']
        post_control({ action: 'hand_over', epoch: 41, tab: TAB, goal: GOAL, pace: 'watch' })
        assert_response :conflict
        get "#{base}/outbox"
        assert_response :conflict
        post_control({ action: 'take_back' })
        assert_equal({ 'ok' => true, 'holder' => 'owner', 'epoch' => 42, 'handover' => nil }, json_ok!)
        assert_equal 0o600, File.stat(control_file).mode & 0o777
        File.binwrite(control_file, "\xff\xfe".b)
        post_control({ action: 'take_back' })
        assert_equal 'folder_refused', json_ok!(:conflict)['error'], 'no epoch to read: never back to 1'
        assert_equal "\xff\xfe".b, File.binread(control_file)
        ['{"epoch":1234567890123456789,', '{"holder":"guide","epoch":4'].each do |garbled|
          File.write(control_file, garbled)
          post_control({ action: 'take_back' })
          assert_response :conflict
          assert_equal garbled, File.read(control_file)
        end

        planted = @root.join('planted.json').to_s
        File.write(planted, '{"holder":"owner","epoch":3}')
        File.delete(control_file)
        File.symlink(planted, control_file)
        post_control({ action: 'take_back' })
        assert_equal 'folder_refused', json_ok!(:conflict)['error']
        get "#{base}/status"
        assert_response :conflict
        assert_equal '{"holder":"owner","epoch":3}', File.read(planted)
        File.delete(control_file)
        Dir.mkdir(control_file)
        post_control({ action: 'take_back' })
        assert_response :conflict
        assert File.directory?(control_file)
      end
    end

    test 'the outbox serves cmd only for the current hand-over while the guide holds' do
      companion_on do
        claim!
        session_dir
        write_outbox([cmd_line(1, 0, '0123456789abcdef')])
        get "#{base}/outbox", params: { after: 0 }
        assert_response :no_content
        assert_equal %w[owner 0], [response.headers['X-Be-Holder'], response.headers['X-Be-Epoch']]

        handover = hand_over['handover']
        old = '0123456789abcdef'
        write_outbox([
          cmd_line(1, 1, handover, note: "<script>x</script> the code is #{PIN}", goal: GOAL),
          cmd_line(2, 1, old),
          cmd_line(3, 0, handover),
          cmd_line(4, 1, handover, steps: [{ op: 'eval', code: '1' }]),
          cmd_line(5, 1, handover, steps: [{ op: 'debugKO' }]),
          cmd_line(6, 1, handover, steps: [{ op: 'mg', type: 'x' }]),
          cmd_line(7, 1, handover, steps: [{ op: 'clickAt', x: 1, y: 2 }]),
          cmd_line(8, 1, handover, steps: [{ op: 'walk', dir: 'up', ms: 500 }, { op: 'walk', dir: 'up', ms: 5000 }]),
          cmd_line(9, 1, handover, steps: Array.new(13) { { op: 'pressKey', key: 'e' } }),
          cmd_line(10, 1, handover, steps: [{ op: 'interact', id: 'safe1', onclick: 'x' }]),
          cmd_line(11, 1, handover, extra: 1),
          cmd_line(12, 1, handover, steps: [{ op: 'wait', for: 'movement' }, { op: 'enterRoom', room: 'lobby' }]),
          { seq: 13, kind: 'handback', why: 'Over to you.', epoch: 1 }
        ])
        get "#{base}/outbox", params: { after: 0 }
        body = json_ok!
        assert_equal %w[guide 1], [response.headers['X-Be-Holder'], response.headers['X-Be-Epoch']]
        assert_equal [1, 12, 13], body['lines'].map { |l| l['seq'] }
        first = body['lines'].first
        assert_equal %w[epoch goal handover kind note seq steps], first.keys.sort - ['t']
        assert_not_includes response.body, '<script>'
        assert_not_includes response.body, PIN
        assert_includes first['note'], '[masked]'
        assert_equal [{ 'op' => 'moveToNear', 'id' => 'safe1' }], first['steps']

        post_control(take_back_body)
        get "#{base}/outbox", params: { after: 0 }
        assert_equal [13], json_ok!['lines'].map { |l| l['seq'] }, 'no cmd after a take-back; handback still served'
        assert_equal %w[owner 2], [response.headers['X-Be-Holder'], response.headers['X-Be-Epoch']]
        get "#{base}/outbox", params: { after: 13 }
        assert_response :no_content
        assert_equal 'owner', response.headers['X-Be-Holder']
      end
    end

    test 'feedback and say take driver guide and a step op; anything else is 422' do
      companion_on do
        claim!
        post_feedback({ text: 'walked into a wall', driver: 'guide', step: 'walk' })
        assert_response :created
        item = JSON.parse(File.read(session_dir_path.join('items/1.json').to_s))
        assert_equal %w[guide walk], item.values_at('driver', 'step')
        assert_equal 'guide', inbox_lines.last['driver']
        post_say({ text: 'why there?', driver: 'guide', step: 'moveToNear' })
        assert_response :created
        assert_equal 'guide', JSON.parse(File.read(session_dir_path.join('items/2.json').to_s))['driver']
        post_feedback({ text: 'mine' })
        assert_equal 'owner', JSON.parse(File.read(session_dir_path.join('items/3.json').to_s))['driver']
        [{ driver: 'owner' }, { driver: 'Guide' }, { driver: 1 }].each do |b|
          post_feedback({ text: 'x' }.merge(b))
          assert_equal({ 'ok' => false, 'error' => 'bad_driver' }, json_ok!(:unprocessable_entity), b.inspect)
        end
        [{ step: 'eval' }, { step: { op: 'walk' } }, { step: 'walk ' }].each do |b|
          post_say({ text: 'x' }.merge(b))
          assert_equal({ 'ok' => false, 'error' => 'bad_step' }, json_ok!(:unprocessable_entity), b.inspect)
        end
        assert_equal 3, Dir.children(session_dir_path.join('items').to_s).size
      end
    end

    # --- the page ---

    test 'an ordinary game page holds no trace of the companion, import map included' do
      get "/break_escape/games/#{@game.id}"
      assert_response :ok
      assert_no_match(/companion/i, response.body)
    end

    test 'with the companion on, a non-owner page still holds no trace' do
      companion_on(owner: "DemoUser:#{@other.id}") do
        get "/break_escape/games/#{@game.id}"
        assert_response :ok
        assert_no_match(/companion/i, response.body)
      end
      companion_on do
        write_token
        get "/break_escape/games/#{@game.id}"
        assert_response :ok
        assert_no_match(/companion/i, response.body, 'owner without the cookie')
      end
    end

    test "the owner's page has exactly one nonce'd module tag and nothing else" do
      companion_on do
        claim!
        # The dummy app sets no nonce generator; give this request one, as the host app does.
        key = 'action_dispatch.content_security_policy_nonce_generator'
        env_config = Rails.application.env_config
        old_gen = env_config[key]
        begin
          env_config[key] = ->(_r) { 'n0nceForTest' }
          get "/break_escape/games/#{@game.id}"
        ensure
          env_config[key] = old_gen
        end
        assert_response :ok
        tags = response.body.scan(/<script[^>]*be-companion-script[^>]*>/)
        assert_equal 1, tags.size
        tag = tags.first
        assert_match(/type="module"/, tag)
        assert_includes tag, 'nonce="n0nceForTest"'
        assert_includes tag, %(data-feedback-url="/break_escape/games/#{@game.id}/companion/feedback")
        assert_includes tag, %(data-status-url="/break_escape/games/#{@game.id}/companion/status")
        assert_includes tag, %(data-say-url="/break_escape/games/#{@game.id}/companion/say")
        assert_includes tag, %(data-outbox-url="/break_escape/games/#{@game.id}/companion/outbox")
        assert_includes tag, %(data-beat-url="/break_escape/games/#{@game.id}/companion/beat")
        assert_includes tag, %(data-setting-url="/break_escape/games/#{@game.id}/companion/setting")
        assert_includes tag, %(data-control-url="/break_escape/games/#{@game.id}/companion/control")
        assert_equal 1, response.body.scan('js/companion/').size, 'only the tag names js/companion/'
      end
    end

    test "an owner who can open another player's game gets no tag there" do
      other_game = make_game(@other)
      companion_on do
        claim!
        GamePolicy.class_eval { alias_method :__companion_show, :show?; define_method(:show?) { true } }
        begin
          get "/break_escape/games/#{other_game.id}"
          assert_response :ok
          assert_no_match(/companion/i, response.body)
        ensure
          GamePolicy.class_eval { alias_method :show?, :__companion_show; remove_method :__companion_show }
        end
      end
    end
  end
end
