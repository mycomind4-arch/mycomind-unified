import { describe, expect, it } from 'vitest';
import { missingCapabilityManifest, parsePackageJsonManifest, parsePyProjectManifest, resolveInternalDependencyEdges } from './capability-manifests';

describe('engine manifest metadata', () => {
  it('extracts bounded package metadata without returning executable script bodies', () => {
    const result = parsePackageJsonManifest('library:packages/sample', 'packages/sample/package.json', JSON.stringify({
      name: '@mycomind/sample', version: '1.2.3', license: 'MIT', dependencies: { zod: '^4', 'pdf-lib': '^1' },
      optionalDependencies: { sharp: '^1' }, devDependencies: { vitest: '^5' },
      scripts: { build: 'run arbitrary command', test: 'test' }, exports: { '.': './src/index.ts' }
    }));
    expect(result).toMatchObject({ packageName: '@mycomind/sample', version: '1.2.3', license: 'MIT', runtimeDependencies: ['zod', 'pdf-lib'], optionalDependencies: ['sharp'], developmentDependencies: ['vitest'], scriptNames: ['build', 'test'], exportNames: ['.'] });
    expect(JSON.stringify(result)).not.toContain('run arbitrary command');
  });

  it('reads only supported PEP 621 project fields and optional dependency names', () => {
    const result = parsePyProjectManifest('engine:engines/example', 'engines/example/pyproject.toml', [
      '[project]', 'name = "example-engine"', 'version = "0.1.0"', 'description = "Example"',
      'requires-python = ">=3.11"',
      'license = { text = \"MIT\" }', 'dependencies = ["httpx>=0.2",', '  "pydantic>=2"]',
      '[project.optional-dependencies]', 'browser = ["browser-use>=1,<2"]'
    ].join('\n'));
    expect(result).toMatchObject({ parseStatus: 'parsed', packageName: 'example-engine', requiresPython: '>=3.11', license: 'MIT', runtimeDependencies: ['httpx>=0.2', 'pydantic>=2'], optionalDependencies: ['browser-use>=1,<2'] });
  });

  it('reports invalid and missing manifests explicitly', () => {
    expect(parsePackageJsonManifest('x', 'x/package.json', '{bad').parseStatus).toBe('invalid');
    expect(missingCapabilityManifest('engine:x')).toMatchObject({ manifestType: 'none', parseStatus: 'missing' });
  });
});


it('links internal package dependencies to cataloged capabilities without claiming installability', () => {
  const linked = parsePackageJsonManifest('library:a', 'a/package.json', JSON.stringify({ name: '@mycomind/a', dependencies: { '@mycomind/b': '^1', '@mycomind/missing': '^2', zod: '^4' } }));
  const target = parsePackageJsonManifest('library:b', 'b/package.json', JSON.stringify({ name: '@mycomind/b' }));
  const result = resolveInternalDependencyEdges([linked, target]);
  expect(result[0].internalDependencies).toEqual([{ name: '@mycomind/b', targetCapabilityIds: ['library:b'] }]);
  expect(result[0].uncataloguedInternalDependencies).toEqual(['@mycomind/missing']);
});
