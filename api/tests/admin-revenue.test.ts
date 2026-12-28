import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { call } from './helpers.js';

/**
 * The revenue report, through the real Stripe library, against a local server
 * that keeps Stripe's rules: at most 100 objects a page, `has_more` for the rest.
 *
 * The report used to ask for 1000 at once. Stripe refuses that, and the report
 * answered 200 with every figure at zero.
 */

const target = vi.hoisted(() => ({ port: 0 }));

vi.mock('stripe', async (importOriginal) => {
  const { default: Stripe } = await importOriginal<typeof import('stripe')>();
  return {
    default: class extends Stripe {
      constructor(key: string) {
        super(key, { host: '127.0.0.1', port: target.port, protocol: 'http', maxNetworkRetries: 0 });
      }
    },
  };
});

const supabase = vi.hoisted(() => ({ auth: { getUser: vi.fn() } }));
vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => supabase) }));

const subscription = (id: string, unit_amount: number, interval: string) => ({
  id,
  object: 'subscription',
  items: { data: [{ quantity: 1, price: { id: `price_${interval}`, unit_amount, currency: 'usd', recurring: { interval } } }] },
});
const many = <T>(count: number, make: (i: number) => T) => Array.from({ length: count }, (_, i) => make(i));

let lists: Record<string, { id: string }[]>;
let down = false;
let server: Server;

beforeAll(async () => {
  server = createServer((req, res) => {
    const url = new URL(req.url!, 'http://stripe.test');
    const reply = (status: number, body: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (down) return reply(500, { error: { type: 'api_error', message: 'Stripe is down' } });

    const limit = Number(url.searchParams.get('limit') ?? 10);
    if (limit < 1 || limit > 100) {
      return reply(400, { error: { type: 'invalid_request_error', param: 'limit', message: 'Limit must be between 1 and 100' } });
    }
    const all = lists[url.searchParams.get('status') ?? url.pathname.split('/').pop()!] ?? [];
    const after = url.searchParams.get('starting_after');
    const start = after ? all.findIndex((item) => item.id === after) + 1 : 0;
    reply(200, {
      object: 'list',
      url: url.pathname,
      data: all.slice(start, start + limit),
      has_more: start + limit < all.length,
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  target.port = (server.address() as AddressInfo).port;
});

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

beforeEach(() => {
  down = false;
  lists = { active: [], trialing: [], charges: [] };
  supabase.auth.getUser.mockResolvedValue({
    data: { user: { id: 'admin-1', email: 'admin@bonamind.app', app_metadata: { role: 'admin' }, user_metadata: {} } },
    error: null,
  });
});

const report = () => call('admin/revenue', { headers: { authorization: 'Bearer admin' } });

describe('POST /api/admin/revenue', () => {
  it('reports monthly income from the active subscriptions', async () => {
    lists.active = [subscription('sub_m', 1000, 'month'), subscription('sub_y', 12000, 'year')];
    lists.charges = [{ id: 'ch_1', paid: true, amount: 1000 }, { id: 'ch_2', paid: false, amount: 9900 }] as any;

    const { status, body } = await report();

    expect(status).toBe(200);
    expect(body).toMatchObject({ mrr: 20, arr: 240, activeSubscriptions: 2, recentRevenue: 10 });
    expect(body.error).toBeUndefined();
  });

  it('counts everything when there is more than one page', async () => {
    lists.active = many(250, (i) => subscription(`sub_a${i}`, 1000, 'month'));
    lists.trialing = many(120, (i) => subscription(`sub_t${i}`, 1000, 'month'));
    lists.charges = many(130, (i) => ({ id: `ch_${i}`, paid: true, amount: 1000 }));

    const { body } = await report();

    expect(body).toMatchObject({
      mrr: 2500,
      activeSubscriptions: 250,
      trialingSubscriptions: 120,
      totalCustomers: '250',
      recentRevenue: 1300,
    });
  });

  it('says it failed when Stripe does, rather than reporting no income', async () => {
    down = true;
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const { status, body } = await report();

    expect(status).toBe(502);
    expect(body.error).toBeTruthy();
    expect(body).not.toHaveProperty('mrr');
  });
});
