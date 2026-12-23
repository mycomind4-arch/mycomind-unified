import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { getProjectEnvironment, scanProjectEnvironment } from './agent-environment';
import { listWorldVariables } from './agent-world-model';

const roots:string[]=[];
afterEach(()=>{for(const root of roots.splice(0))rmSync(root,{recursive:true,force:true});});

describe('read-only environment ingestion',()=>{
 it('persists manifest inventory and world metrics while skipping hidden, generated and symlinked paths',()=>{
  const root=mkdtempSync(join(tmpdir(),'mycomind-env-'));roots.push(root);
  mkdirSync(join(root,'src'));mkdirSync(join(root,'node_modules'));mkdirSync(join(root,'.private'));
  writeFileSync(join(root,'package.json'),JSON.stringify({name:'fixture-app',dependencies:{react:'^19'},devDependencies:{vite:'^6'},scripts:{build:'vite build'}}));
  writeFileSync(join(root,'src','main.ts'),'export const ready = true;');
  writeFileSync(join(root,'node_modules','ignored.js'),'not inventoried');
  writeFileSync(join(root,'.private','package.json'),JSON.stringify({dependencies:{secret:'1'}}));
  const outside=mkdtempSync(join(tmpdir(),'mycomind-env-outside-'));roots.push(outside);writeFileSync(join(outside,'leak.txt'),'must not follow');symlinkSync(outside,join(root,'linked'));
  const scope={scopeType:'project' as const,scopeId:'env-test-'+Date.now()};
  const result=scanProjectEnvironment(root,scope);
  expect(result.fileCount).toBe(2);
  expect(result.manifestCount).toBe(1);
  expect(result.manifests).toHaveLength(1);
  expect(result.dependencies).toEqual(['react','vite']);
  expect(result.scripts).toContain('package.json:build');
  expect(JSON.stringify(result)).not.toContain('must not follow');
  expect(getProjectEnvironment(scope)?.dependencyCount).toBe(2);
  expect(listWorldVariables(scope).some((v:any)=>v.variable_key==='environment.dependency_count')).toBe(true);
 });
});
