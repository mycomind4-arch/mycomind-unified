import { describe, expect, it } from 'vitest';
import { resolvePythonExecutable } from './python-runtime';

describe('resolvePythonExecutable', () => {
  it('honors the explicit MycoMind interpreter override', () => {
    expect(resolvePythonExecutable({
      cwd: '/repo',
      homeDir: '/home/user',
      env: { MYCOMIND_PYTHON: '/custom/python' },
      fileExists: () => true,
    })).toBe('/custom/python');
  });

  it('honors the generic PYTHON override when no MycoMind override exists', () => {
    expect(resolvePythonExecutable({
      cwd: '/repo',
      homeDir: '/home/user',
      env: { PYTHON: 'python-custom' },
      fileExists: () => true,
    })).toBe('python-custom');
  });

  it('prefers the dedicated MycoMind environment when it exists', () => {
    expect(resolvePythonExecutable({
      cwd: '/repo',
      homeDir: '/home/user',
      platform: 'darwin',
      env: {},
      fileExists: path => path === '/home/user/.mycomind-python/bin/python',
    })).toBe('/home/user/.mycomind-python/bin/python');
  });

  it('uses the repository virtualenv when the dedicated environment is absent', () => {
    expect(resolvePythonExecutable({
      cwd: '/repo',
      homeDir: '/home/user',
      platform: 'darwin',
      env: {},
      fileExists: path => path === '/repo/.venv/bin/python',
    })).toBe('/repo/.venv/bin/python');
  });

  it('supports the Windows virtualenv path', () => {
    expect(resolvePythonExecutable({
      cwd: 'C:\\repo',
      homeDir: 'C:\\Users\\user',
      platform: 'win32',
      env: {},
      fileExists: path => path.endsWith('\\.venv\\Scripts\\python.exe'),
    })).toBe('C:\\repo\\.venv\\Scripts\\python.exe');
  });

  it('falls back to system Python when no virtualenv exists', () => {
    expect(resolvePythonExecutable({
      cwd: '/repo',
      homeDir: '/home/user',
      platform: 'darwin',
      env: {},
      fileExists: () => false,
    })).toBe('python3');
  });
});
