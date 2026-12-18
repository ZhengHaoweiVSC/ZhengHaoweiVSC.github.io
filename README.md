# Boatfolio

Sail to the factory for Experience or the tower for Projects. Quick View shows both sections side by side on a laptop. Open Projects for the team photo, gameplay and coffee shop screenshots. The Badly Brewed Coffee entry has its own setup commands and may require access to the university Git server.

## Run locally

Open `index.html` directly in a current browser or run the following from the repository root.

```sh
python3 -m http.server 8000
```

Visit [localhost on port 8000](http://localhost:8000/). No package install, build step, credentials or remote assets are needed. The links to GitHub need internet access.

## Controls

- Steer with WASD or the arrow keys. Press E when it appears on the nearest sign.
- Click or tap the water to sail towards a point. A dock or island can stop the boat before it reaches that point.
- Select the factory or tower to open its section immediately. Sail past the starting view to find another island. The Ship’s Log sign appears as Windmill Island enters view. Click the sign or the island straight away, or sail closer to open the log with E. The log stays out of Quick View.
- Escape opens Quick View from the water and closes an open panel. Return to port restores the starting view and both signs immediately. It clears the wake, held keys and pointer destination.
- Without JavaScript, canvas or native dialog support, visitors can read the four projects and five roles directly in the HTML.

## Implementation

- `index.html` is the single content source. The roles are native disclosure elements. All views share one native dialog. Only the Experience disclosures use CV bullets. The original project images remain in the repository, with cropped and compressed WebP versions served from `assets/`.
- `style.css` holds the paper and ink colours, typography, signs, keyboard focus and breakpoint rules.
- `js/kenney.js` contains compact indexed 3D mesh data. `js/scene.js` places the models, sets sizes and assigns material overrides.
- `js/renderer.js` draws triangles into a depth buffer from an orthographic camera. A second view from the light casts shadows. Depth discontinuities produce the dark outlines.
- `js/harbour.js` caches the fixed 3D scenery, paper edges and a tile of water strokes. It renders the boat from the mesh again when its heading changes. The camera follows the boat across a repeating chart. A water texture repeats underneath the moving scenery, so the browser only needs screen-sized drawing surfaces. The fixed camera angle makes a software renderer practical and avoids a WebGL requirement.
- `js/navigation.js` projects low vertices from each solid model onto the water plane. It computes a separate convex footprint per rock, platform and dock. A circular hull slides along the nearest edge in small substeps. Buoys add a sideways impulse on head-on contact. Rendering, collision checks and interaction use the nearest copy of each object across chart boundaries.
- `js/main.js` handles keyboard input, section switching, dialog focus and pause/resume. Reduced motion removes camera drift, coasting, wakes and ambient drawing when idle.

## Sailing and drawing

The chart repeats horizontally and vertically. Each frame uses the nearest copy of each landmark. Steering and the camera share a time-based response, so the camera settles with the boat. The same frame positions the island and its HTML sign. The water colour is a CSS gradient. Only the strokes, scenery, boat and wake need to move across it.

### Signs

`layout()` measures the three sign buttons together after a resize or font load. `signAt()` uses each rendered island’s projected bounds to determine when it enters the visible sea. Sailing back from the north reveals the factory chimneys before the dock. The sign appears at the water’s edge as soon as those bounds enter the frame, then follows the quay. The paper, instructions and Return to port button limit the available space. The same visibility rule applies to the tower and windmill.

Each sign has a fixed offset from its island. The Ship’s Log sits beside the rocks to the left of the central channel. Only the viewport margins can constrain these positions. Pixel updates use the same camera transform as the island and skip unchanged positions.

After placing the signs, `guide()` enables E when the hull reaches a visible sign or comes within docking range of that island. The arrow and E have the same dimensions. Only the badge changes colour on approach. All three signs stay opaque and accept a click or tap as soon as they appear.

### Buoys and collision

Each buoy has a fixed phase. Its vertical offset depends on simulation time and scale, with a period of about 4.65 seconds and a maximum displacement of 1.5 CSS pixels. The rings and collision centre stay at the chart coordinate. Reduced motion sets the offset to zero.

The collision solver skips distant land before checking individual edges. A clear substep needs a single pass. If five passes cannot resolve a tight gap, a final overlap check keeps the last safe position available for reversing.

## Model and type credits

The 23 scene meshes and one sign model come from [Kenney](https://kenney.nl/assets) via the [CC0 asset mirror](https://github.com/shorepine/kenney/tree/3694c6879e487c108f55677be7dd2ca75b07cc3b/3d). The keys in `js/kenney.js` are the exact source filenames without `.glb`.

| Source folder | Meshes |
| --- | --- |
| [Watercraft](https://github.com/shorepine/kenney/tree/3694c6879e487c108f55677be7dd2ca75b07cc3b/3d/watercraft) | boat-sail-a, boat-tug-c, buoy, buoy-flag |
| [Nature](https://github.com/shorepine/kenney/tree/3694c6879e487c108f55677be7dd2ca75b07cc3b/3d/nature) | tree_default, tree_pineRoundA, tree_oak, tree_pineSmallA, rock_largeA, rock_largeB, rock_largeD, rock_smallA, platform_grass, [sign](https://github.com/shorepine/kenney/blob/3694c6879e487c108f55677be7dd2ca75b07cc3b/3d/nature/sign.glb) |
| [Pirate](https://github.com/shorepine/kenney/tree/3694c6879e487c108f55677be7dd2ca75b07cc3b/3d/pirate) | structure-platform-dock, crate, barrel, flag-high-pennant, tower-complete-large, rocks-a, rocks-b |
| [City Industrial](https://github.com/shorepine/kenney/tree/3694c6879e487c108f55677be7dd2ca75b07cc3b/3d/city-industrial) | building-m, building-i |
| [Hexagon](https://github.com/shorepine/kenney/tree/3694c6879e487c108f55677be7dd2ca75b07cc3b/3d/hexagon) | building-mill |

The three signs share `assets/quay.png`, a 530 × 190 render of the Nature sign. The sign uses a wider face for the text and a shorter post. The windmill’s palette supplies the terracotta top, cream face and timber base. The harbour renderer shades the model once offline. The projection is levelled before export to align with the HTML label. CSS scales the board with the button and extends the post below its hit area. The same paper grain covers the sign and the island. The controls outside the map use CSS borders and shadows.

The 23 scene GLBs were flattened to bottom-centred positions with duplicate points removed and colours remapped to a harbour palette. Each entry contains base64-encoded little-endian signed 16-bit XYZ coordinates at 2,000 units per metre, a second array of 16-bit triangle indices in groups of four (three vertices and one palette index), and a list of sRGB hex colours. The mesh coordinates and face connectivity come from the published assets.

[IM Fell English](https://github.com/google/fonts/tree/main/ofl/imfellenglish) and [DM Sans](https://github.com/google/fonts/tree/main/ofl/dmsans) are locally subsetted WOFF fonts. Their SIL Open Font Licences are in [fell-license.txt](assets/fell-license.txt) and [sans-license.txt](assets/sans-license.txt).

## Design references

The reference repositories informed the design and review process. None is a runtime dependency.

| Reference | Application |
| --- | --- |
| [Superdesign](https://github.com/superdesigndev/superdesign-skill) | Trace assets to their source, share palette and type rules, and use one sign component. |
| [Impeccable](https://github.com/pbakaus/impeccable) | Review contrast, focus order, motion preferences and the route to content without playing. |
| [Taste](https://github.com/Leonxlnx/taste-skill) | Make steering and wake the main motion. Stop drawing when a panel opens. |
| [Hallmark](https://github.com/Nutlope/hallmark) | Check the name, Quick View and project hierarchy at small and large sizes. |
| [Site Clone](https://github.com/cth9191/site-clone) | Compare stationary frames against the approved direction, then check moving and responsive states separately. |

## Editing the portfolio

- Keep the profile in `.identity p` and the dialog description in `#bio` identical. These two HTML locations keep the profile readable before scripts load and when the modal hides the background from screen readers.
- The paper follows the measured profile, navigation and instructions. A narrow phone puts the bio below the name and controls. The factory moves down slightly on short portrait screens. Keep the text visible when changing either margin.
- Add a role as a `details` element in `#experience`. Use the CV for the bullets. Opening a role hides its short summary. Add projects as `article` elements in `#projects` with verified source links and local image dimensions. Both sections share their markup with Quick View.
- The windmill opens `#log` with the story behind the site, five model sources and sailing notes. Keep technical setup and rendering details in this README. Keep sign IDs and section IDs in sync with the controls.
- Change the shared cache version in `index.html` when updating CSS or JavaScript. The current suffix is `?v=boat6`.

## Automated checks

Run the suite with Node.js 20 or newer from the repository root. There are no package dependencies.

```sh
node --test tests/*.test.cjs
```

- `tests/navigation.test.cjs` uses the real meshes and collision solver. It covers the passage behind Experience, both buoy types from 32 headings and crossing chart boundaries.
- `tests/harbour.test.cjs` runs the animation loop with a simulated viewport, fixed sprite bounds and an empty sea. It checks the first frame of the returning factory, early discovery of the windmill, a constant island-to-sign offset and E activation from both directions, immediate reset and matching buoy heights when steering in opposite directions with reduced motion on and off.

To check the optional discovery, sail north between the paired flags. On portrait screens, bear left around the factory first. Open the sign before reaching the dock. Close it with Escape, sail up the middle and open it with E. Approach the sign itself from the west. Check that it stays beside the rocks while sailing underneath it. Quick View should still contain only Projects and Experience.

## Review before release

1. Check the landing view and Quick View at 320, 390, 768, 1366 and 1920 CSS pixels wide. Rotate a phone. Read the full bio in both places and check the instructions against the paper on a short laptop screen.
2. Steer to both docks, open each with E, close with Escape, then use Return to port. Try a direct click on a building and a tap on the sea. Sail north until the factory leaves the frame, then head south. Look for Experience as the chimneys return. Steer left and right past a red flag and check for a steady bob.
3. Tab from Quick View through the GitHub link and signs. Verify focus returns on close. Open experience details and follow both project links.
4. Enable reduced motion and check that idle movement stops. Disable JavaScript and check that all four projects and five roles remain readable.
5. Check the current Chromium, Firefox and Safari releases on physical devices before publishing.

The main branch remains the publication target. Opening this change for review does not publish it.
