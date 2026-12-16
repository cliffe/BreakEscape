#!/usr/bin/env python3
"""Body and arm gestures for a character's dialogue portrait (experiment, Dec 2026).

A gesture is a short clip that starts and ends on the portrait's rest pose: one
/animate-with-text-v3 run with the rest frame (column 0 of `<key>_visemes.png`) as both
first and last frame, so the clip always returns to where the viseme sheet is.

At runtime the person-chat portrait draws the gesture frame, then the current viseme
column clipped to the face rect on top (mouth, chin and blink keep working mid-gesture).
For that to be seamless every gesture frame keeps the rest frame's head: `build` pastes
the rest head (rows above the neck) back over each picked frame.

  gen   KEY GESTURE [--action "..." | --start "the desk"] [--frames 8] [--takes 2] [--seed N]
        submit runs, save frames and a contact sheet under tmp/pixellab/KEY/gestures/
  build KEY --pick give=give_t01:1,2,3,4,5,6,7 [--pick nod=...] [--hold give=4] [--neck 44]
        lock the picked frames to rest outside the moving limb and write assets/characters/KEY_gestures.png + .json

Frame numbers in --pick are the take's own (f1..fN; f0 is the model's copy of rest).
Costs ~2 generations per 128px 8-frame run.
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pixellab_pipeline import PixelLab, b64_image, decode_image, find_images  # noqa: E402

REPO = Path(__file__).resolve().parent.parent
ASSETS = REPO / "public/break_escape/assets/characters"
# Raw runs live in the main checkout's gitignored tmp/, so removing a worktree keeps them.
MAIN = Path(subprocess.run(["git", "rev-parse", "--git-common-dir"], cwd=REPO, capture_output=True,
                           text=True, check=True).stdout.strip()).resolve().parent
RUNS = MAIN / "tmp/pixellab"

LOCK = ("Static camera. The head, face, hair and glasses do not move, tilt or bob; the eyes stay open. "
        "The feet and the other arm stay where they are. ")
# Prompt recipe for "give" (Kevin, Dec 2026: 7 wordings tried, take t08 picked). What worked:
#  - say "friendly, not aggressive, handing something over": a fist with the knuckles to the camera
#    reads as a punch, and "toward the camera, foreshortened, larger" alone gave a fist bigger than the head
#  - palm up with a small item showing (keycard edge) reads as an offer at 128px; a bare closed fist does not
#  - cap it: "no bigger than his face and stays below his chin" (the lock pastes the rest head over
#    anything above the neck, and the lip-sync face clip draws over the face rect)
#  - step-by-step wording ("leaves the pocket; forearm rises; reaches toward the camera; holds; returns")
#    gets the toward-camera motion; a plain "reaches forward" goes sideways in a front view
#  - start the motion from where the rest pose has the hand (pocket, desk, folded arms): edit {start}
GESTURES = {
    "give": "Friendly, not aggressive, handing something over. Front view, step by step: the right hand "
            "leaves {start}; the forearm rises in front of the body; the forearm reaches toward the camera "
            "until the hand is in front of the lower chest, nearer the viewer and a little larger. The hand is "
            "closed, palm facing up, fingers curled shut around a small keycard whose edge shows between the "
            "fingers. The hand is no bigger than the face and stays below the chin. It holds still there; then "
            "the arm returns to {start}.",
}


def rest_frame(key):
    sheet = Image.open(ASSETS / f"{key}_visemes.png").convert("RGBA")
    meta = json.loads((ASSETS / f"{key}_visemes.json").read_text())
    fs = meta.get("frameSize", 128)
    return sheet, meta, sheet.crop((0, 0, fs, fs))


def contact(out, take, frames, scale=3):
    w, h = frames[0].size
    sheet = Image.new("RGBA", (w * scale * len(frames), h * scale + 14), (40, 40, 48, 255))
    d = ImageDraw.Draw(sheet)
    for i, f in enumerate(frames):
        sheet.alpha_composite(f.resize((w * scale, h * scale), Image.NEAREST), (i * w * scale, 0))
        d.text((i * w * scale + 4, h * scale + 1), f"f{i}", fill=(255, 255, 255, 255))
    p = out / f"contact_{take}.png"
    sheet.save(p)
    return p


def cmd_gen(a):
    _, _, rest = rest_frame(a.key)
    out = RUNS / a.key / "gestures"
    out.mkdir(parents=True, exist_ok=True)
    action = LOCK + (a.action or (GESTURES.get(a.gesture) or sys.exit(f"--action needed for {a.gesture}"))
                     .replace("{start}", a.start))
    api = PixelLab()
    jobs = []
    n = 1
    for _ in range(a.takes):
        # Reserve the take name with an exclusive create, so parallel gen runs never share a take.
        while True:
            take = f"{a.gesture}_t{n:02d}"
            if list(out.glob(f"{take}_f*.png")):
                n += 1
                continue
            try:
                with open(out / f"{take}.json", "x") as fh:
                    fh.write(json.dumps({"action": action, "status": "submitted"}))
                break
            except FileExistsError:
                n += 1
        body = {"first_frame": b64_image(rest), "last_frame": b64_image(rest), "action": action,
                "frame_count": a.frames, "no_background": True, "seed": (a.seed or 0) + n}
        jid = api.post("/animate-with-text-v3", body)["background_job_id"]
        (out / f"{take}.json").write_text(json.dumps({"action": action, "status": "submitted", "job": jid}))
        jobs.append((take, jid))
        print(f"submitted {take} job {jid}")
    for take, jid in jobs:
        last, usage = api.wait_job(jid, take)
        frames = [decode_image(im) for im in find_images(last)]
        for i, f in enumerate(frames):
            f.save(out / f"{take}_f{i}.png")
        (out / f"{take}.json").write_text(json.dumps({"action": action, "job": jid, "usage": usage, "frames": len(frames)}, indent=1))
        print(f"{take}: {len(frames)} frames, usage {usage}; contact {contact(out, take, frames)}")


def face_rect(sheet, fs):
    """Bounding box of every pixel any viseme column changes against rest (mouth, chin, lids)."""
    a = np.asarray(sheet).astype(np.int32)
    rest = a[:, :fs]
    diff = np.zeros(rest.shape[:2], bool)
    for c in range(1, a.shape[1] // fs):
        diff |= np.abs(a[:, c * fs:(c + 1) * fs] - rest).sum(2) > 0
    ys, xs = np.nonzero(diff)
    return [int(xs.min()), int(ys.min()), int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)]


def _components(mask):
    """4-connected components of a bool mask, as a list of index arrays (no scipy here)."""
    h, w = mask.shape
    seen = np.zeros_like(mask)
    out = []
    for y0, x0 in zip(*np.nonzero(mask)):
        if seen[y0, x0]:
            continue
        stack, pts = [(y0, x0)], []
        seen[y0, x0] = True
        while stack:
            y, x = stack.pop()
            pts.append((y, x))
            for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    stack.append((ny, nx))
        out.append(tuple(np.array(pts).T))
    return out


def lock(frame, rest, neck, tol=60, min_blob=40, grow=1):
    """The rest frame with only the moving limb taken from `frame`.

    The model redraws every pixel a little (hundreds of head pixels change even when told to keep
    the head still), so a frame used as-is would shimmer against the viseme columns. Here only
    pixels below `neck` that differ clearly from rest, in blobs of at least `min_blob` pixels
    (the arm, and where it used to be), grown by `grow` px, come from the frame; everything else,
    the whole head included, stays the rest frame's. Returns (image, moved-pixel mask)."""
    f = np.asarray(frame.convert("RGBA")).astype(np.int32)
    r = np.asarray(rest.convert("RGBA")).astype(np.int32)
    diff = np.abs(f - r).sum(2) > tol
    diff[:neck] = False
    keep = np.zeros_like(diff)
    for c in _components(diff):
        if len(c[0]) >= min_blob:
            keep[c] = True
    for _ in range(grow):
        p = np.pad(keep, 1)
        keep = keep | p[2:, 1:-1] | p[:-2, 1:-1] | p[1:-1, 2:] | p[1:-1, :-2]
    keep[:neck] = False
    out = r.copy()
    out[keep] = f[keep]
    return Image.fromarray(out.astype(np.uint8)), keep


def cmd_build(a):
    sheet, meta, rest = rest_frame(a.key)
    fs = meta.get("frameSize", 128)
    rect = face_rect(sheet, fs)
    neck = a.neck or rect[1] + rect[3] + 1
    out = RUNS / a.key / "gestures"
    holds = dict(h.split("=") for h in a.hold or [])
    cells, gestures = [rest], {}
    for spec in a.pick:
        name, rhs = spec.split("=", 1)
        take, nums = rhs.split(":")
        cols = []
        for k in nums.split(","):
            cells.append(lock(Image.open(out / f"{take}_f{int(k)}.png"), rest, neck)[0])
            cols.append(len(cells) - 1)
        g = {"frames": cols, "fps": a.fps, "source": f"{take} f{nums}"}
        if name in holds:
            g["hold"] = int(holds[name])  # index into frames held while the line is spoken
        gestures[name] = g
    img = Image.new("RGBA", (fs * len(cells), fs))
    for i, c in enumerate(cells):
        img.alpha_composite(c, (i * fs, 0))
    img.save(ASSETS / f"{a.key}_gestures.png")
    doc = {"frameSize": fs, "faceRect": rect, "gestures": gestures,
           "source": "tools/pixellab_gestures.py: /animate-with-text-v3, rest as first and last frame; "
                     f"only the moving limb below y={neck} is the frame's, the rest is the rest frame (lock). Column 0 is rest."}
    (ASSETS / f"{a.key}_gestures.json").write_text(json.dumps(doc, indent=2) + "\n")
    print(f"wrote {a.key}_gestures.png ({len(cells)} cells), face rect {rect}, neck {neck}")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = p.add_subparsers(dest="cmd", required=True)
    g = s.add_parser("gen")
    g.add_argument("key")
    g.add_argument("gesture")
    g.add_argument("--action")
    g.add_argument("--frames", type=int, default=8)
    g.add_argument("--takes", type=int, default=2)
    g.add_argument("--seed", type=int)
    g.add_argument("--start", default="the trouser pocket",
                   help="where the rest pose has the hand, for the recipe prompts (e.g. 'the desk')")
    b = s.add_parser("build")
    b.add_argument("key")
    b.add_argument("--pick", action="append", required=True)
    b.add_argument("--hold", action="append")
    b.add_argument("--neck", type=int)
    b.add_argument("--fps", type=int, default=8)
    a = p.parse_args()
    {"gen": cmd_gen, "build": cmd_build}[a.cmd](a)


if __name__ == "__main__":
    main()
