# Pippin Bay art

These original assets are dedicated to the public domain under CC0 1.0. No third-party packs or recordings.

- `afternoon.png` is an original sky panorama generated with OpenAI image generation for Sunloop.
- `cloth.png` is an original material sheet generated the same way. Clockwise from the upper left it contains varnished
  oak, beach sand, weathered bronze and linen. The shaders take samples inside each quadrant.

`arm.bin` and `nails.bin` are original meshes generated here with Blender 4.3.2. Run
`blender -b -t 4 --python sculpt.py` in this directory to rebuild them. The script lofts the hand and each digit,
remeshes the joined volumes, raises the tendons and bakes occlusion with short hemisphere rays. See `../model.ts` for
the binary layout. The same left hand is mirrored and posed separately for the right stroke.

`launch.bin` and `sails.bin` are original meshes made with Blender 4.3.2. Run `blender -b -t 4 --python launch.py`
beside `sculpt.py`. Each strake and each panel of cloth has thickness and a beveled edge. The rigging and deck fittings
are built by `../rig.ts`. All are CC0 1.0.

The 135 m Oarback is an original Blender 4.3.2 model. Rebuild `oar.bin` here with `blender -b -t 4 --python oar.py`. The
last byte of each vertex carries the jaw weight about 100 or identifies a socket (221) or eye (255). The dorsal scutes,
gills, paired oars, flukes and combs share a draw with the body.
