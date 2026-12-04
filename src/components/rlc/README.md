# The Rolex Learning Center scene

The 3D hero on the home page (`HeroModel.tsx`) loads `scene.ts` in its own chunk. The scene is
split into parts that each build their own objects and implement `Part` (see `core.ts`):

| File | What it is |
| --- | --- |
| `core.ts` | Construction timeline (`T`), the GPU construction motion (`animate`, `depthFor`, `uTime`), helpers, the `Part` / `Ctx` / `Frame` interfaces. Shared: change with care. |
| `plan.ts` | The shape of the building: plan size, arches (`lift`, `floorY`, `roofY`…), patios, rooflights, named places. Others import it; keep its exports stable. |
| `landmarks.ts` | Where the EPFL letters stand (west of the building, facing the plaza), their own frame (`fromLetters`, `toLetters`) for anything laid out round them, and the street-view eye. |
| `building.ts` | The shell, roof, facade, patios; `setRoofOpen(t)` for looking inside. |
| `interior.ts` | Everything inside: library, desks, Forum Rolex, Le Klee, work bubbles, people, lamps. |
| `site.ts` + `site-*.ts` | Ground, paths, the red path, street lamps, the EPFL letters, trees, people, Lake Geneva, the Alps and the Jura. |
| `campus-data.ts` | The EPFL campus traced from the official map: `CAMPUS_BLOCKS`, `ROADS`, `AREAS`, `M1_STATIONS`, `HOUSES`, `insideBlock`. Calibration at the top. |
| `campus.ts` + `campus-*.ts` | Builds the campus from that data: facades, roofs, night windows, the m1 metro, cars, houses. |
| `atmosphere.ts` + `atmosphere-*.ts` | Sky, height haze, sun and moon, shadows that follow the view, reflections. |
| `post-pipeline.ts`, `post-bloom.ts` | How a frame is rendered: MSAA HDR target, ambient occlusion, bloom, grading, quality tiers. |
| `neural.ts`, `neural-*.ts` | The projection (the page's button; called the lens in the code): a neural network projected onto the building (`setLens(target)` eases itself). |
| `camera-rig.ts` | Views and camera flights. |
| `camera-walk.ts` | Walking at eye level: where one can stand (`standY`, the building's sloping floor included), picking the ground under a click, the places to go to, and the plan (map) data. |
| `ui-hotspots.ts` | Hotspot data (the places inside and their notes), marker projection and occlusion. |
| `scene.ts` | Puts it together: renderer, camera and controls, modes, zoom, theme, loop, and the `SceneHandle`. |

Dev hook (development builds only): `window.__rlc` is the `SceneHandle`, with `finish()`, `peek(eye, look)`,
`stats()`, `setRoofOpen(t)`, `setLens(t)`, `setTime(t)`, `setMode(m)`, `zoomBy(k)`, `flyTo(id)`, `replay()`,
`state()`, and for walking `goTo(id)`, `walkTo(x, z)`, `press(key, down)`.

Conventions

- Metres. The building is centred at the origin. **x grows to the west, z grows to the north**, y is up.
- Everything that appears is built in by the construction clock (`frame.build`, `uTime`), using the
  `animate(material, kind)` patches: `tile`, `grow`, `pop`, `draw`. With reduced motion the clock
  starts at 100 s, so everything is simply there.
- `applyLook(night)` gets 0 for the light theme (day) and 1 for the dark theme (night), easing between.
- Respect `ctx.coarse` (phones and tablets): less detail, fewer instances, no heavy effects.
- Keep draw calls low: merge geometry, use `InstancedMesh`.
