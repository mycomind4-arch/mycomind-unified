# Scene Document Engine

Extracted from [bilawalsidhu/gods-eye-view](https://github.com/bilawalsidhu/gods-eye-view), MIT-licensed. Original author: Bilawal Sidhu.

## What it does

- Parses and validates bounded JSON scene projects before import.
- Enforces version compatibility, known fields, unique IDs and complexity limits.
- Validates camera coordinates, geographic anchors and explicit camera-move references.
- Validates declarative data-pack manifests, safe relative asset paths and HTTPS attribution links.
- Validates inert scene interactions and their references to selected GeoJSON packs.
- Validates Stories tags and JPEG/PNG thumbnail data URLs.
- Serializes only projects that pass the same validation boundary.

## API

- `parseSceneDocument(text)`
- `validateSceneDocument(project)`
- `stringifySceneDocument(project)`
- `validateDataPack(pack, path, anchorIds)`
- `validateAssetPath(path)`

## Install and test

```sh
npm install
npm test
```

## Boundary

This package validates and serializes scene documents. It does not provide editor state, localStorage, file dialogs, camera rendering, asset fetching, project migration/normalization or story playback. Keep storage and asset loading behind host-supplied adapters. It rejects unrecognized fields rather than executing or interpreting imported actions.
