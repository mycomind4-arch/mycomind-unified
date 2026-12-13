import { describe, expect, it } from 'vitest';
import { finishGoogleDriveOAuth, GOOGLE_REDIRECT_URI, startGoogleDriveOAuth } from './google-drive-auth';

describe('Google Drive OAuth setup', () => {
  it('uses a loopback callback on the local API', () => {
    expect(GOOGLE_REDIRECT_URI).toBe(process.env.MYCOMIND_GOOGLE_REDIRECT_URI || `http://127.0.0.1:${process.env.PORT || 4326}`);
  });
  it('rejects malformed OAuth client details before writing credentials', () => {
    expect(() => startGoogleDriveOAuth('not-a-client-id', 'short')).toThrow(/valid Google OAuth client/);
  });
  it('rejects callbacks without a matching short-lived state', async () => {
    await expect(finishGoogleDriveOAuth('code', 'not-a-real-state')).rejects.toThrow(/expired or the state did not match/);
  });
});
