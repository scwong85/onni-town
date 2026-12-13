"""Build all game models with Blender (as the `bpy` module) and write them to src/assets/models.

  python -m venv /tmp/bpyenv && /tmp/bpyenv/bin/pip install bpy numpy
  /tmp/bpyenv/bin/python tools/blender/build_assets.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import lib  # noqa: E402

OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'assets', 'models'))
os.makedirs(OUT, exist_ok=True)

which = sys.argv[1:] or ['courier', 'town']

if 'courier' in which:
    lib.reset()
    from courier import build_courier, tri_report
    build_courier()
    tri_report()
    lib.export(os.path.join(OUT, 'courier.glb'))
    print('courier ok')

if 'town' in which:
    lib.reset()
    from town import build_town
    build_town()
    lib.export(os.path.join(OUT, 'town.glb'))
    print('town ok')

if 'fogpoint' in which:
    lib.reset()
    from fogpoint import build_fogpoint
    build_fogpoint()
    lib.export(os.path.join(OUT, 'fogpoint.glb'))
    print('fogpoint ok')
