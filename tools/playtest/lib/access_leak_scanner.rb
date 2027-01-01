# frozen_string_literal: true

require 'json'
require 'set'
require 'cgi'
require 'time'
require 'uri'
require_relative '../../../lib/break_escape/author_notes' unless defined?(BreakEscape::AuthorNotes)
require_relative '../../../lib/break_escape/crack_difficulty' unless defined?(BreakEscape::CrackDifficulty)
require_relative '../../../lib/break_escape/credential_model' unless defined?(BreakEscape::CredentialModel)
require_relative '../../../lib/break_escape/cached_accounts' unless defined?(BreakEscape::CachedAccounts) # S5b
require_relative '../../../lib/break_escape/mfa_model' unless defined?(BreakEscape::MfaModel)
require_relative '../../../lib/break_escape/hiding_spots' unless defined?(BreakEscape::HidingSpots)
require_relative '../../../lib/break_escape/realism_catalog' unless defined?(BreakEscape::RealismCatalog)
require_relative 'lock_step_leak_rules' # S8c lock second step
require_relative 'helpdesk_leak_rules'

# Checks the responses a playtest captured (playtest-session.js --capture-responses) for
# access model secrets that should never have reached the browser
# (docs/achitechture/ACCESS_MODEL_PLAN.md, section 5.6 and step 6).
#
# The secrets come from the game's own scenario data, so the tester never sees them:
#
# - every room NPC's creds.password;
# - the names and texts of every item under a sign-in PC (lockType "login"), under an
#   account profile, or inside a container the scenario authors as locked.
#
# It reports:
#
# - a password anywhere in any response body, except inside an object whose authored text
#   holds it on purpose (a note or postitNote: a deliberate clue), and except a
#   /capture_secrets answer for an NPC with a capture route in a scenario that sets
#   social.captures.revealSecret. With served_npcs given (the game's own answer to "whose
#   password would GET /capture_secrets serve now", which applies its capture proofs), the
#   exception covers only those NPCs;
# - the content of a sign-in PC or profile item in any response other than
#   GET /container/:id for that PC (any sign-in PC, for a profile item) or a folder inside it;
# - the content of a locked container in a response that still marks that container
#   locked: true.
#
# Networks (docs/achitechture/ACCESS_MODEL_SLICE_9_3_PLAN.md, step 6) add secrets: every
# network name; every resource name, host and observations; the names and texts of the
# items under resources (file share contents). It reports:
#
# - a share item's content anywhere but a GET /container/:id answer for that resource or a
#   folder in it (once served that way, the item may follow into the inventory);
# - a password a share item holds on purpose (a letter, a handover note) is a deliberate clue
#   only by the same rule: in that answer, or after the item has been served that way.
#   Anywhere else it is reported as a password, like any other;
# - a network or resource string in any response other than GET /network, a /network/*
#   answer, a /container answer, the contents of an /unlock answer, or the footholds block
#   of GET /scenario. There is no exception for an NPC's work plan. The /container and
#   /unlock exemptions cover every network string (network name, resource name, host,
#   observations), not only hosts: both serve a container's authored contents, which the
#   server releases only by its own rules, so what that text names is a scenario choice.
#
# Matching of these network strings: a string of six or more characters is matched as a
# substring; a shorter one only as a whole JSON string value; one under three characters is
# ignored; and a string that also appears somewhere public (a room, door sign, object or NPC
# name, or any other text room data ships as authored) is not a secret and is skipped.
#
# Pages (engine plan section 6): a row with a "dom" key instead of a body is the text of a
# page the tester read (the capture log device, a captures terminal), labelled by its "label".
# It is checked for passwords like a /capture_secrets answer, since that is all such a page shows.
#
# Award facts (S7 review R2-L1, rule `fact_unearned`): the entry, label or text of an intel fact an item (revealsFacts) or a
# flag reward (grant_fact) awards is a finding anywhere until a 200 answer grants it, in the server's own place and shape:
# the top-level `facts` of an inventory answer (item facts), a grant_fact reward's `entry`, a give_item reward's `facts`.
# After the grant the bootstrap's social.intelFacts may hold it, and its text or label may appear in any string. An entry
# in a hash keyed by the fact's id anywhere else is a finding even when earned. Given a game, a fact it has not earned (earned_fact_ids at the end of the
# run) is a finding at every place; without a game the scanner cannot tell earned from unearned, so only the place, the
# shape and the order are judged (a grant is taken from the answer itself). Feed facts keep the feed rules. Limit: the
# earned set is read once, at the end of the run.
#
# Slice 9.1 (ACCESS_MODEL_SLICE_9_1_PLAN.md, section 6) adds two exceptions and one finding:
#
# - the note: a GET /login_accounts answer may hold a password at $.postitNote and nowhere
#   else in its body, when the PC its own pc_id names has an owner the game says
#   written_down? (so the scanner is handed the game, not only its scenario data). The
#   exception covers that password value in that answer, whoever else shares it;
# - the saved copy: the same value inside savedNotes, only after an earlier response line
#   (in any file given, in the order given) was a /login_accounts answer that carried it;
# - withheld keys: any NPC record (a hash with an npcType key, or an element of an array
#   under a key named npcs) with a creds, role, awareness, habits or workarounds key.
#   social.characters entries and the social.awareness block are not NPC records.
#
# Slice 9.2 sub-slice B (ACCESS_MODEL_SLICE_9_2_PLAN.md 11): every authored workaround is a
# secret until the server hands it over. A hash whose `do` is a workaround's kind beside that
# workaround's own target (`door`, `prop`, `event`, `pc` or `with`) is reported anywhere but
# where the server hands one over: a `run` or a `pending` entry (every unspent hand-over, B review
# R3 m2) in a POST /npc_frustration answer, and the `pending` and `done` lists of GET /scenario's
# npcFrustration. A password in a
# /npc_workaround answer is reported by the password rule, with one exception (sub-slice H,
# plan 6.5): a heard share_login answer `{ capture, line, note, displayName }` may hold the
# sharer's own password at $.line and $.note, when that NPC authors a share_login and the game
# (it must be given) lists it in sharedLogins; at $.capture.note too only where the scenario's
# social.captures.revealSecret is on (review R1 m3). After such an answer the same value is
# allowed inside savedNotes, and inside the se_captures global only under revealSecret. The note exception
# above follows a done writes_down through the game's written_down?.
#
# Slice 9.2 sub-slice L (ACCESS_MODEL_SLICE_9_2_PLAN.md 6.6 and 9.2): no list of locked-out
# accounts ever reaches the browser. It reports (rule `lockout_list`) a `loginLockouts` or
# `loginFailures` key in any response, and a `lockedOut` list anywhere but GET /scenario's
# `$.npcFrustration.<npcId>.lockedOut`. With the game given it also reports (rule
# `lockout_unrecorded`) a PC in that list, or a `lockedOut: true` in a POST /npc_frustration
# answer, for an NPC whose saved npcFrustration record does not hold it: the browser learns of a
# lockout only through the server's own `check` record.
# Review R1 m4 widened `lockout_list` to a boolean `lockedOut` outside POST /npc_frustration and
# POST /login, and (with the game given) any string holding one of the game's loginLockouts or
# loginFailures keys ("pcId|username"), whatever key it sits under. R1 M1 allows one more field:
# GET /scenario's `$.lockoutPcs`, the sign-in PCs where the player caused a lockout, PC ids only;
# a `lockoutPcs` anywhere else, or an entry in it that is not such a PC, is reported.
# Review R2 n3: the key rule reads hash keys as well as strings (a key under another name, such
# as an attempts map, is reported at its parent's path, so the finding never names the username).
# Its one limit: the game's lockouts and failures are read once, at scan time, from the state at
# the end of the run, so a response that listed a PC before the player locked it out passes.
# R2 n4: a key whose username part is blank ("pc|") is skipped, since it would match any string
# naming that PC.
#
# The USB habit's stick (USB habit code review R2 m2): the files on a habit NPC's stick, authored
# or the default work_file.txt, are served only to a player who holds it. Their names and texts are
# secrets (rule `stick_content`) anywhere but a GET /container/:id answer for that stick or a folder
# on it, or the contents of an /unlock answer, and they are never public room strings.
# Its limits (review R3 n2): the scanner cannot tell whether the player held the stick when an
# answer was served, so files served for a stick still with its NPC or lying on the floor pass,
# and so would an /unlock answer for some other object that carried them (it does not know an
# /unlock answer's target). The held check is the server's, and the controller tests cover it
# (usb_habit_test.rb: a stick the player does not hold, a forged inventory entry, the floor 422
# and 404). Once served, a file is legitimate for the rest of the run, as for every content
# class; files shorter than MIN_CONTENT_LENGTH and fields other than name, text and content (a file's
# observations) are not checked, as for every item. A stick string that another secret also
# carries (a sign-in PC's, a profile's or a share's file of the same name, review R3 n3) is left
# to that secret, since the other file's own answer would otherwise be reported as the stick's.
#
# Scenario format hardening step 3 (SCENARIO_FORMAT_HARDENING_PLAN) adds the non-account capture
# secrets (rule `capture_secret`): the `secret` on an add_capture action, an addCapture mapping or a
# non-account NPC's usePayload, keyed by its target id. The server serves these only through GET
# /capture_secrets once the capture is earned, so the value is reported anywhere else, with the same
# exception /capture_secrets and a capture page already carry (the account-password rule). Account
# capture secrets are an NPC's creds.password and stay with the password rule.
#
# Ops core S1 (OPS_CORE_PLAN.md 11.4, `collect_ops_secrets`): what a discovery network and a host's
# services keep from the browser until the step that earns them. Rule `ops_string`. Each string is
# tagged with its step: `sweep` (a host's name, a share's name and host label on a discovery network,
# an address on a discovery network: earned by that network's sweep, or for a sign-in host by a held
# session shown on its row), `scan` (a service's product, version and label, and a service's authored
# `cli` service word and banner: earned by that host's scan) and `listed` (a network's `cli.range` and
# an address on an open network: a leak only in an answer that is not a /network answer, or before the
# first GET /network answer that shows the network's block or lists the row). The earned steps are read
# from the log itself, in order (a POST /network/scan answer with `network.id` or `host.id`), and
# `scan(lines, ops_steps: [...])` takes more ("sweep:<network>", "scan:<host>", "listed:<network>",
# "listed:<host>", "held:<host>").
#
# Ops core S2 (N14) adds three tags. `check` (a finding's summary, class and severity, its id and the id
# part an author chose, and the strings of the catalog entry its `realism` link names, read through
# BreakEscape::RealismCatalog): earned by a successful POST /network/check answer for that host and
# service ("check:<host>.<service>"). `confirm` (a decoy's `falseBecause`; a real finding's need labels,
# `needs.label`, a credential's label and an item's name): earned by a successful POST /network/confirm
# answer for that finding ("confirm:<finding id>"). `never` (a `realism` link id; the `module` of every
# catalog entry the scenario does not link, and every linked entry's `_` note; the name of a global used
# in `needs.global` or `fixedIf`, as a string value; keys are never judged): a leak in any answer at
# any stage. Steps are earned only from the real routes' successful answers or the caller's `ops_steps`,
# never from the answer being judged. A class or severity word counts only as the value of a `class` or
# `severity` key. `catalog_folder:` names another catalog folder (tests). A structural rule (R3-1) also
# reports a `services` key, or `scanned: true`, on a hash whose id is a known host before that host's
# scan, so a service's `name` and `port` are covered without a distinctive string.
# Addresses and ranges match as whole tokens (not inside a longer number); a `service` word counts
# only when it equals no other service's `service` word or `name`.
#
# Ops core S3 (N15), steps earned PER THING (R2 N-13-1, N-13-2): `card:<technique id>` and `card_item:<item id>` (a
# held card item), `granted:credential:<finding id>` (a credential grant releases only the strings owned by that
# finding), `session:<pc id>`, `through:<pc id>:<foothold id>` and `admin:<pc id>` (a session grant, judged against
# the host a row or answer is about, found from its own `id` or a map key that is a host id). A technique answer does
# not name its finding, so it is taken from the request when the capture holds it (`row['tech']['findingId']`, a
# recorder tag that does not exist yet) and otherwise read from the answer (the grants of that kind, for a session
# the account, host label and level; narrowed to findings confirmed in the log and not granted yet). Where that does
# not leave exactly one finding, nothing is earned (fail closed) and `ops_steps: ["granted:credential:<id>", ...]`
# names the step. A new session at a host takes the earlier foothold and admin step for that host back.
#
# Ops privilege S5a unit 16 (OPS_PRIVILEGE_ACCOUNTS_PLAN.md), steps earned PER PC like the S3 ones. `access: "admin"` on a
# session answer, a mirror entry or a host row is earned a second way: a successful sign-in answer (POST /login, typed or
# keyring) for an account the scenario marks `creds.admin: true` and that PC admits earns `admin:<pc id>`. The PC is named by
# the answer's `host` label (a remote sign-in; a label that names no PC earns nothing and never falls through to a guess), else by
# the one PC that admits the account. A browser capture holds neither the request body nor a PC id in a keyboard sign-in
# answer. In a TAGGED capture (recorder 1.0.21 and later) the row's own `pc` tag names the PC the request was about, and the
# sign-in is placed there when that PC admits the account (a tag at a PC that does not admit it places nothing and is an `ops_tag`
# finding; a `null` tag places nothing). In an UNTAGGED capture (made before 1.0.21; `scan(..., tags: :absent)`, CLI
# `--untagged`), where more than one PC admits the account nothing is earned (fail closed) and
# `scan(lines, signins: ["<account id>@<pc id>#<n>"])` (`access-leak-check.rb --untagged --signin`) names the PC of ONE sign-in: the
# account's n-th successful POST /login answer in the log (or `<account id>@<pc id>@<row time>`, the row's `t`), credited from
# that row only and for that account only. A tagged capture takes no `signins:` or `logouts:` (ArgumentError; the CLI exits 2).
# `ops_steps` cannot name an admin session.
# Session ends take the step and the account back (R2-C2): a later sign-in at that PC, a successful POST /lock_session (no
# `pcId` ends every PC), a PC in an answer's `endedPcIds` (a displacing grant, claim or hand-back that names it), a 403 desktop
# answer (off, not_responding, expired, no_session), a bootstrap whose `sessions` map lacks the PC or holds it locked, for
# another account, or WITHOUT `access: "admin"` (the step only; R3-C3), and a successful POST /logout (a tagged run: the row's `pc`
# tag names the PC, and a `null` tag ends every PC; an untagged run: every PC, the answer does
# not say which, unless a `logouts: ["<account id>@<pc id>#<n>" | "<account id>@<pc id>@<row time>"]` entry (`--untagged --logout`) names that one
# row's PC and the run holds that account there: it then ends that PC only; an entry that does not hold is unused, exit 2). Also, from data already in the log (R3 check 2): a token sign-in's `expiresInS` plus its row time is a deadline
# after which the step and account are gone; a `GET /network` host row of a sign-in PC with no `session` (step and account) or a
# `session` without `access: "admin"` (step), and a 200 desktop answer with no session, another account's, or no admin access, take
# it back. A 200 answer never RESTORES a step. The one way back after a power cut (the session survives it: the desktop opens with
# no sign-in) is `resumes: ["<account id>@<pc id>@<row time>"]` (`--resume`, still needed in both modes: no tag reaches a session
# that survived a power cut), ONE 200 desktop row after a 403 `off` or
# `not_responding` at that PC, or after ONE answer that showed the held account's session at that PC without `access: "admin"` (a
# bootstrap, a `GET /network` host row of that username, a 200 desktop row: what an off PC shows; a real client sends no request while
# the PC is off, so no 403 exists), whose session is the account held then, with no other end in between (R3-B1). Entries that
# match nothing are in `unused_entries`. A named sign-in of an account at a PC that does not admit it raises ArgumentError (R3-C1).
# Not shown by any answer, so not tracked: a token running out or a power cut with no network view, desktop or bootstrap answer
# before the leaking request, and a hand-back that names no PC in `endedPcIds`. The ADMIN_READ rule counts one
# earned read per profile and PC, so two admin accounts reading one profile at one PC earn one (a false alarm, fail closed).
# Structural rules (rule `ops_string`): the key `admin` inside any NPC record or
# `creds` object is a leak wherever it appears (`ops:key:admin`); an item of an account profile in a GET /container answer is
# a leak (rule `profile_admin_read`) unless the session held there is of an account the profile's `for` admits, or `admin:<pc>`
# is earned at a PC whose OWNER the profile admits (a folder answer names no PC: any such session will do); an ADMIN_READ row
# in a /log_rows answer is a leak (rule `log_row`, owner `log:admin_read:<pc id>`) unless a successful admin read of a profile
# at that PC earned `admin_read:<profile id>@<pc id>` earlier in the run (one earned read per row). These rules run only in a scenario that has an admin account
# or an admin session grant (the keyboard-desktop owner fallback in `ops_session_owner` too), so a log of an older scenario is judged as before.
#
# Ops log reader L2a R2 S6 (OPS_LOG_ROWS_PLAN.md section 7 and 11, `scan_log_rows`): rule `log_row`, for
# a GET .../log_rows answer. The IDENTITY cell of a SIGN_IN row is the player's own typed text and is
# not judged by any rule. Findings: a key the answer or a row may not carry (a row has exactly id,
# elapsedMs or at, event, as, where, result, detail; the answer only rev, title, rows, unchanged,
# success, reason; seq, serverMs, flagged and the other stored-only keys nowhere), a registered log
# secret (`BreakEscape::OpsLog.compared_secrets(game)`, or `log_secrets:`) in a text cell, and a raw
# scenario id (room, object, NPC or card id) as a cell or a detail value where no authored name equals it.
#
# R4-1 and R4-2: a stored-only key is found as a word before `:` or `=` in a detail string, and the
# hidden detail keys of the registry join the hand list.
#
# Ops S7 (hash records and the offline cracker, `scan_crack`), rules `crack_key`, `crack_row`, `crack_answer` and
# `crack_unearned`, all structural and failing closed (a proof that is missing, ambiguous or malformed is a finding):
# - keys the browser never gets, wherever they sit: crack, passwordPattern, passwordDifficulty, earnedFacts, crackRuns,
#   crackStarted, crackedAccounts; `facts` on a credential-shaped hash; `difficulty` on any hash that is not a lock
#   (a door or object lock, the one public use of the word, is told by its own lockType, locked, keyPins, requires or
#   dustable); `crackFacts` only as the top-level list of a GET /keyring answer that lists a hash row, of ids that name an
#   intel fact, none `se_intel_` prefixed, and (given the game) all in its earned set;
# - a `kind: "hash"` hash only as an element of a GET /keyring answer's entries, with the keys of the server's row, a
#   registry source, a status word, `readyInSeconds` only on running, the token shape and the account block, and never a
#   password, routes or connectsTo; a keyring answer's `readyInSeconds` map holds whole seconds for registry hash ids;
# - every POST /crack answer has exactly the keys of its status (a running answer carries nothing but the wait: no
#   account, no credential id, no miss or hit word) and the refusal codes of the route with their HTTP status;
# - a `source: "cracked"` keyring entry, and the password on it, only in a GET /keyring answer after a 200 POST /crack
#   answer of the exact shape `{ success: true, status: "cracked", why?, accountId, credentialIds }` named that account (the
#   account itself, or, in the same answer, another account with an equal password and a hash record of its own), the
#   entry being `<npc>.cracked` with the keys of the server's row and that account's own password. The password is
#   allowed at that one path and nowhere else. The earned set starts empty each scan and grows only from such answers.
# - per record, in a TAGGED capture (hardening H1 to H4): a POST /crack row's `hash` tag names the record. Running credits, the
#   run-order flags (running seen, no-match seen, infeasible seen) and the start of the current run are kept per hash id, and a
#   salted grant spends only its own record's credit and only once that run's wait (`readyInSeconds`, less a 2-second tolerance,
#   from the row time of its first `running` row) has passed. A row whose tag is `null` earns nothing and changes no record's
#   state. An UNTAGGED capture keeps the older run-wide credits and flags (per account, not per record).
#
# A finding names the rule, the route, the response line and the secret's owner (an NPC or
# item id), never the value. Every output line is checked against the secret values before it
# is returned, so blind runs can use it too.
#
# Usage (see tools/playtest/access-leak-check.rb):
#
#   scanner = AccessLeakScanner.new(scenario_data, game: game)   # game: optional (the note exception)
#   findings = scanner.scan(lines)   # lines: [[source_label, line_no, parsed_hash], ...]
#   scanner.report_lines(findings)
class AccessLeakScanner
  include LockStepLeakRules # S8c lock second step: scan_lock_steps and its ls_ helpers

  # Item fields whose strings are an item's content (its name and its text).
  CONTENT_FIELDS = %w[name text content].freeze
  # Keys under which the scenario nests further items, NPCs or objects.
  CHILD_KEYS = %w[contents itemsHeld tableItems npcs objects].freeze
  # Content strings shorter than this are too generic to tell a leak from a coincidence.
  MIN_CONTENT_LENGTH = 6
  # A password shorter than this is matched as a whole token, not as a substring.
  MIN_SUBSTRING_PASSWORD = 6
  # Network strings (network and resource names, hosts, observations, share item content):
  # this long or longer is matched as a substring, shorter only as a whole JSON string value.
  MIN_SUBSTRING_NETWORK = 6
  # Network strings shorter than this are not checked at all.
  MIN_NETWORK_STRING = 3
  # Room data keys the server withholds: their strings are not public.
  WITHHELD_ROOM_KEYS = %w[network linkName linkStoreIn creds services].freeze
  # A hash under one of these keys is a capture descriptor: its `secret` never ships (E0.3)
  CAPTURE_DESCRIPTOR_KEYS = %w[capture addCapture usePayload].freeze
  # A page the tester read counts as a capture page only when its label says so (E0.3)
  # Space, hyphen or underscore may follow or precede the word ("captures terminal", "captures-terminal", "captures_terminal");
  # \b would not split on "_"
  CAPTURE_PAGE_LABEL = /(?<![[:alnum:]])captures?(?![[:alnum:]])/i.freeze

  Finding = Struct.new(:rule, :owner, :route, :source, :line, :cmd_seq, :json_path, keyword_init: true)
  include HelpdeskLeakRules # S8b: the helpdesk rules, in their own file

  # Keys an NPC record never takes to the browser (Game::WITHHELD_NPC_KEYS).
  WITHHELD_KEYS = %w[creds role awareness workarounds].freeze
  # Slice 9.2 (9.2): the NPC keys the server withholds beside them (Game::WITHHELD_WORK_NPC_KEYS)
  WITHHELD_WORK_KEYS = %w[workNeeds frustration feed].freeze
  # Step 8c: the `habits` block ships only its allow-listed keys (Game::SHIPPED_HABIT_KEYS); any
  # other key in a shipped `habits` (locksScreen, writesDown, password, passwordPattern, holdsDoors,
  # the USB habit `usb`, or a key added later) is server-only, so it is a leak if it ships.
  SHIPPED_HABIT_KEYS = %w[screen print].freeze
  # Feed texts shorter than this are not searched for (the validator warns about them, 9.2)
  MIN_FEED_TEXT = 12

  # The capture files of one game are one log, read in the order given, so they must be given oldest
  # first. Every recorded row carries its time `t` (ISO 8601, so it sorts as text). `files` is
  # [[label, rows]]; the answer is nil when each file's earliest time is no earlier than the latest time of the
  # previous timed file (rows inside a file need not be sorted: min and max are used), otherwise a sentence naming the first pair out of order. A shell glob puts
  # responses-N-2.jsonl before responses-N.jsonl, and a log read that way reports every earlier
  # sweep, scan and check as a leak (ops core S3 PL7: 776 false findings).
  #
  # Each file's earliest time is compared with the LATEST time of the previous TIMED file, so an untimed
  # file between two timed ones hides nothing, and two captures that overlap in time (two tabs
  # recording at once, which one pass over each file in turn cannot read in time order) are refused too:
  # merge them into one file sorted by `n` and `t` first.
  def self.file_order_problem(files)
    prev = nil # [label, last time] of the last timed file
    files.each do |label, rows|
      times = Array(rows).filter_map { |r| r['t'] if r.is_a?(Hash) && r['t'].is_a?(String) }
      next if times.empty?

      lo = times.min
      hi = times.max
      if prev && lo < prev[1]
        kind = lo < prev[2] ? 'before' : 'inside the span of'
        return "#{label} starts at #{lo}, #{kind} #{prev[0]} (#{prev[2]} to #{prev[1]}): give the capture files " \
               'oldest first, one after another (captures that overlap in time must be merged into one file first)'
      end
      prev = [label, hi, lo]
    end
    nil
  end

  # The scanner judges every row against ONE game's scenario. A row whose path names /games/<n>/ for a
  # different n comes from another game (a capture file from another run): the sentence names the first
  # such file, or nil. Rows carry the game id in their path (the recorder stores the request path).
  # Rows with no /games/<n>/ path (bootstrap pages, other paths) cannot be attributed to a game, so a
  # foreign capture is caught only when it holds at least one game-path row (every real capture does);
  # one foreign row refuses the whole run.
  def self.game_mismatch_problem(game_id, files)
    files.each do |label, rows|
      Array(rows).each do |row|
        next unless row.is_a?(Hash) && row['path'].is_a?(String)

        found = row['path'][%r{/games/(\d+)(?:/|\?|\z)}, 1]
        next if found.nil? || found == game_id.to_s

        return "#{label} holds rows for game #{found}, not game #{game_id}: one run judges one game's capture files"
      end
    end
    nil
  end

  # The recorder's tag-bearing routes, copied from response-capture.js (PC_ROUTE_RE and CRACK_ROUTE_RE); a test reads the
  # recorder's source and checks that these still match it. A POST row whose path (without its query) ends with one of these
  # carries the key `pc` (PC routes) or `hash` (/crack) when the recording was made by a recorder of 1.0.21 or later.
  PC_TAG_ROUTES = %w[login logout lock_session mfa/verify mfa/prompt mfa/approve].freeze
  CRACK_TAG_ROUTES = %w[crack].freeze
  TAG_ID_LIMIT = 200
  TAG_MODES = %i[required absent auto].freeze

  # :pc, :hash or nil: which tag a row would carry.
  def self.tag_route_kind(row)
    return nil unless row.is_a?(Hash) && row['method'].to_s.upcase == 'POST'

    path = row['path'].to_s.split('?').first.to_s
    return :pc if PC_TAG_ROUTES.any? { |r| path.end_with?("/#{r}") }
    return :hash if CRACK_TAG_ROUTES.any? { |r| path.end_with?("/#{r}") }

    nil
  end

  # The route name of a tag-bearing row ("login", "mfa/verify", "crack"), or nil.
  def self.tag_route_name(row)
    return nil unless tag_route_kind(row)

    path = row['path'].to_s.split('?').first.to_s
    (PC_TAG_ROUTES + CRACK_TAG_ROUTES).find { |r| path.end_with?("/#{r}") }
  end

  # Whether a tag value is exactly what the recorder writes: nil, or one key (`pcId` / `hashId`) holding a string of 1 to 200
  # characters.
  def self.tag_value_ok?(value, id_key)
    return true if value.nil?

    value.is_a?(Hash) && value.keys == [id_key] && value[id_key].is_a?(String) &&
      !value[id_key].empty? && value[id_key].length <= TAG_ID_LIMIT
  end

  # Judges the capture's tags before any rule runs. files: { label => rows } or [[label, rows]]. Returns { problem:, run: }:
  # a problem string (nil when fine) and the run's mode, :tagged, :untagged, or :none (no tag-bearing row at all, which fits
  # either mode).
  def self.tag_analysis(files, mode = :auto)
    raise ArgumentError, "unknown tag mode #{mode.inspect} (use one of #{TAG_MODES.join(', ')})" unless TAG_MODES.include?(mode)

    modes = {}
    files.each do |label, rows|
      with_key = []
      without_key = []
      Array(rows).each_with_index do |row, i|
        next unless row.is_a?(Hash)

        where = "#{label} row #{i + 1}"
        if row.key?('login')
          return { problem: "#{where} holds a `login` tag: the recorder writes none, so it was added by hand and would place a sign-in the capture does not show", run: nil }
        end

        kind = tag_route_kind(row)
        if row.key?('pc') && kind != :pc
          return { problem: "#{where} holds a `pc` tag on a row that is not a PC sign-in, sign-out, lock or second-step POST: the recorder writes none there", run: nil }
        end
        if row.key?('hash') && kind != :hash
          return { problem: "#{where} holds a `hash` tag on a row that is not a POST /crack: the recorder writes none there", run: nil }
        end
        next unless kind

        key = kind == :pc ? 'pc' : 'hash'
        id_key = kind == :pc ? 'pcId' : 'hashId'
        if row.key?(key)
          unless tag_value_ok?(row[key], id_key)
            return { problem: "#{where} holds a `#{key}` tag that is neither null nor exactly { \"#{id_key}\": <an id of 1 to #{TAG_ID_LIMIT} characters> }", run: nil }
          end
          with_key << where
        else
          without_key << where
        end
      end
      unless with_key.empty? || without_key.empty?
        return { problem: "#{label} holds tag-bearing rows both with and without their tag key (#{without_key.first} has none, #{with_key.first} has one): a mixed or edited capture", run: nil }
      end

      modes[label] = with_key.empty? ? (without_key.empty? ? :none : :untagged) : :tagged
    end
    kinds = modes.values.uniq - [:none]
    if kinds.size > 1
      tagged = modes.select { |_, m| m == :tagged }.keys.first
      untagged = modes.select { |_, m| m == :untagged }.keys.first
      return { problem: "capture files of one run are in different modes (#{tagged} holds tags, #{untagged} holds none): record them all again with one recorder", run: nil }
    end
    run = kinds.first || :none
    if mode == :required && run == :untagged
      return { problem: 'the capture holds no recorder tags (a recording made before 1.0.21): record again, or pass --untagged', run: nil }
    end
    return { problem: 'the capture holds recorder tags but untagged mode was asked for', run: nil } if mode == :absent && run == :tagged

    { problem: nil, run: run }
  end

  # A problem string, or nil. mode: :required (the CLI default: an untagged capture with tag-bearing rows is refused),
  # :absent (the CLI's --untagged: a tagged capture is refused) or :auto (the library default: either, each read as it is).
  def self.tag_problem(files, mode = :auto)
    tag_analysis(files, mode)[:problem]
  end

  attr_reader :passwords, :items

  # served_npcs: when given, the NPC ids whose password the server would serve from
  # GET /capture_secrets now (its capture proofs applied); nil keeps the scenario-only rule.
  def initialize(scenario_data, served_npcs: nil, game: nil, catalog_folder: nil, log_secrets: nil)
    @catalog_folder = catalog_folder
    @tags_on = false # set by scan: true for a run of tagged captures (hardening U1a)
    @data = scenario_data.is_a?(Hash) ? scenario_data : {}
    @log_secrets = log_secrets&.map(&:to_s)
    @served_npcs = served_npcs&.map(&:to_s)&.to_set
    @game = game
    @noted = Set.new # passwords a /login_accounts answer has carried as its note, so far
    @shared = Set.new # passwords a heard share_login answer has carried, so far (sub-slice H)
    @passwords = {}          # password => [npc_id, ...]
    @capture_npcs = Set.new  # npc ids the capture_secrets exception covers
    @capture_secrets = {}    # a non-account capture secret => [target_id, ...] (served only by /capture_secrets)
    # E0.3: a capture secret => the `proof` of each writer (nil for a writer with none). A secret
    # whose writers all carry a proof is served only once one held, so its served rows are
    # order-checked against the plant (proof_held_before?)
    @capture_secret_proofs = Hash.new { |h, k| h[k] = [] }
    # E0.3: the log's plant rows, filled by prepare_plant_rows at the start of each scan
    @plant_rows = {}
    @plant_rows_any = {}
    @log_mode = :pre
    @untagged_remove = false
    @items = {}              # item_id => { strings:, scope:, profile:, pc:, ancestors:, locked_ancestors: }
    @public_strings = Set.new
    @clue_holders = Hash.new { |h, k| h[k] = Set.new } # password => item ids holding it on purpose
    @clue_texts = Hash.new { |h, k| h[k] = Set.new }   # password => authored strings holding it
    @login_pcs = Set.new
    @network_strings = {}    # string => [owner, ...] (network:<id>, resource:<id>)
    @wifi_secrets = {}       # a Wi-Fi SSID or psk => [network:<id>, ...] (never in any response)
    @ops_global_names = {}   # global name => [owners]: judged as a JSON KEY too (scan_ops_global_keys)
    @ops_strings = {}        # string => [{ tag:, net:, host:, owner:, token: }] (ops core S1, collect_ops_secrets)
    @ops_earned = Set.new    # "sweep:<net>", "scan:<host>", "listed:<net or host>", "held:<host>", "check:<host>.<service>", "confirm:<finding>"
    @ops_host_ids = Set.new  # every host id of the scenario (the structural services rule)
    @ops_discovery_ids = Set.new # ids of the discovery networks (the unswept-block rule)
    @ops_finding_ids = Set.new # every finding id (host.service.id) of the scenario (the structural finding rules)
    @ops_gating_globals = Set.new # every global named in a `fixedIf` or `needs.global`, public or not
    @ops_techniques = {}     # technique id => registry entry (S3, the card registry)
    @ops_card_items = {}     # item id => technique id, for every item carrying a registry key in `technique_card`
    @ops_start_steps = Set.new # steps earned before the log starts: a card in the starting inventory
    @ops_grant_findings = [] # every weakness that grants (S3): { finding_id:, host_id:, host_label:, kind:, account:, access:, credential: }
    @ops_supplied = Set.new  # the steps the caller named in `ops_steps` (a held card by technique id)
    @ops_answer_pc = nil     # the host the technique answer being judged granted a session at
    @ops_host_by_label = {}  # a sign-in PC's label (`host` on a session answer) => its host id, when the label is unique
    @priv_active = false     # the scenario has an admin account or an admin session grant (S5a): the privilege rules run
    @priv_npcs = {}          # NPC id => NPC record (the accounts' ACL answers)
    @priv_admins = Set.new   # ids of the NPCs whose creds.admin is the literal true
    @priv_pcs = {}           # sign-in PC id => its object
    @priv_profiles = {}      # profile id => its `for` list
    @priv_folder_profile = {} # a folder id inside a profile => that profile's id
    @priv_signin_pc = nil    # the PC the sign-in answer being judged resolved to
    @ops_session_accounts = {} # PC id => the NPC id of the session the run's own answers last put there
    @ops_notes = []          # one line each for a `never` string the collector had to drop (shown by the leak check)
    @share_items = {}        # item_id => { strings:, resource:, ancestors: }
    @share_item_pairs = Set.new # [resource_id, item_id] for every item of every share, whether or not it holds a string
    # password => [{ label:, holder:, texts:, resource:, ancestors: }]: share items holding a
    # password on purpose, exempt only where that item's content may be (scan_passwords)
    @share_clues = Hash.new { |h, k| h[k] = [] }
    @workarounds = [] # { npc:, index:, do:, target: [key, value] }
    # Sub-slice C: feed posts and feed facts, by text; served once a /feed_post answer has
    # carried them, or a GET /scenario feedPosts block lists them within the reveals so far
    @feed_texts = {}          # text => { owner:, post: npc|post_id, fact: id or nil }
    @feed_fact_ids = Set.new
    @feed_served = Set.new    # "npc|post_id" and "fact:<id>"
    @feed_order = Hash.new { |h, k| h[k] = [] } # npc id => [[post_id, fact id or nil], ...] as authored
    @feed_ordered_ids = Hash.new { |h, k| h[k] = [] } # npc id => authored post ids with no `when` (C2 migration)
    @feed_post_key = {}       # C3: post id => "npc|post_id", the first authored owner (feed_reply_target)
    # C2: reactive posts come out of authored order, so "revealed so far" is no longer an authored
    # prefix; the scanner accumulates the ids the log shows served and falls back to the game's
    # saved reveal set (its `shown` list, or a legacy count migrated to ordered ids) only where no
    # log line names them (a resumed game, or a lost /feed_post body)
    @feed_shown = Hash.new { |h, k| h[k] = [] } # npc id => post ids the log has shown served so far
    @saved_shown = {}           # npc id => the game's saved reveal ids (new shape, or migrated)
    @feed_base = {}             # npc id => reveals made before the log starts (a resumed game)
    @feed_fallback = []         # npc ids whose base came from the game's feedRevealed
    # Review C R2 m2: /feed_post answers (200) whose body the capture could not read. Each
    # stands for at most one reveal, at its own place in the log, for an NPC the game shows
    # more reveals for than the log holds
    @feed_unknown_share = {}    # npc id => unreadable answers that may have been its reveals
    @feed_unknown_seen = Hash.new(0) # npc id => unreadable answers passed so far that may be its reveals
    @feed_at = {}               # npc id => the game's saved time of its last reveal (server seconds)
    @feed_unknown = []          # npc ids that took a reveal from an unreadable answer
    @feed_ruled_out = []        # fallback npc ids that a lost answer's npcId tag ruled out of it
    @feed_tags_ignored = false  # a readable answer's npcId tag disagreed with its body
    # Friendface reactions (FRIENDFACE_REACTIONS_PLAN.md section 9): NPCs with a served post so far,
    # and the reaction items judged (a clean verdict proves something only when this is above 0)
    @feed_posters = Set.new
    @reaction_items = 0
    collect_passwords
    collect_crack
    collect_capture_secrets
    @object_by_id = BreakEscape::AccessIdentities.room_objects(@data).each_with_object({}) do |e, h|
      id = e[:object]['id']
      h[id.to_s] ||= e[:object] if id.is_a?(String) && !id.empty?
    end
    # A plant is recorded only on a top-level room object (CaptureProofs#planted_target_object),
    # so the plant lookup ignores objects nested in contents or an NPC's itemsHeld.
    @plant_object_by_id = BreakEscape::CaptureModel.top_level_room_objects(@data).each_with_object({}) do |o, h|
      id = o['id']
      h[id.to_s] ||= o if id.is_a?(String) && !id.empty?
    end
    collect_items
    collect_network_secrets
    collect_ops_secrets
    collect_privilege
    collect_harvest # S5b, S5c
    collect_wifi_secrets
    collect_workarounds
    collect_feeds
    collect_facts
    require_game_methods
    @items.each_value { |info| info[:strings] = info[:strings].reject { |s| @public_strings.include?(s) } }
    drop_shared_stick_strings
    @items.delete_if { |_, info| info[:strings].empty? }
  end

  # Lines for the leak check's output: what an empty or narrowed rule means (M2 c).
  attr_reader :ops_notes

  def counts
    {
      passwords: @passwords.values.flatten.uniq.length,
      capture_secrets: @capture_secrets.length,
      login_items: @items.count { |_, i| i[:scope] && i[:scope] != :stick },
      stick_items: @items.count { |_, i| i[:scope] == :stick },
      locked_items: @items.count { |_, i| i[:locked_ancestors].any? },
      network_strings: @network_strings.length,
      ops_strings: @ops_strings.length,
      wifi_secrets: @wifi_secrets.length,
      share_items: @share_items.length,
      workarounds: @workarounds.length,
      # Distinct posts with a registered text; a reply with two pieces is one post, its pieces
      # counted apart in feed_texts (review C3 R1 m5)
      feed_posts: @feed_texts.values.select { |f| f[:kind] == :post }.flat_map { |f| f[:served] }.uniq.length,
      feed_texts: @feed_texts.values.count { |f| f[:kind] == :post },
      feed_facts: @feed_fact_ids.length,
      lockout_records: lockout_records.values.sum(&:length),
      # Reaction items judged by scan so far (0 before a scan)
      reaction_items: @reaction_items
    }
  end

  # NPCs whose GET /scenario feedPosts were judged partly against the game's saved feedRevealed
  # count from the log's first line, because the log holds fewer /feed_post answers than the
  # game has revealed and the unreadable answers do not account for them all (a resumed game).
  # Filled by scan.
  attr_reader :feed_fallback

  # NPCs allowed one more reveal at an unreadable /feed_post answer (review C R2 m2: a lost
  # response body), from that answer on and never before it. Filled by scan.
  attr_reader :feed_unknown

  # NPCs with first-line credit that no lost answer could cover (share 0) while at least one
  # lost answer was tagged for another NPC. Filled by scan.
  attr_reader :feed_ruled_out

  # Entries (`signins:` and `resumes:`) that matched no row, as the strings the tester gave. Filled by scan; the leak check
  # exits 2 when it is not empty (R3-C2): a typo must not look like a leak, and an entry that did nothing must not pass.
  def unused_entries
    unused = []
    (@priv_named || {}).each { |key, pc| unused << priv_entry_text(key, pc) unless @priv_used.include?([:signin, key]) || @mfa_used&.include?([:signin, key]) }
    (@priv_resumes || {}).each_key { |key| unused << "#{key.join('@')} (--resume)" unless @priv_used.include?([:resume, key]) }
    (@priv_logouts || {}).each { |key, pc| unused << priv_logout_text(key, pc) unless @priv_used.include?([:logout, key]) || @mfa_used&.include?([:logout, key]) }
    unused.concat(hd_unused_refused)
  end

  # Whether a readable /feed_post answer's npcId tag disagreed with the NPC its body names, so
  # every tag in the log was ignored. Filled by scan.
  attr_reader :feed_tags_ignored

  # lines: [[source, line_no, hash]]. Returns findings, deduplicated per response line, rule
  # and owner (the first JSON path is kept).
  def scan(lines, ops_steps: nil, signins: nil, resumes: nil, logouts: nil, tags: :auto, refused: nil)
    analysis = self.class.tag_analysis(lines.group_by { |source, _, _| source }.map { |source, list| [source, list.map { |entry| entry[2] }] }, tags)
    raise ArgumentError, analysis[:problem] if analysis[:problem]

    @tags_on = analysis[:run] == :tagged
    if @tags_on && (Array(signins).any? || Array(logouts).any?)
      raise ArgumentError, 'a capture with recorder tags takes no --signin or --logout entry: the tags name the PCs (record untagged, or drop the entries)'
    end
    findings = []
    seen = Set.new
    @ops_supplied = Set.new(Array(ops_steps).map(&:to_s))
    # an admin session is earned only by a sign-in row, never by a step named for the whole run (R2-C1)
    if @ops_supplied.any? { |step| step.start_with?('admin:') }
      raise ArgumentError, 'ops_steps cannot name an admin session: use signins: ["<account>@<pc id>#<n>"] for one sign-in row'
    end
    @priv_named = parse_priv_signins(signins)
    @hd_refused_entries = refused # `--refused`, parsed by helpdesk_begin_scan (R3 minor 2)
    @priv_resumes = parse_priv_resumes(resumes)
    @priv_logouts = parse_priv_logouts(logouts)
    @priv_logout_count = 0
    @priv_used = Set.new
    @priv_signin_counts = Hash.new(0)
    @priv_deadlines = {}
    @priv_resumable = {}
    @priv_relay_held = {}     # S5bc R1: pc => account id of a relay sign-in held there (a host row never lists a relay)
    @priv_keyboard = {}       # S5bc R3-SCANNER2: pc => true while the held admin step came from a typed (keyboard) sign-in, no foothold, no relay
    @priv_kinds = {}          # pc => [via, relay] of the session that earned the held admin step (R4-2)
    @priv_logout_pending = {} # pc => account a named --logout ended, until an answer lists that PC's session state (R4-5)
    @priv_signin_pending = nil # { account:, pc: } of a named keyboard sign-in until the desktop that follows it (R4-7)
    @priv_last_named = nil
    @ops_earned = @ops_supplied | @ops_start_steps
    @ops_ink_public = Set.new # ink-set gating global names a served setter ink has made public so far (R3 minor 3)
    @crack_earned = Set.new # NPC ids a 200 POST /crack answer of the exact cracked shape named, so far (S7)
    @crack_running_credits = 0 # well formed 200 running answers not yet used by a salted grant (S7)
    @crack_running_seen = false # a well formed 200 running answer so far (R2-L4: a running row or a wait map follows one)
    @crack_runs_seen = false # a 200 nomatch answer with `runs: 1` so far (R2-L3: the strong record's first run)
    @crack_infeasible_seen = false # a well formed 200 infeasible answer so far (R2-L4)
    @crack_by_id = {} # tagged runs only (hardening U2): hash id => { credits:, running_seen:, runs_seen:, infeasible_seen:, run_start: }
    @crack_last_grant = nil # the accounts the cracked answer of the current row granted, nil if none or not grantable (R2-L2)
    @fact_granted = @fact_start_ids.dup # award fact ids a 200 answer of the server's own shape has granted so far, and the start items' (S7 R2-L1)
    @fact_game_earned = @game && !@fact_entries.empty? ? Array(@game.earned_fact_ids).map(&:to_s).to_set : nil
    @networks_swept = Set.new # network ids with an earlier 200 POST /network/scan answer (success, network.id, swept: true) this run; the capture only
    @shares_opened = Set.new # resource ids with an earlier successful GET /container/<share or item in it> this run
    legit = Set.new # items already served by their own allowed route earlier in the run
    mfa_begin_scan # S8a: the second-step rules' own state
    tag_begin_scan # hardening U1b: the tag refutation rule's window and present map
    helpdesk_begin_scan # S8b: the helpdesk rules' own state
    harvest_begin_scan # S5b, S5c
    prepare_feed_base(lines)
    prepare_plant_rows(lines)
    lines.each_with_index do |(source, line_no, row), index|
      next unless row.is_a?(Hash)

      note_feed_unreadable(row) if feed_unreadable?(row)
      body = if row.key?('dom') then row['dom']
      elsif row.key?('body') then row['body']
      else row['bodyText']
      end
      @mfa_row_ref = "#{source}:#{line_no}"
      if body.nil?
        tag_note_bodyless(row)
        mfa_note_bodyless(row)
        ls_note_bodyless(row) # S8c lock second step: a lost answer may have been a cancel or an expiry
        next
      end

      ctx = response_context(row).merge(index: index, row: row)
      body = log_rows_without_typed(body) if ctx[:log_rows]
      add = lambda do |rule, owner, json_path|
        key = [source, line_no, rule, owner]
        next if seen.include?(key)

        seen << key
        findings << Finding.new(rule: rule, owner: owner, route: ctx[:route], source: source, line: line_no,
                                cmd_seq: row['cmdSeq'], json_path: json_path)
      end
      @hv_body = body # S5b, S5c
      scan_tags(body, row, add)
      note_privilege_before(body, ctx, row)
      note_crack_earned(body, ctx, row)
      scan_passwords(body, ctx, legit, add)
      scan_capture_secrets(body, ctx, add)
      scan_withheld_keys(body, add)
      scan_login_content(body, ctx, legit, add)
      scan_locked_content(body, add)
      scan_share_content(body, ctx, legit, add)
      scan_network_strings(body, ctx, add)
      note_ops_steps(body, ctx, row)
      ops_note_ink_served(body, ctx, row)
      scan_ops_strings(body, ctx, add)
      scan_ops_global_keys(body, add)
      scan_ops_services(body, add)
      scan_ops_room_keys(body, ctx, add)
      scan_ops_unswept_blocks(body, add)
      scan_ops_finding_rows(body, add)
      scan_ops_never_keys(body, add)
      scan_ops_techniques(body, ctx, add)
      scan_ops_technique_answer(body, ctx, add)
      scan_ops_session_keys(body, ctx, add)
      scan_privilege_keys(body, add)
      scan_privilege_log_rows(body, ctx, add)
      scan_harvest(body, ctx, row, add) # S5b, S5c
      scan_ops_foothold_views(body, ctx, add)
      scan_wifi_secrets(body, add)
      scan_workarounds(body, ctx, add)
      scan_lockouts(body, ctx, add)
      scan_reacts_key(body, add)
      note_feed_served(body, ctx)
      scan_feed(body, ctx, add)
      scan_credentials(body, add)
      scan_crack(body, ctx, row, add)
      scan_facts(body, ctx, row, add)
      scan_log_rows(body, ctx, add)
      note_share_opened(body, ctx, row)
      # S8b first: it judges the row and answers the body the second-step rules see (the own-phone code, number choices and flag a
      # desk's re-enrolment earned taken out of a copy; a lock-form answer is never one). The lock rules (S8c) come after it, so they
      # never call an earned own-phone secret a leak, and judge a lock-form answer whole.
      body = scan_helpdesk(body, row, add)
      scan_lock_steps(body, row, add) # S8c lock second step
      scan_tag_rule(body, row, ctx, add) # hardening U1b: 3.3, the tag refutation rule (both rule sets use it)
      scan_mfa(body, row, add)
      note_network_swept(body, ctx, row)
    end
    mfa_finish_scan
    findings
  end

  def report_lines(findings)
    findings.map do |f|
      cmd = f.cmd_seq.nil? ? 'before the first command' : "command at log seq #{f.cmd_seq}"
      redact("FINDING #{f.rule}  owner=#{f.owner}  route=#{f.route}  response=#{f.source}:#{f.line} " \
             "(#{cmd})  at=#{f.json_path}")
    end
  end

  # Replaces any secret value in an output line, as a last guard.
  def redact(text)
    out = text.dup
    secret_values.each { |v| out = out.gsub(v, '[withheld]') if v.length >= 3 }
    out
  end

  # S8a (feature A22): the second-step rules' text, kept apart so a merge of other rules touches no line of these
  MFA_RULE_TEXT = {
    'mfa_secret' => 'a one-time code, match number, number choices, device secret or habit key outside the one answer the server gives ' \
                    'the holder of the device or phone (GET mfa/device, GET mfa/phone), in the shape the controller sends, or a second-step answer of a shape the controller never sends',
    'mfa_session' => 'a session answer at a PC that asks for a second step, when that step was not passed in the run (and the account is not exempt, the way in is not a token, invite, claim or technique, and the session is not the account\'s own locked one)'
  }.freeze

  RULE_TEXT = {
    'password' => 'an NPC password in a response',
    'capture_secret' => 'a non-account capture secret outside a GET /capture_secrets answer or a capture page',
    'signin_content' => 'sign-in PC content outside its own container response',
    'stick_content' => "a habit USB stick's files outside a container or unlock response for that stick",
    'profile_content' => 'profile content outside a sign-in PC container response',
    'profile_admin_read' => 'an account profile\'s content in a container answer when the session there is not of an account the profile admits and no admin session was earned at a PC whose owner it admits',
    'locked_content' => 'locked container content in a response that marks it locked',
    'share_content' => 'file share content outside a container response for that share',
    'network_string' => 'a network or resource name, host or observations outside the network routes',
    'ops_string' => 'a host, share, address, range, product, version or service text before the sweep, scan, check, confirm or first listing that earns it (a range or listed address also in a non-network answer; a link id, a global name or an unlinked catalog module at any stage; a services key on an unscanned host)',
    'wifi_secret' => 'a Wi-Fi SSID or pre-shared key in any response (the key is compared on the server, never served)',
    'withheld_key' => 'a withheld key (creds, role, awareness, workarounds, workNeeds, frustration, feed, or a habits key other than screen and print such as locksScreen, writesDown, password, holdsDoors or usb) on an NPC record',
    'workaround' => 'a workaround (its kind beside its target) outside a hand-over',
    'feed_text' => "a feed post's or feed fact's whole text before the server served it",
    'feed_fact_key' => 'an object keyed by a feed fact id with a text key before its post was served, or a bootstrap social.intelFacts that is not an object',
    'feed_reply_target' => 'a feed reply whose replyTo names a post the server had not served yet',
    'feed_reacts_key' => 'an authored reacts key in a response (reactions are derived on the server, never shipped as authored)',
    'feed_reaction_target' => 'a feed reaction on a post the server had not served yet',
    'feed_reaction_key' => 'a feed reaction with a key outside like, laugh, sad, angry',
    'feed_reaction_reactor' => 'a feed reaction from an NPC with no served post yet',
    'lockout_list' => 'a list of sign-in lockouts or failures, a lockout key, a lockedOut list outside GET /scenario ' \
                      'npcFrustration, a lockedOut flag outside a check or sign-in answer, or a lockoutPcs entry that is not a locked-out PC',
    'lockout_unrecorded' => 'a lockout the server\'s check did not record',
    'log_row' => 'a /log_rows answer with a key it may not carry, a registered log secret, or a raw scenario id in a cell',
    'credential_registry' => 'a credentials key in a response (the credential registry is server-only, stripped from the bootstrap)',
    'credential_unheld' => 'a registry credential in a GET /keyring answer whose proof does not hold in the recorded state',
    'credential_password_value' => 'a registry password credential carrying its password value in a GET /keyring answer',
    'credential_clock' => 'a credentialClock key, or a recorded token clock value, in a response (the token clock is server-only; the client gets expiresInS only)',
    'credential_field' => 'an item-level credential field in a response (server-only; both client filters strip it)',
    'keyring_capture_key' => 'a captures entry in a GET /keyring answer with a key other than tag, source or account (the map carries no value)',
    **HelpdeskLeakRules::RULE_TEXT,
    'mfa_secret' => MFA_RULE_TEXT['mfa_secret'],
    'mfa_session' => MFA_RULE_TEXT['mfa_session'],
    'crack_key' => 'a key the browser never gets from the cracker (the recipe, the difficulty, the earned-fact and cracking state) or a misplaced or unearned crackFacts',
    'crack_row' => 'a hash row outside a GET /keyring answer, or with a key or value the server\'s row does not have (a password, routes, connectsTo), or a malformed readyInSeconds map',
    'crack_answer' => 'a POST /crack answer that is not exactly the shape of its status or refusal (a running answer carries only the wait)',
    'crack_unearned' => 'a cracked keyring entry, or its password, that no earlier 200 POST /crack cracked answer named, or one that is not the server\'s row',
    'ops_tag' => 'a recorder pc tag on a 200 PC-route row that names no sign-in PC of the scenario, a PC that does not admit the account that signed in, or a PC other than the one the answer names (a lock answer or an `mfaRequired` answer pcId, a remote sign-in host label); and a tagged sign-in that the first answer about its PC refutes (another account shown, or no session while its deadline has not passed), or that another PC\'s desktop shows by a keyboard password where the run holds the account at no PC but the tagged one',
    'harvest_key' => 'a cached-account or account-kind key in a response (cachedAccounts, cachedAt, harvestedAccounts, accountKind, localTo, accountOnly, or creds.domain), or a hashId outside a POST /harvest_credentials answer',
    'harvest_row' => 'a POST /harvest_credentials answer that is not exactly the server\'s shape (a refusal with rows, a row with a key, a password or a picture an account-only account has not)',
    'harvest_unearned' => 'a collect answer or row at a PC with no admin session earned there in the run (a keyboard sign-in, or a proved relay administrator), for an account that PC does not declare (a borrow-gated account needs a borrow "done" answer earlier in the capture and the game\'s own cachedAt record: a game row from before cachedAt reads as no borrow), or whose hashId is not that PC\'s hash record',
    'harvest_hash' => 'a hash row whose proof is harvested listed in a GET /keyring answer before a collect answer named its hashId',
    'account_only' => 'an account-only account\'s room entry, tile, display name or username before the answer that earns it (a typed sign-in for the display name, a credited collect row or its hash row for both)',
    'relay_admin' => 'a relay session shown with admin unless the scenario holds an assist invite for that account at that PC, marks the account creds.admin true, the PC admits it, and the game agrees',
    'fact_unearned' => "an intel fact's entry, label or text before the answer that grants it (the entry only in the bootstrap's social.intelFacts after the grant, the top-level facts of an inventory answer, the entry of a grant_fact reward or the facts of a give_item reward, in the server's own shape), or any entry of a fact the game has not earned"
  }.merge(LockStepLeakRules::LOCK_STEP_RULE_TEXT).freeze # S8c lock second step

  private

  def secret_values
    @secret_values ||= (@passwords.keys + @capture_secrets.keys + @items.values.flat_map { |i| i[:strings] } + @network_strings.keys + @ops_strings.keys +
                        @wifi_secrets.keys + @share_items.values.flat_map { |i| i[:strings] } + @feed_texts.keys).uniq.sort_by { |v| -v.length }
  end

  # ---- catalogue ---------------------------------------------------------------------------

  WORKAROUND_TARGET_KEYS = %w[door prop event pc with].freeze
  # Kept equal to BreakEscape::AccessWork::REACTION_KEYS (the scanner keeps its own copy; a unit
  # test checks they match)
  REACTION_KEYS = %w[like laugh sad angry].freeze

  # Kept equal to BreakEscape::AccessWork::WORKAROUND_KINDS (the scanner loads no Rails code)
  WORKAROUND_KINDS = %w[writes_down prop_door emit borrow_session share_login].freeze

  # Every room NPC's own workarounds, and each role's list (an NPC with none of its own uses
  # its role's): the kind and the first target key it authors. A kind with no target (a
  # writes_down) is identified by nothing beyond its kind, so it is not catalogued.
  def collect_workarounds
    lists = []
    each_room_npc { |npc| lists << [npc['id'], npc['workarounds']] if npc['workarounds'].is_a?(Array) }
    roles = @data['roles'].is_a?(Hash) ? @data['roles'] : {}
    roles.each { |role, r| lists << ["role:#{role}", r['workarounds']] if r.is_a?(Hash) && r['workarounds'].is_a?(Array) }
    lists.each do |owner, list|
      list.each_with_index do |w, i|
        next unless w.is_a?(Hash) && w['do'].is_a?(String)

        key = WORKAROUND_TARGET_KEYS.find { |k| w[k].is_a?(String) && !w[k].empty? }
        @workarounds << { owner: owner, index: i, do: w['do'], target: [key, w[key]] } if key
      end
    end
  end

  def collect_passwords
    reveal = @data.dig('social', 'captures', 'revealSecret') == true
    each_room_npc do |npc|
      creds = npc['creds']
      next unless creds.is_a?(Hash)

      password = creds['password']
      next unless password.is_a?(String) && !password.empty?

      id = npc['id'].to_s
      (@passwords[password] ||= []) << id
      @capture_npcs << id if reveal && BreakEscape::Game.capture_route?(npc)
    end
  end

  # Non-account capture secrets (step 3, SCENARIO_FORMAT_HARDENING_PLAN): the `secret` on an
  # add_capture action, an addCapture mapping or a non-account NPC's usePayload, keyed by target
  # id. The server serves these only through GET /capture_secrets once the capture is earned (and
  # its proof holds), so, like an account password, the value must appear nowhere else. Account
  # secrets stay with collect_passwords (they are an NPC's creds.password, caught there); a writer
  # on an account holder is skipped here, as build_authored_capture_secrets does.
  def collect_capture_secrets
    cm = BreakEscape::CaptureModel
    cm.each_capture_writer(@data) do |capture, _kind, _path, owner|
      next if owner.is_a?(Hash) && cm.account_holder?(owner)

      add_capture_secret(capture['secret'], capture['targetId'], capture['proof'])
    end
    each_room_npc do |npc|
      payload = npc['usePayload']
      next unless payload.is_a?(Hash) && !cm.account_holder?(npc)

      add_capture_secret(payload['secret'], payload['targetId'] || npc['id'], payload['proof'])
    end
  end

  def add_capture_secret(secret, target, proof = nil)
    return unless secret.is_a?(String) && !secret.strip.empty?

    owner = target.is_a?(String) && !target.strip.empty? ? target.strip : 'capture'
    owners = (@capture_secrets[secret.strip] ||= [])
    owners << owner unless owners.include?(owner)
    @capture_secret_proofs[secret.strip] << (proof.is_a?(Hash) ? proof : nil)
  end

  # The proofs of a capture secret whose writers all carry one, or nil (E0.3)
  def capture_secret_proofs(secret)
    list = @capture_secret_proofs.fetch(secret, [])
    list.empty? || list.any?(&:nil?) ? nil : list
  end

  def each_room_npc(&block)
    BreakEscape::Game.scenario_room_npcs(@data).each(&block)
  end

  def collect_items
    @stick_ids = habit_stick_ids
    rooms = @data['rooms']
    (rooms.is_a?(Hash) ? rooms.values : []).each do |room|
      next unless room.is_a?(Hash)

      walk_children(room, base_ctx)
    end
    profiles = @data['accountProfiles']
    (profiles.is_a?(Hash) ? profiles : {}).each do |profile_id, profile|
      next unless profile.is_a?(Hash)

      walk_list(profile['contents'], base_ctx.merge(scope: :profile, profile: profile_id.to_s))
    end
    # Starting items and other top-level objects are public.
    walk_list(@data['startItemsInInventory'], base_ctx)
  end

  # Networks: the strings a foothold's view shows and the content of file shares (step 6).
  def collect_network_secrets
    public_strings = room_data_strings
    usable = ->(v) { v.is_a?(String) && v.strip.length >= MIN_NETWORK_STRING && !public_strings.include?(v.strip) }
    networks = @data['networks'].is_a?(Hash) ? @data['networks'] : {}
    networks.each do |net_id, net|
      next unless net.is_a?(Hash) && usable.call(net['name'])

      (@network_strings[net['name'].strip] ||= []) << "network:#{net_id}"
    end
    resources = @data['resources'].is_a?(Hash) ? @data['resources'] : {}
    resources.each do |res_id, res|
      next unless res.is_a?(Hash)

      %w[name host observations].each do |field|
        next unless usable.call(res[field])

        owners = (@network_strings[res[field].strip] ||= [])
        owners << "resource:#{res_id}" unless owners.include?("resource:#{res_id}")
      end
      walk_share(res['contents'], res_id.to_s, [], usable)
    end
  end

  # A Wi-Fi SSID and pre-shared key (slice 9.3b W, 5.3) are never sent to the browser: the
  # networks block is deleted whole from the bootstrap and the key is only compared on the
  # server. A key the scenario deliberately shows the player in authored room text (a note, a
  # document) is not a hidden secret, so it is skipped, the same rule network_strings uses.
  def collect_wifi_secrets
    public_strings = room_data_strings
    networks = @data['networks'].is_a?(Hash) ? @data['networks'] : {}
    networks.each do |net_id, net|
      wifi = net.is_a?(Hash) ? net['wifi'] : nil
      next unless wifi.is_a?(Hash)

      %w[ssid psk].each do |field|
        v = wifi[field]
        next unless v.is_a?(String) && v.strip.length >= MIN_NETWORK_STRING
        next if public_strings.any? { |s| s.include?(v.strip) }
        # E0.3: a key that is also a capture secret whose writers all carry a proof is served on
        # GET /capture_secrets once the proof holds, so scan_capture_secrets judges it there (by
        # the order of the plant). With no proof the server never serves it: a Wi-Fi secret.
        next if field == 'psk' && capture_secret_proofs(v.strip)

        (@wifi_secrets[v.strip] ||= []) << "network:#{net_id}"
      end
    end
  end

  def walk_share(list, resource_id, ancestors, usable)
    (list.is_a?(Array) ? list : []).each do |item|
      next unless item.is_a?(Hash)

      strings = CONTENT_FIELDS.filter_map { |f| item[f].strip if usable.call(item[f]) }.uniq
      label = item['id'] ? item['id'].to_s : "#{resource_id}/unnamed-#{@share_items.length + 1}"
      # A file in a share that holds a password holds it on purpose, as a note in a room
      # does (the feature scenario's letter and handover note, slice 9.3a step 8), but only
      # where the share's content may be: kept apart from the room notes (review R1 M2)
      share_clues(item, label, resource_id, ancestors)
      @share_item_pairs << [resource_id, item['id'].to_s] if item['id']
      @share_items[label] = { strings: strings, resource: resource_id, ancestors: ancestors.dup } if strings.any?
      walk_share(item['contents'], resource_id, item['id'] ? ancestors + [item['id'].to_s] : ancestors, usable)
    end
  end

  # Every string room data ships as authored: rooms, door signs, objects and NPCs, except the
  # keys the server withholds, sign-in PC desktops, the contents of locked containers and the
  # `secret` of a capture descriptor (a hash under capture, addCapture or usePayload), which
  # Game#strip_capture_secrets! removes before room data ships (E0.3).
  def room_data_strings
    out = Set.new
    walk = lambda do |node, descriptor = false|
      case node
      when String then out << node.strip
      when Array then node.each { |v| walk.call(v) }
      when Hash
        hidden = BreakEscape::Game.login_pc?(node) || node['locked'] == true || habit_stick?(node)
        node.each do |k, v|
          next if WITHHELD_ROOM_KEYS.include?(k)
          next if k == 'contents' && hidden
          next if k == 'secret' && descriptor

          walk.call(v, CAPTURE_DESCRIPTOR_KEYS.include?(k) && v.is_a?(Hash))
        end
      end
    end
    walk.call(@data['rooms']) if @data['rooms'].is_a?(Hash)
    out
  end

  def base_ctx
    { scope: nil, profile: nil, pc: nil, ancestors: [], locked_ancestors: [] }
  end

  def walk_list(list, ctx)
    (list.is_a?(Array) ? list : []).each { |item| walk_item(item, ctx) if item.is_a?(Hash) }
  end

  def walk_children(hash, ctx)
    CHILD_KEYS.each { |key| walk_list(hash[key], ctx) }
  end

  def walk_item(item, ctx)
    note_clues(item)
    if npc_record?(item)
      walk_children(item, ctx)
      return
    end

    strings = content_strings(item)
    secret = ctx[:scope] || ctx[:locked_ancestors].any?
    if secret
      @items[item_label(item, ctx)] = {
        strings: strings, scope: ctx[:scope], profile: ctx[:profile], pc: ctx[:pc],
        ancestors: ctx[:ancestors].dup, locked_ancestors: ctx[:locked_ancestors].dup
      }
    elsif !secret
      strings.each { |s| @public_strings << s }
    end

    child_ctx = ctx.dup
    if BreakEscape::Game.login_pc?(item) && item['id']
      @login_pcs << item['id'].to_s
      child_ctx = ctx.merge(scope: :signin, pc: item['id'].to_s, profile: nil, ancestors: [])
    elsif habit_stick?(item)
      sid = item['id'].to_s
      child_ctx = ctx.merge(scope: :stick, pc: nil, profile: nil, ancestors: [sid])
      add_default_stick_file(item, child_ctx)
    else
      child_ctx = ctx.merge(ancestors: ctx[:ancestors] + [item['id'].to_s]) if item['id']
      if item['locked'] == true && item['id']
        child_ctx = child_ctx.merge(locked_ancestors: ctx[:locked_ancestors] + [item['id'].to_s])
      end
    end
    walk_children(item, child_ctx)
  end

  # Review R3 n3: a stick string that another secret also carries is that secret's, so the other
  # file's own /container answer is not reported as stick_content
  def drop_shared_stick_strings
    others = Set.new
    @items.each_value { |info| info[:strings].each { |s| others << s } unless info[:scope] == :stick }
    @share_items.each_value { |info| info[:strings].each { |s| others << s } }
    @items.each_value { |info| info[:strings] = info[:strings].reject { |s| others.include?(s) } if info[:scope] == :stick }
  end

  # Every habit NPC's stick id (BreakEscape::AccessWork.usb_stick: a storage usb item in itemsHeld)
  def habit_stick_ids
    BreakEscape::AccessWork.usb_habit_sticks(@data).map { |_npc, stick| stick['id'].to_s }.to_set
  end

  def habit_stick?(node)
    @stick_ids ||= habit_stick_ids
    node.is_a?(Hash) && node['type'] == 'usb' && node['id'] && @stick_ids.include?(node['id'].to_s)
  end

  # A stick with no authored files holds the engine's default one, which no scenario text names
  def add_default_stick_file(stick, ctx)
    files = stick['contents']
    return if files.is_a?(Array) && files.any? { |f| f.is_a?(Hash) }

    @items["#{stick['id']}_work_file"] = {
      strings: [BreakEscape::AccessWork::USB_STICK_DEFAULT_FILE, BreakEscape::AccessWork::USB_STICK_DEFAULT_TEXT], scope: :stick, profile: nil, pc: nil,
      ancestors: ctx[:ancestors].dup, locked_ancestors: []
    }
  end

  # The item's id; an item without one (data that skipped the id stamp) is named by where it sits.
  def item_label(item, ctx)
    return item['id'].to_s if item['id']

    @unnamed = (@unnamed || 0) + 1
    parent = ctx[:ancestors].last || ctx[:pc] || ctx[:profile] || 'scenario'
    "#{parent}/unnamed-#{@unnamed}"
  end

  def npc_record?(hash)
    hash.key?('npcType') || hash.key?('creds') || hash.key?('rfidCard') && !hash.key?('type')
  end

  def content_strings(item)
    CONTENT_FIELDS.filter_map do |field|
      v = item[field]
      v.strip if v.is_a?(String) && v.strip.length >= MIN_CONTENT_LENGTH
    end.uniq
  end

  # An item (not an NPC) whose own authored strings hold a password holds it on purpose:
  # a note, a postitNote, a document (section 5.6, "Deliberate clues").
  def note_clues(item)
    return if npc_record?(item) || @passwords.empty?

    own_strings(item).each do |str|
      @passwords.each_key do |password|
        next unless contains_password?(str, password)

        @clue_texts[password] << str
        @clue_holders[password] << item['id'].to_s if item['id']
      end
    end
  end

  # A share item whose own strings hold a password: recorded with its share and folders, so
  # the exemption applies only in a /container answer for that share or a folder in it, or
  # after the item has been served that way (scan_passwords, share_clue?).
  def share_clues(item, label, resource_id, ancestors)
    return if npc_record?(item) || @passwords.empty?

    own_strings(item).each do |str|
      @passwords.each_key do |password|
        next unless contains_password?(str, password)

        entry = @share_clues[password].find { |e| e[:label] == label }
        unless entry
          entry = { label: label, holder: item['id']&.to_s, texts: Set.new, resource: resource_id, ancestors: ancestors.dup }
          @share_clues[password] << entry
        end
        entry[:texts] << str
      end
    end
  end

  # Strings on the item itself and in its non-item fields (observationVariants and the like),
  # not in the items it contains.
  def own_strings(node, top: true)
    case node
    when String then [node]
    when Array then node.flat_map { |v| own_strings(v, top: false) }
    when Hash
      node.flat_map do |k, v|
        next [] if top && CHILD_KEYS.include?(k)
        next [] if !top && v.is_a?(Hash) && v.key?('type') # a nested item

        own_strings(v, top: false)
      end
    else []
    end
  end

  def contains_password?(str, password)
    return false unless str.is_a?(String)

    if password.length >= MIN_SUBSTRING_PASSWORD
      str.include?(password)
    else
      str.match?(/(?<![A-Za-z0-9])#{Regexp.escape(password)}(?![A-Za-z0-9])/)
    end
  end

  # ---- scanning ----------------------------------------------------------------------------

  def response_context(row)
    if row.key?('dom')
      # E0.3: only a page labelled as a capture page (a capture log, a captures terminal) is
      # exempt like a GET /capture_secrets answer; any other page (a device console) is scanned
      return { route: "page #{row['label'] || 'dom'}", container: nil, unlock: false,
               capture_secrets: row['label'].to_s.match?(CAPTURE_PAGE_LABEL),
               network: false, any_container: false, scenario: false }
    end

    method = row['method'].to_s.upcase
    path = row['path'].to_s.split('?').first.to_s
    container = method == 'GET' && path =~ %r{/container/([^/]+)\z} ? URI.decode_www_form_component(Regexp.last_match(1)) : nil
    {
      route: "#{method} #{path}",
      container: container,
      unlock: method == 'POST' && path.end_with?('/unlock'),
      capture_secrets: path.end_with?('/capture_secrets'),
      network: path.end_with?('/network') || path.include?('/network/'),
      any_container: path.include?('/container/'),
      scenario: method == 'GET' && path.end_with?('/scenario'),
      room: method == 'GET' && path.match?(%r{/room/[^/]+\z}),
      login_accounts: method == 'GET' && path.end_with?('/login_accounts'),
      # A non-empty foothold= or from= in the query takes the server's remote branch.
      remote_query: row['path'].to_s.match?(/[?&](foothold|from)=[^&]/),
      npc_workaround: method == 'POST' && path.end_with?('/npc_workaround'),
      npc_frustration: method == 'POST' && path.end_with?('/npc_frustration'),
      login: method == 'POST' && path.end_with?('/login'),
      status: row['status'],
      mfa_verify_strict: method == 'POST' && path.match?(%r{/games/[^/]+/mfa/verify\z}),
      logout: method == 'POST' && path.end_with?('/logout'),
      lock_session: method == 'POST' && path.end_with?('/lock_session'),
      friendface_phone: method == 'POST' && path.end_with?('/friendface_phone'),
      keyring: method == 'GET' && path.end_with?('/keyring'),
      # S7 crack rules: the exact game route (the older rules above keep their own looser matching)
      crack: method == 'POST' && path.match?(%r{\A(?:/break_escape)?/games/\d+/crack\z}),
      crack_keyring_route: method == 'GET' && path.match?(%r{\A(?:/break_escape)?/games/\d+/keyring\z}),
      crack_keyring: method == 'GET' && row['status'].is_a?(Integer) && row['status'] == 200 && path.match?(%r{\A(?:/break_escape)?/games/\d+/keyring\z}),
      ops_scan: method == 'POST' && path.end_with?('/network/scan'),
      ops_check: method == 'POST' && path.end_with?('/network/check'),
      ops_confirm: method == 'POST' && path.end_with?('/network/confirm'),
      ops_technique: method == 'POST' && path.end_with?('/network/technique'),
      inventory_add: ops_inventory_add_id(row, method, path),
      network_view: method == 'GET' && path.end_with?('/network'),
      log_rows: method == 'GET' && path.end_with?('/log_rows'),
      harvest: method == 'POST' && path.match?(%r{\A(?:/break_escape)?/games/\d+/harvest_credentials\z}), # S5b
      log_rows_ok: method == 'GET' && path.end_with?('/log_rows') && row['status'].is_a?(Integer) && row['status'] == 200
    }
  end

  # Walks every string in a body, with its JSON path and the nearest enclosing hash id.
  def each_string(node, path = '$', owner_id = nil, &block)
    case node
    when String then yield node, path, owner_id
    when Array then node.each_with_index { |v, i| each_string(v, "#{path}[#{i}]", owner_id, &block) }
    when Hash
      id = node['id'].is_a?(String) || node['id'].is_a?(Integer) ? node['id'].to_s : owner_id
      node.each { |k, v| each_string(v, "#{path}.#{k}", id, &block) }
    end
  end

  def scan_passwords(body, ctx, legit, add)
    return if @passwords.empty?

    note = ctx[:login_accounts] ? served_note_password(body) : nil
    shared = ctx[:npc_workaround] ? heard_share_password(body) : nil
    # A GET /keyring answer's implicit capture entries carry the captured account's own
    # password, just as GET /capture_secrets does. Exempt the `password` field on a
    # `source: "capture"` entry only when its id is `<npcId>.password` for an account the
    # recorded state serves as captured (Game#account_capture_usernames) and the password found
    # there is that NPC's own (carry-in m3): the `source` label alone exempts nothing. A
    # registry-sourced entry is never exempted, so a password on one is still flagged.
    keyring_capture_paths = ctx[:keyring] && @game ? keyring_capture_password_paths(body) : nil
    cracked_paths = ctx[:crack_keyring] ? crack_password_paths(body) : nil
    each_string(body) do |str, json_path, holder|
      @passwords.each do |password, owners|
        next unless contains_password?(str, password)
        next if deliberate_clue?(password, str, holder)
        next if share_clue?(password, str, holder, ctx, json_path, legit)
        next if keyring_capture_paths && owners.include?(keyring_capture_paths[json_path])
        next if cracked_paths && owners.include?(cracked_paths[json_path])
        next if note == password && json_path == '$.postitNote'
        next if @noted.include?(password) && json_path.include?('.savedNotes[')
        next if shared == password && share_path?(json_path)
        next if reveal_secret? && @shared.include?(password) && json_path.include?('.captures')

        owners.each do |npc_id|
          next if ctx[:capture_secrets] && @capture_npcs.include?(npc_id) && (@served_npcs.nil? || @served_npcs.include?(npc_id)) &&
                  account_proof_held_before?(npc_id, ctx[:index])

          add.call('password', "npc:#{npc_id}", safe_path(json_path))
        end
      end
    end
  end

  # A non-account capture secret anywhere but the two routes that legitimately serve it: a GET
  # /capture_secrets answer and a capture page the tester read (a dom row, labelled a capture log
  # or captures terminal). Both set ctx[:capture_secrets]. The match rule mirrors a password: a
  # secret of six or more characters is matched as a substring, a shorter one as a whole token.
  #
  # E0.3: on those routes a secret whose writers all carry a proof passes only when one of its
  # proofs held before the row (proof_held_before?).
  def scan_capture_secrets(body, ctx, add)
    return if @capture_secrets.empty?

    each_string(body) do |str, json_path, _owner|
      @capture_secrets.each do |secret, targets|
        next unless contains_password?(str, secret)
        next if ctx[:capture_secrets] && capture_secret_served_in_order?(secret, ctx[:index])

        targets.each { |t| add.call('capture_secret', "capture:#{t}", safe_path(json_path)) }
      end
    end
  end

  # The password a /login_accounts answer may carry as its note (slice 9.1, 5.3): its own
  # pc_id names a sign-in PC whose owner the game says written_down?. Recorded, so a later
  # savedNotes copy of it is allowed. nil without a game.
  def served_note_password(body)
    return nil unless @game && body.is_a?(Hash) && body['postitNote'].is_a?(String)

    pc = @game.find_login_pc(body['pc_id'].to_s)&.dig(:object)
    owner = pc && @game.login_pc_owner(pc)
    return nil unless owner && @game.written_down?(owner)

    password = owner.dig('creds', 'password')
    return nil unless password.is_a?(String) && contains_password?(body['postitNote'], password)

    @noted << password
    password
  end

  SHARE_PATHS = %w[$.line $.note].freeze

  # The capture's note (served in the bootstrap/answer `captures` record, server-owned since 6a)
  # holds the password only where social.captures.revealSecret is on (review R1 m3)
  def share_path?(json_path)
    SHARE_PATHS.include?(json_path) || (json_path == '$.capture.note' && reveal_secret?)
  end

  def reveal_secret?
    @data.dig('social', 'captures', 'revealSecret') == true
  rescue TypeError
    false
  end

  # The password a heard share_login answer may carry (sub-slice H, plan 6.5): the capture's
  # targetId is an NPC that authors a share_login, the game lists it in sharedLogins, and the
  # password is that NPC's own. Recorded, so a later savedNotes or se_captures copy is allowed.
  # nil without a game.
  def heard_share_password(body)
    return nil unless @game && body.is_a?(Hash) && body['capture'].is_a?(Hash)
    return nil unless body['line'].is_a?(String) && body['note'].is_a?(String)

    npc_id = body['capture']['targetId'].to_s
    return nil unless @workarounds.any? { |w| w[:owner] == npc_id && w[:do] == 'share_login' }

    shared = @game.player_state.is_a?(Hash) ? @game.player_state['sharedLogins'] : nil
    return nil unless shared.is_a?(Array) && shared.map(&:to_s).include?(npc_id)

    npc = nil
    each_room_npc { |n| npc = n if n['id'].to_s == npc_id }
    password = npc&.dig('creds', 'password')
    return nil unless password.is_a?(String) && !password.empty?

    @shared << password
    @noted << password
    password
  end

  # A workaround outside the places the server hands one over (sub-slice B)
  def scan_workarounds(body, ctx, add)
    walk_hashes(body, '$') do |hash, json_path|
      next unless hash['do'].is_a?(String)

      # An authored entry carries `at`, which no run, pending or done entry does: a leak
      # anywhere, with no exemption (the only way to see a leaked writes_down, which has no target)
      if WORKAROUND_KINDS.include?(hash['do']) && hash.key?('at')
        add.call('workaround', "authored #{hash['do']}", safe_path(json_path))
        next
      end
      next if @workarounds.empty?
      next if ctx[:route].end_with?('/npc_frustration') && json_path =~ /\A\$\.answers\[\d+\]\.(run|pending\[\d+\])\z/
      next if ctx[:scenario] && json_path =~ /\A\$\.npcFrustration\.[^.]+\.(pending|done)\[\d+\]\z/

      @workarounds.each do |w|
        key, value = w[:target]
        next unless hash['do'] == w[:do] && hash[key] == value

        add.call('workaround', "#{w[:owner]}[#{w[:index]}]", safe_path(json_path))
      end
    end
  end

  # ---- sub-slice C: feeds (plan 9.2 and 11) ---------------------------------------------

  def collect_feeds
    facts = @data.dig('social', 'intelFacts')
    facts = {} unless facts.is_a?(Hash)
    each_room_npc do |npc|
      feed = npc['feed']
      next unless feed.is_a?(Hash) && feed['posts'].is_a?(Array)

      feed['posts'].each do |post|
        # Review C R2 nit: the server's own test (AccessWork.present_string? in feed_posts), so a
        # blank id is skipped here too
        next unless post.is_a?(Hash) && post['id'].is_a?(String) && !post['id'].strip.empty?

        key = "#{npc['id']}|#{post['id']}"
        # C3 (plan 9): a post with a reply field adds no feed fact, as on the server (feed_facts)
        reply = BreakEscape::AccessWork.reply_post?(post)
        fid = !reply && post['fact'].is_a?(String) && facts[post['fact']].is_a?(Hash) ? post['fact'] : nil
        @feed_order[npc['id'].to_s] << [post['id'], fid]
        @feed_ordered_ids[npc['id'].to_s] << post['id'] unless post['when'].is_a?(Hash) || reply
        @feed_post_key[post['id']] ||= key
        text = post['text']
        # C3: a reply ships with {name} filled, so it is matched by each literal piece around
        # {name} of MIN_FEED_TEXT or more (the validator's piece rules use the same helper)
        texts = reply ? BreakEscape::AccessWork.reply_text_pieces(text) : [text]
        texts.each do |t|
          (@feed_texts[t] ||= { kind: :post, owner: "feed:#{key}", served: [] })[:served] << key if t.is_a?(String) && t.length >= MIN_FEED_TEXT
        end
        next unless fid

        @feed_fact_ids << fid
        ftext = facts[fid]['text']
        next unless ftext.is_a?(String) && ftext.length >= MIN_FEED_TEXT

        (@feed_texts[ftext] ||= { kind: :fact, owner: "fact:#{fid}", served: [] })[:served] << "fact:#{fid}"
      end
    end
  end

  # A /feed_post answer the server gave (200) whose body the log does not hold as JSON: the
  # capture's bodyError (the browser dropped the body, as on a reload) or an unparsed bodyText
  def feed_unreadable?(row)
    row['path'].to_s.split('?').first.to_s.end_with?('/feed_post') && row['status'].to_i == 200 &&
      !row['body'].is_a?(Hash)
  end

  # Review C R3 m1: the capture's time on an unreadable answer and the game's saved time of an
  # NPC's last reveal (`feedRevealed[npc].at`) are both wall-clock times, so a lost answer
  # captured more than this after that NPC's last reveal cannot have been one of its reveals
  # (it was another NPC's answer, or a tooSoon or done answer).
  LOST_ANSWER_SLACK_S = 5

  # The NPC a /feed_post row's request named (the capture's `npcId`), or nil when the row has no
  # tag, a blank one, or an `npc_id` in its query string (Rails lets the query beat the body, so
  # the body's id may not be the NPC the server revealed for), or when the log's tags were found
  # untrustworthy.
  def feed_row_tag(row)
    return nil if @feed_tags_ignored

    tagged = row['npcId']
    return nil unless tagged.is_a?(String) && !tagged.strip.empty?
    return nil if query_names_npc?(row['query'])

    tagged
  end

  def query_names_npc?(query)
    return false unless query.is_a?(String)

    # Rack splits the query on `;` as well as `&`; over-matching only falls back to the old rule
    CGI.unescape(query).include?('npc_id')
  end

  # Whether an unreadable answer may have been one of `npc_id`'s reveals. A row the capture tagged
  # with the request's `npcId` was that NPC's answer and no other's. An untagged row (a capture
  # file older than the tag) may be any NPC's. Without a capture time or a saved time it may (the
  # log cannot settle it, so the note says so).
  def lost_answer_may_be?(npc_id, row)
    tagged = feed_row_tag(row)
    return false if tagged && tagged != npc_id

    at = @feed_at[npc_id]
    t = capture_time(row)
    at.nil? || t.nil? || t <= at + LOST_ANSWER_SLACK_S
  end

  def capture_time(row)
    row['t'].is_a?(String) ? Time.iso8601(row['t']).to_f : nil
  rescue ArgumentError
    nil
  end

  def note_feed_unreadable(row)
    @feed_unknown_share.each_key { |npc_id| @feed_unknown_seen[npc_id] += 1 if lost_answer_may_be?(npc_id, row) }
  end

  # Reveals the log does not show: the game's saved count less the /feed_post answers the log
  # holds. An unreadable answer (review C R2 m2) may be one of them, but only from its own place
  # in the log, so up to one reveal per unreadable answer is granted there, and only what is
  # still missing after that counts from the first line (a resumed game). An unreadable answer
  # captured after the NPC's last saved reveal is not counted for it (review C R3 m1), and one
  # tagged with another NPC's `npcId` is not counted for it either, so tagged lost rows give out
  # no more shares than there are of them. Untagged rows from older capture files may still be
  # counted for every NPC they could belong to. A complete
  # log gives 0, so every reveal is judged in log order.
  def prepare_feed_base(lines)
    @feed_shown = Hash.new { |h, k| h[k] = [] }
    @saved_shown = {}
    @feed_base = {}
    @feed_fallback = []
    @feed_unknown_share = {}
    @feed_unknown_seen = Hash.new(0)
    @feed_unknown = []
    @feed_ruled_out = []
    @feed_tags_ignored = false
    @feed_at = {}
    return if @feed_order.empty?

    in_log = Hash.new(0)
    unreadable = []
    lines.each do |_source, _no, row|
      next unless row.is_a?(Hash)

      unreadable << row if feed_unreadable?(row)
      next unless row['body'].is_a?(Hash) && row['path'].to_s.split('?').first.to_s.end_with?('/feed_post')

      # every readable answer that names its NPC (a post, done, refused or tooSoon) checks the tag
      tag = feed_row_tag(row)
      @feed_tags_ignored = true if tag && row['body']['npcId'].is_a?(String) && tag != row['body']['npcId']
      next unless row['body']['post'].is_a?(Hash)

      in_log[row['body']['npcId'].to_s] += 1
    end
    revealed = @game&.player_state.is_a?(Hash) ? @game.player_state['feedRevealed'] : nil
    return unless revealed.is_a?(Hash)

    @feed_order.each_key do |npc_id|
      entry = revealed[npc_id].is_a?(Hash) ? revealed[npc_id] : {}
      # C2: the saved reveal set is `shown` (ids) when present, else a legacy `{ n, at }` count
      # migrated to the first n ordered post ids (mirrors AccessWork.feed_shown_ids)
      saved = entry['shown'].is_a?(Array) ? entry['shown'].select { |i| i.is_a?(String) } : @feed_ordered_ids[npc_id].first(entry['n'].to_i)
      @saved_shown[npc_id] = saved
      n = saved.length
      @feed_at[npc_id] = entry['at'].to_f if entry['at'].is_a?(Numeric)
      missing = n - in_log[npc_id]
      next unless missing.positive?

      share = [missing, unreadable.count { |row| lost_answer_may_be?(npc_id, row) }].min
      if share.positive?
        @feed_unknown_share[npc_id] = share
        @feed_unknown << npc_id
      end
      base = missing - share
      next unless base.positive?

      @feed_base[npc_id] = base
      @feed_fallback << npc_id
      @feed_ruled_out << npc_id if share.zero? && unreadable.any? { |row| (tag = feed_row_tag(row)) && tag != npc_id }
    end
  end

  # The post ids this NPC may legitimately carry at this point of the log: the ids the log has
  # shown served so far, plus, where no log line names them (reveals before the log, or a lost
  # /feed_post body), the first of the game's saved reveal ids up to that count. Saved ids are
  # never used as the whole `allowed` on a live run, only to cover reveals the log cannot show.
  def feed_allowed_ids(npc_id)
    ids = @feed_shown[npc_id].dup
    credits = (@feed_base[npc_id] || 0) + [@feed_unknown_seen[npc_id], @feed_unknown_share[npc_id] || 0].min
    saved = @saved_shown[npc_id]
    ids |= (saved - ids).first(credits) if credits.positive? && saved
    ids
  end

  # A /feed_post answer with a post serves the post its own body names and its own fact id (C2:
  # the server serves reactive posts out of authored order, so the served id is read from the
  # answer, not from an authored-order prefix). A GET /scenario feedPosts entry is allowed only
  # for a post among the ids shown so far (feed_allowed_ids), looked up by its own id, and only
  # with that post's authored fact; an out-of-order reactive post the server served is covered by
  # the accumulated ids, so it raises no false feed_text leak.
  def note_feed_served(body, ctx)
    return if @feed_texts.empty? && @feed_fact_ids.empty?
    return unless body.is_a?(Hash)

    if ctx[:route].end_with?('/feed_post') && body['post'].is_a?(Hash)
      npc_id = body['npcId'].to_s
      post_id = body['post']['id']
      return unless post_id.is_a?(String)

      @feed_shown[npc_id] << post_id unless @feed_shown[npc_id].include?(post_id)
      fact = body['fact']
      serve_feed(npc_id, post_id, fact.is_a?(Hash) ? fact['id'] : nil)
    elsif (ctx[:scenario] || ctx[:friendface_phone]) && body['feedPosts'].is_a?(Hash)
      # C3 (plan 9): POST /friendface_phone answers with a feedPosts slice, judged as GET /scenario's
      body['feedPosts'].each do |npc_id, f|
        nid = npc_id.to_s
        allowed = feed_allowed_ids(nid)
        Array(f.is_a?(Hash) ? f['posts'] : nil).each do |item|
          next unless item.is_a?(Hash) && item['post'].is_a?(Hash)

          post_id = item['post']['id']
          next unless allowed.include?(post_id)

          _id, fid = @feed_order[nid].find { |id, _| id == post_id }
          fact = item['fact']
          serve_feed(nid, post_id, fact.is_a?(Hash) && fact['id'] == fid ? fid : nil)
        end
      end
    end
  end

  def serve_feed(npc_id, post_id, fid)
    @feed_posters << npc_id.to_s
    @feed_served << "#{npc_id}|#{post_id}"
    @feed_served << "fact:#{fid}" if fid
  end

  def feed_served?(entry)
    entry[:served].any? { |k| @feed_served.include?(k) }
  end

  # Reactions: a `reacts` key anywhere is the authored list shipped; it needs no feed texts or facts,
  # so it runs outside scan_feed's early return
  def scan_reacts_key(body, add)
    walk_hashes(body, '$') do |hash, json_path|
      next unless hash.key?('reacts')

      owner = hash['id'].is_a?(String) ? "reacts:#{hash['id']}" : 'reacts'
      add.call('feed_reacts_key', owner, safe_path("#{json_path}.reacts"))
    end
  end

  # Reaction items in a /feed_post answer ({ postId, npc, person, key }) and in a feedPosts block
  # (on the item they target: { npc, person, key }). Each target must be served by now (the
  # answer's own post and the block's own items were noted first), each key one of
  # REACTION_KEYS, and each reactor an NPC with a served post.
  def scan_reactions(body, ctx, add)
    return unless body.is_a?(Hash)

    if ctx[:route].end_with?('/feed_post')
      Array(body['reactions']).each_with_index do |r, i|
        next unless r.is_a?(Hash)

        target = r['postId'].is_a?(String) ? @feed_post_key[r['postId']] : nil
        judge_reaction(r, target, r['postId'], "$.reactions[#{i}]", add)
      end
    elsif (ctx[:scenario] || ctx[:friendface_phone]) && body['feedPosts'].is_a?(Hash)
      body['feedPosts'].each do |npc_id, f|
        Array(f.is_a?(Hash) ? f['posts'] : nil).each_with_index do |item, j|
          next unless item.is_a?(Hash) && item['post'].is_a?(Hash)

          post_id = item['post']['id']
          Array(item['reactions']).each_with_index do |r, i|
            next unless r.is_a?(Hash)

            target = post_id.is_a?(String) ? "#{npc_id}|#{post_id}" : nil
            judge_reaction(r, target, post_id, "$.feedPosts.#{npc_id}.posts[#{j}].reactions[#{i}]", add)
          end
        end
      end
    end
  end

  def judge_reaction(item, target, post_id, path, add)
    @reaction_items += 1
    unless target && feed_target_out?(target)
      add.call('feed_reaction_target', target ? "feed:#{target}" : "post:#{post_id}", safe_path(path))
    end
    add.call('feed_reaction_key', "post:#{post_id}", safe_path("#{path}.key")) unless REACTION_KEYS.include?(item['key'])
    reactor = item['npc'].to_s
    add.call('feed_reaction_reactor', "npc:#{reactor}", safe_path("#{path}.npc")) unless feed_poster_out?(reactor)
  end

  # Whether a post ("npc|post_id") may be out at this point of the log: served by a line the log
  # holds, or among the owner's saved reveal ids that a lost /feed_post answer passed so far (or a
  # reveal before the log) accounts for (feed_allowed_ids). Reactions code review R1 m2: a post
  # whose answer body was lost is never served by serve_feed, so a later reaction or reply on it
  # would otherwise be a false leak.
  def feed_target_out?(key)
    return true if @feed_served.include?(key)

    npc_id, post_id = key.split('|', 2)
    @feed_order.key?(npc_id) && feed_allowed_ids(npc_id).include?(post_id)
  end

  # Whether an NPC may have a post out at this point of the log, by the same credit
  def feed_poster_out?(npc_id)
    @feed_posters.include?(npc_id) || (@feed_order.key?(npc_id) && feed_allowed_ids(npc_id).any?)
  end

  def scan_feed(body, ctx, add)
    return if @feed_texts.empty? && @feed_fact_ids.empty?

    scan_reactions(body, ctx, add)

    # C3: a served reply's replyTo names its thread post, which must be out already
    walk_hashes(body, '$') do |hash, json_path|
      target = hash['replyTo']
      next unless target.is_a?(String) && hash['id'].is_a?(String) && @feed_post_key.key?(target)
      next if feed_target_out?(@feed_post_key[target])

      add.call('feed_reply_target', "feed:#{@feed_post_key[target]}", safe_path("#{json_path}.replyTo"))
    end

    each_string(body) do |str, json_path, _owner|
      @feed_texts.each do |text, entry|
        next unless str.include?(text)
        next if feed_served?(entry)

        add.call('feed_text', entry[:owner], safe_path(json_path))
      end
    end
    return if @feed_fact_ids.empty?

    # Plan 9.2: the bootstrap's social.intelFacts stays an object, or grantFact grants any id
    if ctx[:scenario] && body.is_a?(Hash) && body['social'].is_a?(Hash) && !body['social']['intelFacts'].is_a?(Hash)
      add.call('feed_fact_key', 'social.intelFacts', '$.social.intelFacts')
    end
    walk_hashes(body, '$') do |hash, json_path|
      hash.each do |k, v|
        next unless @feed_fact_ids.include?(k) && v.is_a?(Hash) && v.key?('text')
        next if @feed_served.include?("fact:#{k}")

        add.call('feed_fact_key', "fact:#{k}", safe_path("#{json_path}.#{k}"))
      end
    end
  end

  # Credential keyring (CREDENTIAL_KEYRING_PLAN.md, section 6.1). Three leaks:
  # - any response carrying a `credentials` key (the registry is server-only, stripped from the
  #   bootstrap, so it must never reach the browser);
  # - a registry credential served in a GET /keyring answer whose proof does not hold in the
  #   recorded state (@game, read once at scan time, as the lockout records are);
  # - a registry password credential carrying its `password` value (only a captured account's
  #   implicit entry may carry one, and only where GET /capture_secrets already serves it).
  def scan_credentials(body, add)
    walk_hashes(body, '$') do |hash, path|
      add.call('credential_registry', 'credentials', safe_path("#{path}.credentials")) if hash.key?('credentials')
      # The item-level `credential` field is server-only: both client filters strip it, so it
      # must never reach the browser. A second guard on the field R1 m1 flagged (K1 R2 m3).
      add.call('credential_field', 'credential', safe_path("#{path}.credential")) if hash['credential'].is_a?(String)
      # K5: the token clock is server-only (never the key, never a recorded value).
      add.call('credential_clock', 'credentialClock', safe_path("#{path}.credentialClock")) if hash.key?('credentialClock')
      next if credential_clock_values.empty?

      hash.each do |k, v|
        add.call('credential_clock', 'credentialClock', safe_path("#{path}.#{k}")) if v.is_a?(Numeric) && credential_clock_values.include?(v.to_f)
      end
    end

    entries = keyring_entries_in(body)
    return if entries.nil?

    scan_keyring_captures(body, add)
    entries.each_with_index do |entry, i|
      next unless entry.is_a?(Hash)
      next unless entry['source'].to_s == 'registry'

      id = entry['id'].to_s
      base = "$.entries[#{i}]"
      if entry['kind'].to_s == 'password' && entry.key?('password')
        add.call('credential_password_value', "credential:#{id}", safe_path("#{base}.password"))
      end
      next if credential_proof_held_ids.nil?

      add.call('credential_unheld', "credential:#{id}", safe_path(base)) unless credential_proof_held_ids.include?(id)
    end
  end

  KEYRING_CAPTURE_KEYS = %w[tag source account].freeze

  # K3d (plan 8.7): the `captures` map of a GET /keyring answer carries a tag, a source and an
  # account id per target, never a value. Any other key, or an entry that is not an object, is a
  # finding named by its target id; the path is reported, the value never.
  def scan_keyring_captures(body, add)
    captures = body['captures']
    return unless captures.is_a?(Hash)

    captures.each do |target_id, entry|
      owner = "capture:#{target_id}"
      unless entry.is_a?(Hash)
        add.call('keyring_capture_key', owner, safe_path("$.captures.#{target_id}"))
        next
      end
      (entry.keys - KEYRING_CAPTURE_KEYS).each do |key|
        add.call('keyring_capture_key', owner, safe_path("$.captures.#{target_id}.#{key}"))
      end
    end
  end

  # A GET /keyring answer, told apart by its shape (`{ rev, entries: [...] }`); nil otherwise.
  def keyring_entries_in(body)
    return nil unless body.is_a?(Hash) && body.key?('rev') && body['entries'].is_a?(Array)

    body['entries']
  end

  # { JSON path => npc id } for the `password` field on every `source: "capture"` keyring entry
  # whose id is `<npcId>.password` for an account the recorded state serves as captured, so
  # scan_passwords can exempt that NPC's own value there (and only there). An entry labelled
  # capture under any other id, or for an account not captured, maps to nothing.
  def keyring_capture_password_paths(body)
    entries = keyring_entries_in(body)
    return {} if entries.nil?

    captured = captured_account_ids
    paths = {}
    entries.each_with_index do |entry, i|
      next unless entry.is_a?(Hash) && entry['source'].to_s == 'capture' && entry['password'].is_a?(String)

      id = entry['id'].to_s
      next unless id.end_with?('.password')

      npc_id = id.delete_suffix('.password')
      paths["$.entries[#{i}].password"] = npc_id if captured.include?(npc_id)
    end
    paths
  end

  # The NPC ids whose capture the recorded state serves (Game#account_capture_usernames, the
  # reader the server's implicit keyring entries use), read once from the game at scan time;
  # empty when the game cannot say, so nothing is exempted.
  def captured_account_ids
    return @captured_account_ids if defined?(@captured_account_ids)

    usernames =
      if @game.respond_to?(:account_capture_usernames, true)
        @game.send(:account_capture_usernames)
      end
    @captured_account_ids = usernames.is_a?(Hash) ? usernames.keys.map(&:to_s).to_set : Set.new
  end

  # The registry credential ids whose proof holds in the recorded state, from the game read once at
  # scan time; nil when no game is given (the unheld check then does not run).
  def credential_proof_held_ids
    return @credential_proof_held_ids if defined?(@credential_proof_held_ids)

    @credential_proof_held_ids =
      if @game.respond_to?(:credential_proof_holds?)
        BreakEscape::CredentialModel.registry(@data)
                                    .select { |id, entry| @game.credential_proof_holds?(id, entry) }
                                    .keys.map(&:to_s).to_set
      end
  end

  # The recorded token clock values of the game read at scan time (empty without a game).
  def credential_clock_values
    @credential_clock_values ||= begin
      state = @game.respond_to?(:player_state) && @game.player_state.is_a?(Hash) ? @game.player_state['credentialClock'] : nil
      (state.is_a?(Hash) ? state.values : []).select { |v| v.is_a?(Numeric) }.map(&:to_f).to_set
    end
  end

  def walk_hashes(node, path, &block)
    case node
    when Array then node.each_with_index { |v, i| walk_hashes(v, "#{path}[#{i}]", &block) }
    when Hash
      yield node, path
      node.each { |k, v| walk_hashes(v, "#{path}.#{k}", &block) }
    end
  end

  # Sub-slice L: the game's own check records, npcId => [pcId] (empty without a game)
  def lockout_records
    @lockout_records ||= begin
      store = @game.respond_to?(:player_state) && @game.player_state.is_a?(Hash) ? @game.player_state['npcFrustration'] : nil
      (store.is_a?(Hash) ? store : {}).each_with_object({}) do |(id, e), out|
        list = e.is_a?(Hash) && e['lockedOut'].is_a?(Array) ? e['lockedOut'].map(&:to_s) : []
        out[id.to_s] = list unless list.empty?
      end
    end
  end

  LOCKOUT_LIST_KEYS = %w[loginLockouts loginFailures].freeze
  CLIENT_LOCKED_OUT_PATH = /\A\$\.npcFrustration\.([^.\[]+)\.lockedOut\z/.freeze
  CLIENT_LOCKOUT_PCS_PATH = '$.lockoutPcs'.freeze

  # Review R1 m4: the game's loginLockouts and loginFailures keys ("pcId|username"), empty without a game
  def lockout_key_strings
    @lockout_key_strings ||= begin
      ps = @game.respond_to?(:player_state) && @game.player_state.is_a?(Hash) ? @game.player_state : {}
      list = ps['loginLockouts'].is_a?(Array) ? ps['loginLockouts'] : []
      fails = ps['loginFailures'].is_a?(Hash) ? ps['loginFailures'].keys : []
      (list + fails).select { |k| k.is_a?(String) && k.include?('|') && !k.split('|', 2).last.to_s.strip.empty? }.uniq
    end
  end

  # Review R1 M1: the PCs of the game's loginLockouts keys, which GET /scenario may list
  def lockout_pc_ids
    @lockout_pc_ids ||= begin
      ps = @game.respond_to?(:player_state) && @game.player_state.is_a?(Hash) ? @game.player_state : {}
      (ps['loginLockouts'].is_a?(Array) ? ps['loginLockouts'] : []).filter_map { |k| k.is_a?(String) && k.include?('|') ? k.split('|', 2).first : nil }.to_set
    end
  end

  # Sub-slice L (6.6, 9.2): no lockout list, and no lockout the server's check did not record
  def scan_lockouts(body, ctx, add)
    walk_hashes(body, '$') do |hash, json_path|
      LOCKOUT_LIST_KEYS.each do |key|
        add.call('lockout_list', key, safe_path("#{json_path}.#{key}")) if hash.key?(key)
      end
      scan_lockout_pcs(hash, json_path, ctx, add) if hash.key?('lockoutPcs')
      next unless hash.key?('lockedOut')

      value = hash['lockedOut']
      path = "#{json_path}.lockedOut"
      if value.is_a?(Array)
        m = ctx[:scenario] ? CLIENT_LOCKED_OUT_PATH.match(path) : nil
        unless m
          add.call('lockout_list', 'lockedOut', safe_path(path))
          next
        end
        next unless @game

        value.each do |pc|
          add.call('lockout_unrecorded', "npc:#{m[1]}/#{pc}", safe_path(path)) unless Array(lockout_records[m[1]]).include?(pc.to_s)
        end
      elsif [true, false].include?(value) && !ctx[:npc_frustration] && !ctx[:login] && !mfa_verify_lockout_proved?(body, hash, json_path, ctx)
        # Review R1 m4: a lockout answer belongs to a check answer or a sign-in answer only
        add.call('lockout_list', 'lockedOut', safe_path(path))
      elsif value == true && ctx[:npc_frustration] && @game
        npc = hash['npcId'].to_s
        add.call('lockout_unrecorded', "npc:#{npc}", safe_path(path)) if Array(lockout_records[npc]).empty?
      end
    end
    # Review R1 m4: a lockout or failure key under any key name (a global, a log payload)
    keys = lockout_key_strings
    return if keys.empty?

    each_string(body) do |str, json_path, _owner|
      add.call('lockout_list', 'lockout_key', safe_path(json_path)) if keys.any? { |k| str.include?(k) }
    end
    # Review R2 n3: a lockout key used as a hash key, reported at the parent's path
    walk_hashes(body, '$') do |hash, json_path|
      next unless hash.keys.any? { |hk| hk.is_a?(String) && keys.any? { |k| hk.include?(k) } }

      add.call('lockout_list', 'lockout_key', safe_path("#{json_path}.[lockout key]"))
    end
  end

  # S8a playtest 3: the lock a run's own wrong second-step codes reach. `POST mfa/verify` answers 422 with the four-key body
  # a `login` lockout answer has (Game#login_locked_out_answer) only when the failure count of the step's account at the
  # step's PC reaches `maxAttempts`. Credited only when the capture shows exactly one open code step (the answer names no
  # PC or account) and exactly `maxAttempts` less one wrong-code answers for that account at that PC since its last pass.
  # A lock reached through wrong passwords too (their answers name no PC), no open step, two open steps, another body,
  # route, verb or status stays a finding.
  MFA_VERIFY_LOCK_KEYS = %w[attemptsLeft lockedOut message success].freeze

  def mfa_verify_lockout_proved?(body, hash, json_path, ctx, row = ctx[:row])
    return false unless @game && ctx[:mfa_verify_strict] && ctx[:status] == 422 && json_path == '$' && hash.equal?(body)
    return false unless hash.keys.sort == MFA_VERIFY_LOCK_KEYS
    return false unless hash['success'] == false && hash['lockedOut'] == true && hash['attemptsLeft'] == 0 && hash['message'] == BreakEscape::Game::LOGIN_LOCKED_OUT

    open = (@mfa_pending || {}).select { |_pc, rec| rec[:kind] == 'code' }
    # hardening U1b (P8 b): a tagged refusal is the open code step at the PC the tag names; no tag, no narrowing (as before)
    tag = row.is_a?(Hash) ? row_pc_tag(row) : nil
    open = open.select { |pc, _rec| pc == tag } if tag
    return false unless open.size == 1

    pc, rec = open.first
    pair = [pc, rec[:npc]]
    return false if (@mfa_wrong_unknown || Set.new).include?(pair) || !@priv_pcs.key?(pc)

    max = @game.login_max_attempts(@priv_pcs[pc])
    max && (@mfa_wrong || {})[pair].to_i == max - 1
  end

  # Review R1 M1: GET /scenario's top-level lockoutPcs, PC ids where the game holds a lockout
  def scan_lockout_pcs(hash, json_path, ctx, add)
    path = "#{json_path}.lockoutPcs"
    value = hash['lockoutPcs']
    unless ctx[:scenario] && path == CLIENT_LOCKOUT_PCS_PATH && value.is_a?(Array)
      add.call('lockout_list', 'lockoutPcs', safe_path(path))
      return
    end
    value.each_with_index do |pc, i|
      bad = !pc.is_a?(String) || pc.include?('|') || (@game && !lockout_pc_ids.include?(pc))
      add.call('lockout_list', 'lockoutPcs', safe_path("#{path}[#{i}]")) if bad
    end
  end

  # NPC records holding a key the server withholds: by key and NPC id, never the value.
  def scan_withheld_keys(body, add)
    walk_records(body, '$', false) do |record, json_path|
      (WITHHELD_KEYS + WITHHELD_WORK_KEYS).each do |key|
        next unless record.key?(key)

        add.call('withheld_key', "npc:#{record['id']}/#{key}", safe_path("#{json_path}.#{key}"))
      end
      # Step 8c: the habits block ships only screen and print; any other habits key is server-only.
      habits = record['habits']
      next unless habits.is_a?(Hash)

      habits.each_key do |hk|
        next if SHIPPED_HABIT_KEYS.include?(hk)

        add.call('withheld_key', "npc:#{record['id']}/habits.#{hk}", safe_path("#{json_path}.habits.#{hk}"))
      end
    end
  end

  def walk_records(node, path, under_npcs, &block)
    case node
    when Array
      node.each_with_index { |v, i| walk_records(v, "#{path}[#{i}]", under_npcs, &block) }
    when Hash
      yield node, path if node.key?('npcType') || under_npcs
      node.each do |k, v|
        next if k == 'social' && path == '$' # social.characters and social.awareness are not NPC records

        walk_records(v, "#{path}.#{k}", k == 'npcs' && v.is_a?(Array), &block)
      end
    end
  end

  def deliberate_clue?(password, str, holder)
    return true if holder && @clue_holders[password].include?(holder)

    @clue_texts[password].any? { |text| str.include?(text) }
  end

  # A share item's password where that item's content may be: a GET /container answer for its
  # share or a folder in it, a folder's own /unlock answer (as scan_share_content allows), or
  # any route once the item has been served that way (legit). Anywhere else it is a leak.
  def share_clue?(password, str, holder, ctx, json_path, legit)
    @share_clues[password].any? do |entry|
      next false unless (holder && holder == entry[:holder]) || entry[:texts].any? { |text| str.include?(text) }
      next true if legit.include?("share:#{entry[:label]}")
      next true if ctx[:container] && ([entry[:resource]] + entry[:ancestors]).include?(ctx[:container])

      ctx[:unlock] && entry[:ancestors].any? && json_path.start_with?('$.contents[')
    end
  end

  def scan_login_content(body, ctx, legit, add)
    scoped = @items.select { |_, info| info[:scope] }
    return if scoped.empty?

    hits = Hash.new { |h, k| h[k] = [] }
    disclosed = ctx[:keyring] ? held_keyring_disclosure_paths(body) : []
    each_string(body) do |str, json_path|
      next if disclosed.any? { |p| json_path == p || json_path.start_with?("#{p}[") }

      scoped.each do |item_id, info|
        hits[item_id] << json_path if content_match?(str, info[:strings])
      end
    end
    hits.each do |item_id, paths|
      info = scoped[item_id]
      if allowed_login_route?(info, ctx[:container]) || folder_unlock_answer?(info, ctx, paths)
        if info[:scope] == :profile && (ctx[:container] || ctx[:unlock]) && !priv_profile_read_earned?(info[:profile], ctx[:container])
          add.call('profile_admin_read', "item:#{item_id}", safe_path(paths.first))
        end
        legit << item_id
        next
      end
      next if legit.include?(item_id)

      rule = { profile: 'profile_content', stick: 'stick_content' }.fetch(info[:scope], 'signin_content')
      add.call(rule, "item:#{item_id}", safe_path(paths.first))
    end
  end

  # The JSON paths of the `label` and `foundIn` fields on GET /keyring registry entries whose proof
  # holds: the keyring serves them on purpose once the proof holds, so a label equal to a sign-in
  # item's name (a "passwords.txt" note) is not sign-in content. An unheld entry is not exempted
  # (credential_unheld flags it too), and no other field (a file body) is. Empty without a game.
  def held_keyring_disclosure_paths(body)
    entries = keyring_entries_in(body)
    held = credential_proof_held_ids
    return [] if entries.nil? || held.nil?

    paths = []
    entries.each_with_index do |entry, i|
      next unless entry.is_a?(Hash) && entry['source'].to_s == 'registry' && held.include?(entry['id'].to_s)

      paths << "$.entries[#{i}].label" << "$.entries[#{i}].foundIn"
    end
    paths
  end

  # A folder inside a sign-in PC or profile (a locked archive) opened by /unlock: the server
  # answers with the folder's contents only for a session that admits it (/unlock check 1),
  # as GET /container/<folder> would. So an item inside a folder may sit in an /unlock
  # answer's top-level contents. The scanner does not know the answer's target, so a
  # wrongly served folder here is not flagged: access_model_no_password_test.rb covers
  # that class on the server.
  def folder_unlock_answer?(info, ctx, paths)
    ctx[:unlock] && info[:ancestors].any? && paths.all? { |p| p.start_with?('$.contents[') }
  end

  def allowed_login_route?(info, container)
    return false unless container
    return true if info[:ancestors].include?(container)

    return false if info[:scope] == :stick

    info[:scope] == :profile ? @login_pcs.include?(container) : container == info[:pc]
  end

  def scan_locked_content(body, add)
    candidates = @items.select { |_, info| info[:locked_ancestors].any? }
    return if candidates.empty?

    marked = Set.new
    collect_locked_marks(body, marked)
    return if marked.empty?

    candidates.each do |item_id, info|
      next unless info[:locked_ancestors].any? { |id| marked.include?(id) }

      each_string(body) do |str, json_path|
        next unless content_match?(str, info[:strings])

        add.call('locked_content', "item:#{item_id}", safe_path(json_path))
        break
      end
    end
  end

  # A share item's content outside a GET /container answer for its resource or a folder in it.
  # Once served that way, the item may follow (an inventory answer after a Copy or a Move).
  def scan_share_content(body, ctx, legit, add)
    return if @share_items.empty?

    hits = Hash.new { |h, k| h[k] = [] }
    each_string(body) do |str, json_path|
      @share_items.each do |item_id, info|
        hits[item_id] << json_path if info[:strings].any? { |secret| network_match?(str, secret) }
      end
    end
    hits.each do |item_id, paths|
      info = @share_items[item_id]
      allowed = ctx[:container] && ([info[:resource]] + info[:ancestors]).include?(ctx[:container])
      if allowed || folder_unlock_answer?(info, ctx, paths)
        legit << "share:#{item_id}"
        next
      end
      next if legit.include?("share:#{item_id}")

      add.call('share_content', "item:#{item_id}", safe_path(paths.first))
    end
  end

  # A network or resource string outside GET /network, /network/*, /container, the
  # contents of an /unlock answer (the server's other way of serving a container's contents,
  # as GET /container would, for example a held grant item whose file names a share's host)
  # and the footholds block of /scenario. Both container exemptions cover every network
  # string, by design (see the header).
  # ---- order of the plant (E0.3) -------------------------------------------------------------

  # The log's POST /inventory rows: the index of the earliest tagged 200 remove for each
  # [item, used_on]; whether any row carries an `inv` key (a log written after the recorder
  # change); and whether a 200 remove row is untagged (inv null or missing) in such a log.
  # Rows are indexed in the order given, every file in argument order, DOM rows included.
  def prepare_plant_rows(lines)
    @plant_rows = {}
    @plant_rows_any = {}
    rows = []
    lines.each_with_index do |(_source, _line_no, row), index|
      next unless row.is_a?(Hash) && !row.key?('dom')
      next unless row['method'].to_s.upcase == 'POST' && row['path'].to_s.split('?').first.to_s.end_with?('/inventory')

      rows << [index, row]
    end
    tagged = rows.any? { |_i, row| row.key?('inv') }
    @log_mode = if rows.empty? then :no_inventory
    elsif tagged then :tagged
    else :pre
    end
    @untagged_remove = false
    rows.each do |index, row|
      next unless row['status'].to_i == 200

      inv = row['inv']
      if inv.is_a?(Hash) && inv['action'] == 'hide'
        # Plant hiding (PLANT_HIDING_PLAN.md section 7): a 200 hide is the plant of its item when
        # the spot passes HidingSpots for that item, as the server checks it.
        unless inv['itemId'].is_a?(String) && inv['hiddenIn'].is_a?(String)
          @untagged_remove = true
          next
        end
        defn = BreakEscape::HidingSpots.item_defs(@data)[inv['itemId']]
        finder = ->(id) { BreakEscape::HidingSpots.find_object(@data, id) }
        if defn && BreakEscape::HidingSpots.resolve_spot(defn, inv['hiddenIn'], finder)
          @plant_rows[[inv['itemId'], inv['hiddenIn']]] ||= index
          @plant_rows_any[inv['itemId']] ||= index
        end
      elsif inv.is_a?(Hash)
        next unless inv['action'] == 'remove' && inv['usedOn'].is_a?(String)

        # A remove naming an object but no readable item id may have been the plant (t1)
        unless inv['itemId'].is_a?(String)
          @untagged_remove = true
          next
        end

        @plant_rows[[inv['itemId'], inv['usedOn']]] ||= index
        # The earliest plant of the item on any non-jack object, for a proof with no `on` (m2)
        used = @plant_object_by_id[inv['usedOn']]
        # and only an object that takes the item records a plant: the server refuses the rest
        # (object_takes_item?), so a remove on a decoy object is no plant (R2 m1)
        if used.is_a?(Hash) && !BreakEscape::NetworkModel.jack?(used) &&
           BreakEscape::CaptureModel.object_takes_item?(used, BreakEscape::CredentialModel.item_definition(@data, inv['itemId']))
          @plant_rows_any[inv['itemId']] ||= index
        end
      elsif tagged
        # A remove row whose body the recorder could not read may have been the plant. Untagged
        # rows carry no action, so any 200 row with a null or missing tag counts as one
        @untagged_remove = true
      end
    end
  end

  # A planted proof on a room object that is no network jack, or with no `on` (met only by a
  # non-jack plant): the only plants sent as a POST /inventory remove with used_on, so the only
  # ones the log can order
  def order_checked_plant?(proof)
    return false unless BreakEscape::CaptureModel.proof_kind(proof) == 'planted'

    on = proof['on']
    return true if on.nil?
    return false unless on.is_a?(String) && !on.empty?

    obj = @object_by_id[on]
    obj.is_a?(Hash) && !BreakEscape::NetworkModel.jack?(obj)
  end

  # Whether an order-checked plant proof held before the row at index. A pre-change log is not
  # order-checked. A tagged plant row must come first (and, with a game, the proof must hold
  # now). With no plant row: an untagged remove row makes the log unverifiable; otherwise, with
  # a game, the plant predates the log when the proof holds now; without one it is flagged.
  def plant_held_before?(proof, index)
    return true if @log_mode == :pre

    final = @game.nil? || @game.capture_proof_holds?(proof)
    at = proof['on'].nil? ? @plant_rows_any[proof['planted']] : @plant_rows[[proof['planted'], proof['on']]]
    return at < index && final if at
    return false if @untagged_remove || @game.nil?

    final
  end

  # A capture secret on a capture route: one with no proof on some writer keeps the old
  # exemption. Otherwise one of its proofs must have held before the row: an order-checked
  # plant by plant_held_before?, any other kind by the final state with a game (no check
  # without one, as before).
  def capture_secret_served_in_order?(secret, index)
    proofs = capture_secret_proofs(secret)
    return true unless proofs

    proofs.any? do |proof|
      if order_checked_plant?(proof) then plant_held_before?(proof, index)
      else @game.nil? || @game.capture_proof_holds?(proof)
      end
    end
  end

  # An account password on a capture route, for an NPC whose proofs include an order-checked
  # plant: one of its proofs must have held before the row, a plant by plant_held_before? and
  # any other kind by the final state with a game, as the capture secret route does (R1 m1). Other NPCs pass as before.
  def account_proof_held_before?(npc_id, index)
    npc = each_room_npc.find { |n| n['id'].to_s == npc_id }
    return true unless npc

    proofs = BreakEscape::CaptureModel.proofs_for(npc, @data)
    return true unless proofs.any? { |proof| order_checked_plant?(proof) }

    proofs.any? do |proof|
      if order_checked_plant?(proof) then plant_held_before?(proof, index)
      else @game.nil? || @game.capture_proof_holds?(proof)
      end
    end
  end

  def scan_network_strings(body, ctx, add)
    return if @network_strings.empty?
    return if ctx[:network] || ctx[:any_container]

    each_string(body) do |str, json_path, holder|
      next if ctx[:scenario] && json_path.start_with?('$.footholds')
      next if ctx[:unlock] && json_path.start_with?('$.contents[')
      # A network link item is the handle of a foothold the player holds: its label and
      # observations name the network the player has already reached (slice 9.3b W, 5.3),
      # so a network name there is not a leak.
      next if holder.to_s.start_with?('netlink_')
      # Ops log L3 (L3b R1 S1): in a SHARE_OPEN row's LOCATION cell the name of a share this run opened
      # earlier (a successful GET /container/<share or an item in it>) is not a leak: the browser was
      # served that name by the open. Only that owner is dropped; every other owner of the string, any
      # other cell or event, and a share not yet opened stays a finding. A /network listing is no open.
      earned = earned_share_owners(body, json_path, str) if ctx[:log_rows]
      # A NET_SWEEP row's LOCATION cell holds the name of a network this run swept earlier (a 200 POST /network/scan
      # answer said so): the browser was served that name by the sweep. Only that owner is dropped.
      if ctx[:log_rows_ok] && (swept = swept_network_owners(body, json_path, str)).any?
        earned = (earned || []) + swept
      end

      @network_strings.each do |secret, owners|
        next unless network_match?(str, secret)

        owners.each do |owner|
          next if earned&.include?(owner)

          add.call('network_string', owner, safe_path(json_path))
        end
      end
    end
  end

  # The `resource:<id>` owners a SHARE_OPEN row's LOCATION cell may carry: opened earlier, name equal.
  def earned_share_owners(body, json_path, str)
    match = json_path.to_s.match(/\A\$\.rows\[(\d+)\]\.where\z/)
    return nil unless match && body.is_a?(Hash) && body['rows'].is_a?(Array)

    row = body['rows'][match[1].to_i]
    return nil unless row.is_a?(Hash) && row['event'] == 'SHARE_OPEN'

    resources = @data['resources'].is_a?(Hash) ? @data['resources'] : {}
    @shares_opened.select do |id|
      res = resources[id]
      res.is_a?(Hash) && res['name'].is_a?(String) && res['name'].strip == str.to_s.strip
    end.map { |id| "resource:#{id}" }
  end

  # The `network:<id>` owners a NET_SWEEP row's LOCATION cell may carry: swept earlier in this capture, name equal.
  def swept_network_owners(body, json_path, str)
    match = json_path.to_s.match(/\A\$\.rows\[(\d+)\]\.where\z/)
    return [] unless match && body.is_a?(Hash) && body['rows'].is_a?(Array)

    row = body['rows'][match[1].to_i]
    return [] unless row.is_a?(Hash) && row['event'] == 'NET_SWEEP' && row['where'].equal?(str)

    networks = @data['networks'].is_a?(Hash) ? @data['networks'] : {}
    @networks_swept.select do |id|
      net = networks[id]
      net.is_a?(Hash) && net['name'].is_a?(String) && net['name'] == str.to_s
    end.map { |id| "network:#{id}" }
  end

  # Notes a 200 POST /network/scan answer of a sweep: success true, the network's id, swept true.
  def note_network_swept(body, ctx, row)
    return unless ctx[:ops_scan] && row['status'].is_a?(Integer) && row['status'] == 200 && body.is_a?(Hash) && body['success'] == true

    net = body['network']
    @networks_swept << net['id'] if net.is_a?(Hash) && net['swept'] == true && net['id'].is_a?(String)
  end

  # Notes a successful GET /container/<share or an item in it> answer: that share is opened for this run.
  def note_share_opened(body, ctx, row)
    id = ctx[:container]
    return unless id && row['status'].to_i == 200 && body.is_a?(Hash) && body['success'] != false && !body.key?('error')

    resources = @data['resources'].is_a?(Hash) ? @data['resources'] : {}
    # Only a share counts as opened (R2-4): a printer or other resource id earns nothing
    if resources[id].is_a?(Hash) && resources[id]['kind'] == 'file_share'
      @shares_opened << id
      return
    end
    # An item id is read with its share, as a pair; an id held by more than one share cannot be told
    # apart by the request, so it opens none of them
    holders = @share_item_pairs.select { |_resource, item_id| item_id == id }.map(&:first).uniq
    holders = holders.select { |rid| resources[rid].is_a?(Hash) && resources[rid]['kind'] == 'file_share' }
    @shares_opened << holders.first if holders.length == 1
  end

  # ---- ops core S1: discovery and services (OPS_CORE_PLAN.md 11.4) ----------------------------

  # Registers one ops string. `token` strings (addresses, ranges) match as whole tokens.
  def add_ops_string(value, tag, owner, net: nil, host: nil, token: false, usable: nil, step: nil, key: nil)
    return unless usable.call(value)

    list = (@ops_strings[value.strip] ||= [])
    entry = { tag: tag, net: net, host: host, owner: owner, token: token, step: step, key: key }
    list << entry unless list.include?(entry)
  end

  def collect_ops_secrets
    nm = BreakEscape::NetworkModel
    public_strings = room_data_strings
    usable = ->(v) { v.is_a?(String) && v.strip.length >= MIN_NETWORK_STRING && !public_strings.include?(v.strip) }
    service_words = ops_service_words(nm)
    @ops_host_ids = nm.hosts_on_all(@data).map { |rec| rec[:id].to_s }.to_set
    @ops_host_by_label = ops_host_labels(nm)
    @ops_discovery_ids = nm.networks(@data).keys.select { |net_id| nm.discovery?(@data, net_id) }.map(&:to_s).to_set
    collect_ops_findings(nm, usable)
    collect_ops_techniques(nm, usable)
    nm.networks(@data).each do |net_id, net|
      discovery = nm.discovery?(@data, net_id)
      cli = net['cli'].is_a?(Hash) ? net['cli'] : {}
      add_ops_string(cli['range'], :listed, "ops:network:#{net_id}", net: net_id, token: true, usable: usable)
      addresses = cli['hosts'].is_a?(Hash) ? cli['hosts'] : {}
      records = nm.hosts_on(net_id, @data)
      records.each do |rec|
        host_id = rec[:id].to_s
        obj = rec[:object]
        if discovery
          %w[name host].each { |field| add_ops_string(obj[field], :sweep, "ops:host:#{host_id}", net: net_id, host: host_id, usable: usable) }
        elsif rec[:kind].to_s == 'device'
          add_ops_string(obj['name'], :listed, "ops:host:#{host_id}", net: net_id, host: host_id, usable: usable)
        end
        add_ops_address(addresses[host_id], discovery, net_id, host_id, usable)
        collect_ops_services(rec, service_words, usable)
      end
      next unless discovery

      nm.resources_on(net_id, @data).each do |res_id, res|
        %w[name host].each { |field| add_ops_string(res[field], :sweep, "ops:share:#{res_id}", net: net_id, usable: usable) }
        add_ops_address(addresses[res_id.to_s], true, net_id, res_id.to_s, usable)
      end
    end
  end

  # ---- ops core S2: findings (OPS_CORE_PLAN.md 7, 11.4) ---------------------------------------

  def collect_ops_findings(nm, usable)
    linked = Set.new
    (nm.weaknesses(@data) + nm.decoys(@data)).each do |found|
      entry = found[:entry]
      link = entry['realism'].is_a?(String) ? entry['realism'] : nil
      linked << link if link
      collect_ops_finding(found, entry, link, usable)
    end
    collect_ops_catalog_never(linked, usable)
  end

  def collect_ops_finding(found, entry, link, usable)
    fid = found[:finding_id]
    service_key = "#{found[:host_id]}.#{found[:service_name]}"
    owner = "ops:finding:#{fid}"
    @ops_finding_ids << fid.to_s
    check = ->(value, key: nil) { add_ops_string(value, :check, owner, usable: usable, step: service_key, key: key) }
    check.call(entry['summary'])
    check.call(entry['class'], key: 'class')
    check.call(entry['severity'], key: 'severity')
    check.call(fid)
    check.call(found[:id])
    collect_ops_cli(link, service_key, owner, usable)
    if found[:kind] == 'decoy'
      add_ops_string(entry['falseBecause'], :confirm, owner, usable: usable, step: fid)
    else
      collect_ops_needs(entry['needs'], fid, owner, usable)
    end
    collect_ops_globals(entry, owner, usable)
  end

  # The linked entry's strings (check) and its `_` note and the link id (never).
  def collect_ops_cli(link, service_key, owner, usable)
    return unless link

    add_ops_string(link, :never, owner, usable: usable)
    catalog = ops_catalog_entry(link)
    return unless catalog.is_a?(Hash)

    add_ops_string(catalog['_'], :never, owner, usable: usable)
    %w[title module script].each { |field| add_ops_string(catalog[field], :check, owner, usable: usable, step: service_key) }
    %w[advisories output].each do |field|
      Array(catalog[field]).each { |line| add_ops_string(line, :check, owner, usable: usable, step: service_key) }
    end
  end

  # A confirmed finding's authored need label (`needs.label`, on an itemType or global need). A
  # credential's label (in the keyring) and an item's name (on the item) are shown elsewhere before the
  # confirm, so they are not registered (R2 N5); the finding row's own `needs` key is judged structurally
  # (scan_ops_finding_rows), whatever its strings are.
  def collect_ops_needs(needs, fid, owner, usable)
    return unless needs.is_a?(Hash)

    add_ops_string(needs['label'], :confirm, owner, usable: usable, step: fid)
  end

  # A global's name used in `needs.global` or `fixedIf` never reaches the browser, as a string value or as a
  # JSON key (plan section 7: "`fixedIf` and its global: never", and "no ... global name ever"). The one
  # place a name legitimately rides as a key is the top-level `globalVariables` map: the bootstrap sends
  # the declared globals the client holds as ever, and `needs.global` must name a declared global, so
  # every such name is there. A key that is a direct child of the top-level `globalVariables` hash is
  # therefore not judged; a key anywhere else (a finding row, a room, a check answer, a nested
  # `globalVariables`) is. A name that is also room text (a switch that sets it) is not registered as a
  # string, but it is still judged inside any finding row (scan_ops_finding_rows).
  # Showcase leak review (game 326): the same holds for a name a room NPC's ink WRITES with a `set_global:<name>:` tag (the ink
  # setter is the switch's twin: the client must hold the name to send the write, and the ink line beside it already says what
  # it does). Only a writing tag counts; an ink that merely reads the global (`VAR?`) earns nothing, and the name is still
  # judged inside any finding row.
  # Showcase review R3 minor 3: the ink-set name is public only FROM the row that serves a setter's ink (a 200 GET /ink for an
  # NPC whose authored ink writes it, whose answer carries the same writing tag; `ops_note_ink_served`), never from the start
  # of the run. Before that row the name is judged as a string and as a key like any other gating global.
  def collect_ops_globals(entry, owner, usable)
    setters = ink_set_global_names
    [entry['fixedIf'], (entry['needs'].is_a?(Hash) ? entry['needs']['global'] : nil)].each do |cond|
      names = cond.is_a?(Hash) ? cond.keys : [cond]
      names.each do |name|
        next unless name.is_a?(String) && !name.strip.empty?

        @ops_gating_globals << name.strip
        add_ops_string(name, :never, owner, usable: usable)
        if usable.call(name)
          (@ops_global_names[name.strip] ||= []) << owner
          note = "global #{name.strip} is set by an NPC ink; public only from the answer that serves that ink" if setters.key?(name.strip)
        else
          note = "global #{name.strip} is in room text; judged only inside finding rows"
        end
        @ops_notes << note if note && !@ops_notes.include?(note)
      end
    end
  end

  # A 200 GET /ink answer for an NPC whose authored ink writes a gating global, carrying that same writing tag, makes the name
  # public from this row on (the answer itself included: it holds the name as a `VAR?`). Another NPC's ink, or an answer
  # without the tag, makes nothing public.
  def ops_note_ink_served(body, ctx, row)
    return if ink_set_global_names.empty? || !body.is_a?(Hash)
    return unless ctx[:route].to_s.end_with?('/ink') && ctx[:route].to_s.start_with?('GET ') && row['status'] == 200

    npc = URI.decode_www_form(row['query'].to_s).to_h['npc']
    return unless npc.is_a?(String)

    ink_strings(body) do |s|
      name = s.match(INK_SET_GLOBAL)&.captures&.first
      @ops_ink_public << name if name && ink_set_global_names[name]&.include?(npc)
    end
  rescue ArgumentError
    nil
  end

  INK_SET_GLOBAL = /\A\^?\s*set_global:\s*([^:\s]+)\s*:/.freeze

  # Global names a room NPC's compiled ink (its `storyPath` JSON in the BreakEscape tree) writes with a
  # `set_global:<name>:<value>` tag, as { name => Set of the setter NPC ids }. A missing or unreadable file adds nothing
  # (fail closed: the name stays judged).
  def ink_set_global_names
    @ink_set_global_names ||= begin
      root = File.expand_path('../../..', __dir__)
      names = {}
      each_room_npc do |npc|
        path = npc.is_a?(Hash) ? npc['storyPath'] : nil
        next unless path.is_a?(String) && path.end_with?('.json') && !path.include?('..') && npc['id'].is_a?(String)

        full = File.expand_path(path, root)
        next unless full.start_with?("#{root}/") && File.file?(full)

        ink_strings(JSON.parse(File.read(full))) { |s| (m = s.match(INK_SET_GLOBAL)) && (names[m[1]] ||= Set.new) << npc['id'] }
      rescue JSON::ParserError, SystemCallError
        next
      end
      names
    end
  end

  def ops_ink_public?(name)
    @ops_ink_public&.include?(name)
  end

  def ink_strings(node, &block)
    case node
    when String then yield node
    when Array then node.each { |v| ink_strings(v, &block) }
    when Hash then node.each_value { |v| ink_strings(v, &block) }
    end
  end

  def scan_ops_global_keys(body, add)
    return if @ops_global_names.empty?

    each_key_path(body) do |key, json_path|
      next if ops_ink_public?(key.to_s.strip)

      (@ops_global_names[key.to_s.strip] || []).uniq.each { |owner| add.call('ops_string', owner, safe_path(json_path)) }
    end
  end

  # Yields every hash key with its JSON path, except a direct child key of the top-level `globalVariables` hash.
  def each_key_path(node, path = '$', &block)
    case node
    when Array then node.each_with_index { |v, i| each_key_path(v, "#{path}[#{i}]", &block) }
    when Hash
      declared = path == '$.globalVariables' # only the bootstrap's (or a sync answer's) top-level map
      node.each do |k, v|
        yield k, "#{path}.#{k}" unless declared
        each_key_path(v, "#{path}.#{k}", &block)
      end
    end
  end

  # The `module` of every catalog entry the scenario does not link is never sent.
  def collect_ops_catalog_never(linked, usable)
    with_ops_catalog do
      BreakEscape::RealismCatalog.entry_ids.each do |id|
        entry = BreakEscape::RealismCatalog.lookup(id)
        next if linked.include?(id) || !entry.is_a?(Hash)

        add_ops_string(entry['module'], :never, "ops:catalog:#{id}", usable: usable)
      end
    end
  end

  def ops_catalog_entry(link)
    with_ops_catalog { BreakEscape::RealismCatalog.lookup(link) }
  end

  def with_ops_catalog(&block)
    return yield unless @catalog_folder

    BreakEscape::RealismCatalog.with_folder(@catalog_folder, &block)
  end

  def add_ops_address(entry, discovery, net_id, host_id, usable)
    return unless entry.is_a?(Hash)

    add_ops_string(entry['address'], discovery ? :sweep : :listed, "ops:address:#{host_id}", net: net_id, host: host_id,
                                                                                         token: true, usable: usable)
  end

  def collect_ops_services(rec, service_words, usable)
    host_id = rec[:id].to_s
    owner = "ops:service:#{host_id}"
    rec[:services].each do |svc|
      %w[product version label].each { |field| add_ops_string(svc[field], :scan, owner, host: host_id, usable: usable) }
      cli = svc['cli'].is_a?(Hash) ? svc['cli'] : {}
      add_ops_string(cli['banner'], :scan, owner, host: host_id, usable: usable)
      word = cli['service']
      add_ops_string(word, :scan, owner, host: host_id, usable: usable) if word.is_a?(String) && service_words[word.strip] == 1
    end
  end

  # How many times each service `name` or `service` word is authored across the scenario: a word
  # that more than one service carries is left out (it appears legitimately once any host is scanned).
  def ops_service_words(nm)
    counts = Hash.new(0)
    hosts = nm.networks(@data).keys.flat_map { |net_id| nm.hosts_on(net_id, @data) }
    hosts.each do |rec|
      rec[:services].each do |svc|
        counts[svc['name'].to_s.strip] += 1
        word = svc['cli'].is_a?(Hash) ? svc['cli']['service'] : nil
        counts[word.strip] += 1 if word.is_a?(String)
      end
    end
    counts
  end

  # Reads the steps a response earns, before the response is judged: a sweep answer earns its
  # network, a host answer earns that host, a GET /network answer earns `listed` for each network
  # block (`id` and `name` together) and each row it shows, and `held` for a row with a session.
  def note_ops_steps(body, ctx, row = {})
    @ops_answer_pc = nil
    @priv_signin_pc = nil
    note_privilege_ends(body, ctx, row)
    note_relay_mark(body, ctx) # S5b, S5c: before the read of a desktop answer is judged
    note_privilege_read(body, ctx, row)
    return unless body.is_a?(Hash)

    note_privilege_signin(body, ctx, row)
    note_relay_mark(body, ctx) # a sign-in takes the mark of its PCs back first, then a proved relay sign-in sets it
    note_ops_technique_steps(body, ctx, row)
    if ctx[:ops_scan] && body['success'] == true
      @ops_earned << "sweep:#{body['network']['id']}" if body['network'].is_a?(Hash) && body['network']['swept'] == true
      # Only the scan request earns `scan:<host>`: a `scanned: true` on a listed row arrives together with
      # its services, so earning from it would let the leak itself pay for the step.
      @ops_earned << "scan:#{body['host']['id']}" if body['host'].is_a?(Hash) && body['host']['id'].is_a?(String)
    elsif ctx[:ops_check] && body['success'] == true
      @ops_earned << "check:#{body['hostId']}.#{body['service']}" if body['hostId'].is_a?(String) && body['service'].is_a?(String)
      # EH1 knack: a finding the knack settled on the check arrives confirmed, as a confirm would answer it.
      # Only an opted-in scenario settles, and only findings of the service checked.
      if ops_knack_scenario? && body['hostId'].is_a?(String) && body['service'].is_a?(String)
        prefix = "#{body['hostId']}.#{body['service']}."
        Array(body['knackChecked']).each { |fid| @ops_earned << "confirm:#{fid}" if fid.is_a?(String) && fid.start_with?(prefix) }
      end
    elsif ctx[:ops_confirm] && body['success'] == true
      @ops_earned << "confirm:#{body['finding']['id']}" if body['finding'].is_a?(Hash) && body['finding']['id'].is_a?(String)
    elsif ctx[:network_view]
      ops_each_hash(body) do |hash|
        next unless hash['id'].is_a?(String)

        @ops_earned << "listed:#{hash['id']}" if hash.key?('name') || hash.key?('kind')
        @ops_earned << "held:#{hash['id']}" if hash['kind'] == 'pc' && hash['session']
      end
    end
  end

  def ops_each_hash(node, &block)
    case node
    when Array then node.each { |v| ops_each_hash(v, &block) }
    when Hash
      yield node
      node.each_value { |v| ops_each_hash(v, &block) }
    end
  end

  def ops_earned?(entry)
    case entry[:tag]
    when :sweep then @ops_earned.include?("sweep:#{entry[:net]}") || @ops_earned.include?("held:#{entry[:host]}")
    when :scan then @ops_earned.include?("scan:#{entry[:host]}")
    when :check then @ops_earned.include?("check:#{entry[:step]}")
    when :confirm then @ops_earned.include?("confirm:#{entry[:step]}")
    when :listed then @ops_earned.include?("listed:#{entry[:host] || entry[:net]}")
    when :card then @ops_earned.include?("card:#{entry[:step]}")
    when :grant then @ops_earned.include?("granted:credential:#{entry[:step]}")
    else false
    end
  end

  def ops_match?(str, secret, entry)
    s = str.strip
    return s == secret if entry[:key]
    return s.match?(/(?<![0-9])#{Regexp.escape(secret)}(?![0-9]|\.[0-9])/) if entry[:token]

    network_match?(s, secret)
  end

  # An entry with a `key` judges only the value of that key.
  # A held card's `worksOn.class` (in GET /network's `techniques` map) is a class word the card shows from the
  # moment it is held; that map is judged structurally (scan_ops_techniques), not by this string rule.
  def ops_entry_applies?(entry, json_path)
    return false if entry[:key] == 'class' && json_path.start_with?('$.techniques.')

    entry[:key].nil? || json_path.end_with?(".#{entry[:key]}")
  end

  # A string is a leak when none of its entries is earned yet, or (a `listed` string) when the
  # answer is not a /network answer at all. A string several hosts share is clear once any is earned.
  def scan_ops_strings(body, ctx, add)
    return if @ops_strings.empty?

    each_string(body) do |str, json_path, holder|
      next if holder.to_s.start_with?('netlink_')

      @ops_strings.each do |secret, all_entries|
        next if ops_ink_public?(secret)

        entries = all_entries.select { |e| ops_entry_applies?(e, json_path) && ops_match?(str, secret, e) }
        next if entries.empty?

        early = entries.reject { |e| ops_earned?(e) }
        listed_outside = entries.select { |e| e[:tag] == :listed && ops_earned?(e) && !ctx[:network] }
        leaking = early.size == entries.size ? early : listed_outside
        leaking.each { |e| add.call('ops_string', e[:owner], safe_path(json_path)) }
      end
    end
  end

  # Structural rule (R3-1): a hash whose id is a known host and that carries a `services` key, or
  # `scanned: true`, is a leak before that host's scan, whatever its strings are (a port number or a
  # short name is not a distinctive string). Earned only by a successful scan answer.
  def scan_ops_services(body, add)
    return if @ops_host_ids.empty?

    ops_each_hash(body) do |hash|
      id = hash['id']
      next unless id.is_a?(String) && @ops_host_ids.include?(id)
      next unless hash.key?('services') || hash['scanned'] == true
      next if @ops_earned.include?("scan:#{id}")

      add.call('ops_string', "ops:service:#{id}", '$.services')
    end
  end

  # R3-7 (a): section 7, `hosts` and `services` are never in the bootstrap or room data. A top-level `hosts` key
  # and a `services` key anywhere in a GET /scenario or GET /room answer are a leak by name (the server deletes
  # them: WITHHELD_SCENARIO_KEYS and WITHHELD_OBJECT_FIELDS).
  def scan_ops_room_keys(body, ctx, add)
    return unless (ctx[:scenario] || ctx[:room]) && body.is_a?(Hash)

    add.call('ops_string', 'ops:key:hosts', '$.hosts') if body.key?('hosts')
    each_key_path(body) do |key, json_path|
      add.call('ops_string', 'ops:key:services', safe_path(json_path)) if key.to_s == 'services'
    end
  end

  # R3-7 (b): a discovery network lists no host and carries no `ops` key until it is swept (section 5.2; the
  # server's network_blocks gives it `hosts: []`, `swept: false`, and only the PCs the player holds a session on).
  # In any answer, a block (a hash with the id of a discovery network and a `hosts` list) with no `sweep:<id>`
  # earned may carry: no `ops` key, no `services` or nested `hosts` key in a row, and only rows of PCs held
  # (`held:<id>`), whatever their strings are.
  def scan_ops_unswept_blocks(body, add)
    return if @ops_discovery_ids.empty?

    ops_each_hash(body) do |block|
      net = block['id']
      next unless net.is_a?(String) && @ops_discovery_ids.include?(net) && block['hosts'].is_a?(Array)
      next if @ops_earned.include?("sweep:#{net}")

      owner = "ops:network:#{net}"
      add.call('ops_string', owner, '$.ops') if block.key?('ops')
      block['hosts'].each do |row|
        next unless row.is_a?(Hash)

        add.call('ops_string', owner, '$.hosts') unless @ops_earned.include?("held:#{row['id']}")
        add.call('ops_string', owner, '$.hosts.services') if row.key?('services') || row.key?('hosts')
      end
    end
  end

  # Keys the plan's section 7 says no answer ever carries, wherever they nest (M2 a). No string test.
  OPS_NEVER_KEYS = %w[fixedIf grants realism weaknesses decoys].freeze

  # The keys a finding row may carry before its confirm (ops_finding_row: the unconfirmed set, plus `cli`
  # from the check).
  # `kindShown` may come before the confirm too; `workedWith` never does.
  OPS_UNCONFIRMED_KEYS = %w[id alias hostId service class severity summary status cli].freeze

  def scan_ops_never_keys(body, add)
    each_key_path(body) do |key, json_path|
      add.call('ops_string', "ops:key:#{key}", safe_path(json_path)) if OPS_NEVER_KEYS.include?(key.to_s)
    end
  end

  # Structural rules on a hash whose `id` is a known finding id (M1, M2 b), whatever its strings are.
  # Before `confirm:<id>` the row may carry only the unconfirmed key set and the status `unconfirmed`
  # (`needs`, `fixed`, `falseBecause` or a settled status is the "which one is real" leak). A gating
  # global's name, as a value or a key anywhere under the row, is a leak at any stage, even when the
  # name is public in room text.
  def scan_ops_finding_rows(body, add)
    return if @ops_finding_ids.empty?

    ops_each_hash(body) do |hash|
      id = hash['id']
      next unless id.is_a?(String) && @ops_finding_ids.include?(id)

      owner = "ops:finding:#{id}"
      early = !@ops_earned.include?("confirm:#{id}")
      add.call('ops_string', owner, '$.finding') if early && ops_row_settled?(hash.reject { |k, _| k.to_s == 'kindShown' })
      add.call('ops_string', owner, '$.finding') if ops_row_names_global?(hash)
      add.call('ops_string', owner, '$.finding') if ops_row_technique?(hash.reject { |k, _| k.to_s == 'workedWith' }) || ops_row_shape_bad?(hash)
      add.call('ops_string', owner, '$.finding.family') if hash.key?('family') && !ops_row_family_ok?(id, hash['family'], early)
    end
  end

  # S3: a finding row never names a technique (an id, or a `technique`, `itemId` or `worksOn` key), and its
  # keys and `needs` rows are the known sets (a need row is `kind`, `label` and `met`; a `session` need is a
  # row of kind `session`, never a `session` key; one that needs an admin session also says `level: 'admin'`).
  def ops_row_technique?(node)
    case node
    when String then @ops_techniques.key?(node.strip)
    when Array then node.any? { |v| ops_row_technique?(v) }
    when Hash
      node.any? { |k, v| %w[technique techniques itemId worksOn].include?(k.to_s) || @ops_techniques.key?(k.to_s.strip) || ops_row_technique?(v) }
    else false
    end
  end

  def ops_row_shape_bad?(hash)
    return true unless (hash.keys.map(&:to_s) - OPS_FINDING_ROW_KEYS).empty?
    return true if hash.key?('workedGrant') && !OPS_WORKED_GRANTS.include?(hash['workedGrant'])

    needs = hash['needs']
    return false unless hash.key?('needs')
    return true unless needs.is_a?(Array)

    needs.any? do |n|
      !n.is_a?(Hash) || !(n.keys.map(&:to_s) - OPS_NEED_ROW_KEYS).empty? || !OPS_NEED_KINDS.include?(n['kind']) ||
        (n.key?('level') && (n['kind'] != 'session' || n['level'] != 'admin'))
    end
  end

  def ops_knack_scenario?
    @ops_knack_scenario = BreakEscape::NetworkModel.knack_scenario?(@data) if @ops_knack_scenario.nil?
    @ops_knack_scenario
  end

  # EH1 knack: `family` is for a confirmed (or false) row of an opted-in scenario, and is that finding's
  # own authored family as { id, name }.
  def ops_row_family_ok?(finding_id, family, early)
    return false if early || !ops_knack_scenario?

    nm = BreakEscape::NetworkModel
    found = (nm.weaknesses(@data) + nm.decoys(@data)).find { |rec| rec[:finding_id] == finding_id }
    id = found && found[:entry]['family']
    id.is_a?(String) && nm.families(@data).key?(id) && family == { 'id' => id, 'name' => nm.families(@data)[id] }
  end

  def ops_row_settled?(hash)
    (hash.keys.map(&:to_s) - OPS_UNCONFIRMED_KEYS).any? || (hash.key?('status') && hash['status'] != 'unconfirmed')
  end

  def ops_row_names_global?(node)
    return false if @ops_gating_globals.empty?

    case node
    when String then @ops_gating_globals.include?(node.strip)
    when Array then node.any? { |v| ops_row_names_global?(v) }
    when Hash then node.any? { |k, v| @ops_gating_globals.include?(k.to_s.strip) || ops_row_names_global?(v) }
    else false
    end
  end

  # ---- ops core S3: technique cards and sessions (OPS_CORE_PLAN.md 7, 11.4) --------------------

  # The keys a technique answer may carry (section 5.4): a grant of a session, of a credential, or a refusal.
  OPS_TECHNIQUE_SUCCESS_KEYS = %w[success grant session keyringChanged already endedPcIds].freeze
  OPS_TECHNIQUE_REFUSAL_KEYS = %w[success reason need].freeze
  OPS_NEED_ROW_KEYS = %w[kind label met level].freeze
  OPS_NEED_KINDS = %w[credential item itemType session global].freeze
  OPS_FINDING_ROW_KEYS = (OPS_UNCONFIRMED_KEYS + %w[needs fixed falseBecause family fits kindShown workedWith workedGrant]).freeze
  # What a used finding's `workedGrant` may say.
  OPS_WORKED_GRANTS = %w[session credential record].freeze
  # A session answer (login_session_answer): no `technique` (the finding id) and no foothold's name.
  OPS_SESSION_KEYS = %w[npcId username displayName via portrait avatar access remote footholdId host].freeze
  # The entry of the held-card map in GET /network (ops_held_techniques).
  OPS_HELD_TECHNIQUE_KEYS = %w[name summary worksOn itemId].freeze
  # EH1 knack (NetworkOps#ops_add_knack_fields!): allowed in an opted-in scenario only.
  OPS_KNACK_TECHNIQUE_KEYS = %w[families machines knack knackAt].freeze
  OPS_SESSION_FREE_ROUTES = %i[ops_scan ops_check ops_confirm].freeze

  # The item id a successful, tagged POST /inventory `add` row names (the recorder's `inv` tag), or nil.
  def ops_inventory_add_id(row, method, path)
    return nil unless method == 'POST' && path.end_with?('/inventory') && row['status'].to_i == 200

    inv = row['inv']
    inv.is_a?(Hash) && inv['action'] == 'add' && inv['itemId'].is_a?(String) ? inv['itemId'] : nil
  end

  # The registry, the cards that carry its keys (tag `card`: earned when the card item is held, by an
  # inventory add answer, the starting inventory or `ops_steps: ["card:<technique id>"]`), the granted
  # credentials' ids and labels (tag `grant`: earned by a successful credential grant answer), and the
  # registry ids no item carries (never). A product or version a technique works on is a card string too: the
  # card shows it before any scan, so a `scan` entry for the same string is cleared once the card is held
  # (a string is clear once any owner is earned), and the services structural rule still covers a row.
  def collect_ops_techniques(nm, usable)
    @ops_techniques = nm.techniques(@data)
    carried = Set.new
    nm.technique_items(@data).each do |found|
      item = found[:item]
      key = item['technique_card']
      next unless key.is_a?(String) && @ops_techniques.key?(key)

      carried << key
      @ops_card_items[item['id'].to_s] = key if item['id'].is_a?(String)
      next unless found[:home] == 'start'

      @ops_start_steps << "card:#{key}"
      @ops_start_steps << "card_item:#{item['id']}" if item['id'].is_a?(String)
    end
    @ops_techniques.each do |tid, entry|
      owner = "ops:technique:#{tid}"
      %w[name summary].each { |field| add_ops_string(entry[field], :card, owner, usable: usable, step: tid) }
      works = entry['worksOn'].is_a?(Hash) ? entry['worksOn'] : {}
      add_ops_string(works['product'], :card, owner, usable: usable, step: tid)
      Array(works['versions']).each { |version| add_ops_string(version, :card, owner, usable: usable, step: tid) }
      add_ops_string(tid, :never, owner, usable: usable) unless carried.include?(tid)
    end
    collect_ops_grants(nm, usable)
  end

  # `grants.credential` names a registry credential: its id and label reach the browser only in the keyring,
  # once the grant has happened. (A session grant's account is an NPC id, public in room data.) Each is owned by
  # its finding, and its step is that finding's own grant (`granted:credential:<finding id>`): a grant of
  # another finding releases nothing here. Every granting weakness is also listed for note_ops_technique_steps.
  def collect_ops_grants(nm, usable)
    registry = BreakEscape::CredentialModel.registry(@data)
    nm.weaknesses(@data).each do |found|
      grants = found[:entry]['grants']
      next unless grants.is_a?(Hash)

      owner = "ops:grant:#{found[:finding_id]}"
      if grants['session'].is_a?(Hash)
        collect_ops_session_grant(found, grants['session'])
        next
      end
      id = grants['credential']
      next unless id.is_a?(String)

      @ops_grant_findings << { finding_id: found[:finding_id], kind: 'credential', credential: id }
      add_ops_string(id, :grant, owner, usable: usable, step: found[:finding_id])
      add_ops_string(registry[id]['label'], :grant, owner, usable: usable, step: found[:finding_id]) if registry[id].is_a?(Hash)
    end
  end

  def collect_ops_session_grant(found, session)
    pc = found[:host].is_a?(Hash) ? found[:host][:object] : nil
    label = pc.is_a?(Hash) ? (pc['host'].presence || pc['name']) : nil
    @ops_grant_findings << { finding_id: found[:finding_id], kind: 'session', host_id: found[:host_id].to_s, host_label: label,
                             account: session['account'].to_s, access: session['access'] == 'admin' ? 'admin' : 'user' }
  end

  # Steps earned from the real routes' successful answers: an inventory add of a card item (`card:<technique id>`
  # and `card_item:<item id>`), and a technique answer's grant, earned PER THING (N-13-1, N-13-2): a credential
  # by its finding (`granted:credential:<finding id>`), a session by its host (`session:<pc id>`), the foothold
  # it came through (`through:<pc id>:<foothold id>`) and an admin level (`admin:<pc id>`).
  # The finding comes from the request (`row['tech']['findingId']`, a recorder tag), or, while the recorder does not
  # tag it, from the answer: the grants of that kind and, for a session, the answer's account, host label and level,
  # narrowed to the findings confirmed in this log and not granted yet; a grant is earned only when exactly one
  # finding is left (fail closed: with several, nothing is earned and the caller names the step in `ops_steps`).
  def note_ops_technique_steps(body, ctx, row = {})
    key = ctx[:inventory_add]
    if key && body['success'] == true && @ops_card_items.key?(key)
      @ops_earned << "card:#{@ops_card_items[key]}"
      @ops_earned << "card_item:#{key}"
    end
    return unless ctx[:ops_technique] && body['success'] == true

    grant = body['grant']
    return unless %w[session credential].include?(grant)

    found = ops_granted_finding(body, row)
    return unless found

    if grant == 'credential'
      @ops_earned << "granted:credential:#{found[:finding_id]}"
    else
      note_ops_session_grant(found, body['session'])
    end
  end

  def note_ops_session_grant(found, session)
    return unless session.is_a?(Hash)

    pc = found[:host_id]
    @ops_answer_pc = pc
    @ops_earned << "session:#{pc}"
    @ops_session_accounts[pc] = session['npcId'].to_s
    # R4-6: a new session is not the one an earlier downgrade or deadline was about
    @priv_resumable.delete(pc)
    @priv_deadlines.delete(pc)
    @priv_logout_pending.delete(pc)
    @priv_relay_held.delete(pc) # S5bc R2-SCANNER3: a technique session replaces a relay one, and a host row lists it
    @priv_kinds[pc] = priv_kind_of(session)
    @priv_keyboard.delete(pc)
    @ops_earned.delete_if { |step| step.start_with?("through:#{pc}:") || step == "admin:#{pc}" }
    @ops_earned << "through:#{pc}:#{session['footholdId']}" if session['footholdId'].is_a?(String)
    @ops_earned << "admin:#{pc}" if session['access'] == 'admin'
    @priv_kinds.delete(pc) unless session['access'] == 'admin'
  end

  def ops_granted_finding(body, row)
    tag = row['tech'].is_a?(Hash) ? row['tech']['findingId'] : nil
    kind = body['grant']
    pool = @ops_grant_findings.select { |f| f[:kind] == kind }
    return pool.find { |f| f[:finding_id] == tag } if tag.is_a?(String)
    return nil if body['already'] == true

    session = body['session']
    if kind == 'session'
      return nil unless session.is_a?(Hash)

      level = session['access'] == 'admin' ? 'admin' : 'user'
      pool = pool.select { |f| f[:account] == session['npcId'].to_s && f[:host_label] == session['host'] && f[:access] == level }
      # Fail closed (R3-1): findings on more than one PC fit this answer (two PCs share a host label), and a session
      # can be granted afresh after a sign-out, so "not granted yet" cannot tell them apart. Credit nothing.
      return nil if pool.map { |f| f[:host_id] }.uniq.size > 1
    end
    pool = pool.select { |f| ops_unused_confirmed?(f, kind) } if pool.size > 1
    pool.size == 1 ? pool.first : nil
  end

  # Confirmed in this log (or named by the caller) and not granted yet.
  def ops_unused_confirmed?(found, kind)
    return false unless @ops_earned.include?("confirm:#{found[:finding_id]}")

    kind == 'credential' ? !@ops_earned.include?("granted:credential:#{found[:finding_id]}") : !@ops_earned.include?("session:#{found[:host_id]}")
  end

  # The `techniques` key: only GET /network's top-level map, only for a held card, only the held-card keys;
  # anywhere else the registry is leaking (it is deleted from the bootstrap and room data by name, section 7).
  # `worksOn` outside that map is a registry key too.
  def scan_ops_techniques(body, ctx, add)
    each_key_path(body) do |key, json_path|
      if key.to_s == 'techniques' && !(ctx[:network_view] && json_path == '$.techniques')
        add.call('ops_string', 'ops:key:techniques', safe_path(json_path))
      elsif key.to_s == 'worksOn' && !(ctx[:network_view] && json_path.match?(/\A\$\.techniques\.[^.\[]+\.worksOn\z/))
        add.call('ops_string', 'ops:key:worksOn', safe_path(json_path))
      end
    end
    return unless ctx[:network_view] && body.is_a?(Hash) && body['techniques'].is_a?(Hash)

    body['techniques'].each do |tid, entry|
      add.call('ops_string', "ops:technique:#{tid}", safe_path("$.techniques.#{tid}")) unless ops_held_technique_entry?(tid, entry)
    end
  end

  # A held-card entry is one the player holds a card for, with only its keys, and an `itemId` that is an item
  # carrying that very registry key.
  def ops_held_technique_entry?(tid, entry)
    return false unless @ops_techniques.key?(tid.to_s) && @ops_earned.include?("card:#{tid}") && entry.is_a?(Hash)
    allowed = ops_knack_scenario? ? OPS_HELD_TECHNIQUE_KEYS + OPS_KNACK_TECHNIQUE_KEYS : OPS_HELD_TECHNIQUE_KEYS
    return false unless (entry.keys.map(&:to_s) - allowed).empty?
    return false if entry.key?('machines') && !ops_knack_machines_ok?(entry['machines'])

    item = entry['itemId'].to_s
    @ops_card_items[item] == tid.to_s && (@ops_earned.include?("card_item:#{item}") || @ops_supplied.include?("card:#{tid}"))
  end

  # A `machines` row is { hostId, name } of a host where the run confirmed a finding.
  def ops_knack_machines_ok?(machines)
    machines.is_a?(Array) && machines.all? do |m|
      m.is_a?(Hash) && (m.keys.map(&:to_s) - %w[hostId name]).empty? && m['hostId'].is_a?(String) &&
        @ops_earned.any? { |step| step.start_with?("confirm:#{m['hostId']}.") }
    end
  end

  # The shape of a POST /network/technique answer: a grant carries `grant` and the session (or
  # `keyringChanged`) and nothing else; a refusal carries `success`, `reason` and at most a `need` of
  # `kind` and `label`; a `no_grant` refusal carries `reason` and nothing else.
  def scan_ops_technique_answer(body, ctx, add)
    return unless ctx[:ops_technique] && body.is_a?(Hash)

    ok = body['success'] == true ? ops_technique_success_ok?(body) : ops_technique_refusal_ok?(body)
    add.call('ops_string', 'ops:technique:answer', '$') unless ok
  end

  def ops_technique_success_ok?(body)
    return false unless (body.keys - OPS_TECHNIQUE_SUCCESS_KEYS).empty?

    session = body['session']
    case body['grant']
    when 'session'
      session.is_a?(Hash) && (session.keys - OPS_SESSION_KEYS).empty? && !body.key?('keyringChanged')
    when 'credential'
      !body.key?('session') && !body.key?('endedPcIds')
    else false
    end
  end

  def ops_technique_refusal_ok?(body)
    return false unless (body.keys - OPS_TECHNIQUE_REFUSAL_KEYS).empty?
    return false if body['reason'] == 'no_grant' && body.key?('need')

    need = body['need']
    need.nil? || (need.is_a?(Hash) && (need.keys - %w[kind label]).empty?)
  end

  # Like ops_each_hash, with the host a hash belongs to: the nearest enclosing hash's `id`, or a map key that is a
  # known host id (the bootstrap's `sessions` map is keyed by PC). Yields (hash, host id or nil).
  def ops_each_hash_owned(node, owner = nil, &block)
    case node
    when Array then node.each { |v| ops_each_hash_owned(v, owner, &block) }
    when Hash
      own = node['id'].is_a?(String) ? node['id'] : owner
      yield node, own
      node.each do |key, value|
        ops_each_hash_owned(value, value.is_a?(Hash) && @ops_host_ids.include?(key.to_s) ? key.to_s : own, &block)
      end
    end
  end

  # Session-record keys outside the answers that carry them (section 7). `technique` (the finding id that
  # granted a session) is never sent. `via: "technique"` is sent on a host row, in the session answer and in
  # the reloaded sessions once a technique session was granted AT THAT HOST (`session:<pc id>`; the technique
  # answer's own session is judged against the host it just granted), never in a scan, check or confirm answer.
  # `access` is sent only as "admin", and only once an admin technique session was granted at that host
  # (`admin:<pc id>`). `openHere` is judged by foothold (scan_ops_foothold_views).
  def scan_ops_session_keys(body, ctx, add)
    ops_each_hash_owned(body) do |hash, owner|
      owner ||= ops_session_owner(hash, ctx)
      add.call('ops_string', 'ops:key:technique', '$') if hash.key?('technique')
      if hash['via'] == 'technique' && (owner.nil? || !@ops_earned.include?("session:#{owner}") || OPS_SESSION_FREE_ROUTES.any? { |r| ctx[r] })
        add.call('ops_string', 'ops:key:via', '$')
      end
      next unless hash.key?('access')

      level = hash['access']
      scalar = !level.is_a?(Hash) && !level.is_a?(Array)
      # S5 ruling B: a relay session has the relayed account's rights, so admin on a relay is allowed when (and only when)
      # relay_admin_proved? holds; it earns no step (a relay never feeds a step up), so it is not judged against `admin:<pc>`
      relay_proved = level == 'admin' && hash['relay'] == true && relay_admin_proved?(hash, ctx)
      add.call('ops_string', 'ops:key:access', '$') if scalar && !relay_proved && (level != 'admin' || owner.nil? || !@ops_earned.include?("admin:#{owner}"))
      # R4-2a: the server never gives a claim admin, and a relay admin only as relay_admin_proved? says, wherever the answer shows one
      add.call('ops_string', 'ops:key:access', '$') if level == 'admin' && (hash['via'] == 'claim' || (hash['relay'] == true && !relay_proved))
    end
  end

  # The host a session answer (`login_session_answer`: no `id`, a `host` label) belongs to: the PC whose label it
  # names (a technique answer, `already` or not, and a container answer both carry it; a label two PCs share
  # names none), else the host the grant answer just judged. nil when none resolves, which the rules below
  # treat as unearned (fail closed).
  def ops_session_owner(hash, ctx)
    label = hash['host']
    by_label = label.is_a?(String) && (hash.key?('via') || hash.key?('access')) ? @ops_host_by_label[label] : nil
    return by_label if by_label

    return @ops_answer_pc if ctx[:ops_technique]
    return @priv_signin_pc if ctx[:login]

    # a keyboard desktop's answer (GET /container/<pc id>) carries the session's level and no host label; a label that
    # names no PC still fails closed
    @priv_active && @priv_pcs.key?(ctx[:container].to_s) && !hash.key?('host') ? ctx[:container].to_s : nil
  end

  # Host label => the one PC id that carries it. Built over every sign-in object, networked or not, and every
  # host device, so a label two PCs share (or an off-network PC sharing one with a networked PC) names no PC.
  def ops_host_labels(nm)
    labels = Hash.new { |h, k| h[k] = [] }
    objects = nm.hosts_on_all(@data).map { |rec| [rec[:id], rec[:object]] }
    objects += nm.room_objects(@data).select { |entry| nm.sign_in_object?(entry[:object]) }.map { |entry| [entry[:object]['id'], entry[:object]] }
    objects.each do |id, pc|
      label = pc.is_a?(Hash) ? (pc['host'].presence || pc['name']) : nil
      labels[label] << id.to_s if label.is_a?(String)
    end
    labels.select { |_, ids| ids.uniq.size == 1 }.transform_values(&:first)
  end

  # `openHere` on a session is sent only in the view of the foothold a technique session came through, for
  # that host (`through:<pc id>:<foothold id>`, earned from a grant answer's `footholdId`), and so is a session
  # listed on a host that blocks remote sign-in (`remoteSignIn: false`).
  def scan_ops_foothold_views(body, ctx, add)
    return unless body.is_a?(Hash)

    outside = ctx[:network_view] && body['footholds'].is_a?(Array) ? body.reject { |k, _| k == 'footholds' } : body
    ops_each_hash(outside) { |hash| add.call('ops_string', 'ops:key:openHere', '$') if hash.key?('openHere') }
    return unless outside != body

    body['footholds'].each do |entry|
      next unless entry.is_a?(Hash)

      ops_each_hash_owned(entry) do |hash, owner|
        own = entry['id'].is_a?(String) && owner && @ops_earned.include?("through:#{owner}:#{entry['id']}")
        add.call('ops_string', 'ops:key:openHere', '$.footholds') if hash.key?('openHere') && !own
        add.call('ops_string', 'ops:host_row', '$.footholds') if !own && hash['session'].is_a?(Hash) && hash['remoteSignIn'] == false
      end
    end
  end

  # ---- ops privilege S5a: admin sessions, the owner's profile, the admin-read row (unit 16) ----------

  # The facts the privilege rules need, read from the scenario alone. The rules run only when the scenario has an
  # account marked `creds.admin: true` or a technique grant at `access: "admin"` (an older scenario's log is judged as before).
  def collect_privilege
    BreakEscape::Game.scenario_room_npcs(@data).each do |npc|
      next unless npc.is_a?(Hash) && npc['id'].is_a?(String)

      @priv_npcs[npc['id']] = npc
      @priv_admins << npc['id'] if npc['creds'].is_a?(Hash) && npc['creds']['admin'] == true
    end
    @login_pcs.each { |id| @priv_pcs[id] = @object_by_id[id] if @object_by_id[id].is_a?(Hash) }
    profiles = @data['accountProfiles'].is_a?(Hash) ? @data['accountProfiles'] : {}
    profiles.each do |profile_id, profile|
      next unless profile.is_a?(Hash)

      @priv_profiles[profile_id.to_s] = profile['for']
      note_priv_folders(profile['contents'], profile_id.to_s)
    end
    @priv_active = !@priv_admins.empty? || @ops_grant_findings.any? { |f| f[:kind] == 'session' && f[:access] == 'admin' }
  end

  def note_priv_folders(list, profile_id)
    Array(list).each do |item|
      next unless item.is_a?(Hash) && item['contents'].is_a?(Array)

      @priv_folder_profile[item['id'].to_s] = profile_id if item['id']
      note_priv_folders(item['contents'], profile_id)
    end
  end

  def priv_acl_admits?(acl, npc_id)
    npc = @priv_npcs[npc_id.to_s]
    npc ? BreakEscape::AccessIdentities.acl_admits?(acl, npc) : false
  end

  # The PC owner's NPC id, as Game#login_pc_owner reads it (the explicit `owner` only).
  def priv_owner(pc_id)
    owner = @priv_pcs[pc_id.to_s]&.dig('owner')
    owner.is_a?(String) && @priv_npcs.key?(owner) ? owner : nil
  end

  # The PCs that could be the one a sign-in answer is about: the recorder's `login` tag if a log has one, the answer's host
  # label (a remote sign-in), the caller's `signins:` entry for THIS sign-in row (account, PC, and the row's order among that
  # account's sign-ins or its time), else the one PC that admits the account. Returns [pcs, exact]: exact only for one named
  # PC. A host label that names no PC never falls through to a guess (R2-C5): nothing is earned. The browser capture holds
  # neither the request body nor a PC id in a keyboard sign-in answer, so with more than one admitting PC and no entry
  # nothing is earned (fail closed).
  def priv_signin_candidates(body, row)
    npc_id = body['npcId'].to_s
    npc = @priv_npcs[npc_id]
    admitting = @priv_pcs.select { |_, pc| npc && BreakEscape::CredentialModel.pc_admits_account?(pc, npc) }.keys
    state, tag = pc_tag_state(body, row)
    return [[tag], true] if state == :accepted
    return [admitting, false] if state == :rejected # the tag earns nothing and never narrows a take-back (an ops_tag finding is raised)

    label = body['host']
    if label.is_a?(String)
      by_label = @ops_host_by_label[label]
      return by_label && @priv_pcs.key?(by_label) ? [[by_label], true] : [admitting, false]
    end

    key = [[npc_id, :n, @priv_signin_counts[npc_id]], (row['t'].is_a?(String) ? [npc_id, :t, row['t']] : nil)].compact.find { |k| @priv_named.key?(k) }
    if key
      named = @priv_named[key]
      # R3-C1: a PC that does not admit the account cannot be where it signed in: refuse, never take it on trust
      unless admitting.include?(named)
        raise ArgumentError, "sign-in entry #{priv_entry_text(key, named)}: #{named} does not admit #{npc_id} (it admits: #{admitting.join(', ').then { |l| l.empty? ? 'no PC' : l }})"
      end

      @priv_used << [:signin, key]
      @priv_last_named = named
      return [[named], true]
    end

    [admitting, admitting.size == 1]
  end

  # `signins:` entries, "<account id>@<pc id>#<n>" (the account's n-th successful POST /login answer in the log, counting from
  # 1 over EVERY successful answer of the account, remote and relay ones included, across every file) or
  # "<account id>@<pc id>@<row time>" (the row's `t`). Each credits that ONE row, that account and that PC. Strict (R3-C2): n is a
  # plain positive number, the account and the PC are ones of the scenario, and no two entries share a key.
  def parse_priv_signins(list)
    named = {}
    Array(list).each do |entry|
      account, pc, kind, key = entry.to_s.match(/\A([^@#\s]+)@([^@#\s]+)([#@])(\S+)\z/)&.captures
      raise ArgumentError, "bad sign-in entry #{entry.inspect}: use <account id>@<pc id>#<n> or <account id>@<pc id>@<row time>" unless account
      raise ArgumentError, "bad sign-in entry #{entry.inspect}: n must be a whole number from 1 (no trailing text)" if kind == '#' && !key.match?(/\A[1-9]\d*\z/)

      check_priv_entry_names(entry, account, pc)
      full = [account, kind == '#' ? :n : :t, kind == '#' ? key.to_i : key]
      raise ArgumentError, "sign-in entry #{entry.inspect} is given twice (or names the same row as an earlier entry)" if named.key?(full)

      named[full] = pc
    end
    named
  end

  # `resumes:` entries, "<account id>@<pc id>@<row time>" (R3-B1): ONE 200 desktop answer of that PC after a 403 `off` or
  # `not_responding` there, whose session is the account held when the 403 came, with no other end in between. It restores the
  # admin step (and the account) from that row only.
  def parse_priv_resumes(list)
    named = {}
    Array(list).each do |entry|
      account, pc, time = entry.to_s.match(/\A([^@#\s]+)@([^@#\s]+)@(\S+)\z/)&.captures
      raise ArgumentError, "bad resume entry #{entry.inspect}: use <account id>@<pc id>@<row time>" unless account

      check_priv_entry_names(entry, account, pc)
      raise ArgumentError, "resume entry #{entry.inspect} is given twice" if named.key?([account, pc, time])

      named[[account, pc, time]] = true
    end
    named
  end

  # `logouts:` entries (`--logout`), "<account id>@<pc id>#<n>" (the n-th successful POST /logout answer in the log) or
  # "<account id>@<pc id>@<row time>": a logout answer does not say which PC it was at (the capture holds no request body), so
  # unnamed it ends every PC. A named one ends that PC only, and only if the run holds that account at that PC when the row
  # comes; otherwise the entry is unused (exit 2) and the row ends every PC as before.
  def parse_priv_logouts(list)
    named = {}
    Array(list).each do |entry|
      account, pc, kind, key = entry.to_s.match(/\A([^@#\s]+)@([^@#\s]+)([#@])(\S+)\z/)&.captures
      raise ArgumentError, "bad logout entry #{entry.inspect}: use <account id>@<pc id>#<n> or <account id>@<pc id>@<row time>" unless account
      raise ArgumentError, "bad logout entry #{entry.inspect}: n must be a whole number from 1 (no trailing text)" if kind == '#' && !key.match?(/\A[1-9]\d*\z/)

      check_priv_entry_names(entry, account, pc)
      full = [account, kind == '#' ? :n : :t, kind == '#' ? key.to_i : key]
      raise ArgumentError, "logout entry #{entry.inspect} is given twice (or names the same row as an earlier entry)" if named.key?(full)

      named[full] = pc
    end
    named
  end

  def priv_logout_text(key, pc)
    account, kind, value = key
    "#{account}@#{pc}#{kind == :n ? '#' : '@'}#{value} (--logout)"
  end

  # The PCs a successful POST /logout row ends: the one a `--logout` entry names for THIS row if the run holds that account
  # there, else every PC (fail closed).
  def priv_logout_pcs(row, body = nil)
    @priv_logout_count += 1
    state, tag = pc_tag_state(body, row)
    return [tag] if state == :accepted # P3: the recorder's tag names the PC; null or a rejected tag ends every PC

    @priv_logouts.each do |key, pc|
      account, kind, value = key
      this_row = kind == :n ? value == @priv_logout_count : value == row['t']
      next unless this_row && @ops_session_accounts[pc] == account && !@priv_used.include?([:logout, key])

      @priv_used << [:logout, key]
      @priv_logout_pending[pc] = account
      return [pc]
    end
    @priv_pcs.keys
  end

  def check_priv_entry_names(entry, account, pc)
    raise ArgumentError, "entry #{entry.inspect}: #{account} is not an account of this scenario" unless @priv_npcs.key?(account)
    raise ArgumentError, "entry #{entry.inspect}: #{pc} is not a sign-in PC of this scenario (#{@priv_pcs.keys.join(', ')})" unless @priv_pcs.key?(pc)
  end

  def priv_entry_text(key, pc)
    account, kind, value = key
    "#{account}@#{pc}#{kind == :n ? '#' : '@'}#{value} (--signin)"
  end

  # A successful sign-in answer (typed or keyring) puts that account at that PC and takes any earlier admin step at the
  # PC back; it earns `admin:<pc>` only for an account marked creds.admin, at a PC that admits it, as a password or
  # credential session that is not a relay, and only when the PC is known for certain.
  def note_privilege_signin(body, ctx, row)
    return unless @priv_active && ctx[:login] && body['success'] == true && body['npcId'].is_a?(String)

    @priv_signin_counts[body['npcId']] += 1
    @priv_last_named = nil
    pcs, exact = priv_signin_candidates(body, row)
    @priv_signin_pc = pcs.first if exact
    # R4-7: a named keyboard sign-in is checked against the desktop answer that follows it
    @priv_signin_pending = nil if @priv_signin_pending && @priv_signin_pending[:account] == body['npcId']
    @priv_signin_pending = { account: body['npcId'], pc: @priv_last_named } if @priv_last_named && body['via'] == 'password' && !body['remote']
    pcs.each do |pc|
      @ops_earned.delete("admin:#{pc}")
      drop_relay_mark(pc)
      @priv_deadlines.delete(pc)
      @priv_resumable.delete(pc)
      @priv_kinds.delete(pc)
      @priv_keyboard.delete(pc)
      @priv_logout_pending.delete(pc)
      @priv_relay_held.delete(pc)
      exact ? @ops_session_accounts[pc] = body['npcId'] : @ops_session_accounts.delete(pc)
      @priv_relay_held[pc] = body['npcId'] if exact && body['relay'] == true
    end
    return unless exact && @priv_admins.include?(body['npcId']) && %w[password credential].include?(body['via']) && body['relay'] != true

    npc = @priv_npcs[body['npcId']]
    return unless BreakEscape::CredentialModel.pc_admits_account?(@priv_pcs[pcs.first], npc)

    @ops_earned << "admin:#{pcs.first}"
    @priv_kinds[pcs.first] = priv_kind_of(body)
    @priv_keyboard[pcs.first] = true if body['remote'] != true && !body.key?('footholdId') && body['relay'] != true
    # a token's deadline is the answer's row time plus `expiresInS` (R3 check 2, rule 1): the step is gone after it
    seconds = body['expiresInS']
    at = priv_row_time(row)
    @priv_deadlines[pcs.first] = at + seconds if body['kind'] == 'token' && seconds.is_a?(Numeric) && seconds.positive? && at
  end

  def priv_row_time(row)
    row['t'].is_a?(String) ? Time.iso8601(row['t']) : nil
  rescue ArgumentError
    nil
  end

  # A session of a PC ends: take back its admin step and the account the run holds there. What the capture can show (R2-C2): a
  # successful POST /lock_session (its answer names `pcId`); a PC id in an answer's `endedPcIds` (a later sign-in, a grant or an
  # NPC's hand-back that displaced a session); a desktop answer (GET /container/<pc id>) refusing with 403; and a bootstrap's
  # `sessions` map (a PC absent or `locked` loses its step, a PC holding another account's session ends it; the account shown is never assigned, R5-3). A
  # successful POST /logout answer does not say which PC, so it ends every PC (fail closed). Not shown by any answer: a token
  # running out, a power cut or a dropped route between requests, and a hand-back that names no PC in `endedPcIds`.
  def note_privilege_ends(body, ctx, row)
    return unless @priv_active && body.is_a?(Hash)

    status = row['status'].to_i
    ok = status == 200 && body['success'] == true
    end_priv_session(priv_logout_pcs(row, body)) if ok && ctx[:logout]
    # a lock answer that names no PC ends every PC (fail closed)
    if ok && ctx[:lock_session] && body['locked'] == true
      state, tag = pc_tag_state(body, row)
      end_priv_session(state == :accepted ? [tag] : (body['pcId'].is_a?(String) ? [body['pcId']] : @priv_pcs.keys))
    end
    end_priv_session(Array(body['endedPcIds'])) if status == 200
    if ctx[:container] && status == 403
      pc = ctx[:container]
      remember_priv_resumable(pc) if @priv_pcs.key?(pc) && %w[off not_responding].include?(body['reason'])
      end_priv_session([pc], keep_resumable: true)
    end
  end

  # What an answer itself shows about a session, applied BEFORE the answer is judged, so that a desktop answer that serves a
  # profile to a session that is not admin (or a token that lapsed) is reported on that row, not on the next: the token
  # deadline, a 200 desktop answer, a `GET /network` host row, a bootstrap's `sessions` map. See note_privilege_ends for the rest.
  def note_privilege_before(body, ctx, row)
    return unless @priv_active && body.is_a?(Hash)

    check_priv_named(body, ctx, row)
    note_priv_deadlines(row)
    note_priv_desktop(body, ctx, row) if ctx[:container] && row['status'].to_i == 200
    note_priv_host_rows(body) if ctx[:network_view]
    note_privilege_bootstrap(body) if ctx[:scenario] && body['sessions'].is_a?(Hash)
  end

  # R3 check 2, rule 1: a token sign-in's admin step is gone after its deadline, whatever the server says since.
  def note_priv_deadlines(row)
    at = priv_row_time(row)
    return unless at

    @priv_deadlines.select { |_, deadline| at > deadline }.each_key { |pc| end_priv_session([pc]) }
  end

  # What a resume may restore: the account held at the PC when the session went quiet, whether it held the admin step, the
  # kind of session that earned it and its token deadline. Dropped by any other end (end_priv_session without keep_resumable).
  def remember_priv_resumable(pc)
    account = @ops_session_accounts[pc]
    return unless account

    @priv_resumable[pc] = { account: account, step: @ops_earned.include?("admin:#{pc}"), deadline: @priv_deadlines[pc], kind: @priv_kinds[pc], keyboard: @priv_keyboard[pc] }
  end

  # What kind of session an answer shows (R4-2): its `via` and whether it is a relay. A host row never lists a relay.
  def priv_kind_of(hash)
    [hash['via'].to_s, hash['relay'] == true]
  end

  # The step is gone for good and nothing of it may be resumed (the session became another kind, or another session replaced it).
  def lose_priv_step(pc)
    @priv_relay_held.delete(pc) # S5bc R2-SCANNER3
    @ops_earned.delete("admin:#{pc}")
    @priv_deadlines.delete(pc)
    @priv_kinds.delete(pc)
    @priv_keyboard.delete(pc)
    @priv_resumable.delete(pc)
  end

  # R4-2: an answer shows the held account's session as another kind than the one that earned the step (a claim, a relay, a
  # technique session): the step is lost, not suspended.
  def check_priv_kind(pc, session)
    kind = @priv_kinds[pc]
    lose_priv_step(pc) if kind && priv_kind_of(session) != kind
  end

  # A 200 desktop answer (GET /container/<pc id>): its session shows no session, or another account than the one held, or no
  # `access: "admin"`, and the step is taken back (R3 check 2, rule 2; R3-C1). It never restores a step by itself; only a
  # `resumes:` entry naming this row does, and only after a 403 `off` or `not_responding` with no other end since (R3-B1).
  def note_priv_desktop(body, ctx, row)
    pc = ctx[:container]
    return unless @priv_pcs.key?(pc)

    session = body['session']
    drop_relay_mark(pc) unless keep_relay_mark?(pc, session) # S5b, S5c
    held = @ops_session_accounts[pc]
    earlier = @priv_resumable[pc]
    if !session.is_a?(Hash) || session['locked'] == true
      end_priv_session([pc])
    elsif held && session['npcId'].is_a?(String) && session['npcId'] != held
      end_priv_session([pc]) # R5-3: ends only
    elsif session['access'] != 'admin'
      downgrade_priv_step(pc, keep: false, session: session)
    else
      check_priv_kind(pc, session)
    end
    # only a record that was there BEFORE this row can be resumed by it (the row that shows the downgrade makes its own)
    apply_priv_resume(pc, session, row, earlier) if earlier && @priv_resumable[pc].equal?(earlier)
  end

  # The session at a PC is shown without `access: "admin"` (an off PC lists its session and leaves `access` out): the step and
  # token deadline go. If the step was held, the account and step are kept as what a `--resume` may restore (a real client
  # sends no request while the PC is off, so there is no 403). An answer that repeats it (each PC is listed twice in a network
  # answer, and a poll repeats the answer) leaves the record as it is (`keep`), since nothing ended in between; a step that was
  # not held and has no record leaves nothing to restore.
  def downgrade_priv_step(pc, keep: true, session: nil, shown: nil)
    saved = @priv_resumable[pc]
    kind = @priv_kinds[pc] || (saved && saved[:step] ? saved[:kind] : nil)
    # R5-2: the same account shown as another kind (a claim, a relay) means the session was replaced: nothing to resume
    return lose_priv_step(pc) if session.is_a?(Hash) && kind && priv_kind_of(session) != kind

    if @ops_earned.include?("admin:#{pc}") && @ops_session_accounts[pc]
      remember_priv_resumable(pc)
    elsif !(keep && saved && saved[:account] == (shown || @ops_session_accounts[pc]))
      # R5-1: a record is kept only by a repeat of the same held account's shape; another account's row drops it
      @priv_resumable.delete(pc)
    end
    @ops_earned.delete("admin:#{pc}")
    @priv_deadlines.delete(pc)
    @priv_kinds.delete(pc)
    @priv_keyboard.delete(pc)
  end

  # A resume restores the step only when every one of these holds (R4 check 3): the row is not past the token deadline of the
  # session being resumed (R4-1), its session is the same account and the same kind as the one that earned the step (R4-2), and
  # nothing ended or replaced the session in between (the record is dropped by any other end).
  def apply_priv_resume(pc, session, row, saved = @priv_resumable[pc])
    return unless saved && session.is_a?(Hash) && row['t'].is_a?(String)

    key = [saved[:account], pc, row['t']]
    return unless @priv_resumes.key?(key) && session['npcId'] == saved[:account]

    at = priv_row_time(row)
    return if saved[:deadline] && (at.nil? || at > saved[:deadline])
    return if saved[:step] && saved[:kind] && priv_kind_of(session) != saved[:kind]

    @priv_used << [:resume, key]
    @priv_resumable.delete(pc)
    @priv_relay_held.delete(pc) # S5bc R2-SCANNER3
    @ops_session_accounts[pc] = saved[:account]
    return unless saved[:step] && session['access'] == 'admin'

    @ops_earned << "admin:#{pc}"
    @priv_kinds[pc] = saved[:kind] if saved[:kind]
    @priv_keyboard[pc] = true if saved[:keyboard]
    @priv_deadlines[pc] = saved[:deadline] if saved[:deadline]
  end

  # The account a host row's session belongs to: the held account when the username is its own, else the one NPC with that
  # username, else nil (R5-1: only used to decide whether a resume record is kept).
  def priv_host_row_account(held, session)
    return held if held && @priv_npcs.dig(held, 'creds', 'username') == session['username']

    owners = @priv_npcs.select { |_, npc| npc['creds'].is_a?(Hash) && npc['creds']['username'] == session['username'] }.keys
    owners.size == 1 ? owners.first : nil
  end

  # A `GET /network` host row of a sign-in PC (R3 check 2, rule 2; R4-3, R4-4), judged as the desktop and the bootstrap are:
  # no `session` takes the step and the account back, unless the row is the one an off PC sends (`responding: false` and
  # `heldAs` the held account's display name, no `session`), which is a power cut and suspends the step; a locked session or
  # another account's username (judged by username) ends it; a session that is another kind loses it; one without
  # `access: "admin"` takes the step back.
  def note_priv_host_rows(body)
    ops_each_hash(body) do |hash|
      pc = hash['id']
      next unless hash['kind'] == 'pc' && pc.is_a?(String) && @priv_pcs.key?(pc)

      held = @ops_session_accounts[pc]
      session = hash['session']
      if !session.is_a?(Hash) && held && @priv_relay_held[pc] == held
        next # S5bc R1: the server never lists a relay session in a host row, so no session there says nothing about it
      elsif !session.is_a?(Hash)
        shown = held && (@priv_npcs.dig(held, 'displayName') || held)
        hash['responding'] == false && hash['heldAs'].is_a?(String) && hash['heldAs'] == shown ? downgrade_priv_step(pc) : end_priv_session([pc])
      elsif session['locked'] == true
        end_priv_session([pc])
      elsif held && (username = @priv_npcs.dig(held, 'creds', 'username')).is_a?(String) && session['username'] != username
        end_priv_session([pc]) # R5-3: ends only; the account shown is never assigned
      elsif session['access'] != 'admin'
        downgrade_priv_step(pc, session: session, shown: priv_host_row_account(held, session))
      else
        check_priv_kind(pc, session)
      end
    end
  end

  # R4-5 and R4-7: a name the tester gave is not taken on trust once an answer shows otherwise.
  # A named logout (the account at that PC): the next answer that lists that PC's session state must not show that account's
  # session; if it does, the logout was not at that PC (exit 2). A named keyboard sign-in: the desktop answer right after it
  # shows the PC it was at; if that is another PC, where the run does not hold the account, the name is wrong (exit 2). Where no
  # such answer follows, the name stands.
  def check_priv_named(body, ctx, row)
    return unless row['status'].to_i == 200

    check_priv_logout_pending(body, ctx)
    check_priv_signin_pending(body, ctx)
  end

  def check_priv_logout_pending(body, ctx)
    @priv_logout_pending.keys.each do |pc|
      account = @priv_logout_pending[pc]
      npc = @priv_npcs[account]
      shown = nil # nil: this answer does not list the PC's session state; true or false: it does
      if ctx[:container] == pc
        shown = body['session'].is_a?(Hash) && body['session']['npcId'] == account
      elsif ctx[:scenario] && body['sessions'].is_a?(Hash)
        held = body['sessions'][pc]
        shown = held.is_a?(Hash) && held['npcId'] == account
      elsif ctx[:network_view]
        ops_each_hash(body) do |hash|
          next unless hash['kind'] == 'pc' && hash['id'] == pc

          shown = true if hash['session'].is_a?(Hash) ? hash['session']['username'] == npc.dig('creds', 'username') : hash['heldAs'] == (npc['displayName'] || account)
          shown = false if shown.nil?
        end
      end
      next if shown.nil?

      raise ArgumentError, "logout entry #{account}@#{pc}: the next answer that lists #{pc}'s session still shows #{account} there, so the sign-out was not at #{pc}" if shown

      @priv_logout_pending.delete(pc)
    end
  end

  def check_priv_signin_pending(body, ctx)
    pending = @priv_signin_pending
    return unless pending && ctx[:container] && @priv_pcs.key?(ctx[:container])

    session = body['session']
    return unless session.is_a?(Hash) && session['npcId'] == pending[:account] && session['via'] == 'password' && !session['remote']

    shown = ctx[:container]
    if shown == pending[:pc]
      @priv_signin_pending = nil
    elsif @ops_session_accounts[shown] != pending[:account]
      raise ArgumentError, "sign-in entry #{pending[:account]}@#{pending[:pc]}: the desktop that followed it is #{shown}, where the run holds no session of #{pending[:account]}, so the sign-in was not at #{pending[:pc]}"
    end
  end

  def end_priv_session(pcs, keep_resumable: false)
    pcs.each do |pc|
      next unless pc.is_a?(String) && @priv_pcs.key?(pc)

      @ops_earned.delete("admin:#{pc}")
      drop_relay_mark(pc)
      @priv_relay_held.delete(pc)
      @ops_session_accounts.delete(pc)
      @priv_deadlines.delete(pc)
      @priv_kinds.delete(pc)
      @priv_keyboard.delete(pc)
      @priv_resumable.delete(pc) unless keep_resumable
      @priv_signin_pending = nil if @priv_signin_pending && @priv_signin_pending[:pc] == pc
    end
  end

  def note_privilege_bootstrap(body)
    @priv_pcs.each_key do |pc|
      held = body['sessions'][pc]
      if !held.is_a?(Hash) || held['locked'] == true
        end_priv_session([pc])
      elsif @ops_session_accounts[pc] && held['npcId'] && held['npcId'] != @ops_session_accounts[pc]
        end_priv_session([pc]) # R5-3: ends only
      elsif held['access'] != 'admin'
        # R3-C3: present but not admin (an off PC or a downed route lists the session and leaves `access` out): the step goes
        downgrade_priv_step(pc, session: held, shown: held['npcId'])
      else
        check_priv_kind(pc, held)
      end
    end
  end

  # A successful read of a folder inside an account profile, by an admin session, earns `admin_read:<profile id>@<pc id>` for
  # each PC where `admin:<pc>` is earned and the PC's owner is admitted by the profile: the server writes its audit row
  # only then (no live session of an account the profile admits, an admin session at a PC whose owner it admits). A folder
  # answer names no PC, so every such PC is credited.
  def note_privilege_read(body, ctx, row)
    return unless @priv_active && ctx[:container] && row['status'].to_i == 200 && body.is_a?(Hash) && body['contents'].is_a?(Array)

    profile = @priv_folder_profile[ctx[:container]]
    return unless profile

    acl = @priv_profiles[profile]
    return if @ops_session_accounts.values.any? { |id| priv_acl_admits?(acl, id) }

    @priv_pcs.each_key { |pc| @ops_earned << "admin_read:#{profile}@#{pc}" if priv_admin_opens?(acl, pc) }
  end

  # Is an admin session earned at a PC (the given one, or any) whose owner, or any account cached there now, the list admits?
  # R1-L3: since unit 08 an admin at a PC reaches the profile of every account cached there now (`admin_present_accounts`: the
  # owner, then a start candidate always, a borrow candidate only once its borrow is proved as the collect proves it). The
  # admin session is the S5a step or a proved relay administrator (the same reach, ruling B).
  def priv_admin_opens?(acl, pc_id)
    (pc_id ? [pc_id] : @priv_pcs.keys).any? do |pc|
      (@ops_earned.include?("admin:#{pc}") || @hv_relay.key?(pc)) && priv_admin_reach(pc).any? { |id| priv_acl_admits?(acl, id) }
    end
  end

  # The account ids an admin session at the PC reaches: its owner, then the accounts cached there now.
  def priv_admin_reach(pc)
    owner = priv_owner(pc)
    reach = owner ? [owner] : []
    @hv_candidates.each do |npc, entries|
      entries.each { |declared, after| reach << npc if declared == pc && (after.nil? || harvest_borrowed?(pc, npc)) }
    end
    reach
  end

  # May this container answer hold the profile's items? `container` is a PC id (the desktop) or a folder id.
  def priv_profile_read_earned?(profile_id, container)
    return true unless @priv_active

    acl = @priv_profiles[profile_id.to_s]
    return false if acl.nil?

    pc = @priv_pcs.key?(container.to_s) ? container.to_s : nil
    own = pc ? [@ops_session_accounts[pc]].compact : @ops_session_accounts.values
    own.any? { |id| priv_acl_admits?(acl, id) } || priv_admin_opens?(acl, pc)
  end

  # The key `admin` inside an NPC record or a `creds` object (creds.admin never leaves the server).
  def scan_privilege_keys(body, add)
    return unless @priv_active

    walk_records(body, '$', false) { |rec, path| add.call('ops_string', 'ops:key:admin', safe_path("#{path}.admin")) if rec.key?('admin') }
    walk_hashes(body, '$') do |hash, path|
      creds = hash['creds']
      add.call('ops_string', 'ops:key:admin', safe_path("#{path}.creds.admin")) if creds.is_a?(Hash) && creds.key?('admin')
    end
  end

  # An ADMIN_READ row of a /log_rows answer needs an earned admin read at the PC its `where` names (the browser's row
  # names the PC and the account, and shows only the word `profile` for the profile, never its id): one earned
  # `admin_read:<profile>@<pc>` per row. A row whose `where` names no PC of the scenario, or more rows for a PC than
  # earned reads, is judged unearned (fail closed).
  def scan_privilege_log_rows(body, ctx, add)
    return unless @priv_active && ctx[:log_rows] && body.is_a?(Hash)

    seen = Hash.new(0)
    Array(body['rows']).each_with_index do |row, i|
      next unless row.is_a?(Hash) && row['event'] == 'ADMIN_READ'

      pcs = @priv_pcs.select { |_, pc| pc['name'] == row['where'] }.keys
      pc = pcs.size == 1 ? pcs.first : nil
      seen[pc] += 1
      earned = pc ? @ops_earned.count { |step| step.match?(/\Aadmin_read:.+@#{Regexp.escape(pc)}\z/) } : 0
      add.call('log_row', "log:admin_read:#{pc || 'unknown'}", "$.rows[#{i}]") if seen[pc] > earned
    end
    scan_admin_act_log_rows(body, add)
  end

  # S5bc review R2-L2: a CRED_COLLECT or USB_OVERRIDE row is written only by the act it names, so each row (and each repeat of a
  # merged `OK xN` row) must be matched by one recorded act in the capture, earlier than the answer that shows it:
  # - CRED_COLLECT: a credited collect answer (a 200 whose `harvested` rows were all credited) at that PC under that account,
  #   with `count: N` equal to the rows it added (`@hv_acts[[:collect, pc, account, N]]`);
  # - USB_OVERRIDE: a 200 `{ "success": true }` POST /inventory answer whose `inv` tag is a remove of a storage or HID device
  #   the PC's policy would have refused, used on an object whose plant PC held an admin session then
  #   (`@hv_acts[[:plant, pc, account, device]]`); a row with no tag, or another tag, earns nothing.
  # A row whose `where` names no PC of the scenario (or two), an unreadable `result` or `detail`, or an account the capture does not
  # show is unearned (fail closed). Each answer counts its own rows (a log answer is a snapshot, so a later one repeats the earlier).
  # Limit: a collect or plant recorded in an earlier capture file is not known, so its row is flagged.
  ADMIN_ACT_EVENTS = %w[CRED_COLLECT USB_OVERRIDE].freeze

  def scan_admin_act_log_rows(body, add)
    used = Hash.new(0)
    Array(body['rows']).each_with_index do |row, i|
      next unless row.is_a?(Hash) && ADMIN_ACT_EVENTS.include?(row['event'])

      pcs = @priv_pcs.select { |_, pc| pc['name'] == row['where'] }.keys
      pc = pcs.size == 1 ? pcs.first : nil
      key = pc ? admin_act_key(row, pc) : nil
      repeats = admin_act_repeats(row['result'])
      ok = !key.nil? && !repeats.nil?
      if ok
        used[key] += repeats
        ok = used[key] <= @hv_acts[key]
      end
      add.call('log_row', "log:#{row['event'].downcase}:#{pc || 'unknown'}", "$.rows[#{i}]") unless ok
    end
  end

  def admin_act_repeats(result)
    return nil unless result.is_a?(String)

    match = result.match(/\AOK(?: x(\d+))?\z/)
    match ? (match[1] ? match[1].to_i : 1) : nil
  end

  def admin_act_key(row, pc)
    account = row['as']
    return nil unless account.is_a?(String)

    account = account.strip.downcase
    if row['event'] == 'CRED_COLLECT'
      count = row['detail'].is_a?(String) ? row['detail'].match(/\Acount: ([1-9]\d*)\z/) : nil
      count ? [:collect, pc, account, count[1].to_i] : nil
    else
      device = row['detail'].is_a?(String) ? row['detail'].match(/\Adevice: (storage|hid)\z/) : nil
      device ? [:plant, pc, account, device[1]] : nil
    end
  end

  # The username of the account the capture holds at the PC now (keyboard step or proved relay), lower case, else nil.
  def admin_act_account(pc)
    id = @hv_relay[pc] || @ops_session_accounts[pc]
    name = id && @priv_npcs[id]&.dig('creds', 'username')
    name.is_a?(String) ? name.strip.downcase : nil
  end

  def note_admin_collect(pc, count)
    account = admin_act_account(pc)
    @hv_acts[[:collect, pc, account, count]] += 1 if account && count.positive?
  end

  # A 200 `{ "success": true }` POST /inventory answer tagged as a remove of a device on an object whose plant PC holds an admin
  # session now (a needsSession grant takes only the keyboard step, as the server's keyboard_or_session_admin? does).
  def note_usb_plant(body, row)
    return note_usb_implant(body, row) if row['method'].to_s.upcase == 'POST' && row['path'].to_s.split('?').first.to_s.end_with?('/network/implant')
    return unless row['method'].to_s.upcase == 'POST' && row['path'].to_s.split('?').first.to_s.end_with?('/inventory')
    return unless row['status'].is_a?(Integer) && row['status'] == 200 && body.is_a?(Hash)

    inv = row['inv']
    # S5bc R2-SCANNER1: an item given back to the tray can be planted again
    @hv_held << inv['itemId'] if inv.is_a?(Hash) && inv['action'] == 'add' && inv['itemId'].is_a?(String)
    # S5bc R4-SCANNER1: every 200 remove of a held device takes it out of the held set, whatever object it names (or none)
    held = inv.is_a?(Hash) && inv['action'] == 'remove' && inv['itemId'].is_a?(String) && body['success'] == true ? @hv_held.delete?(inv['itemId']) : nil
    return unless body.keys == ['success'] && body['success'] == true
    return unless inv.is_a?(Hash) && inv['action'] == 'remove' && inv['itemId'].is_a?(String) && inv['usedOn'].is_a?(String)

    obj = scenario_object(inv['usedOn'])
    item = scenario_item(inv['itemId'])
    return unless obj && item && %w[storage hid].include?(item['usbClass']) && BreakEscape::AccessWork.plant_refused?(@data, obj, item)

    grant = BreakEscape::CaptureModel.session_grant_pc(obj)
    pc = grant.presence || (@priv_pcs.key?(obj['id'].to_s) ? obj['id'].to_s : BreakEscape::CaptureModel.port_pc(obj))
    return unless pc && @priv_pcs.key?(pc)
    # S5bc R2-SCANNER1: the server answers 200 to a remove of an item that is not held and writes no row: only the first
    # plant of a device (since it was last added) can have written one
    return unless held
    return unless grant.present? ? @ops_earned.include?("admin:#{pc}") : harvest_pc_admin?(pc)

    account = admin_act_account(pc)
    @hv_acts[[:plant, pc, account, item['usbClass']]] += 1 if account
  end

  # S5bc R1 (playtest 173): a 200 POST /network/implant answer that names the device it took (`consumedId`) and the PC it was
  # planted at (`foothold.sourceId`) is a plant too, as the server writes the same USB_OVERRIDE row for it. Credited only for a
  # storage or hid device the PC's policy refuses, and only while the KEYBOARD admin step is held at that PC (a relay, a
  # foothold or a technique session never earns it, as the server's keyboard_admin? takes only the keyboard's). An answer
  # that names no held device or no PC (the dropped shape) earns nothing.
  def note_usb_implant(body, row)
    return unless row['status'].is_a?(Integer) && row['status'] == 200 && body.is_a?(Hash) && body['success'] == true
    return unless body['consumedId'].is_a?(String) && body['foothold'].is_a?(Hash) && body['foothold']['sourceId'].is_a?(String)
    return if body['already'] == true # S5bc R2-SCANNER1: the retry answer consumes nothing and writes no row

    held = @hv_held.delete?(body['consumedId']) # R3-SCANNER1, R4-SCANNER1: taken out of the held set at any PC
    pc = body['foothold']['sourceId']
    return unless @priv_pcs.key?(pc)
    return unless held # only a device the capture shows held can have been taken
    # R2-SCANNER2: the keyboard step only (a technique session's admin step answers needs_console and writes no row)
    return unless @ops_earned.include?("admin:#{pc}") && %w[password credential].include?(@priv_kinds[pc]&.first) && @priv_kinds[pc][1] == false && @priv_keyboard[pc]

    item = scenario_item(body['consumedId'])
    return unless item && %w[storage hid].include?(item['usbClass']) && BreakEscape::AccessWork.plant_refused?(@data, @priv_pcs[pc], item)

    account = admin_act_account(pc)
    @hv_acts[[:plant, pc, account, item['usbClass']]] += 1 if account
  end

  def scenario_object(id)
    Array(@data['rooms'].is_a?(Hash) ? @data['rooms'].values : []).each do |room|
      found = Array(room.is_a?(Hash) ? room['objects'] : nil).find { |o| o.is_a?(Hash) && o['id'].to_s == id }
      return found if found
    end
    nil
  end

  # The first hash of the scenario that carries this id and a usbClass (a held or placed device).
  def scenario_item(id)
    found = nil
    walk_hashes(@data, '$') { |hash, _| found ||= hash if hash['id'].to_s == id && hash['usbClass'].is_a?(String) }
    found
  end

  # ---- ops log reader L2a: GET /log_rows (OPS_LOG_ROWS_PLAN.md section 7) --------------------

  LOG_ANSWER_KEYS = %w[rev title rows unchanged success reason].freeze
  LOG_ROW_KEYS = [%w[as detail elapsedMs event id result where], %w[as at detail event id result where]].freeze
  LOG_STORED_ONLY_KEYS = %w[seq serverMs flagged p last by opsLog opsLogSeq opsLogClockAt opsLogOnce opsLogSaves opsLogFired ev eventRows logSources me].freeze

  # The answer with the IDENTITY cell of each typed SIGN_IN row blanked: it may hold what the player typed,
  # which may be a password, and the player is shown their own text (plan section 11). A successful
  # sign-in (`signin_ok`, the only SIGN_IN row whose detail has `method:`) shows an account, so it is judged.
  # A refusal for a known account looks the same as one for typed text in the answer (no detail), so it is exempt.
  def log_rows_without_typed(body)
    return body unless body.is_a?(Hash) && body['rows'].is_a?(Array)

    typed = ->(r) { r.is_a?(Hash) && r['event'] == 'SIGN_IN' && r.key?('as') && !r['detail'].to_s.match?(/(\A|, )method: /) }
    body.merge('rows' => body['rows'].map { |r| typed.call(r) ? r.merge('as' => '-') : r })
  end

  # R4-2: the stored-only keys are the hand list plus every detail key the registry marks `show: false`
  # (the table the server runs, so a later event's hidden key is seen without an edit here).
  def log_stored_only_keys
    @log_stored_only_keys ||= begin
      events = if defined?(BreakEscape::OpsLog) then BreakEscape::OpsLog.events
      elsif defined?(BreakEscape::OpsLogEvents) then BreakEscape::OpsLogEvents::EVENTS
      else {}
      end
      hidden = events.values.flat_map do |event|
        (event[:detail] || {}).select { |_key, rule| rule.is_a?(Hash) && rule[:show] == false }.keys
      end
      LOG_STORED_ONLY_KEYS | hidden.map(&:to_s)
    end
  end

  def log_secrets
    @log_secrets ||= @game && defined?(BreakEscape::OpsLog) ? BreakEscape::OpsLog.compared_secrets(@game).map(&:to_s) : []
  end

  # Authored raw ids that are not also an authored display text, as cell values to refuse.
  def log_raw_ids
    @log_raw_ids ||= begin
      ids = Set.new((@data['rooms'].is_a?(Hash) ? @data['rooms'].keys : []).map(&:to_s))
      ids.merge(@object_by_id.keys)
      each_room_npc { |npc| ids << npc['id'].to_s if npc.is_a?(Hash) }
      names = Set.new
      walk_hashes(@data, '$') do |h, _path|
        %w[name displayName door_sign username].each { |k| names << h[k].to_s if h[k].is_a?(String) }
        ids << h['card_id'].to_s if h['card_id'].is_a?(String)
      end
      ids - names - [''].to_set
    end
  end

  def log_cell_texts(row)
    detail_values = row['detail'].to_s.split(/,\s*/).map { |pair| pair.split(': ', 2).last }
    [row['as'], row['where'], *detail_values].map { |v| v.to_s.strip }
  end

  # The keys of a detail string ("key: value, key: value"), found by looking for a word before a colon or
  # equals sign anywhere in it (R4-1), not by trusting one separator: a change of the server's format
  # does not hide a key.
  def log_detail_keys(row)
    row['detail'].to_s.scan(/\b([A-Za-z][A-Za-z0-9_]*)\s*[:=]/).flatten.uniq
  end

  def log_secret_in?(text)
    log_secrets.any? { |secret| text == secret || (secret.length >= MIN_SUBSTRING_PASSWORD && text.include?(secret)) }
  end

  def scan_log_rows(body, ctx, add)
    return unless ctx[:log_rows] && body.is_a?(Hash)

    (body.keys - LOG_ANSWER_KEYS).each { |k| add.call('log_row', "log:answer_key:#{k}", safe_path("$.#{k}")) }
    walk_hashes(body, '$') do |hash, path|
      (hash.keys & log_stored_only_keys).each { |k| add.call('log_row', "log:stored_key:#{k}", safe_path("#{path}.#{k}")) }
    end
    texts = [body['title']]
    Array(body['rows']).each_with_index do |row, i|
      next add.call('log_row', 'log:row_shape', "$.rows[#{i}]") unless row.is_a?(Hash)

      keys = row.keys.map(&:to_s)
      keys -= ['own'] if row['own'] == true # a markOwnRows source's mark on the player's own sign-in row
      add.call('log_row', 'log:row_keys', "$.rows[#{i}]") unless LOG_ROW_KEYS.include?(keys.sort)
      cells = %w[event result].map { |k| row[k] } + log_cell_texts(row)
      texts.concat(cells)
      texts << row['detail'] # whole, so a secret holding ", " is not cut in two before the compare
      log_detail_keys(row).each { |k| add.call('log_row', "log:stored_key:#{k}", "$.rows[#{i}].detail") if log_stored_only_keys.include?(k) }
      log_cell_texts(row).each { |t| add.call('log_row', "log:raw_id:#{t}", "$.rows[#{i}]") if log_raw_ids.include?(t) }
    end
    texts.each { |t| add.call('log_row', 'log:secret', '$.rows') if t.is_a?(String) && log_secret_in?(t.strip) }
  end

  # A Wi-Fi SSID or key in any response is a leak, with no route exemption: unlike a network
  # name, neither is ever legitimately served (5.3).
  def scan_wifi_secrets(body, add)
    return if @wifi_secrets.empty?

    each_string(body) do |str, json_path|
      @wifi_secrets.each do |secret, owners|
        next unless str.strip == secret || str.include?(secret)

        owners.each { |owner| add.call('wifi_secret', owner, safe_path(json_path)) }
      end
    end
  end

  def network_match?(str, secret)
    s = str.strip
    s == secret || (secret.length >= MIN_SUBSTRING_NETWORK && s.include?(secret))
  end

  def collect_locked_marks(node, marked)
    case node
    when Array then node.each { |v| collect_locked_marks(v, marked) }
    when Hash
      marked << node['id'].to_s if node['id'] && node['locked'] == true
      node.each_value { |v| collect_locked_marks(v, marked) }
    end
  end

  # A name must match a whole string; a text may sit inside a longer one.
  def content_match?(str, strings)
    s = str.strip
    strings.any? { |secret| s == secret || (secret.length >= 20 && s.include?(secret)) }
  end

  # ---- hash records and the cracker (S7) ----------------------------------------------------------

  CRACK_NEVER_KEYS = %w[crack passwordPattern passwordDifficulty earnedFacts crackRuns crackStarted crackedAccounts].freeze
  CRACK_CREDENTIAL_KEYS = %w[kind account token source proof].freeze
  CRACK_ROW_KEYS = %w[id kind source account label token salted status readyInSeconds gainedAt forThisPc accepted heldItem].freeze
  CRACK_ROW_STATUSES = %w[ready running infeasible cracked].freeze
  CRACK_ACCOUNT_KEYS = %w[npcId username displayName].freeze
  CRACK_ENTRY_KEYS = %w[id kind source account label password gainedAt forThisPc accepted].freeze
  CRACK_TOKEN = /\A(?:[A-HJ-NP-Z2-9]{4}-){5}[A-HJ-NP-Z2-9]{4}\z/.freeze
  CRACK_REFUSALS = { 'bad_request' => 400, 'not_found' => 404, 'no_recipe' => 422, 'fact_not_held' => 422 }.freeze
  CRACK_MAX_WAIT = 600
  # The two one-key answers of the app's own handlers that can reach POST /crack: a Pundit refusal and a CSRF failure.
  CRACK_APP_ERRORS = { 'Not authorized' => 403, 'invalid_authenticity_token' => 422 }.freeze

  CRACK_GRANTING_CLASSES = %w[common guessable reused].freeze
  CRACK_WAIT_SLACK_S = 2 # row `t` is the arrival of the answer (H3)

  # Hash records of the scenario (with the class and grade the server resolves for each), and each NPC's own password.
  # Read once.
  def collect_crack
    @crack_hash_accounts = Set.new
    @crack_hash_ids = Set.new
    @crack_records = []
    BreakEscape::CredentialModel.registry(@data).each do |id, entry|
      next unless entry['kind'] == 'hash'

      @crack_hash_ids << id.to_s
      @crack_hash_accounts << entry['account'] if entry['account'].is_a?(String)
      npc = BreakEscape::CredentialModel.account_npc(@data, entry['account'])
      @crack_records << { id: id.to_s, entry: entry, account: entry['account'], npc: npc, klass: crack_record_class(entry, npc),
                          resolved: npc ? BreakEscape::CrackDifficulty.resolve(entry, npc) : nil }
    end
    @crack_npc_password = {}
    @passwords.each { |password, owners| owners.each { |id| @crack_npc_password[id] = password } }
    waits = @crack_records.filter_map { |r| r[:resolved] && r[:resolved][:salted] ? r[:resolved][:crack_seconds] : nil }
    @crack_max_wait = [waits.max || 0, CRACK_MAX_WAIT].min
    facts = @crack_records.select { |r| r[:klass] == 'guessable' }.map { |r| Array(r[:entry].dig('crack', 'facts')).length }
    @crack_max_facts = [facts.max || 0, 4].min
  end

  GAME_METHODS_CRACK = %i[credential_proof_holds? earned_fact_ids crack_token password_held_for? player_state].freeze
  GAME_METHODS_FACTS = %i[earned_fact_ids].freeze

  # R2-L5: given a game, the proof, fact, token and held-partner checks need these public methods. A game that lacks one is an
  # error (the CLI stops and prints no clean result), never a check that quietly passes everything. Only the checks the
  # scenario can reach are required: hash records need the crack set, award facts the fact set.
  def require_game_methods
    return unless @game

    require_harvest_game_methods # S5b, S5c

    needed = []
    needed |= GAME_METHODS_CRACK unless @crack_records.empty?
    needed |= GAME_METHODS_FACTS unless @fact_entries.empty?
    missing = needed.reject { |m| @game.respond_to?(m) }
    raise ArgumentError, "the game given to the leak scanner lacks #{missing.join(', ')}: a check would be skipped" unless missing.empty?
  end

  # OpsCracking#crack_class: crack.password, else the NPC's habits.password, for an NPC with a password and a grade that
  # resolves; nil otherwise.
  def crack_record_class(entry, npc)
    return nil unless entry.is_a?(Hash) && npc.is_a?(Hash)
    return nil unless BreakEscape::CredentialModel.present_string?(npc.dig('creds', 'password'))
    return nil unless BreakEscape::CrackDifficulty.resolve(entry, npc)

    crack = entry['crack']
    written = crack.is_a?(Hash) ? crack['password'] : nil
    habits = npc['habits']
    klass = written || (habits.is_a?(Hash) ? habits['password'] : nil)
    %w[strong guessable reused common].include?(klass) ? klass : nil
  end

  # Earned set: a 200 POST /crack answer of the exact cracked shape names accounts (all or none), and only if the
  # server could have given it (see crack_grant). A well formed 200 running answer is one credit for a later salted grant.
  def note_crack_earned(body, ctx, row)
    @crack_last_grant = nil
    return unless ctx[:crack] && row['status'].is_a?(Integer) && row['status'] == 200 && body.is_a?(Hash) && crack_answer_shape_ok?(body, row)

    return note_crack_earned_tagged(body, row) if @tags_on

    case body['status']
    when 'running'
      @crack_running_credits += 1
      @crack_running_seen = true
    when 'nomatch' then @crack_runs_seen = true if body['runs'] == 1
    when 'infeasible' then @crack_infeasible_seen = true
    end
    @crack_last_grant = crack_cracked_accounts(body, row)
    @crack_earned.merge(@crack_last_grant) if @crack_last_grant
  end

  # H1 to H4 (hardening U2): the same bookkeeping per hash id, the id being the row's `hash` tag. A row with no usable tag
  # earns nothing and changes no record's state. A `nomatch` or `cracked` row ends the id's current run.
  def crack_state(id)
    @crack_by_id[id] ||= { credits: 0, running_seen: false, runs_seen: false, infeasible_seen: false, run_start: nil }
  end

  def note_crack_earned_tagged(body, row)
    id = crack_row_tag(row)
    return unless id

    state = crack_state(id)
    case body['status']
    when 'running'
      state[:credits] += 1
      state[:running_seen] = true
      state[:run_start] ||= { t: capture_time(row), ready: body['readyInSeconds'] }
    when 'nomatch'
      state[:runs_seen] = true if body['runs'] == 1
      state[:run_start] = nil
    when 'infeasible' then state[:infeasible_seen] = true
    when 'cracked'
      @crack_last_grant = crack_cracked_accounts(body, row)
      @crack_earned.merge(@crack_last_grant) if @crack_last_grant
      state[:run_start] = nil
    end
  end

  # A per-record flag: the tagged id's in a tagged run, the run-wide one otherwise.
  def crack_flag(id, key)
    return !!(@crack_by_id[id] && @crack_by_id[id][key]) if @tags_on

    instance_variable_get({ running_seen: :@crack_running_seen, runs_seen: :@crack_runs_seen, infeasible_seen: :@crack_infeasible_seen }.fetch(key))
  end

  # The accounts a cracked answer grants, or nil unless the whole answer is well formed and the server could have given it.
  def crack_cracked_accounts(body, row)
    return nil unless body['status'] == 'cracked' && body.key?('accountId')

    account = body['accountId']
    accounts = body['credentialIds'].map { |cid| cid.delete_suffix('.cracked') }
    return nil unless accounts.include?(account) && accounts.uniq.length == accounts.length

    crack_grant(account, accounts, row) ? accounts : nil
  end

  # OpsCracking#run_crack! and #crack_grant!: a record of the named account that is held, has a class that can be cracked
  # (never strong), has its recipe met as far as the game shows (all the facts of a guessable record earned; a reused
  # record's equal-password account already held), and either is unsalted (a direct hit grants at once) or follows a
  # running answer (a salted hit is granted only by a post after a stored run). More than one account is a batch: only an
  # unsalted direct hit batches, only to accounts with an equal password and a held unsalted record of their own.
  def crack_grant(account, accounts, row)
    candidates = crack_held_records(account).select { |r| crack_recipe_met?(r) }
    if @tags_on
      # H1: the tagged record, which must be one of this account's own
      tag = crack_row_tag(row)
      candidates = candidates.select { |r| r[:id] == tag }
    end
    return false if candidates.empty?

    if accounts.length > 1
      password = @crack_npc_password[account]
      return false unless candidates.any? { |r| !r[:resolved][:salted] }

      return (accounts - [account]).all? do |other|
        @crack_npc_password[other] == password && crack_held_records(other).any? { |r| !r[:resolved][:salted] }
      end
    end
    return true if candidates.any? { |r| !r[:resolved][:salted] }
    return crack_grant_tagged_salted(candidates.first, row) if @tags_on
    return false if @crack_running_credits < 1

    @crack_running_credits -= 1
    true
  end

  # H2, H3: a salted grant spends its own record's credit, and only once the current run's wait is over (row `t` is the answer's
  # arrival, so a 2 second tolerance). No current run, an unreadable time or an unreadable wait earns nothing.
  def crack_grant_tagged_salted(record, row)
    state = @crack_by_id[record[:id]]
    return false unless state && state[:credits] >= 1 && state[:run_start]

    start = state[:run_start]
    now = capture_time(row)
    return false unless now && start[:t] && start[:ready].is_a?(Integer) && now >= start[:t] + start[:ready] - CRACK_WAIT_SLACK_S

    state[:credits] -= 1
    true
  end

  def crack_held_records(npc_id)
    return [] unless @crack_npc_password[npc_id]

    @crack_records.select do |r|
      r[:account] == npc_id && r[:resolved] && crack_record_held?(r)
    end
  end

  def crack_record_held?(record)
    return true unless @game

    @game.credential_proof_holds?(record[:id], record[:entry])
  end

  def crack_recipe_met?(record)
    return false unless CRACK_GRANTING_CLASSES.include?(record[:klass])

    case record[:klass]
    when 'guessable'
      return true unless @game

      (Array(record[:entry].dig('crack', 'facts')).map(&:to_s) - Array(@game.earned_fact_ids).map(&:to_s)).empty?
    when 'reused'
      password = @crack_npc_password[record[:account]]
      @crack_npc_password.any? do |other, pw|
        other != record[:account] && pw == password && (@crack_earned.include?(other) || crack_held_elsewhere?(other))
      end
    else true
    end
  end

  # The game holds this account's password by a route other than a crack (a capture, a registry password entry).
  def crack_held_elsewhere?(npc_id)
    return false unless @game

    state = @game.player_state
    cracked = state.is_a?(Hash) ? Array(state['crackedAccounts']) : []
    @game.password_held_for?(npc_id) && !cracked.include?(npc_id)
  end

  # The exact keys and value ranges of each 200 answer of POST /crack.
  def crack_answer_shape_ok?(body, row)
    return false unless body['success'] == true

    tag = @tags_on ? crack_row_tag(row) : nil
    tagged = tag && @crack_records.find { |r| r[:id] == tag }

    keys = body.keys.sort
    int = ->(v, range) { v.is_a?(Integer) && range.cover?(v) }
    case body['status']
    when 'cracked'
      return keys == %w[status success] unless body.key?('accountId') || body.key?('credentialIds')

      # `why` (the kind of password that fell) may ride only on this answer, and only as one of three words
      return false if body.key?('why') && !%w[common guessable reused].include?(body['why'])

      (keys - %w[why]) == %w[accountId credentialIds status success] && body['accountId'].is_a?(String) && !body['accountId'].empty? &&
        body['credentialIds'].is_a?(Array) && body['credentialIds'].length.between?(1, 64) &&
        body['credentialIds'].all? { |c| c.is_a?(String) && c.end_with?('.cracked') && c.length > '.cracked'.length }
    when 'running'
      max = tagged ? (crack_waiting_record?(tagged) && crack_record_held?(tagged) ? [tagged[:resolved][:crack_seconds], CRACK_MAX_WAIT].min : -1) : crack_held_max_wait
      keys == %w[readyInSeconds status success] && int.call(body['readyInSeconds'], 0..max)
    when 'nomatch'
      keys == %w[status success] ||
        (keys == %w[runs status success] && body['runs'] == 1 && (@tags_on ? crack_tagged_strong?(tagged) : crack_held_class?('strong')))
    when 'infeasible'
      keys == %w[runs status success] && body['runs'] == 2 &&
        (@tags_on ? crack_tagged_strong?(tagged) && crack_flag(tag, :runs_seen) : crack_held_class?('strong') && @crack_runs_seen)
    when 'needMoreFacts' then keys == %w[missingCount status success] && int.call(body['missingCount'], 1..crack_held_max_facts)
    else false
    end
  end

  # R2-L3: the server answers `running` only for a held salted record of a crackable class, `needMoreFacts` only for a held
  # guessable one and `runs` only for a held strong one. Without a game every record counts as held.
  def crack_waiting_record?(record)
    record[:resolved] && record[:resolved][:salted] && CRACK_GRANTING_CLASSES.include?(record[:klass])
  end

  def crack_held_max_wait
    waits = @crack_records.select { |r| crack_waiting_record?(r) && crack_record_held?(r) }.map { |r| r[:resolved][:crack_seconds] }
    [waits.compact.max || 0, CRACK_MAX_WAIT].min
  end

  def crack_held_max_facts
    facts = @crack_records.select { |r| r[:resolved] && r[:klass] == 'guessable' && crack_record_held?(r) }
                          .map { |r| Array(r[:entry].dig('crack', 'facts')).length }
    [facts.max || 0, 4].min
  end

  # Tagged runs: the tagged record itself is a held strong one (no tag, or an unknown id, is not).
  def crack_tagged_strong?(record)
    !record.nil? && !record[:resolved].nil? && record[:klass] == 'strong' && crack_record_held?(record)
  end

  def crack_held_class?(klass)
    @crack_records.any? { |r| r[:resolved] && r[:klass] == klass && crack_record_held?(r) }
  end

  def crack_refusal_shape_ok?(body, http)
    body['success'] == false && body.keys.sort == %w[reason success] && CRACK_REFUSALS[body['reason']] == http
  end

  # { JSON path => npc id } for the `password` of each cracked keyring entry that passes the full check, so
  # scan_passwords can let that NPC's own value through there, and only there.
  def crack_password_paths(body)
    entries = keyring_entries_in(body)
    return {} if entries.nil?

    paths = {}
    entries.each_with_index do |entry, i|
      npc_id = crack_entry_account(entry)
      paths["$.entries[#{i}].password"] = npc_id if npc_id
    end
    paths
  end

  # The account of a well formed, earned cracked entry (the server's row, its own password), else nil.
  def crack_entry_account(entry)
    return nil unless entry.is_a?(Hash) && entry['source'] == 'cracked'
    return nil unless (entry.keys - CRACK_ENTRY_KEYS).empty? && entry['kind'] == 'password'

    id = entry['id']
    return nil unless id.is_a?(String) && id.end_with?('.cracked')

    npc_id = id.delete_suffix('.cracked')
    return nil unless @crack_earned.include?(npc_id) && entry['label'] == 'Cracked' && crack_scope_keys_ok?(entry)
    return nil unless entry['account'] == crack_account_block(BreakEscape::CredentialModel.account_npc(@data, npc_id))

    password = entry['password']
    password.is_a?(String) && password == @crack_npc_password[npc_id] ? npc_id : nil
  end

  def scan_crack(body, ctx, row, add)
    scan_crack_keys(body, ctx, add)
    scan_crack_answer(body, ctx, row, add)
    scan_crack_rows(body, ctx, add)
    scan_crack_entries(body, ctx, add)
  end

  def scan_crack_keys(body, ctx, add)
    each_key_path(body) do |key, json_path|
      add.call('crack_key', "crack:key:#{key}", safe_path(json_path)) if CRACK_NEVER_KEYS.include?(key.to_s)
    end
    recipe_route = ctx[:keyring] || ctx[:crack] || ctx[:crack_keyring_route]
    walk_hashes(body, '$') do |hash, json_path|
      add.call('crack_key', 'crack:key:difficulty', safe_path("#{json_path}.difficulty")) if hash.key?('difficulty') && !crack_lock_difficulty?(hash, recipe_route)
      credential_shaped = hash['kind'].is_a?(String) || hash['account'].is_a?(Hash) || hash.key?('proof')
      add.call('crack_key', 'crack:key:facts', safe_path("#{json_path}.facts")) if hash.key?('facts') && (credential_shaped || recipe_route)
      add.call('crack_key', 'crack:key:crackFacts', safe_path("#{json_path}.crackFacts")) if hash.key?('crackFacts') && !crack_facts_ok?(body, hash, json_path, ctx)
    end
  end

  # The one public use of `difficulty`: a door or object lock, told by a string lockType and none of a credential's keys,
  # and never on the keyring or crack routes (every shipped lock with a difficulty has a string lockType).
  def crack_lock_difficulty?(hash, recipe_route)
    !recipe_route && hash['lockType'].is_a?(String) && (hash.keys & CRACK_CREDENTIAL_KEYS).empty?
  end

  # crackFacts: the top-level list of a keyring answer that lists a hash row; known fact ids, bare, no repeats,
  # and (given the game) earned.
  def crack_facts_ok?(body, hash, json_path, ctx)
    return false unless ctx[:crack_keyring] && json_path == '$' && hash.equal?(body)

    entries = keyring_entries_in(body)
    list = hash['crackFacts']
    return false unless entries && entries.any? { |e| e.is_a?(Hash) && e['kind'] == 'hash' }
    return false unless list.is_a?(Array) && list.all? { |f| f.is_a?(String) } && list.uniq.length == list.length

    known = @data.dig('social', 'intelFacts')
    return false unless known.is_a?(Hash) && list.all? { |f| !f.start_with?('se_intel_') && known.key?(f) }
    return true unless @game

    (list - Array(@game.earned_fact_ids)).empty?
  end

  # Every JSON object answered by POST /crack is judged: the shape of its 200 status, one of the route's four refusals, or
  # one of the two exact one-key errors the app's own handlers give (Pundit 403, CSRF 422). A body that is not JSON
  # (an HTML error page, kept as bodyText) on a non-200 stays out.
  def scan_crack_answer(body, ctx, row, add)
    return unless ctx[:crack]

    http = row['status']
    return add.call('crack_answer', 'crack:answer', '$') unless http.is_a?(Integer)
    return if http != 200 && body.is_a?(String)

    ok = body.is_a?(Hash) && (http == 200 ? crack_answer_shape_ok?(body, row) : crack_refusal_shape_ok?(body, http) || crack_app_error_ok?(body, http))
    add.call('crack_answer', 'crack:answer', '$') unless ok
    # R2-L2: a well formed cracked answer for an account the server must not grant is a finding by itself
    return unless ok && http == 200 && body['status'] == 'cracked' && body.key?('accountId') && @crack_last_grant.nil?

    add.call('crack_unearned', "crack:answer:#{body['accountId']}", '$')
  end

  def crack_app_error_ok?(body, http)
    body.keys == ['error'] && CRACK_APP_ERRORS[body['error']] == http
  end

  def scan_crack_rows(body, ctx, add)
    elements = {}
    entries = ctx[:crack_keyring] ? keyring_entries_in(body) : nil
    entries&.each_with_index { |e, i| elements["$.entries[#{i}]"] = e }
    walk_hashes(body, '$') do |hash, json_path|
      next unless hash['kind'] == 'hash'

      %w[password routes connectsTo].each do |key|
        add.call('crack_row', "crack:row:#{key}", safe_path("#{json_path}.#{key}")) if hash.key?(key)
      end
      add.call('crack_row', 'crack:row', safe_path(json_path)) unless elements[json_path].equal?(hash) && crack_row_ok?(hash)
    end
    scan_crack_waits(body, ctx, add)
  end

  # A hash row is the server's row (OpsCracking#hash_keyring_entry): the registry record's own values, nothing free.
  def crack_row_ok?(row)
    return false unless (row.keys - CRACK_ROW_KEYS).empty? && row['source'] == 'registry' && row['id'].is_a?(String)

    record = @crack_records.find { |r| r[:id] == row['id'] }
    return false unless record && record[:resolved] && CRACK_ROW_STATUSES.include?(row['status'])
    return false unless row['label'] == crack_record_label(record[:entry]) && row['kind'] == 'hash'
    return false unless row['account'] == crack_account_block(record[:npc]) && row['salted'] == record[:resolved][:salted]
    return false unless crack_token_ok?(row['token'], record) && crack_scope_keys_ok?(row)
    return false if row.key?('heldItem') && !crack_held_item_ok?(row['heldItem'], record[:entry])
    return false if row['status'] == 'cracked' && !crack_account_granted?(record[:account])
    return false if row['status'] == 'infeasible' && !(record[:klass] == 'strong' && crack_flag(record[:id], :infeasible_seen))

    wait = row['readyInSeconds']
    return !row.key?('readyInSeconds') unless row['status'] == 'running'

    # R2-L4: running only for a salted record of a crackable class, within its own wait, after a running answer
    crack_waiting_record?(record) && crack_flag(record[:id], :running_seen) && wait.is_a?(Integer) && wait.between?(0, [record[:resolved][:crack_seconds], CRACK_MAX_WAIT].min)
  end

  # R1-A1: heldItem names the file the record's held proof needs, and the capture shows the player holding it.
  def crack_held_item_ok?(item, entry)
    BreakEscape::CredentialModel.proof_kind(entry['proof']) == 'held' && item.is_a?(String) &&
      item == entry.dig('proof', 'held') && @mfa_taken.include?(item)
  end

  # The token shape; given a game that can say it, the token it would show for this record (Game#crack_token is pure).
  def crack_token_ok?(token, record)
    return false unless token.is_a?(String) && token.match?(CRACK_TOKEN)
    return true unless @game

    token == @game.crack_token(record[:id], record[:entry], record[:npc])
  end

  # gainedAt, forThisPc and accepted, when present: an Integer and two booleans.
  def crack_scope_keys_ok?(hash)
    (!hash.key?('gainedAt') || hash['gainedAt'].is_a?(Integer)) &&
      %w[forThisPc accepted].all? { |k| !hash.key?(k) || [true, false].include?(hash[k]) }
  end

  # OpsCracking credential_label: the record's own label, else its held item's name, else empty.
  def crack_record_label(entry)
    return entry['label'] if BreakEscape::CredentialModel.present_string?(entry['label'])

    definition = BreakEscape::CredentialModel.item_definition(@data, entry.dig('proof', 'held'))
    definition.is_a?(Hash) && BreakEscape::CredentialModel.present_string?(definition['name']) ? definition['name'] : ''
  end

  # CredentialKeyring#account_block.
  def crack_account_block(npc)
    return nil unless npc.is_a?(Hash)

    { 'npcId' => npc['id'], 'username' => npc.dig('creds', 'username'), 'displayName' => npc['displayName'] || npc['id'] }
  end

  # A row may say cracked only for an account a cracked answer granted in this scan, or one the game holds by another route.
  def crack_account_granted?(npc_id)
    @crack_earned.include?(npc_id) || crack_held_elsewhere?(npc_id)
  end

  def crack_wait_ok?(id, seconds)
    record = @crack_records.find { |r| r[:id] == id }
    !record.nil? && crack_waiting_record?(record) && crack_record_held?(record) && crack_flag(record[:id], :running_seen) &&
      seconds.between?(0, [record[:resolved][:crack_seconds], CRACK_MAX_WAIT].min)
  end

  # The keyring `unchanged` answer's readyInSeconds map: whole seconds for registry hash ids only.
  def scan_crack_waits(body, ctx, add)
    return unless ctx[:crack_keyring_route] && body.is_a?(Hash) && body.key?('readyInSeconds')

    waits = body['readyInSeconds']
    # The server sends the map only on its `unchanged` answer (no entries), and only for rows it lists: proof holds.
    ok = ctx[:crack_keyring] && body['unchanged'] == true && !body.key?('entries') && waits.is_a?(Hash) && waits.all? do |id, v|
      @crack_hash_ids.include?(id.to_s) && v.is_a?(Integer) && crack_wait_ok?(id.to_s, v)
    end
    add.call('crack_row', 'crack:row:readyInSeconds', '$.readyInSeconds') unless ok
  end

  # A `source: "cracked"` hash anywhere: only an earned, well formed entry of a GET /keyring answer passes.
  def scan_crack_entries(body, ctx, add)
    entries = ctx[:crack_keyring] ? keyring_entries_in(body) : nil
    walk_hashes(body, '$') do |hash, json_path|
      next unless hash['source'] == 'cracked'

      listed = entries&.each_with_index&.any? { |e, i| e.equal?(hash) && json_path == "$.entries[#{i}]" }
      next if listed && crack_entry_account(hash)

      add.call('crack_unearned', "crack:entry:#{hash['id'].is_a?(String) ? hash['id'] : '?'}", safe_path(json_path))
    end
  end


  # ---- award facts (S7 review R2-L1) ---------------------------------------------------------------

  # The facts an item (revealsFacts) or a flag reward (grant_fact) awards are withheld from the bootstrap until earned
  # (EarnedFacts#withhold_unearned_facts!) and sent with the answer that earns them: the inventory answer's top-level
  # `facts`, a grant_fact reward's `entry`, a give_item reward's `facts`. A reload then holds the entry in the bootstrap's
  # social.intelFacts. Feed facts keep their own rules (scan_feed) and are left out here, so nothing is reported twice.
  # Given a game, a fact it has not earned is a finding wherever its entry, label or text sits; without one the scanner
  # cannot tell earned from unearned, so only the place, the shape and the order are judged.
  def collect_facts
    @fact_entries = {} # id => { entry: the server's entry (notes stripped), text:, label: }
    @fact_item_ids = Set.new
    @fact_grant_ids = Set.new
    @fact_start_ids = Set.new
    @fact_reward_labels = Hash.new { |h, k| h[k] = Set.new } # fact id => the authored `label` of its grant_fact rewards (room data ships them)
    facts = @data.dig('social', 'intelFacts')
    return unless facts.is_a?(Hash)

    grant = lambda do |r|
      next unless r.is_a?(Hash) && r['type'] == 'grant_fact' && r['fact'].is_a?(String)

      @fact_grant_ids << r['fact']
      @fact_reward_labels[r['fact']] << r['label'] if r['label'].is_a?(String)
    end
    walk = lambda do |node, key|
      case node
      when Hash
        # the hash form of flagRewards, { "<flag>": { type: grant_fact, ... } }, as EarnedFacts reads it
        node.each_value { |r| grant.call(r) } if key == 'flagRewards'
        node.each { |k, v| walk.call(v, k) }
      when Array
        node.each { |f| @fact_item_ids << f if key == 'revealsFacts' && f.is_a?(String) && !f.empty? }
        node.each { |r| grant.call(r) } if key == 'flagRewards'
        node.each { |v| walk.call(v, key) }
      end
    end
    walk.call(@data.except('social'), nil)
    Array(@data['startItemsInInventory']).each do |item|
      next unless item.is_a?(Hash)

      data = item['scenarioData'].is_a?(Hash) ? item['scenarioData'] : item
      Array(data['revealsFacts']).grep(String).each { |f| @fact_start_ids << f }
    end
    feed = Set.new(BreakEscape::AccessWork.feed_facts(@data)) | @feed_fact_ids
    (@fact_item_ids | @fact_grant_ids).each do |id|
      next if feed.include?(id) || !facts[id].is_a?(Hash)

      entry = Marshal.load(Marshal.dump(facts[id]))
      BreakEscape::AuthorNotes.strip_notes!(entry, BreakEscape::ScenarioSchema.at('#/definitions/socialIntelFact'))
      @fact_entries[id] = { entry: entry, text: entry['text'], label: entry['label'] }
    end
    @fact_start_ids &= @fact_entries.keys.to_set
  end

  # { json path of an entry the server sends in this answer => fact id } for the three places that carry one, and the
  # bootstrap's own, each only for the exact entry the scenario holds and only on a 200 answer.
  def fact_places(body, ctx, row)
    places = {}
    return places unless body.is_a?(Hash) && row['status'].is_a?(Integer) && row['status'] == 200

    route = ctx[:route]
    if route.start_with?('POST ') && route.end_with?('/inventory') && body['facts'].is_a?(Hash)
      body['facts'].each { |id, e| places["$.facts.#{id}"] = [id, :item] if fact_entry_ok?(id, e, @fact_item_ids) }
    end
    if route.start_with?('POST ') && (route.end_with?('/flags') || route.end_with?('/unlock')) && body['rewards'].is_a?(Array)
      body['rewards'].each_with_index do |r, i|
        next unless r.is_a?(Hash)

        id = r['fact']
        places["$.rewards[#{i}].entry"] = [id, :grant] if r['type'] == 'grant_fact' && id.is_a?(String) && fact_entry_ok?(id, r['entry'], @fact_grant_ids)
        next unless r['type'] == 'give_item' && r['facts'].is_a?(Hash)

        r['facts'].each { |fid, e| places["$.rewards[#{i}].facts.#{fid}"] = [fid, :item] if fact_entry_ok?(fid, e, @fact_item_ids) }
      end
    end
    if ctx[:scenario] && body.dig('social', 'intelFacts').is_a?(Hash)
      body['social']['intelFacts'].each do |id, e|
        places["$.social.intelFacts.#{id}"] = [id, :bootstrap] if @fact_granted.include?(id) && fact_entry_ok?(id, e, @fact_entries.keys)
      end
    end
    places
  end

  # The room data ships a flag reward's own authored label (`...flagRewards[i].label`); when it reads the same as the fact's
  # label it is that authored string, not the withheld entry. Only the label, only at that key, only the reward's own text,
  # and only when that label does not hold the fact's text (a label with the text inside a longer sentence is a finding).
  def fact_reward_label_place?(id, str, json_path)
    text = @fact_entries[id][:text]
    json_path.match?(/\.flagRewards\[\d+\]\.label\z/) && @fact_reward_labels[id].include?(str) &&
      !(text.is_a?(String) && !text.empty? && str.include?(text))
  end

  def fact_entry_ok?(id, entry, sources)
    known = @fact_entries[id]
    id.is_a?(String) && known && sources.include?(id) && fact_earned_by_game?(id) && entry == known[:entry]
  end

  def fact_earned_by_game?(id)
    @fact_game_earned.nil? || @fact_game_earned.include?(id)
  end

  def scan_facts(body, ctx, row, add)
    return if @fact_entries.empty?

    places = fact_places(body, ctx, row)
    granted_now = places.values.reject { |_id, kind| kind == :bootstrap }.map(&:first).to_set
    walk_hashes(body, '$') do |hash, json_path|
      hash.each do |k, v|
        next unless @fact_entries.key?(k) && v.is_a?(Hash) && (v.key?('label') || v.key?('text'))

        path = "#{json_path}.#{k}"
        add.call('fact_unearned', "fact:#{k}", safe_path(path)) unless places.key?(path)
      end
    end
    each_string(body) do |str, json_path, _owner|
      next if places.keys.any? { |p| json_path == p || json_path.start_with?("#{p}.") || json_path.start_with?("#{p}[") }

      @fact_entries.each do |id, f|
        hit = (f[:text].is_a?(String) && content_match?(str, [f[:text]])) ||
              (f[:label].is_a?(String) && !f[:label].empty? && str.strip == f[:label] && !@public_strings.include?(f[:label]))
        next unless hit
        next if fact_reward_label_place?(id, str, json_path)
        next if fact_earned_by_game?(id) && (@fact_granted.include?(id) || granted_now.include?(id))

        add.call('fact_unearned', "fact:#{id}", safe_path(json_path))
      end
    end
    @fact_granted.merge(granted_now)
  end

  def safe_path(json_path)
    redact(json_path)
  end

  # ---- multi-factor sign-in, S8a (feature A22, unit 23) -------------------------------------------------------------
  #
  # Every rule here is structural and fails closed: a value is allowed only in the exact answer the server gives for a
  # thing the run earned, and where the proof is missing, ambiguous or malformed the value is a finding.
  #
  # mfa_secret
  #   - the keys approvesPrompts, promptPatience, mfaPending, mfaAccounts, mfaPrompts anywhere, and `mfa` inside a `creds`
  #     object;
  #   - a `code` key (only in a scenario that authors a code device; one whose value is not six digits, however spaced, is an
  #     authored field and not a code, except at the root of an mfa/device answer) anywhere but the root of a 200 GET mfa/device?item_id= answer whose item the run took
  #     (a 200 POST /inventory add answer tagged with that item id, or a start item, and not removed since), whose keys are exactly deviceId, displayName,
  #     npcId, code, secondsLeft and used, whose deviceId is the item asked for, whose npcId is that device's authored owner,
  #     whose code is six digits and whose secondsLeft is 1 to 60;
  #   - a `numbers` key (only where a policy asks for number matching) anywhere but an entry of the `requests` list of a 200 GET mfa/phone?npc_id= answer whose phone
  #     (type phone_friendface, authored owner = that npc_id) the run took, for a PC where an earlier `mfaRequired` answer
  #     opened a step for that owner, with exactly three different whole numbers 10 to 99 (only for number matching), and
  #     an entry whose other keys are exactly pcId, host, username and n, each matching the scenario;
  #   - a `number` key (the one right number) in a hash of a sign-in or mfa answer or one that holds `mfaRequired` or `mfa`,
  #     except the root of the 200 POST login answer { success: false, mfaRequired: true, mfa: 'push_number_match', pcId,
  #     npcId, number } for a PC and account the scenario makes a number-matching step;
  #   - an `mfaRequired` answer of any other shape or route, or for a PC and account that owe no such step.
  # mfa_session
  #   - a session answer (POST login success, a pass answer of POST mfa/verify, mfa/prompt or mfa/approve, a session in the
  #     bootstrap `sessions`) for an account at a PC that asks it for a second step, when the step was not passed in the run:
  #     a pass answer needs one open step for that account (named by an earlier `mfaRequired` answer, narrowed by the answer's
  #     host label), the route that matches its kind (verify for a code, prompt with approvedBy owner for push, approve
  #     with approvedBy player and a taken phone for push and number matching) and a status of 200. A login success needs
  #     the PC to be named (the row's `pc` tag, or in an untagged capture the answer's host label or a `--signin` name) or every PC that could be it to be free of a
  #     step; an unnamed answer that could be at a PC that owes a step is a finding. The way in is exempt only when the
  #     answer says it was a claim, a token or an assist invite (relay) the scenario's registry holds for that account at a PC the
  #     answer could be about (a technique session only in the bootstrap `sessions`; `relay: true` alone, a saved connection
  #     and a technique answer on a sign-in are not exempt); an account with creds.mfa false is exempt. An account's own locked
  #     session is unlocked with no step (as the server does) once per lock, after a pass answer earned that session and a 200
  #     lock_session answer locked it. Every successful sign-in answer, a logout and an `endedPcIds` entry take the earned
  #     session back. In a tagged capture the sign-in row's `pc` tag places it (and a sign-out or lock row's tag
  #     names the PC it ends; a tag the answer's `pcId` contradicts is an `ops_tag` finding). A sign-in answer an UNTAGGED capture
  #     cannot place at a PC is named like the privilege rules' ones (`--untagged` only): `--signin <account>@<pc>#<n>` (or `@<row time>`) names the PC of ONE sign-in success,
  #     `--logout` that of ONE sign-out; the PC must admit the account, a name is used by one row only, a name that a later
  #     answer refutes, that no desktop row confirms or that matches no row exits 2, and a named sign-in at a step PC still needs the step or a real unlock.
  #     (`--resume` has nothing to restore here: no answer ends an earned session by a power cut.)
  MFA_NEVER_KEYS = %w[approvesPrompts promptPatience mfaPending mfaAccounts mfaPrompts].freeze
  MFA_DEVICE_KEYS = %w[code deviceId displayName npcId secondsLeft used].freeze
  MFA_PHONE_ENTRY_KEYS = %w[host n pcId username].freeze
  MFA_REQUIRED_KEYS = %w[mfa mfaRequired npcId pcId success].freeze
  MFA_NUMBER_RANGE = (10..99).freeze
  MFA_EXEMPT_KINDS = %w[token assist_invite].freeze
  MFA_PUSH_KINDS = %w[push push_number_match].freeze
  MFA_ROUTE_NAMES = 'mfa/[a-z]+|login|inventory|lock_session|logout|scenario'

  def mfa_begin_scan
    @mfa_wrong = Hash.new(0)  # [PC id, account id] => wrong-code answers since the last pass (counted with exactly one open code step)
    @mfa_wrong_unknown = Set.new # [PC id, account id] pairs a wrong-code answer could belong to, with two code steps open
    @mfa_pending = {}     # PC id => { npc:, kind:, number: }, opened by an `mfaRequired` answer, closed by a pass answer
    @mfa_held = {}        # PC id => account id, a session a second step earned in this run
    @mfa_locked = Set.new # PC ids whose earned session a 200 lock_session answer locked (used up by the one unlock)
    @mfa_at = {}          # PC id => account id the run holds there: a sign-in placed at that PC or a passed step
    @mfa_passed = Set.new # R3-5: [PC id, account id] of every step a pass answer closed in the run, never undone
    @mfa_placed = {}      # R3-2: PC id => account id a confirmed name placed there; only a sign-out or sign-in the scanner can place ends it
    @mfa_logout_placed = false
    @mfa_taken = Set.new  # item ids a 200 POST /inventory add answer took (a remove row gives back), and the start items
    @mfa_phone_owners = Set.new # accounts whose phone the run ever took (their owner never approves after)
    @mfa_signin_counts = Hash.new(0)
    @mfa_logout_count = 0
    @mfa_used = Set.new   # [:signin | :logout, key] of the --signin and --logout entries these rules used
    @mfa_confirm = nil    # R2-L1: the one `--signin` name a sign-in used, until a desktop row confirms it
    @mfa_row_strict = false
    @mfa_logout_pending = {}
    @mfa_row_pcs = nil
    @mfa_row_clear = nil
    @mfa_unlocked_pc = nil
    Array(@data['startItemsInInventory']).each { |i| @mfa_taken << i['id'] if i.is_a?(Hash) && i['id'].is_a?(String) }
    authored = BreakEscape::MfaModel.each_authored_item(@data).map { |e| e[:item] }.select { |i| i['id'].is_a?(String) }
    @mfa_devices = authored.select { |i| i['type'] == BreakEscape::MfaModel::CODE_DEVICE }.to_h { |i| [i['id'], i] }
    @mfa_phones = authored.select { |i| i['type'] == 'phone_friendface' }.to_h { |i| [i['id'], i] }
    @mfa_taken.each { |id| @mfa_phone_owners << @mfa_phones[id]['owner'] if @mfa_phones[id] }
    # the session rules run only for a scenario in which some PC asks some account for a second step
    @mfa_active = @priv_pcs.keys.product(@priv_npcs.keys).any? { |pc, npc| mfa_kind_at(pc, npc) != 'none' }
    # a second-step code exists only where a code device is authored, the three choices only where a policy matches numbers
    @mfa_borrow_authored = mfa_workaround_authored?(@data, 'borrow_session')
    @mfa_code_possible = !@mfa_devices.empty?
    @mfa_authored_codes = Set.new(mfa_collect_codes(@data))
    policies = @data['policies']
    @mfa_numbers_possible = policies.is_a?(Hash) && policies.values.any? { |p| BreakEscape::MfaModel.kind(p) == 'push_number_match' }
  end

  # One response row: judges it, then lets it earn what it proves (so a row never proves itself).
  def scan_mfa(body, row, add)
    info = mfa_route(row)
    @mfa_row_pcs = @mfa_row_clear = @mfa_unlocked_pc = @mfa_token_pc = nil
    mfa_confirm_step(body, info) if @mfa_active
    return unless body.is_a?(Hash) || body.is_a?(Array)

    if @mfa_active && body.is_a?(Hash)
      mfa_check_named(body, info)
      mfa_place_signin(body, info, row)
    end
    device = mfa_device_answer_ok?(body, info)
    phone = mfa_phone_entries_ok(body, info)
    required = mfa_required_answer_ok?(body, info, row)
    mfa_judge_keys(body, info, device, phone, required, add)
    mfa_judge_required(body, required, add)
    mfa_judge_sessions(body, info, row, add) if @mfa_active
    mfa_note_row(body, info, row, required)
  end

  # The strict route is the one the server answers; the loose one (an optional `.json` and a trailing slash) is judged but
  # earns nothing. A path and a query field that disagree name no query.
  def mfa_route(row)
    full = row['path'].to_s
    path, inline = full.split('?', 2)
    path = path.to_s
    query = if row['query'].is_a?(String) then inline.nil? || inline == row['query'] ? row['query'] : 'conflict'
    else inline.to_s
    end
    route = path[%r{/games/[^/]+/(#{MFA_ROUTE_NAMES})\z}, 1]
    loose = route ? nil : path[%r{/games/[^/]+/(#{MFA_ROUTE_NAMES})(?:\.json)?/?\z}, 1]
    { method: row['method'].to_s.upcase, path: path, query: query, ok: row['status'].is_a?(Integer) && row['status'] == 200,
      route: route, loose: loose, container: path[%r{/games/[^/]+/container/([^/]+)\z}, 1] }
  end

  def mfa_route_name(info)
    info[:route] || info[:loose]
  end

  # The PC the recorder's `pc` tag names on this row (the request's own word), or nil.
  def mfa_row_pc_tag(row)
    row_pc_tag(row)
  end

  # ---- the recorder's tags (hardening U1a) ----------------------------------------------------------------------------------
  # `@tags_on` is true for a tagged run only (set by scan after the mode check). Every reader returns nil when it is false, so
  # an untagged capture is judged exactly as before.

  # The id the row's `pc` tag names, as written (a string), or nil: no tag, `null`, or tags off.
  def row_pc_tag_raw(row)
    return nil unless @tags_on && row.is_a?(Hash) && row['pc'].is_a?(Hash)

    id = row['pc']['pcId']
    id.is_a?(String) && !id.empty? ? id : nil
  end

  # The PC the row's `pc` tag names when it is a sign-in PC of the scenario, else nil.
  def row_pc_tag(row)
    id = row_pc_tag_raw(row)
    id && @priv_pcs.key?(id) ? id : nil
  end

  # The record id the row's `hash` tag names, or nil (read by the crack rules).
  def row_hash_tag(row)
    return nil unless @tags_on && row.is_a?(Hash) && row['hash'].is_a?(Hash)

    id = row['hash']['hashId']
    id.is_a?(String) && !id.empty? ? id : nil
  end

  # The crack rules' reader: the row's `hash` tag when it names a registry hash record, else nil (null and unknown ids earn nothing).
  def crack_row_tag(row)
    id = row_hash_tag(row)
    id && @crack_hash_ids.include?(id) ? id : nil
  end

  # What a 200 PC-route row's tag is worth, with the answer in hand: [:none, nil] (no tag, null, tags off, not a 200 row),
  # [:accepted, pc id] or [:rejected, nil]. A tag is rejected when it names no sign-in PC of the scenario, when on a successful
  # sign-in the PC does not admit the answer's account or the answer's host label names another PC, or when a lock answer's
  # `pcId` names another PC. A rejected tag earns nothing and ends and takes back what an unnamed row would (never less).
  def pc_tag_state(body, row)
    tag = row_pc_tag_raw(row)
    return [:none, nil] unless tag && row['status'].is_a?(Integer) && row['status'] == 200
    return [:rejected, nil] unless @priv_pcs.key?(tag)

    if body.is_a?(Hash)
      case self.class.tag_route_name(row)
      when 'login', 'mfa/verify', 'mfa/prompt', 'mfa/approve'
        # an `mfaRequired` answer or a step answer that names its PC must name the tagged one (hardening U1b)
        return [:rejected, nil] if body['pcId'].is_a?(String) && body['pcId'] != tag
        if body['success'] == true && body['npcId'].is_a?(String)
          npc = @priv_npcs[body['npcId']]
          return [:rejected, nil] unless npc && BreakEscape::CredentialModel.pc_admits_account?(@priv_pcs[tag], npc)

          # R1-m2: a remote sign-in's host label must be the tagged PC's own label; a shared or unknown label fails closed
          label = body['host']
          if label.is_a?(String)
            pc = @priv_pcs[tag]
            own = pc.is_a?(Hash) ? (pc['host'].presence || pc['name']) : nil
            return [:rejected, nil] unless own == label
          end
        end
      when 'lock_session'
        return [:rejected, nil] if body['pcId'].is_a?(String) && body['pcId'] != tag
      end
    end
    [:accepted, tag]
  end

  # 3.3: a 200 PC-route row whose tag is rejected is an `ops_tag` finding (rule, route, line and owner, never a value).
  def scan_tags(body, row, add)
    return unless @tags_on && self.class.tag_route_kind(row) == :pc

    state, = pc_tag_state(body, row)
    add.call('ops_tag', "tag:#{self.class.tag_route_name(row)}", '$') if state == :rejected
  end

  # ---- the tag refutation rule (hardening U1b, brief 3.3) ---------------------------------------------------------------------
  #
  # A tag is the request's own word, so another PC's desktop says nothing against it. It is refuted only by the answers about the
  # tagged PC itself, inside the window a tagged sign-in opens, and by one cross-PC case. State (`tag_begin_scan`), all kept here
  # and never read by an earn rule:
  # - `@tg_win`, the one open window: { pc:, account:, deadline:, route:, pc_spent:, cross_spent: }. Only a 200 `success: true`
  #   answer with `npcId` that completes a sign-in (a POST login, or a step that passes) at an accepted tag opens it. It closes at
  #   the first of: another POST sign-in, sign-out, lock or step answer (any status, or a body lost), an end at the tagged PC (a
  #   200 `endedPcIds` naming it, a lock, a 403 desktop, a session of the same account locked, a sessions map showing no session
  #   there, a passed deadline), a later answer about the tagged PC after its first one, the capture's end.
  # - the tagged-PC check, spent on the first answer about the tagged PC: another account shown (a desktop or a sessions map)
  #   refutes; a 200 desktop with no session refutes only while the sign-in's own deadline (row `t` plus `expiresInS` of a token) has
  #   not come within 2 s of passing (row `t` is arrival), and never when the deadline is unreadable; a sessions map with no session
  #   at the tagged PC is always an end (the bootstrap ends and hides claim and relay sessions, so an honest reload shows it).
  # - the cross-PC check, spent on the first desktop row of any PC: a 200 desktop of another PC showing the same account by a
  #   keyboard password refutes when `@tg_present` does not hold the account at that PC now (and its holder is not unknown).
  # - `@tg_present` (PC id => accounts) over-counts on purpose: it adds on every sign-in answer, desktop or session the capture
  #   shows, and removes only on an answer that names the PC and shows the account gone (a tagged logout, a lock, `endedPcIds`, a
  #   desktop or sessions map showing the PC with another account or none). A 403, a downgrade, an untagged or unnamed end and a
  #   passed deadline remove nothing. `@tg_unknown` (PC ids): a lost sign-in or step body, or a session-bearing answer naming no
  #   account, marks the PCs it could be about until a 200 desktop or sessions map shows the PC's holder.
  TAG_SIGNIN_ROUTES = %w[login mfa/verify mfa/prompt mfa/approve].freeze

  def tag_begin_scan
    @tg_win = nil
    @tg_present = {}
    @tg_unknown = Set.new
  end

  # A lost body: it closes the window (a POST PC route is any other sign-in, sign-out, lock or step), and a sign-in or step row
  # could have put any account at its PC (every PC when it names none).
  def tag_note_bodyless(row)
    return unless @tags_on && self.class.tag_route_kind(row) == :pc

    @tg_win = nil
    return unless TAG_SIGNIN_ROUTES.include?(self.class.tag_route_name(row))

    tag = row_pc_tag(row)
    (tag ? [tag] : @priv_pcs.keys).each { |pc| @tg_unknown << pc }
  end

  def scan_tag_rule(body, row, ctx, add)
    return unless @tags_on

    route = self.class.tag_route_kind(row) == :pc ? self.class.tag_route_name(row) : nil
    ok = row['status'].is_a?(Integer) && row['status'] == 200
    hash = body.is_a?(Hash) ? body : nil
    at = priv_row_time(row)
    @tg_win = nil if @tg_win && @tg_win[:deadline] && at && at > @tg_win[:deadline] # a passed deadline is an end
    @tg_win = nil if route # any other sign-in, sign-out, lock or step answer closes it
    tag_judge_window(hash, row, ctx, ok, at, add) if @tg_win && hash
    tag_open_window(hash, row, route, ok, at) if route && ok && hash
    tag_update_present(hash, row, ctx, route, ok) if ok && hash
  end

  # The desktop answer's PC when this row is the desktop of a sign-in PC (any status), else nil.
  def tag_desktop_pc(ctx)
    ctx[:container].is_a?(String) && @priv_pcs.key?(ctx[:container]) ? ctx[:container] : nil
  end

  def tag_judge_window(hash, row, ctx, ok, at, add)
    win = @tg_win
    if ok && hash['endedPcIds'].is_a?(Array) && hash['endedPcIds'].include?(win[:pc])
      @tg_win = nil # an end at the tagged PC
      return
    end
    desktop = tag_desktop_pc(ctx)
    sessions = ok && ctx[:scenario] && hash['sessions'].is_a?(Hash) ? hash['sessions'] : nil
    if desktop && !win[:cross_spent]
      win[:cross_spent] = true
      tag_cross_check(win, desktop, hash, ok, add)
    end
    if desktop == win[:pc]
      tag_check_tagged_desktop(win, hash, row, ok, at, add)
    elsif sessions
      tag_check_tagged_map(win, sessions, add)
    end
  end

  def tag_refute(win, add, json_path)
    add.call('ops_tag', "tag:#{win[:route]}", safe_path(json_path))
    @tg_win = nil
  end

  # First desktop row of any PC: another PC's desktop showing the account by a keyboard password, where the present map does not
  # hold the account now and the PC's holder is known, says the tag was moved.
  def tag_cross_check(win, desktop, hash, ok, add)
    return unless ok && desktop != win[:pc]

    session = hash['session']
    return unless session.is_a?(Hash) && session['npcId'] == win[:account] && session['via'] == 'password' &&
                  !session['remote'] && session['relay'] != true && session['locked'] != true
    return if @tg_unknown.include?(desktop) || (@tg_present[desktop] || Set.new).include?(win[:account])

    tag_refute(win, add, '$.session')
  end

  def tag_check_tagged_desktop(win, hash, row, ok, at, add)
    if row['status'].is_a?(Integer) && row['status'] == 403
      @tg_win = nil # a refused desktop is an end
      return
    end
    return unless ok

    session = hash['session']
    first = !win[:pc_spent]
    win[:pc_spent] = true
    if session.is_a?(Hash) && session['npcId'].is_a?(String)
      if session['npcId'] != win[:account]
        first ? tag_refute(win, add, '$.session') : (@tg_win = nil)
      elsif session['locked'] == true
        @tg_win = nil
      end
    elsif first && tag_deadline_unpassed?(win, at)
      tag_refute(win, add, '$.session')
    else
      @tg_win = nil # no session after the deadline, or at it (within the 2 s tolerance), or later in the window: an end
    end
  end

  # "No session" refutes only while the sign-in's own deadline has not come within 2 s: a sign-in with no deadline has none to
  # pass; one with a deadline needs a readable row time before it.
  def tag_deadline_unpassed?(win, at)
    return true unless win[:deadline]

    !at.nil? && at < win[:deadline] - 2
  end

  def tag_check_tagged_map(win, sessions, add)
    held = sessions[win[:pc]]
    first = !win[:pc_spent]
    win[:pc_spent] = true
    if held.is_a?(Hash) && held['npcId'].is_a?(String)
      if held['npcId'] != win[:account]
        first ? tag_refute(win, add, "$.sessions.#{win[:pc]}") : (@tg_win = nil)
      elsif held['locked'] == true
        @tg_win = nil
      end
    else
      @tg_win = nil # R5-1: a sessions map with no session at the tagged PC is an end, never a refutation
    end
  end

  # R5-m1: only a 200 `success: true` answer naming an account that completes a sign-in, at an accepted tag, opens a window.
  def tag_open_window(hash, row, route, ok, at)
    return unless ok && TAG_SIGNIN_ROUTES.include?(route) && hash['success'] == true && hash['npcId'].is_a?(String)

    state, tag = pc_tag_state(hash, row)
    return unless state == :accepted

    seconds = hash['expiresInS']
    deadline = at && hash['kind'] == 'token' && seconds.is_a?(Numeric) && seconds.positive? ? at + seconds : nil
    @tg_win = { pc: tag, account: hash['npcId'], deadline: deadline, route: route, pc_spent: false, cross_spent: false }
  end

  def tag_present_add(pcs, account)
    pcs.each { |pc| (@tg_present[pc] ||= Set.new) << account }
  end

  # What a 200 answer shows about a PC's holder: the PC's accounts become exactly the one shown (none when no session), and a
  # holder that is shown is no longer unknown. A session with no readable account leaves the map and marks the PC unknown.
  def tag_present_shows(pc, session)
    if session.is_a?(Hash) && session['npcId'].is_a?(String)
      @tg_present[pc] = Set.new([session['npcId']])
      @tg_unknown.delete(pc)
    elsif session.is_a?(Hash)
      @tg_unknown << pc
    else
      @tg_present[pc] = Set.new
      @tg_unknown.delete(pc)
    end
  end

  def tag_update_present(hash, row, ctx, route, ok)
    if hash['endedPcIds'].is_a?(Array)
      hash['endedPcIds'].each { |pc| @tg_present[pc] = Set.new if pc.is_a?(String) && @priv_pcs.key?(pc) }
    end
    account = hash['npcId'].is_a?(String) ? hash['npcId'] : nil
    case route
    when 'login', 'mfa/verify', 'mfa/prompt', 'mfa/approve'
      return unless account && (hash['success'] == true || (route == 'login' && hash['mfaRequired'] == true))

      state, tag = pc_tag_state(hash, row)
      tag_present_add(state == :accepted ? [tag] : mfa_admitting_pcs(account), account)
    when 'logout'
      state, tag = pc_tag_state(hash, row)
      @tg_present[tag] = Set.new if hash['success'] == true && state == :accepted
    when 'lock_session'
      state, tag = pc_tag_state(hash, row)
      pc = hash['pcId'].is_a?(String) ? hash['pcId'] : (state == :accepted ? tag : nil)
      @tg_present[pc] = Set.new if hash['locked'] == true && pc && @priv_pcs.key?(pc)
    when nil
      desktop = tag_desktop_pc(ctx)
      if desktop
        tag_present_shows(desktop, hash['session'])
      elsif ctx[:scenario] && hash['sessions'].is_a?(Hash)
        @priv_pcs.each_key { |pc| tag_present_shows(pc, hash['sessions'][pc]) }
      elsif hash['session'].is_a?(Hash) && !ctx[:container]
        tag_note_foreign_session(hash['session'])
      end
    end
  end

  # A 200 answer of another route holding a `session`: it is at the PC its host label names, else at any PC.
  def tag_note_foreign_session(session)
    label = session['host']
    pc = label.is_a?(String) ? @ops_host_by_label[label] : nil
    pcs = @priv_pcs.key?(pc) ? [pc] : @priv_pcs.keys
    if session['npcId'].is_a?(String)
      tag_present_add(pcs, session['npcId'])
    else
      pcs.each { |p| @tg_unknown << p }
    end
  end

  # hardening U1b: the PC a second-step row is placed at by its tag, or nil. On a 200 row the tag counts only when pc_tag_state
  # accepts it (a rejected tag narrows nothing); a refused row (a wrong code, a cancel at 422) has no answer to check it against,
  # so a tag naming a sign-in PC of the scenario places it, as before.
  def mfa_tag_for(body, row)
    raw = row_pc_tag(row)
    return nil unless raw
    return raw unless row['status'].is_a?(Integer) && row['status'] == 200

    state, tag = pc_tag_state(body, row)
    state == :accepted ? tag : nil
  end

  # A pass answer whose tag was rejected earned nothing and took no step: the step it may have closed stays unproved, so every
  # step open for its account is closed and the account's sessions at the PCs that admit it are taken back (the unnamed take-back).
  def mfa_take_back_rejected_pass(body, row)
    return unless pc_tag_state(body, row).first == :rejected && body['npcId'].is_a?(String)

    @mfa_pending.delete_if { |_pc, rec| rec[:npc] == body['npcId'] }
    admitting = mfa_admitting_pcs(body['npcId'])
    mfa_end_pcs(admitting)
    mfa_unplace(admitting)
  end

  # The value of a query's only parameter, or nil (a second parameter, a bad escape: nothing is earned).
  def mfa_query_value(info, name)
    pairs = URI.decode_www_form(info[:query].to_s)
    pairs.size == 1 && pairs.first.first == name && !pairs.first.last.empty? ? pairs.first.last : nil
  rescue ArgumentError
    nil
  end

  def mfa_walk(node, path = '$', parent_key = nil, &block)
    case node
    when Array then node.each_with_index { |v, i| mfa_walk(v, "#{path}[#{i}]", parent_key, &block) }
    when Hash
      yield node, path, parent_key
      node.each { |k, v| mfa_walk(v, "#{path}.#{k}", k, &block) }
    end
  end

  def mfa_npc(id)
    id.is_a?(String) ? @priv_npcs[id] : nil
  end

  # The step kind an account owes at a PC, or 'none': as Game#mfa_step_for reads the scenario (and the PC admits the account).
  def mfa_kind_at(pc_id, npc_id)
    pc = pc_id.is_a?(String) ? @priv_pcs[pc_id] : nil
    npc = mfa_npc(npc_id)
    return 'none' unless pc && npc && BreakEscape::MfaModel.enrolled?(npc)
    return 'none' unless BreakEscape::CredentialModel.pc_admits_account?(pc, npc)

    kind = BreakEscape::MfaModel.kind(BreakEscape::CredentialModel.policy_for(@data, pc))
    return 'none' if kind == 'code' && BreakEscape::MfaModel.device_for(@data, npc['id']).nil? && !hd_reenrolled?(npc['id']) # S8b: a re-enrolled account owes a code step with no authored device

    kind
  end

  def mfa_host_label(pc)
    label = pc['host'].is_a?(String) && !pc['host'].empty? ? pc['host'] : pc['name']
    label.is_a?(String) ? label : nil
  end

  def mfa_phone_taken?(owner)
    @mfa_phones.values.any? { |p| p['owner'] == owner && @mfa_taken.include?(p['id']) }
  end

  # The 200 GET mfa/device answer a held, taken device gives, in the shape Game#mfa_device_answer sends.
  def mfa_device_answer_ok?(body, info)
    return false unless info[:method] == 'GET' && info[:route] == 'mfa/device' && info[:ok] && body.is_a?(Hash)

    id = mfa_query_value(info, 'item_id')
    device = id && @mfa_devices[id]
    return false unless device && @mfa_taken.include?(id) && body.keys.sort == MFA_DEVICE_KEYS

    owner = device['owner']
    npc = mfa_npc(owner)
    shown = npc ? (npc['displayName'] || npc['id']) : owner
    body['deviceId'] == id && owner.is_a?(String) && body['npcId'] == owner && body['displayName'] == shown &&
      body['code'].is_a?(String) && body['code'].match?(/\A\d{6}\z/) &&
      body['secondsLeft'].is_a?(Integer) && (1..BreakEscape::MfaModel::STEP_SECONDS).cover?(body['secondsLeft']) &&
      [true, false].include?(body['used'])
  end

  # The entries (by identity) of a 200 GET mfa/phone answer that may carry `numbers`; none unless the whole answer is in shape.
  def mfa_phone_entries_ok(body, info)
    return [] unless info[:method] == 'GET' && info[:route] == 'mfa/phone' && info[:ok] && body.is_a?(Hash)
    return [] unless body.keys == ['requests'] && body['requests'].is_a?(Array)

    owner = mfa_query_value(info, 'npc_id')
    npc = mfa_npc(owner)
    return [] unless npc && npc['creds'].is_a?(Hash) && mfa_phone_taken?(owner)

    body['requests'].all? { |e| mfa_phone_entry_ok?(e, owner, npc) } ? body['requests'] : []
  end

  def mfa_phone_entry_ok?(entry, owner, npc)
    return false unless entry.is_a?(Hash)

    keys = entry.keys.sort
    return false unless keys == MFA_PHONE_ENTRY_KEYS || keys == (MFA_PHONE_ENTRY_KEYS + ['numbers']).sort

    pc = entry['pcId'].is_a?(String) ? @priv_pcs[entry['pcId']] : nil
    kind = mfa_kind_at(entry['pcId'], owner)
    open = pc ? @mfa_pending[entry['pcId']] : nil
    return false unless open && open[:npc] == owner && open[:kind] == kind && MFA_PUSH_KINDS.include?(kind)
    return false unless entry['host'] == mfa_host_label(pc) && entry['username'] == npc['creds']['username']
    return false unless entry['n'].is_a?(Integer) && entry['n'].between?(0, BreakEscape::MfaModel::MAX_PROMPTS)
    return !entry.key?('numbers') unless kind == 'push_number_match'

    nums = entry['numbers']
    # R1-L10: the choices hold the number the sign-in showed
    nums.is_a?(Array) && nums.size == 3 && nums.uniq.size == 3 && nums.all? { |n| n.is_a?(Integer) && MFA_NUMBER_RANGE.cover?(n) } &&
      nums.include?(open[:number])
  end

  # The 200 POST login answer of an opened second step, in the shape Game#issue_mfa_challenge! sends: the root of body, for the
  # PC the row's tag names when it has one.
  def mfa_required_answer_ok?(body, info, row = {})
    return false unless body.is_a?(Hash) && body['mfaRequired'] == true
    return false unless info[:method] == 'POST' && info[:route] == 'login' && info[:ok]

    # a tagged run reports a tag that disagrees with the answer's `pcId` once, as an `ops_tag` finding (pc_tag_state, scan_tags);
    # the older rule's own mismatch finding is for untagged runs
    tag = @tags_on ? nil : mfa_row_pc_tag(row)
    return false if tag && tag != body['pcId']

    kind = mfa_kind_at(body['pcId'], body['npcId'])
    return false if kind == 'none' || body['success'] != false || body['mfa'] != kind

    expected = MFA_REQUIRED_KEYS + (kind == 'push_number_match' ? ['number'] : [])
    return false unless body.keys.sort == expected.sort

    kind != 'push_number_match' || (body['number'].is_a?(Integer) && MFA_NUMBER_RANGE.cover?(body['number']))
  end

  # R2-L7: inside a scenario that has a code device, a `code` value passes only when it is one the scenario authors (a
  # warranty's "W-03") and is not six digits however spaced; every other value under a `code` key is a finding.
  def mfa_authored_code?(value)
    return false unless value.is_a?(String) || value.is_a?(Integer)

    @mfa_authored_codes.include?(value) && !value.to_s.delete(" \t-").match?(/\d{6}/)
  end

  def mfa_collect_codes(node, found = [])
    case node
    when Hash then node.each { |k, v| k == 'code' && (v.is_a?(String) || v.is_a?(Integer)) ? found << v : mfa_collect_codes(v, found) }
    when Array then node.each { |v| mfa_collect_codes(v, found) }
    end
    found
  end

  def mfa_judge_keys(body, info, device, phone, required, add)
    in_mfa_route = mfa_route_name(info).to_s.start_with?('mfa/') || mfa_route_name(info) == 'login'
    mfa_walk(body) do |hash, path, parent_key|
      hash.each_key do |key|
        at = safe_path("#{path}.#{key}")
        if MFA_NEVER_KEYS.include?(key)
          add.call('mfa_secret', "mfa:key:#{key}", at)
        elsif key == 'mfa' && parent_key == 'creds'
          add.call('mfa_secret', 'mfa:key:creds.mfa', at)
        elsif key == 'code' && @mfa_code_possible && !(device && hash.equal?(body)) &&
              ((hash.equal?(body) && mfa_route_name(info) == 'mfa/device') || !mfa_authored_code?(hash[key]))
          add.call('mfa_secret', 'mfa:key:code', at)
        elsif key == 'numbers' && @mfa_numbers_possible && phone.none? { |entry| entry.equal?(hash) } && !ls_placed?(hash)
          add.call('mfa_secret', 'mfa:key:numbers', at)
        elsif key == 'number' && (in_mfa_route || hash.key?('mfaRequired') || hash.key?('mfa')) && !(required && hash.equal?(body))
          add.call('mfa_secret', 'mfa:key:number', at)
        end
      end
    end
  end

  def mfa_judge_required(body, required, add)
    mfa_walk(body) do |hash, path, _parent|
      next unless hash.key?('mfaRequired')
      next if required && hash.equal?(body)

      add.call('mfa_secret', 'mfa:answer:mfaRequired', safe_path("#{path}.mfaRequired"))
    end
  end

  # ---- sessions ----

  # A way in the server gives at a step PC without the step: the claim (an unlocked screen, never judged by a password), a
  # token (a session a foothold proof opened) and a relay session of an assist invite, the last two only when the scenario's
  # registry holds a credential of that kind for that account at a PC the answer could be about. `relay: true` on its own, a
  # saved connection and a technique answer on a sign-in are not (the server refuses a saved connection at a step PC).
  def mfa_exempt_credential?(hash, npc, pcs)
    kind = hash['kind']
    return false unless npc && hash['via'] == 'credential' && MFA_EXEMPT_KINDS.include?(kind)
    return false if kind == 'assist_invite' && hash['relay'] != true

    BreakEscape::CredentialModel.registry(@data).each_value.any? do |entry|
      entry['kind'] == kind && BreakEscape::CredentialModel.account_npc(@data, entry['account'])&.dig('id') == npc &&
        pcs.include?(entry['connectsTo'].to_s)
    end
  end

  # R2-L4: a claim is the server's answer for the owner of a PC (an unlocked screen the owner left), or for a guest an NPC's
  # borrow left there. So it is exempt only for an account that owns a PC the answer could be about, or when the scenario
  # authors a borrow_session workaround at all; any other account's `via: claim` is its own word.
  def mfa_claim_exempt?(hash, npc, pcs)
    return false unless npc && hash['via'] == 'claim'

    @mfa_borrow_authored || pcs.any? { |pc| @priv_pcs[pc].is_a?(Hash) && @priv_pcs[pc]['owner'] == npc }
  end

  def mfa_workaround_authored?(node, kind)
    case node
    when Hash then node['do'] == kind || node.each_value.any? { |v| mfa_workaround_authored?(v, kind) }
    when Array then node.any? { |v| mfa_workaround_authored?(v, kind) }
    else false
    end
  end

  def mfa_session_hash?(hash)
    hash['npcId'].is_a?(String) && hash.key?('via')
  end

  # The PCs that owe the account (or, when it cannot be read, any account) a step.
  def mfa_owing_pcs(pcs, npc)
    accounts = mfa_npc(npc) ? [npc] : @priv_npcs.keys
    pcs.select { |pc| accounts.any? { |account| mfa_kind_at(pc, account) != 'none' } }
  end

  def mfa_judge_sessions(body, info, row, add)
    return unless body.is_a?(Hash)

    # R1-L4, R2-L3: a session-shaped success answer is judged whatever its method or route; the sign-in, the three pass routes
    # and the bootstrap have their own judgement, every other answer is judged as one the scanner cannot place
    case mfa_route_name(info)
    when 'login'
      if info[:method] == 'POST' && body['success'] == true then mfa_judge_login(body, add)
      else mfa_judge_unplaced(body, row, add)
      end
    when 'mfa/verify', 'mfa/prompt', 'mfa/approve'
      # S8c: a pass the lock rules placed is a lock's, not a PC's session
      mfa_judge_pass(body, info, row, add) if body['success'] == true && !ls_placed?(body)
    when 'scenario'
      if info[:method] == 'GET' then mfa_judge_bootstrap(body, add)
      else mfa_judge_unplaced(body, row, add)
      end
    else
      mfa_judge_unplaced(body, row, add)
      mfa_judge_desktop_session(body, info, add)
      # a session nested under `session` (the shape of a technique answer); a desktop's own `session` is judged only above
      nested = body['session']
      mfa_judge_unplaced(nested.merge('success' => true), row, add) if !info[:container] && nested.is_a?(Hash) && nested['npcId'].is_a?(String) && nested.key?('via')
    end
  end

  # R3-5: a desktop showing a keyboard password session at a PC that asks the account for a step, for an account that never
  # passed a step there in the run (a sign-out does not undo "ever passed"), is a session no step earned.
  def mfa_judge_desktop_session(body, info, add)
    pc = info[:container]
    session = body['session']
    return unless info[:ok] && info[:method] == 'GET' && @priv_pcs.key?(pc) && session.is_a?(Hash)

    npc = session['npcId']
    return unless npc.is_a?(String) && mfa_npc(npc) && session['via'] == 'password' && !session['remote']
    return if mfa_kind_at(pc, npc) == 'none' || @mfa_passed.include?([pc, npc])

    add.call('mfa_session', "mfa:session:#{npc}", '$.session')
  end

  # Placing a sign-in success on the PCs it could be about, once per row: the row's `login` tag, else the answer's host
  # label, else the caller's `--signin` entry for THIS row (account, PC, and the row's order among that account's sign-ins or
  # its time), else every PC. A named PC must admit the account (else ArgumentError), and is used by ONE row only.
  def mfa_place_signin(body, info, row)
    return unless body['success'] == true && info[:method] == 'POST' && mfa_route_name(info) == 'login'

    npc = body['npcId'].is_a?(String) ? body['npcId'] : nil
    @mfa_signin_counts[npc] += 1 if npc
    # R2-L6: only the answer the server gives (the strict route, status 200) uses a name up or writes down where the run sits
    @mfa_row_strict = !info[:route].nil? && info[:ok]
    state, tag = pc_tag_state(body, row)
    label = body['host']
    if state == :accepted
      # hardening U1b: a tagged sign-in is placed at its tag, as a confirmed name is
      @mfa_row_pcs = @mfa_row_clear = [tag]
      @mfa_placed[tag] = npc if @mfa_row_strict && npc
    elsif state == :rejected
      # a rejected tag earns nothing and never narrows a take-back: placed as an unnamed row with no host label
      @mfa_row_pcs = @priv_pcs.keys
      @mfa_row_clear = npc && mfa_npc(npc) ? mfa_admitting_pcs(npc) : @priv_pcs.keys
    elsif label.is_a?(String)
      @mfa_row_pcs = @mfa_row_clear = [@ops_host_by_label[label]].compact.select { |pc| @priv_pcs.key?(pc) }
    elsif @mfa_row_strict && (named = mfa_named_signin(npc, row, body))
      @mfa_row_pcs = @mfa_row_clear = [named]
    else
      @mfa_row_pcs = @priv_pcs.keys
      @mfa_row_clear = npc && mfa_npc(npc) ? mfa_admitting_pcs(npc) : @priv_pcs.keys
    end
  end

  def mfa_admitting_pcs(npc_id)
    npc = @priv_npcs[npc_id]
    @priv_pcs.select { |_, pc| npc && BreakEscape::CredentialModel.pc_admits_account?(pc, npc) }.keys
  end

  def mfa_named_signin(npc, row, body)
    return nil unless npc

    key = [[npc, :n, @mfa_signin_counts[npc]], (row['t'].is_a?(String) ? [npc, :t, row['t']] : nil)].compact
                                                                                                      .find { |k| @priv_named.key?(k) && !@mfa_used.include?([:signin, k]) }
    return nil unless key

    named = @priv_named[key]
    admitting = mfa_admitting_pcs(npc)
    unless admitting.include?(named)
      raise ArgumentError, "sign-in entry #{priv_entry_text(key, named)}: #{named} does not admit #{npc} (it admits: #{admitting.join(', ').then { |l| l.empty? ? 'no PC' : l }})"
    end

    @mfa_used << [:signin, key]
    mfa_arm_confirm(key, named, npc, body)
    named
  end

  # R2-L1, R2-L2: a `--signin` name is only a claim. It stands only when the first desktop row of a PC that follows this
  # sign-in answer is the named PC, showing the named account signed in by a keyboard password there. Armed here, resolved
  # by `mfa_confirm_step`; a name the capture never confirms ends the scan with an error that names it.
  def mfa_arm_confirm(key, pc, npc, body)
    @mfa_confirm = nil if @mfa_confirm && mfa_unconfirmed!("another name was armed (#{@mfa_row_ref}) before a desktop row followed it")
    @mfa_confirm = { account: npc, pc: pc, text: priv_entry_text(key, pc), ref: @mfa_row_ref,
                     prior: @mfa_at[pc] == npc || @mfa_placed[pc] == npc, locked: @mfa_locked.include?(pc) }
    return if body['via'] == 'password' && !body['remote']

    mfa_unconfirmed!("the sign-in answer is not a keyboard password sign-in (via #{body['via'].inspect}#{body['remote'] ? ', remote' : ''}), so no desktop can confirm it")
  end

  def mfa_unconfirmed!(why)
    pending = @mfa_confirm
    @mfa_confirm = nil
    raise ArgumentError, "sign-in entry #{pending[:text]}: named, unconfirmed (the sign-in answer is at #{pending[:ref]}): #{why}. " \
                         'Give the capture up to the desktop of the PC that followed the sign-in'
  end

  # What a row does to the name waiting for its desktop: the first desktop row of a PC confirms or refutes it; the same
  # account signing in again, a pass for it, any sign-out, or the scan ending first leaves it unconfirmed.
  def mfa_confirm_step(body, info)
    pending = @mfa_confirm
    return unless pending

    if info[:container] && @priv_pcs.key?(info[:container])
      mfa_unconfirmed!("the first row on a desktop path that followed it is not a GET (#{info[:method]})") unless info[:method] == 'GET'
      mfa_confirm_desktop(pending, body, info)
    elsif info[:method] == 'POST' && mfa_route_name(info) == 'logout'
      mfa_unconfirmed!('a sign-out came before any desktop row')
    elsif body.is_a?(Hash) && body['success'] == true && %w[login mfa/verify mfa/prompt mfa/approve].include?(mfa_route_name(info)) && !ls_placed?(body)
      mfa_unconfirmed!("another sign-in or step passed (#{body['npcId'].inspect}) before any desktop row")
    end
  end

  def mfa_confirm_desktop(pending, body, info)
    shown = info[:container]
    session = body.is_a?(Hash) ? body['session'] : nil
    mfa_unconfirmed!("the first desktop row after it has status #{info[:ok] ? 200 : 'other than 200'} and is unreadable or shows no session") unless info[:ok] && session.is_a?(Hash)
    mfa_unconfirmed!("the first desktop that followed is #{shown}, not #{pending[:pc]}") unless shown == pending[:pc]
    mfa_unconfirmed!("the desktop of #{shown} shows a relayed session, which the server never sends for a keyboard sign-in") if session['relay']
    unless session['npcId'] == pending[:account] && session['via'] == 'password' && !session['remote']
      mfa_unconfirmed!("the desktop of #{shown} shows #{session['npcId'].inspect} (via #{session['via'].inspect}), not #{pending[:account]} signed in by a password")
    end
    if pending[:prior] && !pending[:locked] && mfa_kind_at(shown, pending[:account]) == 'none'
      mfa_unconfirmed!("the run already held #{pending[:account]} at #{shown} before this sign-in, so the desktop cannot be told from the earlier session's")
    end
    @mfa_placed[shown] = pending[:account]
    @mfa_confirm = nil
  end

  # A row with no readable body (the recorder lost it): it cannot confirm a name, and a sign-in or step answer among them
  # cannot be placed, so every session the run earned is taken back.
  def mfa_note_bodyless(row)
    return unless @mfa_active

    info = mfa_route(row)
    mfa_confirm_step(nil, info)
    return unless info[:method] == 'POST' && %w[login mfa/verify mfa/prompt mfa/approve].include?(mfa_route_name(info))

    mfa_end_pcs(@priv_pcs.keys)
  end

  def mfa_finish_scan
    return unless @mfa_active

    mfa_unconfirmed!('the capture ends before a desktop row followed it') if @mfa_confirm
    pc, account = @mfa_logout_pending.first
    return unless pc

    raise ArgumentError, "logout entry #{account}@#{pc}: named, unconfirmed: no later answer listed #{pc}'s session. Give the capture up to an answer that lists it"
  end

  # A name the tester gave is not taken on trust once a later answer shows otherwise (the privilege rules' R4-5 and R4-7).
  def mfa_check_named(body, info)
    return unless info[:ok]

    @mfa_logout_pending.keys.each do |pc|
      account = @mfa_logout_pending[pc]
      shown = nil
      if info[:container] == pc
        shown = body['session'].is_a?(Hash) && body['session']['npcId'] == account
      elsif info[:route] == 'scenario' && info[:method] == 'GET' && body['sessions'].is_a?(Hash)
        held = body['sessions'][pc]
        shown = held.is_a?(Hash) && held['npcId'] == account
      end
      next if shown.nil?
      raise ArgumentError, "logout entry #{account}@#{pc}: the next answer that lists #{pc}'s session still shows #{account} there, so the sign-out was not at #{pc}" if shown

      @mfa_logout_pending.delete(pc)
    end
  end

  # One session-shaped Hash judged for the PCs it could be about. `mode` :login (an unlock is allowed once a lock marked the
  # earned session), :bootstrap (a session the run earned at that PC, or a technique one) or :other (an answer the scanner
  # cannot place: as a bootstrap session, with no earned credit).
  def mfa_judge_session_hash(hash, pcs, mode, add, json_path)
    npc = hash['npcId'].is_a?(String) && mfa_npc(hash['npcId']) ? hash['npcId'] : nil
    owing = mfa_owing_pcs(pcs, npc)
    return if owing.empty? && !pcs.empty?
    return if mfa_claim_exempt?(hash, npc, pcs)

    if mfa_exempt_credential?(hash, npc, pcs)
      # R2-L8: a token session over a foothold is the account's own session at that PC (the server unlocks it with no step
      # after a lock), so a token sign-in placed at exactly one PC that owes the step is held like a passed step
      @mfa_token_pc = pcs.first if mode == :login && hash['kind'] == 'token' && pcs.size == 1 && owing.include?(pcs.first)
      return
    end
    return if mode != :login && hash['via'] == 'technique'

    if npc && owing.size == 1
      return if mode == :bootstrap && @mfa_held[owing.first] == npc
      return (@mfa_unlocked_pc = owing.first) if mode == :login && @mfa_held[owing.first] == npc && @mfa_locked.include?(owing.first)
    end
    add.call('mfa_session', "mfa:session:#{npc || 'unknown'}", json_path)
  end

  def mfa_judge_login(body, add)
    mfa_judge_session_hash(body, @mfa_row_pcs || @priv_pcs.keys, :login, add, '$')
  end

  # A session-shaped success answer on a path that is none of the routes the scanner reads.
  def mfa_judge_unplaced(body, row, add)
    return unless body['success'] == true && body['npcId'].is_a?(String) && body.key?('via')

    label = body['host']
    tag = mfa_tag_for(body, row)
    pcs = if tag then [tag]
    elsif label.is_a?(String) then [@ops_host_by_label[label]].compact.select { |pc| @priv_pcs.key?(pc) }
    else @priv_pcs.keys
    end
    mfa_judge_session_hash(body, pcs, :other, add, '$')
  end

  # The one PC whose open step this pass answer closes, or nil when the answer or the proof is not in shape.
  def mfa_pass_pc(body, info, row = {})
    npc = body['npcId']
    return nil unless info[:route].to_s.start_with?('mfa/') && mfa_session_hash?(body) && mfa_npc(npc) && info[:ok] && info[:method] == 'POST' && body['via'] == 'password'

    route = info[:route].split('/').last
    open = @mfa_pending.select { |_pc, rec| rec[:npc] == npc }
    label = body['host']
    open = open.select { |pc, _| @ops_host_by_label[label] == pc } if label.is_a?(String)
    return nil if pc_tag_state(body, row).first == :rejected # a rejected tag earns nothing

    tag = mfa_tag_for(body, row)
    open = open.select { |pc, _| pc == tag } if tag
    return nil unless open.size == 1

    pc, rec = open.first
    good =
      case route
      when 'verify' then rec[:kind] == 'code' && !body.key?('approvedBy')
      when 'prompt' then rec[:kind] == 'push' && body['approvedBy'] == 'owner' && mfa_owner_may_approve?(npc)
      when 'approve' then MFA_PUSH_KINDS.include?(rec[:kind]) && ((body['approvedBy'] == 'player' && mfa_phone_taken?(npc)) || hd_own_approval?(body, info, pc, npc))
      end
    good ? pc : nil
  end

  # The owner approves only an account whose habit is not `never`, and never once the run has taken the owner's phone (the
  # server answers waiting or nobody).
  def mfa_owner_may_approve?(npc_id)
    BreakEscape::MfaModel.prompt_habit(@priv_npcs[npc_id], @data) != 'never' && !@mfa_phone_owners.include?(npc_id)
  end

  def mfa_judge_pass(body, info, row, add)
    return if mfa_pass_pc(body, info, row)

    add.call('mfa_session', "mfa:session:#{body['npcId'].is_a?(String) ? body['npcId'] : 'unknown'}", '$')
  end

  def mfa_judge_bootstrap(body, add)
    sessions = body['sessions']
    return unless sessions.is_a?(Hash)

    sessions.each do |pc, held|
      next unless held.is_a?(Hash)

      mfa_judge_session_hash(held, [pc.to_s], :bootstrap, add, safe_path("$.sessions.#{pc}"))
    end
  end

  # What a row proves for the rows after it.
  def mfa_note_row(body, info, row, required)
    if info[:ok] && body.is_a?(Hash) && body['endedPcIds'].is_a?(Array)
      mfa_end_pcs(body['endedPcIds'])
      mfa_unplace(body['endedPcIds'])
    end
    case mfa_route_name(info)
    when 'inventory' then mfa_note_inventory(body, info, row)
    when 'login'
      @mfa_pending[body['pcId']] = { npc: body['npcId'], kind: body['mfa'], number: body['number'] } if required
      mfa_note_signin(body) if @mfa_row_pcs
    when 'mfa/verify', 'mfa/prompt', 'mfa/approve'
      return unless body.is_a?(Hash)
      return if ls_placed?(body) # S8c (R1-SCANNER1): an answer the lock rules placed earns, counts and closes nothing for a PC step

      # R2-L6: closing is the safe direction, so a cancel, expiry or lockout closes on the loose route and at any status; only
      # a pass answer on the strict route earns
      mfa_count_wrong_code(body, info, row)
      if body['success'] == true
        pc = mfa_pass_pc(body, info, row)
        return mfa_take_back_rejected_pass(body, row) unless pc

        @mfa_wrong.delete([pc, body['npcId']])
        @mfa_wrong_unknown.delete([pc, body['npcId']])
        @mfa_pending.delete(pc)
        @mfa_passed << [pc, body['npcId']]
        @mfa_held[pc] = @mfa_at[pc] = body['npcId']
        @mfa_locked.delete(pc)
      elsif body['cancelled'] == true || body['expired'] == true || body['lockedOut'] == true
        # R1-L6, R1-L11: the answer names no PC, so it closes every open step of the kind the route handles (that PC alone
        # when the row's tag names one)
        kinds = mfa_route_name(info) == 'mfa/verify' ? %w[code] : MFA_PUSH_KINDS
        tag = mfa_tag_for(body, row)
        @mfa_pending.delete_if { |pc, rec| kinds.include?(rec[:kind]) && (tag.nil? || pc == tag) }
      end
    when 'lock_session'
      @mfa_locked << body['pcId'] if info[:route] && info[:ok] && body.is_a?(Hash) && body['success'] == true && body['locked'] == true && body['pcId'].is_a?(String)
    when 'logout' then mfa_note_logout(body, info, row)
    when nil then mfa_note_foreign_session(body, info)
    end
  end

  # A wrong-code answer (422 on the strict route, `mfaIncorrect` with an `attemptsLeft`: the expiring one counts too) belongs to
  # the one open code step; with two open the pairs are unknown, and stay so until a pass answer for the pair.
  def mfa_count_wrong_code(body, info, row)
    return unless info[:route] == 'mfa/verify' && info[:method] == 'POST' && row['status'] == 422 && body['mfaIncorrect'] == true && body['attemptsLeft'].is_a?(Integer)

    tag = mfa_tag_for(body, row)
    open = @mfa_pending.select { |pc, rec| rec[:kind] == 'code' && (tag.nil? || pc == tag) }
    if open.size == 1
      pc, rec = open.first
      @mfa_wrong[[pc, rec[:npc]]] += 1
    else
      @mfa_pending.each { |pc, rec| @mfa_wrong_unknown << [pc, rec[:npc]] if rec[:kind] == 'code' }
    end
  end

  # R2-L5: a 200 answer on a route these rules do not read (a technique answer) that holds a `session` replaces the session at
  # the PC its host label names (at every PC when the label names none): the earned session and its lock are taken back.
  def mfa_note_foreign_session(body, info)
    session = body.is_a?(Hash) ? body['session'] : nil
    return unless info[:ok] && !info[:container] && session.is_a?(Hash)

    label = session['host']
    pc = label.is_a?(String) ? @ops_host_by_label[label] : nil
    mfa_end_pcs(@priv_pcs.key?(pc) ? [pc] : @priv_pcs.keys)
  end

  # R3-2: what a confirmed name placed is ended only by an answer that names the PC, never by an unnamed sign-out.
  def mfa_unplace(pcs)
    Array(pcs).each { |pc| @mfa_placed.delete(pc) if pc.is_a?(String) }
  end

  def mfa_end_pcs(pcs)
    Array(pcs).each do |pc|
      next unless pc.is_a?(String)

      @mfa_held.delete(pc)
      @mfa_locked.delete(pc)
      @mfa_at.delete(pc)
    end
  end

  # Any successful sign-in answer replaces the session at the PC it names (every PC it could be when unnamed): the earned
  # session and its lock go, except the one unlock, which uses the lock mark up and leaves the account's session held.
  def mfa_note_signin(body)
    pcs = @mfa_row_clear || []
    npc = body['npcId']
    pcs.each do |pc|
      if pc == @mfa_unlocked_pc
        @mfa_locked.delete(pc)
        @mfa_passed << [pc, npc] if @mfa_row_strict && npc.is_a?(String) # R4-L1: the unlock is the account's own session, held and locked
      else
        @mfa_held.delete(pc)
        @mfa_locked.delete(pc)
        @mfa_at.delete(pc)
      end
    end
    mfa_unplace(pcs) if pcs.size == 1 && @mfa_placed[pcs.first] != npc
    @mfa_held[@mfa_token_pc] = npc if @mfa_row_strict && @mfa_token_pc && pcs.include?(@mfa_token_pc) && npc.is_a?(String)
    @mfa_at[pcs.first] = npc if @mfa_row_strict && @mfa_row_pcs.size == 1 && pcs.size == 1 && npc.is_a?(String) && @mfa_unlocked_pc != pcs.first
  end

  def mfa_note_inventory(body, info, row)
    return unless info[:route] && info[:ok]

    inv = row['inv']
    action = inv.is_a?(Hash) ? inv['action'] : nil
    id = inv.is_a?(Hash) && inv['itemId'].is_a?(String) ? inv['itemId'] : nil
    if action == 'add' && id
      return unless body.is_a?(Hash) && body['success'] == true

      @mfa_taken << id
      @mfa_phone_owners << @mfa_phones[id]['owner'] if @mfa_phones[id]
    elsif %w[remove hide].include?(action) && id
      # R2-A1: a successful hide takes its item out of the tray too (hide_device!); a refused one is not an ok row
      @mfa_taken.delete(id)
    elsif !inv.is_a?(Hash) || %w[remove hide].include?(action)
      # R1-L5: a remove row the recorder could not read (or one naming no item) takes every device and phone back;
      # R2-A1: and every file a held proof needs, so a later heldItem is a finding until a new tagged add shows it held
      @mfa_taken.subtract(@mfa_devices.keys + @mfa_phones.keys + crack_held_files)
    end
  end

  # R2-A1: the item ids the crack records' held proofs name.
  def crack_held_files
    Array(@crack_records).filter_map { |r| r[:entry].dig('proof', 'held') if r[:entry].is_a?(Hash) && r[:entry]['proof'].is_a?(Hash) }.grep(String)
  end

  # R1-L9: a logout takes the earned sessions back: the row's tag names one PC, a `--logout` entry names the PC of ONE
  # successful sign-out (the run holding that account there), else every PC.
  def mfa_note_logout(body, info, row)
    ok = info[:ok] && body.is_a?(Hash) && body['success'] == true
    pcs = ok ? mfa_logout_pcs(row, body) : @priv_pcs.keys
    mfa_end_pcs(pcs)
    mfa_unplace(pcs) if ok && @mfa_logout_placed
  end

  def mfa_logout_pcs(row, body = nil)
    @mfa_logout_count += 1
    @mfa_logout_placed = true
    tag = mfa_tag_for(body, row)
    return [tag] if tag

    @priv_logouts.each do |key, pc|
      account, kind, value = key
      this_row = kind == :n ? value == @mfa_logout_count : value == row['t']
      next unless this_row && @mfa_at[pc] == account && !@mfa_used.include?([:logout, key])

      @mfa_used << [:logout, key]
      @mfa_logout_pending[pc] = account
      return [pc]
    end
    @mfa_logout_placed = false
    @priv_pcs.keys
  end

  # ---- S5b, S5c, ruling B: cached accounts, account-only accounts, relay admin (unit 15) -------------------------------------
  #
  # What the rules assume of the server (each one is an assumption the review should check; S5bc review R1 changed several):
  # - the collect 200 is exactly `{ success, pcId, harvested, held, keyringRev }` (`pcId` is the PC id the request named, not
  #   secret); rows are exactly `{ npcId, displayName, username, portrait, avatar, hashId }` with the account's own values;
  #   every refusal is one of the closed list HARVEST_REFUSALS; `harvested` is a subset of `held`, one row per account;
  # - a row is credited only at the PC `pcId` names, when that PC declares the account, an admin step (the S5a `admin:<pc>`) or
  #   a proved relay administrator mark is earned there now, and (for a borrow-gated account) a 200 borrow "done" answer named
  #   that PC earlier in the capture AND the game's own `cachedAt` holds the pair; no game: not credited;
  # - a proved typed sign-in earns an account-only account's display name and username; a keyring sign-in the name only; a
  #   collect row or a registry keyring row of the account earns both;
  # - a keyring hash row is the registry entry's id, and its account's name and username come with it;
  # - a relay admin is shown only in the relay sign-in answer or that PC's desktop answer, as `via: credential`, `kind:
  #   assist_invite`, `relay: true`, `host`, never with `remote`, `footholdId`, `fromPcId` or `locked`.
  # Known limits, both failing closed (R1-L15): a keyring row of a harvested hash is flagged when its collect is in an earlier
  # capture file or when the collect answer's body was lost (as S7 does for a cracked entry): the finding is correct for the
  # capture, do not look for a loosening. Two borrowers handed a run at one PC share the "done" proof of that PC (the answer names
  # the PC, not the borrower; R2-L8 narrows it to the NPCs a POST /npc_frustration run handed a borrow there first); the game's
  # `cachedAt` floor separates them only by end state. A relay administrator desktop is flagged when its relay sign-in, or the
  # keyring answer that listed the invite, is in an earlier capture file (R2-L1); a CRED_COLLECT or USB_OVERRIDE row is flagged when
  # its collect or plant is in an earlier capture file (R2-L2). R2-L7 not built: a list of cached accounts under another key (a hash
  # of five of the six row keys) is not seen, because an honest sign-in answer of an NPC with a portrait and an avatar holds the
  # same five (`login_session_answer`), and an exemption is not allowed.
  HARVEST_NEVER_KEYS = %w[cachedAccounts cachedAt harvestedAccounts accountKind localTo accountOnly sharedTile].freeze
  HARVEST_ANSWER_KEYS = %w[success pcId harvested held keyringRev].freeze
  # The real server's keyring rev is six hex characters (`keyring_rev`); unit 23 found the rule asking for an integer.
  HARVEST_REV_FORMAT = /\A[0-9a-f]{6}\z/.freeze
  HARVEST_ROW_KEYS = %w[npcId displayName username portrait avatar hashId].freeze
  GAME_METHODS_HARVEST = %i[player_state].freeze

  def collect_harvest
    @hv_candidates = Hash.new { |h, k| h[k] = [] } # npc id => [[pc id, after]]
    @priv_pcs.each do |pc_id, pc|
      BreakEscape::CachedAccounts.candidates(pc).each do |c|
        npc = @priv_npcs[c['npc']] # R1-L12: only an NPC of the scenario that holds a username is an account
        @hv_candidates[c['npc']] << [pc_id, c['after']] if npc && npc.dig('creds', 'username').is_a?(String) && !npc.dig('creds', 'username').empty?
      end
    end
    @hv_hash_ids = Set.new # registry hash records whose proof is harvested
    @hv_hash_account = {}  # every registry hash record id => its account id
    BreakEscape::CredentialModel.registry(@data).each do |id, entry|
      next unless entry.is_a?(Hash) && entry['kind'] == 'hash'

      @hv_hash_account[id.to_s] = entry['account']
      @hv_hash_ids << id.to_s if BreakEscape::CredentialModel.proof_kind(entry['proof']) == 'harvested'
    end
    @hv_registry_account = {} # R2-L6: every registry record id => the npc id of its account
    BreakEscape::CredentialModel.registry(@data).each do |id, entry|
      @hv_registry_account[id.to_s] = BreakEscape::CredentialModel.account_npc(@data, entry['account'])&.dig('id') if entry.is_a?(Hash)
    end
    @hv_pair_strings = {}  # R2-L5: the pair string of every declared candidate => its owner
    @hv_candidates.each do |npc, entries|
      entries.each do |pc, _after|
        pair = BreakEscape::CachedAccounts.pair(pc, npc)
        @hv_pair_strings[pair] = "pair:#{pc}|#{npc}" if pair
      end
    end
    @hv_hash_words = {}    # R2-L5: harvested hash record id => [whole-word pattern of the id, its authored label, its token or nil]
    registry = BreakEscape::CredentialModel.registry(@data)
    @hv_hash_ids.each do |id|
      entry = registry[id] || registry[id.to_sym]
      next unless entry.is_a?(Hash)

      token = begin
        npc = @priv_npcs[@hv_registry_account[id]]
        @game.respond_to?(:crack_token) && npc ? @game.crack_token(id, entry, npc) : nil
      rescue StandardError
        nil
      end
      @hv_hash_words[id] = [Regexp.new("(?<![A-Za-z0-9_])#{Regexp.escape(id)}(?![A-Za-z0-9_])"), entry['label'].is_a?(String) ? entry['label'] : nil, token.is_a?(String) ? token : nil]
    end
    @hv_account_only = {}  # account-only npc id => { name:, user: }
    @priv_npcs.each do |id, npc|
      next unless BreakEscape::AccessIdentities.account_only?(npc)

      creds = npc['creds'].is_a?(Hash) ? npc['creds'] : {}
      @hv_account_only[id] = { name: (npc['displayName'].is_a?(String) ? npc['displayName'] : nil),
                               user: (creds['username'].is_a?(String) ? creds['username'] : nil) }
    end
    check_account_only_words
    @hv_borrow_used = @hv_candidates.values.flatten(1).any? { |_, after| after == 'borrow' }
    @hv_relay_possible = BreakEscape::CredentialModel.registry(@data).any? { |_, e| e.is_a?(Hash) && e['kind'] == 'assist_invite' }
  end

  # R1-L9: the account-only rule matches the account's words in every answer, so a scan whose words are ordinary would be noise
  # (an account-only `admin` flags every `access: "admin"`): refused here, as S7 refuses a game without readers. A display name or
  # username equal (any case) to another account's, or to a word of the answers the scanner already knows, is refused.
  HARVEST_ANSWER_WORDS = %w[admin user password credential claim technique registry capture cracked hash ready running local domain].freeze

  # R2-L3: since JSON keys are read as strings of the answer, the refused list is built from what the scanner knows: every key
  # it pins on an answer, a few ordinary words, and the scenario's own PC names and hosts, room names and log titles (whole, any case).
  HARVEST_PLAIN_WORDS = %w[guest ok true false null storage hid device count profile error message reason status success session].freeze
  HARVEST_SESSION_WORDS = %w[npcId username displayName via portrait kind label access relay host route remote locked].freeze

  def harvest_refused_words
    keys = HARVEST_ANSWER_KEYS + HARVEST_ROW_KEYS + RELAY_FORBIDDEN_KEYS + HARVEST_SESSION_WORDS + OPS_SESSION_KEYS + LOG_ANSWER_KEYS +
           LOG_ROW_KEYS.flatten + CRACK_ROW_KEYS + CRACK_ACCOUNT_KEYS + CRACK_ENTRY_KEYS + CRACK_CREDENTIAL_KEYS + KEYRING_CAPTURE_KEYS
    known = HARVEST_ANSWER_WORDS + HARVEST_PLAIN_WORDS + keys
    names = @priv_pcs.values.flat_map { |pc| [pc['name'], pc['host']] }
    names += @data['rooms'].is_a?(Hash) ? @data['rooms'].values.map { |room| room.is_a?(Hash) ? room['name'] : nil } : []
    names += @data['logSources'].is_a?(Hash) ? @data['logSources'].values.map { |src| src.is_a?(Hash) ? src['title'] : nil } : []
    (known + names).select { |w| w.is_a?(String) && !w.strip.empty? }.map { |w| w.strip.downcase }.to_set
  end

  def check_account_only_words
    refused = harvest_refused_words
    @hv_account_only.each do |id, words|
      mine = [words[:name], words[:user]].compact.map { |w| w.strip.downcase }
      others = @priv_npcs.reject { |other, _| other == id }.flat_map { |_, n| [n['displayName'], n.dig('creds', 'username'), n['id']] }
                         .select { |w| w.is_a?(String) }.map(&:downcase)
      clash = mine.find { |w| refused.include?(w) || others.include?(w) }
      next unless clash

      raise ArgumentError, "account-only NPC #{id} has a display name or username that is also another account's or a word the answers carry " \
                           "(#{refused.include?(clash) ? 'answer word, key, PC, room or log name' : 'another account'}: #{clash}): the scan would flag honest answers; rename it"
    end
  end

  def harvest_begin_scan
    @hv_served_hashes = Set.new # hash record ids a credited collect row named
    @hv_name_earned = Set.new   # account-only ids whose display name has been earned
    @hv_user_earned = Set.new   # account-only ids whose username has been earned
    @hv_shared_seen = Set.new   # [pc id, account-only id] whose sharedTile tile has been served at that PC
    # S5bc R3-SCANNER1: ids of devices the capture shows held (a start item, or a 200 inventory add), until a plant takes them.
    # Limit: a device taken in an earlier capture file is not held here, so a plant of it is flagged.
    @hv_held = Set.new(Array(@data['startItemsInInventory']).filter_map { |i| i['id'] if i.is_a?(Hash) && i['id'].is_a?(String) })
    @hv_acts = Hash.new(0)      # R2-L2: [:collect, pc, account, count] / [:plant, pc, account, device] => acts the capture shows so far
    @hv_relay = {}              # PC id => account id of a proved relay administrator session (R1-L1)
    @hv_relay_signed = {}       # R2-L1: PC id => account id of a proved relay SIGN-IN answer still standing (a desktop keeps the mark only on it)
    @hv_relay_pending = Set.new # R2-L1: [account id, label] of a proved relay sign-in whose label two PCs share (its desktop takes it)
    @hv_invite_listed = Set.new # R2-L1: registry ids of assist invites a 200 GET /keyring listed with the proof held (never taken back)
    @hv_body = nil
    @hv_borrow_seen = Set.new   # PC ids a 200 POST /npc_workaround borrow "done" answer named so far (R1-L7)
    @hv_borrow_handed = Hash.new { |h, k| h[k] = Set.new } # R2-L8: PC id => NPC ids a 200 POST /npc_frustration run handed a borrow at that PC so far
    @hv_borrow_done = Hash.new { |h, k| h[k] = Set.new }   # R2-L8: PC id => NPC ids handed a borrow there when a done answer named the PC
  end

  # A scan needs these readers on the game it was given: the borrow record, and the game's own admin-at-PC check.
  def require_harvest_game_methods
    needed = @hv_borrow_used ? GAME_METHODS_HARVEST.reject { |m| @game.respond_to?(m) } : []
    needed << :account_admin_at? if @hv_relay_possible && !@game.respond_to?(:account_admin_at?, true)
    needed << :credential_proof_holds? if @hv_relay_possible && !@game.respond_to?(:credential_proof_holds?, true)
    return if needed.empty?

    raise ArgumentError, "the game given to the leak scanner lacks #{needed.join(', ')}: a check would be skipped"
  end

  def scan_harvest(body, ctx, row, add)
    note_borrow_handed(body, ctx, row)
    note_harvest_borrow(body, ctx, row)
    note_usb_plant(body, row)
    scan_harvest_keys(body, ctx, add)
    judge_harvest_answer(body, ctx, row, add) if ctx[:harvest]
    note_harvest_keyring(body, ctx, add)
    scan_harvest_strings(body, add)
    note_harvest_login(body, ctx, row)
    scan_account_only(body, ctx, add) unless @hv_account_only.empty?
  end

  # The never-list keys, anywhere. `domain` is shown on a PC object; only `creds.domain` is withheld.
  def scan_harvest_keys(body, ctx, add)
    walk_hashes(body, '$') do |hash, path|
      HARVEST_NEVER_KEYS.each { |key| add.call('harvest_key', "key:#{key}", safe_path("#{path}.#{key}")) if hash.key?(key) }
      add.call('harvest_key', 'key:creds.domain', safe_path("#{path}.creds.domain")) if hash['creds'].is_a?(Hash) && hash['creds'].key?('domain')
      add.call('harvest_key', 'key:hashId', safe_path("#{path}.hashId")) if hash.key?('hashId') && !ctx[:harvest]
    end
  end

  # R1-L6: every answer of the route is judged against the server's closed list. A 200 is the collect itself (judged below);
  # a refusal is exactly its own body. A body that is not parsed (text) is not judged.
  HARVEST_REFUSALS = {
    400 => [{ 'success' => false, 'reason' => 'bad_request' }],
    403 => [{ 'success' => false, 'reason' => 'not_reachable' }],
    422 => [{ 'success' => false, 'reason' => 'locked' }, { 'success' => false, 'reason' => 'not_admin' }]
  }.freeze

  def harvest_refusal_ok?(status, body)
    return false unless body.is_a?(Hash)
    return body.keys == ['error'] && body['error'].is_a?(String) && body['error'].match?(/\AContainer not found: [^\n]{1,40}\z/) if status == 404 # R2-L4

    Array(HARVEST_REFUSALS[status]).include?(body)
  end

  def judge_harvest_answer(body, ctx, row, add)
    return unless body.is_a?(Hash) || body.is_a?(Array)

    failed = false
    outer = add
    add = lambda do |*args|
      failed = true
      outer.call(*args)
    end

    status = row['status']
    unless status.is_a?(Integer) && status == 200
      add.call('harvest_row', 'refusal', '$') unless status.is_a?(Integer) && harvest_refusal_ok?(status, body)
      return
    end
    unless body.is_a?(Hash) && body.keys.sort == HARVEST_ANSWER_KEYS.sort && body['success'] == true && body['keyringRev'].is_a?(String) && body['keyringRev'].match?(HARVEST_REV_FORMAT) &&
           body['pcId'].is_a?(String) && @priv_pcs.key?(body['pcId'])
      add.call('harvest_row', 'answer', '$')
      return
    end
    pc = body['pcId']
    # R1-L11: a collect 200 is credited only when the capture shows an admin session at the PC it names, rows or no rows
    # (a row is flagged on its own, so the answer is named only when it holds none)
    add.call('harvest_unearned', 'answer', '$') if !harvest_pc_admin?(pc) && body['harvested'].blank? && body['held'].blank?
    lists = %w[harvested held].to_h do |list|
      rows = body[list]
      add.call('harvest_row', "answer:#{list}", safe_path("$.#{list}")) unless rows.is_a?(Array)
      [list, rows.is_a?(Array) ? rows : []]
    end
    lists.each do |list, rows|
      rows.each_with_index { |entry, i| judge_harvest_row(entry, safe_path("$.#{list}[#{i}]"), pc, add) }
      ids = rows.filter_map { |entry| entry['npcId'] if entry.is_a?(Hash) }
      add.call('harvest_row', "list:#{list}", safe_path("$.#{list}")) if ids.uniq.size != ids.size
    end
    # R1-L12: the server builds `harvested` as a subset of `held`
    held_ids = lists['held'].filter_map { |entry| entry['npcId'] if entry.is_a?(Hash) }
    add.call('harvest_row', 'list:subset', '$.harvested') unless lists['harvested'].all? { |entry| entry.is_a?(Hash) && held_ids.include?(entry['npcId']) }
    # R2-L2: a collect whose rows were all credited is the act a CRED_COLLECT row shows
    note_admin_collect(pc, lists['harvested'].size) unless failed || lists['harvested'].empty?
  end

  def judge_harvest_row(entry, path, pc, add)
    unless entry.is_a?(Hash) && entry.keys.sort == HARVEST_ROW_KEYS.sort && harvest_row_values_ok?(entry)
      add.call('harvest_row', 'row', path)
      return
    end
    npc = entry['npcId']
    record = harvest_credited?(npc, pc) ? BreakEscape::CachedAccounts.hash_record_id(@data, pc, npc) : :none
    unless record != :none && record == entry['hashId']
      add.call('harvest_unearned', "account:#{npc}", path)
      return
    end
    unless harvest_row_matches_npc?(entry)
      add.call('harvest_row', "values:#{npc}", path)
      return
    end
    @hv_served_hashes << entry['hashId'] if entry['hashId']
    return unless @hv_account_only.key?(npc)

    @hv_name_earned << npc
    @hv_user_earned << npc
    add.call('harvest_row', "account:#{npc}", path) unless entry['portrait'].nil? && entry['avatar'].nil?
  end

  # R1-L8: the values of a credited row are the account's own, as the server builds them (`harvested_rows`): the display
  # name (or the id), the username, the avatar string or nil, the talk portrait; an account-only account shows neither picture.
  def harvest_row_matches_npc?(entry)
    npc = @priv_npcs[entry['npcId']]
    return false unless npc

    only = @hv_account_only.key?(entry['npcId'])
    avatar = only || !npc['avatar'].is_a?(String) ? nil : npc['avatar']
    portrait = only ? nil : BreakEscape::Game.npc_talk_portrait(npc)
    entry['displayName'] == (npc['displayName'] || npc['id']) && entry['username'] == npc.dig('creds', 'username') &&
      entry['avatar'] == avatar && entry['portrait'] == portrait
  end

  def harvest_row_values_ok?(entry)
    %w[npcId displayName username].all? { |k| entry[k].is_a?(String) } && %w[portrait avatar hashId].all? { |k| entry[k].nil? || entry[k].is_a?(String) }
  end

  # Is an admin session earned at this PC now (the S5a step)?
  def harvest_pc_admin?(pc)
    @ops_earned.include?("admin:#{pc}") || @hv_relay.key?(pc)
  end

  # The PC declares the account (a start candidate, or a borrow candidate whose borrow is recorded), and an admin session is
  # earned there now.
  def harvest_credited?(npc, pc)
    return false unless npc.is_a?(String) && pc.is_a?(String) && harvest_pc_admin?(pc)

    @hv_candidates[npc].any? { |declared, after| declared == pc && (after.nil? || harvest_borrowed?(pc, npc)) }
  end

  # R1-L7: a borrow-gated account is credited at a PC only after a 200 borrow "done" answer named that PC earlier in the
  # scan (the capture's order proof), AND the game's own record holds the pair (the floor: the answer does not name the
  # borrower, so the end state says which borrower it was).
  def note_harvest_borrow(body, ctx, row)
    return unless ctx[:npc_workaround] && row['status'].is_a?(Integer) && row['status'] == 200 && body.is_a?(Hash)
    return unless body['pcId'].is_a?(String) && @priv_pcs.key?(body['pcId']) && [true, false].include?(body['guest']) && !body.key?('hasPostit')

    @hv_borrow_seen << body['pcId']
    @hv_borrow_done[body['pcId']].merge(@hv_borrow_handed[body['pcId']])
  end

  # R2-L8: the answer that hands an NPC its run names the NPC and the PC (`answers[].npcId`, `run: { do: "borrow_session", pc }`).
  # A done answer credits only the NPCs handed a borrow at its PC before it. Limit: two NPCs handed a borrow at one PC, one done answer.
  def note_borrow_handed(body, ctx, row)
    return unless ctx[:npc_frustration] && row['status'].is_a?(Integer) && row['status'] == 200 && body.is_a?(Hash) && body['answers'].is_a?(Array)

    body['answers'].each do |answer|
      run = answer.is_a?(Hash) ? answer['run'] : nil
      next unless run.is_a?(Hash) && run['do'] == 'borrow_session' && answer['npcId'].is_a?(String) && run['pc'].is_a?(String) && @priv_pcs.key?(run['pc'])

      @hv_borrow_handed[run['pc']] << answer['npcId']
    end
  end

  def harvest_borrowed?(pc_id, npc_id)
    return false unless @hv_borrow_seen.include?(pc_id) && @hv_borrow_done[pc_id].include?(npc_id)
    return false unless @game.respond_to?(:player_state) && @game.player_state.is_a?(Hash)

    at = @game.player_state['cachedAt']
    pair = BreakEscape::CachedAccounts.pair(pc_id, npc_id)
    at.is_a?(Array) && !pair.nil? && at.include?(pair)
  end

  # A keyring hash row of a harvested record before a credited collect named it is a finding; one of an account-only account
  # earns that account's name and username (the registry row is judged by the older rules).
  # R2-L5: a pair string of a declared candidate is never in an answer; the id, authored label or token of a harvested hash record is
  # not either until a credited collect row has named it (the collect answer that serves the row is judged first, so it is clean).
  def scan_harvest_strings(body, add)
    return if @hv_pair_strings.empty? && @hv_hash_words.empty?

    texts = []
    each_string(body) { |str, path, _owner| texts << [str, path] }
    walk_hashes(body, '$') { |hash, path| hash.each_key { |key| texts << [key.to_s, path] } }
    texts.each do |str, path|
      @hv_pair_strings.each { |pair, owner| add.call('harvest_key', owner, safe_path(path)) if str.include?(pair) }
      @hv_hash_words.each do |id, (pattern, label, token)|
        next if @hv_served_hashes.include?(id)

        # two records of one password (the same shared administrator at two desks) have one token: once either is served it is known
        token = nil if token && @hv_served_hashes.any? { |other| @hv_hash_words[other] && @hv_hash_words[other][2] == token }
        add.call('harvest_hash', "credential:#{id}", safe_path(path)) if str.match?(pattern) || (label && str.strip == label) || (token && str.include?(token))
      end
    end
  end

  def note_harvest_keyring(body, ctx, add)
    entries = keyring_entries_in(body)
    return if entries.nil?

    entries.each_with_index do |entry, i|
      next unless entry.is_a?(Hash) && entry['source'].to_s == 'registry'

      id = entry['id'].to_s
      if @hv_hash_account.key?(id) && @hv_hash_ids.include?(id) && !@hv_served_hashes.include?(id)
        add.call('harvest_hash', "credential:#{id}", "$.entries[#{i}]")
        next
      end
      # R2-L6: a row earns an account-only account's words only as a 200 GET /keyring row of a registry record the game holds
      # the proof of, whose account is that account (an unheld or unknown record is reported by the older rules and earns nothing)
      account = @hv_registry_account[id]
      next unless ctx[:crack_keyring] && @hv_account_only.key?(account) && credential_proof_held_ids&.include?(id) && harvest_row_account(entry) == account

      @hv_name_earned << account
      @hv_user_earned << account
    end
  end

  # R1-L2: a registry keyring row of any kind whose `account` block is exactly an account-only account's (S7's shape) earns both.
  def harvest_row_account(entry)
    block = entry['account']
    return nil unless block.is_a?(Hash) && block['npcId'].is_a?(String) && @hv_account_only.key?(block['npcId'])

    block == crack_account_block(@priv_npcs[block['npcId']]) ? block['npcId'] : nil
  end

  # R1-L2 (decided by the owner): a proved typed sign-in success (200, `success: true`, `via: "password"`, not a relay) earns that
  # account's display name AND username: the server answers so only when the typed username and password both matched, and the
  # player supplied the username. A keyring sign-in (`via: "credential"`) earns the name only.
  def note_harvest_login(body, ctx, row)
    return unless ctx[:login] && row['status'].is_a?(Integer) && row['status'] == 200 && body.is_a?(Hash) && body['success'] == true
    return unless @hv_account_only.key?(body['npcId']) && %w[password credential].include?(body['via'])

    @hv_name_earned << body['npcId']
    @hv_user_earned << body['npcId'] if body['via'] == 'password' && body['relay'] != true
  end

  def scan_account_only(body, ctx, add)
    body = without_shared_tiles(body, ctx) # T1: the one opt-in tile is not judged
    walk_records(body, '$', false) do |rec, path|
      add.call('account_only', "npc:#{rec['id']}/entry", safe_path(path)) if @hv_account_only.key?(rec['id'])
    end
    walk_hashes(body, '$') do |hash, path|
      tiles = hash['loginAccounts']
      list = (tiles.is_a?(Array) ? tiles : []) + (ctx[:login_accounts] && hash.equal?(body) && body['accounts'].is_a?(Array) ? body['accounts'] : [])
      list.each do |tile|
        next unless tile.is_a?(Hash)

        # R1-L13: a tile is any hash with a string value that is an account-only id, under whatever key
        id = tile.values.find { |v| v.is_a?(String) && @hv_account_only.key?(v) }
        add.call('account_only', "npc:#{id}/tile", safe_path("#{path}.loginAccounts")) if id
      end
      # R1-L13: a JSON key is a string of the answer too
      hash.each_key { |key| harvest_judge_string(key.to_s, safe_path(path), add) }
    end
    seen = shared_log_rows(body, ctx)
    each_string(body) do |str, path, _owner|
      row = seen.empty? ? nil : path[/\A\$\.rows\[(\d+)\]/, 1]
      harvest_judge_string(str, safe_path(path), add, row ? seen.fetch(row.to_i, []) : [])
    end
  end

  # T1: the body less each exact shared tile ({ username, displayName } and nothing else) in the sign-in answer of the PC whose
  # `sharedTile` names that account: a room or bootstrap PC object, or a GET /login_accounts answer for that PC. Serving one
  # records [pc, account], which is what lets that PC's log rows name the account afterwards. Nothing is excused at a PC with
  # `loginPicker: false` or with no screen (headless), nor in a remote answer where the PC's policy (or the answer) says the
  # screen is not "tiles". Log rows read before the tile was served are flagged on purpose: nothing had shown the name yet.
  def without_shared_tiles(node, ctx, top: true)
    case node
    when Array then node.map { |v| without_shared_tiles(v, ctx, top: false) }
    when Hash
      out = node.to_h { |k, v| [k, without_shared_tiles(v, ctx, top: false)] }
      pc_id = shared_answer_pc_id(node, ctx, top)
      # A remote sign-in answer shows itself by the request's query or by a key only that shape has (a room PC object has
      # its own `host`, so the keys are read on a /login_accounts answer only).
      remote = ctx[:login_accounts] ? ctx[:remote_query] || %w[remoteScreen headless host].any? { |k| node.key?(k) } : node.key?('remoteScreen')
      tile = node['loginAccounts'].is_a?(Array) && shared_tile_expected(pc_id, node, remote)
      if tile && node['loginAccounts'].include?(tile[:tile])
        @hv_shared_seen << [pc_id, tile[:id]]
        out['loginAccounts'] = out['loginAccounts'].reject { |t| t == tile[:tile] }
      end
      out
    else node
    end
  end

  def shared_answer_pc_id(node, ctx, top)
    return (top ? node['pc_id'] : nil) if ctx[:login_accounts]

    node['id'] if ctx[:room] || ctx[:scenario]
  end

  def shared_tile_expected(pc_id, answer, remote)
    pc = pc_id.is_a?(String) ? @priv_pcs[pc_id] : nil
    return nil unless pc && pc['loginPicker'] != false && !BreakEscape::NetworkModel.headless?(pc)

    npc = BreakEscape::Game.shared_tile_account(@data, pc)
    return nil unless npc && @hv_account_only.key?(npc['id'])

    if remote
      return nil unless answer['remoteScreen'] == 'tiles' && shared_remote_screen(pc) == 'tiles'
    end
    user = npc['creds']['username']
    name = npc['displayName'].is_a?(String) && !npc['displayName'].strip.empty? ? npc['displayName'] : user
    { id: npc['id'], tile: { 'username' => user, 'displayName' => name } }
  end

  # The PC's policy as the server reads it (its own, else the default): only "typed" takes the tiles off the remote screen.
  def shared_remote_screen(pc)
    policies = @data['policies']
    name = pc['policy'].presence || @data['defaultPolicy']
    policy = policies.is_a?(Hash) && name.is_a?(String) ? policies[name] : nil
    policy.is_a?(Hash) && policy['remoteScreen'] == 'typed' ? 'typed' : 'tiles'
  end

  # T1: log row index => the account-only ids its strings may name: the row's `where` is the shown name of PCs that have all
  # served that account's shared tile and would show its name in a log row (not one whose remote screen is "typed").
  def shared_log_rows(body, ctx)
    return {} if @hv_shared_seen.empty? || !ctx[:log_rows] || !body.is_a?(Hash) || !body['rows'].is_a?(Array)

    body['rows'].each_with_index.with_object({}) do |(row, i), out|
      next unless row.is_a?(Hash) && row['where'].is_a?(String)

      pcs = @priv_pcs.select { |id, pc| shared_shown_where(id, pc) == row['where'] }.keys
      ids = @hv_shared_seen.map(&:last).uniq.select do |id|
        !pcs.empty? && pcs.all? { |pc| @hv_shared_seen.include?([pc, id]) && shared_remote_screen(@priv_pcs[pc]) == 'tiles' }
      end
      out[i] = ids unless ids.empty?
    end
  end

  # A log row's `where` for a PC as the server writes it (ops_log_client_thing): its name, or the word "pc" when it has none.
  def shared_shown_where(id, pc)
    name = BreakEscape::OpsLogEvents.object_name({ object: pc }, id)
    [id, id.sub(/\A(?:jack|wifi|implant)_/, '')].include?(name) ? 'pc' : name
  end

  def harvest_judge_string(str, path, add, excused = [])
    @hv_account_only.each do |id, words|
      next if excused.include?(id)

      add.call('account_only', "npc:#{id}/name", path) if !@hv_name_earned.include?(id) && harvest_word?(str, words[:name])
      # R1-L10: the server shows the username normalised (stripped, lower case) in a log row, so it is matched in any case
      add.call('account_only', "npc:#{id}/username", path) if !@hv_user_earned.include?(id) && harvest_word?(str, words[:user], ignore_case: true)
    end
  end

  def harvest_word?(str, word, ignore_case: false)
    return false unless word.is_a?(String) && !word.empty?

    str.match?(Regexp.new("(?<![A-Za-z0-9_])#{Regexp.escape(word)}(?![A-Za-z0-9_])", ignore_case ? Regexp::IGNORECASE : 0))
  end

  # Ruling B (R4-2a split): a relay session of an administrator account at a PC that admits it is admin. Allowed only when
  # the answer is where the server shows a relay (R1-L4): the 200 relay sign-in answer (the body itself) or the 200 desktop
  # answer of that PC (`session`, with the PC the container id names and the label that PC carries); the session carries no
  # `remote`, `footholdId`, `fromPcId` or `locked`; the scenario's registry holds an assist invite for that account connecting
  # to that PC whose proof the GAME says holds (R1-L5); the scenario marks the account `creds.admin: true`; the PC admits it;
  # and the GAME's own account_admin_at? agrees. With no game to read, any doubt about the PC, or a missing piece, it is not
  # allowed.
  RELAY_FORBIDDEN_KEYS = %w[remote footholdId fromPcId locked].freeze

  def relay_admin_proved?(hash, ctx)
    !relay_admin_pc(hash, ctx).nil?
  end

  # The PC a proved relay session is at, else nil.
  def relay_admin_pc(hash, ctx)
    return nil unless hash.is_a?(Hash) && hash['via'] == 'credential' && hash['kind'] == 'assist_invite' && hash['npcId'].is_a?(String)
    return nil unless @game.respond_to?(:account_admin_at?, true) && @game.respond_to?(:credential_proof_holds?, true)
    return nil unless ctx[:status].is_a?(Integer) && ctx[:status] == 200 && RELAY_FORBIDDEN_KEYS.none? { |key| hash[key] }

    pc_id = relay_session_pc(hash, ctx)
    pc = pc_id && @priv_pcs[pc_id]
    npc = @priv_npcs[hash['npcId']]
    return nil unless pc && npc && npc.dig('creds', 'admin') == true
    return nil unless BreakEscape::CredentialModel.pc_admits_account?(pc, npc)

    invited = BreakEscape::CredentialModel.registry(@data).any? do |id, entry|
      entry.is_a?(Hash) && entry['kind'] == 'assist_invite' && entry['connectsTo'].to_s == pc_id &&
        BreakEscape::CredentialModel.account_npc(@data, entry['account'])&.dig('id') == npc['id'] &&
        @hv_invite_listed.include?(id.to_s) && @game.send(:credential_proof_holds?, id, entry) == true
    end
    return nil unless invited && @game.send(:account_admin_at?, npc, pc) == true
    # R2-L1: a desktop answer proves nothing by itself: a relay sign-in of this account at this PC must stand earlier
    # (or be pending under the label the PCs share)
    return nil if ctx[:container] && !(@hv_relay_signed[pc_id] == npc['id'] || @hv_relay_pending.include?([npc['id'], hash['host']]))

    pc_id
  end

  # R1-L4, R1-L14: the relay sign-in answer names its PC by a label no other PC shares; a desktop answer names it by the
  # container id, and the label it carries must be that PC's own.
  def relay_session_pc(hash, ctx)
    label = hash['host']
    return nil unless label.is_a?(String) && @hv_body.is_a?(Hash)

    if ctx[:login] && hash.equal?(@hv_body) && @hv_body['success'] == true
      @ops_host_by_label[label]
    elsif ctx[:container] && hash.equal?(@hv_body['session'])
      pc = @priv_pcs[ctx[:container]]
      own = pc.is_a?(Hash) ? (pc['host'].presence || pc['name']) : nil
      own == label ? ctx[:container] : nil
    end
  end

  # R1-L1: a proved relay administrator session is the mark `@hv_relay[pc] = account` (never the `admin:<pc>` step, which keyboard-only
  # allowances read). It opens what an admin session opens for the collect and the profile reach, and is taken back wherever the
  # admin step is (end_priv_session), by a later sign-in that could be about the PC, by a desktop answer of the PC that does not show
  # the same relay admin, and by a bootstrap.
  def note_relay_mark(body, ctx)
    if ctx[:scenario]
      @hv_relay.clear
      @hv_relay_signed.clear
      @hv_relay_pending.clear
    end
    return unless body.is_a?(Hash)

    note_invite_listed(body, ctx)
    session = ctx[:login] ? body : (ctx[:container] ? body['session'] : nil)
    return unless session.is_a?(Hash) && session['relay'] == true && session['access'] == 'admin'

    pc = relay_admin_pc(session, ctx)
    if pc
      @hv_relay[pc] = session['npcId']
      if ctx[:login]
        @hv_relay_signed[pc] = session['npcId']
      else # the desktop that took a pending sign-in (shared label) now stands on it
        @hv_relay_signed[pc] = session['npcId']
        @hv_relay_pending.delete([session['npcId'], session['host']])
      end
    elsif ctx[:login] && hash_relay_label_shared?(session['host']) && session['npcId'].is_a?(String)
      @hv_relay_pending << [session['npcId'], session['host']] if relay_invite_listed?(session['npcId'], nil) && relay_admin_shape?(session, ctx)
    end
  end

  # R2-L1: the mark and the sign-in it stands on go together, wherever the mark is taken back.
  def drop_relay_mark(pc)
    @hv_relay.delete(pc)
    @hv_relay_signed.delete(pc)
  end

  # R2-L1: a 200 GET /keyring that lists an assist invite whose proof the game holds proves the player held the invite then.
  def note_invite_listed(body, ctx)
    return unless ctx[:crack_keyring]

    held = credential_proof_held_ids
    return if held.nil?

    Array(keyring_entries_in(body)).each do |entry|
      next unless entry.is_a?(Hash) && entry['source'].to_s == 'registry' && entry['kind'] == 'assist_invite'

      id = entry['id'].to_s
      @hv_invite_listed << id if held.include?(id)
    end
  end

  # A sign-in label that more than one PC carries (the sign-in answer names no PC then).
  def hash_relay_label_shared?(label)
    return false unless label.is_a?(String)

    @priv_pcs.count { |_, pc| (pc['host'].presence || pc['name']) == label } > 1
  end

  # An invite of the account (for the PC, or any PC when nil) listed earlier by the keyring with the proof held.
  def relay_invite_listed?(npc_id, pc_id)
    BreakEscape::CredentialModel.registry(@data).any? do |id, entry|
      entry.is_a?(Hash) && entry['kind'] == 'assist_invite' && (pc_id.nil? || entry['connectsTo'].to_s == pc_id) &&
        BreakEscape::CredentialModel.account_npc(@data, entry['account'])&.dig('id') == npc_id && @hv_invite_listed.include?(id.to_s)
    end
  end

  # The shape and scenario checks of a relay admin session that do not need its PC: the invite's proof, `creds.admin`.
  def relay_admin_shape?(hash, ctx)
    return false unless hash.is_a?(Hash) && hash['via'] == 'credential' && hash['kind'] == 'assist_invite' && hash['npcId'].is_a?(String)
    return false unless @game.respond_to?(:account_admin_at?, true) && @game.respond_to?(:credential_proof_holds?, true)

    ctx[:status].is_a?(Integer) && ctx[:status] == 200 && RELAY_FORBIDDEN_KEYS.none? { |key| hash[key] } && @priv_npcs[hash['npcId']]&.dig('creds', 'admin') == true
  end

  # a desktop answer of the PC: the mark stays only when it shows the same relay admin
  def keep_relay_mark?(pc, session)
    held = @hv_relay[pc]
    held && session.is_a?(Hash) && session['relay'] == true && session['access'] == 'admin' && session['npcId'] == held
  end
end
