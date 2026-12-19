import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSceneDocument,
  stringifySceneDocument,
  validateSceneDocument,
  validateAssetPath,
  SceneDocumentError,
  SCENE_DOCUMENT_VERSION,
} from '../src/index.js';

const fixture = () => ({
  version: SCENE_DOCUMENT_VERSION,
  scenes: [{
    id: 'scene-1',
    title: 'Test scene',
    anchors: [{
      id: 'anchor-1',
      title: 'Start',
      lat: 40,
      lon: -123,
      alt: 100,
      altitudeReference: 'ellipsoid',
    }],
    dataPacks: [{
      id: 'places',
      version: 1,
      format: 'geojson',
      source: { adapter: 'local', path: 'places/places.geojson' },
      attribution: { text: 'Example data', license: 'CC0' },
      placement: { altitudeReference: 'ellipsoid' },
    }],
    shots: [{
      id: 'shot-1',
      title: 'Opening',
      durationSec: 4,
      holdSec: 1,
      camera: { anchorId: 'anchor-1', heading: 0, pitch: -35, roll: 0 },
      layers: { places: { enabled: true, params: {} } },
      dataPackIds: ['places'],
      interactions: [{
        id: 'open-place',
        label: 'Open place',
        target: { packId: 'places', featureId: 'feature-1' },
        action: { type: 'card', text: 'Example place' },
      }],
    }],
  }],
});

test('valid project parses, validates and serializes without changing authored data', () => {
  const project = fixture();
  assert.deepEqual(parseSceneDocument(JSON.stringify(project)), project);
  assert.deepEqual(JSON.parse(stringifySceneDocument(project)), project);
  assert.equal(validateSceneDocument(project), project);
});

test('unknown versions, fields, unsafe object keys and invalid JSON fail closed', () => {
  for (const text of [
    '{',
    'null',
    '[]',
    JSON.stringify({ version: 99, scenes: [] }),
    JSON.stringify({ version: 7, scenes: [], execute: 'no' }),
    '{"version":7,"scenes":[],"__proto__":{"polluted":true}}',
  ]) {
    assert.throws(() => parseSceneDocument(text), SceneDocumentError);
  }
});

test('duplicate scene, shot, anchor and pack identifiers are rejected', () => {
  const p = fixture();
  p.scenes.push(structuredClone(p.scenes[0]));
  assert.throws(() => validateSceneDocument(p), /duplicate ID/);
  const q = fixture();
  q.scenes[0].shots.push(structuredClone(q.scenes[0].shots[0]));
  assert.throws(() => validateSceneDocument(q), /duplicate ID/);
  const r = fixture();
  r.scenes[0].anchors.push(structuredClone(r.scenes[0].anchors[0]));
  assert.throws(() => validateSceneDocument(r), /duplicate ID/);
  const s = fixture();
  s.scenes[0].dataPacks.push(structuredClone(s.scenes[0].dataPacks[0]));
  assert.throws(() => validateSceneDocument(s), /duplicate pack ID/);
});

test('camera bounds and missing anchor references are rejected', () => {
  const p = fixture();
  p.scenes[0].anchors[0].lat = 91;
  assert.throws(() => validateSceneDocument(p), /expected a number/);
  const q = fixture();
  q.scenes[0].shots[0].camera.anchorId = 'missing';
  assert.throws(() => validateSceneDocument(q), /unknown scene anchor/);
});

test('data pack paths reject traversal and selected pack references must exist', () => {
  const p = fixture();
  p.scenes[0].dataPacks[0].source.path = '../outside.geojson';
  assert.throws(() => validateSceneDocument(p), /relative asset path/);
  const q = fixture();
  q.scenes[0].shots[0].dataPackIds = ['missing'];
  assert.throws(() => validateSceneDocument(q), /distinct scene pack IDs/);
  assert.throws(() => validateAssetPath('https://example.com/a.geojson'));
  assert.doesNotThrow(() => validateAssetPath('packs/places_v2.geojson'));
});

test('interactions must target selected GeoJSON packs and supported inert actions', () => {
  const p = fixture();
  p.scenes[0].shots[0].interactions[0].target.packId = 'missing';
  assert.throws(() => validateSceneDocument(p), /selected GeoJSON pack/);
  const q = fixture();
  q.scenes[0].shots[0].interactions[0].action = { type: 'execute', code: 'bad' };
  assert.throws(() => validateSceneDocument(q), /unsupported action/);
});

test('input size, nesting and collection bounds are enforced', () => {
  assert.throws(() => parseSceneDocument(' '.repeat(5 * 1024 * 1024 + 1)), /5 MiB/);
  const p = fixture();
  let node = p.scenes[0].shots[0].layers.places.params;
  for (let i = 0; i < 30; i++) node = node.child = {};
  assert.throws(() => validateSceneDocument(p), /complexity limit/);
  assert.throws(() => validateSceneDocument({ version: 7, scenes: Array(257).fill({ shots: [] }) }), /256/);
});
