#!/usr/bin/env bash
# BE0 PR sweep in one call (owner yes, 20 Dec): verdicts + CI, delete landed
# remote branches, disk + tmp/delete + worktree cleanup, one handover log line,
# then the few things that need BE0's judgement. Never merges, closes or
# force-pushes anything.
#
#   tools/pr-sweep.sh           print every step, then the "needs judgement" list
#   tools/pr-sweep.sh --quiet   for a system timer: step output goes to
#                               tmp/handover/ac0/sweep.last.out; prints nothing
#                               and exits 0 unless something new needs judgement
#
# Needs judgement (each item is reported once until it clears; new ones are
# appended to tmp/handover/ac0/sweep.ACTION, which BE0's cron reads and then
# moves to tmp/delete/):
#   - bot:red, bot:conflict or a failed GitHub check on an open PR whose stream
#     looks offline (its pr-verdicts.state.<stream> is missing or older than
#     SWEEP_OFFLINE_MIN minutes, default 60);
#   - an open non-dependabot PR without a Stream: line;
#   - a needs-owner PR whose files include no hard owner-only path (it may be
#     clearable; Gemfile, Gemfile.lock and mission.json need a look at the lines);
#   - an engine landing (last 24 h, older than SWEEP_NOTIFY_GRACE_MIN, default
#     60) whose Notify: streams have not polled the notice, or that has no
#     Notify: line at all (someone should decide who to tell). That second
#     check skips PRs opened before the Notify rule landed
#     (SWEEP_NOTIFY_RULE_SINCE, default 2026-12-21T12:00:00Z) and PRs whose
#     body says "Notify: none" (nobody needs telling);
#   - a name on such a landing's Notify: line that is no known stream (no fetched
#     PR has it as Stream:, and it has no pr-verdicts.state.<name> file).
#     Text in ( ) or [ ] on a Notify: line is ignored.
#
# Landed-branch rule (AGENTS.md safe methods): a merged PR's remote branch is
# deleted only if its head oid is an ancestor of origin/main. main, dependabot/*
# and branches of open PRs are never touched.
#
# Env (tests): PR_GH (gh binary), PR_TOOLS_ROOT (main checkout).
set -uo pipefail
# Standard-library Ruby only: drop Bundler's environment, which `bundle exec`
# (CI's node job, a bin/ wrapper) would pass to every ruby call below.
unset RUBYOPT RUBYLIB BUNDLE_GEMFILE BUNDLE_BIN_PATH BUNDLER_SETUP BUNDLER_VERSION
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
M=${PR_TOOLS_ROOT:-$(cd "$here" && cd "$(git rev-parse --git-common-dir)/.." && pwd)}
GH=${PR_GH:-gh}
REPO=cliffe/BreakEscape
DIR=$M/tmp/handover/ac0
LOG=$DIR/HANDOVER_2026-11-27.md
ACTION=$DIR/sweep.ACTION
SEEN=$DIR/sweep.action.seen
quiet=0
case "${1:-}" in
  --quiet) quiet=1 ;;
  "") ;;
  *) echo "usage: $0 [--quiet]" >&2; exit 2 ;;
esac
cd "$M" || exit 1
mkdir -p "$DIR"
exec 3>&1
[ $quiet = 1 ] && exec >"$DIR/sweep.last.out" 2>&1

echo "=== verdicts"
verdicts=$("$here/pr-verdicts.sh" all 2>&1)
echo "$verdicts"

git fetch -q origin main
main=$(git rev-parse --short=10 origin/main)
# Keep the shared checkout's local main level with origin (ff-only; refuses safely on any clash).
if [ "$(git symbolic-ref --short HEAD 2>/dev/null)" = main ]; then
  git merge -q --ff-only origin/main >/dev/null 2>&1 && echo "local main -> $main" || echo "local main: ff-only refused, left as is"
fi

# PR JSON goes through files: one argv string is capped at 128 KB.
open_json=$(mktemp); merged_json=$(mktemp)
trap 'rm -f "$open_json" "$merged_json"' EXIT
gh_ok=1
"$GH" pr list --repo "$REPO" --state open --limit 100 \
  --json number,isDraft,labels,body,headRefOid,headRefName,baseRefName,title,author,files,statusCheckRollup > "$open_json" || gh_ok=0
# A busy day lands 150 PRs: ask for the last 25 hours by time, not the newest N.
since=$(date -u -d '25 hours ago' +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -v-25H +%Y-%m-%dT%H:%M:%SZ 2>/dev/null)
[ -n "$since" ] || { echo "date cannot count back 25 hours; nothing done"; exit 0; }
"$GH" pr list --repo "$REPO" --state merged --limit 300 --search "merged:>=$since" \
  --json number,headRefName,body,mergedAt,createdAt,files,title > "$merged_json" || gh_ok=0
if [ $gh_ok = 0 ]; then
  echo "gh pr list failed; skipping branch cleanup and judgement"
  echo '[]' > "$open_json"; echo '[]' > "$merged_json"
fi

echo "=== landed branches (origin/main $main)"
open_refs=$(ruby -rjson -e 'JSON.parse(File.read(ARGV[0])).each { |p| puts p["headRefName"] }' "$open_json")
# GitHub closes every open PR whose base branch is deleted: keep those bases.
open_bases=$(ruby -rjson -e 'JSON.parse(File.read(ARGV[0])).each { |p| puts "#{p["baseRefName"]} ##{p["number"]}" }' "$open_json")
remote_heads=$(git ls-remote --heads origin | awk '{sub("refs/heads/","",$2); print $2" "$1}')
deleted=()
while read -r num ref; do
  [ -z "$ref" ] && continue
  case "$ref" in main|dependabot/*) continue ;; esac
  grep -qxF "$ref" <<<"$open_refs" && continue
  stacked=$(awk -v r="$ref" '$1==r {printf "%s%s", sep, $2; sep=" "}' <<<"$open_bases")
  if [ -n "$stacked" ]; then echo "kept #$num $ref: base of open PR $stacked (retarget to main first)"; continue; fi
  oid=$(awk -v r="$ref" '$1==r {print $2}' <<<"$remote_heads")
  [ -z "$oid" ] && continue                       # already gone
  git cat-file -e "$oid" 2>/dev/null || git fetch -q origin "$ref" || continue
  if git merge-base --is-ancestor "$oid" origin/main; then
    git push -q --force-with-lease="refs/heads/$ref:$oid" origin ":refs/heads/$ref" && deleted+=("#$num $ref") && echo "deleted #$num $ref"
  else
    echo "kept #$num $ref (head not in main)"
  fi
done < <(ruby -rjson -e 'JSON.parse(File.read(ARGV[0])).each { |p| puts "#{p["number"]} #{p["headRefName"]}" }' "$merged_json")
[ ${#deleted[@]} -eq 0 ] && echo "none"

echo "=== cleanup"
free=$(df -h /home | awk 'NR==2 {print $4}')
echo "/home free: $free"
[ -x tools/empty-tmp-delete.sh ] && tools/empty-tmp-delete.sh --apply 2>&1 | tail -2
[ -x tools/wt-clean.sh ] && tools/wt-clean.sh --apply 2>&1 | tail -3

echo "=== open PRs"
ruby -rjson -e '
  JSON.parse(File.read(ARGV[0])).first(30).each do |p|
    s = p["body"].to_s[/^Stream:\s*(\S+)/i, 1] || "NO-STREAM"
    puts "##{p["number"]} #{s} #{p["headRefOid"].to_s[0, 10]} #{p["isDraft"] ? "draft " : ""}[#{p["labels"].map { |l| l["name"] }.join(",")}] #{p["title"].to_s[0, 50]}"
  end' "$open_json"

stamp=$(date +%H:%M)
if [ "$(head -n1 <<<"$verdicts")" = "no new verdicts" ] && [ ${#deleted[@]} -eq 0 ]; then
  summary="no new verdicts, no landings"
else
  summary="new verdicts (see sweep output); deleted: ${deleted[*]:-none}"
fi
echo "PR sweep $stamp (sweep.sh): main $main; $summary; /home $free free." >> "$LOG"
echo "=== logged: PR sweep $stamp"

[ $gh_ok = 1 ] || exit 0

# --- Needs judgement. Prints "KEY<TAB>text" for every current item.
items=$(ruby -rjson -rtime -e '
  open, merged, dir, offline_min, grace_min = ARGV[0], ARGV[1], ARGV[2], ARGV[3].to_i, ARGV[4].to_i
  rule_since = begin
    Time.parse(ARGV[5])
  rescue ArgumentError
    warn "SWEEP_NOTIFY_RULE_SINCE unreadable; no-Notify check off"
    Time.now + 86_400
  end
  now = Time.now
  stream_of = ->(b) { b.to_s[/^Stream:\s*(\S+)/i, 1] }
  # Notify: drop ( ) and [ ] text, nested too; an unclosed bracket drops the rest.
  # Keep identical in pr-sweep.sh and pr-verdicts.sh.
  unbracket = lambda do |text|
    t = text.to_s.dup
    nil while t.gsub!(/\([^()\[\]]*\)|\[[^()\[\]]*\]/, " ")
    t.sub(/[(\[].*/, "")
  end
  notify_line = ->(b) { (l = b.to_s[/^Notify:[ \t]*(.*)$/i, 1]) && unbracket.(l) }
  notify_of = ->(b) { notify_line.(b).to_s.split(/[,\s]+/).grep(/\A[A-Za-z0-9_-]+\z/).grep_v(/\A(none|-+)\z/i) }
  state_of = lambda do |s|
    Dir.glob(File.join(dir, "pr-verdicts.state.*")).find { |f| File.basename(f).sub("pr-verdicts.state.", "").casecmp?(s) }
  end
  online = ->(s) { (f = state_of.(s)) && (now - File.mtime(f)) < offline_min * 60 }
  hard = %r{\A(db/migrate/|test/dummy/db/schema\.rb\z|scenarios/ca_(pre|post)_)}
  soft = %r{\A(Gemfile|Gemfile\.lock|scenarios/[^/]+/mission\.json)\z}
  engine = %r{\A(public/break_escape/js/|app/|lib/|config/)}
  out = []
  JSON.parse(File.read(open)).each do |p|
    n = p["number"]; head = p["headRefOid"].to_s[0, 10]
    labels = p["labels"].map { |l| l["name"] }
    s = stream_of.(p["body"])
    bot = p["author"].to_h["login"].to_s.include?("dependabot") || p["headRefName"].to_s.start_with?("dependabot/")
    if s.nil?
      out << ["nostream:#{n}", "##{n} has no Stream: line (#{p["title"].to_s[0, 50]})"] unless bot
    else
      bad = labels.select { |l| %w[bot:red bot:conflict].include?(l) }
      failed = (p["statusCheckRollup"] || []).select { |c| %w[FAILURE TIMED_OUT ERROR].include?((c["conclusion"] || c["state"]).to_s.upcase) }
      bad << "CI failed (#{failed.map { |c| c["name"] || c["context"] }.compact.first(3).join(", ")})" unless failed.empty?
      if !bad.empty? && !online.(s)
        out << ["stuck:#{n}:#{head}:#{bad.sort.join(",")}", "##{n} #{bad.join(", ")}; stream #{s} looks offline (no poll for #{offline_min} min)"]
      end
    end
    if labels.include?("needs-owner")
      files = (p["files"] || []).map { |f| f["path"] }
      unless files.any? { |f| f =~ hard }
        look = files.grep(soft)
        why = look.empty? ? "touches no owner-only path" : "check the lines in #{look.join(", ")}"
        out << ["owner:#{n}:#{head}", "##{n} needs-owner may be clearable: #{why}"]
      end
    end
  end
  # Known streams: a Stream: line on a fetched PR, or a poll state file.
  # state.all is the sweep polling for everyone, not a stream.
  known = (JSON.parse(File.read(open)) + JSON.parse(File.read(merged))).filter_map { |p| stream_of.(p["body"]) }
  known += Dir.glob(File.join(dir, "pr-verdicts.state.*")).map { |f| File.basename(f).sub("pr-verdicts.state.", "") } - ["all"]
  known = known.map(&:upcase)
  JSON.parse(File.read(merged)).each do |p|
    at = (Time.parse(p["mergedAt"].to_s) rescue nil)
    next unless at && now - at < 86_400 && now - at > grace_min * 60
    next unless (p["files"] || []).any? { |f| f["path"] =~ engine }
    n = p["number"]
    line = notify_line.(p["body"])
    next if line && line.strip =~ /\A(none|-)\W*\z/i # "Notify: none": nobody, on purpose
    streams = notify_of.(p["body"])
    if streams.empty?
      opened = (Time.parse(p["createdAt"].to_s) rescue nil)
      next unless opened && opened >= rule_since
      out << ["engine:#{n}", "##{n} engine landing with no Notify: line: decide who to tell"]
      next
    end
    streams.uniq(&:upcase).each do |s|
      unless known.include?(s.upcase)
        out << ["unknown:#{n}:#{s.upcase}", "##{n} Notify names #{s.upcase}, not a known stream (typo?)"]
        next
      end
      f = state_of.(s)
      told = f && File.readlines(f).any? { |l| l.start_with?("N##{n}\t") }
      out << ["notify:#{n}:#{s.upcase}", "##{n} engine landing: Notify stream #{s} has not seen it"] unless told
    end
  end
  out.each { |k, t| puts "#{k}\t#{t}" }
' "$open_json" "$merged_json" "$DIR" "${SWEEP_OFFLINE_MIN:-60}" "${SWEEP_NOTIFY_GRACE_MIN:-60}" "${SWEEP_NOTIFY_RULE_SINCE:-2026-12-21T12:00:00Z}") || {
  # Keep the seen list: wiping it would re-report every open item next time.
  echo "sweep: judgement step failed; seen list kept" | tee /dev/fd/3
  exit 0
}

touch "$SEEN"
new=$(awk -F'\t' 'FILENAME == ARGV[1] {seen[$1]=1; next} !($1 in seen)' "$SEEN" - <<<"$items" | sed '/^$/d')
printf '%s\n' "$items" | cut -f1 | sed '/^$/d' > "$SEEN"   # forget cleared items so they can come back

echo "=== needs judgement"
if [ -n "$items" ]; then cut -f2- <<<"$items"; else echo "nothing"; fi

[ -z "$new" ] && exit 0
{
  echo "## sweep $(date '+%Y-%m-%d %H:%M')"
  cut -f2- <<<"$new" | sed 's/^/- /'
} >> "$ACTION"
if [ $quiet = 1 ]; then
  echo "sweep: new items in $ACTION" >&3
  cut -f2- <<<"$new" | sed 's/^/- /' >&3
fi
exit 0
