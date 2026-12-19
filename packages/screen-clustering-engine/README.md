# Screen Clustering Engine

Extracted from [bilawalsidhu/gods-eye-view](https://github.com/bilawalsidhu/gods-eye-view), MIT-licensed. Original author: Bilawal Sidhu.

## What it does

- Clusters projected points in CSS-pixel screen space.
- Uses KDBush range queries to avoid scanning every point for every cluster.
- Preserves deterministic point order and seed-first cluster membership.
- Can retain clusters across zoom-in passes, with horizon/occlusion callbacks.
- Returns cluster world-position averages, single point IDs and state for the next pass.

## API

`clusterScreenPoints({ points, pixelRange, minimumClusterSize, viewHeight, eyeHeight, previous, project, isOccluded })`

The caller supplies already-visible points, a projection callback and an occlusion callback. It does not own a map, camera, renderer or geographic projection.

## Install and test

```sh
npm install
npm test
```

KDBush is the only runtime dependency. This engine is useful for map markers, dense dashboards, spatial alert maps and any canvas/WebGL viewport with many points.

## Limits

The algorithm deliberately mirrors God's Eye View's screen-clustering behavior; it is not a generic DBSCAN implementation. Inputs must be finite and correctly projected by the host renderer. Review the upstream license in `LICENSE`.
