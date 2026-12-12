/**
 * Generates a unique, offline-safe identifier with an optional domain prefix.
 */
export function generateId(prefix = 'id'): string {
  const timestampPart = Date.now().toString(36);
  const randomPart = Math.random().toString(36).slice(2, 10);
  const extraPart = Math.random().toString(36).slice(2, 6);
  return `${prefix}_${timestampPart}_${randomPart}${extraPart}`;
}

/**
 * Derives a deterministic positive 31-bit integer for Android PendingIntent request codes.
 */
export function generateAndroidAlarmId(seed: string): number {
  let hash = 5381;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 33 + seed.charCodeAt(i)) % 2000000000;
  }
  const positive = Math.abs(hash) % 2000000000;
  return positive === 0 ? 1 : positive;
}
