#!/usr/bin/env bash
# render.sh <edit.json> <aspect: 16:9|9:16|1:1> [--final]
# sync assets -> lint -> silent Remotion render -> audio mix -> two-pass loudnorm (-14 LUFS) -> AAC mux with limiter + delivered-file loudness/true-peak check (fails if TP >= -1 or LUFS off) -> .srt -> contact sheet.
# Everything runs under nice -n 19 with Remotion concurrency 1 (captures share this machine); BE_CONCURRENCY=2 raises it.
# The mission comes from the edit list's "mission" field (m01, m02 ...): takes are read from video_out/<mission>/takes,
# mission "shared" (bumpers, tools/video/edits/bumpers/) needs no takes and writes to video_out/shared/renders/;
# outputs go to video_out/<mission>/renders/<edit id>_<aspect>.{mp4,srt,contact.png}.
# Env: BE_VIDEO_SCRATCH (scratch dir, deleted at the end), BE_RENDER_DIR (output dir override), BE_TAKES_DIR (takes dir override), BE_CONCURRENCY.
set -euo pipefail
EDIT=${1:?usage: render.sh <edit.json> <aspect> [--final]}; ASPECT=${2:?aspect 16:9|9:16|1:1}; FINAL=${3:-}
HERE=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$HERE/../../.." && pwd)
EDIT=$(cd "$(dirname "$EDIT")" && pwd)/$(basename "$EDIT")
case "$ASPECT" in 16:9|9:16|1:1) ;; *) echo "bad aspect $ASPECT" >&2; exit 2;; esac
INFO="node scripts/edit-info.mjs $EDIT"   # reads the edit list with presets resolved
ID=$(cd "$HERE" && $INFO id)
TAG=${ID}$(cd "$HERE" && $INFO sep)${ASPECT/:/x}   # file_sep in the edit list (bumpers use "-")
MISSION=$(cd "$HERE" && $INFO mission) || { echo 'edit list has no "mission" field (for example "mission": "m01", or "shared" for bumpers)' >&2; exit 1; }
TAKES=${BE_TAKES_DIR:-$REPO/video_out/$MISSION/takes}   # may not exist (shared bumpers have no takes)
OUT=${BE_RENDER_DIR:-$REPO/video_out/$MISSION/renders}; mkdir -p "$OUT"
SCR=${BE_VIDEO_SCRATCH:-${TMPDIR:-/tmp}/be-render-$$}; mkdir -p "$SCR"
N="nice -n 19"
cd "$HERE"
[ -d node_modules ] || { echo "run: nice -n 19 npm install" >&2; exit 1; }
echo "mission $MISSION: takes $TAKES, output $OUT"
echo "== sync";  $N node scripts/sync-assets.mjs --takes-dir "$TAKES"
echo "== lint";  $N node scripts/lint-edit.mjs "$EDIT" --takes-dir "$TAKES" $FINAL
echo "== render"; $N node scripts/render.mjs "$EDIT" "$ASPECT" "$SCR/$TAG.silent.mp4"
echo "== audio";  $N node scripts/mix-audio.mjs "$EDIT" "$SCR/$TAG.mix.wav" --takes-dir "$TAKES"
$N node scripts/loudnorm.mjs "$SCR/$TAG.mix.wav" "$SCR/$TAG.norm.wav" "$($INFO target_lufs)" "$($INFO true_peak)" "$($INFO norm_mode)"
echo "== mux"
$N node scripts/encode-audio.mjs "$SCR/$TAG.silent.mp4" "$SCR/$TAG.norm.wav" "$OUT/$TAG.mp4" "$($INFO target_lufs)" "$($INFO true_peak)" "$($INFO norm_mode)"
echo "== srt + contact sheet"
$N node scripts/make-srt.mjs "$EDIT" "$OUT/${ID}.srt" --takes-dir "$TAKES"
# contact sheet: 30 frames spread over the whole video (1 per second for 30 s, 1 per 2 s for 60 s)
CFPS=$(node -e "console.log(Math.min(1, 30 / $($INFO length)))")
$N ffmpeg -v error -y -i "$OUT/$TAG.mp4" -vf "fps=$CFPS,scale=384:-2:flags=neighbor,tile=6x5:padding=4:color=black" -frames:v 1 "$OUT/$TAG.contact.png"
echo "done: $OUT/$TAG.mp4"
rm -rf "$SCR"
