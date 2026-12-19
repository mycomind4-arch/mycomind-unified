import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WGS84, fromDegrees, toLonLatH, geodesicInverse, rhumbLine,
  vec, add, dot, magnitude, sphereFromPoints, rectangleCenter,
  julianFromEpochMs, julianToEpochMs,
} from '../src/index.js';

test('WGS84 forward and inverse transforms round-trip', () => {
  const ecef = fromDegrees(-123.9, 40.9, 25);
  const llh = toLonLatH(ecef);
  assert.ok(Math.abs(llh.lon - (-123.9)) < 1e-8);
  assert.ok(Math.abs(llh.lat - (40.9)) < 1e-8);
  assert.ok(Math.abs(llh.height - 25) < 0.01);
  assert.equal(WGS84.radii.x, 6378137);
});

test('geodesic inverse returns a finite positive distance', () => {
  const result = geodesicInverse(0, 0, Math.PI / 180, 0);
  assert.ok(Number.isFinite(result.distance));
  assert.ok(result.distance > 110000 && result.distance < 112000);
});

test('rhumb-line helper returns a finite distance and point function', () => {
  const result = rhumbLine({ lon: 0, lat: 0 }, { lon: 0.1, lat: 0.1 });
  assert.ok(Number.isFinite(result.distance));
  assert.equal(typeof result.at, 'function');
});

test('vector primitives and sphere bounds are usable', () => {
  const sum = add(vec(1, 2, 3), vec(2, 3, 4));
  assert.equal(dot(sum, sum), 83);
  assert.ok(Math.abs(magnitude(vec(3, 4, 0)) - 5) < 1e-12);
  const sphere = sphereFromPoints([vec(0, 0, 0), vec(2, 0, 0)]);
  assert.ok(Math.abs(sphere.radius - 1) < 1e-12);
});

test('rectangle centre and Julian epoch conversions are stable', () => {
  const centre = rectangleCenter({ west: 0, south: 0, east: 2, north: 4 });
  assert.deepEqual(centre, { lon: 1, lat: 2 });
  const epoch = 1700000000000;
  assert.ok(Math.abs(julianToEpochMs(julianFromEpochMs(epoch)) - epoch) < 1);
});
