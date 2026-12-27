/** Parse the numeric sequence cursor supplied by EventSource on automatic reconnect. */
export function resolveSseCursor(queryAfter?: string | null, lastEventId?: string | null): number {
  const candidates = [queryAfter, lastEventId]
    .map(value => typeof value === 'string' && /^\d{1,16}$/.test(value.trim()) ? Number(value.trim()) : NaN)
    .filter(value => Number.isSafeInteger(value) && value >= 0);
  return candidates.length ? Math.max(...candidates) : 0;
}
