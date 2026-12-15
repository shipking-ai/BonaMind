import type { VercelRequest, VercelResponse } from '@vercel/node';
import Stripe from 'stripe';
import { createClient, type User } from '@supabase/supabase-js';
import { Resend } from 'resend';
import { entitlementPatch, type SubscriptionStatus } from './_lib/entitlement.js';
import { EMAIL_FROM, appUrl } from './_lib/origin.js';
import { customerIdOf, findSubscriptions, grantsAccess, periodEnd } from './_lib/billing.js';

// Stripe signs the exact bytes it sends, so nothing may parse the body first.
export const config = { api: { bodyParser: false } };

const json = (res: VercelResponse, status: number, body: Record<string, unknown>) => {
  res.status(status).setHeader('Content-Type', 'application/json').send(JSON.stringify(body));
};

// Initialize Resend for email notifications
const resend = new Resend(process.env.RESEND_API_KEY);

// Email templates
const sendPaymentSuccessEmail = async (email: string, name: string, amount: string, plan: string, nextBilling: string) => {
  try {
    await resend.emails.send({
      from: EMAIL_FROM,
      to: email,
      subject: 'Payment successful - Your BonaMind subscription is active',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Payment Successful - BonaMind</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .success { background: #d4edda; border-left: 4px solid #28a745; padding: 15px; margin: 20px 0; }
            .footer { text-align: center; padding: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="success">
              <h2>✅ Payment successful</h2>
            </div>
            <p>Hi ${name},</p>
            <p>Great news! Your payment went through successfully.</p>
            <p><strong>Payment details:</strong></p>
            <ul>
              <li>Amount: ${amount}</li>
              <li>Plan: ${plan}</li>
              <li>Next billing date: ${nextBilling}</li>
            </ul>
            <p><strong>Your subscription is now active.</strong> You can start using all premium features right away.</p>
            <a href="${appUrl('/dashboard')}" style="color: #000; font-weight: bold;">Go to Dashboard →</a>
            <p>Thanks for being a valued member of BonaMind!</p>
            <div class="footer">
              <p>&copy; ${new Date().getFullYear()} BonaMind. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `,
    });
  } catch (error) {
    console.error('Failed to send payment success email:', error);
  }
};

const sendPaymentFailedEmail = async (email: string, name: string, amount: string, lastAttempt: string) => {
  try {
    await resend.emails.send({
      from: EMAIL_FROM,
      to: email,
      subject: 'Payment failed - Please update your payment method',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Payment Failed - BonaMind</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .alert { background: #f8d7da; border-left: 4px solid #dc3545; padding: 15px; margin: 20px 0; }
            .button { display: inline-block; padding: 12px 24px; background: #000; color: #fff; text-decoration: none; border-radius: 4px; margin: 20px 0; }
            .footer { text-align: center; padding: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="alert">
              <h2>❌ Payment failed</h2>
            </div>
            <p>Hi ${name},</p>
            <p>We couldn't process your payment of ${amount} on ${lastAttempt}.</p>
            <p><strong>Why this might have happened:</strong></p>
            <ul>
              <li>Not enough money in your account</li>
              <li>Your card has expired</li>
              <li>Your bank declined the transaction</li>
            </ul>
            <p><strong>What you need to do:</strong></p>
            <p>Update your payment method to keep your subscription active. If you don't, you'll lose access to premium features.</p>
            <a href="${appUrl('/subscribe')}" class="button">Update Payment Method</a>
            <p><strong>Need help?</strong> Reply to this email and we'll assist you.</p>
            <div class="footer">
              <p>&copy; ${new Date().getFullYear()} BonaMind. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `,
    });
  } catch (error) {
    console.error('Failed to send payment failed email:', error);
  }
};

const sendSubscriptionCancelledEmail = async (email: string, name: string, plan: string, effectiveDate: string) => {
  try {
    await resend.emails.send({
      from: EMAIL_FROM,
      to: email,
      subject: 'Your BonaMind subscription has been cancelled',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Subscription Cancelled - BonaMind</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .info { background: #e2e3e5; border-left: 4px solid #6c757d; padding: 15px; margin: 20px 0; }
            .button { display: inline-block; padding: 12px 24px; background: #000; color: #fff; text-decoration: none; border-radius: 4px; margin: 20px 0; }
            .footer { text-align: center; padding: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="info">
              <h2>📋 Subscription cancelled</h2>
            </div>
            <p>Hi ${name},</p>
            <p>Your ${plan} subscription has been cancelled.</p>
            <p><strong>What this means:</strong></p>
            <p>You'll still have access to all features until ${effectiveDate}. After that date, your account will switch to the free plan.</p>
            <p><strong>Want to keep your subscription?</strong></p>
            <p>You can reactivate it anytime before or after the cancellation date.</p>
            <a href="${appUrl('/subscribe')}" class="button">Reactivate Subscription</a>
            <p>Thanks for trying BonaMind. We hope to see you again!</p>
            <div class="footer">
              <p>&copy; ${new Date().getFullYear()} BonaMind. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `,
    });
  } catch (error) {
    console.error('Failed to send subscription cancelled email:', error);
  }
};

const getInvoiceSubscriptionId = (invoice: Stripe.Invoice): string | null => {
  // Newer Stripe API versions moved this under `parent`.
  const subscription =
    invoice.parent?.subscription_details?.subscription ??
    (invoice as Stripe.Invoice & { subscription?: string | Stripe.Subscription | null }).subscription;

  if (!subscription) {
    return null;
  }

  return typeof subscription === 'string' ? subscription : subscription.id;
};

const sendTrialEndingEmail = async (email: string, name: string, trialEndDate: string) => {
  try {
    await resend.emails.send({
      from: EMAIL_FROM,
      to: email,
      subject: 'Your BonaMind trial ends soon — keep your progress',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Trial Ending Soon - BonaMind</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .info { background: #e2e3e5; border-left: 4px solid #6c757d; padding: 15px; margin: 20px 0; }
            .button { display: inline-block; padding: 12px 24px; background: #000; color: #fff; text-decoration: none; border-radius: 4px; margin: 20px 0; }
            .footer { text-align: center; padding: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="info">
              <h2>⏳ Your trial ends ${trialEndDate}</h2>
            </div>
            <p>Hi ${name},</p>
            <p>Your 7-day BonaMind trial ends on <strong>${trialEndDate}</strong>. Your decks, quizzes, and learning progress are all saved and waiting.</p>
            <p>Upgrade to keep unlimited studying, Linnea tutoring, and personalized review scheduling — and your progress carries over automatically.</p>
            <a href="${appUrl('/subscribe')}" class="button">Upgrade to Pro →</a>
            <p>Questions? Reply to this email and we'll help.</p>
            <div class="footer">
              <p>&copy; ${new Date().getFullYear()} BonaMind. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `,
    });
  } catch (error) {
    console.error('Failed to send trial ending email:', error);
  }
};

/**
 * The request exactly as Stripe sent it.
 *
 * Express (`server.js`) hands over a Buffer. Vercel hands over parsed JSON, and
 * turning that back into text does not reproduce the bytes Stripe signed, so
 * there the original is read from the request stream.
 */
async function readRawBody(req: VercelRequest): Promise<Buffer | string> {
  const { rawBody } = req as { rawBody?: Buffer | string };
  if (rawBody != null) return rawBody;

  let body: unknown;
  try {
    body = req.body;
  } catch {
    // Vercel parses on first access and throws on malformed JSON.
  }
  if (Buffer.isBuffer(body) || typeof body === 'string') return body;

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer | string) => chunks.push(Buffer.from(chunk)));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return json(res, 405, { error: 'Method not allowed' });
  }

  const stripeSecret = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!stripeSecret || !supabaseUrl || !supabaseServiceKey) {
    return json(res, 500, { error: 'Server configuration missing.' });
  }

  const stripe = new Stripe(stripeSecret);
  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let event: Stripe.Event;

  // Verify webhook signature if secret is configured
  if (webhookSecret) {
    const sig = req.headers['stripe-signature'] as string;
    try {
      event = stripe.webhooks.constructEvent(await readRawBody(req), sig, webhookSecret);
    } catch (err: any) {
      console.error('Webhook signature verification failed:', err.message);
      return json(res, 400, { error: 'Webhook signature verification failed.' });
    }
  } else {
    // Unsigned events are accepted ONLY outside production (local dev without
    // a configured webhook secret). In production an unsigned webhook would
    // let anyone forge subscriptions, so fail closed instead.
    if (process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production') {
      console.error('STRIPE_WEBHOOK_SECRET is not configured — refusing unsigned webhook in production.');
      return json(res, 500, { error: 'Webhook secret not configured.' });
    }
    event = req.body as Stripe.Event;
  }

  // Idempotency: Stripe retries deliveries (network blips, manual replays).
  // Without this ledger a retried checkout.session.completed would re-provision
  // and re-email. Best-effort: if the ledger is unavailable we process anyway
  // (the handlers themselves are metadata writes, which are idempotent).
  try {
    const { data: seen } = await supabase
      .from('processed_webhook_events')
      .select('event_id')
      .eq('event_id', event.id)
      .maybeSingle();
    if (seen) {
      return json(res, 200, { received: true, duplicate: true });
    }
  } catch (ledgerErr: any) {
    console.warn('Webhook idempotency ledger unavailable:', ledgerErr?.message);
  }

  const relevantEvents = [
    'checkout.session.completed',
    'customer.subscription.created',
    'customer.subscription.updated',
    'customer.subscription.deleted',
    'customer.subscription.trial_will_end',
    'invoice.payment_succeeded',
    'invoice.payment_failed',
  ];

  if (!relevantEvents.includes(event.type)) {
    return json(res, 200, { received: true, ignored: true });
  }

  // Supabase reports failures in the result instead of throwing. Ignoring them
  // answered 200 for a status that was never saved, and Stripe then had no
  // reason to send it again. Null means the account no longer exists.
  const loadUser = async (userId: string): Promise<User | null> => {
    const { data, error } = await supabase.auth.admin.getUserById(userId);
    if (error && error.status !== 404) throw new Error(`Could not load the account: ${error.message}`);
    return data?.user ?? null;
  };

  // updateUserById REPLACES metadata wholesale, so both records are spread: a
  // purchase must not wipe app_metadata.role or the user's display fields.
  //
  // app_metadata holds the authoritative entitlement (service-role only), and
  // entitlementPatch also drops the checkout pre-arm marker. user_metadata is
  // client-writable and only ever display data.
  const saveStatus = async (user: User, status: string, display: Record<string, unknown>) => {
    const { error } = await supabase.auth.admin.updateUserById(user.id, {
      app_metadata: entitlementPatch(user.app_metadata, status as SubscriptionStatus),
      user_metadata: { ...(user.user_metadata || {}), subscription_status: status, ...display },
    });
    if (error) throw new Error(`Could not save the subscription status: ${error.message}`);
  };

  // An account can hold two subscriptions. One ending must not lock out a
  // customer who is still paying for the other.
  const preferPaying = async (subscription: Stripe.Subscription, user: User) => {
    if (grantsAccess(subscription)) return subscription;
    const others = await findSubscriptions(stripe, user.id, user.email);
    return others.find((other) => other.id !== subscription.id && grantsAccess(other)) ?? subscription;
  };

  const displayFor = (subscription: Stripe.Subscription, user: User) => ({
    stripe_customer_id: customerIdOf(subscription),
    stripe_subscription_id: subscription.id,
    plan: grantsAccess(subscription) ? 'Pro' : 'Starter',
    trial_end: subscription.trial_end ? new Date(subscription.trial_end * 1000).toISOString() : null,
    // A (re)activation supersedes any dunning state.
    ...(grantsAccess(subscription) ? { payment_failure_count: 0, last_payment_failure_at: null } : {}),
    // The grace period is measured from this date, and without one it counts
    // as already over.
    ...(subscription.status === 'past_due'
      ? { last_payment_failure_at: user.user_metadata?.last_payment_failure_at || new Date().toISOString() }
      : {}),
  });

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.supabase_user_id;
        if (!userId || !session.subscription) break;

        const user = await loadUser(userId);
        if (!user) break;
        const subscription = await stripe.subscriptions.retrieve(session.subscription as string);
        await saveStatus(user, subscription.status, {
          ...displayFor(subscription, user),
          stripe_customer_id: session.customer as string,
          plan: 'Pro',
        });

        const customerEmail = session.customer_details?.email;
        if (customerEmail) {
          const amount = session.amount_total ? (session.amount_total / 100).toFixed(2) : '0.00';
          await sendPaymentSuccessEmail(
            customerEmail,
            session.customer_details?.name || 'User',
            `${session.currency?.toUpperCase() || 'USD'} ${amount}`,
            session.metadata?.plan_name || 'Pro Plan',
            periodEnd(subscription),
          );
        }
        break;
      }

      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const changed = event.data.object as Stripe.Subscription;
        const userId = changed.metadata?.supabase_user_id;
        if (!userId) break;

        const user = await loadUser(userId);
        if (!user) break;
        // Events can arrive late or out of order, and a retried one can be days
        // old. Save what Stripe says now, not what it said then.
        const subscription = await preferPaying(await stripe.subscriptions.retrieve(changed.id), user);
        await saveStatus(user, subscription.status, displayFor(subscription, user));
        break;
      }

      case 'customer.subscription.deleted': {
        const ended = event.data.object as Stripe.Subscription;
        const userId = ended.metadata?.supabase_user_id;
        if (!userId) break;

        const user = await loadUser(userId);
        if (!user) break;
        const remaining = await preferPaying(ended, user);
        if (grantsAccess(remaining)) {
          await saveStatus(user, remaining.status, displayFor(remaining, user));
          break;
        }
        await saveStatus(user, 'canceled', { plan: 'Starter', trial_end: null });

        if (user.email) {
          await sendSubscriptionCancelledEmail(
            user.email,
            user.user_metadata?.full_name || 'User',
            'Pro Plan',
            periodEnd(ended),
          );
        }
        break;
      }

      case 'customer.subscription.trial_will_end': {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.supabase_user_id;
        if (!userId) break;

        // Informational — no plan/status changes; the trial still ends on its own.
        const user = await loadUser(userId);
        if (user?.email) {
          await sendTrialEndingEmail(
            user.email,
            user.user_metadata?.full_name || 'User',
            subscription.trial_end
              ? new Date(subscription.trial_end * 1000).toLocaleDateString()
              : 'soon',
          );
        }
        break;
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice;
        const subId = getInvoiceSubscriptionId(invoice);
        if (!subId) break;

        const subscription = await stripe.subscriptions.retrieve(subId);
        const userId = subscription.metadata?.supabase_user_id;
        if (!userId) break;

        const user = await loadUser(userId);
        if (!user) break;
        await saveStatus(user, (await preferPaying(subscription, user)).status, {
          plan: 'Pro',
          // Dunning recovery — clear the failure trail so the grace
          // period starts fresh on any future failure.
          payment_failure_count: 0,
          last_payment_failure_at: null,
        });

        // checkout.session.completed already sent the receipt for the first one.
        if (user.email && invoice.billing_reason !== 'subscription_create') {
          const amount = invoice.amount_paid ? (invoice.amount_paid / 100).toFixed(2) : '0.00';
          await sendPaymentSuccessEmail(
            user.email,
            user.user_metadata?.full_name || 'User',
            `${invoice.currency?.toUpperCase() || 'USD'} ${amount}`,
            'Pro Plan',
            periodEnd(subscription),
          );
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const subId = getInvoiceSubscriptionId(invoice);
        if (!subId) break;

        const subscription = await stripe.subscriptions.retrieve(subId);
        const userId = subscription.metadata?.supabase_user_id;
        // A late or repeated event: the customer has since paid or canceled.
        if (!userId || grantsAccess(subscription) || subscription.status === 'canceled') break;

        const user = await loadUser(userId);
        if (!user || grantsAccess(await preferPaying(subscription, user))) break;
        // Dunning: record the failure but DO NOT downgrade yet — Stripe smart
        // retries the card several times over the next ~2-4 weeks. The
        // grace-period logic in handleSubscription and the daily cron
        // decide when access actually stops.
        await saveStatus(user, subscription.status, {
          payment_failure_count: Number(user.user_metadata?.payment_failure_count || 0) + 1,
          last_payment_failure_at: new Date().toISOString(),
        });

        if (user.email) {
          const amount = invoice.amount_due ? (invoice.amount_due / 100).toFixed(2) : '0.00';
          await sendPaymentFailedEmail(
            user.email,
            user.user_metadata?.full_name || 'User',
            `${invoice.currency?.toUpperCase() || 'USD'} ${amount}`,
            new Date(invoice.created * 1000).toLocaleString(),
          );
        }
        break;
      }
    }

    // Record the event in the idempotency ledger AFTER successful processing
    // so a processing failure still allows Stripe's retry to re-run it.
    try {
      await supabase.from('processed_webhook_events').insert({
        event_id: event.id,
        event_type: event.type,
      });
    } catch (ledgerErr: any) {
      console.warn('Failed to record webhook idempotency entry:', ledgerErr?.message);
    }

    return json(res, 200, { received: true });
  } catch (err: any) {
    console.error('Webhook processing error:', err);
    return json(res, 500, { error: err.message || 'Webhook processing failed.' });
  }
}
