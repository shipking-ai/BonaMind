import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/database/supabase', () => ({
  supabase: null,
  requireSupabase: () => ({
    auth: { getSession: async () => ({ data: { session: { access_token: 'tok', user: { user_metadata: {} } } } }) },
  }),
}));

import { DeleteAccountModal } from '../components/settings/DeleteAccountModal';
import { getBillingPortalUrl } from '../lib/billingPortal';

const respond = (status: number, body: string) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status })));

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('opening the billing portal', () => {
  it('works for a customer whose login carries no Stripe id', async () => {
    respond(200, JSON.stringify({ url: 'https://billing.stripe.com/x' }));
    await expect(getBillingPortalUrl()).resolves.toBe('https://billing.stripe.com/x');
  });

  it('returns null for someone who never subscribed', async () => {
    respond(404, JSON.stringify({ code: 'no_billing_account' }));
    await expect(getBillingPortalUrl()).resolves.toBeNull();
  });

  it('reports an outage instead of treating a customer as unsubscribed', async () => {
    respond(502, JSON.stringify({ error: "Couldn't reach billing. Please try again." }));
    await expect(getBillingPortalUrl()).rejects.toThrow("Couldn't reach billing");
  });
});

describe('deleting an account', () => {
  const onDeleted = vi.fn();
  beforeEach(() => onDeleted.mockReset());

  const confirm = () => {
    render(<DeleteAccountModal open onClose={vi.fn()} onDeleted={onDeleted} />);
    fireEvent.click(screen.getByLabelText('It costs too much'));
    fireEvent.change(screen.getByPlaceholderText('DELETE'), { target: { value: 'DELETE' } });
    fireEvent.click(screen.getByRole('button', { name: /delete my account/i }));
  };

  it('says the subscription is canceled too', () => {
    render(<DeleteAccountModal open onClose={vi.fn()} onDeleted={onDeleted} />);
    expect(screen.getByText(/subscription is canceled/i)).toBeTruthy();
  });

  it('does not report success when the server fails without a message', async () => {
    respond(504, 'Gateway timeout');
    confirm();
    await waitFor(() => expect(screen.getByText(/deletion failed/i)).toBeTruthy());
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it('finishes when the server confirms', async () => {
    respond(200, JSON.stringify({ success: true }));
    confirm();
    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
  });
});
