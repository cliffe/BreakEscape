#!/usr/bin/env python3
"""One PixelLab text edit of a sheet (/edit-images-v2), the way A4-A8 made their shells.
  python3 tools/eh_art/pl_edit.py <in.png> <out.png> "<description>" [--seed N]
The token is read by tools/pixellab_pipeline.py and never printed."""
import argparse, os, sys
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import pixellab_pipeline as P

ap = argparse.ArgumentParser()
ap.add_argument("src"); ap.add_argument("dst"); ap.add_argument("description")
ap.add_argument("--seed", type=int, default=None)
a = ap.parse_args()
im = Image.open(a.src).convert("RGB")
body = {"edit_images": [{"image": P.b64_image(im), "width": im.width, "height": im.height}],
        "image_size": {"width": im.width, "height": im.height}, "no_background": False,
        "method": "edit_with_text", "description": a.description}
if a.seed is not None:
    body["seed"] = a.seed
api = P.PixelLab()
resp = api.post("/edit-images-v2", body)
last, usage = api.wait_job(resp["background_job_id"], "edit")
print("usage:", usage or resp.get("usage"))
out = [P.decode_image(x) for x in P.find_images(last)]
print("images:", len(out), out[0].size)
out[0].convert("RGB").save(a.dst)
