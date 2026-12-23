import { timingSafeEqual } from 'node:crypto';

/** Compare an incoming Bearer header without leaking token bytes through timing. */
export function isValidBearerAuthorization(authorization: string | undefined, token: string): boolean {
  if (token.length < 32 || !authorization) return false;
  const supplied = Buffer.from(authorization);
  const expected = Buffer.from(`Bearer ${token}`);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
