#!/usr/bin/env bash
# architect_voice_fx_t13d.sh: the Architect's trailer voice for the re-taken call (t13d), after the m07
# taunt_t30 cut (commit 16ae5750b): the two old lines are one, "Don't look for the trace. I prefer to watch."
# Same chain and level rules as architect_voice_fx.sh (which stays as it is for t13c): the clean TTS clips go
# through tools/video/takes/m02/ghost_voice_fx.sh 'line' (variant B, see its header), and the processed lines
# replace the take's own audio at the clips' own places in the take.
#
# Unlike the t13c script the places and levels are not hard-coded: they are found here.
#   place  envelope cross-correlation of the clean clip against the take's audio (log RMS, 5 ms steps,
#          z-scored), best lag over the whole take (the opener is searched before the "Four fires" line); r is printed
#   level  the take line's integrated LUFS (stereo) and sample peak, measured over the clip's window in the take
# Windows silenced in the take's own audio: from 50 ms before each clip to the clip end + 0.5 s (the processed
# line is padded 0.6 s and has a slapback tail); the ring and the narrator stay as the take has them.
# The take's silence at every window edge is reported (momentary RMS in dBFS) so a click is visible.
#
#   opener  "Don't look for the trace. I prefer to watch."   clean d594b727... (4.46 s)
#   ending  "Four fires tonight, and only one of you. ..."    clean 410f1532... (#delivery tagged)
#
# Usage: architect_voice_fx_t13d.sh [takes_dir]     (default ~/video-takes-local/m07/takes)
# Writes t13d_architect_call_fx.trimmed.mkv (+ markers.json copy) beside t13d_architect_call.trimmed.mkv.
# Audio-only encode, picture stream copy, under nice -n 19. Reads tts_cache clean/ only; never writes tts_cache.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); repo=$(cd "$here/../../../.." && pwd)
ghost=$repo/tools/video/takes/m02/ghost_voice_fx.sh
cache=$repo/tts_cache/m07_architects_gambit
[ -d "$cache" ] || cache=/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tts_cache/m07_architects_gambit
[ -d "$cache/clean" ] && cache=$cache/clean
OPEN_CLIP=${OPEN_CLIP:-$cache/d594b727641683d32ae17edde6e051e1.mp3}
FIRES_CLIP=${FIRES_CLIP:-$cache/410f1532c29f0d5ecc815ff2fc661dd1.mp3}
takes=${1:-$HOME/video-takes-local/m07/takes}
src=$takes/t13d_architect_call.trimmed.mkv; dst=$takes/t13d_architect_call_fx.trimmed.mkv
[ -f "$src" ] || { echo "no $src" >&2; exit 1; }
for c in "$OPEN_CLIP" "$FIRES_CLIP"; do [ -f "$c" ] || { echo "no clean clip $c" >&2; exit 1; }; done
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT

# decode take and clips to mono 16 kHz float for the correlation
dec() { nice -n 19 ffmpeg -v error -y -i "$1" -ac 1 -ar 16000 -f f32le "$2"; }
dec "$src" "$tmp/take.f32"; dec "$OPEN_CLIP" "$tmp/open.f32"; dec "$FIRES_CLIP" "$tmp/fires.f32"
eval "$(python3 - "$tmp" <<'PY'
import sys, numpy as np
d = sys.argv[1]
def env(p):
    x = np.fromfile(p, dtype='<f4'); n = 80  # 5 ms at 16 kHz
    k = len(x) // n; e = np.sqrt((x[:k*n].reshape(k, n) ** 2).mean(1) + 1e-10)
    return 20 * np.log10(e)
def best(take, clip, hi=None):
    m = len(clip); c = (clip - clip.mean()) / (clip.std() + 1e-9)
    top = len(take) - m if hi is None else min(len(take) - m, hi)
    rs = []
    for i in range(0, top + 1):
        w = take[i:i+m]; s = w.std()
        rs.append(0.0 if s < 1e-6 else float(((w - w.mean()) / s * c).mean()))
    i = int(np.argmax(rs)); return i * 0.005, rs[i]
take = env(d + '/take.f32'); op = env(d + '/open.f32'); fi = env(d + '/fires.f32')
fa, fr = best(take, fi)
oa, orr = best(take, op, hi=int((fa - len(op) * 0.005 + 0.5) / 0.005))
print(f"OPEN_AT={oa:.3f}; OPEN_R={orr:.3f}; FIRES_AT={fa:.3f}; FIRES_R={fr:.3f}; OPEN_DUR={len(op)*0.005:.3f}; FIRES_DUR={len(fi)*0.005:.3f}")
PY
)"
echo "opener: clip t=0 at ${OPEN_AT} s (r=${OPEN_R}); ending: clip t=0 at ${FIRES_AT} s (r=${FIRES_R})" >&2

# take line level over the clip's window: integrated (stereo) and sample peak
lvl() { # at dur -> "LUFS PEAK"
  local i p
  i=$(nice -n 19 ffmpeg -hide_banner -nostats -ss "$1" -t "$2" -i "$src" -vn -af "aresample=48000,aformat=channel_layouts=stereo,ebur128" -f null - 2>&1 | awk '/Integrated loudness/{f=1} f&&/ I:/{print $2; exit}')
  p=$(nice -n 19 ffmpeg -hide_banner -nostats -ss "$1" -t "$2" -i "$src" -vn -af "aresample=48000,aformat=channel_layouts=stereo,astats=metadata=1:reset=0" -f null - 2>&1 | awk '/Peak level dB/{v=$NF} END{print v}')
  python3 -c "import sys;print(sys.argv[1], round(10**(float(sys.argv[2])/20),3))" "$i" "$p"
}
read -r OL OP <<<"$(lvl "$OPEN_AT" 4.4)"; read -r FL FP <<<"$(lvl "$FIRES_AT" 7.0)"
echo "take levels: opener $OL LUFS peak $OP; ending $FL LUFS peak $FP" >&2
CLEAN=$OPEN_CLIP TARGET_LUFS=$OL PEAK=$OP "$ghost" line "$tmp/open.wav"
CLEAN=$FIRES_CLIP TARGET_LUFS=$FL PEAK=$FP "$ghost" line "$tmp/fires.wav"

dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$src")
w() { python3 -c "import sys;a=float(sys.argv[1]);print(f'between(t,{a-0.05:.3f},{a+float(sys.argv[2])+0.5:.3f})')" "$1" "$2"; }
MUTE="$(w "$OPEN_AT" "$OPEN_DUR")+$(w "$FIRES_AT" "$FIRES_DUR")"
# silence at the window edges (the hard mute must not click): momentary RMS just inside each edge of the take's own audio
for t in $(python3 -c "import sys;a,b=float(sys.argv[1]),float(sys.argv[2]);print(a-0.05,a+float(sys.argv[3])+0.5,b-0.05,b+float(sys.argv[4])+0.5)" "$OPEN_AT" "$FIRES_AT" "$OPEN_DUR" "$FIRES_DUR"); do
  nice -n 19 ffmpeg -hide_banner -nostats -ss "$(python3 -c "print(max(0,$t-0.02))")" -t 0.02 -i "$src" -vn -af astats -f null - 2>&1 | awk -v t="$t" '/RMS level dB/{print "edge " t " s: RMS " $NF " dB"; exit}' >&2
done
ms() { python3 -c "import sys;print(round(float(sys.argv[1])*1000))" "$1"; }
nice -n 19 ffmpeg -v error -y -i "$src" -i "$tmp/open.wav" -i "$tmp/fires.wav" -filter_complex \
  "[0:a]aresample=48000,aformat=channel_layouts=stereo,volume=0:enable='$MUTE'[orig];
   [1:a]adelay=delays=$(ms "$OPEN_AT"):all=1[l1];
   [2:a]adelay=delays=$(ms "$FIRES_AT"):all=1[l2];
   [orig][l1][l2]amix=inputs=3:normalize=0:duration=first,atrim=0:$dur,aformat=channel_layouts=stereo[a]" \
  -map 0:v -map '[a]' -c:v copy -c:a pcm_s16le -ar 48000 "$dst"
for x in markers.json; do [ -f "$takes/t13d_architect_call.trimmed.$x" ] && cp "$takes/t13d_architect_call.trimmed.$x" "$takes/t13d_architect_call_fx.trimmed.$x"; done
echo "wrote $dst"
