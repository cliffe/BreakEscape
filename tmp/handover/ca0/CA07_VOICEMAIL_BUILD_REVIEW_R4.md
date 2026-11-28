# ca07 voicemail build review R4 (delta, 8d04855e9)

Verdict: m-2 resolved. 0 B, 0 M, 1 m (optional).

## 1. m-2
Regex: `/#\s*set_global\s*:\s*#{Regexp.escape(name)}(?![\w])/` (pretext.rb:581).
Run in Ruby against name `vm_never`:
- `# set_global:vm_never` matches (spaced form).
- `#set_global:vm_never:true` matches (name:value form).
- `#set_global: vm_never` matches.
- `#set_global:vm_never_other:true` does not match (longer name).
- `#set_global:vm_never=true` and a trailing newline match.
Regexp.escape: name `a.b` matches `a.b` and not `aXb`, so special characters are literal.
`(?![\w])` cannot miss a valid tag: a tag name is followed by `:`, whitespace, `#`, end of line or end of file, none of which is a word character. Ruby's `\w` is ASCII-only, which matches ink identifiers. It does stop a name from being matched as a prefix of a hyphenated name (`vm-x` would still match `vm`), but globals are identifiers, so this is not reachable.

## 2. Second caller
`lockout_release` (pretext.rb:548) and `global_value_used?` (triage.rb:647) share the function. The wider match only adds the spaced form and removes prefix false positives. For lockouts that means a lockout released by `foo` is no longer treated as released by an ink tag that sets `foo_bar` (the warning now fires correctly), and `# set_global:foo` now counts as releasing it. Both are the intended direction. Corpus check: all ink tags in scenarios use the unspaced form, so no existing scenario's result changes except through the prefix fix. Caller-side comments at pretext.rb:557 and triage.rb:645 still say `#set_global:name` only.

## 3. New test
Reverted the fix locally (back to `include?("#set_global:#{name}")`) and ran test/js/validator-social-triage-voicemail-voice.test.mjs: test 10 "R3 m-2" fails (11 pass, 1 fail). With the fix: 12/12 pass. File restored; the worktree is clean for pretext.rb.
The second half of the test (`vm_never_other` gives no warning) would also fail under the old code only if the old code false-matched, which it did not (old `include?` on `#set_global:vm_never` does match `#set_global:vm_never_other`, so it did false-match); the first half fails under the old code because of the space. Both halves cover the change.

## Findings
- m-1 (optional) pretext.rb:581: `\s*` can span newlines, so `#` at the end of a line followed by `set_global:name` on the next line would match. Fix: use `[ \t]*` in place of `\s*`. Not reachable in practice; leave unless touching the line.
- Take-script 450 ms wait vs the 400 ms guard: fine, as accepted in R3.
