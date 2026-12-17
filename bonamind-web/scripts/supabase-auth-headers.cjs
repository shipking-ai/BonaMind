/**
 * Request headers for a Supabase API key.
 *
 * Legacy keys are JWTs and must also be sent as the Bearer token, or the
 * request runs as `anon`. The newer `sb_secret_` / `sb_publishable_` keys are
 * not JWTs, and Supabase rejects them as a Bearer token.
 */
function supabaseAuthHeaders(key) {
  return key.startsWith('sb_') ? { apikey: key } : { apikey: key, Authorization: `Bearer ${key}` };
}

module.exports = { supabaseAuthHeaders };
