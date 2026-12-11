# Step 0 report

Drug Metabolism Atlas, Step 0 (scaffold). Branch `step-0-scaffold`, 11 December 2026.

Step 0 is done. The app builds, type-checks, lints and tests in CI, and it
runs on a Firebase preview channel. The Human Atlas reconnaissance found
every organ the hero body needs, plus the portal vein, in pieces that
separate cleanly. The one gap is the lungs: there is no lung surface mesh.
Cut into its own file, the hero body should cost about 2 to 4 MB.

## What was built

| Task | What | Main files | Checked by |
| --- | --- | --- | --- |
| 1. Scaffold | Vite 7, SolidJS 1.9 and TypeScript 5.9 (strict). One page on `#0b0f14`: title in Space Grotesk, tagline in Space Mono, the four accents as CSS variables (`--teal`, `--gold`, `--coral`, `--lavender`). | `index.html`, `src/App.tsx`, `src/index.css`, `vite.config.ts`, `tsconfig*.json` | Build and a screenshot |
| 2. Glass sphere | three.js r186 `WebGPURenderer`. It uses WebGPU on a hardware adapter and WebGL 2 otherwise, and falls back to WebGL 2 if the GPU device is lost. A Fresnel glass sphere with a lavender graticule turns slowly and stops under reduced motion. A `ResizeObserver` refits the camera. `dispose()` frees everything. The scene is a lazy chunk. | `src/scene/GlassScene.ts`, `src/scene/SceneView.tsx` | Headless Chrome (WebGL 2): the canvas tracks its host through a resize, spin is about 0.125 rad/s, and 0 geometries and textures remain after dispose |
| 3. Folders | `src/`, `pipeline/` (its own uv project, Python 3.12, `build_atlas.py` stub), `data/` (`codeine.json`), `public/anatomy/` (`.gitkeep`), `docs/` | `pipeline/pyproject.toml`, `pipeline/uv.lock` | `uv run` |
| 4. Licences | MIT at the root. CC BY 4.0 in `public/anatomy/` with the BodyParts3D credit and Mitsuhashi et al. 2009. CC BY-SA 4.0 in `data/`. `ATTRIBUTION.md` lists every source with its licence and citation, and says DrugBank is never used. | `LICENSE`, `public/anatomy/LICENSE`, `data/LICENSE`, `ATTRIBUTION.md` | Each licence read at its source on 11 Dec 2026 |
| 5. Tests | Vitest (jsdom): the shell shows the title and tagline; the scene reports its renderer and is disposed on unmount. pytest: the stub runs and points at the right paths. ESLint 10 with typescript-eslint and eslint-plugin-solid. | `src/App.test.tsx`, `pipeline/tests/test_build_atlas.py`, `eslint.config.js`, `vitest.config.ts` | 2 Vitest and 1 pytest pass. Removing the dispose call makes the test fail. |
| 6. CI | GitHub Actions on every push and pull request. Web job: `npm ci`, typecheck, lint, test, build. Pipeline job: pytest through uv on the lock file. Actions pinned to commit SHAs, read-only token. | `.github/workflows/ci.yml` | Run 48712165702, both jobs green |
| 7. Hosting | Firebase Hosting on the existing site `drug-metabolism-atlas`: `dist/` as public, SPA rewrite to `/index.html`, `no-cache` on everything except Vite's hashed `/assets/**` (one year, immutable), `LICENSE` files as `text/plain`. | `firebase.json`, `.firebaserc` | firebase-tools 15.39.0 config schemas, the Hosting emulator, then the real preview channel |
| 8. Recon | Read-only study of Human Atlas's geometry. Nothing was copied. | none | See below |

**Preview.** https://drug-metabolism-atlas--step0-yw6xtxd9.web.app, deployed
from Tony's PC on 11 Dec 2026 and expiring on 17 Dec 2026 at 11:31 PM
Eastern. The deep link `/drug/codeine` returns 200 with `no-cache`, the JS
bundle is `immutable`, and `/anatomy/LICENSE` is `text/plain`. The live site
was not touched.

**Simplification pass.** One change at the end of Step 0: the canvas's CSS
size is now set once at start-up instead of on every resize. The resize,
spin and disposal checks were run again and give the same results. Nothing
else was redundant.

**Build output.** `index.html` 0.7 kB, CSS 0.7 kB, app JS 5.2 kB and the lazy
three.js scene chunk 243 kB (all gzip). The scene chunk is 888 kB minified,
so `chunkSizeWarningLimit` is raised to 1000 kB in `vite.config.ts`.

**Versions.** Node 22 (`.nvmrc`), three 0.186.1, solid-js 1.9.20, Vite 7.3,
Vitest 4.1, TypeScript 5.9.3, ESLint 10, Python 3.12 through uv. These match
StereoGym's major versions: `vite-plugin-solid` needs Solid 1.x, and
typescript-eslint does not support TypeScript 7 yet.

## Commands

You need Node 22, npm and [uv](https://docs.astral.sh/uv/). uv fetches
Python 3.12 by itself. Deploys need the Firebase CLI, signed in.

```sh
npm ci                  # install the exact versions in package-lock.json
npm run dev             # dev server at http://localhost:5173
npm run typecheck       # tsc -b, strict
npm run lint            # ESLint
npm test                # Vitest, one run
npm run test:watch      # Vitest, re-running on save
npm run test:py         # pytest for pipeline/, through uv
npm run build           # type-check, then build into dist/
npm run preview         # serve dist/ at http://localhost:4173
uv run --directory pipeline python build_atlas.py   # pipeline stub; prints a note and builds nothing yet
```

Add `?renderer=webgl2` to the page URL to force WebGL 2. The corner label
shows which renderer is running.

CI runs the same checks as
`npm run typecheck && npm run lint && npm test && npm run build && npm run test:py`.

Firebase, from the repo root after `npm run build`:

```sh
firebase login                                      # sign in once per machine
firebase emulators:start --only hosting             # serve dist/ with firebase.json's rewrites and headers at http://localhost:5000
firebase hosting:channel:deploy step0 --expires 7d  # upload dist/ to a preview URL that expires in 7 days; the live site is untouched
firebase hosting:channel:list                       # list preview channels with their URLs and expiry times
firebase hosting:channel:delete step0               # take a preview down early
```

`firebase deploy` publishes to the live site. Nothing in Step 0 runs it.

## Human Atlas findings (task 8)

Studied [ashemag/human-atlas](https://github.com/ashemag/human-atlas) at
commit `1c38bf3` (6 Sep 2026), read-only.

### How the geometry is stored

- **Manifest:** `public/models/atlas.json` (1.34 MB). It declares
  BodyParts3D 4.0, 2,234 parts, 3,432 concepts, 15 chunks and 2,288,268
  triangles, simplified from 6,681,030 in the source OBJ files.
- **Chunks:** `public/models/body-0.bin` to `body-14.bin`, about 4 MB each
  and 90 MB in all, plus gzip -9 copies (`.bin.gz`) of about 2.2 MB each,
  32.96 MB in all. They are plain git files, not Git LFS.
- **Layout:** each part is Float32 positions, Int16 normalised normals and
  Uint32 indices, 4-byte aligned. The manifest gives each part's byte
  offsets, counts and bounds.
- **Compression:** no glTF, no Draco, no meshopt codec. meshoptimizer was
  used only to simplify the meshes (quadric simplification, maximum relative
  error 0.002). The app fetches the `.gz` files and inflates them with
  `DecompressionStream` (`app/model-download.ts`).
- **Units:** metres, Y up, converted from BodyParts3D's millimetres and Z up
  in `scripts/convert-anatomy.py`. The body runs from 0 to 1.73 m in Y.
- **Pipeline:** `scripts/convert-anatomy.py`, then `optimize-anatomy.mjs`,
  then `compress-models.mjs`. The app itself is React 19 on vinext with
  three 0.159, which is why the plan uses its geometry and not its code.

### How meshes map to BodyParts3D

- Each part is one BodyParts3D element: an `FJ…` id, which was one OBJ file,
  tagged with its FMA concept id (`FMA…`).
- `concepts` lists each FMA concept with the elements under it, built from
  BodyParts3D's is-a and part-of tables. "Liver" (FMA7197), for example,
  expands to 60 elements, including vessels and bile ducts.
- Each part also has a `system` tag, and it is unreliable. Liver segments
  are tagged venous, brain ventricles cardiac, and some leg muscles and eye
  parts skeletal. Step 1 should select parts by FJ id only.

### Where the 10 organs are

Sizes are the part buffers compressed with gzip -9.

| Organ | Elements | Meshes | Triangles | gzip | Notes |
| --- | --- | ---: | ---: | ---: | --- |
| Liver | Hepatovenous segments II to IX and the caudate lobe: FJ2818–FJ2824, FJ2409, FJ1858, FJ2816 | 10 | 30,276 | 0.42 MB | The caudate lobe is segment I. Segment IX is a paracaval part of the caudate region, outside the standard eight. Segment VIII is two meshes. There is no single liver surface, so seams show between segments. The full FMA7197 concept with vessels and ducts is 60 meshes, 0.83 MB. |
| Small intestine | FMA7200: duodenum FJ2573, 23 jejunum and 32 ileum meshes | 56 | 15,792 | 0.20 MB | |
| Large intestine | Ascending FJ2566, transverse FJ2572, descending FJ2567, rectum FJ2571, 3 taeniae, ileocecal junction FJ2599, appendix FJ2565 | 9 | 23,368 | 0.40 MB | No sigmoid colon mesh, so a gap shows between the descending colon and the rectum. FJ2599 is the only mesh under the cecum concept (FMA14541); there is no separate cecum surface. |
| Kidneys | Right FJ3147, left FJ3145 | 2 | 2,992 | 0.04 MB | |
| Stomach | FJ2564 | 1 | 1,686 | 0.02 MB | |
| Lungs | Right FMA7309, left FMA7310 | 280 | 67,914 | 0.93 MB | No lung surface, lobe or pleura mesh. Only the bronchial trees and the pulmonary arteries and veins. |
| Pancreas | FJ1895 | 1 | 2,534 | 0.03 MB | FJ2629 "Parenchyma of pancreas" has the same bounds and overlaps it. Use one. |
| Brain | FMA50801 | 59 | 141,458 | 1.92 MB | Gyri, white matter, cerebellum, brainstem and ventricles. The outer surface alone (30 meshes) is 1.17 MB. It drops the deep, medial and underside parts, which front, side and top views hide; the underside and midline would show gaps. |
| Heart | Walls: FJ2438, FJ2439, FJ2428 | 3 | 16,238 | 0.23 MB | The full FMA7088 heart with valves, papillary muscles and coronary vessels is 83 meshes, 0.76 MB. FJ2428 "Wall of ventricle" is not listed under FMA7088. |
| Spleen | FJ2561 | 1 | 1,206 | 0.02 MB | |

Shells for the body outline:

| Shell | Elements | Meshes | Triangles | gzip |
| --- | --- | ---: | ---: | ---: |
| Skin | FJ2810 | 1 | 44,744 | 0.59 MB |
| Full skeleton | all bone meshes, limbs included | 243 | 277,682 | 3.88 MB |
| Axial skeleton and limb girdles | skull, spine and discs, ribs, sternum, clavicles, scapulae, hip bones | 119 | 223,504 | 3.14 MB |

Human Atlas's "skeletal system" concept (FMA23881, 138 meshes) holds the
axial skeleton, the limb girdles and parts of the eyes, and leaves out the
limb bones. An earlier estimate used it as "the skeleton". The full
skeleton is almost the same size (3.88 MB against 3.94 MB), so that
estimate still holds.

### The portal vein, and whether the route separates cleanly

- **Portal vein:** "Hepatic portal vein" FJ1853 (FMA50735), 788 triangles.
  FJ3082 "Pre-hepatic portal vein" is an exact duplicate (same vertex count,
  triangles and bounds). Use FJ1853.
- **Veins that form it:** the superior mesenteric vein FJ3647 and the
  splenic vein FJ3641 join to form the portal vein. The inferior mesenteric
  vein FJ3443 usually drains into the splenic vein.
- **Its branches:** the FMA50735 concept adds the right and left portal
  veins, which split off at the porta hepatis, and their branches inside
  the liver: 18 meshes, 0.20 MB.
- **Out of the liver:** the right, middle and left hepatic veins (FJ2416,
  FJ2414, FJ2415) and the inferior vena cava (FJ3441, FJ3659) exist too,
  4,744 triangles in all. They would give the journey's "liver to blood"
  leg a vessel to follow.

Gaps between neighbouring meshes, measured as the nearest pair of vertices:

| From | To | Gap |
| --- | --- | ---: |
| Stomach | Duodenum | 0.18 mm |
| Duodenum | Jejunum | 0.36 mm |
| Jejunum | Ileum | 0.58 mm |
| Ileum | Ileocecal junction | 0.34 mm |
| Ileocecal junction | Ascending colon | 1.33 mm |
| Superior mesenteric vein | Portal vein | 0.62 mm |
| Splenic vein | Portal vein | 4.36 mm |
| Portal vein | Right and left portal veins | 0.21 mm |
| Portal vein | Liver segments | 0.22 mm |
| Pancreas | Duodenum | 0.10 mm |

The stomach, small intestine and portal vein are separate meshes that meet
end to end, so each can be lit, hidden or animated on its own. The 4 mm gap
at the splenic vein will not show at body scale.

### Download size

The gzip column compresses the selected part buffers with gzip -9. The last
column estimates what gltfpack-style output would weigh: 16-bit positions,
8-bit normals, meshopt's vertex and index codecs, then gzip. Step 1 will
measure the real file.

| Set | Meshes | Triangles | gzip | meshopt + gzip (estimate) |
| --- | ---: | ---: | ---: | ---: |
| A. 10 organs and portal route (full brain, heart walls, liver segments) | 424 | 305,168 | 4.23 MB | 2.24 MB |
| B. A plus skin | 425 | 349,912 | 4.82 MB | 2.54 MB |
| C. B with the outer brain only | 396 | 294,322 | 4.06 MB | 2.14 MB |
| D. C plus the axial skeleton and limb girdles | 515 | 517,826 | 7.20 MB | 3.81 MB |
| E. C plus the full skeleton | 639 | 572,004 | 7.94 MB | 4.19 MB |
| Human Atlas, whole package | 2,234 | 2,288,268 | 32.96 MB | |

The portal route is the portal vein trunk with the superior mesenteric and
splenic veins. The organs sit in 8 of Human Atlas's 15 chunks, so streaming
its chunks as they are would cost over 15 MB. Step 1 has to cut its own
file. With meshopt, even set E fits the plan's 5 MB first-interaction
budget, with about 0.25 MB of app and three.js code on top.

### What a test render showed

A quick render of set B in the browser (not committed) showed four things
for Step 1 to handle:

- The lungs read as blue airway and vessel trees, not as lungs.
- The liver shows seams where its segments meet, because each segment is
  a closed mesh with its own inner walls.
- From the front, the kidneys sit behind the other abdominal organs, on
  the back wall of the abdomen.
- From the front, the portal route is barely visible behind the stomach
  and intestines. The hero view needs a camera angle or opacity that shows
  it.

## Open questions

- [ ] **caniuse-lite.** It is CC BY 4.0, which is outside the MIT, Apache,
  BSD and ISC list. It comes in at build time only, through
  `vite-plugin-solid` → `@babel/core` → `browserslist`, and never ships to
  the browser. It is credited in `ATTRIBUTION.md`. OK to keep?
- [ ] **Stale licence fields.** `data/codeine.json` gives the Human Protein
  Atlas as CC BY-SA 4.0 (`hpa_cyp2d6.licence`); it is CC BY 4.0 now.
  WikiPathways WP1604 is marked `licence_check_needed`; it is CC0. The plan
  doc's Step 0 prompt also calls HPA CC BY-SA 4.0. Fix all three?
- [ ] **ClinPGx terms.** clinpgx.org needs JavaScript, so the live terms
  were read second-hand (a 2018 PharmGKB post and an NCATS Translator
  issue). Confirm the research-use and no-resale terms before Step 4.
- [ ] **WebGPU on real hardware.** Does the preview's corner label say
  WEBGPU on your laptop? This container only has a software WebGPU adapter,
  so the WebGPU path is untested here.
- [ ] **Lungs.** Keep the airway and vessel trees, use HuBMAP v1.2's lungs
  (CC BY 4.0, but a different coordinate frame to align), or generate a
  smooth shell around the trees? Recommendation: keep the trees for Step 1
  and revisit in Polish.
- [ ] **Brain.** Load the outer surface only (saves 0.75 MB gzip)?
  Recommendation: yes.
- [ ] **Skeleton.** Full, axial with girdles, or none? Recommendation:
  full and very faint, if the real meshopt file stays under budget; axial
  with girdles if not.
- [ ] **Liver outflow.** Add the hepatic veins and the inferior vena cava
  (under 0.1 MB) so the drug can be followed out of the liver?
  Recommendation: yes.
- [ ] **Heart.** Walls only, or the full heart with valves and coronary
  vessels? Recommendation: walls only.
- [ ] **Merging to main.** No pull request is open. Say the word and I'll
  open one from `step-0-scaffold`.
- [ ] **Newer majors.** Solid 2, Vite 8 and TypeScript 7 are out. The repo
  stays on StereoGym's majors until StereoGym moves.

## Proposed Step 1: hero glass body

The plan's Step 1: load only the 10 organs, the portal vein and a faint
skin and skeleton shell as a glass body, with orbit, hover and
click-to-select, in fixed placeholder colours. It is done when the body
loads in under 5 seconds on a laptop, runs at 60 fps, and a 10-second screen
capture looks portfolio-ready. The open questions on lungs, brain, skeleton,
heart and liver outflow decide what goes in the parts list.

1. **List the parts.** `pipeline/anatomy_parts.json`, in git: one entry per
   organ (id, label, FJ ids), from the tables above. A test fails on an
   unknown id or a known duplicate (FJ3082, FJ2629).
2. **Cut the file.** `pipeline/build_anatomy.py` downloads Human Atlas's
   `atlas.json` and the chunks it needs at commit `1c38bf3` into a
   git-ignored cache and checks their SHA-256. It merges each organ's parts
   into one mesh, drops the inner walls where liver segments touch so the
   liver reads as one organ, and writes a GLB with one named node per
   organ. gltfpack (MIT, part of meshoptimizer) then quantises and
   meshopt-compresses it into `public/anatomy/`. New dependencies: numpy
   (BSD-3) and gltfpack (MIT).
3. **Load it.** three's `GLTFLoader` and `MeshoptDecoder`, both shipped with
   three (MIT). Put a content hash in the file name and give
   `/anatomy/*.glb` a one-year immutable header, since the current rules
   would serve it `no-cache`. Check that Firebase compresses it on the way
   out.
4. **Make it glass.** Reuse task 2's Fresnel material. Give the organs
   fixed placeholder hues from lavender, gold and neutrals, and keep coral
   and teal free for "site of action" and "clearance" from Step 2. Skin
   and skeleton at very low opacity. Use a fixed render order (skeleton,
   organs, portal vein, skin) with depth writes off, to avoid flicker from
   sorting about a dozen transparent layers.
5. **Make it interactive.** Orbit controls with damping and zoom limits.
   Hover lights an organ and shows its name; click selects it and eases the
   camera to frame it; Esc or a click on empty space resets. An organ list
   beside the canvas mirrors the selection for keyboard and screen reader
   users. Under reduced motion the camera cuts instead of easing.
6. **Measure.** A dev-only overlay with fps, draw calls and triangles. A
   Playwright check that the page transfers under 5 MB, that a named node
   loads for every organ and vessel in the parts list, and how long the
   first frame takes.
7. **Credit.** Fill in "Source and changes" in `public/anatomy/LICENSE`
   (Human Atlas commit, FJ ids, merge, inner-wall removal, quantisation),
   update `ATTRIBUTION.md`, and show a credit line on screen: "Anatomy:
   BodyParts3D, © DBCLS, CC BY 4.0".
8. **Show it.** Deploy a `step1` preview channel, check it on your laptop,
   and record the 10-second capture.

Two risks to watch: transparent layers can still sort badly at some camera
angles, and the liver may keep faint seams if its segments' inner walls
don't line up. The fallback for the liver is a generated smooth hull.
