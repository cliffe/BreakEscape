require 'test_helper'
require_relative '../support/cached_accounts_fixture'
require Rails.root.join('../../tools/playtest/lib/access_leak_scanner').to_s

# Ops S5bc unit 15: the leak scanner's cached-account, account-only and relay-admin rules. One capture per rule that must be
# flagged, and its nearest clean twin. The recorder keeps no request body, so the collect's PC is the `pcId` the server's 200
# answer names (R1-L11). The admin sign-in rows here carry the recorder's `pc` tag ({ pcId }), and every other PC-route row of a scan
# with one carries `pc: null`; an untagged run earns the step by one PC admitting the account or by a `--signin` entry (see the review test).
class AccessLeakScannerHarvestTest < ActiveSupport::TestCase
  BASE = '/break_escape/games/1'.freeze

  # The game readers the scanner reads (the real Game has both).
  class FakeGame
    attr_reader :player_state

    def initialize(cached_at: [])
      @player_state = { 'cachedAt' => cached_at }
    end

    # the cracker's readers, answered neutrally (no proof withheld, nothing cracked, no fact earned)
    def credential_proof_holds?(*)
      true
    end

    def earned_fact_ids
      []
    end

    def crack_token(*)
      'ABCD-EFGH-JKLM-NPQR-STUV-WXYZ'
    end

    def password_held_for?(*)
      false
    end

    private

    def account_admin_at?(npc, pc)
      creds = npc['creds']
      creds.is_a?(Hash) && creds['admin'] == true && BreakEscape::CredentialModel.pc_admits_account?(pc, npc)
    end
  end

  def data
    CachedAccountsFixture.scenario
  end

  def row(body, path:, method: 'GET', status: 200, extra: {})
    { 'method' => method, 'path' => "#{BASE}/#{path}", 'status' => status, 'body' => body }.merge(extra)
  end

  def admin_signin(pc = 'profile_pc', npc = 'dana')
    row({ 'success' => true, 'npcId' => npc, 'username' => 'x', 'displayName' => 'x', 'via' => 'password' },
        path: 'login', method: 'POST', extra: { 'pc' => { 'pcId' => pc } })
  end

  # a row as the server builds it: the account's own display name, username and avatar (R1-L8 ties a credited row to them)
  def collect_row(npc, hash_id, extra = {})
    n = data['rooms']['finance']['npcs'].find { |x| x['id'] == npc }
    { 'npcId' => npc, 'displayName' => n ? (n['displayName'] || npc) : npc, 'username' => n&.dig('creds', 'username') || "u_#{npc}",
      'portrait' => nil, 'avatar' => n && n['avatar'].is_a?(String) ? n['avatar'] : nil, 'hashId' => hash_id }.merge(extra)
  end

  def collect(rows, held: nil, status: 200, pc: 'profile_pc', extra: {})
    body = { 'success' => true, 'pcId' => pc, 'harvested' => rows, 'held' => held || rows, 'keyringRev' => 'b86fb2' }.merge(extra)
    row(body, path: 'harvest_credentials', method: 'POST', status: status)
  end

  PC_ROUTES = %w[login logout lock_session mfa/verify mfa/prompt mfa/approve].freeze

  # A scan with a `pc` tag on any row is of a tagged capture: the recorder writes the key on every POST to a PC route,
  # so every other such row carries `pc: null` (unplaced), and no row is placed by a name given by hand.
  def tagged_run(rows)
    return rows unless rows.any? { |r| r.is_a?(Hash) && r.key?('pc') }

    rows.map do |r|
      pc_route = r.is_a?(Hash) && r['method'] == 'POST' && PC_ROUTES.any? { |route| r['path'].to_s.end_with?("/#{route}") }
      pc_route && !r.key?('pc') ? r.merge('pc' => nil) : r
    end
  end

  def scan(rows, scenario: data, game: nil)
    lines = tagged_run(rows).each_with_index.map { |r, i| ['r.jsonl', i + 1, r] }
    AccessLeakScanner.new(scenario, game: game).scan(lines)
  end

  def hits(findings)
    findings.map { |f| [f.rule, f.owner] }.uniq.sort
  end

  def rules(findings)
    findings.map(&:rule).uniq.sort
  end

  # A GET /keyring answer holding the server's own hash rows (each as the cracker's row check wants it).
  def keyring(*ids, scenario: data)
    scanner = AccessLeakScanner.new(scenario)
    records = scanner.instance_variable_get(:@crack_records)
    entries = ids.map do |id|
      record = records.find { |r| r[:id] == id }
      { 'id' => id, 'kind' => 'hash', 'source' => 'registry', 'label' => scanner.send(:crack_record_label, record[:entry]),
        'account' => scanner.send(:crack_account_block, record[:npc]), 'token' => 'ABCD-EFGH-JKLM-NPQR-STUV-WXYZ',
        'salted' => record[:resolved][:salted], 'status' => 'ready' }
    end
    row({ 'rev' => 2, 'entries' => entries }, path: 'keyring')
  end

  # ---- collect rows ----

  test 'a collect row for a start candidate after an admin sign-in at its PC is clean' do
    assert_empty scan([admin_signin, collect([collect_row('jake', 'hot_jake'), collect_row('dana', 'hot_dana')])])
  end

  test 'a collect row with no admin session earned is flagged, and so is one after the session ended' do
    # R2-L5: the unserved record's id in the uncredited row is a leak of its own
    assert_equal [%w[harvest_unearned account:jake]], hits(scan([collect([collect_row('jake', 'hot_jake')])])).select { |rule, _| rule == 'harvest_unearned' }
    ended = row({ 'success' => true, 'locked' => true, 'pcId' => 'profile_pc' }, path: 'lock_session', method: 'POST')
    assert_includes rules(scan([admin_signin, ended, collect([collect_row('jake', 'hot_jake')])])), 'harvest_unearned'
  end

  test 'an admin session at a PC that does not declare the account earns nothing for it' do
    scenario = data
    scenario['rooms']['finance']['objects'].find { |o| o['id'] == 'it_pc' }['access'] = { 'roles' => %w[it staff] }
    scenario['rooms']['finance']['npcs'].find { |n| n['id'] == 'dana' }['creds']['admin'] = true
    assert_empty scan([admin_signin, collect([collect_row('jake', 'hot_jake')])], scenario: scenario)
    assert_includes rules(scan([admin_signin('it_pc'), collect([collect_row('jake', 'hot_jake')])], scenario: scenario)), 'harvest_unearned'
  end

  test 'a borrow-gated account needs the game record of the borrow' do
    rows = [admin_signin, collect([collect_row('sam', 'hot_sam')])]
    assert_includes rules(scan(rows)), 'harvest_unearned'
    assert_includes rules(scan(rows, game: FakeGame.new)), 'harvest_unearned'
    # R1-L7: the game's record is a floor; the capture must also hold the accepted borrow "done" answer for that PC first
    assert_includes rules(scan(rows, game: FakeGame.new(cached_at: ['profile_pc|sam']))), 'harvest_unearned'
    done = row({ 'pcId' => 'profile_pc', 'guest' => true }, path: 'npc_workaround', method: 'POST')
    handed = row({ 'answers' => [{ 'npcId' => 'sam', 'run' => { 'do' => 'borrow_session', 'pc' => 'profile_pc' } }] }, path: 'npc_frustration', method: 'POST')
    rows = [admin_signin, handed, done, collect([collect_row('sam', 'hot_sam')])]
    assert_empty scan(rows, game: FakeGame.new(cached_at: ['profile_pc|sam']))
    assert_includes rules(scan(rows, game: FakeGame.new(cached_at: ['it_pc|sam']))), 'harvest_unearned'
  end

  test 'a wrong, swapped or invented hashId is flagged; a nil hashId only where the PC has no record' do
    [collect_row('jake', 'hot_dana'), collect_row('jake', 'nope'), collect_row('jake', nil)].each do |bad|
      assert_includes rules(scan([admin_signin, collect([bad])])), 'harvest_unearned', bad.to_s
    end
    scenario = data
    scenario['credentials'].delete('hot_jake')
    assert_empty scan([admin_signin, collect([collect_row('jake', nil)])], scenario: scenario)
  end

  test 'an account no PC declares is flagged even with an admin session' do
    assert_includes rules(scan([admin_signin, collect([collect_row('gary', nil)])])), 'harvest_unearned'
  end

  test 'a held row is judged like a harvested row' do
    assert_includes rules(scan([admin_signin, collect([], held: [collect_row('gary', nil)])])), 'harvest_unearned'
    assert_empty scan([admin_signin, collect([], held: [collect_row('jake', 'hot_jake')])])
  end

  test 'the collect answer must be exactly the server shape' do
    ok = collect_row('jake', 'hot_jake')
    assert_includes rules(scan([admin_signin, collect([ok], extra: { 'password' => 'x' })])), 'harvest_row'
    assert_includes rules(scan([admin_signin, collect([ok.merge('password' => 'x')])])), 'harvest_row'
    assert_includes rules(scan([admin_signin, collect([ok.reject { |k, _| k == 'avatar' }])])), 'harvest_row'
    assert_includes rules(scan([admin_signin, collect([ok], extra: { 'keyringRev' => 'x' })])), 'harvest_row'
    assert_includes rules(scan([admin_signin, collect([ok], status: 422, extra: { 'reason' => 'not_admin' })])), 'harvest_row'
    refusal = row({ 'success' => false, 'reason' => 'not_admin' }, path: 'harvest_credentials', method: 'POST', status: 422)
    assert_empty scan([admin_signin, refusal])
  end

  test 'a hashId key outside a collect answer is flagged' do
    assert_includes rules(scan([row({ 'rows' => [{ 'hashId' => 'hot_jake' }] }, path: 'keyring')])), 'harvest_key'
  end

  # ---- hash rows in the keyring ----

  test 'a harvested hash row in the keyring before the collect that named it is flagged' do
    assert_equal [%w[harvest_hash credential:hot_jake]], hits(scan([keyring('hot_jake')]))
    assert_includes rules(scan([admin_signin, keyring('hot_jake'), collect([collect_row('jake', 'hot_jake')])])), 'harvest_hash'
    assert_empty scan([admin_signin, collect([collect_row('jake', 'hot_jake')]), keyring('hot_jake')])
  end

  test 'a credited collect names only its own hash rows' do
    rows = [admin_signin, collect([collect_row('jake', 'hot_jake')]), keyring('hot_jake', 'hot_dana')]
    assert_equal [%w[harvest_hash credential:hot_dana]], hits(scan(rows))
  end

  # ---- the never list ----

  test 'the never-list keys are flagged anywhere' do
    %w[cachedAccounts cachedAt harvestedAccounts accountKind localTo accountOnly].each do |key|
      assert_includes rules(scan([row({ 'a' => [{ 'b' => { key => [] } }] }, path: 'room/finance')])), 'harvest_key', key
    end
    assert_includes rules(scan([row({ 'objects' => [{ 'creds' => { 'domain' => 'corp.example' } }] }, path: 'scenario')])), 'harvest_key'
    # the nearest clean twin: a domain on a PC object is shown
    assert_empty scan([row({ 'objects' => [{ 'id' => 'profile_pc', 'domain' => 'corp.example' }] }, path: 'room/finance')])
  end

  # ---- account-only ----

  def account_only_scenario
    scenario = data
    scenario['rooms']['finance']['npcs'].find { |n| n['id'] == 'jake' }['accountOnly'] = true
    scenario
  end

  test 'an account-only username or display name before its earning answer is flagged' do
    s = account_only_scenario
    assert_includes hits(scan([row({ 'note' => 'ask jbrooks' }, path: 'room/finance')], scenario: s)), %w[account_only npc:jake/username]
    assert_includes hits(scan([row({ 'note' => 'Jake Brooks was here' }, path: 'room/finance')], scenario: s)), %w[account_only npc:jake/name]
    assert_empty scan([row({ 'note' => 'Jake Brookshire and jbrookstone' }, path: 'room/finance')], scenario: s)
  end

  test 'an account-only room entry or tile is flagged' do
    s = account_only_scenario
    assert_includes hits(scan([row({ 'npcs' => [{ 'id' => 'jake', 'npcType' => 'person' }] }, path: 'room/finance')], scenario: s)), %w[account_only npc:jake/entry]
    assert_includes hits(scan([row({ 'objects' => [{ 'id' => 'profile_pc', 'loginAccounts' => [{ 'npcId' => 'jake' }] }] }, path: 'room/finance')], scenario: s)), %w[account_only npc:jake/tile]
  end

  test 'a credited collect row earns the name and the username; an uncredited one does not' do
    s = account_only_scenario
    row_jake = collect_row('jake', 'hot_jake', 'displayName' => 'Jake Brooks', 'username' => 'jbrooks')
    assert_empty scan([admin_signin, collect([row_jake]), row({ 'note' => 'jbrooks, Jake Brooks' }, path: 'room/finance')], scenario: s)
    found = scan([collect([row_jake])], scenario: s)
    assert_includes rules(found), 'harvest_unearned'
    assert_includes rules(found), 'account_only'
    assert_includes rules(scan([collect([row_jake]), row({ 'note' => 'jbrooks' }, path: 'room/finance')], scenario: s)), 'account_only'
  end

  test 'a collect row for an account-only account carries no picture' do
    s = account_only_scenario
    pic = collect_row('jake', 'hot_jake', 'displayName' => 'Jake Brooks', 'username' => 'jbrooks', 'avatar' => 'jake.png')
    assert_includes rules(scan([admin_signin, collect([pic])], scenario: s)), 'harvest_row'
  end

  # Decided on R1-L2: a proved typed sign-in (via password) earns the username as well as the display name; a keyring sign-in
  # (via credential) earns the name only.
  test 'a typed sign-in earns the display name and username; a keyring sign-in the display name only' do
    s = account_only_scenario
    typed = row({ 'success' => true, 'npcId' => 'jake', 'displayName' => 'Jake Brooks', 'via' => 'password' }, path: 'login', method: 'POST')
    keyring_in = row({ 'success' => true, 'npcId' => 'jake', 'displayName' => 'Jake Brooks', 'via' => 'credential' }, path: 'login', method: 'POST')
    assert_empty scan([typed, row({ 'x' => 'jbrooks, Jake Brooks' }, path: 'room/finance')], scenario: s)
    after = scan([keyring_in, row({ 'x' => 'jbrooks' }, path: 'room/finance')], scenario: s)
    assert_includes hits(after), %w[account_only npc:jake/username]
    refute_includes hits(scan([keyring_in, row({ 'x' => 'Jake Brooks' }, path: 'room/finance')], scenario: s)), %w[account_only npc:jake/name]
    failed = row({ 'success' => false, 'npcId' => 'jake', 'via' => 'password' }, path: 'login', method: 'POST', status: 401)
    assert_includes hits(scan([failed, row({ 'x' => 'Jake Brooks' }, path: 'room/finance')], scenario: s)), %w[account_only npc:jake/name]
    assert_includes hits(scan([failed, row({ 'x' => 'jbrooks' }, path: 'room/finance')], scenario: s)), %w[account_only npc:jake/username]
  end

  test 'a keyring hash row of an account-only account earns the name and the username' do
    s = account_only_scenario
    rows = [admin_signin, collect([collect_row('jake', 'hot_jake', 'displayName' => 'Jake Brooks', 'username' => 'jbrooks')]), keyring('hot_jake')]
    assert_empty scan(rows, scenario: s)
  end

  # ---- relay admin (ruling B) ----

  def relay_scenario(account: 'dana', pc: 'profile_pc', admin: true)
    scenario = data
    scenario['credentials']['invite'] = { 'kind' => 'assist_invite', 'account' => account, 'connectsTo' => pc }
    scenario['rooms']['finance']['npcs'].find { |n| n['id'] == account }['creds']['admin'] = admin
    scenario
  end

  def relay_row(npc: 'dana', host: 'Hot desk', extra: {})
    session = { 'npcId' => npc, 'username' => 'x', 'displayName' => 'x', 'via' => 'credential', 'kind' => 'assist_invite',
                'relay' => true, 'host' => host, 'access' => 'admin' }.merge(extra)
    row({ 'session' => session }, path: 'container/profile_pc')
  end

  # R2-L1: the keyring answer that lists the invite and the relay sign-in come before a desktop answer shows a relay admin
  def relay_prelude
    [row({ 'rev' => 'abc123', 'entries' => [{ 'id' => 'invite', 'source' => 'registry', 'kind' => 'assist_invite', 'label' => 'x' }] }, path: 'keyring'),
     row({ 'success' => true, 'npcId' => 'dana', 'username' => 'x', 'displayName' => 'x', 'via' => 'credential', 'kind' => 'assist_invite',
           'relay' => true, 'host' => 'Hot desk', 'access' => 'admin' }, path: 'login', method: 'POST')]
  end

  def access_hits(findings)
    findings.select { |f| f.owner == 'ops:key:access' }
  end

  test 'a relay admin with an invite, an admin account, an admitting PC and a game is clean' do
    assert_empty scan(relay_prelude + [relay_row], scenario: relay_scenario, game: FakeGame.new)
  end

  test 'a relay admin is flagged in each missing-proof case' do
    game = FakeGame.new
    assert_equal 1, access_hits(scan([relay_row], scenario: data, game: game)).length, 'no assist invite'
    assert_equal 1, access_hits(scan([relay_row], scenario: relay_scenario(admin: false), game: game)).length, 'account not an administrator'
    assert_equal 1, access_hits(scan([relay_row], scenario: relay_scenario, game: nil)).length, 'no game to read'
    assert_equal 1, access_hits(scan([relay_row], scenario: relay_scenario(pc: 'it_pc'), game: game)).length, 'invite for another PC'
    assert_equal 1, access_hits(scan([relay_row(host: 'Nowhere')], scenario: relay_scenario, game: game)).length, 'PC not known'
    assert_equal 1, access_hits(scan([relay_row(extra: { 'kind' => 'saved_connection' })], scenario: relay_scenario, game: game)).length, 'not an invite'
    pc_refuses = relay_scenario(account: 'jake', pc: 'it_pc')
    assert_equal 1, access_hits(scan([relay_row(npc: 'jake', host: 'IT PC')], scenario: pc_refuses, game: game)).length, 'PC does not admit the account'
  end

  test 'a claim shown with admin is still flagged, and a relay user is clean' do
    game = FakeGame.new
    claim = relay_row(extra: { 'via' => 'claim', 'relay' => nil })
    assert_equal 1, access_hits(scan([claim], scenario: relay_scenario, game: game)).length
    assert_empty scan([relay_row(extra: { 'access' => nil }).tap { |r| r['body']['session'].delete('access') }], scenario: relay_scenario, game: game)
  end

  test 'a game without the readers is refused' do
    bare = Object.new
    assert_raises(ArgumentError) { AccessLeakScanner.new(relay_scenario, game: bare) }
    # a game with the cracker's readers but without the borrow record or the admin check
    partial = FakeGame.new
    partial.singleton_class.send(:undef_method, :player_state)
    assert_raises(ArgumentError) { AccessLeakScanner.new(data, game: partial) }
  end

  # ---- T1: the one tile a PC's `sharedTile` serves ----

  CREW_TILE = { 'username' => 'jbrooks', 'displayName' => 'Jake Brooks' }.freeze

  def shared_scenario(picker: nil, remote: nil)
    s = account_only_scenario
    pc = s['rooms']['finance']['objects'].find { |o| o['id'] == 'profile_pc' }
    pc['sharedTile'] = 'jake'
    pc['loginPicker'] = picker unless picker.nil?
    if remote
      s['policies'] = (s['policies'] || {}).merge('shared_t1' => { 'remoteScreen' => remote })
      pc['policy'] = 'shared_t1'
    end
    s
  end

  def room_tile(pc_id = 'profile_pc', tile = CREW_TILE)
    row({ 'objects' => [{ 'id' => pc_id, 'loginAccounts' => [tile] }] }, path: 'room/finance')
  end

  def login_tiles(pc_id, extra = {})
    row({ 'pc_id' => pc_id, 'loginAccounts' => [CREW_TILE] }.merge(extra), path: 'login_accounts')
  end

  def shared_log(scenario, pc_id)
    where = scenario['rooms']['finance']['objects'].find { |o| o['id'] == pc_id }['name']
    log_row = { 'seq' => 1, 'event' => 'FILE_READ', 'as' => 'jbrooks', 'where' => where, 'result' => 'OK' }
    row({ 'rows' => [log_row] }, path: 'log_rows')
  end

  def account_hits(rows, scenario)
    hits(scan(rows, scenario: scenario)).select { |rule, _| rule == 'account_only' }
  end

  test 'the exact shared tile in its own PC\'s answer is clean, and so is that PC\'s log afterwards' do
    s = shared_scenario
    assert_empty account_hits([room_tile], s)
    assert_empty account_hits([login_tiles('profile_pc')], s)
    assert_empty account_hits([login_tiles('profile_pc', 'remoteScreen' => 'tiles')], s)
    assert_empty account_hits([room_tile, shared_log(s, 'profile_pc')], s)
  end

  test 'the shared words earlier than the tile are flagged' do
    s = shared_scenario
    note = row({ 'note' => 'ask Jake Brooks' }, path: 'room/finance')
    assert_includes account_hits([note, room_tile], s), %w[account_only npc:jake/name]
    assert_includes account_hits([shared_log(s, 'profile_pc'), room_tile], s), %w[account_only npc:jake/username]
    assert_includes account_hits([room_tile, note], s), %w[account_only npc:jake/name]
  end

  test 'the shared tile in another PC\'s answer is flagged' do
    s = shared_scenario
    assert_includes account_hits([room_tile('it_pc')], s), %w[account_only npc:jake/username]
    assert_includes account_hits([room_tile, login_tiles('it_pc')], s), %w[account_only npc:jake/name]
  end

  test 'a tile with more than the two keys is flagged' do
    s = shared_scenario
    assert_includes account_hits([room_tile('profile_pc', CREW_TILE.merge('avatar' => nil))], s), %w[account_only npc:jake/username]
  end

  test 'loginPicker false excuses no shared tile' do
    assert_includes account_hits([room_tile], shared_scenario(picker: false)), %w[account_only npc:jake/username]
  end

  test 'a typed remote screen excuses no shared tile in a remote answer, while the keyboard one stays clean' do
    s = shared_scenario(remote: 'typed')
    remote = login_tiles('profile_pc', 'remoteScreen' => 'typed')
    assert_includes account_hits([remote], s), %w[account_only npc:jake/username]
    assert_includes account_hits([login_tiles('profile_pc', 'remoteScreen' => 'tiles')], s), %w[account_only npc:jake/name]
    assert_empty account_hits([login_tiles('profile_pc')], s)
  end

  test 'the log naming the shared account at another PC is flagged' do
    s = shared_scenario
    assert_includes account_hits([room_tile, shared_log(s, 'it_pc')], s), %w[account_only npc:jake/username]
  end

  test 'a headless PC excuses no shared tile' do
    s = shared_scenario
    s['rooms']['finance']['objects'].find { |o| o['id'] == 'profile_pc' }['headless'] = true
    assert_includes account_hits([room_tile], s), %w[account_only npc:jake/username]
  end

  test 'an unnamed PC\'s log rows read "pc", excused only when every PC shown that way served the tile and would name it' do
    s = shared_scenario
    objects = s['rooms']['finance']['objects']
    objects.find { |o| o['id'] == 'profile_pc' }.delete('name')
    log = row({ 'rows' => [{ 'seq' => 1, 'event' => 'FILE_READ', 'as' => 'jbrooks', 'where' => 'pc', 'result' => 'OK' }] }, path: 'log_rows')
    assert_empty account_hits([room_tile, log], s)
    objects.find { |o| o['id'] == 'it_pc' }.delete('name')
    assert_includes account_hits([room_tile, log], s), %w[account_only npc:jake/username]
    typed = shared_scenario(remote: 'typed')
    assert_includes account_hits([room_tile, shared_log(typed, 'profile_pc')], typed), %w[account_only npc:jake/username]
  end

  test 'a served sharedTile key is flagged' do
    s = shared_scenario
    found = scan([row({ 'objects' => [{ 'id' => 'profile_pc', 'sharedTile' => 'jake' }] }, path: 'room/finance')], scenario: s)
    assert_includes hits(found), %w[harvest_key key:sharedTile]
  end
end
