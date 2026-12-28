import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { call, makeRes } from './helpers.js';
import webhookHandler from '../stripe-webhook.js';

/**
 * What must hold for a real customer: a failed write is retried, access
 * follows the subscription, billing is always reachable, and closing an
 * account stops the charges.
 */

const supabase = vi.hoisted(() => ({
  auth: {
    getUser: vi.fn(),
    admin: { getUserById: vi.fn(), updateUserById: vi.fn(), deleteUser: vi.fn() },
  },
  from: vi.fn(),
}));

const stripe = vi.hoisted(() => ({
  checkout: { sessions: { create: vi.fn() } },
  billingPortal: { sessions: { create: vi.fn() } },
  subscriptions: { retrieve: vi.fn(), search: vi.fn(), list: vi.fn(), cancel: vi.fn() },
  customers: { retrieve: vi.fn(), list: vi.fn() },
  prices: { retrieve: vi.fn() },
  webhooks: { constructEvent: vi.fn() },
}));

const sendEmail = vi.hoisted(() => vi.fn());

vi.mock('@supabase/supabase-js', () => ({ createClient: () => supabase }));
vi.mock('stripe', () => ({ default: class { constructor() { return stripe; } } }));
vi.mock('resend', () => ({ Resend: class { emails = { send: sendEmail }; } }));

const USER_ID = '00000000-0000-4000-8000-000000000001';
const ADMIN_ID = '00000000-0000-4000-8000-0000000000aa';
const AUTH = { authorization: 'Bearer valid-token' };
const baseUser = { id: USER_ID, email: 'buyer@example.com', app_metadata: {}, user_metadata: {} };

let ledgerInserts: any[];
let deletedFrom: string[];

function signIn(user: any = baseUser) {
  supabase.auth.getUser.mockResolvedValue({ data: { user }, error: null });
  supabase.auth.admin.getUserById.mockResolvedValue({ data: { user }, error: null });
}

beforeEach(() => {
  ledgerInserts = [];
  deletedFrom = [];
  supabase.from.mockImplementation((table: string) => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
    insert: async (row: any) => { if (table === 'processed_webhook_events') ledgerInserts.push(row); return { error: null }; },
    delete: () => ({ eq: async () => { deletedFrom.push(table); return { error: null }; } }),
  }));
  supabase.auth.admin.updateUserById.mockResolvedValue({ data: {}, error: null });
  supabase.auth.admin.deleteUser.mockResolvedValue({ data: {}, error: null });
  stripe.subscriptions.search.mockResolvedValue({ data: [] });
  stripe.subscriptions.list.mockResolvedValue({ data: [] });
  stripe.subscriptions.cancel.mockResolvedValue({});
  stripe.customers.list.mockResolvedValue({ data: [] });
  stripe.prices.retrieve.mockResolvedValue({ id: 'price_1', livemode: false });
  stripe.checkout.sessions.create.mockResolvedValue({ url: 'https://checkout.stripe.com/x' });
  stripe.billingPortal.sessions.create.mockResolvedValue({ url: 'https://billing.stripe.com/x' });
  sendEmail.mockResolvedValue({ data: { id: 'e' }, error: null });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  signIn();
});

afterEach(() => { vi.resetAllMocks(); });

const subscription = (over: any = {}) => ({
  id: 'sub_1', customer: 'cus_1', status: 'active', trial_end: null,
  metadata: { supabase_user_id: USER_ID },
  items: { data: [{ current_period_end: 2_000_000_000 }] },
  ...over,
});

async function webhook(type: string, object: any) {
  // Stripe's current view of the subscription, unless a test sets another.
  if (type.startsWith('customer.subscription')) stripe.subscriptions.retrieve.mockResolvedValueOnce(object);
  stripe.webhooks.constructEvent.mockReturnValue({ id: 'evt_1', type, data: { object } });
  const res = makeRes();
  await webhookHandler({ method: 'POST', headers: { 'stripe-signature': 's' }, body: 'raw' } as any, res);
  return res.state;
}

const savedUser = () => supabase.auth.admin.updateUserById.mock.calls[0]?.[1];

describe('webhook: no billing change is silently lost', () => {
  it('asks Stripe to retry when saving the status fails', async () => {
    supabase.auth.admin.updateUserById.mockResolvedValue({ data: null, error: { message: 'db down' } });
    const { status } = await webhook('customer.subscription.updated', subscription());
    expect(status).toBe(500);
    expect(ledgerInserts).toEqual([]);
  });

  it('never overwrites an account it could not read', async () => {
    supabase.auth.admin.getUserById.mockResolvedValue({ data: { user: null }, error: { status: 503, message: 'db down' } });
    const { status } = await webhook('customer.subscription.updated', subscription());
    expect(status).toBe(500);
    expect(supabase.auth.admin.updateUserById).not.toHaveBeenCalled();
  });

  it('accepts events for an account that has been deleted', async () => {
    supabase.auth.admin.getUserById.mockResolvedValue({ data: { user: null }, error: { status: 404, message: 'User not found' } });
    const { status } = await webhook('customer.subscription.deleted', subscription({ status: 'canceled' }));
    expect(status).toBe(200);
    expect(supabase.auth.admin.updateUserById).not.toHaveBeenCalled();
  });

  it('finds the subscription on invoices from current Stripe API versions', async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(subscription());
    const { status } = await webhook('invoice.payment_succeeded', {
      parent: { subscription_details: { subscription: 'sub_1' } }, amount_paid: 799, currency: 'usd',
    });
    expect(status).toBe(200);
    expect(stripe.subscriptions.retrieve).toHaveBeenCalledWith('sub_1');
    expect(savedUser().app_metadata.subscription_status).toBe('active');
  });

  it('tells the customer their real next billing date', async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(subscription());
    await webhook('invoice.payment_succeeded', { subscription: 'sub_1', amount_paid: 799, currency: 'usd' });
    expect(sendEmail.mock.calls[0][0].html).toContain(new Date(2_000_000_000 * 1000).toLocaleDateString());
  });

  it('starts the grace period when a subscription goes past due', async () => {
    await webhook('customer.subscription.updated', subscription({ status: 'past_due' }));
    expect(Date.parse(savedUser().app_metadata.past_due_since)).not.toBeNaN();
  });

  const started = '2026-12-01T00:00:00.000Z';
  const overdue = (over: any = {}) => signIn({
    ...baseUser,
    app_metadata: { subscription_status: 'past_due', past_due_since: started, ...over },
    user_metadata: { last_payment_failure_at: '2026-12-20T00:00:00.000Z' },
  });

  it('does not restart a grace period already running', async () => {
    overdue();
    await webhook('customer.subscription.updated', subscription({ status: 'past_due' }));
    expect(savedUser().app_metadata.past_due_since).toBe(started);
  });

  it('does not restart it when Stripe retries the card and fails again', async () => {
    overdue();
    stripe.subscriptions.retrieve.mockResolvedValue(subscription({ status: 'past_due' }));
    await webhook('invoice.payment_failed', { subscription: 'sub_1', amount_due: 799, currency: 'usd', created: 1 });
    expect(savedUser().app_metadata.past_due_since).toBe(started);
  });

  it('keeps access ended when a retry fails after the grace period', async () => {
    overdue({ subscription_status: 'expired' });
    stripe.subscriptions.retrieve.mockResolvedValue(subscription({ status: 'past_due' }));
    await webhook('invoice.payment_failed', { subscription: 'sub_1', amount_due: 799, currency: 'usd', created: 1 });
    expect(savedUser().app_metadata).toMatchObject({ subscription_status: 'expired', past_due_since: started });
    expect(savedUser().user_metadata.subscription_status).toBe('expired');
  });

  it('restores access and clears the date once the customer pays', async () => {
    overdue({ subscription_status: 'expired' });
    stripe.subscriptions.retrieve.mockResolvedValue(subscription());
    await webhook('invoice.payment_succeeded', { subscription: 'sub_1', amount_paid: 799, currency: 'usd' });
    // null, not absent: Supabase merges, so a key left out would stay saved.
    expect(savedUser().app_metadata).toMatchObject({ subscription_status: 'active', past_due_since: null });
  });
});

describe('webhook: late and repeated events', () => {
  it('uses the state Stripe has now, not the one in an old event', async () => {
    stripe.subscriptions.retrieve.mockResolvedValueOnce(subscription({ status: 'canceled' }));
    await webhook('customer.subscription.updated', subscription({ status: 'active' }));
    expect(savedUser().app_metadata.subscription_status).toBe('canceled');
  });

  it('ignores an old failed payment once the subscription has recovered', async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(subscription({ status: 'active' }));
    const { status } = await webhook('invoice.payment_failed', { subscription: 'sub_1', amount_due: 799, currency: 'usd', created: 1 });
    expect(status).toBe(200);
    expect(supabase.auth.admin.updateUserById).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('keeps access when a duplicate subscription is canceled', async () => {
    stripe.subscriptions.search.mockResolvedValue({ data: [subscription({ id: 'sub_kept' })] });
    await webhook('customer.subscription.deleted', subscription({ id: 'sub_duplicate', status: 'canceled' }));
    expect(savedUser().app_metadata.subscription_status).toBe('active');
  });

  it('saves the Stripe customer id, which installed apps need to open billing', async () => {
    await webhook('customer.subscription.updated', subscription());
    expect(savedUser().user_metadata.stripe_customer_id).toBe('cus_1');
  });

  it('does not email a second receipt for the invoice that checkout already covered', async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(subscription());
    await webhook('invoice.payment_succeeded', { subscription: 'sub_1', billing_reason: 'subscription_create', amount_paid: 0, currency: 'usd' });
    expect(savedUser().app_metadata.subscription_status).toBe('active');
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe('checkout: one subscription and one trial per account', () => {
  const checkout = () => call('stripe/checkout', { headers: AUTH, body: { priceId: 'price_1' } });
  const trialDays = () => stripe.checkout.sessions.create.mock.calls[0][0].subscription_data.trial_period_days;

  it('restores a customer who already pays instead of charging them twice', async () => {
    signIn({ ...baseUser, app_metadata: { subscription_status: 'trialing', trial_armed_at: '2020-01-01T00:00:00.000Z' } });
    stripe.subscriptions.search.mockResolvedValue({ data: [subscription()] });
    const { status, body } = await checkout();
    expect(status).toBe(200);
    expect(body.alreadySubscribed).toBe(true);
    expect(body.url).toContain('/dashboard');
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
    expect(savedUser().app_metadata).toEqual({ subscription_status: 'active' });
  });

  it('sends a customer with a failed payment to billing, not to a second subscription', async () => {
    signIn({ ...baseUser, app_metadata: { subscription_status: 'past_due' } });
    stripe.subscriptions.search.mockResolvedValue({ data: [subscription({ status: 'past_due' })] });
    const { body } = await checkout();
    expect(body.url).toBe('https://billing.stripe.com/x');
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it('gives a new customer the 7-day trial', async () => {
    await checkout();
    expect(trialDays()).toBe(7);
  });

  it('still gives the trial to someone who never finished their first checkout', async () => {
    signIn({ ...baseUser, app_metadata: { subscription_status: 'trialing', trial_armed_at: '2020-01-01T00:00:00.000Z' } });
    await checkout();
    expect(trialDays()).toBe(7);
  });

  it('gives no second trial to a returning customer', async () => {
    stripe.subscriptions.search.mockResolvedValue({ data: [subscription({ status: 'canceled' })] });
    await checkout();
    expect(trialDays()).toBeUndefined();
  });

  it('still sells when the subscription lookup fails', async () => {
    stripe.subscriptions.search.mockRejectedValue(new Error('search is down'));
    const { status, body } = await checkout();
    expect(status).toBe(200);
    expect(body.url).toBe('https://checkout.stripe.com/x');
  });
});

describe('checkout: access before payment is confirmed', () => {
  const checkout = () => call('stripe/checkout', { headers: AUTH, body: { priceId: 'price_1' } });

  it('is granted once to a new customer', async () => {
    expect((await checkout()).status).toBe(200);
    expect(savedUser().app_metadata.subscription_status).toBe('trialing');
  });

  it.each([
    ['a lapsed, unconfirmed checkout', { subscription_status: 'trialing', trial_armed_at: '2020-01-01T00:00:00.000Z' }],
    ['a canceled subscription', { subscription_status: 'canceled' }],
    ['an expired subscription', { subscription_status: 'expired' }],
  ])('is not granted again after %s', async (_label, app_metadata) => {
    signIn({ ...baseUser, app_metadata });
    expect((await checkout()).status).toBe(200);
    expect(supabase.auth.admin.updateUserById).not.toHaveBeenCalled();
  });
});

describe('billing portal without a saved customer id', () => {
  const portal = () => call('stripe/portal', { headers: AUTH, body: {} });

  it("opens the caller's own subscription", async () => {
    stripe.subscriptions.search.mockResolvedValue({ data: [subscription({ customer: 'cus_mine' })] });
    const { status, body } = await portal();
    expect(status).toBe(200);
    expect(body.url).toBe('https://billing.stripe.com/x');
    expect(stripe.billingPortal.sessions.create).toHaveBeenCalledWith(expect.objectContaining({ customer: 'cus_mine' }));
  });

  it('prefers the live subscription over an old canceled one', async () => {
    stripe.subscriptions.search.mockResolvedValue({ data: [
      subscription({ id: 'sub_old', customer: 'cus_old', status: 'canceled' }),
      subscription({ id: 'sub_new', customer: 'cus_new' }),
    ] });
    await portal();
    expect(stripe.billingPortal.sessions.create).toHaveBeenCalledWith(expect.objectContaining({ customer: 'cus_new' }));
  });

  it("never opens another account's subscription found by email", async () => {
    stripe.customers.list.mockResolvedValue({ data: [{ id: 'cus_other' }] });
    stripe.subscriptions.list.mockResolvedValue({ data: [subscription({ metadata: { supabase_user_id: ADMIN_ID } })] });
    const { status } = await portal();
    expect(status).toBe(404);
    expect(stripe.billingPortal.sessions.create).not.toHaveBeenCalled();
  });

  it('says so when the caller has never subscribed', async () => {
    const { status, body } = await portal();
    expect(status).toBe(404);
    expect(body.code).toBe('no_billing_account');
  });
});

describe('deleting an account stops its charges', () => {
  const remove = () => call('account/delete', { headers: AUTH, body: {} });

  it('cancels live subscriptions before deleting', async () => {
    stripe.subscriptions.search.mockResolvedValue({ data: [
      subscription({ id: 'sub_live', status: 'trialing' }),
      subscription({ id: 'sub_done', status: 'canceled' }),
    ] });
    expect((await remove()).status).toBe(200);
    expect(stripe.subscriptions.cancel.mock.calls.map((c) => c[0])).toEqual(['sub_live']);
    expect(stripe.subscriptions.cancel.mock.invocationCallOrder[0])
      .toBeLessThan(supabase.auth.admin.deleteUser.mock.invocationCallOrder[0]);
  });

  it('finds a subscription too new to be in the search index', async () => {
    stripe.customers.list.mockResolvedValue({ data: [{ id: 'cus_1' }] });
    stripe.subscriptions.list.mockResolvedValue({ data: [subscription({ id: 'sub_fresh' })] });
    await remove();
    expect(stripe.subscriptions.cancel).toHaveBeenCalledWith('sub_fresh');
  });

  it('keeps the account and its data when the cancellation fails', async () => {
    stripe.subscriptions.search.mockResolvedValue({ data: [subscription()] });
    stripe.subscriptions.cancel.mockRejectedValue(new Error('stripe is down'));
    const { status, body } = await remove();
    expect(status).toBe(502);
    expect(body.error).toMatch(/subscription/i);
    expect(deletedFrom).toEqual([]);
    expect(supabase.auth.admin.deleteUser).not.toHaveBeenCalled();
  });

  it('does not report success when the account was not deleted', async () => {
    supabase.auth.admin.deleteUser.mockResolvedValue({ data: null, error: { message: 'nope' } });
    expect((await remove()).status).toBe(500);
  });

  it('cancels when an admin deletes the account', async () => {
    const admin = { id: ADMIN_ID, email: 'boss@example.com', app_metadata: { role: 'admin' }, user_metadata: {} };
    supabase.auth.getUser.mockResolvedValue({ data: { user: admin }, error: null });
    stripe.subscriptions.search.mockResolvedValue({ data: [subscription()] });
    const { status } = await call('admin/utility', { headers: AUTH, body: { action: 'delete_user', targetUserId: USER_ID } });
    expect(status).toBe(200);
    expect(stripe.subscriptions.cancel).toHaveBeenCalledWith('sub_1');
  });
});
