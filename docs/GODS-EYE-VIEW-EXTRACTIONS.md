# God's Eye View Extraction Status

- Upstream: https://github.com/bilawalsidhu/gods-eye-view
- Author: Bilawal Sidhu
- Source revision used for extraction: bc6132e1f65dddcd7f0cf10edb33cf0ee4b07ba6
- License: MIT
- Extracted: 2026-12-05
- Local destination: /Users/macdizzle/Standalone Engines/Third-Party Engines/Gods Eye View/

## Packages and test results

| Package | Scope | Tests | Result |
|---|---|---:|---|
| Geospatial Core Engine | WGS84 transforms, vectors, geodesics, rhumb lines, spheres, time/geometry primitives | 5 | PASS |
| GeoJSON Geometry Engine | Line stitching, polygon operations, antimeridian-aware proximity and area helpers | 2 | PASS |
| Share Link Engine | Share route parsing and URL construction | 3 | PASS |
| Weather Effects Engine | Bounded weather effect profiles and altitude attenuation | 6 | PASS |
| Rate Limit Engine | In-memory rolling-window per-client and global limits | 1 | PASS |
| Screen Clustering Engine | KDBush-backed screen-space clusters and zoom persistence | 6 | PASS |
| Scene Playback Engine | Queue order, adapter phases, cancellation, cleanup and playback clock | 38 | PASS |
| Scene Document Engine | Bounded JSON, schema/version checks, cameras, data packs, interactions and safe serialization | 7 | PASS |
| **Total** | **8 extracted packages** | **68** | **PASS** |

## Extraction boundaries

- Only independently reusable modules and relevant tests were copied. The complete application, providers, datasets, imagery and user interface were not copied.
- The Geospatial Core Engine uses a locally authored smoke suite rather than the full upstream Cesium-backed suite.
- GeoJSON, Share Link, Weather Effects, Rate Limit, Screen Clustering and Scene Playback tests are upstream tests adapted for their extracted package paths.
- Scene Document Engine includes the upstream bounded document validator and its required field, camera, pack, interaction and Stories metadata helpers. Its independent tests cover safe parse/serialize, bounds and malformed references.
- The Screen Clustering Engine depends on KDBush 4.x. Points must already be projected to screen coordinates; projection and occlusion remain host responsibilities.
- The Scene Playback Engine contains the renderer-agnostic queue runner and playback clock. It does not include the scene editor, persistence, camera interpolation, media authoring or telemetry recording UI.
- The Scene Document Engine validates and serializes authored project documents. It does not provide editor state, local storage, file dialogs, asset loading or camera capture.
- A generic standalone scene recorder/capture controller was not isolated. Scene authoring/recording remains a future candidate; do not mistake the document serializer or playback runtime for a recorder.
- The full upstream Cesium-backed geospatial suite was not run. The upstream repository's package metadata requires Node 24.14+ or Node 26, while this Mac runtime is Node 22.
- All 68 local tests across the eight packages passed.

## License and data cautions

- Each package includes the upstream MIT license and attribution.
- Upstream application-code licensing does not automatically grant redistribution rights for every third-party feed, map tile, CCTV catalog, model or bundled dataset. Those were deliberately excluded.
- Review transitive dependencies and data-source terms before integrating an engine into a product.
# God's Eye View — reusable engine extractions

Source: https://github.com/bilawalsidhu/gods-eye-view  
Upstream author: Bilawal Sidhu  
Upstream revision: bc6132e1f65dddcd7f0cf10edb33cf0ee4b07ba6  
License: MIT — see LICENSE in this folder.

## Extracted packages

1. **Geospatial Core Engine** — vectors, WGS84 ellipsoid transforms, frames, geodesics, horizon/frustum tests, celestial and time math, quaternions, rhumb lines, polylines and bounding spheres.
2. **GeoJSON Geometry Engine** — line stitching, polygon/ring operations, simplification, corridor buffering, point-in-polygon, nearest-point and approximate distance/area helpers.
3. **Share Link Engine** — parse share routes and build app-root/share URLs. Path/URL handling only; it does not include the app's full binary view-state codec.
4. **Weather Effects Engine** — derive bounded weather effect profiles and altitude attenuation. Math only, not a weather feed or renderer.
5. **Rate Limit Engine** — dependency-free rolling-window limiter with injectable time and per-client/global limits.
6. **Screen Clustering Engine** — KDBush-backed screen-space clustering with zoom-stable cluster state and caller-supplied projection/occlusion callbacks.
7. **Scene Playback Engine** — renderer-agnostic shot queue execution, adapter phases, cancellation, scene cleanup and playback clock.
8. **Scene Document Engine** — bounded scene JSON parsing, validation, safe asset references, camera/data-pack/interaction validation and serialization.

## Validation status

All eight extracted packages have passing local Node.js tests: **68 tests total** (Geospatial Core 5, GeoJSON Geometry 2, Share Link 3, Weather Effects 6, Rate Limit 1, Screen Clustering 6, Scene Playback 38, Scene Document 7).

The geospatial package uses focused independent smoke tests rather than the full upstream Cesium-backed test suite. The playback package excludes the editor and recording UI. The document package validates and serializes scene documents, but does not itself capture camera movements or provide a scene editor.

## Integration notes

- Packages are private local library components, not published npm packages.
- Check each engine's package.json and source imports before integration.
- Rate limiting is in-memory and not distributed across server instances.
- Screen clustering requires already-projected points and caller-provided visibility/occlusion callbacks.
- Scene playback requires an adapter that honors cancellation during pending asynchronous work.
- Scene document validation does not load assets or execute imported actions.
- A generic standalone scene recorder/capture controller has not yet been isolated.
- Do not treat public-data feeds, map imagery, CCTV catalogs, or bundled datasets as freely redistributable merely because application code is MIT-licensed.
- Preserve attribution and the MIT license when reusing or modifying extracted code.
