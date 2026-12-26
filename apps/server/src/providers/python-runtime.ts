import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve, win32 } from 'node:path';

export interface PythonRuntimeOptions {
  cwd?: string;
  homeDir?: string;
  platform?: NodeJS.Platform;
  env?: NodeJS.ProcessEnv;
  fileExists?: (path: string) => boolean;
}

/**
 * Resolve the interpreter for bundled Python workers.
 * Explicit owner configuration wins; otherwise prefer the dedicated
 * MycoMind Python environment, then the repository virtualenv.
 */
export function resolvePythonExecutable(options: PythonRuntimeOptions = {}): string {
  const env = options.env ?? process.env;
  const configured = env.MYCOMIND_PYTHON?.trim() || env.PYTHON?.trim();
  if (configured) return configured;

  const platform = options.platform ?? process.platform;
  const pathApi = platform === 'win32' ? win32 : { join, resolve };
  const cwd = options.cwd ?? process.cwd();
  const homeDir = options.homeDir ?? homedir();
  const pythonDir = platform === 'win32' ? 'Scripts' : 'bin';
  const pythonFile = platform === 'win32' ? 'python.exe' : 'python';
  const dedicatedPython = pathApi.join(homeDir, '.mycomind-python', pythonDir, pythonFile);
  const projectPython = pathApi.join(cwd, '.venv', pythonDir, pythonFile);
  const fileExists = options.fileExists ?? existsSync;

  if (fileExists(dedicatedPython)) return dedicatedPython;
  if (fileExists(projectPython)) return projectPython;
  return 'python3';
}
