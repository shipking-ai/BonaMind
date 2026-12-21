/**
 * Supabase has two API key formats. Legacy keys are JWTs and may be sent as a
 * Bearer token; `sb_publishable_` / `sb_secret_` keys are not, and Supabase
 * rejects them there. Code that builds its own requests must handle both.
 */

import { spawn } from 'node:child_process';
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getSession = vi.hoisted(() => vi.fn());
vi.mock('../services/database/supabase', () => ({ supabase: { auth: { getSession } } }));
vi.mock('../services/database/syncUser', () => ({ ensureUserSynced: vi.fn() }));

import { cardService } from '../services/database/modules/cardService';
import { pickServerKey } from '../../supabase/functions/realtime-notify/serverKey';

const REPO_ROOT = path.resolve(__dirname, '../../..');
const LEGACY_KEY = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoidGVzdCJ9.c2lnbmF0dXJl';
const SECRET_KEY = 'sb_secret_test_value_for_unit_tests';
const PUBLISHABLE_KEY = 'sb_publishable_test_value_for_unit_tests';

describe('saving cards', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', PUBLISHABLE_KEY);
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValue({ ok: true, json: async () => [] });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  async function sentHeaders(): Promise<Headers> {
    await cardService.saveCards('user-1', [{ deckId: 'deck-1', front: 'Q', back: 'A' }]);
    return new Headers(fetchMock.mock.calls[0][1].headers);
  }

  it('sends the session token as the Bearer token', async () => {
    getSession.mockResolvedValue({ data: { session: { access_token: 'user-token' } } });
    const headers = await sentHeaders();
    expect(headers.get('apikey')).toBe(PUBLISHABLE_KEY);
    expect(headers.get('authorization')).toBe('Bearer user-token');
  });

  it('never sends the API key as the Bearer token', async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    const headers = await sentHeaders();
    expect(headers.get('apikey')).toBe(PUBLISHABLE_KEY);
    expect(headers.get('authorization')).toBeNull();
  });
});

describe('the database scripts', () => {
  let server: Server;
  let url: string;
  let requests: IncomingHttpHeaders[];

  beforeEach(async () => {
    requests = [];
    server = createServer((req, res) => {
      requests.push(req.headers);
      req.resume();
      res.setHeader('Content-Type', 'application/json');
      res.end('[]');
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterEach(() => new Promise<void>((resolve) => server.close(() => resolve())));

  function run(script: string, args: string[], env: Record<string, string>) {
    return new Promise<{ code: number | null; output: string }>((resolve, reject) => {
      const child = spawn(process.execPath, [path.join(REPO_ROOT, script), ...args], {
        env: { ...process.env, ...env },
      });
      let output = '';
      child.stdout.on('data', (chunk) => (output += chunk));
      child.stderr.on('data', (chunk) => (output += chunk));
      child.on('error', reject);
      child.on('close', (code) => resolve({ code, output }));
    });
  }

  const scripts: [string, string[]][] = [
    ['bonamind-web/scripts/check-remote-drift.cjs', ['--json']],
    ['run-migrations.js', ['--dry-run']],
  ];

  it.each(scripts)('%s sends a new secret key as apikey only', async (script, args) => {
    await run(script, args, { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: SECRET_KEY });
    expect(requests).toHaveLength(1);
    expect(requests[0].apikey).toBe(SECRET_KEY);
    expect(requests[0].authorization).toBeUndefined();
  }, 30_000);

  it.each(scripts)('%s still sends a legacy key both ways', async (script, args) => {
    await run(script, args, { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: LEGACY_KEY });
    expect(requests).toHaveLength(1);
    expect(requests[0].apikey).toBe(LEGACY_KEY);
    expect(requests[0].authorization).toBe(`Bearer ${LEGACY_KEY}`);
  }, 30_000);

  it('migrate-status never uses the API key as a database password', async () => {
    const { code, output } = await run('bonamind-web/scripts/migrate-status.cjs', [], {
      SUPABASE_DB_URL: '',
      SUPABASE_URL: url,
      SUPABASE_SERVICE_ROLE_KEY: SECRET_KEY,
    });
    expect(code).toBe(2);
    expect(output).toContain('Set SUPABASE_DB_URL');
    expect(output).not.toContain('SUPABASE_SERVICE_ROLE_KEY');
  }, 30_000);
});

describe('the realtime-notify server key', () => {
  it('prefers the new secret key named default', () => {
    expect(pickServerKey(JSON.stringify({ ci: 'sb_secret_ci', default: SECRET_KEY }), LEGACY_KEY)).toBe(SECRET_KEY);
  });

  it('uses another secret key when none is named default', () => {
    expect(pickServerKey(JSON.stringify({ server: SECRET_KEY }), LEGACY_KEY)).toBe(SECRET_KEY);
  });

  it.each([undefined, '', '{}', 'not json', 'null', '{"default":""}'])(
    'falls back to the legacy key when the new keys are %j',
    (secretKeys) => {
      expect(pickServerKey(secretKeys, LEGACY_KEY)).toBe(LEGACY_KEY);
    },
  );

  it('returns undefined when there is no key at all', () => {
    expect(pickServerKey(undefined, undefined)).toBeUndefined();
  });
});
