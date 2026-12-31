# DeAR — source code of the browser program

DeAR sends a greeting that appears in the recipient's room in AR, from one link, without an app.
This repository is the source code of the program that runs in the browser. It is published because the program
includes a modified version of [AlvaAR](https://github.com/alanross/AlvaAR) (GPL-3.0).

DeAR は、リンク1本で相手の部屋に AR のお祝いを出すサービスです。AR の部分に AlvaAR（GPL-3.0）を改造して使っているため、
ブラウザで動くプログラムのソースコードをここで公開しています。

License: **GNU General Public License v3.0** (see [LICENSE](LICENSE)). There is no warranty.
Each commit names the version of the site it belongs to.

| Folder | What it is |
|---|---|
| `app/` | The pages: React, three.js, and the AR session that uses the SLAM (`app/src/ar/`) |
| `slam/` | Our modified AlvaAR: camera tracking, C++ compiled to WebAssembly |

## Build the pages
Node 22 or later.
```
cd app
npm install
npm run build     # -> app/dist
npm run dev       # http://127.0.0.1:5174
```

`app/public/alva/alva_ar.js` is the built SLAM. To build it yourself, see `slam/README.md`.

The pages load data files that are not in this repository: 3D models, pictures and letter shapes.
`npm run dev` fetches them from the site (`ASSETS=https://...` chooses another one). The letter shapes can be made from
the fonts with `app/scripts/build-glyphs.mjs`, `build-lettering-fonts.mjs` and `build-stage-font.mjs`.
Sending and opening greetings needs a server that answers `/api/*` and `/p/*`; `app/src/lib/api.ts` shows the requests.

## What the license does not cover
- The 3D models, pictures and the DeAR name and logo are separate works, not part of this program, and are not licensed here.
- The letter shapes come from fonts under the SIL Open Font License 1.1.
- The emoji shapes are made from [Twemoji](https://github.com/jdecked/twemoji) (CC BY 4.0) with `app/scripts/build-emoji.mjs`.

## Changes to AlvaAR
Based on AlvaAR commit `7796af500ee92001ac2a9888363ff64d7a3bee75`, changed from December 2026. Changes are marked `webar:` in the code.
- The failure counter goes back to zero after a success, so the map is no longer thrown away about once a second
- Relocalization: when tracking is lost, the map is kept and the position is found again (ORB matching and RANSAC P3P)
- `setRotationPrior`: the page passes the phone's rotation since the last frame, used to predict the next pose
- `getMapPoints()`: 3D positions of the map points in view, used to find the floor
- State 4 (lost, searching) and `getDebug()`
