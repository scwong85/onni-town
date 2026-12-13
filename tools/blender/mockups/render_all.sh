#!/bin/bash
# Render every mock-up image for docs/research/courier-graphics.md (research only).
#   1. /tmp/bpyenv/bin/python tools/blender/mockups/courier_hd.py --lod lod1,lod2,lod0 --ao
#   2. /tmp/bpyenv/bin/python tools/blender/mockups/render_cycles.py --out "$RAW"   (slow: about a minute each)
#   3. this script (needs `npx vite --port 5199` running at the repo root), then compose.py
set -e
cd "$(dirname "$0")/../../.."
RAW=${RAW:-/tmp/courier-hd-raw}
mkdir -p "$RAW"
IDS="ronja kai wilma bruno siri"
J=""
for id in $IDS; do
  J="$J model=current&id=$id&out=${id}_current"
  J="$J model=current&id=$id&cam=face&out=${id}_current_face"
  J="$J model=current&id=$id&yaw=2.6&out=${id}_current_back"
  J="$J model=hd&id=$id&shader=hd&out=${id}_hd"
  J="$J model=hd&id=$id&shader=game&out=${id}_hd_game"
  J="$J model=hd&id=$id&shader=hd&yaw=2.6&out=${id}_hd_back"
  J="$J model=hd&id=$id&shader=hd&cam=face&out=${id}_hd_face"
  J="$J model=current&id=$id&cam=town&w=400&h=400&out=${id}_town_current"
  J="$J model=hd&id=$id&file=${id}_lod2&shader=hd&cam=town&w=400&h=400&out=${id}_town_hd"
done
for lod in lod2 lod1 lod0; do J="$J model=hd&id=ronja&file=ronja_$lod&shader=hd&out=ronja_$lod"; done
J="$J model=hd&id=ronja&shader=game&cam=face&out=ronja_face_game model=hd&id=ronja&shader=hd&cam=face&out=ronja_face_hdshader"
for k in 0 1 2 3; do for id in ronja kai siri; do J="$J model=hd&id=$id&cam=face&shader=hd&expr=$k&out=${id}_expr$k"; done; done
node tools/blender/mockups/render_three.mjs "$RAW" $J | tee "$RAW/stats.jsonl"
