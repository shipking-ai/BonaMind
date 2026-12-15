import { requireSupabase } from '../services/database/supabase';

/**
 * A link to the signed-in user's Stripe billing portal, or null if they have
 * never subscribed. The server finds the subscription from the login, so this
 * works even when the account is missing its saved Stripe customer id.
 */
export async function getBillingPortalUrl(): Promise<string | null> {
  const { data: { session } } = await requireSupabase().auth.getSession();
  const token = session?.access_token;
  const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || ''}/api/stripe/portal`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: '{}',
  });
  const json = await res.json().catch(() => ({}));
  if (json.url) return json.url;
  if (json.code === 'no_billing_account') return null;
  throw new Error(json.error || "Couldn't open billing. Please try again.");
}
