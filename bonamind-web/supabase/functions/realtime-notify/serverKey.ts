/**
 * Pick the key this function uses to publish.
 *
 * Supabase provides the new secret keys as a JSON object keyed by name
 * (SUPABASE_SECRET_KEYS) and the legacy service_role key as a plain string.
 * The legacy key stops working once legacy keys are disabled, so any new key
 * wins over it.
 */
export function pickServerKey(
  secretKeys: string | undefined,
  legacyKey: string | undefined,
): string | undefined {
  let keys: Record<string, string> = {};
  try {
    keys = JSON.parse(secretKeys || '{}') ?? {};
  } catch {
    console.error('[realtime-notify] SUPABASE_SECRET_KEYS is not valid JSON; using the legacy key');
  }
  return keys.default || Object.values(keys).find(Boolean) || legacyKey;
}
