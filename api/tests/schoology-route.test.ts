import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { call } from './helpers.js';

/**
 * /api/integrations/schoology/* (issue #244). The server holds the consumer
 * secret and the user's Schoology tokens; the browser only gets an approval
 * URL and course text. Tokens go to their own service-role table, never to
 * user_metadata, and only the account that started a sign-in can finish it.
 */

type Row = Record<string, any>;

const db = vi.hoisted(() => ({ tables: {} as Record<string, Row[]> }));

const supabase = vi.hoisted(() => {
  const query = (table: string) => {
    const rows = () => (db.tables[table] ||= []);
    const filters: Array<(row: Row) => boolean> = [];
    let op: 'select' | 'delete' = 'select';
    const matching = () => rows().filter((row) => filters.every((f) => f(row)));
    const q: any = {
      select: () => q,
      eq: (column: string, value: unknown) => (filters.push((row) => row[column] === value), q),
      lt: (column: string, value: string) => (filters.push((row) => row[column] < value), q),
      delete: () => ((op = 'delete'), q),
      insert: async (row: Row) => (rows().push({ ...row }), { error: null }),
      upsert: async (row: Row, opts?: { onConflict?: string }) => {
        const key = opts?.onConflict ?? 'id';
        const i = rows().findIndex((r) => r[key] === row[key]);
        if (i >= 0) rows()[i] = { ...rows()[i], ...row };
        else rows().push({ ...row });
        return { error: null };
      },
      maybeSingle: async () => ({ data: matching()[0] ?? null, error: null }),
      then: (resolve: (v: unknown) => void) => {
        const hit = matching();
        if (op === 'delete') db.tables[table] = rows().filter((row) => !hit.includes(row));
        resolve({ data: hit, error: null });
      },
    };
    return q;
  };
  return {
    auth: { getUser: vi.fn(), admin: { updateUserById: vi.fn() } },
    from: vi.fn((table: string) => query(table)),
  };
});

vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => supabase) }));

const AUTHED = { headers: { authorization: 'Bearer token' } };
const fetchMock = vi.fn();

function signedIn(id = 'user-1') {
  supabase.auth.getUser.mockResolvedValue({ data: { user: { id, email: `${id}@example.com`, user_metadata: {} } }, error: null });
}

/** Schoology's answers, by path. */
function schoology(routes: Record<string, () => Response>) {
  fetchMock.mockImplementation(async (input: string) => {
    const url = new URL(input);
    const route = routes[url.pathname];
    if (!route) throw new Error(`unexpected Schoology call ${url.pathname}`);
    return route();
  });
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

beforeEach(() => {
  db.tables = {};
  process.env.SUPABASE_URL = 'https://db.example';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service';
  process.env.SCHOOLOGY_CONSUMER_KEY = 'consumer-key';
  process.env.SCHOOLOGY_CONSUMER_SECRET = 'consumer-secret';
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  supabase.auth.getUser.mockReset();
  supabase.auth.admin.updateUserById.mockReset();
  signedIn();
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.SCHOOLOGY_CONSUMER_KEY;
  delete process.env.SCHOOLOGY_CONSUMER_SECRET;
});

describe('status', () => {
  it('says Schoology is unavailable until the keys are set', async () => {
    delete process.env.SCHOOLOGY_CONSUMER_SECRET;
    const r = await call('integrations/schoology/status', AUTHED);
    expect(r.body).toEqual({ available: false, connected: false });
  });

  it('reports whether this user is connected', async () => {
    expect((await call('integrations/schoology/status', AUTHED)).body).toEqual({ available: true, connected: false });
    db.tables.schoology_connections = [{ user_id: 'user-1', connected_at: 'now' }];
    expect((await call('integrations/schoology/status', AUTHED)).body).toEqual({ available: true, connected: true });
  });

  it('needs a login', async () => {
    expect((await call('integrations/schoology/status')).status).toBe(401);
  });
});

describe('start', () => {
  it('gets a signed request token, keeps its secret on the server and returns the approval URL', async () => {
    schoology({ '/v1/oauth/request_token': () => new Response('oauth_token=req-tok&oauth_token_secret=req-sec') });
    const r = await call('integrations/schoology/start', { ...AUTHED, body: { host: 'lausd.schoology.com', returnTo: 'app' } });

    expect(r.status).toBe(200);
    const url = new URL(r.body.url);
    expect(url.host).toBe('lausd.schoology.com');
    expect(url.searchParams.get('oauth_token')).toBe('req-tok');
    expect(url.searchParams.get('oauth_callback')).toMatch(/\/api\/integrations\/schoology\/callback\?to=app$/);
    expect(JSON.stringify(r.body)).not.toContain('req-sec');

    const auth = fetchMock.mock.calls[0][1].headers.Authorization as string;
    expect(auth).toMatch(/^OAuth realm="Schoology API", oauth_consumer_key="consumer-key"/);
    expect(auth).toContain('oauth_signature="');
    expect(auth).not.toContain('consumer-secret');

    expect(db.tables.schoology_oauth_requests).toEqual([
      expect.objectContaining({ oauth_token: 'req-tok', token_secret: 'req-sec', user_id: 'user-1' }),
    ]);
  });

  it('refuses a host that is not Schoology before calling out', async () => {
    const r = await call('integrations/schoology/start', { ...AUTHED, body: { host: 'evil.example' } });
    expect(r.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('says so when the keys are not set', async () => {
    delete process.env.SCHOOLOGY_CONSUMER_KEY;
    const r = await call('integrations/schoology/start', AUTHED);
    expect(r.status).toBe(503);
    expect(r.body.code).toBe('schoology_unavailable');
  });
});

describe('callback', () => {
  it('forwards the token to the app without touching tokens or the database', async () => {
    const r = await call('integrations/schoology/callback', {
      method: 'GET',
      query: { to: 'app', oauth_token: 'req-tok' },
    });
    expect(r.status).toBe(302);
    expect(r.headers.location).toBe('bonamind://app/dashboard/schoology?oauth_token=req-tok');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it('sends a cancelled sign-in back to the website with an error', async () => {
    const r = await call('integrations/schoology/callback', { method: 'GET', query: { to: 'web' } });
    expect(r.headers.location).toMatch(/\/dashboard\/schoology\?schoology_error=denied$/);
  });
});

describe('finish', () => {
  const pending = (userId = 'user-1', createdAt = new Date().toISOString()) => {
    db.tables.schoology_oauth_requests = [
      { oauth_token: 'req-tok', token_secret: 'req-sec', user_id: userId, created_at: createdAt },
    ];
  };

  it('exchanges the token and stores the connection in its own table', async () => {
    pending();
    schoology({
      '/v1/oauth/access_token': () => new Response('oauth_token=acc-tok&oauth_token_secret=acc-sec'),
      '/v1/users/me': () => new Response(null, { status: 303, headers: { location: 'https://api.schoology.com/v1/users/98765' } }),
    });
    const r = await call('integrations/schoology/finish', { ...AUTHED, body: { oauth_token: 'req-tok' } });

    expect(r.status).toBe(200);
    expect(r.body).toEqual({ connected: true });
    expect(db.tables.schoology_connections).toEqual([
      expect.objectContaining({ user_id: 'user-1', schoology_uid: '98765', access_token: 'acc-tok', access_token_secret: 'acc-sec' }),
    ]);
    expect(db.tables.schoology_oauth_requests).toEqual([]);
    expect(supabase.auth.admin.updateUserById).not.toHaveBeenCalled();
    // The access-token call was signed with the request token's secret.
    const auth = fetchMock.mock.calls[0][1].headers.Authorization as string;
    expect(auth).toContain('oauth_token="req-tok"');
  });

  it('refuses a sign-in another account started', async () => {
    pending('someone-else');
    const r = await call('integrations/schoology/finish', { ...AUTHED, body: { oauth_token: 'req-tok' } });
    expect(r.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(db.tables.schoology_connections).toBeUndefined();
  });

  it('refuses an unknown or expired sign-in', async () => {
    expect((await call('integrations/schoology/finish', { ...AUTHED, body: { oauth_token: 'nope' } })).status).toBe(410);
    pending('user-1', new Date(Date.now() - 16 * 60 * 1000).toISOString());
    const r = await call('integrations/schoology/finish', { ...AUTHED, body: { oauth_token: 'req-tok' } });
    expect(r.status).toBe(410);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(db.tables.schoology_oauth_requests).toEqual([]);
  });
});

describe('courses and import', () => {
  const connected = () => {
    db.tables.schoology_connections = [
      { user_id: 'user-1', schoology_uid: '98765', access_token: 'acc-tok', access_token_secret: 'acc-sec' },
    ];
  };

  it('needs a connection', async () => {
    const r = await call('integrations/schoology/courses', AUTHED);
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('schoology_not_connected');
  });

  it('lists the user\'s courses', async () => {
    connected();
    schoology({
      '/v1/users/98765/sections': () => json({ section: [{ id: 11, course_title: 'Biology', section_title: 'P2' }] }),
    });
    const r = await call('integrations/schoology/courses', AUTHED);
    expect(r.body).toEqual({ courses: [{ id: '11', title: 'Biology — P2' }] });
  });

  it('drops a connection Schoology no longer accepts', async () => {
    connected();
    schoology({ '/v1/users/98765/sections': () => json({}, 401) });
    const r = await call('integrations/schoology/courses', AUTHED);
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('schoology_reconnect');
    expect(db.tables.schoology_connections).toEqual([]);
  });

  it('turns a course into study text', async () => {
    connected();
    schoology({
      '/v1/sections/11': () => json({ id: 11, course_title: 'Biology' }),
      '/v1/sections/11/assignments': () => json({ assignment: [{ title: 'Cell lab', description: '<p>Draw a cell</p>' }] }),
      '/v1/sections/11/pages': () => json({}, 403),
      '/v1/sections/11/documents': () => json({ document: [{ title: 'Syllabus' }] }),
    });
    const r = await call('integrations/schoology/import', { ...AUTHED, body: { sectionId: '11' } });
    expect(r.status).toBe(200);
    expect(r.body.title).toBe('Biology');
    expect(r.body.text).toContain('- Cell lab: Draw a cell');
    expect(r.body.text).toContain('- Syllabus');
  });

  it('refuses a malformed course id', async () => {
    connected();
    const r = await call('integrations/schoology/import', { ...AUTHED, body: { sectionId: '../users/1' } });
    expect(r.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('disconnect', () => {
  it('removes only this user\'s connection', async () => {
    db.tables.schoology_connections = [{ user_id: 'user-1' }, { user_id: 'user-2' }];
    const r = await call('integrations/schoology/disconnect', AUTHED);
    expect(r.status).toBe(200);
    expect(db.tables.schoology_connections).toEqual([{ user_id: 'user-2' }]);
  });
});

describe('the old metadata routes', () => {
  it('are gone, so tokens can no longer land in user_metadata', async () => {
    const r = await call('integrations/schoology/connect', { ...AUTHED, body: { accessToken: 'x' } });
    expect(r.status).toBe(404);
    expect(supabase.auth.admin.updateUserById).not.toHaveBeenCalled();
  });
});
