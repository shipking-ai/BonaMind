import { createServer, type Server } from 'node:http';
import { once } from 'node:events';
import { PassThrough } from 'node:stream';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import Stripe from 'stripe';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import webhookHandler from '../stripe-webhook.js';

/**
 * The webhook as Vercel actually runs it, with Stripe's real signature maths.
 *
 * Two bugs lived here while every other webhook test was green: the deployed
 * file could not be loaded at all, and it checked the signature against a
 * re-serialised copy of the body. Both are invisible to a test that calls the
 * handler with a compact JSON string.
 */

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
    }),
  }),
}));

const SECRET = process.env.STRIPE_WEBHOOK_SECRET!;
const stripe = new Stripe('sk_test_dummy');

/**
 * What @vercel/node does before calling a handler (`addHelpers` in
 * dist/dev-server.mjs): read the whole stream, replay it to `data`/`end`
 * listeners, and expose a lazily parsed `req.body`.
 */
async function asVercel(req: any, res: any) {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks);

  const replay = new PassThrough();
  const originalOn = req.on.bind(req);
  req.read = replay.read.bind(replay);
  req.on = req.addListener = (name: string, cb: any) =>
    name === 'data' || name === 'end' ? replay.on(name, cb) : originalOn(name, cb);
  replay.write(body);
  replay.end();

  Object.defineProperty(req, 'body', { configurable: true, get: () => JSON.parse(body.toString()) });
  res.status = (code: number) => { res.statusCode = code; return res; };
  res.send = (payload: string) => { res.end(payload); return res; };
}

let server: Server;
let url: string;

beforeAll(async () => {
  server = createServer(async (req: any, res: any) => {
    await asVercel(req, res);
    await webhookHandler(req, res);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => { server.close(); });

const deliver = (payload: string, signature: string) =>
  fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8', 'stripe-signature': signature },
    body: payload,
  });

// Stripe sends indented JSON.
const payload = JSON.stringify(
  { id: 'evt_ping', object: 'event', type: 'ping', data: { object: { note: 'café' } } },
  null,
  2,
);

describe('Stripe webhook delivered through Vercel', () => {
  it('accepts a genuine, indented Stripe payload', async () => {
    const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET });
    const res = await deliver(payload, signature);
    expect(await res.json()).toEqual({ received: true, ignored: true });
    expect(res.status).toBe(200);
  });

  it('rejects a payload changed after signing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET });
    const res = await deliver(payload.replace('evt_ping', 'evt_forged'), signature);
    expect(res.status).toBe(400);
  });
});

describe('API files load in production', () => {
  // Vercel runs the compiled files as plain ES modules, where a relative
  // import without its extension is ERR_MODULE_NOT_FOUND. Vitest and tsx
  // resolve it anyway, so only the live site breaks.
  it('gives every relative import its .js extension', () => {
    const root = path.resolve(__dirname, '..');
    const files = ['.', '_lib', 'routes'].flatMap((dir) =>
      readdirSync(path.join(root, dir))
        .filter((name) => name.endsWith('.ts'))
        .map((name) => path.join(dir, name)),
    );
    const offenders = files.flatMap((file) => {
      const source = readFileSync(path.join(root, file), 'utf8');
      return [...source.matchAll(/(?:from\s+|import\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g)]
        .map((match) => match[1])
        .filter((specifier) => !specifier.endsWith('.js'))
        .map((specifier) => `${file}: ${specifier}`);
    });
    expect(offenders).toEqual([]);
  });
});
