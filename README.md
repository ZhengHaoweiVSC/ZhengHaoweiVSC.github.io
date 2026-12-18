# Paper Harbour

Zheng Haowei’s portfolio is a small navigable harbour with two destinations. The factory quay opens Experience. The tower opens Projects. Quick View presents both sections together, starting with the two award-winning hackathon projects.

## Run locally

Open `index.html` directly in a current browser or run the following from the repository root.

```sh
python3 -m http.server 8000
```

Visit [localhost on port 8000](http://localhost:8000/). No package install, build step, credentials or remote assets are needed. The links to GitHub need internet access.

## Controls

- Steer with WASD or the arrow keys. Press E when it appears on the nearest sign.
- Click or tap the water to sail towards a point. A dock or island can stop the boat before it reaches that point.
- Select a sign or an island to open its section immediately.
- Escape opens Quick View from the water and closes an open panel. Recentre returns the boat to its starting point.
- All content is present in the HTML. With JavaScript disabled or an unsupported canvas or dialog API, the page shows the readable portfolio.

## Implementation

- `index.html` is the single content source. The roles are native disclosure elements. The three views share one native dialog. The original project images remain in the repository, with cropped and compressed WebP versions served from `assets/`.
- `style.css` holds the paper and ink colours, typography, signs, keyboard focus and breakpoint rules.
- `js/kenney.js` contains compact indexed 3D mesh data. `js/scene.js` places the models, sets sizes and assigns material overrides.
- `js/renderer.js` draws triangles into a depth buffer from an orthographic camera. A second view from the light casts shadows. Depth discontinuities produce the dark outlines.
- `js/harbour.js` caches the fixed 3D scenery, paper edges and water. It renders the boat from the mesh again when its heading changes. The camera follows the boat a short distance and keeps the whole map in view. The fixed camera angle makes a software renderer practical and avoids a WebGL requirement.
- `js/main.js` handles keyboard input, section switching, dialog focus and pause/resume. Reduced motion removes camera drift, coasting, wakes and ambient drawing when idle.

To add an experience, follow an existing `details` element in `#experience`. To add a project, add an `article` under `#projects`. Include verified source links and local image dimensions. Keep the two sign IDs and section IDs in sync with the controls.

## Model and type credits

All 22 meshes come from [Kenney](https://kenney.nl/assets) via the [CC0 asset mirror](https://github.com/shorepine/kenney/tree/3694c6879e487c108f55677be7dd2ca75b07cc3b/3d). The keys in `js/kenney.js` are the exact source filenames without `.glb`.

| Source folder | Meshes |
| --- | --- |
| [Watercraft](https://github.com/shorepine/kenney/tree/3694c6879e487c108f55677be7dd2ca75b07cc3b/3d/watercraft) | boat-sail-a, boat-tug-c, buoy, buoy-flag |
| [Nature](https://github.com/shorepine/kenney/tree/3694c6879e487c108f55677be7dd2ca75b07cc3b/3d/nature) | tree_default, tree_pineRoundA, tree_oak, tree_pineSmallA, rock_largeA, rock_largeB, rock_largeD, rock_smallA, platform_grass |
| [Pirate](https://github.com/shorepine/kenney/tree/3694c6879e487c108f55677be7dd2ca75b07cc3b/3d/pirate) | structure-platform-dock, crate, barrel, flag-high-pennant, tower-complete-large, rocks-a, rocks-b |
| [City Industrial](https://github.com/shorepine/kenney/tree/3694c6879e487c108f55677be7dd2ca75b07cc3b/3d/city-industrial) | building-m, building-i |

The GLBs were flattened to bottom-centred positions with duplicate points removed and colours remapped to a harbour palette. Each entry contains base64-encoded little-endian signed 16-bit XYZ coordinates at 2,000 units per metre, a second array of 16-bit triangle indices in groups of four (three vertices and one palette index), and a list of sRGB hex colours. The mesh coordinates and face connectivity come from the published assets. No generated artwork or Unity Store files are shipped.

[IM Fell English](https://github.com/google/fonts/tree/main/ofl/imfellenglish) and [DM Sans](https://github.com/google/fonts/tree/main/ofl/dmsans) are locally subsetted WOFF fonts. Their SIL Open Font Licences are in [fell-license.txt](assets/fell-license.txt) and [sans-license.txt](assets/sans-license.txt).

## Design references

The five reference repositories informed the design and review process. None is a runtime dependency.

| Reference | Application |
| --- | --- |
| [Superdesign](https://github.com/superdesigndev/superdesign-skill) | Trace assets to their source, share palette and type rules, and use one sign component. |
| [Impeccable](https://github.com/pbakaus/impeccable) | Review contrast, focus order, motion preferences and the route to content without playing. |
| [Taste](https://github.com/Leonxlnx/taste-skill) | Make steering and wake the main motion. Stop drawing when a panel opens. |
| [Hallmark](https://github.com/Nutlope/hallmark) | Check the name, Quick View and project hierarchy at small and large sizes. |
| [Site Clone](https://github.com/cth9191/site-clone) | Compare stationary frames against the approved direction, then check moving and responsive states separately. |

## Review before release

1. Check the landing view at 320, 390, 768, 1440 and 1920 CSS pixels wide. Rotate a phone. Check the signs, controls, name and tower at each size.
2. Steer to both docks, open each with E, close with Escape, then use Recentre. Try a direct click on a building and a tap on the sea.
3. Tab from Quick View through the GitHub link and signs. Verify focus returns on close. Open experience details and follow both project links.
4. Enable reduced motion and check that idle movement stops. Disable JavaScript and check that all four projects and five roles remain readable.
5. Check the current Chromium, Firefox and Safari releases on physical devices before publishing.

The main branch remains the publication target. Opening this change for review does not publish it.
