/**
 * Which Stripe subscriptions belong to a BonaMind account.
 *
 * Ownership is `metadata.supabase_user_id` on the subscription, written by our
 * own checkout. Never take a customer or subscription id from `user_metadata`:
 * the signed-in user can edit that.
 */
import type Stripe from 'stripe';

/** Grants access, or would once the customer fixes their card. */
const LIVE: ReadonlySet<string> = new Set(['active', 'trialing', 'past_due', 'unpaid', 'paused']);
const ENDED: ReadonlySet<string> = new Set(['canceled', 'incomplete_expired']);

export const isLive = (subscription: Stripe.Subscription) => LIVE.has(subscription.status);
export const grantsAccess = (subscription: Stripe.Subscription) =>
  subscription.status === 'active' || subscription.status === 'trialing';

/**
 * Every subscription the account has had, the most useful first.
 *
 * Stripe's search index can lag by a minute or so, so a brand new subscription
 * is also looked for through customers with the account's email address. An
 * email match alone proves nothing: the metadata still has to name this user.
 */
export async function findSubscriptions(
  stripe: Stripe,
  userId: string,
  email?: string | null,
): Promise<Stripe.Subscription[]> {
  const [searched, customers] = await Promise.all([
    stripe.subscriptions.search({ query: `metadata['supabase_user_id']:'${userId}'`, limit: 100 }),
    email ? stripe.customers.list({ email, limit: 100 }) : { data: [] as Stripe.Customer[] },
  ]);
  const listed = await Promise.all(
    customers.data.map((customer) =>
      stripe.subscriptions.list({ customer: customer.id, status: 'all', limit: 100 })),
  );

  const found = new Map<string, Stripe.Subscription>();
  // Listed results go last: they are current, the search index may not be.
  for (const subscription of [...searched.data, ...listed.flatMap((page) => page.data)]) {
    if (subscription.metadata?.supabase_user_id === userId) found.set(subscription.id, subscription);
  }
  const rank = (s: Stripe.Subscription) => (grantsAccess(s) ? 0 : isLive(s) ? 1 : 2);
  return [...found.values()].sort((a, b) => rank(a) - rank(b));
}

/**
 * Stop all future charges for an account. Throws if any cancellation fails, so
 * the caller can keep the account rather than orphan a paid subscription.
 */
export async function cancelSubscriptions(userId: string, email?: string | null): Promise<void> {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) return; // billing is not set up here, so nothing can be charged
  const StripeClient = (await import('stripe')).default;
  const stripe = new StripeClient(secretKey);
  for (const subscription of await findSubscriptions(stripe, userId, email)) {
    if (!ENDED.has(subscription.status)) await stripe.subscriptions.cancel(subscription.id);
  }
}

export const customerIdOf = (subscription: Stripe.Subscription): string =>
  typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id;

/** End of the paid period; newer Stripe API versions keep it on the items. */
export function periodEnd(subscription: Stripe.Subscription): string {
  const seconds =
    subscription.items?.data?.[0]?.current_period_end ??
    (subscription as { current_period_end?: number }).current_period_end;
  return seconds ? new Date(seconds * 1000).toLocaleDateString() : 'N/A';
}
