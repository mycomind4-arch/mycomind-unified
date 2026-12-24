export type CapabilityManifestMetadata = {
  capabilityId: string;
  manifestPath: string | null;
  manifestType: 'package.json' | 'pyproject.toml' | 'none';
  parseStatus: 'parsed' | 'missing' | 'invalid' | 'unsupported';
  packageName?: string;
  version?: string;
  description?: string;
  license?: string;
  requiresPython?: string;
  runtimeDependencies: string[];
  optionalDependencies: string[];
  developmentDependencies: string[];
  scriptNames: string[];
  exportNames: string[];
  internalDependencies?: Array<{ name: string; targetCapabilityIds: string[] }>;
  uncataloguedInternalDependencies?: string[];
};

const boundedStrings = (value: unknown, max = 120): string[] => Array.isArray(value)
  ? [...new Set(value.filter((item): item is string => typeof item === 'string').map(item => item.trim()).filter(Boolean))].slice(0, max)
  : [];
const boundedRecordKeys = (value: unknown): string[] => value && typeof value === 'object' && !Array.isArray(value)
  ? Object.keys(value as Record<string, unknown>).filter(key => /^[a-zA-Z0-9@/._-]{1,180}$/.test(key)).slice(0, 200)
  : [];
const boundedText = (value: unknown, max = 500): string | undefined => typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : undefined;

export function parsePackageJsonManifest(capabilityId: string, manifestPath: string, raw: string): CapabilityManifestMetadata {
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('manifest must be an object');
    return {
      capabilityId, manifestPath, manifestType: 'package.json', parseStatus: 'parsed',
      ...(boundedText(value.name, 180) ? { packageName: boundedText(value.name, 180) } : {}),
      ...(boundedText(value.version, 80) ? { version: boundedText(value.version, 80) } : {}),
      ...(boundedText(value.description) ? { description: boundedText(value.description) } : {}),
      ...(boundedText(value.license, 100) ? { license: boundedText(value.license, 100) } : {}),
      runtimeDependencies: boundedRecordKeys(value.dependencies),
      optionalDependencies: boundedRecordKeys(value.optionalDependencies),
      developmentDependencies: boundedRecordKeys(value.devDependencies),
      scriptNames: boundedRecordKeys(value.scripts),
      exportNames: boundedRecordKeys(value.exports)
    };
  } catch {
    return { capabilityId, manifestPath, manifestType: 'package.json', parseStatus: 'invalid', runtimeDependencies: [], optionalDependencies: [], developmentDependencies: [], scriptNames: [], exportNames: [] };
  }
}

/**
 * Deliberately narrow TOML reader for standard PEP 621 metadata. It accepts quoted
 * strings and arrays of quoted strings only; unsupported TOML forms are omitted,
 * never evaluated or interpreted as executable configuration.
 */
export function parsePyProjectManifest(capabilityId: string, manifestPath: string, raw: string): CapabilityManifestMetadata {
  const sections = new Map<string, string[]>();
  let section = '';
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    const header = trimmed.match(/^\[([a-zA-Z0-9_.-]+)\]$/);
    if (header) { section = header[1]; sections.set(section, sections.get(section) || []); continue; }
    if (section) sections.get(section)!.push(trimmed);
  }
  const project = sections.get('project') || [];
  const readScalar = (key: string) => {
    const line = project.find(value => value.startsWith(key + ' ='));
    const match = line?.match(/^\w[\w-]*\s*=\s*"((?:[^"\\]|\\.)*)"\s*(?:#.*)?$/);
    return match?.[1]?.replace(/\\"/g, '"').slice(0, 500);
  };
  const readArray = (lines: string[], key: string) => {
    const start = lines.findIndex(value => value.startsWith(key + ' ='));
    if (start < 0) return [];
    let source = lines[start].slice(lines[start].indexOf('=') + 1);
    for (let index = start + 1; index < lines.length && source.indexOf(']') < 0; index++) source += ' ' + lines[index];
    if (!source.includes('[') || !source.includes(']')) return [];
    return boundedStrings([...source.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(match => match[1].replace(/\\"/g, '"')));
  };
  const optionalDependencies = (sections.get('project.optional-dependencies') || []).flatMap(line => {
    const match = line.match(/^[a-zA-Z0-9_.-]+\s*=\s*\[(.*)\]\s*$/);
    return match ? [...match[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(item => item[1]) : [];
  });
  const name = readScalar('name');
  const licenseLine = project.find(value => value.startsWith('license =')) || '';
  const license = licenseLine.match(/(?:text|file)\s*=\s*"([^"]+)"/)?.[1];
  if (!name) return { capabilityId, manifestPath, manifestType: 'pyproject.toml', parseStatus: 'unsupported', runtimeDependencies: [], optionalDependencies: [], developmentDependencies: [], scriptNames: [], exportNames: [] };
  return {
    capabilityId, manifestPath, manifestType: 'pyproject.toml', parseStatus: 'parsed', packageName: name,
    ...(license ? { license: license.slice(0, 100) } : {}),
    ...(readScalar('version') ? { version: readScalar('version') } : {}),
    ...(readScalar('description') ? { description: readScalar('description') } : {}),
    ...(readScalar('requires-python') ? { requiresPython: readScalar('requires-python') } : {}),
    runtimeDependencies: readArray(project, 'dependencies'),
    optionalDependencies: [...new Set(optionalDependencies)].slice(0, 120),
    developmentDependencies: [],
    scriptNames: boundedRecordKeys(Object.fromEntries((sections.get('project.scripts') || []).map(line => [line.split('=')[0].trim(), true]))),
    exportNames: []
  };
}

export function missingCapabilityManifest(capabilityId: string): CapabilityManifestMetadata {
  return { capabilityId, manifestPath: null, manifestType: 'none', parseStatus: 'missing', runtimeDependencies: [], optionalDependencies: [], developmentDependencies: [], scriptNames: [], exportNames: [] };
}


/** Link declared internal package names to catalog entries without installing or resolving versions. */
export function resolveInternalDependencyEdges(manifests: readonly CapabilityManifestMetadata[]): CapabilityManifestMetadata[] {
  const targets = new Map<string, string[]>();
  for (const item of manifests) {
    if (!item.packageName) continue;
    targets.set(item.packageName, [...(targets.get(item.packageName) || []), item.capabilityId]);
  }
  return manifests.map(item => {
    const declared = [...item.runtimeDependencies, ...item.optionalDependencies, ...item.developmentDependencies];
    const parsedNames = declared.map(spec => {
      const match = spec.match(/^(@[^/\s]+\/[^<>=!~\s;]+|[a-zA-Z0-9_.-]+)/);
      return match?.[1];
    }).filter((name): name is string => !!name && (name.startsWith('@mycomind/') || name.startsWith('@mailmypdf/')));
    const internalNames = [...new Set(parsedNames)];
    const internalDependencies = internalNames.flatMap(name => {
      const targetCapabilityIds = targets.get(name);
      return targetCapabilityIds ? [{ name, targetCapabilityIds }] : [];
    });
    const uncataloguedInternalDependencies = internalNames.filter(name => !targets.has(name));
    return { ...item, internalDependencies, uncataloguedInternalDependencies };
  });
}
