# Three.js 0.170.0 (vendored)

Unchanged files from the npm package `three@0.170.0` (MIT, see LICENSE),
kept locally so the app loads nothing from a CDN.

| Here | In the package |
|---|---|
| `three.module.min.js` | `build/three.module.min.js` |
| `controls/`, `environments/`, `postprocessing/`, `shaders/`, `math/` | `examples/jsm/…` (same sub-paths) |

The sub-folders mirror `examples/jsm` because the addons import each other
with relative paths. They import the library itself as `three`, which the
import map in `index.html` points at `./vendor/three/three.module.min.js`.

Only `wall3d.js` imports from here, and only when the 3D view is opened.
To update: replace every file with the same file from the new version —
all from ONE version — and run `make check`.
