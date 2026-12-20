import { execFileSync } from 'node:child_process';

const SECURITY_CLI = '/usr/bin/security';

/** Read a secret from the current macOS user's login Keychain. */
export function readKeychainCredential(service: string, account: string): string | null {
  try {
    const value = execFileSync(SECURITY_CLI, ['find-generic-password', '-s', service, '-a', account, '-w'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
    }).trim();
    return value || null;
  } catch {
    return null;
  }
}

/** Store or update a secret without writing it to application files or logs. */
export function writeKeychainCredential(service: string, account: string, value: string): void {
  execFileSync(SECURITY_CLI, ['add-generic-password', '-U', '-s', service, '-a', account, '-w', value], {
    stdio: 'ignore',
    timeout: 5000,
  });
}

/** Remove a saved secret. Missing entries are treated as already disconnected. */
export function deleteKeychainCredential(service: string, account: string): void {
  try {
    execFileSync(SECURITY_CLI, ['delete-generic-password', '-s', service, '-a', account], {
      stdio: 'ignore',
      timeout: 5000,
    });
  } catch {
    // The Keychain item may not exist yet.
  }
}
