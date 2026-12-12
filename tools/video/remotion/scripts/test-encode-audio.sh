#!/usr/bin/env bash
# test-encode-audio.sh <delivered.mp4> <workdir> [I] [TP] : rerun the audio tail of render.sh (wav -> encode-audio.mjs) on an existing render without Remotion.
# Prints the delivered file's loudness and true peak before and after. Never writes next to the input.
set -euo pipefail
SRC=${1:?mp4}; W=${2:?workdir}; I=${3:--14}; TP=${4:--1.5}; HERE=$(cd "$(dirname "$0")" && pwd); mkdir -p "$W"; B=$(basename "$SRC" .mp4)
m() { nice -n 19 ffmpeg -hide_banner -nostats -i "$1" -af ebur128=peak=true -f null - 2>&1 | sed -n '/Summary/,$p' | grep -E "^\s+(I:|Peak:)" | tr -s ' ' | tr '\n' ' '; echo; }
echo "before $B: $(m "$SRC")"
nice -n 19 ffmpeg -v error -y -i "$SRC" -an -c:v copy "$W/$B.silent.mp4"
nice -n 19 ffmpeg -v error -y -i "$SRC" -vn -ar 48000 -c:a pcm_s16le "$W/$B.norm.wav"
nice -n 19 node "$HERE/encode-audio.mjs" "$W/$B.silent.mp4" "$W/$B.norm.wav" "$W/$B.out.mp4" "$I" "$TP"
echo "after  $B: $(m "$W/$B.out.mp4")"
